// Evolution in a fight: choosing a part, and what the auto turret, drones, rockets, shield and
// boost do every frame. The parts themselves and their numbers are in parts.js.
//
// As with pellets, every player's game moves every turret shot, drone and rocket, and each player
// applies the damage they receive themselves.

Object.assign(player, { evo: [], guard: 1, dashing: false });
const own = { gunAt: 0, rocketAt: 0, side: 1, dashAt: 0, dashEnd: 0, dashX: 0, dashY: 0 }; // times your parts are ready again

// How much your Power ranks add; parts gain the same as the main gun
const powerGain = () => tune.damage / classOf(player).damage;

// ---------- Choosing ----------
// The next evolution you may pick, or null
const pendingEvolution = () => (build.level >= EVOLVE_AT[player.evo.length] ? evolutions[classOf(player).id][player.evo.length] : null);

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
  if (!dummy.dead) consider(dummy);
  for (const s of shapes) if (standing(s)) consider(s);
  return best;
}

// Damage from one of your own parts, on anything but yourself. (dx, dy) is the way it was pushed
function strike(e, amount, dx, dy) {
  if (e.kind) { effects.hitMarker = 1; playSound("hit"); hurtShape(e, amount, true); return; }
  confirmHit(e, e.shield, amount);
  if (e === dummy) hurtDummy(amount, dx, dy);
  else if (!e.shield) { e.flash = 1; kick(e, dx, dy, 3); }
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
  const power = { ...gun, damage: limited(d.m, gun.damage, gun.damage * 1.54), range: gun.range || c.range };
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
  if (!hit && !dummy.dead && near(dummy)) hit = dummy;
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
  ring(p.x, p.y, "#ff9f5a", p.splash + 10, 0.4);
  sparks(p.x, p.y, 0, 0, "#ffb36b", 12);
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
  if (!dummy.dead && part(dummy)) strike(dummy, p.damage * part(dummy), ...away(dummy));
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
  if (target) launchDrone(r, d, target, limited(m.m, partList.drones.drone.damage, partList.drones.drone.damage * 1.54));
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
    if (target !== dummy) net.send("drone", { id: net.id, i: d.i, t: target.kind ? target.slot : target.id, m: +d.damage.toFixed(2) });
  }
}

// ---------- Shield ----------
// Takes what the shield can off a hit and returns the rest. player.guard is the part still left, 0 to 1
function absorb(amount) {
  if (!hasPart(player, "shield") || player.guard <= 0) return amount;
  const full = partList.shield.guard * tune.health;
  const taken = Math.min(amount, player.guard * full);
  player.guard = Math.max(0, player.guard - taken / full);
  if (player.guard < 0.001) { player.guard = 0; ring(player.x, player.y, "#8fd3ff", 60); playSound("break"); }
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

// ---------- Every frame ----------
function resetParts() {
  player.evo = [];
  player.guard = 1;
  player.drones = null;
  Object.assign(own, { gunAt: 0, rocketAt: 0, dashAt: 0, dashEnd: 0 });
}

function updateParts(dt) {
  for (const e of [player, ...net.remotes.values()]) {
    updateDrones(e, dt);
    if (e.dashing && !e.dead) {
      addParticle({ x: e.x - (e.vx || 0) * 0.02, y: e.y - (e.vy || 0) * 0.02, z: 6, vx: spread(40), vy: spread(40), vz: 20,
        color: "#ff9f5a", size: 6, life: 0.3, gravity: 0, alpha: 0.8 });
    }
  }
  if (player.dead) return;
  updateTurret();
  if (time - player.lastHurt > partList.shield.guardWait) player.guard = Math.min(1, player.guard + dt / 1.5);
}
