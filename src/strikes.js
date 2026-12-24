// The attacks of the ships that are neither a stream nor Rift or Thunder: eleven kinds, and the pictures of Furnace. Everything is
// painted with the block tools of ships.js.
// ascend.js sends and checks them; here they move, meet somebody and are painted.
//
// A strike is { e: who, s: ship with its attack, k: its numbers, x, y, a: where it began, dx, dy, at, damage, q: charge, seed,
// done: whoever it has met }. Everything that looks random follows from the seed, which follows from the message, so every game
// sees the same stones and splinters. Each kind has step (true once it is over) and its pictures: floor below everything,
// items among the things that stand, sky above. The numbers are in shipList (ships.js):
//   wide or size: how near is a hit. time: seconds from the start to the end. wait: seconds before it begins
//   full: how many pieces of one attack hurt the same one fully
//   throws: units whoever it meets is thrown, tired and least: as for the pump

const strikes = [];
const strikeRandom = (f, i) => { const v = Math.sin((f.seed + i) * 127.1 + 11.7) * 43758.5; return v - Math.floor(v); };
const easeOut = (u) => 1 - (1 - within(u, 0, 1)) ** 3;

function beginStrike(e, d, damage, q, struck) {
  const s = shipOf(e), k = s.strike;
  e.castAt = time;
  e.castFull = q > 0.99;
  if (e.castFull && hasSkill(e, "slug")) { const { block } = skillList.slug; addStrike(e, s, block, d, damage * block.part, q, [], block.reach); return; }
  addStrike(e, s, k, d, damage, q, struck, s.form.range);
  if (e.castFull && hasSkill(e, "backblast")) { const back = skillList.backblast.blast; addStrike(e, s, back, { ...d, a: d.a + Math.PI }, damage * back.part, q, [], back.reach); }
}
function addStrike(e, s, k, d, damage, q, struck, range) {
  const seed = Math.abs(Math.round(d.x * 7 + d.y * 13 + d.a * 1000)) % 997;
  const f = { e, s, k, skill: skillOf(e), x: d.x, y: d.y, a: d.a, dx: Math.cos(d.a), dy: Math.sin(d.a), at: time, age: 0, damage, q, seed, done: new Set(), range };
  f.end = wallAhead(f.x, f.y, f.dx, f.dy, f.range, k.kind === "obelisk"); // what flies or rolls ends at the wall
  strikeKinds[k.kind].begin?.(f, d, struck);
  strikes.push(f);
  playSound(strikeKinds[k.kind].sound, ...(e === player ? [] : [d.x, d.y]));
}
// How far something flies: to the wall, or to a Standing Stone. below: it comes out of the floor, so no stone is in its way
function wallAhead(x, y, dx, dy, range, below) {
  if (dx) range = Math.min(range, (Math.sign(dx) * HALF - x) / dx);
  if (dy) range = Math.min(range, (Math.sign(dy) * HALF - y) / dy);
  return Math.max(0, below ? range : stoneAhead(x, y, dx, dy, range));
}
// Everything that happens at a moment of its own is worked out from the age, never from the length of a frame
function updateStrikes(dt) {
  for (let i = strikes.length - 1; i >= 0; i--) {
    const f = strikes[i], before = f.age;
    f.age = time - f.at;
    if (strikeKinds[f.k.kind].step(f, before, dt)) strikes.splice(i, 1);
  }
  findStones();
}

// ---------- Meeting somebody ----------
const sizeOf = (t) => t.radius || combat.radius;
// Players, bots and shapes, in every game: a shape that stops a spear has to stop it for whoever stands behind it too
const allAbout = (e) => { const list = everyone().filter((t) => t !== e && !t.dead && !aloft(t)); for (const s of shapes) if (standing(s)) list.push(s); return list; };
// Everyone between two distances along the way of f, nearest first
function onTheWay(f, from, to, wide) {
  return allAbout(f.e).map((t) => {
    const x = t.x - f.x, y = t.y - f.y, r = sizeOf(t);
    return { t, r, along: x * f.dx + y * f.dy, aside: x * -f.dy + y * f.dx };
  }).filter((m) => m.along > -m.r && m.along + m.r > from && m.along - m.r < to && Math.abs(m.aside) < m.r + wide).sort((a, b) => a.along - b.along);
}
const around = (f, x, y, size) => allAbout(f.e).filter((t) => Math.hypot(t.x - x, t.y - y) < size + sizeOf(t));
function awayFrom(x, y, t, f) {
  const dx = t.x - x, dy = t.y - y, far = Math.hypot(dx, dy);
  return far > 1 ? [dx / far, dy / far] : [f.dx, f.dy];
}
// Thrown at once, by so many units. Thrown again and again it is less and less, or somebody could be held at a wall for good
function throwAway(f, t, dx, dy, units) {
  if (!units || t.kind || !canReach(f.e, t)) return;
  const worn = Math.max(0, (t.thrown || 0) - (time - (t.thrownAt || 0)) * 70);
  const part = Math.max(0.3, 1 - worn / 300);
  t.thrown = worn + units * part;
  t.thrownAt = time;
  if (heldNow(t) || !(t === player ? !player.dead : t.npc && bots.hosting)) return; // as in shove (masters.js)
  t.pushX = (t.pushX || 0) + dx * units * part * SHOVE;
  t.pushY = (t.pushY || 0) + dy * units * part * SHOVE;
}
function landStrike(f, t, amount, dx, dy, units = 0) {
  // Of many pieces only the first few hurt fully, the others a quarter, or one press close up would knock anybody out
  if (f.k.full) {
    const met = f.met ||= new Map(), count = met.get(t) || 0;
    met.set(t, count + 1);
    if (count >= f.k.full) amount *= 0.25;
  }
  throwAway(f, t, dx, dy, units);
  struckFoe(f, t);
  shipHit(f.e, t, amount, dx, dy);
}
// How far away the player points: the cursor, or on a phone whoever is in front of the thumb
function spotAhead() {
  const range = tune.range, wall = wallAhead(player.x, player.y, Math.cos(player.angle), Math.sin(player.angle), range, shipOf(player)?.strike?.kind === "obelisk");
  let far = aim.distance;
  if (input.touch) {
    const t = foes().filter((e) => openTo(e) && Math.abs(angleGap(toward(e), player.angle)) < 0.25).map((e) => Math.hypot(e.x - player.x, e.y - player.y)).sort((a, b) => a - b)[0]
      ?? shapes.filter((e) => standing(e) && Math.abs(angleGap(toward(e), player.angle)) < 0.12).map((e) => Math.hypot(e.x - player.x, e.y - player.y)).sort((a, b) => a - b)[0];
    far = t ?? range * 0.65;
  }
  return Math.max(50, Math.min(far, wall));
}
const crumbs = (x, y, wide, count, colors, up = 120) => {
  for (let i = 0; i < count; i++) addParticle({ x: x + spread(wide), y: y + spread(wide), z: 5, vx: spread(90), vy: spread(90), vz: up * (0.6 + Math.random()), color: colors[i % colors.length], size: 3 + Math.random() * 4, life: 0.5 });
};

// ---------- Moving pieces ----------
const flownAt = (f) => Math.min(f.end, 46 + Math.max(0, f.age) * f.s.form.pellet); // comet and lance
const rolledAt = (f) => { const u = within(f.age / f.k.time, 0, 1); return 46 + (f.range - 46) * (1 - (1 - u) ** 1.7); };
const waveAt = (f) => 40 + (f.range - 40) * within(f.age / f.k.time, 0, 1) ** 0.9;
// Piece i of a swarm or a cluster: its direction, and where it is after u (0 to 1) of its way
function pieceOf(f, i, u) {
  const n = f.s.form.pellets, k = f.k, a = f.a + k.cone * ((i + 0.5) / n * 2 - 1) + (strikeRandom(f, i) - 0.5) * k.cone / n * 1.6;
  const near = k.near ?? 0.5, dx = Math.cos(a), dy = Math.sin(a), far = Math.min(f.range * (near + (1 - near) * strikeRandom(f, i * 3 + 50)), wallAhead(f.x, f.y, dx, dy, f.range));
  const d = 40 + Math.max(0, far - 40) * easeOut(u);
  return { a, dx, dy, d, x: f.x + dx * d, y: f.y + dy * d };
}

