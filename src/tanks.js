// How a tank is painted: a body that turns with movement, and a turret with its barrels that turn with the aim.
// The class decides the pieces (classes.js), evolution parts add their own (parts.js).
//
// Tanks are most of the work of a frame, a fully evolved one has over fifty solids. So the lower and the
// upper half are each painted once for every small step of their turn and copied from then on. The copy is
// turned by the bit that is left over, so aiming stays perfectly smooth. Everything that moves by itself
// (flames, lights, the auto turret, the aura, the bubble) is painted fresh on top.

const TANK_STEPS = 90;       // pictures for one full turn of the upper half
const BODY_STEPS = 180;      // of the lower half, which is so small that nothing has to be made up for
const TINT_STEP = 3;         // a tint (cold, fire, a hit) has one picture for this many steps: it is only a haze of the same shape
const TANK_PIXELS = 2.4e7;   // most pixels kept, about 96 megabytes. The ones not used for longest go first
const tankPictures = { all: new Map(), pixels: 0, off: false };

const square = (l, w) => [[l, -w], [l, w], [-l, w], [-l, -w]];
// A point given along and across an angle, on the floor
const pointAt = (x, y) => (angle, u, v) => [x + Math.cos(angle) * u - Math.sin(angle) * v, y + Math.sin(angle) * u + Math.cos(angle) * v];
const atOrigin = pointAt(0, 0);

// Body, corner posts and everything bolted around them, around (0, 0)
function paintLower(c, colors, angle, lx, ly, shadow) {
  const s = c.size, h = player.height, deck = player.deck, upper = colors.turret || colors;
  const mount = { x: 0, y: 0, lx, ly, around: atOrigin };
  const posts = c.posts ? square(s / 2 - 2, s / 2 - 2).map(([u, v]) => atOrigin(angle, u, v)).sort((a, b) => a[1] - b[1]) : [];
  const base = c.parts?.includes("saw") ? SAW_DECK : 0; // the saw is the lower half of the hull
  if (shadow && !base) drawFootprint(0, 0, angle, square(s / 2 + (c.posts ? 3 : 0), s / 2 + (c.posts ? 3 : 0)));
  const post = ([x, y], z0, z1) => drawBox({ x, y, angle, len: 13, wide: 13, z0, z1, lx, ly, round: 2 },
    { top: shade(colors.side, 1.12), side: shade(colors.side, 0.8) });
  // The far posts are painted before the near side of the body covers them
  paintLowParts(c, mount, angle, true);
  for (const at of posts) post(at, base, deck);
  const body = drawBox({ x: 0, y: 0, angle, len: s, wide: s, z0: base, z1: deck, lx, ly }, { top: shade(colors.top, 0.86), side: colors.side });
  if (colors.gems && !base) paintSideStones(colors.gems, body.place, s, deck, angle, shadow);
  // Shade the turret casts on the deck
  const under = Math.min(s / 2 - 3, Math.max(...c.turret) / 2 + 2);
  fillPoly(square(under, under).map(([u, v]) => body.place(u, v, deck, deck / h)), shade(colors.top, 0.66), 3);
  for (const at of posts) post(at, deck - 3, deck + 3);
  if (colors.gems) paintTrim(colors.gems, body.place, s, c.posts ? s / 2 - 2 : 0, deck, angle, shadow);
  paintLowParts(c, mount, angle, false);
}

