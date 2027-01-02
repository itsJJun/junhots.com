// junhots.com server: serves the site from public/, plus a tiny API so Jun can
// edit "Jun's builds" from the website.
//   GET  /api/builds  -> everyone: the saved builds
//   PUT  /api/builds  -> Jun only (password): replace the saved builds (each build gets "saved", src/build-saved.js)
//   POST /api/login   -> Jun only: check the password
//   GET  /api/tierlist -> everyone: Jun's tier list as the overlay last sent it (404 until it has)
//   PUT  /api/tierlist -> Jun only (password): the overlay sends tierlist.json here when Jun saves
//                         (the server adds "updated" and "changes": which heroes moved tier in the last 2 weeks)
//   GET  /api/games    -> everyone: my recent games (hero, map, win/loss), newest first
//                         (?limit=10 for only the newest, ?hero=jaina for one hero's games)
//                         ?players=<game id> -> all ten players' score lines and builds in that game (the scoreboard)
//                         (games that have them carry hp: 1; kept in their own KV key so the list stays small)
//   POST /api/games    -> Jun only (password): the overlay sends one game here when a match ends,
//                         or {games: [...]} (up to 200) from the GUI's "Import old replays" button
//   GET  /api/media    -> everyone: my latest YouTube videos and whether I'm live on Twitch (for the Home page)
//   GET  /api/live     -> everyone, any site: {"live": true|false}, for the Live dot in the top bar all my sites share
//   GET  /api/schedule -> everyone: my next streams from my Twitch schedule + my days off (src/schedule.js)
//   /api/schedule/*   -> Jun only (password): days off, weekly streams editor, Connect Twitch (src/schedule.js)
//   GET  /api/patch-notes -> everyone: Blizzard's official patch notes list, with the heroes each one changed and how (src/patch-notes.js)
//   GET/PUT /api/patch-takes -> Jun's one-line take on a hero in a patch (PUT needs the password)
//   POST /api/feedback -> everyone: send Jun a feedback message (the Feedback button in nav.js)
//   GET/PATCH/DELETE /api/feedback -> Jun only (password): the inbox at /inbox/ (src/feedback.js)
//   GET  /api/now      -> everyone: the game I'm in right now (hero, map, tonight's W/L), for Home's "Live now" line;
//                         empty when there's none or it's over 45 minutes old
//   POST /api/now      -> Jun only (password): the overlay sends it at each game's loading screen ({clear: true} clears it);
//                         a game sent to POST /api/games clears it too
//   GET/POST /api/community -> the community tier list from the tier list maker (src/community.js)
//   GET  /api/vods     -> everyone: my Twitch VODs of the last 60 days, for "Watch this game" (src/vods.js)
//   POST /api/hit, GET /api/stats -> anonymous visit and click counts for Jun's /stats/ page (src/stats.js)
//   /api/cards/*       -> trading cards: sign in with Twitch, collections, packs from channel points (src/cards.js)
//   GET/POST /api/backup -> Jun only (password): daily backups of builds, tier list, games... for /backups/ (src/backup.js)
// AI training crawlers get a 403 on what runs here (src/ai-bots.js; the same names are in public/robots.txt).
// Pages come straight from public/ without running this (wrangler.jsonc run_worker_first).
// It also serves /builds/<hero> (share links) as the Builds page with that hero's link preview picture,
// and /sitemap.xml (every page and hero, so Google finds them).
// Needs in Cloudflare: KV binding BUILDS (see wrangler.jsonc) and the secret ADMIN_PASSWORD.
// Optional secret FEEDBACK_WEBHOOK: a Discord webhook link, so each feedback message also pings Jun's Discord.

import { patchNotes, patchTakes } from "./patch-notes.js";
import { feedback } from "./feedback.js";
import { schedule, scheduleAdmin, keepTwitchAlive } from "./schedule.js";
import { community } from "./community.js";
import { refreshVods, vodList } from "./vods.js";
import { stats } from "./stats.js";
import { backup, makeBackup } from "./backup.js";
import { blockAiBot } from "./ai-bots.js";
import { stampSaved } from "./build-saved.js";
import { cacheHit } from "./cache-hit.js";
import { cards } from "./cards.js";
export { Stats } from "./stats.js";
export { Cards } from "./cards.js";

