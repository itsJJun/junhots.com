// The cards: what is on each of them, and how a card is drawn. All of it is our own drawing (the stream buddy's cartoon
// heroes, toon.js, loaded before this file), made with canvas calls. A card comes in layers, so the 3D stage can give it depth:
// back (the scene), hero (him, his desk), front (the frame and the words).
import { CARDS, TIERS, STATS } from "./set.js";

const K = window.ToonKit,
  { P, ink, line, fill, turn, star, INK, TAU, glow } = K;
const W = 744,
  H = 1040,
  R = 40,
  B = 24,
  PL = 752; // card, corner, border, where the name plate starts

// ---- Jun as Illidan: the cartoon Illidan with a headset on, and the wings of his big moment
const ILL = K.HEROES.illidan;

K.HEROES.junillidan = {
  ...ILL,
  desk: ["#efeaf8", "#3b2c63"],
  pad: "#3d3358",
  back(x, S) {
    ILL.back(x, { ...S, demon: true });
  },
  top(x, S) {
    // the headset
    const c = "#f26a4b",
      d = "#c94a2e";
    line(x, P("M-150 -70C-166 -190 -70 -222 6 -218C98 -212 152 -150 148 -70"), 33);
    line(x, P("M-150 -70C-166 -190 -70 -222 6 -218C98 -212 152 -150 148 -70"), 20, c);
    line(x, P("M-139 -120C-126 -176 -66 -203 0 -205"), 5, "#ffa58c");
    for (const [px, w] of [
      [-146, 27],
      [146, 33],
    ]) {
      const p = new Path2D();
      p.roundRect(px - w, -106, w * 2, 84, 24);
      ink(x, p, c);
      const q = new Path2D();
      q.roundRect(px - w + 9, -94, w * 2 - 18, 60, 14);
      fill(x, q, d);
      if (px < 0) {
        x.save();
        x.font = "800 42px Sora";
        x.textAlign = "center";
        x.textBaseline = "middle";
        x.fillStyle = "#fffaf0";
        x.fillText("J", px - 1, -62);
        x.restore();
      }
    }
    line(x, P("M-142 -26C-140 8 -118 20 -84 14"), 18);
    line(x, P("M-142 -26C-140 8 -118 20 -84 14"), 7, "#4a4358");
    turn(x, -76, 12, 0.2 + S.big * 0.1, () => {
      const p = new Path2D();
      p.roundRect(-24, -14, 48, 28, 14);
      ink(x, p, "#2c2738");
      line(x, P("M-10 -6V6M0 -6V6M10 -6V6"), 3, "#6b637e");
    });
  },
};
// the purple guy's "any other ult" stays; the table flip, the nap and the microphone are acts every hero has

// ---- scenes
const circle = (a, b, r) => {
  const p = new Path2D();
  p.arc(a, b, r, 0, TAU);
  return p;
};
const rect = (x, c, a = 0, b = 0, w = W, h = H) => {
  x.fillStyle = c;
  x.fillRect(a, b, w, h);
};
const rays = (x, cx, cy, n, c, off = 0, r = 1100) => {
  x.fillStyle = c;
  for (let i = 0; i < n; i++) {
    const a = ((i + off) * TAU) / n,
      w = TAU / n / 4;
    x.beginPath();
    x.moveTo(cx, cy);
    x.lineTo(cx + Math.cos(a - w) * r, cy + Math.sin(a - w) * r);
    x.lineTo(cx + Math.cos(a + w) * r, cy + Math.sin(a + w) * r);
    x.fill();
  }
};
const dots = (x, c, f, step = 20) => {
  x.fillStyle = c;
  x.beginPath();
  for (let j = 0, y = 0; y < 800; j++, y += step * 0.5)
    for (let i = -1; i * step < W + step; i++) {
      const px = i * step + ((j % 2) * step) / 2,
        r = f(px, y);
      if (r > 0.6) {
        x.moveTo(px + r, y);
        x.arc(px, y, r, 0, TAU);
      }
    }
  x.fill();
}; // halftone, like a printed comic
const up =
  (y0, y1, m = 8) =>
  (_, y) =>
    m * K.clamp((y - y0) / (y1 - y0), 0, 1); // dots that grow on the way from y0 to y1
