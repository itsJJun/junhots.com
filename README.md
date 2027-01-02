# junhots.com

Jun's website: Heroes of the Storm tier list, builds, draft helper, match history, patch notes and stream schedule.
Plain HTML files in `public/` plus a small Cloudflare Worker (`src/`) for the parts that save data.
Every change to `main` goes live by itself about a minute later.

## Change the text on the home page
Open `public/text.js`, click the pencil icon, change the words between the quotes, then click **Commit changes**.

## Where things come from
- **Tier list**: the stream overlay uploads it each time Jun saves in the tier list editor (`PUT /api/tierlist`).
- **Builds**: Jun edits them on the Builds page while logged in (`/api/builds`). The server stamps each build with when Jun last changed it
  (`saved`, `src/build-saved.js`), so the page can say whether it was saved before or after the hero's last patch.
  `node tools/check_builds_extras.mjs http://localhost:8765` checks that and the Best/Worst maps row.
- **Recent games**: the overlay sends each ranked game after it ends (`/api/games`).
  Games sent from January 2027 on also say where every hero died (`k` in the timeline, `hkm: 1` on the game), for the Map
  under a game card. Older games get it when Jun presses "Import old replays" again.
- **Schedule**: Jun's Twitch schedule, plus days off from the editor on `/schedule/`.
- **Trading cards**: a viewer redeems a card pack with channel points, the overlay program on Jun's PC sees it and sends it here
  (`POST /api/cards/packs`), and the viewer signs in with Twitch on **cards.itsjjun.com** to open it (`junhots.com/cards/` goes on to it). That address has its own folder and its own small
  Worker, see "cards.itsjjun.com" below; everything is kept here. Who owns what is in its own small
  database (Durable Object `CARDS`, `src/cards.js`) and in the daily backups. Every opened pack stays there with its cards and the
  moment it was opened, so how each copy was pulled can still be worked out later; the page doesn't show it. (Backups are fine
  to about 100,000 packs. Putting everything back into an empty store writes more rows than the free plan allows in a day from
  very roughly 40,000 packs on.) What is in a pack is decided on the server
  (`src/cards-set.js`). `node tools/check_cards.mjs` tests all of it, both addresses included, with a pretend Twitch (needs `wrangler`; `--serve` leaves it running
  so the page can be tried by hand).
  Card clips: a card with `clip: "what it shows"` in `cards/public/set.js` plays `cards/public/clips/<id>.mp4` in place of its
  drawing. Cut it from a VOD where the hero stays in the middle: 7 to 8 seconds, `crop=492:687:X:250,fps=30,scale=540:754` from
  1080p, h264 (crf 27) with sound, under 2 MB. People hear nothing until they turn the clip's sound on.
- **Patch notes**: read from Blizzard's news feed every few hours (`src/patch-notes.js`).

All of it is stored in Cloudflare (KV binding `BUILDS`). `public/data/tierlist.json`, `builds.json` and
`patch-notes.json` are only backup copies, shown if Cloudflare's copy can't be read.

