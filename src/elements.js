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

// True when the attack touches this target right now
function castTouches(c, e) {
  const k = partList[c.id].cast, r = e.radius || combat.radius;
  if (c.id === "flame") return Math.hypot(e.x - c.x, e.y - c.y) < flameReach(c) + r;
  if (c.id === "air") { const [x, y] = castCenter(c); return Math.hypot(e.x - x, e.y - y) < k.core + r; }
  const dx = e.x - c.x, dy = e.y - c.y, cos = Math.cos(c.a), sin = Math.sin(c.a);
  return Math.abs(dx * cos + dy * sin - castFront(c)) < k.deep + r && Math.abs(dy * cos - dx * sin) < k.wide / 2 + r;
}

function castHits(c, e) {
  const k = partList[c.id].cast, mine = c.owner === net.id, foe = !e.kind;
  c.done.set(e, time);
  c.hits.set(e, (c.hits.get(e) || 0) + 1);
  const [cx, cy] = c.id === "air" ? castCenter(c) : [c.x, c.y];
  const d = Math.hypot(e.x - cx, e.y - cy) || 1;
  const straight = c.id === "water" || c.id === "earth";
  const dx = straight ? Math.cos(c.a) : (e.x - cx) / d, dy = straight ? Math.sin(c.a) : (e.y - cy) / d;
  const safe = e === player ? time < player.shieldUntil : e.shield;
  if (e === player) hurtLocal(c.owner, dx, dy, c.damage);
  else if (mine) strike(e, c.damage, dx, dy);
  else if (foe && !safe) e.flash = 1;
  if (safe || e.dead) return;
  if (k.burn) poison(e, c.owner, k.burn * c.damage / k.damage, BURN, k.time);
  if (k.hold && foe) { e.heldUntil = time + k.hold; if (e === player) player.vx = player.vy = 0; }
  if (k.push && e === player) { player.shoveX = dx * k.push; player.shoveY = dy * k.push; }
}

