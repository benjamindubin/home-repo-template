// Draws the startup report as rows of text. It knows nothing of Pi: the caller says how wide a text is and colors it.

import { readFileSync } from "node:fs";

const messages = JSON.parse(readFileSync(new URL("messages.json", import.meta.url), "utf8"));

/** The color a theme names for headers, following one name to another. pi-midnight names the person's label color here. */
export function themeColor(vars, name = "activity.header") {
  let value = vars?.[name];
  for (let step = 0; step < 8 && typeof value === "string" && Object.hasOwn(vars, value); step += 1)
    value = vars[value];
  return typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value) ? value : undefined;
}

/** What a reader sees as single characters. Some, such as many emoji, are several in the text. */
const letters = (text) => Array.from(new Intl.Segmenter().segment(text), ({ segment }) => segment);

/** Rows of at most `room` columns, broken between words where that is possible. */
function wrap(text, room, width) {
  const rows = [];
  let row = "";
  for (const word of text.split(/\s+/).filter(Boolean)) {
    if (row && width(`${row} ${word}`) <= room) {
      row += ` ${word}`;
      continue;
    }
    if (row) rows.push(row);
    row = "";
    for (const char of letters(word)) {
      if (row && width(row + char) > room) {
        rows.push(row);
        row = "";
      }
      row += char;
    }
  }
  return [...rows, row];
}

/** The rows, each exactly `columns` wide. */
export function cardLines(items, { columns, width, paint }) {
  /** Colored parts, cut or filled to exactly `room` columns. Pi stops on a row that is too wide. */
  const fit = (parts, room) => {
    let row = "";
    let left = room;
    for (const [role, text] of parts) {
      let kept = "";
      for (const char of letters(text)) {
        if (width(kept + char) > left) break;
        kept += char;
      }
      if (kept) row += paint(role, kept);
      left -= width(kept);
      if (kept !== text) break;
    }
    return row + " ".repeat(left);
  };
  if (!items.length)
    return [
      paint(
        "strip",
        fit(
          [
            ["text", " i  "],
            ["label", messages.title],
            ["text", ` ${messages.fine}`],
          ],
          columns,
        ),
      ),
    ];

  const framed = columns >= 12;
  const room = framed ? columns - 4 : columns;
  const indent = String(items.length).length + 2;
  const rows = items.flatMap((item, i) =>
    wrap(item, Math.max(1, room - indent), width).map((text, line) =>
      fit(
        [
          ["muted", (line ? "" : String(i + 1)).padEnd(indent)],
          ["text", text],
        ],
        room,
      ),
    ),
  );
  if (!framed) return rows;
  const side = paint("frame", "│");
  const line = (length) => paint("frame", "─".repeat(length));
  return [
    `${paint("frame", "╭─")} ${paint("label", messages.title)} ${line(columns - width(messages.title) - 5)}${paint("frame", "╮")}`,
    ...rows.map((row) => `${side} ${row} ${side}`),
    `${paint("frame", "╰")}${line(columns - 2)}${paint("frame", "╯")}`,
  ];
}
