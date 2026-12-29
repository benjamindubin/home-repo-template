import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { run } from "../helpers/run.mjs";
import { tempDir } from "../helpers/temp.mjs";

const PI = process.env.HOME_REPO_TEMPLATE_PI ?? "pi";
const found = await new Promise((done) => {
  const child = spawn(PI, ["--version"], { stdio: "ignore" });
  child.on("close", (code) => done(code === 0)).on("error", () => done(false));
});
const skip = found ? false : `no Pi at ${PI}`;
if (skip && process.env.CHECK_REQUIRE_ALL === "1") throw new Error(skip);
const IDENTITY = {
  GIT_AUTHOR_NAME: "A",
  GIT_AUTHOR_EMAIL: "a@example.invalid",
  GIT_COMMITTER_NAME: "A",
  GIT_COMMITTER_EMAIL: "a@example.invalid",
};

/** What Pi itself lists and loads in a folder, asked over its RPC mode with an empty agent folder. Or what `ask`, the
 * text of a function that gets `pi` and `ctx`, answers inside that Pi. */
async function loaded(t, folder, trust, ask = "(pi) => pi.getCommands()", { program = PI, env = {} } = {}) {
  const agent = tempDir(t);
  const probe = join(agent, "probe.ts");
  const answer = join(agent, "answer.json");
  writeFileSync(
    probe,
    `import { writeFileSync } from "node:fs";
const ask = ${ask};
export default (pi) => pi.on("session_start", async (event, ctx) => writeFileSync(${JSON.stringify(answer)}, JSON.stringify(await ask(pi, ctx))));`,
  );
  const child = spawn(program, ["--mode", "rpc", "--no-session", trust, "-e", probe], {
    cwd: folder,
    env: { ...process.env, PI_CODING_AGENT_DIR: agent, PI_OFFLINE: "1", TMPDIR: agent, ...env },
    signal: t.signal,
  });
  let out = "";
  child.stdout.on("data", (chunk) => (out += chunk));
  child.stderr.on("data", (chunk) => (out += chunk));
  child.stdin.end(`${JSON.stringify({ id: "1", type: "get_state" })}\n`);
  await new Promise((done, fail) => child.on("close", done).on("error", fail));
  assert.ok(existsSync(answer), `Pi ended without an answer: ${out}`);
  return { commands: JSON.parse(readFileSync(answer, "utf8")) };
}

test("stock Pi loads the four skills of a new home once it is trusted, and none before", { skip }, async (t) => {
  const home = join(tempDir(t), "home");
  assert.equal((await run(t, "script/setup", [home], IDENTITY)).status, 0);
  const skills = ({ commands }) =>
    commands
      .filter((c) => c.source === "skill" && c.sourceInfo.path.includes("/.pi/skills/"))
      .map((c) => c.name)
      .sort();
  assert.deepEqual(skills(await loaded(t, home, "--no-approve")), []);
  assert.deepEqual(skills(await loaded(t, home, "--approve")), [
    "skill:hook-writing",
    "skill:set-up-home",
    "skill:skill-writing",
    "skill:writing-for-agents",
  ]);
});

for (const name of ["format-check", "skill-guard", "startup-report"])
  test(`stock Pi loads the ${name} in a trusted home, and not when its own settings switch it off`, {
    skip,
  }, async (t) => {
    const home = join(tempDir(t), "home");
    await run(t, "script/setup", [home], IDENTITY);
    const mark = join(tempDir(t), "mark");
    const file = join(home, `.pi/extensions/${name}/index.ts`);
    writeFileSync(
      file,
      `import { appendFileSync } from "node:fs";\nappendFileSync(${JSON.stringify(mark)}, "loaded\\n");\n${readFileSync(file, "utf8")}`,
    );
    writeFileSync(mark, "");
    await loaded(t, home, "--no-approve");
    assert.equal(readFileSync(mark, "utf8"), "", "not trusted");
    await loaded(t, home, "--approve");
    assert.equal(readFileSync(mark, "utf8"), "loaded\n", "trusted");
    writeFileSync(join(home, ".pi/settings.json"), JSON.stringify({ extensions: [`-extensions/${name}/index.ts`] }));
    await loaded(t, home, "--approve");
    assert.equal(readFileSync(mark, "utf8"), "loaded\n", "switched off");
  });

