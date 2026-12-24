// Bots: machines that belong to nobody. Some shoot, some ram, some blow themselves up, and some only want to be left alone.
//
// There is no server, so one player's game moves them all: the host. Everyone else is told where they
// are inside the host's state messages, draws them, and reports the damage dealt to them. Whoever is
// hit by a bot applies that damage in their own game, as with players. The host keeps the job while it
// is heard; when it goes quiet the lowest id takes over with the bots it already knows.
//
// What they notice (`senses` below): somebody who moves, from further away the closer that somebody is to the
// lake, and nobody at all far away from it. Whoever stands still is not noticed from a distance, only from close by, and
// Stealth never is. Shooting or bumping
// into one always wakes it. Passive kinds never start anything. How they look is in creatures.js.

// style: how it fights (`fights` below). sight: how far it notices someone at the shore. want: how many there are.
// back: seconds until a lost one returns. keep: the distance it likes. lake: a guard that stays near the water
const botKinds = [
  { id: "drone", name: "Drone", style: "shoot", flying: true, want: 3, hp: 40, radius: 17, body: 4, speed: 200, damage: 4, rate: 0.7, pellet: 620, range: 300, sight: 420, keep: 190, xp: 40, back: 14 },
  { id: "tank", name: "Tank", style: "shoot", want: 4, hp: 130, radius: 21, body: 6, speed: 165, damage: 7, rate: 0.6, pellet: 700, range: 360, sight: 480, keep: 230, xp: 130, back: 16 },
  { id: "lakeDrone", name: "Lake drone", style: "shoot", lake: true, flying: true, want: 3, hp: 95, radius: 18, body: 6, speed: 225, damage: 6, rate: 0.55, pellet: 700, range: 340, sight: 480, keep: 200, xp: 100, back: 14 },
  { id: "lakeTank", name: "Lake tank", style: "shoot", lake: true, want: 2, hp: 360, radius: 24, body: 14, speed: 165, damage: 13, rate: 0.6, pellet: 760, range: 420, sight: 530, keep: 240, xp: 420, back: 24 },
  // Passive: runs away when hurt, and has nothing to fight with
  { id: "grazer", name: "Grazer", style: "flee", model: true, passive: true, want: 4, hp: 60, radius: 17, body: 2, speed: 235, xp: 60, back: 12 },
  // Passive: answers with a ring of needles while somebody hurts it
  { id: "urchin", name: "Urchin", style: "needles", model: true, passive: true, want: 3, hp: 190, radius: 23, body: 14, speed: 70, damage: 9, rate: 1.7, pellet: 420, range: 230, needles: 12, xp: 170, back: 18 },
  // Aggressive: winds up, then dashes in a straight line
  { id: "ram", name: "Ram", style: "ram", model: true, want: 3, hp: 170, radius: 22, body: 6, crash: 26, speed: 200, dash: 780, wind: 0.55, dashFor: 0.5, rest: 1.2, sight: 560, keep: 250, xp: 190, back: 20 },
  // Aggressive: runs at you and explodes. Shoot it first, or outrun it while its fuse burns
  { id: "bomb", name: "Bomb", style: "bomb", model: true, want: 2, hp: 42, radius: 15, body: 0, speed: 330, damage: 32, splash: 105, fuse: 0.5, sight: 560, xp: 80, back: 14 },
  // Aggressive: lobs shells from far away. A ring on the floor shows where the next one lands
  { id: "mortar", name: "Mortar", style: "mortar", model: true, lake: true, want: 2, hp: 260, radius: 25, body: 10, speed: 90, damage: 30, splash: 90, flight: 1.15, rate: 2.4, range: 640, sight: 640, keep: 430, xp: 320, back: 24 },
];
const botPaint = {
  plain: { top: "#8a90a0", side: "#535867", glow: "#ff8a8a", turret: { top: "#e2566a", side: "#97303f" } },
  lake: { top: "#5d5578", side: "#383150", glow: "#c79bff", turret: { top: "#b57bf0", side: "#6f3fb0" } },
};
botPaint.grazer = { top: "#6fc7ae", side: "#3b8571", glow: "#9ff0d6" };
botPaint.urchin = { top: "#93a15c", side: "#5c683a", glow: "#d3e88a" };
botPaint.ram = { top: "#d4553f", side: "#8c2f23", glow: "#ff8a6b" };
botPaint.bomb = { top: "#3b3f4c", side: "#23262f", glow: "#ff9f43" };
const paintOfBot = (b) => botPaint[botKinds[b.k].id] || (botKinds[b.k].lake ? botPaint.lake : botPaint.plain);

