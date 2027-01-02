// Checks the shared top bar of all of Jun's sites (public/jj-bar/) on every page, and /api/live (src/worker.js).
//   node tools/check_top_bar.mjs                        -> no internet needed (Twitch is faked)
//   node tools/check_top_bar.mjs http://localhost:8765  -> also opens every page in Chromium as a phone with a notch
//                                                          (serve it first: python3 -m http.server 8765 -d public)
//   node tools/check_top_bar.mjs https://junhots.com    -> same, on the live site
// Prints each check and ends with "All good" or a list of what failed.
import { readFileSync, readdirSync, statSync } from "node:fs";
import { createRequire, register } from "node:module";

const root = new URL("..", import.meta.url);
const fails = [];
const check = (ok, what) => {
  console.log(`${ok ? "ok  " : "FAIL"}  ${what}`);
  if (!ok) fails.push(what);
};

// Every page of the site, minus the instant redirect at /2026/ (nobody sees it) and third-party files
const pages = [];
const walk = (dir) => {
  for (const name of readdirSync(new URL(dir, root))) {
    const path = `${dir}${name}`;
    if (statSync(new URL(path, root)).isDirectory()) {
      if (!["vendor", "data", "2026"].includes(name)) walk(`${path}/`);
    } else if (name.endsWith(".html")) pages.push(path);
  }
};
walk("public/");
// cards.itsjjun.com has its own copy of the bar. Until the bar has a Cards link, no link there is the current one
walk("cards/public/");

for (const path of pages) {
  const html = readFileSync(new URL(path, root), "utf8");
  const body = html.slice(html.indexOf("<body>") + 6);
  const bar = body.slice(body.indexOf('<nav id="jjbar"'), body.indexOf("</nav>") + 6);
  check(html.split('id="jjbar"').length === 2, `${path}: one top bar`);
  check(/^(\s*<!--[\s\S]*?-->)*\s*<nav id="jjbar"/.test(body), `${path}: the bar is the first thing in <body>`);
  check(
    html.indexOf('href="/jj-bar/jj-bar.css"') !== -1 &&
      html.indexOf('href="/jj-bar/jj-bar.css"') < html.indexOf("</head>"),
    `${path}: bar CSS in <head>`,
  );
  check(/<script src="\/jj-bar\/jj-bar\.js" defer><\/script>/.test(html), `${path}: bar script with defer`);
  const cards = path.startsWith("cards/");
  check(
    cards
      ? !/aria-current/.test(bar.replace(/data-id="cards"[^>]*/, ""))
      : bar.split("aria-current").length === 2 &&
          /data-id="hots" href="https:\/\/junhots\.com" aria-current="true"/.test(bar),
    `${path}: only its own site's link is marked current`,
  );
  if (!cards && html.includes("<footer"))
    for (const site of ["https://poe2.junhots.com", "https://wow.junhots.com", "https://itsjjun.com"])
      check(html.slice(html.indexOf("<footer")).includes(`href="${site}"`), `${path}: footer links to ${site}`);
}

// The shared files are kept as delivered: the font sits next to the CSS, the licence comes with it
const css = readFileSync(new URL("public/jj-bar/jj-bar.css", root), "utf8");
check(css.includes("url(jj-bar.woff2)"), "jj-bar.css finds the font next to it");
for (const f of ["jj-bar.js", "jj-bar.woff2", "OFL.txt"])
  check(statSync(new URL(`public/jj-bar/${f}`, root)).size > 0, `public/jj-bar/${f} is there`);
for (const f of readdirSync(new URL("public/jj-bar/", root))) {
  const [one, two] = ["", "cards/"].map((at) => readFileSync(new URL(`${at}public/jj-bar/${f}`, root)));
  check(one.equals(two), `cards/public/jj-bar/${f} is the same file as on junhots.com`);
}
// Bug 2026-12-27: with an iPhone turned sideways, the bar's own 16px put the logo and Twitch under the notch
const barRule = css.slice(css.indexOf("\n#jjbar {"), css.indexOf("}", css.indexOf("\n#jjbar {")));
for (const side of ["left", "right"])
  check(
    barRule.includes(`max(16px, env(safe-area-inset-${side}, 0px))`),
    `jj-bar.css keeps clear of a notch on the ${side}`,
  );
