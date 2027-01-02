// cards.itsjjun.com: signing in with Twitch, a viewer's collection, and opening packs. Who owns what is kept by the
// server (src/cards.js). The 3D part (stage.js, draw.js, toon.js, three.js) only loads once a card is shown in it.
import { CARDS, TIERS, STATS } from "./set.js";
import { Sfx } from "./sfx.js";

const $ = (id) => document.getElementById(id),
  esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]),
  byId = (id) => CARDS.find((c) => c.id === id),
  ORDER = ["legendary", "epic", "rare", "common"],
  SAMPLE = ["murky", "lucio", "stitches", "diablo", "junillidan"], // the sample pack
  // What everyone sees without signing in: all but these seven, which stay a surprise
  secret = (c) => ["epic", "legendary"].includes(c.tier) && !SAMPLE.includes(c.id),
  CLIENT_ID = "vp2cgz42aa82fo3lf9xyv7kzdm278w", // the overlay's own Twitch app (public)
  TWITCH =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M11.571 4.714h1.715v5.143H11.57zm4.715 0H18v5.143h-1.714zM6 0L1.714 4.286v15.428h5.143V24l4.286-4.286h3.428L22.286 12V0zm14.571 11.143l-3.428 3.428h-3.429l-3 3v-3H6.857V1.714h13.714Z"/></svg>',
  MARK = {
    common: '<circle cx="10" cy="10" r="7"/>',
    rare: '<path d="M10 1l8 9-8 9-8-9z"/>',
    epic: '<path d="M10 1l8 4.5v9L10 19l-8-4.500v-9z"/>',
    legendary: '<path d="M10 1l2.8 5.8 6.2.9-4.5 4.4 1.1 6.3L10 15.4l-5.6 3 1.1-6.3L1 7.7l6.2-.9z"/>',
  };
const mark = (t) => `<svg viewBox="0 0 20 20" aria-hidden="true" fill="${TIERS[t].edge}">${MARK[t]}</svg>`;
const names = (list) => new Intl.ListFormat("en", { type: "conjunction" }).format(list.map((c) => c.name));

// view: "out" (signed out), "mine", "other" (?u=name) or "gone" (nobody by that name, or no answer)
let view = "out",
  me = null, // what the server said last: { name, login, cards: { id: copies }, waiting, opened, next: { id, cards } }
  have = {},
  fresh = new Set(), // found since the page was opened, and not looked at yet
  filter = "all";

// ---- the server ----
async function ask(path, body) {
  const stop = new AbortController(), // (no answer at all counts as none after a while)
    late = setTimeout(() => stop.abort(), 12_000);
  let r, data;
  try {
    r = await fetch("/api/cards/" + path, {
      signal: stop.signal,
      ...(body && { method: "POST", body: JSON.stringify(body) }),
    });
    data = await r.json().catch(() => null);
  } finally {
    clearTimeout(late);
  }
  if (!data) throw Object.assign(new Error("no answer"), { status: r.ok ? 0 : r.status });
  if (!r.ok) throw Object.assign(new Error(data.error || "no answer"), { status: r.status });
  return data;
}
function take(data) {
  me = data;
  view = data.signedIn ? "mine" : "out";
  try {
    // (only for the page's first layout: index.html)
    if (data.signedIn) localStorage.setItem("junhots_cards", "1");
    else localStorage.removeItem("junhots_cards");
  } catch {}
  have = data.cards || {};
}

// ---- signing in: Twitch sends the visitor back here with a sign-in that only says who they are ----
function signIn() {
  const state = crypto.randomUUID();
  try {
    sessionStorage.setItem("cards_state", state);
  } catch {}
  location.href =
    "https://id.twitch.tv/oauth2/authorize?" +
    new URLSearchParams({
      response_type: "token",
      client_id: CLIENT_ID,
      redirect_uri: location.origin + "/",
      scope: "",
      state,
    });
}
async function start() {
  const other = new URLSearchParams(location.search).get("u"),
    back = window.SIGNIN;
  let said = "";
  try {
    if (back) {
      let state = "";
      try {
        state = sessionStorage.getItem("cards_state");
        sessionStorage.removeItem("cards_state");
      } catch {}
      if (back.token && state && back.state === state) {
        try {
          take(await ask("login", { token: back.token }));
        } catch (e) {
          said = e.status && e.message !== "no answer" ? e.message : "The sign-in didn't get through. Try again.";
        }
      } else said = "The sign-in didn't finish. Try again.";
    }
    if (other) {
      me = await ask("of?u=" + encodeURIComponent(other));
      have = me.cards;
      view = "other";
    } else if (!me) take(await ask("me"));
  } catch (e) {
    view = "gone";
    me = { login: other || "", lost: e.status !== 404 };
    have = {};
  }
  $("page").classList.remove("wait");
  $("said").textContent = said;
  draw();
  if (view === "mine" && me.next) idle(warm);
}
const idle = (f) => (window.requestIdleCallback ? requestIdleCallback(f, { timeout: 2000 }) : setTimeout(f, 600));

