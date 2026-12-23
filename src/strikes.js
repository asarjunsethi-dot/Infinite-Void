// The attacks of the ships that are neither a stream nor Rift or Thunder: eleven kinds, and the pictures of Furnace.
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
  const s = shipOf(e), k = s.strike, seed = Math.abs(Math.round(d.x * 7 + d.y * 13 + d.a * 1000)) % 997;
  const f = { e, s, k, x: d.x, y: d.y, a: d.a, dx: Math.cos(d.a), dy: Math.sin(d.a), at: time, age: 0, damage, q, seed, done: new Set(), range: s.form.range };
  f.end = wallAhead(f.x, f.y, f.dx, f.dy, f.range); // what flies or rolls ends at the wall
  e.castAt = time;
  strikeKinds[k.kind].begin?.(f, d, struck);
  strikes.push(f);
  playSound(strikeKinds[k.kind].sound, ...(e === player ? [] : [d.x, d.y]));
}
function wallAhead(x, y, dx, dy, range) {
  if (dx) range = Math.min(range, (Math.sign(dx) * HALF - x) / dx);
  if (dy) range = Math.min(range, (Math.sign(dy) * HALF - y) / dy);
  return Math.max(0, range);
}
// Everything that happens at a moment of its own is worked out from the age, never from the length of a frame
function updateStrikes(dt) {
  for (let i = strikes.length - 1; i >= 0; i--) {
    const f = strikes[i], before = f.age;
    f.age = time - f.at;
    if (strikeKinds[f.k.kind].step(f, before, dt)) strikes.splice(i, 1);
  }
}