const cloud = (x, a, b, z, c, o) => {
  const p = P("M-90 30C-130 30 -130 -16 -90 -18C-88 -60 -30 -72 -8 -42C14 -66 66 -56 64 -18C108 -20 112 30 70 30Z");
  x.save();
  x.translate(a, b);
  x.scale(z, z);
  o ? ink(x, p, c, 5 / z) : fill(x, p, c);
  x.restore();
};
const S = {
  sea(x) {
    rect(x, "#7fe0e6");
    dots(x, "#a9eef0", up(420, 60));
    fill(x, circle(430, 330, 262), "#fff2b8");
    fill(x, circle(430, 330, 214), "#ffe27a");
    cloud(x, 110, 170, 0.9, "#fff", 1);
    cloud(x, 650, 250, 0.7, "#fff", 1);
    for (const [y, c] of [
      [486, "#2fb3c9"],
      [548, "#1f93b4"],
    ]) {
      const p = new Path2D();
      p.moveTo(-20, y);
      for (let i = -20; i < W + 60; i += 62) p.quadraticCurveTo(i + 31, y - 34, i + 62, y);
      p.lineTo(W + 60, H);
      p.lineTo(-20, H);
      p.closePath();
      ink(x, p, c, 6);
    }
  },
  disco(x, c) {
    const a = c.id === "lucio";
    rect(x, a ? "#3b35d6" : "#8a1f8f");
    rays(x, 400, 350, 14, a ? "#4a45ee" : "#a52ba8", 0.2);
    const col = a ? ["#8cf04a", "#ffd23f", "#8cf04a"] : ["#ff6fd0", "#ffd23f", "#ff6fd0"],
      h = [0.35, 0.6, 0.45, 0.8, 1, 0.7, 0.5, 0.85, 0.6, 0.95, 0.7, 0.4];
    h.forEach((v, i) => {
      for (let j = 0; j < v * 14; j++) {
        const p = new Path2D();
        p.roundRect(40 + i * 57, 640 - j * 38, 44, 27, 6);
        ink(x, p, col[j > 8 ? 1 : 0], 4);
      }
    });
  },
  town(x) {
    rect(x, "#b9c65a");
    dots(x, "#a2b046", up(150, 620));
    fill(x, circle(300, 300, 225), "#eef2b0");
    fill(x, circle(240, 260, 30), "#dfe596");
    fill(x, circle(350, 210, 20), "#dfe596");
    fill(
      x,
      P(
        "M0 560V330L60 250L120 330V300L150 180L182 300V420H240V360L300 300L350 360V560M470 560V400L540 320L600 390V250L640 120L684 250V330L744 280V560Z",
      ),
      "#5d7036",
    );
    rect(x, "#5d7036", 0, 540, W, 300);
    x.fillStyle = "#eef2b0";
    for (const [a, b] of [
      [48, 380],
      [140, 330],
      [285, 400],
      [530, 420],
      [632, 300],
      [632, 360],
    ])
      x.fillRect(a, b, 24, 34);
    for (const [a, l, z] of [
      [92, 150, 1],
      [650, 92, 0.8],
    ]) {
      line(x, P(`M${a} -10V${l}`), 15);
      line(x, P(`M${a} -10V${l}`), 6, "#8e9686");
      x.save();
      x.translate(a, l);
      x.scale(z, z);
      ink(
        x,
        P("M-9 -8H9V26C34 36 42 70 20 92C-4 112 -44 100 -46 62L-26 70C-20 86 0 86 8 74C16 58 6 46 -9 42Z"),
        "#cfd6c6",
        6,
      );
      x.restore();
    }
  },
  hell(x, c) {
    rect(x, "#ff6a1f");
    rays(x, 400, 360, 16, "#ff8a2e", 0.1);
    fill(x, circle(400, 350, 285), "#ffb53a");
    fill(x, circle(400, 350, 222), "#ffe07a");
    fill(
      x,
      P("M0 560L60 330L110 440L170 250L230 470L290 400L340 560L430 430L500 520L560 260L620 420L680 300L744 470V800H0Z"),
      "#8a1526",
    );
    fill(x, P("M0 640L80 470L140 560L220 440L300 600L420 520L520 610L600 450L680 560L744 480V800H0Z"), "#5a0d1c");
    dots(x, "#701120", up(560, 800, 7));
    if (c.id === "diablo")
      for (const [a, b, z] of [
        [96, 190, 1],
        [652, 150, 0.8],
        [140, 90, 0.55],
      ]) {
        x.save();
        x.translate(a, b);
        x.scale(z, z);
        ink(
          x,
          P("M0 48C-40 48 -46 8 -24 -14C-20 2 -10 2 -12 -14C-14 -38 4 -54 10 -66C14 -40 42 -26 42 8C42 34 24 48 0 48Z"),
          "#ff4a1f",
          6,
        );
        fill(x, P("M2 42C-18 42 -22 20 -8 6C-4 14 2 8 4 -6C18 8 22 42 2 42Z"), "#ffd23f");
        x.restore();
      }
  },
  snow(x) {
    rect(x, "#7db7f2");
    dots(x, "#9ccbf8", up(460, 80));
    fill(x, circle(400, 330, 250), "#d8efff");
    fill(x, P("M0 560L140 250L210 370L330 160L470 400L560 270L744 540V800H0Z"), "#4b7fc4");
    fill(
      x,
      P(
        "M140 250L94 352L128 336L150 366L176 330L192 340ZM330 160L266 274L306 262L332 300L362 258L396 274ZM560 270L516 334L552 326L572 352L606 338Z",
      ),
      "#fff",
    );
    fill(x, P("M0 620C160 520 300 600 420 570C560 530 660 560 744 600V800H0Z"), "#e9f6ff");
    x.fillStyle = "#fff";
    for (let i = 0; i < 34; i++) {
      x.beginPath();
      x.arc((i * 211) % W, (i * 137) % 560, 4 + (i % 3) * 2.5, 0, TAU);
      x.fill();
    }
  },
  hills(x, c) {
    const warm = ["rehgar", "thrall"].includes(c.id),
      q = warm
        ? ["#ffc76b", "#ffd993", "#fff0bd", "#d9803a", "#b35d2a"]
        : c.id === "valla"
          ? ["#f08a9a", "#f5a5b0", "#ffe3c9", "#a83d5e", "#7c2a4c"]
          : ["#a8e6b0", "#c0f0c4", "#fdf7c4", "#4fb37a", "#2f8f66"];
    rect(x, q[0]);
    dots(x, q[1], up(460, 60));
    fill(x, circle(420, 320, 236), q[2]);
    cloud(x, 120, 180, 0.8, "#fff", 1);
    cloud(x, 640, 130, 0.6, "#fff", 1);
    fill(x, P("M0 500C120 380 260 400 360 480C480 360 640 380 744 470V800H0Z"), q[3]);
    fill(x, P("M0 600C160 500 320 560 430 590C560 520 660 540 744 590V800H0Z"), q[4]);
  },
  space(x, c) {
    const q =
      c.id === "zarya"
        ? ["#4b1a5e", "#63267a", "#ff7ac0", "#ffb3da"]
        : c.id === "nova"
          ? ["#12354f", "#1a4a6c", "#58c7e8", "#a5ecff"]
          : ["#1b2450", "#27336b", "#ff9a4a", "#ffc78a"];
    rect(x, q[0]);
    dots(x, q[1], up(60, 620));
    fill(x, circle(520, 250, 205), q[2]);
    x.save();
    x.clip(circle(520, 250, 205));
    fill(x, circle(450, 190, 205), q[3]);
    x.restore();
    x.save();
    x.translate(520, 250);
    x.rotate(-0.35);
    const r = new Path2D();
    r.ellipse(0, 0, 320, 62, 0, 0.18, Math.PI - 0.18);
    line(x, r, 26, INK);
    line(x, r, 13, "#fff3dc");
    x.restore();
    x.fillStyle = "#fff";
    for (let i = 0; i < 26; i++) {
      x.save();
      x.translate((i * 173 + 40) % W, (i * 97 + 30) % 540);
      const z = 5 + (i % 3) * 4;
      x.beginPath();
      for (let a = 0; a < 8; a++) {
        const l = a % 2 ? z * 0.28 : z;
        x.lineTo(Math.cos((a * TAU) / 8) * l, Math.sin((a * TAU) / 8) * l);
      }
      x.fill();
      x.restore();
    }
  },
  city(x, c) {
    const q =
      c.id === "junkrat"
        ? ["#ffd04a", "#ffdd78", "#fff1b8", "#e07a2a", "#a84a1e"]
        : c.id === "tracer"
          ? ["#ffb27a", "#ffc598", "#fff0cf", "#5f8fd0", "#3a62a8"]
          : ["#ff8fa8", "#ffa9bc", "#fff0dc", "#7a4aa0", "#4f2f7c"];
    rect(x, q[0]);
    dots(x, q[1], up(460, 60));
    fill(x, circle(410, 320, 245), q[2]);
    fill(
      x,
      P("M0 380H70V300H130V420H190V220L225 180L260 220V440H330V340H390V460H470V260H540V400H600V190H664V330H744V800H0Z"),
      q[3],
    );
    fill(x, P("M0 520H90V440H150V540H300V480H360V560H520V460H590V530H680V430H744V800H0Z"), q[4]);
  },
  sky(x) {
    rect(x, "#ffe6a8");
    rays(x, 400, 320, 20, "#fff1cc", 0.1);
    fill(x, circle(400, 320, 240), "#fff8e4");
    cloud(x, 90, 420, 1.3, "#fff", 1);
    cloud(x, 680, 360, 1.2, "#fff", 1);
    cloud(x, 130, 130, 0.7, "#fff", 1);
  },
  void(x) {
    rect(x, "#2a1052");
    rays(x, 400, 320, 12, "#35166a", 0.3);
    [
      [300, "#4a1f8c"],
      [236, "#7a35c8"],
      [170, "#c07aff"],
    ].forEach(([r, c], k) => {
      const p = new Path2D();
      for (let i = 0; i <= 40; i++) {
        const a = (i / 40) * TAU,
          q = r + 16 * Math.sin(a * (5 + k) + k);
        p[i ? "lineTo" : "moveTo"](400 + Math.cos(a) * q, 320 + Math.sin(a) * q);
      }
      fill(x, p, c);
    });
  },
  stage(x) {
    rect(x, "#a8203a");
    for (let i = 0; i < 13; i++) {
      x.fillStyle = i % 2 ? "#c22c48" : "#8d1630";
      x.fillRect(i * 58 - 10, 0, 58, H);
    }
    fill(x, P("M330 -20H470L700 800H100Z"), "rgba(255,236,178,.55)");
    const p = new Path2D();
    p.ellipse(400, 560, 320, 70, 0, 0, TAU);
    fill(x, p, "#ffefb8");
    ink(
      x,
      P(
        "M-20 -20H764V60C700 130 640 60 600 60C540 130 480 60 440 60C380 130 320 60 280 60C220 130 160 60 120 60C60 130 0 60 -20 60Z",
      ),
      "#d8364f",
      7,
    );
  },
  night(x) {
    rect(x, "#1a1446");
    dots(x, "#241c5e", up(40, 600));
    fill(x, circle(190, 230, 130), "#fff0b8");
    fill(x, circle(240, 196, 118), "#1a1446");
    x.fillStyle = "#fff";
    for (let i = 0; i < 40; i++) {
      x.beginPath();
      x.arc((i * 193 + 20) % W, (i * 89 + 30) % 560, 2 + (i % 3) * 1.6, 0, TAU);
      x.fill();
    }
    cloud(x, 620, 470, 1.4, "#3a2f86");
    cloud(x, 90, 540, 1.5, "#3a2f86");
  },
  burst(x) {
    rect(x, "#ffcf2e");
    rays(x, 390, 400, 18, "#ff9a1f", 0.25);
    const p = new Path2D();
    for (let i = 0; i < 36; i++) {
      const a = (i * TAU) / 36,
        r = i % 2 ? 265 : 350 + 24 * Math.sin(i * 2.7);
      p[i ? "lineTo" : "moveTo"](390 + Math.cos(a) * r, 390 + Math.sin(a) * r * 0.95);
    }
    p.closePath();
    ink(x, p, "#fff6dc", 8);
  },
  stream(x) {
    rect(x, "#170f38");
    dots(x, "#2a1c63", up(40, 620, 9));
    glow(x, "#7dff6a", () => fill(x, circle(404, 330, 285), "#5fe04e"));
    fill(x, circle(404, 330, 285), "#6cf05a");
    fill(x, circle(404, 330, 232), "#b9ff9a");
    for (const [a, b, r] of [
      [250, 200, 30],
      [310, 130, 16],
      [560, 210, 24],
    ])
      fill(x, circle(a, b, r), "#9cf682");
    // chat, going off
    const say = (a, b, w, h, c, flip, f) => {
      const p = new Path2D();
      p.roundRect(a, b, w, h, 24);
      ink(x, p, c, 6);
      const q = flip
        ? P(`M${a + w - 62} ${b + h - 4}L${a + w - 22} ${b + h + 30}L${a + w - 26} ${b + h - 4}Z`)
        : P(`M${a + 26} ${b + h - 4}L${a + 22} ${b + h + 30}L${a + 62} ${b + h - 4}Z`);
      ink(x, q, c, 6);
      fill(x, p, c);
      x.save();
      x.translate(a + w / 2, b + h / 2);
      f();
      x.restore();
    };
    const t = (s, z, c = INK) => {
      x.font = `800 ${z}px Sora`;
      x.textAlign = "center";
      x.textBaseline = "middle";
      x.fillStyle = c;
      x.fillText(s, 0, 2);
    };
    say(48, 168, 142, 84, "#fff", 0, () => t("GG", 46));
    say(226, 62, 104, 80, "#a970ff", 0, () => {
      const p = P("M0 28C-54 -6 -32 -38 -10 -26C-4 -22 0 -16 0 -12C0 -16 4 -22 10 -26C32 -38 54 -6 0 28Z");
      fill(x, p, "#fff");
    });
    say(560, 158, 122, 76, "#a970ff", 1, () => t("LUL", 38, "#fff"));
  },
};

