// Evolution in a fight: choosing a part, and what every part does each frame or when a shot lands. The parts themselves and their numbers are in parts.js.
//
// As with pellets, every player's game moves every turret shot, drone and rocket, and each player
// applies the damage they receive themselves.

Object.assign(player, { evo: [], guard: 1, dashing: false });
const own = { gunAt: 0, rocketAt: 0, dashAt: 0, dashEnd: 0, dashX: 0, dashY: 0, quakeAt: 0, echoAt: 0, mineAt: 0, mineId: 0 }; // times your parts are ready again

// How much your Power ranks add; parts gain the same as the main gun
const powerGain = () => tune.damage / classOf(player).damage;
// The same for anyone. Body damage grows with Power too and is part of every state message
const gainOf = (e) => (e === player ? powerGain() : 1 + (mostGain("damage") - 1) * Math.max(0, e.body - classOf(e).body || 0) / (3 * MAX_RANK));

// ---------- Choosing ----------
// The next evolution you may pick, or null
const pendingEvolution = () => (!net.alone && build.level >= EVOLVE_AT[player.evo.length] ? nextParts(classOf(player).id, player.evo) : null);

function evolve(choice) {
  if (!pendingEvolution()?.[choice] || player.dead) return false;
  player.evo = [...player.evo, choice];
  player.guard = 1;
  applyBuild();
  showEvolution(player, playerColors[net.color]);
  sendStateNow();
  return true;
}

function showEvolution(e, colors) {
  e.flash = 1;
  ring(e.x, e.y, glowOf(colors), 130, 0.8);
  ring(e.x, e.y, "#ffd166", 80, 0.6);
  playSound("evolve", e.x, e.y);
}

// ---------- Targets ----------
// The nearest thing an automatic part may attack. Shapes count only while you are shooting yourself,
// so nobody can gain levels by standing still.
function autoTarget(range) {
  let best = null, nearest = range;
  const consider = (e) => {
    const d = Math.hypot(e.x - player.x, e.y - player.y) - (e.radius || combat.radius);
    if (d < nearest) { nearest = d; best = e; }
  };
  for (const r of net.remotes.values()) if (!r.dead && !r.hidden && !r.shield) consider(r);
  if (best) return best;
  if (time - player.lastShot > 1.5) return null;
  for (const s of shapes) if (standing(s)) consider(s);
  return best;
}

// Damage from one of your own parts, on anything but yourself. (dx, dy) is the way it was pushed
function strike(e, amount, dx, dy) {
  if (e.kind) { effects.hitMarker = 1; playSound("hit"); hurtShape(e, amount, true); return; }
  confirmHit(e, e.shield, amount);
  if (!e.shield) { e.flash = 1; kick(e, dx, dy, 3); }
}

// ---------- Guns: auto turret and rockets ----------
function fireGun(kind, id, angle) {
  const gun = partList[id].gun, gain = powerGain();
  const power = { ...gun, damage: gun.damage * gain, range: gun.range || tune.range };
  projectiles.push(makePellet(player, net.id, angle, power));
  net.send("shot", { id: net.id, x: +player.x.toFixed(1), y: +player.y.toFixed(1), a: [+angle.toFixed(4)], g: kind, m: +power.damage.toFixed(2) });
  playSound(id === "rockets" ? "rocket" : "auto");
}
const gunKinds = [null, "turret", "rockets"]; // the g of a shot message

// A shot from a part of another player
function receiveGun(r, d) {
  const id = gunKinds[d.g], c = classOf(r);
  if (!id || !c.parts?.includes(id) || !Number.isFinite(d.a[0])) return;
  const gun = partList[id].gun;
  const power = { ...gun, damage: limited(d.m, gun.damage, gun.damage * mostGain("damage")), range: gun.range || c.range };
  projectiles.push(makePellet({ x: d.x, y: d.y, cls: r.cls, evo: r.evo }, r.id, d.a[0], power, glowOf(playerColors[r.color])));
  if (id === "turret") r.gunAngle = d.a[0];
  playSound(id === "rockets" ? "rocket" : "auto", r.x, r.y);
}

