# Settings

Everything here is in your home, not in this repository.

## Switch the guard off

The skill guard is on by default. Pi's own settings switch it off. Add this to `.pi/settings.json` in your home. If the list already has an entry, add this one to it:

```json
{
  "extensions": ["-extensions/skill-guard/index.ts"]
}
```

`pi config --local` does the same from a menu. Run `/reload` or start a new session. Remove the entry to switch the guard on again.

## Change what the guard asks for

The rules are in `.pi/extensions/skill-guard/rules.json`. These are the defaults:

| A write or edit of | Needs these skills read first |
|---|---|
| Any `AGENTS.md` in the home | `writing-for-agents` |
| Any `SKILL.md` in the home | `writing-for-agents` and `skill-writing` |
| Another Markdown file below `.pi/skills/` | `writing-for-agents` |
| Any file below `.pi/extensions/` | `hook-writing` |

To add a rule, add an entry to `rules`. This one asks for a `drafting` skill before a change to a letter template:

```json
{ "folder": "templates/letters", "is": "a letter template", "skills": ["drafting"] }
```

The [reference](reference.md#guard-rules) lists the fields. A change works from the next edit on.

## Switch the format check off

The format check is on by default. Add this to `.pi/settings.json` in your home. If the list already has an entry, add this one to it:

```json
{
  "extensions": ["-extensions/format-check/index.ts"]
}
```

Run `/reload` or start a new session. Remove the entry to switch the check on again.

## Add a check to the startup report

The checks are in `.pi/extensions/startup-report/checks.json`. This example watches two programs, a folder and a calendar tool:

```json
{
  "commands": ["git", "gh"],
  "folders": ["~/Documents/Contracts"],
  "checks": [{ "name": "Calendar", "command": ["my-calendar-tool", "status"] }]
}
```

The [reference](reference.md#startup-checks) lists the fields. To try your change, run this in your home:

```sh
node .pi/extensions/startup-report/report.mjs
```

A command in `checks` runs each time you start Pi there, so choose one that is quick and only reads.

## Switch the startup report off

Add this to `.pi/settings.json` in your home. If the list already has an entry, add this one to it:

```json
{
  "extensions": ["-extensions/startup-report/index.ts"]
}
```

The next session starts without it. Remove the entry to switch the report on again.

## Add a Pi package

Run `pi install --local npm:<name>` in your home, or add the package to `packages` in `.pi/settings.json`. It then loads in sessions that start there. A package can run code, so look at it first.
