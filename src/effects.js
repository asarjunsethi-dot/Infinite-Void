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
function arrive(e, colors) {
  e.bornAt = time;
  ring(e.x, e.y, glowOf(colors), 70);
  playSound("arrive", e.x, e.y);
}

// A knocked out block breaks into small cubes of its own colors
function shatter(e, colors) {
  ring(e.x, e.y, glowOf(colors), (e.radius || combat.radius) * 2.4, 0.4);
  for (let i = 0; i < 22; i++) {
    const a = Math.random() * Math.PI * 2, v = 50 + Math.random() * 170;
    addParticle({
      x: e.x + spread(12), y: e.y + spread(12), z: Math.random() * 20,
      color: i % 3 ? glowOf(colors) : colors.side, size: 5 + Math.random() * 6, life: 0.6 + Math.random() * 0.5,
      vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: 90 + Math.random() * 150,
    });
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
  const speed = Math.hypot(e.vx || 0, e.vy || 0);
  if (speed < 60) return;
  e.stride = (e.stride || 0) + speed * dt;
  if (e.stride < 26) return;
  e.stride = 0;
  if (isInBush(e.x, e.y)) { leaf(e.x, e.y); return; }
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
  for (const r of net.remotes.values()) if (!r.dead && canSee(r)) footsteps(r, dt);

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
  if (calmMotion.matches || effects.shake < 0.1) return { x: 0, y: 0 };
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
