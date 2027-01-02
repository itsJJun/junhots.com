// Trading cards (cards.itsjjun.com, the folder cards/): packs bought with Twitch channel points, and who owns which card.
// How a pack gets here: a viewer redeems "Card pack" on Twitch -> the overlay program on Jun's PC (card_packs.py)
// sees it and sends it to POST /api/cards/packs -> the viewer signs in with Twitch on cards.itsjjun.com and opens it. That page's own
// Worker (cards/worker.js) passes its questions on to this one.
// A pack is never sold for money and a card is never worth any (Twitch's channel points rules, Blizzard's fan rules).
//   GET  /api/cards/me      -> the signed-in viewer: cards, waiting packs and what the next pack holds
//                              ({signedIn: false} for everyone else)
//   POST /api/cards/login   -> {token} from Twitch's sign-in page: starts a session (a cookie)
//   POST /api/cards/logout  -> ends it
//   POST /api/cards/keep    -> {pack}: the pack was torn open, its cards are theirs now. Sending it twice is fine
//   POST /api/cards/forget  -> deletes everything kept about the signed-in viewer
//   GET  /api/cards/of?u=   -> everyone: one viewer's collection, by Twitch name
//   POST /api/cards/packs   -> Jun only (password): {packs: [{id, user, login, name}]}, id = Twitch's redemption id,
//                              so the same redemption sent again gives no second pack
// Everything lives in one Durable Object with SQLite (CARDS in wrangler.jsonc, made on deploy, nothing to set up).
// A viewer's cards are counted per card and style (owned), so other card styles and trading can come later. It stays
// small on purpose: at most 30 rows a viewer, and one row a pack (Cloudflare's free limits count rows).
// Opened packs stay, with their five cards and the moment they were opened: it is the only record of when each copy was
// pulled, in which order and from which pack ("first edition" and the like could never be worked out afterwards).
// Nothing on the page shows it.
import { DurableObject } from "cloudflare:workers";
import { roll } from "./cards-set.js";

const CLIENT_ID = "vp2cgz42aa82fo3lf9xyv7kzdm278w"; // the overlay's Twitch app (public, not a secret)
const COOKIE = "cards";
const STAY = 180 * 864e5; // signed in this long after the last visit
const MAX_PACKS = 50; // per send
// What goes into the backups: the columns that name a row (always the first ones), and how many there are
const TABLES = {
  users: { id: ["id"], width: 5 },
  packs: { id: ["id"], width: 5 },
  owned: { id: ["user", "card", "style"], width: 4 },
};

// A fair whole number from 0 to n-1
function random(n) {
  const top = 2 ** 32 - (2 ** 32 % n),
    one = new Uint32Array(1);
  do crypto.getRandomValues(one);
  while (one[0] >= top);
  return one[0] % n;
}