// ---------- The kinds ----------
const strikeKinds = {
  // Fire, Sniper: through everyone in line, and the floor behind it burns for a while
  comet: {
    sound: "comet",
    step(f, before) {
      const d = flownAt(f), last = Math.min(f.end, 46 + before * f.s.form.pellet);
      if (!f.over) for (const { t, along } of onTheWay(f, f.age === before ? 0 : last, d, f.k.wide)) if (!f.done.has(t)) { f.done.add(t); landStrike(f, t, f.damage * burnGrown(f, along), f.dx, f.dy); sparks(t.x, t.y, f.dx, f.dy, "#ffc46b", 8); }
      if (!f.over && d >= f.end) { f.over = f.age; const x = f.x + f.dx * d, y = f.y + f.dy * d; sparks(x, y, f.dx, f.dy, "#ffc46b", 12); playSound("boom", x, y); }
      pushGrass(f.x + f.dx * d, f.y + f.dy * d, f.dx, f.dy);
      // The trail bites every 0.3 seconds whoever stands in it
      const beat = Math.floor(f.age / 0.3);
      if (beat > (f.beat || 0)) {
        f.beat = beat;
        const from = f.over ? Math.max(0, (f.age - f.k.burns) * f.s.form.pellet) : 0;
        for (const { t } of onTheWay(f, 46 + from, d - 30, 6)) if (!t.kind) shipHit(f.e, t, f.damage * f.k.trail, 0, 0, true);
      }
      return f.age > f.end / f.s.form.pellet + f.k.burns;
    },
  },
  // Fire, Shotgun: splinters stick to the floor or to whoever they strike, and go off one after another
  cluster: {
    sound: "cluster",
    begin(f) { f.bits = Array.from({ length: f.s.form.pellets }, () => ({ on: null, gone: 0 })); },
    where(f, i) { const b = f.bits[i]; return b.on ? { x: b.on.x + b.ox, y: b.on.y + b.oy, a: b.a } : pieceOf(f, i, f.age / f.k.fly); },
    step(f) {
      const { fly, fuse, apart, size } = f.k;
      if (f.skill === "fusion") meltTogether(f);
      f.bits.forEach((b, i) => {
        if (b.gone) return;
        if (!b.on && f.age < fly + 0.03) {
          const p = pieceOf(f, i, f.age / fly), t = allAbout(f.e).find((t) => Math.hypot(t.x - p.x, t.y - p.y) < sizeOf(t) + 5);
          if (t) Object.assign(b, { on: t, a: p.a, ox: (p.x - t.x) * 0.6, oy: (p.y - t.y) * 0.6 });
        }
        if (b.on && (b.on.dead || (b.on.kind && !standing(b.on)))) Object.assign(b, { x: b.on.x, y: b.on.y, on: { x: b.on.x, y: b.on.y } }); // it stays where they fell
        if (f.age < fuse + ((i * 3) % f.bits.length) * apart) return;
        const p = this.where(f, i);
        b.gone = f.age; b.x = p.x; b.y = p.y;
        for (const t of around(f, p.x, p.y, size)) landStrike(f, t, f.damage, ...awayFrom(p.x, p.y, t, f));
        sparks(p.x, p.y, 0, 0, "#ff9a3a", 6);
        if (i % 2) playSound("pop", p.x, p.y);
      });
      return f.age > fuse + f.bits.length * apart + 0.4;
    },
  },
  // Water, Tank: a wall of water that takes everyone along
  wave: {
    sound: "wave",
    step(f, before, dt) {
      const d = waveAt(f), half = f.k.half;
      if (f.age < f.k.time) for (const { t, along } of onTheWay(f, d - 60, d + 22, half)) {
        if (along > d + 22 + sizeOf(t) || !canReach(f.e, t)) continue;
        if (!f.done.has(t)) { f.done.add(t); shipHit(f.e, t, f.damage, f.dx, f.dy); if (f.e === player) refillGlass(t); sparks(t.x, t.y, f.dx, f.dy, "#bfe4ff", 8); }
        shoveAlong(f.k, t, f.dx, f.dy, dt);
      }
      for (const v of [-0.6, 0, 0.6]) pushGrass(f.x + f.dx * d - f.dy * half * v, f.y + f.dy * d + f.dx * half * v, f.dx, f.dy);
      return f.age > f.k.time + 0.25;
    },
  },
  // Water, Sniper: stops in the first one it meets and breaks there
  lance: {
    sound: "lance",
    begin(f, d) { f.w = d.w || 0; },
    step(f, before) {
      if (!f.over) {
        const last = Math.min(f.end, 46 + before * f.s.form.pellet), d = flownAt(f), m = onTheWay(f, f.age === before ? 0 : last, d, f.k.wide)[0];
        if (m || d >= f.end) {
          f.over = f.age;
          f.stop = m ? Math.max(20, m.along - m.r * 0.5) : f.end;
          const x = f.x + f.dx * f.stop, y = f.y + f.dy * f.stop;
          if (m && f.e === player) spearHit(m.t);
          for (const t of around(f, x, y, f.k.splash)) {
            const part = m && t === m.t ? 1 : f.k.part, way = part === 1 ? [f.dx, f.dy] : awayFrom(x, y, t, f);
            landStrike(f, t, f.damage * part, ...way, part * f.q * f.k.throws);
            if (canReach(f.e, t)) addFrost(t, f.damage * part * f.k.frost);
          }
          burstBits("water", x, y, 0, 0, 14);
          playSound("shards", x, y);
        }
      }
      return f.over !== undefined && f.age > f.over + 0.8;
    },
  },
  // Water, Shotgun: rows of ice burst out of the floor, each wider and higher. Whoever is struck gathers frost
  fangs: {
    sound: "fangs",
    rowAt: (f, i) => ({ at: f.k.wait + i * f.k.apart, far: f.k.first + (f.range - f.k.first) * i / (f.k.rows - 1) }),
    // Where the ice stands, for the pictures: worked out once
    spots(f) {
      if (f.spots) return f.spots;
      f.spots = [];
      for (let i = 0; i < f.k.rows; i++) for (let j = 0, n = 2 + Math.floor(i * 0.75); j < n; j++) {
        const { at, far } = this.rowAt(f, i), a = f.a + f.k.cone * (1 - 0.06 * (f.k.rows - 1 - i)) * ((2 * j + 1) / n - 1), dx = Math.cos(a), dy = Math.sin(a), way = f.skill === "undertow" ? -1 : 1, seed = f.seed + i * 10 + j;
        const x = f.x + dx * far, y = f.y + dy * far;
        if (Math.max(Math.abs(x), Math.abs(y)) < HALF - 10) f.spots.push({ x, y, dx: dx * way, dy: dy * way, row: i, seed, at: at + strikeRandom(f, i * 10 + j) * 0.03 });
      }
      return f.spots;
    },
    step(f, before) {
      for (let i = 0; i < f.k.rows; i++) {
        const { at, far } = this.rowAt(f, i);
        if (f.age < at || (f.out || 0) > i) continue;
        f.out = i + 1;
        for (const t of allAbout(f.e)) {
          if (f.done.has(t) || Math.abs(Math.hypot(t.x - f.x, t.y - f.y) - far) > f.k.deep + sizeOf(t) || !inFan(f.x, f.y, f.a, f.k.cone, t)) continue;
          f.done.add(t);
          landStrike(f, t, f.damage, ...awayFrom(f.x, f.y, t, f));
          if (canReach(f.e, t)) addFrost(t, f.damage * f.k.frost * (f.skill === "undertow" ? skillList.undertow.drag.frost : 1));
          if (f.skill === "undertow") dragCloser(f, t);
        }
        const x = f.x + f.dx * far, y = f.y + f.dy * far;
        pushGrass(x, y, f.dx, f.dy);
        if (i % 2 === 0 && nearCamera(x, y, 0)) effects.shake = Math.max(effects.shake, 1);
      }
      return f.age > f.k.wait + f.k.rows * f.k.apart + f.k.stay + 0.5;
    },
  },
  // Earth, Shotgun: many small stones, each ends in the first one it meets
  swarm: {
    sound: "swarm",
    begin(f) { f.bits = Array.from({ length: f.s.form.pellets }, () => ({ gone: 0 })); },
    step(f) {
      const { time: long, size, throws } = f.k;
      f.bits.forEach((b, i) => {
        if (b.gone) return;
        const u = f.age / long, p = pieceOf(f, i, u), t = allAbout(f.e).find((t) => Math.hypot(t.x - p.x, t.y - p.y) < sizeOf(t) + size * 0.6);
        if (!t && u < 1) return;
        Object.assign(b, { gone: Math.max(f.age, 0.001), x: p.x, y: p.y });
        if (t) { landStrike(f, t, f.damage, p.dx, p.dy, throws); sparks(p.x, p.y, p.dx, p.dy, "#cbb7a4", 2); }
      });
      return f.age > long + 0.35;
    },
  },
  // Slug of Crusher: one block that ends in the first one it meets
  slug: {
    sound: "boulder",
    step(f, before) {
      if (f.over === undefined) {
        const at = (age) => Math.min(f.end, 46 + age * f.k.pace), d = at(f.age), m = onTheWay(f, f.age === before ? 0 : at(before), d, f.k.wide)[0];
        pushGrass(f.x + f.dx * d, f.y + f.dy * d, f.dx, f.dy);
        if (m || d >= f.end) {
          f.over = f.age;
          f.stop = m ? Math.max(20, m.along - m.r * 0.6) : f.end;
          const x = f.x + f.dx * f.stop, y = f.y + f.dy * f.stop;
          if (m) landStrike(f, m.t, f.damage, f.dx, f.dy, f.k.throws);
          crumbs(x, y, 26, 10, ["#9c8a7c", "#6e5d52", "#ffe2a0"]);
          if (nearCamera(x, y, 0)) effects.shake = Math.max(effects.shake, 2);
          playSound("boom", x, y);
        }
      }
      return f.over !== undefined && f.age > f.over + 0.6;
    },
  },
  // Earth, Tank: rolls over everyone and throws them to its side
  boulder: {
    sound: "boulder",
    step(f, before) {
      const d = Math.min(rolledAt(f), Math.max(46, f.end - 24));
      if (f.age < f.k.time) for (const { t, aside } of onTheWay(f, d - 30, d + f.k.wide, f.k.wide * 0.8)) if (!f.done.has(t)) {
        f.done.add(t);
        const m = aside < 0 ? -1 : 1, dx = f.dx * 0.5 - f.dy * m * 0.87, dy = f.dy * 0.5 + f.dx * m * 0.87;
        landStrike(f, t, f.damage, dx, dy, f.k.throws);
        crumbs(t.x, t.y, 20, 6, ["#9c8a7c", "#6e5d52"]);
        if (nearCamera(t.x, t.y, 0)) effects.shake = Math.max(effects.shake, 2);
      }
      if (f.age < f.k.time && Math.random() < 0.5) crumbs(f.x + f.dx * (d - 25), f.y + f.dy * (d - 25), 24, 1, ["#84736a"], 70);
      pushGrass(f.x + f.dx * d, f.y + f.dy * d, f.dx, f.dy);
      return f.age > f.k.time + 0.6;
    },
  },
  // Earth, Sniper: a mark on the floor first, so it can be left in time
  obelisk: {
    sound: "mark",
    begin(f, d) { const r = within(d.r, 50, Math.max(50, f.end), Math.min(f.end, f.range * 0.6)); f.tx = f.x + f.dx * r; f.ty = f.y + f.dy * r; plantNeedles(f, d); },
    step(f) {
      if (!f.up && f.age >= f.k.wait) {
        f.up = true;
        for (const n of f.needles) { // nobody is struck by two of them
          for (const t of around(f, n.x, n.y, n.size)) if (!f.done.has(t)) { f.done.add(t); landStrike(f, t, f.damage * n.part, ...awayFrom(n.x, n.y, t, f), f.k.throws * n.scale); }
          crumbs(n.x, n.y, 45 * n.scale, Math.round(14 * n.scale), ["#9c8a7c", "#6e5d52", "#ffb04a"], 170 * n.scale);
        }
        if (nearCamera(f.tx, f.ty, 0)) effects.shake = Math.max(effects.shake, 3);
        playSound("rift", f.tx, f.ty);
      }
      return f.age > f.k.wait + f.stay + 0.3;
    },
  },
  // Air, Tank: a wall of pressure that opens like a fan
  clap: {
    sound: "clap",
    reach: (f) => 40 + (f.range - 40) * easeOut((f.age - f.k.wait) / f.k.time),
    step(f) {
      if (f.age >= f.k.wait && f.age < f.k.wait + f.k.time + 0.1) {
        const far = this.reach(f);
        for (const t of nearFoes(f.e, f.range + SHOT_REACH)) {
          if (f.done.has(t) || Math.hypot(t.x - f.x, t.y - f.y) > far + sizeOf(t) || !inFan(f.x, f.y, f.a, f.k.cone, t) || !inSight(f.x, f.y, t)) continue;
          f.done.add(t);
          landStrike(f, t, f.damage, ...awayFrom(f.x, f.y, t, f), f.k.throws);
        }
        for (const v of [-0.6, 0, 0.6]) pushGrass(f.x + Math.cos(f.a + v) * far, f.y + Math.sin(f.a + v) * far, Math.cos(f.a + v), Math.sin(f.a + v));
      }
      return f.age > f.k.wait + f.k.time + 0.35;
    },
  },
  // Air, Sniper: at once and through everyone. The shooter says who was struck
  line: {
    sound: "skylance",
    choose(e, s, d) {
      const f = { e, x: d.x, y: d.y, dx: Math.cos(d.a), dy: Math.sin(d.a) };
      return onTheWay(f, 0, wallAhead(f.x, f.y, f.dx, f.dy, s.form.range), s.strike.wide).filter((m) => m.along > 0).map((m) => m.t).slice(0, 12);
    },
    begin(f, d, struck) { f.struck = struck; for (const t of struck) { f.done.add(t); landStrike(f, t, f.damage, f.dx, f.dy); } f.stars = struck.map((t) => (t.x - f.x) * f.dx + (t.y - f.y) * f.dy); },
    // Afterglow: the line stays, and strikes everyone once who comes into it
    step(f) {
      if (f.skill !== "afterglow") return f.age > 0.7;
      const { time: long, part } = skillList.afterglow.glow;
      if (f.age > 0.1 && f.age < long) for (const { t, along } of onTheWay(f, 0, f.end, f.k.wide)) if (along > 0 && !f.done.has(t)) {
        f.done.add(t);
        landStrike(f, t, f.damage * part, f.dx, f.dy);
        sparks(t.x, t.y, 0, 0, "#c9fff3", 6);
      }
      return f.age > long + 0.25;
    },
  },
  // Backblast of Javelin: everyone close behind it, at once
  backblast: {
    sound: "ignite",
    begin(f) {
      for (const t of allAbout(f.e)) if (Math.hypot(t.x - f.x, t.y - f.y) < f.range + sizeOf(t) && inFan(f.x, f.y, f.a, f.k.cone, t) && inSight(f.x, f.y, t)) landStrike(f, t, f.damage, ...awayFrom(f.x, f.y, t, f), f.k.throws);
      for (const v of [-0.5, 0, 0.5]) pushGrass(f.x + Math.cos(f.a + v) * 80, f.y + Math.sin(f.a + v) * 80, Math.cos(f.a + v), Math.sin(f.a + v));
    },
    step: (f) => f.age > 0.5,
  },
  // Air, Shotgun: five arcs share those in front, then jump on. d.r says how many were struck directly
  web: {
    sound: "zap",
    choose(e, s, d) {
      const { cone, most, jump } = s.strike, all = allAbout(e), far = (x, y, t) => Math.hypot(t.x - x, t.y - y) - sizeOf(t);
      const list = all.filter((t) => far(d.x, d.y, t) < s.form.range && inFan(d.x, d.y, d.a, cone, t) && inSight(d.x, d.y, t)).sort((a, b) => !!a.kind - !!b.kind || far(d.x, d.y, a) - far(d.x, d.y, b)).slice(0, s.form.pellets);
      d.r = list.length;
      for (let i = 0; i < list.length && list.length < most; i++) for (const t of all) if (list.length < most && !list.includes(t) && far(list[i].x, list[i].y, t) < jump) list.push(t);
      return list;
    },
    begin(f, d, struck) {
      const direct = within(d.r, 0, f.s.form.pellets), first = struck.filter((t) => (d.t || []).indexOf(nameOfTarget(t)) < direct), arcs = f.s.form.pellets;
      f.links = first.map((t) => [null, t]);
      first.forEach((t, i) => landStrike(f, t, f.damage * (Math.floor(arcs / first.length) + (i < arcs % first.length ? 1 : 0)), ...awayFrom(f.x, f.y, t, f)));
      const reached = [...first];
      for (const t of struck) if (!first.includes(t)) {
        const from = reached.slice().sort((a, b) => Math.hypot(a.x - t.x, a.y - t.y) - Math.hypot(b.x - t.x, b.y - t.y))[0];
        if (!from) continue; // an arc that jumps needs somebody to jump from
        f.links.push([from, t]);
        reached.push(t);
        landStrike(f, t, f.damage * f.k.part, ...awayFrom(from.x, from.y, t, f));
      }
      if (f.skill === "wire") f.wire = first.find((t) => isFoe(t) && canReach(f.e, t));
    },
    step: (f) => (f.wire ? holdWire(f) : true) && f.age > 0.45,
  },
};
const drawStrikes = (layer) => { for (const f of strikes) if (nearCamera(f.tx ?? f.x + f.dx * f.range / 2, f.ty ?? f.y + f.dy * f.range / 2, f.range / 2 + 120)) strikeArt[layer][f.k.kind]?.(f); };
const strikeItems = (items) => { for (const f of strikes) if (nearCamera(f.tx ?? f.x + f.dx * f.range / 2, f.ty ?? f.y + f.dy * f.range / 2, f.range / 2 + 120)) strikeArt.items[f.k.kind]?.(f, (y, draw) => items.push({ y, draw: () => { shipArt.kit.on(ctx); draw(); } })); };

