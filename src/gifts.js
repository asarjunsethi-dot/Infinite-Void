// Gifts of the element: what an Ascendant gets at its own level 30 (shown as 180), the same for all four classes. Nothing to choose, so they come by
// themselves (growUp in evolve.js). Their numbers are in skillList (ships.js); here is what they do, their messages and how they look.
//   stars (Fire Stars)            two throwing stars circle the tank, fly at the nearest enemy, burn it and come back
//   orb (Healing Orb)             a ball of water above the tank pours itself out over it and heals, then fills again
//   rollers (Rolling Boulders)    two rocks float around the tank, drop to the floor to roll into the nearest enemy, and rise again on the way back
//   wings (Flight Tank)           attacks fill a floating tank of glass; full, it hangs on to the back, and one press lets you fly
//
// Stars and boulders work like drones (evolve.js): the owner says when one leaves ("drone" message: which one, at whom, how strong), every game moves
// them, and whoever is hit is hurt by their own game. Level and pouring of the ball (`ow`, `wp`), and how full the air tank is and how long the
// flight lasts (`av`, `fy`) are told by their owner. A flight is believed no more often than it can be, because nobody can be hit in the air.
// Of a tank: minions [{ i, x, y, target, back, ready, roll, dx, dy, up, fall }] (up: how high a boulder floats, fall: how fast it drops), orb and pour, air (0 to 1), flewAt, flyUntil, flyX and flyY (your own way),
// orbShown and dock (what is drawn)

const giftOf = (e) => (e.ship == null || !e.evo || e.evo.length < 2 ? null : shipOf(e).skills[1]?.[e.evo[1]] || null);
// flewAt outlives everything on purpose: the others count those seconds too
function freshGift(e) { e.minions = null; e.orb = e.orbShown = 1; e.pour = false; e.air = e.dock = e.flyUntil = e.stock = 0; }
freshGift(player);

const GIFT_LOOK = { stars: { r: 13, z: 17, turn: 1.7, away: 47 }, rollers: { r: 16.5, z: 9, turn: -1.25, away: 50, high: 26 } }; // turn: radians per second around the tank, away: units from its middle

