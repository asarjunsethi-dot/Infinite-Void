// Bushes: patches of green blocks the player can hide in.
// Each patch is a set of grid cells; each cell is one block with spring physics.
// Uses ctx, Y, TILT, player, camera, time, HALF from game.js.

const CELL = 44;
const bushCells = new Set();
const blocks = [];
const blockAt = new Map(); // cell key -> its block

const grass = {
  // By height: taller blocks catch more light
  top: { 27: "#3f9a5b", 32: "#48a865", 37: "#54b772" },
  front: "#2b7348",
  frontLow: "#174330",
  rim: "rgba(210, 255, 220, 0.28)",
  floorShade: "rgba(0, 0, 0, 0.34)",
};
const leafColors = Object.values(grass.top);

function makeRandom(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const CELLS = Math.ceil((HALF * 2) / CELL);
const grassy = new Uint8Array(CELLS * CELLS); // 1 where grass stands: asked many times per frame, so a plain list
const cellKey = (i, j) => i * 100000 + j;
const cellOf = (v) => Math.floor((v + HALF) / CELL);
const hasCell = (i, j) => i >= 0 && j >= 0 && i < CELLS && j < CELLS && grassy[i * CELLS + j] === 1;

function isInBush(x, y) {
  return hasCell(cellOf(x), cellOf(y));
}

// True when any grass block touches the rectangle from (x0, y0) to (x1, y1)
function grassWithin(x0, y0, x1, y1) {
  for (let i = cellOf(x0); i <= cellOf(x1); i++) for (let j = cellOf(y0); j <= cellOf(y1); j++) if (hasCell(i, j)) return true;
  return false;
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
        const wet = inLake((i + 0.5) * CELL - HALF, (j + 0.5) * CELL - HALF, 60);
        const d = ((i - ci) / ax) ** 2 + ((j - cj) / ay) ** 2;
        if (d < 1 + (rand() - 0.5) * 0.5 && !wet) bushCells.add(cellKey(i, j));
      }
    }
  }
  // One green block per cell, with small height steps so a patch looks like a clump
  for (const key of bushCells) {
    const i = Math.floor(key / 100000), j = key % 100000;
    grassy[i * CELLS + j] = 1;
    rand(); // keeps the shared layout the same as in earlier versions
    const h = 27 + Math.floor(rand() * 3) * 5; // taller than a tank so it fully hides one
    blocks.push({ x: -HALF + i * CELL, y: -HALF + j * CELL, i, j, h, top: grass.top[h], ox: 0, oy: 0, vx: 0, vy: 0 });
  }
  // The light rim is only drawn where a front face shows below it
  const heights = new Map(blocks.map((t) => [cellKey(t.i, t.j), t.h]));
  for (const t of blocks) t.rim = !(heights.get(cellKey(t.i, t.j + 1)) >= t.h);
  blocks.sort((a, b) => a.y - b.y);
  for (const t of blocks) blockAt.set(cellKey(t.i, t.j), t);
}

const grassPhysics = { stiffness: 90, damping: 8, reach: 56, maxBend: 9 };

function nearCamera(x, y, pad) {
  return Math.abs(x - camera.x) < view.w / 2 + pad &&
         Math.abs((y - camera.y) * TILT) < view.h / 2 + pad + 60;
}

