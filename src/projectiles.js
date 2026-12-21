// Shooting: small rounded arrow pellets with a ghost trail.
// Uses ctx, Y, TILT, player, mouse, time, HALF and screenToWorld from game.js.

const projectiles = [];
const impacts = [];
const shot = {
  speed: 950,       // pixels per second
  cooldown: 0.16,   // seconds between shots while holding the button
  height: 12,       // how high above the floor pellets fly (about mid height of a block)
  trail: 8,         // ghost copies kept behind each pellet
  trailGap: 14,     // distance between ghost copies, the same on every screen refresh rate
  range: 500,       // how far a pellet reaches, measured from the center of the shooter
  muzzle: 25,       // distance from the center of a block to the end of its barrel
};
let fireTimer = 0;

function updateShooting(dt) {
  fireTimer -= dt;
  // Clicking and holding share one fire rate. A click during the cooldown is remembered and
  // fires as soon as it can, and a click shorter than one frame still counts.
  if (player.dead) { mouse.clicked = false; return; }
  if ((!mouse.down && !mouse.clicked) || fireTimer > 0) return;
  mouse.clicked = false;
  // Carry over the part of a frame we were late by, so the rate is the same on every screen
  fireTimer = Math.max(fireTimer, -dt) + shot.cooldown;

  const dx = Math.cos(player.angle), dy = Math.sin(player.angle);
  const start = shot.muzzle;
  const p = { x: player.x + dx * start, y: player.y + dy * start, dx, dy, dist: start, trail: [], owner: net.id };
  projectiles.push(p);
  sendShot(p);
  kick(player, -dx, -dy, 4); // recoil: the block jolts back from the shot
  player.muzzle = 1;
  if (time < player.shieldUntil) { player.shieldUntil = 0; sendStateNow(); } // no shooting from behind the shield
  player.lastActive = time; // shooting reveals you
  player.lastShot = time;   // and pauses health regeneration
}

function updateProjectiles(dt) {
  for (let i = projectiles.length - 1; i >= 0; i--) {
    const p = projectiles[i];
    const ghost = p.trail[p.trail.length - 1];
    if (!ghost || Math.hypot(p.x - ghost.x, p.y - ghost.y) >= shot.trailGap) p.trail.push({ x: p.x, y: p.y });
    if (p.trail.length > shot.trail) p.trail.shift();
    const x0 = p.x, y0 = p.y;
    // The last step is cut short, so the reach is exact at any frame rate
    const step = Math.min(shot.speed * dt, shot.range - p.dist);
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
    const spent = p.dist >= shot.range;
    if (spent && !hitWall) sparks(p.x, p.y, -p.dx * 0.5, -p.dy * 0.5, p.color || "#ffe4a8", 3); // fizzles out
    if (hitWall || spent) projectiles.splice(i, 1);
  }
  for (let i = impacts.length - 1; i >= 0; i--) {
    impacts[i].age += dt;
    if (impacts[i].age > 0.3) impacts.splice(i, 1);
  }
}

// Rounded arrowhead pointing along +x, about 13 pixels long
function arrowPath(scale) {
  ctx.beginPath();
  ctx.moveTo(7 * scale, 0);
  ctx.quadraticCurveTo(1 * scale, -5 * scale, -5 * scale, -4 * scale);
  ctx.quadraticCurveTo(-2 * scale, 0, -5 * scale, 4 * scale);
  ctx.quadraticCurveTo(1 * scale, 5 * scale, 7 * scale, 0);
  ctx.closePath();
}

function drawProjectile(p) {
  const angle = Math.atan2(p.dy * TILT, p.dx);
  const n = p.trail.length;
  const left = Math.min(1, 0.35 + (shot.range - p.dist) / 120); // shrinks near the end of its range

  // Ghost trail: older copies are smaller and fainter
  for (let i = 0; i < n; i++) {
    const k = (i + 1) / (n + 1);
    const t = p.trail[i];
    ctx.save();
    ctx.translate(t.x, Y(t.y, shot.height));
    ctx.rotate(angle);
    ctx.globalAlpha = 0.5 * k;
    ctx.fillStyle = p.color || "#ffe4a8";
    arrowPath(0.55 + 0.45 * k);
    ctx.fill();
    ctx.restore();
  }
  ctx.globalAlpha = 1;

  // Shadow on the floor
  ctx.fillStyle = "rgba(0, 0, 0, 0.3)";
  ctx.beginPath();
  ctx.ellipse(p.x, Y(p.y), 5, 2.5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(p.x, Y(p.y, shot.height));
  ctx.rotate(angle);
  ctx.fillStyle = p.color || "#fff1cf"; // other players' pellets carry their color
  arrowPath(left);
  ctx.fill();
  ctx.restore();
}

function drawImpacts() {
  for (const f of impacts) {
    const k = f.age / 0.3;
    ctx.strokeStyle = `rgba(255, 228, 168, ${(1 - k).toFixed(3)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(f.x, Y(f.y, shot.height), 3 + k * 10, (3 + k * 10) * TILT, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
}