// ---- the hero on his card
const TK = 1.43,
  SH = 0.179,
  OX = -116,
  OY = 214; // he is drawn with the desk's edge level, so it meets the name plate
const PLACE = { plain: [TK, OY, PL], epic: [1.56, 165, PL], full: [1.64, 268, H], grid: [1.6, 250, 852] }; // size, height, and where the picture ends
const kind = (card, grid) =>
  card.tier === "legendary" ? "full" : grid ? "grid" : card.tier === "epic" ? "epic" : "plain";
const deskY = (k) => PLACE[k][1] + 217 * PLACE[k][0]; // the far edge of his desk
function make(card, q = 1.43) {
  // a hero who can move: step() and draw(), on a canvas of his own
  const c = document.createElement("canvas");
  c.width = Math.round(612 * q);
  c.height = Math.round(506 * q);
  const t = new window.Toon(c, card.hero);
  t.mouse = [0.62, 0.35];
  t.hi = 9;
  t.blinkAt = 99;
  return t;
}
const run = (t, s) => {
  for (let i = 0; i < Math.round(s * 240); i++) {
    t.step(1 / 240);
    if (i % 8 === 0) t.draw();
  }
};
function act(t, card) {
  // what this card does
  t.draw();
  const a = card.act;
  if (["mic", "flip", "wait", "win"].includes(a)) return t.play(a);
  if (a === "roar") {
    t.press("r");
    return;
  }
  if (a && a !== "slam") {
    t.press("r", a);
    return;
  }
  if (a === "slam") t.press("r");
}
function still(card, q) {
  const t = make(card, q);
  run(t, 2);
  act(t, card);
  if (card.skip) t.sc.t = card.skip;
  if (card.act) run(t, card.at);
  if (card.act !== "wait" && card.act) t.release("r");
  if (card.act === "roar") {
    const u = make(card, q);
    run(u, 2);
    u.big = 1;
    u.raise.x = 1.06;
    u.blinkAt = 99;
    u.draw();
    return u;
  }
  t.draw();
  return t;
}

