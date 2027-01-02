// Checks the Map under a game card (public/kill-map.js): where every hero died in a game.
//   node tools/check_kill_map.mjs                         -> checks the drawings and that the server keeps the places
//   node tools/check_kill_map.mjs http://localhost:8765   -> also opens made-up games' Maps there (python3 -m http.server
//                                                            8765 -d public), on a computer and a phone. Needs Playwright.
// Prints each check and ends with "All good" or a list of what failed.
import { readFileSync, readdirSync } from "node:fs";
import { createRequire, registerHooks } from "node:module";

const fails = [];
const check = (ok, what) => {
  console.log(`${ok ? "ok  " : "FAIL"}  ${what}`);
  if (!ok) fails.push(what);
};
const PUBLIC = new URL("../public/", import.meta.url);

// ---- the drawings ----
{
  const files = readdirSync(new URL("data/kill-maps/", PUBLIC)).map((f) => f.replace(/\.json$/, ""));
  const listed = readFileSync(new URL("games.js", PUBLIC), "utf8")
    .match(/KILL_MAPS = new Set\(\s*"([^"]+)"/)[1]
    .split(" ");
  check(
    files.sort().join() === listed.sort().join(),
    "KILL_MAPS in games.js names exactly the maps that have a drawing",
  );
  const bad = files.filter((f) => {
    const m = JSON.parse(readFileSync(new URL(`data/kill-maps/${f}.json`, PUBLIC), "utf8"));
    const inside = ([x, y]) => x > m.x0 && x < m.x1 && y > m.y0 && y < m.y1;
    const cores = m.buildings.filter((b) => b[0] === "core").map((b) => b[1]);
    return !(
      m.outline && m.ground && m.lanes && cores.sort().join() === "1,2" &&
      m.buildings.every((b) => inside(b.slice(2))) && m.camps.every(inside) && m.objective.every(inside)
    ); // prettier-ignore
  });
  check(!bad.length, `every drawing has ground, lanes, two cores, and nothing outside its edges ${bad}`);
}

// ---- the real pictures ----
const PICTURES = Function(
  `return ${readFileSync(new URL("kill-map.js", PUBLIC), "utf8").match(/const PICTURES = (\{[\s\S]*?\n\});?/)[1]}`,
)();
{
  const have = readdirSync(new URL("img/kill-maps/", PUBLIC)).sort(),
    want = Object.keys(PICTURES).flatMap((m) => [`${m}-l.webp`, `${m}-s.webp`, `${m}.webp`]);
  check(
    have.join() === want.sort().join(),
    "PICTURES in kill-map.js names exactly the maps that have all three pictures",
  );
  const MOST = { "": [1800, 450], "-s": [960, 130], "-l": [0, 1400] }; // pixels across, KB
  const bad = Object.entries(PICTURES).filter(([m, [play, [x0, y0, x1, y1], big]]) => {
    const d = JSON.parse(readFileSync(new URL(`data/kill-maps/${m}.json`, PUBLIC), "utf8"));
    const shape = Object.entries(MOST).every(([end, [wide, kb]]) => {
      const b = readFileSync(new URL(`img/kill-maps/${m}${end}.webp`, PUBLIC)), // WebP with see-through parts: VP8X
        [w, h] = [b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1];
      return w === (wide || big) && Math.abs(w / h - (x1 - x0) / (y1 - y0)) < 0.01 && b.length < kb * 1024;
    });
    // AROUND and SIDES in make_kill_pictures.py
    const around = [d.y0 - play[1], play[3] - d.y1].every((n) => n >= 0 && n <= 9),
      sides = [d.x0 - play[0], play[2] - d.x1].every((n) => n >= 9 && n <= 25);
    return !(shape && around && sides);
  });
  check(!bad.length, `every picture is small and is cut to the edges kill-map.js thinks it is ${bad.map(([m]) => m)}`);
}

// ---- made-up games ----
const ALLY = ["jaina", "muradin", "valla", "uther", "lostvikings"],
  ENEMY = ["zagara", "illidan", "diablo", "murky", "rehgar"];
