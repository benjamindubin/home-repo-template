import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { cardLines, themeColor } from "../../home/.pi/extensions/startup-report/card.mjs";
import { report } from "../../home/.pi/extensions/startup-report/report.mjs";
import { reportHost } from "../helpers/report-host.mjs";
import { ROOT, run, git as runGit } from "../helpers/run.mjs";
import { lockedDir, tempDir } from "../helpers/temp.mjs";

const ID = ["-c", "user.name=A", "-c", "user.email=a@example.invalid", "-c", "commit.gpgsign=false"];
const git = (t, folder, ...args) => runGit(t, folder, ...ID, ...args);

/** A filled-in, committed home. The test changes one thing in it. */
async function madeHome(t) {
  const home = join(tempDir(t), "home");
  cpSync(join(ROOT, "home"), home, { recursive: true });
  writeFileSync(join(home, "AGENTS.md"), "# Home\n\nAll filled in.\n");
  await git(t, home, "init", "-q", "-b", "main");
  await git(t, home, "add", "-A");
  await git(t, home, "commit", "-qm", "x");
  return home;
}
const checks = async (t, home, value) => {
  writeFileSync(
    join(home, ".pi/extensions/startup-report/checks.json"),
    typeof value === "string" ? value : JSON.stringify(value),
  );
  await git(t, home, "commit", "-qam", "checks");
};

/** A check that runs for a minute. It leaves the file `started`, with its process ID, and `finished` only if nobody ends it. */
const slowCheck = (folder) => ({
  name: "Slow",
  command: [
    "node",
    "-e",
    'const fs = require("node:fs"); fs.writeFileSync("started", String(process.pid)); setTimeout(() => fs.writeFileSync("finished", ""), 60000);'.replace(
      /"(started|finished)"/g,
      (_, name) => JSON.stringify(join(folder, name)),
    ),
  ],
});

test("a home in order has nothing to report, also without an online copy", async (t) => {
  assert.deepEqual(await report(await madeHome(t)), []);
});

test("a home that is not filled in says how to fill it in", async (t) => {
  const home = await madeHome(t);
  cpSync(join(ROOT, "home/AGENTS.md"), join(home, "AGENTS.md"));
  await git(t, home, "commit", "-qam", "x");
  const items = await report(home);
  assert.equal(items.length, 1);
  assert.match(items[0], /\/skill:set-up-home/);
});

test("a home whose setup stopped halfway says so, in the words that the setup skill writes", async (t) => {
  const home = await madeHome(t);
  const skill = readFileSync(join(ROOT, "home/.pi/skills/set-up-home/SKILL.md"), "utf8");
  const [left] = /^ *> (.*Still open:.*)$/m.exec(skill)?.slice(1) ?? [];
  assert.ok(left, "the skill gives the paragraph to leave in AGENTS.md");
  writeFileSync(join(home, "AGENTS.md"), `# Home\n\n${left}\n`);
  await git(t, home, "commit", "-qam", "x");
  const items = await report(home);
  assert.equal(items.length, 1);
  assert.match(items[0], /not finished.*\/skill:set-up-home/);
});

test("changes that are not saved in Git are counted", async (t) => {
  const home = await madeHome(t);
  writeFileSync(join(home, "README.md"), "changed");
  writeFileSync(join(home, "new.md"), "new");
  const items = await report(home);
  assert.equal(items.length, 1);
  assert.match(items[0], /2 files/);
});

test("commits that the online copy lacks are counted, without going online", async (t) => {
  const home = await madeHome(t);
  const online = join(tempDir(t), "online.git");
  await git(t, home, "init", "-q", "--bare", online);
  await git(t, home, "remote", "add", "origin", online);
  await git(t, home, "push", "-q", "-u", "origin", "main");
  assert.deepEqual(await report(home), []);
  await git(t, home, "commit", "-q", "--allow-empty", "-m", "y");
  rmSync(online, { recursive: true });
  const items = await report(home);
  assert.equal(items.length, 1);
  assert.match(items[0], /1 commit /);
});

test("an online copy that Git cannot compare with is reported", async (t) => {
  const home = await madeHome(t);
  const online = join(tempDir(t), "online.git");
  await git(t, home, "init", "-q", "--bare", online);
  await git(t, home, "remote", "add", "origin", online);
  for (const when of ["never sent", "sent without a link"]) {
    const items = await report(home);
    assert.equal(items.length, 1, when);
    assert.match(items[0], /online copy/, when);
    await git(t, home, "push", "-q", "origin", "main");
  }
  await git(t, home, "push", "-q", "-u", "origin", "main");
  assert.deepEqual(await report(home), []);
});

