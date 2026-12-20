import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test, beforeEach } from "node:test";
import ts from "typescript";

const compile = (source) => ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext } }).outputText;
const dataUrl = (source) => `data:text/javascript;base64,${Buffer.from(source).toString("base64")}`;
const lib = (await readFile(new URL("../src/lib/qa-demo.ts", import.meta.url), "utf8"))
  .replace('"zod"', JSON.stringify(import.meta.resolve("zod")));
const mocks = {
  '"@supabase/supabase-js"': "export function createClient() { return globalThis.qaMock.client(); }",
  '"next/headers"': "export async function cookies() { return globalThis.qaMock.cookies; }",
  '"@/lib/supabase/server"': "export async function createSupabaseServerClient() { return globalThis.qaMock.server; }",
};
let route = await readFile(new URL("../src/app/api/qa-demo/route.ts", import.meta.url), "utf8");
for (const [module, source] of Object.entries(mocks)) route = route.replace(module, JSON.stringify(dataUrl(source)));
route = route.replace('"next/server"', JSON.stringify(import.meta.resolve("next/server.js")))
  .replace('"zod"', JSON.stringify(import.meta.resolve("zod")))
  .replace('"@/lib/qa-demo"', JSON.stringify(dataUrl(compile(lib))));
const { GET, POST, DELETE } = await import(dataUrl(compile(route)));

const origin = "https://qa.example.test";
const testerId = "11111111-1111-4111-8111-111111111111";
const personaId = "22222222-2222-4222-8222-222222222222";
const branchId = "33333333-3333-4333-8333-333333333333";
const credentials = { method: "password", email: "staff1@lastminute.local", password: "example-secret", userId: personaId, branchId };
function request(body, requestOrigin = origin) {
  return new Request(`${origin}/api/qa-demo`, {
    method: "POST", headers: { origin: requestOrigin, "content-type": "application/json" }, body: JSON.stringify(body),
  });
}
function setup() {
  const state = { testerId, testerValid: true, role: "staff", memberships: [{ branch_id: branchId, role: "staff" }], branchMatches: true, installed: 0, signIns: [], otpRequests: [], cookieOptions: null };
  const jar = new Map();
  const client = {
    auth: {
      getUser: async () => ({ data: { user: state.testerValid ? { id: state.testerId } : null }, error: state.testerValid ? null : new Error("invalid") }),
      signInWithPassword: async (args) => { state.signIns.push(args); return { data: { user: { id: personaId }, session: { access_token: "access", refresh_token: "refresh" } }, error: null }; },
      signInWithOtp: async (args) => { state.otpRequests.push(args); return { error: null }; },
      verifyOtp: async () => ({ data: { user: { id: personaId }, session: { access_token: "access", refresh_token: "refresh" } }, error: null }),
    },
    rpc: async () => ({ data: state.role, error: null }),
    from: (table) => table === "business_memberships" ? {
      select: () => ({ eq: () => ({ eq: async () => ({ data: state.memberships, error: null }) }) }),
    } : { select: () => ({ eq: () => ({ eq: () => ({ maybeSingle: async () => ({ data: state.branchMatches ? { id: branchId } : null, error: null }) }) }) }) },
  };
  globalThis.qaMock = {
    client: () => client,
    cookies: {
      get: (name) => jar.has(name) ? { value: jar.get(name) } : undefined,
      set: (name, value, options) => { state.cookieOptions = options; jar.set(name, value); },
      delete: (name) => jar.delete(name),
    },
    server: { auth: {
      getUser: async () => ({ data: { user: { id: state.testerId } }, error: null }),
      getSession: async () => ({ data: { session: { user: { id: state.testerId }, access_token: "tester-token" } }, error: null }),
      setSession: async () => { state.installed++; return { error: null }; },
    } },
  };
  Object.assign(process.env, {
    VERCEL_ENV: "preview", QA_DEMO_ENABLED: "true", QA_DEMO_ORIGIN: origin,
    NEXT_PUBLIC_SUPABASE_URL: "https://abcdefghijklmnopqrst.supabase.co",
    QA_DEMO_SUPABASE_URL: "https://abcdefghijklmnopqrst.supabase.co",
    NEXT_PUBLIC_SUPABASE_ANON_KEY: "example-public-key",
    QA_DEMO_TESTER_IDS: JSON.stringify([testerId]),
    QA_DEMO_ACCOUNTS: JSON.stringify({ uppal: credentials }),
  });
  return { state, jar };
}
beforeEach(setup);

test("production and mismatched QA projects disable the feature", async () => {
  process.env.VERCEL_ENV = "production";
  assert.deepEqual(await (await GET(new Request(`${origin}/api/qa-demo`))).json(), { enabled: false });
  assert.equal((await POST(request({ action: "unlock" }))).status, 404);
  process.env.VERCEL_ENV = "preview";
  process.env.QA_DEMO_SUPABASE_URL = "https://different-project.supabase.co";
  assert.equal((await POST(request({ action: "unlock" }))).status, 404);
});

