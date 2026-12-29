import assert from "node:assert/strict";
import { cpSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";
import { ROOT } from "../helpers/run.mjs";
import { tempDir } from "../helpers/temp.mjs";

const SAVED = [{ type: "text", text: "Saved." }];

/** A copy of the starter home with its format check loaded. `save` writes a file and gives the warning, or null. */
async function checkedHome(t) {
  const root = tempDir(t);
  const home = join(root, "home");
  cpSync(join(ROOT, "home"), home, { recursive: true });
  const handlers = [];
  const { default: formatCheck } = await import(pathToFileURL(join(home, ".pi/extensions/format-check/index.ts")).href);
  formatCheck({ on: (event, handler) => event === "tool_result" && handlers.push(handler) });
  const result = async (path, more = {}) => {
    const event = { toolName: "write", input: { path }, content: SAVED, isError: false, ...more };
    let answer;
    for (const handler of handlers) answer = (await handler(event, { cwd: home })) ?? answer;
    return answer;
  };
  const save = async (path, text, more) => {
    const file = join(home, path);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, text);
    const answer = await result(path, more);
    assert.equal(readFileSync(file, "utf8"), text, "the file stays as it was saved");
    if (!answer) return null;
    assert.deepEqual(answer.content.slice(0, -1), SAVED, "what the tool said stays");
    return answer.content.at(-1).text;
  };
  return { root, home, result, save };
}

/** @type {[string, string, RegExp | null][]} */
const CASES = [
  ["AGENTS.md", " \n", /AGENTS\.md.*empty/],
  ["AGENTS.md", "# Home\n", null],
  [".pi/settings.json", '{ "packages": [ }', /settings\.json.*JSON/],
  [".pi/settings.json", '{ "packages": [] }', null],
  [".pi/extensions/ask/rules.json", "", /rules\.json.*JSON/],
  [".pi/extensions/ask/index.ts", "export default function (pi: any) { pi.on( }", /index\.ts.*mistake/],
  [".pi/extensions/ask/index.ts", "const ask = 1;\n", /index\.ts.*default export/],
  [".pi/extensions/ask.js", "const ask = 1;\n", /ask\.js.*default export/],
  [".pi/extensions/ask/index.ts", 'throw new Error("ran");\nexport default (pi: any) => {};\n', null],
  [".pi/extensions/ask/index.ts", "enum Kind { A }\nexport default (pi: any) => Kind.A;\n", null],
  [".pi/extensions/ask/index.ts", "function ask(pi: any) {}\nexport { ask as default };\n", null],
  [".pi/extensions/ask/words.mjs", "export const words = 1;\n", null],
  [".pi/extensions/ask/words.mjs", "export const = 1;\n", /words\.mjs.*mistake/],
  ["notes.json", "{", null],
  ["README.md", "", null],
];

test("a saved file with a mistake gives a warning that names it, and a good one gives none", async (t) => {
  const { save } = await checkedHome(t);
  for (const [path, text, expected] of CASES)
    for (const toolName of ["write", "edit"]) {
      const warning = await save(path, text, { toolName });
      if (expected) assert.match(warning ?? "", expected, `${toolName} ${path}: ${text}`);
      else assert.equal(warning, null, `${toolName} ${path}: ${text}`);
      assert.doesNotMatch(warning ?? "", /\{\w+\}/, "every blank in the message is filled in");
    }
});

test("only a finished write or edit inside this home is checked", async (t) => {
  const { root, home, result, save } = await checkedHome(t);
  assert.equal(await save("AGENTS.md", "", { isError: true }), null, "a failed write");
  assert.equal(await save("AGENTS.md", "", { toolName: "read" }), null, "another tool");
  writeFileSync(join(root, "AGENTS.md"), "");
  assert.equal(await result("../AGENTS.md"), undefined, "a file outside");
  symlinkSync(home, join(root, "link"));
  assert.ok(await result(join(root, "link/AGENTS.md")), "through a link into the home");
});

test("the structured part of a result stays, and a broken check says nothing", async (t) => {
  const { home, result, save } = await checkedHome(t);
  writeFileSync(join(home, "AGENTS.md"), "");
  assert.deepEqual((await result("AGENTS.md", { structuredContent: { ok: 1 } })).structuredContent, { ok: 1 });
  assert.equal(await result("gone/AGENTS.md"), undefined, "a file that is not there");
  rmSync(join(home, ".pi/extensions/format-check/messages.json"));
  assert.equal(await save("AGENTS.md", ""), null, "no messages");
});
