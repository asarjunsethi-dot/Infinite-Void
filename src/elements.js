// The third evolution, at level 40: fire, water, earth or air. The same four for every class.
// An element puts an aura around the tank and changes what the main gun shoots, for as long as you have it:
//   fire   burning shots, the damage goes on for a while after a hit
//   water  icicles, every hit adds frost until the target freezes solid
//   earth  rocks that split into pieces when they strike something
//   air    blades of wind: shooting carries you along when you move away from where you aim
// The numbers are in partList (parts.js). As with parts, each player applies what reaches them.

// ribbons: the two bands of the aura. halo and core: the light at their heads. streak: the light behind a
// shot. bits: colors of the small pieces that fly off
const elementLook = {
  flame: { glow: "#ff7a3a", ribbons: ["#ff6326", "#ffb85c"], halo: "#ff9f4a", core: "#fff3cf", streak: "#ff8a3a", bits: ["#ffc46b", "#ff6a2a"] },
  water: { glow: "#4fb4ff", ribbons: ["#4fb4ff", "#a9dcff"], halo: "#7fcbff", core: "#eaf8ff", streak: "#8fd3ff", bits: ["#eaf8ff", "#8fd3ff"] },
  earth: { glow: "#d29a5a", ribbons: ["#a86c35", "#e3b377"], halo: "#e0a660", core: "#fff0d8", streak: "#c08a52", bits: ["#c79a66", "#7d5a36"] },
  air: { glow: "#9fe8d6", ribbons: ["#7fdcc6", "#e2fbf4"], halo: "#b8f5e6", core: "#ffffff", streak: "#b8f0e2", bits: ["#e2fbf4", "#9fe8d6"] },
};
const elementOf = (e) => classOf(e).element || null;

// ---------- Fire ----------
const FLAME = "#ff9a4a"; // the color of its damage numbers
// fit: how well an element suits the class that shoots (classes.js)
function ignite(e, by, amount) {
  const { part, time: seconds } = partList.flame.burn;
  if (!aflame(e)) playSound("ignite", e.x, e.y);
  e.aflameUntil = time + seconds;
  poison(e, by, amount * part, FLAME, seconds);
}
const aflame = (e) => time < e.aflameUntil;

// ---------- Water ----------
// Frost runs from 0 to 1. It slows a little on the way, melts when no more is added (the slowing goes with it), and at 1 the
// target is frozen: it cannot move for a moment and shoots slower. After that it cannot be frozen again at once.
// Players decide this for themselves and tell the others (net.js); bots are worked out by every game.
const frostOf = (e) => (e.frost ? Math.max(0, e.frost - Math.max(0, time - e.frostAt - partList.water.freeze.keep) * partList.water.freeze.melt) : 0);
const heldNow = (e) => time < e.heldUntil;
function addFrost(e, amount) {
  const k = partList.water.freeze;
  if (e.kind || (e !== player && !e.npc) || heldNow(e) || time < e.thawUntil) return;
  e.frost = frostOf(e) + amount / (maxOf(e) * k.need);
  e.frostAt = time;
  if (e.frost < 1) return;
  e.thawUntil = time + k.hold + k.rest;
  freeze(e, k.hold);
  if (e === player) { player.vx = player.vy = player.gustX = player.gustY = 0; sendStateNow(); }
}
function freeze(e, seconds) {
  if (!heldNow(e)) {
    playSound("freeze", e.x, e.y);
    ring(e.x, e.y, "#a9dcff", 70, 0.4);
    burstBits("water", e.x, e.y, 0, 0, 10);
  }
  e.frost = 0;
  e.heldUntil = time + seconds;
  chill(e, seconds, true);
}