const KEY = "builds";
const MAX_BYTES = 300_000;
const TIER_KEY = "tierlist";
const TIER_FIELDS = ["version", "tiers", "overall", "maps", "counters", "synergy", "winrates", "tags", "combos"];
const GAMES_KEY = "games";
// A game's extras live in one KV key per month ("gx:2026-11" -> { game id: { pl, tl } }), so opening a game card
// reads only that month: pl = { hero: score line } of all ten players, tl = the timeline (team XP each minute,
// levels, deaths, forts, camps). Not backed up: "Import old replays" rebuilds them.
const EXTRAS_PREFIX = "gx:";
const OLD_PLAYERS_KEY = "gameplayers"; // before monthly keys: every game's pl in one key (moved over on the next POST)
const extrasKey = (id) => {
  const sec = Number(String(id).split("-")[0]);
  return EXTRAS_PREFIX + (sec > 1e9 && sec < 1e10 ? new Date(sec * 1000).toISOString().slice(0, 7) : "other");
};
const NOW_KEY = "now";
const NOW_FOR = 45 * 60e3; // a game in progress counts as "now" this long
const MAX_GAMES = 5000;
const MAX_BATCH = 200;
const SAME_GAME = 8 * 60e3; // same hero within 8 minutes = the same game (sent live, then again by an import)
// Also the same game: same hero, map, result, length (±2s) and K/D/A within 3 hours, whatever time each copy says,
// or the same hero with the same ten heroes on the same sides within 3 hours (a copy with no length or score line,
// e.g. 2026-09-08 Stitches on Haunted Mines, was kept twice before this).
const sameTeam = (a, b) => a?.length === 5 && b?.length === 5 && [...a].sort().join() === [...b].sort().join();
function sameGame(a, b) {
  if (a.id === b.id) return true;
  if (a.hero !== b.hero) return false;
  const gap = Math.abs(a.at - b.at);
  if (gap < SAME_GAME) return true;
  if (gap < 3 * 3600e3 && sameTeam(a.ally, b.ally) && sameTeam(a.enemy, b.enemy)) return true;
  return (
    gap < 3 * 3600e3 &&
    a.result === b.result &&
    a.map === b.map &&
    a.len &&
    b.len &&
    Math.abs(a.len - b.len) <= 2 &&
    (!a.me || !b.me || (a.me.k === b.me.k && a.me.d === b.me.d && a.me.a === b.me.a))
  );
}
// Which copy of one game to keep: the one with my real score line (from the replay; an all-zero line doesn't count),
// then the one with everyone's builds, the timeline and the kill map, then the earlier time (the first import dated games one game length too late).
const scored = (g) => !!(g.me && (g.me.xp || g.me.t || g.len));
const better = (a, b) =>
  scored(a) !== scored(b)
    ? scored(a)
      ? a
      : b
    : !!a.me !== !!b.me
      ? a.me
        ? a
        : b
      : !!a.hp !== !!b.hp
        ? a.hp
          ? a
          : b
        : !!a.htl !== !!b.htl
          ? a.htl
            ? a
            : b
          : !!a.hkm !== !!b.hkm
            ? a.hkm
              ? a
              : b
            : a.at <= b.at
              ? a
              : b;
// One copy of each game, newest first. The list is sorted, so only games close in time are compared.
function dedupeGames(list) {
  list.sort((a, b) => b.at - a.at);
  const out = [];
  for (const g of list) {
    let j = out.length - 1;
    while (j >= 0 && out[j].at - g.at < 3 * 3600e3 && !sameGame(out[j], g)) j--;
    if (j >= 0 && out[j].at - g.at < 3 * 3600e3) out[j] = better(out[j], g);
    else out.push(g);
  }
  return out.sort((a, b) => b.at - a.at);
}
const DAY = 864e5;
const SITE = "https://junhots.com";

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });
}

// Same-time compare so the password can't be guessed from response timing.
async function passwordOk(request, env) {
  const given = (request.headers.get("authorization") || "").replace(/^Bearer /, "");
  if (!env.ADMIN_PASSWORD || !given) return false;
  const enc = new TextEncoder();
  const [a, b] = await Promise.all(
    [given, env.ADMIN_PASSWORD].map((s) => crypto.subtle.digest("SHA-256", enc.encode(s))),
  );
  return crypto.subtle.timingSafeEqual(a, b);
}

