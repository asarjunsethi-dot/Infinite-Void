// The skills of the Shotguns among the Ascendants. Their numbers are in skillList and their parts in shotgunParts (ships.js), their pictures
// in strikeArt (strikes.js).
//   fusion (Fusion)           splinters in the same enemy melt into one blast (`melts` of a cluster)
//   reactive (Reactive Plates) a hard hit sets off the plate it lands on. Which are gone is in the state (`pl`, one bit for each)
//   undertow (Undertow)       the fangs drag whoever they strike toward the shooter
//   plough (Ice Ram)          a crash into a chilled enemy hurts and throws them. Told in the state: `ra` while it is used up, `rt` whom it met
//   slug (Slug)               a full charge is one block (kind slug in strikes.js)
//   rubble (Rubble Armor)     attacks that hit add blocks, which swallow damage (`rb` in the state)
//   wire (Live Wire)          the nearest enemy struck stays on the wire (`wire` of a web)
//   tail (Tailwind)           webs that hit make you faster (`tw` in the state)
//
// Attacks are worked out by every game from their message, as always. Plates, blocks and wind are told by their owner. When a plate goes off or
// the bow meets somebody, the game of whoever is hurt decides, and believes it no more often than it can be.
// Of a tank: panels (when each is back: front, right, back, left), panelsGone (their bits in the last message), ramAt, ramOn, rubble and tail
// (how many), rubbleAt, tailAt, rubbleShown and tailShown (what is drawn), wiredAt

function freshShotgun(e) {
  e.panels = [0, 0, 0, 0];
  e.panelsGone = null; // null until the first message, so nothing goes off for whoever comes later
  e.ramAt = e.rubbleAt = e.tailAt = e.wiredAt = -99;
  e.ramUsed = null;
  e.ramOn = null;
  e.rubble = e.tail = e.rubbleShown = e.tailShown = 0;
}
freshShotgun(player);

const flares = []; // { kind, at, time, x, y, ... }: short pictures (flare in strikeArt)
const flash = (kind, seconds, more) => { flares.push({ kind, at: time, time: seconds, seed: Math.random() * 99, ...more }); if (flares.length > 60) flares.shift(); };

// ---------- What an attack does when it hits ----------
// Called for everyone it hurts (landStrike in strikes.js), counts once for each attack
function struckFoe(f, t) {
  if (f.told || !isFoe(t) || !canReach(f.e, t)) return;
  f.told = true;
  const { e } = f, mine = e === player;
  if (hasSkill(e, "rubble")) {
    if (mine) { player.rubble = Math.min(skillList.rubble.blocks.most, player.rubble + 1); player.rubbleAt = time; sendStateNow(); }
    flash("stones", 0.5, { e, x: t.x, y: t.y });
  }
  if (mine && hasSkill(e, "tail")) { player.tail = Math.min(skillList.tail.wind.most, player.tail + 1); player.tailAt = time; sendStateNow(); }
}

function meltTogether(f) {
  const k = skillList.fusion.melt;
  if (!f.melts && f.age >= f.k.fuse) {
    const met = f.met ||= new Map(), here = everyone();
    f.melts = [];
    for (const t of new Set(f.bits.map((b) => b.on))) {
      const bits = f.bits.filter((b) => b.on === t && !b.gone);
      if (!t || t.dead || !here.includes(t) || bits.length < k.least) continue;
      for (const b of bits) b.gone = -9; // they are part of the blast now
      met.set(t, (met.get(t) || 0) + bits.length); // the others count as later ones
      f.melts.push({ t, bits, x: t.x, y: t.y });
    }
  }
  for (const m of f.melts || []) {
    const { t } = m;
    if (m.gone !== undefined) continue;
    if (!t.dead) { m.x = t.x; m.y = t.y; }
    if (f.age < f.k.fuse + k.wait) continue;
    m.gone = f.age;
    const n = m.bits.length, full = Math.min(n, f.k.full), amount = f.damage * (full + 0.25 * (n - full)) * (1 + k.gain);
    playSound("boom", m.x, m.y);
    if (nearCamera(m.x, m.y, 0)) effects.shake = Math.max(effects.shake, 2.5);
    if (!t.dead) shipHit(f.e, t, amount, ...awayFrom(f.x, f.y, t, f));
    for (const o of around(f, m.x, m.y, k.size)) if (o !== t) shipHit(f.e, o, amount * k.around, ...awayFrom(m.x, m.y, o, f));
  }
}

function dragCloser(f, t) {
  if (!isFoe(t) || !canReach(f.e, t)) return;
  const k = skillList.undertow.drag, x = f.x - t.x, y = f.y - t.y, far = Math.hypot(x, y) || 1;
  throwAway(f, t, x / far, y / far, Math.max(0, Math.min(k.pull, far - k.gap)));
  flash("drag", 0.5, { e: f.e, x: t.x, y: t.y });
}

