// A copy of hots-overlay assets/buddy/toon.js (the stream buddy's cartoon heroes) that also hands out its drawing
// parts as window.ToonKit. Loaded only when a card is shown in 3D.
// The cartoon heroes of the stream buddy: one round shape, one thick line, flat colours, and two or three things that
// say who it is. Everything here is our own drawing, made with 2D canvas calls: no pictures, no films.
// Toon is one hero at his desk; Cartoon, at the end, is what the page (cat.html) talks to.
"use strict";
(() => {
  const W = 612, H = 506, INK = "#14121a", LW = 6.5;

  // ---- the desk: a point (u along the edge, v towards the viewer) on it
  const A = [80, 238], U = [.984, .176], V = [-.40, .86], DU = 530, DV = 168;
  const on = (u, v) => [A[0] + U[0] * u + V[0] * v, A[1] + U[1] * u + V[1] * v];
  const BASE = 258; // where along the edge he sits

  // the keyboard faces him: seen from here the letters stand on their heads
  const SETS = { // the app's own choice: five big keys, or all ten
    big: { r: [272, 90, 58, 58], e: [334, 90, 58, 58], w: [396, 90, 58, 58], q: [458, 90, 58, 58], space: [272, 42, 244, 38] },
    full: { r: [272, 60, 58, 44], e: [334, 60, 58, 44], w: [396, 60, 58, 44], q: [458, 60, 58, 44], space: [272, 20, 182, 31], a: [458, 20, 58, 31], 4: [272, 113, 58, 44], 3: [334, 113, 58, 44], 2: [396, 113, 58, 44], 1: [458, 113, 58, 44] },
  };
  const PAD = [34, 30, 194, 118];

  const TILT = -.05; // he sits a little back from the edge, towards our right
  const TAU = Math.PI * 2, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t;
  const P = (d) => new Path2D(d);
  const path = (pts, closed) => { const p = new Path2D(); pts.forEach((q, i) => (i ? p.lineTo(q[0], q[1]) : p.moveTo(q[0], q[1]))); if (closed) p.closePath(); return p; };

  // a shape with the thick line outside it, a little heavier below, like a pen would do it
  function ink(x, p, fill, w = LW) {
    x.lineJoin = "round"; x.lineCap = "round"; x.strokeStyle = x.fillStyle = INK; x.lineWidth = w * 2;
    x.stroke(p); x.fill(p);
    x.save(); x.translate(0, w * .28); x.stroke(p); x.restore();
    if (fill) { x.fillStyle = fill; x.fill(p); }
  }
  const line = (x, p, w = LW, c = INK) => { x.lineJoin = x.lineCap = "round"; x.lineWidth = w; x.strokeStyle = c; x.stroke(p); };
  const fill = (x, p, c) => { x.fillStyle = c; x.fill(p); };

  let HOT = 0; // how red a face is, 0 to 1 (mashing R)
  const hot = (c) => HOT ? "#" + [1, 3, 5].map((i, k) => Math.round(mix(parseInt(c.slice(i, i + 2), 16), [240, 22, 24][k], HOT * .78)).toString(16).padStart(2, "0")).join("") : c;

  // a short arm: from the shoulder s to the paw p, with a bow to the side, thick all the way
  function limb(s, p, bow, w0, w1) {
    const dx = p[0] - s[0], dy = p[1] - s[1], l = Math.hypot(dx, dy) || 1, m = [(s[0] + p[0]) / 2 - dy / l * bow, (s[1] + p[1]) / 2 + dx / l * bow];
    const L = [], R = [], N = 40, pos = (t, o) => { const k = t * N, i = Math.min(N - 1, k | 0), f = k - i, a = [mix(L[i][0], L[i + 1][0], f), mix(L[i][1], L[i + 1][1], f)], b = [mix(R[i][0], R[i + 1][0], f), mix(R[i][1], R[i + 1][1], f)]; return [mix(a[0], b[0], (o + 1) / 2), mix(a[1], b[1], (o + 1) / 2)]; }; let d = [0, 1];
    for (let i = 0; i <= N; i++) {
      const t = i / N, k = 1 - t, q = [k * k * s[0] + 2 * k * t * m[0] + t * t * p[0], k * k * s[1] + 2 * k * t * m[1] + t * t * p[1]];
      d = [2 * k * (m[0] - s[0]) + 2 * t * (p[0] - m[0]), 2 * k * (m[1] - s[1]) + 2 * t * (p[1] - m[1])];
      const n = Math.hypot(d[0], d[1]) || 1; d = [d[0] / n, d[1] / n];
      const w = mix(w0, w1, t) / 2;
      L.push([q[0] + d[1] * w, q[1] - d[0] * w]); R.push([q[0] - d[1] * w, q[1] + d[0] * w]);
    }
    const cap = [], a0 = Math.atan2(-d[0], d[1]);
    for (let i = 1; i < 14; i++) { const a = a0 + Math.PI * i / 14; cap.push([p[0] + Math.cos(a) * w1 / 2, p[1] + Math.sin(a) * w1 / 2]); }
    const all = path([...L, ...cap, ...R.slice().reverse()], true); all.moveTo(s[0] + w0 / 2, s[1]); all.arc(s[0], s[1], w0 / 2 - 1, 0, TAU);
    return { L, R, all, d, p, w1, pos, cap };
  }

  const BLOB = P("M-150 0C-162 -60-150 -112-116 -148C-84 -184-34 -194 12 -190C78 -184 122 -146 142 -88C152 -54 162 -20 152 8C138 36 60 40 0 40C-70 40-138 34-150 0Z"); // the same shape with a round bottom
  const HITS = [.5, .66, .82, 1.12, 1.28, 1.44, 1.6, 1.9, 2.06, 2.22, 2.38, 2.5, 2.6, 2.7, 2.8, 2.9, 3.0], END = 3.2; // the bongo solo, one paw after the other

  // ---- movement: springs, stepped at a fixed rate, so a clip and the stream look the same
  const spring = (v = 0) => ({ x: v, v: 0 });
  const pull = (s, to, k, c, dt) => { s.v += ((to - s.x) * k - s.v * c) * dt; s.x += s.v * dt; };

  const star = (r, n = 5, d = .5) => { const p = new Path2D(); for (let i = 0; i < n * 2; i++) { const a = i * Math.PI / n - Math.PI / 2, l = i % 2 ? r * d : r; p[i ? "lineTo" : "moveTo"](Math.cos(a) * l, Math.sin(a) * l); } p.closePath(); return p; };
  const HAND = P("M-92 60C-104 10-104 -20-98 -50L-96 -128C-96 -162-54 -162-54 -128V-60V-160C-54 -196-10 -196-10 -160V-60V-166C-10 -202 34 -202 34 -166V-56V-136C34 -170 76 -170 76 -136L78 -20C92 -44 112 -58 130 -50C150 -40 142 -18 130 0C112 34 104 70 76 104C40 142-60 140-92 60Z");
  const TURN = {}; // how the last win and the last loss went, whoever played it

  class Toon {
    constructor(canvas, hero, keys = "big") {
      this.K = SETS[keys]; this.full = keys === "full";
      this.c = canvas; this.x = canvas.getContext("2d"); this.hero = HEROES[hero];
      this.t = 0; this.down = []; this.buttons = []; this.mouse = [.5, .5];
      this.m = [spring(.5), spring(.5)]; this.paw = [spring(on(400, 60)[0]), spring(on(400, 60)[1])]; this.lift = spring(1);
      this.dip = spring(); this.lean = spring(); this.ear = spring(); this.tail = spring(); this.hop = spring(); this.key = {};
      for (const k in this.K) this.key[k] = 0;
      this.last = "w"; this.blinkAt = 2.4; this.hi = 9; this.big = 0; this.raise = spring(1); this.rest = 9; this.wait = 0; this.jolt = spring(); this.hit = 0; this.rage = 0; this.sc = null; this.bits = []; this.long = 0; this.look = spring();
    }
    onR() { return on(303, this.K.r[1] + this.K.r[3] * .32 - 43); }
    onKey(k) { const [u, v, w, d] = this.K[k] || this.K[{ 1: "q", 2: "w", 3: "e", 4: "r" }[k]] || this.K.w; // the small keyboard has no numbers
      return on(u + w / 2, v + d * (k === "space" ? .85 : k === "a" ? .1 : .32) - 43); } // his paw stops at the back of the key, so the letter stays in sight
    press(k, big = false) { // big: the ult is ready, and this is it
      if (big && this.hero.ults && !this.sc) { this.down.push(k); return this.ult(big === true ? undefined : big); }
      if (this.sc?.n === "ult") { // he finishes the joke, the key lights up all the same
        if (this.sc.t < this.u.must) { (this.sc.log ??= []).push(k); this.down = this.down.filter((n) => n !== k); this.down.push(k); return; }
        this.endUlt();
      }
      if (k === "r" && this.hat) { this.hat = 0; this.poof(); } // the key is back where it belongs
      const same = this.last === k;
      this.down = this.down.filter((n) => n !== k); this.down.push(k); this.last = k; this.idle = 0;
      this.ready = false; this.look.x = 1; this.look.v = 0; // (wide awake at once)
      if (k === "r") this.rage = this.t - (this.lastR ?? -9) < .4 ? Math.min(1, this.rage + .13) : this.rage; // R again and again: he gets angrier
      if (k === "r") this.lastR = this.t;
      if (k === "r" && this.t - (this.slam ?? -9) > .6) { this.slam = this.t; this.big = 1; this.raise.x = 1.12; this.raise.v = 0; this.wait = .034; } // R: up for a blink, then the slam; pressed again and again it is a plain tap
      else { if (this.raise.x < .4) this.lift.x = same ? 1 : 1.5; this.knock(1); }
    }
    get show() { return this.sc && (this.sc.n === "ult" ? this.u : ACTS[this.sc.n]); }
    end(won) { // how a match ends: never the same way twice in a row
      const all = won ? ["win", "mic"] : ["lose", "flip"], left = all.filter((n) => n !== TURN[won]); this.play(TURN[won] = left[Math.random() * left.length | 0]);
    }
    play(n) { this.ready = n === "found"; this.sc = { n, t: 0, i: 0 }; this.down = []; this.buttons = []; this.look.x = 1; } // "win" or "lose"
    ult(id) { const us = this.hero.ults; if (!us) return; this.u = ULTS[us.includes(id) ? id : us[0]]; const d = this.down; this.play("ult"); this.down = d; this.rage = this.hat = this.tape = this.dizzy = 0; this.key.r = 1; this.raise.x = 0; }
    endUlt() { this.sc = null; this.snap = null; this.fly = false; this.cut = 0; }
    poof() { for (let i = 0; i < 7; i++) this.bit("puff", on(180 + i * 50, 60 + 50 * Math.sin(i * 2)), [Math.cos(i * 1.3) * 90, -70], .32, "#fff", .9); }
    bit(kind, p, v, life, c, z = 1) { if (this.bits.length < 70) this.bits.push({ kind, x: p[0], y: p[1], vx: v[0], vy: v[1], t: 0, life, c, z, a: Math.sin(this.bits.length * 7.7 + this.t * 31) }); }
    acting(dt) {
      if (this.hold) return; // he is fading away: the last picture stays as it is
      const s = this.sc, was = s.t; s.t += dt;
      const at = (t) => was < t && s.t >= t;
      const show = this.show;
      if (show) { show.act(this, s.t, at); if (s.t > show.len) this.endUlt(); }
      else if (s.n === "win") {
        while (s.i < HITS.length && s.t >= HITS[s.i]) {
          const side = s.i % 2 ? 1 : -1, c = on(side < 0 ? 150 : 352, 104); s.i++;
          this.dip.v += 210; this.ear.v += 6; this.tail.v += side * 7; this.lean.v += side * -3.2; s.drum = [side, s.t];
          this.bit("note", [side < 0 ? 96 : 520, 210], [side * 50 + 50 * Math.sin(s.i * 3), -230], .85, this.hero.lit);
        }
        if (at(END)) { this.dip.v -= 420; this.ear.v -= 9; for (let i = 0; i < 46; i++) this.bit("paper", [306 + 230 * Math.sin(i * 5.3), 120 + 60 * Math.sin(i * 2.1)], [170 * Math.sin(i * 1.7), -330 - 120 * Math.sin(i * 3.1)], 2.2, [this.hero.lit, "#ffd24a", "#ff6f91", "#fff"][i % 4]); }
        if (s.t > 5) this.sc = null;
      } else {
        if (at(.3)) { this.jolt.v = 330; this.hop.v = -700; this.flop = -1; for (let i = 0; i < 9; i++) this.bit("puff", on(150 + i * 45, 150), [Math.cos(i * .9 + 2) * 130, -60 - 40 * Math.sin(i * 2)], .35 + .2 * Math.abs(Math.sin(i * 5)), "#fff", .6 + .7 * Math.abs(Math.sin(i * 2.3))); }
        if (s.t > .3) for (const k in this.K) if (this.key[k] !== undefined && s.t < 2.7) this.key[k] = Math.sin(s.t * 23 + k.charCodeAt(0) * 2.1) > .35 ? 1 : Math.max(0, this.key[k]);
        if (at(6.75)) { this.dip.v += 60; this.ear.v += 8; this.sc = null; }
      }
    }
    knock(n) { this.dip.v += n > 1 ? 880 : 130; this.ear.v += n > 1 ? 11 : 3.6; this.tail.v -= n > 1 ? 9 : 2.8; if (n > 1) { this.hop.v = -620; this.jolt.v = 260; this.hit = 1.14; } }
    release(k) { this.down = this.down.filter((n) => n !== k); }
    click(b, d) { this.buttons = this.buttons.filter((n) => n !== b); if (d) { this.buttons.push(b); this.dip.v += 18; } }
    step(d) { const n = Math.max(1, Math.ceil(d * 480 - .01)); for (let i = 0; i < n; i++) this.move(d / n); } // (small steps: the slap is a very stiff spring)
    move(dt) {
      if (this.sc) this.acting(dt);
      if (this.t - (this.lastR ?? -9) > .5) this.rage = Math.max(0, this.rage - dt * .8);
      if (this.rage > .45 && !this.sc && (this.steam = (this.steam || 0) + dt * (3 + this.rage * 4)) > 1) { this.steam = 0; const c = on(this.K.r[0] - 8, this.K.r[1] + 10 + 14 * Math.sin(this.t * 41)); this.bit("puff", c, [40 * Math.sin(this.t * 23) - 170, -120], .6, "#fff", .8); if (this.rage > .8 && (this.toot = !this.toot)) for (const m of [-1, 1]) this.bit("puff", [m < 0 ? 158 : 424, m < 0 ? 100 : 130], [m * 260, -110 - 60 * Math.sin(this.t * 17)], .5, "#fff", 1.25); }
      for (const b of this.bits) { b.t += dt; b.x += b.vx * dt; b.y += b.vy * dt; if (b.kind === "cap" || b.kind === "mouse") b.vy += 1500 * dt; else if (b.kind === "rock" || b.kind === "shard") b.vy += 1200 * dt; else if (b.kind === "spark" || b.kind === "bigstar") b.vy += 700 * dt; else if (b.kind === "paper") { b.vy += 520 * dt; b.vx *= 1 - dt * 1.2; if (b.vy > 170) b.vy = 170; } else b.vy *= 1 - dt * 1.4; }
      this.bits = this.bits.filter((b) => b.t < b.life && b.y < H + 20);
      for (const n of ["dizzy"]) this[n] = Math.max(0, (this[n] || 0) - dt);
      for (const n of ["hat", "tape"]) if (this[n] > 0) { this[n] = Math.max(0, this[n] - dt); if (!this[n]) n === "hat" ? this.poof() : this.bit("puff", on(249, 100), [0, -60], .3, "#fff", 1.4); }
      this.t += dt; this.idle = (this.idle || 0) + dt; this.hi += dt;
      this.m.forEach((s, i) => pull(s, this.mouse[i], 900, 52, dt));
      const k = this.down[this.down.length - 1];
      const to = this.onKey(k || this.last);
      this.rest = k ? 0 : this.rest + dt; this.long = k ? this.long + dt : 0;
      if (this.raise.x > .8 && k && !this.wait) to.forEach((p, i) => { this.paw[i].x = p; this.paw[i].v = 0; }); // from up there he aims straight at the key
      this.paw.forEach((s, i) => pull(s, to[i], 9000, 150, dt));
      pull(this.lift, k ? 0 : 1, k ? 9000 : 900, k ? 160 : 44, dt);
      if (this.wait) { this.wait = Math.max(0, this.wait - dt); if (!this.wait) this.knock(3); }
      else { const up = !k && this.rest > .22 && !this.ready; pull(this.raise, up ? 1 : 0, up ? 520 : k ? 15000 : 900, up ? 32 : k ? 205 : 50, dt); }
      pull(this.jolt, 0, 1500, 34, dt); this.hit = Math.max(0, this.hit - dt / .2);
      pull(this.dip, 0, 420, 20, dt); pull(this.lean, this.m[0].x - .5, 120, 20, dt);
      pull(this.ear, this.lean.v * .10, 260, 11, dt); pull(this.tail, this.lean.v * -.16 + this.ear.x * .4, 90, 7, dt); pull(this.hop, 0, 700, 24, dt);
      pull(this.look, this.idle > 1.1 && !this.ready ? 0 : 1, 60, 14, dt);
      this.big = Math.max(0, this.big - dt / .7);
      for (const n in this.key) this.key[n] = this.down.includes(n) ? 1 : Math.max(0, this.key[n] - dt / .09);
      if (this.t > this.blinkAt + .13) { this.blinkAt = this.t + 1.9 + (Math.sin(this.t * 12.9) + 1) * 1.1; if (this.idle > 1) this.ear.v += 4; } // (at rest an ear twitches with it)
    }
    draw() {
      this.paint();
      if (this.u === ULTS.leylineseal && this.sc?.n === "ult" && this.sc.t > .5 && this.sc.t < .74) { const c = this.snap ??= Object.assign(document.createElement("canvas"), { width: this.c.width, height: this.c.height }), y = c.getContext("2d"); y.clearRect(0, 0, c.width, c.height); y.drawImage(this.c, 0, 0); }
      if (!this.sc) return; // things fly in and out at the top: soft there, never cut off
      const x = this.x, k = this.c.width / W, g = x.createLinearGradient(0, 0, 0, 18); g.addColorStop(0, "#000"); g.addColorStop(1, "rgba(0,0,0,0)");
      x.setTransform(k, 0, 0, k, 0, 0); x.globalCompositeOperation = "destination-out"; x.fillStyle = g; x.fillRect(0, 0, W, 18); if (this.sc.n === "ult") for (const [a, b, y] of [[0, 20, 330], [W, W - 20, 316]]) { const s = x.createLinearGradient(a, 0, b, 0); s.addColorStop(0, "#000"); s.addColorStop(1, "rgba(0,0,0,0)"); x.fillStyle = s; x.fillRect(Math.min(a, b), 0, 20, y); } x.globalCompositeOperation = "source-over";
    }
    paint() {
      HOT = clamp(this.rage * 1.6 - .6, 0, 1);
      const x = this.x, k = this.c.width / W; let h = this.hero;
      x.setTransform(k, 0, 0, k, 0, 0); x.clearRect(0, 0, W, H);
      const breath = Math.sin(this.t * 2.1) * 1.1, dip = this.dip.x + breath + (this.sc?.crouch || 0), g0 = this.ready && !this.sc ? (this.t % 6.4) - 3.6 : -1, glance = g0 > 0 && g0 < 1.7 ? clamp(Math.min(g0, 1.7 - g0) / .16, 0, 1) : 0, lean = this.lean.x + (this.sc?.lean || 0) - .3 * glance; // (in the draft he looks over at the big window now and then)
      x.translate(0, this.jolt.x);
      const base = on(BASE, 0), a = .176, blink = this.t > this.blinkAt && this.big < .1 ? 1 : 0;
      const S = { t: this.t, blink, rage: this.rage, ear: this.ear.x, tail: this.tail.x, big: this.big, lean, high: this.raise.x > .5, bored: this.sc ? 0 : clamp(1 - this.look.x, 0, 1) };
      const sc = this.sc, win = sc?.n === "win", up2 = win && sc.t >= END && sc.t < 4.7, noo = sc?.n === "lose" && sc.t < .3;
      if (this.rage > .5) S.big = 1;
      S.dizzy = this.dizzy > 0; S.joy = win; S.highL = up2 || noo; S.tuck = win || noo;
      if (win) { S.high = up2; S.big = up2 || (sc.drum && sc.t - sc.drum[1] < .07) ? 1 : 0; S.blink = up2 ? 0 : S.blink; }
      if (noo) { S.high = true; S.big = 1; S.blink = 0; }
      if (this.rage > .3) x.translate(Math.sin(this.t * 90) * 2.2 * this.rage, Math.cos(this.t * 73) * 1.4 * this.rage);
      if (this.hi < .56) { // he has just come in: the desk first, then he is there. The first key brings his arms at once
        if (sc || this.down.length) this.hi = 1; else {
          const up = clamp((this.hi - .14) / .4, 0, 1), rise = Math.min(1.02, 1 - (1 - up) ** 3 * Math.cos(up * 5));
          x.save(); x.beginPath(); x.moveTo(0, 0); x.lineTo(W, 0); x.lineTo(W, A[1] + (W - A[0]) * U[1] / U[0]); x.lineTo(0, A[1] - A[0] * U[1] / U[0]); x.clip(); if (up > 0) this.climb(x, h, S, up, rise); x.restore();
          this.desk(x, h); this.mousePic(x, on(PAD[0] + 58 + (1 - this.m[0].x) * (PAD[2] - 100), PAD[1] + 40 + (1 - this.m[1].x) * (PAD[3] - 76)), h); return;
        }
      }
      if (sc?.n === "lose" && sc.t >= .3) { this.lie(x, h, S, sc.t); this.extras(x); return; }
      // his own space: x along the desk's edge, y up is minus, 0 is the edge
      this.at2 = (px, py) => at(px, py);
      const mine = this.mine = () => { x.translate(base[0], base[1]); x.transform(U[0], U[1], TILT + lean * .16, 1, -lean * 14, 0); x.scale(1 + dip * .0022, 1 - dip * .0042); };
      const at = (px, py) => { const sx = 1 + dip * .0022, sy = 1 - dip * .0042, X = px * sx, Y = py * sy; return [base[0] - lean * 14 + U[0] * X + (TILT + lean * .16) * Y, base[1] + U[1] * X + Y]; };

      this.extras(x, true);
      const ult = this.show || null, ut = sc?.t, po = ult?.pose?.(this, ut, S) || (this.ready && !sc ? { high: false, R: on(400, 48) } : {}); S.glance = glance;
      if (sc?.n === "ult" && ut < .3) S.blink = 0;
      if (ult && po.high === false && !po.R) po.R = on(400, 48); // (never a stub of an arm in between)
      if (sc?.n === "ult" && ut < .09 && !ult.swift) { po.high = S.high = false; po.R = this.onR(); } // first he does hit the key
      if (ult?.draw?.(this, x, h, S, ut, mine, at)) { this.extras(x); return; }
      if (po.skin) h = { ...h, skin: po.skin };
      ult?.rear?.(this, x, h, S, ut);
      x.save(); mine(); h.back?.(x, S);
      ink(x, h.body, h.skin); x.save(); x.clip(h.body); if (!h.shell) this.red(x, h); h.on(x, S); if (h.shell) this.red(x, h); x.restore(); h.front?.(x, S); x.restore();

      if (po.split) po.split(x, () => this.desk(x, h)); else this.desk(x, h, win ? 1 - clamp(sc.t / .16, 0, 1) + clamp((sc.t - 4.75) / .15, 0, 1) : 1);
      if (win && sc.t < 4.8) this.bongos(x, h, sc);

      // the arms: line first, then the body's colour over the shoulder, then the arm
      const mx = 1 - this.m[0].x, my = 1 - this.m[1].x, mp0 = on(PAD[0] + 58 + mx * (PAD[2] - 100), PAD[1] + 40 + my * (PAD[3] - 76)), mp = po.mouse ? po.mouse(mp0) : mp0;
      const lifted = (side) => { // how high a paw is in the solo: down on its beats
        const mine2 = HITS.filter((_, i) => (i % 2 ? 1 : -1) === side), n = mine2.find((v) => v >= sc.t) ?? sc.t + .1, l = mine2.filter((v) => v < sc.t).pop() ?? n - .3;
        return 46 * Math.sin(Math.PI * clamp((sc.t - l) / (n - l), 0, 1)) ** .7;
      };
      const drum = (side) => { const c = on(side < 0 ? 150 : 352, 104), u = lifted(side); return [c[0] + side * u * .35, c[1] - 62 - u]; };
      const highL = up2 || noo || !!po.highL, playing = win && !up2 && sc.t < 4.75;
      const L = highL ? limb(at(-134, -26), at(...(po.topL || [-204, -98])), -10, 50, h.arm[1] + 6) : playing ? limb(at(-140, -30), drum(-1), 6, 50, h.arm[1]) : limb(at(...h.armL), po.L || (mp[1] < -300 ? at(-122, 8) : [mp[0] + 6, mp[1] - 24]), 16, h.arm[0], h.arm[1]); if (po.L && !highL && !playing) L.near = Math.hypot(L.p[0] - L.L[0][0], L.p[1] - L.L[0][1]) < 150;
      this.Lp = L.p;
      const up = this.lift.x, q = this.raise.x, high = playing ? false : po.high ?? (q > .5 || highL), tap = po.R || (playing ? drum(1) : [this.paw[0].x + up * 3, this.paw[1].x - up * 20 - Math.max(0, q) * 44]), top = at(...(po.top || h.up || [174, -94]));
      // two poses with a clean cut between them, never a stub in between
      const near = playing || po.R ? 0 : clamp(1 - (U[0] * (tap[1] - A[1]) - U[1] * (tap[0] - A[0])) / .917 / 34, 0, 1) * clamp((470 - (.86 * (tap[0] - A[0]) + .4 * (tap[1] - A[1])) / .917) / 60, 0, 1); // the back row is close to him: his elbow comes up
      const R = high ? limb(at(...(po.top && po.from || [110, -36])), [top[0], top[1] + (highL || ult ? 0 : 1 - q) * 34], 10, 56, h.arm[1] + 6) : playing ? limb(at(110, -30), tap, -8, 52, h.arm[1]) : limb(at(h.armR[0] + 8 * near, h.armR[1] - 38 * near), tap, -13, h.arm[0], h.arm[1]);
      S.reach = .35 * clamp((400 - R.p[0]) / 110, -1, 1); // (for his shoulder plate: which way he reaches)
      if (!win || sc.t > 4.8) this.mousePic(x, mp, h);
      const shade = (p, y) => { x.fillStyle = "rgba(20,18,26,.20)"; x.beginPath(); x.ellipse(p[0] - 5, p[1] + y, 30, 15, a, 0, TAU); x.fill(); };
      if (!high && !playing && !ult) shade(R.p, 20 + up * 20);
      const low = [...(highL ? [] : [L]), ...(high ? [] : [R])];
      for (const l of low) ink(x, l.all, h.skin);
      // over the shoulders: his colour, only above the desk's edge, and what is painted on him again
      x.save(); x.beginPath(); x.moveTo(0, 0); x.lineTo(W, 0); if (po.edge) po.edge.forEach((p) => x.lineTo(p[0], p[1] - LW)); else { x.lineTo(...[W, A[1] + (W - A[0]) * U[1] / U[0] - LW]); x.lineTo(0, A[1] - A[0] * U[1] / U[0] - LW); } x.clip();
      mine(); fill(x, h.body, h.skin); x.save(); x.clip(h.body); if (!h.shell) this.red(x, h); h.on(x, S); if (h.shell) this.red(x, h); x.restore(); x.restore();
      for (const l of low) if (po.plain && l === R) fill(x, l.all, h.sleeve || h.skin); else this.arm(x, l, h);
      if (near > 0 && !high) { // his shoulder comes up: what he wears on his head stays in front of it
        x.save(); mine(); x.beginPath(); x.rect(30, -260, 230, 204); x.clip(); x.save(); x.clip(h.body); h.on(x, S); if (h.shell) this.red(x, h); x.restore(); h.front?.(x, S); x.restore();
      }
      // the fold where an arm lies in front of him: from nothing to the full line at the desk's edge
      const fold = (pts, sign, long) => {
        const run = pts.filter((p) => { const d = A[1] + (p[0] - A[0]) * U[1] / U[0] - p[1]; return d <= long && d >= -5; });
        let far = 0;
        for (let i = 1; i < run.length; i++) {
          const [a0, b0] = [run[i - 1], run[i]], dx = b0[0] - a0[0], dy = b0[1] - a0[1], l = Math.hypot(dx, dy) || 1, o = LW / 2 * sign;
          far += l; line(x, path([[a0[0] - dy / l * o, a0[1] + dx / l * o], [b0[0] - dy / l * o, b0[1] + dx / l * o]]), LW * Math.min(1, .12 + far / 26));
        }
      };
      if (!po.nofold) { if (!highL) fold(L.L, -1, h.fold[0]);
      if (!high) { fold(R.R, 1, h.fold[1]); fold(R.L, -1, h.fold[2]); } }
      x.save(); mine(); h.face(x, S); h.top?.(x, S); x.restore();
      if (playing) { this.held(x, L, h, mine, k, -1, true); this.held(x, R, h, mine, k, 1, true); if (h.plate || h.side) { x.save(); mine(); if (h.side) { x.beginPath(); x.rect(98, -260, 160, 280); x.clip(); x.clip(h.body); h.on(x, S); } else h.top(x, S); x.restore(); } }
      if (high && !po.gone) { this.held(x, R, h, mine, k, 1); if (h.plate) { x.save(); mine(); h.top(x, S); x.restore(); } }
      if (highL) this.held(x, L, h, mine, k, -1);
      if ((h.cowl || h.maw) && (playing || highL)) { x.save(); mine(); h.face(x, S); x.restore(); } // the edge of the hood stays in front of the arms
      ult?.over?.(this, x, h, S, ut, R, at, mine); if (this.hat > 0) this.hatPic(x, h, mine, 0); if (this.dizzy > 0) this.stars(x, mine);
      if (this.hit > 0 && this.hit <= 1) { // the slam, as a comic draws it
        const g = 1 - this.hit, c = on(this.K.r[0] + 29, this.K.r[1] + 26);
        for (const d of [2.6, 3.15, 3.7, 1.95, 1.4]) { const e = [Math.cos(d), Math.sin(d) * .8], n = 52 + g * 30, m = n + 30 * this.hit, p = path([[c[0] + e[0] * n, c[1] + e[1] * n], [c[0] + e[0] * m, c[1] + e[1] * m]]); line(x, p, 15); line(x, p, 6, h.lit); }
      }
      this.extras(x);
    }
    held(x, l, h, mine, k, m, all) { // an arm held up: open where it comes out of him (m: 1 on our right, -1 on our left)
      this.arm(x, l, h, true);
      const o = (pts, sg) => pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [p[0] - (b[1] - a[1]) / d * LW / 2 * sg, p[1] + (b[0] - a[0]) / d * LW / 2 * sg]; });
      const hi = m > 0 ? o(l.L, -1) : o(l.R, 1), lo = m > 0 ? o(l.R, 1) : o(l.L, -1), cap = l.cap.map((p) => [l.p[0] + (p[0] - l.p[0]) * (1 + LW / l.w1), l.p[1] + (p[1] - l.p[1]) * (1 + LW / l.w1)]);
      // the lower line begins where it leaves him
      x.save(); mine(); const T = this.shift || 0, low = lo.filter((p, i) => all ? i > 8 : !x.isPointInPath(h.body, p[0] * k, (p[1] + this.jolt.x + T) * k)).reverse(); x.restore();
      const round = [...hi, ...(m > 0 ? cap : cap.slice().reverse()), ...low], n = round.length;
      for (let i = 1; i < n; i++) line(x, path([round[i - 1], round[i]]), LW * Math.min(1, .1 + i / 12, all ? .1 + (n - i) / 12 : 1));
    }
    red(x, h) { if (h.cool) return; if (this.rage < .05) return; const y = 130 - 340 * this.rage, w = (k) => y + Math.sin(this.t * 9 + k) * 5; const p = P(`M-260 320V${w(0)}C-120 ${w(1) - 14} -60 ${w(2) + 14} 0 ${w(3)}C60 ${w(4) - 14} 120 ${w(5) + 14} 260 ${w(6)}V320Z`); fill(x, p, `rgba(240,22,24,${.78 * (this.show?.fury ? this.show.fury(this.sc.t) : 1)})`); } // the anger rises in him like in a glass
    bongos(x, h, sc) {
      const o = clamp(sc.t / .3, 0, 1), z = sc.t > 4.65 ? clamp((4.8 - sc.t) / .15, 0, 1) : 1 + 2.4 * (o - 1) ** 3 + 1.4 * (o - 1) ** 2;
      for (const side of [-1, 1]) {
        const c = on(side < 0 ? 150 : 352, 104), hit = sc.drum && sc.drum[0] === side ? clamp(1 - (sc.t - sc.drum[1]) / .12, 0, 1) : 0, w = side < 0 ? 58 : 66;
        x.save(); x.translate(c[0], c[1] + 20); x.scale(z * (1 + hit * .05), z * (1 - hit * .1)); x.rotate(.10);
        const b = P(`M${-w} -64C${-w} -40 ${-w + 10} -10 ${-w + 14} 4C${-w + 26} 26 ${w - 26} 26 ${w - 14} 4C${w - 10} -10 ${w} -40 ${w} -64Z`);
        ink(x, b, h.desk[1]); x.save(); x.clip(b); fill(x, P(`M${-w} -52C${-w + 20} -22 ${w - 20} -22 ${w} -52V-36C${w - 20} -6 ${-w + 20} -6 ${-w} -36Z`), h.lit); x.restore();
        const e = new Path2D(); e.ellipse(0, -66, w, 27, 0, 0, TAU); ink(x, e, "#fff4dc", 5.5); if (hit) { const r = new Path2D(); r.ellipse(0, -66, w * .7, 18, 0, 0, TAU); line(x, r, 5, h.lit); }
        x.restore();
      }
    }
    climb(x, h, S, up, rise) { // up from behind the desk
      const b = on(BASE, 0), s = { ...S, blink: up < .5 ? 1 : 0, big: 0, bored: 0, high: false, highL: false }; x.translate(b[0], b[1] + (1 - rise) * 230); x.transform(U[0], U[1], TILT, 1, 0, 0);
      h.back?.(x, s); ink(x, h.body, h.skin); x.save(); x.clip(h.body); h.on(x, s); x.restore(); h.front?.(x, s); h.face(x, s); h.top?.(x, s);
    }
    lie(x, h, S, t, mute) { // the lost match: his head on the keys, and then he runs off the desk
      const f = t - .3, bump = Math.exp(-f * 9) * Math.cos(f * 34), m = clamp((t - 2.7) / 1.3, 0, 1), back = m * m * (3 - 2 * m), sink = clamp((t - 4) / .42, 0, 1) ** 2;
      const snore = Math.sin(f * 3) * .012 * (1 - m), c = on(276 - back * 10, 78 - back * 96), behind = m >= 1, up = clamp((t - 6.35) / .4, 0, 1), rise = Math.min(1.02, 1 - (1 - up) ** 3 * Math.cos(up * 5));
      const above = () => { x.beginPath(); x.moveTo(0, 0); x.lineTo(W, 0); x.lineTo(W, A[1] + (W - A[0]) * U[1] / U[0]); x.lineTo(0, A[1] - A[0] * U[1] / U[0]); x.clip(); };
      const him = () => {
        x.save(); x.translate(c[0], c[1] + sink * 210); x.transform(U[0], U[1], -.05, 1, 0, 0); x.scale(1.06 + bump * .16 - snore, .74 - bump * .22 + snore * 2);
        const s = { ...S, cut: true, sad: true, blink: 1, big: 0, bored: 0, high: false, highL: false, ear: this.ear.x - .5 + back * .3, tail: this.tail.x + .5 - back * .4 };
        h.back?.(x, s);
        for (const l of [limb([-100, -26], [-196, 26 + back * 14], -14, 70, 58), limb([104, -26], [186, 30 + back * 14], 14, 70, 58)]) { ink(x, l.all, h.skin); this.arm(x, l, h); }
        ink(x, h.blob || BLOB, h.skin); x.save(); x.clip(h.blob || BLOB); h.on(x, s); x.restore(); h.face(x, s); h.top?.(x, s); x.restore();
      };
      const mx = 1 - this.m[0].x, my = 1 - this.m[1].x, mp = on(PAD[0] + 58 + mx * (PAD[2] - 100), PAD[1] + 40 + my * (PAD[3] - 76));
      const slip = (side) => clamp((t - (side < 0 ? 5 : 4.7)) / .16, 0, 1), paw = (side) => { // the last thing you see: his paws on the edge
        const k = slip(side), u = side < 0 ? 128 : 474, l = limb(on(u, -8 - k * 20), on(u, 20 - k * 40), 0, 54, 54), y = k * k * 70; x.save(); x.translate(0, y); ink(x, l.all, h.mitt || h.skin); for (const o of [-9, 9]) line(x, path([l.pos(.62, o / 27), [l.pos(1, o / 27)[0], l.pos(1, o / 27)[1] + 14]]), 5); x.restore();
      };
      if (behind) { x.save(); above(); if (sink < 1) him(); for (const s of [-1, 1]) if (slip(s) > 0 && slip(s) < 1) paw(s);
        if (up > 0) this.climb(x, h, S, up, rise);
        x.restore(); }
      this.desk(x, h, 1); this.mousePic(x, mp, h);
      if (!behind) him(); else for (const s of [-1, 1]) if (slip(s) === 0) paw(s);
      const n = clamp(Math.floor((t - .75) * 7), 0, 11); // what his face types
      if (!mute && n > 0 && t < 6.3 && !(t > 4.2 && t < 5.25)) {
        x.font = "700 40px Rajdhani, Arial"; x.textAlign = "left"; x.textBaseline = "middle"; const gg = t > 5.2, txt = "g".repeat(gg ? 2 : n), w = 44 + x.measureText(txt).width, z = 1.3 * Math.min(1, (t - (gg ? 5.24 : .75)) * 9), b = new Path2D(); x.save(); x.translate(150, 60); x.scale(z, z); b.roundRect(0, -32, Math.max(80, w), 60, 18); b.moveTo(26, 24); b.lineTo(34, 54); b.lineTo(54, 24); b.closePath();
        ink(x, b, "#fff", 5); x.fillStyle = INK; x.fillText(txt, w < 80 ? 40 - (w - 44) / 2 : 22, -4); x.restore();
      }
    }
    extras(x, paper = false) {
      for (const b of this.bits) {
        if ((b.kind === "paper") !== paper) continue;
        const g = b.t / b.life; x.save(); x.translate(b.x, b.y);
        if (b.kind === "puff") { const r = (6 + 9 * Math.sqrt(g)) * b.z * 1.3 * (g > .6 ? (1 - g) / .4 : 1), e = new Path2D(); x.rotate(b.a * 3); for (const [a, d, s] of [[0, .8, .9], [2.2, .75, .75], [4.1, .7, 1]]) { e.moveTo(Math.cos(a) * r * d + r * s, Math.sin(a) * r * d); e.arc(Math.cos(a) * r * d, Math.sin(a) * r * d, r * s, 0, TAU); } line(x, e, Math.min(8, r * 1.4)); fill(x, e, b.c); } // a little cloud
        else if (b.kind === "paper") { x.rotate(b.a * 6 + b.t * 7 * b.a); x.scale(1, Math.cos(b.t * 9 + b.a * 9)); x.fillStyle = INK; x.fillRect(-9, -7, 18, 14); x.fillStyle = b.c; x.fillRect(-6, -4, 12, 8); }
        else if (b.kind === "cap") { x.rotate(b.t * 9 * (b.a > 0 ? 1 : -1)); const p = new Path2D(), w = b.c === "space" ? 70 : 24; p.roundRect(-w, -22, w * 2, 44, 9); x.save(); x.translate(0, 7); ink(x, p, INK, 4); x.restore(); ink(x, p, "1234".includes(b.c) ? "#dcdfe8" : "#fff", 4); if (b.c !== "space") { x.font = "700 34px Rajdhani, Arial"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillStyle = INK; x.fillText(b.c.toUpperCase(), 0, 2); } }
        else if (b.kind === "mouse") { x.rotate(b.t * -8); this.mousePic(x, [3, -6], this.hero); }
        else if (b.kind === "spark" || b.kind === "bigstar") { x.rotate(b.t * 7 * (b.vx < 0 ? -1 : 1)); const z = g > .7 ? (1 - g) / .3 : 1; x.scale(z, z); ink(x, star(b.kind === "spark" ? 12 * b.z : 56 - 16 * g), b.c, 4.5); }
        else if (b.kind === "zero" || b.kind === "one") { const z = Math.min(1.2, b.t * 12) * (g > .75 ? (1 - g) * 4 : 1); x.scale(z, z); x.font = "700 62px Rajdhani, Arial"; x.textAlign = "center"; x.textBaseline = "middle"; x.lineJoin = "round"; x.lineWidth = 13; x.strokeStyle = INK; const s = b.kind === "one" ? "1" : "0"; x.strokeText(s, 0, 0); x.fillStyle = b.c; x.fillText(s, 0, 0); }
        else if (b.kind === "shard") { x.scale(rim(b.x), rim(b.x)); x.rotate(b.a * 3 + b.t * 9 * b.a); const z = b.z * (g > .7 ? (1 - g) / .3 : 1); x.scale(z, z); ink(x, P("M-14 16L-6 -24L16 -8L8 20Z"), b.c, 5); }
        else if (b.kind === "rock") { x.scale(rim(b.x), rim(b.x)); x.rotate(b.t * 8 * (b.vx < 0 ? -1 : 1)); ink(x, P("M-13 4L-6 -12L10 -10L14 6L0 13Z"), b.c, 5); }
        else if (b.kind === "ting") { const s = 44 * Math.sin(g * Math.PI); x.rotate(g * 1.4); ink(x, P(`M0 ${-s}L${s * .16} ${-s * .16}L${s} 0L${s * .16} ${s * .16}L0 ${s}L${-s * .16} ${s * .16}L${-s} 0L${-s * .16} ${-s * .16}Z`), "#fff6c9", 4); }
        else if (b.kind === "drop") { const z = Math.min(1, b.t * 8) * (g > .85 ? (1 - g) / .15 : 1); x.scale(z, z); ink(x, P("M0 -18C8 -4 12 2 12 9A12 12 0 0 1 -12 9C-12 2-8 -4 0 -18Z"), b.c, 5); }
        else { x.rotate(b.a * .3); const z = Math.min(1, b.t * 9) * (g > .75 ? (1 - g) * 4 : 1); x.scale(z, z); const n = P("M8 -30V4M8 -30C14 -20 24 -22 22 -8"), e = new Path2D(); e.ellipse(-1, 6, 11, 8, -.4, 0, TAU); line(x, n, 13); ink(x, e, b.c, 4.5); line(x, n, 5.5, b.c); }
        x.restore();
      }
    }
    arm(x, l, h, high) { fill(x, l.all, h.skin); if (h.paint) { x.save(); x.clip(l.all); h.paint(x, l, high); x.restore(); } if (this.rage > .05 && !h.cool) { x.save(); x.clip(l.all); this.mine(); this.red(x, h); x.restore(); } }
    desk(x, h, there = 1) { // there: 0 with the keys and the pad gone
      const q = [on(0, 0), on(DU, 0), on(DU, DV), on(0, DV)], down = (p, d) => [p[0], p[1] + d];
      const slab = new Path2D(); slab.moveTo(...q[0]); slab.lineTo(...q[1]); slab.lineTo(...down(q[1], 13)); slab.lineTo(...down(q[2], 13)); slab.lineTo(...down(q[3], 13)); slab.lineTo(...q[3]); slab.closePath();
      ink(x, slab, h.desk[1]); fill(x, path(q, true), h.desk[0]); line(x, path([q[3], q[2], q[1]]), 3.5);
      const flat = () => x.transform(U[0], U[1], V[0], V[1], A[0], A[1]);
      const box = (u, v, w, d, r) => { const p = new Path2D(); p.roundRect(u, v, w, d, r); return p; };
      if (there <= 0) return;
      x.globalAlpha = there;
      x.save(); flat(); fill(x, box(PAD[0], PAD[1], PAD[2], PAD[3], 12), h.pad); x.restore();
      if (!this.fly) this.keysPic(x, h);
      if (this.cut) line(x, path([on(257, 0), on(mix(257, 243, this.cut), DV * this.cut)]), 3.5); // a thin line, all the way through
      if (this.tape > 0) { // good as new
        const z = 1 + clamp(1 - (6 - this.tape) / .1, 0, 1) * .8; x.save(); x.translate(...on(238, 100)); x.rotate(-.12); x.scale(z * .74, z * .82);
        const p = new Path2D(); p.roundRect(-52, -17, 104, 34, 16); ink(x, p, "#f0c49a", 5); fill(x, P("M-18 -17H18V17H-18Z"), "#dba676"); for (const [a, b] of [[-8, -7], [8, -7], [-8, 7], [8, 7], [-36, 0], [36, 0]]) { x.fillStyle = "#9c6a40"; x.beginPath(); x.arc(a, b, 2.8, 0, TAU); x.fill(); } x.restore();
      }
      x.globalAlpha = 1;
    }
    hatPic(x, h, mine, y) { // the R key on his head
      x.save(); mine(); x.translate(64, -176 + y); x.rotate(.34 + this.ear.x * .1); const b = (v) => { const p = new Path2D(); p.roundRect(-34, -40 + v, 68, 50, 10); return p; };
      ink(x, b(9), INK, 4.5); ink(x, b(0), "#fff", 4.5); x.font = "700 40px Rajdhani, Arial"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillStyle = INK; x.fillText("R", 0, -13); x.restore();
    }
    stars(x, mine) { // round and round his head
      const z = Math.min(1, this.dizzy * 4); x.save(); mine(); for (let i = 0; i < 4; i++) { const a = this.t * 6 + i * TAU / 4; x.save(); x.translate(Math.cos(a) * 118, -196 + Math.sin(a) * 20); x.scale(z, z); x.rotate(a); ink(x, star(17), "#ffd24a", 4.5); x.restore(); } x.restore();
    }
    keysPic(x, h) {
      const flat = () => x.transform(U[0], U[1], V[0], V[1], A[0], A[1]), pose = this.show?.key;
      const box = (u, v, w, d, r) => { const p = new Path2D(); p.roundRect(u, v, w, d, r); return p; };
      x.font = `700 ${this.full ? 40 : 42}px Rajdhani, Arial`; x.textAlign = "center"; x.textBaseline = "middle";
      for (const n of Object.keys(this.K).sort((a, b) => this.K[a][1] - this.K[b][1])) {
        if (n === "r" && this.hat > 0) { x.save(); x.transform(U[0], U[1], V[0], V[1], A[0], A[1]); fill(x, box(...this.K.r, 9), "rgba(20,18,26,.5)"); x.restore(); continue; }
        const [u, v, w, d] = this.K[n], lit = this.key[n], kp = pose ? this.show.key(n, this.sc.t) : null, gone = kp?.gone, spin = () => { if (kp?.spin) { x.translate(u + w / 2, v + d / 2); x.rotate(kp.spin); x.translate(-u - w / 2, -v - d / 2); } }, y = -(kp?.up || 0) - 9 * (1 - lit * .8) + this.hop.x * (n === "r" ? .2 : n === "4" ? 0 : n === "3" ? .5 : 1.1 + .4 * Math.sin(u)) * (lit ? 0 : 1);
        if (gone) continue;
        x.save(); x.translate(kp?.dx || 0, -(kp?.up || 0)); flat(); spin(); const f = box(u, v, w, d, 9); x.lineJoin = "round"; x.lineWidth = 8; x.strokeStyle = INK; x.fillStyle = INK; x.stroke(f); x.fill(f); x.restore();
        x.save(); x.translate(kp?.dx || 0, y); flat(); spin(); const g = box(u, v, w, d, 9); x.lineWidth = 8; x.strokeStyle = INK; x.stroke(g); fill(x, g, lit ? h.lit : v > 100 && this.full ? "#dcdfe8" : "#fff"); if (lit && n === "space") fill(x, g, `rgba(255,255,255,${clamp((this.long - .5) * 1.5, 0, .5)})`); // (he holds it for minutes)
        if (kp?.eyes) { for (const m of [-11, 11]) { const c = [u + w / 2 + m, v + d / 2], e = (r, c0, o = 0) => { x.beginPath(); x.ellipse(c[0] + o, c[1], r, r * 1.25, 0, 0, TAU); x.fillStyle = c0; x.fill(); }; e(9.5, INK); e(3.5, "#fff", 3); } }
        else if (n !== "space") { x.translate(u + w / 2, v + d / 2 + 6); x.rotate(Math.PI + (kp?.turned || 0)); x.fillStyle = INK; x.fillText(kp?.is || n.toUpperCase(), 0, 2); }
        x.restore();
      }
    }
    free(x, h, S, c, rot, sx, sy, arms) { // all of him, away from the desk's edge
      x.save(); x.translate(c[0], c[1]); x.rotate(rot); x.transform(U[0], U[1], -.05, 1, 0, 0); x.scale(sx, sy); this.mine = () => {}; h.back?.(x, S);
      for (const a of arms) { const l = limb(...a, 70, 58); ink(x, l.all, h.skin); this.arm(x, l, h); }
      ink(x, h.blob || BLOB, h.skin); x.save(); x.clip(h.blob || BLOB); if (!h.shell) this.red(x, h); h.on(x, S); if (h.shell) this.red(x, h); x.restore(); if (!S.behind) { h.face(x, S); h.top?.(x, S); } x.restore();
    }
    mousePic(x, p, h) {
      x.save(); x.translate(p[0] - 3, p[1] + 6); x.rotate(.32);
      const b = new Path2D(); b.ellipse(0, 0, 25, 31, 0, 0, TAU); ink(x, b, "#fff", 5);
      x.save(); x.clip(b); x.fillStyle = h.lit;
      if (this.buttons.includes("left")) x.fillRect(0, 2, 40, 40);
      if (this.buttons.includes("right")) x.fillRect(-40, 2, 40, 40);
      x.restore(); line(x, P("M0 4V30M-24 4Q0 9 24 4"), 3.5);
      for (const [n, y] of [["x1", -9], ["x2", 9]]) if (this.buttons.includes(n)) { const s = new Path2D(); s.roundRect(20, y - 8, 15, 16, 6); ink(x, s, h.lit, 4.5); const p = P(`M46 ${y - 6}L60 ${y - 12}M47 ${y + 5}L62 ${y + 8}`); line(x, p, 11); line(x, p, 4.5, h.lit); } // the side buttons, where his thumb is
      x.restore();
    }
  }

  // ---- the heroes. Body space: 0,0 is the middle of the desk's edge, minus y is up
  const LOAF = P("M-152 60C-160 -20-156 -100-116 -148C-84 -184-34 -194 12 -190C78 -184 122 -146 142 -88C156 -44 160 10 160 60Z");
  const turn = (x, px, py, a, f) => { x.save(); x.translate(px, py); x.rotate(a); f(); x.restore(); };

  const ARMS = { armL: [-106, -64], armR: [98, -52], arm: [88, 60], fold: [22, 44, 62] };

  const rim = (px) => clamp((Math.min(px, W - px) - 2) / 46, 0, 1); // what flies out at the side gets small there, it is never cut

  // ---- things several heroes share
  const glow = (x, c, f) => { x.save(); x.shadowColor = c; x.shadowBlur = 14; f(); x.restore(); };
  const oops = (x, px, py, r = 18, dx = -r / 3, dy = 1) => { for (const [a, b, w, h, c] of [[0, 0, r, r * 1.1, INK], [0, 0, r - 5, r * 1.1 - 5, "#fff"], [dx, dy, r * .28, r * .34, INK]]) { x.beginPath(); x.ellipse(px + a, py + b, w, h, 0, 0, TAU); x.fillStyle = c; x.fill(); } };
  const lid = (x, px, py, S, c, dark) => {
    if (S.dead) return line(x, P(`M${px - 12} ${py - 12}L${px + 12} ${py + 12}M${px + 12} ${py - 12}L${px - 12} ${py + 12}`), 7);
    if (S.dizzy) { const p = new Path2D(); for (const [r, c] of [[24, INK], [19, "#fff"]]) { x.beginPath(); x.arc(px, py, r, 0, TAU); x.fillStyle = c; x.fill(); } for (let i = 0; i < 26; i++) { const a = i * .5 + S.t * 9, r = 1 + i * .56; p[i ? "lineTo" : "moveTo"](px + Math.cos(a) * r, py + Math.sin(a) * r); } return line(x, p, 4.5); }
    if (S.shy && !S.blink) return S.cross ? oops(x, px, py, 18, px < -40 ? 8 : -8, -6) : oops(x, px, py);
    if (S.joy) return line(x, P(`M${px - 12} ${py + 5}Q${px} ${py - 14} ${px + 12} ${py + 5}`), 6);
    if (S.blink) return line(x, P(S.shut ? `M${px - 12} ${py}Q${px} ${py + 7} ${px + 12} ${py}` : `M${px - 10} ${py + 2}H${px + 10}`), S.shut ? 7.5 : 5);
    x.fillStyle = INK; x.beginPath(); x.ellipse(px, py, 12, 13, 0, 0, TAU); x.fill(); x.fillStyle = c; x.beginPath(); x.ellipse(px - 2.5 - (S.glance || 0) * 2.5, py + 1, 7, 8.5, 0, 0, TAU); x.fill();
    if (S.bored > .02) { x.save(); x.beginPath(); x.rect(px - 16, py - 18, 32, 6 + S.bored * 13); x.clip(); x.fillStyle = dark; x.beginPath(); x.ellipse(px, py, 12, 13, 0, 0, TAU); x.fill(); x.restore(); line(x, P(`M${px - 12} ${py - 12 + S.bored * 13}H${px + 12}`), 4.5); }
  };
  const gaze = (x, S, c, py = -78, xs = [[-86, 1], [4, -1]], z = 1) => glow(x, c, () => { for (const [px, m] of xs) { // eyes that burn, with every mood in them
    if (S.dizzy) lid(x, px, py, S); else { x.save(); x.translate(px, py); x.scale(z, z); const w = (d, n) => { line(x, P(d), n + 6); line(x, P(d), n, c); };
      if (S.dead) w("M-11 -10L11 10M11 -10L-11 10", 7); else if (S.shy && !S.blink) { const e = new Path2D(); e.arc(0, 0, 17, 0, TAU); ink(x, e, c, 5); const p = new Path2D(); p.arc(-4, 0, 5, 0, TAU); fill(x, p, INK); } else if (S.joy) w("M-15 7Q0 -14 15 7", 7.5); else if (S.blink) w("M-14 2H14", S.shut ? 7 : 5); else ink(x, P(`M${-21 * m} ${-14 + S.bored * 10 - S.big * 3}L${20 * m} ${-1}C${12 * m} 14 ${-12 * m} 15 ${-21 * m} ${-14 + S.bored * 10 - S.big * 3}Z`), c, 5); x.restore(); } } });
  const horns = (x, S, l, r, d, c, more) => { for (const [m, [px, py]] of [[-1, l], [1, r]]) turn(x, px, py, m * S.ear * .05, () => { x.scale(m, 1); ink(x, P(d), hot(c)); more?.(); }); };
  const tilt = (S, down = .12) => S.high ? -.5 : down + (S.reach || 0); // his shoulder plate turns with the arm that comes out of it, up and from key to key
  const pad2 = (x, S, f) => turn(x, S.high ? 122 : 126, S.high ? -34 : -40, tilt(S), f); // the shoulder his raised arm comes out of
  const band = (x, l, a, b, c) => fill(x, path([l.pos(clamp(a, 0, 1), -1.3), l.pos((clamp(a, 0, 1) + clamp(b, 0, 1)) / 2, -1.3), l.pos(clamp(b, 0, 1), -1.3), ...(b > 1 ? l.cap.map((p) => [l.p[0] + (p[0] - l.p[0]) * 1.3, l.p[1] + (p[1] - l.p[1]) * 1.3]) : []), l.pos(clamp(b, 0, 1), 1.3), l.pos((clamp(a, 0, 1) + clamp(b, 0, 1)) / 2, 1.3), l.pos(clamp(a, 0, 1), 1.3)], true), c);
  const guard = (x, l, high, c, light) => { // a plate on the forearm with one light in it
    const [a, b] = high ? [.22, .68] : [.42, .82]; band(x, l, a, b, c);
    for (const t of [a, b]) line(x, path([l.pos(t, -1.3), l.pos(t, 1.3)]), 4.5);
    line(x, path([l.pos(a + .13, 0), l.pos(b - .12, 0)]), 8, light);
  };
  const glove = (x, l, high, c) => { const t = high ? .5 : .54; fill(x, path([...l.L.slice(Math.round(t * 40)), ...l.cap.map((p) => [l.p[0] + (p[0] - l.p[0]) * 1.2, l.p[1] + (p[1] - l.p[1]) * 1.2]), ...l.R.slice(Math.round(t * 40)).reverse()], true), c); };
  const sleeve = (x, l, high, c) => { const short = l.pos(0, 0)[0] > 280 && Math.hypot(l.pos(0, 0)[0] - l.p[0], l.pos(0, 0)[1] - l.p[1]) < 170, t = high || short || l.p[0] > 330 || l.pos(0, 0)[0] > 280 && l.p[0] < 306 ? 0 : .36; if (l.near) { band(x, l, .74, 1, c); line(x, path([l.pos(.74, -1.3), l.pos(.74, 1.3)]), 5); return; } if (t) band(x, l, t, .6, c); else fill(x, l.all, c); glove(x, l, high, c); line(x, path([l.pos(t, -1.3), l.pos(t, 1.3)]), 5); };
  const hood = (x, dark) => line(x, P("M66 -150C98 -118 108 -70 100 -20"), 5, dark);
  const voidFace = (x, trim) => { const v = P("M-122 -44C-128 -112-92 -150-38 -150C20 -150 54 -108 48 -46C24 -22-96 -20-122 -44Z"); ink(x, v, "#17131f", 10); line(x, v, 9, trim); };

  const say = (x, S, cx, cy, w, rest) => { // a mouth: shouting, wobbly, smiling, or how he looks at rest
    if (S.big > .1) ink(x, P(`M${cx - w} ${cy - 5}Q${cx} ${cy - 13} ${cx + w} ${cy - 5}C${cx + w} ${cy + 14} ${cx + w * .5} ${cy + 25} ${cx} ${cy + 25}C${cx - w * .5} ${cy + 25} ${cx - w} ${cy + 14} ${cx - w} ${cy - 5}Z`), "#6b2438", 3.5);
    else line(x, P(S.sad || S.shy ? `M${cx - w} ${cy + 3}Q${cx - w * .6} ${cy - 8} ${cx - w * .1} ${cy}T${cx + w} ${cy}` : S.joy ? `M${cx - w} ${cy - 5}Q${cx} ${cy + 13} ${cx + w} ${cy - 5}` : rest), 5.5);
  };
  const brow = (x, S, a, b, w = 11, c = INK) => line(x, P(S.shy || S.sad ? `M${a[0]} ${a[1] + 4}L${a[2]} ${a[1] - 9}M${b[0]} ${a[1] - 9}L${b[2]} ${a[1] + 4}` : `M${a[0]} ${a[1]}L${a[2]} ${a[3]}M${b[0]} ${b[1]}L${b[2]} ${b[3]}`), w, c);

  // ---- the ults. Each is the real one, played for a laugh. Until `must` he finishes the joke while the
  // keys still light up under him; after that the next key ends it. What is left lying around stays a moment
  let T0 = null; // whose keys are in the air
  // small things every trick needs
  const pin = (x, p, z, r, f) => { if (z <= 0) return; x.save(); x.translate(p[0], p[1]); if (r) x.rotate(r); x.scale(z, z); f(); x.restore(); };
  const oval = (a, b, r, s = r, q = 0) => { const p = new Path2D(); p.ellipse(a, b, Math.max(0, r), Math.max(0, s), q, 0, TAU); return p; };
  const fist = (x, h, p, r = 26) => ink(x, oval(p[0], p[1], r, r * .86), h.mitt || h.skin, 6); // his paw, round what it holds
  const above = (x, f) => { x.save(); x.beginPath(); x.moveTo(0, 0); x.lineTo(W, 0); x.lineTo(W, A[1] + (W - A[0]) * U[1] / U[0]); x.lineTo(0, A[1] - A[0] * U[1] / U[0]); x.clip(); f(); x.restore(); }; // behind the desk
  const soft = (k) => (k = clamp(k, 0, 1), k * k * (3 - 2 * k)), span = (t, a, b) => clamp((t - a) / (b - a), 0, 1), pops = (t, a, b, s = .1) => Math.min(span(t, a, a + s), 1 - span(t, b - s, b)); // 0 to 1, and in and out again
  const arc2 = (a, b, k, up) => [mix(a[0], b[0], k), mix(a[1], b[1], k) - up * Math.sin(Math.PI * k)];
  const sheet = (T) => { const { width, height } = T.c, B = T.buf ||= document.createElement("canvas"); if (B.width !== width || B.height !== height) Object.assign(B, { width, height }); return B; }; // as big as his own picture, also when that has changed
  // what comes in or leaves past the picture's edge, low down where draw() can't fade it (his desk is there): on a sheet of its own, soft at the edges
  const edged = (T, x, f, where = "lrb") => {
    const w = T.c.width, h = T.c.height, B = sheet(T), b = B.getContext("2d"), k = w / W;
    b.setTransform(1, 0, 0, 1, 0, 0); b.clearRect(0, 0, w, h); b.setTransform(x.getTransform()); b.lineCap = x.lineCap; b.lineJoin = x.lineJoin; b.save(); f(b); b.restore();
    b.save(); b.setTransform(k, 0, 0, k, 0, 0); b.globalCompositeOperation = "destination-out";
    for (const [s, x0, y0, x1, y1] of [["l", 0, 0, 22, 0], ["r", W, 0, W - 22, 0], ["b", 0, H, 0, H - 22]]) if (where.includes(s)) { const g = b.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, "#000"); g.addColorStop(1, "rgba(0,0,0,0)"); b.fillStyle = g; b.fillRect(s === "r" ? x1 : 0, s === "b" ? y1 : 0, s === "b" ? W : 22, s === "b" ? 22 : H); }
    b.restore(); x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.drawImage(B, 0, 0); x.restore();
  };
  const hide = (m) => [m[0], m[1] - 900], REST = on(400, 48);
  const roam = (T, x, h, S, p, r = 0, sx = .98, sy = sx, arms = [[[-104, -30], [-170, -90], 10], [[104, -30], [170, -90], -10]]) => { above(x, () => T.free(x, h, { ...S, high: false, highL: false }, p, r, sx, sy, arms)); if (p[0] < 150 || p[0] > 470) sides(x, 70); T.desk(x, h); T.mousePic(x, on(PAD[0] + 90, PAD[1] + 70), h); return true; }; // he is up and about, his desk stays
  const sides = (x, w = 46) => { x.save(); x.globalCompositeOperation = "destination-out"; for (const [a, b] of [[0, w], [W, W - w]]) { const g = x.createLinearGradient(a, 0, b, 0); g.addColorStop(0, "#000"); g.addColorStop(1, "rgba(0,0,0,0)"); x.fillStyle = g; x.fillRect(Math.min(a, b), -40, w, H + 80); } x.restore(); }; // too big for the picture: he fades at its edges
  const sooty = (x, mine, z) => { x.save(); mine(); for (const [a, b, q, w] of [[-104, -118, .3, 18], [30, -44, -.2, 15], [-96, -34, .5, 12], [44, -140, .7, 19], [-30, -130, -.4, 13]]) pin(x, [a, b], z, q, () => fill(x, P(`M${-w} 0C${-w} ${-w * .7} ${w * .8} ${-w * .8} ${w} 0C${w * .7} ${w * .6} ${-w * .6} ${w * .7} ${-w} 0Z`), "rgba(28,26,34,.8)")); x.restore(); };

  const ULTS = {
    // Precision Strike: a missile the size of a car, for one walnut
    precisionstrike: {
      len: 4.8, must: 3.4, a: .45, aim: .85, hit: 2.25, eat: 3.5, c: () => on(118, 100),
      act(T, t, at) { if (at(1.35) || at(1.7)) T.jolt.v = 20; if (at(this.hit)) { T.jolt.v = 620; T.hop.v = -260; T.ear.v += 12; const c = this.c(); for (let i = 0; i < 12; i++) T.bit("puff", [c[0], c[1] - 10], [190 * Math.cos(i * .53), 100 * Math.sin(i * .53) - 50], .55, i % 3 ? "#fff" : "#ffd9a0", 2.2); for (let i = 0; i < 5; i++) T.bit("rock", c, [80 * (i - 2), -240], .5, "#59616e", .6); } if (at(2.75)) T.bit("ting", [this.c()[0], this.c()[1] - 24], [0, 0], .26, "#ffe27a", 1.2); if (at(this.eat + .4)) for (let i = 0; i < 4; i++) T.bit("shard", T.at2(-50, -34), [40 * (i - 1.5), -80], .3, "#e8c48a", .4); },
      pose(T, t, S) { S.high = t > .06 && t < .5; S.big = t < .5 || t > this.eat + .16 && t < this.eat + .34 ? 1 : 0; S.cut = false; S.glance = t > .6 && t < 2.1 || t > 2.6 && t < this.eat ? 1 : 0; S.joy = t > this.eat + .34 && t < 4.6; S.blink = t > 2.1 && t < 2.5 ? 1 : 0; const c = this.c(), m = T.at2(-54, -30), g = span(t, this.eat - .3, this.eat), u = span(t, this.eat, this.eat + .24), d = span(t, this.eat + .5, this.eat + .8), l = T.at2(-122, 8), p = u ? [mix(c[0], m[0] - 14, u), mix(c[1], m[1] + 22, u)] : [mix(l[0], c[0], soft(g)), mix(l[1], c[1], soft(g))]; return { high: S.high, R: S.high ? null : REST, L: t > .36 && t < 4.6 ? [mix(p[0], l[0], soft(d)), mix(p[1], l[1], soft(d))] : null, mouse: (q) => t > .42 && t < 4.64 ? hide(q) : q }; },
      nut(x, op) { if (!op) { ink(x, P("M0 -26C24 -26 30 -4 26 8C20 22 8 25 0 25C-8 25 -20 22 -26 8C-30 -4 -24 -26 0 -26Z"), "#c08a4e", 5.5); line(x, P("M0 -25C-6 -8 6 6 0 24M-15 -12C-18 -2 -14 6 -15 12M15 -12C18 -2 14 6 15 12"), 4, "#8a5a2c"); return; } for (const m of [-1, 1]) pin(x, [m * (6 + 18 * op), 6], 1, m * .5 * op, () => { ink(x, P("M-20 -8C-20 14 -10 20 0 20C10 20 20 14 20 -8C10 -14 -10 -14 -20 -8Z"), "#c08a4e", 5); ink(x, oval(0, -8, 20, 7), "#e8c48a", 4); }); },
      over(T, x, h, S, t, R) {
        const c = this.c(), z = soft(span(t, this.a, this.a + .16)) * (1 - soft(span(t, 4.5, 4.64))); if (!z) return; const op = t > this.hit ? soft(span(t, this.hit, this.hit + .12)) : 0; pin(x, [c[0], c[1] - 14], z * .92, 0, () => { if (t > this.hit) fill(x, P("M-60 10C-52 -8 52 -8 60 10C50 28 -50 28 -60 10Z"), "rgba(20,18,24,.55)"); this.nut(x, op); const tk = t > this.eat; if (op && !tk) ink(x, P("M-12 -14C-18 -26 -6 -34 0 -28C6 -34 18 -26 12 -14C10 -4 -10 -4 -12 -14Z"), "#f0d8a4", 4.5); });
        const k = soft(span(t, this.aim, this.aim + .3)); if (k && t < this.hit) { const s = 1 + 1.2 * (1 - soft(span(t, this.aim, 1.6))), bl = t > 1.7 ? .8 + .2 * Math.sin(t * 18) : 1; x.save(); x.globalAlpha = k * bl; pin(x, [c[0], c[1] - 14], s, (1 - soft(span(t, this.aim, 1.6))) * 1.4, () => { line(x, oval(0, 0, 46), 9); line(x, oval(0, 0, 46), 4.5, "#ff4a4a"); const d = P("M0 -60V-32M0 60V32M-60 0H-32M60 0H32"); line(x, d, 9); line(x, d, 4.5, "#ff4a4a"); }); x.restore(); }
        const q = span(t, this.hit - .22, this.hit); if (q && t < this.hit) pin(x, [c[0] + 70 * (1 - q), c[1] - 20 - 460 * (1 - q)], 1.35, .15, () => { ink(x, P("M-20 -40L20 -40L8 -96L0 -74L-8 -96Z"), "#ffb03a", 5); for (const m of [-1, 1]) ink(x, P(`M${m * 24} -40L${m * 50} -54V-10L${m * 26} 4Z`), "#ff4a4a", 5.5); ink(x, P("M-28 -46H28V26C26 60 10 78 0 84C-10 78 -26 60 -28 26Z"), "#e8edf4", 6.5); fill(x, P("M-25 26H25C23 58 9 74 0 80C-9 74 -23 58 -25 26Z"), "#ff4a4a"); line(x, P("M-26 26H26"), 4.5); });
        if (t > this.eat && t < this.eat + .3) pin(x, [T.Lp[0] + 12, T.Lp[1] - 24], .9, 0, () => ink(x, P("M-12 0C-18 -12 -6 -20 0 -14C6 -20 18 -12 12 0C10 10 -10 10 -12 0Z"), "#f0d8a4", 4.5));
      },
    },
    // Crushing Jaws: twice a day, two minutes
    crushingjaws: {
      len: 5.0, must: 3.5, a: .5, up: .85, snap: 1.15, br: 1.75, done: 3.45, c: () => on(98, 128),
      act(T, t, at) { if (at(this.a)) T.jolt.v = 160; if (at(this.snap)) { T.jolt.v = 260; T.ear.v += 6; } if (t > this.br && t < this.done && at(this.br + Math.floor((t - this.br) / .09) * .09)) { const c = this.c(); T.bit("puff", [c[0] + 46 * Math.sin(t * 40), c[1] - 52], [50 * Math.sin(t * 31), -40], .4, "#fff", .8); } if (at(this.done + .1)) { const c = this.c(); T.bit("ting", [c[0] - 26, c[1] - 66], [0, 0], .34, "#fff", 1.6); } if (at(this.done + .45)) T.bit("ting", [this.c()[0] + 32, this.c()[1] - 44], [0, 0], .3, "#fff", 1.2); },
      bp(t) { const c = this.c(); return [c[0] + 34 * Math.sin((t - this.br) * 21), c[1] - 50 + 7 * Math.sin((t - this.br) * 5)]; },
      pose(T, t, S) { const b = t > this.br - .2 && t < this.done; S.high = t > .06 && t < .5; S.big = t < .5 ? 1 : 0; S.glance = t > .6 && t < this.br ? 1 : 0; S.cross = b; S.joy = t > this.done + .1 && t < 4.6; S.blink = 0; const p = this.bp(Math.max(t, this.br)), l = T.at2(-122, 8), k = soft(span(t, this.br - .25, this.br)) * (1 - soft(span(t, this.done, this.done + .2))); return { high: S.high, R: S.high ? null : REST, L: t > .4 && t < 4.7 ? [mix(l[0], p[0] + 60, k), mix(l[1], p[1] + 10, k)] : null, mouse: (m) => t > .5 && t < 4.74 ? hide(m) : m }; },
      over(T, x, h, S, t, R) {
        const c = this.c(), z = soft(span(t, this.a, this.up)) * (1 - soft(span(t, 4.56, 4.74))); if (!z) return; const op = t < this.snap ? 1 - soft(span(t, this.snap - .08, this.snap)) : t < this.br - .3 ? .0 : t < this.done ? .22 : 0, gap = 58 * op, clean = span(t, this.br, this.done - .1);
        pin(x, c, 1.08, 0, () => { x.scale(1, z); const g = "#8a3a8e", tooth = clean > .5 ? "#fff" : "#f2e2a0"; if (gap > 4) ink(x, P(`M-62 -16V${-46 - gap}H62V-16Z`), "#2a0f30", 5); ink(x, P("M-74 6C-78 -26 -66 -36 -56 -34H56C66 -36 78 -26 74 6C60 18 -60 18 -74 6Z"), g, 6.5); for (let i = 0; i < 6; i++) ink(x, P(`M${-55 + i * 18.6} -24C${-57 + i * 18.6} -46 ${-51 + i * 18.6} -52 ${-46 + i * 18.6} -52C${-41 + i * 18.6} -52 ${-35 + i * 18.6} -46 ${-37 + i * 18.6} -24Z`), tooth, 4.5); x.save(); x.translate(0, -gap - 6); ink(x, P("M-72 -46C-82 -100 -50 -128 0 -128C50 -128 82 -100 72 -46C64 -56 -64 -56 -72 -46Z"), g, 6.5); for (let i = 0; i < 6; i++) ink(x, P(`M${-57 + i * 19.2} -62C${-58 + i * 19.2} -44 ${-52 + i * 19.2} -36 ${-47.5 + i * 19.2} -36C${-43 + i * 19.2} -36 ${-37 + i * 19.2} -44 ${-38 + i * 19.2} -62Z`), tooth, 4.5); const hap = t > this.br && t < this.done || t > this.done + .1; for (const m of [-26, 24]) { if (hap) line(x, P(`M${m - 13} -88Q${m} -104 ${m + 13} -88`), 6.5); else { ink(x, oval(m, -92, 14), "#ffd9f4", 5); fill(x, oval(m, -90, 6), INK); } } for (const m of [-48, 46]) if (hap) fill(x, oval(m, -76, 8, 5), "#ff7ac0"); x.restore(); });
        if (t > this.br - .15 && t < this.done + .12) { const p = this.bp(Math.max(t, this.br)); pin(x, p, 1, 0, () => { line(x, P("M-24 6L84 14"), 19); line(x, P("M-24 6L84 14"), 9, "#4fd0c0"); ink(x, P("M-34 -4H14V-20H-34Z"), "#fff", 5); for (let i = 0; i < 4; i++) line(x, P(`M${-26 + i * 11} -6V-18`), 2.6, "#a8dcf0"); fill(x, P("M-34 -2H16V8H-34Z"), "#4fd0c0"); line(x, P("M-34 -4H16V8H-34Z"), 4); }); if (R?.p || true) fist(x, h, [p[0] + 62, p[1] + 14], 22); for (const [a, b, q] of [[-30, -4, 11], [-8, 6, 9], [16, -8, 12], [38, 4, 8]]) ink(x, oval(this.c()[0] + a * 1.2, this.c()[1] - 50 + b, q * clamp(clean * 4, 0, 1), q * clamp(clean * 4, 0, 1)), "#fff", 3.5); }
      },
    },
    // Null Gate: anything in your pockets?
    nullgate: {
      len: 5.2, must: 3.7, a: .45, p1: 1.05, beep: 1.4, out: [1.9, 2.45], p2: 3.15, ok: 3.5, end: 4.75,
      act(T, t, at) { if (at(this.a + .2)) T.jolt.v = 90; if (at(this.beep)) { T.jolt.v = 90; T.ear.v += 8; } this.out.forEach((v) => { if (at(v)) { T.jolt.v = 50; T.bit("ting", this.mp(t), [0, 0], .16, "#fff", .8); } }); if (at(this.ok)) { T.dip.v -= 140; T.bit("note", [this.g()[0], this.g()[1] - 150], [-20, -60], .5, "#7dff9a", .9); } },
      g: () => on(134, 92), mp(t) { const k = soft(span(t, this.p1, this.beep)), b = soft(span(t, this.beep + .1, this.beep + .4)), q = soft(span(t, this.p2, this.p2 + .7)); return on(214 - 84 * k + 84 * b - 150 * q, 96); },
      pose(T, t, S) { S.high = t > .06 && t < .45 || t > this.ok && t < 4.2; S.big = t < .45 || t > this.ok && t < 4.2 ? 1 : 0; S.glance = t > .5 && t < this.p2 ? 1 : 0; S.shy = this.out.some((v) => t > v && t < v + .35); S.joy = t > this.ok + .1 && t < 4.7; S.blink = 0; return { high: S.high, R: S.high ? null : REST, L: t > .34 && t < 4.8 ? T.at2(-122, 4) : null, mouse: (m) => t > .4 && t < 4.84 ? hide(m) : m }; },
      post(x, z, s, col) { const g = this.g(); pin(x, [g[0] + (s ? 22 : -22), g[1] + (s ? 34 : -34)], z, 0, () => { ink(x, P("M-11 6V-138H11V6Z"), "#e0b43a", 5.5); fill(x, P("M-4 -8V-124H4V-8Z"), col); }); },
      over(T, x, h, S, t) {
        const z = soft(span(t, this.a, this.a + .22)) * (1 - soft(span(t, this.end - .1, this.end + .06))); if (t > .4 && t < 4.84 && t < this.a || t > this.end + .06 && t < 4.84) T.mousePic(x, on(92, 96), h); if (!z) return; const red = t > this.beep && t < this.p2, grn = t > this.ok && t < 4.6, col = red ? (Math.sin(t * 14) > 0 ? "#ff5a4a" : "#8a2a2a") : grn ? "#7dff9a" : "#5fc8ff", g = this.g();
        this.post(x, z, 0, col); const p0 = on(214, 96), p = t < this.p1 ? p0 : this.mp(t), fin = soft(span(t, 4.3, this.end)), e = on(92, 96); const mp = fin ? [mix(p[0], e[0], fin), mix(p[1], e[1], fin)] : p, sh = red && this.out.some((v) => t > v - .25 && t < v) ? 4 * Math.sin(t * 60) : 0; x.save(); x.translate(mp[0] + sh, mp[1]); T.mousePic(x, [0, 0], h); x.restore(); this.post(x, z, 1, col);
        pin(x, [g[0], g[1] - 136 * z], z, 0, () => { ink(x, P("M-42 -52L-18 -62L44 10L24 26L-34 -16Z"), "#e0b43a", 5.5); ink(x, oval(-2, -44, 17), col, 5); if (red) line(x, P("M-9 -51l14 14m0 -14l-14 14"), 5); if (grn) line(x, P("M-10 -44l6 7l11 -14"), 5); });
        this.out.forEach((v, i) => { const q = span(t, v, v + .3); if (!q || t > 4.7) return; const s = on(214, 96), e = i ? on(66, 146) : on(150, 150), zz = 1 - soft(span(t, 4.55, 4.7)); pin(x, [mix(s[0], e[0], q), mix(s[1], e[1], q) - 90 * Math.sin(Math.PI * q)], zz * (.5 + .55 * q), i ? 0 : (1 - q) * 5 + .5, () => { if (i === 0) { line(x, P("M0 18V-10"), 17); ink(x, P("M-16 -14C-20 -30 -10 -38 -6 -38V-24H6V-38C10 -38 20 -30 16 -14C10 -6 -10 -6 -16 -14Z"), "#c9ced8", 5); line(x, P("M0 18V-10"), 8, "#c9ced8"); } else { ink(x, P("M-32 -2C-26 -14 -10 -12 -6 -14H18C26 -14 30 -22 34 -22C36 0 26 14 4 14C-16 14 -30 10 -32 -2Z"), "#ffd23a", 5.5); ink(x, oval(-12, -26, 18, 17), "#ffd23a", 5.5); ink(x, P("M-28 -28C-40 -30 -46 -26 -46 -22C-42 -16 -32 -16 -26 -20Z"), "#ff8a3a", 4.5); fill(x, oval(-16, -31, 3.5), INK); line(x, P("M4 -4C10 2 18 0 20 -4"), 4); } }); });
      },
    },
    // Unrelenting Strikes: leg day
    unrelentingstrikes: {
      len: 4.9, must: 3.5, a: .5, z: 3.5,
      ph(t) { const q = Math.max(0, Math.min(t, this.z) - this.a); return q * 1.5 + q * q * .32; },
      act(T, t, at) { if (t > this.a && t < this.z) { const n = Math.floor(this.ph(t) + .32); if (n !== this.n) { this.n = n; if (n > 0) { T.hop.v = -330; T.jolt.v = 60; for (const m of [-1, 1]) T.bit("puff", [334 + m * 110, 290], [m * 60, -20], .24, "#fff", .8); } } } else this.n = 0; if (at(this.z)) T.jolt.v = 60; if (t > this.z + .1 && t < 4.5 && at(this.z + .1 + Math.floor((t - this.z - .1) / .3) * .3)) { T.dip.v += 130; T.bit("drop", T.at2(-90 + 130 * (Math.floor(t * 3.3) % 2), -140), [0, 60], .4, "#8fd6ff", .8); } },
      pose(T, t, S) { const o = t > this.a && t < this.z, w = this.ph(t) * TAU; S.cut = t > this.a - .1 && t < this.z + .3; S.high = t > .06 && t < this.z; S.highL = o; S.big = t < .5 || o && t > 2.4 || t > this.z ? 1 : 0; S.big = t > 4.5 ? 0 : S.big; S.cross = o && t > 2.4; S.joy = o && t < 2.4; S.bored = t > this.z && t < 4.6 ? .7 : 0; S.blink = 0; const e = 12; return { high: S.high, highL: o, top: o ? [150 + e * Math.cos(w), -64 + e * Math.sin(w)] : [184, -92], topL: [-196 + e * Math.cos(w), -56 + e * Math.sin(w)], R: S.high ? null : REST, mouse: (m) => o ? hide(m) : m }; },
      rope(T, x, t, front) { const a = T.at2(-196, -56), b = T.at2(150, -64), w = this.ph(t) * TAU, c = Math.cos(w), up = Math.sin(w); if (front !== up > 0) return; const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - c * 330], pts = []; for (let i = 0; i <= 22; i++) { const k = i / 22, q = 1 - k, wd = 1 + .5 * Math.sin(Math.PI * k); pts.push([m[0] + ((q * q * a[0] + 2 * q * k * m[0] + k * k * b[0]) - m[0]) * wd, q * q * a[1] + 2 * q * k * m[1] + k * k * b[1]]); } const d = path(pts); line(x, d, 12); line(x, d, 5, "#c9ced8"); for (let i = 3; i < 21; i += 3) { const p = pts[i], n = pts[i + 1]; pin(x, p, 1, Math.atan2(n[1] - p[1], n[0] - p[0]), () => ink(x, P("M-14 -9L12 -12L16 0L12 12L-14 9Z"), "#c9ced8", 4.5)); } },
      rear(T, x, h, S, t) { if (t > this.a && t < this.z) this.rope(T, x, t, false); },
      over(T, x, h, S, t) { if (t > this.a && t < this.z) { this.rope(T, x, t, true); T.mousePic(x, on(PAD[0] + 60, PAD[1] + 60), h); } if (t > this.z + .1 && t < 4.6) { const k = Math.abs(Math.sin((t - this.z) * 10)), p = T.at2(-52, -24); pin(x, p, 1, 0, () => ink(x, P(`M-9 0H9V${10 + 5 * k}C8 ${20 + 5 * k} -8 ${20 + 5 * k} -9 ${10 + 5 * k}Z`), "#ff7a8a", 4.5)); } },
    },
    // Unleash the Boars: who is walking whom
    unleashtheboars: {
      len: 4.9, must: 3.5, a: .45, go: 1.35, out: 2.1, back: 2.8,
      act(T, t, at) { if (at(this.a)) T.jolt.v = 80; if (t > .75 && t < this.go && at(.75 + Math.floor((t - .75) / .14) * .14)) T.bit("puff", [70 + 100 * Math.abs(Math.sin(t * 9)), 340], [70, -30], .26, "#fff", .8); if (at(this.go)) { T.jolt.v = 420; T.ear.v += 12; } if (t > this.go && t < this.out && at(this.go + Math.floor((t - this.go) / .05) * .05)) T.bit("puff", [this.x(t) + 130, 306], [90, -60], .36, "#e8d8c0", 1.6); if (at(this.back)) { T.dip.v += 140; T.jolt.v = 70; } if (at(4.2)) T.bit("puff", T.at2(-60, -170), [0, -40], .3, "#e8d8c0", 1.2); },
      x(t) { return 334 - 900 * span(t, this.go, this.out) ** 1.5; },
      boar(x, t, run, i) { const w = run ? Math.sin(t * 46 + i * 2) : .3 * Math.sin(t * 20 + i); for (const [a, s] of [[-26, 1], [-10, -1], [18, 1], [32, -1]]) { line(x, P(`M${a} -14L${a + 11 * w * s} 6`), 15); line(x, P(`M${a} -14L${a + 11 * w * s} 6`), 6, "#4a3022"); } line(x, P("M44 -40C54 -44 56 -52 50 -56"), 8); ink(x, P("M-44 -26C-46 -58 -12 -64 10 -62C40 -60 54 -44 48 -22C42 -4 -38 -2 -44 -26Z"), "#7a5236", 6); ink(x, P("M-30 -56L-20 -72L-10 -61L2 -76L10 -62L24 -72L30 -56C10 -64 -14 -64 -30 -56Z"), "#3a261a", 4.5); ink(x, P("M-34 -52C-58 -54 -72 -36 -78 -30V-14C-66 -6 -40 -4 -30 -18Z"), "#7a5236", 6); ink(x, oval(-78, -22, 8, 11), "#d89a86", 4.5); fill(x, oval(-79, -25, 2.2, 3), INK); fill(x, oval(-79, -18, 2.2, 3), INK); ink(x, P("M-64 -12C-68 -24 -66 -30 -60 -34C-60 -26 -58 -20 -52 -14Z"), "#fff6e0", 4); ink(x, oval(-50, -38, 7), "#fff", 3.5); fill(x, oval(-53, -38, 3), INK); line(x, P("M-60 -48L-44 -44"), 5); },
      herd(T, x, t, dx, run, hold) { for (const [i, [u, v]] of [[70, 40], [40, 96], [94, 128]].entries()) { const p = on(u, v), k = soft(span(t, this.a + i * .08, this.a + .25 + i * .08)), q = [p[0] + dx, p[1] + 4 - (run ? 5 * Math.abs(Math.sin(t * 30 + i)) : 0)]; if (hold && k === 1) { const n = [q[0] + 4, q[1] - 34], d = path([n, [mix(n[0], hold[0], .5), mix(n[1], hold[1], .5) + (run ? 0 : 8)], hold]); line(x, d, 10); line(x, d, 4, "#e24a3a"); } pin(x, q, k, 0, () => this.boar(x, t, run, i)); } },
      pose(T, t, S) { const p = t > .75 && t < this.go, k = soft(span(t, .55, .75)); T.sc.lean = p ? -.1 - .015 * Math.sin(t * 40) : 0; S.high = t > .06 && t < .5; S.big = t < .5 ? 1 : 0; S.cross = p; S.shy = t > this.back && t < 4.5; S.blink = t > this.back + .5 && t < this.back + .62 || t > this.back + .8 && t < this.back + .9 ? 1 : 0; const b = t > this.back; T.sc.crouch = b ? 150 * (1 - soft(span(t, this.back, this.back + .45))) : 0; const l = T.at2(-122, 8); return { high: S.high, R: S.high ? null : t < this.go ? [mix(REST[0], 262, k), mix(REST[1], 274, k)] : REST, L: t > .34 && t < 4.9 ? t < this.go ? [mix(l[0], 236, k), mix(l[1], 268, k)] : l : null, mouse: (m) => t > .4 && t < 4.94 ? hide(m) : m }; },
      draw(T, x, h, S, t) { if (t < this.go || t > this.back) return false; T.desk(x, h); if (t > this.out + .1) return true; const X = this.x(t), Y = 300 + (X - 334) * .16; this.herd(T, x, t, X - 334 - 70 * span(t, this.go, this.go + .15), true, [X - 128, Y - 74]); T.free(x, h, { ...S, high: false, big: 1, shy: true }, [X, Y - 14 - 8 * Math.abs(Math.sin(t * 26))], -.16, 1.06, .86, [[[-104, -40], [-214, -76], 10], [[104, -30], [-150, -70], -30]]); return true; },
      over(T, x, h, S, t, R) { if (t > this.a && t < this.go) { this.herd(T, x, t, 0, t > .75, [250, 266]); fist(x, h, [248, 266], 23); } if (t > this.back + .3 && t < 4.8) { const p = T.Lp, z = 1 - soft(span(t, 4.6, 4.8)); x.save(); x.globalAlpha = z; const d = P(`M${p[0] - 8} ${p[1] - 4}C${p[0] - 50} ${p[1] + 10} ${p[0] - 60} ${p[1] + 44 + 4 * Math.sin(t * 5)} ${p[0] - 104} ${p[1] + 40}`); line(x, d, 11); line(x, d, 4.5, "#e24a3a"); line(x, P(`M${p[0] - 104} ${p[1] + 40}l-12 -7m12 7l-13 3m13 -3l-9 11`), 4); x.restore(); } if (t > this.back + .3 && t < 4.8) for (const [a, b, q] of [[-96, -112, .5], [40, -132, -.4]]) pin(x, T.at2(a, b), 1 - soft(span(t, 4.6, 4.8)), q, () => { ink(x, P("M0 14C-16 6 -16 -10 0 -22C16 -10 16 6 0 14Z"), "#7ab84a", 4.5); line(x, P("M0 18V-10"), 3.5); }); },
    },
    // Flailing Swipe: big sale, everything must go
    flailingswipe: {
      len: 5.0, must: 3.5, a: .45, on: .95, off: 3.7, c: () => on(100, 118),
      act(T, t, at) { if (at(this.a + .18)) T.jolt.v = 90; if (at(this.on)) { T.jolt.v = 80; } if (t > this.on && t < this.off) { T.jolt.x += .25 * Math.sin(t * 80); if (at(this.on + Math.floor((t - this.on) / .3) * .3)) T.jolt.v = 70; } if (at(this.off + .5)) T.dip.v += 90; },
      w(t) { return t * 8.6; },
      pose(T, t, S) { const o = t > this.on + .3 && t < this.off, w = this.w(t); S.high = t > .06 && t < .5 || o; S.big = t < .5 || o && Math.sin(w * .5) > 0 ? 1 : 0; S.joy = o; S.shy = t > this.off + .2 && t < 4.6; S.glance = t > .55 && t < this.on + .3 ? 1 : 0; S.blink = 0; T.sc.lean = o ? .09 * Math.sin(w) : 0; return { high: S.high, top: o ? [176 + 34 * Math.sin(w), -118 + 30 * Math.cos(w * 1.5)] : [184, -92], R: S.high ? null : REST, L: t > .34 && t < 4.7 ? T.at2(-122, 8) : null, mouse: (m) => t > .4 && t < 4.76 ? hide(m) : m }; },
      over(T, x, h, S, t) {
        const c = this.c(), z = soft(span(t, this.a, this.a + .18)) * (1 - soft(span(t, 4.6, 4.76))); if (!z) return; const u = soft(span(t, this.on, this.on + .35)), d = soft(span(t, this.off, this.off + .7)), k = u * (1 - d), w = this.w(t), b = [c[0], c[1] - 24];
        if (k > .02) { const L = 168 * k, sw = (q) => (26 + 60 * q) * q * Math.sin(w - q * 2.6) * (d ? .6 : 1) - 60 * d * q, pts = []; for (let i = 0; i <= 14; i++) { const q = i / 14; pts.push([b[0] + sw(q), b[1] - L * q * (1 - .1 * Math.sin(w * 1.5) * q)]); } const dd = path(pts), col = "#b03a8a", sh = pts[9], up = Math.atan2(pts[14][0] - pts[11][0], pts[11][1] - pts[14][1]); for (const m of [-1, 1]) { const a = [sh[0] + m * 16, sh[1]], e = [a[0] + m * (46 + 14 * Math.sin(w * 1.3 + m)) * k, a[1] - (44 * Math.sin(w * 1.5 + m * 1.2) + 6) * k + 46 * d], g = path([a, [mix(a[0], e[0], .5), mix(a[1], e[1], .5) + 22 * Math.sin(w * 1.5 + m + 1.4)], e]); line(x, g, 23); line(x, g, 12, col); pin(x, e, .9 * Math.min(1, k * 2), Math.atan2(e[1] - a[1], e[0] - a[0]), () => { for (const v of [-7, 0, 7]) { line(x, P(`M0 ${v * .6}L15 ${v * 1.7}`), 9); } for (const v of [-7, 0, 7]) line(x, P(`M0 ${v * .6}L15 ${v * 1.7}`), 4, "#ffb03a"); }); } line(x, dd, 50); line(x, dd, 38, col); x.save(); for (const i of [2, 5]) line(x, path([[pts[i][0] - 14, pts[i][1]], [pts[i][0] + 14, pts[i][1] - 2]]), 5, "#c6f03a"); x.restore();
          pin(x, pts[13], Math.min(1, k * 1.6), up, () => { for (const [a, q] of [[-14, -.5], [0, 0], [14, .5]]) turn(x, a, -18, q + .3 * Math.sin(w * 1.8 + a), () => ink(x, P("M-6 4L0 -26L6 4Z"), "#c6f03a", 4)); for (const m of [-9, 9]) { ink(x, oval(m, -2, 7.5, 9), "#fff", 3.5); fill(x, oval(m + 2, 0, 3.2), INK); } ink(x, P(d > .3 ? "M-9 20Q0 12 9 20Q0 22 -9 20Z" : "M-13 12H13C12 26 -12 26 -13 12Z"), "#3a1030", 4); }); }
        pin(x, c, z * 1.1, 0, () => { ink(x, P("M-34 -20H34L40 12H-40Z"), "#4a5262", 6); ink(x, oval(0, -22, 32, 9), "#2a2f3a", 5); ink(x, oval(-2, -3, 13), "#8b95a3", 4.5); pin(x, [-2, -3], 1, t > this.on && t < this.off + .3 ? t * 22 : 0, () => line(x, P("M-9 0H9M0 -9V9"), 4)); fill(x, oval(26, 1, 4.5), t > this.on && t < this.off ? "#7dff9a" : "#e24a3a"); });
      },
    },
    // Smoke Bomb: they had to ask for one with extra smoke
    smokebomb: {
      len: 5.0, must: 3.5, a: .4, drop: .85, al: 1.55, fan: 1.95, thr: 3.1, hit: 3.28,
      act(T, t, at) { if (at(this.drop)) { T.jolt.v = 220; for (let i = 0; i < 12; i++) T.bit("puff", on(120 + 12 * i, 40), [130 * Math.cos(i * .55), 60 * Math.sin(i * .55) - 60], .6, i % 3 ? "#aeb4c0" : "#8a90a0", 2.4); } if (at(this.al)) { T.ear.v += 10; T.dip.v -= 100; } if (t > this.al && t < this.hit && at(this.al + Math.floor((t - this.al) / .25) * .25)) { T.jolt.v = 40; T.ear.v += 3; } if (at(this.hit)) { for (let i = 0; i < 6; i++) T.bit("spark", [92, 74], [90 * Math.cos(i), 80 * Math.sin(i)], .35, "#ffe27a", .9); } },
      pose(T, t, S) { const f = t > this.fan && t < this.thr - .15, w = Math.sin(t * 24); S.high = t > .06 && t < this.drop - .1 || f || t > this.thr - .15 && t < this.hit + .15; S.big = t < .4 || t > this.thr && t < this.hit + .1 ? 1 : 0; S.glance = t > this.al && t < this.fan || t > this.hit + .1 && t < 3.8 ? 1 : 0; S.shy = f; S.cross = t > this.thr - .15 && t < this.hit + .15; S.joy = t > 3.8 && t < 4.7; S.blink = f && t < 2.2 ? 1 : 0; return { high: S.high, top: f ? [130 + 34 * w, -110 - 10 * Math.abs(w)] : t > this.thr - .15 ? (t < this.thr ? [196, -124] : [90, -96]) : [184, -92], R: S.high ? null : REST }; },
      over(T, x, h, S, t, R) {
        if (t < this.drop) { const p = t < this.drop - .12 ? R?.p : null, q = span(t, this.drop - .12, this.drop), s = T.at2(176, -100), e = on(180, 40), b = p ? [p[0], p[1] - 26] : [mix(s[0], e[0], q), mix(s[1], e[1], q)]; if (t > .2) pin(x, b, soft(span(t, .2, .34)), t * 6, () => { ink(x, oval(0, 0, 20), "#4a4458", 5.5); ink(x, P("M-7 -27H7V-16H-7Z"), "#8a90a0", 4.5); line(x, P("M-14 -3H14"), 5, "#4ae08a"); }); return; }
        const k = soft(span(t, this.drop, this.drop + .2)) * (1 - soft(span(t, this.fan + .2, this.thr))); if (k > .02) { x.save(); for (const [a, b, q, s] of [[-120, -20, 46, 0], [-60, -8, 54, 1], [10, -14, 58, 2], [80, -10, 52, 3], [134, -26, 40, 4]]) { const p = T.at2(a - 40 * (1 - k), b - 6 * Math.sin(t * 2 + s)); ink(x, oval(p[0], p[1], q * k), s % 2 ? "#aeb4c0" : "#c3c8d2", 5.5); } for (const [a, b, q, s] of [[-90, -10, 38, 0], [-24, 0, 44, 1], [48, -4, 44, 2], [108, -14, 34, 3]]) { const p = T.at2(a, b - 5 * Math.sin(t * 2 + s)); fill(x, oval(p[0], p[1], q * k), "#c3c8d2"); } x.restore(); }
        const z = soft(span(t, 1.2, 1.4)) * (1 - soft(span(t, 4.6, 4.8))); if (z) { const on1 = t > this.al && t < this.hit, bl = on1 && Math.sin(t * 25) > 0, hit = t > this.hit, sw = hit ? .35 + .3 * Math.exp(-(t - this.hit) * 2) * Math.cos((t - this.hit) * 9) : 0; pin(x, [92, 66], z, sw, () => { if (bl) for (const m of [-1, 1]) for (const q of [58, 74]) { const e = new Path2D(); e.arc(0, 0, q, m > 0 ? -.45 : Math.PI - .45, m > 0 ? .45 : Math.PI + .45); line(x, e, 12); line(x, e, 5.5, "#ff5a4a"); } ink(x, oval(0, 0, 42, 40), "#fff", 6.5); line(x, oval(0, 0, 28), 4, "#c5cbd6"); ink(x, oval(0, 0, 13), on1 ? (bl ? "#ff5a4a" : "#a82a2a") : hit ? "#4a4a55" : "#7dff9a", 5); if (hit) turn(x, 6, 2, -.35, () => { line(x, P("M0 0H40"), 15); ink(x, P("M2 -8L34 -9V9L2 8Z"), "#dfe6ee", 4.5); ink(x, P("M34 -16H43V16H34Z"), "#e0b43a", 4.5); line(x, P("M43 0H66"), 17); line(x, P("M43 0H66"), 8, "#b3202e"); }); }); }
        const f = span(t, this.thr, this.hit); if (f > 0 && f < 1) { const s = T.at2(80, -110); pin(x, [mix(s[0], 98, f), mix(s[1], 68, f)], 1, Math.PI + .1, () => { ink(x, P("M40 0L6 -8V8Z"), "#dfe6ee", 4.5); line(x, P("M4 0H-20"), 15); line(x, P("M4 0H-20"), 7, "#b3202e"); }); }
      },
    },
    // Nydus Network: mind the gap
    nydusnetwork: {
      len: 5.2, must: 3.7, a: .5, up: .95, op: 1.3, off: 1.5, walk: 1.95, inn: 2.5, cl: 3.35, down: 3.9, c: () => on(76, 124),
      act(T, t, at) { if (at(this.a)) { T.jolt.v = 260; for (let i = 0; i < 6; i++) T.bit("rock", this.c(), [60 * (i - 2.5), -190], .5, "#6a5a3a", .7); } if (at(this.op) || at(this.cl)) T.bit("note", [this.c()[0], this.c()[1] - 150], [-20, -60], .5, "#c6f03a", 1); if (at(this.cl + .1)) T.jolt.v = 60; if (t > this.down && t < 4.3) T.jolt.x = .9 * Math.sin(t * 80); if (at(3.75)) T.dip.v -= 80; },
      pose(T, t, S) { const w = t > 3.55 && t < 4.3; S.high = t > .06 && t < .5 || w; S.big = t < .5 ? 1 : 0; S.glance = t > .6 && t < 4.3 ? 1 : 0; S.joy = t > 3.6 && t < 4.7; S.blink = 0; return { high: S.high, top: w ? [172 + 20 * Math.sin(t * 16), -104] : [184, -92], R: S.high ? null : REST, L: t > .4 && t < 4.8 ? T.at2(-122, 4) : null, mouse: (m) => t > .5 && t < 4.84 ? hide(m) : m }; },
      ling(x, t, mv, i) { const w = mv ? Math.sin(t * 26) : 0; for (const m of [-1, 1]) { line(x, P(`M${m * 7} -12L${m * 7 + 7 * w * m} 5`), 11); line(x, P(`M${m * 7} -12L${m * 7 + 7 * w * m} 5`), 4, "#a8703a"); } for (const m of [-1, 1]) ink(x, P(`M${m * 8} -46C${m * 26} -58 ${m * 34} -46 ${m * 30} -32C${m * 26} -40 ${m * 20} -42 ${m * 10} -38Z`), "#e8d8b0", 4); ink(x, P("M-20 -12C-24 -46 -14 -58 0 -58C14 -58 24 -46 20 -12C12 -4 -12 -4 -20 -12Z"), "#c08a4a", 5); fill(x, oval(-8, -36, 5, 6), INK); fill(x, oval(7, -36, 5, 6), INK); fill(x, oval(-9, -38, 1.8), "#fff"); fill(x, oval(6, -38, 1.8), "#fff"); line(x, P("M-7 -22L-3 -18L0 -22L4 -18L8 -22"), 3.5); if (i === 0) { ink(x, P("M-24 -56H22V-62H12V-76H-14V-62H-24Z"), "#2a2f3a", 4.5); ink(x, P("M20 -18H44V2H20Z"), "#8a5a34", 4.5); line(x, P("M27 -19V-25H37V-19"), 4); } else { ink(x, P("M-19 -52C-16 -74 14 -74 17 -52Z"), "#e24a5a", 4.5); ink(x, oval(0, -73, 6), "#fff", 3.5); ink(x, P("M-42 -22H-20V2H-42Z"), "#4fb8ff", 4.5); line(x, P("M-36 -23V-29H-26V-23"), 4); } },
      over(T, x, h, S, t) {
        const c = this.c(), u = soft(span(t, this.a, this.up)) * (1 - soft(span(t, this.down + .2, this.down + .65))); if (t < this.a || t > 4.84) return; const z = soft(span(t, this.a, this.a + .2)) * (1 - soft(span(t, 4.6, 4.8))), op = soft(span(t, this.op, this.op + .15)) * (1 - soft(span(t, this.cl, this.cl + .12))); if (z) ink(x, oval(c[0], c[1] + 4, 62 * z, 20 * z), "#3a2c1c", 6);
        const s = on(16, 6); if (z) pin(x, s, z * .95, 0, () => { line(x, P("M0 4V-70"), 13); line(x, P("M0 4V-70"), 5, "#c5cbd6"); ink(x, oval(0, -88, 25), "#7a3a9a", 5.5); line(x, P("M-11 -78C-4 -78 -8 -88 0 -88C8 -88 4 -99 12 -98"), 8, "#fff"); });
        if (u > .01) { x.save(); x.beginPath(); x.rect(-60, -100, 760, c[1] + 112); x.clip(); pin(x, [c[0], c[1] + 170 * (1 - u)], 1.06, .02 * Math.sin(t * 3), () => { const b = "#8a5a4a"; ink(x, P("M-50 14C-56 -30 -58 -70 -46 -104C-34 -134 34 -134 46 -104C58 -70 56 -30 50 14Z"), b, 7); for (const y of [-10, 4]) line(x, P(`M-50 ${y}Q0 ${y + 12} 50 ${y}`), 4.5, "#5f3a30"); for (const [m, y] of [[-1, -96], [1, -96], [-1, -58], [1, -58]]) ink(x, P(`M${m * 47} ${y}L${m * 74} ${y - 22}L${m * 54} ${y + 20}Z`), "#e8d8b0", 5); ink(x, P(`M-32 -14V-70C-30 -96 30 -96 32 -70V-14C20 -8 -20 -8 -32 -14Z`), "#1c0f14", 5); fill(x, P("M-26 -16V-68C-24 -86 24 -86 26 -68V-16C14 -11 -14 -11 -26 -16Z"), op > .5 ? "#7a9a2a" : "#1c0f14"); for (const m of [-1, 1]) { x.save(); x.translate(m * 32 * op, 0); x.scale(m * (1 - .82 * op), 1); ink(x, P("M0 -12V-88C20 -90 31 -82 32 -70V-14C22 -10 10 -10 0 -12Z"), "#c08a7a", 4.5); x.restore(); } for (const m of [-20, 18]) { ink(x, oval(m, -112, 9), "#c6f03a", 4.5); fill(x, oval(m + 2, -111, 4), INK); } }); x.restore(); }
        const o = span(t, this.off, this.walk), w = Math.max(0, t - this.walk), a = [c[0], c[1] + 4]; if (o > 0 && w < 1.7) { const e = [a[0] + 78 * o + 0, a[1] + 34 * o]; pin(x, [e[0] + 40 * Math.min(w, 9) * 5 * w, e[1] + 32 * w * w - 4 * Math.abs(Math.sin(t * 26))], .72 + .24 * o, 0, () => this.ling(x, t, true, 0)); }
        const i = span(t, this.inn - .5, this.inn), j = soft(span(t, this.inn + .15, this.cl - .1)); if (i > 0 && j < 1) pin(x, [mix(-60, c[0] - 66, i) + 66 * j, c[1] + 40 - 36 * j - 4 * Math.abs(Math.sin(t * 26)) * (i < 1 || j > 0 ? 1 : 0)], .96 - .26 * j, 0, () => this.ling(x, t, i < 1 || j > 0, 1));
      },
    },
    // Might of the Nerazim: does everything again
    mightofthenerazim: {
      len: 5.4, must: 3.9, a: .5, mv: [1.0, 1.65, 2.3], solo: 3.2, stop: 4.2, c: () => on(104, 138),
      act(T, t, at) { if (at(this.a)) for (let i = 0; i < 6; i++) T.bit("puff", this.c(), [60 * (i - 2.5), -80], .4, "#7a4ac0", 1.3); if (t > this.solo && t < this.stop && at(this.solo + Math.floor((t - this.solo) / .24) * .24)) { T.jolt.v = 30; T.bit("note", [this.c()[0] - 60, this.c()[1] - 90], [-40, -80], .5, "#4ae0a0", .8); } if (at(4.95)) for (let i = 0; i < 5; i++) T.bit("puff", [this.c()[0] + 20 * (i - 2), this.c()[1] - 30], [0, -50], .32, "#7a4ac0", 1.3); },
      m(t) { const n = this.mv.findIndex((v) => t > v && t < v + .42); return n + 1; },
      pose(T, t, S) { const n = this.m(t), g = t > 2.95 && t < 4.95; S.high = t > .06 && t < .5 || n === 1 || n === 3; S.highL = n === 2 || n === 3; S.big = t < .5 || n === 3 ? 1 : 0; S.glance = t > .6 && t < 4.95 && !n ? 1 : 0; S.shy = g && t > 3.35; S.cross = false; S.blink = t > 4.5 && t < 4.62 ? 1 : 0; return { high: S.high, highL: S.highL, top: [184, n ? -128 : -92], topL: [-196, -120], R: S.high ? null : REST, L: t > .4 && t < 5.1 && !S.highL ? T.at2(-122, 8) : null, mouse: (m) => t > .5 && t < 5.14 ? hide(m) : m }; },
      over(T, x, h, S, t) {
        const z = soft(span(t, this.a, this.a + .2)) * (1 - soft(span(t, 4.95, 5.1))); if (!z) return; const c = this.c(), n = this.m(t - .28), so = t > this.solo && t < this.stop, q = (t - this.solo) * TAU / .48, u = (k) => so ? .5 + .5 * Math.sin(q + k) : 0, r1 = n === 1 || n === 3 ? 1 : u(0), l1 = n === 2 || n === 3 ? 1 : u(Math.PI), hop = so ? 14 * Math.abs(Math.sin(q)) : 0, tw = so ? .16 * Math.sin(q) : 0, fr = t > this.stop && t < 4.9;
        pin(x, [c[0] + (so ? 12 * Math.sin(q * .5) : 0), c[1] - hop], z * 1.42, tw, () => { fill(x, oval(0, 6 + hop, 58, 12), "rgba(20,10,40,.35)"); const col = "#5b3aa6", arm = (m, k) => { const d = P(`M${m * 38} -30Q${m * 66} ${mix(-6, -46, k)} ${m * mix(52, 72, k)} ${mix(2, -98, k)}`); line(x, d, 34, "#b99aff"); line(x, d, 27); line(x, d, 18, col); }; line(x, P("M-56 -10L-86 -30L-62 -44ZM56 -10L88 -34L62 -46Z"), 14, "#b99aff"); ink(x, P("M-56 -10L-86 -30L-62 -44ZM56 -10L88 -34L62 -46Z"), "#2f1c5c", 5); line(x, P("M-58 4C-64 -56 -42 -92 0 -92C42 -92 64 -56 58 4Z"), 19, "#b99aff"); ink(x, P("M-58 4C-64 -56 -42 -92 0 -92C42 -92 64 -56 58 4Z"), col, 6); line(x, P("M-14 -84L-12 -66M4 -86V-68M22 -82L18 -66"), 4.5, "#2f1c5c"); glow(x, "#4ae0a0", () => { const e = fr ? [6, 7] : [11, 6]; for (const m of [-20, 16]) fill(x, oval(m + (fr ? 7 : 0), -46, ...e), "#7dffc8"); }); ink(x, P("M-30 -32C-14 -24 12 -24 28 -32C30 -14 20 -8 16 8C8 0 4 8 -2 18C-8 8 -14 4 -20 6C-20 -8 -30 -16 -30 -32Z"), "#7a4ac0", 5); arm(-1, l1); arm(1, r1); });
      },
    },
    // Medivac Dropships: nobody has ever won one of these
    medivacdropships: {
      len: 5.2, must: 3.7, a: .45, down: 1.35, grab: 1.85, slip: 3.25, away: 3.9,
      act(T, t, at) { if (at(this.grab)) T.jolt.v = 50; if (t > this.a && t < this.away && at(this.a + Math.floor((t - this.a) / .2) * .2)) T.bit("puff", [this.p(t)[0], 190], [90 * Math.sin(t * 20), -10], .24, "#e4edf5", .5); if (at(this.slip)) { T.ear.v += 6; } if (at(this.slip + .3)) { T.jolt.v = 170; T.dip.v += 140; for (const m of [-1, 1]) T.bit("puff", [112, 200], [m * 60, -20], .28, "#fff", 1); } },
      p(t) { return [mix(-140, 112, 1 - (1 - span(t, this.a, 1.2)) ** 2) - 360 * span(t, this.away, 4.9) ** 2 + 4 * Math.sin(t * 5), 50 + 4 * Math.sin(t * 6)]; },
      drop(t) { return 92 * (t < this.grab ? soft(span(t, this.down, this.grab - .05)) : 1 - .66 * soft(span(t, this.grab + .15, 2.7))); },
      pose(T, t, S) { S.high = t > .06 && t < .5 || t > 2.5 && t < this.slip; S.big = t < .5 || t > 2.6 && t < this.slip ? 1 : 0; S.glance = t > .5 && t < 2.5 ? 1 : 0; S.joy = t > 2.5 && t < this.slip; S.shy = t > this.slip && t < 4.9; S.blink = 0; return { high: S.high, top: [184, -92 - 6 * Math.abs(Math.sin(t * 10))], R: S.high ? null : REST, L: t > .4 && t < 4.6 ? T.at2(-122, 8) : null, mouse: (m) => t > .5 && t < 4.7 ? hide(m) : m }; },
      over(T, x, h, S, t) {
        const m0 = on(112, 92); let mp = m0; const p = this.p(t), hk = [p[0], p[1] + 40 + this.drop(t)]; if (t > this.grab && t < this.slip) mp = [hk[0] + 3, hk[1] + 40]; else if (t >= this.slip) { const q = Math.min(1, (t - this.slip) / .3), y0 = 50 + 40 + 92 * .34 + 40; mp = [mix(hk[0], m0[0], q), mix(y0, m0[1], q * q)]; if (q === 1) mp = m0; }
        if (t > .5 && t < 4.7) { x.save(); x.translate(...mp); if (t > this.grab && t < this.slip) x.rotate(.1 * Math.sin(t * 6)); T.mousePic(x, [0, 0], h); x.restore(); }
        if (t < this.a || t > 4.95) return; const cl = t < this.grab - .04 || t > this.slip - .03 ? 1 : 0; line(x, P(`M${p[0]} ${p[1] + 18}V${hk[1] - 6}`), 9); line(x, P(`M${p[0]} ${p[1] + 18}V${hk[1] - 6}`), 3.5, "#c8ced8"); pin(x, hk, 1.1, 0, () => { for (const m of [-1, 1]) { const d = P(cl ? `M${m * 6} 4L${m * 34} 16L${m * 32} 38` : `M${m * 6} 4L${m * 30} 18L${m * 17} 42`); line(x, d, 13); line(x, d, 6, "#c8ced8"); } ink(x, oval(0, 0, 13), "#ff8a3a", 5); });
        pin(x, p, 1.05, .05 * Math.sin(t * 5) + (t > this.away ? -.2 : t < 1.1 ? .12 : 0), () => { for (const m of [-1, 1]) { ink(x, oval(m * 74, -2, 26, 13), "#8b95a3", 5.5); glow(x, "#5fb8ff", () => fill(x, oval(m * 74, 10, 13, 5 + 2 * Math.sin(t * 40 + m)), "#a8e2ff")); } ink(x, P("M-66 6C-70 -22 -36 -32 0 -32C38 -32 68 -22 64 6C58 24 -58 24 -66 6Z"), "#f1f4f8", 6); ink(x, P("M-60 -6C-54 -22 -38 -26 -26 -27L-28 -4Z"), "#4fb8ff", 4.5); ink(x, P("M8 -22H20V-12H30V0H20V10H8V0H-2V-12H8Z"), "#ff6a3a", 4); });
      },
    },
    // Thornwood Vine: careful
    thornwoodvine: {
      len: 5.2, must: 3.6, a: .45, b0: 1.2, poke: 3.7,
      act(T, t, at) { if (t > this.a && t < 1.1 && at(this.a + Math.floor((t - this.a) / .12) * .12)) T.jolt.v = 60; if (at(1.95) || at(2.6)) T.ear.v += 6; if (at(this.poke)) { T.jolt.v = 260; T.ear.v += 9; T.bit("bigstar", this.bp(this.poke), [0, 0], .2, "#fff", 2.6); for (let i = 0; i < 8; i++) T.bit("shard", this.bp(this.poke), [170 * Math.cos(i * .8), 150 * Math.sin(i * .8)], .5, "#ff5a6a", .9); } if (at(this.poke + .2)) T.dip.v -= 180; },
      bp(t) { const k = [[1.2, -50, 60], [1.75, 40, 120], [2.0, 84, 84], [2.45, 116, 150], [2.7, 150, 96], [3.3, 188, 128], [9, 188, 128]], i = Math.max(0, k.findIndex(([v], j) => t < k[j + 1]?.[0])), a = k[i], b = k[i + 1] || a, q = soft(span(t, a[0], b[0])); return [mix(a[1], b[1], q), mix(a[2], b[2], q) + 3 * Math.sin(t * 5)]; },
      vines: [[24, 146, 30, 88, -8, 40, 1], [70, 60, 60, 190, 96, 168, -1], [150, 120, 158, 214, 128, 190, -1], [196, 40, 160, 60, 128, 30, 1]],
      pose(T, t, S) { const s = t > 1.7 && t < 3.3, k = t > 3.45 && t < this.poke + .1; S.high = t > .06 && t < .5; S.big = t < .5 || t > this.poke && t < this.poke + .3 ? 1 : 0; S.shy = s; S.glance = t > .5 && t < 1.7 || t > 3.3 && t < this.poke ? 1 : 0; S.joy = t > this.poke + .25 && t < 4.9; S.blink = s && (t > 1.9 && t < 2.02 || t > 2.6 && t < 2.72) ? 1 : 0; const p = this.bp(t); return { high: S.high, R: S.high ? null : REST, L: k ? [mix(236, p[0] + 34, soft(span(t, 3.45, this.poke))), mix(230, p[1] + 26, soft(span(t, 3.45, this.poke)))] : t > .34 && t < 4.9 ? T.at2(-122, 8) : null, mouse: (m) => t > .4 && t < 4.96 ? hide(m) : m }; },
      over(T, x, h, S, t, R, at) {
        const z = soft(span(t, this.a, 1.15)) * (1 - soft(span(t, 4.7, 4.96))); if (z > .02) for (const [u, v, ex, ey, cx, cy, m] of [[34, 130, 20, 118, 60, 230, 1], [82, 118, 70, 176, 30, 240, 1], [150, 112, 130, 196, 176, 250, -1], [214, 96, 176, 60, 250, 150, -1]]) { const s = on(u, v), pts = []; for (let i = 0; i <= 12; i++) { const k = i / 12 * z, a = 1 - k; pts.push([a * a * s[0] + 2 * k * a * cx + k * k * ex, a * a * s[1] + 2 * k * a * cy + k * k * ey]); } const d = path(pts); line(x, d, 21); line(x, d, 11, "#5f9a3a"); for (let i = 2; i < 12; i += 2) { const p = pts[i], n = pts[i + 1], a = Math.atan2(n[1] - p[1], n[0] - p[0]) + (i % 4 ? 1 : -1) * 1.45; pin(x, [p[0] + 7 * Math.cos(a), p[1] + 7 * Math.sin(a)], 1, a, () => ink(x, P("M-2 -7L17 0L-2 7Z"), "#f0c8d8", 4)); } ink(x, oval(s[0], s[1] + 1, 18, 8), "#4a3a2a", 4.5); }
        if (t > this.b0 && t < this.poke) { const p = this.bp(t), q = 1 + .05 * Math.sin(t * 9); pin(x, p, 1, .1 * Math.sin(t * 3), () => { line(x, P(`M0 36C10 50 ${-8 + 5 * Math.sin(t * 6)} 62 4 80`), 4); ink(x, P("M-6 40L0 30L6 40Z"), "#ff5a6a", 4); x.scale(q, 2 - q); ink(x, oval(0, 0, 30, 34), "#ff5a6a", 6); fill(x, oval(-11, -14, 6, 9, .5), "#ffd0d6"); const sc = t > 1.85 && t < 3.3; for (const m of [-10, 10]) { if (sc) { ink(x, oval(m, 0, 7), "#fff", 3.5); fill(x, oval(m, 1, 2.6), INK); } else fill(x, oval(m, 0, 3.5, 4.5), INK); } line(x, P(sc ? "M-6 14Q0 9 6 14" : "M-8 11Q0 19 8 11"), 4); }); }
      },
    },
    // Warden's Cage: nobody gets out. Nobody
    wardenscage: {
      len: 4.9, must: 3.5, a: .45, land: .8, out: 2.0, up: 2.95, land2: 3.3, out2: 3.6, c: () => on(116, 92), c2: () => on(54, 138),
      act(T, t, at) { for (const [v, c] of [[this.land, this.c()], [this.land2, this.c2()]]) if (at(v)) { T.jolt.v = 300; T.ear.v += 5; for (const m of [-1, 1]) T.bit("puff", [c[0] + m * 60, c[1] + 10], [m * 90, -30], .32, "#fff", 1.3); } if (at(4.62)) for (let i = 0; i < 5; i++) T.bit("puff", [this.c2()[0] + 26 * (i - 2), this.c2()[1] - 60], [30 * (i - 2), -50], .3, "#fff", 1.6); },
      cage(x, front) { // bars all around, a lid like a bell
        const e = (y, k) => { const d = new Path2D(); d.ellipse(0, y, 66, 20, 0, front ? 0 : Math.PI, front ? Math.PI : TAU); line(x, d, 19); line(x, d, 9, "#c8a24a"); }; e(0); for (let i = 0; i < 5; i++) { const a = Math.PI * (i + .5) / 5 + (front ? 0 : Math.PI), X = 66 * Math.cos(a), y = 20 * Math.sin(a); line(x, P(`M${X} ${y}V${y - 104}`), 14); line(x, P(`M${X} ${y}V${y - 104}`), 6, front ? "#c8d0dc" : "#8b95a3"); }
        if (front) { ink(x, P("M-72 -100C-66 -146 66 -146 72 -100C50 -76 -50 -76 -72 -100Z"), "#c8a24a", 6); line(x, P("M-48 -100Q0 -84 48 -100"), 4.5, "#8a6a24"); ink(x, oval(0, -142, 9), "#c8a24a", 5); pin(x, [4, 2], .82, 0, () => { const g = new Path2D(); g.arc(0, -12, 12, Math.PI, 0); line(x, g, 14); line(x, g, 6, "#aeb7c4"); ink(x, P("M-18 -12H18V20H-18Z"), "#e0b84a", 5.5); fill(x, oval(0, 0, 4.5), INK); fill(x, P("M-2 0H2L3.5 11H-3.5Z"), INK); }); } },
      cp(t) { const a = this.c(), b = this.c2(); if (t < this.land) return [a[0], a[1] - 380 * (1 - span(t, this.a, this.land) ** 2)]; const q = span(t, this.up, this.land2); return [mix(a[0], b[0], soft(q)), mix(a[1], b[1], soft(q)) - 150 * Math.sin(Math.PI * q ** 1.5)]; },
      mp(t) { const a = this.c(), b = this.c2(), e = on(196, 108), w = t > 1.55 && t < this.out ? 5 * Math.sin(t * 40) : 0; const q = soft(span(t, this.out, 2.6)), k = soft(span(t, this.out2, 4.1)); return [mix(mix(a[0], b[0], q), e[0], k) + w, mix(mix(a[1], b[1], q), e[1], k)]; },
      pose(T, t, S) { S.high = t > .06 && t < this.land || t > this.up && t < this.land2; S.big = t < .45 || t > this.up + .1 && t < this.land2 + .1 ? 1 : 0; S.joy = t > this.land + .15 && t < this.out - .1; S.glance = t > this.out && t < 4.6 ? 1 : 0; S.shy = t > this.out + .4 && t < this.up; S.bored = t > 3.9 && t < 4.6 ? .8 : 0; S.cross = t > this.up && t < 3.6; S.blink = 0; return { high: S.high, R: S.high ? null : REST, L: t > .34 && t < 4.7 ? T.at2(-122, 8) : null, mouse: (m) => t > .4 && t < 4.74 ? hide(m) : m }; },
      over(T, x, h, S, t) {
        if (t < .4 || t > 4.74) return; const m = this.mp(t), c = this.cp(t), on1 = t > this.a && t < 4.64, first = t > this.out + .3 && t < this.up || t > this.out2 + .25; if (first && t < this.up) T.mousePic(x, m, h); if (on1) pin(x, c, 1, .08, () => this.cage(x, false)); if (!first) T.mousePic(x, m, h); if (on1) pin(x, c, 1, .08, () => this.cage(x, true)); if (first && t > this.up) T.mousePic(x, m, h); if (t > 4.64) T.mousePic(x, m, h);
      },
    },

    // Dark Conversion: it converts the wrong thing
    darkconversion: {
      len: 5.0, must: 3.5, a: .45, swap: 1.2, back: 3.75,
      act(T, t, at) { for (const v of [this.swap, this.back]) if (at(v)) { T.jolt.v = 260; for (let i = 0; i < 10; i++) T.bit("puff", [180 + 32 * i, 170 + 40 * Math.sin(i * 2)], [60 * (i - 4.5), -50], .4, i % 2 ? "#6fe0a0" : "#8a6ac8", 2); for (let i = 0; i < 4; i++) T.bit("puff", [this.c()[0] + 20 * (i - 1.5), this.c()[1] - 24], [30 * (i - 1.5), -40], .34, "#8a6ac8", 1.2); } if (t > 1.9 && t < 3.6 && at(1.9 + Math.floor((t - 1.9) / .28) * .28)) T.jolt.v = 40; },
      c: () => on(108, 104),
      bat(x, t, mad) { const w = Math.sin(t * 9); for (const m of [-1, 1]) { x.save(); x.scale(m, 1); x.rotate(-.12 * w); ink(x, P("M20 -40C44 -76 84 -84 112 -70C104 -58 104 -46 108 -34C94 -40 84 -36 78 -24C68 -32 56 -30 48 -18C40 -26 30 -26 20 -18Z"), "#5a4688", 5); x.restore(); } for (const m of [-1, 1]) ink(x, P(`M${m * 10} -70L${m * 32} -98L${m * 36} -58Z`), "#7a62b0", 5); ink(x, P("M-38 -36C-40 -68 -20 -78 0 -78C20 -78 40 -68 38 -36C38 -10 22 4 0 4C-22 4 -38 -10 -38 -36Z"), "#7a62b0", 5.5); fill(x, P("M-24 -20C-24 -36 24 -36 24 -20C22 -4 12 0 0 0C-12 0 -22 -4 -24 -20Z"), "#b8a0e0"); for (const m of [-15, 13]) { ink(x, oval(m, -46, 11, 12), "#fff", 4.5); fill(x, oval(m + (mad ? -3 : 0), -44, 5), INK); } ink(x, P("M-14 -26C-8 -29 8 -29 14 -26C12 -14 6 -12 0 -12C-6 -12 -12 -14 -14 -26Z"), "#3a1630", 4); fill(x, P("M-10 -27L-7 -18L-3 -27ZM10 -27L7 -18L3 -27Z"), "#fff"); },
      pose(T, t, S) { S.high = t > .06 && t < this.swap; S.big = t < .5 ? 1 : 0; S.glance = t > .5 && t < this.swap ? 1 : 0; S.joy = t > this.back + .3 && t < 4.7; S.shy = false; S.blink = 0; const m = t > this.swap && t < this.back; return { high: S.high, R: S.high ? null : REST, L: t > .34 && t < 4.6 ? T.at2(-122, 8) : null, mouse: (q) => t > .4 && t < 4.64 ? hide(q) : q }; },
      draw(T, x, h, S, t) { if (t < this.swap || t > this.back) return false; const b = 5 * Math.sin(t * 6); above(x, () => pin(x, [330, 286 + b * .4], 2.35, .04 * Math.sin(t * 3), () => this.bat(x, t))); T.desk(x, h); for (const [c, p, d] of [[[250, 258], on(132, 66), -1], [[416, 286], on(402, 52), 1]]) { const y = 12 * Math.max(0, Math.sin(t * 11 + d)); const l = limb(c, [p[0], p[1] - y], 8 * d, 42, 34); ink(x, l.all, "#7a62b0"); line(x, P(`M${p[0] - 7} ${p[1] - y + 4}v10M${p[0] + 7} ${p[1] - y + 4}v10`), 4); } const c = this.c(), hop = t > 1.8 ? 10 * Math.abs(Math.sin(t * 11)) : 0; T.free(x, h, { ...S, high: false, highL: false, shy: t < 1.8, big: t > 1.8 ? 1 : 0, joy: false }, [c[0] + 6, c[1] - hop], .06 * Math.sin(t * 11), .4, .4, [[[-104, -30], t > 1.8 ? [-190, -110 + 40 * Math.sin(t * 22)] : [-140, 20], 10], [[104, -30], t > 1.8 ? [190, -110 - 40 * Math.sin(t * 22)] : [140, 20], -10]]); return true; },
      over(T, x, h, S, t) { if (t > this.a && t < this.swap || t > this.back && t < 4.64) { const c = this.c(), z = soft(span(t, this.a, this.a + .2)) * (1 - soft(span(t, 4.5, 4.64))); pin(x, c, z * .82, 0, () => this.bat(x, t, t > this.back)); } },
    },
    // Tormented Souls: seven of them, he thinks
    tormentedsouls: {
      len: 5.2, must: 3.7, a: .45, stop: 2.75, run: 3.75, sp: 190,
      act(T, t, at) { if (at(this.stop + .25)) { T.ear.v += 7; } if (at(this.run)) { T.jolt.v = 60; T.dip.v -= 140; } if (t > this.run && t < 4.6 && at(this.run + Math.floor((t - this.run) / .08) * .08)) T.bit("puff", [this.sx(t) + 30, 350], [60, -20], .26, "#fff", .7); if (t > 1.5 && t < this.stop && at(1.5 + Math.floor((t - 1.5) / .2) * .2)) T.jolt.v = 30; },
      sx(t) { return t < this.stop ? mix(700, 150, span(t, 1.4, this.stop)) : t < this.run ? 150 : 150 - 640 * (t - this.run) ** 1.4; },
      ghost(x, t, i) { const w = (k) => 4 * Math.sin(t * 8 + k + i); ink(x, P(`M-28 26C-34 -10 -30 -52 0 -52C30 -52 34 -10 28 26C${22 + w(0)} 40 14 ${36 + w(1)} 9 26C4 ${44 + w(2)} -6 ${42 + w(3)} -9 26C-14 ${38 + w(4)} -24 ${38 + w(5)} -28 26Z`), "rgba(150,232,240,.82)", 5.5); for (const m of [-11, 9]) fill(x, oval(m, -20, 5, 8), "#17404c"); fill(x, oval(-1, 0, 6, 8 + 2 * Math.sin(t * 5 + i)), "#17404c"); },
      pose(T, t, S) { const l = t > this.stop + .2 && t < this.run; S.high = t > .06 && t < 1.4; S.big = t < .5 ? 1 : 0; S.glance = t > 1.8 && t < this.stop + .2 ? 1 : l ? 1 : 0; S.shy = l && t > this.stop + .5; S.blink = t > this.stop + .24 && t < this.stop + .36 || t > this.stop + .44 && t < this.stop + .54 ? 1 : 0; S.joy = t > this.run + .3 && t < 4.9; return { high: S.high, R: S.high ? null : REST }; },
      over(T, x, h, S, t) { if (t > this.a && t < 4.7) edged(T, x, (x) => this.all(x, t)); },
      all(x, t) {
        for (let i = 0; i < 4; i++) { const q = (t - this.a - i * .42) / 2.4; if (q <= 0 || q >= 1) continue; const X = mix(700, -90, q), Y = 230 + (X - 300) * .16 - 60 + 14 * Math.sin(t * 4 + i * 2); pin(x, [X, Y], 1.05, -.12 + .08 * Math.sin(t * 3 + i), () => this.ghost(x, t, i)); }
        if (t > 1.4) { const X = this.sx(t); if (X < -80) return; const mv = t < this.stop || t > this.run, st = t * (t > this.run ? 34 : 16), b = mv ? 5 * Math.abs(Math.sin(st)) : 0, Y = 372 + (X - 150) * .17, nerv = t > this.stop + .5 && t < this.run ? 1.6 * Math.sin(t * 50) : 0; pin(x, [X + nerv, Y - b], 1.1, mv ? -.06 : 0, () => { for (const m of [-1, 1]) { const f = mv ? 9 * Math.sin(st + (m > 0 ? 0 : Math.PI)) : 0, u = mv ? Math.max(0, 6 * Math.cos(st + (m > 0 ? 0 : Math.PI))) : 0; line(x, P(`M${m * 12} -20L${m * 12 + f} ${-6 - u}`), 14); line(x, P(`M${m * 12} -20L${m * 12 + f} ${-6 - u}`), 6, "#f0bf96"); ink(x, P(`M${m * 12 + f - 17} ${3 - u}C${m * 12 + f - 18} ${-10 - u} ${m * 12 + f - 4} ${-12 - u} ${m * 12 + f + 9} ${-10 - u}V${3 - u}Z`), "#d8432e", 4.5); } const w = mv ? 5 * Math.sin(st) : 0; ink(x, P(`M-36 -16C-38 -56 -32 -100 0 -100C32 -100 38 -56 36 -16L${24 + w} -24L${12 + w} -14L0 -24L${-12 + w} -14L${-24 + w} -24Z`), "#fff", 6); line(x, P("M-20 -40C-16 -32 -18 -26 -20 -24M18 -46C22 -38 20 -30 20 -26"), 4, "#c5cbd6"); const lk = t > this.stop && t < this.run ? 4 : -2; for (const m of [-13, 9]) { ink(x, oval(m, -68, 9, 11), INK, 2); fill(x, oval(m + lk, -68, 4, 5), "#fff"); } }); }
      },
    },
    // Avalanche: she found the middle of it
    avalanche: {
      len: 5.0, must: 3.5, a: .5, hit: 1.25, sm: 1.6, off: 3.6,
      act(T, t, at) { if (t > this.a && t < 1.9) { T.jolt.x = 1.3 * Math.sin(t * 60); if (at(this.a + Math.floor((t - this.a) / .06) * .06)) T.bit("puff", [this.x(t) + 70, 300], [90, -110 - 60 * Math.sin(t * 30)], .4, "#fff", 1.3); } if (at(this.off)) { T.jolt.v = 260; T.dip.v -= 300; T.ear.v += 12; for (let i = 0; i < 14; i++) T.bit("puff", T.at2(-130 + 20 * i, -60 - 60 * (i % 3)), [70 * (i - 6.5), -150 - 40 * (i % 3)], .55, "#fff", 1.7); } },
      x(t) { return mix(780, -190, span(t, this.a, 1.95)); },
      pose(T, t, S) { S.high = t > .06 && t < .8; S.big = t < .8 ? 1 : 0; S.glance = t > .7 && t < this.hit ? -1 : 0; S.shy = t > .8 && t < this.hit; S.joy = t > this.off + .1; S.blink = 0; return { high: S.high, R: S.high ? null : REST }; },
      over(T, x, h, S, t, R, at) {
        if (t > this.hit && t < this.off) { const b = 2 * Math.sin(t * 2.6), sh = t > this.off - .3 ? 3 * Math.sin(t * 90) : 0; above(x, () => { x.save(); x.translate(sh, b); ink(x, P("M150 330C132 210 180 74 312 62C444 52 500 190 512 330Z"), "#f4f9ff", 7); fill(x, P("M420 100C476 150 494 240 498 330H440C450 240 446 160 420 100Z"), "#cfe0f2"); x.restore(); }); T.desk(x, h); T.mousePic(x, on(PAD[0] + 90, PAD[1] + 60), h);
          x.save(); x.translate(sh, b); const e = (a, c, bl) => bl ? line(x, P(`M${a - 12} ${c}H${a + 12}`), 7) : ink(x, oval(a, c, 11, 13), "#2a2f3a", 3); const bl = t > 2.3 && t < 2.42 || t > 3.0 && t < 3.12; e(252, 172, bl); e(340, 182, bl); if (!bl) for (const [a, c] of [[248, 167], [336, 177]]) fill(x, oval(a, c, 3.5), "#fff"); for (const [a, c] of [[-1, 0], [1, 0]]) { const g = new Path2D(); g.roundRect(a < 0 ? 224 : 310, a < 0 ? 146 : 154, 58, 50, 14); line(x, g, 5.5); } line(x, P("M282 170L310 176"), 5.5); pin(x, [294, 200], 1, .1, () => { ink(x, P("M8 -9C-20 -8 -46 0 -62 8C-44 12 -16 14 8 9Z"), "#ff8a3a", 5.5); line(x, P("M-22 -3l4 8M-36 1l3 7"), 3.5, "#c8601a"); }); for (const [a, c] of [[246, 226], [264, 236], [284, 242], [306, 242], [326, 236]]) fill(x, oval(a, c, 5), INK);
          const hz = soft(span(t, this.sm, this.sm + .16)); if (hz) pin(x, [318, 66 - 160 * (1 - hz)], 1, .1, () => { ink(x, P("M-56 0H56V12H-56Z"), "#2a2f3a", 5); ink(x, P("M-36 2L-32 -52H32L36 2Z"), "#2a2f3a", 5.5); fill(x, P("M-34 -14H34L35 -2H-35Z"), "#e24a5a"); }); x.restore();
          for (const [c, p, d] of [[[196, 270], on(124, 66), -1], [[478, 300], on(420, 52), 1]]) { const m = path([c, [mix(c[0], p[0], .5), mix(c[1], p[1], .5) - 12], [p[0], p[1] - 6 * Math.max(0, Math.sin(t * 9 + d))]]); line(x, m, 17); line(x, m, 8, "#8a5a34"); const q = [p[0], p[1] - 6 * Math.max(0, Math.sin(t * 9 + d))]; const f = P(`M${q[0]} ${q[1]}l-13 13M${q[0]} ${q[1]}l1 17M${q[0]} ${q[1]}l14 11`); line(x, f, 12); line(x, f, 5, "#8a5a34"); } }
        if (t > this.a && t < 1.97) { const X = this.x(t), r = -t * 5; edged(T, x, (x) => pin(x, [X, 250 + (X - 330) * .14], 1, 0, () => { ink(x, oval(0, 0, 168, 158), "#f4f9ff", 8); x.save(); x.rotate(r); for (const [a, b, q] of [[-80, -60, 24], [60, -90, 18], [90, 40, 28], [-40, 80, 22], [0, -10, 16]]) { const e = new Path2D(); e.arc(a, b, q, .4, 2.6); line(x, e, 6, "#c3d6ea"); } x.restore(); })); }
      },
    },
    // Durance of Hate: the more you pull
    duranceofhate: {
      len: 5.0, must: 3.5, a: .5, inn: 1.2, pulls: [1.75, 2.35, 2.95, 3.25, 3.5], pop: 4.05,
      act(T, t, at) { for (const v of this.pulls) if (at(v)) { T.jolt.v = 130; T.dip.v += 150; T.ear.v += 6; } if (at(this.pop)) { T.jolt.v = 220; T.dip.v -= 260; const c = this.c(T); T.bit("ting", c, [0, 0], .24, "#fff", 1.4); } },
      c(T) { return T.at2(-40, 50); },
      k(t) { const v = this.pulls.findLast((q) => t > q); return v && t < v + .5 ? soft(span(t, v, v + .08)) * (1 - soft(span(t, v + .2, v + .4))) : 0; },
      pose(T, t, S) { const st = t > this.inn && t < this.pop; S.high = t > .06 && t < .5; S.big = t < .5 || st && this.k(t) > .4 ? 1 : 0; S.glance = t > .55 && t < 1 ? 1 : 0; S.shy = st && t > 1.5; S.cross = st && t > 2.8; S.joy = t > this.pop + .1 && t < 4.8; S.blink = 0; const c = this.c(T), w = 100 + 24 * this.k(t), q = soft(span(t, .8, this.inn)), a = [c[0] - w - 28, c[1] - 14], b = [c[0] + w + 26, c[1] + 26], l0 = T.at2(-122, 8); return { high: S.high, R: S.high ? null : t < this.pop ? [mix(REST[0], b[0], q), mix(REST[1], b[1], q)] : REST, L: t > .4 && t < 4.4 ? t < this.pop ? [mix(l0[0], a[0], q), mix(l0[1], a[1], q)] : l0 : null, mouse: (m) => t > .46 && t < 4.44 ? hide(m) : m }; },
      over(T, x, h, S, t) {
        if (t < .55 || t > 4.9) return; const c = this.c(T), g = Math.max(0, t - this.pop), k = this.k(t), w = 84 + 24 * k, r = 17 - 6 * k, z = soft(span(t, .55, .7)), held = t > this.inn - .1 && !g; if (held) for (const m of [-1, 1]) { const o = [c[0] + m * (w + 32), c[1] + m * (w + 32) * .18], e = [c[0] + m * (w - 12), c[1] + m * (w - 12) * .18]; line(x, path([o, e]), 27); line(x, path([o, e]), 17, h.skin); } if (g < .9) pin(x, [c[0] - 40 * g, c[1] - 420 * g + 1100 * g * g], z, .18 + g * 9, () => { const b = P(`M${-w} ${-r - 3}Q0 ${-r + 5 + 4 * k} ${w} ${-r - 3}Q${w + 7} 0 ${w} ${r + 3}Q0 ${r - 5 - 4 * k} ${-w} ${r + 3}Q${-w - 7} 0 ${-w} ${-r - 3}Z`); ink(x, b, "#e2c078", 6); x.save(); x.clip(b); for (let i = -9; i < 10; i++) { const s = (w / 84) * 19; line(x, P(`M${i * s - 24} -30L${i * s + 24} 30`), 6, "#c8432e"); line(x, P(`M${i * s + 24} -30L${i * s - 24} 30`), 6, "#4f8a4a"); } x.restore(); line(x, b, 5.5); for (const m of [-1, 1]) line(x, P(`M${m * (w - 9)} ${-r - 1}V${r + 1}`), 4.5); });
      },
    },
    // Haymaker: it has been hit by better
    haymaker: {
      len: 4.9, must: 3.5, a: .45, wind: .95, hit: 1.3, back: 1.95, hit2: 2.9, back2: 3.35, c: () => on(100, 118),
      act(T, t, at) { if (at(this.a + .2)) T.jolt.v = 80; for (const v of [this.hit, this.hit2]) if (at(v)) { T.jolt.v = 300; T.bit("bigstar", [this.c()[0] + 16, this.c()[1] - 96], [0, 0], .24, "#ffe27a", 2.4); } if (at(this.back)) { T.jolt.v = 260; T.ear.v += 12; T.dip.v += 260; T.bit("bigstar", T.at2(-60, -86), [0, 0], .28, "#ffe27a", 2.2); } if (at(this.back2)) { T.jolt.v = 60; } if (at(4.4)) T.dip.v += 80; },
      ang(t) { if (t < this.hit) return .04 * Math.sin(t * 5); if (t < this.back) { const q = (t - this.hit) / (this.back - this.hit); return q < .5 ? -1.45 * Math.sin(Math.PI * q) : mix(-1.45, .72, soft((q - .5) * 2)); } if (t < this.hit2) { const q = t - this.back; return .72 * Math.exp(-q * 3) * Math.cos(q * 11); } const q = t - this.hit2; return -1.4 * Math.exp(-q * 1.7) * Math.sin(q * 6.4 + .001); },
      pose(T, t, S) { const wd = t > this.wind - .3 && t < this.hit || t > this.hit2 - .5 && t < this.hit2; const dk = t > this.back2 - .15 && t < this.back2 + .35; T.sc.crouch = dk ? 60 * soft(span(t, this.back2 - .15, this.back2)) * (1 - soft(span(t, this.back2 + .15, this.back2 + .35))) : 0; S.high = t > .06 && t < .5 || wd; S.big = t < .5 || wd ? 1 : 0; S.dizzy = t > this.back && t < 2.4; S.cross = t > 2.4 && t < this.hit2; S.joy = t > this.back2 + .4 && t < 4.7; S.shy = dk; S.blink = 0; const p = (v) => t > v && t < v + .3, c = this.c(); return { high: S.high, top: [186, -100], R: S.high ? null : p(this.hit) || p(this.hit2) ? [c[0] + 62, c[1] - 96] : REST, L: t > .34 && t < 4.6 ? T.at2(-124, 8) : null, mouse: (m) => t > .4 && t < 4.66 ? hide(m) : m }; },
      over(T, x, h, S, t) {
        const z = soft(span(t, this.a, this.a + .18)) * (1 - soft(span(t, 4.52, 4.66))); if (!z) return; const c = this.c(), a = this.ang(t); pin(x, c, z * 1.08, 0, () => { fill(x, oval(0, 4, 44, 12), "rgba(20,20,30,.3)"); x.rotate(a); ink(x, P("M-38 -18C-40 -60 -36 -132 0 -134C36 -132 40 -60 38 -18C38 10 -38 10 -38 -18Z"), "#e24a5a", 6.5); x.save(); x.clip(P("M-38 -18C-40 -60 -36 -132 0 -134C36 -132 40 -60 38 -18C38 10 -38 10 -38 -18Z")); fill(x, P("M-60 -24H60V20H-60Z"), "#ffd23a"); line(x, P("M-60 -24H60"), 5); x.restore(); ink(x, oval(0, -92, 27, 25), "#fff", 5); const ow = t > this.hit && t < this.hit + .5 || t > this.hit2 && t < this.hit2 + .5; for (const m of [-10, 10]) if (ow) line(x, P(`M${m - 5} -101l10 9m0 -9l-10 9`), 4); else fill(x, oval(m, -97, 4, 5), INK); ink(x, oval(0, -88, 7), "#e24a5a", 4); line(x, P(ow ? "M-9 -76Q0 -82 9 -76" : "M-12 -80Q0 -68 12 -80"), 4.5); ink(x, P("M-16 -52L-4 -44L-16 -36ZM16 -52L4 -44L16 -36Z"), "#4fb8ff", 4); fill(x, oval(0, -44, 5), INK); });
      },
    },
    // Octo-Grab: it only wanted a hug
    octograb: {
      len: 5.0, must: 3.5, a: .5, land: 1.15, off: 3.85,
      act(T, t, at) { if (at(this.land)) { T.jolt.v = 260; T.dip.v += 560; T.ear.v += 12; for (let i = 0; i < 6; i++) T.bit("drop", T.at2(-90 + 24 * i, -150), [50 * (i - 2.5), -150], .45, "#8fd6ff", .9); } if (t > 2.0 && t < this.off && at(2.0 + Math.floor((t - 2.0) / .62) * .62)) { T.dip.v += 90; T.bit("puff", T.at2(-30, -200), [0, -50], .01, "#fff", .1); } if (at(this.off)) { T.dip.v -= 360; T.jolt.v = 90; } },
      pose(T, t, S) { const o = t > this.land && t < this.off; S.high = t > .06 && t < 1.0 || o && t > 1.4 && t < 2.3; S.big = t < .6 || o && t < 1.6 ? 1 : 0; S.shy = t > .8 && t < this.land; S.joy = t > this.off + .15 && t < 4.7; S.blink = 0; return { high: S.high, top: o ? [150 + 8 * Math.sin(t * 20), -138] : [184, -92], R: S.high ? null : REST }; },
      over(T, x, h, S, t, R, at) {
        if (t < .65 || t > this.off + .7) return; const k = span(t, .65, this.land), g = Math.max(0, t - this.off), e = at(-36, -178), sq = t > this.land ? Math.exp(-(t - this.land) * 8) * Math.cos((t - this.land) * 30) : 0, p = [e[0] - 330 * g * 1.3, e[1] - 260 * (1 - k * k) - 420 * g + 900 * g * g], on2 = t > this.land && !g, hug = on2 ? 1 + .06 * Math.sin(t * 10) : 0;
        pin(x, p, 1.2, g ? -g * 4 : .06 * Math.sin(t * 3), () => { const c = "#f08a5a"; const arms = [[-44, 6, -74, 40, -58, 92], [44, 6, 82, 30, 84, 84], [-30, 14, -46, 50, -24, 78], [34, 12, 56, 42, 44, 74], [-10, 18, -8, 44, 10, 62], [14, 18, 24, 40, 20, 58]]; for (const [i, [a, b, cx, cy, ex, ey]] of arms.entries()) { const q = on2 ? 1 : .55, w = on2 ? 3 * Math.sin(t * 7 + i) : 12 * Math.sin(t * 16 + i), d = P(`M${a} ${b}Q${cx * (on2 ? 1 : 1.15)} ${cy * q} ${ex + w} ${ey * q}`); line(x, d, 25); line(x, d, 14, c); } x.save(); x.scale(1 + .16 * sq, 1 - .2 * sq); ink(x, P("M-54 14C-70 -20 -52 -72 0 -72C52 -72 70 -20 54 14C40 26 -40 26 -54 14Z"), c, 6); fill(x, oval(-24, -48, 11, 7, -.5), "#ffc09a"); for (const [a, b, r] of [[26, -54, 6], [40, -40, 4.5]]) fill(x, oval(a, b, r), "#d86a3a"); for (const m of [-20, 18]) { if (on2 && t > this.land + .3) line(x, P(`M${m - 10} -14Q${m} -26 ${m + 10} -14`), 5.5); else { ink(x, oval(m, -16, 11), "#fff", 4.5); fill(x, oval(m, -14, 5), INK); } } line(x, P("M-7 -2Q-1 5 5 -2"), 4.5); for (const m of [-36, 34]) fill(x, oval(m, -6, 7, 5), "#ff6a7a"); x.restore(); for (const [a, b, cx, cy, ex, ey] of arms.slice(0, 4)) if (on2) fill(x, oval(mix(cx, ex, .6), mix(cy, ey, .5), 3.5), "#ffd8c0"); });
        if (t > 1.7 && t < this.off) for (const [i, v] of [0, .5].entries()) { const q = (t * .8 + v) % 1; pin(x, [e[0] + 92 + 14 * i, e[1] - 20 - 50 * q], (1 - q) * .8 + .1, 0, () => ink(x, P("M0 16C-26 -2 -14 -22 0 -10C14 -22 26 -2 0 16Z"), "#ff7a9a", 5)); }
      },
    },
    // Ravenous Spirit: it is half past two at night
    ravenousspirit: {
      len: 5.2, must: 3.7, a: .45, open: 1.35, eat: [1.7, 2.15, 2.6], stop: 3.1, close: 3.6, c: () => on(98, 118),
      act(T, t, at) { if (at(this.a + .2)) T.jolt.v = 130; if (at(this.open)) T.jolt.v = 30; for (const v of this.eat) if (at(v + .24)) { for (let i = 0; i < 4; i++) T.bit("shard", this.g(t), [60 * (i - 1.5), -110], .35, ["#ffd23a", "#ff8a5a", "#9ae07a"][i % 3], .5); } if (at(this.stop)) T.ear.v += 6; if (at(this.close)) { T.jolt.v = 110; } },
      g(t) { const c = this.c(), k = soft(span(t, .9, 1.3)), o = soft(span(t, this.close + .1, 4.4)); return [mix(mix(-70, c[0] + 104, k), 330, o), mix(mix(120, c[1] - 78, k), -90, o) + 5 * Math.sin(t * 4)]; },
      pose(T, t, S) { const l = t > this.stop && t < this.close + .3; S.high = t > .06 && t < .9; S.big = t < .5 ? 1 : 0; S.glance = t > 1.0 && t < this.stop ? 1 : l ? 1 : 0; S.cross = l; S.bored = l ? .6 : 0; S.joy = false; S.blink = 0; return { high: S.high, R: S.high ? null : REST, L: t > .34 && t < 4.7 ? T.at2(-122, 8) : null, mouse: (m) => t > .4 && t < 4.76 ? hide(m) : m }; },
      food(x, i) { if (i === 0) { ink(x, P("M-22 10L20 -16L24 12Z"), "#ffd23a", 4.5); fill(x, oval(8, 2, 4), "#d8a01a"); fill(x, oval(-4, 6, 2.5), "#d8a01a"); } else if (i === 1) { line(x, P("M6 4L24 18"), 11); line(x, P("M6 4L24 18"), 5, "#fff6e0"); ink(x, oval(-6, -4, 18, 14, .6), "#c8743a", 5); } else { ink(x, P("M-22 12V-4H22V12Z"), "#ffb0c8", 4.5); ink(x, P("M-24 -4C-22 -14 22 -14 24 -4C16 2 10 -4 4 0C-4 4 -14 -2 -24 -4Z"), "#fff", 4.5); fill(x, oval(2, -14, 5), "#e24a5a"); } },
      over(T, x, h, S, t) {
        const c = this.c(), z = soft(span(t, this.a, this.a + .2)) * (1 - soft(span(t, 4.6, 4.76))); if (!z) return; const o = soft(span(t, this.open, this.open + .2)) * (1 - soft(span(t, this.close - .06, this.close))); pin(x, c, z * 1.05, 0, () => {
          if (o > .3) { x.save(); x.globalAlpha = .35 * o; fill(x, P("M-20 -112L130 -150L150 6L-20 0Z"), "#fff3b0"); x.restore(); } ink(x, P("M-50 -132C-50 -140 -46 -144 -38 -144H24C32 -144 36 -140 36 -132V6H-50Z"), "#dff0f4", 6.5); if (o > .15) { ink(x, P("M-38 -92H24V-4H-38Z"), "#fff6cf", 5); line(x, P("M-38 -48H24"), 4.5); const left = this.eat.filter((v) => t < v).length; [[-22, -60, 0], [8, -58, 1], [-6, -16, 2]].forEach(([a, b, i]) => { if (t < this.eat[i]) pin(x, [a, b], .78, 0, () => this.food(x, i)); }); } line(x, P("M-50 -100H36"), 5); line(x, P("M22 -128V-112"), 6); const w = 86 * (1 - o) + 4, dx = 36 - w * 0; if (o < .5) { ink(x, P(`M36 -98H${36 - 86 * (1 - o * 2)}V4H36Z`), "#dff0f4", 6); line(x, P(`M${36 - 86 * (1 - o * 2) + 16} -84V-54`), 7); } else ink(x, P(`M36 -98L${36 + 56 * (o * 2 - 1)} -88V14L36 4Z`), "#c3dde4", 6); });
        const g = this.g(t); if (t > .9 && t < 4.45) { const v = this.eat.findLast((q) => t > q), ch = v && t < v + .42 ? 1 : 0, busted = t > this.stop && t < this.close; pin(x, g, 1.15, busted ? 0 : -.1, () => { const w = (k) => 5 * Math.sin(t * 8 + k); ink(x, P(`M-40 -10C-44 -52 -18 -66 4 -66C32 -66 46 -44 42 -6C44 22 58 32 ${72 + w(0)} ${30 + w(1)}C56 48 30 50 8 42C-20 40 -38 22 -40 -10Z`), "rgba(196,120,255,.9)", 6); for (const m of [-16, 14]) { if (busted) { ink(x, oval(m, -26, 12), "#fff", 4.5); fill(x, oval(m + 5, -26, 4.5), INK); } else fill(x, P(`M${m - 9} -32L${m + 9} -28L${m + 6} -18L${m - 7} -20Z`), "#fff6b0"); } const m2 = ch ? Math.abs(Math.sin(t * 22)) : 0; if (busted) { ink(x, oval(2, 2, 22, 13), "#c478ff", 5); line(x, P("M-12 4Q2 10 16 4"), 4.5); for (const q of [-28, 32]) fill(x, oval(q, 0, 8, 6), "#e8b0ff"); } else ink(x, P(`M-24 -6C-10 -12 16 -12 28 -6C26 ${10 + 8 * (1 - m2)} 12 ${14 + 10 * (1 - m2)} 2 ${14 + 10 * (1 - m2)}C-10 ${14 + 10 * (1 - m2)} -22 ${10 + 8 * (1 - m2)} -24 -6Z`), "#3a1650", 5); });
          this.eat.forEach((v, i) => { const q = span(t, v, v + .24), s = [[-22, -60], [8, -58], [-6, -16]][i]; if (q > 0 && q < 1) pin(x, [mix(c[0] + s[0], g[0], q), mix(c[1] + s[1], g[1] + 4, q) - 22 * Math.sin(Math.PI * q)], 1 - .4 * q, q * 2, () => this.food(x, i)); }); }
      },
    },
    // Valkyrie: one coin, one ride
    valkyrie: {
      len: 4.8, must: 3.4, a: .45, coin: 1.05, go: 1.4, stop: 3.5,
      act(T, t, at) { if (at(this.a + .2)) T.jolt.v = 160; if (at(this.coin + .26)) { T.jolt.v = 50; T.bit("ting", on(52, 116), [0, 0], .2, "#ffe27a", .9); } if (at(this.go)) T.dip.v -= 160; if (t > this.go && t < this.stop && at(this.go + Math.floor((t - this.go) / .3) * .3)) { T.bit("note", [70 + 40 * Math.sin(t * 5), 190], [-30, -120], .8, ["#ffd24a", "#ff8a9a", "#8fd0ff"][Math.floor(t * 3.3) % 3], .9); T.ear.v += 5; } if (at(this.stop)) { T.jolt.v = 120; T.dip.v += 200; } },
      y(t) { return t > this.go && t < this.stop ? 15 * Math.sin((t - this.go) * 8.4) : 0; },
      pose(T, t, S) { const r = t > this.go && t < this.stop, k = this.y(t); T.sc.crouch = r ? k * .55 : 0; T.sc.lean = r ? .07 * Math.sin((t - this.go) * 8.4 + 1.2) : 0; S.high = t > .06 && t < .4 || r && t > 1.8; S.big = t < .4 || r ? 1 : 0; S.joy = r; S.shy = t > this.stop + .25 && t < 4.6; S.glance = t > .5 && t < this.go ? 1 : 0; S.blink = 0; return { high: S.high, top: [184, -98 + k], R: S.high ? null : REST, L: t > .3 && t < 4.6 ? (r || t > this.stop ? T.at2(-150, -6) : T.at2(-122, 8)) : null, mouse: (m) => t > .36 && t < 4.64 ? hide(m) : m }; },
      over(T, x, h, S, t, R, at) {
        if (t < this.a || t > 4.66) return; const z = soft(span(t, this.a, this.a + .2)) * (1 - soft(span(t, 4.52, 4.66))), b = on(104, 112), r = t > this.go && t < this.stop, y = this.y(t), q = r ? .1 * Math.sin((t - this.go) * 8.4 + 1.2) : 0;
        pin(x, b, z * 1.02, 0, () => { ink(x, P("M-62 -6H62L72 22H-72Z"), "#e24a5a", 6); line(x, P("M-60 10H60"), 5, "#ffd24a"); line(x, P(`M0 -8V${-40 + y}`), 21); line(x, P(`M0 -8V${-40 + y}`), 10, "#c8ced8"); ink(x, P("M-104 -34H-66V22H-104Z"), "#ffd24a", 5.5); line(x, P("M-85 -24V-10"), 6); fill(x, P("M-98 2H-72V12H-98Z"), r ? "#7dff9a" : INK);
          x.save(); x.translate(4, -62 + y); x.rotate(q); const w = r ? .35 * Math.sin(t * 17) : 0; turn(x, 30, -10, -.2 + w, () => ink(x, P("M0 6C4 -30 30 -58 66 -62C62 -48 70 -44 78 -40C70 -32 72 -26 74 -18C62 -14 60 -8 58 0C40 8 16 14 0 6Z"), "#fff", 5.5)); ink(x, P("M50 6C74 -4 84 18 72 40C66 26 58 24 48 22Z"), "#ffd24a", 5); for (const [a, e] of [[-24, -10], [26, 12]]) line(x, P(`M${a} 24L${a + e} 46`), 21); for (const [a, e] of [[-24, -10], [26, 12]]) line(x, P(`M${a} 24L${a + e} 46`), 11, "#dcecff"); ink(x, P("M-44 8C-46 -14 -20 -20 10 -18C44 -18 58 -6 54 14C50 34 20 34 -2 32C-26 34 -42 28 -44 8Z"), "#dcecff", 6);
          ink(x, P("M-40 14C-46 -14 -44 -40 -56 -52C-72 -48 -92 -40 -96 -52C-98 -66 -76 -74 -66 -86L-60 -100L-50 -86C-24 -84 -12 -50 -8 -14Z"), "#dcecff", 6); ink(x, P("M-50 -88C-24 -92 -4 -64 -2 -20C-12 -14 -14 -24 -14 -30C-22 -34 -24 -44 -24 -52C-34 -58 -34 -66 -36 -72C-46 -76 -50 -80 -50 -88Z"), "#ffd24a", 5); fill(x, oval(-62, -66, 4.5), INK); fill(x, oval(-88, -54, 2.4), INK); ink(x, P("M-18 -20C-6 -26 20 -26 32 -18L28 6H-14Z"), "#e24a5a", 5); x.restore(); });
        const k = span(t, .78, this.coin), g = span(t, this.coin, this.coin + .26); if (k && g < 1) { const s = at(-110, -10), e = [b[0] - 86, b[1] - 60], p = [mix(s[0], e[0], soft(k)), mix(s[1], e[1], soft(k)) - 30 * Math.sin(Math.PI * k) + 36 * g]; x.save(); x.beginPath(); x.rect(0, 0, W, b[1] - 18); x.clip(); pin(x, p, 1, 0, () => { x.scale(Math.max(.2, Math.abs(Math.cos(t * 12 * (1 - k)))), 1); ink(x, oval(0, 0, 15), "#ffd24a", 5); line(x, P("M0 -6V6"), 4, "#a8741a"); }); x.restore(); }
        if (t > this.stop + .3 && t < 4.5) { const u = 6 * Math.abs(Math.sin(t * 8)), p = [b[0] - 86, b[1] - 60 - u]; pin(x, p, 1, 0, () => { line(x, P("M0 -22V6M-10 -4L0 7L10 -4"), 15); line(x, P("M0 -22V6M-10 -4L0 7L10 -4"), 6, "#ffd24a"); }); }
      },
    },
    // Upheaval: he has seen this done
    upheaval: {
      len: 4.9, must: 3.5, a: .45, set: 1.3, pull: 1.95, tip: 3.3, crash: 3.72,
      act(T, t, at) { for (const v of [.75, .9, 1.05, 1.2]) if (at(v)) T.jolt.v = 60; if (at(this.pull)) { T.lean.v -= 9; T.dip.v += 200; } if (t > this.pull && t < this.pull + .5) T.jolt.x = .8 * Math.sin(t * 90); if (at(2.4)) T.dip.v -= 260; if (at(this.crash)) { T.jolt.v = 200; T.ear.v += 9; for (let i = 0; i < 8; i++) T.bit("shard", on(40, 150), [80 * (i - 3.5), -170 - 40 * (i % 3)], .55, i % 2 ? "#fff" : "#bfe0ff", .8); } },
      pose(T, t, S) { const g = t > 1.35 && t < 2.35, pr = t > 2.35 && t < this.tip; S.high = t > .06 && t < .42 || g && t > this.pull || pr; S.big = t < .42 || pr ? 1 : 0; S.glance = t > .5 && t < this.pull || t > this.tip && t < this.crash ? 1 : 0; S.joy = pr; S.shy = t > this.tip + .1 && t < 4.7; S.cross = g; S.blink = t > this.crash && t < this.crash + .25 ? 1 : 0; return { high: S.high, top: [186, pr ? -98 - 6 * Math.abs(Math.sin(t * 9)) : -74], R: S.high ? null : t > 1.35 && t < this.pull ? on(262, 90) : REST, L: t > .3 && t < 4.66 ? T.at2(-124, 6) : null, mouse: (m) => t > .36 && t < 4.7 ? hide(m) : m }; },
      item(x, i, t) { if (i === 0) { ink(x, P("M-18 -54C-22 -26 -12 -20 -4 -18V-4H-16V2H16V-4H4V-18C12 -20 22 -26 18 -54Z"), "#e6f4ff", 5); fill(x, P("M-16 -42H16C16 -28 8 -24 0 -23C-8 -24 -16 -28 -16 -42Z"), "#b3304a"); } else if (i === 1) { ink(x, oval(0, -3, 34, 11), "#fff", 5); ink(x, P("M-20 -6C-20 -30 20 -30 20 -6Z"), "#e0a04a", 5); line(x, P("M-8 -20L-4 -12M6 -21L9 -13"), 4, "#8a5a2a"); } else { ink(x, P("M-16 -4H16V4H-16Z"), "#d8a83a", 4.5); ink(x, P("M-7 -46H7V-4H-7Z"), "#fff6e0", 5); pin(x, [0, -58], 1 + .1 * Math.sin(t * 18), .1 * Math.sin(t * 9), () => { ink(x, P("M-8 8C-10 -4 -3 -8 0 -20C5 -8 10 -4 8 8C4 14 -4 14 -8 8Z"), "#ffb03a", 4); }); } },
      over(T, x, h, S, t, R) {
        const z = 1 - soft(span(t, 4.58, 4.7)); if (t < this.a || !z) return; const d = soft(span(t, this.a, .75)), pl = span(t, this.pull, this.pull + .16), flat = () => x.transform(U[0], U[1], V[0], V[1], A[0], A[1]);
        if (pl < 1 || t < 2.6) { x.save(); flat(); const s = 340 * pl * pl; if (pl < 1) { const c = P(`M${14 + s} 14H${236 + s * .4}V${150 * d + 8}Q${200 + s * .5} ${164 * d + 10} ${180 + s * .6} ${150 * d + 8}T${124 + s * .75} ${150 * d + 8}T${70 + s * .9} ${150 * d + 8}T${14 + s} ${150 * d + 8}Z`); ink(x, c, "#fff", 6); x.save(); x.clip(c); for (let i = 0; i < 9; i++) line(x, P(`M${20 + s + i * 30} 0V180`), 9, "rgba(170,60,200,.35)"); for (let i = 0; i < 6; i++) line(x, P(`M0 ${20 + i * 30}H700`), 9, "rgba(170,60,200,.35)"); x.restore(); } x.restore(); }
        if (R?.p && t > this.pull && t < 2.5) { const w = 8 * Math.sin(t * 20); pin(x, [R.p[0], R.p[1]], 1, 0, () => ink(x, P(`M-10 0C-30 30 ${-40 + w} 60 ${-26 + w} 96L${4 + w} 84L${26 + w} 100C40 60 30 30 10 0Z`), "#f1d6fa", 5.5)); fist(x, h, R.p, 27); }
        [[60, 116], [122, 78], [184, 116]].forEach(([u, v], i) => { const k = span(t, .72 + i * .15, .9 + i * .15); if (!k) return; const p = on(u, v), w = t > this.pull && t < this.tip ? .2 * Math.exp(-(t - this.pull) * 3.4) * Math.sin((t - this.pull) * 34 + i) : 0; if (i === 0 && t > this.tip) { const q = t - this.tip, f = span(t, this.tip, this.crash); if (f < 1) pin(x, [p[0] - 34 * f, p[1] + 90 * f * f], 1.15 * z, -2.1 * f * f - .1 * Math.sin(q * 30) * (1 - f), () => this.item(x, i, t)); return; } pin(x, [p[0], p[1] - 160 * (1 - k * k)], 1.15 * z, w, () => this.item(x, i, t)); });
      },
    },
    // Lightning Breath: it is that time of the year
    lightningbreath: {
      len: 4.8, must: 3.4, a: .5, on: 1.15, z: 2.0, off: 3.1, tap: [3.45, 3.62, 3.8],
      act(T, t, at) { if (t > this.on && t < this.z) T.jolt.x = 1.3 * Math.sin(t * 90); if (at(this.z)) { T.dip.v -= 200; T.ear.v += 6; } if (at(this.off)) { T.jolt.v = 60; } for (const v of this.tap) if (at(v)) { T.jolt.v = 90; T.dip.v += 90; } if (at(4.62)) for (let i = 0; i < 6; i++) T.bit("puff", T.at2(-150 + 44 * i, -120 - 40 * Math.sin(i * .6)), [0, -40], .3, "#fff", 1.2); },
      pos: [[-184, -76], [-154, -58], [-124, -80], [-98, -118], [-66, -136], [-30, -142], [6, -136], [38, -118], [66, -80], [96, -58], [124, -76]],
      pose(T, t, S) { const b = t > this.on && t < this.z, d = t > this.off && t < 4.0, k = this.tap.some((v) => t > v - .07 && t < v + .05); S.high = t > .06 && t < .5 || d && t > 3.3 && t < 3.95; S.big = t < .5 || b ? 1 : 0; S.joy = t > this.z && t < this.off || t > 4.0; S.shy = d; S.blink = b ? 0 : 0; return { high: S.high, top: d ? [128, k ? -108 : -138] : [184, -92], R: S.high ? null : REST }; },
      over(T, x, h, S, t, R, at) {
        if (t < this.a || t > 4.66) return; const k = soft(span(t, this.a, this.a + .3)), lit = t > 1.5 && t < this.off || t > this.tap[2] + .02, pts = this.pos.map(([a, b], i) => { const p = at(a, b); return [p[0], p[1] - 220 * (1 - k)]; }), wire = path(pts);
        line(x, wire, 11); line(x, wire, 5, "#3f7a4a"); pts.forEach((p, i) => { const c = ["#ff5a5a", "#ffd23a", "#5fe07a", "#5fb8ff", "#ff8af0"][i % 5], o = lit && (Math.floor(t * 3.4) + i) % 3 > 0, flick = t > this.off - .35 && t < this.off ? Math.sin(t * 70) > 0 : true; pin(x, [p[0], p[1] + 13], 1.05, .12 * Math.sin(t * 3 + i), () => { ink(x, P("M-6 -14H6V-5H-6Z"), "#3f7a4a", 3.5); const d = P("M-9 -6C-15 6 -8 18 0 23C8 18 15 6 9 -6Z"); if (o && flick) glow(x, c, () => ink(x, d, c, 5)); else ink(x, d, "#5a5560", 5); fill(x, oval(-3, 4, 2.6, 4), o && flick ? "#fff" : "#8a8592"); }); });
        if (t > this.on && t < this.z) { const m = at(-40, -30), n = Math.floor(t * 18); for (const s of [0, 1]) { const e = s ? pts[10] : pts[0], d = [[m[0], m[1]]]; for (let i = 1; i < 6; i++) d.push([mix(m[0], e[0], i / 6) + 16 * Math.sin(n * 2.7 + i * 3 + s), mix(m[1], e[1] + 20, i / 6) + 18 * Math.cos(n * 3.1 + i * 2 + s)]); d.push(e); line(x, path(d), 18); line(x, path(d), 9, "#ff6a5a"); line(x, path(d), 3.5, "#fff"); } }
      },
    },
    // Planet Cracker: there was somebody living in it
    planetcracker: {
      len: 4.9, must: 3.5, a: .45, beam: 1.15, z: 2.05, open: 2.2, go: 4.05, c: () => [112, 136],
      act(T, t, at) { if (t > this.beam && t < this.z) { T.jolt.x = 1.0 * Math.sin(t * 80); if (at(this.beam + Math.floor((t - this.beam) / .07) * .07)) T.bit("rock", [this.c()[0] + 46 - 92 * span(t, this.beam, this.z), this.c()[1]], [80 * Math.sin(t * 60), -150], .4, "#ffb06a", .5); } if (at(this.open)) { T.jolt.v = 240; T.ear.v += 8; for (let i = 0; i < 8; i++) T.bit("puff", this.c(), [150 * Math.cos(i * .8), 110 * Math.sin(i * .8)], .36, "#fff", 1.2); } },
      pose(T, t, S) { const b = t > this.beam && t < this.z, s = t > 2.5 && t < 4.6; S.high = t > .06 && t < this.z; S.big = t < .5 || b ? 1 : 0; S.cross = b; S.shy = s; S.glance = t > .5 && t < this.beam || t > this.open && t < 2.5 ? 1 : 0; S.blink = 0; return { high: S.high, top: [186, -84], R: S.high ? null : REST }; },
      half(x, up) { x.save(); const cl = new Path2D(); const zz = [[-60, 0], [-44, -9], [-30, 7], [-14, -8], [2, 8], [18, -7], [32, 7], [46, -8], [60, 0]]; cl.moveTo(-90, up ? -90 : 90); for (const [a, b] of [[-90, 0], ...zz, [90, 0], [90, up ? -90 : 90]]) cl.lineTo(a, b); cl.closePath(); x.clip(cl); ink(x, oval(0, 0, 54), "#4fa8d8", 6); x.save(); x.clip(oval(0, 0, 54)); fill(x, P("M-60 -30C-30 -50 0 -40 -4 -22C-8 -8 -30 -14 -36 2C-44 10 -60 0 -60 -30ZM14 -4C34 -14 60 -6 56 16C46 34 28 26 18 40C6 46 -6 30 4 20C10 14 6 4 14 -4Z"), "#6fc46a"); fill(x, P("M10 -46C24 -48 40 -36 38 -28C26 -24 12 -32 10 -46ZM-34 26C-22 20 -12 30 -18 40C-28 44 -38 34 -34 26Z"), "#6fc46a"); line(x, P("M-34 -32C-26 -40 -16 -44 -6 -45"), 6, "#d8f2ff"); x.restore(); x.restore(); },
      over(T, x, h, S, t, R, at) {
        const c0 = this.c(), k = soft(span(t, this.a, this.a + .5)); if (!k || t > this.go + .7) return; const c = [mix(-90, c0[0], k), c0[1] + 4 * Math.sin(t * 3)], o = t > this.open ? (1 - Math.exp(-(t - this.open) * 9) * Math.cos((t - this.open) * 18)) * (1 - soft(span(t, this.go, this.go + .22))) : 0, q = span(t, this.beam, this.z), fly = t > this.go + .25 ? (t - this.go - .25) : 0, p = [c[0] - 500 * fly * fly * 2.4, c[1] - 150 * fly];
        if (o > .02) pin(x, [p[0] + 4, p[1] - 6 - 26 * o], 1, 0, () => { const a = t > 2.6 && t < this.go ? 9 * Math.abs(Math.sin(t * 13)) : 0; line(x, P("M-18 6L-36 -4"), 12); line(x, P("M-18 6L-36 -4"), 5, "#a8e05a"); line(x, P(`M18 4L38 ${-16 - a * 1.6}`), 13); line(x, P(`M18 4L38 ${-16 - a * 1.6}`), 6, "#a8e05a"); ink(x, oval(39, -20 - a * 1.6, 8), "#a8e05a", 4.5); for (const m of [-9, 9]) { line(x, P(`M${m} -22L${m * 1.7} -40`), 9); line(x, P(`M${m} -22L${m * 1.7} -40`), 3.5, "#a8e05a"); ink(x, oval(m * 1.7, -42, 5), "#ffd23a", 3.5); } ink(x, P("M-24 34C-28 -4 -24 -30 0 -30C24 -30 28 -4 24 34Z"), "#a8e05a", 5.5); ink(x, oval(0, -9, 13, 12), "#fff", 4.5); fill(x, oval(3, -7, 5.5), INK); line(x, P("M-15 -24L15 -17"), 7); line(x, P("M-8 12Q0 5 8 12"), 5); if (t > 2.6 && t < this.go && Math.sin(t * 13) > 0) line(x, P("M-34 -28L-44 -36M-40 -16L-54 -18"), 5); });
        pin(x, [p[0], p[1] + 8 * o], 1, .04 * o, () => this.half(x, false)); pin(x, [p[0] - 14 * o, p[1] - 62 * o], 1, -.34 * o, () => this.half(x, true)); if (q && t < this.open) { const d = path([[c[0] + 54, c[1]], ...[0, 1, 2, 3, 4, 5, 6].map((i) => [c[0] + 46 - 15.3 * i, c[1] + (i % 2 ? 7 : -8)]).slice(0, 1 + Math.floor(q * 7))]); line(x, d, 9); line(x, d, 3.5, "#fff3b0"); }
        if (t > this.beam && t < this.z) { const s = R?.p || at(186, -84), e = [c[0] + 50 - 100 * q, c[1]], b = path([[s[0], s[1] - 24], [mix(s[0], e[0], .35), 40], e]), l = path([[s[0], s[1] - 30], [e[0] + 6, 10], e]); const g = new Path2D(); g.moveTo(s[0], s[1] - 26); g.quadraticCurveTo(300, -60, e[0], e[1]); line(x, g, 27); line(x, g, 16 + 2 * Math.sin(t * 70), "#4fb8ff"); line(x, g, 6, "#fff"); glow(x, "#7de3ff", () => fill(x, oval(e[0], e[1], 13 + 3 * Math.sin(t * 60)), "#fff")); }
      },
    },
    // Decimate: he has a hobby
    decimate: {
      len: 5.0, must: 3.5, a: .45, cuts: [1.0, 1.22, 1.44, 1.66, 1.88, 2.1], done: 2.3, caught: 3.4, c: () => on(104, 112),
      act(T, t, at) { if (at(this.a + .18)) T.jolt.v = 100; this.cuts.forEach((v, j) => { if (at(v)) { T.jolt.v = 130; T.dip.v += 80; for (let i = 0; i < 7; i++) T.bit("shard", [this.c()[0] + 20 * (i - 3), this.c()[1] - 60 - 10 * (i % 3)], [70 * (i - 3), -190 - 50 * ((i + j) % 3)], .6, ["#5fae4a", "#4a8f3a", "#8ad06a"][i % 3], .9); } }); if (at(this.done)) { T.bit("ting", [this.c()[0] + 34, this.c()[1] - 110], [0, 0], .28, "#fff", 1.3); } if (at(this.caught)) T.ear.v += 9; },
      pose(T, t, S) { const w = t > .85 && t < 2.2; S.high = t > .06 && t < .45; S.big = t < .45 || w && this.cuts.some((v) => t > v - .05 && t < v + .08) ? 1 : 0; S.joy = t > this.done && t < this.caught; S.shy = t > this.caught && t < 4.7; S.glance = t > .5 && t < this.cuts[0] ? 1 : t > 3.7 && t < 4.1 ? -1 : t > 4.1 && t < 4.5 ? 1 : 0; S.blink = 0; return { high: S.high, R: S.high ? null : REST, L: t > .3 && t < 4.78 ? T.at2(-124, 8) : null, mouse: (m) => t > .36 && t < 4.82 ? hide(m) : m }; },
      over(T, x, h, S, t) {
        const z = soft(span(t, this.a, this.a + .2)) * (1 - soft(span(t, 4.68, 4.82))); if (!z) return; const c = this.c(), n = this.cuts.filter((v) => t > v).length, sh = this.cuts.some((v) => t > v && t < v + .1) ? 3 * Math.sin(t * 90) : 0; pin(x, [c[0] + sh, c[1]], z * 1.05, 0, () => {
          ink(x, P("M-30 -14H30L22 18H-22Z"), "#c8743a", 5.5); ink(x, P("M-36 -24H36V-10H-36Z"), "#d98a4a", 5.5); const g = "#5fae4a", dk = "#3f7f34"; if (n < 6) { const s = 1 - n * .045, d = new Path2D(); for (let i = 0; i <= 44; i++) { const a = i * TAU / 44, r = (i % 2 ? 62 : 52 + 5 * Math.sin(i * 3 + n * 2)) * s; const p = [r * 1.08 * Math.cos(a), -76 + r * .96 * Math.sin(a)]; i ? d.lineTo(...p) : d.moveTo(...p); } ink(x, d, g, 6); for (const [a, b] of [[-24, -92], [16, -100], [28, -66], [-10, -60], [-34, -66]]) line(x, P(`M${a - 8} ${b}q8 -9 16 0`), 5, dk); }
          else { for (const m of [-1, 1]) turn(x, m * 13, -112, m * .16, () => { ink(x, P("M-11 6C-16 -22 -10 -48 0 -48C10 -48 16 -22 11 6Z"), g, 5.5); line(x, P("M0 -6V-32"), 6, "#8ad06a"); }); ink(x, oval(0, -46, 34, 27), g, 6); ink(x, oval(0, -88, 31, 27), g, 6); ink(x, oval(32, -36, 11), "#8ad06a", 5); line(x, P("M-18 -92Q-12 -100 -6 -92M6 -92Q12 -100 18 -92"), 5); ink(x, P("M-5 -82H5L0 -76Z"), "#ff9ab0", 3.5); line(x, P("M0 -76V-71M-8 -68Q-3 -65 0 -71Q3 -65 8 -68"), 4); line(x, P("M-14 -40q7 -8 14 0M4 -34q7 -8 14 0M-12 -26q6 -7 12 0"), 4.5, dk); } });
        const i = this.cuts.findIndex((v) => t < v + .14); if (t > .8 && t < 2.24 && i >= 0) { const v = this.cuts[i], q = span(t, v - .1, v + .05), m = i % 2 ? -1 : 1, p = [c[0] + 8, c[1] - 74], a = m * mix(-1.5, 1.2, soft(q)); if (q > 0 && q < 1) { const e = new Path2D(); e.arc(p[0], p[1], 78, -Math.PI / 2 + Math.min(-1.5 * m, a), -Math.PI / 2 + Math.max(-1.5 * m, a)); line(x, e, 21, "rgba(255,255,255,.75)"); } pin(x, p, soft(span(t, .8, .9)) * (1 - soft(span(t, 2.14, 2.24))), a, () => { line(x, P("M0 40V-84"), 17); line(x, P("M0 40V-84"), 8, "#7a5034"); ink(x, P("M4 -92C24 -100 52 -96 60 -70C64 -52 56 -36 44 -28C36 -44 20 -54 4 -56Z"), "#c9ced8", 6); line(x, P("M52 -82C56 -66 52 -50 44 -40"), 5, "#fff"); }); }
      },
    },
    // Dragon's Arrow: straight at you
    dragonsarrow: {
      len: 4.6, must: 3.2, a: .75, hit: 1.15, fall: 3.3,
      act(T, t, at) { if (at(this.a)) { T.jolt.v = 120; T.ear.v += 6; } if (at(this.hit)) { T.jolt.v = 420; } if (at(this.hit + .7)) T.ear.v += 5; if (at(this.fall + .5)) { T.jolt.v = 160; } },
      pose(T, t, S) { S.high = t > .06 && t < this.a + .1; S.cross = t > .3 && t < this.a; S.big = t < .3 || t > this.a && t < this.hit ? 1 : 0; S.shy = t > this.hit + .15 && t < 4.3; S.blink = 0; S.joy = false; return { high: S.high, R: S.high ? null : REST }; },
      over(T, x, h, S, t, R, at) {
        if (t < .3) return; const e = [352, 150]; if (t < this.a) { const p = R?.p || at(184, -90), k = soft(span(t, .3, .45)), d = 26 * soft(span(t, .45, this.a - .05)); pin(x, [p[0] + 8, p[1] - 24], k, .1, () => { const b = P("M-8 -86C-46 -50 -46 50 -8 86"); line(x, b, 17); line(x, b, 8, "#c8a24a"); line(x, P(`M-8 -86L${6 + d} 0L-8 86`), 3.5, "#e8eef4"); line(x, P(`M${6 + d} 0H${-62 + d}`), 11); line(x, P(`M${6 + d} 0H${-62 + d}`), 4, "#c9ced8"); ink(x, oval(-66 + d, 0, 9, 16), "#5ac8ff", 5); }); fist(x, h, [p[0] - 24, p[1] - 22], 24); return; }
        if (t < this.hit) { const k = span(t, this.a, this.hit), s = at(150, -120), p = [mix(s[0], e[0], k), mix(s[1], e[1], k)]; pin(x, p, .3 + .9 * k * k, k * 8, () => { ink(x, oval(0, 0, 52), "#5ac8ff", 8); ink(x, oval(0, 0, 26), "#2a7ab0", 5); }); return; }
        const q = t - this.hit, w = Math.exp(-q * 5) * Math.sin(q * 42), sl = Math.max(0, t - 2.1), y = e[1] + 34 * sl + 5 * Math.sin(sl * 9) * Math.min(1, sl * 3), f = Math.max(0, t - this.fall); if (y + 900 * f * f > 620) return;
        if (sl > 0 && f === 0) { x.save(); x.globalAlpha = .5; for (const m of [-34, 0, 34]) line(x, P(`M${e[0] + m} ${e[1] - 34}V${y - 40}`), 5, "#dff4ff"); x.restore(); } pin(x, [e[0] + (f ? 30 * f : 0), y + 900 * f * f], 1.2, f * 3, () => { x.save(); x.scale(1 + .1 * w, 1 - .1 * w); ink(x, oval(0, 0, 54), "#5ac8ff", 8); line(x, oval(0, 0, 40), 5, "#a8e6ff"); fill(x, oval(-20, -24, 12, 8, -.6), "#e6f8ff"); ink(x, oval(0, 0, 22), "#2a7ab0", 6); x.restore(); x.rotate(.62 + .3 * w); line(x, P("M0 0H112"), 23); line(x, P("M0 0H112"), 12, "#c9ced8"); for (const m of [-1, 1]) ink(x, P(`M80 0L96 ${m * 24}H130L114 0Z`), "#3ab8f0", 5.5); });
      },
    },
    // Hoardapult: what goes up
    hoardapult: {
      len: 4.9, must: 3.5, a: .45, load: [.75, .98, 1.21, 1.44], fire: 1.85, land: [3.0, 3.2, 3.4, 3.72], c: () => on(108, 112),
      act(T, t, at) { for (const v of this.load) if (at(v + .14)) T.jolt.v = 60; if (at(this.fire)) { T.jolt.v = 260; T.dip.v -= 200; for (const m of [-1, 1]) T.bit("puff", [this.c()[0] + m * 40, this.c()[1]], [m * 70, -30], .3, "#fff", 1.1); } this.land.forEach((v, i) => { if (at(v)) { if (i < 3) { T.dip.v += 360; T.jolt.v = 180; T.ear.v += 7; } else { T.dip.v -= 200; } } }); },
      thing(x, i) { if (i === 0) { ink(x, P("M-18 -26H8L10 2C26 6 34 12 34 22H-18Z"), "#8a5a34", 5); line(x, P("M-18 14H34"), 4, "#4a2f1c"); line(x, P("M-16 -18H7"), 5, "#c98f4a"); } else if (i === 1) { ink(x, P("M-18 -22H18V22H-18Z"), "#c9ced8", 5); fill(x, P("M-15 -10H15V12H-15Z"), "#e24a3a"); ink(x, oval(0, -22, 18, 6), "#8b95a3", 4); ink(x, P("M8 -28L30 -40L34 -30L16 -20Z"), "#c9ced8", 4); } else if (i === 2) { ink(x, P("M20 0L40 -16V16Z"), "#9ab0bc", 4.5); line(x, P("M-14 0H24M-4 -13V13M8 -11V11"), 12); line(x, P("M-14 0H24M-4 -13V13M8 -11V11"), 5, "#eef2e6"); ink(x, P("M-38 0C-32 -18 -14 -16 -10 -10V10C-14 16 -32 18 -38 0Z"), "#9ab0bc", 5); line(x, P("M-28 -7l7 7m0 -7l-7 7"), 3.5); } else { line(x, P("M-26 0H26"), 21); for (const [a, b] of [[-28, -8], [-28, 8], [28, -8], [28, 8]]) ink(x, oval(a, b, 10), "#f7f1df", 5); line(x, P("M-26 0H26"), 11, "#f7f1df"); } },
      pose(T, t, S) { const w = t > this.fire + .3 && t < this.land[0]; S.high = t > .06 && t < .45 || t > this.fire - .2 && t < this.fire + .3; S.big = t < .45 || t > this.land[3] - .3 && t < this.land[3] ? 1 : 0; S.glance = t > .5 && t < this.fire ? 1 : 0; S.shy = w && t > 2.5 || t > this.land[0] && t < this.land[3] - .3; S.joy = t > this.land[3]; S.blink = this.land.some((v) => t > v && t < v + .12) ? 1 : 0; return { high: S.high, R: S.high ? null : REST, L: t > .3 && t < 4.66 ? T.at2(-124, 8) : null, mouse: (m) => t > .36 && t < 4.7 ? hide(m) : m }; },
      over(T, x, h, S, t, R, at) {
        const c = this.c(), z = soft(span(t, this.a, this.a + .16)) * (1 - soft(span(t, 4.56, 4.7))), dn = 1 - Math.min(1, Math.max(0, (t - this.fire) * 12)), sp = t > this.fire ? Math.exp(-(t - this.fire) * 5) * Math.sin((t - this.fire) * 34) * .3 : 0, a = mix(-1.05, .5, dn) + sp, L = 88, tip = [c[0] + 6 - L * Math.cos(-a) , c[1] - 26 + L * Math.sin(a) * 1];
        if (z && t < 4.7) { x.save(); x.globalAlpha = z; ink(x, P(`M${c[0] - 40} ${c[1] + 14}L${c[0] - 2} ${c[1] - 34}H${c[0] + 14}L${c[0] + 52} ${c[1] + 14}H${c[0] + 34}L${c[0] + 6} ${c[1] - 18}L${c[0] - 22} ${c[1] + 14}Z`), "#8a5a34", 5.5); line(x, path([[c[0] + 44 * Math.cos(a), c[1] - 26 - 44 * Math.sin(a)], tip]), 19); line(x, path([[c[0] + 44 * Math.cos(a), c[1] - 26 - 44 * Math.sin(a)], tip]), 9, "#b8834e"); pin(x, tip, 1, -a, () => ink(x, P("M-30 -8H22C22 14 6 22 -4 22C-16 22 -30 12 -30 -8Z"), "#c9ced8", 5.5)); x.restore(); }
        const off = [[-14, -18, -.3], [14, -20, .4], [-4, -42, .2], [6, -60, -.5]]; this.load.forEach((v, i) => { const k = span(t, v - .1, v + .14); if (!k || t > this.fire + .6) return; if (t < this.fire) pin(x, [tip[0] + off[i][0] - 4, tip[1] + off[i][1] - 200 * (1 - k * k)], .9, off[i][2] + (1 - k) * 3, () => this.thing(x, i)); else { const q = t - this.fire; pin(x, [mix(tip[0], 180 + 30 * i, Math.min(1, q * 3)), tip[1] + off[i][1] - 1300 * q], .9, q * 12 + i, () => this.thing(x, i)); } });
        const top = [[-86, -186, -.5], [-24, -206, .1], [36, -190, .5]]; this.land.forEach((v, i) => { const q = span(t, v - .22, v); if (!q || t > 4.7) return; const e = i < 3 ? at(...top[i]) : at(-38, -28), r = i < 3 ? top[i][2] : .08; pin(x, [e[0], e[1] - 300 * (1 - q * q)], (i < 3 ? 1.05 : 1.15) * (1 - soft(span(t, 4.56, 4.7))), r + (1 - q) * 4, () => this.thing(x, i)); });
      },
    },
    // Wrath of the Angiris: the weather is different up there
    wrathoftheangiris: {
      len: 5.0, must: 3.5, a: .5, up: .9, dn: 1.25, hit: 1.5,
      act(T, t, at) { if (at(this.a)) for (const m of [-1, 1]) T.bit("puff", [334 + m * 80, 270], [m * 100, -40], .34, "#fff", 1.4); if (at(this.hit)) { T.jolt.v = 720; T.hop.v = -480; for (let i = 0; i < 9; i++) T.bit("puff", [150 + 44 * i, 214 + 8 * i], [60 * (i - 4), -80], .42, "#fff", 1.6); } if (t > 2.7 && t < 4.6 && at(2.7 + Math.floor((t - 2.7) / .07) * .07)) { const c = T.at2(-30, -196); T.bit("drop", [c[0] + 54 * Math.sin(t * 61), c[1] + 12], [0, 190], .32, "#8fd6ff", .7); } if (at(3.3)) T.ear.v += 5; },
      pose(T, t, S) { S.high = t > .06 && t < this.a; S.big = t < this.a || t > this.hit && t < 2.6 ? 1 : 0; S.shy = t > 2.7 && t < 3.6; S.bored = t > 3.6 && t < 4.7 ? 1 : 0; S.blink = t > 3.5 && t < 3.62 ? 1 : 0; return { high: S.high, R: S.high ? null : REST, mouse: (m) => t > this.a && t < this.hit ? hide(m) : m, L: t > this.a && t < this.hit ? T.at2(-122, 8) : null }; },
      draw(T, x, h, S, t) { if (t < this.a || t > this.hit) return false; const k = span(t, this.a, this.up), d = span(t, this.dn, this.hit), y = t < this.dn ? 284 - 560 * k * k : mix(-280, 284, d * d); above(x, () => { if (t < this.up || t > this.dn) { T.free(x, h, { ...S, high: false, big: 1, shy: false }, [334, y], 0, .98, 1.02, [[[-104, -30], [-190, -70], 10], [[104, -30], [150, -110], -10]]); } }); if (t < this.up || t > this.dn) T.mousePic(x, [152, y - 84], h); else { x.save(); x.globalAlpha = .7; for (let i = 0; i < 3; i++) { const q = (t - this.up) * 1.2 - i * .1; if (q > 0 && q < .8) line(x, P(`M${280 + 54 * i} ${-20 + 60 * q}V${30 + 60 * q}`), 7, "#ffe9a8"); } x.restore(); } T.desk(x, h); return true; },
      over(T, x, h, S, t, R, at) { const k = soft(span(t, 2.3, 2.7)) * (1 - soft(span(t, 4.6, 4.8))); if (!k) return; const c = at(-30, -200); pin(x, [c[0] + 5 * Math.sin(t * 2.2), c[1] - 30 * (1 - k)], k, 0, () => { ink(x, P("M-78 16C-104 12 -102 -20 -74 -22C-72 -50 -34 -56 -20 -40C-4 -64 40 -56 42 -32C72 -38 94 -8 72 10C62 20 -58 22 -78 16Z"), "#8d97a8", 6); line(x, P("M-58 -20C-54 -30 -42 -32 -34 -28M2 -40C12 -46 24 -42 28 -34"), 5, "#c3cbd8"); for (const m of [-20, 14]) line(x, P(`M${m - 7} -10H${m + 7}`), 5); line(x, P("M-10 4Q-3 -2 4 4"), 4.5); }); },
    },
    // Ring of Frost: he has been practising all winter
    ringoffrost: {
      len: 5.2, must: 3.6, a: .5, inn: 1.05, spin: 2.6, bow: 3.75, end: 4.75,
      act(T, t, at) { if (at(this.a)) { T.jolt.v = 100; for (let i = 0; i < 8; i++) T.bit("shard", on(130 + 100 * Math.cos(i * .8), 86 + 66 * Math.sin(i * .8)), [0, -160], .4, "#bff0ff", .8); } if (t > this.inn + .3 && t < this.spin && at(this.inn + Math.floor((t - this.inn) / .12) * .12)) T.bit("shard", this.p(t), [40 * Math.sin(t * 40), -60], .25, "#fff", .4); if (at(this.bow)) { T.dip.v -= 160; } if (t > this.bow && t < this.end && at(this.bow + Math.floor((t - this.bow) / .16) * .16)) T.dip.v += 60; if (at(this.end)) for (let i = 0; i < 5; i++) T.bit("puff", on(70 + 32 * i, 90), [0, -50], .3, "#dff6ff", 1.4); },
      p(t) { if (t < this.spin) { const q = (t - this.inn) / (this.spin - this.inn), a = q * TAU * 1.0; const e = on(130 + 76 * Math.sin(a), 90 + 42 * Math.sin(a * 2)); return q < .12 ? [mix(-40, e[0], q / .12), mix(330, e[1], q / .12)] : e; } return on(130, 90); },
      pose(T, t, S) { const c = t > this.bow && t < this.end, k = Math.abs(Math.sin((t - this.bow) * 19.6)); S.high = t > .06 && t < .5 || c; S.highL = c; S.big = t < .5 || c ? 1 : 0; S.glance = t > .6 && t < this.bow ? 1 : 0; S.joy = c; S.blink = 0; return { high: S.high, highL: c, top: c ? [mix(126, 60, k), -70] : [184, -90], topL: [mix(-168, -122, k), -62], R: S.high ? null : REST, L: t > .4 && t < this.end ? T.at2(-122, 6) : null, mouse: (m) => t > .46 && t < this.end + .04 ? hide(m) : m }; },
      over(T, x, h, S, t) {
        const z = soft(span(t, this.a, this.a + .3)) * (1 - soft(span(t, this.end - .1, this.end + .04))); if (!z) return; x.save(); x.transform(U[0], U[1], V[0], V[1], A[0], A[1]); ink(x, oval(130, 88, 112 * z, 74 * z), "#c9f0ff", 7); if (z > .5) { line(x, oval(130, 88, 104 * z, 66 * z), 6, "#fff"); line(x, P("M66 60L96 44M170 130L204 108M80 74L92 68"), 5, "#fff"); if (t > this.inn + .25) { const d = new Path2D(), e = Math.min(1, (t - this.inn) / (this.spin - this.inn)); for (let i = 3; i <= 60 * e; i++) { const a = i / 60 * TAU, q = [130 + 76 * Math.sin(a), 90 + 42 * Math.sin(a * 2) + 6]; i === 3 ? d.moveTo(...q) : d.lineTo(...q); } line(x, d, 3.5, "#7fc4e6"); } } x.restore();
        for (let i = 0; i < 9; i++) { const a = i * TAU / 9 + .2, p = on(130 + 112 * Math.cos(a), 88 + 74 * Math.sin(a)); pin(x, p, z * (Math.sin(a) > .2 ? .7 : .95), 0, () => { ink(x, P("M-12 6L-5 -24L0 -34L6 -22L12 6Z"), "#8fdcff", 4.5); line(x, P("M-2 -24L-5 0"), 3.5, "#fff"); }); }
        if (t < this.inn || t > this.end) return; const p = this.p(t), n = this.p(t + .02), sp = t > this.spin && t < this.bow, sx = sp ? Math.cos((t - this.spin) * 26) : n[0] - p[0] < 0 || t > this.bow ? 1 : -1, bow = t > this.bow ? Math.sin(Math.PI * span(t, this.bow + .1, this.bow + .7)) : 0; pin(x, [p[0], p[1] - (sp ? 5 * Math.abs(Math.sin(t * 10)) : 0)], 1.12 * z, (sp ? 0 : t < this.spin ? .16 * Math.sign(n[0] - p[0]) : -.7 * bow), () => { x.scale(Math.sign(sx || 1) * Math.max(.34, Math.abs(sx)), 1);
          for (const m of [-1, 1]) turn(x, m * 22, -44, m * (sp ? -2.4 : t < this.spin ? -1.1 + .3 * Math.sin(t * 9) : -.4 - .8 * bow), () => ink(x, P(`M${-7 * m} -4C${2 * m} 6 ${8 * m} 22 ${4 * m} 32C${-6 * m} 26 ${-12 * m} 10 ${-7 * m} -4Z`), "#2c3a56", 4.5)); for (const m of [-10, 10]) { ink(x, P(`M${m - 11} -4H${m + 7}V3H${m - 11}Z`), "#ff9a3a", 4); line(x, P(`M${m - 16} 8H${m + 11}`), 4, "#8fa3b8"); } ink(x, P("M-28 -6C-32 -50 -26 -88 0 -88C26 -88 32 -50 28 -6C14 2 -14 2 -28 -6Z"), "#2c3a56", 5.5); fill(x, P("M-20 -8C-24 -42 -20 -72 -6 -72C-2 -72 0 -68 0 -66C2 -70 6 -72 9 -70C20 -62 22 -36 18 -8C8 -3 -10 -3 -20 -8Z"), "#fff"); for (const m of [-10, 7]) { if (t > this.bow || sp) line(x, P(`M${m - 4} -60Q${m} -66 ${m + 4} -60`), 3.5); else fill(x, oval(m, -61, 3.2, 4), INK); } ink(x, P("M-16 -54L-1 -57L-1 -48Z"), "#ff9a3a", 3.5); ink(x, P("M-25 -42C-10 -34 12 -34 26 -42L25 -32C10 -25 -10 -25 -25 -32Z"), "#e24a5a", 4); turn(x, 20, -36, .4 + .4 * Math.sin(t * 12), () => ink(x, P("M-4 0H8L12 24H-2Z"), "#e24a5a", 4)); });
      },
    },
    // Pyroblast: the longest cast in the game
    pyroblast: {
      len: 4.9, must: 3.5, a: .4, pea: 2.95, fizz: 3.2,
      act(T, t, at) { if (t > this.a && t < this.fizz) { const k = this.k(t); if (at(this.a + Math.floor((t - this.a) / .1) * .1)) { const b = this.b(T, t); T.bit("spark", [b[0] + 60 * k * Math.sin(t * 40), b[1] - 20], [60 * Math.sin(t * 23), -130], .4, "#ffb03a", .6 + .5 * k); } if (k > .8) T.jolt.x = .8 * Math.sin(t * 80); } if (at(this.fizz)) { T.dip.v += 160; T.jolt.v = 90; T.ear.v += 6; T.bit("bigstar", T.at2(-40, -118), [0, 0], .24, "#fff", 1.2); const b = this.b(T, t); for (let i = 0; i < 8; i++) T.bit("puff", [b[0] + 50 * Math.cos(i * .8), b[1] + 44 * Math.sin(i * .8)], [70 * Math.cos(i * .8), 50 * Math.sin(i * .8) - 40], .5, "#8d8790", 1.8); } },
      k(t) { return clamp((t - this.a) / (this.fizz - this.a) * .985, 0, 1); }, b(T, t) { const k = this.k(t); return T.at2(150 - 176 * soft(Math.min(1, k * 1.8)), -150 - 50 * k); },
      pose(T, t, S) { const c = t > this.a && t < this.fizz; S.high = t > .06 && t < this.fizz; S.highL = false; S.big = t < .4 || t > 2.6 && t < this.fizz ? 1 : 0; S.cross = c; S.shy = t > this.fizz && t < 4.6; S.blink = t > this.fizz && t < this.fizz + .2 ? 1 : 0; return { high: S.high, top: [168, -120], R: S.high ? null : REST }; },
      over(T, x, h, S, t, R, at) {
        if (t < this.a) return; const k = this.k(t), b = this.b(T, t); if (t < this.fizz) { const r = 14 + 60 * k; x.save(); pin(x, [b[0], b[1] + 14], 1, 0, () => { glow(x, "#ff7a1a", () => { const d = new Path2D(); for (let i = 0; i <= 28; i++) { const a = i * TAU / 28, q = r * (i % 2 ? 1.16 + .07 * Math.sin(t * 30 + i) : .96); i ? d.lineTo(q * Math.cos(a), q * Math.sin(a) * .94) : d.moveTo(q * Math.cos(a), q * Math.sin(a) * .94); } ink(x, d, "#ff6a1e", 7); }); fill(x, oval(0, 2, r * .74), "#ffb52a"); fill(x, oval(0, 5, r * .42), "#fff3b0"); }); x.restore(); }
        const o = soft(span(t, this.a, this.a + .15)) * (1 - soft(span(t, 4.4, 4.6))); if (o) { const c = on(168, 66), s = t > this.fizz, w = s ? 5 * Math.exp(-(t - this.fizz) * 6) * Math.sin((t - this.fizz) * 50) : 0; pin(x, [c[0] + w, c[1] + 8], o, .17, () => { const e = new Path2D(); e.roundRect(-128, -19, 256, 38, 12); ink(x, e, "#1d1a24", 6); const f = new Path2D(); f.roundRect(-120, -11, Math.max(6, 240 * k), 22, 7); fill(x, f, s ? "#d8322c" : "#ffb52a"); if (!s) fill(x, P(`M${-122 + 240 * k} -13h5v26h-5Z`), "#fff"); fill(x, P(`M-112 -8H${-120 + 240 * k - 8}V-4H-112Z`), "rgba(255,255,255,.45)"); if (s) { const d = P("M-15 -15L15 15M15 -15L-15 15"); line(x, d, 21); line(x, d, 11, "#fff"); } }); }
        const p = span(t, this.pea, this.fizz), g = t - this.fizz, e = at(-40, -118); if (p && g < .5) { const q = g < 0 ? [mix(-20, e[0], p), mix(150, e[1], p) - 20 * Math.sin(Math.PI * p)] : [e[0] - 170 * g, e[1] - 200 * g + 900 * g * g]; ink(x, oval(q[0], q[1], 11), "#8fd84a", 5); fill(x, oval(q[0] - 3, q[1] - 4, 3), "#e6ffc0"); }
      },
    },
    // Shadow Fissure: he only lets one creature do this to him
    shadowfissure: {
      len: 5.2, must: 3.7, a: .5, out: 1.0, push: [2.0, 2.45, 2.9], off: 3.0, back: 4.3,
      act(T, t, at) { if (at(this.a)) { T.jolt.v = 220; for (let i = 0; i < 6; i++) T.bit("shard", on(110, 90), [60 * (i - 2.5), -190], .45, "#b06aff", .8); } if (at(this.out)) T.jolt.v = 60; for (const v of this.push) if (at(v)) { T.jolt.v = 30; T.ear.v += 4; } if (at(this.off + .55)) T.jolt.v = 200; if (at(this.off + .6)) { T.dip.v += 90; } },
      mx(t) { let u = 92; for (const v of this.push) u -= 27 * soft(span(t, v, v + .14)); return u; },
      pose(T, t, S) { S.high = t > .06 && t < .5; S.big = t < .5 || t > this.off + .5 && t < this.off + .8 ? 1 : 0; S.glance = t > .6 && t < this.push[1] ? 1 : 0; S.shy = t > this.push[0] && t < 3.9; S.joy = t > 3.95 && t < 4.7; S.blink = 0; return { high: S.high, R: S.high ? null : REST, L: t > .4 && t < 4.72 ? T.at2(-120, 8) : null, mouse: (m) => t > .5 && t < 4.76 ? hide(m) : m }; },
      over(T, x, h, S, t, R, at) {
        if (t < this.a || t > 4.78) return; const c = on(158, 92), z = soft(span(t, this.a, this.a + .2)) * (1 - soft(span(t, this.back + .28, this.back + .44))); if (z > 0) pin(x, c, 1, .17, () => { x.scale(1, z); glow(x, "#a85aff", () => ink(x, P("M-74 4L-46 -12L-22 -8L-4 -20L22 -10L48 -14L76 0L50 12L26 8L6 19L-18 10L-44 15Z"), "#a85aff", 6)); fill(x, P("M-58 3L-36 -5L-14 -3L4 -11L24 -4L44 -7L60 1L40 6L20 3L4 10L-16 4L-40 8Z"), "#1c0f2c"); });
        const o = 1 - Math.exp(-Math.max(0, t - this.out) * 10) * Math.cos((t - this.out) * 16), dn = soft(span(t, this.back, this.back + .25)), y = 118 * (1 - (t > this.out ? o : 0)) + 130 * dn, mu = this.mx(t), f = Math.max(0, t - this.off - .06), mp = on(mu, 100);
        if (f < .9) { if (t < 4.7) { const p = f ? [mp[0] - 60 * f, mp[1] + 700 * f * f] : mp; x.save(); x.translate(...p); x.rotate(-3 * f); T.mousePic(x, [0, 0], h); x.restore(); } }
        if (t > this.out && dn < 1) { const pu = this.push.findLast((v) => t > v - .22), q = pu === undefined ? 0 : t < pu + .14 ? soft(span(t, pu - .22, pu + .14)) : 1 - soft(span(t, pu + .14, pu + .3)); x.save(); x.beginPath(); x.rect(-40, -100, 700, c[1] + 104); x.clip(); pin(x, [c[0] + 6, c[1] + y], 1.12, 0, () => { turn(x, 36, -14, .3 + .35 * Math.sin(t * 3), () => { line(x, P("M0 6C26 0 24 -34 40 -44"), 19); line(x, P("M0 6C26 0 24 -34 40 -44"), 10, "#5a4a44"); }); ink(x, P("M-36 6C-44 -30 -28 -62 0 -62C30 -62 44 -28 38 6Z"), "#f0e2cc", 6);
            for (const m of [-1, 1]) ink(x, P(`M${m * 8 - 4} -104L${m * 32 - 4} -124L${m * 34 - 4} -88Z`), "#5a4a44", 5.5); ink(x, P("M-42 -78C-44 -108 -22 -114 -4 -114C16 -114 38 -108 34 -78C32 -56 14 -50 -4 -50C-22 -50 -40 -56 -42 -78Z"), "#f0e2cc", 6); fill(x, P("M-26 -74C-26 -92 18 -92 18 -74C16 -58 6 -55 -4 -55C-14 -55 -24 -58 -26 -74Z"), "#6b5850"); const st = t > this.push[0] - .4 && t < 3.8; for (const m of [-18, 10]) { if (st) { ink(x, oval(m, -83, 8.5, 8), "#8fe0ff", 4); fill(x, oval(m + 3, -83, 2.4, 6), INK); line(x, P(`M${m - 9} -88H${m + 9}`), 4.5); } else line(x, P(`M${m - 7} -82Q${m} -90 ${m + 7} -82`), 4.5); } ink(x, P("M-8 -72H0L-4 -67Z"), "#ff9ab0", 3); line(x, P("M-12 -62Q-7 -59 -4 -64Q-1 -59 4 -62"), 3.5, "#fff"); for (const m of [-1, 1]) line(x, P(`M${-4 + m * 20} -68L${-4 + m * 44} -72M${-4 + m * 20} -64L${-4 + m * 42} -60`), 2.8); }); x.restore();
          const s = [c[0] - 22, c[1] - 30 + y], hp = on(mu + 22, 92), e = [mix(s[0] - 6, hp[0], q), mix(c[1] - 2 + y * .4, hp[1] - 4, q) - 16 * Math.sin(Math.PI * q)]; if (dn < .4) { const l = path([s, [mix(s[0], e[0], .5), Math.min(s[1], e[1]) - 6], e]); line(x, l, 25); line(x, l, 14, "#f0e2cc"); ink(x, oval(e[0], e[1], 14, 11), "#5a4a44", 5); } }
      },
    },
    // Summon Ultralisk: a very young one
    summonultralisk: {
      len: 5.0, must: 3.5, a: .5, run: 1.25, z: 2.75, fall: 2.95, c: () => on(118, 92),
      act(T, t, at) { if (at(this.a)) { T.jolt.v = 220; for (let i = 0; i < 6; i++) T.bit("rock", this.c(), [60 * (i - 2.5), -190], .5, "#6a4a5a", .7); } if (t > this.run && t < this.z && at(this.run + Math.floor((t - this.run) / .09) * .09)) { const p = this.p(t); T.bit("puff", [p[0], p[1] + 14], [0, -30], .26, "#e8d8e0", .8); } if (at(this.fall + .16)) { T.jolt.v = 160; for (const m of [-1, 1]) T.bit("puff", this.c(), [m * 80, -20], .3, "#fff", 1.2); } if (at(3.3)) T.dip.v -= 120; if (at(4.7)) for (let i = 0; i < 4; i++) T.bit("puff", [this.c()[0] + 26 * (i - 1.5), this.c()[1]], [0, -50], .3, "#e0b8ff", 1.5); },
      ang(t) { return -.6 - 2.6 * TAU * (Math.max(0, Math.min(t, this.z) - this.run) / (this.z - this.run)) ** 1.5; }, p(t) { const c = this.c(), a = this.ang(t), k = t < this.run ? soft(span(t, this.run - .2, this.run)) : 1 - soft(span(t, this.z, this.fall)); return [c[0] + 50 * k * Math.cos(a), c[1] + 26 * k * Math.sin(a)]; },
      pose(T, t, S) { S.high = t > .06 && t < .5; S.big = t < .5 ? 1 : 0; S.glance = t > .6 && t < 3.2 ? 1 : 0; S.joy = t > 3.3 && t < 4.7; S.blink = 0; S.shy = false; return { high: S.high, R: S.high ? null : REST, L: t > .4 && t < 4.7 ? T.at2(-120, 8) : null, mouse: (m) => t > .46 && t < 4.74 ? hide(m) : m }; },
      beast(x, t, run, diz) { const w = run ? Math.sin(t * 50) : 0; line(x, P(`M40 -30C64 -34 74 -50 ${82 + 4 * Math.sin(t * 9)} -56`), 18); line(x, P(`M40 -30C64 -34 74 -50 ${82 + 4 * Math.sin(t * 9)} -56`), 9, "#8a5a68"); for (const [a, s] of [[-24, 1], [-4, -1], [18, 1], [36, -1]]) { line(x, P(`M${a} -14L${a + 7 * w * s} 10`), 17); line(x, P(`M${a} -14L${a + 7 * w * s} 10`), 8, "#7a4c5a"); } ink(x, P("M-46 -18C-50 -54 -20 -68 6 -66C38 -66 58 -48 52 -22C46 0 -40 2 -46 -18Z"), "#9a6674", 6); for (const [a, b, r] of [[-14, -62, -.3], [8, -66, 0], [30, -58, .4]]) turn(x, a, b, r, () => ink(x, P("M-12 8L0 -14L12 8Z"), "#5a3a46", 4.5));
        ink(x, P("M-78 -28C-80 -54 -56 -62 -40 -56C-24 -50 -22 -26 -30 -14C-44 -4 -74 -6 -78 -28Z"), "#9a6674", 6); if (diz) { for (const m of [-62, -42]) { line(x, oval(m, -36, 8), 4); line(x, oval(m, -36, 3), 3); } } else for (const m of [-62, -42]) { ink(x, oval(m, -36, 9), "#fff", 4); fill(x, oval(m + (run ? 4 : -1), -35, 4), INK); } line(x, P(diz ? "M-60 -16Q-52 -22 -44 -16" : "M-62 -18Q-52 -10 -42 -18"), 4.5); for (const m of [-1, 1]) ink(x, P(m < 0 ? "M-60 -56C-70 -84 -104 -84 -118 -62C-104 -68 -86 -62 -78 -46Z" : "M-34 -58C-34 -92 -66 -108 -92 -98C-74 -94 -60 -82 -56 -58Z"), "#efe0c4", 5); },
      over(T, x, h, S, t) {
        if (t < this.a + .1 || t > 4.74) return; const c = this.c(), k = span(t, this.a + .1, this.a + .4), z = 1 - soft(span(t, 4.6, 4.74)), run = t > this.run && t < this.z, p = this.p(t), a = this.ang(t), dir = run ? (Math.sin(a) > 0 ? 1 : -1) : 1, f = soft(span(t, this.fall, this.fall + .16)); x.save(); if (k < 1) { x.beginPath(); x.rect(0, 0, W, c[1] + 14); x.clip(); } pin(x, [p[0] + 10, p[1] + 4 + 80 * (1 - soft(k)) - (run ? 4 * Math.abs(Math.sin(t * 30)) : 0) - 16 * f], .96 * z, f * 2.7 + (run ? .1 * Math.sin(t * 20) : 0) + (f ? .06 * Math.sin(t * 6) : 0), () => { x.translate(0, 26 * f); x.scale(dir, 1); this.beast(x, t, run || f === 1 && t < 4.2, f > .5); }); x.restore();
        if (f === 1) for (let i = 0; i < 3; i++) { const q = t * 5 + i * TAU / 3, y = Math.sin(q); pin(x, [c[0] + 44 + 34 * Math.cos(q), c[1] - 76 + 10 * y], z * (.8 + .15 * y), q, () => ink(x, star(11), "#ffe27a", 4)); }
      },
    },
    // Guillotine: just a little off the top
    guillotine: {
      len: 4.6, must: 3.2, a: .5, drop: 1.25, cut: 1.42, off: 2.6, grow: 3.1,
      act(T, t, at) { if (at(this.cut)) { T.jolt.v = 380; T.dip.v += 420; for (let i = 0; i < 9; i++) T.bit("shard", T.at2(-90 + 24 * i, -168), [60 * (i - 4), -160 - 40 * (i % 3)], .7, "#eceaf2", .7); } if (at(this.grow)) { T.dip.v -= 420; T.ear.v += 12; for (let i = 0; i < 6; i++) T.bit("ting", T.at2(-80 + 34 * i, -210 + 20 * (i % 2)), [0, -40], .24, "#b8ff8a", .8); } },
      pose(T, t, S) { S.crop = t > this.cut ? (t > this.grow ? 1 - Math.min(1.25, 1.25 * (1 - Math.exp(-(t - this.grow) * 14) * Math.cos((t - this.grow) * 26))) : 1) : 0; S.high = t > .06 && t < 1.2; S.big = t < .5 ? 1 : 0; S.shy = t > this.cut && t < this.grow - .1; S.joy = t > this.grow; S.blink = t > this.cut && t < this.cut + .16 || t > this.grow - .3 && t < this.grow ? 1 : 0; return { high: S.high, R: S.high ? null : REST }; },
      axe(x) { line(x, P("M0 -130V60"), 24); line(x, P("M0 -130V60"), 12, "#7a5034"); for (const y of [-90, -30, 30]) line(x, P(`M-7 ${y}L7 ${y - 10}`), 5, "#c8432e"); for (const m of [-1, 1]) { x.save(); x.scale(m, 1); ink(x, P("M8 -8C30 -20 60 -44 96 -40C108 -6 108 40 84 74C60 50 34 40 8 36Z"), "#b9c2ce", 6.5); line(x, P("M88 -28C97 0 96 34 80 60"), 7, "#eef3f8"); x.restore(); } ink(x, P("M-14 -16H14V44H-14Z"), "#c8932e", 5.5); },
      over(T, x, h, S, t, R, at) {
        if (t < this.a || t > this.off + .3) return; const k = span(t, this.a, this.a + .2), f = span(t, this.drop, this.cut), g = soft(span(t, this.off, this.off + .3)), w = f ? 0 : .05 * Math.sin(t * 5), c = at(-30, -184); const y = mix(mix(-190, -46, k), c[1] - 2, f * f) - 320 * g, q = t > this.cut ? .05 * Math.exp(-(t - this.cut) * 6) * Math.sin((t - this.cut) * 60) : 0; pin(x, [c[0], y], 1.2, 0, () => { x.rotate(w + q); this.axe(x); });
        const e = t - this.cut; if (e > 0 && e < .9) pin(x, [c[0] + 60 + 190 * e, c[1] - 30 - 330 * e + 900 * e * e], 1, e * 5, () => ink(x, P("M-62 26C-70 0 -50 -14 -40 -30C-20 -24 -4 -40 8 -52C26 -44 50 -46 74 -66C66 -40 74 -28 66 -12C80 0 78 16 70 26Z"), "#eceaf2"));
      },
    },
    // Sound Barrier: somebody found the mute button
    soundbarrier: {
      len: 4.7, must: 3.3, a: .5, mute: 2.5, un: 3.6,
      act(T, t, at) { const l = this.vol(t); if (t > this.a && t < this.mute) { T.jolt.x = l * 2.4 * Math.sin(t * 70); if (at(this.a + Math.floor((t - this.a) / .28) * .28)) { T.dip.v += 190; T.tail.v += 3; T.bit("note", [150 + 190 * (Math.sin(t * 7) + 1) / 1, 90], [90 * Math.sin(t * 11), -120], .7, "#9dff5a", 1 + l * .7); } } if (t > this.mute && t < this.un && at(this.mute + Math.floor((t - this.mute) / .28) * .28)) T.dip.v += 170; if (at(this.mute)) { T.jolt.v = 90; } if (at(this.un)) { T.jolt.v = 90; T.ear.v += 5; } },
      vol(t) { return t < this.mute ? soft(span(t, this.a, 2.3)) : 0; },
      pose(T, t, S) { const m = t > this.mute; const b = Math.abs(Math.sin((t - this.a) * 11.2)); S.high = t > .06 && t < this.un + .4; S.highL = false; S.big = t < this.mute + .05 ? .3 + .7 * b : 0; S.joy = m && t < this.un - .15; S.shy = t > this.un - .1 && t < this.un + .7; S.blink = 0; return { high: S.high, top: [180 + 8 * Math.sin(t * 11.2), -90 - 26 * b], R: S.high ? null : REST }; },
      over(T, x, h, S, t, R, at) {
        const l = this.vol(t), c = at(-20, -84); if (l) for (let i = 0; i < 4; i++) { const q = ((t * 1.7 + i / 4) % 1), r = 120 + (90 + 90 * l) * q; const d = new Path2D(); for (let j = 0; j <= 60; j++) { const a = Math.PI + Math.PI * j / 60, w = r + 7 * l * Math.sin(j * 1.05 + t * 40) * (j % 60 ? 1 : 0), p = [c[0] + w * 1.2 * Math.cos(a), c[1] + 54 + w * Math.sin(a)]; j ? d.lineTo(...p) : d.moveTo(...p); } x.save(); x.globalAlpha = (1 - q) * Math.min(1, l * 4); line(x, d, 15); line(x, d, 7, i % 2 ? "#9dff5a" : "#ffd84a"); x.restore(); }
        const z = soft(span(t, .4, .6)) * (1 - soft(span(t, 4.3, 4.5))); if (!z) return; const p = on(112, 58), m = t > this.mute, u = m ? 1 + .3 * Math.exp(-(t - this.mute) * 8) * Math.cos((t - this.mute) * 30) : 1; pin(x, p, z * u * .98, .17, () => { x.beginPath(); const e = new Path2D(); e.roundRect(-94, -30, 188, 60, 16); ink(x, e, "#1d2430", 6); ink(x, P("M-80 -9H-66L-50 -22V22L-66 9H-80Z"), m ? "#ff5a4a" : "#fff", 3.5); if (m) line(x, P("M-38 -10L-20 10M-20 -10L-38 10"), 7, "#ff5a4a"); else { for (const [i, r] of [10, 18].entries()) if (l * 3 > i) { const a = new Path2D(); a.arc(-46, 0, r, -.7, .7); line(x, a, 5, "#fff"); } } for (let i = 0; i < 8; i++) fill(x, P(`M${-10 + i * 12} ${12 - i * 3.4}h8V16h-8Z`), !m && l * 8 > i ? ["#5fe07a", "#5fe07a", "#5fe07a", "#c8e04a", "#ffd23a", "#ffa03a", "#ff6a3a", "#ff3a3a"][i] : "#414b5c"); });
      },
    },
    // Micro Missiles: she has the high score
    micromissiles: {
      len: 4.9, must: 3.4, a: .4, hits: [1.45, 1.8, 2.15], crown: 2.5, dive: 3.05, grab: 3.3, c: () => [86, 112],
      p(i, t) { const s = Math.floor(t / .3) % 4, d = [0, 12, 0, -12][s], g = [[46, 48], [140, 48], [46, 128], [140, 128]][i]; if (i < 3 || t < 2.2) return [g[0] + d, g[1]]; if (t < this.dive) return [140 + d, 170]; if (t < this.grab) return [mix(140, this.c()[0], span(t, this.dive, this.grab)), mix(170, this.c()[1] - 34, soft(span(t, this.dive, this.grab)))]; const q = t - this.grab; return [this.c()[0] - 20 * q - 150 * q * q, this.c()[1] - 34 - 20 * q - 90 * q * q]; },
      act(T, t, at) { this.hits.forEach((v, i) => { if (at(v)) { T.jolt.v = 90; const p = this.p(i, t); for (let k = 0; k < 6; k++) T.bit("spark", p, [150 * Math.cos(k * 1.05), 150 * Math.sin(k * 1.05)], .34, i > 1 ? "#7dff9a" : "#ff7ac8", 1.1); } }); if (at(this.crown)) { T.dip.v -= 260; } if (at(this.grab)) { T.ear.v += 12; T.jolt.v = 60; } },
      alien(x, k, f) { const m = k ? ["..#..#..", ".######.", "##.##.##", "########", f ? "#.#..#.#" : ".#.##.#.", f ? ".#....#." : "#......#"] : ["...##...", ".######.", "##.##.##", "########", f ? "..#..#.." : ".#.##.#.", f ? ".#.##.#." : "#.#..#.#"]; const d = new Path2D(); m.forEach((r, j) => [...r].forEach((c, i) => { if (c === "#") d.rect(-36 + i * 9, -27 + j * 9, 9.5, 9.5); })); line(x, d, 11); fill(x, d, k ? "#7dff9a" : "#ff7ac8"); },
      hat(x) { ink(x, P("M-34 14L-40 -20L-18 -4L0 -28L18 -4L40 -20L34 14Z"), "#ffd23a", 5.5); for (const m of [-18, 0, 18]) fill(x, oval(m, 5, 3.5), "#e24a7a"); },
      pose(T, t, S) { const w = t > this.crown && t < this.grab, l = t > this.grab && t < 4.7; S.high = t > .06 && t < .4 || w; S.big = t < .4 || w || l && t < 3.8 ? 1 : 0; S.glance = t > .4 && t < this.crown || l ? 1 : 0; S.cross = t > .5 && t < this.crown; S.joy = w; S.shy = l; S.blink = 0; return { high: S.high, top: [184, -92 - (w ? 10 * Math.abs(Math.sin(t * 10)) : 0)], R: S.high ? null : REST }; },
      over(T, x, h, S, t, R, at) {
        if (t < this.a || t > 4.75) return; const c = this.c(), f = Math.floor(t / .3) % 2; if (t > this.crown) { const z = soft(span(t, this.crown, this.crown + .14)) * (1 - soft(span(t, 4.6, 4.75))); pin(x, [c[0] + 4, c[1] + 26], z * (1.05 + (t < this.grab ? .05 * Math.sin(t * 16) : 0)), -.06, () => { x.font = "700 52px BuddyKeys, Rajdhani, sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.lineJoin = "round"; x.lineWidth = 14; x.strokeStyle = INK; x.strokeText("10000", 0, 0); x.fillStyle = t < this.grab && Math.floor(t * 6) % 2 ? "#ffd23a" : "#fff"; x.fillText("10000", 0, 0); if (t < this.grab) pin(x, [0, -44], 1, 0, () => this.hat(x)); }); }
        for (let i = 0; i < 4; i++) if (i === 3 || t < this.hits[i]) { const p = this.p(i, t); pin(x, p, soft(span(t, this.a + i * .1, this.a + .14 + i * .1)), i === 3 && t > this.grab ? .12 * Math.sin(t * 14) : 0, () => { this.alien(x, i > 1, f); if (i === 3 && t > this.grab) pin(x, [0, -44], 1, .1, () => this.hat(x)); }); }
        this.hits.forEach((v, i) => { const q = (t - v + .42) / .42; if (q < 0 || q > 1) return; const s = at(i % 2 ? 120 : -120, -150), e = this.p(i, v), u = [mix(s[0], e[0], .3), s[1] - 110], P2 = (k) => [(1 - k) ** 2 * s[0] + 2 * k * (1 - k) * u[0] + k * k * e[0], (1 - k) ** 2 * s[1] + 2 * k * (1 - k) * u[1] + k * k * e[1]], p = P2(q), b = P2(Math.max(0, q - .16)); line(x, path([b, p]), 13, "rgba(255,255,255,.75)"); pin(x, p, 1.5, Math.atan2(p[1] - b[1], p[0] - b[0]), () => { ink(x, P("M-16 -7H6L18 0L6 7H-16Z"), "#fff", 4); fill(x, P("M4 -6H6L17 0L6 6H4Z"), "#ff5aa8"); ink(x, P("M-16 -6L-24 -11V11L-16 6Z"), "#3a6ae0", 3); }); });
      },
    },

    // Water Dragon: she had pictured it a little bigger
    waterdragon: {
      len: 4.9, must: 3.4, a: .5, up: 1.0, sq: 2.2, sq2: 3.3, c: () => on(104, 104),
      act(T, t, at) { if (at(this.a)) T.jolt.v = 60; if (at(this.up)) { for (let i = 0; i < 7; i++) T.bit("drop", [this.c()[0], this.c()[1] - 40], [70 * (i - 3), -210 - 40 * (i % 2)], .5, "#7ad4ff", .9); T.jolt.v = 80; } for (const v of [this.sq, this.sq2]) { if (at(v + .14)) { T.ear.v += 9; T.dip.v += 130; } if (t > v + .1 && t < v + .6 && at(v + .1 + Math.floor((t - v - .1) / .06) * .06)) T.bit("drop", T.at2(-70, -70), [90 * Math.sin(t * 50), -120 - 60 * Math.cos(t * 70)], .4, "#7ad4ff", .8); } if (at(4.55)) for (let i = 0; i < 4; i++) T.bit("puff", [this.c()[0] + 22 * (i - 1.5), this.c()[1] - 20], [20 * (i - 1.5), -50], .3, "#cdefff", 1.3); },
      pose(T, t, S) { const w = t > this.sq + .12 && t < this.sq + .62 || t > this.sq2 + .12 && t < this.sq2 + .62; S.high = t > .06 && t < .5; S.big = t < .5 ? 1 : 0; S.glance = t > .5 && !w && t < 4.4 ? 1 : 0; S.joy = t > this.up + .3 && t < this.sq - .1; S.blink = w ? 1 : 0; S.shy = t > this.sq + .7 && t < this.sq2; S.bored = t > this.sq2 + .7 ? 1 : 0; return { high: S.high, R: S.high ? null : REST, L: t > .4 && t < 4.55 ? T.at2(-122, 8) : null, mouse: (m) => t > .46 && t < 4.6 ? hide(m) : m }; },
      over(T, x, h, S, t, R, at) {
        const c = this.c(), z = soft(span(t, this.a, this.a + .14)) * (1 - soft(span(t, 4.5, 4.62))); if (!z) return; const u = t > this.up ? 1 - Math.exp(-(t - this.up) * 9) * Math.cos((t - this.up) * 20) : 0, v = [this.sq, this.sq2].find((v) => t > v - .24 && t < v + .6), puff = v ? soft(span(t, v - .24, v)) * (1 - soft(span(t, v, v + .5))) : 0, sq = v && t > v;
        pin(x, c, z * 1.15, 0, () => { const e = new Path2D(); e.ellipse(0, -22, 44, 13, 0, 0, TAU); if (u > .02) { x.save(); const cl = new Path2D(); cl.rect(-120, -260, 260, 240); x.clip(cl); x.translate(0, 76 * (1 - u)); const s = 5 * Math.sin(t * 4); line(x, P(`M-6 0C-24 -20 ${14 + s} -34 ${-4 + s} -58`), 36 + 8 * puff); line(x, P(`M-6 0C-24 -20 ${14 + s} -34 ${-4 + s} -58`), 24 + 8 * puff, "#4fb0f0"); line(x, P(`M-12 -4C-24 -20 ${8 + s} -34 ${-10 + s} -54`), 7, "#c9ecff"); x.translate(s, -72); x.scale(1 + .2 * puff, 1 + .2 * puff); for (const m of [-1, 1]) line(x, P(`M${m * 12} -18C${m * 16} -32 ${m * 26} -32 ${m * 28} -42`), 12); for (const m of [-1, 1]) line(x, P(`M${m * 12} -18C${m * 16} -32 ${m * 26} -32 ${m * 28} -42`), 5, "#ffe08a"); ink(x, P("M-26 -4C-28 -28 24 -30 28 -6C44 -8 54 0 52 10C50 20 36 22 24 20C6 26 -24 22 -26 -4Z"), "#4fb0f0", 5.5); ink(x, oval(6, -10, 9.5), "#fff", 4); fill(x, oval(9, -10, 4.5), INK); fill(x, oval(-14, 4, 6, 4), "#ff9ac0"); fill(x, oval(46, 4, 2.5), INK); if (sq) ink(x, oval(48, 12, 6), "#1c4a7a", 4); else line(x, P("M30 14Q38 18 46 13"), 4); x.restore(); } ink(x, P("M-44 -22H44C44 8 26 22 0 22C-26 22 -44 8 -44 -22Z"), "#e24a5a", 6); line(x, P("M-34 -8Q0 6 34 -8"), 5, "#ffd9a0"); const f = new Path2D(); f.ellipse(0, -22, 44, 13, 0, 0, Math.PI); line(x, f, 5.5); if (u < .02) ink(x, e, "#6fc4ff", 5); });
        if (sq && t < v + .5) { const s = [c[0] + 62, c[1] - 74 - 8], e = at(-46, -66), q = span(t, v, v + .12), d = []; for (let i = 0; i <= 8; i++) { const k = i / 8 * q; d.push([mix(s[0], e[0], k), mix(s[1], e[1], k) - 26 * Math.sin(Math.PI * k)]); } line(x, path(d), 21); line(x, path(d), 11, "#6fc4ff"); line(x, path(d), 4, "#e6f8ff"); if (q === 1) pin(x, e, 1, t * 7, () => ink(x, star(26 + 4 * Math.sin(t * 50), 9, .6), "#a8e2ff", 4.5)); }
      },
    },
    // Slowing Sands: she has all the time in the world, and a bucket
    slowingsands: {
      len: 5.0, must: 3.5, a: .5, b1: 1.15, b2: 1.65, b3: 2.15, flag: 2.5, wave: 3.45, c: () => on(112, 116),
      act(T, t, at) { if (t > this.a && t < 1.1 && at(this.a + Math.floor((t - this.a) / .07) * .07)) T.bit("shard", [112 + 40 * Math.sin(t * 30), 40], [20 * Math.sin(t * 20), 100], .5, "#ffd98a", .5); for (const v of [this.b1, this.b2, this.b3]) if (at(v)) { T.jolt.v = 80; T.bit("puff", [this.c()[0], this.c()[1] - 10], [60, -20], .26, "#ffe9b8", .9); T.bit("puff", [this.c()[0], this.c()[1] - 10], [-60, -20], .26, "#ffe9b8", .9); } if (at(this.flag)) { T.dip.v -= 200; T.jolt.v = 50; } if (at(this.wave + .3)) { T.jolt.v = 160; T.ear.v += 8; for (let i = 0; i < 8; i++) T.bit("drop", [this.c()[0] + 24 * (i - 3.5), this.c()[1] - 40], [40 * (i - 3.5), -190], .5, "#7ad4ff", .9); } },
      tower(x, w, hh) { ink(x, P(`M${-w} 0L${-w * .86} ${-hh}H${-w * .5}V${-hh + 8}H${-w * .22}V${-hh}H${w * .22}V${-hh + 8}H${w * .5}V${-hh}H${w * .86}L${w} 0Z`), "#f3c976", 5.5); line(x, P(`M${-w * .6} ${-hh * .3}h7M${w * .3} ${-hh * .55}h7`), 3.5, "#c99a4a"); },
      pose(T, t, S) { S.high = t > .06 && t < .5; S.big = t < .5 ? 1 : 0; S.glance = t > .6 && t < this.flag ? 1 : 0; S.joy = t > this.flag && t < this.wave - .1; S.shy = t > this.wave && t < 4.7; S.blink = 0; return { high: S.high, R: S.high ? null : REST, L: t > .4 && t < 4.7 ? T.at2(-122, 8) : null, mouse: (m) => t > .46 && t < 4.74 ? hide(m) : m }; },
      over(T, x, h, S, t) {
        if (t < this.a || t > 4.74) return; const c = this.c(), z = 1 - soft(span(t, 4.6, 4.74)), g = soft(span(t, this.a, 1.1)) * z, w = span(t, this.wave + .28, this.wave + .5); x.save(); x.transform(U[0], U[1], V[0], V[1], A[0], A[1]); ink(x, oval(130, 90, 112 * g, 70 * g), "#ffdf9a", 5 * Math.min(1, g * 3)); if (g > .5) for (let i = 0; i < 3; i++) { const e = new Path2D(); e.ellipse(130, 90, (90 - 24 * i) * g, (54 - 15 * i) * g, 0, t * 1.2 + i, t * 1.2 + i + 1.6); line(x, e, 4, "#e8b85a"); } x.restore();
        const melt = 1 - .78 * w, bk = [[this.b1, -38, 22, 40], [this.b2, 40, 22, 40], [this.b3, 0, 30, 66]]; for (const [v, dx, a, b] of bk) if (t > v) pin(x, [c[0] + dx, c[1] - 6 + (dx ? 0 : 10)], z, 0, () => { x.scale(1 + .35 * w, melt); this.tower(x, a, b); if (!dx && w < .5) { fill(x, P("M-8 0V-14C-8 -24 8 -24 8 -14V0Z"), "#7a5a2a"); } });
        const now = bk.find(([v]) => t > v - .42 && t < v + .06); if (now) { const q = span(t, now[0] - .42, now[0]), y = -90 * (1 - q * q); pin(x, [c[0] + now[1], c[1] - 8 + y + (now[1] ? 0 : 10)], 1, 0, () => { ink(x, P(`M${-now[2] - 5} 4L${-now[2] * .8 - 3} ${-now[3] - 6}H${now[2] * .8 + 3}L${now[2] + 5} 4Z`), "#ff6a5a", 5.5); line(x, P(`M${-now[2]} -6H${now[2]}`), 5, "#ffd0c8"); }); }
        if (t > this.flag - .2) { const q = span(t, this.flag - .2, this.flag), f = [c[0] + 0, c[1] + 4 - 66 * melt - 60 * (1 - q * q) + 0]; pin(x, f, z, .7 * w, () => { line(x, P("M0 6V-46"), 9); line(x, P("M0 6V-46"), 3.5, "#fff"); ink(x, P(`M2 -46L36 ${-36 + 4 * Math.sin(t * 9)}L2 -24Z`), "#4fb8ff", 5); }); }
        const wv = t - this.wave; if (wv > 0 && wv < 1) { const k = wv < .4 ? soft(wv / .4) : 1 - soft((wv - .4) / .6), px = mix(-190, c[0] - 26, k), d = P(`M-60 420V${c[1] - 60}C${px - 30} ${c[1] - 80} ${px + 30} ${c[1] - 96} ${px + 60} ${c[1] - 58}C${px + 40} ${c[1] - 62} ${px + 30} ${c[1] - 48} ${px + 50} ${c[1] - 28}C${px + 70} ${c[1]} ${px + 90} ${c[1] + 20} ${px + 104} ${c[1] + 26}L${px + 60} 420Z`); x.save(); const cl = path([on(-60, -140), on(260, -140), on(260, 168), on(0, 168), [on(0, 168)[0] - 80, on(0, 168)[1]]], true); x.clip(cl); ink(x, d, "#5fb8f0", 6); line(x, P(`M-60 ${c[1] - 34}C${px - 40} ${c[1] - 50} ${px} ${c[1] - 56} ${px + 26} ${c[1] - 48}M-60 ${c[1] - 4}C${px - 40} ${c[1] - 20} ${px + 10} ${c[1] - 20} ${px + 40} ${c[1] + 4}`), 7, "#e6f8ff"); x.restore(); }
      },
    },
    // Furnace Blast: his stomach, but useful
    furnaceblast: {
      len: 5.0, must: 3.5, a: .45, blow: 1.0, flip: 1.95, blow2: 2.55, eat: 3.55, c: () => on(100, 100),
      act(T, t, at) { const b = this.fire(t); if (b) { T.jolt.x = 1.1 * Math.sin(t * 80); if (at(this.blow + Math.floor((t - this.blow) / .1) * .1)) T.bit("puff", [this.c()[0] + 20 * Math.sin(t * 30), this.c()[1] - 40], [10, -80], .4, "#d8d2cc", .8); } if (at(this.blow)) T.dip.v += 160; if (at(this.flip)) T.jolt.v = 60; if (at(this.flip + .5)) T.jolt.v = 100; if (t > this.blow2 + .7 && t < this.eat && at(this.eat - .24) || at(this.eat - .1)) T.bit("puff", [this.c()[0], this.c()[1] - 40], [10, -90], .5, "#4a4446", 1.4); if (at(this.eat + .22)) { T.dip.v += 260; T.ear.v += 8; } },
      fire(t) { return (t > this.blow && t < this.blow + .8) || (t > this.blow2 && t < this.blow2 + .7); },
      steak(x, k) { if (k === 2) { ink(x, P("M-48 0C-54 -18 -34 -20 -26 -30C-12 -24 -4 -36 10 -28C20 -34 34 -24 38 -16C54 -14 52 8 42 12C30 24 14 16 4 20C-14 26 -22 16 -34 16C-46 16 -48 8 -48 0Z"), "#2a2426", 5.5); line(x, P("M-30 -8l12 8l-6 10M8 -16l6 12l14 2M-2 6l12 6"), 3.5, "#ff7a2a"); fill(x, oval(-22, -17, 6, 3, -.4), "#5a5054"); return; } const c = k === 0 ? ["#e8647a", "#f8a8b0"] : ["#8a4a2e", "#c98a5a"]; ink(x, P("M-50 -4C-54 -26 -24 -32 0 -26C20 -34 52 -26 52 -4C52 16 28 20 6 16C-16 26 -46 18 -50 -4Z"), "#f3dcc0", 5.5); fill(x, P("M-41 -4C-44 -20 -22 -24 0 -18C20 -26 43 -20 43 -4C43 9 26 12 6 8C-14 17 -38 12 -41 -4Z"), c[0]); if (k) line(x, P("M-26 -14L-14 8M-4 -14L8 6M18 -16L30 4"), 5, "#4a2416"); ink(x, oval(-8, -4, 9, 7), "#fff", 4); fill(x, oval(-8, -4, 3.5, 2.6), "#e8b0a0"); },
      pose(T, t, S) { const f = this.fire(t), e = t > this.eat - .3 && t < this.eat + .22, m = t > this.eat + .22 && t < 4.6; S.high = t > .06 && t < .45 || t > this.flip - .1 && t < this.flip + .3; S.big = f || t < .4 || e ? 1 : 0; S.glance = t > .5 && !f && t < this.eat - .3 ? 1 : 0; S.joy = m; S.blink = m && Math.sin(t * 20) > 0 ? 0 : 0; return { high: S.high, R: S.high ? null : [REST[0], REST[1]], L: t > .3 && t < 4.7 ? T.at2(-126, 6) : null, mouse: (m2) => t > .36 && t < 4.76 ? hide(m2) : m2 }; },
      over(T, x, h, S, t, R, at) {
        const c = this.c(), z = soft(span(t, .36, .5)) * (1 - soft(span(t, 4.62, 4.76))); if (!z) return; pin(x, [c[0], c[1] + 8], z, .17, () => { ink(x, oval(0, 4, 84, 30), "#4a4f5a", 6); ink(x, oval(0, -1, 72, 23), "#2c3038", 5); for (const i of [-40, -14, 12, 38]) line(x, P(`M${i - 6} -18L${i + 8} 16`), 4.5, "#6b7280"); });
        const mth = at(-44, -14); if (this.fire(t)) { const e = [c[0] + 6, c[1] - 6], n = Math.floor(t * 20); for (const [w, col] of [[58, INK], [48, "#ff6a1e"], [30, "#ffb52a"], [13, "#fff3b0"]]) { const d = [], b = []; for (let i = 0; i <= 6; i++) { const k = i / 6, p = [mix(mth[0], e[0], k), mix(mth[1], e[1], k) - 18 * Math.sin(Math.PI * k)], hw = w * (.3 + .7 * k) * .8 + (i && col !== INK ? 4 : i ? 4 : 0) * Math.sin(n * 2.1 + i * 2); d.push([p[0] - hw * .5, p[1] - hw * .62]); b.push([p[0] + hw * .4, p[1] + hw * .5]); } fill(x, path([...d, [e[0] - w, e[1] + 4], ...b.reverse()], true), col); } }
        const f = span(t, this.flip, this.flip + .5), e = span(t, this.eat, this.eat + .22); if (t > this.a && e < 1) { const y = -110 * Math.sin(Math.PI * f), s0 = soft(span(t, this.a, this.a + .16)), side = t < this.blow + .4 ? 0 : t < this.blow2 + .45 ? 1 : 2, r = f && f < 1 ? Math.cos(f * Math.PI * 3) : 1, p = [mix(c[0], mth[0] + 6, e), mix(c[1] + y, mth[1] - 2, e) - 40 * Math.sin(Math.PI * e)]; pin(x, p, z * s0 * (1 - .55 * e), .08, () => { x.scale(1, f && f < 1 ? Math.sign(r) * Math.max(.16, Math.abs(r)) : 1); this.steak(x, side); }); }
        if (t > this.eat + .24 && t < 4.6) { const k = Math.sin(t * 22); pin(x, at(-44, -10), 1, 0, () => { ink(x, oval(0, 0, 40, 17 + 4 * k), "#b84a30", 5.5); line(x, P(`M-24 ${2 * k}Q0 ${10 + 4 * k} 24 ${2 * k}`), 5.5); }); for (const m of [-1, 1]) { const q = at(-41 + m * 58, -30); pin(x, q, 1, 0, () => ink(x, P(`M${m * -14} 12C${m * 2} 14 ${m * 26} 4 ${m * 26} -22C${m * 38} 8 ${m * 20} 32 ${m * -12} 26Z`), "#efe2c4", 5.5)); } }
        if (t > this.flip - .3 && t < this.flip + .4) { const q = soft(span(t, this.flip - .3, this.flip - .05)) * (1 - soft(span(t, this.flip + .2, this.flip + .4))); pin(x, [c[0] + 80, c[1] + 12 - (t > this.flip && t < this.flip + .14 ? 30 : 0)], q, .5, () => { line(x, P("M10 0L96 26"), 17); line(x, P("M10 0L96 26"), 8, "#6b4a34"); ink(x, P("M-44 -18L14 -14V12L-46 12Z"), "#c9ced8", 5.5); line(x, P("M-32 -8V4M-18 -8V4M-4 -7V4"), 4); }); }
      },
    },
    // Lava Wave: surf's up
    lavawave: {
      len: 5.0, must: 3.5, a: .5, end: 3.35, slip: 1.95, land: 2.95, bonk: 3.3, c: () => on(112, 96),
      act(T, t, at) { if (at(this.a)) { T.jolt.v = 200; } if (t > this.a && t < this.end) { T.jolt.x = .5 * Math.sin(t * 50); if (at(this.a + Math.floor((t - this.a) / .1) * .1)) T.bit("spark", [this.x(t) - 66, this.g(this.x(t)) - 70], [-90, -130], .4, "#ffb03a", .8); } if (at(this.slip)) T.ear.v += 5; if (at(this.land)) { T.jolt.v = 240; T.ear.v += 6; for (const m of [-1, 1]) T.bit("puff", this.c(), [m * 90, -20], .3, "#fff", 1.2); } if (at(this.bonk)) { T.jolt.v = 90; T.bit("bigstar", [this.c()[0], this.c()[1] - 92], [0, 0], .24, "#ffe27a", 1.5); } if (at(3.55)) T.dip.v -= 200; if (at(4.6)) for (let i = 0; i < 4; i++) T.bit("puff", [this.c()[0] + 24 * (i - 1.5), this.c()[1] - 30], [0, -50], .3, "#ffb03a", 1.4); },
      x(t) { return mix(740, -300, span(t, this.a, this.end)); }, g(a) { return A[1] + (a - A[0]) * U[1] / U[0] + 112; },
      board(x) { ink(x, P("M-74 0C-60 -12 50 -12 70 -2C50 12 -56 12 -74 0Z"), "#4fc8e8", 5.5); line(x, P("M-50 0H46"), 4.5, "#fff"); },
      dude(x, t, m2) { for (const m of [-1, 1]) { const y = m2 === 1 ? -26 : m2 === 2 ? 18 : -4 + 12 * Math.sin(t * 7 + m); line(x, P(`M${m * 20} 0L${m * 46} ${y}`), 15); line(x, P(`M${m * 20} 0L${m * 46} ${y}`), 7, "#6b4a3a"); line(x, P(`M${m * 9} 22L${m * 15} 42`), 13); line(x, P(`M${m * 9} 22L${m * 15} 42`), 5, "#6b4a3a"); } HEROES.ragnaros.flame(x, .5, "#ff9a2a", "#ffe27a"); ink(x, oval(0, 4, 25, 22), "#6b4a3a", 5.5); if (m2 === 2) { for (const m of [-9, 9]) line(x, P(`M${m - 5} -5l10 9m0 -9l-10 9`), 4, "#ffc02a"); line(x, P("M-7 15Q0 9 7 15"), 4.5, "#ffc02a"); } else { fill(x, P("M-19 -7H19L15 5H3L0 0L-3 5H-15Z"), INK); line(x, P("M-13 -3L-8 -3M6 -3L11 -3"), 3, "#ffc02a"); if (m2 === 1) fill(x, oval(0, 15, 6, 7), "#ffc02a"); else line(x, P("M-9 12Q0 20 9 12"), 4.5, "#ffc02a"); } },
      pose(T, t, S) { const w = this.x(t); S.high = t > .06 && t < .5 || t > 3.6 && t < 4.5; S.big = t < .5 || t > 3.6 && t < 4.4 ? 1 : 0; S.glance = t > .5 && t < 3.5 ? (t < this.slip && w > 330 ? -1 : 1) : 0; S.joy = t > 3.55 && t < 4.7; S.blink = 0; S.shy = t > this.slip + .2 && t < 3.4; return { high: S.high, top: [184, -90 - (t > 2 ? 9 * Math.abs(Math.sin(t * 9)) : 0)], R: S.high ? null : REST, L: t > 2.5 && t < 4.6 ? T.at2(-122, 8) : null, mouse: (m) => t > 2.6 && t < 4.64 ? hide(m) : m }; },
      over(T, x, h, S, t) {
        if (t > this.a && t < this.end + .05) edged(T, x, (x) => { const X = this.x(t), G = (a) => this.g(a), cr = G(X) - 84, w = 4 * Math.sin(t * 9), top = (n) => `M${X - 92} ${cr + 26 + w}C${X - 80} ${cr - 10} ${X - 34} ${cr - 24} ${X + 8} ${cr - 4}C${X + 70} ${cr + 26} ${X + 130} ${G(X + 170) - 40} ${X + 200} ${G(X + 200) - 22}`; const wave = P(`${top()}C${X + 226} ${G(X + 226) - 12} ${X + 226} ${G(X + 220) + 14} ${X + 196} ${G(X + 196) + 14}L${X - 60} ${G(X - 60) + 18}C${X - 88} ${G(X - 88) + 16} ${X - 86} ${G(X) - 12} ${X - 60} ${G(X) - 16}C${X - 34} ${G(X) - 22} ${X - 56} ${cr + 40} ${X - 92} ${cr + 26 + w}Z`);
          ink(x, wave, "#ff6a1e", 7); x.save(); x.clip(wave); line(x, P(top()), 24, "#ffc02a"); line(x, P(`M${X - 34} ${G(X) - 6}C${X - 2} ${cr + 54} ${X + 50} ${cr + 56} ${X + 130} ${G(X + 130) - 4}`), 7, "#ffd84a"); for (const [a, b, q] of [[-4, 60, 8], [46, 48, 6], [92, 74, 7], [146, 84, 5]]) fill(x, oval(X + a, cr + b + 3 * Math.sin(t * 8 + a), q), "#43302c"); x.restore(); for (let i = 0; i < 5; i++) ink(x, oval(X - 90 + 15 * i, cr + 27 + w - 11 * i + 4 * Math.sin(t * 14 + i * 2), 9 - i), "#ffe27a", 4.5);
          if (t < this.slip) pin(x, [X + 30, cr - 4 + 5 * Math.sin(t * 6)], 1.05, .3 + .1 * Math.sin(t * 5), () => { this.board(x); x.translate(2, -48); x.rotate(-.24 + .12 * Math.sin(t * 7)); this.dude(x, t, 0); }); });
        if (t < this.slip || t > 4.64) return; const c = this.c(), s = [this.x(this.slip) + 32, this.g(this.x(this.slip)) - 140], q = span(t, this.slip, this.land), b = span(t, this.slip, this.bonk), z = 1 - soft(span(t, 4.54, 4.64)), hit = t > this.bonk; pin(x, [mix(s[0], c[0], q), mix(s[1], c[1] - 40, q) - 150 * Math.sin(Math.PI * q)], 1.15 * z, q < 1 ? q * TAU * 2 : hit ? .12 * Math.sin(t * 5) : 0, () => { x.translate(0, hit ? 6 : 0); this.dude(x, t, q < 1 ? 1 : 2); });
        const top2 = [c[0], c[1] - 84], after = t - this.bonk; pin(x, b < 1 ? [mix(s[0] - 20, top2[0], b), mix(s[1] + 40, top2[1], b) - 260 * Math.sin(Math.PI * b)] : [top2[0] + 60 * soft(Math.min(1, after * 3)), top2[1] - 40 * Math.sin(Math.PI * Math.min(1, after * 3)) + 82 * soft(Math.min(1, after * 3))], 1.05 * z, b < 1 ? -b * 11 : .17 + .4 * (1 - Math.min(1, after * 3)), () => this.board(x));
      },
    },

    // Combustion: make a wish
    combustion: {
      len: 5.0, must: 3.5, a: .5, lit: [1.15, 1.35, 1.55, 1.75, 1.95], blow: [2.6, 3.15], c: () => on(110, 110),
      act(T, t, at) { if (at(this.a + .16)) { T.jolt.v = 150; for (const m of [-1, 1]) T.bit("puff", [this.c()[0] + m * 70, this.c()[1]], [m * 60, -20], .28, "#fff", 1); } if (at(2.1)) T.dip.v -= 200; for (const v of this.blow) { if (at(v - .3)) T.dip.v -= 180; if (at(v)) { T.dip.v += 300; T.ear.v += 5; } } },
      pose(T, t, S) { const b = this.blow.some((v) => t > v - .3 && t < v + .4); S.high = t > .06 && t < .5; S.big = t < .5 ? 1 : 0; S.glance = t > .6 && t < 2 ? 1 : 0; S.joy = t > 2.05 && t < 2.35; S.blink = this.blow.some((v) => t > v && t < v + .35) ? 1 : 0; S.shy = t > 3.65 && t < 4.6; return { high: S.high, R: S.high ? null : REST, L: t > .4 && t < 4.65 ? (t > 1.0 && t < 2.1 ? T.at2(-124, -8) : T.at2(-124, 6)) : null, mouse: (m) => t > .46 && t < 4.7 ? hide(m) : m }; },
      fog(t) { return Math.min(1, .5 * soft(span(t, this.blow[0], this.blow[0] + .3)) + .5 * soft(span(t, this.blow[1], this.blow[1] + .3))) * (1 - soft(span(t, 4.3, 4.7))); },
      over(T, x, h, S, t, R, at) {
        const f = this.fog(t); if (f) { x.save(); T.mine2?.(); const p = [[-122, -68], [-122, -106], [-90, -132], [-40, -132], [12, -132], [46, -106], [44, -68], [30, -58], [-100, -58]].map(([a, b]) => at(a, b)); const d = path(p, true); x.globalAlpha = .88 * f; x.beginPath(); x.clip(d); fill(x, d, "#dfe9f2"); for (const [a, b, r] of [[-100, -100, 26], [-50, -84, 34], [10, -100, 28]]) { const q = at(a, b); fill(x, oval(q[0], q[1], r), "#f4f9fd"); } x.globalAlpha = f; for (const [a, b] of [[-92, -92], [0, -90]]) { const q = at(a, b); fill(x, oval(q[0], q[1], 9), "rgba(255,160,60,.75)"); } for (const [a, l] of [[-70, 24], [-20, 32], [26, 18]]) { const q = at(a, -126), e = at(a - 2, -126 + l * Math.min(1, (t - 2.6) * .8)); line(x, path([q, e]), 6, "#a9bccb"); } x.restore(); }
        const k = span(t, this.a, this.a + .16); if (!k || t > 4.7) return; const c = this.c(), z = 1 - soft(span(t, 4.56, 4.7)); pin(x, [c[0], c[1] - 200 * (1 - k * k)], z * 1.05, 0, () => { ink(x, oval(0, 12, 84, 20), "#e9edf2", 5.5); ink(x, P("M-64 -36V8C-64 26 64 26 64 8V-36Z"), "#f7d3dc", 6); ink(x, P("M-64 -36C-64 -58 64 -58 64 -36C64 -24 58 -12 50 -12C42 -12 44 -24 34 -24C24 -24 26 -4 14 -4C4 -4 6 -22 -6 -22C-18 -22 -14 -8 -26 -8C-38 -8 -34 -22 -44 -22C-54 -22 -50 -14 -56 -14C-62 -14 -64 -26 -64 -36Z"), "#fff", 5.5); for (const [i, a] of [-44, -22, 0, 22, 44].entries()) { const y = -44 + (i % 2 ? 6 : 0); ink(x, P(`M${a - 5} ${y}V${y - 28}H${a + 5}V${y}Z`), ["#ff7a8a", "#7ac8ff", "#ffd24a", "#9ae07a", "#c8a0ff"][i], 4); if (t > this.lit[i]) { const w = this.blow.some((v) => t > v && t < v + .4) ? -.0 : 0; pin(x, [a, y - 36], 1.05 * soft(span(t, this.lit[i], this.lit[i] + .1)), .1 * Math.sin(t * 16 + i) + w, () => { glow(x, "#ffb03a", () => ink(x, P("M-7 6C-9 -4 -3 -8 0 -18C5 -8 9 -4 7 6C4 11 -4 11 -7 6Z"), "#ffb03a", 3.5)); fill(x, P("M-3 6C-4 0 0 -2 1 -7C4 -2 4 2 3 6Z"), "#fff3b0"); }); } } });
        if (t > 1.0 && t < 2.1) { const i = clamp((t - 1.15) / .2, 0, 4), g = [c[0] + 62 + 6 * i, c[1] - 134], e = [c[0] + (-44 + 22 * i) * 1.05, c[1] - 88], q = soft(span(t, 1.0, 1.12)) * (1 - soft(span(t, 2.0, 2.1))); pin(x, g, q, 0, () => { const d = path([[-14, 0], [e[0] - g[0], e[1] - g[1]]]); if (t > 1.1 && t < 2.0) { line(x, d, 14); line(x, d, 8, "#ff8a1e"); line(x, d, 3, "#fff3b0"); } ink(x, P("M-20 -12H34V12H-20Z"), "#8b95a3", 5.5); fill(x, P("M-16 -8H26V-2H-16Z"), "#c8d0dc"); }); }
      },
    },
    // RIP-Tire: it wants a bit of air
    riptire: {
      len: 4.8, must: 3.3, a: .5, p: [1.3, 1.65, 2.0, 2.35], boom: 2.95, c: () => on(104, 118),
      act(T, t, at) { if (at(this.a + .2)) { T.jolt.v = 90; } for (const v of this.p) if (at(v)) { T.dip.v += 200; T.jolt.v = 70; } if (t > 2.45 && t < this.boom) T.jolt.x = 1.6 * Math.sin(t * 90); if (at(this.boom)) { T.jolt.v = 640; T.hop.v = -420; T.ear.v += 14; const c = this.c(); for (let i = 0; i < 12; i++) T.bit("puff", [c[0], c[1] - 60], [260 * Math.cos(i * .53), 210 * Math.sin(i * .53)], .5, i % 3 ? "#fff" : "#ffb03a", 2.1); for (let i = 0; i < 8; i++) T.bit("shard", [c[0], c[1] - 60], [190 * Math.cos(i * .8), -260 - 60 * Math.sin(i * 2)], .8, "#33363f", 1.2); T.bit("bigstar", [c[0], c[1] - 60], [0, 0], .26, "#ffe27a", 4.2); } },
      size(t) { let s = .0; this.p.forEach((v) => { if (t > v) s += .25 * (1 - Math.exp(-(t - v) * 16) * Math.cos((t - v) * 26)); }); return s; },
      pose(T, t, S) { const pm = t > 1.0 && t < 2.6, d = this.p.some((v) => t > v - .16 && t < v + .04); S.high = t > .06 && t < .5 || t > this.boom + .2 && t < 4.2; S.big = t < .5 || t > this.boom + .1 && t < 4.2 ? 1 : 0; S.glance = t > .6 && t < 2.45 ? 1 : 0; S.shy = t > 2.45 && t < this.boom + .06; S.joy = t > this.boom + .2; S.blink = 0; return { high: S.high, top: [184, -92 - (t > this.boom ? 10 * Math.abs(Math.sin(t * 11)) : 0)], R: S.high ? null : pm ? [REST[0] + 6, REST[1] - (d ? 0 : 40)] : REST, L: t > .4 && t < 4.4 ? T.at2(-124, 8) : null, mouse: (m) => t > .46 && t < 4.46 ? hide(m) : m }; },
      over(T, x, h, S, t, R) {
        const c = this.c(), pump = t > .85 && t < this.boom ? soft(span(t, .85, 1.0)) : 0; if (pump) { const b = [REST[0] + 6, REST[1] + 66], hy = R?.p ? R.p[1] : REST[1]; const hose = P(`M${b[0] - 10} ${b[1] - 2}C${b[0] - 70} ${b[1] + 40} ${c[0] + 130} ${c[1] + 40} ${c[0] + 50} ${c[1] - 10}`); x.save(); x.globalAlpha = pump; line(x, hose, 13); line(x, hose, 5.5, "#c8432e"); line(x, P(`M${b[0]} ${b[1]}V${hy}`), 13); line(x, P(`M${b[0]} ${b[1]}V${hy}`), 5.5, "#c8ced8"); ink(x, P(`M${b[0] - 14} ${b[1] - 44}H${b[0] + 14}V${b[1]}H${b[0] - 14}Z`), "#ffc02a", 5.5); ink(x, P(`M${b[0] - 30} ${b[1] - 2}H${b[0] + 30}V${b[1] + 9}H${b[0] - 30}Z`), "#5a6270", 5); line(x, P(`M${b[0] - 32} ${hy - 6}H${b[0] + 32}`), 19); line(x, P(`M${b[0] - 32} ${hy - 6}H${b[0] + 32}`), 10, "#5a6270"); x.restore(); if (R?.p) fist(x, h, [R.p[0], R.p[1] - 6], 24); }
        if (t < this.a || t > this.boom) return; const k = span(t, this.a, this.a + .2), s = this.size(t), sh = t > 2.45 ? 3 * Math.sin(t * 100) : 0, W2 = 1 + .38 * (1 - s) * (1 - s) + .32 * Math.max(0, s - .75), HH = .34 + .66 * Math.min(1, s * 1.2) + .3 * Math.max(0, s - .75); pin(x, [c[0] + sh, c[1] + 10 - 260 * (1 - k * k)], 1, 0, () => { x.scale(W2, HH); x.translate(0, -54); for (let i = 0; i < 12; i++) { const a = i * TAU / 12 + .13; ink(x, path([[52 * Math.cos(a - .13), 52 * Math.sin(a - .13)], [70 * Math.cos(a), 70 * Math.sin(a)], [52 * Math.cos(a + .13), 52 * Math.sin(a + .13)]], true), "#aeb7c4", 4.5); } ink(x, oval(0, 0, 54), "#33363f", 6); line(x, oval(0, 0, 43), 4.5, "#5a5f6b"); ink(x, oval(0, 0, 29), "#e0a63a", 5.5); for (const m of [-10, 10]) { ink(x, oval(m, -5, 7), "#fff", 3.5); fill(x, oval(m, -4, s > .9 ? 1.8 : 3), INK); } line(x, P(s > .9 ? "M-9 12Q0 7 9 12" : s < .2 ? "M-10 13Q0 8 10 13" : "M-10 8Q0 17 10 8"), 4.5); });
      },
    },
    // Cleansing Flame: warm air, low setting
    cleansingflame: {
      len: 5.0, must: 3.5, a: .5, blow: 1.35, fluff: 2.75, hug: 3.3, c: () => on(98, 110),
      act(T, t, at) { if (at(this.a + .2)) { T.jolt.v = 90; for (let i = 0; i < 5; i++) T.bit("drop", [this.c()[0], this.c()[1] - 20], [60 * (i - 2), -140], .4, "#8fd0f0", .8); } if (t > .8 && t < this.blow && at(.8 + Math.floor((t - .8) / .14) * .14)) T.bit("drop", [this.c()[0] + 34 * Math.sin(t * 30), this.c()[1] - 50], [40 * Math.sin(t * 40), -40], .35, "#8fd0f0", .7); if (at(this.blow)) T.dip.v += 120; if (at(this.fluff)) { T.jolt.v = 100; T.bit("ting", [this.c()[0] + 40, this.c()[1] - 90], [0, 0], .25, "#fff", 1.2); T.dip.v -= 160; } if (at(4.6)) for (let i = 0; i < 5; i++) T.bit("puff", [this.c()[0] + 26 * (i - 2), this.c()[1] - 30], [20 * (i - 2), -50], .3, "#ffd0c0", 1.5); },
      pose(T, t, S) { const b = t > this.blow && t < this.fluff; S.high = t > .06 && t < .5; S.big = t < .5 ? 1 : b ? .5 : 0; S.glance = t > .6 && t < this.fluff ? 1 : 0; S.joy = t > this.fluff + .1 && t < 4.6; S.shy = t > .75 && t < this.blow - .1; S.blink = b ? 1 : 0; return { high: S.high, R: S.high ? null : REST, L: t > .4 && t < 4.6 ? T.at2(-122, 8) : null, mouse: (m) => t > .46 && t < 4.66 ? hide(m) : m }; },
      over(T, x, h, S, t, R, at) {
        if (t < this.a || t > 4.66) return; const c = this.c(), k = span(t, this.a, this.a + .2), z = 1 - soft(span(t, 4.54, 4.66)), dry = span(t, this.blow + .2, this.fluff), pf = t > this.fluff ? 1 - Math.exp(-(t - this.fluff) * 12) * Math.cos((t - this.fluff) * 28) : 0, shiv = t < this.blow ? 2 * Math.sin(t * 80) : t < this.fluff ? 1.5 * Math.sin(t * 60) : 0, puff = .75 * dry * .4 + pf * .7;
        if (t < this.fluff) { const q = 1 - dry; pin(x, [c[0], c[1] + 6], q, .17, () => { ink(x, oval(0, 0, 62, 17), "#8fd0f0", 5); fill(x, oval(-20, -4, 14, 4), "#e6f8ff"); }); }
        if (t > this.blow && t < this.fluff) { const m = at(-46, -30), e = [c[0] + 24, c[1] - 46]; for (let i = 0; i < 7; i++) { const q = (t * 2.2 + i / 7) % 1, r = 9 + 24 * q; x.save(); x.globalAlpha = Math.min(1, (1 - q) * 2.4) * Math.min(1, q * 6); fill(x, oval(mix(m[0], e[0], q), mix(m[1], e[1], q) + 8 * Math.sin(i * 2.6 + t * 9) * q, r), ["#ffb36a", "#ffd9a0", "#ff9a7a"][i % 3]); x.restore(); } }
        pin(x, [c[0] + shiv, c[1] + 4 - 240 * (1 - k * k)], z * 1.05, t > this.hug ? .05 * Math.sin(t * 7) : 0, () => {
          for (const m of [-1, 1]) turn(x, m * 34, -46, m * (.3 + .3 * pf * Math.abs(Math.sin(t * 9))), () => ink(x, P(pf ? `M0 0L${m * 40} -34L${m * 34} -10L${m * 48} 0L${m * 30} 8L${m * 26} 22Z` : `M0 0L${m * 18} 20L${m * 8} 24L${m * 10} 42L${m * -4} 34Z`), "#a8202c", 5)); line(x, P("M34 -4C56 0 62 -14 70 -22"), 18); line(x, P("M34 -4C56 0 62 -14 70 -22"), 9, "#d8323c");
          const n = 22, d = new Path2D(); for (let i = 0; i <= n * 2; i++) { const a = i * Math.PI / n, r = i % 2 ? 1 + .22 * puff : 1; const X = (42 + 14 * puff) * r * Math.cos(a), Y = -40 + (40 + 13 * puff) * r * Math.sin(a) - 8 * puff; const y2 = Math.min(Y, 4); i ? d.lineTo(X, y2) : d.moveTo(X, y2); } d.closePath(); ink(x, d, pf ? "#f0525a" : "#d8323c", 5.5); fill(x, oval(0, -22, 24 + 8 * puff, 20), "#ffc9a8");
          for (const m of [-1, 1]) ink(x, P(`M${m * 16} ${-78 - 14 * puff}L${m * 28} ${-100 - 14 * puff}L${m * 32} ${-70 - 12 * puff}Z`), "#ffd23a", 4.5); const happy = t > this.fluff + .1; for (const m of [-15, 15]) { if (happy) line(x, P(`M${m - 9} -50Q${m} -62 ${m + 9} -50`), 5.5); else { ink(x, oval(m, -54, 11), "#fff", 4.5); fill(x, oval(m, -52, 5), INK); } } line(x, P(happy ? "M-10 -38Q0 -28 10 -38" : "M-10 -34Q-4 -40 0 -35Q5 -30 10 -36"), 5); if (happy) for (const m of [-28, 28]) fill(x, oval(m, -42, 7, 4.5), "#ff9ab0"); if (!pf) { line(x, P(`M-30 -66l-6 14M30 -64l6 14`), 5, "#8fd0f0"); } });
        if (t > this.hug) for (const [i, v] of [0, .5].entries()) { const g = (t * .8 + v) % 1; pin(x, [c[0] + 60 + 16 * i, c[1] - 110 - 60 * g], ((1 - g) * .8 + .1) * z, 0, () => ink(x, P("M0 16C-26 -2 -14 -22 0 -10C14 -22 26 -2 0 16Z"), "#ff7a9a", 5)); }
      },
    },
    // Counter-Strike: any moment now
    counterstrike: {
      len: 5.0, must: 3.6, a: .45, land: 3.3, boom: 3.42,
      act(T, t, at) { if (at(this.a)) T.jolt.v = 120; if (at(this.boom)) { T.jolt.v = 640; T.ear.v += 12; T.dip.v -= 300; for (let i = 0; i < 12; i++) T.bit("spark", T.at2(-60, -80), [330 * Math.cos(i * .53), 260 * Math.sin(i * .53)], .5, "#ff4a4a", 1.2); for (let i = 0; i < 8; i++) T.bit("puff", T.at2(-60, -80), [260 * Math.cos(i * .8), 200 * Math.sin(i * .8)], .45, "#ff9a9a", 1.6); } if (t > 1.6 && t < 2.6 && at(1.6 + Math.floor((t - 1.6) / .2) * .2)) T.dip.v += 50; },
      pose(T, t, S) { const w = t > this.a && t < this.boom, tap = t > 1.6 && t < 2.7; S.high = t > .06 && t < 1.5 || t > this.boom && t < 4.0; S.big = t < .4 || t > this.boom && t < 4.1 ? 1 : 0; S.cross = t < 1.5; S.bored = tap ? 1 : 0; S.glance = t > 1.0 && t < 1.3 ? 1 : t > 1.3 && t < 1.6 ? -1 : t > 2.7 && t < this.land ? 1 : 0; S.joy = t > 4.1; S.blink = t > 2.2 && t < 2.34 ? 1 : 0; return { high: S.high, R: S.high ? null : [REST[0], REST[1] - (tap ? 14 * Math.max(0, Math.sin(t * 15.7)) : 0)] }; },
      over(T, x, h, S, t, R, at) {
        const c = at(-22, -84), k = soft(span(t, this.a, this.a + .25)) * (1 - span(t, this.boom, this.boom + .16)); if (k) { const e = []; for (let i = 0; i < 6; i++) { const a = -Math.PI / 2 + i * TAU / 6 + .08 * Math.sin(t * 2); e.push([c[0] + 206 * k * Math.cos(a), c[1] + 4 + 158 * k * Math.sin(a)]); } x.save(); above(x, () => { const d = path(e, true); x.save(); x.globalAlpha = .16 + .06 * Math.sin(t * 7); fill(x, d, "#ff3a3a"); x.restore(); glow(x, "#ff3a3a", () => line(x, d, 7, "#ff5a5a")); line(x, d, 2.5, "#ffd0d0"); }); x.restore(); }
        if (t > 2.4 && t < this.boom) { const q = span(t, 2.4, this.land), p = [mix(-30, c[0] - 108, soft(q)), mix(40, c[1] - 10, q) + 34 * Math.sin(q * 9) * (1 - q)]; pin(x, p, 1.25, .5 * Math.sin(q * 9 + 1) * (1 - q * .6), () => { ink(x, P("M-34 6C-18 -16 14 -18 34 -2C14 14 -14 18 -34 6Z"), "#fff", 5); line(x, P("M-44 10C-20 2 6 -4 30 -3M-10 0L-16 -10M4 -3L-1 -13M-6 1L-2 11M8 -2L13 8"), 3.2, "#8f97a4"); }); }
        const b = t - this.boom; if (b > 0 && b < .5) { x.save(); x.globalAlpha = 1 - b * 2; const d = new Path2D(); d.ellipse(c[0], c[1], 130 + 420 * b, 100 + 320 * b, 0, 0, TAU); line(x, d, 26 * (1 - b)); line(x, d, 15 * (1 - b), "#ff5a5a"); x.restore(); }
        if (b > .15 && b < 1.5) { const p = [c[0] - 150 + 20 * Math.sin(b * 6), 60 + 110 * b]; if (b < 1.4) { x.save(); x.globalAlpha = Math.min(1, (1.4 - b) * 4); pin(x, p, 1.1, .5 * Math.sin(b * 6), () => { ink(x, P("M-34 6C-18 -16 14 -18 34 -2C14 14 -14 18 -34 6Z"), "#4a4550", 5); line(x, P("M-44 10C-20 2 6 -4 30 -3"), 3.2, "#8f97a4"); }); x.restore(); } }
      },
    },
    // Tide of Sin: a globe this size needs a lane
    tideofsin: {
      len: 4.8, must: 3.4, a: .45, throw: 1.75, hit: 2.55, set: 3.5,
      act(T, t, at) { if (at(this.throw)) { T.jolt.v = 160; T.dip.v += 240; } if (t > this.throw && t < this.hit) T.jolt.x = 1.2 * Math.sin(t * 60); if (at(this.hit)) { T.jolt.v = 420; T.bit("bigstar", on(60, 76), [0, 0], .28, "#ffe27a", 2.8); } if (at(this.hit + .5)) { T.dip.v -= 300; } },
      pins: [[78, 84], [56, 66], [56, 102], [34, 48], [34, 84], [34, 120]],
      size(t) { return .5 + .62 * soft(span(t, .55, 1.6)); },
      pose(T, t, S) { const w = t > this.hit + .4 && t < 4.2, lift = t > this.a && t < this.throw; S.high = t < this.throw - .02 && t > .06 || w; S.big = t < .5 || w ? 1 : 0; S.glance = t > .5 && t < this.hit + .3 ? 1 : 0; S.joy = w; S.blink = 0; return { high: S.high, top: [w ? 184 : 182, w ? -92 - 10 * Math.abs(Math.sin(t * 10)) : -76], R: S.high ? null : on(330, 60), L: t > .34 && t < 4.4 ? T.at2(-124, 6) : null, mouse: (m) => t > .4 && t < 4.44 ? hide(m) : m }; },
      imp(x, t, i) { ink(x, P("M-11 14C-15 -4 -8 -10 -7 -20C-9 -34 9 -34 7 -20C8 -10 15 -4 11 14Z"), "#fbf8f1", 5); for (const m of [-1, 1]) ink(x, P(`M${m * 4} -29L${m * 13} -40L${m * 9} -24Z`), "#c8432e", 3.5); fill(x, P("M-8 -15H8V-11H-8Z"), "#d8382c"); for (const m of [-3, 3]) fill(x, oval(m, -23, 1.8), INK); },
      over(T, x, h, S, t, R, at) {
        const z = soft(span(t, this.a, this.a + .2)) * (1 - soft(span(t, 4.3, 4.44))), b = t - this.hit; if (z) this.pins.forEach(([u, v], i) => { const p = on(u, v); let q = p, r = b < 0 && t > 2.1 ? .08 * Math.sin(t * 50 + i) : 0; if (b > 0) { const vx = [-60, -160, 70, -230, -120, -20][i], vy = [-420, -360, -390, -300, -460, -340][i]; q = [p[0] + vx * b, p[1] + vy * b + 760 * b * b]; r = b * [7, -9, 8, -6, 10, -8][i]; } if (q[1] < 540) pin(x, q, z * 1.2, r, () => this.imp(x, t, i)); });
        const g = this.size(t), hd = t < this.throw ? (R?.p || at(182, -76)) : null, e0 = on(330, 40), k = span(t, this.throw, this.hit); let p = null; if (t > .4 && t < this.throw) { const w = soft(span(t, 1.6, this.throw)); p = [mix(hd[0] - 4, e0[0], w), mix(hd[1] - 30 - 38 * g, e0[1] - 20, w)]; } else if (t >= this.throw && k < 1) { const a = on(mix(330, 74, k), mix(66, 82, k)); p = [a[0], a[1] - 44 * g]; } else if (b >= 0 && b < .5) { const a = on(74 - 330 * b, 82); p = [a[0], a[1] - 44 * g]; }
        if (p) pin(x, p, g * soft(span(t, .4, .6)), t > this.throw ? -t * 13 : .3 * Math.sin(t * 3), () => { glow(x, "#ff7a2a", () => ink(x, oval(0, 0, 46), "#5a2a24", 7)); line(x, P("M-34 -14L-14 -22L2 -10L22 -26M-30 18L-8 12L6 28M14 6L34 14"), 7, "#ff8a2a"); for (const [a, c] of [[-6, -26], [10, -28], [3, -13]]) fill(x, oval(a, c, 5), INK); });
        if (b > .45 && t < 4.4) { const q = soft(span(b, .45, .6)) * (1 - soft(span(t, 4.24, 4.4))); pin(x, [on(112, 80)[0], on(112, 80)[1] - 10], q * (1 + .06 * Math.sin(t * 16)), -.08, () => { const d = P("M-34 -34L34 34M34 -34L-34 34"); line(x, d, 34); line(x, d, 19, "#ffb03a"); line(x, d, 6, "#fff3b0"); }); }
      },
    },
    // Shadow Bolt Volley: the other head has to sit there
    shadowboltvolley: {
      len: 4.6, must: 3.2, v: [.75, 1.15, 1.5, 1.85, 2.15, 2.45], last: 2.95,
      act(T, t, at) { for (const v of this.v) if (at(v)) { T.jolt.v = 90; T.dip.v += 60; } if (at(this.last + .3)) { T.jolt.v = 160; T.bit("bigstar", T.at2(-176, -150), [0, 0], .28, "#d8a0ff", 1.8); } if (at(this.last + .62)) { T.jolt.v = 420; T.ear.v += 12; T.bit("bigstar", T.at2(-40, -140), [0, 0], .34, "#d8a0ff", 2.4); T.hop.v = -200; } },
      duck(t) { return Math.max(0, ...this.v.map((v) => { const q = t - v - .1; return q > 0 && q < .34 ? Math.sin(Math.PI * q / .34) : 0; })); },
      pose(T, t, S) { S.duck = this.duck(t); const b = t - this.last - .16; S.butt = b > 0 && b < .3 ? Math.sin(Math.PI * b / .3) : 0; const s = this.v.some((v) => t > v - .1 && t < v + .12) || t > this.last - .1 && t < this.last + .1; S.high = t > .06 && t < .6 || t > .6 && t < this.last + .3; S.big = t < .5 || s ? 1 : 0; const o = t > this.last + .62; S.dizzy = o && t < 4.1; S.blink = 0; S.choleft = S.dizzy; return { high: S.high, top: [184, -88 + (s ? 34 : 0)], R: S.high ? null : REST }; },
      ball(x, t) { glow(x, "#b85aff", () => ink(x, P("M-30 0C-26 -20 6 -26 16 -14C34 -22 48 -14 62 -20C50 -8 56 0 66 4C50 6 48 14 40 20C26 12 4 26 -12 20C-24 16 -30 10 -30 0Z"), "#8a35d0", 5)); fill(x, oval(-8, -1, 12, 10), "#e6b8ff"); },
      over(T, x, h, S, t, R, at) {
        const a = at(150, -150), b = at(-164, -146); for (const v of this.v) { const q = (t - v) / .42; if (q < 0 || q > 1) continue; pin(x, [mix(a[0], -60, q), mix(a[1], b[1] - 6, q) - 40 * Math.sin(Math.PI * Math.min(1, q * 1.4))], .95, 0, () => this.ball(x, t)); }
        const q = (t - this.last) / .3, g = (t - this.last - .3) / .32, e = at(-40, -132); if (q > 0 && q < 1) pin(x, [mix(a[0], b[0] + 26, q), mix(a[1], b[1], q) - 40 * Math.sin(Math.PI * q)], .95, 0, () => this.ball(x, t)); if (g > 0 && g < 1) pin(x, [mix(b[0], e[0], g), mix(b[1], e[1], g) - 60 * Math.sin(Math.PI * g)], .95, Math.PI, () => this.ball(x, t));
      },
    },
    // Black Hole: what falls in at the bottom comes out at the top
    blackhole: {
      len: 4.6, must: 3.2, a: .5, fall: 1.0, end: 3.6,
      act(T, t, at) { if (at(this.a)) T.jolt.v = 90; if (at(this.end)) { T.dip.v -= 160; } if (at(this.end + .2)) for (let i = 0; i < 5; i++) T.bit("puff", on(70 + 22 * i, 100), [20 * (i - 2), -50], .3, "#bfe8ff", 1.2); },
      n(t) { const u = Math.max(0, t - this.fall); return .8 * u + .75 * u * u; },
      hole(x, c, z, t, col) { pin(x, c, z, .17, () => { glow(x, col, () => ink(x, oval(0, 0, 66, 25), col, 6)); fill(x, oval(0, 0, 55, 18), "#0c0a16"); for (let i = 0; i < 3; i++) { const e = new Path2D(); e.ellipse(0, 0, 48 - 14 * i, 15 - 4.5 * i, 0, t * 9 + i * 2, t * 9 + i * 2 + 2.2); line(x, e, 4, i ? "#5a4a9a" : "#a8c8ff"); } }); },
      pose(T, t, S) { const g = t > this.end - .3; S.high = t > .06 && t < .5; S.big = t < .5 ? 1 : 0; S.glance = t > .6 && t < this.end ? 1 : 0; S.shy = t > 2.4 && t < this.end; S.joy = t > this.end + .1; S.blink = 0; return { high: S.high, R: S.high ? null : REST, L: t > .4 && t < 4.3 ? g ? [118, 168] : T.at2(-122, 8) : null, mouse: (m) => t > .5 && t < 4.34 ? hide(m) : m }; },
      over(T, x, h, S, t, R, at) {
        const z = soft(span(t, this.a, this.a + .2)) * (1 - soft(span(t, this.end + .06, this.end + .24))), lo = on(112, 112), hi = [108, 36]; if (z) { this.hole(x, lo, z, t, "#5f8fff"); this.hole(x, hi, z * .92, -t, "#ffb04a"); }
        const p0 = on(112, 92); if (t > this.a && t < this.fall) T.mousePic(x, [p0[0], p0[1] - 60 * soft(span(t, .6, .9)) + (t > .9 ? 60 * span(t, .9, 1) : 0)], h); else if (t >= this.fall && t < this.end) { const n = this.n(t), sp = this.n(t + .02) - n, h0 = lo[1] - hi[1] + 60; const f = n % 1; x.save(); x.beginPath(); const e = new Path2D(); e.rect(20, hi[1] + 2, 190, lo[1] - hi[1] + 1); x.clip(e); for (const o of [0, 1]) { const y = hi[1] - 34 + (f + o - 0) * h0; if (y > lo[1] + 60) continue; if (sp > .05) { x.save(); x.globalAlpha = .4; for (const m of [-15, 0, 15]) line(x, P(`M${lo[0] - 6 + m} ${y - 44 - sp * 700}V${y - 36}`), 5, "#dfe9ff"); x.restore(); } x.save(); x.translate(lo[0], y); x.scale(1 - Math.min(.14, sp * 1.2), 1 + Math.min(.4, sp * 3)); T.mousePic(x, [0, 0], h); x.restore(); } x.restore(); }
        else if (t >= this.end && t < 4.34) { T.mousePic(x, [118, 184 + (t > 4.0 ? (p0[1] - 184) * soft(span(t, 4.0, 4.25)) : 0)], h); fist(x, h, [122, 166 + (t > 4.0 ? (p0[1] - 184) * soft(span(t, 4.0, 4.25)) : 0)], 27); }
      },
    },
    // Leap: the ceiling was lower than she remembered
    leap: {
      len: 4.6, must: 3.2, a: .42, hit: .72, off: 2.75, land: 3.12,
      act(T, t, at) { if (at(this.a)) { T.jolt.v = 200; for (const m of [-1, 0, 1]) T.bit("puff", [334 + m * 80, 272], [m * 110, -40], .34, "#fff", 1.4); } if (at(this.hit)) { T.jolt.v = 520; for (let i = 0; i < 9; i++) T.bit("rock", [180 + 38 * i, 34], [40 * (i - 4), 60 + 30 * (i % 3)], .8, "#e9e3d4", .5 + .2 * (i % 3)); } for (const v of [1.4, 1.9, 2.4]) if (at(v)) for (let i = 0; i < 3; i++) T.bit("rock", [260 + 60 * i, 34], [20 * (i - 1), 30], .7, "#e9e3d4", .4); if (at(this.land)) { T.jolt.v = 560; T.hop.v = -480; for (let i = 0; i < 8; i++) T.bit("puff", [170 + 44 * i, 240 + 8 * i], [60 * (i - 3.5), -80], .42, "#fff", 1.6); } },
      pose(T, t, S) { S.high = t < this.a && t > .06; S.big = t < this.a ? 1 : 0; S.dizzy = t > this.land && t < 4.2; S.blink = 0; return { high: S.high, R: S.high ? null : REST }; },
      draw(T, x, h, S, t) {
        if (t < this.a || t > this.land) return false; const up = span(t, this.a, this.hit), dn = span(t, this.off, this.land), y = t < this.off ? mix(284, 128, 1 - (1 - up) ** 2) : mix(128, 284, dn * dn), k = t > this.hit && t < this.off, w = k ? Math.sin(t * 24) : 0, sh = t > this.off - .3 && t < this.off ? 3 * Math.sin(t * 90) : 0;
        above(x, () => { for (const m of [-1, 1]) { const f = [334 + m * 46 + (k ? 24 * w * m : 0), y + 62 + (k ? 14 * Math.sin(t * 24 + m) : 0)], l = limb([334 + m * 42, y + 2], f, 8 * m, 54, 48); ink(x, l.all, h.skin); ink(x, P(`M${f[0] - 32} ${f[1] - 10}C${f[0] - 36} ${f[1] + 12} ${f[0] - 22} ${f[1] + 20} ${f[0]} ${f[1] + 20}H${f[0] + 20}C${f[0] + 30} ${f[1] + 16} ${f[0] + 28} ${f[1] - 8} ${f[0] + 24} ${f[1] - 14}Z`), "#6b4a34"); } T.free(x, h, { ...S, high: false, big: 1, blink: 0, shy: false }, [334 + sh, y], .04 * w, .94, .94, [[[-104, -30], [-176, k ? 20 + 12 * w : 10], 10], [[104, -30], [176, k ? 20 - 12 * w : 10], -10]]); });
        if (t > this.hit - .02) { ink(x, P("M-40 -40H660V26L560 30L520 20L470 34L440 24L410 40L372 28L330 42L286 28L248 40L214 24L180 34L130 22L70 30L-40 26Z"), "#e9e3d4", 6); line(x, P("M120 24L88 8M540 22L580 6M210 24L196 6M470 32L486 10"), 4.5, "#8d8778"); } T.desk(x, h); T.mousePic(x, on(PAD[0] + 90, PAD[1] + 60), h); return true;
      },
      over(T, x, h, S, t) { if (t > this.land && t < 4.1) { x.save(); x.globalAlpha = 1 - soft(span(t, 3.7, 4.1)); const c = P("M-40 -40H660V20L560 26L500 18L470 30L452 -40H200L186 28L130 18L70 26L-40 20Z"); ink(x, c, "#e9e3d4", 6); x.restore(); } },
    },
    // Sacred Ground: a lovely spot for a picnic
    sacredground: {
      len: 4.8, must: 3.4, a: .5, set: 1.05, ants: 1.7, take: 2.6, gone: 3.6, c: () => on(110, 98),
      act(T, t, at) { if (at(this.a)) T.jolt.v = 200; if (at(this.set)) { T.jolt.v = 60; T.bit("ting", on(80, 60), [0, 0], .22, "#fff0a8", 1); } if (at(this.take + .5)) T.ear.v += 6; if (at(4.5)) for (let i = 0; i < 5; i++) T.bit("puff", on(50 + 32 * i, 60 + 40 * (i % 2)), [0, -50], .3, "#fff3c0", 1.4); },
      pose(T, t, S) { const s = t > this.take && t < 4.4; S.high = t > .06 && t < .5; S.big = t < .5 ? 1 : 0; S.joy = t > this.set && t < this.take - .3; S.glance = t > this.take - .3 && t < this.take ? 1 : 0; S.shy = s; S.blink = 0; return { high: S.high, R: S.high ? null : REST, L: t > .4 && t < 4.5 ? T.at2(-122, 8) : null, mouse: (m) => t > .46 && t < 4.54 ? hide(m) : m }; },
      over(T, x, h, S, t) {
        const z = soft(span(t, this.a, this.a + .25)) * (1 - soft(span(t, 4.4, 4.54))); if (!z) return; const flat = (f) => { x.save(); x.transform(U[0], U[1], V[0], V[1], A[0], A[1]); f(); x.restore(); };
        flat(() => { x.save(); x.globalAlpha = z; glow(x, "#ffe27a", () => line(x, oval(130, 86, 118 * z, 82 * z), 9, "#ffe27a")); line(x, oval(130, 86, 104 * z, 70 * z), 3.5, "#fff6cf"); x.restore(); const k = soft(span(t, .72, this.set)) * z; if (k) { x.translate(130, 88); x.scale(k, k); x.rotate(-.06); ink(x, P("M-84 -54H84V54H-84Z"), "#fff", 6); x.save(); x.clip(P("M-84 -54H84V54H-84Z")); for (let i = -3; i < 4; i++) { fill(x, P(`M${i * 28 - 7} -60h14v120h-14Z`), "rgba(224,60,70,.55)"); fill(x, P(`M-90 ${i * 28 - 7}h180v14h-180Z`), "rgba(224,60,70,.55)"); } x.restore(); } });
        const it = (i) => soft(span(t, this.set + .05 + i * .1, this.set + .2 + i * .1)) * z, b = on(66, 62), d = on(180, 60), s = on(120, 112); pin(x, [b[0], b[1] - 24], it(0), 0, () => { line(x, P("M-26 -8C-26 -48 26 -48 26 -8"), 13); line(x, P("M-26 -8C-26 -48 26 -48 26 -8"), 5, "#c98f4a"); ink(x, P("M-36 -10H36L29 28H-29Z"), "#c98f4a", 5.5); line(x, P("M-32 3H32M-30 16H30M-14 -9V27M14 -9V27"), 3.5, "#8a5a2a"); }); pin(x, [d[0], d[1] - 20], it(1) * .9, 0, () => { ink(x, P("M-15 -24H15L11 22H-11Z"), "#ffe9a0", 5); fill(x, P("M-13 -10H13L10 19H-10Z"), "#ffb93a"); line(x, P("M4 -10L16 -42"), 7); line(x, P("M4 -10L16 -42"), 3, "#ff5a6a"); });
        const g = span(t, this.take, this.gone), run = [mix(s[0], -110, g * g * .4 + g * .6), mix(s[1], s[1] - 26, g)], bob = g ? 3 * Math.abs(Math.sin(t * 26)) : 0, up = 15 * soft(span(t, this.take - .25, this.take)), ant = (p, i) => pin(x, p, 1.15, 0, () => { for (const o of [-9, 0, 9]) line(x, P(`M${o} 0l${5 * Math.sin(t * 40 + o + i)} 10`), 3.5); fill(x, oval(12, -1, 8, 6.5), INK); fill(x, oval(0, -2, 5.5), INK); fill(x, oval(-11, -3, 7), INK); fill(x, oval(-13, -5, 2.2), "#fff"); line(x, P("M-15 -9l-6 -8M-11 -10l-1 -9"), 3); });
        if (t > this.ants && g < 1) for (let i = 0; i < 4; i++) { const q = soft(span(t, this.ants + i * .1, this.take - .3)), o = [mix(560 + 40 * i, s[0] - 36 + 24 * i, q), mix(470, s[1] + 14, q)]; ant(g ? [run[0] - 36 + 24 * i, run[1] + 14] : o, i); }
        if (g < 1) pin(x, [run[0], run[1] - 6 - up - bob], it(2) * 1.05, g ? .05 * Math.sin(t * 26) : 0, () => { ink(x, P("M-42 14C-42 4 -36 2 -30 2H34C42 2 44 8 42 16H-40Z"), "#f0d29a", 5); ink(x, P("M-46 4C-34 -8 -20 8 -8 -4C4 8 18 -8 30 4C38 -4 46 2 46 6H-46Z"), "#7ed05a", 4); ink(x, P("M-38 0L-34 -9H34L40 0Z"), "#ff6a5a", 4); ink(x, P("M-40 -8C-40 -34 -20 -38 0 -38C22 -38 42 -34 40 -8Z"), "#f0d29a", 5); for (const [a, c] of [[-18, -26], [0, -20], [18, -27]]) fill(x, oval(a, c, 3, 2), "#fff6dc"); });
      },
    },
    // Wailing Arrow: there, there
    wailingarrow: {
      len: 4.7, must: 3.3, a: .55, stop: .95, plug: 2.7, off: 4.3,
      act(T, t, at) { if (at(this.a)) { T.jolt.v = 160; T.ear.v -= 12; } if (t > this.stop && t < this.plug) { T.jolt.x = 1.1 * Math.sin(t * 70); T.ear.x = -1 + .1 * Math.sin(t * 40); } if (at(this.plug)) { T.ear.v += 8; T.bit("ting", this.p(t), [0, 0], .22, "#fff", 1); } if (at(this.off)) for (let i = 0; i < 4; i++) T.bit("puff", [this.p(t)[0] + 24 * (i - 1.5), this.p(t)[1]], [20 * (i - 1.5), -50], .3, "#e2c4ff", 1.4); },
      p(t) { const k = 1 - (1 - span(t, this.a, this.stop)) ** 3; return [mix(330, 116, k), mix(150, 214, k) + (t > this.plug ? 4 * Math.sin(t * 2.6) : 6 * Math.sin(t * 9))]; },
      pose(T, t, S) { const w = t > this.stop && t < this.plug; S.high = t > .06 && t < .7 || t > 2.3 && t < this.plug + .12; S.big = t < .7 ? 1 : 0; S.shy = w; S.cross = false; S.joy = t > this.plug + .35 && t < 4.4; S.glance = t > this.plug && t < this.plug + .35 ? 1 : 0; S.blink = 0; return { high: S.high, top: [184, -88], R: S.high ? null : REST, L: t > .4 && t < this.off + .06 ? T.at2(-122, 10) : null, mouse: (m) => t > .5 && t < this.off + .1 ? hide(m) : m }; },
      over(T, x, h, S, t, R, at) {
        if (t < this.a || t > this.off + .06) return; const p = this.p(t), z = soft(span(t, this.a, this.a + .1)) * (1 - soft(span(t, this.off - .08, this.off + .06))), cry = t < this.plug, r = cry ? .06 * Math.sin(t * 26) : .14 * Math.sin(t * 2.6);
        if (cry && t > this.stop) for (let i = 0; i < 3; i++) { const q = (t * 1.8 + i / 3) % 1, d = new Path2D(); d.ellipse(p[0] - 20, p[1], 60 + 110 * q, 44 + 80 * q, 0, 0, TAU); x.save(); x.globalAlpha = .75 * (1 - q); line(x, d, 7, "#c88aff"); x.restore(); }
        pin(x, p, z * 1.1, r, () => { line(x, P("M20 0H128"), 19); line(x, P("M20 0H128"), 9, "#8a6a4a"); for (const m of [-1, 1]) ink(x, P(`M96 0L112 ${m * 24}H146L130 0Z`), "#7a4ab8", 5); ink(x, P("M-78 2C-60 -30 -34 -46 0 -46C28 -46 46 -26 46 0C46 26 28 46 0 46C-34 46 -60 32 -78 2Z"), "#cbb4ec", 6.5); const o = 1 + .12 * Math.sin(t * 40);
          if (cry) { line(x, P("M-34 -20L-18 -14L-34 -8M20 -20L4 -14L20 -8"), 6); ink(x, oval(-8, 16, 19 * o, 18 * o), "#4a1a3a", 5); fill(x, oval(-8, 25, 11, 7), "#ff7a9a"); for (const m of [-1, 1]) { const q = (t * 2.4 + (m > 0 ? .5 : 0)) % 1; pin(x, [-8 + m * (30 + 34 * q), -14 - 24 * q + 80 * q * q], 1 - q * .4, m * .6, () => ink(x, P("M0 -12C8 0 10 4 10 8C10 14 5 18 0 18C-5 18 -10 14 -10 8C-10 4 -8 0 0 -12Z"), "#7ad4ff", 4)); } }
          else { line(x, P("M-36 -12Q-27 -4 -18 -12M4 -12Q13 -4 22 -12"), 5.5); ink(x, oval(-8, 14, 20, 15), "#ff9ac0", 5); ink(x, oval(-8, 14, 8), "#fff", 4.5); const e = new Path2D(); e.arc(-8, 28, 11, .2, Math.PI - .2); line(x, e, 9); line(x, e, 4, "#ffe27a"); fill(x, oval(-38, 4, 7, 5), "#f0a0c8"); fill(x, oval(26, 4, 7, 5), "#f0a0c8"); } });
        const f = span(t, 2.42, this.plug); if (f && f < 1) { const s = at(180, -90); pin(x, [mix(s[0], p[0] - 9, f), mix(s[1], p[1] + 15, f) - 70 * Math.sin(Math.PI * f)], 1.1, f * TAU, () => { ink(x, oval(0, 0, 20, 15), "#ff9ac0", 5); ink(x, oval(0, 0, 8), "#fff", 4.5); }); }
        if (!cry) for (let i = 0; i < 3; i++) { const q = ((t - this.plug) * .55 + i / 3) % 1; if ((t - this.plug) * .55 < i / 3) continue; x.save(); x.globalAlpha = Math.min(1, (1 - q) * 2) * z; pin(x, [p[0] + 20 + 46 * q, p[1] - 56 - 86 * q], .5 + .7 * q, .15 * Math.sin(t * 3 + i), () => { line(x, P("M-11 -11H11L-11 11H11"), 14); line(x, P("M-11 -11H11L-11 11H11"), 6, "#fff"); }); x.restore(); }
      },
    },
    // Skeletal Mages: classically trained
    skeletalmages: {
      len: 4.8, must: 3.4, a: .5, on: 1.35, end: 4.0, b: 4.5, c: () => on(116, 116),
      act(T, t, at) { if (at(this.a)) for (let i = 0; i < 4; i++) T.bit("puff", [this.c()[0] + 36 * (i - 1.5), this.c()[1]], [40 * (i - 1.5), -50], .32, "#b8f0a0", 1.4); if (t > this.on && t < this.end && at(this.on + Math.floor((t - this.on) / .44) * .44)) { const n = Math.floor((t - this.on) / .22); T.bit("note", [this.c()[0] - 40 + 26 * [0, 2, 1, 3, 2, 0, 3, 1][n % 8], this.c()[1] - 60], [-60 + 30 * Math.sin(n * 2), -120], .7, ["#7dff9a", "#fff", "#c8a0ff"][n % 3], .9); T.dip.v += 26; } if (at(this.b)) for (let i = 0; i < 4; i++) T.bit("puff", [this.c()[0] + 36 * (i - 1.5), this.c()[1] - 20], [30 * (i - 1.5), -50], .3, "#b8f0a0", 1.5); },
      skull(x, o = 0) { ink(x, P("M-24 -6C-26 -32 26 -32 24 -6C24 6 16 10 14 18H-14C-16 10 -24 6 -24 -6Z"), "#f3ead8", 5.5); for (const m of [-10, 9]) { fill(x, oval(m, -4, 6.5, 7.5), INK); fill(x, oval(m, -4 + o, 2.8), "#7dff9a"); } fill(x, P("M-2 6L1 6L-.5 1Z"), INK); line(x, P("M-7 11V18M0 11V18M7 11V18"), 3); },
      pose(T, t, S) { const p = t > this.on && t < this.end; S.high = t > .06 && t < .5 || p; S.big = t < .5 ? 1 : 0; S.joy = p || t < 4.4 && t > this.end; S.blink = 0; return { high: S.high, top: [178 + 14 * Math.sin((t - this.on) * 7.1), -92 + 9 * Math.cos((t - this.on) * 14.2)], R: S.high ? null : REST, L: t > .4 && t < this.b ? T.at2(-122, 8) : null, mouse: (m) => t > .46 && t < this.b + .04 ? hide(m) : m }; },
      over(T, x, h, S, t, R) {
        if (R?.p && t > this.on - .1 && t < this.end) { line(x, P(`M${R.p[0] - 4} ${R.p[1] - 4}l-56 -34`), 11); line(x, P(`M${R.p[0] - 4} ${R.p[1] - 4}l-56 -34`), 4.5, "#fff"); fist(x, h, R.p, 24); }
        if (t < this.a || t > this.b + .04) return; const c = this.c(), z = soft(span(t, this.a, this.a + .18)) * (1 - soft(span(t, this.b - .06, this.b + .04))), p = t > this.on && t < this.end, n = (t - this.on) / .22, i = Math.floor(n), f = n - i, hit = [0, 2, 1, 3, 2, 0, 3, 1], X = (k) => -44 + 26 * k, cur = p ? mix(X(hit[(i + 7) % 8]), X(hit[i % 8]), soft(Math.min(1, f * 2))) : -10, y = p ? 26 * Math.sin(Math.PI * Math.min(1, f * 1.0 + .0)) : 18, bow = soft(span(t, this.end + .05, this.end + .2)) * (1 - soft(span(t, this.end + .38, this.end + .46)));
        pin(x, [c[0] + 34, c[1] - 66], z * 1.06, .06 * Math.sin(t * 7) - .5 * bow, () => { line(x, P("M0 14V52"), 17); line(x, P("M0 14V52"), 8, "#f3ead8"); ink(x, P("M-24 20C-10 14 10 14 24 20L30 62H-30Z"), "#4a6a4a", 5.5); this.skull(x, 2); ink(x, P("M-34 -14C-20 -20 20 -20 34 -14L10 -56L-4 -44Z"), "#4a6a4a", 5.5); });
        pin(x, c, z * 1.06, .1, () => { line(x, P("M-74 0H72"), 17); line(x, P("M-74 0H72"), 8, "#f3ead8"); for (let k = 0; k < 4; k++) { const b = p && hit[i % 8] === k && f < .5 ? 3 : 0; line(x, P(`M${X(k)} ${-18 + b + k * 1.5}V${22 + b - k * 1.5}`), 19); line(x, P(`M${X(k)} ${-18 + b + k * 1.5}V${22 + b - k * 1.5}`), 10, b ? "#b8ffb0" : "#f3ead8"); } pin(x, [-92, -2], .95, -1.45, () => this.skull(x, p ? 2 * Math.sin(t * 14) : 0)); line(x, P("M66 0L98 -10M66 2L100 12"), 14); line(x, P("M66 0L98 -10M66 2L100 12"), 6, "#f3ead8"); });
        if (!bow) for (const [m, o] of [[0, 0], [1, .5]]) { const g = m ? cur + 26 : cur, e = [c[0] + g * 1.06, c[1] - 22 - (m ? 26 - y * .6 : y)], s = [c[0] + 34 + (m ? 18 : -18), c[1] - 34], d = path([s, [mix(s[0], e[0], .5) + (m ? 16 : -4), mix(s[1], e[1], .5) + 6], e]); line(x, d, 13); line(x, d, 5.5, "#f3ead8"); pin(x, e, z, 0, () => ink(x, oval(0, 0, 8), "#c8a0ff", 4)); }
      },
    },
    // Purifier Beam: it does what it says
    purifierbeam: {
      len: 5.0, must: 3.5, a: .7, z: 3.2, spot: 3.75, end: 4.15,
      rows: [48, 78, 108, 138], at(t) { const q = clamp((t - this.a) / (this.z - this.a), 0, .9999) * 4, i = Math.floor(q), f = q - i; return [i % 2 ? mix(212, 50, f) : mix(50, 212, f), this.rows[i], i, f]; },
      act(T, t, at) { if (t > this.a && t < this.z || t > this.spot && t < this.end) { T.jolt.x = .7 * Math.sin(t * 80); const k = t > this.spot ? [96, 88] : this.at(t); if (at(this.a + Math.floor((t - this.a) / .09) * .09)) T.bit("puff", on(k[0], k[1]), [60 * Math.sin(t * 30), -60], .3, "#fff", .7); } if (at(this.end + .1)) { T.bit("ting", on(80, 60), [0, 0], .3, "#fff", 1.6); T.dip.v -= 180; } if (at(this.end + .28)) T.bit("ting", on(180, 110), [0, 0], .3, "#fff", 1.3); },
      pose(T, t, S) { S.high = t > .06 && t < .7; S.big = t < .6 ? 1 : 0; S.glance = t > .7 && t < this.end ? 1 : 0; S.shy = t > this.z + .1 && t < this.spot; S.joy = t > this.end + .05; S.blink = 0; return { high: S.high, R: S.high ? null : REST, L: t > .3 && t < 4.8 ? T.at2(-122, 8) : null, mouse: (m) => t > .36 && t < 4.84 ? hide(m) : m }; },
      over(T, x, h, S, t) {
        if (t < .36 || t > 4.9) return; const dirt = soft(span(t, .36, .6)), k = this.at(t); x.save(); x.transform(U[0], U[1], V[0], V[1], A[0], A[1]); const box = new Path2D(); box.roundRect(PAD[0], PAD[1], PAD[2], PAD[3], 12); x.clip(box);
        const gone = soft(span(t, 4.6, 4.9)); x.globalAlpha = 1 - gone; const cl = new Path2D(); cl.rect(0, 0, 300, 200); if (t > this.a) fill(x, cl, "#7f92e0"); x.globalAlpha = dirt * (1 - gone); const dirty = new Path2D(); if (t < this.a) dirty.rect(0, 0, 300, 200); else if (t < this.z) { if (k[2] < 3) dirty.rect(0, this.rows[k[2]] + 15, 300, 200); const y = this.rows[k[2]] - 15 - (k[2] ? 0 : 40), hh = 30 + (k[2] ? 0 : 40) + (k[2] === 3 ? 40 : 0); k[2] % 2 ? dirty.rect(0, y, k[0], hh) : dirty.rect(k[0], y, 300, hh); } x.save(); x.clip(dirty); fill(x, cl, "#5c5548"); for (const [u, v, q] of [[60, 60, 16], [96, 92, 20], [160, 54, 18], [200, 100, 22], [130, 130, 17], [58, 126, 14], [178, 140, 12]]) fill(x, oval(u, v, q * 1.3, q), "#463f34"); for (const [u, v] of [[80, 48], [150, 96], [110, 118], [206, 64], [70, 96]]) fill(x, oval(u, v, 4), "#8a7f68"); x.restore();
        if (t > this.a && t < this.spot + .16) { x.globalAlpha = 1 - span(t, this.spot, this.spot + .16); fill(x, oval(96, 88, 15, 11), "#463f34"); fill(x, oval(101, 85, 3), "#8a7f68"); } x.restore(); T.mousePic(x, on(228, 30), h);
        const on1 = t > this.a - .1 && t < this.z, on2 = t > this.spot - .06 && t < this.end; if (on1 || on2) { const e = on2 ? on(96, 88) : on(k[0], k[1]), w = 24 + 3 * Math.sin(t * 60), d = P(`M${e[0] - w - 6} -20H${e[0] + w + 6}L${e[0] + w} ${e[1]}H${e[0] - w}Z`); x.save(); x.globalAlpha = .82; glow(x, "#7de3ff", () => fill(x, d, "#9fe8ff")); x.restore(); fill(x, P(`M${e[0] - 10} -20H${e[0] + 10}L${e[0] + 9} ${e[1]}H${e[0] - 9}Z`), "#fff"); glow(x, "#7de3ff", () => line(x, oval(e[0], e[1], w + 7, 11), 6, "#fff")); }
      },
    },
    // Cursed Bullet: the curse is that it's on a string
    cursedbullet: {
      len: 4.4, must: 3.1, aim: .4, pop: 1.15, back: 2.2, hit: 2.62,
      act(T, t, at) { if (at(this.pop)) { T.jolt.v = 260; T.lean.v -= 3; for (let i = 0; i < 4; i++) T.bit("puff", this.gun(T), [-120, -60 + 40 * i], .34, "#fff", 1.4); } if (at(this.hit)) { T.jolt.v = 200; T.ear.v += 10; T.dip.v += 260; T.bit("bigstar", T.at2(-44, -92), [0, 0], .3, "#ffe27a", 1.9); } },
      gun() { return [100, 176]; },
      pose(T, t, S) { S.high = t > .06 && t < .4; S.big = t < .36 ? 1 : 0; S.cross = t > .4 && t < this.pop; S.glance = t > .4 && t < this.hit ? 1 : 0; S.shy = t > this.pop + .3 && t < 3.9; S.blink = t > this.hit && t < this.hit + .3 ? 1 : 0; return { high: S.high, R: S.high ? null : REST, L: t > .34 && t < 4.0 ? [166, 204] : null, mouse: (m) => m }; },
      over(T, x, h, S, t, R, at) {
        if (t < .4 || t > 4.0) return; const k = soft(span(t, .4, .55)) * (1 - soft(span(t, 3.86, 4.0))), kick = t > this.pop ? .34 * Math.exp(-(t - this.pop) * 6) : 0, g = [166, 196]; const muz = [g[0] - 94 * Math.cos(kick), g[1] - 20 + 94 * Math.sin(-kick) * -1 - 94 * Math.sin(kick) * 2];
        let c = null; if (t > this.pop) { const q = span(t, this.pop, this.pop + .12), s = t - this.pop - .12; const hang = s > 0 ? Math.exp(-s * 2.2) * Math.cos(s * 9) : 1, a = Math.PI / 2 + 1.3 * hang * (s > 0 ? 1 : q), L = 84; c = [muz[0] + L * q * Math.cos(a), muz[1] + L * q * Math.sin(a)]; if (t > this.back) { const f = span(t, this.back, this.hit), n = at(-44, -84), u = [muz[0] - 90, muz[1] - 90]; c = f < 1 ? [(1 - f) ** 2 * c[0] + 2 * f * (1 - f) * u[0] + f * f * n[0], (1 - f) ** 2 * c[1] + 2 * f * (1 - f) * u[1] + f * f * n[1]] : (() => { const e = t - this.hit; return [mix(n[0], muz[0] + 8, soft(Math.min(1, e * 4))), mix(n[1], muz[1] + 78, soft(Math.min(1, e * 4))) + 6 * Math.sin(t * 9)]; })(); } }
        if (c) { const m = [mix(muz[0], c[0], .5), mix(muz[1], c[1], .5) + 14]; line(x, path([muz, m, c]), 7); line(x, path([muz, m, c]), 2.8, "#f3ead8"); pin(x, c, k, Math.atan2(c[1] - muz[1], c[0] - muz[0]) - Math.PI / 2, () => { ink(x, P("M-13 0H13L11 24C6 28 -6 28 -11 24Z"), "#d8a868", 5.5); ink(x, P("M-20 -4C-22 -26 22 -26 20 -4C16 4 -16 4 -20 -4Z"), "#e8c48a", 5.5); for (const [a, b] of [[-5, 10], [5, 17], [-9, -8], [8, -10]]) fill(x, oval(a, b, 2.2), "#9a6f3a"); }); }
        pin(x, g, k, kick, () => { ink(x, P("M-4 -34L30 -38C40 -34 40 -20 34 -14L42 30C32 38 16 38 8 32L2 -8Z"), "#7a4a2a", 6); ink(x, P("M-94 -36H14V-8H-94Z"), "#8d95a3", 6); line(x, P("M-84 -28H4"), 5, "#c8d0dc"); ink(x, P("M-100 -40H-82V-4H-100Z"), "#d8a83a", 5); ink(x, P("M6 -36L24 -54L30 -34Z"), "#d8a83a", 5); const e = new Path2D(); e.arc(-8, 2, 12, -.2, 2.6); line(x, e, 10); line(x, e, 4, "#d8a83a"); }); fist(x, h, [g[0] + 22, g[1] + 6], 25);
      },
    },
    // March of the Black King: he hasn't noticed yet
    marchoftheblackking: {
      len: 4.9, must: 3.4, a: .45, sw: [.85, 1.35, 1.85, 2.35, 2.85], fly: 1.85, back: 3.5, x0(t) { return mix(334, 292, soft(span(t, this.a, 3.0))) + (t > this.back ? 42 * soft(span(t, this.back + .25, 4.5)) : 0); },
      act(T, t, at) { for (const v of this.sw) if (at(v + .08)) { T.jolt.v = 200; T.bit("puff", [this.x0(t) - 110, 246], [-60, -40], .28, "#fff", 1.1); } if (at(this.back)) { T.jolt.v = 90; T.ear.v += 8; } },
      ball(x) { for (let i = 0; i < 8; i++) { const a = i * TAU / 8 + .2; ink(x, path([[30 * Math.cos(a - .22), 30 * Math.sin(a - .22)], [50 * Math.cos(a), 50 * Math.sin(a)], [30 * Math.cos(a + .22), 30 * Math.sin(a + .22)]], true), "#c9a060", 5); } ink(x, oval(0, 0, 32), "#6b6470"); },
      pose(T, t, S) { S.high = t > .06 && t < this.a; S.big = t < this.a ? 1 : 0; S.cut = t > this.a && t < 4.6; S.blink = 0; return { high: S.high, R: S.high ? null : REST }; },
      draw(T, x, h, S, t) {
        if (t < this.a || t > 4.55) return false; const px = this.x0(t), walk = Math.abs(Math.sin(t * 6.3)), v = this.sw.findLast((q) => t > q - .22), s = v === undefined ? 0 : t < v ? span(t, v - .22, v) * -1 : 1 - soft(span(t, v + .12, v + .26)), look = t > this.back, a = look ? -.5 : v !== undefined && t < v + .26 ? (t < v ? mix(-.5, .5, span(t, v - .22, v)) : mix(-1.7, -.5, soft(span(t, v + .1, v + .26)))) : -.5, body = [px, 284 - 7 * walk], hd = [px - 120, body[1] - 96], end = [hd[0] + 96 * Math.sin(a), hd[1] - 96 * Math.cos(a)];
        above(x, () => { const f = t - this.fly; if (f > 0 && f < .8) pin(x, [mix(190, 640, f / .8), 130 - 420 * f + 620 * f * f], 1, f * 14, () => this.ball(x)); T.free(x, h, { ...S, high: false, big: !look && s ? 1 : 0, shy: look, joy: false, glance: look ? 1 : 0 }, body, -.05 + .04 * Math.sin(t * 6.3), .98, .98, [[[-104, -30], [-122, -92], 10], [[104, -30], [170, -10 + 24 * Math.sin(t * 6.3)], -10]]); line(x, path([[hd[0] - 20 * Math.sin(a), hd[1] + 20 * Math.cos(a)], end]), 23); line(x, path([[hd[0] - 20 * Math.sin(a), hd[1] + 20 * Math.cos(a)], end]), 12, "#4a4048"); if (t < this.fly) pin(x, [end[0] + 20 * Math.sin(a), end[1] - 20 * Math.cos(a)], .95, a, () => this.ball(x)); fist(x, h, hd, 27); });
        T.desk(x, h); T.mousePic(x, on(PAD[0] + 90, PAD[1] + 70), h); return true;
      },
    },
    // Divine Palm: one finger is enough. Then you wait
    divinepalm: {
      len: 4.8, must: 3.4, a: .5, touch: 1.5, crack: 2.7, desk: 3.35, c: () => on(110, 108),
      act(T, t, at) { for (let i = 0; i < 4; i++) if (at(this.a + .1 + i * .08)) T.jolt.v = 60; if (at(this.touch)) T.bit("ting", [this.c()[0] + 4, this.c()[1] - 104], [0, 0], .2, "#ffe27a", .8); if (at(this.crack)) { T.jolt.v = 300; for (let i = 0; i < 9; i++) T.bit("puff", [this.c()[0] + 26 * (i - 4), this.c()[1] - 30], [40 * (i - 4), -70], .4, "#fff", 1.3); } if (at(this.desk)) { T.jolt.v = 90; T.ear.v += 8; } if (at(4.5)) for (let i = 0; i < 5; i++) T.bit("puff", on(50 + 32 * i, 100), [0, -50], .3, "#fff", 1.4); },
      pose(T, t, S) { const f = t > 1.05 && t < 2.0; S.high = t > .06 && t < .5; S.big = t < .5 ? 1 : 0; S.calm = f; S.blink = f && t < this.touch + .3 ? 1 : 0; S.joy = t > this.crack + .1 && t < this.desk; S.shy = t > this.desk && t < 4.6; return { high: S.high, R: S.high ? null : REST, L: t > .4 && t < 4.5 ? T.at2(-122, 6) : null, mouse: (m) => t > .46 && t < 4.54 ? hide(m) : m }; },
      over(T, x, h, S, t, R, at) {
        if (t < this.a || t > 4.54) return; const c = this.c(), z = 1 - soft(span(t, 4.42, 4.54)), b = Math.max(0, t - this.crack), tilt = b ? soft(Math.min(1, b * 5)) : 0;
        if (t > this.desk) { const k = soft(span(t, this.desk, this.desk + .5)); const d = []; [[150, 122], [196, 140], [214, 158], [262, 172], [304, 160], [352, 174], [404, 161], [452, 175], [500, 162], [546, 174]].forEach(([u, v], i, l) => { if (i / (l.length - 1) <= k) d.push(on(u, v + (T.full && u > 230 ? 12 : 0))); }); const e = []; [[110, 100], [104, 130], [74, 142], [80, 156], [62, 168]].forEach(([u, v], i, l) => { if (i / (l.length - 1) <= k) e.push(on(u, v)); }); x.save(); x.globalAlpha = z; for (const p of [d, e]) if (p.length > 1) { x.beginPath(); const q = new Path2D(); p.forEach((o, i) => i ? q.lineTo(...o) : q.moveTo(...o)); line(x, q, 9); } x.restore(); }
        for (const m of [-1, 1]) ink(x, P(`M${c[0] + m * 66 - 17} ${c[1] - 26}h34v36h-34Z`), "#a8a096", 5.5); for (let i = 0; i < 4; i++) { const q = span(t, this.a + i * .08, this.a + .12 + i * .08), y = c[1] - 38 - i * 19 - 220 * (1 - q); if (!q) continue; if (!tilt) { ink(x, P(`M${c[0] - 88} ${y - 8}H${c[0] + 88}V${y + 9}H${c[0] - 88}Z`), i % 2 ? "#e0ae6a" : "#d19a56", 5.5); line(x, P(`M${c[0] - 70} ${y}h50M${c[0] + 10} ${y + 2}h56`), 3, "#a87238"); } else for (const m of [-1, 1]) pin(x, [c[0] + m * (62 + 5 * i), mix(y, c[1] - 6 - i * 13, tilt)], z, m * -(.42 - i * .05) * tilt, () => { ink(x, P(m < 0 ? "M-30 -8H52L42 -2L54 3L44 9H-30Z" : "M30 -8H-52L-42 -2L-54 3L-44 9H30Z"), i % 2 ? "#e0ae6a" : "#d19a56", 5.5); }); }
        if (t > 1.0 && t < 2.1) { const k = soft(span(t, 1.0, this.touch)) * (1 - soft(span(t, 1.85, 2.1))), e = [c[0] + 4, c[1] - 38 - 57 - 10], s = at(-92, -8), p = [mix(s[0], e[0] + 14, k), mix(s[1], e[1] - 40, k)], l = limb(at(-84, 0), p, 14, 66, 52); ink(x, l.all, h.skin); T.arm(x, l, h); line(x, P(`M${p[0] - 8} ${p[1] + 8}L${mix(p[0] - 12, e[0], .9)} ${p[1] + 34}`), 21); line(x, P(`M${p[0] - 8} ${p[1] + 8}L${mix(p[0] - 12, e[0], .9)} ${p[1] + 34}`), 10, h.skin); }
      },
    },
    // Robo-Goblin: there is always one screw left
    robogoblin: {
      len: 5.0, must: 3.5, a: .5, parts: [.6, .8, 1.0, 1.2], proud: 1.45, go: 2.15, beat: .27, n: 8, c: () => on(108, 122), seq: ["r", "e", "w", "q", "w", "r", "e", "q"],
      spot(T, i) { const k = T.K[this.seq[i]]; return on(k[0] + k[2] / 2, k[1] + k[3] / 2); },
      rp(T, t) { if (t < this.go) return this.c(); const q = (t - this.go) / this.beat, i = Math.min(this.n, Math.floor(q)), f = i >= this.n ? 1 : q - i, a = i === 0 ? this.c() : this.spot(T, Math.min(i, this.n) - 1), b = i >= this.n ? a : this.spot(T, i); return [mix(a[0], b[0], f), mix(a[1], b[1], f) - (i === 0 ? 110 : 46) * Math.sin(Math.PI * f)]; },
      act(T, t, at) { this.parts.forEach((v) => { if (at(v + .16)) { T.jolt.v = 130; T.bit("ting", [this.c()[0] + 30, this.c()[1] - 60], [0, 0], .2, "#fff", .8); } }); if (at(this.proud)) T.dip.v -= 200; for (let i = 1; i <= this.n; i++) if (at(this.go + i * this.beat)) { T.jolt.v = 170; if (i === 1) T.ear.v += 12; const s = this.spot(T, i - 1); for (const m of [-1, 1]) T.bit("puff", [s[0] + m * 24, s[1] + 4], [m * 60, -20], .2, "#fff", .7); } if (at(4.72)) for (let i = 0; i < 5; i++) T.bit("puff", [this.rp(T, t)[0] + 26 * (i - 2), this.rp(T, t)[1] - 40], [20 * (i - 2), -50], .3, "#fff", 1.6); },
      key(n, t) { const i = Math.floor((t - this.go) / this.beat); return i >= 1 && i <= this.n && this.seq[i - 1] === n && t - this.go - i * this.beat < .12 ? { up: -6 } : null; }, // stamped on, never lit
      pose(T, t, S) { const pr = t > this.proud && t < this.go, off = t > this.go + .2 && t < 4.7; T.sc.lean = .13 * soft(span(t, this.go + .1, this.go + .35)) * (1 - soft(span(t, 4.65, 4.8))); S.high = t > .06 && t < .5 || pr || off; S.big = t < .5 || pr || off && t < 3.2 ? 1 : 0; S.joy = pr; S.glance = t > .5 && t < this.proud ? 1 : 0; S.shy = off; S.blink = 0; return { high: S.high, top: off ? [196, -52 + 6 * Math.sin(t * 14)] : [184, -90 - (pr ? 8 * Math.abs(Math.sin(t * 9)) : 0)], R: S.high ? null : REST, L: t > .4 && t < 4.7 ? T.at2(-122, 8) : null, mouse: (m) => t > .46 && t < 4.74 ? hide(m) : m }; },
      bits: [ // legs, body, head, ears and lamp
        [[0, 0], (x) => { for (const m of [-1, 1]) { line(x, P(`M${m * 18} -26V-4`), 19); line(x, P(`M${m * 18} -26V-4`), 9, "#6b7280"); ink(x, P(`M${m * 18 - 19} -8H${m * 18 + 19}V8H${m * 18 - 19}Z`), "#c8382c", 5); } }],
        [[0, -56], (x, a) => { for (const m of [-1, 1]) turn(x, m * 36, -12, m * -a, () => { line(x, P(`M0 0L${m * 22} 20`), 17); line(x, P(`M0 0L${m * 22} 20`), 7, "#6b7280"); ink(x, P(`M${m * 14} 16L${m * 38} 14L${m * 30} 26L${m * 36} 38L${m * 14} 34Z`), "#c8382c", 5); }); ink(x, P("M-36 -28H36L30 28H-30Z"), "#9aa3b0", 6); ink(x, oval(0, 2, 13), "#ffd23a", 5); line(x, P("M0 2L6 -5"), 4); for (const [b, c] of [[-26, -19], [26, -19], [-22, 20], [22, 20]]) fill(x, oval(b, c, 3), INK); }],
        [[0, -112], (x, a, on2) => { for (const m of [-1, 1]) ink(x, P(`M${m * 32} -10L${m * 74} -22L${m * 62} 4L${m * 32} 12Z`), "#7fb23f", 5.5); ink(x, P("M-36 -26H36V26H-36Z"), "#9aa3b0", 6); for (const m of [-15, 15]) { ink(x, oval(m, -6, 11), on2 ? "#ff8a5a" : "#fff6b0", 5); if (on2) line(x, P(`M${m - 13} ${m < 0 ? -19 : -11}L${m + 13} ${m < 0 ? -11 : -19}`), 6.5); fill(x, oval(m - 2, -5, 4), INK); } ink(x, P("M-24 10H24V20H-24Z"), "#fff", 4.5); line(x, P("M-12 10V20M0 10V20M12 10V20"), 3); }],
        [[0, -150], (x) => { line(x, P("M0 14V-10"), 11); line(x, P("M0 14V-10"), 4.5, "#6b7280"); glow(x, "#ff5a3a", () => ink(x, oval(0, -16, 11), "#ff5a3a", 5)); }]],
      over(T, x, h, S, t) {
        if (t < this.parts[0] - .1 || t > 4.8) return; const c = this.rp(T, t), z = 1 - soft(span(t, 4.68, 4.8)), wob = t > this.proud ? .06 * Math.sin(t * (t > this.go ? 23 : 9)) : 0; x.save(); x.translate(c[0] - 4, c[1]); x.rotate(wob); x.scale(z * mix(1, .84, soft(span(t, this.go, this.go + .3))), z * mix(1, .84, soft(span(t, this.go, this.go + .3)))); this.bits.forEach(([p, g], i) => { const v = this.parts[i], k = span(t, v - .1, v + .16); if (!k) return; const from = [[-260, 0], [0, -340], [-300, -160], [60, -300]][i]; pin(x, [p[0] + from[0] * (1 - k), p[1] + from[1] * (1 - k)], 1, (1 - k) * 2, () => g(x, t > this.go ? 1.5 + .7 * Math.sin(t * 23) : t > this.proud ? .5 * Math.abs(Math.sin(t * 9)) : 0, t > this.go)); }); x.restore();
      },
    },

    // Void Convergence: the void does tricks
    voidconvergence: {
      len: 4.8, must: 3.4, a: .5, tw: 2.75, knot: 3.1,
      act(T, t, at) { for (const v of [.95, 1.55, 2.15]) if (at(v)) T.dip.v += 90; if (at(this.knot)) { T.jolt.v = 220; T.ear.v += 9; } if (at(4.45)) { T.dip.v -= 160; for (let i = 0; i < 6; i++) T.bit("puff", T.at2(-110 + 36 * i, -10 - 30 * (i % 2)), [30 * (i - 2.5), -50], .3, "#b48aff", 1.3); } },
      orb(x, t, z = 1) { glow(x, "#8a4aff", () => ink(x, oval(0, 0, 25), "#0c0818", 6)); line(x, oval(0, 0, 25), 5, "#a878ff"); const e = new Path2D(); e.arc(0, 0, 14, t * 16, t * 16 + 3.6); line(x, e, 4.5, "#c9a8ff"); fill(x, oval(0, 0, 5), "#e9dcff"); },
      pose(T, t, S) { const k = t > this.knot && t < 4.45; S.high = t > .06 && t < this.tw; S.big = t < .5 ? 1 : 0; S.joy = t > .9 && t < 2.4; S.shy = k; S.blink = 0; const v = t < .5 ? 0 : Math.sin((t - .5) * 10.47 / 1); return { high: S.high, top: [180, -96 - (t > .5 ? 14 * v : 0)], highL: t > .45 && t < this.tw, topL: [-186, -70 + (t > .5 ? 14 * v : 0)], R: S.high ? null : REST }; },
      over(T, x, h, S, t, R, at) {
        if (t < this.a - .06 || t > 4.47) return; const r = at(180, -100), l = at(-186, -74), str = (a, b, bend) => { const m = [mix(a[0], b[0], .5) + bend, mix(a[1], b[1], .5)]; line(x, path([a, m, b]), 6.5); line(x, path([a, m, b]), 2.6, "#e9dcff"); };
        if (t < this.knot) { const trick = Math.floor((t - .5) / .6), q = (Math.max(0, t - .5) % .6) / .6, w = span(t, this.tw, this.knot); const down = Math.sin(Math.PI * q) ** .7; const pos = (o, m) => { if (trick >= 2 && t < this.tw) { const a = (t - 1.7) * 9 * m + (m > 0 ? 1.57 : 1.57); return [o[0] + 84 * Math.cos(a), o[1] + 84 * Math.sin(a)]; } return [o[0] - 14 * m * down, o[1] + 34 + 150 * down]; }; const c = at(-38, -70); for (const [o, m] of [[l, -1], [r, 1]]) { let p = pos(o, m); if (w) { const a = w * 9 * m; const e = [c[0] + m * (170 - 110 * w) * Math.cos(a), c[1] + 60 * Math.sin(a)]; p = [mix(o[0], e[0], Math.min(1, w * 3)), mix(o[1] + 84, e[1], Math.min(1, w * 3))]; } str([o[0], o[1] + 8], p, 0); pin(x, p, 1.05, 0, () => this.orb(x, t * m)); if (!w) fist(x, h, o, 25); } }
        else { const k = 1; const e = [[-140, -92, 86, -120], [-146, -54, 92, -66], [-140, -14, 100, -34], [-120, -124, 60, -10]]; for (const [a, b, c, d] of e) { const p = at(a, b), q = at(c, d), m = [mix(p[0], q[0], .5), mix(p[1], q[1], .5) + 14], g = path([p, m, q]); line(x, g, 7); line(x, g, 3, "#e9dcff"); } for (const [a, b, m] of [[-150, -20, 1], [104, -46, -1]]) { const p = at(a, b); pin(x, [p[0], p[1] + 5 * Math.sin(t * 7 + a)], 1.05, 0, () => this.orb(x, t * .4 * m)); } }
      },
    },
    // Poly Bomb: it jumps to whoever stands nearest
    polybomb: {
      len: 4.6, must: 3.2, a: .75, b: 4.1, chew: [1.3, 3.5],
      act(T, t, at) { for (const v of [this.a, this.b]) if (at(v)) { T.jolt.v = 200; for (let i = 0; i < 11; i++) T.bit("puff", T.at2(-140 + 28 * i, -60 - 90 * Math.sin(i * .31)), [90 * (i / 5 - 1), -40 - 30 * (i % 3)], .42, i % 3 ? "#fff" : "#d3a8ff", 1.7 + .3 * (i % 3)); } if (at(2.3)) T.ear.v += 9; },
      sheep(x, t) {
        const b = 3 * Math.sin(t * 2.4), wool = "M-150 34C-196 14 -190 -40 -156 -48C-178 -92 -138 -126 -104 -116C-98 -160 -46 -178 -14 -154C16 -186 72 -174 82 -140C124 -146 152 -108 134 -76C174 -62 178 -4 146 14C140 40 120 60 100 60H-120C-138 60 -150 50 -150 34Z"; x.save(); x.translate(0, b); ink(x, P(wool), "#fbf8f1"); line(x, P("M-120 -78C-108 -92 -92 -92 -84 -80M30 -136C44 -146 60 -142 66 -128M92 -84C106 -92 122 -84 122 -70M78 -26C90 -36 108 -32 112 -18M52 -84C62 -94 76 -90 80 -80"), 5, "#cfc8bd");
        for (const m of [-1, 1]) turn(x, -44 + m * 62, -92, m * (.35 + (m > 0 && t > 2.3 && t < 2.6 ? .4 * Math.sin((t - 2.3) * 40) : 0)), () => ink(x, P(`M0 -14C${m * 30} -22 ${m * 56} -8 ${m * 58} 8C${m * 38} 20 ${m * 14} 18 0 12Z`), "#4a4350", 5.5)); ink(x, P("M-100 -84C-104 -128 16 -128 12 -84C10 -40 -4 14 -44 16C-84 14 -98 -40 -100 -84Z"), "#4a4350"); ink(x, P("M-104 -94C-112 -118 -90 -132 -74 -122C-64 -142 -26 -142 -16 -122C2 -132 22 -116 14 -92C-2 -80 -18 -84 -26 -92C-40 -80 -58 -82 -66 -92C-78 -82 -94 -82 -104 -94Z"), "#fbf8f1", 5.5);
        const bl = [1.0, 2.0, 3.2].some((v) => t > v && t < v + .12); for (const px of [-72, -16]) if (bl) line(x, P(`M${px - 12} -56H${px + 12}`), 6, "#fff"); else { ink(x, oval(px, -58, 15, 17), "#fff", 4.5); fill(x, oval(px + (px < -44 ? -1 : 1) * -5, -58, 6.5, 8), INK); } fill(x, P("M-54 -20C-50 -26 -38 -26 -34 -20C-36 -12 -52 -12 -54 -20Z"), "#e79aae"); const q = t > this.chew[0] && t < this.chew[1] ? Math.sin(t * 13) : 0; line(x, P(`M-60 ${-2 + 2 * q}Q${-44 + 9 * q} ${8 + 4 * Math.abs(q)} -28 ${-2 - 2 * q}`), 5, "#1c1722"); if (q) { const g = [-60 + 9 * q, 0]; line(x, P(`M${g[0] + 16} ${g[1] + 4}Q${g[0] - 14} ${g[1] - 2} ${g[0] - 34} ${g[1] + 12}`), 9); line(x, P(`M${g[0] + 16} ${g[1] + 4}Q${g[0] - 14} ${g[1] - 2} ${g[0] - 34} ${g[1] + 12}`), 4, "#7ed05a"); } x.restore();
      },
      pose(T, t, S) { S.high = t > .06 && t < .4; S.big = t < .4 ? 1 : 0; S.shy = t > .5 && t < this.a || t > this.b; S.blink = 0; return { high: S.high, R: S.high ? null : REST }; },
      draw(T, x, h, S, t, mine, at) {
        if (t < this.a || t > this.b) return false; above(x, () => { x.save(); x.translate(334, 283); x.transform(U[0], U[1], -.05, 1, 0, 0); this.sheep(x, t); x.restore(); }); T.desk(x, h); T.mousePic(x, T.onM?.() || on(PAD[0] + 90, PAD[1] + 60), h); x.save(); x.beginPath(); x.rect(0, 0, W, H); x.clip(); x.translate(334, 283); x.transform(U[0], U[1], -.05, 1, 0, 0); x.beginPath(); x.moveTo(-104, -70); x.lineTo(16, -70); x.lineTo(16, 40); x.lineTo(-104, 40); x.clip(); this.sheep(x, t); x.restore();
        for (const [c, p, d] of [[at(-92, 14), on(120, 82), -1], [at(74, 10), on(392, 60), 1]]) { const l = limb(c, [p[0], p[1] - 6 * Math.max(0, Math.sin(t * 9 + d))], 10 * d, 36, 32); ink(x, l.all, "#4a4350"); line(x, P(`M${p[0]} ${p[1] - 6 * Math.max(0, Math.sin(t * 9 + d)) - 2}v13`), 4.5); } const k = soft(span(t, this.a + .2, this.a + .35)); pin(x, at(64, -196), k, 0, () => { ink(x, P("M-22 14C-30 -14 -10 -34 10 -28C30 -24 40 4 60 20C36 30 -8 32 -22 14Z"), "#3a3650", 5.5); ink(x, P("M-18 -14L-46 -8L-18 2Z"), "#e0ad45", 4.5); fill(x, oval(-4, -14, 5), "#ff4a5a"); }); return true;
      },
      over(T, x, h, S, t) { if (t > .34 && t < this.a) { const q = span(t, .34, this.a), a = on(120, 90), e = T.at2(-20, -60); pin(x, [mix(a[0], e[0], q), mix(a[1], e[1], q) - 150 * Math.sin(Math.PI * q)], 1, t * 8, () => { ink(x, oval(0, 0, 21), "#b06aff", 5.5); line(x, P("M-9 -6C-2 -14 10 -8 7 1C4 8 -6 7 -5 0"), 4.5, "#f1dcff"); }); } },
    },
    // Storm, Earth, Fire: three of him, one chair
    stormearthfire: {
      len: 4.7, must: 3.3, a: .5, c: [.75, 1.15, 1.55], tip: 2.7, fall: 3.35, b: 4.15,
      act(T, t, at) { if (at(this.a)) for (let i = 0; i < 9; i++) T.bit("puff", T.at2(-120 + 30 * i, -50 - 60 * (i % 2)), [80 * (i / 4 - 1), -50], .36, ["#8fd0ff", "#d2a070", "#ff9a5a"][i % 3], 1.8); this.c.forEach((v) => { if (at(v + .16)) T.jolt.v = 150; }); if (at(this.fall + .34)) { T.jolt.v = 420; T.hop.v = -340; for (let i = 0; i < 8; i++) T.bit("puff", [190 + 34 * i, 250], [60 * (i - 3.5), -70], .4, "#fff", 1.5); } if (at(this.b)) for (let i = 0; i < 9; i++) T.bit("puff", T.at2(-120 + 30 * i, -50 - 60 * (i % 2)), [70 * (i / 4 - 1), -50], .36, "#fff", 1.8); },
      pose(T, t, S) { S.high = t > .06 && t < .44; S.big = t < .44 ? 1 : 0; S.joy = t > this.b; S.blink = 0; return { high: S.high, R: S.high ? null : REST }; },
      draw(T, x, h, S, t) {
        if (t < this.a || t > this.b) return false; const col = [["#9a6a3f", "#d8a878"], ["#e2502a", "#ffb03a"], ["#3f86d8", "#bfe8ff"]], sway = t > 1.8 ? (t < this.fall ? .05 + .26 * soft(span(t, 1.9, this.fall)) : 0) * Math.sin((t - 1.8) * 5.2) : 0, f = span(t, this.fall, this.fall + .34);
        above(x, () => { for (let i = 0; i < 3; i++) { const v = this.c[i], k = span(t, v, v + .16); if (!k) continue; let p = [318 + 210 * sway * i * (1 + .3 * i), 266 - 63 * i - 260 * (1 - k * k)], q = sway * (i + .4), s = .5; const load = this.c.slice(i + 1).filter((w) => t > w + .16).length, sq = 1 - .1 * load; p[1] += [0, 9, 17][i] * span(t, 1.71, 1.8); if (f) { const g = [[318, 262], [196, 268], [452, 274]][i]; p = [mix(p[0], g[0], f), mix(p[1], g[1], f * f) - 34 * Math.sin(Math.PI * f)]; q = (1 - f) * q + [0, -.5, .5][i] * Math.sin(Math.PI * f); }
          const shy = t > 1.9 && t < this.fall + .5; T.free(x, h, { ...S, high: false, highL: false, big: 0, shy, joy: t > this.fall + .55, dizzy: false }, p, q, s * (1 + .06 * load), s * sq, [[[-104, -30], t > 1.9 && !f && i ? [-190, -70 - 26 * Math.sin(t * 15 + i)] : [-120, 30], 10], [[104, -30], t > 1.9 && !f && i ? [190, -70 + 26 * Math.sin(t * 15 + i)] : [120, 30], -10]]);
          pin(x, p, 1, q, () => { x.transform(U[0], U[1], -.05, 1, 0, 0); x.scale(s, s * sq); line(x, P("M-120 -112C-60 -142 40 -144 104 -112"), 34); line(x, P("M-120 -112C-60 -142 40 -144 104 -112"), 22, col[i][0]); turn(x, 106, -112, .3 + .2 * Math.sin(t * 6 + i), () => { ink(x, P("M0 -8L52 -22L44 2L58 18L0 10Z"), col[i][0]); }); line(x, P(["M-22 -120L-8 -136L6 -120", "M-18 -122C-14 -138 -4 -132 -6 -144C8 -134 6 -124 2 -122", "M-14 -140L-6 -128L-14 -128L-4 -116"][i]), 6, col[i][1]); }); } });
        T.desk(x, h); T.mousePic(x, on(PAD[0] + 90, PAD[1] + 60), h); if (t > this.a && f < 1) { x.save(); x.restore(); } return true;
      },
    },
    // Holy Word: Salvation: the light has trouble finding him
    holywordsalvation: {
      len: 4.7, must: 3.3, x0: [[.4, 0], [1.15, -200], [2.0, 190], [2.85, -160], [3.35, 0], [9, 0]],
      beam(t) { const k = this.x0, i = Math.max(0, k.findIndex(([v], j) => t < k[j + 1]?.[0])); return mix(k[Math.max(0, i - 1)][1], k[i][1], soft(span(t, k[i][0], k[i][0] + .26))); },
      act(T, t, at) { const b = this.beam(t - .24), u = t > .7 && t < 4.4; T.sc.lean = u ? -b * .0014 : 0; for (const v of [1.15, 2.0, 2.85]) if (at(v)) T.ear.v += 5; if (at(3.3)) T.dip.v -= 200; if (at(3.5)) { T.jolt.v = 90; for (let i = 0; i < 7; i++) T.bit("spark", T.at2(-90 + 30 * i, -150), [40 * (i - 3), -90], .5, "#fff0a8", .7); } },
      pose(T, t, S) { const g = t > 3.0 && t < 4.3, b = this.beam(t); S.high = t > .06 && t < .5 || g; S.big = t < .4 ? 1 : 0; S.glance = !g && Math.abs(b) > 60 ? Math.sign(-b) : 0; S.shy = t > 1.3 && t < 3.0; S.cross = t > 2.6 && t < 3.3; S.joy = t > 3.5; S.blink = 0; return { high: S.high, top: [g ? 176 : 184, g ? -92 : -88], R: S.high ? null : REST }; },
      over(T, x, h, S, t) {
        const o = soft(span(t, .4, .62)) * (1 - soft(span(t, 4.35, 4.6))); if (!o) return; const c = 326 + this.beam(t) * .92 + 3 * Math.sin(t * 40) * (t > 3.35 && t < 3.6 ? 1 : 0), d = P(`M${c - 50} -10H${c + 50}L${c + 118} 300H${c - 118}Z`); x.save(); x.globalAlpha = o; fill(x, d, "rgba(255,238,150,.34)"); fill(x, P(`M${c - 26} -10H${c + 26}L${c + 70} 300H${c - 70}Z`), "rgba(255,250,210,.3)"); fill(x, oval(c, 300, 118, 26), "rgba(255,238,150,.42)"); for (let i = 0; i < 7; i++) { const q = (t * .4 + i * .143) % 1; pin(x, [c + (60 + 40 * (1 - q)) * Math.sin(i * 2.3), 280 - 250 * q], Math.sin(Math.PI * q), 0, () => { fill(x, star(9, 4, .4), "#fff"); }); } line(x, P(`M${c - 58} 5H${c + 58}`), 26); line(x, P(`M${c - 58} 5H${c + 58}`), 14, "#f3cf5a"); x.restore();
      },
    },
    // Divine Storm: he is not as young as he was
    divinestorm: {
      len: 4.7, must: 3.3, a: .45, crack: 1.35, fix: 3.0, ok: 3.75,
      act(T, t, at) { const s = t > this.crack && t < this.ok; T.sc.lean = s ? .24 + .012 * Math.sin(t * 34) : 0; T.sc.crouch = s ? 16 : 0; if (at(this.crack)) { T.jolt.v = 420; T.ear.v += 14; T.bit("bigstar", T.at2(120, -140), [0, 0], .32, "#ffe27a", 2.2); } if (at(this.fix)) T.bit("puff", T.at2(100, -110), [0, -40], .3, "#fff0a8", 1.4); if (at(this.ok)) { T.dip.v -= 300; T.bit("ting", T.at2(-30, -150), [0, 0], .25, "#fff0a8", 1.3); } if (t > this.a && t < this.crack && at(this.a + Math.floor((t - this.a) / .1) * .1)) T.bit("spark", [334 + 230 * Math.cos(t * 30), 230 + 20 * Math.sin(t * 30)], [80 * Math.sin(t * 30), -60], .35, "#ffd84a", .8); },
      pose(T, t, S) { const p = t > this.crack && t < this.ok, r = t > 2.0 && t < this.ok; S.high = t > .06 && t < this.a || r; S.big = t < this.crack || t > this.crack && t < this.crack + .5 ? 1 : 0; S.shy = p; S.joy = t > this.ok; S.blink = t > this.ok && t < this.ok + .1 ? 1 : 0; return { high: S.high, top: r ? [132, -128 + 5 * Math.sin(t * 14)] : [184, -88], R: S.high ? null : t < this.crack ? T.at2(130, 0) : REST }; },
      over(T, x, h, S, t, R, at) {
        if (t > this.a && t < this.crack + .1) { const k = soft(span(t, this.a, this.a + .12)) * (1 - span(t, this.crack, this.crack + .1)), a = t * 26, c = at(0, -14); x.save(); x.globalAlpha = k; for (const [r, w, q] of [[250, 15, 0], [214, 8, .7], [276, 6, 1.6]]) for (const o of [0, Math.PI]) { const ds = [[]]; for (let i = 0; i <= 16; i++) { const b = -a + q + o + i * .13, X = r * Math.cos(b), s = Math.sin(b); if (s < -.05 && Math.abs(X) < 158) { if (ds.at(-1).length) ds.push([]); } else ds.at(-1).push([c[0] + X, c[1] + r * .24 * s]); } for (const d of ds) if (d.length > 1) { line(x, path(d), w + 9); line(x, path(d), w, w > 10 ? "#ffd84a" : "#fff6cf"); } } x.restore(); if (Math.sin(-a) > 0 || Math.abs(Math.cos(a)) > .72) pin(x, [c[0] + 236 * Math.cos(-a), c[1] + 56 * Math.sin(-a)], k, 1.57 - a, () => { line(x, P("M0 60V-10"), 19); line(x, P("M0 60V-10"), 9, "#8a5a34"); ink(x, P("M-40 -34H40V4H-40Z"), "#eef2f8"); fill(x, P("M-22 -34H-8V4H-22ZM8 -34H22V4H8Z"), "#e2b13f"); }); }
        if (t > this.crack && t < this.ok) { const c = at(140, -96); for (let i = 0; i < 3; i++) { const q = .5 + .5 * Math.sin(t * 15 - i), d = P(`M${c[0] + 14 + i * 18} ${c[1] - 26 + i * 24}l${14 + 9 * q} ${-9 + i * 7}l-4 13l${16 + 9 * q} ${-7 + i * 7}`); line(x, d, 13); line(x, d, 5.5, "#ff5a4a"); } }
        if (t > this.fix && t < this.ok) { const c = at(134, -112), q = soft(span(t, this.fix, this.fix + .2)) * (1 - soft(span(t, this.ok - .15, this.ok))); glow(x, "#ffe27a", () => fill(x, oval(c[0], c[1], (34 + 4 * Math.sin(t * 12)) * q), "rgba(255,236,150,.75)")); if (R?.p) fist(x, h, [c[0], c[1] + 4], 22); }
      },
    },
    // Falling Sword: it is really in there now
    fallingsword: {
      len: 4.8, must: 3.4, land: .95, pulls: [1.7, 2.3, 2.9], out: 3.75, c: () => on(110, 104),
      act(T, t, at) { if (at(this.land)) { T.jolt.v = 560; T.hop.v = -430; for (let i = 0; i < 6; i++) T.bit("rock", this.c(), [110 * (i - 2.5), -190 - 40 * (i % 3)], .5, "#d9d4c5", .7); for (const m of [-1, 1]) T.bit("puff", this.c(), [m * 110, -30], .36, "#fff", 1.6); } const p = this.pulls.some((v) => t > v && t < v + .42); T.sc.lean = p ? -.12 : 0; for (const v of this.pulls) if (at(v)) T.ear.v += 5; if (p && at(this.pulls.findLast((v) => t > v) + .1)) T.bit("drop", T.at2(-120, -120), [-50, -90], .4, "#8fd6ff", .8); if (at(this.out + .34)) { T.jolt.v = 120; T.bit("puff", on(70, 130), [0, -40], .3, "#fff", 1.2); } if (at(4.55)) for (let i = 0; i < 3; i++) T.bit("puff", [this.c()[0] + 30 * (i - 1), this.c()[1] - 20], [20 * (i - 1), -50], .3, "#fff", 1.3); },
      pull(t) { const v = this.pulls.findLast((q) => t > q); return v && t < v + .5 ? soft(span(t, v, v + .1)) * (1 - soft(span(t, v + .4, v + .5))) : 0; },
      pose(T, t, S) { const g = t > 1.35 && t < 3.45, k = this.pull(t), a = this.c(); S.high = t > .06 && t < .6; S.big = t < .6 ? 1 : 0; S.cross = k > .3; S.shy = t > this.land && t < 1.6 || t > 3.45; S.blink = k > .3 ? 1 : 0; const h = [a[0] + 7 + 8 * k + (k ? 2 * Math.sin(t * 70) : 0), a[1] - 96 - 7 * k]; return { high: S.high, R: S.high ? null : REST, L: t > .5 && t < 4.6 ? g ? h : T.at2(-122, 8) : null, mouse: (m) => t > .56 && t < 4.64 ? hide(m) : m }; },
      sword(x) { ink(x, P("M-15 -96L-13 2H13L15 -96Z"), "#dfe6ee", 6); line(x, P("M0 -88V-6"), 5, "#aab6c4"); ink(x, P("M-46 -112C-30 -102 30 -102 46 -112L42 -92C24 -86 -24 -86 -42 -92Z"), "#d8a83a", 5.5); line(x, P("M0 -112V-148"), 19); line(x, P("M0 -112V-148"), 10, "#5a4a3a"); ink(x, oval(0, -156, 12), "#d8a83a", 5.5); },
      over(T, x, h, S, t) {
        const c = this.c(); if (t > .45 && t < this.land) { const k = span(t, .45, this.land); fill(x, oval(c[0], c[1], 20 + 40 * k, 8 + 16 * k), `rgba(20,20,30,${.45 * k})`); } if (t < .7 || t > 4.6) return; const k = span(t, .7, this.land), w = t > this.land ? .16 * Math.exp(-(t - this.land) * 6) * Math.sin((t - this.land) * 44) : 0, q = this.pull(t), f = span(t, this.out, this.out + .34), a = f * f * 1.6; if (k === 1) { ink(x, oval(c[0], c[1] + 2, 26, 11), "#2a2730", 4.5); line(x, P(`M${c[0] - 24} ${c[1] + 4}l-22 8l-14 -4M${c[0] + 24} ${c[1] + 2}l20 9l16 -2M${c[0] - 4} ${c[1] + 12}l-6 14`), 4.5); } x.save(); if (!f) { x.beginPath(); x.rect(-50, -300, 800, c[1] + 306); x.clip(); } pin(x, [c[0] - 26 * f, c[1] + 16 * (1 - f) - 420 * (1 - k * k) - 5 * q], (t > 4.5 ? 1 - span(t, 4.5, 4.6) : 1) * 1.12, w + .07 * q - a, () => this.sword(x)); x.restore();
        if (t > 1.4 && t < 3.45) { const p = [c[0] + 8 + 8 * q, c[1] - 134 - 6 * q], l = limb(T.at2(-84, 2), p, -16, 66, 52); ink(x, l.all, h.skin); T.arm(x, l, h); fist(x, h, p, 25); }
      },
    },
    // Locust Swarm: anything flat and dark must be a leaf
    locustswarm: {
      len: 4.6, must: 3.2, a: .6, b: 3.0, home: 3.7,
      act(T, t, at) { if (at(.35)) T.ear.v += 9; if (t > this.a && t < this.b && at(this.a + Math.floor((t - this.a) / .14) * .14)) { const n = Math.floor((t - this.a) / .14); T.bit("shard", on(40 + 140 * (n * .618 % 1), 44 + 96 * (n * .37 % 1)), [60 * Math.sin(n * 2), -120], .4, T.hero.pad, .45); } if (at(this.b + .1)) T.jolt.v = 60; if (at(4.3)) for (let i = 0; i < 4; i++) T.bit("puff", on(60 + 34 * i, 60 + 40 * (i % 2)), [0, -40], .3, "#e9ddff", 1.4); },
      bug(x, i, t, eat) { ink(x, oval(0, 0, 17, 11), ["#7ad04a", "#46b8a0", "#a58ae8"][i % 3], 4.5); for (const m of [-1, 1]) { x.save(); x.rotate(eat ? .2 * m : .8 * m * Math.sin(t * 60 + i)); fill(x, oval(6, m * 10 - 4, 14, 6), "rgba(230,250,255,.8)"); line(x, oval(6, m * 10 - 4, 14, 6), 3); x.restore(); } ink(x, oval(-17, 1, 8.5), "#3b3252", 4); fill(x, oval(-20, -2, 3), "#7dffb0"); },
      pose(T, t, S) { S.high = t > .06 && t < .6; S.big = t < .5 || t > this.b + .1 && t < this.b + .7 ? 1 : 0; S.glance = t > .6 && t < this.b ? 1 : 0; S.shy = t > this.b && t < this.home + .3; S.joy = false; S.blink = 0; return { high: S.high, R: S.high ? null : REST, L: t > this.a - .1 && t < 4.36 ? T.at2(-122, 8) : null, mouse: (m) => t > this.a && t < 4.34 ? { ...m, gone: false } : m }; },
      over(T, x, h, S, t, R, at) {
        if (t < .4 || t > 4.34) return; const bites = [[40, 40], [188, 44], [44, 138], [184, 140], [112, 34], [34, 92], [192, 92], [116, 146], [72, 60], [160, 62], [68, 122], [158, 120], [112, 60], [58, 96], [172, 96], [112, 124], [138, 60], [136, 124], [138, 92], [214, 44], [212, 116], [218, 80], [210, 142], [206, 66]];
        x.save(); x.transform(U[0], U[1], V[0], V[1], A[0], A[1]); bites.forEach(([u, v], i) => { const k = soft(span(t, this.a + .3 + i * .08, this.a + .38 + i * .08)); if (!k) return; for (const [a, b, r] of [[-13, -5, 17], [9, -9, 17], [2, 11, 18]]) fill(x, oval(clamp(u + a, 44, 218), clamp(v + b, 40, 138), r * k * 1.25), h.desk[0]); }); x.restore();
        if (t > this.a + .1) T.mousePic(x, on(112, 92), h);
        for (let i = 0; i < 9; i++) { const s = at(0, -110), out = soft(span(t, .4 + i * .05, .95 + i * .05)), back = soft(span(t, this.b + i * .04, this.home + i * .04)), n = Math.floor((t + i * .31) / .5), e = on(44 + 170 * ((n * .618 + i * .37) % 1), 40 + 100 * ((n * .41 + i * .23) % 1)), e1 = on(44 + 170 * (((n + 1) * .618 + i * .37) % 1), 40 + 100 * (((n + 1) * .41 + i * .23) % 1)), q = soft(span((t + i * .31) % .5, .34, .5)), g = [mix(e[0], e1[0], q), mix(e[1], e1[1], q) - 26 * Math.sin(Math.PI * q)], p = [mix(mix(s[0], g[0], out), s[0], back), mix(mix(s[1], g[1], out) - 60 * Math.sin(Math.PI * out), s[1], back) - 70 * Math.sin(Math.PI * back)]; if (!out || back === 1) continue; const eat = out === 1 && !back && !q; pin(x, [p[0] + 5 * Math.sin(t * 20 + i), p[1] + (eat ? 2 * Math.sin(t * 40 + i) : 6 * Math.sin(t * 17 + i))], (back ? 1.35 : 1) * Math.min(1, out * 4), back ? 2.4 : 0, () => this.bug(x, i, t, eat)); }
      },
    },
    // Divine Reckoning: and here is the bill
    divinereckoning: {
      len: 4.7, must: 3.3, a: .9, z: 2.6, off: 3.9,
      act(T, t, at) { if (at(.42)) { T.jolt.v = 160; } if (t > this.a && t < this.z && at(this.a + Math.floor((t - this.a) / .17) * .17)) T.dip.v += 26; if (at(this.z + .2)) { T.ear.v += 9; T.jolt.v = 90; } if (at(this.off)) for (let i = 0; i < 6; i++) T.bit("spark", on(70 + 40 * i, 60), [30 * (i - 2.5), -130], .5, "#ffd257", .8); },
      pose(T, t, S) { const s = t > this.z + .2 && t < this.off; S.high = t > .06 && t < .4; S.big = t < .4 || s && t < this.z + .8 ? 1 : 0; S.shy = s; S.glance = t > this.a && t < this.z ? 1 : 0; S.joy = t > this.off + .1; S.blink = 0; return { high: S.high, R: S.high ? null : REST, L: t > .3 && t < 4.4 ? T.at2(-122, 8) : null, mouse: (m) => t > .36 && t < 4.42 ? hide(m) : m }; },
      over(T, x, h, S, t) {
        if (t > .4 && t < 4.42) edged(T, x, (x) => this.all(x, t), "b");
      },
      all(x, t) {
        const c = on(112, 60), z = soft(span(t, .4, .52)) * (1 - soft(span(t, 4.3, 4.42))), n = span(t, this.a, this.z), sh = t > this.a && t < this.z ? 1.5 * Math.sin(t * 60) : 0, burn = span(t, this.off, 4.3), len = (28 + 178 * n) * (1 - burn);
        x.save(); x.translate(c[0] + sh, c[1]); x.scale(z, z); if (n) { const d = []; for (let i = 0; i <= 16; i++) { const s = i / 16; d.push([-6 - 34 * s + 9 * Math.sin(s * 6 + t * 2), 6 + len * s]); } const L = d.map(([a, b]) => [a - 40, b]), R = d.map(([a, b]) => [a + 40, b]).reverse(), e = L[16], g = R[0], zz = []; for (let i = 1; i < 8; i++) zz.push([mix(e[0], g[0], i / 8), e[1] + (i % 2 ? 9 : 0)]); const p = path([...L, ...zz, ...R], true); ink(x, p, "#fffdf4", 5.5); x.save(); x.clip(p); for (let i = 0; i < 14; i++) { const y = len + 6 - 17 * i - 14; if (y < 6) break; const o = d[clamp(Math.round((y - 6) / len * 16), 0, 16)][0]; line(x, P(`M${o - 28} ${y}h${22 + 9 * (i * 3 % 3)}`), 4.5, "#8d8794"); line(x, P(`M${o + 16} ${y}h13`), 4.5, i ? "#c2342e" : "#111"); } x.restore(); if (burn) { const y = 6 + len; glow(x, "#ffb03a", () => { for (let i = 0; i < 5; i++) pin(x, [d[16][0] - 34 + 17 * i, y], .7 + .25 * Math.sin(t * 30 + i * 2), 0, () => { ink(x, P("M-14 8C-18 -10 -4 -16 0 -34C10 -18 18 -8 13 8Z"), "#ffb03a", 4); }); }); } }
        ink(x, P("M-62 -44H62L70 14C72 22 66 26 58 26H-58C-66 26 -72 22 -70 14Z"), "#b3202c", 6); ink(x, P("M-50 8H50V18H-50Z"), "#2a1418", 4); ink(x, P("M-40 -34H40V-10H-40Z"), "#2a1418", 4.5); x.font = "700 24px BuddyKeys, Rajdhani, sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillStyle = "#ffd257"; x.fillText(String(Math.floor(99999 * n * n)).padStart(5, "0"), 0, -21); x.fillStyle = "#ffd257"; for (const m of [-1, 1]) fill(x, oval(m * 54, -22, 5), t > this.a && Math.sin(t * 24 + m) > 0 ? "#fff3b0" : "#e0a63a"); x.restore();
      },
    },
    // Blunt Force Gun: the biggest shell there is. Not the fastest
    bluntforcegun: {
      len: 5.0, must: 3.4, fire: .75, snail: 1.6,
      act(T, t, at) { if (at(this.fire)) { T.jolt.v = 520; T.lean.v -= 5; T.ear.v += 12; for (let i = 0; i < 8; i++) T.bit("puff", [70 - 6 * i, 150 + 10 * (i % 3)], [-120 + 34 * i, -90 + 50 * (i % 4)], .45, i % 3 ? "#fff" : "#ffd08a", 1.7); } if (t > 1.7 && t < 4 && at(1.7 + Math.floor((t - 1.7) / .55) * .55)) T.dip.v += 60; },
      pose(T, t, S) { const g = t > .06 && t < this.fire + .2; S.high = g; S.big = g ? 1 : 0; S.glance = t > 1.2 && t < 4.4 ? 1 : 0; S.bored = t > 1.9 && t < 4.4 ? 1 : 0; S.cross = false; S.joy = false; S.shy = t > 3.0 && t < 3.6; S.blink = t > 2.5 && t < 2.62 ? 1 : 0; const n = Math.max(0, Math.sin(t * 12)); return { high: S.high, R: S.high ? null : [REST[0], REST[1] - (t > 1.4 && t < 4.3 ? 14 * n : 0)], L: t > .5 && t < 4.76 ? T.at2(-122, 8) : null, mouse: (m) => t > .56 && t < 4.78 ? hide(m) : m }; },
      over(T, x, h, S, t) {
        if (t < this.fire || t > 4.8) return; const q = t - this.fire, a = on(120, 56), px = [mix(96, a[0] + 44, soft(span(q, 0, .5))) - 15 * Math.max(0, q - .5), mix(168, a[1] - 22, soft(span(q, 0, .5))) + 4 * Math.sin(t * 3) + 5 * q], z = soft(span(q, 0, .22)) * (1 - soft(span(t, 4.62, 4.8))); fill(x, oval(px[0], a[1] + 48 + 4 * q, 70 * z, 16 * z), "rgba(20,20,20,.28)");
        pin(x, px, 1.28 * z, .05 + .02 * Math.sin(t * 5), () => { ink(x, P("M54 -40H-14C-52 -40 -84 -18 -90 0C-84 18 -52 40 -14 40H54Z"), "#d8a03a", 7); ink(x, P("M-26 -40C-58 -38 -84 -18 -90 0C-84 18 -58 38 -26 40Z"), "#c8382c", 6); ink(x, P("M42 -44H62V44H42Z"), "#8b6a2a", 5.5); line(x, P("M-10 -26H28"), 7, "#f3d58a"); line(x, P("M-68 -14C-60 -22 -50 -27 -40 -29"), 6, "#f0867a"); ink(x, oval(-30, -8, 10, 12), "#fff", 4); ink(x, oval(-4, -8, 10, 12), "#fff", 4); for (const m of [-33, -7]) { fill(x, oval(m, -5, 4.5), INK); } line(x, P("M-42 -20H-16M-14 -20H8"), 7); line(x, P("M-26 16H-8"), 5); });
        if (t > 1.0) for (const i of [0, 1]) { const e = (t * .5 + i * .5) % 1; x.save(); x.globalAlpha = .8 * (1 - e) * z; pin(x, [px[0] + 90 + 34 * e, px[1] - 10 - 34 * e], .5 + .6 * e, 0, () => ink(x, oval(0, 0, 13), "#fff", 4.5)); x.restore(); }
        if (t > this.snail) { const s = span(t, this.snail, 4.5), w = Math.abs(Math.sin(t * 9)), p = [mix(300, 16, s), mix(388, 332, s)]; pin(x, p, 1.05 * soft(span(t, this.snail, this.snail + .15)) * (1 - soft(span(t, 4.3, 4.5))), .17, () => { ink(x, P(`M${-40 - 5 * w} 0C${-50 - 5 * w} -22 -28 -30 -18 -14L-6 -4H${34 + 4 * w}C${46 + 4 * w} 2 40 10 30 10H-30C-38 10 -40 6 ${-40 - 5 * w} 0Z`), "#b8d878", 5); for (const m of [-38, -27]) { line(x, P(`M${m - 3 * w} -18l-6 -17`), 9); line(x, P(`M${m - 3 * w} -18l-6 -17`), 3.5, "#b8d878"); fill(x, oval(m - 6 - 3 * w, -37, 5.5), INK); fill(x, oval(m - 8 - 3 * w, -39, 2), "#fff"); } ink(x, oval(6, -20, 25), "#d87a5a", 5.5); line(x, P("M6 -20C10 -26 18 -18 12 -11C4 -4 -8 -12 -6 -24C-2 -38 20 -36 23 -20"), 4.5); line(x, P(`M-40 -1Q-36 4 -30 1`), 3.5); }); }
      },
    },
    // Bloodlust: the whole street gets to hear it
    bloodlust: {
      len: 4.6, must: 3.2, howl: [.5, 1.35], hit: 2.6,
      act(T, t, at) { const o = this.howl.findLast((v) => t > v); if (o && t < o + .7) { T.sc.crouch = -10; if (at(o + .02)) T.dip.v -= 160; T.jolt.x = .9 * Math.sin(t * 60); } else T.sc.crouch = 0; if (at(this.hit)) { T.jolt.v = 260; T.dip.v += 420; T.ear.v += 14; T.bit("bigstar", T.at2(-30, -196), [0, 0], .3, "#ffe27a", 2); for (let i = 0; i < 4; i++) T.bit("puff", T.at2(-50 + 30 * i, -180), [50 * (i - 1.5), -60], .3, "#fff", 1.1); } },
      pose(T, t, S) { const o = this.howl.some((v) => t > v && t < v + .7); S.high = t > .06 && t < .44; S.big = t < .4 || o ? 1 : 0; S.blink = o ? 1 : 0; S.shy = t > this.hit; if (t > 4.1) { S.shy = false; } S.joy = false; return { high: S.high, R: S.high ? null : REST }; },
      over(T, x, h, S, t, R, at) {
        const m = soft(span(t, .3, .7)) * (1 - soft(span(t, 3.9, 4.3))); if (m) { const p = [96, 76 + 60 * (1 - m)]; x.save(); x.globalAlpha = m; glow(x, "#ffb0a0", () => ink(x, oval(p[0], p[1], 50), "#ff8a76", 6)); for (const [a, b, r] of [[-16, -14, 11], [18, 8, 14], [-10, 22, 7]]) fill(x, oval(p[0] + a, p[1] + b, r), "#e0604f"); x.restore(); }
        for (const v of this.howl) for (let i = 0; i < 3; i++) { const q = (t - v - i * .16) / .6; if (q <= 0 || q >= 1) continue; const c = at(-40, -150), r = 60 + 150 * q; x.save(); x.globalAlpha = 1 - q; const d = new Path2D(); d.arc(c[0], c[1], r, -2.5, -.7); line(x, d, 14); line(x, d, 6, "#ff8a76"); x.restore(); }
        const f = span(t, this.hit - .42, this.hit), g = t - this.hit, e = at(-30, -206); if (f && g < 1.5) { const p = g < 0 ? [mix(660, e[0], f), mix(120, e[1], f) - 60 * Math.sin(Math.PI * f)] : [e[0] - 4 * Math.min(g, 1), e[1] + 3 * Math.min(1, g * 8)], k = g > 1.2 ? (g - 1.2) : 0; pin(x, [p[0] - 200 * k, p[1] + 900 * k * k - 60 * k], 1.2, g < 0 ? t * 16 : .12 - 3 * k, () => { ink(x, P("M-52 8C-58 -14 -30 -26 -4 -20C18 -16 44 -14 54 0C58 10 52 16 42 16H-40C-48 16 -52 14 -52 8Z"), "#e88ab0", 6); ink(x, P("M-52 8C-58 -14 -30 -26 -8 -20C-2 -8 -6 4 -12 14H-40C-48 16 -52 14 -52 8Z"), "#c8527f", 5.5); ink(x, oval(-34, -14, 13), "#fff", 5); line(x, P("M-50 20H46"), 7); }); }
      },
    },
    // Hinterland Blast: that charge has to go somewhere
    hinterlandblast: {
      len: 4.6, must: 3.2, a: .45, z: 1.15, stick: [1.7, 2.1, 2.5], zap: 3.6,
      act(T, t, at) { if (t > this.a && t < this.z) T.jolt.x = 1.6 * Math.sin(t * 90); if (at(this.z)) { T.ear.v += 12; for (let i = 0; i < 7; i++) T.bit("spark", T.at2(-100 + 26 * i, -20), [40 * (i - 3), -120], .35, "#7de3ff", .7); } this.stick.forEach((v) => { if (at(v)) { T.dip.v += 90; T.jolt.v = 60; } }); if (at(this.zap)) { T.jolt.v = 240; T.hop.v = -200; for (let i = 0; i < 9; i++) T.bit("spark", T.at2(-110 + 24 * i, -20 - 20 * (i % 3)), [60 * (i - 4), -150 + 40 * (i % 3)], .4, "#7de3ff", .9); } },
      pose(T, t, S) { const z = t > this.z && t < this.zap; S.high = t > .06 && t < this.z; S.big = t < this.z ? 1 : 0; S.shy = z; S.joy = t > this.zap + .15; S.blink = 0; return { high: S.high, R: S.high ? null : REST }; },
      over(T, x, h, S, t, R, at) {
        if (t > this.a && t < this.z) { const s = R?.p || at(190, -90), n = Math.floor(t * 18), d = [], e = [-20, 60]; for (let i = 0; i <= 8; i++) d.push([mix(s[0], e[0], i / 8), mix(s[1] - 30, e[1], i / 8) - 70 * Math.sin(Math.PI * i / 8) + (i % 8 ? 24 * Math.sin(n * 2.3 + i * 4) : 0)]); line(x, path(d), 27); line(x, path(d), 15, "#5fd0ff"); line(x, path(d), 6, "#fff"); }
        if (t > this.z && t < this.zap) { const k = 1 - Math.exp(-(t - this.z) * 12) * Math.cos((t - this.z) * 30), c = at(-38, -36), n = 26, d = []; for (let i = 0; i <= n * 2; i++) { const a = Math.PI * (-.08 + 1.16 * i / (n * 2)), r = (i % 2 ? 126 + 12 * Math.sin(i * 7) + 5 * Math.sin(t * 30 + i) : 88) * k; d.push([c[0] + r * Math.cos(a), c[1] + r * .82 * Math.sin(a)]); } const p = path([...d, at(-90, -44), at(-62, -58), at(-38, -48), at(-14, -58), at(14, -44)], true); ink(x, p, "#ff6a2a"); for (let i = 0; i < 7; i++) { const a = Math.PI * (.08 + .14 * i); line(x, P(`M${c[0] + 44 * Math.cos(a)} ${c[1] + 36 * Math.sin(a)}L${c[0] + 80 * Math.cos(a)} ${c[1] + 66 * Math.sin(a)}`), 4.5, "#c8421a"); } line(x, path([at(-60, -16), at(-38, -24), at(-16, -14)]), 6);
          for (let i = 0; i < 3; i++) { const q = (t * 3 + i * .37) % 1; if (q < .3) { const a = Math.PI * (.1 + .8 * ((Math.floor(t * 3 + i * .37) * .618 + i * .3) % 1)), b = [c[0] + 132 * Math.cos(a), c[1] + 108 * Math.sin(a)], z = P(`M${b[0]} ${b[1]}l${14 * Math.cos(a) + 7} ${10}l-9 5l${16 * Math.cos(a)} 13`); line(x, z, 11); line(x, z, 4.5, "#8fe6ff"); } }
          const it = [[-108, 14, -.4], [40, 12, .5], [-40, 60, .1]]; this.stick.forEach((v, i) => { const q = span(t, v - .3, v); if (!q) return; const e = at(it[i][0], it[i][1]), s = [[-60, 200], [640, 330], [330, 540]][i]; pin(x, [mix(s[0], e[0], q * q), mix(s[1], e[1], q * q)], 1.1, it[i][2] + (1 - q) * 5, () => this.thing(x, i)); }); }
        if (t > this.zap && t < this.zap + .8) { const g = t - this.zap, it = [[-108, 14], [40, 12], [-40, 60]]; it.forEach(([a, b], i) => { const e = at(a, b); pin(x, [e[0] + [-260, 230, -40][i] * g, e[1] - 160 * g + 1000 * g * g], 1.1, g * [-7, 7, 4][i], () => this.thing(x, i)); }); }
      },
      thing(x, i) { if (i === 0) { ink(x, P("M-14 -34H12L14 4C30 8 38 16 36 28H-6C-14 26 -16 10 -14 -34Z"), "#f3f3f6", 5.5); line(x, P("M-13 -24H12M-13 -14H12"), 6, "#e0524a"); } else if (i === 1) { ink(x, oval(0, -8, 27, 31), "#7ed05a", 5.5); ink(x, P("M-7 30L0 20L7 30Z"), "#7ed05a", 4.5); line(x, P("M-12 -20C-10 -26 -6 -29 0 -30"), 5, "#e0ffd0"); } else { x.beginPath(); ink(x, P("M-26 -18H26V18H-26Z"), "#fff3a0", 5); line(x, P("M-16 -6H14M-16 6H4"), 4, "#b89a3a"); } },
    },
    // Lorenado: every book he owns, in no order at all
    lorenado: {
      len: 5.0, must: 3.5, a: .45, z: 2.3, set: 2.55, face: 3.0,
      act(T, t, at) { if (t > this.a && t < this.z) { T.jolt.x = .8 * Math.sin(t * 50); if (at(this.a + Math.floor((t - this.a) / .24) * .24)) T.bit("paper", on(100 + 50 * Math.sin(t * 9), 40), [130 * Math.sin(t * 13), -160], .6, "#fff7de", .8); } for (let i = 0; i < 2; i++) if (at(this.set + i * .16)) { T.jolt.v = 130; for (const m of [-1, 1]) T.bit("puff", [this.b()[0] + m * 60, this.b()[1] - 34 * i], [m * 70, 0], .24, "#fff", .8); } if (at(this.face)) { T.dip.v += 520; T.jolt.v = 220; T.ear.v += 8; } if (at(4.62)) T.dip.v -= 160; }, b: () => on(104, 116),
      book(x, i, open) { const c = ["#b8432e", "#3f7ab8", "#5a9a4a"][i]; if (open) { ink(x, P("M0 -12C-22 -28 -54 -26 -74 -14V34C-54 22 -22 20 0 34C22 20 54 22 74 34V-14C54 -26 22 -28 0 -12Z"), c, 6); line(x, P("M0 -11V33"), 4.5); for (const m of [-1, 1]) line(x, P(`M${m * 18} -10V18M${m * 58} -8V20`), 4, "#ffe08a"); return; } ink(x, P("M-58 -17H58V17H-58Z"), c, 6); fill(x, P("M-42 -10H54V10H-42Z"), "#fff7de"); line(x, P("M-38 -3H52M-38 4H52"), 2.5, "#c8b894"); line(x, P("M-48 -13V13"), 5, "#ffe08a"); },
      pose(T, t, S) { const sl = t > this.face + .5 && t < 4.6; S.high = t > .06 && t < .5; S.big = t < .5 || t > this.face - .15 && t < this.face + .3 ? 1 : 0; S.shy = t > .8 && t < this.face; S.glance = t > .8 && t < 2.7 ? 1 : 0; S.joy = false; S.blink = t > this.face && t < 4.6 ? 1 : 0; T.sc.crouch = sl ? 9 + 7 * Math.sin((t - this.face) * 5) : 0; return { high: S.high, R: S.high ? null : REST, L: t > .3 && t < 4.7 ? T.at2(-122, 8) : null, mouse: (m) => t > .36 && t < 4.74 ? hide(m) : m }; },
      over(T, x, h, S, t, R, at) {
        const b = this.b(), k = soft(span(t, .4, .7)) * (1 - soft(span(t, this.z, this.z + .2))), z = 1 - soft(span(t, 4.6, 4.74)); const spot = (i) => { const a = t * 6.4 + i * TAU / 3, y = 40 + i * 58, r = 34 + i * 15; return [b[0] + r * Math.cos(a), b[1] - y + r * .26 * Math.sin(a), Math.sin(a)]; };
        if (k) { const half = (front) => { for (let i = 0; i < 5; i++) { const y = b[1] - 4 - i * 44 * k, q = (20 + i * 15) * k, o = 8 * Math.sin(t * 3 + i * .8), e = new Path2D(); e.ellipse(b[0] + o, y, q, q * .27, 0, front ? 0 : Math.PI, front ? Math.PI : TAU); line(x, e, 21); line(x, e, 12, i % 2 ? "#dcd2bd" : "#f6eedb"); } }; half(false); for (let i = 0; i < 3; i++) { const s = spot(i); if (s[2] < 0) pin(x, s, .82 * k, .5 * Math.sin(t * 5 + i), () => this.book(x, i)); } half(true); for (let i = 0; i < 3; i++) { const s = spot(i); if (s[2] >= 0) pin(x, s, .92 * k, .5 * Math.sin(t * 5 + i), () => this.book(x, i)); } }
        if (t < this.z + .02 || !z) return; for (let i = 0; i < 2; i++) { const q = span(t, this.set - .22 + i * .16, this.set + i * .16); if (q) pin(x, [b[0] + (i ? 7 : 0), b[1] - 6 - i * 36 - 260 * (1 - q * q)], 1.12 * z, (i ? -.06 : .1) + (1 - q) * 2, () => this.book(x, i)); }
        const q = span(t, this.face - .26, this.face), e = at(-40, -88); if (!q) return; const br = t > this.face + .5 ? Math.sin((t - this.face) * 5) : 0; pin(x, [e[0] + 20 * (1 - q), e[1] - 260 * (1 - q * q) - 5 * br], 1.42 * z, -.06 + (1 - q) * 1.4, () => this.book(x, 2, true)); if (t > this.face + .5 && t < 4.6) for (let i = 0; i < 3; i++) { const f = ((t - this.face - .5) * .8 + i / 3) % 1; if (t - this.face - .5 < (1 - (i / 3)) % 1 / .8 - .01 && i) continue; pin(x, [e[0] + 92 + 30 * f + 8 * Math.sin(f * 9), e[1] - 50 - 80 * f], (.5 + .7 * f) * Math.min(1, (1 - f) * 5), .1, () => { const d = P("M-13 -14H13L-13 14H13"); line(x, d, 16); line(x, d, 7, "#fff"); }); }
      },
    },

    // Disintegrate: she only wanted to underline something
    disintegrate: {
      len: 4.7, must: 3.3, a: .5, z: 1.95, drop: 2.25, back: 3.65,
      act(T, t, at) { if (t > this.a && t < this.z) { T.jolt.x = .8 * Math.sin(t * 80); if (at(this.a + Math.floor((t - this.a) / .07) * .07)) T.bit("spark", this.tip(t), [120 * Math.sin(t * 90), -120 - 60 * Math.cos(t * 70)], .3, "#f0b0ff", .55); } if (at(this.drop)) { T.jolt.v = 130; } if (at(this.drop + .5)) T.jolt.v = 50; if (at(this.back)) { for (let i = 0; i < 4; i++) T.bit("puff", on(80 + 22 * i, 90), [20 * (i - 1.5), -50], .3, "#e9ccff", 1.3); } },
      tip(t) { const a = -.6 + TAU * 1.02 * span(t, this.a + .1, this.z - .05); return on(112 + 54 * Math.cos(a), 92 + 40 * Math.sin(a)); },
      pose(T, t, S) { const b = t < this.z; S.high = b && t > .06 || t > this.drop + .9 && t < 3.4; S.big = b ? 1 : 0; S.glance = b && t > .4 ? 1 : 0; S.shy = t > this.drop - .1 && t < this.back + .3; S.joy = false; S.blink = 0; return { high: S.high, R: S.high ? null : REST, L: t > .4 && t < this.back ? T.at2(-122, 8) : null, mouse: (m) => t < .5 || t > this.back ? m : hide(m) }; },
      over(T, x, h, S, t, R) {
        if (t < .5 || t > this.back + .1) return; const c = on(112, 92), u = (r, m) => { const d = new Path2D(); for (let i = 0; i <= 40; i++) { const a = -.6 + TAU * i / 40 * m, p = on(112 + 54 * r * Math.cos(a), 92 + 40 * r * Math.sin(a)); i ? d.lineTo(...p) : d.moveTo(...p); } return d; }, k = span(t, this.a + .1, this.z - .05), z = 1 - soft(span(t, this.back - .05, this.back + .1));
        if (t < this.drop) { const p = u(1, k); line(x, p, 13, "#1c1426"); line(x, p, 5, "#ff9cf0"); T.mousePic(x, on(112, 84), h); } else { const g = t - this.drop, hole = u(1.02 * z, 1); fill(x, hole, "#120d1a"); x.save(); x.beginPath(); x.rect(-200, -400, 1000, 400 + c[1]); x.clip(); x.restore(); x.save(); x.clip(hole); const y = 1500 * g * g; if (y < 200) { x.save(); x.translate(0, y); fill(x, u(1, 1), h.pad); T.mousePic(x, on(112, 84), h); x.restore(); } line(x, hole, 22, "#4a3a5c"); x.restore(); line(x, hole, 6); if (g < .2) { x.save(); x.beginPath(); x.rect(0, 0, W, c[1]); x.clip(); x.restore(); } if (g > .55 && g < 1.2) for (let i = 0; i < 2; i++) { const q = span(g, .55 + i * .16, 1 + i * .16); if (q && q < 1) { x.save(); x.globalAlpha = 1 - q; pin(x, [c[0] - 12 + 22 * i, c[1] - 50 * q], 1, 0, () => ink(x, oval(0, 0, 9 + 9 * q), "#fff", 4.5)); x.restore(); } } }
        if (t < this.z && R?.p) { const e = this.tip(t), s = [R.p[0], R.p[1] - 30], d = path([s, e]); line(x, d, 24); line(x, d, 13 + 2 * Math.sin(t * 60), "#c86aff"); line(x, d, 5, "#fff"); glow(x, "#e59aff", () => fill(x, oval(e[0], e[1], 13 + 3 * Math.sin(t * 70)), "#fff")); }
      },
    },
    // Putrid Bile: safety first
    putridbile: {
      len: 4.2, must: 3.0, sign: 1.3, slip: 2.3, up: 3.2,
      act(T, t, at) { T.sc.crouch = t > this.slip + .16 ? 74 * Math.min(1, ((t - this.slip - .16) / .14) ** 2) * (1 - soft(span(t, this.up, this.up + .3))) : 0; if (at(.3)) for (let i = 0; i < 6; i++) T.bit("drop", T.at2(-60, -10), [90 * (i - 2.5), -60 - 40 * (i % 3)], .4, "#a6e03a", 1.1 + .2 * (i % 3)); if (at(this.sign)) { T.jolt.v = 200; T.bit("puff", on(48, 124), [-60, -30], .3, "#fff", 1); T.bit("puff", on(94, 124), [60, -30], .3, "#fff", 1); } if (at(this.slip + .3)) { T.jolt.v = 460; T.hop.v = -380; for (let i = 0; i < 7; i++) T.bit("drop", on(130 + 40 * i, 60), [70 * (i - 3), -170 - 50 * (i * 2 % 3)], .45, "#a6e03a", 1 + .2 * (i % 3)); } if (at(3.95)) for (let i = 0; i < 5; i++) T.bit("puff", on(90 + 70 * i, 110), [0, -50], .3, "#d8f59a", 1.1); },
      pose(T, t, S) { S.maw = t > .1 && t < .5; S.high = false; S.joy = t > this.sign + .1 && t < this.slip; S.shy = t > this.slip && t < 3.7; S.blink = 0; const k = span(t, this.slip, this.slip + .3), b = on(404, 62), e = on(520, 158); return { high: false, R: t < .3 ? T.onR() : t < this.slip ? [REST[0], REST[1]] : t < this.up ? [mix(b[0], e[0], k * k), mix(b[1], e[1], k * k)] : REST }; },
      over(T, x, h, S, t) {
        const z = soft(span(t, .4, .95)) * (1 - soft(span(t, 3.94, 4.06))); if (z) pin(x, on(236, 118), z, .17, () => { const d = P("M-196 4C-204 -22 -160 -24 -140 -18C-120 -44 -70 -30 -54 -26C-20 -44 30 -36 52 -24C90 -42 150 -30 164 -12C206 -14 214 14 184 22C172 40 110 30 92 30C60 48 10 38 -16 32C-60 46 -96 36 -112 28C-150 40 -192 28 -196 4Z"); fill(x, d, "rgba(158,214,48,.62)"); line(x, d, 5, "#4f7a1c"); for (const [a, b, q] of [[-140, 2, 8], [-60, 12, 6], [30, -12, 7], [120, 6, 9]]) { const v = (t * .9 + q * .3) % 1; line(x, oval(a, b, q * v + 1), 3, "#eaffb0"); } });
        if (t > this.sign - .2 && t < 4.06) { const p = on(70, 122), k = span(t, this.sign - .2, this.sign), w = t > this.sign ? .12 * Math.exp(-(t - this.sign) * 7) * Math.sin((t - this.sign) * 40) : 0; pin(x, [p[0], p[1] - 260 * (1 - k * k)], (t > 3.94 ? 1 - span(t, 3.94, 4.06) : 1) * 1.15, w, () => { ink(x, P("M14 -78L40 2H30L8 -70Z"), "#c99a1c", 5); ink(x, P("M-14 -82H14L32 0H-34Z"), "#ffd23a", 6); fill(x, oval(6, -60, 6), INK); line(x, P("M4 -52L-8 -36L8 -26M-8 -36L-20 -40M-4 -46L14 -44M8 -26L20 -14M-6 -34L-14 -16"), 5); line(x, P("M-22 -8H20"), 4); }); }
      },
    },
    // Eye of Horus: she sees everything. As soon as somebody takes the cap off
    eyeofhorus: {
      len: 4.2, must: 3.0, up: .42, off: 1.75,
      act(T, t, at) { if (at(this.up)) T.jolt.v = 60; for (const v of [1.1, 1.35]) if (at(v)) { T.dip.v += 90; T.jolt.v = 40; T.bit("ting", T.at2(40, -120), [0, 0], .18, "#fff", .7); } if (at(this.off)) { T.jolt.v = 60; T.ear.v += 6; } if (at(3.86)) T.bit("puff", T.at2(4, -76), [0, -60], .3, "#fff", 1.9); },
      pose(T, t, S) { const o = t > this.up && t < 3.9; S.cut = o; S.high = t > .06 && t < .4; S.big = t < .36 ? 1 : 0; S.shy = t > .9 && t < this.off; S.joy = t > 3.1 && t < 3.9; S.blink = 0; return { high: S.high, R: S.high ? null : o ? T.at2(90, 2) : REST }; },
      over(T, x, h, S, t, R, at) {
        if (t < this.up || t > 3.9) return; const c = at(4, -78), z = soft(span(t, this.up, this.up + .14)) * (1 + .05 * Math.exp(-Math.max(0, t - this.off) * 8) * Math.sin((t - this.off) * 40) * (t > this.off ? 1 : 0)), open = t > this.off, look = [[1.75, 0, 0], [2.1, -16, 2], [2.5, 16, -4], [2.9, 0, 0], [9, 0, 0]], i = look.findIndex(([v], j) => t < look[j + 1]?.[0]), a = look[Math.max(0, i)], b = look[Math.max(0, i - 1)], k = soft(span(t, a[0], a[0] + .1)), e = [mix(b[1], a[1], k), mix(b[2], a[2], k)], sh = [2.35, 3.0].some((v) => t > v && t < v + .1);
        pin(x, c, z, .05, () => { ink(x, P("M34 44L74 76L92 56L56 26Z"), "#3d4354", 7); ink(x, oval(0, 0, 76), "#4b5163", 8); line(x, oval(0, 0, 66), 5, "#8a93aa"); ink(x, oval(0, 0, 57), "#fff", 6); if (open) { x.save(); x.clip(oval(0, 0, 57)); fill(x, P("M-60 -60H60V60H-60Z"), "#b9835c"); if (sh || S.joy) line(x, P(S.joy ? "M-36 10Q0 -34 36 10" : "M-40 0H40"), 11); else { ink(x, oval(0, 0, 50, 43), "#fff", 6); ink(x, oval(e[0], e[1], 26), "#7a4a2c", 5); fill(x, oval(e[0], e[1], 13), INK); fill(x, oval(e[0] - 9, e[1] - 10, 7), "#fff"); } fill(x, P("M-60 -30L-30 -60H-4L-60 -4ZM10 60L60 10V24L24 60Z"), "rgba(140,210,255,.35)"); x.restore(); } });
        if (!open || t < this.off + .6) { const q = Math.max(0, t - this.off), p = [c[0] - 330 * q, c[1] - 260 * q + 900 * q * q]; pin(x, p, z, -7 * q, () => { ink(x, oval(0, 0, 63), "#20242e", 7); line(x, oval(0, 0, 48), 5, "#4b5163"); fill(x, P("M-30 -40C-10 -54 14 -54 30 -42C12 -46 -10 -46 -30 -40Z"), "#8a93aa"); }); }
        fist(x, h, [R.p[0], R.p[1] - 4]);
      },
    },
    // Drakken Laser Drill: finally, a light
    drakkenlaserdrill: {
      len: 4.3, must: 3.0, land: .62, aim: 1.1, beam: 1.6, lit: 2.25, c: () => on(84, 104),
      act(T, t, at) { if (at(this.land)) { T.jolt.v = 320; T.hop.v = -220; for (const m of [-1, 1]) T.bit("puff", [this.c()[0] + m * 40, this.c()[1]], [m * 90, -40], .34, "#fff", 1.2); } if (t > this.beam && t < this.lit) T.jolt.x = 1.4 * Math.sin(t * 90); if (at(this.lit)) { T.jolt.v = 120; for (let i = 0; i < 6; i++) T.bit("spark", T.at2(-122, -26), [130 * Math.cos(i * 1.1), -90 - 60 * Math.abs(Math.sin(i * 1.7))], .4, "#ffd257", .7); } if (at(4.1)) for (let i = 0; i < 3; i++) T.bit("puff", [this.c()[0] + 24 * (i - 1), this.c()[1] - 40], [20 * (i - 1), -60], .3, "#fff", 1.5); },
      pose(T, t, S) { S.high = t > .06 && t < .5; S.big = t < .4 ? 1 : 0; S.glance = t > .6 && t < this.lit ? 1 : 0; S.joy = t > this.lit + .2; S.blink = t > this.lit && t < this.lit + .2 ? 1 : 0; return { high: S.high, R: S.high ? null : REST, L: t > .3 && t < 4.12 ? T.at2(-124, 6) : null, mouse: (m) => t > .36 && t < 4.14 ? hide(m) : m }; },
      over(T, x, h, S, t, R, at) {
        if (t > .34 && t < 4.14) { const c = this.c(), k = span(t, .34, this.land), a = mix(-2.6, -.86, soft(span(t, this.aim, this.beam))), p = [c[0], c[1] - 300 * (1 - k * k)], hd = [p[0], p[1] - 62], tip = at(-120, -26), n = Math.atan2(tip[1] - hd[1], tip[0] - hd[0]), g = t > this.beam && t < this.lit + .1;
          if (g) { const o = .6 + .4 * Math.sin(t * 80), d = path([[hd[0] + 34 * Math.cos(n), hd[1] + 34 * Math.sin(n)], tip]); line(x, d, 20); line(x, d, 12 + 2 * o, "#ff5a2a"); line(x, d, 5, "#fff3b0"); pin(x, tip, 1, t * 9, () => ink(x, star(19 + 5 * o, 7, .5), "#ffe27a", 4)); }
          ink(x, P(`M${p[0] - 8} ${p[1] - 50}L${p[0] - 44} ${p[1] + 14}H${p[0] - 28}L${p[0]} ${p[1] - 34}L${p[0] + 28} ${p[1] + 14}H${p[0] + 44}L${p[0] + 8} ${p[1] - 50}Z`), "#5a6270", 6); ink(x, oval(p[0], p[1] + 8, 15, 9), "#3b4250", 5); pin(x, hd, 1, t > this.aim ? mix(-1.2, n, soft(span(t, this.aim, this.beam))) : -1.2 + .1 * Math.sin(t * 20) * (t < .8 ? 1 : 0), () => { ink(x, P("M-34 -22H8L14 -15H30V15H14L8 22H-34C-44 12 -44 -12 -34 -22Z"), "#5a8ce8", 6); ink(x, P("M26 -11H40V11H26Z"), t > this.aim ? "#ffb43f" : "#8b95a3", 5); fill(x, P("M-26 -13H0V-6H-26Z"), "#a9c6ff"); fill(x, oval(-16, 7, 6), t > this.aim && Math.sin(t * 30) > 0 ? "#ff4a3a" : "#7a2a24"); }); }
        for (const v of [2.75, 3.05, 3.35]) { const q = t - v; if (q > 0 && q < 1) { const m = at(-70, -20); x.save(); x.globalAlpha = Math.min(1, (1 - q) * 3); pin(x, [m[0] - 130 * q, m[1] - 120 * q], .5 + q * 1.1, -.4, () => { line(x, oval(0, 0, 25, 19), 21); line(x, oval(0, 0, 25, 19), 11, "#f3f3f6"); }); x.restore(); } }
      },
    },
    // Emerald Wind: make a wish
    emeraldwind: {
      len: 4.9, must: 3.5, blow: 1.35, nose: 2.6, grow: 3.0,
      act(T, t, at) { if (at(1.0)) T.dip.v -= 240; if (at(this.blow)) { T.dip.v += 260; T.tail.v += 10; T.ear.v += 8; for (let i = 0; i < 5; i++) T.bit("puff", T.at2(-120, -50), [-260 - 50 * i, -70 + 40 * (i % 3)], .34, "#a8ffd0", .9 + .2 * (i % 3)); } if (at(this.nose)) T.ear.v += 9; if (at(this.grow + .1)) { T.dip.v += 160; T.ear.v += 9; for (let i = 0; i < 4; i++) T.bit("shard", T.at2(-20, -186), [60 * (i - 1.5), -120], .35, "#7fc24a", .7); } },
      seed(x) { line(x, P("M0 0V-20"), 7); line(x, P("M0 0V-20"), 2.5, "#fff"); for (const a of [-60, -30, 0, 30, 60]) { x.save(); x.translate(0, -20); x.rotate(a * Math.PI / 180); line(x, P("M0 0V-13"), 7); x.restore(); } for (const a of [-60, -30, 0, 30, 60]) { x.save(); x.translate(0, -20); x.rotate(a * Math.PI / 180); line(x, P("M0 0V-13"), 3, "#fff"); x.restore(); } fill(x, oval(0, 2, 3.5, 5), INK); },
      pose(T, t, S) { const o = t > .34 && t < 2.1; S.high = t > .06 && t < .32; S.big = t < .3 || t > this.blow && t < this.blow + .5 ? 1 : 0; S.joy = t > 2.0 && t < this.nose - .3 || t > 3.9 && t < 4.7; S.shy = t > this.nose && t < 3.9; S.cross = false; S.glance = t > .4 && t < 2 ? 1 : t > this.nose - .3 && t < this.nose ? 1 : 0; S.blink = 0; return { high: S.high, R: S.high ? null : REST, highL: o, topL: [-172, -34] }; },
      over(T, x, h, S, t, R, at) {
        if (t > .34 && t < 2.1) { const p = at(-172, -34), z = soft(span(t, .34, .5)) * (1 - soft(span(t, 2.0, 2.1))), n = Math.round(16 * (1 - span(t, this.blow, this.blow + .3))); pin(x, p, z, -.12, () => { line(x, P("M0 34C6 0 -4 -34 0 -74"), 13); line(x, P("M0 34C6 0 -4 -34 0 -74"), 6, "#7fc24a"); x.translate(0, -80); if (n > 1) { ink(x, oval(0, 0, 38), "rgba(255,255,255,.9)", 5.5); for (let i = 0; i < n; i++) { const a = i * TAU / 16; line(x, P(`M${12 * Math.cos(a)} ${12 * Math.sin(a)}L${31 * Math.cos(a)} ${31 * Math.sin(a)}`), 3.5, "#b8c8c0"); } } ink(x, oval(0, 0, 11), "#b98a52", 5); }); fist(x, h, p, 24); }
        const s = at(-176, -112); for (let i = 0; i < 9; i++) { const q = t - this.blow - .02 * i; if (q < 0 || i === 0 || q > 2.2) continue; const a = -Math.PI * .95 + i * 5 % 13 * .2, d = 190 * (1 - Math.exp(-q * 1.6)) * (.7 + .07 * (i % 5)); pin(x, [s[0] + d * Math.cos(a) * 1.5 + 16 * Math.sin(q * 3 + i), s[1] + d * Math.sin(a) * .7 + 34 * q * q * .6], clamp((2.2 - q) * 4, 0, 1) * (1.45 + .15 * (i % 4)), .4 * Math.sin(q * 3 + i), () => this.seed(x)); }
        const q = span(t, this.blow, this.nose), e = at(-22, -176); if (t > this.blow && t < this.grow) pin(x, [mix(mix(s[0], 330, q), e[0], q) + 40 * Math.sin(q * 9) * (1 - q), mix(mix(s[1], 0, Math.min(1, q * 2.2)), e[1], q * q)], 1.7 * (1 - span(t, this.nose + .2, this.grow)), .3 * Math.sin(t * 4) * (1 - q), () => this.seed(x));
        const g = span(t, this.grow, this.grow + .3), gg = g ? (1 - Math.exp(-(t - this.grow) * 9) * Math.cos((t - this.grow) * 15)) * (1 - soft(span(t, 4.7, 4.84))) : 0; if (gg > .02) pin(x, [e[0], e[1] + 4], .82 * gg, .1 * Math.sin(t * 4), () => { line(x, P("M0 4C4 -20 -4 -34 0 -52"), 14); line(x, P("M0 4C4 -20 -4 -34 0 -52"), 6, "#7fc24a"); ink(x, P("M2 -14C16 -30 32 -28 38 -20C30 -8 14 -6 2 -14Z"), "#7fc24a", 4.5); x.translate(0, -66); ink(x, oval(0, 0, 36), "#fff", 6); for (let i = 0; i < 16; i++) { const a = i * TAU / 16; line(x, P(`M${12 * Math.cos(a)} ${12 * Math.sin(a)}L${29 * Math.cos(a)} ${29 * Math.sin(a)}`), 3.5, "#b8c8c0"); } ink(x, oval(0, 0, 10), "#b98a52", 5); });
      },
    },
    // Twilight Dream: he dreams that he is dreaming
    twilightdream: {
      len: 4.5, must: 3.2, a: .7, pop: 3.3, wait: 4.2,
      act(T, t, at) { if (at(.3)) { T.jolt.v = 60; for (let i = 0; i < 8; i++) T.bit("puff", T.at2(-150 + 40 * i, -90 - 80 * Math.sin(i * .45)), [70 * (i / 3.5 - 1), -30], .4, "#7dffd0", 1); } if (at(this.pop)) { T.jolt.v = 160; T.dip.v -= 300; T.ear.v += 12; for (let i = 0; i < 9; i++) T.bit("puff", [122 + 84 * Math.cos(i * 2.4) * (.5 + .1 * (i % 6)), 112 + 60 * Math.sin(i * 2.4) * (.5 + .1 * (i % 5))], [90 * Math.cos(i * .7), 70 * Math.sin(i * .7) - 20], .34, "#fff", 1.3); } },
      cloud(x) { ink(x, P("M-74 34C-104 30 -104 -10 -78 -18C-82 -52 -44 -64 -26 -48C-10 -74 38 -70 44 -44C76 -52 98 -20 82 2C100 26 76 52 52 44C36 64 -2 62 -14 48C-36 62 -68 56 -74 34Z"), "#fff", 6); },
      dream(T, x, h, S, t, d) { // him, smaller, and what he dreams
        const zz = d === 1; pin(x, zz ? [4, 34] : [30, 36], zz ? .4 : .25, 0, () => T.free(x, h, { ...S, shut: zz ? 0 : 1, blink: zz ? 0 : 1, joy: zz, big: zz ? 1 : 0, high: false, highL: false }, [0, 0], 0, .84, .84, zz ? [[[-104, -30], [-160, -96 - 26 * Math.sin(t * 12)], 10], [[104, -30], [170, -96 + 26 * Math.sin(t * 12)], -10]] : [[[-104, -30], [-150, 16], 10], [[104, -30], [150, 20], -10]])); if (zz) return;
        const k = soft(span(t, this.a + .75, this.a + 1.05)); if (k) { ink(x, oval(2, 4, 4 * k), "#fff", 4); pin(x, [-44, -12], .5 * k, 0, () => { this.cloud(x); this.dream(T, x, h, S, t, 1); }); }
      },
      pose(T, t, S) { const z = t > .55 && t < this.pop; S.high = t > .06 && t < .5; S.big = t < .4 ? 1 : 0; S.blink = S.shut = z ? 1 : 0; S.shy = t > this.pop && t < 4.1; T.sc.crouch = z ? 34 * soft(span(t, .55, .75)) : 0; return { high: S.high, R: S.high ? null : REST }; },
      over(T, x, h, S, t, R, at) { if (t < this.a || t > this.pop) return; const br = 2 * Math.sin(t * 2.4), m = T.mine; for (const [i, [a, b, q]] of [[262, 196, 8], [250, 180, 11]].entries()) pin(x, [a, b], soft(span(t, this.a + i * .08, this.a + .1 + i * .08)), 0, () => ink(x, oval(0, 0, q), "#fff", 5.5)); pin(x, [160, 116 + br], 1.48 * soft(span(t, this.a + .16, this.a + .36)), 0, () => { this.cloud(x); this.dream(T, x, h, S, t, 0); }); T.mine = m; },
    },
    // Raynor's Raider: it can make itself invisible. It never told him where it goes
    raynorsraider: {
      len: 4.4, must: 3.1, cloak: 1.35, land: 2.6, off: 3.8,
      act(T, t, at) { if (t > .5 && t < this.cloak && at(.5 + Math.floor((t - .5) / .16) * .16)) T.bit("puff", [112 + 30 * Math.sin(t * 50), 176], [100 * Math.sin(t * 30), 20], .25, "#e4edf5", .6); if (at(this.cloak)) T.bit("ting", [112, 96], [0, 0], .25, "#8fe2ff", 1.3); if (at(this.land)) { T.dip.v += 700; T.jolt.v = 120; T.ear.v += 6; T.bit("ting", T.at2(-30, -230), [0, 0], .24, "#8fe2ff", 1.2); } if (at(this.off)) T.dip.v -= 140; },
      ship(x, t, spin) { for (const m of [-1, 1]) { ink(x, oval(m * 54, -6, 34, 12), "#39424e", 5.5); fill(x, oval(m * 54, -8, 25, 7), "#1d232b"); if (spin) { const a = 24 * Math.cos(t * 60 + m); line(x, P(`M${m * 54 - a} -9L${m * 54 + a} -7`), 5, "#cfe6f5"); } else line(x, P(`M${m * 54 - 22} -8H${m * 54 + 22}`), 5, "#cfe6f5"); ink(x, oval(m * 54, -8, 6, 4), "#8b95a3", 3.5); } ink(x, P("M-26 -20C-14 -36 14 -36 26 -20L34 8C22 28 -22 28 -34 8Z"), "#5a6675", 6); ink(x, P("M-16 -14C-8 -24 8 -24 16 -14L18 -2H-18Z"), "#59c7ff", 4.5); line(x, P("M-9 -13L-4 -17"), 4, "#fff"); fill(x, P("M-9 6C-10 -2 10 -2 9 6C9 10 6 11 5 12V17H-5V12C-6 11 -9 10 -9 6Z"), "#fff"); fill(x, P("M-6 6h4v4h-4ZM2 6h4v4h-4Z"), "#39424e"); line(x, P("M-20 26V34H-30M20 26V34H30"), 9); line(x, P("M-20 26V34H-30M20 26V34H30"), 3.5, "#8b95a3"); },
      pose(T, t, S) { S.high = t > .06 && t < .5; S.big = t < .4 ? 1 : 0; S.glance = t < this.cloak + .3 ? (t > .5 ? 1 : 0) : t < 1.95 ? -1 : t < 2.3 ? 1 : t < this.land ? -1 : 0; S.shy = t > this.cloak + .1 && t < this.land + .7; S.joy = t > this.land + .8; S.blink = 0; return { high: S.high, R: S.high ? null : REST }; },
      over(T, x, h, S, t, R, at) {
        if (t < .3) return; const hv = [112 + 7 * Math.sin(t * 2.4), 100 + 6 * Math.sin(t * 4)], hd = at(-30, -222); if (t < this.cloak + .2) { const k = 1 - (1 - span(t, .3, .75)) ** 2, a = 1 - span(t, this.cloak, this.cloak + .2); x.save(); x.globalAlpha = a; pin(x, [mix(700, hv[0], k), mix(20, hv[1], k)], 1.36, -.3 * (1 - k) + .04 * Math.sin(t * 5), () => this.ship(x, t, true)); x.restore(); } else if (t < this.land) { x.save(); x.globalAlpha = .22 + .1 * Math.sin(t * 20); const w = t < 1.8 ? hv : [mix(hv[0], hd[0], soft(span(t, 1.8, this.land))), mix(hv[1], hd[1] - 6, soft(span(t, 1.8, this.land)))]; for (let i = 0; i < 3; i++) { const q = (t * 2 + i / 3) % 1; line(x, P(`M${w[0] - 60 + i * 50} ${w[1] + 20 * q}q8 -6 16 0t16 0`), 4, "#a8e4ff"); } x.restore(); }
        if (t > this.land && t < 4.36) { const f = Math.max(0, t - this.off), q = 1 - Math.exp(-(t - this.land) * 12); x.save(); x.globalAlpha = Math.min(1, (t - this.land) * 12); pin(x, [hd[0] - 260 * f * f * 4, hd[1] + 6 * q - 700 * f * f], 1.36, -.02 - f * .6, () => this.ship(x, t, f > 0)); x.restore(); }
      },
    },
    // Stage Dive: the crowd was looking the other way
    stagedive: {
      len: 4.4, must: 3.1, a: .4, fall: 1.2, hit: 1.62, up: 2.3, on: 2.95,
      act(T, t, at) { if (at(this.a)) { T.jolt.v = 160; for (const m of [-1, 1]) T.bit("puff", [334 + m * 60, 270], [m * 100, -40], .34, "#fff", 1.3); } if (at(this.hit)) { T.jolt.v = 640; T.hop.v = -560; for (let i = 0; i < 10; i++) T.bit("puff", [150 + 44 * i, 214 + 8 * i], [60 * (i - 4.5), -90 - 40 * (i % 3)], .4 + .06 * (i % 3), i % 3 ? "#fff" : "#e6c4ff", 1.4 + .3 * (i % 3)); } if (at(this.on)) { T.ear.v += 10; T.tail.v += 9; } },
      crowd(x, t) {
        const go = soft(span(t, .45, .7)) * (1 - soft(span(t, 4.05, 4.25))), part = soft(span(t, 1.32, 1.5)) * (1 - soft(span(t, 2.0, 2.3))), clap = t > this.on; for (let i = 0; i < 9; i++) { const u = 26 + 58 * i, b = on(u, 0), m = u < 250 ? -1 : 1, far = 1 - Math.min(1, Math.abs(u - 258) / 280), sw = part * m * (60 + 90 * far), y = Math.abs(Math.sin(t * (clap ? 11 : 8) + i * 1.3)), len = (54 + 16 * (i * 5 % 3) + 14 * y * (1 - part) - 16 * part) * go; if (len < 3) continue; const c = ["#8fd36a", "#f3c6a0", "#6fb0e8", "#c58ad0", "#ffb45a", "#e88aa0", "#a8b0c0", "#f3d06a", "#7fd3c0"][i], p = [b[0] + sw * .5, b[1] - len], q = [p[0] + sw * .3 + 9 * Math.sin(t * 8 + i), p[1] - 10]; line(x, path([[b[0] + sw * .2, b[1] + 30], p, q]), 33); line(x, path([[b[0] + sw * .2, b[1] + 30], p, q]), 21, c); for (const o of i % 3 === 1 ? [-10, 10] : [-9, 0, 9]) { line(x, P(`M${q[0] + o * .7} ${q[1] - 4}L${q[0] + o * 1.4} ${q[1] - 21}`), 15); line(x, P(`M${q[0] + o * .7} ${q[1] - 4}L${q[0] + o * 1.4} ${q[1] - 21}`), 6.5, c); } line(x, oval(q[0], q[1], 1), 20, c); }
      },
      pose(T, t, S) { const e = t > this.on; S.high = t < this.a && t > .06 || e; S.big = t < this.a || e && t < 3.6 ? 1 : 0; S.shy = t < this.on && t > this.up; S.joy = e; S.blink = 0; return { high: S.high, top: [184, -96 - (e ? 10 * Math.abs(Math.sin(t * 9)) : 0)], R: S.high ? null : REST }; },
      draw(T, x, h, S, t, mine, at) {
        if (t < this.a || t > this.up + .4) return false; const k = span(t, this.a, .82); let p = null, r = 0; if (k < 1) { p = [334 - 90 * k, 284 - 520 * k * (1.3 - .3 * k)]; r = -.5 * k; } else if (t > this.fall && t < this.hit) { const f = span(t, this.fall, this.hit); p = [262, mix(-180, 420, f * f)]; r = -1.45 + .1 * f; } else if (t > this.up) { const f = soft(span(t, this.up, this.up + .4)); p = [334, 284 + 170 * (1 - f)]; }
        above(x, () => { if (p) T.free(x, h, { ...S, high: false, highL: false, big: t < this.hit ? 1 : 0, joy: t < 1.4 && t > this.fall, shy: t > 1.4 }, p, r, .98, .98, t > this.up ? [] : [[[-104, -30], [-196, -96], 10], [[104, -30], [196, -96], -10]]); this.crowd(x, t); }); T.desk(x, h); T.mousePic(x, on(PAD[0] + 90, PAD[1] + 70), h); return true;
      },
      over(T, x, h, S, t) { if (t > this.up) { x.save(); x.beginPath(); x.rect(0, 0, 178, H); x.rect(478, 0, W, H); x.clip(); above(x, () => this.crowd(x, t)); x.restore(); } },
    },
    // Army of the Dead: here comes the wave
    armyofthedead: {
      len: 4.7, must: 3.3, w: [1.05, 2.0, 2.95],
      act(T, t, at) { for (let i = 0; i < 5; i++) if (at(.42 + i * .07)) { T.jolt.v = 90; const p = this.p(i); for (const m of [-1, 1]) T.bit("shard", p, [m * 70, -170], .4, "#3a4250", .5); T.bit("puff", p, [0, -40], .3, "#d8f2ff", .8); } if (at(this.w[2] + .5)) { T.ear.v += 9; T.dip.v -= 160; } if (at(4.4)) for (let i = 0; i < 5; i++) T.bit("puff", this.p(i), [0, -50], .28, "#d8f2ff", 1); },
      p(i) { return on([14, 62, 116, 170, 226][i], [120, 50, 128, 46, 122][i]); }, lift(t, i) { return Math.max(0, ...this.w.map((v) => { const q = (t - v - i * .09) / .42; return q > 0 && q < 1 ? Math.sin(Math.PI * q) : 0; })); },
      hand(x, p, t, i) {
        const g = soft(span(t, .42 + i * .07, .62 + i * .07)) * (1 - soft(span(t, 4.34, 4.46))), u = this.lift(t, i); if (!g) return; const y = (40 + 46 * u) * g, a = .1 * Math.sin(t * 3 + i * 2); ink(x, oval(p[0], p[1] + 2, 25, 11), "#1c212b", 5); x.save(); x.beginPath(); x.rect(p[0] - 80, p[1] - 200, 160, 204); x.clip(); pin(x, [p[0], p[1] - y], 1.05, a, () => { for (const o of [-6, 6]) { line(x, P(`M${o} 14V110`), 14); line(x, P(`M${o} 14V110`), 6, "#e8eef0"); } ink(x, P("M-18 14C-24 -4 -20 -14 -14 -16H14C22 -12 24 -2 18 14C8 22 -8 22 -18 14Z"), "#e8eef0", 5); const s = 1 + .25 * u; for (const [o, l, q] of [[-14, 25, -.32], [-5, 32, -.1], [5, 32, .1], [14, 25, .32]]) { x.save(); x.translate(o, -14); x.rotate(q * s); line(x, P(`M0 0V${-l}`), 14); line(x, P(`M0 0V${-l}`), 6.5, "#e8eef0"); line(x, P(`M-4 ${-l * .5}H4`), 3); x.restore(); } x.save(); x.translate(19, 2); x.rotate(.95); line(x, P("M0 0V-22"), 14); line(x, P("M0 0V-22"), 6.5, "#e8eef0"); x.restore(); fill(x, oval(0, 2, 5), "#6fd6ff"); }); x.restore();
      },
      pose(T, t, S) { const u = this.lift(t, 5.6), second = t > this.w[1] + .3 && t < 2.95, third = t > this.w[2] + .3; S.high = t > .06 && t < .4 || second && u > .12 || third && u > .12; S.highL = third && u > .12; S.big = t < .36 || S.highL ? 1 : 0; S.joy = t > this.w[2] + .5; S.glance = t > .5 && t < this.w[2] + .4 ? 1 : 0; S.shy = false; S.blink = t > this.w[0] + .55 && t < this.w[0] + .75 ? 1 : 0; return { high: S.high, highL: S.highL, top: [182, t < .4 ? -88 : -50 - 66 * u], topL: [-190, -30 - 74 * u], R: S.high ? null : REST, L: t > .3 && t < 4.4 && !S.highL ? T.at2(-124, 6) : null, mouse: (m) => t > .34 && t < 4.44 ? hide(m) : m }; },
      over(T, x, h, S, t) { for (const i of [1, 3, 0, 4, 2]) this.hand(x, this.p(i), t, i); },
    },
    // Longboat Raid!: whose turn was it to look after the plug
    longboatraid: {
      len: 4.6, must: 3.2, a: .4, stop: 1.6, leak: 1.75, down: 2.1, under: 3.1, b: 3.8,
      act(T, t, at) { if (at(this.a)) for (let i = 0; i < 6; i++) T.bit("puff", T.at2(-120 + 50 * i, -50), [0, -60], .32, "#fff", 1.5); if (t > this.a && t < this.stop && at(this.a + Math.floor((t - this.a) / .1) * .1)) T.bit("drop", [this.x(t) - 96, 372], [-90, -130], .3, "#7ad4ff", .8); if (at(this.stop)) { T.jolt.v = 90; } if (t > this.leak && t < this.under && at(this.leak + Math.floor((t - this.leak) / .13) * .13)) T.bit("drop", [this.x(t) + 10 + 20 * Math.sin(t * 30), 320 + 24 * span(t, this.down, this.under)], [50 * Math.sin(t * 40), -230], .45, "#7ad4ff", 1); if (at(this.under)) for (let i = 0; i < 5; i++) T.bit("drop", [this.x(t) + 30 * (i - 2), 366], [40 * (i - 2), -150], .35, "#7ad4ff", 1); if (at(this.b)) for (let i = 0; i < 6; i++) T.bit("puff", T.at2(-120 + 50 * i, -50), [0, -60], .32, "#fff", 1.5); },
      x(t) { return mix(720, 172, 1 - (1 - span(t, this.a, this.stop)) ** 1.7); },
      man(x, i, t, z = 1) { const c = [["#d8542e", "#b9c4d0"], ["#f0c84a", "#e0a63a"], ["#8a5a34", "#5f86c8"]][i]; ink(x, P("M-19 16C-24 -14 -14 -24 0 -24C14 -24 24 -14 19 16Z"), "#f0bf96", 5); ink(x, P("M-19 2C-10 -4 10 -4 19 2C22 22 8 30 0 36C-8 30 -22 22 -19 2Z"), c[0], 5); if (z) { fill(x, oval(-8, -6, 3.2, 4), INK); fill(x, oval(6, -6, 3.2, 4), INK); } else line(x, P("M-12 -6H-4M3 -6H11"), 4); this.hat(x, c[1]); },
      hat(x, c) { for (const m of [-1, 1]) ink(x, P(`M${m * 16} -20C${m * 32} -20 ${m * 36} -34 ${m * 32} -46C${m * 24} -40 ${m * 16} -36 ${m * 10} -34Z`), "#f3ead0", 4.5); ink(x, P("M-22 -14C-22 -40 22 -40 22 -14Z"), c, 5); line(x, P("M0 -34V-16"), 4); },
      pose(T, t, S) { S.high = t > .06 && t < .36; S.big = t < .36 ? 1 : 0; S.shy = t > this.b; S.blink = 0; return { high: S.high, R: S.high ? null : REST }; },
      draw(T, x, h, S, t) {
        if (t < this.a || t > this.b) return false; T.desk(x, h); T.mousePic(x, on(PAD[0] + 90, PAD[1] + 22), h); const px = this.x(t), wl = 372, k = span(t, this.down, this.under), y = wl - 6 + 4 * Math.sin(t * 7) + 150 * k * k, r = .05 * Math.sin(t * 5) - .42 * soft(k * 1.6);
        const boat = (x) => { x.save(); x.beginPath(); x.rect(0, -60, W, wl + 60); x.clip(); if (k < 1) pin(x, [px, y], 1.1, r, () => { line(x, P("M10 -20V-168"), 17); line(x, P("M10 -20V-168"), 8, "#8a5a34"); const w = t < this.stop ? 24 : 6 * Math.sin(t * 3) * (1 - k); ink(x, P(`M-42 -160H62C${70 - w} -130 ${70 - w} -106 60 -84H-40C${-34 - w} -106 ${-34 - w} -130 -42 -160Z`), "#f3ead8", 6); x.save(); x.clip(P(`M-42 -160H62C${70 - w} -130 ${70 - w} -106 60 -84H-40C${-34 - w} -106 ${-34 - w} -130 -42 -160Z`)); for (const v of [-32, 8, 48]) fill(x, P(`M${v - w * .6} -166H${v + 20 - w * .6}V-78H${v - w * .6}Z`), "#d8432e"); x.restore(); line(x, P(`M-42 -160H62C${70 - w} -130 ${70 - w} -106 60 -84H-40C${-34 - w} -106 ${-34 - w} -130 -42 -160Z`), 6); for (let i = 0; i < 3; i++) pin(x, [-46 + 46 * i, -40 + 3 * Math.sin(t * 8 + i * 2)], .95, 0, () => this.man(x, i, t)); if (k > .15) for (let i = 0; i < 3; i++) { const q = [-30 + 46 * i, -52]; line(x, P(`M${q[0]} ${q[1] + 20}L${q[0] + 8} ${q[1] - 2}`), 12); line(x, P(`M${q[0]} ${q[1] + 20}L${q[0] + 8} ${q[1] - 2}`), 5, "#f0bf96"); }
          ink(x, P("M-128 -86C-118 -92 -104 -84 -104 -70C-104 -46 -90 -32 -66 -30H70C92 -32 100 -48 104 -66L118 -62C116 -10 96 16 60 18H-66C-104 16 -122 -20 -118 -62C-128 -62 -136 -70 -136 -78Z"), "#a8683a", 6.5); line(x, P("M-100 -14C-60 -4 60 -4 104 -20"), 4.5, "#7a4526"); fill(x, oval(-118, -78, 3), INK); for (let i = 0; i < 3; i++) ink(x, oval(-46 + 46 * i, -8, 15), ["#d8432e", "#e0a63a", "#5f86c8"][i], 5); }); if (k >= 1) for (let i = 0; i < 3; i++) pin(x, [px - 60 + 60 * i, wl + 4 + 4 * Math.sin(t * 6 + i * 1.6)], 1.15, .1 * Math.sin(t * 4 + i), () => this.hat(x, ["#b9c4d0", "#e0a63a", "#5f86c8"][i])); x.restore();
        const u = soft(span(t, this.a, .6)) * (1 - soft(span(t, this.b - .12, this.b))), d = [[px - 160, wl]]; for (let i = 0; i <= 17; i++) d.push([px - 160 + 16 * i, wl + 5 * Math.sin(i * 1.1 + t * 9)]); const s = path(d); x.save(); x.globalAlpha = u; line(x, s, 17); line(x, s, 9, "#6fc4ff"); for (const [a, b] of [[-90, 20], [60, 24], [-10, 34]]) { line(x, P(`M${px + a} ${wl + b}q10 -8 20 0t20 0`), 12); line(x, P(`M${px + a} ${wl + b}q10 -8 20 0t20 0`), 5, "#bfe8ff"); } x.restore(); }; if (t < 1.1) edged(T, x, boat, "r"); else boat(x); return true;
      },
    },
    // Evolve Monstrosity: they grow up so fast
    evolvemonstrosity: {
      len: 4.4, must: 3.1, grow: [.95, 1.5, 2.05], hug: 2.7, c: () => on(104, 122),
      size(t) { const s = [.42, .66, .92, 1.24]; let z = s[0] * soft(span(t, .36, .5)); this.grow.forEach((v, i) => { if (t > v) z = mix(s[i], s[i + 1], 1 - Math.exp(-(t - v) * 14) * Math.cos((t - v) * 26)); }); return z; },
      act(T, t, at) { for (const v of this.grow) if (at(v)) { T.jolt.v = 130; for (let i = 0; i < 4; i++) T.bit("drop", [this.c()[0], this.c()[1] - 40], [70 * (i - 1.5), -120], .35, "#9dff3a", .8); } if (at(this.hug)) { T.dip.v += 220; T.lean.v -= 4; } if (at(4.16)) for (let i = 0; i < 5; i++) T.bit("puff", [this.c()[0] + 30 * (i - 2), this.c()[1] - 40 - 20 * (i % 2)], [30 * (i - 2), -50], .3, "#c8ff9a", 1.4); },
      pose(T, t, S) { S.high = t > .06 && t < .34; S.big = t < .34 ? 1 : 0; S.glance = t < this.hug ? 1 : 0; S.shy = t > this.grow[2] && t < this.hug + .5; S.joy = t > this.hug + .5 && t < 4.1; S.blink = 0; return { high: S.high, R: S.high ? null : REST, L: t > .3 && t < 4.2 ? T.at2(-118, 8) : null, mouse: (m) => t > .3 && t < 4.2 ? hide(m) : m }; },
      slug(x, t, happy) { const w = 3 * Math.sin(t * 6); ink(x, P(`M-30 4C-44 -30 ${-34 + w} -86 ${0 + w} -92C${36 + w} -88 30 -40 34 -24C44 -18 70 -10 84 8C60 18 -24 18 -30 4Z`), "#8a6a96", 6); ink(x, P(`M-22 2C-30 -24 -24 -50 -10 -62C6 -44 8 -20 6 4Z`), "#d8cbb8", 4.5); line(x, P("M-24 -14H4M-24 -30H2"), 3.5, "#a3937f"); for (const [a, b, q] of [[24 + w * .6, -56, 9], [28, -34, 8], [46, -12, 8]]) { ink(x, oval(a, b, q), "#7fd33a", 4.5); fill(x, oval(a - 3, b - 3, 2.5), "#f3ffd8"); } for (const m of [-14, 12]) { if (happy) line(x, P(`M${m - 7 + w} -72Q${m + w} -84 ${m + 7 + w} -72`), 5); else { ink(x, oval(m + w, -74, 10), "#fff", 4.5); fill(x, oval(m + w + 3, -74, 4.5), INK); } } line(x, P(`M${-12 + w} -56Q${-2 + w} -46 ${8 + w} -56`), 4.5); },
      over(T, x, h, S, t) {
        if (t < .34 || t > 4.18) return; const c = this.c(), z = this.size(t), k = soft(span(t, .34, .5)); pin(x, [c[0] - 74, c[1] - 4], k, 0, () => { ink(x, P("M-17 6V-196H17V6Z"), "#ffe9a8", 6); for (let i = 1; i < 10; i++) line(x, P(`M17 ${-i * 19}H${i % 2 ? 7 : 0}`), 4); this.grow.forEach((v, i) => { if (t > v + .1) { const y = -[.66, .92, 1.24][i] * 96; line(x, P(`M-22 ${y}H28`), 13); line(x, P(`M-22 ${y}H28`), 6, ["#4fb8ff", "#ff8a3a", "#ff4a5a"][i]); } }); });
        const q = soft(span(t, this.hug - .2, this.hug)); pin(x, [c[0] + 24 * q, c[1]], z, .34 * q + (q ? .04 * Math.sin(t * 16) : 0), () => this.slug(x, t, q > .5)); if (q > .9) for (const [i, v] of [0, .5].entries()) { const g = (t * .9 + v) % 1; pin(x, [c[0] + 70 + 20 * i, c[1] - 150 - 50 * g], (1 - g) * .8 + .1, 0, () => ink(x, P("M0 16C-26 -2 -14 -22 0 -10C14 -22 26 -2 0 16Z"), "#ff7a9a", 5)); }
      },
    },
    // Graviton Surge: everything comes along, her hair most of all
    gravitonsurge: {
      len: 4.3, must: 3.0, go: .42, pop: 2.2, comb: 3.2,
      b: [92, 150],
      act(T, t, at) { const c = this.b, k = t > this.go && t < this.pop; T.sc.lean = t < this.go ? 0 : k ? 2 * soft(span(t, this.go, 1)) : 2 * Math.exp(-(t - this.pop) * 9) * Math.cos((t - this.pop) * 20); if (k) { T.jolt.x = 1.6 * Math.sin(t * 61); if (at(this.go + Math.floor((t - this.go) / .09) * .09)) { const a = t * 37; T.bit("spark", [c[0] + 118 * Math.cos(a), c[1] + 96 * Math.sin(a)], [-330 * Math.cos(a), -270 * Math.sin(a) - 110], .3, "#ff9ad2", .7); } } if (at(this.pop)) { T.jolt.v = 260; T.hop.v = -320; T.ear.v += 14; for (let i = 0; i < 9; i++) T.bit("puff", c, [(110 + 50 * (i % 3)) * Math.cos(i * 2.4), (90 + 40 * (i % 2)) * Math.sin(i * 2.4)], .34 + .06 * (i % 3), i % 2 ? "#ff9ad2" : "#8fa4ff", 1.1 + .3 * (i % 3)); } if (at(2.54)) { T.dip.v += 420; } if (at(this.comb + .5)) T.tail.v += 10; },
      key(n, t) { const k = soft(span(t, this.go, 1.1)) * (t < this.pop ? 1 : Math.max(0, 1 - (t - this.pop) * 9)); return k ? { dx: -13 * k + 1.5 * Math.sin(t * 50 + n.charCodeAt(0)), up: 7 * k * (1 + .6 * Math.sin(t * 23 + n.charCodeAt(0))), spin: .07 * k * Math.sin(t * 19 + n.charCodeAt(0)) } : null; },
      pose(T, t, S) {
        S.high = t > .06 && t < .5; S.big = t < .5 ? 1 : 0; const c = t > this.comb - .2 && t < this.comb + .7; S.shy = t > this.pop && t < this.comb; S.joy = t > this.comb + .3; S.glance = t < this.pop ? 1 : 0; S.blink = 0; S.pull = t < this.go ? 0 : t < this.pop ? 1.15 * soft(span(t, this.go, 1.2)) + .05 * Math.sin(t * 40) : t < this.comb ? 1.15 + .3 * Math.exp(-(t - this.pop) * 7) * Math.sin((t - this.pop) * 34) : 1.15 * (1 - soft(span(t, this.comb, this.comb + .5)));
        return { high: S.high || c, top: c ? [mix(-40, 70, soft(span(t, this.comb, this.comb + .5))), -186] : null, from: c ? [104, -40] : null, R: S.high || c ? null : REST, L: t > .9 && t < 3.9 ? T.at2(-124, 6) : null, mouse: (m) => { const c = [this.b[0] + 40, this.b[1] + 36], hd = T.at2(-128, -196); if (t < .9) return m; if (t < 1.2) return arc2(m, c, soft(span(t, .9, 1.2)), 20); if (t < this.pop) return c; if (t < 2.54) return arc2(c, hd, span(t, this.pop, 2.54), 60); if (t < this.comb + .1) return hd; return arc2(hd, m, soft(span(t, this.comb + .1, this.comb + .5)), 40); } };
      },
      over(T, x, h, S, t, R, at) {
        const c = this.b; if (t > .1 && t < this.go) { const k = span(t, .24, this.go), p = t < .24 ? [R.p[0], R.p[1] - 26] : arc2([R.p[0], R.p[1] - 26], c, k, 50); pin(x, p, .5, t * 9, () => { ink(x, oval(0, 0, 34), "#3a2a6a", 8); line(x, oval(0, 0, 18, 9, .5), 6, "#ff6fd0"); }); return; }
        if (t >= this.pop && t < this.comb + .4) { const m = this.pose(T, t, { ...S }).mouse(on(PAD[0] + 90, PAD[1] + 70)); T.mousePic(x, m, h); }
        if (t < this.go || t > this.pop + .1) return; const z = t < this.pop ? soft(span(t, this.go, .7)) * (1 + .05 * Math.sin(t * 27)) : 1 + 4 * (t - this.pop); pin(x, c, z, 0, () => {
          x.globalAlpha = t < this.pop ? 1 : 1 - (t - this.pop) * 10; for (const [r0, o] of [[92, 0], [74, 2.1]]) for (const m of [0, Math.PI]) { const q = new Path2D(); q.arc(0, 0, r0, t * 5 + o + m, t * 5 + o + m + 1.5); line(x, q, 14); line(x, q, 6, o ? "#8fa4ff" : "#ff9ad2"); }
          ink(x, oval(0, 0, 54), "#2b1d52", 8); fill(x, oval(0, 0, 40), "#140c2a"); for (let i = 0; i < 3; i++) { const q = new Path2D(); q.arc(0, 0, 40 - 11 * i, -t * 7 + i * 2, -t * 7 + i * 2 + 2.6); line(x, q, 5, ["#ff6fd0", "#c88aff", "#8fa4ff"][i]); } fill(x, oval(-20, -24, 10, 6, -.7), "rgba(255,255,255,.7)"); });
        if (t > 1.2 && t < this.pop) T.mousePic(x, [c[0] + 40, c[1] + 36], h);
      },
    },
    // Strafe: she never misses. That is the trouble
    strafe: {
      len: 4.3, must: 3.0, a: .4, b: 2.02, n: 12, m: [PAD[0] + 90, PAD[1] + 70],
      spot(i) { const c = on(...this.m), a = -Math.PI / 2 + i * 5 * TAU / this.n; return [c[0] + 66 * Math.cos(a), c[1] + 6 + 48 * Math.sin(a), a]; }, // (every fifth, so they seem to go anywhere)
      hit(i) { return .56 + i * .115; }, x(t) { return 334 + 104 * Math.sin((t - this.a) * TAU / 1.62) * Math.min(1, (this.b - t) * 6); },
      act(T, t, at) { for (let i = 0; i < this.n; i++) if (at(this.hit(i))) { const s = this.spot(i); T.jolt.v = 70; T.bit("puff", s, [40 * Math.cos(s[2]), -40], .2, "#fff", .55); } if (at(2.8)) T.ear.v += 8; if (at(3.98)) for (let i = 0; i < this.n; i += 2) T.bit("puff", this.spot(i), [0, -50], .3, "#ffd0a8", .7); },
      bolts(x, t, front) { if (t > 4) return; for (let i = 0; i < this.n; i++) { const s = this.spot(i), k = t - this.hit(i); if (k < 0 || Math.sin(s[2]) > .1 !== front) continue; const w = .5 * Math.exp(-k * 12) * Math.sin(k * 90); pin(x, s, 1, Math.cos(s[2]) * .55 + w * .4, () => { line(x, P("M0 0V-40"), 12); line(x, P("M0 -2V-38"), 4.5, "#c99058"); for (const y of [-30, -40]) ink(x, P(`M0 ${y + 8}L-10 ${y - 2}V${y - 10}L0 ${y - 2}L10 ${y - 10}V${y - 2}Z`), "#ff6a4a", 4); }); } },
      apple(x, t) { const c = on(...this.m), o = soft(span(t, 2.75, 2.95)) * (1 - soft(span(t, 3.75, 3.9))); pin(x, [c[0], c[1] + 2], 1.12 * soft(span(t, .2, .36)) * (1 - soft(span(t, 4.02, 4.18))), 0, () => { if (o > .02) { const y = -22 - 66 * o, d = P(`M12 -14C26 ${y * .45} 0 ${y * .7} 8 ${y}`); line(x, d, 33); line(x, d, 22, "#b9e85a"); for (const m of [-1, 11]) { ink(x, oval(m, y - 2, 6), "#fff", 2.5); fill(x, oval(m - 2, y - 2, 2.8), INK); } } ink(x, P("M0 -24C-14 -34 -34 -26 -33 -4C-32 18 -16 30 0 25C16 30 32 18 33 -4C34 -26 14 -34 0 -24Z"), "#e8322e", 6); fill(x, oval(-17, -9, 5, 8, .4), "#ff9a8a"); line(x, P("M0 -23C-1 -32 2 -38 6 -42"), 5.5); ink(x, P("M4 -34C10 -48 26 -46 32 -40C26 -30 12 -28 4 -34Z"), "#6fc04a", 4); if (o > .02) fill(x, oval(14, -19, 8, 4), INK); }); },
      bow(x, p, a, z) { pin(x, p, z, a, () => { const k = P("M-34 -56C-62 -44 -72 -20 -72 0C-72 20 -62 44 -34 56"); ink(x, P("M-82 -7H62L70 18H44L36 8H-82Z"), "#6b4630", 6); line(x, P("M-34 -56L-4 0L-34 56"), 3.5, "#e9edf2"); line(x, k, 20); line(x, k, 10, "#c3cad4"); ink(x, P("M-84 -8L-112 0L-84 8Z"), "#ff6a4a", 5); }); },
      pose(T, t, S) { S.high = t > .06 && t < .38; S.big = t < 1.9 ? 1 : 0; S.cut = t > .1 && t < 2.3; S.joy = t > 2.1 && t < 2.6; S.shy = t > 2.85 && t < 3.95; S.glance = 1; S.blink = 0; return { high: S.high, R: S.high ? null : REST, L: t > .14 && t < 4.14 ? T.at2(-124, 6) : null, mouse: (m) => t > .2 && t < 4.18 ? hide(m) : m }; },
      draw(T, x, h, S, t) {
        if (t < this.a || t > this.b) return false; const px = this.x(t), v = this.x(t + .02) - px, p = [px, 284 + (px - 334) * .179 - 10 * Math.abs(Math.sin(t * 15))], n = Math.min(this.n - 1, Math.max(0, Math.ceil((t - .56) / .115))), s = this.spot(n), q = [px - 74, p[1] - 14], a = Math.atan2(q[1] - s[1], q[0] - s[0]);
        roam(T, x, h, S, p, -.03 * v, .98, .98, [[[-104, -30], [-104, 4], 10], [[104, -30], [-20, -4], -14]]); this.bolts(x, t, false); this.apple(x, t); this.bolts(x, t, true); const k = 1 - span(t, this.hit(n) - .1, this.hit(n) - .05); this.bow(x, [q[0] + 12 * k * Math.cos(a), q[1] + 12 * k * Math.sin(a)], a, .92); fist(x, h, [q[0] - 4, q[1] + 12], 24); fist(x, h, [q[0] + 44, q[1] + 8], 24);
        const f = span(t, this.hit(n) - .055, this.hit(n)); if (f > 0 && f < 1) { const e = [mix(q[0] - 90 * Math.cos(a), s[0], f), mix(q[1] - 90 * Math.sin(a), s[1], f)]; pin(x, e, 1, a, () => { line(x, P("M0 0H46"), 13); line(x, P("M2 0H44"), 5, "#ffb14a"); }); } return true;
      },
      over(T, x, h, S, t) { if (t > .2 && t < this.a) this.apple(x, t); if (t < this.b || t > 4.2) return; this.bolts(x, t, false); this.apple(x, t); this.bolts(x, t, true); },
    },
    // Isolation: the keyboard has something, nobody touches it. He does wear a mask
    isolation: {
      len: 4.4, must: 3.1, splat: .62, tape: 1.0, mask: 1.7, snap: 2.9,
      act(T, t, at) { if (at(.3)) T.dip.v += 300; if (at(this.splat)) { T.jolt.v = 200; T.hop.v = -260; for (let i = 0; i < 9; i++) T.bit("drop", on(390, 80), [(70 + 40 * (i % 3)) * Math.cos(i * 2.4) * 2, -120 - 45 * (i * 3 % 4)], .4 + .05 * (i % 3), "#e07aff", .9 + .25 * (i % 3)); } if (at(this.mask + .1)) { T.dip.v += 90; T.ear.v += 5; } if (at(this.snap)) { T.dip.v -= 380; T.tail.v -= 10; T.jolt.v = 50; T.bit("ting", T.at2(96, -40), [0, -60], .4, "#fff", 1); } if (at(4.2)) for (let i = 0; i < 6; i++) T.bit("puff", on(290 + 42 * i, 30 + 90 * (i % 2)), [0, -60], .3, "#f0b8ff", .9); },
      pose(T, t, S) { S.high = false; S.big = t > .1 && t < .4 ? 1 : 0; S.glance = t > 1 && t < this.mask ? -1 : t > 3.4 && t < 4 ? 1 : 0; S.joy = t > 2.3 && t < this.snap + .1; S.shy = t > this.snap + .1 && t < 3.6; S.blink = t > this.mask + .25 && t < this.mask + .4 ? 1 : 0; return { high: false, R: t < .3 ? T.onR() : t < 4.2 ? T.at2(118, -2) : REST }; },
      over(T, x, h, S, t, R, at, mine) {
        const c = on(392, 82); if (t > .3 && t < this.splat) { const a = at(-60, -10), p = arc2(a, c, span(t, .34, this.splat), 130); pin(x, p, t > .34 ? 1 : .6, t * 7, () => { ink(x, P("M-26 4C-30 -20 -8 -30 8 -24C28 -26 32 -4 26 10C26 28 4 28 -4 24C-20 28 -26 16 -26 4Z"), "#c23ae0", 6.5); fill(x, oval(-8, -10, 7, 5), "#f0b8ff"); }); }
        if (t > this.splat && t < 4.24) { const z = 1 + .25 * Math.exp(-(t - this.splat) * 14); for (const [u, v, w, d] of [[247, 34, 15, 17], [248, 128, 14, 20], [556, 78, 13, 22], [330, 182, 26, 9], [470, 182, 22, 9]]) pin(x, on(u, v), z, .17, () => { ink(x, P(`M${-w} 0C${-w} ${-d * 1.2} ${-w * .2} ${-d * .7} ${w * .2} ${-d}C${w} ${-d * 1.2} ${w * 1.1} ${d * .4} ${w * .5} ${d * .7}C${w * .1} ${d * 1.2} ${-w * .4} ${d * .6} ${-w * .6} ${d}C${-w} ${d} ${-w * 1.1} ${d * .5} ${-w} 0Z`), "#c23ae0", 5); fill(x, oval(-w * .3, -d * .3, w * .22, d * .2), "#f0b8ff"); const b = (t * 1.3 + u) % 1; line(x, oval(w * .3, -4 - 16 * b, 5 * (1 - b) + 1), 3, `rgba(194,58,224,${1 - b})`); }); }
        if (t > this.tape && t < 4.24) { const q = [on(352, -6), null, null, on(546, -6)], top = (p) => [p[0], p[1] - 48], z = (i) => soft(span(t, this.tape + i * .1, this.tape + .1 + i * .1)), run = (a, b, k) => { if (k <= 0) return; const e = [mix(a[0], b[0], k), mix(a[1], b[1], k)], d = P(`M${a[0]} ${a[1]}Q${(a[0] + e[0]) / 2} ${(a[1] + e[1]) / 2 + 9 + 2 * Math.sin(t * 5)} ${e[0]} ${e[1]}`); x.save(); x.lineCap = "butt"; line(x, d, 21); line(x, d, 13, "#ffd23a"); x.lineCap = "butt"; x.setLineDash([4, 26]); line(x, d, 11, "#2b2338"); x.restore(); };
          run(top(q[3]), top(q[0]), z(0)); for (const i of [3, 0]) { const p = q[i]; if (z(0) > 0) { line(x, path([p, [p[0], p[1] - 52 * z(0)]]), 17); line(x, path([p, [p[0], p[1] - 52 * z(0)]]), 7, "#e8e4f0"); } } }
        const m = (z, puff) => { ink(x, P(`M-52 -24C-30 -34 30 -34 52 -24V20C34 ${36 + puff} -34 ${36 + puff} -52 20Z`), "#a8dcf0", 6); line(x, P(`M-44 -6Q0 ${-12 - puff * .4} 44 -6M-44 10Q0 ${6 + puff * .5} 44 10`), 3.5, "#6fb4cc"); };
        if (t > this.mask && t < this.snap) { x.save(); mine(); const z = soft(span(t, this.mask, this.mask + .14)), s = S.joy ? 1.16 + .03 * Math.sin(t * 60) : 1; line(x, P(`M-88 ${-30}L-150 -58M12 -30L130 -62`), 5, "#fff"); pin(x, [-40, -14], z * s, -.03, () => m(1, 6 * Math.sin(t * 6))); x.restore(); }
        if (t > this.snap && t < this.snap + .75) { const k = t - this.snap, p = at(-40, -14); pin(x, [p[0] - 330 * k, p[1] - 420 * k + 720 * k * k], 1, -k * 11, () => { line(x, P("M-52 -20Q-84 -6 -52 14M52 -20Q84 -6 52 14"), 4, "#fff"); m(1, 0); }); }
      },
    },
    // Metamorphosis: horns that size have to be carried by somebody
    metamorphosis: {
      len: 4.4, must: 3.0, go: .42, tip: [1.35, 2.35], back: 3.0, drop: 3.7,
      sink(t) { const [a, b] = this.tip; if (t < a - .35 || t > this.back) return 0; const f = (k) => k < 1 ? k * k * k : 1 + .12 * Math.exp(-(k - 1) * 6) * Math.sin((k - 1) * 20); if (t < a + .4) return f((t - a + .35) / .35); if (t < b - .3) { const k = span(t, a + .4, b - .3); return 1 - .62 * soft(k) + .03 * Math.sin(t * 55); } if (t < b) return mix(.38, 1, span(t, b - .3, b) ** 2); return 1 + .1 * Math.exp(-(t - b) * 9) * Math.sin((t - b) * 30); },
      act(T, t, at) { T.sc.crouch = 78 * this.sink(t); T.sc.lean = .9 * this.sink(t); const poof = (n, c, s) => { for (let i = 0; i < n; i++) T.bit("puff", T.at2(-120 + 250 * i / (n - 1), -60 - 90 * Math.abs(Math.sin(i * 2))), [50 * Math.sin(i * 3), -50 - 30 * (i % 3)], .36 + .07 * (i % 3), i % 2 ? c : "#fff", s); }; if (at(this.go)) { T.jolt.v = 240; T.ear.v += 9; poof(9, "#7dff6a", 1.7); } for (const v of this.tip) if (at(v)) { T.jolt.v = 420; T.hop.v = -420; for (const m of [-1, 1]) T.bit("puff", [T.at2(-40, 0)[0] + m * 130, T.at2(-40, 0)[1]], [m * 120, -40], .3, "#fff", 1.1); } if (at(this.back)) poof(8, "#a895cb", 1.5); if (at(this.drop)) { for (const m of [-1, 1]) T.bit("shard", T.at2(m * 60 - 20, -170), [m * 110, -240], .6, "#3a3148", .8); T.ear.v += 9; } },
      pose(T, t, S) { const d = t > this.go + .06 && t < this.back, up = d && t < this.tip[0] - .32; S.demon = d; S.high = t > .06 && t < this.tip[0] - .32; S.highL = up; S.big = up || t < .4 || this.tip.some((v) => t > v - .3 && t < v + .1) ? 1 : 0; S.shy = t > this.tip[0] && t < this.back; S.joy = t > this.back + .1; S.blink = 0; return { high: S.high, highL: up, topL: [-204, -84], R: S.high ? null : d ? T.at2(116, 2) : REST, skin: d ? "#5b4a92" : null }; },
      horn(x, m, z) { x.save(); x.scale(m * z, z); ink(x, P("M-22 26C-32 -2 -14 -26 14 -28C50 -30 92 -20 104 -52C108 -66 104 -78 94 -92C128 -80 146 -48 132 -16C118 14 80 20 54 20C38 20 30 26 24 38C8 42 -12 38 -22 26Z"), "#4b4058", 7); line(x, P("M10 -27C20 -14 22 4 16 18M38 -27C50 -16 52 0 46 14M68 -28C80 -20 84 -4 76 12"), 5, "#8d7ab8"); fill(x, P("M112 -72C122 -56 126 -36 116 -14C126 -22 134 -40 128 -56C124 -66 118 -72 112 -72Z"), "#7dff6a"); x.restore(); },
      over(T, x, h, S, t, R, at, mine) {
        const g = S.demon ? 1.28 * soft(span(t, this.go + .06, this.go + .3)) * (1 + .06 * Math.sin(t * 30) * Math.exp(-(t - this.go) * 4)) : t > this.back && t < this.drop ? .3 : 0; if (!g) return; x.save(); mine(); if (S.demon) x.transform(1, 0, 0, 1 / (1 - (T.sc.crouch || 0) * .0042), 0, 0); const y = S.demon ? -146 * (1 - (T.sc.crouch || 0) * .0042) : -152; pin(x, [-84, y], 1, S.demon ? 0 : -.2, () => this.horn(x, -1, g)); pin(x, [54, y - 14], 1, S.demon ? .05 : .2, () => this.horn(x, 1, g)); x.restore();
      },
    },
    // Illusion Master: one of them cost four gold at the print shop
    illusionmaster: {
      len: 4.2, must: 3.0, a: .42, tip: 2.1, end: 3.5,
      act(T, t, at) { const c = [[98, 196], [506, 256]]; if (at(this.a)) { T.jolt.v = 100; for (const [q, w] of c) for (let i = 0; i < 5; i++) T.bit("puff", [q + 60 * Math.cos(i * 1.3), w + 40 * Math.sin(i * 1.3)], [60 * Math.cos(i * 1.3), -40], .3 + .05 * (i % 3), "#fff", 1.4); } if (at(this.tip + .52)) { T.jolt.v = 200; T.hop.v = -120; for (let i = 0; i < 5; i++) T.bit("puff", on(-10 + 40 * i, 60), [60 * (i - 2), -40], .28, "#fff", .8); } if (at(this.end)) for (let i = 0; i < 5; i++) { T.bit("puff", [c[1][0] + 50 * Math.cos(i * 1.3), c[1][1] + 40 * Math.sin(i * 1.3)], [50 * Math.cos(i * 1.3), -50], .34, "#fff", 1.4); T.bit("puff", on(10 + 34 * i, 70), [0, -60], .32, "#e6c79a", 1.2); } },
      pose(T, t, S) { S.high = t > .06 && t < .4; S.big = t < .4 ? 1 : 0; S.blink = 0; return { high: S.high, R: S.high ? null : REST }; },
      draw(T, x, h, S, t) {
        if (t < this.a || t > 3.96) return false; const st = [1.0, 1.25, 1.5].filter((v) => t > v && t < v + .22).length, f = (t - this.tip) / .52, a = f < 0 ? .03 * Math.sin(t * 9) * (t > 1.7 ? 1 : 0) : Math.min(1, f) ** 2.2 * 2.62, still = { ...S, t: 1, ear: 0, tail: 0, joy: true, big: 0 }, live = { ...S, big: t < 1 ? 1 : 0, joy: t > 1.7 && t < this.tip, shy: t > this.tip + .5 && t < this.end, glance: t > this.tip ? 1 : 0 }, hands = (u) => [[[-104, -30], [-150, -26 - 70 * u], 10], [[104, -30], [160, -26 - 70 * u], -10]], bob = 7 * st, g = soft(span(t, this.a, this.a + .12)) * (1 - soft(span(t, 3.76, 3.96)));
        const c1 = [96, 236], z = .54; above(x, () => {
          if (t < this.end) T.free(x, h, { ...live, shy: live.shy }, [506, 310 - bob], 0, .54, .54, hands(st)); // he is good at this
          if (Math.cos(a) > 0) { pin(x, [c1[0], c1[1] + 8], 1, 0, () => ink(x, P("M10 0L46 26H-2Z"), "#c99b62", 5)); T.free(x, h, still, c1, 0, z, z * Math.max(.02, Math.cos(a)), hands(1)); } // and this one never moves
          T.free(x, h, live, [mix(334, 312, g), 283 - bob], 0, mix(.98, .74, g), mix(.98, .74, g), hands(st)); });
        T.desk(x, h); T.mousePic(x, on(PAD[0] + 130, PAD[1] + 78), h);
        if (Math.cos(a) <= 0 && t < this.end) { x.save(); x.translate(c1[0], c1[1] + 4); x.transform(U[0], U[1], .25, 1, 0, 0); x.scale(z, -z * Math.cos(a) * 1.05); x.translate(0, 0); x.scale(1, 1); const b = P("M-150 0C-162 60 -150 112 -116 148C-84 184 -34 194 12 190C78 184 122 146 142 88C152 54 162 20 152 0Z"); ink(x, P("M-120 90L-206 60L-150 130ZM120 100L210 88L140 150Z"), "#c99b62", 11); ink(x, b, "#d9ae76", 11); for (const y of [36, 74, 112, 150]) line(x, P(`M-120 ${y}H120`), 4, "#c99b62"); line(x, b, 11); ink(x, P("M-34 -6L-20 116H20L38 -6Z"), "#c99b62", 9); fill(x, P("M-50 96L46 80L50 108L-46 124Z"), "#efe6cf"); x.restore(); }
        return true;
      },
    },
    // Dragonblade: the sharpest blade in the world, and there is paper
    dragonblade: {
      len: 4.4, must: 3.0, cuts: [.72, .88, 1.04, 1.18, 1.3], open: 1.66,
      p: [88, 118],
      act(T, t, at) { if (at(.3)) T.jolt.v = 90; for (const [i, v] of this.cuts.entries()) if (at(v)) { T.lean.v += i % 2 ? 2.4 : -2.4; T.ear.v += 5; for (let q = 0; q < 2; q++) T.bit("paper", [this.p[0] + 40 * Math.sin(i * 3 + q), this.p[1] + 30 * Math.cos(i * 2 + q)], [60 * Math.sin(i * 5 + q * 2), -60], .9, "#fffaf0", .8); } if (at(this.open)) { T.dip.v -= 200; T.ear.v += 9; } if (at(2.6) || at(2.9)) T.dip.v += 170; if (at(4.0)) for (let i = 0; i < 5; i++) T.bit("puff", T.at2(-120 + 56 * i, 6), [0, -60], .3, "#fff", .9); },
      pose(T, t, S) { const s = t > .3 && t < 1.46, o = t > 1.46 && t < 4.02, n = this.cuts.filter((v) => t > v - .05).length; S.armed = t > .06 && t < 1.7; S.high = t < .3 && t > .06; S.highL = s; S.joy = t > this.open; S.blink = 0; const w = soft(span(t, this.open, this.open + .3)), bob = t > 2.4 && t < 3.1 ? 6 * Math.sin((t - 2.4) * 18) : 0; return { high: S.high, highL: s, topL: n % 2 ? [-186, -58] : [-162, -96], top: S.high ? [120, -120] : null, R: S.high ? null : o ? T.at2(mix(20, 142, w), -14 - bob) : REST, L: o ? T.at2(mix(-70, -152, w), -14 + bob) : null, mouse: (m) => o ? hide(m) : m }; },
      blade(x, p, a) { pin(x, p, 1, a, () => { x.shadowColor = "#5dff45"; x.shadowBlur = 18; ink(x, P("M-7 -20C-8 -70 -4 -110 8 -150C12 -110 12 -70 8 -20Z"), "#d9ffd0", 6); x.shadowBlur = 0; line(x, P("M0 -30C0 -70 2 -100 6 -128"), 4, "#7dff6a"); ink(x, P("M-18 -24H18V-14H-18Z"), "#cfd6de", 5); ink(x, P("M-6 -14H6V26H-6Z"), "#2b2e38", 5); }); },
      over(T, x, h, S, t, R, at) {
        const p = this.p; if (t > .12 && t < .3) { this.blade(x, R.p, .5); fist(x, h, R.p); }
        if (t > .34 && t < 1.5) { const q = [p[0] + 6 * Math.sin(t * 5), p[1] - 60 * (1 - soft(span(t, .34, .6)))], n = this.cuts.filter((v) => t > v).length; pin(x, q, 1, .06 * Math.sin(t * 6), () => { ink(x, P("M-50 -62H50V62H-50Z"), "#fffaf0", 6); line(x, P("M-34 -40H20M-34 -22H32"), 4, "#cfc8bc"); for (let i = 0; i < n; i++) line(x, [P("M-44 40L44 -30"), P("M-40 -40L40 44"), P("M-46 4H44"), P("M-10 -54L14 54"), P("M30 -50L-34 52")][i], 5, "#3c4238"); });
          for (const [i, v] of this.cuts.entries()) if (t > v - .04 && t < v + .07) { const d = [P("M-86 74L86 -58"), P("M-76 -76L82 82"), P("M-92 6H92"), P("M-22 -92L28 92"), P("M62 -88L-66 88")][i]; pin(x, q, 1, 0, () => { line(x, d, 17); line(x, d, 9, "#9dff86"); line(x, d, 3.5, "#fff"); }); } }
        if (S.highL) { const l = at(...(this.cuts.filter((v) => t > v - .05).length % 2 ? [-186, -58] : [-162, -96])), n = this.cuts.filter((v) => t > v - .05).length; this.blade(x, l, n % 2 ? -1.15 : -.35); fist(x, h, l); }
        if (t > 1.5 && t < 4.02) { const w = soft(span(t, this.open, this.open + .3)), a = at(mix(-60, -150, w), -10), b = at(mix(10, 140, w), -10), n = 5; for (let i = 0; i < n; i++) { const k = (i + .5) / n, bob = t > 2.4 && t < 3.1 ? 6 * Math.sin((t - 2.4) * 18 + i * 1.6) : 0, c = [mix(a[0], b[0], k), mix(a[1], b[1], k) + 10 * Math.sin(Math.PI * k) + bob]; x.save(); x.translate(c[0], c[1]); x.scale(mix(.55, 1.12, w), 1.22); ink(x, P("M-14 6L-30 -2L-30 12L-15 22V44H-3V32H3V44H15V22L30 12V-2L14 6Z"), "#fffaf0", 5); ink(x, P("M-17 -12C-18 -30 18 -30 17 -12C16 4 -16 4 -17 -12Z"), "#fffaf0", 5); line(x, P("M-10 -12L0 -8L10 -12"), 4.5, "#4fc43c"); x.restore(); } for (const q of [a, b]) fist(x, h, [q[0] + (q === a ? -4 : 6), q[1] + 6], 24); }
      },
    },
    // Rain of Destruction: three out of four isn't bad
    rainofdestruction: {
      len: 4.2, must: 3.0, falls: [[.62, 0], [1.02, 1], [1.42, 1], [1.95, 2]], drop: 2.9,
      c: [98, 186], land: [on(72, 92), on(58, 60), on(96, 118)],
      act(T, t, at) {
        const boom = (p, z) => { T.jolt.v = 200 * z; T.hop.v = -160 * z; for (let i = 0; i < 4 + 3 * z; i++) T.bit("puff", p, [(60 + 30 * (i % 3)) * Math.cos(i * 2.4) * z, -40 - 30 * (i % 3)], .3 + .05 * (i % 3), i % 2 ? "#c8ff9a" : "#fff", .8 * z); for (let i = 0; i < 3; i++) T.bit("rock", p, [120 * (i - 1) + 30, -230 - 50 * i], .6, "#4a4650", .5); };
        for (const [i, [v, k]] of this.falls.entries()) { if (k === 0 && at(v)) boom(this.land[0], 1); if (k === 1 && at(v)) { T.ear.v += 6; for (let q = 0; q < 3; q++) T.bit("spark", this.c, [70 * (q - 1), -160], .35, "#b8ff72", .7); } if (k === 1 && at(v + .2)) boom(this.land[i % 3], .7); if (k === 2 && at(v)) { T.jolt.v = 120; T.dip.v += 300; } } if (at(this.drop)) boom(on(80, 90), 1.7);
      },
      pose(T, t, S) { const u = t > .34 && t < this.drop - .1; S.high = t > .06 && t < .36; S.highL = u; S.big = t < .4 ? 1 : 0; S.joy = t > 1.02 && t < 1.9; S.shy = t > 1.98 && t < 3.6; S.glance = u ? 1 : 0; S.blink = 0; const k = t > this.falls[3][0] ? 8 * (1 - Math.exp(-(t - this.falls[3][0]) * 9)) + 22 * soft(span(t, 2.2, this.drop - .1)) + 2 * Math.sin(t * 40) : 0; return { high: S.high, highL: u, topL: [-150, -52 + k], R: S.high ? null : REST, mouse: (m) => { const c = on(160, 112), z = Math.min(soft(span(t, .1, .34)), 1 - soft(span(t, 3.9, 4.1))); return [mix(m[0], c[0], z), mix(m[1], c[1], z)]; } }; },
      stone(x, p, z, tail) { pin(x, p, z, 0, () => { if (tail) { ink(x, P(`M-24 -6C-30 -50 -8 -60 -10 -${100 * tail}C6 -${80 * tail} 4 -56 16 -${84 * tail}C24 -50 30 -30 24 -6Z`), "#5fd83a", 5.5); fill(x, P(`M-13 -10C-14 -40 0 -44 2 -${62 * tail}C10 -44 14 -30 13 -10Z`), "#d9ff8a"); } ink(x, P("M-26 -4C-28 -22 -8 -28 6 -26C24 -24 30 -8 26 8C22 26 2 28 -12 24C-24 20 -26 8 -26 -4Z"), "#4a4650", 6); line(x, P("M-12 -14L-2 -2L-10 12M-2 -2L14 4"), 4.5, "#9dff4f"); }); },
      over(T, x, h, S, t, R, at) {
        const k3 = t - this.falls[3][0], sag = k3 > 0 ? 8 * (1 - Math.exp(-k3 * 9)) + 26 * soft(span(t, 2.2, this.drop - .1)) : 0, u = S.highL, c = [this.c[0], this.c[1] + sag], tilt = -sag * .008, hoop = (front) => pin(x, c, soft(span(t, .3, .44)), tilt, () => { if (!front) { line(x, P("M-46 0A46 15 0 0 1 46 0"), 17); line(x, P("M-46 0A46 15 0 0 1 46 0"), 8, "#d9823a"); return; } const s = 1 + .16 * Math.max(...this.falls.filter((f) => f[1] === 1).map(([v]) => t > v && t < v + .3 ? Math.sin((t - v) / .3 * Math.PI) : 0)); line(x, P(`M-40 6L-26 ${52 * s}M-20 12L-10 ${56 * s}M0 14V${57 * s}M20 12L10 ${56 * s}M40 6L26 ${52 * s}M-36 22L0 34L36 22M-31 40L0 50L31 40`), 9); line(x, P(`M-40 6L-26 ${52 * s}M-20 12L-10 ${56 * s}M0 14V${57 * s}M20 12L10 ${56 * s}M40 6L26 ${52 * s}M-36 22L0 34L36 22M-31 40L0 50L31 40`), 4, "#fff"); line(x, P("M-46 0A46 15 0 0 0 46 0"), 17); line(x, P("M-46 0A46 15 0 0 0 46 0"), 8, "#ffa04a"); line(x, P("M46 2L84 10"), 19); line(x, P("M46 2L84 10"), 9, "#8a5a3a"); });
        if (u) hoop(false);
        for (const [i, [v, k]] of this.falls.entries()) { if (t < v - .3) continue; const s = span(t, v - .3, v); if (k === 0 && s < 1) this.stone(x, [mix(this.land[0][0] + 60, this.land[0][0], s), mix(-60, this.land[0][1], s)], 1, 1); if (k === 1) { const e = span(t, v, v + .2); if (s < 1) this.stone(x, [this.c[0] + 26 * (1 - s), mix(-60, this.c[1], s)], .8, 1); else if (e < 1) this.stone(x, [mix(this.c[0], this.land[i % 3][0], e), mix(this.c[1], this.land[i % 3][1], e * e)], .8, 0); } if (k === 2 && t < this.drop) { const f = t > this.drop - .1 ? ((t - this.drop + .1) / .1) ** 2 : 0; this.stone(x, s < 1 ? [c[0] + 40 * (1 - s), mix(-110, c[1] - 34, s)] : [c[0] + 1.5 * Math.sin(t * 30), c[1] - 34 + 120 * f], 2.05, s < 1 ? .9 : 0); } }
        if (u) { hoop(true); fist(x, h, at(-150, -52 + (k3 > 0 ? sag : 0))); }
        if (t >= this.drop && t < 3.92) { const q = 1 + .2 * Math.exp(-(t - this.drop) * 14), p = on(80, 92); pin(x, [p[0], p[1] + 14], 1, .1, () => { line(x, oval(0, 0, 62, 21), 17); line(x, oval(0, 0, 62, 21), 8, "#ffa04a"); }); this.stone(x, [p[0], p[1] - 24 / q], 2.05 * (2 - q), 0); }
        if (t >= 3.92 && t < 4.0) pin(x, on(80, 82), 1, 0, () => { for (const [a, b, z] of [[-40, 0, 30], [30, -8, 34], [0, -34, 32], [8, 18, 28]]) ink(x, oval(a, b, z), "#fff", 6); });
      },
    },
    // Shadowstalk: there is nobody here. Only a bush
    shadowstalk: {
      len: 4.5, must: 3.2, a: .4, b: 4.1, owl: 2.55,
      x(t) { const k = [[.4, 334], [.75, 334], [1.35, 214], [1.7, 214], [2.4, 386], [3.6, 386], [4.1, 334]], i = Math.max(0, k.findIndex(([v], j) => t < (k[j + 1]?.[0] ?? 9))); const [a, b] = [k[i], k[i + 1] || k[i]]; return mix(a[1], b[1], soft(span(t, a[0], b[0] || 1))); },
      act(T, t, at) { const mv = Math.abs(this.x(t + .02) - this.x(t)) > 1.2; if (mv && at(Math.floor(t / .13) * .13)) { T.ear.v += 2; const p = this.x(t); T.bit("shard", [p + 100 * Math.sin(t * 40), 230 + (p - 334) * .18], [60 * Math.sin(t * 17), -120], .5, "#4fae5a", .45); } if (at(.42)) for (let i = 0; i < 7; i++) T.bit("shard", T.at2(-120 + 40 * i, -20), [50 * (i - 3), -230], .5, "#4fae5a", .6); if (at(this.owl)) T.ear.v += 6; for (const v of [2.85, 3.15]) if (at(v)) T.bit("note", [this.x(t) + 20, 60], [-60, -40], .7, "#8ff0ff"); if (at(4.1)) for (let i = 0; i < 7; i++) T.bit("puff", T.at2(-120 + 40 * i, -10), [0, -60], .3, "#9fe0a4", 1.1); },
      pose(T, t, S) { S.high = t > .06 && t < .38; S.big = t < .38 ? 1 : 0; S.blink = 0; S.joy = t > 4.1; return { high: S.high, R: S.high ? null : REST }; },
      draw(T, x, h, S, t) {
        if (t < this.a || t > this.b) return false; const px = this.x(t), v = this.x(t + .02) - px, hop = Math.min(1, Math.abs(v)) * 9 * Math.abs(Math.sin(t * 24)), y = 284 + (px - 334) * .179 - hop, froz = t > this.owl && t < 3.6, look = t > 1.35 && t < 1.7 || t < .7, hide2 = 0, z = mix(.98, .84, soft(span(t, .4, .55)) * (1 - soft(span(t, 3.9, 4.1))));
        const s = { ...S, up: false, shy: froz, big: 0, blink: look && t % .3 < .1 && t > 1.4 ? 1 : 0 }; roam(T, x, h, s, [px, y + hide2], -.012 * v, z, z, []);
        above(x, () => { const gg = soft(span(t, .4, .52)), sw = .03 * Math.sin(t * 24) * Math.min(1, Math.abs(v)); pin(x, [px - 4, y - 150], .56 * gg, .1 + sw * 2, () => { ink(x, P("M-150 34C-186 20 -176 -20 -146 -24C-148 -62 -104 -74 -82 -54C-62 -88 -2 -86 14 -56C44 -82 98 -66 100 -32C136 -36 158 0 132 26C110 50 60 40 40 30C10 48 -50 50 -74 32C-98 50 -132 48 -150 34Z"), "#4a9d57", 12); line(x, P("M-112 -8Q-96 -24 -80 -8M-20 -24Q-2 -42 16 -24M60 0Q76 -16 92 0M-40 14Q-24 -2 -8 14"), 8, "#2b6b3a"); for (const [a, c] of [[-60, -30], [54, -34]]) { ink(x, oval(a, c, 13), "#ff7a9a", 6); } }); pin(x, [px - 14, y + 5], .94 * soft(span(t, .4, .52)), .16 + .01 * v + .02 * Math.sin(t * 24) * Math.min(1, Math.abs(v)), () => {
          const b = P("M-176 70C-206 40 -196 4 -166 0C-172 -32 -134 -46 -114 -30C-104 -58 -60 -58 -48 -32C-30 -58 14 -56 24 -28C46 -52 88 -46 92 -18C126 -36 160 -8 146 18C178 26 184 56 164 78Z"); ink(x, b, "#3f8f4c", 9); line(x, P("M-150 26Q-134 10 -118 26M-84 2Q-68 -14 -52 2M-20 30Q-4 14 12 30M52 8Q68 -8 84 8M-74 46Q-58 30 -42 46M92 42Q108 26 124 42"), 6, "#2b6b3a"); for (const [a, c] of [[-118, -6], [-6, -14], [108, 0], [-50, 24], [44, 34]]) { ink(x, oval(a, c, 9), "#ff7a9a", 4.5); fill(x, oval(a - 3, c - 3, 2.6), "#fff"); }
          const o = t - this.owl; if (o > -.35 && t < 3.6) { const k = span(o, -.35, 0), q = t > 3.42 ? (t - 3.42) * 900 : 0; pin(x, [92 + 200 * (1 - k) + q * .7, -42 - 150 * (1 - k) - q], 1.3, -.16, () => { const fl = k < 1 || q ? Math.sin(t * 46) : 0, hoot = [2.85, 3.15].some((m) => t > m && t < m + .16); if (k < 1 || q) for (const m of [-1, 1]) ink(x, P(`M${m * 18} -20Q${m * 56} ${-46 - 30 * fl} ${m * 74} ${-14 - 40 * fl}Q${m * 44} 4 ${m * 18} 6Z`), "#a9c4e8", 5); ink(x, P("M-26 6C-32 -34 -26 -52 -30 -66L-12 -56H12L30 -66C26 -52 32 -34 26 6C20 22 -20 22 -26 6Z"), "#cfe0f6", 6); for (const m of [-12, 12]) { ink(x, oval(m, -34, 11), "#fff", 4); fill(x, oval(m - 3, -34, 4.5, 6), INK); } ink(x, P(hoot ? "M-6 -24H6L0 -6Z" : "M-5 -22H5L0 -12Z"), "#ffb83a", 3.5); line(x, P("M-12 0Q-6 6 0 0Q6 6 12 0"), 3.5, "#7f9ccc"); }); }
        }); }); T.desk(x, h); T.mousePic(x, on(PAD[0] + 90, PAD[1] + 70), h); return true;
      },
    },
    // Consume Souls: through a straw
    consumesouls: {
      len: 4.2, must: 3.0, suck: 1.1, done: 2.6,
      act(T, t, at) { if (at(.34)) T.jolt.v = 90; if (t > this.suck && t < this.done && at(this.suck + Math.floor((t - this.suck) / .3) * .3)) T.dip.v += 60; if (at(this.done)) { T.jolt.v = 60; for (let i = 0; i < 4; i++) T.bit("puff", [on(100, 100)[0] + 14 * (i - 1.5), on(100, 100)[1] - 20], [20 * (i - 1.5), -60], .35, "#8affd0", .7); } if (at(3.0)) T.ear.v += 10; },
      ghost(x, t, z = 1) { ink(x, P(`M-15 18C-22 -26 22 -26 15 18L8 ${11 + 3 * Math.sin(t * 9)}L0 18L-8 ${11 - 3 * Math.sin(t * 9)}Z`), "#e4fff4", 4.5); for (const m of [-6, 6]) fill(x, oval(m, -6, 2.8, 4), INK); fill(x, oval(0, 4, 3, 4), INK); },
      pose(T, t, S) { S.high = t > .06 && t < .32; S.big = t < .32 ? 1 : 0; S.joy = t > this.suck && t < 2.9; S.shy = t > 3.0 && t < 3.6; S.glance = t > .4 && t < this.suck ? 1 : 0; S.blink = 0; return { high: S.high, R: S.high ? null : REST, L: t > .3 ? T.at2(-128, 8) : null, mouse: (m) => t > .36 && t < 4.06 ? hide(m) : m }; },
      over(T, x, h, S, t, R, at) {
        const z = soft(pops(t, .36, 4.06, .12)), c = on(104, 118), l = 1 - span(t, this.suck, this.done), G = P("M-42 -76H42L32 30H-32Z"), m = at(-52, 14);
        pin(x, c, z, 0, () => { ink(x, P("M-42 -76H42L32 30H-32Z"), "#e9f6f4", 7); x.save(); x.clip(G); if (l > 0) { const y = mix(30, -58, l), w = 4 * Math.sin(t * 7); fill(x, P(`M-50 ${y + w}Q-20 ${y - w - 6} 0 ${y}T50 ${y - w}V40H-50Z`), "#3ad0a0"); for (let i = 0; i < 3; i++) if (l > i * .3) pin(x, [15 * Math.sin(t * 2 + i * 2.1), Math.max(y + 24, -30 + i * 24)], .92, .3 * Math.sin(t * 3 + i), () => this.ghost(x, t + i)); } x.restore(); line(x, P("M-32 -62L-26 14"), 6, "rgba(255,255,255,.8)"); });
        if (z > .9 && t < 3.0) { const d = P(`M${c[0] - 6} ${c[1] + 14}L${c[0] + 24} ${c[1] - 104}L${m[0]} ${m[1]}`); line(x, d, 19); line(x, d, 9, "#fff"); x.save(); x.setLineDash([9, 13]); x.lineDashOffset = 0; x.lineCap = "butt"; x.lineJoin = "round"; x.lineWidth = 9; x.strokeStyle = "#e0402e"; x.stroke(d); x.restore(); if (l > 0 && l < 1) { const k = ((t - this.suck) * 2.2) % 1, a = [c[0] + 24, c[1] - 104]; ink(x, oval(mix(a[0], m[0], k), mix(a[1], m[1], k), 9 + 3 * Math.sin(k * 3)), "#3ad0a0", 4.5); } }
        const g = t - 3.0; if (g > 0 && g < 1.05) { const e = at(-86, -86), p = [e[0] - 70 * g * g - 14 * Math.sin(g * 8), e[1] - 170 * g * g]; pin(x, p, Math.min(1, g * 6) * (1 - .8 * span(g, .7, 1.05)) * 1.1, .2 * Math.sin(t * 9), () => this.ghost(x, t)); }
      },
    },
    // Avatar: up he goes, and then down, rather too far
    avatar: {
      len: 4.2, must: 3.0, grow: .4, small: 2.0, back: 3.3,
      size(t) { const el = (k) => 1 - Math.exp(-k * 7) * Math.cos(k * 22); return t < this.small ? mix(.98, 1.7, el(t - this.grow)) : t < this.back ? mix(1.7, .3, Math.min(1.06, el(t - this.small))) : mix(.3, .98, el((t - this.back) * 1.4)); },
      act(T, t, at) { if (at(this.grow)) { T.jolt.v = 300; T.hop.v = -300; } if (t > .8 && t < 1.9 && at(.8 + Math.floor((t - .8) / .36) * .36)) { T.jolt.v = 360; T.hop.v = -260; } if (at(this.small)) for (let i = 0; i < 9; i++) T.bit("puff", on(BASE - 170 + i * 42, -40 - 50 * (i % 3)), [40 * (i - 4), -40], .4, "#fff", 2); if (at(this.back)) for (let i = 0; i < 5; i++) T.bit("puff", on(BASE - 60 + i * 30, -30), [70 * (i - 2), -50], .35, "#fff", 1.6); },
      pose(T, t, S) { S.high = t > .06 && t < this.grow; S.big = t < this.grow ? 1 : 0; S.glance = t > this.back + .4 ? -1 : 0; S.blink = 0; return { high: S.high, R: S.high ? null : REST }; },
      draw(T, x, h, S, t) { if (t < this.grow || t > this.back + .4) return false; const b = on(BASE, 0), z = this.size(t), tiny = t > this.small + .1 && t < this.back; above(x, () => T.free(x, h, { ...S, high: false, highL: false, big: t < this.small && t > .8 ? 1 : 0, shy: tiny && t > 2.4, joy: false, glance: tiny ? Math.sin(t * 6) : 0 }, [b[0], b[1] + (z > 1 ? 40 * z - 16 : 26 - 58 * (1 - z))], z > 1.2 ? .03 * Math.sin(t * 18) : 0, z, z, [[[-104, -30], [-176, -70], 10], [[104, -30], [176, -70], -10]])); if (z > 1.1) sides(x); T.desk(x, h); T.mousePic(x, on(PAD[0] + 90, PAD[1] + 70), h); return true; },
    },
    // March of the Murlocs: the last one always has his own idea
    marchofthemurlocs: {
      len: 4.4, must: 3.2, trip: 1.95, up: 2.7,
      act(T, t, at) { if (t > .5 && t < 3.6 && at(.5 + Math.floor((t - .5) / .22) * .22)) T.jolt.v = 26; if (at(this.trip)) { const p = on(300, 150); T.bit("puff", p, [-50, -30], .4, "#fff", 1.1); T.bit("ting", [p[0], p[1] - 40], [0, 0], .2, "#ffe27a", .8); } },
      mini(x, t, i) { const w = Math.sin(t * 28 + i); for (const m of [-1, 1]) line(x, P(`M${m * 9} 20L${m * 9 + w * 7 * m} 34`), 9); for (const m of [-1, 1]) ink(x, P(`M${m * 22} -6L${m * 42} -20L${m * 38} -2L${m * 44} 8L${m * 22} 10Z`), "#4aa8d8", 4); ink(x, P("M-6 -26L-2 -40L6 -29L14 -36L15 -22Z"), "#ffb03a", 4); ink(x, P("M-26 6C-28 -36 28 -36 26 6C26 30 -26 30 -26 6Z"), i % 2 ? "#5ac87a" : "#4fbf6a", 5); fill(x, P("M-14 12C-10 2 10 2 14 12C10 22 -10 22 -14 12Z"), "#d9ecae"); for (const m of [-10, 8]) { ink(x, oval(m, -14, 10), "#ffe04a", 3.5); fill(x, oval(m - 2, -13, 3, 6), INK); } line(x, P("M-10 2Q-1 7 8 2"), 4); },
      at(i, t) { const v = 262, l = i === 6; let u = 640 + i * 62 - (t - .4) * v; if (l) { u = t < this.trip ? mix(700, 300, span(t, .9, this.trip)) : t < this.up ? 300 : 300 - 520 * (t - this.up) ** 1.4; } return u; },
      pose(T, t, S) { S.high = t > .06 && t < 3.8; S.big = t < .4 ? 1 : 0; S.joy = t > .5 && t < 3.6 && !(t > this.trip && t < this.up); S.glance = t > this.trip && t < this.up ? 0 : Math.sin(t * 2); S.shy = t > this.trip && t < this.trip + .4; S.blink = 0; return { high: S.high, top: [176 + 18 * Math.sin(t * 14), -100 + 10 * Math.cos(t * 14)], R: S.high ? null : REST }; },
      over(T, x, h, S, t, R) {
        if (t > .2 && t < 3.8) { const p = R.p; pin(x, [p[0], p[1] - 4], 1, -.6 + .3 * Math.sin(t * 14), () => { line(x, P("M0 6V-54"), 12); line(x, P("M0 6V-54"), 5, "#fff"); }); fist(x, h, p, 24); }
        for (let i = 6; i >= 0; i--) { const u = this.at(i, t); if (u < -60 || u > 620) continue; const p = on(u, i === 6 ? 150 : 138 + 8 * (i % 2)), z = .98 * rim(p[0]) * clamp((u + 40) / 50, 0, 1) * clamp((600 - u) / 50, 0, 1), d = i === 6 && t > this.trip && t < this.up, b = d ? 0 : 15 * Math.abs(Math.sin(t * 14 + i * 1.6)); pin(x, [p[0], p[1] - 30 - b + (d ? 22 : 0)], z, d ? -1.5 * Math.min(1, (t - this.trip) * 9) : .12 * Math.sin(t * 14 + i), () => { this.mini(x, d ? 0 : t, i); if (!d && i < 6) { if (i % 3 === 0) { line(x, P("M28 6V-46"), 9); line(x, P("M28 6V-46"), 3.5, "#c9a06a"); ink(x, P("M28 -46L60 -38L28 -26Z"), "#ff7a3a", 4); } } else if (d) for (let k = 0; k < 3; k++) pin(x, [30 + 6 * Math.sin(t * 7 + k * 2), 24 * Math.cos(t * 7 + k * 2)], .8, 0, () => ink(x, star(9), "#ffd24a", 3)); }); }
      },
    },
    // Gargantuan: big, green, and very fond of him
    gargantuan: {
      len: 4.2, must: 3.0, grab: 1.3, go: 3.3,
      act(T, t, at) { if (at(.4)) { T.jolt.v = 300; T.hop.v = -200; for (let i = 0; i < 4; i++) T.bit("puff", on(400 + i * 34, -4), [40 * (i - 1.5), -60], .4, "#c9e08a", 1.4); } if (at(.75)) { T.jolt.v = 300; T.hop.v = -200; } if (at(this.grab)) { T.dip.v += 560; T.ear.v += 14; } if (t > 1.6 && t < this.go && at(1.6 + Math.floor((t - 1.6) / .5) * .5)) { T.dip.v += 200; const p = T.at2(120, -190); T.bit("puff", [p[0], Math.max(p[1], 40)], [30, -50], .7, "#ff8ab0", .7); } },
      pose(T, t, S) { const g = t > this.grab && t < this.go; S.high = t > .06 && t < .4; S.big = t < .4 ? 1 : 0; S.shy = g; S.dizzy = t >= this.go && t < 3.9; S.glance = t < this.grab ? -1 : 0; S.blink = 0; return { high: S.high, R: S.high ? null : g ? T.at2(124, 0) : REST }; },
      over(T, x, h, S, t, R, at) {
        if (t < .36 || t > 3.9) return; const o = span(t, 3.4, 3.9) ** 2 * 300, k = t < .75 ? .5 * soft(span(t, .36, .5)) : mix(.5, 1, soft(span(t, .75, .9))), g = soft(span(t, this.grab - .14, this.grab)) * (1 - soft(span(t, this.go, this.go + .14))), hd = at(mix(196, 138, g), mix(120, -124, k) + 3 * Math.sin(t * 5)); hd[1] += o; hd[0] = Math.min(hd[0], 526);
        above(x, () => { const s = at(190, 40); ink(x, P(`M${hd[0] - 76} 420L${hd[0] - 60} ${hd[1] + 40}H${hd[0] + 50}L${Math.min(600, hd[0] + 80)} 420Z`), "#8fae5a", 7); pin(x, hd, 1.05, -.24 * g + .05 * Math.sin(t * 4), () => { ink(x, P("M-58 18C-66 -36 -40 -62 2 -62C44 -62 66 -34 60 18C56 48 -50 50 -58 18Z"), "#a4c46a", 7); line(x, P("M10 -60L20 -34M0 -44L30 -50"), 5, "#5f7a34"); for (const m of [-24, 20]) { if (g > .5) line(x, P(`M${m - 12} -8Q${m} -24 ${m + 12} -8`), 6.5); else { ink(x, oval(m, -12, m < 0 ? 14 : 11), "#ffe95a", 5); fill(x, oval(m - 3, -11, 4.5), INK); } } if (g > .5) { line(x, P("M-26 14Q-2 36 24 14"), 6); for (const m of [-40, 40]) fill(x, oval(m, 6, 9, 6), "#e08a8a"); } else line(x, P("M-24 20H22"), 6); for (const m of [-13, 12]) ink(x, P(`M${m - 6} ${g > .5 ? 26 : 20}L${m} ${g > .5 ? 10 : 4}L${m + 6} ${g > .5 ? 25 : 20}Z`), "#fff", 4); }); });
        if (g > .02) { const a = at(168, -34), b = at(mix(150, -128, g), mix(20, -10, g)), q = at(20, 34), d = P(`M${a[0]} ${a[1]}Q${q[0]} ${q[1]} ${b[0]} ${b[1]}`); line(x, d, 58); line(x, d, 45, "#8fae5a"); ink(x, oval(b[0], b[1], 33, 28), "#a4c46a", 6.5); line(x, P(`M${b[0] - 26} ${b[1] - 8}l-6 2M${b[0] - 28} ${b[1] + 4}l-6 0M${b[0] - 24} ${b[1] + 15}l-6 -2`), 7); }
      },
    },
    // Triple Tap: three shots, three hits, one face
    tripletap: {
      len: 4.0, must: 2.8, shot: [1.0, 1.4, 1.8], holes: [[-15, -26, 7], [15, -27, 7], [0, 2, 18]],
      act(T, t, at) { for (const [i, v] of this.shot.entries()) if (at(v)) { T.lean.v += 3; T.dip.v += 160; T.jolt.v = 120; const p = this.c(); T.bit("puff", [p[0] + 1.42 * this.holes[i][0], p[1] + 1.42 * this.holes[i][1]], [-60, -40], .3, "#fff", .7); T.bit("shard", T.at2(60, -50), [150, -300], .5, "#e0ad45", .5); } },
      c: () => [84, 128],
      pose(T, t, S) { const a = t > .4 && t < 2.2; S.cut = a; S.high = t > .06 && t < .36; S.big = t < .3 ? 1 : 0; S.glance = a ? 1 : 0; S.joy = t > 2.3 && t < 3.5; S.blink = 0; const k = Math.max(...this.shot.map((v) => t > v ? Math.exp(-(t - v) * 14) : 0)); return { high: S.high, R: S.high ? null : a ? T.at2(34 + 16 * k, 0) : REST, L: a ? T.at2(-116 + 16 * k, -2) : null, mouse: (m) => t > .36 && t < 2.24 ? hide(m) : m }; },
      over(T, x, h, S, t, R, at) {
        const c = this.c(), z = soft(pops(t, .3, 3.8, .12)), k = Math.max(...this.shot.map((v) => t > v ? Math.exp(-(t - v) * 14) : 0)), a = t > .4 && t < 2.2;
        pin(x, c, z * 1.42, .06 * Math.sin(t * 3) + .16 * k, () => { ink(x, P("M-48 -72H48V56L38 48L26 56L14 48L0 56L-14 48L-26 56L-38 48L-48 56Z"), "#fffaf0", 6); ink(x, P("M-9 -82H9V-64H-9Z"), "#e0402e", 4); ink(x, P("M-34 -14C-34 -54 34 -54 34 -14C34 14 20 30 0 30C-20 30 -34 14 -34 -14Z"), "#c9d0da", 5); this.holes.forEach(([p, q, r], i) => { if (t > this.shot[i]) { ink(x, i === 2 ? P("M-21 -2Q0 8 21 -3Q18 20 0 21Q-18 20 -21 -2Z") : oval(p, q, r, r * 1.25), "#20242c", 3); if (i < 2) for (let j = 0; j < 4; j++) { const g = j * 1.57 + i; line(x, P(`M${p + (r + 2) * Math.cos(g)} ${q + (r + 2) * Math.sin(g)}L${p + (r + 9) * Math.cos(g)} ${q + (r + 9) * Math.sin(g)}`), 3.5); } } }); });
        if (a) { const i = this.shot.filter((v) => t > v).length, o = this.holes[Math.min(2, i)], g = at(-190 + 26 * k, -28), e = [c[0] + 1.42 * o[0], c[1] + 1.42 * o[1]]; if (i < 3) { line(x, path([[g[0], g[1]], e]), 4, "rgba(255,60,50,.75)"); fill(x, oval(...e, 5), "#ff3a2a"); } x.save(); const p = at(-50 + 26 * k, -22); pin(x, p, 1, .15 - .12 * k, () => { ink(x, P("M58 -12H120V22H92L84 10H58Z"), "#2c3440", 6); ink(x, P("M-70 -14H64V12H-70Z"), "#4a5464", 6); ink(x, P("M-142 -8H-70V6H-142Z"), "#2c3440", 6); ink(x, P("M-30 -34H26V-20H-30Z"), "#2c3440", 5); ink(x, P("M12 12H34L28 34H10Z"), "#2c3440", 5); line(x, P("M-60 -2H40"), 5, "#4ac8ff"); }); x.restore(); fist(x, h, [R.p[0], R.p[1] - 6], 24); const lp = at(-116 + 16 * k, -8); fist(x, h, lp, 24); if (k > .35) pin(x, g, k * 1.2, t * 9, () => ink(x, star(38, 7, .5), "#ffe27a", 5)); }
      },
    },
    // Eternal Feast: dinner is served, and dinner is hungry
    eternalfeast: {
      len: 4.3, must: 3.0, lift: .9, bites: [1.6, 1.9, 2.2, 2.6],
      act(T, t, at) { if (at(this.lift)) T.dip.v -= 100; for (const v of this.bites) if (at(v)) { T.jolt.v = 110; for (let i = 0; i < 3; i++) T.bit("shard", [on(110, 100)[0] + 10 * i, on(110, 100)[1] - 70], [70 * (i - 1), -150], .35, "#d9dee6", .5); } if (at(3.9)) T.bit("puff", [on(110, 100)[0], on(110, 100)[1] - 30], [0, -40], .35, "#7a3a9a", 1.8); },
      pose(T, t, S) { S.high = t > .06 && t < .34; S.big = t < .3 ? 1 : 0; S.joy = t > .5 && t < this.lift || t > 3.0 && t < 3.9; S.shy = t > this.bites[0] && t < 2.9; S.glance = t < 3 ? 1 : 0; S.blink = 0; return { high: S.high, R: S.high ? null : REST, L: t > .3 ? T.at2(-124, 6) : null, mouse: (m) => t > .36 && t < 4.14 ? hide(m) : m }; },
      over(T, x, h, S, t, R, at) {
        const z = soft(pops(t, .36, 4.14, .12)), c = on(110, 112), n = this.bites.filter((v) => t > v).length, b = this.bites.map((v) => t > v - .1 && t < v ? 1 - (v - t) / .1 : 0).reduce((a, q) => Math.max(a, q), 0), u = soft(span(t, this.lift, 1.15));
        if (n < 4) pin(x, [c[0], c[1] + 14], z, 0, () => { ink(x, oval(0, 0, 76, 21, .1), "#e4e8ee", 6); line(x, oval(0, -2, 54, 13, .1), 4, "#aab2be"); });
        if (t > this.lift && t < 3.96) { const y = c[1] - 24 - (n ? 12 * Math.abs(Math.sin(t * 9)) * (t < 2.8 ? 1 : 0) : 0), o = t > 1.2 && t < 2.8 ? (1 - b) * 13 : 3; pin(x, [c[0], y], 1 + .06 * n, .08 * Math.sin(t * 6), () => { ink(x, P(`M-50 20C-58 ${-30 - o} -30 ${-52 - o} 0 ${-52 - o}C30 ${-52 - o} 58 ${-30 - o} 50 20C44 36 -44 36 -50 20Z`), "#4a1f5e", 6.5); ink(x, P(`M-38 ${-12 - o}C-14 -2 14 -2 38 ${-12 - o}C38 ${14 + o * .4} 18 ${20 + o * .5} 0 ${20 + o * .5}C-18 ${20 + o * .5} -38 ${14 + o * .4} -38 ${-12 - o}Z`), "#ff5ab4", 5); for (const a of [-25, -8, 9, 26]) ink(x, P(`M${a - 8} ${-9 - o + (Math.abs(a) < 12 ? 4 : 0)}L${a} ${6 - o * .4}L${a + 8} ${-9 - o + (Math.abs(a) < 12 ? 4 : 0)}Z`), "#fff", 3.5); for (const m of [-15, 15]) { if (t > 3.0) line(x, P(`M${m - 7} ${-28 - o}Q${m} ${-38 - o} ${m + 7} ${-28 - o}`), 5, "#ff8ad0"); else fill(x, oval(m, -32 - o, 6.5, 8), "#ff8ad0"); } }); }
        const g = 86 * u - (n ? 30 : 0); if (n < 3) pin(x, [c[0] + 6 * u, c[1] - 2 - g], z, u * (.16 + .08 * Math.sin(t * 9)), () => { const p = P(["M-62 6C-62 -44 -30 -66 0 -66C30 -66 62 -44 62 6C40 16 -40 16 -62 6Z", "M-62 6C-62 -44 -30 -66 0 -66C16 -66 24 -60 30 -54L18 -40L34 -34L22 -16L40 -8L30 12C-6 16 -46 14 -62 6Z", "M-62 6C-60 -20 -52 -38 -42 -48L-32 -36L-18 -40L-20 -20L-4 -14L-12 12C-34 14 -54 12 -62 6Z"][n]); ink(x, p, "#d9dee6", 6.5); line(x, P("M-46 -6C-44 -26 -36 -38 -28 -44"), 6, "#fff"); if (n < 1) ink(x, oval(0, -74, 9), "#e0ad45", 5); });
      },
    },
    // Pylon Overcharge: he must construct additional pylons
    pylonovercharge: {
      len: 4.2, must: 3.0, put: [[116, 34, .4], [58, 118, .8], [190, 138, 1.12], [508, 20, 1.38], [470, 140, 1.58], [330, 146, 1.74], [280, 30, 1.88], [400, 60, 2.0], [140, 90, 2.1]], top: 2.5,
      act(T, t, at) { for (const [u, v, b] of this.put) if (at(b)) { T.jolt.v = 120; T.bit("puff", on(u, v), [0, -30], .25, "#bfe8ff", 1); } if (at(this.top)) { T.dip.v += 420; T.jolt.v = 200; T.ear.v += 10; } if (at(3.9)) for (const [u, v] of this.put) T.bit("puff", [on(u, v)[0], on(u, v)[1] - 40], [0, -40], .3, "#bfe8ff", 1.2); },
      pylon(x, t, i) { ink(x, P("M-24 14C-24 0 24 0 24 14L16 26H-16Z"), "#dfa93a", 5.5); const y = 3 * Math.sin(t * 4 + i); glow(x, "#4ab8ff", () => ink(x, P(`M0 ${-74 + y}L21 ${-34 + y}L0 ${8 + y}L-21 ${-34 + y}Z`), "#5ac8ff", 6)); fill(x, P(`M0 ${-66 + y}L-4 ${-34 + y}L-15 ${-34 + y}Z`), "#dff6ff"); line(x, P("M-30 -20C-30 -44 -14 -60 -8 -64M30 -20C30 -44 14 -60 8 -64"), 11); line(x, P("M-30 -20C-30 -44 -14 -60 -8 -64M30 -20C30 -44 14 -60 8 -64"), 5, "#dfa93a"); },
      pose(T, t, S) { S.high = t > .06 && t < .4; S.big = t < .3 || t > this.top && t < 2.8 ? 1 : 0; S.joy = t > .5 && t < 1.7; S.glance = Math.sin(t * 5); S.shy = t > 2.0 && t < this.top; S.blink = 0; if (t > 2.9) { S.bored = .85; S.glance = 0; } return { high: S.high, R: S.high ? null : t > 1.5 && t < 3.9 ? T.at2(116, -4) : REST }; },
      over(T, x, h, S, t, R, at) {
        for (const [i, [u, v, b]] of this.put.map((p, i) => [i, p]).sort((a, c) => a[1][1] - c[1][1])) { const k = t - b, z = clamp(k / .08, 0, 1) * (1 + .4 * Math.exp(-k * 12) * Math.cos(k * 34)) * clamp((3.92 - t) * 14, 0, 1); if (k > 0) pin(x, on(u, v), z * .92, 0, () => this.pylon(x, t, i)); }
        const k = t - this.top; if (k > -.16 && t < 3.92) { const p = at(-30, -172); pin(x, [p[0], p[1] - 300 * clamp(-k / .16, 0, 1)], .95 * clamp((3.92 - t) * 14, 0, 1), .1 * Math.sin(t * 5), () => this.pylon(x, t, 9)); }
      },
    },
    // Final Strike: a very long blade, and something bites
    finalstrike: {
      len: 4.2, must: 3.0, cast: .5, bite: 1.0, pull: 1.9, land: 2.3,
      act(T, t, at) { if (at(this.cast)) T.dip.v += 260; if (t > this.bite && t < this.pull && at(this.bite + Math.floor((t - this.bite) / .2) * .2)) { T.jolt.v = 60; T.lean.v -= 1.4; } if (at(this.pull)) T.dip.v -= 600; if (at(this.land)) { T.jolt.v = 260; for (let i = 0; i < 5; i++) T.bit("drop", on(80 + 22 * (i * 3 % 5), 80), [60 * (i - 2), -110 - 50 * (i * 2 % 5)], .4 + .05 * (i % 3), "#7ad4ff", .7 + .2 * (i % 3)); } },
      pose(T, t, S) { const tug = t > this.bite && t < this.pull; S.cut = t > .08 && t < this.land; S.high = t > .06 && t < this.land; S.big = t < .3 || t > this.pull && t < this.land ? 1 : 0; S.joy = tug; S.glance = t < this.land ? 1 : t < 3.6 ? .7 : 0; S.blink = 0; if (t > this.land + .3) S.bored = .9; return { high: S.high, top: t < this.cast ? [190, -104] : tug ? [150 + 10 * Math.sin(t * 31), -96] : t < this.bite ? [140, -92] : [194, -112], R: S.high ? null : REST }; },
      over(T, x, h, S, t, R) {
        const o = t < this.cast ? 0 : t < this.pull ? soft(span(t, this.cast, .74)) : 1 - soft(span(t, this.pull, this.land)), p = [R.p[0], R.p[1] - 6], land = on(104, 86);
        if (t > .08 && t < this.land + .02) { const tug = t > this.bite && t < this.pull ? 10 * Math.sin(t * 31) : 0, e = o > .02 ? [mix(p[0] - 40, -44, o), mix(p[1] - 60, 210 + tug, o)] : [p[0] + 6, p[1] - 84], c = [mix(p[0], 190, o), mix(p[1] - 50, 6 + tug, o)], n = Math.round(mix(4, 15, o)), at2 = (k) => { const u = 1 - k; return [u * u * p[0] + 2 * u * k * c[0] + k * k * e[0], u * u * p[1] + 2 * u * k * c[1] + k * k * e[1]]; }; if (o > .3) { const d = path(Array.from({ length: 24 }, (_, i) => at2(i / 23))); line(x, d, 10); line(x, d, 4, "#e0a83a"); } for (let i = 1; i <= n; i++) { const q = at2(i / n), w = at2((i - .4) / n); pin(x, q, .74, Math.atan2(q[1] - w[1], q[0] - w[0]) + Math.PI / 2, () => ink(x, P("M-20 12L-25 -8L0 -26L25 -8L20 12Z"), "#c9d0da", 5.5)); } fist(x, h, R.p); }
        const f = span(t, this.pull + .06, this.land); if (f > 0 && t < 4.06) { const q = f < 1 ? arc2([-60, 200], land, f, 130) : land; pin(x, q, 1.15 * clamp((4.06 - t) * 10, 0, 1), f < 1 ? 7 * (1 - f) : -.08, () => { ink(x, P("M-20 -54H16V-14C22 -4 46 -4 50 10C52 22 48 26 44 26H-20C-24 10 -18 -20 -20 -54Z"), "#7a5a3a", 6.5); ink(x, P("M-24 24H48V34H-24Z"), "#4a3626", 5); ink(x, P("M-24 -62H20V-48H-24Z"), "#a8804e", 5); line(x, P("M-6 -34H14M-6 -20H16"), 5, "#f2e4c4"); if (t < 3.4) for (const [a, k] of [[-10, 0], [20, .4], [40, .7]]) { const g = (t * 1.6 + k) % 1; pin(x, [a, 34 + 20 * g], 1 - g, 0, () => ink(x, P("M0 -10C6 0 8 4 0 8C-8 4 -6 0 0 -10Z"), "#7ad4ff", 3.5)); } }); }
      },
    },
    // Bestial Wrath: nothing a pot of honey can't cure
    bestialwrath: {
      len: 4.3, must: 3.0, honey: 1.6, lick: 2.5,
      act(T, t, at) { if (at(.4)) { T.jolt.v = 260; T.hop.v = -200; } if (t > .8 && t < 1.6 && at(.8 + Math.floor((t - .8) / .2) * .2)) { T.jolt.v = 130; T.bit("puff", [T.at2(196, -160)[0], Math.max(50, T.at2(196, -160)[1])], [40, -90], .4, "#fff", 1); } if (at(this.lick) || at(this.lick + .4)) { T.lean.v += 2.4; T.dip.v -= 160; T.ear.v += 9; } },
      pose(T, t, S) { const o = t > this.honey && t < this.lick - .1; S.high = t > .06 && t < .4 || o; S.gone = o; S.big = t < .4 ? 1 : 0; S.shy = t > .8 && t < 1.5; S.joy = t > this.lick; S.glance = t > .4 && t < this.lick ? -1 : 0; S.blink = 0; return { high: S.high, top: o ? [150, -40] : null, R: S.high ? null : t < this.honey && t > .4 || t > this.lick - .1 && t < 3.9 ? T.at2(118, 2) : REST }; },
      over(T, x, h, S, t, R, at) {
        if (t < .36 || t > 4.1) return; const k = soft(span(t, .36, .6)) * (1 - soft(span(t, 3.86, 4.1))), mad = 1 - soft(span(t, this.honey + .1, 2.0)), l = [this.lick, this.lick + .4].reduce((a, v) => Math.max(a, pops(t, v - .06, v + .3, .1)), 0), p = at(mix(192, 160, l), mix(140, -86, k)); p[0] = Math.min(p[0], 508) + 3 * mad * Math.sin(t * 70) * (t > .7 ? 1 : 0); const c = t > .7 ? `rgb(${Math.round(mix(138, 214, mad))},${Math.round(mix(98, 58, mad))},${Math.round(mix(66, 40, mad))})` : "#8a6242", eat = t > 2.0 && t < this.lick - .1;
        above(x, () => { pin(x, p, 1.05, -.1 - .22 * l, () => { ink(x, P("M-62 40C-70 130 -66 190 -60 260H56C60 180 60 110 56 40Z"), c, 7); for (const m of [-1, 1]) { ink(x, oval(m * 48, -52, 22), c, 6.5); fill(x, oval(m * 48, -50, 10), "#5a3a28"); } ink(x, P("M-72 14C-80 -42 -44 -70 0 -70C44 -70 80 -42 72 14C66 60 -66 60 -72 14Z"), c, 7); ink(x, P("M-44 22C-46 -8 -24 -16 -6 -16C16 -16 34 -6 32 22C30 48 -42 48 -44 22Z"), "#d9b88a", 5.5); ink(x, P("M-22 -14C-22 -26 12 -26 12 -14C12 -4 -22 -4 -22 -14Z"), INK, 3); const open = mad > .5 && t > .7; if (open) { ink(x, P("M-32 12C-14 4 6 4 22 12C24 38 -32 38 -32 12Z"), "#5a1a24", 5); for (const a of [-22, 12]) ink(x, P(`M${a - 6} 10L${a} 24L${a + 6} 10Z`), "#fff", 3); } else line(x, P("M-24 12Q-5 28 14 12"), 5.5); for (const m of [-34, 26]) { if (mad < .4 && t > .7) line(x, P(`M${m - 10} -26Q${m} -40 ${m + 10} -26`), 6); else { fill(x, oval(m, -28, 8, 9), t > .7 ? "#fff" : INK); if (t > .7) fill(x, oval(m - 2, -27, 3.5), INK); } } if (mad > .5 && t > .7) line(x, P("M-50 -48L-22 -38M44 -46L16 -38"), 8); if (eat || l > 0) fill(x, oval(-34, 28, 7, 5), "#ffb03a"); }); });
        if (l > 0) { const a = [p[0] - 34, p[1] + 26], b = at(26, -70 - 34 * l), d = P(`M${a[0]} ${a[1]}Q${(a[0] + b[0]) / 2} ${a[1] + 26} ${b[0]} ${b[1]}`); line(x, d, 37); line(x, d, 25, "#ff8a9a"); line(x, d, 4, "#d05a72"); }
        if (t > this.lick + .1 && t < 4.0) { const s = at(34, -112); line(x, P(`M${s[0] - 14} ${s[1] + 24}q6 -26 -2 -38M${s[0] + 6} ${s[1] + 20}q8 -20 2 -34`), 6, "#ffd9a0"); }
        if (t > this.honey && t < this.lick - .1) { const e = pops(t, 2.0, 2.4, .12), q = [mix(R.p[0], R.p[0] + 24, e), R.p[1] - 26 - 8 * e]; pin(x, q, 1.05, .7 * e, () => { ink(x, P("M-30 -14C-40 6 -34 32 -20 34H20C34 32 40 6 30 -14Z"), "#c9803a", 6); ink(x, P("M-32 -24H32V-10H-32Z"), "#e0a45a", 5.5); ink(x, P("M-26 -12C-28 4 -16 8 -14 -2C-10 14 4 14 4 0C8 8 18 6 18 -10Z"), "#ffb82a", 4.5); fill(x, P("M0 26C-14 14 -8 4 0 10C8 4 14 14 0 26Z"), "#fff"); }); fist(x, h, R.p); }
      },
    },
    // Massive Shove: every action has an equal and opposite one
    massiveshove: {
      len: 4.0, must: 2.8, reach: .5, push: 1.2, gone: 1.56, peek: 2.2, home: 3.0,
      act(T, t, at) { if (at(.74)) { T.jolt.v = 200; T.bit("ting", [30, 260], [0, 0], .22, "#fff", 1.1); } if (t > .8 && t < this.push && at(.8 + Math.floor((t - .8) / .12) * .12)) T.jolt.v = 50; if (at(this.push)) for (let i = 0; i < 4; i++) T.bit("puff", on(BASE + 40 * i, 0), [-160, -40], .4, "#fff", 1.2); if (at(this.home)) { T.jolt.v = 120; T.dip.v += 200; } },
      pose(T, t, S) { S.high = t > .06 && t < .34; S.big = t < .34 ? 1 : 0; S.cross = t > this.reach && t < this.push; S.glance = t > this.home ? 1 : 0; S.blink = 0; return { high: S.high, R: S.high ? null : REST }; },
      draw(T, x, h, S, t) {
        if (t < this.reach || t > this.home) return false; const b = on(BASE, 0), e = [28, 268]; let p = [b[0], b[1] + 30], r = 0, arm = null;
        if (t < this.gone) { const k = soft(span(t, this.reach, .74)), f = span(t, this.push, this.gone); p[0] += 640 * f * f + 3 * Math.sin(t * 90) * (t > .76 ? 1 : 0); r = .12 * f; arm = f < .5 ? [mix(on(300, 60)[0], e[0], k), mix(on(300, 60)[1], e[1], k)] : null; } else if (t < this.peek) p = null; else { const k = span(t, this.peek, this.home); p = [k < .5 ? mix(800, 600, soft(k * 4)) : mix(600, b[0], soft((k - .5) * 2)), b[1] + 30 - (k > .5 ? 26 * Math.abs(Math.sin(k * 19)) : 0)]; r = k < .5 ? -.2 * soft(k * 4) : -.2 * (1 - soft((k - .5) * 2)); }
        if (p) above(x, () => T.free(x, h, { ...S, high: false, highL: false, cross: t < this.push, big: t > this.push && t < this.gone ? 1 : 0, shy: t > this.push }, p, r, .98, .98, [[[-104, -30], [-170, -10], 8], ...(arm ? [] : [[[104, -30], [170, -80], -10]])])); if (!arm) sides(x, 70); T.desk(x, h); T.mousePic(x, on(PAD[0] + 90, PAD[1] + 70), h);
        if (arm) { const s = [p[0] + 92, p[1] - 44], l = limb(s, arm, -14, 60, 54); ink(x, l.all, "#8a2f64"); for (const q of [.2, .4, .6, .8]) ink(x, oval(...l.pos(q, q % .4 > .1 ? .3 : -.3), 8), "#a4e03a", 4); ink(x, P(`M${arm[0] - 16} ${arm[1] - 38}C${arm[0] + 34} ${arm[1] - 44} ${arm[0] + 40} ${arm[1] + 40} ${arm[0] - 16} ${arm[1] + 38}C${arm[0] - 24} ${arm[1] + 14} ${arm[0] - 24} ${arm[1] - 14} ${arm[0] - 16} ${arm[1] - 38}Z`), "#8a2f64", 6.5); line(x, P(`M${arm[0] - 16} ${arm[1] - 13}h20M${arm[0] - 16} ${arm[1] + 11}h20`), 5); if (t > .76) for (const y of [-54, 54]) { const o = 4 * Math.sin(t * 60); line(x, P(`M${arm[0] + 6} ${arm[1] + y}l${16 + o} ${y * .22}`), 11); line(x, P(`M${arm[0] + 6} ${arm[1] + y}l${16 + o} ${y * .22}`), 5, h.lit); } }
        if (t > this.peek && t < this.peek + .44) { const k = pops(t, this.peek, this.peek + .44, .08), q = on(516, 4); ink(x, oval(q[0], q[1], 27 * k, 22 * k), "#8a2f64", 6); } return true;
      },
    },
    // Pulse Bomb: away in time, and back in time for it
    pulsebomb: {
      len: 3.9, must: 2.8, stick: .56, off: 1.1, back: 1.86, boom: 2.06,
      c: () => on(150, 104),
      act(T, t, at) { if (at(this.stick)) T.jolt.v = 70; if (at(this.off)) for (let i = 0; i < 4; i++) T.bit("puff", T.at2(-80 + 50 * i, -50), [60, -30], .3, "#bfe8ff", 1.1); if (at(this.back)) T.bit("ting", T.at2(0, -100), [0, 0], .18, "#dff6ff", 1.3); if (at(this.boom)) { T.jolt.v = 560; T.hop.v = -900; T.dip.v += 400; const c = this.c(); for (let i = 0; i < 12; i++) T.bit("puff", c, [(90 + 47 * (i * 5 % 4)) * Math.cos(i * 2.4), (70 + 41 * (i * 3 % 4)) * Math.sin(i * 2.4) - 60], .5 + .09 * (i % 4), i % 3 ? "#fff" : "#8fdcff", 1.5 + .4 * (i % 3)); } if (at(3.0)) T.bit("puff", T.at2(-50, -24), [-110, -10], .5, "#6b6874", 1.2); },
      pose(T, t, S) { S.high = t > .06 && t < .4; S.big = t < .3 || t > this.boom && t < 2.2 ? 1 : 0; S.joy = t > .6 && t < this.boom; S.shy = t > 2.2 && t < 3.5; S.blink = 0; return { high: S.high, top: t > .3 ? [140, -60] : null, R: S.high ? null : REST, L: t > .4 && t < 2.3 ? T.at2(-124, 6) : null, mouse: (m) => t > .44 && t < 2.34 ? hide(m) : m }; },
      bomb(x, t) { const n = Math.sin(6 / Math.max(.12, this.boom - t + .1) * 9) > 0; ink(x, P("M-26 -12C-26 -30 26 -30 26 -12V14C26 28 -26 28 -26 14Z"), "#eef2f6", 6); ink(x, P("M-32 -6H-24V10H-32ZM24 -6H32V10H24Z"), "#e08a1e", 4); glow(x, "#4ac8ff", () => ink(x, oval(0, 0, 12), n ? "#dff9ff" : "#2a86c0", 4.5)); },
      draw(T, x, h, S, t) { if (t < this.off || t > this.back) return false; T.desk(x, h); const f = span(t, this.off, this.off + .16), g = span(t, this.back - .3, this.back); above(x, () => { for (const [k, o] of [[f, f < 1 ? 1 : 0], [1 - g, g > 0 ? 1 : 0]]) if (o) for (let i = 0; i < 3; i++) { const y = 150 + i * 36, a = path([[mix(330, 640, k), y], [mix(330, 640, k) + 150, y]]); line(x, a, 22); line(x, a, 12, "#7ae0ff"); } if (g > .1) { x.save(); x.globalAlpha = .55 * g; T.free(x, h, { ...S, high: false, joy: true }, [mix(700, on(BASE, 0)[0], g), on(BASE, 0)[1] + 30], 0, .98, .98, []); x.restore(); } }); pin(x, this.c(), 1.05, 0, () => this.bomb(x, t)); return true; },
      over(T, x, h, S, t, R) { const c = this.c(); if (t > .1 && t < this.stick) { const k = span(t, .4, this.stick); pin(x, k > 0 ? arc2([R.p[0], R.p[1]], c, k, 60) : [R.p[0], R.p[1] - 22], 1.05, k * 6.28, () => this.bomb(x, t)); } else if (t >= this.stick && t < this.boom) pin(x, c, 1.05, 0, () => this.bomb(x, t)); if (t > this.boom && t < this.boom + .16) { const k = (t - this.boom) / .16; pin(x, c, .7 + k * .7, k, () => { ink(x, star(150, 10, .62), "#dff6ff", 9); fill(x, star(96, 10, .6), "#7ae0ff"); }); } if (t > 2.2 && t < 3.6) sooty(x, T.mine, Math.min(1, (3.6 - t) * 8)); },
    },
    // Cloak of Shadows: nobody can see her. Nearly nothing of her
    cloakofshadows: {
      len: 4.2, must: 3.0, off: .5, see: 1.9, hide2: 2.5, on2: 3.3,
      act(T, t, at) { if (at(this.off) || at(this.on2)) for (let i = 0; i < 9; i++) T.bit("puff", T.at2(-110 + i * 28, -40 - 40 * (i % 3)), [50 * Math.sin(i * 2), -50], .45, i % 2 ? "#7a3a9a" : "#4a2a6a", 1.9); if (at(this.hide2)) T.bit("puff", T.at2(128, -50), [20, -40], .35, "#7a3a9a", 1.8); if (at(this.on2)) T.dip.v -= 200; },
      pose(T, t, S) { S.high = t > .06 && t < this.off; S.big = t < .3 ? 1 : 0; S.joy = t > this.on2; S.blink = 0; return { high: S.high, R: S.high ? null : REST }; },
      draw(T, x, h, S, t, mine) {
        if (t < this.off || t > this.on2) return false; T.desk(x, h); T.mousePic(x, on(PAD[0] + 90, PAD[1] + 70), h); const w = t < this.see ? Math.sin((t - this.off) * 4.4) : 0, look = t > this.see && t < this.hide2 ? 1 : 0, s = { ...S, high: false, blink: t > 1.3 && t < 1.36 || t > 2.1 && t < 2.16 ? 1 : 0, glance: look ? -1.6 : w, shy: look && t > 2.2, joy: t > 2.6, big: 0 };
        x.save(); mine(); x.save(); x.translate(-44 * w + (look ? 20 : 0), look ? 6 : -6 * Math.abs(w)); ink(x, oval(-40, -26, 27, 14), "#f6cfae", 5); for (const px of [-84, 6]) { ink(x, oval(px, -71, 27, 25), "#f6cfae", 5); lid(x, px, -71, s, "#3ac86a", "#d9a684"); } say(x, s, -40, -28, 18, "M-60 -34Q-38 -16 -18 -38"); x.restore(); if (t < this.hide2) { x.translate(0, 3 * Math.sin(t * 4)); h.top(x, { ...S, high: false }); } x.restore(); return true;
      },
      over(T, x, h, S, t, R) { if (t > .1 && t < this.off) { const k = span(t, .12, this.off); above(x, () => { x.save(); T.mine(); x.beginPath(); x.rect(-300, -260 + 0, 600, 300 * k); x.clip(); ink(x, P("M-190 60C-190 -60 -140 -170 -20 -216C110 -200 190 -90 196 60Z"), "#4a2a6a", 8); line(x, P("M-120 40C-120 -40 -90 -120 -40 -170M-20 50C-30 -30 -20 -110 10 -176M90 50C90 -30 70 -100 40 -160"), 7, "#2e1a48"); x.restore(); }); } },
    },
    // Devouring Maw: it keeps the keyboard. She knows it, so she keeps spares
    devouringmaw: {
      len: 4.3, must: 3.0, open: .5, shut: 1.1, down: 2.3, put: 3.14, c: () => on(396, 90),
      act(T, t, at) { if (at(this.open)) { T.jolt.v = 260; T.hop.v = -200; } if (at(this.shut)) { T.jolt.v = 380; T.dip.v += 200; } if (t > 1.3 && t < 2.3 && at(1.3 + Math.floor((t - 1.3) / .28) * .28)) T.jolt.v = 110; if (at(this.down + .1)) for (const q of [-1, 1]) T.bit("puff", [this.c()[0] + q * 60, this.c()[1]], [q * 60, -40], .34, "#e6c8d8", 1.1); if (at(this.put)) { T.jolt.v = 340; T.hop.v = -260; for (let i = 0; i < 6; i++) T.bit("puff", on(280 + 46 * i, 160), [0, -40], .28, "#fff", .8); } },
      key(n, t) { if (t < this.open + .1) return t > this.open - .1 ? { up: 8 * Math.sin(t * 70 + n.charCodeAt(0)) } : null; return t < this.put - .3 ? { gone: true } : t < this.put ? { up: 330 * (1 - span(t, this.put - .3, this.put) ** 1.6) } : null; },
      pose(T, t, S) { S.high = t > .06 && t < .44; S.big = t < .44 ? 1 : 0; const g = t > this.put - .42 && t < this.put - .1; S.high = S.high || g; S.joy = t > .6 && t < 1.7 || t > this.put; S.glance = t < 2.3 ? -1 : 0; S.blink = t > 2.56 && t < 2.68 ? 1 : 0; S.big = t < .44 ? 1 : 0; return { high: S.high, top: g ? [176, -110] : null, R: S.high ? null : t < 4.0 ? T.at2(122, -6) : REST }; },
      over(T, x, h, S, t) {
        if (t > this.put - .3 && t < 4.16) { const k = span(t, this.put - .3, this.put), p = on(258, 96), z = clamp((4.16 - t) * 12, 0, 1); pin(x, [p[0], p[1] - 330 * (1 - k ** 1.6)], z, .8 + .5 * Math.exp(-Math.max(0, t - this.put) * 4) * Math.sin(t * 14), () => { line(x, P("M0 0Q6 10 0 22"), 4.5); ink(x, P("M0 18L22 32V72H-22V32Z"), "#ffe27a", 5.5); fill(x, oval(0, 32, 4.5), INK); line(x, P("M-11 46H11M-11 58H5"), 4.5); }); } // (the price is still on it)
        if (t < this.open || t > this.down + .2) return; const c = this.c(), o = t < this.shut ? soft(span(t, this.open, this.open + .16)) * (1 - soft(span(t, this.shut - .1, this.shut))) : 0, chew = t > this.shut && t < this.down ? Math.abs(Math.sin((t - 1.3) * 11.2)) : 0, z = Math.min(1, span(t, this.open, this.open + .1)) * (1 - soft(span(t, this.down, this.down + .2)));
        pin(x, c, z, .17, () => { ink(x, oval(0, 0, 134, 64 + 9 * chew), "#6b3450", 8); line(x, P(`M-118 -20C-80 ${-52 - 9 * chew} 80 ${-52 - 9 * chew} 118 -20`), 6, "#9a5a78"); const m = 6 + 40 * o; ink(x, oval(0, 0, 112, m), "#3a1020", 6); if (o > .3) { x.save(); x.clip(oval(0, 0, 112, m)); ink(x, oval(0, m * .75, 52, 24), "#c94a6a", 5); x.restore(); } for (let i = 0; i < 9; i++) { const a = -92 + i * 23, y = m * Math.sqrt(Math.max(0, 1 - (a / 112) ** 2)); for (const s of [-1, 1]) ink(x, P(`M${a - 9} ${s * y}L${a + (s > 0 ? 5 : 0)} ${s * (y - 8 - 15 * o)}L${a + 9} ${s * y}Z`), "#f3ead0", 3.5); } });
      },
    },
    // Void Prison: time stands still, and he uses it to tidy up
    voidprison: {
      len: 4.2, must: 3.0, tip: .5, stop: .86, fix: [1.4, 2.3], go: 2.7,
      drops: [[-30, -20, 9], [-52, -6, 7], [-46, -34, 6], [-66, -28, 8], [-20, -44, 6]],
      act(T, t, at) { if (at(this.stop)) { T.jolt.v = 90; T.bit("ting", [100, 130], [0, 0], .25, "#d9b4ff", 1.5); } this.drops.forEach((_, i) => { if (at(this.fix[0] + .22 + i * .14)) T.bit("ting", this.d(i), [0, 0], .14, "#fff", .5); }); if (at(this.go)) { T.jolt.v = 60; T.dip.v -= 80; } if (at(this.go + .12)) T.jolt.v = 120; },
      c: () => [104, 176], d(i) { const c = this.c(), q = this.drops[i]; return [c[0] + q[0], c[1] + q[1] + 20]; },
      cup(x, full) { line(x, P("M20 -14C44 -18 44 18 18 14"), 14); line(x, P("M20 -14C44 -18 44 18 18 14"), 5.5, "#fff"); ink(x, P("M-24 -28H24L20 26C18 32 -18 32 -20 26Z"), "#fff", 6); ink(x, oval(0, -28, 24, 8), full ? "#7a4a2a" : "#d9dee6", 5); fill(x, P("M0 14C-14 2 -8 -8 0 -2C8 -8 14 2 0 14Z"), "#8a4ad0"); },
      pose(T, t, S) { const w = t > this.stop + .24 && t < this.go - .1; S.high = t > .06 && t < .3 || t > this.go - .14 && t < this.go + .1; S.highL = w; S.big = t < .3 ? 1 : 0; S.shy = t > this.tip && t < this.stop; S.glance = 1; S.joy = t > this.go + .16 && t < 3.9; S.blink = 0; const n = clamp((t - this.fix[0]) / .14, 0, 4.99), a = this.d(Math.floor(n)); return { high: S.high || w, highL: w, topL: t < this.fix[0] + .7 ? [-196 + 12 * Math.sin(t * 16), -64 + 10 * Math.cos(t * 16)] : [-176, -52], top: [176, -100], R: S.high || w ? null : REST, L: t > .3 && t < 4.0 && !w ? T.at2(-124, 6) : null, mouse: (m) => t > .3 && t < 4.04 && !w ? hide(m) : t > .3 && t < 4.04 ? hide(m) : m }; },
      over(T, x, h, S, t, R, at) {
        const z = soft(pops(t, .3, 4.04, .1)), c = this.c(), rest = on(96, 100), s = t > this.stop && t < this.go, b = soft(span(t, this.stop, this.stop + .14)) * (1 - soft(span(t, this.go, this.go + .1)));
        if (b > 0) { x.save(); x.globalAlpha = .3 * b; fill(x, oval(98, 178, 96 * b), "#8a4ad0"); x.restore(); line(x, oval(98, 178, 96 * b), 12); line(x, oval(98, 178, 96 * b), 5.5, "#d9b4ff"); for (let i = 0; i < 6; i++) { const a = i * 1.05 + .2; line(x, P(`M${98 + 84 * b * Math.cos(a)} ${178 + 84 * b * Math.sin(a)}l${-12 * Math.cos(a)} ${-12 * Math.sin(a)}`), 5, "#d9b4ff"); } }
        const k = span(t, this.tip, this.stop), up = soft(span(t, this.fix[0] - .1, this.fix[0] + .16)), f = span(t, this.go, this.go + .12), p = t < this.stop ? [mix(rest[0], c[0], k), mix(rest[1] - 26, c[1], k)] : t < this.go ? c : [mix(c[0], rest[0], f * f), mix(c[1], rest[1] - 26, f * f)], a = t < this.stop ? -1.5 * k : -1.5 * (1 - up);
        const n = this.drops.map((_, i) => soft(span(t, this.fix[0] + .16 + i * .14, this.fix[0] + .3 + i * .14))); pin(x, p, z * 1.05, a, () => this.cup(x, t < this.tip + .1 || n[2] > .9)); const q = span(t, this.fix[0] + .16, this.fix[1]), g = soft(span(t, this.tip + .12, this.stop)); if (g > 0 && q < 1) pin(x, [mix(c[0] - 26, c[0], up), mix(c[1], c[1] - 30, up)], g * (1 - soft(q)), .2 * up, () => { ink(x, P("M4 -16C-14 -28 -26 -16 -38 -30C-46 -42 -60 -36 -54 -24C-50 -14 -42 -10 -54 -4C-66 0 -76 -4 -76 6C-74 16 -56 10 -46 16C-38 22 -42 34 -32 36C-22 36 -26 22 -14 18L4 16Z"), "#7a4a2a", 5.5); fill(x, P("M-4 -8C-16 -14 -26 -8 -36 -16C-32 -6 -18 0 -4 -2Z"), "#a8703f"); ink(x, oval(-74, -30, 7), "#7a4a2a", 4.5); ink(x, oval(-58, 34, 6), "#7a4a2a", 4.5); });
        if (s && b > .9) { const e = [150, 104]; ink(x, oval(e[0], e[1], 17), "#fff", 5); line(x, P(`M${e[0]} ${e[1] - 9}V${e[1]}H${e[0] + 7}`), 4.5); } if (t > this.go + .12 && t < 4.0) for (const o of [-10, 8]) { const y = p[1] - 46, w = Math.sin(t * 5 + o) * 5; line(x, P(`M${p[0] + o} ${y}q${w - 6} -10 0 -18t${w} -16`), 5, "rgba(255,255,255,.75)"); }
      },
    },
    // Angelic Armaments: four of the blades are magnificent
    angelicarmaments: {
      len: 4.0, must: 2.8, shot: [1.0, 1.18, 1.36, 1.54, 2.2], pos: [[-178, -120], [-120, -196], [-20, -226], [84, -204], [156, -140]],
      act(T, t, at) { this.pos.forEach((p, i) => { if (at(.26 + i * .1)) T.bit("ting", T.at2(...p), [0, 0], .2, "#fff", .7); }); this.shot.slice(0, 4).forEach((v) => { if (at(v)) T.dip.v += 70; if (at(v + .14)) T.jolt.v = 150; }); if (at(2.56)) { T.jolt.v = 30; T.bit("puff", on(60, 110), [-30, -50], .5, "#d9d6de", .8); } },
      pose(T, t, S) { S.high = t > .06 && t < 1.7 || t > 2.0 && t < 2.4; S.big = t > .9 && t < 1.7 || t > 2.1 && t < 2.3 ? 1 : 0; S.joy = t > 1.74 && t < 2.0; S.glance = t > 1.0 ? 1 : 0; S.shy = t > 2.4 && t < 3.0; S.blink = 0; if (t > 3.0) S.bored = .9; return { high: S.high, top: this.shot.some((v) => t > v - .04 && t < v + .08) ? [150, -70] : [184, -112], R: S.high ? null : REST }; },
      blade(x, z, t) { x.save(); x.scale(z, z); glow(x, "#ff9a2a", () => ink(x, P("M-11 34L-15 -34L0 -64L15 -34L11 34Z"), "#ffe9b0", 6 / Math.sqrt(z))); line(x, P("M0 24V-40"), 6, "#ffb03a"); ink(x, P("M-32 26C-20 34 20 34 32 26L26 42H-26Z"), "#e0ad45", 6 / Math.sqrt(z)); line(x, P("M0 42V64"), 15); line(x, P("M0 42V64"), 6, "#8a5a34"); x.restore(); },
      over(T, x, h, S, t, R, at) {
        this.pos.forEach((p, i) => { const v = this.shot[i], b = .26 + i * .1, z = 1.05 * soft(span(t, b, b + .12)) * (i === 4 ? .62 : 1), a = at(...p); a[1] = Math.max(a[1], 82); if (z <= 0) return; const e = [[34, 150], [60, 196], [22, 236], [70, 120]][i], up = 1.57 * 1.7;
          if (t < v) return pin(x, [a[0], a[1] + 4 * Math.sin(t * 6 + i)], z, i === 4 && t > 1.7 ? .2 * Math.sin(t * 60) : .3 * (i - 2) * .5, () => this.blade(x, 1, t)); // they wait, and burn
          if (i < 4) { const k = span(t, v, v + .13), q = [mix(a[0], -90, k), mix(a[1], e[1], k)], g = Math.atan2(e[1] - a[1], -90 - a[0]) + Math.PI / 2; if (k < 1) { line(x, path([a, q]), 13); line(x, path([a, q]), 6, "#ffc84a"); pin(x, q, z, g, () => this.blade(x, 1, t)); } return; }
          const k = (t - v) / .36, d = on(52, 128), q = k < 1 ? arc2(a, d, k, -10) : d; if (t < 3.8) pin(x, q, z * clamp((3.8 - t) * 10, 0, 1), k < 1 ? -1.2 * k : -1.75, () => this.blade(x, 1, t)); });
        if (t > 1.1 && t < 1.8) for (let i = 0; i < 3; i++) { const y = 130 + i * 40, k = span(t, 1.12 + i * .16, 1.4 + i * .16); if (k > 0 && k < 1) pin(x, [16, y], 1 - k, 0, () => ink(x, star(44, 6, .5), "#ffe27a", 6)); }
      },
    },
    // Summon Water Elemental: give me five
    summonwaterelemental: {
      len: 4.0, must: 2.8, five: 1.9,
      act(T, t, at) { if (at(.24)) for (let i = 0; i < 5; i++) T.bit("drop", T.at2(-240 + 13 * i, 0), [50 * (i - 2), -120 - 40 * (i * 2 % 5)], .36, "#7ad4ff", .7 + .15 * (i % 3)); if (at(this.five)) { T.jolt.v = 300; T.dip.v += 260; for (let i = 0; i < 22; i++) T.bit("drop", [T.at2(-150, -120)[0], T.at2(-150, -120)[1]], [(140 + 73 * (i * 5 % 4)) * Math.cos(i * 2.4), -(120 + 61 * (i * 3 % 5)) * Math.abs(Math.sin(i * 1.7)) + 40], .5 + .07 * (i % 4), i % 3 ? "#7ad4ff" : "#4aa8f0", .8 + .3 * (i % 3)); } for (const [i, v] of [2.3, 2.55, 2.8, 3.05, 3.3].entries()) if (at(v)) T.bit("drop", T.at2(-120 + i * 46, -60), [0, 130], .4, "#7ad4ff", .9); if (at(3.4)) T.ear.v += 14; },
      pose(T, t, S) { const u = t > 1.5 && t < 2.06; S.high = t > .06 && t < .5; S.highL = u; S.big = t < .4 ? 1 : 0; S.joy = t > .7 && t < this.five; S.shy = t >= this.five && t < 2.3; S.shut = S.blink = t > 2.3 && t < 3.3 ? 1 : 0; return { high: S.high, highL: u, topL: [-176, t < this.five ? -96 - 30 * soft(span(t, 1.5, 1.7)) : -96], R: S.high ? null : REST, mouse: (m) => m }; },
      over(T, x, h, S, t, R, at) {
        const z = soft(span(t, .26, .5)), p = at(-222, -10); if (t > .26 && t < this.five) above(x, () => pin(x, [Math.max(64, p[0]), p[1]], z * 1.1, .05 * Math.sin(t * 5), () => { const w = 5 * Math.sin(t * 8), hi = t > 1.5; ink(x, P(`M-44 60C${-54 + w} 20 -44 -10 -40 -34C-38 -70 -16 -84 ${4 + w} -104C6 -84 36 -74 38 -34C44 -8 ${52 - w} 24 44 60Z`), "#4aa8f0", 6.5); fill(x, P(`M-26 50C${-34 + w} 14 -28 -20 -22 -38C-14 -58 0 -64 8 -76C4 -30 -14 10 -8 50Z`), "#9adcff"); for (const m of [-14, 14]) if (hi) line(x, P(`M${m - 8} -32Q${m} -44 ${m + 8} -32`), 5.5); else { fill(x, oval(m, -34, 6, 8), INK); fill(x, oval(m - 2, -37, 2), "#fff"); } line(x, P("M-9 -16Q0 -6 9 -16"), 5); const q = hi ? [52, -92 - 10 * Math.sin(t * 9)] : [54, -10 + 8 * Math.sin(t * 5)]; line(x, P(`M36 -6Q56 -10 ${q[0]} ${q[1]}`), 31); line(x, P(`M36 -6Q56 -10 ${q[0]} ${q[1]}`), 19, "#4aa8f0"); ink(x, oval(q[0], q[1], 17), "#7ac8ff", 5); }));
        if (t >= this.five && t < this.five + .14) pin(x, at(-160, -120), 1, 0, () => ink(x, star(70 * (1 + 3 * (t - this.five)), 8, .55), "#fff", 7));
        if (t >= this.five + .06 && t < 3.44) { const a = at(-41, -40); x.save(); x.beginPath(); x.rect(0, 0, W, H); x.clip(); for (const [i, [a2, b, l]] of [[-116, -92, 30], [-70, -110, 22], [-20, -112, 26], [30, -100, 34], [60, -70, 28]].entries()) { const q = at(a2, b), d = l * (.7 + .3 * Math.sin(t * 5 + i * 2)); ink(x, P(`M${q[0] - 9} ${q[1]}C${q[0] - 10} ${q[1] + d * .6} ${q[0] - 8} ${q[1] + d} ${q[0]} ${q[1] + d}C${q[0] + 8} ${q[1] + d} ${q[0] + 10} ${q[1] + d * .6} ${q[0] + 9} ${q[1]}Z`), "#7ad4ff", 4.5); } x.restore(); const c = on(96, 152), q = Math.min(1, (3.44 - t) * 4); if (q > .1) ink(x, P(`M${c[0] - 70 * q} ${c[1] - 8}C${c[0] - 50 * q} ${c[1] - 24} ${c[0] - 10} ${c[1] - 10} ${c[0] + 20 * q} ${c[1] - 14}C${c[0] + 70 * q} ${c[1] - 18} ${c[0] + 84 * q} ${c[1] + 8} ${c[0] + 44 * q} ${c[1] + 12}C${c[0] + 10} ${c[1] + 24} ${c[0] - 74 * q} ${c[1] + 14} ${c[0] - 70 * q} ${c[1] - 8}Z`), "#7ad4ff", 5); }
      },
    },
    // Phoenix: it burns down, and starts again from very small
    phoenix: {
      len: 4.3, must: 3.0, burn: 1.7, hatch: 2.7,
      act(T, t, at) { if (at(.22)) T.dip.v -= 200; if (at(this.burn)) { T.jolt.v = 120; for (let i = 0; i < 6; i++) T.bit("puff", on(386 + 20 * (i - 2.5), 70), [36 * (i - 2.5), -90], .5, "#6b6874", 1.6); } if (t > 2.2 && t < this.hatch && at(2.2 + Math.floor((t - 2.2) / .16) * .16)) T.jolt.v = 30; if (at(this.hatch)) { T.bit("ting", on(386, 50), [0, 0], .22, "#fff", 1); for (const m of [-1, 1]) T.bit("shard", on(386, 56), [m * 130, -190], .5, "#fff3dc", .9); } if (at(3.3)) T.dip.v += 80; },
      pose(T, t, S) { S.high = t > .06 && t < .5; S.big = t < .5 ? 1 : 0; S.joy = t > .6 && t < 1.5 || t > 3.3; S.shy = t > this.burn && t < 2.2; S.glance = t > 1.5 && t < 3.2 ? -1 : 0; S.blink = 0; return { high: S.high, R: S.high ? null : t > 1.3 && t < 3.3 ? T.at2(116, -8) : REST }; },
      bird(x, t) { const f = Math.sin(t * 16); for (const m of [-1, 1]) { x.save(); x.scale(m, 1); x.rotate(-.5 * f); ink(x, P("M10 -6C40 -46 86 -52 120 -30C104 -24 100 -16 104 -4C88 -6 80 0 80 12C62 6 50 10 44 22C30 18 16 14 10 14Z"), "#ff7a1a", 6); fill(x, P("M22 -4C46 -30 76 -36 98 -26C80 -18 70 -8 66 0C48 -4 36 4 30 10Z"), "#ffd24a"); x.restore(); } for (const q of [-.5, 0, .5]) turn(x, 0, 22, q + .1 * f, () => ink(x, P("M-9 0C-16 30 -8 56 0 74C8 56 16 30 9 0Z"), q ? "#ff7a1a" : "#ffd24a", 5)); ink(x, P("M-24 20C-30 -16 -20 -44 0 -44C20 -44 30 -16 24 20C12 34 -12 34 -24 20Z"), "#ff9a2a", 6); for (const q of [-.4, 0, .4]) turn(x, 0, -44, q, () => ink(x, P("M-6 4C-8 -10 -2 -20 0 -26C2 -20 8 -10 6 4Z"), "#ffd24a", 4)); for (const m of [-9, 9]) fill(x, oval(m, -24, 4.5, 6), INK); ink(x, P("M-7 -16H7L0 -4Z"), "#ffe27a", 4); },
      over(T, x, h, S, t, R, at) {
        const n = on(386, 78); if (t > .2 && t < this.burn) { const k = span(t, .2, 1.4), a = -.4 + k * 5.2, c = at(-10, -90), q = soft(span(t, 1.2, 1.5)), p = [mix(c[0] + 220 * Math.cos(a), n[0], q), mix(Math.max(66, c[1] - 60 + 96 * Math.sin(a)), n[1] - 40, q)]; pin(x, p, .5 + .5 * Math.min(1, k * 5), .2 * Math.cos(a), () => { this.bird(x, t); if (t > 1.5) glow(x, "#ff5a1a", () => ink(x, P(`M-40 34C-56 -10 -30 -30 -34 ${-66 + 8 * Math.sin(t * 40)}C-10 -50 0 -70 4 ${-92 + 8 * Math.sin(t * 33)}C20 -66 40 -40 36 -20C54 -4 48 24 40 34Z`), "#ff7a1a", 6)); if (t > 1.5) fill(x, P(`M-22 28C-32 0 -14 -12 -14 ${-34 + 6 * Math.sin(t * 37)}C6 -22 6 -40 12 ${-50 + 6 * Math.sin(t * 29)}C22 -26 30 4 22 28Z`), "#ffd24a"); }); }
        if (t >= this.burn && t < 4.16) { const z = clamp((4.16 - t) * 10, 0, 1); pin(x, [n[0], n[1] + 6], z, 0, () => { ink(x, P("M-58 14C-50 -8 -24 -20 0 -20C26 -20 52 -8 58 14C30 26 -30 26 -58 14Z"), "#8a8590", 6); line(x, P("M-30 6H-14M8 -4H24M10 12H30"), 5, "#5a5662"); if (t > 1.95 && t < this.hatch) turn(x, 0, -8, t > 2.2 ? .16 * Math.sin(t * 34) : 0, () => { ink(x, P("M-25 0C-25 -30 -12 -50 0 -50C12 -50 25 -30 25 0C25 18 -25 18 -25 0Z"), "#ffe9c4", 6); for (const [a, b] of [[-9, -20], [10, -8], [6, -32]]) fill(x, oval(a, b, 4.5), "#ff9a3a"); if (t > 2.45) line(x, P("M-24 -14L-12 -22L-4 -12L6 -22L14 -12L24 -18"), 4.5); }); }); }
        if (t >= this.hatch && t < 4.2) { const j = span(t, 3.0, 3.3), hd = at(-6, -196), a = [n[0], n[1] - 18], p = j < 1 ? arc2(a, hd, j, 90) : [hd[0], hd[1] - 3 * Math.abs(Math.sin(t * 9))]; pin(x, p, clamp((4.2 - t) * 12, 0, 1) * 1.1, j > 0 && j < 1 ? .4 * Math.sin(t * 40) : 0, () => { for (const m of [-1, 1]) ink(x, P(`M${m * 18} -4C${m * 34} ${-14 - (j > 0 && j < 1 ? 14 * Math.sin(t * 50) : 0)} ${m * 36} -2 ${m * 26} 8Z`), "#ff9a2a", 4.5); ink(x, oval(0, 0, 24, 22), "#ffd24a", 5.5); if (j < .05) ink(x, P("M-20 -12C-16 -34 16 -34 20 -12L10 -18L2 -8L-8 -18Z"), "#ffe9c4", 4.5); else ink(x, P("M-5 -20C-8 -32 -2 -38 2 -42C4 -34 8 -30 5 -20Z"), "#ff7a1a", 4); for (const m of [-9, 7]) fill(x, oval(m, -3, 3.6, 4.6), INK); const o = Math.sin(t * 20) > .3 ? 5 : 0; ink(x, P(`M-9 4L6 3L-2 ${11 + o}Z`), "#ff7a1a", 3.5); }); }
      },
    },
    // Frost Blast: so cold that even he needs a hat
    frostblast: {
      len: 4.0, must: 2.8, hit: .62, hat: 2.2,
      act(T, t, at) { if (at(this.hit)) { T.jolt.v = 380; T.hop.v = -200; for (let i = 0; i < 9; i++) T.bit("shard", on(210 + i * 20, 90), [60 * (i - 4), -260 - 60 * (i % 3)], .6, i % 2 ? "#bfeaff" : "#7ac8ff", 1); } if (at(this.hat)) { T.dip.v += 260; T.ear.v += 8; T.bit("puff", T.at2(-20, -190), [0, -50], .3, "#fff", 1.4); } },
      pose(T, t, S) { const br = t > 1.0 && t < this.hat; S.high = t > .06 && t < .5; S.big = t < .7 ? 1 : 0; S.shy = br; S.joy = t > this.hat + .2 && t < 3.6; S.blink = 0; return { high: S.high, top: [178, -112], R: S.high ? null : br ? T.at2(-8 + 3 * Math.sin(t * 70), 8) : t < 1.0 ? on(290, 70) : REST, L: br ? T.at2(-74 + 3 * Math.sin(t * 66), 10) : null }; },
      over(T, x, h, S, t, R, at, mine) {
        if (t > .3 && t < this.hit) pin(x, arc2(at(60, -240), on(290, 70), span(t, .3, this.hit) ** 2, 0), 1.2, t * 6, () => glow(x, "#5ab8ff", () => { for (let i = 0; i < 3; i++) { x.rotate(TAU / 6); line(x, P("M0 -36V36M-10 -26L0 -16L10 -26M-10 26L0 16L10 26"), 13); } for (let i = 0; i < 3; i++) { x.rotate(TAU / 6); line(x, P("M0 -36V36M-10 -26L0 -16L10 -26M-10 26L0 16L10 26"), 5.5, "#dff6ff"); } }));
        if (t >= this.hit) { const z = clamp((3.8 - t) * 5, 0, 1); for (let i = 0; i < 16; i++) { const p = ((t * .42 + i * .137) % 1), a = [(i * 97 + 30 * Math.sin(t * 1.6 + i)) % 612, -10 + 380 * p]; if (p * .9 < (t - this.hit) * .5 + .06) pin(x, a, z * (.7 + .4 * ((i * 7) % 5) / 5), 0, () => ink(x, oval(0, 0, 8), "#fff", 4)); }
          for (const [i, u] of [276, 330, 392, 446, 500].entries()) { const p = on(u, 146), l = (22 + 13 * (i % 2)) * soft(span(t, this.hit, 1.1)) * z; if (l > 1) ink(x, P(`M${p[0] - 13} ${p[1]}L${p[0]} ${p[1] + 18 + l}L${p[0] + 13} ${p[1] + 4}Z`), "#bfeaff", 5); } }
        if (t > 1.0 && t < this.hat) { for (const m of [-1, 1]) { const p = at(-41 + m * 108, -70); line(x, P(`M${p[0]} ${p[1] - 18}l${m * 8} 10l${-m * 8} 10l${m * 8} 10`), 11); line(x, P(`M${p[0]} ${p[1] - 18}l${m * 8} 10l${-m * 8} 10l${m * 8} 10`), 4.5, "#9ae0ff"); } }
        if (t > this.hat - .18 && t < 3.92) { const f = 300 * (1 - span(t, this.hat - .18, this.hat)) ** 1, o = 340 * span(t, 3.74, 3.92) ** 2; x.save(); mine(); x.translate(-24, -118 - f - o); x.rotate(-.04); ink(x, P("M-112 0C-118 -70 -66 -112 0 -112C70 -112 120 -70 116 0Z"), "#e0402e", 7); x.save(); x.clip(P("M-112 0C-118 -70 -66 -112 0 -112C70 -112 120 -70 116 0Z")); line(x, P("M-120 -46L-90 -62L-60 -46L-30 -62L0 -46L30 -62L60 -46L90 -62L120 -46"), 13, "#fff"); x.restore(); const b = new Path2D(); b.roundRect(-124, -22, 252, 36, 17); ink(x, b, "#fff", 7); for (let i = -4; i < 5; i++) line(x, P(`M${i * 26} -14V6`), 4.5, "#c9d6e4"); ink(x, oval(2 + 8 * Math.sin(t * 5), -122, 27, 25), "#fff", 6.5); x.restore(); }
      },
    },
    // Maelstrom: there is more lying around in here than one would think
    maelstrom: {
      len: 3.8, must: 2.6, drop: 2.6,
      act(T, t, at) { if (at(.3)) T.jolt.v = 200; if (at(this.drop + .3)) { T.jolt.v = 260; T.hop.v = -300; for (const u of [70, 180, 420]) T.bit("puff", on(u, 100), [0, -50], .35, "#fff", 1); } },
      pose(T, t, S) { S.high = S.highL = t > .06 && t < this.drop; S.big = t < this.drop ? .9 : 0; S.shy = t > this.drop + .3 && t < 3.3; S.blink = 0; S.wind = t < this.drop; return { high: S.high, highL: S.high, top: [176, -110], topL: [-206, -104], R: S.high ? null : t < this.drop + .4 ? T.at2(120, -20) : REST, mouse: (m) => t > .3 && t < this.drop + .06 ? hide(m) : m }; },
      junk: [(x) => { ink(x, P("M-30 10C-34 -8 -18 -16 -4 -10C-10 -34 24 -38 24 -16C24 -8 20 -4 18 0C34 2 32 20 10 22H-14C-24 22 -30 18 -30 10Z"), "#ffd24a", 5.5); ink(x, P("M24 -18L40 -14L24 -8Z"), "#ff7a2a", 4); fill(x, oval(13, -20, 3.5), INK); }, (x) => { ink(x, P("M-14 -36H16V4C16 12 38 12 38 24C38 36 -4 38 -12 26Z"), "#f4f7fa", 5.5); fill(x, P("M-14 -34H16V-24H-14ZM-14 -17H16V-10H-14Z"), "#e0402e"); }, (x) => { ink(x, P("M-36 0C-18 -24 14 -22 24 -2L42 -18V18L24 4C14 24 -18 24 -36 0Z"), "#5ac8ff", 5.5); fill(x, oval(-18, -4, 3.5), INK); line(x, P("M-4 -10Q4 0 -4 10"), 4.5); }, (x) => { ink(x, P("M-20 -26H20V18C20 26 -20 26 -20 18Z"), "#fff", 5.5); line(x, P("M20 -14C40 -16 40 12 20 10"), 13); line(x, P("M20 -14C40 -16 40 12 20 10"), 5, "#fff"); fill(x, P("M0 10C-16 -2 -10 -14 0 -7C10 -14 16 -2 0 10Z"), "#e0402e"); }],
      over(T, x, h, S, t, R, at) {
        const c = at(0, -70), z = pops(t, .24, this.drop + .1, .2), w = t * 6.4, dr = t - this.drop; if (z > 0) for (let i = 0; i < 4; i++) { const a = w + i * 1.57, r = 190 + 14 * i, e = new Path2D(); e.ellipse(c[0], c[1] + 26 - i * 26, r * z, 46 * z, .08, a, a + 1.5); line(x, e, 17 - i * 2); line(x, e, 8 - i, i % 2 ? "#ff8af0" : h.lit); }
        this.junk.forEach((f, i) => { const a = w * .8 + i * 1.57, p = (q) => [c[0] + 206 * Math.cos(q), c[1] + 10 - 36 * (i % 2) + 74 * Math.sin(q)], s = Math.min(1, span(t, .4 + i * .14, .6 + i * .14)); if (dr < 0) { if (s > 0) pin(x, p(a), s * 1.05, t * 5 + i, () => f(x)); return; } const e = [on(90, 96), on(196, 70), [-90, 260], on(430, 84)][i], o = p(this.drop * 6.4 * .8 + i * 1.57), k = span(dr, 0, .3); pin(x, arc2(o, e, k, 30), clamp((3.7 - t) * 8, 0, 1) * 1.05, k < 1 ? this.drop * 5 + i + dr * 4 : [.1, -.5, 0, .1][i], () => f(x)); });
      },
    },
    // Stim Drone: one delivery, extra strong
    stimdrone: {
      len: 4.2, must: 3.0, drink: 1.3, on2: 1.75, off: 3.2,
      act(T, t, at) { if (at(this.on2)) { T.ear.v += 20; T.bit("ting", T.at2(-41, -80), [0, 0], .25, "#fff", 1.4); } if (t > this.on2 && t < this.off && at(this.on2 + Math.floor((t - this.on2) / .09) * .09)) { T.jolt.v = 46; if (Math.floor(t * 11) % 3 === 0) T.bit("puff", on(280 + 200 * Math.abs(Math.sin(t * 31)), 90), [30, -110], .4, "#fff", .8); } if (at(this.off)) { T.jolt.v = 160; T.dip.v += 460; } },
      pose(T, t, S) { const w = t > this.on2 && t < this.off, d = t > this.drink && t < this.on2, k = Math.floor(t * 26); S.high = t > .06 && t < .3 || t > 1.0 && t < this.on2; S.gone = t > 1.0; S.big = t < .3 ? 1 : 0; S.shut = S.blink = t > this.off && t < 4.0 ? 1 : 0; S.shy = w; S.joy = t > .5 && t < 1.2; return { high: S.high, top: d ? [96, -86] : t > 1 ? [170, -104] : null, from: d ? [130, -30] : [110, -36], R: S.high ? null : w ? on(290 + (k * 67) % 220, 62 + (k * 31) % 70) : REST, L: w ? on(80 + (k * 41) % 110, 76 + (k * 23) % 60) : null, mouse: (m) => w ? [m[0], m[1]] : m }; },
      cup(x) { ink(x, P("M-19 -30H19L14 26H-14Z"), "#fff", 5.5); fill(x, P("M-17 -12H17L15 10H-15Z"), "#ff7a3a"); ink(x, P("M-23 -40H23V-28H-23Z"), "#5a4038", 5); },
      over(T, x, h, S, t, R, at) {
        const p = t < 1.0 ? [mix(700, at(178, -150)[0], soft(span(t, .3, .9))), at(178, -170)[1] + 6 * Math.sin(t * 9)] : [at(178, -150)[0] + 700 * span(t, 1.1, 1.7) ** 2, at(178, -170)[1] - 100 * span(t, 1.1, 1.7)]; if (t > .3 && t < 1.7) pin(x, [p[0], Math.max(40, p[1])], 1, .06 * Math.sin(t * 7), () => { for (const m of [-1, 1]) { line(x, P(`M0 0L${m * 42} -16`), 11); ink(x, oval(m * 42, -22, 28 + 4 * Math.sin(t * 90), 5), "#dff6ff", 4); } ink(x, P("M-30 -12C-30 -30 30 -30 30 -12L22 16H-22Z"), "#eef2f5", 6); fill(x, oval(0, -4, 9), "#4ae06a"); if (t < 1.02) { line(x, P("M0 16V30"), 5); pin(x, [0, 66], 1, 0, () => this.cup(x)); } });
        if (t >= 1.02 && t < this.on2) { const d = t > this.drink; pin(x, d ? at(-28, -44) : [R.p[0] - 10, R.p[1] - 24], 1, d ? -1.0 : -.1, () => this.cup(x)); fist(x, h, d ? at(2, -34) : [R.p[0], R.p[1] - 4]); }
        if (t > this.on2 && t < this.off) { for (let i = 0; i < 3; i++) for (const m of [-1, 1]) { const q = at(-41 + m * (150 + 8 * i), -130 + i * 36), o = 5 * Math.sin(t * 70 + i); line(x, P(`M${q[0] + o} ${q[1]}l${m * 22} ${-8 + i * 7}`), 12); line(x, P(`M${q[0] + o} ${q[1]}l${m * 22} ${-8 + i * 7}`), 5, "#8aff9a"); } }
        if (t > this.off + .1 && t < 4.0) { const k = ((t - this.off) * 1.1) % 1, q = at(-50, -50); ink(x, oval(q[0] - 12 - 12 * k, q[1] + 6, 6 + 13 * k), "#cfefff", 4.5); }
      },
    },
    // Leaping Strike: and where she comes down, something grows. She is half a deer
    leapingstrike: {
      len: 4.0, must: 2.8, hops: [[.3, .7, 306, 90], [.7, 1.1, 90, 520], [1.1, 1.5, 520, 200], [1.5, 1.9, 200, 334]], spots: [[60, 120, .7, 0], [176, 50, .74, 1], [500, 60, 1.1, 2], [470, 146, 1.14, 0], [200, 140, 1.5, 1], [120, 60, 1.54, 2], [330, 30, 1.9, 1], [400, 146, 1.96, 0], [30, 60, 2.1, 1], [250, 60, 2.2, 2]],
      act(T, t, at) { this.hops.forEach(([, b, , c]) => { if (at(b)) { T.jolt.v = 260; T.hop.v = -260; for (const m of [-1, 1]) T.bit("puff", [c + m * 40, 250], [m * 110, -40], .3, "#d8ffa0", 1.2); } }); for (const v of [2.55, 2.78, 3.01, 3.24]) if (at(v)) { T.dip.v += 150; T.ear.v += 5; T.bit("shard", T.at2(-60, -30), [-60, -110], .4, v % .4 < .2 ? "#ff8ad0" : "#7fc24a", .35); } if (at(3.42)) T.ear.v += 12; },
      pose(T, t, S) { S.high = t > .06 && t < .3; S.big = t < .3 ? 1 : 0; S.joy = t > 3.36; S.glance = t > 2.1 && t < 2.4 ? 1 : 0; S.blink = 0; const n = t > 2.3 && t < 2.5; return { high: S.high, R: S.high ? null : REST, L: n ? T.at2(-90, 4) : null }; },
      flower(x, k, c) { line(x, P("M0 0Q-4 -14 0 -26"), 11); line(x, P("M0 0Q-4 -14 0 -26"), 5, "#5f9a2a"); turn(x, 0, -32, 0, () => { for (let i = 0; i < 5; i++) { x.rotate(TAU / 5); ink(x, oval(0, -12, 9, 11), c, 4.5); } for (let i = 0; i < 5; i++) { x.rotate(TAU / 5); fill(x, oval(0, -12, 9, 11), c); } fill(x, oval(0, 0, 7), "#ffd24a"); }); },
      field(x, t) { for (const [u, v, b, c] of this.spots.slice().sort((a, q) => a[1] - q[1])) { if (u === 120 && t > 2.3) continue; const k = t - b, z = clamp(k / .1, 0, 1) * (1 + .5 * Math.exp(-k * 10) * Math.sin(k * 30)) * clamp((3.86 - t) * 8, 0, 1); if (k > 0) pin(x, on(u, v), z * 1.1, .1 * Math.sin(t * 3 + u), () => this.flower(x, k, ["#ff8ad0", "#fff", "#ffb03a"][c])); } },
      draw(T, x, h, S, t) { const s = this.hops.find(([a, b]) => t >= a && t < b); if (!s) return false; const [a, b, p, q] = s, k = span(t, a, b), m = q < p ? -1 : 1; roam(T, x, h, { ...S, big: 1, tail: -m * .8, ear: .6 }, [mix(p, q, k), 276 - 104 * Math.sin(Math.PI * k)], m * mix(-.3, .35, k), .74, .78, [[[-104, -30], [-180, m < 0 ? -50 : -100], 10], [[104, -30], [180, m < 0 ? -100 : -50], -10]]); this.field(x, t); return true; },
      over(T, x, h, S, t, R, at) { this.field(x, t); if (t > 2.3 && t < 3.36) { const k = soft(span(t, 2.3, 2.46)), g = on(120, 60), m = at(-50, -18), e = 1 - span(t, 2.5, 3.36), c = Math.sin(t * 27) * (t > 2.5 ? 1 : 0); pin(x, [mix(g[0], m[0], k), mix(g[1], m[1], k) + 2 * c], 1.15 + .4 * k, mix(0, -1.25, k) + .1 * c, () => { if (t > 2.5) { x.beginPath(); x.rect(-60, -80, 120, 80); x.clip(); } x.translate(0, 44 * (1 - e)); this.flower(x, 1, "#ffb03a"); }); } },
    },
    // Containment Disc: it always gets its prisoner
    containmentdisc: {
      len: 4.0, must: 2.8, out: .5, back: 1.2, hit: 1.42, pop: 3.0,
      act(T, t, at) { if (at(this.hit)) { T.jolt.v = 200; T.bit("ting", on(BASE + 30, -90), [0, 0], .25, "#fff", 1.4); } if (at(this.pop)) { for (let i = 0; i < 8; i++) T.bit("shard", [306 + 90 * Math.cos(i * .8), 130 + 80 * Math.sin(i * .8)], [170 * Math.cos(i * .8), 170 * Math.sin(i * .8) - 60], .5, "#8aff9a", .9); } if (at(3.24)) { T.jolt.v = 460; T.dip.v += 600; T.ear.v += 14; for (const m of [-1, 1]) T.bit("puff", on(BASE + m * 150, 4), [m * 130, -40], .4, "#fff", 1.6); } },
      pose(T, t, S) { S.high = t > .06 && t < .6; S.big = t < .6 ? 1 : 0; S.joy = t > .7 && t < 1.16; S.blink = 0; S.glance = t < 1.1 ? 1 : 0; return { high: S.high, top: t > this.out - .06 ? [150, -76] : null, R: S.high ? null : REST }; },
      disc(x, t) { x.rotate(t * 20); glow(x, "#4aff6a", () => ink(x, oval(0, 0, 32), "#3a6a3a", 7)); line(x, oval(0, 0, 20), 6, "#8aff9a"); for (let i = 0; i < 3; i++) turn(x, 0, 0, i * TAU / 3, () => ink(x, P("M-10 -28L6 -50L14 -26Z"), "#c9ced8", 5)); },
      draw(T, x, h, S, t) {
        if (t < this.hit || t > 3.24) return false; const b = on(BASE, 0), k = soft(span(t, this.hit, 1.9)), f = span(t, this.pop, 3.24), c = [306 + 26 * Math.sin(t * 2.4) * k, mix(180, 136, k) + 7 * Math.sin(t * 4)], z = mix(.98, .46, k), bang = .3 * Math.sin(t * 17), p = f > 0 ? [c[0], mix(c[1] + 30, b[1] + 20, f * f)] : [c[0], c[1] + mix(90, 34, k)];
        roam(T, x, h, { ...S, shy: t > 1.7 && t < 2.5, big: t < 1.7 ? 1 : 0, bored: t > 2.5 && t < this.pop ? .95 : 0, joy: false }, p, f > 0 ? f * .2 : .08 * Math.sin(t * 5), f > 0 ? mix(.46, .9, f) : z, f > 0 ? mix(.46, .9, f) : z, t < 2.5 ? [[[-104, -30], [-196 - 14 * bang, -90 + 40 * bang], 10], [[104, -30], [196 - 14 * bang, -90 - 40 * bang], -10]] : [[[-104, -30], [-176, 10], 10], [[104, -30], [176, 10], -10]]);
        if (t < this.pop) { const r = mix(150, 118, k); x.save(); x.globalAlpha = .22; fill(x, oval(c[0], c[1], r), "#8aff9a"); x.restore(); line(x, oval(c[0], c[1], r), 13); line(x, oval(c[0], c[1], r), 6, "#8aff9a"); const g = new Path2D(); g.arc(c[0], c[1], r - 18, 3.5, 4.4); line(x, g, 9, "#eaffea"); } return true;
      },
      over(T, x, h, S, t, R, at) { if (t > .1 && t < this.out) pin(x, [R.p[0], R.p[1] - 30], .9, 0, () => this.disc(x, t)); const k = span(t, this.out, .72), q = span(t, this.back, this.hit); if (t >= this.out && k < 1) pin(x, [mix(at(150, -90)[0], -70, k), mix(at(150, -90)[1], 60, k)], 1, 0, () => this.disc(x, t)); if (q > 0 && q < 1) pin(x, [mix(690, at(60, -90)[0], q), mix(60, at(60, -90)[1], q)], 1, 0, () => this.disc(x, t)); },
    },
    // Carrion Swarm: he falls apart into bats, and comes together the way bats do
    carrionswarm: {
      len: 4.1, must: 2.9, go: .4, hang: 1.2, fall: 2.7,
      act(T, t, at) { if (at(this.go)) for (let i = 0; i < 6; i++) T.bit("puff", T.at2(-100 + i * 40, -70), [40 * (i - 2.5), -60], .4, "#7a6aae", 1.7); if (at(this.hang)) T.bit("puff", [306, 90], [0, -30], .4, "#7a6aae", 2.4); if (at(3.0)) { T.jolt.v = 520; T.dip.v += 700; T.hop.v = -500; for (const m of [-1, 1]) T.bit("puff", on(BASE + m * 150, 4), [m * 150, -50], .4, "#fff", 1.7); } },
      bat(x, t, i) { const f = Math.sin(t * 26 + i); for (const m of [-1, 1]) { x.save(); x.scale(m, 1); x.rotate(-.45 * f); ink(x, P("M6 -4C20 -26 42 -28 58 -16C48 -12 46 -4 48 6C38 0 32 4 30 12C22 6 14 8 6 10Z"), "#5a4a8a", 5); x.restore(); } ink(x, P("M-13 -10L-11 -24L-4 -15H4L11 -24L13 -10C16 12 -16 12 -13 -10Z"), "#43386a", 5); for (const m of [-5, 5]) fill(x, oval(m, -4, 3.2), "#4aff8a"); },
      pose(T, t, S) { S.high = t > .06 && t < this.go; S.big = t < this.go ? 1 : 0; S.shy = t > 3.0 && t < 3.5; S.glance = t > 3.5 ? 1 : 0; S.blink = 0; return { high: S.high, R: S.high ? null : REST }; },
      draw(T, x, h, S, t) {
        if (t < this.go || t > 3.0) return false; const c = [320, 110];
        if (t < this.hang) { T.desk(x, h); T.mousePic(x, on(PAD[0] + 90, PAD[1] + 70), h); const k = span(t, this.go, this.hang), s = Math.sin(Math.PI * k) ** .7; for (let i = 0; i < 12; i++) { const a = i * 2.4 + k * 5, r = (60 + 170 * s) * (.5 + .5 * ((i * 5) % 7) / 7 + .2); pin(x, [mix(334, 306, k) + r * Math.cos(a), mix(200, 90, k) + r * .5 * Math.sin(a)], .75 + .3 * ((i * 3) % 4) / 4, .2 * Math.sin(a), () => this.bat(x, t, i)); } return true; }
        const f = span(t, this.fall, 3.0), sw = .06 * Math.sin(t * 2.6) * (1 - f), y = mix(34 + 8 * Math.exp(-(t - this.hang) * 8), 300, f * f); above(x, () => { x.save(); x.translate(306, y); x.rotate(Math.PI + sw + f * 1.2); T.free(x, h, { ...S, high: false, highL: false, blink: t < this.fall ? 1 : 0, shut: true, big: t > this.fall ? 1 : 0, shy: false, tail: 0 }, [0, 6], 0, .72, .72, [[[-104, -30], [-60, -14], 10], [[104, -30], [30, -14], -10]]); x.restore(); }); T.desk(x, h); T.mousePic(x, on(PAD[0] + 90, PAD[1] + 70), h);
        if (t < this.fall && t > 1.5) { const k = ((t - 1.5) * .9) % 1; ink(x, oval(300 - 16 * k, 152 + 4 * k, 5 + 13 * k), "#cfe9ff", 4.5); } return true;
      },
    },
    // Last Rites: the glass runs out for every egg
    lastrites: {
      len: 4.2, must: 3.0, turn: .5, ding: 2.2, cut: 2.66,
      act(T, t, at) { if (at(this.turn)) T.jolt.v = 90; if (at(this.ding)) { T.dip.v -= 200; T.ear.v += 8; const p = on(96, 60); for (const m of [-1, 1]) T.bit("ting", [p[0] + m * 44, p[1] - 90], [0, 0], .3, "#fff", .9); } if (at(this.cut)) { T.jolt.v = 90; T.bit("ting", [on(196, 116)[0], on(196, 116)[1] - 52], [0, 0], .22, "#fff", 1.3); } },
      pose(T, t, S) { const c = t > this.ding + .1 && t < this.cut + .2; S.high = t > .06 && t < .4 || c && t < this.cut; S.big = t < .3 ? 1 : 0; S.glance = t < this.ding ? 1 : 0; S.bored = t > 1.2 && t < this.ding ? .7 : 0; S.joy = t > 3.0; S.blink = 0; return { high: S.high, top: t > 1 ? [150, -120] : null, R: S.high ? null : t >= this.cut && t < 2.9 ? on(150, 60) : REST, L: t > .3 ? T.at2(-128, 8) : null, mouse: (m) => t > .36 && t < 4.06 ? hide(m) : m }; },
      over(T, x, h, S, t, R, at) {
        const z = soft(pops(t, .36, 4.06, .12)), g = on(96, 92), e = on(196, 124), k = span(t, this.turn, this.ding);
        pin(x, [g[0], g[1] - 44], z, (1 - soft(span(t, .38, this.turn + .1))) * Math.PI, () => { ink(x, P("M-26 -44H26C26 -16 6 -10 6 0C6 10 26 16 26 44H-26C-26 16 -6 10 -6 0C-6 -10 -26 -16 -26 -44Z"), "#dff6ff", 6); x.save(); x.clip(P("M-26 -44H26C26 -16 6 -10 6 0C6 10 26 16 26 44H-26C-26 16 -6 10 -6 0C-6 -10 -26 -16 -26 -44Z")); x.fillStyle = "#7ad4e8"; x.fillRect(-30, mix(-32, 0, k), 60, mix(32, 0, k)); x.fillRect(-30, mix(44, 16, k), 60, 40); if (k > 0 && k < 1) x.fillRect(-2, -4, 4, 48); x.restore(); for (const m of [-1, 1]) ink(x, P(`M-34 ${m * 44 - 6}H34V${m * 44 + 6}H-34Z`), "#5f6878", 5); });
        pin(x, [e[0], e[1] - 16], z, 0, () => { const off = t - this.cut; ink(x, P("M-30 -20C-30 12 -14 16 -8 20V26H-22V34H22V26H8V20C14 16 30 12 30 -20Z"), "#f4f7fa", 6); if (off < 0) ink(x, P("M-24 -20C-24 -48 -12 -64 0 -64C12 -64 24 -48 24 -20C24 -8 -24 -8 -24 -20Z"), "#ffe3c4", 6); else { ink(x, P("M-24 -20L-23 -34H23L24 -20C24 -8 -24 -8 -24 -20Z"), "#ffe3c4", 6); ink(x, oval(0, -34, 23, 7), "#fff", 5); fill(x, oval(0, -34, 12, 4.5), "#ffb03a"); if (off < .7) pin(x, [70 * off * 2, -44 - 260 * off + 760 * off * off], 1, off * 9, () => ink(x, P("M-22 8C-20 -14 -10 -26 0 -26C10 -26 20 -14 22 8Z"), "#ffe3c4", 5.5)); } });
        const s = t - (this.cut - .16); if (t > this.ding + .1 && t < this.cut + .3) { const up = s < 0, a = up ? -.3 : mix(-.3, -2.2, soft(s / .16)); pin(x, [R.p[0], R.p[1]], 1, a, () => { line(x, P("M0 34V-46"), 19); line(x, P("M0 34V-46"), 9, "#3f4654"); ink(x, P("M8 -40C-20 -60 -70 -56 -92 -14C-88 -72 -40 -104 8 -88C26 -80 26 -52 8 -40Z"), "#c4ccd6", 6); }); fist(x, h, R.p); }
        if (s > .02 && s < .3) { const a = 1 - (s - .02) / .28, p = path([[e[0] + 80, e[1] - 76], [e[0] - 70, e[1] - 46]]); line(x, p, 14 * a); line(x, p, 7 * a, "#fff"); }
      },
    },
    // Ice Wall: the best thing about a cold window
    icewall: {
      len: 4.2, must: 3.0, up: .5, d: [1.1, 1.3, 1.5], crack: 3.2,
      act(T, t, at) { if (at(this.up)) { T.jolt.v = 420; T.hop.v = -300; for (let i = 0; i < 6; i++) T.bit("puff", on(110 + i * 60, 10), [30 * (i - 2.5), -40], .4, "#fff", 1.5); } for (const v of this.d) if (at(v)) T.dip.v += 40; if (at(this.crack)) { T.jolt.v = 240; for (let i = 0; i < 16; i++) T.bit("shard", [150 + (i % 6) * 62, 80 + 60 * (i % 3)], [70 * Math.sin(i * 2), -140 - 50 * (i % 3)], .7, i % 2 ? "#bfeaff" : "#e4f8ff", 1.2); } },
      pose(T, t, S) { const w = t > .8 && t < this.crack; S.high = t > .06 && t < this.up || w && t < 2.2; S.gone = w; S.big = t < this.up ? 1 : 0; S.joy = t > 2.2 && t < this.crack; S.shy = t > this.crack && t < 3.7; S.blink = 0; return { high: S.high, R: S.high ? null : REST }; },
      over(T, x, h, S, t, R, at, mine) {
        if (t < this.up - .1 || t > this.crack) return; const k = soft(span(t, this.up - .1, this.up + .12)); { x.save(); mine(); x.translate(0, 52); x.scale(1, k); x.translate(0, -52);
          const w = P("M-196 52V-150L-160 -186L-126 -160L-84 -204L-36 -172L10 -210L56 -176L96 -196L140 -150L168 -128V52L120 40L70 54L20 42L-34 56L-90 42L-140 56Z"); x.save(); x.globalAlpha = .86; ink(x, w, "#bfe6fa", 8); x.restore(); line(x, w, 8); x.save(); x.clip(w); for (const [a, b] of [[-170, 0], [-60, 20], [96, 10]]) line(x, P(`M${a} ${b - 40}L${a + 54} ${b - 130}`), 11, "rgba(255,255,255,.75)"); if (t > 2.9) line(x, P("M-20 -210L-4 -150L-30 -110L10 -60L-14 -10L6 60M-4 -150L60 -130L90 -80M-30 -110L-96 -96L-130 -40"), 6, "#6a9ac0"); x.restore();
          const n = this.d.filter((v) => t > v), s = (d, a, b) => { const q = span(t, a, b); if (q > 0) { x.save(); x.setLineDash([260 * q, 999]); line(x, P(d), 12, "#3f7fb0"); x.restore(); } }; fill(x, oval(-20, -78, 92 * soft(span(t, .8, 1.05)), 74 * soft(span(t, .8, 1.05))), "rgba(255,255,255,.72)"); s("M-58 -112V-92", 1.1, 1.2); s("M14 -112V-92", 1.3, 1.4); s("M-72 -62C-56 -26 14 -26 32 -62", 1.5, 1.95); x.restore(); }
        if (t > .95 && t < 2.2) { const q = t < 1.25 ? [-58, -100] : t < 1.45 ? [14, -100] : [mix(-72, 32, span(t, 1.5, 1.95)), -62 + 28 * Math.sin(Math.PI * span(t, 1.5, 1.95))], p = at(q[0] + 14, q[1] + 16); fist(x, h, p, 24); }
      },
    },
    // Deadly Charge: out on the left, back in from the right, and he has met something on the way
    deadlycharge: {
      len: 3.5, must: 2.4,
      act(T, t, at) { if (at(.5)) { T.jolt.v = 260; T.hop.v = -300; for (let i = 0; i < 5; i++) T.bit("puff", on(BASE + 40 + i * 34, -4), [160, -40 - 20 * i], .4, "#fff", 1.1); } if (at(1.62)) { T.jolt.v = 260; T.dip.v += 300; T.bit("puff", on(60, 0), [-120, -60], .4, "#fff", 1.4); } if (at(2.9)) { T.ear.v += 9; } },
      cone(x) { ink(x, P("M-34 0L-9 -74H9L34 0Z"), "#ff7a2a", 6); fill(x, P("M-25 -26L-18 -46H18L25 -26Z"), "#fff"); ink(x, P("M-46 0H46V14H-46Z"), "#e0601a", 6); },
      pose(T, t, S) { const c = t < .5; S.high = c && t > .06; S.big = c ? 1 : 0; S.joy = t > 1.9 && t < 2.5; S.glance = t > 2.5 ? -1 : 0; S.blink = 0; return { high: S.high, top: [186 + 26 * span(t, .1, .5), -96], R: S.high ? null : REST }; },
      draw(T, x, h, S, t) {
        const b = on(BASE, 0); if (t < .5 || t > 2.0) return false; const s = { ...S, big: 1, joy: false, glance: 0 };
        if (t < 1.2) { const k = span(t, .5, .74), p = [mix(b[0], -260, k * k), b[1] + 30]; roam(T, x, h, s, p, -.24, 1.14, .84, [[[-104, -30], [-196, -66], 8], [[104, -30], [190, -40], 8]]); if (t < 1.0) for (let i = 0; i < 5; i++) { const y = 90 + i * 34, q = span(t, .52 + i * .02, .8 + i * .03), a = path([[mix(b[0], -40, q), y], [mix(b[0] + 60, 10, q) + 60, y]]); if (q < 1) { line(x, a, 15 - i); line(x, a, 7 - i * .6, h.lit); } } return true; }
        const k = span(t, 1.2, 1.62), q = span(t, 1.66, 2.0), p = t < 1.64 ? [mix(860, b[0] - 90, 1 - (1 - k) ** 2), b[1] + 30] : [mix(b[0] - 90, b[0], soft(q)), b[1] + 30 - 40 * Math.sin(Math.PI * q)], r = t < 1.64 ? mix(-.3, .16, k) : .16 * (1 - q);
        above(x, () => T.free(x, h, { ...s, high: false, highL: false, shy: t > 1.6, big: t < 1.6 ? 1 : 0 }, p, r, 1.02, .94, [[[-104, -30], [-180, -50], 8], [[104, -30], [170, -70], -10]])); if (k < 1) sides(x, 70); pin(x, [p[0] + (t < 1.64 ? 8 : 0) - 8, p[1] - 176], 1.05, r - .1, () => this.cone(x)); T.desk(x, h); T.mousePic(x, on(PAD[0] + 90, PAD[1] + 70), h); return true;
      },
      over(T, x, h, S, t, R, at) { if (t < 2.0) return; const f = t - 2.92; if (f < 0) pin(x, at(-14, -192 + 3 * Math.sin(t * 9)), 1.05, -.1, () => this.cone(x)); else { const p = at(-14, -192); pin(x, [p[0] + 330 * f, p[1] - 340 * f + 1200 * f * f], 1.05, 7 * f, () => this.cone(x)); } },
    },
    // Demonic Invasion: he is the Lord of Sin, and Sloth is one of them
    demonicinvasion: {
      len: 3.9, must: 2.8, feed: [1.1, 1.6, 2.1, 2.6],
      act(T, t, at) { if (at(.3)) for (const p of [T.at2(-214, -20), T.at2(206, -20)]) for (let i = 0; i < 3; i++) T.bit("puff", p, [60 * (i - 1), -50], .4, "#ff8a5a", 1.4); this.feed.forEach((v, i) => { if (at(v + .22)) { if (i < 3) T.dip.v -= 60; else { T.ear.v += 9; T.bit("ting", T.at2(-41, -58), [0, 0], .22, "#ffe27a", .8); } } }); if (at(3.66)) for (const p of [T.at2(-214, -40), T.at2(206, -40)]) T.bit("puff", p, [0, -40], .3, "#ff8a5a", 1.8); },
      imp(x, t, eye) { for (const m of [-1, 1]) ink(x, P(`M${m * 14} -58C${m * 18} -72 ${m * 28} -78 ${m * 38} -78C${m * 36} -66 ${m * 34} -54 ${m * 26} -48Z`), "#f3dcb0", 5); ink(x, P("M-34 40V-28C-34 -76 34 -76 34 -28V40Z"), "#e0402e", 6); for (const m of [-13, 13]) { if (eye) line(x, P(`M${m - 8} -28Q${m} -40 ${m + 8} -28`), 5); else { fill(x, oval(m, -32, 8, 9), "#ffe27a"); fill(x, oval(m - 2, -31, 3.5, 5), INK); } } line(x, P("M-12 -14Q0 -4 12 -14"), 4.5); ink(x, P("M-7 -11L-3 -2L1 -9Z"), "#fff", 2.5); },
      pose(T, t, S) { const go = t > .36 && t < 3.6, chew = this.feed.slice(0, 3).some((v) => t > v + .04 && t < v + .22); S.high = t > .06 && t < .3; S.big = t < .3 || chew ? 1 : 0; S.joy = go && !chew && t < 2.7; S.blink = 0; if (t > 2.82) S.glance = 1; return { high: S.high, R: S.high ? null : on(420, 70) }; },
      over(T, x, h, S, t, R, at) {
        const z = soft(pops(t, .32, 3.72, .16)); if (!z) return; const l = at(-214, 6), r = at(204, 0), fan = .4 * Math.sin(t * 7);
        above(x, () => { pin(x, [l[0], l[1] + 90 * (1 - z)], 1.05, 0, () => { this.imp(x, t, false); const th = Math.max(...this.feed.map((v) => t > v - .14 && t < v + .06 ? 1 : 0)); line(x, P(th ? "M26 0L48 -46" : "M26 4L40 26"), 19); line(x, P(th ? "M26 0L48 -46" : "M26 4L40 26"), 9, "#e0402e"); if (!th) for (const [a, b] of [[30, 16], [48, 14], [66, 18], [38, 32], [58, 33], [48, 48]]) { ink(x, oval(a, b, 12), "#8a4ad0", 4.5); fill(x, oval(a - 4, b - 4, 3), "#d9b4ff"); } });
          pin(x, [r[0], r[1] + 90 * (1 - z)], 1.05, 0, () => { this.imp(x, t, true); x.translate(-26, 0); x.rotate(-.3 + fan); line(x, P("M0 10V-70"), 13); line(x, P("M0 10V-70"), 5.5, "#8a5a34"); ink(x, P("M0 -62C-52 -70 -66 -120 -44 -156C-20 -166 20 -166 44 -156C66 -120 52 -70 0 -62Z"), "#5fbf4a", 6); line(x, P("M0 -66V-148M0 -90L-34 -118M0 -90L34 -118"), 5, "#2f8a34"); }); });
        this.feed.forEach((v, i) => { const k = (t - v) / .22, a = [l[0] + 52, l[1] - 54], m = at(-41, i < 3 ? -26 : -58); if (k > 0 && k < 1) ink(x, oval(...arc2(a, m, k, 46), 15), "#8a4ad0", 5); else if (i === 3 && k >= 1 && k < 3.4) { const g = (k - 1) * .22; ink(x, oval(m[0] - 130 * g, m[1] - 160 * g + 900 * g * g, 15), "#8a4ad0", 5); } });
      },
    },
    // Ball Lightning: it comes back faster every time
    balllightning: {
      len: 3.5, must: 2.4, way: [[.2, 470, 130], [.46, 26, 90], [.74, 586, 40], [.98, 26, 170], [1.18, 586, 110], [1.34, 150, 20], [1.48, 292, 190]],
      act(T, t, at) { this.way.slice(1, 6).forEach(([v, a, b]) => { if (at(v)) { T.bit("ting", [a, b], [0, 0], .2, "#fff", .8); T.jolt.v = 40; } }); if (at(1.48)) { T.dip.v += 300; T.jolt.v = 200; } if (at(2.24)) T.ear.v += 14; for (const [i, v] of [2.24, 2.5, 2.76, 3.0].entries()) if (at(v)) { T.bit("puff", T.at2(i % 2 ? -90 : 40, -170), [i % 2 ? -20 : 20, -80], .7, "#d9d6de", 1.5); if (i === 2) { T.dip.v += 90; T.bit("puff", T.at2(-60, -26), [-120, -10], .5, "#6b6874", 1.3); } } },
      pose(T, t, S) { const ow = t >= 1.48 && t < 2.24; let g = 0; for (let i = 1; i < 7; i++) if (t < this.way[i][0] && t >= this.way[i - 1][0]) g = this.way[i][1] < 306 ? 1 : -1; S.high = t > .06 && t < .24 || ow; S.highL = S.xray = ow; S.gone = false; S.big = t < .24 ? 1 : 0; S.glance = g; S.shy = t > .98; S.blink = 0; return { high: S.high, highL: ow, topL: [-176 - 6 * Math.sin(t * 90), -108], top: ow ? [176 + 6 * Math.sin(t * 90), -108] : null, R: S.high ? null : REST }; },
      over(T, x, h, S, t, R, at, mine) {
        const w = this.way; for (let i = 1; i < w.length; i++) if (t >= w[i - 1][0] && t < w[i][0]) { const k = span(t, w[i - 1][0], w[i][0]), p = (q) => [mix(w[i - 1][1], w[i][1], clamp(q, 0, 1)), mix(w[i - 1][2], w[i][2], clamp(q, 0, 1))], tail = path([p(k - .22), p(k)]); line(x, tail, 30); line(x, tail, 18, "#7ad4ff"); pin(x, p(k), 1, t * 14, () => { glow(x, "#4ab8ff", () => ink(x, oval(0, 0, 21), "#dff6ff", 6)); line(x, P("M-26 -8L-10 -2L-16 10L0 4M26 8L10 2L16 -10L2 -4"), 5, "#4ab8ff"); }); }
        if (t >= 1.48 && t < 2.24) { above(x, () => { x.globalCompositeOperation = "source-atop"; x.fillStyle = "#16203c"; x.fillRect(0, 0, W, H); x.globalCompositeOperation = "source-over"; // the old joke with the bones, all of her
          const bone = (a, b) => { const d = path([a, b]), n = Math.atan2(b[1] - a[1], b[0] - a[0]) + Math.PI / 2; line(x, d, 12, "#eaf6ff"); for (const q of [a, b]) for (const m of [-6, 6]) fill(x, oval(q[0] + m * Math.cos(n), q[1] + m * Math.sin(n), 8), "#eaf6ff"); }; for (const m of [-1, 1]) { bone(at(m * 120, -14), at(m * 150, -56)); bone(at(m * 154, -70), at(m * 176, -104)); }
          x.save(); mine(); x.translate(3 * Math.sin(t * 80) - 40, -84); x.scale(1.02, 1.02); ink(x, P("M-64 0C-68 -56 -36 -76 0 -76C36 -76 68 -56 64 0C62 20 52 28 46 32V58H-46V32C-54 26 -62 18 -64 0Z"), "#eaf6ff", 3); for (const m of [-1, 1]) fill(x, oval(m * 30, -4, 19, 21), "#16203c"); fill(x, P("M0 14L10 32H-10Z"), "#16203c"); line(x, P("M-28 44V58M-14 44V58M0 44V58M14 44V58M28 44V58"), 4.5, "#16203c"); x.restore(); }); for (let i = 0; i < 6; i++) { const a = i * 1.05 + Math.floor(t * 20), c = at(-10, -80), p = [c[0] + 176 * Math.cos(a), c[1] + 116 * Math.sin(a)]; if (p[1] < 230) pin(x, p, 1, a, () => { line(x, P("M-18 -8L-2 6L2 -8L20 8"), 12); line(x, P("M-18 -8L-2 6L2 -8L20 8"), 5, "#7ad4ff"); }); } }
        if (t >= 2.24 && t < 3.3) { x.save(); mine(); const z = Math.min(1, (3.3 - t) * 8); for (const [a, b, q, w] of [[-104, -118, .3, 17], [30, -44, -.2, 14], [-96, -34, .5, 11], [44, -150, .7, 18]]) pin(x, [a, b], z, q, () => fill(x, P(`M${-w} 0C${-w} ${-w * .7} ${w * .8} ${-w * .8} ${w} 0C${w * .7} ${w * .6} ${-w * .6} ${w * .7} ${-w} 0Z`), "rgba(28,26,34,.8)")); x.restore(); }
      },
    },
    // Hammer of Twilight: one down, another one up
    hammeroftwilight: {
      len: 3.9, must: 2.8, seq: [["q", .4, .66], ["e", .74, .98], ["w", 1.04, 1.26], ["q", 1.3, 1.5]], all: 1.62, big: 2.5,
      act(T, t, at) { for (const [n, a, b] of this.seq) { if (at(a)) T.bit("ting", this.c(T, n, 50), [0, 0], .18, "#fff", .6); if (at(b)) { T.jolt.v = 170; T.bit("puff", this.c(T, n, 0), [-60, -40], .3, "#fff", 1); } } if (at(this.all)) T.jolt.v = -160; if (at(this.big)) { T.jolt.v = 560; T.dip.v += 500; for (let i = 0; i < 7; i++) T.bit("puff", on(270 + i * 44, 170), [90 * (i - 3), -60], .45, "#fff", 1.4); } },
      c(T, n, up) { const [u, v, w, d] = T.K[n], p = on(u + w / 2, v + d / 2); return [p[0], p[1] - up]; },
      key(n, t) { if (t > this.all && t < this.big) return { up: 40 * soft(span(t, this.all, this.all + .08)) + 5 * Math.sin(t * 30 + n.charCodeAt(0)) }; for (const [k, a, b] of this.seq) if (k === n && t > a && t < b) return { up: 40 * soft(span(t, a, a + .07)) }; return n === "space" && t > 3.0 && t < 3.6 ? { up: 30 * pops(t, 3.0, 3.6, .2) } : null; },
      pose(T, t, S) { const s = this.seq.find(([, a, b]) => t < b + .06), up = !s || t < s[2] - .07, w = t < this.all; S.high = t > .06 && (w ? up : t < this.big - .06); S.big = t < .2 || t > this.big - .3 && t < this.big + .3 ? 1 : 0; S.cross = t > .9; S.shy = t > this.all && t < 2.1; S.joy = t > 2.8 && t < 3.06; S.glance = t > 3.1 ? -1 : 0; S.blink = 0; return { high: S.high, top: t > 2.1 ? [150, -122] : [180, -96], R: S.high ? null : w && s ? this.c(T, s[0], 26) : t < 3 && t > this.big - .1 ? on(420, 20) : REST }; },
      pic(x) { line(x, P("M0 26V-78"), 19); line(x, P("M0 26V-78"), 8, "#6a4526"); ink(x, P("M-54 -112L-40 -124H40L54 -112V-74L40 -62H-40L-54 -74Z"), "#8f7ab4", 6.5); line(x, P("M-26 -120V-66M26 -120V-66"), 6, "#5c4a80"); glow(x, "#c77aff", () => fill(x, P("M0 -106L12 -93L0 -80L-12 -93Z"), "#e4b4ff")); },
      over(T, x, h, S, t, R) { const w = t < this.all; if (t > .1 && t < 2.2) pin(x, [R.p[0], R.p[1] - (S.high ? 6 : 0)], .86, S.high ? .1 : w ? -1.45 : -.2, () => this.pic(x)); if (t >= 2.1 && t < 3.0) { const g = span(t, 2.1, 2.3), d = span(t, this.big - .1, this.big), o = span(t, 2.86, 3.0), c = on(392, 80); pin(x, [c[0] + 10, mix(-150, mix(50, c[1] - 20, d * d), g) - 420 * o * o], 1, .176, () => { ink(x, P("M-166 -70L-140 -92H140L166 -70V44L140 66H-140L-166 44Z"), "#8f7ab4", 8); line(x, P("M-104 -88V62M104 -88V62"), 8, "#5c4a80"); glow(x, "#c77aff", () => fill(x, P("M0 -50L34 -12L0 26L-34 -12Z"), "#e4b4ff")); }); } if (t > .1 && t < 2.1) fist(x, h, R.p); },
    },
    // Apocalypse: well, at least it's warm enough for popcorn
    apocalypse: {
      len: 4.0, must: 2.8, eat: [2.5, 2.84, 3.18],
      act(T, t, at) { if (at(.3)) { T.jolt.v = 240; T.hop.v = -400; } if (t > .7 && t < 2.2 && at(.7 + Math.floor((t - .7) / .11) * .11)) T.jolt.v = 26; for (const v of this.eat) if (at(v + .2)) { T.dip.v += 60; T.bit("puff", T.at2(-60, -20), [-60, 30], .2, "#fff6d0", .5); } },
      key(n, t) { if (t < .7 || t > 2.24) return null; const k = Math.sin(t * 13 + n.charCodeAt(0) * 2.3); return { up: Math.max(0, k) * 15 }; },
      corn(x, i) { const c = i % 3 ? "#fff6d8" : "#ffe08a"; ink(x, P("M-12 4C-20 -4 -12 -14 -4 -11C-2 -20 12 -19 12 -9C21 -8 19 6 11 6C9 15 -6 16 -12 4Z"), c, 4); fill(x, oval(1, -1, 3.4), "#e0a83a"); },
      pose(T, t, S) { const m = this.eat.some((v) => t > v && t < v + .2), w = t > .06 && t < .3; S.high = w; S.big = t < .5 || m ? 1 : 0; S.joy = t > .9 && !m; S.blink = 0; return { high: w, R: w ? null : on(420, 44), L: t > .5 ? T.at2(-128, 8) : null, mouse: (m) => t > .56 && t < 3.86 ? hide(m) : m }; },
      over(T, x, h, S, t, R, at) {
        const g = pops(t, .3, 2.3, .16); if (g > 0) { x.save(); x.globalAlpha = g; const c = on(390, 88); glow(x, "#ff5a1a", () => { for (const r of [1, .7]) { const e = oval(c[0], c[1] + 8, 168 * r, 66 * r, .17); line(x, e, 6, "#ff9a3a"); } }); x.restore(); for (let i = 0; i < 6; i++) { const u = 276 + i * 48, f = on(u, 170), z = g * (.8 + .3 * Math.sin(t * 22 + i * 2)); pin(x, f, z, 0, () => { ink(x, P("M-15 8C-22 -14 -8 -20 -8 -42C10 -30 22 -12 15 8Z"), "#ff5a1a", 5); fill(x, P("M-7 6C-10 -6 -2 -10 -2 -20C8 -12 10 -2 7 6Z"), "#ffd24a"); }); } }
        const z = soft(pops(t, .56, 3.86, .14)), b = on(132, 128); pin(x, b, z, 0, () => { const n = span(t, 1.0, 2.3) - .12 * this.eat.filter((v) => t > v).length; if (n > 0) { for (const [i, [a, c]] of [[-30, -66], [-10, -72], [12, -70], [32, -64], [-20, -84], [2, -88], [22, -82]].entries()) if (i / 7 < n) pin(x, [a, c], 1.1, i, () => this.corn(x, i)); } ink(x, P("M-48 -62H48L36 14H-36Z"), "#fff", 6.5); x.save(); x.clip(P("M-48 -62H48L36 14H-36Z")); for (const a of [-40, -12, 16, 44]) fill(x, P(`M${a - 7} -64H${a + 7}L${a * .76 + 5} 16H${a * .76 - 5}Z`), "#e0302f"); x.restore(); });
        for (let i = 0; i < 24; i++) { const v = .7 + i * .062, k = (t - v) / .62; if (k < 0 || k > 1) continue; const n = "rewqrew1234"[i % (T.full ? 11 : 7)], [u, w, d, e] = T.K[n], a = on(u + d / 2, w + e / 2); pin(x, arc2(a, [b[0] + 24 * Math.sin(i * 2.4), b[1] - 60], k, 150 + 60 * Math.sin(i * 3)), .9 + .2 * Math.sin(i), t * 8 + i, () => this.corn(x, i)); }
        for (const [i, v] of this.eat.entries()) { const k = (t - v) / .2; if (k > 0 && k < 1) pin(x, arc2([b[0], b[1] - 80], at(-41, -22), k, 50), 1.1, k * 6, () => this.corn(x, i + 1)); }
      },
    },
    // Purification Salvo: everything he has, at a fly
    purificationsalvo: {
      len: 4.2, must: 2.8, lock: .8, boom: 1.62, sit: 2.5, slap: 3.02,
      fly(t) { const f = [104 + 62 * Math.sin(t * 5.1) + 12 * Math.sin(t * 17), 96 + 44 * Math.cos(t * 6.7) + 9 * Math.cos(t * 19)]; return t > this.lock && t < this.boom ? [mix(f[0], 104, .6), mix(f[1], 96, .6)] : f; },
      act(T, t, at) { if (at(this.lock)) T.bit("ting", this.fly(t), [0, 0], .2, "#fff", .8); if (at(1.0)) { T.dip.v += 400; T.jolt.v = 160; } if (at(this.boom)) { T.jolt.v = 420; for (let i = 0; i < 9; i++) T.bit("puff", [104 + 44 * Math.sin(i * 2.1), 100 + 34 * Math.cos(i * 1.7)], [50 * Math.sin(i * 2.1), -30 + 40 * Math.cos(i * 1.7)], .75, "#fff", 2 + .5 * Math.sin(i)); } if (at(this.slap)) { T.dip.v += 500; T.jolt.v = 120; T.ear.v += 14; T.bit("ting", T.at2(-41, -76), [0, 0], .25, "#ffe27a", 1.2); } },
      pose(T, t, S) { const s = t > this.slap - .3 && t < this.slap; S.high = t > .06 && t < 1.3 || s; S.big = t < .24 || t > 1.0 && t < 1.3 ? 1 : 0; S.joy = t > 1.8 && t < 2.2; S.glance = t < 1.6 ? 1 : 0; S.dizzy = t > this.slap && t < 3.7; S.shy = t > this.sit && t < this.slap - .3; S.blink = 0; return { high: S.high, top: s ? [170, -120] : null, R: S.high ? null : t >= this.slap && t < 3.24 ? T.at2(-26, -66) : REST }; },
      over(T, x, h, S, t, R, at) {
        const land = at(-41, -100); let f = this.fly(t); if (t > this.sit - .3 && t < this.slap) f = [mix(f[0], land[0], soft(span(t, this.sit - .3, this.sit))), mix(f[1], land[1], soft(span(t, this.sit - .3, this.sit)))]; else if (t >= this.slap) { const g = t - this.slap; f = [land[0] - 60 - 190 * g + 20 * Math.sin(t * 20), land[1] - 50 - 90 * g + 16 * Math.cos(t * 17)]; }
        if (t > 1.0 && t < this.boom) for (let i = 0; i < 6; i++) { const k = span(t, 1.0 + i * .045, this.boom - (5 - i) * .02); if (k <= 0 || k >= 1) continue; const a = at(60 + 20 * i, -140), q = (s) => { const u = 1 - s, c = [a[0] - 60 + 30 * i, -160 + 20 * i], e = [104 + 18 * Math.sin(i * 2), 96 + 16 * Math.cos(i * 3)]; return [u * u * a[0] + 2 * u * s * c[0] + s * s * e[0], u * u * a[1] + 2 * u * s * c[1] + s * s * e[1]]; }, p = q(k), o = q(Math.max(0, k - .05)), w = q(Math.max(0, k - .2)); line(x, path([w, p]), 14); line(x, path([w, p]), 7, "#ffd24a"); pin(x, p, 1, Math.atan2(p[1] - o[1], p[0] - o[0]), () => { ink(x, P("M-18 -9H8L22 0L8 9H-18Z"), "#4ab8ff", 5); }); }
        if (t < this.boom) { const z = 1 + 1.2 * (1 - span(t, .2, this.lock)), c = t > this.lock ? "#ff4a3a" : "#5ac8ff"; if (t > .2) pin(x, f, z, t > this.lock ? 0 : t * 3, () => { const d = "M-38 -20V-38H-20M20 -38H38V-20M38 20V38H20M-20 38H-38V20"; line(x, P(d), 13); line(x, P(d), 6, c); }); }
        if (t < this.boom || t > 1.95) pin(x, f, t < 4.0 ? 1.15 : 0, .1 * Math.sin(t * 40), () => { const w = t > this.sit && t < this.slap ? .25 * Math.sin(t * 3) : Math.sin(t * 90) * .6; for (const m of [-1, 1]) { x.save(); x.rotate(m * (.7 + w * .5)); ink(x, oval(0, -14, 7, 13), "#e6f4ff", 3.5); x.restore(); } ink(x, oval(0, 2, 9, 11), "#3a3440", 4); for (const m of [-5, 5]) fill(x, oval(m, -6, 4.5), "#ff5a4a"); });
      },
    },
    // Warlord's Challenge: nobody else would, so left against right. Left is sore about it
    warlordschallenge: {
      len: 4.0, must: 2.8, slam: 2.2, c: () => on(214, 150),
      act(T, t, at) { if (at(.44)) { T.jolt.v = 120; T.bit("ting", [this.c()[0], this.c()[1] - 60], [0, 0], .22, "#fff", 1); } if (t > .8 && t < 2.1 && at(.8 + Math.floor((t - .8) / .3) * .3)) for (const m of [-1, 1]) T.bit("drop", T.at2(-30 + m * 80, -140), [m * 80, -90], .5, "#8fd4ff", .8); if (at(this.slam)) { T.jolt.v = 420; T.dip.v += 260; T.hop.v = -300; for (const m of [-1, 1]) T.bit("puff", on(150, 110), [m * 100, -50], .4, "#fff", 1.4); } },
      lean(t) { return t < .5 ? 0 : t < 2.04 ? .55 * Math.sin((t - .5) * 4.2) * span(t, .5, .8) + .05 * Math.sin(t * 60) : t < this.slam ? mix(.1, -1, span(t, 2.04, this.slam)) : -1; },
      pose(T, t, S) { const f = t > .3 && t < 2.56, w = t > 2.6 && t < 3.6, g = this.lean(t), c = this.c(), p = [c[0] + 84 * g, c[1] - 62 + 40 * Math.abs(g) ** 2]; S.high = t > .06 && t < .34 || w; S.big = t < .34 || w && t < 3.0 ? 1 : 0; S.cross = f; S.joy = w && t >= 3.0; S.glance = f ? g : 0; S.blink = 0; return { high: S.high, top: w ? [180 + 8 * Math.sin(t * 24), -104] : null, R: S.high ? null : f ? [p[0] + 30, p[1] - 6] : REST, L: f ? [p[0] - 30, p[1] + 2] : t >= 2.56 && t < 3.7 ? on(120, 116) : null, mouse: (m) => t > .3 && t < 3.72 ? hide(m) : m }; },
      over(T, x, h, S, t, R) {
        if (t > .4 && t < 2.56) { const p = [R.p[0] - 30, R.p[1] + 2], g = this.lean(t); pin(x, p, 1.12, .5 * g, () => { for (const m of [-1, 1]) { ink(x, P(`M${m * 2} -26C${m * 20} -36 ${m * 50} -30 ${m * 54} -4C${m * 54} 22 ${m * 30} 30 ${m * 2} 26Z`), h.mitt || h.skin, 7); line(x, P(`M${m * 4} -13H${m * 24}M${m * 4} 0H${m * 26}M${m * 4} 13H${m * 24}`), 4.5); } ink(x, P("M-20 -34C-14 -46 16 -46 20 -34C18 -24 -16 -24 -20 -34Z"), h.mitt || h.skin, 6); }); if (t < 2.1) for (const m of [-1, 1]) { const o = 6 * Math.sin(t * 40); line(x, P(`M${p[0] + m * 74} ${p[1] - 28 + o}L${p[0] + m * 88} ${p[1] - 40 + o}`), 12); line(x, P(`M${p[0] + m * 74} ${p[1] - 28 + o}L${p[0] + m * 88} ${p[1] - 40 + o}`), 5, "#ffd24a"); } }
        if (t >= 2.56 && t < 3.7) { const p = on(120, 116), z = 1 + .1 * Math.sin(t * 13), k = Math.min(1, (t - 2.56) * 8) * clamp((3.7 - t) * 8, 0, 1); pin(x, [p[0], p[1] - 4], k * z, -.1, () => { ink(x, P("M-34 -14C-34 -40 -8 -44 4 -38C28 -42 40 -22 36 0C40 26 18 38 -4 34C-28 36 -40 14 -34 -14Z"), "#e0563e", 7); fill(x, oval(-12, -20, 9, 6, -.5), "#ff9a80"); }); for (let i = 0; i < 5; i++) { const a = -Math.PI * (.12 + .19 * i), q = 54 + 7 * Math.sin(t * 13); line(x, P(`M${p[0] + q * Math.cos(a)} ${p[1] - 4 + q * Math.sin(a)}L${p[0] + (q + 13) * Math.cos(a)} ${p[1] - 4 + (q + 13) * Math.sin(a)}`), 12 * k); line(x, P(`M${p[0] + q * Math.cos(a)} ${p[1] - 4 + q * Math.sin(a)}L${p[0] + (q + 13) * Math.cos(a)} ${p[1] - 4 + (q + 13) * Math.sin(a)}`), 5 * k, "#ff8a5a"); } } // the loser's hand
      },
    },
    // Dragonstrike: the great spirit finds the warm spot every cat finds
    dragonstrike: {
      len: 4.5, must: 3.0, down: 1.62, poke: 2.9,
      act(T, t, at) { if (at(.24)) T.jolt.v = 200; if (at(this.down)) { T.jolt.v = 160; T.hop.v = -260; } if (at(this.poke)) T.jolt.v = 40; if (at(this.poke + .14)) { T.dip.v -= 500; T.ear.v += 12; for (let i = 0; i < 4; i++) T.bit("spark", [on(330, 80)[0], on(330, 80)[1] - 30], [-160, -60 - 40 * i], .35, "#8fd8ff", .8); } if (at(4.24)) for (let i = 0; i < 7; i++) T.bit("puff", on(300 + i * 32, 90), [0, -70], .4, "#bfe8ff", 1.3); },
      way(s) { // in from the right, over his head, round on the left, and down on to the keys in a coil
        const q = [[660, 150], [560, 40], [400, 34], [200, 60], [50, 60], [26, 180], [60, 310], [160, 384], [304, 365]], n = q.length - 1; if (s < n) { const i = Math.max(0, Math.min(n - 1, Math.floor(s))), f = s - i, g = (j) => q[clamp(j, 0, n)], [a, b, c, d] = [g(i - 1), g(i), g(i + 1), g(i + 2)]; return [0, 1].map((k) => .5 * (2 * b[k] + (c[k] - a[k]) * f + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * f * f + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * f ** 3)); }
        const k = s - n, a = Math.PI + k * 1.1, r = Math.max(.16, 1 - k * .082), c = on(392, 84); return [c[0] + 128 * r * Math.cos(a), c[1] + 58 * r * Math.sin(a) - 14 - k * 2.2];
      },
      pose(T, t, S) { S.high = t > .06 && t < .5; S.big = t < .5 ? 1 : 0; S.joy = t > .7 && t < 1.5; S.shy = t > this.poke + .12 && t < 3.6; S.glance = t > 1.7 && t < this.poke ? -1 : t > 3.6 ? 1 : 0; S.blink = 0; const p = on(300, 40); return { high: S.high, R: S.high ? null : t > this.poke - .16 && t < this.poke + .12 ? [p[0] - 4, p[1] + 10 - 26 * (t < this.poke - .06 ? 1 : 0)] : t > 1.5 && t < 4.3 ? T.at2(118, -6) : REST }; },
      over(T, x, h, S, t) {
        if (t < .24 || t > 4.28) return; const s = 17.6 * (t < this.down ? .52 * span(t, .24, this.down) : .52 + .48 * (1 - (1 - span(t, this.down, 2.6)) ** 2)), br = t > 2.4 ? 1.5 * Math.sin(t * 3) : 0, len = 8.6, pts = []; for (let i = 0; i <= 70; i++) { const q = s - len + len * i / 70; if (q >= 0) pts.push([...this.way(q), i / 70]); } if (pts.length < 6) return; const a = clamp((4.28 - t) / .1, 0, 1), p = pts.map(([u, v, k]) => [u, v - br * k]);
        const w = (k) => 13 + 25 * Math.min(1, k * 2.2); x.save(); x.globalAlpha = a; for (let i = 2; i < p.length; i++) { const k = pts[i][2], d = path(p.slice(i - 2, i + 1)); line(x, d, w(k) + 12); if (i > 4) { const e = path(p.slice(i - 4, i - 1)); line(x, e, w(pts[i - 2][2]), "#4aa8f0"); if (i % 4 < 2) line(x, e, w(pts[i - 2][2]) * .36, "#bfe8ff"); } } line(x, path(p.slice(-4)), w(1), "#4aa8f0");
        const e = p.at(-1), o = p.at(-4), g = t > 2.4 ? -.2 : Math.atan2(e[1] - o[1], e[0] - o[0]) + Math.PI, wake = t > this.poke && t < 3.5; pin(x, e, 1.1, g, () => { if (t <= 2.4 && Math.cos(g) < 0) x.scale(1, -1); for (const m of [0, 1]) ink(x, P(m ? "M14 -20C24 -40 40 -46 56 -44C48 -34 36 -22 28 -10Z" : "M-2 -22C4 -44 16 -54 30 -56C26 -42 20 -28 14 -16Z"), "#ffe08a", 4.5); ink(x, P("M30 -20C44 -8 44 14 28 22C6 30 -14 26 -36 24C-54 22 -56 4 -42 -2C-26 -8 -20 -28 0 -28C12 -28 22 -26 30 -20Z"), "#6abff8", 5.5); fill(x, oval(-42, 6, 3.5), INK); if (wake) { ink(x, oval(-8, -10, 8), "#ffe95a", 3.5); fill(x, oval(-10, -10, 2.8, 6), INK); line(x, P("M-20 -24L4 -18"), 5); line(x, P("M-46 18L-38 12L-30 19L-22 12L-14 19"), 4); } else if (t > 2.4) line(x, P("M-16 -8Q-8 0 0 -8"), 4.5); else ink(x, oval(-8, -10, 6.5), "#fff", 3.5); line(x, P(`M-44 10Q-62 ${20 + 4 * Math.sin(t * 6)} -74 ${8 + 5 * Math.sin(t * 5)}`), 5, "#ffe08a"); }); x.restore();
      },
    },
    // Shockwave: off it goes, and back it comes
    shockwave: {
      len: 3.7, must: 2.6, hit: .34, edge: .86, under: 1.36, land: 2.1,
      act(T, t, at) { if (at(this.hit)) { T.jolt.v = 460; T.dip.v += 400; T.hop.v = -200; } if (at(this.edge)) { T.bit("ting", on(526, 80), [0, 0], .26, "#ffe27a", 1.2); T.jolt.v = 80; } if (at(this.under)) for (let i = 0; i < 6; i++) T.bit("puff", on(BASE - 100 + i * 40, 0), [40 * (i - 2.5), -80], .4, "#fff", 1.4); if (at(this.land)) { T.jolt.v = 500; T.dip.v += 700; T.hop.v = -700; T.dizzy = 1.0; for (const m of [-1, 1]) T.bit("puff", on(BASE + m * 150, 4), [m * 150, -50], .4, "#fff", 1.7); } },
      front(t) { return t < this.edge ? mix(230, 540, span(t, this.hit, this.edge)) : mix(540, 200, span(t, this.edge, this.under)); },
      key(n, t, T) { if (t < this.hit || t > this.under) return null; const u = { r: 301, e: 363, w: 425, q: 487, 4: 301, 3: 363, 2: 425, 1: 487, a: 487, space: 370 }[n]; return { up: 46 * Math.exp(-(((u - this.front(t)) / (n === "space" ? 60 : 38)) ** 2)) }; },
      pose(T, t, S) { S.high = t > .06 && t < this.hit - .04; S.big = t < .5 ? 1 : 0; S.joy = t > .5 && t < this.edge; S.shy = t > this.edge && t < this.under; S.dizzy = t > this.land && t < 3.1; S.glance = t < this.edge ? -1 : 0; S.blink = 0; return { high: S.high, top: [176, -112], R: S.high ? null : t < this.hit + .3 ? on(256, 74) : REST }; },
      draw(T, x, h, S, t) { if (t < this.under || t > this.land) return false; const k = span(t, this.under, this.land), b = on(BASE, 0); return roam(T, x, h, { ...S, big: 1, shy: false }, [b[0], b[1] - 30 - 210 * Math.sin(Math.PI * k)], k * TAU, .74, .74); },
      over(T, x, h, S, t) { if (t < this.hit || t > this.under) return; const f = this.front(t), d = t < this.edge ? 1 : -1; for (const [o, w] of [[0, 1], [-20 * d, .7], [-36 * d, .45]]) { const a = on(f + o, 8), c = on(f + o + 16 * d, 84), e = on(f + o, 160), p = P(`M${a[0]} ${a[1]}Q${c[0]} ${c[1]} ${e[0]} ${e[1]}`); line(x, p, 17 * w); line(x, p, 8 * w, h.lit); } },
    },
    // Grav-O-Bomb 3000: put back together, mostly
    gravobomb3000: {
      len: 3.7, must: 2.6, pop: 1.2, back: 1.86, right: 3.1, c: () => on(262, 74),
      act(T, t, at) {
        if (at(.3)) { T.jolt.v = 90; T.bit("ting", this.c(), [0, 0], .3, "#e0b0ff", 1); } if (t > .45 && t < 1.15) T.dip.x = 5 * Math.sin(t * 60); if (at(this.pop)) { T.jolt.v = 420; T.dip.v += 500; T.ear.v += 14; const c = this.c(); for (let i = 0; i < 12; i++) T.bit("puff", c, [210 * Math.cos(i * .52), 130 * Math.sin(i * .52)], .5, i % 2 ? "#e0b0ff" : "#fff", 1.6); }
        if (t > 1.3 && t < 1.85 && at(1.3 + Math.floor((t - 1.3) / .13) * .13)) { const c = on(180 + 200 * ((t * 7.3) % 1), 60 + 50 * ((t * 3.1) % 1)); T.bit(Math.floor(t * 8) % 2 ? "ting" : "spark", c, [60 * Math.sin(t * 50), -70], .3, "#ffd76a", .8); T.jolt.v = 80; } if (at(this.back)) { T.jolt.v = 200; T.hop.v = -500; } if (at(2.86)) T.bit("ting", T.at2(200, -190), [90, -120], .3, "#fff", .8); if (at(this.right)) { T.jolt.v = 160; T.hop.v = -700; }
      },
      key(n, t) { const K = SETS.full, [u, v, w] = K[n], p = on(u + 28, v + 24), c = this.c(), i = Object.keys(K).indexOf(n); if (t > .42 && t < this.back) { if (t > this.pop) return { gone: true }; const k = clamp((t - .42 - i * .02) / .5, 0, 1) ** 2, a = i * 2.4 + t * 6 * k, r = (n === "space" ? 6 : 30) * k; return { dx: (c[0] + r * Math.cos(a) - p[0]) * k, up: -(c[1] + r * .7 * Math.sin(a) - p[1]) * k, spin: k * (i * 1.3 + t * 7) }; } const o = { 2: "e", e: "2" }[n]; if (o && t >= this.back && t < this.right + .16) { const [a, b] = K[o], k = 1 - clamp((t - this.right) / .16, 0, 1), d = on(a, b), e = on(u, v); return { dx: (d[0] - e[0]) * k, up: -(d[1] - e[1]) * k + 40 * Math.sin(Math.PI * k), spin: 0 }; } return null; },
      pose(T, t, S) { S.high = t > .06 && t < 1.1 || t > 2.0 && t < 3.0; S.big = t < .4 || t > 1.0 && t < 1.3 ? 1 : 0; S.joy = t > 1.4 && t < 2.1; S.shy = t > 2.2 && t < 2.8; S.blink = 0; const c = this.c(), k = clamp((t - .42) / .5, 0, 1) ** 2; return { high: S.high, top: t > 2.8 ? [200, -120] : t > 2 ? [168, -88] : [186, -96], R: S.high ? null : on(400, 48), L: t > .42 && t < 2 ? T.at2(-128, 8) : null, mouse: (m) => t > this.pop && t < this.back ? [m[0], m[1] - 900] : t < this.pop && t > .42 ? [mix(m[0], c[0] - 30, k), mix(m[1], c[1] + 8, k)] : m }; },
      over(T, x, h, S, t, R) {
        const c = this.c(); if (t > .2 && t < this.pop) { const z = Math.min(1, (t - .2) * 9) * (1 + .12 * Math.sin(t * 40)) * (t > 1.08 ? (this.pop - t) / .12 : 1); if (t > .42) for (let i = 0; i < 3; i++) { const g = 1 - ((t * 1.8 + i / 3) % 1), e = new Path2D(); e.ellipse(c[0], c[1], 40 + 130 * g, 26 + 84 * g, .17, 0, TAU); x.save(); x.globalAlpha = (1 - g) * .9; line(x, e, 10); line(x, e, 5, "#c77aff"); x.restore(); } if (z > 0) { x.save(); x.translate(...c); x.scale(z, z); glow(x, "#a24dff", () => { x.save(); x.translate(0, -4); x.rotate(t * 1.4); for (let i = 0; i < 8; i++) { x.save(); x.rotate(i * TAU / 8); ink(x, P("M-9 -28L0 -47L9 -28Z"), "#c8ced8", 5); x.restore(); } x.restore(); const e = new Path2D(); e.arc(0, -4, 32, 0, TAU); ink(x, e, "#4e5362"); }); { const g = new Path2D(); g.arc(0, -4, 21, 0, TAU); ink(x, g, "#1c1030", 4); const s = new Path2D(); for (let i = 0; i < 30; i++) { const a = i * .42 - t * 12, r = 18 - i * .58; s[i ? "lineTo" : "moveTo"](r * Math.cos(a), -4 + r * Math.sin(a)); } line(x, s, 5, "#c77aff"); } x.restore(); } }
        if (t > this.pop && t < this.back + .1) { const z = Math.min(1, (t - this.pop) * 10) * clamp((this.back + .1 - t) / .1, 0, 1); x.save(); x.translate(...on(300, 74)); x.rotate(.17); x.scale(z, z); let d = ""; for (let i = 0; i <= 12; i++) { const a = i * TAU / 12, r = 1 + .08 * Math.sin(t * 40 + i * 2); d += i ? `Q${168 * r * 1.2 * Math.cos(a - .26)} ${74 * r * 1.25 * Math.sin(a - .26)} ${150 * Math.cos(a)} ${62 * Math.sin(a)}` : `M${150} 0`; } ink(x, P(d + "Z"), "#f1ecf4"); for (const [a, b, r] of [[-70, -10, .6], [30, 14, -.5], [96, -16, .3]]) { x.save(); x.translate(a, b); x.rotate(r + .7 * Math.sin(t * 34 + a)); if (a > 0 && a < 50) { ink(x, P("M-7 34V-16H-24V-36H24V-16H7V34Z"), "#aab2be", 5); } else ink(x, P("M-7 34V-10C-24 -16 -24 -40 -8 -46V-26H8V-46C24 -40 24 -16 7 -10V34Z"), "#aab2be", 5); x.restore(); } x.restore(); }
        if (t > 2.05 && t < 3.3) { const g = t - 2.86, p = g < 0 ? [R.p[0] - 6, R.p[1] - 42] : [this.p0[0] + 170 * g, this.p0[1] - 420 * g + 900 * g * g], z = Math.min(1, (t - 2.05) * 12) * Math.min(1, rim(p[0])); if (g < 0) this.p0 = p; x.save(); x.translate(...p); x.rotate(g < 0 ? .2 : g * 14); x.scale(z * 1.25, z * 1.25); ink(x, P("M-7 -8H7V26L0 36L-7 26Z"), "#aab2be", 5); line(x, P("M-8 4L8 0M-8 14L8 10M-8 23L8 19"), 3.5); ink(x, P("M-19 -20H19V-6H-19Z"), "#c8ced8", 5); x.restore(); if (g < 0) { const e = new Path2D(); e.ellipse(R.p[0], R.p[1] - 2, 25, 22, 0, 0, TAU); ink(x, e, h.skin, 6); } }
        if (t > 2.25 && t < 2.8) bubble(x, 96, 66, Math.min(1, (t - 2.25) * 12) * clamp((2.8 - t) / .07, 0, 1), "?");
      },
    },
    // Cataclysm: that was his own keyboard
    cataclysm: {
      len: 4.0, must: 2.8, away: .3, home: 1.18, spots: [["1", 0], ["q", .05], ["2", .1], ["w", .16], ["3", .22], ["e", .28], ["4", .34], ["r", .4]],
      act(T, t, at) {
        if (at(.3)) { T.jolt.v = 260; for (const m of [-1, 1]) T.bit("puff", on(BASE + m * 150, 10), [m * 160, -50], .4, "#fff", 1.5); } for (const [n, d] of this.spots) if (at(.56 + d)) { T.jolt.v = 90; T.bit("spark", T.onKey(n), [0, -160], .3, "#ffd23a", 1); }
        if (at(this.home)) { T.jolt.v = 420; T.dip.v += 700; T.hop.v = -600; for (const m of [-1, 1]) T.bit("puff", on(BASE + m * 150, 8), [m * 150, -50], .36, "#fff", 1.5); } if (at(1.74)) T.dip.v -= 300; if (t > 1.95 && t < 2.2) T.dip.x = 14; if (t > 2.72 && t < 3.3 && at(2.72 + Math.floor((t - 2.72) / .05) * .05)) { const i = Math.floor((t - 2.72) / .05), c = T.onKey(this.spots[i % 8][0]); T.bit("puff", [c[0] + 14 * Math.sin(i * 3), c[1] - 6], [0, -20], .5, "#fff", 1.3); } if (at(3.4)) T.jolt.v = 60;
      },
      pose(T, t, S) { S.high = t > .06 && t < .3 || t > 2.46 && t < 3.44; S.big = t < .3 || t > 1.94 && t < 2.22 ? 1 : 0; S.shy = t > 1.3 && t < 1.74 || t > 2.24 && t < 2.7; S.joy = t > 3.0 && t < 3.8; S.blink = 0; return { high: S.high, top: t < 1 ? [186, -110] : [150, -92], R: S.high ? null : on(420, 20) }; },
      draw(T, x, h, S, t) {
        if (t < this.away || t >= this.home) return false; const k = (t - this.away) / (this.home - this.away), p = [mix(720, -120, k), 178 - 50 * Math.sin(Math.PI * k)], f = 1 + .3 * Math.sin(t * 34); T.free(x, h, { ...S, high: false, highL: false, big: 1, shy: false, joy: false, blink: 0, bored: 0, tail: 1.6 * Math.sin(t * 26) }, p, -.12, .52, .52 * (1 + .03 * f), [[[-100, -30], [-150, 30], -6], [[104, -30], [150, 30], 10]]); x.save(); x.globalCompositeOperation = "destination-out"; for (const [a, b] of [[0, 52], [W, W - 52]]) { const g = x.createLinearGradient(a, 0, b, 0); g.addColorStop(0, "#000"); g.addColorStop(.1, "#000"); g.addColorStop(1, "rgba(0,0,0,0)"); x.fillStyle = g; x.fillRect(Math.min(a, b), -40, 52, H + 80); } x.restore(); T.desk(x, h); T.mousePic(x, on(PAD[0] + 90, PAD[1] + 70), h);
        if (t > .5 && t < 1.06) { const q = [p[0] - 38, p[1] + 26], e = [p[0] - 90, 330]; if (q[0] > 60) { breath(x, q, e, t); } }
         this.fires(T, x, t); return true;
      },
      fires(T, x, t) { for (const [n, d] of this.spots) { const g = clamp((t - .56 - d) * 8, 0, 1) * (t > 2.72 ? clamp(1 - (t - 2.72 - d * 1.3) * 6, 0, 1) : 1); if (g <= 0) continue; const c = T.onKey(n), b = t > 2.0 && t < 3 ? 1 + .75 * clamp((t - 2.0) * 7, 0, 1) : 1; x.save(); x.translate(c[0], c[1] - 4); HEROES.ragnaros.flame(x, .46 * g * b * (1 + .12 * Math.sin(t * 23 + d * 40))); x.restore(); } },
      over(T, x, h, S, t, R, at) {
        this.fires(T, x, t); if (t > 1.94 && t < 2.22) { const m = at(-41, 0), g = clamp((t - 1.94) / .08, 0, 1), e = T.onKey("3"); breath(x, [m[0], m[1] - 6], [mix(m[0], e[0], g), mix(m[1], e[1], g)], t); }
        if (t > 2.46 && t < 3.4) { const z = Math.min(1, (t - 2.46) * 10) * clamp((3.4 - t) / .06, 0, 1), p = [R.p[0] - 10, R.p[1] + 2]; x.save(); x.translate(...p); x.scale(z, z); x.rotate(-.12); const b = new Path2D(); b.roundRect(-21, -42, 42, 84, 14); ink(x, b, "#e0302a"); line(x, P("M-12 0H12"), 16, "#fff"); ink(x, P("M-12 -54H12V-40H-12Z"), "#5a5f6a", 5); line(x, P("M-8 -52C-34 -66 -52 -50 -56 -26"), 13); line(x, P("M-8 -52C-34 -66 -52 -50 -56 -26"), 5.5, "#5a5f6a"); ink(x, P("M-64 -28H-46L-42 -6H-70Z"), "#3a3642", 5); x.restore(); const e = new Path2D(); e.ellipse(R.p[0] + 4, R.p[1] + 10, 26, 21, 0, 0, TAU); ink(x, e, h.skin, 6); if (t > 2.72 && t < 3.3) { const a = [p[0] - 58, p[1] + 6], c = T.onKey(this.spots[Math.floor((t - 2.72) / .05) % 8][0]), d = P(`M${a}Q${(a[0] + c[0]) / 2} ${a[1] - 10} ${c}`); line(x, d, 26); line(x, d, 15, "#f4fbff"); } }
      },
    },
    // Bunny Hop: it is catching
    bunnyhop: {
      len: 3.5, must: 2.3, hop: .36, t0: .3, n: 4,
      y(t) { const g = (t - this.t0) / this.hop; return g < 0 || g > this.n ? 0 : Math.sin(Math.PI * (g % 1)); },
      act(T, t, at) { for (let i = 1; i <= this.n; i++) if (at(this.t0 + i * this.hop)) { T.jolt.v = 330; T.dip.v += 420; T.hop.v = -700; for (const m of [-222, 170]) T.bit("puff", on(BASE + m, 8), [m * .7, -40], .28, "#fff", 1.1); } for (const v of [2.36, 2.52, 2.68]) if (at(v)) { const c = on(PAD[0] + 90, PAD[1] + 50); T.bit("spark", [c[0] + 40, c[1] - 10], [60, -90], .3, "#ff8a2a", .7); T.jolt.v = 30; } if (at(3.1)) for (let i = 0; i < 5; i++) T.bit("puff", on(PAD[0] + 90, PAD[1] + 30), [70 * Math.cos(i * 1.26), 50 * Math.sin(i * 1.26)], .3, "#fff", .8); },
      key(n, t) { const g = (t - this.t0) / this.hop, i = Object.keys(SETS.full).indexOf(n); return g < 1 || g > this.n + .6 ? null : { dx: 0, up: 26 * Math.abs(Math.sin(Math.PI * (g % 1))) * (.6 + .4 * Math.sin(i * 3)), spin: .1 * Math.sin(i * 4) * Math.sin(Math.PI * (g % 1)) }; },
      pose(T, t, S) { const e = this.t0 + this.n * this.hop, c = on(PAD[0] + 90, PAD[1] + 70); S.high = t > .06 && t < this.t0; S.big = t < .3 ? 1 : 0; S.joy = t > e; S.blink = 0; const k = clamp((t - 1.95) / .2, 0, 1); return { high: S.high, top: [184, -100], R: S.high ? null : t > 1.9 && t < 3.0 ? [mix(on(400, 48)[0], c[0] + 104, k), mix(on(400, 48)[1], c[1] - 14, k)] : on(400, 48), L: t > .2 && t < 3.3 ? T.at2(-132, 8) : null, mouse: (m) => t > .3 && t < 3.2 ? [m[0], m[1] - 900] : m }; },
      bun(T, x, h, t) { const c = on(PAD[0] + 90, PAD[1] + 70), y = 58 * this.y(t - .06), z = Math.min(1, (t - .3) * 9), w = .16 * Math.sin(t * 9), eat = t > 2.3 && t < 2.85, e = clamp((3.1 - t) / .06, 0, 1), sq = eat ? 1 + .05 * Math.sin(t * 50) : 1; x.save(); x.translate(c[0], c[1] - y); if (y > 2) { x.save(); x.globalAlpha = .25; const s = new Path2D(); s.ellipse(0, y + 22, 30, 11, .17, 0, TAU); fill(x, s, INK); x.restore(); } for (const m of [-1, 1]) turn(x, m * 11, -24, m * .22 + w * m + (y > 2 ? .2 * m : 0), () => { x.scale(z * e, z * e); ink(x, P("M-9 6C-15 -24 -10 -50 0 -56C10 -50 15 -24 9 6Z"), "#fff", 5.5); fill(x, P("M-4 0C-7 -20 -4 -38 0 -43C4 -38 7 -20 4 0Z"), "#ff9ac8"); }); { const s = new Path2D(); s.arc(-20, 24, 11 * z * e, 0, TAU); if (e > 0) ink(x, s, "#fff", 5); } x.scale(1 / sq, sq); T.mousePic(x, [0, 0], h); if (e > 0) { for (const m of [-1, 1]) { const o = new Path2D(); o.arc(m * 9, 4, 3.6, 0, TAU); fill(x, o, INK); } fill(x, P("M-4 11H4L0 16Z"), "#ff6aa8"); } x.restore(); },
      draw(T, x, h, S, t) {
        const g = (t - this.t0) / this.hop; if (g < 0 || g >= this.n) return false; const y = this.y(t), b = on(BASE, 0), sq = 1 - .1 * Math.max(0, 1 - y * 4);
        x.save(); x.beginPath(); x.moveTo(0, 0); x.lineTo(W, 0); x.lineTo(W, A[1] + (W - A[0]) * U[1] / U[0]); x.lineTo(0, A[1] - A[0] * U[1] / U[0]); x.clip(); T.free(x, h, { ...S, high: false, highL: false, joy: y > .3, big: 0, shy: false, blink: 0, bored: 0, ear: (g % 1 < .5 ? -1 : 1) * .7 * y }, [b[0], b[1] + 34 - 62 * y], .04 * Math.sin(g * Math.PI), .98 / sq, sq, [[[-104, -30], [-176, -70 - 40 * y], 10], [[104, -30], [176, -70 - 40 * y], -10]]); x.restore(); T.desk(x, h); this.bun(T, x, h, t); return true;
      },
      over(T, x, h, S, t, R) {
        if (t > .3 && t < 3.2) this.bun(T, x, h, t); if (t > 1.92 && t < 2.96) { const b = [2.36, 2.52, 2.68].filter((v) => v < t).length, z = Math.min(1, (t - 1.92) * 12), l = 62 - b * 17; x.save(); x.translate(R.p[0] - 6, R.p[1] + 4); x.rotate(.12); x.scale(z, z); for (const m of [-10, 0, 10]) line(x, P(`M8 0Q26 ${m} 38 ${m * 1.6 - 4}`), 12); for (const m of [-10, 0, 10]) line(x, P(`M8 0Q26 ${m} 38 ${m * 1.6 - 4}`), 5.5, "#4fae4a"); if (l > 12) { ink(x, P(`M10 -15C-10 -18 ${-l + 14} -12 ${-l} ${b ? -8 : 0}${b ? "V9" : ""}C${-l + 14} 12 -10 18 10 15Z`), "#ff8a2a", 5.5); line(x, P("M-4 -12V-3M-16 11V3"), 4, "#c25a12"); } x.restore(); const e = new Path2D(); e.ellipse(R.p[0] + 4, R.p[1], 24, 21, 0, 0, TAU); ink(x, e, "#fff", 6); }
      },
    },
    // Void Eruption: the void would like a turn
    voideruption: {
      len: 3.6, must: 2.3, c: () => on(118, 118),
      act(T, t, at) { if (at(.3)) { T.jolt.v = 200; T.dip.v -= 200; for (let i = 0; i < 7; i++) T.bit("spark", [this.c()[0] + 78 * Math.cos(i * .9), this.c()[1] + 46 * Math.sin(i * .9)], [130 * Math.cos(i * .9), 90 * Math.sin(i * .9) - 60], .4, "#a46aff", .8); } for (const v of [2.02, 2.24, 2.46]) if (at(v)) { T.dip.v += 170; T.ear.v += 5; } if (at(2.5)) T.bit("spark", T.at2(30, -190), [30, -90], .5, "#ff8ac8", 1); if (at(3.3)) T.jolt.v = 60; },
      tip(T, t, at) { const c = this.c(), g = clamp((t - .4) / .24, 0, 1), up = [c[0] + 6 + 46 * Math.sin((t - .6) * 5.2), c[1] - 122 + 18 * Math.sin((t - .6) * 10.4)], h = at(-92, -190 + (t > 1.95 && t < 2.6 ? 16 * Math.max(0, Math.sin((t - 1.95) * 28.5)) : 0)), k = clamp((t - 1.6) / .32, 0, 1) * clamp((3.0 - t) / .3, 0, 1), s = k * k * (3 - 2 * k), o = clamp((3.34 - t) / .2, 0, 1); return [mix(c[0], mix(up[0], h[0], s), g * o), mix(c[1], mix(up[1], h[1], s), g * o)]; },
      pose(T, t, S) { S.high = t > .06 && t < .6; S.big = t < .4 ? 1 : 0; S.joy = t > 1.96 && t < 2.8; S.blink = 0; S.glance = t > .6 && t < 1.9 ? 1 : 0; const m1 = t > .46 && t < 1.62; return { high: S.high, top: [186, -100], R: S.high ? null : on(400, 48), L: t > .2 && t < 3.44 ? T.at2(-126, 8) : null, mouse: (m) => m1 ? [m[0], m[1] - 900] : t >= 1.62 && t < 1.78 ? [m[0], m[1] - 160 * (1 - ((t - 1.62) / .16) ** 2)] : m }; },
      over(T, x, h, S, t, R, at) {
        const z = clamp((t - .14) / .2, 0, 1) * clamp((3.5 - t) / .12, 0, 1); if (z <= 0) return; const c = this.c();
        x.save(); x.translate(...c); x.rotate(.17); x.scale(z, z); glow(x, "#7a5aff", () => { const e = new Path2D(); e.ellipse(0, 0, 62, 34, 0, 0, TAU); ink(x, e, "#8f7aff"); const i = new Path2D(); i.ellipse(0, 1, 48, 24, 0, 0, TAU); fill(x, i, "#0c0818"); }); line(x, P("M-34 -4Q0 -26 32 -8"), 4, "#5a3ad0"); x.restore();
        if (t > .4 && t < 3.34) { const p = this.tip(T, t, at), n = 22, B = [[c[0], c[1] + 2], [c[0] - 46, mix(c[1], p[1], .45)], [p[0] - (p[1] < c[1] - 150 ? 90 : 60), p[1] - 8], p], Q = (s) => { const i = 1 - s; return [0, 1].map((k) => i * i * i * B[0][k] + 3 * i * i * s * B[1][k] + 3 * i * s * s * B[2][k] + s * s * s * B[3][k]); }, L = [], Rr = []; for (let i = 0; i <= n; i++) { const s = i / n, a = Q(s), b = Q(Math.min(1, s + .01)), a2 = Q(Math.max(0, s - .01)), d = [b[0] - a2[0], b[1] - a2[1]], l = Math.hypot(...d) || 1, w = mix(23, 11, s) + (i > n - 2 ? 3 : 0); L.push([a[0] - d[1] / l * w, a[1] + d[0] / l * w]); Rr.unshift([a[0] + d[1] / l * w, a[1] - d[0] / l * w]); } x.save(); x.beginPath(); x.rect(0, 0, W, c[1] + 6); x.clip(); const cap = new Path2D(); cap.arc(p[0], p[1], 13, 0, TAU); line(x, cap, LW * 2); line(x, path([...L, ...Rr], true), LW * 2); fill(x, path([...L, ...Rr], true), "#6a3ad8"); fill(x, cap, "#6a3ad8"); for (let i = 1; i < 9; i++) { const s = i / 9, a = Q(s), l = L[Math.round(s * n)], e = new Path2D(), q = [mix(a[0], l[0], -.5), mix(a[1], l[1], -.5)]; e.arc(q[0], q[1], mix(5.5, 3, s), 0, TAU); fill(x, e, "#d9b8ff"); } x.restore();
          if (t > .46 && t < 1.62) { T.mousePic(x, [p[0] + 4, p[1] - 6], h); const d = P(`M${p[0] - 26} ${p[1] + 8}Q${p[0] + 4} ${p[1] + 22} ${p[0] + 32} ${p[1] + 2}`); line(x, d, 24); line(x, d, 12, "#6a3ad8"); } }
      },
    },
    // Jug of 1,000 Cups: seven will do
    jugof1000cups: {
      len: 3.8, must: 2.6, at: [.34, .56, .76, .94, 1.1, 1.26, 1.4], fall: 2.78, c: () => on(132, 108),
      act(T, t, at) { for (const v of this.at) if (at(v + .14)) { T.jolt.v = 50; T.dip.v += 60; } if (at(1.56)) T.dip.v -= 220; if (at(2.7)) T.bit("ting", [this.c()[0] + this.sway(2.7) * 7, this.c()[1] - 186], [0, 0], .24, "#fff", .7); if (at(this.fall)) { T.ear.v += 12; } for (const [i, v] of [3.1, 3.16, 3.22, 3.3].entries()) if (at(v)) { T.jolt.v = 200; T.bit(i % 2 ? "puff" : "shard", on(60 + i * 60, 120), [60 - 50 * i, -110], .4, "#fff", .9); } },
      sway(t) { return t < 1.5 ? 1.4 * Math.sin(t * 9) : t < 2.3 ? 3.4 * Math.sin(t * 8) * (1 - .8 * clamp((t - 1.9) / .4, 0, 1)) : t < this.fall ? .5 * Math.sin(t * 8) : 0; },
      cup(x, r, z = 1) { x.save(); x.rotate(r); x.scale(z, z); ink(x, P("M-24 -16H24C23 8 14 17 9 19H-9C-14 17 -23 8 -24 -16Z"), "#f4f8ff", 5.5); line(x, P("M-20 -5Q0 1 20 -5"), 5, "#4a8ae0"); x.restore(); },
      pose(T, t, S) { const pour = t < 1.56; S.high = t > .06 && t < 1.62; S.gone = S.high; S.big = t < .3 ? 1 : 0; S.joy = t > .4 && t < 1.5 || t > 2.3 && t < 2.6; S.shy = t > 1.62 && t < 2.24 || t > this.fall && t < 3.5; S.blink = t > 2.24 && t < 2.3 ? 1 : 0; return { high: S.high, top: [158 + 8 * Math.sin(t * 28) * (pour ? 1 : 0), -106], R: S.high ? null : on(400, 48), L: t > .2 && t < 3.7 ? T.at2(-128, 8) : null, mouse: (m) => t > .2 && t < 3.66 ? [m[0], m[1] - 900] : m }; },
      over(T, x, h, S, t, R) {
        const c = this.c(), s = this.sway(t);
        if (t > .1 && t < 1.62) { const z = Math.min(1, (t - .1) * 12) * clamp((1.62 - t) / .06, 0, 1); x.save(); x.translate(R.p[0] - 24, R.p[1] - 20); x.rotate(-.7 + .12 * Math.sin(t * 28)); x.scale(z * 1.1, z * 1.1); line(x, P("M26 -8C48 -6 44 28 20 26"), 14); line(x, P("M26 -8C48 -6 44 28 20 26"), 6, "#b56a3a"); ink(x, P("M-20 -44H20L16 -28C36 -14 38 22 24 38H-24C-38 22 -36 -14 -16 -28Z"), "#c9804a"); line(x, P("M-30 4Q0 14 30 4"), 8, "#4aa87a"); ink(x, P("M-25 -52H25V-40H-25Z"), "#a8622f", 5); x.restore(); const e = new Path2D(); e.ellipse(R.p[0] + 4, R.p[1] + 4, 25, 21, 0, 0, TAU); ink(x, e, h.mitt, 6); }
        this.at.forEach((v, i) => { if (t < v || t > 3.62) return; const f = clamp((t - v) / .14, 0, 1), y0 = c[1] - 10 - i * 25, g = t - this.fall - (6 - i) * .012; let p, r = 0; if (g > 0) { const w = (i - 1.5) * 34 + 26, q = clamp(g / .42, 0, 1); p = [c[0] + s * i + w * q, mix(y0, c[1] + 10 * Math.sin(i * 2), q * q) - (g > .42 ? 26 * Math.abs(Math.sin((g - .42) * 13)) * Math.exp(-(g - .42) * 6) : 0)]; r = (i % 2 ? 1 : -1) * q * (1.2 + i * .4); } else p = [mix(R.p[0] - 60, c[0] + s * i, f), mix(R.p[1] - 40, y0, f) - 60 * Math.sin(Math.PI * f)]; x.save(); x.translate(Math.max(34, p[0]), p[1]); this.cup(x, r + (f < 1 ? 6.28 * f : s * .012 * i), clamp((3.62 - t) / .06, 0, 1)); x.restore(); });
        if (t > 1.8 && t < 3.3) { const k = clamp((t - 1.8) / .9, 0, 1), g = Math.max(0, t - this.fall), p = [c[0] + 34 * Math.sin(k * 9) * (1 - k) + 60 * g, mix(-20, c[1] - 186, k) + 250 * g * g + 40 * g]; x.save(); x.translate(p[0], p[1]); x.rotate(.5 * Math.cos(k * 9) * (1 - k * .4)); x.scale(clamp((3.3 - t) / .1, 0, 1), clamp((3.3 - t) / .1, 0, 1)); ink(x, P("M-28 6C-20 -16 10 -20 30 -8C18 8 -8 14 -28 6Z"), "#fff", 5); line(x, P("M-36 9C-16 2 4 -2 20 -6"), 4, "#8fa0b8"); x.restore(); }
      },
    },
    // Temporal Loop: she will get it right if it takes all day
    temporalloop: {
      len: 3.9, must: 2.75, drops: [[.36, 0], [1.3, 0], [2.2, 1]], land: .26, rew: [[.88, 1.22], [1.8, 2.12]],
      act(T, t, at) { for (const [v, ok] of this.drops) if (at(v + this.land)) { T.jolt.v = ok ? 60 : 130; if (ok) { T.bit("ting", on(398, 40), [0, 0], .35, "#fff", 1.1); T.ear.v += 6; } else for (let i = 0; i < 6; i++) T.bit("spark", on(398, 74), [120 * Math.cos(i), -120 - 30 * (i % 3)], .4, "#c98a4a", .7); } for (const [a, b] of this.rew) if (at(a) || at(b)) T.jolt.v = 40; if (at(3.1)) { T.dip.v += 120; for (let i = 0; i < 4; i++) T.bit("spark", T.at2(-30, -30), [60 * Math.cos(i * 1.6), 60], .3, "#c98a4a", .6); } },
      pose(T, t, S) {
        const back = this.rew.some(([a, b]) => t >= a && t < b), win = t > 2.2 + this.land, sad = !back && this.drops.some(([v, ok]) => !ok && t > v + .1 && t < v + .56); S.gone = true; S.big = t < .2 ? 1 : 0; S.shy = sad; S.joy = win && t < 3.6 && !(t > 3.0 && t < 3.16); S.blink = back ? 1 : 0; if (back) T.lean.x = -.2 * Math.sin(t * 40);
        const swoop = t > 2.22; S.high = !swoop && t > .06; const k = clamp((t - 2.22) / .14, 0, 1), bite = clamp((t - 2.86) / .16, 0, 1) * clamp((3.4 - t) / .16, 0, 1), a = on(398, 66), m = T.at2(28, -2); return { high: S.high, top: [154, -104], R: S.high ? null : swoop && t < 3.6 ? [mix(mix(T.at2(154, -104)[0], a[0], k), m[0], bite), mix(mix(T.at2(154, -104)[1], a[1], k), m[1], bite)] : on(400, 48) };
      },
      cookie(x, z, b) { x.save(); x.scale(z, z); const e = new Path2D(); e.arc(0, 0, 25, 0, TAU); x.save(); if (b) { x.beginPath(); x.rect(-60, -60, 120, 120); x.arc(-24, -8, 17, 0, TAU, true); x.clip("evenodd"); } ink(x, e, "#d99a52", 6); for (const [p, q] of [[-8, -10], [10, -6], [-2, 9], [14, 11], [-14, 4]]) { const c = new Path2D(); c.arc(p, q, 4, 0, TAU); fill(x, c, "#5a3420"); } x.restore(); if (b) { const c = new Path2D(); c.arc(-24, -8, 17, -1.1, 1.75); line(x, c, 5); } x.restore(); },
      crumbs(x, p) { x.save(); x.translate(...p); for (const [a, b, r, s] of [[-24, 2, .4, 1], [6, 10, -.6, 1.1], [30, -4, 1.2, .8], [-4, -12, 2, .7]]) { x.save(); x.translate(a, b); x.rotate(r); x.scale(s, s); ink(x, P("M-14 8L-10 -10L4 -14L14 0L4 12Z"), "#d99a52", 5); fill(x, P("M-4 0a4 4 0 1 0 8 0a4 4 0 1 0 -8 0"), "#5a3420"); x.restore(); } x.restore(); },
      over(T, x, h, S, t, R, at) {
        const hand = at(154, -104), a = [hand[0] - 22, hand[1] - 24], fl = on(398, 74), rw = this.rew.find(([p, q]) => t >= p && t < q);
        const T2 = rw ? mix(this.drops[this.rew.indexOf(rw)][0] + .5, this.drops[this.rew.indexOf(rw)][0] - .05, (t - rw[0]) / (rw[1] - rw[0])) : t, D = this.drops.filter(([v]) => T2 >= v).pop(), i = this.drops.indexOf(D), last = i === 2;
        if (t > .1 && t < 3.62) { if (!D || rw && T2 < this.drops[this.rew.indexOf(rw)][0] || (i >= 0 && !rw && i < 2 && t >= this.rew[i][1])) { x.save(); x.translate(...a); this.cookie(x, Math.min(1, (t - .1) * 12)); x.restore(); }
          else { const f = clamp((T2 - D[0]) / this.land, 0, 1); if (last && f >= 1) { const p = [R.p[0] - 22, R.p[1] - 20]; x.save(); x.translate(...p); const z = clamp((3.62 - t) / .06, 0, 1); x.scale(z, z); if (t < 3.6) { x.save(); x.translate(0, -16); this.cookie(x, 1, t > 3.08); x.restore(); } ink(x, P("M-46 -2H46C40 14 22 20 0 20C-22 20 -40 14 -46 -2Z"), "#eaf4ff", 5.5); line(x, P("M-32 6H32"), 4, "#8fb4e0"); x.restore(); } else if (f < 1) { x.save(); x.translate(mix(a[0], last ? fl[0] - 22 : fl[0], f), mix(a[1], last ? fl[1] - 60 : fl[1], f * f)); x.rotate(f * 2); this.cookie(x, 1); x.restore(); if (last) { x.save(); x.translate(R.p[0] - 22, R.p[1] - 20); ink(x, P("M-46 -2H46C40 14 22 20 0 20C-22 20 -40 14 -46 -2Z"), "#eaf4ff", 5.5); x.restore(); } } else this.crumbs(x, fl); }
          const e = new Path2D(); e.ellipse(R.p[0], R.p[1], 24, 21, 0, 0, TAU); ink(x, e, h.skin, 6); }
        if (rw) { const z = 1 + .06 * Math.sin(t * 60); x.save(); x.translate(86, 60); x.scale(z, z); for (const m of [0, 34]) ink(x, P(`M${m - 34} 0L${m} -26V26Z`), "#ffd24a", 6); x.restore(); for (let k = 0; k < 4; k++) { const y = (k * 137 + t * 900) % H; x.save(); x.globalCompositeOperation = "source-atop"; x.fillStyle = "rgba(255,255,255,.4)"; x.fillRect(0, y, W, 14); x.restore(); } }
      },
    },
    // Lamb to the Slaughter: it looked at him
    lambtotheslaughter: {
      len: 3.7, must: 2.5, c: () => on(126, 104),
      act(T, t, at) { if (at(.26)) { T.jolt.v = 170; for (let i = 0; i < 7; i++) T.bit("puff", this.c(), [120 * Math.cos(i * .9), 80 * Math.sin(i * .9)], .34, "#fff", 1.2); } if (t > 1.2 && t < 1.66) { T.dip.x = 3 * Math.sin(t * 80); } if (at(1.72)) T.dip.v += 180; for (const v of [2.2, 2.5, 2.8]) if (at(v)) T.dip.v += 80; },
      pose(T, t, S) { const c = this.c(), pat = t > 1.98 && t < 3.3, k = clamp((t - 1.84) / .18, 0, 1); S.high = t > .06 && t < 1.8; S.gone = S.high; S.big = t < 1.0 ? 1 : 0; S.shy = t > 1.16 && t < 1.8; S.sad = S.shy; S.joy = t > 1.96 && t < 3.4; S.blink = 0; const a = on(400, 48), b = [c[0] - 2, c[1] - 62 + (pat ? 9 * Math.sin(t * 13) : 0)], l0 = T.at2(-130, 8); return { high: S.high, top: t < 1.16 ? [180, -128] : t < 1.7 ? [180, -128 + 3 * Math.sin(t * 90)] : [178, -128 + 60 * clamp((t - 1.7) / .1, 0, 1)], R: S.high ? null : a, L: t > .2 && t < 3.6 ? (t < 3.36 ? [mix(l0[0], b[0], k), mix(l0[1], b[1], k)] : l0) : null, mouse: (m) => t > .24 && t < 3.56 ? [m[0], m[1] - 900] : m }; },
      lamb(x, t, S) { const w = t > 1.98 && t < 3.3 ? Math.sin(t * 13) : 0; for (const m of [-20, -4, 14, 28]) line(x, P(`M${m} 24V40`), 13); for (const m of [-20, -4, 14, 28]) line(x, P(`M${m} 24V38`), 5, "#5a4a52"); x.save(); x.scale(1 + .02 * w, 1 - .03 * w); ink(x, P("M-34 22C-54 20 -54 -6 -36 -8C-38 -30 -10 -38 2 -26C14 -40 40 -34 40 -14C60 -12 60 16 42 20C36 34 12 34 4 26C-6 36 -28 34 -34 22Z"), "#fff"); line(x, P("M10 -8Q18 -14 24 -6M22 10Q30 4 36 10"), 4.5, "#cfd3de"); x.translate(-30, -20 + 2 * w); for (const m of [-1, 1]) turn(x, m * 19, -4, m * (.5 + .1 * w), () => ink(x, P(`M0 -6C${m * 18} -10 ${m * 26} 0 ${m * 24} 8C${m * 12} 10 0 8 0 6Z`), "#e8c4b8", 4.5)); ink(x, P("M-20 -8C-20 -26 20 -26 20 -8C20 12 10 24 0 24C-10 24 -20 12 -20 -8Z"), "#f6dcd0", 5.5); ink(x, P("M-18 -14C-26 -22 -14 -34 -6 -28C0 -38 14 -34 14 -26C24 -26 24 -14 16 -12C8 -18 -8 -18 -18 -14Z"), "#fff", 4.5); if (w || t > 2) for (const m of [-8, 8]) line(x, P(`M${m - 5} 1Q${m} -6 ${m + 5} 1`), 4.5); else { const r = t > .9 ? 6.4 : 4.5; for (const m of [-9.5, 9.5]) { const e = new Path2D(); e.arc(m, -1, r, 0, TAU); fill(x, e, INK); const g = new Path2D(); g.arc(m + 2, -4, r * .4, 0, TAU); fill(x, g, "#fff"); } } line(x, P("M-4 13Q0 17 4 13"), 3.5); x.restore(); },
      over(T, x, h, S, t, R) {
        const c = this.c(); if (t > .26 && t < 3.56) { const z = Math.min(1, (t - .26) * 10) * clamp((3.56 - t) / .06, 0, 1), p = [c[0] + 74, c[1] - 4]; x.save(); x.translate(...p); x.scale(z, z); ink(x, P("M-7 26V-26H7V26Z"), "#6b4a34", 5); x.restore(); if (t < 2.0) for (let i = 0; i < 4; i++) { const q = i / 4 + .12, e = new Path2D(); e.ellipse(mix(p[0], c[0] - 6, q), mix(p[1] - 4, c[1] + 6, q) + 12 * Math.sin(q * 3.1), 8, 5.5, i % 2 ? .9 : -.2, 0, TAU); line(x, e, 8.5); line(x, e, 3.5, "#aab2be"); } x.save(); x.translate(c[0] - 8, c[1] - 12); x.scale(z * 1.12, z * 1.12); this.lamb(x, t, S); x.restore(); if (t > 2 && t < 3.36) { const e = new Path2D(); e.ellipse(c[0] - 2, c[1] - 54 + 9 * Math.sin(t * 13), 27, 19, .1, 0, TAU); ink(x, e, h.skin, 6); } if (t > .95 && t < 1.9) { const g = 1 + .2 * Math.sin(t * 12); for (const [a, b] of [[-74, -56], [6, -84]]) { x.save(); x.translate(c[0] + a, c[1] + b); x.scale(.5 * g, .5 * g); ink(x, star(24, 4, .28), "#fff6c9", 9); x.restore(); } } }
        if (t > .1 && t < 1.8) { const z = Math.min(1, (t - .1) * 12) * clamp((1.8 - t) / .05, 0, 1); x.save(); x.translate(R.p[0], R.p[1] - 8); x.rotate(t < 1.7 ? -.25 : .5); x.scale(z, z); line(x, P("M0 30V-16"), 20); line(x, P("M0 30V-16"), 9, "#6b4a34"); ink(x, P("M-50 -72C-30 -80 6 -80 14 -76V-14H-44C-54 -30 -56 -54 -50 -72Z"), "#c9ced8"); line(x, P("M-48 -66C-52 -48 -50 -32 -42 -20"), 6, "#fff"); const o = new Path2D(); o.arc(0, -62, 5, 0, TAU); fill(x, o, INK); x.restore(); const e = new Path2D(); e.ellipse(R.p[0], R.p[1] + 4, 26, 22, 0, 0, TAU); ink(x, e, h.skin, 6); }
        for (const v of [2.1, 2.4, 2.7, 3.0]) { const g = (t - v) / .7; if (g > 0 && g < 1) { x.save(); x.translate(c[0] - 40 + 30 * Math.sin(v * 9) + 8 * Math.sin(g * 9), c[1] - 70 - 70 * g); const z = Math.min(1, g * 6) * clamp((1 - g) * 4, 0, 1); x.scale(z, z); ink(x, P("M0 16C-26 -2 -18 -22 -6 -20C-2 -20 0 -16 0 -13C0 -16 2 -20 6 -20C18 -22 26 -2 0 16Z"), "#ff6a8a", 5); x.restore(); } }
      },
    },
    // Sulfuras Smash: nobody told the sprinklers
    sulfurassmash: {
      len: 4.0, must: 2.9, hit: .5, rain: [1.02, 2.34], lit: 2.86, c: () => on(300, 70),
      act(T, t, at) { const c = this.c(); if (at(this.hit)) { T.jolt.v = 560; T.dip.v += 800; T.hop.v = -1100; T.tail.v += 9; for (let i = 0; i < 12; i++) T.bit(i % 2 ? "spark" : "puff", c, [270 * Math.cos(i * .52), 170 * Math.sin(i * .52)], .42, i % 2 ? "#ffd23a" : "#ff9a5a", 1.4); } if (t > 1.2 && t < 2.6 && at(1.2 + Math.floor((t - 1.2) / .12) * .12)) T.bit("puff", T.at2(-120 + 230 * ((t * 5.7) % 1), -150 - 30 * ((t * 3.3) % 1)), [10, -110], .6, "#fff", 1.1); if (at(1.3)) T.ear.v -= 6; if (t > 2.5 && t < this.lit) T.dip.x = 12 + 4 * Math.sin(t * 90); if (at(this.lit)) { T.dip.v -= 700; T.jolt.v = 220; T.tail.v += 8; for (let i = 0; i < 9; i++) T.bit("spark", T.at2(-20 + 120 * Math.cos(i * .7), -90 + 80 * Math.sin(i * .7)), [180 * Math.cos(i * .7), 150 * Math.sin(i * .7) - 60], .42, "#ffc02a", 1.2); } },
      key(n, t) { const g = (t - this.hit) / .34, i = Object.keys(SETS.full).indexOf(n); return g > 0 && g < 1 ? { dx: 0, up: (60 + 20 * Math.sin(i * 3)) * Math.sin(Math.PI * g), spin: .3 * Math.sin(i * 5) * Math.sin(Math.PI * g) } : null; },
      pose(T, t, S) { S.cut = t > .2 && t < .98; S.wet = t > 1.3 && t < this.lit; S.high = t > .06 && t < .86; S.big = t < .8 || t > this.lit && t < 3.1 ? 1 : 0; S.shy = t > 1.1 && t < 1.7; S.sad = S.wet; S.blink = t > 1.7 && t < this.lit ? 1 : 0; S.shut = S.blink; S.joy = t > 3.1 && t < 3.8; return { skin: S.wet ? "#9a979f" : null, high: S.high, top: t > .4 && t < .8 ? [150, -56] : [186, -120], R: S.high ? null : on(400, 48) }; },
      over(T, x, h, S, t) {
        const c = this.c(); if (t > .3 && t < .98) { const f = clamp((t - .3) / (this.hit - .3), 0, 1), up = clamp((t - .82) / .16, 0, 1), y = mix(-260, c[1] + 6, f * f) - 420 * up * up; x.save(); x.translate(c[0], y); x.rotate(.12); line(x, P("M0 -60V-360"), 36); line(x, P("M0 -60V-360"), 22, "#5a3a30"); ink(x, P("M-96 0L-112 -44L-86 -92H86L112 -44L96 0Z"), "#4a3632", 9); const z = P("M-78 -32L-44 -64L-12 -30L24 -68L52 -34L82 -56"); line(x, z, 17, "#d9401a"); line(x, z, 8, "#ffc02a"); x.restore(); }
        if (t > .5 && t < .86) { const g = (t - .5) / .36, e = new Path2D(); e.ellipse(c[0], c[1], 70 + 150 * g, 40 + 90 * g, .17, 0, TAU); x.save(); x.globalAlpha = 1 - g; line(x, e, 24 * (1 - g) + 7); line(x, e, 16 * (1 - g) + 2, "#ff9a2a"); x.restore(); }
        const s = clamp((t - .9) / .12, 0, 1) * clamp((2.6 - t) / .16, 0, 1); if (s > 0) { x.save(); x.translate(270, -50 + 50 * s); line(x, P("M0 -20V14"), 22); line(x, P("M0 -20V14"), 11, "#aab2be"); ink(x, P("M-34 14H34L24 32H-24Z"), "#e0302a", 6); line(x, P("M-20 36H20"), 7); x.restore();
          if (t > this.rain[0] && t < this.rain[1]) for (let i = 0; i < 22; i++) { const g = (t * 2.6 + i * .271) % 1, a = -1 + 2 * ((i * .618) % 1), X = 270 + a * (24 + 250 * g ** .8), Y = 36 + 330 * g * g + 40 * g; if (X < 20 || X > W - 20 || t - this.rain[0] < g / 2.6) continue; const d = P(`M${X} ${Y}L${X + a * 8} ${Y + 20}`); line(x, d, 10); line(x, d, 5, "#7fd0ff"); } }
      },
    },
    // Bunker Drop: home is where it lands
    bunkerdrop: {
      len: 3.9, must: 2.6, land: .46, off: 3.1,
      act(T, t, at) { if (at(this.land)) { T.jolt.v = 520; T.dip.v += 700; T.hop.v = -900; for (const m of [-1, 1]) for (const z of [1, .6]) T.bit("puff", on(BASE + m * 180, 8), [m * 170 * z, -50 * z], .4, "#fff", 1.6 * z); } if (t > 1.0 && t < 3.0 && at(1.0 + Math.floor((t - 1.0) / .3) * .3)) T.bit("puff", [T.at2(92, -230)[0], Math.max(40, T.at2(92, -230)[1])], [14, -70], .7, "#e8e4ec", 1); for (const v of [1.5, 1.72, 1.94]) if (at(v)) T.jolt.v = 40; if (at(this.off)) { T.jolt.v = 200; T.dip.v -= 300; } },
      pose(T, t, S) { S.high = t > .06 && t < .4; S.big = t < .4 ? 1 : 0; S.joy = t > 2.1; S.blink = 0; return { high: S.high, top: [186, -100], R: S.high ? null : on(400, 60) }; },
      over(T, x, h, S, t, R, at, mine) {
        if (t < .28 || t > this.off + .24) return; const f = clamp((t - .28) / (this.land - .28), 0, 1), u = clamp((t - this.off) / .24, 0, 1), y = -430 * (1 - f * f) - 430 * u * u, sq = t > this.land ? 1 - .1 * Math.exp(-(t - this.land) * 12) * Math.cos((t - this.land) * 40) : 1;
        x.save(); x.beginPath(); x.moveTo(0, 0); x.lineTo(W, 0); x.lineTo(W, A[1] + (W - A[0]) * U[1] / U[0] + 40); x.lineTo(0, A[1] - A[0] * U[1] / U[0] + 40); x.clip(); mine(); x.translate(0, y); x.scale(1, sq);
        ink(x, P("M78 -160H112V-214H78Z"), "#6b7484"); line(x, P("M72 -214H118"), 15); line(x, P("M72 -214H118"), 7, "#9aa4b4"); ink(x, P("M-206 26L-176 -120C-168 -152 -140 -178 -104 -180H96C132 -178 158 -152 166 -120L196 26Z"), "#8a94a4", 9); fill(x, P("M-172 -122C-164 -150 -138 -172 -104 -174H96C130 -172 154 -150 162 -122Z"), "#b02a24"); line(x, P("M-174 -120H164"), 7); for (const X of [-134, -20, 94]) line(x, P(`M${X} -158H${X + 34}`), 7, "#f08a70");
        const v = new Path2D(); v.roundRect(-134, -112, 236, 76, 14); ink(x, v, "#241418", 8); const g = t > 2.1 ? 0 : 20 * Math.sin((t - .5) * 5), bl = t > 1.3 && t < 1.36 || t > 2.0 && t < 2.06; x.save(); x.translate(0, -12); glow(x, "#ff7a1a", () => { for (const [px, m] of [[-70, 1], [26, -1]]) { if (bl) line(x, P(`M${px + g - 15} -68H${px + g + 15}`), 6, "#ffb03a"); else if (t > 2.1) line(x, P(`M${px - 17} -58Q${px} -84 ${px + 17} -58`), 8.5, "#ffb03a"); else fill(x, P(`M${px + g - 21 * m} -82L${px + g + 19 * m} -69C${px + g + 11 * m} -54 ${px + g - 11 * m} -54 ${px + g - 21 * m} -82Z`), "#ffb03a"); } }); x.restore();
        const cu = clamp((t - 1.72) * 8, 0, 1); if (cu > 0) for (const m of [-1, 1]) { const X = m < 0 ? -134 : 102; ink(x, P(`M${X} -112H${X - m * 58 * cu}C${X - m * 54 * cu} -84 ${X - m * 30 * cu} -60 ${X} -52Z`), "#ff9ab8", 5.5); } const b = clamp((t - 1.5) * 9, 0, 1); if (b > 0) { x.save(); x.translate(-16, -22); x.scale(b, b); for (const [a, c, k] of [[-74, "#ff6a8a", 0], [-36, "#ffd24a", 1], [2, "#ff6a8a", 2], [40, "#8fd0ff", 3], [76, "#ffd24a", 4]]) { const w = 3 * Math.sin(t * 6 + k); line(x, P(`M${a} 0Q${a + w} -10 ${a + w} -18`), 9); line(x, P(`M${a} 0Q${a + w} -10 ${a + w} -18`), 4.5, "#5fbf5a"); x.save(); x.translate(a + w, -22); ink(x, star(13, 5, .62), c, 4.5); const o = new Path2D(); o.arc(0, 0, 4, 0, TAU); fill(x, o, "#fff"); x.restore(); } const o = new Path2D(); o.roundRect(-100, -4, 200, 26, 6); ink(x, o, "#a8622f", 6); x.restore(); }
        const w = clamp((t - 1.94) * 9, 0, 1); if (w > 0) { x.save(); x.translate(150, -30); x.scale(w, w); x.rotate(.08); ink(x, P("M0 18C-26 0 -18 -20 -6 -18C-2 -18 0 -14 0 -11C0 -14 2 -18 6 -18C18 -20 26 0 0 18Z"), "#ff6a8a", 5); x.restore(); } x.restore();
      },
    },
    // Rocket Ride: the parachute did open
    rocketride: {
      len: 4.0, must: 2.9, up: .42, down: 1.62, back: 1.78, chute: 2.06,
      act(T, t, at) { if (at(this.up)) { T.jolt.v = 420; T.hop.v = -600; for (const m of [-1, 0, 1]) T.bit("puff", on(BASE + m * 110, 0), [m * 170, -40], .6, "#fff", 2); } if (t > this.up && t < .8 && at(this.up + Math.floor((t - this.up) / .05) * .05)) T.bit("puff", on(BASE, -20 - 500 * (t - this.up)), [30 * Math.sin(t * 50), 60], .6, "#e8e4ec", 1.6); for (const v of [1.0, 1.2, 1.4]) if (at(v)) T.jolt.v = 20; if (at(this.down)) { T.jolt.v = 640; T.hop.v = -1200; T.dip.v += 800; for (let i = 0; i < 11; i++) T.bit(i % 3 ? "puff" : "spark", on(BASE + (i % 2 ? 150 : -160), -10), [(i % 2 ? 1 : -1) * (60 + 22 * i), -20 - 14 * i], .55, i % 3 ? "#fff" : "#ffb03a", 1.9); } if (at(this.chute + .3)) { T.dip.v += 200; T.ear.v += 8; } if (at(3.4)) for (let i = 0; i < 5; i++) T.bit("puff", T.at2(-20 + 110 * Math.cos(i * 1.26), -90), [80 * Math.cos(i * 1.26), -40], .3, "#fff", 1); },
      key(n, t) { const g = (t - this.down) / .4, i = Object.keys(SETS.full).indexOf(n); return g > 0 && g < 1 ? { dx: 0, up: (70 + 24 * Math.sin(i * 3)) * Math.sin(Math.PI * g), spin: .4 * Math.sin(i * 5) * Math.sin(Math.PI * g) } : null; },
      pose(T, t, S) { S.high = t > .06 && t < this.up || t > this.back && t < 2.3; S.big = t < this.up || t > this.back && t < 2.2 ? 1 : 0; S.joy = t > 3.4; S.blink = 0; return { high: S.high, highL: t > this.back && t < 2.3, top: [184, -104], topL: [-200, -96], R: S.high ? null : on(400, 48) }; },
      draw(T, x, h, S, t) {
        if (t < this.up || t >= this.back) return false; const b = on(BASE, 0), up = t < 1; x.save(); x.beginPath(); x.moveTo(0, 0); x.lineTo(W, 0); x.lineTo(W, A[1] + (W - A[0]) * U[1] / U[0]); x.lineTo(0, A[1] - A[0] * U[1] / U[0]); x.clip(); const s = { ...S, high: false, highL: false, big: 1, joy: false, shy: false, blink: 0, bored: 0, ear: 0 };
        if (up) { const g = t - this.up, y = -900 * g * g - 120 * g; if (y > -470) { x.save(); x.translate(b[0] + 6 * Math.sin(t * 60), b[1] + y + 20); x.save(); x.scale(1, -1); HEROES.ragnaros.flame(x, 1.5 + .3 * Math.sin(t * 50)); x.restore(); x.restore(); T.free(x, h, { ...s, tail: 0 }, [b[0], b[1] + y], .05 * Math.sin(t * 40), .92, 1.06, [[[-104, -30], [-170, -110], 10], [[104, -30], [170, -110], -10]]); } } else if (t > 1.48 && t < this.down) { const g = (t - 1.48) / (this.down - 1.48); x.save(); x.translate(b[0], mix(-240, b[1] - 60, g * g)); x.rotate(Math.PI); T.free(x, h, { ...s, tail: 0 }, [0, 60], 0, .92, 1.08, [[[-104, -30], [-170, -90], 10], [[104, -30], [170, -90], -10]]); x.restore(); } x.restore();
        T.desk(x, h); T.mousePic(x, on(PAD[0] + 90, PAD[1] + 70), h); if (t > .84 && t < this.down) { const p = on(BASE + 90 * Math.sin((t - .84) * 7) * clamp((1.5 - t) * 3, 0, 1), 60), r = 58 - 10 * Math.sin(t * 24); x.save(); x.translate(...p); x.transform(U[0], U[1], V[0], V[1], 0, 0); for (const [w, c] of [[14, INK], [7, "#ff4a3a"]]) { const e = new Path2D(); e.arc(0, 0, r, 0, TAU); line(x, e, w, c); line(x, P(`M${-r - 16} 0H${-r + 18}M${r - 18} 0H${r + 16}M0 ${-r - 16}V${-r + 18}M0 ${r - 18}V${r + 16}`), w, c); } x.restore(); } return true;
      },
      over(T, x, h, S, t, R, at, mine) {
        if (t < this.chute || t > 3.4) return; const f = clamp((t - this.chute) / .34, 0, 1), y = -330 * (1 - f * f), k = t > 2.4 ? 1 - .06 * Math.exp(-(t - 2.4) * 10) * Math.cos((t - 2.4) * 34) : 1; x.save(); mine(); x.translate(0, y); if (f < 1) line(x, P("M-120 -120L-30 40M80 -120L-30 40M-20 -140L-30 40"), 5); x.scale(1 + (1 - k), k);
        const d = P("M-188 26C-196 -30 -176 -120 -124 -166C-84 -204 -30 -214 16 -208C86 -202 140 -160 158 -96C172 -44 176 0 176 26C160 12 146 12 130 26C112 10 92 10 74 26C54 10 32 10 14 26C-6 10 -28 10 -46 26C-66 10 -88 10 -106 26C-126 12 -146 12 -160 28C-170 18 -178 18 -188 26Z"); x.save(); x.beginPath(); x.rect(-320, -340, 640, 380); x.clip(); ink(x, d, "#ffd24a"); x.clip(d); for (const [a, b, c, e] of [[-124, -80, -106, -46], [-40, 16, 14, 74], [60, 130, 130, 176]]) fill(x, P(`M${a} 40C${a - 10} -80 -20 -150 -14 -214L-6 -214C0 -150 ${b} -80 ${c + (c < 0 ? 60 : 0)} 40Z`), "#ff7a3a"); x.restore(); line(x, P("M-14 -206C-90 -140 -112 -60 -106 24M-14 -206C-50 -130 -54 -50 -46 24M-10 -206C14 -130 20 -50 14 24M-6 -206C60 -140 80 -60 74 24M0 -206C100 -150 132 -60 130 24"), 4.5); // his grin is the last thing to go out
        if (f >= 1) { const b = Math.floor(t * 3.2) % 3 === 0; for (const px of [-86, 0]) if (b) line(x, P(`M${px - 12} -84H${px + 12}`), 7); else { const e = new Path2D(); e.arc(px, -84, 17, 0, TAU); ink(x, e, "#fff", 5.5); const p = new Path2D(); p.arc(px - 4 + 5 * Math.sin(t * 5), -83, 5, 0, TAU); fill(x, p, INK); } ink(x, P("M-86 -48C-64 -36 -18 -36 4 -50C0 -22 -20 -10 -41 -10C-62 -10 -82 -22 -86 -48Z"), "#fff3c4", 5.5); line(x, P("M-64 -40V-14M-41 -38V-11M-18 -40V-14"), 4); } x.restore();
      },
    },
    // Life-Binder: what one feels, both feel
    lifebinder: {
      len: 3.7, must: 2.4, poke: [1.0, 1.32], c: () => on(130, 100),
      act(T, t, at) { if (at(.44)) { T.jolt.v = 90; T.bit("spark", this.c(), [0, -120], .4, "#ff6a8a", 1.1); T.dip.v -= 160; } for (const v of this.poke) if (at(v)) { T.dip.v += 460; T.ear.v += 11; T.jolt.v = 90; T.bit("ting", [this.c()[0] + 30, this.c()[1] - 8], [0, 0], .2, "#fff", .8); } if (t > 1.76 && t < 2.72) { T.dip.x = 9 * Math.sin(t * 52); T.lean.x = .14 * Math.sin(t * 31); } if (at(3.2)) for (let i = 0; i < 5; i++) T.bit("spark", on(170, 40), [110 * Math.cos(i * 1.26), 90 * Math.sin(i * 1.26)], .4, "#ff6a8a", .9); },
      pose(T, t, S) { const c = this.c(), g = t - (this.poke.filter((v) => v < t).pop() ?? -9), tick = t > 1.76 && t < 2.72; S.high = t > .06 && t < .5; S.big = t < .4 || g < .14 ? 1 : 0; S.shy = g < .26; S.joy = tick || t > 2.72 && t < 3.4; S.blink = 0; const k = clamp((t - .72) / .2, 0, 1) * clamp((3.1 - t) / .2, 0, 1), a = on(400, 48), hit = this.poke.some((v) => t > v - .07 && t < v + .06), b = [c[0] + 92 - (hit ? 40 : 0) + (tick ? -16 + 9 * Math.sin(t * 46) : 0), c[1] - 24 + (tick ? 5 * Math.cos(t * 46) : 0)]; return { high: S.high, top: [184, -104], R: S.high ? null : [mix(a[0], b[0], k), mix(a[1], b[1], k)], L: t > .3 && t < 3.5 ? T.at2(-130, 8) : null, mouse: (m) => t > .3 && t < 3.44 ? [c[0] + (g < .3 ? 7 * Math.sin(t * 90) * (1 - g / .3) : 0) + (tick ? 4 * Math.sin(t * 52) : 0), c[1]] : m }; },
      heart(x, z) { x.save(); x.scale(z, z); ink(x, P("M0 20C-32 -2 -22 -26 -7 -24C-2 -24 0 -19 0 -15C0 -19 2 -24 7 -24C22 -26 32 -2 0 20Z"), "#ff4a6a", 5.5); line(x, P("M-13 -10Q-12 -17 -7 -17"), 4, "#fff"); x.restore(); },
      over(T, x, h, S, t, R, at) {
        if (t < .3 || t > 3.2) return; const c = this.c(), g = clamp((t - .3) / .16, 0, 1), a = at(-92, 8), e = [c[0], c[1] - 18], b = t > 1.76 && t < 2.72 ? 1 + .16 * Math.sin(t * 40) : 1 + .1 * Math.max(0, Math.sin(t * 11)), q = [(a[0] + e[0]) / 2 - 46, Math.min(a[1], e[1]) - 6 + 5 * Math.sin(t * 7)], E = [mix(a[0], e[0], g), mix(a[1], e[1], g)], d = P(`M${a}Q${mix(a[0], q[0], g)} ${mix(a[1], q[1], g)} ${E}`); line(x, d, 15); glow(x, "#ff3a5a", () => line(x, d, 7, "#ff8aa0")); for (let i = 0; i < 3; i++) { const s = (t * 1.3 + i / 3) % 1, u = 1 - s, p = [u * u * a[0] + 2 * u * s * q[0] + s * s * e[0], u * u * a[1] + 2 * u * s * q[1] + s * s * e[1]]; if (s < g) { const o = new Path2D(); o.arc(p[0], p[1], 5, 0, TAU); fill(x, o, "#fff"); } } x.save(); x.translate(...a); this.heart(x, .95 * b); x.restore(); if (g >= 1) { x.save(); x.translate(c[0], c[1] - 26); this.heart(x, .62 * b); x.restore(); const f = t - (this.poke.filter((v) => v < t).pop() ?? -9), jo = t > 1.76; if (t > this.poke[0] && t < 1.8) for (const [p, z] of [[[c[0] + 21, c[1] + 3], .62], [at(18, -50), 1]]) { x.save(); x.translate(...p); x.scale(z, z); const o = new Path2D(); o.arc(0, 0, 11, 0, TAU); fill(x, o, "#ff4a4a"); for (let i = 0; i < 5; i++) { const a = i * 1.256 - 1.57; line(x, P(`M${17 * Math.cos(a)} ${17 * Math.sin(a)}L${25 * Math.cos(a)} ${25 * Math.sin(a)}`), 5.5, "#ff4a4a"); } x.restore(); } for (const m of [-9, 9]) if (f < .26) line(x, P(`M${c[0] + m - 5} ${c[1] - 1}L${c[0] + m + 5} ${c[1] + 5}M${c[0] + m + 5} ${c[1] - 1}L${c[0] + m - 5} ${c[1] + 5}`), 4); else if (jo) line(x, P(`M${c[0] + m - 5} ${c[1] + 4}Q${c[0] + m} ${c[1] - 5} ${c[0] + m + 5} ${c[1] + 4}`), 4.5); else { const o = new Path2D(); o.arc(c[0] + m, c[1] + 2, 4, 0, TAU); fill(x, o, INK); } if (jo) line(x, P(`M${c[0] - 6} ${c[1] + 12}Q${c[0]} ${c[1] + 19} ${c[0] + 6} ${c[1] + 12}`), 4.5); }
      },
    },
    // Taunt: it worked
    taunt: {
      len: 3.3, must: 2.2, bonk: [1.1, 1.36, 1.62], bite: 1.96,
      act(T, t, at) { for (const v of [.34, .52, .7]) if (at(v)) T.dip.v -= 70; if (at(.8)) { T.jolt.v = 80; const c = on(130, 90); for (const m of [-1, 1]) T.bit("puff", [c[0] + m * 20, c[1] - 30], [m * 70, -80], .35, "#fff", .8); } for (const v of this.bonk) if (at(v)) { T.dip.v += 90; T.bit("ting", T.at2(-60, -24), [0, 0], .22, "#ffe27a", 1); T.jolt.v = 50; } if (at(this.bite)) { T.dip.v -= 700; T.ear.v += 14; T.jolt.v = 200; T.bit("ting", on(400, 40), [0, 0], .3, "#ff6a5a", 1.3); } if (at(2.84)) T.jolt.v = 90; },
      pose(T, t, S) { const wag = t > .2 && t < .84, ow = t > this.bite && t < 2.86; S.high = t > .06 && t < .84 || ow; S.gone = wag; S.big = t < .2 || ow && t < 2.4 ? 1 : 0; S.joy = t > .84 && t < 1.9; S.shy = ow; S.blink = 0; return { high: S.high, top: wag ? [178, -92 + 12 * Math.sin(t * 34)] : ow ? [178 + 14 * Math.sin(t * 44), -120 + 8 * Math.sin(t * 57)] : [184, -96], R: S.high ? null : on(400, 48), L: t > .44 && t < 3.0 ? T.at2(-128, 8) : null, mouse: (m) => t > .5 && t < 2.98 ? [m[0], m[1] - 900] : m }; },
      mad(T, x, h, p, r, run, open) { x.save(); x.translate(...p); x.rotate(r); for (const m of [-1, 1]) line(x, P(`M${m * 10} 22L${m * 12 + run * 9 * m} ${36 - (m * run > 0 ? 6 : 0)}`), 9); x.save(); x.scale(1.12, 1.12); T.mousePic(x, [0, 0], h); x.save(); const b = new Path2D(); b.ellipse(0, 0, 21, 27, 0, 0, TAU); x.clip(b); fill(x, P("M-40 -4H40V40H-40Z"), "#ff8a7a"); x.restore(); line(x, P("M-15 -8L-3 -2M15 -8L3 -2"), 5); for (const m of [-8, 8]) { const e = new Path2D(); e.arc(m, 3, 3.8, 0, TAU); fill(x, e, INK); } if (open) ink(x, P("M-11 12L-6 17L0 12L6 17L11 12V20H-11Z"), "#fff", 3); else line(x, P("M-7 15Q0 9 7 15"), 4.5); x.restore(); x.restore(); },
      over(T, x, h, S, t, R, at) {
        if (t > .2 && t < .84) { const p = R.p; for (const a of [-.55, 0, .55]) { const c = path([[p[0] - 10, p[1] - 4], [p[0] - 44 * Math.cos(a), p[1] - 14 - 44 * Math.sin(a + .5)]]); line(x, c, 19); line(x, c, 7.5, h.mitt); } const e = new Path2D(); e.ellipse(p[0], p[1], 27, 24, 0, 0, TAU); ink(x, e, h.mitt, 6); const m = at(-41, -40); if (Math.sin(t * 34) > -.4) { x.save(); x.translate(...m); ink(x, P("M-11 -4C-13 22 -8 32 0 32C8 32 13 22 11 -4Z"), "#ff7a90", 5); line(x, P("M0 2V18"), 4, "#c2405a"); x.restore(); } }
        if (t > .5 && t < 2.98) { const c = on(130, 92), f = at(-74, 2); let p = c, r = 0, run = 0; if (t > .84 && t < 1.9) { const v = this.bonk.find((v) => t < v + .13) ?? 9, k = clamp(1 - Math.abs(t - v) / .13, 0, 1); p = [mix(c[0], f[0] - 10, k * k), mix(c[1], f[1] + 14, k * k)]; run = Math.sin(t * 60); r = .2 * k; } else if (t >= 1.9 && t < this.bite) { const k = (t - 1.9) / (this.bite - 1.9), e = on(384, 48); p = [mix(c[0], e[0], k), mix(c[1], e[1], k) - 40 * Math.sin(Math.PI * k)]; } else if (t >= this.bite && t < 2.84) { p = [R.p[0] - 34, R.p[1] - 6]; r = 1.4 + .3 * Math.sin(t * 44); } else if (t >= 2.84) { const k = (t - 2.84) / .14; p = [mix(at(150, -120)[0], c[0], k), mix(at(150, -120)[1], c[1], k)]; r = 6 * k; } this.mad(T, x, h, p, r, run, t > 1.86); if (t < 1.1) for (const m of [-1, 1]) { const g = 1 + .2 * Math.sin(t * 30); line(x, P(`M${c[0] + m * 34} ${c[1] - 22}L${c[0] + m * 44 * g} ${c[1] - 34 * g}`), 9); line(x, P(`M${c[0] + m * 34} ${c[1] - 22}L${c[0] + m * 44 * g} ${c[1] - 34 * g}`), 4.5, "#ff5a4a"); } }
      },
    },
    // Twin Blades of Fury: the salad is served
    twinbladesoffury: {
      len: 3.8, must: 2.7, food: [[.42, "carrot"], [.78, "cucumber"], [1.14, "tomato"], [1.5, "carrot"]], c: () => on(126, 104),
      act(T, t, at) { if (at(.24)) T.bit("puff", T.at2(-30, -190), [0, -40], .3, "#fff", 1.4); for (const [v] of this.food) if (at(v + .2)) { T.jolt.v = 90; T.dip.v += 150; for (const m of [-1, 1]) T.bit("ting", [this.p0[0] + m * 26, this.p0[1]], [0, 0], .2, "#fff", 1); } if (at(2.1)) { T.jolt.v = 60; T.bit("ting", [this.c()[0], this.c()[1] - 60], [0, 0], .3, "#fff", .9); } },
      p0: [150, 96],
      cutting(t) { const f = this.food.find(([v]) => t > v + .08 && t < v + .34); return f ? (t - f[0] - .08) / .26 : -1; },
      pose(T, t, S) { const g = this.cutting(t), chop = t > .24 && t < 1.94, w = g >= 0 ? Math.sin(g * Math.PI * 3) : 0; S.drawn = t > .06 && t < 2.0; S.high = t > .06 && t < 2.0; S.highL = chop; S.big = t < .3 ? 1 : 0; S.joy = t > 1.98 && t < 3.5; S.blink = 0; return { high: S.high, highL: S.highL, top: g >= 0 ? [142 - 34 * w, -136 + 14 * Math.abs(w)] : [178, -112], topL: g >= 0 ? [-192 + 22 * w, -112 - 14 * Math.abs(w)] : [-200, -104], R: S.high ? null : t < 2.7 ? on(250, 80) : on(400, 48), L: chop ? null : t < 3.5 ? T.at2(-128, 8) : null, mouse: (m) => t > .3 && t < 3.6 ? [m[0], m[1] - 900] : m }; },
      veg(x, k) { if (k === "carrot") { ink(x, P("M-46 0C-20 -16 20 -20 34 -14V14C20 20 -20 16 -46 0Z"), "#ff8a2a", 5.5); for (const m of [-10, 0, 10]) { line(x, P(`M34 0Q46 ${m} 58 ${m * 1.5}`), 11); line(x, P(`M34 0Q46 ${m} 58 ${m * 1.5}`), 5, "#4fae4a"); } } else if (k === "cucumber") { const e = new Path2D(); e.roundRect(-46, -16, 92, 32, 16); ink(x, e, "#4fae4a", 5.5); line(x, P("M-30 -4H30"), 5, "#8fd87a"); } else { const e = new Path2D(); e.ellipse(0, 0, 26, 24, 0, 0, TAU); ink(x, e, "#e8402a", 5.5); ink(x, P("M-12 -20L0 -14L12 -21L4 -26L0 -34L-4 -26Z"), "#4fae4a", 3.5); } },
      slice(x, k, r) { x.save(); x.rotate(r); const e = new Path2D(); e.ellipse(0, 0, 17, 14, 0, 0, TAU); ink(x, e, k === "carrot" ? "#ff8a2a" : k === "cucumber" ? "#4fae4a" : "#e8402a", 5); const i = new Path2D(); i.ellipse(0, 0, 10, 8, 0, 0, TAU); fill(x, i, k === "carrot" ? "#ffb870" : k === "cucumber" ? "#d8f4b8" : "#ff9a80"); x.restore(); },
      sword(x, p, r, m) { x.save(); x.translate(...p); x.rotate(r); x.scale(m, 1); ink(x, P("M-14 -26L-17 -118L0 -146L17 -118L14 -26Z"), "#dfe6ee"); line(x, P("M0 -36V-116"), 6, m > 0 ? "#8fb0ff" : "#ffb03a"); ink(x, P("M-32 -30C-20 -38 20 -38 32 -30L27 -14H-27Z"), "#e0ad45", 5.5); x.restore(); },
      over(T, x, h, S, t, R, at, mine) {
        const c = this.c(); if (t > .24 && t < 3.6) { const z = Math.min(1, (t - .24) * 9) * clamp((3.6 - t) / .07, 0, 1); x.save(); mine(); x.translate(-30, -168); x.rotate(-.06 + S.tail * .1); x.scale(z, z); ink(x, P("M-48 14V-14C-78 -18 -76 -56 -44 -56C-34 -80 14 -84 26 -60C60 -70 78 -28 48 -14V14Z"), "#fff"); ink(x, P("M-50 -6C-20 2 20 2 50 -6V20C20 28 -20 28 -50 20Z"), "#f2f4f8", 5.5); line(x, P("M-16 -26V-10M12 -28V-10"), 4.5, "#c9ced8"); x.restore();
          const bz = Math.min(1, (t - .24) * 9) * clamp((3.6 - t) / .07, 0, 1); x.save(); x.translate(...c); x.scale(bz, bz); const n = this.food.filter(([v]) => t > v + .56).length; if (n) { ink(x, P("M-52 -4C-60 -26 -34 -34 -26 -28C-18 -44 10 -44 18 -32C36 -40 58 -24 52 -4Z"), "#8fd85a", 5.5); this.food.slice(0, n).forEach(([, k], i) => { for (const m of [0, 1]) { x.save(); x.translate(-32 + i * 20 + m * 12, -20 - 10 * ((i + m) % 2)); x.scale(.8, .8); this.slice(x, k, i + m); x.restore(); } }); } ink(x, P("M-62 -8H62C58 26 34 40 0 40C-34 40 -58 26 -62 -8Z"), "#c9804a"); line(x, P("M-48 8Q0 18 48 8"), 5, "#8a4f28"); if (t > 2.0) { const u = clamp((t - 2.0) / .1, 0, 1); x.save(); x.translate(8, mix(-120, -46, u)); ink(x, P("M0 10C-22 6 -24 -16 -6 -26C10 -20 14 -4 0 10Z"), "#4fae4a", 5); line(x, P("M-2 8L-6 -14"), 3.5, "#2a6a2a"); x.restore(); } x.restore(); }
        this.p0 = at(-150, -170).map((v, i) => i ? Math.max(76, v) : v); for (const [v, k] of this.food) { const g = t - v; if (g > 0 && g < .22) { const f = g / .22; x.save(); x.translate(mix(this.p0[0] - 70, this.p0[0], f), mix(-40, this.p0[1], 1 - (1 - f) ** 2)); x.rotate(-1 + f); this.veg(x, k); x.restore(); } else if (g >= .22 && g < .58) for (let i = 0; i < 4; i++) { const f = clamp((g - .22 - i * .02) / .3, 0, 1), a = [this.p0[0] - 36 + i * 24, this.p0[1]]; if (f < 1) { x.save(); x.translate(mix(a[0], c[0] - 24 + i * 16, f), mix(a[1], c[1] - 24, f * f) - 50 * Math.sin(Math.PI * f)); this.slice(x, k, f * 7 + i); x.restore(); } } }
        if (t > .06 && t < 2.0) { const g = this.cutting(t), w = g >= 0 ? Math.sin(g * Math.PI * 3) : 0; this.sword(x, [R.p[0], R.p[1] - 8], g >= 0 ? -.5 - .55 * w : -.2 + .1 * Math.sin(t * 9), 1); const e = new Path2D(); e.ellipse(R.p[0], R.p[1], 27, 24, 0, 0, TAU); ink(x, e, h.mitt, 6); if (t > .24 && t < 1.94) { const l = at(...(g >= 0 ? [-192 + 22 * w, -112 - 14 * Math.abs(w)] : [-200, -104])); this.sword(x, [l[0], l[1] - 8], g >= 0 ? .45 + .6 * w : .1, -1); const f = new Path2D(); f.ellipse(l[0], l[1], 27, 24, 0, 0, TAU); ink(x, f, h.mitt, 6); } if (g >= 0) { const a = new Path2D(); a.arc(this.p0[0] + 40, this.p0[1] + 40, 74, -2.9 + g * 1.4, -1.6 + g * 1.4); x.save(); x.globalAlpha = .8; line(x, a, 11, "#fff"); x.restore(); } }
      },
    },
    // Twisting Nether: somebody left the plug out
    twistingnether: {
      len: 3.4, must: 2.2, c: () => on(132, 92),
      act(T, t, at) {
        if (at(.3)) { T.jolt.v = 90; } if (t > .4 && t < 1.9 && at(.4 + Math.floor((t - .4) / .12) * .12)) { const c = this.c(), a = t * 9; T.bit("puff", [c[0] + 104 * Math.cos(a), c[1] + 66 * Math.sin(a)], [-150 * Math.cos(a + .6), -100 * Math.sin(a + .6)], .34, "#d9b0ff", .55); }
        if (at(2.02)) { T.jolt.v = 90; const c = this.c(); T.bit("puff", c, [0, -60], .3, "#d9b0ff", 1.2); } if (at(2.38)) { T.jolt.v = 260; T.dip.v -= 200; for (let i = 0; i < 6; i++) T.bit("spark", this.c(), [130 * Math.cos(i), -220 - 40 * i], .4, "#c77aff", 1); } if (at(2.72)) { T.dip.v += 300; T.ear.v += 9; }
      },
      pose(T, t, S) { S.high = t > .06 && t < 1.9; S.big = t < .5 ? 1 : 0; S.spin = t > .9 && t < 2; S.shy = t > 2.4 && t < 2.72; S.joy = t > 2.8 && t < 3.3; S.blink = t > 2.1 && t < 2.18 ? 1 : 0; const k = clamp((t - .5) / 1.3, 0, 1), a = 1.2 + 15 * k * k, r = 1 - k, c = this.c(); return { high: S.high, top: [188, -96 + 8 * Math.sin(t * 20)], R: S.high ? null : on(400, 48), L: t > .34 && t < 3.2 ? T.at2(-128, 8) : null, mouse: (m) => t < .5 ? m : t < 1.8 ? [c[0] + (m[0] - c[0] + 78 * r * Math.cos(a)) * r, c[1] + (m[1] - c[1] + 50 * r * Math.sin(a)) * r] : t < 3 ? [m[0], m[1] - 900] : [m[0], m[1] - 380 * (1 - clamp((t - 3) / .18, 0, 1) ** 2)] }; },
      duck(x, z, a) { x.save(); x.rotate(a); x.scale(z, z); ink(x, P("M-34 2C-30 26 26 30 40 6C46 -6 48 -16 52 -24C36 -22 24 -14 10 -12C16 -30 8 -50 -14 -50C-36 -50 -44 -30 -36 -14C-42 -8 -38 -2 -34 2Z"), "#ffd93a", 6); ink(x, P("M-34 -36L-60 -28L-36 -18Z"), "#ff8a2a", 5); const e = new Path2D(); e.arc(-20, -33, 4.5, 0, TAU); fill(x, e, INK); line(x, P("M2 2Q14 12 28 0"), 4.5, "#c99a14"); x.restore(); },
      over(T, x, h, S, t, R, at) {
        const z = clamp((t - .16) / .3, 0, 1) * clamp((2.5 - t) / .12, 0, 1), c = this.c();
        if (z > 0) { x.save(); x.translate(...c); x.transform(U[0], U[1], V[0], V[1], 0, 0); x.scale(z, z); const e = new Path2D(); e.ellipse(0, 0, 112, 78, 0, 0, TAU); ink(x, e, "#5a1fa8"); x.save(); x.clip(e); for (const [o, w, k] of [[0, 15, "#a24dff"], [2.1, 13, "#d9a8ff"], [4.2, 15, "#7d35d8"]]) { let d = ""; for (let i = 0; i <= 44; i++) { const q = i / 44, a = o - t * 11 + q * 9, r = 116 * q; d += `${i ? "L" : "M"}${r * Math.cos(a)} ${r * .7 * Math.sin(a)}`; } line(x, P(d), w, k); } const k = new Path2D(); k.ellipse(0, 0, 19, 13, 0, 0, TAU); fill(x, k, INK); x.restore(); x.restore(); }
        if (t > .34 && t < 2.02) { const k = clamp((t - .7) / 1.3, 0, 1), a = 3.6 + 17 * k * k + t, r = (1 - k) ** .8, zz = Math.min(1, (t - .34) * 9) * (.35 + .65 * r); x.save(); x.translate(c[0] + 84 * r * Math.cos(a), c[1] - 10 + 50 * r * Math.sin(a)); this.duck(x, zz, .2 * Math.sin(t * 20) + (k > .8 ? (k - .8) * 14 : 0)); x.restore(); }
        if (t > 2.38 && t < 3.34) { const k = clamp((t - 2.38) / .34, 0, 1), e = at(-24, -222), p = [mix(c[0], e[0], k), mix(c[1], e[1], k) - 120 * Math.sin(Math.PI * k) * .5]; x.save(); x.translate(p[0], Math.max(56, p[1])); this.duck(x, Math.min(1, (3.34 - t) * 14), (1 - k) * 7 + (k === 1 ? .1 * Math.sin(t * 16) * Math.exp(-(t - 2.7) * 4) : 0)); x.restore(); }
      },
    },
    // Archon: all that power, and it has to go somewhere
    archon: {
      len: 3.2, must: 2.1, pop: 2.06,
      act(T, t, at) {
        if (at(.34)) { T.jolt.v = 260; T.dip.v -= 420; for (let i = 0; i < 12; i++) T.bit("spark", T.at2(-20 + 150 * Math.cos(i * .52), -70 + 90 * Math.sin(i * .52)), [150 * Math.cos(i * .52), 120 * Math.sin(i * .52)], .4, i % 2 ? "#8fe3ff" : "#fff", 1.1); } if (t > .4 && t < this.pop) T.dip.x = -12 - 5 * Math.sin(t * 6);
        if (at(this.pop)) { T.jolt.v = 240; T.dip.v += 420; T.ear.v += 9; const p = T.at2(174, -150); for (let i = 0; i < 8; i++) T.bit(i % 2 ? "shard" : "spark", p, [170 * Math.cos(i * .8), 150 * Math.sin(i * .8)], .45, i % 2 ? "#eafaff" : "#ffe27a", .9); } for (const v of [2.2, 2.45, 2.7]) if (at(v)) T.bit("puff", T.at2(174, -150), [8, -80], .6, "#6d6a78", .9);
      },
      pose(T, t, S) { const s = this.pop; S.high = t > .06 && t < 2.95; S.highL = t > .2 && t < .8; S.gone = S.high; S.big = t > .2 && t < .8 ? 1 : 0; S.joy = t > 1.2 && t < s; S.shy = t >= s && t < 2.8; S.blink = 0; return { high: S.high, highL: S.highL, top: t < .8 ? [186, -80] : [166, -84], topL: [-200, -80], R: S.high ? null : on(400, 48) }; },
      over(T, x, h, S, t, R, at, mine) {
        const on2 = t > .34 && t < this.pop, g = Math.min(1, (t - .34) * 6) * clamp((this.pop + .08 - t) / .08, 0, 1);
        if (g > 0) { x.save(); mine(); x.translate(-12, -88); x.scale(g * (1 + .02 * Math.sin(t * 30)), g); const e = new Path2D(); e.ellipse(0, 0, 196, 138, 0, 0, TAU); x.globalAlpha = .24; fill(x, e, "#5cc8ff"); x.globalAlpha = 1; line(x, e, 12); line(x, e, 6, "#8fe3ff"); const k = Math.floor(t * 14); for (let i = 0; i < 4; i++) { const a = i * 1.57 + k * .9, b = a + .9; let d = `M${190 * Math.cos(a)} ${128 * Math.sin(a)}`; for (let j = 1; j <= 5; j++) { const q = mix(a, b, j / 5), r = j === 5 ? 1 : .84 + .12 * Math.sin(k * 7 + j * 5 + i); d += `L${190 * r * Math.cos(q)} ${128 * r * Math.sin(q)}`; } line(x, P(d), 11); line(x, P(d), 5.5, "#fff"); } x.restore(); }
        if (t > .8 && t < 2.95) { // a light bulb
          const lit = on2 && t > 1.12, p = [R.p[0] - 4, R.p[1] - 34], z = Math.min(1, (t - .8) * 10); x.save(); x.translate(...p); x.scale(z * 1.15, z * 1.15); x.rotate(.06); if (lit) { const f = clamp((t - 1.12) / .9, 0, 1), n = 10; for (let i = 0; i < n; i++) { const a = i * TAU / n + t * 1.4, r = 42 + 3 * Math.sin(t * 24), l = 14 + 22 * f; const q = path([[r * Math.cos(a), r * Math.sin(a) - 12], [(r + l) * Math.cos(a), (r + l) * Math.sin(a) - 12]]); line(x, q, 12); line(x, q, 6, "#ffe27a"); } }
          ink(x, P("M-12 18H12V36C8 42 -8 42 -12 36Z"), "#aab2be", 5); line(x, P("M-11 26H11"), 3.5); if (t < this.pop) { const b = P("M-12 18C-14 8 -28 2 -28 -16C-28 -34 -14 -44 0 -44C14 -44 28 -34 28 -16C28 2 14 8 12 18Z"); if (lit) glow(x, "#ffe27a", () => ink(x, b, "#ffe88a")); else ink(x, b, "#eef6fb"); line(x, P("M-8 14L-9 -8L0 0L9 -8L8 14"), 3.5, lit ? "#ff9a2a" : "#7f8896"); } else ink(x, P("M-12 18L-24 4L-14 2L-16 -8L-4 4L2 -6L8 4L20 0L12 18Z"), "#3a3642", 5); x.restore(); const e = new Path2D(); e.ellipse(R.p[0], R.p[1] + 8, 25, 21, 0, 0, TAU); ink(x, e, h.skin, 6);
        }
      },
    },
    // Wrath of the Berserker: and then her tea
    wrathoftheberserker: {
      len: 3.2, must: 2.0, hits: [.34, .62, .9, 1.18], fury: (t) => clamp((t - .1) * 7, 0, 1) * clamp((1.55 - t) / .2, 0, 1),
      act(T, t, at) {
        for (const [i, v] of this.hits.entries()) if (at(v)) { T.jolt.v = 460; T.dip.v += 520; T.hop.v = -900; T.tail.v += i % 2 ? 9 : -9; for (const m of [-1, 1]) for (const z of [1, .6]) T.bit("puff", on(m < 0 ? 110 : 420, 70), [m * 160 * z, -60], .3, "#fff", 1.2 * z); }
        T.rage = t > .1 && t < 1.55 ? 1 : 0; if (at(1.5)) for (const m of [-1, 1]) T.bit("puff", T.at2(m * 120 - 10, -130), [m * 60, -60], .5, "#fff", 1); if (at(2.3)) T.dip.v += 90; if (at(2.62)) T.bit("ting", T.at2(20, -120), [0, 0], .4, "#fff", .8);
      },
      key(n, t) { const l = this.hits.filter((v) => v <= t).pop(); if (l === undefined || t - l > .26) return null; const g = (t - l) / .26, i = Object.keys(SETS.full).indexOf(n); return { dx: 0, up: (46 + 14 * Math.sin(i * 3)) * Math.sin(Math.PI * g), spin: .18 * Math.sin(i * 5) * Math.sin(Math.PI * g) }; },
      pose(T, t, S) { const mad = t < 1.36, n = this.hits.find((v) => v > t), up = mad && t > .08 && n !== undefined && n - t < .2, tea = t > 1.62 && t < 3.02, sip = t > 2.05 && t < 2.6; S.high = up; S.highL = up; S.big = mad ? 1 : 0; S.joy = tea && !sip; S.blink = sip ? 1 : 0; S.shut = sip; return { high: up, highL: up, top: [170, -128], topL: [-190, -118], R: up ? null : mad ? on(420, 62) : tea ? T.at2(sip ? 26 : 86, sip ? -2 : 4) : on(400, 48), L: up || !mad ? null : on(110, 62), mouse: (m) => mad && t > .1 ? [m[0] - 60, m[1] - (t - (this.hits.filter((v) => v <= t).pop() ?? 0) < .2 ? 26 : 0)] : m }; },
      over(T, x, h, S, t, R, at) {
        if (t > 1.62 && t < 3.02) { const sip = t > 2.05 && t < 2.6, z = Math.min(1, (t - 1.62) * 10) * clamp((3.02 - t) / .07, 0, 1), p = [R.p[0] - 46, R.p[1] - 18]; x.save(); x.translate(...p); x.scale(z * 1.5, z * 1.5); x.rotate(sip ? -.42 : 0); line(x, P("M18 -12C34 -14 34 10 16 8"), 14); line(x, P("M18 -12C34 -14 34 10 16 8"), 6, "#fff"); ink(x, P("M-24 -18H22C22 6 14 20 -1 20C-16 20 -24 6 -24 -18Z"), "#fff", 5.5); line(x, P("M-20 -8H19"), 5, "#ff8ab8"); { const e = new Path2D(); e.arc(-1, 5, 5, 0, TAU); fill(x, e, "#ff8ab8"); } x.rotate(sip ? .42 : 0); if (!sip) for (const i of [-8, 6]) line(x, P(`M${i} -28Q${i + 8} -36 ${i} -44Q${i - 7} -51 ${i} -${58 + 4 * Math.sin(t * 6)}`), 4.5, "#fff"); x.restore(); line(x, path([[R.p[0] + 2, R.p[1] - 14], [R.p[0] + 18, R.p[1] - 46]]), 21); line(x, path([[R.p[0] + 2, R.p[1] - 14], [R.p[0] + 18, R.p[1] - 46]]), 10, h.skin); const e = new Path2D(); e.ellipse(R.p[0] - 2, R.p[1] + 2, 24, 21, 0, 0, TAU); ink(x, e, h.skin, 6); fill(x, path([[R.p[0] - 5, R.p[1] - 14], [R.p[0] + 7, R.p[1] - 12], [R.p[0] + 6, R.p[1] - 4], [R.p[0] - 5, R.p[1] - 4]], true), h.skin); }
      },
    },
    // Ardent Defender: every hit does her good, so where are the hits
    ardentdefender: {
      len: 3.5, must: 2.4, off: 2.56, land: 2.72, junk: [[.56, "boot", -90], [.8, "fish", 20], [1.04, "pan", -50]],
      act(T, t, at) {
        if (at(.24)) { T.jolt.v = 90; T.dip.v -= 260; } for (const [v, k, y] of this.junk) if (at(v)) { const p = T.at2(-178, y); T.dip.v -= 170; T.ear.v += 7; T.jolt.v = 80; T.bit("ting", p, [0, 0], .26, "#fff6c9", .9); }
        if (at(2.16)) T.dip.v += 160; if (at(this.off)) for (let i = 0; i < 9; i++) T.bit("spark", T.at2(-12 + 180 * Math.cos(i * .7), -80 + 120 * Math.sin(i * .7)), [60 * Math.cos(i * .7), 70 * Math.sin(i * .7)], .34, "#ffe27a", .8); if (at(this.land)) { T.dip.v += 420; T.jolt.v = 120; T.ear.v += 10; for (let i = 0; i < 3; i++) T.bit("drop", T.at2(74, -186), [-70 + 70 * i, -110], .4, "#e8402a", .6); }
      },
      pose(T, t, S) { const s = t > 1.4 && t < 1.74; S.high = t > .06 && t < 1.3 || t > 1.74 && t < 2.5; S.big = t < .4 ? 1 : 0; S.joy = t > .5 && t < 1.3 || t > 1.8 && t < this.off - .06; S.sad = s; S.shy = s || t > this.off && t < 3.3; S.blink = 0; const w = clamp((t - 2.0) / .16, 0, 1); return { high: S.high, top: t < 1.3 ? [186, -106] : [178, -78 - 40 * Math.sin(w * Math.PI)], R: S.high ? null : on(400, 48) }; },
      thing(x, k) { if (k === "tomato") { const e = new Path2D(); e.ellipse(0, 0, 21, 19, 0, 0, TAU); ink(x, e, "#e8402a", 5.5); ink(x, P("M-10 -16L0 -11L10 -17L4 -22L0 -28L-4 -22Z"), "#4da83a", 3.5); } else if (k === "boot") { ink(x, P("M-16 -34H12V2C26 4 36 10 36 24H-18Z"), "#8a5a34", 5.5); line(x, P("M-18 24H36"), 8, "#4a3226"); line(x, P("M-14 -26H10"), 5, "#c99a6a"); } else if (k === "fish") { ink(x, P("M-34 0C-20 -22 10 -20 24 -4L42 -18V20L24 6C10 20 -20 20 -34 0Z"), "#6fb7d8", 5.5); const e = new Path2D(); e.arc(-18, -4, 4, 0, TAU); fill(x, e, INK); } else { line(x, P("M20 0H58"), 14); line(x, P("M20 0H58"), 6, "#7d5231"); const e = new Path2D(); e.arc(0, 0, 25, 0, TAU); ink(x, e, "#5a5f6a", 5.5); const i = new Path2D(); i.arc(0, 0, 15, 0, TAU); line(x, i, 4, "#7f8694"); } },
      over(T, x, h, S, t, R, at, mine) {
        const g = clamp((t - .22) * 6, 0, 1) * (t < this.off ? t > 2.24 ? (Math.sin(t * 60) > 0 ? 1 : .5) : 1 : 0); if (g > 0) { x.save(); mine(); x.translate(-12, -76); let p = 0; for (const [v] of this.junk) if (t > v && t < v + .14) p = 1 - (t - v) / .14; x.scale(1 + .03 * p, 1); const d = P("M-178 0L-150 -88L-70 -138H70L150 -88L178 0L150 74H-150Z"); x.globalAlpha = .2 * g; fill(x, d, "#ffdf6a"); x.globalAlpha = g; line(x, d, 12); line(x, d, 6, "#ffd24a"); line(x, P("M-150 -58L-134 -78L-84 -112"), 7, "#fff6cf"); x.restore(); }
        for (const [v, k, y] of this.junk) { const q = at(-178, y), d = t - v; if (d > -.3 && d < 0) { const f = (d + .3) / .3, s = [-40, q[1] - 60]; x.save(); const X = mix(s[0], q[0], f), r = Math.max(.01, rim(X)); x.translate(X, mix(s[1], q[1], f) - 50 * Math.sin(Math.PI * f)); x.scale(r, r); x.rotate(f * 5); this.thing(x, k); x.restore(); } else if (d >= 0 && d < .5) { const X = q[0] - 190 * d, r = rim(X); if (r > 0) { x.save(); x.translate(X, q[1] - 330 * d + 1100 * d * d); x.scale(r, r); x.rotate(5 - d * 14); this.thing(x, k); x.restore(); } }
          if (d > .04 && d < .5) { const p = at(-70 + 1.1 * y + 90 * (v > 1), -196), z = Math.min(1, (d - .04) * 12) * clamp((.5 - d) * 8, 0, 1); x.save(); x.translate(p[0], Math.max(30, p[1] + 20 - 44 * d)); x.scale(z, z); ink(x, P("M-8 -22H8V-8H22V8H8V22H-8V8H-22V-8H-8Z"), "#5fe07a", 5.5); x.restore(); } }
        if (t > 1.42 && t < 1.74) { const p = at(-60, -204), z = Math.min(1, (t - 1.42) * 14); x.save(); x.translate(...p); x.scale(z, z); for (const m of [-34, 0, 34]) { const e = new Path2D(); e.arc(m, 0, 11.5, 0, TAU); ink(x, e, "#fff", 4.5); } x.restore(); }
        if (t > 1.8 && t < 3.44) { // then she does it herself
          const e = at(74, -176), a = [R.p[0] - 6, R.p[1] - 34]; let p = a, r = 0, s = 1; if (t > 2.16) { const f = clamp((t - 2.16) / (this.land - 2.16), 0, 1), b = this.hand || a; p = [mix(b[0], e[0], f), Math.max(46, mix(b[1], e[1], f) - 150 * Math.sin(Math.PI * f))]; r = f * 6.28; s = f < 1 ? 1 : 1 + .3 * Math.exp(-(t - this.land) * 9) * Math.cos((t - this.land) * 40); } else this.hand = a; const z = Math.min(1, (t - 1.8) * 12) * clamp((3.44 - t) / .07, 0, 1); x.save(); x.translate(...p); x.rotate(r); x.scale(z * 1.15 * s, z * 1.15 / s); this.thing(x, "tomato"); x.restore();
          if (t < 2.16) { const g2 = new Path2D(); g2.ellipse(R.p[0], R.p[1] - 2, 26, 21, 0, 0, TAU); ink(x, g2, h.mitt, 6); }
        }
      },
    },
    // Mind Control: who is holding whose strings
    mindcontrol: {
      len: 3.5, must: 2.3, turn: 1.78,
      act(T, t, at) {
        if (at(.4)) T.jolt.v = 60; for (const v of [.86, 1.1, 1.34, 1.58]) if (at(v)) T.jolt.v = 60; if (at(this.turn)) { T.ear.v += 12; T.jolt.v = 110; } for (const v of [2.0, 2.24, 2.48, 2.72]) if (at(v)) { T.lean.v += v * 100 % 48 < 24 ? 7 : -7; T.dip.v += 180; } if (at(3.0)) { T.bit("ting", on(130, 40), [0, 0], .3, "#d9a8ff", 1); T.jolt.v = 120; }
      },
      hop(t) { return Math.abs(Math.sin((t - .74) * 13.1)); },
      m0(T) { return on(132, 96); },
      pose(T, t, S) { const s = this.turn, up = t > .06 && t < 3.0, puppet = t > s && t < 3, b = Math.sin((t - s) * 13.1) > 0; S.high = up; S.highL = puppet; S.gone = true; S.big = t < .4 || puppet && b ? 1 : 0; S.shy = puppet; S.blink = 0; const c = this.m0(T), k = clamp((t - .3) / .2, 0, 1); return { high: up, highL: puppet, top: puppet ? [170 + 14 * (b ? 1 : -1), b ? -146 : -62] : [166, -112 - 14 * (t > .74 ? this.hop(t) : 0)], topL: puppet ? [-206, b ? -44 : -128] : null, R: up ? null : on(400, 48), L: t > .3 && !puppet && t < 3.2 ? T.at2(-128, 8) : null, mouse: (m) => t > .36 && t < 3.06 ? [m[0], m[1] - 900] : t < .36 ? [mix(m[0], c[0], k), mix(m[1], c[1], k)] : [mix(c[0], m[0], clamp((t - 3.06) / .2, 0, 1)), mix(c[1], m[1], clamp((t - 3.06) / .2, 0, 1))] }; },
      over(T, x, h, S, t, R, at) {
        if (t < .36 || t > 3.06) return; const s = this.turn, c = this.m0(T), boss = t > s, y = boss ? 0 : t > .74 ? 26 * this.hop(t) : 0, tilt = boss ? 0 : t > .74 ? .3 * Math.sin((t - .74) * 13.1) : 0, z = clamp((t - .36) * 9, 0, 1), p = [c[0], c[1] - 30 * z - y];
        const hand = R.p, str = boss ? [[p[0] + 40, p[1] - 34], [p[0] - 40, p[1] - 30]] : [[p[0] - 26, p[1] - 14], [p[0] + 26, p[1] - 14]]; if (t < 3) for (const [i, e] of str.entries()) { const a = boss && i ? at(-206, Math.sin((t - s) * 13.1) > 0 ? -44 : -128) : [hand[0] - 10 + 14 * i, hand[1] - 8], d = P(`M${a}Q${(a[0] + e[0]) / 2} ${Math.min(a[1], e[1]) - (boss ? 46 : 6) + (boss && i ? 0 : 88)} ${e}`); line(x, d, 13); line(x, d, 7, "#e0b0ff"); }
        x.save(); x.translate(...p); x.rotate(tilt); x.scale(1.2, 1.2); const w = t > .74 && !boss ? Math.sin((t - .74) * 13.1) : 0; for (const m of [-1, 1]) { const l = P(`M${m * 11} 24L${m * (14 + 5 * w * m)} ${38 + (m * w > 0 ? 0 : 5)}L${m * (22 + 5 * w * m)} ${40 + (m * w > 0 ? 0 : 5)}`); line(x, l, 8); const b = boss ? Math.sin((t - s) * 13.1) * m > 0 : 0, r = P(boss ? `M${m * 22} -6L${m * 34} ${b ? -30 : -14}` : `M${m * 22} -2L${m * 34} ${-10 - 12 * w * m}`); line(x, r, 8); }
        const b = new Path2D(); b.ellipse(0, 0, 25, 31, 0, 0, TAU); ink(x, b, "#fff", 5); line(x, P("M0 -30V-12M-24 -10Q0 -6 24 -10"), 3.5); for (const m of [-9, 9]) { const e = new Path2D(); e.ellipse(m, 2, 4.5, boss ? 5 : 6, 0, 0, TAU); fill(x, e, INK); } if (boss) { line(x, P("M-16 -8L-4 -3M16 -8L4 -3"), 4.5); line(x, P("M-9 14Q0 22 9 14"), 4.5); } else line(x, P("M-5 15Q0 12 5 15"), 4); x.restore();
        if (boss && t < 3) { const g = Math.min(1, (t - s) * 10); x.save(); x.translate(p[0] - 2, p[1] - 40); x.rotate(-.08); x.scale(g, g); ink(x, P("M-20 6L-24 -20L-10 -8L0 -26L10 -8L24 -20L20 6Z"), "#f0c040", 5); x.restore(); }
      },
    },
    // Poison Nova: he can smell it too
    poisonnova: {
      len: 3.2, must: 2.1, puffs: [[.2, -186, -40, -34, 1], [.34, 168, -44, 40, 1], [.62, -160, -70, -60, .8], [.8, 140, -70, 66, .8], [1.05, -196, -10, -20, .7], [1.2, 176, -10, 24, .7]],
      act(T, t, at) { if (at(.2)) { T.jolt.v = 160; T.dip.v -= 300; } if (at(1.02)) { T.dip.v += 260; T.ear.v += 9; } if (at(1.72)) { T.dip.v += 260; T.jolt.v = 80; T.bit("ting", T.at2(-14, -92), [0, 0], .3, "#fff", .8); } },
      pose(T, t, S) { const up = t > .06 && t < .8; S.high = up || t > 1.86 && t < 2.95; S.highL = up; S.big = t > .1 && t < .7 ? 1 : 0; const sniff = t > .82 && t < 1.04; S.blink = sniff ? 1 : 0; S.shy = t > 1.04 && t < 1.72; S.sad = S.shy; S.joy = t > 1.9 && t < 2.95; const peg = t > 1.36 && t < 1.76; return { high: S.high, highL: S.highL, top: up ? [178, -124] : [176, -70], topL: [-200, -118], R: S.high ? null : peg ? T.at2(16, -40) : on(400, 48) }; },
      cloud(x, z, k) { x.save(); x.scale(z, z); ink(x, P("M-54 22C-76 18 -70 -14 -46 -12C-44 -46 6 -50 14 -20C36 -30 58 -8 44 8C62 4 78 10 84 22Z"), k); line(x, P("M-30 6C-34 -14 -4 -20 -4 -2C-4 8 -18 8 -18 0M22 4H50"), 5, "#86b83a"); x.restore(); },
      over(T, x, h, S, t, R, at, mine) {
        const g = clamp((t - 1.02) / .25, 0, 1) * clamp((1.5 - t) / .14, 0, 1); if (g > 0) { x.save(); mine(); x.beginPath(); x.ellipse(-40, -66, 88, 64, 0, 0, TAU); x.clip(); x.globalAlpha = .4 * g; fill(x, P("M-140 -140H60V10H-140Z"), "#6fd04a"); x.restore(); }
        for (const [v, a, b, dx, z] of this.puffs) { const k = (t - v) / 1.5; if (k <= 0 || k >= 1) continue; const p = at(a + dx * k, b - 150 * k), s = z * Math.min(1, k * 7) * clamp((1 - k) * 4, 0, 1), X = p[0] + 9 * Math.sin(t * 5 + a), r = Math.min(1, (Math.min(X, W - X) - 2) / (92 * s), (p[1] - 2) / (54 * s)); if (s > .02 && r > .05) { x.save(); x.translate(X, p[1]); this.cloud(x, s * r, z === 1 ? "#dcf59a" : "#c6ec7a"); x.restore(); } }
        if (t > 1.36 && t < 3.05) { // the peg, and what it does to a nose
          const on2 = t >= 1.72, p = on2 ? at(-41, -60) : [R.p[0] - 26, R.p[1] - 2], z = Math.min(1, (t - 1.36) * 12) * clamp((3.05 - t) / .06, 0, 1), o = on2 ? .13 : .34; x.save(); x.translate(...p); x.scale(z * 1.25, z * 1.25); if (on2) { const n = new Path2D(); n.ellipse(-3, 13, 19, 16, 0, 0, TAU); ink(x, n, "#f0506a", 5); } x.rotate(on2 ? .3 : .62);
          for (const m of [-1, 1]) { x.save(); x.translate(0, -24); x.rotate(-m * o); ink(x, P(`M${m * 1} -6L${m * 12} -40H${m * 23}L${m * 14} 2L${m * 11} 32H${m * 3}L${m * 4} 18L${m * 1} 12Z`), "#e8b878", 4.5); x.restore(); } const c = new Path2D(); c.arc(0, -24, 8, 0, TAU); ink(x, c, "#aab2be", 4.5); x.restore();
          if (!on2) { const e = new Path2D(); e.ellipse(R.p[0], R.p[1], 26, 23, 0, 0, TAU); ink(x, e, h.mitt, 6); }
        }
        if (S.joy) { const p = [R.p[0] - 4, R.p[1] - 4]; line(x, path([[p[0] - 8, p[1] - 10], [p[0] - 16, p[1] - 50]]), 33); const e = new Path2D(); e.ellipse(p[0] + 2, p[1] + 2, 36, 31, 0, 0, TAU); ink(x, e, h.mitt, 6.5); line(x, path([[p[0] - 8, p[1] - 6], [p[0] - 16, p[1] - 50]]), 20, h.mitt); for (const y of [-6, 6, 17]) line(x, path([[p[0] - 32, p[1] + y], [p[0] - 10, p[1] + y]]), 4.5); }
      },
    },
    // Suppression Pulse: that was the fuse
    suppressionpulse: {
      len: 3.4, must: 2.2, dark: (t) => t < .8 || t > 2.78 ? 0 : t < .88 ? (Math.sin(t * 160) > 0 ? 1 : .4) : 1,
      act(T, t, at) { if (at(.72)) { T.jolt.v = 380; T.dip.v += 420; T.hop.v = -700; } if (at(1.66)) T.jolt.v = 30; if (at(2.62)) T.bit("puff", T.at2(150, -120), [10, -60], .5, "#8d8a96", .8); if (at(2.78)) { T.jolt.v = 90; T.ear.v += 9; } },
      pose(T, t, S) { S.high = t > .06 && t < .8 || t > 1.5 && t < 2.76; S.big = t > .3 && t < .8 || t > 2.5 && t < 2.62 ? 1 : 0; S.shy = false; S.blink = t > 1.06 && t < 1.13 || t > 1.24 && t < 1.31 || t > 2.1 && t < 2.17 ? 1 : 0; S.joy = t > 2.8 && t < 3.2; return { high: S.high, top: t < 1 ? [186, -100] : [118, -50], R: S.high ? null : on(400, 48) }; },
      over(T, x, h, S, t, R, at, mine) {
        const f = clamp((t - .3) / .42, 0, 1); if (f > 0 && f < 1) { const p = on(300, 60); x.save(); x.globalAlpha = Math.min(1, f * 4); line(x, P(`M${p[0]} -20V${p[1]}`), 46 * (1 - f) + 14); line(x, P(`M${p[0]} -20V${p[1]}`), 34 * (1 - f) + 6, "#8fe3ff"); x.restore(); }
        for (const d of [0, .08]) { const g = (t - .72 - d) / .34; if (g > 0 && g < 1) { const p = on(300, 60), e = new Path2D(); e.ellipse(p[0], p[1], 40 + 230 * g, 26 + 150 * g, .17, 0, TAU); x.save(); x.globalAlpha = 1 - g * g; line(x, e, 30 * (1 - g) + 8); line(x, e, 20 * (1 - g) + 3, "#8fe3ff"); x.restore(); } }
        const k = this.dark(t); if (!k) return; const lit = t > 1.66 && t < 2.62, c = [R.p[0] - 8, R.p[1] - 58];
        x.save(); x.globalCompositeOperation = "source-atop"; if (lit) { const r = 290 + 8 * Math.sin(t * 23), g = x.createRadialGradient(c[0], c[1], 60, c[0], c[1], r); g.addColorStop(0, "rgba(255,170,60,.16)"); g.addColorStop(.5, "rgba(60,30,40,.45)"); g.addColorStop(1, "rgba(12,12,30,.92)"); x.fillStyle = g; } else x.fillStyle = `rgba(12,12,30,${.93 * k})`; x.fillRect(0, 0, W, H); x.restore();
        if (!lit) { x.save(); mine(); if (!S.blink) glow(x, "#3da8ff", () => { for (const [px, m] of [[-84, 1], [4, -1]]) fill(x, P(`M${px - 18 * m} -83L${px + 17 * m} -70C${px + 9 * m} -60 ${px - 9 * m} -60 ${px - 18 * m} -83Z`), "#c4ecff"); }); x.restore(); }
        if (t > 1.5 && t < 2.76) { x.save(); x.translate(c[0], c[1] + 40); ink(x, P("M-11 16V-22C-6 -28 6 -28 11 -22V16Z"), lit ? "#fff3d6" : "#5a5a78", 5); line(x, P("M0 -26V-34"), 4); if (lit) { const w = 4 * Math.sin(t * 17); glow(x, "#ffb03a", () => ink(x, P(`M-10 -38C-14 -52 ${w - 2} -62 ${w} -76C${w + 8} -62 14 -52 10 -38C6 -32 -6 -32 -10 -38Z`), "#ff9a2a", 4)); fill(x, P(`M-4 -38C-6 -46 ${w * .5} -50 ${w * .5} -58C${w * .5 + 4} -50 6 -46 4 -38Z`), "#fff3b0"); } x.restore(); const e = new Path2D(); e.ellipse(R.p[0], R.p[1] + 8, 25, 21, 0, 0, TAU); ink(x, e, lit ? "#a08cb0" : "#1d1c33", 6); }
      },
    },
    // Go for the Throat: the wolf in him saw a ball
    goforthethroat: {
      len: 3.5, must: 2.4, off: 1.18, back: 1.74,
      act(T, t, at) {
        const poof = (n) => { for (let i = 0; i < 11; i++) T.bit("puff", T.at2(-30 + 110 * Math.cos(i * .57), -80 + 70 * Math.sin(i * .57)), [130 * Math.cos(i * .57), 100 * Math.sin(i * .57)], .42, i % 2 ? "#c9cbd6" : "#fff", 1.4); }; if (at(.26)) { poof(); T.jolt.v = 200; T.ear.v += 10; } for (const v of [.62, .86, 1.1]) if (at(v)) T.jolt.v = 60; if (t > .7 && t < this.off) T.tail.x = .3 * Math.sin(t * 40); if (at(this.off)) { T.jolt.v = 260; T.hop.v = -500; }
        if (at(this.back + .3)) { T.jolt.v = 420; T.dip.v += 700; T.hop.v = -800; } if (at(2.36)) { poof(); T.jolt.v = 120; } if (at(2.98)) { T.jolt.v = 70; T.dip.v -= 160; } if (at(3.2)) T.jolt.v = 60;
      },
      ball(t) { const pts = [[.38, 640, 130], [.62, ...on(430, 70)], [.86, ...on(270, 60)], [1.1, ...on(110, 40)], [1.3, -40, 60]]; for (let i = 1; i < pts.length; i++) if (t < pts[i][0]) { const [a, b] = [pts[i - 1], pts[i]], k = clamp((t - a[0]) / (b[0] - a[0]), 0, 1); return [mix(a[1], b[1], k), mix(a[2], b[2], k) - 90 * Math.sin(Math.PI * k)]; } return null; },
      pose(T, t, S) { S.wolf = t > .26 && t < 2.36; const h = S.wolf ? "#5a6072" : null; S.high = t > .06 && t < .5; S.big = t < .4 || t > .9 && t < this.off ? 1 : 0; S.shy = t > .5 && t < .9 || t > 2.36 && t < 3.3; S.joy = t > 2.04 && t < 2.36; S.gone = S.wolf; S.blink = 0; if (t > .5 && t < this.off) T.lean.x = .5 - 1.1 * clamp((t - .5) / .6, 0, 1); return { skin: h, high: S.high, top: [184, -100], R: S.high ? null : t > .7 && t < 2.9 ? T.at2(74, 8) : on(400, 48), L: t > .7 && t < 2.9 ? T.at2(-128, 8) : null }; },
      draw(T, x, h, S, t) {
        if (t < this.off || t >= this.back + .3) return false; const w = { ...h, skin: "#5a6072" }, b = on(BASE, 0); if (T.sc.t < this.off) return false;
        const out = t < 1.6, k = out ? clamp((t - this.off) / .4, 0, 1) : clamp((t - this.back) / .3, 0, 1), p = out ? [b[0] - 110 * k, b[1] - 170 * Math.sin(k * 2.6) + 260 * k * k] : [b[0] - 110 * (1 - k), b[1] - 170 * Math.sin((1 - k) * 2.6) + 260 * (1 - k) ** 2];
        x.save(); x.beginPath(); x.moveTo(0, 0); x.lineTo(W, 0); x.lineTo(W, A[1] + (W - A[0]) * U[1] / U[0]); x.lineTo(0, A[1] - A[0] * U[1] / U[0]); x.clip(); T.free(x, w, { ...S, wolf: true, high: false, highL: false, big: out ? 1 : 0, joy: !out, shy: false }, [p[0], p[1] + 10], out ? -.35 + .5 * k : .3 - .3 * k, .9, .95, [[[-104, -30], [-176, -60], 10], [[104, -30], [40, 10], -10]]); if (!out) { x.translate(p[0] - 38, p[1] - 14); this.pic(x, 1); } x.restore(); T.desk(x, h); T.mousePic(x, on(PAD[0] + 90, PAD[1] + 70), h); return true;
      },
      pic(x, z) { const e = new Path2D(); e.arc(0, 0, 25 * z, 0, TAU); ink(x, e, "#d3f03c", 6); x.save(); x.clip(e); for (const m of [-1, 1]) line(x, P(`M${m * 24 * z} ${-22 * z}Q${m * 2 * z} 0 ${m * 24 * z} ${22 * z}`), 5 * z, "#fff"); x.restore(); },
      over(T, x, h, S, t, R, at) {
        const b = t > .38 && t < this.off ? this.ball(t) : null; if (b) { const r = rim(b[0]); x.save(); x.translate(...b); x.scale(r, r); x.rotate(-t * 9); this.pic(x, .92); x.restore(); }
        if (t > this.back + .3 && t < 3.44) { const m = at(-41, t < 2.36 ? -22 : -24), g = t - 2.98, p = g < 0 ? m : [m[0] - 150 * g, m[1] + 30 * Math.min(1, g * 5) + 96 * Math.min(1, g * 4.5) - 34 * Math.abs(Math.sin(g * 14)) * Math.exp(-g * 5)], z = clamp((3.44 - t) / .07, 0, 1); x.save(); x.translate(...p); x.rotate(g > 0 ? -g * 7 : 0); this.pic(x, z); x.restore(); }
      },
    },
    // Entomb: he laughs until something comes off
    entomb: {
      len: 3.5, must: 2.2, off: 1.62, home: 2.86, wall: [[76, 44, 84], [132, 34, 96], [188, 44, 84], [50, 92, 78], [214, 92, 78], [58, 146, 54], [206, 146, 54]],
      act(T, t, at) {
        this.wall.forEach(([u, v], i) => { if (at(.3 + i * .05)) { T.jolt.v = 90; T.bit("puff", on(u, v + 8), [0, -50], .3, "#c9c2b4", .8); } }); for (const v of [.8, 1.0, 1.2, 1.4]) if (at(v)) { T.dip.v += 230; T.ear.v += 4; T.jolt.v = 40; }
        if (at(this.off)) { T.dip.v += 200; T.jolt.v = 100; } if (at(1.86)) { T.jolt.v = 190; T.bit("puff", on(296, 96), [-40, -50], .3, "#fff", .8); T.bit("puff", on(300, 96), [50, -40], .3, "#fff", .7); } if (at(this.home)) { T.jolt.v = 180; T.dip.v -= 260; T.bit("ting", T.at2(-40, -20), [0, 0], .3, "#fff", 1); } if (at(3.2)) this.wall.forEach(([u, v]) => T.bit("puff", on(u, v), [0, -40], .26, "#c9c2b4", .8));
      },
      pose(T, t, S) { const ha = t > .7 && t < this.off; S.high = t > .06 && t < .6; S.big = t < .5 || ha && Math.sin(t * 31) > 0 ? 1 : 0; S.joy = ha; S.shy = t > this.off && t < this.home; S.jawless = S.shy; S.blink = 0; const f = clamp((t - 2.2) / .2, 0, 1), g = clamp((t - 2.56) / .26, 0, 1), a = on(300, 74), b = T.at2(-22, 4), d = on(400, 48); return { high: S.high, top: [186, -106], R: S.high ? null : t < 2.2 || t > this.home + .1 ? d : [mix(mix(d[0], a[0], f), b[0], g), mix(mix(d[1], a[1], f), b[1], g)], L: t > .3 && t < 3.26 ? T.at2(-128, 8) : null, mouse: (m) => { const c = on(132, 98); return t > .3 && t < 3.24 ? [c[0] + 15 * Math.sin(t * 19), c[1] + 7 * Math.sin(t * 29)] : m; } }; },
      slab(x, u, v, l, k, i) { const c = on(u, v), w = 29; x.save(); x.beginPath(); x.rect(c[0] - 60, c[1] - 200, 120, 200 + 14); x.clip(); x.translate(c[0], c[1] + (l + 14) * (1 - k)); x.rotate(.03 * Math.sin(i * 5)); ink(x, P(`M${-w} 8V${-l + 20}C${-w} ${-l - 4} ${w} ${-l - 4} ${w} ${-l + 20}V8Z`), i % 2 ? "#8b8894" : "#9a97a3"); line(x, P(`M${-w + 9} ${-l + 24}Q${-w + 10} ${-l + 8} 0 ${-l + 8}`), 5, "#c4c1cc"); if (i === 1) fill(x, P(`M-16 ${-l + 54}L-18 ${-l + 28}L-9 ${-l + 38}L0 ${-l + 22}L9 ${-l + 38}L18 ${-l + 28}L16 ${-l + 54}Z`), "#5a5763"); else line(x, P(`M-8 ${-l * .45}L4 ${-l * .36}L-2 ${-l * .24}`), 4, "#5a5763"); x.restore(); },
      over(T, x, h, S, t, R, at, mine) {
        const inn = t > .3 && t < 3.24; if (inn) { const ks = this.wall.map((w, i) => [w, i, clamp((t - .3 - i * .05) / .12, 0, 1) * (t > 3.2 ? 0 : 1)]); for (const [[u, v, l], i, k] of ks.slice(0, 5)) if (k > 0) this.slab(x, u, v, l, k, i); if (t > .55) { const c = on(132, 98); T.mousePic(x, [c[0] + 15 * Math.sin(t * 19), c[1] + 7 * Math.sin(t * 29)], h); } for (const [[u, v, l], i, k] of ks.slice(5)) if (k > 0) this.slab(x, u, v, l, k, i); }
        if (t > this.off && t < this.home) { // his jaw
          const g = t - this.off, k = clamp(g / .24, 0, 1), a = at(-40, -6), b = on(300, 78), f = clamp((t - 2.56) / .26, 0, 1); let p = [mix(a[0], b[0], k), mix(a[1], b[1], k * k) - 30 * Math.sin(Math.PI * k)], r = k * 6.28; if (t > 2.4) p = [mix(b[0], a[0], f), mix(b[1], a[1], f)]; else if (g > .24) p[1] -= 26 * Math.abs(Math.sin((g - .24) * 13)) * Math.exp(-(g - .24) * 6); x.save(); x.translate(...p); x.rotate(k < 1 ? r : t < 2.4 ? .2 * Math.exp(-(g - .24) * 5) * Math.sin(g * 40) : 0); x.translate(40, 12); h.jaw(x); x.restore(); if (t > 2.4) { const e = new Path2D(); e.ellipse(R.p[0] + 4, R.p[1] + 8, 25, 20, 0, 0, TAU); ink(x, e, h.skin, 6); }
        }
      },
    },
    // Seven-Sided Strike: wait for it
    sevensidedstrike: {
      len: 3.6, must: 2.3, cut: 2.1, beads: [[-124, 2, 40, 60, -14], [-104, 34, 96, 110, -8], [18, 34, 300, 120, 12], [42, 4, 420, 80, 18], [-60, 60, 160, 50, -10], [-20, 60, 236, 86, 6], [36, 20, 360, 40, 14]], spots: [[.2, 140, 110, .3], [.34, 440, 120, -.3], [.48, 300, 70, .1], [.62, 160, 210, -.2], [.76, 436, 230, .25], [.9, 136, 160, .1], [1.04, 320, 180, -.1]],
      act(T, t, at) {
        for (const [v, a, b] of this.spots) if (at(v + .02)) { T.jolt.v = 200; T.hop.v = -260; const p = [a - 74, b + 34]; T.bit("ting", p, [0, 0], .26, "#fff6c9", 1.3); for (let i = 0; i < 4; i++) T.bit("spark", p, [170 * Math.cos(i * 1.57 + v * 9), 140 * Math.sin(i * 1.57 + v * 9)], .28, "#ffb03a", .9); }
        if (at(1.2)) { T.dip.v += 240; for (const m of [-1, 1]) T.bit("puff", on(BASE + m * 150, 6), [m * 90, -40], .3, "#fff", 1); } if (at(this.cut)) { T.jolt.v = 170; T.ear.v += 9; }
      },
      draw(T, x, h, S, t) {
        if (t < .14 || t >= 1.2) return false; T.desk(x, h); T.mousePic(x, on(PAD[0] + 90, PAD[1] + 70), h);
        const n = this.spots.filter(([v]) => t >= v).length; for (const j of [n - 2, n - 1]) { if (j < 0) continue; const [v, a, b, r] = this.spots[j], g = t - v; x.save(); x.globalAlpha = j === n - 1 ? 1 : Math.max(0, .55 - g * 2.2); if (x.globalAlpha > 0) T.free(x, h, { ...S, high: false, highL: false, big: 1, shy: false, blink: 0, bored: 0, tail: .8 }, [a + 26 * Math.max(0, 1 - g * 12), b + 74], r, .56, .6, [[[-100, -40], [-216, -62], -6], [[104, -30], [150, -10], -10]]); x.restore(); } return true;
      },
      pose(T, t, S) { const s = this.cut, zen = t > 1.2 && t < s + .1; S.high = t > .06 && t < .14; S.blink = zen ? 1 : 0; S.shut = zen; S.big = t < .14 ? 1 : 0; S.shy = t > s + .1 && t < 3.3; S.beadless = t > s && t < 3.42; const c = on(PAD[0] + 90, PAD[1] + 70); return { high: S.high, top: [186, -100], R: S.high ? null : t > 1.2 && t < 3.3 ? T.at2(-16, 40) : on(400, 48), L: t > 1.2 && t < 3.3 ? T.at2(-70, 40) : null, mouse: (m) => t > 1.2 && t <= 3.3 ? c : m }; },
      over(T, x, h, S, t, R) {
        const s = this.cut; if (t <= s || t > 3.42) return; const g = t - s, z = clamp((3.42 - t) / .07, 0, 1);
        this.beads.forEach(([a, b, u, v, w], i) => { const f = Math.max(0, g - i * .045), p = T.at2(a, b), e = on(u, v), T1 = .3, k = clamp(f / T1, 0, 1), h2 = f < T1 ? 0 : Math.abs(Math.sin((f - T1) * 12)) * 44 * Math.exp(-(f - T1) * 4.5), r = 20 * z, X = mix(p[0], e[0], Math.min(1, f / .8)) + w * f, Y = mix(p[1], e[1], k * k) - h2; if (r <= 0) return; x.save(); x.translate(X, Y); x.rotate(f * w * .06); const c = new Path2D(); c.arc(0, 0, r, 0, TAU); ink(x, c, "#8a5a38", 6); line(x, P("M-9 -7Q-3 -13 4 -12"), 4.5, "#c08a5e"); x.restore(); });
      },
    },
    // Napalm Strike: while it burns anyway
    napalmstrike: {
      len: 3.3, must: 2.1, hits: [[60, 70], [104, 128], [130, 64], [176, 118], [206, 70]],
      act(T, t, at) {
        this.hits.forEach(([u, v], i) => { if (at(.86 + i * .07)) { T.jolt.v = 190; T.hop.v = -300; T.bit("puff", on(u, v), [0, -90], .34, "#ffd24a", 1.6); T.bit("spark", on(u, v), [90 * Math.cos(i * 2), -260], .4, "#ff8a3a", 1.1); } });
        if (at(2.06)) for (const m of [-1, 1]) T.bit("puff", on(130 + m * 30, 40), [m * 40, -90], .4, "#6d6a78", .9); if (at(2.42)) { T.dip.v += 260; T.ear.v += 6; } if (at(2.8)) T.dip.v += 160; if (at(3.0)) this.hits.forEach(([u, v]) => T.bit("puff", on(u, v), [0, -50], .3, "#8d8a96", 1));
      },
      tip: (T, t) => { const a = on(140, 34), b = T.at2(-52, -34), k = clamp((t - 2.22) / .16, 0, 1), e = k * k * (3 - 2 * k); return [mix(a[0], b[0], e), mix(a[1] - 34, b[1], e)]; },
      pose(T, t, S) { const r = t > .06 && t < .6, m = t > 1.16 && t < 2.62; S.high = r; S.big = t > .1 && t < .5 && Math.sin(t * 34) > 0 || t > 2.24 && t < 2.42 ? 1 : 0; S.joy = t > 1.3 && t < 2.2 || t > 2.42 && t < 3; S.shy = false; S.blink = 0; return { high: r, top: [120, -84], R: r ? null : m ? T.at2(74 - 30 * clamp((t - 2.22) / .16, 0, 1), -4) : on(400, 44), L: t > .7 && t < 3.05 ? T.at2(-128, 8) : null, gone: true }; },
      flame(x, c, z, t, i) { const f = 1 + .16 * Math.sin(t * 21 + i * 2), w = 7 * Math.sin(t * 14 + i * 1.7); x.save(); x.translate(...c); x.scale(z, z * f); ink(x, P(`M-26 6C-42 -20 -22 -34 -24 -58C-8 -50 -6 -38 -4 -32C2 -52 ${w - 2} -74 ${w + 6} -92C16 -70 34 -46 28 -20C30 -8 28 0 24 6C10 14 -12 14 -26 6Z`), "#ff6a2a"); fill(x, P(`M-15 5C-24 -12 -12 -20 -10 -34C-2 -24 0 -22 2 -18C6 -30 ${w + 4} -42 ${w + 7} -52C14 -36 22 -22 17 4C8 9 -6 9 -15 5Z`), "#ffc93a"); fill(x, P("M-7 6C-10 -6 0 -10 3 -22C8 -12 12 -4 8 6Z"), "#fff6d6"); x.restore(); },
      over(T, x, h, S, t, R) {
        if (t > .1 && t < .6) { x.save(); x.translate(R.p[0] - 8, R.p[1] - 22); x.rotate(-.12); line(x, P("M14 -20V-62"), 12); line(x, P("M14 -20V-62"), 5, "#aab2be"); const r = new Path2D(); r.roundRect(-22, -30, 44, 62, 9); ink(x, r, "#5f6a48"); line(x, P("M-10 -14H10M-10 -4H10M-10 6H10"), 4.5); x.restore(); const e = new Path2D(); e.ellipse(R.p[0], R.p[1] + 6, 24, 20, 0, 0, TAU); ink(x, e, h.mitt, 6); }
        if (t > .34 && t < .95) { const k = Math.min(1, (t - .34) * 9), on2 = Math.sin(t * 40) > -.4; x.save(); x.transform(U[0], U[1], V[0], V[1], A[0], A[1]); x.translate(132, 90); x.scale(k * 1.1, k * 1.1); if (on2) { const r = new Path2D(); r.arc(0, 0, 44, 0, TAU); line(x, r, 14); line(x, r, 7, "#ff4a3a"); line(x, P("M-62 0H-26M26 0H62M0 -62V-26M0 26V62"), 14); line(x, P("M-62 0H-26M26 0H62M0 -62V-26M0 26V62"), 7, "#ff4a3a"); } x.restore(); }
        if (t > .6 && t < 1.24) { const p = (t - .6) / .64; x.save(); x.translate(680 - 800 * p, 74 - 14 * Math.sin(p * 3)); x.rotate(.05); ink(x, P("M-86 4C-70 -16 -30 -20 6 -18L62 -20L84 -50H104L94 -6C84 8 40 14 -20 14C-56 14 -78 12 -86 4Z"), "#c8382c"); ink(x, P("M-10 2L38 34H64L40 0Z"), "#8f949c"); ink(x, P("M-56 -10C-48 -26 -26 -28 -16 -18L-20 -10Z"), "#bfe9ff", 5); x.restore(); }
        const out = clamp((3.04 - t) / .14, 0, 1); this.hits.map((p, i) => [p, i]).sort((a, b) => a[0][1] - b[0][1]).forEach(([[u, v], i]) => { const g = t - .9 - i * .07; if (g > 0 && out > 0) this.flame(x, on(u, v), (.72 + .16 * (i % 2)) * Math.min(1, g * 8) * out * (t > 2.3 ? .8 : 1), t, i); });
        if (t > 1.16 && t < 2.62) { const e = this.tip(T, t), z = Math.min(1, (t - 1.16) * 10), done = clamp((t - 1.4) / .6, 0, 1), mix3 = (a, b) => `rgb(${a.map((v, i) => Math.round(mix(v, b[i], done)))})`; const s = path([[R.p[0] + 22, R.p[1] + 4], e]); line(x, s, 14); line(x, s, 6, "#a8713f"); if (t < 2.44) { const b = t > 2.36 ? .6 : 1; x.save(); x.translate(e[0], e[1] + 1.5 * Math.sin(t * 9)); x.scale(z * b * 1.45, z * b * 1.45); x.rotate(-.2); const m = new Path2D(); m.roundRect(-20, -17, 40, 34, 11); ink(x, m, mix3([255, 255, 255], [214, 140, 62])); line(x, P("M-9 -8Q0 -12 9 -8"), 5, done > .6 ? "#f3c078" : "#eef2f8"); x.restore(); } const f = new Path2D(); f.ellipse(R.p[0], R.p[1], 26, 23, 0, 0, TAU); ink(x, f, h.mitt, 6); }
      },
    },
    // Ancestral Healing: his grandmother thinks he looks thin
    ancestralhealing: {
      len: 3.3, must: 2.2,
      act(T, t, at) {
        if (at(.4)) for (let i = 0; i < 8; i++) T.bit(i % 2 ? "puff" : "spark", T.at2(110 + 50 * Math.cos(i), -170 + 40 * Math.sin(i)), [80 * Math.cos(i), 70 * Math.sin(i)], .4, i % 2 ? "#c9f6ff" : "#7de3ff", 1.2); if (at(1.12)) { T.dip.v += 260; T.ear.v += 8; }
        if (at(1.5)) { T.dip.v -= 260; T.jolt.v = 90; T.ear.v -= 8; for (let i = 0; i < 10; i++) T.bit("spark", T.at2(-170 + 34 * i, -10 - 70 * ((i * 7) % 3)), [10 * Math.cos(i), -200 - 60 * (i % 3)], .6, i % 2 ? "#9dffb0" : "#e8fff0", 1.1); } for (const v of [1.86, 2.08, 2.3]) if (at(v)) { T.dip.v += 330; T.ear.v += 4; }
        if (at(2.78)) for (let i = 0; i < 7; i++) T.bit("puff", T.at2(110 + 50 * Math.cos(i), -170 + 40 * Math.sin(i)), [30 * Math.cos(i), -60], .4, "#c9f6ff", 1);
      },
      pose(T, t, S) { S.high = t > .06 && t < .42; S.big = t < .34 || t > .92 && t < 1.12 ? 1 : 0; S.shy = t > .44 && t < .92 || t > 1.8 && t < 2.8; S.joy = t > 1.12 && t < 1.8; S.blink = 0; return { high: S.high, top: [186, -100], R: S.high ? null : on(400, 48) }; },
      over(T, x, h, S, t, R, at, mine) {
        if (t < .4 || t > 2.84) return; const z = Math.min(1, (t - .4) * 6) * clamp((2.84 - t) / .1, 0, 1), f = at(104, -166 + 5 * Math.sin(t * 5)), pat = t > 1.7 && t < 2.5;
        const say2 = (c, w, d) => line(x, d, w, c), arm = (b) => { const d = path([[-34, 26], b]); say2(INK, 38, d); say2("#a5ecff", 25, d); };
        x.save(); x.globalAlpha = .93; x.translate(...f); x.scale(z, z); glow(x, "#7de3ff", () => { const g = P("M-62 74C-70 30 -66 6 -48 -4C-66 -40 -40 -78 4 -78C48 -78 70 -42 54 -4C72 8 76 34 70 74C58 60 50 60 40 74C28 60 18 60 6 74C-6 60 -16 60 -28 74C-38 60 -50 60 -62 74Z"); ink(x, g, "#a5ecff"); });
        const b = new Path2D(); b.arc(16, -92, 23, 0, TAU); ink(x, b, "#eafaff"); line(x, P("M8 -98Q16 -104 26 -96"), 4, "#8fcfe6"); ink(x, P("M-42 -38C-40 -72 -14 -82 8 -80C40 -80 58 -56 54 -30C38 -58 -4 -62 -42 -38Z"), "#eafaff", 5); ink(x, P("M-60 24C-40 0 50 0 70 28C54 46 -40 48 -60 24Z"), "#c79bff", 5); line(x, P("M-46 26L-34 16L-20 30L-6 16L10 32L24 18L40 32L52 20"), 4, "#8a5fd0");
        for (const px of [-26, 14]) { const e = new Path2D(); e.arc(px, -24, 16, 0, TAU); ink(x, e, "#f4fdff", 5); if (S.joy || pat) line(x, P(`M${px - 7} -21Q${px} -31 ${px + 7} -21`), 5); else { const o = new Path2D(); o.arc(px - 5, -22, 4.5, 0, TAU); fill(x, o, INK); } } line(x, P("M-10 -26H-2"), 5); line(x, P("M-22 2Q-8 10 6 2"), 5); for (const px of [-24, 6]) ink(x, P(`M${px - 6} 4L${px - 2} -12L${px + 7} 4Z`), "#fff", 3.5); x.restore();
        x.save(); x.translate(...f); x.scale(z, z); const rel = (p) => [p[0] - f[0], p[1] - f[1]];
        if (t < 1.66) { // soup
          const k = clamp((t - .72) / .26, 0, 1), e = k * k * (3 - 2 * k), m = rel(at(-34, -20)), s = [mix(-92, m[0], e), mix(26, m[1], e)], hd = [s[0] + 62, s[1] - 26]; const c = P("M-84 34H-20C-20 62 -34 72 -52 72C-70 72 -84 62 -84 34Z"); if (t < 1.4) { x.save(); x.translate(56, 6); ink(x, c, "#c98a4a"); const o = new Path2D(); o.ellipse(-52, 34, 33, 9, 0, 0, TAU); ink(x, o, "#ffb13a", 5); for (const i of [-1, 1]) line(x, P(`M${-52 + i * 11} 18Q${-46 + i * 11} 8 ${-52 + i * 11} ${-2 - 4 * Math.sin(t * 6)}`), 4.5, "#fff"); x.restore(); }
          arm(hd); const q = path([hd, s]); say2(INK, 14, q); say2("#dfe5ec", 6, q); const o = new Path2D(); o.ellipse(s[0], s[1], 19, 13, -.3, 0, TAU); ink(x, o, t < 1.12 ? "#ffb13a" : "#dfe5ec", 5); const p = new Path2D(); p.arc(hd[0], hd[1], 17, 0, TAU); ink(x, p, "#a5ecff", 6);
        } else if (pat || t < 2.84) { const p = rel(at(10, -206)), up = pat ? 30 * Math.abs(Math.cos((t - 1.86) * Math.PI / .22)) * (t > 1.75 ? 1 : 0) : 0; if (pat) { arm([p[0], p[1] - up]); const o = new Path2D(); o.arc(p[0], p[1] - up, 20, 0, TAU); ink(x, o, "#a5ecff", 6); } }
        x.restore(); if (S.shy && t > 1.7) { x.save(); mine(); for (const px of [-112, 34]) { const e = new Path2D(); e.ellipse(px, -34, 15, 8, 0, 0, TAU); fill(x, e, "rgba(255,90,90,.6)"); } x.restore(); }
      },
    },
    // Mighty Gust: and then a feather
    mightygust: {
      len: 3.4, must: 2.3, grab: 1.86, home: 2.62,
      w(t) { if (t < .4) return 0; if (t < this.grab) return Math.min(1, ((t - .4) / .42) ** 1.6); const g = clamp((t - this.grab) / (this.home - this.grab), 0, 1) * 3, i = Math.floor(g), f = clamp((g - i) * 1.7, 0, 1); return 1 - Math.min(3, i + f * f * (3 - 2 * f)) / 3; }, // three annoyed tugs
      act(T, t, at) {
        if (at(.4)) { T.jolt.v = 130; T.tail.v -= 6; } if (t > .5 && t < 1.4) T.lean.x = -.5 - .12 * Math.sin(t * 40);
        for (const i of [0, 1, 2]) if (at(this.grab + .12 + i * .253)) { T.jolt.v = 70; T.bit("puff", on(300 + 60 * i, 158), [-60, -30], .26, "#fff", .8); } if (at(2.86)) { T.jolt.v = 150; T.bit("puff", on(130, 96), [-60, -40], .26, "#fff", .8); }
      },
      key(n, t) { const w = this.w(t), [u] = SETS.full[n], i = Object.keys(SETS.full).indexOf(n), blow = t < 1.5 ? 1 : 0; if (!w) return null; const dx = -w * (118 + (u - 272) * .28); return { dx, up: -dx * U[1] / U[0] + blow * w * (n === "space" ? 16 : 6) * (1 + Math.sin(t * 37 + i * 2)), spin: blow * w * .1 * Math.sin(t * 29 + i * 1.7) }; },
      pose(T, t, S) { const blow = t > .4 && t < 1.4; S.high = t > .06 && t < .5; S.wind = t < 1.5 ? clamp((t - .4) * 5, 0, 1) * clamp((1.5 - t) * 6, 0, 1) * (1 + .1 * Math.sin(t * 44)) : 0; S.big = t < .4 ? 1 : 0; S.squint = blow; S.shy = t > 1.6 && t < 2.9; S.gone2 = t > 1.5 && t < 3.16; S.blink = 0; const g = clamp((t - .46) / .4, 0, 1), b = clamp((t - 2.66) / .2, 0, 1);
        return { high: S.high, top: [186, -110], R: S.high ? null : t < 2.7 ? T.at2(84, 8) : on(400, 48), L: t > .46 && t < 2.88 ? T.at2(-128, 8) : null, mouse: (m) => t < 2.66 ? [m[0] - 420 * g * g, m[1] - 170 * g * g] : [m[0] + 40 * (1 - b), m[1] - 330 * (1 - b * b)] }; },
      over(T, x, h, S, t, R, at) {
        if (t > .4 && t < 1.5) for (let i = 0; i < 8; i++) { const c = ((t * 1.9 + i * .37) % 1), l = 90 + 40 * (i % 3), X = 640 - 760 * c, Y = 30 + i * 44 + 12 * Math.sin(i * 3), al = clamp(Math.min(X - 10, 602 - X - l) / 90 + .15, 0, 1); if (al <= 0) continue; const d = i % 3 ? `M${X} ${Y}Q${X + l * .5} ${Y - 10} ${X + l} ${Y}` : `M${X + 14} ${Y + 20}C${X - 12} ${Y + 20} ${X - 12} ${Y - 6} ${X + 16} ${Y - 4}C${X + 40} ${Y - 2} ${X + 60} ${Y - 12} ${X + l} ${Y}`; x.save(); x.globalAlpha = al; line(x, P(d), 13); line(x, P(d), 7, "#e8f9ff"); x.restore(); }
        if (t > 1.6 && t < 3.0) { // Swiftwing fetches it back
          const dx = -this.w(t) * (118 + 186 * .28), e = on(510, 128), k = clamp((t - 1.6) / .2, 0, 1) * clamp((3 - t) / .2, 0, 1), z = k * (2 - k), g = [e[0] + dx + 14, e[1] + dx * U[1] / U[0]], o = on(472, 24), p = [mix(o[0], g[0], z), mix(o[1], g[1], z)], B = [o, [Math.min(556, o[0] + 20), o[1] - 118 * z], [Math.min(552, p[0] + 60), p[1] - 118 * z], [p[0] + 4, p[1] - 12]], N = (s) => { const i = 1 - s, w = [i * i * i, 3 * i * i * s, 3 * i * s * s, s * s * s]; return [0, 1].map((c) => B.reduce((v, b, j) => v + b[c] * w[j], 0)); }, neck = P(`M${B[0]}C${B[1]} ${B[2]} ${B[3]}`);
          const behind = () => { x.beginPath(); x.moveTo(0, 0); x.lineTo(W, 0); x.lineTo(W, A[1] + (W - A[0]) * U[1] / U[0] - 3); x.lineTo(0, A[1] - A[0] * U[1] / U[0] - 3); x.clip(); }, part = (a, b) => path([...Array(13)].map((_, i) => N(mix(a, b, i / 12)))), over = z > .5, up = part(0, over ? .5 : 1), down = part(.42, .97);
          x.save(); behind(); line(x, up, 80); x.restore(); if (over) line(x, down, 80); x.save(); behind(); line(x, up, 67, "#fff"); x.lineCap = "butt"; x.lineWidth = 67; x.strokeStyle = "#7a4f2e"; x.stroke(part(0, .2)); for (const m of [-24, 0, 24]) { const a = N(.19), b = N(.29), d = [b[0] - a[0], b[1] - a[1]], l = Math.hypot(...d) || 1, n = [-d[1] / l, d[0] / l]; fill(x, path([[a[0] + n[0] * (m - 13), a[1] + n[1] * (m - 13)], [b[0] + n[0] * m, b[1] + n[1] * m], [a[0] + n[0] * (m + 13), a[1] + n[1] * (m + 13)]], true), "#7a4f2e"); } x.restore(); if (over) line(x, down, 67, "#fff");
          x.save(); if (!over) behind(); for (const [s, o2] of [[.2, -14], [.21, 12], [.32, 0], [.44, -13], [.46, 13], [.6, 0], [.72, -12]]) { const a = N(s), b = N(s + .05), d = [b[0] - a[0], b[1] - a[1]], l = Math.hypot(...d) || 1, w = [-d[1] / l * o2, d[0] / l * o2]; line(x, path([[a[0] + w[0], a[1] + w[1]], [b[0] + w[0], b[1] + w[1]]]), 5, s < .22 ? "#fff" : "#b9c4d2"); } x.restore();
          x.save(); if (!over) behind(); x.translate(...p); x.scale(.86, .86); x.rotate(-.06 + (t < 2.7 ? .07 * Math.sin((t - 1.86) * 24.8) : 0)); const c = new Path2D(); c.ellipse(0, -18, 47, 43, 0, 0, TAU); ink(x, c, "#fff"); HEROES.falstad.eagle(x, true, t > this.grab && t < 2.7); x.restore();
        }
      },
    },
    // Stay Awhile and Listen: page one of nine hundred
    stayawhileandlisten: {
      len: 3.5, must: 2.3,
      nod(n, t) { const i = ["1", "q", "a", "2", "w", "3", "e", "space", "4", "r"].indexOf(n); return clamp((t - .75 - i * .09) / .16, 0, 1) * (t < 3.02 ? 1 : 0); },
      act(T, t, at) { if (at(.22)) { T.jolt.v = 170; T.dip.v += 160; for (const m of [-1, 1]) T.bit("puff", on(128 + m * 74, 126), [m * 90, -30], .34, "#d9c9a4", 1.1); } if (t > 1.95 && t < 3) T.dip.x = Math.max(T.dip.x, 26 * clamp((t - 1.95) * 4, 0, 1) + 5 * Math.sin(t * 5)); if (at(3.02)) { T.dip.x = 0; T.dip.v = -500; T.jolt.v = 260; T.ear.v += 12; T.hop.v = -900; } },
      key(n, t) { const k = this.nod(n, t); return t > 3.02 && t < 3.24 ? { dx: 0, up: 26 * Math.sin((t - 3.02) / .22 * Math.PI) } : k ? { dx: 0, up: -8 * k, spin: .12 * k * (n.charCodeAt(0) % 2 ? 1 : -1) } : null; },
      pose(T, t, S) { const read = t > .2 && t < 1.95; S.high = read && t > .3; S.big = read && Math.sin(t * 27) > 0 || t < .1 ? 1 : 0; S.blink = t > 1.9 && t < 3.02 ? 1 : 0; S.shy = t > 3.02; S.bored = 0; return { high: S.high, top: [176, -96 + 12 * Math.sin(t * 9)], R: S.high ? null : on(400, 48), L: t > .1 && t < 3.42 ? on(62, 92) : null, mouse: (m) => t > .1 && t < 3.38 ? [m[0], m[1] - 900] : m }; },
      z(x, p, s, a) { x.save(); x.translate(...p); x.scale(s, s); x.rotate(.12); x.globalAlpha = a; line(x, P("M-10 -12H10L-10 12H10"), 13); line(x, P("M-10 -12H10L-10 12H10"), 6, "#fff"); x.restore(); },
      over(T, x, h, S, t, R, at) {
        if (t > .1 && t < 3.36) { // the book
          const z = clamp((3.36 - t) / .08, 0, 1), f = clamp((t - .1) / .12, 0, 1), c = on(136, 90); x.save(); x.translate(c[0], c[1] - 260 * (1 - f * f)); x.transform(U[0], U[1], V[0], V[1], 0, 0); x.scale(z, z); const b = new Path2D(); b.roundRect(-96, -58, 192, 122, 10); ink(x, b, "#8f2f2a"); ink(x, P("M-84 -46C-56 -60 -20 -58 0 -46C20 -58 56 -60 84 -46V50C56 38 20 40 0 52C-20 40 -56 38 -84 50Z"), "#fbf1d6", 5); line(x, P("M0 -46V52"), 5); for (let i = 0; i < 5; i++) for (const m of [-1, 1]) line(x, P(`M${m * 14} ${-28 + i * 14}Q${m * 42} ${-36 + i * 14} ${m * 70} ${-30 + i * 14}`), 4.5, "#b79f78"); if (t > .5 && t < 1.95) { const k = ((t - .5) * 2.4) % 1, w = 84 * Math.cos(k * Math.PI); ink(x, P(`M0 -46C${w * .3} ${-60 - 20 * Math.sin(k * 3.14)} ${w * .7} ${-60 - 24 * Math.sin(k * 3.14)} ${w} ${-46 - 10 * Math.sin(k * 3.14)}V50C${w * .7} 38 ${w * .3} 40 0 52Z`), "#fffaf0", 4.5); } x.restore();
          if (t > .22) { const p = on(44, 100), e = new Path2D(); e.ellipse(p[0], p[1] - 4, 27, 23, 0, 0, TAU); ink(x, e, h.mitt, 6); }
        }
        if (t > .34 && t < 1.98) { // blah
          const z = Math.min(1, (t - .34) * 9) * clamp((1.98 - t) / .06, 0, 1), g = clamp((t - .34) / 1.2, 0, 1), q = at(-80, -148), w = 84 + 36 * g, d = 34 + 12 * g; x.save(); x.translate(Math.max(q[0] - 60, w + 10), q[1] - 26); x.scale(z, z); const b = P(`M${-w + 16} ${-d - 20}H${w - 16}Q${w} ${-d - 20} ${w} ${-d - 4}V${d - 36}Q${w} ${d - 20} ${w - 16} ${d - 20}H${w * .5}L${w * .5 + 14} ${d + 10}L${w * .2} ${d - 20}H${-w + 16}Q${-w} ${d - 20} ${-w} ${d - 36}V${-d - 4}Q${-w} ${-d - 20} ${-w + 16} ${-d - 20}Z`); ink(x, b, "#fff"); x.save(); x.clip(b); const o = (t * 46) % 18; for (let i = -1; i < 8; i++) { const y = -d - 8 + i * 18 - o + 14, l = w * (1.2 + .5 * Math.sin((i + Math.floor(t * 46 / 18)) * 2.3)); let s = `M${-w + 16} ${y}`; for (let j = 1; j * 9 < l; j++) s += `L${-w + 16 + j * 9} ${y + (j % 2 ? -4 : 4)}`; line(x, P(s), 4.5, "#55505f"); } x.restore(); x.restore();
        }
        if (t > .8 && t < 3.02) ["q", "3", "space", "4", "1"].forEach((n, i) => { const c = T.onKey(n), k = ((t - .9 - i * .23) / .9); if (k > 0) { const u = k % 1; this.z(x, [c[0] + 10 * Math.sin(k * 6), c[1] - 14 - 64 * u], .55 + .35 * u, 1 - u * u); } });
        if (t > 2.05 && t < 3.02) { const n = at(-70, -52), r = 15 + 13 * Math.sin((t - 2.05) * 5) ** 2; const b = new Path2D(); b.arc(n[0] - r * .8, n[1] + r * .5, r, 0, TAU); ink(x, b, "rgba(190,232,255,.85)", 5); line(x, P(`M${n[0] - r * 1.1} ${n[1] + r * .1}l5 -4`), 4.5, "#fff"); const k = (t - 2.05) * 1.1 % 1; this.z(x, [at(40, -190)[0] + 30 * k, at(40, -190)[1] - 20 * k], .9 + .6 * k, 1 - k * k); }
      },
    },
    // Wave of Force: the glass was not part of the plan
    waveofforce: {
      len: 3.3, must: 2.2, hit: .66, mid: (T) => T.at2(152, -146),
      act(T, t, at) {
        const s = this.hit; if (at(s)) { T.jolt.v = 420; T.hop.v = -900; T.dip.v -= 300; T.tail.v += 12; T.ear.v += 9; } if (at(s + .12)) { T.jolt.v = 300; for (let i = 0; i < 7; i++) T.bit("shard", this.mid(T), [170 * Math.cos(i * .9), 120 * Math.sin(i * .9)], .6, "#eafaff", .8); }
        for (const [i, v] of [1.82, 2.02, 2.22].entries()) if (at(v)) { T.dip.v += 60; T.bit("note", T.at2(-84 - 8 * i, -60), [-70, -90], .8, "#d9a8ff", .8); } if (at(2.44)) { T.jolt.v = 160; T.ear.v += 8; T.bit("shard", this.mid(T), [60, 60], .5, "#eafaff", 1); }
      },
      pose(T, t, S) { const s = this.hit, hide = t > 1.5 && t < 3; S.high = t > .06 && t < s + .3 || hide; S.highL = t > .2 && t < s + .26; S.gone = t > .06 && t < 3; S.big = t > .2 && t < s + .2 ? 1 : 0; S.shy = t > s + .2 && t < 1.6 || t > 2.46 && t < 3; S.whistle = t > 1.7 && t < 2.44; S.blink = S.whistle ? 1 : 0; S.joy = false; return { high: S.high, highL: S.highL, top: hide ? [166, -92] : t < s ? [176, -70 - 16 * Math.sin(t * 40)] : [212, -116], topL: t < s ? [-186, -56 + 6 * Math.sin(t * 38)] : [-222, -120], R: S.high ? null : on(400, 48) }; },
      over(T, x, h, S, t, R, at) {
        const s = this.hit, c = at(-30, -70), o = this.mid(T);
        if (t > .1 && t < s) { const k = (t - .1) / (s - .1); x.save(); x.translate(c[0], c[1] - 138); HEROES.liming.orb(x, 12 + 26 * k + 3 * Math.sin(t * 50), t * 3); x.restore(); for (let i = 0; i < 7; i++) { const a = i * .9 + t * 3, r = 130 * (1 - (t * 3 + i * .31) % 1) + 34; line(x, path([[c[0] + r * Math.cos(a), c[1] - 138 + r * .7 * Math.sin(a)], [c[0] + (r + 20) * Math.cos(a), c[1] - 138 + (r + 20) * .7 * Math.sin(a)]]), 5, "#d9a8ff"); } }
        for (const d of [0, .07, .14]) { const f = (t - s - d) / .34; if (f > 0 && f < 1) { const e = new Path2D(); e.ellipse(c[0], c[1], 60 + 420 * f, 44 + 300 * f, .1, 0, TAU); x.save(); x.globalAlpha = 1 - f * f; line(x, e, 34 * (1 - f) + 8); line(x, e, 24 * (1 - f) + 2, d ? "#d9a8ff" : "#a24dff"); x.restore(); } }
        const g = t - s - .12, out = clamp((3.06 - t) / .06, 0, 1); if (g < 0 || !out) return; const more = t > 2.44 ? 1 : 0;
        x.save(); x.translate(...o); x.globalAlpha = out; const n = 8, arm = (i, l) => { const a = i * TAU / n + .3 * Math.sin(i * 4), pts = [[0, 0]]; for (let j = 1; j <= 3; j++) pts.push([l * j / 3 * Math.cos(a + (j % 2 ? .16 : -.12)), l * j / 3 * Math.sin(a + (j % 2 ? .16 : -.12))]); return pts; }, len = (i) => (62 + 34 * ((i * 5) % 4) / 3) * (more ? 1.22 : 1) * (Math.abs(i * TAU / n - Math.PI) < .9 ? .72 : 1) * clamp(g * 14, 0, 1); let d = "", web = ""; for (let i = 0; i < n; i++) { d += arm(i, len(i)).map((p, j) => `${j ? "L" : "M"}${p}`).join(""); if (i % 3 !== 1) web += `M${arm(i, 66)[2]}L${arm((i + 1) % n, 66)[2]}`; }
        line(x, P(d), 14); if (g > .06) line(x, P(web), 12); line(x, P(d), 7, "#fff"); if (g > .06) line(x, P(web), 5.5, "#fff"); x.restore();
        if (t > 1.5) { const k = clamp((t - 1.5) / .16, 0, 1) * out, p = [o[0] + 60 * (1 - k), o[1] + 40 * (1 - k)]; x.save(); x.translate(p[0], p[1] + 2 * Math.sin(t * 9)); if (k > 0) h.orb(x, 20 + 32 * k, t); x.restore(); const e = new Path2D(); e.ellipse(R.p[0], R.p[1], 27, 25, 0, 0, TAU); ink(x, e, h.mitt, 6); }
      },
    },
    // Lightbomb: somebody has to hold it
    lightbomb: {
      len: 3.1, must: 1.95, boom: 1.62,
      spot(T, t) { const a = T.at2(178, -150), b = T.at2(-190, -122), hops = [[.3, a, b], [.62, b, a], [.88, a, b], [1.08, b, a], [1.24, a, b], [1.36, b, T.at2(-20, -206)]]; let p = a; hops.forEach(([v, f, g], i) => { const d = Math.min(.2, (hops[i + 1]?.[0] ?? 1.5) - v), k = clamp((t - v) / d, 0, 1); if (t >= v) p = [mix(f[0], g[0], k), mix(f[1], g[1], k) - 46 * Math.sin(Math.PI * k) * (i < 5 ? 1 : .2)]; }); return p; },
      act(T, t, at) {
        for (const v of [.3, .62, .88, 1.08, 1.24]) if (at(v)) { T.lean.v += v * 7 * (Math.round(v * 50) % 2 ? 1 : -1); T.dip.v += 90; }
        if (at(this.boom)) { T.dip.v += 900; T.jolt.v = 520; T.hop.v = -900; T.ear.v += 14; for (let i = 0; i < 14; i++) T.bit(i % 2 ? "bigstar" : "puff", T.at2(-20, -120), [(170 + 50 * (i % 3)) * Math.cos(i * .9), (150 + 40 * (i % 3)) * Math.sin(i * .9)], .5, i % 2 ? "#ffe27a" : "#fff", 1.7); }
        for (const v of [1.9, 2.2, 2.5]) if (at(v)) T.bit("puff", T.at2(-60 + 60 * (v * 10 % 3), -200), [10, -70], .7, "#6d6a78", 1.1); if (at(2.82)) { T.dip.v -= 300; T.ear.v += 12; for (let i = 0; i < 9; i++) T.bit("puff", T.at2(-130 + 32 * i, -100 - 50 * Math.sin(i)), [60 * (i - 4), -40], .3, "#55525f", 1.4); }
      },
      pose(T, t, S) { const s = this.boom, h = t < s && t > .06; S.gone = true; S.high = h; S.highL = h && t > .3; S.big = h && t > .5 ? 1 : 0; S.shy = h && t > .36 || t > s && t < 2.1; S.blink = t > 2.1 && t < 2.2 || t > 2.36 && t < 2.46 ? 1 : 0; S.soot = t > s && t < 2.82; S.sad = t > s && t < 2.82; S.poof = 1 + .3 * Math.exp(-(t - s) * 8) * Math.sin(t * 40); const w = h ? this.spot(T, t) : [0, 0], l = w[0] < 306; return { high: h, highL: S.highL, top: [176, -96 + (h && l ? 12 * Math.sin(t * 40) : 0)], topL: [-192, -72 + (h && !l ? 12 * Math.sin(t * 40) : 0)], R: h ? null : on(400, 48) }; },
      over(T, x, h, S, t, R, at, mine) {
        if (t > .08 && t < this.boom) { const p = this.spot(T, t), w = clamp(t / this.boom, 0, 1), r = 25 + 17 * w * w + 4 * Math.sin(t * (12 + 50 * w)); x.save(); x.translate(...p); glow(x, "#ffd24a", () => { const o = new Path2D(); o.arc(0, 0, r, 0, TAU); ink(x, o, Math.sin(t * (12 + 60 * w)) > .3 ? "#ff8a4a" : "#ffe27a"); }); const i = new Path2D(); i.arc(-r * .2, -r * .2, r * .5, 0, TAU); fill(x, i, "#fff"); x.restore(); }
        const f = (t - this.boom) / .22; if (f > 0 && f < 1) { const p = at(-20, -104); x.save(); x.globalAlpha = 1 - f * f; x.translate(...p); x.scale(1 + f * .8, 1 + f * .28); ink(x, star(112, 11, .66), "#fff"); fill(x, star(82, 11, .6), "#ffe27a"); x.restore(); }
      },
    },
    // Divine Shield: every paladin knows what comes next
    divineshield: {
      len: 3.1, must: 2.2,
      act(T, t, at) {
        if (at(.26)) { T.jolt.v = 90; T.dip.v -= 200; for (let i = 0; i < 8; i++) T.bit("spark", [306 + 210 * Math.cos(i * .8), 180 + 130 * Math.sin(i * .8)], [90 * Math.cos(i * .8), 80 * Math.sin(i * .8)], .4, i % 2 ? "#ffe27a" : "#fff", 1); }
        if (at(1.42)) { T.jolt.v = 140; for (let i = 0; i < 12; i++) T.bit(i % 2 ? "spark" : "puff", [306 + 90 * Math.cos(i), 170 + 70 * Math.sin(i)], [70 * Math.cos(i), -260], .5, i % 2 ? "#8dffb0" : "#dcffe6", 1.2); } if (at(1.96)) for (let i = 0; i < 12; i++) T.bit("spark", [306 + 220 * Math.cos(i * .52), 170 + 140 * Math.sin(i * .52)], [70 * Math.cos(i * .52), 90 * Math.sin(i * .52) + 60], .34, "#ffe27a", .8);
        if (at(2.32)) { T.dip.x = 60; T.dip.v = 300; T.jolt.v = 520; T.hop.v = -800; T.tail.v += 9; T.dizzy = .5; for (const m of [-1, 1]) for (const z of [1, .6]) T.bit("puff", on(BASE + m * 150, 10), [m * 190 * z, -50], .36, "#fff", 1.3 * z); }
      },
      pose(T, t, S) { S.high = t > .06 && t < 1.42; S.gone = t > .5 && t < 1.42; S.joy = S.gone; S.big = t < .4 || S.joy && Math.sin(t * 26) > 0 ? 1 : 0; S.shy = t > 2.32 && t < 2.9; S.blink = 0; return { high: S.high, top: [t > .5 ? 158 : 186, -122 + (S.joy ? 5 * Math.sin(t * 14) : 0)], R: S.high ? null : on(400, 48) }; },
      bubble(x, z, t) { x.save(); x.translate(306, 168); x.scale(z, z); const b = new Path2D(); b.ellipse(0, 0, 252, 158, .06, 0, TAU); x.globalAlpha = .26; fill(x, b, "#ffdf6a"); x.globalAlpha = 1; line(x, b, 13); line(x, b, 6.5, "#ffd24a"); line(x, P("M-206 -56C-190 -94 -150 -124 -108 -134M-84 -141L-70 -144"), 10, "#fff6cf"); line(x, P("M214 40C202 74 176 100 148 116"), 7, "#fff6cf"); x.restore(); },
      draw(T, x, h, S, t) {
        if (t < 1.42 || t >= 2.32) return false; T.desk(x, h); T.mousePic(x, on(PAD[0] + 90, PAD[1] + 70), h);
        if (t > 2.14) { const f = clamp((t - 2.14) / .18, 0, 1), b = on(BASE, 0); x.save(); x.beginPath(); x.moveTo(0, 0); x.lineTo(W, 0); x.lineTo(W, A[1] + (W - A[0]) * U[1] / U[0]); x.lineTo(0, A[1] - A[0] * U[1] / U[0]); x.clip(); T.free(x, h, { ...S, shy: true, big: 1, high: false, highL: false, joy: false }, [b[0], b[1] + 6 - 330 * (1 - f * f)], 0, .94, 1.1, [[[-104, -30], [-168, -90], 10], [[104, -30], [170, -90], -10]]); x.restore(); }
        if (t < 1.96) this.bubble(x, t > 1.9 ? 1 + (t - 1.9) * 1.4 : 1, t); if (t < 1.66) { const g = clamp((1.66 - t) / .24, 0, 1), p = P(`M${306 - 90 * g} -20H${306 + 90 * g}V${238 + 20 * g}Q306 ${268 + 10 * g} ${306 - 90 * g} ${238 - 10 * g}Z`); x.save(); x.globalAlpha = .85; fill(x, p, "#a8ffc4"); x.globalAlpha = 1; fill(x, P(`M${306 - 44 * g} -20H${306 + 44 * g}V256H${306 - 44 * g}Z`), "#fff"); x.restore(); }
        return true;
      },
      over(T, x, h, S, t, R) {
        if (t > .24 && t < 1.42) { const g = t - .24; this.bubble(x, 1 - Math.exp(-g * 16) * Math.cos(g * 20) * (g > .08 ? .5 : 1), t); }
        if (t > .5 && t < 1.42) { // home
          const z = Math.min(1, (t - .5) * 12), w = clamp((t - .6) / .8, 0, 1); x.save(); x.translate(R.p[0] - 6, R.p[1] - 20); x.scale(z, z); x.rotate(.1 * Math.sin(t * 14)); for (let i = 0; i < 3; i++) { const r = 40 + 14 * ((t * 1.6 + i / 3) % 1), e = new Path2D(); e.arc(0, 0, r, t * 7 + i * 2.1, t * 7 + i * 2.1 + 1.3); x.globalAlpha = w; line(x, e, 6, "#6dff9a"); } x.globalAlpha = 1; ink(x, P("M-30 -8C-32 -30 -12 -38 4 -36C26 -34 36 -16 32 6C30 26 10 32 -8 30C-26 28 -30 10 -30 -8Z"), "#c9b79a"); glow(x, "#4dffb0", () => line(x, P("M10 -12C2 -22 -16 -14 -14 2C-12 16 10 16 12 2C12 -4 2 -8 -2 0"), 6, "#2fbf8a")); x.restore(); const e = new Path2D(); e.ellipse(R.p[0] + 2, R.p[1] + 12, 25, 20, .1, 0, TAU); ink(x, e, h.mitt, 6);
        }
      },
    },
    // Blessed Shield: it always comes back
    blessedshield: {
      len: 2.9, must: 1.95, way: [[.26, 440, 150], [.46, 562, 70], [.66, 380, 40], [.88, 52, 120], [1.08, 150, 330], [1.3, 560, 300], [1.48, 470, 46]],
      at(T, t) { const w = [...this.way, [1.9, ...T.at2(10, -196)]]; for (let i = 1; i < w.length; i++) if (t < w[i][0]) { const g = clamp((t - w[i - 1][0]) / (w[i][0] - w[i - 1][0]), 0, 1); return [mix(w[i - 1][1], w[i][1], g), mix(w[i - 1][2], w[i][2], g)]; } const f = t - 1.9, e = w[w.length - 1]; return [e[1] - 210 * f, e[2] - 330 * f + 900 * f * f]; },
      act(T, t, at) {
        for (const [v, a, b] of this.way.slice(1, 6)) if (at(v)) { T.jolt.v = 130; T.bit("ting", [a, b], [0, 0], .3, "#fff6c9", 1); for (let i = 0; i < 4; i++) T.bit("spark", [a, b], [170 * Math.cos(i * 1.6 + v), 130 * Math.sin(i * 1.6 + v)], .3, "#ffe27a", .8); } if (at(1.08)) T.hop.v = -900;
        if (at(1.9)) { T.dip.v += 860; T.jolt.v = 420; T.hop.v = -380; T.dizzy = .8; T.ear.v += 9; for (const m of [-1, 1]) T.bit("puff", T.at2(m * 60, -190), [m * 170, -60], .32, "#fff", 1.2); } if (at(2.44)) { T.jolt.v = 120; for (const m of [-1, 1]) T.bit("puff", on(110 + m * 40, 100), [m * 100, -30], .3, "#fff", .9); }
      },
      pose(T, t, S) { S.gone = t > .06 && t < 2.72; S.high = t > .06 && t < .24 || t > 1.5 && t < 1.9; S.big = t < .4 ? 1 : 0; S.joy = t > 1.0 && t < 1.9; S.blink = 0; return { high: S.high, top: [178, -110], R: S.high ? null : on(t < .5 ? 440 : 400, 40) }; },
      pic(x, z, a, sq = 1) { x.save(); x.rotate(a); x.scale(z * sq, z); ink(x, P("M-62 -66L0 -84L62 -66C66 -8 50 52 0 96C-50 52 -66 -8 -62 -66Z"), "#4a4852"); ink(x, P("M-46 -52L0 -66L46 -52C48 -6 36 36 0 70C-36 36 -48 -6 -46 -52Z"), "#f7f2e6", 4); fill(x, P("M-6 -50H6V-18C18 -20 22 -30 20 -42H34C36 -20 22 -8 6 -6V46L0 56L-6 46V-6C-22 -8 -36 -20 -34 -42H-20C-22 -30 -18 -20 -6 -18Z"), "#4a4852"); x.restore(); },
      over(T, x, h, S, t, R) {
        if (t < .1 || t > 2.74) return; const land = t > 2.44, p = t < .26 ? [R.p[0] - 6, R.p[1] - 14] : land ? on(112, 88) : this.at(T, t), air = t > .26 && !land; if (air && t < 1.9) for (let i = 4; i > 0; i--) { const q = this.at(T, Math.max(.26, t - i * .024)); x.save(); x.globalAlpha = .13 * (5 - i); x.translate(...q); const c = new Path2D(); c.arc(0, 0, 42, 0, TAU); fill(x, c, "#ffe9a0"); x.restore(); }
        x.save(); x.translate(...p); const k = rim(p[0]) < .9 ? .8 : 1; if (land) { x.transform(U[0], U[1], V[0], V[1], 0, 0); this.pic(x, .74 * clamp((2.74 - t) / .06, 0, 1), .5); } else this.pic(x, .62 * k, air ? t * 26 : -.3); x.restore();
        if (t > .1 && t < .24) { const e = new Path2D(); e.ellipse(R.p[0], R.p[1] + 6, 25, 23, 0, 0, TAU); ink(x, e, h.mitt, 6); }
      },
    },
    // Cocoon: he goes in as a beetle
    cocoon: {
      len: 3.2, must: 2.2,
      act(T, t, at) {
        for (let v = .3; v < 1.0; v += .1) if (at(v)) { T.lean.v += Math.round(v * 10) % 2 ? 7 : -7; T.dip.v += 60; } if (t > 1.2 && t < 1.7) T.lean.x = .5 * Math.sin(t * 46) * clamp((t - 1.2) * 2.4, 0, 1);
        if (at(1.72)) { T.jolt.v = 260; T.dip.v -= 560; for (let i = 0; i < 12; i++) T.bit(i % 3 ? "puff" : "spark", T.at2(-20 + (i % 2 ? 150 : -160), -20 - 20 * (i % 6)), [(i % 2 ? 1 : -1) * (120 + 30 * (i % 4)), -40 + 30 * (i % 3)], .5, ["#ffb0e6", "#fff", "#f3efe2"][i % 3], 1.5); } if (t > 1.8 && t < 2.8 && at(1.9 + Math.floor((t - 1.9) / .16) * .16)) T.bit("spark", T.at2(-170 + 340 * ((t * 3.7) % 1), -150), [0, 60], .6, ["#ffe27a", "#ff8ad8", "#8ff0ff"][Math.floor(t * 9) % 3], .8);
        if (at(2.92)) { for (let i = 0; i < 9; i++) T.bit("puff", T.at2(-190 + 46 * i, -130 + 30 * (i % 2)), [30 * (i - 4), -50], .28, "#ffd6f2", 1.2); T.dip.v += 160; }
      },
      pose(T, t, S) { S.high = t > .06 && t < .3 || t > 1.76 && t < 2.6; S.highL = t > 1.76 && t < 2.6; S.big = t < .3 || t > 1.72 && t < 2.1 ? 1 : 0; S.shy = t > 2.6 && t < 2.92; S.joy = t > 1.76 && t < 2.6; S.fly = t > 1.74 && t < 2.92; S.blink = 0; const w = t >= .3 && t < 1.76; return { high: S.high, highL: S.highL, top: [190, -70], topL: [-196, -66], R: S.high ? null : w ? T.at2(60, 10) : on(400, 48), L: w ? T.at2(-120, 10) : null, gone: false }; },
      draw(T, x, h, S, t, mine) { // the wings go behind him
        if (t < 1.74 || t > 2.92 || this.busy) return false; const g = t - 1.74, z = (1 - Math.exp(-g * 11) * Math.cos(g * 20)) * clamp((2.92 - t) / .06, 0, 1), f = .82 + .18 * Math.cos(t * (t < 2.6 ? 13 : 3));
        x.save(); mine(); for (const m of [-1, 1]) { x.save(); x.translate(m * 84 - 4, -84); x.scale(m * z * f * 1.2, z * 1.02); ink(x, P("M0 10C20 -70 90 -150 156 -132C196 -110 176 -34 120 0C164 10 168 62 128 78C82 92 30 60 0 24Z"), "#ff8ad8"); fill(x, P("M22 0C44 -58 96 -112 142 -104C164 -90 146 -40 104 -14Z"), "#ffd24a"); fill(x, P("M26 20C66 16 118 14 130 34C132 60 74 62 26 28Z"), "#8f6bff"); for (const [u, v, r] of [[118, -76, 14], [100, 36, 10], [82, -42, 8]]) { const c = new Path2D(); c.arc(u, v, r, 0, TAU); ink(x, c, "#fff", 3.5); } x.restore(); } x.restore(); return false;
      },
      over(T, x, h, S, t, R, at, mine) {
        if (t < .3 || t > 1.76) return; x.save(); mine(); const n = 9, k = clamp((t - .3) / .74, 0, 1) * n, bite = clamp((t - 1.24) / .46, 0, 1);
        for (let i = 0; i < Math.ceil(k); i++) { const g = clamp(k - i, 0, 1), y = 26 - i * 24, w = 158 - Math.max(0, i - 4) ** 2 * 3.6 - (i < 1 ? 6 : 0), a = path(Array.from({ length: 21 }, (_, j) => { const q = j / 20 * g; return [-w + 2 * w * q, y + 13 * Math.sin(q * Math.PI) + (i % 2 ? 12 : -8) * (q - .5)]; })); line(x, a, 37); line(x, a, 27, i % 2 ? "#efe9d8" : "#fbf7ea"); }
        if (t > .74) for (const px of [-84, 6]) { x.save(); const e = new Path2D(); e.ellipse(px, -76, 26, 17, 0, 0, TAU); ink(x, e, "#1c1730", 5); x.restore(); glow(x, "#3dff6a", () => { const o = new Path2D(); o.ellipse(px + 7 * Math.sin(t * 7), -76, 9, t > 1.1 && t < 1.2 ? 1.5 : 10, 0, 0, TAU); fill(x, o, "#9dffb0"); }); }
        if (bite > 0) { const c = path([[-30, -196], [-14, -160], [-36, -124], [-8, -90], [-30, -52], [-12, -14], [-26, 30]].slice(0, 2 + Math.floor(bite * 5.99))); line(x, c, 9 + 6 * bite); if (bite > .5) glow(x, "#ff8ad8", () => line(x, c, 4 + 5 * bite, "#ffd6f2")); } x.restore();
      },
    },
    // Scarlet Aegis: the keys have joined the Crusade
    scarletaegis: {
      len: 3.2, must: 2.2, off: 1.3, on2: 2.0,
      act(T, t, at) {
        if (at(.3)) { T.jolt.v = 80; for (let i = 0; i < 8; i++) T.bit("spark", on(266 + 32 * i, 110 + 30 * (i % 2)), [20 * Math.cos(i), -200], .45, i % 2 ? "#ffd24a" : "#ff6a5a", .9); }
        if (at(this.off)) { T.jolt.v = 90; T.ear.v += 7; } if (at(this.on2)) { T.jolt.v = 420; T.dip.v += 700; for (const m of [-1, 1]) T.bit("puff", [T.onKey("2")[0] + m * 30, T.onKey("2")[1] + 30], [m * 130, -40], .3, "#fff", 1); } if (at(2.4) || at(2.62)) T.jolt.v = 130;
        if (at(2.92)) for (const n of ["1", "2", "3", "4"]) T.bit("puff", [T.onKey(n)[0], T.onKey(n)[1] + 6], [0, -60], .28, "#fff", .9);
      },
      bow(t) { return t > .8 && t < 1.2 ? Math.abs(Math.sin((t - .8) * 7.85)) : t > 2.3 && t < 2.75 ? Math.abs(Math.sin((t - 2.3) * 14)) : 0; },
      key(n, t) { if (T0 && !T0.full) n = { q: "1", w: "2", e: "3", r: "4" }[n]; if (!"1234".includes(n)) return null; if (n !== "2") return { dx: 0, up: 22 * this.bow(t) }; const o = this.off; if (t > o && t < this.on2) { const g = t - o; return { dx: 0, up: 44 * Math.abs(Math.sin(g * 9.5)) * (g < .66 ? 1 : 0), spin: .3 * Math.sin(g * 30) * (g < .66 ? 1 : 0), eyes: 1 }; } return { dx: 0, up: t >= this.on2 && t < 2.3 ? -9 : 22 * this.bow(t), eyes: t > o && t < 2.8 ? 1 : 0 }; },
      pose(T, t, S) { T0 = T; const up = t > .06 && t < 1.2, hit = t > 1.62 && t < this.on2; S.high = up || hit; S.big = t < .5 || t > this.on2 && t < 2.2 ? 1 : 0; S.joy = t > .7 && t < 1.3 || t > 2.3 && t < 3; S.blink = 0; T.rage = 0; return { high: S.high, top: hit ? [168, -128] : [178, -108], R: S.high ? null : t < 1.62 ? on(400, 48) : t < 2.3 ? on(436, 78) : on(400, 48) }; },
      mitre(x, z) { x.scale(z, z); ink(x, P("M-26 6L-38 -44C-22 -37 -17 -52 0 -53C17 -52 25 -37 38 -44L26 6C11 -1 -11 -1 -26 6Z"), "#b3202e", 5.5); line(x, P("M-24 2C-11 -4 11 -4 24 2"), 7, "#f2c230"); ink(x, P("M0 -38L10 -24L0 -11L-10 -24Z"), "#ff5a4a", 3.5); },
      over(T, x, h, S, t, R, at) {
        const out = clamp((2.96 - t) / .06, 0, 1), put = (p, z, a) => { x.save(); x.translate(...p); x.rotate(a); this.mitre(x, z); x.restore(); };
        for (const [i, k] of (T.full ? ["4", "3", "2", "1"] : ["r", "e", "w", "q"]).entries()) { const n = "4321"[i], from = .42 + i * .07, z = Math.min(1, Math.max(0, t - from) * 12) * out; if (z <= 0) continue; const [u, v, w, d] = T.K[k], c = on(u + w * .5, v + d * .12), up = this.key(k, t)?.up || 0, drop = Math.max(0, 1 - (t - from) * 7);
          if (n === "2" && t > this.off && t < this.on2) { const g = t - this.off; if (g < .5) put([c[0] + 230 * g, c[1] - 14 - 420 * g + 900 * g * g], .86, g * 13); continue; }
          put([c[0], c[1] - 12 - up - 60 * drop * drop], (n === "2" && t >= this.on2 ? 1.32 : .86) * z, n === "2" && t >= this.on2 ? -.08 : .1); }
        if (t > 1.62 && t < this.on2) { const p = [R.p[0] - 8, R.p[1] - 22]; put(p, 1.32, -.2); const e = new Path2D(); e.ellipse(R.p[0], R.p[1] + 4, 26, 22, 0, 0, TAU); ink(x, e, h.mitt, 6); }
      },
    },
    // Summon Sindragosa: great. And now his paw is frozen to the key
    summonsindragosa: {
      len: 3, must: 2.1, cold: (t) => clamp((t - .56) / .5, 0, 1) * clamp((2.96 - t) / .24, 0, 1), tug: (t) => t < 1.36 || t > 2.72 ? 0 : t < 2.14 ? [1.36, 1.72].reduce((s, v) => s + (t > v && t < v + .3 ? Math.sin((t - v) / .3 * Math.PI) : 0), 0) * .16 : t < 2.6 ? 1 : 1 - (t - 2.6) / .12,
      act(T, t, at) {
        if (at(.56)) T.jolt.v = 90; if (t > .56 && t < 1.1 && at(Math.ceil(t * 30) / 30 - .0001)) T.bit("spark", on(mix(500, 40, (t - .56) / .54), 90 + 60 * Math.sin(t * 40)), [-60, -190], .4, "#dff6ff", .8);
        for (const v of [1.36, 1.72]) if (at(v)) { T.dip.v -= 260; T.lean.v -= 4; T.jolt.v = -60; } if (at(2.14)) { T.dip.v -= 420; T.jolt.v = -160; for (let i = 0; i < 6; i++) T.bit("shard", T.onKey("e"), [120 * Math.cos(i), -160 - 60 * Math.sin(i * 2)], .5, "#c9f1ff", .7); }
        if (at(2.72)) { T.dip.v += 420; T.jolt.v = 260; T.hop.v = -340; for (let i = 0; i < 7; i++) T.bit("shard", on(120 + 60 * i, 60 + 30 * (i % 3)), [70 * Math.cos(i * 2), -180], .45, "#c9f1ff", .8); }
      },
      key(n, t) { const g = Math.min(.2, this.tug(t)); return t < 1.3 ? null : t > 2.14 && t < 2.7 ? { gone: true } : { dx: 0, up: 60 * g, spin: 0 }; }, // all of them, in one piece
      pose(T, t, S) { const g = this.tug(t), p = T.onKey("e"); S.high = t > .06 && t < 1.02 || t > 2.14 && t < 2.6; S.big = t < .9 || t > 1.36 && t < 1.66 || t > 1.72 && t < 2.02 ? 1 : 0; S.blink = 0; S.joy = t > 1.02 && t < 1.28; S.shy = t > 2.14 && t < 2.62; return { high: S.high, top: [170, -120], R: S.high ? null : [p[0] + (t > 1.36 && t < 2.1 ? 2 * Math.sin(t * 80) : 0), p[1] - 76 * g], split: (x, desk) => { desk(); this.ice(x, t); } }; },
      ice(x, t) {
        const c = this.cold(t); if (c <= 0) return;
        const u0 = DU * (1 - clamp((t - .56) / .5, 0, 1)); x.save(); x.beginPath(); for (const [i, p] of [on(u0, 0), on(DU, 0), on(DU, DV), on(u0 - 14, DV)].entries()) x[i ? "lineTo" : "moveTo"](...p); x.closePath(); x.clip(); x.globalAlpha = .46 * Math.min(1, c * 2); fill(x, path([on(0, 0), on(DU, 0), on(DU, DV), on(0, DV)], true), "#8fdcff"); x.globalAlpha = Math.min(1, c * 2);
        for (const [u, v, l] of [[60, 130, 50], [180, 40, 60], [330, 150, 70], [470, 30, 40], [490, 140, 34]]) line(x, path([on(u, v), on(u + l, v - 14)]), 5, "#fff"); x.restore();
      },
      over(T, x, h, S, t, R) {
        if (t > 2.14 && t < 2.68) { // and there it stays
          x.save(); x.translate(clamp(R.p[0] - 6, 0, 486), R.p[1] - (S.high ? 54 : -26)); x.rotate(S.high ? .08 + .22 * Math.exp(-(t - 2.14) * 6) * Math.sin(t * 34) : -.1); const k = new Path2D(); k.roundRect(-112, -44, 224, 92, 14); for (const [u, l] of [[-92, 20], [-60, 40], [-22, 24], [16, 44], [56, 22], [90, 34]]) ink(x, P(`M${u - 10} 46H${u + 10}L${u} ${50 + l}Z`), "#d5f4ff", 4); ink(x, k, "#9fe0fb"); x.font = "700 26px Rajdhani, Arial"; x.textAlign = "center"; x.textBaseline = "middle";
          "REWQ4321".split("").forEach((n, i) => { const u = -78 + 52 * (i % 4), w = i < 4 ? -20 : 23, e = new Path2D(); e.roundRect(u - 22, w - 17, 44, 34, 8); ink(x, e, i < 4 ? "#fff" : "#dcdfe8", 4); x.save(); x.translate(u, w); x.rotate(Math.PI); x.fillStyle = INK; x.fillText(n, 0, -1); x.restore(); }); x.save(); x.globalAlpha = .34; fill(x, k, "#8fdcff"); x.restore(); line(x, P("M-96 -30L-60 -36M40 -34L92 -28M-88 36L-40 30"), 5, "#fff"); x.restore();
        }
        const c = this.cold(t); if (c > 0) { // the desk under ice, from the right to the left
          for (let i = 0; i < 9; i++) { const u = 30 + i * 58, l = (22 + 16 * ((i * 5) % 3)) * clamp((t - .6 - (8 - i) * .05) / .2, 0, 1) * Math.min(1, c * 2), p = on(u, DV); if (l > 1) ink(x, P(`M${p[0] - 11} ${p[1] + 8}H${p[0] + 11}L${p[0]} ${p[1] + 12 + l}Z`), "#d5f4ff", 4); }
        }
        const f = clamp((t - .16) / .26, 0, 1) * clamp((1.42 - t) / .26, 0, 1); if (f <= 0) return; // a dragon made of bones and bad breath
        const p = [mix(650, 486, 1 - (1 - f) ** 2), 96 + 5 * Math.sin(t * 9)], z = clamp((632 - p[0]) / 130, 0, 1), o = t > .5 && t < 1.08 ? 1 : 0;
        if (o) { const g = mix(490, 330, clamp((t - .5) / .4, 0, 1)), a = [p[0] - 72, p[1] + 26], m = on(g, 70), c = new Path2D(); // his breath, down on the keys
          for (let i = 0; i < 9; i++) { const f = ((i / 9 + t * 2.4) % 1), rr = 9 + 34 * f, px = mix(a[0], m[0], f) + 9 * Math.sin(i * 5) * f, py = mix(a[1], m[1], f); c.moveTo(px + rr, py); c.arc(px, py, rr, 0, TAU); } ink(x, c, "#cdf1ff", 5); }
        x.save(); x.globalAlpha = 1; x.translate(...p); x.scale(1.06 * z, 1.06 * z); for (const [a, l] of [[.5, 78], [.95, 62]]) turn(x, 26, -26, a, () => ink(x, P(`M-15 6C-12 -20 -4 ${-l * .7} 14 ${-l}C16 ${-l * .5} 16 -16 14 8Z`), "#a9bccb")); turn(x, -8, 22, o ? .5 : .08, () => { ink(x, P("M46 -4L-58 0L-66 14C-30 26 20 26 56 14Z"), "#dbe8f1", 6); for (const q of [-50, -32, -14]) ink(x, P(`M${q} 2L${q + 6} -12L${q + 12} 2Z`), "#fff", 3); });
        ink(x, P("M70 -34C40 -48 10 -46 -16 -30L-72 -14C-84 -8 -84 8 -72 14L-14 20C10 30 50 28 74 16Z"), "#eef6fb"); for (const q of [-66, -48, -30]) ink(x, P(`M${q} 13L${q + 6} 27L${q + 13} 14Z`), "#fff", 3); const e = new Path2D(); e.ellipse(6, -10, 17, 13, -.2, 0, TAU); fill(x, e, INK); glow(x, "#39b8ff", () => { const g = new Path2D(); g.arc(3, -9, 7, 0, TAU); fill(x, g, "#8fe2ff"); }); const n = new Path2D(); n.ellipse(-62, -3, 6, 4, 0, 0, TAU); fill(x, n, INK); x.restore();
      },
    },
    // Play Again!: one coin, three vikings
    playagain: {
      len: 3, must: 2.2,
      act(T, t, at) {
        if (at(.34)) { T.jolt.v = 220; for (const m of [-1, 0, 1]) T.bit("puff", on(BASE + m * 150, 6), [m * 60, -60], .34, "#fff", 1.1); } if (at(1.36)) { T.jolt.v = 60; T.bit("ting", on(150, 60), [0, 0], .4, "#fff", 1); }
        for (const [v, u] of [[1.5, 78], [1.68, 440], [1.88, BASE]]) if (at(v)) { T.jolt.v = v > 1.8 ? 260 : 110; for (let i = 0; i < 5; i++) T.bit(i % 2 ? "spark" : "puff", on(u + 24 * (i - 2), 2), [40 * (i - 2), -190], .4, ["#ffd24a", "#fff"][i % 2], 1); } if (at(1.88)) { T.dip.v -= 520; T.ear.v += 10; T.tail.v += 8; }
      },
      pose(T, t, S) { S.big = t < .2 || t > 1.9 && t < 2.6 ? 1 : 0; S.blink = 0; S.joy = t > 1.9 && t < 2.72; S.high = t > .06 && t < .16 || S.joy; return { high: S.high, highL: S.joy, top: [186, -90], R: t >= .16 && t <= 1.9 ? on(400, 48) : null }; },
      say(x, txt, y, size, c, px = 306) { x.save(); x.font = `700 ${size}px Rajdhani, Arial`; x.textAlign = "center"; x.textBaseline = "middle"; x.lineJoin = "round"; x.lineWidth = 14; x.strokeStyle = INK; x.strokeText(txt, px, y); x.fillStyle = c; x.fillText(txt, px, y); x.restore(); },
      draw(T, x, h, S, t) {
        if (t < .16 || t >= 2) return false; const b = on(BASE, 0), down = (k) => 300 * k * k, back = (v) => { const g = t - v; return g < 0 ? null : 1 - Math.exp(-g * 11) * Math.cos(g * 20); }, off = (i, v) => { const r = back(v); return r === null ? down(clamp((t - .16 - i * .05) / .26, 0, 1)) : Math.max(-16, 260 * (1 - r)); };
        x.save(); x.beginPath(); x.moveTo(0, 0); x.lineTo(W, 0); x.lineTo(W, A[1] + (W - A[0]) * U[1] / U[0]); x.lineTo(0, A[1] - A[0] * U[1] / U[0]); x.clip(); const s = { ...S, solo: true, dead: t < 1.4, high: false, highL: false, blink: 0, joy: t > 1.4, big: t < 1.4 ? 0 : 1 }, arms = [[[-104, -30], [-168, 10], 10], [[104, -30], [170, 12], -10]];
        for (const [i, v, c, px, py, z, a, d] of [[1, 1.5, "#e2502e", -176, -46, .8, -.16, -1], [2, 1.68, "#ffd24a", 158, -96, .84, .3, 1]]) { x.save(); x.translate(b[0], b[1] + off(i, v)); x.transform(U[0], U[1], TILT, 1, 0, 0); h.mate(x, s, c, px, py, z, a, d); x.restore(); }
        T.free(x, h, s, [b[0], b[1] + 4 + off(0, 1.88)], t < 1.4 ? -.1 * clamp((t - .16) * 5, 0, 1) : 0, 1, 1, arms); x.restore(); T.desk(x, h); T.mousePic(x, on(PAD[0] + 90, PAD[1] + 70), h);
        if (t > .46 && t < 1.5) { const n = 3 - Math.floor((t - .5) / .3); this.say(x, "CONTINUE?", 96, 66, "#ffd24a"); if (n > 0) { const g = ((t - .5) / .3) % 1; this.say(x, String(Math.min(3, n)), 176, 96 - 24 * Math.min(1, g * 4), "#fff"); } }
        if (t > .96 && t < 1.4) { const g = (t - .96) / .4, to = on(150, 60), p = [mix(4, to[0], g), mix(120, to[1], g * g) - 90 * Math.sin(g * Math.PI)]; x.save(); x.translate(...p); x.scale(rim(p[0]), rim(p[0])); x.scale(Math.cos(t * 26) || .05, 1); const c = new Path2D(); c.arc(0, 0, 30, 0, TAU); ink(x, c, "#f2c230"); const d = new Path2D(); d.arc(0, 0, 19, 0, TAU); line(x, d, 4.5, "#b98a16"); line(x, P("M0 -9V9"), 6, "#b98a16"); x.restore(); }
        return true;
      },
      over(T, x, h, S, t) { if (t > 2 && t < 2.7) this.say(x, "1UP", 44, 58, "#8dff6a", 536); },
    },
    // Ultimate Evolution: he looks at the mouse and sees room for improvement
    ultimateevolution: {
      len: 3.1, must: 2.2, way: [[.98, 0], [1.42, 1], [1.84, 2], [2.16, 3]],
      act(T, t, at) {
        if (at(.3)) for (let i = 0; i < 6; i++) T.bit("drop", T.mp, [90 * Math.cos(i), -140 - 30 * i], .4, "#9dff3a", .8); if (at(.94)) { T.jolt.v = 160; for (let i = 0; i < 9; i++) T.bit(i % 2 ? "drop" : "puff", T.mp, [170 * Math.cos(i * .7), -90 - 130 * Math.abs(Math.sin(i * .7))], .45, i % 2 ? "#9dff3a" : "#d6ffa0", 1); }
        if (at(2.24)) T.dip.v += 80; if (at(2.94)) for (let i = 0; i < 5; i++) T.bit("puff", T.mp, [70 * Math.cos(i * 1.3), -60], .3, "#d6ffa0", 1);
      },
      key(n, t) { if (t < 1 || t > 2.16) return null; const c = T0.onKey(n), p = this.pos(T0, t); return T0.mp && Math.hypot(c[0] - p[0], c[1] + 40 - p[1]) < 36 ? { dx: 0, up: -8 } : null; }, // it walks on them
      pos(T, t) { const q = [T.mp, on(330, 74), on(450, 132), T.mp], i = t < 1.42 ? 0 : t < 1.84 ? 1 : 2, a = [.98, 1.42, 1.84][i], b = [1.42, 1.84, 2.16][i], g = clamp((t - a) / (b - a), 0, 1), e = g * g * (3 - 2 * g); return [mix(q[i][0], q[i + 1][0], e), mix(q[i][1], q[i + 1][1], e) - 5 * Math.abs(Math.sin(t * 40)) * (g > 0 && g < 1 ? 1 : 0)]; },
      pose(T, t, S) { T0 = T; const pet = t > 2.24 && t < 2.94, mp = T.mp; S.high = t > .06 && t < .26; S.big = t < .3 || t > .94 && t < 1.1 ? 1 : 0; S.shy = t > .94 && t < 1.5; S.joy = t > 1.5 && t < 2.94; S.blink = 0; return { high: S.high, R: t > .26 ? on(440, 20) : null, L: t > .26 && t < 2.24 ? T.at2(-138, 6) : pet && mp ? [mp[0] + 6 + 9 * Math.sin(t * 16), mp[1] - 58] : null, mouse: (m) => { T.mp ??= m; if (t < .1) T.mp = m; return t > .94 && t < 2.94 ? [-200, -200] : T.mp; } }; },
      over(T, x, h, S, t) {
        const m = T.mp; if (!m || t > 2.94) return; if (t > .28 && t < .94) { const g = clamp((t - .28) / .14, 0, 1), w = 1 + .09 * Math.sin(t * 34) * (t - .2); x.save(); x.translate(m[0] - 2, m[1] + 24); x.scale(g * w, g / w); ink(x, P("M-46 8C-54 -34 -30 -84 0 -84C32 -84 54 -34 46 8C30 20 -30 20 -46 8Z"), "#7fd636"); fill(x, P("M-30 -20C-30 -46 -18 -66 -6 -68C-14 -52 -18 -34 -16 -18Z"), "#e4ffb8"); line(x, P("M10 -60C18 -40 14 -20 24 -2M-34 -6C-20 -14 -8 -4 -4 8"), 4.5, "#4f9a1e"); x.restore(); }
        if (t < .94) return; const p = this.pos(T, t), run = t > .98 && t < 2.16, face = t > 1.84 ? -1 : 1;
        x.save(); x.translate(p[0], p[1]); const z = 1.16; x.scale(z, z); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const w = run ? 9 * Math.sin(t * 46 + i * 2.1 + (s > 0 ? 3 : 0)) : 2 * Math.sin(t * 9 + i), l = path([[s * 18, 6 + (i - 1) * 9], [s * 44, -12 + (i - 1) * 16 + w * .5], [s * (54 + 3 * i) + w, 26 + (i - 1) * 15]]); line(x, l, 13); line(x, l, 5, "#c9c0b4"); }
        T.mousePic(x, [3, -6], h); for (const s of [-1, 1]) { const e = new Path2D(); e.arc(s * 12, -16, 10, 0, TAU); ink(x, e, "#eaffc0", 4); x.beginPath(); if (t > 2.24) line(x, P(`M${s * 12 - 6} -14Q${s * 12} -22 ${s * 12 + 6} -14`), 4); else { x.arc(s * 12 + 3 * face, -15, 4.5, 0, TAU); x.fillStyle = INK; x.fill(); } } ink(x, P("M-12 12L-7 24L-2 12ZM2 12L7 24L12 12Z"), "#fff", 3.5); x.restore();
        if (t > 2.24) { const paw = T.mp; const a = [paw[0] + 6 + 9 * Math.sin(t * 16), paw[1] - 50], g = new Path2D(); g.ellipse(a[0], a[1], 27, 22, .1, 0, TAU); ink(x, g, h.mitt, 6); for (const [i, v] of [2.3, 2.52].entries()) { const f = (t - v) / .5; if (f <= 0 || f >= 1) continue; x.save(); x.translate(paw[0] - 50 + 24 * i, paw[1] - 60 - 60 * f); const s = Math.min(1, f * 6) * Math.min(1, (1 - f) * 4); x.scale(s, s); ink(x, P("M0 16C-24 0 -20 -18 -8 -18C-3 -18 0 -14 0 -10C0 -14 3 -18 8 -18C20 -18 24 0 0 16Z"), "#ff6a8a", 4.5); x.restore(); } }
      },
    },
    // Ley Line Seal: time stops. Everybody checks their internet
    leylineseal: {
      len: 3, must: 1.95,
      act(T, t, at) {
        if (at(.3)) { T.jolt.v = 160; T.dip.v -= 200; } 
        if (at(1.9)) { const l = (T.sc.log || []).filter((k) => k in T.K); T.sc.again = l.length ? l.slice(-8) : ["r"]; } // what he really pressed while time stood still, all of it at once
        const a = T.sc.again; if (a) a.forEach((k, i) => { if (at(1.92 + i * .62 / a.length)) { T.key[k] = 1; T.dip.v += 110; T.jolt.v = 70; } }); if (at(2.6)) { T.snap = null; T.dip.v -= 200; }
      },
      pose(T, t, S) { const ff = t > 1.9 && t < 2.56; S.high = t > .06 && t < 1.9; S.big = t < 1.9 ? 1 : 0; S.blink = 0; S.shy = t > 2.56 && t < 2.9; if (ff) { S.big = Math.sin(t * 60) > 0 ? 1 : 0; S.blink = Math.sin(t * 43) > .4 ? 1 : 0; } const n = T.sc.again || ["r"], g = clamp((t - 1.92) / .62, 0, .999) * n.length, p = ff ? T.onKey(n[Math.floor(g)]) : null; return { high: S.high, top: [172, -128], R: ff ? [p[0], p[1] - 40 * Math.sin(Math.PI * (g % 1))] : null }; },
      draw(T, x, h, S, t) {
        if (t < .74 || t >= 1.9 || !T.snap) return false; const c = T.c, k = c.width / W, g = clamp((t - .74) / .1, 0, 1); // the last picture, and the thing nobody wants to see on a stream
        x.setTransform(1, 0, 0, 1, 0, 0); x.drawImage(T.snap, 0, 0); x.globalCompositeOperation = "source-atop"; x.fillStyle = `rgba(40,70,140,${.42 * g})`; x.fillRect(0, 0, c.width, c.height); x.globalCompositeOperation = "source-over"; x.setTransform(k, 0, 0, k, 0, 0);
        x.save(); x.translate(538, 62); x.scale(.74 * g, .74 * g); const n = Math.floor(t * 12); for (let i = 0; i < 8; i++) { const a = i * TAU / 8, d = (n - i + 80) % 8, e = new Path2D(); e.arc(58 * Math.cos(a), 58 * Math.sin(a), 13 - d * .9, 0, TAU); ink(x, e, d < 1 ? "#fff" : ["#dbe9ff", "#b9d0f5", "#93b0e0", "#7592c6"][Math.min(3, d >> 1)], 5); } x.restore(); return true;
      },
      over(T, x, h, S, t) {
        if (t > .3 && t < .74) for (const d of [0, .1]) { const g = clamp((t - .3 - d) / .4, 0, 1); if (g <= 0 || g >= 1) continue; const c = on(DU / 2, 84), e = new Path2D(); x.save(); x.globalAlpha = 1 - g * g; x.translate(...c); x.rotate(.17); e.ellipse(0, 0, 40 + 230 * g, 14 + 74 * g, 0, 0, TAU); line(x, e, 13); line(x, e, 6, "#5fb8ff"); x.restore(); }
        if (t > 1.92 && t < 2.56) { x.save(); x.translate(70 + 4 * Math.sin(t * 40), 70); ink(x, P("M-34 -26L2 0L-34 26ZM6 -26L42 0L6 26Z"), "#fff", 6); x.restore(); }
      },
    },
    // Wandering Keg: he is in there somewhere
    wanderingkeg: {
      len: 2.9, must: 1.95, R: 74,
      u(t) { const e = (a) => a * a * (3 - 2 * a), s = [[.34, 1.0, 430, 96], [1.0, 1.6, 96, 446], [1.6, 2.02, 446, BASE]]; for (const [a, b, p, q] of s) if (t < b) return mix(p, q, e(clamp((t - a) / (b - a), 0, 1))); return BASE; },
      act(T, t, at) {
        if (at(.14)) { for (let i = 0; i < 7; i++) T.bit("puff", [306 + 90 * Math.cos(i), 130 + 60 * Math.sin(i)], [120 * Math.cos(i), 90 * Math.sin(i)], .32, "#fff", 1.4); } if (at(.34)) { T.jolt.v = 420; for (const m of [-1, 1]) T.bit("puff", on(430 + m * 50, 110), [m * 170, -40], .32, "#fff", 1.2); }
        for (const v of [1.0, 1.6]) if (at(v)) { T.jolt.v = 160; T.bit("puff", on(this.u(v) + (v < 1.3 ? -70 : 70), 60), [v < 1.3 ? -120 : 120, -60], .3, "#fff", 1.1); }
        if (at(2.04)) { T.dizzy = .84; T.dip.v -= 420; T.ear.v += 12; T.tail.v += 10; for (let i = 0; i < 8; i++) T.bit("puff", [306 + 80 * Math.cos(i), 190 + 60 * Math.sin(i)], [150 * Math.cos(i), 100 * Math.sin(i)], .34, "#fff", 1.5); }
      },
      key(n, t) { if (t < .34 || t > 2.1) return null; let k = 0; for (let d = 0; d < 5; d++) { const [u, , w] = SETS.full[n], g = d * .06, s = clamp(1 - Math.abs(this.u(t - g) - u - w / 2) / 40, 0, 1); k = Math.max(k, s * Math.sin(Math.PI * clamp(g / .24, 0, 1))); } const [u, , w] = SETS.full[n]; return Math.abs(u + w / 2 - this.u(t)) < 34 ? { dx: 0, up: -9 } : k > .02 ? { dx: 0, up: 30 * k, spin: .16 * k } : null; }, // flat under the barrel, up behind it
      pose(T, t, S) { S.high = t > .06 && t < .14; S.blink = 0; S.sad = t > 2.04; T.sc.lean = t > 2.04 ? .5 * Math.sin((t - 2.04) * 11) * Math.exp(-(t - 2.04) * 2) : 0; return { high: S.high, R: t > 2.04 ? on(400, 48) : null }; },
      draw(T, x, h, S, t) {
        if (t < .14 || t >= 2.04) return false; T.desk(x, h); T.mousePic(x, on(PAD[0] + 90, PAD[1] + 70), h); const r = this.R, u = this.u(t), f = clamp((t - .14) / .2, 0, 1), c0 = on(u, 104), c = [c0[0], c0[1] - r + 6 - 320 * (1 - f * f)], a = (u - 430) / r;
        x.fillStyle = "rgba(20,18,26,.2)"; x.beginPath(); x.ellipse(c0[0] - 6, c0[1] + 4, 66 * f, 20 * f, .17, 0, TAU); x.fill(); const o = [V[0] * -88, V[1] * -88 - 4], s = Math.atan2(o[1], o[0]), side = (q, w) => [c[0] + o[0] * q + r * (1 - .06 * q) * Math.cos(s + w), c[1] + o[1] * q + r * (1 - .06 * q) * Math.sin(s + w)]; // the barrel lies on its side, we look into it
        const pts = [side(0, -Math.PI / 2)]; for (let i = 0; i <= 24; i++) pts.push(side(1, -Math.PI / 2 + Math.PI * i / 24)); pts.push(side(0, Math.PI / 2)); ink(x, path(pts, true), "#b97b45");
        for (const w of [-1.05, -.5, .05, .6, 1.12]) line(x, path([side(0, w), side(1, w)]), 4, "#8a5a30"); for (const q of [.34, .8]) { const h2 = []; for (let i = 0; i <= 24; i++) h2.push(side(q, -Math.PI / 2 + Math.PI * i / 24)); line(x, path(h2), 18); line(x, path(h2), 9, "#e9d9b0"); }
        const d = new Path2D(); d.arc(c[0], c[1], r, 0, TAU); ink(x, d, "#e9d9b0"); const e = new Path2D(); e.arc(c[0], c[1], r - 13, 0, TAU); ink(x, e, "#4a2f1c", 4); x.save(); x.clip(e); x.translate(c[0], c[1]); x.rotate(a); for (const q of [-.5, .5]) turn(x, 0, 0, q, () => { const m = new Path2D(); m.arc(0, -54, 17, 0, TAU); ink(x, m, "#24242e", 4); }); const g = new Path2D(); g.arc(0, 4, 47, 0, TAU); ink(x, g, "#f7f4ee", 5); x.translate(21, 34); x.scale(.52, .52); h.face(x, { ...S, dizzy: false, sad: false, big: 1, joy: t < .8, shy: t >= .8, blink: 0, bored: 0 }); x.restore();
        for (let i = 0; i < 6; i++) { const q = a + i * TAU / 6, m = new Path2D(); m.arc(c[0] + (r - 6) * Math.cos(q), c[1] + (r - 6) * Math.sin(q), 3.4, 0, TAU); fill(x, m, "#7d4f2a"); }
        return true;
      },
    },
    // Adaptation: hit him once, and never again
    adaptation: {
      len: 3, must: 2.1, out: (t) => t < .4 ? 0 : t < .47 ? (t - .4) / .07 : t < .62 ? 1 : t < .78 ? 1 - (t - .62) / .16 : t < 1.42 ? 0 : t < 1.49 ? (t - 1.42) / .07 : t < 1.72 ? 1 : 0,
      act(T, t, at) {
        if (at(.4) || at(1.42)) { T.jolt.v = 120; T.bit("puff", on(300, 82), [-60, -40], .3, "#fff", 1); T.bit("puff", on(300, 82), [70, -40], .3, "#fff", 1); }
        if (at(.47)) { T.dip.v -= 520; T.lean.v += 9; T.hop.v = -340; T.ear.v += 9; T.dizzy = .5; for (let i = 0; i < 6; i++) T.bit("spark", T.at2(-10, -120), [210 * Math.cos(i), -90 + 170 * Math.sin(i)], .36, "#ffe27a", 1); }
        if (at(1.0)) { T.dip.v -= 260; for (let i = 0; i < 7; i++) T.bit("spark", T.at2(-90 + 30 * i, -180), [60 * (i - 3), -120], .4, i % 2 ? "#ff8aff" : "#fff", .9); }
        if (at(1.49)) { T.jolt.v = 160; T.bit("ting", T.at2(-10, -124), [0, 0], .36, "#fff", 1); } for (const v of [1.98, 2.2]) if (at(v)) { T.dip.v += 200; T.jolt.v = 60; } if (at(2.44)) T.dip.v -= 260; if (at(2.84)) for (let i = 0; i < 5; i++) T.bit("puff", T.at2(-70 + 34 * i, -170), [40 * (i - 2), -60], .28, "#d9b0ee", 1.1);
      },
      key(n, t) { return n === "r" && t > .4 && t < 2.8 ? { gone: true } : null; },
      pose(T, t, S) { const eat = t > 1.9 && t < 2.36; S.blink = 0; S.high = t > .06 && t < .2; S.big = t < .2 || t > .78 && t < 1.2 || eat && Math.cos((t - 1.98) * 28.6) < .2 || t > 2.42 && t < 2.56 ? 1 : 0; S.joy = t > 1.52 && t < 1.86 || t > 2.6; return { high: S.high, top: [150, -120], R: S.high ? null : t < 1.72 || t > 2.36 ? on(430, 48) : eat ? T.at2(70, -6) : T.at2(96, -10) }; },
      glove(x, z = 1) { x.save(); x.scale(z, z); ink(x, P("M-24 34H26V56H-24Z"), "#fff"); ink(x, P("M-30 34C-52 22 -56 -14 -40 -34C-20 -56 26 -54 42 -30C54 -6 48 24 28 36Z"), "#e0313d"); ink(x, P("M-34 30C-60 22 -66 -4 -52 -14C-40 -22 -28 -10 -20 2C-14 14 -20 30 -34 30Z"), "#e0313d", 5.5); line(x, P("M-14 -36C0 -42 18 -38 26 -28"), 7, "#ff9a94"); x.restore(); },
      spring(x, a, b, n, w) { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), d = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], p = []; for (let i = 0; i <= n * 12; i++) { const g = i / n / 12, c = g * n * TAU; p.push([a[0] + d[0] * (l * g + 5 * Math.cos(c)) - d[1] * w * Math.sin(c), a[1] + d[1] * (l * g + 5 * Math.cos(c)) + d[0] * w * Math.sin(c)]); } line(x, path(p), 13); line(x, path(p), 5.5, "#c9d2dc"); },
      over(T, x, h, S, t, R, at, mine) {
        if (t > 1.0 && t < 2.84) { const z = Math.min(1, (t - 1) * 10) * (1 + .3 * Math.exp(-(t - 1.05) * 10)) * clamp((2.84 - t) / .06, 0, 1); x.save(); mine(); x.translate(-18, -140); x.scale(z, z); ink(x, P("M-88 34C-92 -22 -50 -50 0 -50C56 -50 96 -20 92 34C60 18 30 24 2 40C-26 24 -58 18 -88 34Z"), "#5a5562"); line(x, P("M-60 -8C-44 -30 -20 -36 4 -36"), 7, "#a59fb0"); for (const [u, v] of [[-44, 4], [0, 8], [46, 4]]) { const c = new Path2D(); c.arc(u, v, 8, 0, TAU); ink(x, c, "#e04aff", 4); } x.restore(); }
        else if (t > .6 && t <= 1.0) { x.save(); mine(); x.translate(-14, -136); const z = Math.min(1, (t - .6) * 8); x.scale(z, z * (1 + .08 * Math.sin(t * 30))); ink(x, P("M-26 12C-28 -22 -16 -40 0 -40C18 -40 28 -22 26 12Z"), "#e98aa8", 6); line(x, P("M-10 -24Q-2 -32 6 -28"), 4.5, "#fff"); x.restore(); }
        const [u, v, w, d] = T.K.r, hole = on(u + w / 2, v + d / 2), e = this.out(t); if (t > .4 && t < 2.8) { const q = path([on(u + 5, v + 4), on(u + w - 5, v + 4), on(u + w - 5, v + d - 4), on(u + 5, v + d - 4)], true); line(x, q, 6); fill(x, q, "#2a2634"); }
        if (e > 0) { const to = at(6, t < 1 ? -96 : -88), k = t > 1.49 ? .84 + .1 * Math.sin((t - 1.49) * 60) * Math.exp(-(t - 1.49) * 9) : 1, p = [mix(hole[0], to[0], e * k), mix(hole[1], to[1], e * k)], a = Math.atan2(p[1] - hole[1], p[0] - hole[0]); this.spring(x, hole, [p[0] - 30 * Math.cos(a), p[1] - 30 * Math.sin(a)], 7, 15); x.save(); x.translate(...p); x.rotate(a + Math.PI / 2); x.scale(1, t > 1.49 ? 1 - .3 * Math.exp(-(t - 1.49) * 12) : 1); this.glove(x, .4 + .5 * e); x.restore(); }
        if (t >= 1.72 && t < 2.2) { const p = [R.p[0] - 34, R.p[1] - 22], g = new Path2D(); x.save(); x.translate(...p); x.rotate(-1); this.glove(x, t < 1.98 ? .72 : .46); x.restore(); g.ellipse(R.p[0], R.p[1] - 2, 25, 23, 0, 0, TAU); ink(x, g, h.skin, 6); }
        if (t > 2.44 && t < 2.9) { const f = (t - 2.44) / .46, m = at(-50, -20), p = [m[0] - 190 * f, m[1] - 210 * f + 330 * f * f], z = Math.min(1, f * 8) * clamp((1 - f) * 7, 0, 1); x.save(); x.translate(...p); x.rotate(-9 * f); x.scale(z, z); this.spring(x, [-26, 0], [26, 0], 4, 13); x.restore(); } // not the spring, thank you
      },
    },
    // Blink Heal: she is there. No, there. She has never got the hang of it
    blinkheal: {
      len: 2.7, must: 1.8, spots: [[.24, .72], [.8, 1.24], [1.32, 1.72], [1.8, 2.26]],
      act(T, t, at) {
        const cs = [on(BASE, -90), on(112, 70), [400, 90], [320, 260], on(BASE, -90)], pop = (c, z = 1) => { for (let i = 0; i < 9; i++) { const a = i * TAU / 9; T.bit(i % 2 ? "spark" : "puff", [c[0] + 60 * z * Math.cos(a), c[1] + 46 * z * Math.sin(a)], [260 * z * Math.cos(a), 200 * z * Math.sin(a) - 60], .34, ["#ff8ad8", "#fff", "#8ff0dc"][i % 3], z); } };
        if (at(.14)) pop(cs[0], 1.4); this.spots.forEach(([a, b], i) => { if (at(a)) { pop(cs[i + 1], i === 2 ? 1.8 : i ? 1.2 : .7); T.jolt.v = i === 2 ? 240 : 90; } if (at(b)) pop(cs[i + 1], i === 2 ? 1.8 : i ? 1.2 : .7); }); if (at(2.32)) { T.dip.v -= 260; T.ear.v += 9; }
      },
      pose(T, t, S) { S.shy = t > 2.32 && t < 2.6; S.high = t > .05 && t < .14; return { high: S.high, R: t > 2.2 ? on(400, 48) : null }; },
      draw(T, x, h, S, t) {
        if (t < .14 || t >= 2.32) return false;
        const i = this.spots.findIndex(([a, b]) => t >= a && t < b), g = i < 0 ? 0 : t - this.spots[i][0], z = 1 - Math.exp(-g * 16) * Math.cos(g * 32), s = { ...S, tuck: true, high: false, highL: false, blink: 0, bored: 0, big: i === 2 ? 1 : 0, ear: T.ear.x + .3 * Math.sin(t * 16), tail: .5 * Math.sin(t * 16) }, arms = [[[-104, -30], [-158, -86], 10], [[104, -30], [158, -90], -10]], down = [[[-104, -30], [-168, 10], 10], [[104, -30], [170, 12], -10]];
        if (i === 3) { s.behind = true; T.free(x, h, s, [on(BASE, 0)[0], on(BASE, 0)[1] + 6], 0, z, z, down); if (t > 1.98 && t < 2.24) { x.save(); x.font = "700 92px Rajdhani, Arial"; x.textAlign = "center"; x.lineJoin = "round"; x.lineWidth = 13; x.strokeStyle = INK; const w = Math.min(1, (t - 1.98) * 14); x.translate(508, 66); x.rotate(.14); x.scale(w, w); x.strokeText("?", 0, 0); x.fillStyle = "#fff"; x.fillText("?", 0, 0); x.restore(); } }
        T.desk(x, h); T.mousePic(x, i === 0 ? on(196, 40) : on(PAD[0] + 90, PAD[1] + 70), h);
        if (i === 0) T.free(x, h, s, on(112, 132), .03 * Math.sin(t * 20), .44 * z, .44 * z, arms);
        else if (i === 1) T.free(x, h, s, [392, 6], Math.PI + .1 * Math.sin(t * 7), .66 * z, .66 * z, arms);
        else if (i === 2) T.free(x, h, s, [300, 424], .04 * Math.sin(t * 12), 1.14 * Math.min(z, 1.05), 1.2 * Math.min(z, 1.05), [[[-104, -30], [-150, 26], 10], [[104, -30], [150, 26], -10]]);
        return true;
      },
    },
    // Colossus Smash: step right up, test your strength
    colossussmash: {
      len: 2.7, must: 1.75,
      act(T, t, at) {
        if (at(.4)) { T.dip.v += 820; T.jolt.v = 460; T.hop.v = -700; T.ear.v += 11; T.tail.v -= 9; for (const m of [-1, 1]) for (const z of [1, .7]) T.bit("puff", on(310 + m * 60, 110), [m * 220 * z, -60 * z], .34, "#fff", 1.3 * z); }
        if (at(.86)) { T.bit("ting", [66, 44], [0, 0], .4, "#fff", 1); T.jolt.v = 60; } if (at(1.62)) { T.dip.v += 620; T.jolt.v = 260; T.dizzy = 1.1; T.ear.v += 12; for (const m of [-1, 1]) T.bit("puff", [250 + m * 40, 120], [m * 130, -50], .3, "#fff", 1); }
        if (at(2.5)) for (let i = 0; i < 5; i++) T.bit("puff", [90 + i * 40, 230 - i * 22], [30, -60], .3, "#fff", 1);
      },
      pose(T, t, S) { S.drawn = t > .06 && t < 1.3; S.big = t < .5 ? 1 : 0; S.blink = 0; S.high = t > .06 && t < .3 || t >= 1.18 && t < 1.42; S.joy = t > .86 && t < 1.3; S.shy = t > 1.34 && t < 1.62; return { high: S.high, top: [150, -146], R: t >= .3 && t < 1.18 ? on(470, 44) : null }; },
      over(T, x, h, S, t, R) {
        const base = [66, 236], tip = clamp((t - 1.3) / .32, 0, 1), a = 1.12 * tip * tip - (t > 1.62 ? .1 * Math.exp(-(t - 1.62) * 9) * Math.abs(Math.sin((t - 1.62) * 22)) : 0), up = clamp((t - .06) / .16, 0, 1), rise = t < .42 ? 0 : t < .86 ? 1 - (1 - (t - .42) / .44) ** 2.4 : Math.max(0, 1 - ((t - .86) / .4) ** 2);
        if (t > .06 && t < 2.52) { // the machine, with its bell on top
          x.save(); x.translate(...base); x.rotate(a); x.scale(1.3, up); const p = new Path2D(); p.roundRect(-17, -176, 34, 182, 8); ink(x, p, "#c4232f"); fill(x, P("M-6 -168H6V-6H-6Z"), "#3a2230"); for (let i = 0; i < 5; i++) line(x, P(`M8 ${-28 - i * 32}H14`), 4, "#ffd76a");
          const m = new Path2D(); m.roundRect(-11, -24 - 138 * rise, 22, 16, 5); ink(x, m, "#ffd24a", 4.5); x.save(); x.translate(0, -180); x.rotate(t > .86 && t < 1.3 ? .3 * Math.exp(-(t - .86) * 5) * Math.sin((t - .86) * 50) : 0); ink(x, P("M-25 0C-24 -26 -12 -32 0 -32C12 -32 24 -26 25 0Z"), "#f2c230", 5.5); line(x, P("M0 -32V-38"), 9); x.restore(); const f = new Path2D(); f.roundRect(-32, 0, 64, 16, 5); if (tip < .05) ink(x, f, "#8b5c3a", 5.5); x.restore();
        }
        if (t > .06 && t < 1.3) { // a sword for somebody twice his size
          const k = t < 1.18 ? clamp((t - .3) / .1, 0, 1) : 0, out = 1, hand = [R.p[0], R.p[1] - (k ? 6 : 16)], r = t < .3 ? -1.75 : mix(-1.75, -2.02 - .0, k); x.save(); x.translate(...hand); x.rotate(t < 1.18 ? -1.35 : -.2 + (t - 1.18) * 5);
          ink(x, P("M-21 -30L-25 -196L0 -238L25 -196L21 -30Z"), "#dfe6ee"); line(x, P("M0 -44V-196"), 8, "#8fb0ff"); line(x, P("M-13 -60L-15 -184"), 5, "#fff"); ink(x, P("M-46 -34C-30 -46 30 -46 46 -34L40 -14H-40Z"), "#e0ad45"); const g = new Path2D(); g.roundRect(-9, -14, 18, 44, 6); ink(x, g, "#5a3423"); const c = new Path2D(); c.arc(0, -28, 9, 0, TAU); ink(x, c, "#6fb7ff", 4); x.restore(); const m = new Path2D(); m.ellipse(R.p[0], R.p[1] - 4, 27, 25, 0, 0, TAU); ink(x, m, h.mitt, 6);
        }
        if (t > .86 && t < 1.34) bubble(x, 100, 66, Math.min(1.25, (t - .86) * 14) * clamp((1.34 - t) / .08, 0, 1), "DING!");
      },
    },
    // Tranquility: he is so calm that things begin to grow on him
    tranquility: {
      len: 3.2, must: 1.9,
      act(T, t, at) {
        T.sc.lean = t > .3 && t < 1.7 ? .22 * Math.sin((t - .3) * 3.4) : 0; if (at(.3)) for (let i = 0; i < 10; i++) { const a = i * TAU / 10; T.bit("spark", [306 + 200 * Math.cos(a), 330 + 56 * Math.sin(a)], [60 * Math.cos(a), -220], .6, i % 2 ? "#8dffc8" : "#fff", .8); }
        if (at(1.36)) { T.dip.v += 90; } if (at(1.98)) { T.bit("note", T.at2(-96, -150), [-60, -90], .8, "#ffd24a", .8); } if (at(2.24)) T.bit("note", T.at2(-96, -150), [-40, -100], .7, "#ffd24a", .8);
        if (at(2.24)) T.dip.v -= 260; if (at(2.56)) { T.dip.v += 720; T.jolt.v = 260; T.hop.v = -420; T.ear.v += 14; for (let i = 0; i < 9; i++) T.bit(i % 3 ? "puff" : "spark", T.at2(-30, -20), [180 + 60 * i, -60 + 34 * Math.sin(i * 2)], .36, i % 3 ? "#fff" : "#c9ffdf", 1); }
      },
      pose(T, t, S) { const c = t > .24 && t < 1.7; S.blink = c ? 1 : 0; S.big = 0; S.high = t > .06 && t < .24; S.shy = t >= 1.7 && t < 2.56; S.cross = true; S.big = t > 2.2 && t < 2.72 ? 1 : 0; if (t > 2.34 && t < 2.72) { S.shy = false; S.blink = 1; } T.idle = 0; return { high: S.high, R: c || t < 2.56 && t > .24 ? T.at2(60, 24) : null, L: t > .24 && t < 2.56 ? T.at2(-118, 26) : null }; },
      over(T, x, h, S, t, R, at) {
        const o = clamp((t - .24) / .2, 0, 1) * clamp((2.5 - t) / .3, 0, 1);
        if (o > 0) for (const i of [0, 1, 5, 6, 7, 8]) { const q = (t * .42 + i * .37) % 1, lx = 24 + 70 * i + 26 * Math.sin(q * 9 + i); x.save(); x.globalAlpha = o * rim(lx) * Math.min(1, q * 8, (1 - q) * 5); x.translate(24 + 70 * i + 26 * Math.sin(q * 9 + i), -10 + 360 * q); x.rotate(1.2 * Math.sin(q * 8 + i * 2)); ink(x, P("M-13 0C-8 -11 6 -12 14 -1C6 10 -8 10 -13 0Z"), i % 3 ? "#6fe07a" : "#c9f07a", 4); x.restore(); }
        Object.keys(T.K).forEach((n, i) => { // a garden on the keyboard
          const g = clamp((t - .5 - ((i * 7) % 10) * .07) / .22, 0, 1) * clamp((3.12 - t) / .2, 0, 1), k = g < 1 ? g : 1; if (k <= 0) return; const fl = Math.max(0, t - 2.57 - (i % 4) * .02); const [u, v, w, d] = T.K[n], c = on(u + w * (n === "space" ? .3 : .5), v + d * .5), z = 1 + .25 * Math.exp(-(t - .72 - ((i * 7) % 10) * .07) * 8) * (g >= 1 ? 1 : 0), sw = 5 * Math.sin(t * 3 + i);
          x.save(); x.translate(c[0] + 900 * fl * (1 + .3 * (i % 3)), c[1] - 260 * fl * (1 + .4 * (i % 4)) + 500 * fl * fl); x.scale(k * z * (fl ? rim(c[0] + 900 * fl) : 1), k * z); x.rotate(fl * 14); const st = P(`M0 0C-2 -12 ${sw} -20 ${sw} -32`); line(x, st, 11); line(x, st, 5, "#49b25c"); ink(x, P("M1 -8C10 -18 20 -16 24 -10C16 -4 8 -4 1 -8Z"), "#6fe07a", 3.5); x.translate(sw, -36); x.rotate(sw * .04); for (let j = 0; j < 5; j++) { x.save(); x.rotate(j * TAU / 5); const e = new Path2D(); e.ellipse(0, -10, 7, 9, 0, 0, TAU); ink(x, e, ["#ff8ad8", "#ffd24a", "#fff", "#8fb8ff"][i % 4], 4); x.restore(); } const e = new Path2D(); e.arc(0, 0, 6, 0, TAU); ink(x, e, i % 4 === 1 ? "#ff8a4a" : "#ffb52e", 3); x.restore();
        });
        if (t > 2.56 && t < 3) bubble(x, 24, 62, Math.min(1, (t - 2.56) * 16) * clamp((3 - t) / .08, 0, 1), "ACHOO!");
        if (t > .92 && t < 2.84) { // a bird thinks he is a tree
          const to = at(-34, -172), k = clamp((t - .92) / .44, 0, 1), f = clamp((t - 2.56) / .26, 0, 1), fly = k < 1 || f > 0, p = f > 0 ? [to[0] - 270 * f, to[1] - 130 * f] : [mix(-40, to[0], k), mix(40, to[1], k) - 40 * Math.sin(Math.PI * k)], hop = !fly && t > 1.9 && t < 2.4 ? 5 * Math.abs(Math.sin((t - 1.9) * 12)) : 0;
          x.save(); x.translate(p[0], p[1] - hop); if (f > 0) x.scale(1, 1); else x.scale(-1, 1); if (f > 0) x.scale(1 - f * .3, 1 - f * .3); if (!fly) line(x, P("M-6 14V24M6 14V24"), 4.5, "#e8963a"); ink(x, P("M20 2L42 -6L38 10L22 14Z"), "#e8733a", 5); const b = new Path2D(); b.ellipse(0, -4, 25, 22, 0, 0, TAU); ink(x, b, "#ff8a4a", 5.5); const c = new Path2D(); c.ellipse(-8, 3, 13, 11, 0, 0, TAU); fill(x, c, "#ffe0b0"); ink(x, P("M-22 -10L-38 -5L-22 1Z"), "#ffd24a", 4); x.beginPath(); x.arc(-11, -11, 4, 0, TAU); x.fillStyle = INK; x.fill(); x.save(); x.translate(8, -6); x.rotate(fly ? 1.1 * Math.sin(t * 46) : .2); ink(x, P("M-6 -4C6 -14 22 -8 28 4C16 12 0 10 -6 -4Z"), "#c4532a", 4.5); x.restore(); x.restore();
        }
      },
    },
    // Hyperion: the biggest ship of the fleet. From very far away
    hyperion: {
      len: 3, must: 1.9,
      act(T, t, at) {
        if (t > .36 && t < 1.14) T.jolt.x = 3 * Math.sin(t * 90) * clamp((t - .36) / .5, 0, 1); if (at(1.2)) T.dip.v -= 120;
        for (const v of [1.74, 1.9, 2.06]) if (at(v)) { T.bit("spark", on(301, 86), [90 * Math.sin(v * 9), -200], .4, "#ff8a5a", .8); } if (at(2.2)) T.bit("puff", on(301, 80), [10, -60], .5, "#8a8f98", 1);
      },
      pose(T, t, S) { S.high = t > .06 && t < 1.16; S.big = t < 1.1 ? 1 : 0; S.up = true; S.shy = t > 1.3 && t < 2.5; S.blink = 0; return { high: S.high, top: [152, -150 + 3 * Math.sin(t * 30)], R: t >= 1.16 ? on(440, 44) : null }; },
      ship(x, p, z, r) {
        x.save(); x.globalAlpha = clamp((W + 20 - p[0]) / 90, 0, 1) * clamp((p[0] + 10) / 70, 0, 1); x.translate(...p); x.rotate(r); x.scale(z, z); line(x, P("M84 -20V16L66 12L40 20L-34 11L-42 22L-72 18L-80 0L-72 -20L-40 -24L-34 -13L4 -21L16 -38H40L46 -24L66 -14Z"), 22, "#dfe9f5"); ink(x, P("M62 -10L84 -20V16L62 10Z"), "#59c7ff", 5); ink(x, P("M-34 -13L44 -24L66 -14V12L40 20L-34 11Z"), "#8b95a3"); ink(x, P("M4 -21L16 -38H40L46 -24Z"), "#6b7583", 5); ink(x, P("M-72 -20L-40 -24L-30 -12V12L-42 22L-72 18L-80 0Z"), "#a9b4c2"); fill(x, P("M-68 -8L-48 -10V-2L-68 0Z"), "#59c7ff"); line(x, P("M-18 0H52"), 5, "#5c6675"); fill(x, P("M10 -9H18V-3H10ZM24 -9H32V-3H24Z"), "#ffd24a"); x.restore();
      },
      over(T, x, h, S, t) {
        const g = clamp((t - .3) / .6, 0, 1), s = clamp((t - 1.14) / .2, 0, 1); // a shadow like a thundercloud, and what throws it
        if (g > 0 && s < 1) { const q = [on(0, 0), on(DU, 0), on(DU, DV), on(0, DV)]; x.save(); x.clip(path(q, true)); x.globalAlpha = .5 * g * (1 - s); x.translate(...on(mix(DU + 260, DU / 2, g), 84)); x.rotate(.17); fill(x, P("M-330 -60L-210 -84L-150 -44L190 -78L300 -30V40L180 72L-150 40L-210 80L-330 60L-360 0Z"), "#0c0a14"); x.restore(); }
        if (t > 1.16 && t < 2.9) { const a = clamp((t - 1.16) / .42, 0, 1), b = clamp((t - 2.3) / .55, 0, 1), px = mix(720, 486, 1 - (1 - a) ** 2) - 620 * b * b, py = 62 + 5 * Math.sin(t * 6) - 30 * b; this.ship(x, [px, py], 1.06, -.05 + .04 * Math.sin(t * 5));
          for (const v of [1.74, 1.9, 2.06]) { const f = (t - v) / .11; if (f < 0 || f > 1) continue; const to = on(301, 84), l = path([[px - 52, py + 22], to]); x.save(); x.shadowColor = "#ff5a3a"; x.shadowBlur = 14; line(x, l, 9 * (1 - f) + 3, "#ff5a3a"); line(x, l, 3, "#ffe0c0"); x.restore(); } }
        if (t > 1.76 && t < 2.3) bubble(x, 40, 160, Math.min(.9, (t - 1.76) * 14) * clamp((2.3 - t) / .08, 0, 1), "pip");
      },
    },
    // Mosh Pit: everybody jumps, and nobody asks the keys
    moshpit: {
      len: 2.9, must: 1.85,
      beat: (t) => t < .3 || t > 1.9 ? 0 : Math.abs(Math.sin((t - .3) * 11.8)) * clamp((t - .3) * 5, 0, 1) * clamp((1.92 - t) * 10, 0, 1),
      act(T, t, at) {
        const on2 = t > .3 && t < 1.9; T.sc.crouch = on2 ? 26 * (1 - this.beat(t)) - 8 : 0; T.sc.lean = on2 ? .5 * Math.sin((t - .3) * 5.9) : 0; if (on2) { T.tail.x = 1.3 * Math.sin((t - .3) * 11.8); T.ear.x = .3 * Math.sin((t - .3) * 11.8); }
        for (let i = 0; i < 6; i++) if (at(.3 + i * .266)) { T.jolt.v = 130; T.bit("note", [i % 2 ? 70 + 20 * i : 540 - 14 * i, 180], [(i % 2 ? -1 : 1) * 50, -230], .8, ["#ff6fb0", "#ffd24a", "#8a4be0"][i % 3]); T.bit("puff", on(i % 2 ? 30 : 500, 150), [(i % 2 ? -1 : 1) * 90, -50], .3, "#fff", .8); }
        if (at(1.92)) { T.bits = T.bits.filter((b) => b.kind !== "note"); T.dip.v += 160; T.jolt.v = 90; T.hop.v = -200; } if (at(2.02)) { T.dip.v -= 420; T.lean.v += 4; T.ear.v += 12; } if (at(2.66)) for (let i = 0; i < 6; i++) T.bit("puff", T.at2(-110 + 40 * i, 34), [40 * Math.cos(i), -60], .28, "#fff", 1);
      },
      key(n, t) { const i = Object.keys(SETS.full).indexOf(n), k = t < .3 || t > 1.9 ? 0 : Math.abs(Math.sin((t - .3) * 11.8 + (i % 2) * 1.57)) * clamp((1.92 - t) * 10, 0, 1) * clamp((t - .3) * 5, 0, 1); return k ? { dx: 0, up: 34 * k, spin: .2 * k * Math.sin(i * 2.4 + t * 9) } : null; },
      pose(T, t, S) { const p = t > .2 && t < 2.66; S.big = t > .3 && t < 1.9 && Math.sin(t * 6) > -.3 ? 1 : 0; S.blink = 0; S.joy = t > .3 && t < 1.9; S.shy = t > 1.92 && t < 2.66; S.cross = true; S.high = t > .06 && t <= .2; const str = t < 1.9 ? 9 * Math.sin(t * 40) : 0; return { high: S.high, R: p ? T.at2(88, 10 + str) : null, L: p ? T.at2(-138, -20) : null, mouse: (m) => [m[0], m[1] - 26 * this.beat(t + .13)] }; },
      over(T, x, h, S, t, R, at) {
        if (t <= .2 || t >= 2.68) return; const z = Math.min(1, (t - .2) * 12) * clamp((2.68 - t) / .06, 0, 1), c = at(42, 14), snap = t > 1.92 ? t - 1.92 : -1; x.save(); x.translate(...c); x.rotate(.12 + .05 * Math.sin(t * 12)); x.scale(z, z);
        const n = P("M-20 -4L-206 -44"); line(x, n, 27); line(x, n, 15, "#6b4630"); for (let i = 0; i < 6; i++) line(x, P(`M${-50 - i * 24} ${-16 - i * 5.2}L${-47 - i * 24} ${-3 - i * 5.2}`), 3, "#e9d9b0"); ink(x, P("M-200 -56L-240 -72L-246 -44L-204 -28Z"), "#c4232f", 5.5);
        ink(x, P("M-42 -30L-22 -20L10 -30L44 -58L58 -34L86 -36L70 -4L98 22L62 26L52 56L20 34L-14 26L-52 40L-40 8Z"), "#e0313d"); line(x, P("M-20 -8L16 -16L52 -40M-20 14L16 22L44 42"), 5, "#ff8a80"); const b = new Path2D(); b.roundRect(12, -14, 14, 30, 4); ink(x, b, "#3a3440", 4); const b2 = new Path2D(); b2.roundRect(38, -10, 14, 30, 4); ink(x, b2, "#3a3440", 4);
        for (const [i, y] of [-3, 2, 7].entries()) { if (snap >= 0 && i === 1) continue; const w = snap < 0 ? 3 * Math.sin(t * 160 + i * 2) : 0; line(x, P(`M50 ${y + 4}Q-70 ${y - 19 + w} -200 ${y - 46}`), 2.4, "#f6f6f6"); } x.restore();
        for (const [p, r] of [[R.p, .2], [at(-138, -20), -.3]]) { const e = new Path2D(); e.ellipse(p[0], p[1], 27, 25, r, 0, TAU); ink(x, e, h.skin, 6); line(x, path([[p[0] - 8, p[1] - 20], [p[0] - 9, p[1] - 8]]), 4.5); line(x, path([[p[0] + 7, p[1] - 21], [p[0] + 7, p[1] - 9]]), 4.5); }
        if (snap >= 0) { // the string goes for his nose ring
          const a = at(70, 2), b = at(-42, -34), f = clamp(snap / .1, 0, 1), w = 16 * Math.exp(-snap * 4) * Math.sin(snap * 60) + 13, pts = []; for (let i = 0; i <= 60; i++) { const g = i / 60 * f, s = Math.sin(g * Math.PI); pts.push([mix(a[0], b[0], g) + w * s * Math.cos(g * 44), mix(a[1], b[1], g) - 46 * s + w * 1.2 * s * Math.sin(g * 44)]); }
          line(x, path(pts), 12); line(x, path(pts), 5, "#fff"); if (snap > .1 && snap < .5) { x.save(); x.translate(...b); const z = 1.5 * Math.sin((snap - .1) / .4 * Math.PI); x.scale(z, z); ink(x, star(22, 8, .55), "#ffe27a", 4); x.restore(); }
        }
        if (snap >= 0 && t < 2.6) bubble(x, 40, 66, Math.min(1.2, snap * 14) * clamp((2.6 - t) / .08, 0, 1), "twang");
      },
    },
    // Gorge: he eats the keyboard. It doesn't agree with him
    gorge: {
      len: 2.6, must: 1.95,
      act(T, t, at) {
        T.sc.crouch = t > .1 && t < .4 ? -18 * clamp((t - .1) / .14, 0, 1) : t >= .4 && t < .9 ? 6 : t >= .9 && t < 1.5 ? 10 + 12 * Math.abs(Math.sin((t - .9) * 13)) : t >= 1.5 && t < 1.72 ? 24 : 0;
        for (const v of [.98, 1.22, 1.46]) if (at(v)) { T.jolt.v = 60; for (const m of [-1, 1]) T.bit("shard", [T.at2(-44, -20)[0] + m * 56, T.at2(-44, -20)[1]], [m * 110, -170], .5, "#fff", .5); }
        if (at(1.74)) { T.dip.v -= 760; T.jolt.v = 300; T.ear.v += 9; T.tail.v -= 8; for (let i = 0; i < 6; i++) T.bit("puff", T.at2(-60 - 14 * i, -30 + 9 * Math.sin(i * 2)), [-120 - 40 * i, -40 + 60 * Math.sin(i * 1.7)], .5, i % 2 ? "#c9f07a" : "#e8f7bd", 1.1); }
        if (at(2.12)) { T.jolt.v = 170; T.dip.v += 260; }
      },
      way(T, n, t) { // where a key is on its way in, and out again: [place, turned, size]
        const all = Object.keys(T.K), i = all.length - 1 - all.indexOf(n), [u, v, w, d] = T.K[n], p = on(u + w / 2, v + d / 2), m = T.at2(-42, -20), k = t < 1.76 ? clamp((t - .3 - i * .045) / .26, 0, 1) : 1 - clamp((t - 1.76 - i * .012) / .34, 0, 1);
        return k <= 0 ? null : [[mix(p[0], m[0], k), mix(p[1], m[1], k) - 74 * Math.sin(Math.PI * k)], (t < 1.76 ? 5 : -7) * k, k >= 1 ? 0 : 1 - .72 * k ** 3];
      },
      key(n, t) { return this.way(T0, n, t) ? { gone: true } : null; },
      pose(T, t, S) {
        T0 = T; S.big = 0; S.high = false; S.maw = t > .16 && t < .98 && !(t > .5 && Math.sin((t - .5) * 34) > .72) || t > 1.74 && t < 2.08; S.blink = t >= .98 && t < 1.5 ? 1 : 0; S.shy = t >= 1.5 && t < 1.74; S.shut = t >= .98 && t < 1.74; S.bored = t > 2.12 ? .5 : 0;
        const up = t > .1 && t < .99 || t > 1.74 && t < 2.2; S.high = up; return { high: up, top: [186, -96 + 5 * Math.sin(t * 40)], R: !up && t < 1.74 ? T.at2(52, 6 + 5 * Math.sin(t * 26)) : null };
      },
      over(T, x, h, S, t) {
        for (const n in T.K) { const f = this.way(T, n, t); if (!f || !f[2]) continue; const w = n === "space" ? 84 : 25, b = new Path2D(); b.roundRect(-w, -23, w * 2, 46, 9); x.save(); x.translate(...f[0]); x.rotate(f[1] + .17); x.scale(f[2], f[2]); x.save(); x.translate(0, 7); ink(x, b, INK, 5); x.restore(); ink(x, b, "1234".includes(n) ? "#dcdfe8" : "#fff", 5.5); if (n !== "space") { x.rotate(Math.PI); x.font = "700 40px Rajdhani, Arial"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillStyle = INK; x.fillText(n.toUpperCase(), 0, 3); } x.restore(); }
        if (t > 1.74 && t < 2.4) bubble(x, 44, 66, Math.min(1.25, (t - 1.74) * 14) * clamp((2.4 - t) / .08, 0, 1), "BURP"); },
    },
    // Nano Boost: "you're powered up, get in there." She means the R key
    nanoboost: {
      len: 2.6, must: 1.7,
      act(T, t, at) {
        if (at(.46)) { T.jolt.v = 120; for (const m of [-1, 1]) T.bit("puff", on(318 + m * 60, 110), [m * 160, -60], .3, "#bfe6ff", 1); }
        for (const v of [1.02, 1.42]) if (at(v)) { T.jolt.v = 420; T.hop.v = -640; T.dip.v -= 200; T.ear.v += 8; for (const m of [-1, 1]) for (const z of [1, .7]) T.bit("puff", on(301 + m * 40, 118), [m * 190 * z, -50 * z], .3, "#fff", z * 1.2); }
        if (at(1.8)) for (let i = 0; i < 5; i++) T.bit("puff", on(301 + 20 * Math.sin(i * 2), 90), [150 * Math.cos(i * 1.3), -90], .32, "#bfe6ff", .9);
      },
      key(n, t) { return n === "r" && t > .46 && t < 1.86 ? { gone: true } : null; },
      pose(T, t, S) { S.high = t > .08 && t < .34; S.big = t > .1 && t < .4 || t > .96 && t < 1.6 ? 1 : 0; S.joy = t > .56 && t < 1.8; S.shy = t > 1.86 && t < 2.2; const cheer = t > .6 && t < 1.78; S.highL = cheer; if (cheer) S.high = true; return { high: S.high, highL: cheer, top: cheer ? [186, -96 - 10 * Math.sin(t * 22)] : [170, -110], topL: [-196, -92 + 10 * Math.sin(t * 22)], R: t >= .34 && t < .6 ? on(400, 40) : null }; },
      over(T, x, h, S, t, R) {
        const dart = (p, a) => { x.save(); x.translate(...p); x.rotate(a); line(x, P("M0 6V34"), 9); line(x, P("M0 6V34"), 4, "#dfe7ee"); const b = new Path2D(); b.roundRect(-10, -30, 20, 38, 5); ink(x, b, "#8fd6ff", 5); fill(x, P("M-7 -12H7V5H-7Z"), "#2f8df0"); ink(x, P("M-14 -40H14V-30H-14Z"), "#eef2f7", 4.5); x.restore(); };
        const c = on(318, this.y(T)), hand = [R.p[0] + 4, R.p[1] - 26];
        if (t > .08 && t < .34) dart(hand, .5 * Math.sin((t - .08) * 12)); else if (t >= .34 && t < .46) { const k = (t - .34) / .12; dart([mix(hand[0], c[0], k), mix(hand[1] - 20, c[1] - 30, k * k)], .5 * (1 - k)); }
        if (t < .46 || t >= 1.86) return;
        const g = t - .46, z = t < 1.78 ? 1 + .8 * (1 - Math.exp(-g * 11) * Math.cos(g * 26)) : 1 + .8 * (1.86 - t) / .08, hop = (v) => { const f = (t - v + .36) / .36; return f > 0 && f < 1 ? 48 * Math.sin(Math.PI * f) : 0; }, y = hop(1.02) + hop(1.42), sq = Math.max(...[1.02, 1.42].map((v) => t > v ? Math.exp(-(t - v) * 14) * Math.cos((t - v) * 30) * .2 : 0)), fl = Math.sin(t * 15) * .25;
        x.save(); x.translate(c[0], c[1] + 8 - y); x.scale(z * (1 + sq), z * (1 - sq)); { const g = new Path2D(); g.roundRect(-50, -58, 100, 54, 20); x.save(); x.shadowColor = "#4db8ff"; x.shadowBlur = 34; fill(x, g, "#4db8ff"); x.restore(); }
        for (const m of [-1, 1]) { x.save(); x.scale(m, 1); x.translate(26, -30); const a = P(`M0 0L26 ${4 - 6 * fl}L${24 + 5 * fl} ${-24 - 4 * fl}`); line(x, a, 17); line(x, a, 11, "#59b4ff"); const b = new Path2D(); b.ellipse(13, -4, 10 + 3 * fl, 8 + 4 * fl, .1, 0, TAU); ink(x, b, "#59b4ff", 2.6); const f = new Path2D(); f.arc(24 + 5 * fl, -28 - 4 * fl, 8, 0, TAU); ink(x, f, "#59b4ff", 2.8); x.restore(); }
        const b = new Path2D(); b.roundRect(-29, -62, 58, 60, 10); ink(x, b, "#8fd6ff", 4);  fill(x, P("M-24 -8H24V-3H-24Z"), "#3f8fe8");
        for (const m of [-1, 1]) { const e = new Path2D(); e.ellipse(m * 11, -44, 6, 7, 0, 0, TAU); fill(x, e, "#fff"); x.lineWidth = 2.4; x.strokeStyle = INK; x.stroke(e); const p = new Path2D(); p.arc(m * 11 - 1, -42.5, 2.6, 0, TAU); fill(x, p, INK); line(x, P(`M${m * 4} -50L${m * 19} -56`), 4); }
        x.font = "700 30px Rajdhani, Arial"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillStyle = INK; x.fillText("R", 0, -19); x.restore();
      },
      y: (T) => T.K.r[1] + T.K.r[3] * 1.4,
    },
    // Expulsion Zone: everything has to go. So does she, nearly
    expulsionzone: {
      len: 2.8, must: 1.75, c: [265, 92],
      out(t) { return t < .5 ? 0 : t < 1.5 ? 1 - Math.exp(-(t - .5) * 13) * Math.cos((t - .5) * 16) * .9 : Math.exp(-(t - 1.5) * 9) * Math.cos((t - 1.5) * 16); },
      act(T, t, at) {
        T.sc.lean = t > .5 && t < 1.5 ? .5 + .06 * Math.sin(t * 60) : 0; T.sc.crouch = t > .5 && t < 1.5 ? 10 : 0; if (t > .5 && t < 1.5) T.tail.x = 1.3 + .25 * Math.sin(t * 38);
        if (at(.5)) { T.jolt.v = 380; for (let i = 0; i < 9; i++) T.bit("puff", on(this.c[0] + 70 * Math.cos(i * .7), this.c[1] + 40 * Math.sin(i * .7)), [260 * Math.cos(i * .7), 130 * Math.sin(i * .7)], .34, i % 2 ? "#ffc4ea" : "#fff", 1.1); }
        if (at(1.5)) { T.jolt.v = 120; T.dip.v += 200; T.tail.v -= 6; } if (at(2.22)) { T.dip.v -= 260; for (const m of [-1, 0, 1]) T.bit("puff", T.at2(-40 + m * 16, -84), [m * 70, -170], .26, "#fff", .7); } // she blows it off
      },
      key(n, t) {
        if (n === "r" && t > .62 && t < 2.5) return { gone: true }; const o = this.out(t); if (!o) return null; const [u, v, w, d] = T0.K[n], c = on(...this.c), p = on(u + w / 2, v + d / 2), dx = p[0] - c[0] + 20, dy = p[1] - c[1], l = Math.hypot(dx, dy) || 1, big = n === "space", far = big ? 34 : 62;
        const lim = W - (big ? 126 : 42) - p[0]; return { dx: Math.min(lim, dx / l * far * o * (big ? 1 : .55 + 34 / l)), up: -dy / l * far * .8 * o + (t < 1.5 ? 7 * Math.sin(t * 40 + u) * o : 0), spin: (big ? .07 : .35) * Math.sin(u * 3 + v) * o };
      },
      pose(T, t, S) {
        T0 = T; const o = t > .5 && t < 1.5; S.high = t > .08 && t < .34; S.big = t > .1 && t < .5 ? 1 : 0; S.blink = o && t > .66 ? 1 : 0; S.sad = o; S.shy = t > 1.6 && t < 2.3; S.cross = true; if (t > 2.2 && t < 2.4) S.big = 1;
        return { high: S.high, top: [176, -116], R: o ? on(500, 34) : t > .34 && t < 2.5 ? on(420, 44) : null, L: o ? on(30, 44) : null, mouse: (p) => { const k = this.out(t); return [p[0] - 70 * k, p[1] + 34 * k]; } };
      },
      over(T, x, h, S, t, R, at) {
        const c = on(...this.c), hand = [R.p[0] + 4, R.p[1] - 34], orb = (p, r) => { x.save(); x.translate(...p); x.shadowColor = "#ff4fc4"; x.shadowBlur = 26; const e = new Path2D(); e.arc(0, 0, r, 0, TAU); ink(x, e, "#ff6fd0", 6); x.shadowBlur = 0; const g = new Path2D(); g.arc(0, 0, r * .62, 0, TAU); fill(x, g, "#ffb8ea"); const w = new Path2D(); w.arc(0, 0, r * .32, 0, TAU); fill(x, w, "#fff"); x.restore(); };
        if (t > .08 && t < .34) orb(hand, 17 + 2 * Math.sin(t * 50)); else if (t >= .34 && t < .5) { const k = (t - .34) / .16; orb([mix(hand[0], c[0], k), mix(hand[1], c[1] - 30, k) - 50 * Math.sin(Math.PI * k)], 19); }
        else if (t >= .5 && t < 1.56) {
          const z = t < 1.48 ? 1 - Math.exp(-(t - .5) * 14) * Math.cos((t - .5) * 30) : clamp((1.56 - t) / .08, 0, 1);
          for (let i = 0; i < 3; i++) { const q = ((t - .5) * 1.7 + i / 3) % 1, e = new Path2D(); e.ellipse(c[0], c[1], 40 + 250 * q, 20 + 100 * q, .17, 0, TAU); x.save(); x.globalAlpha = (1 - q) * clamp((1.5 - t) / .1, 0, 1); line(x, e, 11 * (1 - q) + 3, "#ff6fd0"); line(x, e, 4 * (1 - q) + 1, "#fff"); x.restore(); }
          orb([c[0], c[1] - 30 + 3 * Math.sin(t * 20)], Math.max(1, 34 * z + 2 * Math.sin(t * 44)));
        }
        if (t > .5 && t < 2.5) { // one key found a new place
          const f = at(-40, -122), from = on(301, T.K.r[1] + 26), k = t < .62 ? 0 : t < .74 ? (t - .62) / .12 : t < 2.26 ? 1 : 1 - (t - 2.26) / .24; if (t < .62) return; const p = [mix(from[0], f[0], k), mix(from[1], f[1], k) - (t < 1 ? 30 : 90) * Math.sin(Math.PI * k)];
          x.save(); x.translate(p[0], p[1] + (t > .74 && t < 2.26 ? 5 * Math.exp(-(t - .74) * 12) * Math.cos((t - .74) * 50) : 0)); x.rotate(-.16 + (1 - k) * 3); const b = new Path2D(); b.roundRect(-26, -24, 52, 50, 9); x.save(); x.translate(0, 6); ink(x, b, INK, 5); x.restore(); ink(x, b, "#fff", 5.5); x.font = "700 40px Rajdhani, Arial"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillStyle = INK; x.fillText("R", 0, 4); x.restore();
        }
      },
    },
    // Rain of Vengeance: it rains, and she has an umbrella with her
    rainofvengeance: {
      len: 3, must: 1.85, drops: [[.5, -86], [.68, 64], [.86, -30], [1.04, 104], [1.22, -112]], LAST: 1.44,
      act(T, t, at) {
        T.sc.crouch = t > .1 && t < 2 ? 58 * clamp((t - .1) / .14, 0, 1) * clamp((2 - t) / .12, 0, 1) : 0; if (at(.2)) T.jolt.v = 60;
        for (const [v] of this.drops) if (at(v)) { T.jolt.v = 130; T.dip.v += 90; } if (at(this.LAST)) { T.jolt.v = 90; T.dip.v += 150; }
        if (at(2.24)) { T.jolt.v = 130; for (const m of [-1, 1]) T.bit("puff", on(330 + m * 40, 100), [m * 120, -30], .28, "#fff", .8); } if (at(2.92)) for (let i = 0; i < 5; i++) T.bit("puff", on(330 + 18 * Math.sin(i * 2), 78), [100 * Math.cos(i * 1.3), -80], .3, i % 2 ? "#ff8a5a" : "#5c2430", .9);
      },
      pose(T, t, S) { S.high = t > .08 && t < 2.02; S.big = t < .2 ? 1 : 0; S.blink = 0; S.shy = t > 2.3 && t < 2.92; S.peer = true; S.joy = t > .56 && t < 1.42; return { high: S.high, top: t < .2 ? [170, -130] : [168, -92], R: t >= 2.02 ? on(470, 40) : null }; },
      beast(x, p, z, blink, sq = 0, rot = 0) {
        x.save(); x.translate(...p); x.rotate(rot); x.scale(z * (1 + sq), z * (1 - sq)); line(x, P("M-28 14C-34 -6 -28 -18 -22 -22L-28 -40L-10 -30L0 -36L10 -30L28 -40L22 -22C30 -16 34 -4 28 14L20 10L14 20L5 12L-4 21L-12 12L-20 20Z"), 15, "#ff9d86"); ink(x, P("M-28 14C-34 -6 -28 -18 -22 -22L-28 -40L-10 -30L0 -36L10 -30L28 -40L22 -22C30 -16 34 -4 28 14L20 10L14 20L5 12L-4 21L-12 12L-20 20Z"), "#4a2238", 5.5);
        for (const m of [-1, 1]) { if (blink) line(x, P(`M${m * 11 - 6} -8H${m * 11 + 6}`), 4, "#ffb14a"); else { const e = new Path2D(); e.ellipse(m * 11, -8, 8, 9.5, 0, 0, TAU); fill(x, e, "#ffb14a"); const d = new Path2D(); d.ellipse(m * 11 - 1.5, -8, 2.6, 6, 0, 0, TAU); fill(x, d, INK); } } line(x, P("M-7 6Q0 11 7 6"), 3.5, "#ffb14a"); x.restore();
      },
      over(T, x, h, S, t, R, at) {
        const o = clamp((t - .2) / .1, 0, 1) * clamp((2.06 - t) / .1, 0, 1), hand = [R.p[0] - 4, R.p[1] - 8], top = [324, 34], D = 42, dome = (dx) => 98 + 42 - 62 * (1 - (dx / 172) ** 2);
        if (t > .2 && t < 2.06) {
          line(x, path([[hand[0], hand[1] + 26], [top[0] + 4, 126]]), 13); line(x, path([[hand[0], hand[1] + 26], [top[0] + 4, 126]]), 5.5, "#8b5c3a"); const m = new Path2D(); m.ellipse(hand[0], hand[1] + 8, 25, 23, 0, 0, TAU); ink(x, m, h.mitt, 6);
          x.save(); x.translate(top[0], 98 + D); x.scale(o, .55 + .45 * o); x.translate(-top[0], -98); line(x, P(`M${top[0]} 36V20`), 11);
          const u = P("M152 100C158 60 240 34 324 34C408 34 490 60 496 100Q468 82 439 98Q410 82 381 98Q352 82 324 98Q296 82 267 98Q238 82 209 98Q180 82 152 100Z"); ink(x, u, "#c4232f"); x.save(); x.clip(u); fill(x, P("M324 30C276 44 262 74 267 104L381 104C386 74 372 44 324 30Z"), "#e8545c"); x.restore(); line(x, P("M324 34C276 48 264 74 267 98M324 34C372 48 384 74 381 98M324 34C230 44 206 74 209 98M324 34C418 44 442 74 439 98"), 4); x.restore();
        }
        for (const [i, [v, dx]] of this.drops.entries()) { const f = t - v, s = dx < 0 ? -1 : 1, y1 = dome(dx) - 14; if (f < -.16 || f > .5) continue; const p = f < 0 ? [324 + dx, mix(-60, y1, (f + .16) / .16)] : [324 + dx + s * 210 * f, y1 - 170 * f + 1050 * f * f], z = 1 * (f > .38 ? clamp((.5 - f) / .12, 0, 1) : 1) * (f > 0 ? clamp(rim(p[0]) * 1.4, 0, 1) : 1); if (z > 0) this.beast(x, p, z, f > 0 && f < .12, f > 0 ? .3 * Math.exp(-f * 20) : -.14, f > 0 ? s * f * 9 : 0); }
        if (t > this.LAST - .16 && t < 2.92) { const f = t - this.LAST, y = 62, to = on(330, 74); let p = f < 0 ? [324, mix(-60, y, (f + .16) / .16)] : [324, y], sq = f > 0 ? .3 * Math.exp(-f * 10) * Math.cos(f * 24) : -.12; if (t > 1.98) { const k = clamp((t - 1.98) / .26, 0, 1); p = [mix(324, to[0], k), mix(y, to[1], k * k)]; sq = k < 1 ? -.1 : .34 * Math.exp(-(t - 2.24) * 9) * Math.cos((t - 2.24) * 24); } this.beast(x, p, 1.25, t > 1.7 && t < 1.78 || t > 2.44 && t < 2.52 || t > 2.6 && t < 2.68, sq, 0); }
      },
    },
    // Odin: the biggest machine the Terrans ever built. He has built it himself
    commandeerodin: {
      len: 2.8, must: 1.75,
      act(T, t, at) {
        if (at(.36)) { T.dip.v += 640; T.jolt.v = 360; T.hop.v = -420; for (const u of [90, 200, 350, 460]) T.bit("puff", on(u, 6), [(u - 265) * .8, -50], .32, "#fff", 1.1); }
        for (const v of [.84, 1.16]) if (at(v)) { T.dip.v += 200; T.lean.v += 5; T.bit("puff", [150, v < 1 ? 60 : 96], [-90, -30], .3, "#fff", .8); }
        if (at(1.62)) T.jolt.v = 50; if (at(1.94)) { T.jolt.v = 260; T.hop.v = -300; for (const u of [40, 190, 340, 500]) T.bit("puff", on(u, 150), [(u - 265) * .6, -60], .34, "#e2c79a", 1.1); } if (at(2.46)) for (let i = 0; i < 6; i++) T.bit("puff", on(90 + i * 70, 80 + 30 * Math.sin(i * 2)), [60 * Math.cos(i), -70], .3, "#e2c79a", 1.1);
      },
      pose(T, t, S) { S.big = t < .3 || t > .8 && t < 1.4 ? 1 : 0; S.blink = 0; S.joy = t > .5 && t < 1.55; S.shy = t > 1.66 && t < 2.5; S.high = t > .06 && t < .26; return { high: S.high, top: [170, -126], R: t >= .26 ? on(430, 44) : null }; },
      over(T, x, h, S, t, R, at, mine) {
        if (t > .2 && t < 2.5) {
          const f = clamp((t - .2) / .16, 0, 1), fall = clamp((t - 1.72) / .22, 0, 1), wob = t > 1.5 && t <= 1.72 ? .03 * Math.sin((t - 1.5) * 50) : 0, kick = Math.max(...[.84, 1.16].map((v) => t > v ? Math.exp(-(t - v) * 16) : 0));
          x.save(); if (!fall) { x.beginPath(); x.moveTo(0, -20); x.lineTo(W, -20); x.lineTo(W, A[1] + (W - A[0]) * U[1] / U[0]); x.lineTo(0, A[1] - A[0] * U[1] / U[0]); x.clip(); }
          mine(); x.translate(10 * kick, -330 * (1 - f) * (1 + f) * .8); x.rotate(wob); if (fall) { const z = clamp((2.5 - t) / .08, 0, 1); x.translate(-10 * fall, 6); x.scale(z * (1 - .1 * fall), z * mix(1, -.7, fall * fall) || .01); } // it falls flat on its face
          const card = "#cf9f66", dark = "#a97a45", tube = (px, py) => { const b = new Path2D(); b.roundRect(px - 66, py - 17, 84, 34, 6); ink(x, b, "#dcb27c", 6); const e = new Path2D(); e.ellipse(px - 66, py, 9, 17, 0, 0, TAU); ink(x, e, "#5a3d22", 5); line(x, P(`M${px - 30} ${py - 16}V${py + 16}M${px - 8} ${py - 16}V${py + 16}`), 4, "#c43c3c"); };
          line(x, P("M112 -206L132 -246"), 9); line(x, P("M112 -206L132 -246"), 4, "#ff6a5a"); const kn = new Path2D(); kn.arc(133, -248, 9, 0, TAU); ink(x, kn, "#ffd257", 4.5);
          const box = "M-172 -204H176V24H-172Z", win = "M-134 -34C-142 -100-102 -140-38 -140C28 -140 66 -104 58 -34C54 -6 14 6 -38 6C-90 6 -128 -4 -134 -34Z", b = P(box + win); x.lineJoin = "round"; x.lineWidth = LW; x.strokeStyle = INK; x.stroke(b); x.fillStyle = card; x.fill(b, "evenodd");
          x.save(); x.clip(b, "evenodd"); fill(x, P("M122 -210H184V30H122Z"), dark); line(x, P("M122 -204V24"), 4); fill(x, P("M-172 -166H-130V-144H-172ZM88 -212H112V-176H88Z"), "rgba(255,240,205,.75)"); x.restore(); line(x, P(win), 4.5);
          if (fall < .5) {
          x.font = "700 46px Rajdhani, Arial"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillStyle = "#c43c3c"; x.save(); x.translate(-22, -172); x.rotate(-.04); x.fillText("ODIN", 0, 0); x.restore();
            for (const [px, py] of [[88, -108], [88, -72], [88, -36]]) { const e = new Path2D(); e.arc(px, py, 10, 0, TAU); ink(x, e, py === -72 ? "#ffd257" : "#ff6a5a", 4.5); }
          } // from behind it is plain cardboard
          if (fall < .5) { tube(-138, -186); tube(-140, -146); } x.restore();
        }
        for (const [v, y] of [[.84, 60], [1.16, 96]]) { const f = t - v; if (f < 0 || f > .75) continue; const p = [150 - 190 * f + 30 * f * f, y - 60 * f + 420 * f * f], z = clamp((.75 - f) / .1, 0, 1); x.save(); x.translate(...p); x.scale(z, z); x.rotate(-.1 - 1.3 * f); line(x, P("M-20 0H22"), 13); line(x, P("M-20 0H22"), 6, "#ff8a2e"); ink(x, P("M-20 -13C-32 -9 -32 9 -20 13Z"), "#ff6a5a", 5); ink(x, P("M14 -11H26V11H14Z"), "#ffd257", 4); x.restore(); }
        if (t > .84 && t < 1.5) bubble(x, 434, 118, Math.min(.86, (t - .84) * 14) * clamp((1.5 - t) / .08, 0, 1), t < 1.16 ? "pew" : "pew pew");
      },
    },
    // Crystal Aegis: nothing can touch her in there. She can't touch anything either
    crystalaegis: {
      len: 2.7, must: 1.75,
      act(T, t, at) {
        if (at(.14)) { T.jolt.v = 170; T.hop.v = -260; for (const [a, z] of [[-1, 1], [1, 1], [.5, .7]]) T.bit("puff", [330 + a * 130, 262 + 8 * a], [a * 130, -40], .3, a > .6 ? "#fff" : "#c9f5ff", z); }
        if (at(.95)) T.bit("ting", [196, 150], [0, 0], .34, "#fff", 1.25);
        if (at(1.62)) { T.jolt.v = 260; T.hop.v = -420; T.dip.v -= 300; T.ear.v += 9; for (let i = 0; i < 14; i++) { const a = i * TAU / 14 + .2; T.bit("shard", [328 + 130 * Math.cos(a), 178 + 100 * Math.sin(a)], [300 * Math.cos(a), 190 * Math.sin(a) - 110], .7 + .15 * Math.sin(i * 5), i % 3 ? "#8fe6ff" : "#e6fbff", .8 + .5 * Math.abs(Math.sin(i * 3.1))); } }
      },
      pose(T, t, S) {
        const inside = t > .14 && t < 1.62; S.blink = t > .6 && t < .7 ? 1 : 0; S.shy = false; S.big = (t > .14 && t < .4) || t > 1.62 && t < 1.95 ? 1 : 0; S.high = inside || t > 1.62 && t < 2.2; S.highL = S.high;
        if (inside) { const knock = 0; return { high: true, highL: true, top: [150, -112], topL: [-150 - 14 * knock, -96] }; }
        return t >= 1.62 && t < 2.2 ? { high: true, highL: true } : {};
      },
      over(T, x, h, S, t, R, at, mine) {
        if (t < .1 || t >= 1.62) return;
        const z = clamp((t - .1) / .07, 0, 1), k = 1.18 - .18 * z, crack = clamp((t - 1.3) / .3, 0, 1), sh = t > 1.3 ? 3 * Math.sin(t * 95) : 0; x.save(); mine(); x.translate(sh, 0); x.scale(k, k);
        const c = P("M-206 6L-226 -78L-168 -176L-74 -232L52 -236L156 -186L222 -88L204 6L96 34L-104 34Z"); x.save(); x.globalAlpha = .5; fill(x, c, "#7fdcff"); x.globalAlpha = .3; fill(x, P("M-168 -176L-74 -232L-104 34L-206 6ZM52 -236L156 -186L96 34L20 34Z"), "#eafcff"); x.restore();
        x.save(); x.globalAlpha = .85; line(x, P("M-168 -176L-96 -120L-74 -232M-96 -120L-104 34M-96 -120L64 -128L52 -236M64 -128L156 -186M64 -128L96 34M-226 -78L-96 -120M64 -128L222 -88"), 3.5, "#dff8ff"); x.restore();
        line(x, c, 15); line(x, c, 7, "#c9f5ff"); line(x, P("M-150 -166L-86 -206M-190 -88L-160 -140"), 9, "#fff");
        if (crack > 0) { const l = [[-40, -236], [-20, -170], [-58, -120], [-10, -74], [-46, -20], [-20, 34]], m = [[222, -88], [150, -80], [110, -110], [40, -74], [-10, -74]]; for (const [p, o] of [[l, 0], [m, .4]]) { const n = clamp((crack - o) / .6, 0, 1) * (p.length - 1), q = p.slice(0, Math.floor(n) + 1); if (q.length > 1) { line(x, path(q), 7); line(x, path(q), 3, "#fff"); } } }
        x.restore();
      },
    },
    // Sundering: he splits the desk along the middle, and it swallows his mouse
    sundering: {
      len: 2.7, must: 1.5,
      gap(t) { const o = clamp((t - .36) / .16, 0, 1), c = clamp((t - 1.3) / .24, 0, 1); return t < 1.3 ? 1 - (1 - o) ** 2 * Math.cos(o * 6) : 1 - c * c * (3 - 2 * c); },
      act(T, t, at) {
        T.sc.crouch = t > .1 && t < .24 ? -26 * clamp((t - .1) / .08, 0, 1) : 0;
        if (at(.24)) { T.dip.v += 760; T.jolt.v = 330; T.ear.v += 11; T.tail.v -= 9; T.big = .7; }
        for (const [i, v] of [.27, .32, .37, .42].entries()) if (at(v)) { for (const m of [-1, 1]) T.bit("puff", on(262, 24 + i * 42), [m * 170, -110], .4, i % 2 ? "#fff" : "#ffb45a", 1.1 + .2 * i); for (const m of [-1, 1]) T.bit("rock", on(256 + m * 20, 70 + i * 32), [m * (330 + 60 * i), -230 - 40 * i], .7, "#d9ccb4", 1); }
        if (at(1.54)) { T.jolt.v = 150; T.knock(1); for (const v of [20, 90, 160]) for (const m of [-1, 1]) T.bit("puff", on(250, v), [m * 130, -40], .3, "#fff", .8); }
        if (at(1.02)) T.dip.v += 260;
        if (at(1.86)) { T.jolt.v = 90; T.ear.v += 6; for (const m of [-1, 1]) T.bit("puff", on(256, 80), [m * 100, -90], .28, "#fff", .8); }
        if (at(2.16)) { T.dip.v += 90; T.bit("puff", on(110, 120), [-60, -40], .25, "#fff", .7); }
      },
      pose(T, t, S) {
        const g = this.gap(t), off = (p, side) => { const o = on(side < 0 ? 0 : DU, 84), a = -side * .17 * g, c = Math.cos(a), n = Math.sin(a), dx = p[0] - o[0], dy = p[1] - o[1]; return [o[0] + dx * c - dy * n, o[1] + dx * n + dy * c]; }, split = t > .3 && t < 1.54, pull = t > 1.2 && t < 1.7, k = clamp((t - 1.2) / .1, 0, 1), key = on(400, 60);
        S.high = t > .08 && t < .22; S.highL = S.high; S.blink = pull ? 1 : 0; S.big = t < .6 ? 1 : 0; S.shy = t > .56 && t < 1.2 || t > 1.86 && t < 2.1; S.peer = t > .8 && t < 1.2; S.noL = S.highL;
        return {
          high: S.high, highL: S.highL, top: [130, -196], topL: [-120, -196], nofold: split,
          R: t < .08 ? T.onR() : t < .5 ? on(300, 44) : pull ? off(mix2(key, on(488, 84), k), 1) : off(key, 1), L: t > .2 && t < .5 ? on(212, 44) : t < .5 ? null : t < 1.2 ? off(on(66, 62), -1) : pull ? off(mix2(on(66, 62), on(30, 92), k), -1) : t < 2.16 ? mix2(on(60, 60), [T.mh[0] + 6, T.mh[1] - 24], clamp((t - 1.9) / .26, 0, 1)) : null,
          mouse: (p) => { // down the slope, and gone
            T.mh = p; if (t < .5) return off(p, -1); if (t >= 2.16) return p; if (t > 1.2) return [-300, -300]; const k = clamp((t - .6) / .3, 0, 1), f = Math.max(0, t - .9), e = on(236, 112), q = off(mix2(p, e, k * k), -1); return [q[0] + 260 * Math.min(f, .12), q[1] + 1900 * f * f + 120 * f]; },
          edge: split ? [off([W, A[1] + (W - A[0]) * U[1] / U[0]], 1), off(on(257, 0), 1), off(on(257, 0), -1), off(on(0, 0), -1), [0, A[1]]] : null,
          split: split ? (x, desk) => { const zig = [on(262, -60), on(262, 0), on(238, 34), on(276, 66), on(240, 104), on(270, 136), on(248, DV), on(248, 240)];
            for (const side of [-1, 1]) { const e = side < 0 ? -700 : 1300, o = on(side < 0 ? 0 : DU, 84); x.save(); x.translate(...o); x.rotate(-side * .17 * g); x.translate(-o[0], -o[1]); const c = path([...zig, [e, 900], [e, -500]], true); x.save(); x.clip(c); desk(); x.restore(); line(x, path([...zig.slice(1, 7), [zig[6][0], zig[6][1] + 11]]), LW); x.restore(); } } : null,
        };
      },
      over(T, x, h, S, t) { // the fire runs down the middle; later the desk spits the mouse out
        if (t > 1.86 && t < 2.16) { const k = (t - 1.86) / .3, p = mix2(on(256, 80), T.mh, k); T.mousePic(x, [p[0], p[1] - 150 * 4 * k * (1 - k) * .6], h); }
        const k = clamp((t - .24) / .2, 0, 1), o = clamp((.7 - t) / .22, 0, 1); if (!k || !o) return; const pts = [on(276, 66), on(240, 104), on(270, 136), on(248, DV)], n = Math.max(2, Math.ceil(k * 4)); x.save(); x.shadowColor = "#ff8a2e"; x.shadowBlur = 20; line(x, path(pts.slice(0, n)), 26 * o + 6); line(x, path(pts.slice(0, n)), 18 * o, "#ff8a2e"); x.shadowBlur = 0; line(x, path(pts.slice(0, n)), 8 * o, "#ffe08a"); x.restore();
      },
    },
    // Sanctification: a holy circle where nothing can go wrong, so he has a break
    sanctification: {
      len: 2.9, must: 1.7,
      act(T, t, at) {
        if (at(.16)) { T.dip.v += 200; T.jolt.v = 90; for (let i = 0; i < 10; i++) { const a = i * TAU / 10; T.bit("spark", [306 + 210 * Math.cos(a), 330 + 60 * Math.sin(a)], [60 * Math.cos(a), -230 - 40 * Math.sin(i * 3)], .6, i % 2 ? "#ffe08a" : "#fff", .8); } }
        if (at(.78) || at(1.2)) T.dip.v -= 40;
        for (const b of this.shots) if (at(b[0] + .12)) for (let i = 0; i < 2; i++) T.bit("spark", b[2], [(b[1][0] < b[2][0] ? -1 : 1) * (60 + 60 * i), -120 + 90 * i], .3, "#ffe08a", .8);
        if (at(2.22)) T.jolt.v = 60;
        if (at(1.66)) { T.jolt.v = 60; for (let i = 0; i < 6; i++) T.bit("puff", [306 + 190 * Math.cos(i * 1.05), 330 + 54 * Math.sin(i * 1.05)], [50 * Math.cos(i * 1.05), -50], .3, i % 2 ? "#fff" : "#ffe08a", .8); }
        if (at(1.92)) { T.raise.x = 1; T.raise.v = 0; T.dip.v += 420; T.jolt.v = 120; T.ear.v += 9; T.bit("drop", [414, 150], [6, 30], .9, "#9fdcff", 1); for (const m of [-1, 1]) T.bit("puff", [318 + m * 46, 252], [m * 90, -50], .28, "#e8c79a", .9); }
      },
      pose(T, t, S) {
        const calm = t > .3 && t < 1.7; S.calm = calm; S.big = t < .26 ? 1 : 0; S.blink = 0; S.high = t > .08 && t < .3; S.shy = t > 1.94; T.idle = 0;
        const sip = clamp((t - .5) / .12, 0, 1) * clamp((1.42 - t) / .12, 0, 1) + clamp((t - 1.72) / .14, 0, 1) * (t < 1.94 ? 1 : 0); T.sip = sip;
        return { high: t > .08 && t < .3, top: [160, -130], R: t > .3 && t < 1.92 ? mix2(on(330, 74), [354, 262], sip) : null, nofold: false };
      },
      shots: [[.56, [-60, 40], [92, 128], "rock"], [.84, [680, 20], [536, 150], "arrow"], [1.12, [-60, 120], [70, 210], "axe"]], // silent, quick, and he doesn't look up
      cup(x, p, a, spill) { x.save(); x.translate(...p); x.rotate(a); const e = new Path2D(); e.arc(34, 0, 13, -1.4, 1.4); line(x, e, 15); line(x, e, 6, "#fff"); const c = new Path2D(); c.roundRect(-28, -30, 58, 58, [6, 6, 16, 16]); ink(x, c, "#fff", 5.5); const t = new Path2D(); t.ellipse(1, -28, 25, 7, 0, 0, TAU); ink(x, t, spill ? "#fff" : "#7a4a2c", 4); for (const m of [-1, 1]) { x.save(); x.scale(m, 1); fill(x, P("M2 10C2 -4 8 -14 20 -18C20 -6 14 6 2 10Z"), "#4aa8ff"); x.restore(); } x.restore(); },
      over(T, x, h, S, t, R) {
        if (t > .1 && t < 1.72) { // the circle, and the light that stands on it
          const z = clamp((t - .12) / .12, 0, 1), o = clamp((1.72 - t) / .1, 0, 1), c = [300, 332], r = (k, w, col) => { const e = new Path2D(); e.ellipse(c[0], c[1], 288 * k * z, 84 * k * z, .17, 0, TAU); line(x, e, w, col); }; x.save(); { const kp = new Path2D(); kp.rect(-50, -50, W + 100, H + 100); for (const [a, b, w, d] of Object.values(T.K)) kp.addPath(P(`M${on(a, b)}L${on(a + w, b)}L${on(a + w, b + d + 7)}L${on(a, b + d + 7)}Z`)); x.clip(kp, "evenodd"); } x.globalAlpha = o * .9; x.shadowColor = "#ffd24a"; x.shadowBlur = 18; r(1, 9, "#ffd24a"); r(.86, 4, "#fff3c4"); x.shadowBlur = 0; x.globalAlpha = o * (.5 + .1 * Math.sin(t * 8));
x.restore(); x.save(); x.globalAlpha = o * .5; for (let i = 0; i < 6; i++) { const a = .3 + i * .93, bx = c[0] + 288 * z * Math.cos(a), by = c[1] + 84 * z * Math.sin(a), g = x.createLinearGradient(0, by - 200, 0, by); g.addColorStop(0, "rgba(255,214,90,0)"); g.addColorStop(1, "rgba(255,224,130,.9)"); x.fillStyle = g; x.fillRect(bx - 9, by - 200, 18, 200); } x.restore();
          for (let i = 0; i < 5; i++) { const q = (t * .8 + i * .37) % 1; x.save(); x.globalAlpha = o * Math.sin(q * Math.PI); x.translate(60 + 120 * i, 320 - 200 * q); fill(x, star(9, 4, .35), "#fff3c4"); x.restore(); }
        }
        for (const [b, from, to, kind] of this.shots) { // what comes at him in the meantime
          const f = t - b; if (f < 0 || f > .62) continue; const s = Math.sign(from[0] - to[0]), g = f - .12, p = f < .12 ? mix2(from, to, f / .12) : [to[0] + s * 190 * g, to[1] - 230 * g + 1500 * g * g];
          if (g > 0 && g < .2) { x.save(); x.globalAlpha = 1 - g / .2; const w = new Path2D(); w.ellipse(to[0] - s * 30, to[1], 40 + 60 * g, 62 + 90 * g, 0, s > 0 ? -.8 : Math.PI - .8, s > 0 ? .8 : Math.PI + .8); line(x, w, 9, "#ffd24a"); line(x, w, 4, "#fff"); x.restore(); }
          x.save(); x.translate(...p); x.rotate(f < .12 ? Math.atan2(to[1] - from[1], to[0] - from[0]) : Math.atan2(to[1] - from[1], to[0] - from[0]) + g * 13 * s); const z = clamp((.62 - f) / .08, 0, 1) * rim(p[0]); x.scale(z, z);
          if (kind === "rock") ink(x, P("M-24 0C-24 -20 -8 -26 6 -24C22 -20 28 -4 22 12C12 26 -12 26 -20 14Z"), "#9a8f80", 5); else if (kind === "arrow") { line(x, P("M-46 0H24"), 11); line(x, P("M-46 0H24"), 4.5, "#c08a52"); ink(x, P("M16 -13L44 0L16 13Z"), "#dfe5ec", 4.5); ink(x, P("M-52 -11H-32L-24 0L-32 11H-52L-44 0Z"), "#ff6a5a", 4); } else { line(x, P("M-38 14L24 -8"), 14); line(x, P("M-38 14L24 -8"), 6, "#8b5c3a"); ink(x, P("M8 -34C30 -36 46 -22 46 -2C38 -8 28 -6 22 4L6 -18Z"), "#cfd6de", 5); } x.restore();
        }
        if (t > .34 && t < 1.92) { // tea
          const p = [R.p[0] - 34, R.p[1] - 26], a = -.55 * T.sip * clamp((t - .62) / .1, 0, 1); this.cup(x, p, a); const m = h.mitt || h.skin, e = new Path2D(); e.ellipse(R.p[0] + 2, R.p[1] - 22, 22, 25, .2, 0, TAU); ink(x, e, m, 5.5);
          for (let i = 0; i < 2; i++) { const q = (t * 1.1 + i * .5) % 1; x.save(); x.globalAlpha = Math.sin(q * Math.PI); const s = P(`M${p[0] - 8 + i * 16} ${p[1] - 44 - 26 * q}q8 -9 0 -18t0 -18`); line(x, s, 11); line(x, s, 5, "#fff"); x.restore(); }
        }
        if (t >= 1.92) { // it lies on the desk, and the tea beside it
          const f = t - 1.92, k = clamp(f / .3, 0, 1), to = on(226, 96), g = clamp((f - .3) / .2, 0, 1), e = new Path2D(); if (g > 0) { e.ellipse(to[0] - 32, to[1] + 24, 34 * g, 13 * g, .17, 0, TAU); ink(x, e, "#7a4a2c", 5); }
          x.save(); x.translate(mix(320, to[0], k), mix(236, to[1], k) - 260 * k * (1 - k) - (f > .3 && f < .42 ? 10 * Math.sin((f - .3) / .12 * Math.PI) : 0)); this.cup(x, [0, 0], -1.45 * k - (k < 1 ? k * TAU : 0), true); x.restore();
        }
        if (t > 1.78 && t < 1.92) { const k = (t - 1.78) / .14; x.save(); x.translate(mix(-40, 288, k), mix(80, 214, k)); x.rotate(k * 9); ink(x, P("M-24 0C-24 -20 -8 -26 6 -24C22 -20 28 -4 22 12C12 26 -12 26 -20 14Z"), "#9a8f80", 5); x.restore(); }
        else if (t >= 1.92 && t < 2.3) { const f = t - 1.92; x.save(); x.translate(288 - 520 * f, 214 - 330 * f + 1300 * f * f); x.rotate(9 - f * 14); const z = clamp((.38 - f) / .1, 0, 1); x.scale(z, z); ink(x, P("M-24 0C-24 -20 -8 -26 6 -24C22 -20 28 -4 22 12C12 26 -12 26 -20 14Z"), "#9a8f80", 5); x.restore(); }
      },
    },
    // Judgment: up and away, down again with his sword first, and then it is stuck
    judgment: {
      len: 2.2, must: 1.5,
      act(T, t, at) {
        T.sc.crouch = t < .2 ? 40 * clamp((t - .06) / .12, 0, 1) : t > 1.05 && t < 1.5 ? 16 * Math.abs(Math.sin((t - 1.05) * 14)) : 0; T.sc.lean = t > 1.05 && t < 1.5 ? -.5 * Math.abs(Math.sin((t - 1.05) * 14)) : 0;
        if (at(.2)) { T.jolt.v = 90; T.hop.v = -300; for (let i = 0; i < 6; i++) T.bit("puff", [250 + i * 34, 262 + 8 * Math.sin(i * 5)], [(i - 2.5) * 60, -30], .34, "#fff", .8 + .3 * Math.sin(i * 1.7)); }
        if (at(.76)) { T.jolt.v = 420; T.hop.v = -700; T.ear.v += 9; for (let i = 0; i < 10; i++) T.bit("puff", on(60 + i * 46 + 14 * Math.sin(i * 4), 140 + 16 * Math.sin(i * 2.6)), [(i - 4.5) * 60, -80 - 40 * Math.sin(i * 2)], .36 + .14 * Math.sin(i * 1.9), i % 3 ? "#fff" : "#a9e2ff", 1 + .4 * Math.sin(i * 3.1)); }
        if (at(1.5)) { T.dip.v = 300; T.hop.v = -200; for (const m of [-1, 1]) T.bit("puff", on(404 + m * 34, 92), [m * 120, -60], .24, "#fff", 1); }
        if (at(1.72)) T.bit("ting", [540, 60], [0, 0], .45, "#fff", 1);
      },
      sword(x, p, a, z = 1) { x.save(); x.translate(...p); x.rotate(a); x.scale(z, z); x.save(); x.shadowColor = "#5cc8ff"; x.shadowBlur = 18; ink(x, P("M-13 -150L-15 -34L0 0L15 -34L13 -150Z"), "#a9e2ff", 5.5); x.restore(); fill(x, P("M-4 -146L-5 -36L0 -18L5 -36L4 -146Z"), "#fff"); ink(x, P("M-38 -160C-20 -150 20 -150 38 -160L32 -142C14 -134-14 -134-32 -142Z"), "#e0ad45", 5); ink(x, P("M-7 -154V-196H7V-154Z"), "#6d5a47", 5); const e = new Path2D(); e.arc(0, -202, 10, 0, TAU); ink(x, e, "#5cc8ff", 5); x.restore(); },
      pose(T, t, S) {
        S.big = t > .84 && t < 1.05 ? 1 : 0; S.blink = t > 1.08 && t < 1.5 ? 1 : 0; S.shy = false;
        if (t < .2) return { high: t > .06, top: [150, -120] };
        return t < 1.5 ? { high: false, R: [on(404, 92)[0] + 14, on(404, 92)[1] - 166 - 10 * Math.abs(Math.sin((t - 1.05) * 14))], nofold: true } : t < 2 ? { high: true, top: [120, -170] } : {};
      },
      draw(T, x, h, S, t) {
        if (t < .2 || t >= .84) return false;
        T.desk(x, h); T.mousePic(x, on(PAD[0] + 100, PAD[1] + 60), h);
        const up = clamp((t - .2) / .12, 0, 1), dn = clamp((t - .68) / .08, 0, 1), k = clamp((t - .36) / .36, 0, 1), hit = on(404, 92);
        if (t > .32 && t < .78) { const e = new Path2D(); e.ellipse(hit[0], hit[1], 150 * k, 44 * k, .17, 0, TAU); fill(x, e, `rgba(12,10,18,${.36 * k})`); const r = new Path2D(); r.ellipse(hit[0], hit[1], 170 * (1.5 - k * .5), 50 * (1.5 - k * .5), .17, 0, TAU); line(x, r, 5 * k, "#5cc8ff"); }
        const y = t < .4 ? mix(250, -240, up * up) : dn ? mix(-260, 232, dn * dn) : -400, s = { ...S, tuck: true, big: 1, blink: 0, high: false, highL: false, bored: 0, ear: t < .4 ? -.6 : .8, tail: t < .4 ? .8 : -.8 }, z = t < .4 || dn < 1 ? .12 : -.14 * Math.exp(-(t - .76) * 20);
        if (y > -300) { T.free(x, h, s, [t < .4 ? 318 : 296, y], t < .4 ? 0 : -.1, 1 - z, 1 + z, t < .4 ? [[[-100, -30], [-150, 40], 10], [[100, -30], [150, 40], -10]] : [[[-100, -30], [-150, 30], 10], [[104, -40], [140, -70], -8]]); }
        if (t < .4) this.sword(x, [430, y - 90], Math.PI); else if (y > -300) this.sword(x, [hit[0], y - 232 + hit[1]], 0);
        return true;
      },
      over(T, x, h, S, t, R) {
        const hit = on(404, 92);
        if (t < .2 && t > .06) this.sword(x, [R.p[0] + 4, R.p[1] - 180], Math.PI, .9); else if (t >= .84 && t < 1.5) this.sword(x, [hit[0], hit[1] + 6 - 10 * Math.abs(Math.sin((t - 1.05) * 14)) * (t > 1.05 ? 1 : 0)], .05 * Math.sin(t * 40) * Math.exp(-(t - .84) * 6)); else if (t >= 1.5 && t < 1.74) { const k = (t - 1.5) / .24; this.sword(x, [mix(hit[0], 560, Math.sin(k * 1.57)), hit[1] - 60 - 300 * k], k * 9, 1 - k * .6); }
        if (t >= .95 && t < 1.5) { const b = 10 * Math.abs(Math.sin((t - 1.05) * 14)) * (t > 1.05 ? 1 : 0), g = new Path2D(); g.ellipse(hit[0] + 2, hit[1] - 172 - b, 30, 27, .2, 0, TAU); ink(x, g, h.mitt || h.skin); }
        if (t > .84 && t < 1.5) { for (const m of [-1, 1]) { const c = [[0, 0], [m * 22, 5], [m * 34, -4], [m * 56, 8]].map((p) => [hit[0] + p[0], hit[1] + 6 + p[1]]); line(x, path(c), 5); } }
        if (t < 1.02) { const g = clamp((t - .76) / .22, 0, 1), r = new Path2D(); r.ellipse(hit[0], hit[1], 60 + 230 * g, 18 + 70 * g, .17, 0, TAU); if (t > .76) line(x, r, 12 * (1 - g), "#a9e2ff"); }
      },
    },
    // Starfall: a lovely rain of stars, and the last one is for her
    starfall: {
      len: 2.5, must: 1.5, hits: [[.30, 90, 120], [.42, 440, 70], [.54, 250, 130], [.66, 150, 60], [.78, 390, 130]],
      act(T, t, at) {
        for (const [v, a, b] of this.hits) if (at(v)) { T.jolt.v = 90; T.hop.v = -170; for (let i = 0; i < 3; i++) T.bit("puff", on(a + (i - 1) * 24, b + 8 * Math.sin(i * 4)), [(i - 1) * 110, -50 - 40 * (i % 2)], .26 + .06 * i, i % 2 ? "#d8fbff" : "#fff", .9 - .15 * i); T.bit("spark", on(a, b), [-70, -230], .5, "#8ff0ff", 1); T.bit("spark", on(a, b), [80, -190], .5, "#fff", .8); }
        if (at(1.36)) T.bit("bigstar", [350, 88], [190, -210], 1.5, "#ffd24a", 1); if (at(1.2)) { T.dip.v += 900; T.ear.v += 14; T.tail.v -= 9; T.jolt.v = 200; T.dizzy = 2.6; for (const [a, z] of [[-1, 1], [1, .8]]) T.bit("puff", [350 + a * 70, 96], [a * 170, -40], .24 + .1 * z, "#fff", z); }
      },
      pose(T, t, S) { S.big = t > .1 && t < 1.2 ? 1 : 0; S.up = t > .9 && t < 1.2; S.blink = t > 1.2 ? 1 : 0; S.sad = t > 1.2; S.high = t < 1.2; return t < 1.2 ? { high: true, top: [168, -128] } : { high: false, R: T.onKey("w") }; },
      over(T, x, h, S, t) {
        const fall = (p, k, r, a, col = "#d8fbff", tail = "#8ff0ff", dx = Math.min(170, 545 - p[0])) => { const s = [p[0] + dx * (1 - k), p[1] - 430 * (1 - k)]; for (const [w, c] of [[r * 1.1 + 9, INK], [r * 1.1, tail]]) { const e = [s[0] + (34 + r * 2) * dx / 170, s[1] - 86 - r * 5]; const g = P(`M${s[0] - w * .5} ${s[1]}L${e[0]} ${e[1]}L${s[0] + w * .5} ${s[1] + w * .2}Z`); fill(x, g, c); } x.save(); x.translate(...s); x.rotate(a); ink(x, star(r), col, 5); x.restore(); };
        for (const [v, a, b] of this.hits) { const k = (t - v + .16) / .16; if (k > 0 && k < 1) fall(on(a, b), k, 24, k * 3); }
        const k = (t - .96) / .24; if (k > 0 && k < 1) fall([350, 88], k, 56, k * 2 - 2, "#ffd24a", "#ffeeb0", 90); else if (t >= 1.2 && t < 1.36) { const q = Math.exp(-(t - 1.2) * 16); x.save(); x.translate(350, 92 + 10 * q); x.scale(1 + .3 * q, 1 - .35 * q); ink(x, star(56), "#ffd24a", 5); x.restore(); }
        if (t > .1 && t < 1.2) { const c = [150, 62], z = clamp((t - .1) / .12, 0, 1) * clamp((1.2 - t) / .1, 0, 1); x.save(); x.translate(...c); x.scale(z, z); x.shadowColor = "#a4f6ff"; x.shadowBlur = 24; ink(x, P("M10 -40C-34 -40-48 6-22 32C0 50 34 42 42 18C16 26-10 8-8 -14C-8 -26 0 -36 10 -40Z"), "#f4f8fb", 5); x.restore(); }
      },
    },
    // Horrify: the skull says boo, and the keys want to go home
    horrify: {
      len: 2.3, must: 1.45,
      act(T, t, at) {
        if (at(.24)) { T.jolt.v = 130; T.hop.v = -620; T.ear.v += 8; for (let i = 0; i < 8; i++) T.bit("puff", [144 + 112 * Math.cos(i * .8), 170 + 118 * Math.sin(i * .8)], [150 * Math.cos(i * .8), 120 * Math.sin(i * .8)], .36, i % 2 ? "#9dff4f" : "#fff", 1); }
        for (const v of [.62, .78, .94]) if (at(v)) T.dip.v += 90;
        if (at(1.16)) for (let i = 0; i < 6; i++) T.bit("puff", [136 + 46 * Math.cos(i * 1.9), 160 + 40 * Math.sin(i * 1.9)], [90 * Math.cos(i * 1.9), 60 * Math.sin(i * 1.9) - 50], .26 + .03 * i, i % 2 ? "#9dff4f" : "#fff", .9);
      },
      key(n, t) { // all in a heap at the far corner, shaking
        if (t < .28) return null; const go = clamp((t - .28) / .16, 0, 1), k = Object.keys(SETS.full).indexOf(n), back = clamp((t - 1.24 - (k % 5) * .05) / .18, 0, 1), m = (1 - (1 - go) ** 3) * (1 - back * back * (3 - 2 * back));
        const [u, v, w] = T0.K[n], to = n === "space" ? [418, 26] : [452 + 30 * Math.sin(k * 2.1), 84 + 34 * Math.sin(k * 3.7)], a = on(u + w / 2, v), b = on(...to);
        return { dx: (b[0] - a[0]) * m + (m > .9 ? 2.6 * Math.sin(t * 70 + k * 2) : 0), up: (a[1] - b[1]) * m + (n === "space" ? 8 : 60) * 4 * go * (1 - go) + 26 * 4 * back * (1 - back), spin: (n === "space" ? 0 : .5) * Math.sin(k * 5) * m, eyes: m > .3 };
      },
      pose(T, t, S) { T0 = T; T.fly = false; S.high = t < 1.2; S.big = t > .2 && t < 1.15 ? 1 : 0; return t < 1.2 ? { high: true, top: [168, -110] } : {}; },
      over(T, x, h, S, t) {
        const z = clamp((t - .14) / .1, 0, 1), o = clamp((1.18 - t) / .1, 0, 1); if (!z || !o) return;
        const boo = clamp((t - .22) / .06, 0, 1), jaw = t < .5 ? 26 * boo : 10 + 12 * Math.abs(Math.sin((t - .5) * 16)); x.save(); x.translate(136, 190 - 14 * boo + 5 * Math.sin(t * 30)); x.rotate(-.12 + .05 * Math.sin(t * 16)); const s = 1.2 * (z + .3 * Math.sin(z * Math.PI)) * o; x.scale(s, s);
        x.shadowColor = "#7dff2f"; x.shadowBlur = 26; ink(x, P(`M-34 ${34 + jaw}V${54 + jaw}C-20 ${66 + jaw} 20 ${66 + jaw} 34 ${54 + jaw}V${34 + jaw}Z`), "#b8ff72", 6); fill(x, P(`M-28 40H28V${40 + jaw}H-28Z`), "#20300f");
        ink(x, P("M-68 -20C-72 -78-40 -104 0 -104C40 -104 72 -78 68 -20C66 0 50 10 40 16V44H-40V16C-50 10-66 0-68 -20Z"), "#c9ff8f", 6); x.shadowBlur = 0;
        fill(x, P("M-50 -34C-34 -40-16 -32-12 -20C-14 2-34 8-46 -4C-54 -14-54 -26-50 -34ZM50 -34C34 -40 16 -32 12 -20C14 2 34 8 46 -4C54 -14 54 -26 50 -34ZM0 -8L-9 14H9Z"), "#20300f"); for (const m of [-1, 1]) { x.beginPath(); x.arc(m * 28, -14, 6, 0, TAU); x.fillStyle = "#eaffd2"; x.fill(); } line(x, P("M-22 26V42M0 26V42M22 26V42"), 5); x.restore();
      },
    },
    // Bladestorm: round and round, until he is
    bladestorm: {
      len: 2.4, must: 1.3,
      act(T, t, at) {
        T.sc.crouch = t < .16 ? 30 * clamp((t - .04) / .1, 0, 1) : 0;
        if (t > .2 && t < 1.05 && (T.sc.w = (T.sc.w || 0) + 1) % 22 === 0) T.bit("puff", on(275 + 205 * Math.cos(T.sc.w), 120 + 40 * Math.sin(T.sc.w * 1.7)), [110 * Math.cos(T.sc.w), -70], .32, "#fff", .8);
        if (at(1.12)) { T.dizzy = 3; T.ear.v += 12; T.dip.v += 500; T.jolt.v = 140; }
        if (t > 1.12) T.sc.lean = .9 * Math.sin((t - 1.12) * 7) * clamp((2.4 - t) / .8, 0, 1);
      },
      key(n, t) { // they fly along
        if (t < .24 || t > 1.36) return null; const k = Object.keys(SETS.full).indexOf(n), m = clamp((t - .24) / .14, 0, 1) * clamp((1.36 - t) / .2, 0, 1), a = this.turn(t) * .55 + k * TAU / 10, [u, v, w, d] = T0.K[n], p = on(u + w / 2, v + d / 2), c = [306 + (n === "space" ? 105 : 215) * Math.cos(a), 235 + 62 * Math.sin(a) - k * 9];
        return { dx: (c[0] - p[0]) * m, up: (p[1] - c[1]) * m, spin: a * 2 * m };
      },
      turn: (t) => 30 * clamp(t - .16, 0, 2) * clamp((t - .1) / .3, 0, 1),
      pose(T, t, S) { T0 = T; T.fly = false; if (t > 1.12) { S.big = 0; S.sad = true; S.blink = 0; } return t < .16 ? { high: true, top: [170, -120] } : t > 1.12 ? { high: false, R: on(420, 60) } : {}; },
      draw(T, x, h, S, t) {
        if (t < .16 || t >= 1.12) return false;
        const a = this.turn(t), c = on(BASE, -6), fast = clamp((t - .16) / .12, 0, 1) * clamp((1.12 - t) / .14, 0, 1), cos = Math.cos(a), sin = Math.sin(a), ring = (y, rx, ry, w, col, from) => { const e = new Path2D(); e.ellipse(c[0] - 10, c[1] + y, rx, ry, .1, a + from, a + from + 2.3); line(x, e, w + 9 * Math.min(1, fast * 1.6)); line(x, e, w, col); };
        T.fly = true; T.desk(x, h); T.fly = false; T.mousePic(x, [on(PAD[0] + 70, 0)[0], on(0, PAD[1] + 50)[1]], h);
        const s = { ...S, behind: cos < 0, blink: 0, big: 1, tuck: true, high: false, highL: false, bored: 0, ear: 1.2 * fast, tail: 1.4 * sin };
        T.free(x, h, s, [c[0] + 14 * sin, c[1] - 14 * fast], .06 * sin, .86 + .16 * Math.abs(cos), 1.06, cos > 0 ? [[[-100, -40], [-176, -58], 8], [[104, -40], [182, -58], -8]] : [[[-100, -40], [-182, -70], 8], [[104, -40], [176, -46], -8]]);
        if (fast > .22) { ring(-34, 236, 46, 20 * fast, "#eef3f7", 0); ring(-34, 236, 46, 20 * fast, "#eef3f7", Math.PI); ring(-118, 170, 30, 9 * fast, "#ffb45a", 1); ring(-118, 170, 30, 9 * fast, "#fff", 1 + Math.PI); ring(34, 180, 32, 9 * fast, "#fff", 2.2); }
        T.keysPic(x, h);
        return true;
      },
    },
    // High Five: the whole screen gets one
    highfive: {
      len: 1.9, must: 1.12,
      act(T, t, at) { T.sc.crouch = t > .1 && t < .3 ? 26 * Math.sin((t - .1) / .2 * Math.PI) : 0; if (at(.42)) { T.jolt.v = 460; T.hop.v = -600; T.ear.v += 10; T.tail.v += 8; } if (at(1.0)) { T.dip.v += 260; T.tail.v -= 6; } },
      pose(T, t, S) { S.big = t < 1 ? 1 : 0; S.blink = 0; S.high = true; return { high: true, top: t > .06 && t < .3 ? [196, -120] : null, gone: t > .3 && t < 1.04 }; },
      over(T, x, h, S, t) {
        const k = clamp((t - .28) / .14, 0, 1), b = clamp((t - .9) / .16, 0, 1); if (!k || b >= 1) return;
        const f = t - .42, sq = f > 0 ? Math.exp(-f * 11) * Math.cos(f * 40) * .16 : 0, z = mix(.25, .98, k * k) * (1 - b * .8), slide = f > .16 ? 26 * clamp((f - .16) / .3, 0, 1) : 0, c = [mix(500, 424, k), mix(150, 318, k)];
        if (f > 0 && f < .24) { const g = f / .24; x.save(); x.translate(410, 284); x.rotate(.1); ink(x, star(150 + 24 * g, 11, .76), "#fff7c2", 5); x.restore(); for (let i = 0; i < 9; i++) { const a = i * TAU / 9 + .2; line(x, P(`M${410 + Math.cos(a) * 172} ${284 + Math.sin(a) * 172}L${410 + Math.cos(a) * (180 + 16 * g)} ${284 + Math.sin(a) * (180 + 16 * g)}`), 9 * (1 - g), h.lit); } }
        x.save(); x.translate(mix(c[0], 500, b), mix(c[1] + slide, 150, b)); x.rotate(mix(.5, -.1, k) + b * .5); x.scale(z * (1 + sq), z * (1 - sq * .6)); ink(x, HAND, "#2f4fa3", 9 / Math.max(.4, z)); line(x, P("M-54 -60V-34M-10 -60V-38M34 -56V-34"), 7); const p = new Path2D(); p.ellipse(-4, 46, 50, 40, 0, 0, TAU); fill(x, p, "#4a6bc4"); for (const [a, y] of [[-75, -118], [-32, -148], [12, -154], [55, -126]]) { const e = new Path2D(); e.ellipse(a, y, 13, 19, 0, 0, TAU); fill(x, e, "#4a6bc4"); } x.restore();
      },
    },
    // Taz'dingo: whatever falls on him, he doesn't mind. Until it is over
    tazdingo: {
      len: 2.7, must: 1.5, hits: [[.34, "anvil"], [.68, "rock"], [1.02, "axe"]], END: 1.36,
      act(T, t, at) {
        if (t < this.END) T.rage = 0;
        this.hits.forEach(([v], i) => { if (at(v)) { T.dip.v += 420; T.ear.v += 7; T.tail.v += (i % 2 ? 8 : -8); T.jolt.v = 170; T.bit("zero", [[236, 92, 164][i], [100, 118, 78][i]], [-40, -120], .8, "#fff", 1); for (const [a, b, z] of [[-1, .2, 1], [1, .3, .8], [.35, -.7, .6]]) T.bit("puff", [330 + a * 44, 98 + b * 16], [a * 130, b * 60 - 40], .22 + .1 * z, "#fff", z); } });
        if (at(1.8)) { T.dip.v += 260; T.ear.v += 12; T.bit("drop", [402, 170], [10, 30], .8, "#9fdcff", 1); T.bit("one", [214, 92], [-30, -110], .9, "#ff5a4a", 1); }
      },
      pose(T, t, S) { S.blink = (t > .5 && t < .6) || (t > .84 && t < .94) ? 1 : 0; S.bored = t < 1.36 ? .8 : 0; S.shy = t > 1.82; S.big = 0; S.high = false; T.idle = 0; return t < 1.36 ? { high: false, R: on(420, 50) } : t < 1.82 ? {} : { high: true }; },
      thing(x, n) {
        if (n === "anvil") { ink(x, P("M-62 -34H52C52 -14 36 -4 18 0V16L36 34H-36L-18 16V0C-40 -4-58 -16-62 -34Z"), "#6b7280", 6); line(x, P("M-44 -24H36"), 5, "#a4acb8"); }
        else if (n === "rock") { ink(x, P("M-44 26C-62 0-50 -34-20 -44C14 -54 48 -36 54 -4C58 22 40 38 10 40C-14 42-34 38-44 26Z"), "#9a8f80", 6); line(x, P("M-18 -26L2 -14L-6 6M24 10L36 -2"), 5, "#6f665a"); }
        else if (n === "axe") { x.rotate(-.7); ink(x, P("M-6 -70H6V54H-6Z"), "#8a5a3a", 5); ink(x, P("M8 -62C36 -78 56 -56 56 -34C56 -12 36 4 8 -10Z"), "#cfd5de", 5.5); ink(x, P("M-8 -58C-30 -64-40 -46-38 -34C-38 -22-26 -8-8 -14Z"), "#cfd5de", 5.5); }
        else ink(x, P("M-11 6C-13 -4-6 -11 2 -11C10 -10 13 0 9 8C3 12-7 12-11 6Z"), "#9a8f80", 4.5);
      },
      over(T, x, h, S, t, R, at, mine) {
        if (t > .08 && t < this.END + .1) { const k = clamp((t - .08) / .1, 0, 1) * clamp((this.END + .1 - t) / .1, 0, 1); x.save(); mine(); x.globalAlpha = k * (.75 + .25 * Math.sin(t * 24)); x.beginPath(); x.rect(-260, -300, 520, 300); x.clip(); x.shadowColor = "#ffb02e"; x.shadowBlur = 24; line(x, h.body, 7, "#ffd24a"); x.restore(); }
        const go = (n, v, i, z = 1) => { const top = 58, a = (t - v + .15) / .15, f = t - v; if (a <= 0 || f > .5) return; const s = i % 2 ? 1 : -1, p = f < 0 ? [330, mix(-80, top, a * a)] : [330 + s * 380 * f, top - 420 * f + 1900 * f * f]; x.save(); { const o = clamp((.46 - f) / .14, 0, 1); z *= f < 0 ? 1 : o; } x.translate(...p); x.scale(z, z); x.rotate(f < 0 ? 0 : s * f * 9); this.thing(x, n); x.restore(); };
        this.hits.forEach(([v, n], i) => go(n, v, i)); go("pebble", 1.8, 0);
      },
    },
    // nobody knows what his heroic does, he least of all
    any: {
      len: 2.1, must: 1.2,
      act(T, t, at) {
        if (at(.36)) { T.jolt.v = 150; T.hop.v = -260; for (const [a, z] of [[-1, .9], [1, 1], [.2, .6]]) T.bit("puff", on(170 + a * 40, 112 + 8 * z), [a * 120, -50 * z], .3, "#fff", z); }
        if (at(.62)) { T.jolt.v = 80; T.hop.v = -120; } if (at(.86)) { T.dip.v -= 260; T.ear.v += 6; T.big = .4; }
        if (at(1.9)) for (let i = 0; i < 5; i++) T.bit("puff", on(226 + 26 * Math.cos(i * 1.3), 84 + 20 * Math.sin(i * 1.3)), [90 * Math.cos(i * 1.3), 60 * Math.sin(i * 1.3) - 40], .3, i % 2 ? "#fff" : "#c58bff", .9);
      },
      pose(T, t, S) { S.blink = 0; S.big = t > .1 && t < .5 ? 1 : 0; S.highL = t > .86; S.high = t > .86; S.shy = t > .82 && t < 1.95; return t > .86 ? { high: true, highL: true, top: [190, -84 - 8 * Math.abs(Math.sin((t - .86) * 9)) * clamp((1.6 - t) * 3, 0, 1)] } : { high: false, R: on(440, 50), mouse: (p) => p }; },
      over(T, x, h, S, t) {
        if (t < .16 || t > 1.9) return;
        const a = clamp((t - .16) / .2, 0, 1), b = clamp((t - .36) / .26, 0, 1), c = clamp((t - .62) / .16, 0, 1), y = a < 1 ? -340 * (1 - a * a) : -110 * 4 * b * (1 - b) - 34 * 4 * c * (1 - c), u = 170 + 36 * b + 20 * c, p = on(u, 104), still = c >= 1, n = Math.floor(t * 18);
        if (!still) { const e = new Path2D(); e.ellipse(p[0], p[1] + 6, 40, 15, .17, 0, TAU); fill(x, e, "rgba(12,10,18,.28)"); }
        x.save(); x.translate(p[0], p[1] - 34 + y); x.rotate(still ? .1 : t * 11); const box = new Path2D(); box.roundRect(-40, -40, 80, 80, 16); x.save(); x.shadowColor = "#a45cff"; x.shadowBlur = 18; ink(x, box, "#7a45d6", 6); x.restore(); line(x, P("M-28 -29H26"), 5, "#b88cff"); x.font = "700 66px Rajdhani, Arial"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillStyle = "#fff"; x.fillText(still ? "?" : "!3?R6"[n % 5], 0, 5); x.restore();
        if (t > .95) bubble(x, 408, 68, Math.min(1.25, (t - .95) * 14) * clamp((1.9 - t) / .08, 0, 1), "...?");
      },
    },
    // Resurrect: she is the first one who needs it
    resurrect: {
      len: 2.5, must: 1.7,
      act(T, t, at) {
        if (at(.3)) { T.jolt.v = 330; T.hop.v = -600; T.ear.v -= 6; for (let i = 0; i < 8; i++) T.bit("puff", on(90 + i * 52, 146 + 12 * Math.sin(i * 2.6)), [(i - 3.5) * 50, -60 - 30 * Math.sin(i * 2)], .34 + .12 * Math.sin(i * 1.9), "#fff", .9 + .3 * Math.sin(i * 3.1)); }
        if (at(1.4)) { T.jolt.v = 160; T.hop.v = -300; for (let i = 0; i < 12; i++) T.bit("spark", [306 + 150 * Math.cos(i * TAU / 12), 190 + 70 * Math.sin(i * TAU / 12)], [260 * Math.cos(i * TAU / 12) + 40 * Math.sin(i * 7), 200 * Math.sin(i * TAU / 12) - 190], .5 + .2 * Math.abs(Math.sin(i * 5)), i % 2 ? "#6fe3ff" : "#ffe08a", 1); }
        if (at(1.62)) { T.dip.v -= 380; T.ear.v += 9; }
      },
      pose(T, t, S) { S.joy = false; S.blink = 0; S.big = t > 1.62 && t < 1.9 ? 1 : 0; const up = t > 1.62 && t < 2.2; S.high = S.highL = up; return up ? { high: true, highL: true } : { high: t < .16 }; },
      draw(T, x, h, S, t) {
        if (t < .16 || t >= 1.62) return false;
        const m = clamp((t - .16) / .14, 0, 1), f = t - .3, w = clamp((t - 1.4) / .22, 0, 1), ww = w * w * (3 - 2 * w), bump = f > 0 ? Math.exp(-f * 9) * Math.cos(f * 34) : 0, seat = on(BASE, -34), to = on(296, 84);
        T.desk(x, h); T.mousePic(x, on(PAD[0] + 70, PAD[1] + 50), h);
        const beam = clamp((t - .98) / .12, 0, 1) * clamp((1.66 - t) / .2, 0, 1);
        if (beam) { // light from above, behind him
          const c = on(270, 40), w = 150 * beam, g = x.createLinearGradient(0, 0, 0, c[1]); g.addColorStop(0, "#fff3c4"); g.addColorStop(1, "#8fe6ff"); x.save(); x.globalAlpha = .85; const p = P(`M${c[0] - w * .55} -10L${c[0] - w} ${c[1]}C${c[0] - w} ${c[1] + 52} ${c[0] + w} ${c[1] + 76} ${c[0] + w} ${c[1] + 26}L${c[0] + w * .55} -10Z`); x.fillStyle = g; x.fill(p); x.globalAlpha = .5; line(x, P(`M${c[0] - w * .3} 0L${c[0] - w * .5} ${c[1]}M${c[0] + w * .3} 0L${c[0] + w * .5} ${c[1]}`), 12 * beam, "#fff"); x.restore();
        }
        const s = { ...S, dead: f > 0 && t < 1.42, blink: 0, big: t > 1.42 ? 1 : 0, bored: 0, tuck: true, high: false, highL: false, ear: -.4, tail: .5 };
        const c = [mix(mix(seat[0], to[0], m), seat[0], ww), mix(mix(seat[1], to[1], m * m), seat[1] + 14, ww) - 30 * Math.sin(ww * Math.PI)];
        T.free(x, h, s, c, 0, mix(1, 1.08, m) + bump * .16 - ww * .08, mix(1, .72, m) - bump * .22 + ww * .26, [[[-100, -26], [mix(-150, -196, m) + 50 * ww, 26 + 30 * ww], -14], [[104, -26], [mix(150, 186, m) - 50 * ww, 30 + 30 * ww], 14]]);
        // the ghost: up she goes, has a look, and is sent back
        const k = clamp((t - .42) / .4, 0, 1), d = clamp((t - 1.12) / .26, 0, 1); if (!k || d >= 1) return true;
        const cw = T.c.width, ch = T.c.height, B = sheet(T), b = B.getContext("2d"); b.setTransform(1, 0, 0, 1, 0, 0); b.clearRect(0, 0, cw, ch); b.setTransform(x.getTransform());
        const gy = mix(230, 128, 1 - (1 - k) ** 2) + d * d * 130 + 5 * Math.sin(t * 9), z = .62 * (.5 + .5 * k) * (1 - d * .55), gs = { ...S, blink: t > .9 && t < .97 ? 1 : 0, big: t > 1.05 ? 1 : 0, bored: 0, tuck: true, high: false, highL: false, ear: 0, tail: .4 * Math.sin(t * 8) };
        T.free(b, h, gs, [306, gy + 34], .06 * Math.sin(t * 6), z, z * (1 + d * .7), [[[-110, -40], [-170, -20 + 14 * Math.sin(t * 12)], 10], [[110, -40], [170, -20 - 14 * Math.sin(t * 12)], -10]]);
        b.setTransform(x.getTransform()); b.globalCompositeOperation = "source-atop"; b.fillStyle = "rgba(170,236,255,.5)"; b.fillRect(0, -60, W, H + 120); b.globalCompositeOperation = "source-over";
        x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = .78 * Math.min(1, k * 4) * (1 - d * d); x.drawImage(B, 0, 0); x.restore();
        const halo = new Path2D(); halo.ellipse(306, gy - 104 * z / .62, 40 * z / .62, 11 * z / .62, 0, 0, TAU); x.globalAlpha = 1 - d; line(x, halo, 14); line(x, halo, 6, "#ffe08a"); x.globalAlpha = 1;
        return true;
      },
    },
    // The Hunt: off he goes, only his blindfold stays behind in the air, and he lands back in it
    thehunt: {
      len: 1.7, must: 1.06,
      act(T, t, at) {
        const w = clamp((t - .06) / .12, 0, 1); T.sc.crouch = t < .22 ? 40 * w : 0; T.sc.lean = t < .22 ? -.9 * w * (2 - w) : 0; // he winds up, backwards
        if (at(.22)) for (let i = 0; i < 6; i++) T.bit("puff", [400 + 34 * Math.sin(i * 2.4), 262 + 10 * Math.sin(i * 5)], [150 + 90 * Math.sin(i * 3), -30 - 60 * Math.abs(Math.sin(i * 5))], .34 + .12 * Math.sin(i), "#fff", .8 + .3 * Math.sin(i * 1.7));
        if (at(.24)) { T.hop.v = -420; T.jolt.v = 90; }
        if (at(1.0)) { T.knock(3); T.big = 1; for (let i = 0; i < 9; i++) T.bit("puff", on(70 + i * 50 + 20 * Math.sin(i * 4), 150 + 14 * Math.sin(i * 2.6)), [(i - 4) * 45, -60 - 30 * Math.sin(i * 2)], .34 + .14 * Math.sin(i * 1.9), i % 2 ? "#fff" : "#a6ff8f", .85 + .35 * Math.sin(i * 3.1)); }
      },
      draw(T, x, h, S, t, mine, at) {
        if (t < .22 || t >= 1.0) { if (t < .22) S.big = 1; return false; }
        T.desk(x, h); T.mousePic(x, on(PAD[0] + 100, PAD[1] + 60), h);
        const c = at(0, -20), go = (t - .22) / .12, come = (t - .87) / .12;
        const cw = T.c.width, ch = T.c.height, B = sheet(T), X = x; // he dashes on a sheet of his own
        const dash = (cx, k) => { const x = B.getContext("2d"); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, cw, ch); x.setTransform(X.getTransform()); // k: how stretched he is
          const s = { ...S, bare: true, big: 1, blink: 0, tuck: true, high: false, highL: false, ear: 1.1, tail: .9 }, y = c[1] - 74, r = 74 * (1 - k * .45);
          const p = P(`M${cx + 60} ${y - r}C${cx + 150 + 90 * k} ${y - r * .8} ${cx + 210 + 170 * k} ${y - r * .3} ${cx + 250 + 260 * k} ${y - 4}C${cx + 200 + 160 * k} ${y + r * .4} ${cx + 150 + 80 * k} ${y + r * .8} ${cx + 60} ${y + r}Z`);
          ink(x, p, "#8d79b4"); x.save(); x.clip(p); fill(x, P(`M0 ${y - 120}H900V${y - r * .35}H0Z`), "#2b2338"); fill(x, P(`M0 ${y - r * .1}H900V${y + r * .12}H0Z`), "#8dff78"); x.restore();
          T.free(x, h, s, [cx, c[1] - 10], -.16, 1.1 + k * .35, .86 - k * .34, [[[-90, -40], [-190, -46], 6], [[84, -20], [180, -6], 8]]);
          x.setTransform(1, 0, 0, 1, 0, 0); x.save(); x.globalCompositeOperation = "destination-out"; // no hard cut where the picture ends
          for (const [a, b] of [[0, .13], [1, .87]]) { const g = x.createLinearGradient(a * cw, 0, b * cw, 0); g.addColorStop(0, "#000"); g.addColorStop(.12, "#000"); g.addColorStop(1, "rgba(0,0,0,0)"); x.fillStyle = g; x.fillRect(a ? b * cw : 0, 0, cw * .13 + 1, ch); }
          x.restore(); X.save(); X.setTransform(1, 0, 0, 1, 0, 0); X.drawImage(B, 0, 0); X.restore();
        };
        if (go < 1.6 && t > .3) for (const [y, l, o] of [[-60, 150, 10], [-8, 230, 60], [44, 130, 30]]) { const a = 1 - clamp((t - .34) / .16, 0, 1), x0 = 306 - o; if (a > 0) { line(x, P(`M${x0 - l * a * .6} ${c[1] - 72 + y}H${x0 + l * a * .6}`), 11 * a); line(x, P(`M${x0 - l * a * .6} ${c[1] - 72 + y}H${x0 + l * a * .6}`), 4 * a, "#a6ff8f"); } }
        if (go < 1) dash(c[0] - 60 - 620 * go * go, .3 + .7 * go);
        if (come > 0) dash(mix(c[0] + 560, c[0] + 4, come ** .8), 1 - come * .9);
        // the blindfold: it hangs there, looks around, and he comes back under it
        const f = clamp((t - .24) / .7, 0, 1); x.save(); mine(); x.translate(0, -66 - 26 * Math.sin(f * Math.PI)); x.rotate(.10 * Math.sin(t * 17) * Math.sin(f * Math.PI)); x.translate(0, 66);
        const flap = Math.sin(t * 30) * 8, tie = P(`M118 -96C140 ${-104 + flap} 160 ${-92 - flap} 190 ${-112 + flap}L186 ${-92 + flap}C164 ${-74 - flap} 142 ${-84 + flap} 120 -78Z`), cloth = P("M-138 -84C-90 -78 40 -80 130 -104L134 -72C50 -44-80 -42-136 -52C-142 -62-142 -74-138 -84Z");
        for (const p of [tie, cloth]) line(x, p, 15, "#bfeab4"); ink(x, tie, "#241d30", 5); ink(x, cloth, "#241d30", 5);
        x.shadowColor = "#5dff45"; x.shadowBlur = 14; const shut = t > .52 && t < .6 ? .15 : 1; for (const e of ["M-104 -79L-58 -66C-66 -53-90 -55-104 -79Z", "M-12 -65L46 -79C35 -53 3 -49-12 -65Z"]) { x.save(); x.translate(t > .4 && t < .75 ? (t < .58 ? -9 : 9) : 0, -66); x.scale(1, shut); x.translate(0, 66); fill(x, P(e), "#8dff78"); x.restore(); } x.restore();
        return true;
      },
    },
    // Earthquake: a belly flop on the desk, two aftershocks, and the R key comes down on his head
    earthquake: {
      len: 2.6, must: 1.52, hits: [.48, .76, .96],
      act(T, t, at) {
        T.sc.crouch = t < .2 ? 44 * Math.sin(clamp((t - .05) / .13, 0, 1) * Math.PI / 2) : 0;
        T.fly = t > .48;
        this.hits.forEach((v, n) => { if (at(v)) { T.jolt.v = [420, 210, 150][n]; T.ear.v += 6; for (let i = 0; i < 9; i++) if (!n || i % 2) T.bit("puff", on(80 + i * 52 + 18 * Math.sin(i * 4 + n), 150 + 12 * Math.sin(i * 2.6)), [(i - 4) * 50, -80 - 40 * Math.sin(i * 2 + n)], .34 + .14 * Math.sin(i * 1.9), "#fff", (.95 + .4 * Math.sin(i * 3.1)) * (n ? .8 : 1)); } });
        if (at(1.28)) { T.dip.v = -300; T.ear.v += 6; }
        if (at(1.24)) { T.jolt.v = 110; T.hop.v = -260; }
        if (at(1.5)) { T.dip.v += 420; T.ear.v += 9; T.hat = 5; }
        if (at(1.8)) T.bit("drop", [414, 186], [6, 30], .8, "#9fdcff", 1);
      },
      key(n, t) {
        if (t < .48) return null;
        const o = { r: [0, 1], w: [1, -1], a: [2, 1], e: [3, 1], q: [4, -1], space: [5, 0], 1: [6, 1], 2: [7, -1], 3: [8, 1], 4: [9, -1] }[n], hi = [215, 205, 140, 215, 190, 150, 230, 205, 240, 200][o[0]], top = [128, 118, 84, 146, 100, 96, 150, 176, 160, 186][o[0]], lie = [.5, -.4, .7, -.5, .35, -.12, -.6, .5, -.3, .6][o[0]], go = (a, b) => clamp((t - a) / (b - a), 0, 1);
        const m = go(.48, .76), a = go(.76, .96), b = go(.96, 1.12), d = go(1.12 + (o[0] % 5) * .01, 1.25);
        if (n === "r" && t > .96) return { up: top + 900 * go(.96, 1.24), spin: TAU * go(.96, 1.24), gone: t > 1.24 };
        return { up: m < 1 ? top * m + hi * 4 * m * (1 - m) : a < 1 ? top + 60 * 4 * a * (1 - a) : b < 1 ? top + 42 * 4 * b * (1 - b) : top * (1 - d * d), dx: m * (1 - d) * 34 + 22 * Math.sin(d * Math.PI), spin: o[1] * TAU * m + lie * m * (1 - d) + .3 * Math.sin((a + b) * Math.PI) * lie };
      },
      pose(T, t, S) { if (t < .2) S.big = 1; if (t > 1.28) { S.blink = (t > 1.72 && t < 1.8) || (t > 1.9 && t < 1.98) ? 1 : 0; S.big = t > 1.5 && t < 1.62 ? 1 : 0; S.sad = t > 1.62; S.high = true; return { high: true }; } },
      draw(T, x, h, S, t) {
        if (t < .2 || t >= 1.28) return false;
        const m = clamp((t - .2) / .28, 0, 1), f = t - .48, w = clamp((t - 1.12) / .16, 0, 1), ww = w * w * (3 - 2 * w), last = this.hits.filter((v) => v <= t).pop(), n = this.hits.indexOf(last), b = f > 0 ? Math.exp(-(t - last) * 9) * Math.cos((t - last) * 34) * [1, .45, .35][n] : 0, seat = on(BASE, -34), to = on(296, 84);
        T.desk(x, h); T.mousePic(x, [on(PAD[0] + 60, 0)[0], on(0, PAD[1] + 50)[1] - (f > 0 ? 90 * Math.max(0, Math.sin(Math.min(1, f / .4) * Math.PI)) : 0)], h);
        if (f > 0 && w < 1) { // the ground cracks, a little further every time
          const g = clamp(f / .08, 0, 1) * (.8 + .12 * n); x.globalAlpha = 1 - w;
          for (const [u, v] of [[-200, 20], [-150, 62], [-20, 78], [110, 74], [200, 40]]) { const q = (k, s) => on(296 + u * k * g - s * v * .12, 84 + v * k * g + s * u * .05), p = path([q(.5, 0), q(.85, 1.6), q(1, -1.4), q(1.28, .4)]); line(x, p, 14); line(x, p, 6, h.lit); }
          x.globalAlpha = 1;
        }
        const s = { ...S, blink: 0, joy: f > .05 && w < .5, big: f < .16 || (t - last < .1) ? 1 : 0, high: false, bored: 0, tuck: true, ear: f > 0 ? T.ear.x - .3 : .7, tail: f > 0 ? .3 : -.5 };
        const c = f < 0 ? [mix(seat[0], to[0], m), mix(seat[1], to[1], m) - 70 * Math.sin(m * Math.PI)] : [mix(to[0], seat[0], ww), mix(to[1], seat[1] + 14, ww) - 22 * Math.sin(ww * Math.PI)];
        T.free(x, h, s, c, 0, 1.08 + b * .2 - ww * .08, .76 - b * .26 + ww * .2, f < 0 ? [[[-104, -44], [-196, -84 - 20 * m], 12], [[108, -44], [190, -90 - 20 * m], -12]] : [[[-100, -26], [-198 + 60 * ww, 24 + 34 * ww], -14], [[104, -26], [188 - 60 * ww, 28 + 34 * ww], 14]]);
        if (T.fly) T.keysPic(x, h);
        return true;
      },
      over(T, x, h, S, t, R, at, mine) { if (T.fly) T.keysPic(x, h); if (t > 1.36 && t < 1.5) T.hatPic(x, h, mine, -330 * (1 - (t - 1.36) / .14)); },
    },
    // X-Strike: two clean cuts. The desk only notices when the sword is back in its sheath
    xstrike: {
      swift: true,
      len: 2.3, must: 1.44,
      gap(t) { const o = clamp((t - .7) / .14, 0, 1), c = clamp((t - 1.14) / .2, 0, 1); return t < 1.14 ? 1 - (1 - o) ** 2 * Math.cos(o * 5) : 1 - c * c * (3 - 2 * c); },
      act(T, t, at) {
        if (at(.2)) { T.lean.v -= 5; T.tail.v += 14; } if (at(.32)) { T.lean.v += 8; T.tail.v -= 14; }
        if (at(.7)) { T.jolt.v = 170; T.ear.v += 10; T.big = .8; }
        if (at(1.34)) { T.knock(1); T.jolt.v = 160; for (const v of [10, 60, 110, 160]) for (const m of [-1, 1]) T.bit("puff", on(250, v), [m * 130, -40], .3, "#fff", .7); }
        if (at(1.4)) T.tape = 6;
        T.cut = t > .5 && t < .7 ? clamp((t - .5) / .1, 0, 1) : 0;
      },
      pose(T, t, S) {
        const g = this.gap(t), rot = (p, side, k = g) => { const o = on(side < 0 ? 0 : DU, 84), a = -side * .15 * k, c = Math.cos(a), s = Math.sin(a), dx = p[0] - o[0], dy = p[1] - o[1]; return [o[0] + dx * c - dy * s, o[1] + dx * s + dy * c]; };
        const k = clamp((t - .58) / .1, 0, 1), press = t > .92 && t < 1.4, w = clamp((t - .92) / .1, 0, 1), key = on(400, 60), split = t >= .7 && g > .004;
        S.armed = t > .06 && t < .5; S.out = t < .5 ? 0 : 40 * (1 - k); S.blink = t > .46 && t < .7 ? 1 : 0; S.high = t < .2 || (t > .5 && t < .92);
        return {
          high: (t > .06 && t < .2) || (t > .46 && t < .92), top: t > .46 && t < .74 ? [112, -196 - S.out * .75] : null, from: [150, -40], nofold: press,
          R: t < .06 ? T.onR() : t < .2 ? null : t < .32 ? on(316, 112) : t < .46 ? on(452, 100) : press ? rot(mix2(key, on(486, 86), w), 1) : t > 1.4 ? key : null,
          L: press ? rot(mix2(on(120, 80), on(34, 92), w), -1) : null,
          edge: split ? [rot([W, A[1] + (W - A[0]) * U[1] / U[0]], 1), rot(on(257, 0), 1), rot(on(257, 0), -1), rot(on(0, 0), -1), [0, A[1]]] : null,
          mouse: (p) => rot([p[0] + 46 * g * (t > .7 ? 1 : 0), p[1]], -1, t > .7 ? g : 0),
          split: split ? (x, desk) => {
            for (const side of [-1, 1]) { const o = on(side < 0 ? 0 : DU, 84), a = on(262, -60), b = on(238, 230), e = side < 0 ? -700 : 1300; x.save(); x.translate(...o); x.rotate(-side * .15 * g); x.translate(-o[0], -o[1]); const c = path([a, b, [e, b[1] + 200], [e, a[1] - 200]], true); x.save(); x.clip(c); desk(); x.restore(); line(x, path([on(257, 0), on(243, DV), [on(243, DV)[0], on(243, DV)[1] + 9]]), LW); x.restore(); }
          } : null,
        };
      },
      over(T, x, h, S, t, R) {
        const sword = (p, d) => { const n = Math.hypot(...d), a = Math.atan2(d[1], d[0]); x.save(); x.translate(...p); x.rotate(a); ink(x, P(`M-34 -8H8V8H-34Z`), "#2b2e38", 5); ink(x, P("M8 -17H18V17H8Z"), "#cfd6de", 5); x.shadowColor = "#5dff45"; x.shadowBlur = 16; ink(x, P(`M20 -8C${n * .5} -15 ${n * .8} -12 ${n} 4C${n * .7} 10 ${n * .4} 9 20 8Z`), "#d9ffd0", 5); x.shadowBlur = 0; line(x, P(`M30 2C${n * .5} -4 ${n * .7} -3 ${n - 24} 3`), 4, "#7dff6a"); x.restore(); };
        if (t > .06 && t < .2) sword(R.p, [-66, -166]); else if (t >= .2 && t < .32) sword([R.p[0] - 4, R.p[1] + 2], [-206, 50]); else if (t >= .32 && t < .46) sword([R.p[0] + 2, R.p[1] + 2], [116, 46]);
        const slash = (a, b, from, w) => { // a cut: it shoots from a to b, thick in the middle, and thins out
          const k = clamp((t - from) / .06, .3, 1), o = 1 - clamp((t - from - .1) / .12, 0, 1); if (t < from || o <= 0) return;
          const e = [mix(a[0], b[0], k), mix(a[1], b[1], k)], dx = e[0] - a[0], dy = e[1] - a[1], l = Math.hypot(dx, dy) || 1, n = [-dy / l * w * o, dx / l * w * o], m = [(a[0] + e[0]) / 2, (a[1] + e[1]) / 2];
          x.save(); x.shadowColor = "#5dff45"; x.shadowBlur = 20; ink(x, P(`M${a[0]} ${a[1]}Q${m[0] + n[0]} ${m[1] + n[1]} ${e[0]} ${e[1]}Q${m[0] - n[0] * .7} ${m[1] - n[1] * .7} ${a[0]} ${a[1]}Z`), "#e6ffdf", 4 * o); x.restore();
        };
        slash([476, 50], [150, 470], .2, 44); slash([96, 90], [530, 440], .32, 44);
        if (t > .68 && t < .82) { const g = (t - .68) / .14, c = [462, 74]; for (const d of [-2.4, -1.57, -.7]) line(x, P(`M${c[0] + Math.cos(d) * (22 + g * 14)} ${c[1] + Math.sin(d) * (22 + g * 14)}L${c[0] + Math.cos(d) * (40 + g * 16)} ${c[1] + Math.sin(d) * (40 + g * 16)}`), 6 * (1 - g), "#fff"); } // click
      },
    },
  };
  const breath = (x, a, b, t) => { // fire from a to b, with licks along its edges
    const d = [b[0] - a[0], b[1] - a[1]], l = Math.hypot(...d) || 1, n = [-d[1] / l, d[0] / l], side = (m, w) => { const r = []; for (let i = 1; i <= 4; i++) for (const [s, k] of [[i / 4 - .12, .72], [i / 4 - .06 + .03 * Math.sin(t * 40 + i), 1.2]]) { const q = w * (s < .6 ? .25 + s : .85 * Math.sqrt(Math.max(0, 1.12 - s) / .52)) * k * (1 + .12 * Math.sin(t * 50 + i * 2 + m)); r.push([a[0] + d[0] * s + n[0] * m * q, a[1] + d[1] * s + n[1] * m * q]); } return r; };
    for (const [w, c] of [[52, INK], [43, "#ff7a1a"], [22, "#ffd23a"]]) { const L = side(1, w), Rr = side(-1, w).reverse(), z = c === INK ? 26 : c === "#ff7a1a" ? 17 : -6, tip = [b[0] + d[0] / l * z, b[1] + d[1] / l * z]; if (c === INK) line(x, path([a, ...L, tip, ...Rr], true), 8); fill(x, path([a, ...L, tip, ...Rr], true), c); }
  };
  const bubble = (x, px, py, z, txt) => {
    x.save(); x.font = "700 40px Rajdhani, Arial"; x.textAlign = "center"; x.textBaseline = "middle"; const w = Math.max(80, 44 + x.measureText(txt).width), b = new Path2D(); x.translate(px, py); x.scale(z, z);
    b.roundRect(0, -32, w, 60, 18); b.moveTo(26, 24); b.lineTo(34, 54); b.lineTo(54, 24); b.closePath(); ink(x, b, "#fff", 5); x.fillStyle = INK; x.fillText(txt, w / 2, -2); x.restore();
  };
  const shades = (x, y, gleam, edge) => { // the ones his cat wears, block by block
    x.save(); x.translate(-42, -84 + y); x.rotate(.02); const B = 13, cells = ["###############", ".#oo###.#oo###.", "..#oo#...#oo#..", "...##.....##..."], p = new Path2D();
    cells.forEach((r, j) => [...r].forEach((c, i) => { if (c !== ".") p.rect((i - 7.5) * B, (j - 1) * B, B + .6, B + .6); })); x.lineJoin = "round"; if (edge) line(x, p, 13, "#8fdcff"); line(x, p, 7, "#14121a"); fill(x, p, "#14121a"); x.fillStyle = "#fff"; cells.forEach((r, j) => [...r].forEach((c, i) => { if (c === "o") x.fillRect((i - 7.5) * B, (j - 1) * B, B + .6, B + .6); }));
    if (gleam > 0 && gleam < 1) { const s = Math.sin(gleam * Math.PI) * 30; x.translate(78, -14); x.rotate(gleam * 1.2); const g = P(`M0 ${-s}L${s * .18} ${-s * .18}L${s} 0L${s * .18} ${s * .18}L0 ${s}L${-s * .18} ${s * .18}L${-s} 0L${-s * .18} ${-s * .18}Z`); ink(x, g, "#fff", 4); } x.restore();
  };
  const ACTS = {
    // a win: two letters into the microphone, and that was that
    mic: {
      len: 4.7,
      act(T, t, at) {
        if (at(.12)) T.dip.v += 200; if (at(.45)) { T.dip.v += 160; T.ear.v += 5; T.big = .5; } if (at(1.05)) { T.lean.v += 5; T.dip.v -= 160; }
        if (at(1.72)) { T.jolt.v = 200; T.hop.v = -380; for (const [u, v, z] of [[404, 104, 1.1], [500, 96, .7], [478, 62, .9]]) T.bit("puff", on(u, v), [(u - 455) * 2, -50 * z], .26 + .1 * z, "#fff", z); }
        if (at(1.86)) T.jolt.v = 70;
        if (at(2.2)) { T.dip.v += 420; T.ear.v += 9; T.tail.v -= 8; for (let i = 0; i < 40; i++) T.bit("paper", [306 + 230 * Math.sin(i * 5.3), 110 + 50 * Math.sin(i * 2.1)], [170 * Math.sin(i * 1.7), -300 - 110 * Math.sin(i * 3.1)], 2.2, [T.hero.lit, "#ffd24a", "#ff6f91", "#fff"][i % 4]); }
        if (at(4.5)) T.bit("puff", on(452, 78), [0, -60], .3, "#fff", 1.3);
        if (at(2.9) || at(3.4)) { T.dip.v += 230; T.ear.v += 4; }
      },
      pose(T, t, S) {
        S.big = (t > .4 && t < .9) ? 1 : 0; S.blink = t > 1.05 && t < 2.1 ? 1 : 0; S.high = t > 1.05 && t < 2.15;
        return { high: S.high, top: S.high ? [204, -84] : null, R: t < 1.05 ? T.at2(26, 6) : t > 2.15 ? T.onKey("e") : null };
      },
      over(T, x, h, S, t, R, at, mine) {
        const mic = (p, a) => { x.save(); x.translate(...p); x.rotate(a); ink(x, P("M-10 -4L-7 62Q0 68 7 62L10 -4Z"), "#3a3d47", 5); const e = new Path2D(); e.arc(0, -16, 19, 0, TAU); ink(x, e, "#c9ced8", 5); line(x, P("M-13 -24L10 -4M-4 -31L15 -13M-15 -10L0 1M6 -31L-15 -14M16 -20L-6 0"), 2.5, "#8b92a0"); ink(x, P("M-18 -4H18V5H-18Z"), h.lit, 4); x.restore(); };
        const hand = [R.p[0] + 4, R.p[1] + 26], land = on(452, 78);
        if (t < 1.05) { const p = at(-4, -22), g = new Path2D(); mic(p, -.75); g.ellipse(p[0] + 40, p[1] + 40, 27, 24, -.5, 0, TAU); ink(x, g, h.mitt || h.skin); } // and the paw round it
        else if (t < 1.42) mic([hand[0], hand[1] + 14], Math.PI + .1 * Math.sin(t * 9));
        else { const m = clamp((t - 1.42) / .3, 0, 1), b = clamp((t - 1.72) / .14, 0, 1), a = [hand[0], hand[1] + 14]; if (t < 4.5) mic([mix(a[0], land[0], m), mix(a[1], land[1], m * m) - 60 * b * (1 - b)], Math.PI + mix(0, -1.75, m) - .2 * b); }
        if (t > .42 && t < 1.3) bubble(x, 60, 66, Math.min(1.25, (t - .42) * 14) * clamp((1.3 - t) / .08, 0, 1), "GG");
        if (t > 1.95) { x.save(); mine(); shades(x, t < 2.2 ? -260 * (1 - ((t - 1.95) / .25) ** 2) : t > 4.45 ? -300 * ((t - 4.45) / .25) ** 2 : 0, (t - 2.5) / .5, h.cowl); x.restore(); }
      },
    },
    // between two games: chin on his paw, off he nods, wakes up with a start, did anyone see that? Then he gives in
    wait: {
      // whistles and looks about -10, chin on his paw 0, nods off 7, flat on his face 11, looks around 12.2, whistles 15, chin 18, asleep 23.
      // One round of it, a short one without the fall, another round, and after 66 seconds he sleeps until somebody wakes him
      len: Infinity, plan: [[-10, 23], [15, 18], [-7, 23]],
      now(t) { this.slow = false; for (const [a, b] of this.plan) { this.slow = a === -7; if (t < b - a) return a + t; t -= b - a; } this.slow = false; return t < .8 ? 23 + t : 23.8 + (t - .8) % 10.4; },
      act(T, t, at) {
        const n = this.now(t), was = n - (T.sc.was ?? 0); const did = (v) => was > 0 && n >= v && T.sc.was < v; const s = T.sc, sl = n > 23, dr = n > 7 && n < 11, y = this.slow; // y: the second time he wakes up slowly, with a yawn and a long stretch
        s.crouch = dr ? 40 * clamp((n - 7) / 3.9, 0, 1) ** 2 - 5 * Math.max(0, Math.sin((n - 7) * 3.2)) : sl ? 26 * clamp((n - 23) / .8, 0, 1) + 3 * Math.sin((n - 23) * 1.9) : 0; s.lean = sl ? .5 * clamp((n - 23) / .8, 0, 1) : dr ? .5 * clamp((n - 7) / 4, 0, 1) : n > 0 && n < 7 || n > 18 && n < 23 ? .34 + .1 * Math.sin(n * .9) : 0;
        if (did(-1.6) || did(4.2) || did(20)) T.bit("puff", T.at2 ? T.at2(-226, -84) : [70, 200], [-70, -14], .8, "#fff", .9); // a sigh, out in the open beside his face
        if (y && did(12.7)) { T.dip.v += 420; T.ear.v += 9; T.bit("drop", T.at2(40, -120), [30, 20], .8, "#9fdcff", .8); } if (y && n > 11 && n < 12.7) T.dip.x = -16 * Math.sin((n - 11) / 1.7 * Math.PI);
        if (!y && did(11)) { T.ear.v += 12; T.tail.v -= 9; T.jolt.v = 300; for (let i = 0; i < 6; i++) T.bit("puff", on(140 + i * 60, 140), [(i - 2.5) * 60, -60], .34, "#fff", 1); }
        if (!y && did(12.2)) { T.jolt.v = 160; T.dip.v -= 720; T.ear.v += 12; } if (!y && did(13.3)) T.bit("drop", [414, 150], [6, 30], .9, "#9fdcff", 1);
        for (const [i, v] of [15.2, 15.7, 16.2, 16.8, 17.2, -8.6, -8.1, -7.6, -7.0].entries()) if (did(v)) { T.dip.v += 40; T.bit("note", [150 - i * 8, 150], [-60 + 20 * Math.sin(i * 2), -90], 1.1, T.hero.lit, .8); }
        s.was = n;
      },
      pose(T, t, S) {
        const n = this.now(t), chin = n >= 0 && n < 11 || n > 18 && n < 23, sl = n > 23; T.idle = 0; S.high = false; S.big = 0;
        S.bored = n < 0 ? .25 : n < 7 ? .45 : n < 11 ? mix(.5, 1, clamp((n - 7) / 2.4, 0, 1)) : n > 18 && n < 23 ? mix(.4, 1, (n - 18) / 5) : 0; S.blink = sl || n > 9.4 && n < 12.2 || n > 15 && n < 17.7 || n > -8.8 && n < -6.4 ? 1 : S.blink; S.shy = n >= 12.2 && n < 14.9; S.peer = n > 13.6 && n < 14.3; S.shut = S.asleep = sl || n > 9.4 && n < 12.2; T.look.x = 1;
        if (this.slow && n >= 11 && n < 15) { const w = n < 12.7; S.shy = S.peer = false; S.blink = w ? 1 : 0; S.shut = w; S.asleep = false; S.big = w ? 1 : 0; S.bored = w ? 0 : .3; S.high = S.highL = w; return { high: w, highL: w, top: [178, -104 - 10 * Math.sin((n - 11) * 1.85)], topL: [-206, -92 - 10 * Math.sin((n - 11) * 1.85)], R: w ? null : on(400, 48) }; }
        return { high: false, plain: chin, R: chin ? T.at2(104, 58) : sl ? T.at2(-10, 28) : on(400, 48), L: sl ? T.at2(-70, 34) : null };
      },
      draw(T, x, h, S, t) { const n = this.now(t); if (n < 11 || n >= 12.2 || this.slow) return false; T.lie(x, h, S, .3 + (n - 11) * .9, true); return true; },
      over(T, x, h, S, t) {
        const n = this.now(t); if (n >= 0 && n < 11 || n > 18 && n < 23) { // elbow on the desk, cheek on his paw
          const l = limb(T.at2(116, 58), T.at2(56, -34), 10, 56, 60); ink(x, l.all, h.skin); T.arm(x, l, h); const c = [-9, 9].map((o) => [l.p[0] + o - 6, l.p[1] - 18]); for (const p of c) line(x, path([p, [p[0] - 2, p[1] + 13]]), 5);
        }
        const z = n > 9 && n < 11 ? n - 9 : n > 23.8 ? n - 23.8 : 0; if (!z) return;
        const end = n < 11 ? 2 : 10.4; for (let i = 0; i < 3; i++) { const u = z / 2.4 - i / 3; if (u < 0) continue; const q = u % 1, o = Math.min(1, q * 6, (1 - q) * 4, (end - z) * 6); if (o <= 0) continue; x.save(); x.translate((h.zs ? h.zs[0] - 100 * q : 436 + 104 * q) + 8 * Math.sin(q * 7), (h.zs ? h.zs[1] : 158) - 112 * q); x.rotate(-.12 + .2 * Math.sin(q * 6)); const k = (.55 + .6 * q) * Math.min(1, o); x.scale(k, k); x.font = "700 64px Rajdhani, Arial"; x.textAlign = "center"; x.textBaseline = "middle"; x.lineJoin = "round"; x.lineWidth = 13; x.strokeStyle = INK; x.strokeText("Z", 0, 0); x.fillStyle = "#fff"; x.fillText("Z", 0, 0); x.restore(); }
      },
    },
    // a game is found
    found: {
      len: 1.15,
      act(T, t, at) { if (at(.02)) { T.jolt.v = 260; T.hop.v = -700; T.dip.v -= 620; T.ear.v += 14; T.tail.v += 9; } if (at(.62)) { T.dip.v += 760; T.hop.v = -640; T.jolt.v = 280; T.ear.v += 9; for (const [u, v] of [[60, 20], [330, 10], [480, 20], [180, 150], [440, 155]]) T.bit("puff", on(u, v), [(u - 265) * .5, -60], .34, "#fff", 1.1); } },
      pose(T, t, S) { S.big = t < .6 ? 1 : 0; S.blink = 0; S.bored = 0; S.shy = t < .3; S.high = t < .6; S.highL = S.high; T.idle = 0; return { high: S.high, highL: S.highL, R: t < .6 ? null : on(400, 48) }; },
      over(T, x, h, S, t) { const z = Math.min(1.2, t * 14) * clamp((.95 - t) / .08, 0, 1); if (z > 0) bubble(x, 60, 66, z, "!"); },
    },
    // a loss: the desk had it coming
    flip: {
      len: 4.9,
      act(T, t, at) {
        if (t < .62) T.rage = Math.min(1, t / .5); else if (t < 1.5) T.rage = 1;
        if (at(.62)) { T.ear.v += 14; T.tail.v += 12; for (let i = 0; i < 8; i++) T.bit("puff", on(60 + i * 60, 90), [(i - 3) * 50, 40 - 60 * Math.sin(i)], .4, "#fff", 1.1); for (const [n, k] of Object.keys(T.K).entries()) T.bit("cap", T.onKey(k), [(-20 - 34 * n) * (n % 2 ? .4 : 1), -560 - 170 * Math.sin(n * 2.3)], 1.8, k, 1); T.bit("mouse", on(120, 80), [-70, -560], 1.8, "", 1); }
        if (at(1.2)) T.bit("ting", [86, 74], [0, 0], .5, "#fff", 1);
        for (const v of [1.5, 1.95]) if (at(v)) { T.ear.v -= 5; for (const m of [-1, 1]) T.bit("puff", [m < 0 ? 158 : 424, m < 0 ? 110 : 140], [m * 230, -60], .45, "#fff", 1.2); }
        if (at(2.6)) T.bit("drop", [414, 150], [6, 30], .66, "#9fdcff", 1);
        if (at(3.3)) { T.rage = 0; T.jolt.v = 520; T.hop.v = -760; T.dip.v += 700; T.ear.v += 12; for (let i = 0; i < 9; i++) T.bit("puff", on(50 + i * 54 + 18 * Math.sin(i * 4), 150 + 12 * Math.sin(i * 2.6)), [(i - 4) * 55, -90 - 40 * Math.sin(i * 2)], .36 + .16 * Math.sin(i * 1.9), "#fff", 1 + .45 * Math.sin(i * 3.1)); }
        if (at(3.42)) T.jolt.v = 120;
      },
      pose(T, t, S) { S.sad = t > 3.5; S.shy = t > 3.7 && t < 4.75; S.blink = t > 3.3 && t < 3.75 ? 1 : 0; S.big = t < .62 ? 1 : 0; S.high = false; return t < .62 ? { high: false, L: on(70, 26 - 6 * Math.sin(t * 60)), R: on(462, 26 + 6 * Math.sin(t * 60)) } : { high: t > 3.75, R: on(400, 40), L: null }; },
      draw(T, x, h, S, t) {
        if (t < .62 || t >= 3.3) return false;
        const f = t - .62, s = { ...S, tuck: true, high: false, highL: false, blink: (t > 2.35 && t < 2.43) || (t > 2.55 && t < 2.63) ? 1 : 0, big: t < 1.45 || t > 3.0 ? 1 : 0, sad: t > 2.2, shy: t > 2.45, joy: false, bored: 0, ear: T.ear.x + (t < 1.4 ? .5 : 0), tail: T.tail.x };
        const up = t < 1.45 ? 1 : 1 - clamp((t - 1.45) / .25, 0, 1), pant = t < 2.3 && t > 1.45 ? Math.sin((t - 1.45) * 14) * .025 : 0, shake = t < 1.45 ? Math.sin(t * 90) * 2.5 : 0, look = t > 3.0 ? -.04 : 0;
        const c = on(BASE, 0), fear = clamp((t - 3.05) / .1, 0, 1);
        if (t > 2.5) { const k = clamp((t - 2.5) / .8, 0, 1), e = new Path2D(); e.ellipse(...on(265, 84), 250 * k, 66 * k, .17, 0, TAU); fill(x, e, `rgba(12,10,18,${.32 * k})`); }
        T.free(x, h, s, [c[0] + shake, c[1] + 4], look, 1 - pant - fear * .06, 1 + pant + fear * .02, up > .5 ? [[[-118, -34], [-196, -112 - 6 * Math.sin(t * 40)], -10], [[112, -34], [186, -116 + 6 * Math.sin(t * 40)], 10]] : [[[-118, -20], [-158, 44], 12], [[116, -20], [158, 44], -12]]);
        if (f < .62) { const k = clamp(f / .6, 0, 1), o = on(265, 84), p = [mix(o[0], 86, k) + 30 * Math.sin(k * Math.PI), mix(o[1], 74, 1 - (1 - k) ** 2)]; x.save(); x.translate(...p); x.rotate(-k * 8.5); const z = (1 - k) ** 1.15 * .98 + .02; x.scale(z, z); x.translate(-o[0], -o[1]); T.fly = true; T.desk(x, h); T.fly = false; x.restore(); }
        if (t > 3.12) { const k = (t - 3.12) / .18; x.save(); x.translate(0, -470 * (1 - k * k)); x.rotate(-.05 * (1 - k)); T.desk(x, h); x.restore(); }
        return true;
      },
      over(T, x, h, S, t) { if (t > 3.8 && t < 4.75) bubble(x, 60, 66, Math.min(1.25, (t - 3.8) * 14) * clamp((4.75 - t) / .08, 0, 1), "gg"); },
    },
  };
  const mix2 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t)];

  const HEROES = {
    illidan: {
      ults: ["thehunt", "metamorphosis"],
      skin: "#a895cb", body: LOAF, desk: ["#f1edf8", "#8d7fae"], pad: "#565067", lit: "#7dff6a", ...ARMS,
      back(x, S) {
        if (S.demon) for (const m of [-1, 1]) turn(x, m < 0 ? -96 : 104, -90, m * (.1 + .08 * Math.sin(S.t * 7)), () => { x.scale(m * (m < 0 ? .95 : .78), .9); ink(x, P("M-10 60C20 10 40 -60 120 -112C150 -80 170 -30 168 30C144 6 128 6 112 34C92 14 72 20 60 56C44 44 20 50 -10 60Z"), "#3a2f5e", 7); line(x, P("M4 44C40 0 70 -60 120 -106M112 30C116 -20 118 -60 120 -100M60 52C76 0 96 -50 118 -100"), 5, "#7d6aa8"); }); // the demon's wings
        if (!S.bare) ink(x, P("M80 -170C160 -150 200 -60 186 50L110 60Z"), "#2b2338"); // hair down his back
        turn(x, 22, -186, S.tail * .5 + .1, () => { // the tail: a long wrapped stem, and the hair swept back from it
          ink(x, P("M-10 -34C-22 -60 -2 -84 30 -80C62 -76 84 -52 92 -14C78 -26 70 -28 62 -28C66 -20 66 -12 64 -4C50 -26 32 -32 14 -32Z"), "#2b2338");
          ink(x, P("M-13 12L-11 -34H15L19 12Z"), "#c99b45", 5); line(x, P("M-11 -22L15 -18M-12 -8L16 -4"), 4);
        });
        turn(x, -122, -118, .02 - S.ear + (S.highL ? 1 : 0), () => { ink(x, P("M14 28C-22 14-56 -30-66 -88C-34 -76-2 -48 20 -12Z"), hot("#a895cb")); fill(x, P("M6 12C-18 0-42 -32-50 -66C-28 -54-8 -34 8 -8Z"), hot("#7d69a6")); });
        turn(x, 130, -112, S.ear, () => { ink(x, P("M-18 -22C4 -58 44 -92 92 -106C88 -52 50 6 -4 28Z"), hot("#a895cb")); fill(x, P("M2 -10C20 -40 46 -66 74 -80C66 -44 38 -6 6 12Z"), hot("#7d69a6")); });
      },
      paint(x, l, high) { // his marks
        for (const t of high ? [.35, .68] : [.42, .62]) {
          const e = [[t - .05, -1.1], [t + .10, -.2], [t + .05, .55], [t + .0, .1], [t - .13, -1.1]].map((p) => l.pos(...p)), b = new Path2D();
          b.moveTo(...e[0]); b.quadraticCurveTo(...e[1], ...e[2]); b.quadraticCurveTo(...e[3], ...e[4]); b.closePath(); fill(x, b, "#4fdc52");
        }
      },
      on(x) {
        const edge = "M-160 -60C-150 -104-132 -124-108 -132C-84 -138-58 -132-38 -104C-14 -134 28 -138 60 -124C104 -104 124 -60 128 -10";
        fill(x, P(edge + "L128 60H220V-220H-220V-60Z"), "#2b2338"); line(x, P(edge), 5);
      },
      face(x, S) {
        if (!S.bare) { x.save(); x.clip(LOAF); ink(x, P("M-170 -92C-110 -78 40 -78 156 -112L160 -74C60 -42-90 -40-170 -58Z"), "#241d30", 3); x.restore(); }
        x.shadowColor = "#5dff45"; x.shadowBlur = 14; // what burns behind the blindfold
        for (const e of S.shy ? ["M-100 -66C-96 -84 -70 -84 -64 -68C-68 -54 -94 -54 -100 -66Z", "M-8 -68C-2 -88 30 -88 36 -72C30 -54 0 -52 -8 -68Z"] : ["M-104 -79L-58 -66C-66 -53-90 -55-104 -79Z", "M-12 -65L46 -79C35 -53 3 -49-12 -65Z"]) { x.save(); if (S.blink) { x.translate(0, -66); x.scale(1, .2); x.translate(0, 66); } fill(x, P(e), "#8dff78"); x.restore(); }
        x.shadowBlur = 0;
        if (S.big > .1) { ink(x, P("M-64 -38C-48 -46-20 -46-2 -40C-4 -16-18 -6-34 -6C-50 -6-62 -18-64 -38Z"), "#6b2438", 3); fill(x, P("M-56 -41L-46 -24L-38 -43Z"), "#fff"); }
        else { line(x, P("M-58 -36Q-32 -27-4 -42"), 5.5); ink(x, P("M-48 -32L-40 -18L-33 -31Z"), "#fff", 2.2); }
      },
    },

    thrall: {
      ults: ["earthquake", "sundering"],
      skin: "#86b84a", body: LOAF, desk: ["#f6eee0", "#a07b4c"], pad: "#5b5048", lit: "#59c7ff", ...ARMS,
      back(x, S) {
        turn(x, 22, -194, S.tail * .5, () => { ink(x, P("M-15 10C-17 -4-14 -12-8 -18C-36 -30-28 -66 4 -68C40 -70 46 -30 17 -18C19 -8 19 0 20 12Z"), "#26222b"); line(x, P("M-9 -8L16 -7"), 9, "#3f7fd6"); });
        if (S.tuck) { this.braid(x, S, -146, -70, .5); this.braid(x, S, 152, -84, -.5); }
        turn(x, -140, -96, -S.ear + (S.highL ? 1 : 0), () => { ink(x, P("M10 24C-14 22-42 2-52 -32C-30 -32 2 -26 14 -8Z"), hot("#86b84a")); });
        turn(x, 142, -90 - (S.high ? 8 : 0), S.ear - (S.high ? .6 : 0), () => { ink(x, P("M-14 -20C8 -36 40 -46 68 -46C56 -12 26 16-6 24Z"), hot("#86b84a")); fill(x, P("M-2 -8C12 -20 28 -28 46 -32C36 -12 18 6-2 12Z"), hot("#658f34")); });
      },
      on(x) {
        const edge = "M-160 -84C-140 -128-112 -140-92 -138C-76 -142-60 -136-46 -122C-20 -146 40 -142 78 -126C118 -108 138 -84 150 -40";
        fill(x, P(edge + "L220 -40V-220H-220V-84Z"), "#26222b"); line(x, P(edge), 5);
      },
      face(x, S) {
        x.save(); x.translate(12, -5);
        line(x, P(S.joy ? "M-116 -98Q-94 -118-70 -106M-26 -108Q4 -124 32 -106" : S.shy ? "M-114 -102L-70 -114M-22 -114L32 -102" : "M-118 -106L-68 -90M-26 -90L34 -110"), 12);
        for (const px of [-88, 0]) { if (S.joy) line(x, P(`M${px - 12} -69Q${px} -88 ${px + 12} -69`), 6); else if (S.shy && !S.blink) oops(x, px, -74, 17, ...(S.peer ? [1, 8] : [])); else if (S.blink) line(x, P(`M${px - 9} -72H${px + 9}`), S.shut ? 8 : 5); else { x.fillStyle = INK; x.beginPath(); x.ellipse(px, -74, 12, 13, 0, 0, TAU); x.fill(); x.fillStyle = "#7ad6ff"; x.beginPath(); x.ellipse(px - 2.5, -73, 7, 8.5, 0, 0, TAU); x.fill(); if (S.bored > .02) { x.save(); x.beginPath(); x.rect(px - 16, -92, 32, 6 + S.bored * 13); x.clip(); x.fillStyle = "#6f9c3a"; x.beginPath(); x.ellipse(px, -74, 12, 13, 0, 0, TAU); x.fill(); x.restore(); line(x, P(`M${px - 12} ${-86 + S.bored * 13}H${px + 12}`), 4.5); } } }
        ink(x, P("M-62 -16C-58 4-52 18-44 26C-34 18-26 4-22 -16C-34 -8-50 -8-62 -16Z"), "#26222b", 4); // his small beard
        if (S.big > .1) ink(x, P("M-86 -38C-64 -46-22 -46 2 -40C2 -18-18 -8-42 -8C-66 -8-84 -18-86 -38Z"), "#6b2438", 3);
        else line(x, P(S.sad ? "M-68 -34Q-58 -46-48 -38Q-40 -30-31 -38Q-22 -46-14 -34" : "M-72 -38C-54 -43-28 -43-10 -39"), 5.5);
        for (const [px, r] of [[-74, -.2], [-8, .2]]) turn(x, px, -28, r, () => ink(x, P("M-9 6C-11 -8-6 -20 0 -27C6 -20 11 -8 9 6Q0 11-9 6Z"), "#fff6df", 4));
        x.restore();
      },
      braid(x, S, px, py, r) {
        turn(x, px, py, r + S.tail * .35, () => {
          ink(x, P("M-13 -16C-24 2-22 14-17 20C-25 34-20 46-15 52C-22 66-16 78-11 82C-10 94-4 102 0 106C4 102 10 94 11 82C16 78 22 66 15 52C20 46 25 34 17 20C22 14 24 2 13 -16Z"), "#26222b", 5);
          fill(x, P("M-18 24H18V38H-18Z"), "#3f7fd6"); line(x, P("M-19 23H19M-18 39H18"), 3.5); fill(x, P("M-13 78H13V88H-12Z"), "#3f7fd6");
        });
      },
      top(x, S) { if (S.tuck) return; if (!S.noL) this.braid(x, S, -134, -84, .08); if (!S.high) this.braid(x, S, 134, -84, -.12); }, // (the arm held up hides that one)
      up: [178, -80],
    },

    genji: {
      ults: ["xstrike", "dragonblade"],
      shell: true, skin: "#474d5b", body: LOAF, desk: ["#eff3f1", "#7f9a8c"], pad: "#4c5553", lit: "#7dff6a", ...ARMS, armL: [-104, -34], arm: [80, 60],
      back(x, S) {
        turn(x, 78, -168, .5 + S.tail * .12, () => { // his sword on his back, the cloth on it always in some wind
          const w = (o) => Math.sin(S.t * 5 + o) * 7 + S.tail * 50;
          for (const [o, y] of [[0, 0], [1.4, 22]]) { const a = w(o), b = w(o + 1.3) * 1.5; ink(x, P(`M6 ${-46 + y * .4}C40 ${-66 + y + a} 58 ${-10 + y + a} 96 ${-34 + y + b}L92 ${-12 + y + b}C58 ${14 + y + a} 38 ${-36 + y + a} 6 ${-28 + y * .4}Z`), "#3f4f6a", 5); }
          if (S.armed) return; // (he has it in his hand)
          if (S.out) { x.translate(0, -S.out); x.shadowColor = "#5dff45"; x.shadowBlur = 14; ink(x, P("M-7 -14H7V90H-7Z"), "#d9ffd0", 4); x.shadowBlur = 0; }
          ink(x, P("M-11 20V-92Q0 -100 11 -92V20Z"), "#2b2e38"); line(x, P("M-7 -84L7 -72M-7 -66L7 -54M-7 -48L7 -36"), 4, "#7b8496");
          ink(x, P("M-24 -26H24V-14H-24Z"), "#cfd6de", 5);
        });
        turn(x, -130, -126, -S.ear + (S.highL ? 1 : 0), () => ink(x, P("M12 26L-30 -44L24 -16Z"), hot("#cfd6de")));
      },
      on(x) {
        fill(x, P("M-220 -220H220V-108C100 -78 20 -66 -50 -52C-90 -62-140 -80-220 -104Z"), "#f3f5f8"); // the helmet
        ink(x, P("M-104 -56C-102 -26-88 -2-52 20C-12 0 22 -22 40 -66Z"), "#e3e7ed", 5); line(x, P("M-52 -40V16"), 4.5); // the plate, down to a point
        fill(x, P("M-76 -210H-26C-30 -170-38 -136-52 -112C-66 -136-74 -170-76 -210Z"), "#c3ccd6"); line(x, P("M-76 -210C-74 -170-66 -136-52 -112C-38 -136-30 -170-26 -210"), 4.5);
      },
      paint(x, l, high) { // dark arm, white guard, dark glove
        const [a, b] = high ? [.22, .68] : [.42, .82], c = path([l.pos(a, -1.3), l.pos((a + b) / 2, -1.3), l.pos(b, -1.3), l.pos(b, 1.3), l.pos((a + b) / 2, 1.3), l.pos(a, 1.3)], true);
        fill(x, c, "#f3f5f8"); line(x, path([l.pos(a, -1.3), l.pos(a, 1.3)]), 4.5); line(x, path([l.pos(b, -1.3), l.pos(b, 1.3)]), 4.5);
        line(x, path([l.pos(a + .13, 0), l.pos(b - .12, 0)]), 8, "#7dea68");
      },
      face(x, S) {
        x.save(); x.clip(LOAF);
        ink(x, P("M-170 -120C-124 -100-82 -86-52 -76C-10 -88 74 -106 164 -126L164 -76C100 -60 20 -48-52 -30C-92 -44-136 -58-170 -68Z"), "#1c1f27", 3);
        const mad = S.rage > .5; x.shadowColor = mad ? "#ff3b20" : "#5dff45"; x.shadowBlur = 14; line(x, P("M-140 -88C-112 -76-78 -64-52 -55C-6 -66 58 -78 114 -92"), S.blink ? 5 : 11 - S.bored * 4 + (mad ? 3 : 0), mad ? "#ffb3a0" : "#9dff86"); x.shadowBlur = 0; x.restore();
        turn(x, 122, -132, S.ear, () => ink(x, P("M-18 24L26 -40L16 34Z"), hot("#cfd6de")));
      },
    },
    auriel: {
      ults: ["resurrect", "crystalaegis"],
      cowl: true,
      mitt: "#d9a441",
      skin: "#fffaf0", body: LOAF, desk: ["#fbf6ea", "#c9a24a"], pad: "#5c5a6e", lit: "#6fe3ff", ...ARMS,
      back(x, S) { // wings of light: long soft ribbons
        for (const m of [-1, 1]) for (const [b, l] of [[1.0, 104], [.42, 136]]) { x.save(); x.translate(m < 0 ? -84 : 104, -108); x.scale(m, 1); x.rotate(b + m * S.tail * .3 + Math.sin(S.t * 2.2 + b * 5) * .05); ink(x, P(`M-18 30C-30 ${-l * .3} -26 ${-l * .75} 12 ${-l}C6 ${-l * .7} 22 ${-l * .4} 18 30Z`), "#8fe6ff", 5); fill(x, P(`M-9 16C-17 ${-l * .3} -15 ${-l * .6} 3 ${-l * .82}C-2 ${-l * .6} 8 ${-l * .35} 5 16Z`), "#dff8ff"); x.restore(); }
        ink(x, P("M-30 -176C-18 -204 6 -218 34 -214C26 -204 26 -190 30 -176Z"), "#fffaf0"); // the hood's tip
      },
      on(x) { hood(x, "#e8dcc6"); },
      paint(x, l, high) { glove(x, l, high, "#d9a441"); guard(x, l, high, "#f3cf72", "#6fe3ff"); },
      face(x, S) { voidFace(x, "#dfae4b"); glow(x, "#6fe3ff", () => { for (const px of [-72, -2]) line(x, P(S.dead ? `M${px - 11} -95L${px + 11} -73M${px + 11} -95L${px - 11} -73` : S.blink ? `M${px - 12} -84H${px + 12}` : S.shy ? `M${px - 11} -86a11 12 0 1 0 22 0a11 12 0 1 0 -22 0` : S.big > .1 ? `M${px - 10} -94L${px + 10} -84L${px - 10} -74` : `M${px - 13} -80Q${px} ${-98 + S.bored * 14} ${px + 13} -80`), 8, "#c9f5ff"); }); },
    },

    tyrael: {
      ults: ["judgment", "sanctification"],
      cowl: true, plate: true,
      mitt: "#9b7a58",
      skin: "#f4f1ec", body: LOAF, desk: ["#eef1f6", "#8d9bb3"], pad: "#525a6b", lit: "#5cc8ff", ...ARMS, fold: [22, 44, 48], up: [184, -94],
      back(x, S) { // broad wings, blade by blade
        for (const m of [-1, 1]) for (const [b, l] of [[1.3, 104], [.92, 142], [.5, 150]]) turn(x, m < 0 ? -88 : 104, -104, m * (b + S.tail * .25 + Math.sin(S.t * 2 + b * 3) * .035), () => { ink(x, P(`M-17 24L-15 ${-l * .55}L0 ${-l}L15 ${-l * .55}L17 24Z`), "#58c4f5", 5); fill(x, P(`M-5 16L-4 ${-l * .5}L0 ${-l * .76}L5 ${-l * .5}L6 16Z`), "#d4f3ff"); });
      },
      on(x) { hood(x, "#d5cdc2"); },
      paint(x, l, high) { glove(x, l, high, "#9b7a58"); guard(x, l, high, "#cfd5de", "#5cc8ff"); },
      face(x, S) { voidFace(x, "#b9bec9"); glow(x, "#5cc8ff", () => { for (const e of S.calm ? ["M-90 -80Q-72 -98 -54 -80", "M-20 -80Q0 -98 20 -80"] : S.shy ? ["M-88 -80L-54 -94", "M-18 -96L18 -82"] : ["M-90 -94L-54 -80", "M-20 -80L20 -96"]) { x.save(); if (S.blink || S.bored > .5) { x.translate(0, -84); x.scale(1, S.shut ? .5 : .15); x.translate(0, 84); } line(x, P(e), 9, "#c4ecff"); x.restore(); } if (S.shy) line(x, P("M-60 -48Q-50 -58 -40 -48T-18 -48"), 7, "#c4ecff"); else if (S.big > .1) line(x, P("M-60 -46H-14"), 8, "#c4ecff"); }); },
      top(x, S) { // heavy plates on his shoulders
        pad2(x, S, () => { ink(x, P("M-46 20C-54 -14 -28 -46 6 -46C44 -44 62 -10 52 22C24 33 -18 35 -46 20Z"), "#cfd5de"); line(x, P("M-34 8C-30 -14 -14 -28 6 -28C28 -28 40 -12 40 10"), 6, "#e0ad45"); });
      },
    },

    zuljin: {
      ults: ["tazdingo", "guillotine"],
      skin: "#93b23e", body: LOAF, desk: ["#f3ead6", "#94674a"], pad: "#574a44", lit: "#ff9a4d", ...ARMS,
      back(x, S) {
        turn(x, 20, -166, S.tail * .3 + .04, () => { if (S.crop) { x.translate(0, 40); x.scale(1, Math.max(.02, 1 - S.crop)); x.translate(0, -40); } return ink(x, P("M-104 44C-112 12 -90 2 -90 -12C-76 -6 -66 -16 -62 -34C-48 -26 -38 -38 -30 -56C-14 -48 -2 -58 10 -74C28 -70 56 -78 90 -100C78 -74 90 -58 78 -42C100 -38 102 -14 90 6C106 20 106 40 98 58Z"), "#eceaf2"); });
        turn(x, -130, -96, -S.ear + (S.highL ? 1 : 0), () => { ink(x, P("M12 26C-20 26-56 -4-78 -52C-40 -54-4 -38 18 -12Z"), hot("#93b23e")); fill(x, P("M2 14C-20 10-42 -12-56 -36C-32 -34-10 -22 6 -6Z"), hot("#6f8a2c")); });
        turn(x, 136, -92 - (S.high ? 10 : 0), S.ear - (S.high ? .35 : 0), () => { ink(x, P("M-16 -24C12 -50 56 -68 100 -70C86 -26 46 12 -4 26Z"), hot("#93b23e")); fill(x, P("M2 -10C24 -30 50 -44 76 -50C60 -24 34 0 6 10Z"), hot("#6f8a2c")); line(x, P("M52 -10a9 9 0 1 0 12 -10"), 4.5, "#e0b04c"); });
      },
      on(x) { const e = "M-170 -96C-140 -138-116 -146-92 -134C-78 -152-54 -150-40 -128C-20 -152 10 -150 24 -130C56 -148 96 -130 108 -104C126 -100 142 -84 156 -52"; fill(x, P(e + "L220 -52V-220H-220V-96Z"), "#eceaf2"); line(x, P(e), 5); },
      face(x, S) {
        line(x, P(S.shy ? "M-110 -112L-66 -124M-18 -124L32 -112" : "M-112 -112L-66 -94M-22 -94L32 -114"), 11);
        for (const px of [-86, 4]) lid(x, px, -80, S, "#ff5a3c", "#789630");
        ink(x, P("M-90 -50C-74 -58-54 -60-40 -58C-20 -60 6 -62 26 -54C28 -20 16 8 6 30L-6 18L-20 58L-38 34L-54 62L-64 24L-78 34C-88 8-94 -20-90 -50Z"), "#6a3a9c", 5); line(x, P("M-58 -36C-60 -16-58 0-56 14M-18 -36C-14 -16-16 2-20 18"), 4, "#4d2877"); // the cloth over his mouth
        ink(x, P("M-54 -84C-62 -60-66 -40-56 -34C-46 -30-32 -32-28 -42C-26 -56-30 -72-34 -84Z"), hot("#a6c44c"), 4); fill(x, P("M-51 -90H-37V-78H-52Z"), hot("#93b23e")); // the nose
        for (const m of [-1, 1]) turn(x, m < 0 ? -84 : 16, -20, 0, () => ink(x, P(m < 0 ? "M18 -12C4 6-22 8-34 -10C-40 -22-38 -38-30 -46C-28 -30-18 -20 14 -26Z" : "M-18 -12C-4 6 24 8 38 -10C44 -22 42 -40 34 -48C32 -30 20 -20-14 -26Z"), "#fff6df", 4.5));
      },
    },

    tyrande: {
      ults: ["starfall", "shadowstalk"],
      mitt: "#2a7f68",
      skin: "#c58ad0", body: LOAF, desk: ["#eef6f6", "#8fb4bb"], pad: "#4f636b", lit: "#8ff0ff", ...ARMS, up: [176, -92],
      back(x, S) {
        ink(x, P("M-30 -176C-120 -190 -186 -110 -178 40L-100 60ZM40 -186C150 -190 214 -90 196 56L110 60Z"), "#1f6b57");
        ink(x, P("M-8 -178C-34 -204 -8 -236 30 -228C64 -222 70 -190 46 -174Z"), "#1f6b57");
        turn(x, -134, -92, .05 - S.ear + (S.highL ? 1 : 0), () => { ink(x, P("M12 22C-22 28-62 10-88 -30C-48 -34 -4 -28 16 -12Z"), hot("#c58ad0")); });
        turn(x, 136, -92 - (S.high ? 14 : 0), S.ear - (S.high ? .35 : 0), () => { ink(x, P("M-16 -22C20 -46 72 -62 122 -60C96 -20 50 14 -4 24Z"), hot("#c58ad0")); fill(x, P("M2 -8C30 -28 62 -40 94 -44C70 -20 38 2 6 10Z"), hot("#9d63aa")); });
      },
      on(x) { const e = "M-170 -20C-160 -70-150 -118-116 -132C-80 -146-54 -138-40 -118C-10 -150 60 -148 98 -112C126 -86 138 -40 140 20"; fill(x, P(e + "L220 20V-220H-220V-20Z"), "#1f6b57"); line(x, P(e), 5); line(x, P("M-86 -176C-70 -164-54 -146-44 -124M40 -186C10 -170-16 -150-34 -124"), 4, "#134a3c"); },
      paint(x, l, high) { glove(x, l, high, "#2a7f68"); guard(x, l, high, "#dfe7ee", "#8ff0ff"); }, // silver bracers
      face(x, S) {
        ink(x, P("M-152 -108C-110 -100-72 -104-40 -112C0 -108 70 -112 128 -128L130 -116C74 -100 6 -94-40 -98C-74 -92-112 -88-150 -96Z"), "#dfe7ee", 3); // the silver band, and its moon
        ink(x, P("M-34 -132C-56 -130-62 -100-38 -94C-24 -92-14 -100-14 -108C-30 -102-44 -114-34 -132Z"), "#f4f8fb", 3.5);
        for (const [px, w] of [[-92, 17], [6, 21]]) { if (S.shy && !S.blink) oops(x, px, -64); else if (S.blink) line(x, P(`M${px - w} -62Q${px} -54 ${px + w} -62`), S.shut ? 8 : 5); else { x.save(); x.translate(px, S.up ? -74 : -64); x.scale(1, S.up ? 1.25 : 1 - S.bored * .5); fill(x, P(`M${-w - 5} -4C${-w * .4} -17 ${w * .5} -17 ${w + 4} -6C${w * .6} 13 ${-w * .6} 13 ${-w - 5} -4Z`), INK); x.shadowColor = "#a4f6ff"; x.shadowBlur = 10; fill(x, P(`M${-w + 1} -3C${-w * .3} -11 ${w * .4} -11 ${w - 1} -4C${w * .5} 8 ${-w * .5} 8 ${-w + 1} -3Z`), "#d8fbff"); x.restore(); line(x, P(px < 0 ? `M${px - w - 3} -70L${px - w - 14} -79` : `M${px + w + 2} -72L${px + w + 14} -81`), 5); } }
        line(x, P("M-104 -44L-96 -26M28 -46L20 -28"), 7, "#8d4d9c"); // her marks
        if (!S.high) turn(x, 136, -108, -.06 + S.tail * .3, () => ink(x, P("M-17 -14C-30 18 -28 62 0 104C16 74 32 30 17 -14Z"), "#1f6b57", 5));
        if (S.big > .1) ink(x, P("M-58 -34C-46 -40-32 -40-20 -36C-22 -16-30 -8-39 -8C-50 -8-57 -18-58 -34Z"), "#6b2438", 3); else line(x, P(S.sad ? "M-54 -24Q-46 -34-39 -28Q-32 -22-24 -30" : "M-52 -30Q-38 -23-24 -33"), 5.5);
      },
    },

    guldan: {
      ults: ["horrify", "rainofdestruction"],
      mitt: "#7d9b45",
      cool: true, skin: "#6a4b38", body: LOAF, desk: ["#e9e4d6", "#6d5a47"], pad: "#4a4640", lit: "#9dff4f", ...ARMS, up: [174, -78],
      back(x, S) { // the spikes on his back, one with a skull
        for (const [px, a, l] of [[118, 1.0, 96], [74, .55, 92], [-84, -.55, 78]]) turn(x, px, -138, a + S.tail * .08, () => { ink(x, P(`M-19 34C-20 0 -14 ${-l * .6} ${a > 0 ? -10 : 10} ${-l}C12 ${-l * .6} 20 0 19 34Z`), "#d8cba8"); line(x, P(`M-16 -14L14 -20M-15 -30L11 -36`), 5, "#7a4a34"); });
        turn(x, 14, -196, S.tail * .2, () => { ink(x, P("M-22 30V8C-34 0-34 -30 0 -32C34 -30 34 0 22 8V30Z"), "#ece2c4", 5); fill(x, P("M-20 -12a8 9 0 1 0 16 0a8 9 0 1 0 -16 0M4 -12a8 9 0 1 0 16 0a8 9 0 1 0 -16 0"), INK); fill(x, P("M-14 -10a3 3.5 0 1 0 6 0a3 3.5 0 1 0 -6 0M9 -10a3 3.5 0 1 0 6 0a3 3.5 0 1 0 -6 0"), "#9dff4f"); });
      },
      on(x) { line(x, P("M-60 -184C-54 -160-48 -136-42 -112M44 -186C76 -160 102 -124 112 -84"), 4, "#4c3426"); },
      paint(x, l, high) { glove(x, l, high, hot("#7d9b45")); const t = high ? .5 : .54; line(x, path([l.pos(t, -1.2), l.pos(t, 1.2)]), 15); line(x, path([l.pos(t, -1.2), l.pos(t, 1.2)]), 8, "#d9ad4f"); },
      face(x, S) {
        const o = P("M-122 -30C-136 -80-118 -118-88 -114C-66 -112-52 -106-42 -96C-24 -116 22 -118 44 -88C60 -62 58 -34 40 -18C0 -8-90 -6-122 -30Z"); fill(x, o, hot("#7d9b45")); line(x, o, 5.5);
        line(x, P(S.shy ? "M-110 -84L-68 -96M-22 -96L24 -84" : "M-112 -88L-66 -72M-26 -72L28 -90"), 11);
        if (S.shy && !S.blink) for (const px of [-86, 0]) oops(x, px, -60, 17); else glow(x, "#7dff2f", () => { for (const px of [-86, 0]) { x.beginPath(); x.ellipse(px, -58, 13, S.blink ? 1.5 : 10 - S.bored * 5, 0, 0, TAU); x.fillStyle = "#b8ff72"; x.fill(); } });
        ink(x, P("M-104 -30C-90 -16-70 -22-44 -24C-20 -22 4 -16 20 -32C26 10 0 46-20 76C-26 62-32 58-38 52C-44 66-52 72-60 84C-86 48-110 14-104 -30Z"), "#d9d6d0", 5); line(x, P("M-62 14C-60 30-58 40-58 50M-22 12C-22 26-24 36-26 44"), 4, "#a9a59e");
        if (S.big > .1) ink(x, P("M-72 -28C-54 -34-30 -34-12 -30C-14 -10-26 -2-42 -2C-58 -2-70 -12-72 -28Z"), "#6b2438", 3); else line(x, P("M-70 -24Q-42 -32-14 -26"), 5);
        for (const [px, r] of [[-74, -.2], [-10, .2]]) turn(x, px, -20, r, () => ink(x, P("M-7 5C-8 -7-5 -16 0 -22C5 -16 8 -7 7 5Z"), "#fff6df", 3.5));
      },
    },

    samuro: {
      ults: ["bladestorm", "illusionmaster"],
      skin: "#80ad38", body: LOAF, desk: ["#fbeee4", "#a8402f"], pad: "#5a4843", lit: "#ff7a4a", ...ARMS, up: [178, -80],
      back(x, S) { // his banner, and the white tail
        turn(x, 112, -120, .12 + S.tail * .06, () => { ink(x, P("M-6 60V-116H6V60Z"), "#8a5a3a", 5); const w = Math.sin(S.t * 3) * 5 + S.tail * 40; ink(x, P(`M8 -108C30 ${-116 + w} 48 ${-100 - w} 72 ${-108 + w}V${-26 + w}C48 ${-14 - w} 30 ${-34 + w} 8 -24Z`), "#d4402c", 5); fill(x, P(`M26 ${-84 + w * .3}L42 ${-66 - w * .3}L56 ${-86 + w * .5}L50 ${-48 + w * .3}L40 ${-56}L28 ${-46 + w * .3}Z`), "#ffb45a"); });
        turn(x, 8, -186, S.tail * .5 + .05, () => { ink(x, P("M-9 -26C-26 -40-22 -62 2 -66C40 -72 78 -52 94 2C82 -8 74 -10 66 -8C70 2 70 12 66 24C54 -6 36 -22 14 -24Z"), "#f1eff0"); ink(x, P("M-12 12L-10 -28H14L17 12Z"), "#d4402c", 5); line(x, P("M-10 -10L15 -7"), 4); });
        turn(x, -138, -92, -S.ear + (S.highL ? 1 : 0), () => ink(x, P("M10 24C-14 22-46 0-62 -38C-34 -38 2 -28 16 -8Z"), hot("#80ad38")));
        turn(x, 142, -90 - (S.high ? 8 : 0), S.ear - (S.high ? .5 : 0), () => { ink(x, P("M-14 -20C8 -38 42 -50 74 -52C60 -14 28 16-6 24Z"), hot("#80ad38")); fill(x, P("M-2 -8C14 -22 30 -32 52 -37C40 -14 20 6-2 12Z"), hot("#5e8426")); });
      },
      on() {},
      paint(x, l, high) { for (const o of [-.95, -.32, .32, .95]) { const c = l.pos(high ? .5 : .62, o), d = (q, k) => { x.beginPath(); x.arc(c[0], c[1], q, 0, TAU); x.fillStyle = k; x.fill(); }; d(15, INK); d(10.5, "#d4402c"); } },
      face(x, S) {
        for (const px of [-86, 2]) lid(x, px, -88, S, "#ff6a3c", "#688f2b");
        x.save(); if (S.dizzy || S.shy) x.translate(0, -20); ink(x, P("M-60 -106C-84 -118-112 -124-140 -148C-134 -122-108 -100-64 -92Z"), "#f1eff0", 4); ink(x, P("M-26 -106C0 -120 30 -126 64 -152C56 -124 26 -100-22 -92Z"), "#f1eff0", 4); x.restore(); // the wild brows
        ink(x, P("M-112 -44C-92 -56-62 -60-40 -56C-16 -60 10 -58 28 -46C34 -4 10 38-14 74C-24 60-30 56-38 50C-46 62-54 70-64 80C-92 40-116 0-112 -44Z"), "#f1eff0", 5); line(x, P("M-62 2C-62 18-60 30-58 42M-18 0C-18 16-22 28-26 38"), 4, "#c4bfc4");
        if (S.big > .1) ink(x, P("M-74 -44C-56 -52-28 -52-8 -46C-10 -26-24 -16-42 -16C-60 -16-72 -26-74 -44Z"), "#6b2438", 3); else line(x, P("M-72 -38Q-42 -48-10 -40"), 5);
        for (const [px, r] of [[-78, -.2], [-4, .2]]) turn(x, px, -34, r, () => ink(x, P("M-8 6C-10 -8-6 -20 0 -27C6 -20 10 -8 8 6Z"), "#fff6df", 4));
      },
    },

    lucio: {
      ults: ["highfive", "soundbarrier"],
      mitt: "#2f4fa3",
      skin: "#8f5f42", body: LOAF, desk: ["#eefbe8", "#e3b41f"], pad: "#41525e", lit: "#7dff5a", ...ARMS,
      back(x, S) { // the bunch of locs, each with a gold end
        for (const [a, l] of [[1.35, 92], [.95, 104], [-.55, 60], [.5, 92], [.05, 72]]) turn(x, 22, -184, a + S.tail * .6 + Math.sin(S.t * 2.4 + a * 3) * .02, () => { const b = P(`M0 10C-4 ${-l * .4} 0 ${-l * .7} 10 ${-l}`); line(x, b, 35); line(x, b, 22, "#4a332a"); const e = P(`M5 ${-l * .84}L10 ${-l}`); line(x, e, 22, "#f2c230"); });
        turn(x, 20, -190, S.tail * .3, () => ink(x, P("M-26 12Q0 -14 30 10L28 -8Q2 -30-26 -6Z"), "#66e04a", 5));
      },
      on(x) { const e = "M-170 -96C-140 -132-116 -138-92 -132C-50 -124 30 -134 76 -118C112 -104 134 -76 146 -36"; fill(x, P(e + "L220 -36V-220H-220V-96Z"), "#4a332a"); line(x, P(e), 5); line(x, P("M-96 -134C-84 -154-66 -172-40 -188M-40 -130C-30 -152-16 -172 0 -188M20 -130C24 -150 26 -170 24 -188M80 -118C76 -144 62 -168 46 -184"), 4, "#2c1d18"); },
      paint(x, l, high) { glove(x, l, high, "#2f4fa3"); const t = high ? .5 : .54; line(x, path([l.pos(t, -1.2), l.pos(t, 1.2)]), 15); line(x, path([l.pos(t, -1.2), l.pos(t, 1.2)]), 8, "#f2c230"); },
      face(x, S) {
        x.save(); x.clip(LOAF); ink(x, P("M-170 -96C-110 -86 40 -88 160 -112L160 -96C60 -74-90 -72-170 -84Z"), "#2f4fa3", 3); x.restore();
        const g = P("M-128 -100C-84 -92 0 -94 56 -104C62 -84 54 -58 34 -54C6 -50-14 -54-30 -66C-44 -54-74 -52-100 -56C-122 -60-130 -80-128 -100Z"); ink(x, g, "#8df04a", 5); x.save(); x.clip(g); fill(x, P("M-110 -110L-90 -110L-112 -40H-130ZM0 -110L24 -110L0 -40H-24Z"), "#c9ff9a"); for (const px of [-86, 6]) { if (S.blink) line(x, P(`M${px - 9} -75H${px + 9}`), S.shut ? 8 : 5, "#1d4a1c"); else { x.fillStyle = "#1d4a1c"; x.beginPath(); x.ellipse(px, -76, 8, 10 - S.bored * 5, 0, 0, TAU); x.fill(); } } x.restore();
        if (S.big > .1) { ink(x, P("M-78 -36C-54 -28-24 -30-2 -42C-2 -16-20 -2-42 -2C-62 -2-76 -16-78 -36Z"), "#6b2438", 3); } else { const m = P("M-74 -36C-50 -26-24 -28-6 -42C-8 -20-24 -10-42 -10C-58 -10-70 -20-74 -36Z"); if (S.sad) line(x, P("M-72 -20Q-60 -34-48 -26Q-38 -18-28 -28Q-20 -36-10 -26"), 5.5); else if (S.bored > .4) line(x, P("M-70 -28Q-42 -20-12 -34"), 5.5); else ink(x, m, "#fff", 4); }
      },
      top(x, S) { if (!S.high) turn(x, 132, -86, 0, () => { ink(x, P("M-20 0a20 25 0 1 0 40 0a20 25 0 1 0 -40 0"), "#f2c230", 5); fill(x, P("M-9 0a9 12 0 1 0 18 0a9 12 0 1 0 -18 0"), "#2f4fa3"); }); },
    },

    stitches: {
      ults: ["gorge", "putridbile"],
      maw: true, zs: [240, 122],
      skin: "#b7c3a6", body: LOAF, desk: ["#e9ddcd", "#8a5a48"], pad: "#574a48", lit: "#b6ff4a", ...ARMS,
      back(x, S) { // the extra arm on his back, with the hook
        turn(x, 96, -128, .5 + S.tail * .35, () => {
          const a = P("M0 26C6 -6 2 -34 6 -58"); line(x, a, 48); line(x, a, 36, hot("#b7c3a6")); line(x, P("M-10 -14L12 -20M-10 -5L13 -11"), 4, "#6b4a56");
          turn(x, 8, -66, -.25, () => { line(x, P("M10 34L-4 -44"), 21); line(x, P("M10 34L-4 -44"), 10, "#8b5c3a"); ink(x, P("M-14 -34C-34 -54 -34 -84 -2 -94C24 -100 50 -84 50 -58C50 -44 40 -34 28 -32C34 -48 32 -66 12 -68C-6 -70 -10 -56 6 -40Z"), "#cfd4d8", 6); });
          const f = new Path2D(); f.ellipse(8, -64, 22, 18, -.2, 0, TAU); ink(x, f, hot("#b7c3a6"), 5.5); line(x, P("M2 -76V-66M12 -77V-66"), 4);
        });
      },
      on(x) { // the patches he is sewn from
        fill(x, P("M20 -220C6 -170 34 -140 62 -120C100 -104 130 -100 220 -110V-220Z"), "#cf9d9a"); const s = P("M20 -200C6 -168 34 -140 62 -122C96 -106 124 -104 170 -106"); line(x, s, 5);
        line(x, P("M8 -176L32 -172M14 -154L38 -160M34 -134L52 -152M62 -112L72 -134M92 -98L96 -122M120 -94L121 -118"), 4.5);
        fill(x, P("M150 10C120 -4 104 14 108 36L112 80H200V10Z"), "#93a384");
      },
      face(x, S) {
        lid(x, -84, -82, S, "#ffe04a", "#93a384"); // one eye is a good deal bigger than the other
        if (S.shy || S.dizzy || S.joy || S.blink) lid(x, 2, -86, S, "#ffe04a", "#93a384"); else { for (const [r, c, d] of [[23, INK, 0], [17.5, "#fff3b0", 0], [7, INK, -5]]) { x.beginPath(); x.arc(2 + d, -86 + (d ? 1 : 0), r, 0, TAU); x.fillStyle = c; x.fill(); } if (S.bored > .02) { x.save(); x.beginPath(); x.rect(-26, -114, 58, 8 + S.bored * 28); x.clip(); x.fillStyle = "#93a384"; x.beginPath(); x.arc(2, -86, 21, 0, TAU); x.fill(); x.restore(); line(x, P(`M-20 ${-106 + S.bored * 28}H24`), 5); } }
        line(x, P(S.shy || S.sad ? "M-108 -110L-72 -122M-22 -130L26 -122" : "M-110 -116L-66 -106M-24 -122L30 -134"), 10);
        if (S.shut) { const c = P(S.asleep ? `M-104 -30Q-84 ${-20 + 2 * Math.sin(S.t * 2)} -60 -28T-14 -30` : `M-112 -30Q-86 ${-18 + (S.asleep ? 2 * Math.sin(S.t * 2) : 7 * Math.sin(S.t * 26))} -58 -28T4 -28T30 -34`); line(x, c, 6.5); ink(x, P("M-74 -26L-68 -8L-60 -26Z"), "#f4e6b4", 4); return; }
        const m = S.maw ? P("M-128 -58C-84 -74 0 -76 46 -64C56 -6 20 34 -40 34C-104 34 -134 -4 -128 -58Z") : S.big > .1 ? P("M-122 -50C-84 -62 -10 -64 38 -56C44 -20 14 18 -40 18C-94 18 -124 -14 -122 -50Z") : S.sad || S.shy ? P("M-108 -18C-90 -46 0 -50 26 -26C10 -14 -84 -6 -108 -18Z") : P("M-122 -48C-80 -34 -4 -36 38 -58C40 -22 6 2 -40 2C-88 2 -118 -18 -122 -48Z");
        ink(x, m, "#5a2233", 5.5); x.save(); x.clip(m); const o = S.maw ? -10 : S.big > .1 ? 0 : S.sad || S.shy ? 18 : 10;
        for (const [px, w, l] of [[-104, 11, 20], [-74, 9, 14], [-36, 12, 22], [6, 9, 15], [26, 8, 18]]) ink(x, P(`M${px - w} ${-66 + o}H${px + w}L${px + 2} ${-46 + o + l * .6}Z`), "#f4e6b4", 4);
        for (const [px, w, l] of [[-90, 9, 17], [-54, 12, 20], [-12, 10, 15]]) ink(x, P(`M${px - w} 26H${px + w}L${px - 2} ${(S.maw ? 20 : S.big > .1 ? 4 : -6) - l * .7}Z`), "#f4e6b4", 4);
        x.restore(); line(x, m, 5.5);
      },
      top(x, S) { if (!S.joy && !S.highL) line(x, P("M-140 -52C-134 -30 -128 -14 -132 8M-150 -36L-124 -40M-146 -18L-120 -18M-146 0L-120 4"), 4.5); },
      up: [178, -70],
    },
    ana: {
      ults: ["nanoboost", "eyeofhorus"],
      mitt: "#3d4354",
      shell: true, skin: "#2c3a63", body: LOAF, desk: ["#f1ece2", "#c9974a"], pad: "#4d5568", lit: "#6fc4ff", ...ARMS,
      back(x, S) { // her rifle, over the shoulder
        turn(x, 122, -96, .46 + S.tail * .06, () => { if (S.cut) return; const b = new Path2D(); b.roundRect(-10, -146, 20, 150, 5); ink(x, b, "#4b5163"); const m = new Path2D(); m.roundRect(-15, -160, 30, 38, 6); ink(x, m, "#6a7288"); const c = new Path2D(); c.roundRect(14, -92, 22, 62, 9); ink(x, c, "#eef2f7"); fill(x, P("M18 -72H32V-46H18Z"), "#59b4ff"); });
      },
      on(x) { hood(x, "#1b2646"); fill(x, P("M-260 24C-120 6 60 10 260 12V110H-260Z"), "#3f8fe8"); line(x, P("M-200 24C-90 4 60 8 220 14"), 5); line(x, P("M12 -200C30 -190 44 -176 52 -160"), 8, "#3f8fe8"); },
      paint(x, l, high) { glove(x, l, high, "#3d4354"); guard(x, l, high, "#eef2f7", "#59b4ff"); },
      face(x, S) {
        const o = P("M-124 -40C-134 -112-92 -152-36 -150C22 -148 56 -108 50 -44C46 -16 14 4 -36 4C-88 4 -118 -10 -124 -40Z"); ink(x, o, "#3f8fe8", 7);
        x.save(); x.translate(-37, -66); x.scale(.86, .86); x.translate(37, 72); ink(x, o, hot("#b9835c"), 5.5); x.clip(o);
        ink(x, P("M-24 -170C-10 -128 -34 -84 -88 -58C-104 -50 -120 -48 -140 -52V-170Z"), "#eef0f4", 5); line(x, P("M-60 -146C-62 -112 -84 -84 -120 -68"), 4, "#b9c0cf"); x.restore();
        ink(x, P("M-112 -74C-104 -82 -76 -84 -66 -74C-64 -56 -76 -46 -90 -46C-104 -46 -114 -58 -112 -74Z"), "#26304f", 5); line(x, P("M-66 -76L-16 -110"), 5); // the patch
        lid(x, 8, -72, S, "#7a4a2c", "#94663f"); if (!S.dizzy) line(x, P(S.shy || S.sad ? "M-14 -104L30 -94" : "M-14 -92L32 -102"), 9, S.shy || S.sad ? INK : "#f4f5f8"); if (!(S.shy || S.sad)) line(x, P("M-14 -98L32 -108"), 3);
        line(x, P("M10 -50C8 -38 12 -30 20 -28M20 -50C24 -42 30 -40 36 -44"), 4.5, "#26304f"); // the mark under her eye
        say(x, S, -40, -26, 18, "M-58 -28Q-38 -20 -20 -32");
      },
      up: [176, -80],
    },
    zarya: {
      ults: ["expulsionzone", "gravitonsurge"],
      plate: true, shell: true, skin: "#f3c6a0", mitt: "#6f7a92", body: LOAF, desk: ["#f3f4f8", "#5f7fb0"], pad: "#4b5470", lit: "#ff6fd0", ...ARMS,
      on(x) {
        const e = P("M-132 -122C-104 -142 -60 -136 -36 -140C10 -150 60 -140 82 -112C94 -100 118 -98 170 -104"); fill(x, P("M-132 -122C-104 -142 -60 -136 -36 -140C10 -150 60 -140 82 -112C94 -100 118 -98 220 -104V-220H-220V-122Z"), "#f08ab8"); line(x, e, 4.5);
        fill(x, P("M-260 -30C-100 -40 80 -36 260 -26V110H-260Z"), "#3c78c0"); line(x, P("M-66 -26V70M26 -24V70"), 4, "#26508a"); // the blue armour, and the white collar on it
        const c = P("M-220 -46C-120 -54 -80 -48 -40 -47C10 -48 80 -52 220 -38L220 -18C80 -34 10 -28 -40 -27C-80 -28 -120 -34 -220 -24Z"); ink(x, c, "#eef1f6", 5); fill(x, P("M-52 -49H-26V-25H-52Z"), "#ff6fd0"); line(x, P("M-54 -48V-27M-24 -48V-27"), 4);
      },
      paint(x, l, high) {
        glove(x, l, high, "#6f7a92"); const t = high ? .5 : .54; line(x, path([l.pos(t, -1.2), l.pos(t, 1.2)]), 20); line(x, path([l.pos(t, -1.2), l.pos(t, 1.2)]), 11, "#3c78c0");
        if (!high && l.p[0] < 245) { const p = l.pos(.27, 0); x.font = "700 30px Rajdhani, Arial"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillStyle = "#5a4a5e"; x.fillText("512", p[0] - 1, p[1]); }
      },
      face(x, S) {
        turn(x, 122, -96, -.1, () => { const e = new Path2D(); e.ellipse(0, 0, 17, 22, .1, 0, TAU); ink(x, e, hot("#f3c6a0"), 5.5); line(x, P("M-4 -10C8 -10 8 4 0 8"), 4, "#c98d68"); });
        turn(x, 0, -156, S.tail * .12, () => { // the pink hair, up and back
          if (S.pull) { x.translate(0, 26); x.transform(1 + .12 * S.pull, 0, S.pull, 1 + .1 * S.pull, 0, 0); x.translate(0, -26); }
          ink(x, P("M-110 22C-138 0 -132 -30 -108 -38C-112 -58 -98 -72 -78 -74C-34 -78 20 -84 78 -112C78 -96 72 -86 64 -78C88 -78 112 -84 134 -92C128 -74 118 -62 106 -54C122 -50 138 -50 156 -54C142 -22 112 0 82 10C66 -2 50 -4 40 6C26 -6 6 -6 -6 8C-22 -4 -40 -2 -52 12C-68 2 -92 6 -110 26Z"), "#ff5fb4");
          line(x, P("M-94 -36C-60 -58 -10 -56 38 -76M-70 -8C-40 -36 10 -34 74 -56M10 -6C40 -18 80 -26 112 -36"), 4.5, "#c93a8a"); line(x, P("M-104 -30C-80 -52 -40 -58 -10 -62"), 6, "#ff9ad2");
        });
        brow(x, S, [-112, -122, -68, -109], [-24, -109, 28, -124], 12, "#a83a72");
        lid(x, -86, -91, S, "#58d6b4", "#d69a74"); lid(x, 4, -92, S, "#58d6b4", "#d69a74");
        line(x, P("M24 -136L46 -110M46 -134L26 -113"), 5, "#c9786a"); // the scar over her eye
        say(x, S, -40, -66, 21, "M-62 -66Q-38 -54 -14 -73"); if (!(S.big > .1 || S.sad || S.shy || S.joy)) line(x, P("M-16 -78Q-8 -73 -10 -66"), 4.5);
      },
      top(x, S) { // the white plate her arm comes out of
        turn(x, S.high ? 118 : 122, S.high ? -34 : -40, tilt(S), () => { ink(x, P("M-44 26C-50 -14 -24 -40 6 -38C36 -36 52 -10 46 22C20 34 -18 36 -44 26Z"), "#eef1f6"); line(x, P("M-24 8C-20 -10 -6 -20 10 -18C24 -16 32 -4 32 8"), 8, "#3c78c0"); });
      },
      up: [182, -88],
    },
    valla: {
      ults: ["rainofvengeance", "strafe"],
      mitt: "#5b3a30",
      shell: true, skin: "#c4232f", body: LOAF, desk: ["#efe6e2", "#7c2430"], pad: "#4a3a40", lit: "#ff6a4a", ...ARMS,
      back(x, S) { // the crossbow, and three plates on each shoulder
        turn(x, 118, -128, .5 + S.tail * .06, () => { if (S.cut) return; ink(x, P("M-9 40V-84H9V40Z"), "#6b4630"); const b = P("M-62 -34C-46 -74 -22 -84 0 -84C22 -84 46 -74 62 -34"); line(x, b, 20); line(x, b, 10, "#c3cad4"); line(x, P("M-62 -34L0 -14L62 -34"), 3.5, "#e9edf2"); ink(x, P("M-7 -88L0 -114L7 -88Z"), "#ff6a4a", 4.5); });
        for (const m of [-1, 1]) { x.save(); x.translate(m < 0 ? -146 : 152, -40); x.scale(m, 1); x.rotate(m < 0 ? (S.highL ? -.3 : 0) : S.high ? -.25 : 0); for (const [y, l, c] of [[34, 74, "#98a2b2"], [10, 72, "#b4bdca"], [-16, 62, "#d3d9e1"]]) ink(x, P(`M-24 ${y + 26}C-26 ${y - 22} 10 ${y - 44} ${l - 22} ${y - 30}L${l + 8} ${y - 34}L${l - 4} ${y - 6}C${l - 8} ${y + 12} 20 ${y + 24} -24 ${y + 26}Z`), c); x.restore(); }
      },
      on(x) { hood(x, "#7f1420"); line(x, P("M20 -186C60 -170 92 -136 104 -96"), 5, "#e8545c"); line(x, P("M-20 -196C6 -178 22 -160 26 -146"), 4, "#7f1420"); fill(x, P("M-260 24C-120 6 60 10 260 14V110H-260Z"), "#8f1722"); line(x, P("M-200 24C-90 4 60 10 220 16"), 5); },
      paint(x, l, high) { glove(x, l, high, "#5b3a30"); guard(x, l, high, "#c3cad4", "#ff4a3a"); },
      face(x, S) {
        const o = P("M-38 -168C10 -150 52 -108 48 -46C44 -14 6 4 -38 4C-86 4 -122 -14 -124 -46C-126 -104 -86 -148 -38 -168Z"); ink(x, o, hot("#f0c8ae"), 9); x.save(); x.clip(o);
        fill(x, P("M-140 -180H70V-70C20 -84 -90 -84 -140 -66Z"), "#5c2430"); // the hood's shadow falls over her eyes
        ink(x, P("M54 -120C36 -92 40 -50 26 -4L70 10V-120ZM-128 -90C-112 -70 -112 -30 -104 0L-140 6V-90Z"), "#26222b", 5); x.restore(); line(x, o, 5, "#e8545c");
        if (S.dizzy || S.shy && !S.blink) { lid(x, -84, -84, S, "#ffb14a", "#5c2430"); lid(x, 2, -86, S, "#ffb14a", "#5c2430"); }
        else glow(x, "#ff4a1f", () => { for (const [px, m] of [[-84, 1], [2, -1]]) { if (S.joy) line(x, P(`M${px - 13} -78Q${px} -98 ${px + 13} -78`), 7, "#ffb14a"); else if (S.blink) line(x, P(`M${px - 13} -84H${px + 13}`), S.shut ? 8 : 5, "#ffb14a"); else { x.save(); x.translate(px, -84); x.scale(m, 1 - S.bored * .5); fill(x, P(S.sad ? "M-18 0C-10 -8 6 -14 18 -14C18 2 6 10 -4 10C-12 10 -18 6 -18 0Z" : "M-20 -14C-8 -10 8 -4 19 4C12 12 -2 14 -10 8C-16 4 -20 -6 -20 -14Z"), "#ffb14a"); x.restore(); } } });
        if (S.big > .1) say(x, S, -40, -34, 17, ""); else if (S.sad || S.shy || S.joy) say(x, S, -40, -32, 17, ""); else { ink(x, P("M-60 -32C-52 -42 -44 -42 -40 -38C-36 -42 -28 -42 -20 -34C-28 -22 -50 -20 -60 -32Z"), "#b5303c", 4); line(x, P("M-58 -32Q-40 -28 -22 -33"), 3.5); }
      },
      up: [178, -80],
    },
    tychus: {
      ults: ["commandeerodin", "drakkenlaserdrill"],
      mitt: "#59616e",
      shell: true, skin: "#2f5fc0", body: LOAF, desk: ["#e8ecf2", "#5a6270"], pad: "#414a58", lit: "#ffb43f", ...ARMS,
      back(x, S) { // the marine's shoulders, as wide as a door
        for (const m of [-1, 1]) { x.save(); x.translate(m < 0 ? -166 : 172, -46); x.rotate(m < 0 ? (S.highL ? .25 : 0) : S.high ? -.2 : 0); const s = new Path2D(); s.ellipse(0, 0, m < 0 ? 66 : 60, 78, m * .25, 0, TAU); ink(x, s, hot("#5a8ce8"));
          const r = new Path2D(); r.ellipse(m * -8, 4, 44, 56, m * .25, 0, TAU); line(x, r, 5, "#2f5fc0"); const p = new Path2D(); p.ellipse(0, 0, 50, 62, m * .25, m < 0 ? 3.4 : 4.9, m < 0 ? 4.5 : 6); line(x, p, 8, "#a9c6ff");
          if (m < 0) { x.rotate(-.12); x.font = "700 33px Rajdhani, Arial"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillStyle = "#fff"; x.fillText("435", -33, 2); } x.restore(); }
      },
      on(x, S) { line(x, P("M30 -190C76 -170 104 -134 112 -86"), 5, "#1d3f86"); line(x, P("M-86 -166C-50 -184 -10 -184 20 -178"), 8, "#7fa6f2"); fill(x, P("M-260 16C-120 4 60 6 260 8V100H-260Z"), "#23488f"); line(x, P("M-200 16C-90 4 60 6 220 8"), 5); },
      paint(x, l, high) { glove(x, l, high, "#59616e"); guard(x, l, high, "#7fa6f2", "#ffd257"); },
      face(x, S) {
        const o = P("M-132 -40C-140 -104-100 -146-38 -146C26 -146 64 -108 56 -40C52 -12 14 0 -38 0C-90 0 -126 -10 -132 -40Z"); ink(x, o, "#e0a63a", 7);
        x.save(); x.translate(-38, -68); x.scale(.86, .84); x.translate(38, 73); ink(x, o, hot("#e0ab85"), 6); x.clip(o); fill(x, P("M-150 -48C-116 -34 -100 -56 -74 -54C-50 -52 -30 -54 -4 -56C20 -58 40 -40 70 -52V20H-150Z"), "#8a8480"); fill(x, P("M-150 -160H70V-122C20 -136 -90 -138 -150 -116Z"), "#5b5450"); line(x, P("M-140 -118C-90 -136 20 -134 66 -122"), 4.5); x.restore();
        brow(x, S, [-114, -98, -66, -86], [-26, -86, 28, -100], 13, "#3b3634"); lid(x, -84, -68, S, "#8fb6d8", "#b98560"); lid(x, 2, -70, S, "#8fb6d8", "#b98560");
        line(x, P("M-50 -56Q-60 -48 -46 -46"), 4.5); say(x, S, -30, -28, 24, "M-62 -26Q-34 -22 -4 -32");
      },
      top(x, S) { // the cigar never goes out
        const a = S.sad ? .5 : S.joy || S.big > .1 ? -.35 : -.04 + .06 * Math.sin(S.t * 1.7); turn(x, -58, S.big > .1 ? -22 : -25, a, () => { const c = new Path2D(); c.roundRect(-62, -9, 66, 18, 7); ink(x, c, "#8b5a34", 5.5); fill(x, P("M-16 -7H-8V7H-16Z"), "#e0b24a"); x.save(); x.shadowColor = "#ff7a1f"; x.shadowBlur = 12; fill(x, P("M-61 -7H-49V7H-61Z"), "#ff8a2e"); x.restore(); });
        const px = -58 - 58 * Math.cos(a), py = -25 - 58 * Math.sin(a) - 13, w = []; for (let i = 0; i < 16; i++) w.push([px - i * 1.7 + Math.sin(i * .55 - S.t * 2.6) * i * .85, py - i * 5.2]); const p = path(w); line(x, p, 14); line(x, p, 6.5, "#f3f3f6"); // one curl of smoke
      },
      up: [180, -76],
    },
    brightwing: {
      ults: ["blinkheal", "emeraldwind"],
      mitt: "#a05aa8",
      skin: "#6fd3b4", body: LOAF, desk: ["#f4f0fb", "#7d5bb0"], pad: "#4d4668", lit: "#ff8ad8", ...ARMS,
      back(x, S) { // butterfly wings
        const flap = S.tail * .25 + Math.sin(S.t * 2.6) * .05;
        turn(x, -110, -70, -flap + (S.highL ? .5 : 0), () => { ink(x, P("M10 20C-40 -10 -80 -70 -78 -128C-40 -132 6 -90 26 -40Z"), "#3a55c8"); fill(x, P("M-4 -4C-34 -28 -58 -66 -62 -106C-36 -104 -6 -70 8 -34Z"), "#5fb8ff"); ink(x, P("M10 6C-30 0 -72 6 -92 36C-70 60 -20 58 14 40Z"), "#8a3fb8"); for (const [a, b, r] of [[-72, 34, 7], [-58, 46, 5]]) { x.beginPath(); x.arc(a, b, r, 0, TAU); x.fillStyle = "#fff"; x.fill(); } });
        turn(x, 124, -80, flap - (S.high ? .5 : 0), () => { x.scale(.9, .94); ink(x, P("M-14 24C20 -30 60 -90 116 -112C130 -60 96 0 30 40Z"), "#b03ab0"); fill(x, P("M8 6C34 -34 64 -70 100 -88C104 -54 78 -10 32 18Z"), "#ff6fd0"); ink(x, P("M0 14C40 4 86 12 104 44C78 66 30 62 -4 46Z"), "#3a55c8"); for (const [a, b, r] of [[84, 40, 7], [68, 50, 5]]) { x.beginPath(); x.arc(a, b, r, 0, TAU); x.fillStyle = "#fff"; x.fill(); } });
        for (const [px, a] of [[-76, -.62], [62, .56]]) turn(x, px, -164, a + (px < 0 ? -S.ear : S.ear) + S.tail * .1, () => { x.scale(1.15, 1.12); ink(x, P("M-13 18C-26 -14 -22 -62 10 -94C28 -64 26 -14 12 18Z"), "#ff5a4a"); line(x, P("M0 14C-2 -14 2 -44 8 -66M-1 -8L-14 -22M0 -26L15 -40M1 -28L-13 -42"), 4.5, "#7c1f33"); });
      },
      on(x) { fill(x, P("M-200 -34C-120 0 0 0 70 -36C90 -20 100 40 100 80H-200Z"), "#f3ecc2"); line(x, P("M60 -26C84 -8 92 20 92 60"), 4, "#49a78b"); for (const [a, b, r] of [[96, -112, 9], [116, -84, 6], [74, -138, 6]]) { x.beginPath(); x.arc(a, b, r, 0, TAU); x.fillStyle = "#4fb596"; x.fill(); } },
      paint(x, l, high) { glove(x, l, high, "#a05aa8"); },
      face(x, S) {
        ink(x, P("M-34 -168C-30 -192 -20 -214 -8 -226C-2 -206 2 -184 0 -166Z"), "#8ff0dc", 5); line(x, P("M-28 -182L-6 -186M-23 -198L-8 -200"), 4, "#4fb596");
        for (const [px, m] of [[-94, -1], [14, 1]]) {
          if (S.shy || S.dizzy || S.joy || S.blink) { if (S.blink && !S.joy) line(x, P(`M${px - 17} -88Q${px} -78 ${px + 17} -88`), 6); else lid(x, px, -82, S, "#ffb52e", "#4fb596"); continue; }
          const e = new Path2D(); e.ellipse(px, -84, 21, 23, m * .12, 0, TAU); ink(x, e, "#ffc23a", 5.5); x.save(); x.clip(e); const p = new Path2D(); p.ellipse(px - 5, -82, 7, 17, 0, 0, TAU); fill(x, p, INK); const w = new Path2D(); w.arc(px - 9, -91, 4.5, 0, TAU); fill(x, w, "#fff"); if (S.bored > .02) { x.fillStyle = "#4fb596"; x.fillRect(px - 30, -112, 60, 8 + S.bored * 34); x.restore(); line(x, P(`M${px - 21} ${-104 + S.bored * 34}H${px + 21}`), 5); } else x.restore();
        }
        for (const px of [-52, -32]) { x.beginPath(); x.ellipse(px, -58, 3.4, 2.6, 0, 0, TAU); x.fillStyle = INK; x.fill(); }
        if (S.sad || S.shy) return line(x, P("M-90 -26Q-66 -44 -42 -32Q-18 -20 6 -36"), 6);
        const m = S.big > .1 ? P("M-116 -46C-80 -32 -6 -32 36 -50C30 0 0 20 -42 20C-86 20 -112 -4 -116 -46Z") : P("M-118 -46C-80 -30 -6 -30 38 -50C26 -14 -2 -4 -42 -4C-82 -4 -106 -16 -118 -46Z"); ink(x, m, "#6b2438", 5.5);
        const k = S.big > .1 ? 1 : .5 + .5 * Math.sin(S.t * 1.8), g = P(`M-34 -12C-60 -8 -92 -18 -112 -10C-134 -2 -138 ${18 + 8 * k} -122 ${26 + 6 * k}C-112 ${28 + 6 * k} -108 ${18 + 4 * k} -114 ${14 + 3 * k}C-116 4 -92 6 -74 8C-54 10 -36 6 -28 -2Z`); ink(x, g, "#c564c0", 5); // the tongue, never where it should be
      },
      up: [178, -80],
    },
    varian: {
      ults: ["colossussmash", "taunt", "twinbladesoffury"],
      mitt: "#4a5f9e",
      shell: true, skin: "#e9b48f", body: LOAF, desk: ["#f4eee0", "#2f4a8f"], pad: "#4c4a58", lit: "#ffd24a", plate: true, ...ARMS,
      back(x, S) {
        turn(x, 26, -168, S.tail * .3, () => { ink(x, P("M-34 20C-44 -8 -40 -36 -20 -66C-14 -50 -8 -44 0 -42C6 -60 22 -74 44 -78C36 -62 36 -54 42 -46C62 -56 84 -54 104 -40C84 -38 76 -28 74 -18C90 -14 100 -2 104 14C70 6 40 18 20 34Z"), "#5a3423"); line(x, P("M-14 -34C-14 -16 -8 0 2 10M38 -40C26 -28 20 -14 18 4M66 -16C50 -14 38 -6 32 8"), 4, "#3a2016"); });
        if (!S.drawn) turn(x, 134, -104, .5 + S.tail * .05, () => { const g = new Path2D(); g.roundRect(-10, -92, 20, 76, 6); ink(x, g, hot("#6b3f28")); line(x, P("M-7 -70L7 -78M-7 -54L7 -62"), 4, "#3a2016"); const k = new Path2D(); k.arc(0, -98, 16, 0, TAU); ink(x, k, hot("#e0ad45")); ink(x, P("M-52 -30C-34 -44 34 -44 52 -30L44 -6H-44Z"), hot("#e0ad45")); const c = new Path2D(); c.arc(0, -22, 9, 0, TAU); ink(x, c, "#6fb7ff", 4); }); // Shalamayne, on his back
        turn(x, -168, -48, S.highL ? -.3 : 0, () => { // the eagle on his shoulder
          ink(x, P("M58 70L54 -58C30 -88 -10 -92 -34 -72C-52 -58 -64 -40 -92 -26C-104 -18 -106 4 -94 20C-84 8 -72 4 -58 8C-60 26 -56 48 -44 70Z"), hot("#3f58a8")); fill(x, P("M-92 -24C-76 -30 -64 -40 -56 -48C-48 -34 -48 -8 -58 6C-72 4 -84 8 -93 17C-103 2 -102 -16 -92 -24Z"), hot("#e0ad45")); line(x, P("M-56 -48C-48 -34 -48 -8 -58 6"), 4.5);
          line(x, P("M-32 -52C-14 -66 8 -64 26 -46M-24 0C-8 -20 14 -22 32 -8M-26 34C-8 18 14 18 34 32"), 8, "#7f9be8"); ink(x, P("M-44 -40L-14 -44L-24 -28Z"), "#ffe27a", 4);
        });
      },
      on(x) {
        const e = "M-170 -70C-150 -92 -140 -116 -124 -128C-104 -146 -76 -142 -58 -122C-48 -138 -30 -146 -12 -142C14 -140 44 -130 68 -108C92 -84 100 -44 96 -10"; fill(x, P(e + "L220 0V-220H-220V-70Z"), "#5a3423"); line(x, P(e), 5); line(x, P("M-62 -178C-66 -160 -64 -140 -58 -124M0 -186C-6 -172 -10 -156 -12 -144M60 -162C84 -138 106 -96 114 -40"), 4, "#3a2016");
        fill(x, P("M-260 -34C-150 -30 -90 -14 -40 6C10 -14 80 -30 260 -26V110H-260Z"), "#3f58a8"); line(x, P("M-220 -34C-150 -30 -90 -14 -40 6C10 -14 80 -30 220 -26"), 17); line(x, P("M-220 -34C-150 -30 -90 -14 -40 6C10 -14 80 -30 220 -26"), 9, "#e0ad45");
      },
      paint(x, l, high) { glove(x, l, high, "#4a5f9e"); guard(x, l, high, "#e0ad45", "#3f58a8"); },
      face(x, S) {
        brow(x, S, [-114, -106, -66, -92], [-24, -92, 32, -110], 13, "#3a2016");
        lid(x, -86, -76, S, "#6fb7ff", "#c98d68"); lid(x, 4, -78, S, "#6fb7ff", "#c98d68");
        line(x, P("M-28 -112L-58 -52M-74 -62L-8 -58"), 5, "#c0604e"); // the two scars
        line(x, P("M-46 -72Q-58 -58 -42 -56"), 4.5, "#a5694a"); say(x, S, -40, -44, 20, "M-58 -42Q-40 -38 -20 -46");
        ink(x, P("M-128 -134C-112 -138 -102 -126 -104 -108C-106 -86 -118 -66 -146 -56C-134 -80 -136 -108 -128 -134Z"), "#5a3423", 5); ink(x, P("M40 -132C62 -124 74 -104 70 -82C66 -58 58 -44 66 -22C40 -34 32 -58 40 -82C44 -100 46 -114 40 -132Z"), "#5a3423", 5); // loose on both sides
      },
      top(x, S) { // the lion's shoulder
        turn(x, S.high ? 120 : 124, S.high ? -34 : -40, tilt(S), () => { ink(x, P("M-48 28C-56 -16 -28 -46 8 -44C42 -40 58 -10 50 26C22 38 -18 40 -48 28Z"), hot("#3f58a8")); line(x, P("M-34 14C-38 -12 -18 -30 8 -28C32 -26 42 -6 38 14"), 9, hot("#e0ad45")); const c = new Path2D(); c.arc(4, 8, 11, 0, TAU); ink(x, c, hot("#ffd76a"), 4.5); });
      },
      up: [182, -88],
    },
    malfurion: {
      ults: ["tranquility", "twilightdream"],
      mitt: "#8a5f3c",
      side: true, skin: "#b488c8", body: LOAF, desk: ["#eef3e2", "#7a5a3a"], pad: "#4c5a48", lit: "#5affc0", ...ARMS,
      back(x, S) { // the antlers
        for (const m of [-1, 1]) { x.save(); x.translate(m < 0 ? -92 : 88, -128); x.scale(m * (m < 0 ? 1.16 : 1.02), .98); x.rotate(S.ear * .15 + .3); const c = P("M-6 30C30 26 74 14 88 -28C98 -62 86 -92 58 -108"), n = P("M44 12C62 22 88 26 112 18M86 -24C100 -34 116 -40 134 -40M90 -64C104 -78 116 -88 122 -104M62 0C52 -20 46 -36 48 -56"); line(x, c, 35); line(x, n, 25); line(x, c, 23, "#cdb084"); line(x, n, 13, "#cdb084"); line(x, P("M10 24C42 18 72 2 80 -34"), 4.5, "#94764c"); x.restore(); }
        turn(x, -138, -84, .05 - S.ear + (S.highL ? 1 : 0), () => ink(x, P("M12 22C-22 28-62 10-88 -30C-48 -34 -4 -28 16 -12Z"), hot("#b488c8")));
        turn(x, 140, -78 - (S.high ? 16 : 0), S.ear - (S.high ? .35 : 0), () => { ink(x, P("M-16 -22C20 -46 64 -58 98 -54C80 -18 50 14 -4 24Z"), hot("#b488c8")); fill(x, P("M2 -8C30 -28 52 -38 76 -40C60 -18 34 2 6 10Z"), hot("#8a5fa0")); });
      },
      on(x) { const e = "M-170 -60C-150 -84 -138 -118 -110 -132C-84 -142 -60 -136 -42 -116C-16 -140 40 -146 82 -118C116 -92 132 -50 134 10"; fill(x, P(e + "L220 20V-220H-220V-60Z"), "#2f9a7f"); line(x, P(e), 5); line(x, P("M-84 -174C-66 -160 -50 -142 -44 -122M36 -186C10 -170 -14 -150 -34 -126M80 -168C104 -140 118 -100 122 -60"), 4, "#1f6b57"); },
      paint(x, l, high) { glove(x, l, high, "#8a5f3c"); const t = high ? .5 : .54; line(x, path([l.pos(t, -1.2), l.pos(t, 1.2)]), 17); line(x, path([l.pos(t, -1.2), l.pos(t, 1.2)]), 9, "#e4d3ae"); },
      face(x, S) {
        if (S.shy && !S.blink) for (const px of [-88, 2]) oops(x, px, -76); else glow(x, "#3dffb0", () => { for (const px of [-88, 2]) { if (S.joy) line(x, P(`M${px - 13} -70Q${px} -90 ${px + 13} -70`), 7, "#a8ffdf"); else { x.beginPath(); x.ellipse(px, -76, 14, S.blink ? 1.6 : 9.5 - S.bored * 5, 0, 0, TAU); x.fillStyle = "#a8ffdf"; x.fill(); } } });
        line(x, P("M-44 -86Q-58 -62 -40 -60"), 4.5, "#7d5592");
        for (const [a, b] of S.shy || S.sad ? [["M-66 -106C-88 -108 -112 -100 -150 -74", 1], ["M-20 -106C6 -110 34 -104 92 -84", 1]] : [["M-64 -90C-86 -104 -112 -112 -156 -104", 1], ["M-24 -90C0 -106 34 -116 96 -110", 1]]) { line(x, P(a), 19); line(x, P(a), 10, "#45c4a2"); }
        ink(x, P("M-112 -44C-96 -58 -70 -56 -42 -50C-14 -58 14 -60 32 -46C42 -14 28 18 4 42C-2 36 -6 34 -12 40C-22 50 -30 60 -42 72C-50 60 -58 52 -68 42C-76 40 -82 42 -88 46C-108 22 -122 -10 -112 -44Z"), "#45c4a2"); line(x, P("M-76 -24C-80 0 -76 16 -70 30M-40 -14C-42 10 -42 30 -42 50M-4 -24C2 0 -2 16 -8 28"), 4.5, "#1f7a62");
        if (S.big > .1) ink(x, P("M-60 -40C-50 -46 -30 -46 -20 -40C-20 -22 -30 -14 -40 -14C-52 -14 -60 -24 -60 -40Z"), "#6b2438", 4.5); else line(x, P(S.sad || S.shy ? "M-58 -30Q-48 -42 -40 -34Q-32 -26 -22 -36" : "M-60 -36Q-40 -26 -20 -38"), 5.5);
      },
      up: [178, -84],
    },
    raynor: {
      ults: ["hyperion", "raynorsraider"],
      mitt: "#333b46",
      shell: true, skin: "#434d5a", body: LOAF, desk: ["#e9edf1", "#3e4753"], pad: "#424a55", lit: "#59c7ff", ...ARMS,
      lamp(x, px, py, r) { const a = new Path2D(); a.arc(px, py, r, 0, TAU); ink(x, a, "#9fb0c2", 5.5); glow(x, "#39b8ff", () => { const b = new Path2D(); b.arc(px, py, r * .62, 0, TAU); fill(x, b, "#8fe2ff"); }); const c = new Path2D(); c.arc(px - r * .15, py - r * .15, r * .24, 0, TAU); fill(x, c, "#fff"); },
      back(x, S) { // his rifle, and shoulders like doors with the Raiders' skull
        turn(x, 92, -122, .3 + S.tail * .05, () => { const b = new Path2D(); b.roundRect(-13, -118, 26, 130, 5); ink(x, b, "#8b95a3"); const m = new Path2D(); m.roundRect(-18, -80, 36, 60, 6); ink(x, m, "#5a6675"); fill(x, P("M-10 -68H10V-60H-10ZM-10 -52H10V-44H-10Z"), "#59c7ff"); });
        for (const m of [-1, 1]) { x.save(); x.translate(m < 0 ? -168 : 164, -52); x.rotate(m < 0 ? (S.highL ? .2 : 0) : S.high ? -.12 : 0); x.scale(m, 1); ink(x, P("M-76 34V-64C-70 -92 -44 -100 -16 -98L30 -92C58 -86 72 -62 74 -30V34C72 70 50 84 20 84H-30C-60 84 -76 64 -76 34Z"), hot("#39424e")); line(x, P("M-52 -72C-34 -82 8 -80 30 -74C46 -68 54 -54 56 -36"), 7, "#7f8ea0"); line(x, P("M-60 -34H-20"), 5, "#1d232b"); x.restore(); }
        x.save(); x.translate(-196 - (S.highL ? 6 : 0), -40); x.scale(1.06, 1.06); fill(x, P("M-24 -6C-26 -32 24 -32 22 -6C22 4 16 8 13 10V22H-14V10C-20 8 -24 2 -24 -6Z"), "#fff"); fill(x, P("M-16 -6a6.5 7.5 0 1 0 13 0a6.5 7.5 0 1 0 -13 0M3 -6a6.5 7.5 0 1 0 13 0a6.5 7.5 0 1 0 -13 0M-3 8L0 2L3 8ZM-8 14H-5V22H-8ZM-1 14H2V22H-1ZM6 14H9V22H6Z"), "#232a33"); x.restore(); this.lamp(x, -160, -108, 21);
      },
      on(x) { line(x, P("M30 -190C76 -170 104 -134 112 -86"), 5, "#1d232b"); line(x, P("M-86 -166C-50 -184 -10 -184 20 -178"), 8, "#7f8ea0"); fill(x, P("M-260 16C-120 4 60 6 260 8V100H-260Z"), "#2a313a"); line(x, P("M-200 16C-90 4 60 6 220 8"), 5); },
      top(x) { this.lamp(x, 100, -74, 23); },
      paint(x, l, high) { glove(x, l, high, "#333b46"); guard(x, l, high, "#66758a", "#7fe0ff"); },
      face(x, S) {
        const o = P("M-132 -40C-140 -104-100 -146-38 -146C26 -146 64 -108 56 -40C52 -12 14 0 -38 0C-90 0 -126 -10 -132 -40Z"); ink(x, o, "#c3ccd8", 7);
        x.save(); x.translate(-38, -68); x.scale(.86, .84); x.translate(38, 73); ink(x, o, hot("#e8b991"), 6); x.clip(o);
        fill(x, P("M-150 -160H70V-104C40 -118 24 -106 4 -116C-18 -104 -40 -118 -60 -108C-84 -120 -104 -104 -150 -96Z"), "#33251f"); line(x, P("M-140 -98C-104 -106 -84 -120 -60 -108C-40 -118 -18 -104 4 -116C24 -106 40 -118 66 -106"), 4.5);
        fill(x, P("M-150 -40C-124 -36 -112 -28 -98 -34C-84 -58 6 -60 20 -34C34 -28 44 -36 70 -40V20H-150Z"), "#8a6247"); fill(x, P("M-72 -34C-60 -46 -20 -46 -8 -34C-12 -22 -66 -22 -72 -34Z"), hot("#e8b991")); x.restore();
        { const g = P("M-124 -120C-104 -146 -70 -152 -38 -152C0 -152 30 -144 50 -118"); line(x, g, 17); line(x, g, 8, "#e0a63a"); }
        brow(x, S, [-112, -94, -66, -84], [-26, -84, 26, -96], 12, "#33251f"); lid(x, -84, -68, S, "#6fb7ff", "#c08a63"); lid(x, 2, -70, S, "#6fb7ff", "#c08a63");
        line(x, P("M-48 -62Q-58 -52 -44 -50"), 4.5); say(x, S, -39, -34, 17, "M-56 -31Q-36 -27 -22 -37");
      },
      up: [180, -76],
    },
    etc: {
      ults: ["moshpit", "stagedive"],
      skin: "#8a5a3c", body: LOAF, desk: ["#f3e9ff", "#7a35c8"], pad: "#453a52", lit: "#ff6fb0", ...ARMS,
      back(x, S) { // the blades on his back, from the stage show
        for (const [px, a, l, c, d] of [[96, .42, 104, "#6b7280", "#aab2be"], [122, .9, 100, "#6b7280", "#aab2be"]]) turn(x, px, -128, a + S.tail * .07, () => { ink(x, P(`M-20 30L-24 -20L4 ${-l}L24 -24L18 30Z`), c); line(x, P(`M-8 10L-10 -18L3 ${-l + 30}`), 7, d); });
        turn(x, -40, -126, -.4 + S.tail * .07, () => { ink(x, P("M-40 40L-34 -98L14 -122L42 -60L40 40Z"), "#f2c230"); fill(x, P("M-28 40L-22 -89L9 -104L30 -56L28 40Z"), "#7a35c8"); line(x, P("M-2 -90L-10 -66L10 -62L0 -36"), 6, "#e6c4ff"); });
        turn(x, 10, -186, S.tail * .4, () => ink(x, P("M-60 24L-66 -14L-40 -8L-34 -44L-8 -22L14 -58L28 -22L58 -40L56 -4L78 -4L64 20Z"), "#2e2019"));
        for (const m of [-1, 1]) { x.save(); x.translate(m < 0 ? -112 : 124, -124); x.scale(m, 1); x.rotate(m < 0 ? (S.highL ? -.35 : 0) : S.high ? -.35 : 0); const h = P("M-16 -18C24 -20 56 -28 74 -78C92 -52 92 -6 60 14C34 28 4 26 -16 20Z"); ink(x, h, "#efe2c0"); x.save(); x.clip(h); fill(x, P("M44 -90H100V-34H56Z"), "#4a3a30"); x.restore(); line(x, P("M8 -16C12 -4 12 8 8 20"), 4, "#b7a47c"); x.restore(); }
      },
      on(x) { const e = "M-150 -96C-138 -128 -118 -140 -100 -124C-88 -142 -66 -142 -56 -122C-44 -142 -18 -146 -6 -124C14 -142 40 -140 52 -118C74 -128 96 -112 104 -86C120 -80 130 -56 130 -30"; fill(x, P(e + "L220 -30V-220H-220V-96Z"), "#2e2019"); line(x, P(e), 5); line(x, P("M-86 -168C-92 -152 -96 -140 -98 -128M-36 -184C-44 -164 -50 -146 -54 -128M30 -184C14 -166 2 -148 -4 -130M78 -160C70 -144 60 -132 54 -122"), 4, "#5b4133"); },
      paint(x, l, high) { const [a, b] = high ? [.24, .62] : [.44, .76]; band(x, l, a, b, "#3a3440"); for (const t of [a, b]) line(x, path([l.pos(t, -1.3), l.pos(t, 1.3)]), 4.5); for (const s of [-.62, 0, .62]) { const p = l.pos((a + b) / 2, s), e = new Path2D(); e.arc(p[0], p[1], 6, 0, TAU); ink(x, e, "#e9edf2", 3.5); } },
      face(x, S) {
        brow(x, S, [-114, -114, -64, -98], [-24, -98, 32, -116], 13); lid(x, -90, -86, S, "#ff5a3a", "#6b4430"); lid(x, 8, -88, S, "#ff5a3a", "#6b4430");
        const mz = P("M-90 -48C-94 -64 -68 -72 -42 -72C-14 -72 10 -64 6 -48C14 -26 -8 -14 -42 -14C-76 -14 -98 -26 -92 -50Z"); ink(x, mz, hot("#b98560"), 5.5);
        for (const px of [-62, -22]) { x.beginPath(); x.ellipse(px, -54, 8, 6, px < -40 ? .4 : -.4, 0, TAU); x.fillStyle = INK; x.fill(); } { const r = P("M-54 -48C-58 -26 -26 -26 -30 -48"); line(x, r, 11); line(x, r, 5, "#f2c230"); }
        ink(x, P("M-88 -22C-76 -8 -60 -12 -42 -10C-24 -12 -8 -8 4 -22C16 8 0 28 -6 44C-14 40 -18 44 -24 56C-30 70 -36 78 -42 92C-50 76 -54 66 -60 54C-66 44 -72 42 -78 46C-90 26 -100 4 -88 -22Z"), "#ff6fb0"); line(x, P("M-66 4C-68 22 -62 36 -58 44M-42 6C-42 30 -42 48 -42 64M-18 4C-14 18 -20 34 -24 42"), 4.5, "#c93a7a");
        if (S.big > .1) ink(x, P("M-68 -26C-54 -20 -30 -20 -16 -26C-16 -4 -28 6 -42 6C-56 6 -68 -4 -68 -26Z"), "#6b2438", 4.5); else line(x, P(S.sad || S.shy ? "M-66 -14Q-54 -28 -42 -20Q-30 -12 -18 -24" : "M-66 -22Q-42 -10 -18 -24"), 5);
      },
      up: [178, -80],
    },
    arthas: {
      ults: ["summonsindragosa", "armyofthedead"],
      mitt: "#3c434e",
      shell: true, skin: "#5b6470", body: LOAF, desk: ["#e8eef5", "#3a4250"], pad: "#39404c", lit: "#6fd6ff", plate: true, ...ARMS,
      back(x, S) { // the crown grows out of the helmet, and spikes out of everything else
        turn(x, -166, -30, S.highL ? -.25 : 0, () => { ink(x, P("M-34 -30L-62 -84L-4 -52Z"), "#c9d2dc"); ink(x, P("M-58 60C-72 6 -56 -44 -10 -52C26 -54 46 -20 44 60Z"), hot("#4a525e")); line(x, P("M-56 40C-64 0 -48 -36 -8 -40"), 16); line(x, P("M-56 40C-64 0 -48 -36 -8 -40"), 8, "#d9b25a"); });
      },
      on(x) { fill(x, P("M-170 -220H220V-122C120 -150 -60 -158 -170 -112Z"), "#424a56"); line(x, P("M-170 -112C-60 -158 120 -150 220 -122"), 5); line(x, P("M-40 -146V-190M60 -142L70 -176"), 4.5, "#262b34"); fill(x, P("M-260 6C-100 -6 60 -4 260 2V100H-260Z"), "#2c323c"); line(x, P("M-200 6C-90 -5 60 -4 220 2"), 5); },
      paint(x, l, high) { glove(x, l, high, "#3c434e"); guard(x, l, high, "#7c8796", "#6fd6ff"); },
      face(x, S) {
        turn(x, -34, -112, S.tail * .03, () => { for (const m of [-1, 1]) { x.save(); x.scale(m, 1); ink(x, P("M54 10L84 -66C102 -34 104 -10 88 18Z"), hot("#5b6470")); ink(x, P("M8 10L24 -62L40 -34L56 -104C72 -66 76 -24 62 14Z"), hot("#6f7a88")); x.restore(); } ink(x, P("M-26 14L-20 -62L0 -136L20 -62L26 14Z"), hot("#8793a2")); glow(x, "#39b8ff", () => fill(x, P("M0 -88L12 -58L0 -34L-12 -58Z"), "#8fe2ff")); });
        for (const [m, w] of [[1, Math.sin(S.t * 1.7) * 3 + S.tail * 10], [-1, Math.sin(S.t * 1.7 + 1) * 3 + S.tail * 10]]) { x.save(); x.translate(-40, 0); x.scale(m, 1); for (const [q, l, r] of [[-66, 58, 13], [-46, 40, 11]]) ink(x, P(`M${q - r} -26C${q - r - 8} 0 ${q + 4 + w * m} ${l * .4} ${q - 10 + w * m} ${l}C${q + 14 + w * m} ${l * .6} ${q + r - 4} 6 ${q + r} -26Z`), hot("#f3f6fa"), 4.5); x.restore(); } // white hair from under the helmet
        const v = P("M-128 -102C-96 -108 -66 -98 -40 -84C-14 -98 18 -110 50 -106C54 -88 44 -70 24 -62L8 -58L10 -20C-10 -6 -70 -6 -90 -20L-88 -56C-112 -62 -128 -80 -128 -102Z"); ink(x, v, "#17131f", 10); line(x, v, 8, hot("#8f9baa")); fill(x, v, "#17131f");
        ink(x, P("M-74 -40C-56 -48 -24 -48 -6 -40L-8 -19C-24 -12 -56 -12 -72 -19Z"), hot("#b9a9c4"), 3);
        if (S.shy && !S.blink) for (const px of [-86, 6]) oops(x, px, -82, 15); else glow(x, "#39b8ff", () => { for (const [px, m] of [[-86, 1], [6, -1]]) { if (S.joy) line(x, P(`M${px - 13} -76Q${px} -96 ${px + 13} -76`), 7, "#a5ebff"); else if (S.blink) line(x, P(`M${px - 12} -82H${px + 12}`), S.shut ? 8 : 5, "#a5ebff"); else fill(x, P(`M${px - 17 * m} ${-94 + S.bored * 8}L${px + 17 * m} -84C${px + 10 * m} -70 ${px - 12 * m} -70 ${px - 17 * m} ${-94 + S.bored * 8}Z`), "#a5ebff"); } });
        if (S.big > .1) ink(x, P("M-58 -40H-22C-22 -22 -32 -14 -40 -14C-50 -14 -58 -24 -58 -40Z"), "#6b2438", 4); else line(x, P(S.sad || S.shy ? "M-56 -24Q-48 -34 -40 -28Q-32 -22 -24 -32" : "M-56 -30Q-40 -24 -24 -32"), 5);
        ink(x, P("M-50 -116L-40 -128L-30 -116L-36 -52L-40 -44L-44 -52Z"), hot("#8793a2"), 5);
      },
      top(x, S) { turn(x, S.high ? 122 : 126, S.high ? -34 : -40, tilt(S), () => { ink(x, P("M4 -34L34 -86L36 -22Z"), hot("#c9d2dc"), 5.5); ink(x, P("M-26 -36L-14 -72L8 -40Z"), hot("#c9d2dc"), 5.5); ink(x, P("M-52 28C-60 -18 -30 -48 8 -46C44 -42 62 -10 54 28C24 40 -20 42 -52 28Z"), hot("#4a525e")); line(x, P("M-42 20C-46 -14 -22 -34 8 -32C36 -30 48 -4 44 20"), 9, hot("#d9b25a")); }); },
      up: [182, -88],
    },
    thelostvikings: {
      ults: ["playagain", "longboatraid"],
      skin: "#f0bf9a", body: LOAF, desk: ["#fff3dc", "#b5472f"], pad: "#54483e", lit: "#ffc93a", ...ARMS,
      mate(x, S, c, px, py, z, a, d) { // Erik on one side, Baleog on the other
        const shy = S.shy || S.sad, up = S.joy || S.high ? 5 * Math.abs(Math.sin(S.t * 9 + d)) : 0; x.save(); x.translate(px, py - up); x.rotate(a + S.tail * .12 * d); x.scale(z, z);
        for (const m of [-1, 1]) { x.save(); x.scale(m, 1); ink(x, P("M30 -40C52 -40 66 -56 62 -84C86 -66 84 -26 40 -18Z"), "#efe2c0", 6.5); x.restore(); }
        ink(x, P("M-50 90C-60 20 -58 -20 -40 -40C-20 -56 20 -56 40 -40C58 -20 60 20 50 90Z"), hot("#f0bf9a"), 7); ink(x, P("M-50 -18C-54 -60 -24 -74 0 -74C24 -74 54 -60 50 -18C20 -26 -20 -26 -50 -18Z"), hot("#8b95a3"), 6.5); line(x, P("M0 -72V-24"), 5, "#5c6675");
        const beard = d < 0 ? P("M-52 8C-34 2 -20 10 0 6C20 10 34 2 52 8C62 50 40 84 0 104C-40 84 -62 50 -52 8Z") : P("M0 8C-20 -4 -50 0 -58 24C-60 50 -46 76 -50 100C-26 84 -26 50 -14 30L0 24L14 30C26 50 26 84 50 100C46 76 60 50 58 24C50 0 20 -4 0 8Z"); ink(x, beard, hot(c), 6.5);
        if (S.dead) line(x, P("M-27 -15L-11 1M-11 -15L-27 1M11 -15L27 1M27 -15L11 1"), 6); else if (S.blink) line(x, P("M-28 -6H-10M10 -6H28"), 6); else if (S.joy) line(x, P("M-28 -2Q-19 -16 -10 -2M10 -2Q19 -16 28 -2"), 6); else for (const ex of [-19, 19]) { const e = new Path2D(); e.arc(ex, -7, shy ? 13 : 10, 0, TAU); ink(x, e, "#fff", 4); x.beginPath(); x.arc(ex + (shy ? 0 : -3.5 * d), -6, 4.5, 0, TAU); x.fillStyle = INK; x.fill(); }
        const n = new Path2D(); n.ellipse(0, 10, 12, 10, 0, 0, TAU); ink(x, n, hot("#e58f78"), 5); if (S.big > .1 || S.shy) { const m = new Path2D(); m.ellipse(0, 32, 11, S.shy ? 7 : 11, 0, 0, TAU); ink(x, m, "#6b2438", 4); } x.restore();
      },
      back(x, S) {
        if (!S.solo) { this.mate(x, S, "#e2502e", -176, -46, .8, -.16, -1); this.mate(x, S, "#ffd24a", 158, -96, .84, .3, 1); }
        for (const m of [-1, 1]) { x.save(); x.translate(m < 0 ? -92 : 84, -152); x.scale(m, 1); x.rotate(-S.ear * .5 + (S.joy ? .25 * Math.sin(S.t * 24) : 0)); ink(x, P("M-14 16C-14 -22 4 -56 44 -84C46 -72 44 -64 40 -58C52 -58 54 -46 40 -36C48 -30 46 -18 34 -12C36 -2 22 14 -14 16Z"), "#f7f9fc"); line(x, P("M6 -14C12 -34 22 -48 34 -58M10 -4C18 -14 28 -24 36 -32"), 4, "#aab6c6"); x.restore(); }
        turn(x, 6, -178, S.tail * .4, () => ink(x, P("M-48 20C-36 -30 -8 -62 34 -58C22 -44 30 -20 54 20Z"), "#3f6fd6"));
      },
      on(x) { fill(x, P("M-220 -220H220V-126C100 -150 -80 -152 -220 -110Z"), "#3f6fd6"); const f = "M-172 -118C-160 -136 -146 -128 -138 -138C-122 -152 -108 -138 -94 -148C-78 -160 -62 -144 -46 -152C-28 -162 -12 -146 6 -154C24 -160 38 -144 54 -148C72 -152 84 -134 100 -136C120 -138 128 -118 144 -112L158 -84C140 -92 128 -84 114 -98C98 -92 84 -106 66 -106C48 -100 32 -116 14 -112C-4 -106 -22 -120 -40 -112C-58 -106 -74 -118 -92 -106C-108 -98 -122 -108 -138 -92L-176 -74Z"; ink(x, P(f), "#fbf6ea", 5); fill(x, P("M-260 14C-100 2 60 4 260 8V100H-260Z"), "#3f6fd6"); line(x, P("M-200 14C-90 3 60 4 220 8"), 5); },
      paint(x, l, high) { const [a, b] = high ? [.24, .5] : [.44, .66]; band(x, l, a, b, "#8b95a3"); for (const q of [a, b]) line(x, path([l.pos(q, -1.3), l.pos(q, 1.3)]), 4.5); },
      face(x, S) {
        lid(x, -86, -82, S, "#8fd0ff", "#d79a76"); lid(x, 2, -84, S, "#8fd0ff", "#d79a76"); 
        ink(x, P("M-42 -58C-64 -70 -100 -66 -128 -44C-120 -40 -116 -34 -112 -26C-122 6 -116 34 -96 58C-84 64 -70 60 -62 48L-42 30L-20 48C-12 60 2 64 14 56C34 32 40 6 30 -26C34 -36 40 -42 50 -48C20 -68 -20 -70 -42 -58Z"), hot("#ffd98a")); line(x, P("M-42 -50C-60 -40 -84 -34 -110 -30M-42 -50C-24 -40 0 -36 28 -32M-92 -12C-92 8 -88 24 -80 36M6 -14C8 6 4 22 -2 34"), 4.5, "#d69c40");
        for (const [bx, by] of [[-86, 44], [4, 44]]) { ink(x, P(`M${bx} ${by}L${bx - 20} ${by - 12}V${by + 12}ZM${bx} ${by}L${bx + 20} ${by - 12}V${by + 12}Z`), "#3f6fd6", 4.5); }
        const n = new Path2D(); n.ellipse(-42, -60, 21, 17, 0, 0, TAU); ink(x, n, hot("#ee9c84"), 5.5); line(x, P("M-52 -66Q-46 -72 -40 -70"), 4, "#ffd0bf");
        if (S.big > .1) ink(x, P("M-62 -32C-50 -36 -34 -36 -22 -32C-22 -12 -32 -4 -42 -4C-54 -4 -62 -14 -62 -32Z"), "#6b2438", 4.5); else line(x, P(S.sad || S.shy ? "M-60 -20Q-50 -32 -42 -24Q-32 -16 -24 -26" : "M-62 -28Q-42 -14 -22 -28"), 5.5);
      },
      up: [186, -62],
    },
    abathur: {
      ults: ["ultimateevolution", "evolvemonstrosity"],
      mitt: "#c9c0b4",
      skin: "#6a5a72", body: LOAF, desk: ["#e9f0dc", "#4a3a52"], pad: "#3f3548", lit: "#9dff3a", ...ARMS,
      bulbs(x, S, list) { for (const [px, py, r, i] of list) { const q = r + 1.6 * Math.sin(S.t * 2.6 + i * 1.7), c = new Path2D(); c.arc(px, py, q, 0, TAU); ink(x, c, hot("#6fc92e")); const g = new Path2D(); g.arc(px + q * .1, py + q * .16, q * .66, 0, TAU); fill(x, g, hot("#a5f04a")); const s = new Path2D(); s.ellipse(px - q * .34, py - q * .38, q * .24, q * .16, -.7, 0, TAU); fill(x, s, "#f3ffd8"); } },
      back(x, S) { // too many arms, and none of them keeps still
        const c = hot("#57485f"); for (const [px, py, a, m, i] of [[-120, -116, -.5, -1, 0], [-136, -56, -1.05, -1, 1], [122, -112, .5, 1, 2], [140, -40, 1.02, 1, 3]]) turn(x, px, py, a + .12 * Math.sin(S.t * (1.6 + i * .37) + i * 2) + S.tail * .2 * m, () => { x.scale(m, 1); const p = P("M0 14L10 -40L-10 -82"); line(x, p, 29); line(x, p, 17, c); const h = P("M-10 -82L-34 -92M-10 -82L-16 -108M-10 -82L12 -100"); line(x, h, 17); line(x, h, 7, hot("#c9c0b4")); });
        this.bulbs(x, S, [[-140, -108, 26, 0], [-104, -150, 28, 1], [112, -146, 30, 2], [150, -100, 28, 3], [158, -52, 20, 4]]);
      },
      on(x) { // plates from the top of the head down
        fill(x, P("M-60 -230L-110 -150L-70 -112L-40 -130L-8 -112L36 -150L-10 -230Z"), "#4b3d53"); line(x, P("M-104 -158L-70 -112L-40 -130L-8 -112L36 -154M-40 -200V-130"), 5); line(x, P("M60 -174L74 -134L112 -128M98 -142L104 -96L142 -84"), 5, "#4b3d53"); fill(x, P("M60 90C52 40 74 0 116 -14C140 -20 160 -10 200 0V90Z"), "#b9b3a2"); line(x, P("M60 90C52 40 74 0 116 -14C130 -18 146 -16 160 -10"), 5); line(x, P("M62 40C90 28 124 24 160 30M78 10C104 2 130 2 158 8"), 4.5, "#837c70");
      },
      paint(x, l, high) { glove(x, l, high, "#c9c0b4"); const q = high ? .5 : .54; line(x, path([l.pos(q, -1.2), l.pos(q, 1.2)]), 5); for (const o of [-9, 9]) line(x, path([l.pos(.86, o / 27), l.pos(1, o / 27)]), 4.5); },
      face(x, S) {
        for (const [px, py] of [[-108, -92], [26, -94]]) if (!S.blink && !S.joy) glow(x, "#8dff3a", () => { x.beginPath(); x.arc(px, py, 6.5, 0, TAU); x.fillStyle = "#d8ff9a"; x.fill(); });
        lid(x, -82, -74, S, "#a5ff3a", "#4b3d53"); lid(x, 2, -76, S, "#a5ff3a", "#4b3d53"); if (!S.shy && !S.sad) line(x, P("M-104 -100L-66 -88M-14 -88L26 -102"), 9);
        const o = S.big > .1 ? 1 : S.shy || S.sad ? .5 : S.joy ? .7 : .12, w = S.sad || S.shy ? 3 * Math.sin(S.t * 30) : 0; // his jaw opens sideways
        ink(x, P(`M-40 -56L${-54 - 20 * o} -30L-40 14L${-26 + 20 * o} -30Z`), "#5a2a4a", 5); for (const m of [-1, 1]) { x.save(); x.translate(-40 + m * (6 + 18 * o) + w, -20); x.scale(m, 1); x.rotate(-.18 * o); ink(x, P("M-4 -40C22 -40 32 -16 26 8C22 24 8 32 -8 36C0 24 2 10 -4 2L6 -6L-5 -14L5 -22Z"), hot("#c9c0b4"), 5.5); x.restore(); }
      },
      top(x, S) { this.bulbs(x, S, [[-134, -56, 17, 6]]); },
      up: [184, -66],
    },
    medivh: {
      ults: ["leylineseal", "polybomb"],
      cowl: true, mitt: "#6b4a30",
      shell: true, skin: "#8a2f42", body: LOAF, desk: ["#f6ead6", "#5a2338"], pad: "#43313a", lit: "#5fb8ff", plate: true, ...ARMS,
      back(x, S) { // the point of the hood, a collar of raven feathers, and a raven
        turn(x, -176, -106 + 2 * Math.sin(S.t * 2.1), -.06 + S.ear * .1, () => { x.scale(1.18, 1.18);
          const c = hot("#4a4568"), f = S.shy || S.big > .1; ink(x, P("M10 -14L54 26L38 34L8 26Z"), hot("#2a2634")); ink(x, P("M-26 44C-44 20 -44 -16 -30 -34C-18 -54 12 -54 22 -34C36 -10 38 20 20 44Z"), c);
          turn(x, 8, -4, f ? -1.9 + .5 * Math.sin(S.t * 34) : .1, () => { ink(x, P("M-14 -10C6 -18 30 0 40 34C20 36 0 26 -14 8Z"), hot("#2a2634"), 5.5); line(x, P("M0 2C10 8 20 16 27 26"), 3.5, "#565069"); });
          ink(x, P(S.big > .1 ? "M-34 -34L-70 -36L-40 -24ZM-36 -22L-62 -10L-32 -12Z" : "M-34 -36L-72 -18L-34 -12Z"), hot("#e0ad45"), 5); if (S.blink) line(x, P("M-24 -28H-8"), 4.5, "#fff"); else { const e = new Path2D(); e.arc(-16, -29, S.shy ? 10 : 7.5, 0, TAU); fill(x, e, "#ff5a5a"); const k = new Path2D(); k.arc(-18, -29, 3.4, 0, TAU); fill(x, k, INK); }
        });
        ink(x, P(`M-96 -150C-70 -190 -44 -222 ${-8 + S.tail * 14} -244C14 -214 60 -190 92 -148Z`), hot("#8a2f42"));
        for (const m of [-1, 1]) for (const [a, l] of [[-.1, 96], [.35, 104], [.8, 96], [1.25, 82]]) turn(x, m < 0 ? -118 : 124, -20, m * (a + .25) + S.tail * .08 + (m < 0 && S.highL ? -.3 : 0), () => { ink(x, P(`M-17 0C-22 ${-l * .5} -10 ${-l * .85} 4 ${-l}C20 ${-l * .7} 22 ${-l * .4} 17 0Z`), hot("#2a2634")); line(x, P(`M0 -14L3 ${-l + 22}`), 3.5, "#565069"); });
      },
      on(x) { line(x, P("M64 -160C98 -126 112 -76 108 -26M34 -178C44 -160 56 -140 62 -120"), 5, "#5a1c2c"); fill(x, P("M-260 6C-100 -8 60 -6 260 0V100H-260Z"), "#3a3444"); line(x, P("M-200 6C-90 -7 60 -6 220 0"), 16); line(x, P("M-200 6C-90 -7 60 -6 220 0"), 8, "#e0ad45"); },
      paint(x, l, high) { glove(x, l, high, "#6b4a30"); const t = high ? .5 : .54; line(x, path([l.pos(t, -1.2), l.pos(t, 1.2)]), 17); line(x, path([l.pos(t, -1.2), l.pos(t, 1.2)]), 9, "#e0ad45"); },
      face(x, S) {
        const o = P("M-134 -22C-140 -84 -100 -134 -34 -170C28 -138 62 -92 56 -26C24 -4 -100 -2 -134 -22Z"); ink(x, o, "#2a1622", 12); line(x, o, 11, "#e0ad45"); x.save(); x.clip(o);
        ink(x, P("M-112 10C-122 -60 -92 -108 -36 -108C20 -108 46 -62 36 10Z"), "#e3ae88", 5); fill(x, P("M-150 -180H80V-80C40 -100 10 -104 -36 -104C-84 -104 -112 -98 -150 -70Z"), "rgba(42,22,34,.92)");
        ink(x, P("M-104 -50C-92 -38 -80 -42 -70 -44C-54 -52 -22 -52 -8 -44C4 -42 16 -38 28 -50C32 -20 20 10 -10 30H-70C-98 10 -110 -20 -104 -50Z"), "#43332f", 5); x.restore();
        brow(x, S, [-112, -90, -66, -78], [-20, -78, 28, -92], 12, "#33251f"); lid(x, -84, -62, S, "#7fd0ff", "#b98360"); lid(x, 4, -64, S, "#7fd0ff", "#b98360"); line(x, P("M-46 -60Q-58 -50 -42 -47"), 4.5, "#a87350");
        if (S.big > .1) ink(x, P("M-60 -36C-50 -40 -32 -40 -22 -36C-22 -16 -32 -8 -40 -8C-52 -8 -60 -18 -60 -36Z"), "#6b2438", 4); else line(x, P(S.sad || S.shy ? "M-58 -24Q-48 -36 -40 -28Q-32 -20 -22 -30" : "M-58 -30Q-40 -22 -22 -32"), 6, "#e9b9a0");
      },
      top(x, S) { turn(x, S.high ? 120 : 124, S.high ? -30 : -36, tilt(S), () => { ink(x, P("M-50 26L-46 -12C-30 -44 34 -46 50 -12L54 26L34 18L20 38L0 20L-20 38L-34 18Z"), hot("#c9ccd6")); line(x, P("M-38 0C-24 -28 28 -30 42 0"), 8, hot("#e0ad45")); ink(x, P("M2 -20L15 -2L2 16L-11 -2Z"), hot("#ff4a4a"), 5); }); },
      up: [182, -84],
    },
    chen: {
      ults: ["wanderingkeg", "stormearthfire"],
      mitt: "#24242e",
      shell: true, skin: "#24242e", body: LOAF, desk: ["#f2f7e6", "#3f7a4a"], pad: "#3d4a44", lit: "#5ae07a", ...ARMS,
      back(x, S) { // his barrel, always his barrel
        turn(x, 140, -92, .2 + S.tail * .1, () => { ink(x, P("M-52 -74C-10 -88 34 -88 74 -74C92 -30 92 30 74 80H-52Z"), "#b97b45"); line(x, P("M-10 -82V80M34 -84V80"), 4.5, "#7d4f2a"); for (const y of [-46, 34]) { line(x, P(`M-56 ${y}Q14 ${y - 12} 84 ${y}`), 18); line(x, P(`M-56 ${y}Q14 ${y - 12} 84 ${y}`), 9, "#e9d9b0"); } });
        for (const m of [-1, 1]) { x.save(); x.translate(m < 0 ? -112 : 92, -156); x.rotate(S.ear * .3 * m); const e = new Path2D(); e.arc(0, -4, 34, 0, TAU); ink(x, e, hot("#24242e")); const i = new Path2D(); i.arc(2, 0, 17, 0, TAU); fill(x, i, hot("#4a4a5a")); x.restore(); }
        turn(x, 0, -182, S.tail * .5, () => { ink(x, P("M-20 10C-44 -14 -40 -52 -2 -56C38 -56 50 -20 26 10Z"), hot("#24242e")); line(x, P("M-20 2Q2 -10 26 2"), 17); line(x, P("M-20 2Q2 -10 26 2"), 9, "#e0443c"); });
      },
      on(x) { fill(x, P("M-260 -260H260V120H-260Z"), "#f7f4ee"); fill(x, P("M-96 -220C-90 -166 -72 -138 -42 -122C-14 -138 4 -166 10 -220Z"), "#24242e"); const s = "M62 -200C92 -150 92 -90 78 -44C66 -10 50 10 40 40"; fill(x, P(s + "L220 60V-220Z"), "#24242e"); line(x, P(s), 5); fill(x, P("M-220 0C-140 10 -100 26 -90 60L-220 90Z"), "#24242e"); fill(x, P("M60 24C100 10 150 10 220 14V100H40Z"), "#2f5f52"); line(x, P("M52 28C96 10 150 10 220 14"), 5); },
      paint(x, l, high) { glove(x, l, high, "#24242e"); fill(x, l.all, "#24242e"); const [a, b] = high ? [.24, .44] : [.42, .6]; band(x, l, a, b, "#e9e2d2"); for (const q of [a, b]) line(x, path([l.pos(q, -1.3), l.pos(q, 1.3)]), 4.5); },
      face(x, S) {
        for (const [px, m] of [[-84, 1], [4, -1]]) { const e = new Path2D(); e.ellipse(px - 3 * m, -74, 33, 25, -.5 * m, 0, TAU); fill(x, e, hot("#24242e")); }
        for (const px of [-82, 2]) { if (S.dizzy) lid(x, px, -76, S); else if (S.shy && !S.blink) oops(x, px, -76); else if (S.joy) line(x, P(`M${px - 12} -70Q${px} -90 ${px + 12} -70`), 6.5, "#fff"); else if (S.blink) line(x, P(`M${px - 11} -74H${px + 11}`), S.shut ? 8 : 5.5, "#fff"); else { const q = new Path2D(); q.ellipse(px, -76, 13.5, 13.5 - S.bored * 6, 0, 0, TAU); fill(x, q, "#fff"); const g = new Path2D(); g.ellipse(px - 3, -75, 8, 9 - S.bored * 4, 0, 0, TAU); fill(x, g, "#3fbf5a"); const k = new Path2D(); k.arc(px - 3, -75, 4 - S.bored, 0, TAU); fill(x, k, INK); } }
        ink(x, P("M-100 -22C-84 -14 -70 -16 -40 -14C-12 -16 4 -14 20 -24C24 0 8 10 4 28C-10 24 -18 32 -26 42C-32 50 -36 54 -40 62C-46 52 -52 46 -58 38C-66 30 -74 26 -86 30C-90 12 -106 4 -100 -22Z"), "#ffffff", 5); line(x, P("M-62 -2C-62 10 -58 20 -54 28M-20 -2C-20 10 -24 20 -28 28"), 4, "#c9c4ba");
        ink(x, P("M-56 -56C-48 -62 -34 -62 -26 -56C-26 -48 -34 -42 -41 -42C-48 -42 -56 -48 -56 -56Z"), INK, 3); if (S.big > .1) ink(x, P("M-66 -30C-54 -26 -28 -26 -16 -30C-16 -8 -28 2 -41 2C-54 2 -66 -8 -66 -30Z"), "#6b2438", 4.5); else line(x, P(S.sad || S.shy ? "M-62 -20Q-52 -34 -41 -26Q-30 -18 -20 -30" : "M-72 -32Q-56 -18 -41 -32Q-26 -18 -10 -34"), 5.5);
      },
      up: [180, -78],
    },
    dehaka: {
      ults: ["adaptation", "isolation"],
      skin: "#6d86ad", body: LOAF, desk: ["#ece6f5", "#4a4560"], pad: "#403c52", lit: "#e04aff", maw: true, ...ARMS,
      back(x, S) { // the crest
        for (const [px, a, l, w] of [[-86, -.62, 66, 20], [92, .75, 92, 24], [-46, -.2, 96, 24], [48, .42, 116, 27], [4, .1, 122, 27]]) turn(x, px, -142, a + S.tail * .05, () => { ink(x, P(`M${-w} 20L${-w * .8} -20L4 ${-l}L${w * .9} -20L${w} 20Z`), hot("#6d6a72")); fill(x, P(`M${-w * .4} 10L${-w * .3} -22L4 ${-l + 32}L${w * .4} -22L${w * .5} 10Z`), hot("#c23ae0")); });
        turn(x, 152, -46, S.tail * .06, () => { ink(x, P("M-44 60C-50 0 -30 -42 8 -44C46 -42 62 4 56 60Z"), hot("#6d86ad")); for (const [u, v, r] of [[4, -20, 10], [28, 2, 9], [6, 14, 8], [34, 28, 8]]) { const c = new Path2D(); c.ellipse(u, v, r * 1.2, r, .4, 0, TAU); fill(x, c, hot("#c23ae0")); } });
        turn(x, -150, -40, S.highL ? -.3 : 0, () => { ink(x, P("M-44 60C-54 0 -40 -36 -6 -40C30 -38 46 4 44 60Z"), hot("#6d86ad")); for (const [u, v, r] of [[-22, -12, 9], [-26, 16, 8]]) { const c = new Path2D(); c.ellipse(u, v, r * 1.2, r, -.4, 0, TAU); fill(x, c, hot("#c23ae0")); } });
      },
      on(x) { // the bone shield that runs down between his eyes
        const e = "M-170 -96C-146 -118 -126 -110 -112 -122C-96 -112 -82 -112 -72 -104L-54 -72L-40 -58L-26 -72L-6 -106C16 -114 30 -112 48 -124C70 -112 96 -112 112 -92C130 -90 148 -74 160 -56"; fill(x, P(e + "L220 -56V-220H-220V-96Z"), "#77737c"); line(x, P(e), 5.5); line(x, P("M-40 -190V-78M-104 -168L-80 -118M36 -186L10 -120M92 -164L70 -122"), 4.5, "#4d4a54");
      },
      paint(x, l, high) { const q = high ? .5 : .56; for (const [s, r] of [[-.5, 6], [.35, 7]]) { const p = l.pos(q - .1, s), c = new Path2D(); c.arc(p[0], p[1], r, 0, TAU); fill(x, c, "#c23ae0"); } for (const o of [-15, 0, 15]) line(x, path([l.pos(.93, o / 27), [l.pos(1, o / 27)[0], l.pos(1, o / 27)[1] + (high ? -14 : 14)]]), 13), line(x, path([l.pos(.93, o / 27), [l.pos(1, o / 27)[0], l.pos(1, o / 27)[1] + (high ? -14 : 14)]]), 6, "#f0e6cc"); },
      face(x, S) {
        if (S.shy && !S.blink) for (const px of [-88, 4]) oops(x, px, -78); else glow(x, "#ff3aff", () => { for (const [px, m] of [[-88, 1], [6, -1]]) { if (S.joy) line(x, P(`M${px - 13} -70Q${px} -90 ${px + 13} -70`), 7, "#ffa5ff"); else if (S.blink) line(x, P(`M${px - 12} -78H${px + 12}`), S.shut ? 8 : 5.5, "#ffa5ff"); else fill(x, P(`M${px - 17 * m} ${-92 + S.bored * 10}L${px + 17 * m} -80C${px + 10 * m} -64 ${px - 12 * m} -64 ${px - 17 * m} ${-92 + S.bored * 10}Z`), "#ffa5ff"); } });
        const o = S.big > .1 ? 22 : 0, m = P(S.sad || S.shy ? "M-112 -14C-94 -44 10 -46 32 -20C10 -6 -90 0 -112 -14Z" : `M-122 -44C-80 -30 -4 -32 42 -52C44 -20 8 ${4 + o} -40 ${4 + o}C-90 ${4 + o} -122 -16 -122 -44Z`); ink(x, m, "#3a1430", 5.5); x.save(); x.clip(m);
        const y = S.sad || S.shy ? 14 : 0; for (const px of [-108, -84, -60, -36, -12, 12, 32]) ink(x, P(`M${px - 9} ${-56 + y}H${px + 9}L${px} ${-18 + y - Math.abs(px + 40) * .12}Z`), "#f0e6cc", 3.5); for (const px of [-96, -70, -44, -18, 6]) ink(x, P(`M${px - 8} ${24 + o}H${px + 8}L${px} ${-8 + o - Math.abs(px + 44) * .1}Z`), "#f0e6cc", 3.5); x.restore(); line(x, m, 5.5);
        for (const [px, m2] of [[-126, 1], [46, -1]]) ink(x, P(`M${px} -50C${px - 18 * m2} -26 ${px - 14 * m2} 2 ${px + 8 * m2} 12C${px + 6 * m2} -8 ${px + 14 * m2} -22 ${px + 18 * m2} -40Z`), hot("#d9ccb0"), 5);
      },
      up: [180, -80],
    },
    anduin: {
      sleeve: "#3f62b8",
      ults: ["lightbomb", "holywordsalvation"],
      mitt: "#3f62b8",
      skin: "#f6cfae", body: LOAF, desk: ["#fff7e2", "#3f62b8"], pad: "#4a5070", lit: "#ffe27a", plate: true, ...ARMS,
      back(x, S) { // hair in the wind, Shalamayne's little brother, and the Light over his hand
        turn(x, 112, -112, .62 + S.tail * .05, () => { const g = new Path2D(); g.roundRect(-9, -84, 18, 66, 6); ink(x, g, "#6b3f28"); ink(x, P("M-14 -80L-20 -104L0 -114L20 -104L14 -80Z"), hot("#e0ad45")); ink(x, P("M-46 -28L-40 -44H40L46 -28L36 -8H-36Z"), hot("#e0ad45")); });
        turn(x, 92, -146, .25 + S.tail * .4, () => { ink(x, P("M-34 16C-20 -20 20 -40 66 -30C56 -24 54 -18 58 -10C74 -10 88 0 94 14C76 8 66 12 62 20C70 26 74 36 72 46C52 28 8 40 -22 40Z"), hot("#f4d27a")); line(x, P("M-8 6C14 -8 34 -12 50 -12M2 24C24 14 42 14 56 18"), 4, "#c99a3c"); });
        turn(x, -172, -54, S.highL ? -.3 : 0, () => { // the lion of Stormwind on his shoulder
          ink(x, P("M66 76L60 -40C44 -76 8 -88 -22 -78L-44 -92L-46 -66C-66 -56 -78 -38 -80 -18L-96 -4L-82 10C-84 28 -78 40 -68 50L-70 70L-50 66L-44 76Z"), hot("#e0ad45")); ink(x, P("M-34 -48C-10 -62 26 -46 34 -14V44C16 62 -28 62 -46 40C-62 32 -66 10 -56 -4C-56 -24 -48 -40 -34 -48Z"), hot("#dfe6f2"), 5);
          line(x, P("M-50 -26L-26 -20M-2 -22L22 -30"), 6); fill(x, P("M-44 -14H-28V-4H-44ZM0 -16H16V-6H0Z"), hot("#3f62b8")); ink(x, P("M-40 8H-14L-27 22Z"), INK, 2); line(x, P("M-27 22V32M-46 38Q-36 42 -27 32Q-16 42 -4 36"), 4.5);
        });
        if (S.high && !S.gone) { const r = 3 * Math.sin(S.t * 6); x.save(); x.translate(196, -168); glow(x, "#ffd24a", () => { const o = new Path2D(); o.arc(0, 0, 20 + r * .5, 0, TAU); ink(x, o, "#ffe27a", 5); const i = new Path2D(); i.arc(-3, -3, 11, 0, TAU); fill(x, i, "#fff"); }); x.restore(); }
      },
      on(x, S) {
        const e = "M-170 -70C-150 -100 -136 -122 -112 -132C-92 -140 -76 -136 -58 -124C-30 -142 20 -150 62 -124C92 -102 108 -66 108 -14"; fill(x, P(e + "L220 0V-220H-220V-70Z"), "#f4d27a"); line(x, P(e), 5); line(x, P("M-58 -124C-60 -146 -52 -168 -36 -184M-20 -138C-6 -160 12 -174 30 -180M50 -130C78 -130 104 -114 122 -84M-88 -138C-96 -146 -98 -154 -98 -162"), 4, "#c99a3c");
        fill(x, P("M-260 -24C-150 -22 -90 -8 -40 10C10 -8 80 -22 260 -18V110H-260Z"), "#3f62b8"); line(x, P("M-220 -24C-150 -22 -90 -8 -40 10C10 -8 80 -22 220 -18"), 17); line(x, P("M-220 -24C-150 -22 -90 -8 -40 10C10 -8 80 -22 220 -18"), 9, "#e0ad45");
      },
      paint(x, l, high) { sleeve(x, l, high, "#3f62b8"); const [a, b] = high ? [.26, .5] : [.44, .66]; band(x, l, a, b, "#c3ccdc"); for (const q of [a, b]) { line(x, path([l.pos(q, -1.3), l.pos(q, 1.3)]), 11); line(x, path([l.pos(q, -1.3), l.pos(q, 1.3)]), 5, "#e0ad45"); } },
      face(x, S) {
        brow(x, S, [-112, -104, -66, -98], [-22, -98, 26, -108], 9, "#c99a3c"); lid(x, -86, -76, S, "#5aa8ff", "#d99f7c"); lid(x, 4, -78, S, "#5aa8ff", "#d99f7c"); line(x, P("M-44 -70Q-54 -58 -42 -56"), 4.5, "#c98d68"); say(x, S, -40, -40, 22, "M-60 -42Q-38 -26 -14 -44"); if (S.soot) { // his hair stands on end, the tips still smoke
          x.save(); x.translate(-18, -120); x.scale(S.poof, S.poof); for (let i = 0; i < 7; i++) { const a = -2.72 + i * .38, l = i % 2 ? 92 : 116, p = [Math.cos(a) * l * 1.2, Math.sin(a) * l * .8], b = [Math.cos(a) * 62, Math.sin(a) * 20 + 14], n = [-Math.sin(a) * 27, Math.cos(a) * 27], s = path([[b[0] - n[0], b[1] - n[1]], p, [b[0] + n[0], b[1] + n[1]]], true); ink(x, s, "#f4d27a"); x.save(); x.clip(s); const e = new Path2D(); e.arc(p[0], p[1], 34, 0, TAU); fill(x, e, "#6b6470"); x.restore(); } fill(x, P("M-86 20C-70 -34 60 -40 92 14C60 0 -50 0 -86 20Z"), "#f4d27a"); x.restore();
          for (const [a, b, r, s] of [[-112, -44, 15, -.3], [30, -52, 17, .3], [-52, -112, 14, .1], [-6, -30, 9, 0]]) { const e = new Path2D(); e.ellipse(a, b, r, r * .6, s, 0, TAU); fill(x, e, "rgba(110,104,118,.5)"); }
        } else for (const [a, b] of [["M-104 -146C-86 -140 -82 -122 -92 -104C-102 -112 -122 -112 -138 -96C-138 -120 -128 -142 -104 -146Z", 0], ["M-34 -146C-10 -146 6 -130 4 -108C-10 -118 -26 -118 -40 -108C-34 -118 -36 -134 -34 -146Z", 0]]) ink(x, P(a), hot("#f4d27a"), 5); fill(x, P("M-122 -56a11 6 0 1 0 22 0a11 6 0 1 0 -22 0M22 -58a11 6 0 1 0 22 0a11 6 0 1 0 -22 0"), "rgba(240,120,90,.35)"); },
      top(x, S) { turn(x, S.high ? 122 : 126, S.high ? -34 : -40, tilt(S), () => { ink(x, P("M-50 28C-58 -16 -30 -48 8 -46C44 -42 60 -10 52 28C24 40 -18 42 -50 28Z"), hot("#c3ccdc")); line(x, P("M-38 16C-42 -12 -20 -32 8 -30C34 -28 46 -6 42 16"), 9, hot("#e0ad45")); ink(x, P("M-8 14L2 -12L14 14L2 24Z"), hot("#5aa8ff"), 4.5); }); },
      up: [182, -88],
    },
    uther: {
      ults: ["divineshield", "divinestorm"],
      mitt: "#c9952f",
      skin: "#e2b08a", body: LOAF, desk: ["#fbf2dc", "#2f6fc4"], pad: "#4a5468", lit: "#ffd24a", ...ARMS,
      back(x, S) { // the hammer, and a gold eagle the size of a real one
        if (!S.gone) turn(x, 128, -112, .5 + S.tail * .06, () => { line(x, P("M0 40V-60"), 25); line(x, P("M0 40V-60"), 13, "#7d5231"); ink(x, P("M-50 -100L-36 -118H36L50 -100V-60L36 -44H-36L-50 -60Z"), hot("#dfe5ec")); fill(x, P("M-50 -88H50V-74H-50Z"), "#e0ad45"); line(x, P("M-48 -90H48M-48 -72H48"), 4); });
        turn(x, -160, -50, S.highL ? -.3 : 0, () => { ink(x, P("M62 76L58 -52C34 -90 -4 -96 -32 -76C-54 -72 -76 -58 -98 -30C-104 -14 -100 2 -92 12C-84 0 -72 -4 -60 0C-66 26 -60 52 -48 76Z"), hot("#f0c040")); fill(x, P("M-98 -28C-80 -42 -66 -46 -54 -46C-48 -30 -50 -10 -60 0C-74 -4 -84 2 -92 11C-101 0 -103 -14 -98 -28Z"), hot("#c98f22")); line(x, P("M-54 -46C-48 -30 -50 -10 -60 0"), 4.5); line(x, P("M-26 -60C-6 -72 18 -68 36 -48M-26 -18C-8 -34 18 -34 38 -16M-34 22C-12 6 18 6 42 22"), 6, "#a87314"); ink(x, P("M-44 -44L-16 -50L-24 -32Z"), "#6fd6ff", 4); });
      },
      on(x) {
        const e = "M-170 -60C-140 -72 -130 -104 -116 -126C-100 -146 -72 -142 -46 -128C-18 -146 30 -148 62 -118C84 -92 88 -56 96 -10"; fill(x, P(e + "L220 0V-220H-220V-60Z"), "#8d8378"); line(x, P(e), 5); line(x, P("M-46 -128C-48 -150 -42 -170 -28 -186M-90 -140C-94 -152 -92 -164 -86 -174M20 -140C36 -152 52 -160 66 -162M72 -108C92 -104 110 -92 122 -74"), 5, "#c9c2b8");
        fill(x, P("M40 -8C90 -34 150 -36 220 -22V120H-20Z"), "#3f86d9"); line(x, P("M40 -8C90 -34 150 -36 220 -22"), 5); line(x, P("M56 14C100 -6 140 -8 180 0M60 40C104 20 140 18 180 24"), 4.5, "#2a62a8");
      },
      paint(x, l, high) { glove(x, l, high, "#c9952f"); const [a, b] = high ? [.24, .64] : [.42, .78]; band(x, l, a, b, "#f0ece2"); for (const q of [a, b]) { line(x, path([l.pos(q, -1.3), l.pos(q, 1.3)]), 12); line(x, path([l.pos(q, -1.3), l.pos(q, 1.3)]), 6, "#f0c040"); } },
      face(x, S) {
        ink(x, P("M-118 -56C-104 -48 -92 -56 -76 -52C-60 -60 -26 -60 -8 -54C8 -56 20 -50 36 -60C44 -20 26 22 -6 34C-18 30 -28 36 -40 46C-52 36 -62 30 -74 34C-108 22 -126 -16 -118 -56Z"), hot("#a59c90")); line(x, P("M-84 -20C-84 0 -78 14 -70 22M-40 -4V28M4 -20C4 0 -4 14 -12 22"), 4.5, "#776d61"); ink(x, P("M-60 -22C-54 -8 -46 0 -40 12C-34 0 -26 -8 -20 -22Z"), hot("#e4dfd6"), 3.5);
        brow(x, S, [-116, -104, -66, -92], [-22, -92, 32, -108], 14, "#6b6258"); lid(x, -88, -76, S, "#6fb7ff", "#b98360"); lid(x, 4, -78, S, "#6fb7ff", "#b98360"); { const n = new Path2D(); n.ellipse(-42, -62, 15, 12, 0, 0, TAU); ink(x, n, hot("#d99a78"), 4.5); }
        if (S.big > .1) ink(x, P("M-62 -40C-50 -44 -32 -44 -20 -40C-20 -18 -30 -10 -40 -10C-54 -10 -62 -22 -62 -40Z"), "#6b2438", 4.5); else line(x, P(S.sad || S.shy ? "M-60 -28Q-50 -40 -42 -32Q-32 -24 -22 -34" : "M-62 -36Q-42 -24 -20 -38"), 5.5);
      },
      plate: true,
      top(x, S) { turn(x, S.high ? 122 : 126, S.high ? -34 : -40, tilt(S), () => { ink(x, P("M-52 28C-60 -18 -30 -50 8 -48C46 -44 62 -10 54 28C24 42 -18 44 -52 28Z"), hot("#f0c040")); line(x, P("M-38 14C-40 -12 -20 -30 8 -30C32 -28 44 -8 42 14"), 8, hot("#a87314")); ink(x, P("M4 -20L20 -2L4 18L-12 -2Z"), hot("#3f86d9"), 4.5); }); },
      up: [180, -78],
    },
    johanna: {
      sleeve: "#34333c",
      ults: ["blessedshield", "fallingsword"],
      mitt: "#34333c",
      skin: "#f1c3a0", body: LOAF, desk: ["#f7f4ec", "#3a3944"], pad: "#45434f", lit: "#ffe27a", plate: true, ...ARMS,
      back(x, S) { // her shield
        if (!S.gone) turn(x, -168, -58, (S.highL ? -.25 : -.1) + S.tail * .03, () => { ink(x, P("M-72 -76L0 -96L72 -76C76 -10 58 60 0 110C-58 60 -76 -10 -72 -76Z"), hot("#4a4852")); ink(x, P("M-54 -60L0 -76L54 -60C56 -8 42 42 0 82C-42 42 -56 -8 -54 -60Z"), hot("#f7f2e6"), 4); fill(x, P("M-6 -56H6V-20C20 -22 26 -34 24 -48H38C40 -22 26 -8 6 -6V56L0 66L-6 56V-6C-26 -8 -40 -22 -38 -48H-24C-26 -34 -20 -22 -6 -20Z"), hot("#4a4852")); });
        turn(x, 160, -52, S.high ? -.15 : 0, () => { ink(x, P("M-40 70V-34L-20 -66L44 -58L58 -20V70Z"), hot("#34333c")); line(x, P("M-24 -44L38 -38M-28 -12L46 -8"), 6, "#c99a3c"); });
      },
      on(x) {
        const e = "M-110 -210C-114 -170 -84 -138 -46 -130C-4 -132 34 -140 60 -112C84 -88 92 -50 92 -4"; fill(x, P("M-46 -132C-4 -134 34 -142 60 -112C84 -88 92 -50 92 -4L220 0V-220H-60Z"), "#dccfae"); fill(x, P("M10 -220C40 -180 110 -150 220 -140V-220Z"), "#f6dc8c"); fill(x, P("M-220 -220H40C44 -180 18 -150 -20 -132L-46 -130C-84 -138 -114 -120 -170 -90L-220 -90Z"), "#f6dc8c"); line(x, P("M-20 -132C18 -150 60 -166 60 -210M-20 -132C34 -142 62 -112 68 -104C84 -84 92 -44 92 -4"), 5); line(x, P("M-60 -138C-56 -156 -46 -172 -32 -184M-100 -130C-104 -142 -102 -152 -96 -164"), 4, "#cfa84c"); line(x, P("M66 -134L74 -128M84 -122L92 -114M76 -108L84 -100M100 -100L107 -91M92 -84L98 -75M114 -74L119 -64M100 -58L104 -48M118 -46L121 -36M104 -30L106 -20"), 4.5, "#a5987a");
        fill(x, P("M-260 -30C-150 -34 -90 -26 -40 -14C10 -26 80 -34 260 -28V110H-260Z"), "#34333c"); line(x, P("M-220 -30C-150 -34 -90 -26 -40 -14C10 -26 80 -34 220 -28"), 16); line(x, P("M-220 -30C-150 -34 -90 -26 -40 -14C10 -26 80 -34 220 -28"), 7, "#c99a3c");
      },
      paint(x, l, high) { sleeve(x, l, high, "#34333c"); const [a, b] = high ? [.26, .56] : [.44, .72]; for (const q of [a, (a + b) / 2, b]) { line(x, path([l.pos(q, -1.3), l.pos(q, 1.3)]), 5, "#c99a3c"); } },
      face(x, S) {
        const up = S.big > .1 ? 8 : 0; ink(x, P(`M-134 -64C-120 -52 -110 -40 -104 -26C-84 -22 -64 -24 -40 ${-22 + up}C-10 -24 14 -26 36 -32C46 -48 62 -62 84 -74L100 -36C92 -10 70 14 40 22C-10 34 -80 32 -122 16C-140 -4 -142 -36 -134 -64Z`), hot("#34333c")); line(x, P(`M-126 -50C-116 -36 -112 -24 -106 -14C-84 -10 -64 -12 -40 ${-10 + up}C-10 -12 18 -14 42 -20C52 -36 66 -48 82 -56`), 7, "#c99a3c"); line(x, P(`M-40 ${-6 + up}V20M-76 -2V16M0 -4V16`), 5, "#c99a3c");
        brow(x, S, [-108, -104, -66, -92], [-22, -92, 28, -106], 9, "#b98a3c"); lid(x, -86, -76, S, "#8fd0ff", "#cf9671"); lid(x, 4, -78, S, "#8fd0ff", "#cf9671"); for (const m of [[-100, -80, -112, -86], [18, -84, 30, -90]]) if (!S.blink && !S.shy) line(x, P(`M${m[0]} ${m[1]}L${m[2]} ${m[3]}`), 5);
        line(x, P("M-42 -70Q-52 -60 -40 -57"), 4.5, "#c07f5a"); say(x, S, -40, -42, 17, "M-56 -42Q-40 -36 -24 -46");
        ink(x, P("M-48 -146C-70 -140 -104 -134 -124 -108C-138 -84 -138 -50 -126 -22C-122 -44 -114 -58 -100 -70C-108 -88 -92 -116 -48 -146Z"), hot("#f6dc8c"), 5); line(x, P("M-76 -128C-100 -116 -118 -94 -122 -62"), 4, "#cfa84c"); // the long side of her hair
      },
      top(x, S) { turn(x, S.high ? 120 : 124, S.high ? -34 : -40, tilt(S), () => { ink(x, P("M-62 32L-58 -22L-28 -58L42 -56L72 -18L66 32Z"), hot("#4a4852")); line(x, P("M-46 -10L-20 -40L36 -38L56 -12"), 8, hot("#c99a3c")); line(x, P("M-48 12H52"), 6, hot("#c99a3c")); line(x, P("M-24 -14H28"), 6, hot("#c99a3c")); }); },
      up: [182, -86],
    },
    anubarak: {
      ults: ["cocoon", "locustswarm"],
      shell: true, skin: "#4b3d78", body: LOAF, desk: ["#efe7cf", "#3a2f5e"], pad: "#3d3558", lit: "#6dff8a", ...ARMS,
      back(x, S) { // beetle wings, half open
        const b = S.joy || S.big > .1 ? .16 * Math.sin(S.t * 60) : 0; if (!S.fly) for (const [m, a, c, z] of [[-1, .5, "#6a5aa0", 1], [1, .5, "#6a5aa0", 1], [-1, .14, "#2f9a9a", .94], [1, .14, "#2f9a9a", .94]]) turn(x, m * 60 + 4, -110, m * (a + b + S.tail * .06), () => { x.scale(m * z, z); ink(x, P("M-34 10C-46 -50 -20 -118 34 -132C70 -110 72 -40 40 20Z"), hot(c)); line(x, P("M-6 -6C-6 -50 12 -90 36 -112M18 2C24 -34 36 -62 46 -78"), 4.5, c === "#2f9a9a" ? "#7fe0cf" : "#4b3d78"); });
        for (const m of [-1, 1]) turn(x, m < 0 ? -160 : 166, -46, m < 0 ? (S.highL ? -.3 : 0) : S.high ? -.15 : 0, () => { x.scale(m, 1); ink(x, P("M-40 70V-20C-30 -56 20 -62 44 -28L74 -46L60 6C62 30 58 50 54 70Z"), hot("#4b3d78")); line(x, P("M-26 -14C-10 -40 20 -40 38 -14L58 -24"), 9, "#e0ad45"); });
      },
      on(x) { // a pharaoh's stripes
        for (let i = 0; i < 9; i++) line(x, P(`M${-170 + i * 46} -230C${-160 + i * 42} -170 ${-150 + i * 40} -120 ${-160 + i * 42} 20`), 15, "#e0ad45"); for (let i = 0; i < 9; i++) for (const o of [-9, 9]) line(x, P(`M${-170 + i * 46 + o} -230C${-160 + i * 42 + o} -170 ${-150 + i * 40 + o} -120 ${-160 + i * 42 + o} 20`), 3.5);
        fill(x, P("M-260 6C-120 -6 60 -4 260 0V100H-260Z"), "#e0ad45"); line(x, P("M-200 6C-100 -5 60 -4 220 0"), 5);
      },
      paint(x, l, high) { const [a, b] = high ? [.26, .56] : [.46, .72]; band(x, l, a, b, "#e0ad45"); for (const q of [a, b]) line(x, path([l.pos(q, -1.3), l.pos(q, 1.3)]), 4.5); for (const o of [-9, 9]) line(x, path([l.pos(.84, o / 27), l.pos(1, o / 27)]), 4.5); },
      face(x, S) {
        const v = P("M-126 -66C-124 -104 -92 -124 -40 -126C14 -124 48 -104 48 -66C48 -22 12 2 -40 4C-92 2 -124 -20 -126 -66Z"); ink(x, v, "#e0ad45", 6); x.save(); x.translate(-39, -61); x.scale(.86, .84); x.translate(39, 61); ink(x, v, "#1c1730", 5); x.restore();
        if (S.shy && !S.blink) for (const px of [-84, 6]) oops(x, px, -72, 16); else glow(x, "#3dff6a", () => { for (const [px, m] of [[-84, 1], [6, -1]]) { if (S.joy) line(x, P(`M${px - 12} -66Q${px} -84 ${px + 12} -66`), 7, "#9dffb0"); else if (S.blink) line(x, P(`M${px - 11} -72H${px + 11}`), S.shut ? 8 : 5, "#9dffb0"); else fill(x, P(`M${px - 16 * m} ${-86 + S.bored * 9}L${px + 16 * m} -74C${px + 9 * m} -60 ${px - 11 * m} -60 ${px - 16 * m} ${-86 + S.bored * 9}Z`), "#9dffb0"); } });
        const o = S.big > .1 ? 1 : S.joy ? .5 : 0; if (o) glow(x, "#3dff6a", () => { const m = new Path2D(); m.ellipse(-40, -30, 15, 8 + 8 * o, 0, 0, TAU); fill(x, m, "#9dffb0"); }); for (const m of [-1, 1]) { x.save(); x.translate(-40 + m * (14 + 9 * o), -30 + (S.shy || S.sad ? 2 * Math.sin(S.t * 30) : 0)); x.scale(m, 1); x.rotate(-.3 * o); ink(x, P("M8 -20C28 -14 30 14 -2 34C4 18 6 8 -4 -4Z"), hot("#e0ad45"), 5); x.restore(); }
        ink(x, P(`M-62 -100C-54 -128 -46 -170 ${-40 + S.ear * 3} -222C-32 -170 -26 -128 -18 -100C-28 -88 -52 -88 -62 -100Z`), hot("#f2c85a")); line(x, P("M-52 -116Q-40 -108 -28 -116M-48 -136Q-40 -130 -32 -136"), 4.5, "#a87314"); // the horn
      },
      up: [184, -70],
    },
    whitemane: {
      sleeve: "#b3202e",
      ults: ["scarletaegis", "divinereckoning"],
      mitt: "#b3202e",
      skin: "#f3dcd2", body: LOAF, desk: ["#fdf3ee", "#8f1826"], pad: "#54323c", lit: "#ff9a3a", plate: true, ...ARMS,
      back(x, S) { // the cape's collar
        for (const m of [-1, 1]) turn(x, m < 0 ? -140 : 146, -40, m < 0 ? (S.highL ? -.3 : 0) : S.high ? -.1 : 0, () => { x.scale(m, 1); ink(x, P("M-30 70V-40C-10 -60 20 -58 40 -40L84 -56L64 -14C70 14 66 44 60 70Z"), hot("#8f1826")); line(x, P("M-14 -34C6 -46 24 -42 38 -26L62 -36"), 8, "#e0ad45"); });
      },
      on(x) {
        const e = "M-170 -20C-160 -60 -146 -98 -120 -118C-84 -128 -56 -118 -40 -112C-16 -122 26 -130 62 -114C92 -96 104 -46 102 20"; fill(x, P(e + "L220 20V-220H-220V-20Z"), "#f4f1f6"); line(x, P(e), 5); line(x, P("M66 -140C104 -112 120 -66 120 0M40 -110C74 -96 86 -60 86 -10"), 4, "#b9b0c6"); fill(x, P("M-260 18C-120 6 60 8 260 12V100H-260Z"), "#b3202e"); line(x, P("M-200 18C-100 7 60 8 220 12"), 5);
      },
      paint(x, l, high) { sleeve(x, l, high, "#b3202e"); const q = high ? .34 : .4; line(x, path([l.pos(q, -1.3), l.pos(q, 1.3)]), 15); line(x, path([l.pos(q, -1.3), l.pos(q, 1.3)]), 8, "#e0ad45"); },
      face(x, S) {
        for (const m of [-1, 1]) { x.save(); x.translate(-40, 0); x.scale(m, 1); ink(x, P(`M-84 -96C-100 -60 -104 -20 ${-92 + S.tail * 8 * m} 26C-84 44 -66 42 -62 28C-76 24 -78 -20 -68 -60C-66 -76 -72 -88 -84 -96Z`), hot("#f4f1f6"), 5); x.restore(); }
        x.save(); x.translate(-30 + S.tail * 8, -124); x.rotate(.05 + S.tail * .06); ink(x, P("M-64 14L-92 -88C-60 -76 -44 -104 -8 -108C28 -104 46 -76 78 -88L56 14C30 2 -36 2 -64 14Z"), hot("#b3202e")); line(x, P("M-86 -82C-58 -70 -42 -94 -8 -98C26 -94 44 -70 72 -82"), 14); line(x, P("M-86 -82C-58 -70 -42 -94 -8 -98C26 -94 44 -70 72 -82"), 7, "#f2c230"); line(x, P("M-65 8C-36 -4 30 -4 57 8"), 21); line(x, P("M-65 8C-36 -4 30 -4 57 8"), 12, "#f2c230"); ink(x, P("M-8 -62L12 -34L-8 -4L-28 -34Z"), hot("#ff5a4a"), 5); fill(x, P("M-10 -50L-2 -36L-12 -28Z"), "#ffc0b0"); x.restore();
        brow(x, S, [-110, -98, -68, -86], [-18, -86, 26, -100], 8, "#8d8496"); lid(x, -84, -66, S, "#ff4a4a", "#c98a94"); lid(x, 4, -68, S, "#ff4a4a", "#c98a94"); if (!S.blink && !S.shy && !S.joy) for (const m of [[-97, -72, -110, -80], [17, -74, 30, -83]]) line(x, P(`M${m[0]} ${m[1]}L${m[2]} ${m[3]}`), 5.5);
        line(x, P("M-42 -58Q-50 -50 -41 -48"), 4, "#cfa096"); if (S.big > .1) ink(x, P("M-60 -34C-50 -40 -32 -40 -22 -34C-22 -14 -30 -6 -40 -6C-52 -6 -60 -16 -60 -34Z"), "#7a1626", 5); else if (S.sad || S.shy) line(x, P("M-58 -26Q-48 -38 -40 -30Q-32 -22 -22 -32"), 6.5, "#c4202e"); else ink(x, P("M-58 -30C-52 -36 -46 -36 -40 -32C-34 -36 -28 -36 -22 -32C-28 -20 -50 -20 -58 -30Z"), hot("#d42436"), 3.5);
      },
      top(x, S) { turn(x, S.high ? 122 : 126, S.high ? -32 : -38, tilt(S), () => { ink(x, P("M-50 26C-54 -14 -28 -40 6 -40L64 -58L52 -14L54 26C24 38 -20 40 -50 26Z"), hot("#b3202e")); line(x, P("M-38 14C-40 -10 -20 -26 8 -26L46 -38"), 8, hot("#e0ad45")); ink(x, P("M4 -16L18 2L4 20L-10 2Z"), hot("#ff5a4a"), 4.5); }); },
      up: [182, -84],
    },
    sgthammer: {
      ults: ["napalmstrike", "bluntforcegun"],
      mitt: "#a8322a",
      skin: "#e9b48c", body: LOAF, desk: ["#f4efe2", "#b8352a"], pad: "#4a4a44", lit: "#ffa53a", ...ARMS,
      back(x, S) { // the tank she lives in, and her pigtails
        ink(x, P("M88 80V-62L116 -92H196L222 -58V80Z"), hot("#c8382c")); line(x, P("M118 -58H196M118 -26H190"), 7, "#8f231c");
        turn(x, -150, -64, (S.highL ? -.12 : 0) + .16, () => { ink(x, P("M-40 -46H70V96H-52Z"), hot("#c8382c")); line(x, P("M-26 -24H20"), 7, "#8f231c"); ink(x, P("M-104 -34H-6V38H-104Z"), hot("#9aa0a8")); line(x, P("M-94 -16H-14"), 7, "#c6ccd4"); ink(x, P("M-136 -46H-96V50H-136Z"), hot("#7b818a")); { const e = new Path2D(); e.ellipse(-134, 2, 13, 34, 0, 0, TAU); ink(x, e, "#2a2d35", 5); } });
        for (const m of [-1, 1]) turn(x, m < 0 ? -140 : 124, m < 0 ? -118 : -106, m * (-.12 + S.tail * .5), () => { x.scale(m * 1.45, 1.45); ink(x, P("M-8 -16C24 -30 62 -14 58 20C56 40 44 50 30 58C36 38 24 22 -6 16Z"), "#a8552e"); line(x, P("M20 -12C34 -6 42 6 40 22"), 4.5, "#7a3a1e"); ink(x, P("M8 -2L-16 -24L-22 14ZM8 -2L34 -26L36 14Z"), "#b46bd6", 5); });
      },
      on(x) { fill(x, P("M58 -140C96 -124 110 -92 106 -58C126 -70 140 -90 150 -120V-200H40Z"), "#a8552e"); line(x, P("M58 -140C96 -124 110 -92 106 -58"), 5); fill(x, P("M-260 -60C-150 -60 -126 -44 -104 -20C-84 -4 -10 0 20 -14C44 -34 60 -70 96 -84L260 -110V110H-260Z"), "#5f6a48"); line(x, P("M-220 -60C-150 -60 -126 -44 -104 -20C-84 -4 -10 0 20 -14C44 -34 60 -70 96 -84L230 -106"), 5); line(x, P("M70 -36L128 -52M78 -10L140 -24"), 9, "#454e33"); },
      paint(x, l, high) { if (l.p[0] > 330) band(x, l, 0, high ? .26 : .3, "#5f6a48"); glove(x, l, high, "#a8322a"); const q = high ? .5 : .54; line(x, path([l.pos(q, -1.3), l.pos(q, 1.3)]), 5); },
      face(x, S) {
        x.save(); x.translate(-20, -118); x.scale(.93, .9); x.translate(20, 118); ink(x, P("M-150 -90C-158 -168 -96 -212 -16 -212C68 -210 120 -164 114 -92C70 -112 24 -120 -20 -120C-66 -120 -112 -112 -150 -90Z"), hot("#6f7a52")); line(x, P("M-16 -212C-8 -190 -4 -172 -4 -158"), 4.5, "#525c3a"); ink(x, P("M-166 -84C-120 -122 -70 -132 -20 -132C30 -132 80 -124 124 -88C80 -104 30 -112 -20 -112C-72 -112 -120 -104 -166 -84Z"), hot("#525c3a"), 5);
        line(x, P("M-146 -132C-100 -156 60 -160 110 -134"), 15); line(x, P("M-146 -132C-100 -156 60 -160 110 -134"), 7, "#3a3d45"); for (const [px, r] of [[-78, -.06], [2, .05]]) turn(x, px, -152, r, () => { const g = new Path2D(); g.roundRect(-36, -25, 72, 50, 17); ink(x, g, "#c9a24a"); const i = new Path2D(); i.roundRect(-25, -15, 50, 30, 11); fill(x, i, "#ff8a3a"); line(x, P("M-14 -6L-2 -10"), 5.5, "#ffe0b8"); }); x.restore();
        brow(x, S, [-110, -98, -68, -92], [-18, -94, 24, -102], 8, "#7a3a1e"); lid(x, -86, -72, S, "#5fbf6a", "#c08a64"); lid(x, 4, -74, S, "#5fbf6a", "#c08a64"); if (!S.blink && !S.shy && !S.joy) for (const m of [[-99, -78, -111, -84], [18, -80, 30, -87]]) line(x, P(`M${m[0]} ${m[1]}L${m[2]} ${m[3]}`), 5);
        line(x, P("M-112 -50L-92 -46M22 -50L42 -54"), 8, "#8a5a44"); line(x, P("M-42 -64Q-52 -54 -40 -51"), 4.5, "#b87a56"); if (S.big > .1 || S.sad || S.shy) say(x, S, -40, -36, 22, ""); else { line(x, P("M-60 -34Q-36 -24 -16 -42"), 6); }
      },
      up: [180, -84],
    },
    rehgar: {
      ults: ["ancestralhealing", "bloodlust"],
      skin: "#7fb23f", body: LOAF, desk: ["#eee9da", "#5a4a78"], pad: "#45404f", lit: "#7de3ff", ...ARMS,
      back(x, S) { // iron on one side, his totem on the other
        turn(x, -166, -44, S.highL ? -.3 : 0, () => { ink(x, P("M64 72V-50C36 -78 -10 -80 -40 -56L-92 -82L-72 -30L-104 -24L-74 8C-76 30 -70 52 -60 72Z"), hot("#6a7690")); line(x, P("M-48 -32C-22 -52 14 -52 42 -30M-50 6C-24 -12 14 -12 42 8"), 7, "#98a6c0"); });
        turn(x, 148, -70, .22 + S.tail * .08, () => { line(x, P("M0 90V-70"), 25); line(x, P("M0 90V-70"), 13, "#8a5a34"); ink(x, P("M-30 -34L-36 -96L0 -84L36 -96L30 -34C16 -20 -16 -20 -30 -34Z"), "#c98a4a"); glow(x, "#7de3ff", () => { for (const px of [-13, 13]) { const e = new Path2D(); e.arc(px, -58, 6.5, 0, TAU); fill(x, e, "#c9f6ff"); } }); line(x, P("M-14 -38H14"), 5); for (const m of [-1, 1]) ink(x, P(`M${m * 30} -44L${m * 48} -10L${m * 26} -20Z`), "#7de3ff", 4); });
      },
      on(x) { fill(x, P("M-260 14C-140 0 60 0 260 10V110H-260Z"), "#6b4a34"); line(x, P("M-220 14C-140 0 60 0 220 10"), 5); },
      paint(x, l, high) { const [a, b] = high ? [.26, .6] : [.44, .74]; band(x, l, a, b, "#7a4f33"); for (const q of [a, b]) line(x, path([l.pos(q, -1.3), l.pos(q, 1.3)]), 4.5); const p = [l.pos(a + .08, -.8), l.pos(b - .08, .8), l.pos(a + .08, .8), l.pos(b - .08, -.8)]; line(x, path([p[0], p[1]]), 4, "#d9b88a"); line(x, path([p[2], p[3]]), 4, "#d9b88a"); },
      face(x, S) {
        // the wolf he wears
        const e = S.ear * 6; for (const m of [-1, 1]) { x.save(); x.translate(m < 0 ? -92 : 46, -186); x.rotate(m * (.1 + S.ear * .2)); ink(x, P("M-32 26L-10 -46L32 20Z"), hot("#7c7480")); fill(x, P("M-14 14L-7 -20L14 12Z"), "#4a434e"); x.restore(); }
        ink(x, P("M-128 -96C-146 -84 -150 -40 -142 10L-122 -12L-112 26C-104 -16 -118 -60 -108 -98C-70 -124 10 -124 40 -98C56 -60 40 -16 48 26L62 -8L82 20C102 -40 118 -90 84 -140C54 -188 -108 -190 -134 -130Z"), hot("#7c7480")); line(x, P("M-128 -70L-134 -46M66 -76L76 -52M58 -40L68 -20M70 -120L84 -100"), 5, "#5a5360");
        x.save(); x.translate(0, -13); for (const px of [-64, 14]) { fill(x, P(`M${px - 16} -152L${px + 14} -146L${px + 2} -134L${px - 12} -138Z`), "#1b1622"); glow(x, "#7de3ff", () => { const g = new Path2D(); g.arc(px - 1, -144, 5.5, 0, TAU); fill(x, g, "#c9f6ff"); }); }
        ink(x, P("M-56 -132C-46 -148 -8 -148 2 -132L16 -102C-6 -90 -50 -90 -72 -102Z"), hot("#938a98")); ink(x, P("M-42 -118C-34 -126 -20 -126 -12 -118C-14 -106 -40 -106 -42 -118Z"), INK, 3); for (const [px, l] of [[-64, 24], [-45, 15], [-11, 15], [8, 24]]) ink(x, P(`M${px - 8} -102L${px + 8} -102L${px} ${-102 + l}Z`), "#f7f1df", 4); x.restore();
        for (const [px, m] of [[-80, 1], [4, -1]]) if (S.dead || S.dizzy || S.joy || S.blink || S.shy) lid(x, px, -62, S); else { const e = P(`M${px - 17 * m} ${-74 + S.bored * 8}L${px + 17 * m} ${-66 + S.bored * 3}C${px + 14 * m} -48 ${px - 14 * m} -46 ${px - 17 * m} ${-74 + S.bored * 8}Z`); ink(x, e, "#fff", 5); x.save(); x.clip(e); const o = new Path2D(); o.arc(px - 3, -61, 7.5, 0, TAU); fill(x, o, "#2f9fe8"); const c = new Path2D(); c.arc(px - 3, -61, 3.5, 0, TAU); fill(x, c, INK); x.restore(); } if (!S.shy && !S.sad) line(x, P("M-104 -86L-60 -74M-16 -74L28 -88"), 9); { const n = new Path2D(); n.ellipse(-38, -46, 15, 10, 0, 0, TAU); ink(x, n, hot("#6c9a34"), 4.5); }
        if (S.big > .1) ink(x, P("M-72 -34C-54 -40 -22 -40 -4 -34C-4 -8 -20 4 -38 4C-56 4 -72 -8 -72 -34Z"), "#5a2030", 5); else line(x, P(S.sad || S.shy ? "M-70 -20Q-54 -36 -38 -26Q-22 -16 -6 -30" : "M-72 -28Q-38 -12 -4 -30"), 5.5); for (const m of [-1, 1]) ink(x, P(`M${-38 + m * 36} -18L${-38 + m * 40} -48L${-38 + m * 18} -20Z`), "#f7f1df", 4.5);
      },
      up: [180, -80],
    },
    falstad: {
      ults: ["mightygust", "hinterlandblast"],
      eagle(x, cross, bite) { // the front of Swiftwing's head, beak to the left
        if (cross && !bite) ink(x, P("M-80 -12C-70 12 -48 14 -30 0Z"), hot("#d98a14"), 5); ink(x, P("M-38 -52C-72 -58 -104 -40 -106 -2C-94 -14 -84 -14 -74 -10C-60 -2 -42 -2 -30 -8C-22 -26 -24 -44 -38 -52Z"), hot("#f5a623")); if (bite) ink(x, P("M-86 4C-70 14 -48 14 -30 2L-34 -4C-50 4 -70 2 -86 4Z"), hot("#d98a14"), 5); line(x, P("M-88 -30L-80 -32"), 6); const e = new Path2D(); e.arc(-10, -34, 11, 0, TAU); ink(x, e, "#5ac8ff", 5); if (cross) { fill(x, P("M-26 -52L10 -42L8 -30L-24 -38Z"), hot("#ffffff")); line(x, P("M-26 -44L10 -32"), 7); }
      },
      skin: "#e8b089", body: LOAF, desk: ["#fff4e2", "#8a5a34"], pad: "#5a4838", lit: "#8fe0ff", ...ARMS,
      back(x, S) { // the tail of his hair, his hammer, and Swiftwing looking over his shoulder
        turn(x, 128, -104, .55 + S.tail * .06, () => { line(x, P("M0 40V-56"), 25); line(x, P("M0 40V-56"), 13, "#7d5231"); ink(x, P("M-48 -110H48V-46H-48Z"), hot("#aeb6c2")); line(x, P("M-48 -92H48M-48 -64H48"), 5, "#7f8896"); ink(x, P("M-14 -90H14V-66H-14Z"), "#8fe0ff", 4); });
        turn(x, 10, -164, .2 + S.tail * .5 + (S.wind || 0) * -1.5, () => { ink(x, P("M-20 14C-34 -30 0 -76 64 -74C100 -72 118 -46 128 -20C104 -30 92 -26 88 -10C68 -30 36 -20 22 14Z"), hot("#f0622e")); line(x, P("M8 -8C20 -36 46 -50 74 -48"), 5, "#b8401a"); line(x, P("M-18 2Q0 -8 20 2"), 16); line(x, P("M-18 2Q0 -8 20 2"), 8, "#e0ad45"); });
        if (!S.gone2) turn(x, -176, -66, (S.highL ? -.2 : 0) + S.tail * .08, () => { ink(x, P("M80 90L74 -40C60 -78 10 -90 -24 -70C-52 -54 -58 -22 -50 6C-46 36 -56 62 -64 90Z"), hot("#ffffff")); line(x, P("M-20 24L-10 40M10 20L18 38M-34 54L-24 72M4 56L12 74"), 5, "#c9d2de"); HEROES.falstad.eagle(x, S.wind || S.shy); });
      },
      on(x) { // painted skin
        for (const d of ["M-120 -110C-104 -140 -84 -152 -62 -158", "M-14 -164C-6 -148 -4 -134 -8 -118", "M36 -156C52 -140 60 -122 62 -102", "M92 -100C80 -84 74 -66 78 -46"]) line(x, P(d), 12, "#5a86d8");
        fill(x, P("M-260 22C-140 10 60 10 260 18V110H-260Z"), "#7a4f33"); line(x, P("M-220 22C-140 10 60 10 220 18"), 5);
      },
      paint(x, l, high) { const [a, b] = high ? [.26, .5] : [.46, .64]; for (const o of [-.6, .1]) line(x, path([l.pos(a - .16 + o * .06, -1.3), l.pos(a - .04 + o * .06, 1.3)]), 7, "#5a86d8"); band(x, l, a, b, "#7a4f33"); for (const q of [a, b]) line(x, path([l.pos(q, -1.3), l.pos(q, 1.3)]), 4.5); line(x, path([l.pos((a + b) / 2, -1.2), l.pos((a + b) / 2, 1.2)]), 5, "#e0ad45"); },
      face(x, S) {
        x.save(); const w = S.wind || 0; x.transform(1, 0, -w * .8, 1, -w * 14, 0); ink(x, P("M-122 -62C-108 -48 -92 -58 -74 -54C-58 -60 -26 -60 -8 -56C10 -60 26 -50 42 -66C54 -30 40 10 20 32C10 22 0 26 -4 40C-14 32 -24 38 -34 62C-46 40 -56 34 -66 42C-74 26 -86 24 -96 34C-118 8 -132 -26 -122 -62Z"), hot("#f0622e")); line(x, P("M-94 -24C-96 -4 -92 12 -86 22M-58 -6C-60 14 -56 28 -50 40M-16 -6C-12 12 -14 24 -18 34M16 -24C18 -4 12 12 6 22"), 5, "#b8401a"); x.restore();
        ink(x, P("M-42 -52C-58 -58 -88 -52 -104 -28C-84 -30 -60 -24 -42 -34C-24 -24 0 -30 20 -28C4 -52 -26 -58 -42 -52Z"), hot("#ff7d42"), 5);
        brow(x, S, [-118, -106, -66, -92], [-20, -92, 34, -110], 15, "#f0622e"); if (S.squint) for (const [px, m] of [[-86, 1], [4, -1]]) line(x, P(`M${px - 12 * m} -86L${px + 12 * m} -76L${px - 12 * m} -66`), 6.5); else { lid(x, -88, -78, S, "#6a4a2a", "#bf835f"); lid(x, 4, -80, S, "#6a4a2a", "#bf835f"); } { const n = new Path2D(); n.ellipse(-42, -62, 18, 14, 0, 0, TAU); ink(x, n, hot("#e09372"), 5); }
        if (S.big > .1) ink(x, P("M-66 -28C-54 -32 -28 -32 -16 -28C-16 -6 -28 4 -41 4C-54 4 -66 -6 -66 -28Z"), "#6b2438", 4.5); else line(x, P(S.sad || S.shy ? "M-62 -18Q-52 -30 -41 -22Q-30 -14 -20 -26" : "M-60 -24Q-41 -12 -22 -24"), 5.5);
      },
      up: [182, -84],
    },
    deckard: {
      ults: ["stayawhileandlisten", "lorenado"],
      mitt: "#e6b793",
      skin: "#e6b793", body: LOAF, desk: ["#f6eeda", "#4a6fa0"], pad: "#55504a", lit: "#ffd98a", ...ARMS,
      back(x, S) { // every scroll he owns, and the staff
        for (const [px, py, a, l] of [[-150, -60, -.5, 96], [-176, -26, -.9, 86], [-118, -96, -.16, 88]]) turn(x, px, py, a + S.tail * .05 - (S.highL ? .2 : 0), () => { ink(x, P(`M-20 30V${-l}H20V30Z`), "#efe0b8"); const e = new Path2D(); e.ellipse(0, -l, 20, 11, 0, 0, TAU); ink(x, e, "#fbf3da", 5); const i = new Path2D(); i.ellipse(0, -l, 8, 4, 0, 0, TAU); line(x, i, 4, "#b89a5a"); line(x, P(`M-20 ${-l + 40}H20`), 9, "#b8433a"); });
        turn(x, 150, -60, .16 + S.tail * .08, () => { const s = P("M4 90C-6 30 8 -20 0 -74C-6 -112 22 -134 44 -118C62 -104 50 -80 32 -84"); line(x, s, 28); line(x, s, 16, "#8a6a48"); line(x, P("M0 40C-2 20 4 0 4 -20"), 4, "#6b4f34"); });
      },
      on(x) {
        fill(x, P("M74 -200C116 -150 122 -86 92 -36C70 -8 40 0 0 6L-260 10V110H260V-200Z"), "#5f8fb8"); line(x, P("M66 -190C116 -150 122 -86 92 -36C70 -8 40 0 0 6L-220 10"), 5); line(x, P("M124 -120C140 -86 136 -50 114 -20M150 -90C158 -60 152 -30 134 0"), 5, "#416a92"); line(x, P("M-84 -132Q-46 -144 -6 -134M-74 -116Q-44 -124 -14 -118"), 4.5, "#bf8a66"); fill(x, P("M-96 -150C-92 -160 -78 -166 -66 -166C-74 -160 -84 -152 -96 -150Z"), "#fbe3cd");
      },
      paint(x, l, high) { const t = high ? .1 : .3, e = high ? .52 : .66; band(x, l, t, e, "#5f8fb8"); band(x, l, e - .1, e, "#dfe8ee"); for (const q of [e, e - .1]) line(x, path([l.pos(q, -1.3), l.pos(q, 1.3)]), 5); },
      face(x, S) {
        ink(x, P("M-118 -58C-104 -46 -92 -56 -76 -52C-60 -60 -26 -60 -8 -54C8 -56 22 -48 40 -62C52 -20 40 24 20 54C16 44 10 42 4 50C-4 66 -18 78 -38 94C-46 82 -54 72 -60 60C-66 50 -74 52 -80 62C-104 30 -128 -14 -118 -58Z"), hot("#ffffff")); line(x, P("M-88 -20C-90 6 -84 28 -76 42M-56 -2C-58 20 -54 40 -46 58M-20 -2C-16 18 -20 36 -28 52M12 -20C14 4 8 24 0 38"), 4.5, "#c9ced6"); ink(x, P("M-42 -50C-60 -56 -88 -50 -100 -28C-82 -28 -60 -22 -42 -32C-24 -22 -2 -28 16 -28C4 -50 -24 -56 -42 -50Z"), hot("#ffffff"), 4.5);
        for (const [a, b] of S.shy || S.sad ? [[-108, -4], [-20, 4]] : [[-108, 0], [-20, 0]]) { x.save(); x.translate(a + 26, -100); x.rotate(b * .05 + (a < -50 ? .14 : -.14)); ink(x, P("M-32 6C-26 -12 20 -14 32 0C28 12 10 8 0 12C-10 8 -22 14 -32 6Z"), hot("#ffffff"), 4.5); x.restore(); }
        lid(x, -88, -76, S, "#5a86c8", "#bf8a66"); lid(x, 4, -78, S, "#5a86c8", "#bf8a66"); { const n = new Path2D(); n.ellipse(-42, -62, 15, 13, 0, 0, TAU); ink(x, n, hot("#d99a78"), 4.5); }
        if (S.big > .1) ink(x, P("M-60 -30C-50 -34 -32 -34 -22 -30C-22 -12 -32 -4 -41 -4C-52 -4 -60 -12 -60 -30Z"), "#6b2438", 4.5); else if (S.sad || S.shy) line(x, P("M-58 -20Q-50 -30 -41 -22Q-32 -14 -24 -26"), 5);
      },
      up: [180, -76],
    },
    liming: {
      sleeve: "#4a3560",
      ults: ["waveofforce", "disintegrate"],
      mitt: "#2a2433",
      skin: "#e2b795", body: LOAF, desk: ["#f8effc", "#6a2f9a"], pad: "#443a52", lit: "#c98aff", plate: true, ...ARMS,
      orb(x, r, t) { glow(x, "#a24dff", () => { const o = new Path2D(); o.arc(0, 0, r, 0, TAU); ink(x, o, "#8a3df0"); }); const o = new Path2D(); o.arc(0, 0, r - 4, 0, TAU); x.save(); x.clip(o); line(x, P(`M${-r} ${8 * Math.sin(t * 3)}C${-r / 2} ${-r * .6} ${r / 3} ${r * .7} ${r} ${-6 * Math.sin(t * 3)}`), 8, "#d9a8ff"); const i = new Path2D(); i.arc(-r * .35, -r * .4, r * .24, 0, TAU); fill(x, i, "#fff"); x.restore(); },
      back(x, S) {
        turn(x, 92, -120, .3 + S.tail * .3, () => { ink(x, P("M-60 -40C-10 -66 50 -40 70 16C82 60 74 100 60 128C48 110 40 108 30 116C20 100 6 98 -8 104C-40 60 -70 10 -60 -40Z"), hot("#2b2140")); line(x, P("M20 -20C44 10 52 50 50 86"), 6, "#6a4aa8"); }); turn(x, 4, -178, S.tail * .2, () => { const e = new Path2D(); e.ellipse(0, -14, 40, 34, 0, 0, TAU); ink(x, e, hot("#2b2140")); line(x, P("M-14 -34Q4 -42 20 -30"), 6, "#6a4aa8"); });
        turn(x, -162, -46, S.highL ? -.3 : 0, () => { ink(x, P("M62 70V-44C40 -66 6 -66 -14 -56L-58 -92L-56 -36L-96 -40L-66 0C-66 26 -60 50 -50 70Z"), hot("#e0ad45")); ink(x, P("M40 60V-24C20 -38 -8 -36 -22 -26C-38 -8 -40 30 -30 60Z"), hot("#4a3560"), 5); });
        if (!S.gone) { x.save(); x.translate(...(S.high ? [198, -172 + 4 * Math.sin(S.t * 5)] : [206, -146 + 6 * Math.sin(S.t * 2.4)])); HEROES.liming.orb(x, 26, S.t); x.restore(); }
      },
      on(x) {
        const e = "M-170 0C-160 -60 -140 -104 -112 -122C-104 -142 -72 -146 -44 -134C-8 -146 40 -140 68 -110C92 -80 96 -34 92 20"; fill(x, P(e + "L220 20V-220H-220V0Z"), "#2b2140"); line(x, P(e), 5); line(x, P("M58 -150C96 -122 118 -80 120 -20M-120 -138C-104 -156 -84 -166 -60 -170M20 -130C52 -118 72 -88 74 -44"), 5.5, "#6a4aa8"); fill(x, P("M-260 12C-140 0 60 0 260 8V110H-260Z"), "#4a3560"); line(x, P("M-220 12C-140 0 60 0 220 8"), 16); line(x, P("M-220 12C-140 0 60 0 220 8"), 8, "#e0ad45");
      },
      paint(x, l, high) { sleeve(x, l, high, "#4a3560"); const [a, b] = high ? [.32, .52] : [.42, .62]; band(x, l, a, b, "#e0ad45"); for (const q of [a, b]) line(x, path([l.pos(q, -1.3), l.pos(q, 1.3)]), 4.5); const p = l.pos((a + b) / 2, .1), g = new Path2D(); g.arc(p[0], p[1], 7, 0, TAU); ink(x, g, "#d04dff", 4); },
      face(x, S) {
        ink(x, P("M-48 -140C-70 -136 -104 -126 -118 -98C-130 -70 -130 -30 -122 0C-116 -26 -110 -52 -102 -68C-92 -96 -72 -116 -40 -122C-6 -120 30 -112 52 -76C50 -112 6 -146 -48 -140Z"), hot("#2b2140"), 5); line(x, P("M-60 -130C-92 -118 -112 -94 -116 -56"), 5, "#6a4aa8");
        turn(x, -28, -150, .02 + S.tail * .04, () => { ink(x, P("M-104 26L-122 -26L-78 -2L-70 -48L-40 -12L-4 -84L26 -12L58 -46L66 -2L106 -22L92 28C50 -6 -50 -6 -104 26Z"), hot("#f0c040")); line(x, P("M-86 14C-40 -8 40 -8 78 14"), 5, "#a87314"); ink(x, P("M-4 -46L10 -24L-4 -4L-18 -24Z"), hot("#d04dff"), 4.5); });
        brow(x, S, [-108, -100, -68, -88], [-20, -88, 24, -102], 8, "#2b2140"); lid(x, -86, -72, S, "#ffb03a", "#b98058"); lid(x, 4, -74, S, "#ffb03a", "#b98058"); if (!S.blink && !S.shy && !S.joy) for (const m of [[-99, -78, -112, -87], [18, -80, 31, -90]]) line(x, P(`M${m[0]} ${m[1]}L${m[2]} ${m[3]}`), 6);
        line(x, P("M-42 -64Q-50 -55 -41 -53"), 4, "#b07a55"); if (S.whistle) { const e = new Path2D(); e.arc(-46, -34, 6.5, 0, TAU); ink(x, e, "#4a1a5a", 5.5); } else if (S.big > .1) ink(x, P("M-60 -40C-50 -46 -32 -46 -22 -40C-22 -20 -30 -12 -40 -12C-52 -12 -60 -22 -60 -40Z"), "#4a1a5a", 5); else if (S.sad || S.shy) line(x, P("M-58 -30Q-48 -42 -40 -34Q-32 -26 -22 -36"), 6.5, "#7a2f9a"); else ink(x, P("M-60 -34C-52 -40 -46 -40 -40 -36C-34 -40 -26 -42 -16 -42C-24 -24 -48 -20 -60 -34Z"), hot("#8a3aa8"), 3.5);
      },
      top(x, S) { turn(x, S.high ? 122 : 126, S.high ? -32 : -38, tilt(S), () => { ink(x, P("M-50 28C-56 -14 -30 -42 0 -42L26 -74L36 -34L76 -44L52 -6L56 28C24 42 -20 42 -50 28Z"), hot("#e0ad45")); ink(x, P("M-32 18C-34 -8 -14 -24 8 -22C28 -20 38 -2 36 18C16 26 -14 26 -32 18Z"), hot("#4a3560"), 4.5); const g = new Path2D(); g.arc(2, 0, 9, 0, TAU); ink(x, g, hot("#d04dff"), 4); }); },
      up: [182, -88],
    },
    gall: {
      ults: ["twistingnether", "shadowboltvolley"],
      skin: "#d99a5e", body: LOAF, desk: ["#f3e6d6", "#5a2f7a"], pad: "#4a3a56", lit: "#c77aff", ...ARMS,
      back(x, S) { // Cho: the other head, who does the walking
        turn(x, -164 + 34 * (S.butt || 0), -70 + 96 * (S.duck || 0), (S.highL ? -.2 : 0) + S.tail * .1 - .06 + .5 * (S.butt || 0), () => {
          turn(x, 10, -76, S.tail * .4, () => { ink(x, P("M-16 10C-34 -10 -36 -40 -14 -56C-10 -44 -4 -44 0 -58C8 -44 12 -42 22 -52C38 -34 30 -8 18 10Z"), hot("#241c22")); ink(x, P("M-20 12L-16 -10H18L22 12Z"), hot("#b32a3a"), 5); });
          ink(x, P("M84 100L78 -30C66 -70 24 -84 -10 -76C-48 -66 -60 -36 -54 0C-54 40 -50 70 -44 100Z"), hot("#d99a5e")); fill(x, P("M-32 -70C-20 -50 -2 -44 8 -52C20 -44 38 -50 48 -66C20 -84 -10 -80 -32 -70Z"), hot("#b32a3a"));
          line(x, P("M-40 -34L-12 -24M8 -24L34 -36"), 8); if (S.dizzy || S.spin) { lid(x, -28, -8, { ...S, dizzy: true }); lid(x, 22, -8, { ...S, dizzy: true }); } else for (const px of [-26, 20]) { if (S.blink || S.joy) line(x, P(`M${px - 8} -8H${px + 8}`), 5); else { const e = new Path2D(); e.arc(px, -9, 7.5, 0, TAU); fill(x, e, INK); } }
          { const n = new Path2D(); n.ellipse(-6, 6, 12, 8, 0, 0, TAU); ink(x, n, hot("#c98548"), 4); } line(x, P("M-34 30Q-6 20 24 30"), 6); for (const px of [-26, 14]) ink(x, P(`M${px - 7} 28L${px} 10L${px + 8} 26Z`), "#f7f1df", 4);
        });
      },
      on(x) { fill(x, P("M-140 -110C-104 -150 -60 -168 -10 -170C40 -170 88 -140 100 -100C76 -118 40 -126 0 -122C-46 -126 -96 -120 -140 -86Z"), "#b32a3a"); line(x, P("M88 -64C76 -50 70 -36 72 -20M112 -74C102 -58 98 -40 100 -24M136 -60C126 -44 122 -30 124 -12"), 9, "#b3503a"); fill(x, P("M-260 26C-140 14 60 14 260 22V110H-260Z"), "#5a4a44"); line(x, P("M-220 26C-140 14 60 14 220 22"), 5); },
      paint(x, l, high) { const [a, b] = high ? [.24, .5] : [.42, .62]; band(x, l, a, b, "#6b6470"); for (const q of [a, b]) line(x, path([l.pos(q, -1.3), l.pos(q, 1.3)]), 4.5); for (const s of [-.5, .5]) { const p = l.pos((a + b) / 2, s), e = new Path2D(); e.arc(p[0], p[1], 6, 0, TAU); ink(x, e, "#c9c4d0", 3.5); } },
      face(x, S) {
        turn(x, -34, -156, S.ear * .1, () => { ink(x, P("M-26 16C-22 -20 -10 -58 8 -86C14 -52 24 -16 26 12C10 22 -12 24 -26 16Z"), hot("#e9dcc0")); line(x, P("M-16 -8Q4 0 20 -10M-10 -30Q4 -24 14 -32"), 4.5, "#b7a47c"); });
        ink(x, P("M-104 -34C-84 -46 -60 -42 -40 -44C-20 -42 8 -46 28 -38C38 -6 24 26 6 48C-2 38 -8 42 -14 56C-24 48 -32 52 -42 74C-52 52 -58 46 -68 54C-76 40 -84 38 -90 42C-106 18 -112 -10 -104 -34Z"), hot("#8a4a2a")); line(x, P("M-74 6C-74 20 -70 30 -64 38M-40 10V48M-10 8C-10 22 -14 32 -20 40"), 5, "#643218");
        const ex = -40, ey = -86; if (S.dizzy || S.dead) { x.save(); x.translate(ex, ey); x.scale(1.7, 1.7); lid(x, 0, 0, S); x.restore(); } else if (S.joy) line(x, P(`M${ex - 28} ${ey + 10}Q${ex} ${ey - 28} ${ex + 28} ${ey + 10}`), 8); else if (S.blink) line(x, P(`M${ex - 28} ${ey}Q${ex} ${ey + 12} ${ex + 28} ${ey}`), S.shut ? 9 : 7); else { const e = new Path2D(); e.ellipse(ex, ey, 33, S.shy ? 34 : 29, 0, 0, TAU); ink(x, e, "#fff"); const g = S.glance || 0, i = new Path2D(); i.arc(ex - 7 - 6 * g, ey + 1, S.shy ? 8 : 16, 0, TAU); fill(x, i, S.shy ? INK : hot("#8a3df0")); const p = new Path2D(); p.arc(ex - 7 - 6 * g, ey + 1, S.shy ? 0 : 8, 0, TAU); fill(x, p, INK); const w = new Path2D(); w.arc(ex - 13 - 6 * g, ey - 6, 4, 0, TAU); fill(x, w, "#fff"); const b = S.shy ? 0 : 7 + S.bored * 22; if (b) { x.save(); x.beginPath(); x.rect(ex - 40, ey - 40, 80, 11 + b); x.clip(); ink(x, e, hot("#b32a3a")); x.restore(); line(x, P(`M${ex - 32} ${ey - 29 + b}H${ex + 32}`), 6); } }
        line(x, P(S.shy || S.sad ? `M${ex - 40} -118Q${ex} -142 ${ex + 40} -118` : `M${ex - 46} -124L${ex} -110L${ex + 46} -126`), 10); { const n = new Path2D(); n.ellipse(-42, -48, 14, 9, 0, 0, TAU); ink(x, n, hot("#c98548"), 4.5); }
        if (S.big > .1) ink(x, P("M-74 -28C-56 -34 -26 -34 -8 -28C-8 0 -24 10 -41 10C-58 10 -74 0 -74 -28Z"), "#5a2030", 5); else line(x, P("M-72 -22Q-41 -10 -10 -24"), 5.5); for (const m of [-1, 1]) ink(x, P(`M${-41 + m * 32} -14L${-41 + m * 36} -40L${-41 + m * 16} -16Z`), "#f7f1df", 4.5);
      },
      up: [180, -78],
    },
    tassadar: {
      ults: ["archon", "blackhole"],
      skin: "#8f97a6", body: P("M-152 60C-160 -14 -154 -76 -124 -118C-104 -146 -88 -156 -74 -178C-62 -198 -52 -216 -40 -234C-26 -214 -8 -198 14 -184C74 -160 122 -134 142 -82C156 -40 160 10 160 60Z"), blob: P("M-150 0C-162 -50 -150 -88 -124 -118C-104 -146 -88 -156 -74 -178C-62 -198 -52 -216 -40 -234C-26 -214 -8 -198 14 -184C74 -160 122 -134 142 -82C152 -50 162 -20 152 8C138 36 60 40 0 40C-70 40 -138 34 -150 0Z"), desk: ["#f4f0e0", "#c4922e"], pad: "#44506a", lit: "#5cc8ff", plate: true, ...ARMS,
      back(x, S) { // the cords at the back of his head, bound in gold
        const c = S.cut ? [] : [[78, -120, .5, 0], [96, -96, .85, 1]]; for (const [px, py, a, i] of c) turn(x, px, py, a + S.tail * .35, () => { const d = P(`M-22 20C-24 -30 -10 -70 24 -92C52 -70 40 -30 24 24Z`); ink(x, d, hot("#4a5164")); line(x, P("M-20 -14Q4 -26 32 -16"), 17); line(x, P("M-20 -14Q4 -26 32 -16"), 9, "#f0c040"); });
        turn(x, -164, -46, S.highL ? -.3 : 0, () => { ink(x, P("M62 72V-34C44 -72 -8 -80 -44 -56L-88 -20C-78 20 -66 50 -56 72Z"), hot("#f7f4ea")); line(x, P("M-74 -14C-40 -50 8 -56 46 -26"), 15, "#e0ad45"); const e = new Path2D(); e.arc(-20, 10, 19, 0, TAU); ink(x, e, "#e0ad45", 5); const g = new Path2D(); g.arc(-20, 10, 10, 0, TAU); fill(x, g, "#5cc8ff"); });
      },
      on(x) { fill(x, P("M-140 -92C-104 -116 -76 -108 -40 -124C-6 -108 26 -114 56 -88C76 -140 30 -190 -40 -250C-110 -190 -146 -140 -140 -92Z"), "#c3cad6"); line(x, P("M-82 -160C-78 -146 -84 -134 -92 -126M4 -168C-2 -152 6 -142 14 -130M48 -148C44 -134 54 -124 62 -112M96 -122C88 -110 92 -98 100 -88"), 5, "#7d8494"); fill(x, P("M-260 -4C-140 -14 -70 -4 -40 16C-6 -4 60 -14 260 -4V110H-260Z"), "#e0ad45"); line(x, P("M-220 -4C-140 -14 -70 -4 -40 16C-6 -4 60 -14 220 -4"), 5); },
      paint(x, l, high) { const [a, b] = high ? [.26, .56] : [.44, .7]; band(x, l, a, b, "#e0ad45"); for (const q of [a, b]) line(x, path([l.pos(q, -1.3), l.pos(q, 1.3)]), 4.5); const p = l.pos((a + b) / 2, 0), e = new Path2D(); e.arc(p[0], p[1], 8, 0, TAU); ink(x, e, "#5cc8ff", 4); for (const o of [-9, 9]) line(x, path([l.pos(.86, o / 27), l.pos(1, o / 27)]), 4.5); },
      face(x, S) {
        fill(x, P("M-40 -230C-26 -210 -8 -196 14 -182L2 -136L-24 -146L-38 -128Z"), "rgba(255,255,255,.3)"); line(x, P("M14 -182L2 -136L-24 -146M-74 -176L-66 -140L-40 -126"), 4.5, "#7d8494"); line(x, P("M-40 -206C-44 -186 -36 -168 -40 -148"), 5, "#7d8494"); line(x, P("M-62 -48C-58 -36 -54 -28 -48 -22M-18 -48C-22 -36 -26 -28 -32 -22M-40 -50V-26"), 5.5, "#5a6274");
        ink(x, P("M-140 -22C-104 -26 -76 -20 -40 2C-6 -20 28 -28 66 -24L58 4L-14 34L-40 62L-66 34L-134 4Z"), hot("#eab43a")); line(x, P("M-122 -10C-92 -10 -66 0 -40 18C-14 0 14 -10 48 -10"), 5, "#a87314"); ink(x, P("M-40 4L-20 24L-40 48L-60 24Z"), hot("#5cc8ff"), 5); line(x, P("M-48 22L-40 13"), 4.5, "#fff"); // no mouth: he thinks it at you
        for (const m of [-1, 1]) line(x, P(S.shy || S.sad ? `M${-40 + m * 24} -106L${-40 + m * 74} -94` : `M${-40 + m * 20} -88L${-40 + m * 76} -110`), 13, "#5a6274");
        glow(x, "#3da8ff", () => { for (const [px, m] of [[-84, 1], [4, -1]]) { const py = -76; if (S.dead || S.dizzy) lid(x, px, py, S); else if (S.shy && !S.blink) oops(x, px, py, 16); else if (S.joy) line(x, P(`M${px - 14} ${py + 5}Q${px} ${py - 15} ${px + 14} ${py + 5}`), 8, "#c4ecff"); else if (S.blink) line(x, P(`M${px - 13} ${py}H${px + 13}`), S.shut ? 7 : 5, "#c4ecff"); else { const b = S.big > .1 ? 5 : 0; fill(x, P(`M${px - 20 * m} ${py - 12 - b + S.bored * 9}L${px + 18 * m} ${py + 1}C${px + 10 * m} ${py + 13 + b} ${px - 10 * m} ${py + 13 + b} ${px - 20 * m} ${py - 12 - b + S.bored * 9}Z`), "#c4ecff"); } } });
      },
      top(x, S) { turn(x, S.high ? 122 : 126, S.high ? -34 : -40, tilt(S), () => { ink(x, P("M-52 28C-60 -18 -28 -50 10 -48C48 -44 72 -14 64 26C28 42 -18 44 -52 28Z"), hot("#f7f4ea")); line(x, P("M-38 16C-42 -14 -18 -32 10 -32C36 -30 50 -8 48 14"), 11, hot("#e0ad45")); const e = new Path2D(); e.arc(6, 4, 14, 0, TAU); ink(x, e, hot("#5cc8ff"), 5); }); },
      up: [182, -84],
    },
    sonya: {
      ults: ["wrathoftheberserker", "leap"],
      skin: "#ecb492", body: LOAF, desk: ["#f4e8d8", "#7a4a34"], pad: "#50443e", lit: "#ff8a4a", plate: true, ...ARMS,
      back(x, S) { // a wild mane, bone and iron on her shoulders
        turn(x, 96, -90, .3 + S.tail * .4, () => ink(x, P("M-60 -60C-10 -84 54 -56 70 0C84 40 76 78 90 104C70 98 62 104 58 120C44 100 30 104 18 116C-20 70 -60 10 -60 -60Z"), "#f07a24"));
        for (const m of [-1, 1]) turn(x, m < 0 ? -166 : 166, -30, m < 0 ? (S.highL ? -.3 : 0) : S.high ? -.1 : 0, () => { x.scale(m, 1); for (const [a, b, r] of [[-6, -44, -.2], [30, -36, .35], [54, -4, .9]]) turn(x, a, b, r, () => ink(x, P("M-14 12C-10 -14 -4 -34 8 -50C12 -30 16 -8 14 12Z"), hot("#f2ead4"), 5)); ink(x, P("M-46 72V-24C-30 -56 24 -58 52 -28C66 0 66 40 58 72Z"), hot("#7d7a80")); line(x, P("M-32 -14C-14 -36 18 -36 38 -16M-34 20C-14 4 20 4 44 20"), 6, "#a9a6ae"); });
      },
      on(x) { const e = "M-170 0C-160 -50 -140 -100 -112 -114C-96 -96 -84 -100 -70 -124C-50 -112 -16 -110 -4 -130C18 -108 56 -108 70 -84C88 -50 78 -16 92 30"; fill(x, P(e + "L220 30V-220H-220V0Z"), "#f07a24"); line(x, P(e), 5); line(x, P("M-70 -124C-72 -142 -64 -160 -50 -172M-4 -130C2 -150 20 -166 42 -170M60 -112C84 -96 104 -60 108 -16M-112 -114C-116 -124 -116 -136 -110 -146"), 5, "#b84e10"); fill(x, P("M-260 24C-140 12 60 12 260 20V110H-260Z"), "#6b4a34"); line(x, P("M-220 24C-140 12 60 12 220 20"), 5); },
      paint(x, l, high) { const [a, b] = high ? [.26, .56] : [.44, .7]; for (const o of [-.14, -.05]) line(x, path([l.pos(a + o, -1.3), l.pos(a + o + .07, 1.3)]), 7, "#5a9ad8"); band(x, l, a, b, "#6b4a34"); for (const q of [a, b]) line(x, path([l.pos(q, -1.3), l.pos(q, 1.3)]), 4.5); for (const s of [-.6, 0, .6]) { const p = l.pos((a + b) / 2, s), e = new Path2D(); e.arc(p[0], p[1], 5, 0, TAU); fill(x, e, "#e9dcc0"); } },
      face(x, S) {
        line(x, P("M-118 -58L-78 -50"), 12, "#5a9ad8"); line(x, P("M-112 -40L-80 -34"), 9, "#5a9ad8"); line(x, P("M50 -62L14 -52"), 12, "#5a9ad8"); line(x, P("M46 -44L18 -36"), 9, "#5a9ad8"); brow(x, S, [-116, -106, -66, -90], [-20, -90, 32, -110], 11, "#b84e10"); lid(x, -88, -76, S, "#7fc4e8", "#c58c6c"); lid(x, 4, -78, S, "#7fc4e8", "#c58c6c"); line(x, P("M-42 -68Q-54 -56 -40 -52"), 5, "#bd8262");
        if (S.big > .1) { ink(x, P("M-74 -40C-54 -48 -28 -48 -8 -40C-8 -12 -22 -2 -41 -2C-60 -2 -74 -12 -74 -40Z"), "#6b2438", 5.5); fill(x, P("M-68 -40C-50 -45 -32 -45 -14 -40L-16 -32H-66Z"), "#fff"); } else line(x, P(S.sad || S.shy ? "M-62 -32Q-52 -44 -42 -36Q-32 -28 -22 -40" : S.joy ? "M-62 -38Q-41 -22 -20 -38" : "M-62 -30Q-42 -40 -22 -30"), 6);
      },
      top(x, S) { x.save(); x.clip(HEROES.sonya.body); const d = P("M60 -96C84 -66 84 -44 78 -22C88 -30 94 -28 100 -14C108 -30 118 -30 126 -14C134 -28 146 -28 176 -10V-210H30Z"); fill(x, d, "#f07a24"); line(x, P("M66 -90C84 -66 84 -44 78 -22C88 -30 94 -28 100 -14C108 -30 118 -30 126 -14C134 -28 146 -28 176 -10"), 6); line(x, P("M60 -112C84 -96 104 -64 106 -34M96 -132C120 -108 134 -78 134 -40"), 5, "#b84e10"); x.restore(); },
      up: [180, -80],
    },
    yrel: {
      sleeve: "#d9a441",
      ults: ["ardentdefender", "sacredground"],
      mitt: "#d9a441",
      skin: "#9fc0f0", body: LOAF, desk: ["#fdf6e8", "#c08a34"], pad: "#565070", lit: "#ff8af0", plate: true, ...ARMS,
      back(x, S) { // her crystal hammer
        turn(x, 134, -118, .45 + S.tail * .06, () => { line(x, P("M0 40V-40"), 23); line(x, P("M0 40V-40"), 11, "#d9a441"); glow(x, "#ff5af0", () => ink(x, P("M-42 -100L-20 -124H22L44 -100L36 -48L0 -34L-36 -48Z"), hot("#d23df0"))); line(x, P("M-20 -120L-14 -46M22 -120L14 -46"), 5, "#ffb0ff"); });
        turn(x, -166, -44, S.highL ? -.3 : 0, () => { ink(x, P("M64 72V-46C36 -76 -22 -70 -54 -42L-90 -6L-74 14L-78 34L-60 44L-56 72Z"), hot("#fbf1dc")); line(x, P("M-76 -6C-44 -40 4 -54 48 -36"), 14, "#d9a441"); line(x, P("M-20 -38L-34 60M20 -40L18 60"), 5, "#d9a441"); const e = new Path2D(); e.arc(-6, 8, 18, 0, TAU); ink(x, e, "#d23df0", 5); });
      },
      on(x) { const e = "M-170 0C-158 -56 -140 -102 -112 -116C-80 -128 -50 -120 -30 -130C-34 -110 -10 -108 18 -114C56 -108 80 -72 84 20"; fill(x, P(e + "L220 20V-220H-220V0Z"), "#eef1fb"); line(x, P(e), 5); line(x, P("M-30 -130C-34 -146 -30 -162 -18 -174M44 -130C84 -112 104 -66 104 -10M-104 -140C-92 -156 -76 -166 -58 -172"), 5, "#b8c0de"); fill(x, P("M-260 12C-140 0 60 0 260 8V110H-260Z"), "#d9a441"); line(x, P("M-220 12C-140 0 60 0 220 8"), 5); },
      paint(x, l, high) { sleeve(x, l, high, "#d9a441"); const [a, b] = high ? [.34, .56] : [.44, .66]; band(x, l, a, b, "#fbf1dc"); for (const q of [a, b]) line(x, path([l.pos(q, -1.3), l.pos(q, 1.3)]), 4.5); const p = l.pos((a + b) / 2, 0), e = new Path2D(); e.arc(p[0], p[1], 8, 0, TAU); ink(x, e, "#d23df0", 4); },
      face(x, S) {
        for (const m of [-1, 1]) { x.save(); x.translate(m < 0 ? -104 : 50, -148); x.scale(m, 1); x.rotate(S.ear * .08); const h = P("M-34 16C-30 -22 0 -46 34 -40C70 -34 88 0 74 30C66 50 40 52 34 36C46 36 52 22 44 10C34 -4 12 4 2 26C-10 34 -26 30 -34 16Z"); ink(x, h, hot("#8fa3d8")); line(x, P("M-10 -8L2 14M14 -26L18 -6M42 -30L36 -8M66 -12L48 2"), 5, "#6a7cb4"); x.restore(); }
        turn(x, -28, -140, 0, () => { line(x, P("M-56 16C-30 -4 20 -4 48 16"), 17); line(x, P("M-56 16C-30 -4 20 -4 48 16"), 9, "#f0c040"); ink(x, P("M-4 -32L18 -4L-4 22L-26 -4Z"), hot("#e0304a"), 5.5); });
        brow(x, S, [-110, -102, -68, -94], [-20, -94, 24, -104], 8, "#b8c0de"); if (S.shy || S.dizzy || S.dead) { lid(x, -86, -74, S); lid(x, 4, -76, S); } else glow(x, "#5aa8ff", () => { for (const px of [-86, 4]) { if (S.joy) line(x, P(`M${px - 12} -69Q${px} -88 ${px + 12} -69`), 7, "#f2fbff"); else if (S.blink) line(x, P(`M${px - 11} -73H${px + 11}`), S.shut ? 8 : 5.5, "#f2fbff"); else { const e = new Path2D(); e.ellipse(px, -74, 13, 14 - S.bored * 8, 0, 0, TAU); fill(x, e, "#f2fbff"); } } });
        for (const px of [-76, -8]) { line(x, P(`M${px} -14Q${px - 6} 12 ${px + 3} 34`), 15); line(x, P(`M${px} -14Q${px - 6} 12 ${px + 3} 34`), 7, "#7f9ede"); } line(x, P("M-42 -62Q-50 -54 -41 -51"), 4, "#7893cc"); say(x, S, -40, -36, 21, "M-60 -38Q-40 -20 -18 -40");
      },
      top(x, S) { turn(x, S.high ? 122 : 126, S.high ? -34 : -40, tilt(S), () => { ink(x, P("M-52 26L-58 -8L-36 -38L4 -50L42 -38L64 -8L58 26C24 42 -18 42 -52 26Z"), hot("#fbf1dc")); line(x, P("M-44 14C-38 -18 -16 -34 4 -34C28 -34 48 -16 50 12"), 9, hot("#d9a441")); const e = new Path2D(); e.arc(4, 2, 14, 0, TAU); ink(x, e, hot("#d23df0"), 5); }); },
      up: [182, -88],
    },
    sylvanas: {
      sleeve: "#3d2f55",
      ults: ["mindcontrol", "wailingarrow"],
      mitt: "#3d2f55",
      skin: "#8fb4e0", body: LOAF, desk: ["#efeaf6", "#5a3580"], pad: "#443a55", lit: "#c76aff", plate: true, ...ARMS,
      back(x, S) { // ears, arrows, and skulls for shoulders
        for (const [a, b, r] of [[-150, -96, -.62], [-134, -84, -.5], [-166, -78, -.8]]) turn(x, a, b, r + S.tail * .05, () => { line(x, P("M0 30V-50"), 14); line(x, P("M0 30V-50"), 5, "#c9b79a"); ink(x, P("M0 -86L18 -70V-32L0 -44L-18 -32V-70Z"), hot("#f4f1f6"), 5); });
        turn(x, 114, -116, .32 + S.ear * .35, () => { ink(x, P("M-34 34C-30 -20 0 -80 64 -128C58 -60 44 -4 10 40Z"), hot("#8fb4e0")); line(x, P("M-6 14C4 -20 20 -54 42 -84"), 6, "#6a8cc0"); });
        turn(x, -104, -122, -.42 - S.ear * .35, () => { x.scale(-1, 1); ink(x, P("M-34 34C-30 -20 0 -76 50 -112C48 -56 40 -4 10 40Z"), hot("#8fb4e0")); line(x, P("M-6 14C4 -20 18 -50 34 -74"), 6, "#6a8cc0"); });
        turn(x, -174, -30, S.highL ? -.3 : 0, () => { ink(x, P("M66 72V-20L40 -44L-6 -40L-64 -76L-48 -30L-92 -22L-60 10L-66 72Z"), hot("#5a3580")); ink(x, P("M-34 -20C-34 -46 16 -46 18 -18C18 -6 12 2 6 4V18H-22V4C-30 0 -34 -8 -34 -20Z"), hot("#eee6d2"), 5); for (const px of [-20, 4]) { const e = new Path2D(); e.arc(px, -16, 7, 0, TAU); fill(x, e, INK); const f = new Path2D(); f.arc(px, -16, 3, 0, TAU); fill(x, f, "#ff8a3a"); } });
      },
      on(x, S) {
        const h = "M-170 -40C-150 -104 -110 -140 -50 -146C24 -150 86 -112 100 -54C104 -30 96 -4 80 16"; fill(x, P(h + "L220 16V-220H-220V-40Z"), "#8f1f34"); line(x, P(h), 16); line(x, P(h), 7, "#c9c4d6"); line(x, P("M-20 -190C-24 -176 -24 -162 -22 -150M60 -170C90 -146 118 -104 124 -52"), 5, "#5f1022");
        fill(x, P("M-260 22C-140 10 60 10 260 18V110H-260Z"), "#5a3580"); line(x, P("M-220 22C-140 10 60 10 220 18"), 5);
      },
      paint(x, l, high) { sleeve(x, l, high, "#3d2f55"); const [a, b] = high ? [.34, .52] : [.42, .6]; band(x, l, a, b, "#5a3580"); for (const q of [a, b]) { line(x, path([l.pos(q, -1.3), l.pos(q, 1.3)]), 10); line(x, path([l.pos(q, -1.3), l.pos(q, 1.3)]), 4.5, "#c9c4d6"); } },
      face(x, S) {
        brow(x, S, [-108, -104, -68, -90], [-18, -90, 26, -106], 8, "#e8d49a"); lid(x, 4, -74, S, "#ff4a2a", "#6a8cc0"); lid(x, -84, -72, S, "#ff4a2a", "#6a8cc0"); if (!S.blink && !S.shy && !S.joy) for (const m of [[-97, -78, -110, -87], [18, -80, 31, -90]]) line(x, P(`M${m[0]} ${m[1]}L${m[2]} ${m[3]}`), 6); line(x, P("M10 -56L6 -34M-88 -54L-90 -36"), 5.5, "#4a2a6a");
        const w = S.tail * 8; ink(x, P(`M-62 -140C-92 -132 -116 -112 -122 -78C-128 -40 -126 -4 ${-112 + w} 36C-98 30 -92 22 -92 10C-90 18 -84 20 -78 16C-88 -14 -92 -40 -84 -66C-76 -92 -60 -112 -34 -128C-8 -124 24 -114 36 -84C48 -50 44 -20 36 14C44 18 50 16 54 8C56 20 ${64 + w} 30 ${74 + w} 32C82 -10 84 -60 64 -96C40 -134 -10 -150 -62 -140Z`), hot("#f0dfa4"), 5.5); line(x, P("M-68 -128C-96 -112 -110 -86 -110 -50M34 -118C58 -96 66 -66 64 -30"), 5, "#c4ad6a");
        line(x, P("M-42 -62Q-50 -54 -41 -51"), 4, "#6a8cc0"); if (S.big > .1) ink(x, P("M-60 -38C-50 -44 -32 -44 -22 -38C-22 -18 -30 -10 -40 -10C-52 -10 -60 -20 -60 -38Z"), "#2a1838", 5); else if (S.sad || S.shy) line(x, P("M-58 -30Q-48 -42 -40 -34Q-32 -26 -22 -36"), 6.5, "#2a1838"); else ink(x, P("M-58 -32C-52 -38 -46 -38 -40 -34C-34 -38 -28 -38 -22 -32C-28 -23 -50 -23 -58 -32Z"), hot("#2a1838"), 3);
      },
      top(x, S) { turn(x, S.high ? 124 : 128, S.high ? -30 : -36, tilt(S), () => { ink(x, P("M-50 28C-56 -14 -30 -40 0 -40L50 -70L40 -32L78 -26L54 0L58 28C24 42 -20 42 -50 28Z"), hot("#5a3580")); ink(x, P("M-24 -4C-24 -32 30 -32 32 -4C32 8 26 14 20 16V28H-10V16C-20 12 -24 6 -24 -4Z"), hot("#eee6d2"), 5); for (const px of [-8, 16]) { const e = new Path2D(); e.arc(px, 0, 7, 0, TAU); fill(x, e, INK); const f = new Path2D(); f.arc(px, 0, 3, 0, TAU); fill(x, f, "#ff8a3a"); } }); },
      up: [182, -88],
    },
    xul: {
      sleeve: "#4a3a34",
      ults: ["poisonnova", "skeletalmages"],
      mitt: "#4a3a34",
      skin: "#c9c6d6", body: LOAF, desk: ["#eeeade", "#4a5a3a"], pad: "#46463e", lit: "#5cf07a", ...ARMS,
      back(x, S) { // the bone scythe
        if (!S.cut) turn(x, 100, -90, .08 + S.tail * .05, () => { x.scale(-1.06, 1.12); line(x, P("M10 90C14 30 0 -20 4 -84"), 26); line(x, P("M10 90C14 30 0 -20 4 -84"), 14, "#7a6652"); glow(x, "#2fdc7a", () => ink(x, P("M12 -96C-30 -124 -92 -120 -132 -72C-96 -84 -56 -82 -34 -58L4 -60Z"), hot("#2f9a5e"))); line(x, P("M-112 -86C-80 -100 -44 -98 -12 -80"), 6, "#8dffb8"); ink(x, P("M-14 -98L8 -112L30 -94L24 -54L-10 -52Z"), hot("#e6dfca"), 5.5); });
        turn(x, -164, -30, S.highL ? -.3 : 0, () => { ink(x, P("M62 70V-30L26 -52L-6 -38L-46 -60L-54 -22L-76 4L-58 70Z"), hot("#6b5648")); line(x, P("M-38 -34L-30 60M8 -32L6 60"), 5, "#4a3a34"); });
      },
      on(x) { const e = "M-170 -20C-156 -66 -140 -104 -114 -124C-84 -142 -58 -138 -40 -128C-14 -142 34 -142 66 -112C90 -84 86 -30 100 30"; fill(x, P(e + "L220 30V-220H-220V-20Z"), "#eceaf2"); line(x, P(e), 5); line(x, P("M-40 -128C-44 -144 -40 -160 -30 -174M34 -148C74 -130 96 -94 100 -40M-100 -142C-90 -156 -76 -166 -60 -172"), 5, "#aaa6bc"); fill(x, P("M-260 16C-140 4 60 4 260 12V110H-260Z"), "#6b5648"); line(x, P("M-220 16C-140 4 60 4 220 12"), 5); },
      paint(x, l, high) { sleeve(x, l, high, "#4a3a34"); for (const q of high ? [.4, .52] : [.48, .6]) { line(x, path([l.pos(q, -1.3), l.pos(q, 1.3)]), 10); line(x, path([l.pos(q, -1.3), l.pos(q, 1.3)]), 4.5, "#e6dfca"); } },
      face(x, S) {
        for (const px of [-86, 4]) { const e = new Path2D(); e.ellipse(px, -76, 27, 24, 0, 0, TAU); fill(x, e, hot("#7d7892")); } line(x, P("M-112 -46Q-104 -30 -92 -20M30 -48Q22 -30 10 -20"), 5, "#9a96ae"); brow(x, S, [-114, -106, -66, -96], [-20, -96, 32, -110], 9, "#6a6480"); lid(x, -86, -74, S, "#c9f0ff", "#7d7892"); lid(x, 4, -76, S, "#c9f0ff", "#7d7892"); line(x, P("M-42 -70Q-54 -54 -40 -50"), 5, "#9a96ae");
        if (S.big > .1) ink(x, P("M-62 -38C-50 -44 -32 -44 -20 -38C-20 -18 -30 -10 -41 -10C-54 -10 -62 -20 -62 -38Z"), "#3a2a44", 5); else line(x, P(S.sad || S.shy ? "M-62 -30Q-52 -42 -42 -34Q-32 -26 -22 -38" : S.joy ? "M-62 -36Q-41 -22 -20 -36" : "M-62 -28Q-42 -38 -22 -28"), 5.5); ink(x, P("M-56 -8C-50 -14 -32 -14 -26 -8C-28 10 -34 22 -42 34C-50 22 -54 10 -56 -8Z"), hot("#eceaf2"), 5);
        ink(x, P("M-112 -122C-128 -96 -138 -40 -130 8C-122 24 -112 26 -106 14C-114 -28 -108 -74 -94 -108Z"), hot("#eceaf2"), 5); line(x, P("M-118 -84C-124 -54 -124 -24 -120 4"), 4, "#aaa6bc");
      },
      up: [180, -80],
    },
    artanis: {
      ults: ["suppressionpulse", "purifierbeam"],
      skin: "#8a86b8", body: LOAF, desk: ["#f6f4fb", "#b98a3c"], pad: "#4a4868", lit: "#6fd6ff", plate: true, ...ARMS,
      back(x, S) { // the two tall fins of his crown, and the cords
        for (const m of [-1, 1]) turn(x, m * 50 - 24, -140, m * (.1 + S.ear * .06), () => { x.scale(m, 1); ink(x, P("M-20 10L-14 -96L6 -106L10 -50L40 -20L30 20Z"), hot("#d9a75e")); line(x, P("M-4 -86L-4 -40L18 -14"), 7, "#4a4868"); });
        for (const m of [-1, 1]) turn(x, m < 0 ? -168 : 166, -38, m < 0 ? (S.highL ? -.3 : 0) : S.high ? -.15 : 0, () => { x.scale(m, 1); ink(x, P("M-60 72V-40C-30 -70 20 -76 88 -62C78 -40 72 -20 66 -6L58 72Z"), hot("#f1eefa")); line(x, P("M-46 -30C-14 -54 30 -60 74 -52"), 11, "#d9a75e"); ink(x, P("M0 -26L18 -2L0 24L-18 -2Z"), "#5cc8ff", 5); });
      },
      on(x) { fill(x, P("M-260 4C-140 -10 60 -10 260 0V110H-260Z"), "#f1eefa"); line(x, P("M-220 4C-140 -10 60 -10 220 0"), 15); line(x, P("M-220 4C-140 -10 60 -10 220 0"), 7, "#d9a75e"); line(x, P("M96 -110C116 -80 122 -50 118 -20"), 5, "#6a669a"); },
      paint(x, l, high) { const [a, b] = high ? [.26, .58] : [.42, .72]; band(x, l, a, b, "#f1eefa"); for (const q of [a, b]) { line(x, path([l.pos(q, -1.3), l.pos(q, 1.3)]), 11); line(x, path([l.pos(q, -1.3), l.pos(q, 1.3)]), 5, "#d9a75e"); } const p = l.pos((a + b) / 2, 0), e = new Path2D(); e.arc(p[0], p[1], 8, 0, TAU); ink(x, e, "#5cc8ff", 4); for (const o of [-9, 9]) line(x, path([l.pos(.86, o / 27), l.pos(1, o / 27)]), 4.5); },
      face(x, S) {
        for (const [px, r, l] of [[-120, .16, 56], [36, -.16, 60], [58, -.3, 48]]) turn(x, px, -58, r + S.tail * .14, () => { line(x, P(`M0 0V${l}`), 25); line(x, P(`M0 0V${l}`), 13, "#3d3a5c"); for (let y = 8; y < l; y += 14) line(x, P(`M-6 ${y}L6 ${y + 6}`), 4, "#6a669a"); ink(x, P(`M-14 ${l - 8}H14L10 ${l + 26}H-10Z`), hot("#d9a75e"), 5); });
        ink(x, P("M-134 -76C-138 -140 -100 -172 -52 -186L-40 -206L-28 -186C20 -172 62 -138 58 -78L30 -104L-4 -96L-40 -74L-76 -96L-110 -104Z"), hot("#f1eefa")); line(x, P("M-122 -92C-116 -136 -84 -160 -40 -172C2 -160 38 -136 46 -94"), 9, "#d9a75e"); ink(x, P("M-40 -160L-22 -130L-40 -98L-58 -130Z"), "#5cc8ff", 5); line(x, P("M-40 -144L-34 -130"), 5, "#dff6ff");
        ink(x, P("M-72 -48C-60 -54 -20 -54 -8 -48C-8 -22 -18 0 -40 20C-62 0 -72 -22 -72 -48Z"), hot("#f1eefa")); line(x, P("M-40 -46V8"), 6, "#d9a75e");
        glow(x, "#3da8ff", () => { for (const [px, m] of [[-84, 1], [4, -1]]) { const py = -72; if (S.dead || S.dizzy) lid(x, px, py, S); else if (S.shy && !S.blink) oops(x, px, py, 15); else if (S.joy) line(x, P(`M${px - 13} ${py + 5}Q${px} ${py - 14} ${px + 13} ${py + 5}`), 8, "#c4ecff"); else if (S.blink) line(x, P(`M${px - 12} ${py}H${px + 12}`), S.shut ? 7 : 5, "#c4ecff"); else { const b = S.big > .1 ? 5 : 0; fill(x, P(`M${px - 18 * m} ${py - 11 - b + S.bored * 9}L${px + 17 * m} ${py + 2}C${px + 9 * m} ${py + 12 + b} ${px - 9 * m} ${py + 12 + b} ${px - 18 * m} ${py - 11 - b + S.bored * 9}Z`), "#c4ecff"); } } });
      },
      top(x, S) { turn(x, S.high ? 124 : 128, S.high ? -34 : -40, tilt(S), () => { ink(x, P("M-52 28C-60 -16 -30 -46 8 -46L70 -56L58 -22L62 26C28 42 -18 44 -52 28Z"), hot("#f1eefa")); line(x, P("M-38 14C-40 -12 -18 -30 10 -30L52 -38"), 10, hot("#d9a75e")); ink(x, P("M6 -18L22 2L6 24L-10 2Z"), hot("#5cc8ff"), 5); }); },
      up: [184, -84],
    },
    greymane: {
      sleeve: "#6b4a34",
      ults: ["goforthethroat", "cursedbullet"],
      mitt: "#6b4a34",
      skin: "#d6a888", body: LOAF, desk: ["#f4ecda", "#2c3350"], pad: "#454650", lit: "#ffcf5a", plate: true, ...ARMS,
      wolf(x, S) { // what he is when the moon is up
        for (const m of [-1, 1]) { x.save(); x.translate(m < 0 ? -96 : 34, -150); x.rotate(m * (.16 + S.ear * .2)); ink(x, P("M-34 26L-12 -58L36 18Z"), "#5a6072"); fill(x, P("M-14 12L-8 -28L16 10Z"), "#c78a86"); x.restore(); }
        ink(x, P("M-132 -60C-128 -116 -84 -146 -34 -146C24 -146 66 -112 66 -62L84 -48L64 -34L72 -12L48 -8C36 14 4 22 -34 22C-78 22 -108 12 -120 -8L-142 -14L-128 -32L-148 -48Z"), "#5a6072"); ink(x, P("M-92 -44C-92 -70 -64 -84 -40 -84C-14 -84 10 -70 10 -44C10 -10 -12 12 -40 12C-70 12 -92 -10 -92 -44Z"), "#aab0c0"); ink(x, P("M-60 -70C-54 -80 -28 -80 -22 -70C-24 -56 -34 -52 -41 -50C-48 -52 -58 -56 -60 -70Z"), INK, 3); line(x, P("M-41 -50V-34"), 5);
        for (const [px, m] of [[-92, 1], [12, -1]]) { if (S.shy) oops(x, px, -96, 16); else if (S.joy) line(x, P(`M${px - 13} -90Q${px} -110 ${px + 13} -90`), 6.5); else { const e = P(`M${px - 18 * m} -110L${px + 16 * m} -96C${px + 8 * m} -84 ${px - 8 * m} -84 ${px - 18 * m} -110Z`); ink(x, e, "#ffd24a", 5); const p = new Path2D(); p.arc(px, -97, 4, 0, TAU); fill(x, p, INK); } }
        if (S.big > .1) { ink(x, P("M-78 -30C-60 -38 -22 -38 -4 -30C-4 0 -20 14 -41 14C-62 14 -78 0 -78 -30Z"), "#6b2438", 5); for (const px of [-66, -16]) ink(x, P(`M${px - 8} -32L${px} -10L${px + 8} -33Z`), "#fff", 3.5); ink(x, P("M-56 2C-52 -8 -30 -8 -26 2C-26 26 -30 34 -41 34C-52 34 -56 26 -56 2Z"), "#ff8a9a", 4.5); } else { line(x, P("M-74 -28Q-58 -14 -41 -32Q-24 -14 -8 -28"), 5.5); for (const px of [-66, -16]) ink(x, P(`M${px - 6} -24L${px} -8L${px + 6} -24Z`), "#fff", 3.5); }
      },
      back(x, S) { // the axe-pistol
        if (!S.cut) turn(x, 170, -122, .3 + S.tail * .05, () => { x.scale(-1.12, 1.12); ink(x, P("M-16 100V-96H18V100Z"), hot("#6b4a34")); ink(x, P("M-10 -112H26V-70H-10Z"), hot("#8f949c"), 5.5); line(x, P("M-16 -40H18M-16 -14H18"), 8, "#d9a441"); ink(x, P("M-16 -92C-44 -84 -64 -58 -66 -20C-50 -34 -32 -38 -16 -34Z"), hot("#dfe5ec")); });
        turn(x, -160, -34, S.highL ? -.3 : 0, () => { ink(x, P("M60 72V-40L10 -60L-56 -30L-64 72Z"), hot("#2c3350")); line(x, P("M-46 -18L8 -42L48 -28"), 9, "#d9a441"); ink(x, P("M-12 -4a15 15 0 1 0 30 0a15 15 0 1 0 -30 0"), hot("#d9a441"), 4.5); });
      },
      on(x, S) { const e = "M-170 -50C-150 -80 -136 -116 -112 -130C-96 -146 -66 -142 -48 -130C-20 -146 34 -146 64 -114C88 -86 84 -50 98 -4"; fill(x, P(e + "L220 0V-220H-220V-50Z"), S.wolf ? "#5a6072" : "#b9b7b4"); line(x, P(e), 5); if (!S.wolf) line(x, P("M-48 -130C-52 -148 -46 -166 -34 -180M20 -142C36 -156 54 -164 72 -164M72 -106C96 -96 114 -76 124 -48M-94 -140C-98 -152 -94 -164 -86 -172"), 5, "#8c8a88"); else fill(x, P("M-260 -260H260V120H-260Z"), "#5a6072"); fill(x, P("M-260 6C-140 -8 60 -8 260 2V110H-260Z"), "#2c3350"); line(x, P("M-220 6C-140 -8 60 -8 220 2"), 15); line(x, P("M-220 6C-140 -8 60 -8 220 2"), 7, "#d9a441"); },
      paint(x, l, high) { sleeve(x, l, high, "#6b4a34"); const [a, b] = high ? [.28, .5] : [.36, .56]; band(x, l, a, b, "#2c3350"); for (const q of [a, b]) line(x, path([l.pos(q, -1.3), l.pos(q, 1.3)]), 4.5); line(x, path([l.pos(b - .05, -1.2), l.pos(b - .05, 1.2)]), 5, "#d9a441"); },
      face(x, S) {
        if (S.wolf) return HEROES.greymane.wolf(x, S);
        for (const d of ["M-168 34C-166 -14 -156 -58 -138 -92C-122 -76 -112 -50 -108 -20L-96 34Z", "M110 34C100 -8 84 -46 60 -80C46 -62 36 -40 30 -14L20 34Z"]) { x.save(); x.beginPath(); x.rect(-300, -300, 700, 312); x.clip(); ink(x, P(d), hot("#2c3350")); x.restore(); } line(x, P("M-154 6C-152 -24 -146 -52 -138 -70C-128 -54 -122 -36 -120 -12M96 6C88 -20 76 -42 62 -58C52 -46 44 -28 40 -8"), 7, hot("#d9a441"));
        ink(x, P("M-112 -56C-98 -46 -84 -52 -70 -48C-54 -56 -28 -56 -12 -50C4 -54 18 -48 32 -58C38 -26 22 4 0 18C-16 14 -28 18 -40 26C-54 18 -66 14 -80 16C-102 0 -118 -26 -112 -56Z"), hot("#a19e9a")); line(x, P("M-84 -22C-84 -8 -80 2 -74 8M-40 -4V14M2 -22C2 -8 -4 2 -10 8"), 4.5, "#7a7774"); ink(x, P("M-90 6C-66 14 -20 14 6 4L26 42L-18 40L-10 66L-40 52L-70 66L-62 40L-108 44Z"), hot("#d42436")); ink(x, P("M-56 12C-48 6 -34 6 -26 12L-24 32C-34 38 -48 38 -58 32Z"), hot("#f03a4a"), 5);
        brow(x, S, [-118, -104, -66, -94], [-20, -94, 32, -108], 12, "#7a7774"); lid(x, -88, -78, S, "#6fb7d8", "#ad8468"); lid(x, 4, -80, S, "#6fb7d8", "#ad8468"); { const n = new Path2D(); n.ellipse(-42, -64, 14, 11, 0, 0, TAU); ink(x, n, hot("#c99474"), 4.5); } line(x, P("M22 -104L34 -76"), 5, "#a86f58");
        if (S.big > .1) ink(x, P("M-62 -36C-50 -40 -32 -40 -20 -36C-20 -14 -30 -6 -41 -6C-54 -6 -62 -16 -62 -36Z"), "#6b2438", 4.5); else line(x, P(S.sad || S.shy ? "M-60 -26Q-50 -38 -42 -30Q-32 -22 -22 -32" : "M-60 -32Q-41 -22 -22 -32"), 5.5);
      },
      top(x, S) { turn(x, S.high ? 122 : 126, S.high ? -34 : -40, tilt(S), () => { ink(x, P("M-54 30C-62 -18 -30 -52 8 -50C48 -46 66 -10 58 30C26 44 -20 46 -54 30Z"), hot("#e0ad45")); line(x, P("M-42 18C-44 -12 -20 -34 8 -32C34 -30 48 -8 46 16"), 6, hot("#a87314")); line(x, P("M-14 16L4 -16L22 14M-6 4H14"), 6, hot("#a87314")); }); },
      up: [182, -86],
    },
    leoric: {
      ults: ["entomb", "marchoftheblackking"],
      skin: "#e8dcc0", shell: true, body: LOAF, desk: ["#eae4d6", "#5a2028"], pad: "#443c40", lit: "#ff5a3a", plate: true, ...ARMS,
      back(x, S) {
        turn(x, 148, -76, .26 + S.tail * .05, () => { if (S.cut) return; line(x, P("M0 80V-70"), 25); line(x, P("M0 80V-70"), 13, "#4a4048"); const e = new Path2D(); e.arc(0, -92, 34, 0, TAU); for (let i = 0; i < 8; i++) { const a = i * TAU / 8 + .2; ink(x, path([[34 * Math.cos(a - .2), -92 + 34 * Math.sin(a - .2)], [54 * Math.cos(a), -92 + 54 * Math.sin(a)], [34 * Math.cos(a + .2), -92 + 34 * Math.sin(a + .2)]], true), hot("#c9a060"), 5); } ink(x, e, hot("#6b6470")); });
        turn(x, -166, -40, S.highL ? -.3 : 0, () => { ink(x, P("M64 72V-46C32 -78 -30 -72 -66 -34L-84 6L-62 72Z"), hot("#8f8a86")); line(x, P("M-64 -20C-34 -52 14 -60 50 -36M-18 -8C-34 6 -28 26 -10 22C4 18 -2 2 -14 8M20 -30L24 50"), 8, "#c9a060"); });
      },
      on(x) { fill(x, P("M-260 -260H260V120H-260Z"), "#eef0f2"); const f = P("M-126 -40C-134 -110 -96 -150 -38 -150C24 -150 62 -108 52 -44C46 -10 10 30 -40 30C-92 30 -120 0 -126 -40Z"); fill(x, f, "#e8dcc0"); line(x, f, 5); line(x, P("M66 -146C96 -116 106 -70 92 -10M96 -130C124 -96 130 -50 116 -4M-140 -120C-150 -90 -152 -60 -146 -30"), 5, "#aab2ba"); fill(x, P("M-260 34C-140 22 60 22 260 28V110H-260Z"), "#5f5a5c"); line(x, P("M-220 34C-140 22 60 22 220 28"), 5); },
      paint(x, l, high) { const [a, b] = high ? [.2, .56] : [.36, .7]; band(x, l, a, b, "#8f8a86"); for (const q of [a, b]) { line(x, path([l.pos(q, -1.3), l.pos(q, 1.3)]), 11); line(x, path([l.pos(q, -1.3), l.pos(q, 1.3)]), 5, "#c9a060"); } for (const o of [-9, 0, 9]) line(x, path([l.pos(.8, o / 27), l.pos(1, o / 27)]), 4.5, "#8a7a5e"); },
      jaw(x) { ink(x, P("M-78 -34C-66 -28 -14 -28 -2 -34C2 -10 -8 14 -24 18H-56C-72 14 -82 -10 -78 -34Z"), hot("#e8dcc0")); for (const px of [-64, -50, -36, -22]) { ink(x, P(`M${px - 6} -30V-18Q${px} -14 ${px + 6} -18V-30Z`), "#fffaf0", 3.5); } },
      face(x, S) {
        const o = S.big > .1 ? 20 : 0; if (!S.jawless) { x.save(); x.translate(0, o); if (o) fill(x, P("M-74 -54H-6V-30H-74Z"), "#2a1a20"); HEROES.leoric.jaw(x); x.restore(); }
        for (const [px, m] of [[-86, 1], [6, -1]]) { const e = new Path2D(); e.ellipse(px, -80, 27, 26, 0, 0, TAU); fill(x, e, "#1c1218"); if (!S.shy && !S.dizzy && !S.dead && !S.sad) ink(x, P(`M${px - 32 * m} -112L${px + 30 * m} -98L${px + 22 * m} -86L${px - 28 * m} -100Z`), hot("#e8dcc0"), 2); if (S.dizzy || S.dead) lid(x, px, -78, S); else glow(x, "#ff4a2a", () => { if (S.joy) line(x, P(`M${px - 12} -74Q${px} -90 ${px + 12} -74`), 7, "#ffb08a"); else if (S.blink) line(x, P(`M${px - 11} -76H${px + 11}`), S.shut ? 7 : 5, "#ffb08a"); else { const g = new Path2D(); g.arc(px - 3 - (S.glance || 0) * 6, -77, S.shy ? 5 : 9 - S.bored * 4, 0, TAU); fill(x, g, "#ff8a5a"); } }); }
        ink(x, P("M-42 -62L-30 -44L-40 -48L-52 -44Z"), "#1c1218", 3); for (const px of [-64, -50, -36, -22]) ink(x, P(`M${px - 6} -40V-30Q${px} -26 ${px + 6} -30V-40Z`), "#fffaf0", 3.5);
        turn(x, -32, -142, .02 + S.tail * .04, () => { ink(x, P("M-86 22C-104 -6 -104 -44 -88 -70C-84 -46 -76 -30 -62 -22C-60 -44 -56 -60 -48 -70C-42 -52 -36 -38 -24 -30L-8 -100L10 -30C22 -38 30 -52 36 -70C44 -60 48 -44 50 -22C64 -30 72 -46 76 -70C92 -44 92 -6 74 22C30 2 -42 2 -86 22Z"), hot("#c9a060")); line(x, P("M-72 6C-36 -10 24 -10 60 6"), 6, "#7d5a2c"); ink(x, P("M-7 -30L5 -12L-7 6L-19 -12Z"), hot("#d42436"), 4.5); });
      },
      top(x, S) { turn(x, S.high ? 122 : 126, S.high ? -34 : -40, tilt(S), () => { ink(x, P("M-54 30L-58 -14L-22 -48L26 -52L62 -20L60 28C26 44 -20 46 -54 30Z"), hot("#8f8a86")); line(x, P("M-42 14L-40 -8L-14 -32H22L46 -12V12"), 8, hot("#c9a060")); line(x, P("M-8 14C-20 2 -8 -14 6 -10C18 -6 14 10 4 6"), 6, hot("#c9a060")); }); },
      up: [184, -86],
    },
    kharazim: {
      ults: ["sevensidedstrike", "divinepalm"],
      skin: "#e6b08c", body: LOAF, desk: ["#fbeedd", "#d9651f"], pad: "#54443c", lit: "#ffb03a", ...ARMS,
      back(x, S) { // the sash over his shoulder
        turn(x, 112, -90, .3 + S.tail * .5, () => { ink(x, P("M-40 40C-30 -30 10 -66 60 -60C96 -54 104 -20 132 -30C126 0 104 14 80 8C70 24 60 34 44 56Z"), hot("#f07a24")); line(x, P("M-6 16C14 -16 40 -32 70 -28"), 5, "#b8500f"); });
        turn(x, -158, -20, S.highL ? -.3 : 0, () => { ink(x, P("M60 60V-28C30 -56 -20 -52 -48 -20L-54 60Z"), hot("#7d4f33")); line(x, P("M-34 -10C-10 -34 24 -34 46 -14"), 7, "#a87048"); });
      },
      on(x) { fill(x, P("M-96 -152C-92 -162 -76 -168 -62 -168C-70 -160 -82 -154 -96 -152Z"), "#fbe0cc"); fill(x, P("M92 -96C118 -60 128 -20 130 40H260V-160H110Z"), "#f07a24"); line(x, P("M92 -128C122 -80 126 -20 122 40"), 5); fill(x, P("M-260 26C-140 14 60 14 260 22V110H-260Z"), "#f07a24"); line(x, P("M-220 26C-140 14 60 14 220 22"), 5); },
      paint(x, l, high) { const [a, b] = high ? [.24, .58] : [.42, .74]; band(x, l, a, b, "#7d4f33"); for (const q of [a, (a + b) / 2, b]) line(x, path([l.pos(q, -1.3), l.pos(q, 1.3)]), 5); line(x, path([l.pos(a + .05, -1.2), l.pos(a + .05, 1.2)]), 5, "#b98050"); },
      face(x, S) {
        ink(x, P("M-98 -44C-82 -52 -62 -46 -42 -50C-20 -46 0 -52 14 -44C20 -18 8 4 -8 20C-18 34 -30 46 -42 70C-52 46 -66 34 -76 20C-92 4 -104 -18 -98 -44Z"), hot("#2b2226")); line(x, P("M-60 -2C-58 16 -52 30 -46 40M-24 -2C-26 16 -32 30 -38 40"), 5, "#5a4a50");
        for (const [px, py] of S.beadless ? [] : [[-124, 2], [-104, 34], [18, 34], [42, 4]]) { const e = new Path2D(); e.arc(px, py, 21, 0, TAU); ink(x, e, hot("#8a5a38"), 6); line(x, P(`M${px - 9} ${py - 7}Q${px - 3} ${py - 13} ${px + 4} ${py - 12}`), 4.5, "#c08a5e"); }
        { const e = new Path2D(); e.arc(-40, -132, 9, 0, TAU); fill(x, e, "#d42436"); for (const [u, v] of [[-40, -152], [-58, -140], [-22, -140]]) { const o = new Path2D(); o.arc(u, v, 4.5, 0, TAU); fill(x, o, "#d42436"); } }
        brow(x, S, [-116, -106, -64, -88], [-20, -88, 34, -108], 12, "#2b2226"); lid(x, -88, -76, S, "#8a5a38", "#bd8262"); lid(x, 4, -78, S, "#8a5a38", "#bd8262"); { const n = new Path2D(); n.ellipse(-42, -60, 14, 11, 0, 0, TAU); ink(x, n, hot("#d49a76"), 4.5); }
        if (S.big > .1) ink(x, P("M-62 -36C-50 -40 -32 -40 -22 -36C-22 -14 -32 -6 -42 -6C-54 -6 -62 -16 -62 -36Z"), "#8a2f44", 4.5); else line(x, P(S.sad || S.shy ? "M-60 -26Q-50 -38 -42 -30Q-32 -22 -24 -32" : S.joy ? "M-62 -32Q-42 -16 -22 -32" : "M-60 -28Q-42 -34 -24 -28"), 5.5, "#f4d8c4");
      },
      up: [180, -78],
    },
    random: {
      ults: ["any"],
      skin: "#33205c", body: LOAF, desk: ["#ece4fb", "#6d45b8"], pad: "#3d3458", lit: "#c58bff", ...ARMS,
      on(x) { x.save(); x.shadowColor = "#a45cff"; x.shadowBlur = 26; line(x, LOAF, 9, "#a45cff"); x.restore(); line(x, P("M-92 -150C-70 -168-44 -174-18 -174"), 8, "#8c5ce0"); },
      paint(x, l, high) { x.save(); x.shadowColor = "#a45cff"; x.shadowBlur = 14; line(x, path([...l.L.slice(high ? 12 : 16), ...l.cap, ...l.R.slice(high ? 12 : 16).reverse()]), 6, "#8a4ee6"); x.restore(); },
      face(x, S) {
        const o = S.blink ? .15 : 1 - S.bored * .5; x.shadowColor = "#c58bff"; x.shadowBlur = 14;
        for (const e of S.shy ? ["M-108 -98C-106 -124 -68 -124 -66 -98C-68 -74 -106 -74 -108 -98Z", "M-14 -98C-12 -126 32 -126 34 -98C32 -72 -12 -72 -14 -98Z"] : ["M-112 -112L-62 -96C-72 -82-98 -86-112 -112Z", "M-18 -96L42 -114C32 -84-4 -80-18 -96Z"]) { x.save(); x.translate(0, -96); x.scale(1, o); x.translate(0, 96); fill(x, P(e), "#f3e6ff"); x.restore(); }
        x.shadowBlur = 0; const c = [-40, -36]; const hex = path([0, 1, 2, 3, 4, 5].map((i) => [c[0] + Math.sin(i * Math.PI / 3) * 32, c[1] - Math.cos(i * Math.PI / 3) * 32]), true); x.save(); x.shadowColor = "#a45cff"; x.shadowBlur = 16; ink(x, hex, "#1f1238", 3); line(x, hex, 5, "#c58bff"); x.restore();
        x.font = "700 46px Rajdhani, Arial"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillStyle = "#f3e6ff"; x.fillText(S.big > .1 ? "!" : "?", c[0], c[1] + 3);
      },
    },
    gazlowe: {
      ults: ["gravobomb3000", "robogoblin"],
      skin: "#86b84a", body: LOAF, desk: ["#f6ecd8", "#a8322a"], pad: "#4c4438", lit: "#ffb03a", ...ARMS,
      back(x, S) { // his red boiler of a robot, and ears out to here
        for (const [a, b, z, r] of [[-150, -70, 1, -.12], [142, -112, 1.1, .16]]) turn(x, a, b, r + S.tail * .05, () => { x.scale(z, z); ink(x, P("M-30 60L-24 -56H24L30 60Z"), hot("#8f949c")); line(x, P("M-26 -14H26"), 17); line(x, P("M-26 -14H26"), 9, "#e0ad45"); ink(x, P("M-38 -52L-6 -98H6L38 -52Z"), hot("#b5322a")); for (const m of [-9, 9]) { const e = new Path2D(); e.arc(m, 16, 6, 0, TAU); fill(x, e, "#ff9a2a"); } });
        for (const m of [-1, 1]) turn(x, m < 0 ? -118 : 92, -92, m * (.1 + S.ear * .25), () => { x.scale(m, 1); ink(x, P("M-16 26C0 -16 44 -44 116 -58C98 -14 56 26 8 40Z"), hot("#86b84a")); fill(x, P("M16 14C32 -8 58 -26 88 -38C74 -14 48 8 18 22Z"), hot("#c9775e")); });
      },
      on(x) { fill(x, P("M-220 -220H220V-118C140 -138 -20 -146 -130 -108L-220 -90Z"), "#b5322a"); line(x, P("M-138 -106C-60 -140 40 -142 150 -112"), 5); fill(x, P("M-260 14C-140 2 60 2 260 10V110H-260Z"), "#8a5a34"); line(x, P("M-220 14C-140 2 60 2 220 10"), 5); },
      paint(x, l, high) { const [a, b] = high ? [.26, .54] : [.44, .68]; band(x, l, a, b, "#e0ad45"); for (const q of [a, b]) line(x, path([l.pos(q, -1.3), l.pos(q, 1.3)]), 4.5); const p = l.pos((a + b) / 2, 0), e = new Path2D(); e.arc(p[0], p[1], 7, 0, TAU); ink(x, e, "#ff9a2a", 4); },
      face(x, S) {
        turn(x, -40, -128, S.ear * .04, () => { line(x, P("M-92 14C-40 -2 40 -4 96 10"), 21); line(x, P("M-92 14C-40 -2 40 -4 96 10"), 12, "#5a4032"); for (const m of [-1, 1]) { const e = new Path2D(); e.ellipse(m * 34, -4, 31, 28, 0, 0, TAU); ink(x, e, hot("#d9b04a")); const g = new Path2D(); g.ellipse(m * 34, -4, 19, 17, 0, 0, TAU); ink(x, g, "#bfe8f2", 4); line(x, P(`M${m * 34 - 9} 2L${m * 34 + 3} -12`), 5, "#fff"); } });
        lid(x, -90, -72, S, "#ffd24a", "#5f8a30"); lid(x, 8, -74, S, "#ffd24a", "#5f8a30"); brow(x, S, [-116, -96, -70, -88], [-14, -88, 34, -98], 10, "#4f7328");
        if (S.big > .1) ink(x, P("M-92 -34C-70 -24 -14 -24 14 -36C14 -2 -12 16 -40 16C-70 16 -92 -2 -92 -34Z"), "#5a2030", 5.5); else if (S.sad || S.shy) line(x, P("M-74 -10Q-56 -24 -40 -14Q-24 -4 -6 -18"), 6); else { const m = P("M-90 -28C-70 -14 -12 -14 12 -30C6 0 -16 10 -40 10C-64 10 -86 0 -90 -28Z"); ink(x, m, "#fff6d8", 5.5); line(x, P("M-68 -20V6M-50 -18V9M-30 -18V9M-10 -22V4"), 4); }
        ink(x, P("M-50 -80C-30 -80 -28 -60 -26 -46C-22 -26 -36 -18 -48 -20C-66 -20 -74 -34 -66 -48C-60 -60 -62 -78 -50 -80Z"), hot("#74a63c"), 5.5);
      },
      up: [182, -80],
    },
    deathwing: {
      ults: ["cataclysm"],
      skin: "#5a5566", body: LOAF, desk: ["#f0e6dc", "#3a3440"], pad: "#54443c", lit: "#ff8a2a", ...ARMS,
      back(x, S) { // torn wings with fire in them
        for (const m of [-1, 1]) turn(x, m < 0 ? -128 : 128, -64, m * ((m < 0 ? S.highL ? -.25 : 0 : 0) + S.tail * .12), () => { x.scale(m * .94, 1); ink(x, P("M-20 60C-10 0 8 -70 44 -128L58 -96L110 -112L100 -62L142 -44L112 -14L128 28L88 26L72 60Z"), hot("#7a3a26")); line(x, P("M44 -128C28 -80 16 -20 10 40M52 -104C70 -60 72 -10 62 40M106 -106C98 -70 92 -40 84 -10"), 13); line(x, P("M44 -128C28 -80 16 -20 10 40M52 -104C70 -60 72 -10 62 40M106 -106C98 -70 92 -40 84 -10"), 6, hot("#8a849a")); });
        for (const [a, b, r] of [[-86, -160, -.35], [-20, -180, -.05], [50, -164, .35], [104, -120, .75]]) turn(x, a, b, r, () => ink(x, P("M-24 26C-20 -10 -8 -40 6 -58C16 -34 24 -4 24 26Z"), hot("#a39eb2")));
      },
      on(x) { fill(x, P("M-60 -194L-34 -132L-8 -194Z"), "#454052"); line(x, P("M60 -150C90 -130 106 -96 110 -60M96 -160C126 -132 138 -96 142 -50M-116 -132C-104 -146 -90 -156 -74 -162"), 5, "#3a3546"); const c = P("M86 -108L74 -88L88 -74L78 -52M126 -84L114 -66L126 -50M-134 -34L-126 -18L-136 -4M92 -34L104 -20L96 -4"); line(x, c, 11, "#c23a12"); line(x, c, 5, "#ffb03a"); },
      paint(x, l, high) { const [a, b] = high ? [.26, .54] : [.44, .68]; band(x, l, a, b, "#8a8496"); for (const q of [a, b]) line(x, path([l.pos(q, -1.3), l.pos(q, 1.3)]), 4.5); const p = l.pos((a + b) / 2, 0); line(x, path([l.pos((a + b) / 2, -.9), l.pos((a + b) / 2, .9)]), 6, "#ff9a2a"); for (const o of [-14, 0, 14]) line(x, path([l.pos(.84, o / 27), l.pos(1, o / 27)]), 4.5); },
      top(x, S) { for (const m of [-1, 1]) turn(x, m < 0 ? -122 : 58, m < 0 ? -160 : -174, m * (.08 + S.ear * .05), () => { x.scale(m * .92, .92); ink(x, P("M-24 22C-18 -8 6 -30 34 -34C54 -38 66 -52 70 -72C92 -40 84 0 48 16C26 26 8 28 -6 36Z"), hot("#a39eb2")); line(x, P("M10 -20L20 18M36 -32L48 8"), 5, "#6b6578"); }); },
      face(x, S) { // a snout, an iron jaw, and what burns behind it
        const o = S.big > .1 ? 24 : S.joy ? 8 : 0; glow(x, "#ff7a1a", () => ink(x, P(`M-104 -34H22L10 ${10 + o}H-92Z`), "#ffb02a")); fill(x, P(`M-84 -24H4L-4 ${4 + o}H-76Z`), "#ffe27a");
        ink(x, P(`M-118 ${-14 + o}L-98 ${2 + o}L-84 ${-12 + o}L-68 ${4 + o}L-54 ${-10 + o}L-41 ${5 + o}L-28 ${-10 + o}L-14 ${4 + o}L2 ${-12 + o}L16 ${2 + o}L36 ${-14 + o}C34 ${14 + o} 12 ${36 + o * .6} -41 ${36 + o * .6}C-94 ${36 + o * .6} -116 ${14 + o} -118 ${-14 + o}Z`), hot("#8f96a6")); for (const px of [-94, 12]) { const e = new Path2D(); e.arc(px, 14 + o * .8, 5, 0, TAU); fill(x, e, INK); }
        ink(x, P("M-128 -40C-130 -70 -98 -86 -70 -84C-54 -96 -28 -96 -12 -84C16 -86 48 -70 46 -40C36 -26 26 -22 16 -24L6 -10L-8 -26L-22 -14L-34 -28H-48L-60 -14L-74 -26L-88 -10L-98 -24C-108 -22 -118 -26 -128 -40Z"), hot("#6b6578")); for (const m of [-1, 1]) line(x, P(`M${-41 + m * 20} -56L${-41 + m * 32} -48`), 7); { const c = P("M-41 -82L-48 -72L-36 -64M-104 -60L-96 -50L-102 -42M22 -62L16 -52L24 -44"); line(x, c, 9, "#c23a12"); line(x, c, 4.5, "#ffb03a"); }
        for (const m of [-1, 1]) ink(x, P(S.shy || S.sad ? `M${-41 + m * 20} -112L${-41 + m * 82} -100L${-41 + m * 76} -118L${-41 + m * 26} -132Z` : `M${-41 + m * 16} -86L${-41 + m * 86} -118L${-41 + m * 74} -132L${-41 + m * 24} -112Z`), hot("#a39eb2"), 5);
        for (const [px, m] of [[-88, 1], [6, -1]]) { const py = -94; if (S.dead || S.dizzy) lid(x, px, py, S); else if (S.shy && !S.blink) oops(x, px, py + 2, 16); else if (S.joy) line(x, P(`M${px - 13} ${py + 6}Q${px} ${py - 12} ${px + 13} ${py + 6}`), 7, "#ffd24a"); else if (S.blink) line(x, P(`M${px - 12} ${py + 2}H${px + 12}`), S.shut ? 8 : 5.5, "#ffd24a"); else glow(x, "#ff8a1a", () => fill(x, P(`M${px - 17 * m} ${py - 9 + S.bored * 9}L${px + 15 * m} ${py + 3}C${px + 8 * m} ${py + 13} ${px - 8 * m} ${py + 13} ${px - 17 * m} ${py - 9 + S.bored * 9}Z`), "#ffe25a")); }
      },
      up: [184, -84],
    },
    dva: {
      sleeve: "#3f74d8",
      ults: ["bunnyhop", "micromissiles"],
      mitt: "#ffffff",
      skin: "#f6cfae", body: LOAF, desk: ["#fff0f7", "#e0569a"], pad: "#4a4a6a", lit: "#ff7ac0", ...ARMS,
      back(x, S) { // MEKA leans in: pink pods, green light
        for (const m of [-1, 1]) turn(x, m < 0 ? -156 : 158, m < 0 ? -66 : -84, m < 0 ? (S.highL ? -.2 : 0) - .1 : .12 + S.tail * .04, () => { x.scale(m, 1); ink(x, P("M-60 92V-20C-54 -70 -14 -94 34 -88C78 -80 98 -40 96 10L78 92Z"), hot("#f07ab6")); line(x, P("M-30 -56C-8 -74 30 -74 56 -54"), 8, "#ffc2e0"); ink(x, P("M8 -34C20 -46 48 -42 54 -24C46 -10 22 -8 12 -18Z"), "#5a5f70", 5); const e = new Path2D(); e.arc(32, -26, 8, 0, TAU); fill(x, e, "#4affc0"); line(x, P("M4 28H62"), 7, "#c23f80"); });
      },
      on(x) { const e = "M-170 -20C-158 -66 -142 -104 -116 -118C-96 -108 -84 -92 -74 -98C-60 -108 -48 -100 -30 -98C-6 -96 26 -100 52 -114C78 -92 84 -40 92 30"; for (const [px, m] of [[-108, -1], [34, 1]]) line(x, P(`M${px} -46L${px - m * 22} -40M${px + m * 2} -30L${px - m * 20} -28`), 7.5, "#ff5aa6"); fill(x, P(e + "L220 30V-220H-220V-20Z"), "#5a3a2e"); line(x, P(e), 5); line(x, P("M-74 -98C-84 -124 -74 -152 -52 -170M-30 -98C-34 -126 -24 -152 -2 -168M52 -114C78 -128 104 -104 114 -50"), 5, "#3a231c"); fill(x, P("M-260 16C-140 4 60 4 260 12V110H-260Z"), "#3f74d8"); line(x, P("M-220 16C-140 4 60 4 220 12"), 13); line(x, P("M-220 16C-140 4 60 4 220 12"), 6, "#ff8ac8"); },
      paint(x, l, high) { sleeve(x, l, high, "#3f74d8"); const w = high ? .62 : .7; glove(x, { ...l }, high, "#3f74d8"); band(x, l, w, 1.4, "#ffffff"); line(x, path([l.pos(w, -1.3), l.pos(w, 1.3)]), 14); line(x, path([l.pos(w, -1.3), l.pos(w, 1.3)]), 7, "#ff7ac0"); },
      face(x, S) {
        lid(x, -86, -74, S, "#b5774a", "#d9a582"); lid(x, 4, -76, S, "#b5774a", "#d9a582"); brow(x, S, [-108, -100, -68, -98], [-18, -98, 24, -102], 7, "#4a2c22"); line(x, P("M-42 -60Q-50 -53 -41 -50"), 4, "#d0966e"); say(x, S, -40, -34, 19, "M-60 -36Q-38 -18 -18 -38");
        // the headset: ears of a bunny
        const d = P("M-136 -86C-128 -160 -80 -192 -20 -192C50 -190 98 -152 108 -88"); line(x, d, 22); line(x, d, 11, hot("#f4f4fa")); for (const [px, m] of [[-134, -1], [108, 1]]) turn(x, px, -84, m * (.1 + S.ear * .12), () => { ink(x, P(`M${-8 * m} -20C${-2 * m} -60 ${14 * m} -92 ${38 * m} -118C${46 * m} -84 ${42 * m} -46 ${26 * m} -14Z`), hot("#ff7ac0")); const e = new Path2D(); e.ellipse(0, 4, 21, 29, 0, 0, TAU); ink(x, e, hot("#f4f4fa")); const g = new Path2D(); g.ellipse(0, 4, 9, 14, 0, 0, TAU); fill(x, g, "#ff7ac0"); });
      },
      up: [180, -80],
    },
    xalatath: {
      ults: ["voideruption", "voidconvergence"],
      skin: "#a87ae8", body: LOAF, desk: ["#f2eafc", "#4a2a9a"], pad: "#403a5c", lit: "#a46aff", plate: true, ...ARMS,
      back(x, S) { // two holes in the world that follow her around, and long ears
        for (const [a, b, r, p] of [[-196, -132, 34, 0], [188, -154, 38, 2]]) { const o = 6 * Math.sin(S.t * 2.2 + p); glow(x, "#7a5aff", () => { const e = new Path2D(); e.arc(a, b + o, r, 0, TAU); line(x, e, 13, "#8f7aff"); fill(x, e, "#08060f"); }); const e = new Path2D(); e.arc(a, b + o, r, -2.6, -.9); line(x, e, 5, "#d9ccff"); }
        for (const m of [-1, 1]) turn(x, m < 0 ? -112 : 106, -112, m * (.36 + S.ear * .3), () => { x.scale(m, 1); ink(x, P("M-34 34C-30 -14 -4 -66 44 -104C46 -54 38 -4 12 40Z"), hot("#a87ae8")); line(x, P("M-6 16C2 -16 14 -42 28 -64"), 6, "#7a4ac0"); });
        turn(x, 120, -40, S.tail * .3, () => ink(x, P("M-60 -60C0 -70 56 -30 62 20C64 48 78 60 92 66C60 84 20 80 -10 60Z"), hot("#3a2a8a")));
        turn(x, -166, -30, S.highL ? -.3 : 0, () => { ink(x, P("M60 72V-26C40 -56 -6 -58 -36 -40L-82 -58L-66 -14L-84 22L-56 72Z"), hot("#4a2f9c")); line(x, P("M-66 -40C-34 -30 12 -40 46 -12"), 14); line(x, P("M-66 -40C-34 -30 12 -40 46 -12"), 7, "#e0b45a"); });
      },
      on(x) { const e = "M-170 30C-160 -40 -146 -96 -112 -124C-88 -110 -60 -124 -40 -142C-20 -122 20 -110 52 -112C80 -76 76 -20 90 40"; fill(x, P(e + "L220 60V-220H-220V30Z"), "#3a2a8a"); line(x, P(e), 5); line(x, P("M-40 -142C-42 -160 -38 -174 -28 -186M52 -112C88 -96 108 -60 108 -10M-112 -124C-98 -146 -82 -162 -62 -172"), 5, "#6a5ad0"); fill(x, P("M-260 18C-140 6 60 6 260 14V110H-260Z"), "#4a2f9c"); line(x, P("M-220 18C-140 6 60 6 220 14"), 14); line(x, P("M-220 18C-140 6 60 6 220 14"), 7, "#e0b45a"); },
      paint(x, l, high) { const [a, b] = high ? [.26, .54] : [.44, .68]; band(x, l, a, b, "#4a2f9c"); for (const q of [a, b]) { line(x, path([l.pos(q, -1.3), l.pos(q, 1.3)]), 11); line(x, path([l.pos(q, -1.3), l.pos(q, 1.3)]), 5, "#e0b45a"); } },
      face(x, S) {
        turn(x, -40, -146, 0, () => { line(x, P("M-70 24C-40 0 40 0 74 22"), 17); line(x, P("M-70 24C-40 0 40 0 74 22"), 9, "#e0b45a"); ink(x, P("M0 -36L30 -8L0 22L-30 -8Z"), hot("#e0b45a"), 5.5); const e = new Path2D(); e.ellipse(0, -7, 15, 11, 0, 0, TAU); ink(x, e, "#6a4aff", 4); const p = new Path2D(); p.arc(-2, -7, 4.5, 0, TAU); fill(x, p, "#fff"); });
        for (const [px, m] of [[-86, 1], [4, -1]]) { const py = -76; if (S.dead || S.dizzy || S.shy || S.joy || S.blink) lid(x, px, py, S); else { const lo = 5 * S.bored - (S.big > .1 ? 7 : 0), g = 3 + 5 * (S.glance || 0), e = P(`M${px - 22} ${py - 3 + lo - 3 * m}Q${px} ${py - 6 + lo} ${px + 22} ${py - 3 + lo + 3 * m}C${px + 17} ${py + 20} ${px - 17} ${py + 20} ${px - 22} ${py - 3 + lo - 3 * m}Z`); glow(x, "#b46aff", () => ink(x, e, "#fff", 5)); x.save(); x.clip(e); const i = new Path2D(); i.arc(px - g, py + 3, 9, 0, TAU); fill(x, i, "#8a3aff"); const q = new Path2D(); q.arc(px - g, py + 3, 4.5, 0, TAU); fill(x, q, INK); x.restore(); line(x, P(`M${px - 24} ${py - 4 + lo - 3 * m}Q${px} ${py - 8 + lo} ${px + 24} ${py - 4 + lo + 3 * m}`), 9); } line(x, P(`M${px + 14 * -m} -50L${px + 8 * -m} -30`), 5.5, "#6a3ab8"); }
        brow(x, S, [-112, -110, -66, -100], [-20, -100, 30, -112], 7, "#3a2a8a"); line(x, P("M-42 -62Q-50 -54 -41 -51"), 4, "#7a4ac0"); if (S.big > .1 || S.sad || S.shy) say(x, S, -40, -34, 20, ""); else line(x, P("M-66 -34C-50 -22 -26 -24 -8 -46M-14 -48L-1 -43"), 7, "#4a1478");
      },
      top(x, S) { turn(x, S.high ? 122 : 126, S.high ? -34 : -40, tilt(S), () => { for (const [a, b, c] of [[-26, -36, -.35], [12, -44, .1], [46, -22, .7]]) turn(x, a, b, c, () => ink(x, P("M-14 14L2 -46L16 14Z"), hot("#e0b45a"), 5.5)); ink(x, P("M-50 30C-58 -16 -30 -46 6 -46C44 -46 62 -14 60 30C26 44 -18 44 -50 30Z"), hot("#4a2f9c")); line(x, P("M-38 18C-40 -12 -18 -30 8 -30C32 -28 46 -8 46 16"), 8, hot("#e0b45a")); const e = new Path2D(); e.arc(6, 6, 11, 0, TAU); ink(x, e, hot("#6a4aff"), 5); }); },
      up: [182, -88],
    },
    lili: {
      sleeve: "#e0485a",
      ults: ["jugof1000cups", "waterdragon"],
      mitt: "#2a2630",
      skin: "#f7f4f0", body: LOAF, desk: ["#fdf4e6", "#c23a4a"], pad: "#54463e", lit: "#7ae06a", ...ARMS,
      back(x, S) { // scrolls in her pack, a high tail of hair, round ears
        for (const [a, b, r, c] of [[150, -104, .5, "#efe0ba"], [128, -128, .15, "#efe0ba"], [164, -62, .9, "#4aa87a"]]) turn(x, a, b, r + S.tail * .04, () => { const e = new Path2D(); e.roundRect(-18, -58, 36, 120, 8); ink(x, e, hot(c)); line(x, P("M-16 0H16"), 9, "#c23a4a"); const o = new Path2D(); o.ellipse(0, -58, 18, 10, 0, 0, TAU); ink(x, o, hot(c), 5); line(x, P("M-8 -58Q0 -64 7 -58Q2 -52 -2 -57"), 3.5); });
        for (const m of [-1, 1]) { x.save(); x.translate(m < 0 ? -114 : 90, -154); x.rotate(S.ear * .3 * m); const e = new Path2D(); e.arc(0, -4, 34, 0, TAU); ink(x, e, hot("#2a2630")); const i = new Path2D(); i.arc(2, 0, 17, 0, TAU); fill(x, i, hot("#f2c6c0")); x.restore(); }
        turn(x, -8, -178, -.1 + S.tail * .5, () => { ink(x, P("M-20 12C-52 -8 -58 -44 -30 -66C-28 -52 -18 -50 -8 -70C10 -66 16 -58 18 -50C28 -58 40 -58 50 -52C58 -20 44 4 20 12Z"), hot("#2a2630")); line(x, P("M-22 6Q0 -4 22 6"), 18); line(x, P("M-22 6Q0 -4 22 6"), 10, "#e0485a"); });
      },
      on(x) { const e = "M-150 -30C-146 -84 -128 -112 -98 -124C-74 -108 -56 -118 -40 -146C-24 -116 0 -108 28 -124C64 -106 78 -60 80 -10"; fill(x, P(e + "L220 0V-220H-220V-30Z"), "#2a2630"); line(x, P("M-40 -146C-40 -160 -36 -172 -28 -182M28 -124C62 -128 94 -100 104 -56"), 5, "#55506a"); fill(x, P("M-260 20C-140 8 60 8 260 16V110H-260Z"), "#e0485a"); line(x, P("M-220 20C-140 8 60 8 220 16"), 5); },
      paint(x, l, high) { sleeve(x, l, high, "#e0485a"); const w = high ? .6 : .68; band(x, l, w, 1.4, "#2a2630"); line(x, path([l.pos(w, -1.3), l.pos(w, 1.3)]), 13); line(x, path([l.pos(w, -1.3), l.pos(w, 1.3)]), 6.5, "#ffd9c0"); },
      face(x, S) {
        for (const [px, m] of [[-86, 1], [4, -1]]) { const e = new Path2D(); e.ellipse(px - 4 * m, -72, 31, 25, -.5 * m, 0, TAU); fill(x, e, hot("#2a2630")); }
        for (const px of [-84, 2]) { if (S.dizzy) lid(x, px, -74, S); else if (S.shy && !S.blink) oops(x, px, -74); else if (S.joy) line(x, P(`M${px - 12} -68Q${px} -88 ${px + 12} -68`), 6.5, "#fff"); else if (S.blink) line(x, P(`M${px - 11} -72H${px + 11}`), S.shut ? 8 : 5.5, "#fff"); else { const q = new Path2D(); q.ellipse(px, -74, 15, 15 - S.bored * 7, 0, 0, TAU); fill(x, q, "#fff"); const g = new Path2D(); g.ellipse(px - 2.5, -73, 10, 11 - S.bored * 5, 0, 0, TAU); fill(x, g, "#4fc24a"); const k = new Path2D(); k.arc(px - 2.5, -73, 5 - S.bored, 0, TAU); fill(x, k, INK); const w = new Path2D(); w.arc(px - 6, -78, 3, 0, TAU); fill(x, w, "#fff"); } }
        ink(x, P("M-54 -54C-48 -60 -34 -60 -28 -54C-28 -47 -35 -42 -41 -42C-47 -42 -54 -47 -54 -54Z"), INK, 3); for (const px of [-112, 32]) { const e = new Path2D(); e.ellipse(px, -40, 13, 8, 0, 0, TAU); fill(x, e, hot("#f8c4c0")); } line(x, P("M-41 -42V-36"), 4.5); say(x, S, -41, -30, 18, "M-60 -34Q-50 -22 -41 -34Q-30 -22 -20 -36");
        const e = "M-150 -30C-146 -84 -128 -112 -98 -124C-74 -108 -56 -118 -40 -146C-24 -116 0 -108 28 -124C64 -106 78 -60 80 -10"; line(x, P(e.replace("M-150 -30C-146 -84 -128 -112 -98 -124", "M-98 -124").replace("C64 -106 78 -60 80 -10", "")), 5);
      },
      up: [180, -80],
    },
    chromie: {
      sleeve: "#f4efe6",
      ults: ["temporalloop", "slowingsands"],
      skin: "#f8d2b4", body: LOAF, desk: ["#fff6e0", "#c4922e"], pad: "#50483a", lit: "#ffd24a", plate: true, ...ARMS,
      back(x, S) { // an hourglass, and two big buns
        turn(x, -204, -46, S.highL ? -.5 : -.16 + S.tail * .06, () => { x.scale(.92, .92); const g = P("M-30 -52C-30 -18 -6 -8 -6 0C-6 8 -30 18 -30 52H30C30 18 6 8 6 0C6 -8 30 -18 30 -52Z"); ink(x, g, "#e8f7fb"); fill(x, P("M-22 48C-20 28 -8 22 0 16C8 22 20 28 22 48Z"), "#ffc83a"); line(x, P("M0 -8V20"), 4, "#ffc83a"); fill(x, P("M-17 -30H17C12 -18 4 -14 0 -8C-4 -14 -12 -18 -17 -30Z"), "#ffc83a"); for (const y of [-58, 58]) { const e = new Path2D(); e.roundRect(-42, y - 10, 84, 20, 8); ink(x, e, hot("#c4922e")); } });
        for (const m of [-1, 1]) turn(x, m < 0 ? -126 : 122, m < 0 ? -156 : -146, m * S.ear * .14, () => { x.scale(1.3, 1.3); const e = new Path2D(); e.ellipse(0, 0, 47, 44, 0, 0, TAU); ink(x, e, hot("#ffdc6a")); line(x, P("M-26 6C-18 -22 14 -28 28 -6M-10 22C-2 4 16 2 24 14"), 5, "#d9a22e"); });
      },
      on(x) { const e = "M-170 -20C-160 -60 -146 -90 -122 -104C-92 -104 -60 -112 -30 -138C-24 -112 20 -96 56 -100C80 -66 84 -20 94 30"; fill(x, P(e + "L220 30V-220H-220V-20Z"), "#ffdc6a"); line(x, P(e), 5); line(x, P("M-30 -138C-28 -156 -18 -170 0 -182M56 -100C44 -124 20 -150 -8 -160M-122 -104C-104 -126 -84 -142 -60 -152"), 5, "#d9a22e"); fill(x, P("M-260 16C-140 4 60 4 260 12V110H-260Z"), "#e0a83a"); line(x, P("M-220 16C-140 4 60 4 220 12"), 5); },
      paint(x, l, high) { sleeve(x, l, high, "#f4efe6"); const w = high ? .56 : .66; band(x, l, w - .12, w, "#e0a83a"); band(x, l, w, 1.4, "#f8d2b4"); for (const q of [w - .12, w]) line(x, path([l.pos(q, -1.3), l.pos(q, 1.3)]), 4.5); },
      face(x, S) {
        lid(x, -88, -70, S, "#6ad04a", "#dba884"); lid(x, 6, -72, S, "#6ad04a", "#dba884"); if (!S.blink && !S.shy && !S.joy && !S.dead && !S.dizzy) for (const [a, b] of [[-101, -112], [19, 30]]) line(x, P(`M${a} -78L${b} -86M${a + (b > 0 ? -3 : 3)} -82L${b + (b > 0 ? -6 : 6)} -94`), 5); brow(x, S, [-112, -96, -72, -98], [-14, -98, 28, -98], 7, "#c4902a"); line(x, P("M-42 -58Q-50 -50 -41 -48"), 4, "#d9a07c"); for (const px of [-116, 32]) { const e = new Path2D(); e.ellipse(px, -44, 13, 8, 0, 0, TAU); fill(x, e, hot("#f8a898")); }
        if (S.big > .1 || S.sad || S.shy || S.joy) say(x, S, -41, -30, 19, ""); else ink(x, P("M-58 -34C-52 -39 -46 -38 -41 -35C-36 -38 -30 -39 -24 -36C-28 -24 -36 -21 -42 -21C-50 -21 -56 -26 -58 -34Z"), hot("#d9525e"), 3.5); ink(x, P("M-40 -4L-26 12L-40 28L-54 12Z"), hot("#4ad07a"), 5);
      },
      top(x, S) { turn(x, S.high ? 122 : 126, S.high ? -34 : -40, tilt(S), () => { ink(x, P("M-54 28C-60 -18 -30 -50 8 -48C46 -44 66 -12 60 28C26 42 -20 44 -54 28Z"), hot("#e0a83a")); line(x, P("M-40 18C-40 -12 -18 -32 8 -30C34 -28 48 -8 46 16M-22 20C-22 2 -8 -12 8 -12C22 -12 30 2 30 18"), 6, hot("#a8741c")); }); },
      up: [182, -84],
    },
    butcher: {
      ults: ["lambtotheslaughter", "furnaceblast"],
      skin: "#b84a30", body: LOAF, desk: ["#f4e2d4", "#6b2a22"], pad: "#4c3a34", lit: "#ff5a3a", ...ARMS,
      back(x, S) { // the hook, and horns like a bull's
        turn(x, 166, -104, .3 + S.tail * .06, () => { line(x, P("M0 70V-30"), 25); line(x, P("M0 70V-30"), 13, "#6b4a34"); ink(x, P("M-13 -26C-20 -64 -60 -66 -66 -36C-68 -22 -60 -14 -50 -12C-84 -4 -96 -44 -76 -74C-50 -112 14 -104 18 -26Z"), hot("#c9ced8")); });
        for (const m of [-1, 1]) turn(x, m < 0 ? -92 : 34, -154, m * S.ear * .06, () => { x.scale(m, 1); ink(x, P("M-30 24C-22 -10 10 -34 46 -30C78 -28 98 -52 104 -88C140 -44 124 18 66 26C40 30 26 30 14 40Z"), hot("#4a3a36")); line(x, P("M20 -26L30 22M46 -30L56 24M74 -34L88 16"), 5.5, "#7a645a"); });
      },
      on(x) { fill(x, P("M-120 -60C-120 10 -90 60 -40 60C20 60 46 10 46 -60C10 -40 -80 -40 -120 -60Z"), "#d98a66"); for (const [a, b] of [[60, -150], [90, -120], [70, -108], [112, -88], [-104, -146], [-124, -120]]) { const e = new Path2D(); e.ellipse(a, b, 9, 6, .4, 0, TAU); fill(x, e, "#8f3420"); } for (const d of ["M104 -170C92 -110 86 -40 96 60", "M-146 -120C-140 -60 -140 0 -134 60"]) { line(x, P(d), 32); line(x, P(d), 22, "#4a322a"); } line(x, P("M66 -40L78 -20L66 0M56 -26H90"), 5, "#7a2a1a"); },
      paint(x, l, high) { const [a, b] = high ? [.26, .54] : [.44, .68]; band(x, l, a, b, "#4a322a"); for (const q of [a, b]) line(x, path([l.pos(q, -1.3), l.pos(q, 1.3)]), 4.5); for (const s of [-.6, 0, .6]) { const p = l.pos((a + b) / 2, s), e = new Path2D(); e.arc(p[0], p[1], 6, 0, TAU); ink(x, e, "#c9ced8", 3.5); } },
      face(x, S) {
        brow(x, S, [-122, -114, -62, -92], [-20, -92, 40, -116], 18, "#8f3420"); lid(x, -88, -76, S, "#ffb03a", "#8f3420"); lid(x, 6, -78, S, "#ffb03a", "#8f3420"); { const n = new Path2D(); n.ellipse(-41, -58, 20, 12, 0, 0, TAU); ink(x, n, hot("#a03e28"), 5); for (const m of [-7, 7]) { const e = new Path2D(); e.arc(-41 + m, -57, 3.5, 0, TAU); fill(x, e, INK); } }
        if (S.big > .1) { ink(x, P("M-86 -36C-60 -42 -22 -42 4 -36C6 -2 -14 14 -41 14C-68 14 -88 -2 -86 -36Z"), "#4a1620", 5.5); for (const px of [-66, -41, -16]) fill(x, P(`M${px - 9} -38L${px} -20L${px + 9} -38Z`), "#f7f1df"); } else if (S.sad || S.shy) line(x, P("M-70 -22Q-54 -36 -41 -26Q-28 -16 -12 -30"), 6.5); else { ink(x, P(S.joy ? "M-86 -34C-60 -22 -22 -22 4 -36C-2 -4 -18 6 -41 6C-64 6 -82 -4 -86 -34Z" : "M-80 -28C-58 -34 -24 -34 -2 -28C-6 -10 -20 -4 -41 -4C-62 -4 -76 -10 -80 -28Z"), "#f7f1df", 5.5); line(x, P("M-62 -28L-56 -6M-41 -28V-4M-20 -28L-26 -6"), 4); }
        for (const m of [-1, 1]) ink(x, P(`M${-41 + m * 38} -18C${-41 + m * 52} -4 ${-41 + m * 84} -10 ${-41 + m * 88} -44C${-41 + m * 104} -10 ${-41 + m * 78} 22 ${-41 + m * 44} 6Z`), hot("#efe2c4"), 5.5);
      },
      up: [182, -84],
    },
    ragnaros: {
      ults: ["sulfurassmash", "lavawave"],
      skin: "#ff8a1e", body: LOAF, desk: ["#fbe6d0", "#5a1f16"], pad: "#4a322c", lit: "#ffc02a", ...ARMS,
      flame(x, z, c = "#ff7a1a", c2 = "#ffd23a") { x.save(); x.scale(z, z); ink(x, P("M-34 30C-50 0 -34 -22 -30 -44C-20 -38 -16 -30 -14 -24C-10 -50 -6 -70 12 -92C12 -66 22 -56 30 -40C34 -46 34 -54 34 -60C50 -34 50 6 32 30Z"), c); fill(x, P("M-18 28C-26 8 -16 -6 -10 -18C-4 -10 -2 -8 2 -26C10 -14 24 6 16 28Z"), c2); x.restore(); },
      back(x, S) { // fire, fire, and Sulfuras
        if (!S.cut) turn(x, 168, -98, .28 + S.tail * .05, () => { line(x, P("M0 90V-30"), 25); line(x, P("M0 90V-30"), 13, "#5a3a30"); ink(x, P("M-54 -26L-64 -56L-46 -100H46L64 -56L54 -26Z"), hot("#4a3632")); line(x, P("M-40 -58L-22 -76L-4 -54L16 -78L40 -56"), 12, "#d9401a"); line(x, P("M-40 -58L-22 -76L-4 -54L16 -78L40 -56"), 6, "#ffc02a"); });
        for (const [a, b, z, p] of [[-150, -76, 1.15, 0], [104, -146, 1.05, 2]]) { x.save(); x.translate(a, b); if (!S.wet) this.flame(x, z * (1 + .05 * Math.sin(S.t * 13 + p)), hot("#ff7a1a"), hot("#ffd23a")); x.restore(); }
        for (const m of [-1, 1]) turn(x, m < 0 ? -104 : 30, -150, m * (.16 + S.ear * .05), () => { x.scale(m, 1); ink(x, P("M-26 26C-16 -6 -10 -40 14 -62C30 -76 34 -88 30 -106C72 -70 74 -4 28 30Z"), hot(S.wet ? "#a9a6ae" : "#ffd23a")); line(x, P("M10 8C28 -10 40 -34 42 -58"), 6, S.wet ? "#7d7a84" : "#ff9a1e"); });
      },
      on(x, S) { if (S.wet) fill(x, P("M-260 -260H260V120H-260Z"), "#9a979f"); for (const d of ["M-220 -220H220V-60L150 -40L120 -84L78 -70L62 -120L14 -112L-40 -138L-84 -112L-116 -120L-140 -70L-220 -60Z", "M-220 -34L-138 -30L-112 6L-70 0L-40 24L-6 4L40 14L70 -20L120 -8L220 -30V110H-220Z"]) { fill(x, P(d), S.wet ? "#6a6772" : "#43302c"); line(x, P(d), 5); } const c = P("M-20 -180L-6 -160L-22 -146M70 -160L62 -140L82 -126L76 -108M-86 -168L-78 -150M118 -110L108 -96M86 18L100 6L118 16"); line(x, c, 11, S.wet ? "#403d47" : "#d9401a"); line(x, c, 5, S.wet ? "#8c8993" : "#ffc02a"); },
      paint(x, l, high) { const [a, b] = high ? [.2, .62] : [.4, .78]; band(x, l, a, b, "#43302c"); for (const q of [a, b]) line(x, path([l.pos(q, -1.3), l.pos(q, 1.3)]), 4.5); const d = path([l.pos(a + .06, -.5), l.pos(a + .16, .2), l.pos(a + .24, -.4), l.pos(b - .06, .5)]); line(x, d, 10, "#d9401a"); line(x, d, 5, "#ffc02a"); },
      face(x, S) {
        for (const m of [-1, 1]) ink(x, P(S.shy || S.sad ? `M${-41 + m * 16} -112L${-41 + m * 84} -92L${-41 + m * 80} -112L${-41 + m * 22} -130Z` : `M${-41 + m * 10} -84L${-41 + m * 84} -112L${-41 + m * 76} -130L${-41 + m * 18} -108Z`), hot("#43302c"), 5);
        for (const [px, m] of [[-88, 1], [6, -1]]) { const py = -82; if (S.wet) { ink(x, P(`M${px - 19} ${py}H${px + 19}C${px + 14} ${py + 19} ${px - 14} ${py + 19} ${px - 19} ${py}Z`), "#e0702a", 5.5); if (S.blink) line(x, P(`M${px - 19} ${py + 5}H${px + 19}`), 6, "#6a6772"); line(x, P(`M${px - 22} ${py}H${px + 22}`), 7); } else if (S.dead || S.dizzy) lid(x, px, py, S); else if (S.shy && !S.blink) oops(x, px, py, 17); else if (S.joy) line(x, P(`M${px - 14} ${py + 6}Q${px} ${py - 14} ${px + 14} ${py + 6}`), 7.5); else if (S.blink) line(x, P(`M${px - 13} ${py + 2}H${px + 13}`), S.shut ? 8 : 6); else { const e = P(`M${px - 20 * m} ${py - 12 + S.bored * 9}L${px + 18 * m} ${py + 2}C${px + 10 * m} ${py + 17} ${px - 10 * m} ${py + 17} ${px - 20 * m} ${py - 12 + S.bored * 9}Z`); ink(x, e, "#fff6b0", 5.5); } }
        ink(x, P("M-50 -58L-41 -66L-32 -58L-36 -50H-46Z"), hot("#43302c"), 3); const o = S.big > .1 ? 20 : 0; if (S.sad || S.shy) line(x, P("M-78 -24L-62 -36L-48 -24L-34 -36L-20 -24L-6 -36"), 7); else { const d = P(`M-96 -38L-78 -30L-62 -40L-41 -30L-20 -40L-4 -30L14 -38L6 ${-10 + o}L-10 ${2 + o}L-24 ${-8 + o}L-41 ${6 + o}L-58 ${-8 + o}L-72 ${2 + o}L-88 ${-10 + o}Z`); ink(x, d, S.wet ? "#332624" : "#fff0a0", 6); }
      },
      up: [184, -84],
    },
    blaze: {
      ults: ["bunkerdrop", "combustion"],
      mitt: "#8a94a4",
      shell: true, skin: "#c8342c", body: LOAF, desk: ["#f4ece6", "#7a201c"], pad: "#463a3a", lit: "#ff9a2a", plate: true, ...ARMS,
      back(x, S) { // two burners on his back and shoulders like doors
        for (const [a, b] of [[-86, -152], [46, -164]]) turn(x, a, b, a < 0 ? -.2 : .14, () => { if (!S.cut) for (const [o, z] of [[-10, .5], [14, .42]]) { x.save(); x.translate(o, -52); HEROES.ragnaros.flame(x, z * (1 + .1 * Math.sin(S.t * 15 + a + o)), "#ff8a1e", "#ffe27a"); x.restore(); } const e = new Path2D(); e.roundRect(-40, -46, 80, 80, 14); ink(x, e, hot("#9aa4b4")); line(x, P("M-34 -26H34"), 9, "#e8edf4"); const g = new Path2D(); g.ellipse(0, -46, 40, 13, 0, 0, TAU); ink(x, g, "#ffb03a", 5.5); });
        turn(x, -166, -50, S.highL ? -.24 : 0, () => { ink(x, P("M66 88V-40C54 -82 10 -94 -30 -82C-70 -70 -84 -30 -80 20L-62 88Z"), hot("#b02a24")); line(x, P("M-60 -30C-46 -60 -6 -70 32 -52"), 8, "#f08a70"); const e = new Path2D(); e.arc(-22, 10, 22, 0, TAU); ink(x, e, "#9aa4b4", 5.5); line(x, P("M-32 10H-12"), 6); });
      },
      on(x) { line(x, P("M66 -170C98 -144 118 -106 124 -60M-122 -130C-112 -146 -100 -156 -84 -164"), 5, "#7a1a18"); line(x, P("M-70 -172C-30 -184 20 -184 60 -168"), 8, "#f08a70"); fill(x, P("M-260 22C-140 10 60 10 260 18V110H-260Z"), "#6b7484"); line(x, P("M-220 22C-140 10 60 10 220 18"), 5); },
      paint(x, l, high) { const w = high ? .5 : .6; band(x, l, w, 1.4, "#8a94a4"); line(x, path([l.pos(w, -1.3), l.pos(w, 1.3)]), 5); for (const q of [w + .12, w + .24]) line(x, path([l.pos(q, -.7), l.pos(q, .7)]), 5, "#ff9a2a"); },
      face(x, S) {
        ink(x, P("M-134 -62C-136 -116 -100 -148 -40 -148C22 -148 60 -116 56 -62C54 -50 40 -46 24 -48H-104C-120 -46 -132 -50 -134 -62Z"), hot("#9aa4b4")); const v = P("M-122 -68C-122 -106 -90 -132 -40 -132C12 -132 46 -106 44 -68C42 -60 30 -58 20 -58H-100C-112 -58 -120 -60 -122 -68Z"); ink(x, v, "#241418", 5); line(x, P("M-104 -96C-96 -110 -84 -118 -70 -122"), 6, "#7a5a60");
        glow(x, "#ff7a1a", () => { for (const [px, m] of [[-84, 1], [4, -1]]) { const py = -88; if (S.dead) line(x, P(`M${px - 11} ${py - 10}L${px + 11} ${py + 10}M${px + 11} ${py - 10}L${px - 11} ${py + 10}`), 7, "#ffb03a"); else if (S.dizzy) lid(x, px, py, S); else if (S.shy && !S.blink) { const e = new Path2D(); e.arc(px, py, 15, 0, TAU); line(x, e, 6, "#ffb03a"); const p = new Path2D(); p.arc(px - 4, py, 4.5, 0, TAU); fill(x, p, "#ffe27a"); } else if (S.joy) line(x, P(`M${px - 16} ${py + 7}Q${px} ${py - 14} ${px + 16} ${py + 7}`), 8.5, "#ffb03a"); else if (S.blink) line(x, P(`M${px - 15} ${py + 2}H${px + 15}`), S.shut ? 7 : 5, "#ffb03a"); else fill(x, P(`M${px - 23 * m} ${py - 13 + S.bored * 10 - S.big * 3}L${px + 20 * m} ${py}C${px + 12 * m} ${py + 14} ${px - 12 * m} ${py + 14} ${px - 23 * m} ${py - 13 + S.bored * 10 - S.big * 3}Z`), "#ffb03a"); } });
        // the skull he painted on it himself
        const g = S.big > .1 ? 7 : 0; ink(x, P(`M-92 -30C-98 -18 -88 -4 -80 0L-76 ${22 + g}L-62 ${10 + g}L-54 ${28 + g}L-41 ${12 + g}L-28 ${28 + g}L-20 ${10 + g}L-6 ${22 + g}L-2 0C6 -4 16 -18 10 -30C0 -24 -4 -30 -6 -40C-18 -30 -26 -34 -30 -44C-40 -34 -52 -34 -56 -44C-60 -32 -70 -30 -78 -38C-80 -28 -84 -24 -92 -30Z`), hot("#ffae2a"), 5); for (const m of [-1, 1]) fill(x, P(`M${-41 + m * 8} -8L${-41 + m * 30} -18L${-41 + m * 26} 0Z`), INK); fill(x, P("M-46 6L-41 -2L-36 6Z"), INK);
      },
      top(x, S) { turn(x, S.high ? 122 : 128, S.high ? -38 : -44, tilt(S, .1), () => { ink(x, P("M-56 34C-66 -20 -34 -58 10 -56C54 -52 76 -12 66 34C30 48 -22 50 -56 34Z"), hot("#b02a24")); line(x, P("M-38 -8C-28 -30 -8 -38 14 -38"), 8, "#f08a70"); const e = new Path2D(); e.arc(8, 4, 21, 0, TAU); ink(x, e, hot("#9aa4b4"), 5.5); line(x, P("M-2 4H18"), 6); }); },
      up: [184, -86],
    },
    junkrat: {
      ults: ["rocketride", "riptire"],
      skin: "#ecc09c", body: LOAF, desk: ["#f6eed8", "#8a6a2a"], pad: "#4a4a3e", lit: "#ffc83a", ...ARMS,
      back(x, S) { // the tire on his back, spikes and all
        if (!S.gone) turn(x, 126, -80, S.tail * .12, () => { for (let i = 0; i < 7; i++) turn(x, 0, 0, -1.1 + i * .52, () => ink(x, P("M-19 -84L0 -132L19 -84Z"), hot("#aab2be"), 5.5)); const e = new Path2D(); e.arc(0, 0, 92, 0, TAU); ink(x, e, hot("#3a3a44")); const g = new Path2D(); g.arc(0, 0, 70, 0, TAU); line(x, g, 5, "#5f5f6c"); });
        for (const [a, b, r] of [[-108, -150, -.75], [-70, -174, -.4], [-24, -186, -.1], [26, -178, .25], [70, -150, .6]]) turn(x, a, b, r + S.tail * .12, () => { ink(x, P("M-30 34C-32 0 -16 -36 8 -62C10 -40 30 -20 30 34Z"), hot("#f4cf5a")); fill(x, P("M-8 -26C-2 -40 2 -50 8 -60C10 -44 16 -36 20 -26C12 -20 0 -20 -8 -26Z"), "#ff7a1e"); });
        turn(x, -170, -16, S.highL ? -.2 : 0, () => { for (const [a, b] of [[-14, -30], [18, -44], [4, 6]]) { const e = new Path2D(); e.arc(a, b, 28, 0, TAU); ink(x, e, hot("#e0ad2a")); line(x, P(`M${a - 24} ${b + 4}H${a + 24}`), 8, "#5a5f6a"); } });
      },
      on(x) { const e = "M-170 -60C-150 -84 -136 -110 -116 -126C-104 -112 -92 -112 -84 -128C-70 -114 -54 -112 -44 -132C-30 -114 -14 -112 0 -130C10 -114 24 -112 42 -124C68 -110 84 -80 92 -40"; fill(x, P(e + "L220 -40V-220H-220V-60Z"), "#f4cf5a"); line(x, P(e), 5); line(x, P("M42 -124C64 -140 84 -140 100 -130M-44 -132L-40 -156M0 -130L10 -152"), 5, "#c49a2a"); line(x, P("M122 -160C104 -90 100 -20 110 60"), 27); line(x, P("M122 -160C104 -90 100 -20 110 60"), 17, "#6b4a34"); },
      paint(x, l, high) { const [a, b] = high ? [.26, .54] : [.44, .68]; band(x, l, a, b, "#e0ad2a"); for (const q of [a, b]) line(x, path([l.pos(q, -1.3), l.pos(q, 1.3)]), 4.5); line(x, path([l.pos((a + b) / 2, -1.2), l.pos((a + b) / 2, 1.2)]), 6, "#5a4a2a"); },
      face(x, S) {
        fill(x, P("M-116 -60C-126 -44 -112 -30 -96 -36C-84 -26 -72 -34 -76 -46C-74 -58 -104 -66 -116 -60Z"), hot("#cda07c")); fill(x, P("M22 -34C34 -40 50 -32 46 -20C40 -10 20 -12 18 -22Z"), hot("#cda07c"));
        for (const [px, r] of [[-86, 21], [4, 24]]) { const py = -80; if (S.dead || S.dizzy || S.joy || S.blink || S.shy) lid(x, px, py, S); else { const e = new Path2D(); e.arc(px, py, r, 0, TAU); ink(x, e, "#fff", 5); const i = new Path2D(); i.arc(px - 3 - 5 * (S.glance || 0), py + 1, 10, 0, TAU); fill(x, i, "#ff9a1e"); const p = new Path2D(); p.arc(px - 3 - 5 * (S.glance || 0), py + 1, 4, 0, TAU); fill(x, p, INK); if (S.bored > .02) { x.save(); x.beginPath(); x.rect(px - 30, py - 30, 60, 12 + S.bored * 18); x.clip(); ink(x, e, hot("#c99a78"), 5); x.restore(); line(x, P(`M${px - r} ${py - 18 + S.bored * 18}H${px + r}`), 5); } } }
        brow(x, S, [-120, -122, -68, -104], [-20, -106, 38, -126], 14, "#e0b83a"); ink(x, P("M-52 -70C-40 -76 -30 -66 -30 -54C-30 -44 -40 -42 -50 -44C-60 -46 -62 -52 -56 -58Z"), hot("#dba886"), 5);
        if (S.sad || S.shy) line(x, P("M-72 -20Q-56 -34 -41 -24Q-26 -14 -8 -28"), 6); else { const o = S.big > .1 ? 22 : 0; ink(x, P(`M-106 -42C-84 -28 -4 -28 24 -44C22 ${-8 + o} -6 ${10 + o} -41 ${10 + o}C-76 ${10 + o} -104 ${-8 + o} -106 -42Z`), "#5a2030", 5.5); x.save(); x.clip(P(`M-106 -42C-84 -28 -4 -28 24 -44C22 ${-8 + o} -6 ${10 + o} -41 ${10 + o}C-76 ${10 + o} -104 ${-8 + o} -106 -42Z`)); fill(x, P("M-110 -46H28V-12C-10 -4 -70 -4 -110 -12Z"), "#fff3c4"); line(x, P("M-110 -12C-70 -4 -10 -4 28 -12M-86 -36V-8M-66 -34V-6M-44 -34V-5M-22 -34V-6M0 -36V-8"), 4); fill(x, P("M-44 -34H-24V-6H-44Z"), "#e0ad2a"); x.restore(); line(x, P("M-112 -48L-100 -38M30 -50L18 -40"), 5.5); }
      },
      up: [182, -84],
    },
    alexstrasza: {
      sleeve: "#4a2a4a",
      ults: ["lifebinder", "cleansingflame"],
      mitt: "#4a2a4a",
      skin: "#f2c4a0", body: LOAF, desk: ["#fcefdc", "#a8202a"], pad: "#54383c", lit: "#ff5a5a", plate: true, ...ARMS,
      back(x, S) { // the horns of the Dragonqueen
        turn(x, 108, -60, S.tail * .3, () => ink(x, P("M-60 -80C10 -86 70 -40 72 20C72 50 88 66 104 72C64 94 10 84 -20 60Z"), hot("#b01a2e")));
        for (const m of [-1, 1]) turn(x, m < 0 ? -92 : 34, -152, m * S.ear * .05, () => { x.scale(m, 1); ink(x, P("M-26 26C-18 -16 16 -36 54 -32C84 -30 100 -44 102 -78C146 -36 128 24 74 28C44 30 26 26 12 36Z"), hot("#5a3a7a")); ink(x, P("M100 -36C104 -50 104 -64 102 -78C132 -48 134 -16 116 4Z"), hot("#f0b83a"), 5); for (const d of ["M22 -28L32 28", "M62 -32L74 26"]) { line(x, P(d), 18); line(x, P(d), 9, hot("#f0b83a")); } line(x, P("M78 30V52"), 10); line(x, P("M78 30V52"), 4, "#f0b83a"); ink(x, P("M78 48L88 62L78 78L68 62Z"), "#d23df0", 4.5); });
        turn(x, -168, -28, S.highL ? -.3 : 0, () => { ink(x, P("M58 72V-26L30 -46L10 -78L-6 -44L-40 -66L-38 -26L-72 -14L-52 14L-58 72Z"), hot("#f0b83a")); ink(x, P("M-52 74C-66 50 -48 34 -34 38C-28 20 -4 20 4 34C20 22 42 30 42 48C58 52 56 70 48 76Z"), hot("#f6efe4"), 5.5); });
      },
      on(x) { const e = "M-170 0C-158 -60 -140 -100 -110 -116C-86 -106 -56 -116 -40 -138C-22 -114 18 -104 50 -110C80 -74 76 -20 90 40"; fill(x, P(e + "L220 60V-220H-220V0Z"), "#c41e34"); line(x, P(e), 5); line(x, P("M-40 -138C-40 -158 -32 -172 -20 -182M50 -110C86 -96 106 -56 106 -8M-110 -116C-98 -140 -82 -156 -64 -166"), 5, "#7a0f22"); fill(x, P("M-260 16C-140 4 60 4 260 12V110H-260Z"), "#8a1424"); line(x, P("M-220 16C-140 4 60 4 220 12"), 15); line(x, P("M-220 16C-140 4 60 4 220 12"), 8, "#f0b83a"); },
      paint(x, l, high) { sleeve(x, l, high, "#4a2a4a"); const [a, b] = high ? [.34, .56] : [.44, .62]; band(x, l, a, b, "#a8202a"); for (const q of [a, b]) { line(x, path([l.pos(q, -1.3), l.pos(q, 1.3)]), 11); line(x, path([l.pos(q, -1.3), l.pos(q, 1.3)]), 5, "#f0b83a"); } },
      face(x, S) {
        turn(x, -40, -142, 0, () => { ink(x, P("M-72 26C-52 4 -34 6 -20 -6L-14 -34L0 -14L14 -34L20 -6C34 6 52 4 74 24C40 14 20 18 0 30C-20 18 -40 14 -72 26Z"), hot("#f0b83a"), 5.5); ink(x, P("M0 -8L11 6L0 20L-11 6Z"), "#e0304a", 4); });
        lid(x, -86, -74, S, "#ffb02a", "#cf9a78"); lid(x, 4, -76, S, "#ffb02a", "#cf9a78"); if (!S.blink && !S.shy && !S.joy && !S.dead && !S.dizzy) for (const m of [[-99, -80, -113, -90], [18, -82, 32, -92]]) line(x, P(`M${m[0]} ${m[1]}L${m[2]} ${m[3]}`), 6); brow(x, S, [-112, -104, -68, -96], [-18, -96, 28, -106], 7, "#8a1424"); line(x, P("M-42 -62Q-50 -54 -41 -51"), 4, "#cf9470");
        if (S.big > .1 || S.sad || S.shy || S.joy) say(x, S, -41, -32, 19, ""); else ink(x, P("M-60 -36C-53 -42 -46 -40 -41 -37C-36 -40 -29 -42 -22 -36C-28 -26 -50 -26 -60 -36Z"), hot("#b01a2e"), 3.5);
      },
      top(x, S) { for (const [d, k] of [["M-112 -122C-150 -104 -168 -66 -160 -30C-158 -8 -168 8 -182 18C-150 24 -124 6 -122 -24C-122 -52 -104 -66 -100 -96Z", "M-124 -96C-144 -72 -146 -42 -142 -14"], ["M46 -112C78 -100 92 -66 88 -34C86 -8 72 6 62 24C96 26 124 4 126 -34C128 -80 104 -120 70 -134Z", "M72 -112C104 -84 112 -40 98 -4"]]) { ink(x, P(d), hot("#c41e34")); line(x, P(k), 5, "#7a0f22"); } turn(x, S.high ? 122 : 126, S.high ? -34 : -40, tilt(S), () => { ink(x, P("M-52 28C-58 -10 -34 -36 -12 -40L-2 -74L16 -42L50 -62L46 -26L72 -12L56 6L58 28C24 42 -20 42 -52 28Z"), hot("#f0b83a")); ink(x, P("M-46 36C-60 18 -42 2 -28 6C-22 -10 2 -10 10 2C26 -8 46 2 46 18C58 22 58 38 50 42C20 52 -18 50 -46 36Z"), hot("#f6efe4"), 5.5); }); },
      up: [182, -88],
    },
    alarak: {
      ults: ["deadlycharge", "counterstrike"],
      skin: "#3a3742", body: LOAF, desk: ["#e9e4ea", "#4a1420"], pad: "#3c343c", lit: "#ff4a4a", mitt: "#4a4654", plate: true, ...ARMS,
      back(x, S) { // two tall fins with red in them, and the blade on his arm
        for (const [a, b, r] of [[-70, -146, -.34], [84, -146, .52]]) turn(x, a, b, r + S.tail * .06, () => { ink(x, P("M-24 60C-34 -10 -40 -60 -8 -112C2 -84 26 -40 22 60Z"), hot("#2a2832")); glow(x, "#ff2a2a", () => fill(x, P("M-10 40C-18 -6 -22 -46 -8 -82C2 -52 12 -10 8 40Z"), "#e0302f")); });
        turn(x, -166, -40, S.highL ? -.3 : 0, () => { ink(x, P("M60 74V-30L10 -66L-92 -46L-50 -22L-84 6L-44 14L-62 74Z"), hot("#3a3742")); line(x, P("M-60 -40L6 -46L46 -22"), 7, hot("#8a2430")); });
      },
      on(x) { fill(x, P("M-260 20C-140 8 60 8 260 16V110H-260Z"), "#5a1420"); line(x, P("M-220 20C-140 8 60 8 220 16"), 12); line(x, P("M-220 20C-140 8 60 8 220 16"), 5, "#e0302f"); line(x, P("M84 -140C110 -112 124 -70 124 -20"), 5, "#1f1d26"); },
      paint(x, l, high) { guard(x, l, high, "#2a2832", "#ff4a4a"); },
      face(x, S) { // a pale face with no mouth, in a dark hood
        ink(x, P("M-122 -40C-132 -104 -104 -150 -44 -176C22 -152 54 -106 44 -42C30 -8 -8 14 -40 30C-72 14 -110 -8 -122 -40Z"), hot("#a9a4b4")); fill(x, P("M-44 -168C-60 -140 -58 -120 -42 -96C-26 -120 -26 -142 -44 -168Z"), "#c4c0cc"); line(x, P("M-42 -96V-30M-66 -26L-58 6M-18 -26L-26 6M-42 -18V14"), 5, "#746f80");
        gaze(x, S, "#ff3a34", -72); if (!S.shy && !S.sad) line(x, P("M-112 -100L-62 -84M-20 -84L32 -102"), 10, "#6b6676"); else line(x, P("M-110 -96L-66 -110M-18 -110L30 -98"), 10, "#6b6676");
      },
      top(x, S) { pad2(x, S, () => { ink(x, P("M-52 30C-62 -20 -30 -56 14 -54L84 -72L58 -30L92 -6L60 4L64 30C26 44 -18 44 -52 30Z"), hot("#3a3742")); line(x, P("M-38 16C-40 -14 -16 -34 12 -34L46 -42"), 7, hot("#8a2430")); const e = new Path2D(); e.ellipse(8, 4, 17, 13, 0, 0, TAU); glow(x, "#ff2a2a", () => ink(x, e, "#ff3a34", 5)); }); },
      up: [182, -88],
    },
    azmodan: {
      ults: ["demonicinvasion", "tideofsin"],
      skin: "#b3a898", body: LOAF, desk: ["#f1e6d4", "#7a5a1c"], pad: "#4c4238", lit: "#ffab3a", ...ARMS,
      back(x, S) { // two great horns and the back of a crab
        horns(x, S, [-96, -150], [52, -160], "M-34 34C-34 -20 -14 -56 10 -86C22 -62 70 -40 96 6C60 -4 40 14 26 36Z", "#3a332e", () => { line(x, P("M-8 -40L18 -28M-18 -12L16 -2"), 5, "#6b5f54"); });
        for (const [a, b, r] of [[126, -110, .7], [156, -60, 1.1], [-150, -90, -.9]]) turn(x, a, b, r + S.tail * .2, () => ink(x, P("M-24 24L0 -52L24 24Z"), hot("#3a332e")));
      },
      on(x) { fill(x, P("M-170 -96C-140 -120 -90 -112 -60 -128C-30 -114 10 -116 40 -124C70 -112 110 -112 170 -80V-220H-170Z"), "#3a332e"); line(x, P("M-170 -96C-140 -120 -90 -112 -60 -128C-30 -114 10 -116 40 -124C70 -112 110 -112 170 -80"), 5); line(x, P("M84 -72L104 -60M102 -40L122 -32M80 -16L98 -4"), 7, "#94897a"); fill(x, P("M-260 24C-140 12 60 12 260 20V110H-260Z"), "#d9a62e"); line(x, P("M-220 24C-140 12 60 12 220 20"), 6); },
      paint(x, l, high) { const [a, b] = high ? [.24, .58] : [.42, .72]; band(x, l, a, b, "#d9a62e"); for (const q of [a, b]) line(x, path([l.pos(q, -1.3), l.pos(q, 1.3)]), 4.5); const p = l.pos((a + b) / 2, 0), e = new Path2D(); e.arc(p[0], p[1], 10, 0, TAU); ink(x, e, "#b0301a", 4); },
      face(x, S) { // little eyes, a great deal of mouth
        gaze(x, S, "#ffb02a", -92, [[-80, 1], [-2, -1]], .85); gaze(x, S.dizzy ? { ...S, dizzy: false, blink: 1 } : S, "#ffb02a", -112, [[-112, 1], [30, -1]], .45); const o = S.big > .1 ? 18 : S.joy ? 8 : 0;
        glow(x, "#ff7a1a", () => ink(x, P(`M-124 -58C-80 -44 -4 -44 40 -60C46 ${-8 + o} 8 ${28 + o} -42 ${28 + o}C-92 ${28 + o} -130 ${-8 + o} -124 -58Z`), "#e0501a")); fill(x, P(`M-96 ${-20 + o * .5}C-60 ${-6 + o * .5} -24 ${-6 + o * .5} 12 ${-20 + o * .5}C6 ${8 + o} -16 ${18 + o} -42 ${18 + o}C-68 ${18 + o} -92 ${8 + o} -96 ${-20 + o * .5}Z`), "#ffb03a");
        for (let i = 0; i < 6; i++) { const a = -110 + i * 27; ink(x, P(`M${a - 11} ${-52 + 6 * Math.sin(i * .62)}L${a} ${-24 + 6 * Math.sin(i * .62)}L${a + 11} ${-52 + 6 * Math.sin(i * .62)}Z`), "#f7eed4", 4); } for (let i = 0; i < 4; i++) { const a = -84 + i * 28; ink(x, P(`M${a - 11} ${22 + o - Math.abs(i - 1.5) * 8}L${a} ${-6 + o - Math.abs(i - 1.5) * 8}L${a + 11} ${22 + o - Math.abs(i - 1.5) * 8}Z`), "#f7eed4", 4); }
      },
      up: [180, -84],
    },
    cassia: {
      ults: ["balllightning", "valkyrie"],
      skin: "#f3dccb", body: LOAF, desk: ["#fbeedd", "#9a2420"], pad: "#54403a", lit: "#ffd23a", plate: true, mitt: "#a8302a", ...ARMS,
      back(x, S) { // white plait, and the round shield
        turn(x, 132, -52, S.tail * .4, () => { for (const [a, b] of [[10, -40], [26, -8], [38, 24], [46, 54]]) { const e = new Path2D(); e.ellipse(a, b, 27, 23, .5, 0, TAU); ink(x, e, hot("#f1f0f4")); } });
        turn(x, -190, -34, S.highL ? -.3 : 0, () => { const e = new Path2D(); e.ellipse(0, 0, 62, 74, 0, 0, TAU); ink(x, e, hot("#e0ad45")); const i = new Path2D(); i.ellipse(0, 0, 44, 55, 0, 0, TAU); ink(x, i, hot("#b8302a"), 5); const s = star(26, 4, .4); ink(x, s, hot("#e0ad45"), 5); });
      },
      on(x) { fill(x, P("M66 -120C96 -90 104 -40 104 40H220V-160H66Z"), "#f1f0f4"); line(x, P("M66 -120C96 -90 104 -40 104 40"), 5); line(x, P("M96 -130C124 -100 132 -60 132 -14"), 5, "#c4c2cc"); fill(x, P("M-260 16C-140 4 60 4 260 12V110H-260Z"), "#a8302a"); line(x, P("M-220 16C-140 4 60 4 220 12"), 14); line(x, P("M-220 16C-140 4 60 4 220 12"), 7, "#e0ad45"); },
      paint(x, l, high) { guard(x, l, high, "#a8302a", "#ffd76a"); },
      face(x, S) {
        lid(x, -84, -70, S, "#58b8d8", "#c9a892"); lid(x, 6, -72, S, "#58b8d8", "#c9a892"); line(x, P("M-94 -50L-90 -24M-74 -50L-78 -28M-4 -50L2 -28M16 -50L12 -24"), 5.5, "#c22a2a"); line(x, P("M-42 -54Q-50 -46 -41 -43"), 4, "#cfa58e"); if (S.big > .1 || S.sad || S.shy || S.joy) say(x, S, -40, -22, 18, ""); else line(x, P("M-56 -22Q-41 -26 -24 -22"), 6, "#9a2f38");
        // the helmet of the Amazons
        ink(x, P("M-138 -30C-150 -110 -124 -168 -54 -190C10 -204 90 -178 112 -112C122 -76 118 -50 110 -28L62 -20C66 -60 62 -84 48 -100L-20 -98L-34 -62H-48L-58 -98L-106 -94C-116 -76 -114 -50 -108 -20Z"), hot("#e0ad45")); line(x, P("M-56 -98C-100 -112 -124 -92 -130 -60M-22 -98C30 -112 74 -96 92 -52"), 5, "#a8741c"); ink(x, P("M-40 -160L-18 -132L-40 -98L-62 -132Z"), hot("#c22a2a"), 5);
      },
      top(x, S) { for (const [m, a, b] of [[-1, -122, -128], [1, 96, -136]]) turn(x, a, b, m * (.1 + S.ear * .12), () => { x.scale(m, 1); ink(x, P("M-20 34C-26 -20 -16 -70 16 -110C22 -84 40 -70 34 -48C52 -40 52 -22 40 -8C50 6 40 26 22 36Z"), hot("#f0c86a")); line(x, P("M-2 20C-6 -12 0 -44 12 -74M12 24C10 2 14 -20 24 -40"), 5, "#b8842a"); }); if (!S.xray) pad2(x, S, () => { ink(x, P("M-52 28C-60 -18 -28 -50 10 -48C48 -44 66 -14 62 26C28 42 -18 44 -52 28Z"), hot("#b8302a")); line(x, P("M-40 22C-10 34 28 34 54 20"), 9, hot("#e0ad45")); line(x, P("M-22 -30C2 -14 26 -14 44 -28"), 6, hot("#7a1a1a")); }); },
      up: [182, -84],
    },
    cho: {
      ults: ["hammeroftwilight", "upheaval"],
      skin: "#d99a5e", body: LOAF, desk: ["#f3e6d6", "#5a2f7a"], pad: "#4a3a56", lit: "#c77aff", ...ARMS,
      back(x, S) { // Gall looks over his shoulder; iron on the other one
        turn(x, 154, -118, S.tail * .12 + .16, () => { ink(x, P("M-60 80C-66 10 -56 -44 -6 -62C44 -66 70 -30 70 20L74 80Z"), hot("#d99a5e")); fill(x, P("M-46 -22C-30 -50 10 -60 40 -44C50 -34 58 -24 60 -12C30 -26 -10 -28 -46 -8Z"), hot("#b32a3a")); turn(x, 6, -52, 0, () => ink(x, P("M-20 6L2 -58L22 4C10 12 -8 12 -20 6Z"), hot("#e9dcc0")));
          const e = new Path2D(); e.ellipse(8, -8, 24, 21, 0, 0, TAU); if (S.dizzy) { x.save(); x.translate(8, -8); lid(x, 0, 0, S); x.restore(); } else if (S.blink || S.joy) line(x, P("M-12 -6Q8 8 28 -6"), 6); else { ink(x, e, "#fff"); const i = new Path2D(); i.arc(0, -7, 11, 0, TAU); fill(x, i, "#8a3df0"); const p = new Path2D(); p.arc(0, -7, 5, 0, TAU); fill(x, p, INK); } line(x, P("M-24 -34L38 -36"), 8); line(x, P("M-14 34Q8 26 30 34"), 6); });
        turn(x, -166, -44, S.highL ? -.3 : 0, () => { ink(x, P("M66 78V-24C44 -64 -10 -70 -44 -44L-98 -64L-78 -18L-104 12L-70 30L-60 78Z"), hot("#8a8f9a")); line(x, P("M-60 -18C-20 -36 20 -32 48 -6M-58 14C-20 0 20 2 52 24"), 6, hot("#5a5f6a")); });
      },
      on(x) { fill(x, P("M-140 -110C-104 -150 -60 -168 -10 -170C40 -170 88 -140 100 -100C76 -118 40 -126 0 -122C-46 -126 -96 -120 -140 -86Z"), "#c98548"); line(x, P("M88 -64C76 -50 70 -36 72 -20M112 -74C102 -58 98 -40 100 -24"), 9, "#b3503a"); fill(x, P("M-260 26C-140 14 60 14 260 22V110H-260Z"), "#5a4a44"); line(x, P("M-220 26C-140 14 60 14 220 22"), 5); },
      paint(x, l, high) { const [a, b] = high ? [.24, .5] : [.42, .62]; band(x, l, a, b, "#6b6470"); for (const q of [a, b]) line(x, path([l.pos(q, -1.3), l.pos(q, 1.3)]), 4.5); for (const s of [-.5, .5]) { const p = l.pos((a + b) / 2, s), e = new Path2D(); e.arc(p[0], p[1], 6, 0, TAU); ink(x, e, "#c9c4d0", 3.5); } },
      face(x, S) {
        turn(x, -34, -176, S.ear * .3, () => { ink(x, P("M-22 14C-46 -10 -44 -46 -14 -62C-10 -48 0 -50 6 -66C16 -48 26 -46 38 -56C54 -34 42 -6 24 14Z"), hot("#241c22")); ink(x, P("M-26 16L-22 -8H22L26 16Z"), hot("#b32a3a"), 5); });
        lid(x, -84, -82, S, "#ffcf4a", "#a86a34"); lid(x, 4, -84, S, "#ffcf4a", "#a86a34"); brow(x, S, [-114, -114, -62, -98], [-20, -98, 34, -116], 12, "#3a241c"); { const n = new Path2D(); n.ellipse(-41, -56, 20, 13, 0, 0, TAU); ink(x, n, hot("#c98548"), 5); } fill(x, P("M-50 -56a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0 -7 0M-38 -56a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0 -7 0"), INK);
        if (S.big > .1) ink(x, P("M-88 -34C-60 -42 -22 -42 6 -34C6 4 -16 18 -41 18C-66 18 -88 4 -88 -34Z"), "#5a2030", 5.5); else line(x, P(S.joy ? "M-90 -30Q-41 6 8 -32" : "M-88 -20Q-41 -34 6 -20"), 6); for (const m of [-1, 1]) ink(x, P(`M${-41 + m * 38} -14C${-41 + m * 54} -26 ${-41 + m * 56} -46 ${-41 + m * 46} -62C${-41 + m * 38} -48 ${-41 + m * 26} -34 ${-41 + m * 18} -18Z`), "#f7f1df", 5);
      },
      up: [180, -78],
    },
    diablo: {
      ults: ["apocalypse", "lightningbreath"],
      skin: "#d23340", body: LOAF, desk: ["#f6e0d2", "#4a1016"], pad: "#4a2c2c", lit: "#ff9a2a", ...ARMS,
      back(x, S) { // spikes, and more spikes
        for (const [a, b, r, z] of [[-118, -134, -.7, 1], [-66, -170, -.3, 1.1], [54, -176, .3, 1.15], [108, -138, .7, 1.1], [150, -84, 1.05, 1.1], [-158, -72, -1.05, .9]]) turn(x, a, b, r + S.tail * .08, () => { x.scale(z, z); ink(x, P("M-24 26C-18 -20 -8 -50 6 -78C14 -44 22 -16 24 26Z"), hot("#3a2c30")); line(x, P("M0 10C2 -14 4 -30 6 -46"), 5, "#6b5a60"); });
      },
      on(x) { fill(x, P("M-60 -190L-40 -118L-18 -190Z"), "#9c1c2a"); line(x, P("M70 -150C96 -128 110 -96 112 -60M92 -40L112 -28M74 -18L96 -4"), 6, "#96182a"); fill(x, P("M-260 26C-160 -2 -130 30 -96 10C-60 34 -20 34 14 10C50 30 90 -2 260 22V110H-260Z"), "#e88a5a"); line(x, P("M-220 22C-160 -2 -130 30 -96 10C-60 34 -20 34 14 10C50 30 90 -2 220 18"), 5); },
      paint(x, l, high) { const s = high ? .36 : .52; for (const k of [0, .16]) for (const m of [-1, 1]) { const p = l.pos(s + k, m * 1.02), q = l.pos(s + k - .06, m * 1.9), r = l.pos(s + k - .13, m * 1.02); ink(x, path([p, q, r], true), "#3a2c30", 5); } },
      face(x, S) {
        gaze(x, S, "#ffc83a", -84); if (!S.shy && !S.sad) line(x, P("M-118 -118L-58 -96M-24 -96L36 -120"), 13, "#96182a"); else line(x, P("M-112 -104L-64 -122M-20 -122L30 -106"), 13, "#96182a"); line(x, P("M-50 -56L-46 -46M-32 -56L-36 -46"), 6);
        const o = S.big > .1 ? 20 : S.joy ? 8 : 0; glow(x, "#ff7a1a", () => ink(x, P(`M-92 -36C-60 -26 -22 -26 10 -36C10 ${2 + o} -14 ${20 + o} -41 ${20 + o}C-68 ${20 + o} -92 ${2 + o} -92 -36Z`), "#ff8a1a")); for (const a of [-76, -53, -30, -7]) ink(x, P(`M${a - 11} -30L${a} -8L${a + 11} -30Z`), "#fff6dc", 4); for (const a of [-62, -41, -20]) ink(x, P(`M${a - 10} ${17 + o - Math.abs(a + 41) * .3}L${a} ${-4 + o - Math.abs(a + 41) * .3}L${a + 10} ${17 + o - Math.abs(a + 41) * .3}Z`), "#fff6dc", 4);
      },
      top(x, S) { turn(x, -40, -150, 0, () => { ink(x, P("M-20 20C-14 -26 -6 -56 4 -84C14 -54 22 -22 24 20C10 30 -8 30 -20 20Z"), hot("#ffb84a")); line(x, P("M-8 6Q4 12 14 4M-4 -20Q4 -14 12 -22"), 4.5, "#c4741c"); });
        for (const [m, a, b] of [[-1, -118, -112], [1, 46, -114]]) turn(x, a, b, m * S.ear * .05, () => { x.scale(m, 1); ink(x, P("M-20 -26C22 -52 74 -28 74 20C74 62 36 84 -2 66C20 62 36 46 34 24C32 6 8 2 -12 16Z"), hot("#5a4a50")); line(x, P("M10 -34L12 -4M42 -26L30 6M66 2L36 18M70 38L32 38"), 5, "#8a7880"); }); },
      up: [180, -88],
    },
    fenix: {
      ults: ["purificationsalvo", "planetcracker"],
      skin: "#e0ad3a", body: P("M-160 60C-164 -30 -150 -106 -96 -146C-60 -172 40 -176 84 -148C140 -110 164 -40 164 60Z"), blob: P("M-156 0C-164 -60 -146 -112 -96 -146C-60 -172 40 -176 84 -148C134 -114 160 -60 154 4C142 38 60 42 0 42C-70 42 -146 36 -156 0Z"), desk: ["#f4f0e0", "#8a6a1e"], pad: "#44506a", lit: "#4ab8ff", mitt: "#7a6030", ...ARMS,
      back(x, S) { // antennas and the two cannons of a dragoon
        for (const [m, a, b] of [[-1, -92, -146], [1, 60, -152]]) turn(x, a, b, m * (.42 + S.ear * .2), () => { ink(x, P("M-9 20L-5 -78L5 -78L11 20Z"), hot("#c98f2a")); const e = new Path2D(); e.arc(0, -84, 9, 0, TAU); glow(x, "#4ab8ff", () => ink(x, e, "#7ad4ff", 5)); });
        for (const [m, a, b, r] of [[-1, -170, -40, S.highL ? -.4 : 0], [1, 172, -58, S.tail * .06]]) turn(x, a, b, r, () => { x.scale(m, 1); ink(x, P("M-54 74V-40C-20 -84 40 -80 70 -40L84 74Z"), hot("#b8862a")); line(x, P("M-26 -28C0 -54 34 -52 54 -26"), 7, hot("#7a5a1c")); const e = new Path2D(); e.arc(20, 14, 20, 0, TAU); ink(x, e, hot("#5a4a34")); const i = new Path2D(); i.arc(20, 14, 9, 0, TAU); glow(x, "#4ab8ff", () => fill(x, i, "#7ad4ff")); });
      },
      on(x) { fill(x, P("M-220 -10C-150 -34 -110 -20 -76 10C-52 26 -26 26 -4 10C40 -20 120 -34 220 -10V120H-220Z"), "#a8782a"); line(x, P("M-220 -10C-150 -34 -110 -20 -76 10C-52 26 -26 26 -4 10C40 -20 120 -34 220 -10"), 6); line(x, P("M-60 -180C-66 -150 -62 -130 -50 -116M0 -180C4 -150 0 -130 -14 -116M90 -130C116 -100 126 -66 126 -34"), 6, "#a8782a"); },
      paint(x, l, high) { guard(x, l, high, "#7a6030", "#7ad4ff"); },
      face(x, S) { // one long visor, and the light he talks with
        ink(x, P("M-128 -72C-130 -100 -100 -122 -40 -122C22 -122 54 -98 52 -70C36 -50 0 -44 -40 -44C-78 -44 -114 -50 -128 -72Z"), "#1c2436"); gaze(x, S, "#5cc8ff", -82);
        const o = S.big > .1 ? 1.35 : S.sad || S.shy ? .7 : 1; turn(x, -40, -2, 0, () => { x.scale(1, 1); ink(x, P("M-28 -20L0 -34L28 -20V18L0 34L-28 18Z"), hot("#c98f2a")); x.scale(o, o); const e = new Path2D(); e.ellipse(0, 0, 12, 17, 0, 0, TAU); glow(x, "#4ab8ff", () => ink(x, e, S.joy ? "#c4f0ff" : "#4ab8ff", 5)); });
      },
      up: [186, -84],
    },
    garrosh: {
      ults: ["warlordschallenge", "decimate"],
      skin: "#a8653a", body: LOAF, desk: ["#f1e3d0", "#6a2a1a"], pad: "#4a3a30", lit: "#ff6a3a", plate: true, ...ARMS,
      back(x, S) { // the tusks of Mannoroth
        turn(x, -168, -40, S.highL ? -.3 : 0, () => { ink(x, P("M64 78V-24C44 -56 -30 -60 -58 -24L-64 78Z"), hot("#5a5f6a")); for (const a of [-2, 30]) ink(x, P(`M${a - 14} -36L${a + 2} -92L${a + 16} -34Z`), hot("#a9aeb8"), 5.5); ink(x, P("M-46 24C-84 12 -92 -44 -60 -120C-52 -74 -30 -40 6 -28C22 -20 20 0 6 10C-10 24 -30 28 -46 24Z"), hot("#f1e6c8")); line(x, P("M-50 6C-66 -14 -68 -44 -60 -74"), 5, "#b8a47a"); for (const a of [-40, 4]) { const e = new Path2D(); e.arc(a, 26, 8, 0, TAU); ink(x, e, hot("#a9aeb8"), 4); } });
        for (const m of [-1, 1]) turn(x, m < 0 ? -136 : 124, -92, m * (.5 + S.ear * .25), () => { x.scale(m, 1); ink(x, P("M-20 26C-10 -10 20 -34 62 -44C52 -4 36 26 8 38Z"), hot("#a8653a")); });
      },
      on(x) { line(x, P("M70 -150C100 -140 116 -116 112 -92C108 -74 88 -76 90 -92M96 -52C122 -52 134 -32 126 -16C118 -4 102 -12 108 -24M-124 -132C-108 -128 -100 -140 -108 -150"), 11, "#3a221a"); fill(x, P("M-260 22C-140 10 60 10 260 18V110H-260Z"), "#5a4030"); line(x, P("M-220 22C-140 10 60 10 220 18"), 5); },
      paint(x, l, high) { const [a, b] = high ? [.24, .56] : [.42, .7]; band(x, l, a, b, "#5a4030"); for (const q of [a, b]) line(x, path([l.pos(q, -1.3), l.pos(q, 1.3)]), 4.5); for (const s of [-.55, .5]) { const p = l.pos((a + b) / 2, s), e = new Path2D(); e.arc(p[0], p[1], 7, 0, TAU); ink(x, e, "#c4c9d2", 3.5); } },
      face(x, S) {
        lid(x, -84, -82, S, "#ffc83a", "#7a4424"); lid(x, 4, -84, S, "#ffc83a", "#7a4424"); brow(x, S, [-118, -118, -60, -98], [-22, -98, 38, -120], 15, "#5a3018"); fill(x, P("M-128 -62C-116 -44 -100 -36 -86 -36H4C22 -38 40 -46 52 -64C62 -20 50 24 26 44H-108C-134 20 -138 -26 -128 -62Z"), "#33201b"); ink(x, P("M-54 -72C-66 -56 -62 -44 -50 -46C-46 -40 -36 -40 -32 -46C-20 -44 -16 -56 -28 -72Z"), hot("#95572e"), 4.5);
        ink(x, P(S.big > .1 ? "M-94 -28C-60 -38 -22 -38 12 -28C16 10 -10 26 -41 26C-72 26 -98 10 -94 -28Z" : "M-94 -22C-60 -30 -22 -30 12 -22C14 4 -10 16 -41 16C-72 16 -96 4 -94 -22Z"), hot("#4a2f26"), 5.5); if (S.big > .1) ink(x, P("M-74 -20C-52 -26 -30 -26 -8 -20C-8 6 -24 14 -41 14C-58 14 -74 6 -74 -20Z"), "#5a2030", 4.5); else line(x, P(S.joy ? "M-76 -12Q-41 12 -6 -12" : S.shy || S.sad ? "M-74 0Q-58 -10 -41 -2T-8 -2" : "M-76 -2Q-41 -12 -6 -2"), 6); for (const m of [-1, 1]) ink(x, P(`M${-41 + m * 26} 4C${-41 + m * 40} -8 ${-41 + m * 42} -28 ${-41 + m * 36} -46C${-41 + m * 28} -32 ${-41 + m * 18} -20 ${-41 + m * 12} 0Z`), "#f7f1df", 5);
      },
      top(x, S) { pad2(x, S, () => { ink(x, P("M-56 32C-64 -14 -34 -44 8 -44C48 -42 70 -12 66 30C28 44 -20 46 -56 32Z"), hot("#5a5f6a")); for (const [a, q] of [[-30, -.25], [-2, -.05]]) turn(x, a, -34, q, () => ink(x, P("M-14 8L0 -46L14 8Z"), hot("#a9aeb8"), 5.5)); ink(x, P("M-30 10C-34 -12 -10 -22 16 -28C48 -40 66 -70 66 -116C104 -58 96 4 58 24C30 38 -22 34 -30 10Z"), hot("#f1e6c8")); line(x, P("M20 8C54 2 74 -26 76 -62"), 5, "#b8a47a"); fill(x, oval(-12, 14, 5), "#5a5f6a"); }); },
      up: [184, -88],
    },
    hanzo: {
      ults: ["dragonstrike", "dragonsarrow"],
      skin: "#ecbd94", body: LOAF, desk: ["#eef0f4", "#2a4a8a"], pad: "#3c4250", lit: "#5ac8ff", ...ARMS,
      back(x, S) { // blue arrows, and a topknot in a gold ribbon
        turn(x, 134, -118, .5 + S.tail * .06, () => { for (const [a, b] of [[-26, 0], [0, -16], [26, -2]]) { line(x, P(`M${a} 40V${b - 40}`), 13); line(x, P(`M${a} 40V${b - 40}`), 5, "#c9ced8"); ink(x, P(`M${a - 13} ${b - 14}V${b - 56}L${a} ${b - 68}L${a + 13} ${b - 56}V${b - 14}L${a} ${b - 26}Z`), hot("#3ab8f0"), 5); } ink(x, P("M-46 10H46L38 100H-38Z"), hot("#3a3f4c")); });
        turn(x, 26, -182, .3 + S.ear * .2, () => { for (const [a, r] of [[-14, -.6], [2, -.05], [18, .5]]) turn(x, a, -10, r, () => ink(x, P("M-14 12C-18 -16 -8 -40 4 -58C14 -38 18 -14 14 12Z"), hot("#232633"))); ink(x, P("M-26 12L-20 -12H24L28 12Z"), hot("#e0ad45"), 5); });
        turn(x, 34, -170, 1.9 + S.tail * .4, () => ink(x, P("M0 -8C24 -30 60 -26 96 -40C80 -20 86 -6 76 6C48 6 24 12 0 10Z"), hot("#e0ad45"), 5));
      },
      on(x) { const e = "M-170 -30C-150 -60 -134 -104 -112 -118C-92 -128 -70 -116 -52 -126C-24 -132 12 -126 52 -114C66 -90 72 -64 74 -46C90 -50 100 -40 98 -20C96 -6 90 10 96 30"; fill(x, P(e + "L220 30V-220H-220V-30Z"), "#232633"); line(x, P(e), 5); line(x, P("M-70 -122C-66 -150 -44 -170 -10 -180M0 -128C6 -148 22 -162 46 -166M52 -114C84 -112 108 -86 114 -46"), 5, "#454b60"); fill(x, P("M-260 18C-160 6 -90 8 -40 26C-10 6 80 4 260 14V110H-260Z"), "#2c3040"); line(x, P("M-220 18C-160 6 -90 8 -40 26C-10 6 80 4 220 14"), 5); },
      paint(x, l, high) { const [a, b] = high ? [.1, .62] : [.4, .66]; if (l.pos(0, 0)[0] > 280) { const g = high ? .16 : Math.hypot(l.pos(0, 0)[0] - l.p[0], l.pos(0, 0)[1] - l.p[1]) < 130 ? .42 : .3; band(x, l, 0, g, "#2c3040"); fill(x, oval(...l.pos(0, 0), 26), "#2c3040"); line(x, path([l.pos(g, -1.3), l.pos(g, 1.3)]), 5); const d = path([l.pos(a, -.3), l.pos(a + .1, .55), l.pos(a + .2, -.5), l.pos(a + .3, .5)]); line(x, d, 13, "#2f86c8"); line(x, d, 5, "#8fdcff"); } else if (l.p[0] > 306) band(x, l, 0, b, "#2c3040"); else { sleeve(x, l, high, "#2c3040"); band(x, l, b, 1.4, "#ecbd94"); line(x, path([l.pos(b, -1.3), l.pos(b, 1.3)]), 5); } const w = high ? .66 : .72; band(x, l, w, w + .1, "#5a4636"); for (const q of [w, w + .1]) line(x, path([l.pos(q, -1.3), l.pos(q, 1.3)]), 4.5); },
      face(x, S) {
        lid(x, -84, -74, S, "#6b4a34", "#c9926a"); lid(x, 4, -76, S, "#6b4a34", "#c9926a"); brow(x, S, [-114, -110, -64, -94], [-18, -94, 32, -112], 11, "#232633"); line(x, P("M-42 -62Q-52 -50 -40 -46"), 5, "#c98e68");
        line(x, P("M-70 -30Q-41 -46 -12 -30"), 8, "#232633"); if (S.big > .1 || S.sad || S.shy || S.joy) say(x, S, -41, -20, 16, ""); else line(x, P("M-56 -20Q-41 -24 -26 -20"), 5.5); fill(x, P("M-58 -4C-50 -10 -32 -10 -24 -4C-26 10 -34 20 -41 24C-48 20 -56 10 -58 -4Z"), "#232633");
      },
      up: [178, -82],
    },
    hogger: {
      ults: ["shockwave", "hoardapult"],
      skin: "#7a614c", body: LOAF, desk: ["#f1e6d2", "#4a3a7a"], pad: "#4a4038", lit: "#9aff4a", mitt: "#5a4638", ...ARMS,
      back(x, S) { // mane, ears, and the ball on his chain
        turn(x, 150, -50, S.tail * .05, () => { for (let i = 0; i < 3; i++) { const e = new Path2D(); e.ellipse(-20 + i * 12, -66 + i * 20, 10, 14, .3 + i, 0, TAU); line(x, e, 13); line(x, e, 5, "#9aa0ac"); } for (let i = 0; i < 8; i++) turn(x, 24, 14, i * TAU / 8, () => ink(x, P("M-12 -40L0 -66L12 -40Z"), hot("#c9ced8"), 5)); const e = new Path2D(); e.arc(24, 14, 46, 0, TAU); ink(x, e, hot("#6b7080")); });
        for (const m of [-1, 1]) turn(x, m < 0 ? -112 : 74, -142, m * (.32 + S.ear * .25), () => { x.scale(m, 1); ink(x, P("M-34 34C-34 -20 -14 -62 26 -84C40 -44 40 0 24 38Z"), hot("#7a614c")); fill(x, P("M-14 24C-14 -12 -2 -38 18 -56C24 -28 24 0 14 26Z"), hot("#c98f74")); });
      },
      on(x) { fill(x, P("M-62 -210L-70 -160L-46 -132L-26 -154L-6 -126L16 -146L42 -112L62 -128L82 -86L100 -96L112 -50L132 -54L140 0H220V-210Z"), "#3a3f5c"); line(x, P("M-70 -160L-46 -132L-26 -154L-6 -126L16 -146L42 -112L62 -128L82 -86L100 -96L112 -50L132 -54L140 0"), 5); fill(x, P("M-260 22C-140 10 60 10 260 18V110H-260Z"), "#5a4a78"); line(x, P("M-220 22C-140 10 60 10 220 18"), 5); },
      paint(x, l, high) { const [a, b] = high ? [.3, .56] : [.46, .68]; band(x, l, a, b, "#8a8f9c"); for (const q of [a, b]) line(x, path([l.pos(q, -1.3), l.pos(q, 1.3)]), 4.5); for (const o of [-14, 2, 16]) line(x, path([l.pos(.86, o / 27), l.pos(1, o / 27)]), 4.5); },
      face(x, S) { // a snout full of teeth
        lid(x, -82, -92, S, "#7aff3a", "#54402f"); lid(x, 2, -94, S, "#7aff3a", "#54402f"); brow(x, S, [-114, -124, -58, -108], [-22, -108, 34, -126], 12, "#3a2c22"); const o = S.big > .1 ? 20 : S.joy ? 8 : 0;
        ink(x, P(`M-108 -42L20 -42L10 ${2 + o}C-6 ${22 + o} -78 ${22 + o} -96 ${2 + o}Z`), "#5a2030", 6); for (let i = 0; i < 4; i++) ink(x, P(`M${-90 + i * 28} ${10 + o}L${-80 + i * 28} ${-10 + o}L${-70 + i * 28} ${12 + o}Z`), "#fff6dc", 4); ink(x, P("M-116 -44C-118 -72 -86 -86 -42 -86C2 -86 32 -72 30 -44C22 -26 6 -24 -8 -30C-22 -22 -32 -24 -42 -30C-52 -24 -62 -22 -76 -30C-90 -24 -108 -26 -116 -44Z"), hot("#a3846a")); for (const a of [-96, 12]) ink(x, P(`M${a - 11} -32L${a} 2L${a + 11} -32Z`), "#fff6dc", 5); { const n = new Path2D(); n.ellipse(-44, -78, 22, 14, 0, 0, TAU); ink(x, n, "#2a2430", 5); line(x, P("M-54 -83Q-46 -87 -38 -84"), 4, "#7a7488"); }
      },
      up: [180, -82],
    },
    imperius: {
      ults: ["angelicarmaments", "wrathoftheangiris"],
      skin: "#c98a2e", body: LOAF, desk: ["#fdf0d8", "#9a3a1a"], pad: "#5a4030", lit: "#ffb03a", plate: true, ...ARMS,
      back(x, S) { // wings of fire, and a crown that floats
        for (const m of [-1, 1]) for (const [i, [a, l]] of [[.42, 150], [.86, 150], [1.3, 128]].entries()) turn(x, m < 0 ? -112 : 104, -80, m * (a + (m < 0 && S.highL ? .1 : 0) + .05 * Math.sin(S.t * 5 + i) + S.tail * .08), () => { const w = 5 * Math.sin(S.t * 11 + i * 2 + m); const p = P(`M-24 20C-34 -40 -24 -${l * .7} ${w} -${l}C${20 + w} -${l * .7} 34 -40 24 20Z`); for (const q of [25, 17]) line(x, p, q, "rgba(255,122,26,.28)"); ink(x, p, hot("#ff8a1e")); fill(x, P(`M-10 10C-16 -30 -10 -${l * .5} ${w} -${l * .76}C12 -${l * .5} 16 -30 10 10Z`), hot("#ffe07a")); });
        { const e = new Path2D(); e.ellipse(-30, -206 + 4 * Math.sin(S.t * 3), 76, 22, .06, 0, TAU); line(x, e, 19); line(x, e, 9, hot("#ffc83a")); }
      },
      on(x) { fill(x, P("M-260 16C-140 4 60 4 260 12V110H-260Z"), "#9a2a1c"); line(x, P("M-220 16C-140 4 60 4 220 12"), 14); line(x, P("M-220 16C-140 4 60 4 220 12"), 7, "#ffd76a"); line(x, P("M88 -140C116 -110 128 -70 128 -26M62 -156C92 -126 104 -84 104 -30"), 6, "#8a5a1c"); },
      paint(x, l, high) { guard(x, l, high, "#a83020", "#ffd76a"); },
      face(x, S) { // a helmet with nobody's face in it, only the light
        ink(x, P("M-132 -20C-148 -100 -118 -150 -84 -164L-74 -196L-54 -168L-40 -212L-24 -168L-6 -196L4 -164C40 -150 64 -100 52 -20L-40 22Z"), hot("#e8b44a")); ink(x, P("M-118 -84C-90 -108 -60 -108 -40 -96C-20 -108 12 -108 38 -84L30 -54C8 -62 -14 -56 -26 -46L-32 -2H-48L-54 -46C-66 -56 -88 -62 -110 -54Z"), "#2a1a14", 6); gaze(x, S, "#ffb83a", -76); line(x, P("M-104 -30L-66 -10M24 -30L-14 -10"), 5, "#a8741c"); ink(x, P("M-40 -150L-28 -132L-40 -112L-52 -132Z"), hot("#d9361c"), 5);
      },
      top(x, S) { pad2(x, S, () => { ink(x, P("M-54 30C-64 -18 -32 -54 10 -52L56 -76L50 -34L84 -16L60 2L64 30C28 44 -18 44 -54 30Z"), hot("#e8b44a")); line(x, P("M-40 18C-42 -14 -16 -34 10 -34C36 -32 48 -8 46 14"), 7, hot("#a83020")); const e = new Path2D(); e.arc(6, 6, 12, 0, TAU); ink(x, e, hot("#ff8a1e"), 5); }); },
      up: [184, -88],
    },
    jaina: {
      sleeve: "#f4f1f8",
      ults: ["summonwaterelemental", "ringoffrost"],
      skin: "#f8d6b8", body: LOAF, desk: ["#eef4ff", "#6a4aa8"], pad: "#443f60", lit: "#7ad4ff", plate: true, ...ARMS,
      back(x, S) { // her staff, and hair that will not stay in the hood
        turn(x, -198, -60, S.highL ? -.4 : S.tail * .04 - .1, () => { line(x, P("M0 100V-70"), 20); line(x, P("M0 100V-70"), 9, "#8a6a3a"); ink(x, P("M-30 -56C-44 -90 -26 -118 -14 -126C-20 -100 -10 -84 0 -78C10 -84 20 -100 14 -126C26 -118 44 -90 30 -56C16 -44 -16 -44 -30 -56Z"), hot("#e0ad45")); glow(x, "#5ab8ff", () => ink(x, P("M0 -134L17 -110L0 -86L-17 -110Z"), "#7ad4ff", 5)); });
        turn(x, 128, -34, S.tail * .4, () => ink(x, P("M-30 -40C20 -50 60 -10 56 30C52 54 66 66 84 68C50 84 6 76 -14 50Z"), hot("#f5cf62")));
      },
      on(x) { const h = "M-170 40C-166 -30 -156 -90 -124 -118C-96 -138 -64 -150 -36 -154C18 -150 66 -126 88 -84C100 -50 100 -4 104 40"; fill(x, P("M-170 40C-150 -60 -138 -110 -110 -112C-64 -96 -20 -102 -8 -136C12 -112 40 -100 56 -96C74 -60 72 -10 84 40L220 60V-220H-220V40Z"), "#f5cf62"); line(x, P("M-140 -40C-130 -90 -120 -110 -110 -112C-64 -96 -20 -102 -8 -136C12 -112 40 -100 56 -96C74 -60 72 -10 84 40"), 5); line(x, P("M-60 -104C-40 -112 -24 -124 -14 -142M64 -76C76 -50 78 -10 86 20"), 5, "#c9962e"); fill(x, P(h + "L220 60V-220H-220V40Z"), "#6a45a0"); line(x, P(h), 17); line(x, P(h), 9, "#e0ad45"); line(x, P("M60 -164C104 -142 130 -100 134 -40"), 5, "#4a2f78"); fill(x, P("M-260 18C-140 6 60 6 260 14V110H-260Z"), "#6a45a0"); line(x, P("M-220 18C-140 6 60 6 220 14"), 5); },
      paint(x, l, high) { sleeve(x, l, high, "#f4f1f8"); const w = high ? .56 : .66; band(x, l, w - .12, w, "#e0ad45"); band(x, l, w, 1.4, "#f8d6b8"); for (const q of [w - .12, w]) line(x, path([l.pos(q, -1.3), l.pos(q, 1.3)]), 4.5); },
      face(x, S) {
        for (const d of ["M-116 -104C-146 -70 -140 -30 -146 4C-150 26 -140 44 -122 50C-118 36 -100 30 -98 4C-96 -30 -112 -60 -104 -98Z", "M46 -96C70 -70 58 -30 68 4C74 30 92 36 92 52C64 60 36 46 32 14C28 -20 38 -60 34 -90Z"]) { x.save(); x.translate(0, -22); x.scale(1, .78); ink(x, P(d), hot("#f5cf62"), 5.5); x.restore(); } line(x, P("M-122 -70C-128 -46 -122 -26 -128 -4M50 -66C54 -44 46 -24 54 -4"), 5, "#c9962e");
        lid(x, -84, -66, S, "#4ab0ff", "#d9a884"); lid(x, 6, -68, S, "#4ab0ff", "#d9a884"); if (!S.blink && !S.shy && !S.joy && !S.dead && !S.dizzy) for (const [a, b] of [[-97, -109], [19, 31]]) line(x, P(`M${a} -73L${b} -80`), 5.5); brow(x, S, [-108, -92, -66, -92], [-14, -94, 28, -96], 7, "#b8862e"); line(x, P("M-42 -54Q-50 -46 -41 -44"), 4, "#d9a07c"); if (S.big > .1 || S.sad || S.shy) say(x, S, -40, -26, 18, ""); else line(x, P("M-58 -28Q-38 -14 -20 -34"), 6, "#c2485a");
      },
      top(x, S) { pad2(x, S, () => { ink(x, P("M-54 28C-64 -14 -36 -48 8 -48C52 -46 76 -16 74 22L46 36C16 44 -24 42 -54 28Z"), hot("#e0ad45")); fill(x, P("M-38 20C-42 -10 -20 -32 8 -32C36 -30 54 -12 56 14C26 28 -10 30 -38 20Z"), hot("#8a5cc8")); line(x, P("M-38 20C-42 -10 -20 -32 8 -32C36 -30 54 -12 56 14C26 28 -10 30 -38 20Z"), 4.5); line(x, P("M-14 8Q8 -16 32 4"), 6, hot("#f7e2a8")); }); },
      up: [182, -84],
    },
    kaelthas: {
      sleeve: "#b8282e",
      ults: ["phoenix", "pyroblast"],
      skin: "#f6cfae", body: LOAF, desk: ["#fdeedd", "#8a1c24"], pad: "#54343a", lit: "#5aff6a", plate: true, ...ARMS,
      back(x, S) { // green orbs, a collar like a throne, ears
        for (const [a, b, p] of [[-216, -140, 0], [206, -172, 2]]) { const y = b + 7 * Math.sin(S.t * 2.4 + p), e = new Path2D(); e.arc(a, y, 25, 0, TAU); glow(x, "#3aff4a", () => ink(x, e, "#4ae05a")); line(x, P(`M${a - 11} ${y - 8}Q${a - 5} ${y - 16} ${a + 5} ${y - 15}`), 5, "#d8ffd8"); }
        horns(x, S, [-96, -120], [92, -124], "M-30 60C-20 0 6 -40 14 -112C56 -80 92 -20 74 60Z", "#5a2f7a", () => { line(x, P("M20 -84C44 -40 54 0 46 52"), 7, hot("#e0ad45")); });
        for (const m of [-1, 1]) turn(x, m < 0 ? -130 : 116, -84, m * (.62 + S.ear * .3), () => { x.scale(m, 1); ink(x, P("M-22 24C-14 -8 14 -40 72 -66C62 -20 40 16 8 34Z"), hot("#f6cfae")); });
        turn(x, 122, -30, S.tail * .3, () => ink(x, P("M-50 -70C6 -70 50 -30 54 20C54 44 62 58 74 66C40 82 -4 74 -20 50Z"), hot("#f3d98a")));
      },
      on(x) { const e = "M-170 20C-160 -50 -146 -100 -108 -124C-86 -116 -58 -122 -40 -142C-20 -120 16 -112 50 -114C78 -80 76 -20 90 40"; fill(x, P(e + "L220 60V-220H-220V20Z"), "#f3d98a"); line(x, P(e), 5); line(x, P("M-40 -142C-42 -160 -36 -174 -24 -186M50 -114C86 -98 104 -58 104 -8M-108 -124C-96 -146 -80 -160 -60 -170M20 -118C30 -140 28 -160 18 -176"), 5, "#c9a24a"); fill(x, P("M-260 16C-140 4 60 4 260 12V110H-260Z"), "#b8282e"); line(x, P("M-220 16C-140 4 60 4 220 12"), 14); line(x, P("M-220 16C-140 4 60 4 220 12"), 7, "#e0ad45"); },
      paint(x, l, high) { sleeve(x, l, high, "#b8282e"); const w = high ? .58 : .68; band(x, l, w - .1, w, "#e0ad45"); band(x, l, w, 1.4, "#f6cfae"); for (const q of [w - .1, w]) line(x, path([l.pos(q, -1.3), l.pos(q, 1.3)]), 4.5); },
      face(x, S) {
        for (const d of ["M-112 -116C-146 -78 -138 -34 -148 6C-154 32 -146 50 -130 60C-120 42 -100 34 -98 6C-94 -30 -110 -66 -98 -108Z", "M46 -110C74 -78 58 -34 70 4C76 32 94 40 94 58C62 66 34 50 30 14C26 -22 38 -66 30 -104Z"]) { x.save(); x.translate(0, -26); x.scale(1, .78); ink(x, P(d), hot("#f3d98a"), 5.5); x.restore(); } line(x, P("M-120 -76C-130 -48 -120 -28 -130 -6M50 -74C56 -46 44 -26 54 -4"), 5, "#c9a24a");
        gaze(x, S, "#4aff5a", -74, undefined, .85); for (const [px, m] of [[-94, -1], [14, 1]]) line(x, P(`M${px - m * 22} -98L${px + m * 46} -122`), 9, "#e0bf68"); line(x, P("M-42 -62Q-50 -52 -41 -48"), 4.5, "#cf9a78"); if (S.big > .1 || S.sad || S.shy) say(x, S, -40, -30, 18, ""); else line(x, P("M-60 -32Q-36 -18 -18 -38M-24 -40L-12 -35"), 6); ink(x, P("M-40 -4L-24 14L-40 34L-56 14Z"), hot("#4ae05a"), 5);
      },
      top(x, S) { pad2(x, S, () => { ink(x, P("M-54 30C-62 -14 -36 -46 2 -48L30 -92L46 -44L96 -52L70 -10L74 28C32 44 -18 44 -54 30Z"), hot("#b8282e")); line(x, P("M-40 18C-42 -12 -20 -30 6 -32C36 -32 54 -14 58 12"), 8, hot("#e0ad45")); const e = new Path2D(); e.arc(8, 4, 12, 0, TAU); ink(x, e, hot("#4ae05a"), 5); }); },
      up: [182, -88],
    },
    kelthuzad: {
      ults: ["frostblast", "shadowfissure"],
      skin: "#3f6fc4", body: LOAF, desk: ["#e8f2fc", "#2a4a9a"], pad: "#34405c", lit: "#6adcff", mitt: "#e9e4d6", plate: true, ...ARMS,
      back(x, S) { // a high collar of bone and gold
        turn(x, 0, 0, 0, () => { ink(x, P("M-214 -60L-190 -150L-120 -176L-96 -60Z"), hot("#2f5ab0")); line(x, P("M-196 -70L-176 -136L-124 -156"), 9, hot("#e8d9a8")); ink(x, P("M90 -60L128 -184L206 -152L226 -58Z"), hot("#2f5ab0")); line(x, P("M136 -164L190 -140L206 -72"), 9, hot("#e8d9a8")); });
        turn(x, -166, -26, S.highL ? -.3 : 0, () => { ink(x, P("M60 72V-26C30 -52 -20 -54 -46 -36L-112 -48L-70 0L-60 72Z"), hot("#e8d9a8")); line(x, P("M-56 -22C-20 -34 20 -32 44 -8"), 8, hot("#2f5ab0")); });
      },
      on(x) { line(x, P("M80 -150C112 -120 126 -78 126 -28M54 -166C90 -134 102 -90 102 -34"), 6, "#2c4f98"); fill(x, P("M-260 18C-140 6 60 6 260 14V110H-260Z"), "#e8d9a8"); line(x, P("M-220 18C-140 6 60 6 220 14"), 6); },
      paint(x, l, high) { const [a, b] = high ? [.24, .54] : [.42, .7]; band(x, l, a, b, "#e8d9a8"); band(x, l, b, 1.4, "#e9e4d6"); for (const q of [a, b]) line(x, path([l.pos(q, -1.3), l.pos(q, 1.3)]), 5); const p = l.pos((a + b) / 2, 0); x.save(); x.translate(...p); ink(x, P("M0 -13L11 0L0 13L-11 0Z"), "#d93a4a", 4); x.restore(); for (const o of [-14, 0, 14]) line(x, path([l.pos(.84, o / 27), l.pos(1, o / 27)]), 4.5); },
      face(x, S) { // an old skull with cold in it
        const o = S.big > .1 ? 16 : S.joy ? 6 : 0; glow(x, "#4ab8ff", () => ink(x, P(`M-86 -20H6L-6 ${24 + o}H-74Z`), "#6adcff")); ink(x, P(`M-86 ${-4 + o}C-60 ${6 + o} -22 ${6 + o} 6 ${-4 + o}L-4 ${26 + o}C-26 ${38 + o} -56 ${38 + o} -76 ${26 + o}Z`), hot("#e9e4d6"), 6);
        ink(x, P("M-126 -64C-134 -126 -100 -156 -40 -158C22 -156 56 -126 46 -64C42 -42 24 -38 14 -28L8 -8L-6 -18L-18 -6L-30 -18L-41 -6L-52 -18L-64 -6L-76 -18L-90 -8L-96 -28C-108 -38 -122 -42 -126 -64Z"), hot("#e9e4d6")); for (const [px, m] of [[-84, 1], [4, -1]]) { const e = new Path2D(); e.ellipse(px, -76, 32, 28, m * .2, 0, TAU); fill(x, e, "#17213a"); } gaze(x, S, "#6adcff", -76); fill(x, P("M-40 -56L-28 -36H-52Z"), "#17213a");
      },
      top(x, S) { horns(x, S, [-92, -134], [22, -140], "M-28 28C-16 -8 8 -20 22 -22C52 -30 60 -60 38 -100C86 -76 100 -10 62 26C38 42 6 44 -28 28Z", "#2a3658", () => { line(x, P("M12 -4L24 26M46 -22L66 2"), 5, "#5a6c9c"); }); turn(x, -38, -146, 0, () => { ink(x, P("M-46 24L-54 -22L-24 -4L0 -48L24 -4L54 -22L46 24Z"), hot("#e8d9a8")); ink(x, P("M0 -20L13 0L0 20L-13 0Z"), hot("#e0304a"), 4.5); }); pad2(x, S, () => { ink(x, P("M-52 28C-60 -16 -30 -46 8 -46C30 -46 46 -38 56 -24L108 -34L74 10L62 28C26 42 -18 42 -52 28Z"), hot("#e8d9a8")); line(x, P("M-38 16C-40 -12 -18 -30 8 -30C32 -28 48 -12 52 8"), 9, hot("#2f5ab0")); ink(x, P("M8 -16L22 4L8 24L-6 4Z"), hot("#e0304a"), 4.5); }); },
      up: [182, -88],
    },
    kerrigan: {
      ults: ["maelstrom", "summonultralisk"],
      skin: "#c7a9a0", body: LOAF, desk: ["#efe4ec", "#5a1f3a"], pad: "#463444", lit: "#d65aff", mitt: "#8a4a5e", ...ARMS,
      back(x, S) { // wings of bone, and hair that is no hair
        for (const m of [-1, 1]) turn(x, m < 0 ? -104 : 100, -70, m * (.1 + (m < 0 && S.highL ? -.3 : 0) + S.tail * .1), () => { x.scale(m, 1); ink(x, P("M-20 60C-10 0 20 -40 70 -66L96 -170L112 -120L104 -54C140 -40 156 -6 158 40L128 -4L92 -18C60 0 40 30 34 66Z"), hot("#8a5a4a")); line(x, P("M20 20C40 -14 64 -34 88 -44L98 -120"), 5, "#5a3428"); });
        for (const [a, b, r] of [[96, -112, .9], [118, -72, 1.25], [128, -30, 1.6]]) turn(x, a, b, r + S.tail * .3, () => ink(x, P("M-20 24C-26 -20 -10 -60 6 -84C22 -56 26 -16 20 24Z"), hot("#5a2436")));
      },
      on(x) { const e = "M-170 -20C-156 -62 -140 -104 -114 -120L-94 -104L-76 -126L-56 -110L-38 -132L-18 -110L4 -124L20 -102L46 -112C70 -88 76 -40 88 30"; fill(x, P(e + "L220 40V-220H-220V-20Z"), "#5a2436"); line(x, P(e), 5); line(x, P("M-94 -104C-92 -130 -84 -150 -70 -166M-56 -110C-54 -140 -46 -160 -30 -180M-18 -110C-14 -140 0 -164 20 -182M20 -102C30 -130 48 -150 70 -164M50 -108C76 -120 100 -112 118 -84"), 6, "#34121e"); fill(x, P("M-260 18C-140 6 60 6 260 14V110H-260Z"), "#8a4a5e"); line(x, P("M-220 18C-140 6 60 6 220 14"), 5); },
      paint(x, l, high) { const a = high ? .3 : .46; if (high || Math.hypot(l.pos(0, 0)[0] - l.p[0], l.pos(0, 0)[1] - l.p[1]) > 170) band(x, l, a, 1.4, "#8a4a5e"); else glove(x, l, high, "#8a4a5e"); line(x, path([l.pos(a, -1.3), l.pos(a, 1.3)]), 5); for (const m of [-1, 1]) { const p = l.pos(a + .06, m), q = l.pos(a - .02, m * 1.8), r = l.pos(a + .22, m); ink(x, path([p, q, r], true), "#5a2436", 5); } for (const o of [-14, 0, 14]) line(x, path([l.pos(.86, o / 27), l.pos(1, o / 27)]), 4.5); },
      face(x, S) {
        gaze(x, S, "#c94aff", -74, undefined, .85); brow(x, S, [-114, -108, -64, -92], [-18, -92, 32, -110], 9, "#5a2436"); line(x, P("M-110 -50L-98 -34L-104 -20M30 -50L18 -34L24 -20"), 5, "#8a5a62"); line(x, P("M-42 -58Q-50 -50 -41 -47"), 4, "#9a7670"); if (S.big > .1 || S.sad || S.shy || S.joy) say(x, S, -41, -28, 18, ""); else line(x, P("M-60 -26Q-40 -20 -22 -34"), 6.5, "#5a1f3a");
      },
      up: [180, -84],
    },
    ltmorales: {
      ults: ["stimdrone", "medivacdropships"],
      skin: "#e8ecf0", body: LOAF, desk: ["#f4f7f8", "#5a6a74"], pad: "#48525a", lit: "#5aff7a", plate: true, mitt: "#9aa4ae", ...ARMS,
      back(x, S) { // the tanks on her back, and the shield
        for (const [a, r] of [[96, .3], [140, .7]]) turn(x, a, -128 + (a - 96), r + S.tail * .04, () => { ink(x, P("M-20 40V-40C-20 -58 20 -58 20 -40V40Z"), hot("#c9d0d8")); fill(x, P("M-10 20V-26H10V20Z"), "#4ae06a"); line(x, P("M-20 26H20"), 7); });
        turn(x, -196, -40, S.highL ? -.3 : 0, () => { ink(x, P("M-50 -74L40 -92L56 -70V70L-40 82L-62 60V-50Z"), hot("#dfe5ea")); line(x, P("M-34 -50L30 -64V48L-36 58Z"), 5, "#9aa4ae"); ink(x, P("M-14 -26H10V-6H30V18H10V38H-14V18H-34V-6H-14Z"), hot("#ff7a3a"), 5); });
      },
      on(x) { fill(x, P("M-260 6C-140 -4 60 -4 260 2V110H-260Z"), "#c9d0d8"); line(x, P("M-220 6C-140 -4 60 -4 220 2"), 6); line(x, P("M64 -170C100 -146 120 -104 122 -60M96 -30L130 -34"), 6, "#a9b3bc"); fill(x, P("M-70 -200H-10V-150H-70Z"), "#ff7a3a"); line(x, P("M-70 -200V-150H-10V-200"), 5); },
      paint(x, l, high) { guard(x, l, high, "#9aa4ae", "#5aff7a"); },
      face(x, S) { // a face behind green glass
        ink(x, P("M-136 -60C-140 -122 -104 -146 -40 -146C24 -146 62 -122 58 -60C54 -26 24 -10 -40 -10C-104 -10 -132 -26 -136 -60Z"), hot("#c9d0d8")); const v = P("M-120 -64C-122 -112 -92 -130 -40 -130C12 -130 46 -112 42 -64C38 -38 14 -26 -40 -26C-94 -26 -116 -38 -120 -64Z"); ink(x, v, hot("#e8b48c"), 6); x.save(); x.clip(v); fill(x, P("M-130 -120C-100 -100 -70 -112 -40 -106C-10 -112 20 -100 56 -118V-150H-130Z"), "#3a2a26"); x.restore();
        lid(x, -84, -78, S, "#5a3a26", "#c98f68"); lid(x, 2, -80, S, "#5a3a26", "#c98f68"); if (S.big > .1 || S.sad || S.shy || S.joy) say(x, S, -41, -48, 15, ""); else line(x, P("M-56 -46Q-41 -36 -26 -46"), 5.5); x.save(); x.clip(v); x.globalAlpha = .1; fill(x, P("M-130 -140H60V-20H-130Z"), "#2aff9a"); x.globalAlpha = .8; line(x, P("M-104 -96C-98 -110 -88 -116 -76 -120"), 7, "#e4ffe9"); x.restore();
      },
      top(x, S) { pad2(x, S, () => { ink(x, P("M-54 28C-64 -20 -32 -54 10 -52C54 -50 76 -16 70 26C30 42 -18 44 -54 28Z"), hot("#eef2f5")); line(x, P("M-38 18C-42 -12 -18 -34 10 -34"), 6, hot("#a9b3bc")); ink(x, P("M8 -16H24V-2H38V14H24V28H8V14H-6V-2H8Z"), hot("#ff7a3a"), 4.5); }); },
      up: [182, -84],
    },
    lunara: {
      ults: ["leapingstrike", "thornwoodvine"],
      skin: "#d9a0c4", body: LOAF, desk: ["#f4f6e4", "#5a7a2a"], pad: "#465038", lit: "#b4ff4a", ...ARMS,
      back(x, S) { // antlers, long ears, and a bush for hair
        for (const [a, b, r] of [[60, -168, -.1], [104, -132, .5], [128, -84, .9], [132, -34, 1.3]]) turn(x, a, b, r + S.tail * .2, () => { ink(x, P("M-34 30C-50 0 -30 -40 0 -52C34 -40 48 0 34 30Z"), hot("#7fae3a")); line(x, P("M0 20V-26M-16 14L-8 -6M16 14L8 -6"), 5, "#567a22"); });
        horns(x, S, [-84, -158], [16, -170], "M-10 26C-14 -6 -10 -34 6 -58L14 -38C26 -44 34 -54 38 -66C48 -36 32 -14 16 -8L14 26Z", "#b8925e");
        for (const m of [-1, 1]) turn(x, m < 0 ? -128 : 112, -98, m * (.7 + S.ear * .3), () => { x.scale(m, 1); ink(x, P("M-22 24C-20 -8 8 -44 66 -58C58 -14 38 18 8 34Z"), hot("#d9a0c4")); line(x, P("M0 8C14 -12 30 -28 46 -38"), 5, "#a86a92"); });
      },
      on(x) { const e = "M-170 -20C-156 -70 -140 -108 -112 -122L-96 -100L-78 -126L-60 -104L-40 -130L-18 -102L0 -126L20 -100L50 -114C76 -86 80 -36 92 34"; fill(x, P(e + "L220 40V-220H-220V-20Z"), "#8fc046"); line(x, P(e), 5); line(x, P("M-60 -150L-50 -134M-10 -166L-4 -148M34 -150L40 -134M72 -120L84 -108M96 -84L106 -72M100 -40L112 -30M-108 -146L-98 -136"), 7, "#567a22"); fill(x, P("M-260 18L-150 8L-120 26L-90 4L-60 26L-30 4L0 26L30 4L60 24L100 6L260 14V110H-260Z"), "#6b9a2e"); line(x, P("M-220 16L-150 8L-120 26L-90 4L-60 26L-30 4L0 26L30 4L60 24L100 6L220 12"), 5); },
      paint(x, l, high) { const [a, b] = high ? [.3, .56] : [.46, .68]; band(x, l, a, b, "#8a5f3a"); for (const q of [a, b]) line(x, path([l.pos(q, -1.3), l.pos(q, 1.3)]), 4.5); line(x, path([l.pos(a + .04, -.5), l.pos(b - .04, -.2)]), 4, "#5a3a20"); line(x, path([l.pos(a + .04, .4), l.pos(b - .04, .6)]), 4, "#5a3a20"); },
      face(x, S) {
        lid(x, -84, -72, S, "#ff9a2a", "#a86a92"); lid(x, 6, -74, S, "#ff9a2a", "#a86a92"); if (!S.blink && !S.shy && !S.joy && !S.dead && !S.dizzy) for (const [a, b] of [[-97, -111], [19, 33]]) line(x, P(`M${a} -78L${b} -88`), 6); brow(x, S, [-110, -100, -66, -94], [-16, -94, 32, -104], 7, "#567a22"); for (const [a, b] of [[-112, -44], [-100, -36], [24, -44], [36, -36]]) { const e = new Path2D(); e.arc(a, b, 4.5, 0, TAU); fill(x, e, "#f7dcea"); } line(x, P("M-42 -56Q-50 -48 -41 -46"), 4, "#a86a92"); if (S.big > .1 || S.sad || S.shy || S.joy) say(x, S, -40, -30, 18, ""); else line(x, P("M-60 -32Q-40 -12 -20 -36"), 6.5, "#5a2450");
      },
      up: [178, -82],
    },
    maiev: {
      ults: ["containmentdisc", "wardenscage"],
      skin: "#6b5a44", body: LOAF, desk: ["#f0ead8", "#3f5a34"], pad: "#4a4638", lit: "#6aff6a", plate: true, ...ARMS,
      back(x, S) { // her blades stand up behind her like a moon cut in two
        for (const m of [-1, 1]) turn(x, m < 0 ? -134 : 130, -90, m * (.1 + (m < 0 && S.highL ? -.3 : 0) + S.tail * .08), () => { x.scale(m, 1); ink(x, P("M-12 70C60 56 104 0 84 -70C76 -104 46 -126 6 -134C40 -110 58 -74 54 -36C50 6 26 34 -20 44Z"), hot("#d9dde4")); for (const [a, b, r] of [[80, -34, 1.5], [70, 8, 1.9], [86, -72, 1.2]]) turn(x, a, b, r, () => ink(x, P("M-12 8L0 -22L12 8Z"), hot("#c9962e"), 5)); });
      },
      on(x) { fill(x, P("M-260 10C-140 0 60 0 260 6V110H-260Z"), "#3f6a3a"); line(x, P("M-220 10C-140 0 60 0 220 6"), 14); line(x, P("M-220 10C-140 0 60 0 220 6"), 7, "#d9a93a"); line(x, P("M84 -140C112 -108 124 -66 124 -20"), 6, "#4a3d2c"); },
      paint(x, l, high) { guard(x, l, high, "#4a3d2c", "#8aff8a"); },
      face(x, S) { // the helmet: as wide as a gate
                turn(x, -40, -170, S.ear * .15, () => { ink(x, P("M-16 14L-26 -30L-10 -22L-8 -54L4 -34L18 -56L18 -24L34 -30L18 14Z"), hot("#8a5ad0")); ink(x, P("M-18 22L-14 2H16L20 22Z"), hot("#d9a93a"), 5); });
        ink(x, P("M-190 -118C-140 -112 -100 -138 -74 -154L-40 -162L-6 -154C20 -138 60 -112 110 -118C92 -88 60 -82 30 -84L18 -52L24 -30L-18 14L-26 -28L-32 -76L-40 -92L-48 -76L-54 -28L-62 14L-104 -30L-98 -52L-110 -84C-140 -82 -172 -88 -190 -118Z"), hot("#d9a93a")); line(x, P("M-150 -108C-120 -108 -90 -120 -66 -132M70 -108C40 -108 10 -120 -14 -132M-40 -146V-108"), 6, "#96701c"); ink(x, P("M-40 -140L-30 -124L-40 -108L-50 -124Z"), hot("#4ae05a"), 4.5);
        for (const m of [-1, 1]) fill(x, P(`M${-40 + m * 8} -72L${-40 + m * 24} -88L${-40 + m * 70} -92L${-40 + m * 60} -58L${-40 + m * 20} -52Z`), "#1c1a18"); gaze(x, S, "#6aff5a", -73, [[-80, 1], [0, -1]], .8);
      },
      top(x, S) { pad2(x, S, () => { ink(x, P("M-56 30C-64 -18 -32 -52 10 -52C50 -52 76 -30 92 14L62 30C26 44 -20 44 -56 30Z"), hot("#7a6850")); line(x, P("M-42 20C-44 -12 -18 -36 10 -36C40 -36 58 -20 70 6"), 9, hot("#d9a93a")); }); },
      up: [184, -84],
    },
    malganis: {
      ults: ["carrionswarm", "darkconversion"],
      skin: "#c9bede", body: LOAF, desk: ["#eee8f4", "#2f5a44"], pad: "#443f50", lit: "#5aff9a", plate: true, ...ARMS,
      back(x, S) { // bat wings
        for (const m of [-1, 1]) turn(x, m < 0 ? -128 : 116, -60, m * ((m < 0 && S.highL ? -.25 : 0) + S.tail * .12) + (m > 0 ? -.12 : 0), () => { x.scale(m < 0 ? -1 : .84, m < 0 ? 1 : .96); ink(x, P("M-24 66C-16 0 6 -66 44 -124L66 -88C100 -92 130 -76 152 -50L126 -34L146 4L112 6L118 44L78 36L62 66Z"), hot("#6a5a9a")); line(x, P("M44 -124C30 -70 18 -10 10 40M66 -88C80 -50 86 -10 76 34M66 -88C90 -70 112 -40 114 2"), 7, "#43386a"); });
      },
      on(x) { line(x, P("M76 -146C106 -118 120 -78 122 -34M50 -164C84 -140 98 -100 100 -50"), 5, "#8f82ae"); fill(x, P("M-260 8C-140 -4 60 -4 260 4V110H-260Z"), "#2f5a44"); line(x, P("M-220 8C-140 -4 60 -4 220 4"), 15); line(x, P("M-220 8C-140 -4 60 -4 220 4"), 8, "#e0a84a"); },
      paint(x, l, high) { guard(x, l, high, "#2f5a44", "#7affb0"); for (const o of [-14, 0, 14]) line(x, path([l.pos(.88, o / 27), l.pos(1, o / 27)]), 4.5); },
      face(x, S) {
        gaze(x, S, "#4aff8a", -78); brow(x, S, [-116, -114, -62, -96], [-20, -96, 34, -116], 11, "#7a6c9c"); line(x, P("M-41 -92V-62M-52 -58Q-41 -48 -30 -58M-112 -48C-104 -36 -96 -30 -88 -28M30 -48C22 -36 14 -30 6 -28"), 5, "#7a6c9c"); const o = S.big > .1 ? 16 : S.joy ? 5 : 0;
        ink(x, P(`M-84 -40C-60 -32 -22 -32 2 -40C2 ${-14 + o} -14 ${2 + o} -41 ${2 + o}C-68 ${2 + o} -84 ${-14 + o} -84 -40Z`), "#3a1f44", 5.5); for (const [a, l] of [[-72, 22], [-54, 12], [-41, 12], [-28, 12], [-10, 22]]) ink(x, P(`M${a - 7} -36L${a} ${-36 + l}L${a + 7} -36Z`), "#fff", 3.5);
      },
      top(x, S) { for (const [m, a, b] of [[-1, -92, -138], [1, 18, -146]]) turn(x, a, b, m * (.1 + S.ear * .05), () => { x.scale(m, 1); ink(x, P("M-24 22C-20 -14 -16 -40 6 -62C22 -78 26 -88 20 -104C54 -84 58 -44 38 -16C28 -2 24 10 24 24Z"), hot("#4a4a78")); line(x, P("M-14 0L20 6M-6 -28L34 -16M12 -56L46 -46"), 5, "#7f7fae"); }); pad2(x, S, () => { ink(x, P("M-54 30C-64 -16 -34 -52 8 -52L48 -78L52 -34L92 -20L66 4L68 30C28 44 -18 44 -54 30Z"), hot("#2f5a44")); line(x, P("M-40 20C-44 -12 -18 -34 8 -34C36 -34 52 -12 54 14"), 8, hot("#e0a84a")); ink(x, P("M8 -16L20 2L8 20L-4 2Z"), hot("#a04aff"), 4.5); }); },
      up: [184, -88],
    },
    malthael: {
      ults: ["lastrites", "tormentedsouls"],
      skin: "#5f6878", body: P("M-152 60C-160 -14 -154 -76 -124 -118C-100 -150 -84 -170 -64 -200C-54 -216 -46 -230 -36 -244C-24 -226 -8 -206 14 -186C74 -160 122 -134 142 -82C156 -40 160 10 160 60Z"), blob: P("M-150 0C-162 -50 -150 -88 -124 -118C-100 -150 -84 -170 -64 -200C-54 -216 -46 -230 -36 -244C-24 -226 -8 -206 14 -186C74 -160 122 -134 142 -82C152 -50 162 -20 152 8C138 36 60 40 0 40C-70 40 -138 34 -150 0Z"), desk: ["#e8edf2", "#34404e"], pad: "#3c4450", lit: "#9ae8ff", plate: true, ...ARMS,
      back(x, S) { // two sickles, and wings that are only mist
        if (!S.cut) for (const m of [-1, 1]) { x.save(); x.globalAlpha = .75; turn(x, m < 0 ? -140 : 140, -30, m * (S.tail * .1), () => { x.scale(m, 1); fill(x, P(`M-20 60C10 20 40 ${10 + 6 * Math.sin(S.t * 3)} 60 -40C84 0 92 40 80 74Z`), "#7fc4c8"); }); x.restore(); }
        for (const m of [-1, 1]) turn(x, m < 0 ? -146 : 142, -70, m * ((m < 0 && S.highL ? -.25 : 0) + S.tail * .08), () => { x.scale(m, 1); line(x, P("M10 60L36 -52"), 20); line(x, P("M10 60L36 -52"), 9, "#3f4654"); ink(x, P("M52 -30C104 -40 122 -96 84 -128C54 -150 6 -146 -24 -116C10 -126 48 -120 60 -96C68 -78 56 -58 28 -56Z"), hot("#c4ccd6")); });
      },
      on(x) { line(x, P("M70 -150C104 -124 122 -84 124 -36M44 -164C82 -136 100 -92 100 -40"), 6, "#424a58"); fill(x, P("M-260 18C-140 6 60 6 260 14V110H-260Z"), "#3f4654"); line(x, P("M-220 18C-140 6 60 6 220 14"), 12); line(x, P("M-220 18C-140 6 60 6 220 14"), 5, "#c4ccd6"); },
      paint(x, l, high) { guard(x, l, high, "#3f4654", "#b4f0ff"); },
      face(x, S) { // a hood, and nothing in it but the end
        const v = P("M-40 -206C-70 -160 -112 -128 -114 -62C-114 -20 -76 8 -40 24C-4 8 34 -20 32 -62C30 -128 -12 -160 -40 -206Z"); ink(x, v, "#0e1118", 16); line(x, v, 9, hot("#c4ccd6")); gaze(x, S, "#a4ecff", -72, [[-78, 1], [-4, -1]], .85); line(x, P("M-62 -22L-54 -6M-41 -20V0M-20 -22L-28 -6"), 5, "#3f4c60");
      },
      top(x, S) { pad2(x, S, () => { ink(x, P("M-54 30C-62 -14 -36 -46 0 -50L8 -88L28 -52L64 -78L58 -30L70 28C30 44 -18 44 -54 30Z"), hot("#8a94a4")); line(x, P("M-40 18C-42 -12 -18 -32 10 -32C36 -32 52 -10 54 14M-20 22C-20 2 -6 -12 10 -12C24 -12 34 0 34 20"), 6, hot("#4a5262")); }); },
      up: [184, -88],
    },
    mei: {
      sleeve: "#5aa8e8",
      ults: ["icewall", "avalanche"],
      mitt: "#f4f8fc",
      skin: "#f8d2b2", body: LOAF, desk: ["#eef7ff", "#3a78b8"], pad: "#46546a", lit: "#8ae4ff", ...ARMS,
      back(x, S) { // Snowball, and the bun with its pin
        { const y = -196 + 9 * Math.sin(S.t * 2.6); turn(x, 186, y + 40, .08 * Math.sin(S.t * 2), () => { const e = new Path2D(); e.ellipse(0, 0, 46, 38, 0, 0, TAU); ink(x, e, hot("#f4f8fc")); ink(x, P("M-32 -6C-30 -26 30 -26 32 -6C32 10 -32 10 -32 -6Z"), "#1c2c44", 5); if (S.blink) line(x, P("M-18 -7H-4M8 -7H22"), 5, "#8ae4ff"); else for (const a of [-12, 14]) line(x, P(`M${a - 7} -3Q${a} -15 ${a + 7} -3`), 5.5, "#8ae4ff"); for (const m of [-1, 1]) ink(x, P(`M${m * 44} -10L${m * 64} -22L${m * 60} 8Z`), hot("#5aa8e8"), 5); }); }
        turn(x, 20, -196, S.ear * .1, () => { line(x, P("M-50 -28L52 22"), 12); line(x, P("M-50 -28L52 22"), 5, "#8fb4e0"); const b = new Path2D(); b.arc(-54, -30, 11, 0, TAU); ink(x, b, hot("#e0402e"), 5); const e = new Path2D(); e.ellipse(0, 0, 38, 32, 0, 0, TAU); ink(x, e, hot("#6b4226")); line(x, P("M-16 4Q0 -18 18 -4"), 5, "#452814"); });
      },
      on(x) { const e = "M-170 0C-158 -56 -140 -104 -112 -120C-94 -100 -60 -100 -30 -128C-10 -106 24 -96 56 -102C76 -74 80 -30 90 30"; fill(x, P(e + "L220 40V-220H-220V0Z"), "#6b4226"); line(x, P(e), 5); line(x, P("M-30 -128C-30 -150 -18 -168 2 -182M56 -102C46 -128 26 -148 0 -158M-112 -120C-100 -142 -82 -158 -58 -168"), 5, "#452814"); },
      paint(x, l, high) { sleeve(x, l, high, "#5aa8e8"); const w = high ? .6 : .68; band(x, l, w - .12, w, "#f4f8fc"); band(x, l, w, 1.4, "#3a5a8a"); for (const q of [w - .12, w]) line(x, path([l.pos(q, -1.3), l.pos(q, 1.3)]), 4.5); },
      face(x, S) {
        lid(x, -84, -72, S, "#6b4226", "#d9a684"); lid(x, 4, -74, S, "#6b4226", "#d9a684"); for (const [px, w] of [[-84, 33], [4, 33]]) { const g = new Path2D(); g.roundRect(px - w, -102, w * 2, 58, 22); line(x, g, 7.5); } line(x, P("M-51 -78Q-40 -86 -29 -78M-117 -78L-132 -86M37 -80L66 -92"), 7.5); line(x, P("M-42 -58Q-48 -50 -40 -48"), 4, "#d09870"); for (const px of [-112, 34]) { const e = new Path2D(); e.ellipse(px, -34, 13, 8, 0, 0, TAU); fill(x, e, hot("#f8a090")); } say(x, S, -40, -32, 15, "M-58 -34Q-40 -18 -22 -34");
        x.translate(0, 15); ink(x, P("M-150 6C-160 -16 -132 -30 -118 -18C-108 -32 -84 -28 -80 -12C-66 -24 -44 -20 -40 -6C-30 -20 -6 -20 2 -6C14 -22 38 -20 42 -6C56 -24 88 -20 86 4C96 24 70 40 54 28C40 40 16 38 8 26C-8 40 -32 38 -42 26C-56 40 -80 38 -90 24C-108 38 -142 30 -150 6Z"), hot("#ffffff"));
      },
      up: [180, -84],
    },
    mephisto: {
      ults: ["consumesouls", "duranceofhate"],
      skin: "#b34a34", body: LOAF, desk: ["#f2e8dc", "#4a3a6a"], pad: "#443a40", lit: "#fff07a", ...ARMS,
      back(x, S) { // the moon between his horns
        turn(x, -34, -196, S.tail * .03, () => glow(x, "#ffe98a", () => { ink(x, P("M-56 -20C-50 22 50 22 56 -20C34 6 -34 6 -56 -20Z"), "#fff3c4", 6); }));
        for (const m of [-1, 1]) turn(x, m < 0 ? -164 : 158, -56, m * ((m < 0 && S.highL ? -.3 : 0) + S.tail * .1), () => { x.scale(m, 1); ink(x, P("M-40 60C-40 0 -10 -34 40 -40L92 -76L80 -28L112 -14L72 8L80 60Z"), hot("#d9d0bc")); line(x, P("M-10 20C0 -8 24 -20 54 -22"), 6, "#9a8f78"); });
      },
      on(x) { fill(x, P("M66 -190C100 -160 128 -110 128 -50L108 -70L104 -30L84 -56L78 -10L60 -40Z"), "#4a2430"); line(x, P("M128 -50L108 -70L104 -30L84 -56L78 -10L60 -40"), 5); fill(x, P("M-260 16C-140 4 60 4 260 12V110H-260Z"), "#5a4a3a"); line(x, P("M-220 16C-140 4 60 4 220 12"), 5); for (const X of [-120, -80, 0, 40, 80]) line(x, P(`M${X} 18Q${X + 10} 34 ${X} 50`), 8, "#fff07a"); },
      paint(x, l, high) { const [a, b] = high ? [.3, .56] : [.46, .68]; band(x, l, a, b, "#d9d0bc"); for (const q of [a, b]) line(x, path([l.pos(q, -1.3), l.pos(q, 1.3)]), 4.5); for (const o of [-14, 0, 14]) line(x, path([l.pos(.84, o / 27), l.pos(1, o / 27)]), 4.5); },
      face(x, S) { // the skull of a bird of ill omen
        const o = S.big > .1 ? 18 : S.joy ? 7 : 0; ink(x, P(`M-80 -30H0L-30 ${36 + o}L-42 ${46 + o}L-54 ${36 + o}Z`), hot("#c4b8a0"), 6); ink(x, P("M-128 -80C-134 -132 -96 -156 -40 -156C16 -156 54 -132 48 -80C46 -54 28 -44 10 -38L-14 -8L-40 40L-66 -8L-90 -38C-108 -44 -126 -54 -128 -80Z"), hot("#ece4d0")); for (const [px, m] of [[-86, 1], [6, -1]]) { const e = new Path2D(); e.ellipse(px, -84, 31, 25, m * .3, 0, TAU); fill(x, e, "#2a1a24"); } gaze(x, S, "#ffe95a", -84); line(x, P("M-40 -132V-60M-54 -40L-48 -24M-26 -40L-32 -24M-64 -130L-54 -112M-16 -130L-26 -112"), 5, "#a89c84");
      },
      top(x, S) { horns(x, S, [-104, -130], [36, -138], "M-26 26C-14 -8 16 -14 26 -40C36 -66 22 -96 -8 -112C46 -112 82 -76 74 -34C68 0 40 20 12 34Z", "#5a4038", () => { line(x, P("M2 -10L30 8M24 -36L64 -34M22 -70L52 -84"), 5, "#8f7060"); }); },
      up: [180, -88],
    },
    muradin: {
      ults: ["avatar", "haymaker"],
      skin: "#f0bd94", body: LOAF, desk: ["#f4ecdc", "#2f4a8a"], pad: "#4c4640", lit: "#ffc83a", plate: true, ...ARMS,
      back(x, S) { // the axe on his back, a great blue shoulder
        turn(x, 156, -118, .4 + S.tail * .04, () => { if (S.cut) return; line(x, P("M0 90V-40"), 22); line(x, P("M0 90V-40"), 10, "#7a5230"); ink(x, P("M10 -62C46 -76 62 -50 60 -20C58 6 40 22 10 10Z"), hot("#cfd6e0")); ink(x, P("M-10 -52C-40 -60 -48 -40 -46 -22C-44 -4 -30 6 -10 0Z"), hot("#cfd6e0")); });
        turn(x, -166, -34, S.highL ? -.3 : 0, () => { ink(x, P("M62 72V-24C40 -58 -14 -62 -46 -38C-74 -16 -76 30 -64 72Z"), hot("#3a64b8")); line(x, P("M-56 -10C-30 -34 14 -34 44 -8"), 9, hot("#e0ad45")); ink(x, P("M-14 -10L2 12L-14 34L-30 12Z"), hot("#e0ad45"), 5); });
      },
      on(x) { fill(x, P("M-260 14C-140 2 60 2 260 10V110H-260Z"), "#3a64b8"); line(x, P("M-220 14C-140 2 60 2 220 10"), 6); },
      paint(x, l, high) { guard(x, l, high, "#7a828e", "#ffd76a"); },
      face(x, S) { // beard first, dwarf second
        ink(x, P("M-134 -70C-118 -50 -96 -46 -76 -52L-42 -40L-6 -52C16 -46 38 -52 56 -72C72 -30 58 18 30 44C22 36 12 40 6 58C-6 50 -14 54 -22 78C-34 62 -46 62 -58 80C-66 56 -78 50 -88 60C-96 42 -104 38 -114 42C-142 14 -150 -34 -134 -70Z"), hot("#d9742a")); line(x, P("M-104 -26C-106 0 -100 18 -92 30M-74 -14C-76 14 -70 34 -62 48M-10 -14C-8 14 -14 34 -22 48M22 -28C24 0 18 18 10 32"), 6, "#a8501a");
        lid(x, -82, -80, S, "#5a8ad0", "#c98f68"); lid(x, 2, -82, S, "#5a8ad0", "#c98f68"); if (S.big > .1 || S.joy || S.shy || S.sad) say(x, S, -41, -20, 17, ""); ink(x, P("M-104 -34C-84 -46 -60 -44 -42 -30C-24 -44 0 -46 22 -36C6 -12 -24 -10 -42 -20C-60 -10 -90 -12 -104 -34Z"), hot("#ef8f3a"), 5.5); { const n = new Path2D(); n.ellipse(-42, -52, 20, 15, 0, 0, TAU); ink(x, n, hot("#f0a07c"), 5); }
        ink(x, P("M-146 -84C-150 -150 -110 -184 -40 -188C40 -188 90 -160 104 -92L66 -100L56 -84L18 -98H-20L-28 -72L-42 -54L-56 -72L-64 -98H-98L-124 -84Z"), hot("#3a64b8")); line(x, P("M-134 -96C-110 -112 -86 -112 -64 -110M-20 -110C20 -114 56 -114 94 -102"), 8, "#e0ad45"); ink(x, P("M-64 -122L-76 -204L-42 -194L-8 -204L-20 -122L-42 -104Z"), hot("#aab2be")); { const e = new Path2D(); e.arc(-42, -140, 8, 0, TAU); ink(x, e, hot("#e0ad45"), 4.5); }
      },
      top(x, S) { for (const [m, a, b] of [[-1, -114, -132], [1, 52, -140]]) turn(x, a, b, m * S.ear * .05, () => { x.scale(m, 1); ink(x, P("M-24 24C-20 -14 4 -28 34 -30C54 -34 58 -64 44 -98C92 -66 96 -4 58 22C34 38 4 38 -24 24Z"), hot("#e4d3a8")); line(x, P("M-6 -14L2 26M24 -28L38 24"), 6, "#b09a6a"); }); pad2(x, S, () => { ink(x, P("M-54 28C-62 -18 -30 -52 10 -50C52 -48 74 -14 66 26C28 42 -18 44 -54 28Z"), hot("#3a64b8")); line(x, P("M-40 18C-42 -14 -18 -34 10 -34C36 -32 52 -10 50 14"), 9, hot("#e0ad45")); ink(x, P("M8 -20L22 0L8 20L-6 0Z"), hot("#e0ad45"), 4.5); }); },
      up: [182, -84],
    },
    murky: {
      ults: ["marchofthemurlocs", "octograb"],
      skin: "#4fbf6a", body: LOAF, desk: ["#eefaf2", "#2a7a9a"], pad: "#3f5658", lit: "#ffb03a", mitt: "#4aa8d8", ...ARMS,
      back(x, S) { // fins for ears, and a crest
        for (const m of [-1, 1]) turn(x, m < 0 ? -134 : 124, -76, m * (.1 + S.ear * .3 + S.tail * .1), () => { x.scale(m, 1); ink(x, P("M-20 40C-20 0 -10 -20 6 -36L70 -84L62 -40L100 -34L74 -4L96 24L58 24L50 52Z"), hot("#4aa8d8")); line(x, P("M4 -8L54 -58M10 10L78 -26M10 26L74 14"), 6, hot("#ffb03a")); });
        for (const [a, b, r, z] of [[-46, -176, -.3, .9], [2, -188, .05, 1.1], [50, -176, .4, .95], [92, -140, .8, .8]]) turn(x, a, b, r + S.tail * .2, () => { x.scale(z, z); ink(x, P("M-16 24C-22 -8 -14 -40 6 -60C22 -44 22 -6 16 24Z"), hot("#ffb03a")); });
      },
      on(x) { fill(x, P("M-150 30C-140 -20 -80 -36 -30 -34C30 -32 70 -10 80 40V110H-150Z"), "#d9ecae"); line(x, P("M-150 30C-140 -20 -80 -36 -30 -34C30 -32 70 -10 80 40"), 5); for (const [a, b, r] of [[80, -120, 11], [106, -90, 8], [92, -66, 6], [120, -50, 9], [-6, -160, 8], [24, -150, 5]]) { const e = new Path2D(); e.arc(a, b, r, 0, TAU); fill(x, e, "#349a52"); } },
      paint(x, l, high) { const a = high ? .5 : .6; band(x, l, a, 1.4, "#4aa8d8"); line(x, path([l.pos(a, -1.3), l.pos(a, 1.3)]), 4.5); for (const o of [-14, 0, 14]) line(x, path([l.pos(.84, o / 27), l.pos(1, o / 27)]), 4.5); },
      face(x, S) { // all eyes
        for (const [px, m] of [[-94, -1], [14, 1]]) { const py = -112, e = new Path2D(); e.arc(px, py, 39, 0, TAU); if (S.dizzy || S.dead) { ink(x, e, hot("#4fbf6a")); x.save(); x.translate(px, py); x.scale(1.6, 1.6); lid(x, 0, 0, S); x.restore(); } else if (S.joy || S.blink) { ink(x, e, hot("#4fbf6a")); line(x, P(S.joy ? `M${px - 24} ${py + 10}Q${px} ${py - 24} ${px + 24} ${py + 10}` : `M${px - 26} ${py + 4}Q${px} ${py + 14} ${px + 26} ${py + 4}`), 8); } else { ink(x, e, S.shy ? "#fff" : "#ffe04a"); const g = S.glance || 0, i = new Path2D(); i.ellipse(px - 7 - 7 * g, py + 2, S.shy ? 6 : 9, S.shy ? 7 : 20, 0, 0, TAU); fill(x, i, INK); const w = new Path2D(); w.arc(px - 14 - 7 * g, py - 14, 7, 0, TAU); fill(x, w, "#fff"); if (S.bored > .02) { x.save(); x.beginPath(); x.rect(px - 46, py - 46, 92, 10 + S.bored * 34); x.clip(); ink(x, e, hot("#349a52")); x.restore(); line(x, P(`M${px - 37} ${py - 36 + S.bored * 34}H${px + 37}`), 6); } } }
        const o = S.big > .1 ? 30 : 0; if (S.big > .1) ink(x, P(`M-112 -50C-70 -36 -10 -36 32 -50C32 -10 0 ${2 + o * .5} -40 ${2 + o * .5}C-80 ${2 + o * .5} -112 -10 -112 -50Z`), "#7a2438", 6); else line(x, P(S.sad || S.shy ? "M-108 -34Q-76 -56 -42 -42T26 -36" : S.joy ? "M-116 -56Q-40 0 36 -56" : "M-116 -44Q-40 -28 36 -46"), 7); if (!S.sad && !S.shy) for (const a of [-52, -26]) ink(x, P(`M${a - 12} ${S.joy ? -30 : -38}H${a + 12}V-14C${a + 12} -8 ${a - 12} -8 ${a - 12} -14Z`), "#fff", 5);
      },
      up: [178, -84],
    },
    nazeebo: {
      ults: ["gargantuan", "ravenousspirit"],
      skin: "#6b4a3c", body: LOAF, desk: ["#f2ead8", "#5a2f8a"], pad: "#483c40", lit: "#c77aff", ...ARMS,
      back(x, S) { // a fan of purple feathers
        for (const i of [0, 8, 1, 7, 2, 6, 3, 5, 4]) { const a = -1.32 + i * .33; turn(x, -30 + i * 5, -106, a + S.ear * .05 * (i - 4) + S.tail * .05, () => { ink(x, P("M-20 0C-36 -50 -26 -104 0 -140C26 -104 36 -50 20 0Z"), hot(i % 2 ? "#6a2fb0" : "#9a4ae0")); line(x, P("M0 -14V-104M0 -50L-12 -66M0 -50L12 -66M0 -76L-10 -90M0 -76L10 -90"), 5, "#4a1f7a"); }); }
        for (const m of [-1, 1]) turn(x, m < 0 ? -162 : 160, -42, m * ((m < 0 && S.highL ? -.3 : 0) + S.tail * .06), () => { x.scale(m, 1); const e = new Path2D(); e.ellipse(6, 0, 42, 38, 0, 0, TAU); ink(x, e, hot("#ece4d0")); for (const a of [-10, 20]) { const g = new Path2D(); g.ellipse(a, -4, 10, 11, 0, 0, TAU); fill(x, g, "#e0602a"); } line(x, P("M-8 20V32M6 22V34M20 20V32"), 5); });
      },
      on(x) { line(x, P("M88 -130C110 -110 120 -84 122 -56M70 -40L96 -34M74 -16L100 -8"), 9, "#c9a0e8"); fill(x, P("M-260 18C-140 6 60 6 260 14V110H-260Z"), "#7a3ac0"); line(x, P("M-220 18C-140 6 60 6 220 14"), 14); line(x, P("M-220 18C-140 6 60 6 220 14"), 7, "#e0ad45"); },
      paint(x, l, high) { const [a, b] = high ? [.3, .56] : [.46, .68]; band(x, l, a, b, "#ece4d0"); for (const q of [a, (a + b) / 2, b]) line(x, path([l.pos(q, -1.3), l.pos(q, 1.3)]), 4.5); },
      face(x, S) { // the mask is the face
        const o = S.big > .1 ? 14 : S.joy ? 5 : 0; ink(x, P(`M-66 -22H-16L-30 ${40 + o}L-41 ${64 + o}L-52 ${40 + o}Z`), hot("#7a3ac0")); line(x, P(`M-41 -10V${40 + o}`), 6, "#e0ad45"); ink(x, P("M-120 -70C-128 -130 -92 -156 -40 -156C12 -156 46 -130 40 -70C38 -34 14 -14 -8 -8L-20 -22L-30 -6L-41 -22L-52 -6L-62 -22L-74 -8C-96 -14 -118 -34 -120 -70Z"), hot("#ece4d0")); for (const [px, m] of [[-82, 1], [2, -1]]) { const e = new Path2D(); e.ellipse(px, -78, 28, 23, m * .25, 0, TAU); fill(x, e, "#2a1a2c"); } gaze(x, S, "#d65aff", -78, [[-82, 1], [2, -1]], .85); fill(x, P("M-40 -58L-30 -42H-50Z"), "#2a1a2c"); line(x, P("M-104 -122C-90 -134 -76 -138 -62 -138M24 -122C10 -134 -4 -138 -18 -138"), 7, "#e0ad45");
      },
      top(x, S) { turn(x, -40, -160, 0, () => { ink(x, P("M-76 24C-72 -4 -40 -20 0 -20C40 -20 72 -4 78 20C40 6 -36 6 -76 24Z"), hot("#e0ad45")); ink(x, P("M-34 8C-40 -26 -20 -46 0 -46C20 -46 40 -26 34 8L14 16H-14Z"), hot("#ece4d0")); for (const m of [-1, 1]) { const e = new Path2D(); e.ellipse(m * 14, -14, 8, 7, 0, 0, TAU); fill(x, e, "#e0302f"); } line(x, P("M-8 4V12M0 5V13M8 4V12"), 4); }); },
      up: [180, -84],
    },
    nova: {
      ults: ["tripletap", "precisionstrike"],
      skin: "#f8d4b8", body: LOAF, desk: ["#eef2f6", "#2c3a4c"], pad: "#3c444e", lit: "#4ac8ff", plate: true, mitt: "#3a4250", ...ARMS,
      back(x, S) { // the long tail, and the longer rifle
        turn(x, 48, -184, .22 + S.tail * .4, () => { ink(x, P("M-30 18C-36 -44 14 -78 66 -58C122 -34 142 32 122 104C112 142 122 156 136 168C90 172 66 136 72 88C76 34 44 2 0 14Z"), hot("#f3d468")); line(x, P("M4 -18C50 -34 92 4 96 72M20 -40C60 -48 104 -16 112 40"), 5, "#c9a02e"); ink(x, P("M-34 16L-24 -16L12 -8L6 26Z"), hot("#3a4250"), 5); fill(x, P("M-22 2L-2 6L-4 12L-24 9Z"), "#4ac8ff"); });
        turn(x, -196, -56, S.highL ? -.35 : -.08, () => { if (S.cut) return; line(x, P("M8 110V-150"), 25); line(x, P("M8 110V-150"), 13, "#4a5464"); ink(x, P("M-10 20H26V84H-10Z"), hot("#2c3440")); ink(x, P("M26 -70H48V-6H26Z"), hot("#2c3440"), 5); line(x, P("M8 -140V-118"), 8, "#4ac8ff"); });
      },
      on(x) { const e = "M-170 0C-158 -56 -142 -104 -110 -120C-86 -112 -60 -118 -44 -136C-20 -116 20 -108 50 -112C76 -84 78 -30 90 34"; fill(x, P(e + "L220 40V-220H-220V0Z"), "#f3d468"); line(x, P(e), 5); line(x, P("M-44 -136C-46 -156 -36 -172 -20 -182M50 -112C44 -136 30 -156 8 -170M-110 -120C-98 -142 -80 -158 -58 -168M96 -70C104 -50 106 -30 106 -6"), 5, "#c9a02e"); fill(x, P("M-260 8C-140 -4 60 -4 260 4V110H-260Z"), "#3a4250"); line(x, P("M-220 8C-140 -4 60 -4 220 4"), 13); line(x, P("M-220 8C-140 -4 60 -4 220 4"), 6, "#4ac8ff"); },
      paint(x, l, high) { sleeve(x, l, high, "#eef2f6"); const w = high ? .5 : .6; band(x, l, w, 1.4, "#3a4250"); line(x, path([l.pos(w, -1.3), l.pos(w, 1.3)]), 14); line(x, path([l.pos(w, -1.3), l.pos(w, 1.3)]), 6, "#4ac8ff"); },
      face(x, S) {
        lid(x, -84, -74, S, "#4aa85a", "#d9a688"); lid(x, 6, -76, S, "#4aa85a", "#d9a688"); if (!S.blink && !S.shy && !S.joy && !S.dead && !S.dizzy) for (const [a, b] of [[-97, -109], [19, 31]]) line(x, P(`M${a} -81L${b} -88`), 5.5); brow(x, S, [-112, -106, -66, -98], [-16, -98, 30, -108], 7, "#c9962e"); line(x, P("M-42 -66Q-50 -58 -41 -55"), 4, "#d9a07c"); if (S.big > .1 || S.sad || S.shy) say(x, S, -40, -38, 15, ""); else line(x, P("M-58 -40Q-38 -28 -20 -44"), 6, "#c2485a");
        line(x, P("M-128 -110C-92 -132 -60 -140 -30 -142C14 -142 56 -132 92 -110"), 17); line(x, P("M-128 -110C-92 -132 -60 -140 -30 -142C14 -142 56 -132 92 -110"), 8, hot("#3a4250")); { ink(x, P("M66 -128L98 -120L104 -72L82 -58L70 -84Z"), hot("#3a4250"), 5); fill(x, P("M80 -112L92 -109L94 -86L83 -84Z"), "#4ac8ff"); } ink(x, P("M-128 12L-70 -8L-40 12L-10 -8L60 -4L84 34L-6 44L-40 30L-78 44L-140 38Z"), hot("#f4f7fa"), 6); ink(x, P("M-70 -6L-40 14L-10 -6L-20 40L-40 54L-60 40Z"), hot("#2c3440"), 5); line(x, P("M-40 24V38"), 6, "#4ac8ff");
      },
      top(x, S) { pad2(x, S, () => { ink(x, P("M-54 28C-62 -20 -30 -52 10 -50C52 -48 72 -16 66 26C28 42 -18 44 -54 28Z"), hot("#3a4250")); line(x, P("M-38 14C-36 -14 -14 -32 10 -32C34 -30 48 -10 48 12"), 6, hot("#5c687c")); line(x, P("M-14 12Q8 22 32 10"), 7, hot("#4ac8ff")); }); },
      up: [182, -84],
    },
    orphea: {
      sleeve: "#5a2f7a",
      ults: ["eternalfeast", "crushingjaws"],
      mitt: "#8a4ab0",
      skin: "#fbe0d4", body: LOAF, desk: ["#f8eef6", "#7a2f6a"], pad: "#4c3a52", lit: "#ff6ac8", ...ARMS,
      back(x, S) { // two shadows that grin behind her
        for (const m of [-1, 1]) turn(x, m < 0 ? -176 : 162, m < 0 ? -84 : -110, m * ((m < 0 && S.highL ? -.3 : 0) + .1 * Math.sin(S.t * 2 + m)), () => { x.scale(m, 1); ink(x, P("M-40 80C-30 30 -44 -10 -20 -44C4 -76 62 -70 78 -34C92 4 66 34 22 32C14 50 10 66 12 84Z"), hot("#4a1f5e")); ink(x, P("M-4 -14C20 -4 50 -6 76 -20C74 6 48 20 20 14C4 10 -4 0 -4 -14Z"), "#ff5ab4", 5); for (const a of [12, 30, 48]) ink(x, P(`M${a - 8} ${-9 - (a - 12) * .08}L${a} 5L${a + 8} ${-10 - (a - 12) * .08}Z`), "#fff", 3.5); const e = new Path2D(); e.arc(34, -38, 6.5, 0, TAU); fill(x, e, "#ff8ad0"); });
      },
      on(x) { const e = "M-170 40C-150 -20 -146 -80 -124 -110C-106 -92 -78 -98 -66 -116C-46 -96 -20 -96 -4 -114C14 -96 40 -94 56 -106C76 -70 72 -10 66 14C84 20 104 14 118 4"; fill(x, P(e + "L220 0V-220H-220V40Z"), "#ece6f4"); line(x, P(e), 5); line(x, P("M-66 -116C-70 -140 -60 -160 -40 -174M-4 -114C-4 -138 6 -158 24 -170M56 -106C60 -130 56 -148 46 -160M96 -120C112 -90 114 -50 104 -16"), 5, "#b4a8c4"); fill(x, P("M-260 18C-140 6 60 6 260 14V110H-260Z"), "#5a2f7a"); line(x, P("M-220 18C-140 6 60 6 220 14"), 13); line(x, P("M-220 18C-140 6 60 6 220 14"), 6, "#e0ad45"); },
      paint(x, l, high) { sleeve(x, l, high, "#5a2f7a"); const w = high ? .58 : .68; band(x, l, w, 1.4, "#8a4ab0"); line(x, path([l.pos(w, -1.3), l.pos(w, 1.3)]), 12); line(x, path([l.pos(w, -1.3), l.pos(w, 1.3)]), 5, "#e0ad45"); },
      face(x, S) {
        lid(x, -84, -68, S, "#e04a9a", "#d9b0a4"); lid(x, 6, -70, S, "#e04a9a", "#d9b0a4"); if (!S.blink && !S.shy && !S.joy && !S.dead && !S.dizzy) for (const [a, b] of [[-97, -111], [19, 33]]) line(x, P(`M${a} -74L${b} -82M${a + (b > 0 ? -3 : 3)} -79L${b + (b > 0 ? -7 : 7)} -92`), 5); line(x, P("M-42 -52Q-50 -44 -41 -42"), 4, "#d0a090"); for (const px of [-112, 34]) { const e = new Path2D(); e.ellipse(px, -40, 13, 8, 0, 0, TAU); fill(x, e, hot("#f8a4b4")); } if (S.big > .1 || S.sad || S.shy || S.joy) say(x, S, -40, -24, 16, ""); else line(x, P("M-54 -22Q-40 -14 -26 -26"), 6, "#b83a7a");
        turn(x, 4, -186, S.ear * .2 + .16, () => { ink(x, P("M-46 26L-58 -14L-32 0L-20 -34L-6 -6L4 -58L14 -6L28 -34L38 0L60 -16L46 26C20 38 -20 38 -46 26Z"), hot("#4a2458")); line(x, P("M-42 20C-16 30 16 30 42 20"), 6, "#e0ad45"); ink(x, P("M0 -8L10 6L0 20L-10 6Z"), hot("#ff5ab4"), 4.5); });
      },
      up: [180, -84],
    },
    probius: {
      ults: ["pylonovercharge", "nullgate"],
      skin: "#dfa93a", body: LOAF, desk: ["#f4f2e2", "#8a6a1e"], pad: "#44506a", lit: "#5ac8ff", mitt: "#b8862a", ...ARMS,
      back(x, S) { // fins, he's mostly fins
        for (const [a, b, r, z] of [[-110, -130, -.7, 1], [44, -186, .1, 1.1], [118, -120, .9, 1.05], [-168, -44, -1.3, .9]]) turn(x, a, b, r + S.ear * .06, () => { x.scale(z, z); ink(x, P("M-26 30C-30 -10 -22 -50 0 -82C24 -50 32 -10 26 30Z"), hot("#dfa93a")); ink(x, P("M-8 14C-10 -14 -6 -36 2 -54C10 -36 12 -14 10 14Z"), hot("#3a8ae0"), 5); });
        turn(x, 164, -56, S.tail * .06, () => { const e = new Path2D(); e.arc(6, 10, 44, 0, TAU); ink(x, e, hot("#b8862a")); const i = new Path2D(); i.arc(6, 10, 24, 0, TAU); glow(x, "#4ab8ff", () => ink(x, i, "#7ad4ff", 5)); });
      },
      on(x) { fill(x, P("M-220 0C-150 -20 60 -20 220 -6V110H-220Z"), "#8f6a20"); line(x, P("M-220 0C-150 -20 60 -20 220 -6"), 6); line(x, P("M82 -148C112 -118 126 -76 126 -30M-20 -190C10 -178 40 -160 58 -140"), 6, "#a87a22"); fill(x, P("M86 4H116V16H86ZM86 24H116V36H86Z"), "#7ad4ff"); },
      paint(x, l, high) { guard(x, l, high, "#8f6a20", "#7ad4ff"); },
      face(x, S) { // one eye, and everything he feels in it
        const cx = -40, cy = -82, e = new Path2D(); e.arc(cx, cy, 70, 0, TAU); ink(x, e, hot("#5a6478"), 9); const i = new Path2D(); i.arc(cx, cy, 54, 0, TAU); ink(x, i, "#14304e", 6); x.save(); x.clip(i);
        glow(x, "#4ab8ff", () => { const g = S.glance || 0, w = (d) => { line(x, P(d), 15, "#5cc8ff"); line(x, P(d), 6, "#e4f8ff"); }; if (S.dead) w(`M${cx - 26} ${cy - 24}L${cx + 26} ${cy + 24}M${cx + 26} ${cy - 24}L${cx - 26} ${cy + 24}`); else if (S.dizzy) { const p = new Path2D(); for (let k = 0; k < 30; k++) { const a = k * .5 + S.t * 9, r = 2 + k * 1.3; p[k ? "lineTo" : "moveTo"](cx + Math.cos(a) * r, cy + Math.sin(a) * r); } line(x, p, 8, "#5cc8ff"); } else if (S.joy) w(`M${cx - 34} ${cy + 14}Q${cx} ${cy - 34} ${cx + 34} ${cy + 14}`); else if (S.blink) w(`M${cx - 34} ${cy + 2}Q${cx} ${cy + (S.shut ? 14 : 4)} ${cx + 34} ${cy + 2}`); else { const r = S.shy ? 18 : 33 + S.big * 5, a = new Path2D(); a.arc(cx - 6 - 14 * g, cy, r, 0, TAU); fill(x, a, "#5cc8ff"); const b = new Path2D(); b.arc(cx - 6 - 14 * g, cy, r * .52, 0, TAU); fill(x, b, "#e4f8ff"); } });
        if (!S.joy && !S.dizzy && !S.dead && S.bored > .02) { fill(x, P(`M${cx - 70} ${cy - 70}H${cx + 70}V${cy - 54 + S.bored * 44}H${cx - 70}Z`), hot("#8f6a20")); line(x, P(`M${cx - 70} ${cy - 54 + S.bored * 44}H${cx + 70}`), 6); } if (S.shy || S.sad) { for (const m of [-1, 1]) fill(x, P(`M${cx} ${cy - 90}L${cx + m * 90} ${cy - 90}V${cy - 6}L${cx + m * 20} ${cy - 50}Z`), hot("#8f6a20")); } x.restore(); line(x, P(`M${cx - 36} ${cy - 32}C${cx - 28} ${cy - 42} ${cx - 18} ${cy - 46} ${cx - 8} ${cy - 47}`), 7, "#9ae0ff");
        turn(x, -40, 14, 0, () => { ink(x, P("M-26 -10H26L18 14H-18Z"), hot("#5a6478"), 5); line(x, P("M-12 2H12"), 5, S.big > .1 || S.joy ? "#e4f8ff" : "#5cc8ff"); });
      },
      up: [180, -84],
    },
    qhira: {
      ults: ["finalstrike", "unrelentingstrikes"],
      skin: "#9a6244", body: LOAF, desk: ["#fbeedd", "#b8501a"], pad: "#54443a", lit: "#ff8a2a", ...ARMS,
      back(x, S) { // hair like a cloud, tied up; the chain sword
        turn(x, 78, -160, .3 + S.tail * .3, () => { ink(x, P("M-60 40C-96 20 -90 -22 -62 -34C-60 -70 -16 -84 10 -66C36 -88 84 -70 86 -36C116 -24 118 24 88 38C84 70 40 80 16 62C-8 78 -48 70 -60 40Z"), hot("#33231e")); line(x, P("M-40 10C-46 -8 -34 -22 -18 -22M10 -34C28 -46 50 -36 52 -16M20 34C36 44 58 34 62 16"), 6, "#5c4036"); });
        turn(x, -196, -40, S.highL ? -.35 : -.12, () => { if (S.cut) return; ink(x, P("M-16 90V10H20V90Z"), hot("#7a5230")); for (const b of [-10, -46, -82, -118]) ink(x, P(`M-24 ${b + 20}L-30 ${b - 8}L0 ${b - 26}L32 ${b - 8}L26 ${b + 20}Z`), hot("#c9d0da"), 6); line(x, P("M-34 14H38"), 14); line(x, P("M-34 14H38"), 7, "#e0a83a"); });
      },
      on(x) { const e = "M-170 -40C-154 -80 -136 -112 -108 -128C-60 -140 10 -138 60 -110C84 -80 82 -40 92 30"; fill(x, P(e + "L220 40V-220H-220V-40Z"), "#33231e"); line(x, P(e), 5); line(x, P("M-92 -132C-84 -156 -64 -172 -40 -180M-60 -137C-46 -162 -24 -176 0 -180M-26 -138C-8 -162 16 -170 40 -168M8 -132C26 -150 46 -156 66 -150"), 11, "#e0501a"); fill(x, P("M-260 22C-140 10 60 10 260 18V110H-260Z"), "#c9661e"); line(x, P("M-220 22C-140 10 60 10 220 18"), 5); },
      paint(x, l, high) { const [a, b] = high ? [.28, .64] : [.44, .76]; band(x, l, a, b, "#c9661e"); for (const q of [a, b]) { line(x, path([l.pos(q, -1.3), l.pos(q, 1.3)]), 11); line(x, path([l.pos(q, -1.3), l.pos(q, 1.3)]), 5, "#e8c47a"); } },
      face(x, S) {
        lid(x, -84, -74, S, "#8a5230", "#6e4028"); lid(x, 6, -76, S, "#8a5230", "#6e4028"); if (!S.blink && !S.shy && !S.joy && !S.dead && !S.dizzy) for (const [a, b] of [[-97, -109], [19, 31]]) line(x, P(`M${a} -81L${b} -88`), 5.5); brow(x, S, [-112, -110, -66, -98], [-16, -98, 30, -112], 9, "#241612"); line(x, P("M-42 -60Q-52 -50 -40 -47"), 5, "#6e4028"); if (S.big > .1 || S.sad || S.shy) say(x, S, -40, -32, 18, ""); else line(x, P("M-60 -34Q-38 -20 -18 -42"), 6.5, "#5a241e");
        ink(x, P("M-152 14C-160 -8 -136 -20 -122 -10C-110 -24 -88 -20 -84 -4C-70 -14 -50 -12 -44 0C-32 -12 -10 -12 -2 0C10 -14 34 -12 38 0C52 -18 86 -14 88 8C96 28 70 40 54 30C40 42 16 40 8 30C-8 42 -32 40 -42 30C-56 42 -80 40 -90 28C-108 42 -144 34 -152 14Z"), hot("#f0e2c4")); ink(x, P("M-42 14L-28 30L-42 50L-56 30Z"), hot("#a04aff"), 5);
      },
      up: [180, -84],
    },
    rexxar: {
      ults: ["bestialwrath", "unleashtheboars"],
      skin: "#d08a4a", body: LOAF, desk: ["#f2e8d6", "#6a3a1e"], pad: "#4c4238", lit: "#ffb03a", ...ARMS,
      back(x, S) { // an axe, and a shoulder of fur and horn
        turn(x, 158, -118, .4 + S.tail * .04, () => { if (S.cut) return; line(x, P("M0 90V-40"), 22); line(x, P("M0 90V-40"), 10, "#6a4526"); ink(x, P("M12 -66L56 -76L66 -30L52 14L12 4Z"), hot("#8f98a6")); line(x, P("M56 -62L60 -30L50 0"), 6, "#c9d2de"); });
        turn(x, -166, -34, S.highL ? -.3 : 0, () => { ink(x, P("M-20 -30C-36 -60 -30 -92 -6 -108C-8 -80 6 -60 22 -40Z"), hot("#ece0c4")); ink(x, P("M-56 -16C-80 -36 -82 -62 -68 -80C-62 -56 -46 -44 -26 -36Z"), hot("#ece0c4")); ink(x, P("M64 74V-22L42 -44L22 -34L-2 -52L-22 -34L-48 -36L-50 -8L-78 6L-60 28L-70 74Z"), hot("#e4d8c0")); });
      },
      on(x) { fill(x, P("M-260 20L-150 10L-120 28L-92 8L-62 28L-32 8L-2 28L28 8L60 26L100 8L260 16V110H-260Z"), "#7a5638"); line(x, P("M-220 18L-150 10L-120 28L-92 8L-62 28L-32 8L-2 28L28 8L60 26L100 8L220 14"), 5); line(x, P("M80 -60L104 -54M86 -36L110 -28"), 8, "#a8662e"); },
      paint(x, l, high) { const [a, b] = high ? [.26, .56] : [.42, .7]; band(x, l, a, b, "#7a5638"); for (const q of [a, b]) line(x, path([l.pos(q, -1.3), l.pos(q, 1.3)]), 4.5); for (const s of [-.5, .5]) { const p = l.pos((a + b) / 2, s), e = new Path2D(); e.arc(p[0], p[1], 6, 0, TAU); ink(x, e, "#c9ced8", 3.5); } },
      face(x, S) { // under the head of a wolf
        { const n = new Path2D(); n.ellipse(-41, -44, 22, 15, 0, 0, TAU); ink(x, n, hot("#bd7838"), 5); } ink(x, P(S.big > .1 ? "M-92 -26C-60 -36 -22 -36 10 -26C14 12 -10 28 -41 28C-72 28 -96 12 -92 -26Z" : "M-92 -18C-60 -26 -22 -26 10 -18C12 8 -10 20 -41 20C-72 20 -94 8 -92 -18Z"), hot("#bd7838"), 5.5); if (S.big > .1) ink(x, P("M-74 -16C-52 -22 -30 -22 -8 -16C-8 8 -24 16 -41 16C-58 16 -74 8 -74 -16Z"), "#5a2030", 4.5); else line(x, P(S.joy ? "M-74 -8Q-41 16 -8 -8" : S.shy || S.sad ? "M-72 4Q-56 -6 -41 2T-10 2" : "M-74 2Q-41 -8 -8 2"), 6); for (const m of [-1, 1]) ink(x, P(`M${-41 + m * 26} 8C${-41 + m * 38} -4 ${-41 + m * 40} -20 ${-41 + m * 34} -36C${-41 + m * 26} -24 ${-41 + m * 18} -14 ${-41 + m * 12} 4Z`), "#f7f1df", 5);
        for (const [m, a, b] of [[-1, -112, -140], [1, 40, -148]]) turn(x, a, b, m * (.1 + S.ear * .2), () => { x.scale(m, 1); ink(x, P("M-28 26C-26 -14 -8 -52 14 -72C30 -40 36 0 28 30Z"), hot("#3f4658")); fill(x, P("M-10 16C-8 -10 2 -32 12 -46C20 -24 20 0 16 18Z"), "#6b7488"); });
        ink(x, P("M-146 6C-160 -70 -140 -150 -40 -160C62 -156 88 -80 82 0L62 -22L56 -50C44 -62 8 -66 -8 -60L-40 -34L-72 -60C-90 -66 -120 -62 -130 -50L-134 -20Z"), hot("#3f4658")); line(x, P("M-40 -150V-92M-64 -140L-56 -112M-16 -140L-24 -112"), 6, "#6b7488"); gaze(x, S, "#f4f8ff", -88);
      },
      up: [182, -84],
    },
    stukov: {
      sleeve: "#8a2f64",
      ults: ["massiveshove", "flailingswipe"],
      skin: "#b5a89c", body: LOAF, desk: ["#ece6ea", "#4a2a4a"], pad: "#443a44", lit: "#ffa02a", mitt: "#8a2f64", ...ARMS,
      back(x, S) { // what the infestation made of his right side
        for (const [a, b, r, z] of [[104, -110, .5, 1.05], [134, -66, .95, 1], [140, -20, 1.35, .9]]) turn(x, a, b, r + S.tail * .25 + .05 * Math.sin(S.t * 2 + a), () => { x.scale(z, z); ink(x, P("M-24 34C-34 -10 -30 -60 6 -88C24 -100 44 -92 46 -76C26 -76 16 -58 20 -34C26 -8 28 14 22 34Z"), hot("#8a2f64")); line(x, P("M-14 10L10 8M-16 -14L10 -14M-10 -38L14 -34"), 5, "#5a1a40"); });
        turn(x, -166, -30, S.highL ? -.3 : 0, () => { ink(x, P("M60 72V-26C40 -52 -10 -56 -42 -36C-70 -14 -72 30 -60 72Z"), hot("#3a3640")); ink(x, P("M-48 -14C-20 -34 20 -32 46 -8L42 6C16 -14 -18 -16 -44 2Z"), hot("#d9a93a"), 5); });
      },
      on(x) { fill(x, P("M100 -170C84 -130 104 -100 88 -64C80 -30 96 0 84 40H220V-190Z"), "#8a2f64"); line(x, P("M100 -170C84 -130 104 -100 88 -64C80 -30 96 0 84 40"), 5); for (const [a, b, r] of [[118, -98, 13], [110, -48, 10], [134, -30, 7]]) { const e = new Path2D(); e.arc(a, b, r, 0, TAU); ink(x, e, "#a4e03a", 4.5); } fill(x, P("M-260 14C-140 2 60 2 260 10V110H-260Z"), "#3a3640"); line(x, P("M-220 14C-140 2 60 2 220 10"), 5); fill(x, P("M-70 8L-41 40L-12 8Z"), "#a83040"); },
      paint(x, l, high) { if (l.pos(0, 0)[0] > 280) { sleeve(x, l, high, "#8a2f64"); if (l.p[0] > 306 || high) band(x, l, .5, 1.4, "#8a2f64"); for (const [q, s] of [[.62, -.4], [.74, .4]]) { const p = l.pos(q, s), e = new Path2D(); e.arc(p[0], p[1], 7.5, 0, TAU); ink(x, e, "#a4e03a", 4); } } else { sleeve(x, l, high, "#3a3640"); band(x, l, .7, 1.4, "#6a5a54"); band(x, l, .62, .7, "#d9a93a"); for (const q of [.62, .7]) line(x, path([l.pos(q, -1.3), l.pos(q, 1.3)]), 4.5); } },
      face(x, S) { // an admiral, still
        gaze(x, S, "#ffa02a", -72, undefined, .85); brow(x, S, [-114, -106, -62, -94], [-20, -94, 32, -108], 12, "#2c2620"); line(x, P("M20 -56L34 -30L24 -14"), 5, "#8a2f64"); { const n = new Path2D(); n.ellipse(-41, -52, 14, 10, 0, 0, TAU); ink(x, n, hot("#a4968a"), 4.5); } if (S.big > .1 || S.joy || S.shy || S.sad) say(x, S, -41, -18, 16, ""); else line(x, P("M-56 -12H-26"), 6); fill(x, P("M-130 -66C-122 -40 -104 -30 -84 -34C-60 -42 -22 -42 2 -34C20 -30 40 -42 46 -60C56 -20 44 14 20 28L-6 22L-24 40L-42 26L-62 42L-80 24L-106 30C-132 6 -138 -32 -130 -66Z"), hot("#2c2620")); line(x, P("M-66 4L-60 20M-24 4L-28 20M-98 -8L-90 8M8 -8L2 8"), 5, "#4a4036"); if (S.big > .1 || S.joy || S.shy || S.sad) ink(x, oval(-41, -8, 19, S.big > .1 ? 14 : 8), "#7a2a34", 3.5); else line(x, P("M-56 -10H-26"), 6.5, "#a87a6a"); ink(x, P("M-84 -26C-72 -42 -52 -44 -41 -36C-30 -44 -10 -42 2 -26C-10 -18 -30 -20 -41 -26C-52 -20 -72 -18 -84 -26Z"), hot("#2c2620"), 4.5);
        ink(x, P("M-140 -106C-112 -122 -80 -128 -40 -128C10 -128 50 -120 88 -100L102 -122C60 -146 -120 -148 -150 -122Z"), hot("#1f1c24")); ink(x, P("M-150 -120C-176 -170 -120 -206 -40 -208C50 -208 116 -176 104 -118C60 -144 -110 -146 -150 -120Z"), hot("#2f2b36")); line(x, P("M-146 -128C-110 -150 60 -150 100 -126"), 7, "#d9a93a"); turn(x, -42, -174, 0, () => { ink(x, P("M-19 -4C-19 -26 19 -26 19 -4C19 4 14 8 10 10V18H-10V10C-14 8 -19 4 -19 -4Z"), hot("#e8e4da"), 5); for (const m of [-8, 8]) fill(x, oval(m, -4, 4.5, 5), INK); line(x, P("M-3 12V17M3 12V17"), 3); });
      },
      up: [180, -84],
    },
    tracer: {
      sleeve: "#8a5a34", mitt: "#eef2f6",
      ults: ["pulsebomb"],
      skin: "#f8d2b0", body: LOAF, desk: ["#fff6e4", "#e08a1e"], pad: "#50483c", lit: "#4ac8ff", ...ARMS,
      back(x, S) { // hair that is always a little ahead of her
        for (const [a, b, r, z] of [[-70, -168, -.7, .9], [-20, -184, -.15, 1], [34, -180, .4, 1.15], [84, -156, .9, 1.2], [118, -112, 1.3, 1.05]]) turn(x, a, b, r + S.ear * .1 + S.tail * .15, () => { x.scale(z, z); ink(x, P("M-26 30C-24 -10 -4 -40 26 -64C24 -30 30 0 26 32Z"), hot("#6b4226")); });
        turn(x, -166, -30, S.highL ? -.3 : 0, () => { ink(x, P("M60 72V-26C36 -54 -14 -56 -44 -36C-70 -14 -70 30 -58 72Z"), hot("#8a5a34")); ink(x, P("M-56 40C-68 22 -46 8 -32 16C-22 0 2 2 8 16C24 6 44 14 44 32C56 40 50 58 40 60H-48C-60 58 -64 50 -56 40Z"), hot("#f2e4c4"), 5.5); });
      },
      on(x) { const e = "M-170 -20C-156 -64 -142 -104 -116 -124L-92 -104L-74 -128L-52 -108L-24 -134L4 -106L28 -122L56 -100C80 -72 80 -30 90 30"; fill(x, P(e + "L220 40V-220H-220V-20Z"), "#6b4226"); line(x, P(e), 5); line(x, P("M-24 -134C-20 -154 -8 -168 10 -178M56 -100C66 -122 64 -142 52 -158M92 -70C104 -50 106 -26 104 -6"), 5, "#452814"); fill(x, P("M-260 14C-140 2 60 2 260 10V110H-260Z"), "#8a5a34"); line(x, P("M-220 14C-140 2 60 2 220 10"), 5); },
      paint(x, l, high) { const w = high ? .5 : .54; sleeve(x, l, high, "#8a5a34"); band(x, l, w - .14, w, "#f2e4c4"); glove(x, l, high, "#eef2f6"); for (const q of [w - .14, w]) line(x, path([l.pos(q, -1.3), l.pos(q, 1.3)]), 4.5); },
      face(x, S) {
        line(x, P("M-142 -84L-120 -88M38 -88C62 -92 84 -94 104 -92"), 15); line(x, P("M-142 -84L-120 -88M38 -88C62 -92 84 -94 104 -92"), 7, "#eef2f6"); const g = P("M-126 -100C-90 -108 6 -110 46 -102C54 -78 44 -52 20 -50C-4 -48 -22 -54 -40 -64C-58 -54 -78 -48 -102 -50C-126 -54 -136 -78 -126 -100Z"); ink(x, g, hot("#eef2f6"), 9); const v = P("M-116 -92C-84 -98 2 -100 36 -94C42 -76 34 -60 18 -59C0 -58 -20 -64 -40 -74C-60 -64 -80 -58 -98 -59C-114 -60 -122 -76 -116 -92Z"); ink(x, v, "#ff9a2a", 5); lid(x, -82, -76, S, "#8a5230", "#d97a1a"); lid(x, 2, -78, S, "#8a5230", "#d97a1a");
        for (const [a, b] of [[-104, -36], [-92, -30], [-98, -24], [26, -36], [14, -30], [22, -24]]) { const e = new Path2D(); e.arc(a, b, 3, 0, TAU); fill(x, e, "#d09468"); } line(x, P("M-42 -48Q-49 -41 -40 -39"), 4, "#d09468"); if (S.big > .1 || S.sad || S.shy || S.joy) say(x, S, -40, -24, 18, ""); else line(x, P("M-60 -28Q-36 -8 -16 -34M-20 -38L-9 -30"), 6);
      },
      top(x, S) { turn(x, -40, 22, 0, () => { const e = new Path2D(); e.arc(0, 0, 30, 0, TAU); ink(x, e, hot("#eef2f6")); const i = new Path2D(); i.arc(0, 0, 17, 0, TAU); glow(x, "#4ac8ff", () => ink(x, i, "#7ae0ff", 5)); line(x, P("M-7 -7Q-2 -11 4 -10"), 4, "#fff"); }); },
      up: [180, -84],
    },
    valeera: {
      ults: ["cloakofshadows", "smokebomb"],
      skin: "#f6cfae", body: LOAF, desk: ["#fbeee0", "#8a1c2c"], pad: "#50383c", lit: "#4aff8a", plate: true, ...ARMS,
      back(x, S) { // hair up to there, ears out to there, and a blade on each side
        for (const m of [-1, 1]) turn(x, m < 0 ? -168 : 170, m < 0 ? -76 : -96, m * (.34 + (m < 0 && S.highL ? -.3 : 0) + S.tail * .06), () => { x.scale(m, 1); line(x, P("M0 70V20"), 19); line(x, P("M0 70V20"), 8, "#5a2a2a"); glow(x, "#2aff6a", () => ink(x, P("M-16 24C-22 -30 -8 -84 22 -116C20 -80 30 -40 18 24Z"), "#4ae88a")); line(x, P("M4 12C0 -26 6 -58 14 -80"), 5, "#c4ffd8"); ink(x, P("M-26 18H28V32H-26Z"), hot("#e0ad45"), 5); });
        turn(x, 58, -172, .3 + S.tail * .4, () => { ink(x, P("M-28 18C-30 -40 10 -72 56 -58C104 -42 118 14 100 74C90 100 96 112 106 122C66 120 50 92 54 58C56 20 30 2 0 14Z"), hot("#f3cf5a")); line(x, P("M4 -14C40 -30 74 -6 78 46"), 5, "#c9982a"); ink(x, P("M-32 14L-22 -14L10 -6L4 22Z"), hot("#b8202e"), 5); });
        
        for (const m of [-1, 1]) turn(x, m < 0 ? -122 : 108, -98, m * (.5 + S.ear * .3), () => { x.scale(m, 1); ink(x, P("M-24 28C-14 -10 24 -52 104 -86C86 -26 50 20 8 38Z"), hot("#f6cfae")); line(x, P("M12 12C28 -14 50 -36 74 -54"), 5, "#d9a684"); });
        turn(x, -172, -30, S.highL ? -.3 : 0, () => ink(x, P("M66 76V-10L40 -20L38 -56L12 -28L-16 -54L-22 -20L-58 -30L-44 4L-66 18L-46 32L-54 76Z"), hot("#b8202e")));
      },
      on(x) { const e = "M-170 10C-160 -50 -144 -100 -110 -120C-86 -108 -60 -112 -40 -136C-20 -112 16 -106 50 -112C78 -80 76 -24 90 36"; fill(x, P(e + "L220 50V-220H-220V10Z"), "#f3cf5a"); line(x, P(e), 5); line(x, P("M50 -112C84 -98 104 -60 106 -10M-110 -120C-98 -142 -80 -158 -58 -168"), 5, "#c9982a"); fill(x, P("M-260 16C-140 4 60 4 260 12V110H-260Z"), "#b8202e"); line(x, P("M-220 16C-140 4 60 4 220 12"), 13); line(x, P("M-220 16C-140 4 60 4 220 12"), 6, "#e0ad45"); },
      paint(x, l, high) { guard(x, l, high, "#b8202e", "#4aff8a"); const [a] = high ? [.22] : [.42]; const p = l.pos(a + .02, -1), q = l.pos(a - .06, -1.8), r = l.pos(a + .16, -1); ink(x, path([p, q, r], true), "#8a1420", 5); },
      face(x, S) {
        lid(x, -84, -70, S, "#3ac86a", "#d9a684"); lid(x, 6, -72, S, "#3ac86a", "#d9a684"); if (!S.blink && !S.shy && !S.joy && !S.dead && !S.dizzy) for (const [a, b] of [[-97, -113], [19, 35]]) line(x, P(`M${a} -76L${b} -87`), 6.5); for (const [px, m] of [[-100, -1], [20, 1]]) line(x, P(`M${px - m * 20} -96L${px + m * 40} -120`), 8, "#d9ae3a"); line(x, P("M-42 -56Q-50 -48 -41 -46"), 4, "#d9a07c"); if (S.big > .1 || S.sad || S.shy) say(x, S, -40, -28, 18, ""); else ink(x, P("M-60 -34C-53 -40 -46 -38 -41 -35C-36 -38 -28 -42 -20 -38C-26 -24 -50 -22 -60 -34Z"), hot("#a01c30"), 3.5);
        turn(x, -40, -140, 0, () => { ink(x, P("M-82 30C-64 -8 -34 -14 0 -34C34 -14 64 -8 84 26C46 8 20 8 0 26C-20 8 -46 10 -82 30Z"), hot("#b8202e")); line(x, P("M-62 12C-40 0 -20 -4 0 -16C20 -4 42 0 62 8"), 6, "#e0ad45"); ink(x, P("M0 -10L10 4L0 18L-10 4Z"), hot("#3ae07a"), 4.5); });
      },
      top(x, S) { pad2(x, S, () => { ink(x, P("M-54 28C-62 -10 -42 -38 -20 -44L-22 -86L6 -52L38 -90L40 -44L84 -58L64 -18L96 -2L64 10L66 28C28 44 -18 44 -54 28Z"), hot("#b8202e")); line(x, P("M-38 18C-40 -8 -18 -28 8 -28C32 -26 48 -8 50 14"), 7, hot("#7a101c")); const e = new Path2D(); e.arc(8, 4, 13, 0, TAU); ink(x, e, hot("#3ae07a"), 5); }); },
      up: [184, -88],
    },
    zagara: {
      ults: ["devouringmaw", "nydusnetwork"],
      skin: "#8a5a72", body: LOAF, desk: ["#f1e8ea", "#4a5a1e"], pad: "#463a40", lit: "#a4ff3a", ...ARMS,
      back(x, S) { // the crown of the Broodmother, and a tail that glows
        turn(x, 150, 0, S.tail * .2, () => { for (const [a, b, r] of [[-6, -44, 40], [36, -20, 32], [62, 16, 24]]) { const e = new Path2D(); e.arc(a, b, r, 0, TAU); glow(x, "#7ad02a", () => ink(x, e, hot("#8fd83a"))); line(x, P(`M${a - r * .45} ${b - r * .4}Q${a - r * .1} ${b - r * .75} ${a + r * .3} ${b - r * .55}`), 6, "#dcff9a"); } });
      },
      on(x) { line(x, P("M66 -40C80 -30 92 -30 106 -38M66 -18C82 -8 98 -8 114 -16M70 4C86 12 102 12 118 4M84 -140C110 -114 122 -80 124 -50"), 6, "#5c3448"); fill(x, P("M-260 22C-140 10 60 10 260 18V110H-260Z"), "#5c3448"); line(x, P("M-220 22C-140 10 60 10 220 18"), 5); },
      paint(x, l, high) { const s = high ? .34 : .5; band(x, l, s, s + .2, "#5c3448"); for (const q of [s, s + .2]) line(x, path([l.pos(q, -1.3), l.pos(q, 1.3)]), 4.5); for (const o of [-14, 0, 14]) line(x, path([l.pos(.82, o / 27), l.pos(1, o / 27)]), 5); },
      face(x, S) {
        gaze(x, S, "#a4ff3a", -78); const o = S.big > .1 ? 14 : 0; line(x, P("M-41 -66V-46"), 5, "#5c3448"); if (S.big > .1) { const m = new Path2D(); m.ellipse(-41, -14, 22, 20, 0, 0, TAU); ink(x, m, "#5a1f34", 5); } else line(x, P(S.joy ? "M-60 -26Q-41 -4 -22 -26" : S.shy || S.sad ? "M-58 -16Q-50 -28 -41 -20T-24 -20" : "M-58 -20Q-41 -26 -24 -20"), 6); for (const m of [-1, 1]) turn(x, -41 + m * 42, -34, m * (S.joy ? .2 : 0) + m * o * .02, () => { x.scale(m, 1); ink(x, P("M-8 -14C16 -16 30 4 26 30C22 48 6 60 -14 62C0 46 6 32 2 18C0 6 -6 0 -8 -14Z"), hot("#ece0c4"), 5.5); });
      },
      top(x, S) { for (const m of [-1, 1]) turn(x, -36 + m * 44, -132, m * S.ear * .06, () => { x.scale(m, 1); ink(x, P("M-36 28C-30 -14 10 -34 56 -36C92 -38 112 -56 118 -84C148 -44 134 6 90 14L98 40L64 22C40 32 -4 40 -36 28Z"), hot("#9a5a5a")); line(x, P("M0 4C30 -12 66 -14 96 -28"), 6, "#6b3440"); }); for (const [a, r, z] of [[-64, -.24, .9], [-36, 0, 1.15], [-8, .24, .9]]) turn(x, a, -146, r, () => { x.scale(z, z); ink(x, P("M-14 22C-14 -14 -8 -46 0 -76C10 -46 14 -14 14 22Z"), hot("#f0e4c8")); }); ink(x, P("M-84 -112C-72 -138 -50 -142 -36 -142C-20 -142 0 -138 12 -112L-14 -118L-36 -98L-58 -118Z"), hot("#9a5a5a"), 6); },
      up: [180, -84],
    },
    zeratul: {
      ults: ["voidprison", "mightofthenerazim"],
      skin: "#8f9ab4", body: LOAF, desk: ["#eeeaf4", "#5a3a8a"], pad: "#423c54", lit: "#5affa0", plate: true, mitt: "#8a6a3a", ...ARMS,
      back(x, S) { // cut nerve cords, bound
        for (const [a, b, r] of [[80, -140, .6], [112, -104, .95], [132, -60, 1.3]]) turn(x, a, b, r + S.tail * .35, () => { ink(x, P("M-18 26C-22 -20 -10 -60 4 -78C20 -58 24 -20 18 26Z"), hot("#5a6484")); line(x, P("M-18 -4H18M-14 -28H18"), 7, hot("#c98f3a")); });
        turn(x, -166, -30, S.highL ? -.3 : 0, () => { ink(x, P("M60 72V-26C36 -58 -16 -62 -48 -40C-78 -16 -78 30 -62 72Z"), hot("#a8743a")); line(x, P("M-62 0C-40 -30 10 -34 42 -6M-60 24C-36 0 10 -4 44 20"), 7, "#6b4520"); });
      },
      on(x) { fill(x, P("M-140 -110C-110 -150 -70 -170 -40 -200C-10 -172 60 -160 110 -96C80 -104 40 -112 0 -112L-38 -92L-78 -112Z"), "#b4bccc"); line(x, P("M-140 -110L-78 -112L-38 -92L0 -112C40 -112 80 -104 110 -96"), 5); line(x, P("M-40 -184V-120M-76 -158L-66 -124M-6 -160L-14 -124M36 -150L30 -124"), 6, "#76809a"); fill(x, P("M-260 14C-140 2 60 2 260 10V110H-260Z"), "#6b4520"); line(x, P("M-220 14C-140 2 60 2 220 10"), 5); },
      paint(x, l, high) { const [a, b] = high ? [.24, .7] : [.42, .84]; band(x, l, a, b, "#a8743a"); for (const q of [a, a + (b - a) / 3, b - (b - a) / 3, b]) line(x, path([l.pos(q, -1.3), l.pos(q, 1.3)]), 4.5, INK); },
      face(x, S) { // two green lights over a long scarf
        gaze(x, S, "#4affa0", -80); if (!S.shy && !S.sad) line(x, P("M-120 -112L-62 -94M-20 -94L38 -114"), 11, "#5a6484"); else line(x, P("M-114 -102L-66 -116M-16 -116L32 -104"), 11, "#5a6484"); const w = 5 * Math.sin(S.t * 2.4) + S.tail * 14;
        ink(x, P(`M-134 -44C-104 -62 -70 -52 -41 -40C-12 -52 24 -62 54 -46C56 -20 34 0 2 6L${-8 + w} 66L${-34 + w} 52L${-54 + w} 74L${-74 + w * .6} 54L-80 8C-112 2 -134 -16 -134 -44Z`), hot("#7a45c0")); line(x, P(`M-108 -30C-84 -36 -60 -28 -41 -18C-22 -28 4 -36 28 -32M-56 4L${-56 + w * .8} 44M-22 4L${-26 + w * .8} 38`), 5, "#4f2688");
      },
      top(x, S) { pad2(x, S, () => { ink(x, P("M-56 30C-66 -18 -34 -56 10 -54C56 -52 78 -16 72 28C30 44 -18 46 -56 30Z"), hot("#a8743a")); for (const r of [1, .72]) { x.save(); x.scale(r, r); line(x, P("M-46 26C-52 -14 -26 -42 10 -42C46 -42 64 -12 60 24"), 6, hot("#6b4520")); x.restore(); } const e = new Path2D(); e.arc(8, 4, 17, 0, TAU); glow(x, "#3aff8a", () => ink(x, e, hot("#3ae07a"), 6)); line(x, P("M0 0Q4 -6 10 -6"), 4, "#d8ffe4"); }); },
      up: [184, -84],
    },
  };

  // ---- for the page: who is there, what is pressed, and one tick a frame
  const SEEN = 90, TAP = 110; // milliseconds a key stays lit at least, and the same when nobody says that it was let go
  const FADE = 250, BTN = ["left", "right", "x1", "x2"], OPP = { win: true, loss: false };
  const BYE = { win: 4.4, mic: 4.15, flip: 4.35, lose: 5.95 }; // his arms up; the sunglasses on; "gg"; nobody there but "gg"
  let font = null;

  window.Cartoon = class {
    static W = W;
    static H = H;
    static heroes = Object.keys(HEROES);
    static ults = Object.fromEntries(Object.entries(HEROES).filter(([, h]) => h.ults).map(([n, h]) => [n, h.ults]));
    constructor(canvas) {
      this.canvas = canvas; this.toon = null; this.who = ""; this.layout = "big"; // who is wanted
      this.swap = 0; // when he has faded away, and the next one comes
      this.lit = new Map(); // name -> {t: since when, up: let go, tap: nobody will say so}
      this.still = []; this.to = [.5, .5]; this.last = 0; this.drawn = 0; this.input = this.keyed = -1e9;
      canvas.style.opacity = 0; canvas.style.transition = `opacity ${FADE / 1000}s`;
      if (!font && window.FontFace && document.fonts) { font = new FontFace("Rajdhani", "url(/fonts/rajdhani-700.woff2)", { weight: "700" }); document.fonts.add(font); font.load().catch(() => { font = null; }); } // (Arial until then)
    }
    show(hero, layout) { // "" for nobody; one that isn't drawn yet is played by the Random Hero
      const who = typeof hero !== "string" || !hero ? "" : Object.hasOwn(HEROES, hero) ? hero : "random", l = layout === "full" ? "full" : layout === "big" ? "big" : this.layout;
      if (who === this.who && (l === this.layout || !who)) return;
      this.who = who; this.layout = l;
      this.lit.clear();
      if (!this.toon) return this.enter();
      this.toon.hold = this.over(); this.canvas.style.opacity = 0; this.swap = performance.now() + FADE;
    }
    enter() { // afresh, with nothing left of what went on before
      this.swap = 0; this.lit.clear(); this.drawn = 0;
      this.toon = this.who ? new Toon(this.canvas, this.who, this.layout) : null;
      this.canvas.style.opacity = this.toon ? 1 : 0;
      if (!this.toon) return;
      this.toon.hi = 0; this.toon.mouse = this.to; this.toon.m.forEach((s, i) => { s.x = this.to[i]; });
      if (this.waits) this.toon.play("wait");
      for (const n of this.still) this.press(n, true);
    }
    fit(k, d) { // k: page pixels for each of his, d: screen pixels for each of those
      this.canvas.style.width = `${W * k}px`; this.canvas.style.height = `${H * k}px`;
      const w = Math.max(1, Math.round(W * k * d)), h = Math.max(1, Math.round(H * k * d));
      if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; }
      this.drawn = 0;
    }
    here() { return this.toon && !this.swap && !(this.toon.sc && this.toon.sc.n !== "ult"); } // (at the end of a match keys are no longer his)
    press(name, stays, big = false) {
      if (typeof name !== "string" || !this.here()) return;
      const k = name.toLowerCase(), now = performance.now(), btn = BTN.includes(k);
      if (!btn && !Object.hasOwn(this.toon.K, k) || this.waits) return; // (between queues no key of his is shown)
      if (!stays && this.last && now - this.last > 500) return; // (the page is hidden: nothing to catch up on later)
      this.lit.delete(k); this.lit.set(k, { t: now, up: false, tap: !stays }); this.input = now;
      if (btn) this.toon.click(k, true); else { this.toon.press(k, big); this.keyed = now; }
    }
    click(name, stays) { this.press(BTN.includes(name) ? name : "left", stays); }
    ult(name, stays) { const us = this.toon?.hero.ults; this.press("r", stays, !!us && (us[0] === "any" || us.includes(name)) && name); } // (one that isn't drawn yet is the slam)
    held(list) { // everything still down: any other key was let go
      if (!Array.isArray(list)) return;
      this.still = list.filter((n) => typeof n === "string").map((n) => n.toLowerCase());
      for (const [n, d] of this.lit) if (!d.tap && !this.still.includes(n)) d.up = true;
      for (const n of this.still) { const d = this.lit.get(n); if (d) { d.up = false; d.tap = false; } else this.press(n, true); }
    }
    mouse(x, y) { if (Number.isFinite(x) && Number.isFinite(y)) { this.to = [clamp(x, 0, 1), clamp(y, 0, 1)]; if (this.toon) this.toon.mouse = this.to; this.input = performance.now(); } }
    wait(on) { // between queues: true, he waits; false, a game is found and he is wide awake
      if (!!on === !!this.waits) return; this.waits = !!on; if (!this.toon || this.swap) return;
      this.lit.clear(); if (on) this.toon.play("wait"); else { this.toon.play("found"); for (const n of this.still) this.press(n, true); }
    }
    result(r) { if (!this.waits && this.here() && Object.hasOwn(OPP, r)) { this.toon.endUlt(); this.lit.clear(); this.toon.end(OPP[r]); } }
    over() { return !!this.toon?.sc && this.toon.sc.t >= (BYE[this.toon.sc.n] ?? Infinity); } // the win or the loss has had its last laugh: from here on he would only tidy up
    busy() { return !!this.toon && (!!this.toon.sc && this.toon.sc.n !== "wait" || !!this.swap); } // an ult, the end of a match, or on his way out
    quiet() { return !this.lit.size && !this.busy(); }
    pause(now) { // painting is nearly all he costs, so only what is quick gets every frame: ms between two of them
      const a = this.toon, asleep = this.waits && a.sc?.t > 66;
      if (!asleep && (now - this.keyed < 400 || this.busy() || a.hi < .6 || a.bits.length || a.rage > .05)) return 0;
      return asleep || !this.waits && now - this.input > 2000 && !this.lit.size ? 47 : 30; // about 20 a second when nothing comes at all, or 30: the mouse gets here no faster
    }
    tick(now) {
      const gap = now - this.last; this.last = now;
      if (this.swap && now >= this.swap) this.enter();
      if (!this.toon) { if (!this.drawn) { this.drawn = 1; const x = this.canvas.getContext("2d"); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, this.canvas.width, this.canvas.height); } return; }
      if (gap > 1000 && this.drawn && !this.swap) this.enter(); // hidden for a while: nothing is played late
      for (const [n, d] of this.lit) if (now - d.t >= (d.tap ? TAP : SEEN) && (d.up || d.tap)) { this.lit.delete(n); if (BTN.includes(n)) this.toon.click(n, false); else { this.toon.release(n); this.keyed = now; } }
      this.due = Math.min(.1, (this.due || 0) + clamp(gap / 1000, 0, .05));
      if (now - this.drawn < this.pause(now)) return;
      this.toon.step(this.due); this.due = 0; this.drawn = now;
      this.toon.draw();
    }
  };
  window.Toon = Toon; Toon.W = W; Toon.H = H; Toon.heroes = Object.keys(HEROES);
  window.ToonKit = { HEROES, ULTS, ACTS, P, ink, line, fill, limb, path, turn, glow, star, LOAF, INK, TAU, clamp, mix, on, lid, bubble };
})();