// Keep only the fields the page uses, with sane sizes.
function clean(data) {
  if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error("bad data");
  const out = {};
  for (const [hero, list] of Object.entries(data)) {
    if (!/^[a-z0-9]{1,30}$/.test(hero) || !Array.isArray(list)) throw new Error("bad hero " + hero);
    const builds = list.slice(0, 20).map((b) => ({
      name: String(b.name || "").slice(0, 40),
      picks: Array.from({ length: 7 }, (_, i) => Math.max(0, Math.min(9, parseInt(b.picks?.[i], 10) || 0))),
      // Situational talents per level as a string of talent numbers ("23" = #2 and #3), never the main pick
      alt: Array.from({ length: 7 }, (_, i) => {
        const p = String(parseInt(b.picks?.[i], 10) || 0);
        return p === "0"
          ? ""
          : [...new Set(String(b.alt?.[i] ?? "").replace(/[^1-9]/g, ""))]
              .filter((a) => a !== p)
              .sort()
              .join("");
      }),
      good: (Array.isArray(b.good) ? b.good : []).filter((g) => /^[a-z0-9]{1,30}$/.test(g)).slice(0, 12),
      with: (Array.isArray(b.with) ? b.with : []).filter((g) => /^[a-z0-9]{1,30}$/.test(g)).slice(0, 12),
      note: String(b.note || "")
        .replace(/\r\n?/g, "\n")
        .slice(0, 1500),
      ...(b.rec ? { rec: true } : {}), // Jun's Recommended build(s): shown first with a badge
    }));
    if (builds.length) out[hero] = builds;
  }
  return out;
}

// /builds/jaina?b=1311132&n=Burn -> the Builds page, with titles and picture for Jaina so link previews show her.
async function heroPage(id, url, env) {
  const heroes = await env.ASSETS.fetch(new URL("/data/heroes.json", url))
    .then((r) => r.json())
    .catch(() => []);
  const h = heroes.find((x) => x[0] === id);
  if (!h) return null;
  const page = await env.ASSETS.fetch(new URL("/builds/", url));
  const name = (url.searchParams.get("n") || "").trim().slice(0, 40);
  const shared = /[1-9]/.test(url.searchParams.get("b") || "");
  const title = shared ? `${name ? name + " · " : ""}${h[1]} build · JunHotS` : `${h[1]} builds and talents · JunHotS`;
  const desc = shared
    ? `A ${h[1]} talent build made on junhots.com. Open it to see every pick and copy it into Heroes of the Storm.`
    : `${h[1]} talents, abilities and Jun's builds to copy into Heroes of the Storm.`;
  const set = (attr, value) => ({ element: (el) => el.setAttribute(attr, value) });
  return new HTMLRewriter()
    .on("title", { element: (el) => el.setInnerContent(title) })
    .on('meta[property="og:title"]', set("content", title))
    .on('meta[name="description"]', set("content", desc))
    .on('meta[property="og:description"]', set("content", desc))
    .on('meta[property="og:url"]', set("content", url.origin + url.pathname + url.search))
    .on('meta[property="og:image"]', set("content", `${url.origin}/img/og/${id}.jpg`))
    .on('link[rel="canonical"]', set("href", `${SITE}/builds/${id}`))
    .transform(page);
}

// The overlay's tierlist.json, keeping only the parts the site reads.
function cleanTierlist(data) {
  if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error("bad data");
  if (!Array.isArray(data.tiers) || !data.tiers.length || !data.overall || typeof data.overall !== "object")
    throw new Error("not a tier list");
  const out = {};
  for (const k of TIER_FIELDS) if (k in data) out[k] = data[k];
  return out;
}

// Which heroes changed tier, so the Tier list page can show "Chen A → S" for a while.
// Kept for 2 weeks; a hero that moves back to where it started drops off. "updated" only moves when a tier really changed
// (the overlay uploads on every Save, even when nothing moved).
function withChanges(next, old, now = Date.now()) {
  if (!old) return { ...next, updated: now, changes: {} };
  const changes = {};
  for (const [h, c] of Object.entries(old.changes || {})) if (now - c.at < 14 * DAY) changes[h] = c;
  for (const h of new Set([...Object.keys(old.overall || {}), ...Object.keys(next.overall)])) {
    const before = old.overall?.[h] || "",
      after = next.overall[h] || "";
    if (before === after) continue;
    const from = h in changes ? changes[h].from : before;
    if (from === after) delete changes[h];
    else changes[h] = { from, to: after, at: now };
  }
  const moved =
    JSON.stringify([old.overall, old.maps, old.tiers]) !== JSON.stringify([next.overall, next.maps, next.tiers]);
  return { ...next, updated: moved || !old.updated ? now : old.updated, changes };
}

