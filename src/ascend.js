// Ascension: leaving the tank behind at level 150, and how the ships fight. The ships themselves are in ships.js.
//
// As everywhere, each player's own game applies what reaches them, and the shooter's game what reaches bots and shapes.
// Streams (Sunbeam, Water pump, Furnace) are part of the state messages, so nothing is lost when one goes missing. Every other
// attack is one message ("cast"): Rift and Thunder are in here, the rest in strikes.js.

Object.assign(player, { ship: null, firing: false, fuel: 1, load: 0, act: 0 });
const JET_BEAT = 0.12; // seconds between two hits of a stream, for everyone

// ---------- Ascending ----------
// The ship follows from the element. Offered once the points are spent, because the tiles and the card share one place.
// A tester picks a ship in the skill tree instead (test.js)
const reachedTop = () => phase === "play" && !player.dead && player.ship === null && build.level >= LAST_LEVEL && player.evo.length === EVOLVE_AT.length;
const canAscend = () => reachedTop() && build.points === 0 && !isTester();
// For the pictures on the page
const shipModel = (ship, turn = 0, evo = []) => ({ ship, cls: player.cls, evo, halo: true, angle: 0.55 + turn, kiln: 0.5 + 0.5 * Math.sin(time * 1.5), ashAt: time - time % 2.4, rock: Math.max(0, Math.min(1, 0.5 + 2 * Math.sin(time * 1.5))), hammer: Math.max(0, Math.sin(time * 2.5)), gust: 0.5 + 0.5 * Math.sin(time * 1.5), rings: Math.floor(time % 4), ...glassModel(), sway: 0.5 + 0.5 * Math.sin(time * 1.5) });
const ascent = { sureUntil: 0, asked: null, told: false };
const surely = () => time < ascent.sureUntil;

// Your element grows into its ship at level 150. A ship you have earned before stays yours: the skill tree offers it at any level
const mayAscend = (i) => phase === "play" && !player.dead && player.ship === null && ((reachedTop() && player.evo[2] === i) || profile.ships.includes(i));
// There is no way back in this life, so the first press only asks
function askAscend(i) {
  if (!mayAscend(i)) return;
  if (!surely() || ascent.asked !== i) { Object.assign(ascent, { sureUntil: time + 4, asked: i }); if (!input.help) toggleUpgrades(true); return; }
  ascend(i);
}
function ascend(i) {
  player.past = [...player.evo]; // for the skill tree: the way that led here
  player.ship = i;
  ascent.sureUntil = 0;
  toggleTree(false);
  setLevel(1); // no parts, points or stats are left
  freshShip(player);
  player.hp = tune.health;
  player.shieldUntil = time + 3; // a moment to look around
  showAscent(player);
  showBanner(shipList[i].name, 4);
  sendStateNow();
}
function freshShip(e) { e.firing = false; e.fuel = 1; e.load = e.act = e.jet = e.heat = e.kiln = 0; e.heatOn = e.fires = null; e.casedUntil = 0; e.cased = false; e.casedAt = undefined; e.rock = e.gust = e.rings = e.casts = 0; newGlass(e); e.drivenAt = time; freshSniper(e); freshShotgun(e); freshGift(e); }

const ascents = []; // { e, at }: columns of light
const ASCENT_TIME = 1.6;
function showAscent(e) {
  e.flash = 1;
  ascents.push({ e, at: time });
  for (const [size, life] of [[90, 0.5], [170, 0.9], [260, 1.4]]) ring(e.x, e.y, "#ffffff", size, life);
  for (let i = 0; i < 26; i++) addParticle({ x: e.x + spread(40), y: e.y + spread(40), z: 4, vx: spread(30), vy: spread(30), vz: 120 + Math.random() * 260, gravity: 0, color: "#ffffff", size: 4, life: 0.7 + Math.random() * 0.6 });
  if (e === player) effects.shake = 6;
  playSound("ascend", ...(e === player ? [] : [e.x, e.y]));
}