const bots = {
  list: [],
  hosting: false,
  heardAt: -9, from: null, // the last game that told us about bots
  awakeAt: 0,              // when this game started or came back, so it listens before it takes over
  due: botKinds.map(() => 0), // when the next one of each kind may appear
  next: 1,
  gone: new Map(),         // number -> time, so a late message never brings one back
  out: { hits: [], shots: [], gone: [] }, // sent with the next state message
};
const HOST_QUIET = 1.5; // seconds without news before someone else takes over
const MAX_BOTS = 36;

// Everyone you can fight, and everyone there is
// The two lists are asked for by every pellet and part, so they are made once per frame (gather). Whoever leaves
// in the middle of a frame is already marked as dead. Never change them.
let foeList = [], allList = [player];
function gather() {
  foeList = [...net.remotes.values(), ...bots.list];
  allList = [player, ...foeList];
}
const foes = () => foeList;
const everyone = () => allList;
const foeById = (id) => net.remotes.get(id) || bots.list.find((b) => b.id === id);

function makeBot(n, k, cls, x, y) {
  const kind = botKinds[k];
  return { n, id: "b" + n, k, npc: true, flying: !!kind.flying, model: kind.model && kind.id, mood: 0, cls, evo: kind.id === "lakeTank" ? [0] : [], x, y, tx: x, ty: y, vx: 0, vy: 0, angle: 0, ta: 0,
    hp: kind.hp, maxHp: kind.hp, radius: kind.radius, body: kind.body, mine: 0, hidden: false, shield: false, dead: false,
    fire: 1 + Math.random(), side: 1, turnAt: 0, foe: null, look: 0, heard: time, bornAt: time };
}
const quietBots = () => { bots.awakeAt = time; bots.hosting = false; };

// ---------- Damage ----------
function hurtBot(b, amount) {
  if (b.dead) return;
  b.mine += Math.min(amount, Math.max(0, b.hp));
  if (!bots.hosting) bots.out.hits.push([b.n, +amount.toFixed(1)]);
  takeBotDamage(b, amount, player);
}
function takeBotDamage(b, amount, from) {
  b.hp -= amount;
  b.flash = 1;
  b.hurtAt = time;
  b.foe = from; // shots and bumps wake it, whoever did it
  if (b.hp <= 0.01) breakBot(b);
}
function breakBot(b) {
  if (b.dead) return;
  b.dead = true;
  const kind = botKinds[b.k], paint = paintOfBot(b);
  wreck(b, paint);
  playSound("wreck", b.x, b.y);
  // Shared by damage dealt, like the shapes
  const earned = Math.round(kind.xp * Math.min(1, b.mine / kind.hp));
  if (earned > 0) {
    popups.push({ target: { x: b.x - 30, y: b.y }, text: "+" + earned, color: paint.glow, age: 0 });
    gainXp(earned);
  }
  bots.gone.set(b.n, time);
  bots.list.splice(bots.list.indexOf(b), 1);
  if (bots.hosting) {
    bots.out.gone.push(b.n);
    bots.due[b.k] = time + kind.back * (0.8 + Math.random() * 0.4);
  }
}

// ---------- Messages ----------
// The host adds every bot to every second state message, and shots and losses to the next one
let botTurn = 0;
function botNews() {
  const { hits, shots, gone } = bots.out, d = {};
  if (hits.length) d.bh = hits.splice(0, 40);
  if (bots.hosting) {
    if (++botTurn % 2) d.bt = bots.list.flatMap((b) => [b.n, b.k, b.cls, Math.round(b.x), Math.round(b.y), Math.round(b.angle * 100), Math.round(b.vx), Math.round(b.vy), Math.ceil(b.hp), b.mood]);
    if (shots.length) d.bs = shots.splice(0, 40);
    if (gone.length) d.bd = gone.splice(0, 40);
  } else shots.length = gone.length = 0;
  return d;
}