// One finished game from the overlay. Only what the site shows: hero, map, win or loss, when.
const HERO_ID = /^[a-z0-9]{1,30}$/;
const count = (v, max) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) && n > 0 ? Math.min(n, max) : 0;
};
const heroIds = (v, max) =>
  Array.isArray(v) ? [...new Set(v.map(String).filter((h) => HERO_ID.test(h)))].slice(0, max) : [];

// One player's score line: k/d/a, hero damage, siege, healing, damage taken, xp, seconds dead, talent code, awards
function cleanLine(m) {
  const line = {};
  for (const k of ["k", "d", "a"]) line[k] = count(m[k], 999);
  for (const k of ["hd", "siege", "heal", "taken", "xp"]) line[k] = count(m[k], 10000000);
  if (count(m.dead, 7200)) line.dead = count(m.dead, 7200);
  // "More stats": takedowns, best kill streak, CC / stun seconds, self healing, shielding, damage soaked,
  // structure damage, merc camps, escapes
  for (const k of ["tk", "streak", "cc", "stun", "camps", "esc"]) if (count(m[k], 9999)) line[k] = count(m[k], 9999);
  for (const k of ["selfheal", "shield", "soak", "struct"]) if (count(m[k], 10000000)) line[k] = count(m[k], 10000000);
  if (/^[0-9]{1,7}$/.test(String(m.t || ""))) line.t = String(m.t);
  const aw = Array.isArray(m.aw)
    ? m.aw
        .map(String)
        .filter((a) => /^[A-Za-z0-9]{1,40}$/.test(a))
        .slice(0, 3)
    : [];
  if (aw.length) line.aw = aw;
  return line;
}

// The game's timeline from the replay, seconds from the gates opening. xp: [mine, theirs] team XP at each minute;
// lv: {a, e} seconds each team reached level 1, 2, 3...; k: deaths [t, hero, side, [heroes in on the kill], x, y] (where
// on the map, in the game's units: games sent before 2027 have no x and y); s: forts/keeps/core lost
// [t, "fort"|"keep"|"core", side]; c: merc camps [t, side, kind]; end: game length; tm: my team, 1 = left side of the map,
// 2 = right; go: when the gates opened (unix seconds), to find a moment in the VOD. Side "a" = my team, "e" = enemy.
function cleanTimeline(tl) {
  if (!tl || typeof tl !== "object") return null;
  const t = (v) => Math.max(0, Math.min(7200, Math.round(Number(v) || 0)));
  const side = (v) => (v === "a" ? "a" : "e");
  const list = (v, max) => (Array.isArray(v) ? v.slice(0, max).filter(Array.isArray) : []);
  const place = (...p) => (p.every((v) => Number.isFinite(v) && v > 0 && v < 300) ? p.map((v) => +v.toFixed(1)) : []);
  const out = {
    xp: list(tl.xp, 120).map(([a, e]) => [count(a, 1e7), count(e, 1e7)]),
    lv: { a: list([tl.lv?.a], 1).flat().slice(0, 30).map(t), e: list([tl.lv?.e], 1).flat().slice(0, 30).map(t) },
    k: list(tl.k, 200)
      .filter(([, h]) => HERO_ID.test(String(h)))
      .map(([at, h, s, by, x, y]) => [t(at), String(h), side(s), heroIds(by, 5), ...place(x, y)]),
    s: list(tl.s, 40)
      .filter(([, k]) => ["fort", "keep", "core"].includes(k))
      .map(([at, k, s]) => [t(at), k, side(s)]),
    c: list(tl.c, 80).map(([at, s, k]) => [
      t(at),
      side(s),
      String(k || "")
        .replace(/[^a-z]/g, "")
        .slice(0, 12),
    ]),
    end: t(tl.end),
  };
  if (tl.tm === 1 || tl.tm === 2) out.tm = tl.tm;
  if (Number.isInteger(tl.go) && tl.go > 1.4e9 && tl.go < 1e10) out.go = tl.go;
  return out.xp.length || out.k.length ? out : null;
}

