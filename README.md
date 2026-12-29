# home-repo-template

Creates a home repository for the Pi coding agent, with instructions, skills and pointers to your other repositories.

[Pi](https://pi.dev) knows the folder you start it in, and little else. In a new session you explain again where your documents are, which tools you use and what it must not do without asking. A home is one private folder that holds those answers. You start every session there.

You run one command to create the folder. Then Pi looks at your computer, asks what it cannot find out, and shows you each file before it writes it.

![The report that a home shows when Pi starts: two files are not saved in Git, a contracts folder is not there, and the calendar did not answer](docs/startup-report.png)

## What it needs

- macOS or Linux
- [Pi](https://pi.dev) 1.11.0 or later, the oldest version the home is tested with
- Node 22.19 or later, which Pi needs too
- Git 2.28 or later, to start the home's history

## Install

```sh
git clone https://github.com/benjamindubin/home-repo-template.git
cd home-repo-template
script/setup ~/home
```

This creates your home in `~/home`. You can choose any new or empty folder. Setup copies the starter files there and makes a first Git commit. It changes nothing else on your computer, and nothing is sent anywhere. [Settings](docs/settings.md) lists what you can change in a home.

## Use

Start Pi in your home:

```sh
cd ~/home
pi
```

1. Pi asks whether you trust the folder. Say yes to load its skills, its guard, its format check and its startup report. Look through the files first if you like. They are instructions, settings and the short programs of the guard, the check and the report, all readable as text.
2. Type `/skill:set-up-home`.
3. Answer its questions. It asks what you use the computer for, where things are, and what needs your yes.
4. Read the `AGENTS.md` it shows you, and correct it until it is right.

Then start a new session there and give it a real task. Run `/skill:set-up-home` again whenever something changes. If you stop halfway, the startup report says so, and the same command goes on with the open steps.

Pi also reads an `AGENTS.md` in the folders above your home, such as `~/AGENTS.md`, and the skills installed for your account. `/skill:set-up-home` tells you which ones it finds. [Your home's README](home/README.md#start-with-only-this-homes-instructions) has a start command that leaves them out.

| Command or key | What it does |
|---|---|
| `script/setup <folder>` | Creates a home in a new or empty folder |
| `script/setup --check <folder>` | Lists the template's files that differ in a home. Changes nothing |
| `script/setup --check` | Says that nothing is installed outside your homes |
| `script/setup --uninstall` | Says the same, and how to stop using a home |
| `script/setup --help` or `-h` | Lists these commands |
| `/skill:set-up-home` | In Pi: fills in your home, or brings it up to date |

### What you get

| In your home | What it does |
|---|---|
| `AGENTS.md` | What every session reads first: where things are, what needs your yes, your other repositories |
| Four skills | Set up the home, and write good instructions, skills and hooks. A hook is a small program that runs by itself during a session |
| The skill guard | Stops an edit of `AGENTS.md`, a skill or a hook until the agent has read how to write one |
| The format check | Warns the agent when it has saved one of these files, or a settings file, with a mistake that keeps Pi from loading it |
| The startup report | Shows what needs a look each time you start Pi there |
| `.pi/settings.json` | Pi's settings for this folder. Add Pi packages here |

### Keep it private

Your home describes your tools, folders and accounts. If you put it on GitHub, make that repository private. On a work computer, use your employer's account. Keep passwords, keys and client details out of it. The setup skill is told not to open documents, mail or files with secrets, but Pi has no lock that enforces this. Pi can read what you can read.

### The startup report

Each time you start Pi in your home, a short report says "all in order" or lists what needs a look. It checks whether the setup is finished, whether files are saved in Git, and whether your online copy has your latest commits.

You can have it watch your own tools and folders too. Ask Pi to add one, or [add a check yourself](docs/settings.md#add-a-check-to-the-startup-report). Your home also tells agents to add a check when they connect something new.

### The guard

The guard is a reminder, not a security boundary. It checks Pi's own write and edit tools, only inside your home. It does not see files that a shell command writes. [Settings](docs/settings.md) says how to switch it off or add your own rules, and the [reference](docs/reference.md) says exactly what it checks.

### The format check

After Pi has saved `AGENTS.md`, a skill, a hook or `.pi/settings.json` in your home, the check looks for mistakes such as a skill without a description or a hook whose code does not parse. The agent gets a warning and can correct the file. The check never stops or undoes an edit, and like the guard it does not see files that a shell command writes. [Settings](docs/settings.md#switch-the-format-check-off) says how to switch it off.

### Update a home

A home does not follow this repository. To see what changed, run `git pull` in your clone of home-repo-template, then `script/setup --check ~/home` there. Copy what you want.

### Credits

The idea comes from the article [The Home Repo Pattern](https://www.aihero.dev/the-home-repo-pattern). The `writing-for-agents` skill is adapted from the [mattpocock/skills](https://github.com/mattpocock/skills) repository (MIT).

## Run the tests

`script/test` runs the checks and the unit tests. The first run installs the development packages with npm. The checks also use shfmt, ShellCheck, gitleaks, Semgrep and osv-scanner. Without one, its check is skipped and the run says so. Semgrep and osv-scanner go online.

`script/test --installed` also starts your installed `pi` with a new home. It sends nothing to a model.

## Uninstall

Stop starting Pi in the folder. Setup put nothing anywhere else. The home is yours to keep or delete, and so is this clone.

## Works well with

These packages work beside home-repo-template. Each is optional: home-repo-template needs none of them, and none of them needs home-repo-template.

- [pi-midnight](https://github.com/benjamindubin/pi-midnight) gives Pi Midnight (dark) and Zenith (light) themes, with a status line, model and usage details, and expandable tool cards. The title of your home's startup report then takes the label color you chose there.
- [agent-toolshed](https://github.com/benjamindubin/agent-toolshed) helps Pi and other agents find the right tool for a job among their tools and your programs, and shows how to call it. With its catalog in your home, agents find the right tool for a job, and `/skill:set-up-home` knows those tools too.
