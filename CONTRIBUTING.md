# Contributing

Thanks for helping improve Working Owl.

## Reporting a bug

Open an issue with:
- your Claude Code version (`claude --version`), OS and surface (terminal, desktop, VS Code, mobile);
- what you did, what you expected and what happened;
- any line the transcript or `claude --debug` log shows for `working-owl`.

## Making a change

1. Fork the repo and create a branch: `fix/<short-name>` or `feat/<short-name>`.
2. Run the plugin from your working copy: `claude --plugin-dir .` (it hot-reloads on save).
3. Add or update a test in `hooks/register.test.tsx`, then run:
   ```
   claude plugin test .
   claude plugin validate .
   ```
4. Add an entry under `Unreleased` in `CHANGELOG.md`.
5. Open a pull request describing the problem, the approach and what you tested.

Use [Conventional Commits](https://www.conventionalcommits.org/) (`feat:`, `fix:`, `docs:`, `chore:`).
