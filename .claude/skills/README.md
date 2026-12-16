# Design skills

Third-party skills (Taste Skill, Impeccable, Emil Kowalski's, Playwright CLI, design references) Claude uses for design work on this site. Which one to use when, and the site rules
that beat all of them: `DESIGN.md` at the repo root.

| Skills | From | License |
|---|---|---|
| `taste-skill` (trimmed, own `SKILL.md`) | [Leonxlnx/taste-skill](https://github.com/Leonxlnx/taste-skill), see `taste-skill/NOTICE.md` | MIT |
| `impeccable` (trimmed, own `SKILL.md`, engine launcher in `scripts/`) | [pbakaus/impeccable](https://github.com/pbakaus/impeccable), see `impeccable/NOTICE.md` | Apache 2.0 |
| `playwright-cli` (unchanged) | [microsoft/playwright-cli](https://github.com/microsoft/playwright-cli), see `playwright-cli/NOTICE.md` | Apache 2.0 |
| `design-references` (own `SKILL.md`, 4 write-ups unchanged) | [VoltAgent/awesome-design-md](https://github.com/VoltAgent/awesome-design-md), see `design-references/NOTICE.md` | MIT |
| `emil-design-eng`, `animate`, `choreograph`, `review-animations`, `improve-animations`, `find-animation-opportunities`, `remove-animations`, `animation-performance`, `animation-vocabulary`, `gestures`, `mobile-native`, `break-ui`, `prototype`, `learn-taste` | [emilkowalski/skills](https://github.com/emilkowalski/skills) commit `cdc447a` (2026-11-29), copied unchanged | MIT, copy in each folder |

Not taken from emilkowalski/skills, because the site is plain HTML/CSS/JS: `animate-expo` (React
Native), `write-swift`, `ask-sonner` (a React toast library), `pick-ui-library` (React libraries),
`apple-design` (leans on translucent glass, which the site avoids) and `ask-emil` (a menu of all of
them; `DESIGN.md` does that job here). Some copied skills still mention those by name.

To update one: copy the newer upstream folder over it, keep its `LICENSE`, and check `DESIGN.md` still
matches.
