// Backups of the site's own data, so one bad save can't lose builds, the tier list or my games for good.
// Every save to KV overwrites the last one, so the daily cron (worker.js scheduled) copies everything into
// KV key backup:<YYYY-MM-DD> and keeps the newest KEEP. The trading cards save themselves next to it, under
// cards-backup:<the same id> (src/cards.js), so that trouble with them never stops the rest from being saved. Jun's /backups/ page lists them, downloads one as a
// file and restores parts of one (the current data is backed up first, so a restore can be undone).
//   GET  /api/backup            -> Jun only: the backups, newest first, with what's in each
//   GET  /api/backup?id=<id>    -> Jun only: one backup as a .json download (id "now" = the data as it is now)
//   POST /api/backup {action: "backup"}                 -> Jun only: make one now
//   POST /api/backup {action: "restore", id, parts: []} -> Jun only: put those parts of a backup back
// Not backed up: the Twitch login (secret, and Connect Twitch gets a new one), the visitor stats (their own
// database), and the caches (patch notes, VOD list), which rebuild themselves.

import { cardsStore } from "./cards.js";

const PARTS = {
  builds: "builds",
  tierlist: "tierlist",
  games: "games",
  community: "community",
  patchtakes: "patchtakes",
  schedule_off: "schedule_off",
  schedule_tz: "schedule_tz",
};
const PREFIX = "backup:";
const CARDS = "cards-backup:";
const KEEP = 20; // about 2 weeks of daily backups plus a few made by hand or before a restore

const json = (data, status = 200, headers = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store", ...headers },
  });

async function feedbackItems(env) {
  const keys = [];
  let cursor;
  do {
    const page = await env.BUILDS.list({ prefix: "fb:", cursor });
    keys.push(...page.keys);
    cursor = page.list_complete ? null : page.cursor;
  } while (cursor);
  return (await Promise.all(keys.map((k) => env.BUILDS.get(k.name, "json")))).filter(Boolean);
}

// What's in a backup, in a few numbers (shown on the /backups/ page; fits KV's 1 KB metadata)
function summary(snap, size, cards) {
  const read = (name) => {
    try {
      return JSON.parse(snap.parts[name] || "null");
    } catch {
      return null;
    }
  };
  const builds = read("builds") || {},
    tl = read("tierlist"),
    games = read("games");
  return {
    at: snap.at,
    heroes: Object.keys(builds).length,
    builds: Object.values(builds).reduce((a, list) => a + (Array.isArray(list) ? list.length : 0), 0),
    ranked: tl?.overall ? Object.values(tl.overall).filter(Boolean).length : 0,
    games: Array.isArray(games) ? games.length : 0,
    feedback: snap.feedback.length,
    cards: cards ? cards.cards : -1, // (-1: they couldn't be saved)
    size: size + (cards?.size || 0),
  };
}

export async function snapshot(env) {
  const parts = {};
  for (const [name, key] of Object.entries(PARTS)) {
    const value = await env.BUILDS.get(key);
    if (value != null) parts[name] = value;
  }
  return { v: 1, at: Date.now(), parts, feedback: await feedbackItems(env) };
}

async function list(env) {
  const keys = [];
  let cursor;
  do {
    const page = await env.BUILDS.list({ prefix: PREFIX, cursor });
    keys.push(...page.keys);
    cursor = page.list_complete ? null : page.cursor;
  } while (cursor);
  return keys.map((k) => ({ id: k.name.slice(PREFIX.length), ...(k.metadata || {}) })).sort((a, b) => b.at - a.at);
}

