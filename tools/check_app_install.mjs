// Checks "Add to Home Screen" (the site opening like an app on phones).
//   node tools/check_app_install.mjs                        -> checks the files (no internet, no browser)
//   node tools/check_app_install.mjs http://localhost:8765  -> also opens the site in Chromium, as a home screen app
//                                                              (serve it first: python3 -m http.server 8765 -d public)
//   node tools/check_app_install.mjs https://junhots.com    -> same, on the live site
// Prints each check and ends with "All good" or a list of what failed.
//
// The rules it guards:
// - Every page links a manifest, the iPhone icon, the status bar colour and the home screen name.
// - The Draft helper has its own manifest, so adding it from the Draft page opens straight on the Draft helper.
// - No service worker anywhere: a service worker can keep showing old pages after an update. Without one, the app
//   loads the same fresh pages as the browser.
// - The manifest and icons are plain files: they never go through the Worker (free plan: 100,000 Worker requests a day).
// - In the app, the Draft helper picks the last draft back up after the phone closed it (if it changed in the last
//   15 minutes); in a browser tab it doesn't.
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const SITE = path.join(ROOT, "public");
const fails = [];
const check = (ok, what) => {
  console.log(`${ok ? "ok  " : "FAIL"}  ${what}`);
  if (!ok) fails.push(what);
};

// ---------- Files ----------
const pages = [];
(function walk(dir) {
  for (const f of readdirSync(dir)) {
    const p = path.join(dir, f);
    if (f === "vendor") continue;
    if (statSync(p).isDirectory()) walk(p);
    else if (f.endsWith(".html")) pages.push(path.relative(SITE, p).replaceAll("\\", "/"));
  }
})(SITE);
check(pages.length >= 10, `found ${pages.length} pages`);

const head = (html) => html.slice(0, html.indexOf("</head>"));
for (const page of pages.sort()) {
  const h = head(readFileSync(path.join(SITE, page), "utf8"));
  const want = page === "draft/index.html" ? "/draft/manifest.webmanifest" : "/manifest.webmanifest";
  const name = page === "draft/index.html" ? "HotS Draft" : "JunHotS";
  const touch = page === "draft/index.html" ? "/img/app/draft-touch-180.png" : "/apple-touch-icon.png";
  check(
    h.includes(`<link rel="manifest" href="${want}" />`) &&
      h.includes(`<link rel="apple-touch-icon" href="${touch}" />`) &&
      h.includes('<meta name="theme-color" content="#12100f" />') &&
      h.includes(`<meta name="apple-mobile-web-app-title" content="${name}" />`) &&
      h.includes('<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />') &&
      /name="viewport"[^>]*width=device-width/.test(h),
    `${page}: home screen tags in <head> (manifest ${want}, name "${name}")`,
  );
  check(!/user-scalable\s*=\s*no|maximum-scale\s*=\s*1(?!\d)/.test(h), `${page}: zoom not turned off`);
}

// PNG width and height straight from the file header
const pngSize = (file) => {
  const b = readFileSync(file);
  return b.toString("ascii", 1, 4) === "PNG" ? [b.readUInt32BE(16), b.readUInt32BE(20)] : null;
};

const manifests = { "manifest.webmanifest": "/", "draft/manifest.webmanifest": "/draft/" };
const ids = new Set();
for (const [file, start] of Object.entries(manifests)) {
  let m = null;
  try {
    m = JSON.parse(readFileSync(path.join(SITE, file), "utf8"));
  } catch (e) {
    check(false, `${file}: reads as JSON (${e.message})`);
    continue;
  }
  check(m.start_url === start && m.id === start, `${file}: opens on ${start} and its id is ${start}`);
  check(m.scope === "/", `${file}: scope "/" (every page stays inside the app)`);
  check(m.display === "standalone", `${file}: display standalone (no browser bar)`);
  check(m.name && m.short_name && m.short_name.length <= 12, `${file}: name, and a short name of 12 letters at most`);
  check(m.theme_color === "#12100f" && m.background_color === "#12100f", `${file}: colours match the page (#12100f)`);
  ids.add(m.id);
  const icons = m.icons || [];
  for (const [size, purpose] of [
    [192, "any"],
    [512, "any"],
    [512, "maskable"],
  ])
    check(
      icons.some((i) => i.sizes === `${size}x${size}` && (i.purpose || "any") === purpose),
      `${file}: has a ${size}px ${purpose} icon`,
    );
  for (const i of [...icons, ...(m.shortcuts || []).flatMap((s) => s.icons || [])]) {
    const f = path.join(SITE, i.src);
    const sz = existsSync(f) && pngSize(f);
    check(sz && `${sz[0]}x${sz[1]}` === i.sizes, `${file}: ${i.src} exists and is ${i.sizes}`);
  }
  for (const s of m.shortcuts || [])
    check(existsSync(path.join(SITE, s.url, "index.html")), `${file}: shortcut "${s.name}" goes to a real page`);
}
check(ids.size === Object.keys(manifests).length, "each manifest has its own id (two separate home screen apps)");
for (const f of ["apple-touch-icon.png", "img/app/draft-touch-180.png"]) {
  const sz = existsSync(path.join(SITE, f)) && pngSize(path.join(SITE, f));
  check(sz && sz[0] === 180 && sz[1] === 180, `${f} is 180x180`);
}
const iconOf = (f) =>
  JSON.parse(readFileSync(path.join(SITE, f), "utf8"))
    .icons.map((i) => i.src)
    .join();
