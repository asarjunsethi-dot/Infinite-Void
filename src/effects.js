// Effects: small cube particles, screen shake, hit marker and screen edge shading.
// Everything here is only for show: nothing in this file changes who gets hit or for how much.
// Uses ctx, Y, TILT, time, mouse, player, combat, camera and nearCamera from the other files.

const particles = [];
const MAX_PARTICLES = 260;
const calmMotion = matchMedia("(prefers-reduced-motion: reduce)"); // system setting: no screen shake
const effects = { shake: 0, hitMarker: 0, hurt: 0, from: 0, fromAge: 9 };

function addParticle(p) {
  if (particles.length >= MAX_PARTICLES || !nearCamera(p.x, p.y, 40)) return;
  particles.push({ z: 0, vx: 0, vy: 0, vz: 0, size: 4, life: 0.5, age: 0, gravity: 500, alpha: 1, ...p });
}

const spread = (n) => (Math.random() - 0.5) * 2 * n;

// Bits thrown back from a surface that a pellet travelling along (dx, dy) struck
function sparks(x, y, dx, dy, color, count = 5) {
  for (let i = 0; i < count; i++) {
    addParticle({
      x, y, z: shot.height, color, size: 2 + Math.random() * 2.5, life: 0.25 + Math.random() * 0.2,
      vx: -dx * 90 + spread(110), vy: -dy * 90 + spread(110), vz: 40 + Math.random() * 90,
    });
  }
}

// A ring that spreads over the floor: arriving, breaking, gaining a level
const rings = [];
function ring(x, y, color, size, life = 0.5) {
  if (nearCamera(x, y, 80)) rings.push({ x, y, color, size, life, age: 0 });
}

// A tank enters the arena
function arrive(e, colors, quiet) {
  e.bornAt = time;
  ring(e.x, e.y, glowOf(colors), 70);
  if (!quiet) playSound("arrive", e.x, e.y);
}

// A shape breaks into small cubes of its own color, more of them the bigger it was
function shatter(e, colors) {
  const size = e.radius || combat.radius;
  ring(e.x, e.y, glowOf(colors), size * 2.4, 0.4);
  if (inLake(e.x, e.y)) splash(e.x, e.y, size);
  for (let i = 0; i < 8 + size * 0.5; i++) {
    const a = Math.random() * Math.PI * 2, v = 50 + Math.random() * (110 + size * 2);
    addParticle({
      x: e.x + spread(size * 0.6), y: e.y + spread(size * 0.6), z: Math.random() * 20,
      color: i % 3 ? glowOf(colors) : colors.side, size: 4 + Math.random() * (3 + size * 0.12), life: 0.6 + Math.random() * 0.5,
      vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: 90 + Math.random() * 150,
    });
  }
}
function splash(x, y, size) {
  ring(x, y, "#cfeaff", size * 3, 0.9);
  for (let i = 0; i < 10; i++) addParticle({ x: x + spread(size), y: y + spread(size), z: 2, vx: spread(70), vy: spread(70), vz: 110 + Math.random() * 90, color: "#bfe4ff", size: 4, life: 0.6, alpha: 0.85 });
}

// ---------- A tank blows up ----------
// A flash and a wave of light, then its own body in pieces: four corners of the hull, the turret and the
// barrel. They tumble, lie on the scorched floor for a moment and sink away.
const wrecks = [];    // one entry for each piece
const scorches = [];  // { x, y, size, at }
const WRECK_TIME = 1.9, SCORCH_TIME = 7;

