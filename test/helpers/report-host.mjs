import { cpSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { ROOT } from "./run.mjs";
import { tempDir } from "./temp.mjs";

/** A stand-in for Pi: a copy of the starter home with its startup report loaded, and a list of what the report adds. */
export async function reportHost(t) {
  const root = tempDir(t);
  const home = join(root, "home");
  cpSync(join(ROOT, "home"), home, { recursive: true });
  const kit = join(root, "node_modules/@earendil-works/pi-tui");
  mkdirSync(kit, { recursive: true });
  writeFileSync(
    join(kit, "package.json"),
    JSON.stringify({ name: "@earendil-works/pi-tui", type: "module", exports: "./index.js" }),
  );
  writeFileSync(
    join(kit, "index.js"),
    'export const parseColor = (text) => "parsed " + text;\nexport const visibleWidth = (text) => [...text].length;\n',
  );
  const handlers = {};
  const host = { root, home, entries: [] };
  const waiting = [];
  /** Resolves when the report has added its next entry. */
  host.next = () => new Promise((done) => waiting.push(done));
  (await import(pathToFileURL(join(home, ".pi/extensions/startup-report/index.ts")).href)).default({
    on: (event, handler) => (handlers[event] = handler),
    registerEntryRenderer: (type, renderer) => (host.renderer = { type, renderer }),
    appendEntry: (type, data) => {
      host.entries.push({ type, data });
      waiting.shift()?.();
    },
  });
  host.start = (reason = "startup", mode = "tui") => handlers.session_start({ reason }, { mode });
  host.stop = () => handlers.session_shutdown({}, {});
  /** The rows of an entry under a theme, whose colors are written out as marks. */
  host.draw = (entry, theme, width = 60) => {
    const marks = {
      bold: (text) => text,
      fg: (role, text) => `<${role}>${text}</>`,
      bg: (role, text) => `<${role}>${text}</>`,
      style: (text, { fg }) => `<${fg}>${text}</>`,
    };
    return host.renderer.renderer(entry, {}, { ...marks, ...theme }).render(width);
  };
  return host;
}