// Reaching level 150 is remembered for good (profile.ships in screens.js)
function updateAscension() {
  if (!reachedTop()) { ascent.told = false; return; }
  if (ascent.told) return;
  ascent.told = true;
  if (!profile.ships.includes(player.evo[2])) { profile.ships.push(player.evo[2]); applyProfile(); }
  showBanner("Ascension unlocked", 6);
  ring(player.x, player.y, "#ffffff", 200, 1.2);
  playSound("ascend");
}

// ---------- Shooting, for your own ship ----------
// How strong a hit is. Tempo makes the beat of a gun faster; a stream has one beat for all, so there it adds to the hit
const jetPower = () => kilnGain(player) * forgeGain(player) * tune.damage * (classOf(player).rate / tune.rate) * JET_BEAT / classOf(player).rate;
const attackSpeed = () => classOf(player).rate / tune.rate / numbOf(player);

// Every attack is gathered while you hold and begins when you let go. A tap gives the least there is, automatic fire and a
// thumb let go by themselves once it is full. A stream then flows until what was gathered is used up; you go on aiming it
const cycleOf = (s) => (s.jet ? s.jet.rest / attackSpeed() : tune.rate * numbOf(player));
function updateShipFire(dt) {
  const s = shipOf(player), k = s.charge;
  if (player.dead || casedNow(player) || aloft(player)) { // it gathers in the ice or in the air, but cannot attack
    if (!player.dead) { player.fuel = 1; player.spent = false; }
    player.firing = mouse.clicked = false;
    player.load = player.draw = 0;
    return;
  }
  if (s.jet?.held) return holdBeam(s, dt);
  if (player.firing) {
    player.fuel -= dt / s.jet.on;
    shotNow();
    if (player.fuel > 0) return;
    player.fuel = 0;
    player.firing = false;
    fireTimer = cycleOf(s) * (1 - k.load);
    sendStateNow();
    return;
  }
  fireTimer -= dt;
  if (fireTimer > 0) return;
  const each = cycleOf(s), wants = input.fire || mouse.clicked;
  if (wants) {
    if (!player.load) sendStateNow();
    player.load = Math.min(1, player.load + dt * slipGain(player) * rackGain(player) / (each * k.load));
    player.lastActive = time; // the light gives you away
    if (player.load < 1 && (input.fire || player.load < k.least)) return;
    // The Arbalest is drawn on for as long as you hold. A thumb lets go by itself at the end of that
    if (input.fire && !input.auto && hasSkill(player, "arbalest") && player.draw < 1) { player.draw = Math.min(1, player.draw + dt / skillList.arbalest.draw.time); return; }
    if (input.fire && !input.auto && !input.touch) return; // full, and held
  }
  if (!player.load) return;
  if (player.load < k.least) { mouse.clicked = true; return; } // let go too soon: it still gathers the least there is
  const q = player.load;
  player.load = 0;
  if (s.jet) {
    mouse.clicked = false;
    player.fuel = chargeGain(q);
    player.firing = true;
    openForge();
    shotNow();
  } else {
    fireTimer = each * (1 - k.load);
    castNow(q);
  }
  sendStateNow();
}
// Sunbeam and Water pump flow for as long as you hold, until they are empty, and fill again while they rest
function holdBeam(s, dt) {
  if (player.firing) {
    player.fuel -= dt / s.jet.on;
    if (player.fuel <= 0) { player.fuel = 0; player.spent = true; }
    if (player.spent || (!input.fire && time - player.firedAt > 0.35)) { player.firing = false; sendStateNow(); }
  } else {
    player.fuel = Math.min(1, player.fuel + dt * attackSpeed() / s.jet.rest);
    if (player.fuel === 1) player.spent = false;
    if ((input.fire || mouse.clicked) && !player.spent && player.fuel > 0.2) { player.firing = true; player.firedAt = time; sendStateNow(); }
  }
  if (player.firing) { mouse.clicked = false; shotNow(); }
}
// One attack that is not a stream: told to the others, and begun here with the very same numbers
function castNow(q) {
  const s = shipOf(player), d = { x: Math.round(player.x), y: Math.round(player.y), a: +player.angle.toFixed(4), m: +tune.damage.toFixed(2), q: +q.toFixed(2) };
  mouse.clicked = false;
  shotNow();
  const struck = s.bolt ? [boltTarget(player, d.x, d.y, d.a)].filter(Boolean) : s.strike && strikeKinds[s.strike.kind].choose?.(player, s, d) || [];
  if (struck.length) d.t = struck.map(nameOfTarget);
  if (coilStrikes(player, struck[0])) d.c = 1;
  if (s.strike?.kind === "obelisk") d.r = Math.round(spotAhead());
  addSniper(d, q);
  fillAir(q);
  net.send("cast", { id: net.id, ...d });
  beginCast(player, d, d.m, q, struck);
}
function beginCast(e, d, m, q, struck) {
  const s = shipOf(e), damage = m * chargeGain(q) * (d.c === 1 ? 1 + skillList.coil.rings.gain : 1) * (1 + skillList.arbalest.draw.gain * (d.w || 0));
  if (s.rift) openRift(e, d.x, d.y, d.a, damage);
  else if (s.bolt) strikeThunder(e, d.x, d.y, d.a, damage, q, struck[0] || null, d.c === 1);
  else beginStrike(e, d, damage, q, struck);
}
const chargeGain = (q) => q * (0.3 + 0.7 * q); // a full charge is worth more than several small ones
function shotNow() {
  if (time < player.shieldUntil) { player.shieldUntil = 0; sendStateNow(); }
  player.lastActive = player.lastShot = time;
}
// For the arc around the cursor: how much is still missing, 0 when ready. A charge fills it the other way
function shipReload() {
  const s = shipOf(player);
  if (s.jet?.held) return player.firing || !player.spent ? 0 : 1 - player.fuel;
  if (player.firing) return 0;
  if (player.load) return 1 - player.load;
  return Math.max(0, fireTimer / (cycleOf(s) * (1 - s.charge.load)));
}

