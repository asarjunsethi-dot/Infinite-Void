// Evolution in a fight: choosing a part, and what every part does each frame or when a shot lands. The parts themselves and their numbers are in parts.js.
//
// As with pellets, every player's game moves every turret shot, drone and rocket, and each player
// applies the damage they receive themselves.

Object.assign(player, { evo: [], guard: 1, rush: 0 });
const own = { awakeAt: 0, gunAt: [0, 0], iceAt: 0, rocketAt: 0, quakeAt: 0, echoAt: 0, mineAt: 0, mineId: 0 }; // times your parts are ready again

// How much your Power ranks add; parts gain the same as the main gun
const powerGain = () => tune.damage / classOf(player).damage;
// The same for anyone. Body damage grows with Power too and is part of every state message
const gainOf = (e) => (e === player ? powerGain() : 1 + (mostGain("damage") - 1) * Math.max(0, e.body - classOf(e).body || 0) / (3 * MAX_RANK));

// ---------- Choosing ----------
// The next evolution you may pick, or null
const pendingEvolution = () => (player.ship !== null ? pendingSkill() : build.level >= EVOLVE_AT[player.evo.length] ? nextParts(classOf(player).id, player.evo) : null);

// The same for an Ascendant, which picks passive skills (ships.js)
const pendingSkill = () => (build.level >= SKILL_AT[player.evo.length] && shipOf(player).skills[player.evo.length]) || null;

function evolve(choice) {
  if (choice === 0 && canAscend()) askAscend(player.evo[2]);
  if (!pendingEvolution()?.[choice] || player.dead) return false;
  player.evo = [...player.evo, choice];
  player.guard = 1;
  applyBuild();
  showEvolution(player, playerColors[net.color]);
  settleIn();
  return true;
}
// Nothing goes off before the other players have heard of the new part, or their games would ignore it
function settleIn() {
  for (const key of ["iceAt", "rocketAt", "quakeAt", "salvoAt", "mirrorAt", "quillAt", "featherAt", "throwAt"]) own[key] = Math.max(own[key], time + 0.5);
  sendStateNow();
}

// The last stages have nothing to choose, so they come by themselves. A tester picks it in the tree instead
function growUp() {
  const options = pendingEvolution();
  if (phase !== "play" || isTester() || options?.length !== 1 || !evolve(0)) return;
  showBanner((partList[options[0]] || skillList[options[0]]).name, 3.5);
}

function showEvolution(e, colors) {
  e.flash = 1;
  ring(e.x, e.y, glowOf(colors), 130, 0.8);
  ring(e.x, e.y, elementOf(e) ? elementLook[elementOf(e)].glow : "#ffd166", 80, 0.6);
  playSound("evolve", e.x, e.y);
}

// ---------- Targets ----------
// What an automatic part attacks, in this order: the enemy you aim at, the nearest enemy, the shape you aim at, the
// nearest shape. other: a target, or several, to leave to someone else. people: never a shape
const AIM_CONE = 0.3; // radians beside your aim that still count as aiming at someone
const fairGame = (r) => !r.dead && !r.hidden && !r.shield && (r.npc ? r.mood > 0 || r.mine > 0 : !player.rookie); // calm bots are not provoked
// Shooting right at a calm bot is meant, so the parts may join in
const provoked = (r) => r.npc && !r.dead && !r.hidden && !r.shield && time - player.lastShot < 1.5 && besideAim(r) === 0;
// How far beside your aim something is, in radians: 0 when the line of fire touches it
function besideAim(e) {
  const x = e.x - player.x, y = e.y - player.y;
  return Math.max(0, Math.abs(angleGap(Math.atan2(y, x), player.angle)) - Math.atan2(e.radius || combat.radius, Math.hypot(x, y)));
}
// Without a thumb on the stick the tank only looks where it goes, which is no aim
const aimedAt = (e) => (!input.touch || thumbs.busy || time - player.lastShot < 1) && besideAim(e) <= AIM_CONE;
function autoTarget(range, other, people) {
  const at = input.touch ? null : screenToWorld(mouse.x, mouse.y, shot.height);
  const pick = (list, fits) => {
    let near = null, nearest = range, aimed = null, closest = Infinity;
    for (const e of list) {
      if (e === other || other?.includes?.(e) || !fits(e)) continue;
      const d = Math.hypot(e.x - player.x, e.y - player.y) - (e.radius || combat.radius);
      if (d >= range) continue;
      if (d < nearest) { nearest = d; near = e; }
      if (!aimedAt(e)) continue;
      const off = at ? Math.hypot(e.x - at.x, e.y - at.y) : besideAim(e); // of several in that direction, the one at the cursor
      if (off < closest) { closest = off; aimed = e; }
    }
    return aimed || near;
  };
  const foe = pick(foes(), (r) => fairGame(r) || provoked(r));
  if (foe || people || time - own.awakeAt > IDLE) return foe;
  return pick(shapes, standing);
}
// For skills that take long to come back: shapes only while you shoot, and never while an enemy is about
const FOE_ABOUT = 650; // about half a screen
function saveForFoes(range) {
  const foe = autoTarget(range, null, true);
  if (foe || time - player.lastShot > 1.5 || foes().some((r) => fairGame(r) && Math.hypot(r.x - player.x, r.y - player.y) < FOE_ABOUT)) return foe;
  return autoTarget(range);
}

