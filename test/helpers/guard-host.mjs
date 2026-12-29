import { cpSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { pathToFileURL } from "node:url";
import { ROOT } from "./run.mjs";
import { tempDir } from "./temp.mjs";

/**
 * A stand-in for Pi: a copy of the starter home, its guard loaded, and a session branch the test fills.
 * @returns {Promise<any>}
 */
export async function guardHost(t, folder = "home") {
  const root = tempDir(t);
  const home = join(root, folder);
  cpSync(join(ROOT, "home"), home, { recursive: true });
  const names = ["writing-for-agents", "skill-writing", "hook-writing"];
  const file = Object.fromEntries(names.map((name) => [name, join(home, ".pi/skills", name, "SKILL.md")]));
  for (const name of names) {
    mkdirSync(dirname(file[name]), { recursive: true });
    writeFileSync(file[name], `---\nname: ${name}\ndescription: "Test."\n---\n\n# ${name}\n\nLine "one".\nLine two.\n`);
  }
  const host = {
    root,
    home,
    file,
    cwd: home,
    branch: [],
    commands: names.map((name) => ({ name: `skill:${name}`, source: "skill", sourceInfo: { path: file[name] } })),
  };
  let calls = 0;
  const load = async () => {
    const handlers = [];
    const module = await import(`${pathToFileURL(join(home, ".pi/extensions/skill-guard/index.ts")).href}?${++calls}`);
    module.default({
      on: (event, handler) => event === "tool_call" && handlers.push(handler),
      getCommands: () => host.commands,
    });
    host.handlers = handlers;
  };
  host.reload = load;
  /** The reason an edit is stopped, or null when it may run. */
  host.edit = async (path, toolName = "write") => {
    for (const handler of host.handlers) {
      const answer = await handler(
        { toolName, toolCallId: "edit", input: { path } },
        { cwd: host.cwd, sessionManager: { getBranch: () => host.branch } },
      );
      if (answer?.block) return answer.reason;
    }
    return null;
  };
  const result = (toolName, args, text, extra = {}) => {
    const id = `call-${++calls}`;
    host.branch = [
      ...host.branch,
      {
        type: "message",
        message: { role: "assistant", content: [{ type: "toolCall", id, name: toolName, arguments: args }] },
      },
      {
        type: "message",
        message: {
          role: "toolResult",
          toolCallId: id,
          toolName,
          isError: false,
          content: [{ type: "text", text }],
          ...extra,
        },
      },
    ];
  };
  host.read = (args, extra) => result("read", args, "the file", extra);
  host.codemode = (text, extra) => result("codemode", { code: "" }, text, extra);
  host.typed = (text) => {
    host.branch = [...host.branch, { type: "message", message: { role: "user", content: [{ type: "text", text }] } }];
  };
  await load();
  return host;
}
