// The stage: a pack that is torn open, cards that turn over, and one card close up. Everything runs on one clock
// (tick), so a film of it can be made picture by picture.
import * as T from "/vendor/three-0.170.0.min.js";

import "./draw.js";
import { Sfx } from "./sfx.js";
const { Cards, ToonKit: K } = window,
  { W, H, R, B, TIERS } = Cards,
  { ink, line, fill, star, INK, TAU } = K;
const CH = 1.4,
  CW = (CH * W) / H,
  PW = 1.1,
  PH = 1.74,
  TEAR = PH / 2 - 0.2; // a card, the pack, and where it tears
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)),
  mix = (a, b, t) => a + (b - a) * t;
const E = {
  out: (k) => 1 - (1 - k) ** 3,
  in: (k) => k ** 3,
  io: (k) => (k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2),
  back: (k) => 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2,
  line: (k) => k,
  out5: (k) => 1 - (1 - k) ** 5,
};
const canvas = (w, h) => Object.assign(document.createElement("canvas"), { width: w, height: h });

export class Stage {
  constructor(el, ui = {}) {
    this.el = el;
    this.ui = ui;
    this.now = 0;
    this.tw = [];
    this.cards = [];
    this.bits = [];
    this.ptr = new T.Vector2(0, 0);
    this.soft = new T.Vector2(0, 0);
    this.state = "off";
    this.shake = 0;
    this.speed = 1;
    this.calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    document.addEventListener("visibilitychange", () => {
      for (const c of this.cards)
        if (c.want) document.hidden ? c.video.pause() : c.video.ended || c.video.play().catch(() => 0);
    });
    const r = (this.r = new T.WebGLRenderer({ canvas: el, antialias: true, alpha: true }));
    r.setClearColor(0, 0);
    r.outputColorSpace = T.SRGBColorSpace;
    this.aniso = Math.min(8, r.capabilities.getMaxAnisotropy());
    this.scene = new T.Scene();
    this.cam = new T.PerspectiveCamera(30, 1, 0.1, 60);
    this.ray = new T.Raycaster();
    this.ray.params.Points = {};
    this.room();
    this.shared();
    this.size();
    addEventListener("resize", () => this.size());
    el.addEventListener("pointermove", (e) => this.move(e));
    el.addEventListener("pointerdown", (e) => this.press(e));
    addEventListener("pointerup", (e) => this.lift(e));
    addEventListener("pointercancel", () => {
      this.drag = null;
    });
  }
  // ---- clock
  tween(dur, f, ease = E.out, delay = 0) {
    return new Promise((ok) => this.tw.push({ a: this.now + delay, dur: Math.max(0.0001, dur), f, ease, ok }));
  }
  wait(s) {
    return this.tween(s, () => {});
  }
  sound(n, a) {
    Sfx.play(n, a, this.film ? this.now : undefined);
  }
  tick(dt) {
    dt *= this.speed;
    this.now += dt;
    for (const t of [...this.tw]) {
      const k = (this.now - t.a) / t.dur;
      if (k < 0) continue;
      t.f(t.ease(Math.min(1, k)), Math.min(1, k));
      if (k >= 1) {
        this.tw.splice(this.tw.indexOf(t), 1);
        t.ok();
      }
    }
    this.soft.lerp(this.ptr, 1 - Math.exp(-dt * 9));
    this.shake *= Math.exp(-dt * 7);
    if (this.pack) this.packTick(dt);
    this.lively = this.cards.filter((c) => c.live).length;
    for (const c of this.cards) this.cardTick(c, dt);
    for (const b of this.bits) {
      b.t += dt;
      b.v.y -= 5.2 * dt;
      b.m.position.addScaledVector(b.v, dt);
      b.m.rotation.x += b.w.x * dt;
      b.m.rotation.y += b.w.y * dt;
      b.m.rotation.z += b.w.z * dt;
      const k = clamp((b.life - b.t) / 0.25) * Math.min(1, b.t * 12);
      b.m.scale.setScalar(b.s * Math.max(0.001, k));
      if (b.t > b.life) this.scene.remove(b.m);
    }
    this.bits = this.bits.filter((b) => b.t <= b.life);
    const s = this.shake * 0.05;
    this.cam.position.set(Math.sin(this.now * 71) * s, Math.cos(this.now * 83) * s, this.D);
    this.cam.rotation.z = Math.sin(this.now * 57) * s * 0.12;
    if (!this.blind) this.r.render(this.scene, this.cam);
    else this.scene.updateMatrixWorld();
    this.ui.frame?.(this);
  }
  play() {
    if (this.raf || this.film) return;
    let l = performance.now();
    const go = (t) => {
      this.raf = requestAnimationFrame(go);
      this.tick(clamp((t - l) / 1000, 0, 0.05));
      l = t;
    };
    this.raf = requestAnimationFrame(go);
  }
  stop() {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
  }
  size() {
    const w = this.el.clientWidth || innerWidth,
      h = this.el.clientHeight || innerHeight,
      a = w / h;
    this.px = [w, h];
    this.r.setPixelRatio(Math.min(2, devicePixelRatio));
    this.r.setSize(w, h, false);
    this.wide = a > 1.15;
    this.vh = this.wide ? Math.max(6.05 / a, 2.9) : Math.max(3.4 / a, (3.2 * h) / Math.max(160, h - 230));
    this.vw = this.vh * a;
    this.D = this.vh / 2 / Math.tan(Math.PI / 12);
    this.cam.aspect = a;
    this.cam.far = this.D + 20;
    this.cam.updateProjectionMatrix();
    this.cam.position.z = this.D;
    if (this.pack) this.pack.g.scale.setScalar(this.packSize());
    this.ui.size?.(this); // (first: beside() measures the words the way they are laid out now)
    if (["table", "done", "focus", "moving"].includes(this.state))
      this.cards.forEach((c, i) => {
        if (!c.busy) Object.assign(c.at, this.spot(i));
      });
    if (this.focus && this.mid) {
      const z = this.mid.z;
      Object.assign(this.mid, this.near(this.focus));
      for (const m of this.extra || []) {
        m.position.y = this.mid.y;
        m.position.z += this.mid.z - z;
      }
      if (this.state === "focus") Object.assign(this.focus.at, this.mid);
    }
    if (this.state === "inspect" && this.look) {
      Object.assign(this.aim, this.beside());
      if (this.look.follow) Object.assign(this.look.at, this.aim, { ry: 0 });
    }
  }
  packSize() {
    return Math.min((0.74 * this.vh) / PH, (0.78 * this.vw) / PW);
  }
  spot(i) {
    const n = this.cards.length;
    if (this.wide) return { x: (i - (n - 1) / 2) * (CW + 0.15), y: 0.06, z: 0, rz: 0 };
    const row = [
      [-1, 0.5],
      [0, 0.5],
      [1, 0.5],
      [-0.5, -0.5],
      [0.5, -0.5],
    ][i];
    return { x: row[0] * (CW + 0.1), y: row[1] * (CH + 0.32) + 0.17, z: 0, rz: 0 };
  }
  near(c) {
    return this.close(c.card.tier === "legendary" ? 0.8 : 0.74, 0, 0.02);
  }
  // A card from the collection, close up: with its list next to it, or above the words that go with it
  beside() {
    const h = this.px[1];
    if (h <= 480 && this.wide) return this.close(0.8, -0.19 * this.vw, 0);
    if (this.wide && this.look?.card.tier === "legendary") {
      // (never as wide as where its numbers begin)
      return this.close(Math.min(0.8, (0.42 * this.vw * H) / W / this.vh), -0.16 * this.vw, 0);
    }
    const top = this.wide ? 22 : 70, // (the buttons)
      free = h - top - (this.ui.low?.() || 0.24 * h) - 16;
    return this.close(Math.min(0.8, free / h), 0, ((h / 2 - top - free / 2) * this.vh) / h);
  }
  close(frac = 0.76, x = 0, y = 0) {
    const h = Math.min(frac * this.vh, (0.86 * this.vw * H) / W),
      z = this.D - (this.D * CH) / h,
      k = (this.D - z) / this.D;
    return { x: x * k, y: y * k, z };
  } // near enough to fill that much of the view

