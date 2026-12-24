// Passive skills of the Ascendants: what the parts of level 15 do in a fight. The skills and their numbers are in skillList
// (ships.js), how they look on the tank in hulls (ships.js).
//   ashen (Ashen Recovery)  the beam leaves a fire on whoever it hits; when that goes out, its ash brings back beam and health
//   kiln (Furnace)          every hit heats the tank, heat makes the beam stronger, and at full heat it burns its owner
//   cryo (Cryostasis)       a hit that would leave little health puts the tank in ice, which breaks and throws everyone near away
//   lock (Thermal Lock)     the pump chills, and whoever it hits heals slower and later
//   bedrock (Bedrock)       whoever does not drive is closed in by stone, which takes a part of all damage
//   aftershock (Aftershock) Rift strikes a second time (openRift in ascend.js)
//   slip (Slipstream)       Thunder gathers faster, the faster the tank flies
//   coil (Storm coil)       three hits on enemies fill three rings, and the next hit is stronger
//   magma (Magma Glass)     a dome of glass takes all damage until it is used up, then it bursts and burns whoever is close
//   forge (Forge Glass)     a dome takes a part of every hit; used up, it makes the next Furnace stronger
//   iceglass (Ice Glass)    a dome takes all damage, and is whole again after a few quiet seconds
//   tidal (Tidal Glass)     water in a dome takes a part of every hit, and everyone struck by the wave refills it
//   obsidian (Obsidian)     a dome takes what a heavy hit does beyond a limit
//   jade (Jade Glass)       a dome takes a part of every hit and always grows back
//   stormglass (Storm)      a dome takes all damage, and lightning strikes whoever breaks it
//   windglass (Wind)        a dome takes all damage, then throws everyone near away and makes its owner faster
//   longburn, backblast, arbalest, rack, triple, standing, afterglow, jump: the Snipers, at the end of this file
//
// Fires are followed by every game for every player, so the ash is seen by all without a message. Only your own game gives you
// something back. Heat is worked out by its owner and told to the others (`ht` in the state), and so is
// the time left in the ice (`ci`). Whoever is near when the ice breaks is thrown by their own game. A lock is worked out by every game.
// Stone (`bk`) and rings (`ri`) are told by their owner too. The stronger strike of the coil is marked in its message (`c`) and believed only after enough others.
// Glass (`gl`) is told by its owner: 0 to 1 how much of it is used up, 2 while it is broken. When Magma Glass bursts, everyone near is hurt by their own game,
// and Wind Glass throws them the same way. Storm Glass names who broke it (`gw`), and that one believes it only after having hurt the owner.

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

// ---------- Bedrock and Aftershock ----------
// What is left of a hit. It counts only once the plates are closed
const stoneLeaves = (e) => (e.rock === 1 && hasSkill(e, "bedrock") ? 1 - skillList.bedrock.stone.less : 1);
function updateStone(dt) {
  const k = skillList.bedrock.stone;
  if (!hasSkill(player, "bedrock") || player.dead) { player.rock = 0; player.drivenAt = time; return; }
  if (input.x || input.y) player.drivenAt = time; // being pushed does not open it
  const before = player.rock || 0, closing = time - player.drivenAt > k.after;
  player.rock = closing ? Math.min(1, before + dt / k.close) : Math.max(0, before - dt / 0.15);
  if (player.rock === 1 && before < 1) stoneShuts(player);
  if ((player.rock === 1) !== (before === 1)) sendStateNow();
}
function stoneShuts(e) {
  playSound("plate", ...(e === player ? [] : [e.x, e.y]));
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; addParticle({ x: e.x + Math.cos(a) * 32, y: e.y + Math.sin(a) * 32, z: 3, vx: Math.cos(a) * 60, vy: Math.sin(a) * 60, vz: 60, color: i % 2 ? "#9c8a7c" : "#6e5d52", size: 5, life: 0.4 }); }
}
function receiveStone(r, d) {
  const before = r.rock || 0;
  r.rock = hasSkill(r, "bedrock") && !d.d ? within(d.bk, 0, 1) : 0;
  if (r.rock === 1 && before < 1 && !r.hidden) stoneShuts(r);
  r.rings = hasSkill(r, "coil") && !d.d ? Math.floor(within(d.ri, 0, skillList.coil.rings.full)) : 0;
}
// How far the block of the Aftershock is lifted: up after a Rift, down as it strikes again
function hammerOf(e) {
  const u = time - (e.castAt ?? -9), { wait } = skillList.aftershock.again;
  return e.hammer ?? (u < 0.3 ? u / 0.3 : u < wait - 0.08 ? 1 : Math.max(0, (wait - u) / 0.08));
}

