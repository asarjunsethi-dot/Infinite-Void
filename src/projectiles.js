// Shooting: small rounded arrow pellets with a ghost trail.
// Uses ctx, Y, TILT, player, mouse, time, HALF and screenToWorld from game.js.

const projectiles = [];
const impacts = [];
const shot = {
  speed: 950,       // pixels per second
  cooldown: 0.16,   // seconds between shots while holding the button
  height: 12,       // how high above the floor pellets fly (about mid height of a block)
  trail: 8,         // ghost copies kept behind each pellet
  life: 2.5,        // seconds before a pellet disappears on its own
};
let fireTimer = 0;
let wasDown = false;

function updateShooting(dt) {
  fireTimer -= dt;
  // A fresh click always fires; holding the button keeps firing at the cooldown rate
  const fresh = mouse.down && !wasDown;
  wasDown = mouse.down;
  if (player.dead || !mouse.down || (!fresh && fireTimer > 0)) return;
  fireTimer = shot.cooldown;

  const dx = Math.cos(player.angle), dy = Math.sin(player.angle);
  const start = player.size / 2 + 8;
  const p = { x: player.x + dx * start, y: player.y + dy * start, dx, dy, age: 0, trail: [], owner: net.id };
  projectiles.push(p);
  sendShot(p);
  kick(player, -dx, -dy, 4); // recoil: the block jolts back from the shot
  player.lastActive = time; // shooting reveals you
  player.lastShot = time;   // and pauses health regeneration
}

function updateProjectiles(dt) {
  for (let i = projectiles.length - 1; i >= 0; i--) {
    const p = projectiles[i];
    p.trail.push({ x: p.x, y: p.y });
    if (p.trail.length > shot.trail) p.trail.shift();
    const x0 = p.x, y0 = p.y;
    p.x += p.dx * shot.speed * dt;
    p.y += p.dy * shot.speed * dt;
    p.age += dt;
    pushGrass(p.x, p.y, p.dx, p.dy);

    if (pelletHit(p, x0, y0)) {
      impacts.push({ x: p.x, y: p.y, age: 0 });
      projectiles.splice(i, 1);
      continue;
    }

    const hitWall = Math.abs(p.x) > HALF || Math.abs(p.y) > HALF;
    if (hitWall) {
      impacts.push({ x: Math.max(-HALF, Math.min(HALF, p.x)), y: Math.max(-HALF, Math.min(HALF, p.y)), age: 0 });
    }
    if (hitWall || p.age > shot.life) projectiles.splice(i, 1);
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

  // Ghost trail: older copies are smaller and fainter
  for (let i = 0; i < n; i++) {
    const k = (i + 1) / (n + 1);
    const t = p.trail[i];
    ctx.save();
    ctx.translate(t.x, Y(t.y, shot.height));
    ctx.rotate(angle);
    ctx.globalAlpha = 0.5 * k;
    ctx.fillStyle = "#ffe4a8";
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
  ctx.fillStyle = "#fff1cf";
  arrowPath(1);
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
