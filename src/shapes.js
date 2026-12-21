// Shapes: neutral blocks that give experience when destroyed, and the shards they leave behind.
//
// Sharing without a server: the arena is a grid and every shape owns one square of it (a slot).
// Where a slot's shape stands is worked out from its slot number and generation (how many times it
// has come back), so all players agree without sending positions. Players only send the damage they
// dealt. Merging takes the newest generation and the lowest health, so copies always settle on the
// same answer, whatever order messages arrive in.

const shapeKinds = {
  square:   { hp: 24,  xp: 10,  radius: 19, height: 14, bump: 2, back: 12, colors: { top: "#cdbb9f", side: "#94836a" }, corners: 4 },
  triangle: { hp: 56,  xp: 25,  radius: 22, height: 16, bump: 3, back: 20, colors: { top: "#dd82a6", side: "#a34f73" }, corners: 3 },
  diamond:  { hp: 120, xp: 65,  radius: 25, height: 20, bump: 5, back: 35, colors: { top: "#58c2bb", side: "#2f827d" }, corners: 4, narrow: 0.66 },
  hexagon:  { hp: 320, xp: 200, radius: 40, height: 26, bump: 8, back: 60, colors: { top: "#7a80e6", side: "#474ca6" }, corners: 6 },
};
const GRID = 11;                        // 11 by 11 squares; the middle one stays empty for new players
const PLOT = (HALF * 2 - 200) / GRID;
const SHARD_SHARE = 0.3;                // a shard is worth this part of its shape, for whoever picks it up
const SHARD_LIFE = 20;                  // seconds
const BUMP_GAP = 0.5;                   // seconds between two crashes with the same thing

for (const k of Object.values(shapeKinds)) {
  // Drawn a little past the round hitbox at the corners, with the same area feel as the hitbox
  const reach = k.radius * (k.corners === 3 ? 1.3 : k.corners === 4 ? 1.2 : 1.06);
  k.outline = [];
  for (let c = 0; c < k.corners; c++) {
    const a = c * Math.PI * 2 / k.corners;
    k.outline.push([Math.cos(a) * reach, Math.sin(a) * reach * (k.narrow || 1)]);
  }
}

const shapes = [];
const shards = [];
const takenShards = new Map();   // key -> time, so a late copy of a taken shard never appears
const outbox = { hits: [], taken: [] }; // sent with the next state message

function placeShape(s) {
  const kind = shapeKinds[s.kind];
  const rand = makeRandom(s.slot * 7919 + s.gen * 104729 + 17);
  const room = PLOT / 2 - kind.radius - 12;
  for (let tries = 0; tries < 40; tries++) {
    s.x = s.cx + (rand() * 2 - 1) * room;
    s.y = s.cy + (rand() * 2 - 1) * room;
    const r = kind.radius;
    const grassy = isInBush(s.x - r, s.y - r) || isInBush(s.x + r, s.y - r) || isInBush(s.x - r, s.y + r) || isInBush(s.x + r, s.y + r);
    if (!grassy && Math.hypot(s.x - dummy.x, s.y - dummy.y) > 110) break;
  }
  s.angle = rand() * Math.PI * 2;
  s.spin = (rand() < 0.5 ? -1 : 1) * (0.15 + rand() * 0.2);
}

function resetShape(s, gen, hp, wait) {
  Object.assign(s, { gen, hp, wait, mine: 0, flash: 0, trail: undefined, barAlpha: 0, grow: 0, bumpedAt: -10 });
  placeShape(s);
}

