// Makes the home screen icons for "Add to Home Screen" / "Install app" on phones (see public/manifest.webmanifest):
//   public/img/app/icon-192.png, icon-512.png   rounded tile for Android and desktop Chrome
//   public/img/app/maskable-512.png             full-bleed tile, letter inside the safe circle (Android crops it)
//   public/apple-touch-icon.png                 180x180 full-bleed square for iPhone/iPad (iOS rounds the corners)
// and the same four for the Draft helper's own home screen app (public/draft/manifest.webmanifest), in reverse
// colours (coral tile, dark J) so the two apps don't look alike side by side: img/app/draft-*.png.
// The letter is the site's Sora font, so the icon matches the logo. Run after changing the look:
//
//     node tools/make_app_icons.mjs
//
// The icons are cached for a week (public/_headers, /img/*): if you change them, also give them new file names
// (icon-512-v2.png...) and update both manifests, or phones keep the old ones.
import { chromium } from "playwright";
import { fileURLToPath } from "node:url";
import { mkdirSync, readFileSync } from "node:fs";
import path from "node:path";

const SITE = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "public");
// Inlined, since a page made with setContent may not load local files
const font = "data:font/woff2;base64," + readFileSync(path.join(SITE, "fonts", "sora.woff2")).toString("base64");
mkdirSync(path.join(SITE, "img", "app"), { recursive: true });

// size: picture size; radius: corner rounding (0 = square); letter: letter height as a share of the size
const SHAPES = [
  { out: "icon-192.png", size: 192, radius: 0.22, letter: 0.62 },
  { out: "icon-512.png", size: 512, radius: 0.22, letter: 0.62 },
  { out: "maskable-512.png", size: 512, radius: 0, letter: 0.55 },
  { out: "touch-180.png", size: 180, radius: 0, letter: 0.6 },
];
const SITE_ICON = {
  tile: "#12100f",
  ink: "#f26a4b",
  name: (f) => (f === "touch-180.png" ? "apple-touch-icon.png" : "img/app/" + f),
};
const DRAFT_ICON = { tile: "#f26a4b", ink: "#12100f", name: (f) => "img/app/draft-" + f };
const ICONS = [SITE_ICON, DRAFT_ICON].flatMap((c) => SHAPES.map((s) => ({ ...s, ...c, out: c.name(s.out) })));

const page = (i) => `<!doctype html><html><head><style>
@font-face { font-family: Sora; src: url("${font}") format("woff2"); font-weight: 100 900; }
* { margin: 0; }
html, body { width: ${i.size}px; height: ${i.size}px; background: transparent; }
.tile { width: 100%; height: 100%; border-radius: ${i.radius * 100}%; background: ${i.tile}; display: grid; place-items: center;
  ${i.radius ? `box-shadow: inset 0 0 0 ${Math.max(1, i.size / 256)}px rgba(255, 255, 255, 0.06);` : ""} }
/* Sora puts the J a little left of and above the centre of its box; move it so the ink is centred */
.j { font: 700 ${i.size * i.letter}px/1 Sora; letter-spacing: 0; color: ${i.ink};
  transform: translate(${i.size * 0.012}px, ${i.size * 0.012}px); }
</style></head><body><div class="tile"><div class="j">J</div></div></body></html>`;

const browser = await chromium.launch();
for (const i of ICONS) {
  const p = await browser.newPage({ viewport: { width: i.size, height: i.size }, deviceScaleFactor: 1 });
  await p.setContent(page(i));
  await p.evaluate(() => document.fonts.ready);
  if (!(await p.evaluate(() => document.fonts.check("700 40px Sora")))) throw new Error("Sora did not load");
  await p.screenshot({ path: path.join(SITE, i.out), omitBackground: i.radius > 0 });
  await p.close();
  console.log("made", i.out);
}
await browser.close();
