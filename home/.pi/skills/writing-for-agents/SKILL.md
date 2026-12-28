---
name: writing-for-agents
description: "Read before writing or changing text that an agent acts on: AGENTS.md, a skill, a prompt or a task for another agent. Holds what belongs on the page, how to word it, and what to cut. Not for text that only people read."
---

# Writing for agents

An agent acts on the text it loads, so write for the action: what to do, when, and how to tell that it is done. The goal is that two runs work the same way. This covers any document an agent reads. For a skill, read `skill-writing` too.

## Decide what stays on the page

Text that loads in every session, such as `AGENTS.md` or a skill's description, costs every task. Text behind a link costs only the task that opens it.

- Put on the page what every task needs: the steps, in order, then the facts they use.
- Move what only some tasks need to its own file, behind a link that says when to open it.
- Keep a rule, its reason and its exception together under one heading.
- Split a run of steps into two documents only when the later steps tempt the agent to rush the earlier ones.

## Write links and descriptions that get opened

The words around a link decide whether the agent opens it. Say what is there and name each case that needs it: "Before you change a grant, read `grants.md`", not "See `grants.md` for details". Put the main case first. One phrase for each case is enough, because synonyms add cost and no new case. When a needed page is not opened, sharpen the link before you copy the page's text.

## Give each step an end the agent can check

"Review the callers" lets the agent stop early. "List every caller of the changed function, and say for each whether it still works" does not. Name what must be covered, and all of it.

## Choose words that work

- Say what to do. A ban puts the banned thing in the agent's mind, so write "write one-line comments", not "do not write long comments". Keep a ban for a hard limit, with its scope, its exception and what to do instead.
- Give the reason beside a rule that is not obvious. The agent then applies it to a case that you did not name.
- Use an established term where it says the whole idea, such as "regression test" or "dry run", and use the same term throughout. Define a term of your own, or drop it.
- State a requirement plainly. "Try to" reads as optional, and capitals make the agent apply the rule too widely.
- Give one default and its exception, not a list of options.

## Cut what does no work

- Say each thing in one place, and link to it from the others.
- Leave out what the agent finds with one look at a file, a folder or `--help`. Keep what it cannot find: the unwritten rule, the reason, the trap.
- Leave out what the agent does anyway. If you removed the sentence and nothing would change, remove it.
- State what is true now. Leave out history, dates and status, and link to the place that holds a changing fact.

## Read it once more

Read it as an agent that has only this text. Check that each path, command and name exists, that no two rules conflict, and that each step says when it is done.