export class Cards extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec(`
      CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, login TEXT, name TEXT, at INTEGER, opened INTEGER) WITHOUT ROWID;
      CREATE INDEX IF NOT EXISTS users_login ON users (login);
      CREATE TABLE IF NOT EXISTS packs (id TEXT PRIMARY KEY, user TEXT, at INTEGER, cards TEXT, opened INTEGER) WITHOUT ROWID;
      CREATE INDEX IF NOT EXISTS packs_user ON packs (user, opened, at);
      CREATE TABLE IF NOT EXISTS owned (user TEXT, card TEXT, style TEXT, n INTEGER, PRIMARY KEY (user, card, style)) WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS sessions (hash TEXT PRIMARY KEY, user TEXT, at INTEGER);`);
  }

  one(query, ...values) {
    return this.sql.exec(query, ...values).toArray()[0];
  }

  // A viewer as Twitch names them now. A redemption brings the name as they write it ("Undead"); signing in only
  // brings the login ("undead"), which then stands in until a redemption comes. Logins can change hands: an older
  // owner of this one loses it here.
  person({ id, login, name }) {
    this.sql.exec(`UPDATE users SET login = '' WHERE login = ? AND id <> ?`, login, id);
    const old = this.one(`SELECT login, name FROM users WHERE id = ?`, id);
    const now = name || (old?.login === login ? old.name : login);
    if (old) this.sql.exec(`UPDATE users SET login = ?, name = ? WHERE id = ?`, login, now, id);
    else this.sql.exec(`INSERT INTO users VALUES (?, ?, ?, ?, 0)`, id, login, now, Date.now());
  }

  // New packs. Returns the ids that are safe here now, new or already known, so the sender can tick them off.
  grant(packs) {
    return this.ctx.storage.transactionSync(() =>
      packs.map(({ pack, who }) => {
        this.person(who);
        this.sql.exec(`INSERT OR IGNORE INTO packs VALUES (?, ?, ?, NULL, NULL)`, pack, who.id, Date.now());
        return pack;
      }),
    );
  }

  owned(user) {
    const cards = {};
    for (const r of this.sql.exec(`SELECT card, SUM(n) AS n FROM owned WHERE user = ? GROUP BY card`, user))
      cards[r.card] = r.n;
    return cards;
  }

  // Everything the page needs. The next pack gets its cards here, once: closing it untorn and coming back shows
  // the same five.
  me(user) {
    const who = this.one(`SELECT login, name, opened FROM users WHERE id = ?`, user);
    if (!who) return null;
    const cards = this.owned(user);
    const waiting = this.one(`SELECT COUNT(*) AS n FROM packs WHERE user = ? AND opened IS NULL`, user).n;
    let next = null;
    if (waiting) {
      next = this.one(
        `SELECT id, cards FROM packs WHERE user = ? AND opened IS NULL ORDER BY cards IS NULL, at, id LIMIT 1`,
        user,
      );
      if (!next.cards) {
        next.cards = JSON.stringify(roll(new Set(Object.keys(cards)), random));
        this.sql.exec(`UPDATE packs SET cards = ? WHERE id = ?`, next.cards, next.id);
      }
      next = { id: next.id, cards: JSON.parse(next.cards) };
    }
    return { signedIn: true, ...who, cards, waiting, next };
  }

  keep(user, pack) {
    return this.ctx.storage.transactionSync(() => {
      const p = this.one(`SELECT cards, opened FROM packs WHERE id = ? AND user = ?`, pack, user);
      if (!p?.cards) return null;
      if (!p.opened) {
        for (const card of JSON.parse(p.cards))
          this.sql.exec(
            `INSERT INTO owned VALUES (?, ?, '', 1) ON CONFLICT (user, card, style) DO UPDATE SET n = n + 1`,
            user,
            card,
          );
        this.sql.exec(`UPDATE packs SET opened = ? WHERE id = ?`, Date.now(), pack);
        this.sql.exec(`UPDATE users SET opened = opened + 1 WHERE id = ?`, user);
      }
      return this.me(user);
    });
  }

  view(login) {
    const who = this.one(`SELECT id, login, name FROM users WHERE login = ?`, login);
    return who ? { login: who.login, name: who.name, cards: this.owned(who.id) } : null;
  }

  signIn(person, hash) {
    this.person(person);
    this.sql.exec(`INSERT INTO sessions VALUES (?, ?, ?)`, hash, person.id, Date.now());
    this.sql.exec(`DELETE FROM sessions WHERE at < ?`, Date.now() - STAY);
  }
  session(hash) {
    const s = this.one(`SELECT user, at FROM sessions WHERE hash = ? AND at > ?`, hash, Date.now() - STAY);
    if (s && Date.now() - s.at > 864e5) this.sql.exec(`UPDATE sessions SET at = ? WHERE hash = ?`, Date.now(), hash);
    return s?.user || "";
  }
  signOut(hash) {
    this.sql.exec(`DELETE FROM sessions WHERE hash = ?`, hash);
  }
  forget(user) {
    this.ctx.storage.transactionSync(() => {
      for (const table of ["owned", "packs", "sessions"]) this.sql.exec(`DELETE FROM ${table} WHERE user = ?`, user);
      this.sql.exec(`DELETE FROM users WHERE id = ?`, user);
    });
  }

  // ---- backups (src/backup.js) ----
  // They are written and read in here, not in the Worker: a nightly run there gets a few milliseconds on Cloudflare's
  // free plan, which the packs alone would use up one day. Packed (gzip), so many thousands of packs fit in KV.
  // Sessions stay out: nobody can sign in with a backup.
  dump() {
    const all = (table) => [...this.sql.exec(`SELECT * FROM ${table}`).raw()];
    return JSON.stringify({ v: 1, ...Object.fromEntries(Object.keys(TABLES).map((t) => [t, all(t)])) });
  }
  // Saves them under a KV key and says how many cards that are
  async save(key) {
    const text = this.dump(),
      packed = new Response(new Blob([text]).stream().pipeThrough(new CompressionStream("gzip")));
    await this.env.BUILDS.put(key, await packed.arrayBuffer());
    return { cards: this.one(`SELECT COALESCE(SUM(n), 0) AS n FROM owned`).n, size: text.length };
  }
  async saved(key) {
    const packed = await this.env.BUILDS.get(key, "stream");
    return packed && new Response(packed.pipeThrough(new DecompressionStream("gzip"))).text();
  }
  // Puts a saved state back. Only the rows that differ are written: Cloudflare's free plan counts those per day
  async load(key) {
    const text = await this.saved(key),
      data = text && JSON.parse(text);
    if (data?.v !== 1) return null;
    let rows = 0;
    this.ctx.storage.transactionSync(() => {
      for (const [table, { id, width }] of Object.entries(TABLES)) {
        const name = (row) => JSON.stringify(row.slice(0, id.length)),
          now = new Map(
            [...this.sql.exec(`SELECT * FROM ${table}`).raw()].map((row) => [name(row), JSON.stringify(row)]),
          );
        for (const row of data[table]) {
          const was = now.get(name(row));
          now.delete(name(row));
          if (was === JSON.stringify(row)) continue;
          this.sql.exec(`INSERT OR REPLACE INTO ${table} VALUES (${Array(width).fill("?").join()})`, ...row);
          rows++;
        }
        for (const gone of now.keys()) {
          this.sql.exec(`DELETE FROM ${table} WHERE ${id.map((c) => `${c} = ?`).join(" AND ")}`, ...JSON.parse(gone));
          rows++;
        }
      }
    });
    return rows;
  }
}

