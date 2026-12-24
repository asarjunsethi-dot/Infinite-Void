// Shooting: glowing pellets with a streak of light behind them.
// Uses ctx, Y, TILT, player, mouse, time, HALF and screenToWorld from game.js.

const projectiles = [];
const impacts = [];
const shot = {
  // Speed, damage, range and fire rate come from the class and its ranks: `tune` in progress.js
  height: 14,       // how high above the floor pellets fly: the middle of the barrel
};
let fireTimer = 0;

function updateShooting(dt) {
  if (player.ship !== null) { updateShipFire(dt); return; } // ascend.js
  fireTimer -= dt;
  // Clicking and holding share one fire rate. A click during the cooldown is remembered and
  // fires as soon as it can, and a click shorter than one frame still counts.
  if (player.dead) { mouse.clicked = false; return; }
  if ((!input.fire && !mouse.clicked) || fireTimer > 0) return;
  mouse.clicked = false;
  // Carry over the part of a frame we were late by, so the rate is the same on every screen
  fireTimer = Math.max(fireTimer, -dt) + tune.rate * numbOf(player);

  fireVolley(player.hidden && hasPart(player, "ambush") ? SLY : 0);
  fireRocket();
  planEcho();
  rideWind();
  if (time < player.shieldUntil) { player.shieldUntil = 0; sendStateNow(); } // no shooting from behind the shield
  player.lastActive = time; // shooting reveals you
  player.lastShot = time;   // and pauses health regeneration
}

// One shot with every pellet of the class. kind: 0, SLY or ECHO (evolve.js)
function fireVolley(kind) {
  const angles = aimedShot(), power = { ...tune, damage: tune.damage * volleyGain(player, kind) };
  const seek = markedTarget(), push = kind === ECHO && hasPart(player, "shockwave");
  own.volley++;
  for (const a of angles) projectiles.push({ ...makePellet(player, net.id, a, power), seek, push, volley: own.volley });
  if (push) wave(player.x, player.y, "#ffb36b", 95, 0.35, [player.angle, 0.55]);
  sendShot(angles, kind, seek);
  playShot(player);
  kick(player, -Math.cos(player.angle), -Math.sin(player.angle), classOf(player).kick); // recoil: the block jolts back
  pushBack(classOf(player).push * (kind === ECHO ? partList.echo.echo.part : 1));       // and moves for real
  player.muzzle = 1;
  recoil(player);
}

// A pellet leaving the barrel of a tank. Range is measured from the center of the shooter.
function makePellet(from, owner, angle, power, color) {
  const c = classOf(from), dx = Math.cos(angle), dy = Math.sin(angle);
  const start = power.start ?? c.muzzle, main = power.start === undefined; // guns of evolution parts bring their own
  return {
    x: from.x + dx * start, y: from.y + dy * start, dx, dy, dist: start, start, owner, color,
    damage: power.damage, speed: power.pellet, range: power.range, streak: power.streak ?? c.streak, bore: power.bore ?? c.bore,
    splash: power.splash || 0,
    element: main ? c.element : undefined, fit: c.fit?.[c.element] ?? 1, split: c.pellets > 1 ? partList.earth.split.few : partList.earth.split.count,
    parts: main ? c.parts : null, // what the main gun does when it hits (landed in evolve.js)
  };
}

function updateProjectiles(dt) {
  for (let i = projectiles.length - 1; i >= 0; i--) {
    const p = projectiles[i];
    const x0 = p.x, y0 = p.y;
    // The last step is cut short, so the reach is exact at any frame rate
    const step = Math.min(p.speed * dt, p.range - p.dist);
    if (p.seek) steer(p, step / p.speed);
    bendShot(p, step);
    if (p.returning && flyHome(p)) { projectiles.splice(i, 1); continue; }
    p.x += p.dx * step;
    p.y += p.dy * step;
    p.dist += step;
    pushGrass(p.x, p.y, p.dx, p.dy);
    if (p.element && !p.piece) shotTrail(p, dt);
    if (isInBush(p.x, p.y) && Math.random() < 14 * dt) leaf(p.x, p.y, p.dx, p.dy);

    // A Standing Stone stops everything but what is on its way home. Whoever stands in front of it is met first
    const rock = stones.length && !p.returning && stoneMet(x0, y0, p.x, p.y);
    if (rock) { const back = stoneAhead(x0, y0, p.dx, p.dy, step); p.x = x0 + p.dx * back; p.y = y0 + p.dy * back; }

    if (p.splash) {
      if (Math.random() < 50 * dt) addParticle({ x: p.x - p.dx * 10, y: p.y - p.dy * 10, z: shot.height, color: "#a7abb5", size: 6, life: 0.45, gravity: -40, alpha: 0.5 });
      const wall = rock || Math.abs(p.x) > HALF || Math.abs(p.y) > HALF;
      const done = rocketHit(p, x0, y0);
      if (!done && (wall || p.dist >= p.range)) explode(p);
      if (done || wall || p.dist >= p.range) projectiles.splice(i, 1);
      continue;
    }
    if (pelletHit(p, x0, y0)) {
      if (!turnBack(p)) projectiles.splice(i, 1);
      continue;
    }

    const hitWall = rock || Math.abs(p.x) > HALF || Math.abs(p.y) > HALF;
    if (hitWall) {
      const wx = Math.max(-HALF, Math.min(HALF, p.x)), wy = Math.max(-HALF, Math.min(HALF, p.y));
      impacts.push({ x: wx, y: wy, age: 0 });
      sparks(wx, wy, p.dx, p.dy, "#9a9fab", p.piece ? 1 : 5);
      p.x = wx; p.y = wy;
      splitRock(p);
    }
    const spent = p.dist >= p.range;
    if (spent && !hitWall && !p.piece) sparks(p.x, p.y, -p.dx * 0.5, -p.dy * 0.5, p.element ? elementLook[p.element].bits[0] : p.color || "#ffe4a8", 3); // fizzles out
    if ((hitWall || spent) && !turnBack(p)) projectiles.splice(i, 1);
  }
  for (let i = impacts.length - 1; i >= 0; i--) {
    impacts[i].age += dt;
    if (impacts[i].age > 0.3) impacts.splice(i, 1);
  }
}