test("the start command in a home's README leaves out the instructions above the home and loads its new skills", {
  skip,
}, async (t) => {
  const user = tempDir(t);
  const home = join(user, "home");
  assert.equal((await run(t, "script/setup", [home], IDENTITY)).status, 0);
  writeFileSync(join(user, "AGENTS.md"), "Words from the folder above.\n");
  mkdirSync(join(home, ".pi/skills/letters"));
  writeFileSync(join(home, ".pi/skills/letters/SKILL.md"), "---\nname: letters\ndescription: Letters\n---\nWrite.\n");
  mkdirSync(join(user, ".agents/skills/outside"), { recursive: true });
  writeFileSync(join(user, ".agents/skills/outside/SKILL.md"), "---\nname: outside\ndescription: X\n---\nWrite.\n");
  // The command says "pi". Here that is the Pi under test.
  const found = spawnSync("/bin/sh", ["-c", 'command -v "$1"', "sh", PI], { encoding: "utf8" }).stdout.trim();
  mkdirSync(join(user, "bin"));
  symlinkSync(found, join(user, "bin/pi"));
  const env = { HOME: user, PATH: `${join(user, "bin")}:${process.env.PATH}` };
  const ask = `(pi, ctx) => ({ prompt: ctx.getSystemPrompt(), skills: pi.getCommands().filter((c) => c.source === "skill").map((c) => c.name) })`;
  const plain = (await loaded(t, home, "--approve", ask, { env })).commands;
  assert.ok(plain.skills.includes("skill:outside"), "Pi loads the account's skills by itself");
  assert.match(plain.prompt, /Words from the folder above/, "Pi reads the folder above by itself");
  const command = /```sh\n(#!\/bin\/sh\n[\s\S]*?)```/.exec(readFileSync(join(home, "README.md"), "utf8"))?.[1];
  assert.ok(command, "the README of a home gives the command");
  const start = join(user, "start");
  writeFileSync(start, command, { mode: 0o755 });
  const own = (await loaded(t, user, "--approve", ask, { program: start, env })).commands;
  assert.doesNotMatch(own.prompt, /Words from the folder above/);
  assert.match(own.prompt, /Every session starts here/, "the home's own AGENTS.md");
  assert.deepEqual(own.skills.sort(), [
    "skill:hook-writing",
    "skill:letters",
    "skill:set-up-home",
    "skill:skill-writing",
    "skill:writing-for-agents",
  ]);
});

test("the format check gives Pi's own judgment of a skill", { skip }, async (t) => {
  const home = join(tempDir(t), "home");
  await run(t, "script/setup", [home], IDENTITY);
  const skill = (name, text) => {
    mkdirSync(join(home, ".pi/skills", name));
    writeFileSync(join(home, ".pi/skills", name, "SKILL.md"), text);
  };
  skill("letters", "---\nname: letters\ndescription: Write a letter\n---\nWrite.\n");
  skill("no-description", "---\nname: no-description\n---\nWrite.\n");
  skill("no-header", "Write.\n");
  skill("broken-header", "---\nname: broken-header\ndescription: [\n---\nWrite.\n");
  skill("other-name", "---\nname: letter\ndescription: Write a letter\n---\nWrite.\n");
  const names = [
    "letters",
    "no-description",
    "no-header",
    "broken-header",
    "other-name",
    "hook-writing",
    "set-up-home",
  ];
  const { commands: said } = await loaded(
    t,
    home,
    "--approve",
    `async (pi, ctx) => {
  let check;
  const { default: formatCheck } = await import(${JSON.stringify(join(home, ".pi/extensions/format-check/index.ts"))});
  formatCheck({ on: (event, handler) => (check = handler) });
  const said = {};
  for (const name of ${JSON.stringify(names)}) {
    const input = { path: ".pi/skills/" + name + "/SKILL.md" };
    said[name] = (await check({ toolName: "write", input, content: [], isError: false }, ctx))?.content[0].text ?? null;
  }
  return said;
}`,
  );
  assert.match(said["no-description"], /no-description\/SKILL\.md.*description is required/);
  assert.match(said["no-header"], /description is required/);
  assert.match(said["broken-header"], /broken-header\/SKILL\.md.*mistake/);
  assert.match(said["other-name"], /"letter".*"other-name"/);
  for (const name of ["letters", "hook-writing", "set-up-home"]) assert.equal(said[name], null, name);
});

test("the startup report draws with Pi's real themes and text widths", { skip }, async (t) => {
  const home = join(tempDir(t), "home");
  await run(t, "script/setup", [home], IDENTITY);
  const theme = join(tempDir(t), "theme.json");
  writeFileSync(theme, JSON.stringify({ vars: { "activity.header": "#4FC3F7" } }));
  const items = ["A folder named 日本語 is not there: 👩‍👩‍👧", "Second"];
  const { commands: drawn } = await loaded(
    t,
    home,
    "--approve",
    `async (pi, ctx) => {
  const { visibleWidth } = await import("@earendil-works/pi-tui");
  const { initTheme } = await import("@earendil-works/pi-coding-agent");
  let draw;
  const report = await import(${JSON.stringify(join(home, ".pi/extensions/startup-report/index.ts"))});
  report.default({ on() {}, registerEntryRenderer: (type, renderer) => (draw = renderer) });
  const rows = [];
  for (const name of ["dark", "light"])
    for (const sourcePath of [undefined, ${JSON.stringify(theme)}])
      for (const width of [8, 24, 80]) {
        initTheme(name);
        const real = ctx.ui.theme;
        const used = new Proxy(real, { get: (_, key) => {
          const value = key === "sourcePath" ? sourcePath : real[key];
          return typeof value === "function" ? value.bind(real) : value;
        } });
        const lines = draw({ data: { items: ${JSON.stringify(items)} } }, {}, used).render(width);
        rows.push({ width, widths: lines.map(visibleWidth), text: lines.join("\\n") });
      }
  return rows;
}`,
  );
  assert.equal(drawn.length, 12);
  for (const { width, widths, text } of drawn) {
    assert.ok(widths.length > 0);
    assert.ok(
      widths.every((/** @type {number} */ value) => value === width),
      `${width}: ${widths}`,
    );
    assert.ok(text.includes("\u001b["), "colored");
  }
  assert.notEqual(drawn[2].text, drawn[5].text, "a theme's own label color is used");
});