// Lay out the slots once, the same for everyone. Hexagons stand in a ring around the middle,
// so the best experience is also the most contested.
{
  const rand = makeRandom(977);
  const plots = [];
  const mid = (GRID - 1) / 2;
  for (let i = 0; i < GRID; i++) for (let j = 0; j < GRID; j++) {
    if (i === mid && j === mid) continue;
    plots.push({ cx: (i - mid) * PLOT, cy: (j - mid) * PLOT, ring: Math.max(Math.abs(i - mid), Math.abs(j - mid)), order: rand() });
  }
  plots.sort((a, b) => a.order - b.order);
  const hexes = plots.filter((p) => p.ring === 2 || p.ring === 3).slice(0, 6);
  const rest = plots.filter((p) => !hexes.includes(p));
  const add = (p, kind) => {
    const k = shapeKinds[kind];
    const s = { slot: shapes.length, kind, cx: p.cx, cy: p.cy, radius: k.radius, maxHp: k.hp };
    resetShape(s, 0, k.hp, 0);
    s.grow = 1;
    shapes.push(s);
  };
  hexes.forEach((p) => add(p, "hexagon"));
  rest.forEach((p, n) => add(p, n < 16 ? "diamond" : n < 48 ? "triangle" : "square"));
}

const standing = (s) => s.wait <= 0;

// Damage from anyone. mine: true when it was your pellet or your body
function hurtShape(s, amount, mine) {
  if (!standing(s)) return;
  const dealt = Math.min(amount, s.hp);
  s.hp -= dealt;
  s.flash = 1;
  if (mine) {
    s.mine += dealt;
    outbox.hits.push([s.slot, s.gen, +amount.toFixed(1)]);
  }
  if (s.hp <= 0.01) breakShape(s);
}

function breakShape(s) {
  const k = shapeKinds[s.kind];
  shatter(s, k.colors);
  // Experience is shared by damage dealt, so nobody can steal the last hit
  const earned = Math.round(k.xp * Math.min(1, s.mine / k.hp));
  if (earned > 0) {
    popups.push({ target: { x: s.x - 30, y: s.y }, text: "+" + earned, color: k.colors.top, age: 0 });
    gainXp(earned);
  }
  const key = s.slot + "." + s.gen;
  if (!takenShards.has(key)) {
    shards.push({ key, kind: s.kind, x: s.x, y: s.y, age: 0, angle: s.angle, xp: Math.max(1, Math.round(k.xp * SHARD_SHARE)) });
  }
  resetShape(s, s.gen + 1, k.hp, k.back);
}

function takeShard(key) {
  takenShards.set(key, time);
  const i = shards.findIndex((h) => h.key === key);
  if (i >= 0) shards.splice(i, 1);
}

// ---------- Messages from other players ----------
const isCount = (v) => Number.isInteger(v) && v >= 0 && v < 1e6;

function receiveShapeNews(d) {
  if (Array.isArray(d.k)) for (const [slot, gen, amount] of d.k.slice(0, 40)) {
    const s = shapes[slot];
    if (!s || !isCount(gen) || !(amount > 0) || gen < s.gen) continue;
    if (gen > s.gen) resetShape(s, gen, s.maxHp, 0);
    s.wait = 0; // they can hit it, so it has already come back
    hurtShape(s, Math.min(amount, 60), false);
  }
  if (Array.isArray(d.t)) for (const key of d.t.slice(0, 20)) takeShard(String(key).slice(0, 16));
}

// The whole field in one message: generation, health and seconds until it returns, for each slot
function sendField() {
  net.send("field", { id: net.id, f: shapes.flatMap((s) => [s.gen, Math.ceil(s.hp), Math.ceil(Math.max(0, s.wait))]) });
}

function receiveField(d) {
  if (!Array.isArray(d.f) || d.f.length !== shapes.length * 3) return;
  shapes.forEach((s, i) => {
    const [gen, hp, wait] = d.f.slice(i * 3, i * 3 + 3);
    if (!isCount(gen) || !(hp > 0) || !(wait >= 0) || gen < s.gen) return;
    if (gen > s.gen) resetShape(s, gen, Math.min(hp, s.maxHp), Math.min(wait, 60));
    else s.hp = Math.min(s.hp, hp);
  });
}

