// Combat: hitboxes, player collision, health, damage, regeneration and respawning.
// Uses player, net, projectiles, time, HALF, Y, ctx, TILT and drawBlock from the other files.

const combat = {
  radius: 20,        // circular hitbox of every player block
  pelletRadius: 5,   // hitbox of a pellet
  maxHp: 100,
  damage: 8,         // per pellet: 13 hits to knock someone out
  regenDelay: 3,     // seconds without shooting or being hit before health regenerates
  regenRate: 13,     // health per second while regenerating
  respawn: 3,        // seconds before you come back
  shield: 1.5,       // seconds of protection after respawning, ends early if you shoot
  dummyRespawn: 1.2, // seconds before the training dummy comes back
};

Object.assign(player, { hp: combat.maxHp, dead: false, respawnAt: 0, shieldUntil: 0, lastHurt: -10, lastShot: -10, flash: 0 });

// A target near spawn for practising alone. It only exists on your own screen.
const dummy = {
  x: 240, y: -120, vx: 0, vy: 0, angle: Math.PI * 0.75,
  hp: combat.maxHp, lastHurt: -10, flash: 0, name: "Training dummy",
  colors: { top: "#b8bcc6", side: "#7d828d" },
};

const popups = [];                      // floating damage numbers
const banner = { text: "", until: 0 };  // short messages at the top of the screen

function showBanner(text, seconds = 2.5) {
  banner.text = text;
  banner.until = time + seconds;
}

// Solid bodies the local player can bump into
function solidBodies() {
  const list = dummy.dead ? [] : [dummy];
  for (const r of net.remotes.values()) if (!r.dead) list.push(r);
  return list;
}

// Push the local player out of anyone they overlap, and stop their motion into them
function resolveCollisions() {
  if (player.dead) return;
  const min = combat.radius * 2;
  for (const b of solidBodies()) {
    let dx = player.x - b.x, dy = player.y - b.y;
    let d = Math.hypot(dx, dy);
    if (d >= min) continue;
    if (d < 0.001) { dx = 1; dy = 0; d = 1; }
    const nx = dx / d, ny = dy / d;
    player.x += nx * (min - d);
    player.y += ny * (min - d);
    const into = player.vx * nx + player.vy * ny;
    if (into < 0) { player.vx -= into * nx; player.vy -= into * ny; }
  }
}

// True when the segment from (x0, y0) to (x1, y1) passes within r of (cx, cy).
// Checking the whole path stops fast pellets from skipping through a target.
function segmentHits(x0, y0, x1, y1, cx, cy, r) {
  const vx = x1 - x0, vy = y1 - y0;
  const len2 = vx * vx + vy * vy;
  let t = len2 > 0 ? ((cx - x0) * vx + (cy - y0) * vy) / len2 : 0;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(x0 + vx * t - cx, y0 + vy * t - cy) < r;
}

// Damage numbers: hits on the same target in quick succession add up into one number
function popup(target, amount, color) {
  const recent = popups.find((p) => p.target === target && !p.text && p.age < 0.35);
  if (recent) { recent.amount += amount; recent.age = 0; return; }
  popups.push({ target, amount, color, age: 0 });
}

// One of your pellets landed: tick marks at the cursor and a number, or "Blocked" on a shield
function confirmHit(target, blocked) {
  if (blocked) {
    const recent = popups.find((p) => p.target === target && p.text);
    if (recent) recent.age = 0;
    else popups.push({ target, text: "Blocked", color: "#8fd3ff", age: 0 });
    return;
  }
  effects.hitMarker = 1;
  popup(target, combat.damage, "#ffffff");
}

// Recoil: push a block's drawn position a few pixels along (dx, dy); it springs back on its own
function kick(ent, dx, dy, amount) {
  ent.kx = (ent.kx || 0) + dx * amount;
  ent.ky = (ent.ky || 0) + dy * amount;
}

function hurtLocal(byId, dx, dy) {
  if (time < player.shieldUntil) return;
  player.hp = Math.max(0, player.hp - combat.damage);
  player.lastHurt = time;
  player.lastActive = time; // getting hit reveals you
  player.flash = 1;
  effects.hurt = 1;
  effects.shake = 3;
  kick(player, dx, dy, 3);
  popup(player, combat.damage, "#ff8a7a");
  if (player.hp <= 0) knockOut(byId);
  sendStateNow();
}