// ---------- Slipstream and Storm coil ----------
const slipGain = (e) => (hasSkill(e, "slip") ? 1 + skillList.slip.wind.gain * (e.gust || 0) : 1);
// How much more often somebody with it can attack at most (receiveCast in ascend.js)
// Spear Rack: at most about every second charge can be a fast one, because the spears need time to come back
function slipPace(r, s) {
  const { load } = s.charge;
  if (hasSkill(r, "slip")) return 1 / (1 - load + load / (1 + skillList.slip.wind.gain));
  return hasSkill(r, "rack") ? 1 / (1 - load * 0.5 * (1 - 1 / skillList.rack.spears.pace)) : 1;
}
const isFoe = (t) => !!t && !t.kind;
const coilStrikes = (e, t) => hasSkill(e, "coil") && (e.rings || 0) >= skillList.coil.rings.full && isFoe(t) && canReach(e, t);
// Your own Thunder struck t. A full coil waits for an enemy, so shapes and misses never waste it
function coilHit(t, strong) {
  if (!hasSkill(player, "coil") || !isFoe(t) || !canReach(player, t)) return;
  player.rings = strong ? 0 : Math.min(skillList.coil.rings.full, (player.rings || 0) + 1);
  player.ringAt = time;
}
// Others: at least three strikes must have come since the last strong one
function coilBelieved(r, d, t) {
  if (!hasSkill(r, "coil")) return false;
  if (d.c === 1 && isFoe(t) && r.casts >= skillList.coil.rings.full) { r.casts = 0; return true; }
  if (isFoe(t)) r.casts = (r.casts || 0) + 1;
  return false;
}

