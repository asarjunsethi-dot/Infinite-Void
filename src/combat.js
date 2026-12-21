// Combat: hitboxes, player collision, health, damage, regeneration and respawning.
// Uses player, net, projectiles, time, HALF, Y, ctx, TILT and drawBlock from the other files.

const combat = {
  radius: 20,        // circular hitbox of every player block
  pelletRadius: 5,   // hitbox of a pellet
  maxHp: 100,
  damage: 8,         // per pellet with no upgrades: 13 hits to knock someone out
  low: 0.35,         // below this part of full health your bar and the screen edges turn red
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

// Most things have 100 health; upgraded players and shapes carry their own maximum
const maxOf = (e) => e.maxHp || combat.maxHp;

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
  for (const s of shapes) if (standing(s) && Math.abs(s.x - player.x) < 90 && Math.abs(s.y - player.y) < 90) list.push(s);
  return list;
}

const touching = new Set(); // what you are pressed against this frame

// Push the local player out of anyone they overlap, and stop their motion into them
function resolveCollisions() {
  touching.clear();
  if (player.dead) return;
  for (const b of solidBodies()) {
    const min = combat.radius + (b.radius || combat.radius);
    let dx = player.x - b.x, dy = player.y - b.y;
    let d = Math.hypot(dx, dy);
    if (d < min + 3) touching.add(b);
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
function confirmHit(target, blocked, amount) {
  if (blocked) {
    const recent = popups.find((p) => p.target === target && p.text);
    if (recent) recent.age = 0;
    else popups.push({ target, text: "Blocked", color: "#8fd3ff", age: 0 });
    return;
  }
  effects.hitMarker = 1;
  popup(target, Math.round(amount), "#ffffff");
}

// Recoil: push a block's drawn position a few pixels along (dx, dy); it springs back on its own
function kick(ent, dx, dy, amount) {
  ent.kx = (ent.kx || 0) + dx * amount;
  ent.ky = (ent.ky || 0) + dy * amount;
}

function hurtLocal(byId, dx, dy, amount) {
  if (player.dead || time < player.shieldUntil) return;
  player.hp = Math.max(0, player.hp - amount);
  player.lastHurt = time;
  player.lastActive = time; // getting hit reveals you
  player.flash = 1;
  effects.hurt = 1;
  effects.shake = 3;
  kick(player, dx, dy, 3);
  popup(player, Math.round(amount), "#ff8a7a");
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
  net.send("down", { id: net.id, by: byId, lv: build.level });
  loseProgress();
}

function respawn() {
  // Pick a clear spot away from other players and out of the grass
  let best = null;
  for (let i = 0; i < 30; i++) {
    const x = (Math.random() - 0.5) * (HALF * 2 - 400);
    const y = (Math.random() - 0.5) * (HALF * 2 - 400);
    if (isInBush(x, y) || shapeTouching(x, y, x, y, 60)) continue;
    let near = Infinity;
    for (const r of net.remotes.values()) near = Math.min(near, Math.hypot(r.x - x, r.y - y));
    if (!best || near > best.near) best = { x, y, near };
    if (near > 600) break;
  }
  Object.assign(player, best ? { x: best.x, y: best.y } : { x: 0, y: 0 });
  player.hp = tune.health;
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
  const r = target.radius || combat.radius;
  p.x = target.x - p.dx * r;
  p.y = target.y - p.dy * r;
}

// Called for every pellet each frame with its previous position. Returns true if it hit something.
function pelletHit(p, x0, y0) {
  const reach = combat.radius + combat.pelletRadius;
  if (p.owner !== net.id && !player.dead && segmentHits(x0, y0, p.x, p.y, player.x, player.y, reach)) {
    touch(p, player);
    hurtLocal(p.owner, p.dx, p.dy, p.damage);
    return true;
  }
  for (const r of net.remotes.values()) {
    if (r.dead || r.id === p.owner) continue;
    if (segmentHits(x0, y0, p.x, p.y, r.x, r.y, reach)) {
      // The other player's own game applies the damage; show the hit here right away
      touch(p, r);
      if (!r.shield) { r.flash = 1; kick(r, p.dx, p.dy, 3); }
      if (p.owner === net.id) confirmHit(r, r.shield, p.damage);
      return true;
    }
  }
  if (!dummy.dead && segmentHits(x0, y0, p.x, p.y, dummy.x, dummy.y, reach)) {
    touch(p, dummy);
    if (p.owner === net.id) confirmHit(dummy, false, p.damage);
    hurtDummy(p.damage, p.dx, p.dy);
    return true;
  }
  const s = shapeTouching(x0, y0, p.x, p.y, combat.pelletRadius);
  if (s) {
    touch(p, s);
    // Each player only counts their own pellets and tells the others, so no hit is counted twice
    if (p.owner === net.id) { effects.hitMarker = 1; hurtShape(s, p.damage, true); }
    else s.flash = 1;
    return true;
  }
  return false;
}

function hurtDummy(amount, dx, dy) {
  dummy.hp = Math.max(0, dummy.hp - amount);
  dummy.lastHurt = time;
  dummy.flash = 1;
  kick(dummy, dx, dy, 3);
  if (dummy.hp > 0) return;
  dummy.dead = true;
  dummy.respawnAt = time + combat.dummyRespawn;
  shatter(dummy, dummy.colors);
  showBanner("Training dummy knocked out", 1.5);
}

// Crashing: whatever you press against takes your body damage and gives its own back.
// Against players, each side's own game applies the damage it receives, as with pellets.
function updateCrashes() {
  for (const b of touching) {
    if (player.dead) return;
    if (time - (b.bumpedAt ?? -10) < BUMP_GAP) continue;
    b.bumpedAt = time;
    const d = Math.hypot(b.x - player.x, b.y - player.y) || 1;
    const nx = (b.x - player.x) / d, ny = (b.y - player.y) / d;
    if (b.kind) {
      const back = shapeKinds[b.kind].bump;
      hurtShape(b, tune.body, true);
      hurtLocal(null, -nx, -ny, back);
    } else if (b === dummy) {
      confirmHit(dummy, false, tune.body);
      hurtDummy(tune.body, nx, ny);
    } else {
      if (!b.shield) { b.flash = 1; kick(b, nx, ny, 3); }
      confirmHit(b, b.shield, tune.body);
      hurtLocal(b.id, -nx, -ny, b.body || 6);
    }
  }
}

function updateCombat(dt) {
  updateCrashes();
  // Regeneration after a quiet spell, like Brawl Stars
  const quiet = Math.min(time - player.lastHurt, time - player.lastShot);
  if (!player.dead && quiet > combat.regenDelay && player.hp < tune.health) {
    player.hp = Math.min(tune.health, player.hp + tune.regen * dt);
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
// Three separate places, so nothing piles up: names above a block, health below it, damage numbers
// to its right. Your own health is not on the block at all: it is a fixed bar at the bottom center.
// Other players' bars only show while they are hurt. A pale "recent damage" part drains behind.
const NAME_LIFT = 22; // gap between the top of a block and its name
const BAR_DROP = 32;  // floor distance from the center of a block down to its bar

function updateBar(e, dt) {
  const hp = e.hp ?? maxOf(e);
  const hurt = hp < maxOf(e) - 0.5 && !e.dead;
  e.barAlpha = (e.barAlpha || 0) + ((hurt ? 1 : 0) - (e.barAlpha || 0)) * (1 - Math.exp(-(hurt ? 14 : 4) * dt));
  if (e.trail === undefined || e.trail < hp) e.trail = hp;
  else e.trail += (hp - e.trail) * (1 - Math.exp(-3 * dt));
}

// One rounded bar in a dark tray, used for everyone
function paintBar(x, y, w, h, e, color) {
  const hp = Math.min(1, Math.max(0, e.hp ?? maxOf(e)) / maxOf(e));
  const recent = Math.min(1, Math.max(hp, (e.trail || 0) / maxOf(e)));
  const part = (px, py, pw, ph, fill) => {
    if (pw <= 0) return;
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.roundRect(px, py, pw, ph, ph / 2);
    ctx.fill();
  };
  part(x - 2, y - 2, w + 4, h + 4, "rgba(12, 13, 16, 0.7)");
  part(x, y, w * recent, h, "rgba(255, 255, 255, 0.5)");
  part(x, y, w * hp, h, color);
}

function drawHealthBar(e, drop = BAR_DROP) {
  const a = e.barAlpha || 0;
  if (a < 0.02) return;
  ctx.globalAlpha = a;
  paintBar(e.x - 20, Y(e.y + drop), 40, 4, e, "#ff6b6b");
  ctx.globalAlpha = 1;
}

function drawNameTag(e, name) {
  ctx.fillStyle = "rgba(255, 255, 255, 0.65)";
  ctx.font = "11px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(name, e.x, Y(e.y, player.height + NAME_LIFT));
  ctx.textAlign = "start";
}

// Names and bars are drawn after the grass and blocks, so they are never cut in half
function drawLabels() {
  const list = [...net.remotes.values()].filter((r) => !r.dead && canSee(r));
  if (!dummy.dead) list.push(dummy);
  for (const e of list) {
    drawHealthBar(e);
    drawNameTag(e, (e.name || "Player") + (e.level ? ` · ${e.level}` : ""));
  }
  for (const s of shapes) if (standing(s) && nearCamera(s.x, s.y, 60)) drawHealthBar(s, s.radius + 14);
}

// Screen space: your own health, always in the same place
function drawOwnHealth() {
  const w = Math.min(220, innerWidth * 0.5), h = 10;
  const x = innerWidth / 2 - w / 2, y = innerHeight - 46;
  paintBar(x, y, w, h, player, player.hp <= combat.low * tune.health ? "#ff6b6b" : "#7fe08a");
  ctx.font = "bold 12px system-ui, sans-serif";
  ctx.fillStyle = "rgba(255, 255, 255, 0.85)";
  ctx.fillText(String(Math.ceil(player.hp)), x + w + 10, y + 9);

  // Level and experience, right under the health bar
  const full = build.level >= MAX_LEVEL;
  const part = full ? 1 : build.xp / levelCost(build.level);
  paintBar(x, y + 18, w, 4, { hp: part, trail: 0, maxHp: 1 }, "#ffd166");
  ctx.fillStyle = "#ffd166";
  ctx.textAlign = "right";
  ctx.fillText(full ? `Level ${build.level}, full` : `Level ${build.level}`, x - 10, y + 16);
  ctx.textAlign = "start";
  if (build.points > 0) {
    const text = `${build.points} ${build.points === 1 ? "point" : "points"}: press Tab`;
    ctx.fillStyle = `rgba(255, 209, 102, ${(0.8 + 0.2 * Math.sin(time * 4)).toFixed(3)})`;
    ctx.fillText(text, x + w + 10, y + 25);
  }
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
}

function drawPopups() {
  ctx.font = "bold 13px system-ui, sans-serif";
  for (const p of popups) {
    // Right of the block, between the heights of the name and the bar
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
    if (build.points > 0) ctx.fillText(`Back to level ${build.level}. Press Tab to spend ${build.points} ${build.points === 1 ? "point" : "points"} again.`, innerWidth / 2, innerHeight / 2 + 40);
  } else if (time < banner.until) {
    ctx.fillStyle = "rgba(255, 255, 255, 0.85)";
    ctx.font = "14px system-ui, sans-serif";
    ctx.fillText(banner.text, innerWidth / 2, 34);
  }
  ctx.textAlign = "start";
}
