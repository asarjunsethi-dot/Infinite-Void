// Master forms, the fifth evolution: what each second part grows into, how it acts in a fight, and how it looks.
// Numbers and models are in parts.js (`masters` says which part becomes what). As everywhere else, each player's own
// game applies the damage, slowing and pushing that reaches them, and the owner's game decides when something goes off.

// ---------- Bolts ----------
// Everything here that hunts a target: rockets, the shot of the energy core, shots thrown back by the true mirror, and
// jumps between enemies. Every game moves them the same way from one message.
const bolts = []; // { kind, by, target, next, x, y, z, angle, damage, at, path }
const boltKinds = {
  // turn: radians per second, and how much more after each second, so a sure one always arrives in the end
  quad: { colors: ["#ff7a3a", "#ffc07a", "#fff3cf"], wide: 9, turn: 3.4, more: 1.2, life: 2.6 },
  core: { colors: ["#1fae78", "#7fe0b5", "#f2fff9"], wide: 17, turn: 6, more: 14, life: 4 },
  truemirror: { colors: ["#8fa0c8", "#dfe7ff", "#ffffff"], wide: 13, turn: 7, more: 18, life: 4 },
  ricochet: { colors: ["#3f7bff", "#8fd3ff", "#ffffff"], wide: 9, turn: 9, more: 30, life: 2 },
};
const speedOfBolt = { quad: () => partList.quad.salvo.speed, core: () => partList.core.store.speed, truemirror: () => partList.truemirror.reflect.speed, ricochet: () => partList.ricochet.bounce.speed };
const PATH_TIME = 0.4; // seconds the light behind a bolt lasts

function launchBolt(kind, by, from, targets, damage, angle, n = 0) {
  const [target, ...next] = targets;
  bolts.push({ kind, by, target, next, x: from.x, y: from.y, z: shot.height, angle: angle ?? Math.atan2(target.y - from.y, target.x - from.x), damage, at: time, n, path: [] });
}

function updateBolts(dt) {
  for (let i = bolts.length - 1; i >= 0; i--) {
    const b = bolts[i], k = boltKinds[b.kind], t = b.target, age = time - b.at;
    const lost = t.dead || (t !== player && !foes().includes(t));
    if (lost || age > k.life) {
      bolts.splice(i, 1);
      if (b.kind === "quad") boltBlast(b); else sparks(b.x, b.y, 0, 0, k.colors[1], 6);
      continue;
    }
    const dx = t.x - b.x, dy = t.y - b.y, far = Math.hypot(dx, dy) || 1, step = speedOfBolt[b.kind]() * dt * (b.kind === "quad" ? 0.55 + Math.min(0.75, age) : 1);
    const off = Math.atan2(dy, dx) - b.angle, most = k.turn * (1 + age * k.more) * dt;
    b.angle += Math.max(-most, Math.min(most, Math.atan2(Math.sin(off), Math.cos(off))));
    const x0 = b.x, y0 = b.y;
    b.x += Math.cos(b.angle) * Math.min(step, far);
    b.y += Math.sin(b.angle) * Math.min(step, far);
    if (b.kind !== "quad" && stoneMet(x0, y0, b.x, b.y)) { bolts.splice(i, 1); sparks(b.x, b.y, 0, 0, k.colors[1], 10); continue; } // rockets fly over it
    // Rockets climb out of their tubes and come down on the target
    b.z = b.kind === "quad" ? shot.height + Math.min(46, age * 130) * Math.min(1, far / 170) : shot.height;
    if (!b.path.length || Math.hypot(b.x - b.path.at(-1).x, b.y - b.path.at(-1).y) > 9) b.path.push({ x: b.x, y: b.y, z: b.z, at: time });
    while (b.path.length && time - b.path[0].at > PATH_TIME) b.path.shift();
    if (b.kind === "quad" && Math.random() < 45 * dt) addParticle({ x: b.x, y: b.y, z: b.z, color: "#a7abb5", size: 7, life: 0.6, gravity: -30, alpha: 0.4 });
    if (far > step + (t.radius || combat.radius) + 6) continue;
    bolts.splice(i, 1);
    if (b.kind === "quad") boltBlast(b); else boltLands(b, dx / far, dy / far, k);
  }
}
const boltBlast = (b) => explode({ owner: b.by, x: b.x, y: b.y, damage: b.damage, splash: partList.quad.salvo.splash });
function boltLands(b, dx, dy, k) {
  const t = b.target;
  if (t === player) hurtLocal(b.by, dx, dy, b.damage);
  else if (b.by === net.id) strike(t, b.damage, dx, dy);
  else if (!t.shield) { t.flash = 1; kick(t, dx, dy, 3); }
  wave(b.x, b.y, k.colors[1], b.kind === "ricochet" ? 42 : 75, 0.35);
  sparks(b.x, b.y, dx, dy, k.colors[1], 10);
  impacts.push({ x: b.x, y: b.y, age: 0, big: b.kind === "ricochet" ? 1.5 : 2.5 });
  playSound(b.kind === "ricochet" ? "zap" : "boom", b.x, b.y);
  if (b.next.length) launchBolt(b.kind, b.by, t, b.next, b.damage * partList.ricochet.bounce.part);
}

// A band of light through points, narrow and faint at its old end. layers: [color, width, strength]
function paintRibbon(points, life, layers) {
  if (points.length < 2) return;
  const before = ctx.globalAlpha;
  ctx.globalCompositeOperation = "lighter";
  ctx.lineCap = "round";
  for (const [color, wide, strength] of layers) {
    ctx.strokeStyle = color;
    for (let i = 1; i < points.length; i++) {
      const p = points[i - 1], q = points[i], left = 1 - (time - q.at) / life;
      if (left <= 0) continue;
      ctx.globalAlpha = before * strength * left;
      ctx.lineWidth = Math.max(0.5, wide * left);
      ctx.beginPath();
      ctx.moveTo(p.x, Y(p.y, p.z ?? 4));
      ctx.lineTo(q.x, Y(q.y, q.z ?? 4));
      ctx.stroke();
    }
  }
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha = before;
}

