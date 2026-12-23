// Awakened elements at level 100: what the element of level 40 grows into. Each is a real piece of the tank with a skill
// that works by itself, without a key:
//   phoenix   (fire)   wings of ten molten spines: they shoot out at who comes close, burn and grow back
//   glacier   (water)  plates of ice around the hull: they take damage first, and each one that breaks chills who is near
//   colossus  (earth)  boulders circling the tank: they throw themselves at enemies and split
//   tempest   (air)    turbines on the corners: shots of others bend away from the tank
// Numbers are in partList (parts.js). `ward` runs from 0 to 1 and says how much of a form is there right now; everyone is
// told (net.js), because the wings, plates and boulders show it. As everywhere, each player's own game applies what
// reaches them, and the owner's game decides when something breaks, rises or is thrown.

const awakenedPart = (e, id) => (hasPart(e, id) ? partList[id] : null);
const fitAwake = (e, id) => awakenedFit(classOf(e), id);

function freshAwakened() {
  Object.assign(own, { featherAt: 0, plates: partList.glacier.plates.count, crack: 0, plateAt: 0, rocks: partList.colossus.boulders.count, rockAt: 0, throwAt: 0 });
  player.ward = 1;
}
freshAwakened();

// ---------- Messages ----------
// All travel as a burst (evolve.js). For each kind: how often it may come per second, and how many at once
const awakenedPace = {
  phoenix: [1 / (partList.phoenix.feathers.count * partList.phoenix.feathers.grow * 0.6), 1],
  glacier: [1 / (partList.glacier.plates.wait * 0.6), partList.glacier.plates.count],
  colossus: [1 / (partList.colossus.boulders.wait * 0.6), partList.colossus.boulders.count],
};
function sendAwakened(id, more) {
  net.send("burst", { id: net.id, k: burstKinds.indexOf(id), x: Math.round(player.x), y: Math.round(player.y), ...more });
}
function receiveAwakened(r, id, d) {
  if (!hasPart(r, id) || !Number.isFinite(d.x) || !Number.isFinite(d.y) || Math.hypot(d.x - r.x, d.y - r.y) > 250 || !allowed(r.id, id, ...awakenedPace[id])) return;
  const at = { x: within(d.x, -HALF, HALF), y: within(d.y, -HALF, HALF) }, gain = mostGain("damage"), stone = partList.colossus.boulders.damage * fitAwake(r, "colossus"), spine = partList.phoenix.feathers.damage * fitAwake(r, "phoenix");
  if (id === "phoenix" && Number.isFinite(d.a)) flingWings({ ...r, ...at }, r.id, d.a, limited(d.m, spine, spine * gain), glowOf(playerColors[r.color]));
  if (id === "glacier") breakPlate(r, at.x, at.y);
  if (id === "colossus" && Number.isFinite(d.a)) hurl({ ...r, ...at }, r.id, d.a, limited(d.m, stone, stone * gain), glowOf(playerColors[r.color]));
}

// ---------- Phoenix ----------
// The wings are ten spines of molten stone. When someone comes close all of them shoot out in a fan, and grow back one by one
function updateFeathers() {
  const k = partList.phoenix.feathers;
  player.ward = Math.max(0, Math.min(1, 1 - (own.featherAt - time) / (k.count * k.grow)));
  if (player.ward < 1 || player.hidden) return;
  const target = autoTarget(k.near);
  if (!target || (target.kind && time - player.lastShot > 1.5)) return; // on shapes only while you shoot too, like Quake
  const angle = leadAngle(target, k.speed), damage = k.damage * fitAwake(player, "phoenix") * powerGain();
  sendAwakened("phoenix", { a: +angle.toFixed(3), m: +damage.toFixed(2) });
  flingWings(player, net.id, angle, damage);
  own.featherAt = time + k.count * k.grow;
  player.ward = 0;
}
// Each spine is a shot of Fire. The left wing covers the left of the fan and the right wing the right
function flingWings(e, owner, angle, damage, color) {
  const k = partList.phoenix.feathers, c = classOf(e);
  for (let n = 0; n < k.count; n++) {
    const side = n % 2 ? 1 : -1, i = n >> 1, f = featherOf(e, c, e, i, side, 1);
    const p = makePellet(e, owner, angle + side * k.cone * (i + 0.5) / (k.count / 2), { damage, pellet: k.speed, range: k.range, start: 24, streak: 0, bore: 4 }, color);
    // It leaves from its place in the wing, turns and slips into the line of its flight
    projectiles.push(Object.assign(p, { element: "flame", fit: 1, feather: { i, len: f.len, x: f.x - p.x, y: f.y - p.y, z: f.z, a: f.a } }));
    burstBits("flame", f.x, f.y, 0, 0, 2);
  }
  wave(e.x, e.y, "#ff7a2e", 95, 0.35, [angle, k.cone + 0.1]);
  playSound("wings", e.x, e.y);
}