// ---------- Stars and boulders ----------
// Where one of them is while it has nothing to do: both circle the tank, the heavy boulders slower and the other way round
function minionHome(e, id, i) {
  const { turn, away } = GIFT_LOOK[id], a = (calmMotion.matches ? 0.5 : time * turn) + i * Math.PI;
  return [e.x + Math.cos(a) * away, e.y + Math.sin(a) * away];
}
// The nearest player or bot, as the user asked for: not the one you aim at first, as other automatic parts do, calm bots too, and never a shape.
// They rest while nobody has a hand on the controls, or a tank left alone would hunt bots for levels
function nearestPrey(range) {
  if (time - own.awakeAt > IDLE) return null;
  let prey = null;
  for (const t of foes()) {
    if (!(fairGame(t) || (t.npc && !t.dead && !t.hidden && !t.shield)) || aloft(t)) continue;
    const d = Math.hypot(t.x - player.x, t.y - player.y) - (t.radius || combat.radius);
    if (d < range && inSight(player.x, player.y, t)) { range = d; prey = t; }
  }
  return prey;
}
function sendMinion(e, d, target, damage) {
  Object.assign(d, { target, damage, age: 0, back: false });
  if (giftOf(e) === "stars") playSound("star", ...(e === player ? [] : [e.x, e.y])); // a boulder is heard when it lands
}
// Told by "drone" messages, as the drones of plain tanks are (net.js)
function receiveMinion(r, m) {
  const id = giftOf(r), k = skillList[id]?.minion, d = k && inList(r.minions || [], m.i) && r.minions[m.i];
  if (!d || !allowed(r.id, "gift", ...inBunches(2 / k.wait))) return;
  const target = targetOf(m.t);
  if (target && !target.kind && Math.hypot(target.x - r.x, target.y - r.y) < k.range + 250) sendMinion(r, d, target, limited(m.m, k.damage, k.damage * mostGain("damage")));
}
function minionHits(e, id, d, dx, dy) {
  const k = skillList[id].minion, t = d.target;
  if (id === "stars") {
    burstBits("flame", d.x, d.y, dx, dy, 8);
    if (canReach(e, t)) { t.aflameUntil = Math.max(t.aflameUntil || 0, time + k.time); poison(t, e.id || net.id, d.damage * k.burn, FLAME, k.time); }
  } else {
    crumbs(d.x, d.y, 10, 9, ["#a8968a", "#6a5b52", "#e0a660"], 110);
    if (nearCamera(d.x, d.y, 0)) effects.shake = Math.max(effects.shake, 1.5);
    throwAway({ e }, t, dx, dy, k.push);
  }
  playSound(id === "stars" ? "ignite" : "thud", d.x, d.y);
  shipHit(e, t, d.damage, dx, dy);
}
function updateMinions(e, id, dt) {
  const k = skillList[id].minion, edge = HALF - 12;
  e.minions ||= [0, 1].map((i) => { const [x, y] = minionHome(e, id, i); return { i, x, y, target: null, back: false, ready: time + 0.6 + i * k.wait / 2, roll: 0.6 + i, dx: 0.8, dy: 0.6, up: GIFT_LOOK[id].high || 0, fall: 0 }; });
  for (const d of e.minions) {
    const x0 = d.x, y0 = d.y;
    let goal = minionHome(e, id, d.i);
    const t = d.target;
    if (t) {
      d.age += dt;
      if (t.dead || aloft(t) || d.age > k.life) { d.target = null; d.back = true; }
      else {
        const dx = t.x - d.x, dy = t.y - d.y, far = Math.hypot(dx, dy) || 1, step = Math.min(far, k.speed * dt), reach = (t.radius || combat.radius) + GIFT_LOOK[id].r * 0.8;
        // A Standing Stone stops them; on the way home they pass, as blades do
        if (stoneMet(d.x, d.y, d.x + dx / far * step, d.y + dy / far * step, 8)) { sparks(d.x, d.y, dx / far, dy / far, "#ffe4a8", 5); d.target = null; d.back = true; }
        else {
          d.x += dx / far * step; d.y += dy / far * step;
          if (far - step <= reach) { minionHits(e, id, d, dx / far, dy / far); d.target = null; d.back = true; }
        }
      }
    } else if (d.back) {
      const dx = goal[0] - d.x, dy = goal[1] - d.y, far = Math.hypot(dx, dy) || 1, step = Math.max(k.speed, 520) * dt;
      if (far <= step + 6 || far > 1200) d.back = false; else { d.x += dx / far * step; d.y += dy / far * step; }
    } else {
      const far = Math.hypot(goal[0] - d.x, goal[1] - d.y), ease = far > 400 ? 1 : 1 - Math.exp(-(id === "stars" ? 11 : 9) * dt);
      d.x += (goal[0] - d.x) * ease; d.y += (goal[1] - d.y) * ease;
    }
    if (id === "rollers") {
      d.x = Math.max(-edge, Math.min(edge, d.x)); d.y = Math.max(-edge, Math.min(edge, d.y));
      // It floats, and only comes down to attack: a short drop, a thump, and then it rolls. Only seen: when it hits does not depend on it
      if (d.target) {
        if (d.up > 0) {
          d.fall += 2800 * dt;
          d.up = Math.max(0, d.up - d.fall * dt);
          if (d.up === 0) {
            crumbs(d.x, d.y, 4, 8, ["#a8968a", "#6a5b52"], 90);
            playSound("roll", ...(e === player ? [] : [d.x, d.y]));
          }
        }
      } else { d.fall = 0; d.up += (GIFT_LOOK.rollers.high - d.up) * (1 - Math.exp(-6 * dt)); }
      // On the floor it turns as far as it has rolled, in the air slowly, about an axis that follows its way softly
      const mx = d.x - x0, my = d.y - y0, way = Math.hypot(mx, my);
      if (way > 0.15 && way < 200) {
        const part = Math.min(1, way / 14), nx = d.dx + (mx / way - d.dx) * part, ny = d.dy + (my / way - d.dy) * part, n = Math.hypot(nx, ny);
        if (n > 0.05) { d.dx = nx / n; d.dy = ny / n; }
        d.roll = (d.roll + (d.up > 0 ? (calmMotion.matches ? 0 : 0.9 * dt) : way / GIFT_LOOK.rollers.r)) % (Math.PI * 2);
        if (d.up === 0 && Math.random() < 40 * dt) addParticle({ x: d.x - d.dx * 10 + spread(6), y: d.y - d.dy * 10 + spread(6), z: 2, vx: spread(30), vy: spread(30), vz: 50 + Math.random() * 40, color: Math.random() < 0.5 ? "#9c8a7c" : "#c9a37a", size: 4, life: 0.4, alpha: 0.85 });
      }
    } else if ((t || d.back) && Math.random() < 60 * dt) addParticle({ x: d.x + spread(5), y: d.y + spread(5), z: 16, vx: spread(20), vy: spread(20), vz: 20, color: Math.random() < 0.5 ? "#ff8a3a" : "#ffd27a", size: 4.5, life: 0.35, gravity: 0 });
    if (e !== player || d.target || d.back || time < d.ready || player.hidden || casedNow(player) || aloft(player)) continue;
    const prey = nearestPrey(k.range);
    if (!prey) continue;
    d.ready = time + k.wait;
    // Never both at once: the second one follows
    for (const other of e.minions) if (other !== d) other.ready = Math.max(other.ready, time + 0.45);
    sendMinion(player, d, prey, k.damage * powerGain());
    net.send("drone", { id: net.id, i: d.i, t: nameOfTarget(prey), m: +d.damage.toFixed(2) });
  }
}