## Pages (`public/`)
| Page | File |
|---|---|
| Home | `index.html` (+ `home-map.js`, the 3D island) |
| Tier list | `tierlist/` |
| Make your own tier list | `tierlist-maker/` |
| Builds (all heroes, and the build maker with `?make`) | `builds/` |
| Draft helper | `draft/` (edge math in `edge.js`, the same model as the overlay's match banner) |
| Match history | `games/` (+ `games.js`, `games.css`; the Map under a game: `kill-map.js`, drawings in `data/kill-maps/`, real pictures in `img/kill-maps/`) |
| Your match history (`/games/?v=you`) | `games/` with `my-games.js`: a visitor picks their HotS folder and their replays are read in their own browser (`replay/`), kept in that browser only (IndexedDB). Nothing is uploaded |
| Patch notes | `patch-notes/` (+ `patch-changes.js`, also used on Builds) |
| Stream schedule | `schedule/` (+ `schedule.js`) |
| Overlay | `overlay/` |
| Updates log | `updates/` (entries in `data/updates.json`, pictures in `img/updates/`). For viewers: only new features or new info get an entry, never look/design/polish changes |
| Feedback inbox (Jun only) | `inbox/` |

Shared by every page: `nav.js` (top bar, search, Feedback button), `site.css`, `site.js`, `map-picker.js/.css`.

## cards.itsjjun.com (`cards/`)
The trading cards are their own site in this repository, so they can grow past HotS and nothing else of junhots.com shows under
that address. Cloudflare deploys it on every push as a second Worker, `jjcards` (Workers & Pages > jjcards, root directory `cards`).
- `cards/public/`: the page (`app.js`), the card list (`set.js`), how a card is drawn (`draw.js`, with the cartoon heroes in
  `toon.js`), the 3D opening (`stage.js`), its look (`site.css`), flat pictures in `img/`, and its own copies of the shared top bar,
  the fonts and three.js.
- `cards/worker.js` passes `/api/cards/*` and the visit counts on to the junhots Worker and nothing else.
- Signing in needs `https://cards.itsjjun.com/` as an OAuth Redirect URL in the overlay's Twitch app.
- The shared top bar changes: copy it to `cards/public/jj-bar/` too (`node tools/check_top_bar.mjs` says when they differ).

## On phones (Add to Home Screen)
Visitors can add the site to a phone's home screen and it opens full screen like an app. `public/manifest.webmanifest`
opens on Home; the Draft helper has its own (`public/draft/manifest.webmanifest`, name "HotS Draft"), so adding it from
the Draft page opens straight on the Draft helper. In the app, the Draft helper picks the last draft back up if it changed in the last 15 minutes
(the phone may close the app when you switch to Discord or the game). Icons come from `node tools/make_app_icons.mjs`.
There is no service worker on purpose: it could keep showing old pages after an update. A new page you add needs the
same few tags in its `<head>` as the others; `node tools/check_app_install.mjs` checks all of it (add a site address,
like `http://localhost:8765`, to also test the Draft helper in a browser).

On a phone turned sideways the screen is very short, so the Feedback button moves from the corner into the top bar.
`node tools/check_sideways_phone.mjs http://localhost:8765` checks the top bar there.

## Server (`src/`)
`worker.js` handles `/api/*`, `/builds/<hero>` share links and `/sitemap.xml`; the list of every API is at the top of that file.
Helpers: `cards.js`, `feedback.js`, `community.js`, `build-saved.js`, `schedule.js`, `patch-notes.js`, `vods.js`, `ai-bots.js`.

**AI crawlers**: AI search may list the site, AI may not read it. Training crawlers and "read this page for me"
fetchers (GPTBot, ChatGPT-User, ClaudeBot, CCBot...) are asked to stay out in `public/robots.txt` and get a 403 from
`src/ai-bots.js` on `/api/*`, `/builds/*` and `/sitemap.xml`. AI search indexers (OAI-SearchBot, Claude-SearchBot,
PerplexityBot, YouBot), search engines and link previews are allowed. Pages are blocked by Cloudflare's dashboard
AI bot settings, not by the Worker: never set `run_worker_first` to `true` or `"/*"` (that used up the free plan's
100,000 Worker requests a day and took the site down on 2026-12-16). To add a bot, add it to both files, then run
`node tools/check_ai_bots.mjs` (add `https://junhots.com` to also test the live site).
Cloudflare settings are in `wrangler.jsonc`. Secrets live only in the Cloudflare dashboard, never in this repo
(`ADMIN_PASSWORD`, `FEEDBACK_WEBHOOK`, `TURNSTILE_SECRET`, plus the `TURNSTILE_SITEKEY` variable).

## After a HotS patch or a new hero
- `python tools/update_builds_data.py` rebuilds `public/data/heroes/*.json`, the talent icons and `public/replay/hero-ids.json`.
- A new or changed battleground: play about four games there, then `python tools/make_kill_maps.py "<Accounts folder>" "<map>"`
  draws it for the Map under a game card. `node tools/check_kill_map.mjs` checks the drawings; with a site address it also
  opens a made-up game's Map in a browser.
- The real battleground under that Map: `python tools/make_kill_pictures.py <work folder>` makes `public/img/kill-maps/`
  from the maps seen from above on [Nexus Compendium](https://nexuscompendium.com/battlegrounds) (Blizzard's maps; the
  same place as `public/img/maps/`). The edges it prints go into `PICTURES` in `public/kill-map.js`. A map without one
  shows its drawing: the four one-lane maps (Braxis Outpost, Industrial District, Lost Cavern, Silver City).
- If visitors' new replays stop reading after a patch, Blizzard changed the replay format: `pip install --upgrade heroprotocol`, then
  `python tools/export_replay_protocol.py` rewrites `public/replay/protocol.json`.
- `node tools/make_link_previews.mjs` remakes the link preview pictures in `public/img/og/` (one per hero, plus
  `_home`, `_tierlist`, `_builds`, `_maker`, `_overlay`; add a name to make just that one; `_cards` makes the one of cards.itsjjun.com). Needs Playwright.

## Code formatting
HTML, CSS and JS are formatted with [Prettier](https://prettier.io) (settings in `.prettierrc.json`, skipped files in
`.prettierignore`). In VS Code, install the recommended Prettier extension and files format when you save.
From a terminal: `npx prettier --write .` (or `--check .` to only look).
Where line breaks show on the page (text with `white-space: pre-line`), put `<!-- prettier-ignore -->` above it.