// ---------- Earth ----------
// A rock that struck something at (p.x, p.y) flies apart. The directions follow from the shot itself, so
// every game sees the same pieces. The pieces pass whatever was struck, and do not split again
function splitRock(p, hit) {
  if (p.element !== "earth" || !p.parts) return;
  const k = partList.earth.split, n = p.split, first = Math.atan2(p.dy, p.dx) + Math.PI / n;
  burstBits("earth", p.x, p.y, p.dx, p.dy, 4);
  playSound("split", p.x, p.y);
  for (let i = 0; i < n; i++) {
    const a = first + i * Math.PI * 2 / n;
    let dx = Math.cos(a), dy = Math.sin(a);
    if (Math.abs(p.x) >= HALF && dx * p.x > 0) dx = -dx; // off the wall, not into it
    if (Math.abs(p.y) >= HALF && dy * p.y > 0) dy = -dy;
    projectiles.push({ x: p.x, y: p.y, dx, dy, dist: 0, start: 0, owner: p.owner, color: p.color, damage: p.damage * k.part, speed: k.speed, range: k.range,
      streak: 20, bore: p.bore * 0.62, splash: 0, parts: null, element: "earth", piece: true, back: true, done: hit && new Set([hit]) });
  }
}

// ---------- Air ----------
// Called with every shot of yours. It carries you only when you steer away from where you aim, so it never
// holds back a tank that attacks or stands still
function rideWind() {
  if (!hasPart(player, "air") || heldNow(player)) return;
  const bx = -Math.cos(player.angle), by = -Math.sin(player.angle), away = input.x * bx + input.y * by;
  if (away < 0.1) return;
  const k = partList.air.wind, push = k.speed * k.fade * tune.rate * away;
  player.gustX = (player.gustX || 0) + bx * push;
  player.gustY = (player.gustY || 0) + by * push;
  const speed = Math.hypot(player.gustX, player.gustY);
  if (speed > k.most) { player.gustX *= k.most / speed; player.gustY *= k.most / speed; }
  playSound("gust");
  for (let i = 0; i < 3; i++) addParticle({ x: player.x + spread(16), y: player.y + spread(16), z: 4, vx: -bx * 120 + spread(30), vy: -by * 120 + spread(30), vz: 10, color: elementLook.air.bits[i % 2], size: 4, life: 0.35, gravity: 0, alpha: 0.6 });
}
// Before walls and collisions, called by updatePlayer
function moveWithWind(dt) {
  if (!player.gustX && !player.gustY) return;
  if (player.dead) { player.gustX = player.gustY = 0; return; }
  player.x += player.gustX * wade(player) * dt;
  player.y += player.gustY * wade(player) * dt;
  const left = Math.exp(-partList.air.wind.fade * dt);
  player.gustX *= left;
  player.gustY *= left;
  if (Math.hypot(player.gustX, player.gustY) < 3) player.gustX = player.gustY = 0;
}

// What a shot with an element does to whatever it hit (called by landed in evolve.js)
function elementLanded(p, e, amount) {
  if (p.element === "flame") ignite(e, p.owner, amount * p.fit);
  if (p.element === "water") addFrost(e, amount * p.fit);
}

// ---------- Small pieces that fly off ----------
function burstBits(id, x, y, dx, dy, count) {
  const { bits } = elementLook[id], rise = id === "flame" ? 90 : id === "air" ? 30 : 60;
  for (let i = 0; i < count; i++) addParticle({ x, y, z: shot.height, color: bits[i % 2], size: 2.5 + Math.random() * (id === "earth" ? 4 : 2.5), life: 0.25 + Math.random() * 0.25,
    vx: -dx * 70 + spread(120), vy: -dy * 70 + spread(120), vz: rise + Math.random() * 60, gravity: id === "flame" ? -60 : id === "air" ? 0 : 500 });
}
// What a flying shot leaves behind it. Fewer when much is going on
const trailRate = { flame: 16, water: 6, earth: 5, air: 6 };
function shotTrail(p, dt) {
  if (Math.random() > trailRate[p.element] * dt * (1 - particles.length / MAX_PARTICLES)) return;
  const { bits } = elementLook[p.element], hot = p.element === "flame";
  addParticle({ x: p.x - p.dx * 10, y: p.y - p.dy * 10, z: shot.height, vx: p.dx * 60 + spread(20), vy: p.dy * 60 + spread(20), vz: hot ? 25 : 0, color: bits[Math.random() < 0.5 ? 0 : 1],
    size: hot ? 4 : 3, life: hot ? 0.4 : 0.3, gravity: hot ? -60 : 120, alpha: 0.8 });
}