// ---------- The ball of water ----------
let orbGain = 0, orbTold = 0; // health since the last number that rose
function updateOrb(dt) {
  const k = skillList.orb.ball, room = tune.health - player.hp;
  if (player.pour) {
    const give = Math.min(room, k.holds * tune.health * mendOf(player) * dt / k.pours);
    player.hp += give;
    orbGain += give;
    player.orb = Math.max(0, player.orb - dt / k.pours);
    if (player.orb === 0 || room - give < 0.01) { player.pour = false; sendStateNow(); }
  } else {
    player.orb = Math.min(1, player.orb + dt / k.fills);
    if (player.orb === 1 && room >= 1 && !casedNow(player)) { player.pour = true; playSound("pour"); sendStateNow(); }
  }
  if (orbGain >= 1 && (time - orbTold > 0.8 || !player.pour)) { popup(player, Math.round(orbGain), HEAL); orbGain = 0; orbTold = time; }
}

// ---------- Flying ----------
const aloft = (e) => time < e.flyUntil;
const airReady = () => giftOf(player) === "wings" && player.air >= 1 && !player.dead && !aloft(player);
// Every attack adds its part. Not more than the time since the last flight allows, so it is full 15 seconds after it at the earliest
function fillAir(q) {
  if (giftOf(player) !== "wings" || aloft(player)) return;
  player.stock = Math.min(1, (player.stock || 0) + q / skillList.wings.flight.attacks);
}
function updateAir() {
  const k = skillList.wings.flight, before = player.air;
  if (aloft(player)) { player.air = Math.max(0, (player.flyUntil - time) / k.time); player.stock = 0; player.lastActive = time; return; }
  player.air = Math.min(player.stock || 0, (time - (player.flewAt ?? -99)) / k.wait, 1);
  if (player.air === 1 && before < 1) { playSound("dock"); sendStateNow(); }
}
function flyNow() {
  if (!airReady() || heldNow(player) || input.help) return; // nor by accident behind the open skill tree
  const steer = Math.hypot(input.x, input.y), a = steer ? Math.atan2(input.y, input.x) : player.angle;
  player.flyX = Math.cos(a); player.flyY = Math.sin(a);
  if (time < player.shieldUntil) player.shieldUntil = 0;
  takeOff(player, skillList.wings.flight.time);
  sendStateNow();
}
function takeOff(e, seconds) {
  e.flewAt = time;
  e.flyUntil = time + seconds;
  playSound("fly", ...(e === player ? [] : [e.x, e.y]));
  ring(e.x, e.y, "#d8fff6", 90, 0.45);
  for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; addParticle({ x: e.x + Math.cos(a) * 16, y: e.y + Math.sin(a) * 16, z: 3, vx: Math.cos(a) * 170, vy: Math.sin(a) * 170, vz: 20, color: i % 2 ? "#ffffff" : "#9fe8d6", size: 5, life: 0.4, gravity: 0 }); }
}
// The way your tank takes while it flies (updatePlayer in game.js). You can still steer
function flightWay() {
  if (!aloft(player)) return null;
  if (input.x || input.y) { const n = Math.hypot(input.x, input.y); player.flyX = input.x / n; player.flyY = input.y / n; }
  const pace = player.maxSpeed * skillList.wings.flight.pace;
  return [player.flyX * pace, player.flyY * pace];
}
// How high above its usual place a tank is: quickly up, and down again at the end
function giftLift(e) {
  if (!aloft(e)) return 0;
  const { time: long, high } = skillList.wings.flight, t = within(time - e.flewAt, 0, long), rise = Math.min(1, t / 0.25, (long - t) / 0.25);
  return high * rise * (2 - rise);
}

