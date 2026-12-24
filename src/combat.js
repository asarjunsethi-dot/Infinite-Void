// Combat: hitboxes, player collision, health, damage, regeneration and respawning.
// Uses player, net, projectiles, time, HALF, Y, ctx, TILT and drawBlock from the other files.

const combat = {
  radius: 20,        // circular hitbox when a class does not say otherwise
  pelletRadius: 5,   // hitbox of a pellet
  maxHp: 100,
  damage: 8,         // per pellet with no upgrades: 13 hits to knock someone out
  low: 0.35,         // below this part of full health your bar and the screen edges turn red
  regenDelay: 3,     // seconds without shooting or being hit before health regenerates
  respawn: 3,        // seconds before you may come back
  shield: 1.5,       // seconds of protection after respawning, ends early if you shoot
  rookie: 300,       // seconds of protection from other players for someone who starts at level 1. It works both
                     // ways: under it you cannot hurt players either. Shapes and bots are not held back
};

Object.assign(player, { hp: combat.maxHp, respawnAt: 0, shieldUntil: 0, lastHurt: -10, lastShot: -10, flash: 0 });

// Most things have 100 health; upgraded players and shapes carry their own maximum
const maxOf = (e) => e.maxHp || combat.maxHp;

const popups = [];                      // floating damage numbers
const HEAL = "#7fe0b5";                 // the color of a number that was gained
// Solid bodies the local player can bump into
function solidBodies() {
  const list = [];
  for (const r of foes()) if (!r.dead && !aloft(r)) list.push(r);
  for (const s of shapes) if (standing(s) && Math.abs(s.x - player.x) < 110 && Math.abs(s.y - player.y) < 110) list.push(s);
  return list;
}

const touching = new Set(); // what you are pressed against this frame

