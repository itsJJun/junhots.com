---
name: taste-skill
description: >-
  Design taste guide for junhots.com, adapted from Taste Skill. Use it whenever you design, restyle,
  polish or review any page, card, button, animation or on-page text of the site, or when a page
  looks generic, templated or "AI-made".
---

# Taste Skill, junhots.com edition

Design guidance taken from [Taste Skill](https://github.com/Leonxlnx/taste-skill) by Leonxlnx
(MIT, see `LICENSE` and `NOTICE.md`). Upstream is a kit for building company landing pages from
scratch. junhots.com is something else: a finished tool site (tier list, builds, draft helper,
match history) with its own design system. So this folder keeps only the parts that carry over:
the reasoning about cards, motion, edges, type, speed and copy. The files in `references/` are
upstream's text, unchanged.

## junhots.com wins

Where a reference and the site disagree, the site wins. Its system lives in `public/site.css`
(read its `:root` first):

- Dark, near-black flat surfaces (`--bg`, `--surface`, `--surface-2`), hairline borders (`--line`),
  one coral brand (`--brand` #F26A4B, `--accent` for links and focus). Hero portraits and tier
  colours carry the colour.
- Fonts already chosen and self-hosted: Sora for headings, Geist for text, Geist Mono for numbers.
- Jun's standing taste calls: no Heroes of the Storm / Blizzard look, no glassmorphism. The Twitch
  button stays Twitch purple. Existing touches Jun picked (card glow, the Twitch shine, the sliding
  tab line, page fades) stay unless Jun asks.
- Reuse the shared pieces (`nav.js`, `site.css`, `site.js`, `map-picker.*`) before writing new ones.

## What to read, by task

| Task | Read |
|---|---|
| Cards, tiles, panels | `references/cards.md` ("Why theirs look expensive", "The card", "Two levels, never three") |
| Hover, press, transitions, anything that moves | `references/motion.md` (tokens, the hover layer table, scroll, reduced motion) |
| Alignment, grids, headings and type sizes | `references/layout-v4.md` sections 4 and 5 |
| Buttons, forms, focus, accessibility, `<head>` tags | `references/system.md` |
| Page weight, images, fonts, layout shift | `references/perf.md` (the budget table) |
| Any words on the page: `public/text.js`, headings, buttons, empty states, `data/updates.json` entries | `references/copy.md`, `copy-tells.md`, then `copy-voice.md`, `copy-moves.md`, `copy-registers.md` as needed |

## Leave out

Upstream's references mention a kit that is not in this folder: `assets/`, `scripts/`,
`starter.html`, the dealers (`start.mjs`, `deal.mjs`, `moments.mjs`), the checker and finish gate,
and other reference files (`sections.md`, `moments.md`, `effects-*.md`, `photos.md`, `scenes.md`,
`icons.md`, `backgrounds.md`, `gate.md`). Read those mentions as background; build with the site's
own code. Also skip, because they are for marketing pages:

- Classifying the business "kind" and dealing a palette, fonts or a hero.
- "One section per screen" and the hero-entrance and dealt-moment requirements. Tool pages scroll
  through long lists; the Home page may use the idea where it helps.
- Stock or stand-in photographs, shader grounds and scroll scenes.
- The "never violet" rule, where it touches Twitch purple.

## The rules that carry over

Keep these in mind on every change; the references hold the details and numbers.

- **Equal edges:** every block sits on the page column's lines; rows fill the grid; titles line up
  across a row.
- **Quiet cards:** one step off the page, a hairline, generous padding; colour lives inside the
  picture, not the box. Two levels deep at most (card > picture > content), never a card in a card.
- **Motion with a purpose:** a fast hover layer (about 150 ms in, 120 ms out, one ease-out, no
  bounce), transform and opacity only, linked cards lift 2px, nothing fades in on scroll, and
  everything rests under `prefers-reduced-motion`.
- **One system:** one button pair, one card style, one radius scale, one link look, one heading scale.
- **Plain words:** headings name things, buttons are a verb and an object, no filler words or stock
  lines (`copy-tells.md`), real facts over claims.
- **Fast and steady:** images sized and lazy below the fold, no layout shift, within the perf budget.

## Done

A design change is done when:

1. Every rule above holds for what you touched, and the site's own system was used, not replaced.
2. You have looked at it in a real browser (Playwright) at 1440 and 390 wide, hover states included.
3. Jun has seen preview screenshots and said OK before anything is committed (his standing rule
   for every visual change).