// One stone in an emerald cut: a gold setting, a ring of facets that catch the light from the upper left, and a flat table on
// top with a bright corner. put(p, q, z) gives the place on the screen: p along it, q across it, z how far it stands out
function setStone(gems, put, len, wide, lit, spin = 0) {
  const cut = (l, w, z) => { const c = Math.min(l, w) * 0.3; return [[l, -w + c], [l, w - c], [l - c, w], [-l + c, w], [-l, w - c], [-l, -w + c], [-l + c, -w], [l - c, -w]].map(([p, q]) => put(p, q, z)); };
  const l = len / 2, w = wide / 2, low = cut(l, w, 0.4), high = cut(l - w * 0.42, w * 0.58, 1.8);
  const middle = put(0, 0, 1.8);
  if (lit) drawGlow(middle[0], middle[1], wide * 1.1 + len * 0.45, gems.glow, 0.55);
  fillPoly(cut(l + 0.8, w + 0.8, 0), gems.setting, 0.4);
  for (let k = 0; k < 8; k++) {
    const n = (k + 1) % 8, bright = Math.cos([0, 0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75][k] * Math.PI + spin + Math.PI * 0.72);
    fillPoly([low[k], low[n], high[n], high[k]], bright > 0.6 ? gems.light : bright > -0.1 ? gems.mid : bright > -0.75 ? gems.dark : gems.deep, 0);
  }
  fillPoly(high, gems.mid, 0);
  fillPoly([high[5], high[6], high[7], put(0, 0, 1.8)], gems.light, 0); // the light on the table
  if (lit) drawGlow(middle[0], middle[1], wide * 0.8, gems.light, 0.35);
}
// The trim of the body: a thin line of light along the edge of the deck, a long stone on every side and one on every corner,
// or on the corner posts (posts: how far out they stand)
function paintTrim(gems, place, s, posts, deck, angle, lit) {
  const h = player.height, edge = s / 2 - 3.4, list = [];
  const turned = (k) => (u, v, z) => { const c = [1, 0, -1, 0][k], n = [0, 1, 0, -1][k]; return place(u * c - v * n, u * n + v * c, z, z / h); };
  ctx.strokeStyle = gems.mid;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (const [u, v] of square(edge, edge)) ctx.lineTo(...place(u, v, deck, deck / h));
  ctx.closePath();
  ctx.stroke();
  for (let k = 0; k < 4; k++) {
    const at = turned(k), a = angle + k * Math.PI / 2, out = posts || edge, top = posts ? deck + 3 : deck;
    list.push({ y: at(edge, 0, deck)[1], draw: () => setStone(gems, (p, q, z) => at(edge - q, p, deck + z), s * (posts ? 0.26 : 0.34), 4.6, lit, a + Math.PI / 2) });
    list.push({ y: at(out, out, top)[1], draw: () => setStone(gems, (p, q, z) => at(out + p, out + q, top + z), posts ? 7.5 : 5.4, posts ? 7.5 : 5.4, lit, a) });
  }
  for (const it of list.sort((p, q) => p.y - q.y)) it.draw();
}
// And one stone in every side of the hull that faces you
function paintSideStones(gems, place, s, deck, angle, lit) {
  for (let k = 0; k < 4; k++) {
    if (Math.sin(angle + k * Math.PI / 2) < 0.25) continue;
    const c = [1, 0, -1, 0][k], n = [0, 1, 0, -1][k];
    const at = (u, v, z) => place(u * c - v * n, u * n + v * c, z, z / player.height);
    setStone(gems, (p, q, z) => at(s / 2 - 0.4 + z * 0.4, p, deck / 2 - q), s * 0.4, 4, lit, Math.PI / 2);
  }
}

