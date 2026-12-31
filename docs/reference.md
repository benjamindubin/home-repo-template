# Reference

## Setup

| Exit code | Meaning |
|---|---|
| 0 | Done. For `--check <folder>`: no difference |
| 1 | Setup stopped and says why, or `--check` found a difference |
| 2 | Wrong arguments |

Setup refuses a folder that holds anything, a file, and a link that leads nowhere. It needs Git before it writes anything. If Git does not know your name and email, setup keeps the files, makes no commit, and says how to make it.

`--check <folder>` compares the four skills that came with the template, the guard with its rules, the format check, and the startup report. It ignores `AGENTS.md`, `README.md`, `.gitignore`, `.pi/settings.json`, the startup report's `checks.json` and everything you added, because those are yours. A difference can be your own change.

## Startup checks

The startup report always checks these, and never goes online for them:

- `AGENTS.md` is filled in, and does not say that the setup is unfinished.
- Every file is saved in Git.
- The online copy has your commits, as far as Git last heard. The report also says when Git cannot compare the two, for example before the first push or after a push without `-u`. A home without an online copy is not reported.

`checks.json` adds your own:

| List | Each entry | Reported when |
|---|---|---|
| `commands` | A program's name | No folder on your `PATH` holds it |
| `folders` | A path: full, from `~/`, or from the top of the home | It does not exist, is not a folder, or Pi cannot open it |
| `checks` | `name`, what the report calls it, `command`, a list with a program and its arguments, and optionally `message` | The command cannot start, or ends with an exit code other than 0 |

`message` is the sentence that the report shows when the command ends with exit code 1, which means that the check worked and found something. For every other fault, and without a `message`, the report says that the check did not answer as expected.

Commands run in the home without a shell, all at the same time. Their output is never shown. They have no time limit. You can work while they run, and the report appears when the last one ends. Closing the session stops them and anything they started. A file that does not follow this format is reported.

The report appears in Pi's terminal interface, and not again after `/reload`. The model does not see it. Its title takes the active theme's `vars["activity.header"]`, directly or through another name in `vars`, when that gives a color such as `#4FC3F7`. Otherwise it takes the theme's accent color.

## Guard rules

`rules.json` holds `rules`, a list, and `message`, the text an agent sees when its edit is stopped.

| Field of a rule | Meaning |
|---|---|
| `name` | The file's exact name |
| `folder` | A folder, written from the top of the home. The rule covers everything below it |
| `ending` | The end of the file's name, such as `.md`. Use it with `name` or `folder` |
| `is` | What such a file is. It completes the sentence "`<file>` is …" |
| `skills` | The skills to read first |

A rule needs `name` or `folder`, and `is` and `skills`. When it has several conditions, all must hold. When several rules cover a file, their skills add up.

In `message`, `{file}`, `{is}` and `{skills}` are replaced by the file, the first matching rule's `is`, and the paths to read.

## What the guard counts as read

- The read tool returned every line of the skill's `SKILL.md`, in one read or several.
- Pi's optional `codemode` tool, which runs scripts that call other tools, passed the full text on to the agent.
- You typed `/skill:<name>`.

The guard looks this up in the session's own record at each edit. So a reload or a resumed session keeps it, and a new session starts without it.

## What the guard does not do

- It does not see files that a shell command or another program writes.
- It does not judge files outside the home.
- It lets the edit through when its rules are missing or broken, or when Pi does not list a skill or cannot read it.
- It does not load in a folder that you have not trusted.

## What the format check looks for

| File in the home | Mistake |
|---|---|
| Any `AGENTS.md` | It is empty |
| Any `SKILL.md` | Pi itself reports one, such as a missing description, or the skill's name is not the name of its folder |
| `.pi/settings.json`, and any `.json` file below `.pi/extensions/` | It is not valid JSON |
| A `.ts`, `.js` or `.mjs` file below `.pi/extensions/` | Its code does not parse, or a `.js` or `.mjs` file holds TypeScript. A file that Pi loads as an extension also needs a default export |

It checks after Pi's write or edit tool has saved the file, and adds the warning to the tool's result. It reads code without running it. It checks the form, not whether a skill or a hook does its job. When the check itself fails, the result stays as it was. When a `codemode` script saves the file, the agent sees the warning only if the script passes the result on.
