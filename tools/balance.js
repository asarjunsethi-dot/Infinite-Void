// Balance check: plays thousands of duels between builds, with the numbers the game really uses.
// Run from the repository folder:  node tools/balance.js [duels per pair] [part of a title, such as "level 50"]
//
// The simulated players strafe, keep the distance their gun wants, lead their shots and miss like
// people do. It compares builds with each other; it does not replace real players. Not simulated:
// grass, shapes, focusing and fights with more than two tanks. That leaves out what Cloak, Piercing and
// Leech are best at, so their numbers here are too low. Ambush is given one opening shot from hiding.
const fs = require("fs"), path = require("path"), vm = require("vm");
const { Worker, isMainThread, parentPort, workerData } = require("worker_threads");

const game = vm.createContext({ player: { cls: 0, evo: [], dead: true }, Math });
for (const file of ["classes.js", "parts.js", "ships.js", "progress.js"]) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, "../src", file), "utf8"), game, { filename: file });
}
const { classList, partList, statList, formOf, seekReach, masters, awakenedFit, EVOLVE_AT, shipList, skillList } =
  vm.runInContext("({ classList, partList, statList, formOf, seekReach, masters, awakenedFit, EVOLVE_AT, shipList, skillList })", game);

// BARE=1 adds the same Ascendant without a skill to its row, so what a skill is worth against the field can be read off
// TRY='{"arbalest":{"draw":{"time":0.5}}}' tries other numbers of a skill without changing the game
for (const [id, parts] of Object.entries(JSON.parse(process.env.TRY || "{}"))) for (const k in parts) Object.assign(skillList[id][k], parts[k]);
const DUELS = Number(process.argv[2]) || 200;
const ONLY = process.argv[3] || "";
const DT = 1 / 60, ARENA = 1100, PELLET = 5, LIMIT = 45, START = 260;
const DRAW = +(process.env.DRAW ?? 0.7);
const HOLD = +(process.env.HOLD ?? 0.6);
let RETREAT = 0.5; // how fast people back away, as a part of full speed
// error: radians the aim wanders, delay: seconds behind the target
const skills = { poor: { error: 0.13, delay: 0.25 }, average: { error: 0.075, delay: 0.17 }, good: { error: 0.04, delay: 0.1 } };