// ---------- Messages ----------
const shipNews = () => {
  if (player.ship === null) return {};
  const s = shipOf(player);
  return { o: player.ship + 1, ...(player.firing && { pm: +jetPower().toFixed(2) }), ...(player.load > 0 && { p: +player.load.toFixed(2) }), ...(player.kiln > 0.01 && { ht: +player.kiln.toFixed(2) }), ...(player.rock > 0.01 && { bk: +player.rock.toFixed(2) }), ...(player.rings > 0 && { ri: player.rings }), ...glassNews(), ...sniperNews(), ...shotgunNews(), ...giftNews(), ...(casedNow(player) && { ci: +(player.casedUntil - time).toFixed(2) }) };
};
function receiveShip(r, d) {
  const before = r.ship, way = r.arm;
  r.arm = r.cls;
  r.ship = inList(shipList, d.o - 1) ? d.o - 1 : null;
  if (r.ship !== before || r.arm !== way) freshShip(r);
  if (before === null && r.ship !== null && !r.dead && !r.hidden && !d.d) showAscent(r);
  const s = shipOf(r);
  if (!s) return;
  r.firing = !!s.jet && d.pm > 0;
  r.load = r.firing ? 0 : within(d.p, 0, 1);
  const c = s.form, least = c.damage * JET_BEAT / c.rate;
  if (s.jet) r.jetPower = limited(d.pm, least, least * mostGain("damage") * mostGain("tempo") * (hasSkill(r, "kiln") ? 1 + skillList.kiln.heat.gain : hasSkill(r, "forge") ? 1 + skillList.forge.glass.gain : 1));
}
function receiveCast(r, d) {
  const s = shipOf(r), c = classOf(r);
  if (!s || s.jet || r.dead || ![d.x, d.y, d.a].every(Number.isFinite) || Math.abs(d.a) > 100 || Math.hypot(d.x - r.tx, d.y - r.ty) > SHOT_REACH) return;
  const each = fastest() / c.rate * slipPace(r, s), damage = limited(d.m, c.damage, c.damage * mostGain("damage"));
  r.hidden = false;
  const q = within(d.q, s.charge.least, 1, s.charge.least);
  const w = hasSkill(r, "arbalest") && q > 0.99 ? within(d.w, 0, 1) : 0;
  if (!allowed(r.id, "cast", ...inBunches(each), Math.min(1.9, q + w * skillList.arbalest.draw.time / c.rate))) return; // a small charge takes a small part of the allowance
  if (q > 0.99 && hasSkill(r, "jump") && Number.isFinite(d.j)) showLeap(r, within(d.j, -4, 4)); // only to be seen: the place comes with the state
  // The shooter says who was struck when nothing flies that could be seen coming. Only what is possible is believed
  const names = s.bolt || strikeKinds[s.strike?.kind]?.choose ? [...new Set(Array.isArray(d.t) ? d.t.slice(0, 12) : [])] : [];
  const struck = names.map((name) => targetOf(name)).filter((t) => t && couldStrike(r, s, d, t)).slice(0, s.strike?.most || (s.bolt ? 1 : 12));
  beginCast(r, { ...d, c: coilBelieved(r, d, struck[0]) ? 1 : 0, w, s: stoneBelieved(r, d, q) ? 1 : 0 }, damage, q, struck);
}
function couldStrike(r, s, d, t) {
  if (t === r || t.dead) return false;
  const x = t.x - d.x, y = t.y - d.y, far = Math.hypot(x, y), { jump = 0, cone = 0 } = s.strike || {};
  return far < s.form.range + jump + 160 && (far < 90 || Math.abs(angleGap(Math.atan2(y, x), d.a)) < 0.3 + cone + jump / 200 + 60 / far);
}

