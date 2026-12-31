// What the startup report says about this home: a list of sentences, empty when all is in order. It only reads.
// To add a check, edit checks.json beside this file. The hook-writing skill of this home says how.
// Run it by hand with: node .pi/extensions/startup-report/report.mjs

import { spawn } from "node:child_process";
import { accessSync, constants, readFileSync, realpathSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { delimiter, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(realpathSync(fileURLToPath(import.meta.url)));
const messages = JSON.parse(readFileSync(join(HERE, "messages.json"), "utf8"));
const say = (key, values = {}) => messages[key].replace(/\{(\w+)\}/g, (whole, name) => values[name] ?? whole);
const count = (number, one) => `${number} ${one}${number === 1 ? " is" : "s are"}`;

/**
 * Runs a program in the home. `keep` returns what it printed, and otherwise that is thrown away. The program gets a
 * process group of its own, so that `signal` ends whatever it started too. `status` is its exit code, and null when it
 * never started or was stopped.
 * @returns {Promise<{ status: number | null, out: string }>}
 */
function run(command, args, home, signal, keep = false) {
  if (signal?.aborted) return Promise.resolve({ status: null, out: "" });
  return new Promise((done) => {
    let out = "";
    const child = spawn(command, args, {
      cwd: home,
      detached: true,
      stdio: ["ignore", keep ? "pipe" : "ignore", "ignore"],
      env: { ...process.env, GIT_OPTIONAL_LOCKS: "0", GIT_TERMINAL_PROMPT: "0" },
    });
    const stop = () => {
      try {
        process.kill(-Number(child.pid));
      } catch {
        // It never started, or it has ended.
      }
    };
    const end = (status) => {
      signal?.removeEventListener("abort", stop);
      done({ status, out });
    };
    signal?.addEventListener("abort", stop);
    child.stdout?.on("data", (chunk) => {
      out += chunk;
    });
    child.on("error", () => end(null));
    child.on("close", (status) => end(status));
  });
}

/** The person's own list. A list that does not follow the format gives undefined. */
function readChecks(home) {
  try {
    const own = JSON.parse(readFileSync(join(home, ".pi/extensions/startup-report/checks.json"), "utf8"));
    if (typeof own !== "object" || Array.isArray(own)) return undefined;
    const { commands = [], folders = [], checks = [] } = own;
    const words = (list) => Array.isArray(list) && list.every((one) => typeof one === "string");
    const texts = (list) => words(list) && !list.includes("");
    const valid =
      texts(commands) &&
      texts(folders) &&
      Array.isArray(checks) &&
      checks.every(
        (one) =>
          texts([one?.name]) &&
          words(one.command) &&
          Boolean(one.command[0]) &&
          (one.message === undefined || (typeof one.message === "string" && Boolean(one.message.trim()))),
      );
    return valid ? { commands, folders, checks } : undefined;
  } catch {
    return undefined;
  }
}

const installed = (name) =>
  (process.env.PATH ?? "")
    .split(delimiter)
    .filter(Boolean)
    .some((folder) => {
      try {
        accessSync(join(folder, name), constants.X_OK);
        return statSync(join(folder, name)).isFile();
      } catch {
        return false;
      }
    });

/** False too for a folder that this program may not open. */
function isFolder(path, home) {
  try {
    const folder = resolve(home, path.replace(/^~(?=\/|$)/, homedir()));
    accessSync(folder, constants.R_OK | constants.X_OK);
    return statSync(folder).isDirectory();
  } catch {
    return false;
  }
}

/** The message for a home whose setup is still open, or null. The setup skill writes and removes both sentences. */
function setupLeft(home) {
  try {
    const text = readFileSync(join(home, "AGENTS.md"), "utf8");
    if (text.includes("It is not filled in yet")) return "not_set_up";
    return text.includes("The setup of this home is not finished yet") ? "not_finished" : null;
  } catch {
    return "not_set_up";
  }
}

/** Everything that needs a look in the home, as sentences. `signal` ends the programs that still run. */
export async function report(home, signal) {
  const own = readChecks(home);
  const setup = setupLeft(home);
  const [status, ahead, remotes, ...answers] = await Promise.all([
    run("git", ["status", "--porcelain", "--untracked-files=normal"], home, signal, true),
    // Compares with what Git last heard of the online copy. It does not go online.
    run("git", ["rev-list", "--count", "@{upstream}..HEAD"], home, signal, true),
    run("git", ["remote"], home, signal, true),
    ...(own?.checks ?? []).map(({ command: [program, ...args] }) => run(program, args, home, signal)),
  ]);
  const unsaved = status.out.split("\n").filter(Boolean).length;
  const waiting = Number(ahead.out) || 0;
  return [
    ...(setup ? [say(setup)] : []),
    ...(unsaved ? [say("unsaved", { count: count(unsaved, "file") })] : []),
    ...(waiting ? [say("not_pushed", { count: count(waiting, "commit") })] : []),
    ...(ahead.status !== 0 && remotes.out ? [say("not_linked")] : []),
    ...(own ? [] : [say("bad_checks")]),
    ...(own?.commands ?? []).filter((name) => !installed(name)).map((name) => say("no_command", { name })),
    ...(own?.folders ?? []).filter((name) => !isFolder(name, home)).map((name) => say("no_folder", { name })),
    // Exit code 1 means that the check worked and found something. Any other fault is one of the check itself.
    ...(own?.checks ?? []).flatMap(({ name, message }, i) => {
      const { status: code } = answers[i];
      if (code === 0) return [];
      return [(code === 1 && message) || say("check_failed", { name })];
    }),
  ];
}

/** True when Node was started with this file, also through a link. */
function startedByHand() {
  try {
    return realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
}

if (startedByHand()) {
  const stop = new AbortController();
  for (const [name, code] of Object.entries({ SIGINT: 130, SIGTERM: 143 }))
    process.once(name, () => {
      stop.abort();
      process.exit(code);
    });
  const items = await report(resolve(HERE, "../../.."), stop.signal);
  process.stdout.write(
    items.length ? items.map((item, i) => `${i + 1}. ${item}\n`).join("") : `${messages.title}: ${messages.fine}\n`,
  );
}