test("a missing program, a missing folder and a failed check are each named", async (t) => {
  const home = await madeHome(t);
  mkdirSync(join(home, "../there"));
  await checks(t, home, {
    commands: ["git", "no-such-program-here"],
    folders: ["../there", "../gone"],
    checks: [
      { name: "Calendar", command: ["sh", "-c", "exit 0"] },
      { name: "Work mail", command: ["sh", "-c", "echo secret-detail; exit 3"] },
      { name: "Issue tracker", command: ["no-such-program-here"] },
    ],
  });
  const items = await report(home);
  assert.equal(items.length, 4, items.join("\n"));
  for (const [i, word] of ["no-such-program-here", "../gone", "Work mail", "Issue tracker"].entries())
    assert.ok(items[i].includes(word), word);
  assert.doesNotMatch(items.join(" "), /secret-detail/);
});

test("a check that found something can say so in its own words", async (t) => {
  const home = await madeHome(t);
  const check = (name, command) => ({ name, command, message: `${name} found something.` });
  await checks(t, home, {
    checks: [
      check("Quiet", ["true"]),
      check("Finder", ["sh", "-c", "exit 1"]),
      check("Broken", ["sh", "-c", "exit 2"]),
      check("Stopped", ["sh", "-c", "kill -KILL $$"]),
      check("Absent", ["no-such-program-here"]),
      { name: "Plain", command: ["false"] },
      { name: "Blank", command: ["false"], message: " " },
      { name: "Number", command: ["false"], message: 5 },
    ],
  });
  assert.deepEqual(await report(home), [
    "Finder found something.",
    ...["Broken", "Stopped", "Absent", "Plain", "Blank", "Number"].map(
      (name) => `${name} did not answer as expected. Ask Pi to look into it.`,
    ),
  ]);
});

test("a broken checks file is reported, and the other checks still run", async (t) => {
  const home = await madeHome(t);
  await checks(t, home, "not json");
  writeFileSync(join(home, "new.md"), "new");
  const items = await report(home);
  assert.equal(items.length, 2);
  assert.ok(items.some((item) => item.includes("checks.json")));
});

test("a checks file with the wrong shape is reported", async (t) => {
  const home = await madeHome(t);
  for (const wrong of [
    "[]",
    '"git"',
    "5",
    "null",
    '{"commands":"git"}',
    '{"checks":[{"name":"","command":["true"]}]}',
  ]) {
    await checks(t, home, wrong);
    const items = await report(home);
    assert.equal(items.length, 1, wrong);
    assert.ok(items[0].includes("checks.json"), wrong);
  }
});

test("a folder that cannot be looked at is named, and the other checks still run", async (t) => {
  const home = await madeHome(t);
  symlinkSync("loop", join(home, "../loop"));
  await checks(t, home, { folders: ["../loop"] });
  writeFileSync(join(home, "new.md"), "new");
  const items = await report(home);
  assert.equal(items.length, 2);
  assert.ok(items[1].includes("../loop"));
});

test("run by hand it prints the report, also through a link to the home", async (t) => {
  const home = await madeHome(t);
  const link = join(home, "../link");
  symlinkSync(home, link);
  for (const folder of [home, link])
    assert.equal(
      (await run(t, "node", [join(folder, ".pi/extensions/startup-report/report.mjs")])).stdout,
      "HOME: all in order\n",
      folder,
    );
});

/** Waits until a slow check has started and returns its process ID. */
async function startedCheck(mark, ended) {
  while (!existsSync(mark) || !readFileSync(mark, "utf8").trim()) {
    assert.equal(ended(), false, "the report ended without starting the check");
    await new Promise((done) => setTimeout(done, 5));
  }
  return Number(readFileSync(mark, "utf8"));
}

/** True while a process runs. In a container it can stay listed after its end, marked Z. */
function runs(pid) {
  try {
    process.kill(pid, 0);
    return !(existsSync(`/proc/${pid}/stat`) && readFileSync(`/proc/${pid}/stat`, "utf8").includes(") Z "));
  } catch {
    return false;
  }
}

