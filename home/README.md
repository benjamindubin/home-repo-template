# Home

This is the folder where you start Pi. It tells every session where your things are, how you work, and what needs your yes.

## Start

1. Run `pi` in this folder.
2. Trust the folder when Pi asks. Pi reads `AGENTS.md` either way, but it loads the skills, the settings, the guard and the startup report only in a trusted folder.
3. Type `/skill:set-up-home`. It looks at the computer, asks you questions, and shows you every file before it writes.

Type the same command again when something has changed.

## What is here

| File | What it does |
|---|---|
| `AGENTS.md` | What every session reads first. This is the file that matters most |
| `.pi/skills/` | Instructions that agents open when a task needs them |
| `.pi/extensions/skill-guard/` | Stops an edit of `AGENTS.md`, a skill or a hook until the agent has read how |
| `.pi/extensions/startup-report/` | Shows what needs a look when Pi starts here |
| `.pi/settings.json` | Pi's settings for this folder |

Keep this repository private. It describes your tools and folders. Keep passwords, keys and client details out of it.

## The startup report

When Pi starts here, it says "all in order" or lists what needs a look: a home that is not filled in, files not saved in Git, commits not in the online copy, and anything you told it to watch.

To watch something new, ask: "Add my calendar to the startup report." Agents also add a check by themselves when they connect something new. The list is in `.pi/extensions/startup-report/checks.json`.

## Switch the guard off

Add this to `.pi/settings.json`, or run `pi config --local` here:

```json
"extensions": ["-extensions/skill-guard/index.ts"]
```

For the startup report, use `"-extensions/startup-report/index.ts"`.