function updateCasts(dt) {
  for (let i = casts.length - 1; i >= 0; i--) {
    const c = casts[i], k = partList[c.id].cast;
    if (time - c.at > (k.life || k.range / k.speed) + 1.2) { casts.splice(i, 1); continue; } // what is left on the floor fades out
    if (castOver(c)) continue;
    const targets = [player, ...net.remotes.values()].filter((e) => !e.dead && (e === player ? net.id : e.id) !== c.owner);
    if (c.owner === net.id) for (const s of shapes) if (standing(s) && Math.hypot(s.x - c.x, s.y - c.y) < 750) targets.push(s);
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
// Waves shove you, whirlwinds pull you. Called by updatePlayer, before walls and collisions
function applyElements(dt) {
  if (player.dead) { player.shoveX = player.shoveY = 0; return; }
  player.x += (player.shoveX || 0) * dt;
  player.y += (player.shoveY || 0) * dt;
  const ease = Math.exp(-3.5 * dt);
  player.shoveX = (player.shoveX || 0) * ease;
  player.shoveY = (player.shoveY || 0) * ease;
  if (time < player.shieldUntil) return;
  const { reach, pull } = partList.air.cast;
  for (const c of casts) {
    if (c.id !== "air" || c.owner === net.id || castOver(c)) continue;
    const [x, y] = castCenter(c), dx = x - player.x, dy = y - player.y, d = Math.hypot(dx, dy);
    if (d > reach || d < 6) continue;
    player.x += dx / d * Math.min(d, pull * dt);
    player.y += dy / d * Math.min(d, pull * dt);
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

// The aura: a light on the floor and four pieces of the element circling the tank.
// back: the half behind the tank, painted before it; the other half is painted after it
function paintAura(p, x, y, back) {
  const id = elementOf(p);
  if (!id) return;
  const glow = elementGlow[id], power = 1 - 0.7 * castWait(p), before = ctx.globalAlpha;
  const spin = calmMotion.matches ? 0.4 : time * (id === "air" ? 3.2 : id === "earth" ? 0.9 : 1.5);
  if (back) {
    drawGlow(x, Y(y), 58, glow, 0.4 * power);
    ctx.globalAlpha = before * 0.7 * power;
    ctx.strokeStyle = glow;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(x, Y(y), 40, 40 * TILT, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = before * (0.35 + 0.65 * power);
  const count = id === "flame" ? 7 : id === "air" ? 3 : 4;
  for (let i = 0; i < count; i++) {
    const a = spin + i * Math.PI * 2 / count, behind = Math.sin(a) < 0;
    if (behind !== back) continue;
    const px = x + Math.cos(a) * 40, py = y + Math.sin(a) * 40, bob = 3 * Math.sin(time * 4 + i * 2);
    if (id === "flame") drawTongue(px, Y(py), 10, (15 + 4 * bob / 3) * (0.5 + 0.5 * power), "#ff6a2a", "#ffe08a");
    if (id === "water") {
      drawGlow(px, Y(py, 13 + bob), 11, glow, 0.6 * power);
      ctx.fillStyle = "#4fb4ff";
      ctx.beginPath(); ctx.arc(px, Y(py, 13 + bob), 5, 0, 7); ctx.fill();
      ctx.fillStyle = "#e4f6ff";
      ctx.beginPath(); ctx.arc(px - 1.6, Y(py, 15 + bob), 1.7, 0, 7); ctx.fill();
    }
    if (id === "earth") drawBox({ x: px, y: py, angle: a * 2, len: 9, wide: 8, z0: 5 + bob, z1: 13 + bob, lx: 0, ly: 0, round: 2 }, { top: "#c79a66", side: "#7d5a36" });
    if (id === "air") {
      ctx.strokeStyle = glow;
      ctx.lineCap = "round";
      for (const [z, far, wide] of [[4, 0, 2.5], [14, 0.5, 1.8]]) {
        ctx.lineWidth = wide;
        ctx.beginPath();
        // Kept to its own half, so it passes behind and in front of the tank
        const from = Math.max(a + far, back ? Math.ceil(a / Math.PI - 1) * Math.PI : a + far);
        ctx.ellipse(x, Y(y, z), 40, 40 * TILT, 0, from, from + 0.9);
        ctx.stroke();
      }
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
      const r = flameReach(c), left = Math.max(0, 1 - Math.max(0, t - k.life) / 1.2);
      ctx.globalAlpha = 0.4 * left;
      ctx.fillStyle = "#1a0d08"; // scorched
      ctx.beginPath(); ctx.ellipse(c.x, Y(c.y), r, r * TILT, 0, 0, 7); ctx.fill();
      ctx.globalAlpha = 1;
      drawGlow(c.x, Y(c.y), r * 1.15, "#ff7a3a", 0.5 * left);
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
    } else if (!over) {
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
    if (c.id === "air" && !over) items.push({ y: cy, draw: () => drawWhirlwind(cx, cy, Math.min(1, t * 4, (k.life - t) * 3)) });
  }
}

function drawWhirlwind(x, y, power) {
  ctx.lineCap = "round";
  for (let i = 0; i < 9; i++) {
    const z = i * 11 * power, r = (12 + i * 6.5) * power, sway = Math.sin(time * 3 + i * 0.5) * i * 0.9;
    for (const far of [0, 2.1, 4.2]) {
      const a = time * (9 - i * 0.5) + i * 0.8 + far;
      ctx.strokeStyle = `rgba(228, 248, 243, ${((0.28 + 0.07 * (i % 3)) * power).toFixed(3)})`;
      ctx.lineWidth = 5 + i * 0.6;
      ctx.beginPath();
      ctx.ellipse(x + sway, Y(y, z), r, r * 0.45, 0, a, a + 1.5);
      ctx.stroke();
    }
  }
}
