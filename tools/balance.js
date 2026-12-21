// Balance check: plays thousands of duels between builds, with the numbers the game really uses.
// Run from the repository folder:  node tools/balance.js [duels per pair]
//
// The simulated players strafe, keep the distance their gun wants, lead their shots and miss like
// people do. It compares builds with each other; it does not replace real players. Not simulated:
// grass, shapes, focusing and fights with more than two tanks.
const fs = require("fs"), path = require("path"), vm = require("vm");
const { Worker, isMainThread, parentPort, workerData } = require("worker_threads");

const game = vm.createContext({ player: { cls: 0, evo: [], dead: true }, Math });
for (const file of ["classes.js", "parts.js", "progress.js"]) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, "../src", file), "utf8"), game, { filename: file });
}
const { classList, evolutions, partList, statList, formOf } =
  vm.runInContext("({ classList, evolutions, partList, statList, formOf })", game);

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
    fire: random() * 0.3, gunAt: random() * 0.6, rocketAt: random(), dashAt: random() * 2, dashEnd: 0, drones: [0.6, 1.9], flying: [],
    spread: 0, shotAt: -9, hurtAt: -9, off: 0, side: random() < 0.5 ? 1 : -1, turnAt: 0, bumpAt: -9, past: [] };
}

function hurt(e, amount, now) {
  if (e.has("shield") && e.guard > 0) {
    const full = partList.shield.guard * e.t.health, taken = Math.min(amount, e.guard * full);
    e.guard -= taken / full;
    amount -= taken;
  }
  e.hp -= amount;
  e.hurtAt = now;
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
      if (e.has("boost") && now > e.dashAt && (Math.abs(d - want) > 150 || now - e.hurtAt < 0.2)) {
        const k = partList.boost.dash;
        e.dashAt = now + k.wait; e.dashEnd = now + k.time;
        const l = Math.hypot(mx, my) || 1;
        e.dash = [mx / l, my / l];
      }
      if (now < e.dashEnd) {
        const v = e.t.speed * partList.boost.dash.speed;
        e.vx = e.dash[0] * v; e.vy = e.dash[1] * v;
      } else {
        const grip = 1 - Math.exp(-15 * DT);
        e.vx += (mx * e.t.speed - e.vx) * grip; e.vy += (my * e.t.speed - e.vy) * grip;
      }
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
        e.fire += e.t.rate; e.fire = Math.max(e.fire, 0);
        const middle = lead(e.t.pellet, s.delay) + e.off + (random() * 2 - 1) * e.spread * 0.07;
        e.spread = Math.min(1, e.spread + e.c.spread);
        for (let i = 0; i < e.c.pellets; i++) {
          const fan = e.c.pellets > 1 ? -e.c.cone + 2 * e.c.cone / (e.c.pellets - 1) * (i + (random() - 0.5) * 0.6) : 0;
          shoot(e, middle + fan, { damage: e.t.damage, speed: e.t.pellet, range: e.t.range }, e.c.muzzle);
        }
        if (e.has("rockets") && now > e.rocketAt) {
          const g = partList.rockets.gun;
          e.rocketAt = now + g.rate;
          shoot(e, middle, { damage: g.damage * e.gain, speed: g.pellet, range: g.range, splash: g.splash }, g.start);
        }
        e.shotAt = now;
      }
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
          if (far - step <= o.c.radius + 8) { hurt(o, k.damage * e.gain, now); return false; }
          return f.age < k.life;
        });
      }
      if (now - Math.max(e.hurtAt, e.shotAt) > 3) e.hp = Math.min(e.t.health, e.hp + e.t.regen * DT);
      if (now - e.hurtAt > partList.shield.guardWait) e.guard = Math.min(1, e.guard + DT / 1.5);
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
      hurt(a, b.t.body * soft(a), now); hurt(b, a.t.body * soft(b), now);
    }
    for (let i = shots.length - 1; i >= 0; i--) {
      const p = shots[i], o = p.from === a ? b : a, step = Math.min(p.speed * DT, p.range - p.dist);
      const t = clamp((o.x - p.x) * p.dx + (o.y - p.y) * p.dy, 0, step);
      const hit = Math.hypot(p.x + p.dx * t - o.x, p.y + p.dy * t - o.y) < o.c.radius + PELLET;
      p.x += p.dx * step; p.y += p.dy * step; p.dist += step;
      const over = p.dist >= p.range;
      if (hit) hurt(o, p.damage, now);
      else if (over && p.splash) {
        const far = Math.hypot(o.x - p.x, o.y - p.y) - o.c.radius;
        if (far < p.splash) hurt(o, p.damage * (1 - 0.5 * Math.max(0, far) / p.splash), now);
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
const partName = (cls, evo) => evo.map((v, i) => partList[evolutions[classList[cls].id][i][v]].name).join(" + ") || "No part";
const groups = []; // { title, builds, rivals }: each build meets the others of its group, and every rival
classList.forEach((c, cls) => {
  const make = (evo, ranks) => ({ cls, evo, ranks, name: partName(cls, evo) });
  const others = (list, ranks) => classList.flatMap((_, k) => (k === cls ? [] : list.map((evo) => ({ cls: k, evo, ranks }))));
  const first = [[0], [1]], second = [[0, 0], [0, 1], [1, 0], [1, 1]];
  groups.push({ title: `${c.name}, level 10`, plain: make([], even(1)), builds: first.map((e) => make(e, even(1))), rivals: others(first, even(1)) });
  groups.push({ title: `${c.name}, level 25`, plain: make([], even(3)), builds: second.map((e) => make(e, even(3))), rivals: others(second, even(3)) });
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
