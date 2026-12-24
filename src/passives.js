// Passive skills of the Ascendants: what the parts of level 15 do in a fight. The skills and their numbers are in skillList
// (ships.js), how they look on the tank in hulls (ships.js).
//   ashen (Ashen Recovery)  the beam leaves a fire on whoever it hits; when that goes out, its ash brings back beam and health
//   kiln (Furnace)          every hit heats the tank, heat makes the beam stronger, and at full heat it burns its owner
//   cryo (Cryostasis)       a hit that would leave little health puts the tank in ice, which breaks and throws everyone near away
//   lock (Thermal Lock)     the pump chills, and whoever it hits heals slower and later
//
// Fires are followed by every game for every player, so the ash is seen by all without a message. Only your own game gives you
// something back. Heat is worked out by its owner and told to the others (`ht` in the state), and so is
// the time left in the ice (`ci`). Whoever is near when the ice breaks is thrown by their own game. A lock is worked out by every game.

const ashes = []; // { e, x, y, at, seed }: ash on its way from a burnt out enemy to e
const ASH_TIME = 0.5;
const kilnGain = (e) => (hasSkill(e, "kiln") ? 1 + skillList.kiln.heat.gain * (e.kiln || 0) : 1);

// The beam of e did `amount` to t (updateStream in ascend.js)
function beamLanded(e, t, amount) {
  if (hasSkill(e, "ashen") && canReach(e, t)) {
    const { part, time: seconds } = skillList.ashen.burn;
    t.aflameUntil = Math.max(t.aflameUntil || 0, time + seconds);
    poison(t, e.id || net.id, amount * part, FLAME, seconds);
    if (!t.kind) (e.fires ||= new Map()).set(t, time + seconds); // shapes burn too, but give nothing back
  }
  if (e === player && hasSkill(e, "kiln")) heatUp();
  if (hasSkill(e, "lock") && !t.kind && canReach(e, t)) {
    const { chill: cold, hold } = skillList.lock.bind;
    t.dampUntil = time + cold;
    t.lockedUntil = time + hold;
  }
}
// Every way to get health back goes through these two
const lockedNow = (e) => time < e.lockedUntil;
const mendOf = (e) => (lockedNow(e) ? skillList.lock.bind.mend : 1);
const mendWait = (e) => (lockedNow(e) ? skillList.lock.bind.later : 0);