// Push the local player out of anyone they overlap, and stop their motion into them
function resolveCollisions() {
  touching.clear();
  if (player.dead || aloft(player)) return; // flying over everybody
  for (const b of solidBodies()) {
    let min = player.radius + (b.radius || combat.radius);
    let dx = player.x - b.x, dy = player.y - b.y;
    let d = Math.hypot(dx, dy);
    if (d < min + 3) touching.add(b);
    if (d >= min) continue;
    if (d < 0.001) { dx = net.id < b.id ? -1 : 1; dy = 0; d = 1; min += 1; } // exactly on top of each other: each of two players takes another side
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
  const recent = popups.find((p) => p.target === target && !p.text && p.color === color && p.age < 0.35);
  if (recent) { recent.amount += amount; recent.age = 0; return; }
  popups.push({ target, amount, color, age: 0 });
}

// One of your pellets landed: tick marks at the cursor and a number, or "Blocked" on a shield
function confirmHit(target, blocked, amount) {
  blocked ||= player.rookie && !target.npc;
  if (blocked) {
    const recent = popups.find((p) => p.target === target && p.text);
    if (recent) recent.age = 0;
    else popups.push({ target, text: "Blocked", color: "#8fd3ff", age: 0 });
    return;
  }
  target.struckAt = time; // a knock out only pays for someone you hurt (net.js)
  effects.hitMarker = 1;
  playSound("hit");
  popup(target, Math.round(amount * stoneLeaves(target)), "#ffffff");
}

// Recoil: push a block's drawn position a few pixels along (dx, dy); it springs back on its own
function kick(ent, dx, dy, amount) {
  ent.kx = (ent.kx || 0) + dx * amount;
  ent.ky = (ent.ky || 0) + dy * amount;
}

// A gun has fired: its barrels run back fast and return at the pace of the gun (class `settle`, per second). The movement
// belongs to the turret and not to the floor, so it looks the same on a tank that stands and on one that drives.
// gun: a tank, a bot, or one auto turret of a tank
const BACK_TIME = 0.035; // seconds for the way back
function recoil(gun) { gun.recoiling = true; }
function updateRecoil(gun, settle, dt) {
  gun.slide ||= 0;
  if (gun.recoiling) {
    gun.slide = Math.min(1, gun.slide + dt / BACK_TIME);
    if (gun.slide === 1) gun.recoiling = false;
  } else if (gun.slide) gun.slide = gun.slide < 0.01 ? 0 : gun.slide * Math.exp(-settle * dt);
}

// The real part of recoil: a shove of so many units against the aim, spent within a quarter of a second
const SHOVE = 12;
function pushBack(units) {
  if (heldNow(player)) return;
  player.pushX = (player.pushX || 0) - Math.cos(player.angle) * units * SHOVE;
  player.pushY = (player.pushY || 0) - Math.sin(player.angle) * units * SHOVE;
}
// Before walls and collisions, called by updatePlayer
function moveWithRecoil(dt) {
  if (!player.pushX && !player.pushY) return;
  const left = player.dead ? 0 : Math.exp(-SHOVE * dt);
  // The exact way for this frame, so the shove is as long at 30 as at 240 frames per second
  player.x += player.pushX * (1 - left) / SHOVE * (player.dead ? 0 : 1);
  player.y += player.pushY * (1 - left) / SHOVE * (player.dead ? 0 : 1);
  player.pushX *= left;
  player.pushY *= left;
  if (Math.hypot(player.pushX, player.pushY) < 1) player.pushX = player.pushY = 0;
}

// True when nothing this player or bot does can reach you
const safeFrom = (id) => time < player.shieldUntil || casedNow(player) || aloft(player) || (net.remotes.has(id) && (player.rookie || net.remotes.get(id).rookie));
// quiet: a small tick of fire or venom, without the jolt. through: ignores the bubble shield. graze: only touched the
// wide dome, so the tank itself takes nothing
function hurtLocal(byId, dx, dy, amount, { quiet = false, through: ignore = false, graze = false } = {}) {
  if (player.dead || safeFrom(byId)) return;
  amount *= stoneLeaves(player);
  const left = ignore ? amount : platesTake(glassTakes(absorb(amount), byId), dx, dy), through = graze ? 0 : iceCatches(stopOnIce(left));
  player.hp = Math.max(0, player.hp - through);
  player.lastHurt = time;
  player.lastActive = time; // getting hit reveals you
  player.flash = quiet ? 0.4 : 1;
  effects.hurt = quiet ? 0.5 : 1;
  if (!quiet) {
    effects.shake = 3;
    effects.from = Math.atan2(-dy, -dx);
    effects.fromAge = 0;
    playSound("hurt");
    buzz(18);
    kick(player, dx, dy, 3);
  }
  if (left < amount) popup(player, Math.round(amount - left), "#8fd3ff");
  if (!graze && left - through >= 0.5) popup(player, Math.round(left - through), ICE);
  if (through >= 0.5) popup(player, Math.round(through), "#ff8a7a");
  if (player.hp <= 0) knockOut(byId);
  sendStateNow();
}

function knockOut(byId) {
  player.dead = true;
  player.vx = player.vy = 0;
  effects.shake = 9;
  effects.fromAge = 9;
  playSound("down");
  buzz([60, 40, 90]);
  input.auto = false;
  wreck(player, paintOf(net));
  player.respawnAt = time + combat.respawn;
  const killer = net.remotes.get(byId);
  net.send("down", { id: net.id, by: byId, lv: build.level });
  if (killer) marks.add(byId); // yours to hunt down
  loseProgress();
  showKnockOut(killer, !byId, String(byId).startsWith("b") && foeById(byId));
}

// A random clear spot anywhere in the arena. Grass, shapes and other tanks are never underneath, and
// the first spot out of sight of everyone is taken. If a full arena has none, the furthest one is.
const SPAWN_FAR = 800;
function clearSpot() {
  const edge = HALF - 100, gap = player.radius + 20;
  let best = null;
  for (let i = 0; i < 400 || (!best && i < 5000); i++) {
    const x = (Math.random() * 2 - 1) * edge, y = (Math.random() * 2 - 1) * edge;
    // Grass is tall, so it also covers a tank that stands just behind it (further up the screen)
    if (inLake(x, y, 160) || grassWithin(x - gap, y - gap, x + gap, y + gap + 40)) continue;
    // Broken shapes count too: they come back in a known place
    if (shapes.some((s) => Math.hypot(s.x - x, s.y - y) < s.radius + gap)) continue;
    if (stones.some((f) => Math.hypot(f.tx - x, f.ty - y) < 80)) continue;
    let near = Infinity;
    for (const r of net.remotes.values()) if (!r.dead) near = Math.min(near, Math.hypot((r.tx ?? r.x) - x, (r.ty ?? r.y) - y));
    for (const b of bots.list) near = Math.min(near, Math.hypot(b.x - x, b.y - y) + 250); // out of their sight is enough
    if (near < gap * 2 + 250) continue;
    if (near > SPAWN_FAR) return { x, y };
    if (!best || near > best.near) best = { x, y, near };
  }
  return best || { x: HALF * 0.8, y: HALF * 0.8 };
}

// Enter the arena, for the first time or again
function respawn(fresh) {
  const spot = clearSpot();
  player.vx = player.vy = 0;
  player.x = spot.x;
  player.y = spot.y;
  player.hp = tune.health;
  player.dead = false;
  if (fresh) player.rookieUntil = time + combat.rookie;
  player.rookie = time < player.rookieUntil;
  player.shieldUntil = time + combat.shield;
  player.lastHurt = -10;
  player.frost = player.heldUntil = player.thawUntil = player.aflameUntil = player.chillUntil = player.stunUntil = player.lockedUntil = player.dampUntil = player.stunSafe = player.deepUntil = player.dragUntil = 0;
  player.pushX = player.pushY = player.thrown = player.soak = 0;
  freshShip(player);
  releaseInput(); // a button still held must not break the new shield
  camera.x = player.x;
  camera.y = player.y;
  arrive(player, playerColors[net.color]);
  sendStateNow();
}

// Move a pellet that hit back to the surface it struck, so the impact shows in the right place
function touch(p, target) {
  const r = bubbleUp(target) ? domeSize(target) : target.radius || combat.radius;
  p.x = target.x - p.dx * r;
  p.y = target.y - p.dy * r;
}

// Called for every pellet each frame with its previous position. Returns true when the pellet is used up.
function pelletHit(p, x0, y0) {
  const x = p.x, y = p.y;
  for (let hit; (hit = firstHit(p, x0, y0)); ) {
    impacts.push({ x: p.x, y: p.y, age: 0, color: p.element && elementLook[p.element].streak });
    if (!p.element || p.piece) sparks(p.x, p.y, p.dx, p.dy, p.shard ? p.shard.color || "#d5efff" : p.piece ? "#c79a66" : "#ffe4a8", p.piece ? 2 : 4);
    else if (p.element === "earth") splitRock(p, hit);
    else burstBits(p.element, p.x, p.y, p.dx, p.dy, 5);
    p.last = hit;
    if (!p.parts?.includes("pierce") && !p.returning) return true;
    // Piercing shots, and blades on their way home, fly on and hit each thing once
    (p.done ||= new Set()).add(hit);
    surge(p);
    p.x = x;
    p.y = y;
  }
  return false;
}

// The great bubble stops every shot that comes in from outside, also those that would have missed the tank.
// Any other tank is only as large as itself, a plain bubble included
function coverOf(e, p, x0, y0) {
  const r = e.radius || combat.radius;
  if (!hasPart(e, "bigdome") || !bubbleUp(e) || p.parts?.includes("pierce")) return r;
  return Math.hypot(x0 - e.x, y0 - e.y) > domeSize(e) ? domeSize(e) : r;
}
// True when a pellet stopped by the dome was not on its way to the tank inside
function grazes(p, e) {
  if (!hasPart(e, "bigdome")) return false;
  return Math.abs((e.x - p.x) * p.dy - (e.y - p.y) * p.dx) > (e.radius || combat.radius) + combat.pelletRadius;
}

// Deals with one thing the pellet touched on this step, and returns it
function firstHit(p, x0, y0) {
  const reach = (e) => coverOf(e, p, x0, y0) + (p.wide || combat.pelletRadius);
  const meets = (e) => !p.done?.has(e) && !aloft(e) && segmentHits(x0, y0, p.x, p.y, e.x, e.y, reach(e));
  if (p.owner !== net.id && !player.dead && meets(player)) {
    const safe = safeFrom(p.owner), amount = hitDamage(p, player), graze = grazes(p, player);
    touch(p, player);
    if (!safe && !graze && !p.back && catchAttack(p.owner, amount, p.x, p.y)) return player; // True mirror
    if (!safe) throwBack(p, player);
    hurtLocal(p.owner, p.dx, p.dy, amount, { through: p.parts?.includes("pierce"), graze });
    if (!safe && !graze) landed(p, player, amount);
    return player;
  }
  for (const r of foes()) {
    if (r.dead || r.id === p.owner || (p.npc && r.npc) || !meets(r)) continue;
    // The other player's own game applies the damage; show the hit here right away
    const amount = hitDamage(p, r), graze = grazes(p, r);
    touch(p, r);
    if (!r.shield) { r.flash = 1; kick(r, p.dx, p.dy, 3); throwBack(p, r); }
    if (p.owner === net.id) confirmHit(r, r.shield, amount);
    if (!graze && !r.shield && !(p.owner === net.id && player.rookie && !r.npc)) landed(p, r, amount);
    if (p.owner === net.id && r.npc) hurtBot(r, amount);
    return r;
  }
  const s = shapes.find((s) => standing(s) && Math.abs(s.x - p.x) < 120 && Math.abs(s.y - p.y) < 120 && meets(s));
  if (s) {
    const amount = hitDamage(p, s);
    touch(p, s);
    // Each player only counts their own pellets and tells the others, so no hit is counted twice
    if (p.owner === net.id) { effects.hitMarker = 1; playSound("hit"); hurtShape(s, amount, true); }
    else s.flash = 1;
    landed(p, s, amount);
  }
  return s;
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
    const soft = hasPart(player, "spikes") ? partList.spikes.crash : 1; // spikes take less in return
    if (b.kind) {
      const back = shapeKinds[b.kind].bump;
      hurtShape(b, tune.body, true);
      hurtLocal(null, -nx, -ny, back * soft);
    } else if (!ramCrash(b)) { // the bow of an Ice Ram takes the crash itself
      if (!b.shield) { b.flash = 1; kick(b, nx, ny, 3); }
      confirmHit(b, b.shield, tune.body);
      if (b.npc) hurtBot(b, tune.body);
      hurtLocal(b.id, -nx, -ny, (b.body ?? 4) * soft);
      if (b.npc && b.mood === 2 && botKinds[b.k].crash) { player.pushX -= nx * 55 * SHOVE; player.pushY -= ny * 55 * SHOVE; } // thrown aside by a ram
    }
  }
}