/** Waits until a process has ended. */
async function gone(pid) {
  while (runs(pid)) await new Promise((done) => setTimeout(done, 5));
}

test("stopping the report ends a check that is still running, and what it started", async (t) => {
  const home = await madeHome(t);
  const folder = tempDir(t);
  const slow = slowCheck(folder);
  const inner = join(folder, "inner");
  const script = `node -e 'require("node:fs").writeFileSync(process.argv[1], String(process.pid)); setTimeout(() => {}, 60000)' "$0" & wait`;
  await checks(t, home, { checks: [slow, { name: "Script", command: ["sh", "-c", script, inner] }] });
  const stop = new AbortController();
  let ended = false;
  const running = report(home, stop.signal).finally(() => {
    ended = true;
  });
  const pids = [await startedCheck(join(folder, "started"), () => ended), await startedCheck(inner, () => ended)];
  const from = Date.now();
  stop.abort();
  await running;
  for (const pid of pids) await gone(pid);
  assert.equal(existsSync(join(folder, "finished")), false, "the check ran to its end");
  assert.ok(Date.now() - from < 30000, "the checks ended by themselves");
});

test("a report that is stopped before it starts runs nothing", async (t) => {
  const home = await madeHome(t);
  const mark = join(tempDir(t), "ran");
  await checks(t, home, { checks: [{ name: "Mark", command: ["sh", "-c", 'echo x > "$0"', mark] }] });
  await report(home, AbortSignal.abort());
  assert.equal(existsSync(mark), false);
});

test("ending a report that was run by hand ends its checks", async (t) => {
  for (const [signal, code] of /** @type {[NodeJS.Signals, number][]} */ ([
    ["SIGINT", 130],
    ["SIGTERM", 143],
  ])) {
    const home = await madeHome(t);
    const folder = tempDir(t);
    await checks(t, home, { checks: [slowCheck(folder)] });
    const child = spawn("node", [join(home, ".pi/extensions/startup-report/report.mjs")], { signal: t.signal });
    const ended = new Promise((done) => child.on("close", done));
    const pid = await startedCheck(join(folder, "started"), () => child.exitCode !== null);
    child.kill(signal);
    assert.equal(await ended, code, signal);
    await gone(pid);
    assert.equal(existsSync(join(folder, "finished")), false, signal);
  }
});

test("a check may print a lot, leave a helper behind and take an empty argument", async (t) => {
  const home = await madeHome(t);
  const list = [
    { name: "Loud", command: ["node", "-e", "process.stdout.write('x'.repeat(5e6))"] },
    { name: "Empty", command: ["node", "-e", "process.exit(process.argv[1] === '' ? 0 : 1)", ""] },
  ];
  await checks(t, home, { checks: list });
  assert.deepEqual(await report(home), []);
  const helper = join(tempDir(t), "helper");
  await checks(t, home, { checks: [{ name: "Helper", command: ["sh", "-c", 'sleep 20 & echo $! > "$0"', helper] }] });
  const from = Date.now();
  const items = await report(home);
  const took = Date.now() - from;
  const pid = Number(readFileSync(helper, "utf8"));
  t.after(() => {
    try {
      process.kill(pid);
    } catch {
      // It has ended by itself.
    }
  });
  assert.deepEqual(items, []);
  assert.ok(took < 10000, "the report waited for the helper");
});

test("a folder that may not be opened is named", { skip: process.getuid?.() === 0 }, async (t) => {
  const home = await madeHome(t);
  await checks(t, home, { folders: [lockedDir(tempDir(t))] });
  assert.equal((await report(home)).length, 1);
});

test("new files count also when Git is set to hide them", async (t) => {
  const home = await madeHome(t);
  await git(t, home, "config", "status.showUntrackedFiles", "no");
  writeFileSync(join(home, "new.md"), "new");
  assert.equal((await report(home)).length, 1);
});

const paint = (role, text) => `<${role}>${text}</${role}>`;
const plain = (line) => line.replace(/<\/?\w+>/g, "");
const width = (text) => [...text].length;

test("nothing to report is one quiet line, and items stand in a frame", () => {
  const quiet = cardLines([], { columns: 50, width, paint });
  assert.equal(quiet.length, 1);
  assert.match(quiet[0], /<label>HOME<\/label>/);
  const lines = cardLines(["First thing to do", "Second"], { columns: 50, width, paint });
  assert.match(lines[0], /<label>HOME<\/label>/);
  assert.match(plain(lines[0]), /^╭.*╮$/);
  assert.match(plain(lines.at(-1)), /^╰.*╯$/);
  assert.ok(lines.some((line) => plain(line).includes("First thing to do")));
});

