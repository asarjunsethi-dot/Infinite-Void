// The four ships of the Ascendants: their numbers and how they look. Ascending and how they fight is in ascend.js, the attacks
// that need more than a stream or a bolt in strikes.js.
//
// Whoever reaches level 150 may leave the tank behind and start again at level 1 as a ship. The element of the tank decides
// which ship (`ship` of a player, a place in shipList, or null for a tank), its class how the ship fights (`cls`, as before):
// sixteen attacks. shipOf(e) returns the ship together with the attack of its class. Its `form` has the same numbers as a
// class (classes.js), so the stats, health, messages and limits need no rules of their own.
//
// damage: of one hit. rate: seconds between two hits of a stream or two attacks. range: from the middle of the ship
// pellets: how many pieces one attack has, damage counts for each
// charge: hold to gather it. load: part of the rate it takes, least: the smallest that can be let go
// jet: a stream that flows while you shoot. on: seconds it lasts at most, rest: seconds until it is full again,
//   grow: seconds until it reaches its end, wide: half its width, push: units per second it shoves at first,
//   cone: radians to each side; it then reaches everyone in there
// strike: the kind of attack in strikes.js. Its numbers are explained there
// tired, least: whoever is pushed again and again is pushed less (shoveAlong in ascend.js)

const shipBase = {
  ship: true, regen: 15, body: 12, radius: 24, pellets: 1, pellet: 4000, cone: 0, spread: 0, zoom: 1, look: 130,
  kick: 0, push: 0, slide: 0, settle: 13, size: 36, turret: [16, 16], barrels: [], posts: false, muzzle: 42, streak: 0, bore: 0,
};
// What a ship keeps from the class of its tank. All ships have the same size
const shipBodies = [{ health: 150, speed: 315 }, { health: 190, speed: 300 }, { health: 125, speed: 305, look: 230 }, { health: 165, speed: 335, look: 90 }];
const shipList = [
  { id: "seraph", name: "Seraph", element: "flame", title: "Fire", attacks: [
    { attack: "Sunbeam", line: "A beam that burns hotter the longer it hits",
      numbers: { damage: 10, rate: 0.12, range: 440 }, jet: { on: 2.4, rest: 0.8, grow: 0.12, wide: 8, warm: 1.4, cold: 0.6, heat: [0.6, 1.4] } },
    { attack: "Furnace", line: "A wide cone of white hot metal, close up",
      numbers: { damage: 9, rate: 0.12, range: 255 }, jet: { on: 2, rest: 0.8, grow: 0.2, cone: 0.55, wide: 0 } },
    { attack: "Comet", line: "Hold to charge. It flies through everyone and its trail burns",
      numbers: { damage: 70, rate: 1.05, range: 640, pellet: 1050 }, charge: { load: 0.6, least: 0.35 }, strike: { kind: "comet", wide: 16, burns: 1.6, trail: 0.12 } },
    { attack: "Cluster", line: "Seven splinters that stick, then go off one by one",
      numbers: { damage: 28, rate: 0.72, range: 290, pellets: 7 }, strike: { kind: "cluster", full: 2, cone: 0.42, fly: 0.25, fuse: 0.35, apart: 0.05, size: 56 } },
  ] },
  { id: "leviathan", name: "Leviathan", element: "water", title: "Water", attacks: [
    { attack: "Water pump", line: "A jet that pushes enemies away",
      numbers: { damage: 8.3, rate: 0.12, range: 400 }, jet: { on: 2.1, rest: 0.8, grow: 0.22, wide: 14, push: 210, tired: 1.2, least: 0.3 } },
    { attack: "Tidal wave", line: "A wall of water that carries everyone along",
      numbers: { damage: 68, rate: 0.95, range: 380 }, strike: { kind: "wave", half: 84, time: 0.75, push: 330, tired: 1.4, least: 0.3 } },
    { attack: "Ice lance", line: "Hold to charge. A spear that breaks inside its target and chills",
      numbers: { damage: 66, rate: 1.2, range: 640, pellet: 1500 }, charge: { load: 0.62, least: 0.35 }, strike: { kind: "lance", wide: 9, splash: 85, part: 0.4, throws: 70, frost: 0.45 } },
    { attack: "Bubble burst", line: "A swarm of bubbles that burst and shove",
      numbers: { damage: 16, rate: 0.7, range: 310, pellets: 12 }, strike: { kind: "swarm", look: "bubble", full: 3, cone: 0.36, near: 0.65, time: 0.6, size: 15, throws: 12 } },
  ] },
  { id: "monolith", name: "Monolith", element: "earth", title: "Earth", attacks: [
    { attack: "Rift", line: "Rock bursts out of the floor, larger and larger",
      numbers: { damage: 69, rate: 0.85, range: 440, pellet: 1300 }, rift: { first: 76, apart: 52, small: 32, large: 56, near: 0.75, far: 1.25, stay: 0.6 } },
    { attack: "Boulder", line: "A great rock that rolls over everyone in its way",
      numbers: { damage: 75, rate: 0.85, range: 420 }, strike: { kind: "boulder", wide: 38, time: 0.8, throws: 60 } },
    { attack: "Obelisk", line: "Marks the spot you point at, then a needle of stone shoots up",
      numbers: { damage: 74, rate: 0.78, range: 620 }, strike: { kind: "obelisk", wait: 0.45, size: 68, stay: 0.8, throws: 60 } },
    { attack: "Shrapnel", line: "A storm of sharp stones, close up",
      numbers: { damage: 10, rate: 0.65, range: 290, pellets: 16 }, strike: { kind: "swarm", look: "stone", full: 5, cone: 0.42, near: 0.6, time: 0.4, size: 8, throws: 0 } },
  ] },
  { id: "zephyr", name: "Zephyr", element: "air", title: "Air", attacks: [
    { attack: "Thunder", line: "Hold to charge, let go to strike",
      numbers: { damage: 48, rate: 1.05, range: 450 }, charge: { load: 0.75, least: 0.35 }, bolt: { wide: 24, splash: 75, part: 0.4 } },
    { attack: "Thunderclap", line: "A wall of pressure that throws everyone back",
      numbers: { damage: 66, rate: 0.95, range: 270 }, strike: { kind: "clap", wait: 0.12, cone: 0.8, time: 0.28, throws: 95 } },
    { attack: "Skylance", line: "Hold to charge. A straight line of light through everyone",
      numbers: { damage: 64, rate: 1.3, range: 680 }, charge: { load: 0.72, least: 0.35 }, strike: { kind: "line", wide: 9 } },
    { attack: "Arc web", line: "Five arcs that jump from enemy to enemy",
      numbers: { damage: 8.5, rate: 0.8, range: 250, pellets: 5 }, strike: { kind: "web", cone: 0.75, most: 6, jump: 170, part: 2 } },
  ] },
];
for (const s of shipList) s.arms = s.attacks.map((k, cls) => {
  const form = { ...shipBase, ...shipBodies[cls], ...k.numbers, jet: k.jet, id: s.id, key: `${s.id}/${cls}`, name: s.name, line: k.line };
  return { ...k, id: s.id, name: s.name, element: s.element, title: s.title, form };
});
const jetOf = (c) => (c.ship && c.jet) || null;
const shipOf = (e) => (e.ship == null ? null : shipList[e.ship].arms[e.cls]);