// ---------- Meeting somebody ----------
const sizeOf = (t) => t.radius || combat.radius;
// Players, bots and shapes, in every game: a shape that stops a spear has to stop it for whoever stands behind it too
const allAbout = (e) => { const list = everyone().filter((t) => t !== e && !t.dead); for (const s of shapes) if (standing(s)) list.push(s); return list; };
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
  shipHit(f.e, t, amount, dx, dy);
}
// How far away the player points: the cursor, or on a phone whoever is in front of the thumb
function spotAhead() {
  const range = tune.range, wall = wallAhead(player.x, player.y, Math.cos(player.angle), Math.sin(player.angle), range);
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
      if (!f.over) for (const { t } of onTheWay(f, f.age === before ? 0 : last, d, f.k.wide)) if (!f.done.has(t)) { f.done.add(t); landStrike(f, t, f.damage, f.dx, f.dy); sparks(t.x, t.y, f.dx, f.dy, "#ffc46b", 8); }
      if (!f.over && d >= f.end) { f.over = f.age; const x = f.x + f.dx * d, y = f.y + f.dy * d; ring(x, y, "#ffb04a", 70, 0.4); sparks(x, y, f.dx, f.dy, "#ffc46b", 12); playSound("boom", x, y); }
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
        ring(p.x, p.y, "#ffd27a", size, 0.35);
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
        if (!f.done.has(t)) { f.done.add(t); shipHit(f.e, t, f.damage, f.dx, f.dy); sparks(t.x, t.y, f.dx, f.dy, "#bfe4ff", 8); }
        shoveAlong(f.k, t, f.dx, f.dy, dt);
      }
      for (const v of [-0.6, 0, 0.6]) pushGrass(f.x + f.dx * d - f.dy * half * v, f.y + f.dy * d + f.dx * half * v, f.dx, f.dy);
      return f.age > f.k.time + 0.25;
    },
  },
  // Water, Sniper: stops in the first one it meets and breaks there
  lance: {
    sound: "lance",
    step(f, before) {
      if (!f.over) {
        const last = Math.min(f.end, 46 + before * f.s.form.pellet), d = flownAt(f), m = onTheWay(f, f.age === before ? 0 : last, d, f.k.wide)[0];
        if (m || d >= f.end) {
          f.over = f.age;
          f.stop = m ? Math.max(20, m.along - m.r * 0.5) : f.end;
          const x = f.x + f.dx * f.stop, y = f.y + f.dy * f.stop;
          for (const t of around(f, x, y, f.k.splash)) {
            const part = m && t === m.t ? 1 : f.k.part, way = part === 1 ? [f.dx, f.dy] : awayFrom(x, y, t, f);
            landStrike(f, t, f.damage * part, ...way, part * f.q * f.k.throws);
            if (canReach(f.e, t)) addFrost(t, f.damage * part * f.k.frost);
          }
          ring(x, y, "#eaf8ff", f.k.splash + 20, 0.45);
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
        const { at, far } = this.rowAt(f, i), a = f.a + f.k.cone * (1 - 0.06 * (f.k.rows - 1 - i)) * ((2 * j + 1) / n - 1), dx = Math.cos(a), dy = Math.sin(a), seed = f.seed + i * 10 + j;
        const x = f.x + dx * far, y = f.y + dy * far;
        if (Math.max(Math.abs(x), Math.abs(y)) < HALF - 10) f.spots.push({ x, y, dx, dy, row: i, seed, at: at + strikeRandom(f, i * 10 + j) * 0.03 });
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
          if (canReach(f.e, t)) addFrost(t, f.damage * f.k.frost);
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
    begin(f, d) { const r = within(d.r, 50, Math.max(50, f.end), Math.min(f.end, f.range * 0.6)); f.tx = f.x + f.dx * r; f.ty = f.y + f.dy * r; },
    step(f) {
      if (!f.up && f.age >= f.k.wait) {
        f.up = true;
        for (const t of around(f, f.tx, f.ty, f.k.size)) landStrike(f, t, f.damage, ...awayFrom(f.tx, f.ty, t, f), f.k.throws);
        ring(f.tx, f.ty, "#d9c3ae", f.k.size * 2, 0.5);
        crumbs(f.tx, f.ty, 45, 14, ["#9c8a7c", "#6e5d52", "#ffb04a"], 170);
        if (nearCamera(f.tx, f.ty, 0)) effects.shake = Math.max(effects.shake, 3);
        playSound("rift", f.tx, f.ty);
      }
      return f.age > f.k.wait + f.k.stay + 0.3;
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
          if (f.done.has(t) || Math.hypot(t.x - f.x, t.y - f.y) > far + sizeOf(t) || !inFan(f.x, f.y, f.a, f.k.cone, t)) continue;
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
    begin(f, d, struck) { f.struck = struck; for (const t of struck) landStrike(f, t, f.damage, f.dx, f.dy); f.stars = struck.map((t) => (t.x - f.x) * f.dx + (t.y - f.y) * f.dy); },
    step: (f) => f.age > 0.7,
  },
  // Air, Shotgun: five arcs share those in front, then jump on. d.r says how many were struck directly
  web: {
    sound: "zap",
    choose(e, s, d) {
      const { cone, most, jump } = s.strike, all = allAbout(e), far = (x, y, t) => Math.hypot(t.x - x, t.y - y) - sizeOf(t);
      const list = all.filter((t) => far(d.x, d.y, t) < s.form.range && inFan(d.x, d.y, d.a, cone, t)).sort((a, b) => !!a.kind - !!b.kind || far(d.x, d.y, a) - far(d.x, d.y, b)).slice(0, s.form.pellets);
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
    },
    step: (f) => f.age > 0.45,
  },
};
const drawStrikes = (layer) => { for (const f of strikes) if (nearCamera(f.tx ?? f.x + f.dx * f.range / 2, f.ty ?? f.y + f.dy * f.range / 2, f.range / 2 + 120)) strikeArt[layer][f.k.kind]?.(f); };
const strikeItems = (items) => { for (const f of strikes) if (nearCamera(f.tx ?? f.x + f.dx * f.range / 2, f.ty ?? f.y + f.dy * f.range / 2, f.range / 2 + 120)) strikeArt.items[f.k.kind]?.(f, (y, draw) => items.push({ y, draw: () => { shipArt.kit.on(ctx); draw(); } })); };

// ---------- How they look ----------
const strikeArt = (() => {
  const { TAU, rnd, poly, dot, line, glow, ribbon, jag, arc, strikeBolt, prism, box, hex, on } = shipArt.kit;
  const HIGH = 24; // how high they fly
  const part = (u) => within(u, 0, 1);
  // A point along and across the aim, on the screen
  const put = (f, u, v = 0, z = 0) => [f.x + u * f.dx - v * f.dy, Y(f.y + u * f.dy + v * f.dx, z)];
  const world = (f, u, v = 0) => [f.x + u * f.dx - v * f.dy, f.y + u * f.dy + v * f.dx];
  const dim = (a, draw) => { const before = ctx.globalAlpha; ctx.globalAlpha = before * part(a); draw(); ctx.globalAlpha = before; };
  const flat = (x, y, turn, draw) => { ctx.save(); ctx.translate(x, Y(y)); ctx.scale(1, TILT); ctx.rotate(turn); draw(); ctx.restore(); };
  const loop = (x, y, r, color, w, alpha) => { if (r > 0 && w > 0) dim(alpha, () => { ctx.strokeStyle = color; ctx.lineWidth = w; ctx.beginPath(); ctx.ellipse(x, Y(y), r, r * TILT, 0, 0, TAU); ctx.stroke(); }); };
  const floorGlow = (x, y, r, color, alpha) => { ctx.save(); ctx.translate(x, Y(y)); ctx.scale(1, TILT); glow(0, 0, r, color, alpha); ctx.restore(); };
  const shadow = (x, y, r) => dim(0.35, () => { ctx.fillStyle = "#000"; ctx.beginPath(); ctx.ellipse(x + 4, Y(y) + 5, r, r * 0.65, 0, 0, TAU); ctx.fill(); });
  const star = (p, r, seed, color = "#ffffff", n = 9) => poly(Array.from({ length: n * 2 }, (_, i) => { const b = i * Math.PI / n + seed, l = i % 2 ? r * 0.32 : r * (0.75 + 0.5 * rnd(seed + i)); return [p[0] + Math.cos(b) * l, p[1] + Math.sin(b) * l * 0.9]; }), color);
  const stamp = (picture, x, y, w, h = w, turn = 0) => { if (!turn) { ctx.drawImage(picture, x - w / 2, y - h / 2, w, h); return; } ctx.save(); ctx.translate(x, y); ctx.rotate(turn); ctx.drawImage(picture, -w / 2, -h / 2, w, h); ctx.restore(); };

  // A round ball of molten metal, white where the light falls
  const emberArt = () => artOf("ember", 40, 40, (q) => { const l = q.createRadialGradient(-6, -7, 0, 0, 0, 19); l.addColorStop(0, "#ffffff"); l.addColorStop(0.4, "#fff3cf"); l.addColorStop(0.75, "#ffb04a"); l.addColorStop(1, "#ff6a1f"); q.fillStyle = l; q.beginPath(); q.arc(0, 0, 19, 0, TAU); q.fill(); });
  // A cut stone: a ball of flat faces. Kept for every step of a turn, because each has eighty of them
  const faces = (() => {
    const k = (1 + Math.sqrt(5)) / 2, one = (p) => { const l = Math.hypot(...p); return p.map((v) => v / l); }, mid = (a, b) => one(a.map((v, i) => v + b[i]));
    const p = [[-1, k, 0], [1, k, 0], [-1, -k, 0], [1, -k, 0], [0, -1, k], [0, 1, k], [0, -1, -k], [0, 1, -k], [k, 0, -1], [k, 0, 1], [-k, 0, -1], [-k, 0, 1]].map(one);
    const rough = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]].map((t) => t.map((i) => p[i]));
    return { rough, fine: rough.flatMap(([a, b, c]) => { const d = mid(a, b), e = mid(b, c), h = mid(c, a); return [[a, d, h], [b, e, d], [c, h, e], [d, e, h]]; }) };
  })();
  const STEPS = 20, HOT = ["#8f4a1c", "#ff9a3a", "#ffe2a0"], ROCK = ["#2e2622", "#75645a", "#cbb7a4"];
  const blend = (a, b, u) => "rgb(" + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - u) + parseInt(b.slice(i, i + 2), 16) * u)) + ")";
  function stoneArt(roll, big, hot) {
    const step = ((Math.round(roll / TAU * STEPS) % STEPS) + STEPS) % STEPS, size = big ? 84 : 28, r = size / 2 - 2;
    return artOf(`stone${step}/${big}/${hot}`, size, size, (q) => {
      const [low, middle, high] = hot ? HOT : ROCK, turn = step * TAU / STEPS, c = Math.cos(turn), s = Math.sin(turn), ca = Math.cos(0.6), sa = Math.sin(0.6);
      const at = ([X, Y2, Z]) => { const k = 1 - 0.2 * rnd(Math.round(X * 40 + Y2 * 90 + Z * 170) + 5), x = X * c - Y2 * s, y = X * s + Y2 * c; return [x * k, (y * ca - Z * sa) * k, (y * sa + Z * ca) * k]; };
      for (const face of faces[big ? "fine" : "rough"]) {
        const [a, b, d] = face.map(at), u = b.map((v, i) => v - a[i]), v = d.map((w, i) => w - a[i]);
        let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
        const l = Math.hypot(...n) || 1, out = n[0] * a[0] + n[1] * a[1] + n[2] * a[2] < 0 ? -1 : 1;
        n = n.map((w) => w / l * out);
        if (n[2] < 0) continue;
        const e = part(0.5 + 0.5 * (n[0] * -0.5 + n[1] * -0.65 + n[2] * 0.57));
        q.fillStyle = q.strokeStyle = e < 0.55 ? blend(low, middle, e / 0.55) : blend(middle, high, (e - 0.55) / 0.45);
        q.lineWidth = 0.7;
        q.beginPath(); for (const w of [a, b, d]) q.lineTo(w[0] * r, w[1] * r); q.closePath(); q.fill(); q.stroke();
      }
      if (!big) return;
      q.strokeStyle = "#ff9a3a"; q.lineWidth = 2.2; q.globalAlpha = 0.9; // light in its cracks, which turns with it
      for (let i = 0; i < 3; i++) { const b = turn + i * 2.1; q.beginPath(); for (const j of [0, 0.3, 0.6, 0.9]) q.lineTo(Math.cos(b + j * 0.5) * r * (0.25 + j * 0.55), Math.sin(b + j * 0.5) * r * (0.25 + j * 0.55)); q.stroke(); }
    });
  }
  const DUST = "#84736a";
  const dust = (x, y, z, r, alpha) => dim(alpha, () => { const p = Y(y, z); dot(x, p, r, "#5b4d44"); dot(x - r * 0.08, p - r * 0.12, r * 0.86, DUST); dot(x - r * 0.24, p - r * 0.32, r * 0.5, "#ab9a8f"); });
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

  const charging = {
    comet(e) { on(ctx); const f = gun(e), c = e.load, p = put(f, tip(e) + 6, 0, HIGH + 2); glow(...p, 20 + 46 * c, "#ff7a3a", 0.9); drops(p, time, ["#ffd27a"], 0); stamp(emberArt(), ...p, 2 * (3 + 11 * c)); },
    lance(e) { on(ctx); const f = gun(e), c = e.load; spear(f, tip(e) + 26 * c, 12 + 74 * c); drops(put(f, tip(e) + 18, 0, HIGH), time, ["#dff4ff"], 3, 48); },
    line(e) {
      on(ctx);
      const f = gun(e), c = e.load, from = tip(e), p = put(f, from, 0, 26), far = classOf(e).range;
      for (const m of [-1, 1]) line([p, put(f, far, m * 46 * (1 - c), 26)], "#b8fff0", 1.2, 0.2 + 0.45 * c);
      glow(...p, 16 + 34 * c, "#7fe8d2", 1);
      for (let i = 0; i < 3; i++) { const k = (time * 1.6 + i / 3) % 1; dim(k, () => hoop(f, from + 12 + 24 * (1 - k), 26 * (1 - k) + 2, "#eafffa", 2)); }
      dot(...p, 3 + 5 * c, "#ffffff");
    },
  };
  // A circle that stands upright across the aim
  function hoop(f, u, r, color, w) {
    ctx.strokeStyle = color; ctx.lineWidth = w; ctx.beginPath();
    for (let i = 0; i <= 18; i++) ctx.lineTo(...put(f, u, Math.cos(i * TAU / 18) * r, 26 + Math.sin(i * TAU / 18) * r * 0.9));
    ctx.stroke();
  }

  // ---------- Furnace: a stream, but painted here ----------
  const fanArt = (far) => artOf("furnaceFan" + far, far * 2, far * 2, (q) => {
    const l = q.createRadialGradient(30, 0, 10, 0, 0, far);
    l.addColorStop(0, "#fff3cfcc"); l.addColorStop(0.35, "#ff9a3a77"); l.addColorStop(0.75, "#ff5a1f33"); l.addColorStop(1, "#ff5a1f00");
    q.fillStyle = l; q.beginPath(); q.moveTo(26, 0); q.arc(0, 0, far, -0.55, 0.55); q.closePath(); q.fill();
  });
  function furnaceFloor(e) {
    const far = classOf(e).range, r = far * e.jet;
    dim(e.jet, () => flat(e.x, e.y, e.angle, () => ctx.drawImage(fanArt(far), -r, -r, r * 2, r * 2)));
  }
  const metals = [{ top: "#ffffff", side: "#ffe2a0" }, { top: "#ffe2a0", side: "#ff9a3a" }, { top: "#ff9a3a", side: "#c2441c" }, { top: "#a83a22", side: "#4a1c14" }];
  function furnace(e) {
    on(ctx);
    const f = gun(e), far = classOf(e).range * e.jet, t = time;
    for (let i = 0; i < 4; i++) glow(...put(f, far * (0.28 + i * 0.19), 0, 18), 34 + i * 15, "#ff6326", 0.5 * e.jet);
    const bits = Array.from({ length: 70 }, (_, i) => [(t * (1.3 + 0.5 * rnd(i + 3)) + rnd(i)) % 1, i]).sort((a, b) => b[0] - a[0]);
    for (const [u, i] of bits) {
      const a = e.angle + (rnd(i * 5) - 0.5) * 1.04, d = 42 + (far - 50) * u, s = (4 + 10 * Math.sin(Math.min(1, u * 1.15) * Math.PI * 0.72)) * (0.6 + 0.7 * rnd(i + 8)), z = 20 * (1 - u) ** 1.5 + 20 * u * rnd(i + 2) ** 2;
      if (d < 42) continue;
      dim(Math.min(1, (1 - u) * 3), () => prism(box(s, s), e.x + Math.cos(a) * d, e.y + Math.sin(a) * d, i + t * 5, z, z + s * 0.9, metals[u < 0.22 ? 0 : u < 0.5 ? 1 : u < 0.78 ? 2 : 3]));
    }
    glow(...put(f, 44, 0, HIGH), 34, "#fff3cf", e.jet);
  }

  const floor = {
    comet(f) {
      const d = flownAt(f), last = f.end / f.s.form.pellet;
      on(ctx);
      for (let u = 60; u < d - 8; u += 13) {
        const i = Math.round(u), fade = part((f.k.burns + Math.min(last, u / f.s.form.pellet) - f.age) * 2.2), s = (6 + 6 * rnd(i + 2)) * fade * (0.6 + 0.4 * f.q);
        if (fade <= 0) continue;
        const p = put(f, u, (rnd(i) - 0.5) * 17, 2 + 2 * Math.sin(time * 7 + i));
        if (i % 2) floorGlow(p[0], p[1] / TILT, 26, "#ff6326", 0.75 * fade);
        dot(p[0], p[1] + 2, s * 0.62, "#a83a18"); dot(...p, s * 0.58, rnd(i + 7) > 0.45 ? "#ffd27a" : "#ff7a34"); dot(p[0] - s * 0.15, p[1] - s * 0.18, s * 0.24, "#fff3cf");
      }
    },
    cluster(f) {
      on(ctx);
      f.bits.forEach((b, i) => {
        if (!b.gone) { const p = strikeKinds.cluster.where(f, i); floorGlow(p.x, p.y, 28 + 9 * Math.sin(time * 34 + i), "#ff5a1f", 0.85); return; }
        const u = (f.age - b.gone) / 0.4;
        if (u < 1) { floorGlow(b.x, b.y, 40 * (1 + u), "#ff8a3a", 1 - u); loop(b.x, b.y, 34 * (0.5 + 1.2 * easeOut(u)), "#ffd27a", 5 * (1 - u), 1 - u); }
      });
    },
    wave(f) {
      on(ctx);
      const d = waveAt(f), rise = riseOf(f), half = f.k.half, u = f.age / f.k.time;
      dim(0.75 * rise, () => { for (let i = 0; i < 12; i++) { const v = (i - 5.5) / 6 * half; ribbon([put(f, d + bow(f, v) - 20, v), put(f, d + bow(f, v) - 150 * Math.min(1, u * 3), v * 0.95)], 17, 3, i % 2 ? "#3f9fe6" : "#2a78bd", 0.45); } });
      for (let i = 0; i < 14; i++) { const v = (rnd(i) - 0.5) * 2 * half, k = (time + rnd(i + 3)) % 1, p = put(f, d + bow(f, v) - 40 - 90 * k, v); dim((1 - k) * rise, () => { ctx.fillStyle = "#d9f1ff"; ctx.beginPath(); ctx.ellipse(...p, 9 * (1 - k) + 2, 3.5, 0, 0, TAU); ctx.fill(); }); }
    },
    lance(f) {
      on(ctx);
      const d = f.over === undefined ? flownAt(f) : f.stop, late = f.over === undefined ? 0 : (f.age - f.over) / 0.8, a = part(1.2 - late * 1.2);
      if (d > 60) ribbon([put(f, 50), put(f, d)], 5, 17, "#9ad8ff", 0.35 * a);
      for (let u = 60, i = 0; u < d; u += 22, i++) dim(a * 0.8, () => dot(...put(f, u, (rnd(i) - 0.5) * 20), 1 + 2.4 * rnd(i + 3), "#e4f6ff"));
      if (f.over === undefined) return;
      const [x, y] = world(f, f.stop);
      floorGlow(x, y, 92 * easeOut(late * 3), "#9ad8ff", 1 - late);
      loop(x, y, 20 + 80 * easeOut(late * 1.6), "#eaf8ff", 5, 1 - late * 1.6);
    },
    boulder(f) {
      on(ctx);
      const d = Math.min(rolledAt(f), Math.max(46, f.end - 24)), a = part((f.k.time + 0.6 - f.age) * 3);
      if (d > 66) ribbon([put(f, 58), put(f, d)], 22, 38, "#15171c", 0.75 * a);
      for (let u = 74, i = 0; u < d - 10; u += 15, i++) dim(a, () => prism(hex(3 + 4 * rnd(i)), ...world(f, u, (i % 2 ? 1 : -1) * (20 + 9 * rnd(i + 3))), i, 0, 4, { top: DUST, side: "#3d332d" }));
      const [x, y] = world(f, d);
      dim(0.5 * a, () => { ctx.fillStyle = "#000"; ctx.beginPath(); ctx.ellipse(x + 12, Y(y) + 11, 42, 25, 0, 0, TAU); ctx.fill(); });
    },
    obelisk(f) {
      on(ctx);
      const c = part(f.age / f.k.wait), x = f.tx, y = f.ty, k = part((f.k.wait + 0.35 - f.age) * 3), late = f.age - f.k.wait;
      if (k > 0) {
        floorGlow(x, y, f.k.size + 14, "#ffcf7a", (0.4 + 0.5 * c) * k);
        loop(x, y, f.k.size, "#ffcf7a", 2.6, k);
        loop(x, y, f.k.size * (1 + 1.1 * (1 - c)), "#fff0d8", 2, c * k);
        flat(x, y, time * 1.6, () => dim(k, () => { ctx.strokeStyle = "#ffcf7a"; ctx.lineWidth = 2; ctx.strokeRect(-32, -32, 64, 64); ctx.rotate(Math.PI / 4); ctx.strokeRect(-32, -32, 64, 64); }));
      }
      if (late > 0) floorGlow(x, y, 95, "#ffb04a", part((f.k.stay + 0.3 - late) * 4) * 0.9);
    },
    clap(f) {
      const u = (f.age - f.k.wait) / (f.k.time + 0.35);
      if (u < 0) return;
      on(ctx);
      const r = strikeKinds.clap.reach(f), a = part((1 - u) * 1.7);
      flat(f.x, f.y, f.a, () => dim(a, () => { ctx.drawImage(clapArt(), -r, -r, r * 2, r * 2); }));
      for (let i = 0; i < 9; i++) { const b = f.a - 0.75 + i * 0.1875, p = (k) => [f.x + Math.cos(b) * k, Y(f.y + Math.sin(b) * k)]; ribbon(jag(p(50), p(Math.max(52, r)), i * 7 + f.seed, 12), 1, 4, "#c9fff3", 0.7 * a); }
    },
    line(f) { on(ctx); const a = (1 - f.age / 0.7) ** 1.6, from = Math.min(tip(f.e), f.end); ribbon([put(f, from), put(f, f.end)], 30, 30, "#5fd9c4", 0.13 * a); ribbon([put(f, from), put(f, f.end)], 9, 9, "#d8fff6", 0.22 * a); },
    web(f) { on(ctx); const u = f.age / 0.45; for (const [, t] of f.links) { floorGlow(t.x, t.y, 66, "#3fae9a", 0.9 * (1 - u)); loop(t.x, t.y, 24 + 34 * u, "#d8fff6", 3, 1 - u); } },
    // Frost that spreads around every fang
    fangs(f) {
      on(ctx);
      for (const p of strikeKinds.fangs.spots(f)) {
        const u = f.age - p.at, a = part((f.k.stay + 0.45 - u) * 2.2);
        if (u < 0 || a <= 0) continue;
        const r = (30 + p.row * 4) * easeOut(u * 7), edge = (k) => Array.from({ length: 16 }, (_, i) => { const b = i * TAU / 16, d = r * k * (i % 2 ? 0.68 : 0.92 + 0.3 * rnd(p.seed + i)); return [p.x + Math.cos(b) * d, Y(p.y + Math.sin(b) * d)]; });
        dim(a * 0.35, () => poly(edge(1), "#6fb9e8"));
        dim(a * 0.45, () => poly(edge(0.6), "#cfeeff"));
      }
    },
    swarm(f) { on(ctx); eachPiece(f, (p, b, i, u) => { if (!b.gone) shadow(p.x, p.y, 8); }); },
  };
  const clapArt = () => artOf("clapFan", 400, 400, (q) => { const l = q.createRadialGradient(0, 0, 70, 0, 0, 200); l.addColorStop(0, "#5fd9c400"); l.addColorStop(0.75, "#8ff0dc55"); l.addColorStop(1, "#eafffa"); q.fillStyle = l; q.beginPath(); q.moveTo(0, 0); q.arc(0, 0, 200, -0.8, 0.8); q.closePath(); q.fill(); });
  // u: 0 to 1 on its way, and once it is gone 0 to 1 of its end
  function eachPiece(f, draw) { f.bits.forEach((b, i) => { const u = b.gone ? (f.age - b.gone) / 0.3 : f.age / f.k.time; if (!b.gone || u < 1) draw(b.gone ? b : pieceOf(f, i, u), b, i, u); }); }
  const riseOf = (f) => { const u = f.age / (f.k.time + 0.25); return easeOut(u * 5) * part((1 - u) * 4); };
  const bow = (f, v) => -((v / f.k.half) ** 2) * 28;

  // The wave: back slope, shoulder, crest and the lip that falls over
  const slope = [[-58, 0], [-38, 0.3], [-20, 0.7], [-4, 0.95], [12, 1], [27, 0.88], [34, 0.62]], blues = ["#1b5a99", "#256fb4", "#2f8fdc", "#55b4f7", "#9bdaff", "#e4f6ff"];
  const items = {
    wave(f, add) {
      const d = waveAt(f), rise = riseOf(f), half = f.k.half, H = 60 * rise, N = 18, t = time;
      if (rise <= 0.02) return;
      const tall = (v) => H * (1 - 0.3 * (v / half) ** 2) * (1 + 0.07 * Math.sin(v * 0.13 + t * 9)), at = ([a, b], v) => put(f, d + bow(f, v) + a, v, b * tall(v));
      const order = f.dy < -0.1 ? [5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5]; // what is further away first
      for (let j = 0; j < N; j++) {
        const v0 = -half + j * 2 * half / N, v1 = v0 + 2 * half / N, over = 0.9 * (f.dx < 0 ? -1 : 1), va = over < 0 ? v0 + over : v0, vb = over > 0 ? v1 + over : v1;
        add(world(f, d + bow(f, v0), (v0 + v1) / 2)[1], () => {
          for (const k of order) poly([at(slope[k], va), at(slope[k + 1], va), at(slope[k + 1], vb), at(slope[k], vb)], blues[k]);
          const p = at([24 + 7 * Math.sin(j * 2 + t * 13), 1], v0 + 4);
          dot(p[0], p[1], (6.5 + 3.5 * rnd(j)) * rise, "#bfe6ff"); dot(p[0] - 1, p[1] - 3, (4.8 + 2.5 * rnd(j + 4)) * rise, "#ffffff");
          const z = ((t * 1.7 + rnd(j * 3)) % 1) * 4, i = Math.floor(z), e = z - i, m = (a) => [slope[i][0] * (1 - a) + slope[i + 1][0] * a, slope[i][1] * (1 - a) + slope[i + 1][1] * a];
          if (f.dy > -0.5) line([at(m(e), v0 + 4), at(m(Math.min(1, e + 0.4)), v0 + 4)], "#d9f1ff", 2, 0.7);
        });
      }
      // Its cut side, where the curl can be seen
      const v = f.dx < 0 ? -half : half;
      if (Math.abs(f.dx) > 0.25) add(world(f, d + bow(f, v), v)[1] + 1, () => {
        poly([...slope, [24, 0.55], [13, 0.62], [8, 0.38], [16, 0.14], [34, 0]].map((q) => at(q, v)), "#2474ba");
        poly([[-38, 0], [-22, 0.45], [-6, 0.74], [10, 0.82], [20, 0.74], [8, 0.66], [0, 0.42], [6, 0.12], [18, 0]].map((q) => at(q, v)), "#4fb4ff");
      });
    },
    lance(f, add) {
      if (f.over === undefined) return;
      const late = f.age - f.over, [x, y] = world(f, f.stop);
      for (let i = 0; i < 9; i++) { const a = i * TAU / 9 + 0.3, py = y + Math.sin(a) * 40; add(py, () => crystal(x + Math.cos(a) * 40, py, 6 + 3 * rnd(i), (18 + 20 * rnd(i + 2)) * easeOut(late * 6) * part((0.8 - late) * 4), Math.cos(a) * 17)); }
    },
    cluster(f, add) {
      f.bits.forEach((b, i) => {
        if (b.gone) return;
        const p = strikeKinds.cluster.where(f, i), u = part(f.age / f.k.fly), z = 5 + 22 * (1 - easeOut(u)) + 13 * Math.sin(u * Math.PI) + (b.on ? 10 : 0), c = Math.cos(p.a + 0.4), s = Math.sin(p.a + 0.4) * 0.9;
        add(p.y + (b.on ? 30 : 0), () => {
          const x = p.x, y = Y(p.y, z);
          if (u < 1 && !b.on) line([[x, y], [x - Math.cos(p.a) * 40, y - Math.sin(p.a) * 34]], "#ff8a3a", 6, 0.6);
          poly([[x + c * 17, y + s * 17], [x - s * 6, y + c * 6], [x - c * 13, y - s * 13]], "#a83a18");
          poly([[x + c * 17, y + s * 17], [x + s * 6, y - c * 6], [x - c * 13, y - s * 13]], Math.sin(time * 34 + i) > 0.2 && u === 1 ? "#ffffff" : "#ffb04a");
        });
      });
    },
    boulder(f, add) {
      const d = Math.min(rolledAt(f), Math.max(46, f.end - 24)), a = part((f.k.time + 0.6 - f.age) * 3), r = f.k.wide + 2, grow = easeOut(f.age * 9), [x, y] = world(f, d), turn = (f.dx < 0 ? -1 : 1) * d / r;
      add(y + 8, () => dim(a, () => stamp(stoneArt(turn, true, false), x, Y(y, r * 0.9 + Math.abs(Math.sin(d * 0.05)) * 6 * part(1 - f.age / f.k.time)), r * 2.1 * grow)));
      if (f.age < f.k.time) for (let i = 0; i < 10; i++) { const k = (time * 2.2 + rnd(i)) % 1, [px, py] = world(f, d - 26 - 60 * k, (rnd(i + 2) - 0.5) * 52); if (d - 26 - 60 * k > 30) add(py, () => dust(px, py, 4 + 22 * k, 7 + 13 * k, 0.8 * (1 - k))); }
    },
    obelisk(f, add) {
      const late = f.age - f.k.wait, x = f.tx, y = f.ty, end = part((f.k.stay + 0.3 - late) * 4), grow = part(late * 10) * (1 + 0.1 * Math.max(0, 1 - late * 5)) * end;
      if (late < 0 || grow < 0.02) return;
      for (let i = 0; i < 8; i++) { const b = i * TAU / 8 + 0.2, px = x + Math.cos(b) * 44, py = y + Math.sin(b) * 40; add(py, () => shipArt.slab(px, py, i % 4, 0.1, 1, grow, Math.cos(b) < 0)); }
      add(y + 6, () => needle(x, y, 150 * grow));
      if (late < 0.6) for (let i = 0; i < 9; i++) { const b = i * TAU / 9 + rnd(i), r = 74 * (0.55 + 0.6 * easeOut(late / 0.6)), px = x + Math.cos(b) * r, py = y + Math.sin(b) * r; add(py, () => dust(px, py, 6 + 22 * late, 9 + 9 * rnd(i + 5), 0.8 * (1 - late / 0.6))); }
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
      eachPiece(f, (p, b, i, u) => {
        const k = easeOut(u), r = 6 + 6 * rnd(i + 5);
        if (b.gone) { add(b.y, () => dust(b.x, b.y, 5 + 9 * u, 5 + 9 * u, 0.6 * (1 - u))); return; }
        const z = (k < 0.6 ? HIGH * (1 - k / 0.6) : 16 * Math.sin((k - 0.6) / 0.4 * Math.PI)) + r * 0.6;
        add(p.y, () => {
          const y = Y(p.y, z);
          ribbon([[p.x, y], [p.x - p.dx * 54 * (1 - k * 0.8), y - p.dy * 44 * (1 - k * 0.8)]], r * 1.3, 0, i % 3 ? "#cbb7a4" : "#ff9a3a", 0.55);
          stamp(stoneArt(i + p.d * 0.07, false, i % 4 === 0), p.x, y, r * 2.2);
        });
      });
    },
  };
  // The needle of the Obelisk: four faces, gold lines and a burning tip
  function needle(x, y, h) {
    const w = 19, n = 12, p = (u, v, z) => [x + u, Y(y + v, z)], L = p(-w, 0, 0), F = p(2, w, 0), R = p(w, 0, 0), l2 = p(-n, 0, h * 0.84), f2 = p(1, n, h * 0.84), r2 = p(n, 0, h * 0.84), top = p(0, 0, h);
    poly([L, F, f2, l2], "#8f7c6f"); poly([F, R, r2, f2], "#453a34"); poly([l2, f2, top], "#ffe2a0"); poly([f2, r2, top], "#e0a660");
    line([F, f2], "#cbb7a4", 1.5);
    for (let i = 1; i < 6; i++) {
      const k = i / 6.6, m = (A, B) => [A[0] + (B[0] - A[0]) * k, A[1] + (B[1] - A[1]) * k], q = m(L, l2), c = m(F, f2), r = m(R, r2), beat = 0.55 + 0.45 * Math.sin(time * 9 - i);
      line([[(q[0] * 3 + c[0]) / 4, (q[1] * 3 + c[1]) / 4], [(q[0] + c[0]) / 2, (q[1] + c[1]) / 2 - (i % 2 ? 9 : -6)], [(q[0] + 3 * c[0]) / 4, (q[1] + 3 * c[1]) / 4]], "#ffcf7a", 2.4, beat);
      line([[(c[0] * 3 + r[0]) / 4, (c[1] * 3 + r[1]) / 4], [(c[0] + r[0] * 3) / 4, (c[1] + r[1] * 3) / 4]], "#e0a660", 1.8, beat * 0.8);
    }
    glow(...p(0, 0, h * 0.92), 42, "#ffb04a", 0.8);
  }

  const sky = {
    // One round ball, and a tail in three layers: round in front, thin at its end, each one shape so that no seam shows
    comet(f) {
      on(ctx);
      const late = f.over === undefined ? 0 : (f.age - f.over) / 0.28, a = 1 - late;
      if (a <= 0) return;
      const d = flownAt(f), tail = Math.min(d - 46, 250), p = put(f, d, 0, HIGH), z = put(f, d - Math.max(1, tail), 0, HIGH), ax = p[0] - z[0], ay = p[1] - z[1], l = Math.hypot(ax, ay) || 1, ux = ax / l, uy = ay / l, big = 0.6 + 0.4 * f.q;
      const drop = (m, sway, w, color, alpha) => {
        const up = [], low = [];
        for (let i = 0; i <= 20; i++) { const k = i / 20, s = Math.sin(k * 9 - time * 30 + m) * 7 * k * sway, h = w * (1 - k) ** 0.8, x = p[0] - ax * k - uy * s, y = p[1] - ay * k + ux * s; up.push([x + uy * h, y - ux * h]); low.unshift([x - uy * h, y + ux * h]); }
        const nose = Array.from({ length: 11 }, (_, i) => { const b = Math.PI / 2 - (i + 1) * Math.PI / 12, u = Math.cos(b) * w, v = Math.sin(b) * w; return [p[0] + ux * u - uy * v, p[1] + uy * u + ux * v]; });
        dim(alpha, () => poly([...up, ...low, ...nose], color));
      };
      ctx.globalCompositeOperation = "lighter";
      drop(0, 1, 27 * big, "#c2331f", 0.55 * a); drop(2, 1.2, 20 * big, "#ff7a3a", 0.7 * a); drop(4, 0.6, 12 * big, "#ffe2a0", 0.8 * a);
      ctx.globalCompositeOperation = "source-over";
      if (late > 0) return;
      glow(...p, 74 * big, "#ff8a3a", 1);
      for (let i = 0; i < 12; i++) { const v = (time * 3 + rnd(i)) % 1, s = (rnd(i + 5) - 0.5) * 54 * v; dim(1 - v, () => dot(p[0] - ux * 150 * v - uy * s, p[1] - uy * 150 * v + ux * s, 3.2 * (1 - v) + 0.6, i % 2 ? "#ffd27a" : "#ff8a3a")); }
      stamp(emberArt(), ...p, 32 * big);
    },
    cluster(f) {
      on(ctx);
      if (f.age < 0.15) { const p = put(f, 48, 0, HIGH), u = f.age / 0.15; glow(...p, 60, "#ffb04a", 1 - u); star(p, 28 * (1 - u), 2, "#fff8e4"); }
      for (const [i, b] of f.bits.entries()) {
        const u = b.gone ? (f.age - b.gone) / 0.4 : 1;
        if (u >= 1) continue;
        const p = [b.x, Y(b.y, 10)];
        glow(...p, 66, "#ff7a3a", 1 - u);
        if (u < 0.35) star(p, 34 * (0.8 + u * 2), i, "#fff8e4");
        for (let n = 0; n < 6; n++) { const a = n * TAU / 6 + rnd(i * 7 + n), d = 56 * easeOut(u), h = 10 + 130 * u * (1 - u) * rnd(i + n * 2), s = 7 * (1 - u); dim(1 - u * u, () => prism(box(s, s), b.x + Math.cos(a) * d, b.y + Math.sin(a) * d, u * 8 + n, h, h + s, metals[n % 2 ? 1 : 2])); }
      }
    },
    wave(f) {
      on(ctx);
      const d = waveAt(f), rise = riseOf(f), half = f.k.half, H = 60 * rise;
      for (let i = 0; i < 30; i++) { const k = (time * 1.8 + rnd(i)) % 1, v = (rnd(i + 2) - 0.5) * 2 * half; dim((1 - k) * rise, () => dot(...put(f, d + bow(f, v) + 26 + 46 * k, v, H * (1 - 0.3 * (v / half) ** 2) + 70 * k * (1 - k) - H * k * k), 3.6 * (1 - k) + 1, i % 3 ? "#eaf8ff" : "#7fcbff")); }
    },
    lance(f) {
      on(ctx);
      if (f.over === undefined) { const d = flownAt(f), from = Math.max(46, d - 210); if (d - from > 4) ribbon([put(f, d, 0, HIGH), put(f, from, 0, HIGH)], 22, 0, "#4fb4ff", 0.6); spear(f, d, 86 * (0.6 + 0.4 * f.q)); return; }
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
    swarm(f) { on(ctx); if (f.age < 0.2) { const p = put(f, 50, 0, HIGH), u = f.age / 0.2; glow(...p, 60, "#ffb04a", 1 - u); if (u < 0.5) star(p, 36, 5, "#fff0d8"); } },
    // Three walls behind each other, the first the brightest
    clap(f) {
      on(ctx);
      const wait = f.k.wait, u = (f.age - wait) / (f.k.time + 0.35), beat = Math.floor(time * 22), p = put(f, 46, 0, HIGH);
      if (u < 0) { const c = part(f.age / wait); for (const m of [-1, 1]) { const q = put(f, 44, m * (46 - 36 * c), HIGH); glow(...q, 18 + 24 * c, "#8ff0dc", 0.9); dot(...q, 3 + 4 * c, "#ffffff"); arc(q, p, 1.6, beat + m, 1, 8); } return; }
      const r = strikeKinds.clap.reach(f), a = part((1 - u) * 1.7), at = (b, k, z) => [f.x + Math.cos(f.a + b) * k, Y(f.y + Math.sin(f.a + b) * k, z)];
      for (const [k, h, strong] of [[1, 58, 1], [0.86, 42, 0.55], [0.72, 28, 0.3]]) {
        const spots = Array.from({ length: 17 }, (_, i) => -f.k.cone + f.k.cone * i / 8), low = spots.map((b) => at(b, r * k, 0)), top = spots.map((b, i) => at(b, r * k, h * Math.sin((0.12 + 0.76 * i / 16) * Math.PI)));
        dim(a * strong * 0.45, () => poly([...low, ...[...top].reverse()], "#8ff0dc"));
        line(top, "#ffffff", 3.4 * strong, a * strong); line(low, "#d8fff6", 5 * strong, a * strong);
      }
      for (let i = 0; i < 8; i++) { const b = -0.75 + i * 0.19, h = 12 + 34 * rnd(beat + i); arc(at(b, r, h), at(b + 0.2, r, 46 - h * 0.6), 2.2, beat + i * 5, a, 14); }
      if (u < 0.25) { glow(...p, 120, "#8ff0dc", 1 - u * 4); star(p, 50, 7); }
    },
    line(f) {
      on(ctx);
      const from = Math.min(tip(f.e), f.end), u = f.age / 0.7, a = Math.max(0, 1 - u) ** 1.6, p = put(f, from, 0, 26), z = put(f, Math.max(from + 2, f.end), 0, 26), big = 0.45 + 0.55 * f.q;
      ctx.globalCompositeOperation = "lighter";
      for (const [w, c, k] of [[42, "#1f7a6a", 0.5], [22, "#4fc9b4", 0.7]]) line([p, z], c, w * big * (0.35 + 0.65 * a), k * a);
      ctx.globalCompositeOperation = "source-over";
      glow(...p, 100 * a, "#8ff0dc", a);
      line([p, z], "#c9fff3", (10 * a + 1) * big, a); line([p, z], "#ffffff", (5.5 * a + 0.8) * big, Math.min(1, a * 2));
      for (let i = 0; i < 9; i++) { const d = 80 + i * (f.end - 96) / 9; if (d < f.end) dim(a, () => { const r = (10 + 30 * easeOut(u * 1.4)) * (0.75 + 0.5 * rnd(i)) * big; hoop(f, d + 14 * u, r, "#8ff0dc55", 6); hoop(f, d + 14 * u, r, "#ffffff", 2.2); }); }
      if (u < 0.45) for (const d of f.stars) star(put(f, d, 0, HIGH), 42 * (1 - u), 9);
    },
    web(f) {
      on(ctx);
      const a = part((1 - f.age / 0.45) * 2.2), beat = Math.floor(time * 20), p = put(f, 44, 0, 25), at = (t) => [t.x, Y(t.y, 14)];
      glow(...p, 66, "#8ff0dc", a);
      for (let i = 0; i < 4; i++) { const b = f.a + [-0.62, -0.2, 0.23, 0.64][i], d = 120 + 55 * rnd(beat + i * 3), e = [f.x + Math.cos(b) * d, Y(f.y + Math.sin(b) * d, 8)]; arc(p, e, 2, beat + i * 19, a * 0.9, 26); glow(...e, 22, "#8ff0dc", a); }
      f.links.forEach(([from, t], i) => {
        const z = at(t);
        if (from) for (let k = 0; k < 2; k++) arc(at(from), z, 3 - k * 1.4, beat + i * 9 + k * 23, a, 24 + k * 14); else strikeBolt(p, z, 4.6, beat * 3 + i * 41, a);
        dim(a, () => star(z, 24 + 9 * rnd(beat + i), beat + i, "#ffffff", 7));
      });
    },
  };
  return { floor, items, sky, charging, furnace, furnaceFloor };
})();
