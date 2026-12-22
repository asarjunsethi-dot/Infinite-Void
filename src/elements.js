// The third evolution, at level 40: fire, water, earth or air. The same four for every class.
// An element puts an aura around the tank and gives one strong attack on a key of its own. The aura is
// dim while the attack recharges, so everyone can see whether it is ready.
//
// As with parts, every game plays the same attack, and each player applies what reaches them. The
// numbers are in partList (parts.js).

const castKinds = [null, "flame", "water", "earth", "air"]; // the k of a cast message
const elementGlow = { flame: "#ff7a3a", water: "#4fb4ff", earth: "#d29a5a", air: "#d8f5ee" };
const elementOf = (e) => classOf(e).parts?.find((id) => partList[id].cast) || null;
const casts = []; // { e, owner, id, x, y, a, at, damage, done: target -> time of last hit, hits: target -> how many }

// 1 just used, 0 ready. Anyone's: castAt is when we saw them use it
const castWait = (e) => {
  const id = elementOf(e);
  return id ? Math.max(0, 1 - (time - (e.castAt ?? -99)) / partList[id].cast.wait) : 0;
};

function castElement() {
  const id = elementOf(player);
  if (phase !== "play" || player.dead || !id || castWait(player) > 0) return;
  player.lastActive = player.lastShot = time; // an attack like any other: it reveals, and ends the arrival shield
  player.shieldUntil = Math.min(player.shieldUntil, time);
  if (id === "air") player.windUntil = time + partList.air.cast.gustTime;
  const damage = partList[id].cast.damage * powerGain();
  net.send("cast", { id: net.id, k: castKinds.indexOf(id), x: Math.round(player.x), y: Math.round(player.y), a: +player.angle.toFixed(3), m: +damage.toFixed(2) });
  startCast(player, net.id, id, player.x, player.y, player.angle, damage);
  effects.shake = Math.max(effects.shake, 4);
  sendStateNow();
}

function receiveCast(r, d) {
  const id = castKinds[d.k];
  if (!id || elementOf(r) !== id || ![d.x, d.y, d.a].every(Number.isFinite)) return;
  if (castWait(r) > 0.25 || Math.hypot(d.x - r.x, d.y - r.y) > 250) return; // too soon, or from somewhere else
  r.hidden = false;
  const { damage } = partList[id].cast;
  startCast(r, r.id, id, d.x, d.y, d.a, limited(d.m, damage, damage * mostGain("damage")));
}

function startCast(e, owner, id, x, y, a, damage) {
  e.castAt = time;
  casts.push({ e, owner, id, x, y, a, at: time, damage, done: new Map(), hits: new Map() });
  ring(x, y, elementGlow[id], 90, 0.5);
  if (e === player) playSound(id); else playSound(id, x, y);
}

// Where an attack is by now
const castFront = (c) => partList[c.id].cast.speed * (time - c.at);
const castCenter = (c) => { const f = castFront(c); return [c.x + Math.cos(c.a) * f, c.y + Math.sin(c.a) * f]; };
const flameReach = (c) => partList.flame.cast.size * (1 - (1 - Math.min(1, (time - c.at) / partList.flame.cast.life)) ** 2);
const castOver = (c) => {
  const k = partList[c.id].cast;
  return k.life ? time - c.at > k.life : castFront(c) > k.range;
};

// The burst of rock at the far end of a crack, and the fire left on the floor
const bursting = (c) => { const k = partList[c.id].cast, t = time - c.at - k.range / k.speed; return c.id === "earth" && t > -0.05 && t < 0.25; };
const burning = (c) => c.id === "flame" && castOver(c) && time - c.at < partList.flame.cast.life + partList.flame.cast.floor.last;
const castEnd = (c) => { const k = partList[c.id].cast; return [c.x + Math.cos(c.a) * k.range, c.y + Math.sin(c.a) * k.range]; };
const castTail = (c) => (c.id === "flame" ? partList.flame.cast.floor.last + 0.4 : 1.4); // seconds something is still seen

