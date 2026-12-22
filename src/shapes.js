// Shapes: neutral blocks that give experience when destroyed, and the shards they leave behind.
//
// Sharing without a server: the arena is a grid and every shape owns one square of it (a slot).
// Where a slot's shape stands is worked out from its slot number and generation (how many times it
// has come back), so all players agree without sending positions. Players only send the damage they
// dealt. Merging takes the newest generation and the lowest health, so copies always settle on the
// same answer, whatever order messages arrive in.

const shapeKinds = {
  square:   { hp: 24,  xp: 10,  radius: 19, height: 19, bump: 2, back: 12, colors: { top: "#cdbb9f", side: "#94836a" }, corners: 4 },
  triangle: { hp: 56,  xp: 25,  radius: 22, height: 20, bump: 3, back: 20, colors: { top: "#dd82a6", side: "#a34f73" }, corners: 3 },
  diamond:  { hp: 120, xp: 65,  radius: 25, height: 23, bump: 5, back: 35, colors: { top: "#58c2bb", side: "#2f827d" }, corners: 4, narrow: 0.66 },
  hexagon:  { hp: 320, xp: 200, radius: 40, height: 28, bump: 8, back: 60, colors: { top: "#7a80e6", side: "#474ca6" }, corners: 6 },
};
// In the lake: more experience for the same work, and back within seconds
Object.assign(shapeKinds, Object.fromEntries([
  ["pebble", 70, 55, 20, 17, 2, 5], ["gem", 180, 150, 30, 23, 4, 9], ["crystal", 460, 420, 45, 32, 8, 16], ["heart", 1200, 1200, 66, 44, 12, 40],
].map(([id, hp, xp, radius, height, bump, back]) => [id, { hp, xp, radius, height, bump, back, corners: 6, lake: true, colors: { top: "#b988f2", side: "#6b3fae" } }])));
const lakeStock = [["heart", 1], ["crystal", 4], ["gem", 8], ["pebble", 14]]; // from the middle outward
const GRID = 11;                        // 11 by 11 squares; the middle nine are the lake
const PLOT = (HALF * 2 - 200) / GRID;
const SHARD_SHARE = 0.3;                // a shard is worth this part of its shape, for whoever picks it up
const SHARD_LIFE = 20;                  // seconds
const BUMP_GAP = 0.5;                   // seconds between two crashes with the same thing

for (const [id, k] of Object.entries(shapeKinds)) {
  k.id = id;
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
  const room = kind.lake ? Math.max(0, 62 - kind.radius) : PLOT / 2 - kind.radius - 12;
  for (let tries = 0; tries < 40; tries++) {
    s.x = s.cx + (rand() * 2 - 1) * room;
    s.y = s.cy + (rand() * 2 - 1) * room;
    const r = kind.radius;
    const grassy = isInBush(s.x - r, s.y - r) || isInBush(s.x + r, s.y - r) || isInBush(s.x - r, s.y + r) || isInBush(s.x + r, s.y + r);
    if (!grassy && !(!kind.lake && inLake(s.x, s.y, r + 24))) break;
  }
  s.angle = rand() * Math.PI * 2;
  s.spin = (rand() < 0.5 ? -1 : 1) * (0.15 + rand() * 0.2) * (kind.lake ? 0.5 : 1);
}

function resetShape(s, gen, hp, wait) {
  Object.assign(s, { gen, hp, wait, mine: 0, flash: 0, trail: undefined, aflameUntil: 0, barAlpha: 0, grow: 0, bumpedAt: -10 });
  placeShape(s);
}