// ---------- Streams: Sunbeam and Water pump ----------
// The first thing in the way, and how far it is. Whoever cannot be hurt still stops it
function inTheWay(e, x, y, angle, range, wide) {
  const dx = Math.cos(angle), dy = Math.sin(angle);
  let far = range, hit = null;
  if (dx) far = Math.min(far, (Math.sign(dx) * HALF - x) / dx);
  if (dy) far = Math.min(far, (Math.sign(dy) * HALF - y) / dy);
  far = stoneAhead(x, y, dx, dy, far);
  const look = (t) => {
    const along = (t.x - x) * dx + (t.y - y) * dy, r = t.radius || combat.radius;
    if (along <= 0 || along - r > far) return;
    const aside = Math.abs((t.x - x) * dy - (t.y - y) * dx);
    if (aside >= r + wide) return;
    const front = Math.max(0, along - Math.sqrt(Math.max(0, r * r - aside * aside)));
    if (front < far) { far = front; hit = t; }
  };
  for (const t of everyone()) if (t !== e && !t.dead && !aloft(t)) look(t);
  for (const s of shapes) if (standing(s)) look(s);
  return { far: Math.max(0, far), hit };
}
// True when an attack of e does something to t
const canReach = (e, t) => (t === player ? !safeFrom(e.id) : t.kind ? true : !t.shield && !(e === player && player.rookie && !t.npc));

// Damage from a ship, on whoever it struck. Your game decides for you, and for bots and shapes when it is yours
function shipHit(e, t, amount, dx, dy, quiet) {
  if (t === player) {
    if (quiet || safeFrom(e.id) || !catchAttack(e.id, amount, player.x, player.y)) hurtLocal(e.id, dx, dy, amount, { quiet });
  } else if (e === player) strike(t, amount, dx, dy);
  else if (canReach(e, t)) t.flash = 1;
  if (quiet && t !== player) t.flash = Math.min(t.flash || 0, 0.45);
}

