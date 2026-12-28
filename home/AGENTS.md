# Home

Every session starts here. This home is for <what it is for, and who uses it>.

It is not filled in yet. The person fills it in by typing `/skill:set-up-home`, which removes this paragraph.

## Where things are

| What | Where | How to reach it |
|---|---|---|
| <documents> | <folder or service> | <tool or connection> |

Name an account or a secret by where it is kept. Never write a password, a key or a client's details in this home.

## Needs a yes first

Without asking, you may <what agents may do by themselves>.

Ask before you:

- send, publish, pay or sign anything
- delete something, or change it where it cannot be undone
- <what else needs a yes here>

## Other repositories

Work on code in its own repository, not here. Read that repository's `AGENTS.md` before you change it. If it is not at its path, clone it from its address.

- <name> (<what it is>): `<path>`, from `<address>`

## How to work

- Look for a fact before you ask for it. Say what you checked and what you could not.
- <how the person likes to work>

## The startup report

The person sees a short report when Pi starts here. You do not. When they mention it, or a number in it, run `node .pi/extensions/startup-report/report.mjs` to read it.

## Changing this home

- Before you change this file, a skill or a hook, read the skill for it: `writing-for-agents`, `skill-writing` or `hook-writing`. The skill guard stops an edit until you have.
- When you connect a tool, a service or a folder that later sessions rely on, add a check for it to the startup report in the same work, without being asked. Remove the check when it is no longer used. `hook-writing` says how, under "Add a startup check".
- Keep this file short. Detail that only some work needs goes into a skill.
- Show the person each change to this file before you make it.
