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
  fireTimer -= dt;
  // Clicking and holding share one fire rate. A click during the cooldown is remembered and
  // fires as soon as it can, and a click shorter than one frame still counts.
  if (player.dead) { mouse.clicked = false; return; }
  if ((!input.fire && !mouse.clicked) || fireTimer > 0) return;
  mouse.clicked = false;
  // Carry over the part of a frame we were late by, so the rate is the same on every screen
  fireTimer = Math.max(fireTimer, -dt) + tune.rate;

  const angles = aimedShot();
  const c = classOf(player);
  for (const a of angles) projectiles.push(makePellet(player, net.id, a, tune));
  sendShot(angles);
  playShot(player);
  kick(player, -Math.cos(player.angle), -Math.sin(player.angle), c.kick); // recoil: the block jolts back
  player.muzzle = 1;
  if (time < player.shieldUntil) { player.shieldUntil = 0; sendStateNow(); } // no shooting from behind the shield
  player.lastActive = time; // shooting reveals you
  player.lastShot = time;   // and pauses health regeneration
}

// A pellet leaving the barrel of a tank. Range is measured from the center of the shooter.
function makePellet(from, owner, angle, power, color) {
  const c = classOf(from), dx = Math.cos(angle), dy = Math.sin(angle);
  return {
    x: from.x + dx * c.muzzle, y: from.y + dy * c.muzzle, dx, dy, dist: c.muzzle, start: c.muzzle, owner, color,
    damage: power.damage, speed: power.pellet, range: power.range, streak: c.streak, bore: c.bore,
  };
}

function updateProjectiles(dt) {
  for (let i = projectiles.length - 1; i >= 0; i--) {
    const p = projectiles[i];
    const x0 = p.x, y0 = p.y;
    // The last step is cut short, so the reach is exact at any frame rate
    const step = Math.min(p.speed * dt, p.range - p.dist);
    p.x += p.dx * step;
    p.y += p.dy * step;
    p.dist += step;
    pushGrass(p.x, p.y, p.dx, p.dy);
    if (isInBush(p.x, p.y) && Math.random() < 14 * dt) leaf(p.x, p.y, p.dx, p.dy);

    if (pelletHit(p, x0, y0)) {
      impacts.push({ x: p.x, y: p.y, age: 0 });
      sparks(p.x, p.y, p.dx, p.dy, "#ffe4a8", 4);
      projectiles.splice(i, 1);
      continue;
    }

    const hitWall = Math.abs(p.x) > HALF || Math.abs(p.y) > HALF;
    if (hitWall) {
      const wx = Math.max(-HALF, Math.min(HALF, p.x)), wy = Math.max(-HALF, Math.min(HALF, p.y));
      impacts.push({ x: wx, y: wy, age: 0 });
      sparks(wx, wy, p.dx, p.dy, "#9a9fab");
    }
    const spent = p.dist >= p.range;
    if (spent && !hitWall) sparks(p.x, p.y, -p.dx * 0.5, -p.dy * 0.5, p.color || "#ffe4a8", 3); // fizzles out
    if (hitWall || spent) projectiles.splice(i, 1);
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
  const color = p.color || "#ffd98a"; // other players' pellets carry their color
  const left = Math.min(1, 0.35 + (p.range - p.dist) / 120); // shrinks near the end of its range
  const x = p.x, y = Y(p.y, shot.height);
  const len = Math.min(p.streak, p.dist - p.start);
  const dx = p.dx, dy = p.dy * TILT;

  drawGlow(x, Y(p.y), 30 * left, color, 0.22);

  if (len > 4) {
    const tx = x - dx * len, ty = y - dy * len;
    const flat = Math.hypot(dx, dy) || 1;
    const nx = -dy / flat * p.bore * 0.58 * left, ny = dx / flat * p.bore * 0.58 * left;
    // The picture runs from (0, 0) to (1, 1); stretch it from the tail to the head
    ctx.save();
    ctx.transform(x - tx, y - ty, 2 * nx, 2 * ny, tx - nx, ty - ny);
    ctx.drawImage(streakOf(color), 0, 0, 1, 1);
    ctx.restore();
  }
  drawGlow(x, y, 16 * left, color, 0.8);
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
    const k = f.age / 0.3;
    drawGlow(f.x, Y(f.y, shot.height), 26, "#ffd98a", 0.7 * (1 - k));
    ctx.strokeStyle = `rgba(255, 228, 168, ${(1 - k).toFixed(3)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(f.x, Y(f.y, shot.height), 3 + k * 10, (3 + k * 10) * TILT, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
}