// Extra speed after calling a whirlwind
const windOf = (e) => (time < e.windUntil ? partList.air.cast.gust : 1);

// True when the attack touches this target right now
function castTouches(c, e) {
  const k = partList[c.id].cast, r = e.radius || combat.radius;
  if (c.id === "flame") return Math.hypot(e.x - c.x, e.y - c.y) < flameReach(c) + r;
  if (c.id === "air") { const [x, y] = castCenter(c); return Math.hypot(e.x - x, e.y - y) < k.core + r; }
  if (bursting(c)) { const [x, y] = castEnd(c); if (Math.hypot(e.x - x, e.y - y) < k.burst + r) return true; }
  if (castOver(c)) return false;
  const dx = e.x - c.x, dy = e.y - c.y, cos = Math.cos(c.a), sin = Math.sin(c.a);
  return Math.abs(dx * cos + dy * sin - castFront(c)) < k.deep + r && Math.abs(dy * cos - dx * sin) < k.wide / 2 + r;
}

const castBlocked = (c, e) => (e === player ? safeFrom(c.owner) : e.shield || (c.e.rookie && foeLike(e)));
const foeLike = (e) => !e.kind && !e.npc; // a player
const FLAME = "#ff9a4a";

function castHits(c, e) {
  const k = partList[c.id].cast, mine = c.owner === net.id, foe = !e.kind;
  c.done.set(e, time);
  c.hits.set(e, (c.hits.get(e) || 0) + 1);
  const [cx, cy] = c.id === "air" ? castCenter(c) : [c.x, c.y];
  const d = Math.hypot(e.x - cx, e.y - cy) || 1;
  const straight = c.id === "water" || c.id === "earth";
  const dx = straight ? Math.cos(c.a) : (e.x - cx) / d, dy = straight ? Math.sin(c.a) : (e.y - cy) / d;
  const safe = castBlocked(c, e);
  if (e === player) hurtLocal(c.owner, dx, dy, c.damage);
  else if (mine) strike(e, c.damage, dx, dy);
  else if (foe && !safe) e.flash = 1;
  if (safe || e.dead) return;
  if (k.burn) poison(e, c.owner, k.burn * c.damage / k.damage, FLAME, k.time);
  if (k.hold && foe) { e.heldUntil = time + k.hold; if (e === player) player.vx = player.vy = 0; }
  if (k.push && (e === player || e.npc)) { e.shoveX = dx * k.push; e.shoveY = dy * k.push; }
  if (k.chill && foe) chill(e, k.chill);
}