// ---------- Pictures ----------
// Everything below is painted once, as sharp as this screen shows it, and copied from then on. Copying a picture
// that is much larger than it is shown is slow in Safari
let artSharp = 0;
const elementArt = new Map();
function artOf(key, w, h, draw) {
  const res = Math.min(3, Math.ceil(view.dpr * view.scale * 2) / 2);
  if (res !== artSharp) { artSharp = res; elementArt.clear(); }
  let picture = elementArt.get(key);
  if (!picture) {
    picture = document.createElement("canvas");
    picture.width = Math.ceil(w * res);
    picture.height = Math.ceil(h * res);
    const g = picture.getContext("2d");
    g.scale(picture.width / w, picture.height / h);
    g.translate(w / 2, h / 2);
    g.lineJoin = g.lineCap = "round";
    draw(g);
    elementArt.set(key, picture);
  }
  return picture;
}
const blob = (g, points, color) => { g.fillStyle = color; g.beginPath(); for (const [x, y] of points) g.lineTo(x, y); g.closePath(); g.fill(); };
// A soft cloud: smoke, and the cold mist around ice
const puffArt = (color) => artOf("puff" + color, 24, 24, (g) => {
  const soft = g.createRadialGradient(0, 0, 0, 0, 0, 12);
  soft.addColorStop(0, color + "cc");
  soft.addColorStop(0.5, color + "66");
  soft.addColorStop(1, color + "00");
  g.fillStyle = soft;
  g.fillRect(-12, -12, 24, 24);
});
const SMOKE = "#8b8f9c", MIST = "#d5efff";
// Clouds leaving a spot on the screen one after the other. rise: how far up they go, wide: how far apart
function puffs(x, y, count, wide, rise, size, color, strength) {
  const now = calmMotion.matches ? 0.4 : time, before = ctx.globalAlpha, picture = puffArt(color);
  for (let i = 0; i < count; i++) {
    const up = (now * 0.55 + i / count) % 1, s = size * (0.6 + up);
    ctx.globalAlpha = before * strength * Math.sin(Math.PI * up);
    ctx.drawImage(picture, x + Math.sin(i * 2.4 + 1) * wide * (0.6 + 0.4 * up) + 3 * Math.sin(up * 4 + i) - s / 2, y - rise * up - s / 2, s, s);
  }
  ctx.globalAlpha = before;
}
// Rocks are lit from the upper left whichever way they are turned, so each step of the turn has its own picture
const ROCK_TURNS = 10;
const rockArt = (turn) => artOf("rock" + turn, 20, 20, (g) => {
  const corners = [8, 6.6, 7.8, 6.2, 8, 7, 6.4], n = corners.length;
  const at = (i, f = 1) => { const a = (i / n + turn / ROCK_TURNS) * Math.PI * 2; return [Math.cos(a) * corners[i % n] * f, Math.sin(a) * corners[i % n] * f]; };
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) / n + turn / ROCK_TURNS) * Math.PI * 2, light = 0.5 - 0.5 * Math.cos(a - Math.PI / 4);
    blob(g, [at(i), at(i + 1), [0, 0]], shade("#a87443", 0.55 + 0.75 * light));
  }
  blob(g, Array.from({ length: n }, (_, i) => at(i, 0.52)), "#d9ac78");
});
// Shots point to the right
const shotArt = {
  // A molten drop: round in front, drawn out to a point behind
  flame: () => artOf("fireShot", 40, 18, (g) => {
    for (const [r, tail, color] of [[7.5, -19, "#ff5a1f"], [5.6, -10, "#ff9a3c"], [3.6, -2, "#fff3cf"]]) {
      g.fillStyle = color;
      g.beginPath();
      g.moveTo(tail, 0);
      g.lineTo(6, -r);
      g.arc(6, 0, r, -Math.PI / 2, Math.PI / 2);
      g.closePath();
      g.fill();
    }
  }),
  water: () => artOf("iceShot", 40, 18, (g) => {
    blob(g, [[18, 0], [4, -5], [-9, -4], [-14, -1], [-10, 1], [-13, 4], [3, 5]], "#5aaeea");
    blob(g, [[18, 0], [4, -5], [-9, -4], [-14, -1]], "#c9ecff");
    blob(g, [[18, 0], [3, -1.6], [-9, -1.2], [-14, -1], [-10, 1], [2, 1.4]], "#ffffff");
  }),
  air: () => artOf("windShot", 40, 18, (g) => {
    for (const [x, r, wide, color] of [[1, 8.8, 5, "#f2fffc"], [-7, 7, 3.6, "#a5ecd9"], [-14, 5, 2.4, "rgba(159, 232, 214, 0.65)"]]) {
      // A crescent: thick in the middle, thin at both ends
      g.fillStyle = color;
      g.beginPath();
      g.moveTo(x, -r);
      g.quadraticCurveTo(x + r * 1.5, 0, x, r);
      g.quadraticCurveTo(x + r * 1.5 - wide * 2, 0, x, -r);
      g.fill();
    }
  }),
};
// The head of a shot at (x, y) on the screen. size: 1 for a Normal tank
function drawElementShot(p, x, y, size) {
  if (p.element === "earth") {
    const s = 20 * size, turn = Math.floor((time * 2 + p.dx + p.start * 0.1) * ROCK_TURNS) % ROCK_TURNS;
    ctx.drawImage(rockArt((turn + ROCK_TURNS) % ROCK_TURNS), x - s / 2, y - s / 2, s, s);
    return;
  }
  const flicker = p.element === "flame" ? 1 + 0.14 * Math.sin(time * 45 + p.dist * 0.1) : 1;
  const flat = Math.hypot(p.dx, p.dy * TILT) || 1, cos = p.dx / flat, sin = p.dy * TILT / flat;
  ctx.save();
  ctx.transform(cos, sin, -sin, cos, x, y);
  ctx.drawImage(shotArt[p.element](), -20 * size * flicker, -9 * size, 40 * size * flicker, 18 * size);
  ctx.restore();
}

