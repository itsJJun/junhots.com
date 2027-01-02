// Checks cards.itsjjun.com (cards/) and its server (src/cards.js) from a Twitch redemption to an opened pack, with a
// pretend Twitch.
//   npm i --prefix /tmp/wr wrangler && WRANGLER=/tmp/wr/node_modules/.bin/wrangler node tools/check_cards.mjs
// Starts both real Workers on this computer with empty storage; nothing goes to the live sites. Takes about a minute.
// --serve keeps them running afterwards (http://127.0.0.1:8787), to try the page by hand.
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { existsSync, mkdtempSync, readFileSync, readdirSync, statSync } from "node:fs";
import { createRequire, register } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { isDeepStrictEqual } from "node:util";
import { SET, ODDS, roll } from "../src/cards-set.js";
import { CARDS } from "../cards/public/set.js";

const fails = [];
const check = (ok, what) => {
  console.log(`${ok ? "ok  " : "FAIL"}  ${what}`);
  if (!ok) fails.push(what);
};
const PORT = 8787,
  SITE = `http://127.0.0.1:${PORT}`, // stands for cards.itsjjun.com
  MAIN = `http://127.0.0.1:${PORT + 1}`, // stands for junhots.com
  PASSWORD = "test-password";

// ---- clips from the stream ----
{
  const at = new URL("../cards/public/clips/", import.meta.url),
    have = readdirSync(at).sort(),
    want = CARDS.filter((c) => c.clip).map((c) => `${c.id}.mp4`);
  check(have.join() === want.sort().join(), "every card with a clip has its file, and no file is left over");
  check(
    have.every((f) => statSync(new URL(f, at)).size < 2e6),
    "no clip is over 2 MB",
  );
}

// ---- what is in a pack ----
{
  const rnd = (n) => Math.floor(Math.random() * n);
  const seen = { common: 0, rare: 0, epic: 0, legendary: 0 },
    N = 20000;
  let twice = 0,
    weak = 0;
  for (let i = 0; i < N; i++) {
    const p = roll(new Set(), rnd);
    if (p.length !== 5 || new Set(p).size !== 5 || p.some((c) => !SET[c])) twice++;
    if (SET[p[4]] === "common") weak++;
    seen[SET[p[4]]]++;
  }
  check(!twice && !weak, "every pack has five different cards, the last one Rare or better");
  const near = (n, p) => Math.abs(n / N - p) < 0.012;
  check(
    near(seen.legendary, ODDS.lastLegendary) && near(seen.epic, ODDS.lastEpic),
    "the chances are the ones the page says",
  );
  const most = new Set(Object.keys(SET).filter((c) => c !== "tableflip"));
  let other = 0;
  for (let i = 0; i < 5000; i++) {
    const last = roll(most, rnd)[4];
    if (SET[last] === "legendary" && last !== "tableflip") other++;
  }
  check(!other, "a Legendary is one the viewer doesn't have yet");
  let packs = 0;
  for (let i = 0; i < 400; i++) {
    const have = new Set();
    while (have.size < 30) (roll(have, rnd).forEach((c) => have.add(c)), packs++);
  }
  console.log(`      a full set takes about ${Math.round(packs / 400)} packs`);
}
{
  // The chances as written on the page
  const page = readFileSync(new URL("../cards/public/index.html", import.meta.url), "utf8"),
    says = (n) => page.includes(`data-odds>${Math.round(n * 1000) / 10}%<`);
  check(
    [
      ODDS.fourthRare,
      1 - ODDS.fourthRare,
      ODDS.lastLegendary,
      ODDS.lastEpic,
      1 - ODDS.lastLegendary - ODDS.lastEpic,
    ].every(says),
    "the page says the real chances",
  );
  const n = Object.values(SET).reduce((a, t) => ({ ...a, [t]: (a[t] || 0) + 1 }), {});
  check(
    JSON.stringify(n) === '{"common":14,"rare":7,"epic":5,"legendary":4}',
    "30 cards: 14 Common, 7 Rare, 5 Epic, 4 Legendary",
  );
  const gone = Object.keys(SET).filter(
    (c) => !["", "-no"].every((x) => existsSync(new URL(`../cards/public/img/${c}${x}.webp`, import.meta.url))),
  );
  check(!gone.length, `every card has its picture and its outline ${gone}`);
}