function receiveBotNews(r, d) {
  if (Array.isArray(d.bh) && bots.hosting) for (const hit of d.bh.slice(0, 40)) {
    const b = Array.isArray(hit) && bots.list.find((b) => b.n === hit[0]);
    if (b && Number.isFinite(hit[1]) && hit[1] > 0) takeBotDamage(b, Math.min(hit[1], 200), r);
  }
  if (!Array.isArray(d.bt) && !d.bs && !d.bd) return;
  if (bots.hosting) {
    if (r.id > net.id) return; // it hears us too, and gives up the job
    bots.hosting = false;
  } else if (bots.from && bots.from !== r.id && time - bots.heardAt < HOST_QUIET && bots.from < r.id) return;
  bots.from = r.id;
  bots.heardAt = time;
  if (Array.isArray(d.bs)) for (const s of d.bs.slice(0, 40)) {
    const b = Array.isArray(s) && bots.list.find((b) => b.n === s[0]);
    if (!b || !Number.isFinite(s[1]) || !mayAttack(r) || time - b.bornAt < 0.6) continue;
    const kind = botKinds[b.k], each = 1 / (kind.rate || 5); // a bomb has no rate: it goes off once
    if (spend(b.pace ||= {}, "shot", each * 1.5, kind.rate ? 2 : 1)) botShot(b, s[1], Number.isFinite(s[2]) && Number.isFinite(s[3]) ? { x: within(s[2], -HALF, HALF), y: within(s[3], -HALF, HALF) } : b);
  }
  // After the shots, because a bomb is lost in the moment it goes off
  if (Array.isArray(d.bd)) for (const n of d.bd.slice(0, 40)) { const b = bots.list.find((b) => b.n === n); if (b) breakBot(b); }
  if (!Array.isArray(d.bt)) return;
  const seen = new Set(), heard = r.heard ?? time; // as late as the message of their host
  for (let i = 0; i + 9 < d.bt.length && seen.size < MAX_BOTS; i += 10) {
    const [n, k, cls, x, y, a, vx, vy, hp, mood] = d.bt.slice(i, i + 10);
    if (!isCount(n) || ![x, y, a, vx, vy, hp].every(Number.isFinite) || Math.max(Math.abs(x), Math.abs(y)) > HALF || !inList(botKinds, k) || !inList(classList, cls) || bots.gone.has(n)) continue;
    let b = bots.list.find((b) => b.n === n);
    if (!b) {
      bots.list.push(b = makeBot(n, k, cls, x, y));
      arrive(b, paintOfBot(b), true);
    }
    seen.add(n);
    Object.assign(b, { tx: x, ty: y, ta: a / 100, vx: within(vx, -FASTEST, FASTEST), vy: within(vy, -FASTEST, FASTEST), hp: within(hp, 0, b.maxHp), heard });
    setMood(b, mood === 1 || mood === 2 ? mood : 0);
  }
  bots.list = bots.list.filter((b) => seen.has(b.n));
}

// 0 calm, 1 hunting or about to strike, 2 striking. Everyone is told, because it shows on the model and a ram hurts
// more while it dashes
function setMood(b, mood) {
  if (mood === b.mood) return;
  const kind = botKinds[b.k];
  b.mood = mood;
  b.moodAt = time;
  b.body = mood === 2 && kind.crash ? kind.crash : kind.body;
  if (mood === 2 && kind.crash) playSound("boost", b.x, b.y);
  if (mood === 2 && kind.fuse) playSound("mark", b.x, b.y);
}