// How strong somebody is, as the level of a tank. From tools/balance.js: a new ship equals a tank of about level 15, and
// passes a full one after its own level 40, because the four stats have to be earned again
const strengthOf = (level, ship) => (ship == null ? Math.min(100, level) : Math.min(110, Math.round(15 + 1.6 * level)));

// ---------- How they look ----------
// Everything is kept in here, because all files share their names. g is the canvas that is painted on
const shipArt = (() => {
  let g;
  const TAU = Math.PI * 2, HALO = 48; // the white circle of every Ascendant
  const paints = [
    { glow: "#ff7a3a", core: "#fff3cf", dark: { top: "#5a3a34", side: "#33201d" }, lit: { top: "#ff7a34", side: "#a83a18" } },
    { glow: "#4fb4ff", core: "#eaf8ff", dark: { top: "#2f5f8c", side: "#1b3a5a" }, lit: { top: "#8fd3ff", side: "#4c97c9" } },
    { glow: "#e0a660", core: "#fff0d8", dark: { top: "#6a5b52", side: "#3a312c" }, lit: { top: "#a8968a", side: "#62544b" } },
    { glow: "#9fe8d6", core: "#ffffff", dark: { top: "#48606a", side: "#2a3b43" }, lit: { top: "#d8f5ee", side: "#7fb8ab" } },
  ];
  const ivory = { top: "#f1efe8", side: "#a7a39a" }, barrel = { top: "#8a90a0", side: "#4a4f5c" }, amber = { top: "#ffb04a", side: "#c2551c" };
  const glass = { top: "#d5f0ff", side: "#6fb4e6" }, gem = { top: "#fff0d8", side: "#e0a660" };

  const rnd = (n) => { const v = Math.sin(n * 127.1 + 11.7) * 43758.5; return v - Math.floor(v); };
  const poly = (pts, fill) => { g.fillStyle = fill; g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); g.fill(); };
  const dot = (x, y, r, color) => { g.fillStyle = color; g.beginPath(); g.arc(x, y, Math.max(0, r), 0, TAU); g.fill(); };
  const line = (pts, color, w, alpha = 1) => {
    const before = g.globalAlpha;
    g.globalAlpha = before * Math.max(0, alpha);
    g.strokeStyle = color; g.lineWidth = w; g.lineCap = g.lineJoin = "round";
    g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.stroke();
    g.globalAlpha = before;
  };
  const glow = (x, y, r, color, alpha) => drawGlow(x, y, r, color, alpha * g.globalAlpha); // on ctx, which g is then

  // ---------- The circle ----------
  // Two flat pictures that turn against each other: the figure of the element, and the marks around it
  const figures = [[3, 1, 2], [6, 2, 2], [4, 1, 2], [5, 2, 1]]; // corners, how many are skipped, how often it is laid over itself
  const figureArt = (el) => artOf("halo" + el, 124, 124, (q) => {
    const [n, skip, times] = figures[el], r = HALO;
    q.strokeStyle = "#ffffff";
    for (const [w, a] of [[7, 0.13], [2.2, 0.95]]) {
      q.globalAlpha = a;
      q.lineWidth = w;
      q.beginPath(); q.arc(0, 0, r, 0, TAU); q.moveTo(r * 0.82, 0); q.arc(0, 0, r * 0.82, 0, TAU); q.stroke();
      q.lineWidth = w * 0.75;
      for (let k = 0; k < times; k++) {
        const water = el === 1, off = water ? k * TAU / 6 : k * Math.PI / n, corners = water ? 3 : n;
        q.beginPath();
        for (let i = 0; i <= corners; i++) { const a = off + i * skip * TAU / n; q.lineTo(Math.cos(a) * r * 0.82, Math.sin(a) * r * 0.82); }
        q.stroke();
      }
    }
  });
  const marksArt = () => artOf("haloMarks", 124, 124, (q) => {
    q.fillStyle = "#ffffff";
    for (let i = 0; i < 12; i++) {
      q.rotate(TAU / 12);
      q.globalAlpha = 0.95;
      q.fillRect(HALO * 0.87, -2.5, HALO * 0.08, 5);
      if (i % 3 === 0) { q.beginPath(); q.arc(HALO, 0, 4, 0, TAU); q.fill(); }
    }
  });
  function halo(el, x, y, size = 1, alpha = 1) {
    if (size <= 0) return;
    const t = calmMotion.matches ? 0 : time, before = ctx.globalAlpha;
    ctx.globalAlpha = before * alpha;
    drawGlow(x, Y(y), HALO * 1.55 * size, "#ffffff", (0.24 + 0.04 * Math.sin(t * 2)) * alpha);
    for (const [picture, turn] of [[figureArt(el), t * 0.25], [marksArt(), -t * 0.4]]) {
      ctx.save();
      ctx.translate(x, Y(y));
      ctx.scale(size, size * TILT);
      ctx.rotate(turn);
      ctx.drawImage(picture, -62, -62, 124, 124);
      ctx.restore();
    }
    ctx.globalAlpha = before;
  }

  // ---------- The ships ----------
  // A color on the way to another one: hits, ice and fire show on the whole ship
  const mixed = new Map();
  function mix(hex, to, part) {
    const step = Math.round(part * 16);
    if (!step) return hex;
    const key = hex + to + step;
    let c = mixed.get(key);
    if (!c) {
      if (mixed.size > 4000) mixed.clear();
      const at = (h, i) => parseInt(h.slice(i, i + 2), 16);
      c = "#" + [1, 3, 5].map((i) => Math.round(at(hex, i) + (at(to, i) - at(hex, i)) * step / 16).toString(16).padStart(2, "0")).join("");
      mixed.set(key, c);
    }
    return c;
  }
  let tint = []; // [[color, strength]] of the ship being painted
  const dyed = (hex) => tint.reduce((c, [to, part]) => mix(c, to, part), hex);

  function prism(out, x, y, a, z0, z1, paint) {
    const c = Math.cos(a), s = Math.sin(a), n = out.length, low = [], top = [];
    let area = 0;
    for (let i = 0; i < n; i++) {
      const [u, v] = out[i], q = out[(i + 1) % n], px = x + u * c - v * s, py = (y + u * s + v * c) * TILT;
      low.push([px, py - z0]); top.push([px, py - z1]);
      area += u * q[1] - q[0] * v;
    }
    const way = Math.sign(area), side = dyed(paint.side);
    for (let k = 0; k < n; k++) {
      const m = (k + 1) % n, normal = Math.atan2(-(out[m][0] - out[k][0]) * way, (out[m][1] - out[k][1]) * way) + a;
      if (Math.sin(normal) > 0.001) poly([low[k], low[m], top[m], top[k]], shade(side, 0.95 - 0.25 * Math.cos(normal)));
    }
    poly(top, dyed(paint.top));
  }
  const box = (l, w) => [[l / 2, -w / 2], [l / 2, w / 2], [-l / 2, w / 2], [-l / 2, -w / 2]];
  const hex = (r, w = r) => Array.from({ length: 6 }, (_, i) => [Math.cos(i * TAU / 6) * r, Math.sin(i * TAU / 6) * w]);
  const mirrored = (o) => o.map(([u, v]) => [u, -v]).reverse();

  const UP = 15; // how high they float
  const SIZE = 1.05;
  const levitate = (e) => UP + (calmMotion.matches ? 0 : 3 * Math.sin(time * 2 + (e.x || 0) * 0.001));

  // act: 0 to 1, how much it is attacking
  function hull(el, x, y, a, up, act, deck) {
    const e = paints[el], t = calmMotion.matches ? 0 : time, c = Math.cos(a), n = Math.sin(a), parts = [];
    const put = (u, v) => [x + (u * c - v * n) * SIZE, y + (u * n + v * c) * SIZE];
    const add = (out, u, v, da, z0, z1, p) => { const q = put(u, v); parts.push({ y: q[1], z: z0, draw: () => prism(out.map(([k, m]) => [k * SIZE, m * SIZE]), q[0], q[1], a + da, up + z0, up + z1, p) }); };
    if (el === 0) {
      for (const m of [-1, 1]) for (let i = 0; i < 3; i++) {
        const spread = 2.72 - i * 0.52 - act * 0.16 + 0.05 * Math.sin(t * 3 + i), l = 40 - i * 3, r = 13 + l / 2;
        add([[l / 2, 0], [l * 0.05, 6], [-l / 2, 3.5], [-l / 2, -3.5], [l * 0.05, -6]], Math.cos(spread) * r, m * Math.sin(spread) * r, m * spread, 2 + i * 2, 6 + i * 2, i === 1 ? amber : e.lit);
      }
      add([[34, 0], [10, 13], [-20, 10], [-26, 0], [-20, -10], [10, -13]], 0, 0, 0, 0, 9, ivory);
      add([[22, 0], [6, 8], [-16, 6], [-16, -6], [6, -8]], 0, 0, 0, 9, 13, deck);
    }
    if (el === 1) {
      const beat = Math.sin(t * 2.6) * 4, wing = [[16, 0], [12, 14], [-2, 30], [-16, 40], [-14, 24], [-20, 8], [-18, 0]];
      for (let i = 3; i > 0; i--) add(hex(8 - i * 1.4, 5 - i), -20 - i * 11, Math.sin(t * 3 - i * 0.8) * i * 2, 0, 1, 6 - i, i % 2 ? e.lit : e.dark);
      for (const m of [-1, 1]) {
        const o = m > 0 ? wing : mirrored(wing);
        add(o, 0, m * 8, 0, 1 + beat * 0.5, 6 + beat * 0.5, e.lit);
        add(o.map(([u, v]) => [u * 0.55 - 2, v * 0.6]), 0, m * 9, 0, 6 + beat * 0.5, 8 + beat * 0.5, deck);
      }
      add([[30, -5], [30, 5], [14, 13], [-16, 11], [-24, 0], [-16, -11], [14, -13]], 0, 0, 0, 0, 10, ivory);
      add(hex(11, 8), 4, 0, 0, 10, 15, glass);
    }
    if (el === 2) {
      const r = 30 + act * 5 + Math.sin(t * 1.8) * 1.5;
      for (let i = 0; i < 6; i++) {
        const q = (i + 0.5) * TAU / 6, bob = Math.sin(t * 2 + i) * 2;
        add([[8, -12], [8, 12], [-7, 9], [-7, -9]], Math.cos(q) * r, Math.sin(q) * r, q, 1 + bob, 13 + bob, i % 2 ? e.dark : e.lit);
      }
      add(hex(18), 0, 0, 0, 0, 8, ivory);
      add(hex(12), 0, 0, 0.5, 8, 13, deck);
      add([[6, 0], [0, 5], [-6, 0], [0, -5]], 0, 0, t, 14, 27, gem);
    }
    if (el === 3) {
      const wing = [[26, 9], [14, 20], [-6, 31], [-30, 34], [-14, 24], [-3, 13], [2, 7]], lift = Math.sin(t * 2.2) * 2;
      for (const m of [-1, 1]) {
        const o = m > 0 ? wing : mirrored(wing);
        add(o, 0, m, 0, 3 + lift, 7 + lift, e.lit);
        add(o.map(([u, v]) => [u * 0.7 - 2, v * 0.72 + m * 4]), 0, 0, 0, 7 + lift, 9 + lift, deck);
      }
      add([[20, 0], [4, 8], [-22, 5], [-28, 0], [-22, -5], [4, -8]], 0, 0, 0, 0, 9, ivory);
      for (const m of [-1, 1]) add([[13, m * -2], [11, m * 2], [-10, m * 3], [-10, m * -2]], 20 + act * 5, m * (9 + act * 3), 0, 8, 12, e.lit);
    }
    for (const p of parts.sort((p, q) => p.z - q.z || p.y - q.y)) p.draw();
    // The gun
    const ahead = (u) => [x + u * c * SIZE, y + u * n * SIZE], z = up + 9;
    prism(box(24 * SIZE, 9 * SIZE), ...ahead(26), a, z, z + 6, barrel);
    prism(box(5 * SIZE, 11 * SIZE), ...ahead(38), a, z - 1, z + 7, e.lit);
    // Its heart, which is brighter while it attacks
    const [hx, hy] = put(el === 3 ? 26 : el === 0 ? -4 : 2, 0), sy = Y(hy, up + 13);
    glow(hx, sy, 15 + act * 16, e.glow, 0.75);
    dot(hx, sy, 3 + act * 2, e.core);
    if (el === 3) for (let i = 0; i < 2; i++) {
      const p = put(26, -10), q = put(26, 10);
      arc([p[0], Y(p[1], up + 11)], [q[0], Y(q[1], up + 11)], 1.2, Math.floor(t * 14) + i, 0.4 + act * 0.6, 4);
    }
  }

  function paint(e, colors) {
    g = ctx;
    const x = e.x + (e.kx || 0), y = e.y + (e.ky || 0), up = levitate(e), a = e.angle || 0, act = e.act || 0;
    if (e.halo) halo(e.ship, x, y);
    ctx.fillStyle = "rgba(0, 0, 0, 0.32)";
    ctx.beginPath(); ctx.ellipse(x + 6, Y(y) + 7, 36, 28 * TILT, 0, 0, TAU); ctx.fill();
    tint = [];
    const cold = time < e.chillUntil ? 0.45 : 0.4 * frostOf(e);
    if (cold > 0.03) tint.push([ICE_TINT, cold]);
    if (aflame(e)) tint.push([HOT_TINT, 0.25]);
    if (e.flash > 0.06) tint.push([FLASH_TINT, Math.min(1, e.flash) * 0.6]);
    paintShards(e, x, y - 8, 20, true);
    paintFrost(e, x, y, true);
    hull(e.ship, x, y, a, up, act, colors);
    paintShards(e, x, y - 8, 20, false);
    paintBurning(e, x, y, 26);
    paintFrost(e, x, y, false);
  }
  // Where the front of the gun is on the floor, and how high
  const mouth = (e, far = 42) => [e.x + Math.cos(e.angle) * far, e.y + Math.sin(e.angle) * far, UP + 12];

  // ---------- Lightning ----------
  // A jagged path, split in half again and again, painted as one shape that grows thin, with forks
  function jag(p, q, seed, rough) {
    let pts = [p, q];
    for (let k = 0, off = rough; k < 4; k++, off *= 0.52) pts = pts.flatMap((a, i) => {
      const b = pts[i + 1];
      if (!b) return [a];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, d = (rnd(seed + i * 3.7 + k * 17) - 0.5) * 2 * off;
      return [a, [(a[0] + b[0]) / 2 - (b[1] - a[1]) / l * d, (a[1] + b[1]) / 2 + (b[0] - a[0]) / l * d]];
    });
    return pts;
  }
  function ribbon(pts, w0, w1, color, alpha) {
    const left = [], right = [], n = pts.length - 1;
    pts.forEach((p, i) => {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, w = (w0 + (w1 - w0) * i / n) / 2;
      const nx = -(b[1] - a[1]) / l * w, ny = (b[0] - a[0]) / l * w;
      left.push([p[0] + nx, p[1] + ny]); right.unshift([p[0] - nx, p[1] - ny]);
    });
    const before = g.globalAlpha;
    g.globalAlpha = before * Math.max(0, alpha);
    poly([...left, ...right], color);
    g.globalAlpha = before;
  }
  function strikeBolt(p, q, w, seed, alpha) {
    const d = Math.hypot(q[0] - p[0], q[1] - p[1]), main = jag(p, q, seed, d * 0.13), arms = [];
    for (const k of [3, 6, 9, 12]) {
      const a = main[k], b = main[k + 1], l = d * (0.16 + 0.16 * rnd(seed + k * 5));
      const dir = Math.atan2(b[1] - a[1], b[0] - a[0]) + (rnd(seed + k) > 0.5 ? 1 : -1) * (0.5 + 0.4 * rnd(seed + k * 2));
      arms.push(jag(a, [a[0] + Math.cos(dir) * l, a[1] + Math.sin(dir) * l], seed + k * 31, l * 0.16));
    }
    for (const [f, c, a] of [[4.6, "#4fc9b4", 0.22], [2.3, "#8ff0dc", 0.6], [1, "#ffffff", 1]]) {
      for (const m of arms) ribbon(m, w * f * 0.5, 0, c, alpha * a);
      ribbon(main, w * f, w * f * 0.65, c, alpha * a);
    }
  }
  function arc(p, q, w, seed, alpha, rough) {
    const m = jag(p, q, seed, rough);
    ribbon(m, w * 3, w * 3, "#8ff0dc", alpha * 0.4);
    ribbon(m, w, w, "#ffffff", alpha);
  }
  // Sparks that run to the prong while it charges
  function charging(e) {
    g = ctx;
    const c = e.load, [mx, my, mz] = mouth(e, 34), x = mx, y = Y(my, mz);
    glow(x, y, 20 + 42 * c, "#7fe8d2", 0.85);
    for (let i = 0; i < 5; i++) {
      const s = Math.floor(time * 15) + i * 13, a = rnd(s) * TAU, d = 22 + 26 * c;
      arc([x + Math.cos(a) * d, y + Math.sin(a) * d * TILT], [x, y], 1.6, s, 0.4 + 0.6 * c, 7);
    }
    dot(x, y, 3 + 8 * c, "#eafffa");
  }
  // b: { x, y, z: where it starts, tx, ty: where it strikes, at, power, seed }
  function boltFloor(b) {
    g = ctx;
    const u = time - b.at, late = 1 - u / 0.9, x = b.tx, y = Y(b.ty);
    glow(x, y, 95 * b.power, "#5fd9c4", 0.8 * late);
    for (let i = 0; i < 7; i++) {
      const a = i * TAU / 7 + b.seed, m = jag([x, y], [x + Math.cos(a) * 66 * b.power, Y(b.ty + Math.sin(a) * 66 * b.power)], i * 5 + b.seed, 9);
      ribbon(m, 7, 0, "#14191b", late);
      ribbon(m, 3.4, 0, "#8ff0dc", late);
    }
  }
  function boltSky(b) {
    g = ctx;
    const u = time - b.at, a = u < 0.18 ? 1 : 1 - (u - 0.18) / 0.2, seed = b.seed * 100 + Math.floor(u / 0.07) * 13, p = [b.x, Y(b.y, b.z)], z = [b.tx, Y(b.ty, 14)];
    if (a > 0) {
      glow(...p, 60, "#8ff0dc", a);
      strikeBolt(p, z, 7 * (0.4 + 0.6 * b.power) * (0.75 + 0.25 * a), seed, a);
      glow(...z, 64, "#b8fff0", a);
      const before = g.globalAlpha;
      g.globalAlpha = before * a;
      poly(Array.from({ length: 16 }, (_, i) => { const q = i * TAU / 16, l = (i % 2 ? 9 : 26 + 12 * rnd(seed + i)) * (0.5 + 0.5 * b.power); return [z[0] + Math.cos(q) * l, z[1] + Math.sin(q) * l * 0.85]; }), "#ffffff");
      g.globalAlpha = before;
    }
    if (u > 0.08) for (let i = 0; i < 3; i++) {
      const s = Math.floor(time * 13) + i * 11, q = rnd(s) * TAU;
      arc([z[0] + Math.cos(q) * 24, z[1] + Math.sin(q) * 18], [z[0] + Math.cos(q + 2) * 24, z[1] + Math.sin(q + 2) * 18], 1.8, s, 1 - u / 0.9, 9);
    }
  }

  // ---------- The beam of the Seraph and the jet of the Leviathan ----------
  function beam(e, far, heat) {
    g = ctx;
    const [mx, my, mz] = mouth(e), p = [mx, Y(my, mz)], z = [e.x + Math.cos(e.angle) * far, Y(e.y + Math.sin(e.angle) * far, shot.height)];
    const w = (5 + 8 * heat) * (1 + 0.1 * Math.sin(time * 40));
    if (far > 46) {
      line([p, z], "#ff5a1f", w * 2.6, 0.3);
      line([p, z], "#ff8a3a", w * 1.5, 0.75);
      line([p, z], heat > 0.6 ? "#ffffff" : "#ffe2a0", w * 0.6);
    }
    glow(...z, 26 + 26 * heat, "#ff7a3a", 0.9);
    glow(...p, 24, "#ffd27a", 0.8);
    for (let i = 0; i < 7; i++) {
      const u = (time * 2 + rnd(i)) % 1;
      g.globalAlpha = 1 - u;
      g.fillStyle = "#ffc46b";
      g.fillRect(z[0] + (rnd(i + 3) - 0.5) * 60 * u, z[1] - 40 * u * rnd(i + 9) - 4, 4, 4);
    }
    g.globalAlpha = 1;
  }
  // Layers of water between two edges, wider toward its round end. The points are given along and across the aim
  function jet(e, far, hits) {
    g = ctx;
    const from = Math.min(44, far - 4), n = 22, t = time, long = Math.max(4, far - from), c = Math.cos(e.angle), s = Math.sin(e.angle);
    const at = (u, v, z) => [e.x + u * c - v * s, Y(e.y + u * s + v * c, z)];
    const wide = (u) => 7 + 13 * u * Math.min(1, long / 180), high = (u) => UP + 10 - 9 * u * u;
    const shape = (f) => {
      const edge = (m) => Array.from({ length: n + 1 }, (_, i) => { const u = i / n; return at(from + long * u, m * (wide(u) * f + 2.2 * f * (1 - u) * Math.sin(u * 22 - t * 26 + m)), high(u)); });
      const head = Array.from({ length: 11 }, (_, i) => { const a = -Math.PI / 2 + i * Math.PI / 10; return at(far + Math.cos(a) * wide(1) * f * 0.95, Math.sin(a) * wide(1) * f, high(1)); });
      const tail = Array.from({ length: 5 }, (_, i) => { const a = Math.PI / 2 + i * Math.PI / 4; return at(from + Math.cos(a) * wide(0) * f, Math.sin(a) * wide(0) * f, high(0)); });
      return [...edge(-1), ...head, ...edge(1).reverse(), ...tail];
    };
    for (const [f, color] of [[1.28, "#1f6cb0"], [1, "#4fb4ff"], [0.64, "#9ad8ff"], [0.28, "#f2fbff"]]) poly(shape(f), color);
    for (let i = 0; i < 12; i++) {
      const u = (t * 2.6 + i / 12) % 1, v = (rnd(i) - 0.5) * 1.4 * wide(u), a = from + long * u;
      line([at(a, v, high(u)), at(Math.min(far, a + 26), v, high(u))], i % 3 ? "#eaf8ff" : "#2f8fdc", 2.4, 0.85);
    }
    glow(...at(from, 0, high(0)), 24, "#a9dcff", 0.8);
    if (!hits) return;
    // Round drops that spread over the enemy like a crown
    glow(...at(far, 0, 16), 50, "#7fcbff", 0.6);
    for (const [r, drop, color, z] of [[1, 9, "#4fb4ff", 19], [0.88, 6, "#d3efff", 21]]) for (let i = 0; i < 9; i++) {
      const a = -1.7 + i * 3.4 / 8, b = r * (1 + 0.22 * Math.sin(t * 17 + i * 2));
      dot(...at(far + Math.cos(a) * 17 * b, Math.sin(a) * 25 * b, z), drop, color);
    }
    dot(...at(far, 0, 19), 14, "#f2fbff");
    for (let i = 0; i < 14; i++) {
      const u = (t * 2 + rnd(i)) % 1, a = -1.9 + 3.8 * rnd(i * 7), d = 18 + 48 * u;
      g.globalAlpha = 1 - u * u;
      dot(...at(far + Math.cos(a) * d * 0.7, Math.sin(a) * d * 1.15, 16 + 95 * u * (1 - u) * rnd(i + 5)), 4.6 - 3.4 * u, i % 3 ? "#d9f1ff" : "#5cbcff");
    }
    g.globalAlpha = 1;
  }

  // ---------- The slabs of the Monolith ----------
  // Six sides that lean and narrow, a flat bright top, and light in the crack below. Every slab is painted once and then
  // stretched as it rises. size: 0 to 1
  function slab(x, y, i, size, k, rise, flip) {
    if (rise <= 0.02) return;
    const r = (14 + 15 * size) * (k ? 0.6 : 1), h = (30 + 62 * size) * (k ? 0.48 : 1), lean = (14 + 10 * size) * (k ? 0.45 : 1), w = r * 2.6 + lean * 2 + 6, tall = h + r * 2.6;
    const picture = artOf(`slab${i}/${k}`, w, tall, (q) => {
      const main = g;
      g = q;
      const turn = i * 1.3 + k * 2.1, foot = tall / 2 - r * 1.15;
      const level = (f, z, dx) => Array.from({ length: 6 }, (_, j) => { const a = turn + j * TAU / 6, far = r * f * (0.82 + 0.36 * rnd(j * 3 + turn * 10)); return [dx + Math.cos(a) * far, foot + Math.sin(a) * far * TILT - z]; });
      const low = level(1, 0, 0), mid = level(0.86, h * 0.55, lean * 0.4), top = level(0.3, h, lean), faces = [];
      for (const [a, b, up] of [[low, mid, 0], [mid, top, 0.16]]) for (let j = 0; j < 6; j++) {
        const next = (j + 1) % 6, m = turn + (j + 0.5) * TAU / 6;
        if (Math.sin(m) > -0.35) faces.push([Math.sin(m) + up, [a[j], a[next], b[next], b[j]], 0.82 - 0.34 * Math.cos(m) + up]);
      }
      for (const [, points, light] of faces.sort((a, b) => a[0] - b[0])) poly(points, shade("#75645a", light * 1.08));
      poly(top, "#cbb7a4");
      const s = low[1], m = mid[1];
      line([s, [(s[0] * 2 + m[0]) / 3 + 3, (s[1] * 2 + m[1]) / 3], m, [(m[0] + top[2][0]) / 2, (m[1] + top[2][1]) / 2]], "#ff9a3a", 2.2, 0.95);
      line([s, m], "#ffe2a0", 0.8, 0.6);
      g = main;
    });
    const foot = tall - r * 1.15;
    drawGlow(x, Y(y), r * 1.7, "#ffb04a", 0.5 * Math.min(1, rise));
    ctx.save();
    ctx.translate(x, Y(y));
    ctx.scale(flip ? -1 : 1, rise);
    ctx.drawImage(picture, -w / 2, -foot, w, tall);
    ctx.restore();
  }

  // ---------- The moment of ascending ----------
  // A column of white light on the ship that comes out of it. u: 0 to 1
  const lightArt = () => artOf("column", 128, 64, (q) => {
    const across = q.createLinearGradient(-64, 0, 64, 0), up = q.createLinearGradient(0, -32, 0, 32);
    for (let i = 0; i <= 16; i++) { const d = Math.abs(i / 8 - 1); across.addColorStop(i / 16, `rgba(255, 255, 255, ${(Math.max(0, 1 - d) ** 2.2).toFixed(3)})`); }
    q.fillStyle = across;
    q.fillRect(-64, -32, 128, 64);
    up.addColorStop(0, "rgba(0, 0, 0, 0)");
    up.addColorStop(0.95, "#000");
    up.addColorStop(1, "rgba(0, 0, 0, 0)");
    q.globalCompositeOperation = "destination-in";
    q.fillStyle = up;
    q.fillRect(-64, -32, 128, 64);
  });
  function column(x, y, u) {
    const wide = 95 * Math.min(1, u * 7) * (1 - u) ** 0.6, foot = Y(y);
    if (wide < 1) return;
    drawGlow(x, foot, wide * 1.3, "#ffffff", 0.8 * (1 - u));
    ctx.globalCompositeOperation = "lighter";
    ctx.drawImage(lightArt(), x - wide, foot - 620, wide * 2, 628);
    ctx.globalCompositeOperation = "source-over";
  }

  // The brushes, for strikes.js. on(canvas) says where they paint
  const kit = { TAU, rnd, poly, dot, line, glow, ribbon, jag, arc, strikeBolt, prism: (...a) => { tint = []; prism(...a); }, box, hex, on: (canvas) => { g = canvas; } };
  return { paint, halo, mouth, charging, boltFloor, boltSky, beam, jet, slab, column, kit };
})();