check(
  iconOf("manifest.webmanifest") !== iconOf("draft/manifest.webmanifest"),
  "the Draft helper app has its own icons (the two apps don't look alike)",
);
// iPhone draws the page under the clock (black-translucent): site.css must push the page down in the app
const css = readFileSync(path.join(SITE, "site.css"), "utf8");
check(
  /@media \(display-mode: standalone\)[\s\S]*?padding-top: env\(safe-area-inset-top/.test(css),
  "site.css keeps the page clear of the iPhone clock in the app",
);

// No service worker, anywhere in the site's code
const code = [];
(function walk(dir) {
  for (const f of readdirSync(dir)) {
    const p = path.join(dir, f);
    if (f === "vendor" || f === "data" || f === "img" || f === "fonts") continue;
    if (statSync(p).isDirectory()) walk(p);
    else if (/\.(html|js|mjs)$/.test(f)) code.push(p);
  }
})(SITE);
const sw = code.filter((f) => /serviceWorker|\bcaches\.open\b/.test(readFileSync(f, "utf8")));
check(!sw.length, `no service worker (old pages can't get stuck on phones)${sw.length ? ": " + sw.join(", ") : ""}`);
check(!existsSync(path.join(SITE, "sw.js")) && !existsSync(path.join(SITE, "service-worker.js")), "no sw.js file");

// The manifest and icons never go through the Worker
const wr = readFileSync(path.join(ROOT, "wrangler.jsonc"), "utf8");
const first = JSON.parse(wr.match(/"run_worker_first":\s*(\[[^\]]*\])/)?.[1] || "[]");
const viaWorker = (p) =>
  first.some((r) => (r.endsWith("*") ? p.startsWith(r.slice(0, -1)) : p === r) && !r.startsWith("!"));
for (const p of [
  "/manifest.webmanifest",
  "/draft/manifest.webmanifest",
  "/apple-touch-icon.png",
  "/img/app/icon-512.png",
])
  check(!viaWorker(p), `${p} is a plain file (not run through the Worker)`);
check(!/"run_worker_first":\s*true/.test(wr), "run_worker_first is not true");

