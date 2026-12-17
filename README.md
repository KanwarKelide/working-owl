# Working Owl

Resume Claude Code work automatically after a usage limit resets.

You hand Claude a long task and walk away. Halfway through, it hits the usage limit and the session
sits idle until you come back and type "continue". Working Owl is a toggle above the prompt: switch
it on, and when a limit stops the session it picks the work back up once the limit resets.

```
Working Owl  ◖██ OFF ◗
Working Owl  ◖ ON  ██◗   Working Owl is on. If a usage limit stops this session, it resumes when the limit resets.
Working Owl  ◖ ON  ██◗   ↻ 14:07
```

## Install

At the prompt of a Claude Code terminal session:

```
/plugin install working-owl --marketplace KanwarKelide/working-owl
```

Answer `y` to add the marketplace, then pick a scope (user scope loads it in every new session).

From a shell:

```
claude plugin install working-owl --marketplace KanwarKelide/working-owl
```

In the desktop app, where `/plugin` does not run: click **+** next to the prompt box, then
**Plugins**, **Add marketplace** with `KanwarKelide/working-owl`, then **Add plugin**.

## Use

Click the switch (or focus the row with `ctrl+x tab` and press Enter). It starts **off** in every
session, so you decide which sessions may continue unattended.

| State | What you see |
|---|---|
| Off | grey switch, `OFF` |
| On | orange switch, `ON`; a 10-second note confirms it |
| Limit hit | `↻ HH:MM`, the time it will resume |

The `[-]` at the right of the row collapses it.

## How it works

Working Owl acts on one signal only: **a turn that ended on a rate-limit error**.

| How the last turn ended | Working Owl does |
|---|---|
| Claude finished, or asked you something | Nothing. No limit was hit. |
| A usage limit stopped it mid-work | Waits until the reset, then sends one "continue" prompt |
| The resumed turn hits the limit again | Waits for the next reset and tries again |
| You type anything while it waits | Cancels the pending resume. You are back in control. |

- The reset time comes from Claude Code's own rate-limit data (the 5-hour and 7-day windows).
  Working Owl resumes 2 minutes after the latest full window resets.
- With no reset time available (for example, API-key billing has no subscription windows), it
  retries every 30 minutes.
- Switching it on while a limit is already active schedules the resume at once.
- While on and idle it makes no model calls and costs no tokens. It only acts after a limit error.

The resume prompt asks Claude to continue the task from where it stopped, re-read any state it
needs, and not redo finished steps.

## Requirements

- Claude Code with plugin hooks modules (function hooks). Built and tested on **2.1.351 and 2.1.352**.
  Older versions may not load it.
- Works on every surface that draws the row above the prompt: terminal, desktop, VS Code, mobile.

## Limitations

- **Session-scoped.** The switch and any pending resume live in the session. Closing the terminal
  ends them. It does not survive a restart.
- **Resumes only an interrupted turn.** If Claude was waiting on your answer when you left, there
  was no limit error and nothing resumes, by design.
- **Unattended work.** A resumed turn runs under your normal permission mode. If you run with
  permissive settings, review what the session did while you were away.
- **Glyphs.** The pill's rounded ends use `◖ ◗`. A few terminal fonts draw them misaligned.

## Development

```
claude plugin validate .
claude plugin test .
claude --plugin-dir .
```

- `hooks/register.tsx`: the hooks module (toggle, rate-limit detection, scheduling).
- `hooks/register.test.tsx`: tests on a mocked clock and mocked rate-limit data.
- `types/index.d.ts`: the state contract.

See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE). Not affiliated with or endorsed by Anthropic.