// The body lines up with the way it moves. It is square, so it never turns more than 45 degrees.
function turnBody(e, dt) {
  e.bodyAngle ??= 0;
  if (Math.hypot(e.vx || 0, e.vy || 0) < 40) return;
  const quarter = hasPart(e, "boost") ? Math.PI * 2 : Math.PI / 2; // thrusters must point backward
  let d = Math.atan2(e.vy, e.vx) - e.bodyAngle;
  d -= Math.round(d / quarter) * quarter;
  e.bodyAngle += d * (1 - Math.exp(-12 * dt));
}

function updateCombat(dt) {
  if (player.rookie && time >= player.rookieUntil) {
    player.rookie = false;
    if (!player.dead) { showBanner("Shield gone"); ring(player.x, player.y, "#8fd3ff", 90, 0.6); }
  }
  updateCrashes();
  // Regeneration after a quiet spell, like Brawl Stars
  const quiet = Math.min(time - player.lastHurt, time - player.lastShot);
  if (!player.dead && quiet > combat.regenDelay + mendWait(player) && player.hp < tune.health) {
    player.hp = Math.min(tune.health, player.hp + tune.regen * mendOf(player) * dt);
  }

  const fade = Math.exp(-8 * dt);
  const settle = Math.exp(-13 * dt);
  const spent = Math.exp(-30 * dt);
  for (const e of everyone()) {
    e.flash = (e.flash || 0) * fade;
    e.muzzle = (e.muzzle || 0) * spent;
    updateRecoil(e, classOf(e).settle, dt);
    for (const house of e.guns || []) updateRecoil(house, 14, dt);
    e.kx = (e.kx || 0) * settle;
    e.ky = (e.ky || 0) * settle;
    turnBody(e, dt);
    updateBar(e, dt);
  }
  for (let i = popups.length - 1; i >= 0; i--) {
    popups[i].age += dt;
    if (popups[i].age > 0.8) popups.splice(i, 1);
  }
}

