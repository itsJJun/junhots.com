// The sounds of the pack, made on the spot (no files): a rip, a flip, a thump, a chord for what is rare.
export const Sfx = (window.Sfx = (() => {
  let ctx = null,
    on = true,
    out = null,
    noise = null;
  const log = [];
  function setup(c) {
    ctx = c;
    out = c.createDynamicsCompressor();
    const g = c.createGain();
    g.gain.value = 0.55;
    out.connect(g);
    g.connect(c.destination);
    noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const d = noise.getChannelData(0);
    let s = 7;
    for (let i = 0; i < d.length; i++) {
      s = (s * 16807) % 2147483647;
      d[i] = s / 1073741823.5 - 1;
    }
  }
  const env = (t, a, peak, d) => {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
    g.connect(out);
    return g;
  };
  const hiss = (t, a, peak, d, f0, f1, q = 1, type = "bandpass") => {
    const s = ctx.createBufferSource(),
      f = ctx.createBiquadFilter();
    s.buffer = noise;
    s.loop = true;
    f.type = type;
    f.Q.value = q;
    f.frequency.setValueAtTime(f0, t);
    f.frequency.exponentialRampToValueAtTime(f1, t + a + d);
    s.connect(f);
    f.connect(env(t, a, peak, d));
    s.start(t, (t * 7.3) % 1);
    s.stop(t + a + d + 0.05);
  };
  const tone = (t, type, f0, f1, a, peak, d) => {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(f1, t + a + d);
    o.connect(env(t, a, peak, d));
    o.start(t);
    o.stop(t + a + d + 0.05);
  };
  const pluck = (t, f, v, d = 0.9) => {
    tone(t, "triangle", f, f, 0.004, v, d);
    tone(t, "sine", f * 2, f * 2, 0.004, v * 0.35, d * 0.6);
    tone(t, "sine", f * 3.01, f * 3.01, 0.002, v * 0.12, d * 0.25);
  };
  const S = {
    drop: (t) => {
      tone(t, "sine", 120, 52, 0.004, 0.7, 0.22);
      hiss(t, 0.004, 0.25, 0.12, 900, 300);
    },
    crinkle: (t, v = 1) => {
      for (let i = 0; i < 5; i++)
        hiss(t + i * 0.028 + 0.01 * Math.sin(i * 9), 0.002, 0.12 * v, 0.03, 3800 + 900 * Math.sin(i * 5), 2600, 3);
    },
    rip: (t, v = 1) => {
      hiss(t, 0.003, 0.2 * v, 0.05, 2600 + 1200 * Math.sin(t * 91), 4200, 1.4);
      hiss(t, 0.002, 0.12 * v, 0.035, 6200, 5200, 2);
    },
    off: (t) => {
      hiss(t, 0.03, 0.35, 0.34, 1800, 6500, 0.8);
    },
    rise: (t) => {
      hiss(t, 0.12, 0.12, 0.4, 500, 2200, 0.7);
    },
    deal: (t) => {
      hiss(t, 0.01, 0.22, 0.09, 2400, 900, 0.9);
      tone(t + 0.05, "sine", 190, 120, 0.002, 0.14, 0.06);
    },
    hover: (t) => hiss(t, 0.003, 0.05, 0.03, 3000, 2200, 2),
    flip: (t) => {
      hiss(t, 0.03, 0.25, 0.13, 900, 3200, 0.8);
      tone(t + 0.15, "sine", 240, 150, 0.002, 0.25, 0.07);
    },
    slam: (t) => {
      tone(t, "sine", 150, 44, 0.003, 0.95, 0.26);
      hiss(t, 0.002, 0.4, 0.09, 1500, 300, 0.7);
      for (let i = 0; i < 4; i++) hiss(t + 0.05 + i * 0.03, 0.001, 0.12, 0.02, 3200 + i * 300, 2600, 5);
    },
    common: (t) => {
      pluck(t, 523.25, 0.16, 0.5);
    },
    rare: (t) => {
      [523.25, 783.99, 1046.5].forEach((f, i) => pluck(t + i * 0.06, f, 0.2, 0.8));
    },
    epic: (t) => {
      [392, 587.33, 783.99, 987.77, 1174.66].forEach((f, i) => pluck(t + i * 0.055, f, 0.2, 1.2));
    },
    charge: (t, d = 1) => {
      tone(t, "sawtooth", 70, 210, d * 0.9, 0.1, 0.08);
      hiss(t, d * 0.9, 0.16, 0.08, 300, 3800, 0.8);
      for (let i = 0; i < 10; i++)
        tone(t + d * (1 - (1 - i / 10) ** 1.7) * 0.96, "sine", 130, 70, 0.003, 0.22 + i * 0.03, 0.09);
    },
    legendary: (t) => {
      tone(t, "sine", 110, 38, 0.003, 1, 0.6);
      hiss(t, 0.002, 0.5, 0.5, 5200, 500, 0.5);
      [
        [392, 493.88, 587.33],
        [523.25, 659.25, 783.99, 1046.5],
        [587.33, 783.99, 987.77, 1174.66, 1567.98],
      ].forEach((c, k) =>
        c.forEach((f, i) => pluck(t + k * 0.17 + i * 0.012, f, k === 2 ? 0.17 : 0.12, k === 2 ? 2.2 : 0.6)),
      );
    },
  };
  return {
    log,
    render: async (len, rate = 48000) => {
      const c = new OfflineAudioContext(2, len * rate, rate);
      setup(c);
      for (const [n, t, a] of log) S[n](t, a);
      const b = await c.startRendering();
      ctx = null;
      return b;
    },
    play(n, a, at) {
      if (at !== undefined) {
        log.push([n, at, a]);
        return;
      }
      if (!on) return;
      try {
        if (!ctx) setup(new AudioContext());
        if (ctx.state === "suspended") ctx.resume();
        S[n](ctx.currentTime + 0.005, a);
      } catch {
        /* no sound here */
      }
    },
    get on() {
      return on;
    },
    set on(v) {
      on = v;
    },
  };
})());