// ---------- Glacier ----------
// Takes what the plates can off a hit and returns the rest. The bubble shield comes before them
function stopOnIce(amount) {
  const k = awakenedPart(player, "glacier")?.plates;
  if (!k || !own.plates || amount <= 0) return amount;
  const strong = k.part * fitAwake(player, "glacier") * tune.health, before = own.plates;
  let left = amount;
  while (left > 0 && own.plates > 0) {
    const taken = Math.min(left, strong * (1 - own.crack));
    left -= taken;
    own.crack += taken / strong;
    if (own.crack < 0.999) break;
    own.plates--;
    own.crack = 0;
  }
  if (own.plates < before) {
    if (before === k.count) own.plateAt = time + k.wait;
    // One message however many broke, so a heavy hit chills no more than a light one
    sendAwakened("glacier");
    breakPlate(player, player.x, player.y);
  }
  player.ward = wardOfIce();
  return left;
}
const wardOfIce = () => Math.max(0, own.plates - own.crack) / partList.glacier.plates.count;
function growIce(dt) {
  const k = partList.glacier.plates;
  own.crack = Math.max(0, own.crack - dt / k.wait);
  if (own.plates < k.count && time > own.plateAt) { own.plates++; own.plateAt = time + k.wait; }
  player.ward = wardOfIce();
}
// Every game chills itself and the bots it knows
function breakPlate(e, x, y) {
  const k = partList.glacier.plates, owner = e === player ? net.id : e.id;
  for (const t of everyone()) {
    if (t === e || t.dead || Math.hypot(t.x - x, t.y - y) - (t.radius || combat.radius) > k.size) continue;
    if (t === player ? safeFrom(owner) : t.shield) continue;
    addFrost(t, k.frost * maxOf(t) * partList.water.freeze.need);
  }
  wave(x, y, "#d5efff", k.size, 0.45);
  burstBits("water", x, y, 0, 0, 12);
  playSound("plate", x, y);
}

// ---------- Colossus ----------
function updateBoulders() {
  const k = partList.colossus.boulders;
  if (own.rocks < k.count && time > own.rockAt) { own.rocks++; own.rockAt = time + k.wait; }
  player.ward = Math.min(1, (own.rocks + (own.rocks < k.count ? Math.max(0, 1 - (own.rockAt - time) / k.wait) * 0.9 : 0)) / k.count);
  if (!own.rocks || player.hidden || time < own.throwAt) return;
  const target = autoTarget(k.near);
  if (!target || (target.kind && time - player.lastShot > 1.5)) return; // on shapes only while you shoot too, like Quake
  if (own.rocks === k.count) own.rockAt = time + k.wait;
  own.rocks--;
  own.throwAt = time + k.apart;
  const angle = leadAngle(target, k.speed), damage = k.damage * fitAwake(player, "colossus") * powerGain();
  sendAwakened("colossus", { a: +angle.toFixed(3), m: +damage.toFixed(2) });
  hurl(player, net.id, angle, damage);
}
// A boulder is a shot like any other: it can be dodged, stopped by a bubble, and splits when it strikes
function hurl(e, owner, angle, damage, color) {
  const k = partList.colossus.boulders, from = boulderAt(e, Math.max(0, Math.round((e.ward ?? 1) * k.count) - 1));
  const p = makePellet(e, owner, angle, { damage, pellet: k.speed, range: k.range, start: 24, streak: 0, bore: 7 }, color);
  // It leaves from where it was circling, and slips into the line of its flight
  projectiles.push(Object.assign(p, { element: "earth", boulder: true, wide: k.wide, slip: [from.x - p.x, from.y - p.y], split: partList.earth.split.count }));
  for (let i = 0; i < 5; i++) addParticle({ x: from.x + spread(8), y: from.y + spread(8), z: 10, vx: spread(60), vy: spread(60), vz: 30, color: elementLook.earth.bits[i % 2], size: 5, life: 0.4 });
  playSound("hurl", e.x, e.y);
}
function boulderLanded(p, e) {
  if (e.kind) return;
  const times = partList.colossus.boulders.push / partList.shockwave.push;
  shove(e, p.dx * times, p.dy * times);
  wave(e.x, e.y, "#e0a660", 60, 0.35);
}