function drawBolt(b) {
  const { colors, wide } = boltKinds[b.kind], x = b.x, y = Y(b.y, b.z), path = [...b.path, { x: b.x, y: b.y, z: b.z, at: time }];
  if (!nearCamera(b.x, b.y, 200)) return;
  drawGlow(x, Y(b.y), wide * 3, colors[0], 0.35);
  paintRibbon(path, PATH_TIME, [[colors[0], wide * 1.7, 0.35], [colors[1], wide * 0.9, 0.6], [colors[2], wide * 0.35, 0.95]]);
  if (b.kind === "ricochet") { // lightning: jagged lines around the path, new ones all the time
    ctx.strokeStyle = colors[1];
    ctx.lineWidth = 1.6;
    ctx.globalAlpha = 0.9;
    ctx.beginPath();
    path.forEach((p, i) => { const s = i && i < path.length - 1 ? spread(9) : 0; ctx.lineTo(p.x + s, Y(p.y, p.z) + s * 0.8); });
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  if (b.kind === "quad") {
    drawFootprint(b.x, b.y, b.angle, square(9, 3));
    drawGlow(x - Math.cos(b.angle) * 12, y - Math.sin(b.angle) * 12 * TILT, 26, colors[0], 0.95);
    const tilt = { x: b.x, y: b.y, angle: b.angle, lx: 0, ly: 0 };
    drawSmallPrism({ ...tilt, outline: outlineOf("box", 17, 7), z0: b.z - 3, z1: b.z + 4 }, steel);
    const tip = pointAt(b.x, b.y)(b.angle, 12, 0);
    drawSmallPrism({ ...tilt, x: tip[0], y: tip[1], outline: outlineOf("wedge", 8, 8), z0: b.z - 3, z1: b.z + 4 }, ember);
    return;
  }
  drawGlow(x, y, wide * 2.4, colors[1], 0.95);
  ctx.fillStyle = colors[2];
  if (b.kind === "truemirror") { // a spinning splinter of the mirror
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(time * 16);
    blob(ctx, [[13, 0], [0, 5], [-13, 0], [0, -5]], "#ffffff");
    blob(ctx, [[13, 0], [0, 5], [-13, 0]], "#a9b8e0");
    ctx.restore();
    return;
  }
  ctx.beginPath();
  ctx.arc(x, y, wide * 0.42, 0, 7);
  ctx.fill();
}

// ---------- Things that stay for a moment ----------
const waves = [];     // rings of pressure: { x, y, color, size, life, at, arc }. arc: [angle, half of its width] for a part of one
const eruptions = []; // cubes that rise from the floor and sink again: { x, y, at, life, size, high, turn, paint }
const cracks = [];    // glowing cracks: { x, y, at, lines }
const infernos = [];  // closed rings of fire: { points, x, y, at }
function wave(x, y, color, size, life = 0.5, arc) { if (nearCamera(x, y, size)) waves.push({ x, y, color, size, life, at: time, arc }); }
const stone = { top: "#8d8078", side: "#544a46" };
function erupt(x, y, delay, size, high, life, paint) {
  if (nearCamera(x, y, 60) && eruptions.length < 160) eruptions.push({ x, y, at: time + delay, life, size, high, turn: Math.random() * 1.5, paint });
}
function drawEruption(c) {
  const age = (time - c.at) / c.life;
  if (age < 0 || age > 1) return;
  const up = c.high * Math.min(1, age * 7) * (1 - Math.max(0, age - 0.45) / 0.55) ** 0.7;
  if (up > 1) drawBox({ x: c.x, y: c.y, angle: c.turn, len: c.size, wide: c.size, z0: 0, z1: up, lx: 0, ly: 0, round: 1.5 }, c.paint(age));
}
const hotStone = (age) => (age < 0.25 ? ember : stone);
const blueHeat = (age) => heatPaint[Math.round(Math.max(0, 1 - age * 0.9) * HEATS)];

// Broken lines running outward from the middle of a quake
function crackFloor(x, y, size) {
  if (!nearCamera(x, y, size)) return;
  const lines = Array.from({ length: 11 }, (_, i) => {
    let a = i / 11 * Math.PI * 2 + spread(0.2), r = 14;
    const line = [[Math.cos(a) * r, Math.sin(a) * r]], end = size * (0.65 + Math.random() * 0.35);
    while (r < end) { r += 16 + Math.random() * 14; a += spread(0.24); line.push([Math.cos(a) * r, Math.sin(a) * r]); }
    return line;
  });
  cracks.push({ x, y, at: time, lines, size });
  for (let i = 0; i < 22; i++) {
    const a = i / 22 * Math.PI * 2 + spread(0.1), r = size * (i % 2 ? 0.92 : 0.6) + spread(9);
    erupt(x + Math.cos(a) * r, y + Math.sin(a) * r, r / size * 0.16, 10 + Math.random() * 9, 14 + Math.random() * 16, 0.75, hotStone);
  }
}
const CRACK_TIME = 1.7;
function drawCracks() {
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  for (const c of cracks) {
    const age = time - c.at, left = 1 - age / CRACK_TIME, reach = Math.min(1, age * 7) * c.size;
    drawGlow(c.x, Y(c.y), c.size * 0.95, "#ff9f3a", 0.5 * left * left);
    for (const [color, wide, strength] of [["#120d0b", 8, 0.75], ["#ff7a2e", 4.2, left], ["#ffe2a0", 1.6, left * left]]) {
      ctx.strokeStyle = color;
      ctx.lineWidth = wide * (0.4 + 0.6 * left);
      ctx.globalAlpha = Math.max(0, strength * Math.min(1, left * 2));
      ctx.beginPath();
      for (const line of c.lines) line.forEach(([u, v], i) => {
        if (Math.hypot(u, v) > reach) return;
        if (i) ctx.lineTo(c.x + u, Y(c.y + v)); else ctx.moveTo(c.x + u, Y(c.y + v));
      });
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
}

function drawWaves() {
  ctx.globalCompositeOperation = "lighter";
  for (const w of waves) {
    const age = (time - w.at) / w.life, r = w.size * (1 - (1 - age) ** 3), left = 1 - age;
    const [from, to] = w.arc ? [w.arc[0] - w.arc[1], w.arc[0] + w.arc[1]] : [0, Math.PI * 2];
    ctx.strokeStyle = w.color;
    for (const [inside, wide, strength] of [[1, 5, 0.9], [0.9, 14, 0.35], [0.76, 22, 0.16]]) {
      ctx.globalAlpha = strength * left;
      ctx.lineWidth = Math.max(0.5, wide * left);
      ctx.beginPath();
      ctx.ellipse(w.x, Y(w.y, w.arc ? shot.height : 2), r * inside, r * inside * TILT, 0, from, to);
      ctx.stroke();
    }
  }
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha = 1;
}

function updateMoments() {
  const keep = (list, over) => { for (let i = list.length - 1; i >= 0; i--) if (over(list[i])) list.splice(i, 1); };
  keep(waves, (w) => time - w.at > w.life);
  keep(eruptions, (c) => time - c.at > c.life);
  keep(cracks, (c) => time - c.at > CRACK_TIME);
  keep(infernos, (f) => time - f.at > INFERNO_TIME);
}

// ---------- Messages ----------
// All of these travel as a burst (evolve.js): the kind, a place, damage, and the targets where there are any
const masterWaits = { core: 2, ringfire: 0.4, quad: 6, truemirror: 5, ricochet: 0.15, quills: 2 }; // no more often than this
function sendMaster(id, x, y, damage, more) {
  net.send("burst", { id: net.id, k: burstKinds.indexOf(id), x: Math.round(x), y: Math.round(y), m: +damage.toFixed(2), ...more });
}
function receiveMaster(r, id, d) {
  if (!hasPart(r, id) || ![d.x, d.y, d.m].every(Number.isFinite) || Math.hypot(d.x - r.x, d.y - r.y) > (id === "ricochet" ? 1100 : 250)) return;
  // Ricochet follows from hits of the main gun, so it comes no more often than those
  if (!(id === "ricochet" ? allowed(r.id, id, ...inBunches(fastest() / classOf(r).rate)) : allowed(r.id, id, 1 / masterWaits[id], 1))) return;
  const from = { x: d.x, y: d.y }, gain = mostGain("damage");
  const targets = (Array.isArray(d.t) ? d.t : []).slice(0, 4).map(targetOf).filter((t) => t && !t.kind);
  if (id === "ringfire") {
    const k = partList.ringfire.ring, points = [];
    if (!Array.isArray(d.p)) return;
    for (let i = 0; i + 1 < Math.min(d.p.length, 80); i += 2) {
      const p = { x: d.p[i], y: d.p[i + 1] };
      if (!Number.isFinite(p.x) || !Number.isFinite(p.y) || Math.hypot(p.x - d.x, p.y - d.y) > k.longest / 2) return;
      points.push(p);
    }
    if (points.length > 2) igniteRing(r, points, limited(d.m, k.damage, k.damage * gain));
  } else if (id === "quills") {
    if (Number.isFinite(d.a)) shootQuills({ ...from, cls: r.cls, evo: r.evo }, r.id, d.a, limited(d.m, partList.quills.barb.damage, partList.quills.barb.damage * gain));
  } else if (!targets.length) return;
  else if (id === "quad") launchSalvo(r.id, from, d.a, targets, limited(d.m, partList.quad.salvo.damage, partList.quad.salvo.damage * gain));
  else if (id === "core") launchCore(r.id, from, targets[0], limited(d.m, partList.core.store.damage, partList.core.store.damage * gain));
  else if (id === "truemirror") sendBack(r.id, from, targets[0], limited(d.m, 1, partList.truemirror.reflect.most));
  else if (id === "ricochet") launchBolt("ricochet", r.id, from, targets.slice(0, partList.ricochet.bounce.most), limited(d.m, 0, classOf(r).damage * gain * partList.longshot.far[1] * partList.ricochet.bounce.part));
}

// ---------- Normal ----------
// Drone swarm: the enemy you point at comes first, from further away than for other parts, then as in autoTarget
function droneTarget(k) {
  const hive = masterOf(player, "drones")?.hive;
  if (!hive) return autoTarget(k.range);
  const at = input.touch ? null : screenToWorld(mouse.x, mouse.y, shot.height);
  let best = null, nearest = hive.point;
  if (at) for (const r of foes()) {
    if (!fairGame(r) || Math.hypot(r.x - player.x, r.y - player.y) > hive.range + 60) continue;
    const d = Math.hypot(r.x - at.x, r.y - at.y) - (r.radius || combat.radius);
    if (d < nearest) { nearest = d; best = r; }
  }
  return best || autoTarget(hive.range);
}

// Energy core: what heals you past full health is kept in the glass
function storeHealing(amount) {
  const k = partList.core.store;
  if (hasPart(player, "core")) player.charge = Math.min(1, (player.charge || 0) + amount / (tune.health * k.part));
}
function updateCore() {
  if (!hasPart(player, "core") || player.charge < 1 || player.hidden) return;
  const k = partList.core.store, target = autoTarget(k.range, null, true);
  if (!target) return;
  const damage = k.damage * powerGain();
  player.charge = 0;
  sendMaster("core", player.x, player.y, damage, { t: [nameOfTarget(target)] });
  launchCore(net.id, player, target, damage);
}
function launchCore(by, from, target, damage) {
  launchBolt("core", by, from, [target], damage);
  wave(from.x, from.y, "#7fe0b5", 80, 0.45);
  playSound("core", from.x, from.y);
}

// Ring of fire: the trail has met itself, so what lies between is a closed shape
const insideOf = (points, x, y) => {
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const a = points[i], b = points[j];
    if (a.y > y !== b.y > y && x < (b.x - a.x) * (y - a.y) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
};
function watchRing() {
  const points = player.wake?.points, k = partList.ringfire.ring;
  if (!hasPart(player, "ringfire") || !points || points.length < 10 || time < own.ringAt + k.rest) return;
  const end = points.at(-1);
  if (end === own.ringEnd) return;
  own.ringEnd = end;
  let far = 0;
  for (let i = points.length - 2; i > 0; i--) {
    const a = points[i], b = points[i - 1];
    if (b.at <= own.ringAt) return; // never the same fire twice
    far += Math.hypot(points[i + 1].x - a.x, points[i + 1].y - a.y);
    if (far > k.longest) return;
    if (far < 200 || !segmentHits(a.x, a.y, b.x, b.y, end.x, end.y, k.near)) continue;
    const loop = points.slice(i - 1);
    const area = Math.abs(loop.reduce((sum, p, j) => { const q = loop[(j + 1) % loop.length]; return sum + p.x * q.y - q.x * p.y; }, 0)) / 2;
    if (area < k.area) return;
    own.ringAt = time;
    const step = Math.max(1, Math.ceil(loop.length / 32)), shape = loop.filter((_, j) => j % step === 0).map((p) => ({ x: Math.round(p.x), y: Math.round(p.y) }));
    const damage = k.damage * powerGain();
    sendMaster("ringfire", player.x, player.y, damage, { p: shape.flatMap((p) => [p.x, p.y]) });
    igniteRing(player, shape, damage);
    return;
  }
}
const INFERNO_TIME = 1.3;
function igniteRing(e, points, damage) {
  const mine = e === player, x = points.reduce((s, p) => s + p.x, 0) / points.length, y = points.reduce((s, p) => s + p.y, 0) / points.length;
  infernos.push({ points, x, y, at: time, size: Math.max(...points.map((p) => Math.hypot(p.x - x, p.y - y))) });
  const xs = points.map((p) => p.x), ys = points.map((p) => p.y), low = Math.min(...xs), high = Math.max(...xs), top = Math.min(...ys), bottom = Math.max(...ys);
  // Pillars of hot cubes, first at the edge and then toward the middle
  for (let i = 0; i < 110; i++) {
    const at = { x: low + Math.random() * (high - low), y: top + Math.random() * (bottom - top) };
    if (!insideOf(points, at.x, at.y)) continue;
    const near = 1 - Math.min(1, Math.hypot(at.x - x, at.y - y) / Math.max(1, high - low));
    erupt(at.x, at.y, near * 0.28, 9 + Math.random() * 10, 12 + Math.random() * 30 * near, 0.7 + Math.random() * 0.25, blueHeat);
  }
  playSound("ringfire", x, y);
  if (mine) effects.shake = Math.max(effects.shake, 5);
  const by = mine ? net.id : e.id;
  for (const t of [...everyone(), ...(mine ? shapes.filter(standing) : [])]) {
    if (t === e || t.dead || !insideOf(points, t.x, t.y)) continue;
    const d = Math.hypot(t.x - x, t.y - y) || 1;
    if (t === player) hurtLocal(by, (t.x - x) / d, (t.y - y) / d, damage);
    else if (mine) strike(t, damage, (t.x - x) / d, (t.y - y) / d);
    else if (!t.shield) t.flash = 1;
  }
}
function drawInfernos() {
  for (const f of infernos) {
    const age = (time - f.at) / INFERNO_TIME, left = 1 - age;
    if (!nearCamera(f.x, f.y, f.size)) continue;
    const outline = () => { ctx.beginPath(); for (const p of f.points) ctx.lineTo(p.x, Y(p.y, 2)); ctx.closePath(); };
    const heat = ctx.createRadialGradient(f.x, Y(f.y), 0, f.x, Y(f.y), f.size);
    heat.addColorStop(0, "#dff6ff"); heat.addColorStop(0.35, "#6fb8ff"); heat.addColorStop(1, "#1c49d6");
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    outline();
    ctx.globalAlpha = 0.75 * left ** 1.6;
    ctx.fillStyle = heat;
    ctx.fill();
    ctx.lineJoin = "round";
    for (const [color, wide, strength] of [["#2f6bff", 26, 0.4], ["#8fd0ff", 10, 0.8], ["#ffffff", 3, 1]]) {
      ctx.globalAlpha = strength * left;
      ctx.strokeStyle = color;
      ctx.lineWidth = wide * left;
      ctx.stroke();
    }
    // Rings running from the edge to the middle
    ctx.clip();
    ctx.strokeStyle = "#bfe8ff";
    for (let i = 0; i < 3; i++) {
      const part = 1 - ((age * 2.2 + i / 3) % 1);
      ctx.globalAlpha = 0.6 * left * (1 - part);
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.ellipse(f.x, Y(f.y), f.size * part, f.size * part * TILT, 0, 0, 7);
      ctx.stroke();
    }
    ctx.restore();
    drawGlow(f.x, Y(f.y, 10), f.size * 1.2, "#4f9dff", 0.5 * left);
  }
}

// Quad rockets: one for each of up to four enemies, and more than one for each when there are fewer
function updateSalvo() {
  if (!hasPart(player, "quad")) return;
  const k = partList.quad.salvo;
  player.charge = Math.min(1, 1 - (own.salvoAt - time) / k.wait);
  if (time < own.salvoAt || player.hidden) return;
  const targets = [];
  while (targets.length < k.count) { const t = autoTarget(k.range, targets, true); if (!t) break; targets.push(t); }
  if (!targets.length) return;
  own.salvoAt = time + k.wait;
  const damage = k.damage * powerGain();
  sendMaster("quad", player.x, player.y, damage, { a: +player.angle.toFixed(3), t: targets.map(nameOfTarget) });
  launchSalvo(net.id, player, player.angle, targets, damage);
  effects.shake = Math.max(effects.shake, 4);
}
function launchSalvo(by, from, angle, targets, damage) {
  const { count } = partList.quad.salvo, facing = Number.isFinite(angle) ? angle : 0;
  for (let i = 0; i < count; i++) launchBolt("quad", by, from, [targets[i % targets.length]], damage, facing + (i - 1.5) * 0.62, i);
  wave(from.x, from.y, "#ffb36b", 85, 0.45);
  for (let i = 0; i < 12; i++) addParticle({ x: from.x + spread(14), y: from.y + spread(14), z: 26, vx: spread(70), vy: spread(70), vz: 20, color: "#a7abb5", size: 10, life: 0.9, gravity: -20, alpha: 0.45 });
  playSound("salvo", from.x, from.y);
}

// ---------- Tank ----------
const gravityWells = () => fieldsOf("gravity");
// Every game draws in the shards the same way; whoever touches one keeps it, as always (shapes.js)
function drawInShards(dt) {
  const k = partList.gravity.pull;
  for (const h of shards) {
    let best = null, nearest = k.far;
    for (const e of gravityWells()) { const d = Math.hypot(e.x - h.x, e.y - h.y); if (d < nearest) { nearest = d; best = e; } }
    if (!best || nearest < 8) continue;
    const step = Math.min(nearest, k.shards * (1.35 - 0.7 * nearest / k.far) * dt);
    h.x += (best.x - h.x) / nearest * step;
    h.y += (best.y - h.y) / nearest * step;
    if (Math.random() < 14 * dt) addParticle({ x: h.x, y: h.y, z: 6, color: "#ffd166", size: 3, life: 0.35, gravity: 0, alpha: 0.8 });
  }
}

// Stun quake: caught in stone. It holds the tank and not the gun, and the same tank is safe for a while after it
const stunnedNow = (e) => time < e.stunUntil;
function stun(e, { hold, rest }) {
  if (e.kind || e.dead || time < e.stunSafe || (e !== player && !e.npc)) return; // other players tell us themselves (net.js)
  e.stunSafe = time + hold + rest;
  showStun(e, hold);
  if (e !== player) return;
  player.vx = player.vy = player.gustX = player.gustY = player.pushX = player.pushY = 0;
  sendStateNow();
}
function showStun(e, seconds) {
  if (!stunnedNow(e)) {
    playSound("stun", e.x, e.y);
    ring(e.x, e.y, "#ffb84d", 80, 0.4);
    sparks(e.x, e.y, 0, 0, "#ffb84d", 10);
    e.stunAt = time;
  }
  e.stunUntil = time + seconds;
}
// Slabs of stone leaning against the tank, with embers between them
function paintStun(e, x, y, back) {
  if (!stunnedNow(e)) return;
  const size = (e.radius || combat.radius), left = Math.min(1, (e.stunUntil - time) * 4), up = Math.min(1, (time - e.stunAt) * 8) * left, list = [];
  if (back) drawGlow(x, Y(y), size * 2.3, "#ff9f3a", 0.55 * left);
  for (let i = 0; i < 9; i++) {
    const a = i / 9 * Math.PI * 2 + 0.3, r = size + 7 + (i % 3) * 2;
    if (Math.sin(a) < 0 !== back) continue;
    list.push({ x: x + Math.cos(a) * r, y: y + Math.sin(a) * r, angle: a + 0.3, len: 11 + (i % 2) * 4, wide: 13, z0: 0, z1: Math.max(1, (12 + (i * 5) % 9) * up), lx: -Math.cos(a) * 6 * up, ly: -Math.sin(a) * 4 * up, round: 2 });
  }
  for (const b of list.sort((p, q) => p.y - q.y)) drawBox(b, stone);
  if (back) return;
  // Small cubes circle above whoever is held
  for (let i = 0; i < 3; i++) {
    const a = time * 4 + i * 2.09, px = x + Math.cos(a) * 17, py = y + Math.sin(a) * 17;
    drawGlow(px, Y(py, 40), 11, "#ffb84d", 0.8 * left);
    drawBox({ x: px, y: py, angle: a, len: 5, wide: 5, z0: 38, z1: 42.5, lx: 0, ly: 0, round: 1 }, { top: "#ffe2a0", side: "#e08a2e" });
  }
}

// True mirror: catches one attack, whole, and sends it home
function catchAttack(owner, amount, x, y) {
  const k = partList.truemirror.reflect;
  if (!hasPart(player, "truemirror") || !owner || owner === net.id) return false;
  const open = own.caught && own.caught.owner === owner;
  if (!open && (time < own.mirrorAt || own.caught)) return false;
  if (!open) {
    own.caught = { owner, amount: 0, until: time + k.open };
    own.mirrorAt = time + k.wait;
    wave(player.x, player.y, "#dfe7ff", 78, 0.5);
    playSound("mirror");
  }
  own.caught.amount += amount;
  sparks(x, y, 0, 0, "#ffffff", 4);
  popup(player, Math.round(amount), "#dfe7ff");
  return true;
}
function updateMirror() {
  if (!hasPart(player, "truemirror")) return;
  const k = partList.truemirror.reflect, c = own.caught;
  player.charge = Math.min(1, 1 - (own.mirrorAt - time) / k.wait);
  if (!c || time < c.until) return;
  own.caught = null;
  const target = foeById(c.owner), damage = Math.max(1, Math.min(k.most, c.amount));
  if (!target || target.dead) return;
  sendMaster("truemirror", player.x, player.y, damage, { t: [c.owner] });
  sendBack(net.id, player, target, damage);
}
function sendBack(by, from, target, damage) {
  // It leaves to one side and swings around, so everyone sees that it hunts
  launchBolt("truemirror", by, from, [target], damage, Math.atan2(target.y - from.y, target.x - from.x) + 1.1);
  wave(from.x, from.y, "#ffffff", 60, 0.35);
  playSound("mirror", from.x, from.y);
}

// Supernova: shards fly out of the blast. The directions follow from the place, so every game sees the same
const NOVA_SHARD = { color: "#c7a8ff", colors: ["#7a4fe0", "#f3eaff"], chill: 0 };
function novaShards(e, owner, x, y, damage) {
  const k = partList.supernova.flurry, first = (x * 7 + y * 13) % 7;
  for (let i = 0; i < k.count; i++) throwShard(e, owner, x, y, first + i * Math.PI * 2 / k.count, k, damage, NOVA_SHARD);
  wave(x, y, "#c7a8ff", partList.supernova.blast.size * 1.05, 0.7);
  wave(x, y, "#ffffff", partList.supernova.blast.size * 0.6, 0.45);
  for (let i = 0; i < 26; i++) {
    const a = i / 26 * Math.PI * 2 + spread(0.1), r = 40 + Math.random() * 170;
    erupt(x + Math.cos(a) * r, y + Math.sin(a) * r, r / 700, 8 + Math.random() * 7, 12 + Math.random() * 26, 0.65, (age) => (age < 0.3 ? { top: "#ffffff", side: "#c7a8ff" } : violet));
  }
}
// A pellet that stays stuck in what it hits (embed in evolve.js)
function throwShard(e, owner, x, y, angle, k, damage, look) {
  const p = makePellet({ x, y, cls: e.cls, evo: e.evo }, owner, angle, { damage, pellet: k.speed, range: k.range, start: 20, streak: 46, bore: 5 }, look.color);
  projectiles.push(Object.assign(p, { piece: true, shard: { ...look, part: k.part, time: k.time, xp: k.xp } }));
}
function drawThrownShard(p) {
  const x = p.x, y = Y(p.y, shot.height), flat = Math.hypot(p.dx, p.dy * TILT) || 1, dx = p.dx / flat, dy = p.dy * TILT / flat;
  drawGlow(x, y, 17, p.shard.color, 0.75);
  const at = (u, v) => [x + dx * u - dy * v, y + dy * u + dx * v];
  ctx.globalAlpha = 0.45;
  blob(ctx, [at(0, -3), at(-Math.min(46, p.dist - p.start), 0), at(0, 3)], p.shard.color);
  ctx.globalAlpha = 1;
  blob(ctx, [at(13, 0), at(-2, -4), at(-9, 0), at(-2, 4)], p.shard.colors[0]);
  blob(ctx, [at(13, 0), at(-2, -4), at(-9, 0)], p.shard.colors[1]);
}

// ---------- Sniper ----------
// Cluster mines: a wide base on four feet. The light blinks faster and faster before it goes off by itself
function drawClusterMine(m) {
  const k = partList.cluster.mine, age = time - m.at, lit = age > k.arm, last = age > k.life - 2.5, z0 = 0;
  for (let i = 0; i < 4; i++) {
    const a = 0.4 + i * Math.PI / 2;
    drawBox({ x: m.x + Math.cos(a) * 13, y: m.y + Math.sin(a) * 13, angle: a, len: 10, wide: 5, z0, z1: 3, lx: 0, ly: 0, round: 1 }, steel);
  }
  drawBox({ x: m.x, y: m.y, angle: 0.4, len: 19, wide: 19, z0, z1: 6, lx: 0, ly: 0, round: 3 }, gunmetal);
  drawBox({ x: m.x, y: m.y, angle: 0.4, len: 9, wide: 9, z0: 6, z1: 9, lx: 0, ly: 0, round: 2 }, crimson);
  const color = m.e === player ? glowOf(playerColors[net.color]) : "#ff6b6b", beat = 0.5 + 0.5 * Math.sin(time * (last ? 24 : 5));
  drawGlow(m.x, Y(m.y, 9), lit ? 17 + (last ? 12 * beat : 0) : 8, last ? "#ff5a3a" : color, 0.45 + 0.5 * beat);
  if (!lit) return;
  const pulse = calmMotion.matches ? 0.5 : (time * (last ? 1.6 : 0.6) + m.i * 0.3) % 1;
  ctx.strokeStyle = last ? "#ff8a5a" : color;
  ctx.globalAlpha = 0.5 * (1 - pulse);
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.ellipse(m.x, Y(m.y), 14 + 34 * pulse, (14 + 34 * pulse) * TILT, 0, 0, 7); ctx.stroke();
  ctx.globalAlpha = 1;
}

// Railgun: called after a shot flew through something
function surge(p) {
  const k = partList.railgun.surge;
  if (!p.parts?.includes("railgun") || (p.surges || 0) >= k.most) return;
  p.surges = (p.surges || 0) + 1;
  p.damage *= k.damage;
  p.speed *= k.speed;
  p.streak *= 1.22;
  p.bore *= 1.1;
  wave(p.x, p.y, "#8fd3ff", 34 + 13 * p.surges, 0.4);
  wave(p.x, p.y, "#ffffff", 20 + 8 * p.surges, 0.25);
  playSound("rail", p.x, p.y);
}
// Bright rings around the shot, one for each thing it went through, and a light that grows
function drawSurge(p) {
  if (!p.surges) return;
  const x = p.x, y = Y(p.y, shot.height), a = Math.atan2(p.dy * TILT, p.dx);
  drawGlow(x, y, 26 + 9 * p.surges, "#6fb8ff", 0.8);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(a);
  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < p.surges; i++) {
    ctx.globalAlpha = 0.95 - i * 0.12;
    ctx.strokeStyle = i % 2 ? "#ffffff" : "#8fd3ff";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(-9 - i * 13, 0, 3.5, 9 + i * 2.2, 0, 0, 7);
    ctx.stroke();
  }
  ctx.restore();
}

// Ricochet: the owner's game rolls the dice and names everyone in the chain
function jumpOn(e, amount) {
  const k = partList.ricochet.bounce, chain = [];
  let from = e;
  while (chain.length < k.most && Math.random() < k.chance) {
    let best = null, nearest = k.reach;
    for (const r of foes()) {
      if (r === e || chain.includes(r) || !fairGame(r)) continue;
      const d = Math.hypot(r.x - from.x, r.y - from.y);
      if (d < nearest) { nearest = d; best = r; }
    }
    if (!best) break;
    chain.push(from = best);
  }
  if (!chain.length) return;
  const damage = amount * k.part;
  sendMaster("ricochet", e.x, e.y, damage, { t: chain.map(nameOfTarget) });
  launchBolt("ricochet", net.id, e, chain, damage);
  playSound("zap");
}

// Boomerang: a spent shot flies home, and cuts everything on its way but what it just struck
function turnBack(p) {
  if (p.returning || p.back || !p.parts?.includes("boomerang")) return false;
  const home = p.owner === net.id ? player : foeById(p.owner), k = partList.boomerang.comeback;
  if (!home || home.dead) return false;
  Object.assign(p, { returning: home, done: new Set(p.last ? [p.last] : []), damage: p.damage * k.part, speed: p.speed * k.speed, parts: null, element: undefined, seek: null, color: "#c7a8ff",
    dist: 0, start: 0, range: 1800, streak: 90, turnedAt: time });
  wave(p.x, p.y, "#c7a8ff", 30, 0.25);
  return true;
}
// Steers it home; true when it has arrived
function flyHome(p) {
  const e = p.returning, dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy) || 1;
  if (e.dead) return true;
  if (d < (e.radius || combat.radius) + 8) { sparks(p.x, p.y, 0, 0, "#c7a8ff", 4); return true; }
  p.dx = dx / d;
  p.dy = dy / d;
  return false;
}
const bladeArt = () => artOf("blade", 44, 44, (g) => {
  for (const [r, color] of [[20, "#7a4fe0"], [18, "#c7a8ff"], [16, "#ffffff"]]) {
    g.fillStyle = color;
    g.beginPath();
    g.arc(0, 0, r, 0.3, Math.PI * 1.25);
    g.arc(5, 4, r * 0.86, Math.PI * 1.25, 0.3, true);
    g.closePath();
    g.fill();
  }
});
function drawBlade(p) {
  const x = p.x, y = Y(p.y, shot.height);
  drawGlow(x, Y(p.y), 34, "#8a6bd1", 0.3);
  drawGlow(x, y, 27, "#c7a8ff", 0.75);
  const from = { x: p.x - p.dx * Math.min(p.dist, 95), y: p.y - p.dy * Math.min(p.dist, 95), z: shot.height };
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  const light = ctx.createLinearGradient(from.x, Y(from.y, shot.height), x, y);
  light.addColorStop(0, "#8a6bd100");
  light.addColorStop(1, "#c7a8ffcc");
  ctx.strokeStyle = light;
  ctx.lineWidth = 12;
  ctx.beginPath(); ctx.moveTo(from.x, Y(from.y, shot.height)); ctx.lineTo(x, y); ctx.stroke();
  ctx.restore();
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, TILT);
  ctx.rotate(-time * 24);
  ctx.drawImage(bladeArt(), -17, -17, 34, 34);
  ctx.restore();
}

// ---------- Shotgun ----------
// Adrenaline: whole shots count, not their pellets
function countHit(p) {
  const k = partList.adrenaline.sprint;
  if (p.volley === own.volleyHit || p.volley === undefined) return;
  own.volleyHit = p.volley;
  player.hits = (player.hits || 0) + 1;
  if (player.hits < k.hits) return;
  player.hits = 0;
  own.sprintUntil = time + k.time;
  wave(player.x, player.y, "#8fd3ff", 80, 0.4);
  playSound("boost");
}
const sprintSpeed = (e) => (hasPart(e, "adrenaline") && e.charge > 0 ? partList.adrenaline.sprint.speed : 1);

// Quills: a fan of them at the nearest enemy
const QUILL = { color: "#a6e36a", colors: ["#3f7a1e", "#e9ffc9"], chill: 0 };
function shootQuills(e, owner, angle, damage) {
  const k = partList.quills.barb;
  for (let i = 0; i < k.count; i++) throwShard(e, owner, e.x, e.y, angle + (i / (k.count - 1) - 0.5) * 2 * k.cone, k, damage, QUILL);
  wave(e.x, e.y, "#a6e36a", 70, 0.35, [angle, 0.7]);
  playSound("quill", e.x, e.y);
}
function updateQuills() {
  const k = partList.quills.barb;
  if (!hasPart(player, "quills") || player.hidden || time < own.quillAt) return;
  const target = autoTarget(k.near, null, true);
  if (!target) return;
  own.quillAt = time + k.wait;
  const angle = leadAngle(target, k.speed), damage = k.damage * powerGain();
  sendMaster("quills", player.x, player.y, damage, { a: +angle.toFixed(3) });
  shootQuills(player, net.id, angle, damage);
}
// Health drained by your quills becomes experience, in whole points
function drainXp(e, amount) {
  own.drained += amount;
  const whole = Math.floor(own.drained);
  if (whole < 1) return;
  own.drained -= whole;
  popups.push({ target: { x: e.x - 30, y: e.y }, text: "+" + whole, color: "#ffd166", age: 0 });
  gainXp(whole);
}
// A green cord from everyone who is being drained, with lights running along it to the owner
function drawCords() {
  const seen = new Set();
  for (const v of venoms) {
    if (!v.xp || seen.has(v.e)) continue;
    seen.add(v.e);
    const to = v.by === net.id ? player : foeById(v.by), e = v.e;
    if (!to || to.dead || (e !== player && !canSee(e)) || (to !== player && !canSee(to)) || Math.hypot(to.x - e.x, to.y - e.y) > 700) continue;
    const x0 = e.x, y0 = Y(e.y, 12), x1 = to.x, y1 = Y(to.y, 22), mx = (x0 + x1) / 2 + Math.sin(time * 3) * 14, my = (y0 + y1) / 2 - 40;
    ctx.globalCompositeOperation = "lighter";
    for (const [wide, color, strength] of [[7, "#5f9636", 0.35], [2, "#cfff9a", 0.75]]) {
      ctx.strokeStyle = color;
      ctx.globalAlpha = strength;
      ctx.lineWidth = wide;
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(mx, my, x1, y1); ctx.stroke();
    }
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
    for (let i = 0; i < 5; i++) {
      const t = (time * 1.3 + i / 5) % 1, s = 1 - t, x = s * s * x0 + 2 * s * t * mx + t * t * x1, y = s * s * y0 + 2 * s * t * my + t * t * y1;
      drawGlow(x, y, 13, t > 0.5 ? "#ffd166" : "#a6e36a", 0.9);
      ctx.fillStyle = t > 0.5 ? "#fff1c0" : "#f0ffd9";
      ctx.fillRect(x - 2.2, y - 2.2, 4.4, 4.4);
    }
  }
}

// Shockwave: every pellet of the second shot shoves whoever it hits
function shove(e, dx, dy) {
  const units = partList.shockwave.push * SHOVE;
  if (e === player ? player.dead : !(e.npc && bots.hosting)) return; // bots are moved by their host
  e.pushX = (e.pushX || 0) + dx * units;
  e.pushY = (e.pushY || 0) + dy * units;
}
function moveShoved(b, dt) {
  if (!b.pushX && !b.pushY) return;
  const left = Math.exp(-SHOVE * dt);
  b.x += b.pushX * (1 - left) / SHOVE;
  b.y += b.pushY * (1 - left) / SHOVE;
  b.pushX *= left;
  b.pushY *= left;
  if (Math.hypot(b.pushX, b.pushY) < 1) b.pushX = b.pushY = 0;
}
// A front of pressed air in place of the plain light
function drawShove(p) {
  const x = p.x, y = Y(p.y, shot.height), a = Math.atan2(p.dy, p.dx);
  drawGlow(x, y, 26, "#ffb36b", 0.6);
  ctx.globalCompositeOperation = "lighter";
  for (const [back, r, wide, color] of [[0, 13, 3.5, "#fff3cf"], [8, 11, 2.5, "#ffb36b"], [16, 8, 1.8, "#ff7a3a"]]) {
    ctx.strokeStyle = color;
    ctx.lineWidth = wide;
    ctx.beginPath();
    ctx.ellipse(x - p.dx * (back + 8), y - p.dy * TILT * (back + 8), r, r * TILT, 0, a - 1, a + 1);
    ctx.stroke();
  }
  ctx.globalCompositeOperation = "source-over";
}

// ---------- What a shot of the main gun does when it lands ----------
// Every game calls this for every hit (landed in evolve.js)
function masterLanded(p, e, amount) {
  if (p.push && !e.kind) { shove(e, p.dx, p.dy); wave(e.x, e.y, "#ffb36b", 46, 0.3); }
  if (p.owner !== net.id || e.kind) return;
  if (p.parts.includes("adrenaline")) countHit(p);
  if (p.parts.includes("ricochet") && aim.mark === e) jumpOn(e, amount);
}

// ---------- Every frame ----------
Object.assign(own, freshMasters());
function freshMasters() {
  return { ringAt: -9, ringEnd: null, salvoAt: 0, mirrorAt: 0, caught: null, volley: 0, volleyHit: -1, sprintUntil: 0, quillAt: 0, drained: 0 };
}
const chargeShown = (e) => ["core", "quad", "truemirror", "adrenaline"].some((id) => hasPart(e, id));

function updateMasters(dt) {
  updateBolts(dt);
  updateMoments();
  if (gravityWells().length) drawInShards(dt);
  for (const e of everyone()) {
    // The light a sprinting tank leaves behind
    const fast = sprintSpeed(e) > 1 && !e.dead && !e.hidden && Math.hypot(e.vx || 0, e.vy || 0) > 80;
    if (fast) {
      e.dash ||= [];
      const last = e.dash.at(-1);
      if (last && Math.hypot(last.x - e.x, last.y - e.y) > 200) e.dash = [];
      if (!last || Math.hypot(last.x - e.x, last.y - e.y) > 10) e.dash.push({ x: e.x, y: e.y, at: time });
      if (Math.random() < 34 * dt) addParticle({ x: e.x + spread(16), y: e.y + spread(16), z: 4, vz: 30, color: Math.random() < 0.5 ? "#d5efff" : "#8fd3ff", size: 5, life: 0.45, gravity: 60, alpha: 0.9 });
    }
    while (e.dash?.length && time - e.dash[0].at > DASH_TIME) e.dash.shift();
  }
  if (player.dead) { own.caught = null; return; }
  watchRing();
  updateCore();
  updateSalvo();
  updateMirror();
  updateQuills();
  if (hasPart(player, "adrenaline")) player.charge = Math.max(0, (own.sprintUntil - time) / partList.adrenaline.sprint.time);
}
const DASH_TIME = 0.5;

// ---------- On the floor ----------
const wellArt = () => artOf("well", 240, 240, (g) => {
  const dark = g.createRadialGradient(0, 0, 0, 0, 0, 118);
  dark.addColorStop(0, "#1a0208ee"); dark.addColorStop(0.28, "#5a0f1ebb"); dark.addColorStop(0.7, "#c43a5444"); dark.addColorStop(1, "#e2566a00");
  g.fillStyle = dark;
  g.beginPath(); g.arc(0, 0, 118, 0, 7); g.fill();
  g.lineCap = "round";
  for (let arm = 0; arm < 6; arm++) for (let i = 0; i < 26; i++) {
    const t = i / 26, a = arm * Math.PI / 3 + t * 2.7, b = a + 2.7 / 26, r = 114 * (1 - t) ** 1.25 + 12, s = 114 * (1 - t - 1 / 26) ** 1.25 + 12;
    g.globalAlpha = 0.1 + 0.6 * t;
    g.strokeStyle = arm % 2 ? "#ffd9a0" : "#ff6b7d";
    g.lineWidth = 1 + 3 * t;
    g.beginPath(); g.moveTo(Math.cos(a) * r, Math.sin(a) * r); g.lineTo(Math.cos(b) * s, Math.sin(b) * s); g.stroke();
  }
});
const stormArt = () => artOf("storm", 240, 240, (g) => {
  const cold = g.createRadialGradient(0, 0, 10, 0, 0, 118);
  cold.addColorStop(0, "#e6f6ff66"); cold.addColorStop(0.45, "#a9dcff44"); cold.addColorStop(0.62, "#6fb8ff22"); cold.addColorStop(0.92, "#8fd3ff44"); cold.addColorStop(1, "#d5efff00");
  g.fillStyle = cold;
  g.beginPath(); g.arc(0, 0, 118, 0, 7); g.fill();
  g.lineCap = "round";
  g.strokeStyle = "#ffffff";
  for (let arm = 0; arm < 9; arm++) for (let i = 0; i < 9; i++) {
    const r = 40 + (arm * 31 % 76), a = arm * 2.4 + i * 0.085;
    g.globalAlpha = 0.36 * (i + 1) / 9;
    g.lineWidth = 0.6 + i * 0.2;
    g.beginPath(); g.arc(0, 0, r, a, a + 0.09); g.stroke();
  }
});
function turningPicture(picture, e, r, speed, alpha) {
  ctx.save();
  ctx.translate(e.x, Y(e.y));
  ctx.scale(1, TILT);
  ctx.rotate(calmMotion.matches ? 0 : time * speed);
  ctx.globalAlpha = alpha;
  ctx.drawImage(picture, -r, -r, r * 2, r * 2);
  ctx.restore();
}
function drawMasterFloor() {
  drawInfernos();
  drawCracks();
  for (const e of gravityWells()) {
    const { reach } = partList.gravity.pull;
    if (!nearCamera(e.x, e.y, reach)) continue;
    turningPicture(wellArt(), e, reach * 0.62, 1.1, 0.8);
    // Grains that fall inward, faster and faster
    for (let i = 0; i < 26; i++) {
      const t = (time * 0.55 + i * 0.137) % 1, r = reach * (1 - t * t) + 24 * t, a = i * 2.4 + t * 3.2, size = 2 + 3.5 * t;
      ctx.globalAlpha = Math.min(1, t * 4) * 0.85;
      ctx.fillStyle = i % 3 ? "#ff8a94" : "#ffd9a0";
      ctx.fillRect(e.x + Math.cos(a) * r - size / 2, Y(e.y + Math.sin(a) * r, 3) - size / 2, size, size);
    }
    ctx.globalAlpha = 1;
  }
  for (const e of fieldsOf("blizzard")) {
    const r = partList.blizzard.field;
    if (!nearCamera(e.x, e.y, r)) continue;
    turningPicture(stormArt(), e, r, 0.7, 0.75);
    ctx.strokeStyle = "#d5efff";
    ctx.globalAlpha = 0.3;
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.ellipse(e.x, Y(e.y), partList.blizzard.deep.reach, partList.blizzard.deep.reach * TILT, 0, 0, 7); ctx.stroke();
    ctx.globalAlpha = 1;
  }
  for (const e of everyone()) if (e.dash?.length > 1 && !e.dead && !e.hidden) {
    paintRibbon([...e.dash, { x: e.x, y: e.y, at: time }], DASH_TIME, [["#2f8fe0", 36, 0.4], ["#8fd3ff", 19, 0.5], ["#ffffff", 6, 0.8]]);
  }
}
// ---------- In the air, above everything that stands ----------
function drawMasterSky() {
  for (const e of fieldsOf("blizzard")) {
    const reach = partList.blizzard.field;
    if (!nearCamera(e.x, e.y, reach)) continue;
    for (let i = 0; i < 54; i++) {
      const r = 34 + (i * 53 % 262), a = i * 2.4 + time * (2.6 - r / 190), z = 8 + (i * 17 % 40) + 6 * Math.sin(time * 2 + i), size = 2.6 + (i % 4) * 1.2;
      ctx.globalAlpha = 0.9 * Math.min(1, (reach - r) / 60 + 0.25);
      ctx.fillStyle = i % 3 ? "#ffffff" : "#a9dcff";
      const x = e.x + Math.cos(a) * r, y = Y(e.y + Math.sin(a) * r, z);
      ctx.fillRect(x - size / 2, y - size / 2, size, size);
      if (i % 5 === 0) { ctx.globalAlpha *= 0.35; ctx.fillRect(x + Math.sin(a) * 9 - 6, y - Math.cos(a) * 7, 12, 1.4); } // streaks of wind
    }
    ctx.globalAlpha = 1;
  }
  drawCords();
  drawWaves();
  for (const b of bolts) drawBolt(b);
}

// ---------- Moving pieces on the tank itself ----------
// Called twice by paintBlock (tanks.js): first what is behind the turret, then what is in front of it
const turning = () => (calmMotion.matches ? 0 : time);
function paintOrbit(p, x, y, back) {
  const c = classOf(p).parts, charge = p.charge ?? 1;
  if (!c || c.length < 5) return;
  const list = [];
  if (c.includes("gravity")) for (let i = 0; i < 7; i++) {
    const a = turning() * 2.1 + i * 0.898, r = 41 + 4 * Math.sin(i * 2.3), size = 5 + (i % 3) * 2;
    if (Math.sin(a) < 0 === back) list.push({ x: x + Math.cos(a) * r, y: y + Math.sin(a) * r, angle: a * 2, len: size, wide: size, z0: 8 + 5 * Math.sin(a * 2 + i), paint: i % 2 ? crimson : gunmetal, high: size, light: "#ff6b6b" });
  }
  if (c.includes("truemirror")) for (let i = 0; i < 4; i++) {
    const a = turning() * 0.9 + i * Math.PI / 2, ready = charge >= 1;
    if (Math.sin(a) < 0 === back) list.push({ x: x + Math.cos(a) * 46, y: y + Math.sin(a) * 46, angle: a, len: 3.5, wide: 17, z0: 9 + 2 * Math.sin(turning() * 2 + i), high: 5 + 11 * charge, paint: ready ? { top: "#ffffff", side: "#c3cff0" } : gunmetal, light: ready ? "#dfe7ff" : null });
  }
  for (const b of list.sort((q, r) => q.y - r.y)) {
    if (b.light) drawGlow(b.x, Y(b.y, b.z0 + b.high / 2), b.high + 7, b.light, 0.45);
    drawBox({ ...b, z1: b.z0 + b.high, lx: 0, ly: 0, round: 1 }, b.paint);
  }
}
function paintMasterTop(p, c, t) {
  if (!c.parts || c.parts.length < 5) return;
  const charge = p.charge ?? 1, at = (u, v, z) => { const q = t.around(p.angle, u, v); return [q[0] + t.lx, Y(q[1], z) + t.ly]; };
  if (c.parts.includes("core")) paintCore(...at(-1, 0, 23), charge);
  if (c.parts.includes("quad")) for (const v of [-6, 6]) for (const [i, z] of [[0, 25], [1, 31]]) {
    const [x, y] = at(-9, v, z), lit = charge >= (i + (v > 0 ? 2 : 0) + 1) / 4 - 0.001;
    drawGlow(x, y, lit ? 9 : 5, lit ? "#ff9f5a" : "#59606f", 0.95);
  }
  if (c.parts.includes("ringfire")) for (let i = 0; i < 6; i++) {
    const beat = turning() * 1.6 + i / 6, age = beat % 1, a = i * 1.05 + Math.floor(beat) * 0.8, [x, y] = at(-2 + Math.cos(a) * 4, Math.sin(a) * 4, 25 + age * 19), size = 7 * (1 - age);
    drawGlow(x, y, 13 * (1 - age), "#4f9dff", 0.8);
    ctx.fillStyle = age < 0.35 ? "#f2fbff" : age < 0.7 ? "#8fd0ff" : "#3f7bff";
    ctx.fillRect(x - size / 2, y - size / 2, size, size);
  }
  if (c.parts.includes("ricochet")) { // lightning between the two coils
    const [x0, y0] = at(-7, -7.5, 34), [x1, y1] = at(-7, 7.5, 34);
    ctx.lineCap = "round";
    for (const [wide, color] of [[3.5, "rgba(79, 157, 255, 0.5)"], [1.3, "#ffffff"]]) {
      ctx.strokeStyle = color;
      ctx.lineWidth = wide;
      ctx.beginPath();
      for (let i = 0; i <= 5; i++) { const s = i % 5 && !calmMotion.matches ? spread(4) : 0; ctx.lineTo(x0 + (x1 - x0) * i / 5 + s, y0 + (y1 - y0) * i / 5 + s); }
      ctx.stroke();
    }
  }
  if (c.parts.includes("adrenaline")) for (let i = 0; i < 3; i++) {
    const [x, y] = at(-9, (i - 1) * 7, 21), lit = charge > 0 && p.charge !== undefined ? true : i < (p.hits || 0);
    drawGlow(x, y, lit ? 11 : 4, lit ? "#8fd3ff" : "#59606f", 0.95);
  }
}
// The glass of the energy core, with what it holds
function paintCore(x, y, charge) {
  const r = 8.5, flat = r * TILT, high = 19, level = high * Math.max(0.02, charge), full = charge >= 1, beat = full ? 0.5 + 0.5 * Math.sin(turning() * 7) : 0;
  const tube = (h0, h1, rx) => { ctx.beginPath(); ctx.ellipse(x, y - h1, rx, rx * TILT, 0, Math.PI, 0); ctx.ellipse(x, y - h0, rx, rx * TILT, 0, 0, Math.PI); ctx.closePath(); };
  drawGlow(x, y - level / 2, 14 + 15 * charge + 6 * beat, "#35d99a", 0.35 + 0.5 * charge);
  tube(0, high, r); ctx.fillStyle = "rgba(190, 235, 220, 0.2)"; ctx.fill();
  const liquid = ctx.createLinearGradient(x - r, 0, x + r, 0);
  liquid.addColorStop(0, "#c9ffe8"); liquid.addColorStop(0.4, "#35d99a"); liquid.addColorStop(1, "#127a54");
  tube(0, level, r - 1.4); ctx.fillStyle = liquid; ctx.fill();
  ctx.fillStyle = full ? "#ffffff" : "#a6f5d2";
  ctx.beginPath(); ctx.ellipse(x, y - level, r - 1.4, flat - 1.2, 0, 0, 7); ctx.fill();
  ctx.fillStyle = "#e6fff5";
  for (let i = 0; i < 4; i++) { const up = (turning() * 0.8 + i * 0.27) % 1; if (up * high < level - 2) ctx.fillRect(x - 5 + (i * 5 % 9), y - up * high, 1.8, 1.8); }
  tube(0, high, r); ctx.strokeStyle = "rgba(240, 255, 250, 0.75)"; ctx.lineWidth = 1.1; ctx.stroke();
  ctx.strokeStyle = "rgba(255, 255, 255, 0.85)"; ctx.lineWidth = 2; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(x - r + 3, y - high + 3); ctx.lineTo(x - r + 3, y - 4); ctx.stroke();
  // The lid
  ctx.fillStyle = gunmetal.side; tube(high, high + 3, r + 1); ctx.fill();
  ctx.fillStyle = steel.top; ctx.beginPath(); ctx.ellipse(x, y - high - 3, r + 1, (r + 1) * TILT, 0, 0, 7); ctx.fill();
  ctx.fillStyle = full ? "#7fe0b5" : gunmetal.top; ctx.beginPath(); ctx.ellipse(x, y - high - 3, 4, 4 * TILT, 0, 0, 7); ctx.fill();
}
