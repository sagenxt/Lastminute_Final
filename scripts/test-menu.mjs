import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import ts from "typescript";

const source = await readFile(new URL("../src/lib/menu.ts", import.meta.url), "utf8");
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext } }).outputText;
const { filterAndSortMenu, foodType, startingPrice } = await import(
  `data:text/javascript;base64,${Buffer.from(compiled).toString("base64")}`
);

function product(name, labels, variants, category = "Snacks") {
  return {
    id: name,
    name,
    dietary_labels: labels,
    categories: { name: category, sort_order: 0 },
    product_variants: variants.map(([price, available]) => ({ price_paise: price, available })),
  };
}

const products = [
  product("Veg puff", ["vegetarian"], [[3000, true], [1000, false]]),
  product("Egg puff", ["non_vegetarian", "contains_egg"], [[4000, true], [2500, true]]),
  product("Chicken puff", ["non_vegetarian"], [[5000, true]]),
  product("Unverified cake", [], [[1000, true]], "Cakes"),
  product("Sold out", ["vegetarian"], [[500, false]]),
];

test("food labels are never guessed and conflicting labels remain unverified", () => {
  assert.equal(foodType([]), "unknown");
  assert.equal(foodType(["vegetarian", "contains_egg"]), "unknown");
  assert.equal(foodType(["vegetarian", "non_vegetarian"]), "unknown");
  assert.equal(foodType(["non_vegetarian", "contains_egg"]), "egg");
});

test("food filters combine with category and search; non-veg includes egg", () => {
  assert.deepEqual(filterAndSortMenu(products, "Snacks", "puff", "non_veg", "default").map((p) => p.name), ["Egg puff", "Chicken puff"]);
  assert.deepEqual(filterAndSortMenu(products, "", "", "egg", "default").map((p) => p.name), ["Egg puff"]);
  assert.deepEqual(filterAndSortMenu(products, "", "", "veg", "default").map((p) => p.name), ["Veg puff", "Sold out"]);
});

test("price sorting uses the lowest available effective price and keeps sold-out items last", () => {
  assert.equal(startingPrice(products[0]), 3000);
  assert.equal(startingPrice(products[4]), null);
  assert.deepEqual(filterAndSortMenu(products, "", "", "all", "low").map((p) => p.name), ["Unverified cake", "Egg puff", "Veg puff", "Chicken puff", "Sold out"]);
  assert.deepEqual(filterAndSortMenu(products, "", "", "all", "high").map((p) => p.name), ["Chicken puff", "Veg puff", "Egg puff", "Unverified cake", "Sold out"]);
  assert.equal(products[0].name, "Veg puff", "sorting does not mutate the source menu");
});