// ---- a pretend Twitch: token "undead000..." is Undead's ----
const PEOPLE = { undead: ["101", "undead"], gary: ["102", "225gary"], other: ["103", "someone"] };
let twitchUp = true;
const twitch = createServer((q, r) => {
  if (!twitchUp) return r.writeHead(503).end();
  const who = PEOPLE[(q.headers.authorization || "").match(/^OAuth ([a-z]+)0+$/)?.[1]];
  if (!who) return r.writeHead(401).end("{}");
  const client_id = who[1] === "someone" ? "anotherapp" : "vp2cgz42aa82fo3lf9xyv7kzdm278w";
  r.writeHead(200, { "content-type": "application/json" }).end(
    JSON.stringify({ client_id, user_id: who[0], login: who[1] }),
  );
}).listen(0);
await new Promise((ok) => twitch.once("listening", ok));

const store = mkdtempSync(join(tmpdir(), "cards-"));
// The page's own Worker and the junhots Worker behind it, each at its own address like on the real sites
let out = "";
const run = (...args) => {
  const dev = spawn(process.env.WRANGLER || "wrangler", ["dev", "--local", ...args], {
    stdio: ["ignore", "pipe", "pipe"],
    detached: true,
    env: {
      ...process.env,
      CI: "1",
      WRANGLER_SEND_METRICS: "false",
      WRANGLER_REGISTRY_PATH: store + "-registry",
      NO_PROXY: "127.0.0.1,localhost",
    },
  });
  dev.stdout.on("data", (d) => (out += d));
  dev.stderr.on("data", (d) => (out += d));
  return dev;
};
const running = [];
const stop = () => {
  for (const dev of running)
    try {
      process.kill(-dev.pid);
    } catch {}
  twitch.close();
};
process.on("exit", stop);
for (const s of ["SIGINT", "SIGTERM"]) process.on(s, () => process.exit(1));
const start = async (address, ...args) => {
  running.push(run("--port", new URL(address).port, ...args));
  for (let i = 0; !(await fetch(address + "/api/cards/me").catch(() => ({}))).ok; i++) {
    if (i === 119) (console.log(out), process.exit(1));
    await new Promise((ok) => setTimeout(ok, 500));
  }
};
// prettier-ignore
await start(MAIN, "--persist-to", store, "--var", `ADMIN_PASSWORD:${PASSWORD}`, "--var", `TWITCH_ID_URL:http://127.0.0.1:${twitch.address().port}`);
await start(SITE, "-c", "cards/wrangler.jsonc", "--persist-to", store + "-page");

const ask = async (path, { body, cookie, password, origin = SITE, raw } = {}) => {
  // (packs come from the overlay program, which only knows junhots.com)
  const r = await fetch((path === "packs" ? MAIN : SITE) + "/api/cards/" + path, {
    method: body || raw !== undefined ? "POST" : "GET",
    headers: {
      ...(cookie && { cookie }),
      ...(origin && { origin }),
      ...(password && { authorization: "Bearer " + password }),
    },
    body: raw ?? (body && JSON.stringify(body)),
  });
  return {
    status: r.status,
    set: (r.headers.get("set-cookie") || "").split(";")[0],
    all: r.headers.get("set-cookie") || "",
    ...(await r.json().catch(() => ({}))),
  };
};
const token = (who) => who + "0".repeat(30 - who.length);
const redeem = (...ids) =>
  ask("packs", {
    password: PASSWORD,
    origin: "",
    body: { packs: ids.map((id) => ({ id, user: "101", login: "undead", name: "Undead" })) },
  });

// ---- two addresses ----
const get = (address) =>
  fetch(address, { redirect: "manual" }).then((r) => `${r.status} ${r.headers.get("location") || ""}`.trim());
for (const path of ["/", "/privacy/", "/img/link-preview.jpg"])
  check((await get(SITE + path)) === "200", `cards.itsjjun.com has ${path}`);
for (const path of ["/tierlist/", "/builds/jaina", "/sitemap.xml", "/api/tierlist", "/api/backup", "/api/stats"])
  check((await get(SITE + path)) === "404", `cards.itsjjun.com has no ${path}`);
