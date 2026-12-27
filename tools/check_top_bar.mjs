// Checks the shared top bar of all of Jun's sites (public/jj-bar/) on every page, and /api/live (src/worker.js).
//   node tools/check_top_bar.mjs   -> no internet needed (Twitch is faked)
// Prints each check and ends with "All good" or a list of what failed.
import { readFileSync, readdirSync, statSync } from "node:fs";
import { register } from "node:module";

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
  check(
    bar.split("aria-current").length === 2 &&
      /data-id="hots" href="https:\/\/junhots\.com" aria-current="true"/.test(bar),
    `${path}: only the HotS link is marked current`,
  );
  if (html.includes("<footer"))
    for (const site of ["https://poe2.junhots.com", "https://wow.junhots.com", "https://itsjjun.com"])
      check(html.slice(html.indexOf("<footer")).includes(`href="${site}"`), `${path}: footer links to ${site}`);
}

// The shared files are kept as delivered: the font sits next to the CSS, the licence comes with it
const css = readFileSync(new URL("public/jj-bar/jj-bar.css", root), "utf8");
check(css.includes("url(jj-bar.woff2)"), "jj-bar.css finds the font next to it");
for (const f of ["jj-bar.js", "jj-bar.woff2", "OFL.txt"])
  check(statSync(new URL(`public/jj-bar/${f}`, root)).size > 0, `public/jj-bar/${f} is there`);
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
const store = new Map();
globalThis.caches = {
  default: { match: async (k) => store.get(k.url)?.clone(), put: async (k, r) => void store.set(k.url, r) },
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
const live = async () => {
  const res = await worker.fetch(new Request("https://junhots.com/api/live"), env, { waitUntil: (p) => p });
  await new Promise((r) => setTimeout(r, 5));
  return { res, body: await res.json() };
};
twitchPage = '<script type="application/ld+json">{"isLiveBroadcast": true}</script>';
let { res, body } = await live();
check(body.live === true, "/api/live says true while streaming");
check(res.headers.get("access-control-allow-origin") === "*", "/api/live can be read by the other sites");
check(/max-age=60/.test(res.headers.get("cache-control") || ""), "/api/live is kept a minute");
twitchPage = "offline";
({ body } = await live());
check(body.live === true && asked === 1, "/api/live answers from the cache within the minute");
store.clear();
({ body } = await live());
check(body.live === false, "/api/live says false when not streaming");
store.clear();
twitchDown = true;
({ res, body } = await live());
check(res.status === 200 && body.live === false, "/api/live says false when Twitch can't be reached");

console.log(fails.length ? `\n${fails.length} failed:\n- ${fails.join("\n- ")}` : "\nAll good");
process.exit(fails.length ? 1 : 0);