// One player (the lowest id) repeats the field now and then, which repairs any lost message.
// When someone joins, the lowest id among those already here sends it right away.
const field = { timer: 5, asked: false };
function welcome(newcomer) {
  const others = [...net.remotes.keys()].filter((id) => id !== newcomer);
  if (others.every((id) => net.id < id)) { field.asked = true; field.timer = Math.min(field.timer, 0.3); }
}

function updateFieldSharing(dt) {
  field.timer -= dt;
  if (field.timer > 0) return;
  const leads = [...net.remotes.keys()].every((id) => net.id < id);
  if (net.remotes.size && (leads || field.asked)) sendField();
  field.timer = 5;
  field.asked = false;
}

// ---------- Every frame ----------
function shapeTouching(x0, y0, x1, y1, r) {
  for (const s of shapes) {
    if (!standing(s) || Math.abs(s.x - x1) > 120 || Math.abs(s.y - y1) > 120) continue;
    if (segmentHits(x0, y0, x1, y1, s.x, s.y, s.radius + r)) return s;
  }
  return null;
}

function updateShapes(dt) {
  const fade = Math.exp(-8 * dt);
  for (const s of shapes) {
    if (s.wait > 0) { s.wait -= dt; continue; }
    s.grow = Math.min(1, s.grow + dt * 3);
    s.angle += s.spin * dt;
    s.flash *= fade;
    updateBar(s, dt);
  }
  for (let i = shards.length - 1; i >= 0; i--) {
    const h = shards[i];
    h.age += dt;
    h.angle += dt;
    if (h.age > SHARD_LIFE) { shards.splice(i, 1); continue; }
    if (player.dead || h.age < 0.25 || Math.hypot(h.x - player.x, h.y - player.y) > 38) continue;
    popups.push({ target: { x: h.x - 30, y: h.y }, text: "+" + h.xp, color: shapeKinds[h.kind].colors.top, age: 0 });
    gainXp(h.xp);
    outbox.taken.push(h.key);
    takeShard(h.key);
  }
  for (const [key, at] of takenShards) if (time - at > SHARD_LIFE * 2) takenShards.delete(key);
  updateFieldSharing(dt);
}

function drawShape(s) {
  const k = shapeKinds[s.kind];
  const grow = 1 - (1 - s.grow) ** 3;
  drawSolid(s.x, s.y, s.angle, k, grow, s.flash);
}

// A prism in the same style as the player cubes: footprint shadow, lit sides, bevel, raised plate
function drawSolid(x, y, angle, k, scale, flash, lift = 0) {
  const outline = k.outline.map(([u, v]) => [u * scale, v * scale]);
  const h = k.height * scale;
  drawFootprint(x, y, angle, outline);
  const { place, top } = drawPrism({ x, y, angle, outline, z0: lift, z1: lift + h, lx: 0, ly: 0 }, k.colors);
  const plate = (f) => outline.map(([u, v]) => place(u * f, v * f, lift + h, 0));
  fillPoly(plate(0.62), shade(k.colors.top, 0.9), 3);
  fillPoly(plate(0.56), shade(k.colors.top, 1.1), 2);
  if (flash > 0.02) fillPoly(top, `rgba(255, 255, 255, ${(flash * 0.6).toFixed(3)})`);
}

function drawShard(h) {
  const k = shapeKinds[h.kind];
  // Blinks during its last three seconds
  if (h.age > SHARD_LIFE - 3 && Math.sin(h.age * 16) < 0) return;
  ctx.fillStyle = k.colors.top;
  ctx.globalAlpha = 0.14 + 0.05 * Math.sin(h.age * 4);
  ctx.beginPath();
  ctx.ellipse(h.x, Y(h.y), 20, 20 * TILT, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  drawSolid(h.x, h.y, h.angle, k, 9 / k.radius, 0, 5 + Math.sin(h.age * 4) * 2);
}