// Called when you shoot: a rocket goes along whenever one is ready
function fireRocket() {
  if (!hasPart(player, "rockets") || time < own.rocketAt) return;
  own.rocketAt = time + partList.rockets.gun.rate;
  fireGun(2, "rockets", player.angle);
}

// Aim ahead of a moving target
function leadAngle(e, speed) {
  const t = Math.hypot(e.x - player.x, e.y - player.y) / speed;
  return Math.atan2(e.y + (e.vy || 0) * t - player.y, e.x + (e.vx || 0) * t - player.x);
}

function updateTurret() {
  if (!hasPart(player, "turret")) return;
  const gun = partList.turret.gun, target = player.hidden ? null : autoTarget(gun.range - 10);
  player.gunAngle = target ? leadAngle(target, gun.pellet) : player.angle;
  if (!target || time < own.gunAt) return;
  own.gunAt = time + gun.rate;
  fireGun(1, "turret", player.gunAngle);
}

// True when a rocket touched something this step; it then blows up
function rocketHit(p, x0, y0) {
  const near = (e) => segmentHits(x0, y0, p.x, p.y, e.x, e.y, (e.radius || combat.radius) + combat.pelletRadius);
  let hit = p.owner !== net.id && !player.dead && near(player) ? player : null;
  if (!hit) for (const r of net.remotes.values()) if (!r.dead && r.id !== p.owner && near(r)) { hit = r; break; }
  hit ||= shapeTouching(x0, y0, p.x, p.y, combat.pelletRadius);
  if (!hit) return false;
  touch(p, hit);
  explode(p);
  return true;
}

// Full damage in the middle, half at the edge
function explode(p) {
  const part = (e) => {
    const d = Math.max(0, Math.hypot(e.x - p.x, e.y - p.y) - (e.radius || combat.radius));
    return d > p.splash ? 0 : 1 - 0.5 * d / p.splash;
  };
  const away = (e) => { const d = Math.hypot(e.x - p.x, e.y - p.y) || 1; return [(e.x - p.x) / d, (e.y - p.y) / d]; };
  ring(p.x, p.y, p.glow || "#ff9f5a", p.splash + 10, 0.4);
  sparks(p.x, p.y, 0, 0, p.glow || "#ffb36b", 12);
  impacts.push({ x: p.x, y: p.y, age: 0, big: 3 });
  playSound("boom", p.x, p.y);
  const mine = p.owner === net.id;
  if (!mine && !player.dead && part(player)) hurtLocal(p.owner, ...away(player), p.damage * part(player));
  const others = [...net.remotes.values()].filter((r) => !r.dead && r.id !== p.owner);
  for (const e of others) {
    if (!part(e)) continue;
    if (mine) strike(e, p.damage * part(e), ...away(e));
    else if (!e.shield) e.flash = 1;
  }
  if (!mine) return;
  for (const s of shapes) if (standing(s) && part(s)) strike(s, p.damage * part(s), ...away(s));
}

// ---------- Drones ----------
const droneColors = (e) => (e === player ? playerColors[net.color] : playerColors[e.color] || playerColors[0]);

function launchDrone(e, d, target, damage) {
  Object.assign(d, { target, damage, age: 0 });
  playSound("drone", e.x, e.y);
}

function receiveDrone(r, m) {
  const d = r.drones?.[m.i];
  if (!d || !hasPart(r, "drones")) return;
  const target = m.t === net.id ? player : typeof m.t === "number" ? shapes[m.t] : net.remotes.get(m.t);
  if (target) launchDrone(r, d, target, limited(m.m, partList.drones.drone.damage, partList.drones.drone.damage * mostGain("damage")));
}