const line = (k, d, a) => ({ k, d, a, hd: 1000, siege: 1000, heal: 0, taken: 1000, xp: 1000, t: "1111111" });
const game = (n, map, k, more = {}) => ({
  id: `${1798850000 - n * 14400}-jaina`,
  hero: "jaina",
  map,
  result: "win",
  at: (1798850000 - n * 14400 + 1200) * 1000,
  len: 1200,
  ally: ALLY,
  enemy: ENEMY,
  lvl: [20, 18],
  me: line(1, 1, 1),
  pl: Object.fromEntries([...ALLY, ...ENEMY].map((h) => [h, h === "jaina" ? line(1, 1, 1) : line(0, 1, 0)])),
  tl: { xp: [[1, 1]], lv: { a: [0], e: [0] }, k, s: [], c: [], end: 1160, tm: 1, go: 1798850040 - n * 14400, ...more },
});
const SPOT = [100, 110];
const GAMES = [
  game(0, "Sky Temple", [
    [60, "zagara", "e", ["jaina", "valla"], ...SPOT],
    [75, "illidan", "e", ["jaina"], ...SPOT],
    [300, "jaina", "a", ["illidan", "diablo"], 150.4, 60],
    [301, "uther", "a", ["illidan"], 151, 61],
  ]),
  game(1, "Sky Temple", [[60, "zagara", "e", ["jaina"]]]), // sent before games said where
  game(2, "Warhead Junction", [[60, "zagara", "e", ["jaina"], ...SPOT]]), // no drawing of this map
  // Everyone in one spot, most of them the Vikings
  game(3, "Haunted Mines", Array.from({ length: 60 }, (_, i) => [i * 19, i % 2 ? "lostvikings" : "murky", i % 2 ? "a" : "e", ["jaina"], 120, 60])),
  game(4, "Cursed Hollow", [[60, "zagara", "e", ["valla"], ...SPOT]]), // jaina did nothing
  game(5, "Silver City", [[60, "zagara", "e", ["jaina"], ...SPOT]]), // one lane: only a drawing
]; // prettier-ignore

// ---- the server keeps the places ----
let stored;
{
  registerHooks({
    resolve: (name, about, next) =>
      name.startsWith("cloudflare:")
        ? { url: "data:text/javascript,export class DurableObject{}", shortCircuit: true }
        : next(name, about),
  });
  const { timingSafeEqual } = await import("node:crypto");
  crypto.subtle.timingSafeEqual ||= (a, b) => timingSafeEqual(Buffer.from(a), Buffer.from(b));
  const worker = (await import("../src/worker.js")).default;
  const kv = new Map();
  const env = {
    ADMIN_PASSWORD: "x",
    BUILDS: {
      get: async (k) => kv.get(k) ?? null,
      put: async (k, v) => void kv.set(k, v),
      delete: async (k) => void kv.delete(k),
    },
  };
  const ask = async (path, games) =>
    (
      await worker.fetch(
        new Request("https://junhots.com/api/games" + path, {
          method: games ? "POST" : "GET",
          headers: { authorization: "Bearer x" },
          body: games && JSON.stringify({ games }),
        }),
        env,
        { waitUntil() {} },
      )
    ).json();
  const old = structuredClone(GAMES[0]);
  old.id = "1798850033-jaina"; // sent live by an older overlay, a moment later than the replay says
  old.tl.k = old.tl.k.map((k) => k.slice(0, 4));
  delete old.tl.go;
  await ask("", [old]);
  check(!(await ask("")).games[0].hkm, "a game without places has no Map");
  const broken = game(6, "Sky Temple", [[60, "zagara", "e", ["jaina"], "1<b>", 5], [61, "zagara", "e", [], -4, 1e9], [62, "zagara", "e", [], null, null]], { go: "soon", tm: 9 }); // prettier-ignore
  await ask("", [...GAMES, broken]);
  const { games } = await ask("");
  check(games.length === 7, `importing the same game again keeps one copy (${games.length} of 7)`);
  check(games[0].hkm === 1, "the copy that says where wins over the one that doesn't");
  stored = { games, lines: {} };
  for (const g of games) stored.lines[g.id] = await ask(`?players=${g.id}`);
  check(
    JSON.stringify(stored.lines[GAMES[0].id].tl) === JSON.stringify(GAMES[0].tl),
    "places, team and start time come back as sent",
  );
  const back = structuredClone(GAMES[0]);
  back.tl.k = back.tl.k.map((k) => k.slice(0, 4));
  await ask("", [back]);
  const after = await ask(`?players=${back.id}`);
  check(
    (await ask("")).games[0].hkm && after.tl.k[0].length === 6,
    "an older overlay sending a game again keeps its Map",
  );
  const b = stored.lines[broken.id].tl;
  check(b.k.every((k) => k.length === 4) && !b.go && !b.tm, "places that make no sense are left out, the deaths stay");
}