// ---------- Cryostasis ----------
const casedNow = (e) => time < e.casedUntil;
const cryoFull = (e) => (e.casedAt === undefined ? 1 : Math.max(0, Math.min(1, (time - e.casedAt - skillList.cryo.ice.hold) / skillList.cryo.ice.cool)));
// How much of a hit gets through to you (hurtLocal in combat.js). The one that crosses the line is caught too: it leaves 1 health
function iceCatches(amount) {
  const k = skillList.cryo.ice;
  if (!hasSkill(player, "cryo") || cryoFull(player) < 1 || player.hp - amount >= k.below * tune.health) return amount;
  encase(player, k.hold);
  player.lastActive = time;
  player.vx = player.vy = player.pushX = player.pushY = player.gustX = player.gustY = player.frost = player.heldUntil = player.stunUntil = 0;
  return Math.min(amount, player.hp - 1);
}
function encase(e, seconds) {
  e.casedAt = time;
  e.casedUntil = time + seconds;
  e.cased = true;
  playSound("freeze", ...(e === player ? [] : [e.x, e.y]));
  burstBits("water", e.x, e.y, 0, 0, 14);
}
function breakIce(e) {
  const k = skillList.cryo.ice;
  playSound("shards", ...(e === player ? [] : [e.x, e.y]));
  for (let i = 0; i < 26; i++) {
    const a = i / 26 * Math.PI * 2 + spread(0.1), v = 260 + Math.random() * 160;
    addParticle({ x: e.x + Math.cos(a) * 26, y: e.y + Math.sin(a) * 26, z: 6 + Math.random() * 28, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: 40 + Math.random() * 90, color: ["#ffffff", "#bfe6ff", "#6fb9ee"][i % 3], size: 5 + Math.random() * 5, life: 0.4 + Math.random() * 0.25, gravity: 380 });
  }
  for (const t of nearFoes(e, k.reach)) {
    const x = t.x - e.x, y = t.y - e.y, d = Math.hypot(x, y) || 1;
    if (t.kind || !canReach(e, t)) continue;
    t.dampUntil = time + k.chill;
    throwAway({ e }, t, x / d, y / d, k.push);
  }
}
function receiveIce(r, d) {
  const k = skillList.cryo.ice, left = hasSkill(r, "cryo") ? within(d.ci, 0, k.hold) : 0;
  if (!left) { if (casedNow(r)) r.casedUntil = time; return; }
  if (r.cased) r.casedUntil = Math.min(r.casedAt + k.hold + 0.5, time + left);
  else if (r.casedAt === undefined || time - r.casedAt > k.cool) encase(r, left); // not more often than it can be
}
function heatUp() {
  const k = skillList.kiln.heat;
  player.kiln = Math.min(1, (player.kiln || 0) + JET_BEAT / k.fill);
  player.kilnAt = time;
  if (player.kiln < 1) return;
  // Too hot. It hurts, but never knocks you out
  player.kiln = 0;
  const lost = Math.min(k.burst, player.hp - 1);
  player.hp -= lost;
  player.lastHurt = time;
  effects.hurt = 0.5;
  effects.shake = 3;
  if (lost >= 0.5) popup(player, Math.round(lost), "#ff8a7a");
  ventHeat(player);
  sendStateNow();
}
function ventHeat(e) {
  e.flash = 1;
  playSound("ignite", ...(e === player ? [] : [e.x, e.y]));
  for (let i = 0; i < 16; i++) addParticle({ x: e.x + spread(16), y: e.y + spread(16), z: 26, vx: spread(130), vy: spread(130), vz: 90 + Math.random() * 130, color: i % 3 ? "#ff8a3a" : "#ffe2a0", size: 5, life: 0.5 + Math.random() * 0.4, gravity: 160 });
}
function receiveHeat(r, d) {
  const heat = hasSkill(r, "kiln") ? within(d.ht, 0, 1) : 0;
  if ((r.kiln || 0) > 0.85 && heat < 0.2 && time - (r.kilnAt ?? -9) < 0.6 && !r.hidden) ventHeat(r); // a drop from the top at once
  if (heat > 0.85) r.kilnAt = time;
  r.kiln = heat;
}

function updatePassives(dt) {
  const k = skillList.kiln.heat;
  if (!hasSkill(player, "kiln") || player.dead) player.kiln = 0;
  else if (player.kiln && time - player.kilnAt > k.keep) player.kiln = Math.max(0, player.kiln - dt / k.cool);
  for (const e of everyone()) {
    if (e.dead) { e.cased = false; e.casedAt = undefined; e.casedUntil = e.lockedUntil = 0; }
    if (e.cased && !casedNow(e)) { e.cased = false; breakIce(e); if (e === player) sendStateNow(); }
    if (!e.fires?.size) continue;
    if (e.dead || !hasSkill(e, "ashen")) { e.fires.clear(); continue; }
    for (const [t, until] of e.fires) if (t.dead || time >= until) {
      e.fires.delete(t);
      if (e === player || !e.hidden) ashes.push({ e, x: t.x, y: t.y, at: time, seed: Math.random() * 99 });
    }
  }
  while (ashes.length && time - ashes[0].at >= ASH_TIME) {
    const { e } = ashes.shift(), { fuel, health } = skillList.ashen.back;
    e.ashAt = time;
    if (e !== player || player.dead || !hasSkill(player, "ashen")) continue;
    player.fuel = Math.min(1, player.fuel + fuel);
    player.spent = false; // an empty beam may start again at once
    player.hp = Math.min(tune.health, player.hp + health * mendOf(player));
    playSound("shards");
  }
}

// Flakes of ash and embers that rise from where the fire went out and run into the tank
function drawAshes() {
  for (const { e, x, y, at, seed } of ashes) if (nearCamera(x, y, 400)) strikeArt.ash(e, x, y, (time - at) / ASH_TIME, seed);
}
// The ring above a tank that is hot, like the one of frost. It blinks white shortly before it is too hot
function drawHeatSign(e, x, y) {
  const heat = hasSkill(e, "kiln") ? e.kiln || 0 : 0;
  if (heat > 0.03) drawSign(x, y, heat, heat > 0.8 && Math.sin(time * 22) > 0 ? "#ffffff" : heat > 0.55 ? "#ff6a2a" : "#ffb04a");
}