const siteCss = readFileSync(new URL("public/site.css", root), "utf8");
check(/--jjb-left:/.test(siteCss) && /--jjb-right:/.test(siteCss), "site.css tells the bar the body's side padding");
const nav = readFileSync(new URL("public/nav.js", root), "utf8");
check(!/querySelector\("nav"\)/.test(nav), "nav.js never takes the first <nav> (that is now the top bar)");

// /api/live: {"live": true|false} for any site, kept a minute, false when Twitch is down. Twitch and the cache are faked.
register(
  "data:text/javascript," +
    encodeURIComponent(
      `export async function resolve(s, c, n) { return s.startsWith("cloudflare:") ? { url: "data:text/javascript,export class DurableObject {}", shortCircuit: true } : n(s, c); }`,
    ),
);
// Like Cloudflare: a cache hit comes back with the site's "Browser Cache TTL" (4 hours) in place of our cache-control
const store = new Map();
globalThis.caches = {
  default: {
    match: async (k) => {
      const kept = store.get(k.url);
      if (!kept) return undefined;
      const hit = kept.clone();
      const headers = new Headers(hit.headers);
      headers.set("cache-control", "public, max-age=14400");
      headers.set("cf-cache-status", "HIT");
      headers.set("age", "12");
      return new Response(hit.body, { status: hit.status, headers });
    },
    put: async (k, r) => void store.set(k.url, r),
  },
};
let twitchPage = "",
  twitchDown = false,
  asked = 0;
globalThis.fetch = async () => {
  asked++;
  if (twitchDown) throw new Error("down");
  return new Response(twitchPage);
};
const { default: worker } = await import("../src/worker.js");
const env = { ASSETS: { fetch: async () => new Response("", { status: 404 }) } };
const live = async (method = "GET", path = "/api/live") => {
  const res = await worker.fetch(new Request("https://junhots.com" + path, { method }), env, { waitUntil: (p) => p });
  if (method === "HEAD") return { res };
  await new Promise((r) => setTimeout(r, 5));
  return { res, body: await res.json() };
};
twitchPage = '<script type="application/ld+json">{"isLiveBroadcast": true}</script>';
let { res, body } = await live();
check(body.live === true, "/api/live says true while streaming");
check(res.headers.get("access-control-allow-origin") === "*", "/api/live can be read by the other sites");
check(/max-age=60/.test(res.headers.get("cache-control") || ""), "/api/live is kept a minute");
twitchPage = "offline";
({ res, body } = await live());
check(body.live === true && asked === 1, "/api/live answers from the cache within the minute");
// Bug 2026-12-27: every cache hit told browsers max-age=14400, so the Live dot could be 4 hours late on every site
check(
  res.headers.get("cache-control") === "public, max-age=60" &&
    !res.headers.has("cf-cache-status") &&
    !res.headers.has("age"),
  "/api/live from the cache still tells browsers one minute, not Cloudflare's 4 hours",
);
check(
  res.headers.get("access-control-allow-origin") === "*",
  "/api/live from the cache can still be read by the other sites",
);
({ res } = await live("HEAD"));
check(res.status === 200, "HEAD /api/live answers 200 (was 404)");
for (const [path, maxAge] of [
  ["/api/media", 60],
  ["/api/schedule", 120],
]) {
  store.set(
    `https://junhots.com${path}`,
    new Response("{}", {
      headers: { "content-type": "application/json", "cache-control": `public, max-age=${maxAge}` },
    }),
  );
  const hit = await worker.fetch(new Request("https://junhots.com" + path), env, { waitUntil: (p) => p });
  check(
    hit.headers.get("cache-control") === `public, max-age=${maxAge}`,
    `${path} from the cache tells browsers ${maxAge}s, not 4 hours`,
  );
}
store.clear();
({ body } = await live());
check(body.live === false, "/api/live says false when not streaming");
store.clear();
twitchDown = true;
({ res, body } = await live());
check(res.status === 200 && body.live === false, "/api/live says false when Twitch can't be reached");