// Damage from one of your own parts, on anything but yourself. (dx, dy) is the way it was pushed
function strike(e, amount, dx, dy) {
  if (e.kind) { effects.hitMarker = 1; playSound("hit"); hurtShape(e, amount, true); return; }
  confirmHit(e, e.shield, amount);
  if (e.npc) hurtBot(e, amount);
  if (!e.shield) { e.flash = 1; kick(e, dx, dy, 3); }
}

const IDLE = 30; // seconds without a hand on the controls after which turrets and drones leave shapes alone

// ---------- Guns: auto turret and rockets ----------
// from: where it stands, or the middle of the tank. n: which of several it is
function fireGun(kind, id, angle, [x, y] = [player.x, player.y], n = 0) {
  const gun = partList[id].gun, gain = powerGain();
  const power = { ...gun, damage: gun.damage * gain, range: gun.range || tune.range };
  projectiles.push(makePellet({ x, y, cls: player.cls, evo: player.evo }, net.id, angle, power));
  net.send("shot", { id: net.id, x: +x.toFixed(1), y: +y.toFixed(1), a: [+angle.toFixed(4)], g: kind, m: +power.damage.toFixed(2), ...(n && { n }) });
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
  const house = id === "turret" && gunsOf(r)[d.n === 1 ? 1 : 0];
  if (house) { house.angle = d.a[0]; house.shotAt = time; recoil(house); }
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

// One entry for each auto turret of a tank: { angle, busy, shotAt }
function gunsOf(e) {
  const n = gunSpots(classOf(e)).length;
  if (e.guns?.length !== n) e.guns = Array.from({ length: n }, () => ({ angle: e.angle || 0, busy: false, shotAt: -9 }));
  return e.guns;
}
function updateTurrets() {
  const gun = partList.turret.gun, first = !hasPart(player, "turret") || player.hidden ? null : autoTarget(gun.range - 10);
  gunsOf(player).forEach((house, i) => {
    let target = first;
    // Both attack an enemy you aim at. Otherwise the second one takes another target when there is one, but never a
    // shape while there is someone to fight
    if (i && first && (first.kind || !aimedAt(first))) { const other = autoTarget(gun.range - 10, first); if (other && (!other.kind || first.kind)) target = other; }
    house.busy = !!target;
    house.angle = target ? leadAngle(target, gun.pellet) : player.angle;
    if (!target || time < own.gunAt[i]) return;
    own.gunAt[i] = time + gun.rate;
    if (i === 0) own.gunAt[1] = Math.max(own.gunAt[1], time + gun.rate / 2); // they take turns
    recoil(house);
    fireGun(1, "turret", house.angle, pointAt(player.x, player.y)(player.angle, ...gunSpots(classOf(player))[i]), i);
  });
}

// True when a rocket touched something this step; it then blows up
function rocketHit(p, x0, y0) {
  const near = (e) => segmentHits(x0, y0, p.x, p.y, e.x, e.y, coverOf(e, p, x0, y0) + combat.pelletRadius);
  let hit = p.owner !== net.id && !player.dead && near(player) ? player : null;
  if (!hit) for (const r of foes()) if (!r.dead && r.id !== p.owner && near(r)) { hit = r; break; }
  hit ||= shapeTouching(x0, y0, p.x, p.y, combat.pelletRadius);
  if (!hit) return false;
  touch(p, hit);
  if (hit === player && !safeFrom(p.owner) && catchAttack(p.owner, p.damage, p.x, p.y)) return true;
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
  if (!mine && !player.dead && part(player)) {
    if (p.stun && !safeFrom(p.owner)) stun(player, p.stun);
    hurtLocal(p.owner, ...away(player), p.damage * part(player));
  }
  const others = foes().filter((r) => !r.dead && r.id !== p.owner && !(p.npc && r.npc));
  for (const e of others) {
    if (!part(e)) continue;
    if (p.stun) stun(e, p.stun);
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
  const d = inList(r.drones || [], m.i) && r.drones[m.i];
  if (!d || !hasPart(r, "drones") || !allowed(r.id, "drone", ...inBunches(r.drones.length / partList.drones.drone.wait))) return;
  const target = targetOf(m.t);
  if (target) launchDrone(r, d, target, limited(m.m, partList.drones.drone.damage, partList.drones.drone.damage * mostGain("damage")));
}

function updateDrones(e, dt) {
  if (e.dead || !hasPart(e, "drones")) { e.drones = null; return; }
  const k = partList.drones.drone;
  const count = masterOf(e, "drones")?.hive.count || 2;
  if (e.drones?.length !== count) e.drones = Array.from({ length: count }, (_, i) => ({ i, x: e.x, y: e.y, angle: 0, target: null, ready: time + 0.6 + i * k.wait / count }));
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
    const a = time * 1.4 + d.i * Math.PI * 2 / count, ease = 1 - Math.exp(-7 * dt);
    d.x += (e.x + Math.cos(a) * 48 - d.x) * ease;
    d.y += (e.y + Math.sin(a) * 48 - d.y) * ease;
    d.angle = e.angle;
    if (e !== player || time < d.ready || player.hidden) continue;
    const target = droneTarget(k);
    if (!target) continue;
    d.ready = time + k.wait;
    launchDrone(player, d, target, k.damage * powerGain());
    net.send("drone", { id: net.id, i: d.i, t: nameOfTarget(target), m: +d.damage.toFixed(2) });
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

// ---------- Rocket boost ----------
// The engines spool up while you keep moving and fade when you stop. player.rush goes from 0 to 1
const rushSpeed = (e) => (hasPart(e, "boost") ? 1 + partList.boost.rush.gain * (e.rush || 0) : 1);
function updateRush(dt) {
  const k = partList.boost.rush, before = player.rush;
  const going = hasPart(player, "boost") && !player.dead && (input.x || input.y) && !heldNow(player);
  player.rush = Math.max(0, Math.min(1, player.rush + (going ? dt / k.spool : -dt / k.fade)));
  if (before <= HOT && player.rush > HOT) playSound("boost");
}

// ---------- Healing of the repair kit ----------
// A light and a ring spread over the floor from the tank, and small plus signs rise around it
const PULSE = 1.4; // seconds between two rings
const mendingOnes = () => everyone().filter((e) => e.mending > 0 && !e.dead && (e === player || canSee(e)) && nearCamera(e.x, e.y, 80));
function drawHealingFloor() {
  for (const e of mendingOnes()) {
    const age = (time / PULSE) % 1, r = 16 + 34 * (1 - (1 - age) ** 2);
    drawGlow(e.x, Y(e.y), 52, HEAL, (0.34 + 0.14 * Math.cos(age * 2 * Math.PI)) * e.mending);
    ctx.globalAlpha = (1 - age) * 0.8 * e.mending;
    ctx.strokeStyle = HEAL;
    ctx.lineWidth = 0.6 + 2.4 * (1 - age);
    ctx.beginPath();
    ctx.ellipse(e.x, Y(e.y), r, r * TILT, 0, 0, 7);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}
function drawHealingSigns() {
  for (const e of mendingOnes()) for (let i = 0; i < 4; i++) {
    const beat = time * 0.75 + i / 4, turn = Math.floor(beat), age = beat - turn;
    const side = [-24, 14, -10, 25][i] + ((turn * 7 + i * 5) % 9) - 4; // another place each time
    const x = e.x + side, y = Y(e.y + 6, 8 + 52 * age), size = [6.5, 5, 5.5, 7][i] * Math.min(1, age * 6);
    ctx.globalAlpha = Math.min(1, (1 - age) * 2.2) * e.mending;
    for (const [down, color] of [[size * 0.35, "#1f7a57"], [0, "#a6f5d2"]]) { // a darker edge below makes it a block
      ctx.fillStyle = color;
      ctx.fillRect(x - size, y - size * 0.34 + down, size * 2, size * 0.68);
      ctx.fillRect(x - size * 0.34, y - size + down, size * 0.68, size * 2);
    }
  }
  ctx.globalAlpha = 1;
}

// ---------- Trails: the light behind a boosting tank, and the blue fire it can leave ----------
const HOT = 0.6;         // rush at which the engines leave a trail
const TRAIL_TIME = 0.45; // seconds a plain trail glows
const BURN = "#6fb8ff";  // the color of a burn from blue fire
const trails = []; // { e, points: [{ x, y, at, lit }], burn }. lit: every second point carries the light of the fire
const trailLife = (t) => (t.burn ? partList.fire.burn.last : TRAIL_TIME);

function updateTrails() {
  for (const e of everyone()) {
    const hot = e.rush > HOT && !e.dead && !e.hidden && hasPart(e, "boost") && Math.hypot(e.vx, e.vy) > 150;
    const last = e.wake?.points.at(-1);
    if (!hot || (last && Math.hypot(e.x - last.x, e.y - last.y) > 200)) { e.wake = null; continue; }
    if (!e.wake) trails.push(e.wake = { e, points: [{ x: e.x, y: e.y, at: time }], burn: hasPart(e, "fire") });
    else if (Math.hypot(e.x - last.x, e.y - last.y) > 14) e.wake.points.push({ x: e.x, y: e.y, at: time, lit: !last.lit });
  }
  const burn = partList.fire.burn;
  for (let i = trails.length - 1; i >= 0; i--) {
    const t = trails[i];
    while (t.points.length && time - t.points[0].at > trailLife(t)) t.points.shift();
    if (!t.points.length) { trails.splice(i, 1); if (t.e.wake === t) t.e.wake = null; continue; }
    if (!t.burn) continue;
    const touches = (e) => time - (e.burntAt ?? -9) > burn.every && t.points.some((b, k) => {
      const a = t.points[Math.max(0, k - 1)];
      return Math.abs(b.x - e.x) < 80 && Math.abs(b.y - e.y) < 80 && segmentHits(a.x, a.y, b.x, b.y, e.x, e.y, (e.radius || combat.radius) + burn.reach);
    });
    const by = t.e === player ? net.id : t.e.id;
    const targets = everyone().filter((e) => e !== t.e && !e.dead && !(e === player ? safeFrom(t.e.id) : e.shield || (e !== player && !e.npc && t.e === player && player.rookie)));
    if (t.e === player) targets.push(...shapes.filter(standing));
    for (const e of targets) if (touches(e)) { e.burntAt = time; poison(e, by, burn.damage * gainOf(t.e), BURN, burn.time); }
  }
}

// Bands of light that narrow and fade toward their older end. Drawn a few pieces at a time: one
// stroke for every short piece would cost far more
function drawTrails() {
  ctx.lineCap = "butt";
  ctx.lineJoin = "round";
  for (const t of trails) {
    const points = t.e.wake === t ? [...t.points, { x: t.e.x, y: t.e.y, at: time }] : t.points;
    if (points.length < 2 || !points.some((p) => nearCamera(p.x, p.y, 40))) continue;
    if (t.burn) { paintFireTrack(points, trailLife(t)); continue; }
    ctx.globalCompositeOperation = "lighter";
    for (const [color, wide, strength] of [["#ff7a3a", 26, 0.28], ["#ffb36b", 13, 0.4], ["#fff0c8", 4, 0.6]]) {
      ctx.strokeStyle = color;
      for (let i = 0; i < points.length - 1; i++) {
        const p = points[i], q = points[i + 1], left = 1 - (time - q.at) / TRAIL_TIME;
        if (left <= 0) continue;
        ctx.globalAlpha = strength * Math.min(1, left * 1.4);
        ctx.lineWidth = wide * left;
        ctx.beginPath();
        ctx.moveTo(p.x, Y(p.y, 3));
        ctx.lineTo(q.x, Y(q.y, 3));
        ctx.stroke();
      }
    }
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
  }
}

// Blue fire on the floor: small glowing cubes that land behind the tank, white hot at first, then blue, then dark.
// Each cube keeps the place where it landed. The soft light under them shows where it burns
const heats = [[0, [42, 45, 56], [27, 29, 37]], [0.35, [42, 73, 196], [24, 42, 120]], [0.7, [79, 157, 255], [36, 89, 214]], [1, [240, 250, 255], [127, 198, 255]]];
const HEATS = 24; // steps of color
const heatPaint = Array.from({ length: HEATS + 1 }, (_, n) => {
  const h = n / HEATS, k = Math.max(1, heats.findIndex(([at]) => at >= h)), a = heats[k - 1], b = heats[k];
  const mix = (c) => "#" + a[c].map((v, i) => Math.round(v + (b[c][i] - v) * (h - a[0]) / (b[0] - a[0])).toString(16).padStart(2, "0")).join("");
  return { top: mix(1), side: mix(2) };
});
function hotCubes(a, p) { // the cubes of the step from a to p
  const luck = (k) => { const v = Math.sin(p.x * 12.9898 + p.y * 78.233 + k * 37.7) * 43758.5453; return v - Math.floor(v); };
  const d = Math.hypot(p.x - a.x, p.y - a.y) || 1, nx = -(p.y - a.y) / d, ny = (p.x - a.x) / d;
  const sides = luck(20) < 0.5 ? [0, 1] : [0, -1];
  return sides.map((s) => {
    const off = s * 11 + (luck(s) - 0.5) * 8;
    return { x: p.x + nx * off, y: p.y + ny * off, size: 5 + luck(s + 3) * 7, turn: luck(s + 7) * 1.5, warm: 0.8 + 0.3 * luck(s + 11), beat: luck(s + 5) * 6 };
  });
}
function paintFireTrack(points, life) {
  const cubes = [];
  for (let i = 1; i < points.length; i++) {
    const p = points[i], heat = (life - time + p.at) / life;
    if (heat <= 0 || !nearCamera(p.x, p.y, 60)) continue;
    if (p.lit) drawGlow(p.x, Y(p.y), 46, "#2f6bff", 0.42 * heat);
    if (p.at === time) continue; // still under the tank
    for (const c of p.cubes ??= hotCubes(points[i - 1], p)) cubes.push([c, heat]);
  }
  cubes.sort((a, b) => a[0].y - b[0].y);
  for (const [c, heat] of cubes) {
    const size = c.size * Math.min(1, heat * 3.5);
    if (size < 2) continue;
    const z0 = Math.abs(Math.sin(time * 3 + c.beat)) * 3 * heat;
    drawBox({ x: c.x, y: c.y, angle: c.turn, len: size, wide: size, z0, z1: z0 + size * 0.7, lx: 0, ly: 0, round: 1 }, heatPaint[Math.round(Math.min(1, heat * c.warm) * HEATS)]);
  }
}

// ---------- Bursts: quake, nova and mines ----------
const burstKinds = [null, "quake", "nova", "mines", "icicles", "core", "ringfire", "quad", "truemirror", "ricochet", "quills", "phoenix", "glacier", "colossus"]; // the k of a burst message, those after icicles are in masters.js and awaken.js
const burstGlow = { quake: "#ffb84d", nova: "#c7a8ff", mines: "#ff6b6b" };
function burstAt(e, id, x, y, damage) {
  const owner = e === player ? net.id : e.id, more = masterOf(e, id), { size } = numberOf(e, id, "blast");
  explode({ owner, x, y, damage, splash: size, glow: burstGlow[id], stun: more?.stun });
  if (!more) return;
  if (id === "quake") { crackFloor(x, y, size); wave(x, y, "#ffb84d", size, 0.6); }
  if (id === "nova") novaShards(e, owner, x, y, more.flurry.damage * damage / more.blast.damage);
  if (id === "mines") { wave(x, y, "#ff8a5a", size, 0.55); wave(x, y, "#ffe2a0", size * 0.6, 0.35); for (let i = 0; i < 9; i++) erupt(x + spread(size * 0.6), y + spread(size * 0.6), Math.random() * 0.1, 8 + Math.random() * 6, 14 + Math.random() * 18, 0.5, hotStone); }
}

function fireBurst(id, x, y, mine) {
  const damage = numberOf(player, id, "blast").damage * powerGain();
  x = Math.round(x); y = Math.round(y);
  net.send("burst", { id: net.id, k: burstKinds.indexOf(id), x, y, m: +damage.toFixed(2), ...(mine !== undefined && { i: mine }) });
  burstAt(player, id, x, y, damage);
}

function receiveBurst(r, d) {
  if (!inList(burstKinds, d.k)) return;
  if (burstKinds[d.k] === "icicles") { receiveFlurry(r, d); return; }
  if (awakenedPace[burstKinds[d.k]]) { receiveAwakened(r, burstKinds[d.k], d); return; }
  if (masterWaits[burstKinds[d.k]]) { receiveMaster(r, burstKinds[d.k], d); return; }
  const id = burstKinds[d.k], blast = id && numberOf(r, id, "blast");
  if (!blast || !hasPart(r, id) || !Number.isFinite(d.x) || !Number.isFinite(d.y)) return;
  if (id === "mines") {
    const at = mines.findIndex((m) => m.e === r && m.i === d.i);
    if (at < 0 || time - mines[at].at < numberOf(r, "mines", "mine").arm * 0.6) return; // only a mine that was really laid, and is ready
    mines.splice(at, 1);
  } else if (Math.hypot(d.x - r.x, d.y - r.y) > 200) return;
  if (id !== "mines" && !allowed(r.id, id, 1 / (blast.wait * 0.6), 1)) return; // not more often than the part allows
  burstAt(r, id, d.x, d.y, limited(d.m, blast.damage, blast.damage * mostGain("damage")));
}

function updateQuake() {
  const blast = numberOf(player, "quake", "blast");
  if (!hasPart(player, "quake") || player.hidden || time < own.quakeAt) return;
  // Unlike turrets and drones it never works on shapes alone, only while you shoot too
  const target = autoTarget(blast.size * 0.8);
  if (!target || (target.kind && time - player.lastShot > 1.5)) return;
  own.quakeAt = time + blast.wait;
  effects.shake = Math.max(effects.shake, 3);
  fireBurst("quake", player.x, player.y);
}

// ---------- Icicle blast ----------
// A ring of shards around the tank. They are pellets like any other, so whoever stands closer catches more of them
const ICE = "#a9dcff";
function flurry(e, owner, first, damage) {
  const k = partList.icicles.flurry;
  for (let i = 0; i < k.count; i++) {
    const p = makePellet(e, owner, first + i * Math.PI * 2 / k.count, { damage, pellet: k.speed, range: k.range, start: 20, streak: 0, bore: 5.5 });
    projectiles.push(Object.assign(p, { element: "water", piece: true, shard: true }));
  }
  ring(e.x, e.y, ICE, 90, 0.35);
  burstBits("water", e.x, e.y, 0, 0, 8);
  playSound("shards", e.x, e.y);
}
function updateFlurry() {
  const k = partList.icicles.flurry;
  if (!hasPart(player, "icicles") || player.hidden || time < own.iceAt) return;
  const target = autoTarget(k.near);
  if (!target || (target.kind && time - player.lastShot > 1.5)) return; // on shapes only while you shoot too, like Quake
  own.iceAt = time + k.wait;
  player.flurryAt = time;
  const first = Math.atan2(target.y - player.y, target.x - player.x), damage = k.damage * powerGain();
  net.send("burst", { id: net.id, k: 4, x: Math.round(player.x), y: Math.round(player.y), a: +first.toFixed(3), m: +damage.toFixed(2) });
  flurry(player, net.id, first, damage);
}
function receiveFlurry(r, d) {
  const k = partList.icicles.flurry;
  if (!hasPart(r, "icicles") || ![d.x, d.y, d.a].every(Number.isFinite) || Math.hypot(d.x - r.x, d.y - r.y) > 200) return;
  if (!allowed(r.id, "icicles", 1 / (k.wait * 0.6), 1)) return;
  r.flurryAt = time;
  flurry({ x: d.x, y: d.y, cls: r.cls, evo: r.evo }, r.id, d.a, limited(d.m, k.damage, k.damage * mostGain("damage")));
}
// A shard stays in what it hit, keeps hurting, and slows like every hit of Frost
function embed(p, e, amount) {
  const k = p.shard.time ? p.shard : partList.icicles.flurry;
  poison(e, p.owner, amount * k.part, p.shard.color || ICE, k.time, k.xp && !e.kind ? k.xp : 0);
  if (!p.shard.time) chill(e, partList.frost.chill);
  e.shards = [...(e.shards || []).slice(-6), { colors: p.shard.colors, size: p.shard.time ? 1.3 : 1, angle: Math.atan2(-p.dy, -p.dx) - (e.bodyAngle || 0) + spread(0.25), z: 5 + Math.random() * 7, until: time + k.time }];
}

// ---------- Spinning saw ----------
// As with other damage, each player applies what reaches them, and the owner what reaches bots and shapes
function updateSaws() {
  const k = partList.saw.blade;
  for (const e of everyone()) {
    if (e.dead || e.hidden || !hasPart(e, "saw")) continue;
    const mine = e === player, by = mine ? net.id : e.id, damage = k.damage * gainOf(e);
    const cut = (t) => {
      const dx = t.x - e.x, dy = t.y - e.y, d = Math.hypot(dx, dy) || 1, r = t.radius || combat.radius;
      if (d > k.reach + r || time - (t.sawnAt ?? -9) < k.every) return;
      if (t === player ? safeFrom(by) : t.shield || (mine && player.rookie && !t.kind && !t.npc)) return;
      t.sawnAt = time;
      const x = t.x - dx / d * r, y = t.y - dy / d * r;
      sparks(x, y, dy / d, -dx / d, "#ffe4a8", 4);
      playSound("saw", x, y);
      if (t === player) hurtLocal(by, dx / d, dy / d, damage);
      else if (mine) strike(t, damage, dx / d, dy / d);
      else t.flash = 1;
    };
    for (const t of everyone()) if (t !== e && !t.dead) cut(t);
    if (mine) for (const s of shapes) if (standing(s)) cut(s);
  }
}

// ---------- Mines ----------
const mines = []; // { e, i, x, y, at }
function layMine(e, i, x, y) {
  mines.push({ e, i, x, y, at: time });
  const mine = mines.filter((m) => m.e === e);
  if (mine.length > numberOf(e, "mines", "mine").most) mines.splice(mines.indexOf(mine[0]), 1);
}
function receiveMine(r, d) {
  if (!hasPart(r, "mines") || !Number.isFinite(d.x) || !Number.isFinite(d.y) || Math.hypot(d.x - r.x, d.y - r.y) > 200 || !allowed(r.id, "mine", ...inBunches(1 / numberOf(r, "mines", "mine").wait))) return;
  layMine(r, d.i, d.x, d.y);
}
function updateMines() {
  const k = numberOf(player, "mines", "mine");
  for (let i = mines.length - 1; i >= 0; i--) {
    const m = mines[i], gone = m.e !== player && !net.remotes.has(m.e.id);
    if (gone || m.e.dead || !hasPart(m.e, "mines") || time - m.at > numberOf(m.e, "mines", "mine").life + (masterOf(m.e, "mines") ? 1 : 0)) mines.splice(i, 1); // cluster mines go off first, below
  }
  if (player.dead || !hasPart(player, "mines")) return;
  const last = mines.filter((m) => m.e === player).at(-1);
  if (!player.hidden && time > own.mineAt && Math.hypot(player.vx, player.vy) > 100 && (!last || Math.hypot(last.x - player.x, last.y - player.y) > k.apart)) {
    own.mineAt = time + k.wait;
    layMine(player, ++own.mineId, player.x, player.y);
    net.send("mine", { id: net.id, i: own.mineId, x: Math.round(player.x), y: Math.round(player.y) });
  }
  // Your own game decides when your mines go off, so everyone sees the same one explode
  for (const m of mines.filter((m) => m.e === player && time - m.at > k.arm)) {
    const near = foes().some((r) => !r.dead && !r.shield && (r.npc || !player.rookie) && Math.hypot(r.x - m.x, r.y - m.y) < k.near + (r.radius || combat.radius));
    if (!near && !(masterOf(player, "mines") && time - m.at > k.life)) continue;
    mines.splice(mines.indexOf(m), 1);
    fireBurst("mines", m.x, m.y, m.i);
    break; // one at a time
  }
}
function drawMine(m) {
  if (masterOf(m.e, "mines")) { drawClusterMine(m); return; }
  drawBox({ x: m.x, y: m.y, angle: 0.4, len: 13, wide: 13, z0: 0, z1: 4, lx: 0, ly: 0, round: 3 }, gunmetal);
  const lit = time - m.at > partList.mines.mine.arm;
  drawGlow(m.x, Y(m.y, 5), lit ? 11 : 6, m.e === player ? glowOf(playerColors[net.color]) : "#ff6b6b", lit ? 0.65 + 0.3 * Math.sin(time * 5) : 0.4);
}

// ---------- What a shot does when it lands ----------
const SLY = 1, ECHO = 2; // the k of a shot message: fired from hiding, or a second volley
const volleyGain = (e, kind) =>
  (kind === SLY && hasPart(e, "ambush") ? partList.ambush.sly : kind === ECHO && hasPart(e, "echo") ? masterOf(e, "echo")?.part ?? partList.echo.echo.part : 1);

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
  if (p.shard) { embed(p, e, amount); return; }
  if (p.boulder) { boulderLanded(p, e); return; }
  if (p.feather) { elementLanded(p, e, amount); return; }
  if (!p.parts) return;
  masterLanded(p, e, amount);
  if (p.element) elementLanded(p, e, amount);
  if (p.parts.includes("frost")) chill(e, partList.frost.chill);
  if (p.parts.includes("venom")) poison(e, p.owner, amount * partList.venom.poison.part);
  const fang = p.parts.includes("fang") && partList.fang;
  if (fang) {
    poison(e, p.owner, amount * fang.drain.part, BLOOD, fang.drain.time);
    drinkFrom(e, p.owner === net.id ? player : foeById(p.owner));
  }
  if (p.parts.includes("leech") && p.owner === net.id && !player.dead) {
    // With Fang what the bite drains later counts too
    const gain = Math.min((fang ? amount * (1 + fang.drain.part) * fang.drink : amount * partList.leech.drink) * mendOf(player), tune.health - player.hp);
    if (gain > 0) { player.hp += gain; popup(player, gain, HEAL); }
  }
}

// Red drops that fly from the bitten target to whoever bit it
const BLOOD = "#ff6b7d";
function drinkFrom(e, to) {
  if (!to) return;
  const life = 0.35;
  for (let i = 0; i < 2; i++) {
    const x = e.x + spread(12), y = e.y + spread(12);
    addParticle({ x, y, z: 14, vx: (to.x - x) / life, vy: (to.y - y) / life, vz: 0, color: BLOOD, size: 4.5, life: life * (0.8 + Math.random() * 0.2), gravity: 0 });
  }
}

// The mirror sends a shot back the way it came. Piercing shots, and shots already sent back, are not caught
function throwBack(p, e) {
  if (p.back || p.returning || !hasPart(e, "mirror") || !bubbleUp(e) || p.parts?.includes("pierce")) return;
  projectiles.push({ ...p, dx: -p.dx, dy: -p.dy, dist: 0, start: 0, back: true, parts: null, seek: null, damage: p.damage * partList.mirror.back,
    owner: e === player ? net.id : e.id, color: e === player ? undefined : glowOf(playerColors[e.color]) });
}

// Cold: chillUntil slows the tank, numbUntil also its gun
function chill(e, seconds, gun) {
  if (!(time < e.chillUntil)) e.chillFrom = time;
  e.chillUntil = Math.max(e.chillUntil || 0, time + seconds);
  if (gun) e.numbUntil = time + seconds;
}
const chillOf = (e) => (time < e.deepUntil ? partList.blizzard.deep.slow : time < e.chillUntil ? 0.72 : time < e.dampUntil ? 0.86 : 1 - partList.water.freeze.slow * frostOf(e)) * (time < e.dragUntil ? partList.gravity.pull.drag : 1);
const numbOf = (e) => (time < e.numbUntil ? 1.25 : 1);

// Venom and burns: the rest of the damage follows in small steps
const VENOM = "#a6e36a";
const venoms = []; // { e, by, step, left, next, color, xp }. xp: experience for each point drained (Quills)
function poison(e, by, amount, color = VENOM, seconds = partList.venom.poison.time, xp = 0) {
  const { every } = partList.venom.poison;
  // All steps fall on the same beat, however many hits are at work, so they add up to one number and one message
  venoms.push({ e, by, step: amount * every / seconds, left: Math.round(seconds / every), next: (Math.floor(time / every) + 1) * every, color, xp });
}
function updateVenoms() {
  const due = new Map(); // all steps of one moment on one target, added up
  for (let i = venoms.length - 1; i >= 0; i--) {
    const v = venoms[i];
    if (v.e.dead || (v.e.kind && !standing(v.e))) { venoms.splice(i, 1); continue; }
    if (time < v.next) continue;
    v.next += partList.venom.poison.every;
    const sum = due.get(v.e) || { by: v.by, mine: 0, all: 0, color: v.color };
    sum.all += v.step;
    if (v.by === net.id) { sum.mine += v.step; if (v.xp && !v.e.shield && !(player.rookie && !v.e.npc)) drainXp(v.e, v.step * v.xp); }
    due.set(v.e, sum);
    if (--v.left <= 0) venoms.splice(i, 1);
  }
  for (const [e, { by, mine, all, color }] of due) {
    addParticle({ x: e.x + spread(10), y: e.y + spread(10), z: 16, vz: 50, color, size: 5, life: 0.5, gravity: 60 });
    if (e === player) hurtLocal(by, 0, 0, all, { quiet: true });
    else if (mine && e.kind) hurtShape(e, mine, true);
    else if (mine && e.npc) { popup(e, mine, color); hurtBot(e, mine); }
    else if (mine && !e.shield) { e.struckAt = time; popup(e, mine, color); }
  }
}

// ---------- Fields around a tank: magnet and cold ----------
const fieldsOf = (id) => everyone().filter((e) => !e.dead && !e.hidden && !e.rookie && hasPart(e, id));

// You are the one who moves when someone else has a magnet
function applyMagnets(dt) {
  if (player.dead || player.hidden) return;
  for (const e of fieldsOf("magnet")) {
    const { reach, speed, drag } = numberOf(e, "magnet", "pull"), dx = e.x - player.x, dy = e.y - player.y, d = Math.hypot(dx, dy);
    if (e === player || safeFrom(e.id) || d > reach) continue;
    if (drag) player.dragUntil = time + 0.2;
    if (d < player.radius + (e.radius || combat.radius)) continue;
    player.x += dx / d * speed * dt;
    player.y += dy / d * speed * dt;
  }
}
// Bots are moved by their host (bots.js)
function pullAlong(b, dt) {
  for (const e of fieldsOf("magnet")) {
    const { reach, speed, drag } = numberOf(e, "magnet", "pull"), dx = e.x - b.x, dy = e.y - b.y, d = Math.hypot(dx, dy);
    if (d > reach) continue;
    if (drag) b.dragUntil = time + 0.2;
    if (d < b.radius + (e.radius || combat.radius)) continue;
    b.x += dx / d * speed * dt;
    b.y += dy / d * speed * dt;
  }
}
function updateColdFields() {
  for (const f of fieldsOf("coldfield")) for (const e of everyone()) {
    const safe = e === player ? safeFrom(f === player ? net.id : f.id) : e.shield;
    const d = Math.hypot(e.x - f.x, e.y - f.y);
    if (e === f || e.dead || safe || d > numberOf(f, "coldfield", "field")) continue;
    chill(e, 0.25, true);
    if (d < masterOf(f, "coldfield")?.deep.reach) e.deepUntil = time + 0.25;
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
  for (const e of fieldsOf("coldfield")) line(e, numberOf(e, "coldfield", "field"), "#8fd3ff", 0.35);
  for (const e of fieldsOf("magnet")) {
    const part = calmMotion.matches ? 0 : (time * 0.6) % 1;
    line(e, numberOf(e, "magnet", "pull").reach * (1 - 0.7 * part), "#e2566a", 0.4 * Math.sin(Math.PI * Math.max(0.15, part)));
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
  player.rush = 0;
  player.gustX = player.gustY = 0;
  player.frost = player.heldUntil = player.thawUntil = player.aflameUntil = 0;
  player.chillUntil = player.numbUntil = 0;
  player.shards = null;
  player.stunUntil = player.stunSafe = player.deepUntil = player.dragUntil = 0;
  player.charge = player.hits = 0;
  player.pushX = player.pushY = 0;
  Object.assign(own, { gunAt: [0, 0], iceAt: 0, rocketAt: 0, quakeAt: 0, echoAt: 0, mineAt: 0 }, freshMasters());
  freshAwakened();
}

function updateParts(dt) {
  for (const e of everyone()) {
    updateDrones(e, dt);
    if (e !== player) for (const house of gunsOf(e)) {
      house.busy = time - house.shotAt < 1;
      if (!house.busy) house.angle = e.angle;
    }
    if (hasPart(e, "hydro") && !e.dead && !e.hidden && wading(e) && Math.hypot(e.vx, e.vy) > 150 && Math.random() < 40 * dt) {
      const back = Math.atan2(e.vy, e.vx) + Math.PI, side = Math.random() < 0.5 ? 1 : -1;
      addParticle({ x: e.x + Math.cos(back) * 18 - Math.sin(back) * side * 20, y: e.y + Math.sin(back) * 18 + Math.cos(back) * side * 20, z: 2, vx: -Math.sin(back) * side * 90, vy: Math.cos(back) * side * 90, vz: 70 + Math.random() * 60, color: "#cfeaff", size: 5, life: 0.5, alpha: 0.85 });
    }
    if (e.wake && Math.random() < 30 * dt) {
      const back = (e.bodyAngle || 0) + Math.PI, side = Math.random() < 0.5 ? 21 : -21;
      addParticle({ x: e.x + Math.cos(back) * 26 - Math.sin(back) * side, y: e.y + Math.sin(back) * 26 + Math.cos(back) * side, z: 6, vx: Math.cos(back) * 90 + spread(30), vy: Math.sin(back) * 90 + spread(30), vz: 20,
        color: jetColors(classOf(e))[1], size: 5, life: 0.35, gravity: 0, alpha: 0.8 });
    }
    // A puff where a cloaked tank vanishes
    if (e.hidden && !e.wasHidden && !e.dead && hasPart(e, "cloak") && !isInBush(e.x, e.y)) sparks(e.x, e.y, 0, 0, "#c7a8ff", 8);
    e.wasHidden = e.hidden;
    // How much of the healing shows, so that it comes and goes softly
    const mends = !e.dead && (hasPart(e, "repair") ? e.hp < maxOf(e) - 0.5 : giftOf(e) === "orb" && e.pour);
    e.mending = Math.max(0, Math.min(1, (e.mending || 0) + (mends ? dt / 0.25 : -dt / 0.5)));
  }
  if (input.x || input.y || input.fire || player.dead) own.awakeAt = time;
  updateTrails();
  updateVenoms();
  updateColdFields();
  updateMines();
  updateSaws();
  updateMasters(dt);
  updateAwakened(dt);
  if (player.dead) { own.echoAt = 0; return; }
  updateTurrets();
  updateQuake();
  updateFlurry();
  updateEcho();
  if (hasPart(player, "repair")) {
    const gain = partList.repair.mend * tune.health * mendOf(player) * dt, room = Math.max(0, tune.health - player.hp);
    player.hp += Math.min(gain, room);
    if (gain > room) storeHealing(gain - room); // with an Energy core nothing is lost
  }
  if (time - player.lastHurt > partList.shield.guardWait) player.guard = Math.min(1, player.guard + dt / partList.shield.fill);
}