// Spring physics: moving bodies (you and other players) shove block tops aside, then they spring back
function updateBushes(dt, movers) {
  const { stiffness, damping, reach, maxBend } = grassPhysics;
  for (const t of blocks) {
    const cx = t.x + CELL / 2, cy = t.y + CELL / 2;
    if (!nearCamera(cx, cy, 80)) continue;
    let ax = -stiffness * t.ox - damping * t.vx;
    let ay = -stiffness * t.oy - damping * t.vy;
    for (const m of movers) {
      const speed = Math.hypot(m.vx, m.vy);
      if (speed < 10) continue;
      const dx = cx - m.x, dy = cy - m.y;
      const d = Math.hypot(dx, dy);
      if (d > reach) continue;
      const push = (1 - d / reach) * (speed / player.maxSpeed) * 900;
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

// Pellets nudge the blocks they fly through
function pushGrass(x, y, dx, dy) {
  if (!isInBush(x, y)) return;
  const ci = cellOf(x), cj = cellOf(y);
  for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) {
    const t = blockAt.get(cellKey(i, j));
    if (!t || Math.abs(t.y + CELL / 2 - y) > 30 || Math.abs(t.x + CELL / 2 - x) > 30) continue;
    t.vx += dx * 50; t.vy += dy * 50;
  }
}

function visibleCells(fn) {
  const l = cellOf(camera.x - view.w / 2) - 1, r = cellOf(camera.x + view.w / 2) + 1;
  const tp = cellOf(camera.y - view.h / 2 / TILT) - 1, b = cellOf(camera.y + view.h / 2 / TILT) + 2;
  for (let i = l; i <= r; i++) for (let j = tp; j <= b; j++) if (hasCell(i, j)) fn(i, j);
}

// A gradient is made once around zero and moved into place, instead of made again for every block
const fades = new Map();
function fade(key, y0, y1, from, to) {
  let g = fades.get(key);
  if (!g) {
    g = ctx.createLinearGradient(0, y0, 0, y1);
    g.addColorStop(0, from);
    g.addColorStop(1, to);
    fades.set(key, g);
  }
  return g;
}

// Soft shadow on the floor in front of each patch (a gradient, so no hard edge)
function drawBushBeds() {
  visibleCells((i, j) => {
    if (hasCell(i, j + 1)) return;
    const x = -HALF + i * CELL, y = Y(-HALF + (j + 1) * CELL);
    ctx.fillStyle = fade("bed", 0, 22, grass.floorShade, "rgba(0, 0, 0, 0)");
    ctx.translate(0, y);
    ctx.fillRect(x + 4, 0, CELL, 22);
    ctx.translate(0, -y);
  });
}

// One bush block: a front face and a top face. The top shifts with its bend,
// so the block leans like a soft cube when pushed.
function drawBushBlock(t, alpha) {
  const wind = Math.sin(time * 1.6 + t.x * 0.013 + t.y * 0.007) * 0.8;
  const sx = t.ox + wind, sy = t.oy * TILT * 0.5;
  const x = t.x, c = CELL, h = t.h;
  const base = Y(t.y + c);           // bottom front edge on the floor
  const topBack = Y(t.y, h) + sy;    // back edge of the top face
  const topFront = Y(t.y + c, h) + sy;
  ctx.globalAlpha = alpha;

  // Front face: bottom stays planted, top follows the bend. Not painted where the next block hides it.
  if (t.rim || player.inBush || Math.abs(t.ox) + Math.abs(t.oy) > 0.5) {
    ctx.fillStyle = fade(h, -h, 0, grass.front, grass.frontLow);
    ctx.translate(x, base);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(c, 0);
    ctx.lineTo(c + sx, topFront - base);
    ctx.lineTo(sx, topFront - base);
    ctx.closePath();
    ctx.fill();
    ctx.translate(-x, -base);
  }

  // Top face
  ctx.fillStyle = t.top;
  ctx.fillRect(x + sx, topBack, c + 0.5, topFront - topBack + 0.5);
  if (t.rim) {
    ctx.fillStyle = grass.rim;
    ctx.fillRect(x + sx, topFront - 1.5, c + 0.5, 1.5);
  }

  ctx.globalAlpha = 1;
}

// Visible blocks as sortable draw items, keyed by their center so a block covers a
// player standing in it. Blocks around you turn see-through while you are inside a bush.
function collectGrass() {
  const items = [];
  for (const t of blocks) {
    const cx = t.x + CELL / 2, cy = t.y + CELL / 2;
    if (!nearCamera(cx, cy, 60)) continue;
    let alpha = 1;
    if (player.inBush) {
      const d = Math.hypot(cx - player.x, cy - player.y);
      if (d < 80) alpha = 0.3 + 0.7 * (d / 80);
    }
    items.push({ y: cy, draw: () => drawBushBlock(t, alpha) });
  }
  return items;
}
