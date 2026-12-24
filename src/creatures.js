// How the bots look that are neither tanks nor drones, and the shells of the mortar.
// A model is made of the same pieces as evolution parts (parts.js): [along, across, length, width, bottom, top, colors, kind].
// body: stacked from the floor up. side: around the body, painted before or after it. deck: on top.
// glows: [along, across, height, size]. The eye color tells whether it hunts.

const EYES = ["#8fd3ff", "#ff5a4a", "#ffffff"]; // calm, hunting, striking
const cargo = { top: "#ffd77a", side: "#c9952f" };
const ringOf = (n, make) => Array.from({ length: n }, (_, i) => make((i + 0.5) * Math.PI * 2 / n));
// Pieces that point outward all around carry their own turn as the last entry
const creatures = {
  // A small round beetle with a crystal on its back
  grazer: (c) => ({
    body: [[0, 0, 32, 28, 2, 11, c, "disc"], [-2, 0, 23, 20, 11, 14, c, "hex"]],
    side: [...both([[9, 13, 9, 5, 0, 5, gunmetal], [-9, 13, 9, 5, 0, 5, gunmetal]]), [16, 0, 9, 14, 3, 10, { top: c.side, side: shade(c.side, 0.7) }]],
    deck: [[-3, 0, 11, 11, 14, 24, cargo, "hex"]],
    eyes: both([[20, 4, 8, 6]]), glows: [[-3, 0, 20, 17, "#ffd77a"]],
  }),
  // A low dome in a ring of needles, which stand out further while it is angry
  urchin: (c, mood) => ({
    body: [[0, 0, 38, 38, 1, 9, gunmetal, "disc"], [0, 0, 32, 32, 9, 15, c, "disc"], [0, 0, 20, 20, 15, 20, c, "disc"]],
    side: ringOf(12, (a) => [mood ? 27 : 23, 0, mood ? 20 : 12, 6, 4, 10, steel, "wedge", a]),
    deck: ringOf(5, (a) => [8, 0, 5, 5, 18, mood ? 30 : 25, steel, "hex", a]),
    eyes: [[0, 0, 22, 12]], glows: [],
  }),
  // A plow on wheels with two horns
  ram: (c) => ({
    body: [[-3, 0, 34, 28, 3, 13, c], [-8, 0, 18, 20, 13, 19, { top: shade(c.top, 0.8), side: shade(c.side, 0.85) }]],
    side: [...both([[-10, 16, 15, 7, 0, 9, gunmetal], [10, 16, 13, 7, 0, 8, gunmetal], [25, 13, 20, 6, 6, 12, pale, "wedge"], [-22, 7, 7, 8, 5, 12, gunmetal]]), [18, 0, 8, 36, 1, 14, steel]],
    deck: [[6, 0, 4, 22, 13, 17, steel]],
    eyes: both([[8, 6, 17, 7]]), glows: [], jets: [[-26, -7], [-26, 7]],
  }),
  // A ball of powder on two wheels
  bomb: (c) => ({
    body: [[0, 0, 26, 26, 2, 8, c, "disc"], [0, 0, 28, 28, 8, 11, ember, "disc"], [0, 0, 24, 24, 11, 18, c, "disc"], [0, 0, 13, 13, 18, 21, gunmetal, "disc"]],
    side: both([[0, 14, 14, 5, 0, 11, gunmetal, "disc"]]),
    deck: [[-2, 0, 3.5, 3.5, 21, 28, steel]],
    eyes: both([[12, 4.5, 14, 6]]), glows: [[-2, 0, 30, 13, "#ffb14a"]],
  }),
  // A short wide tube on a heavy six sided base. back: how far a shot has pushed the tube down
  mortar: (c, mood, back) => ({
    body: [[0, 0, 48, 44, 0, 9, c, "hex"], [0, 0, 34, 32, 9, 14, c.turret, "hex"], [0, 0, 24, 24, 14, 17, gunmetal, "disc"]],
    side: ringOf(3, (a) => [24, 0, 12, 12, 0, 6, gunmetal, "hex", a]),
    deck: [[2 - back * 0.3, 0, 19, 19, 17, 27 - back, c.turret, "disc"], [4 - back * 0.4, 0, 21, 21, 27 - back, 33 - back, gunmetal, "disc"], [4 - back * 0.4, 0, 13, 13, 33 - back, 33.6 - back, { top: "#15161c", side: "#15161c" }, "disc"]],
    eyes: both([[17, 9, 12, 7]]), glows: [],
  }),
};