// ---------- Tempest ----------
// Every game bends every shot in the same way, by the way it flies and not by time, so slow and fast shots and slow and
// fast screens are treated alike. Only shots that are still coming, and that would pass close, are turned
let storms = [];
const gatherStorms = () => { storms = everyone().filter((e) => !e.dead && !e.hidden && !e.shield && hasPart(e, "tempest")); };
const BEND_STEP = 12; // a long step on a slow screen is worked out in pieces, so the bend is the same there
function bendShot(p, step) {
  for (const e of storms) {
    if (p.owner === (e === player ? net.id : e.id) || p.returning === e) continue;
    const { reach, turn } = partList.tempest.veer, near = reach + step;
    if (Math.abs(e.x - p.x) > near || Math.abs(e.y - p.y) > near) continue;
    let bent = false, px = p.x, py = p.y;
    for (let gone = 0; gone < step; gone += BEND_STEP) {
      const part = Math.min(BEND_STEP, step - gone), x = e.x - px, y = e.y - py, ahead = x * p.dx + y * p.dy, aside = p.dx * y - p.dy * x;
      if (Math.hypot(x, y) < reach && ahead > 0 && Math.abs(aside) < (e.radius || combat.radius) + 40) {
        const by = (aside >= 0 ? -1 : 1) * turn * fitAwake(e, "tempest") * part, cos = Math.cos(by), sin = Math.sin(by);
        [p.dx, p.dy] = [p.dx * cos - p.dy * sin, p.dx * sin + p.dy * cos];
        bent = true;
      }
      px += p.dx * part;
      py += p.dy * part;
    }
    if (!bent) continue;
    p.x = px - p.dx * step; // so that the step that follows ends on the curve
    p.y = py - p.dy * step;
    if (!p.bent) { p.bent = true; playSound("veer", p.x, p.y); }
    if (Math.random() < step / 45) addParticle({ x: p.x, y: p.y, z: shot.height, vx: p.dx * 120 + spread(20), vy: p.dy * 120 + spread(20), vz: 0, color: elementLook.air.bits[0], size: 3.5, life: 0.3, gravity: 0, alpha: 0.75 });
  }
}

// ---------- Every frame ----------
function updateAwakened(dt) {
  gatherStorms();
  if (player.dead || player.evo.length < 6) return;
  if (hasPart(player, "phoenix")) updateFeathers();
  if (hasPart(player, "glacier")) growIce(dt);
  if (hasPart(player, "colossus")) updateBoulders();
}

