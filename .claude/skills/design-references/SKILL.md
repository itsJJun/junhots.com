---
name: design-references
description: >-
  Write-ups of how a few well-known dark, content-first products design their pages (Linear, Spotify,
  Raycast, The Verge). Use for inspiration when a junhots.com page needs a pattern the site doesn't
  have yet, such as dense tables, art-led media grids, a command-style search, or a news timeline.
---

# Design references

Four design write-ups from [awesome-design-md](https://github.com/VoltAgent/awesome-design-md) (MIT,
see `LICENSE` and `NOTICE.md`). Each is someone's analysis of a public website, not the company's
own design system, so its numbers can be off.

They are for ideas, never for looks. junhots.com keeps its own look (`DESIGN.md` at the repo root
wins over all of these): coral, Sora/Geist, near-black flat surfaces, hairline borders. Never copy
a reference's colours, fonts, logo or signature shapes. Take the idea behind a pattern, then build
it from `public/site.css` tokens. Jun wants a look of his own, not someone else's.

Files are long (13 to 41 KB). Open only the one that fits, and read only the sections you need
(each has numbered sections: atmosphere, colour, type, components, layout, depth, do's and don'ts,
responsive).

| File | Why it's here | Look at it for |
|---|---|---|
| `references/linear.md` | Closest twin of the site: near-black, one accent colour, hairline borders, dense product screens | Tables and data-heavy pages (Match history, Stats, Draft helper), surface steps, quiet buttons |
| `references/spotify.md` | Dark UI where the artwork brings the colour, like hero portraits do here | Hero grids, art-led cards, Home and builds pages, how the UI stays out of the way of the art |
| `references/raycast.md` | Command-palette product: lists, keyboard hints, search | Nav hero search, Draft helper picking, keyboard shortcuts, list rows |
| `references/theverge.md` | Loud editorial news site with a timeline feed | Patch notes and Updates (timeline, dates, headings). Its neon colours and giant type are the opposite of this site's; borrow structure only |

To add another: copy `design-md/<site>/DESIGN.md` from upstream into `references/<site>.md`, add a
row above, and note the commit in `NOTICE.md`.