export const cardsStore = (env) => env.CARDS.get(env.CARDS.idFromName("all"));

const json = (data, status = 200, headers = {}) =>
  Response.json(data, { status, headers: { "cache-control": "no-store", ...headers } });

async function sha(text) {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
// (an object in place of a text counts as none)
const words = (x) => (typeof x === "string" || typeof x === "number" ? String(x) : "");

const cookie = (value, seconds) =>
  `${COOKIE}=${value}; Path=/api/cards; Max-Age=${seconds}; HttpOnly; Secure; SameSite=Lax`;
const given = (request) =>
  (request.headers.get("cookie") || "").match(new RegExp(`(?:^|; )${COOKIE}=([a-f0-9]{64})(?:;|$)`))?.[1] || "";

const LOGIN = /^[a-z0-9_]{1,25}$/;
// A viewer as the site keeps them, or null when something is off
function person(id, login, name) {
  id = words(id);
  login = words(login).toLowerCase();
  name = words(name)
    .replace(/[\p{C}\p{Z}]+/gu, " ")
    .trim()
    .slice(0, 30);
  return /^\d{1,20}$/.test(id) && LOGIN.test(login) ? { id, login, name } : null;
}

export async function cards(request, env, passwordOk) {
  if (!env.CARDS) return json({ error: "cards not set up" }, 503);
  const url = new URL(request.url),
    path = url.pathname.slice("/api/cards/".length),
    store = cardsStore(env);

  if (request.method === "GET") {
    if (path === "me") {
      const key = given(request);
      if (!key) return json({ signedIn: false });
      const hash = await sha(key),
        user = await store.session(hash);
      const me = user ? await store.me(user) : null;
      return me ? json(me) : json({ signedIn: false }, 200, { "set-cookie": cookie("", 0) });
    }
    if (path === "of") {
      const login = (url.searchParams.get("u") || "").toLowerCase().replace(/^@/, "");
      const found = LOGIN.test(login) ? await store.view(login) : null;
      return found ? json(found) : json({ error: "no cards under that name" }, 404);
    }
    return json({ error: "not found" }, 404);
  }
  if (request.method !== "POST") return json({ error: "method not allowed" }, 405);

  const text = await request.text();
  if (text.length > 50_000) return json({ error: "too big" }, 413);
  let body;
  try {
    body = JSON.parse(text || "{}");
  } catch {
    return json({ error: "bad json" }, 400);
  }

  if (path === "packs") {
    if (!(await passwordOk(request, env))) return json({ error: "wrong password" }, 401);
    const list = Array.isArray(body?.packs) ? body.packs : [];
    if (!list.length || list.length > MAX_PACKS) return json({ error: `1 to ${MAX_PACKS} packs at once` }, 400);
    const good = [],
      bad = [];
    for (const p of list) {
      const who = person(p?.user, p?.login, p?.name),
        id = words(p?.id);
      if (who && /^[\w-]{8,64}$/.test(id)) good.push({ pack: id, who });
      else bad.push(id.slice(0, 64));
    }
    return json({ ok: true, done: good.length ? await store.grant(good) : [], bad });
  }

  // From here on only the page itself may ask, not another site in the visitor's name
  let from = "";
  try {
    from = new URL(request.headers.get("origin") || "").host;
  } catch {}
  if (from !== url.host) return json({ error: "not from here" }, 403);

  if (path === "login") {
    const ip = request.headers.get("cf-connecting-ip") || "x";
    if (env.CARDS_LIMIT && !(await env.CARDS_LIMIT.limit({ key: ip })).success)
      return json({ error: "Too many tries. Wait a minute." }, 429);
    const token = words(body?.token);
    if (!/^[a-z0-9]{20,60}$/i.test(token)) return json({ error: "Twitch sent no sign-in." }, 400);
    const twitch = env.TWITCH_ID_URL || "https://id.twitch.tv"; // (only tests set it)
    const v = await fetch(twitch + "/oauth2/validate", { headers: { authorization: "OAuth " + token } })
      .then(async (r) => (r.ok ? r.json() : r.status === 401 ? {} : null))
      .catch(() => null);
    if (!v) return json({ error: "Twitch isn't answering. Try again in a moment." }, 502);
    // A token made for another app would let that app sign in as its visitors
    const who = v.client_id === CLIENT_ID && person(v.user_id, v.login, "");
    if (!who) return json({ error: "Twitch didn't accept the sign-in. Try again." }, 401);
    const key = [...crypto.getRandomValues(new Uint8Array(32))].map((b) => b.toString(16).padStart(2, "0")).join("");
    await store.signIn(who, await sha(key));
    return json(await store.me(who.id), 200, { "set-cookie": cookie(key, STAY / 1000) });
  }

  const key = given(request),
    hash = key && (await sha(key)),
    user = hash ? await store.session(hash) : "";
  if (path === "logout") {
    if (hash) await store.signOut(hash);
    return json({ signedIn: false }, 200, { "set-cookie": cookie("", 0) });
  }
  if (!user) return json({ error: "signed out", signedIn: false }, 401);
  if (path === "keep") {
    const me = await store.keep(user, words(body?.pack));
    return me ? json(me) : json({ error: "no such pack" }, 404);
  }
  if (path === "forget") {
    await store.forget(user);
    return json({ signedIn: false }, 200, { "set-cookie": cookie("", 0) });
  }
  return json({ error: "not found" }, 404);
}
