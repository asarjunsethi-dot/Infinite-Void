// Bushes: patches of green blocks the player can hide in.
// Each patch is a set of grid cells; each cell is one block with spring physics.
// Uses ctx, Y, TILT, player, camera, time, HALF from game.js.

const CELL = 44;
const bushCells = new Set();
const blocks = [];

const grass = {
  top: ["#4aa457", "#4fac5c", "#469d53"],
  front: ["#2c7139", "#2f783c", "#296b36"],
  frontLow: "#1d4d28",
  tuft: ["#5cbb68", "#3f924c"],
  rim: "rgba(255, 255, 255, 0.14)",
  floorShade: "rgba(0, 0, 0, 0.32)",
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
  // One green block per cell, with small height steps so a patch looks like a clump
  for (const key of bushCells) {
    const i = Math.floor(key / 100000), j = key % 100000;
    const tone = Math.floor(rand() * 3);
    blocks.push({
      x: -HALF + i * CELL, y: -HALF + j * CELL, i, j,
      h: 27 + Math.floor(rand() * 3) * 5, // taller than a player cube so it fully hides them
      top: grass.top[tone], front: grass.front[tone],
      ox: 0, oy: 0, vx: 0, vy: 0,
    });
  }
  // A few small tufts on each top, from their own seed so the shared layout stays the same
  const tuftRand = makeRandom(99);
  for (const t of blocks) {
    t.tufts = [];
    for (let n = 0; n < 3; n++) {
      t.tufts.push({
        x: 5 + Math.floor(tuftRand() * (CELL - 18)), y: 5 + Math.floor(tuftRand() * (CELL * TILT - 14)),
        w: 5 + Math.floor(tuftRand() * 5), color: grass.tuft[n % 2],
      });
    }
  }
  blocks.sort((a, b) => a.y - b.y);
}

const grassPhysics = { stiffness: 90, damping: 8, reach: 56, maxBend: 9 };

function nearCamera(x, y, pad) {
  return Math.abs(x - camera.x) < innerWidth / 2 + pad &&
         Math.abs((y - camera.y) * TILT) < innerHeight / 2 + pad + 60;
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
  for (const t of blocks) {
    if (Math.abs(t.y + CELL / 2 - y) > 30 || Math.abs(t.x + CELL / 2 - x) > 30) continue;
    t.vx += dx * 50; t.vy += dy * 50;
  }
}

function visibleCells(fn) {
  const l = cellOf(camera.x - innerWidth / 2) - 1, r = cellOf(camera.x + innerWidth / 2) + 1;
  const tp = cellOf(camera.y - innerHeight / 2 / TILT) - 1, b = cellOf(camera.y + innerHeight / 2 / TILT) + 2;
  for (let i = l; i <= r; i++) for (let j = tp; j <= b; j++) if (hasCell(i, j)) fn(i, j);
}

// Soft shadow on the floor in front of each patch (a gradient, so no hard edge)
function drawBushBeds() {
  visibleCells((i, j) => {
    if (hasCell(i, j + 1)) return;
    const x = -HALF + i * CELL, y = Y(-HALF + (j + 1) * CELL);
    const g = ctx.createLinearGradient(0, y, 0, y + 22);
    g.addColorStop(0, grass.floorShade);
    g.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = g;
    ctx.fillRect(x + 4, y, CELL, 22);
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

  // Front face: bottom stays planted, top follows the bend
  const g = ctx.createLinearGradient(0, topFront, 0, base);
  g.addColorStop(0, t.front);
  g.addColorStop(1, grass.frontLow);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(x, base);
  ctx.lineTo(x + c, base);
  ctx.lineTo(x + c + sx, topFront);
  ctx.lineTo(x + sx, topFront);
  ctx.closePath();
  ctx.fill();

  // Top face
  ctx.fillStyle = t.top;
  ctx.fillRect(x + sx, topBack, c + 0.5, topFront - topBack + 0.5);
  for (const f of t.tufts) {
    ctx.fillStyle = f.color;
    ctx.fillRect(x + sx * 1.3 + f.x, topBack + f.y, f.w, 4);
  }
  // Thin light rim on the top's front edge for a crisp block read
  ctx.fillStyle = grass.rim;
  ctx.fillRect(x + sx, topFront - 2, c + 0.5, 2);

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
