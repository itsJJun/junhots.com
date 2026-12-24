// Checks the Builds page's "Best maps / Worst maps" row and the "Builds saved before / after this patch" note.
//   node tools/check_builds_extras.mjs                         -> checks the server's save dates (src/build-saved.js)
//   node tools/check_builds_extras.mjs http://localhost:8765   -> also opens the Builds page there (python3 -m http.server
//                                                                8765 -d public) with made-up data. Needs Playwright.
// Prints each check and ends with "All good" or a list of what failed.
import { createRequire } from "node:module";
import { stampSaved } from "../src/build-saved.js";

const fails = [];
const check = (ok, what) => {
  console.log(`${ok ? "ok  " : "FAIL"}  ${what}`);
  if (!ok) fails.push(what);
};
const build = (name, picks = [1, 1, 1, 1, 1, 1, 1], extra = {}) => ({
  name,
  picks,
  alt: ["", "", "", "", "", "", ""],
  good: [],
  with: [],
  note: "",
  ...extra,
});

// ---- save dates (server) ----
{
  const prev = {
    valla: [build("A", undefined, { saved: 100 }), build("B")],
    jaina: [build("J", undefined, { saved: 50 })],
  };
  const next = {
    valla: [build("B"), build("A", undefined, { rec: true }), build("New")], // reordered, A recommended, one new
    jaina: [build("J", [2, 1, 1, 1, 1, 1, 1])], // talents changed
    zeratul: [build("Z", undefined, { saved: 1 })], // a date sent by the page is never trusted (clean() drops it)
  };
  delete next.zeratul[0].saved;
  stampSaved(next, prev, 999);
  check(next.valla[1].saved === 100, "an unchanged build keeps its date, also when moved or marked Recommended");
  check(!("saved" in next.valla[0]), "an unchanged build saved before dates were kept stays without one");
  check(next.valla[2].saved === 999, "a new build gets the save time");
  check(next.jaina[0].saved === 999, "a build with changed talents gets the save time");
  check(next.zeratul[0].saved === 999, "a build for a hero with no earlier builds gets the save time");
  const twins = { valla: [build("A", undefined, { saved: 5 }), build("A")] };
  stampSaved(twins, { valla: [build("A", undefined, { saved: 5 })] }, 7);
  check(twins.valla[0].saved === 5 && twins.valla[1].saved === 7, "two identical builds: only one takes the old date");
  const fromNothing = { valla: [build("A")] };
  stampSaved(fromNothing, null, 3);
  check(fromNothing.valla[0].saved === 3, "works when nothing was stored before");
  const note = { valla: [build("A", undefined, { note: "new note" })] };
  stampSaved(note, { valla: [build("A", undefined, { saved: 1 })] }, 9);
  check(note.valla[0].saved === 9, "a changed note counts as a save");
}