check(
  (await get(MAIN + "/cards/?u=undead")) === "302 https://cards.itsjjun.com/?u=undead" &&
    (await get(MAIN + "/cards")) === "302 https://cards.itsjjun.com/" &&
    (await get(MAIN + "/privacy/cards/")) === "302 https://cards.itsjjun.com/privacy/",
  "junhots.com/cards/ goes on to the new address, a viewer's name included",
);
check(
  (await fetch(SITE + "/api/hit", {
    method: "POST",
    headers: { origin: SITE, "user-agent": "Mozilla/5.0" },
    body: '{"k":"view","p":"cards"}',
  }).then((r) => r.status)) === 204 &&
    /"cards"/.test(
      await fetch(MAIN + "/api/stats", { headers: { authorization: "Bearer " + PASSWORD } }).then((r) => r.text()),
    ),
  "its visits are counted on the stats page",
);

// ---- packs arrive ----
check((await ask("packs", { body: { packs: [] } })).status === 401, "packs need the password");
check((await ask("packs", { password: PASSWORD, raw: "{oops" })).status === 400, "broken data is refused");
let r = await redeem("redeem-0001", "redeem-0002");
check(r.ok && r.done.length === 2, "two redemptions give two packs");
r = await redeem("redeem-0001");
check(r.ok && r.done[0] === "redeem-0001", "the same redemption again is fine");
r = await ask("packs", {
  password: PASSWORD,
  origin: "",
  body: {
    packs: [
      { id: "redeem-bad1", user: "x", login: "a b", name: "" },
      { id: { toString: 1 }, user: { toString: 1 }, login: [], name: 5 },
      { id: "redeem-0003", user: "102", login: "225Gary", name: "225Gary" },
    ],
  },
});
check(r.done.join() === "redeem-0003" && r.bad.join() === "redeem-bad1,", "one bad redemption doesn't stop the others");

// ---- signing in ----
check((await ask("me")).signedIn === false, "a visitor is signed out");
check((await ask("login", { body: { token: token("nobody") } })).status === 401, "a made-up sign-in is refused");
check(
  (await ask("login", { body: { token: token("other") } })).status === 401,
  "a sign-in meant for another app is refused",
);
check(
  (await ask("login", { body: { token: token("undead") }, origin: "https://evil.example" })).status === 403,
  "another site can't sign a visitor in",
);
twitchUp = false;
check((await ask("login", { body: { token: token("undead") } })).status === 502, "Twitch down: says so");
twitchUp = true;
r = await ask("login", { body: { token: token("undead") } });
const undead = r.set;
check(r.name === "Undead" && r.waiting === 2 && r.next?.cards.length === 5, "Undead signs in and sees two packs");
check(
  /HttpOnly/.test(r.all) && /Secure/.test(r.all) && /SameSite=Lax/.test(r.all),
  "the cookie is closed to scripts and other sites",
);
check((await ask("me", { cookie: "cards=" + "a".repeat(64) })).signedIn === false, "a guessed cookie gets nothing");

// ---- opening ----
const first = r.next;
r = await ask("me", { cookie: undead });
check(
  JSON.stringify(r.next) === JSON.stringify(first) && !Object.keys(r.cards).length,
  "an untorn pack keeps its five cards, and they aren't owned yet",
);
r = await ask("login", { body: { token: token("gary") } });
const gary = r.set;
check(
  (await ask("keep", { cookie: gary, body: { pack: first.id } })).status === 404,
  "nobody can open someone else's pack",
);
const thrice = await Promise.all([1, 2, 3].map(() => ask("keep", { cookie: undead, body: { pack: first.id } })));
check(
  thrice.every((b) => b.waiting === 1 && Object.values(b.cards).reduce((a, n) => a + n, 0) === 5),
  "opening the same pack three times at once gives its cards once",
);
r = thrice[0];
check(r.next.id !== first.id, "the next pack is ready");
check(
  (await ask("keep", { cookie: undead, body: { pack: "redeem-9999" } })).status === 404,
  "a pack that isn't there can't be opened",
);
r = await ask("keep", { cookie: undead, body: { pack: r.next.id } });
check(r.waiting === 0 && r.next === null && r.opened === 2, "both opened, none left");
await redeem("redeem-0001");
check((await ask("me", { cookie: undead })).waiting === 0, "an opened redemption sent again gives no new pack");