// ---------- Shooting ----------
const botPellets = (b) => (botKinds[b.k].flying || b.cls !== 3 ? 1 : 4);
const shells = []; // shots of mortars on their way down: { x0, y0, x, y, at, kind, owner, glow }
// at: where the shell of a mortar lands
function botShot(b, angle, at) {
  const kind = botKinds[b.k], glow = paintOfBot(b).glow;
  if (kind.style === "bomb") {
    explode({ x: b.x, y: b.y, damage: kind.damage, splash: kind.splash, owner: b.id, npc: true, glow });
    return;
  }
  if (kind.style === "mortar") {
    shells.push({ x0: b.x, y0: b.y, x: at.x, y: at.y, at: time, kind, owner: b.id, glow });
    playSound("rocket", b.x, b.y);
  } else {
    const needles = kind.needles, count = needles || botPellets(b);
    const power = { damage: kind.damage * (count > 1 && !needles ? 1.4 / count : 1), pellet: kind.pellet, range: kind.range,
      ...(kind.flying && { start: 16, streak: 34, bore: 4 }), ...(needles && { start: 20, streak: 26, bore: 3.5 }) };
    for (let i = 0; i < count; i++) {
      const p = makePellet(b, b.id, angle + (needles ? i * Math.PI * 2 / needles : (i - (count - 1) / 2) * 0.09), power, glow);
      p.npc = true;
      projectiles.push(p);
    }
    playSound(needles ? "shards" : "auto", b.x, b.y);
  }
  b.muzzle = 1;
  recoil(b);
  if (!kind.needles) kick(b, -Math.cos(angle), -Math.sin(angle), kind.flying ? 6 : 4);
}
// The host shoots and tells the others with its next message
function shootNow(b, angle, at) {
  botShot(b, angle, at);
  bots.out.shots.push([b.n, +angle.toFixed(3), ...(at ? [Math.round(at.x), Math.round(at.y)] : [])]);
}

function updateShells() {
  for (let i = shells.length - 1; i >= 0; i--) {
    const s = shells[i];
    if (time - s.at < s.kind.flight) continue;
    shells.splice(i, 1);
    explode({ x: s.x, y: s.y, damage: s.kind.damage, splash: s.kind.splash, owner: s.owner, npc: true, glow: s.glow });
  }
}

// ---------- What they notice ----------
const senses = {
  far: 900,    // this far from the shore nobody is noticed any more
  still: 0.5,  // seconds without moving until nobody new notices you
  lose: 5,     // seconds without moving until the ones already after you give up
  close: 220,  // this near you are always noticed around the lake, moving or not
  anger: 6,    // seconds a shot or a bump is remembered
};
// How much the lake stirs them up about someone: 1 in the water and at the shore, 0 far away
const nearLake = (e) => Math.max(0, Math.min(1, 1 - (Math.hypot(e.x, e.y) - lake.radius) / senses.far));
// Grass does not help against them. Standing still does from a distance, and Stealth always does
const quietFor = (e) => time - (e.stirredAt ?? -9);
const noticed = (e, far, after) => !hasPart(e, "stealth") && (quietFor(e) < (after ? senses.lose : senses.still) || far < senses.close);
// Someone who has just come back is left alone for the moment the short shield lasts
const people = () => [player, ...net.remotes.values()].filter((e) => !e.dead && !(e === player ? time < player.shieldUntil : e.warded && !e.rookie));
function watchPeople() {
  for (const e of [player, ...net.remotes.values()]) if (Math.hypot(e.vx || 0, e.vy || 0) > 25 || heldNow(e)) e.stirredAt = time;
}

// ---------- The host moves them ----------
function addBot(k) {
  const kind = botKinds[k];
  let best = null;
  for (let i = 0; i < 60; i++) {
    const a = Math.random() * Math.PI * 2, r = 150 + Math.random() * (lake.radius - 220);
    const x = kind.lake ? Math.cos(a) * r : (Math.random() * 2 - 1) * (HALF - 120), y = kind.lake ? Math.sin(a) * r : (Math.random() * 2 - 1) * (HALF - 120);
    if (!kind.lake && (inLake(x, y, 200) || grassWithin(x - 30, y - 30, x + 30, y + 60))) continue;
    if (shapes.some((s) => standing(s) && Math.hypot(s.x - x, s.y - y) < s.radius + 40)) continue;
    const near = Math.min(Infinity, ...everyone().filter((e) => !e.dead).map((e) => Math.hypot(e.x - x, e.y - y)));
    if (!best || near > best.near) best = { x, y, near };
    if (near > (kind.lake ? 350 : 700)) break;
  }
  if (!best || best.near < 120) return;
  const b = makeBot(bots.next++, k, kind.id === "lakeTank" ? 1 + Math.floor(Math.random() * 3) : Math.floor(Math.random() * 4), best.x, best.y);
  bots.list.push(b);
  arrive(b, paintOfBot(b), true);
}