// ---- Builds page ----
const site = process.argv[2];
if (site) {
  // Playwright from this folder, or a global install (require() also looks in NODE_PATH)
  const { chromium } = await import("playwright").catch(() => createRequire(import.meta.url)("playwright"));
  const PATCH_AT = "2026-11-23T18:00:00Z",
    T = Date.parse(PATCH_AT);
  const tierlist = {
    version: 1,
    tiers: ["S", "A", "B", "C", "D"].map((id, color) => ({ id, name: id, color })),
    overall: { valla: "B", jaina: "A", lostvikings: "D", genji: "S", hogger: "A", raynor: "C" },
    maps: {
      "Alterac Pass": { valla: "S", lostvikings: "A", raynor: "B" },
      "Infernal Shrines": { hogger: "S" },
      "Cursed Hollow": { valla: "A", lostvikings: "S", genji: "S", raynor: "B" },
      "Dragon Shire": { valla: "D", lostvikings: "S", raynor: "B" },
      "Towers of Doom": { valla: "", lostvikings: "S", raynor: "B" },
      "Volskaya Foundry": { valla: "B", lostvikings: "S" },
      "Old Removed Map": { valla: "S" },
    },
    // 8 heroes strong against The Lost Vikings: a "Weak against" row too long to sit next to another group
    counters: Object.fromEntries(
      ["abathur", "ana", "anduin", "artanis", "arthas", "auriel", "azmodan", "brightwing"].map((h) => [
        h,
        ["lostvikings"],
      ]),
    ),
    synergy: {},
  };
  const builds = {
    valla: [build("Old", undefined, { saved: T - 864e5 }), build("Fresh", undefined, { saved: T + 864e5 })],
    jaina: [build("Fresh", undefined, { saved: T + 864e5 })],
    genji: [build("Undated")],
    lostvikings: [build("One", undefined, { saved: T - 864e5 })],
  };
  const patch = (hero) => ({
    items: [
      {
        date: PATCH_AT,
        kind: "live",
        title: "Patch",
        url: "https://example.com",
        verdict: "buff",
        changes: [{ name: "", lines: [{ t: "Health increased", d: 1 }] }],
      },
    ],
  });
  const games = {
    games: [
      ...Array.from({ length: 3 }, (_, i) => ({ hero: "valla", map: "Alterac Pass", result: i ? "win" : "loss" })),
      { hero: "valla", map: "Cursed Hollow", result: "win" },
    ],
  };
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.route("**/api/**", (route) => {
    const u = new URL(route.request().url());
    const body =
      u.pathname === "/api/tierlist"
        ? tierlist
        : u.pathname === "/api/builds"
          ? builds
          : u.pathname === "/api/patch-notes"
            ? patch(u.searchParams.get("hero"))
            : u.pathname === "/api/games"
              ? games
              : {};
    route.fulfill({ contentType: "application/json", body: JSON.stringify(body) });
  });
  const open = async (hero) => {
    await page.goto(`${site}/builds/#${hero}`, { waitUntil: "networkidle" });
    await page.waitForTimeout(400);
  };
  const rows = () =>
    page.$$eval("#mu .mug", (gs) =>
      gs
        .filter((g) => g.querySelector(".mapp"))
        .map((g) => ({
          lab: g.querySelector(".lab").textContent,
          maps: [...g.querySelectorAll(".mapp")].map((m) => ({
            text: [...m.children]
              .filter((c) => !c.classList.contains("srt"))
              .map((c) => c.textContent)
              .join(""),
            hidden: m.hidden,
            label: m.querySelector(".srt")?.textContent,
          })),
          more: g.querySelector(".more")?.textContent || "",
        })),
    );
  const saved = () => page.$eval("#patchx", (b) => b.querySelector(".px-saved")?.textContent || "").catch(() => "");

  await open("valla");
  let r = await rows();
  check(
    r[0]?.lab === "Best maps" && r[0].maps.map((m) => m.text).join("|") === "AlteracS|Cursed HollowA",
    "Valla: best maps, biggest gap first",
  );
  check(
    r[1]?.lab === "Worst maps" && r[1].maps.map((m) => m.text).join("|") === "Towers–|Dragon ShireD",
    "Valla: worst maps, unranked map counts lowest",
  );
  check(!JSON.stringify(r).includes("Old Removed"), "a map the map picker doesn't know is left out");
  check(!JSON.stringify(r).includes("Volskaya"), "a map with the same tier as overall is left out");
  check(r[0]?.maps[0].label === "Alterac Pass, S tier on this map", "full map name for screen readers");
  check((await saved()) === "1 of 2 builds older", "Valla: one of two builds saved before the patch");
  await page.hover('.mapp[data-tip="m-Alterac Pass"]');
  const tipA = await page.$eval(".tip", (t) => (t.hidden ? "" : t.textContent));
  check(
    tipA.includes("S tier here") && tipA.includes("B overall") && tipA.includes("Jun here: 2–1"),
    "map hover: tier, overall tier, Jun's record",
  );
  await page.hover('.mapp[data-tip="m-Cursed Hollow"]');
  const tipC = await page.$eval(".tip", (t) => (t.hidden ? "" : t.textContent));
  check(tipC && !tipC.includes("Jun here"), "map hover: no record under 3 games");
  await page.hover(".px-saved");
  const tipS = await page.$eval(".tip", (t) => (t.hidden ? "" : t.textContent));
  check(
    tipS.includes("Old saved") && tipS.includes("before") && tipS.includes("Fresh saved"),
    "saved hover lists each build",
  );

  await open("lostvikings");
  const fit = await page.evaluate(() => {
    const mu = document.querySelector("#mu"),
      right = mu.getBoundingClientRect().right;
    return {
      stack: mu.classList.contains("stack"),
      over:
        Math.max(...[...mu.querySelectorAll("img, .mapp, .more")].map((e) => e.getBoundingClientRect().right)) - right,
    };
  });
  check(
    fit.stack && fit.over <= 1,
    `long matchup rows stack instead of pairing, nothing past the column (${Math.round(fit.over)}px)`,
  );
  r = await rows();
  check(r.length === 1 && r[0].maps.length === 5, "Lost Vikings: one row with five maps");
  check(r[0].maps.filter((m) => !m.hidden).length === 3 && r[0].more === "+2", "more than 4 maps: 3 shown and +2");
  check((await saved()) === "Build older than patch", "one build saved before the patch");

  await open("hogger");
  r = await rows();
  check(
    r.length === 1 && r[0].lab === "Best map" && r[0].maps[0].text === "ShrinesS",
    "one map: 'Best map', short name",
  );
  check((await saved()) === "", "no builds: no note");

  await open("raynor");
  r = await rows();
  check(r[0]?.maps.length === 4 && r[0].maps.every((m) => !m.hidden) && !r[0].more, "exactly 4 maps: all shown, no +N");

  await open("jaina");
  check((await rows()).length === 0, "Jaina: no map tiers, no maps row");
  check((await saved()) === "Build newer than patch", "Jaina: build saved after the patch");

  await open("genji");
  check((await rows()).length === 0, "Genji: S overall and S on a map, nothing to show");
  check((await saved()) === "", "builds without a save date: no note");

  // what a screen reader hears: the full map name and tier, not the short name
  await open("valla");
  const heard = await page.locator("#mu").ariaSnapshot();
  check(
    heard.includes("Alterac Pass, S tier on this map") && !/\bAlterac S\b/.test(heard),
    "screen readers hear the full map name and tier",
  );
  // an opened ability sits right under the abilities, even next to a tall matchup column, and the matchups stay put
  const muTop = () => page.evaluate(() => document.querySelector("#mu").getBoundingClientRect().top);
  const before = await muTop();
  check(!(await page.$eval("#mu", (m) => m.classList.contains("stack"))), "short matchup rows sit in pairs");
  await page.click(".ab");
  check(Math.abs((await muTop()) - before) < 1, "matchups don't move when an ability opens");
  const gap = await page.evaluate(
    () =>
      document.querySelector("#abinfo").getBoundingClientRect().top -
      document.querySelector(".abrow").getBoundingClientRect().bottom,
  );
  check(gap >= 0 && gap < 60, `ability info right under the abilities (gap ${Math.round(gap)}px)`);

  await page.setViewportSize({ width: 390, height: 844 });
  await open("valla");
  const over = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
  check(!over, "phone: nothing wider than the screen");
  check(!errors.length, "no page errors" + (errors.length ? ": " + errors.join("; ") : ""));
  await browser.close();
}

console.log(fails.length ? `\n${fails.length} failed:\n- ${fails.join("\n- ")}` : "\nAll good");
process.exit(fails.length ? 1 : 0);