// Turret, barrels and what sits on them, around (0, 0). slide: how far the barrels are pushed back by a shot
function paintUpper(c, colors, angle, slide, lit = true) {
  const h = player.height, upper = colors.turret || colors, roof = stampOf(colors), [tl, tw] = c.turret;
  const mount = { x: 0, y: 0, lx: 0, ly: 0, around: atOrigin }, dark = upper.barrel || { top: shade(upper.side, 0.85), side: shade(upper.side, 0.6) };
  const barrels = c.barrels.map((b) => ({ b, at: atOrigin(angle, b.from + b.len / 2 - slide, b.side) })).sort((a, b) => a.at[1] - b.at[1]);
  const drawBarrels = () => {
    for (const { b, at } of barrels) {
      const { place } = drawBox({ x: at[0], y: at[1], angle, len: b.len, wide: b.wide, z0: shot.height - 4, z1: shot.height + 3, lx: 0, ly: 0, round: 2 }, dark);
      if (upper.gems) setStone(upper.gems, (p, q, z) => place(b.len / 2 - 6 + p, q, shot.height + 3 + z, 0), 6.5, Math.min(4.6, b.wide * 0.6), lit, angle);
    }
  };
  if (Math.sin(angle) < 0) drawBarrels();
  const turret = drawBox({ x: 0, y: 0, angle, len: tl, wide: tw, z0: player.deck, z1: h, lx: 0, ly: 0 }, { top: shade(upper.top, 1.06), side: shade(upper.side, 1.05) });
  if (roof) {
    const half = Math.min(tl, tw) * 0.36, corner = (u, v) => turret.place(u, v, h, 1);
    dressFace(roof, corner(half, -half), corner(half, half), corner(-half, -half));
  } else fillPoly(square(Math.min(4, tl / 5), tw / 5).map(([u, v]) => turret.place(u - 2, v, h, 1)), shade(upper.side, 0.8), 3);
  if (Math.sin(angle) >= 0) drawBarrels();
  paintHighParts(c, mount, angle, slide);
}

// How far the pieces of a form reach from its middle, so its pictures are no larger than they must be
const reaches = new Map();
function reachOf(c, high) {
  const key = c.key + high;
  let far = reaches.get(key);
  if (!far) {
    far = high ? Math.max(c.muzzle, ...c.barrels.map((b) => b.from + b.len)) : c.size * 0.75 + 4;
    for (const id of c.shown || []) for (const list of high ? [looks[id]?.top] : [looks[id]?.body, looks[id]?.deck]) {
      for (const [u, v, len, wide] of list || []) far = Math.max(far, Math.hypot(Math.abs(u) + len / 2, Math.abs(v) + wide / 2));
    }
    if (!high && c.parts?.includes("spikes")) far = c.size / 2 + 26;
    reaches.set(key, far += 4);
  }
  return far;
}

// And how high the upper half stands
const topOf = (c) => 3 + Math.max(player.height, ...(c.shown || []).flatMap((id) => (looks[id]?.top || []).map((shape) => shape[5])));

const sharpness = () => Math.min(3, Math.ceil(sharpFor() * 4) / 4); // sharp enough for this screen
// A tint is a haze over the picture, so it needs fewer pixels
const sharpOf = (tint) => sharpness() * (tint ? 0.6 : 1);
// The picture of one half at one step of its turn. tint: the same shape in one see-through color
function tankPicture(key, far, up, paint, tint) {
  key += tint;
  const { all } = tankPictures, old = all.get(key);
  // After a change of quality the old picture stays until there is time to paint it anew
  if (old && (old.res === sharpOf(tint) || !mayPaint())) return usedNow(all, key, old);
  if (old) tankPictures.pixels -= old.canvas.width * old.canvas.height;
  const p = timed(() => paintPicture(old?.canvas || document.createElement("canvas"), far, up, paint, tint));
  usedNow(all, key, p);
  tankPictures.pixels += p.canvas.width * p.canvas.height;
  for (const [old, q] of all) {
    if (tankPictures.pixels <= TANK_PIXELS || q === p) break;
    tankPictures.pixels -= q.canvas.width * q.canvas.height;
    q.canvas.width = q.canvas.height = 0; // gives the memory back at once
    all.delete(old);
  }
  return p;
}
function paintPicture(canvas, far, up, paint, tint) {
  const res = sharpOf(tint), p = { res, canvas, left: far, up: far * TILT + up, w: far * 2 + 14, h: far * 2 * TILT + up + 10 };
  p.canvas.width = Math.ceil(p.w * res);
  p.canvas.height = Math.ceil(p.h * res);
  const main = ctx;
  ctx = p.canvas.getContext("2d");
  ctx.setTransform(p.canvas.width / p.w, 0, 0, p.canvas.height / p.h, 0, 0);
  ctx.translate(p.left, p.up);
  try {
    paint(!tint);
    if (tint) {
      ctx.globalCompositeOperation = "source-atop";
      ctx.fillStyle = tint;
      ctx.fillRect(-p.left, -p.up, p.w, p.h);
    }
  } finally { ctx = main; }
  return p;
}