function knockOut(byId) {
  player.dead = true;
  player.vx = player.vy = 0;
  effects.shake = 9;
  shatter(player, playerColors[net.color]);
  player.respawnAt = time + combat.respawn;
  const killer = net.remotes.get(byId);
  showBanner(killer ? `Knocked out by ${killer.name}` : "Knocked out", combat.respawn);
  net.send("down", { id: net.id, by: byId });
}

function respawn() {
  // Pick a clear spot away from other players and out of the grass
  let best = null;
  for (let i = 0; i < 30; i++) {
    const x = (Math.random() - 0.5) * (HALF * 2 - 400);
    const y = (Math.random() - 0.5) * (HALF * 2 - 400);
    if (isInBush(x, y)) continue;
    let near = Infinity;
    for (const r of net.remotes.values()) near = Math.min(near, Math.hypot(r.x - x, r.y - y));
    if (!best || near > best.near) best = { x, y, near };
    if (near > 600) break;
  }
  Object.assign(player, best ? { x: best.x, y: best.y } : { x: 0, y: 0 });
  player.hp = combat.maxHp;
  player.dead = false;
  player.shieldUntil = time + combat.shield;
  player.lastHurt = -10;
  mouse.down = mouse.clicked = false; // a button still held must not break the new shield
  camera.x = player.x;
  camera.y = player.y;
  sendStateNow();
}

// Move a pellet that hit back to the surface it struck, so the impact shows in the right place
function touch(p, target) {
  p.x = target.x - p.dx * combat.radius;
  p.y = target.y - p.dy * combat.radius;
}

// Called for every pellet each frame with its previous position. Returns true if it hit something.
function pelletHit(p, x0, y0) {
  const reach = combat.radius + combat.pelletRadius;
  if (p.owner !== net.id && !player.dead && segmentHits(x0, y0, p.x, p.y, player.x, player.y, reach)) {
    touch(p, player);
    hurtLocal(p.owner, p.dx, p.dy);
    return true;
  }
  for (const r of net.remotes.values()) {
    if (r.dead || r.id === p.owner) continue;
    if (segmentHits(x0, y0, p.x, p.y, r.x, r.y, reach)) {
      // The other player's own game applies the damage; show the hit here right away
      touch(p, r);
      if (!r.shield) { r.flash = 1; kick(r, p.dx, p.dy, 3); }
      if (p.owner === net.id) confirmHit(r, r.shield);
      return true;
    }
  }
  if (!dummy.dead && segmentHits(x0, y0, p.x, p.y, dummy.x, dummy.y, reach)) {
    touch(p, dummy);
    dummy.hp = Math.max(0, dummy.hp - combat.damage);
    dummy.lastHurt = time;
    dummy.flash = 1;
    kick(dummy, p.dx, p.dy, 3);
    if (p.owner === net.id) confirmHit(dummy, false);
    if (dummy.hp <= 0) {
      dummy.dead = true;
      dummy.respawnAt = time + combat.dummyRespawn;
      shatter(dummy, dummy.colors);
      showBanner("Training dummy knocked out", 1.5);
    }
    return true;
  }
  return false;
}

function updateCombat(dt) {
  // Regeneration after a quiet spell, like Brawl Stars
  const quiet = Math.min(time - player.lastHurt, time - player.lastShot);
  if (!player.dead && quiet > combat.regenDelay && player.hp < combat.maxHp) {
    player.hp = Math.min(combat.maxHp, player.hp + combat.regenRate * dt);
  }
  if (time - dummy.lastHurt > combat.regenDelay) dummy.hp = Math.min(combat.maxHp, dummy.hp + combat.regenRate * 2 * dt);
  if (player.dead && time >= player.respawnAt) respawn();
  if (dummy.dead && time >= dummy.respawnAt) Object.assign(dummy, { dead: false, hp: combat.maxHp, flash: 1, lastHurt: -10 });

  const fade = Math.exp(-8 * dt);
  const settle = Math.exp(-16 * dt);
  const spent = Math.exp(-30 * dt);
  for (const e of [player, dummy, ...net.remotes.values()]) {
    e.flash = (e.flash || 0) * fade;
    e.muzzle = (e.muzzle || 0) * spent;
    e.kx = (e.kx || 0) * settle;
    e.ky = (e.ky || 0) * settle;
    updateBar(e, dt);
  }
  for (let i = popups.length - 1; i >= 0; i--) {
    popups[i].age += dt;
    if (popups[i].age > 0.8) popups.splice(i, 1);
  }
}

