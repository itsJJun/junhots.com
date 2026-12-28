// Checks the site's top bar on phones turned sideways (short, wide touch screens), in Chromium.
//   node tools/check_sideways_phone.mjs http://localhost:8765  (serve it first: python3 -m http.server 8765 -d public)
//   node tools/check_sideways_phone.mjs https://junhots.com    -> same, on the live site
// Prints each check and ends with "All good" or a list of what failed.
//
// The bugs it guards against (2026-12-28):
// - The page tabs were cut to "Pat" with nothing showing that the row slides. A cut-off edge must fade, and the
//   current tab must not sit under the fade.
// - The floating Feedback button covered Enemy (Draft) and Community (Tier list). Sideways it sits in the top bar.
//   Upright phones and desktop keep it floating in the corner.
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { createRequire } from "node:module";

const { chromium } = createRequire(import.meta.url)("playwright"); // also finds one installed for the whole computer
const base = (process.argv[2] || "http://localhost:8765").replace(/\/$/, "");
const site = new URL("../public/", import.meta.url);
const pages = ["", ...readdirSync(site).map((d) => d + "/")].filter((d) => {
  const file = new URL(d + "index.html", site);
  return existsSync(file) && readFileSync(file, "utf8").includes('class="tabs"');
});
const fails = [];
const check = (ok, what) => {
  console.log(`${ok ? "ok  " : "FAIL"}  ${what}`);
  if (!ok) fails.push(what);
};
check(pages.length >= 10, `found ${pages.length} pages with the top bar`);

const browser = await chromium.launch();
const open = async (width, height, notch, touch = true) => {
  const page = await browser.newPage({ viewport: { width, height }, isMobile: touch, hasTouch: touch });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Emulation.setSafeAreaInsetsOverride", { insets: { left: notch, right: notch } });
  return page;
};
const look = () => {
  const box = (el) => el.getBoundingClientRect();
  const tabs = document.querySelector(".tabs"),
    row = box(tabs),
    cur = tabs.querySelector('a[aria-current="page"]'),
    fb = document.querySelector(".fb-btn"),
    style = getComputedStyle(tabs),
    faded = style.maskImage !== "none",
    size = (side) => (faded ? parseFloat(style.getPropertyValue(`--fade-${side}`)) : 0),
    left = tabs.scrollLeft > 2,
    right = tabs.scrollLeft + tabs.clientWidth < tabs.scrollWidth - 2;
  const parts = [...tabs.parentNode.children].map(box).filter((b) => b.width);
  return {
    hint: (!left || size("l") > 0) && (!right || size("r") > 0),
    current: !cur || (box(cur).left >= row.left + size("l") - 1 && box(cur).right <= row.right - size("r") + 1),
    inBar: fb ? fb.parentNode === tabs.parentNode && getComputedStyle(fb).position !== "fixed" : null,
    floats: fb ? getComputedStyle(fb).position === "fixed" : null,
    // up to 8px is fine: on narrow phones the tab row is tucked 6px up under the logo's own padding
    overlap: parts.some((a, i) =>
      parts.some(
        (b, j) => i < j && a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 8 && b.top < a.bottom - 8,
      ),
    ),
  };
};

await Promise.all(
  [
    [568, 320, 0],
    [667, 375, 0],
    [693, 320, 47],
    [844, 390, 59],
    [932, 430, 59],
  ].map(async ([width, height, notch]) => {
    const page = await open(width, height, notch);
    for (const path of pages) {
      const name = `/${path} at ${width}x${height}`;
      try {
        await page.goto(`${base}/${path}`, { waitUntil: "load" });
        const got = await page.evaluate(look);
        check(got.hint, `${name}: a cut-off tab row fades`);
        check(got.current, `${name}: the current tab is in clear view`);
        check(!got.overlap, `${name}: nothing in the top bar overlaps`);
        if (path !== "inbox/") check(got.inBar, `${name}: Feedback sits in the top bar, not over the page`);
      } catch (e) {
        check(false, `${name}: opens (${e.message.split("\n")[0]})`);
      }
    }
    await page.close();
  }),
);

// Turning the phone moves the button, and it still opens the form
try {
  const page = await open(390, 844, 0);
  await page.goto(`${base}/draft/`, { waitUntil: "load" });
  check((await page.evaluate(look)).floats, "phone upright: Feedback floats in the corner, as before");
  await page.setViewportSize({ width: 844, height: 390 });
  await page.waitForFunction(() => document.querySelector("nav .fb-btn"), null, { timeout: 3000 }).catch(() => {});
  check((await page.evaluate(look)).inBar, "turned sideways: Feedback moves into the top bar");
  await page.locator(".fb-btn").tap();
  check(await page.locator(".fb-panel").isVisible(), "sideways: tapping it opens the form");
  await page.locator(".fb-x").tap();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForFunction(() => !document.querySelector("nav .fb-btn"), null, { timeout: 3000 }).catch(() => {});
  check((await page.evaluate(look)).floats, "turned back upright: it floats again");
  // A computer with a very short window is not a phone
  const desk = await open(1280, 450, 0, false);
  await desk.goto(`${base}/draft/`, { waitUntil: "load" });
  check((await desk.evaluate(look)).floats, "short desktop window: Feedback floats in the corner, as before");
} catch (e) {
  check(false, `turning the phone (${e.message.split("\n")[0]})`);
}
await browser.close();

console.log(fails.length ? `\n${fails.length} failed:\n- ${fails.join("\n- ")}` : "\nAll good");
process.exit(fails.length ? 1 : 0);