// One game from the overlay. Hero, map and result always; teams, bans, length, levels and my score line
// when the replay had them; pl = all ten players' score lines by hero and tl = the timeline (POST moves both to
// the month's extras key).
function cleanGame(g) {
  if (!g || typeof g !== "object") throw new Error("bad game");
  const hero = String(g.hero || ""),
    result = String(g.result || "");
  if (!HERO_ID.test(hero)) throw new Error("bad hero");
  if (result !== "win" && result !== "loss") throw new Error("bad result");
  const at = Number(g.at) || Date.now();
  const game = {
    id: String(g.id || at).slice(0, 40),
    hero,
    result,
    map: String(g.map || "").slice(0, 40),
    at: Math.min(at, Date.now()),
  };
  for (const [k, max] of [
    ["ally", 5],
    ["enemy", 5],
    ["aban", 3],
    ["eban", 3],
  ]) {
    const list = heroIds(g[k], max);
    if (list.length) game[k] = list;
  }
  if (count(g.len, 7200)) game.len = count(g.len, 7200);
  if (Array.isArray(g.lvl) && g.lvl.length === 2 && g.lvl.every((l) => count(l, 30)))
    game.lvl = g.lvl.map((l) => count(l, 30));
  if (g.me && typeof g.me === "object") game.me = cleanLine(g.me);
  if (/^\d{1,2}\.\d{1,3}(\.\d{1,3})?$/.test(String(g.patch || ""))) game.patch = String(g.patch);
  if (count(g.party, 5)) game.party = count(g.party, 5); // 1 = solo, 2 = duo...
  const tl = cleanTimeline(g.tl);
  if (tl) game.tl = tl;
  if (g.pl && typeof g.pl === "object" && !Array.isArray(g.pl)) {
    const pl = {};
    for (const [id, m] of Object.entries(g.pl).slice(0, 10))
      if (HERO_ID.test(id) && m && typeof m === "object") pl[id] = cleanLine(m);
    if (Object.keys(pl).length) game.pl = pl;
  }
  return game;
}