function updateStream(e, dt) {
  const s = shipOf(e), k = s.jet;
  // Others are held to what a tank of water allows, with some room for late messages
  if (e !== player) {
    e.fuel = Math.max(0, Math.min(1, (e.fuel ?? 1) + (e.firing ? -dt / (k.on * 1.4) : dt * fastest() / (k.rest * 0.7))));
    if (e.fuel === 0) e.firing = false;
  }
  const on = e.firing && !e.dead && !(e !== player && !mayAttack(e));
  if (!on) { e.jet = 0; e.heat = Math.max(0, (e.heat || 0) - dt / (k.cold || 1)); return; }
  e.jet = Math.min(1, (e.jet || 0) + dt / k.grow);
  if (k.cone) { updateCone(e, k); return; }
  const { far, hit } = inTheWay(e, e.x, e.y, e.angle, classOf(e).range * e.jet, k.wide);
  e.streamFar = far;
  e.streamHits = !!hit;
  pushGrass(e.x + Math.cos(e.angle) * far, e.y + Math.sin(e.angle) * far, Math.cos(e.angle), Math.sin(e.angle));
  if (time > (e.humAt || 0)) { e.humAt = time + 0.16; playSound(k.push ? "pump" : "beam", ...(e === player ? [] : [e.x, e.y])); }
  if (k.heat) {
    if (hit && hit !== e.heatOn) { e.heatOn = hit; e.heat = 0; }
    e.heat = Math.max(0, Math.min(1, (e.heat || 0) + (hit ? dt / k.warm : -dt / k.cold)));
  }
  if (!hit) return;
  const dx = Math.cos(e.angle), dy = Math.sin(e.angle);
  if (k.push && canReach(e, hit)) shoveAlong(k, hit, dx, dy, dt);
  if (time < (e.beatAt || 0)) return;
  e.beatAt = Math.max(time - dt, (e.beatAt || 0)) + JET_BEAT;
  const heat = k.heat ? k.heat[0] + (k.heat[1] - k.heat[0]) * e.heat : 1;
  const first = time - (hit.streamedAt ?? -9) > 0.6; // the jolt of a hit once, not eight times a second
  hit.streamedAt = time;
  const amount = (e === player ? jetPower() : e.jetPower) * heat;
  shipHit(e, hit, amount, dx, dy, !first);
  beamLanded(e, hit, amount);
  const x = e.x + dx * far, y = e.y + dy * far;
  if (Math.random() < 0.5) sparks(x, y, dx, dy, k.push ? "#bfe4ff" : "#ffc46b", 2);
}
// Furnace: everyone in front at once, close up. Nothing stops it
function updateCone(e, k) {
  const reach = classOf(e).range * e.jet, dx = Math.cos(e.angle), dy = Math.sin(e.angle);
  e.streamFar = reach;
  if (time > (e.humAt || 0)) { e.humAt = time + 0.16; playSound("furnace", ...(e === player ? [] : [e.x, e.y])); }
  pushGrass(e.x + dx * reach * 0.6, e.y + dy * reach * 0.6, dx, dy);
  if (time < (e.beatAt || 0)) return;
  e.beatAt = Math.max(time - 0.05, e.beatAt || 0) + JET_BEAT;
  for (const t of nearFoes(e, reach)) if (inFan(e.x, e.y, e.angle, k.cone, t) && inSight(e.x, e.y, t)) {
    const first = time - (t.streamedAt ?? -9) > 0.6, x = t.x - e.x, y = t.y - e.y, d = Math.hypot(x, y) || 1;
    t.streamedAt = time;
    shipHit(e, t, e === player ? jetPower() : e.jetPower, x / d, y / d, !first);
    if (Math.random() < 0.4) sparks(t.x, t.y, x / d, y / d, "#ffc46b", 2);
  }
}
// Whoever an attack of e can meet: others and bots, and shapes when it is yours
function preyOf(e) {
  const list = everyone().filter((t) => t !== e && !t.dead);
  if (e === player) for (const s of shapes) if (standing(s)) list.push(s);
  return list;
}
const nearFoes = (e, reach) => preyOf(e).filter((t) => Math.hypot(t.x - e.x, t.y - e.y) < reach + (t.radius || combat.radius));
function inFan(x, y, a, cone, t) {
  const far = Math.hypot(t.x - x, t.y - y), r = t.radius || combat.radius;
  return far < r + 20 || Math.abs(angleGap(Math.atan2(t.y - y, t.x - x), a)) < cone + Math.asin(Math.min(1, r / far));
}
// The pump tires on the same enemy, or two of them could hold somebody against a wall for good
function shoveAlong(k, t, dx, dy, dt) {
  t.soak = Math.max(0, (t.soak || 0) - Math.max(0, time - (t.soakAt || 0) - dt) * 0.7) + dt;
  t.soakAt = time;
  if (t.kind || heldNow(t) || !(t === player || (t.npc && bots.hosting))) return; // everybody moves in their own game, bots in that of the host
  const pace = k.push * (1 - (1 - k.least) * Math.min(1, t.soak / k.tired));
  const edge = HALF - (t.radius || combat.radius), inside = (v) => Math.max(-edge, Math.min(edge, v));
  t.x = inside(t.x + dx * pace * dt);
  t.y = inside(t.y + dy * pace * dt);
}