// ---------- Drawing ----------
// Three separate places, so nothing piles up: names above a block, health below it, damage numbers
// to its right. Your own health is not on the block at all: it is in the dock (hud.js).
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
  paintBar(e.x - 20, Y(e.y + drop), 40, textSize(4, 3), e, "#ff6b6b");
  ctx.globalAlpha = 1;
}

// Text in the arena shrinks with it, but never below what can be read on a phone. In world units
const textSize = (normal, least) => Math.max(normal, least / view.scale);
const textWidths = new Map(); // at 100 pixels, because measuring is slow
function widthOf(text, size, weight = "") {
  const key = weight + text;
  if (!textWidths.has(key)) {
    if (textWidths.size > 400) textWidths.clear();
    ctx.font = `${weight} 100px system-ui, sans-serif`;
    textWidths.set(key, ctx.measureText(text).width);
  }
  return textWidths.get(key) * size / 100;
}
const overlaps = (a, b) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;

// Names of tanks that stand together are stacked: the one in front keeps its place and those behind move up, eased so
// that they never jump. A thin line then leads down to the tank. Returns the boxes, so numbers can stay clear of them
let nameBoxes = [];
function drawNames(list) {
  const size = textSize(11, 10.5), edge = view.w / 2 - 6;
  nameBoxes = [];
  for (const e of [...list].sort((p, q) => q.y - p.y || (p.id < q.id ? -1 : 1))) {
    const text = (e.name || "Player") + (e.level ? ` · ${levelShown(e.level, e.ship)}` : ""), half = widthOf(text, size) / 2;
    const x = Math.max(camera.x - edge + half, Math.min(camera.x + edge - half, e.x)), y = Y(e.y, player.height + NAME_LIFT + (e.ship == null ? 0 : 20 + giftLift(e) + ({ orb: 38, rollers: 50 }[giftOf(e)] || 0))); // Ascendants float, some have towers, a ball of water or boulders above them
    const signs = marks.has(e.id) || icedNow(e) || casedNow(e) || frostOf(e) > 0.03 ? 24 : 0; // room for what stands above a name
    const box = { x0: x - half - 3, x1: x + half + 3, y0: y - size - signs, y1: y + size * 0.25 };
    for (let i = 0, other; i < 12 && (other = nameBoxes.find((b) => overlaps(box, b))); i++) {
      const up = box.y1 - other.y0 + 0.5;
      box.y0 -= up; box.y1 -= up;
    }
    nameBoxes.push(box);
    const lift = y + size * 0.25 - box.y1;
    e.nameLift = e.nameLift === undefined ? lift : e.nameLift + (lift - e.nameLift) * 0.35;
    if (Math.abs(lift - e.nameLift) < 0.3) e.nameLift = lift;
    e.nameY = y - e.nameLift;
    if (e.nameLift > size) {
      ctx.strokeStyle = "rgba(255, 255, 255, 0.22)";
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(e.x, e.nameY + size * 0.35); ctx.lineTo(e.x, y); ctx.stroke();
    }
    const p = namePicture(text, size, half);
    ctx.drawImage(p, x - half - 2, e.nameY - size * 1.2, half * 2 + 4, size * 1.6);
  }
}

