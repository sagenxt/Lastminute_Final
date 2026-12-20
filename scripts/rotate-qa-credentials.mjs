import { randomBytes } from "node:crypto";
import { lstat, mkdir, open, realpath } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { createInterface } from "node:readline/promises";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { createClient } from "@supabase/supabase-js";

const projectRef = "grwckivczpaigoinfgon";
const projectUrl = `https://${projectRef}.supabase.co`;
const identities = [
  "staff1@lastminute.local", "staff2@lastminute.local",
  "staff3@lastminute.local", "staff4@lastminute.local",
  "owner1@lastminute.local", "owner2@lastminute.local",
  "admin1@lastminute.local", "admin2@lastminute.local",
  "+919000000001", "+919000000002",
];

class RotationError extends Error {}

async function findAccounts(supabase) {
  const found = new Map();
  for (let page = 1; page <= 100; page++) {
    const { data, error } = await supabase.auth.admin.listUsers({ page, perPage: 1000 });
    if (error || !data?.users) throw new RotationError("Could not read the QA account list.");
    for (const user of data.users) {
      const email = user.email?.toLowerCase();
      const phone = user.phone ? `+${user.phone.replace(/^\+/, "")}` : undefined;
      for (const identity of [email, phone]) {
        if (identity && identities.includes(identity)) {
          if (found.has(identity)) throw new RotationError("Duplicate QA account identity; no changes made.");
          found.set(identity, user.id);
        }
      }
    }
    if (data.users.length < 1000) break;
    if (page === 100) throw new RotationError("QA account list is unexpectedly large; no changes made.");
  }
  if (found.size !== identities.length || new Set(found.values()).size !== identities.length) {
    throw new RotationError("All ten distinct existing QA accounts are required; no changes made.");
  }
  return found;
}

export async function executeRotation({ supabase, getConfiguration, confirm, persist, progress }) {
  const config = await getConfiguration();
  if (!config || typeof config !== "object" || Array.isArray(config) || !Object.keys(config).length) {
    throw new RotationError("The QA Auth configuration could not be backed up; no changes made.");
  }
  const found = await findAccounts(supabase);
  if (!await confirm()) return { cancelled: true };

  const used = new Set();
  const credentials = identities.map((login) => {
    let password;
    do { password = `${randomBytes(32).toString("base64url")}Aa1!`; } while (used.has(password));
    used.add(password);
    return { login, userId: found.get(login), password };
  });
  const files = await persist(config, credentials);
  progress(`Protected Auth configuration backup: ${files.backup}`);
  progress(`Protected replacement credentials: ${files.credentials}`);
  for (const entry of credentials) {
    const { error } = await supabase.auth.admin.updateUserById(entry.userId, { password: entry.password });
    if (error) {
      throw new RotationError(`Rotation stopped at ${entry.login}; this update and previous updates may have succeeded. Verify all accounts using the protected file before retrying.`);
    }
    progress(`Updated ${entry.login}`);
  }
  return { cancelled: false, files };
}

export async function ask(prompt, secret = false) {
  if (!process.stdin.isTTY || !process.stdout.isTTY) throw new RotationError("Run this command in an interactive Mac terminal.");
  let state;
  if (secret) {
    const result = spawnSync("stty", ["-g"], { encoding: "utf8", stdio: ["inherit", "pipe", "ignore"] });
    if (result.status !== 0 || !result.stdout.trim()) throw new RotationError("Could not secure terminal input.");
    state = result.stdout.trim();
    if (spawnSync("stty", ["-echo"], { stdio: ["inherit", "ignore", "ignore"] }).status !== 0) {
      throw new RotationError("Could not disable terminal echo.");
    }
  }
  const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: false });
  const controller = new AbortController();
  const interrupt = () => controller.abort();
  process.once("SIGINT", interrupt);
  process.once("SIGTERM", interrupt);
  try {
    const answer = await rl.question(prompt, { signal: controller.signal });
    if (secret) process.stdout.write("\n");
    return answer.trim();
  } finally {
    rl.close();
    process.removeListener("SIGINT", interrupt);
    process.removeListener("SIGTERM", interrupt);
    if (state && spawnSync("stty", [state], { stdio: ["inherit", "ignore", "ignore"] }).status !== 0) {
      console.error("Could not restore terminal settings. Run: stty sane");
    }
  }
}

async function privateDirectory() {
  const directory = path.join(os.homedir(), ".lastminute-qa");
  try {
    await mkdir(directory, { mode: 0o700 });
  } catch (error) {
    if (error?.code !== "EEXIST") throw new RotationError("Could not create the protected output directory.");
  }
  const info = await lstat(directory);
  if (!info.isDirectory() || (info.mode & 0o077) !== 0 || (process.getuid && info.uid !== process.getuid())) {
    throw new RotationError("The output directory must be owned by you and accessible only to you.");
  }
  const resolved = await realpath(directory);
  const root = await realpath(path.join(path.dirname(fileURLToPath(import.meta.url)), ".."));
  const relative = path.relative(root, resolved);
  if (!relative || (relative !== ".." && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative))) {
    throw new RotationError("The protected output directory must be outside the repository.");
  }
  return resolved;
}

export async function writeProtected(filename, contents) {
  const file = await open(filename, "wx", 0o600);
  try {
    await file.writeFile(JSON.stringify(contents, null, 2));
    await file.sync();
  } finally {
    await file.close();
  }
}

async function main() {
  console.log(`QA project: ${projectRef}\nURL: ${projectUrl}`);
  console.log("This changes ten existing passwords, not test OTP mappings. Verify this project is isolated QA and has no real SMS provider.");
  const accessToken = await ask("Supabase management token (hidden): ", true);
  const serviceKey = await ask("QA service-role key (hidden): ", true);
  if (!accessToken || !serviceKey) throw new RotationError("Both administrative credentials are required.");
  const supabase = createClient(projectUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const result = await executeRotation({
    supabase,
    getConfiguration: async () => {
      const response = await fetch(`https://api.supabase.com/v1/projects/${projectRef}/config/auth`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (!response.ok) throw new RotationError(`Could not read QA Auth configuration (HTTP ${response.status}).`);
      return response.json();
    },
    confirm: async () => {
      console.log("Confirm that this is isolated QA and that real SMS delivery is blocked.");
      return await ask(`Type ROTATE ${projectRef} to continue, or press Enter to cancel: `) === `ROTATE ${projectRef}`;
    },
    persist: async (config, credentials) => {
      const directory = await privateDirectory();
      const suffix = `${Date.now()}-${randomBytes(6).toString("hex")}`;
      const backup = path.join(directory, `auth-backup-${suffix}.json`);
      const replacement = path.join(directory, `passwords-${suffix}.json`);
      await writeProtected(backup, { projectRef, capturedAt: new Date().toISOString(), auth: config });
      await writeProtected(replacement, { projectRef, credentials });
      return { backup, credentials: replacement };
    },
    progress: console.log,
  });
  console.log(result.cancelled ? "Cancelled. No credentials were changed." : "Rotation complete. Verify all accounts and update Preview configuration before retiring test OTPs.");
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(error instanceof RotationError ? error.message : "Rotation failed. If updates had started, verify all accounts and protected files before retrying.");
    process.exitCode = 1;
  });
}