function wreck(e, colors) {
  const { x, y } = e, wet = inLake(x, y), glow = glowOf(colors), upper = colors.turret || colors, c = classOf(e), small = e.flying ? 0.5 : 1;
  if (!nearCamera(x, y, 200)) return;
  ring(x, y, "#ffffff", 60 * small, 0.28);
  ring(x, y, glow, 150 * small, 0.6);
  impacts.push({ x, y, age: -0.12, big: 5 * small });
  if (wet) splash(x, y, 30);
  else scorches.push({ x, y, size: 48 * small, at: time });
  if (e !== player) effects.shake = Math.max(effects.shake, 5 * small * Math.max(0, 1 - Math.hypot(x - player.x, y - player.y) / 600));
  const throwPiece = (angle, far, piece) => wrecks.push({ x: x + Math.cos(angle) * far, y: y + Math.sin(angle) * far, z: 4, at: time, angle: Math.random() * 6, spin: spread(9), vx: Math.cos(angle) * (90 + Math.random() * 110), vy: Math.sin(angle) * (90 + Math.random() * 110), vz: 130 + Math.random() * 120, ...piece });
  const half = (c.size || 32) * 0.46 * small, base = (e.bodyAngle || 0) + Math.PI / 4;
  for (let i = 0; i < 4; i++) throwPiece(base + i * Math.PI / 2 + spread(0.3), half * 0.6, { len: half * (0.8 + Math.random() * 0.4), wide: half * 0.9, high: 9 * small, colors });
  throwPiece(Math.random() * 7, 2, { len: half * 1.05, wide: half * 1.05, high: 9 * small, vz: 300, z: 12, colors: upper });
  if (!e.flying) throwPiece(e.angle || 0, 12, { len: half * 1.5, wide: 6, high: 5, vz: 210, z: 12, colors: gunmetal });
  for (let i = 0; i < 26 * small; i++) {
    const a = Math.random() * Math.PI * 2, v = 60 + Math.random() * 240;
    addParticle({ x, y, z: 10, color: i % 3 ? glow : "#ffe4a8", size: 3 + Math.random() * 5, life: 0.4 + Math.random() * 0.5, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: 60 + Math.random() * 200 });
  }
  if (!wet) for (let i = 0; i < 9 * small; i++) addParticle({ x: x + spread(18), y: y + spread(18), z: 8, vx: spread(26), vy: spread(26), vz: 30 + Math.random() * 40, color: i % 2 ? "#4a4e58" : "#6b707c", size: 12 + Math.random() * 8, life: 1 + Math.random() * 0.8, gravity: -14, alpha: 0.4 });
}

