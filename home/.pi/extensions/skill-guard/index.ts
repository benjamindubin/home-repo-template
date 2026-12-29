// The skill guard. Before a write or an edit of a file in this home, it checks that the agent has read the skills that
// rules.json names for that kind of file. If not, it stops the edit and says what to read.
//
// It reminds, and it is no security boundary:
// - It sees Pi's write and edit tools. It does not see files that a shell command or another program writes.
// - It judges files inside this home only.
// - Anything wrong with the guard lets the edit through: a missing or broken rules file, or a skill that Pi does not
//   list or that cannot be read.
//
// What counts as read is in the session's own record, looked up at each edit: whole reads with the read tool, reads
// inside a codemode script whose full text reached the agent, and a skill the person typed as /skill:<name>. So a
// reload, a resumed session and another branch all give the right answer.

import { existsSync, readFileSync, realpathSync } from "node:fs";
import { homedir } from "node:os";
import { basename, dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

type Rule = { name?: string; folder?: string; ending?: string; is: string; skills: string[] };

const HERE = dirname(realpathSync(fileURLToPath(import.meta.url)));
const HOME = resolve(HERE, "../../..");

/** Where Pi's own tools look for this argument: the path as it is written. */
function writtenPath(file: string, cwd: string): string {
  if (file === "~" || file.startsWith("~/")) return join(homedir(), file.slice(1));
  return resolve(cwd, file.startsWith("file://") ? fileURLToPath(file) : file);
}

/** The file Pi's read and edit find: when no file has the path as written, the one with plain spaces in it. */
function foundPath(file: string, cwd: string): string {
  const written = writtenPath(file, cwd);
  if (existsSync(written)) return written;
  const plain = writtenPath(file.replace(/[\u00A0\u2000-\u200A\u202F\u205F\u3000]/g, " "), cwd);
  return existsSync(plain) ? plain : written;
}

/** The file behind any links. For a file that does not exist yet, its nearest existing folder decides. */
function realFile(path: string): string {
  try {
    return realpathSync(path);
  } catch {
    const up = dirname(path);
    return up === path ? path : join(realFile(up), basename(path));
  }
}

function readRules(): { rules: Rule[]; message: string } {
  const { rules, message } = JSON.parse(readFileSync(join(HERE, "rules.json"), "utf8"));
  const text = (value: unknown) => typeof value === "string";
  const optional = (value: unknown) => value === undefined || text(value);
  const valid = (rule: Rule) =>
    text(rule.is) &&
    Array.isArray(rule.skills) &&
    rule.skills.every(text) &&
    [rule.name, rule.folder, rule.ending].every(optional) &&
    Boolean(rule.name ?? rule.folder);
  if (!text(message) || !Array.isArray(rules) || !rules.every(valid))
    throw new Error("rules.json does not follow the format");
  return { rules, message };
}

function applies(rule: Rule, file: string): boolean {
  if (rule.name !== undefined && basename(file) !== rule.name) return false;
  if (rule.folder !== undefined && !file.startsWith(`${rule.folder.replace(/^\.\//, "").replace(/\/+$/, "")}/`))
    return false;
  return rule.ending === undefined || file.endsWith(rule.ending);
}

/** The lines a finished read returned: the first one, and how many. */
function linesRead(args: any, details: any): { start: number; count: number } {
  const start = Math.max(1, Math.floor(Number(args.offset)) || 1);
  const cut = details?.truncation;
  if (cut?.firstLineExceedsLimit) return { start, count: 0 };
  if (cut?.truncated) return { start, count: Number(cut.outputLines) || 0 };
  return { start, count: args.limit == null ? Number.POSITIVE_INFINITY : Number(args.limit) || 0 };
}

function wasRead(skill: string, branch: any[], cwd: string): boolean {
  const text = readFileSync(skill, "utf8");
  const lines = text.replace(/\n$/, "").split("\n").length;
  const inJson = JSON.stringify(text.trim()).slice(1, -1);
  // Pi drops the header and evens out the line ends before it puts a typed skill into the session.
  const body = text
    .replace(/^\uFEFF/, "")
    .replace(/\r\n?/g, "\n")
    .replace(/^---\n[\s\S]*?\n---\n/, "")
    .trim();
  const target = realpathSync(skill);
  const paths = new Map<string, any>();
  const spans: { start: number; count: number }[] = [];
  for (const entry of branch) {
    const message = entry?.type === "message" ? entry.message : undefined;
    const parts =
      typeof message?.content === "string" ? [{ type: "text", text: message.content }] : (message?.content ?? []);
    const said = parts.filter((part: any) => part?.type === "text").map((part: any) => String(part.text));
    if (message?.role === "assistant") {
      for (const part of parts)
        if (part?.type === "toolCall" && part.name === "read") paths.set(part.id, part.arguments);
    } else if (message?.role === "user") {
      const typed = said.some((value: string) => {
        const location = /^<skill name="[^"]+" location="([^"]+)">\n/.exec(value)?.[1];
        return location !== undefined && realFile(location) === target && value.includes(body);
      });
      if (typed) return true;
    } else if (message?.role === "toolResult" && !message.isError) {
      if (
        message.toolName === "codemode" &&
        said.some((value: string) => value.includes(text.trim()) || value.includes(inJson))
      )
        return true;
      const args = message.toolName === "read" ? paths.get(message.toolCallId) : undefined;
      if (typeof args?.path === "string" && realFile(foundPath(args.path, cwd)) === target)
        spans.push(linesRead(args, message.details));
    }
  }
  let reached = 0;
  for (const { start, count } of spans.sort((a, b) => a.start - b.start))
    if (start <= reached + 1) reached = Math.max(reached, start + count - 1);
  return reached >= lines;
}

export default function skillGuard(pi: any) {
  pi.on("tool_call", async (event: any, ctx: any) => {
    try {
      if (event.toolName !== "write" && event.toolName !== "edit") return undefined;
      const place = event.toolName === "edit" ? foundPath : writtenPath;
      const file = relative(HOME, realFile(place(event.input.path, ctx.cwd)))
        .split(sep)
        .join("/");
      if (file === "" || file === ".." || file.startsWith("../")) return undefined;
      const { rules, message } = readRules();
      const matching = rules.filter((rule) => applies(rule, file));
      const names = [...new Set(matching.flatMap((rule) => rule.skills))];
      const branch = ctx.sessionManager.getBranch();
      const unread = names
        .map(
          (name) =>
            pi.getCommands().find((command: any) => command.source === "skill" && command.name === `skill:${name}`)
              .sourceInfo.path,
        )
        .filter((skill) => !wasRead(skill, branch, ctx.cwd));
      if (!unread.length) return undefined;
      const values: Record<string, string> = { file, is: matching[0].is, skills: unread.join(" and ") };
      return { block: true, reason: message.replace(/\{(\w+)\}/g, (whole, key) => values[key] ?? whole) };
    } catch {
      return undefined;
    }
  });
}
