// The format check. After Pi's write or edit tool has saved a file of this home, it looks for mistakes that would keep
// Pi from loading the file, and adds a warning to what the agent sees.
//
// - It only warns. It never stops or undoes an edit, and it never runs the code that it checks.
// - It looks at AGENTS.md, SKILL.md, .pi/settings.json, and the code and JSON files below .pi/extensions.
// - It does not see files that a shell command or another program writes.
// - It checks the form, not whether a hook or a skill does its job.
// - Anything wrong with the check itself, or a Node without the code checker, leaves the result as it was.

import { readFileSync, realpathSync } from "node:fs";
import * as nodeModule from "node:module";
import { homedir } from "node:os";
import { basename, dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

type Problem = { key: string; values?: Record<string, string> };

const HERE = dirname(realpathSync(fileURLToPath(import.meta.url)));
const HOME = resolve(HERE, "../../..");
const PI: string = "@earendil-works/pi-coding-agent";

const reason = (error: any): string => String(error?.message ?? error).split("\n")[0];

/** Pi's own judgment of the skill, and that its name is the name of its folder. */
async function skillProblem(path: string): Promise<Problem | undefined> {
  const folder = dirname(path);
  const { skills, diagnostics } = (await import(PI)).loadSkillsFromDir({ dir: folder, source: "format-check" });
  if (diagnostics.length) return { key: "skill", values: { reason: reason(diagnostics[0]) } };
  const name = skills[0]?.name;
  if (name === undefined || name === basename(folder)) return undefined;
  return { key: "skill_name", values: { name, folder: basename(folder) } };
}

function codeProblem(file: string, text: string): Problem | undefined {
  const typed = file.endsWith(".ts");
  try {
    if (nodeModule.stripTypeScriptTypes(text) !== text && !typed) return { key: "typescript" };
  } catch (error: any) {
    if (error?.code === "ERR_INVALID_TYPESCRIPT_SYNTAX") return { key: "code", values: { reason: reason(error) } };
    // Correct TypeScript that Node cannot strip, such as an enum. Pi loads it from a .ts file.
    if (error?.code === "ERR_UNSUPPORTED_TYPESCRIPT_SYNTAX" && !typed) return { key: "typescript" };
  }
  const loadedByPi = /^\.pi\/extensions\/([^/]+|[^/]+\/index)\.(ts|js)$/.test(file);
  return loadedByPi && !/\bexport\s+default\b|\bas\s+default\b/.test(text) ? { key: "no_default" } : undefined;
}

async function problemOf(file: string, path: string): Promise<Problem | undefined> {
  const inExtensions = file.startsWith(".pi/extensions/");
  if (basename(file) === "SKILL.md") return skillProblem(path);
  if (basename(file) === "AGENTS.md") return readFileSync(path, "utf8").trim() ? undefined : { key: "empty" };
  if (file === ".pi/settings.json" || (inExtensions && file.endsWith(".json"))) {
    try {
      JSON.parse(readFileSync(path, "utf8"));
      return undefined;
    } catch (error) {
      return { key: "json", values: { reason: reason(error) } };
    }
  }
  return inExtensions && /\.(ts|js|mjs)$/.test(file) ? codeProblem(file, readFileSync(path, "utf8")) : undefined;
}

export default function formatCheck(pi: any) {
  pi.on("tool_result", async (event: any, ctx: any) => {
    try {
      if (event.isError || (event.toolName !== "write" && event.toolName !== "edit")) return undefined;
      const written: string = event.input.path;
      const plain = written.startsWith("file://")
        ? fileURLToPath(written)
        : written.replace(/^~(?=\/)/, () => homedir());
      const path = realpathSync(resolve(ctx.cwd, plain));
      const file = relative(HOME, path).split(sep).join("/");
      if (file.startsWith("../")) return undefined;
      const problem = await problemOf(file, path);
      if (!problem) return undefined;
      const messages = JSON.parse(readFileSync(join(HERE, "messages.json"), "utf8"));
      const fill = (text: string, values: Record<string, string>) =>
        text.replace(/\{(\w+)\}/g, (whole, key) => values[key] ?? whole);
      const text = fill(messages.warning, { file, problem: fill(messages[problem.key], problem.values ?? {}) });
      return { content: [...event.content, { type: "text", text }], structuredContent: event.structuredContent };
    } catch {
      return undefined;
    }
  });
}
