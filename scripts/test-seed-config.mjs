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
