// Makes the link preview picture for junhots.com/2026 (public/img/og/_2026.jpg): the same share picture the
// year in review draws (public/year.js), from the games on the live site. Run it again after "Import old replays"
// and once more after the last stream of the year, then bump ?v= on og:image in public/2026/index.html
// (pictures are cached for a week).
//
// Needs Playwright once, like make_link_previews.mjs: npm i -g playwright && npx playwright install chromium
// (or in this folder: npm i --no-save playwright && npx playwright install chromium)
//
//     node tools/make_year_card.mjs                 (2026, games from https://junhots.com/api/games)
//     node tools/make_year_card.mjs 2026 games.json (games from a saved /api/games answer)
import { chromium } from "playwright";
import { createServer } from "node:http";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const SITE = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "public");
const year = Number(process.argv[2]) || 2026;
const games = process.argv[3]
  ? readFileSync(process.argv[3], "utf8")
  : await fetch("https://junhots.com/api/games").then((r) => {
      if (!r.ok) throw new Error(`junhots.com/api/games answered ${r.status}`);
      return r.text();
    });
const TYPES = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
  ".svg": "image/svg+xml",
  ".jpg": "image/jpeg",
  ".png": "image/png",
};

// The site from public/, with the games answer and an empty answer for every other /api/ call
const server = createServer((req, res) => {
  const url = new URL(req.url, "http://x");
  if (url.pathname === "/api/games") return res.end(games);
  if (url.pathname.startsWith("/api/")) return res.end("{}");
  let file = path.join(SITE, decodeURIComponent(url.pathname));
  if (!file.startsWith(SITE)) return res.writeHead(403).end();
  if (existsSync(file) && !path.extname(file)) file = path.join(file, "index.html");
  if (!existsSync(file)) return res.writeHead(404).end();
  res.writeHead(200, { "Content-Type": TYPES[path.extname(file)] || "application/octet-stream" });
  res.end(readFileSync(file));
}).listen(0);
const port = server.address().port;

const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  await page.goto(`http://127.0.0.1:${port}/games/?y=${year}`, { waitUntil: "networkidle" });
  const data = await page.evaluate(async () => {
    if (!YEAR_STATS) return null;
    const names = Object.fromEntries(Object.values(kit.byId).map((h) => [h.id, h.name]));
    const cv = document.createElement("canvas");
    await yearCard(cv, YEAR_STATS, names, 1);
    return cv.toDataURL("image/jpeg", 0.9);
  });
  if (!data) throw new Error(`no games in ${year}`);
  const out = path.join(SITE, "img", "og", `_${year}.jpg`);
  writeFileSync(out, Buffer.from(data.split(",")[1], "base64"));
  console.log("saved", path.relative(process.cwd(), out));
} finally {
  await browser.close();
  server.close();
}
