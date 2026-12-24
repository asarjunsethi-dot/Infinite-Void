// Aim: where the turret points, how steady it is, and what the reticle shows.
//
// The first shots go exactly through the cursor. Holding fire makes the aim drift apart, up to
// about 4 degrees to each side: harmless up close, unreliable at full range. Focus (right click)
// removes nearly all of it, looks further ahead and shows your exact reach, but slows you down.

const aim = {
  spread: 0,          // 0 steady, 1 fully spread
  focus: 0,           // 0 to 1, eases in and out
  target: null,       // the first thing a shot fired now would hit
  distance: 0,        // from the player to the cursor
  mark: null,         // the target marked by a Sniper with Mark
  markUntil: 0,
};
const aimRules = {
  rest: 0.22,         // seconds without a shot before the aim settles
  settle: 3.5,        // spread lost per second while settling
  widest: 0.07,       // radians to each side when fully spread
  focused: 0.15,      // part of the spread left while focusing
  focusSpeed: 0.6,    // movement speed while focusing
};

const spreadAngle = () => aim.spread * aimRules.widest * (1 - (1 - aimRules.focused) * aim.focus);

// How far your attack reaches: a full charge of Slug flies further than its class
const reachNow = () => (hasSkill(player, "slug") ? skillList.slug.block.reach : tune.range);
function updateAim(dt) {
  aim.focus += ((input.focus && !player.dead ? 1 : 0) - aim.focus) * (1 - Math.exp(-12 * dt));
  if (time - player.lastShot > aimRules.rest) aim.spread = Math.max(0, aim.spread - aimRules.settle * dt);
  if (player.dead) { aim.target = aim.mark = null; return; }

  if (input.touch) {
    thumbAim();
    aim.distance = reachNow();
  } else {
    // Aim at pellet height, so pellets fly exactly through the cursor
    const m = screenToWorld(mouse.x, mouse.y, shot.height);
    const mx = m.x - player.x, my = m.y - player.y;
    aim.distance = Math.hypot(mx, my);
    if (aim.distance > 6) player.angle = Math.atan2(my, mx);
  }
  aim.target = findTarget();
  updateMark();
}

// ---------- Mark (final form, Sniper) ----------
// The enemy the cursor rests on is marked, and stays so for a moment after. Players and bots only, never shapes.
// Shots that would pass near turn toward it, the more generously the further they still have to fly. The target travels with the shot message, so every game bends the shot the same way.
const markable = (e) => !e.dead && canSee(e) && everyone().includes(e) && nearCamera(e.x, e.y, 60);
function updateMark() {
  if (!hasPart(player, "mark")) { aim.mark = null; return; }
  let found = null, nearest = partList.mark.seek.point;
  const at = input.touch ? null : screenToWorld(mouse.x, mouse.y, shot.height);
  const dx = Math.cos(player.angle), dy = Math.sin(player.angle);
  for (const e of foes()) {
    const x = e.x - player.x, y = e.y - player.y;
    // A thumb cannot hover, so there the line of fire takes the place of the cursor
    if (!at && (x * dx + y * dy <= 0 || Math.hypot(x, y) > tune.range + (e.radius || combat.radius))) continue;
    const d = (at ? Math.hypot(e.x - at.x, e.y - at.y) : Math.abs(dx * y - dy * x)) - (e.radius || combat.radius);
    if (d < nearest && markable(e)) { nearest = d; found = e; }
  }
  if (found) {
    if (found !== aim.mark) { aim.markAt = time; playSound("mark"); }
    aim.mark = found;
    aim.markUntil = time + partList.mark.seek.hold;
  } else if (aim.mark && (time > aim.markUntil || !markable(aim.mark))) aim.mark = null;
}
const markedTarget = () => aim.mark;

// Turns a pellet toward its target, only when it would pass near and never back again
function steer(p, dt) {
  const t = p.seek, k = partList.mark.seek, x = t.x - p.x, y = t.y - p.y, ahead = x * p.dx + y * p.dy, aside = p.dx * y - p.dy * x;
  if (t.dead || ahead <= 0 || p.done?.has(t)) { p.seek = null; return; }
  if (Math.abs(aside) > seekReach(ahead) + (t.radius || combat.radius)) return;
  const most = k.turn * dt, turn = Math.max(-most, Math.min(most, Math.atan2(aside, ahead))), cos = Math.cos(turn), sin = Math.sin(turn);
  [p.dx, p.dy] = [p.dx * cos - p.dy * sin, p.dx * sin + p.dy * cos];
}

