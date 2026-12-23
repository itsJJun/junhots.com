// The year in review (Match history ?y=2026, the /2026/ share link and its picture).
// yearStats() works it all out from the /api/games list the page already loaded (no extra requests);
// yearCard() draws the 1200x630 share picture on a canvas (tools/make_year_card.mjs saves the link preview
// copy, public/img/og/_2026.jpg, the same way).
(() => {
  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const NIGHT_GAP = 3 * 3600e3; // games less than 3 hours apart are the same stream night
  // Games count on the stream's day in Jun's time zone (his Twitch schedule's), 6 hours back, so the
  // New Year's Eve stream that runs past midnight is all 2026, for every visitor wherever they are.
  // The overlay's tierlist.year_review() counts the same way.
  const TZ = "America/Chicago",
    SHIFT = 6 * 3600e3;
  const parts = new Intl.DateTimeFormat("en", { timeZone: TZ, year: "numeric", month: "numeric" });
  const streamDate = (t) => {
    const p = Object.fromEntries(parts.formatToParts(new Date(t - SHIFT)).map((x) => [x.type, x.value]));
    return { year: +p.year, month: +p.month - 1 };
  };
  window.yearOf = (t) => streamDate(t).year;
  const day = (t) => new Date(t - SHIFT).toLocaleDateString("en", { timeZone: TZ, month: "short", day: "numeric" });

  // games: /api/games rows (any order); year: 2026. Returns null when the year has no games.
  window.yearStats = (games, year) => {
    const list = games
      .filter((g) => (g.result === "win" || g.result === "loss") && yearOf(g.at) === year)
      .sort((a, b) => a.at - b.at);
    if (!list.length) return null;
    const won = (g) => g.result === "win";
    const n = list.length,
      w = list.filter(won).length;
    const hours = list.reduce((a, g) => a + (g.len || 0), 0) / 3600;

    // Per hero and per map: games and wins
    const tally = (key) => {
      const out = {};
      for (const g of list) {
        const k = key(g);
        if (!k) continue;
        const s = (out[k] ||= { id: k, n: 0, w: 0 });
        s.n++;
        s.w += won(g);
      }
      // ties: more wins, then by id (tierlist.year_review sorts the same way)
      return Object.values(out).sort((a, b) => b.n - a.n || b.w - a.w || (a.id < b.id ? -1 : 1));
    };
    const heroes = tally((g) => g.hero),
      maps = tally((g) => g.map);
    // "Best" only counts heroes/maps played often enough that the win rate means something
    const byRate = (rows, least) => rows.filter((r) => r.n >= least).sort((a, b) => b.w / b.n - a.w / a.n || b.n - a.n);
    const winRates = byRate(heroes, Math.max(15, Math.round(n * 0.04)));
    const bestMap = byRate(maps, Math.max(8, Math.round(n * 0.03)))[0] || null;

    const months = MONTHS.map((name, i) => {
      const m = list.filter((g) => streamDate(g.at).month === i);
      return { name, n: m.length, w: m.filter(won).length };
    });

    // Longest run of wins in a row
    let streak = null,
      run = [];
    for (const g of list) {
      if (won(g)) {
        run.push(g);
        if (!streak || run.length > streak.length) streak = [...run];
      } else run = [];
    }

    // Stream nights: the night with the most games
    const nights = [];
    for (const g of list) {
      const cur = nights[nights.length - 1];
      if (cur && g.at - cur[cur.length - 1].at < NIGHT_GAP) cur.push(g);
      else nights.push([g]);
    }
    const night = nights.reduce((a, b) => (b.length > a.length ? b : a));

    // Awards: MVP count
    const isMvp = (g) => (g.me?.aw || []).some((a) => a.toLowerCase() === "mvp");
    const mvp = list.filter(isMvp).length;
    const mvpHeroes = tally((g) => (isMvp(g) ? g.hero : "")).slice(0, 3); // n = MVPs on that hero

    // Best game: a win, then the best (kills + assists) / deaths; on a tie MVP, then any award, then the newest
    const ratio = (g) => ((g.me?.k || 0) + (g.me?.a || 0)) / Math.max(1, g.me?.d || 0);
    const awardRank = (g) => ((g.me?.aw || []).some((a) => a.toLowerCase() === "mvp") ? 2 : g.me?.aw?.length ? 1 : 0);
    const best =
      list
        .filter((g) => g.me)
        .sort((a, b) => won(b) - won(a) || ratio(b) - ratio(a) || awardRank(b) - awardRank(a) || b.at - a.at)[0] ||
      null;

    return {
      year,
      list,
      n,
      w,
      l: n - w,
      pct: Math.round((100 * w) / n),
      hours: Math.round(hours),
      plural: (k, word) => `${k.toLocaleString("en-US")} ${word}${k === 1 ? "" : "s"}`,
      first: list[0].at,
      last: list[n - 1].at,
      heroes,
      maps,
      winRates, // heroes played often enough, best win rate first
      bestMap,
      months,
      streak: streak && streak.length >= 3 ? streak : null,
      night: { games: night, w: night.filter(won).length, at: night[0].at },
      nights: nights.length,
      mvp,
      mvpHeroes,
      best,
      day,
    };
  };

  // The share picture: 1200 x 630 (scale 2 = 2400 x 1260 for "Save picture").
  // names: hero id -> name. Resolves when the hero paintings have loaded and the card is drawn.
  window.yearCard = async (canvas, S, names, scale = 1) => {
    const W = 1200,
      H = 630;
    canvas.width = W * scale;
    canvas.height = H * scale;
    const c = canvas.getContext("2d");
    c.scale(scale, scale);
    await Promise.all(
      ["700 150px Sora", "700 34px Sora", "500 22px 'Geist Mono'", "500 28px Geist", "600 20px Geist"].map((f) =>
        document.fonts.load(f).catch(() => null),
      ),
    );
    const top = S.heroes.slice(0, 3);
    const load = (src) =>
      new Promise((ok) => {
        const im = new Image();
        im.onload = () => ok(im);
        im.onerror = () => ok(null);
        im.src = src;
      });
    const art = await Promise.all(top.map((h) => load(`/img/art-lg/${h.id}.webp`)));

    c.fillStyle = "#12100f";
    c.fillRect(0, 0, W, H);

    // Right: the three most played heroes as tall paintings side by side, fading into the dark on the left
    const SW = 180,
      GAP = 6,
      X0 = W - 3 * SW - 2 * GAP;
    top.forEach((h, i) => {
      const x = X0 + i * (SW + GAP),
        im = art[i];
      c.save();
      c.beginPath();
      c.rect(x, 0, SW, H);
      c.clip();
      c.fillStyle = "#1a1716";
      c.fillRect(x, 0, SW, H);
      if (im) {
        // cover, anchored to the top (faces are near the top of the paintings)
        // cover, a little zoomed and framed on the face like the site's art band (object-position 50% 16%)
        const s = Math.max(SW / im.width, H / im.height) * 1.15,
          dw = im.width * s,
          dh = im.height * s;
        c.drawImage(im, x + (SW - dw) / 2, (H - dh) * 0.16, dw, dh);
      }
      // dark at the bottom for the name
      const fade = c.createLinearGradient(0, H * 0.5, 0, H);
      fade.addColorStop(0, "rgba(18,16,15,0)");
      fade.addColorStop(1, "rgba(18,16,15,0.94)");
      c.fillStyle = fade;
      c.fillRect(x, 0, SW, H);
      c.restore();
    });
    // the paintings fade out to the left
    const left = c.createLinearGradient(X0 - 140, 0, X0 + 24, 0);
    left.addColorStop(0, "rgba(18,16,15,1)");
    left.addColorStop(1, "rgba(18,16,15,0)");
    c.fillStyle = left;
    c.fillRect(X0 - 140, 0, 164, H);
    // names under each painting
    top.forEach((h, i) => {
      const x = X0 + i * (SW + GAP);
      c.fillStyle = "#f4efec";
      c.font = "600 24px Geist, sans-serif";
      c.fillText(fit(c, names[h.id] || h.id, SW - 30), x + 16, H - 66);
      c.fillStyle = "#b3aaa4";
      c.font = "500 20px 'Geist Mono', monospace";
      c.fillText(S.plural(h.n, "game"), x + 16, H - 36);
    });

    // Left: words. Top: the year; middle: the one big number; then three facts; bottom: the name and the link.
    const X = 72;
    c.textBaseline = "alphabetic";
    c.font = "700 50px Sora, sans-serif";
    c.fillStyle = "#f26a4b";
    c.fillText(String(S.year), X, 120);
    const yw = c.measureText(String(S.year)).width;
    c.fillStyle = "#a89f99";
    c.font = "600 50px Sora, sans-serif";
    c.fillText(" in review", X + yw, 120);

    c.fillStyle = "#f4efec";
    c.font = "700 184px Sora, sans-serif";
    track(c, S.n.toLocaleString("en-US"), X - 8, 312, -8);
    c.font = "500 32px Geist, sans-serif";
    c.fillStyle = "#cdc6c1";
    c.fillText("ranked games", X, 366);

    // three facts in a row: big value, small label
    const facts = [[`${S.pct}%`, "wins"]];
    if (S.hours) facts.push([S.hours.toLocaleString("en-US"), S.hours === 1 ? "hour" : "hours"]);
    if (S.mvp) facts.push([String(S.mvp), S.mvp === 1 ? "MVP" : "MVPs"]);
    if (facts.length < 3) facts.push([String(S.heroes.length), S.heroes.length === 1 ? "hero" : "heroes"]);
    let fx = X;
    for (const [v, k] of facts) {
      c.fillStyle = "#f4efec";
      c.font = "600 40px 'Geist Mono', monospace";
      c.fillText(v, fx, 456);
      const vw = c.measureText(v).width;
      c.fillStyle = "#a89f99";
      c.font = "500 26px Geist, sans-serif";
      c.fillText(k, fx + vw + 10, 456);
      fx += vw + 10 + c.measureText(k).width + 36;
    }

    c.font = "700 34px Sora, sans-serif";
    c.fillStyle = "#f4efec";
    c.fillText("Jun", X, H - 62);
    const jw = c.measureText("Jun").width;
    c.fillStyle = "#f26a4b";
    c.fillText("HotS", X + jw, H - 62);
    const lw = jw + c.measureText("HotS").width;
    c.font = "500 26px 'Geist Mono', monospace";
    c.fillStyle = "#a89f99";
    c.fillText("junhots.com/", X + lw + 28, H - 64);
    const uw = c.measureText("junhots.com/").width;
    c.fillStyle = "#f4efec";
    c.fillText(String(S.year), X + lw + 28 + uw, H - 64);
    return canvas;
  };
  // Shorten a name to fit a width
  function fit(c, s, max) {
    if (c.measureText(s).width <= max) return s;
    while (s.length > 1 && c.measureText(s + "…").width > max) s = s.slice(0, -1);
    return s + "…";
  }
  // Text with tighter letter spacing (big Sora numbers look loose at 0)
  function track(c, s, x, y, t) {
    for (const ch of s) {
      c.fillText(ch, x, y);
      x += c.measureText(ch).width + t;
    }
  }
})();