const clipWindow = (x) => {
  const p = new Path2D();
  p.roundRect(B, B, W - B * 2, H - B * 2, R - 14);
  x.clip(p);
};
function drawBack(x, card) {
  const T = TIERS[card.tier];
  const o = new Path2D();
  o.roundRect(0, 0, W, H, R);
  fill(x, o, T.edge);
  x.save();
  clipWindow(x);
  S[card.art](x, card);
  x.restore();
}
function drawHero(x, toon, k = "plain") {
  const [z, oy] = PLACE[k];
  x.save();
  x.transform(z, -z * SH, 0, z, W / 2 - 334 * z, oy);
  x.drawImage(toon.c, 0, 0, 612, 506);
  x.restore();
}
const lin = (c) =>
  [1, 3, 5].reduce(
    (a, i, k) =>
      a +
      [0.2126, 0.7152, 0.0722][k] *
        ((v) => (v <= 0.04 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))(parseInt(c.slice(i, i + 2), 16) / 255),
    0,
  );
const ratio = (a, b) => {
  const [p, q] = [lin(a), lin(b)].sort((m, n) => n - m);
  return (p + 0.05) / (q + 0.05);
};
function fit(x, s, w, size, weight, fam) {
  let z = size;
  do {
    x.font = `${weight} ${z}px ${fam}`;
    z -= 1;
  } while (x.measureText(s).width > w && z > 20);
  return z + 1;
}
// The mark of a card that can play a clip
function play(x, a, b, s) {
  const p = new Path2D();
  p.moveTo(a, b);
  p.lineTo(a + s * 0.86, b + s / 2);
  p.lineTo(a, b + s);
  p.closePath();
  x.fill(p);
}
function drawFront(x, card, o = {}) {
  // o.grid: for the collection, only what can be read there. o.line: with his line
  const T = TIERS[card.tier],
    h = K.HEROES[card.hero],
    full = card.tier === "legendary",
    pc = card.plate || h.desk[1],
    on = full || ratio(pc, "#fffaf0") >= 4.4 ? "#fffaf0" : INK,
    top = full ? H : o.grid ? 852 : PL;
  x.save();
  clipWindow(x);
  if (full) {
    const g = x.createLinearGradient(0, 690, 0, 905);
    g.addColorStop(0, "rgba(20,14,26,0)");
    g.addColorStop(0.55, "rgba(20,14,26,.72)");
    g.addColorStop(1, "rgba(20,14,26,.94)");
    x.fillStyle = g;
    x.fillRect(0, 690, W, H);
  } else {
    rect(x, INK, 0, top - 8, W, 400);
    rect(x, pc, 0, top, W, 400);
  } // the name plate is the front of his desk
  x.restore();
  const win = new Path2D();
  win.roundRect(B, B, W - B * 2, H - B * 2, R - 14);
  line(x, win, 8);
  x.textBaseline = "alphabetic";
  x.textAlign = "left";
  x.fillStyle = on;
  const name = (size, y, w) => {
    fit(x, card.name, w, size, 800, "Sora");
    x.letterSpacing = "-3px";
    x.fillText(card.name, 52, y);
    x.letterSpacing = "0px";
  };
  if (full) {
    const line2 = !o.grid || o.line;
    name(o.grid && !o.line ? 112 : 102, line2 ? 896 : 950, o.grid ? W - 190 : W - 100);
    if (line2) {
      fit(x, card.line, W - 108, 36, 500, "Geist");
      x.fillText(card.line, 54, 950);
    }
    if (!o.grid) {
      x.fillStyle = T.edge;
      x.font = "600 29px Geist";
      if (card.clip) {
        play(x, 56, 968, 24);
        x.fillText("Clip from the stream", 90, 990);
      } else x.fillText("Stream moment", 54, 990);
    }
  } else if (o.grid) name(96, 956, W - 180);
  else {
    name(84, PL + 86, W - 108);
    fit(x, card.line, W - 108, 32, 500, "Geist");
    x.fillText(card.line, 54, PL + 134);
    const y = PL + 160,
      w = (W - 104 - 24) / 3;
    card.stats.forEach((v, i) => {
      const a = 52 + i * (w + 12),
        p = new Path2D();
      p.roundRect(a, y, w, 76, 16);
      fill(x, p, INK);
      x.fillStyle = "#fffaf0";
      x.textAlign = "left";
      x.font = "500 30px Geist";
      x.fillText(STATS[i], a + 20, y + 49);
      x.textAlign = "right";
      x.font = "800 46px Sora";
      x.fillStyle = T.glow;
      x.fillText(v, a + w - 18, y + 55);
    });
  }
  if (!o.grid) {
    const tag = new Path2D();
    tag.roundRect(B + 18, B + 18, 92, 52, 14);
    ink(x, tag, "#fffaf0", 5);
    x.fillStyle = INK;
    x.textAlign = "center";
    x.font = "800 32px Sora";
    x.fillText(String(card.n).padStart(2, "0"), B + 64, B + 56);
    if (card.clip) {
      const film = new Path2D();
      film.roundRect(B + 120, B + 18, 62, 52, 14);
      ink(x, film, "#fffaf0", 5);
      x.fillStyle = INK;
      play(x, B + 141, B + 31, 26);
    }
  }
  mark(x, card, o.grid ? [W - 86, full ? (o.line ? 862 : 914) : 924, 1.25] : [W - B - 50, B + 50, 1]);
}
function mark(x, card, [a, b, z] = [W - B - 50, B + 50, 1]) {
  // one shape for each rarity
  const T = TIERS[card.tier];
  x.save();
  x.translate(a, b);
  x.scale(z, z);
  const p =
    card.tier === "common"
      ? circle(0, 0, 20)
      : card.tier === "rare"
        ? P("M0 -30L26 0L0 30L-26 0Z")
        : card.tier === "epic"
          ? P("M0 -31L28 -15V15L0 31L-28 15V-15Z")
          : star(36, 5, 0.5);
  ink(x, p, T.edge, 6);
  x.restore();
}

