// Checks the site's top bar on phones turned sideways (short, wide touch screens), in Chromium.
//   node tools/check_sideways_phone.mjs http://localhost:8765  (serve it first: python3 -m http.server 8765 -d public)
//   node tools/check_sideways_phone.mjs https://junhots.com    -> same, on the live site
// Prints each check and ends with "All good" or a list of what failed.
//
// The bugs it guards against (2026-12-28):
// - The page tabs were cut to "Pat" with nothing showing that the row slides. A cut-off edge must fade, and the
//   current tab must not sit under the fade. Also after turning the phone with the page open, and while Jun is live
//   (the Twitch button is wider then): the first fix missed both.
// - The floating Feedback button covered Enemy (Draft) and Community (Tier list). Sideways it sits in the top bar.
//   Upright phones and desktop keep it floating in the corner.
// - Pages must not be wider than the screen (Draft was 50px too wide on a small phone), and Draft's ban and pick
//   chips must end inside their card.
// - In the open Feedback form, Send must be in view, also with a long message and an error showing, and the error
//   must not hide behind the row with Send (the first fix did that). The text boxes need letters of at least 16px, or
//   iPhones zoom the page in. Nothing is ever sent: the check answers for the server.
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
const open = async (width, height, notch, touch = true, live = false) => {
  const page = await browser.newPage({ viewport: { width, height }, isMobile: touch, hasTouch: touch });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Emulation.setSafeAreaInsetsOverride", { insets: { left: notch, right: notch } });
  if (live)
    await page.route("**/api/media", (r) =>
      r.fulfill({ json: { twitch: { live: true, channel: "junhots_", title: "Ranked" } } }),
    );
  return page;
};
const look = () => {
  scrollTo(0, 0); // Backups and the inbox jump to their password box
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
  const icons = [".qk", ".fb-btn", ".nav-live"].map((q) => tabs.parentNode.querySelector(q)).filter(Boolean);
  const taps = icons.slice(0, -1).every((el) => {
    const b = box(el),
      at = (dy) => el.contains(document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2 + dy));
    return at(-20) && at(20);
  });
  return {
    together: icons.every((el, i) => !i || box(el).left - box(icons[i - 1]).right <= 24),
    taps,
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

// The bar can be changing at the very moment it is measured ("Twitch" grows to "Live now" when the answer comes), so
// look again for up to 3 seconds. A fade that stays missing still fails.
const settled = async (page) => {
  for (let tries = 0; ; tries++) {
    const got = await page.evaluate(look);
    if ((got.hint && got.current && got.together && got.taps && !got.overlap) || tries === 30) return got;
    await page.waitForTimeout(100);
  }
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
        const got = await settled(page);
        check(got.hint, `${name}: a cut-off tab row fades`);
        check(got.current, `${name}: the current tab is in clear view`);
        check(!got.overlap, `${name}: nothing in the top bar overlaps`);
        if (path !== "inbox/") check(got.together, `${name}: search, Feedback and Twitch sit together`);
        check(got.taps, `${name}: search and Feedback are big enough to tap`);
        const wide = await page.evaluate(() => document.documentElement.scrollWidth);
        check(wide <= width, `${name}: the page is no wider than the screen (${wide})`);
        if (path === "draft/") {
          await page.waitForSelector(".order .st");
          const out = await page.evaluate(() => {
            const card = document.querySelector(".order"),
              edge = card.getBoundingClientRect().right - parseFloat(getComputedStyle(card).paddingRight);
            return [...card.querySelectorAll(".st")].filter((el) => el.getBoundingClientRect().right > edge).length;
          });
          check(!out, `${name}: the ban and pick chips stay inside their card`);
        }
        if (path !== "inbox/") check(got.inBar, `${name}: Feedback sits in the top bar, not over the page`);
      } catch (e) {
        check(false, `${name}: opens (${e.message.split("\n")[0]})`);
      }
    }
    await page.close();
  }),
);

