// Decorative scenery floating in the sea around the arena.
// Purely visual: nothing here collides with the player.
// Uses Y(), ctx, camera, palette, arena and HALF from game.js.

const sceneryColors = {
  islandTop: "#f6d2ac", islandFront: "#e0a57e",
  coralTop: "#f39a83", coralFront: "#cf6652",
  goldTop: "#ffd166", goldFront: "#e8963d",
  stoneTop: "#a197b8", stoneFront: "#6f6585",
  leafTop: "#86b27a", leafFront: "#5a8455",
};

// Small seeded random generator so the layout is the same on every load
function makeRandom(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = makeRandom(20261221);
const between = (a, b) => a + rand() * (b - a);
const pick = (list) => list[Math.floor(rand() * list.length)];

// A box: position relative to the item, size, colors, and whether it fades into the sea
function box(dx, dy, dz, w, d, h, top, front, fade = 0) {
  return { dx, dy, dz, w, d, h, top, front, fade };
}

function makePillar(cx, cy, z) {
  const height = between(140, 280);
  const c = sceneryColors;
  return [
    box(cx - 36, cy - 36, z, 72, 72, 16, c.stoneTop, c.stoneFront),
    box(cx - 22, cy - 22, z + 16, 44, 44, height, c.coralTop, c.coralFront),
    box(cx - 34, cy - 34, z + 16 + height, 68, 68, 18, c.goldTop, c.goldFront),
  ];
}

function makeTree(cx, cy, z) {
  const c = sceneryColors;
  const trunk = between(70, 110);
  const parts = [box(cx - 7, cy - 7, z, 14, 14, trunk, c.stoneTop, c.stoneFront)];
  const count = 3 + Math.floor(rand() * 3);
  for (let i = 0; i < count; i++) {
    const s = between(36, 58);
    parts.push(box(cx - s / 2 + between(-30, 30), cy - s / 2 + between(-20, 20),
      z + trunk - 10 + between(0, 40), s, s, s * 0.8, c.leafTop, c.leafFront));
  }
  return parts;
}

function makeStack(cx, cy, z) {
  const c = sceneryColors;
  const parts = [];
  let h = z;
  const levels = 2 + Math.floor(rand() * 2);
  for (let i = 0; i < levels; i++) {
    const s = between(40, 70) - i * 8;
    const col = pick([[c.coralTop, c.coralFront], [c.goldTop, c.goldFront], [c.islandTop, c.islandFront]]);
    parts.push(box(cx - s / 2 + between(-10, 10), cy - s / 2 + between(-10, 10), h, s, s, s * 0.7, col[0], col[1]));
    h += s * 0.7;
  }
  return parts;
}

// Build the scenery items in a ring around the arena
const scenery = [];
{
  const inner = HALF + arena.wall + 140;
  const outer = HALF + 1300;
  const spacing = 230;
  let attempts = 0;
  while (scenery.length < 160 && attempts < 8000) {
    attempts++;
    const x = between(-outer, outer);
    const y = between(-outer, outer);
    if (Math.max(Math.abs(x), Math.abs(y)) < inner) continue;
    if (scenery.some((s) => Math.hypot(s.x - x, s.y - y) < spacing)) continue;

    const c = sceneryColors;
    const kind = pick(["island", "island", "island", "stone", "stone"]);
    let parts;
    if (kind === "island") {
      const w = between(140, 280), d = between(120, 240);
      parts = [box(-w / 2, -d / 2, 0, w, d, 26, c.islandTop, c.islandFront, 160)];
      const extra = pick(["pillar", "tree", "tree", "stack", "none"]);
      if (extra === "pillar") parts.push(...makePillar(between(-w / 4, w / 4), between(-d / 4, d / 4), 26));
      if (extra === "tree") parts.push(...makeTree(between(-w / 4, w / 4), between(-d / 4, d / 4), 26));
      if (extra === "stack") parts.push(...makeStack(between(-w / 4, w / 4), between(-d / 4, d / 4), 26));
    } else {
      const s = between(40, 90);
      parts = [box(-s / 2, -s / 2, 0, s, s, between(10, 30), c.stoneTop, c.stoneFront, 60)];
    }
    // Draw low to high (base first), then back to front at the same height
    parts.sort((a, b) => a.dz - b.dz || (a.dy + a.d) - (b.dy + b.d));
    scenery.push({ x, y, z: between(-60, 10), bob: rand() * Math.PI * 2, parts });
  }
  scenery.sort((a, b) => a.y - b.y);
}

// Little light glints on the water
const glints = Array.from({ length: 220 }, () => ({
  x: between(-HALF - 2200, HALF + 2200),
  y: between(-HALF - 2200, HALF + 2200),
  phase: rand() * Math.PI * 2,
}));

function onScreen(x, y, pad) {
  return Math.abs(x - camera.x) < innerWidth / 2 + pad &&
         Math.abs((y - camera.y) * TILT) < innerHeight / 2 + pad + 400;
}

function drawGlints(time) {
  for (const g of glints) {
    if (!onScreen(g.x, g.y, 20)) continue;
    const a = 0.12 + 0.18 * (0.5 + 0.5 * Math.sin(time * 1.4 + g.phase));
    ctx.fillStyle = `rgba(190, 245, 240, ${a.toFixed(3)})`;
    ctx.fillRect(g.x - 5, Y(g.y) - 1.5, 10, 3);
  }
}

function drawBox(b, ox, oy, oz) {
  const x = ox + b.dx, y = oy + b.dy, z = oz + b.dz;
  // Front face, with an optional fade down into the sea
  if (b.fade > 0) {
    const top = Y(y + b.d, z + b.h);
    const g = ctx.createLinearGradient(0, top, 0, top + b.h + b.fade);
    g.addColorStop(0, b.front);
    g.addColorStop(1, "rgba(63, 158, 149, 0)");
    ctx.fillStyle = g;
    ctx.fillRect(x, top, b.w, b.h + b.fade);
  } else {
    ctx.fillStyle = b.front;
    ctx.fillRect(x, Y(y + b.d, z + b.h), b.w, b.h);
  }
  ctx.fillStyle = b.top;
  ctx.fillRect(x, Y(y, z + b.h), b.w, b.d * TILT);
}

function drawItem(item, time) {
  if (!onScreen(item.x, item.y, 400)) return;
  const z = item.z + Math.sin(time * 0.8 + item.bob) * 6;
  // Soft reflection shadow on the water
  ctx.fillStyle = "rgba(20, 60, 70, 0.18)";
  ctx.beginPath();
  const base = item.parts[0];
  ctx.ellipse(item.x + 16, Y(item.y + base.d * 0.6), base.w * 0.6, base.d * 0.35, 0, 0, Math.PI * 2);
  ctx.fill();
  for (const b of item.parts) drawBox(b, item.x, item.y, z);
}

// Items behind the arena's front edge are drawn before the arena, the rest after
const frontEdge = HALF + arena.wall;
function drawSceneryBack(time) {
  drawGlints(time);
  for (const s of scenery) if (s.y < frontEdge) drawItem(s, time);
}
function drawSceneryFront(time) {
  for (const s of scenery) if (s.y >= frontEdge) drawItem(s, time);
}
