import assert from "node:assert/strict";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { git, ROOT, run } from "../helpers/run.mjs";
import { lockedDir, tempDir } from "../helpers/temp.mjs";

const IDENTITY = {
  GIT_CONFIG_GLOBAL: "/dev/null",
  GIT_CONFIG_SYSTEM: "/dev/null",
  GIT_AUTHOR_NAME: "A",
  GIT_AUTHOR_EMAIL: "a@example.invalid",
  GIT_COMMITTER_NAME: "A",
  GIT_COMMITTER_EMAIL: "a@example.invalid",
};
const NOBODY = {
  GIT_AUTHOR_NAME: undefined,
  GIT_AUTHOR_EMAIL: undefined,
  GIT_COMMITTER_NAME: undefined,
  GIT_COMMITTER_EMAIL: undefined,
  EMAIL: undefined,
  GIT_CONFIG_GLOBAL: "/dev/null",
  GIT_CONFIG_SYSTEM: "/dev/null",
  GIT_CONFIG_COUNT: "1",
  GIT_CONFIG_KEY_0: "user.useConfigOnly",
  GIT_CONFIG_VALUE_0: "true",
};
const setup = (t, args, env = IDENTITY) => run(t, "script/setup", args, env);
const files = (folder) =>
  readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile())
    .map((e) => join(e.parentPath, e.name).slice(folder.length + 1))
    .filter((f) => !f.startsWith(".git/"))
    .sort();

test("setup creates a home with every starter file and one commit", async (t) => {
  const folder = join(tempDir(t), "my home");
  const result = await setup(t, [folder]);
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(files(folder), files(join(ROOT, "home")));
  assert.equal(await git(t, folder, "log", "--format=%s"), "Start from home-repo-template 1.1.0");
  assert.equal(await git(t, folder, "status", "--porcelain"), "");
  assert.equal(await git(t, folder, "remote"), "");
  assert.ok(result.stdout.includes(folder), "the next step names the folder");
});

test("setup accepts an empty folder and refuses one with files, which it leaves alone", async (t) => {
  const empty = tempDir(t);
  assert.equal((await setup(t, [empty])).status, 0);
  const used = tempDir(t);
  writeFileSync(join(used, "note.txt"), "mine");
  const result = await setup(t, [used]);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /not empty/);
  assert.deepEqual(readdirSync(used), ["note.txt"]);
});

test("setup refuses a file and a link that leads nowhere", async (t) => {
  const root = tempDir(t);
  writeFileSync(join(root, "file"), "mine");
  symlinkSync(join(root, "gone"), join(root, "link"));
  for (const name of ["file", "link"]) assert.equal((await setup(t, [join(root, name)])).status, 1, name);
  assert.equal(readFileSync(join(root, "file"), "utf8"), "mine");
  assert.equal(existsSync(join(root, "gone")), false);
});

test("without a Git identity, setup keeps the files, makes no commit and says what to do", async (t) => {
  const folder = join(tempDir(t), "home");
  const result = await setup(t, [folder], NOBODY);
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(files(folder), files(join(ROOT, "home")));
  assert.match(result.stdout, /git commit/);
});

test("--check passes on a new home and ignores the files that are yours", async (t) => {
  const folder = join(tempDir(t), "home");
  await setup(t, [folder]);
  for (const name of ["AGENTS.md", "README.md", ".pi/settings.json", ".pi/extensions/startup-report/checks.json"])
    writeFileSync(join(folder, name), "{}");
  mkdirSync(join(folder, ".pi/skills/mine"));
  writeFileSync(join(folder, ".pi/skills/mine/SKILL.md"), "mine");
  const result = await setup(t, ["--check", folder]);
  assert.equal(result.status, 0, result.stdout + result.stderr);
});

test("--check names each changed and missing template file and changes nothing", async (t) => {
  const folder = join(tempDir(t), "home");
  await setup(t, [folder]);
  const changed = ".pi/skills/hook-writing/SKILL.md";
  const missing = ".pi/extensions/skill-guard/rules.json";
  writeFileSync(join(folder, changed), "changed");
  rmSync(join(folder, missing));
  const before = files(folder);
  const result = await setup(t, ["--check", folder]);
  assert.equal(result.status, 1);
  assert.match(result.stdout, new RegExp(`changed: +${changed.replaceAll(".", "\\.")}`));
  assert.match(result.stdout, new RegExp(`missing: +${missing.replaceAll(".", "\\.")}`));
  assert.equal(result.stdout.match(/^(changed|missing):/gm).length, 2);
  assert.deepEqual(files(folder), before);
  assert.equal(readFileSync(join(folder, changed), "utf8"), "changed");
});