  // ---- what everything shares
  room() {
    // soft lamps for the foil to mirror
    const s = new T.Scene(),
      g = new T.BoxGeometry(1, 1, 1);
    s.background = new T.Color("#2a211d");
    for (const [p, z, c, i] of [
      [[0, 5, 3], [7, 0.3, 3], "#fff4e6", 5],
      [[-5, 1, 3], [0.3, 5, 2.4], "#ffd9c4", 4],
      [[5, 0, 4], [0.3, 4, 1.2], "#cfe0ff", 5],
      [[1.4, 0.5, 7], [0.5, 5, 0.2], "#ffffff", 3],
      [[0, -5, 2], [8, 0.3, 4], "#5a2a1c", 1],
    ]) {
      const m = new T.Mesh(g, new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(i) }));
      m.position.set(...p);
      m.scale.set(...z);
      s.add(m);
    }
    const pm = new T.PMREMGenerator(this.r);
    this.scene.environment = pm.fromScene(s, 0.03).texture;
    pm.dispose();
  }
  tex(c, srgb) {
    const t = new T.CanvasTexture(c);
    t.anisotropy = this.aniso;
    t.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace;
    return t;
  }
  shared() {
    this.backTex = this.tex(this.cardBack());
    this.plane = new T.PlaneGeometry(CW, CH);
    const r = (R / W) * CW,
      s = new T.Shape(),
      a = CW / 2,
      b = CH / 2;
    s.moveTo(-a + r, -b);
    s.lineTo(a - r, -b);
    s.absarc(a - r, -b + r, r, -Math.PI / 2, 0);
    s.lineTo(a, b - r);
    s.absarc(a - r, b - r, r, 0, Math.PI / 2);
    s.lineTo(-a + r, b);
    s.absarc(-a + r, b - r, r, Math.PI / 2, Math.PI);
    s.lineTo(-a, -b + r);
    s.absarc(-a + r, -b + r, r, Math.PI, Math.PI * 1.5);
    this.rim = new T.ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: false, curveSegments: 10 });
    this.rim.translate(0, 0, -0.006);
    // a shadow, soft
    const c = canvas(256, 256),
      x = c.getContext("2d");
    x.filter = "blur(18px)";
    x.fillStyle = "#000";
    x.beginPath();
    x.roundRect(52, 40, 152, 176, 16);
    x.fill();
    this.shadowTex = this.tex(c);
    const g = canvas(256, 256),
      y = g.getContext("2d"),
      q = y.createRadialGradient(128, 128, 0, 128, 128, 128);
    q.addColorStop(0, "#fff");
    q.addColorStop(0.35, "rgba(255,255,255,.55)");
    q.addColorStop(1, "rgba(255,255,255,0)");
    y.fillStyle = q;
    y.fillRect(0, 0, 256, 256);
    this.haloTex = this.tex(g);
    this.flash = new T.Mesh(
      new T.PlaneGeometry(1, 1),
      new T.MeshBasicMaterial({
        color: "#fff",
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
    );
    this.flash.renderOrder = -5;
    this.flash.visible = false;
    this.scene.add(this.flash);
    // keycaps and stars to throw about
    const cap = new T.Shape();
    cap.moveTo(-0.4, -0.5);
    cap.absarc(0.4, -0.4, 0.1, -Math.PI / 2, 0);
    cap.absarc(0.4, 0.4, 0.1, 0, Math.PI / 2);
    cap.absarc(-0.4, 0.4, 0.1, Math.PI / 2, Math.PI);
    cap.absarc(-0.4, -0.4, 0.1, Math.PI, Math.PI * 1.5);
    const st = new T.Shape();
    for (let i = 0; i < 10; i++) {
      const a2 = (i * Math.PI) / 5 + Math.PI / 2,
        l = i % 2 ? 0.3 : 0.6;
      st[i ? "lineTo" : "moveTo"](Math.cos(a2) * l, Math.sin(a2) * l);
    }
    st.closePath();
    const ex = (sh, d, o) => {
      const g2 = new T.ExtrudeGeometry(sh, {
        depth: d,
        bevelEnabled: o > 0,
        bevelSize: o,
        bevelThickness: o,
        bevelSegments: 2,
        curveSegments: 5,
      });
      g2.translate(0, 0, -d / 2);
      return g2;
    };
    this.capG = ex(cap, 0.34, 0);
    this.capO = ex(cap, 0.34, 0.07);
    this.starG = ex(st, 0.2, 0);
    this.starO = ex(st, 0.2, 0.08);
    this.inkM = new T.MeshBasicMaterial({ color: INK, side: T.BackSide });
    this.letters = {};
    for (const k of "QWER") {
      const c2 = canvas(128, 128),
        z = c2.getContext("2d");
      z.fillStyle = k === "R" ? "#f26a4b" : "#fff";
      z.fillRect(0, 0, 128, 128);
      z.font = "700 92px Rajdhani";
      z.textAlign = "center";
      z.textBaseline = "middle";
      z.fillStyle = INK;
      z.fillText(k, 64, 70);
      const t = this.tex(c2, true);
      t.offset.set(0.5, 0.5);
      this.letters[k] = new T.MeshBasicMaterial({ map: t });
    }
    this.sideM = new T.MeshBasicMaterial({ color: "#c9ccd8" });
  }
  throwBits(p, n, tier, power = 1) {
    for (let i = 0; i < n; i++) {
      const cap = i % 2 === 0,
        g = new T.Group(),
        k = "RQWE"[((i / 2) | 0) % 4];
      if (cap) g.add(new T.Mesh(this.capG, [this.letters[k], this.sideM]), new T.Mesh(this.capO, this.inkM));
      else
        g.add(
          new T.Mesh(this.starG, new T.MeshBasicMaterial({ color: i % 4 === 1 ? TIERS[tier].edge : "#fff6dc" })),
          new T.Mesh(this.starO, this.inkM),
        );
      const a = (i / n) * TAU + 0.6 * Math.sin(i * 7.1),
        v = (2.1 + 1.5 * Math.abs(Math.sin(i * 3.3))) * power;
      g.position.set(p.x + Math.cos(a) * 0.35, p.y + Math.sin(a) * 0.5, p.z - 0.1);
      g.scale.setScalar(0.001);
      this.scene.add(g);
      this.bits.push({
        m: g,
        t: 0,
        life: 1.3 + 0.6 * Math.abs(Math.sin(i * 1.9)),
        s: (cap ? 0.15 : 0.13) * (0.8 + 0.5 * Math.abs(Math.sin(i * 5.7))) * Math.sqrt(power),
        v: new T.Vector3(Math.cos(a) * v, Math.sin(a) * v + 1.5, 0.6 + 1.1 * Math.sin(i * 2.2)),
        w: new T.Vector3(5 * Math.sin(i * 1.3), 5 * Math.cos(i * 2.1), 4 * Math.sin(i * 4.4)),
      });
    }
  }
  cardBack() {
    const c = canvas(W, H),
      x = c.getContext("2d"),
      o = new Path2D();
    o.roundRect(0, 0, W, H, R);
    fill(x, o, "#f3e8d3");
    x.save();
    const w = new Path2D();
    w.roundRect(B, B, W - B * 2, H - B * 2, R - 14);
    x.clip(w);
    x.fillStyle = "#f26a4b";
    x.fillRect(0, 0, W, H);
    x.fillStyle = "#e5583a";
    for (let i = 0; i < 20; i++) {
      const a = (i * TAU) / 20 + 0.08,
        d = TAU / 80;
      x.beginPath();
      x.moveTo(W / 2, H / 2);
      x.lineTo(W / 2 + Math.cos(a - d) * 900, H / 2 + Math.sin(a - d) * 900);
      x.lineTo(W / 2 + Math.cos(a + d) * 900, H / 2 + Math.sin(a + d) * 900);
      x.fill();
    }
    x.fillStyle = "#c9452b";
    for (let j = 0; j < 90; j++)
      for (let i = 0; i < 34; i++) {
        const px = i * 24 + (j % 2) * 12,
          py = j * 12,
          d = Math.hypot(px - W / 2, (py - H / 2) * 0.8),
          r = 8.5 * clamp((d - 270) / 300);
        if (r > 0.8) {
          x.beginPath();
          x.arc(px, py, r, 0, TAU);
          x.fill();
        }
      }
    x.restore();
    line(x, w, 8);
    const b = new Path2D();
    for (let i = 0; i < 40; i++) {
      const a = (i * TAU) / 40,
        r = i % 2 ? 236 : 284;
      b[i ? "lineTo" : "moveTo"](W / 2 + Math.cos(a) * r, H / 2 + Math.sin(a) * r);
    }
    b.closePath();
    ink(x, b, "#fff3dc", 8);
    x.save();
    x.translate(W / 2, H / 2);
    x.rotate(-0.1);
    const k = (dy, c2) => {
      const p = new Path2D();
      p.roundRect(-116, -122 + dy, 232, 220, 40);
      ink(x, p, c2, 9);
    };
    k(34, "#c9ccd8");
    k(0, "#fff");
    x.font = "700 236px Rajdhani";
    x.textAlign = "center";
    x.textBaseline = "middle";
    x.fillStyle = INK;
    x.fillText("R", 2, 2);
    x.restore();
    for (const s of [1, -1]) {
      x.save();
      x.translate(W / 2, H / 2);
      x.scale(s, s);
      x.font = "800 42px Sora";
      x.letterSpacing = "-1px";
      x.textAlign = "center";
      x.lineJoin = "round";
      x.lineWidth = 14;
      x.strokeStyle = INK;
      x.strokeText("junhots", 0, H / 2 - 74);
      x.fillStyle = "#fff3dc";
      x.fillText("junhots", 0, H / 2 - 74);
      x.restore();
    }
    return c;
  }

  // ---- one card
  makeCard(card, big) {
    const q = big ? 1.5 : 1,
      k2 = Cards.kind(card),
      L = (f) => {
        const c = canvas(W * q, H * q),
          x = c.getContext("2d");
        x.scale(q, q);
        f(x);
        return c;
      };
    const toon = Cards.make(card, Cards.PLACE[k2][0] * q);
    Cards.run(toon, 2);
    const back = this.tex(L((x) => Cards.scene[card.art](x, card))),
      front = this.tex(
        L((x) => {
          const p = new Path2D();
          p.roundRect(0, 0, W, H, R);
          p.roundRect(B, B, W - B * 2, H - B * 2, R - 14);
          x.fillStyle = TIERS[card.tier].edge;
          x.fill(p, "evenodd");
          Cards.drawFront(x, card);
        }),
      );
    const hc = canvas(W * q, H * q),
      hx = hc.getContext("2d");
    hx.scale(q, q);
    const hero = this.tex(hc);
    const m = new T.ShaderMaterial({
      transparent: true,
      uniforms: {
        back: { value: back },
        hero: { value: hero },
        front: { value: front },
        lit: { value: 1 },
        tier: { value: ["common", "rare", "epic", "legendary"].indexOf(card.tier) },
        edge: { value: new T.Color().setStyle(TIERS[card.tier].edge, T.LinearSRGBColorSpace) },
        sweep: { value: -1 },
        pop: { value: k2 === "plain" ? 2 : 1 - Cards.deskY(k2) / H },
        time: { value: 0 },
        clip: { value: (this.blank ??= new T.DataTexture(new Uint8Array(4), 1, 1)) },
        show: { value: 0 },
      },
      vertexShader: VERT,
      fragmentShader: FRONT,
    });
    const bm = new T.ShaderMaterial({
      transparent: true,
      uniforms: { map: { value: this.backTex }, lit: m.uniforms.lit },
      vertexShader: VERT,
      fragmentShader: BACK,
    });
    const g = new T.Group(),
      body = new T.Group(),
      f = new T.Mesh(this.plane, m),
      k = new T.Mesh(this.plane, bm);
    f.position.z = 0.0075;
    k.position.z = -0.0075;
    k.rotation.y = Math.PI;
    const rimM = new T.MeshBasicMaterial({ color: "#e9dcc2" });
    body.add(new T.Mesh(this.rim, rimM), f, k);
    g.add(body);
    const sh = new T.Mesh(
      (this.shG ??= new T.PlaneGeometry(CW * 1.68, CH * 1.45)),
      new T.MeshBasicMaterial({ map: this.shadowTex, transparent: true, opacity: 0.5, depthWrite: false }),
    );
    sh.position.set(0.03, -0.07, -0.12);
    sh.renderOrder = -1;
    g.add(sh);
    const c = {
      card,
      toon,
      hx,
      hero,
      m,
      rimM,
      g,
      body,
      sh,
      f,
      k,
      at: { x: 0, y: 0, z: 0, rx: 0, ry: Math.PI, rz: 0, s: 1 },
      hov: 0,
      tx: 0,
      ty: 0,
      live: false,
      up: false,
      kick: 0,
      lit: 1,
      tl: 0,
      fresh: true,
      show: 0,
    };
    if (card.clip) this.load(c);
    f.userData.c = k.userData.c = c;
    this.paint(c);
    this.scene.add(g);
    return c;
  }
  // ---- the clip: a card can hold a piece of the stream, and plays it in place of the drawing
  load(c) {
    // fetched whole (about 1 MB), so it never stops halfway and an iPhone plays it too
    c.cut = new AbortController();
    c.ready = fetch(`/clips/${c.card.id}.mp4`, { signal: c.cut.signal })
      .then((r) => (r.ok ? r.blob() : Promise.reject()))
      .then(
        (b) =>
          new Promise((ok, no) => {
            if (c.gone) return no();
            const v = (c.video = document.createElement("video"));
            Object.assign(v, { muted: true, loop: true, playsInline: true, preload: "auto" });
            v.addEventListener("loadeddata", () => ok(true), { once: true });
            v.addEventListener("error", no, { once: true });
            v.src = c.url = URL.createObjectURL(b);
            v.load();
          }),
      )
      .catch(() => (c.video = null)); // no clip, no harm: the drawing stays
  }
  async roll(c, yes) {
    c.roll = yes;
    if (!(await c.ready) || c.gone || c.roll !== yes) return false;
    const v = c.video;
    if (yes) {
      while (document.hidden)
        await new Promise((ok) => document.addEventListener("visibilitychange", ok, { once: true }));
      if (c.gone || c.roll !== yes) return false;
      if (!c.reel) {
        c.reel = new T.VideoTexture(v);
        c.reel.colorSpace = T.NoColorSpace;
        c.m.uniforms.clip.value = c.reel;
      }
      if (!c.show) v.currentTime = 0;
      v.loop = this.state === "inspect" || !!c.again;
      v.muted = !this.loud;
      // a phone may refuse sound that nobody just tapped for
      await v.play().catch((e) => {
        if (v.muted || e.name !== "NotAllowedError") return;
        v.muted = true;
        this.loud = false;
        this.ui.quiet?.();
        return v.play().catch(() => 0);
      });
      if (c.gone || c.roll !== yes || v.paused) return false;
    }
    c.want = yes ? 1 : 0;
    this.ui.clip?.(c, yes);
    return true;
  }
  swap(c) {
    // a tap: from the clip to the drawing and back
    if (c.roll) {
      this.roll(c, false);
      this.act(c, true);
    } else this.roll(c, true);
  }
  hear(yes) {
    this.loud = yes;
    for (const c of this.cards) if (c.video) c.video.muted = !yes;
  }
  paint(c) {
    c.toon.draw();
    c.hx.clearRect(0, 0, W, H);
    Cards.drawHero(c.hx, c.toon, Cards.kind(c.card));
    c.hero.needsUpdate = true;
  }
  act(c, whole) {
    // he does his thing. First time he stops at the moment that is printed on the card
    const a = c.card;
    if (a.act === "wait") {
      c.toon.play("wait");
      c.toon.sc.t = a.skip;
    } else if (a.act === "roar") {
      c.toon.press("r");
      setTimeout(() => {}, 0);
    } else Cards.act(c.toon, a);
    if (!["mic", "flip", "wait"].includes(a.act)) {
      c.toon.release("r");
      if (a.act === "slam" || a.act === "roar" || !a.act) {
        c.toon.press("r");
        c.let = 0.3;
      }
    }
    c.live = true;
    c.tl = 0;
    c.acc = 0;
    c.end = whole || a.act === "wait" || a.act === "roar" ? 6 : a.at || 1.2;
    c.thump =
      a.act === "flip" ? 0.62 : a.act === "mic" ? 1.72 : ["slam", "roar", undefined].includes(a.act) ? 0.05 : 0.02;
  }
  cardTick(c, dt) {
    if (c.show !== (c.want ?? 0)) {
      c.show = this.calm ? c.want : c.want ? Math.min(1, c.show + dt / 0.6) : Math.max(0, c.show - dt / 0.35);
      c.m.uniforms.show.value = c.show;
      if (c.show === 1) c.live = false;
      if (!c.show) c.video.pause();
    }
    if (c.live) {
      const was = c.tl;
      c.tl += dt;
      if (c.let && c.tl > c.let) {
        c.toon.release("r");
        c.let = 0;
      }
      if (was < c.thump && c.tl >= c.thump && !c.mute) {
        c.kick = 1;
        this.sound("slam");
        if (c.card.tier === "legendary") this.shake = Math.max(this.shake, 1.2);
      }
      if (c.tl >= c.end) c.live = false;
      else if ((c.acc += dt) >= (this.lively > 1 ? 1 / 31 : 0)) {
        c.toon.step(Math.min(c.acc, 0.05));
        c.acc = 0;
        this.paint(c);
      }
    }
    c.kick *= Math.exp(-dt * 13);
    const a = c.at,
      tl = c.follow || 0;
    const hv = c.hover ? 1 : 0;
    c.hov += (hv - c.hov) * (1 - Math.exp(-dt * 14));
    const p = this.local(c),
      k = 1 - Math.exp(-dt * 10);
    c.tx += ((c.hover || tl ? clamp(p.x, -1, 1) : 0) - c.tx) * k;
    c.ty += ((c.hover || tl ? clamp(p.y, -1, 1) : 0) - c.ty) * k;
    const t = mix(0.2, 0.19, tl),
      idle = tl * (c.card ? 1 : 0),
      bob = idle * (1 - Math.min(1, Math.hypot(this.ptr.x, this.ptr.y) * 0));
    c.g.position.set(a.x, a.y + c.hov * 0.05 - c.kick * 0.03, a.z + c.hov * 0.22 - c.kick * 0.12);
    c.g.rotation.z = a.rz;
    const ld = c.land !== undefined ? clamp(1 - (this.now - c.land) / 0.22) : 0,
      sq = 0.035 * Math.sin(ld * Math.PI);
    c.g.scale.set(a.s * (1 + sq), a.s * (1 - sq), a.s);
    c.body.rotation.set(
      a.rx - c.ty * t + bob * 0.05 * Math.sin(this.now * 0.9),
      a.ry + c.tx * t * (Math.cos(a.ry) > 0 ? 1 : 1) + bob * 0.09 * Math.sin(this.now * 0.7 + 1),
      c.kick * 0.02 * Math.sin(this.now * 60),
    );
    const flat = Math.abs(Math.cos(c.body.rotation.y));
    c.sh.scale.set(0.25 + 0.75 * flat, 1, 1);
    c.sh.material.opacity = 0.5 * c.lit * (c.nosh ? 0 : 1);
    c.m.uniforms.lit.value = c.lit;
    c.m.uniforms.time.value = this.now;
    c.rimM.color.set("#e9dcc2").multiplyScalar(0.25 + 0.75 * c.lit * c.lit);
  }
  local(c) {
    const v = new T.Vector3(c.at.x, c.at.y, c.at.z).project(this.cam),
      k = this.D / (this.D - c.at.z),
      hw = (CW * k) / this.vw,
      hh = (CH * k) / this.vh;
    return { x: (this.soft.x - v.x) / hw, y: (this.soft.y - v.y) / hh };
  }
  to(c, o, dur, ease = E.io, delay = 0, arc = 0) {
    const f = {};
    let s = false;
    return this.tween(
      dur,
      (k, r) => {
        if (!s) {
          s = true;
          for (const n in o) f[n] = c.at[n];
        }
        for (const n in o) c.at[n] = mix(f[n], o[n], k);
        if (arc) c.at.z += arc * Math.sin(Math.PI * r);
      },
      ease,
      delay,
    );
  }
  drop(c) {
    this.scene.remove(c.g);
    for (const u of ["back", "hero", "front"]) c.m.uniforms[u].value.dispose();
    c.m.dispose();
    c.gone = true;
    c.cut?.abort();
    c.reel?.dispose();
    if (c.video) {
      c.video.pause();
      c.video.removeAttribute("src");
      c.video.load();
      URL.revokeObjectURL(c.url);
    }
  }

  // ---- the comic burst behind a good card
  burstArt(tier) {
    const had = (this.arts ??= {})[tier];
    if (had) return had;
    const t = TIERS[tier],
      c = canvas(1024, 1024),
      x = c.getContext("2d");
    x.translate(512, 512);
    for (let i = 0; i < 24; i++) {
      const a = (i * TAU) / 24,
        d = TAU / 24 / (i % 2 ? 5 : 3.1),
        r = 500 - (i % 3) * 46;
      const g = x.createRadialGradient(0, 0, 120, 0, 0, r);
      g.addColorStop(0, t.edge);
      g.addColorStop(0.62, t.edge);
      g.addColorStop(1, t.edge + "00");
      x.fillStyle = g;
      x.beginPath();
      x.moveTo(0, 0);
      x.lineTo(Math.cos(a - d) * r, Math.sin(a - d) * r);
      x.lineTo(Math.cos(a + d) * r, Math.sin(a + d) * r);
      x.fill();
    }
    const c2 = canvas(1024, 1024),
      y = c2.getContext("2d");
    y.translate(512, 512);
    const sp = (r0, r1, n, o) => {
      const q = new Path2D();
      for (let i = 0; i < n * 2; i++) {
        const a = (i * Math.PI) / n + o,
          r = i % 2 ? r0 : r1 * (1 - 0.13 * Math.abs(Math.sin(i * 2.9)));
        q[i ? "lineTo" : "moveTo"](Math.cos(a) * r, Math.sin(a) * r * 1.0);
      }
      q.closePath();
      return q;
    };
    ink(y, sp(330, 478, 17, 0.1), t.edge, 9);
    fill(y, sp(300, 420, 17, 0.1), "#fff6dc");
    y.save();
    y.clip(sp(300, 420, 17, 0.1));
    y.fillStyle = t.edge;
    for (let j = -40; j < 40; j++)
      for (let i = -22; i < 22; i++) {
        const px = i * 24 + (j & 1) * 12,
          py = j * 12,
          d = Math.hypot(px, py),
          r = 8 * clamp((380 - d) / 200);
        if (r > 0.8) {
          y.globalAlpha = 0.55;
          y.beginPath();
          y.arc(px, py, r, 0, TAU);
          y.fill();
        }
      }
    y.restore();
    const a = (this.arts[tier] = [this.tex(c, true), this.tex(c2, true)]);
    a.forEach((x2) => this.r.initTexture(x2));
    return a;
  }
  burst(tier, p, z, size) {
    const [a, b] = this.burstArt(tier),
      g = (this.unit ??= new T.PlaneGeometry(1, 1)),
      rays = new T.Mesh(g, new T.MeshBasicMaterial({ map: a, transparent: true, depthWrite: false, opacity: 0.95 })),
      pow = new T.Mesh(g, new T.MeshBasicMaterial({ map: b, transparent: true, depthWrite: false }));
    (this.extra ??= []).push(rays, pow);
    for (const [m, o] of [
      [rays, 0],
      [pow, 1],
    ]) {
      m.position.set(p.x, p.y, z - 0.35 + o * 0.04);
      m.renderOrder = -4 + o;
      m.scale.setScalar(0.001);
      this.scene.add(m);
    }
    const big = size * 1.75;
    this.tween(0.5, (k) => rays.scale.setScalar(Math.max(0.001, k * big * 1.75)), E.out5);
    this.tween(0.42, (k) => pow.scale.setScalar(Math.max(0.001, k * big)), E.back);
    this.tween(
      9,
      (k, r) => {
        rays.rotation.z = r * 1.1;
        pow.rotation.z = -0.12 + 0.1 * Math.sin(r * 9);
      },
      E.line,
    );
    return async () => {
      await this.tween(
        0.28,
        (k) => {
          rays.material.opacity = 0.9 * (1 - k);
          pow.scale.setScalar(Math.max(0.001, big * (1 - k)));
        },
        E.in,
      );
      this.scene.remove(rays, pow);
    };
  }

  // ---- the pack
  packArt() {
    const w = 1024,
      h = Math.round((w * PH) / PW),
      c = canvas(w, h),
      x = c.getContext("2d"),
      toon = new window.Toon(canvas(900, 744), "random", "big");
    toon.hi = 9;
    toon.mouse = [0.6, 0.4];
    toon.draw();
    toon.play("wait");
    toon.sc.t = 68;
    for (let i = 0; i < 480; i++) {
      toon.step(1 / 240);
      if (i % 8 === 0) toon.draw();
    }
    const base = canvas(w, h),
      b = base.getContext("2d");
    b.fillStyle = "#f26a4b";
    b.fillRect(0, 0, w, h);
    b.fillStyle = "#e4563a";
    for (let i = 0; i < 22; i++) {
      const a = (i * TAU) / 22,
        d = TAU / 88;
      b.beginPath();
      b.moveTo(w / 2, 800);
      b.lineTo(w / 2 + Math.cos(a - d) * 1400, 800 + Math.sin(a - d) * 1400);
      b.lineTo(w / 2 + Math.cos(a + d) * 1400, 800 + Math.sin(a + d) * 1400);
      b.fill();
    }
    b.fillStyle = "#c9432a";
    for (let j = 0; j < 140; j++)
      for (let i = 0; i < 44; i++) {
        const px = i * 26 + (j % 2) * 13,
          py = j * 13,
          r = 9.5 * Math.max(clamp((py - 1020) / 520), clamp((330 - py) / 330));
        if (r > 0.8) {
          b.beginPath();
          b.arc(px, py, r, 0, TAU);
          b.fill();
        }
      }
    const s = new Path2D();
    for (let i = 0; i < 44; i++) {
      const a = (i * TAU) / 44,
        r = i % 2 ? 392 : 486;
      s[i ? "lineTo" : "moveTo"](w / 2 + Math.cos(a) * r, 800 + Math.sin(a) * r);
    }
    s.closePath();
    ink(b, s, "#fff3dc", 11);
    const txt = (t, z, y, col, lw, ls = 0) => {
      b.font = `800 ${z}px Sora`;
      b.textAlign = "center";
      b.textBaseline = "alphabetic";
      b.letterSpacing = ls + "px";
      b.lineJoin = "round";
      b.lineWidth = lw;
      b.strokeStyle = INK;
      b.strokeText(t, w / 2, y + 7);
      b.strokeText(t, w / 2, y);
      b.fillStyle = col;
      b.fillText(t, w / 2, y);
    };
    txt("junhots", 176, 412, "#fff", 42, -6);
    txt("Trading cards", 78, 1292, "#fff3dc", 26, -2);
    b.font = "600 40px Geist";
    b.letterSpacing = "0px";
    b.fillStyle = "#fff3dc";
    b.fillText("5 cards inside", w / 2, 1364);
    // the seals: pressed lines
    for (const [y0, y1] of [
      [0, 118],
      [h - 118, h],
    ]) {
      b.fillStyle = "#d84e33";
      b.fillRect(0, y0, w, y1 - y0);
      for (let i = 0; i < w; i += 16) {
        b.fillStyle = "rgba(255,214,196,.30)";
        b.fillRect(i, y0, 6, y1 - y0);
        b.fillStyle = "rgba(90,18,6,.26)";
        b.fillRect(i + 8, y0, 6, y1 - y0);
      }
    }
    const P2 = { c, x, base, toon, w, h };
    this.packPaint(P2);
    return P2;
  }
  packPaint(p) {
    p.x.drawImage(p.base, 0, 0);
    p.toon.draw();
    p.x.save();
    p.x.transform(1.56, -1.56 * 0.179, 0, 1.56, 26, 520);
    p.x.drawImage(p.toon.c, 0, 0, 612, 506);
    p.x.restore();
  }
  makePack() {
    const art = (this.packA ??= this.packArt()),
      tex = this.tex(art.c, true),
      g = new T.Group(),
      hw = PW / 2,
      hh = PH / 2,
      NX = 110;
    const jag = (x) => TEAR + 0.012 * Math.sin(x * 61) + 0.01 * Math.sin(x * 143 + 1) + 0.006 * Math.sin(x * 307 + 2);
    const puff = (x, y) => {
      const ax = Math.abs(x / hw),
        ay = clamp((hh - 0.125 - Math.abs(y)) / 0.34);
      return 0.085 * (1 - ax ** 2.6) ** 0.7 * Math.sin((ay * Math.PI) / 2) ** 0.8;
    };
    const crease = (x, y) => {
      const e = hh - 0.125 - Math.abs(y),
        a = e < 0 ? 0 : Math.exp(-e / 0.17) * Math.min(1, e * 30),
        s = Math.exp(-(hw - Math.abs(x)) / 0.1);
      return (
        0.011 * a * Math.sin(x * 37 + Math.sin(x * 11) * 2 + y * 3) +
        0.007 * s * Math.sin(y * 21 + Math.sin(y * 9) * 2) +
        0.0022 * Math.sin(x * 13 + y * 19) * Math.sin(y * 11 - x * 7)
      );
    };
    const sheet = (y0, y1, ny, sign) => {
      // one side of the pack, between two heights
      const pos = [],
        uv = [],
        idx = [];
      for (let j = 0; j <= ny; j++)
        for (let i = 0; i <= NX; i++) {
          const x = mix(-hw, hw, i / NX),
            a = y0(x),
            b = y1(x),
            y = mix(a, b, j / ny);
          pos.push(x, y, sign * Math.max(0.0035, puff(x, y) + crease(x, y) + 0.004));
          uv.push((x + hw) / PW, (y + hh) / PH);
        }
      for (let j = 0; j < ny; j++)
        for (let i = 0; i < NX; i++) {
          const a = j * (NX + 1) + i,
            b = a + 1,
            c = a + NX + 1,
            d = c + 1;
          sign > 0 ? idx.push(a, b, d, a, d, c) : idx.push(a, d, b, a, c, d);
        }
      const q = new T.BufferGeometry();
      q.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
      q.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
      q.setIndex(idx);
      q.computeVertexNormals();
      q.userData.base = Float32Array.from(pos);
      return q;
    };
    const saw = (s) => (x) => s * (hh - 0.013 * Math.abs(((((x * 26) % 1) + 1) % 1) - 0.5) * 2);
    const mat = new T.MeshPhysicalMaterial({
      map: tex,
      metalness: 0.12,
      roughness: 0.34,
      clearcoat: 0.8,
      clearcoatRoughness: 0.2,
      envMapIntensity: 0.85,
      emissive: "#fff",
      emissiveMap: tex,
      emissiveIntensity: 0.56,
    });
    const inside = new T.MeshStandardMaterial({
      color: "#d9d4cf",
      metalness: 0.7,
      roughness: 0.38,
      side: T.BackSide,
      envMapIntensity: 0.8,
    });
    const bm = new T.MeshPhysicalMaterial({
      color: "#e4563a",
      metalness: 0.15,
      roughness: 0.34,
      clearcoat: 0.6,
      envMapIntensity: 1.1,
    });
    const add = (q, m, o) => {
      const k = new T.Mesh(q, m);
      k.renderOrder = o;
      g.add(k);
      return k;
    };
    const front = sheet(saw(-1), jag, 130, 1),
      rear = sheet(saw(-1), jag, 60, -1),
      s1 = sheet(jag, saw(1), 22, 1),
      s2 = sheet(jag, saw(1), 22, -1);
    add(rear, bm, 0);
    add(rear, inside, 0);
    const F = add(front, mat, 2);
    add(front, inside, 2);
    F.userData.pack = 1;
    const strip = new T.Group();
    for (const [q, m] of [
      [s1, mat],
      [s1, inside],
      [s2, bm],
      [s2, inside],
    ]) {
      const k = new T.Mesh(q, m);
      k.renderOrder = 3;
      strip.add(k);
    }
    g.add(strip);
    const halo = new T.Mesh(
      new T.PlaneGeometry(1, 1),
      new T.MeshBasicMaterial({
        map: this.haloTex,
        color: "#fff",
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
    );
    halo.position.set(0, TEAR, -0.02);
    halo.renderOrder = 1;
    g.add(halo);
    const rc = canvas(1024, 640),
      rx = rc.getContext("2d");
    for (let i = 0; i < 13; i++) {
      const a = -Math.PI / 2 + (i - 6) * 0.2,
        d = 0.034 + 0.022 * (i % 2),
        l = 620 - 46 * Math.abs(i - 6) - 60 * (i % 2),
        ox = 512 + (i - 6) * 34,
        q = rx.createLinearGradient(ox, 640, ox + Math.cos(a) * l, 640 + Math.sin(a) * l);
      q.addColorStop(0, "#fff");
      q.addColorStop(0.25, "rgba(255,255,255,.85)");
      q.addColorStop(1, "rgba(255,255,255,0)");
      rx.fillStyle = q;
      rx.beginPath();
      rx.moveTo(ox - 14, 640);
      rx.lineTo(ox + Math.cos(a - d) * l, 640 + Math.sin(a - d) * l);
      rx.lineTo(ox + Math.cos(a + d) * l, 640 + Math.sin(a + d) * l);
      rx.lineTo(ox + 14, 640);
      rx.fill();
    }
    const rg = new T.PlaneGeometry(1.9, 1.19);
    rg.translate(0, 0.595, 0);
    const rays = new T.Mesh(
      rg,
      new T.MeshBasicMaterial({ map: this.tex(rc), transparent: true, opacity: 0, depthWrite: false }),
    );
    rays.position.set(0, TEAR - 0.05, -0.14);
    rays.renderOrder = -1;
    g.add(rays);
    const sh = new T.Mesh(
      new T.PlaneGeometry(PW * 1.75, PH * 1.5),
      new T.MeshBasicMaterial({ map: this.shadowTex, transparent: true, opacity: 0.55, depthWrite: false }),
    );
    sh.position.set(0.05, -0.1, -0.35);
    sh.renderOrder = -2;
    g.add(sh);
    this.pack = {
      g,
      art,
      tex,
      strip,
      s: [s1, s2],
      halo,
      rays,
      sh,
      p: 0,
      shown: -1,
      y: 0,
      ry: 0,
      rz: 0,
      rx: 0,
      jit: 0,
      live: true,
      acc: 0,
    };
    g.scale.setScalar(this.packSize());
    this.scene.add(g);
  }
  tear(p) {
    // the strip comes off from the left to where the hand is
    const k = this.pack;
    if (p === k.shown) return;
    k.shown = p;
    const X = mix(-PW / 2 - 0.02, PW / 2 + 0.03, p);
    for (const q of k.s) {
      const b = q.userData.base,
        a = q.attributes.position;
      for (let i = 0; i < a.count; i++) {
        const x = b[i * 3],
          y = b[i * 3 + 1],
          z = b[i * 3 + 2],
          d = X - x;
        if (d <= 0) {
          a.setXYZ(i, x, y, z);
          continue;
        }
        const r = 0.2,
          th = Math.min(d / r, 2.5),
          rest = Math.max(0, d - 2.5 * r),
          lift = 0.2 * d * d + 0.04 * clamp(d * 12);
        a.setXYZ(
          i,
          X - r * Math.sin(th) - rest * Math.cos(2.5) * 1,
          y + lift,
          z + r * (1 - Math.cos(th)) + rest * Math.sin(2.5),
        );
      }
      a.needsUpdate = true;
      q.computeVertexNormals();
    }
  }
  packTick(dt) {
    const k = this.pack;
    k.jit *= Math.exp(-dt * 12);
    const f = k.free ? 0 : 1,
      s = this.soft;
    k.g.position.set(k.x || 0, k.y + 0.02 * f * Math.sin(this.now * 1.3), k.z || 0);
    k.g.rotation.set(
      k.rx - s.y * 0.16 * f + k.jit * 0.03 * Math.sin(this.now * 70),
      k.ry + s.x * 0.3 * f + 0.05 * f * Math.sin(this.now * 0.8),
      k.rz + k.jit * 0.025 * Math.sin(this.now * 90),
    );
    this.tear(k.p);
    k.halo.material.opacity = clamp(k.p * 1.2) * 0.95 * (k.glow ?? 1);
    k.halo.position.x = mix(-PW / 2, 0, k.p);
    k.halo.scale.set(0.3 + 1.1 * k.p, 0.16 + 0.26 * k.p, 1);
    k.rays.material.opacity = clamp(k.p * 1.3) * (k.glow ?? 1) * (0.86 + 0.1 * Math.sin(this.now * 9));
    k.rays.scale.set(0.12 + 0.88 * k.p, 0.25 + 0.75 * k.p, 1);
    k.rays.position.x = k.halo.position.x;
    k.acc += dt;
    if (k.live && k.acc > 1 / 30) {
      k.art.toon.step(Math.min(0.05, k.acc));
      k.acc = 0;
      this.packPaint(k.art);
      k.tex.needsUpdate = true;
    }
  }
  clear() {
    this.turn = null;
    this.flipping = false;
    for (const c of this.cards) this.drop(c);
    this.cards = [];
    if (this.pack) this.dropPack();
    for (const b of this.bits) this.scene.remove(b.m);
    this.bits = [];
    this.tw = [];
    this.focus = null;
    this.endBurst?.();
    this.endBurst = null;
    for (const m of this.extra || []) this.scene.remove(m);
    this.extra = [];
    this.flash.visible = false;
    this.shake = 0;
    this.r.render(this.scene, this.cam);
  }

  dropPack() {
    const k = this.pack;
    this.pack = null;
    this.scene.remove(k.g);
    k.g.traverse((o) => {
      if (o.isMesh) {
        o.geometry.dispose();
        for (const n of ["map", "emissiveMap"])
          if (o.material[n] && ![this.haloTex, this.shadowTex].includes(o.material[n])) o.material[n].dispose();
        o.material.dispose();
      }
    });
  }

  // ---- opening a pack
  cool() {
    for (const c of this.pre?.cards || []) this.drop(c);
    this.pre = null;
  }
  warm(list) {
    // the next pack is made ready while nobody waits for it, one card at a time
    const key = list.map((c) => c.id).join();
    if (this.pre?.key === key) return this.pre.p;
    this.cool();
    const pre = (this.pre = { key, cards: [] }),
      rest = () =>
        new Promise((ok) =>
          this.hurry
            ? requestAnimationFrame(ok)
            : window.requestIdleCallback
              ? requestIdleCallback(ok, { timeout: 400 })
              : requestAnimationFrame(ok),
        );
    return (pre.p = (async () => {
      for (const c of list) {
        await rest();
        if (this.pre !== pre) return;
        const k = this.makeCard(c, c.tier === "epic" || c.tier === "legendary");
        this.scene.remove(k.g);
        for (const n of ["back", "hero", "front"]) this.r.initTexture(k.m.uniforms[n].value);
        if (!pre.cards.length) this.r.compile(k.g, this.cam, this.scene);
        pre.cards.push(k);
      }
      await rest();
      if (this.pre !== pre) return;
      if (!this.packA) {
        this.packA = this.packArt();
        await rest();
      }
      for (const c of list) if (c.tier !== "common") this.burstArt(c.tier);
    })());
  }
  async open(list) {
    this.clear();
    this.set("arrive");
    this.list = list;
    const best = ["legendary", "epic", "rare", "common"].find((t) => list.some((c) => c.tier === t));
    this.best = best;
    const turn = (this.turn = {});
    this.hurry = true;
    await this.warm(list);
    this.hurry = false;
    if (this.turn !== turn) return; // closed while it was still being made
    this.cards = this.pre.cards;
    this.pre = null;
    for (const k of this.cards) {
      k.g.visible = false;
      this.scene.add(k.g);
    }
    this.packA.toon.play("wait");
    this.packA.toon.sc.t = 70;
    this.makePack();
    this.r.initTexture(this.pack.tex);
    this.r.compile(this.scene, this.cam);
    this.pack.halo.material.color.set(TIERS[best].edge);
    this.pack.rays.material.color.set(TIERS[best].edge);
    if (this.calm) {
      this.pack.g.visible = false;
      this.cards.forEach((c, i) => {
        c.g.visible = true;
        Object.assign(c.at, this.spot(i), { ry: 0 });
        c.up = true;
        this.ui.up?.(c, i);
        this.act(c);
        c.mute = true;
        c.toon.step(c.card.at || 0.5);
        this.paint(c);
        c.live = false;
      });
      return this.set("done");
    }
    const k = this.pack;
    k.y = this.vh;
    k.rz = -0.5;
    k.ry = -1.2;
    k.free = false;
    await Promise.all([
      this.tween(
        0.62,
        (e) => {
          k.y = mix(this.vh, -0.02, e);
        },
        E.in,
      ),
      this.tween(
        0.62,
        (e) => {
          k.rz = mix(-0.5, 0.05, e);
          k.ry = mix(-1.2, 0, e);
        },
        E.out,
      ),
    ]);
    this.sound("drop");
    this.shake = 0.7;
    this.tween(
      0.45,
      (e, r) => {
        const s0 = this.packSize(),
          b = Math.exp(-r * 5) * Math.cos(r * 17);
        k.g.scale.set(s0 * (1 + 0.09 * b), s0 * (1 - 0.09 * b), s0);
        k.rz = 0.05 * (1 - e);
      },
      E.line,
    );
    await this.wait(0.2);
    this.set("pack");
  }
  async finish() {
    // the strip is off: out come the cards
    if (this.state !== "pack" || this.pack.done) return;
    const k = this.pack;
    k.done = true;
    this.drag = null;
    const p0 = k.p;
    if (p0 < 1) {
      let n = 0;
      await this.tween(
        0.55 * (1 - p0) + 0.08,
        (e) => {
          k.p = mix(p0, 1, e);
          k.jit = 1;
          if (k.p - n > 0.09) {
            n = k.p;
            this.sound("rip");
          }
        },
        E.io,
      );
    }
    k.p = 1;
    this.set("out");
    this.sound("off");
    const s = k.strip;
    this.tween(
      0.62,
      (e, r) => {
        s.position.set(-1.5 * r, 1.5 * r - 1.1 * r * r, 0.9 * r);
        s.rotation.z = 2.3 * r;
        s.rotation.y = -0.9 * r;
        s.scale.setScalar(1 - 0.35 * r);
        if (r >= 1) s.visible = false;
      },
      E.line,
    );
    await this.wait(0.22);
    const z = this.packSize() * 0.93;
    k.free = true;
    k.live = false;
    this.sound("rise");
    this.cards.forEach((c, i) => {
      c.g.visible = true;
      c.nosh = true;
      Object.assign(c.at, { x: 0, y: k.y + 0.05 * z, z: (2 - i) * 0.004, ry: Math.PI, rz: 0, s: z * 0.9 });
    });
    await Promise.all([
      ...this.cards.map((c, i) => this.to(c, { y: 0.36 * z, s: z, rz: (2 - i) * 0.012 }, 0.46, E.out, i * 0.025)),
      this.tween(
        0.46,
        (e) => {
          k.y = mix(0, -0.16 * this.vh, e);
          k.glow = 1 - e;
        },
        E.out,
      ),
    ]);
    this.tween(
      0.1,
      (e) => {
        k.z = 0.14 * e;
      },
      E.out,
    );
    this.tween(
      0.55,
      (e) => {
        k.y = mix(-0.16 * this.vh, -this.vh * 1.1, e);
        k.rz = 0.5 * e;
        k.rx = 0.6 * e;
      },
      E.in,
    ).then(() => this.dropPack());
    this.sound("rise");
    await Promise.all(
      this.cards.map((c, i) =>
        this.to(
          c,
          { x: (i - 2) * 0.2, y: 0.05 - Math.abs(i - 2) * 0.025, z: i * 0.012, s: 1.12, rz: (2 - i) * 0.105 },
          0.42,
          E.back,
        ),
      ),
    );
    await this.wait(0.08);
    await Promise.all(
      this.cards.map((c, i) => {
        c.nosh = false;
        this.tween(0.01, () => {}, E.line, i * 0.085).then(() => this.sound("deal"));
        return this.to(c, { ...this.spot(i), rz: 0, s: 1 }, 0.42, E.io, i * 0.085, 0.5).then(() => {
          c.land = this.now;
        });
      }),
    );
    this.cards.forEach((c, i) => Object.assign(c.at, this.spot(i)));
    this.set("table");
  }
  set(s) {
    this.state = s;
    this.ui.state?.(s, this);
  }
  async reveal(c) {
    if (c.up || c.busy || this.focus || this.state !== "table") return;
    c.busy = true;
    c.hover = false;
    const i = this.cards.indexOf(c),
      t = c.card.tier,
      spot = this.spot(i);
    if (t === "common" || t === "rare") {
      this.sound("flip");
      const spin = this.to(c, { ry: 0 }, 0.46, E.io);
      await this.to(c, { z: t === "rare" ? 0.9 : 0.6 }, 0.22, E.out);
      await spin;
      await this.to(c, { z: 0 }, 0.13, E.in);
      this.act(c);
      this.sound(t);
      if (t === "rare") {
        const end = this.burst("rare", spot, -0.02, CH * 0.92);
        this.throwBits({ ...spot, z: 0.1 }, 8, "rare", 0.55);
        this.sweep(c);
        this.wait(1.1).then(end);
      }
      c.up = true;
      c.busy = false;
      Object.assign(c.at, this.spot(i));
      this.ui.up?.(c, i);
    } else {
      this.focus = c;
      this.ui.focus?.(true);
      const big = t === "legendary";
      for (const o of this.cards)
        if (o !== c)
          this.tween(0.35, (e) => {
            o.lit = mix(1, 0.2, e);
          });
      const mid = (this.mid = this.near(c));
      this.sound("rise");
      await this.to(c, mid, 0.42, E.out);
      const d = big ? 0.9 : 0.5;
      this.sound("charge", d);
      const halo = new T.Mesh(
        (this.unit ??= new T.PlaneGeometry(1, 1)),
        new T.MeshBasicMaterial({
          map: this.haloTex,
          color: big ? "#ffc65a" : TIERS[t].edge,
          transparent: true,
          opacity: 0,
          depthWrite: false,
          blending: T.AdditiveBlending,
        }),
      );
      halo.position.set(mid.x, mid.y, mid.z - 0.06);
      halo.renderOrder = -2;
      this.scene.add(halo);
      (this.extra ??= []).push(halo);
      await this.tween(
        d,
        (e, r) => {
          const q = r ** 1.3;
          c.at.rz = q * 0.06 * Math.sin(this.now * 62);
          c.at.x = mid.x + q * 0.022 * Math.sin(this.now * 77);
          c.at.y = mid.y;
          c.at.z = mid.z;
          halo.material.opacity = q;
          halo.scale.set(CW * (1.15 + 1.1 * q), CH * (1.1 + 0.75 * q), 1);
        },
        E.line,
      );
      await this.tween(
        0.12,
        (e) => {
          c.at.rz *= 0.6;
          c.at.x = mix(c.at.x, mid.x, e);
          c.at.s = mix(1, 0.93, e);
          c.at.ry = Math.PI + 0.24 * e;
        },
        E.out,
      ); // he takes a breath
      if (big)
        await this.tween(
          0.38,
          (e, r) => {
            halo.material.opacity = 1 - E.out(clamp(r * 3));
            c.lit = mix(1, 0.12, E.out(clamp(r * 2)));
          },
          E.line,
        ); // ... and for the best ones the lights go out
      c.lit = 1;
      this.sound("flip");
      let boom = false;
      const from = Math.PI + 0.24,
        size = CH;
      await this.tween(
        0.36,
        (e, r) => {
          c.at.rz = 0;
          c.at.ry = mix(from, 0, e);
          c.at.z = mid.z + 0.16 * Math.sin(Math.PI * r);
          c.at.y = mid.y;
          halo.material.opacity = big ? 0 : 1 - r;
          if (!boom && c.at.ry < Math.PI / 2 + 0.12) {
            boom = true;
            this.endBurst = this.burst(t, mid, mid.z, size);
            this.throwBits(mid, big ? 26 : 14, t, big ? 0.8 : 0.6);
            this.sound(t);
            this.shake = big ? 2 : 1;
            const f = this.flash;
            f.visible = true;
            f.material.color.set(big ? "#fff0cc" : "#d9bcff");
            f.position.set(0, 0, mid.z - 0.2);
            f.scale.set(this.vw * 2, this.vh * 2, 1);
            const pk = big ? 0.75 : 0.45;
            f.material.opacity = pk;
            this.tween(
              0.2,
              (e2) => {
                f.material.opacity = pk * (1 - e2);
                if (e2 >= 1) f.visible = false;
              },
              E.out,
              0.05,
            );
          }
          c.at.s = boom ? 1.07 : 0.93;
        },
        E.io,
      );
      this.scene.remove(halo);
      this.tween(
        0.3,
        (e) => {
          c.at.s = mix(1.07, 1, e);
        },
        E.out,
      );
      c.at.ry = 0;
      c.follow = 1;
      this.act(c);
      this.sweep(c);
      c.up = true;
      this.ui.up?.(c, i, true);
      this.set("focus");
      this.wait(1).then(() => {
        if (this.state === "focus" && this.focus === c) this.ui.skip?.();
      });
      // a card with a clip: he does his thing, then the clip takes over and plays once
      if (c.card.clip && !this.calm) this.wait(1.5).then(() => this.focus === c && !c.gone && this.roll(c, true));
      await Promise.race([
        this.wait(big ? 3.6 : 2.3).then(() => {
          // (by the clip itself, not our clock: that one runs slow on a slow computer)
          if (c.want && !c.video.ended)
            return new Promise((ok) => c.video.addEventListener("ended", ok, { once: true }));
        }),
        new Promise((ok) => {
          this.skip = ok;
        }),
      ]);
      this.skip = null;
      if (c.card.clip) this.roll(c, false);
      const end = this.endBurst;
      this.endBurst = null;
      end?.();
      c.follow = 0;
      this.ui.unskip?.();
      for (const o of this.cards)
        if (o !== c)
          this.tween(0.35, (e) => {
            o.lit = mix(0.2, 1, e);
          });
      this.sound("deal");
      this.state = "table";
      await this.to(c, this.spot(i), 0.44, E.io);
      Object.assign(c.at, this.spot(i));
      this.ui.focus?.(false);
      this.focus = null;
      c.busy = false;
      this.ui.home?.(c, i);
    }
    if (this.cards.every((o) => o.up && !o.busy)) this.set("done");
    else if (this.state === "table") this.ui.state?.("table", this);
  }
  // A card that is turned over already, brought near to read it. The next tap puts it back
  async peek(c) {
    if (this.focus || c.busy || this.flipping) return;
    this.focus = c;
    c.busy = true;
    c.hover = false;
    c.again = true; // (its clip goes round and round here)
    const was = this.state,
      i = this.cards.indexOf(c),
      others = (from, to) =>
        this.tween(0.25, (e) => {
          for (const o of this.cards) if (o !== c) o.lit = mix(from, to, e);
        }),
      quick = this.calm ? 0.01 : 0.34;
    this.ui.focus?.(true);
    this.mid = this.near(c);
    others(1, 0.2);
    this.sound("flip");
    await this.to(c, this.mid, quick, E.out);
    c.follow = 1;
    this.set("focus");
    this.ui.skip?.(true);
    if (!c.video) this.act(c, true);
    else this.roll(c, true);
    await new Promise((ok) => (this.skip = ok));
    this.skip = null;
    c.follow = 0;
    c.live = false;
    if (c.video) this.roll(c, false);
    this.ui.unskip?.();
    others(0.2, 1);
    this.sound("deal");
    this.state = "moving";
    await this.to(c, this.spot(i), quick, E.io);
    Object.assign(c.at, this.spot(i));
    this.ui.focus?.(false);
    this.focus = null;
    c.busy = false;
    this.set(this.cards.every((o) => o.up && !o.busy) ? "done" : was); // (the last one may have turned meanwhile)
  }
  sweep(c) {
    return this.tween(
      0.9,
      (k, r) => {
        c.m.uniforms.sweep.value = mix(-0.4, 1.5, r);
      },
      E.line,
      0.05,
    );
  }
  async all() {
    if (this.flipping) return;
    this.flipping = true;
    for (let c; (c = this.cards.find((o) => !o.up)); await this.wait(0.12))
      if (!this.focus && !c.busy) await this.reveal(c);
    this.flipping = false;
  }

  // ---- one card close up
  async inspect(card, from) {
    this.clear();
    this.set("inspect");
    const c = this.stand(card);
    Object.assign(c.at, this.lying(from));
    this.home = { ...c.at };
    await this.bring(c, { ry: this.calm ? 0 : Math.PI * 2 }, 0.62);
  }
  // The next or the last one in its place: the card turns on its edge, and comes round as the other
  async step(card, from, way) {
    const old = this.look,
      busy = this.cards.length > 1; // (pressed again before the last one was round)
    for (const o of this.cards) if (o !== old) this.drop(o);
    this.cards = [old];
    old.follow = 0;
    if (old.card.clip) this.roll(old, false);
    const c = this.stand(card);
    this.cards = [old, c];
    Object.assign(c.at, old.at, { ry: (way * Math.PI) / 2, s: 1 });
    this.home = this.lying(from);
    c.g.visible = false;
    if (!this.calm && !busy) await this.to(old, { ry: (-way * Math.PI) / 2 }, 0.11, E.in);
    if (old.gone) return;
    this.drop(old);
    this.cards = [c];
    c.g.visible = true;
    await this.bring(c, { ry: 0 }, 0.34);
  }
  // A card made ready to be looked at, as it is printed
  stand(card) {
    const c = this.makeCard(card, true);
    this.cards = [c];
    this.look = c;
    this.since = this.now;
    this.aim = { ...this.beside(), s: 1, ry: 0 };
    Cards.act(c.toon, card);
    if (card.skip) c.toon.sc.t = card.skip;
    c.mute = true;
    if (card.act) Cards.run(c.toon, card.at);
    this.paint(c);
    c.toon.release("r");
    c.mute = false;
    return c;
  }
  async bring(c, more, dur) {
    const card = c.card;
    this.sound("flip");
    await this.to(c, Object.assign(this.aim, more), this.calm ? 0.01 : dur, E.out);
    if (this.look !== c) return;
    c.at.ry = 0;
    c.follow = 1;
    if (card.tier !== "common") this.sweep(c);
    if (card.clip && !this.calm)
      this.wait(0.7).then(() => this.look === c && c.roll === undefined && this.roll(c, true));
  }
  lying(r) {
    const px = this.vh / this.px[1];
    return {
      x: (r.x + r.width / 2 - this.px[0] / 2) * px,
      y: -(r.y + r.height / 2 - this.px[1] / 2) * px,
      z: 0,
      ry: 0,
      s: (r.width * px) / CW,
    };
  } // where the picture on the page is
  async putBack(r) {
    const c = this.look;
    if (!c) return;
    if (r?.width) this.home = this.lying(r);
    this.look = null;
    for (const o of this.cards) if (o !== c) this.drop(o); // (closed while the next one was coming round)
    this.cards = [c];
    c.g.visible = true;
    c.follow = 0;
    c.live = false;
    if (c.card.clip) this.roll(c, false);
    this.sound("deal");
    await this.to(c, { ...this.home, ry: 0 }, this.calm ? 0.01 : 0.34, E.io);
    this.clear();
    this.set("off");
  }

  // ---- the hand
  ndc(e) {
    const r = this.el.getBoundingClientRect();
    return new T.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -(((e.clientY - r.top) / r.height) * 2 - 1));
  }
  hit(n) {
    this.ray.setFromCamera(n, this.cam);
    const h = this.ray.intersectObjects(this.cards.filter((c) => c.g.visible).flatMap((c) => [c.f, c.k]))[0];
    return h?.object.userData.c;
  }
  packX(n) {
    const v = new T.Vector3(-PW / 2, TEAR, 0.05).applyMatrix4(this.pack.g.matrixWorld).project(this.cam),
      w = new T.Vector3(PW / 2, TEAR, 0.05).applyMatrix4(this.pack.g.matrixWorld).project(this.cam),
      t = new T.Vector3(0, -PH / 2, 0).applyMatrix4(this.pack.g.matrixWorld).project(this.cam),
      u = new T.Vector3(0, PH / 2, 0).applyMatrix4(this.pack.g.matrixWorld).project(this.cam);
    return { k: (n.x - v.x) / (w.x - v.x), y: (n.y - t.y) / (u.y - t.y) };
  }
  move(e) {
    const n = this.ndc(e);
    this.ptr.copy(n);
    let cur = "";
    if (this.state === "pack" && !this.pack.done) {
      const q = this.packX(n);
      if (q.k > -0.15 && q.k < 1.15 && q.y > -0.05 && q.y < 1.1) cur = "grab";
      if (this.drag) {
        cur = "grabbing";
        const p = clamp(this.drag.p + (q.k - this.drag.k) * (1 - Math.min(0, 0)));
        if (p > this.pack.p) {
          if (p - this.drag.s > 0.035) {
            this.drag.s = p;
            this.pack.jit = 1;
            this.sound("rip", 1);
          }
          this.pack.p = p;
        }
        if (this.pack.p > 0.93 || q.k < this.drag.k - 0.3) this.finish();
      }
    } else if (["table", "done"].includes(this.state) && e.pointerType !== "touch") {
      const c = this.focus ? null : this.hit(n);
      for (const o of this.cards) {
        const h = o === c && !o.busy;
        if (h && !o.hover) this.sound("hover");
        o.hover = h;
      }
      if (c) cur = "pointer";
    } else if (this.state === "inspect" && this.hit(n)) cur = "pointer";
    this.el.style.cursor = cur;
  }
  press(e) {
    const n = this.ndc(e);
    this.ptr.copy(n);
    this.down = { x: e.clientX, y: e.clientY };
    if (this.state === "pack" && !this.pack.done) {
      const q = this.packX(n);
      if (q.k > -0.25 && q.k < 1.25 && q.y > -0.1 && q.y < 1.2) {
        this.el.setPointerCapture?.(e.pointerId);
        this.wake();
        this.drag = { k: q.k, p: this.pack.p, s: this.pack.p };
      }
    }
  }
  wake() {
    const k = this.pack;
    if (k.woke) return;
    k.woke = true;
    k.art.toon.play("found");
    k.jit = 1;
    this.sound("crinkle");
    this.ui.wake?.();
  }
  lift(e) {
    const from = this.down,
      tap = from && Math.hypot(e.clientX - from.x, e.clientY - from.y) < 8;
    this.down = null;
    if (this.drag) {
      this.drag = null;
      if (tap || this.pack?.p > 0.5) this.finish();
      return;
    }
    if (from && !tap && this.state === "inspect" && e.pointerType === "touch") {
      // a swipe over the open card: the next one
      const x = e.clientX - from.x;
      if (Math.abs(x) > 48 && Math.abs(x) > 1.5 * Math.abs(e.clientY - from.y)) this.ui.swipe?.(x < 0 ? 1 : -1);
    }
    if (!tap || e.target !== this.el) return;
    const n = this.ndc(e);
    if (this.state === "focus") return this.skip?.();
    const c = this.hit(n);
    if (this.state === "table" && c && !c.up) return this.reveal(c);
    if (["table", "done"].includes(this.state) && c?.up && !c.busy) return this.peek(c);
    if (this.state === "inspect" && c?.video) return this.swap(c);
    if (this.state === "inspect") c ? this.act(c, true) : this.now - this.since > 0.7 && this.ui.away?.();
  }
}
Stage.E = E;

const VERT = `varying vec2 vUv; varying vec3 vV; varying vec3 vN;
void main(){ vUv=uv; vec4 w=modelMatrix*vec4(position,1.); vec3 c=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz; vV=c-position; vN=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*w; }`;
const COMMON = `varying vec2 vUv; varying vec3 vV; varying vec3 vN; uniform float lit;
float box(vec2 p, vec2 b, float r){ vec2 q=abs(p)-b+r; return length(max(q,0.))+min(max(q.x,q.y),0.)-r; }
float shape(){ vec2 p=(vUv-.5)*vec2(${W}.,${H}.); float d=box(p,vec2(${W / 2}.,${H / 2}.),${R}.); return 1.-smoothstep(-1.,1.,d/max(fwidth(d),.0001)); }
float lamp(){ return .62+.38*clamp(dot(normalize(vN),normalize(vec3(-.25,.5,1.)))*1.15,0.,1.05); }`;
const BACK = `uniform sampler2D map; ${COMMON}
void main(){ vec3 c=texture2D(map,vUv).rgb; vec3 v=normalize(vV); float g=exp(-pow((vUv.x*.8+vUv.y*.6-.7+v.x*1.6+v.y*.9)*3.2,2.)); c+=g*.14; gl_FragColor=vec4(c*lamp()*lit,shape()); }`;
const FRONT = `uniform sampler2D back,hero,front,clip; uniform float tier,sweep,time,pop,show; uniform vec3 edge; ${COMMON}
vec3 rainbow(float a){ return .5+.5*cos(6.28318*(a+vec3(0.,.33,.67))); }
float hash(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5453); }
vec4 over(vec4 a, vec4 b){ return vec4(b.rgb*b.a+a.rgb*(1.-b.a),max(a.a,b.a)); }
float hexd(vec2 p){ p=abs(p); return max(dot(p,normalize(vec2(1.,1.732))),p.x); }
void main(){
  vec3 v=normalize(vV); vec2 t=clamp(v.xy/max(v.z,.35),-1.2,1.2), a=vec2(1.,${W}./${H}.);
  vec2 ub=(vUv-.5)*.93+.5-t*a*.052, uh=vUv-t*a*.016;
  vec3 b=texture2D(back,ub).rgb; vec4 h=texture2D(hero,uh), f=texture2D(front,vUv);
  vec2 p=vUv*vec2(1.,${H}./${W}.); float ang=dot(t,vec2(1.7,1.2)); vec3 foil=vec3(0.);
  if(tier>.5&&tier<1.5){ float s=sin((p.x*1.+p.y*.7+ang*1.3)*14.); foil=vec3(.75,.88,1.)*smoothstep(.55,1.,s)*.20; }
  else if(tier>1.5&&tier<2.5){ vec2 q=p*11.; vec2 r=vec2(1.,1.732), g=r*.5; vec2 m=mod(q,r)-g, n=mod(q-g,r)-g; vec2 c=dot(m,m)<dot(n,n)?m:n; vec2 id=q-c; float k=hash(id); float w=smoothstep(.5,.44,hexd(c)); float on=.35+.65*pow(.5+.5*sin(k*6.28+ang*7.+p.y*3.),2.); foil=rainbow(k*.35+ang*1.1+p.y*.5)*w*on*.42; }
  else if(tier>2.5){ vec2 q=p-vec2(.54,.94); float r=length(q), th=atan(q.y,q.x); float ray=.5+.5*sin(th*26.+ang*9.); vec3 rb=rainbow(r*1.1-ang*1.3+th*.16); foil=rb*(.16+.34*pow(ray,3.)); vec2 g=p*15., i=floor(g), c=fract(g)-.5; float k=hash(i); float tw=pow(max(0.,sin(k*40.+ang*16.+time*.8)),18.); vec2 d=abs(c-vec2(k-.5,hash(i+7.)-.5)*.5); foil+=vec3(1.,.95,.8)*tw*step(.62,k)*(max(0.,1.-d.x*26.)*max(0.,1.-d.y*5.)+max(0.,1.-d.y*26.)*max(0.,1.-d.x*5.)); }
  float wipe=show*1.42-(vUv.x*.62+(1.-vUv.y)*.7), film=smoothstep(0.,.02,wipe)*step(.001,show);
  b=mix(1.-(1.-b)*(1.-foil),1.-(1.-texture2D(clip,vUv).rgb)*(1.-foil*.16),film); h.a*=1.-film;
  vec2 e=(vUv-.5)*vec2(${W}.,${H}.); float border=smoothstep(-1.5,1.5,box(e,vec2(${W / 2 - B}.,${H / 2 - B}.),${R - 14}.)-3.);
  if(tier>.5){ float s=.5+.5*sin((p.x+p.y*.8)*4.5+ang*8.); vec3 m=mix(edge*.94,min(edge*1.15+.2,1.),s*s); if(tier>1.5&&tier<2.5) m=mix(m,rainbow(p.x*.5+p.y*.5+ang*1.4),.16); f.rgb=mix(f.rgb,m,border*step(.5,f.a)*smoothstep(.12,.3,dot(f.rgb,vec3(.33)))); }
  vec4 c=over(over(vec4(b,1.),h),f); if(vUv.y>pop){ float out1=smoothstep(-8.,-6.,box(e,vec2(${W / 2 - B}.,${H / 2 - B}.),${R - 14}.)); c=mix(c,over(c,h),out1*smoothstep(pop+.003,pop+.012,vUv.y)); }
  c.rgb+=vec3(1.,.9,.7)*exp(-pow(wipe*16.,2.))*step(.001,show)*step(show,.999)*.9;
  float g=exp(-pow((p.x*.8+p.y*.55-.8+t.x*.9+t.y*.6)*3.4,2.)); c.rgb+=g*.10;
  float s=exp(-pow((p.x*.7+p.y*.45-sweep*1.25)*11.,2.)); c.rgb=mix(c.rgb,vec3(1.),s*.62*step(-.35,sweep));
  gl_FragColor=vec4(c.rgb*mix(lamp(),1.,border*step(.5,tier)*.8)*lit,shape());
}`;
