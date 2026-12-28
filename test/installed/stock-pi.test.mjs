import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { run } from "../helpers/run.mjs";
import { tempDir } from "../helpers/temp.mjs";

const PI = process.env.HOME_REPO_TEMPLATE_PI ?? "pi";
const skip = spawnSync(PI, ["--version"]).status === 0 ? false : `no Pi at ${PI}`;
if (skip && process.env.CHECK_REQUIRE_ALL === "1") throw new Error(skip);
const IDENTITY = {
  GIT_AUTHOR_NAME: "A",
  GIT_AUTHOR_EMAIL: "a@example.invalid",
  GIT_COMMITTER_NAME: "A",
  GIT_COMMITTER_EMAIL: "a@example.invalid",
};

/** What Pi itself lists and loads in a folder, asked over its RPC mode with an empty agent folder. */
async function loaded(t, folder, trust) {
  const agent = tempDir(t);
  const probe = join(agent, "probe.ts");
  const answer = join(agent, "answer.json");
  writeFileSync(
    probe,
    `import { writeFileSync } from "node:fs";
export default (pi) => pi.on("session_start", () => writeFileSync(${JSON.stringify(answer)}, JSON.stringify(pi.getCommands())));`,
  );
  const child = spawn(PI, ["--mode", "rpc", "--no-session", trust, "-e", probe], {
    cwd: folder,
    env: { ...process.env, PI_CODING_AGENT_DIR: agent, PI_OFFLINE: "1", TMPDIR: agent },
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

for (const name of ["skill-guard", "startup-report"])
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
