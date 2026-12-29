# Home

This is the folder where you start Pi. It tells every session where your things are, how you work, and what needs your yes.

## Start

1. Run `pi` in this folder.
2. Trust the folder when Pi asks. Pi reads `AGENTS.md` either way, but it loads the skills, the settings, the guard, the format check and the startup report only in a trusted folder.
3. Type `/skill:set-up-home`. It looks at the computer, asks you questions, and shows you every file before it writes.

Type the same command again when something has changed, or when the startup report says that the setup is not finished.

## Start with only this home's instructions

Pi also reads the `AGENTS.md` and `CLAUDE.md` files in the folders above this one, such as `~/AGENTS.md`, and the skills installed for your whole account. If you want only what is in this home, save this as a command of its own, such as `~/.local/bin/pi-home`. Make it runnable with `chmod +x ~/.local/bin/pi-home`, and start Pi with it. Change the first line after the comment if your home is not in `~/home`:

```sh
#!/bin/sh
# Starts Pi in this home with only its own instructions and skills.
home="$HOME/home"
cd "$home" || exit 1
exec pi --no-context-files --no-skills \
  --append-system-prompt "$home/AGENTS.md" \
  --skill "$home/.pi/skills" "$@"
```

A skill that you add to this home later loads too. The skills of Pi packages do not, unless you add a `--skill` line for each.

## What is here

| File | What it does |
|---|---|
| `AGENTS.md` | What every session reads first. This is the file that matters most |
| `.pi/skills/` | Instructions that agents open when a task needs them |
| `.pi/extensions/skill-guard/` | Stops an edit of `AGENTS.md`, a skill or a hook until the agent has read how |
| `.pi/extensions/format-check/` | Warns the agent when it has saved such a file, or a settings file, with a mistake that keeps Pi from loading it |
| `.pi/extensions/startup-report/` | Shows what needs a look when Pi starts here |
| `.pi/settings.json` | Pi's settings for this folder |

Keep this repository private. It describes your tools and folders. Keep passwords, keys and client details out of it.

## The startup report

When Pi starts here, it says "all in order" or lists what needs a look: a home whose setup is not finished, files not saved in Git, commits not in the online copy, and anything you told it to watch.

To watch something new, ask: "Add my calendar to the startup report." Agents also add a check by themselves when they connect something new. The list is in `.pi/extensions/startup-report/checks.json`.

## Switch the guard off

Add this to `.pi/settings.json`, or run `pi config --local` here:

```json
"extensions": ["-extensions/skill-guard/index.ts"]
```

For the format check, use `"-extensions/format-check/index.ts"`. For the startup report, use `"-extensions/startup-report/index.ts"`.
