# Changelog

All notable changes to this project are documented here.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project uses
[Semantic Versioning](https://semver.org/).

## [1.1.1] - 2026-12-24

### Added
- README: "What it accesses", listing everything the plugin reads, keeps and sends.
- `displayName` "Working Owl" in the plugin manifest.

## [1.1.0] - 2026-12-18

### Added
- `/working-owl on`, `/working-owl off` and `/working-owl` (status): the same switch as a command.
  Checking the status does not cancel a pending resume.
  It also works from the Claude mobile app over Remote Control.

### Fixed
- README: the switch does not show in the mobile app. It shows in the terminal, desktop app and VS Code.

## [1.0.0] - 2026-12-18

### Added
- Toggle row above the prompt: a pill switch, off by default in every session, with a sliding slider.
- Resume after a usage limit: on a rate-limit error, waits until the published reset (+2 minutes),
  then sends one "continue" prompt; retries if the limit is still active.
- 30-minute fallback when no reset time is available.
- Typing while a resume is pending cancels it.
- 10-second confirmation message on each switch change; `↻ HH:MM` shows the planned resume.
- Tests on a mocked clock and mocked rate-limit data.