// ---------- In a browser (optional) ----------
const base = process.argv[2];
if (base) {
  let chromium;
  try {
    ({ chromium } = await import("playwright"));
  } catch {
    check(false, "Playwright is installed (needed for the browser checks)");
  }
  if (chromium) {
    const browser = await chromium.launch();
    // A phone-sized tab, and the same opened from the home screen: there the page sees display-mode standalone
    // (Chromium can't open a page as an installed app on its own, so matchMedia is told the answer)
    const phone = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };
    const ctx = await browser.newContext(phone);
    await ctx.addInitScript(() => {
      const mm = window.matchMedia.bind(window);
      window.matchMedia = (q) => {
        const r = mm(q);
        return /display-mode:\s*standalone/.test(q)
          ? { media: q, matches: true, onchange: null, addEventListener() {}, removeEventListener() {} }
          : r;
      };
    });
    const page = await ctx.newPage();
    const res = await page.request.get(base + "/manifest.webmanifest");
    check(res.ok(), "manifest loads (" + res.status() + ")");
    const type = res.headers()["content-type"] || "";
    check(/json/.test(type), `manifest is served as JSON (${type})`);
    for (const p of ["/draft/manifest.webmanifest", "/apple-touch-icon.png", "/img/app/maskable-512.png"])
      check((await page.request.get(base + p)).ok(), `${p} loads`);

    await page.goto(base + "/draft/", { waitUntil: "networkidle" });
    const sws = await page.evaluate(async () =>
      "serviceWorker" in navigator ? (await navigator.serviceWorker.getRegistrations()).length : 0,
    );
    check(sws === 0, "no service worker registered after opening a page");

    // As a home screen app: start a draft, "close" the app, open it again from the icon (/draft/ with no link)
    await page.evaluate(() => localStorage.clear());
    await page.goto(base + "/draft/?m=Cursed%20Hollow&e=valla,muradin", { waitUntil: "networkidle" });
    check(await page.evaluate(() => matchMedia("(display-mode: standalone)").matches), "app mode is emulated");
    await page.goto(base + "/draft/", { waitUntil: "networkidle" });
    const back = new URL(page.url());
    check(
      back.searchParams.get("e") === "valla,muradin" && back.searchParams.get("m") === "Cursed Hollow",
      `app: reopening the Draft helper brings the last draft back (${back.search || "empty"})`,
    );
    // Reopening doesn't restart the clock: the 15 minutes count from the last change to the draft (QC 2026-12-23:
    // the last game's draft came back at the next game's draft)
    const age = (min) =>
      page.evaluate((m) => {
        const l = JSON.parse(localStorage.getItem("junhots_draft_last"));
        l.t = Date.now() - m * 60e3;
        localStorage.setItem("junhots_draft_last", JSON.stringify(l));
      }, min);
    await age(14);
    await page.goto(base + "/draft/", { waitUntil: "networkidle" });
    check(!!new URL(page.url()).search, "app: a draft changed 14 minutes ago comes back");
    const t = await page.evaluate(() => JSON.parse(localStorage.getItem("junhots_draft_last")).t);
    check(Date.now() - t > 13 * 60e3, "app: reopening the app doesn't count as a change");
    // Older than 15 minutes: start empty
    await age(16);
    await page.goto(base + "/draft/", { waitUntil: "networkidle" });
    check(!new URL(page.url()).search, "app: a draft last changed over 15 minutes ago is not brought back");
    // After Reset, reopening stays empty
    await page.goto(base + "/draft/?e=valla", { waitUntil: "networkidle" });
    await page.click("#clear");
    await page.goto(base + "/draft/", { waitUntil: "networkidle" });
    check(!new URL(page.url()).searchParams.get("e"), "app: after Reset, reopening stays empty");
    // A shared link wins over the saved draft
    await page.goto(base + "/draft/?e=valla", { waitUntil: "networkidle" });
    await page.goto(base + "/draft/?e=jaina", { waitUntil: "networkidle" });
    check(new URL(page.url()).searchParams.get("e") === "jaina", "app: opening a shared draft link shows that draft");
    // Broken saved value doesn't break the page
    await page.evaluate(() => localStorage.setItem("junhots_draft_last", "{not json"));
    const errs = [];
    page.on("pageerror", (e) => errs.push(e.message));
    await page.goto(base + "/draft/", { waitUntil: "networkidle" });
    check(!errs.length, "app: a broken saved draft is ignored" + (errs.length ? ": " + errs[0] : ""));

    // iPhone home screen apps say so with navigator.standalone
    const ios = await browser.newContext(phone);
    await ios.addInitScript(() => Object.defineProperty(navigator, "standalone", { get: () => true }));
    const ip = await ios.newPage();
    await ip.goto(base + "/draft/?e=valla", { waitUntil: "networkidle" });
    await ip.goto(base + "/draft/", { waitUntil: "networkidle" });
    check(new URL(ip.url()).searchParams.get("e") === "valla", "iPhone app (navigator.standalone): draft comes back");

    // In a browser tab nothing is brought back: the link is the draft
    const tab = await (await browser.newContext(phone)).newPage();
    await tab.goto(base + "/draft/", { waitUntil: "networkidle" });
    await tab.evaluate(() =>
      localStorage.setItem("junhots_draft_last", JSON.stringify({ q: "e=valla", t: Date.now() })),
    );
    await tab.goto(base + "/draft/", { waitUntil: "networkidle" });
    check(!new URL(tab.url()).search, "browser tab: /draft/ opens empty, as before");
    await browser.close();
  }
}

console.log(fails.length ? `\n${fails.length} failed:\n- ${fails.join("\n- ")}` : "\nAll good");
process.exit(fails.length ? 1 : 0);