const angry = (b) => time - (b.hurtAt ?? -9) < senses.anger;
function chooseFoe(b, kind) {
  const near = (e) => Math.hypot(e.x - b.x, e.y - b.y), all = people();
  if (!(angry(b) && all.includes(b.foe) && near(b.foe) < 800)) {
    // after: it is already hunting this one, so stopping for a moment does not shake it off
    const reach = (e, after) => (kind.passive || !noticed(e, near(e), after) ? 0 : kind.sight * 1.2 * nearLake(e));
    const keep = all.includes(b.foe) && near(b.foe) < reach(b.foe, true) * 1.3 ? b.foe : null;
    b.foe = all.filter((e) => near(e) < reach(e)).sort((p, q) => near(p) - near(q))[0] || keep;
  }
  // The guards do not follow far from the water
  if (kind.lake && b.foe && Math.hypot(b.foe.x, b.foe.y) > lake.radius + (kind.range > 500 ? 420 : 260)) b.foe = null;
}

const face = (b, goal, speed, dt) => { b.angle += Math.atan2(Math.sin(goal - b.angle), Math.cos(goal - b.angle)) * (1 - Math.exp(-speed * dt)); };
// Sideways around someone, at the distance it likes
function circle(b, kind, { dx, dy, d }) {
  const toward = Math.max(-1, Math.min(1, (d - kind.keep) / 70)), across = b.side * (1 - 0.6 * Math.abs(toward));
  return [dx / d * toward - dy / d * across, dy / d * toward + dx / d * across, 1];
}
// Seconds until the next shot: quicker the closer the target is to the lake
const waitOf = (b, kind) => kind.rate * numbOf(b) * (0.85 + Math.random() * 0.3) / (0.75 + 0.35 * nearLake(b.foe));

// One for each style: called while it has someone to fight. to: { dx, dy, d } the way there.
// Each returns the direction it wants to go and how fast (as a part of its speed)
const fights = {
  shoot(b, kind, e, to, dt) {
    const t = to.d / kind.pellet;
    face(b, Math.atan2(to.dy + (e.vy || 0) * t * 0.7, to.dx + (e.vx || 0) * t * 0.7), 7, dt);
    setMood(b, 1);
    b.fire -= dt;
    if (b.fire <= 0 && to.d < kind.range) {
      b.fire = waitOf(b, kind);
      shootNow(b, b.angle + (Math.random() + Math.random() - 1) * 0.16); // they miss like people do
    }
    return circle(b, kind, to);
  },
  flee(b, kind, e, { dx, dy, d }, dt) {
    setMood(b, 1);
    face(b, Math.atan2(b.vy, b.vx), 8, dt);
    const dodge = b.side * 0.6;
    return [-dx / d - dy / d * dodge, -dy / d + dx / d * dodge, 1];
  },
  needles(b, kind, e, { dx, dy, d }, dt) {
    setMood(b, 1);
    b.fire -= dt;
    if (b.fire <= 0) { b.fire = kind.rate * numbOf(b); shootNow(b, Math.random() * 7); }
    return [-dx / d, -dy / d, 1];
  },
  ram(b, kind, e, to, dt) {
    const step = b.step ||= { at: "chase", until: 0 };
    const next = (at, seconds, mood) => { step.at = at; step.until = time + seconds; setMood(b, mood); };
    if (heldNow(b) && step.at !== "chase") next("rest", kind.rest, 0);
    if (step.at === "wind") {
      face(b, Math.atan2(to.dy + (e.vy || 0) * 0.25, to.dx + (e.vx || 0) * 0.25), 9, dt);
      if (time > step.until) { b.dashAngle = b.angle; next("dash", kind.dashFor, 2); }
      return [-to.dx / to.d, -to.dy / to.d, 0.25]; // a small step back, so everyone sees it coming
    }
    if (step.at === "rest") {
      if (time > step.until) next("chase", 0, 0);
      return [0, 0, 0];
    }
    face(b, Math.atan2(to.dy, to.dx), 6, dt);
    if (to.d < 330) next("wind", kind.wind, 1);
    return circle(b, kind, to);
  },
  bomb(b, kind, e, { dx, dy, d }, dt) {
    face(b, Math.atan2(dy, dx), 10, dt);
    if (b.mood !== 2) {
      setMood(b, 1);
      if (d < b.radius + (e.radius || combat.radius) + 34) { setMood(b, 2); b.fuseAt = time + kind.fuse; }
    }
    return [dx / d, dy / d, b.mood === 2 ? 0.35 : 1];
  },
  mortar(b, kind, e, to, dt) {
    face(b, Math.atan2(to.dy, to.dx), 4, dt);
    setMood(b, 1);
    b.fire -= dt;
    if (b.fire <= 0 && to.d < kind.range) {
      b.fire = waitOf(b, kind);
      const ahead = kind.flight * 0.55, edge = HALF - 20, off = () => (Math.random() * 2 - 1) * 35;
      const at = { x: e.x + (e.vx || 0) * ahead + off(), y: e.y + (e.vy || 0) * ahead + off() };
      shootNow(b, b.angle, { x: Math.max(-edge, Math.min(edge, at.x)), y: Math.max(-edge, Math.min(edge, at.y)) });
    }
    return circle(b, kind, to);
  },
};