const models = new Map();
// One model at (x, y) in one picture, like the halves of a tank
function paintCreature(b) {
  const paint = paintOfBot(b), x = b.x + (b.kx || 0), y = b.y + (b.ky || 0), size = b.radius;
  const loaded = b.model === "mortar" ? Math.round(3 * (b.slide || 0)) * 3 : 0, variant = b.model === "urchin" ? b.mood : 0;
  const key = b.model + variant + "/" + loaded;
  if (!models.has(key)) models.set(key, creatures[b.model](paint, variant, loaded));
  const model = models.get(key);
  const winding = b.mood === 1 && b.model === "ram", lit = b.mood === 2 && b.model === "bomb";
  const tints = [], cold = time < b.chillUntil || time < b.dampUntil ? 0.4 : 0.35 * frostOf(b);
  if (cold > 0.02) tints.push([ICE_TINT, cold]);
  if (aflame(b)) tints.push([HOT_TINT, 0.2 * Math.min(1, (b.aflameUntil - time) * 2.5)]);
  // It shakes with a rising light while it winds up, and blinks while the fuse burns
  const since = time - (b.moodAt || 0), charge = winding ? Math.min(1, since / botKinds[b.k].wind) : 0;
  if (charge) tints.push([HOT_TINT, 0.45 * charge]);
  if (lit && Math.sin(since * 38) > 0) tints.push([HOT_TINT, 0.7]);
  if (b.flash > 0.03) tints.push([FLASH_TINT, b.flash * 0.6]);
  const sx = x + (charge && !calmMotion.matches ? Math.sin(time * 70) * 1.6 * charge : 0);

  const place = pointAt(sx, y);
  const jets = (far) => {
    if (b.mood !== 2) return;
    for (const [u, v] of model.jets || []) {
      const at = place(b.angle, u, v);
      if (at[1] < y === far) drawJet(at[0], Y(at[1], 8), b.angle + Math.PI, 34 + 6 * Math.sin(time * 40), 12, ["#ff7a3a", "#ffb36b", "#fff3cf"]);
    }
  };
  paintShards(b, x, y, size * 0.8, true);
  paintFrost(b, x, y, true);
  jets(true);
  paintHalf("bot" + key, sx, y, 8, b.angle, TANK_STEPS, size + 26, 40, (angle, shadow) => paintPieces(model, angle, shadow, size), tints);
  jets(false);
  for (const [u, v, z, r] of model.eyes) { const at = place(b.angle, u, v); drawGlow(at[0], Y(at[1], z), r * (b.mood ? 1.5 : 1), EYES[b.mood], 0.95); }
  for (const [u, v, z, r, color] of model.glows) { const at = place(b.angle, u, v); drawGlow(at[0], Y(at[1], z), r * (lit ? 2.2 : 1), color, 0.6); }
  if (b.muzzle > 0.05) drawGlow(x, Y(y, 36), 44 * b.muzzle, paint.glow, 0.8 * b.muzzle);
  paintShards(b, x, y, size * 0.8, false);
  paintBurning(b, x, y, size);
  paintFrost(b, x, y, false);
}
function paintPieces(model, angle, shadow, size) {
  const mount = { x: 0, y: 0, lx: 0, ly: 0, around: atOrigin };
  const piece = (shape) => partBox(mount, angle + (shape[8] || 0), shape);
  if (shadow) drawFootprint(0, 0, angle, outlineOf("disc", size * 2, size * 2));
  const side = model.side.map(piece).sort((p, q) => p.y - q.y);
  for (const it of side) if (it.y < 0) it.draw();
  for (const it of stacked(model.body.map(piece))) it.draw();
  for (const it of side) if (it.y >= 0) it.draw();
  for (const it of stacked(model.deck.map(piece))) it.draw();
}

// ---------- Shells ----------
// Where the next one lands: a ring as wide as the blast, which fills until it hits
function drawShellMarks() {
  for (const s of shells) {
    if (!nearCamera(s.x, s.y, 120)) continue;
    const part = Math.min(1, (time - s.at) / s.kind.flight), y = Y(s.y);
    const oval = (r) => { ctx.beginPath(); ctx.ellipse(s.x, y, r, r * TILT, 0, 0, Math.PI * 2); };
    ctx.globalAlpha = 0.12 + 0.2 * part;
    ctx.fillStyle = "#ff6b6b";
    oval(s.kind.splash * part);
    ctx.fill();
    ctx.globalAlpha = 0.8;
    ctx.strokeStyle = "#ff6b6b";
    ctx.lineWidth = 2;
    oval(s.kind.splash);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
}
function drawShells() {
  for (const s of shells) {
    const t = Math.min(1, (time - s.at) / s.kind.flight), x = s.x0 + (s.x - s.x0) * t, y = s.y0 + (s.y - s.y0) * t, z = 30 * (1 - t) + 620 * t * (1 - t);
    if (!nearCamera(x, y, 400)) continue;
    ctx.fillStyle = "rgba(0, 0, 0, 0.3)";
    ctx.beginPath(); ctx.ellipse(x, Y(y), 8, 8 * TILT, 0, 0, 7); ctx.fill();
    drawGlow(x, Y(y, z), 30, s.glow, 0.9);
    ctx.fillStyle = "#2b2440";
    ctx.beginPath(); ctx.arc(x, Y(y, z), 8, 0, 7); ctx.fill();
    ctx.fillStyle = s.glow;
    ctx.beginPath(); ctx.arc(x - 2.5, Y(y, z) - 2.5, 3, 0, 7); ctx.fill();
  }
}