// Four corners around the marked target, closing in as it is marked
function drawMark() {
  const e = aim.mark;
  if (!e || player.dead) return;
  const r = (e.radius || combat.radius) + 9 + 22 * Math.max(0, 1 - (time - aim.markAt) * 6), x = e.x, y = Y(e.y, 8);
  ctx.globalAlpha = Math.min(1, (aim.markUntil - time) * 2);
  ctx.lineCap = "round";
  for (const [wide, color] of [[5, "rgba(0, 0, 0, 0.45)"], [2.5, "#ff5a5a"]]) {
    ctx.lineWidth = wide;
    ctx.strokeStyle = color;
    ctx.beginPath();
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      ctx.moveTo(x + sx * (r - 9), y + sy * r); ctx.lineTo(x + sx * r, y + sy * r); ctx.lineTo(x + sx * r, y + sy * (r - 9));
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

// The first visible thing on the line of fire, within range
function findTarget() {
  const dx = Math.cos(player.angle), dy = Math.sin(player.angle);
  const x1 = player.x + dx * reachNow(), y1 = player.y + dy * reachNow();
  let best = null, nearest = Infinity;
  const consider = (e, foe) => {
    const r = e.radius || combat.radius;
    if (!segmentHits(player.x, player.y, x1, y1, e.x, e.y, r + combat.pelletRadius)) return;
    const d = Math.hypot(e.x - player.x, e.y - player.y);
    if (d < nearest) { nearest = d; best = { e, foe, r }; }
  };
  for (const r of foes()) if (!r.dead && canSee(r)) consider(r, true);
  for (const s of shapes) if (standing(s) && nearCamera(s.x, s.y, 60)) consider(s, false);
  return best;
}

// How far a multi pellet shot fans out. Focusing narrows it, but never to a single line.
const coneAngle = () => classOf(player).cone * (1 - 0.4 * aim.focus);

// The directions of the next shot, one for each pellet. A fan is spaced evenly with a little
// chance, so the same aim always gives about the same result.
function aimedShot() {
  const c = classOf(player);
  const middle = player.angle + (Math.random() * 2 - 1) * spreadAngle();
  aim.spread = Math.min(1, aim.spread + c.spread);
  if (c.pellets === 1) return [middle];
  const cone = coneAngle(), gap = 2 * cone / (c.pellets - 1);
  return Array.from({ length: c.pellets }, (_, i) => middle - cone + gap * (i + (Math.random() - 0.5) * 0.6));
}

// On the floor: the reach of your shots while focusing (or aiming by touch), and a ring under the target
function drawAimGuides() {
  if (player.dead) return;
  const show = input.touch && sticks.aim ? 1 : aim.focus;
  if (show > 0.02) {
    const start = classOf(player).muzzle + 8;
    let end = reachNow();
    const dx = Math.cos(player.angle), dy = Math.sin(player.angle);
    if (dx) end = Math.min(end, (Math.sign(dx) * HALF - player.x) / dx);
    if (dy) end = Math.min(end, (Math.sign(dy) * HALF - player.y) / dy);
    if (shipOf(player)?.strike?.kind !== "obelisk") end = stoneAhead(player.x, player.y, dx, dy, end);
    if (end > start) {
      const at = (d, a) => [player.x + Math.cos(player.angle + a) * d, Y(player.y + Math.sin(player.angle + a) * d, shot.height)];
      const wide = Math.max(0.006, spreadAngle() + coneAngle());
      const near = at(start, 0), far = at(end, 0);
      const g = ctx.createLinearGradient(near[0], near[1], far[0], far[1]);
      g.addColorStop(0, "rgba(255, 255, 255, 0)");
      g.addColorStop(1, `rgba(255, 255, 255, ${(0.22 * show).toFixed(3)})`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(...near);
      ctx.lineTo(...at(end, -wide));
      ctx.lineTo(...at(end, wide));
      ctx.fill();
      ctx.fillStyle = `rgba(255, 255, 255, ${(0.8 * show).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(far[0], far[1], 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const t = aim.target;
  if (!t || t.e === aim.mark) return; // a mark has corners of its own
  ctx.strokeStyle = t.foe ? "rgba(255, 107, 107, 0.75)" : "rgba(255, 255, 255, 0.28)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(t.e.x, Y(t.e.y), t.r + 9, (t.r + 9) * TILT, 0, 0, Math.PI * 2);
  ctx.stroke();
}

// Around the cursor: four short arcs that open as the aim spreads, close while focusing, turn red
// on an enemy, and fade when the cursor is beyond your range. The dot itself is the system cursor.
function drawReticle() {
  if (player.dead || input.touch) return;
  const r = 9 + classOf(player).cone * 40 + aim.spread * 12 * (1 - 0.8 * aim.focus) - aim.focus * 2 + effects.hitMarker * 3;
  const far = aim.distance > reachNow() + combat.radius;
  const color = aim.target?.foe ? "255, 107, 107" : "255, 255, 255";
  ctx.lineCap = "round";
  // Slow guns show their reload as an arc that closes around the cursor
  const wait = player.ship === null ? fireTimer / tune.rate : shipReload();
  if ((tune.rate > 0.35 || player.ship !== null) && wait > 0) {
    ctx.lineWidth = 2;
    ctx.strokeStyle = "rgba(255, 209, 102, 0.8)";
    ctx.beginPath();
    ctx.arc(mouse.x, mouse.y, r + 6, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - wait));
    ctx.stroke();
  }
  for (const [width, style] of [[4, "rgba(0, 0, 0, 0.35)"], [2, `rgba(${color}, ${far ? 0.35 : 0.95})`]]) {
    ctx.lineWidth = width;
    ctx.strokeStyle = style;
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2 + Math.PI / 4;
      ctx.beginPath();
      ctx.arc(mouse.x, mouse.y, r, a - 0.45, a + 0.45);
      ctx.stroke();
    }
  }
}