// ---- the page ----
const site = process.argv[2]?.replace(/\/$/, "");
if (site) {
  let playwright;
  try {
    playwright = createRequire(import.meta.url)("playwright");
  } catch {
    playwright = createRequire("/opt/node22/lib/node_modules/")("playwright");
  }
  const browser = await playwright.chromium.launch();
  const vods = { vods: [{ id: "123", start: (1798850000 - 600) * 1000, dur: 7200 }] };
  await Promise.all(
    [
      ["computer", { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 }],
      ["phone", { viewport: { width: 360, height: 780 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true }],
    ].map(async ([where, size]) => {
      const page = await browser.newPage(size),
        errors = [];
      let sendVideos, sendDrawing, sendPicture;
      const videos = new Promise((ok) => (sendVideos = ok)),
        drawing = new Promise((ok) => (sendDrawing = ok)),
        picture = new Promise((ok) => (sendPicture = ok));
      const pictures = [];
      await page.route("**/img/kill-maps/*", (r) => {
        const file = r.request().url().split("/").pop();
        pictures.push(file);
        if (file.startsWith("haunted")) return r.abort();
        return file.startsWith("sky") ? picture.then(() => r.continue()) : r.continue();
      });
      await page.route("**/kill-maps/sky-temple.json", (r) => drawing.then(() => r.continue()));
      page.on("pageerror", (e) => errors.push(e.message));
      await page.route("**/api/**", (r) => {
        const url = new URL(r.request().url()),
          one = url.searchParams.get("players");
        if (url.pathname === "/api/games")
          return r.fulfill({ json: one ? stored.lines[one] : { games: stored.games } });
        if (url.pathname === "/api/vods") return videos.then(() => r.fulfill({ json: vods }));
        return r.fulfill({ status: 404, json: {} });
      });
      await page.goto(site + "/games/");
      const open = async (i) => {
        await page.locator("#list .row").nth(i).click();
        return page.locator("#list .row").nth(i).locator("xpath=following-sibling::*[1]");
      };
      const say = (ok, what) => check(ok, `${where}: ${what}`);
      const map = (card) => card.locator('button[data-v="km"]');

      // Everything slow: the drawing and the list of videos come after someone has already clicked around
      const a = await open(0);
      await map(a).click();
      await a.locator(".gc-sorry", { hasText: "Loading" }).waitFor();
      await map(a).click();
      say(await a.locator(".gc-sb").isHidden(), "a second click while it loads closes it");
      await map(a).click();
      await a.locator('.gc-p[data-h="uther"]').click();
      sendDrawing();
      await a.locator(".km-m").first().waitFor();
      say((await a.locator(".km-m").count()) === 1, "a hero clicked while it loads is the one it shows");
      say((await a.locator(".km-list a").count()) === 0, "no video links before the videos are known");
      sendVideos();
      await a.locator(".km-list a").first().waitFor();
      say((await a.locator(".km-m").count()) === 1, "the videos coming in late add links and close nothing");
      await a.locator('.gc-p[data-h="jaina"]').click();
      say((await a.locator(".km-m").count()) === 3, "Jaina's two takedowns and her death, not Uther's");
      say(/2\s+takedowns\s+1\s+death/.test(await a.locator(".km-n").innerText()), "the count is the scoreboard's");
      const put = await a.locator(".km-map").evaluate((el) => {
        const r = el.getBoundingClientRect(),
          f = [...el.querySelectorAll(".km-m")].map((m) => m.getBoundingClientRect());
        return { w: r.width, h: r.height, f: f.map((m) => [m.x + m.width / 2 - r.x, m.y + m.height / 2 - r.y]) };
      });
      const [x0, y0, x1, y1] = PICTURES["sky-temple"][0],
        ground = JSON.parse(readFileSync(new URL("data/kill-maps/sky-temple.json", PUBLIC), "utf8")),
        snug = put.w < 600 ? (ground.x1 - ground.x0 + 18) / (x1 - x0) : 1, // as in fit()
        unit = Math.min(put.w / snug / (x1 - x0), put.h / (y1 - y0)),
        half = (ground.x0 + ground.x1) / 2;
      const px =
          put.w / unit < x1 - x0 ? put.w / 2 + (150.4 - half) * unit : put.w / 2 + (150.4 - (x0 + x1) / 2) * unit,
        py = put.h / 2 + ((y0 + y1) / 2 - 60) * unit;
      say(Math.hypot(put.f[2][0] - px, put.f[2][1] - py) < 1, "her face sits where she died");
      say(
        Math.hypot(put.f[0][0] - put.f[1][0], put.f[0][1] - put.f[1][1]) > 12,
        "two deaths in one spot show side by side",
      );
      // The picture is stuck: first its dark shape, then the drawing. Then it comes after all, and nothing moves.
      const shown = (card) =>
        card.evaluate((el) => {
          const on = (s) => [...el.querySelectorAll(s)].some((n) => getComputedStyle(n).visibility === "visible");
          return [".gr .w", ".km-real", ".fo rect", ".gr circle"].map((s) => +on(s)).join("");
        });
      const inCard = () =>
          a.evaluate((el) =>
            [".km-map", ".km-strip", ".km-side"].map((s) => {
              const r = el.querySelector(s).getBoundingClientRect();
              return [r.x, r.y - el.getBoundingClientRect().y, r.width, r.height].map(Math.round);
            }),
          ),
        was = await inCard();
      await a.locator(".gr .w").waitFor();
      say((await shown(a)) === "1010", "a slow picture: the drawing shows in the meantime");
      sendPicture();
      await a.locator(".km.set").waitFor();
      say((await shown(a)) === "0110", "then the real battleground takes its place");
      const now = await inCard();
      say(JSON.stringify(now) === JSON.stringify(was), "and nothing moves");
      await page.setViewportSize({ width: size.viewport.height, height: size.viewport.width });
      await page.waitForTimeout(300);
      say(pictures.length === 1 && (await shown(a)) === "0110", "turning the phone keeps the picture it has");
      await page.setViewportSize(size.viewport);
      await page.waitForTimeout(300);
      await a.locator(".km-m").nth(2).click();
      // The strip: two deaths 15 seconds apart are 4 pixels apart on a phone
      const opened = async (i) => {
        await a.locator(".km-ts").scrollIntoViewIfNeeded();
        const r = await a.locator(".km-ts i").nth(i).boundingBox();
        await page.mouse.click(r.x + r.width / 2, r.y + r.height / 2);
        return a.locator(".km-pop p").innerText();
      };
      say(
        /Zagara\s+1:00/.test(await opened(0)) && /Illidan\s+1:15/.test(await opened(1)),
        "the strip opens the mark it is clicked on, also close together",
      );
      await a.locator(".km-m").nth(2).click();
      const link = a.locator(".km-pop a");
      // 300 s of game clock after the gates, 8 s early: 640 + 295.2 - 8 = 927 s into the stream
      say(
        (await link.getAttribute("href")) === "https://www.twitch.tv/videos/123?t=0h15m27s",
        "the video link is that moment",
      );
      const box = await a.locator(".km-pop").boundingBox();
      say(box.x >= 0 && box.x + box.width <= size.viewport.width, "the moment's box stays on the screen");
      await a.locator(".km-row").nth(0).click();
      say(
        (await a.locator(".km-pop").isVisible()) === (where === "computer"),
        "from the list, a phone only lights the map",
      );
      await a.locator('[data-s="all"]').click();
      say(
        (await a.locator(".km-m").count()) === 4 && (await a.locator(".km-pop").isHidden()),
        "Everyone shows all four",
      );
      await a.locator('.gc-p[data-h="uther"]').click();
      await a.locator('[data-s="one"]', { hasText: "Uther" }).click();
      say((await a.locator(".km-m").count()) === 1, "clicking Uther shows his");
      await a.locator('button[data-v="tl"]').click();
      await a.locator(".tl").waitFor();
      say((await a.locator(".km").count()) === 0, "the Timeline replaces it");
      await map(a).click();
      await a.locator(".km").waitFor();
      await map(a).click();
      say(await a.locator(".gc-sb").isHidden(), "the button closes it again");

      say((await map(await open(1)).count()) === 0, "a game sent before has no Map button");
      say((await map(await open(2)).count()) === 0, "a map without a drawing has no Map button");
      const mines = await open(3);
      await map(mines).click();
      await mines.locator(".km-m").first().waitFor();
      say(
        /every death shows here/.test(await mines.locator(".km-note").innerText()),
        "Vikings and Murky: says why there are more",
      );
      const missed = await mines.evaluate(
        (el) =>
          [...el.querySelectorAll(".km-m")].filter((m) => {
            const r = m.getBoundingClientRect(),
              at = { bubbles: true, clientX: r.x + r.width / 2, clientY: r.y + r.height / 2 };
            el.querySelector(".km-map").dispatchEvent(new MouseEvent("click", at));
            const ok = m.classList.contains("on");
            if (ok) el.querySelector(".km-list .on .km-row").click();
            return !ok;
          }).length,
      );
      say(!missed, `in a crowd, a tap opens the death it is on (${missed} missed)`);
      await mines.locator(".gr .w").waitFor();
      say((await shown(mines)) === "1010", "a picture that won't load: the drawing stays");
      const none = await open(4);
      await map(none).click();
      await none.locator(".km-none").waitFor();
      say(true, "a hero with nothing says so");
      const oneLane = await open(5);
      await map(oneLane).click();
      await oneLane.locator(".km-m").first().waitFor();
      say((await shown(oneLane)) === "1011", "a one-lane map has no real picture and shows its drawing at once");
      say(!pictures.some((f) => f.includes("-l")), "the big picture isn't fetched before someone zooms");
      say(
        pictures.every((f) => f.includes("-s.webp") === (where === "phone")) &&
          !pictures.some((f) => f.includes("silver")),
        `only the ${where}'s size is fetched, and only for maps that have one (${pictures.join(" ")})`,
      );
      // The last card of a page: while its map is the full screen the page is shorter, and must come back to the same place
      await page.evaluate(() => scrollTo(0, 1e6));
      await page.waitForTimeout(300);
      const low = await page.evaluate(() => scrollY);
      await oneLane.locator(".km-full").evaluate((el) => el.click()); // Playwright would scroll to it
      await page.waitForTimeout(200);
      await oneLane.locator(".km-full").evaluate((el) => el.click());
      await page.waitForTimeout(200);
      const back = await page.evaluate(() => scrollY);
      say(back === low, `closing the full screen leaves the page where it was (${low}, ${back})`);

      // ---- closer and further ----
      await map(a).click();
      await a.locator(".km.set").waitFor();
      await a.locator('[data-s="all"]').click();
      await a.locator(".km-map").evaluate((el) => scrollTo(0, el.getBoundingClientRect().top + scrollY - 120));
      const look = () =>
          a.evaluate((el) => {
            const r = (n) => n.getBoundingClientRect(),
              f = [...el.querySelectorAll(".km-m")].map(r),
              m = r(el.querySelector(".km-map"));
            return {
              wide: r(el.querySelector(".km-w")).width,
              left: r(el.querySelector(".km-w")).x - m.x,
              face: Math.min(...f.map((m) => m.width)), // one may be lit up, and bigger
              apart: Math.hypot(f[0].x - f[3].x, f[0].y - f[3].y),
              fort: r(el.querySelector(".fo rect.a")).width,
              open: el.querySelectorAll(".km-m.on").length,
              page: scrollY,
              frame: [m.x, m.y, m.width, m.height],
            };
          }),
        rest = () => page.waitForTimeout(450);
      const flat = await look(),
        [fx, fy, fw, fh] = flat.frame,
        mid = [fx + fw / 2, fy + fh / 2];
      const big = (n) => pictures.filter((f) => f === "sky-temple-l.webp").length === n;
      say(big(0), "Everyone doesn't fetch the big picture either");
      const cdp = await page.context().newCDPSession(page),
        touch = (type, ...points) =>
          cdp.send("Input.dispatchTouchEvent", { type, touchPoints: points.map(([x, y], id) => ({ x, y, id })) }),
        pinch = async (from, to, [x, y] = mid) => {
          // a pixel at a time: fingers never jump
          await touch("touchStart", [x - from, y], [x + from, y]);
          for (let i = 1; i <= 45; i++) {
            const d = from + ((to - from) * i) / 45;
            await touch("touchMove", [x - d, y], [x + d, y]);
          }
          await touch("touchEnd");
        },
        swipe = async ([x, y], dx, dy) => {
          await touch("touchStart", [x, y]);
          for (let i = 1; i <= 8; i++) await touch("touchMove", [x + (dx * i) / 8, y + (dy * i) / 8]);
          await touch("touchEnd");
          await rest();
        };
      if (where === "computer") {
        await page.mouse.move(...mid);
        await page.mouse.wheel(0, 120);
        await rest();
        const t = await look();
        say(t.wide === flat.wide && t.page > flat.page, "the wheel over the map scrolls the page");
        await page.mouse.wheel(0, -120);
        await rest();
        await page.keyboard.down("Control");
        for (let i = 0; i < 3; i++) await page.mouse.wheel(0, -120);
        await page.keyboard.up("Control");
      } else {
        await swipe([fx + fw / 2, fy + fh - 20], 0, -90);
        const t = await look();
        say(t.wide === flat.wide && t.page > flat.page, "a finger on the map scrolls the page");
        // (the page may still be rolling on)
        await page.waitForFunction((y) => scrollY === y || void scrollTo(0, y), flat.page, { polling: 200 });
        await rest();
        await page.evaluate((y) => scrollTo(0, y), flat.page);
        await rest();
        await pinch(30, 75);
      }
      await rest();
      const near = await look();
      say(
        near.wide > flat.wide * 1.5 && near.page === flat.page,
        `Ctrl and the wheel, or two fingers, zoom the map only (${near.wide / flat.wide}, page ${flat.page} ${near.page})`,
      );
      say(
        near.face < flat.face * 1.4 && near.fort < flat.fort * 1.1 && near.apart > flat.apart * 1.4,
        `the faces hardly grow, and are further apart (${near.face} px)`,
      );
      say(big(1), "the big picture is fetched once, on the first zoom");
      if (where === "computer") {
        // from a face: the browser would drag its picture
        const f = await a.evaluate((el) => {
          const m = el.querySelector(".km-map").getBoundingClientRect(),
            r = [...el.querySelectorAll(".km-m")]
              .map((n) => n.getBoundingClientRect())
              .find((r) => r.x > m.x + 40 && r.right < m.right - 120 && r.y > m.y + 60 && r.bottom < m.bottom - 100);
          return r && [r.x + 12, r.y + 12];
        });
        say(f, "a face to drag from is in view");
        const [x, y] = f || mid;
        await page.mouse.move(x, y);
        await page.mouse.down();
        await page.mouse.move(x + 60, y + 20, { steps: 5 });
        await page.mouse.up();
      } else {
        const [x, y] = mid;
        await touch("touchStart", [x - 40, y], [x + 40, y]);
        for (let i = 1; i <= 6; i++) await touch("touchMove", [x - 40 + i * 10, y], [x + 40 + i * 10, y]);
        await touch("touchEnd");
      }
      await rest();
      const moved = await look();
      say(
        Math.abs(moved.left - near.left - 60) < 12 && Math.abs(moved.wide - near.wide) < 8 && !moved.open,
        "dragging moves the map and opens nothing",
      );
      // A moment out of sight comes into view when it is opened from the list
      await a.locator(".km-full").click();
      await rest();
      for (let i = 0; i < 8; i++)
        if (await a.locator('[data-z="1"]').isEnabled()) (await a.locator('[data-z="1"]').click(), await rest());
      const close = await look();
      if (where === "phone") {
        const [x, y, w, h] = close.frame;
        await swipe([x + w / 2, y + h / 2], 70, 30);
        const went = (await look()).left - close.left;
        say(Math.abs(went - 70) < 12, `on the full screen one finger moves the map (${Math.round(went)} of 70 px)`);
      }
      const sharp =
        (PICTURES["sky-temple"][2] / (PICTURES["sky-temple"][1][2] - PICTURES["sky-temple"][1][0])) * (x1 - x0);
      say(Math.abs(close.wide * 1.5 - sharp) < 4, "the closest is where the picture stops being sharp");
      const seen = [];
      for (let i = 0; i < 4; i++) {
        await a.locator(".km-row").nth(i).click();
        await rest();
        seen.push(
          await a.evaluate((el) => {
            const m = el.querySelector(".km-map").getBoundingClientRect(),
              f = el.querySelector(".km-m.on").getBoundingClientRect();
            return f.x >= m.x && f.right <= m.right && f.y >= m.y && f.bottom <= m.bottom;
          }),
        );
      }
      say(seen.every(Boolean), `opening a moment brings it into view (${seen})`);
      const over = await page.evaluate(() => {
        const k = document.querySelector(".km.full").getBoundingClientRect();
        return [k.x, k.y, innerWidth - k.right, innerHeight - k.bottom].join();
      });
      say(over === "0,0,0,0", `the full screen covers everything (${over})`);
      await page.keyboard.press("Escape");
      await rest();
      say((await a.locator(".km.full").count()) === 1 && !(await look()).open, "Escape closes the moment first");
      await page.keyboard.press("Escape");
      await rest();
      const again = await look();
      say(
        (await a.locator(".km.full").count()) === 0 && again.wide === flat.wide && again.page === flat.page,
        "then the full screen, and the page is as it was",
      );
      say(await a.locator(".km-full").evaluate((el) => el === document.activeElement), "with the button still chosen");
      say(big(1), "the big picture isn't fetched again");
      // Opened low on the screen, then the phone is turned: that far down, the other screen has already ended
      const push = () => a.locator(".km-full").evaluate((el) => el.click());
      await a.locator(".km-map").evaluate((el) => scrollBy(0, el.getBoundingClientRect().top - innerHeight * 0.7));
      await rest();
      await push();
      await page.setViewportSize({ width: size.viewport.height, height: size.viewport.width });
      await rest();
      await push();
      await rest();
      const seenOf = await a.locator(".km-map").evaluate((el) => {
        const r = el.getBoundingClientRect();
        return (Math.min(r.bottom, innerHeight) - Math.max(r.top, 0)) / Math.min(r.height, innerHeight);
      });
      say(
        seenOf > 0.95,
        `turned while it was the full screen: closing it shows the map (${Math.round(seenOf * 100)}%)`,
      );
      await page.setViewportSize(size.viewport);
      await rest();
      // A touchpad's pinch, in small steps as fingers make it: Ctrl and the wheel, or Safari's own events (made up here)
      const turned = await look();
      for (const way of ["wheel", "Safari"]) {
        await a.locator(".km-map").evaluate((el, way) => {
          const send = (type, more) =>
            el.dispatchEvent(
              Object.assign(new Event(type, { cancelable: true }), { clientX: 200, clientY: 200 }, more),
            );
          if (way === "wheel") for (let i = 0; i < 30; i++) send("wheel", { ctrlKey: true, deltaMode: 0, deltaY: -2 });
          else for (let i = 0; i <= 40; i++) send(i ? "gesturechange" : "gesturestart", { scale: 1 + i / 40 });
        }, way);
        const by = (await look()).wide / turned.wide;
        say(Math.abs(by - 2) < 0.1, `a slow pinch on a touchpad zooms it, ${way} (${by.toFixed(2)})`);
        for (let i = 0; i < 3; i++) (await a.locator('[data-z="-1"]').evaluate((el) => el.click()), await rest());
        say((await look()).wide === turned.wide, "and the button brings it all back");
      }

      // Every spot heroes walk on is there in the picture (a piece of the mine was once taken for background)
      await page.unroute("**/img/kill-maps/*");
      const holes = await page.evaluate(async (pictures) => {
        const out = [];
        for (const [slug, [, [x0, , x1, y1]]] of Object.entries(pictures)) {
          const d = await (await fetch(`/data/kill-maps/${slug}.json`)).json(),
            img = new Image();
          img.src = `/img/kill-maps/${slug}-s.webp?look`;
          await img.decode();
          const [w, h] = [img.naturalWidth, img.naturalHeight],
            look = (draw) => {
              const c = new OffscreenCanvas(w, h).getContext("2d");
              draw(c);
              return c.getImageData(0, 0, w, h).data;
            };
          const pic = look((c) => c.drawImage(img, 0, 0)),
            ground = look((c) => {
              const k = w / (x1 - x0);
              c.setTransform(k, 0, 0, k, (d.x0 - x0) * k, (y1 - d.y1) * k);
              c.fill(new Path2D(d.ground), "evenodd");
            });
          let all = 0,
            gone = 0;
          for (let i = 3; i < pic.length; i += 4)
            if (ground[i] > 250) {
              all++;
              if (pic[i] < 180) gone++;
            }
          if (!all || gone / all > 0.002) out.push(`${slug} ${((100 * gone) / all).toFixed(1)}%`);
        }
        return out;
      }, PICTURES);
      say(!holes.length, `no holes in the ground of any picture ${holes.join(", ")}`);
      const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      say(wide <= 0, "the page doesn't scroll sideways");
      say(!errors.length, `no errors ${errors}`);
      await page.close();
    }),
  );
  await browser.close();
}
console.log(fails.length ? `\n${fails.length} failed:\n- ${fails.join("\n- ")}` : "\nAll good");
process.exit(fails.length ? 1 : 0);