// True once the wire is gone. Both ends move, so it is measured anew all the time
function holdWire(f) {
  const { time: long, beats, part, reach } = skillList.wire.hold, { e, wire: t } = f;
  if (f.snap === undefined) {
    const x = t.x - e.x, y = t.y - e.y, far = Math.hypot(x, y) || 1;
    if (t.dead || e.dead || far > reach || !canReach(e, t) || !inSight(e.x, e.y, t)) f.snap = f.age;
    else {
      e.wiredAt = time;
      while ((f.beats || 0) < beats && f.age >= ((f.beats || 0) + 1) * long / beats && !t.dead) {
        f.beats = (f.beats || 0) + 1;
        shipHit(e, t, f.damage * part, x / far, y / far, true);
        playSound("zap", t.x, t.y);
      }
      if (f.beats >= beats) f.snap = f.age;
    }
  }
  return f.snap !== undefined && f.age > f.snap + 0.16;
}

// ---------- What happens to you ----------
// How much of a hit gets past plates and blocks (hurtLocal in combat.js). (dx, dy) is the way the hit was going
function platesTake(amount, dx, dy) {
  if (hasSkill(player, "reactive") && amount >= skillList.reactive.plate.from && (dx || dy)) {
    const k = skillList.reactive.plate, side = (Math.round(angleGap(Math.atan2(-dy, -dx), player.angle) / (Math.PI / 2)) + 4) % 4;
    if (time >= player.panels[side]) {
      player.panels[side] = time + k.back;
      plateBlows(player, side, player.angle, true);
      amount *= 1 - k.less;
    }
  }
  if (player.rubble && hasSkill(player, "rubble") && amount >= skillList.rubble.blocks.from) {
    player.rubble--;
    amount = Math.max(0, amount - skillList.rubble.blocks.takes);
    blockBreaks(player);
  }
  return amount;
}
function blockBreaks(e) {
  playSound("split", ...(e === player ? [] : [e.x, e.y]));
  flash("rubble", 0.55, { x: e.x - Math.cos(e.angle) * 20, y: e.y - Math.sin(e.angle) * 20 });
}
function plateBlows(e, side, angle, hurts) {
  const k = skillList.reactive.plate, a = angle + side * Math.PI / 2;
  playSound("pop", ...(e === player ? [] : [e.x, e.y]));
  flash("plate", 0.55, { x: e.x + Math.cos(a) * 34, y: e.y + Math.sin(a) * 34, a });
  if (!hurts) return;
  for (const t of nearFoes(e, k.reach)) {
    if (t.kind || !canReach(e, t) || !inFan(e.x, e.y, a, k.cone, t) || !inSight(e.x, e.y, t)) continue;
    const x = t.x - e.x, y = t.y - e.y, d = Math.hypot(x, y) || 1;
    throwAway({ e }, t, x / d, y / d, k.push);
    shipHit(e, t, k.damage, x / d, y / d);
  }
}

// ---------- Ice Ram ----------
const ramReady = (e) => time - e.ramAt > skillList.plough.ram.wait;
const chilled = (t) => frostOf(t) > 0.03 || icedNow(t);
// You pressed against t (updateCrashes in combat.js). True when the bow took the crash
function ramCrash(t) {
  if (!hasSkill(player, "plough") || !ramReady(player) || !chilled(t) || !canReach(player, t)) return false;
  player.ramAt = time;
  player.ramOn = nameOfTarget(t);
  ramInto(player, t);
  sendStateNow();
  return true;
}
function ramInto(e, t) {
  const k = skillList.plough.ram, x = t.x - e.x, y = t.y - e.y, d = Math.hypot(x, y) || 1;
  playSound("shards", ...(e === player || t === player ? [] : [t.x, t.y]));
  flash("ram", 0.6, { x: t.x, y: t.y });
  if (t === player) e.bumpedAt = time; // instead of the crash, not on top of it
  throwAway({ e }, t, x / d, y / d, k.push);
  shipHit(e, t, k.damage, x / d, y / d);
}

// ---------- Tailwind ----------
const tailSpeed = (e) => (e.tail && hasSkill(e, "tail") ? 1 + skillList.tail.wind.gain * e.tail : 1);