// ---------- Rift ----------
const rifts = []; // { e, x, y, dx, dy, at, damage, next, done }
const riftSlabs = (s) => Math.floor((s.form.range - s.rift.first) / s.rift.apart) + 1;
function openRift(e, x, y, a, damage) {
  rifts.push({ e, s: shipOf(e), x, y, dx: Math.cos(a), dy: Math.sin(a), at: time, damage, next: 0, done: new Set(), size: 1 });
  if (hasSkill(e, "aftershock")) {
    const k = skillList.aftershock.again;
    rifts.push({ ...rifts.at(-1), at: time + k.wait, damage: damage * k.part, done: new Set(), size: k.size, again: true });
  }
  e.castAt = time;
  playSound("rift", ...(e === player ? [] : [x, y]));
}
const slabAt = (f, i) => f.s.rift.first + i * f.s.rift.apart;
const slabTime = (f, i) => f.at + 0.1 + slabAt(f, i) / f.s.form.pellet;
function updateRifts() {
  for (let n = rifts.length - 1; n >= 0; n--) {
    const f = rifts[n], k = f.s.rift, count = riftSlabs(f.s);
    if (f.again && time >= f.at) { f.again = false; playSound("rift", f.x, f.y); }
    while (f.next < count && time >= slabTime(f, f.next)) {
      const d = slabAt(f, f.next), x = f.x + f.dx * d, y = f.y + f.dy * d, part = f.next / (count - 1), size = f.size * (k.small + (k.large - k.small) * part);
      if (Math.max(Math.abs(x), Math.abs(y)) > HALF - 8) { f.next = count; f.cut = true; break; }
      const amount = f.damage * (k.near + (k.far - k.near) * part);
      const meets = (t) => !f.done.has(t) && Math.hypot(t.x - x, t.y - y) < size + (t.radius || combat.radius);
      for (const t of everyone()) if (t !== f.e && !t.dead && meets(t)) { f.done.add(t); shipHit(f.e, t, amount, f.dx, f.dy); }
      if (f.e === player) for (const s of shapes) if (standing(s) && meets(s)) { f.done.add(s); strike(s, amount, f.dx, f.dy); }
      for (let i = 0; i < 4; i++) addParticle({ x: x + spread(size), y: y + spread(size), z: 4, vx: spread(70), vy: spread(70), vz: 90 + Math.random() * 120, color: i % 2 ? "#9c8a7c" : "#6e5d52", size: 5 + Math.random() * 4, life: 0.5 });
      if (nearCamera(x, y, 0)) effects.shake = Math.max(effects.shake, 1.2);
      f.shown = ++f.next;
    }
    if (f.next >= count && time > slabTime(f, f.shown || 0) + k.stay + 0.4) rifts.splice(n, 1);
  }
}
// The slabs of one rift for the things that stand on the floor: a large one in the middle and two small ones beside it
function riftItems(items) {
  for (const f of rifts) {
    const count = riftSlabs(f.s), { stay } = f.s.rift;
    for (let i = 0; i < (f.shown || 0); i++) {
      const u = time - slabTime(f, i), part = i / (count - 1), d = slabAt(f, i), side = i % 2 ? 1 : -1;
      if (u < 0 || u > stay + 0.3) continue;
      const rise = Math.min(1, u * 10) * (1 + 0.18 * Math.max(0, 1 - u * 6)) * Math.min(1, (stay + 0.3 - u) * 4) * f.size;
      for (const [along, across, k] of [[0, side * -4, 0], [18, side * (15 + 8 * part), 1], [-17, side * -(16 + 9 * part), 2]]) {
        const x = f.x + f.dx * (d + along) - f.dy * across, y = f.y + f.dy * (d + along) + f.dx * across;
        if (nearCamera(x, y, 110)) items.push({ y, draw: () => shipArt.slab(x, y, i, part, k, rise, f.dx < 0) });
      }
    }
  }
}