// A crowd that turns and shoots needs more pictures than can be kept. Storing them all would throw out the ones needed next,
// so a view is stored only if it is still shown a moment later, or if there is room, and at most three in one frame.
// Any other is painted straight onto the screen. Tints are small and always kept, because they need a picture anyway
const glimpsed = new Map();
let keptAt = 0, keptNow = 0;
function worthKeeping(key, tint) {
  key += tint;
  if (tint || tankPictures.all.has(key)) return true;
  if (keptAt !== frames) { keptAt = frames; keptNow = 0; }
  const last = glimpsed.get(key);
  glimpsed.set(key, frames);
  if (glimpsed.size > 6000) glimpsed.clear();
  if (keptNow >= 3 || !(tankPictures.pixels < TANK_PIXELS * 0.9 || last > frames - 12)) return false;
  keptNow++;
  return true;
}

const ICE_TINT = "#a0dcff", LOCK_TINT = "#2f86ff", HOT_TINT = "#ff5a1f", FLASH_TINT = "#ffffff";
// Pale while slowed by cold (chill, or frost as far as it has come), and bluer as long as Thermal Lock halves the healing (passives.js)
function coldTints(e, chill, frost) {
  const lock = lockedNow(e) ? 0.4 * Math.min(1, (e.lockedUntil - time) * 2) : 0;
  const cold = time < e.chillUntil || (!lock && time < e.dampUntil) ? chill : frost * frostOf(e);
  return [[ICE_TINT, cold], [LOCK_TINT, lock]].filter(([, strength]) => strength > 0.02);
}
// Paints one half at (x, y), height z in the middle of it. paint(angle, shadow) does the work when there is no picture yet
// haze: { key, paint } of the shape used for tints, in fewer variants, so that a flash nearly always has its picture
function paintHalf(key, x, y, z, angle, steps, far, up, paint, tints, haze = { key, paint }) {
  if (tankPictures.off) {
    ctx.save();
    ctx.translate(x, Y(y));
    paint(angle, true);
    ctx.restore();
    return;
  }
  const unit = Math.PI * 2 / steps, stepOf = (turn) => ((turn % steps) + steps) % steps, stored = (turn) => tankPictures.all.has(key + "/" + stepOf(turn));
  let turn = Math.round(angle / unit);
  // No time left in this frame: a picture a step or two beside it, turned a little further, looks the same
  if (!stored(turn) && !mayPaint()) turn += [-1, 1, -2, 2].find((d) => stored(turn + d)) || 0;
  const rest = angle - turn * unit, step = stepOf(turn);
  const alpha = ctx.globalAlpha;
  ctx.save();
  if (steps === BODY_STEPS) ctx.translate(x, Y(y, z)); // a copy that is not turned is the fastest
  else ctx.transform(Math.cos(rest), Math.sin(rest) * TILT, -Math.sin(rest) / TILT, Math.cos(rest), x, Y(y, z)); // turned on the floor, seen at a slant
  const show = (key, paint, tint, strength, step) => {
    if (alpha > 0.99 && !worthKeeping(key + "/" + step, tint)) {
      ctx.save();
      ctx.translate(0, z);
      timed(() => paint(step * unit, true));
      ctx.restore();
      return;
    }
    const p = tankPicture(key + "/" + step, far, up, (shadow) => paint(step * unit, shadow), tint);
    ctx.globalAlpha = alpha * strength;
    ctx.drawImage(p.canvas, -p.left, z - p.up, p.w, p.h);
  };
  show(key, paint, "", 1, step);
  ctx.restore();
  if (!tints.length) return;
  const near = Math.round(angle / unit / TINT_STEP) * TINT_STEP, off = angle - near * unit;
  ctx.save();
  ctx.transform(Math.cos(off), Math.sin(off) * TILT, -Math.sin(off) / TILT, Math.cos(off), x, Y(y, z));
  for (const [tint, strength] of tints) show(haze.key, haze.paint, tint, strength, stepOf(near));
  ctx.restore();
}