function updateDrones(e, dt) {
  if (e.dead || !hasPart(e, "drones")) { e.drones = null; return; }
  const k = partList.drones.drone;
  e.drones ||= [0, 1].map((i) => ({ i, x: e.x, y: e.y, angle: 0, target: null, ready: time + 0.6 + i * k.wait / 2 }));
  for (const d of e.drones) {
    if (d.target) {
      const t = d.target, dx = t.x - d.x, dy = t.y - d.y, far = Math.hypot(dx, dy) || 1;
      d.age += dt;
      d.angle = Math.atan2(dy, dx);
      if (t.dead || (t.kind && !standing(t)) || d.age > k.life) { d.target = null; continue; }
      const step = Math.min(far, k.speed * dt);
      d.x += dx / far * step;
      d.y += dy / far * step;
      if (far - step > (t.radius || combat.radius) + 8) continue;
      sparks(d.x, d.y, dx / far, dy / far, glowOf(droneColors(e)), 4);
      if (e === player) strike(t, d.damage, dx / far, dy / far);
      else if (t === player) hurtLocal(e.id, dx / far, dy / far, d.damage);
      else if (!t.shield) t.flash = 1;
      d.target = null;
      continue;
    }
    // Circling the tank, turned the way it aims
    const a = time * 1.4 + d.i * Math.PI, ease = 1 - Math.exp(-7 * dt);
    d.x += (e.x + Math.cos(a) * 48 - d.x) * ease;
    d.y += (e.y + Math.sin(a) * 48 - d.y) * ease;
    d.angle = e.angle;
    if (e !== player || time < d.ready || player.hidden) continue;
    const target = autoTarget(k.range);
    if (!target) continue;
    d.ready = time + k.wait;
    launchDrone(player, d, target, k.damage * powerGain());
    net.send("drone", { id: net.id, i: d.i, t: target.kind ? target.slot : target.id, m: +d.damage.toFixed(2) });
  }
}

// ---------- Shield ----------
// Takes what the shield can off a hit and returns the rest. player.guard is the part still left, 0 to 1
function absorb(amount) {
  if (!hasPart(player, "shield") || player.guard <= 0) return amount;
  const full = classOf(player).guard * tune.health;
  const taken = Math.min(amount, player.guard * full);
  player.guard = Math.max(0, player.guard - taken / full);
  if (player.guard < 0.001) {
    player.guard = 0;
    ring(player.x, player.y, domeColor(classOf(player)), 60);
    playSound("break");
    if (hasPart(player, "nova")) fireBurst("nova", player.x, player.y);
  }
  return amount - taken;
}

// ---------- Boost ----------
const boostWait = () => Math.max(0, own.dashAt - time) / partList.boost.dash.wait; // 1 just used, 0 ready
function boost() {
  if (phase !== "play" || player.dead || !hasPart(player, "boost") || time < own.dashAt) return;
  readInput(); // a direction pressed together with the boost counts
  const k = partList.boost.dash;
  const angle = input.x || input.y ? Math.atan2(input.y, input.x) : player.angle;
  own.dashAt = time + k.wait;
  own.dashEnd = time + k.time;
  own.dashX = Math.cos(angle);
  own.dashY = Math.sin(angle);
  playSound("boost");
  sendStateNow();
}

// Called by updatePlayer: while boosting, the speed is fixed
function applyBoost() {
  player.dashing = !player.dead && time < own.dashEnd;
  if (!player.dashing) return;
  const speed = tune.speed * partList.boost.dash.speed;
  player.vx = own.dashX * speed;
  player.vy = own.dashY * speed;
}

// ---------- Trails: the wake of a boost, and the fire it can leave ----------
const TRAIL_TIME = 0.55; // seconds a plain trail glows
const trails = []; // { e, points: [{ x, y, at }], at, live, burn }
const segmentsOf = (t) => t.points.slice(1).map((b, i) => [t.points[i], b]);