// ---------- Thunder ----------
const thunders = []; // see boltFloor in ships.js
function boltTarget(e, x, y, angle) { return inTheWay(e, x, y, angle, classOf(e).range, shipOf(e).bolt.wide).hit; }
function strikeThunder(e, x, y, a, damage, q, target, strong) {
  const k = shipOf(e).bolt, dx = Math.cos(a), dy = Math.sin(a), far = target ? 0 : inTheWay(e, x, y, a, classOf(e).range, 0).far;
  const tx = target ? target.x : x + dx * far, ty = target ? target.y : y + dy * far;
  const tip = shipArt.tipOf(e);
  thunders.push({ x: x + dx * tip, y: y + dy * tip, z: 29, tx, ty, at: time, power: strong ? q * 1.45 : q, seed: Math.random() * 7 });
  e.castAt = time;
  ring(tx, ty, "#d8fff6", 40 + 70 * q, 0.35);
  sparks(tx, ty, 0, 0, "#b8fff0", 8);
  playSound(q > 0.7 ? "thunder" : "zap", ...(e === player ? [] : [tx, ty]));
  if (e === player) coilHit(target, strong);
  if (target) shipHit(e, target, damage, dx, dy);
  // It jumps on to whoever stands close by
  const near = (t) => t !== target && Math.hypot(t.x - tx, t.y - ty) < k.splash * q + (t.radius || combat.radius);
  for (const t of everyone()) if (t !== e && !t.dead && near(t)) shipHit(e, t, damage * k.part, dx, dy);
  if (e === player) for (const s of shapes) if (standing(s) && near(s)) strike(s, damage * k.part, dx, dy);
}

// ---------- Every frame ----------
const sailors = () => everyone().filter((e) => e.ship != null && !e.dead && (e === player || canSee(e)));
function updateShips(dt) {
  for (const e of everyone()) {
    const s = shipOf(e);
    if (!s) continue;
    if (s.jet) updateStream(e, dt);
    const goal = Math.max(e.jet || 0, e.load || 0, 1 - (time - (e.castAt ?? -9)) / 0.4);
    e.act = (e.act || 0) + ((goal || 0) - (e.act || 0)) * (1 - Math.exp(-14 * dt));
  }
  updatePassives(dt);
  updateGifts(dt);
  updateRifts();
  updateStrikes(dt);
  while (thunders.length && time - thunders[0].at > 0.9) thunders.shift();
  while (ascents.length && time - ascents[0].at > ASCENT_TIME) ascents.shift();
}
// Below everything that stands
function drawShipFloor() {
  // The circle of an Ascendant, or of a name with one of its own (ownColors in net.js), which a plain tank has too, with a star in it
  for (const e of everyone()) {
    const color = ownOf((e === player ? net.name : e.name) || "")?.circle;
    if (e.dead || (e.ship == null && !color) || !(e === player || canSee(e)) || !nearCamera(e.x, e.y, 90)) continue;
    const grown = calmMotion.matches ? 1 : Math.min(1, (time - (e.bornAt ?? -10)) / GROW);
    shipArt.halo(e.ship ?? 3, e.x, e.y, 1 - (1 - grown) ** 2, e === player ? playerAlpha : e.hidden ? 0.6 : 1, color);
  }
  for (const b of thunders) if (nearCamera(b.tx, b.ty, 100)) shipArt.boltFloor(b);
  drawStrikes("floor");
}
// Above everything that stands
function drawShipSky() {
  for (const e of sailors()) {
    const s = shipOf(e);
    if (s.jet && e.jet > 0 && nearCamera(e.x, e.y, classOf(e).range)) { if (s.jet.cone) strikeArt.furnace(e); else if (s.jet.push) shipArt.jet(e, e.streamFar, e.streamHits); else shipArt.beam(e, e.streamFar, e.heat || 0); }
    if (e.load > 0.02 && nearCamera(e.x, e.y, s.strike?.kind === "line" ? s.form.range : 120)) (s.bolt ? shipArt.charging : strikeArt.charge)(e);
  }
  for (const b of thunders) if (nearCamera(b.x, b.y, 500)) shipArt.boltSky(b);
  drawStrikes("sky");
  drawAshes();
  drawFlares();
  for (const a of ascents) if (nearCamera(a.e.x, a.e.y, 200)) shipArt.column(a.e.x, a.e.y, (time - a.at) / ASCENT_TIME);
}