// A pack bought on the stream while this page is open shows up when the viewer comes back to it, or within a minute
let checks = 0,
  checked = Date.now();
async function refresh() {
  if (view !== "mine" || document.hidden || busy || on() || Date.now() - checked < 5000) return;
  checked = Date.now();
  const now = await ask("me").catch(() => null);
  if (!now || busy || on() || view !== "mine") return;
  const was = JSON.stringify(me);
  if (JSON.stringify(now) === was) return;
  const more = (now.waiting || 0) - me.waiting;
  take(now);
  draw();
  if (more > 0) $("said").textContent = more === 1 ? "A new pack is here." : `${more} new packs are here.`;
  if (me.next) warm();
}
addEventListener("focus", refresh);
addEventListener("visibilitychange", refresh);
setInterval(() => view === "mine" && !me.waiting && checks++ < 15 && refresh(), 60_000);

// ---- the page ----
// The cards behind the pack for someone who isn't signed in, all of them open further down: id, how far to the side,
// how far turned
const FAN = [
  ["lucio", -112, -25],
  ["anubarak", 112, 25],
  ["diablo", -62, -12],
  ["junillidan", 62, 12],
];
function side() {
  const box = $("packs"),
    packs = view === "mine" ? me.waiting : 0;
  box.hidden = view === "other";
  box.classList.toggle("bare", view === "gone");
  box.classList.toggle("none", view === "mine" && !packs && !CARDS.every((c) => have[c.id]));
  box.classList.toggle("ready", view === "out" || packs > 0);
  $("pimg").hidden = view === "gone";
  box.parentNode.classList.toggle("hello", view === "out");
  for (const old of $("fan").querySelectorAll(".back")) if (view !== "out") old.remove();
  if (view === "out" && !$("fan").querySelector(".back"))
    $("pimg").insertAdjacentHTML(
      "beforebegin",
      FAN.map(
        ([id, x, r]) =>
          `<img class="back" src="/img/${id}.webp" alt="" width="372" height="520" style="--x: ${x}px; --r: ${r}deg" onerror="this.remove()">`,
      ).join(""),
    );
  $("side").innerHTML =
    view === "out"
      ? `<button class="tw" id="in" type="button">${TWITCH}Sign in with Twitch</button><button class="plain" id="sample" type="button">Open a sample pack</button><small>Signing in only tells this site your Twitch name.</small>`
      : view === "gone" && !me.lost
        ? '<a class="plain" href="/">See your own cards</a>'
        : view === "gone"
          ? '<button class="plain" id="reload" type="button">Load again</button>'
          : packs
            ? `<strong>${packs} ${packs === 1 ? "pack" : "packs"} waiting</strong><button class="go" id="open" type="button" ${busy ? "disabled" : ""}>${!busy ? "Open a pack" : saving ? "Saving" : "Opening"}</button><small>5 cards, at least one Rare or better</small>`
            : CARDS.every((c) => have[c.id])
              ? `<strong>Full set: all ${CARDS.length}</strong><small>Nobody can take that from you. New packs only bring doubles now.</small>`
              : `<strong>No packs waiting</strong><small>Get a card pack with channel points on Jun's stream, and it shows up here.</small><a class="plain" href="https://www.twitch.tv/junhots_" target="_blank" rel="noopener">${me?.opened ? "Go to the stream" : "Get a pack on Twitch"}</a>`;
  $("reload")?.addEventListener("click", () => location.reload());
  $("in")?.addEventListener("click", signIn);
  $("sample")?.addEventListener("click", () => begin(true));
  $("open")?.addEventListener("click", () => begin());
}
// A card that plays a clip from the stream says so, also while it is missing
const reel = (c) =>
  c.clip
    ? '<i class="reel"><svg viewBox="0 0 10 12" aria-hidden="true"><path d="M1 1v10l8-5z" fill="currentColor"/></svg><span>Clip</span></i>'
    : "";