// ---- looking at others ----
r = await ask("of?u=@UNDEAD");
check(
  r.name === "Undead" && Object.keys(r.cards).length > 4 && !("waiting" in r),
  "anyone can see a collection by name",
);
check(
  (await ask("of?u=nobody_here")).status === 404 && (await ask("of?u=<script>")).status === 404,
  "an unknown name says so",
);
await ask("packs", {
  password: PASSWORD,
  origin: "",
  body: { packs: [{ id: "redeem-0009", user: "999", login: "undead", name: "NewUndead" }] },
});
check((await ask("of?u=undead")).name === "NewUndead", "a Twitch name that changed hands shows its new owner");
check((await ask("me", { cookie: undead })).opened === 2, "the old owner still has the cards");

// ---- backup ----
const admin = (path, body) =>
  fetch(MAIN + path, {
    method: body ? "POST" : "GET",
    headers: { authorization: "Bearer " + PASSWORD },
    body: body && JSON.stringify(body),
  }).then((x) => x.json());
// When each copy was pulled, in which order and from which pack can't be worked out later, so every opened pack stays
// with its cards: once by itself, then again after a backup was put back
const history = async () => {
  const { cards } = await fetch(MAIN + "/api/backup?id=now", { headers: { authorization: "Bearer " + PASSWORD } }).then(
    (x) => x.json(),
  );
  const opened = cards.packs
    .filter((p) => p[4])
    .sort((a, b) => a[4] - b[4])
    .map(([id, user, , five, at]) => ({ id, user, five: JSON.parse(five), at }));
  const counts = {};
  for (const p of opened) for (const c of p.five) counts[`${p.user} ${c}`] = (counts[`${p.user} ${c}`] || 0) + 1;
  const owned = Object.fromEntries(cards.owned.map(([user, card, , n]) => [`${user} ${card}`, n]));
  return { opened, fits: isDeepStrictEqual(counts, owned) };
};
const was = await history();
check(
  was.opened.length === 2 &&
    was.opened[0].id === first.id &&
    isDeepStrictEqual(was.opened[0].five, first.cards) &&
    was.opened.every((p) => p.at > Date.now() - 600_000),
  "every opened pack is remembered: its five cards, when and in which order",
);
check(was.fits, "the remembered packs add up to exactly the cards people own");
check(
  !/redeem-|"(packs|opened|at)"/.test(JSON.stringify(await ask("of?u=undead"))),
  "nobody else is told when someone's packs were opened",
);
const made = await admin("/api/backup", { action: "backup" });
check(made.made.cards === 10, "the daily backup has the cards");
await new Promise((ok) => setTimeout(ok, 1100));
const second = await admin("/api/backup", { action: "backup" });
check(second.made.id !== made.made.id, "two backups in the same minute are two backups");
const file = await admin("/api/backup?id=" + made.made.id);
check(
  file.cards?.v === 1 && file.cards.packs.length === 4 && Array.isArray(file.feedback),
  "a downloaded backup is one file with the cards in it",
);

