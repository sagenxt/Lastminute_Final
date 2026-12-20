import assert from "node:assert/strict";
import { mkdtemp, readFile, rmdir, stat, unlink } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { executeRotation, writeProtected } from "./rotate-qa-credentials.mjs";

const logins = [
  "staff1@lastminute.local", "staff2@lastminute.local", "staff3@lastminute.local", "staff4@lastminute.local",
  "owner1@lastminute.local", "owner2@lastminute.local", "admin1@lastminute.local", "admin2@lastminute.local",
  "+919000000001", "+919000000002",
];

function harness({ accept = true, missing = false, failPersist = false, failUpdate = false } = {}) {
  const events = [];
  let saved;
  const users = logins.map((login, index) => ({ id: `id-${index}`, ...(login.startsWith("+") ? { phone: login.slice(1) } : { email: login }) }));
  if (missing) users.pop();
  const input = {
    supabase: { auth: { admin: {
      listUsers: async () => ({ data: { users }, error: null }),
      updateUserById: async (id, attributes) => {
        events.push({ update: id, attributes });
        return { error: failUpdate && id === "id-2" ? { message: "failed" } : null };
      },
    } } },
    getConfiguration: async () => { events.push("read-backup"); return { sample: "configuration" }; },
    confirm: async () => { events.push("confirm"); return accept; },
    persist: async (config, credentials) => {
      events.push("persist");
      if (failPersist) throw new Error("backup failed");
      saved = { config, credentials };
      return { backup: "backup-file", credentials: "credentials-file" };
    },
    progress: (text) => events.push({ progress: text }),
  };
  return { input, events, saved: () => saved };
}

test("backup and protected credentials precede ten distinct password-only updates", async () => {
  const mock = harness();
  assert.equal((await executeRotation(mock.input)).cancelled, false);
  const saved = mock.saved();
  assert.deepEqual(saved.config, { sample: "configuration" });
  assert.deepEqual(saved.credentials.map((entry) => entry.login), logins);
  assert.equal(new Set(saved.credentials.map((entry) => entry.password)).size, 10);
  assert.ok(saved.credentials.every((entry) => entry.password.length >= 32));
  assert.deepEqual(mock.events.slice(0, 3), ["read-backup", "confirm", "persist"]);
  const updates = mock.events.filter((event) => event.update);
  assert.equal(updates.length, 10);
  for (let index = 0; index < updates.length; index++) {
    assert.equal(updates[index].update, saved.credentials[index].userId);
    assert.deepEqual(updates[index].attributes, { password: saved.credentials[index].password });
  }
  const output = JSON.stringify(mock.events.filter((event) => event.progress));
  assert.ok(saved.credentials.every((entry) => !output.includes(entry.password)));
});

test("cancellation, missing accounts, and backup failures perform no updates", async () => {
  for (const options of [{ accept: false }, { missing: true }, { failPersist: true }]) {
    const mock = harness(options);
    if (options.accept === false) assert.equal((await executeRotation(mock.input)).cancelled, true);
    else await assert.rejects(executeRotation(mock.input));
    assert.equal(mock.events.filter((event) => event.update).length, 0);
  }
});

test("an uncertain password update stops remaining updates", async () => {
  const mock = harness({ failUpdate: true });
  await assert.rejects(executeRotation(mock.input), /may have succeeded/);
  assert.equal(mock.events.filter((event) => event.update).length, 3);
});

test("protected files are owner-only and cannot overwrite existing files", async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "lastminute-rotation-test-"));
  const filename = path.join(directory, "backup.json");
  try {
    await writeProtected(filename, { example: "synthetic" });
    assert.equal((await stat(filename)).mode & 0o777, 0o600);
    await assert.rejects(writeProtected(filename, { example: "replacement" }), { code: "EEXIST" });
    assert.deepEqual(JSON.parse(await readFile(filename, "utf8")), { example: "synthetic" });
  } finally {
    await unlink(filename);
    await rmdir(directory);
  }
});