test("the command that --check suggests works in folders with spaces and quotes", async (t) => {
  const folder = join(tempDir(t), "Ann's home");
  await setup(t, [folder]);
  const changed = ".pi/skills/hook-writing/SKILL.md";
  writeFileSync(join(folder, changed), "changed\n");
  const { stdout } = await setup(t, ["--check", folder]);
  const command = /^ {2}(diff .*)$/m.exec(stdout)[1].replaceAll("<file>", changed);
  const shown = await run(t, "sh", ["-c", command]);
  assert.equal(shown.status, 1, shown.stderr);
  assert.match(shown.stdout, /^> changed$/m);
});

test("setup follows a link to an empty folder", async (t) => {
  const root = tempDir(t);
  mkdirSync(join(root, "real"));
  symlinkSync(join(root, "real"), join(root, "link"));
  const result = await setup(t, [join(root, "link")]);
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(files(join(root, "real")), files(join(ROOT, "home")));
});

test("a folder that setup cannot use gets a plain message, and no program trace", async (t) => {
  const root = tempDir(t);
  symlinkSync("loop", join(root, "loop"));
  writeFileSync(join(root, "file"), "mine");
  lockedDir(root);
  for (const name of ["loop", "file/below", ...(process.getuid?.() === 0 ? [] : ["locked"])]) {
    const { status, stderr } = await setup(t, [join(root, name)]);
    assert.equal(status, 1, name);
    assert.match(stderr, /^(Setup|\/).*\n$/, name);
  }
});

test("without Git, setup leaves nothing behind, so that it can run again", async (t) => {
  const root = tempDir(t);
  mkdirSync(join(root, "bin"));
  symlinkSync(process.execPath, join(root, "bin/node"));
  const result = await run(t, process.execPath, [join(ROOT, "lib/setup.mjs"), join(root, "home")], {
    PATH: join(root, "bin"),
  });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /needs Git/);
  assert.equal(existsSync(join(root, "home")), false);
});

test("--check reports a template file that became a folder as changed", async (t) => {
  const folder = join(tempDir(t), "home");
  await setup(t, [folder]);
  const file = ".pi/extensions/skill-guard/rules.json";
  rmSync(join(folder, file));
  mkdirSync(join(folder, file));
  const result = await setup(t, ["--check", folder]);
  assert.equal(result.status, 1);
  assert.match(result.stdout, /^changed: +\.pi\/extensions\/skill-guard\/rules\.json$/m);
});

test("--help prints the usage", async (t) => {
  for (const option of ["--help", "-h"]) {
    const result = await setup(t, [option]);
    assert.equal(result.status, 0, option);
    assert.match(result.stdout, /Usage: script\/setup[\s\S]*--help/);
  }
});

test("--check on a folder that is no home says so", async (t) => {
  const result = await setup(t, ["--check", tempDir(t)]);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /no home/);
});

test("--uninstall and --check without a folder change nothing and say why", async (t) => {
  for (const option of ["--uninstall", "--check"]) {
    const result = await setup(t, [option]);
    assert.equal(result.status, 0, option);
    assert.match(result.stdout, /nothing outside/i, option);
  }
});

test("wrong arguments exit 2 with the usage and create nothing", async (t) => {
  const root = tempDir(t);
  for (const args of [
    [],
    [""],
    ["--nothing"],
    [join(root, "a"), join(root, "b")],
    ["--check", join(root, "a"), join(root, "b")],
  ]) {
    const result = await setup(t, args);
    assert.equal(result.status, 2, args.join(" "));
    assert.match(result.stderr, /Usage: script\/setup/);
  }
  assert.deepEqual(readdirSync(root), []);
});

test("a folder that Git cannot write to is named, without asking for Git", {
  skip: process.getuid?.() === 0 && "root can write anywhere",
}, async (t) => {
  const folder = join(tempDir(t), "closed");
  mkdirSync(folder, { mode: 0o500 });
  const result = await run(t, "script/setup", [folder]);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /could not finish in .*closed: .*[Pp]ermission denied/);
  assert.doesNotMatch(result.stderr, /needs Git/);
  assert.deepEqual(readdirSync(folder), []);
});