// ---- leaving ----
r = await ask("forget", { cookie: gary, body: {} });
check(
  r.signedIn === false &&
    (await ask("of?u=225gary")).status === 404 &&
    (await ask("me", { cookie: gary })).signedIn === false,
  "a viewer can delete everything kept about them",
);
r = await ask("forget", { cookie: undead, body: {} });
const left = JSON.stringify((await admin("/api/backup?id=now")).cards);
check(
  r.signedIn === false && !/"101"|redeem-000[12]/.test(left),
  "nothing is left then: no name, no cards, no opened packs",
);
await redeem("redeem-0001");
r = await ask("login", { body: { token: token("undead") } });
check(
  r.waiting === 1 && r.opened === 0 && !Object.keys(r.cards).length,
  "a pack that comes after that starts them again from zero",
);
const restore = () => admin("/api/backup", { action: "restore", id: made.made.id, parts: ["cards"] });
const wrote = (await restore()).rows;
check((await ask("of?u=225gary")).status === 200, "a backup brings the cards back");
check(isDeepStrictEqual(await history(), was), "and when each of them was pulled");
// (Cloudflare's free plan counts written rows per day)
check(wrote > 5 && (await restore()).rows === 0, "putting a backup back only writes what is different");
check(
  (await admin("/api/backup", { action: "restore", id: "2020-01-01", parts: ["cards"] })).error === "no such backup",
  "a backup that isn't there changes nothing",
);
{
  // The cards can't be saved: the rest still is, and the backup says what is missing
  register(
    "data:text/javascript," +
      encodeURIComponent(
        `export const resolve = (s, c, n) => s.startsWith("cloudflare:") ? { url: "data:text/javascript,export class DurableObject {}", shortCircuit: true } : n(s, c);`,
      ),
  );
  const { backup, makeBackup } = await import("../src/backup.js"),
    kv = new Map([["builds", '{"jaina":[1,2]}']]);
  const env = {
    BUILDS: {
      get: async (k, as) => (as === "json" ? JSON.parse(kv.get(k) ?? "null") : (kv.get(k) ?? null)),
      put: async (k, v) => kv.set(k, v),
      delete: async (k) => kv.delete(k),
      list: async ({ prefix }) => ({
        keys: [...kv.keys()]
          .filter((k) => k.startsWith(prefix))
          .map((name) => ({ name, metadata: { at: JSON.parse(kv.get(name)).at } })),
        list_complete: true,
      }),
    },
    CARDS: { idFromName: () => 1, get: () => ({ save: () => Promise.reject(new Error("down")) }) },
  };
  const made = await makeBackup(env);
  check(
    made.cards === -1 && made.builds === 2 && /jaina/.test(kv.get("backup:" + made.id)),
    "trouble with the cards never stops the rest from being backed up",
  );
  // 2027-01: with the list full, the copy made before a restore pushed out the very backup that was to be put back
  for (let i = 0; i < 20; i++)
    kv.set(`backup:old-${i}`, JSON.stringify({ at: 1000 + i, parts: { builds: `"old ${i}"` } }));
  const oldest = new Request("https://junhots.com/api/backup", {
    method: "POST",
    body: '{"action":"restore","id":"old-0","parts":["builds"]}',
  });
  await backup(oldest, env, async () => true);
  check(kv.has("backup:old-0") && kv.get("builds") === '"old 0"', "the oldest backup survives being put back");
}
const again = (await ask("login", { body: { token: token("undead") } })).set;
check((await ask("me", { cookie: again })).opened === 2, "signing in again shows them");
await ask("logout", { cookie: again, body: {} });
check((await ask("me", { cookie: again })).signedIn === false, "signing out ends the session");