test("every row is exactly as wide as the terminal, and long text loses no word", () => {
  const long =
    "A rather long sentence about a folder that is not where it should be, with averyveryverylongwordinside it";
  for (const columns of [1, 2, 5, 11, 12, 20, 80, 200]) {
    for (const items of [[], [long, "Short"]])
      for (const line of cardLines(items, { columns, width, paint }))
        assert.equal(width(plain(line)), columns, `${columns}`);
  }
  const text = cardLines([long], { columns: 40, width, paint })
    .map((line) => plain(line).replace(/^│|│$/g, ""))
    .join("")
    .replace(/\s+/g, "");
  assert.ok(text.includes(long.replace(/\s+/g, "")));
});

test("a sign made of several characters is never split", () => {
  // As in a terminal: the warning sign takes one column, and two with the character that makes it an emoji.
  const columnsOf = (text) =>
    Array.from(new Intl.Segmenter().segment(text), ({ segment }) => (segment.length > 1 ? 2 : 1)).reduce(
      (sum, one) => sum + one,
      0,
    );
  const sign = "\u26A0\uFE0F";
  for (let columns = 8; columns < 24; columns += 1) {
    const lines = cardLines([`aaaaaa${sign}bbbbbb`], { columns, width: columnsOf, paint }).map(plain);
    assert.ok(
      lines.some((line) => line.includes(sign)),
      `${columns}: ${lines.join("\n")}`,
    );
  }
});

test("the color is the theme's header color, followed through its names", () => {
  assert.equal(themeColor({ label: "#4FC3F7", "activity.header": "label" }), "#4FC3F7");
  assert.equal(themeColor({ "activity.header": "#FF0033" }), "#FF0033");
  assert.equal(themeColor({ blue: "#4FC3F7", label: "blue", "activity.header": "label" }), "#4FC3F7");
  for (const vars of [
    undefined,
    {},
    { "activity.header": "gone" },
    { a: "activity.header", "activity.header": "a" },
    { "activity.header": 5 },
  ])
    assert.equal(themeColor(vars), undefined);
});

test("a session in the terminal gets one report; a reload and other modes get none", async (t) => {
  // Each has its own host: a second start on one host would end the report of the first, and hide it.
  const [reloaded, other, host] = [await reportHost(t), await reportHost(t), await reportHost(t)];
  await reloaded.start("reload");
  await other.start("startup", "rpc");
  const shown = host.next();
  await host.start();
  await shown;
  await new Promise((done) => setTimeout(done, 200));
  assert.deepEqual([...reloaded.entries, ...other.entries], []);
  assert.equal(host.entries.length, 1);
  assert.equal(host.entries[0].type, host.renderer.type);
  assert.ok(host.entries[0].data.items.some((item) => item.includes("/skill:set-up-home")));
});

test("closing the session ends the checks that run, and adds nothing", async (t) => {
  const host = await reportHost(t);
  const mark = join(host.root, "started");
  writeFileSync(
    join(host.home, ".pi/extensions/startup-report/checks.json"),
    JSON.stringify({ checks: [slowCheck(host.root)] }),
  );
  await host.start();
  const pid = await startedCheck(mark, () => host.entries.length > 0);
  await host.stop();
  await gone(pid);
  assert.equal(existsSync(join(host.root, "finished")), false, "the check ran to its end");
  await new Promise((done) => setTimeout(done, 20));
  assert.deepEqual(host.entries, []);
});

test("the title takes the theme's header color, or its accent, and rows fit the terminal", async (t) => {
  const host = await reportHost(t);
  const themeFile = join(host.root, "theme.json");
  writeFileSync(themeFile, JSON.stringify({ vars: { label: "#4FC3F7", "activity.header": "label" } }));
  const entry = { data: { items: ["Something"] } };
  assert.ok(host.draw(entry, { sourcePath: themeFile })[0].includes("<parsed #4FC3F7>HOME</>"));
  assert.ok(host.draw(entry, {})[0].includes("<accent>HOME</>"));
  for (const columns of [5, 12, 13, 80])
    for (const row of host.draw(entry, {}, columns)) assert.equal([...row.replace(/<[^>]*>/g, "")].length, columns);
});