function updateTrails() {
  const dash = partList.boost.dash;
  for (const e of [player, ...net.remotes.values()]) {
    const running = e.wake && time - e.wake.at < dash.time * 2;
    if (!e.dashing || e.dead || !hasPart(e, "boost")) { if (e.wake) e.wake.live = false; continue; }
    // One trail for each boost, and no more often than a boost can be ready
    if (!e.wake || (!e.wake.live && time - e.wake.at > dash.wait * 0.8)) {
      e.wake = { e, points: [{ x: e.x, y: e.y, at: time }], at: time, live: true, burn: hasPart(e, "fire") };
      trails.push(e.wake);
    } else if (running && e.wake.live) {
      const last = e.wake.points.at(-1);
      if (Math.hypot(e.x - last.x, e.y - last.y) > 6) e.wake.points.push({ x: e.x, y: e.y, at: time });
    }
  }
  const burn = partList.fire.burn;
  for (let i = trails.length - 1; i >= 0; i--) {
    const t = trails[i];
    if (time - t.points.at(-1).at > (t.burn ? burn.time : TRAIL_TIME)) { trails.splice(i, 1); continue; }
    if (!t.burn) continue;
    if (Math.random() < 0.5) {
      const p = t.points[Math.floor(Math.random() * t.points.length)];
      if (time - p.at < burn.time) addParticle({ x: p.x + spread(8), y: p.y + spread(8), color: Math.random() < 0.5 ? "#ff9f5a" : "#ffd166", size: 5, life: 0.45, vz: 45, gravity: -30, alpha: 0.9 });
    }
    const hot = segmentsOf(t).filter(([a]) => time - a.at < burn.time);
    const within = (e) => hot.some(([a, b]) => segmentHits(a.x, a.y, b.x, b.y, e.x, e.y, (e.radius || combat.radius) + burn.reach));
    const ready = (e) => time - (e.burntAt ?? -9) > burn.every && within(e);
    if (t.e !== player) {
      if (!player.dead && ready(player)) { player.burntAt = time; hurtLocal(t.e.id, 0, 0, burn.damage * gainOf(t.e), { quiet: true }); }
      continue;
    }
    for (const e of [...net.remotes.values(), ...shapes]) {
      if (e.kind ? !standing(e) : e.dead) continue;
      if (Math.hypot(e.x - t.points[0].x, e.y - t.points[0].y) < 500 && ready(e)) { e.burntAt = time; strike(e, burn.damage * powerGain(), 0, 0); }
    }
  }
}

// A band of light that narrows and fades toward its older end, on the floor
function drawTrails() {
  for (const t of trails) {
    const long = t.burn ? partList.fire.burn.time : TRAIL_TIME;
    const pieces = segmentsOf(t);
    if (t.live && !t.e.dead) pieces.push([t.points.at(-1), { x: t.e.x, y: t.e.y, at: time }]);
    ctx.lineCap = "butt"; // round ends would overlap and show as beads
    ctx.globalCompositeOperation = "lighter";
    for (const [color, wide, strength] of [["#ff7a3a", 20, 0.3], ["#ffb36b", 11, 0.4], ["#fff0c8", 4, 0.6]]) {
      ctx.strokeStyle = color;
      pieces.forEach(([a, b], i) => {
        const left = (1 - (time - b.at) / long) * (t.burn ? 1 : (i + 1) / pieces.length);
        if (left <= 0) return;
        ctx.globalAlpha = strength * Math.min(1, left * 1.5);
        ctx.lineWidth = wide * (0.25 + 0.75 * left);
        ctx.beginPath();
        ctx.moveTo(a.x, Y(a.y, 4));
        ctx.lineTo(b.x, Y(b.y, 4));
        ctx.stroke();
      });
    }
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
  }
}

// ---------- Bursts: quake, nova and mines ----------
const burstKinds = [null, "quake", "nova", "mines"]; // the k of a burst message
const burstGlow = { quake: "#ffb84d", nova: "#c7a8ff", mines: "#ff6b6b" };
const burstAt = (owner, id, x, y, damage) => explode({ owner, x, y, damage, splash: partList[id].blast.size, glow: burstGlow[id] });

function fireBurst(id, x, y, mine) {
  const damage = partList[id].blast.damage * powerGain();
  net.send("burst", { id: net.id, k: burstKinds.indexOf(id), x: Math.round(x), y: Math.round(y), m: +damage.toFixed(2), ...(mine !== undefined && { i: mine }) });
  burstAt(net.id, id, x, y, damage);
}

