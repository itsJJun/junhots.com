# Notice

This folder is the `playwright-cli` skill from **Playwright CLI** by Microsoft:
https://github.com/microsoft/playwright-cli (Apache License 2.0, full text in `LICENSE`).

- Taken from upstream commit `d959ce0253a77c2d3762a7d723991c27b42911b4` (2026-12-14, `@playwright/cli`
  0.1.26): `SKILL.md` and `references/` copied unchanged from `skills/playwright-cli/`.
- `NOTICE.md` (this file) added for junhots.com. How the site uses the skill is in `DESIGN.md`.

Running it:
- Claude's cloud sessions already have Playwright 1.63 with a browser, so run `npx playwright cli <command>`
  there (the skill's Installation section allows this). Don't install `@playwright/cli` or another
  Playwright there: it would not find the installed browser. Playwright 1.63 lacks the `set-*`/`clear-*`
  emulation commands; use `run-code "async page => page.emulateMedia({ reducedMotion: 'reduce' })"` instead.
- On a PC: `npm install -g @playwright/cli@latest`, then `playwright-cli <command>`.
- Its snapshots and screenshots go to `.playwright-cli/`, which git ignores.
