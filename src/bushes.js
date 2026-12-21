// Bushes: dense leafy patches the player can hide in.
// Each patch is a set of grid cells; each cell holds overlapping leaves with spring physics.
// Uses ctx, Y, TILT, player, camera, time, HALF from game.js.

const CELL = 44;
const bushCells = new Set();
const leaves = [];

const grass = {
  bed: "#2a6a37",       // ground under the leaves
  front: "#1b4524",     // dark front edge of a patch
  floorShade: "rgba(0, 0, 0, 0.3)",
  leaf: ["#3f9a4c", "#46a553", "#4fb05b"],
  light: ["#6cc96a", "#78d274", "#83da7c"],
};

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
const hasCell = (i, j) => bushCells.has(cellKey(i, j));

function isInBush(x, y) {
  return hasCell(cellOf(x), cellOf(y));
}

// Build the layout once, seeded so every player sees the same bushes
{
  const rand = makeRandom(4242);
  const cells = Math.floor(4000 / CELL);
  for (let n = 0; n < 22; n++) {
    let ci, cj;
    do {
      ci = Math.floor(2 + rand() * (cells - 4));
      cj = Math.floor(2 + rand() * (cells - 4));
    } while (Math.hypot(ci - cells / 2, cj - cells / 2) < 8);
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
  // Leaves sit in staggered rows, two rows per cell, so the patch looks like one dense mass
  for (const key of bushCells) {
    const i = Math.floor(key / 100000), j = key % 100000;
    for (let row = 0; row < 2; row++) {
      const offset = row ? 0.25 : 0;
      for (let col = 0; col < 2; col++) {
        const tone = Math.floor(rand() * 3);
        leaves.push({
          x: -HALF + (i + offset + 0.25 + col * 0.5 + (rand() - 0.5) * 0.15) * CELL,
          y: -HALF + (j + 0.3 + row * 0.5) * CELL,
          w: 26 + rand() * 6,
          h: 30 + rand() * 8,
          lean: (rand() - 0.5) * 0.25,
          leaf: grass.leaf[tone], light: grass.light[tone],
          ox: 0, oy: 0, vx: 0, vy: 0,
        });
      }
    }
  }
  leaves.sort((a, b) => a.y - b.y);
}

const grassPhysics = { stiffness: 70, damping: 7, reach: 52, maxBend: 16 };

function nearCamera(x, y, pad) {
  return Math.abs(x - camera.x) < innerWidth / 2 + pad &&
         Math.abs((y - camera.y) * TILT) < innerHeight / 2 + pad + 60;
}

// Spring physics: moving bodies (you and other players) push leaves aside, then they spring back
function updateBushes(dt, movers) {
  const { stiffness, damping, reach, maxBend } = grassPhysics;
  for (const t of leaves) {
    if (!nearCamera(t.x, t.y, 80)) continue;
    let ax = -stiffness * t.ox - damping * t.vx;
    let ay = -stiffness * t.oy - damping * t.vy;
    for (const m of movers) {
      const speed = Math.hypot(m.vx, m.vy);
      if (speed < 10) continue;
      const dx = t.x - m.x, dy = t.y - m.y;
      const d = Math.hypot(dx, dy);
      if (d > reach) continue;
      const push = (1 - d / reach) * (speed / player.maxSpeed) * 1400;
      const nx = d > 0.01 ? dx / d : 0, ny = d > 0.01 ? dy / d : 0;
      ax += nx * push + m.vx * 0.6;
      ay += ny * push + m.vy * 0.6;
    }
    t.vx += ax * dt; t.vy += ay * dt;
    t.ox += t.vx * dt; t.oy += t.vy * dt;
    const bend = Math.hypot(t.ox, t.oy);
    if (bend > maxBend) { t.ox *= maxBend / bend; t.oy *= maxBend / bend; }
  }
}

// Pellets flick the leaves they fly through
function pushGrass(x, y, dx, dy) {
  if (!isInBush(x, y)) return;
  for (const t of leaves) {
    if (Math.abs(t.y - y) > 26 || Math.abs(t.x - x) > 26) continue;
    t.vx += dx * 90; t.vy += dy * 90;
  }
}

function visibleCells(fn) {
  const l = cellOf(camera.x - innerWidth / 2) - 1, r = cellOf(camera.x + innerWidth / 2) + 1;
  const tp = cellOf(camera.y - innerHeight / 2 / TILT) - 1, b = cellOf(camera.y + innerHeight / 2 / TILT) + 2;
  for (let i = l; i <= r; i++) for (let j = tp; j <= b; j++) if (hasCell(i, j)) fn(i, j);
}

// Floor shadow, bed, and a dark front edge wherever a patch ends toward the camera
function drawBushBeds() {
  const edge = 12;
  visibleCells((i, j) => {
    const x = -HALF + i * CELL, y = -HALF + j * CELL;
    if (!hasCell(i, j + 1)) {
      ctx.fillStyle = grass.floorShade;
      ctx.fillRect(x + 6, Y(y + CELL), CELL, 16);
    }
  });
  visibleCells((i, j) => {
    const x = -HALF + i * CELL, y = -HALF + j * CELL;
    ctx.fillStyle = grass.bed;
    ctx.fillRect(x, Y(y) - edge, CELL + 0.5, CELL * TILT + 0.5);
    if (!hasCell(i, j + 1)) {
      ctx.fillStyle = grass.front;
      ctx.fillRect(x, Y(y + CELL) - edge, CELL + 0.5, edge);
    }
  });
}

// One leaf: a rounded teardrop rising from its base, leaning with its bend.
// Flat shading: the left half is lit.
function drawLeaf(t, alpha) {
  const wind = Math.sin(time * 1.6 + t.x * 0.013 + t.y * 0.007) * 1.4;
  const bx = t.x, by = Y(t.y);
  const w = t.w, h = t.h;
  const skew = (t.ox + wind) / h + t.lean;
  const squash = 1 - Math.max(-0.25, Math.min(0.25, t.oy / 60));
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(bx, by);
  ctx.transform(1, 0, -skew, squash, 0, 0);

  ctx.fillStyle = t.leaf;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(-w * 0.75, -h * 0.05, -w * 0.55, -h * 0.75, 0, -h);
  ctx.bezierCurveTo(w * 0.55, -h * 0.75, w * 0.75, -h * 0.05, 0, 0);
  ctx.fill();

  ctx.fillStyle = t.light;
  ctx.beginPath();
  ctx.moveTo(-w * 0.05, -h * 0.25);
  ctx.bezierCurveTo(-w * 0.5, -h * 0.35, -w * 0.4, -h * 0.8, 0, -h);
  ctx.quadraticCurveTo(-w * 0.12, -h * 0.6, -w * 0.05, -h * 0.25);
  ctx.fill();
  ctx.restore();
}

// Visible leaves as sortable draw items. Leaves around you turn see-through while you are
// inside a bush, so you can see yourself, like peeking out of cover.
function collectGrass() {
  const items = [];
  for (const t of leaves) {
    if (!nearCamera(t.x, t.y, 40)) continue;
    let alpha = 1;
    if (player.inBush) {
      const d = Math.hypot(t.x - player.x, t.y - player.y);
      if (d < 75) alpha = 0.3 + 0.7 * (d / 75);
    }
    items.push({ y: t.y, draw: () => drawLeaf(t, alpha) });
  }
  return items;
}
