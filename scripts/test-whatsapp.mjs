import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { after, test } from "node:test";
import ts from "typescript";

const originalEnv = { ...process.env };
const originalFetch = globalThis.fetch;
after(() => {
  process.env = originalEnv;
  globalThis.fetch = originalFetch;
  delete globalThis.whatsappTestClient;
});

const mockModule = `data:text/javascript;base64,${Buffer.from("export const createClient = () => globalThis.whatsappTestClient;").toString("base64")}`;
const source = (await readFile(new URL("../src/lib/whatsapp-server.ts", import.meta.url), "utf8"))
  .replace('"@supabase/supabase-js"', `"${mockModule}"`);
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext } }).outputText;
const { whatsappConfiguration, deliverNextWhatsappRecipient } = await import(`data:text/javascript;base64,${Buffer.from(compiled).toString("base64")}`);

const recipient = {
  recipientId: "recipient", phone: "+919000000001", branchId: "branch", brandId: "brand", brandName: "Bakery",
  message: "Cake special", phoneNumberId: "123", templateName: "hot_deal", templateLanguage: "en",
};

function configure(mode, nodeEnv = "development", vercelEnv = "preview") {
  process.env.NODE_ENV = nodeEnv;
  process.env.VERCEL_ENV = vercelEnv;
  process.env.WHATSAPP_DELIVERY_MODE = mode;
  process.env.WHATSAPP_APP_URL = "https://bakery.example";
  process.env.NEXT_PUBLIC_SUPABASE_URL = "https://supabase.example";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "test-key";
  process.env.WHATSAPP_META_ACCOUNTS = JSON.stringify({ brand: { phoneNumberId: "123", accessToken: "test-token" } });
  process.env.WHATSAPP_META_API_VERSION = "v25.0";
}

function mockClient() {
  const calls = [];
  globalThis.whatsappTestClient = {
    async rpc(name, args) {
      calls.push({ name, args });
      return name === "claim_whatsapp_recipient" ? { data: recipient, error: null } : { data: null, error: null };
    },
  };
  return calls;
}

test("live delivery is prohibited outside Vercel production", () => {
  configure("live");
  assert.match(whatsappConfiguration().error, /only on the Vercel production deployment/);
});

test("a Preview worker never contacts Meta even if live delivery is configured", async () => {
  configure("live", "production", "preview");
  const calls = mockClient();
  let requests = 0;
  globalThis.fetch = async () => { requests++; throw new Error("Meta must not be contacted"); };
  assert.equal(await deliverNextWhatsappRecipient("job"), true);
  assert.equal(requests, 0);
  assert.equal(calls[1].args.p_status, "failed");
});

test("test mode records a simulated result without contacting Meta", async () => {
  configure("test");
  const calls = mockClient();
  globalThis.fetch = async () => { throw new Error("Meta must not be contacted"); };
  assert.equal(await deliverNextWhatsappRecipient("job"), true);
  assert.equal(calls[1].args.p_status, "test");
});

test("live requests use the approved template, a branch-specific link, and record Meta acceptance", async () => {
  configure("live", "production", "production");
  const calls = mockClient();
  let request;
  globalThis.fetch = async (url, options) => {
    request = { url, body: JSON.parse(options.body) };
    return { ok: true, json: async () => ({ messages: [{ id: "provider-reference" }] }) };
  };
  await deliverNextWhatsappRecipient("job");
  assert.equal(request.body.to, "919000000001");
  assert.equal(request.body.template.name, "hot_deal");
  assert.deepEqual(request.body.template.components[0].parameters.map((parameter) => parameter.text),
    ["Bakery", "Cake special", "https://bakery.example/?view=deals&branch=branch"]);
  assert.equal(calls[1].args.p_status, "accepted");
});

test("an ambiguous Meta failure is not treated as delivered or retried", async () => {
  configure("live", "production", "production");
  const calls = mockClient();
  let requests = 0;
  globalThis.fetch = async () => { requests++; throw new Error("timeout"); };
  await deliverNextWhatsappRecipient("job");
  assert.equal(requests, 1);
  assert.equal(calls[1].args.p_status, "unknown");
});

test("a bakery cannot use another bakery's Meta sender", async () => {
  configure("live", "production", "production");
  process.env.WHATSAPP_META_ACCOUNTS = JSON.stringify({ brand: { phoneNumberId: "999", accessToken: "test-token" } });
  const calls = mockClient();
  globalThis.fetch = async () => { throw new Error("Meta must not be contacted"); };
  await deliverNextWhatsappRecipient("job");
  assert.equal(calls[1].args.p_status, "failed");
  assert.match(calls[1].args.p_error, /No Meta account is authorized/);
});