// The streak of each color, painted once: a wedge that starts as nothing and brightens to its head
const streaks = new Map();
function streakOf(color) {
  let picture = streaks.get(color);
  if (!picture) {
    picture = document.createElement("canvas");
    picture.width = 128;
    picture.height = 16;
    const c = picture.getContext("2d");
    const g = c.createLinearGradient(0, 0, 128, 0);
    g.addColorStop(0, color + "00");
    g.addColorStop(1, color + "bb");
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(0, 8);
    c.lineTo(128, 0);
    c.lineTo(128, 16);
    c.fill();
    streaks.set(color, picture);
  }
  return picture;
}

// A bright core with a streak of light behind it, and its glow on the floor below
function drawProjectile(p) {
  if (p.splash) {
    drawGlow(p.x - p.dx * 9, Y(p.y - p.dy * 9, shot.height), 22, "#ff9f5a", 0.9);
    drawFootprint(p.x, p.y, Math.atan2(p.dy, p.dx), [[8, -3], [8, 3], [-8, 3], [-8, -3]]);
    drawBox({ x: p.x, y: p.y, angle: Math.atan2(p.dy, p.dx), len: 17, wide: 7, z0: shot.height - 3, z1: shot.height + 4, lx: 0, ly: 0, round: 2 },
      { top: p.color || "#ffd98a", side: shade(p.color || "#ffd98a", 0.65) });
    return;
  }
  if (p.returning) { drawBlade(p); return; }
  if (p.shard?.colors) { drawThrownShard(p); return; }
  if (p.boulder) { drawThrownBoulder(p); return; }
  if (p.feather) { drawThrownFeather(p); return; }
  if (p.push) drawShove(p);
  if (p.surges) drawSurge(p);
  const own = p.color || "#ffd98a"; // other players' pellets carry their color. With an element it stays as the light on the floor
  const color = p.element ? elementLook[p.element].streak : own;
  const left = Math.min(1, 0.35 + (p.range - p.dist) / 120); // shrinks near the end of its range
  const x = p.x, y = Y(p.y, shot.height);
  const len = Math.min(p.streak, p.dist - p.start);
  const dx = p.dx, dy = p.dy * TILT;

  if (!p.piece) drawGlow(x, Y(p.y), 30 * left, own, p.element ? 0.32 : 0.22);

  if (len > 4 && !p.piece) {
    const tx = x - dx * len, ty = y - dy * len;
    const flat = Math.hypot(dx, dy) || 1;
    const nx = -dy / flat * p.bore * 0.58 * left, ny = dx / flat * p.bore * 0.58 * left;
    // The picture runs from (0, 0) to (1, 1); stretch it from the tail to the head
    ctx.save();
    ctx.transform(x - tx, y - ty, 2 * nx, 2 * ny, tx - nx, ty - ny);
    ctx.drawImage(streakOf(color), 0, 0, 1, 1);
    ctx.restore();
  }
  if (!p.piece) drawGlow(x, y, 16 * left, color, 0.8);
  if (p.element) { drawElementShot(p, x, y, p.bore / 5.5 * left * 1.05); return; }
  ctx.strokeStyle = "#fffdf5";
  ctx.lineWidth = p.bore * left;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x - dx * 6 * left, y - dy * 6 * left);
  ctx.lineTo(x + dx * 3 * left, y + dy * 3 * left);
  ctx.stroke();
}

function drawImpacts() {
  for (const f of impacts) {
    const k = Math.max(0, f.age) / 0.3;
    drawGlow(f.x, Y(f.y, shot.height), 26 * (f.big || 1), f.color || "#ffd98a", 0.7 * (1 - k));
    ctx.globalAlpha = 1 - k;
    ctx.strokeStyle = f.color || "#ffe4a8";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(f.x, Y(f.y, shot.height), 3 + k * 10, (3 + k * 10) * TILT, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}
