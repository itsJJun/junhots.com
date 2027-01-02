// "Your match history" (/games/?v=you): a visitor picks their Heroes of the Storm folder and their own games show
// like Jun's. The replays are read right here in the browser (public/replay/worker.js) and the games are kept in
// this browser only (IndexedDB). Nothing is uploaded, no names are kept: only heroes, results and score lines.
(() => {
  const DB = "junhots-my-games";
  // Bump when the reader learns to read more (older builds, new modes): replays it left out are then read again.
  const READER = "3";
  // A replay whose game is here. Bump when games carry something new ("g3": the timeline and where deaths happened):
  // games read before are then read again the next time the visitor picks the folder.
  const GOT = "g3";
  // Left out on purpose, so not read again until READER changes. Anything else (unreadable, a hero the site doesn't
  // know yet) is tried again on the next "Add new games".
  const FINAL = new Set(["mode", "no result", "old"]);

  // Storage: IndexedDB, or this visit only when the browser won't allow it (some private modes)
  let mem = null,
    dbP = null,
    persistAsked = false;
  const useMem = () => (mem ||= { games: new Map(), seen: new Map() });
  const open = () =>
    (dbP ||= new Promise((ok, bad) => {
      const r = indexedDB.open(DB, 1);
      r.onupgradeneeded = () => {
        r.result.createObjectStore("games", { keyPath: "id" });
        r.result.createObjectStore("seen"); // replay files already read (key: path|size|time): GOT or READER
      };
      r.onsuccess = () => ok(r.result);
      r.onerror = () => bad(r.error);
      r.onblocked = () => bad(new Error("blocked"));
    }));
  const tx = async (mode, fn) => {
    const db = await open();
    return new Promise((ok, bad) => {
      const t = db.transaction(["games", "seen"], mode),
        out = fn(t.objectStore("games"), t.objectStore("seen"));
      t.oncomplete = () => ok(out);
      t.onerror = t.onabort = () => bad(t.error || new Error("aborted"));
    });
  };
  const req = (r) => new Promise((ok) => (r.onsuccess = () => ok(r.result)));
  async function allGames() {
    if (mem) return [...mem.games.values()];
    try {
      let p;
      await tx("readonly", (g) => (p = req(g.getAll())));
      return (await p) || [];
    } catch {
      return [...useMem().games.values()];
    }
  }
  async function allSeen() {
    if (mem) return mem.seen;
    try {
      let k, v;
      await tx("readonly", (_, s) => {
        k = req(s.getAllKeys());
        v = req(s.getAll());
      });
      const [keys, vals] = await Promise.all([k, v]);
      return new Map(keys.map((x, i) => [x, vals[i]]));
    } catch {
      return useMem().seen;
    }
  }
  // Games and their files in one go, so a file is never marked read without its game
  async function save(games, seen) {
    if (!games.length && !seen.length) return;
    if (!mem)
      try {
        await tx("readwrite", (g, s) => {
          games.forEach((x) => g.put(x));
          seen.forEach(([k, v]) => s.put(v, k));
        });
        // Ask the browser to keep them (Safari clears site data after 7 days without a visit otherwise)
        if (games.length && !persistAsked) {
          persistAsked = true;
          navigator.storage?.persist?.().catch(() => {});
        }
        return;
      } catch {
        useMem();
      }
    games.forEach((x) => mem.games.set(x.id, x));
    seen.forEach(([k, v]) => mem.seen.set(k, v));
  }
  async function forget() {
    if (mem) return void (mem.games.clear(), mem.seen.clear());
    await tx("readwrite", (g, s) => {
      g.clear();
      s.clear();
    }).catch(() => {});
  }

  const esc = (s) =>
    String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const mac = /Mac/.test(navigator.platform || navigator.userAgent) && !("ontouchend" in document);
  const PATH = mac
    ? {
        show: "~/Library/Application Support/Blizzard/Heroes of the Storm/Accounts",
        copy: "~/Library/Application Support/Blizzard/Heroes of the Storm/Accounts",
        tip: "In the folder window, press Cmd+Shift+G and paste it.",
      }
    : {
        show: "Documents\\Heroes of the Storm\\Accounts",
        copy: "%USERPROFILE%\\Documents\\Heroes of the Storm\\Accounts",
        tip: "Paste it in the folder window's address bar. If your Documents are in OneDrive, it's in OneDrive\\Documents.",
      };
  const phone = () => matchMedia("(pointer: coarse)").matches && !matchMedia("(hover: hover)").matches;
  const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
  // When a replay was played: its name starts with the local date and time ("2026-12-22 23.38.54 Sky Temple")
  const played = (f) => {
    const m = /^(\d{4})-(\d\d)-(\d\d) (\d\d)\.(\d\d)\.(\d\d)/.exec(f.name);
    return m ? new Date(+m[1], m[2] - 1, +m[3], +m[4], +m[5], +m[6]).getTime() : f.lastModified;
  };
  // Run a worker to the end; resolves even if it crashes
  const run = (msg, onMsg) =>
    new Promise((ok) => {
      const w = new Worker(new URL("/replay/worker.js", location.href), { type: "module" });
      const end = (v) => {
        w.terminate();
        ok(v);
      };
      w.onmessage = ({ data }) => onMsg(data, end);
      w.onerror = w.onmessageerror = () => end({ error: true });
      w.postMessage(msg);
    });

  // Under the title: the folder button when there are no games yet, then a slim line to add more or forget them
  function panel(box, { count, onGames }) {
    let reading = false;
    const input = document.createElement("input");
    input.type = "file";
    input.multiple = true;
    input.webkitdirectory = true;
    input.hidden = true;
    input.addEventListener("change", () => {
      const files = [...input.files];
      input.value = "";
      read(files);
    });
    const memNote = () =>
      mem
        ? `<p class="mg-note">This browser won't let the page keep data, so your games go away when you close the tab.</p>`
        : "";

    function draw(n, note = "") {
      count = n;
      if (reading) return;
      box.removeAttribute("role");
      if (!n) {
        box.className = "mg mg-empty";
        box.innerHTML = phone()
          ? `<h2>See your own games here</h2><p>Your replays are on your PC. Open this page there, pick your Heroes of the Storm folder, and your games show up here like Jun's.</p>
             <button class="mg-go" type="button" data-copy="${esc(location.href)}" aria-label="Copy this page's link">Copy link for your PC</button>${note}`
          : `<h2>See your own games like Jun's</h2>
             <p>Pick your Heroes of the Storm folder. Your games show up here with both teams, your talents and the scoreboard, next to how Jun plays the same heroes.</p>
             <button class="mg-go" type="button" data-pick>Choose your HotS folder</button>
             <p class="mg-up">Your browser will ask to "upload" the files: click Upload. That only lets this page read them. Nothing is sent.</p>
             <p class="mg-safe"><svg viewBox="0 0 16 16" aria-hidden="true"><rect x="3.5" y="7" width="9" height="6.5" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>Your replays never leave this ${mac ? "Mac" : "PC"}. They're read right here in your browser.</p>
             <p class="mg-help">Pick the <b>Accounts</b> folder: <code>${esc(PATH.show)}</code> <button class="mg-link" type="button" data-copy="${esc(PATH.copy)}" aria-label="Copy the folder's path">Copy</button><br>${esc(PATH.tip)}</p>${note}${memNote()}`;
        return;
      }
      box.className = "mg mg-line";
      box.innerHTML = `<span class="mg-acts"><button class="mg-link" type="button" data-pick>Add new games</button><button class="mg-link mg-quiet" type="button" data-forget>Forget my games</button></span>${note}${memNote()}`;
    }
    box.addEventListener("click", async (e) => {
      const b = e.target.closest("button");
      if (!b || reading) return;
      if (b.hasAttribute("data-pick")) input.click();
      if (b.dataset.copy) {
        const ok = await navigator.clipboard?.writeText(b.dataset.copy).then(
          () => true,
          () => false,
        );
        const t = b.textContent;
        b.textContent = ok ? "Copied" : "Couldn't copy";
        setTimeout(() => (b.textContent = t), 1400);
      }
      if (b.hasAttribute("data-forget")) {
        if (!confirm("Remove your games from this browser? Your replay files stay where they are.")) return;
        await forget();
        onGames([], { reset: true, final: true });
        draw(0);
        box.querySelector("button")?.focus();
      }
    });
    box.after(input);

    async function read(picked) {
      const files = picked.filter((f) => /\.stormreplay$/i.test(f.name));
      if (!files.length)
        return draw(count, `<p class="mg-note">No replays in that folder. Pick <code>${esc(PATH.show)}</code>.</p>`);
      reading = true;
      const hadFocus = box.contains(document.activeElement);
      let note = "";
      try {
        note = await readAll(files);
      } catch {
        note = `<p class="mg-note">Something went wrong while reading. Try again, or pick the Accounts folder.</p>`;
      } finally {
        reading = false;
        const n = (await allGames()).length;
        onGames([], { final: true });
        draw(n, note);
        if (hadFocus) box.querySelector("button")?.focus(); // the button that had focus is gone
      }
    }

    async function readAll(files) {
      const seen = await allSeen();
      let todo = files
        .map((file) => {
          const path = file.webkitRelativePath || file.name;
          return {
            file,
            key: `${path}|${file.size}|${file.lastModified}`,
            toon: (/\d+-Hero-\d+-\d+/.exec(path) || [""])[0],
            at: played(file),
          };
        })
        .filter((f) => ![GOT, READER].includes(seen.get(f.key)))
        .sort((a, b) => b.at - a.at); // newest first
      if (!todo.length) return `<p class="mg-note">No new games since last time.</p>`;
      box.className = "mg mg-line mg-reading";
      box.setAttribute("role", "status");
      box.innerHTML = `<span class="mg-count">Getting ready…</span><span class="mg-bar"><i></i></span>`;
      const label = box.querySelector(".mg-count"),
        bar = box.querySelector(".mg-bar i");
      const heroIds = await fetch("/replay/hero-ids.json").then((r) => (r.ok ? r.json() : Promise.reject()));
      // Replays outside an account folder: you are the one player in every one of them
      let toon = "";
      const loose = todo.filter((f) => !f.toon);
      if (loose.length) {
        toon = await run({ toons: loose.slice(0, 300).map((f) => f.file) }, (d, end) => end(d.toon));
        if (typeof toon !== "string") toon = "";
        if (!toon) todo = todo.filter((f) => f.toon);
        if (!todo.length)
          return `<p class="mg-note">We couldn't tell which player is you. Pick your <b>Accounts</b> folder: <code>${esc(PATH.show)}</code>.</p>`;
      }
      const fromPath = new Set(todo.filter((f) => f.toon).map((f) => f.key));
      const maps = window.MAPS || [];
      const n = Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) - 1));
      const total = todo.length;
      let done = 0,
        added = 0,
        old = 0,
        bad = 0,
        failed = false,
        batch = [],
        marks = [];
      label.textContent = `Reading 0 of ${total} replays…`;
      const flush = () => {
        const g = batch,
          k = marks;
        batch = [];
        marks = [];
        if (g.length) onGames(g, { final: false });
        return save(g, k);
      };
      const timer = setInterval(flush, 500);
      try {
        await Promise.all(
          Array.from({ length: n }, (_, i) =>
            run(
              {
                // every worker starts at the newest of its share
                files: todo
                  .filter((_, j) => j % n === i)
                  .map(({ file, key, toon: t }) => ({ file, key, toon: t || toon })),
                heroIds,
                maps,
                toon,
              },
              (d, end) => {
                if (d.done) return end(d);
                done++;
                if (d.game) {
                  batch.push(d.game);
                  marks.push([d.key, GOT]);
                  added++;
                } else if (FINAL.has(d.skip) || (d.skip === "not you" && fromPath.has(d.key))) {
                  marks.push([d.key, READER]);
                  if (d.skip === "old") old++;
                } else bad++;
                label.textContent = `Reading ${done} of ${total} replays…`;
                bar.style.width = (100 * done) / total + "%";
              },
            ).then((r) => r?.error && (failed = true)),
          ),
        );
      } finally {
        clearInterval(timer);
        await flush();
      }
      if (failed && !done)
        return `<p class="mg-note">The replay reader didn't load. Check your connection and try again.</p>`;
      const notes = [];
      if (!added && bad < done)
        notes.push(
          `${plural(done, "replay")} read, but none had a game we could show (Versus AI, custom games and other players' replays are left out).`,
        );
      if (old) notes.push(`${plural(old, "replay")} from before 2021 can't be read yet.`);
      if (bad) notes.push(`${plural(bad, "replay")} couldn't be read. They'll be tried again next time.`);
      if (failed && done < total) notes.push(`Reading stopped early. Click Add new games to read the rest.`);
      return notes.length ? `<p class="mg-note">${notes.join(" ")}</p>` : "";
    }
    draw(count);
    return { draw };
  }

  // You vs Jun: the visitor's most played heroes (3+ games) next to Jun's ranked record on them, and how close their
  // usual talents are to Jun's build. Jun's games are ranked, so Storm League games are compared when there are
  // enough, else the mode picked in the filter, else all.
  const LV = [1, 4, 7, 10, 13, 16, 20];
  const MIN = 5; // games before a win rate is shown (fewer: the record)
  function vsJun(box, all, jun, builds, kit, mode = "") {
    const sl = all.filter((g) => g.mode === "Storm League");
    const label = mode || (sl.length >= MIN ? "Storm League" : "");
    const mine = label ? all.filter((g) => g.mode === label) : all;
    const per = {};
    for (const g of mine) {
      const s = (per[g.hero] ||= { id: g.hero, n: 0, w: 0, t: LV.map(() => ({})) });
      s.n++;
      if (g.result === "win") s.w++;
      [...(g.me?.t || "")].forEach((c, i) => c !== "0" && i < 7 && (s.t[i][c] = (s.t[i][c] || 0) + 1));
    }
    const top = Object.values(per)
      .filter((s) => s.n >= 3)
      .sort((a, b) => b.n - a.n)
      .slice(0, 4);
    if (!top.length) return void (box.hidden = true);
    const jr = {};
    for (const g of jun) {
      const s = (jr[g.hero] ||= { n: 0, w: 0 });
      s.n++;
      if (g.result === "win") s.w++;
    }
    const rate = (s) => (100 * s.w) / s.n;
    const stat = (who, s) =>
      s
        ? `<span class="vj-st vj-${who.toLowerCase()}${s.n < MIN ? " few" : ""}"><small>${who}</small><span class="vj-bar"><i class="${s.w * 2 >= s.n ? "up" : "down"}" style="width:${rate(s)}%"></i></span>${
            s.n < MIN
              ? `<b>${s.w}–${s.n - s.w}</b><small></small>`
              : `<b>${Math.round(rate(s))}%</b><small>${s.n}</small>`
          }</span>`
        : `<span class="vj-st vj-${who.toLowerCase()}"><small>${who}</small><small class="vj-none">no games yet</small></span>`;
    let ahead = 0,
      both = 0;
    const row = (s) => {
      const h = kit.byId[s.id],
        name = esc(h?.name || s.id),
        j = jr[s.id],
        list = builds?.[s.id] || [];
      let delta = "";
      if (s.n >= MIN && j?.n >= MIN) {
        const d = Math.round(rate(s) - rate(j));
        both++;
        if (d > 0) ahead++;
        delta = `<span class="${d >= 0 ? "up" : "down"}" title="Your win rate minus Jun's">${d > 0 ? "+" : d < 0 ? "−" : "±"}${Math.abs(d)}</span>`;
      }
      // Your usual talent on each level, held against the one of Jun's builds it's closest to (his recommended
      // one wins a tie)
      const usual = s.t.map((c) => Object.entries(c).sort((x, y) => y[1] - x[1])[0]?.[0]);
      const rows = usual.filter(Boolean).length;
      const offOf = (b) =>
        LV.filter(
          (_, i) => usual[i] && !(String(b.picks?.[i]) === usual[i] || String(b.alt?.[i] || "").includes(usual[i])),
        );
      let b = null,
        off = [];
      for (const x of [...list].sort((p, q) => !!q.rec - !!p.rec)) {
        const o = offOf(x);
        if (!b || o.length < off.length) [b, off] = [x, o];
      }
      const bn = b && list.length > 1 && b.name ? `Jun's “${esc(b.name)}” build` : "Jun's build";
      let tal = "";
      if (b && rows)
        tal = !off.length
          ? `Same talents as ${bn}`
          : off.length <= 3
            ? `Same as ${bn} except Lvl ${off.join(", ")}`
            : `Different from ${bn} on ${off.length} of ${rows} levels`;
      const inner = `<img src="/img/heroes/${s.id}.webp" alt=""><b class="vj-name">${name}</b>${stat("You", s)}${stat("Jun", j)}<span class="vj-d">${delta}</span><span class="vj-tal">${tal}</span>`;
      return b
        ? `<a class="vj-row" href="/builds/${s.id}" title="See Jun's ${name} build">${inner}<svg class="vj-go" viewBox="0 0 16 16" aria-hidden="true"><path d="M6 3.5 10.5 8 6 12.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></a>`
        : `<div class="vj-row">${inner}</div>`;
    };
    const rows = top.map(row).join("");
    const verdict = both
      ? `You out-win Jun on <b>${ahead} of ${both}</b> heroes`
      : `Win rates show from ${MIN} games on a hero`;
    box.innerHTML = `<div class="vj-h"><h2>You vs Jun${label ? ` <span>· ${esc(label)}</span>` : ""}</h2><p>${verdict}</p></div><div class="vj-list">${rows}</div>`;
    box.hidden = false;
  }

  window.myGames = { load: allGames, panel, vsJun };
})();
