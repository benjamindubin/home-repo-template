// The startup report. When a session starts in this home, it checks the home and draws what needs a look.
//
// - It only reads, and it holds nothing up: the session is ready while the checks run.
// - It never reaches the model. An agent that needs it runs report.mjs.
// - It draws in Pi's terminal interface only, and not again after /reload.
// - The title takes the active theme's vars["activity.header"], which pi-midnight sets to the label color the person
//   chose. Another theme gives its accent color.
// - Any failure here leaves the session without a report and changes nothing else.
// - It does not limit how long a check may take. Closing the session ends the checks that still run.

import { readFileSync, realpathSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseColor, visibleWidth } from "@earendil-works/pi-tui";
import { cardLines, themeColor } from "./card.mjs";
import { report } from "./report.mjs";

const HOME = resolve(dirname(realpathSync(fileURLToPath(import.meta.url))), "../../..");
const ENTRY = "home-startup-report";

function painter(theme: any) {
  let vars: any;
  try {
    vars = JSON.parse(readFileSync(theme.sourcePath, "utf8")).vars;
  } catch {
    // Pi's built-in themes have no file.
  }
  const color = themeColor(vars);
  const roles: Record<string, (text: string) => string> = {
    label: (text) =>
      color ? theme.style(text, { fg: parseColor(color), bold: true }) : theme.fg("accent", theme.bold(text)),
    frame: (text) => theme.fg(theme.appearance === "light" ? "muted" : "borderMuted", text),
    muted: (text) => theme.fg("muted", text),
    text: (text) => theme.fg("text", text),
    strip: (text) => theme.bg("toolPendingBg", text),
  };
  return (role: string, text: string) => roles[role](text);
}

export default function startupReport(pi: any) {
  let current: AbortController | undefined;

  pi.registerEntryRenderer(ENTRY, (entry: any, _options: any, theme: any) => {
    const paint = painter(theme);
    return {
      invalidate() {},
      render(width: number) {
        const side = width > 12 ? 1 : 0;
        const margin = " ".repeat(side);
        return cardLines(entry.data.items, { columns: width - 2 * side, width: visibleWidth, paint }).map(
          (line: string) => margin + line + margin,
        );
      },
    };
  });

  pi.on("session_start", async (event: any, ctx: any) => {
    current?.abort();
    if (ctx.mode !== "tui" || event.reason === "reload") return;
    const mine = new AbortController();
    current = mine;
    report(HOME, mine.signal)
      .then((items: string[]) => {
        if (!mine.signal.aborted) pi.appendEntry(ENTRY, { items });
      })
      .catch(() => undefined);
  });

  pi.on("session_shutdown", async () => current?.abort());
}
