// Bots: drones and tanks that belong to nobody and fight everyone. The strong ones guard the lake.
//
// There is no server, so one player's game moves them all: the host. Everyone else is told where they
// are inside the host's state messages, draws them, and reports the damage dealt to them. Whoever is
// hit by a bot applies that damage in their own game, as with players. The host keeps the job while it
// is heard; when it goes quiet the lowest id takes over with the bots it already knows.

const botKinds = [
  { id: "drone", flying: true, want: 4, hp: 40, radius: 17, body: 4, speed: 200, damage: 4, rate: 0.7, pellet: 620, range: 300, sight: 370, keep: 190, xp: 40, back: 14 },
  { id: "tank", want: 5, hp: 130, radius: 21, body: 6, speed: 165, damage: 7, rate: 0.6, pellet: 700, range: 360, sight: 420, keep: 230, xp: 130, back: 16 },
  { id: "lakeDrone", lake: true, flying: true, want: 3, hp: 95, radius: 18, body: 6, speed: 225, damage: 6, rate: 0.55, pellet: 700, range: 340, sight: 430, keep: 200, xp: 100, back: 14 },
  { id: "lakeTank", lake: true, want: 2, hp: 360, radius: 24, body: 14, speed: 165, damage: 13, rate: 0.6, pellet: 760, range: 420, sight: 480, keep: 240, xp: 420, back: 24 },
];
const botPaint = {
  plain: { top: "#8a90a0", side: "#535867", glow: "#ff8a8a", turret: { top: "#e2566a", side: "#97303f" } },
  lake: { top: "#5d5578", side: "#383150", glow: "#c79bff", turret: { top: "#b57bf0", side: "#6f3fb0" } },
};
const paintOfBot = (b) => (botKinds[b.k].lake ? botPaint.lake : botPaint.plain);

const bots = {
  list: [],
  hosting: false,
  heardAt: -9, from: null, // the last game that told us about bots
  awakeAt: 0,              // when this game started or came back, so it listens before it takes over
  due: [0, 0, 0, 0],       // when the next one of each kind may appear
  next: 1,
  gone: new Map(),         // number -> time, so a late message never brings one back
  out: { hits: [], shots: [], gone: [] }, // sent with the next state message
};
const HOST_QUIET = 1.5; // seconds without news before someone else takes over
const MAX_BOTS = 24;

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
  return { n, id: "b" + n, k, npc: true, flying: !!kind.flying, cls, evo: kind.id === "lakeTank" ? [0] : [], x, y, tx: x, ty: y, vx: 0, vy: 0, angle: 0, ta: 0,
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
  b.foe = from; // it turns on whoever hurt it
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
    if (++botTurn % 2) d.bt = bots.list.flatMap((b) => [b.n, b.k, b.cls, Math.round(b.x), Math.round(b.y), Math.round(b.angle * 100), Math.round(b.vx), Math.round(b.vy), Math.ceil(b.hp)]);
    if (shots.length) d.bs = shots.splice(0, 40);
    if (gone.length) d.bd = gone.splice(0, 40);
  } else shots.length = gone.length = 0;
  return d;
}