// ---- the page on a phone (needs Playwright) ----
// 2027-01: an open card made the page 16px wider than the phone, so the buttons fell off the screen (an overflow of the
// shared top bar that only shows while the page behind the card can't scroll)
try {
  const { chromium } = createRequire(import.meta.url)("playwright"); // (also one installed for the whole computer)
  const browser = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist"] });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const wrong = [];
  page.on("pageerror", (e) => wrong.push(e.message));
  await page.goto(`${SITE}/`);
  for (const c of CARDS.filter((c) => c.clip)) {
    await page.waitForSelector("#list .have");
    if (!(await page.$(`[data-id="${c.id}"]`))) continue; // (kept a surprise for someone who isn't signed in)
    await page.click(`[data-id="${c.id}"]`);
    const plays = await page
      .waitForFunction(() => window.stage?.look?.show === 1, null, { timeout: 40000 })
      .then(() => page.evaluate(() => [window.stage.look.video.muted, innerWidth, visualViewport.width]))
      .catch(() => []);
    check(plays[0] === true, `${c.name}: the clip plays, without sound`);
    check(plays[1] === 390 && plays[2] === 390, `${c.name}: the open card fits the phone`);
    // 2027-01: at the new address the cards' own fonts were missing, so names and jokes were drawn in Times
    const fonts = await page.evaluate(() =>
      [...document.fonts].filter((f) => f.status === "loaded").map((f) => f.family.replaceAll('"', "")),
    );
    check(
      ["Sora", "Geist", "Rajdhani"].every((f) => fonts.includes(f)),
      `${c.name}: the card is drawn in its own fonts (${fonts})`,
    );
    // 2027-01: with the browser's own bars on screen, the words lay over the bottom of the card
    // 2027-01: turned upright with a card open, it all but vanished (its words were measured the way they lay before)
    for (const [width, height] of [
      [390, 664],
      [360, 560],
      [320, 480],
      [844, 390],
      [390, 664],
    ]) {
      await page.setViewportSize({ width, height });
      await page.waitForTimeout(400);
      const [over, tall] = await page.evaluate(() => {
        const { stage } = window,
          k = (stage.px[1] / stage.vh) * (stage.D / (stage.D - stage.look.at.z));
        const bottom = stage.px[1] / 2 - (stage.look.at.y - 0.7) * k;
        return [bottom - document.getElementById("info").getBoundingClientRect().top, (1.4 * k) / stage.px[1]];
      });
      const good = (width > height || over < 2) && tall > 0.35;
      check(good, `${c.name}: the card and its words fit at ${width}x${height}${good ? "" : ` (${over}px, ${tall})`}`);
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await page.tap("#stage .loud");
    check(await page.evaluate(() => !window.stage.look.video.muted), `${c.name}: its sound comes on when asked for`);
    await page.evaluate(() => localStorage.clear());
    await page.keyboard.press("Escape");
    await page.waitForFunction(() => !document.querySelector("#stage.on"));
    await page.reload();
  }
  await page.waitForSelector("#list .have");
  // The whole set is there to look at without signing in, all but seven
  const open = await page.$$eval("#list .have", (all) => all.map((e) => e.dataset.id)),
    shut = CARDS.filter((c) => !open.includes(c.id));
  check(
    open.length === 23 && shut.every((c) => ["epic", "legendary"].includes(c.tier)) && shut.length === 7,
    `signed out: 23 cards to look at, 7 as shapes (${open.length}, ${shut.length})`,
  );
  const list = await page.innerHTML("#list");
  check(!shut.some((c) => list.includes(`>${c.name}`) || list.includes(`"${c.name}`)), "a shape doesn't say who it is");
  const behind = await page.$$eval("#fan .back", (all) => all.map((e) => e.src.match(/(\w+)\.webp/)[1]));
  check(behind.length === 4 && behind.every((id) => open.includes(id)), "the cards behind the pack are all ones shown");

  // The arrows on an open card: through all that are open, over the ones that aren't, and round again
  const here = () => page.evaluate(() => window.stage.look?.card.id),
    turned = () => page.waitForFunction(() => window.stage.cards?.length === 1 && window.stage.look?.follow === 1);
  await page.click(`[data-id="${open[0]}"]`);
  await turned();
  const went = [];
  for (const _ of open) {
    went.push(await here());
    await page.click("#next");
    await turned();
  }
  check(`${went}` === `${open}` && (await here()) === open[0], "the arrows go through every open card, and round");
  await page.keyboard.press("ArrowLeft");
  await turned();
  check((await here()) === open.at(-1), "the arrow keys do the same");
  const touch = await page.context().newCDPSession(page),
    finger = (type, x) =>
      touch.send("Input.dispatchTouchEvent", { type, touchPoints: x === undefined ? [] : [{ x, y: 400 }] });
  await finger("touchStart", 280);
  for (const x of [240, 190, 130]) await finger("touchMove", x);
  await finger("touchEnd");
  await turned();
  check((await here()) === open[0], "a swipe to the left brings the next card");
  for (let i = 0; i < 5; i++) await page.keyboard.press("ArrowRight");
  await turned();
  check((await here()) === open[5], "pressed fast, no press gets lost");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Escape");
  await page.waitForFunction(() => !document.querySelector("#stage.on"));
  check(
    await page.evaluate((id) => !document.querySelector(".away") && document.activeElement.dataset.id === id, open[6]),
    "closed in the middle of a turn, the card goes back to its own place",
  );
  // (one with its numbers on the card, one with a clip and a list next to it)
  for (const id of ["murky", "junillidan"]) {
    await page.click(`[data-id="${id}"]`);
    await turned();
    for (const [width, height] of [
      [320, 480],
      [360, 640],
      [390, 844],
      [568, 320],
      [667, 375],
      [844, 390],
      [768, 1024],
      [1024, 768],
      [1200, 1000],
      [1440, 900],
      [1920, 1080],
    ]) {
      await page.setViewportSize({ width, height });
      await page.waitForTimeout(400);
      const hit = await page.evaluate(() => {
        const { stage } = window,
          at = stage.look.at,
          k = (stage.px[1] / stage.vh) * (stage.D / (stage.D - at.z)),
          x = stage.px[0] / 2 + at.x * k,
          y = stage.px[1] / 2 - at.y * k,
          box = (e) => e?.getBoundingClientRect(),
          all = {
            card: { left: x - 0.5 * k, right: x + 0.5 * k, top: y - 0.7 * k, bottom: y + 0.7 * k },
            sound: box(document.querySelector("#info .loud")),
            words: box(document.querySelector("#how").parentNode),
            close: box(document.getElementById("shut")),
          },
          bad = [];
        for (const id of ["prev", "next"]) {
          const a = box(document.getElementById(id));
          if (a.left < 0 || a.right > innerWidth || a.bottom > innerHeight) bad.push(`${id} off the screen`);
          for (const [name, b] of Object.entries(all))
            if (b && a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom)
              bad.push(`${id} on ${name}`);
        }
        return bad;
      });
      check(
        !hit.length,
        `${id}: the arrows lie clear at ${width}x${height}${hit.length ? ` (${hit.join(", ")})` : ""}`,
      );
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await page.keyboard.press("Escape");
    await page.waitForFunction(() => !document.querySelector("#stage.on"));
  }
  // 2027-01: a card looked at while the last one was still turning left the pack with no button to go on
  await page.click("#sample");
  const state = (...names) => page.waitForFunction((n) => n.includes(window.stage?.state), names, { timeout: 40000 });
  await state("pack");
  await page.evaluate(() => (window.stage.wake(), window.stage.finish()));
  await state("table");
  await page.evaluate(async () => {
    const { stage } = window,
      [last, ...rest] = [...stage.cards].sort((a) => (a.card.tier === "common" ? -1 : 1));
    for (const c of rest) {
      const turned = stage.reveal(c);
      while (c.busy) await new Promise((ok) => setTimeout(ok, 30, stage.skip?.()));
      await turned;
    }
    stage.reveal(last);
    stage.peek(rest[0]);
  });
  await state("focus");
  await page.waitForFunction(() => window.stage.cards.filter((c) => c.busy).length === 1);
  await page.evaluate(() => window.stage.skip());
  await page.waitForFunction(() => !window.stage.focus);
  await page.waitForTimeout(300);
  check((await page.evaluate(() => window.stage.state)) === "done", "looking at a card early doesn't get a pack stuck");
  // Someone's collection: how many were found is the big number, and the arrows only know the ones found
  await page.goto(`${SITE}/?u=undead`);
  await page.waitForSelector("#count:not([hidden])");
  const has = await page.$$eval("#list .have", (all) => all.map((e) => e.dataset.id)),
    said = await page.textContent("#sub"),
    [big, title] = await page.evaluate(() =>
      ["#sub b", "#title"].map((q) => parseFloat(getComputedStyle(document.querySelector(q)).fontSize)),
    );
  check(said === `${has.length} of 30 found` && big > 1.5 * title, `a collection says "${said}", the number biggest`);
  await page.click(`[data-id="${has.at(-1)}"]`);
  await turned();
  await page.click("#next");
  await turned();
  check((await here()) === has[0] && has.length < 30, "the arrows pass over the cards that aren't found");
  check(!wrong.length, `no errors on the page${wrong.length ? `: ${wrong[0]}` : ""}`);
  await browser.close();
} catch (e) {
  if (e.code !== "MODULE_NOT_FOUND") check(false, `the page on a phone: ${e.message.split("\n")[0]}`);
  else console.log("skip  the page on a phone (no Playwright here)");
}

console.log(fails.length ? `\n${fails.length} failed:\n- ${fails.join("\n- ")}` : "\nAll good");
if (process.argv.includes("--serve")) console.log(`Running: ${SITE}/`);
else process.exit(fails.length ? 1 : 0);