const card = (c, pop, badge = true) =>
  have[c.id] || (view === "out" && !secret(c))
    ? `<button class="card have${pop?.has(c.id) ? " pop" : ""}" type="button" data-id="${c.id}" aria-label="${c.name}, ${TIERS[c.tier].name}${c.clip ? ", plays a clip" : ""}"><span class="in"><picture>${c.moment ? `<source media="(max-width: 640px)" srcset="/img/${c.id}-s.webp">` : ""}<img src="/img/${c.id}.webp" alt="" loading="lazy" width="372" height="520"></picture></span>${reel(c)}${badge && fresh.has(c.id) ? '<b class="new">New</b>' : have[c.id] > 1 ? `<b>×${have[c.id]}</b>` : ""}</button>`
    : `<div class="card no" role="img" aria-label="Card ${c.n}, ${view === "out" ? "kept a surprise" : "not found yet"}"><span class="in"><img src="/img/${c.id}-no.webp" alt="" loading="lazy" width="372" height="520">${reel(c)}</span></div>`;

// What the last packs brought, first and together, until it was looked at
function news(pop) {
  const list = filter === "all" && view === "mine" ? CARDS.filter((c) => fresh.has(c.id)).reverse() : [];
  return list.length
    ? `<section class="tier"><h3>New</h3><div class="grid some">${list.map((c) => card(c, pop)).join("")}</div></section>`
    : "";
}
function draw(pop) {
  const own = view === "mine" || view === "other",
    of = (t) => CARDS.filter((c) => c.tier === t),
    none = (t) => !of(t).some((c) => have[c.id]); // (a rarity without a single card goes below the others)
  $("title").textContent = own
    ? `${me.name}'s cards`
    : view === "gone"
      ? me.lost
        ? "The cards didn't load"
        : "No cards here"
      : "Trading cards";
  $("sub").classList.toggle("found", own);
  if (own) $("sub").innerHTML = `<b>${CARDS.filter((c) => have[c.id]).length}</b> of ${CARDS.length} found`;
  else
    $("sub").textContent =
      view === "gone"
        ? me.lost
          ? "Check the connection and load again."
          : `Nobody named ${me.login} has opened a pack yet.`
        : "Get packs with channel points on Jun's stream and open them here. 30 cartoon heroes to find.";
  side();
  $("count").hidden = $("tools").hidden = !own;
  $("set").hidden = view === "gone";
  $("set").querySelector("small").hidden = own;
  $("who").hidden = view !== "mine";
  if (view === "mine") {
    $("who").querySelector("i").textContent = [...me.name][0].toUpperCase();
    $("who").querySelector("span").textContent = me.name;
  }
  $("share").hidden = view !== "mine" || !me.login;
  $("mine-link").hidden = view !== "other";
  if (own) {
    $("count").innerHTML = ORDER.map((t) => {
      const all = of(t),
        n = all.filter((c) => have[c.id]).length;
      return `<div style="--c:var(--${t});--w:${(n / all.length) * 100}%"><b>${n}<small> / ${all.length}</small></b>${TIERS[t].name}<i></i></div>`;
    }).join("");
  }
  for (const b of $("seg").children) b.setAttribute("aria-pressed", b.dataset.f === filter);
  const fits = { all: () => true, have: (c) => have[c.id], no: (c) => !have[c.id], two: (c) => have[c.id] > 1 }[filter];
  $("list").innerHTML =
    view === "gone"
      ? ""
      : news(pop) +
          (own ? [...ORDER].sort((a, b) => none(a) - none(b)) : [...ORDER].reverse())
            .map((t) => {
              const closed = (c) => (own ? !have[c.id] : secret(c)),
                show = of(t)
                  .filter(fits)
                  .sort((a, b) => closed(a) - closed(b) || a.n - b.n);
              return show.length
                ? `<section class="tier"><h3>${mark(t)}${TIERS[t].name}</h3><div class="grid ${t}">${show.map((c) => card(c, null, filter !== "all")).join("")}</div></section>`
                : "";
            })
            .join("") ||
        `<p class="nothing">${{ no: "Nothing is missing. The whole set is found.", two: "No doubles yet." }[filter] || "No cards yet. They show up here once a pack is opened."}</p>`;
  account();
}
function account(sure) {
  const box = $("account");
  box.innerHTML =
    view === "mine"
      ? sure
        ? '<span>Delete all your cards and packs?</span><button class="link" type="button" data-do="forget" data-danger>Delete them for good</button><button class="link" type="button" data-do="no">Keep them</button>'
        : `<span>Signed in as ${esc(me.login || me.name)}</span><button class="link" type="button" data-do="out">Sign out</button><button class="link" type="button" data-do="sure">Delete everything</button>`
      : "";
}
$("account").onclick = async (e) => {
  const what = e.target.dataset.do;
  if (!what) return;
  if (what === "sure" || what === "no") {
    account(what === "sure");
    return $("account").querySelector("button").focus({ preventScroll: true });
  }
  try {
    take(await ask(what === "out" ? "logout" : "forget", {}));
    fresh = new Set();
    filter = "all";
    draw();
    $("said").textContent = what === "out" ? "Signed out." : "Everything kept about you is deleted.";
    scrollTo({ top: 0 });
  } catch {
    $("said").textContent = "That didn't get through. Try again.";
    $("said").scrollIntoView({ block: "center" });
  }
};
$("share").onclick = async () => {
  const link = `${location.origin}/?u=${me.login}`;
  try {
    await navigator.clipboard.writeText(link);
    $("share").textContent = "Copied";
    setTimeout(() => ($("share").textContent = "Copy link to my cards"), 1800);
  } catch {
    prompt("Link to this collection:", link);
  }
};
for (const e of document.querySelectorAll(".inside [data-t]")) e.insertAdjacentHTML("afterbegin", mark(e.dataset.t));

