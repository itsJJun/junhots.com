// The kill map under a game card (public/games.js, "Map"): the battleground from above with a face where every hero
// died, a strip of when, and the same moments as a list. Loaded only when someone opens it.
// Each map is public/data/kill-maps/<map>.json: our own drawing, made from where heroes walk in Jun's replays
// (tools/make_kill_maps.py), not game art. Positions are in the game's units, y going up.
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

// The ground, lanes, camps and both teams' buildings. mine: my team number (1 = left side), for the colours.
function ground(m, mine) {
  const X = (x) => +(x - m.x0).toFixed(1),
    Y = (y) => +(m.y1 - y).toFixed(1);
  const building = ([kind, team, x, y]) => {
    const r = SVG_MARK[kind];
    return `<rect class="${mine ? (team === mine ? "a" : "e") : "n"}" x="${X(x) - r}" y="${Y(y) - r}" width="${2 * r}" height="${2 * r}" rx=".6" transform="rotate(45 ${X(x)} ${Y(y)})"/>`;
  };
  return `<svg class="km-g" viewBox="0 0 ${m.x1 - m.x0} ${m.y1 - m.y0}" aria-hidden="true">
    <path class="o" d="${m.outline}"/><path class="w" fill-rule="evenodd" d="${m.ground}"/><path class="l" d="${m.lanes}"/>
    ${m.objective.map(([x, y]) => `<circle class="ob" cx="${X(x)}" cy="${Y(y)}" r="3.4"/>`).join("")}
    ${m.camps.map(([x, y]) => `<circle class="ca" cx="${X(x)}" cy="${Y(y)}" r="1.5"/>`).join("")}
    ${m.buildings.map(building).join("")}</svg>`;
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
// kit: { name(hero), esc, len, vodAt(ms, lead), TWITCH_ICON, slug, wanted() }. Returns { hero(id) } to show someone else's, or null when
// wanted() says the panel was given to something else while the drawing loaded.
export async function killMap(box, { tl, pl, hero, kit }) {
  const m = await mapOf(kit.slug);
  if (!kit.wanted()) return null;
  const { name, esc, len } = kit;
  const end = Math.max(tl.end || 0, ...tl.k.map((k) => k[0]), 60);
  const all = tl.k.filter((k) => k.length > 4).map(([t, h, s, by, x, y]) => ({ t, h, s, by: by || [], x, y }));
  let scope = "one",
    sel = null, // the open moment
    list = [];

  const labels = (m.labels || [])
    .map(
      ([t, x, y]) =>
        `<small class="km-lb" style="left:${((x - m.x0) / (m.x1 - m.x0)) * 100}%;top:${((m.y1 - y) / (m.y1 - m.y0)) * 100}%">${t}</small>`,
    )
    .join("");
  box.innerHTML = `<div class="km" style="--r:${(m.x1 - m.x0) / (m.y1 - m.y0)}">
    <div class="km-top"><div class="gc-sbv" role="group" aria-label="Whose kills and deaths"></div><p class="km-n"></p>
      <p class="km-key"><span><i class="e"></i>Enemy died</span><span><i class="a"></i>We died</span></p></div>
    <div class="km-l"><div class="km-map">${ground(m, tl.tm)}${labels}<div class="km-ms" aria-hidden="true"></div><div class="km-pop" hidden></div></div>
      <div class="km-strip" aria-hidden="true"></div></div>
    <ol class="km-list" aria-label="Every moment, first to last"></ol><p class="km-note"></p></div>`;
  const $ = (s) => box.querySelector(s),
    map = $(".km-map"),
    pop = $(".km-pop");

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
    const size = list.length > 24 ? (w < 480 ? 17 : 24) : w < 480 ? 21 : 28;
    map.style.setProperty("--f", size + "px");
    const at = list.map((k) => ({ x: ((k.x - m.x0) / (m.x1 - m.x0)) * w, y: ((m.y1 - k.y) / (m.y1 - m.y0)) * h }));
    spread(at, size, w, h).forEach((p, i) => {
      list[i].px = p.x;
      list[i].py = p.y;
      const el = $(".km-ms").children[i];
      el.style.left = p.x + "px";
      el.style.top = p.y + "px";
    });
    if (sel != null) openAt();
  }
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
  function open(i, scroll) {
    if (sel != null)
      for (const s of [".km-ms", ".km-strip .km-ts", ".km-list"]) $(s).children[sel]?.classList.remove("on");
    box.querySelector('.km-row[aria-expanded="true"]')?.setAttribute("aria-expanded", false);
    sel = i === sel ? null : i;
    pop.hidden = sel == null;
    if (sel == null) return;
    const k = list[sel],
      url = watch(k);
    for (const s of [".km-ms", ".km-strip .km-ts", ".km-list"]) $(s).children[sel].classList.add("on");
    const row = $(".km-list").children[sel];
    row.querySelector(".km-row").setAttribute("aria-expanded", true);
    // Brings the row into view inside the list only, never the page
    if (scroll) {
      const l = $(".km-list");
      if (row.offsetTop < l.scrollTop) l.scrollTop = row.offsetTop;
      else if (row.offsetTop + row.offsetHeight > l.scrollTop + l.clientHeight)
        l.scrollTop = row.offsetTop + row.offsetHeight - l.clientHeight;
    }
    pop.className = `km-pop ${k.s}`;
    pop.innerHTML = `<p><b>${esc(name(k.h))}</b> died at <span>${len(k.t)}</span></p>
      ${k.by.length ? `<div>${faces(k.by)}<small>in on the kill</small></div>` : `<small>No hero in on the kill</small>`}
      ${url ? `<a class="gc-watch" href="${url}" target="_blank" rel="noopener">${kit.TWITCH_ICON}Watch this moment</a>` : ""}`;
    openAt();
  }

  function draw() {
    sel = null;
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
    $(".km-n").innerHTML =
      scope === "all"
        ? `${some(list.length - ours, "enemy died", "enemies died")}, ${some(ours, "of us", "of us")}`
        : `${some(score[0], "takedown", "takedowns")}, ${some(score[1], "death", "deaths")}${lost ? ` (${lost} without a place)` : ""}`;
    $(".km-note").textContent = odd.length
      ? `${odd.map(name).join(" and ")}: every death shows here, also the ones the scoreboard doesn't count.`
      : "";
    $(".km-ms").innerHTML = list
      .map((k, i) => `<button type="button" tabindex="-1" class="km-m ${k.s}" data-i="${i}">${face(k.h)}</button>`)
      .join("");
    const X = (t) => ((Math.min(t, end) / end) * 100).toFixed(2);
    const step = end > 1500 ? 600 : end > 420 ? 300 : 120,
      marks = [];
    for (let t = 0; t <= end - step * 0.25; t += step)
      marks.push(`<small${t ? "" : ' class="z"'} style="left:${X(t)}%">${len(t)}</small>`);
    $(".km-strip").innerHTML = `<div class="km-ts">${list
      .map(
        (k, i) => `<button type="button" tabindex="-1" class="${k.s}" data-i="${i}" style="left:${X(k.t)}%"></button>`,
      )
      .join("")}</div>${marks.join("")}`;
    $(".km-list").innerHTML =
      list
        .map((k, i) => {
          const url = watch(k);
          return `<li class="${k.s}"><button type="button" class="km-row" data-i="${i}" aria-expanded="false"><time>${len(k.t)}</time>${face(k.h, "v")}<span>${esc(name(k.h))}</span>${faces(k.by)}</button>${url ? `<a href="${url}" target="_blank" rel="noopener" aria-label="Watch ${esc(name(k.h))} die at ${len(k.t)} on Twitch" title="Watch on Twitch">${kit.TWITCH_ICON}</a>` : ""}</li>`;
        })
        .join("") || `<li class="km-none">${esc(name(hero))} had no takedowns and no deaths.</li>`;
    place();
  }

  box.onclick = (e) => {
    const s = e.target.closest("[data-s]"),
      i = e.target.closest("[data-i]");
    if (s) {
      if (s.dataset.s === scope) return;
      scope = s.dataset.s;
      draw();
      $(`[data-s="${scope}"]`).focus({ preventScroll: true });
    } else if (i) open(+i.dataset.i, !i.matches(".km-row"));
    else if (sel != null && !e.target.closest(".km-pop") && e.target.closest(".km-map")) open(sel);
  };
  box.onkeydown = (e) => {
    if (e.key === "Escape" && sel != null) open(sel);
  };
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
  const watcher = new ResizeObserver(() => (box.contains(map) ? place() : watcher.disconnect()));
  watcher.observe(map);
  return {
    hero(id) {
      if (id === hero) return;
      hero = id;
      if (scope === "one") draw();
      else $('[data-s="one"]').textContent = name(hero);
    },
  };
}
