// Balance check: plays thousands of duels between builds, with the numbers the game really uses.
// Run from the repository folder:  node tools/balance.js [duels per pair]
//
// The simulated players strafe, keep the distance their gun wants, lead their shots and miss like
// people do. It compares builds with each other; it does not replace real players. Not simulated:
// grass, shapes, focusing and fights with more than two tanks. That leaves out what Cloak, Piercing and
// Leech are best at, so their numbers here are too low. Ambush is given one opening shot from hiding.
const fs = require("fs"), path = require("path"), vm = require("vm");
const { Worker, isMainThread, parentPort, workerData } = require("worker_threads");

const game = vm.createContext({ player: { cls: 0, evo: [], dead: true }, Math });
for (const file of ["classes.js", "parts.js", "progress.js"]) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, "../src", file), "utf8"), game, { filename: file });
}
const { classList, partList, statList, formOf } =
  vm.runInContext("({ classList, partList, statList, formOf })", game);

const DUELS = Number(process.argv[2]) || 200;
const DT = 1 / 60, ARENA = 1100, PELLET = 5, LIMIT = 45, START = 260;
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
const gauss = () => Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function makeTank({ cls, evo = [], ranks = {} }, skill, x) {
  const c = evo.length ? formOf(classList[cls], evo) : classList[cls];
  const t = { ...c };
  for (const s of statList) Object.assign(t, s.effect(ranks[s.id] || 0, c));
  const has = (id) => !!c.parts?.includes(id);
  return { c, t, has, skill, x, y: (random() - 0.5) * 200, vx: 0, vy: 0, hp: t.health, guard: 1, gain: t.damage / c.damage,
    fire: random() * 0.3, gunAt: random() * 0.6, rocketAt: random(), castAt: random() * 3, cast: null, heldTill: -9, windTill: -9, floorAt: -9, sx: 0, sy: 0, drones: [0.6, 1.9], flying: [],
    spread: 0, shotAt: -9, hurtAt: -9, off: 0, side: random() < 0.5 ? 1 : -1, turnAt: 0, bumpAt: -9, past: [],
    coldAt: -9, coldTill: -9, numbTill: -9, quakeAt: 0, mineAt: 0, mines: [], echoAt: 0, venom: [], fires: [], burntAt: -9, sly: has("ambush") };
}