// ---- opening a pack ----
let stage = null,
  loading = null,
  busy = false,
  sample = false, // the pack on the stage is the sample one: nothing is kept
  pack = null, // the pack on the stage: { id, cards }
  saving = null, // the server putting its cards into the collection, from the moment it is torn
  got = [], // turned over so far
  back = null; // where the keyboard goes when the stage closes
const on = () => $("stage").classList.contains("on");

function script(src) {
  return new Promise((ok, no) =>
    document.head.append(Object.assign(document.createElement("script"), { src, onload: ok, onerror: no })),
  );
}
const ready = () =>
  (loading ??= (async () => {
    if (!window.ToonKit) await script("/toon.js");
    const { Stage } = await import(tries ? `./stage.js?${tries}` : "./stage.js"); // (a browser may remember a failed one)
    await window.Cards.fonts();
    window.stage = stage = new Stage($("stage").querySelector("canvas"), ui);
    hear(kept("cards_clip_sound") === "on");
  })().catch((e) => {
    loading = null;
    tries++;
    throw e;
  }));
let tries = 0;
// Why the 3D part isn't there: no 3D on this device, or a download that didn't get through
const no3d = () => {
  try {
    return !document.createElement("canvas").getContext("webgl2");
  } catch {
    return true;
  }
};
// Gets the next pack ready before it is asked for
function warm() {
  const next = view === "mine" && me.next;
  return (window.warmed = (async () => {
    try {
      await ready();
      if (next) await stage.warm(next.cards.map(byId));
    } catch {
      /* no 3D here: see begin() */
    }
  })());
}
// Torn open: the cards are the viewer's from here on, also when the page is closed before they are turned over
function save() {
  if (sample) return (saving = Promise.resolve(null));
  const id = pack.id;
  return (saving = (async () => {
    for (let i = 0; ; i++) {
      try {
        return await ask("keep", { pack: id });
      } catch (e) {
        if (i > 2 || [401, 404].includes(e.status)) return { failed: e.status || 0 };
        await new Promise((ok) => setTimeout(ok, 700 * 2 ** i));
      }
    }
  })());
}
async function begin(asSample = false) {
  if (busy || (!asSample && !me?.next)) return;
  busy = true;
  side();
  let flat = false;
  try {
    await ready();
  } catch {
    flat = no3d();
    if (!flat) {
      busy = false;
      side();
      return ($("said").textContent = "The opening didn't load, so the pack is still closed. Try again in a moment.");
    }
  }
  busy = false;
  sample = asSample;
  pack = asSample ? { cards: SAMPLE } : me.next;
  saving = null;
  ahead = false;
  got = [];
  $("tags").innerHTML = "";
  $("said").textContent = "";
  foot("");
  $("info").hidden = $("prev").hidden = $("next").hidden = true;
  if (flat) {
    // No 3D on this device: the cards go straight into the collection
    if (!asSample) return add("This device can't show the 3D opening, so the cards went straight in. ");
    side();
    return ($("said").textContent = "This device can't show the 3D opening.");
  }
  side();
  show();
  stage.open(pack.cards.map(byId));
}
// The opened pack's cards, now in the collection
async function add(first = "") {
  saving ??= save();
  if (busy) return; // (pressed twice)
  busy = true;
  for (const b of $("foot").querySelectorAll("button")) b.disabled = true;
  const done = keep();
  // A slow connection doesn't hold anyone here: the page comes back, and the cards once they are saved
  if (await Promise.race([done.then(() => false), new Promise((ok) => setTimeout(ok, 1500, true))])) {
    leave();
    side();
    $("said").textContent = "Saving your cards. The connection is slow, so this can take a moment.";
  }
  const pop = await done;
  busy = false;
  filter = "all";
  draw(pop);
  $("said").textContent = first + said;
  leave();
  if (view === "mine" && me.next) warm();
}
let said = "",
  ahead = false; // the pack on the stage is saved, so the next one can be opened
