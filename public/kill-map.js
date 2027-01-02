// The kill map under a game card (public/games.js, "Map"): the battleground from above with a face where every hero
// died, a strip of when, and the same moments as a list. Loaded only when someone opens it.
// Each map is public/data/kill-maps/<map>.json: our own drawing, made from where heroes walk in Jun's replays
// (tools/make_kill_maps.py). Maps named in PICTURES show the real battleground over it (img/kill-maps/, made by
// tools/make_kill_pictures.py), cut to these edges: x0, y0, x1, y1. Positions are in the game's units, y going up.
const PICTURES = {
  "alterac-pass": [13, 17, 236, 199],
  "battlefield-of-eternity": [17, 24, 232, 185],
  "blackhearts-bay": [9, 31, 246, 210],
  "braxis-holdout": [15, 34, 234, 183],
  "cursed-hollow": [15, 21, 234, 196],
  "dragon-shire": [16, 14, 233, 174],
  "garden-of-terror": [16, 32, 233, 185],
  "hanamura-temple": [11, 48, 246, 209],
  "haunted-mines": [20, 11, 237, 242],
  "infernal-shrines": [10, 14, 239, 187],
  "sky-temple": [15, 17, 234, 206],
  "tomb-of-the-spider-queen": [17, 19, 232, 177],
  "towers-of-doom": [20, 9, 229, 179],
  "volskaya-foundry": [11, 7, 238, 177],
};
const PATIENCE = 1500; // ms a picture may take before the drawing shows in the meantime
const SVG_MARK = { fort: 2.1, keep: 2.7, core: 3.7 };
const CLOCK = 0.98404; // real seconds per second of game time
const LEAD = 8; // the video starts this long before the moment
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
    const r = SVG_MARK[kind];
    return `<rect class="${mine && team !== mine ? "e" : "a"}" x="${X(x) - r}" y="${Y(y) - r}" width="${2 * r}" height="${2 * r}" rx=".6" transform="rotate(45 ${X(x)} ${Y(y)})"/>`;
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