function updateWrecks(dt) {
  for (let i = wrecks.length - 1; i >= 0; i--) {
    const w = wrecks[i];
    if (time - w.at > WRECK_TIME) { wrecks.splice(i, 1); continue; }
    w.vz -= 640 * dt;
    w.x += w.vx * dt; w.y += w.vy * dt; w.z += w.vz * dt;
    w.angle += w.spin * dt;
    if (w.z < 0) { w.z = 0; w.vz *= -0.3; w.vx *= 0.5; w.vy *= 0.5; w.spin *= 0.4; }
  }
  while (scorches.length && time - scorches[0].at > SCORCH_TIME) scorches.shift();
}
function drawWreck(w) {
  const left = Math.min(1, (WRECK_TIME - (time - w.at)) * 2.2), high = Math.max(1, w.high * left);
  drawBox({ x: w.x, y: w.y, angle: w.angle, len: w.len * (0.5 + 0.5 * left), wide: w.wide * (0.5 + 0.5 * left), z0: w.z, z1: w.z + high, lx: 0, ly: 0, round: 2 }, w.colors);
}
function drawScorches() {
  for (const s of scorches) {
    if (!nearCamera(s.x, s.y, s.size)) continue;
    const age = time - s.at, left = Math.min(1, (SCORCH_TIME - age) / 3);
    ctx.fillStyle = "#0b0c0f";
    for (const [r, a] of [[1, 0.28], [0.62, 0.4]]) {
      ctx.globalAlpha = a * left;
      ctx.beginPath(); ctx.ellipse(s.x, Y(s.y), s.size * r, s.size * r * TILT, 0, 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1;
    if (age < 1.6) drawGlow(s.x, Y(s.y), s.size * 1.1, "#ff7a3a", 0.6 * (1 - age / 1.6) ** 2);
  }
}

function leaf(x, y, dx = 0, dy = 0) {
  addParticle({
    x: x + spread(12), y: y + spread(12), z: 30, color: leafColors[Math.floor(Math.random() * 3)],
    size: 3 + Math.random() * 3, life: 0.5 + Math.random() * 0.4, gravity: 220,
    vx: dx * 60 + spread(50), vy: dy * 60 + spread(50), vz: 40 + Math.random() * 60,
  });
}

// Dust on the floor, or leaves in a bush, left every few steps by anyone you can see moving
function footsteps(e, dt) {
  if (e.ship != null) return;
  const speed = Math.hypot(e.vx || 0, e.vy || 0);
  if (speed < 60) return;
  e.stride = (e.stride || 0) + speed * dt;
  if (e.stride < 26) return;
  e.stride = 0;
  if (isInBush(e.x, e.y)) { leaf(e.x, e.y); return; }
  if (wading(e)) { ring(e.x, e.y, "#9fd0ee", 34, 0.7); return; }
  addParticle({
    x: e.x - e.vx / speed * 14 + spread(8), y: e.y - e.vy / speed * 14 + spread(8),
    color: "#8b8f99", size: 3 + Math.random() * 3, life: 0.4, alpha: 0.35, gravity: 0, vz: 10,
  });
}

function updateEffects(dt) {
  effects.shake *= Math.exp(-14 * dt);
  effects.hurt *= Math.exp(-5 * dt);
  effects.fromAge += dt;
  for (let i = rings.length - 1; i >= 0; i--) if ((rings[i].age += dt) >= rings[i].life) rings.splice(i, 1);
  effects.hitMarker = Math.max(0, effects.hitMarker - dt / 0.16);

  if (!player.dead) footsteps(player, dt);
  for (const r of foes()) if (!r.dead && !r.flying && canSee(r)) footsteps(r, dt);
  updateWrecks(dt);

  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.age += dt;
    if (p.age >= p.life) { particles.splice(i, 1); continue; }
    p.vz -= p.gravity * dt;
    p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
    if (p.z < 0) { p.z = 0; p.vz *= -0.35; p.vx *= 0.6; p.vy *= 0.6; }
  }
}

function drawParticle(p) {
  const left = 1 - p.age / p.life;
  const s = p.size * (0.4 + 0.6 * left), half = s / 2;
  const x = p.x - half, y = Y(p.y, p.z);
  ctx.globalAlpha = p.alpha * Math.min(1, left * 2);
  ctx.fillStyle = p.color;
  ctx.fillRect(x, y - s, s, s * TILT);
  ctx.fillStyle = shade(p.color, 0.68);
  ctx.fillRect(x, y - s + s * TILT, s, s * 0.6);
  ctx.globalAlpha = 1;
}

function drawRings() {
  for (const g of rings) {
    const left = 1 - g.age / g.life;
    const r = g.size * (0.3 + 0.7 * (1 - left ** 3));
    ctx.globalAlpha = left;
    ctx.strokeStyle = g.color;
    ctx.lineWidth = 3.5 * left + 0.5;
    ctx.beginPath();
    ctx.ellipse(g.x, Y(g.y), r, r * TILT, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

// A red arc around you on the side a hit came from, so a shot from off the screen is never a mystery
function drawHitFrom() {
  const left = 1 - effects.fromAge / 0.9;
  if (left <= 0) return;
  const x = innerWidth / 2 + (player.x - camera.x) * view.scale;
  const y = innerHeight / 2 + (Y(player.y, 8) - Y(camera.y)) * view.scale;
  const r = 62 * view.scale;
  ctx.globalAlpha = Math.min(1, left * 1.6);
  ctx.strokeStyle = "#ff6b6b";
  ctx.lineWidth = 4 * view.scale;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.ellipse(x, y, r, r * TILT, 0, effects.from - 0.32, effects.from + 0.32);
  ctx.stroke();
  ctx.globalAlpha = 1;
}

function shakeOffset() {
  if (calmMotion.matches || !prefs.shake || effects.shake < 0.1) return { x: 0, y: 0 };
  return { x: Math.sin(time * 71) * effects.shake, y: Math.cos(time * 83) * effects.shake };
}

// Screen edge shading. Two page elements (#shade is always there, #hurt is red) that the browser
// blends by itself, which costs far less than painting the whole screen again every frame.
function updateScreenEdges() {
  // Red edges: a pulse when hit, and a steady warning below the low health mark
  const low = player.dead ? 0 : Math.max(0, 1 - player.hp / (combat.low * tune.health)) * 0.45;
  const red = phase === "play" ? Math.min(0.6, low + effects.hurt * 0.25) : 0;
  set("hurt", red > 0.01 ? red.toFixed(2) : "0", (v) => { el("hurt").style.opacity = v; });
}

// A soft light. Each color is painted once and reused. Lights add up instead of covering things.
const glows = new Map();
function drawGlow(x, y, r, color, strength) {
  let sprite = glows.get(color);
  if (!sprite) {
    sprite = document.createElement("canvas");
    sprite.width = sprite.height = 64;
    const c = sprite.getContext("2d");
    const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, color);
    g.addColorStop(0.25, color + "88");
    g.addColorStop(1, color + "00");
    c.fillStyle = g;
    c.fillRect(0, 0, 64, 64);
    glows.set(color, sprite);
  }
  if (r <= 0) return;
  const alpha = ctx.globalAlpha;
  ctx.globalAlpha = Math.max(0, Math.min(1, strength));
  ctx.globalCompositeOperation = "lighter";
  ctx.drawImage(sprite, x - r, y - r, r * 2, r * 2);
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha = alpha;
}