// ---------- Messages ----------
function giftNews() {
  const id = giftOf(player);
  if (id === "orb") return { ow: +player.orb.toFixed(2), ...(player.pour && { wp: 1 }) };
  if (id === "wings") return { av: +player.air.toFixed(2), ...(aloft(player) && { fy: +(player.flyUntil - time).toFixed(2) }) };
  return {};
}
function receiveGift(r, d) {
  const id = d.d ? null : giftOf(r), k = skillList.wings.flight;
  r.orb = id === "orb" ? within(d.ow, 0, 1) : 1;
  r.pour = id === "orb" && d.wp === 1 && r.orb > 0;
  r.air = id === "wings" ? within(d.av, 0, 1) : 0;
  const left = id === "wings" ? within(d.fy, 0, k.time) : 0;
  if (!left) { if (aloft(r)) r.flyUntil = time; return; }
  if (aloft(r)) r.flyUntil = Math.min(r.flewAt + k.time + 0.3, time + left);
  else if (time - (r.flewAt ?? -99) > k.wait * 0.9) takeOff(r, left); // not more often than it can be
}

// ---------- Every frame ----------
function updateGifts(dt) {
  for (const e of everyone()) {
    const id = e.dead ? null : giftOf(e);
    if (id === "stars" || id === "rollers") updateMinions(e, id, dt); else e.minions = null;
    if (e.ship == null) continue;
    e.orbShown = (e.orbShown ?? 1) + ((e.orb ?? 1) - (e.orbShown ?? 1)) * (1 - Math.exp(-10 * dt));
    e.dock = Math.max(0, Math.min(1, (e.dock || 0) + ((e.air >= 1 || aloft(e)) ? dt / 0.35 : -dt / 0.5)));
    if (aloft(e) && canSee(e) && Math.random() < 90 * dt) addParticle({ x: e.x + spread(16), y: e.y + spread(16), z: giftLift(e), vx: spread(30), vy: spread(30), vz: -130, color: Math.random() < 0.5 ? "#ffffff" : "#9fe8d6", size: 5.5, life: 0.3, gravity: 0, alpha: 0.9 });
  }
  if (player.dead) return;
  const mine = giftOf(player);
  if (mine === "orb") updateOrb(dt);
  if (mine === "wings") updateAir(); else player.air = player.stock = 0;
}

