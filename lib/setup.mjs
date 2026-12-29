import { spawnSync } from "node:child_process";
import { cpSync, existsSync, lstatSync, readdirSync, readFileSync, realpathSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const STARTER = join(ROOT, "home");
const messages = JSON.parse(readFileSync(join(ROOT, "messages.json"), "utf8"));
const { version } = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8"));

/** The parts of a home that stay the template's. Every other file belongs to the person from the start. */
const TEMPLATE_PARTS = [
  ".pi/extensions/format-check",
  ".pi/extensions/skill-guard",
  ".pi/extensions/startup-report",
  ".pi/skills/hook-writing",
  ".pi/skills/set-up-home",
  ".pi/skills/skill-writing",
  ".pi/skills/writing-for-agents",
];

/** A file inside those parts that the person fills in. */
const OWN_FILES = [".pi/extensions/startup-report/checks.json"];

const text = (key, values = {}) => messages[key].replace(/\{(\w+)\}/g, (whole, name) => values[name] ?? whole);
const say = (key, values) => {
  process.stdout.write(text(key, values));
  return 0;
};
const problem = (key, values, status = 1) => {
  process.stderr.write(text(key, values));
  return status;
};
const quote = (path) => `'${path.replaceAll("'", "'\\''")}'`;

function create(folder) {
  const git = (...args) => spawnSync("git", args, { encoding: "utf8" });
  try {
    if (lstatSync(folder, { throwIfNoEntry: false })) {
      if (!statSync(folder, { throwIfNoEntry: false })?.isDirectory()) return problem("not_folder", { folder });
      if (readdirSync(folder).length) return problem("not_empty", { folder });
    }
    // Git comes first and makes the folder. Without it, nothing is left behind and setup can run again.
    const started = git("init", "--quiet", "--initial-branch=main", folder);
    if (started.error) return problem("no_git", { folder, detail: started.error.message });
    if (started.status !== 0) return problem("failed", { folder, detail: started.stderr.trim() });
    cpSync(STARTER, realpathSync(folder), { recursive: true });
  } catch (error) {
    return problem("failed", { folder, detail: /** @type {Error} */ (error).message });
  }
  const committed =
    git("-C", folder, "add", "--all").status === 0 &&
    git("-C", folder, "commit", "--quiet", "--message", `Start from home-repo-template ${version}`).status === 0;
  say("created", { folder, quoted: quote(folder) });
  if (!committed) say("no_commit");
  return 0;
}

/** False too when the person's file cannot be read as one. */
function same(theirs, ours) {
  try {
    return readFileSync(theirs).equals(readFileSync(ours));
  } catch {
    return false;
  }
}

function check(folder) {
  if (!TEMPLATE_PARTS.some((part) => existsSync(join(folder, part)))) return problem("check_no_home", { folder });
  let count = 0;
  for (const part of TEMPLATE_PARTS) {
    const entries = readdirSync(join(STARTER, part), { recursive: true, withFileTypes: true });
    for (const file of entries
      .filter((entry) => entry.isFile())
      .map((entry) => relative(STARTER, join(entry.parentPath, entry.name)))
      .sort()) {
      if (OWN_FILES.includes(file)) continue;
      const theirs = join(folder, file);
      if (!existsSync(theirs)) say("check_missing", { file });
      else if (!same(theirs, join(STARTER, file))) say("check_changed", { file });
      else continue;
      count += 1;
    }
  }
  if (!count) say("check_same", { folder, version });
  else
    say("check_differs", {
      count,
      folder,
      version,
      quotedSource: quote(STARTER.replace(/\/$/, "")),
      quotedFolder: quote(folder),
    });
  return count ? 1 : 0;
}

function main(args) {
  const options = args.filter((arg) => arg.startsWith("-"));
  const folders = args.filter((arg) => !arg.startsWith("-"));
  if (options.length === 1 && ["--help", "-h"].includes(options[0]) && !folders.length) return say("usage");
  if (folders.includes("")) return problem("usage", {}, 2);
  if (options.length === 0 && folders.length === 1) return create(resolve(folders[0]));
  if (options.length === 1 && options[0] === "--check" && folders.length === 1) return check(resolve(folders[0]));
  if (options.length === 1 && ["--check", "--uninstall"].includes(options[0]) && !folders.length)
    return say("nothing_installed");
  return problem("usage", {}, 2);
}

process.exitCode = main(process.argv.slice(2));