// One flame of the fire trail (evolve.js), standing on the floor at (x, y): a pointed drop with a bright heart
function drawTongue(x, y, wide, high, outer, inner, alpha = 1) {
  const before = ctx.globalAlpha;
  for (const [w, h, color] of [[wide, high, outer], [wide * 0.5, high * 0.58, inner]]) {
    ctx.globalAlpha = before * alpha;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x, y - h);
    ctx.quadraticCurveTo(x + w * 0.75, y - h * 0.3, x + w * 0.45, y);
    ctx.quadraticCurveTo(x, y + w * 0.3, x - w * 0.45, y);
    ctx.quadraticCurveTo(x - w * 0.75, y - h * 0.3, x, y - h);
    ctx.fill();
  }
  ctx.globalAlpha = before;
}

// ---------- Auras ----------
// All four are the same thing in other colors: two broken rings turning on the floor, and two ribbons that
// swim around the tank with a light at their heads. Only the bits that ride on the ribbons differ.
const AURA = 39; // distance from the tank
// The two rings on the floor: distance, width, strength, number of dashes, length of a dash, speed
const floorRings = [[AURA + 5, 1.6, 0.75, 7, 0.58, -0.45], [AURA - 4, 1, 0.4, 18, 0.15, 0.8]];

// A ribbon circling a tank: thin at its tail, wide at its head. height: angle -> how high it runs.
// Only the half behind (back) or in front of the tank is painted
function ribbon(x, y, head, long, wide, color, height, back) {
  const n = 8, before = ctx.globalAlpha;
  const px = (a) => x + Math.cos(a) * AURA, py = (a) => Y(y + Math.sin(a) * AURA, height(a));
  ctx.strokeStyle = color;
  ctx.lineCap = "round";
  for (let i = 0; i < n; i++) {
    const a = head - long * (1 - i / n), b = a + long / n;
    if (Math.sin((a + b) / 2) < 0 !== back) continue;
    const part = (i + 1) / n;
    ctx.globalAlpha = before * part;
    ctx.lineWidth = Math.max(0.8, wide * part);
    ctx.beginPath();
    ctx.moveTo(px(a), py(a));
    ctx.lineTo(px(b), py(b));
    ctx.stroke();
  }
  ctx.globalAlpha = before;
}