let seed = 1;
function random() {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
// Numbers that a master form may replace, as numberOf in parts.js
const numberOf = (e, id, key) => (e.has(masters[id]) && partList[masters[id]][key]) || partList[id][key];
const gauss = () => Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function makeTank({ cls, evo = [], ranks = {}, ship, skill: gift, extra }, skill, x) {
  const c = ship !== undefined ? shipList[ship].arms[cls].form : evo.length ? formOf(classList[cls], evo) : classList[cls];
  const t = { ...c };
  for (const s of statList) Object.assign(t, s.effect(ranks[s.id] || 0, c));
  const has = (id) => !!c.parts?.includes(id);
  return { extra, minions: [0.6, 2.2], rolling: [], orb: 1, pour: false, stock: 0, flewAt: -99, airTill: 0, c, t, has, skill, gift, glass: 0, gone: false, brokeAt: 0, quick: false, spears: [0, 0], drawn: 0, willDraw: true, kiln: 0, kilnAt: -9, movedAt: 0, panelAt: 0, ramAt: 0, blocks: 0, tail: 0, foeHitAt: -9, rings: 0, ringAt: 0, casedTill: 0, iceReady: 0, lockTill: 0, dampTill: 0, ashTill: 0, ship: shipList[ship]?.arms[cls], fuel: shipList[ship]?.arms[cls].jet?.held ? 1 : 0, rested: 0, on: false, heat: 0, grown: 0, beatAt: 0, soak: 0, slabs: [], x, y: (random() - 0.5) * 200, vx: 0, vy: 0, hp: t.health, guard: 1, gain: t.damage / c.damage,
    fire: ship !== undefined ? t.rate * shipList[ship].arms[cls].charge.load : random() * 0.3, gunAt: random() * 0.6, rocketAt: random(), frost: 0, frostAt: -9, heldTill: -9, thawTill: -9, sx: 0, sy: 0, drones: [0.6, 1.9], flying: [],
    spread: 0, shotAt: -9, hurtAt: -9, off: 0, side: random() < 0.5 ? 1 : -1, turnAt: 0, bumpAt: -9, past: [],
    coldAt: -9, coldTill: -9, numbTill: -9, quakeAt: 0, mineAt: 0, mines: [], echoAt: 0, venom: [], iceAt: random(), sawAt: -9, gunAt2: random() * 0.6, fires: [], burntAt: -9, charge: 1, salvoAt: 0, mirrorAt: 0, caught: null, hits: 0, volley: -1, sprintTill: -9, quillAt: random() * 4, stunTill: -9, stunSafe: -9, dragTill: -9, deepTill: -9, ringAt: random() * 6, bolts: [], featherAt: 0, plates: 4, crack: 0, plateAt: 0, rocks: 3, rockAt: 0, throwAt: random() * 0.5, sly: has("ambush") };
}

const reachOf = (e) => (e.gift === "slug" ? skillList.slug.block.reach : e.c.range);
const DAMP = 0.86; // as in chillOf (evolve.js)
const stoneOf = (e, now) => { const k = skillList.bedrock.stone; return e.gift === "bedrock" && now - e.movedAt >= k.after + k.close; };
const mendOf = (e, now) => (now < e.lockTill ? skillList.lock.bind.mend : 1);
function hurt(e, amount, now, foe, through) {
  if (now < e.casedTill || now < e.airTill) return;
  if (e.guard > 0 && e.has("shield") && !through) {
    const full = e.c.guard * e.t.health, taken = Math.min(amount, e.guard * full);
    e.guard -= taken / full;
    amount -= taken;
    if (e.guard < 0.001) {
      e.guard = 0;
      if (e.has("nova")) blast(e, foe, "nova", e.x, e.y, now);
    }
  }
  if (e.has("glacier") && e.plates && amount > 0) { // as stopOnIce in awaken.js
    const k = partList.glacier.plates, strong = k.part * awakenedFit(e.c, "glacier") * e.t.health, before = e.plates;
    while (amount > 0 && e.plates > 0) {
      const taken = Math.min(amount, strong * (1 - e.crack));
      amount -= taken;
      e.crack += taken / strong;
      if (e.crack < 0.999) break;
      e.plates--;
      e.crack = 0;
    }
    if (e.plates < before) {
      if (before === k.count) e.plateAt = now + k.wait;
      if (Math.hypot(foe.x - e.x, foe.y - e.y) - foe.c.radius < k.size) addFrost(foe, k.frost, now);
    }
  }
  if (e.gift === "cryo" && now >= e.iceReady && e.hp - amount < skillList.cryo.ice.below * e.t.health) { // Cryostasis, as iceCatches in passives.js
    amount = Math.min(amount, e.hp - 1);
    e.casedTill = now + skillList.cryo.ice.hold;
    e.iceReady = e.casedTill + skillList.cryo.ice.cool;
    e.vx = e.vy = e.sx = e.sy = 0;
  }
  if (skillList[e.gift]?.glass && !e.gone && e.glass < 1) { // as glassTakes in passives.js
    const k = skillList[e.gift].glass, taken = Math.min(Math.max(0, amount - (k.over || 0)) * (k.part ?? 1), k.hold * (1 - e.glass));
    e.glass += taken / k.hold;
    amount -= taken;
    if (e.glass > 0.999) {
      e.glass = 1;
      if (e.gift !== "forge") { e.gone = true; e.brokeAt = now; }
      const b = skillList.magma.burst;
      if (e.gift === "magma" && Math.hypot(foe.x - e.x, foe.y - e.y) < b.reach + foe.c.radius) { hurt(foe, b.damage, now, e); burn(foe, b.burn, b.time, now); }
      const far = Math.hypot(foe.x - e.x, foe.y - e.y) || 1, gale = skillList.windglass.gale;
      if (e.gift === "stormglass" && far < skillList.stormglass.answer.reach) hurt(foe, skillList.stormglass.answer.damage, now, e);
      if (e.gift === "windglass") { e.galeTill = now + gale.time; if (far < gale.reach + foe.c.radius) throwAway(foe, (foe.x - e.x) / far, (foe.y - e.y) / far, gale.push, now); }
    }
  }
  // The Shotguns (shotguns.js). A foe is nearly always in front, so only that plate counts here
  if (e.gift === "reactive" && amount >= skillList.reactive.plate.from && now >= e.panelAt) {
    const k = skillList.reactive.plate, far = Math.hypot(foe.x - e.x, foe.y - e.y) || 1;
    e.panelAt = now + k.back;
    amount *= 1 - k.less;
    if (far < k.reach + foe.c.radius) { hurt(foe, k.damage, now, e); throwAway(foe, (foe.x - e.x) / far, (foe.y - e.y) / far, k.push, now); }
  }
  if (e.gift === "rubble" && e.blocks && amount >= skillList.rubble.blocks.from) { e.blocks--; amount = Math.max(0, amount - skillList.rubble.blocks.takes); }
  if (stoneOf(e, now)) amount *= 1 - skillList.bedrock.stone.less;
  e.hp -= amount;
  e.hurtAt = now;
}
function addFrost(o, part, now) {
  if (now <= o.thawTill) return;
  const k = partList.water.freeze;
  o.frost = frostOf(o, now) + part;
  o.frostAt = now;
  if (o.frost >= 1) { o.frost = 0; o.heldTill = now + k.hold; o.thawTill = now + k.hold + k.rest; o.sx = o.sy = 0; cool(o, k.hold, now); o.numbTill = o.heldTill; }
}
// An explosion of one of e's parts at (x, y); true when it reached the other tank
function blast(e, o, id, x, y, now) {
  const k = numberOf(e, id, "blast"), far = Math.max(0, Math.hypot(o.x - x, o.y - y) - o.c.radius);
  if (far < k.size) {
    hurt(o, k.damage * e.gain * (1 - 0.5 * far / k.size), now, e);
    const s = partList.stunquake.stun;
    if (id === "quake" && e.has("stunquake") && now > o.stunSafe) { o.stunTill = now + s.hold; o.stunSafe = now + s.hold + s.rest; }
  }
  if (id === "nova" && e.has("supernova")) { // on average as many shards hit as the tank is wide
    const f = partList.supernova.flurry, d = Math.hypot(o.x - x, o.y - y), n = d < f.range ? Math.min(f.count / 2, f.count * 2 * (o.c.radius + PELLET) / (2 * Math.PI * Math.max(d, 30))) : 0;
    hurt(o, n * f.damage * e.gain, now, e);
    burn(o, n * f.damage * e.gain * f.part, f.time, now);
  }
}
const fitOf = (e) => e.c.fit?.[e.c.element] ?? 1; // as in projectiles.js
function burn(o, amount, seconds, now) {
  for (let at = 0.5; at <= seconds; at += 0.5) o.venom.push({ at: now + at, damage: amount * 0.5 / seconds });
}
const frostOf = (e, now) => Math.max(0, e.frost - Math.max(0, now - e.frostAt - partList.water.freeze.keep) * partList.water.freeze.melt);
function cool(e, seconds, now) {
  if (now > e.coldTill) e.coldAt = now;
  e.coldTill = Math.max(e.coldTill, now + seconds);
}
// An attack of a Shotgun met its foe, once for each attack
function struckFoe(e, met, now) {
  if (!met || met.told) return;
  met.told = true;
  e.foeHitAt = now;
  if (e.gift === "rubble") e.blocks = Math.min(skillList.rubble.blocks.most, e.blocks + 1);
  if (e.gift === "tail") e.tail = Math.min(skillList.tail.wind.most, e.tail + 1);
}
// A pellet of the main gun or a part arrives
const lessLater = (met) => met?.full && met.count++ >= met.full ? 0.25 : 1; // as landStrike in strikes.js
function land(p, o, now, shots) {
  const e = p.from, main = p.main;
  let amount = p.damage * lessLater(p.met);
  if (e.ship) struckFoe(e, p.met, now);
  if (o.has("truemirror") && !p.back && (now > o.mirrorAt || o.caught)) {
    if (!o.caught) { o.caught = { amount: 0, till: now + partList.truemirror.reflect.open }; o.mirrorAt = now + partList.truemirror.reflect.wait; }
    o.caught.amount += amount;
    return;
  }
  if (p.boulder) {
    const times = partList.colossus.boulders.push * 3.5;
    hurt(o, amount, now, e);
    o.sx += p.dx * times; o.sy += p.dy * times;
    return;
  }
  if (p.feather) {
    hurt(o, amount, now, e);
    burn(o, amount * partList.flame.burn.part, partList.flame.burn.time, now);
    return;
  }
  if (p.quill) {
    const k = partList.quills.barb;
    hurt(o, amount, now, e);
    burn(o, amount * k.part, k.time, now);
    return;
  }
  if (p.shard) {
    const k = partList.icicles.flurry;
    hurt(o, amount, now, e);
    burn(o, amount * k.part, k.time, now);
    cool(o, partList.frost.chill, now);
    return;
  }
  if (p.burn) { const { near, far } = skillList.longburn.grow; amount *= near + (far - near) * p.dist / p.range; }
  if (p.spear && e.gift === "rack" && !e.quick) { const i = e.spears.findIndex((at) => now >= at); if (i >= 0) { e.spears[i] = now + skillList.rack.spears.back; e.quick = true; } }
  if (main && e.has("longshot")) { const [near, far] = partList.longshot.far; amount *= near + (far - near) * p.dist / p.range; }
  if (main && e.has("shatter") && now < o.coldTill && now - o.coldAt > 0.15) amount *= partList.shatter.crack;
  const through = main && e.has("pierce");
  if (o.has("mirror") && o.guard > 0.02 && !p.back && !p.splash && !through) {
    shots.push({ ...p, from: o, dx: -p.dx, dy: -p.dy, dist: 0, main: false, back: true, damage: p.damage * partList.mirror.back });
  }
  hurt(o, amount, now, e, through);
  if (!main) return;
  if (p.push) { o.sx += p.dx * partList.shockwave.push * 3.5; o.sy += p.dy * partList.shockwave.push * 3.5; }
  if (e.has("adrenaline") && p.volley !== e.volley) {
    e.volley = p.volley;
    if (++e.hits >= partList.adrenaline.sprint.hits) { e.hits = 0; e.sprintTill = now + partList.adrenaline.sprint.time; }
  }
  if (e.has("flame")) burn(o, amount * fitOf(e) * partList.flame.burn.part, partList.flame.burn.time, now);
  if (e.has("water")) addFrost(o, amount * fitOf(e) / (o.t.health * partList.water.freeze.need), now);
  if (e.has("frost")) cool(o, partList.frost.chill, now);
  if (e.has("fang")) {
    const { drink, drain } = partList.fang;
    burn(o, amount * drain.part, drain.time, now);
    e.hp = Math.min(e.t.health, e.hp + amount * (1 + drain.part) * drink);
  } else if (e.has("leech")) e.hp = Math.min(e.t.health, e.hp + amount * partList.leech.drink * mendOf(e, now));
  if (e.has("venom")) {
    const k = partList.venom.poison;
    for (let i = 1; i <= k.time / k.every; i++) o.venom.push({ at: now + i * k.every, damage: amount * k.part * k.every / k.time });
  }
}

// The attack of a ship (ascend.js) for one step. angle: where its player aims now
function shipAttack(e, o, d, angle, now, shoot) {
  if (now < e.casedTill) { e.fuel = 1; return; } // it gathers in the ice
  if (now < e.airTill) return; // no attacks while flying
  const s = e.ship, gain = e.c.rate / e.t.rate / (now < e.numbTill ? 1.25 : 1);
  const line = (a) => { const x = o.x - e.x, y = o.y - e.y; return { along: x * Math.cos(a) + y * Math.sin(a), aside: Math.abs(x * Math.sin(a) - y * Math.cos(a)) }; };
  if (s.jet) {
    const k = s.jet;
    // Passive skills of an Ascendant (passives.js). The Furnace is never left to cool on purpose, so careful players do better than this
    if (e.ashTill && now >= e.ashTill) { const b = skillList.ashen.back; e.ashTill = 0; e.fuel = Math.min(1, e.fuel + b.fuel); e.hp = Math.min(e.t.health, e.hp + b.health * mendOf(e, now)); if (!e.on && d < e.c.range) e.on = true; }
    if (e.gift === "kiln") {
      const h = skillList.kiln.heat;
      if (now - e.kilnAt > h.keep) e.kiln = Math.max(0, e.kiln - DT / h.cool);
    }
    if (e.on) { e.fuel -= DT / k.on; if (e.fuel <= 0) { e.fuel = 0; e.on = false; } } else { e.fuel = Math.min(1, e.fuel + DT * gain / k.rest); if (e.fuel === 1 && d < e.c.range + o.c.radius) { e.on = true; if (e.gift === "forge" && e.glass === 1) e.gone = true; } }
    if (e.gift === "forge" && e.gone && !e.on) { e.gone = false; e.glass = 0; }
    e.soak = Math.max(0, e.soak - 0.7 * DT);
    if (k.cone && e.on && now >= e.beatAt) { // Furnace
      e.shotAt = now;
      e.grown = Math.min(1, e.grown + 0.12 / k.grow);
      const { along, aside } = line(angle);
      e.beatAt = now + 0.12;
      if (d < e.c.range * e.grown + o.c.radius && Math.abs(Math.atan2(aside, along)) < k.cone + Math.asin(Math.min(1, o.c.radius / d))) hurt(o, e.t.damage * gain * (e.gone && e.gift === "forge" ? 1 + skillList.forge.glass.gain : 1), now, e);
    }
    if (k.cone) { if (!e.on) e.grown = 0; return; }
    if (!e.on) { e.grown = 0; e.heat = Math.max(0, e.heat - DT / (k.cold || 1)); return; }
    e.shotAt = now;
    e.grown = Math.min(1, e.grown + DT / k.grow);
    const { along, aside } = line(angle), hits = along > 0 && along - o.c.radius < e.c.range * e.grown && aside < o.c.radius + k.wide;
    if (k.heat) e.heat = clamp(e.heat + (hits ? DT / k.warm : -DT / k.cold), 0, 1);
    if (!hits) return;
    if (k.push) {
      e.soak += 1.7 * DT;
      const pace = k.push * (1 - (1 - k.least) * Math.min(1, e.soak / k.tired));
      o.x = clamp(o.x + Math.cos(angle) * pace * DT, -ARENA, ARENA); o.y = clamp(o.y + Math.sin(angle) * pace * DT, -ARENA, ARENA);
    }
    if (now < e.beatAt) return;
    e.beatAt = now + 0.12;
    const amount = e.t.damage * gain * (k.heat ? k.heat[0] + (k.heat[1] - k.heat[0]) * e.heat : 1) * (1 + skillList.kiln.heat.gain * e.kiln);
    hurt(o, amount, now, e);
    if (e.gift === "lock") { o.dampTill = now + skillList.lock.bind.chill; o.lockTill = now + skillList.lock.bind.hold; }
    if (e.gift === "ashen") { burn(o, amount * skillList.ashen.burn.part, skillList.ashen.burn.time, now); e.ashTill = now + skillList.ashen.burn.time; }
    if (e.gift === "kiln") { e.kilnAt = now; if ((e.kiln += 0.12 / skillList.kiln.heat.fill) >= 1) { e.kiln = 0; e.hp = Math.max(1, e.hp - skillList.kiln.heat.burst); } }
    return;
  }
  const load = e.t.rate * s.charge.load; // the first part of `fire` is the rest after an attack, the last part the charge
  e.fire -= DT / (now < e.numbTill ? 1.25 : 1) * (e.gift === "slip" && e.fire < load ? 1 + skillList.slip.wind.gain * Math.min(1, Math.hypot(e.vx, e.vy) / e.c.speed) : e.quick && e.fire < load ? skillList.rack.spears.pace : 1);
  // The Arbalest is drawn further when that saves a whole hit, which people see from the health bar, in DRAW of all such shots (a guess)
  if (e.gift === "arbalest" && e.fire <= 0 && e.drawn < 1 && e.willDraw && Math.ceil(o.hp / (e.t.damage * (1 + skillList.arbalest.draw.gain))) < Math.ceil(o.hp / e.t.damage)) { e.drawn = Math.min(1, e.drawn + DT / skillList.arbalest.draw.time); return; }
  if (s.rift && e.fire <= 0 && d < e.c.range + o.c.radius) {
    const k = s.rift, count = Math.floor((e.c.range - k.first) / k.apart) + 1, done = {}, again = {};
    e.fire = e.t.rate;
    e.shotAt = now;
    for (let i = 0; i < count; i++) { const far = k.first + i * k.apart, part = i / (count - 1); const q = { at: now + 0.1 + far / e.c.pellet, x: e.x + Math.cos(angle) * far, y: e.y + Math.sin(angle) * far, size: k.small + (k.large - k.small) * part, damage: e.t.damage * (k.near + (k.far - k.near) * part), done }; e.slabs.push(q);
      if (e.gift === "aftershock") { const g = skillList.aftershock.again; e.slabs.push({ ...q, at: q.at + g.wait, size: q.size * g.size, damage: q.damage * g.part, done: again }); } }
  }
  if (s.strike && e.fire <= 0 && d < reachOf(e) * (s.strike.near ? 0.9 : 1) + o.c.radius) shipStrike(e, o, d, angle, now, shoot, s.strike);
  e.slabs = e.slabs.filter((q) => {
    if (now < q.at) return true;
    const away = Math.hypot(o.x - q.x, o.y - q.y) || 1;
    if (!q.done.hit && (q.stuck || (q.fits ? q.fits() : away < q.size + o.c.radius))) {
      q.done.hit = true;
      hurt(o, q.damage * lessLater(q.met), now, e);
      struckFoe(e, q.met, now);
      if (e.gift === "tidal" && !e.gone) e.glass = Math.max(0, e.glass - skillList.tidal.glass.fill);
      if (q.frost) addFrost(o, q.damage * q.frost / (o.t.health * partList.water.freeze.need), now);
      if (q.throws) {
        const [x, y] = q.way ? q.way() : q.x === e.x ? [(o.x - e.x) / d, (o.y - e.y) / d] : [(o.x - q.x) / away, (o.y - q.y) / away];
        throwAway(o, x, y, q.throws, now);
      }
    }
    return false;
  });
  if (s.bolt && e.fire <= 0 && d < e.c.range + o.c.radius) { // always waits for the full charge
    e.fire = e.t.rate;
    e.shotAt = now;
    const { along, aside } = line(angle);
    if (along > 0 && aside < o.c.radius + s.bolt.wide) {
      const k = skillList.coil.rings, strong = e.gift === "coil" && e.rings >= k.full && now - e.ringAt < k.keep;
      hurt(o, e.t.damage * (strong ? 1 + k.gain : 1), now, e);
      e.rings = strong ? 0 : now - e.ringAt < k.keep ? e.rings + 1 : 1;
      e.ringAt = now;
    }
  }
}

// How fast the attack of a ship reaches somebody, for leading the aim. Pieces start fast and slow down (easeOut in strikes.js)
function strikePace({ c, gift, ship: { strike: k } }) {
  if (gift === "slug") return skillList.slug.block.pace;
  if (k?.kind === "wave") return (c.range - 40) / k.time;
  if (k?.kind === "boulder") return 1.5 * (c.range - 46) / k.time;
  if (k?.kind === "swarm") return 1.9 * c.range / k.time;
  if (k?.kind === "cluster") return 1.9 * c.range / k.fly;
  return c.pellet;
}
// Thrown at once, and tired by it, as throwAway in strikes.js
function throwAway(o, dx, dy, units, now) {
  const worn = Math.max(0, (o.thrown || 0) - (now - (o.thrownAt || 0)) * 70), far = units * Math.max(0.3, 1 - worn / 300);
  o.thrown = worn + far;
  o.thrownAt = now;
  o.x = clamp(o.x + dx * far, -ARENA, ARENA); o.y = clamp(o.y + dy * far, -ARENA, ARENA);
}
// The attacks of strikes.js, as things that happen at a time and a place. Charges are always full
function shipStrike(e, o, d, angle, now, shoot, k) {
  const dx = Math.cos(angle), dy = Math.sin(angle), damage = e.t.damage, x0 = e.x, y0 = e.y, range = e.c.range;
  e.fire = e.t.rate;
  e.shotAt = now;
  const strong = 1 + skillList.arbalest.draw.gain * e.drawn;
  e.quick = false; e.drawn = 0; e.willDraw = random() < DRAW;
  const from = () => { const x = o.x - x0, y = o.y - y0; return { along: x * dx + y * dy, aside: Math.abs(x * dy - y * dx), far: Math.hypot(x, y) || 1 }; };
  const inFan = (cone) => () => { const { along, aside, far } = from(); return far < range + o.c.radius && Math.abs(Math.atan2(aside, along)) < cone + Math.asin(Math.min(1, o.c.radius / far)); };
  const met = { count: 0, full: k.full };
  const add = (after, q) => e.slabs.push({ at: now + after, x: x0, y: y0, damage, done: {}, met, ...q });
  if (k.kind === "comet" || k.kind === "lance") shoot(e, angle, { damage: damage * strong * (k.kind === "comet" ? 1 + k.trail : 1), speed: e.c.pellet, range, wide: k.wide, chills: k.frost, throws: k.throws, burn: e.gift === "longburn", spear: k.kind === "lance" }, 46);
  if (e.gift === "slug") { const b = skillList.slug.block; shoot(e, angle, { damage: damage * b.part, speed: b.pace, range: b.reach, wide: b.wide, throws: b.throws, met }, 46); }
  else if (k.kind === "swarm") for (let i = 0; i < e.c.pellets; i++) shoot(e, angle + (random() * 2 - 1) * k.cone, { damage, speed: 1.9 * range / k.time, throws: k.throws, range: range * (k.near + (1 - k.near) * random()), wide: k.size * 0.6, met }, 40);
  if (k.kind === "fangs") {
    const done = {}, fan = inFan(k.cone);
    for (let i = 0; i < k.rows; i++) { const far = k.first + (range - k.first) * i / (k.rows - 1); add(k.wait + i * k.apart, { done, frost: k.frost * (e.gift === "undertow" ? skillList.undertow.drag.frost : 1), ...(e.gift === "undertow" && { throws: 1, way: () => { const { drag } = skillList.undertow, x = x0 - o.x, y = y0 - o.y, far = Math.hypot(x, y) || 1, u = clamp(far - drag.gap, 0, drag.pull); return [x / far * u, y / far * u]; } }), fits: () => fan() && Math.abs(from().far - far) < k.deep + o.c.radius }); }
  }
  if (k.kind === "cluster") {
    const m = skillList.fusion.melt, bits = Array.from({ length: e.c.pellets }, (_, i) => {
      const a = angle + (random() * 2 - 1) * k.cone, far = range * (0.5 + 0.5 * random()), x = o.x - x0, y = o.y - y0, along = x * Math.cos(a) + y * Math.sin(a);
      return { after: k.fuse + i * k.apart, x: x0 + Math.cos(a) * far, y: y0 + Math.sin(a) * far, size: k.size, stuck: along > 0 && along < far + o.c.radius && Math.abs(x * Math.sin(a) - y * Math.cos(a)) < o.c.radius + 5 };
    });
    const n = bits.filter((b) => b.stuck).length, melts = e.gift === "fusion" && n >= m.least;
    if (melts) { met.count = n; add(k.fuse + m.wait, { stuck: true, met: { told: false }, damage: damage * (Math.min(n, k.full) + 0.25 * Math.max(0, n - k.full)) * (1 + m.gain) }); }
    for (const { after, ...b } of bits) if (!melts || !b.stuck) add(after, b);
  }
  if (k.kind === "wave" || k.kind === "boulder") {
    // The rock throws to its side, the water along its way
    const way = () => { if (k.kind === "wave") return [dx, dy]; const m = (o.y - y0) * dx - (o.x - x0) * dy < 0 ? -1 : 1; return [dx * 0.5 - dy * m * 0.87, dy * 0.5 + dx * m * 0.87]; };
    const wide = k.kind === "wave" ? k.half : k.wide * 0.8, done = {};
    for (let i = 0; i <= 14; i++) { const far = 45 + (range - 45) * i / 14; add(k.time * (k.kind === "wave" ? i / 14 : 1 - (1 - i / 14) ** (1 / 1.7)), { done, way, throws: k.throws || (1 - i / 14) * 200, fits: () => { const { along, aside } = from(); return aside < wide + o.c.radius && Math.abs(along - far) < 26 + o.c.radius; } }); }
  }
  if (k.kind === "obelisk") {
    const x = x0 + dx * d + o.vx * 0.3, y = y0 + dy * d + o.vy * 0.3, n = skillList.triple.needles, done = {}, triple = e.gift === "triple";
    add(k.wait, { x, y, size: k.size, throws: k.throws, done, damage: damage * (triple ? n.great : 1) });
    if (triple) for (const m of [-1, 1]) add(k.wait, { x: x - dy * n.aside * m, y: y + dx * n.aside * m, size: n.size, throws: k.throws * n.scale, done, damage: damage * n.part });
  } // people lead a little over half of the way
  if (k.kind === "clap") add(k.wait + k.time * d / range * 0.6, { throws: k.throws, fits: inFan(k.cone) });
  if (k.kind === "line") {
    const done = {}, fits = () => { const { along, aside } = from(); return along > 0 && aside < k.wide + o.c.radius; }, { time, part } = skillList.afterglow.glow;
    add(0, { done, fits });
    if (e.gift === "afterglow") for (let at = 0.1; at < time; at += DT) add(at, { done, fits, damage: damage * part });
    const pace = Math.hypot(e.vx, e.vy);
    if (e.gift === "jump" && pace > 40) { const far = skillList.jump.jets.leap; e.leap = { x: e.vx / pace * far * 12, y: e.vy / pace * far * 12 }; }
  }
  if (k.kind === "web") {
    const fits = inFan(k.cone), w = skillList.wire.hold;
    add(0, { damage: damage * e.c.pellets, fits });
    if (e.gift === "wire" && fits()) for (let i = 1; i <= w.beats; i++) add(i * w.time / w.beats, { met: { told: true }, damage: damage * w.part, fits: () => Math.hypot(o.x - e.x, o.y - e.y) < w.reach });
  }
}

// Returns 1 when a wins, 0 when b wins, 0.5 for a draw
function duel(buildA, buildB, skill) {
  const a = makeTank(buildA, skill, -START), b = makeTank(buildB, skill, START);
  const shots = [];
  const shoot = (e, angle, power, start) =>
    shots.push({ x: e.x + Math.cos(angle) * start, y: e.y + Math.sin(angle) * start, dx: Math.cos(angle), dy: Math.sin(angle), dist: start, from: e, ...power });
  for (let now = 0; now < LIMIT; now += DT) {
    for (const [e, o] of [[a, b], [b, a]]) {
      const dx = o.x - e.x, dy = o.y - e.y, d = Math.hypot(dx, dy) || 1;
      // Where to stand: a little over half of the range, a shotgun up close. People back away worse than they chase
      let want = e.t.range * 0.6;
      if (e.c.pellets > 1 || (e.ship && e.c.range < 300)) want = e.gift === "slug" ? 200 : 110;
      const rams = e.gift === "plough" && now >= e.ramAt && (frostOf(o, now) > 0.03 || now < o.heldTill);
      if (rams && d < 220) want = 0;
      if (e.has("spikes") && d < 220) want = 0; // rams only when already close
      if (now > e.turnAt) { e.side = random() < 0.5 ? 1 : -1; e.turnAt = now + 0.35 + random() * 0.7; }
      const toward = clamp((d - want) / 80, -RETREAT, 1), across = want ? 1 - 0.55 * Math.abs(toward) : clamp(d / 300, 0, 0.6);
      let mx = dx / d * toward - dy / d * across * e.side, my = dy / d * toward + dx / d * across * e.side;
      const len = Math.max(1, Math.hypot(mx, my));
      mx /= len; my /= len;
      if (e.gift === "bedrock" && d < e.t.range * 0.9 && now % 5 < HOLD * 5) mx = my = 0; // how much of a fight it stands is a guess
      if (mx || my) e.movedAt = now;
      if (now < e.heldTill || now < e.stunTill || now < e.casedTill) { mx = my = 0; e.vx = e.vy = 0; }
      {
        const grip = 1 - Math.exp(-15 * DT);
        const top = (now < e.airTill ? skillList.wings.flight.pace : 1) * e.t.speed * (1 + skillList.tail.wind.gain * e.tail) * (e.drawn ? 1 - skillList.arbalest.draw.slow : 1) * (now < e.galeTill ? 1 + skillList.windglass.gale.speed : 1) * (now < e.sprintTill ? partList.adrenaline.sprint.speed : 1) * (now < e.dragTill ? partList.gravity.pull.drag : 1) * (now < e.deepTill ? partList.blizzard.deep.slow : now < e.dampTill && now >= e.coldTill ? DAMP : now < e.coldTill ? 0.72 : 1 - partList.water.freeze.slow * frostOf(e, now)) * (e.has("boost") ? 1 + partList.boost.rush.gain * Math.min(1, now / partList.boost.rush.spool) : 1);
        if (e.has("fire") && now - (e.fires.at(-1)?.[2] ?? -9) > 0.05) e.fires.push([e.x, e.y, now]);
        e.vx += (mx * top - e.vx) * grip; e.vy += (my * top - e.vy) * grip;
      }
      if (e.leap) { const left = Math.exp(-12 * DT); e.x += e.leap.x * (1 - left) / 12; e.y += e.leap.y * (1 - left) / 12; e.leap.x *= left; e.leap.y *= left; }
      const pull = numberOf(o, "magnet", "pull");
      if (o.has("gravity") && d < pull.reach) e.dragTill = now + 0.1;
      if (o.has("magnet") && d < pull.reach && d > e.c.radius + o.c.radius) { e.x += dx / d * pull.speed * DT; e.y += dy / d * pull.speed * DT; }
      e.x = clamp(e.x + e.vx * DT, -ARENA, ARENA); e.y = clamp(e.y + e.vy * DT, -ARENA, ARENA);
      e.past.push([e.x, e.y, e.vx, e.vy]);
      if (e.past.length > 30) e.past.shift();

      // Aim: lead what was seen a moment ago, with an error that wanders
      const s = skills[skill];
      e.off += -e.off * 5 * DT + gauss() * s.error * Math.sqrt(10 * DT);
      const lead = (speed, late) => {
        const [px, py, vx, vy] = o.past[Math.max(0, o.past.length - 1 - Math.round(late / DT))] || [o.x, o.y, 0, 0];
        const t = d / speed + late;
        return Math.atan2(py + vy * t - e.y, px + vx * t - e.x);
      };
      // A frozen tank is much easier to hit than one that strafes. How much is an assumption, not a measurement
      const off = now > o.stunTill && (now < o.heldTill - partList.water.freeze.hold + s.delay || now > o.heldTill) ? e.off : e.off * 0.4;
      if (now - e.shotAt > 0.22) e.spread = Math.max(0, e.spread - 3.5 * DT);
      if (e.ship) shipAttack(e, o, d, lead(strikePace(e), s.delay) + off, now, shoot);
      else e.fire -= DT;
      if (!e.ship && e.fire <= 0 && d < e.t.range + o.c.radius) {
        e.fire += e.t.rate * (now < e.numbTill ? 1.25 : 1); e.fire = Math.max(e.fire, 0);
        const middle = lead(e.t.pellet, s.delay) + off + (random() * 2 - 1) * e.spread * 0.07;
        e.spread = Math.min(1, e.spread + e.c.spread);
        const gain = e.sly ? partList.ambush.sly : 1;
        e.sly = false;
        if (e.has("echo")) e.echoAt = now + partList.echo.echo.wait;
        for (let i = 0; i < e.c.pellets; i++) {
          const fan = e.c.pellets > 1 ? -e.c.cone + 2 * e.c.cone / (e.c.pellets - 1) * (i + (random() - 0.5) * 0.6) : 0;
          shoot(e, middle + fan, { damage: e.t.damage * gain, speed: e.t.pellet, range: e.t.range, main: true, volley: now }, e.c.muzzle);
        }
        if (e.has("rockets") && now > e.rocketAt) {
          const g = partList.rockets.gun;
          e.rocketAt = now + g.rate;
          shoot(e, middle, { damage: g.damage * e.gain, speed: g.pellet, range: g.range, splash: g.splash }, g.start);
        }
        e.shotAt = now;
        e.x -= dx / d * e.c.push; e.y -= dy / d * e.c.push; // recoil
        // Wind carries whoever moves away from where they aim. The pieces of a rock never hit the same tank, so
        // they are not simulated
        const away = -(mx * dx + my * dy) / d;
        if (e.has("air") && away > 0.1) {
          const k = partList.air.wind, push = k.speed * k.fade * e.t.rate * away;
          e.sx -= dx / d * push; e.sy -= dy / d * push;
          const f = Math.min(1, k.most / Math.hypot(e.sx, e.sy)); e.sx *= f; e.sy *= f;
        }
      }
      if (e.echoAt && now >= e.echoAt) {
        e.echoAt = 0;
        const middle = lead(e.t.pellet, s.delay) + off;
        for (let i = 0; i < e.c.pellets; i++) {
          shoot(e, middle - e.c.cone + 2 * e.c.cone / (e.c.pellets - 1) * i, { damage: e.t.damage * (e.has("shockwave") ? partList.shockwave.part : partList.echo.echo.part), speed: e.t.pellet, range: e.t.range, main: true, push: e.has("shockwave"), volley: now }, e.c.muzzle);
        }
      }
      if (e.has("quake") && now > e.quakeAt && d - o.c.radius < numberOf(e, "quake", "blast").size * 0.8) {
        e.quakeAt = now + partList.quake.blast.wait;
        blast(e, o, "quake", e.x, e.y, now);
      }
      if (e.has("icicles") && now > e.iceAt && d - o.c.radius < partList.icicles.flurry.near) {
        const k = partList.icicles.flurry, first = Math.atan2(dy, dx);
        e.iceAt = now + k.wait;
        for (let i = 0; i < k.count; i++) shoot(e, first + i * Math.PI * 2 / k.count, { damage: k.damage * e.gain, speed: k.speed, range: k.range, shard: true }, 20);
      }
      if (e.has("saw") && now - e.sawAt > partList.saw.blade.every && d < partList.saw.blade.reach + o.c.radius) {
        e.sawAt = now;
        hurt(o, partList.saw.blade.damage * e.gain, now, e);
      }
      if (e.has("coldfield") && d < numberOf(e, "coldfield", "field")) { cool(o, 0.25, now); o.numbTill = now + 0.25; if (e.has("blizzard") && d < partList.blizzard.deep.reach) o.deepTill = now + 0.25; }
      if (e.has("repair")) {
        if (e.hp >= e.t.health) e.charge += partList.repair.mend * DT / partList.core.store.part;
        e.hp = Math.min(e.t.health, e.hp + partList.repair.mend * e.t.health * mendOf(e, now) * DT);
      }
      // Bolts always arrive; only the way takes time
      const send = (damage, speed) => e.bolts.push({ at: now + d / speed, damage });
      if (e.has("core") && e.charge >= 1 && d < partList.core.store.range) { e.charge = 0; send(partList.core.store.damage * e.gain, partList.core.store.speed); }
      if (e.has("quad") && now > e.salvoAt && d < partList.quad.salvo.range) { const k = partList.quad.salvo; e.salvoAt = now + k.wait; for (let i = 0; i < k.count; i++) send(k.damage * e.gain, k.speed); }
      if (e.caught && now > e.caught.till) { send(Math.min(partList.truemirror.reflect.most, e.caught.amount), partList.truemirror.reflect.speed); e.caught = null; }
      e.bolts = e.bolts.filter((q) => { if (now < q.at) return true; hurt(o, q.damage, now, e); return false; });
      if (e.has("quills") && now > e.quillAt && d < partList.quills.barb.near) {
        const k = partList.quills.barb, middle = lead(k.speed, 0.05);
        e.quillAt = now + k.wait;
        for (let i = 0; i < k.count; i++) shoot(e, middle + (i / (k.count - 1) - 0.5) * 2 * k.cone, { damage: k.damage * e.gain, speed: k.speed, range: k.range, quill: true }, 20);
      }
      if (e.has("glacier")) {
        const k = partList.glacier.plates;
        e.crack = Math.max(0, e.crack - DT / k.wait);
        if (e.plates < k.count && now > e.plateAt) { e.plates++; e.plateAt = now + k.wait; }
      }
      if (e.has("phoenix") && now > e.featherAt && d - o.c.radius < partList.phoenix.feathers.near) {
        const k = partList.phoenix.feathers, middle = lead(k.speed, 0.05);
        e.featherAt = now + k.count * k.grow;
        for (let i = 0; i < k.count; i++) shoot(e, middle + ((i + 0.5) / k.count - 0.5) * 2 * k.cone, { damage: k.damage * awakenedFit(e.c, "phoenix") * e.gain, speed: k.speed, range: k.range, feather: true }, 24);
      }
      if (e.has("colossus")) {
        const k = partList.colossus.boulders;
        if (e.rocks < k.count && now > e.rockAt) { e.rocks++; e.rockAt = now + k.wait; }
        if (e.rocks && now > e.throwAt && d - o.c.radius < k.near) {
          if (e.rocks === k.count) e.rockAt = now + k.wait;
          e.rocks--;
          e.throwAt = now + k.apart;
          shoot(e, lead(k.speed, 0.05), { damage: k.damage * awakenedFit(e.c, "colossus") * e.gain, speed: k.speed, range: k.range, boulder: true, wide: k.wide }, 24);
        }
      }
      // Closing a ring around someone who moves works now and then. How often is an assumption
      if (e.has("ringfire") && now > e.ringAt && d < 160) { e.ringAt = now + 6; if (random() < 0.4) hurt(o, partList.ringfire.ring.damage * e.gain, now, e); }
      e.x += e.sx * DT; e.y += e.sy * DT; e.sx *= 1 - partList.air.wind.fade * DT; e.sy *= 1 - partList.air.wind.fade * DT;
      if (e.has("mines")) {
        const k = numberOf(e, "mines", "mine");
        if (now > e.mineAt) { e.mineAt = now + k.wait; e.mines.push([e.x, e.y, now]); if (e.mines.length > k.most) e.mines.shift(); }
        e.mines = e.mines.filter(([x, y, at]) => {
          if (now - at < k.arm || (Math.hypot(o.x - x, o.y - y) > k.near + o.c.radius && !(e.has("cluster") && now - at > k.life))) return true;
          blast(e, o, "mines", x, y, now);
          return false;
        });
      }
      if (e.has("fire")) {
        const k = partList.fire.burn;
        e.fires = e.fires.filter(([, , at]) => now - at < k.last);
        if (now - o.burntAt > k.every && e.fires.some(([x, y]) => Math.hypot(o.x - x, o.y - y) < o.c.radius + k.reach)) { o.burntAt = now; burn(o, k.damage * e.gain, k.time, now); }
      }
      if (e.venom.length) e.venom = e.venom.filter((v) => { if (now < v.at) return true; hurt(e, v.damage, now, o); return false; });
      if (e.has("turret")) {
        const g = partList.turret.gun;
        if (now > e.gunAt && d - o.c.radius < g.range - 10) {
          e.gunAt = now + g.rate;
          shoot(e, lead(g.pellet, 0.07), { damage: g.damage * e.gain, speed: g.pellet, range: g.range }, g.start);
        }
      }
      if (e.has("twin")) {
        const g = partList.turret.gun;
        if (now > e.gunAt2 && d - o.c.radius < g.range - 10) {
          e.gunAt2 = now + g.rate;
          shoot(e, lead(g.pellet, 0.07), { damage: g.damage * e.gain, speed: g.pellet, range: g.range }, g.start);
        }
      }
      // The gifts of the elements (gifts.js)
      if (e.extra === "stars" || e.extra === "rollers") {
        const k = skillList[e.extra].minion;
        e.minions = e.minions.map((at) => { if (now < at || d - o.c.radius > k.range || now < o.airTill) return at; e.rolling.push({ x: e.x, y: e.y, age: 0 }); return now + k.wait; });
        e.rolling = e.rolling.filter((f) => {
          const fx = o.x - f.x, fy = o.y - f.y, far = Math.hypot(fx, fy) || 1, step = Math.min(far, k.speed * DT);
          f.x += fx / far * step; f.y += fy / far * step; f.age += DT;
          if (now < o.airTill) return false;
          if (far - step > o.c.radius + 11) return f.age < k.life;
          hurt(o, k.damage * e.gain, now, e);
          if (k.burn) burn(o, k.damage * e.gain * k.burn, k.time, now);
          if (k.push) throwAway(o, fx / far, fy / far, k.push, now);
          return false;
        });
      }
      if (e.extra === "orb") {
        const k = skillList.orb.ball;
        if (e.pour) { e.hp = Math.min(e.t.health, e.hp + k.holds * e.t.health * mendOf(e, now) * DT / k.pours); e.orb -= DT / k.pours; if (e.orb <= 0 || e.hp >= e.t.health) e.pour = false; }
        else { e.orb = Math.min(1, e.orb + DT / k.fills); if (e.orb === 1 && e.hp <= e.t.health - 1 && now >= e.casedTill) e.pour = true; }
      }
      if (e.extra === "wings") { // flies as soon as it is hurt, not at the best moment: people can do better
        const k = skillList.wings.flight;
        if (d < e.c.range + 60 && now >= e.airTill) e.stock = Math.min(1, e.stock + DT / (e.t.rate * k.attacks));
        if (Math.min(e.stock, (now - e.flewAt) / k.wait) >= 1 && e.hp < 0.8 * e.t.health && now > e.heldTill && now > e.stunTill && now >= e.casedTill) { e.flewAt = now; e.airTill = now + k.time; e.stock = 0; }
      }
      if (e.has("drones")) {
        const k = partList.drones.drone;
        if (e.has("swarm") && e.drones.length < 4) e.drones.push(1.2, 2.5);
        e.drones = e.drones.map((at) => {
          if (now < at || d - o.c.radius > (e.has("swarm") ? partList.swarm.hive.range : k.range)) return at;
          e.flying.push({ x: e.x, y: e.y, age: 0 });
          return now + k.wait;
        });
        e.flying = e.flying.filter((f) => {
          const fx = o.x - f.x, fy = o.y - f.y, far = Math.hypot(fx, fy) || 1, step = Math.min(far, k.speed * DT);
          f.x += fx / far * step; f.y += fy / far * step; f.age += DT;
          if (far - step <= o.c.radius + 8) { hurt(o, k.damage * e.gain, now, e); return false; }
          return f.age < k.life;
        });
      }
      if (now - Math.max(e.hurtAt, e.shotAt) > (now < e.lockTill ? 3 + skillList.lock.bind.later : 3)) e.hp = Math.min(e.t.health, e.hp + e.t.regen * mendOf(e, now) * DT);
      if (e.tail && now - e.foeHitAt > skillList.tail.wind.keep) e.tail = 0;
      if (e.blocks && now - e.foeHitAt > skillList.rubble.blocks.keep) e.blocks = 0;
      if (e.glass && e.gift !== "forge") {
        const k = skillList[e.gift].glass;
        if (e.gone && k.wait ? now - e.brokeAt > k.wait : k.mend && now - e.hurtAt > k.mend) { e.glass = 0; e.gone = false; }
        else if (k.grow && !e.gone) e.glass = Math.max(0, e.glass - k.grow * DT);
      }
      if (e.casedTill && now >= e.casedTill) { // the ice breaks and throws whoever is near
        const k = skillList.cryo.ice;
        e.casedTill = 0;
        if (d < k.reach + o.c.radius) throwAway(o, (o.x - e.x) / d, (o.y - e.y) / d, k.push, now);
        if (d < k.reach + o.c.radius) o.dampTill = now + k.chill;
      }
      if (now - e.hurtAt > partList.shield.guardWait) e.guard = Math.min(1, e.guard + DT / partList.shield.fill);
    }
    // Crashing into each other
    const gap = Math.hypot(a.x - b.x, a.y - b.y) || 1, min = a.c.radius + b.c.radius;
    if (gap < min) {
      const p = (min - gap) / 2 / gap;
      const px = (a.x - b.x) * p, py = (a.y - b.y) * p;
      a.x += px; a.y += py; b.x -= px; b.y -= py;
    }
    if (gap < min + 3 && now - a.bumpAt > 0.5) {
      a.bumpAt = now;
      const soft = (e) => (e.has("spikes") ? partList.spikes.crash : 1);
      for (const [e, o] of [[a, b], [b, a]]) {
        const r = skillList.plough.ram, rams = e.gift === "plough" && now >= e.ramAt && (frostOf(o, now) > 0.03 || now < o.heldTill);
        if (!rams) { hurt(e, o.t.body * soft(e), now, o); continue; }
        e.ramAt = now + r.wait;
        hurt(o, r.damage, now, e);
        if (now >= o.heldTill) throwAway(o, (o.x - e.x) / gap, (o.y - e.y) / gap, r.push, now);
      }
    }
    for (let i = shots.length - 1; i >= 0; i--) {
      const p = shots[i], o = p.from === a ? b : a, step = Math.min(p.speed * DT, p.range - p.dist);
      if (p.main && p.from.has("mark")) { // the shot bends toward its target, as steer in aim.js
        const k = partList.mark.seek, x = o.x - p.x, y = o.y - p.y, ahead = x * p.dx + y * p.dy, aside = p.dx * y - p.dy * x;
        if (ahead > 0 && Math.abs(aside) < seekReach(ahead) + o.c.radius) {
          const turn = clamp(Math.atan2(aside, ahead), -k.turn * DT, k.turn * DT), cos = Math.cos(turn), sin = Math.sin(turn);
          [p.dx, p.dy] = [p.dx * cos - p.dy * sin, p.dx * sin + p.dy * cos];
        }
      }
      if (p.home) {
        const x = p.from.x - p.x, y = p.from.y - p.y, far = Math.hypot(x, y) || 1;
        if (far < 28) { shots.splice(i, 1); continue; }
        p.dx = x / far; p.dy = y / far;
      }
      if (o.has("tempest")) { // as bendShot in awaken.js
        const k = partList.tempest.veer, x = o.x - p.x, y = o.y - p.y, ahead = x * p.dx + y * p.dy, aside = p.dx * y - p.dy * x;
        if (Math.hypot(x, y) < k.reach && ahead > 0 && Math.abs(aside) < o.c.radius + 40) {
          const by = (aside >= 0 ? -1 : 1) * k.turn * awakenedFit(o.c, "tempest") * step, cos = Math.cos(by), sin = Math.sin(by);
          [p.dx, p.dy] = [p.dx * cos - p.dy * sin, p.dx * sin + p.dy * cos];
        }
      }
      const t = clamp((o.x - p.x) * p.dx + (o.y - p.y) * p.dy, 0, step);
      const hit = !p.done && Math.hypot(p.x + p.dx * t - o.x, p.y + p.dy * t - o.y) < o.c.radius + (p.wide || PELLET);
      p.x += p.dx * step; p.y += p.dy * step; p.dist += step;
      const over = p.dist >= p.range;
      // The great bubble also stops what would have missed, and only the bubble pays for it
      const caught = !hit && o.has("bigdome") && o.guard > 0.02 && !p.from.has("pierce") && Math.hypot(p.x - o.x, p.y - o.y) < partList.bigdome.dome && Math.abs((o.x - p.x) * p.dy - (o.y - p.y) * p.dx) > o.c.radius + PELLET;
      if (caught) { const before = o.hp; hurt(o, p.damage, now, p.from); o.hp = before; shots.splice(i, 1); continue; }
      if (hit) land(p, o, now, shots);
      if (hit && p.throws) throwAway(o, p.dx, p.dy, p.throws, now);
      if (hit && p.chills) addFrost(o, p.damage * p.chills / (o.t.health * partList.water.freeze.need), now);
      else if (over && p.splash) {
        const far = Math.hypot(o.x - p.x, o.y - p.y) - o.c.radius;
        if (far < p.splash) hurt(o, p.damage * (1 - 0.5 * Math.max(0, far) / p.splash), now, p.from);
      }
      if ((hit || over) && p.main && !p.home && p.from.has("boomerang")) { // flies home, past whoever it just struck
        const k = partList.boomerang.comeback;
        Object.assign(p, { home: true, main: false, back: true, done: hit, damage: p.damage * k.part, speed: p.speed * k.speed, dist: 0, range: 1800 });
        continue;
      }
      if (hit || over) shots.splice(i, 1);
    }
    if (a.hp <= 0 || b.hp <= 0) return a.hp > 0 ? 1 : b.hp > 0 ? 0 : 0.5;
  }
  return 0.5;
}

// ---------- What is compared ----------
// Only choices a player really has: parts and stats of the same class. How whole classes compare
// depends too much on how people move, so this tool gives no verdict on it.
const even = (n) => ({ power: n, tempo: n, armor: n, speed: n });
const partName = (cls, evo) => (formOf(classList[cls], evo).parts || []).map((id) => partList[id].name).join(" + ") || "No part";
// Stat points a tank has at each evolution, about evenly spent (pointsAt in progress.js)
const early = { power: 1, tempo: 1, armor: 0, speed: 0 };
const groups = []; // { title, builds, rivals }: each build meets the others of its group, and every rival
classList.forEach((c, cls) => {
  const make = (evo, ranks) => ({ cls, evo, ranks, name: partName(cls, evo) });
  const others = (list, ranks) => classList.flatMap((_, k) => (k === cls ? [] : list.map((evo) => ({ cls: k, evo, ranks }))));
  const first = [[0], [1]], second = [[0, 0], [0, 1], [1, 0], [1, 1]];
  groups.push({ title: `${c.name}, level ${EVOLVE_AT[0]}`, plain: make([], early), builds: first.map((e) => make(e, early)), rivals: others(first, early) });
  groups.push({ title: `${c.name}, level ${EVOLVE_AT[1]}`, plain: make([], even(2)), builds: second.map((e) => make(e, even(2))), rivals: others(second, even(2)) });
  // The four elements, each on the same middling build of its class
  const last = [0, 1, 2, 3].map((k) => [0, 1, k]);
  groups.push({ title: `${c.name}, level ${EVOLVE_AT[2]}`, plain: make([0, 1], even(4)), builds: last.map((e) => make(e, even(4))), rivals: others(last, even(4)) });
  // Final forms: each side against the other, and against itself without the last step
  const grown = [[0, 1, 2, 0], [1, 1, 2, 0]];
  groups.push({ title: `${c.name}, level ${EVOLVE_AT[3]}`, plain: null, builds: grown.map((e) => ({ ...make(e, even(5)), plain: make(e.slice(0, 3), even(5)) })), rivals: others(grown, even(5)) });
  // Master forms: each against the other, and against itself without it. More than two tanks, shapes and experience are not
  // simulated, so Railgun, Ricochet and most of Gravity well do not count here
  const mastered = second.map(([a, z]) => [a, z, 2, 0, 0]);
  groups.push({ title: `${c.name}, level ${EVOLVE_AT[4]}`, plain: null, builds: mastered.map((e) => ({ ...make(e, even(5)), name: partList[formOf(c, e).parts[4]].name, plain: make(e.slice(0, 4), even(5)) })), rivals: others(mastered, even(5)) });
  // Awakened elements: the same, on one build of each class without a choice that changes much
  const awake = [0, 1, 2, 3].map((k) => [0, 1, k, 0, 0, 0]);
  groups.push({ title: `${c.name}, level ${EVOLVE_AT[5]}`, plain: null, builds: awake.map((e) => ({ ...make(e, even(5)), name: partList[formOf(c, e).parts[5]].name, plain: make(e.slice(0, 5), even(5)) })), rivals: others(awake, even(5)) });
  groups.push({ title: `${c.name}, six points in one stat`, plain: make([], {}),
    builds: statList.map((s) => ({ cls, evo: [], ranks: { [s.id]: 6 }, name: s.name })),
    rivals: classList.flatMap((_, k) => (k === cls ? [] : [{ cls: k, evo: [], ranks: { power: 2, tempo: 2, armor: 1, speed: 1 } }])) });
});
// Ships against tanks. A new ship should beat a tank of level 15 half of the time, and pass a full one near its own level 40.
// siblings: the other ships. plain: a full tank of every class. field: tanks of level 30, or of 15 for a new ship
const full = classList.flatMap((_, cls) => [[0, 1, 0, 0, 0, 0], [1, 0, 1, 0, 0, 0], [0, 0, 2, 0, 0, 0], [1, 1, 3, 0, 0, 0]].map((evo) => ({ cls, evo, ranks: { power: 6, tempo: 6, armor: 6, speed: 5 } })));
const young = classList.flatMap((_, cls) => [0, 1, 2, 3].map((k) => ({ cls, evo: [k & 1, k >> 1, k], ranks: { power: 4, tempo: 4, armor: 4, speed: 3 } })));
const younger = classList.flatMap((_, cls) => [[0, 0], [0, 1], [1, 0], [1, 1]].map((evo) => ({ cls, evo, ranks: { power: 2, tempo: 2, armor: 2, speed: 1 } })));
for (const [level, ranks] of [[1, {}], [40, even(5)], [100, { power: 6, tempo: 6, armor: 6, speed: 5 }]]) {
  classList.forEach((c, cls) => groups.push({ title: `Ships of a ${c.name}, their level ${level}`, plain: null, builds: shipList.map((s, ship) => ({ cls, ship, ranks, name: s.arms[cls].attack, plain: full })), rivals: level > 1 ? young : younger }));
}
// All sixteen against each other, and against full tanks
for (const [level, ranks] of [[1, {}], [40, even(5)], [100, { power: 6, tempo: 6, armor: 6, speed: 5 }]]) groups.push({ title: `Sixteen ships, their level ${level}`, plain: null, rivals: level > 1 ? young : younger,
  builds: classList.flatMap((_, cls) => shipList.map((s, ship) => ({ cls, ship, ranks, name: s.arms[cls].attack, plain: full }))) });
// The passive skills of level 15. plain: the same Ascendant without one
for (const [level, ranks] of [[15, { power: 2, tempo: 2, armor: 2, speed: 1 }], [40, even(5)], [100, { power: 6, tempo: 6, armor: 6, speed: 5 }]]) shipList.forEach((s, ship) => s.arms.forEach((arm, cls) => arm.skills[0] && groups.push({
  title: `Skills of ${arm.name}, its level ${level}`, plain: [{ cls, ship, ranks }], rivals: level > 15 ? full : young, builds: [...(process.env.BARE ? [undefined] : []), ...arm.skills[0]].map((skill) => ({ cls, ship, ranks, skill, name: skillList[skill]?.name || "No skill" })) })));
// The gifts of the elements, on every Ascendant without another skill
for (const [level, ranks] of [[30, { power: 4, tempo: 4, armor: 4, speed: 3 }], [100, { power: 6, tempo: 6, armor: 6, speed: 5 }]]) shipList.forEach((s, ship) => s.arms.forEach((arm, cls) => groups.push({
  title: `Gift of ${arm.name}, its level ${level}`, plain: [{ cls, ship, ranks }], rivals: level > 30 ? full : [...young, ...full], builds: [undefined, arm.skills[1][0]].map((extra) => ({ cls, ship, ranks, extra, name: skillList[extra]?.name || "No gift" })) })));
if (ONLY) groups.splice(0, groups.length, ...groups.filter((g) => g.title.includes(ONLY)));
const conditions = Object.keys(skills).flatMap((skill) => [0.3, 1].map((retreat) => ({ skill, retreat })));

const rate = (a, list, skill, count) => {
  let won = 0;
  // Every second duel with the sides swapped: whoever moves first in a frame has a small advantage
  for (const b of list) for (let n = 0; n < count; n++) won += n % 2 ? 1 - duel(b, a, skill) : duel(a, b, skill);
  return 100 * won / (list.length * count);
};

if (!isMainThread) {
  RETREAT = workerData.retreat;
  parentPort.postMessage(groups.map(({ builds, plain, rivals }) => builds.map((b) => [
    rate(b, builds.filter((o) => o !== b), workerData.skill, DUELS),
    rate(b, [b.plain || plain].flat(), workerData.skill, Array.isArray(b.plain) ? Math.ceil(DUELS / 4) : DUELS),
    rate(b, rivals, workerData.skill, Math.ceil(DUELS / 4)),
  ])));
} else {
  // One worker for each kind of player: three skill levels, and two ways of backing away
  Promise.all(conditions.map((workerData) => new Promise((done, fail) =>
    new Worker(__filename, { workerData, argv: [String(DUELS), ONLY] }).on("message", done).on("error", fail)))).then((results) => {
    const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;
    console.log("Percent of duels won, averaged over " + conditions.length + " kinds of players (lowest to highest in brackets)");
    console.log("siblings: the other choices of that group. plain: the same class without it. field: the other classes");
    groups.forEach((g, i) => {
      console.log("\n" + g.title.padEnd(34) + "siblings".padEnd(16) + "plain".padEnd(16) + "field");
      g.builds.forEach((b, k) => console.log("  " + b.name.padEnd(32) + [0, 1, 2].map((m) => {
        const all = results.map((r) => r[i][k][m]);
        return (mean(all).toFixed(0).padStart(3) + ` (${Math.min(...all).toFixed(0)} to ${Math.max(...all).toFixed(0)})`).padEnd(16);
      }).join("")));
    });
  });
}