// ---------- In a browser (optional) ----------
const base = process.argv[2]?.replace(/\/$/, "");
if (base) {
  let chromium;
  try {
    ({ chromium } = createRequire(import.meta.url)("playwright")); // also finds a Playwright installed for the whole computer
  } catch {
    check(false, "Playwright is installed (needed for the browser checks)");
  }
  const browser = await chromium?.launch();
  // Given cards.itsjjun.com (or its pretend one: check_cards.mjs --serve), its pages are the ones to open
  const ask = (await browser?.newContext())?.request;
  const here = (await ask?.get(base + "/logo.svg"))?.ok() ? "cards/public/" : "public/";
  const LOGO_LEFT = 16; // where the logo starts without a notch
  // Phone upright, sideways without a notch, sideways with one: iPhones leave the same room on both sides, other
  // phones only on the side where the notch is
  const phones = [
    { name: "desktop", width: 1280, height: 800, left: 0, right: 0 },
    { name: "phone upright", width: 390, height: 844, left: 0, right: 0, top: 47 },
    { name: "phone sideways, no notch", width: 844, height: 390, left: 0, right: 0 },
    { name: "phone sideways, notch on both sides", width: 844, height: 390, left: 59, right: 59 },
    { name: "phone sideways, notch left", width: 844, height: 390, left: 47, right: 0 },
    { name: "phone sideways, notch right", width: 844, height: 390, left: 0, right: 47 },
  ];
  for (const { name, width, height, left, right, top = 0 } of browser ? phones : []) {
    const page = await browser.newPage({
      viewport: { width, height },
      isMobile: name !== "desktop",
      hasTouch: name !== "desktop",
    });
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Emulation.setSafeAreaInsetsOverride", { insets: { left, right, top } });
    for (const path of pages.filter((p) => p.startsWith(here))) {
      const url = path.replace(here, "/").replace(/index\.html$/, "");
      const answer = await page.goto(base + url, { waitUntil: "load" }).catch(() => null);
      if (!answer || !(await page.$("#jjbar"))) {
        check(false, `${base}${url} opens and has the top bar`);
        continue;
      }
      const got = await page.evaluate(() => {
        const probe = document.createElement("i");
        probe.style.cssText =
          "position:fixed;padding:0 env(safe-area-inset-right, 0px) 0 env(safe-area-inset-left, 0px)";
        document.body.append(probe);
        const { paddingLeft, paddingRight } = getComputedStyle(probe);
        probe.remove();
        const box = (el) => el.getBoundingClientRect();
        const bar = document.querySelector("#jjbar");
        return {
          notch: [parseFloat(paddingLeft), parseFloat(paddingRight)],
          page: box(document.body).right, // not the window: a desktop scrollbar takes its own room
          bar: [box(bar).left, box(bar).right],
          logo: box(bar.querySelector(".jjb-logo")).left,
          // the icon on phones held upright (its tap area reaches further, as designed), the whole link elsewhere
          twitch: box(bar.querySelector(innerWidth <= 600 ? ".jjb-twitch svg" : ".jjb-twitch")).right,
        };
      });
      const near = (a, b) => Math.abs(a - b) < 1;
      const wantLogo = Math.max(LOGO_LEFT, left);
      const wantRight = got.page - Math.max(16, right);
      const ok =
        near(got.notch[0], left) && // the pretend notch is really on, or this would check nothing
        near(got.notch[1], right) &&
        near(got.bar[0], 0) &&
        near(got.bar[1], got.page) &&
        near(got.logo, wantLogo) &&
        (width <= 600 ? got.twitch <= wantRight + 4 : near(got.twitch, wantRight));
      check(ok, `${url} on ${name}: bar edge to edge, logo and Twitch clear${ok ? "" : ` (${JSON.stringify(got)})`}`);
    }
    await page.close();
  }
  await browser?.close();
}

console.log(fails.length ? `\n${fails.length} failed:\n- ${fails.join("\n- ")}` : "\nAll good");
process.exit(fails.length ? 1 : 0);