function paintBlock(p, colors) {
  if (p.model) { paintCreature(p); return; } // creatures.js
  if (p.ship != null) { shipArt.paint(p, colors); return; } // ships.js
  const c = classOf(p), upper = colors.turret || colors, bodyAngle = p.bodyAngle || 0;
  // Recoil and flinch: a short kick away from where the block was pushed
  const x = p.x + (p.kx || 0), y = p.y + (p.ky || 0);
  // Lean: the top trails slightly into the direction of motion
  const lx = Math.max(-4, Math.min(4, (p.vx || 0) * 0.012)), ly = Math.max(-3, Math.min(3, (p.vy || 0) * 0.01));
  const mount = { x, y, lx, ly, around: pointAt(x, y) }; // where evolution parts are fixed (parts.js)
  const look = c.key + "|" + colors.top + colors.side + upper.top + (colors.stamp || 0) + (colors.mark || "") + "|";
  const tints = coldTints(p, 0.4, 0.35);
  if (aflame(p)) tints.push([HOT_TINT, (0.2 + 0.06 * Math.sin(time * 9)) * Math.min(1, (p.aflameUntil - time) * 2.5)]);
  if (p.flash > 0.03) tints.push([FLASH_TINT, p.flash * 0.6]);

  paintSaw(p, c, x, y, colors);
  paintAura(p, x, y, true);
  paintShards(p, x, y, c.size / 2, true);
  paintFrost(p, x, y, true);
  paintOrbit(p, x, y, true);
  paintAwakened(p, c, mount, true);
  paintJets(p, c, mount, true);
  // The body is only ten high, so its lean needs few steps
  const sx = Math.round(lx / 2) * 2, sy = Math.round(ly / 2) * 2;
  paintHalf(look + "low" + sx + "," + sy, x, y, 5, bodyAngle, BODY_STEPS, reachOf(c, ""), 20, (angle, shadow) => paintLower(c, colors, angle, sx, sy, shadow), tints,
    { key: look + "low0,0", paint: (angle, shadow) => paintLower(c, colors, angle, 0, 0, shadow) });
  paintJets(p, c, mount, false);
  paintGlows(c, mount, bodyAngle, "glows");

  // Recoil: the barrels run back into the turret, and the whole turret gives way on the deck
  const fired = p.slide || 0, slide = Math.round(4 * fired) / 4 * c.slide, give = fired * c.slide * 0.3, back = fired > 0.5 ? c.slide : 0;
  const top = { ...mount, around: pointAt(x - Math.cos(p.angle) * give, y - Math.sin(p.angle) * give) };
  const [tx, ty] = top.around(p.angle, 0, 0);
  paintHalf(look + "high" + slide, tx + lx * 0.8, ty + ly * 0.8 / TILT, shot.height, p.angle, TANK_STEPS, reachOf(c, "high"), topOf(c), (angle, shadow) => paintUpper(c, colors, angle, slide, shadow), tints,
    { key: look + "high" + back, paint: (angle, shadow) => paintUpper(c, colors, angle, back, shadow) });
  paintGlows(c, top, p.angle, "tops");
  paintGunHouses(p, c, top, upper);
  paintMasterTop(p, c, top);

  // Muzzle flash, for a few frames after a shot
  if (p.muzzle > 0.05) {
    const [mx, my] = top.around(p.angle, c.muzzle + 6, 0);
    drawGlow(mx, Y(my, shot.height), (26 + c.kick * 1.4) * p.muzzle, c.element ? elementLook[c.element].streak : "#ffe2a0", 0.9 * p.muzzle);
  }
  paintShards(p, x, y, c.size / 2, false);
  paintBurning(p, x, y, c.size / 2 + 3);
  paintFrost(p, x, y, false);
  paintOrbit(p, x, y, false);
  paintAwakened(p, c, mount, false);
  paintAura(p, x, y, false);
  paintBubble(p, c, x, y);
}