// ---------- Domes of glass ----------
// Of an owner: glass (0 new, 1 used up), glassGone (broken), glassBroke (when), glassId (whose glass that was), glassShown (what is drawn)
function newGlass(e) { e.glass = e.glassShown = 0; e.glassGone = false; e.glassBroke = e.glassId = undefined; }
const glassNews = () => (player.glassGone ? { gl: 2, ...(player.glassBy && time - player.glassBroke < 1 && { gw: player.glassBy }) } : player.glass > 0 ? { gl: +player.glass.toFixed(2) } : {});
// How much of a hit gets past your glass (hurtLocal in combat.js)
function glassTakes(amount, byId) {
  const id = glassOf(player);
  if (!id || player.glassGone || player.glass >= 1) return amount;
  const k = skillList[id].glass, taken = Math.min(Math.max(0, amount - (k.over || 0)) * (k.part ?? 1), k.hold * (1 - player.glass));
  player.glass += taken / k.hold;
  if (player.glass > 0.999) { player.glass = 1; if (id !== "forge") { player.glassBy = id === "stormglass" ? byId : null; breakGlass(player, id, foeById(byId)); } }
  return amount - taken;
}
function breakGlass(e, id, by) {
  e.glass = e.glassShown = 1;
  e.glassGone = true;
  e.glassBroke = time;
  if (e === player || !e.hidden) playSound("shards", ...(e === player ? [] : [e.x, e.y]));
  if (id === "stormglass") return answerStorm(e, by);
  if (id === "windglass") return letGale(e);
  if (id !== "magma") return;
  const k = skillList.magma.burst;
  for (const t of nearFoes(e, k.reach)) {
    if (t.kind || !canReach(e, t)) continue;
    const x = t.x - e.x, y = t.y - e.y, d = Math.hypot(x, y) || 1;
    t.aflameUntil = Math.max(t.aflameUntil || 0, time + k.time);
    shipHit(e, t, k.damage, x / d, y / d);
    poison(t, e.id || net.id, k.burn, FLAME, k.time);
  }
}
// The lightning looks like that of Zephyr, but thinner
function answerStorm(e, t) {
  const k = skillList.stormglass.answer;
  if (!t || t.dead || !canReach(e, t) || Math.hypot(t.x - e.x, t.y - e.y) > k.reach) return;
  const x = t.x - e.x, y = t.y - e.y, d = Math.hypot(x, y) || 1;
  thunders.push({ x: e.x, y: e.y, z: 40, tx: t.x, ty: t.y, at: time, power: 0.7, seed: Math.random() * 7 });
  sparks(t.x, t.y, 0, 0, "#d9c2ff", 8);
  playSound("zap", ...(e === player ? [] : [t.x, t.y]));
  shipHit(e, t, k.damage, x / d, y / d);
}
function letGale(e) {
  const k = skillList.windglass.gale;
  playSound("clap", ...(e === player ? [] : [e.x, e.y]));
  for (const t of nearFoes(e, k.reach)) {
    const x = t.x - e.x, y = t.y - e.y, d = Math.hypot(x, y) || 1;
    if (!t.kind && canReach(e, t)) throwAway({ e }, t, x / d, y / d, k.push);
  }
}
const galeSpeed = (e) => (e.glassGone && time - e.glassBroke < skillList.windglass.gale.time && hasSkill(e, "windglass") ? 1 + skillList.windglass.gale.speed : 1);
function renewGlass() {
  player.glass = 0;
  player.glassGone = false;
  playSound("plate");
  sendStateNow();
}
// Forge Glass: a Furnace that begins with full glass takes its heat along, and new glass closes after it
function openForge() { if (hasSkill(player, "forge") && player.glass === 1 && !player.glassGone) breakGlass(player, "forge"); }
const forgeGain = (e) => (e.glassGone && hasSkill(e, "forge") ? 1 + skillList.forge.glass.gain : 1);
// Your wave struck t
function refillGlass(t) {
  if (t.kind || !hasSkill(player, "tidal") || player.glassGone || !player.glass) return;
  player.glass = Math.max(0, player.glass - skillList.tidal.glass.fill);
  sendStateNow();
}
function updateGlass(dt) {
  const id = player.dead ? null : glassOf(player);
  if (id !== (player.glassId || null)) { newGlass(player); player.glassId = id || undefined; }
  if (id && player.glass > 0) {
    const k = skillList[id].glass, quiet = time - player.lastHurt;
    if (id === "forge" ? player.glassGone && !player.firing
      : player.glassGone && k.wait ? time - player.glassBroke > k.wait
      : k.mend && quiet > k.mend) renewGlass();
    else if (k.grow && !player.glassGone) player.glass = Math.max(0, player.glass - k.grow * dt);
  }
  for (const e of everyone()) if (e.glassGone) e.glassShown = 1; else if (e.glass || e.glassShown) {
    const way = e.glass - e.glassShown;
    e.glassShown += Math.sign(way) * Math.min(Math.abs(way), 2 * dt);
  }
}
function receiveGlass(r, d) {
  const id = glassOf(r), v = id ? within(d.gl, 0, 2) : 0;
  if (r.glassId !== (id || undefined)) { newGlass(r); r.glassId = id || undefined; if (v > 1) r.glassGone = true; } // nothing bursts for whoever comes later
  if (v > 1 && !r.glassGone) {
    // Not more often than its glass comes back
    // Two are saved up, because a knock out brings new glass sooner
    const fair = !["magma", "stormglass", "windglass"].includes(id) || (mayAttack(r) && allowed(r.id, "glass " + id, 1 / (skillList[id].glass.wait * 0.8), 2));
    // Lightning only for you, and only if you hurt them a moment ago. What strikes others is shown the same way
    const by = d.gw === net.id ? (time - (r.struckAt ?? -99) < 5 ? player : null) : typeof d.gw === "string" ? foeById(d.gw) : null;
    breakGlass(r, fair ? id : "", by);
  }
  r.glassGone = v > 1;
  r.glass = Math.min(1, v);
}
// In the skill tree the glass is used up, breaks and comes back again and again
function glassModel() {
  const u = time % 4.6, gone = u > 3.2 && u < 4.2;
  return { glassShown: u > 3.2 ? Math.min(1, (4.6 - u) / 0.4) : Math.min(1, u / 2.6), glassGone: gone, glassBroke: time - (u - 3.2) };
}

