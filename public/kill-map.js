// The kill map under a game card (public/games.js, "Map"): the battleground from above with a face where every hero
// died, a strip of when, and the same moments as a list. Loaded only when someone opens it.
// Each map is public/data/kill-maps/<map>.json: our own drawing, made from where heroes walk in Jun's replays
// (tools/make_kill_maps.py). Maps named in PICTURES show the real battleground over it (img/kill-maps/, made by
// tools/make_kill_pictures.py), three sizes: <map>-s for phones, <map>, and <map>-l for zooming in. Each has what is always
// in view (x0, y0, x1, y1), the picture's own edges, and how many pixels across <map>-l is. Positions are in the game's
// units, y going up.
const PICTURES = {
  "alterac-pass": [[-3, 17, 252, 199], [-25, -21, 273, 233], 2795],
  "battlefield-of-eternity": [[8, 33, 242, 176], [7, 24, 243, 185], 4248],
  "blackhearts-bay": [[1, 34, 248, 203], [0, 31, 257, 210], 4626],
  "braxis-holdout": [[-1, 34, 250, 183], [-4, 8, 265, 209], 4842],
  "cursed-hollow": [[2, 21, 244, 196], [1, 16, 245, 200], 4392],
  "dragon-shire": [[0, 14, 242, 174], [-1, 6, 247, 191], 4464],
  "garden-of-terror": [[0, 33, 249, 185], [-9, 31, 257, 191], 4788],
  "hanamura-temple": [[-5, 48, 262, 209], [-14, 29, 270, 233], 5112],
  "haunted-mines": [[4, 14, 253, 242], [0, 11, 254, 242], 4572],
  "infernal-shrines": [[-2, 17, 248, 187], [-2, 14, 249, 189], 4518],
  "sky-temple": [[5, 17, 242, 198], [4, 15, 244, 206], 4320],
  "tomb-of-the-spider-queen": [[1, 21, 248, 177], [-26, 19, 275, 184], 5418],
  "towers-of-doom": [[8, 10, 240, 174], [7, 9, 242, 179], 4230],
  "volskaya-foundry": [[4, 7, 245, 176], [2, 5, 246, 177], 4392],
};
const PATIENCE = 1500; // ms a picture may take before the drawing shows in the meantime
const SVG_MARK = { fort: 0.5, keep: 0.64, core: 0.8 }; // half a side, in forts
const WIDE = { "": 1800, "-s": 960 }; // pixels across these pictures, as in tools/make_kill_pictures.py
const ICON = (d) =>
  `<svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
const CLOCK = 0.98404; // real seconds per second of game time
const LEAD = 8; // the video starts this long before the moment
const CTRL = /Mac|iP/.test(navigator.platform) ? "⌘" : "Ctrl";
const maps = {}; // slug -> promise of the map's drawing
const mapOf = (slug) =>
  (maps[slug] ||= fetch(`/data/kill-maps/${slug}.json`)
    .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
    .catch((e) => {
      delete maps[slug]; // the next click tries again
      throw e;
    }));

// The drawing's ground, lanes, camps and objectives (rings), and over it both teams' buildings: ours filled, theirs
// hollow. mine: my team number (1 = left side). Only deaths have colour.
function ground(m, [x0, y0, x1, y1], mine, rings) {
  const X = (x) => +(x - m.x0).toFixed(1),
    Y = (y) => +(m.y1 - y).toFixed(1),
    svg = (cls, what) =>
      `<svg class="km-g ${cls}" viewBox="${x0 - m.x0} ${m.y1 - y1} ${x1 - x0} ${y1 - y0}" aria-hidden="true">${what}</svg>`;
  const building = ([kind, team, x, y]) => {
    const r = SVG_MARK[kind],
      box = (r) => `x="${-r}" y="${-r}" width="${2 * r}" height="${2 * r}"`;
    return `<g transform="translate(${X(x)} ${Y(y)}) rotate(45)"><g class="k"><rect class="d" ${box(r + 0.16)} rx=".2"/><rect class="${mine && team !== mine ? "e" : "a"}" ${box(r)} rx=".12"/></g></g>`;
  };
  const ring = (cls, r, at) =>
    rings ? at.map(([x, y]) => `<circle class="${cls}" cx="${X(x)}" cy="${Y(y)}" r="${r}"/>`).join("") : "";
  return (
    svg(
      "gr",
      `<path class="o" d="${m.outline}"/><path class="w" fill-rule="evenodd" d="${m.ground}"/><path class="l" d="${m.lanes}"/>${ring("ob", 3.6, m.objective)}${ring("ca", 1.6, m.camps)}`,
    ) + svg("fo", m.buildings.map(building).join(""))
  );
}

// Faces that would cover each other slide apart until they only touch a little. pts: [{ x, y }] in pixels, kept inside
// edges: [left, top, right, bottom].
function spread(pts, size, [x0, y0, x1, y1]) {
  const gap = size * 0.86,
    room = size / 2 + 4; // the face and its rings
  for (let round = 0; round < 60; round++) {
    let moved = false;
    for (let i = 0; i < pts.length; i++)
      for (let j = i + 1; j < pts.length; j++) {
        const a = pts[i],
          b = pts[j];
        let dx = b.x - a.x,
          dy = b.y - a.y,
          d = Math.hypot(dx, dy);
        if (d >= gap) continue;
        if (d < 0.01) [dx, dy, d] = [Math.cos(j), Math.sin(j), 1]; // the same spot: each its own direction
        const push = (gap - Math.min(d, gap)) / 2 / d;
        a.x -= dx * push;
        a.y -= dy * push;
        b.x += dx * push;
        b.y += dy * push;
        moved = true;
      }
    for (const p of pts) {
      p.x = Math.max(x0 + room, Math.min(x1 - room, p.x));
      p.y = Math.max(y0 + room, Math.min(y1 - room, p.y));
    }
    if (!moved) break;
  }
  return pts;
}

// These two die in the replay more often than the score counts: each Viking is a death of its own, and so is every
// time Murky goes back to his egg.
const OFTEN = new Set(["lostvikings", "murky"]);

// box: the card's panel. tl: the game's timeline, pl: everyone's score lines. hero: whose takedowns and deaths show first.
// kit: { name(hero), esc, len, vodAt(ms, lead), TWITCH_ICON, slug, wanted() }. Returns { hero(id) } to show someone else's and links() for when the videos are known, or null when
// wanted() says the panel was given to something else while the drawing loaded.
export async function killMap(box, { tl, pl, hero, kit }) {
  const m = await mapOf(kit.slug);
  if (!kit.wanted()) return null;
  const { name, esc, len } = kit;
  const end = Math.max(tl.end || 0, ...tl.k.map((k) => k[0]), 60);
  const all = tl.k.filter((k) => k.length > 4).map(([t, h, s, by, x, y]) => ({ t, h, s, by: by || [], x, y }));
  let scope = "one",
    sel = null, // the open moment
    quiet = false, // opened from the list on a phone: lit on the map, but the row already says it all
    list = [];

  // The edges of what is shown, in game units: the same for the drawing and its picture, so one can replace the other
  const [play, whole, big] = PICTURES[kit.slug] || [],
    real = !!play,
    edges = play || [m.x0, m.y0, m.x1, m.y1],
    [x0, y0, x1, y1] = edges;
  const atX = (x) => (x - x0) / (x1 - x0),
    atY = (y) => (y1 - y) / (y1 - y0);
  const labels = (m.labels || [])
    .map(([t, x, y]) => `<small class="km-lb" style="left:${atX(x) * 100}%;top:${atY(y) * 100}%">${t}</small>`)
    .join("");
  box.innerHTML = `<dialog open class="km${real ? " pic" : ""}" role="group" aria-label="Map" style="--r:${(x1 - x0) / (y1 - y0)};--rs:${(real ? m.x1 - m.x0 + 18 : x1 - x0) / (y1 - y0)}">
    <div class="km-top"><div class="gc-sbv" role="group" aria-label="Whose kills and deaths"></div><p class="km-n"></p>
      <p class="km-key">${tl.tm ? '<span><i class="f"></i>Our fort</span><span><i class="f e"></i>Enemy fort</span>' : '<span><i class="f"></i>Fort</span>'}${m.camps.length && !real ? '<span><i class="c"></i>Camp</span>' : ""}${m.objective.length && !real ? '<span><i class="o"></i>Objective</span>' : ""}</p></div>
    <div class="km-l"><div class="km-map"><div class="km-in"><div class="km-w">${ground(m, edges, tl.tm, !real)}${labels}</div><div class="km-ms" aria-hidden="true"></div><p class="km-hint" aria-hidden="true"></p></div>
      <div class="km-pop" hidden></div>
      <div class="km-tools"><button type="button" data-z="1" aria-label="Zoom in" title="Zoom in (or hold ${CTRL} and scroll)">${ICON("M8 3v10M3 8h10")}</button><button type="button" data-z="-1" aria-label="Zoom out" title="Zoom out" aria-disabled="true">${ICON("M3 8h10")}</button></div>
      <button type="button" class="km-full"></button></div>
      <div class="km-strip" aria-hidden="true"></div></div>
    <div class="km-side"><p class="km-cols" aria-hidden="true">${"<span><i>Died</i><i>In on the kill</i></span>".repeat(3)}</p>
      <ol class="km-list" aria-label="Every moment, first to last"></ol></div><p class="km-note"></p></dialog>`;
  const $ = (s) => box.querySelector(s),
    km = $(".km"),
    map = $(".km-map"),
    world = $(".km-w"), // the ground, as big as it is without zoom; view moves it
    crowd = $(".km-ms"),
    pop = $(".km-pop");

  // The real battleground fades in over its dark shape. The drawing shows if it doesn't come, or is slow to. One file
  // for good, not a srcset: turning a phone would fetch the other one, and lose the picture when that fails.
  const small = innerWidth <= 480 || innerWidth * devicePixelRatio <= 1000 ? "-s" : "",
    still = matchMedia("(prefers-reduced-motion: reduce)");
  let gliding = false;
  function picture(end, came, failed) {
    const img = new Image();
    img.className = "km-real";
    img.alt = "";
    img.draggable = false;
    img.style.cssText = `left:${atX(whole[0]) * 100}%;top:${atY(whole[3]) * 100}%;width:${((whole[2] - whole[0]) / (x1 - x0)) * 100}%;height:${((whole[3] - whole[1]) / (y1 - y0)) * 100}%`;
    img.src = `/img/kill-maps/${kit.slug}${end}.webp`;
    // put in ready to show, and never in the middle of a zoom, which would stutter
    const put = () => {
      if (gliding) return void setTimeout(put, 60);
      km.querySelector(".fo").before(img); // this map's own, also when the panel was opened again meanwhile
      came(img);
    };
    img.decode().then(put, failed);
  }
  if (real) {
    const draws = () => km.classList.remove("waits"),
      late = setTimeout(draws, PATIENCE);
    km.classList.add("waits");
    picture(
      small,
      (img) => {
        clearTimeout(late);
        km.classList.add("real");
        const done = () => {
          km.classList.add("set"); // the drawing goes once the picture covers it
          sharper(); // someone may have zoomed in already
        };
        if (still.matches) done();
        else img.animate({ opacity: [0, 1] }, { duration: 250, easing: "ease-out" }).onfinish = done;
      },
      () => {
        clearTimeout(late);
        draws();
      },
    );
  }
  // The picture with every detail: only once someone looks closer than the first one is sharp
  let detail = !real;
  function sharper() {
    if (detail || view.z === 1 || !km.classList.contains("set")) return;
    if (unit() * view.z * devicePixelRatio < (WIDE[small] / (whole[2] - whole[0])) * 1.1) return;
    detail = true;
    picture(
      "-l",
      () => {},
      () => (detail = false), // the next zoom tries again
    );
  }

  // What is in view: z times as big as the whole map, its left top corner x, y pixels from the frame's
  const view = { z: 1, x: 0, y: 0 };
  let W = 0,
    H = 0, // the frame
    w = 0,
    h = 0; // the whole map in it, without zoom
  const unit = () => w / (x1 - x0), // pixels per game unit, without zoom
    // As close as the sharpest picture stays sharp. A drawing always is.
    most = () =>
      real ? Math.max(2, big / (whole[2] - whole[0]) / unit() / Math.min(1.5, Math.max(1, devicePixelRatio))) : 5,
    full = () => km.classList.contains("full");

  const watch = (k) => {
    const v = tl.go && kit.vodAt((tl.go + CLOCK * k.t) * 1000, LEAD);
    return v ? v.url : "";
  };
  const face = (id, cls = "") =>
    `<img class="${cls}" src="/img/heroes/${id}.webp" alt="${esc(name(id))}" title="${esc(name(id))}">`;
  const faces = (ids) => `<span class="km-by">${ids.map((id) => face(id)).join("")}</span>`;

  // The frame changed: the map fits in it again, and the middle of what was in view stays there
  function fit() {
    if (!map.clientWidth) return;
    const mid = [(W / 2 - view.x) / (w * view.z), (H / 2 - view.y) / (h * view.z)];
    W = map.clientWidth;
    H = map.clientHeight;
    // a phone leaves out the scenery left and right of the heroes' ground, so that is bigger
    const snug = real && W < 600 ? (m.x1 - m.x0 + 18) / (x1 - x0) : 1,
      first = !w;
    w = Math.min(W / snug, (H * (x1 - x0)) / (y1 - y0));
    h = (w * (y1 - y0)) / (x1 - x0);
    world.style.width = w + "px";
    world.style.height = h + "px";
    const z = Math.min(view.z, most());
    if (first || z === 1) look(1, W / 2 - atX((m.x0 + m.x1) / 2) * w, 0, true);
    else look(z, W / 2 - mid[0] * w * z, H / 2 - mid[1] * h * z, true);
  }
  function look(z, x, y, again) {
    const inside = (at, size, frame) => (size <= frame ? (frame - size) / 2 : Math.min(0, Math.max(frame - size, at)));
    again ||= z !== view.z;
    view.z = z;
    view.x = inside(x, w * z, W);
    view.y = inside(y, h * z, H);
    world.style.transform = `translate(${view.x}px, ${view.y}px) scale(${z})`;
    crowd.style.transform = `translate(${view.x}px, ${view.y}px)`;
    if (again) {
      const fort = Math.min(12, 7 + (unit() - 1.8) * 1.6) * 0.8;
      world.style.setProperty("--fort", fort / unit() / z);
      world.style.setProperty("--z", z);
      map.classList.toggle("in", z > 1);
      const [more, less] = map.querySelectorAll("[data-z]");
      // not "disabled": that would throw a keyboard's focus out of the map
      more.setAttribute("aria-disabled", z >= most() - 0.01);
      less.setAttribute("aria-disabled", z <= 1);
      place();
      sharper();
    }
    for (const k of list) {
      k.px = k.wx + view.x;
      k.py = k.wy + view.y;
    }
    if (sel != null && !quiet) openAt();
  }
  let moving = 0;
  const stop = () => {
    cancelAnimationFrame(moving);
    gliding = false;
  };
  function glide(z, x, y) {
    stop();
    if (still.matches) return look(z, x, y);
    const from = { ...view },
      t0 = performance.now(),
      step = (now) => {
        const t = Math.min(1, Math.max(0, now - t0) / 260),
          e = 1 - (1 - t) ** 3,
          at = from.z * (z / from.z) ** e,
          // the point under the mouse stays there on the way too
          part = z === from.z ? e : (at - from.z) / (z - from.z);
        look(t === 1 ? z : at, from.x + (x - from.x) * part, from.y + (y - from.y) * part);
        if (t < 1) moving = requestAnimationFrame(step);
        else gliding = false;
      };
    gliding = true;
    moving = requestAnimationFrame(step);
  }
  // Closer or further, with the point at px, py of the frame staying where it is
  function zoom(by, px = W / 2, py = H / 2, go = look) {
    let z = Math.min(most(), Math.max(1, view.z * by));
    if (by < 1 && z < 1.04) z = 1; // not on the way in: a pinch is many small steps
    if (go === look) stop();
    go(z, px - ((px - view.x) * z) / view.z, py - ((py - view.y) * z) / view.z);
  }
  // The buttons. Closer goes to the open moment, else to the middle; on a map in two parts to the upper one, not to the
  // gap between them. A last step that would hardly show is taken with the one before.
  function press(closer) {
    if (closer ? view.z >= most() - 0.01 : view.z <= 1) return;
    if (!closer) return zoom(view.z < 1.8 * 1.25 ? 0 : 1 / 1.8, undefined, undefined, glide);
    const by = view.z * 1.8 * 1.25 > most() ? most() / view.z : 1.8,
      z = view.z * by,
      two = m.labels && view.z === 1,
      to = sel != null ? [atX(list[sel].x), atY(list[sel].y)] : two && [0.5, atY((m.labels[0][2] + y1) / 2)];
    if (to) glide(z, W / 2 - to[0] * w * z, H / 2 - to[1] * h * z);
    else zoom(by, undefined, undefined, glide);
  }
  function place() {
    // Many faces on a phone would hide each other and the map: plain marks there until you look closer, and the open
    // one is a face
    const dots = W < 480 && list.length > 16 && view.z < 1.8,
      // a little bigger when closer, or they get lost on the big ground
      grow = Math.min(1.35, view.z ** 0.35),
      size = dots ? 11 : Math.round((w < 480 ? 21 : list.length > 24 ? 24 : 28) * grow),
      bw = w * view.z,
      bh = h * view.z,
      sx = Math.max(0, W - bw) / 2,
      sy = Math.max(0, H - bh) / 2;
    map.style.setProperty("--f", size + "px");
    map.classList.toggle("dots", dots);
    const at = list.map((k) => ({ x: atX(k.x) * bw, y: atY(k.y) * bh }));
    spread(at, size, [-sx, -sy, bw + sx, bh + sy]).forEach((p, i) => {
      list[i].wx = p.x;
      list[i].wy = p.y;
      const el = crowd.children[i];
      el.style.left = p.x + "px";
      el.style.top = p.y + "px";
    });
  }
  const faded = () => {
    const l = $(".km-list");
    l.classList.toggle("cut", l.scrollHeight - l.scrollTop - l.clientHeight > 4);
  };
  // The open moment's box sits over or under its face, kept inside the map
  function openAt() {
    const k = list[sel],
      half = pop.offsetWidth / 2,
      up = k.py > pop.offsetHeight + 24;
    pop.style.visibility = k.px < 0 || k.py < 0 || k.px > W || k.py > H ? "hidden" : "";
    pop.style.left = Math.max(half, Math.min(W - half, k.px)) + "px";
    pop.style.top = k.py + (up ? -1 : 1) * 22 + "px";
    pop.classList.toggle("up", up);
  }
  function light(i, on) {
    for (const s of [".km-ms", ".km-strip .km-ts", ".km-list"]) $(s).children[i]?.classList.toggle("hot", on);
  }
  function fill() {
    const k = list[sel],
      url = watch(k);
    pop.className = `km-pop ${k.s}`;
    pop.innerHTML = `<p><b>${esc(name(k.h))}</b> <span>${len(k.t)}</span>${url ? `<a href="${url}" target="_blank" rel="noopener" title="Watch this moment on Twitch">${kit.TWITCH_ICON}Watch</a>` : ""}</p>
      ${k.by.length ? faces(k.by) : `<small>No hero in on the kill</small>`}`;
  }
  function open(i, row) {
    if (sel != null)
      for (const s of [".km-ms", ".km-strip .km-ts", ".km-list"]) $(s).children[sel]?.classList.remove("on");
    box.querySelector('.km-row[aria-expanded="true"]')?.setAttribute("aria-expanded", false);
    sel = i === sel ? null : i;
    quiet = row && getComputedStyle($(".km")).getPropertyValue("--one") === "1";
    pop.hidden = sel == null || quiet;
    if (sel == null) return;
    for (const s of [".km-ms", ".km-strip .km-ts", ".km-list"]) $(s).children[sel].classList.add("on");
    const li = $(".km-list").children[sel];
    li.querySelector(".km-row").setAttribute("aria-expanded", true);
    // Brings the row into view inside the list only, never the page
    if (!row) {
      const l = $(".km-list"),
        end = li.offsetTop + li.offsetHeight + 24; // clear of the fade at the bottom
      if (li.offsetTop < l.scrollTop) l.scrollTop = li.offsetTop;
      else if (end > l.scrollTop + l.clientHeight) l.scrollTop = end - l.clientHeight;
    }
    fill();
    openAt();
    // Zoomed in somewhere else: the map goes there
    const { px, py } = list[sel];
    if (px < 20 || py < 20 || px > W - 20 || py > H - 20) glide(view.z, view.x + W / 2 - px, view.y + H / 2 - py);
  }

  // "Watch" on every row Twitch still has (the list of videos can come later than the map)
  function links() {
    if (!box.contains(map)) return;
    if (sel != null && !pop.querySelector("a")) {
      fill();
      if (!quiet) openAt();
    }
    [...$(".km-list").children].forEach((li, i) => {
      const k = list[i],
        url = k && !li.querySelector("a") && watch(k);
      if (url)
        li.insertAdjacentHTML(
          "beforeend",
          `<a href="${url}" target="_blank" rel="noopener" aria-label="Watch ${esc(name(k.h))} die at ${len(k.t)} on Twitch" title="Watch on Twitch">${kit.TWITCH_ICON}</a>`,
        );
    });
  }
  function draw() {
    sel = lit = null;
    pop.hidden = true;
    list = scope === "all" ? all : all.filter((k) => k.h === hero || k.by.includes(hero));
    const died = list.filter((k) => k.h === hero).length,
      score = pl[hero] ? [pl[hero].k + pl[hero].a, pl[hero].d] : [list.length - died, died], // as on the scoreboard
      lost = Math.max(0, score[0] - (list.length - died)) + Math.max(0, score[1] - died),
      odd = [...new Set(list.map((k) => k.h))].filter((h) => OFTEN.has(h)),
      ours = list.filter((k) => k.s === "a").length,
      some = (n, one, many) => `<b>${n}</b> ${n === 1 ? one : many}`;
    $(".gc-sbv").innerHTML = ["one", "all"]
      .map(
        (s) =>
          `<button type="button" data-s="${s}" aria-pressed="${s === scope}">${s === "one" ? esc(name(hero)) : "Everyone"}</button>`,
      )
      .join("");
    // The count is also the key to the marks. Takedowns are the other team's deaths, from the hero's own side.
    const foe =
        tl.k.some((k) => k[1] === hero && k[2] === "e") || tl.k.some((k) => k[2] === "a" && k[3]?.includes(hero)),
      sign = (s) => `<i class="${s}"></i>`;
    $(".km-n").innerHTML =
      scope === "all"
        ? `<span>${sign("e")}${some(list.length - ours, "enemy died", "enemies died")}</span> <span>${sign("a")}${some(ours, "of us died", "of us died")}</span>`
        : `<span>${sign(foe ? "a" : "e")}${some(score[0], "takedown", "takedowns")}</span> <span>${sign(foe ? "e" : "a")}${some(score[1], "death", "deaths")}</span>${lost ? ` <span>(${lost} not on the map)</span>` : ""}`;
    $(".km-note").textContent = odd.length
      ? `${odd.map(name).join(" and ")}: every death shows here, also the ones the scoreboard doesn't count.`
      : "";
    $(".km-ms").innerHTML = list
      .map((k, i) => `<button type="button" tabindex="-1" class="km-m ${k.s}" data-i="${i}">${face(k.h)}</button>`)
      .join("");
    const X = (t) => ((Math.min(t, end) / end) * 100).toFixed(2);
    const step = end > 1500 ? 600 : end > 420 ? 300 : 120,
      marks = [];
    for (let t = 0; t <= end * 0.985; t += step)
      marks.push(`<small${t ? "" : ' class="z"'} style="left:${X(t)}%">${len(t)}</small>`);
    $(".km-strip").innerHTML = `<div class="km-ts">${list
      .map((k) => `<i class="${k.s}" style="left:${X(k.t)}%"></i>`)
      .join("")}</div>${marks.join("")}`;
    [...$(".km-cols").children].forEach((c, i) => (c.hidden = i >= list.length));
    $(".km-list").innerHTML =
      list
        .map(
          (k, i) =>
            `<li class="${k.s}"><button type="button" class="km-row" data-i="${i}" aria-expanded="false" aria-label="${esc(`${len(k.t)}, ${k.s === "a" ? "our" : "enemy"} ${name(k.h)} died. In on the kill: ${k.by.map(name).join(", ") || "no hero"}`)}"><time>${len(k.t)}</time>${face(k.h, "v")}<span>${esc(name(k.h))}</span>${faces(k.by)}</button></li>`,
        )
        .join("") || `<li class="km-none">${esc(name(hero))} had no takedowns and no deaths.</li>`;
    links();
    $(".km-list").scrollTop = 0;
    if (w) look(view.z, view.x, view.y, true);
    else fit(); // the first time
    faded();
  }

  // ---- closer and further ----
  // On the page the wheel and one finger scroll the page, as everywhere else: Ctrl and the wheel, or two fingers, move
  // the map. On the full screen there is no page to scroll, so they move the map.
  let hints = 0;
  function hint(text) {
    clearTimeout(hints);
    $(".km-hint").textContent = text;
    map.classList.add("hinted");
    hints = setTimeout(() => map.classList.remove("hinted"), 1400);
  }
  const spot = (e) => {
    const r = map.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  };
  map.addEventListener(
    "wheel",
    (e) => {
      if (e.target.closest(".km-pop")) return;
      if (!full() && !e.ctrlKey && !e.metaKey) {
        if (view.z > 1) hint(`Hold ${CTRL} and scroll to zoom`);
        return;
      }
      e.preventDefault();
      // a mouse wheel's click is about 100, a pinch on a touchpad sends many small ones
      const by = e.deltaMode ? e.deltaY * 33 : e.deltaY;
      zoom(
        Math.exp(-Math.max(-120, Math.min(120, by)) * (Math.abs(by) < 40 && e.ctrlKey ? 0.012 : 0.0024)),
        ...spot(e),
      );
    },
    { passive: false },
  );
  const down = new Map(); // the fingers on the map, or the mouse
  let dragged = false;
  map.onpointerdown = (e) => {
    if (e.button || e.target.closest(".km-pop, .km-tools, .km-full")) return;
    if (!down.size) dragged = false;
    down.set(e.pointerId, { at: spot(e), from: spot(e) });
    stop();
  };
  map.onpointermove = (e) => {
    const p = down.get(e.pointerId);
    if (!p) return;
    if (!e.buttons) return void down.delete(e.pointerId); // let go outside the map
    const at = spot(e),
      two = [...down.values()];
    if (two.length === 2) {
      const mid = () => [0, 1].map((i) => (two[0].at[i] + two[1].at[i]) / 2),
        gap = () => Math.hypot(two[0].at[0] - two[1].at[0], two[0].at[1] - two[1].at[1]) || 1,
        [x, y] = mid(),
        was = gap();
      p.at = at;
      dragged = true;
      const [nx, ny] = mid();
      look(view.z, view.x + nx - x, view.y + ny - y);
      zoom(gap() / was, nx, ny);
    } else if (two.length === 1 && view.z > 1 && (full() || e.pointerType === "mouse")) {
      if (!dragged && Math.hypot(at[0] - p.from[0], at[1] - p.from[1]) < 5) return;
      if (!dragged) map.setPointerCapture(e.pointerId);
      dragged = true;
      map.classList.add("drag");
      look(view.z, view.x + at[0] - p.at[0], view.y + at[1] - p.at[1]);
      p.at = at;
    }
  };
  map.onpointerup = map.onpointercancel = (e) => {
    if (!down.delete(e.pointerId)) return;
    map.classList.remove("drag");
    if (e.type === "pointercancel" && e.pointerType === "touch" && !full() && view.z > 1 && !down.size)
      hint("Use two fingers to move the map");
  };
  // (a face loses the finger to the map when a drag starts, which isn't the end of it)
  map.onlostpointercapture = (e) => e.target === map && down.delete(e.pointerId);
  map.ondragstart = (e) => e.preventDefault(); // the browser would drag the picture of a face
  // Two fingers are ours, before the browser scrolls with them
  for (const ev of ["touchstart", "touchmove"])
    map.addEventListener(ev, (e) => e.touches.length > 1 && e.cancelable && e.preventDefault(), { passive: false });
  // Two fingers on a Mac's touchpad: Safari has its own events for them (elsewhere they are Ctrl and the wheel). On an
  // iPhone they come too, next to the fingers themselves, which have moved the map already.
  let pinched = 1;
  for (const ev of ["gesturestart", "gesturechange"])
    map.addEventListener(
      ev,
      (e) => {
        e.preventDefault(); // the whole page would zoom
        if (ev === "gesturechange" && !down.size) zoom(e.scale / pinched, ...spot(e));
        pinched = e.scale || 1;
      },
      { passive: false },
    );
  map.ondblclick = (e) => {
    if (!e.target.closest("button, .km-pop")) zoom(2, ...spot(e), glide);
  };

  // The whole screen. The same box moves to the top layer, so what is open stays open.
  let was = 0, // how far down the screen the map was
    wide = 0; // and how wide the screen
  function wholeScreen(on) {
    const had = km.contains(document.activeElement),
      top = () => box.getBoundingClientRect().top;
    stop();
    // the card keeps its height, or the page below it would move up and take the reader along
    if (on) {
      box.style.minHeight = box.offsetHeight + "px";
      was = top();
      wide = innerWidth;
    }
    km.classList.toggle("full", on);
    km.close();
    if (on) km.showModal();
    else km.open = true;
    km.setAttribute("role", on ? "dialog" : "group");
    const b = $(".km-full");
    label();
    if (had || on) b.focus({ preventScroll: true });
    if (!on) {
      box.style.minHeight = "";
      // the map is where it was on the screen. A phone that was turned meanwhile has another screen: in the middle there
      if (wide !== innerWidth) map.scrollIntoView({ block: "center", behavior: "instant" });
      else if (Math.abs(top() - was) > 1) scrollBy({ top: top() - was, behavior: "instant" });
    }
    view.z = 1;
    fit();
    faded();
    sharper();
  }
  const label = () => {
    const on = full();
    $(".km-full").innerHTML = on
      ? `${ICON("M4 4l8 8M12 4l-8 8")}<span>Close</span>`
      : `${ICON("M9.5 3H13v3.5M6.5 13H3V9.5M13 3L9.3 6.7M3 13l3.7-3.7")}<span>Full screen</span>`;
    $(".km-full").setAttribute("aria-label", on ? "Close the full screen" : "Full screen");
  };
  label();
  $(".km-full").onclick = (e) => {
    e.stopPropagation();
    wholeScreen(!full());
  };
  km.addEventListener("cancel", (e) => {
    e.preventDefault();
    wholeScreen(false);
  });
  km.addEventListener("close", () => full() && !km.open && wholeScreen(false));

  // The moment nearest to a click on the map: the faces are small and close together, a finger isn't
  function near(e) {
    const r = map.getBoundingClientRect();
    let best = null,
      least = 22;
    list.forEach((k, i) => {
      const d = Math.hypot(k.px - (e.clientX - r.left), k.py - (e.clientY - r.top));
      if (d < least) [best, least] = [i, d];
    });
    return best;
  }
  // The same on the strip, where marks can be a pixel apart: the nearest on the side of the line that was pointed at
  function when(e) {
    const r = $(".km-ts").getBoundingClientRect(),
      side = e.clientY < r.top + 15 ? "e" : "a";
    let best = null,
      least = e.pointerType === "mouse" ? 8 : 22;
    list.forEach((k, i) => {
      const d = Math.abs((Math.min(k.t, end) / end) * r.width - (e.clientX - r.left)) + (k.s === side ? 0 : 6);
      if (d < least) [best, least] = [i, d];
    });
    return best;
  }
  let lit = null; // the moment under the mouse on the strip
  const glow = (i) => {
    if (i === lit) return;
    if (lit != null) light(lit, false);
    if ((lit = i) != null) light(i, true);
  };
  $(".km-strip").onpointermove = (e) => e.pointerType === "mouse" && glow(when(e));
  $(".km-strip").onpointerleave = () => glow(null);
  box.onclick = (e) => {
    const s = e.target.closest("[data-s]"),
      z = e.target.closest("[data-z]"),
      i = e.target.closest(".km-list") && e.target.closest("[data-i]");
    if (s) {
      if (s.dataset.s === scope) return;
      scope = s.dataset.s;
      draw();
      $(`[data-s="${scope}"]`).focus({ preventScroll: true });
    } else if (z) press(z.dataset.z > 0);
    else if (e.target.closest(".km-map")) {
      if (e.target.closest(".km-pop") || dragged) return;
      const m = e.pointerType === "mouse" && e.target.closest(".km-m"); // a mouse gets the face that lit up
      const at = m ? +m.dataset.i : (near(e) ?? sel);
      if (at != null) open(at);
    } else if (e.target.closest(".km-strip")) {
      const at = when(e);
      if (at != null) open(at);
    } else if (i) open(+i.dataset.i, i.matches(".km-row"));
  };
  box.onkeydown = (e) => {
    if (e.key === "Escape" && sel != null) {
      e.preventDefault(); // on the full screen the next one closes it
      open(sel);
    }
  };
  $(".km-list").onscroll = faded;
  for (const [ev, on] of [
    ["focusin", true],
    ["focusout", false],
  ])
    $(".km-list").addEventListener(ev, (e) => {
      const i = e.target.closest("li")?.querySelector("[data-i]");
      if (i) light(+i.dataset.i, on);
    });
  for (const [ev, on] of [
    ["pointerover", true],
    ["pointerout", false],
  ])
    box["on" + ev] = (e) => {
      const i = e.pointerType === "mouse" && e.target.closest("[data-i]");
      if (i) light(+i.dataset.i, on);
    };
  box.hidden = false; // measured below
  draw();
  const watcher = new ResizeObserver(() => (box.contains(map) ? (fit(), faded()) : watcher.disconnect()));
  watcher.observe(map);
  return {
    links,
    hero(id) {
      if (id === hero) return;
      hero = id;
      if (scope === "one") draw();
      else $('[data-s="one"]').textContent = name(hero);
    },
  };
}