// The bits: how each element moves off its ribbon. up runs from 0 to 1 while a bit rises and fades
const auraBits = {
  flame: (x, y, i, up) => { // a glowing drop, with a breath of smoke above every other one
    if (i % 2) puffs(x, y - 6, 1, 0, 16, 13, SMOKE, 0.4);
    drawGlow(x, y - up * 8, 7 * (1 - up * 0.6), "#ffb347", 0.9 * ctx.globalAlpha);
  },
  earth: (x, y, i, up, now) => {
    const s = 9 + 3 * (i % 3), turn = Math.floor((now * 0.6 + i * 0.3) * ROCK_TURNS) % ROCK_TURNS;
    ctx.drawImage(rockArt(turn), x - s / 2, y - s / 2 - 3 - 5 * Math.sin(Math.PI * up), s, s);
  },
  air: (x, y, i, up) => {
    ctx.strokeStyle = "#e2fbf4";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(x, y - 4 - up * 16, 6 - 2 * up, 2.6, 0, up * 5 + i, up * 5 + i + 3.6);
    ctx.stroke();
  },
};

// back: the half behind the tank, painted before it; the other half is painted after it
function paintAura(p, x, y, back) {
  const id = elementOf(p);
  if (!id) return;
  const look = elementLook[id], before = ctx.globalAlpha, now = calmMotion.matches ? 0.4 : time;
  if (back) {
    drawGlow(x, Y(y), 66 + 4 * Math.sin(now * 3), look.glow, 0.42);
    // All dashes of a ring are one stroke, which costs far less than a dashed line
    ctx.strokeStyle = look.glow;
    ctx.lineCap = "butt";
    for (const [r, wide, alpha, count, long, turn] of floorRings) {
      ctx.globalAlpha = before * alpha;
      ctx.lineWidth = wide;
      ctx.beginPath();
      for (let i = 0; i < count; i++) {
        const a = now * turn + i * Math.PI * 2 / count;
        ctx.moveTo(x + Math.cos(a) * r, Y(y + Math.sin(a) * r));
        ctx.ellipse(x, Y(y), r, r * TILT, 0, a, a + long);
      }
      ctx.stroke();
    }
    ctx.globalAlpha = before;
  }
  for (const [k, turn, z] of [[0, 0, 12], [1, Math.PI, 16]]) {
    const height = (a) => z + 5 * Math.sin(a * 2 + now * 3 + turn), a = now * 2.2 + turn;
    ribbon(x, y, a, 2.3, 7, look.ribbons[k], height, back);
    const bits = auraBits[id];
    if (bits) for (let i = 0; i < 4; i++) {
      const at = a - 0.45 - i * 0.5, up = (now * 1.3 + i * 0.37 + k * 0.2) % 1;
      if (Math.sin(at) < 0 !== back) continue;
      ctx.globalAlpha = before * (1 - 0.18 * i) * (id === "earth" ? 1 : 1 - up * 0.85);
      bits(x + Math.cos(at) * AURA, Y(y + Math.sin(at) * AURA, height(at)), i + k, up, now);
    }
    ctx.globalAlpha = before;
    if (Math.sin(a) < 0 !== back) continue;
    const hx = x + Math.cos(a) * AURA, hy = Y(y + Math.sin(a) * AURA, height(a));
    drawGlow(hx, hy, 13, look.halo, 0.6);
    ctx.fillStyle = look.core;
    ctx.beginPath();
    ctx.arc(hx - 1, hy - 1, 2.6, 0, 7);
    ctx.fill();
  }
}