// ---------- Drawing ----------
// Health bars only show while someone is hurt: they fade in on damage and fade out
// once health is full again. A pale "recent damage" segment drains behind the bar.
const BAR_LIFT = 20; // gap between the top of the block and the bar, so it never covers the block

function updateBar(e, dt) {
  const hp = e.hp ?? combat.maxHp;
  const hurt = hp < combat.maxHp - 0.5 && !e.dead;
  e.barAlpha = (e.barAlpha || 0) + ((hurt ? 1 : 0) - (e.barAlpha || 0)) * (1 - Math.exp(-(hurt ? 14 : 4) * dt));
  if (e.trail === undefined || e.trail < hp) e.trail = hp;
  else e.trail += (hp - e.trail) * (1 - Math.exp(-3 * dt));
}

function drawHealthBar(e, color) {
  const a = e.barAlpha || 0;
  if (a < 0.02) return;
  const w = 34, h = 4;
  const x = e.x + (e.kx || 0) - w / 2;
  const top = Y(e.y, player.height + BAR_LIFT);
  const hp = Math.max(0, e.hp ?? combat.maxHp);
  ctx.globalAlpha = a;
  ctx.fillStyle = "rgba(0, 0, 0, 0.5)";
  ctx.beginPath();
  ctx.roundRect(x - 1, top - 1, w + 2, h + 2, 3);
  ctx.fill();
  ctx.fillStyle = "rgba(255, 255, 255, 0.45)";
  ctx.beginPath();
  ctx.roundRect(x, top, w * Math.max(hp, e.trail || 0) / combat.maxHp, h, 2);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x, top, w * hp / combat.maxHp, h, 2);
  ctx.fill();
  ctx.globalAlpha = 1;
}

// Names sit above the bar's spot whether or not the bar is showing, so they never jump
function drawNameTag(e, name) {
  ctx.fillStyle = "rgba(255, 255, 255, 0.6)";
  ctx.font = "11px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(name, e.x + (e.kx || 0), Y(e.y, player.height + BAR_LIFT + 8));
  ctx.textAlign = "start";
}

function drawShield(e) {
  const a = 0.35 + 0.25 * Math.sin(time * 18);
  ctx.strokeStyle = `rgba(143, 211, 255, ${a.toFixed(3)})`;
  ctx.fillStyle = "rgba(143, 211, 255, 0.1)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(e.x, Y(e.y), combat.radius + 8, (combat.radius + 8) * TILT, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}

function drawDummy() {
  drawBlock(dummy, dummy.colors, 1);
  drawHealthBar(dummy, "#ff6b6b");
  drawNameTag(dummy, dummy.name);
}

function drawPopups() {
  ctx.font = "bold 13px system-ui, sans-serif";
  for (const p of popups) {
    // Right of the block and below the name tag's height, so it never covers the name or the bar
    const x = p.target.x + 30, y = Y(p.target.y, 4 + p.age * 30);
    ctx.globalAlpha = 1 - (p.age / 0.8) ** 2;
    ctx.fillStyle = "rgba(0, 0, 0, 0.6)";
    ctx.fillText(p.text || "-" + p.amount, x + 1, y + 1);
    ctx.fillStyle = p.color;
    ctx.fillText(p.text || "-" + p.amount, x, y);
  }
  ctx.globalAlpha = 1;
}

// Screen space: knocked out notice and banners
function drawCombatOverlay() {
  ctx.textAlign = "center";
  if (player.dead) {
    ctx.fillStyle = "rgba(0, 0, 0, 0.35)";
    ctx.fillRect(0, 0, innerWidth, innerHeight);
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 22px system-ui, sans-serif";
    ctx.fillText("Knocked out", innerWidth / 2, innerHeight / 2 - 8);
    ctx.fillStyle = "rgba(255, 255, 255, 0.6)";
    ctx.font = "14px system-ui, sans-serif";
    ctx.fillText(`Respawning in ${Math.max(0, player.respawnAt - time).toFixed(1)}`, innerWidth / 2, innerHeight / 2 + 16);
  } else if (time < banner.until) {
    ctx.fillStyle = "rgba(255, 255, 255, 0.85)";
    ctx.font = "14px system-ui, sans-serif";
    ctx.fillText(banner.text, innerWidth / 2, 34);
  }
  ctx.textAlign = "start";
}
