# Reference

## Setup

| Exit code | Meaning |
|---|---|
| 0 | Done. For `--check <folder>`: no difference |
| 1 | Setup stopped and says why, or `--check` found a difference |
| 2 | Wrong arguments |

Setup refuses a folder that holds anything, a file, and a link that leads nowhere. It needs Git before it writes anything. If Git does not know your name and email, setup keeps the files, makes no commit, and says how to make it.

`--check <folder>` compares the four skills that came with the template, the guard with its rules, and the startup report. It ignores `AGENTS.md`, `README.md`, `.gitignore`, `.pi/settings.json`, the startup report's `checks.json` and everything you added, because those are yours. A difference can be your own change.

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
| `checks` | `name`, what the report calls it, and `command`, a list with a program and its arguments | The command cannot start, or ends with an exit code other than 0 |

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
