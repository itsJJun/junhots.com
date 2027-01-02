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
- One loud button per view. Why: Jun OK'd quiet outline "Copy build code" buttons on build cards (2026-12),
  with coral only on the build shown on the talents; a hint shared by every card goes once in the heading.
- Text people read is at least 10.5 to 11px, and dim text no darker than `#8a807a` on the dark
  surfaces. Exception: a label that would get cut off more when bigger (Tier list maker hero names).
- Twitch hover is `#772ce8` (white text passes 4.5:1).
- Motion needs a job (show what changed, confirm a click, explain a feature) and plays once. No
  background loops, drifting art, particles or fade-in-on-scroll. Why: Jun asked about background
  animations (2026-12) and picked only the tier list "what moved" step-in and the Overlay page chat demo.
- Show Jun preview screenshots (1440 and 390 wide) and get his OK before committing any visual change.

## cards.itsjjun.com
The trading cards (`cards/`) belong to itsjjun.com's look, not to this one: near-black `#0c0b0a`, Inter for everything, a green
panel with hills for the first screen only (signed in, the cards are the picture). Green `#5fcf8f` is for the logo, the open tab,
links and focus, never for a rarity. Twitch purple is the loud button signed out, the pack's own coral the one that opens a pack.
Signed out, the whole set is there to look at: 23 cards open, seven Epics and Legendaries only as shapes, and every picture of
the set (fan, link preview) uses open ones. In a collection the number found is the biggest thing. The arrows on an open card
never move from one card to the next, so they can be pressed again and again.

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
| Screenshots, clicking through a page, checking hover/focus/phone, recording a short clip | `playwright-cli` |
| Ideas for a pattern the site doesn't have yet (dense tables, art-led grids, command search, timelines) | `design-references` (ideas only, never their look) |

## Checking the work

Every visual change, before Jun sees previews:

1. Serve the site: `python3 -m http.server 8765 -d public`.
2. Look at it with `playwright-cli` (`npx playwright cli` in Claude's cloud sessions): 1440 and 390
   wide, plus hover, focus and open states. For plain screenshots at both sizes,
   `.claude/skills/impeccable/scripts/impeccable shot <url>` is one command.
3. Run Impeccable's detector once on the changed pages:
   `.claude/skills/impeccable/scripts/impeccable detect --json <changed files or page url>`. Fix what
   the change caused; mention older findings, don't fix them inside an unrelated task.
4. Send Jun the 1440 and 390 screenshots.

### Detector findings we keep

`.impeccable/config.json` already hides the site's fonts (Geist, Sora, Geist Mono) and the Twitch
shine. These still show up and are known:

- `dark-glow`: the glow on tier letters (Tier list, Home tier card), on a picked build card and on
  the Draft helper's power-combo mark. Jun picked the card glow. A new coloured glow somewhere else
  is a real finding.
- `radial-halo`: the faint coral light behind the Home island. Don't add more.
- `repeating-stripes-gradient` (advisory): the hatched fill of an empty talent or icon slot. Keep.
- `broken-image` on Updates: the picture viewer's `<img>` is filled in by script. Not a bug.
- `numbered-section-labels` (advisory) on the Overlay page: 01 to 06 number the overlay's features.

Real ones still open (a fix is a visual change, so it needs Jun's OK first): the Backups page coral
hover is 2.7:1; dim text on the Home island is 3.1:1; side bars on rounded boxes (`side-tab`) on the Overlay page, patch notes and Match history;
`cramped-padding` on the Overlay page's feature sections (check in the render before calling it).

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