function updatePassives(dt) {
  updateStone(dt);
  updateGlass(dt);
  updateSniper();
  updateShotguns(dt);
  if (player.rings && (player.dead || time - player.ringAt > skillList.coil.rings.keep)) player.rings = 0;
  const k = skillList.kiln.heat;
  if (!hasSkill(player, "kiln") || player.dead) player.kiln = 0;
  else if (player.kiln && time - player.kilnAt > k.keep) player.kiln = Math.max(0, player.kiln - dt / k.cool);
  for (const e of everyone()) {
    if (hasSkill(e, "slip")) e.gust = (e.gust || 0) + ((e.dead ? 0 : Math.min(1, Math.hypot(e.vx || 0, e.vy || 0) / classOf(e).speed)) - (e.gust || 0)) * (1 - Math.exp(-8 * dt));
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

// ---------- The Snipers ----------
//   longburn (Long Burn)       the Comet does more, the further it has flown
//   backblast (Backblast)      a full Comet is also fired backwards (its own kind in strikes.js)
//   arbalest (Arbalest)        a full lance can be drawn further, told in the state and in the cast (`w`)
//   rack (Spear Rack)          a lance that hits makes the next charge faster; which spears are gone is in the state (`sp`)
//   triple (Triple Needle)     two small needles beside the great one
//   standing (Standing Stone)  a full Obelisk stays as solid rock. Its owner says so in the cast (`s`), so that it stands in every game or in none
//   afterglow (Afterglow)      the line stays (kind line in strikes.js)
//   jump (Jump Jets)           a full Skylance makes its owner leap; its direction is in the cast (`j`), only to be seen
// Of a tank: draw (0 to 1), quick (the next charge is fast), rack (when each spear is back), stoneAt (when its last stone was called), leapAt, leapWay
function freshSniper(e) { e.draw = 0; e.quick = false; e.rack = [0, 0]; e.stoneAt = e.leapAt = -99; e.leapWay = 0; e.castFull = false; e.castAt = -9; }
freshSniper(player);
const burnGrown = (f, along) => { const { near, far } = skillList.longburn.grow; return f.skill === "longburn" ? near + (far - near) * within(along / f.range, 0, 1) : 1; };

// How much faster the charge after a hit is, and how much slower you drive while you draw
const rackGain = (e) => (e.quick ? skillList.rack.spears.pace : 1);
const drawSpeed = (e) => (e.draw > 0 ? 1 - skillList.arbalest.draw.slow : 1);
function spearHit(t) {
  if (!hasSkill(player, "rack") || !isFoe(t) || !canReach(player, t) || player.quick) return;
  const i = player.rack.findIndex((at) => time >= at);
  if (i < 0) return;
  player.rack[i] = time + skillList.rack.spears.back;
  player.quick = true;
  playSound("plate");
  sendStateNow();
}

// What your cast carries besides its place and direction
function addSniper(d, q) {
  player.quick = false;
  if (player.draw > 0) d.w = +player.draw.toFixed(2);
  player.draw = 0;
  if (q < 0.99) return;
  if (hasSkill(player, "standing") && stoneReady(player)) { d.s = 1; player.stoneAt = time; }
  if (hasSkill(player, "jump") && (input.x || input.y) && !heldNow(player)) {
    const way = Math.atan2(input.y, input.x), far = skillList.jump.jets.leap * SHOVE;
    player.pushX = (player.pushX || 0) + Math.cos(way) * far;
    player.pushY = (player.pushY || 0) + Math.sin(way) * far;
    d.j = +way.toFixed(2);
    showLeap(player, way);
  }
}
function showLeap(e, way) {
  e.leapAt = time;
  e.leapWay = way;
  playSound("clap", ...(e === player ? [] : [e.x, e.y]));
  const x = -Math.cos(way), y = -Math.sin(way);
  for (let i = 0; i < 14; i++) { const v = spread(30), far = 18 + Math.random() * 14; addParticle({ x: e.x + x * far - y * v, y: e.y + y * far + x * v, z: 5 + Math.random() * 10, vx: x * (120 + Math.random() * 160), vy: y * (120 + Math.random() * 160), vz: 20, color: ["#ffffff", "#d8f5ee", "#7fb8ab"][i % 3], size: 5 + Math.random() * 5, life: 0.35 + Math.random() * 0.2, gravity: 0 }); }
}
const sniperNews = () => ({ ...(player.draw > 0 && { dw: +player.draw.toFixed(2) }), ...(player.rack.some((at) => time < at) && { sp: player.rack.reduce((sum, at, i) => sum + (time < at ? 1 << i : 0), 0) }) });
function receiveSniper(r, d) {
  if (r.ship === null) return;
  if (d.d) r.stoneAt = -99;
  r.draw = hasSkill(r, "arbalest") && !d.d ? within(d.dw, 0, 1) : 0;
  const gone = hasSkill(r, "rack") && !d.d ? Math.floor(within(d.sp, 0, 3)) : 0;
  r.rack = r.rack.map((at, i) => (gone & (1 << i) ? (time < at ? at : time + skillList.rack.spears.back) : Math.min(at, time)));
}

// What the parts on the tank show (sniperParts in ships.js)
function sniperState(id, e) {
  const since = time - (e.castAt ?? -9), fades = (seconds) => Math.max(0, 1 - since / seconds);
  if (id === "longburn" || id === "triple") return [Math.max(e.load || 0, fades(0.35))];
  if (id === "backblast") return [e.castFull ? fades(0.5) : 0];
  if (id === "arbalest") return [e.draw || 0];
  if (id === "rack") return e.rack.map((at) => { const left = at - time; return left <= 0 ? 1 : Math.max(1 - left / 0.4, 1 - (skillList.rack.spears.back - left) / 0.15, 0); });
  if (id === "standing") { const { stand, rest } = skillList.standing.stone, u = time - e.stoneAt; return [u < 0.2 ? 1 - u / 0.2 : within((u - stand - rest + 0.5) / 0.5, 0, 1)]; }
  if (id === "afterglow") return [since < skillList.afterglow.glow.time ? 1 : Math.max(0, 1 - (since - skillList.afterglow.glow.time) * 4)];
  if (id === "jump") { // the side that blows is the one away from where it goes
    const k = Math.max(0, 1 - (time - e.leapAt) / 0.4), across = -Math.sin(e.leapWay - (e.angle || 0)), along = Math.abs(Math.cos(e.leapWay - (e.angle || 0)));
    return [k * Math.max(across, along * 0.8, 0), k * Math.max(-across, along * 0.8, 0)];
  }
  return [0];
}

// ---------- Spire: its needles, and the stone that stays ----------
const stoneTime = () => skillList.standing.stone.stand + skillList.standing.stone.rest;
const stoneReady = (e) => time - e.stoneAt > stoneTime();
// Two at most are saved up, because a knock out brings a new one sooner
function stoneBelieved(r, d, q) {
  if (d.s !== 1 || q < 0.99 || !hasSkill(r, "standing") || !allowed(r.id, "stone", 1 / (stoneTime() * 0.8), 2)) return false;
  r.stoneAt = time;
  return true;
}
function plantNeedles(f, d) {
  f.stands = d.s === 1;
  f.stay = f.stands ? skillList.standing.stone.stand : f.k.stay;
  f.needles = [{ x: f.tx, y: f.ty, size: f.k.size, part: 1, scale: 1 }];
  if (f.skill !== "triple") return;
  const { aside, size, part, great, scale } = skillList.triple.needles;
  f.needles[0].part = great;
  for (const m of [-1, 1]) {
    const x = f.tx - f.dy * aside * m, y = f.ty + f.dx * aside * m;
    if (Math.max(Math.abs(x), Math.abs(y)) < HALF - 10) f.needles.push({ x, y, size, part, scale });
  }
}
let stones = []; // the strikes that are solid rock right now
const findStones = () => { stones = strikes.filter((f) => f.stands && f.up && f.age < f.k.wait + f.stay); };
// How far (x, y) can see in the direction (dx, dy) before a stone is in the way
function stoneAhead(x, y, dx, dy, far) {
  const r = skillList.standing.stone.radius;
  for (const { tx, ty } of stones) {
    const along = (tx - x) * dx + (ty - y) * dy, aside = Math.abs((tx - x) * dy - (ty - y) * dx);
    if (along > 0 && aside < r) far = Math.min(far, Math.max(0, along - Math.sqrt(r * r - aside * aside)));
  }
  return far;
}
// False when a stone stands between (x, y) and the middle of t
function inSight(x, y, t) {
  if (!stones.length) return true;
  const far = Math.hypot(t.x - x, t.y - y) || 1;
  return stoneAhead(x, y, (t.x - x) / far, (t.y - y) / far, far) >= far;
}
// The stone that something met on its way from (x0, y0) to (x, y), if any
const stoneMet = (x0, y0, x, y, wide = 0) => stones.find((f) => segmentHits(x0, y0, x, y, f.tx, f.ty, skillList.standing.stone.radius + wide));
// Nobody drives into a stone: the way since (x0, y0) is walked again in small steps around it. Whoever it rises under is
// pushed out, not placed outside at once, so nobody is ever caught in it
function goRound(e, x0, y0, dt) {
  if (!stones.length || e.dead) return;
  const size = (e.radius || combat.radius) + skillList.standing.stone.radius, mx = e.x - x0, my = e.y - y0;
  const near = stones.filter((f) => segmentHits(x0, y0, e.x, e.y, f.tx, f.ty, size));
  if (!near.length) return;
  const steps = Math.max(1, Math.ceil(Math.hypot(mx, my) / 8)), edge = HALF - (e.radius || combat.radius);
  let x = x0, y = y0;
  for (let i = 0; i < steps; i++) {
    x += mx / steps; y += my / steps;
    for (const f of near) {
      let dx = x - f.tx, dy = y - f.ty, d = Math.hypot(dx, dy);
      if (d >= size) continue;
      if (d < 0.5) { dx = f.dx; dy = f.dy; d = 1; }
      const out = f.age < f.k.wait + 0.3 ? Math.min(size - d, 700 * dt / steps) : size - d;
      x += dx / d * out; y += dy / d * out;
    }
  }
  e.x = Math.max(-edge, Math.min(edge, x));
  e.y = Math.max(-edge, Math.min(edge, y));
}
// Once a frame: what is not there any more
function updateSniper() {
  if (!hasSkill(player, "arbalest") || !player.load) player.draw = 0;
  if (!hasSkill(player, "rack")) player.quick = false;
}