// the foil as it looks in a flat picture (in 3D the stage does it for real)
function foil(x, card) {
  const n = card.tier;
  if (n === "common") return;
  x.save();
  clipWindow(x);
  x.globalCompositeOperation = "screen";
  if (n === "rare")
    for (let i = -3; i < 9; i++) {
      x.fillStyle = "rgba(190,224,255,.16)";
      x.beginPath();
      x.moveTo(i * 130, 0);
      x.lineTo(i * 130 + 52, 0);
      x.lineTo(i * 130 + 52 - 420, 800);
      x.lineTo(i * 130 - 420, 800);
      x.fill();
    }
  if (n === "epic") {
    const r = 38,
      w = r * Math.sqrt(3);
    for (let j = 0; j < 15; j++)
      for (let i = 0; i < 13; i++) {
        const a = i * w + ((j % 2) * w) / 2,
          b = j * r * 1.5,
          v = Math.abs(Math.sin(i * 12.9 + j * 78.2) * 43.7) % 1;
        x.fillStyle = `hsla(${(v * 130 + a * 0.3 + b * 0.25) % 360},95%,62%,${0.06 + 0.3 * v * v})`;
        x.beginPath();
        for (let k = 0; k < 6; k++) {
          const q = (k * TAU) / 6 + Math.PI / 6;
          x.lineTo(a + Math.cos(q) * (r - 3), b + Math.sin(q) * (r - 3));
        }
        x.fill();
      }
  }
  if (n === "legendary")
    for (let i = 0; i < 40; i++) {
      const a = (i * TAU) / 40,
        d = 0.05;
      x.fillStyle = `hsla(${(i * 27) % 360},95%,62%,${i % 2 ? 0.24 : 0.1})`;
      x.beginPath();
      x.moveTo(402, 350);
      x.lineTo(402 + Math.cos(a - d) * 900, 350 + Math.sin(a - d) * 900);
      x.lineTo(402 + Math.cos(a + d) * 900, 350 + Math.sin(a + d) * 900);
      x.fill();
    }
  x.restore();
  // the edge, like metal
  const T = TIERS[n],
    g = x.createLinearGradient(0, 0, W, H),
    e = new Path2D();
  e.roundRect(0, 0, W, H, R);
  e.roundRect(B, B, W - B * 2, H - B * 2, R - 14);
  for (const [o, c] of [
    [0, "#fff"],
    [0.14, T.edge],
    [0.38, T.dark],
    [0.52, "#fff"],
    [0.62, T.edge],
    [0.86, T.dark],
    [1, "#fff"],
  ])
    g.addColorStop(o, c);
  x.globalAlpha = 0.62;
  x.fillStyle = g;
  x.fill(e, "evenodd");
  x.globalAlpha = 1;
}
function missing(card, w = 372) {
  // not found yet: only his outline, in the colour of its rarity
  const c = document.createElement("canvas");
  c.width = w;
  c.height = Math.round((w * H) / W);
  const x = c.getContext("2d");
  x.scale(w / W, w / W);
  const o = new Path2D(),
    T = TIERS[card.tier];
  o.roundRect(4, 4, W - 8, H - 8, R - 4);
  fill(x, o, "#171413");
  x.save();
  x.setLineDash([26, 20]);
  x.globalAlpha = 0.38;
  x.lineWidth = 6;
  x.strokeStyle = T.edge;
  x.stroke(o);
  x.restore();
  const k = document.createElement("canvas");
  k.width = W;
  k.height = H;
  const y = k.getContext("2d"),
    t = make(card, 1.43);
  t.desk = t.mousePic = t.extras = () => {};
  run(t, 2);
  t.draw();
  drawHero(y, t, "grid");
  y.globalCompositeOperation = "source-in";
  y.fillStyle = T.edge;
  y.fillRect(0, 0, W, H);
  x.save();
  x.beginPath();
  x.rect(34, 20, W - 68, deskY("grid") - 20);
  x.clip();
  x.globalAlpha = 0.17;
  x.drawImage(k, 0, 0);
  x.restore();
  x.globalAlpha = 0.3;
  line(x, P(`M70 ${deskY("grid")}H${W - 70}`), 6, T.edge);
  x.globalAlpha = 1;
  x.fillStyle = "#a89f99";
  x.textAlign = "left";
  x.textBaseline = "alphabetic";
  x.font = "800 84px Sora";
  x.fillText("?", 60, 940);
  x.globalAlpha = 0.5;
  mark(x, card, [W - 86, 912, 1.25]);
  return c;
}