function receiveBurst(r, d) {
  const id = burstKinds[d.k], blast = id && partList[id].blast;
  if (!blast || !hasPart(r, id) || !Number.isFinite(d.x) || !Number.isFinite(d.y)) return;
  if (time - (r.burstAt ?? -9) < blast.wait * 0.6) return; // not more often than the part allows
  if (id === "mines") {
    const at = mines.findIndex((m) => m.e === r && m.i === d.i);
    if (at < 0) return; // only a mine that was really laid
    mines.splice(at, 1);
  } else if (Math.hypot(d.x - r.x, d.y - r.y) > 200) return;
  r.burstAt = time;
  burstAt(r.id, id, d.x, d.y, limited(d.m, blast.damage, blast.damage * mostGain("damage")));
}

function updateQuake() {
  const blast = partList.quake.blast;
  if (!hasPart(player, "quake") || player.hidden || time < own.quakeAt || !autoTarget(blast.size * 0.8)) return;
  own.quakeAt = time + blast.wait;
  effects.shake = Math.max(effects.shake, 3);
  fireBurst("quake", player.x, player.y);
}

// ---------- Mines ----------
const mines = []; // { e, i, x, y, at }
function layMine(e, i, x, y) {
  mines.push({ e, i, x, y, at: time });
  const mine = mines.filter((m) => m.e === e);
  if (mine.length > partList.mines.mine.most) mines.splice(mines.indexOf(mine[0]), 1);
}
function receiveMine(r, d) {
  if (!hasPart(r, "mines") || !Number.isFinite(d.x) || !Number.isFinite(d.y) || Math.hypot(d.x - r.x, d.y - r.y) > 200) return;
  layMine(r, d.i, d.x, d.y);
}
function updateMines() {
  const k = partList.mines.mine;
  for (let i = mines.length - 1; i >= 0; i--) {
    const m = mines[i], gone = m.e !== player && !net.remotes.has(m.e.id);
    if (gone || m.e.dead || !hasPart(m.e, "mines") || time - m.at > k.life) mines.splice(i, 1);
  }
  if (player.dead || !hasPart(player, "mines")) return;
  const last = mines.findLast((m) => m.e === player);
  if (!player.hidden && time > own.mineAt && Math.hypot(player.vx, player.vy) > 100 && (!last || Math.hypot(last.x - player.x, last.y - player.y) > k.apart)) {
    own.mineAt = time + k.wait;
    layMine(player, ++own.mineId, player.x, player.y);
    net.send("mine", { id: net.id, i: own.mineId, x: Math.round(player.x), y: Math.round(player.y) });
  }
  // Your own game decides when your mines go off, so everyone sees the same one explode
  for (const m of mines.filter((m) => m.e === player && time - m.at > k.arm)) {
    const near = [...net.remotes.values()].some((r) => !r.dead && !r.shield && Math.hypot(r.x - m.x, r.y - m.y) < k.near + (r.radius || combat.radius));
    if (!near) continue;
    mines.splice(mines.indexOf(m), 1);
    fireBurst("mines", m.x, m.y, m.i);
    break; // one at a time
  }
}
function drawMine(m) {
  drawBox({ x: m.x, y: m.y, angle: 0.4, len: 13, wide: 13, z0: 0, z1: 4, lx: 0, ly: 0, round: 3 }, gunmetal);
  const lit = time - m.at > partList.mines.mine.arm;
  drawGlow(m.x, Y(m.y, 5), lit ? 11 : 6, m.e === player ? glowOf(playerColors[net.color]) : "#ff6b6b", lit ? 0.65 + 0.3 * Math.sin(time * 5) : 0.4);
}

// ---------- What a shot does when it lands ----------
const SLY = 1, ECHO = 2; // the k of a shot message: fired from hiding, or a second volley
const volleyGain = (e, kind) =>
  (kind === SLY && hasPart(e, "ambush") ? partList.ambush.sly : kind === ECHO && hasPart(e, "echo") ? partList.echo.echo.part : 1);

