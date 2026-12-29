import assert from "node:assert/strict";
import { mkdirSync, readFileSync, renameSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { guardHost } from "../helpers/guard-host.mjs";

/** @type {[string, string[]][]} */
const CASES = [
  ["AGENTS.md", ["writing-for-agents"]],
  [".pi/skills/drafting/SKILL.md", ["writing-for-agents", "skill-writing"]],
  [".pi/skills/drafting/references/style.md", ["writing-for-agents"]],
  [".pi/skills/drafting/scripts/run.sh", []],
  [".pi/extensions/ask-first/index.ts", ["hook-writing"]],
  [".pi/extensions/skill-guard/rules.json", ["hook-writing"]],
  [".pi/settings.json", []],
  ["README.md", []],
  ["docs/AGENTS-notes.md", []],
];

test("each kind of file asks for its skills, and is allowed once they are read", async (t) => {
  const host = await guardHost(t);
  for (const [path, skills] of CASES) {
    const reason = await host.edit(path);
    if (!skills.length) assert.equal(reason, null, path);
    for (const name of Object.keys(host.file))
      assert.equal(reason?.includes(host.file[name]) ?? false, skills.includes(name), `${path}: ${name}`);
  }
  for (const path of Object.values(host.file)) host.read({ path });
  for (const [path] of CASES) assert.equal(await host.edit(path, "edit"), null, path);
});

test("the message names the file, says that nothing changed and how to switch the guard off", async (t) => {
  const host = await guardHost(t);
  const reason = await host.edit("AGENTS.md");
  assert.match(reason, /changed nothing/);
  assert.match(reason, /AGENTS\.md/);
  assert.match(reason, /-extensions\/skill-guard\/index\.ts/);
  assert.doesNotMatch(reason, /\{\w+\}/);
});

test("only a successful read of the whole skill counts", async (t) => {
  const host = await guardHost(t);
  const path = host.file["writing-for-agents"];
  const other = join(host.root, "SKILL.md");
  writeFileSync(other, readFileSync(path));
  /** @type {[string, any, any?][]} */
  const reads = [
    ["failed", { path }, { isError: true }],
    ["another file", { path: other }],
    ["the first lines", { path, limit: 3 }],
    ["cut short by Pi", { path }, { details: { truncation: { truncated: true, outputLines: 2 } } }],
  ];
  for (const [why, args, extra] of reads) {
    host.branch = [];
    host.read(args, extra);
    assert.notEqual(await host.edit("AGENTS.md"), null, why);
  }
  host.branch = [];
  host.read({ path, limit: 4 });
  host.read({ path, offset: 6 });
  assert.notEqual(await host.edit("AGENTS.md"), null, "a gap");
  host.read({ path, offset: 5, limit: 1 });
  assert.equal(await host.edit("AGENTS.md"), null, "parts that cover every line");
});

test("a read inside a codemode script counts when the whole text reached the agent", async (t) => {
  const host = await guardHost(t);
  const text = readFileSync(host.file["writing-for-agents"], "utf8");
  host.codemode(`Script completed\n${text.slice(0, 60)}`);
  assert.notEqual(await host.edit("AGENTS.md"), null, "a part");
  host.branch = [];
  host.codemode(`Script completed\n${text}\n`);
  assert.equal(await host.edit("AGENTS.md"), null, "plain text");
  host.branch = [];
  host.codemode(`Output:\n${JSON.stringify({ skill: text })}`);
  assert.equal(await host.edit("AGENTS.md"), null, "inside JSON");
});

test("a skill the person typed counts", async (t) => {
  const host = await guardHost(t);
  const path = host.file["hook-writing"];
  const body = readFileSync(path, "utf8").split("---\n").at(-1).trim();
  host.typed(
    `<skill name="hook-writing" location="${path}">\nReferences are relative to ${dirname(path)}.\n\n${body}\n</skill>`,
  );
  assert.equal(await host.edit(".pi/extensions/a.ts"), null);
  host.typed(`<skill name="writing-for-agents" location="${host.file["writing-for-agents"]}">\nshort\n</skill>`);
  assert.notEqual(await host.edit("AGENTS.md"), null, "a message without the skill's text");
});

test("the session's own record decides, after a reload and on another branch", async (t) => {
  const host = await guardHost(t);
  host.read({ path: host.file["writing-for-agents"] });
  await host.reload();
  assert.equal(await host.edit("AGENTS.md"), null, "a reload keeps what was read");
  host.branch = [];
  assert.notEqual(await host.edit("AGENTS.md"), null, "a branch without the read");
});

test("the guard judges the file that really changes, however its path is written", async (t) => {
  const host = await guardHost(t);
  symlinkSync(join(host.home, "AGENTS.md"), join(host.root, "note.txt"));
  for (const path of [join(host.root, "note.txt"), "./docs/../AGENTS.md", `file://${join(host.home, "AGENTS.md")}`])
    assert.notEqual(await host.edit(path), null, path);
  host.cwd = join(host.home, ".pi");
  assert.notEqual(await host.edit("../AGENTS.md"), null, "from a folder inside the home");
});

test("a path is taken as Pi takes it, also with unusual characters", async (t) => {
  const host = await guardHost(t, "my\u00A0home");
  assert.notEqual(await host.edit(join(host.home, "AGENTS.md")), null);
  host.read({ path: host.file["writing-for-agents"] });
  assert.equal(await host.edit(join(host.home, "AGENTS.md")), null, "the skill was read under its own path");
  host.branch = [];
  assert.equal(await host.edit("@AGENTS.md"), null, "Pi writes a file of that name");
});

test("a read and an edit find a file whose spaces were typed otherwise, as Pi's do, and a write does not", async (t) => {
  const host = await guardHost(t);
  mkdirSync(join(host.home, "my notes"));
  symlinkSync(join(host.home, "AGENTS.md"), join(host.home, "my notes/link to it"));
  symlinkSync(host.file["writing-for-agents"], join(host.home, "my notes/a skill"));
  const link = "my\u00A0notes/link\u00A0to\u00A0it";
  assert.notEqual(await host.edit(link, "edit"), null, "an edit reaches the file");
  assert.equal(await host.edit(link, "write"), null, "a write makes a new one");
  host.read({ path: "my\u00A0notes/a\u00A0skill" });
  assert.equal(await host.edit(link, "edit"), null, "a read reaches the skill");
});

test("a rule's folder may end with a slash", async (t) => {
  const host = await guardHost(t);
  const file = join(host.home, ".pi/extensions/skill-guard/rules.json");
  const { rules, message } = JSON.parse(readFileSync(file, "utf8"));
  for (const folder of ["letters", "letters/", "./letters"]) {
    writeFileSync(
      file,
      JSON.stringify({ rules: [...rules, { folder, is: "a letter", skills: ["skill-writing"] }], message }),
    );
    assert.notEqual(await host.edit("letters/a.txt"), null, folder);
    assert.equal(await host.edit("letters-old/a.txt"), null, folder);
  }
});

test("a typed skill counts when its file has Windows line ends", async (t) => {
  const host = await guardHost(t);
  const file = host.file["writing-for-agents"];
  const body = readFileSync(file, "utf8")
    .replace(/^---\n[\s\S]*?\n---\n/, "")
    .trim();
  writeFileSync(file, `\uFEFF${readFileSync(file, "utf8").replaceAll("\n", "\r\n")}`);
  host.typed(`<skill name="writing-for-agents" location="${file}">\n${body}\n</skill>`);
  assert.equal(await host.edit("AGENTS.md"), null);
});

test("files outside the home are never stopped", async (t) => {
  const host = await guardHost(t);
  const other = join(host.root, "other-project");
  mkdirSync(join(other, ".pi/extensions"), { recursive: true });
  for (const path of ["AGENTS.md", "SKILL.md", ".pi/extensions/a.ts"])
    assert.equal(await host.edit(join(other, path)), null, path);
});

test("a home reached through a link is still the home", async (t) => {
  const host = await guardHost(t);
  symlinkSync(host.home, join(host.root, "linked"));
  assert.notEqual(await host.edit(join(host.root, "linked/AGENTS.md")), null);
});

test("other tools pass", async (t) => {
  const host = await guardHost(t);
  for (const tool of ["read", "bash"]) assert.equal(await host.edit("AGENTS.md", tool), null, tool);
});

test("anything wrong with the guard lets the edit through", async (t) => {
  const host = await guardHost(t);
  assert.notEqual(await host.edit("AGENTS.md"), null);
  const rules = join(host.home, ".pi/extensions/skill-guard/rules.json");
  const all = host.commands;
  host.commands = [];
  assert.equal(await host.edit("AGENTS.md"), null, "Pi does not list the skill");
  host.commands = all;
  renameSync(host.file["writing-for-agents"], `${host.file["writing-for-agents"]}.gone`);
  assert.equal(await host.edit("AGENTS.md"), null, "the skill's file is gone");
  renameSync(`${host.file["writing-for-agents"]}.gone`, host.file["writing-for-agents"]);
  assert.notEqual(await host.edit("AGENTS.md"), null);
  for (const text of ["not json", "{}", '{"rules":[{"name":5}]}']) {
    writeFileSync(rules, text);
    assert.equal(await host.edit("AGENTS.md"), null, text);
  }
  rmSync(rules);
  assert.equal(await host.edit("AGENTS.md"), null, "no rules file");
});