// ---------- On the floor ----------
function drawAwakenedFloor() {
  // The wind of a Tempest: broken arcs that turn, out to where shots begin to bend
  for (const e of storms) {
    const { reach } = partList.tempest.veer, now = turning();
    if (!nearCamera(e.x, e.y, reach) || (e !== player && !canSee(e))) continue;
    ctx.strokeStyle = "#b8f0e2";
    ctx.lineCap = "round";
    for (const [part, count, long, speed, wide, alpha] of [[1, 5, 0.5, 0.9, 1.6, 0.3], [0.8, 4, 0.7, 1.5, 2.2, 0.22], [0.6, 3, 0.8, 2.3, 3, 0.16]]) {
      ctx.globalAlpha = alpha;
      ctx.lineWidth = wide;
      ctx.beginPath();
      for (let i = 0; i < count; i++) {
        const a = now * speed + i * Math.PI * 2 / count, r = reach * part;
        ctx.moveTo(e.x + Math.cos(a) * r, Y(e.y + Math.sin(a) * r));
        ctx.ellipse(e.x, Y(e.y), r, r * TILT, 0, a, a + long);
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
}

// ---------- On the tank ----------
// Called twice by paintBlock (tanks.js), like the aura: first what is behind the tank, then what is in front of it.
// These pieces show how much is left, so they are painted fresh and not kept as pictures
const basalt = { top: "#5a3a34", side: "#33201d" };
const ice = { top: "#e9f8ff", side: "#6fb4e6" }, deepIce = { top: "#bfe6fb", side: "#4a93cf" };
const leafOutline = (len, wide) => [[len / 2, 0], [len * 0.1, wide / 2], [-len / 2, wide * 0.3], [-len / 2, -wide * 0.3], [len * 0.1, -wide / 2]];
function paintAwakened(p, c, t, back) {
  const id = c.parts?.length > 5 && awakened[c.element];
  if (id) awakenedLook[id](p, c, t, back, p.ward ?? 1);
}
const awakenedLook = {
  // Two wings of five spines. A spine that was shot is gone, grows back as cold stone and glows once it is whole
  phoenix(p, c, t, back, ward) {
    const list = [];
    for (const side of [-1, 1]) for (let i = 0; i < 5; i++) {
      const grown = Math.max(0, Math.min(1, ward * 10 - (4 - i) * 2 - (side > 0 ? 1 : 0)));
      if (grown < 0.05) continue;
      const f = featherOf(p, c, t, i, side, 0.25 + 0.75 * grown);
      if (f.y < t.y === back) list.push({ ...f, hot: Math.max(0, grown * 2 - 1) });
    }
    for (const f of list.sort((q, r) => q.y - r.y)) paintFeather(f, t.lx, t.ly);
  },
  // A plate on each corner: a tall crystal between two short ones. The last one there carries the crack and shrinks
  glacier(p, c, t, back, ward) {
    const { count } = partList.glacier.plates, r = c.size * 0.72 + 9, list = [];
    for (let i = 0; i < count; i++) {
      const whole = Math.max(0, Math.min(1, ward * count - i));
      if (whole < 0.08) continue;
      const a = (p.bodyAngle || 0) + Math.PI / 4 + [2, 0, 3, 1][i] * Math.PI / 2, grown = 0.45 + 0.55 * whole;
      for (const [v, high, wide, paint] of [[-9, 13, 9, deepIce], [0, 22, 12, ice], [9, 15, 9, deepIce]]) {
        const [x, y] = t.around(a, r - Math.abs(v) * 0.35, v);
        if (y < t.y === back) list.push({ x, y, angle: a + v * 0.03, z0: 1, z1: 1 + high * grown, lx: Math.cos(a) * 5, ly: Math.sin(a) * 3, outline: outlineOf("hex", 7, wide), paint, tall: !v });
      }
    }
    for (const b of list.sort((q, w) => q.y - w.y)) {
      if (b.tall) drawGlow(b.x, Y(b.y, 9), 19, "#8fd3ff", 0.35);
      drawSmallPrism(b, b.paint);
    }
  },
  colossus(p, c, t, back, ward) {
    const { count } = partList.colossus.boulders;
    for (let i = 0; i < count; i++) {
      const whole = Math.max(0, Math.min(1, ward * count - i)), at = boulderAt(p, i, t);
      if (whole > 0.05 && at.y < t.y === back) paintBoulder(at.x, at.y, 10 + 2.5 * Math.sin(turning() * 2 + i * 2), 27 * (0.3 + 0.7 * whole), turning() * 0.7 + i, whole);
    }
  },
  // Four turbines on arms. They never stop, and turn faster while the tank moves
  tempest(p, c, t, back) {
    const now = turning(), r = c.size * 0.72 + 7, list = [];
    for (let i = 0; i < 4; i++) { const a = (p.bodyAngle || 0) + Math.PI / 4 + i * Math.PI / 2, at = t.around(a, r, 0); if (at[1] < t.y === back) list.push({ i, a, at }); }
    for (const { i, a, at } of list.sort((q, w) => q.at[1] - w.at[1])) {
      const solid = { x: at[0], y: at[1], angle: a, lx: 0, ly: 0 }, arm = t.around(a, r - 9, 0), x = at[0], y = Y(at[1], 15);
      drawSmallPrism({ ...solid, x: arm[0], y: arm[1], outline: outlineOf("box", 12, 5), z0: 6, z1: 9 }, steel);
      drawSmallPrism({ ...solid, outline: outlineOf("disc", 20, 20), z0: 5, z1: 13 }, gunmetal);
      drawGlow(x, y, 17, "#9fe8d6", 0.45);
      ctx.fillStyle = "#1d2a2c";
      ctx.beginPath(); ctx.ellipse(x, y + 1.5, 8, 8 * TILT, 0, 0, 7); ctx.fill();
      ctx.lineCap = "round";
      const spin = now * (i % 2 ? 15 : -15) + i;
      for (const [wide, color, lift] of [[4.2, "#5fb8a6", 1.5], [2.6, "#e2fbf4", 0]]) {
        ctx.strokeStyle = color;
        ctx.lineWidth = wide;
        ctx.beginPath();
        for (let k = 0; k < 3; k++) { const b = spin + k * Math.PI * 2 / 3; ctx.moveTo(x, y + lift); ctx.lineTo(x + Math.cos(b) * 7.4, y + lift + Math.sin(b) * 7.4 * TILT); }
        ctx.stroke();
      }
      // A thread of wind rises from each
      ctx.strokeStyle = "#e2fbf4";
      const before = ctx.globalAlpha;
      for (let k = 0; k < 2; k++) {
        const up = (now * 1.4 + k / 2 + i * 0.3) % 1;
        ctx.globalAlpha = before * 0.55 * (1 - up);
        ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.ellipse(x, y - up * 20, 5 + 6 * up, (5 + 6 * up) * TILT, 0, up * 8 + i, up * 8 + i + 3.8); ctx.stroke();
      }
      ctx.globalAlpha = before;
    }
  },
};
// Where a spine of the wings is: from nearly straight back to nearly sideways, beating slowly
function featherOf(p, c, t, i, side, grown) {
  const a = p.angle + side * (2.75 - i * 0.27 - 0.07 * Math.sin(turning() * 2.6 + i * 0.5)), len = (19 + i * 3.4) * grown, far = c.turret[1] / 2 + 1 + len / 2;
  return { x: t.x + Math.cos(a) * far - Math.cos(p.angle) * 5, y: t.y + Math.sin(a) * far - Math.sin(p.angle) * 5, a, len, z: 15 + i * 2.4, i, hot: 1 };
}
function paintFeather(f, lx = 0, ly = 0) {
  if (f.hot > 0.1) drawGlow(f.x + lx, Y(f.y, f.z) + ly, f.len * 0.9, "#ff6a2a", 0.5 * f.hot);
  drawSmallPrism({ x: f.x, y: f.y, angle: f.a, lx, ly, outline: leafOutline(f.len, 8.5), z0: f.z - 2.5, z1: f.z }, f.hot > 0.5 ? { top: "#ff7a34", side: "#a83a18" } : basalt);
  if (f.hot <= 0.1) return;
  const before = ctx.globalAlpha; // the molten middle
  ctx.globalAlpha = before * f.hot;
  const at = (u, v) => [f.x + lx + Math.cos(f.a) * u - Math.sin(f.a) * v, Y(f.y + Math.sin(f.a) * u + Math.cos(f.a) * v, f.z) + ly];
  blob(ctx, [at(f.len * 0.42, 0), at(0, 2.2), at(-f.len * 0.45, 1.5), at(-f.len * 0.45, -1.5), at(0, -2.2)], f.i % 2 ? "#ffd27a" : "#fff0c4");
  ctx.globalAlpha = before;
}
function drawThrownFeather(p) {
  const f = p.feather, left = Math.max(0, 1 - (p.dist - p.start) / 80), to = Math.atan2(p.dy, p.dx);
  const x = p.x + f.x * left, y = p.y + f.y * left;
  drawGlow(x, Y(y), 24, "#ff6a2a", 0.25);
  paintFeather({ x, y, a: to + angleGap(f.a, to) * left, len: f.len, z: shot.height + (f.z - shot.height) * left, i: f.i, hot: 1 });
}
function boulderAt(e, i, t = e) {
  const a = turning() * 1.3 + i * Math.PI * 2 / partList.colossus.boulders.count, r = (classOf(e).size || 34) * 0.5 + 30;
  return { x: t.x + Math.cos(a) * r, y: t.y + Math.sin(a) * r };
}
// A large rock with veins of light, in as many turns as the small ones (rockArt in elements.js)
const boulderArt = (turn) => artOf("boulder" + turn, 32, 32, (g) => {
  const corners = [14, 11.6, 13.4, 11.2, 14, 12.6, 11.4, 13.2], n = corners.length;
  const at = (i, f = 1) => { const a = (i / n + turn / ROCK_TURNS) * Math.PI * 2; return [Math.cos(a) * corners[i % n] * f, Math.sin(a) * corners[i % n] * f]; };
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) / n + turn / ROCK_TURNS) * Math.PI * 2, light = 0.5 - 0.5 * Math.cos(a - Math.PI / 4);
    blob(g, [at(i), at(i + 1), [0, 0]], shade("#8a6242", 0.5 + 0.8 * light));
  }
  blob(g, Array.from({ length: n }, (_, i) => at(i, 0.56)), "#c89f74");
  g.strokeStyle = "#ffcf7a";
  g.lineWidth = 1.5;
  for (const i of [0, 3, 6]) { g.beginPath(); g.moveTo(...at(i, 0.94)); g.lineTo(...at(i + 0.6 | 0, 0.6)); g.lineTo(...at(i + 1, 0.3)); g.stroke(); }
});
function paintBoulder(x, y, z, size, turn, strength = 1) {
  const step = ((Math.floor(turn * ROCK_TURNS) % ROCK_TURNS) + ROCK_TURNS) % ROCK_TURNS, before = ctx.globalAlpha;
  ctx.globalAlpha = before * 0.3;
  ctx.fillStyle = "#000000";
  ctx.beginPath(); ctx.ellipse(x + 5, Y(y) + 3, size * 0.42, size * 0.42 * TILT, 0, 0, 7); ctx.fill();
  ctx.globalAlpha = before;
  if (strength > 0.95) drawGlow(x, Y(y, z), size * 0.8, "#d29a5a", 0.35);
  ctx.drawImage(boulderArt(step), x - size / 2, Y(y, z) - size / 2, size, size);
}
function drawThrownBoulder(p) {
  const far = p.dist - p.start, left = Math.max(0, 1 - far / 90), x = p.x + p.slip[0] * left, y = p.y + p.slip[1] * left;
  drawGlow(x, Y(y), 26, "#c08a52", 0.3);
  paintBoulder(x, y, shot.height, 27, time * 3);
  if (Math.random() < 0.35) addParticle({ x: x - p.dx * 10, y: y - p.dy * 10, z: shot.height, vx: spread(20), vy: spread(20), vz: 10, color: elementLook.earth.bits[Math.random() < 0.5 ? 0 : 1], size: 4, life: 0.35, gravity: 300 });
}