function hurt(e, amount, now, foe, through) {
  if (e.guard > 0 && e.has("shield") && !through) {
    const full = e.c.guard * e.t.health, taken = Math.min(amount, e.guard * full);
    e.guard -= taken / full;
    amount -= taken;
    if (e.guard < 0.001) {
      e.guard = 0;
      if (e.has("nova")) blast(e, foe, "nova", e.x, e.y, now);
    }
  }
  e.hp -= amount;
  e.hurtAt = now;
}
// An explosion of one of e's parts at (x, y); true when it reached the other tank
function blast(e, o, id, x, y, now) {
  const k = partList[id].blast, far = Math.max(0, Math.hypot(o.x - x, o.y - y) - o.c.radius);
  if (far < k.size) hurt(o, k.damage * e.gain * (1 - 0.5 * far / k.size), now, e);
}
function burn(o, amount, seconds, now) {
  for (let at = 0.5; at <= seconds; at += 0.5) o.venom.push({ at: now + at, damage: amount * 0.5 / seconds });
}
function cool(e, seconds, now) {
  if (now > e.coldTill) e.coldAt = now;
  e.coldTill = Math.max(e.coldTill, now + seconds);
}
// A pellet of the main gun or a part arrives
function land(p, o, now, shots) {
  const e = p.from, main = p.main;
  let amount = p.damage;
  if (main && e.has("longshot")) { const [near, far] = partList.longshot.far; amount *= near + (far - near) * p.dist / p.range; }
  if (main && e.has("shatter") && now < o.coldTill && now - o.coldAt > 0.15) amount *= partList.shatter.crack;
  const through = main && e.has("pierce");
  if (o.has("mirror") && o.guard > 0.02 && !p.back && !p.splash && !through) {
    shots.push({ ...p, from: o, dx: -p.dx, dy: -p.dy, dist: 0, main: false, back: true, damage: p.damage * partList.mirror.back });
  }
  hurt(o, amount, now, e, through);
  if (!main) return;
  if (e.has("frost")) cool(o, partList.frost.chill, now);
  if (e.has("leech")) e.hp = Math.min(e.t.health, e.hp + amount * partList.leech.drink);
  if (e.has("venom")) {
    const k = partList.venom.poison;
    for (let i = 1; i <= k.time / k.every; i++) o.venom.push({ at: now + i * k.every, damage: amount * k.part * k.every / k.time });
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
      if (e.c.pellets > 1) want = 110;
      if (e.has("spikes") && d < 220) want = 0; // rams only when already close
      if (now > e.turnAt) { e.side = random() < 0.5 ? 1 : -1; e.turnAt = now + 0.35 + random() * 0.7; }
      const toward = clamp((d - want) / 80, -RETREAT, 1), across = want ? 1 - 0.55 * Math.abs(toward) : clamp(d / 300, 0, 0.6);
      let mx = dx / d * toward - dy / d * across * e.side, my = dy / d * toward + dx / d * across * e.side;
      const len = Math.max(1, Math.hypot(mx, my));
      mx /= len; my /= len;
      if (now < e.heldTill) { mx = my = 0; e.vx = e.vy = 0; }
      {
        const grip = 1 - Math.exp(-15 * DT);
        const top = e.t.speed * (now < e.coldTill ? 0.72 : 1) * (now < e.windTill ? partList.air.cast.gust : 1) * (e.has("boost") ? 1 + partList.boost.rush.gain * Math.min(1, now / partList.boost.rush.spool) : 1);
        if (e.has("fire") && now - (e.fires.at(-1)?.[2] ?? -9) > 0.05) e.fires.push([e.x, e.y, now]);
        e.vx += (mx * top - e.vx) * grip; e.vy += (my * top - e.vy) * grip;
      }
      const pull = partList.magnet.pull;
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
      if (now - e.shotAt > 0.22) e.spread = Math.max(0, e.spread - 3.5 * DT);
      e.fire -= DT;
      if (e.fire <= 0 && d < e.t.range + o.c.radius) {
        e.fire += e.t.rate * (now < e.numbTill ? 1.25 : 1); e.fire = Math.max(e.fire, 0);
        const middle = lead(e.t.pellet, s.delay) + e.off + (random() * 2 - 1) * e.spread * 0.07;
        e.spread = Math.min(1, e.spread + e.c.spread);
        const gain = e.sly ? partList.ambush.sly : 1;
        e.sly = false;
        if (e.has("echo")) e.echoAt = now + partList.echo.echo.wait;
        for (let i = 0; i < e.c.pellets; i++) {
          const fan = e.c.pellets > 1 ? -e.c.cone + 2 * e.c.cone / (e.c.pellets - 1) * (i + (random() - 0.5) * 0.6) : 0;
          shoot(e, middle + fan, { damage: e.t.damage * gain, speed: e.t.pellet, range: e.t.range, main: true }, e.c.muzzle);
        }
        if (e.has("rockets") && now > e.rocketAt) {
          const g = partList.rockets.gun;
          e.rocketAt = now + g.rate;
          shoot(e, middle, { damage: g.damage * e.gain, speed: g.pellet, range: g.range, splash: g.splash }, g.start);
        }
        e.shotAt = now;
      }
      if (e.echoAt && now >= e.echoAt) {
        e.echoAt = 0;
        const middle = lead(e.t.pellet, s.delay) + e.off;
        for (let i = 0; i < e.c.pellets; i++) {
          shoot(e, middle - e.c.cone + 2 * e.c.cone / (e.c.pellets - 1) * i, { damage: e.t.damage * partList.echo.echo.part, speed: e.t.pellet, range: e.t.range, main: true }, e.c.muzzle);
        }
      }
      if (e.has("quake") && now > e.quakeAt && d - o.c.radius < partList.quake.blast.size * 0.8) {
        e.quakeAt = now + partList.quake.blast.wait;
        blast(e, o, "quake", e.x, e.y, now);
      }
      if (e.has("coldfield") && d < partList.coldfield.field) { cool(o, 0.25, now); o.numbTill = now + 0.25; }
      if (e.has("repair")) e.hp = Math.min(e.t.health, e.hp + partList.repair.mend * e.t.health * DT);
      // Elements, used as soon as the other one is well inside their reach
      const element = e.c.parts?.find((id) => partList[id].cast);
      if (element) {
        const k = partList[element].cast;
        if (!e.cast && now > e.castAt && d < (k.range || (element === "air" ? 260 : k.size)) * 0.75) {
          e.castAt = now + k.wait;
          if (k.gust) e.windTill = now + k.gustTime;
          e.cast = { x: e.x, y: e.y, a: lead(k.speed || 1e9, s.delay) + e.off, at: now, last: -999 };
        }
        const c = e.cast, age = c && now - c.at;
        if (c && age > (k.life || k.range / k.speed)) {
          // What is left at the end: fire on the floor, and the burst of rock
          const f = k.floor;
          if (!f || age > k.life + f.last) e.cast = null;
          if (f && now - e.floorAt > f.every && Math.hypot(o.x - c.x, o.y - c.y) < k.size) { e.floorAt = now; hurt(o, f.damage * e.gain, now, e); }
          if (k.burst && !c.hits && Math.hypot(o.x - c.x - Math.cos(c.a) * k.range, o.y - c.y - Math.sin(c.a) * k.range) < k.burst + o.c.radius) { hurt(o, k.damage * e.gain, now, e); o.heldTill = now + k.hold; }
        }
        else if (c) {
          const f = age * k.speed, cos = Math.cos(c.a), sin = Math.sin(c.a), ox = o.x - c.x, oy = o.y - c.y, R = o.c.radius;
          const u = ox * cos + oy * sin, v = oy * cos - ox * sin;
          const hit = element === "flame" ? Math.hypot(ox, oy) < k.size * (1 - (1 - age / k.life) ** 2) + R
            : element === "air" ? Math.hypot(u - f, v) < k.core + R : Math.abs(u - f) < k.deep + R && Math.abs(v) < k.wide / 2 + R;
          if (hit && now - c.last > (k.every || 99) && (c.hits = (c.hits || 0) + 1) <= (k.most || 1)) {
            c.last = now;
            hurt(o, k.damage * e.gain, now, e);
            if (k.burn) burn(o, k.burn * e.gain, k.time, now);
            if (k.chill) cool(o, k.chill, now);
            if (k.hold) o.heldTill = now + k.hold;
            if (k.push) { o.sx = cos * k.push; o.sy = sin * k.push; }
          }
          if (element === "air") {
            const px = c.x + f * cos - o.x, py = c.y + f * sin - o.y, far = Math.hypot(px, py) || 1;
            if (far < k.reach) { o.x += px / far * Math.min(far, k.pull * DT); o.y += py / far * Math.min(far, k.pull * DT); }
          }
        }
      }
      e.x += e.sx * DT; e.y += e.sy * DT; e.sx *= 1 - 3.5 * DT; e.sy *= 1 - 3.5 * DT;
      if (e.has("mines")) {
        const k = partList.mines.mine;
        if (now > e.mineAt) { e.mineAt = now + k.wait; e.mines.push([e.x, e.y, now]); if (e.mines.length > k.most) e.mines.shift(); }
        e.mines = e.mines.filter(([x, y, at]) => {
          if (now - at < k.arm || Math.hypot(o.x - x, o.y - y) > k.near + o.c.radius) return true;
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
      if (e.has("drones")) {
        const k = partList.drones.drone;
        e.drones = e.drones.map((at) => {
          if (now < at || d - o.c.radius > k.range) return at;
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
      if (now - Math.max(e.hurtAt, e.shotAt) > 3) e.hp = Math.min(e.t.health, e.hp + e.t.regen * DT);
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
      hurt(a, b.t.body * soft(a), now, b); hurt(b, a.t.body * soft(b), now, a);
    }
    for (let i = shots.length - 1; i >= 0; i--) {
      const p = shots[i], o = p.from === a ? b : a, step = Math.min(p.speed * DT, p.range - p.dist);
      const t = clamp((o.x - p.x) * p.dx + (o.y - p.y) * p.dy, 0, step);
      const hit = Math.hypot(p.x + p.dx * t - o.x, p.y + p.dy * t - o.y) < o.c.radius + PELLET;
      p.x += p.dx * step; p.y += p.dy * step; p.dist += step;
      const over = p.dist >= p.range;
      if (hit) land(p, o, now, shots);
      else if (over && p.splash) {
        const far = Math.hypot(o.x - p.x, o.y - p.y) - o.c.radius;
        if (far < p.splash) hurt(o, p.damage * (1 - 0.5 * Math.max(0, far) / p.splash), now, p.from);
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
const groups = []; // { title, builds, rivals }: each build meets the others of its group, and every rival
classList.forEach((c, cls) => {
  const make = (evo, ranks) => ({ cls, evo, ranks, name: partName(cls, evo) });
  const others = (list, ranks) => classList.flatMap((_, k) => (k === cls ? [] : list.map((evo) => ({ cls: k, evo, ranks }))));
  const first = [[0], [1]], second = [[0, 0], [0, 1], [1, 0], [1, 1]];
  groups.push({ title: `${c.name}, level 10`, plain: make([], even(1)), builds: first.map((e) => make(e, even(1))), rivals: others(first, even(1)) });
  groups.push({ title: `${c.name}, level 25`, plain: make([], even(3)), builds: second.map((e) => make(e, even(3))), rivals: others(second, even(3)) });
  // The four elements, each on the same middling build of its class
  const last = [0, 1, 2, 3].map((k) => [0, 1, k]);
  groups.push({ title: `${c.name}, level 40`, plain: make([0, 1], even(5)), builds: last.map((e) => make(e, even(5))), rivals: others(last, even(5)) });
  groups.push({ title: `${c.name}, six points in one stat`, plain: make([], {}),
    builds: statList.map((s) => ({ cls, evo: [], ranks: { [s.id]: 6 }, name: s.name })),
    rivals: classList.flatMap((_, k) => (k === cls ? [] : [{ cls: k, evo: [], ranks: { power: 2, tempo: 2, armor: 1, speed: 1 } }])) });
});
const conditions = Object.keys(skills).flatMap((skill) => [0.3, 1].map((retreat) => ({ skill, retreat })));

const rate = (a, list, skill, count) => {
  let won = 0;
  for (const b of list) for (let n = 0; n < count; n++) won += duel(a, b, skill);
  return 100 * won / (list.length * count);
};

if (!isMainThread) {
  RETREAT = workerData.retreat;
  parentPort.postMessage(groups.map(({ builds, plain, rivals }) => builds.map((b) => [
    rate(b, builds.filter((o) => o !== b), workerData.skill, DUELS),
    rate(b, [plain], workerData.skill, DUELS),
    rate(b, rivals, workerData.skill, Math.ceil(DUELS / 4)),
  ])));
} else {
  // One worker for each kind of player: three skill levels, and two ways of backing away
  Promise.all(conditions.map((workerData) => new Promise((done, fail) =>
    new Worker(__filename, { workerData, argv: [String(DUELS)] }).on("message", done).on("error", fail)))).then((results) => {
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