function receiveBotNews(r, d) {
  if (Array.isArray(d.bh) && bots.hosting) for (const hit of d.bh.slice(0, 40)) {
    const b = Array.isArray(hit) && bots.list.find((b) => b.n === hit[0]);
    if (b && hit[1] > 0) takeBotDamage(b, Math.min(hit[1], 200), r);
  }
  if (!Array.isArray(d.bt) && !d.bs && !d.bd) return;
  if (bots.hosting) {
    if (r.id > net.id) return; // it hears us too, and gives up the job
    bots.hosting = false;
  } else if (bots.from && bots.from !== r.id && time - bots.heardAt < HOST_QUIET && bots.from < r.id) return;
  bots.from = r.id;
  bots.heardAt = time;
  if (Array.isArray(d.bd)) for (const n of d.bd.slice(0, 40)) { const b = bots.list.find((b) => b.n === n); if (b) breakBot(b); }
  if (Array.isArray(d.bs)) for (const s of d.bs.slice(0, 40)) {
    const b = Array.isArray(s) && bots.list.find((b) => b.n === s[0]);
    if (b && Number.isFinite(s[1])) botShot(b, s[1]);
  }
  if (!Array.isArray(d.bt)) return;
  const seen = new Set();
  for (let i = 0; i + 8 < d.bt.length && seen.size < MAX_BOTS; i += 9) {
    const [n, k, cls, x, y, a, vx, vy, hp] = d.bt.slice(i, i + 9);
    if (![n, x, y, a, vx, vy, hp].every(Number.isFinite) || !botKinds[k] || !classList[cls] || bots.gone.has(n)) continue;
    let b = bots.list.find((b) => b.n === n);
    if (!b) {
      bots.list.push(b = makeBot(n, k, cls, x, y));
      arrive(b, paintOfBot(b), true);
    }
    seen.add(n);
    Object.assign(b, { tx: x, ty: y, ta: a / 100, vx, vy, hp: Math.min(hp, b.maxHp), heard: time });
  }
  bots.list = bots.list.filter((b) => seen.has(b.n));
}

// ---------- Shooting ----------
const botPellets = (b) => (botKinds[b.k].flying || b.cls !== 3 ? 1 : 4);
function botShot(b, angle) {
  const kind = botKinds[b.k], count = botPellets(b);
  const power = { damage: kind.damage * (count > 1 ? 1.4 : 1) / count, pellet: kind.pellet, range: kind.range, ...(kind.flying && { start: 16, streak: 34, bore: 4 }) };
  for (let i = 0; i < count; i++) {
    const p = makePellet(b, b.id, angle + (i - (count - 1) / 2) * 0.09, power, paintOfBot(b).glow);
    p.npc = true;
    projectiles.push(p);
  }
  b.muzzle = b.slide = 1;
  kick(b, -Math.cos(angle), -Math.sin(angle), 3);
  playSound("auto", b.x, b.y);
}

// ---------- The host moves them ----------
// They leave new players alone until one shoots at them
const people = () => [player, ...net.remotes.values()].filter((e) => !e.dead && !e.hidden && !(e === player ? player.rookie || time < player.shieldUntil : e.shield));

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

function chooseFoe(b, kind) {
  const near = (e) => Math.hypot(e.x - b.x, e.y - b.y), all = people();
  const angry = b.foe && !b.foe.dead && !b.foe.hidden && (b.foe === player || net.remotes.has(b.foe.id)) && time - (b.hurtAt ?? -9) < 6 && near(b.foe) < 800;
  if (!angry) {
    const keep = all.includes(b.foe) && near(b.foe) < kind.sight * 1.3 ? b.foe : null;
    b.foe = all.filter((e) => near(e) < kind.sight).sort((p, q) => near(p) - near(q))[0] || keep;
  }
  // The guards do not follow far from the water
  if (kind.lake && b.foe && Math.hypot(b.foe.x, b.foe.y) > lake.radius + 260) b.foe = null;
}

