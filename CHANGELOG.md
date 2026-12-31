# Changelog

## [1.2.0] - 2026-12-30

- A check in the startup report can have a `message`. The report shows it when the check found something, which it says with exit code 1. When the check itself fails, the report still says that it did not answer as expected.
- `skill-writing` teaches short descriptions, because every session reads them all. The descriptions of `skill-writing`, `writing-for-agents` and `hook-writing` are shorter.

## [1.1.0] - 2026-12-29

- A new home has a format check. When Pi has saved `AGENTS.md`, a skill, a hook or `.pi/settings.json` with a mistake that keeps it from loading, the agent gets a warning. It never stops an edit.
- A setup that stops halfway no longer looks finished. `AGENTS.md` names the open steps, the startup report reminds you, and `/skill:set-up-home` goes on with them.
- `/skill:set-up-home` tells you which instructions from outside the home Pi also loads there, such as `~/AGENTS.md`. The README of a home has a start command that leaves them out.
- `/skill:set-up-home` says in plain words what a settings or code file will do before it shows the file, and lists the parts of the template that it left out.
- The skill guard takes a file's path as Pi does. Before, it could stop edits for good in a home whose path holds an unusual space, even after the agent had read the skill.
- When Git cannot write to the folder, setup says so instead of asking for Git.
- The settings page says how to switch the guard off when the `extensions` list already has an entry.

## [1.0.0] - 2026-12-28

This is the first public release of home-repo-template. See the [README](README.md) for what it creates and how to use it.