// The damage of a pellet on this target. Every game works it out the same way
function hitDamage(p, e) {
  let amount = p.damage;
  if (p.parts?.includes("longshot")) {
    const [near, far] = partList.longshot.far;
    amount *= near + (far - near) * Math.min(1, p.dist / p.range);
  }
  // Only for a target that was cold before this shot, not from the first pellet of the same one
  if (p.parts?.includes("shatter") && time < e.chillUntil && time - e.chillFrom > 0.15) amount *= partList.shatter.crack;
  return amount;
}

function landed(p, e, amount) {
  if (!p.parts) return;
  if (p.parts.includes("frost")) chill(e, partList.frost.chill);
  if (p.parts.includes("venom")) poison(e, p.owner, amount * partList.venom.poison.part);
  if (p.parts.includes("leech") && p.owner === net.id && !player.dead) {
    const gain = Math.min(amount * partList.leech.drink, tune.health - player.hp);
    if (gain > 0) { player.hp += gain; popup(player, gain, HEAL); }
  }
}

// The mirror sends a shot back the way it came. Piercing shots, and shots already sent back, are not caught
function throwBack(p, e) {
  if (p.back || !hasPart(e, "mirror") || !bubbleUp(e) || p.parts?.includes("pierce")) return;
  projectiles.push({ ...p, dx: -p.dx, dy: -p.dy, dist: 0, start: 0, back: true, parts: null, damage: p.damage * partList.mirror.back,
    owner: e === player ? net.id : e.id, color: e === player ? undefined : glowOf(playerColors[e.color]) });
}

// Cold: chillUntil slows the tank, numbUntil also its gun
function chill(e, seconds, gun) {
  if (!(time < e.chillUntil)) e.chillFrom = time;
  e.chillUntil = Math.max(e.chillUntil || 0, time + seconds);
  if (gun) e.numbUntil = time + seconds;
}
const chillOf = (e) => (time < e.chillUntil ? 0.72 : 1);
const numbOf = (e) => (time < e.numbUntil ? 1.25 : 1);

// Venom: the rest of the damage follows in small steps
const venoms = []; // { e, by, step, left, next }
function poison(e, by, amount) {
  const k = partList.venom.poison;
  venoms.push({ e, by, step: amount * k.every / k.time, left: Math.round(k.time / k.every), next: time + k.every });
}
function updateVenoms() {
  const due = new Map(); // all steps of one moment on one target, added up
  for (let i = venoms.length - 1; i >= 0; i--) {
    const v = venoms[i];
    if (v.e.dead || (v.e.kind && !standing(v.e))) { venoms.splice(i, 1); continue; }
    if (time < v.next) continue;
    v.next += partList.venom.poison.every;
    const sum = due.get(v.e) || { by: v.by, mine: 0, all: 0 };
    sum.all += v.step;
    if (v.by === net.id) sum.mine += v.step;
    due.set(v.e, sum);
    if (--v.left <= 0) venoms.splice(i, 1);
  }
  for (const [e, { by, mine, all }] of due) {
    addParticle({ x: e.x + spread(10), y: e.y + spread(10), z: 16, vz: 50, color: "#a6e36a", size: 5, life: 0.5, gravity: 60 });
    if (e === player) hurtLocal(by, 0, 0, all, { quiet: true });
    else if (mine && e.kind) hurtShape(e, mine, true);
    else if (mine && !e.shield) popup(e, mine, "#a6e36a");
  }
}

// ---------- Fields around a tank: magnet and cold ----------
const fieldsOf = (id) => [player, ...net.remotes.values()].filter((e) => !e.dead && !e.hidden && hasPart(e, id));