// Lay out the slots once, the same for everyone. Hexagons stand in a ring around the middle,
// so the best experience is also the most contested.
{
  const rand = makeRandom(977);
  const plots = [];
  const mid = (GRID - 1) / 2;
  for (let i = 0; i < GRID; i++) for (let j = 0; j < GRID; j++) {
    if (Math.max(Math.abs(i - mid), Math.abs(j - mid)) < 2) continue;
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
  // Each lake shape keeps to its own part of the water, spread like the seeds of a sunflower
  const wet = lakeStock.flatMap(([kind, count]) => Array(count).fill(kind));
  wet.forEach((kind, n) => {
    const a = n * 2.39996, r = n && 155 + (lake.radius - 240) * Math.sqrt((n - 1) / (wet.length - 2));
    add({ cx: Math.cos(a) * r, cy: Math.sin(a) * r }, kind);
  });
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
  shatter(s, k.colors, k);
  playSound("break", s.x, s.y);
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

// Generations only grow, and no faster than shapes can come back. Any number goes on the title, and for the first news after
// joining or after this device slept
const believable = (s, gen) => isCount(gen) && gen >= s.gen && (player.away || gen - s.gen <= 3 + (performance.now() - field.heardAt) / 4000);

function receiveShapeNews(d) {
  if (Array.isArray(d.k)) for (const hit of d.k.slice(0, 40)) {
    if (!Array.isArray(hit) || !inList(shapes, hit[0])) continue;
    const [slot, gen, amount] = hit, s = shapes[slot];
    if (!Number.isFinite(amount) || amount <= 0 || !believable(s, gen)) continue;
    if (!allowed(d.id, "shapes", 1000, 3000, Math.min(amount, 200))) continue; // or one player could clear the arena at once
    if (gen > s.gen) resetShape(s, gen, s.maxHp, 0);
    s.wait = 0; // they can hit it, so it has already come back
    hurtShape(s, Math.min(amount, 200), false);
  }
  if (Array.isArray(d.t)) for (const key of d.t.slice(0, 20)) {
    const [, slot, gen] = /^(\d{1,3})\.(\d{1,6})$/.exec(key) || [];
    if (slot && inList(shapes, +slot) && +gen <= shapes[slot].gen) takeShard(key); // never one that is still to come
  }
}

// The whole field in one message: generation, health and seconds until it returns, for each slot
function sendField() {
  field.heardAt = field.sentAt = performance.now();
  net.send("field", { id: net.id, f: shapes.flatMap((s) => [s.gen, Math.ceil(s.hp), Math.ceil(Math.max(0, s.wait))]) });
}

function receiveField(d) {
  if (!Array.isArray(d.f) || d.f.length !== shapes.length * 3 || !net.remotes.has(d.id) || !allowed(d.id, "field", 0.5, 3)) return;
  let doubts = 0;
  shapes.forEach((s, i) => {
    const [gen, hp, wait] = d.f.slice(i * 3, i * 3 + 3);
    if (!Number.isFinite(hp) || hp <= 0 || !Number.isFinite(wait) || wait < 0) return;
    if (!believable(s, gen)) { if (gen > s.gen) doubts++; return; }
    if (gen > s.gen) resetShape(s, gen, Math.min(hp, s.maxHp), Math.min(wait, shapeKinds[s.kind].back));
    else s.hp = Math.min(s.hp, hp);
  });
  if (!doubts) field.heardAt = performance.now(); // otherwise more is believed as time goes by, so two honest games always agree in the end
}

// One player (the lowest id) repeats the field now and then, which repairs any lost message.
// When someone opens the title or joins, the lowest id among those already here sends it right away,
// so a newcomer knows where every shape stands before a place to start is chosen.
const field = { timer: 5, asked: false, heardAt: -Infinity, sentAt: -Infinity };
function welcome(newcomer) {
  if (player.away) return; // the title screen only listens
  const others = [...net.remotes.keys()].filter((id) => id !== newcomer);
  if (others.every((id) => net.id < id)) { field.asked = true; field.timer = Math.min(field.timer, Math.max(0.3, 2 - (performance.now() - field.sentAt) / 1000)); }
}

function updateFieldSharing(dt) {
  field.timer -= dt;
  if (field.timer > 0) return;
  const leads = [...net.remotes.keys()].every((id) => net.id < id);
  if (!player.away && (field.asked || (net.remotes.size && leads))) sendField();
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
    playSound("pick", h.x, h.y);
    gainXp(h.xp);
    outbox.taken.push(h.key);
    takeShard(h.key);
  }
  for (const [key, at] of takenShards) if (time - at > SHARD_LIFE * 2) takenShards.delete(key);
  updateFieldSharing(dt);
}

function drawShape(s) {
  paintShape(s);
  paintShards(s, s.x, s.y, s.radius * 0.8, false);
  paintBurning(s, s.x, s.y, s.radius * 0.95);
}
function paintShape(s) {
  const k = shapeKinds[s.kind];
  if (s.grow < 1 || s.flash > 0.02) { drawSolid(s.x, s.y, s.angle, k, 1 - (1 - s.grow) ** 3, s.flash); return; }
  if (k.lake) drawRipples(s.x, s.y, s.radius + 4, 0.8);
  const p = pictureOf(k, s.angle), bob = k.lake && !calmMotion.matches ? 1.5 * Math.sin(time * 1.6 + s.slot) : 0;
  ctx.drawImage(p.canvas, s.x - p.left, Y(s.y) - p.up + bob, p.w, p.h);
}

// Resting shapes only turn, slowly. Each kind is painted once per step of its turn and reused, by
// every shape of that kind. A turn repeats after one side, so few steps are needed.
const TURN_STEP = Math.PI / 120;
const SHAPE_PIXELS = 2.4e7; // most pixels kept, about 96 megabytes: room for every step of every kind. The ones not used for longest go first
const pictures = { all: new Map(), pixels: 0 };
function pictureOf(k, angle) {
  const repeat = k.narrow ? Math.PI : Math.PI * 2 / k.corners;
  const steps = Math.round(repeat / TURN_STEP), step = Math.floor(((angle % repeat) + repeat) % repeat / TURN_STEP) % steps;
  const res = Math.min(2, Math.ceil(sharpFor() * 4) / 4); // sharp enough for this screen
  const { all } = pictures, found = all.get(k.id + step);
  if (found && (found.res === res || !mayPaint())) return usedNow(all, k.id + step, found);
  // No time left in this frame: a step or two beside it looks the same
  if (!found && !mayPaint()) for (const d of [-1, 1, -2, 2, -3, 3]) {
    const key = k.id + (step + d + steps) % steps, near = all.get(key);
    if (near) return usedNow(all, key, near);
  }
  return timed(() => paintShapePicture(k, step, res));
}
const usedNow = (all, key, p) => { all.delete(key); all.set(key, p); return p; }; // moves to the end: used last
function paintShapePicture(k, step, res) {
  const { all } = pictures, key = k.id + step, old = all.get(key);
  const reach = Math.max(...k.outline.map(([u, v]) => Math.hypot(u, v)));
  const p = { res, left: reach + 4, up: reach * TILT + k.height + 4, w: reach * 2 + 22, h: reach * 2 * TILT + k.height + 18 };
  p.canvas = old?.canvas || document.createElement("canvas");
  if (old) pictures.pixels -= old.canvas.width * old.canvas.height;
  p.canvas.width = Math.ceil(p.w * res);
  p.canvas.height = Math.ceil(p.h * res);
  pictures.pixels += p.canvas.width * p.canvas.height;
  usedNow(all, key, p);
  for (const [name, q] of all) {
    if (pictures.pixels <= SHAPE_PIXELS || q === p) break;
    pictures.pixels -= q.canvas.width * q.canvas.height;
    q.canvas.width = q.canvas.height = 0; // gives the memory back at once
    all.delete(name);
  }
  const main = ctx;
  ctx = p.canvas.getContext("2d");
  ctx.setTransform(p.canvas.width / p.w, 0, 0, p.canvas.height / p.h, 0, 0);
  ctx.translate(p.left, p.up);
  try { drawSolid(0, 0, (step + 0.5) * TURN_STEP, k, 1, 0); } finally { ctx = main; }
  return p;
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
  // Lit from within: a pool of light on the floor, the shard itself, and a soft light over it
  const z = 5 + Math.sin(h.age * 4) * 2, pulse = calmMotion.matches ? 0 : Math.sin(h.age * 4);
  drawGlow(h.x, Y(h.y), 40 + 3 * pulse, k.colors.top, 0.42);
  drawSolid(h.x, h.y, h.angle, k, 9 / k.radius, 0.35, z);
  drawGlow(h.x, Y(h.y, z + 6), 21 + 2 * pulse, k.colors.top, 0.6);
}
