---
name: hook-writing
description: "Read before creating or changing a hook, which is code in .pi/extensions that runs by itself, or adding a check to the startup report."
---

# Hook writing

In Pi, a hook is an extension that handles an event. It runs whether or not an agent remembers a rule, so use one for a rule that must hold every time. `.pi/extensions/skill-guard/` in this home is a working example.

## Add a startup check

The startup report already runs when Pi starts here. To have it watch one more thing, change only `.pi/extensions/startup-report/checks.json`. No new hook is needed.

| List | Put in it | Reported when |
|---|---|---|
| `commands` | A program's name, such as `"gh"` | It is not installed |
| `folders` | A path: full, from `~/`, or from the top of this home | It is not there |
| `checks` | `{ "name": "Work mail", "command": ["program", "argument"] }` | The command does not end with exit code 0 |

- Pick the simplest list that shows the fault.
- A command in `checks` runs at every start. It must only read, ask nothing, end by itself, and be quick. Its output is never shown.
- When exit code 1 of the command means that it found something, add `"message"` with a sentence that says what, and what the person can do. The report shows it only for exit code 1. Without it, the report says that the check did not answer as expected.
- Give `name` the word the person uses, such as "Work mail". Put no password, key or client's name in the file.
- Tell the person what you added. For a command that goes online, ask first.

Then run `node .pi/extensions/startup-report/report.mjs`. See it pass, and see it report the fault once, for example with a wrong name.

## Before you write one

A hook that stops, delays or limits work is a restriction. Tell the person what it stops, what the agent sees, and how to switch it off. Write it only after a yes.

Look first at whether a line in `AGENTS.md` is enough. A hook is worth it when breaking the rule once does real harm, or when agents keep forgetting it.

## Where it goes

- One hook is one folder: `.pi/extensions/<name>/index.ts`, with its data in a file beside it. Pi loads `index.ts` and leaves the other files alone.
- Pi loads the hooks of this home after the person has trusted the folder, and only in sessions that start here.

## What Pi gives you

```ts
export default function (pi) {
  pi.on("tool_call", async (event, ctx) => {
    // event.toolName, event.input
    // return { block: true, reason: "..." } to stop the call, or nothing to let it run
  });
}
```

| Event | When |
|---|---|
| `session_start` | A session starts, resumes or reloads |
| `tool_call` | Before a tool runs. This event can stop it |
| `tool_result` | After a tool has run |

Pi's own `docs/extensions.md`, in the installed Pi package, lists every event and its fields. Read the event there before you rely on it, because details change between versions.

## Rules

- **Let work through when the hook fails.** Catch every error and return nothing. A broken hook that blocks stops all work. If the person wants the opposite for one hook, write that at the top of its file.
- **Never only refuse.** The reason says that nothing was changed, what to do instead, and how the person switches the hook off.
- **Do not hold up the session.** Start slow work as its own process and return at once.
- **Remember nothing that a reload makes false.** Read the session's own record each time, with `ctx.sessionManager.getBranch()`.
- **Judge the file that will really change.** Follow links before you compare paths.
- **Say what it does not see**, at the top of the file. A hook on `write` and `edit` does not see files that a shell command writes. A hook on `bash` sees the text of a command, not what a script inside it does.
- **It is no security boundary.** An agent has the same access to this computer as the person who started Pi. To keep something out of reach, do not give this account access to it.

## Before it is done

1. List the cases it must stop and the cases it must let through. Try each one in a real session, and see both happen.
2. Break its data file on purpose, and check that work goes on.
3. Run `/reload`, resume an old session, and check that it still answers correctly.
4. Add one line about it to `AGENTS.md`, so that agents know the rule before they meet it.