// You are the one who moves when someone else has a magnet
function applyMagnets(dt) {
  if (player.dead || player.hidden || time < player.shieldUntil) return;
  const { reach, speed } = partList.magnet.pull;
  for (const e of fieldsOf("magnet")) {
    const dx = e.x - player.x, dy = e.y - player.y, d = Math.hypot(dx, dy);
    if (e === player || d > reach || d < player.radius + (e.radius || combat.radius)) continue;
    player.x += dx / d * speed * dt;
    player.y += dy / d * speed * dt;
  }
}
function updateColdFields() {
  for (const f of fieldsOf("coldfield")) for (const e of [player, ...net.remotes.values()]) {
    const safe = e === player ? time < player.shieldUntil : e.shield;
    if (e !== f && !e.dead && !safe && Math.hypot(e.x - f.x, e.y - f.y) < partList.coldfield.field) chill(e, 0.25, true);
  }
}
// One thin line on the floor shows how far a field reaches. The line of a magnet closes in
function drawFields() {
  const line = (e, r, color, alpha) => {
    if (!nearCamera(e.x, e.y, r)) return;
    ctx.strokeStyle = color;
    ctx.globalAlpha = alpha;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(e.x, Y(e.y), r, r * TILT, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  };
  for (const e of fieldsOf("coldfield")) line(e, partList.coldfield.field, "#8fd3ff", 0.35);
  for (const e of fieldsOf("magnet")) {
    const part = calmMotion.matches ? 0 : (time * 0.6) % 1;
    line(e, partList.magnet.pull.reach * (1 - 0.7 * part), "#e2566a", 0.4 * Math.sin(Math.PI * Math.max(0.15, part)));
  }
}

// ---------- Cloak, second volley, repair ----------
// Seconds of stillness before a tank vanishes outside of grass
const cloakDelay = (e) => (hasPart(e, "ambush") ? partList.ambush.vanish : hasPart(e, "cloak") ? partList.cloak.vanish : Infinity);

function planEcho() {
  if (hasPart(player, "echo")) own.echoAt = time + partList.echo.echo.wait;
}
function updateEcho() {
  if (!own.echoAt || time < own.echoAt) return;
  own.echoAt = 0;
  player.lastActive = player.lastShot = time;
  fireVolley(ECHO);
}

// ---------- Every frame ----------
function resetParts() {
  player.evo = [];
  player.guard = 1;
  player.drones = null;
  player.dashing = false;
  player.chillUntil = player.numbUntil = 0;
  Object.assign(own, { gunAt: 0, rocketAt: 0, dashAt: 0, dashEnd: 0, quakeAt: 0, echoAt: 0, mineAt: 0 });
}

function updateParts(dt) {
  for (const e of [player, ...net.remotes.values()]) {
    updateDrones(e, dt);
    if (e.dashing && !e.dead) {
      addParticle({ x: e.x - (e.vx || 0) * 0.02, y: e.y - (e.vy || 0) * 0.02, z: 6, vx: spread(40), vy: spread(40), vz: 20,
        color: "#ff9f5a", size: 6, life: 0.3, gravity: 0, alpha: 0.8 });
    }
    // A puff where a cloaked tank vanishes
    if (e.hidden && !e.wasHidden && !e.dead && hasPart(e, "cloak") && !isInBush(e.x, e.y)) sparks(e.x, e.y, 0, 0, "#c7a8ff", 8);
    e.wasHidden = e.hidden;
    if (hasPart(e, "repair") && !e.dead && !e.hidden && e.hp < maxOf(e) - 0.5 && Math.random() < 3 * dt) {
      addParticle({ x: e.x + spread(14), y: e.y + spread(14), z: 14, vz: 45, color: HEAL, size: 5, life: 0.6, gravity: 0 });
    }
  }
  updateTrails();
  updateVenoms();
  updateColdFields();
  updateMines();
  if (player.dead) { own.echoAt = 0; return; }
  updateTurret();
  updateQuake();
  updateEcho();
  if (hasPart(player, "repair")) player.hp = Math.min(tune.health, player.hp + partList.repair.mend * tune.health * dt);
  if (time - player.lastHurt > partList.shield.guardWait) player.guard = Math.min(1, player.guard + dt / 1.5);
}