// Text is slow to draw, so a name is written once and copied
const namePictures = new Map();
function namePicture(text, size, half) {
  const res = Math.ceil(sharpFor() * 4) / 4, tall = Math.round(size), key = `${text}/${tall}/${res}`;
  let p = namePictures.get(key);
  if (p) return p;
  if (namePictures.size > 80) namePictures.clear();
  p = document.createElement("canvas");
  p.width = Math.ceil((half * 2 + 4) * res);
  p.height = Math.ceil(size * 1.6 * res);
  const g = p.getContext("2d");
  g.scale(p.width / (half * 2 + 4), p.height / (size * 1.6));
  g.font = `${size}px system-ui, sans-serif`;
  g.fillStyle = "rgba(0, 0, 0, 0.55)"; // readable over grass and pale shapes too
  g.fillText(text, 2.8, size * 1.2 + 0.8);
  g.fillStyle = "rgba(255, 255, 255, 0.8)";
  g.fillText(text, 2, size * 1.2);
  namePictures.set(key, p);
  return p;
}

// How close someone is to freezing: a ring above the name that fills with every icicle, empties again when no
// more arrive (frostOf), and runs down while they are frozen
function drawFrostSign(e, y) {
  const held = icedNow(e) || casedNow(e), part = casedNow(e) ? (e.casedUntil - time) / skillList.cryo.ice.hold : held ? Math.min(1, (e.heldUntil - time) / partList.water.freeze.hold) : frostOf(e);
  if (part < 0.03) return;
  drawSign(e.x, y, part, held ? "#ffffff" : "#6fc3ff");
}
// A ring that fills: 0 to 1
function drawSign(x, y, part, color) {
  const r = 7;
  ctx.globalAlpha = Math.min(1, part * 6);
  ctx.beginPath();
  ctx.arc(x, y, r + 2.5, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(12, 13, 16, 0.75)";
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x, y, r - 1, -Math.PI / 2, (part * 2 - 0.5) * Math.PI);
  ctx.lineCap = "butt";
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = color;
  ctx.stroke();
  ctx.globalAlpha = 1;
}