async function keep() {
  const cards = pack.cards.map(byId),
    now = await saving,
    was = have;
  saving = pack = null;
  said = "";
  if (sample) {
    said = "That was a sample. Sign in with Twitch to open your own packs and keep the cards.";
    return null;
  }
  if (now.failed !== undefined) {
    if (now.failed === 401) {
      take({ signedIn: false });
      said = "You were signed out. Sign in again: the pack is still waiting, with the same cards.";
    } else if (now.failed === 404) {
      take((await ask("me").catch(() => null)) || me);
      said = "That pack isn't here any more. Was everything deleted in another window?";
    } else
      said =
        "The cards couldn't be saved just now. The pack is still waiting, with the same cards: open it again in a moment.";
    return null;
  }
  take(now);
  const found = cards.filter((c) => !was[c.id]);
  for (const c of found) fresh.add(c.id);
  said = found.length ? `${found.length} new: ${names(found)}.` : "No new ones this time. They count as doubles.";
  return new Set(found.map((c) => c.id));
}
async function another(e) {
  e.target.disabled = true;
  await keep();
  if (view !== "mine" || !me.next) {
    draw();
    $("said").textContent = said;
    return leave();
  }
  begin();
}

const ui = {
  state(s, st) {
    if (s !== "pack") $("hint").hidden = true;
    if (!["arrive", "pack", "inspect", "off"].includes(s) && pack) saving ??= save();
    if (s === "pack") {
      foot("Tear it open: drag across the top");
      hint(st);
    } else if (s === "table") {
      foot(st.cards.some((c) => c.up) ? "" : `${tap()} a card to turn it over`, [
        ["Flip all", "plain", () => st.all()],
      ]);
    } else if (s === "done") {
      // more packs waiting: the next one is the button to press
      const left = sample ? 0 : me.waiting - 1,
        end = [sample ? "Done" : "Add to collection", left > 0 ? "plain" : "go", () => add()];
      foot("", left > 0 ? [[`Open the next one, ${left} left`, "go next", another], end] : [end]);
      const next = $("foot").querySelector(".next");
      if (next) next.disabled = !ahead;
      $("foot").querySelector("button:enabled").focus({ preventScroll: true });
      const mine = pack;
      saving.then((now) => {
        if (pack !== mine || stage.state !== "done") return;
        if (!now?.next) return $("foot").querySelector(".next")?.remove();
        ahead = true;
        const b = $("foot").querySelector(".next");
        if (b) {
          // (it is the button to press next, unless the keyboard has moved on by itself)
          const here = document.activeElement;
          b.disabled = false;
          if (here === $("foot").lastChild || here === document.body) b.focus({ preventScroll: true });
        } else $("foot").prepend(button("Open the next one", "go", another));
        stage.warm(now.next.cards.map(byId)).catch(() => {});
      });
    } else foot("");
  },
  wake() {
    $("hint").hidden = true;
  },
  size(st) {
    $("stage").classList.toggle("tall", !st.wide);
    if (st.state === "pack" && !$("hint").hidden) hint(st);
    for (const d of $("tags").children) d.w = 0;
  },
  // A card is turned over: its rarity, and whether it is new
  up(c, i, big) {
    const t = c.card.tier,
      isNew = !sample && !have[c.card.id] && !got.includes(c.card.id),
      d = document.createElement("div");
    got.push(c.card.id);
    d.className = "tag";
    d.innerHTML = `${mark(t)}${TIERS[t].name}${isNew ? "<em>New</em>" : ""}`;
    d.hidden = !!big;
    d._c = c;
    $("tags").append(d);
  },
  home(c) {
    for (const d of $("tags").children) if (d._c === c) d.hidden = false;
  },
  focus(yes) {
    if (yes) foot("");
    $("stage").classList.toggle("dim", yes);
  },
  // The clip stays silent after all: the browser didn't allow its sound without a tap
  quiet() {
    for (const b of document.querySelectorAll("#stage .loud")) b.innerHTML = loud()[0];
  },
  // How much of the screen the words under a card need
  low() {
    return innerHeight - $("info").getBoundingClientRect().top;
  },
  frame(st) {
    const [w, h] = st.px,
      k = h / st.vh;
    for (const d of $("tags").children) {
      const c = d._c;
      d.w ||= d.offsetWidth;
      if (d.w)
        d.style.transform = `translate(${w / 2 + c.at.x * k - d.w / 2}px,${h / 2 - (c.at.y - 0.7) * k + Math.min(14, 0.05 * k)}px)`;
    }
  },
  skip(back) {
    ending = `${tap()} to ${back ? "put it back" : "continue"}`;
    foot(ending, stage.focus?.want ? [loud()] : []);
  },
  swipe(way) {
    step(way);
  },
  clip(c, yes) {
    if (stage.state === "focus" && yes) foot($("foot").textContent && ending, [loud()]);
    if (stage.state !== "inspect" || stage.look !== c) return;
    $("how").textContent = about(c.card, yes);
    $("info").querySelector(".loud").style.visibility = "";
  },
  unskip() {
    foot("");
  },
  away() {
    close();
  },
};
const button = (text, cls, f) =>
  Object.assign(document.createElement("button"), { type: "button", className: cls, innerHTML: text, onclick: f });