// ---------- How they look ----------
const giftArt = (() => {
  const { poly, dot, line, glow, prism, cube, chunk, hex, box, rnd, TAU, on } = shipArt.kit;
  const HOT = { top: "#ff8a34", side: "#a83a18" }, WHITE_HOT = { top: "#fff0c0", side: "#ffb04a" }, IRON = { top: "#4a4550", side: "#26232b" };
  const ROCK = { top: "#b3a193", side: "#5d5046" }, VEIN = { top: "#ffd9a0", side: "#e0a660" };
  const STEEL = { top: "#7d8496", side: "#3a3f4c" }, WIND = { top: "#d9fff5", side: "#6fd0ba" };
  const shadow = (x, y, r, a = 0.3) => { ctx.fillStyle = `rgba(0, 0, 0, ${a})`; ctx.beginPath(); ctx.ellipse(x + 3, Y(y) + 3, r, r * TILT * 0.8, 0, 0, TAU); ctx.fill(); };
  // Four blades, each with one straight and one hollow edge, so that it shows which way it turns
  const blades = (r) => Array.from({ length: 4 }, (_, i) => { const a = i * TAU / 4, at = (u, v) => [Math.cos(a + u) * v, Math.sin(a + u) * v]; return [at(0, r), at(0.42, r * 0.5), at(0.95, r * 0.34)]; }).flat();
  const STAR = blades(15), INNER = blades(9.5);
  function star(x, y, spin, busy) {
    const z = 17 + (busy ? 0 : 1.5 * Math.sin(time * 3 + x * 0.01));
    shadow(x, y, 10, 0.24);
    glow(x, Y(y, z), busy ? 36 : 27, "#ff7a3a", busy ? 0.85 : 0.55);
    prism(STAR, x, y, spin, z, z + 4, HOT);
    const c = Math.cos(spin), s = Math.sin(spin), pts = STAR.map(([u, v]) => [x + u * c - v * s, Y(y + u * s + v * c, z + 4)]);
    line([...pts, pts[0]], "#ffd9a0", 1.1, 0.95);
    prism(INNER, x, y, spin, z + 4, z + 5, WHITE_HOT);
    prism(hex(3.4), x, y, spin, z + 5, z + 6, IRON);
  }
  function boulder(d, x, y) {
    const { r, high } = GIFT_LOOK.rollers, part = d.up / high, up = d.up + (calmMotion.matches ? 0 : 2.5 * part * Math.sin(time * 2.2 + d.i * 2));
    shadow(x, y, r * (1.15 - 0.35 * part), 0.3 - 0.1 * part);
    chunk(x, y, r * 0.62 + up, r, d.dx, d.dy, d.roll, ROCK, VEIN);
  }
  // A ball that is never quite round, darker below, with a bright edge and one light. level: how much is left
  function orb(x, y, level, pouring, up) {
    const t = calmMotion.matches ? 0 : time, r = 6 + 10 * level, z = 64 + up + 2 * Math.sin(t * 2.2), cy = Y(y, z);
    const round = (f, ox = 0, oy = 0) => Array.from({ length: 22 }, (_, i) => { const a = i * TAU / 22, w = r * f * (1 + 0.045 * Math.sin(3 * a + t * 5) + 0.03 * Math.sin(2 * a - t * 3.4) + (pouring && Math.sin(a) > 0.8 ? 0.16 : 0)); return [x + ox * r + Math.cos(a) * w, cy + oy * r + Math.sin(a) * w]; });
    shadow(x, y, r * 0.7, 0.14);
    if (pouring) { // four threads of drops fall on the hull and burst there
      for (let i = 0; i < 16; i++) {
        const u = (t * 1.9 + i / 16) % 1, a = (i % 4) * TAU / 4 + t * 1.3, wide = 3 + 15 * u * u, fall = z - r * 0.7 - (z - r * 0.7 - 27 - up) * u * u;
        cube(x + Math.cos(a) * wide, y + Math.sin(a) * wide * 0.8 + 2, fall, 5.4 * (1 - 0.35 * u), a, i % 3 ? { top: "#bfe6ff", side: "#4fa8e6" } : { top: "#ffffff", side: "#8fd3ff" });
      }
      for (let i = 0; i < 10; i++) { const u = (t * 2.4 + rnd(i)) % 1, a = i * 2.4; cube(x + Math.cos(a) * (12 + 20 * u), y + Math.sin(a) * (10 + 17 * u), 25 + up + 26 * u * (1 - u) - 10 * u, 4.4 * (1 - u), a, { top: "#eaf8ff", side: "#7fcbff" }); }
    }
    glow(x, cy, r * 2.1, "#3fa4ff", pouring ? 0.75 : 0.45);
    poly(round(1), "#2374bd");
    poly(round(0.86, -0.07, -0.1), "#3f9be6");
    poly(round(0.55, -0.2, -0.26), "#86cdff");
    const edge = round(1);
    line([...edge, edge[0]], "#d5f0ff", 1.2, 0.9);
    prism(box(r * 0.34, r * 0.24), x - r * 0.38, (cy - r * 0.42 + z) / TILT, 0, z, z + 0.5, { top: "#ffffff", side: "#ffffff" });
    for (let i = 0; i < 3; i++) { const a = t * 1.5 + i * TAU / 3; cube(x + Math.cos(a) * (r + 5), y + Math.sin(a) * (r + 5) * 0.5, z - 2, 3.6 * level + 0.6, a, { top: "#d5f0ff", side: "#5fb4f0" }); }
  }
  // A bottle of thick glass between two caps of steel. fill: 0 to 1, dock: 0 floating beside the tank, 1 on its back
  function bottle(x, y, z, a, fill, dock, blowing) {
    const h = 27, r = 10.5, before = ctx.globalAlpha;
    if (dock < 1) shadow(x, y, 8, 0.2 * (1 - dock));
    if (fill > 0.98 || blowing) glow(x, Y(y, z + h / 2), 32, "#9fe8d6", 0.6);
    prism(hex(r + 1), x, y, a, z - 4, z, STEEL);
    prism(hex(r * 0.5), x, y, a, z - 7, z - 4, { top: "#ffffff", side: blowing ? "#ffffff" : "#6fb8ab" });
    ctx.globalAlpha = before * 0.35;
    prism(hex(r), x, y, a, z, z + h, { top: "#d8f5ee", side: "#5f8f8a" });
    ctx.globalAlpha = before;
    if (fill > 0.02) prism(hex(r - 2), x, y, a, z + 0.5, z + 0.5 + (h - 1) * fill, WIND);
    if (fill > 0.12) for (let i = 0; i < 4; i++) { const u = (time * 0.9 + i / 4) % 1, q = i * 1.7 + time * 2; ctx.globalAlpha = before * Math.sin(u * Math.PI); cube(x + Math.cos(q) * 4, y + 6 + Math.sin(q) * 1.5, z + 2 + (h - 6) * fill * u, 3.4, q, { top: "#ffffff", side: "#ffffff" }); }
    // The front of the glass: a pale sheet, a bright edge at both sides and one long light
    ctx.globalAlpha = before * 0.2;
    prism(hex(r), x, y, a, z, z + h, { top: "#ffffff", side: "#bff5e8" });
    ctx.globalAlpha = before;
    for (const m of [-1, 1]) line([[x + m * r * 0.96, Y(y, z)], [x + m * r * 0.96, Y(y, z + h)]], "#e8fffa", 1.2, 0.85);
    line([[x - r * 0.45, Y(y + r * 0.8, z + 4)], [x - r * 0.45, Y(y + r * 0.8, z + h - 4)]], "#ffffff", 2, 0.7);
    prism(hex(r + 1), x, y, a, z + h, z + h + 3.5, STEEL);
    prism(hex(r * 0.45), x, y, a, z + h + 3.5, z + h + 6.5, fill > 0.98 ? { top: "#ffd166", side: "#c08a2a" } : IRON);
  }
  // Everything one tank has, as things that stand in the arena: { y, draw }. In a picture of the tree nothing is known of it, so it shows its best side
  function pieces(e, model) {
    const id = giftOf(e), list = [], x = e.x + (e.kx || 0), y = e.y + (e.ky || 0), up = giftLift(e);
    if (!id) return list;
    const beat = model ? time % 6 : 0;
    if (id === "stars" || id === "rollers") {
      const all = model ? [0, 1].map((i) => { const [hx, hy] = minionHome(e, id, i); return { i, x: hx, y: hy, dx: (hy - e.y) / GIFT_LOOK[id].away, dy: (e.x - hx) / GIFT_LOOK[id].away, roll: calmMotion.matches ? 0.4 : time * 0.9, up: GIFT_LOOK[id].high }; }) : e.minions || [];
      for (const d of all) if (model || nearCamera(d.x, d.y, 50)) list.push({ y: d.y, draw: () => (id === "stars" ? star(d.x, d.y, (calmMotion.matches ? 0 : time * (d.target ? 22 : d.back ? 14 : 5)) + d.i, d.target || d.back) : boulder(d, d.x, d.y)) });
    }
    if (id === "orb") {
      const pouring = model ? beat > 2 && beat < 4.5 : e.pour, level = model ? (beat < 2 ? 1 : beat < 4.5 ? 1 - 0.8 * (beat - 2) / 2.5 : 0.2 + 0.8 * (beat - 4.5) / 1.5) : e.orbShown ?? 1;
      list.push({ y: y + 1.5, draw: () => orb(x, y, level, pouring, up) });
    }
    if (id === "wings") {
      const fill = model ? Math.min(1, beat / 3) : e.air || 0, dock = model ? Math.max(0, Math.min(1, (beat - 3) / 0.4)) : e.dock || 0, k = dock * dock * (3 - 2 * dock), t = calmMotion.matches ? 0 : time;
      const a = e.angle || 0, c = Math.cos(a), s = Math.sin(a), u = -34 - 6 * k, v = 33 * (1 - k), bx = x + c * u - s * v, by = y + s * u + c * v;
      list.push({ y: by, draw: () => bottle(bx, by, 30 - 14 * k + (1 - k) * 2.5 * Math.sin(t * 2.4) + up, a, fill, k, aloft(e)) });
    }
    return list;
  }
  // Among the things that stand in the arena (game.js)
  function items(out, alphaOf) {
    for (const e of sailors()) if (giftOf(e)) for (const p of pieces(e)) out.push({ y: p.y, draw: () => { on(ctx); ctx.globalAlpha = alphaOf(e); p.draw(); ctx.globalAlpha = 1; } });
  }
  // In a picture: what is behind the tank, then what is in front of it (paint in ships.js)
  const model = (e, front) => { on(ctx); for (const p of pieces(e, true).sort((q, r) => q.y - r.y)) if ((p.y > e.y) === front) p.draw(); };
  return { items, model };
})();
