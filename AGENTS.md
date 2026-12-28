# Agent instructions

## Writing

- README, CHANGELOG and docs are for people: use the `technical-writing` skill when installed.
- AGENTS.md, prompts and skills are for agents: use `writing-for-agents` when installed, and `skill-writing` too for a skill.
- One idea per paragraph, at most 100 words; detail goes on the reference page.
- Match the siblings of anything you add; name nothing that will go out of date.
- When behavior changes, rewrite the sentences that describe it, and check each against the code.

## What this is

Creates a home repository for the Pi coding agent, with instructions, skills and pointers to your other repositories.

`home/` is the starter that `script/setup <folder>` copies. It is written for the person who receives it, so its `AGENTS.md`, `README.md` and skills are product files and not instructions for work on this repository. `lib/setup.mjs` is the setup command. Text a person reads at run time is in `messages.json`. The guard's message is in its `rules.json` and the startup report's text in its own `messages.json`, because a home has to work without this repository.

The files that `--check` compares are listed in `TEMPLATE_PARTS` in `lib/setup.mjs`. Add a new skill or extension of the starter there.

## Checks

Test a change first with `script/test --only <file>`. For a file in `test/installed/`, add `--installed`. Before committing, run the tests that cover your change. Before merging, run `script/test --installed` on the final commit. `script/test` runs `script/check` and every file in `test/unit/`, and remembers what passed, so running it again on the same code answers at once. With `--installed` it also runs `test/installed/`, which starts the installed `pi`. Add `--fresh` to run everything again. A new test file needs no entry in `script/test-plan.json`.

Make temporary folders only with the helper in `test/helpers/`.

- **Languages.** TypeScript and plain JavaScript for the extensions in `home/`, plain JavaScript for `lib/`, the tests and the test runner in `script/`, POSIX `sh` for the other scripts. `home/` holds no installed packages: its extensions use only Node and what Pi provides.
- **Platforms.** macOS and Linux run the same tests.
- **CI.** The workflow runs `script/test --installed` on Linux on every push. macOS runs it after a merge to `main` and on manual runs, to save macOS minutes. The final `check` job needs a pass on Linux and accepts a pass or a skip on macOS.
- **Test groups.** `test/unit/` needs no Pi. `test/installed/` needs `pi` and no sign-in. There are no live runs.

## Layout

| Entry or check | Reason |
|---|---|
| `home/` | The starter that setup copies. It has its own `AGENTS.md` and `.pi/` folder. |