function wander(b, kind, dt) {
  if (!b.goal || time > b.goal.until || Math.hypot(b.goal.x - b.x, b.goal.y - b.y) < 40) {
    const a = Math.random() * Math.PI * 2, r = kind.lake ? Math.random() * (lake.radius - 90) : 200 + Math.random() * 350;
    b.goal = { x: (kind.lake ? 0 : b.x) + Math.cos(a) * r, y: (kind.lake ? 0 : b.y) + Math.sin(a) * r, until: time + 7 };
    if (!kind.lake && inLake(b.goal.x, b.goal.y, 120)) b.goal.until = 0;
  }
  setMood(b, 0);
  b.step = null;
  if (kind.needles) b.fire = 0.4; // the first answer comes soon
  face(b, Math.atan2(b.vy, b.vx), 3, dt);
  if (!angry(b)) b.hp = Math.min(b.maxHp, b.hp + b.maxHp * 0.08 * mendOf(b) * dt);
  const dx = b.goal.x - b.x, dy = b.goal.y - b.y, d = Math.hypot(dx, dy) || 1;
  return [dx / d, dy / d, 0.5];
}

function moveBot(b, dt) {
  const kind = botKinds[b.k], e0 = b.foe;
  if (time > b.look) { b.look = time + 0.3; chooseFoe(b, kind); }
  if (e0 && b.foe?.dead) b.foe = null;
  if (time > b.turnAt) { b.turnAt = time + 0.8 + Math.random() * 1.6; b.side = Math.random() < 0.5 ? 1 : -1; }
  // A burning fuse and a dash end by themselves, whatever becomes of the target
  if (b.fuseAt && time > b.fuseAt) { shootNow(b, 0); breakBot(b); return; }
  const dashing = b.step?.at === "dash";
  if (dashing && time > b.step.until) { b.step = { at: "rest", until: time + kind.rest }; setMood(b, 0); }
  const e = b.foe;
  let mx = 0, my = 0, pace = 0;
  if (e && !dashing) {
    const dx = e.x - b.x, dy = e.y - b.y;
    [mx, my, pace] = fights[kind.style](b, kind, e, { dx, dy, d: Math.hypot(dx, dy) || 1 }, dt);
  } else if (!dashing && !b.fuseAt) [mx, my, pace] = wander(b, kind, dt);
  // Around shapes and each other. Drones fly over shapes
  const avoid = (o, r) => {
    const dx = b.x - o.x, dy = b.y - o.y, d = Math.hypot(dx, dy) || 1, room = b.radius + r;
    if (d < room + 26) { mx += dx / d * 1.3; my += dy / d * 1.3; }
    if (d < room) { b.x += dx / d * (room - d); b.y += dy / d * (room - d); }
  };
  if (!b.flying) for (const s of shapes) if (standing(s) && Math.abs(s.x - b.x) < 130 && Math.abs(s.y - b.y) < 130) avoid(s, s.radius);
  for (const o of bots.list) if (o !== b) avoid(o, o.radius);
  const len = Math.max(1, Math.hypot(mx, my)), top = kind.speed * pace * chillOf(b) * wade(b) * (heldNow(b) ? 0 : 1);
  const grip = 1 - Math.exp(-6 * dt);
  if (dashing && !heldNow(b)) {
    const dash = kind.dash * chillOf(b) * wade(b);
    b.vx = Math.cos(b.dashAngle) * dash;
    b.vy = Math.sin(b.dashAngle) * dash;
  } else {
    b.vx += (mx / len * top - b.vx) * grip;
    b.vy += (my / len * top - b.vy) * grip;
  }
  pullAlong(b, dt);
  moveShoved(b, dt);
  const edge = HALF - b.radius;
  b.x = Math.max(-edge, Math.min(edge, b.x + b.vx * dt));
  b.y = Math.max(-edge, Math.min(edge, b.y + b.vy * dt));
}