function updateCasts(dt) {
  for (let i = casts.length - 1; i >= 0; i--) {
    const c = casts[i], k = partList[c.id].cast;
    if (time - c.at > (k.life || k.range / k.speed) + castTail(c)) { casts.splice(i, 1); continue; } // what is left on the floor fades out
    if (castOver(c) && !bursting(c) && !burning(c)) continue;
    const targets = everyone().filter((e) => !e.dead && (e === player ? net.id : e.id) !== c.owner);
    if (c.owner === net.id) for (const s of shapes) if (standing(s) && Math.hypot(s.x - c.x, s.y - c.y) < 750) targets.push(s);
    if (burning(c)) {
      const { every, damage } = k.floor;
      for (const e of targets) {
        if (time - (c.done.get(e) ?? -9) < every || castBlocked(c, e) || Math.hypot(e.x - c.x, e.y - c.y) > k.size) continue;
        c.done.set(e, time);
        poison(e, c.owner, damage * c.damage / k.damage, FLAME, 0.5);
      }
      if (Math.random() < 26 * dt) {
        const a = Math.random() * 7, far = Math.sqrt(Math.random()) * k.size;
        addParticle({ x: c.x + Math.cos(a) * far, y: c.y + Math.sin(a) * far, z: 6, vz: 60, vx: spread(20), color: "#ffb35a", size: 4, life: 0.8, gravity: -30, alpha: 0.8 });
      }
      continue;
    }
    if (bursting(c) && !c.burst) {
      c.burst = true;
      const [x, y] = castEnd(c);
      ring(x, y, "#e6b877", k.burst + 20, 0.5);
      playSound("boom", x, y);
      for (let i = 0; i < 16; i++) addParticle({ x: x + spread(40), y: y + spread(40), z: 10, vx: spread(200), vy: spread(200), vz: 120 + Math.random() * 180, color: i % 2 ? "#a87b4a" : "#6d4c2c", size: 5 + Math.random() * 6, life: 0.8 });
    }
    for (const e of targets) {
      const last = c.done.get(e);
      if (last !== undefined && !(k.every && time - last >= k.every && c.hits.get(e) < k.most)) continue;
      if (castTouches(c, e)) castHits(c, e);
    }
    const [x, y] = castCenterOf(c);
    if (Math.random() < 40 * dt) {
      const side = spread((k.wide || k.core || 0) / 2);
      if (c.id === "water") addParticle({ x: x - Math.sin(c.a) * side, y: y + Math.cos(c.a) * side, z: 26, vx: Math.cos(c.a) * 160, vy: Math.sin(c.a) * 160, vz: 70, color: "#d5f0ff", size: 5, life: 0.5 });
      if (c.id === "earth") addParticle({ x: x + spread(24), y: y + spread(24), z: 6, vx: spread(90), vy: spread(90), vz: 140, color: "#a87b4a", size: 6, life: 0.6 });
      if (c.id === "air") addParticle({ x: x + spread(60), y: y + spread(60), z: 4, vx: spread(60), vy: spread(60), vz: 110, color: "#d8f5ee", size: 4, life: 0.6, gravity: -40, alpha: 0.7 });
    }
  }
}
const castCenterOf = (c) => (c.id === "flame" ? [c.x, c.y] : castCenter(c));

const heldNow = (e) => time < e.heldUntil;
// Waves shove, whirlwinds pull. For you (called by updatePlayer, before walls and collisions) and, at the
// host, for every bot
function applyElements(dt) {
  if (player.dead) { player.shoveX = player.shoveY = 0; return; }
  sweep(player, dt);
}
function sweep(e, dt) {
  e.x += (e.shoveX || 0) * dt;
  e.y += (e.shoveY || 0) * dt;
  const ease = Math.exp(-3.5 * dt);
  e.shoveX = (e.shoveX || 0) * ease;
  e.shoveY = (e.shoveY || 0) * ease;
  const { reach, pull } = partList.air.cast;
  for (const c of casts) {
    if (c.id !== "air" || c.e === e || castOver(c) || castBlocked(c, e)) continue;
    const [x, y] = castCenter(c), dx = x - e.x, dy = y - e.y, d = Math.hypot(dx, dy);
    if (d > reach || d < 6) continue;
    e.x += dx / d * Math.min(d, pull * dt);
    e.y += dy / d * Math.min(d, pull * dt);
  }
}

// ---------- Drawing ----------
// One flame, standing on the floor at (x, y): a pointed drop with a bright heart
function drawTongue(x, y, wide, high, outer, inner, alpha = 1) {
  const before = ctx.globalAlpha;
  for (const [w, h, color] of [[wide, high, outer], [wide * 0.5, high * 0.58, inner]]) {
    ctx.globalAlpha = before * alpha;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x, y - h);
    ctx.quadraticCurveTo(x + w * 0.75, y - h * 0.3, x + w * 0.45, y);
    ctx.quadraticCurveTo(x, y + w * 0.3, x - w * 0.45, y);
    ctx.quadraticCurveTo(x - w * 0.75, y - h * 0.3, x, y - h);
    ctx.fill();
  }
  ctx.globalAlpha = before;
}

