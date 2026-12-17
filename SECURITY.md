# Security Policy

## Supported versions

| Version | Supported |
|---|---|
| 1.x | Yes |

## Reporting a vulnerability

Please do not open a public issue for a security problem.

Report it privately through GitHub:
**Security** tab → **Report a vulnerability**
([direct link](https://github.com/KanwarKelide/working-owl/security/advisories/new)).

Include what you found, how to reproduce it, and the Claude Code version you used. You can expect
an acknowledgement within 7 days.

## Scope

Working Owl runs inside Claude Code as a plugin. It reads the session's rate-limit data, keeps a
timer, and submits one "continue" prompt after a usage limit resets. It makes no network calls of
its own and stores nothing outside the session. Reports about Claude Code itself belong with
Anthropic, not here.