// ---------- How they look ----------
const strikeArt = (() => {
  const { TAU, rnd, poly, dot, line, glow, ribbon, bolt, arc, block, cube, scatter, chunk, tile, AIR, EMBER, prism, box, on } = shipArt.kit;
  const HIGH = 24; // how high they fly
  const part = (u) => within(u, 0, 1);
  // A point along and across the aim, on the screen
  const put = (f, u, v = 0, z = 0) => [f.x + u * f.dx - v * f.dy, Y(f.y + u * f.dy + v * f.dx, z)];
  const world = (f, u, v = 0) => [f.x + u * f.dx - v * f.dy, f.y + u * f.dy + v * f.dx];
  const dim = (a, draw) => { const before = ctx.globalAlpha; ctx.globalAlpha = before * part(a); draw(); ctx.globalAlpha = before; };
  const shadow = (x, y, r) => tile(x + 4, y + 5, r, "#000000", 0.35);
  // A circle that stands upright across the aim
  function hoop(f, u, r, color, w) {
    ctx.strokeStyle = color; ctx.lineWidth = w; ctx.beginPath();
    for (let i = 0; i <= 18; i++) ctx.lineTo(...put(f, u, Math.cos(i * TAU / 18) * r, 26 + Math.sin(i * TAU / 18) * r * 0.9));
    ctx.stroke();
  }
  const star = (p, r, seed, color = "#ffffff", n = 9) => poly(Array.from({ length: n * 2 }, (_, i) => { const b = i * Math.PI / n + seed, l = i % 2 ? r * 0.32 : r * (0.75 + 0.5 * rnd(seed + i)); return [p[0] + Math.cos(b) * l, p[1] + Math.sin(b) * l * 0.9]; }), color);

  const METAL = [...EMBER, { top: "#a83a22", side: "#4a1c14" }], SEA = [{ top: "#f2fbff", side: "#a9dcff" }, { top: "#9ad6fb", side: "#4f9fd6" }, { top: "#4fa4e0", side: "#23659f" }];
  const STONE = { top: "#b3a195", side: "#40352f" }, SAND = [{ top: "#a8968a", side: "#62544b" }, { top: "#7d6d63", side: "#453a34" }], GOLD = { top: "#ffe2a0", side: "#c98a3c" };
  const DUSK = { top: "#74b3a5", side: "#35655c" }; // air in the shade
  const colorsOf = [METAL, SEA, [GOLD, ...SAND], AIR]; // of each element
  // A leaning spike of ice with one lit and one dark side
  function crystal(x, y, r, h, lean) {
    if (h < 1) return;
    const p = (u, v, z) => [x + u, Y(y + v, z)], L = p(-r, 0, 0), R = p(r, 0, 0), F = p(r * 0.15, r * 0.8, 0), l2 = p(-r * 0.8 + lean * 0.6, 0, h * 0.62), r2 = p(r * 0.8 + lean * 0.6, 0, h * 0.55), f2 = p(r * 0.1 + lean * 0.6, r * 0.7, h * 0.56), top = p(lean, 0, h);
    poly([L, F, f2, l2], "#a4dcff"); poly([F, R, r2, f2], "#3f8fd0"); poly([l2, f2, top], "#ffffff"); poly([f2, r2, top], "#7bbde9");
  }
  // One fang of ice: six sides that widen a little and close into a point, which leans by (lx, ly) on the floor
  const ICE = ["#3f86bd", "#6db0dd", "#9ad6fb", "#c8ebfe", "#f4fcff"];
  function fang(x, y, lx, ly, h, r, seed) {
    if (h < 1) return;
    const ring = (f, k) => Array.from({ length: 6 }, (_, i) => { const a = seed + i * TAU / 6; return [x + lx * k + Math.cos(a) * r * f, Y(y + ly * k + Math.sin(a) * r * f, h * k)]; });
    const low = ring(0.72, 0), mid = ring(1, 0.55), top = [x + lx, Y(y + ly, h)], faces = [];
    for (let i = 0; i < 6; i++) {
      const j = (i + 1) % 6, a = seed + (i + 0.5) * TAU / 6, s = Math.sin(a), light = 0.5 - 0.42 * Math.cos(a) - 0.1 * s;
      if (s > -0.3) faces.push([s, [low[i], low[j], mid[j], mid[i]], light - 0.1]);
      faces.push([s + 0.1, [mid[i], mid[j], top], light + 0.18]);
    }
    for (const [, points, light] of faces.sort((p, q) => p[0] - q[0])) poly(points, ICE[Math.round(part(light) * 4)]);
    line([low[3], mid[3], top], "#ffffff", Math.max(0.7, r * 0.1), 0.55);
  }
  const drops = (p, c, colors, seed, far = 56) => { for (let i = 0; i < 10; i++) { const v = (c * 2 + rnd(seed + i)) % 1, a = rnd(i + 4) * TAU, d = far * (1 - v); dot(p[0] + Math.cos(a) * d, p[1] + Math.sin(a) * d * TILT, 2.6 * v + 0.5, colors[i % colors.length]); } };
  const tip = shipArt.tipOf; // where their guns end
  const gun = (e) => ({ x: e.x, y: e.y, dx: Math.cos(e.angle), dy: Math.sin(e.angle) });

  // A spear along the aim, in the plane of the screen
  function spear(f, d, l, alpha = 1) {
    const m = put(f, d, 0, HIGH), q = put(f, d + 1, 0, HIGH), ax = q[0] - m[0], ay = q[1] - m[1], n = Math.hypot(ax, ay) || 1, w = 7.5 * Math.min(1, l / 40);
    const p = (k, v) => [m[0] + ax * k * l - ay / n * v, m[1] + ay * k * l + ax / n * v];
    dim(alpha, () => {
      glow(...m, l * 0.75, "#4fb4ff", 0.55);
      poly([p(0.5, 0), p(0.26, -w), p(-0.44, -w * 0.55), p(-0.5, 0)], "#f2fbff");
      poly([p(0.5, 0), p(0.26, w), p(-0.44, w * 0.55), p(-0.5, 0)], "#5cb8f2");
      poly([p(0.5, 0), p(0.26, -w * 0.3), p(-0.44, -w * 0.1), p(-0.44, w * 0.2), p(0.26, w * 0.35)], "#b9e5ff");
      for (const s of [-1, 1]) poly([p(-0.1, s * w * 0.7), p(-0.4, s * w * 2.2), p(-0.3, s * w * 0.5)], s < 0 ? "#dff4ff" : "#3f9fe0");
    });
  }

  // What is seen while an attack is gathered. Most show nothing but the light of the muzzle (hull in ships.js): only the Comet and
  // the Boulder, which are balls themselves, gather one, the Ice lance its spear, and Skylance two lines that close
  function charge(e) {
    on(ctx);
    const c = e.load, s = shipOf(e), f = gun(e), kind = s.strike?.kind;
    if (kind === "lance") { const more = 0.35 * (e.draw || 0); spear(f, tip(e) + 26 * c - 14 * (e.draw || 0), (12 + 74 * c) * (1 + more)); drops(put(f, tip(e) + 18, 0, HIGH), time, ["#dff4ff"], 3, 48); return; }
    if (kind === "line") for (const m of [-1, 1]) line([put(f, tip(e), 0, 26), put(f, classOf(e).range, m * 46 * (1 - c), 26)], "#b8fff0", 1.4, 0.2 + 0.45 * c);
    if (kind !== "comet" && kind !== "boulder") return;
    const paints = colorsOf[e.ship];
    const r = 2.5 + (kind === "comet" ? 10 : 7) * c, [x, y] = world(f, tip(e) + 2 + r), z = 23;
    glow(x, Y(y, z), r * 3.4, paints[1].top, 0.5 * c);
    for (let i = 0; i < 7; i++) {
      const u = (time * 1.9 + i / 7) % 1, a = i * TAU / 7 + time * 0.8, d = 40 * (1 - u) + r * 0.6;
      cube(x + Math.cos(a) * d, y + Math.sin(a) * d, z - 3 + 9 * (1 - u) * Math.sin(i * 2.4), 6.5 * Math.min(1, u * 3) * (0.6 + 0.4 * c), a + time * 3, paints[i % paints.length]);
    }
    chunk(x, y, z, r * (c >= 1 ? 1.08 + 0.08 * Math.sin(time * 20) : 1), f.dx, f.dy, time * 5, paints[c >= 1 ? 0 : 1], paints[0]);
  }
  // ---------- Furnace: a stream, but painted here ----------
  function furnace(e) {
    on(ctx);
    const f = gun(e), far = classOf(e).range * e.jet, t = time, start = tip(e) + 4;
    glow(...put(f, far * 0.45, 0, 18), far * 0.42, "#ff6326", 0.4 * e.jet);
    const bits = Array.from({ length: 30 }, (_, i) => {
      const u = (t * (1.2 + 0.5 * rnd(i + 3)) + rnd(i)) % 1, a = e.angle + (rnd(i * 5) - 0.5) * 1.04, d = start + (far - start - 6) * u;
      return { u, i, x: e.x + Math.cos(a) * d, y: e.y + Math.sin(a) * d };
    });
    for (let row = 0; row < 4; row++) { // four rows of slabs, each wider than the last, that rise, run outward and cool down
      const u = (t * 0.95 + row / 4) % 1, d = start + 12 + (far - start - 22) * u, n = 2 + Math.floor(u * 4.5), seed = Math.floor(t * 0.95 + row / 4) * 7 + row;
      for (let j = 0; j < n; j++) { const a = e.angle + 0.5 * ((2 * j + 1) / n - 1); bits.push({ u, i: seed + j, a, w: d * 0.86 / n, x: e.x + Math.cos(a) * d, y: e.y + Math.sin(a) * d }); }
    }
    bits.sort((a, b) => a.y - b.y);
    for (const { u, i, x, y, a, w } of bits) {
      if (w) {
        const h = 34 * Math.sin(Math.min(1, u * 1.1 + 0.12) * Math.PI) * (0.65 + 0.6 * rnd(i)) * e.jet, p = METAL[u < 0.25 ? 1 : u < 0.62 ? 2 : 3];
        if (h > 1) { block(box(20, w), x, y, a, 0, h, p, 0.8, { flat: true }); block(box(9, w * 0.5), x, y, a, h, h + 2.5, METAL[u < 0.62 ? 0 : 2], 1); }
        continue;
      }
      const s = (6 + 13 * Math.sin(Math.min(1, u * 1.15) * Math.PI * 0.72)) * (0.65 + 0.6 * rnd(i + 8)) * Math.min(1, (1 - u) * 4), z = 14 * (1 - u) ** 1.5 + 22 * u * rnd(i + 2) ** 2;
      cube(x, y, z, s, i + t * 4, METAL[u < 0.2 ? 0 : u < 0.48 ? 1 : u < 0.78 ? 2 : 3]);
    }
  }

  const floor = {
    comet(f) {
      const d = flownAt(f), last = f.end / f.s.form.pellet;
      on(ctx);
      for (let u = 60; u < d - 8; u += 13) { // cubes that glow and cool down, as the fire trail of plain tanks
        const i = Math.round(u), left = part((f.k.burns + Math.min(last, u / f.s.form.pellet) - f.age) * 2.2), s = (7 + 7 * rnd(i + 2)) * left * (0.6 + 0.4 * f.q);
        if (left <= 0) continue;
        const [x, y] = world(f, u, (rnd(i) - 0.5) * 18), heat = 0.5 + 0.5 * Math.sin(time * 6 + i * 2);
        cube(x, y, 0, s, i, METAL[left < 0.7 ? 3 : heat > 0.75 ? 1 : 2]);
      }
    },
    wave(f) { // foam that stays behind it
      on(ctx);
      const d = waveAt(f), rise = riseOf(f), half = f.k.half;
      for (let i = 0; i < 14; i++) { const v = (rnd(i) - 0.5) * 1.8 * half, k = (time + rnd(i + 3)) % 1, [x, y] = world(f, d + bow(f, v) - 40 - 90 * k, v); prism(box(13 * (1 - k) * rise, 7 * (1 - k) * rise), x, y, f.a + Math.PI / 2, 0, 5 * (1 - k) * rise, SEA[0]); }
    },
    lance(f) {
      on(ctx);
      const d = f.over === undefined ? flownAt(f) : f.stop, late = f.over === undefined ? 0 : (f.age - f.over) / 0.8, a = part(1.2 - late * 1.2);
      for (let u = 60, i = 0; u < d; u += 22, i++) dim(a * 0.8, () => dot(...put(f, u, (rnd(i) - 0.5) * 20), 1 + 2.4 * rnd(i + 3), "#e4f6ff"));
    },
    boulder(f) {
      on(ctx);
      const d = Math.min(rolledAt(f), Math.max(46, f.end - 24)), a = part((f.k.time + 0.6 - f.age) * 3);
      for (let u = 74, i = 0; u < d - 10; u += 15, i++) dim(a, () => cube(...world(f, u, (i % 2 ? 1 : -1) * (20 + 9 * rnd(i + 3))), 0, 5 + 6 * rnd(i), i, SAND[i % 3 ? 1 : 0]));
      const [x, y] = world(f, d);
      tile(x + 9, y + 11, 42, "#000000", 0.45 * a);
    },
    // The warning: eight small blocks close in on the edge of what will be struck, and glow as it comes
    obelisk(f) {
      on(ctx);
      const c = part(f.age / f.k.wait), k = part((f.k.wait + 0.25 - f.age) * 4) * part(f.age * 12), r = (n) => n.size * (1 + 0.7 * (1 - easeOut(c)));
      if (k <= 0) return;
      const spots = f.needles.flatMap((n) => Array.from({ length: 8 }, (_, i) => { const a = i * TAU / 8 + c * 0.8; return [n.x + Math.cos(a) * r(n), n.y + Math.sin(a) * r(n), a, i, n.scale]; })).sort((p, q) => p[1] - q[1]);
      for (const [x, y, a, i, s] of spots) { block(box(9 * s, 17 * s), x, y, a, 0, (5 + 8 * c) * k * s, SAND[i % 2], 0.8, { flat: true }); block(box(5 * s, 11 * s), x, y, a, (5 + 8 * c) * k * s, (7.5 + 8 * c) * k * s, METAL[c > 0.75 ? 0 : 1], 1); }
    },
    swarm(f) { on(ctx); eachPiece(f, (p, b) => { if (!b.gone) shadow(p.x, p.y, 8); }); },
  };
  // u: 0 to 1 on its way, and once it is gone 0 to 1 of its end
  function eachPiece(f, draw) { f.bits.forEach((b, i) => { const u = b.gone ? (f.age - b.gone) / 0.3 : f.age / f.k.time; if (!b.gone || u < 1) draw(b.gone ? b : pieceOf(f, i, u), b, i, u); }); }
  const riseOf = (f) => { const u = f.age / (f.k.time + 0.25); return easeOut(u * 5) * part((1 - u) * 4); };
  const bow = (f, v) => -((v / f.k.half) ** 2) * 28;

  // The wave, built of blocks: four steps that rise toward the front, and a lip that hangs over. Of each: how far in front of the
  // middle, how deep, from which height to which (of the whole), and its colors
  const steps = [[-52, 20, 0, 0.26, { top: "#2f80c4", side: "#174b7d" }], [-32, 20, 0, 0.54, { top: "#3f94d8", side: "#1b5a94" }], [-12, 20, 0, 0.82, { top: "#5cb4f2", side: "#2570b3" }], [8, 20, 0, 1, { top: "#9ad6fb", side: "#3585c9" }], [26, 16, 0.66, 0.96, { top: "#c8ebfe", side: "#5cb4f2" }]];
  const items = {
    wave(f, add) {
      const d = waveAt(f), rise = riseOf(f), half = f.k.half, H = 58 * rise, N = 7, w = 2 * half / N;
      if (rise <= 0.02) return;
      for (let j = 0; j < N; j++) {
        const v = -half + (j + 0.5) * w, tall = H * (1 - 0.34 * (v / half) ** 2) * (0.95 + 0.08 * Math.sin(j * 2.3 + time * 8)), jut = j % 2 ? 4 : 0;
        steps.forEach(([u, deep, z0, z1, p], i) => {
          const [x, y] = world(f, d + bow(f, v) + u + (i > 2 ? jut : 0), v);
          add(y + (i === 4 ? 6 * f.dy : 0), () => block(box(deep, w), x, y, f.a, tall * z0, tall * z1, p, 1, i === 3 ? { panel: 0.6, fill: "#d5f0ff", flat: true } : { flat: true }));
        });
        // Water piled up in front of it, low and white
        const [bx, by] = world(f, d + bow(f, v) + 46 + jut, v), low = (9 + 7 * rnd(j + Math.floor(time * 9))) * rise;
        add(by, () => { block(box(17, w * 0.9), bx, by, f.a, 0, low, { top: "#c8ebfe", side: "#5cb4f2" }, 0.8); cube(bx, by, low, low * 0.6, f.a, SEA[0]); });
        // Foam on the crest
        const [x, y] = world(f, d + bow(f, v) + 20 + jut, v), s = (9 + 6 * rnd(j)) * rise;
        add(y + 2, () => cube(x, y, tall * 0.97, s, f.a + rnd(j + 4) * 0.8, SEA[0]));
      }
      // Great blocks of water that tumble over the crest and fall in front of it
      for (let i = 0; i < 4; i++) {
        const k = (f.age * 1.9 + rnd(i + f.seed)) % 1, v = (i - 1.5) * half * 0.46, [x, y] = world(f, d + bow(f, v) + 4 + 52 * k, v), r = 13 * rise * (1 - 0.35 * k);
        add(y + 6, () => chunk(x, y, H * (1.12 - 0.95 * k * k) + 22 * k * (1 - k), r, f.dx, f.dy, k * 5 + i, { top: "#d5f0ff", side: "#3585c9" }, { top: "#ffffff", side: "#8fd3ff" }));
      }
    },
    lance(f, add) {
      if (f.over === undefined) return;
      const late = f.age - f.over, [x, y] = world(f, f.stop);
      for (let i = 0; i < 9; i++) { const a = i * TAU / 9 + 0.3, py = y + Math.sin(a) * 40; add(py, () => crystal(x + Math.cos(a) * 40, py, 6 + 3 * rnd(i), (18 + 20 * rnd(i + 2)) * easeOut(late * 6) * part((0.8 - late) * 4), Math.cos(a) * 17)); }
    },
    // Hot wedges with a flat top, which blink faster than the eye until they go off
    cluster(f, add) {
      f.bits.forEach((b, i) => {
        if (b.gone) return;
        const p = strikeKinds.cluster.where(f, i), u = part(f.age / f.k.fly), z = 2 + 18 * (1 - easeOut(u)) + 13 * Math.sin(u * Math.PI) + (b.on ? 12 : 0), lit = Math.sin(time * 34 + i) > 0.2 && u === 1;
        add(p.y + (b.on ? 30 : 0), () => {
          if (u < 1 && !b.on) for (let n = 1; n < 4; n++) cube(p.x - Math.cos(p.a) * n * 12, p.y - Math.sin(p.a) * n * 12, z + 2, 8 - n * 2, p.a, METAL[n]);
          prism([[15, 0], [0, 7], [-11, 5], [-11, -5], [0, -7]], p.x, p.y, p.a, z, z + 8, lit ? METAL[0] : METAL[2]);
          prism([[7, 0], [0, 3.5], [-6, 0], [0, -3.5]], p.x, p.y, p.a, z + 8, z + 10, METAL[lit ? 1 : 0]);
        });
      });
    },
    // One great cube with its corners cut off. Its golden panels show how it rolls
    boulder(f, add) {
      const d = Math.min(rolledAt(f), Math.max(46, f.end - 24)), end = part((f.k.time + 0.6 - f.age) * 3), r = f.k.wide * 0.95 * easeOut(f.age * 9) * (0.4 + 0.6 * end), [x, y] = world(f, d), hop = Math.abs(Math.sin(d * 0.05)) * 6 * part(1 - f.age / f.k.time);
      add(y + 8, () => chunk(x, y, r * 0.72 + hop, r, f.dx, f.dy, d / f.k.wide, STONE, GOLD));
      // Slabs of the floor stand up on both sides where it has just passed, and sink back
      for (let u = 84, i = 0; u < d; u += 34, i++) {
        const since = (d - u) / 190 + Math.max(0, f.age - f.k.time) * 2.4, h = 27 * part(since * 7) * part((1 - since) * 1.6) * (0.7 + 0.5 * rnd(i + f.seed)), m = i % 2 ? 1 : -1;
        if (h < 1) continue;
        for (const [q, k] of [[m * 40, 1], [-m * 36, 0.6]]) { const [px, py] = world(f, u + q * 0.2, q); add(py, () => { block(box(24, 17), px, py, f.a + q * 0.012, 0, h * k, SAND[i % 2], 0.8); block(box(12, 8), px, py, f.a + q * 0.012, h * k, h * k + 3, i % 3 ? STONE : GOLD, 0.9); }); }
      }
      // Two smaller rocks torn along, hopping beside it
      if (d > 90) for (const m of [-1, 1]) { const [px, py] = world(f, d - 34 - 8 * m, m * 37), s = 12 * end; add(py, () => chunk(px, py, s * 0.7 + Math.abs(Math.sin(d * 0.045 + m)) * 17 * part(1.1 - f.age / f.k.time), s, f.dx, f.dy, d / 15 + m, m > 0 ? METAL[2] : STONE, GOLD)); }
      if (f.age < f.k.time) for (let i = 0; i < 10; i++) { const k = (time * 2.2 + rnd(i)) % 1, back = d - 30 - 64 * k, [px, py] = world(f, back, (rnd(i + 2) - 0.5) * 54); if (back > 30) add(py, () => cube(px, py, 30 * k * (1 - k) * 2, 14 * (1 - k), i + k * 3, SAND[i % 2])); }
    },
    obelisk(f, add) {
      const late = f.age - f.k.wait, end = part((f.stay + 0.3 - late) * 4), grow = part(late * 10) * (1 + 0.1 * Math.max(0, 1 - late * 5)) * end;
      if (late < 0 || grow < 0.02) return;
      const low = part((f.k.stay + 0.3 - late) * 4) * part(late * 10); // the blocks go first, or a Standing Stone would look wider than it is
      for (const { x, y, scale: w } of f.needles) {
        if (low > 0.03) for (let i = 0; i < 8; i++) { // blocks pushed out of the floor around it, high and low in turn
          const b = i * TAU / 8 + 0.2, px = x + Math.cos(b) * 46 * w, py = y + Math.sin(b) * 46 * w, s = (17 + 5 * rnd(i)) * w;
          add(py, () => block(box(s, s * 1.15), px, py, b, 0, (i % 2 ? 12 : 22) * low * w, SAND[i % 2], 0.8, { panel: 0.6 }));
        }
        add(y + 6 * w, () => tower(x, y, 146 * grow * w, w));
        if (late < 0.6) add(y + 60 * w, () => scatter(x, y, late / 0.6, 10, f.seed, 96 * w, 34 * w, 15 * w, [SAND[0], SAND[1], GOLD]));
      }
    },
    // Three crystals for every fang, the middle one the highest, leaning away from the shooter
    fangs(f, add) {
      for (const p of strikeKinds.fangs.spots(f)) {
        const u = f.age - p.at, out = part((f.k.stay + 0.2 - u) * 5);
        if (u < 0 || out <= 0) continue;
        const rise = easeOut(u * 9) * (1 + 0.18 * part(1 - Math.abs(u - 0.12) * 9)) * out, h = (32 + p.row * 9 + 9 * rnd(p.seed)) * rise, w = (9 + p.row) * (0.5 + 0.5 * rise);
        for (const [side, tall, wide, lean] of [[-1, 0.55, 0.7, 9], [0, 1, 1, 18], [1, 0.62, 0.72, 10]]) {
          const x = p.x - p.dy * side * w * 1.05, y = p.y + p.dx * side * w * 1.05;
          add(y, () => fang(x, y, (p.dx * lean - p.dy * side * 7) * rise, (p.dy * lean + p.dx * side * 7) * rise, h * tall, w * wide, p.seed + side));
        }
      }
    },
    swarm(f, add) {
      // Blocks jump out of the floor as the stones pass, higher close to the gun, and sink again
      for (let row = 0; row < 4; row++) for (let j = 0, n = 2 + row; j < n; j++) {
        const far = 62 + row * (f.range - 78) / 3, late = f.age - 0.03 - row * 0.055, up = easeOut(late * 11) * part((0.52 - late) * 5), b = f.a + f.k.cone * ((2 * j + 1) / n - 1) * 0.92 + (rnd(f.seed + row * 7 + j) - 0.5) * 0.08;
        if (late <= 0 || up <= 0.03) continue;
        const x = f.x + Math.cos(b) * far, y = f.y + Math.sin(b) * far, s = 17 + 8 * rnd(f.seed + j + row * 3), gold = (row + j) % 3 === 0;
        if (Math.max(Math.abs(x), Math.abs(y)) > HALF - 12) continue;
        add(y, () => { const h = (30 - row * 4) * up * (0.7 + 0.5 * rnd(row * 5 + j)); block(box(s * 0.8, s * 1.15), x, y, b, 0, h, SAND[(row + j) % 2], 0.78); block(box(s * 0.4, s * 0.6), x, y, b, h, h + 3 * up, gold ? GOLD : STONE, 0.9); });
      }
      eachPiece(f, (p, b, i, u) => {
        const k = easeOut(u), r = 6 + 7 * rnd(i + 5) ** 2;
        if (b.gone) { add(b.y, () => scatter(b.x, b.y, u, 3, i * 7, 20, 12, 9, SAND)); return; }
        const z = (k < 0.6 ? HIGH * (1 - k / 0.6) : 16 * Math.sin((k - 0.6) / 0.4 * Math.PI)) + r;
        add(p.y, () => {
          for (let n = 1; n < 4; n++) cube(p.x - p.dx * n * 13 * (1 - k * 0.7), p.y - p.dy * n * 13 * (1 - k * 0.7), z - 3, (r - n) * (1 - k), i, i % 4 ? SAND[1] : GOLD);
          chunk(p.x, p.y, z, r, p.dx, p.dy, i + p.d * 0.07, i % 4 ? STONE : METAL[2], GOLD);
        });
      });
    },
    // A front of wind: blades that rise in three steps toward the front, the highest in the middle, with a bright edge that leans
    // forward. It starts in the middle and opens to both sides. Long bars of air are drawn along behind it
    clap(f, add) {
      const late = f.age - f.k.wait, long = f.k.time + 0.35, cone = f.k.cone, n = 9, reach = strikeKinds.clap.reach(f);
      if (late < 0) return;
      for (let i = 0; i < n; i++) {
        const side = (i + 0.5) / n * 2 - 1, u = (late - 0.05 * Math.abs(side)) / long, up = easeOut(u * 8) * part((1 - u) * 2.6), b = f.a + cone * side, c = Math.cos(b), q = Math.sin(b), tall = 60 * up * (1 - 0.55 * side * side);
        if (tall < 1) continue;
        const at = (r) => [f.x + c * r, f.y + q * r], front = reach - 8 - 10 * side * side;
        for (const [back, deep, z0, z1, p] of [[34, 13, 0, 0.3, DUSK], [21, 13, 0, 0.62, AIR[2]], [8, 13, 0, 1, AIR[1]], [-3, 12, 0.7, 1.06, AIR[0]]]) {
          const r = front - back, w = Math.max(2, 2 * cone / n * r) * 0.96, [x, y] = at(r);
          if (r > 26) add(y + (z0 ? 8 * q : 0), () => block([[deep / 2, -w * 0.44], [deep / 2, w * 0.44], [-deep / 2, w / 2], [-deep / 2, -w / 2]], x, y, b, tall * z0, tall * z1, p, 1, { flat: true }));
        }
      }
      for (let i = 0; i < 6; i++) {
        const u = late / long, a = part((1 - u) * 2), b = f.a + cone * ((i + 0.5) / 3 - 1) * 0.86, l = (58 + 34 * rnd(i + f.seed)) * part(u * 4) * a, r = reach - 62 - l / 2 - 26 * rnd(i * 3 + 1), x = f.x + Math.cos(b) * r, y = f.y + Math.sin(b) * r, z = 7 + 14 * rnd(i + 5);
        if (r - l / 2 > 34 && l > 6) add(y, () => prism([[l / 2, -2.5], [l / 2, 2.5], [-l / 2, 0.6], [-l / 2, -0.6]], x, y, b, z, z + 5 * a, AIR[i % 2]));
      }
    },
  };
  // The tower of the Obelisk: three blocks, each narrower, with golden bands between them and a golden tip
  function tower(x, y, h, wide = 1) {
    const a = Math.PI / 4 + 0.12, beat = 0.5 + 0.5 * Math.sin(time * 9);
    for (const [size, z0, z1, k] of [[44, 0, 0.32, 0.86], [32, 0.36, 0.62, 0.86], [22, 0.66, 0.84, 0.88]]) {
      const w = size * wide;
      block(box(w, w), x, y, a, h * z0, h * z1, STONE, k);
      block(box(w * k + 1, w * k + 1), x, y, a, h * z1, h * (z1 + 0.04), beat > 0.5 ? METAL[1] : GOLD);
    }
    block(box(18 * wide, 18 * wide), x, y, a, h * 0.88, h, GOLD, 0.12);
  }

  // Afterglow: the line that stays
  function lingering(f) {
    const long = skillList.afterglow.glow.time, a = part((long + 0.18 - f.age) * 6) * part(f.age * 8), p = put(f, Math.min(tip(f.e), f.end), 0, 26), z = put(f, f.end, 0, 26), w = 1 + 0.06 * Math.sin(time * 30);
    for (const [color, wide, strength] of [["#1f7a6a", 30, 0.35], ["#4fc9b4", 15, 0.55], ["#c9fff3", 7, 0.85], ["#ffffff", 3, 1]]) line([p, z], color, wide * w, strength * a);
  }
  const sky = {
    // Hot cubes thrown out behind the tank, which cool down
    backblast(f) {
      on(ctx);
      const u = f.age / 0.5;
      if (u >= 1) return;
      const [x, y] = world(f, 45);
      glow(x, Y(y, 18), 70, "#ff8a3a", 0.8 * (1 - u));
      for (let i = 0; i < 30; i++) { const r = rnd(i + 3), b = f.a + (rnd(i * 3) - 0.5) * 2 * f.k.cone, d = 34 + (f.range - 30) * (0.25 + 0.75 * r) * easeOut(u * 1.3); cube(f.x + Math.cos(b) * d, f.y + Math.sin(b) * d, 8 + 20 * rnd(i * 7) * (1 - u), 17 * (1 - u) * (0.6 + 0.6 * r), i + time * 4, METAL[u < 0.2 ? 0 : u < 0.45 ? 1 : u < 0.7 ? 2 : 3]); }
    },
    // One cut ball that rolls, and a tail of cubes that cool down behind it
    comet(f) {
      if (f.over !== undefined) { on(ctx); scatter(...world(f, f.end), (f.age - f.over) / 0.5, 12, f.seed, 80, 40, 15, METAL); return; }
      on(ctx);
      const d = flownAt(f), big = (0.6 + 0.4 * f.q) * (f.skill === "longburn" ? burnGrown(f, d) ** 1.4 : 1), [x, y] = world(f, d), z = HIGH;
      const tail = Array.from({ length: 22 }, (_, i) => { const k = ((i + 0.5) / 22 + time * 2.2) % 1, wide = 20 * big * (1 - k * 0.5); return { k, i, u: d - 6 - 200 * k, v: (rnd(i * 3) - 0.5) * wide }; }).filter((q) => q.u > 34);
      for (const { k, i, u, v } of tail.sort((a, b) => b.k - a.k)) cube(...world(f, u, v), z - 5 + (rnd(i + 5) - 0.5) * 14, 20 * big * (1 - k) ** 1.2 * (0.6 + 0.5 * rnd(i)), i + time * 3, METAL[k < 0.18 ? 0 : k < 0.42 ? 1 : k < 0.72 ? 2 : 3]);
      glow(x, Y(y, z), 46 * big, "#ff8a3a", 0.7);
      chunk(x, y, z, 15 * big, f.dx, f.dy, d * 0.05, { top: "#fff3cf", side: "#ff7a34" }, METAL[0]);
    },
    cluster(f) {
      on(ctx);
      if (f.age < 0.25) scatter(...world(f, 40), f.age / 0.25, 7, 2, 34, 14, 11, METAL);
      paintMelts(f);
      f.bits.forEach((b, i) => {
        const u = b.gone ? (f.age - b.gone) / 0.45 : 1;
        if (u >= 1) return;
        const r = 25 * Math.sin(Math.min(1, u * 1.5) * Math.PI) ** 0.6, hot = u < 0.12 ? 0 : u < 0.26 ? 1 : u < 0.45 ? 2 : 3;
        if (u < 0.12) glow(b.x, Y(b.y, 14), 70, "#ffb04a", 0.7);
        if (u < 0.66) { chunk(b.x, b.y, 10 + 26 * u, r, Math.cos(i), Math.sin(i), i + u * 3, METAL[hot], METAL[Math.max(0, hot - 1)]); for (const m of [-1, 1]) chunk(b.x + m * 17, b.y + 7 * m, 6 + 16 * u, r * 0.55, 1, 0, i * m + u * 4, METAL[Math.min(3, hot + 1)], METAL[hot]); }
        scatter(b.x, b.y, u, 9, i * 7, 66, 38, 14, METAL);
      });
    },
    wave(f) {
      on(ctx);
      const d = waveAt(f), rise = riseOf(f), half = f.k.half, H = 58 * rise;
      // Cubes of spray that leap off the crest
      for (let i = 0; i < 18; i++) { const k = (time * 1.8 + rnd(i)) % 1, v = (rnd(i + 2) - 0.5) * 1.9 * half; cube(...world(f, d + bow(f, v) + 26 + 46 * k, v), Math.max(0, H * (1 - 0.34 * (v / half) ** 2) + 80 * k * (1 - k) - H * k * k), 8 * (1 - k) * rise, i + k * 4, SEA[i % 3 ? 0 : 1]); }
    },
    lance(f) {
      on(ctx);
      if (f.over === undefined) { const d = flownAt(f), from = Math.max(46, d - 210); if (d - from > 4) ribbon([put(f, d, 0, HIGH), put(f, from, 0, HIGH)], 22, 0, "#4fb4ff", 0.6); spear(f, d, 86 * (0.6 + 0.4 * f.q) * (1 + 0.35 * f.w)); return; }
      const u = (f.age - f.over) / 0.6, p = put(f, f.stop, 0, 20);
      if (u < 0.2) star(p, 46, 4);
      if (u < 1) for (let i = 0; i < 20; i++) {
        const a = i * TAU / 20 + rnd(11 + i), d = 105 * easeOut(u) * (0.4 + 0.8 * rnd(11 + i * 3)), h = 120 * u * (1 - u) * rnd(11 + i * 5), l = (7 + 13 * rnd(11 + i * 7)) * (1 - u * 0.6), b = a + u * 5, c = Math.cos(b), s = Math.sin(b), x = p[0] + Math.cos(a) * d, y = p[1] + Math.sin(a) * d * TILT - h;
        dim(1 - u * u, () => poly([[x + c * l, y + s * l], [x - s * l * 0.3, y + c * l * 0.3], [x - c * l * 0.6, y - s * l * 0.6], [x + s * l * 0.3, y - c * l * 0.3]], i % 3 ? "#cfeeff" : "#6fc4f7"));
      }
    },
    // Splinters as they come out, and again as they break
    fangs(f) {
      on(ctx);
      if (f.age < 0.15) { const p = put(f, tip(f.e), 0, HIGH), u = f.age / 0.15; glow(...p, 54, "#a9dcff", 1 - u); star(p, 26 * (1 - u), 3, "#f2fbff"); }
      for (const p of strikeKinds.fangs.spots(f)) for (const [from, long, count, far] of [[0, 0.35, 4, 44], [f.k.stay, 0.45, 6, 32]]) {
        const u = (f.age - p.at - from) / long;
        if (u <= 0 || u >= 1) continue;
        for (let i = 0; i < count; i++) {
          const n = p.seed + i + from * 40, b = rnd(n) * TAU, d = far * easeOut(u) * (0.4 + 0.6 * rnd(n * 3)), s = 5.5 * (1 - u) * (0.6 + rnd(n * 2)), x = p.x + Math.cos(b) * d, y = Y(p.y + Math.sin(b) * d, 8 + 70 * u * (1 - u) * (0.4 + rnd(n * 7))), q = b + u * 5;
          poly([[x + Math.cos(q) * s * 1.7, y + Math.sin(q) * s * 1.7], [x + Math.cos(q + 2.2) * s, y + Math.sin(q + 2.2) * s], [x + Math.cos(q + 4) * s, y + Math.sin(q + 4) * s]], i % 3 ? "#bfe6ff" : "#ffffff");
        }
      }
    },
    swarm(f) { on(ctx); if (f.age < 0.25) scatter(...world(f, 38), f.age / 0.25, 8, 5, 38, 16, 12, [GOLD, ...SAND]); },
    // A few cubes swept along in front of the wall
    clap(f) {
      on(ctx);
      const u = (f.age - f.k.wait) / (f.k.time + 0.35);
      if (u < 0) return;
      const r = strikeKinds.clap.reach(f), a = part((1 - u) * 1.7);
      for (let i = 0; i < 6; i++) { const b = f.a + f.k.cone * ((i + 0.5) / 3 - 1) * 0.9, d = r + 8 + 22 * rnd(i + f.seed) * part(u * 3); cube(f.x + Math.cos(b) * d, f.y + Math.sin(b) * d, 22 * rnd(i * 5) * a, (8 + 5 * rnd(i * 7)) * a, b + time * 3, AIR[i % 2]); }
    },
    // A beam of light with rings along it
    line(f) {
      on(ctx);
      if (f.skill === "afterglow") lingering(f);
      if (f.age > 0.7) return;
      const from = Math.min(tip(f.e), f.end), u = f.age / 0.7, a = Math.max(0, 1 - u) ** 1.6, p = put(f, from, 0, 26), z = put(f, Math.max(from + 2, f.end), 0, 26), big = 0.45 + 0.55 * f.q;
      ctx.globalCompositeOperation = "lighter";
      for (const [w, c, k] of [[42, "#1f7a6a", 0.5], [22, "#4fc9b4", 0.7]]) line([p, z], c, w * big * (0.35 + 0.65 * a), k * a);
      ctx.globalCompositeOperation = "source-over";
      glow(...p, 100 * a, "#8ff0dc", a);
      line([p, z], "#c9fff3", (10 * a + 1) * big, a); line([p, z], "#ffffff", (5.5 * a + 0.8) * big, Math.min(1, a * 2));
      for (let i = 0; i < 9; i++) { const d = 80 + i * (f.end - 96) / 9; if (d < f.end) dim(a, () => { const r = (10 + 30 * easeOut(u * 1.4)) * (0.75 + 0.5 * rnd(i)) * big; hoop(f, d + 14 * u, r, "#8ff0dc55", 6); hoop(f, d + 14 * u, r, "#ffffff", 2.2); }); }
      if (u < 0.45) for (const d of f.stars) star(put(f, d, 0, HIGH), 42 * (1 - u), 9);
    },
    // Glowing bolts in a fan, tied together by thin arcs: a net of lightning. A bolt goes to everyone it strikes, the others
    // to the edge of its reach
    web(f) {
      on(ctx);
      if (f.wire) paintWire(f);
      if (f.age > 0.45) return;
      const u = f.age / 0.45, a = part((1 - u) * 2.4), beat = Math.floor(f.age / 0.06) * 13 + Math.floor(f.seed * 50), p = put(f, tip(f.e), 0, 23), ends = [];
      const first = f.links.filter(([from]) => !from).map(([, t]) => ({ x: t.x, y: t.y, z: 16, hit: true, a: Math.atan2(t.y - f.y, t.x - f.x) }));
      for (let i = 0; i < 5; i++) { // five ways; one that lies close to somebody who was struck gives way
        const b = f.a + f.k.cone * (i / 2 - 1) * 0.86, r = f.range * (0.92 - 0.05 * (i % 2)), off = (h) => Math.abs(Math.atan2(Math.sin(h.a - b), Math.cos(h.a - b)));
        if (!first.some((h) => off(h) < 0.24)) ends.push({ x: f.x + Math.cos(b) * r, y: f.y + Math.sin(b) * r, z: 12, a: b });
      }
      ends.push(...first);
      const turn = (h) => Math.atan2(Math.sin(h.a - f.a), Math.cos(h.a - f.a)), on2 = (h) => [h.x, Y(h.y, h.z)], half = (h) => { const q = on2(h); return [p[0] + (q[0] - p[0]) * 0.56, p[1] + (q[1] - p[1]) * 0.56]; };
      ends.sort((h, k) => turn(h) - turn(k));
      glow(...p, 70, "#8ff0dc", a);
      ends.forEach((h, i) => {
        const next = ends[i + 1];
        if (next) { arc(half(h), half(next), 1.6, beat + i * 7, a * 0.8, 9); arc(on2(h), on2(next), 1.8, beat + i * 9, a * 0.8, 13); }
        bolt(p, on2(h), h.hit ? 5.5 : 3.2, beat + i * 31, a);
        if (!h.hit) cube(h.x, h.y, 6, 9 * a, h.a + time * 6, AIR[0]);
      });
      f.links.forEach(([from, t], i) => {
        const q = [t.x, Y(t.y, 16)];
        if (from) bolt([from.x, Y(from.y, 16)], q, 4, beat + i * 41, a);
        glow(...q, 52, "#b8fff0", a);
        dim(a, () => star(q, 24 * (1 - 0.4 * u), beat + i));
        scatter(t.x, t.y, u, 6, i * 7, 48, 28, 12, AIR);
      });
    },
  };
  // Ashen Recovery: flakes of ash with a few embers rise at (x, y) and run into the bin at the back of the tank. u: 0 to 1
  const FLAKE = [{ top: "#d8d3cc", side: "#8a837b" }, { top: "#a39c94", side: "#5f5953" }, EMBER[2]];
  function ash(e, x, y, u, seed) {
    on(ctx);
    const bx = e.x - Math.cos(e.angle) * 26, by = e.y - Math.sin(e.angle) * 26;
    for (let i = 0; i < 9; i++) {
      const w = part(u * 1.5 - i * 0.055), k = w * w * (3 - 2 * w), out = Math.sin(w * Math.PI), a = seed + i * 2.4;
      if (w > 0 && w < 1) cube(x + (bx - x) * k + Math.cos(a) * 26 * out, y + (by - y) * k + Math.sin(a) * 20 * out, 12 + 34 * out * (0.5 + 0.5 * rnd(seed + i)), 5 + 5 * rnd(i + seed * 2), a + u * 5, FLAKE[i % 3]);
    }
  }
  // ---------- The Shotguns (shotguns.js) ----------
  const WEDGE = [[15, 0], [0, 7], [-11, 5], [-11, -5], [0, -7]];
  // Fusion: the wedges run together above the enemy into one white hot block, which then goes off
  function paintMelts(f) {
    const { wait } = skillList.fusion.melt;
    for (const m of f.melts || []) {
      const { x, y } = m;
      if (m.gone === undefined) {
        const c = part((f.age - f.k.fuse) / wait);
        for (const b of m.bits) prism(WEDGE, x + b.ox * 1.7 * (1 - c), y + b.oy * 1.7 * (1 - c), b.a, 16 + 14 * c, 24 + 14 * c, METAL[c > 0.5 || Math.sin(time * 34) > 0.2 ? 0 : 2]);
        glow(x, Y(y, 40), 60 * c, "#ffb04a", 0.8);
        chunk(x, y, 40, 17 * c * (1 + 0.07 * Math.sin(time * 40)), 1, 0, time * 5, METAL[c > 0.8 ? 0 : 1], METAL[1]);
        continue;
      }
      const u = (f.age - m.gone) / 0.6, h = u < 0.12 ? 0 : u < 0.28 ? 1 : u < 0.5 ? 2 : 3, r = 34 * Math.sin(Math.min(1, u * 1.5) * Math.PI) ** 0.6;
      if (u >= 1) continue;
      if (u < 0.2) glow(x, Y(y, 20), 150, "#ffb04a", 0.8);
      if (u < 0.66) {
        for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + 0.4, d = 66 * easeOut(u * 2); chunk(x + Math.cos(a) * d, y + Math.sin(a) * d, 14 + 20 * u, r * 0.5, Math.cos(a), Math.sin(a), i + u * 4, METAL[Math.min(3, h + 1)], METAL[h]); }
        chunk(x, y, 26 + 30 * u, r, 1, 0, u * 3, METAL[h], METAL[Math.max(0, h - 1)]);
      }
      scatter(x, y, u, 22, 5, 140, 60, 20, METAL);
    }
  }
  // Live Wire: one bolt from the tank to the enemy it holds
  function paintWire(f) {
    const late = f.snap === undefined ? 0 : f.age - f.snap, a = part(1 - late * 6.6), e = f.e, t = f.wire;
    if (a <= 0 || f.age < 0.08) return;
    const p = put(gun(e), tip(e), 0, 23), q = [t.x, Y(t.y, 16)], beat = calmMotion.matches ? 1 : Math.floor(f.age / 0.06) * 17;
    bolt(p, q, 3.6, beat, a);
    glow(...q, 40, "#b8fff0", a);
    scatter(t.x, t.y, (f.age * 3.3) % 1, 4, beat % 7, 34, 24, 9, AIR);
  }
  // Slug: the block with a tail of stones, and what is left of it
  items.slug = (f, add) => {
    const d = f.over === undefined ? Math.min(f.end, 46 + f.age * f.k.pace) : f.stop, [x, y] = world(f, d);
    if (f.over !== undefined) { const u = (f.age - f.over) / 0.6; if (u < 1) add(y + 8, () => scatter(x, y, u, 20, 7, 110, 50, 19, [STONE, ...SAND, GOLD])); return; }
    add(y + 6, () => {
      for (let i = 11; i >= 0; i--) { const k = (i + 0.5) / 12, u = d - 26 - 120 * k; if (u > 40) cube(...world(f, u, (rnd(i) - 0.5) * 22), 16 + (rnd(i + 4) - 0.5) * 14, 15 * (1 - k), i + time * 6, i % 4 ? SAND[i % 2] : GOLD); }
      prism([[26, -11], [26, 11], [17, 17], [-20, 17], [-26, 12], [-26, -12], [-20, -17], [17, -17]], x, y, f.a, 10, 30, SAND[0]);
      prism([[16, -8], [16, 8], [-16, 8], [-16, -8]], x, y, f.a, 30, 33, GOLD);
    });
  };
  floor.slug = (f) => { on(ctx); if (f.over === undefined) shadow(...world(f, Math.min(f.end, 46 + f.age * f.k.pace)), 18); };
  sky.slug = (f) => { on(ctx); if (f.age < 0.25) scatter(...world(f, 48), f.age / 0.25, 10, 5, 50, 20, 14, [GOLD, ...SAND]); };
  // Short pictures of the skills (flares in shotguns.js). u: 0 to 1
  const RAIL = [{ top: "#ffffff", side: "#a9dcff" }, SEA[1]], PLATE = { top: "#8d5546", side: "#6b3d31" };
  const flare = {
    // A plate goes off to its side
    plate({ x, y, a, seed }, u) {
      const c = Math.cos(a), s = Math.sin(a);
      glow(x, Y(y, 14), 80 * (1 - u), "#ffb04a", 0.8);
      for (let i = 0; i < 20; i++) { const v = a + (rnd(i * 3 + seed) - 0.5) * 1.9, d = (20 + 85 * rnd(i + 3)) * easeOut(u * 1.3); cube(x + Math.cos(v) * d, y + Math.sin(v) * d, 8 + 90 * u * (1 - u) * rnd(i * 7), 15 * (1 - u) * (0.6 + 0.6 * rnd(i + 9)), i + u * 2, i % 4 ? METAL[u < 0.2 ? 0 : u < 0.45 ? 1 : u < 0.7 ? 2 : 3] : PLATE); }
    },
    // Cubes of ice torn along toward the tank
    drag({ x, y, e }, u) {
      const c = Math.cos(e.angle || 0) * 34, s = Math.sin(e.angle || 0) * 34;
      for (let i = 0; i < 16; i++) { const k = (u * 1.6 + rnd(i)) % 1, w = (rnd(i + 4) - 0.5) * 50 * (1 - k * 0.5), gx = e.x + c - x, gy = e.y + s - y, l = Math.hypot(gx, gy) || 1; cube(x + gx * k - gy / l * w, y + gy * k + gx / l * w, 6 + 16 * rnd(i + 8), 12 * Math.sin(k * Math.PI) * (1 - u), i + u * 4, RAIL[i % 2]); }
    },
    ram({ x, y }, u) { scatter(x, y, u, 20, 3, 110, 48, 17, RAIL); },
    // Stones that fly back to the armor
    stones({ x, y, e }, u) {
      for (let i = 0; i < 5; i++) { const w = part(u * 1.25 - i * 0.05), o = Math.sin(w * Math.PI); if (w > 0 && w < 1) cube(x + (e.x - x) * w, y + (e.y - y) * w + (rnd(i) - 0.5) * 30 * o, 14 + 58 * o, 9 + 3 * (i % 2), i + u * 3, i % 3 ? SAND[i % 2] : GOLD); }
    },
    rubble({ x, y }, u) { scatter(x, y, u, 12, 4, 70, 42, 14, [STONE, ...SAND, GOLD]); },
  };
  // Tailwind: cubes of air behind whoever is carried by it
  function draught(e, n) {
    on(ctx);
    const v = Math.hypot(e.vx || 0, e.vy || 0), dx = (e.vx || 0) / (v || 1), dy = (e.vy || 0) / (v || 1);
    if (v > 60) for (let i = 0; i < 4 * n; i++) { const k = (time * 2.4 + rnd(i)) % 1, w = (rnd(i + 3) - 0.5) * 56, d = 40 + 66 * k; cube(e.x - dx * d - dy * w, e.y - dy * d + dx * w, 6 + 10 * rnd(i + 7), 9 * (1 - k), 0, AIR[i % 2]); }
  }
  return { floor, items, sky, charge, furnace, ash, flare, draught, on };
})();
