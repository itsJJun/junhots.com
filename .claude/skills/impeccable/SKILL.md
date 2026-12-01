---
name: impeccable
description: >-
  Design review and refinement moves for junhots.com, adapted from Impeccable. Use to critique or
  audit a page, or to polish, quiet down, strip back, make bolder, fix the type, spacing, colour,
  wording or phone layout of something that already exists on the site.
---

# Impeccable, junhots.com edition

Playbooks from [Impeccable](https://github.com/pbakaus/impeccable) by Paul Bakaus (Apache 2.0, see
`LICENSE`, `UPSTREAM-NOTICE.md` and `NOTICE.md`). The files in `reference/` are upstream's text,
unchanged. This `SKILL.md` replaces upstream's.

## Context

Read `DESIGN.md` at the repo root first: it is this site's design system and Jun's standing choices,
and it wins over every playbook here. `README.md` says what each page is for. Upstream's
`PRODUCT.md`, `impeccable context` and `.impeccable/` files are not used here.

Most of the site is **Operate** (tier list, builds, draft helper, match history: the visitor is doing
a task), patch notes and updates are **Read**, Home and the Overlay page lean **Persuade**. Read the
matching `reference/mode-*.md`, plus `reference/operate.md` for Operate and Read pages. Refine the
existing look; this site is never redesigned from scratch without Jun asking.

## Commands

Jun can name one (`/impeccable polish the builds page`), or pick the one that fits the request.

| Command | What it does | Read |
|---|---|---|
| `critique` | Scored UX review, findings ranked P0 to P3 | `reference/critique-rubric.md` |
| `audit` | Accessibility, speed, theming, phone sizes | `reference/audit.md` |
| `polish` | Final pass before shipping | `reference/polish.md` |
| `quieter` | Tone down something loud | `reference/quieter.md` |
| `distill` | Remove what the page doesn't need | `reference/distill.md` |
| `bolder` | Lift something bland (inside the coral system) | `reference/bolder.md` |
| `layout` | Spacing, rhythm, hierarchy | `reference/layout.md` |
| `typeset` | Type hierarchy and sizes (fonts stay Sora/Geist) | `reference/typeset.md` |
| `colorize` | Use colour with purpose (coral and tier colours only) | `reference/colorize.md` |
| `clarify` | Labels, buttons, error and empty messages | `reference/clarify.md` |
| `harden` | Errors, long names, empty and loading states | `reference/harden.md` |
| `adapt` | Phone and tablet layouts | `reference/adapt.md` |
| `optimize` | Loading and rendering speed | `reference/optimize.md` |
| `delight` | One small touch of personality | `reference/delight.md` |

Before any edit, read `reference/craft-floor.md` (the quality floor and the defaults to refuse).
Motion goes through Emil Kowalski's skills listed in `DESIGN.md`, not Impeccable's.

## Upstream's tools are not here

The playbooks mention a command-line engine (`.claude/skills/impeccable/scripts/impeccable` with
`detect`, `shot`, `live-server`, `critique-storage`, `audit-storage`, `font-fetch`), a design hook,
live mode, and sub-agents for critique. None of that is installed. In their place:

- Screenshots: Playwright at 1440 and 390 wide, hover and focus states included.
- Detector checks: do them by reading the code and the rendered page.
- Critique: run the rubric in this conversation, then list findings by severity. Skip saving snapshots.
- Never create `PRODUCT.md` or rewrite `DESIGN.md` from these playbooks. New rules go into
  `DESIGN.md` only through `/learn-taste` with Jun's OK.

## Done

Every finding is fixed or listed with its reason, the craft floor holds, it was checked in a real
browser at 1440 and 390, and Jun saw previews and said OK before anything was committed.