window.Cards = {
  missing,
  W,
  H,
  R,
  B,
  PL,
  CARDS,
  TIERS,
  STATS,
  make,
  run,
  act,
  still,
  drawBack,
  drawHero,
  drawFront,
  mark,
  scene: S,
  PLACE,
  kind,
  deskY,
  flat(card, w = 372, o = {}) {
    // the whole card in one picture
    const c = document.createElement("canvas");
    c.width = w;
    c.height = Math.round((w * H) / W);
    const x = c.getContext("2d");
    x.scale(w / W, w / W);
    const k = kind(card, o.grid),
      t = still(card, Math.max(0.7, (w / W) * PLACE[k][0] * 1.1)),
      edge = new Path2D(),
      ring = new Path2D();
    edge.roundRect(0, 0, W, H, R);
    x.clip(edge);
    drawBack(x, card);
    foil(x, card);
    x.save();
    clipWindow(x);
    drawHero(x, t, k);
    x.restore();
    drawFront(x, card, o);
    if (k === "full" || k === "epic" || (k === "grid" && card.tier === "epic")) {
      ring.rect(0, 0, W, deskY(k) - 7);
      ring.roundRect(B + 4, B + 4, W - B * 2 - 8, H - B * 2 - 8, R - 16);
      x.save();
      x.clip(ring, "evenodd");
      x.beginPath();
      x.rect(0, 0, W, deskY(k) - 7);
      x.clip();
      drawHero(x, t, k);
      x.restore();
    } // he comes out of the frame
    return c;
  },
  fonts: () =>
    Promise.all([
      document.fonts.load("800 40px Sora"),
      document.fonts.load("500 30px Geist"),
      document.fonts.load("700 30px Rajdhani"),
      document.fonts.load("500 30px 'Geist Mono'"),
    ]),
};
