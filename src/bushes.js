// Bushes: tall grass patches the player can hide in.
// Each patch is a set of grid cells; each cell holds a few grass tufts with spring physics.
// Uses ctx, Y, TILT, player, camera, time, HALF from game.js.

const CELL = 44;
const bushCells = new Set();
const tufts = [];

const grassColors = ["#2f5a3d", "#376644", "#3f704b", "#467a51"];
const grassBed = "#1d2e23";

function makeRandom(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const cellKey = (i, j) => i * 100000 + j;
const cellOf = (v) => Math.floor((v + HALF) / CELL);

function isInBush(x, y) {
  return bushCells.has(cellKey(cellOf(x), cellOf(y)));
}

// Build the bush layout once, seeded so it is the same on every load
{
  const rand = makeRandom(4242);
  const cells = Math.floor(4000 / CELL);
  const patches = 22;
  for (let n = 0; n < patches; n++) {
    let ci, cj;
    do {
      ci = Math.floor(2 + rand() * (cells - 4));
      cj = Math.floor(2 + rand() * (cells - 4));
    } while (Math.hypot(ci - cells / 2, cj - cells / 2) < 8); // keep the spawn area clear
    const strip = rand() < 0.3;
    const rx = strip ? 5 + rand() * 4 : 2 + rand() * 3;
    const ry = strip ? 1 + rand() * 0.6 : 2 + rand() * 2.5;
    const [ax, ay] = rand() < 0.5 ? [rx, ry] : [ry, rx];
    for (let i = Math.floor(ci - ax - 1); i <= ci + ax + 1; i++) {
      for (let j = Math.floor(cj - ay - 1); j <= cj + ay + 1; j++) {
        if (i < 1 || j < 1 || i >= cells - 1 || j >= cells - 1) continue;
        const d = ((i - ci) / ax) ** 2 + ((j - cj) / ay) ** 2;
        if (d < 1 + (rand() - 0.5) * 0.5) bushCells.add(cellKey(i, j));
      }
    }
  }
  for (const key of bushCells) {
    const i = Math.floor(key / 100000), j = key % 100000;
    for (let k = 0; k < 3; k++) {
      tufts.push({
        x: -HALF + (i + 0.15 + rand() * 0.7) * CELL,
        y: -HALF + (j + 0.15 + rand() * 0.7) * CELL,
        h: 30 + rand() * 14,
        lean: (rand() - 0.5) * 6,
        color: grassColors[Math.floor(rand() * grassColors.length)],
        ox: 0, oy: 0, vx: 0, vy: 0,
      });
    }
  }
  tufts.sort((a, b) => a.y - b.y);
}

const grassPhysics = { stiffness: 70, damping: 7, reach: 52, maxBend: 18 };

function nearCamera(x, y, pad) {
  return Math.abs(x - camera.x) < innerWidth / 2 + pad &&
         Math.abs((y - camera.y) * TILT) < innerHeight / 2 + pad + 60;
}

// Spring physics: the player's movement pushes tufts away, then they spring back
function updateBushes(dt) {
  const speed = Math.hypot(player.vx, player.vy);
  const { stiffness, damping, reach, maxBend } = grassPhysics;
  for (const t of tufts) {
    if (!nearCamera(t.x, t.y, 80)) continue;
    let ax = -stiffness * t.ox - damping * t.vx;
    let ay = -stiffness * t.oy - damping * t.vy;
    const dx = t.x - player.x, dy = t.y - player.y;
    const d = Math.hypot(dx, dy);
    if (d < reach && speed > 10) {
      const push = (1 - d / reach) * (speed / player.maxSpeed) * 1400;
      const nx = d > 0.01 ? dx / d : 0, ny = d > 0.01 ? dy / d : 0;
      ax += nx * push + player.vx * 0.6;
      ay += ny * push + player.vy * 0.6;
    }
    t.vx += ax * dt; t.vy += ay * dt;
    t.ox += t.vx * dt; t.oy += t.vy * dt;
    const bend = Math.hypot(t.ox, t.oy);
    if (bend > maxBend) { t.ox *= maxBend / bend; t.oy *= maxBend / bend; }
  }
}

// Pellets flick the grass they fly through
function pushGrass(x, y, dx, dy) {
  if (!isInBush(x, y)) return;
  for (const t of tufts) {
    if (Math.abs(t.y - y) > 26 || Math.abs(t.x - x) > 26) continue;
    t.vx += dx * 90; t.vy += dy * 90;
  }
}

function drawBushBeds() {
  ctx.fillStyle = grassBed;
  const l = cellOf(camera.x - innerWidth / 2) - 1, r = cellOf(camera.x + innerWidth / 2) + 1;
  const tp = cellOf(camera.y - innerHeight / 2 / TILT) - 1, b = cellOf(camera.y + innerHeight / 2 / TILT) + 2;
  for (let i = l; i <= r; i++) {
    for (let j = tp; j <= b; j++) {
      if (bushCells.has(cellKey(i, j))) {
        ctx.fillRect(-HALF + i * CELL, Y(-HALF + j * CELL), CELL + 0.5, CELL * TILT + 0.5);
      }
    }
  }
}

function drawTuft(t, alpha) {
  const wind = Math.sin(time * 1.6 + t.x * 0.013 + t.y * 0.007) * 1.6;
  const bx = t.x, by = Y(t.y);
  const tx = t.x + t.ox + t.lean + wind;
  const ty = Y(t.y + t.oy * 0.6) - t.h;
  const w = 13;
  ctx.globalAlpha = alpha;
  ctx.fillStyle = t.color;
  ctx.beginPath();
  ctx.moveTo(bx - w / 2, by);
  ctx.quadraticCurveTo(bx - w * 0.45 + (tx - bx) * 0.3, by - t.h * 0.55, tx, ty);
  ctx.quadraticCurveTo(bx + w * 0.45 + (tx - bx) * 0.3, by - t.h * 0.55, bx + w / 2, by);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;
}

// Visible tufts as sortable draw items. Grass around the player turns see-through
// while they are inside a bush, like peeking out of cover.
function collectGrass() {
  const items = [];
  for (const t of tufts) {
    if (!nearCamera(t.x, t.y, 40)) continue;
    let alpha = 1;
    if (player.inBush) {
      const d = Math.hypot(t.x - player.x, t.y - player.y);
      if (d < 70) alpha = 0.35 + 0.65 * (d / 70);
    }
    items.push({ y: t.y, draw: () => drawTuft(t, alpha) });
  }
  return items;
}