test("only an allowlisted tester can unlock and select, with same-origin requests", async () => {
  const { state } = setup();
  assert.equal((await POST(request({ action: "select", persona: "uppal" }))).status, 403);
  assert.equal(state.signIns.length, 0);
  assert.equal((await POST(request({ action: "unlock" }, "https://evil.example"))).status, 403);
  state.testerId = personaId;
  assert.equal((await POST(request({ action: "unlock" }))).status, 403);
  state.testerId = testerId;
  assert.equal((await POST(request({ action: "unlock" }))).status, 200);
  assert.deepEqual(state.cookieOptions, { httpOnly: true, secure: true, sameSite: "strict", path: "/", maxAge: 900 });
  state.testerValid = false;
  assert.equal((await POST(request({ action: "select", persona: "uppal" }))).status, 403);
  assert.equal(state.signIns.length, 0);
});

test("branch personas must have the expected role and only the intended branch", async () => {
  const { state } = setup();
  await POST(request({ action: "unlock" }));
  state.role = "owner";
  assert.equal((await POST(request({ action: "select", persona: "uppal" }))).status, 403);
  state.role = "staff";
  state.memberships = [{ branch_id: null, role: "staff" }];
  assert.equal((await POST(request({ action: "select", persona: "uppal" }))).status, 403);
  state.memberships = [{ branch_id: branchId, role: "staff" }, { branch_id: testerId, role: "staff" }];
  assert.equal((await POST(request({ action: "select", persona: "uppal" }))).status, 403);
  state.memberships = [{ branch_id: branchId, role: "staff" }];
  state.branchMatches = false;
  assert.equal((await POST(request({ action: "select", persona: "uppal" }))).status, 403);
  assert.equal(state.installed, 0);
  state.branchMatches = true;
  const response = await POST(request({ action: "select", persona: "uppal" }));
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { success: true });
  assert.equal(state.installed, 1);
});

test("each branch card accepts only its assigned staff account", async () => {
  const { state } = setup();
  await POST(request({ action: "unlock" }));
  const accounts = {
    uppal: "staff1@lastminute.local",
    mansoorabad: "staff2@lastminute.local",
    kothapet: "staff3@lastminute.local",
    alkapuri: "staff4@lastminute.local",
  };
  for (const [persona, email] of Object.entries(accounts)) {
    process.env.QA_DEMO_ACCOUNTS = JSON.stringify({ [persona]: { ...credentials, email: "staff@example.test" } });
    assert.equal((await POST(request({ action: "select", persona }))).status, 403);
    process.env.QA_DEMO_ACCOUNTS = JSON.stringify({ [persona]: { ...credentials, email } });
    assert.equal((await POST(request({ action: "select", persona }))).status, 200);
  }
  assert.equal(state.installed, 4);
});

test("both customer personas use their assigned phone and password without requesting SMS", async () => {
  const { state } = setup();
  state.role = "customer";
  await POST(request({ action: "unlock" }));
  for (const [persona, phone] of [["customer1", "+919000000001"], ["customer2", "+919000000002"]]) {
    process.env.QA_DEMO_ACCOUNTS = JSON.stringify({ [persona]: { method: "password", phone, password: "example-secret", userId: personaId } });
    const response = await POST(request({ action: "select", persona }));
    assert.equal(response.status, 200);
    assert.deepEqual(state.signIns.at(-1), { phone, password: "example-secret" });
  }
  assert.deepEqual(state.otpRequests, []);
  assert.equal(state.installed, 2);
});

test("a customer card refuses the other customer identity and old OTP config", async () => {
  const { state } = setup();
  state.role = "customer";
  await POST(request({ action: "unlock" }));
  process.env.QA_DEMO_ACCOUNTS = JSON.stringify({ customer1: { method: "password", phone: "+919000000002", password: "example-secret", userId: personaId } });
  assert.equal((await POST(request({ action: "select", persona: "customer1" }))).status, 403);
  process.env.QA_DEMO_ACCOUNTS = JSON.stringify({ customer1: { method: "otp", phone: "+919000000001", otp: "123456", userId: personaId } });
  assert.equal((await POST(request({ action: "select", persona: "customer1" }))).status, 404);
  assert.equal(state.signIns.length, 0);
  assert.deepEqual(state.otpRequests, []);
});

test("logout clears tester authorization even after QA is disabled", async () => {
  const { jar } = setup();
  await POST(request({ action: "unlock" }));
  assert.equal(jar.size, 1);
  process.env.QA_DEMO_ENABLED = "false";
  assert.equal((await DELETE(new Request(`${origin}/api/qa-demo`, { method: "DELETE", headers: { origin } }))).status, 200);
  assert.equal(jar.size, 0);
});
