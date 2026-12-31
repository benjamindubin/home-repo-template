---
name: skill-writing
description: "Read before writing a new skill, or changing a skill's description, structure or SKILL.md. Read writing-for-agents too."
---

# Skill writing

A skill is a folder with a `SKILL.md`. Its description is in every session. Its body loads when an agent opens it, and its other files only when the body sends the agent there.

## When to write one

Write a skill when agents keep needing the same knowledge or the same steps, and `AGENTS.md` would grow too long with them. A rule that every session needs belongs in `AGENTS.md`. Steps that never vary belong in a script. A rule that must hold every time belongs in a hook: read `hook-writing`.

Ask the person before you add a skill. Each description costs a little of every session.

## Limits

- The skill is `.pi/skills/<name>/SKILL.md`, and the folder has the same name as the skill.
- `name` has at most 64 characters: lowercase letters, digits and single hyphens, with no hyphen first or last.
- `description` is required, with at most 1,024 characters and no angle brackets. Without one, the skill does not load.
- The block between the `---` lines starts on line 1.
- Add `disable-model-invocation: true` to a skill that should run only when the person types `/skill:<name>`.

## The description

The description alone decides whether an agent opens the skill. Every session reads all descriptions, so each word costs something every time. A "when to use" section in the body comes too late.

- Name the moment that calls for the skill: "Read before…", "Load when…". One sentence is usually enough. Put the main use first.
- Name the kinds of work, the files and the situations in a few words each.
- Leave out what the skill holds and how it works. That belongs in the body.
- Say what the skill is not for only where a similar task would set it off.

## The body

- Put what matters most first, and stay under 500 lines.
- Write what the agent cannot know: how things are done here, what a tool expects, what good work looks like, and the mistakes that agents make.
- Give exact commands where only one order is safe. Elsewhere give the goal, the limits and how to check the result.
- Name a secret by where it is kept. Never write its value.

## The other files

- `references/<topic>.md` holds detail that one kind of task needs, `scripts/` holds code to run, and `assets/` holds templates.
- Link each file from `SKILL.md`, and say what it holds and when to open it.

## Before it is done

1. Check that every file, command and skill it names exists.
2. Run `/reload` in Pi. Check that `/skill:<name>` is offered, and that Pi shows no warning about the skill.
3. In a new session, give a task that should load the skill, without naming it. If the agent does not open it, sharpen the description.

## Sources

The [skill format](https://agentskills.io/specification), [best practices](https://agentskills.io/skill-creation/best-practices) and [descriptions](https://agentskills.io/skill-creation/optimizing-descriptions) pages explain the format and the reasons behind these rules.