// Faces that would cover each other slide apart until they only touch a little. pts: [{ x, y }] in pixels.
function spread(pts, size, w, h) {
  const gap = size * 0.86;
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
      p.x = Math.max(size / 2, Math.min(w - size / 2, p.x));
      p.y = Math.max(size / 2, Math.min(h - size / 2, p.y));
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
  const real = PICTURES[kit.slug],
    edges = real || [m.x0, m.y0, m.x1, m.y1],
    [x0, y0, x1, y1] = edges;
  const atX = (x) => (x - x0) / (x1 - x0),
    atY = (y) => (y1 - y) / (y1 - y0);
  const labels = (m.labels || [])
    .map(([t, x, y]) => `<small class="km-lb" style="left:${atX(x) * 100}%;top:${atY(y) * 100}%">${t}</small>`)
    .join("");
  box.innerHTML = `<div class="km" style="--r:${(x1 - x0) / (y1 - y0)}">
    <div class="km-top"><div class="gc-sbv" role="group" aria-label="Whose kills and deaths"></div><p class="km-n"></p>
      <p class="km-key">${tl.tm ? '<span><i class="f"></i>Our fort</span><span><i class="f e"></i>Enemy fort</span>' : '<span><i class="f"></i>Fort</span>'}${m.camps.length && !real ? '<span><i class="c"></i>Camp</span>' : ""}${m.objective.length && !real ? '<span><i class="o"></i>Objective</span>' : ""}</p></div>
    <div class="km-l"><div class="km-map">${ground(m, edges, tl.tm, !real)}${labels}<div class="km-ms" aria-hidden="true"></div><div class="km-pop" hidden></div></div>
      <div class="km-strip" aria-hidden="true"></div></div>
    <div class="km-side"><p class="km-cols" aria-hidden="true"><span>Died</span><span>In on the kill</span></p>
      <ol class="km-list" aria-label="Every moment, first to last"></ol></div><p class="km-note"></p></div>`;
  const $ = (s) => box.querySelector(s),
    map = $(".km-map"),
    pop = $(".km-pop");

  // The real battleground fades in over its dark shape. The drawing shows if it doesn't come, or is slow to. One file
  // for good, not a srcset: turning a phone would fetch the other one, and lose the picture when that fails.
  if (real) {
    const km = $(".km"),
      img = new Image(),
      small = innerWidth <= 480 || Math.min(innerWidth, 700) * devicePixelRatio <= 720,
      draws = () => km.classList.remove("waits"),
      late = setTimeout(draws, PATIENCE);
    km.classList.add("waits");
    img.className = "km-real";
    img.alt = "";
    img.onload = () => {
      clearTimeout(late);
      km.querySelector(".fo").before(img); // this map's own, also when the panel was opened again meanwhile
      km.classList.add("real");
      const done = () => km.classList.add("set"); // the drawing goes once the picture covers it
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) done();
      else img.animate({ opacity: [0, 1] }, { duration: 250, easing: "ease-out" }).onfinish = done;
    };
    img.onerror = () => {
      clearTimeout(late);
      draws();
    };
    img.src = `/img/kill-maps/${kit.slug}${small ? "-s" : ""}.webp`;
  }

  const watch = (k) => {
    const v = tl.go && kit.vodAt((tl.go + CLOCK * k.t) * 1000, LEAD);
    return v ? v.url : "";
  };
  const face = (id, cls = "") =>
    `<img class="${cls}" src="/img/heroes/${id}.webp" alt="${esc(name(id))}" title="${esc(name(id))}">`;
  const faces = (ids) => `<span class="km-by">${ids.map((id) => face(id)).join("")}</span>`;

  function place() {
    const w = map.clientWidth,
      h = map.clientHeight;
    if (!w) return;
    // Many faces on a phone would hide each other and the map: plain marks there, and the open one is a face
    const dots = w < 480 && list.length > 12,
      size = dots ? 11 : w < 480 ? 21 : list.length > 24 ? 24 : 28;
    map.style.setProperty("--f", size + "px");
    map.classList.toggle("dots", dots);
    const at = list.map((k) => ({ x: atX(k.x) * w, y: atY(k.y) * h }));
    spread(at, size, w, h).forEach((p, i) => {
      list[i].px = p.x;
      list[i].py = p.y;
      const el = $(".km-ms").children[i];
      el.style.left = p.x + "px";
      el.style.top = p.y + "px";
    });
    if (sel != null && !quiet) openAt();
  }
  const faded = () => {
    const l = $(".km-list");
    l.classList.toggle("cut", l.scrollHeight - l.scrollTop - l.clientHeight > 4);
  };
  // The open moment's box sits over or under its face, kept inside the map
  function openAt() {
    const k = list[sel],
      w = map.clientWidth,
      half = pop.offsetWidth / 2,
      up = k.py > pop.offsetHeight + 24;
    pop.style.left = Math.max(half, Math.min(w - half, k.px)) + "px";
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
    $(".km-list").innerHTML =
      list
        .map(
          (k, i) =>
            `<li class="${k.s}"><button type="button" class="km-row" data-i="${i}" aria-expanded="false" aria-label="${esc(`${len(k.t)}, ${k.s === "a" ? "our" : "enemy"} ${name(k.h)} died. In on the kill: ${k.by.map(name).join(", ") || "no hero"}`)}"><time>${len(k.t)}</time>${face(k.h, "v")}<span>${esc(name(k.h))}</span>${faces(k.by)}</button></li>`,
        )
        .join("") || `<li class="km-none">${esc(name(hero))} had no takedowns and no deaths.</li>`;
    links();
    $(".km-list").scrollTop = 0;
    place();
    faded();
  }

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
      i = e.target.closest(".km-list") && e.target.closest("[data-i]");
    if (s) {
      if (s.dataset.s === scope) return;
      scope = s.dataset.s;
      draw();
      $(`[data-s="${scope}"]`).focus({ preventScroll: true });
    } else if (e.target.closest(".km-map")) {
      if (e.target.closest(".km-pop")) return;
      const m = e.pointerType === "mouse" && e.target.closest(".km-m"); // a mouse gets the face that lit up
      const at = m ? +m.dataset.i : (near(e) ?? sel);
      if (at != null) open(at);
    } else if (e.target.closest(".km-strip")) {
      const at = when(e);
      if (at != null) open(at);
    } else if (i) open(+i.dataset.i, i.matches(".km-row"));
  };
  box.onkeydown = (e) => {
    if (e.key === "Escape" && sel != null) open(sel);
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
  const watcher = new ResizeObserver(() => (box.contains(map) ? (place(), faded()) : watcher.disconnect()));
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