function updateBots(dt) {
  updateShells();
  for (const [n, at] of bots.gone) if (time - at > 10) bots.gone.delete(n);
  if (player.away) bots.hosting = false;
  else if (!bots.hosting && time - bots.heardAt > HOST_QUIET && time - bots.awakeAt > HOST_QUIET && [...net.remotes.keys()].every((id) => net.id < id)) {
    bots.hosting = true;
    bots.next = Math.max(bots.next, ...bots.list.map((b) => b.n + 1));
  }
  if (bots.hosting) {
    bots.out.hits.length = 0;
    botKinds.forEach((kind, k) => {
      if (time < bots.due[k] || bots.list.filter((b) => b.k === k).length >= kind.want) return;
      bots.due[k] = time + 0.4;
      addBot(k);
    });
    watchPeople();
    for (const b of [...bots.list]) {
      const { x, y } = b;
      moveBot(b, dt);
      if (!b.flying) goRound(b, x, y, dt);
    }
  } else {
    if (bots.list.length && time - bots.heardAt > 6 && player.away) bots.list.length = 0; // nobody is playing
    for (const b of bots.list) followNews(b, dt);
  }
}

// ---------- Drawing ----------
// Drones only; the others stand on the floor and are drawn like any other tank (tanks.js, creatures.js)
function drawBot(b) {
  const paint = paintOfBot(b), back = 5 * (b.slide || 0); // a shot throws it back
  const grown = Math.min(1, (time - b.bornAt) / GROW), size = (botKinds[b.k].lake ? 1.75 : 1.5) * grown, x = b.x + (b.kx || 0) - Math.cos(b.angle) * back, y = b.y + (b.ky || 0) - Math.sin(b.angle) * back;
  paintFrost(b, x, y, true);
  ctx.save();
  ctx.translate(x, Y(y));
  ctx.scale(size, size);
  drawDrone({ x: 0, y: 0, angle: b.angle, i: b.n % 5, target: b.mood > 0 || b.muzzle > 0.01 }, { ...(b.flash > 0.1 ? { top: "#ffffff", side: "#d5d9e2" } : paint.turret), glow: paint.glow });
  ctx.restore();
  paintShards(b, x, y, 9, true);
  paintShards(b, x, y, 9, false);
  paintBurning(b, x, y, 15);
  paintFrost(b, x, y, false);
  if (b.muzzle > 0.05) drawGlow(x + Math.cos(b.angle) * 18, Y(y + Math.sin(b.angle) * 18, 22), 24 * b.muzzle, paint.glow, 0.9 * b.muzzle);
}
