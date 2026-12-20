import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";

test("local demo seeding requires an explicitly configured password before accessing Supabase", () => {
  const result = spawnSync(process.execPath, ["scripts/seed-demo.mjs"], {
    cwd: new URL("..", import.meta.url),
    env: { PATH: process.env.PATH, NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321", SUPABASE_SERVICE_ROLE_KEY: "placeholder" },
    encoding: "utf8",
  });
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Set LOCAL_DEMO_PASSWORD/);
});

test("local environments and common credential and private key files are ignored", () => {
  for (const path of [".env", ".env.local", ".ssh/id_rsa", "id_ed25519", "credentials.json", ".netrc", "private.p8", "private.key"]) {
    const result = spawnSync("git", ["check-ignore", "--no-index", "-q", "--", path], {
      cwd: new URL("..", import.meta.url),
    });
    assert.equal(result.status, 0, `${path} should be ignored`);
  }
});
