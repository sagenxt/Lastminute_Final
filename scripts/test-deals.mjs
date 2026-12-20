import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import ts from "typescript";

async function compile(path) {
  const source = await readFile(new URL(path, import.meta.url), "utf8");
  return ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext } }).outputText;
}

const menuUrl = `data:text/javascript;base64,${Buffer.from(await compile("../src/lib/menu.ts")).toString("base64")}`;
const source = (await compile("../src/lib/deals.ts")).replace('from "./menu"', `from "${menuUrl}"`);
const { validateDeal } = await import(`data:text/javascript;base64,${Buffer.from(source).toString("base64")}`);

const now = new Date(2030, 5, 15, 14, 30).getTime();
const draft = {
  branchId: "branch",
  title: "Special",
  variantId: "item",
  regularPricePaise: 5500,
  discountType: "price",
  discount: "40",
  endsAt: "",
  quantityType: "limited",
  quantity: "5",
};

test("required fields produce individual messages", () => {
  const { errors } = validateDeal({ ...draft, title: "", variantId: "", regularPricePaise: null, discount: "", quantity: "" }, now);
  assert.deepEqual(Object.keys(errors).sort(), ["discount", "item", "quantity", "title"]);
});

test("reports both a price above the regular price and a past end time", () => {
  const { errors } = validateDeal({ ...draft, discount: "85", endsAt: "2030-06-15T10:00" }, now);
  assert.match(errors.discount, /lower than the regular price/);
  assert.match(errors.discount, /55/);
  assert.match(errors.endsAt, /future/);
  assert.match(validateDeal({ ...draft, discount: "55" }, now).errors.discount, /lower/);
});

test("blank end time defaults to 11:59 PM on the same local day", () => {
  const result = validateDeal(draft, now);
  assert.deepEqual(result.errors, {});
  const end = new Date(result.endsAt);
  assert.deepEqual(
    [end.getFullYear(), end.getMonth(), end.getDate(), end.getHours(), end.getMinutes(), end.getSeconds()],
    [2030, 5, 15, 23, 59, 0],
  );
  assert.equal(result.discountValue, 4000);
  assert.equal(result.allocation, 5);
});

test("explicit future end time overrides the default and unlimited needs no number", () => {
  const result = validateDeal({ ...draft, endsAt: "2030-06-16T08:30", quantityType: "unlimited", quantity: "" }, now);
  assert.deepEqual(result.errors, {});
  assert.equal(result.endsAt, new Date("2030-06-16T08:30").toISOString());
  assert.equal(result.allocation, null);
});

test("a passed default time requires an explicit future end time", () => {
  const late = new Date(2030, 5, 15, 23, 59, 30).getTime();
  assert.match(validateDeal(draft, late).errors.endsAt, /11:59 PM has passed/);
  assert.equal(validateDeal({ ...draft, endsAt: "2030-06-16T01:00" }, late).errors.endsAt, undefined);
});

test("percentage discounts must reduce the price without making it zero", () => {
  assert.match(validateDeal({ ...draft, discountType: "percent", discount: "100" }, now).errors.discount, /less than 100/);
  assert.match(validateDeal({ ...draft, regularPricePaise: 1, discountType: "percent", discount: "1" }, now).errors.discount, /too small/);
  assert.match(validateDeal({ ...draft, regularPricePaise: 1, discountType: "percent", discount: "99" }, now).errors.discount, /greater than zero/);
  assert.deepEqual(validateDeal({ ...draft, discountType: "percent", discount: "25" }, now).errors, {});
});

test("all-branch validation leaves branch-specific prices to the server", () => {
  const result = validateDeal({ ...draft, branchId: "all", discount: "60", compareRegularPrice: false }, now);
  assert.deepEqual(result.errors, {});
});

test("limited quantity must be a positive whole number", () => {
  for (const quantity of ["0", "-1", "1.5", "2000000001"]) {
    assert.match(validateDeal({ ...draft, quantity }, now).errors.quantity, /whole quantity/);
  }
});