// Saves a backup under backup:<id> and drops the oldest past KEEP. A daily one replaces an earlier one of the same day.
// `hold`: one that stays all the same, because it is about to be put back.
export async function makeBackup(env, label = "", hold = "") {
  const snap = await snapshot(env),
    at = new Date(snap.at).toISOString(); // 2027-01-02T09:17:00.000Z
  // (to the second: two in the same minute are two backups)
  const id = at.slice(0, 10) + (label ? `-${at.slice(11, 19).replaceAll(":", "")}-${label}` : "");
  const cards = env.CARDS
    ? await cardsStore(env)
        .save(CARDS + id)
        .catch(() => null)
    : null;
  const text = JSON.stringify(snap),
    info = summary(snap, text.length, cards);
  await env.BUILDS.put(PREFIX + id, text, { metadata: { ...info, label } });
  const old = (await list(env)).slice(KEEP).filter((b) => b.id !== hold);
  await Promise.all(old.flatMap((b) => [PREFIX, CARDS].map((p) => env.BUILDS.delete(p + b.id))));
  return { id, ...info, label };
}

export async function backup(request, env, passwordOk) {
  if (!env.BUILDS) return json({ error: "storage not set up" }, 503);
  if (!(await passwordOk(request, env))) return json({ error: "wrong password" }, 401);
  const url = new URL(request.url);

  if (request.method === "GET") {
    const id = url.searchParams.get("id");
    if (!id) return json({ backups: await list(env), keep: KEEP });
    const now = id === "now",
      text = now ? JSON.stringify(await snapshot(env)) : await env.BUILDS.get(PREFIX + id);
    if (!text) return json({ error: "no such backup" }, 404);
    // One file, the cards in it; without them when they can't be read
    const cards = env.CARDS
      ? await (now ? cardsStore(env).dump() : cardsStore(env).saved(CARDS + id)).catch(() => null)
      : null;
    const name = `junhots-backup-${now ? new Date().toISOString().slice(0, 16).replace(":", "") : id}${cards ? "" : "-without-cards"}.json`;
    return new Response(cards ? `${text.slice(0, -1)},"cards":${cards}}` : text, {
      headers: {
        "content-type": "application/json",
        "cache-control": "no-store",
        "content-disposition": `attachment; filename="${name}"`,
      },
    });
  }

  if (request.method === "POST") {
    let body;
    try {
      body = await request.json();
    } catch {
      return json({ error: "bad request" }, 400);
    }
    if (body.action === "backup") return json({ made: await makeBackup(env, "by-hand") });
    if (body.action === "restore") {
      const id = String(body.id || ""),
        snap = await env.BUILDS.get(PREFIX + id, "json");
      if (!snap) return json({ error: "no such backup" }, 404);
      const parts = (Array.isArray(body.parts) ? body.parts : []).filter(
        (p) => p in PARTS || p === "feedback" || (p === "cards" && env.CARDS),
      );
      if (!parts.length) return json({ error: "pick what to restore" }, 400);
      // The data as it is now, so this restore can be undone from the list
      const before = await makeBackup(env, "before-restore", id);
      if (parts.includes("cards") && before.cards < 0)
        return json({ error: "The cards can't be read right now, so nothing was put back. Try again later." }, 503);
      // The cards go first: if this backup has none or they can't be put back, nothing else has changed yet
      let rows = 0;
      if (parts.includes("cards")) {
        rows = await cardsStore(env)
          .load(CARDS + id)
          .catch(() => null);
        if (rows === null)
          return json({ error: "The cards in this backup can't be read, so nothing was put back." }, 503);
      }
      for (const p of parts) {
        if (p === "feedback") {
          for (const item of snap.feedback || [])
            if (item?.id)
              await env.BUILDS.put("fb:" + item.id, JSON.stringify(item), { metadata: { done: !!item.done } });
        } else if (p === "cards") continue;
        else if (snap.parts?.[p] != null) await env.BUILDS.put(PARTS[p], snap.parts[p]);
        else await env.BUILDS.delete(PARTS[p]);
      }
      return json({ restored: parts, before: before.id, rows });
    }
    return json({ error: "unknown action" }, 400);
  }
  return json({ error: "method not allowed" }, 405);
}