// The clips are silent until someone asks for the sound
const loud = () => [
  speaker(stage.loud && Sfx.on) + (stage.loud && Sfx.on ? "Mute the clip" : "Turn on the clip's sound"),
  "plain loud",
  (e) => {
    const yes = !(stage.loud && Sfx.on);
    if (yes && !Sfx.on) $("snd").click();
    hear(yes);
    try {
      localStorage.setItem("cards_clip_sound", yes ? "on" : "off");
    } catch {}
    e.currentTarget.innerHTML = loud()[0];
  },
];
const kept = (k) => {
  try {
    return localStorage.getItem(k);
  } catch {}
};
function hear(yes) {
  stage?.hear(yes && Sfx.on);
}
const about = (c, playing) =>
  !c.clip
    ? `${tap()} the card to see it move.`
    : `${c.clip}. ${tap()} the card ${playing === false ? "to play it again" : "for the drawing"}.`;
let ending = ""; // how a card that is near goes back
const tap = () => (matchMedia("(pointer: coarse)").matches ? "Tap" : "Click");
function foot(text, buttons = []) {
  $("foot").innerHTML = text ? `<p>${text}</p>` : "";
  $("foot").append(...buttons.map((b) => button(...b)));
}
// A hand that shows where to drag
function hint(st) {
  const [w, h] = st.px,
    k = (h / st.vh) * st.packSize(),
    e = $("hint");
  e.hidden = false;
  e.style.cssText = `left:${w / 2 - 0.5 * k}px;top:${h / 2 - 0.67 * k}px`;
  e.innerHTML = `<svg width="44" height="44" viewBox="0 0 44 44" style="--far:${0.9 * k}px"><path d="M14 20V8a4 4 0 018 0v9l9 2.200a5 5 0 013.800 5.600L33.500 34a7 7 0 01-7 6h-5a8 8 0 01-6.300-3L8 27.500a3.500 3.500 0 015-4.800z" fill="#fff" stroke="#14121a" stroke-width="3" stroke-linejoin="round"/></svg>`;
}

