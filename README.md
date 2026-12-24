<h1 align="center">Working Owl</h1>

<p align="center">
  <strong>Resume Claude Code work automatically after a usage limit resets.</strong>
</p>

<p align="center">
  <a href="https://github.com/KanwarKelide/working-owl/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/KanwarKelide/working-owl/actions/workflows/ci.yml/badge.svg"></a>
  <a href="https://github.com/KanwarKelide/working-owl/releases"><img alt="Release" src="https://img.shields.io/github/v/release/KanwarKelide/working-owl?color=d77757"></a>
  <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/github/license/KanwarKelide/working-owl"></a>
  <img alt="Claude Code plugin" src="https://img.shields.io/badge/Claude%20Code-plugin-d77757">
</p>

<p align="center">
  <img src="docs/assets/working-owl.svg" alt="The Working Owl switch above the Claude Code prompt, off and on" width="760">
</p>

<p align="center">
  <a href="#install">Install</a> ·
  <a href="#use">Use</a> ·
  <a href="#how-it-works">How it works</a> ·
  <a href="#limitations">Limitations</a> ·
  <a href="#contributing">Contributing</a>
</p>

---

You hand Claude a long task and walk away. Halfway through, it hits the usage limit and the session
sits idle until you come back and type "continue". Working Owl is a switch above the prompt: turn
it on, and when a limit stops the session it picks the work back up once the limit resets.

- **One click.** A switch in the row above the prompt, or `/working-owl on`.
- **Acts on the real signal.** It fires only when a turn dies on a rate-limit error, never when Claude is waiting on you.
- **Resumes on time.** It reads the reset time Claude Code reports and continues 2 minutes after it.
- **Free while waiting.** No polling, no model calls, no tokens until a limit actually hits.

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

The same switch as a command:

| Command | What it does |
|---|---|
| `/working-owl on` | turns it on |
| `/working-owl off` | turns it off and cancels a pending resume |
| `/working-owl` | shows the state and the planned resume time |

## How it works

Working Owl acts on one signal only: **a turn that ended on a rate-limit error**.

| How the last turn ended | Working Owl does |
|---|---|
| Claude finished, or asked you something | Nothing. No limit was hit. |
| A usage limit stopped it mid-work | Waits until the reset, then sends one "continue" prompt |
| The resumed turn hits the limit again | Waits for the next reset and tries again |
| You send a message while it waits | Cancels the pending resume. You are back in control. |

- The reset time comes from Claude Code's own rate-limit data (the 5-hour and 7-day windows).
  Working Owl resumes 2 minutes after the latest full window resets.
- With no reset time available (for example, API-key billing has no subscription windows), it
  retries every 30 minutes.
- Switching it on while a limit is already active schedules the resume at once.
- While on and idle it makes no model calls and costs no tokens. It only acts after a limit error.

The resume prompt asks Claude to continue the task from where it stopped, re-read any state it
needs, and not redo finished steps.

## What it accesses

Working Owl runs inside your Claude Code session. Everything it does is in `hooks/register.tsx`.

| It does | Details |
|---|---|
| Reads your usage-limit data | The percentage used and reset times that Claude Code reports, to know when to resume |
| Keeps one setting for the session | Whether the switch is on and the planned resume time, held in session state |
| Sends one prompt | After a reset, it submits the resume prompt shown above, in your session, under your permission mode |
| Adds one command | `/working-owl` |

It makes no network requests, reads or writes no files, runs no programs and makes no model calls
of its own. It collects no personal data and sends nothing anywhere. Its state ends with the session.

## Requirements

- Claude Code with plugin hooks modules (function hooks). Built and tested on **2.1.351 and 2.1.352**.
  Older versions may not load it.
- The switch shows in the terminal, the desktop app and VS Code.

## Limitations

- **No switch in the mobile app or on claude.ai/code.** With Remote Control, plugins run on your computer
  and the row is drawn there. Use `/working-owl on` from your phone instead. Your computer must stay
  awake with the session open.
- **Session-scoped.** The switch and any pending resume live in the session. Closing the terminal
  ends them. It does not survive a restart.
- **Resumes only an interrupted turn.** If Claude was waiting on your answer when you left, there
  was no limit error and nothing resumes, by design.
- **Unattended work.** A resumed turn runs under your normal permission mode. If you run with
  permissive settings, review what the session did while you were away.
- **Glyphs.** The pill's rounded ends use `◖ ◗`. A few terminal fonts draw them misaligned.

## Contributing

Issues and pull requests are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) first, and the
[Code of Conduct](CODE_OF_CONDUCT.md). Report security issues privately, as described in
[SECURITY.md](SECURITY.md).

Work on it locally:

```
claude --plugin-dir .      # run it from your working copy; it hot-reloads on save
claude plugin test .       # tests on a mocked clock and mocked rate-limit data
claude plugin validate .
```

| File | What it holds |
|---|---|
| `hooks/register.tsx` | the hooks module: switch, rate-limit detection, scheduling |
| `hooks/register.test.tsx` | tests |
| `types/index.d.ts` | the state contract |
| `.claude-plugin/` | plugin and marketplace manifests |

## License

[MIT](LICENSE) © 2026 Kanwar Kelide. Not affiliated with or endorsed by Anthropic.