// The Feedback form
await Promise.all(
  [
    [568, 320, 0],
    [667, 331, 0],
    [844, 390, 59],
    [390, 700, 0],
  ].map(async ([width, height, notch]) => {
    const name = `Feedback form at ${width}x${height}`;
    try {
      const page = await open(width, height, notch);
      await page.route("**/api/feedback*", (r) =>
        r.fulfill(r.request().method() === "POST" ? { status: 500, json: { error: "Test error" } } : { json: {} }),
      );
      await page.goto(`${base}/draft/`, { waitUntil: "load" });
      await page.locator(".fb-btn").tap();
      const send = () =>
        page.evaluate(() => {
          const b = document.querySelector(".fb-send").getBoundingClientRect();
          const on = (y) => document.elementFromPoint(b.left + b.width / 2, y)?.closest(".fb-send");
          return b.right <= innerWidth && !!on(b.top + 3) && !!on(b.bottom - 3);
        });
      await page.waitForTimeout(300);
      check(await send(), `${name}: Send is in view`);
      const small = await page.evaluate(
        () =>
          [...document.querySelectorAll(".fb-panel textarea, .fb-panel input:not(.fb-trap)")].filter(
            (el) => parseFloat(getComputedStyle(el).fontSize) < 16,
          ).length,
      );
      check(!small, `${name}: the text boxes don't make iPhones zoom in`);
      await page.locator(".fb-panel textarea").fill("A long message. ".repeat(80));
      await page.locator(".fb-send").tap();
      await page.locator(".fb-err").waitFor({ timeout: 5000 });
      check(await send(), `${name}: Send is still in view with a long message and an error`);
      const seen = await page.evaluate(() => {
        const err = document.querySelector(".fb-err"),
          b = err.getBoundingClientRect();
        return [b.top + 2, b.bottom - 2].every((y) => document.elementFromPoint(b.left + 10, y) === err);
      });
      check(seen, `${name}: the error can be read`);
      await page.close();
    } catch (e) {
      check(false, `${name}: works (${e.message.split("\n")[0]})`);
    }
  }),
);

// The page is open upright, then the phone is turned; and the same with Jun live
await Promise.all(
  [
    [667, 375, 0],
    [852, 393, 59],
    [932, 430, 59],
  ].flatMap(([width, height, notch]) =>
    [false, true].map(async (live) => {
      const page = await open(390, 700, notch, true, live);
      for (const path of ["", "patch-notes/", "tierlist-maker/", "overlay/"]) {
        const name = `/${path} turned to ${width}x${height}${live ? ", live" : ""}`;
        try {
          await page.setViewportSize({ width: 390, height: 700 });
          await page.goto(`${base}/${path}`, { waitUntil: "load" });
          if (live) await page.waitForSelector(".nav-live.on", { timeout: 20000 });
          await page.setViewportSize({ width, height });
          await page.waitForSelector("nav .fb-btn", { timeout: 20000 });
          const got = await settled(page);
          check(got.hint, `${name}: a cut-off tab row fades`);
          check(got.current, `${name}: the current tab is in clear view`);
          check(!got.overlap && got.together, `${name}: the top bar is tidy`);
        } catch (e) {
          check(false, `${name}: works (${e.message.split("\n")[0]})`);
        }
      }
      await page.close();
    }),
  ),
);

// Turning the phone moves the button, and it still opens the form
try {
  const page = await open(390, 844, 0);
  await page.goto(`${base}/draft/`, { waitUntil: "load" });
  check((await page.evaluate(look)).floats, "phone upright: Feedback floats in the corner, as before");
  await page.setViewportSize({ width: 844, height: 390 });
  await page.waitForFunction(() => document.querySelector("nav .fb-btn"), null, { timeout: 20000 }).catch(() => {});
  check((await page.evaluate(look)).inBar, "turned sideways: Feedback moves into the top bar");
  await page.locator(".fb-btn").tap();
  check(await page.locator(".fb-panel").isVisible(), "sideways: tapping it opens the form");
  await page.locator(".fb-x").tap();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForFunction(() => !document.querySelector("nav .fb-btn"), null, { timeout: 20000 }).catch(() => {});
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