// Every page and every hero's builds page, for search engines.
async function sitemap(url, env) {
  const heroes = await env.ASSETS.fetch(new URL("/data/heroes.json", url))
    .then((r) => r.json())
    .catch(() => []);
  const paths = [
    "/",
    "/tierlist/",
    "/builds/",
    "/draft/",
    "/games/",
    "/patch-notes/",
    "/tierlist-maker/",
    "/overlay/",
    "/updates/",
    "/schedule/",
    "/cards/",
    ...heroes.map((h) => `/builds/${h[0]}`),
  ];
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${paths.map((p) => `  <url><loc>${SITE}${p}</loc></url>`).join("\n")}\n</urlset>\n`;
  return new Response(xml, {
    headers: { "content-type": "application/xml; charset=utf-8", "cache-control": "public, max-age=3600" },
  });
}

// Home page: latest YouTube uploads (from the channel's public RSS feed) and whether the Twitch channel is live.
// No API keys needed. Cached by Cloudflare so YouTube and Twitch get asked at most every few minutes.
const YT_HANDLE = "junhots";
const YT_CHANNEL = "UCwBBJyB6UqE44Fhok-NZ3fQ"; // @junhots (found again from the handle if the feed stops working)
const TWITCH = "junhots_";
const UA = { "user-agent": "Mozilla/5.0 (compatible; junhots.com)", "accept-language": "en-US,en;q=0.9" };

const xmlText = (s) =>
  s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .trim();

async function feed(id) {
  // "UULF" + channel = the uploads list without Shorts and live streams; fall back to every upload
  for (const q of ["playlist_id=UULF" + id.slice(2), "channel_id=" + id]) {
    const r = await fetch("https://www.youtube.com/feeds/videos.xml?" + q, {
      headers: UA,
      cf: { cacheTtl: 600 },
    }).catch(() => null);
    if (!r?.ok) continue;
    const xml = await r.text();
    const videos = [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)]
      .slice(0, 4)
      .map(([, e]) => ({
        id: (e.match(/<yt:videoId>([\w-]{11})<\/yt:videoId>/) || [])[1],
        title: xmlText((e.match(/<title>([\s\S]*?)<\/title>/) || [])[1] || ""),
        date: (e.match(/<published>([^<]+)<\/published>/) || [])[1] || "",
        views: +((e.match(/<media:statistics views="(\d+)"/) || [])[1] || 0),
      }))
      .filter((v) => v.id);
    if (videos.length) return videos;
  }
  return null;
}

async function youtube() {
  let videos = await feed(YT_CHANNEL);
  if (!videos) {
    const page = await fetch("https://www.youtube.com/@" + YT_HANDLE, { headers: UA })
      .then((r) => r.text())
      .catch(() => "");
    const id = (page.match(/"externalId":"(UC[\w-]{22})"/) || page.match(/channel\/(UC[\w-]{22})/) || [])[1];
    if (id && id !== YT_CHANNEL) videos = await feed(id);
  }
  return videos || [];
}

// Twitch's channel page says "isLiveBroadcast" in its search-engine data only while the stream is on.
async function twitch() {
  const page = await fetch("https://www.twitch.tv/" + TWITCH, { headers: UA })
    .then((r) => (r.ok ? r.text() : ""))
    .catch(() => "");
  const live = /"isLiveBroadcast":\s*true/.test(page);
  // The stream title sits in the same data; if Twitch changes it, the card just shows no title
  let title = "";
  if (live)
    try {
      title = JSON.parse('"' + ((page.match(/"description":"((?:[^"\\]|\\.)*)"/) || [])[1] || "") + '"').slice(0, 140);
    } catch {}
  return { channel: TWITCH, live, title };
}

async function media(request, ctx) {
  const cache = caches.default,
    key = new Request(new URL("/api/media", request.url).toString());
  const hit = await cache.match(key);
  if (hit) return cacheHit(hit, "public, max-age=60");
  const [videos, tw] = await Promise.all([
    youtube().catch(() => []),
    twitch().catch(() => ({ channel: TWITCH, live: false, title: "" })),
  ]);
  const res = new Response(JSON.stringify({ youtube: { handle: YT_HANDLE, videos }, twitch: tw }), {
    headers: { "content-type": "application/json", "cache-control": "public, max-age=60" },
  });
  ctx.waitUntil(cache.put(key, res.clone()));
  return res;
}

// The shared top bar on all of my sites (public/jj-bar/) shows a Live dot from this, also on jjPoE2, jjWoW and
// itsjjun.com, so any site may read it. Same Twitch check as the Home page, kept for a minute; false when Twitch
// can't be reached. Each visitor's browser keeps the answer for 3 minutes as well (jj-bar.js).
async function liveNow(request, ctx) {
  const cache = caches.default,
    key = new Request(new URL("/api/live", request.url).toString());
  const hit = await cache.match(key);
  if (hit) return cacheHit(hit, "public, max-age=60");
  const { live } = await twitch().catch(() => ({ live: false }));
  const res = new Response(JSON.stringify({ live }), {
    headers: {
      "content-type": "application/json",
      "cache-control": "public, max-age=60",
      "access-control-allow-origin": "*",
    },
  });
  ctx.waitUntil(cache.put(key, res.clone()));
  return res;
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    // AI crawlers get a 403 on the API, build pages and sitemap (src/ai-bots.js); everyone else carries on
    const blocked = blockAiBot(request, url);
    if (blocked) return blocked;

    if (url.pathname === "/api/media" && request.method === "GET") return media(request, ctx);
    if (url.pathname === "/api/live" && (request.method === "GET" || request.method === "HEAD"))
      return liveNow(request, ctx);
    if (url.pathname === "/api/schedule" && request.method === "GET") return schedule(request, env, ctx);
    if (url.pathname.startsWith("/api/schedule/")) return scheduleAdmin(request, env, ctx, passwordOk);
    if (url.pathname === "/api/patch-notes" && request.method === "GET") return patchNotes(request, env, ctx);
    if (url.pathname === "/api/patch-takes") return patchTakes(request, env, passwordOk);
    if (url.pathname === "/api/feedback") return feedback(request, env, ctx, passwordOk);
    if (url.pathname === "/api/community") return community(request, env);
    if (url.pathname === "/api/vods" && request.method === "GET") return vodList(env);
    if (url.pathname === "/api/hit" || url.pathname === "/api/stats") return stats(request, env, passwordOk);
    if (url.pathname.startsWith("/api/cards/")) return cards(request, env, passwordOk);
    if (url.pathname === "/api/backup") return backup(request, env, passwordOk);

    if (url.pathname === "/api/now") {
      if (!env.BUILDS) return json({ error: "storage not set up" }, 503);
      if (request.method === "GET") {
        let now = null;
        try {
          now = JSON.parse((await env.BUILDS.get(NOW_KEY)) || "null");
        } catch {}
        const fresh = now && Date.now() - now.at < NOW_FOR;
        return new Response(JSON.stringify(fresh ? now : {}), {
          headers: { "content-type": "application/json", "cache-control": "public, max-age=30" },
        });
      }
      if (request.method === "POST") {
        if (!(await passwordOk(request, env))) return json({ error: "wrong password" }, 401);
        let body;
        try {
          body = JSON.parse(await request.text());
        } catch {
          return json({ error: "bad json" }, 400);
        }
        if (body?.clear || !/^[a-z]{2,20}$/.test(String(body?.hero || ""))) {
          await env.BUILDS.delete(NOW_KEY);
          return json({ ok: true, cleared: true });
        }
        const int = (v) => Math.max(0, Math.min(999, Math.floor(Number(v) || 0)));
        const now = {
          hero: body.hero,
          map: String(body.map || "").slice(0, 40),
          wins: int(body.wins),
          losses: int(body.losses),
          results: String(body.results || "")
            .replace(/[^WL]/g, "")
            .slice(-20),
          at: Date.now(),
        };
        await env.BUILDS.put(NOW_KEY, JSON.stringify(now), { expirationTtl: 3 * 3600 });
        return json({ ok: true });
      }
      return json({ error: "method not allowed" }, 405);
    }

    if (url.pathname === "/api/builds") {
      if (!env.BUILDS) return json({ error: "storage not set up" }, 503);
      if (request.method === "GET") return json(JSON.parse((await env.BUILDS.get(KEY)) || "{}"));
      if (request.method === "PUT") {
        if (!(await passwordOk(request, env))) return json({ error: "wrong password" }, 401);
        const text = await request.text();
        if (text.length > MAX_BYTES) return json({ error: "too big" }, 413);
        let data;
        try {
          data = clean(JSON.parse(text));
        } catch (e) {
          return json({ error: e.message }, 400);
        }
        let prev = {};
        try {
          prev = JSON.parse((await env.BUILDS.get(KEY)) || "{}");
        } catch {}
        stampSaved(data, prev);
        await env.BUILDS.put(KEY, JSON.stringify(data));
        return json(data);
      }
      return json({ error: "method not allowed" }, 405);
    }

    if (url.pathname === "/api/tierlist") {
      if (!env.BUILDS) return json({ error: "storage not set up" }, 503);
      if (request.method === "GET") {
        const saved = await env.BUILDS.get(TIER_KEY);
        // ?meta: only when it was last saved, for the "new since your last visit" dot on the Tier list tab (nav.js)
        if (url.searchParams.has("meta")) {
          let updated = 0;
          try {
            updated = JSON.parse(saved || "{}").updated || 0;
          } catch {}
          return new Response(JSON.stringify({ updated }), {
            headers: { "content-type": "application/json", "cache-control": "public, max-age=300" },
          });
        }
        return saved
          ? new Response(saved, { headers: { "content-type": "application/json", "cache-control": "no-store" } })
          : json({ error: "not uploaded yet" }, 404);
      }
      if (request.method === "PUT") {
        if (!(await passwordOk(request, env))) return json({ error: "wrong password" }, 401);
        const text = await request.text();
        if (text.length > MAX_BYTES) return json({ error: "too big" }, 413);
        let data;
        try {
          data = cleanTierlist(JSON.parse(text));
        } catch (e) {
          return json({ error: e.message }, 400);
        }
        let old = null;
        try {
          old = JSON.parse((await env.BUILDS.get(TIER_KEY)) || "null");
        } catch {}
        data = withChanges(data, old);
        await env.BUILDS.put(TIER_KEY, JSON.stringify(data));
        return json({ ok: true, heroes: Object.keys(data.overall).length });
      }
      return json({ error: "method not allowed" }, 405);
    }

    if (url.pathname === "/api/games") {
      if (!env.BUILDS) return json({ error: "storage not set up" }, 503);
      const games = () =>
        env.BUILDS.get(GAMES_KEY)
          .then((t) => JSON.parse(t || "[]"))
          .catch(() => []);
      const readJson = (key, empty) =>
        env.BUILDS.get(key)
          .then((t) => (t ? JSON.parse(t) : empty))
          .catch(() => empty);
      if (request.method === "GET") {
        const one = url.searchParams.get("players");
        if (one) {
          let x = (await readJson(extrasKey(one), {}))[one];
          if (!x) {
            const old = (await readJson(OLD_PLAYERS_KEY, null))?.[one]; // not moved to the monthly keys yet
            if (old) x = { pl: old };
          }
          return x ? json({ pl: x.pl || {}, tl: x.tl || null }) : json({ error: "no players for this game" }, 404);
        }
        const hero = url.searchParams.get("hero"),
          limit = Math.max(0, Number(url.searchParams.get("limit")) || 0);
        let list = await games();
        if (hero) list = list.filter((g) => g.hero === hero);
        return json({ games: limit ? list.slice(0, limit) : list });
      }
      if (request.method === "POST") {
        if (!(await passwordOk(request, env))) return json({ error: "wrong password" }, 401);
        let incoming;
        try {
          const body = JSON.parse(await request.text());
          const raw = Array.isArray(body?.games) ? body.games : [body];
          if (raw.length > MAX_BATCH) throw new Error(`at most ${MAX_BATCH} games at once`);
          incoming = raw.map(cleanGame);
        } catch (e) {
          return json({ error: e.message }, 400);
        }
        // The other players' lines and the timeline go to the month's extras key; the game keeps hp: 1 / htl: 1 / hkm: 1
        // so the card knows to ask for them
        const extras = {};
        for (const g of incoming) {
          const x = {};
          if (g.pl) {
            x.pl = g.pl;
            delete g.pl;
            g.hp = 1;
          }
          if (g.tl) {
            x.tl = g.tl;
            delete g.tl;
            g.htl = 1;
            if (x.tl.k.some((k) => k.length > 4)) g.hkm = 1; // the kill map needs where deaths happened
          }
          if (x.pl || x.tl) extras[g.id] = x;
        }
        const before = await games();
        // An older overlay doesn't say where heroes died: its copy never replaces one that does
        const mapped = new Set(before.filter((g) => g.hkm).map((g) => g.id));
        incoming = incoming.filter((g) => g.hkm || !mapped.has(g.id));
        for (const id of Object.keys(extras)) if (!incoming.some((g) => g.id === id)) delete extras[id];
        // Sending the same game twice keeps one (sameGame); a resent copy with the same id replaces the old one.
        const ids = new Set(incoming.map((g) => g.id));
        const list = dedupeGames([...before.filter((g) => !ids.has(g.id)), ...incoming]);
        const added = Math.max(0, list.length - before.length);
        const kept = list.slice(0, MAX_GAMES);
        await env.BUILDS.put(GAMES_KEY, JSON.stringify(kept));
        // One-time move of the old all-games players key into the monthly keys
        const oldPlayers = await readJson(OLD_PLAYERS_KEY, null);
        if (oldPlayers) for (const [id, pl] of Object.entries(oldPlayers)) if (!extras[id]) extras[id] = { pl, old: 1 };
        const byMonth = {};
        for (const [id, x] of Object.entries(extras)) (byMonth[extrasKey(id)] ||= {})[id] = x;
        // Only games still in the list keep their extras (dropped duplicates and games past MAX_GAMES go)
        const keep = new Set(kept.map((g) => g.id));
        for (const [key, fresh] of Object.entries(byMonth)) {
          const all = await readJson(key, {}),
            out = {};
          for (const [id, x] of Object.entries(fresh)) {
            if (!x.old) all[id] = x;
            else if (!all[id]) all[id] = { pl: x.pl }; // a newer copy already there wins
          }
          for (const [id, x] of Object.entries(all)) if (keep.has(id)) out[id] = x;
          await env.BUILDS.put(key, JSON.stringify(out));
        }
        if (oldPlayers) await env.BUILDS.delete(OLD_PLAYERS_KEY);
        if (incoming.length === 1) await env.BUILDS.delete(NOW_KEY); // the game that was "now" is over
        if (incoming.length === 1) ctx.waitUntil(refreshVods(env, true).catch(() => {})); // tonight's VOD for "Watch this game"
        return json({ ok: true, added, games: Math.min(list.length, MAX_GAMES) });
      }
      return json({ error: "method not allowed" }, 405);
    }

    if (url.pathname === "/sitemap.xml") return sitemap(url, env);

    if (url.pathname === "/api/login" && request.method === "POST") {
      const ok = await passwordOk(request, env);
      if (!ok) await new Promise((r) => setTimeout(r, 800)); // slow down guessing
      return json({ ok }, ok ? 200 : 401);
    }

    const hero = url.pathname.match(/^\/builds\/([a-z0-9]{1,30})\/?$/);
    if (hero && request.method === "GET") {
      const page = await heroPage(hero[1], url, env);
      if (page) return page;
    }

    return env.ASSETS.fetch(request);
  },
  // Daily: keep the Twitch login alive and back up the site's data (src/backup.js). Hourly: my VOD list for
  // "Watch this game" (src/vods.js).
  async scheduled(event, env, ctx) {
    ctx.waitUntil(
      (async () => {
        if (event.cron === "17 9 * * *") {
          await makeBackup(env).catch(() => {});
          await keepTwitchAlive(env).catch(() => {});
        }
        await refreshVods(env, false).catch(() => {});
      })(),
    );
  },
};