// Names and bars are drawn after the grass and blocks, so they are never cut in half
function drawLabels() {
  const list = [...net.remotes.values()].filter((r) => !r.dead && canSee(r) && nearCamera(r.x, r.y, 80));
  drawNames(list);
  if (!player.dead) drawHeatSign(player, player.x, Y(player.y, player.height + 48)); // your own, above the chimneys
  for (const e of list) {
    drawHealthBar(e, BAR_DROP - combat.radius + (e.radius || combat.radius));
    drawFrostSign(e, e.nameY - 22);
    drawHeatSign(e, e.x + (frostOf(e) > 0.03 || icedNow(e) ? 22 : 0), e.nameY - 22);
    if (marks.has(e.id)) drawMarkSign(e);
  }
  for (const b of bots.list) if (nearCamera(b.x, b.y, 80)) {
    drawHealthBar(b, BAR_DROP - combat.radius + b.radius);
    drawFrostSign(b, Y(b.y, player.height + NAME_LIFT));
  }
  for (const s of shapes) if (standing(s) && nearCamera(s.x, s.y, 60)) drawHealthBar(s, s.radius + 14);
}

function drawShield(e) {
  // The short one flickers. The long one of a new player is calm, because it stays
  const a = e.rookie ? 0.45 : 0.35 + 0.25 * Math.sin(time * 18);
  ctx.strokeStyle = `rgba(143, 211, 255, ${a.toFixed(3)})`;
  ctx.fillStyle = "rgba(143, 211, 255, 0.1)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  const r = (e.radius || combat.radius) + 9;
  ctx.ellipse(e.x, Y(e.y), r, r * TILT, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}

function drawPopups() {
  const lingering = [FLAME, VENOM, BURN, ICE, BLOOD]; // below the numbers of direct hits, so neither covers the other
  if (!prefs.numbers) return;
  const size = textSize(13, 12), boxes = [];
  for (const p of popups) {
    // Right of the block, between the heights of the name and the bar
    const gained = p.color === HEAL; // on the left, so it never covers what was lost
    const text = p.text || (gained ? "+" : "-") + Math.round(p.amount), wide = widthOf(text, size, "bold");
    const x = p.target.x + (gained ? -16 - wide : 30), y = Y(p.target.y, (lingering.includes(p.color) ? -26 : 4) + p.age * 30);
    // Each number takes the nearest free line, keeps it while it stays free, and glides to another when a tank moves in
    const boxAt = (line) => ({ x0: x - 1, x1: x + wide + 2, y0: y - line * size - size * 0.8, y1: y - line * size + size * 0.15 });
    const free = (line) => { const at = boxAt(line); return !boxes.some((b) => overlaps(at, b)) && !nameBoxes.some((b) => overlaps(at, b)); };
    if (p.line === undefined || !free(p.line)) p.line = [0, -1, 1, -2, 2, -3, 3, -4, 4, 5].sort((a, b) => Math.abs(a - (p.line || 0)) - Math.abs(b - (p.line || 0))).find(free) ?? 0;
    p.up = p.up === undefined ? p.line : p.up + (p.line - p.up) * 0.35;
    boxes.push(boxAt(p.line));
    ctx.font = `bold ${size}px system-ui, sans-serif`;
    ctx.globalAlpha = 1 - (p.age / 0.8) ** 2;
    ctx.fillStyle = "rgba(0, 0, 0, 0.6)";
    ctx.fillText(text, x + 1, y - p.up * size + 1);
    ctx.fillStyle = p.color;
    ctx.fillText(text, x, y - p.up * size);
  }
  ctx.globalAlpha = 1;
}
