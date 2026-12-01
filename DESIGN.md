# junhots.com design rules

Read this before building or changing anything people see on the site. These rules beat every design
skill in `.claude/skills/`.

## The system

All of it lives in `public/site.css` (`:root`). Use its tokens and shared pieces (`nav.js`, `site.js`,
`map-picker.*`) before writing new ones.

- **Look:** dark, near-black flat surfaces (`--bg`, `--surface`, `--surface-2`), hairline borders
  (`--line`), one coral brand colour (`--brand` #F26A4B; `--accent` for links and focus). Hero
  portraits and tier colours carry the colour.
- **Fonts:** Sora for headings (`--display`), Geist for text (`--sans`), Geist Mono for numbers
  (`--mono`). All self-hosted in `public/fonts/`.
- **Motion curve:** the site's ease-out is `cubic-bezier(0.22, 1, 0.36, 1)`. Reuse it.

## Jun's standing choices

- No Heroes of the Storm / Blizzard look, and no glassmorphism. Why: visitors said the old site
  looked like other fan sites and "vibe coded"; Jun wants a look of his own.
- The Twitch button stays Twitch purple.
- Keep the touches Jun picked: card glow, the Twitch shine, the sliding coral tab line, the page fade.
- One cycling or rotating thing per view. Why: on Home the headline already cycles, so the search
  button stays still there.
- Never scroll the page by itself after a click (Edit, opening a build card). Why: Jun found it annoying.
- A hovered card stays where hover put it (the Home fan keeps the hovered card on top). Why: any
  tuck-back looked glitchy to Jun.
- Prefer slim over big: a one-line bar beats a box that takes the screen, and the same fact shown twice
  gets cut. Why: Jun asked to shrink the patch box and remove a repeated row on build cards.
- Show Jun preview screenshots (1440 and 390 wide) and get his OK before committing any visual change.

## Which skill for what

| Task | Skill |
|---|---|
| Layout, alignment, cards, type, page weight, words on the page | `taste-skill` |
| Reviewing or refining a page that exists: critique, audit, polish, quieter, distill, bolder, clarify, harden, adapt | `impeccable` (e.g. `/impeccable critique the draft helper`) |
| Building one animation or transition | `animate`, with `emil-design-eng` for component details (press, hover, popovers, tooltips) |
| Several things moving together (lists, swaps, entrances) | `choreograph` |
| Checking motion you wrote | `review-animations` (type `/review-animations`) |
| "Feels slow / too much motion" | `remove-animations` |
| "What could move here?" | `find-animation-opportunities` |
| Audit of all motion on the site | `improve-animations` |
| Janky or dropped frames | `animation-performance` |
| Drag and drop (tier list maker), swipes | `gestures` |
| Phones: tap highlight, 100vh, input zoom, notch | `mobile-native` |
| Long hero names, empty lists, huge numbers | `break-ui` |
| Several directions to pick from | `prototype` (type `/prototype`) |
| Naming a motion effect | `animation-vocabulary` |
| Turning Jun's corrections into rules in this file | `learn-taste` (type `/learn-taste`) |

## When the skills disagree

The site's existing value wins over all three. Past that: `taste-skill` leads on layout, cards and
words; Emil Kowalski's skills lead on motion and interaction details; `impeccable` leads on reviewing
and refining what already exists. Known differences:

- Easing: use the site's curve above, not any skill's own.
- Button press: Emil uses `scale(0.97)`, Taste `scale(.985)` plus 1px down. Match what nearby
  buttons on the page already do.
- Card edges: Emil prefers a soft shadow, Taste and the site use a hairline border. Keep the border.
- Shadows: Taste allows a hard zero-blur offset shadow, Impeccable refuses it outside a
  neobrutalist look. Don't use one here.
- What may move: Taste and Emil keep motion to transform and opacity; Impeccable also allows blur,
  clip-path and masks. Allowed when smooth, but never backdrop-filter glass (no glassmorphism).
- Cards: Impeccable calls same-size icon-heading-text cards "the lazy container"; the site's hero
  art cards, build cards and tier tiles carry real content and stay.
- Labels above headings: Impeccable bans the small "eyebrow" label over a heading. Don't add new ones.
- Entrances: all three say nothing fades in on scroll. Taste's required hero entrance and dealt moments are
  for marketing pages; skip them here.

<!-- learn-taste adds new rules below, under the section they belong to. -->