// ---------- Messages ----------
const panelBits = (e) => e.panels.reduce((sum, at, i) => sum + (time < at ? 1 << i : 0), 0);
function shotgunNews() {
  if (hasSkill(player, "reactive")) return panelBits(player) ? { pl: panelBits(player) } : {};
  if (hasSkill(player, "plough")) return ramReady(player) ? {} : { ra: 1, ...(time - player.ramAt < 1 && { rt: player.ramOn }) };
  if (hasSkill(player, "rubble")) return player.rubble ? { rb: player.rubble } : {};
  if (hasSkill(player, "tail")) return player.tail ? { tw: player.tail } : {};
  return {};
}
function receiveShotgun(r, d) {
  if (r.ship === null || r.cls !== 3) return;
  const up = !d.d, fair = up && mayAttack(r);
  // Plates: those that were there a message ago went off now. What was gone when we first heard of them did so before
  const plate = skillList.reactive.plate, gone = up && hasSkill(r, "reactive") ? Math.floor(within(d.pl, 0, 15)) : 0;
  for (let i = 0; i < 4; i++) {
    const now = gone & (1 << i);
    if (now && r.panelsGone !== null && !(r.panelsGone & (1 << i)) && fair && allowed(r.id, "plate", 4 / (plate.back * 0.8), 8)) plateBlows(r, i, d.a, true);
    r.panels[i] = now ? (r.panelsGone & (1 << i) ? Math.max(r.panels[i], time + 0.3) : time + plate.back) : Math.min(r.panels[i], time);
  }
  r.panelsGone = gone;
  // The bow
  const ram = skillList.plough.ram, used = up && hasSkill(r, "plough") && d.ra === 1;
  if (used && r.ramUsed === false) {
    const t = typeof d.rt === "string" ? targetOf(d.rt) : null;
    r.ramAt = time;
    if (fair && isFoe(t) && t !== r && !t.dead && chilled(t) && Math.hypot(t.x - r.x, t.y - r.y) < r.radius + (t.radius || combat.radius) + 90 && canReach(r, t) && allowed(r.id, "ram", 1 / (ram.wait * 0.8), 2)) ramInto(r, t);
  }
  if (!used) r.ramAt = -99;
  r.ramUsed = used;
  const blocks = up && hasSkill(r, "rubble") ? Math.floor(within(d.rb, 0, skillList.rubble.blocks.most)) : 0;
  if (up && blocks < r.rubble && !r.hidden) blockBreaks(r);
  r.rubble = blocks;
  r.tail = up && hasSkill(r, "tail") ? Math.floor(within(d.tw, 0, skillList.tail.wind.most)) : 0;
}

// ---------- Every frame ----------
function updateShotguns(dt) {
  if (player.rubble && (player.dead || !hasSkill(player, "rubble") || time - player.rubbleAt > skillList.rubble.blocks.keep)) { player.rubble = 0; sendStateNow(); }
  if (player.tail && (player.dead || !hasSkill(player, "tail") || time - player.tailAt > skillList.tail.wind.keep)) { player.tail = 0; sendStateNow(); }
  for (const e of everyone()) if (e.panels) {
    // A block is there once its stones have arrived
    e.rubbleShown = e.rubble > e.rubbleShown ? Math.min(e.rubble, e.rubbleShown + 2.2 * dt) : Math.max(e.rubble, e.rubbleShown - 8 * dt);
    e.tailShown = e.tail > e.tailShown ? Math.min(e.tail, e.tailShown + 4 * dt) : Math.max(e.tail, e.tailShown - 6 * dt);
  }
  for (let i = flares.length - 1; i >= 0; i--) if (time - flares[i].at >= flares[i].time) flares.splice(i, 1);
}
function drawFlares() {
  strikeArt.on(ctx);
  for (const f of flares) if (nearCamera(f.x, f.y, 200)) strikeArt.flare[f.kind](f, (time - f.at) / f.time);
  for (const e of sailors()) if (e.tailShown > 0.05 && nearCamera(e.x, e.y, 120)) strikeArt.draught(e, e.tailShown);
}

// What the parts on the tank show (shotgunParts in ships.js)
function shotgunState(id, e) {
  const since = time - (e.castAt ?? -9), load = Math.max(e.load || 0, 1 - since / 0.35, 0);
  if (id === "fusion") return load;
  if (id === "slug") return Math.max(e.load || 0, 1 - since / 0.2, 0);
  if (id === "reactive") return (e.panels || [0, 0, 0, 0]).map((at) => within(1 - (at - time) / 0.35, 0, 1));
  if (id === "undertow") return easeOut(since / 0.18) * within(1 - (since - 0.45) / 0.5, 0, 1);
  if (id === "plough") return within((time - (e.ramAt ?? -99) - skillList.plough.ram.wait + 0.3) / 0.3, 0, 1);
  if (id === "rubble") return e.rubbleShown || 0;
  if (id === "tail") return e.tailShown || 0;
  return time - (e.wiredAt ?? -99) < 0.08 ? 1 : 0.35 * (e.load || 0); // wire
}