function moveBot(b, dt) {
  const kind = botKinds[b.k];
  if (time > b.look) { b.look = time + 0.3; chooseFoe(b, kind); }
  if (time > b.turnAt) { b.turnAt = time + 0.8 + Math.random() * 1.6; b.side = Math.random() < 0.5 ? 1 : -1; }
  let mx = 0, my = 0, pace = 1;
  const e = b.foe;
  if (e) {
    const dx = e.x - b.x, dy = e.y - b.y, d = Math.hypot(dx, dy) || 1;
    const toward = Math.max(-1, Math.min(1, (d - kind.keep) / 70)), across = b.side * (1 - 0.6 * Math.abs(toward));
    mx = dx / d * toward - dy / d * across;
    my = dy / d * toward + dx / d * across;
    const t = d / kind.pellet, goal = Math.atan2(dy + (e.vy || 0) * t * 0.7, dx + (e.vx || 0) * t * 0.7);
    b.angle += Math.atan2(Math.sin(goal - b.angle), Math.cos(goal - b.angle)) * (1 - Math.exp(-7 * dt));
    b.fire -= dt;
    if (b.fire <= 0 && d < kind.range) {
      b.fire = kind.rate * numbOf(b) * (0.85 + Math.random() * 0.3);
      const angle = b.angle + (Math.random() + Math.random() - 1) * 0.16; // they miss like people do
      botShot(b, angle);
      bots.out.shots.push([b.n, +angle.toFixed(3)]);
    }
  } else {
    // Wandering
    if (!b.goal || time > b.goal.until || Math.hypot(b.goal.x - b.x, b.goal.y - b.y) < 40) {
      const a = Math.random() * Math.PI * 2, r = kind.lake ? Math.random() * (lake.radius - 90) : 200 + Math.random() * 350;
      b.goal = { x: (kind.lake ? 0 : b.x) + Math.cos(a) * r, y: (kind.lake ? 0 : b.y) + Math.sin(a) * r, until: time + 7 };
      if (!kind.lake && inLake(b.goal.x, b.goal.y, 120)) b.goal.until = 0;
    }
    const dx = b.goal.x - b.x, dy = b.goal.y - b.y, d = Math.hypot(dx, dy) || 1;
    mx = dx / d; my = dy / d; pace = 0.5;
    const goal = Math.atan2(b.vy, b.vx);
    b.angle += Math.atan2(Math.sin(goal - b.angle), Math.cos(goal - b.angle)) * (1 - Math.exp(-3 * dt));
    if (time - (b.hurtAt ?? -9) > 6) b.hp = Math.min(b.maxHp, b.hp + b.maxHp * 0.08 * dt);
  }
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
  b.vx += (mx / len * top - b.vx) * grip;
  b.vy += (my / len * top - b.vy) * grip;
  pullAlong(b, dt);
  const edge = HALF - b.radius;
  b.x = Math.max(-edge, Math.min(edge, b.x + b.vx * dt));
  b.y = Math.max(-edge, Math.min(edge, b.y + b.vy * dt));
}

function updateBots(dt) {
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
    for (const b of [...bots.list]) moveBot(b, dt);
  } else {
    if (bots.list.length && time - bots.heardAt > 6 && player.away) bots.list.length = 0; // nobody is playing
    for (const b of bots.list) followNews(b, dt);
  }
}

// ---------- Drawing ----------
// Drones only; the tanks are drawn like any other tank
function drawBot(b) {
  const paint = paintOfBot(b);
  const grown = Math.min(1, (time - b.bornAt) / GROW), size = (botKinds[b.k].lake ? 1.75 : 1.5) * grown, x = b.x + (b.kx || 0), y = b.y + (b.ky || 0);
  paintFrost(b, x, y, true);
  ctx.save();
  ctx.translate(x, Y(y));
  ctx.scale(size, size);
  drawDrone({ x: 0, y: 0, angle: b.angle, i: b.n % 5, target: !!b.foe || b.muzzle > 0.01 }, { ...(b.flash > 0.1 ? { top: "#ffffff", side: "#d5d9e2" } : paint.turret), glow: paint.glow });
  ctx.restore();
  paintShards(b, x, y, 9, true);
  paintShards(b, x, y, 9, false);
  paintBurning(b, x, y, 15);
  paintFrost(b, x, y, false);
  if (b.muzzle > 0.05) drawGlow(x + Math.cos(b.angle) * 18, Y(y + Math.sin(b.angle) * 18, 22), 24 * b.muzzle, paint.glow, 0.9 * b.muzzle);
}