// A ribbon circling a tank: thin at its tail, wide at its head. height: angle -> how high it runs.
// Only the half behind (back) or in front of the tank is painted
function ribbon(x, y, r, head, long, wide, color, height, back) {
  const n = 9, point = (a) => [x + Math.cos(a) * r, Y(y + Math.sin(a) * r, height(a))];
  ctx.strokeStyle = color;
  ctx.lineCap = "round";
  const before = ctx.globalAlpha;
  for (let i = 0; i < n; i++) {
    const a = head - long * (1 - i / n), b = a + long / n;
    if (Math.sin((a + b) / 2) < 0 !== back) continue;
    const part = (i + 1) / n;
    ctx.globalAlpha = before * part;
    ctx.lineWidth = Math.max(0.8, wide * part);
    ctx.beginPath();
    ctx.moveTo(...point(a));
    ctx.lineTo(...point(b));
    ctx.stroke();
  }
  ctx.globalAlpha = before;
}

// The aura: a sign on the floor, and the element itself moving around the tank. Dim while it recharges.
// back: the half behind the tank, painted before it; the other half is painted after it
function paintAura(p, x, y, back) {
  const id = elementOf(p);
  if (!id) return;
  const glow = elementGlow[id], power = 1 - 0.75 * castWait(p), before = ctx.globalAlpha, R = 39;
  const now = calmMotion.matches ? 0.4 : time;
  if (back) {
    drawGlow(x, Y(y), 66 + 4 * Math.sin(now * 3), glow, 0.42 * power);
    ctx.strokeStyle = glow;
    for (const [r, wide, alpha, turn, dash] of [[R + 5, 1.6, 0.75, 0.5, [26, 14.8]], [R - 4, 1, 0.4, -0.7, [5, 7]]]) {
      ctx.globalAlpha = before * alpha * power;
      ctx.lineWidth = wide;
      ctx.setLineDash(dash);
      ctx.lineDashOffset = now * turn * 40;
      ctx.beginPath();
      ctx.ellipse(x, Y(y), r, r * TILT, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.setLineDash([]);
  }
  ctx.globalAlpha = before * (0.3 + 0.7 * power);
  const around = (count, spin, draw) => {
    for (let i = 0; i < count; i++) {
      const a = now * spin + i * Math.PI * 2 / count;
      if (Math.sin(a) < 0 === back) draw(x + Math.cos(a) * R, y + Math.sin(a) * R, i, a);
    }
  };
  if (id === "flame") {
    // Flames of uneven height that lean away from the way they turn, and embers that rise
    around(11, 1.1, (px, py, i) => {
      const high = (13 + 7 * Math.abs(Math.sin(now * 5 + i * 1.9))) * (0.45 + 0.55 * power);
      drawTongue(px, Y(py) + 2, 11, high, i % 2 ? "#ff5a1f" : "#ff7d2e", "#ffe08a", 0.92);
    });
    around(5, 0.8, (px, py, i) => {
      const up = (now * 0.9 + i * 0.37) % 1;
      drawGlow(px, Y(py, 10 + up * 34), 5 * (1 - up), "#ffc46b", power * (1 - up));
    });
  }
  if (id === "water") {
    for (const [turn, z, color] of [[0, 12, "#4fb4ff"], [Math.PI, 16, "#a9dcff"]]) {
      ribbon(x, y, R, now * 2.2 + turn, 2.3, 7, color, (a) => z + 5 * Math.sin(a * 2 + now * 3 + turn), back);
      const a = now * 2.2 + turn, hx = x + Math.cos(a) * R, hy = Y(y + Math.sin(a) * R, z + 5 * Math.sin(a * 2 + now * 3 + turn));
      if (Math.sin(a) < 0 !== back) continue;
      drawGlow(hx, hy, 13, "#7fcbff", 0.6 * power);
      ctx.fillStyle = "#eaf8ff";
      ctx.beginPath(); ctx.arc(hx - 1, hy - 1, 2.6, 0, 7); ctx.fill();
    }
  }
  if (id === "earth") around(5, 0.7, (px, py, i, a) => {
    const lift = (4 + 3 * Math.sin(now * 2 + i * 1.7)) * power, size = 9 + (i * 5 % 4);
    drawFootprint(px, py, a, [[-size / 2, -size / 2], [size / 2, -size / 2], [size / 2, size / 2], [-size / 2, size / 2]]);
    if (i % 2) drawSpike(px, py - lift / TILT, size, 17);
    else drawBox({ x: px, y: py, angle: a * 1.6, len: size, wide: size - 1, z0: 3 + lift, z1: 3 + lift + size * 0.8, lx: 0, ly: 0, round: 2 }, { top: "#d3a873", side: "#7d5a36" });
    if (power > 0.9) drawGlow(px, Y(py, 5 + lift), 12, "#ffbf6b", 0.35);
  });
  if (id === "air") {
    for (const [turn, z, r, wide] of [[0, 5, R + 3, 3.4], [2.1, 14, R - 3, 2.8], [4.2, 23, R - 9, 2.2]]) {
      ribbon(x, y, r, now * 4.4 + turn, 2.1, wide, "#e2fbf4", (a) => z + 4 * Math.sin(a + now * 2), back);
    }
  }
  ctx.globalAlpha = before;
}

// Stone around the wheels of a tank that is held
function paintHeld(p, x, y) {
  if (!heldNow(p)) return;
  for (let i = 0; i < 5; i++) {
    const a = 0.35 + i * 0.61;
    drawSpike(x + Math.cos(a) * 27, y + Math.sin(a) * 27, 13, 15);
  }
}

// A stone spike: a lit half and a dark half
function drawSpike(x, y, wide, high) {
  const low = Y(y), top = low - high;
  fillPoly([[x - wide / 2, low], [x - wide * 0.05, low + wide * 0.22], [x + wide * 0.08, top]], "#c79a66", 1.5);
  fillPoly([[x - wide * 0.05, low + wide * 0.22], [x + wide / 2, low], [x + wide * 0.08, top]], "#77532f", 1.5);
}

// On the floor, below everything that stands
function drawCastFloors() {
  for (const c of casts) {
    const t = time - c.at, k = partList[c.id].cast, over = castOver(c);
    const [x, y] = castCenterOf(c);
    if (!nearCamera(x, y, 700)) continue;
    if (c.id === "flame") {
      const r = flameReach(c), left = Math.max(0, Math.min(1, (k.life + k.floor.last + 0.4 - t) * 1.6));
      ctx.globalAlpha = 0.4 * left;
      ctx.fillStyle = "#1a0d08"; // scorched
      ctx.beginPath(); ctx.ellipse(c.x, Y(c.y), r, r * TILT, 0, 0, 7); ctx.fill();
      ctx.globalAlpha = 1;
      drawGlow(c.x, Y(c.y), r * 1.15, "#ff7a3a", (0.34 + 0.05 * Math.sin(time * 9)) * left);
    } else if (c.id === "water" || c.id === "earth") {
      // The path it took, fading from the start
      const f = Math.min(castFront(c), k.range), left = over ? Math.max(0, 1 - (t - k.range / k.speed) / 1.2) : 1;
      const cos = Math.cos(c.a), sin = Math.sin(c.a), at = (u, v) => [c.x + u * cos - v * sin, Y(c.y + u * sin + v * cos)];
      const g = ctx.createLinearGradient(...at(0, 0), ...at(Math.max(1, f), 0));
      const color = c.id === "water" ? "79, 180, 255" : "60, 40, 24";
      g.addColorStop(0, `rgba(${color}, 0)`);
      g.addColorStop(1, `rgba(${color}, ${(c.id === "water" ? 0.35 : 0.6) * left})`);
      ctx.fillStyle = g;
      ctx.beginPath();
      for (const [u, v] of [[0, -k.wide * 0.35], [f, -k.wide / 2], [f, k.wide / 2], [0, k.wide * 0.35]]) ctx.lineTo(...at(u, v));
      ctx.fill();
      if (c.id === "earth" && left > 0) {
        // The crack itself, still glowing deep down
        for (const [color, wide] of [["#140c06", 9], ["#ffb35a", 2.5]]) {
          ctx.strokeStyle = color;
          ctx.globalAlpha = left * (color[1] === "1" ? 0.9 : 0.75);
          ctx.lineWidth = wide;
          ctx.lineJoin = "round";
          ctx.beginPath();
          for (let u = 0, i = 0; u <= f; u += 22, i++) ctx.lineTo(...at(u, [0, 8, -6, 10, -9, 4][i % 6]));
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }
    } else if (!over) {
      // Dust drawn inward along the floor
      ctx.lineCap = "round";
      for (let i = 0; i < 9; i++) {
        const part = (time * 0.9 + i / 9) % 1, a = i * 2.4 - time * 1.5 - part * 2, r = k.reach * (1 - part * 0.8);
        ctx.strokeStyle = `rgba(216, 245, 238, ${(0.4 * Math.sin(Math.PI * part)).toFixed(3)})`;
        ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.ellipse(x, Y(y), r, r * TILT, 0, a, a + 0.55); ctx.stroke();
      }
      ctx.strokeStyle = "rgba(216, 245, 238, 0.22)";
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(x, Y(y), k.reach, k.reach * TILT, 0, 0, 7); ctx.stroke();
      drawGlow(x, Y(y), 90, "#d8f5ee", 0.35);
    }
  }
}

// The pieces that stand up, sorted together with the tanks
function castItems(items) {
  for (const c of casts) {
    const t = time - c.at, k = partList[c.id].cast, over = castOver(c);
    const [cx, cy] = castCenterOf(c), cos = Math.cos(c.a), sin = Math.sin(c.a);
    if (!nearCamera(cx, cy, 700)) continue;
    if (c.id === "flame" && !over) {
      const r = flameReach(c), left = 1 - 0.6 * t / k.life;
      for (let i = 0; i < 44; i++) {
        const a = i * Math.PI * 2 / 44, x = c.x + Math.cos(a) * r, y = c.y + Math.sin(a) * r;
        items.push({ y, draw: () => drawTongue(x, Y(y), 28, (50 + 14 * Math.sin(time * 30 + i * 2.3)) * left, "#ff5a1f", "#ffd36b", 0.9) });
      }
    }
    if (burning(c)) {
      const left = Math.min(1, (k.life + k.floor.last - t) * 2);
      for (let i = 1; i < 30; i++) {
        const a = i * 2.39996, far = Math.sqrt(i / 30) * k.size * 0.95, x = c.x + Math.cos(a) * far, y = c.y + Math.sin(a) * far;
        const high = (17 + 9 * Math.sin(time * 11 + i * 2.3)) * left;
        items.push({ y, draw: () => drawTongue(x, Y(y), 17, high, i % 3 ? "#ff5a1f" : "#ff8a35", "#ffd98a", 0.85) });
      }
    }
    if (c.id === "water" && !over) {
      // A bowed wall of water, highest in the middle, with foam along the top
      const end = Math.min(1, (k.range - castFront(c)) / 90), grow = Math.min(1, t * 6) * end;
      for (let i = -5; i <= 5; i++) {
        const v = i / 5.5 * k.wide / 2, u = -24 * (i / 5) ** 2, x = cx + u * cos - v * sin, y = cy + u * sin + v * cos;
        const high = Math.max(1, (42 - 20 * (i / 5) ** 2 + 4 * Math.sin(time * 12 + i)) * grow);
        items.push({ y, draw: () => {
          ctx.globalAlpha = 0.85;
          drawBox({ x, y, angle: c.a, len: 22, wide: k.wide / 10.4, z0: 0, z1: high, lx: 0, ly: 0, round: 3 }, { top: "#a5dcff", side: "#2f86d6" });
          drawBox({ x: x + cos * 9, y: y + sin * 9, angle: c.a, len: 12, wide: k.wide / 10.4, z0: high * 0.75, z1: high + 4, lx: 0, ly: 0, round: 3 }, { top: "#f4fbff", side: "#b9e2ff" });
          ctx.globalAlpha = 1;
        } });
      }
    }
    if (c.id === "earth") {
      for (let i = 0; i * 32 < k.range - 20; i++) {
        const u = 40 + i * 32, age = t - u / k.speed;
        if (age < 0) break;
        const high = Math.min(1, age * 14) * Math.max(0, Math.min(1, (1.1 - age) * 4));
        if (high <= 0) continue;
        for (const [v, size] of [[(i % 2 ? 1 : -1) * 9, 1], [(i % 2 ? -1 : 1) * 24, 0.6]]) {
          const x = c.x + u * cos - v * sin, y = c.y + u * sin + v * cos;
          items.push({ y, draw: () => drawSpike(x, y, 30 * size, 52 * size * high) });
        }
      }
    }
    if (c.id === "earth") {
      // The burst at the end: a crown of tall rocks
      const age = t - k.range / k.speed, high = Math.min(1, age * 12) * Math.max(0, Math.min(1, (1 - age) * 4));
      if (age > 0 && high > 0) for (let i = 0; i < 9; i++) {
        const [ex, ey] = castEnd(c), a = i * 2.39996, far = Math.sqrt(i / 9) * k.burst * 0.85, x = ex + Math.cos(a) * far, y = ey + Math.sin(a) * far;
        items.push({ y, draw: () => drawSpike(x, y, 34 - far * 0.12, (78 - far * 0.5) * high) });
      }
    }
    if (c.id === "air" && !over) items.push({ y: cy, draw: () => drawWhirlwind(cx, cy, Math.min(1, t * 4, (k.life - t) * 3)) });
  }
}

function drawWhirlwind(x, y, power) {
  ctx.lineCap = "round";
  drawGlow(x, Y(y), 100 * power, "#d8f5ee", 0.4);
  for (let i = 0; i < 12; i++) {
    const z = i * 10 * power, r = (13 + i * 5.6) * power, sway = Math.sin(time * 3 + i * 0.45) * i * 1.1;
    // A dark band first, so the light ones have a body to stand on
    ctx.strokeStyle = `rgba(92, 128, 130, ${(0.2 * power).toFixed(3)})`;
    ctx.lineWidth = 11;
    ctx.beginPath(); ctx.ellipse(x + sway, Y(y, z), r, r * 0.42, 0, 0, 7); ctx.stroke();
    for (const far of [0, 2.1, 4.2]) {
      const a = time * (10 - i * 0.5) + i * 0.8 + far;
      ctx.strokeStyle = `rgba(232, 252, 247, ${((0.3 + 0.08 * (i % 3)) * power).toFixed(3)})`;
      ctx.lineWidth = 3.5 + i * 0.45;
      ctx.beginPath();
      ctx.ellipse(x + sway, Y(y, z), r, r * 0.42, 0, a, a + 1.5);
      ctx.stroke();
    }
  }
  // Rubble carried around
  for (let i = 0; i < 7; i++) {
    const a = time * (5 + i % 3) + i * 0.9, z = 12 + (i * 17 % 90), r = (24 + z * 0.55) * power;
    ctx.fillStyle = i % 2 ? "#aab4c0" : "#6d7684";
    const s = 4 + i % 3;
    ctx.fillRect(x + Math.cos(a) * r, Y(y, z * power) + Math.sin(a) * r * 0.42, s, s);
  }
}