// ---------- What it looks like on whoever was hit ----------
// Frost on the way only tints a tank (tanks.js) and fills the ring above it (drawFrostSign in combat.js).
// Frozen, it stands inside an iceberg: a dark back behind it, clear facets in front
const bergArt = (back) => artOf("berg" + back, 84, 96, (g) => {
  g.translate(0, 18);
  if (back) { blob(g, [[-35, 8], [-31, -26], [-20, -34], [-9, -58], [6, -38], [18, -47], [33, -16], [36, 8], [14, 22], [-15, 22]], "#3f86c2"); return; }
  blob(g, [[-36, 12], [-31, -26], [-19, -14], [-15, 25]], "#d8f2ff");
  blob(g, [[-31, -26], [-20, -34], [-9, -58], [-1, -10], [-2, 29], [-15, 25], [-19, -14]], "#a5dafa");
  blob(g, [[-9, -58], [6, -34], [13, -4], [14, 26], [-2, 29], [-1, -10]], "#69b3ea");
  blob(g, [[6, -34], [18, -47], [21, -8], [13, -4]], "#c8eaff");
  blob(g, [[18, -47], [33, -16], [36, 12], [14, 26], [13, -4], [21, -8]], "#4c9bd8");
  g.strokeStyle = "#ffffff";
  g.lineWidth = 1.4;
  for (const line of [[[-9, -58], [-1, -10], [-2, 29]], [[18, -47], [21, -8], [13, -4], [6, -34]], [[-31, -26], [-19, -14], [-15, 25]]]) {
    g.beginPath();
    for (const [x, y] of line) g.lineTo(x, y);
    g.stroke();
  }
});
function paintFrost(p, x, y, back) {
  if (!heldNow(p)) {
    // It breaks: once, and not for a tank that comes back later
    if (p.iced && !p.dead && time - p.heldUntil < 0.3) { burstBits("water", p.x, p.y, 0, 0, 16); ring(p.x, p.y, "#d5efff", 60, 0.35); }
    p.iced = false;
    return;
  }
  p.iced = true;
  // Shoots up from the floor at once
  const size = (p.radius || combat.radius) / 22, grown = 0.45 + 0.55 * Math.min(1, (partList.water.freeze.hold - (p.heldUntil - time)) * 9);
  const w = 84 * size, h = 88 * size, foot = Y(y) + 6, before = ctx.globalAlpha;
  ctx.globalAlpha = before * (back ? 0.75 : 0.62);
  ctx.drawImage(bergArt(back), x - w / 2, foot - h * 0.75 * grown, w, h * grown);
  ctx.globalAlpha = before;
  if (!back) puffs(x, Y(y) + 14, 5, 34 * size, 12, 24, MIST, 0.5);
}
// Molten: heat at the foot of what burns, a line of melting metal around it, and a little smoke.
// Tanks also get a hot tint (tanks.js), light enough to still tell whose tank it is
function paintBurning(e, x, y, r) {
  if (!aflame(e)) return;
  const left = Math.min(1, (e.aflameUntil - time) * 2.5), now = calmMotion.matches ? 0.4 : time, before = ctx.globalAlpha;
  drawGlow(x, Y(y) + 6, r * 1.6, "#ff5a1f", (0.42 + 0.1 * Math.sin(now * 9)) * left * before);
  ctx.beginPath();
  for (let i = 0; i <= 16; i++) {
    const a = i / 16 * 3.5 - 0.18, far = r * 1.1 + 1.6 * Math.sin(a * 7 + now * 6);
    ctx.lineTo(x + Math.cos(a) * far, Y(y + Math.sin(a) * far, 1));
  }
  ctx.lineCap = ctx.lineJoin = "round";
  for (const [wide, color, strength] of [[7, "#ff4a14", 0.5], [3.4, "#ff9a2e", 1], [1.3, "#fff0b8", 1]]) {
    ctx.globalAlpha = before * left * strength;
    ctx.strokeStyle = color;
    ctx.lineWidth = wide;
    ctx.stroke();
  }
  ctx.globalAlpha = before * left;
  puffs(x, Y(y, 16), 3, r * 0.6, 34, 24, SMOKE, 0.75);
  ctx.globalAlpha = before;
}