// ---- the stage over the page ----
const behind = (off) => {
  for (const e of document.body.children) if (e.id !== "stage" && e.tagName !== "SCRIPT") e.inert = off;
};
function show() {
  const e = $("stage");
  e.inert = false;
  e.classList.remove("dim");
  e.classList.add("on");
  document.documentElement.style.setProperty("--bar", `${innerWidth - document.documentElement.clientWidth}px`);
  document.documentElement.classList.add("still");
  behind(true);
  stage.size();
  stage.play();
  e.focus({ preventScroll: true });
}
function leave() {
  const e = $("stage");
  if (!on()) return;
  e.classList.remove("on");
  e.inert = true;
  behind(false);
  document.documentElement.classList.remove("still");
  setTimeout(() => {
    if (on()) return;
    stage.clear();
    stage.stop();
    $("tags").innerHTML = "";
  }, 320);
  (back || $("side").querySelector("button, a"))?.focus({ preventScroll: true });
  back = null;
}
async function close() {
  if (stage?.state === "inspect") {
    const id = stage.look?.card.id,
      e = document.querySelector(".card.away");
    $("info").hidden = $("prev").hidden = $("next").hidden = true;
    e?.scrollIntoView({ block: "nearest" }); // (only moves when the phone was turned in the meantime)
    await stage.putBack(e?.getBoundingClientRect());
    e?.classList.remove("away");
    back = e?.isConnected ? e : document.querySelector(`[data-id="${id}"]`);
    return leave();
  }
  // Not torn yet: the pack stays as it is. Torn: nothing in it is lost
  if (["arrive", "pack"].includes(stage?.state)) {
    pack = null;
    draw();
    leave();
    return warm();
  }
  if (pack) return add();
  leave();
}
// A card from the collection, close up
async function look(el) {
  if (busy) return;
  busy = true;
  const c = byId(el.dataset.id);
  try {
    await ready();
  } catch {
    return ($("said").textContent = no3d()
      ? "This device can't show the cards in 3D."
      : "The card didn't load. Try again in a moment.");
  } finally {
    busy = false;
  }
  if (!el.isConnected) return;
  $("tags").innerHTML = "";
  foot("");
  const from = el.getBoundingClientRect(),
    all = [...$("list").querySelectorAll(".have")],
    news = all.filter((e) => e.closest(".some")),
    rest = all.filter((e) => !e.closest(".some"));
  // (the new ones lie on the page twice: from up there the arrows go through them, and then through the others)
  row = news.includes(el) ? [...news, ...rest.filter((e) => !news.some((o) => o.dataset.id === e.dataset.id))] : rest;
  pack = null;
  show();
  $("info").hidden = false;
  $("prev").hidden = $("next").hidden = row.length < 2;
  $("stage").classList.toggle("many", row.length > 1);
  words(el);
  stage.inspect(c, from);
}
let row = []; // the cards the arrows go through, as they lie on the page
// The next card (1) or the one before (-1), without going back to the page
function step(way) {
  if (stage?.state !== "inspect" || !stage.look || row.length < 2) return;
  const i = row.findIndex((e) => e.classList.contains("away")),
    el = row[(i + way + row.length) % row.length];
  row[i]?.classList.remove("away");
  el.scrollIntoView({ block: "nearest", behavior: "instant" }); // (the page follows, so it goes back into its own place)
  const from = el.getBoundingClientRect();
  words(el);
  stage.step(byId(el.dataset.id), from, way);
}
// What is said about the card that is open
function words(el) {
  const c = byId(el.dataset.id),
    n = have[c.id] || 0,
    i = $("info");
  el.classList.add("away");
  if (fresh.delete(c.id)) {
    const b = document.querySelector(`[data-id="${c.id}"] .new`);
    if (n > 1) Object.assign(b, { className: "", textContent: `×${n}` });
    else b?.remove();
  }
  i.style.setProperty("--c", TIERS[c.tier].edge);
  const list = c.tier === "legendary", // (the others have their numbers on the card)
    name = `<span class="sr">${c.name}. ${c.line}</span>`, // (drawn on the card, so a screen reader needs it here)
    facts = `No.\u00a0${c.n}\u00a0of\u00a0${CARDS.length}${n ? `, ${n} ${n > 1 ? "copies" : "copy"}` : ""}`;
  $("stage").classList.toggle("slim", !list);
  i.classList.toggle("reels", !!c.clip);
  i.innerHTML = list
    ? `${name}<h3>${mark(c.tier)}${TIERS[c.tier].name}</h3><dl>${STATS.map((s, k) => `<dt>${s}</dt><i style="--w:${c.stats[k] * 10}%"></i><dd>${c.stats[k]}</dd>`).join("")}</dl><p><b>${TIERS[c.tier].name}. </b>${facts}. <span id="how">${about(c)}</span></p>`
    : `${name}<p><strong>${mark(c.tier)}${TIERS[c.tier].name}</strong> ${facts}<br><span id="how">${about(c)}</span></p>`;
  // (its place is kept from the start, so nothing jumps when the clip begins)
  if (c.clip) i.append(Object.assign(button(...loud()), { style: "visibility: hidden" }));
}

// ---- buttons, keys and the mouse ----
try {
  Sfx.on = localStorage.getItem("cards_sound") !== "off";
} catch {}
const speaker = (yes) =>
  `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 8v4h3l4 3.500v-11L6 8z" fill="currentColor"/>${yes ? '<path d="M13 7.500a3.500 3.500 0 010 5M15.500 5a7 7 0 010 10"/>' : '<path d="M13.500 8l4 4M17.500 8l-4 4"/>'}</svg>`;
function sound() {
  $("snd").setAttribute("aria-pressed", Sfx.on);
  $("snd").innerHTML = speaker(Sfx.on);
}
sound();
$("snd").onclick = () => {
  Sfx.on = !Sfx.on;
  try {
    localStorage.setItem("cards_sound", Sfx.on ? "on" : "off");
  } catch {}
  sound();
  if (!Sfx.on) hear(false);
  else if (kept("cards_clip_sound") === "on") hear(true);
  for (const b of document.querySelectorAll("#stage .loud")) b.innerHTML = loud()[0];
};
$("shut").onclick = close;
$("prev").onclick = () => step(-1);
$("next").onclick = () => step(1);
$("pimg").onclick = () => (view === "out" ? begin(true) : begin());
addEventListener("keydown", (e) => {
  if (!on()) return;
  if (e.key === "Escape") return e.repeat || close();
  const way = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
  if (way && !e.altKey && !e.ctrlKey && !e.metaKey) return e.repeat || step(way); // (Alt and an arrow is "back")
  if (e.key !== "Enter" && e.key !== " ") return;
  if (e.repeat) return e.preventDefault();
  if (e.target.closest("button")) return;
  if (stage.state === "pack") {
    e.preventDefault();
    stage.wake();
    stage.finish();
  } else if (stage.state === "focus") {
    e.preventDefault();
    stage.skip?.();
  }
});
$("seg").onclick = (e) => {
  const f = e.target.dataset.f;
  if (!f) return;
  filter = f;
  draw();
};
$("list").addEventListener("click", (e) => {
  const c = e.target.closest(".have");
  if (c) look(c);
});
$("list").addEventListener("pointermove", (e) => {
  const c = e.target.closest(".have");
  if (!c || e.pointerType === "touch") return;
  const r = c.getBoundingClientRect(),
    x = (e.clientX - r.x) / r.width,
    y = (e.clientY - r.y) / r.height,
    set = (k, v) => c.style.setProperty(k, v);
  set("--ry", `${(x - 0.5) * 22}deg`);
  set("--rx", `${(0.5 - y) * 18}deg`);
  set("--mx", `${x * 100}%`);
  set("--my", `${y * 100}%`);
});
start();

// ---- visit counts for Jun's /stats/ page (src/stats.js, and public/nav.js for junhots.com): no cookies, no ids ----
try {
  if (navigator.doNotTrack !== "1" && !navigator.globalPrivacyControl) {
    const today = new Date().toISOString().slice(0, 10),
      first = localStorage.getItem("cards_first") || today;
    localStorage.setItem("cards_first", first);
    const hit = (k, t = "") =>
      navigator.sendBeacon?.("/api/hit", JSON.stringify({ k, p: "cards", t, r: first < today ? 1 : 0 }));
    hit("view");
    document.addEventListener("click", (e) => {
      const host = e.target.closest?.("a[href]")?.hostname || "",
        t = Object.entries({ "twitch.tv": "twitch", "discord.gg": "discord", "youtube.com": "youtube", "x.com": "x" });
      const to = t.find(([site]) => host.replace("www.", "") === site);
      if (to) hit("click", to[1]);
    });
  }
} catch {}
