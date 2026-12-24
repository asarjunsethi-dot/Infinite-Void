// VOID: core loop, player, arena and rendering.
// Three quarter top down view: world (x, y, z) -> screen (x, y * TILT - z).
const canvas = document.getElementById("game");
let ctx = canvas.getContext("2d", { alpha: false }); // swapped for a moment while a see-through block is drawn

const TILT = 0.8;

const palette = {
  void: "#07080b",
  floor: "#24272f",
  floorLine: "rgba(170, 190, 230, 0.045)",
  floorMark: "rgba(170, 190, 230, 0.16)",
  wallTop: "#454c5b",
  wallRim: "rgba(190, 210, 255, 0.35)",
  wallFront: "#1a1d24",
  wallBand: "#2c313c",
  cliffTop: "#15181e",
  shadow: "rgba(0, 0, 0, 0.35)",
};

const arena = {
  size: 4000,   // playable side length
  wall: 48,     // wall thickness
  height: 56,   // wall height
  tile: 200,    // distance between floor lines
  depth: 320,   // how far the platform edge drops into the void
};
const HALF = arena.size / 2;

const player = {
  x: (Math.random() - 0.5) * 500, y: (Math.random() - 0.5) * 500,
  vx: 0, vy: 0,
  corner: 3,                    // how rounded the corners are drawn
  cls: 0, radius: 20,           // class (see classes.js) and its round hitbox
  dead: true, away: true,       // away: not in the arena yet, on the loading or title screen
  height: 20, deck: 10,         // full height with the turret, and height of the body alone
  bodyAngle: 0,                 // the body turns with movement; angle is where the turret aims
  angle: 0,
  maxSpeed: 320,
  lastActive: -10,   // time of the last move or shot, used for hiding
  inBush: false,
  hidden: false,     // true when standing still inside a bush: enemies will read this later
};
const HIDE_DELAY = 0.45; // seconds of stillness in a bush before the player is hidden

const camera = { x: 0, y: 0 };
let time = 0;
let phase = "loading"; // loading, title or play (see screens.js)

// Every screen shows the same amount of arena, so a big monitor or a phone is no advantage.
// view.w and view.h are measured in world units; view.scale is pixels per unit.
const VIEW_AREA = 1280 * 720;
const view = { w: 1280, h: 720, scale: 1, dpr: 1 };
// Pixels painted per screen pixel. More than 2 cannot be seen. Slow devices get fewer (see keepSmooth).
// A fixed quality from the settings switches that off.
const quality = { now: 1, least: 0.6, frames: 0, sum: 0, before: 0, wait: 0, patience: 900, fixed: { low: 0.6, medium: 0.8, high: 1 } };
function resize() {
  view.dpr = Math.min(2, window.devicePixelRatio || 1) * quality.now;
  const w = Math.round(innerWidth * view.dpr), h = Math.round(innerHeight * view.dpr);
  // Setting even the same size empties the canvas, and phones report many sizes while their bars slide away
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  applyFrost();
}
// A device that needs fewer pixels, or was slow on the blurred title, gets panes without blur (style.css)
const frost = { frames: 0, sum: 0, slow: false };
function applyFrost() {
  document.body.classList.toggle("noFrost", prefs.quality === "auto" ? frost.slow || quality.now < 0.95 : quality.now < 0.7);
}
// The title is where the blur covers the whole screen, so it shows soonest whether a device can afford it
function watchFrost(ms) {
  if (frost.slow || prefs.quality !== "auto" || phase !== "title" || ms > 250) return;
  frost.sum += ms;
  if (++frost.frames < 40) return;
  frost.slow = frost.sum / frost.frames > Math.max(24, 1000 / (prefs.fps || 60) + 8);
  frost.frames = frost.sum = 0;
  if (frost.slow) applyFrost();
}
addEventListener("resize", resize);
// An iPhone tells of a turn before it knows its new size
addEventListener("orientationchange", () => { for (const ms of [100, 500]) setTimeout(resize, ms); });
function applyQuality() {
  Object.assign(quality, { now: quality.fixed[prefs.quality] || 1, frames: 0, sum: 0, before: 0, wait: 0, patience: 900 });
  resize();
}
applyQuality();

// When frames take too long, paint fewer pixels, one step at a time. If a step does not help, the
// cause is something else (a 30 frame screen, battery saving), so it is taken back and tried again
// later, each time after a longer wait.
function keepSmooth(ms) {
  if (prefs.quality !== "auto" || phase !== "play" || ms > 250 || quality.wait-- > 0) return;
  quality.sum += ms;
  // Judge after 90 frames, or after 1.5 seconds on a device that needs help sooner
  if (++quality.frames < 90 && (quality.sum < 1500 || quality.frames < 20)) return;
  const average = quality.sum / quality.frames;
  quality.sum = quality.frames = 0;
  if (quality.before && average > quality.before * 0.92) {
    quality.now += 0.2;
    quality.before = 0;
    quality.wait = quality.patience *= 2;
  } else if (average > Math.max(21, 1000 / (prefs.fps || 60) + 5) && quality.now - 0.2 >= quality.least - 0.01) {
    quality.before = average;
    quality.now -= 0.2;
  } else {
    quality.before = 0;
    return;
  }
  resize();
}

let zoom = 1; // eases, so a new scope widens the view smoothly
function updateView(dt = 0) {
  const goal = player.away ? 1 : classOf(player).zoom;
  zoom = player.away || !dt ? goal : zoom + (goal - zoom) * (1 - Math.exp(-6 * dt));
  // Focusing looks a little wider as well as further
  view.scale = Math.sqrt(innerWidth * innerHeight / VIEW_AREA) * (1 - 0.08 * aim.focus) * zoom;
  view.w = innerWidth / view.scale;
  view.h = innerHeight / view.scale;
}

// Pixels per world unit that stored pictures are painted for. Focusing and a scope change the view a little, but never
// this, or every picture would be painted again each time
const sharpFor = () => view.dpr * Math.sqrt(innerWidth * innerHeight / VIEW_AREA);

// Pictures are painted when first needed. Many in one frame are felt as a hitch, so once this much is spent, whoever
// has something close enough shows that and asks again in the next frame
const painting = { frame: -1, ms: 0, count: 0 };
function mayPaint() {
  if (painting.frame !== frames) Object.assign(painting, { frame: frames, ms: 0, count: 0 });
  return painting.count < 4 && painting.ms < 2;
}
function timed(paint) {
  mayPaint(); // starts the count of a new frame
  const from = performance.now(), result = paint();
  painting.ms += performance.now() - from;
  painting.count++;
  return result;
}

const Y = (y, z = 0) => y * TILT - z;

// The world point under a screen position, at height z above the floor
function screenToWorld(sx, sy, z = 0) {
  return {
    x: (sx - innerWidth / 2) / view.scale + camera.x,
    y: ((sy - innerHeight / 2) / view.scale + z) / TILT + camera.y,
  };
}

function floorRect(x, y, w, h, z = 0) {
  ctx.fillRect(x, Y(y, z), w, h * TILT);
}

function updatePlayer(dt) {
  updateRush(dt);
  const x0 = player.x, y0 = player.y;
  // Speed eases toward what you ask for: quick to start, quicker to turn around, short slide to stop
  const top = player.dead ? 0 : player.maxSpeed * (1 - (1 - aimRules.focusSpeed) * aim.focus) * chillOf(player) * rushSpeed(player) * galeSpeed(player) * tailSpeed(player) * drawSpeed(player) * sprintSpeed(player) * wade(player) * (heldNow(player) ? 0 : 1);
  const [wx, wy] = flightWay() || [input.x * top, input.y * top];
  const moving = !player.dead && (input.x !== 0 || input.y !== 0);
  const turning = wx * player.vx + wy * player.vy < 0;
  const grip = 1 - Math.exp(-(turning ? 22 : moving ? 15 : 11) * dt);
  player.vx += (wx - player.vx) * grip;
  player.vy += (wy - player.vy) * grip;
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  applyMagnets(dt);
  moveWithWind(dt);
  moveWithRecoil(dt);

  // Bump into other players, then keep the round hitbox inside the walls
  resolveCollisions();
  if (!aloft(player)) goRound(player, x0, y0, dt);
  const limit = HALF - player.radius;
  if (player.x < -limit) { player.x = -limit; player.vx = 0; }
  if (player.x > limit)  { player.x = limit;  player.vx = 0; }
  if (player.y < -limit) { player.y = -limit; player.vy = 0; }
  if (player.y > limit)  { player.y = limit;  player.vy = 0; }

  if (moving || Math.hypot(player.vx, player.vy) > 25) player.lastActive = time;

  // Stealth: hidden only while still (no moving, no shooting) inside a bush, or anywhere with a cloak
  player.inBush = isInBush(player.x, player.y);
  player.hidden = time - player.lastActive > (player.inBush ? HIDE_DELAY : cloakDelay(player));
}

// The camera follows the player and leans toward the cursor, much further while focusing
function updateCamera(dt) {
  if (player.away) return; // the title screen moves the camera itself
  const follow = 1 - Math.exp(-9 * dt);
  if (input.touch) {
    thumbLook(dt);
    camera.x += (player.x + thumbs.lookX - camera.x) * follow;
    camera.y += (player.y + thumbs.lookY - camera.y) * follow;
    return;
  }
  const look = player.dead ? 0 : 0.12 + (classOf(player).look / 530) * aim.focus;
  const most = 90 + classOf(player).look * aim.focus;
  const lean = (v) => Math.max(-most, Math.min(most, v * look));
  camera.x += (player.x + lean((mouse.x - innerWidth / 2) / view.scale) - camera.x) * follow;
  camera.y += (player.y + lean((mouse.y - innerHeight / 2) / view.scale / TILT) - camera.y) * follow;
}

// ---------- Arena drawing ----------
function drawVoid() {
  const inside = Math.abs(camera.x) + view.w / 2 < HALF - 20 && (Math.abs(camera.y) + 20) * TILT + view.h / 2 < HALF * TILT;
  if (inside) return; // the floor covers the whole screen
  ctx.fillStyle = palette.void;
  ctx.fillRect(0, 0, innerWidth, innerHeight);
}

function drawCliff() {
  const top = Y(HALF + arena.wall);
  if (top > Y(camera.y) + view.h / 2 + 20) return;
  const g = ctx.createLinearGradient(0, top, 0, top + arena.depth);
  g.addColorStop(0, palette.cliffTop);
  g.addColorStop(1, palette.void);
  ctx.fillStyle = g;
  ctx.fillRect(-HALF - arena.wall, top, arena.size + arena.wall * 2, arena.depth);
}

// Thin floor lines with a small cross where they meet, enough to feel your speed.
function drawTiles() {
  const t = arena.tile, n = arena.size / t;
  const clampTile = (v) => Math.max(0, Math.min(n, v));
  const i0 = clampTile(Math.floor((camera.x - view.w / 2 + HALF) / t));
  const i1 = clampTile(Math.ceil((camera.x + view.w / 2 + HALF) / t));
  const j0 = clampTile(Math.floor((camera.y - view.h / 2 / TILT + HALF) / t));
  const j1 = clampTile(Math.ceil((camera.y + view.h / 2 / TILT + HALF) / t));
  const x0 = i0 * t - HALF, y0 = j0 * t - HALF;
  ctx.fillStyle = palette.floorLine;
  for (let i = i0; i <= i1; i++) ctx.fillRect(i * t - HALF - 0.75, Y(y0), 1.5, (j1 - j0) * t * TILT);
  for (let j = j0; j <= j1; j++) ctx.fillRect(x0, Y(j * t - HALF) - 0.75, (i1 - i0) * t, 1.5);
  ctx.fillStyle = palette.floorMark;
  for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
    const x = i * t - HALF, y = Y(j * t - HALF);
    ctx.fillRect(x - 6, y - 0.75, 12, 1.5);
    ctx.fillRect(x - 0.75, y - 5, 1.5, 10);
  }
}

function drawFloor() {
  ctx.fillStyle = palette.floor;
  floorRect(-HALF, -HALF, arena.size, arena.size);
  drawTiles();

  // Soft contact shadow along the inner edge of the back and side walls
  const s = 60;
  if (Math.abs(camera.x) + view.w / 2 < HALF - s - 20 && Y(camera.y) - view.h / 2 > Y(s - HALF) + 20) return;
  const edges = [
    [0, -HALF, 0, -HALF + s, -HALF, -HALF, arena.size, s],
    [-HALF, 0, -HALF + s, 0, -HALF, -HALF, s, arena.size],
    [HALF, 0, HALF - s, 0, HALF - s, -HALF, s, arena.size],
  ];
  for (const [x0, y0, x1, y1, rx, ry, rw, rh] of edges) {
    if (rx > camera.x + view.w / 2 + 20 || rx + rw < camera.x - view.w / 2 - 20 || Y(ry + rh) < Y(camera.y) - view.h / 2 - 20) continue;
    const g = ctx.createLinearGradient(x0, Y(y0), x1, Y(y1));
    g.addColorStop(0, palette.shadow);
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    floorRect(rx, ry, rw, rh);
  }
}

function wallBlock(x, y, w, d, topAlpha = 1) {
  const h = arena.height;
  ctx.fillStyle = palette.wallFront;
  ctx.fillRect(x, Y(y + d, h), w, h);
  ctx.fillStyle = palette.wallBand;
  ctx.fillRect(x, Y(y + d, h * 0.38), w, 2);
  ctx.globalAlpha = topAlpha;
  ctx.fillStyle = palette.wallTop;
  floorRect(x, y, w, d, h);
  ctx.fillStyle = palette.wallRim;
  ctx.fillRect(x, Y(y + d, h) - 2, w, 2);
  ctx.globalAlpha = 1;
}

function drawBackWalls() {
  const t = arena.wall;
  wallBlock(-HALF - t, -HALF - t, arena.size + t * 2, t); // north
  wallBlock(-HALF - t, -HALF, t, arena.size);             // west
  wallBlock(HALF, -HALF, t, arena.size);                  // east
}

let frontFade = 1;
function drawFrontWall(dt) {
  const t = arena.wall;
  const target = player.y > HALF - 140 ? 0.4 : 1;
  frontFade += (target - frontFade) * (1 - Math.exp(-10 * dt));
  wallBlock(-HALF - t, HALF, arena.size + t * 2, t, frontFade);
}

// ---------- Player drawing ----------
// "#rrggbb" made darker (f below 1) or lighter (f above 1), returned in the same form
const shades = new Map(); // answers already worked out, by color and step of f
function shade(hex, f) {
  const step = Math.round(f * 128);
  let steps = shades.get(hex);
  if (!steps) shades.set(hex, steps = []); // no new text for every question: it is asked thousands of times a second
  let answer = steps[step];
  if (!answer) {
    const n = parseInt(hex.slice(1), 16);
    const c = (v) => Math.min(255, Math.round(v * step / 128)).toString(16).padStart(2, "0");
    answer = "#" + c(n >> 16) + c((n >> 8) & 255) + c(n & 255);
    steps[step] = answer;
  }
  return answer;
}

// Fills a polygon of [x, y] points. The matching outline rounds the corners slightly.
function fillPoly(points, color, round = player.corner) {
  ctx.beginPath();
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.fillStyle = ctx.strokeStyle = color;
  ctx.fill();
  ctx.lineWidth = round;
  ctx.lineJoin = "round";
  ctx.stroke();
}

// Adds a polygon of [x, y] points to the current path
function trace(points) {
  for (let i = 0; i < points.length; i++) if (i) ctx.lineTo(points[i][0], points[i][1]); else ctx.moveTo(points[i][0], points[i][1]);
  ctx.closePath();
}

// A small part of a tank, in the same light as drawPrism but with far fewer strokes of paint: all sides
// you can see as one shape, the brighter one over it, and the top. At this size nobody sees the difference,
// and a fully evolved tank has about forty of them.
function drawSmallPrism(b, colors) {
  const cos = Math.cos(b.angle), sin = Math.sin(b.angle), n = b.outline.length;
  const low = new Array(n), top = new Array(n), l0 = b.z0 / player.height, l1 = b.z1 / player.height;
  for (let k = 0; k < n; k++) {
    const [u, v] = b.outline[k], x = b.x + u * cos - v * sin, y = (b.y + u * sin + v * cos) * TILT;
    low[k] = [x + b.lx * l0, y - b.z0 + b.ly * l0];
    top[k] = [x + b.lx * l1, y - b.z1 + b.ly * l1];
  }
  let dim = 9, bright = 0, best = null;
  const seen = [];
  for (let k = 0; k < n; k++) {
    const p = b.outline[k], q = b.outline[(k + 1) % n], normal = Math.atan2(p[0] - q[0], q[1] - p[1]) + b.angle;
    if (Math.sin(normal) <= 0.001) continue; // faces away from the camera
    const light = 0.9 - 0.2 * Math.cos(normal);
    seen.push(k);
    dim = Math.min(dim, light);
    if (light > bright) { bright = light; best = k; }
  }
  const side = (k) => { const m = (k + 1) % n; return [low[k], low[m], top[m], top[k]]; };
  ctx.fillStyle = shade(colors.side, (n > 4 ? (dim + bright) / 2 : dim) * 0.9);
  ctx.beginPath();
  for (const k of seen) trace(side(k));
  ctx.fill();
  if (n <= 4 && seen.length > 1) {
    ctx.fillStyle = shade(colors.side, bright * 0.9);
    ctx.beginPath();
    trace(side(best));
    ctx.fill();
  }
  ctx.fillStyle = colors.top;
  ctx.beginPath();
  trace(top);
  ctx.fill();
  ctx.strokeStyle = "rgba(255, 255, 255, 0.4)";
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  for (const k of seen) { const p = top[k], q = top[(k + 1) % n]; ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); }
  ctx.stroke();
}

// A flat topped solid standing on the floor plane, turned by angle. (x, y) is its center, outline
// its corners in turning order, z0 and z1 its bottom and top, lx and ly how far the top leans on
// screen. Light comes from the upper left: faces turned that way are brighter.
function drawPrism(b, colors) {
  const cos = Math.cos(b.angle), sin = Math.sin(b.angle);
  const round = b.round ?? player.corner;
  const place = (u, v, z, lean) => [b.x + u * cos - v * sin + b.lx * lean, Y(b.y + u * sin + v * cos, z) + b.ly * lean];
  const low = b.outline.map(([u, v]) => place(u, v, b.z0, b.z0 / player.height));
  const top = b.outline.map(([u, v]) => place(u, v, b.z1, b.z1 / player.height));

  const rims = [];
  for (let k = 0; k < top.length; k++) {
    const n = (k + 1) % top.length;
    // Which way this face points on the floor
    const eu = b.outline[n][0] - b.outline[k][0], ev = b.outline[n][1] - b.outline[k][1];
    const normal = Math.atan2(-eu, ev) + b.angle;
    if (Math.sin(normal) <= 0.001) continue; // faces away from the camera
    const light = 0.9 - 0.2 * Math.cos(normal);
    const g = ctx.createLinearGradient(0, Math.min(top[k][1], top[n][1]), 0, Math.max(low[k][1], low[n][1]));
    g.addColorStop(0, shade(colors.side, light * 1.08));
    g.addColorStop(1, shade(colors.side, light * 0.72));
    fillPoly([low[k], low[n], top[n], top[k]], g, round);
    rims.push([top[k], top[n]]);
  }
  fillPoly(top, colors.top, round);
  // Bright bevel where the top meets the sides you can see
  ctx.strokeStyle = "rgba(255, 255, 255, 0.45)";
  ctx.lineWidth = 1.2;
  ctx.lineCap = "round";
  ctx.beginPath();
  for (const [p, q] of rims) { ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); }
  ctx.stroke();
  return { place, top };
}

function drawBox(b, colors) {
  const round = b.round ?? player.corner;
  const l = (b.len - round) / 2, w = (b.wide - round) / 2;
  return drawPrism({ ...b, outline: [[l, -w], [l, w], [-l, w], [-l, -w]] }, colors);
}

// Shadow: the solid's own footprint stretched away from the light, as one soft shape
function drawFootprint(x, y, angle, outline) {
  const cos = Math.cos(angle), sin = Math.sin(angle);
  ctx.fillStyle = "rgba(0, 0, 0, 0.1)";
  for (let i = 0; i <= 4; i++) {
    ctx.beginPath();
    for (const [u, v] of outline) ctx.lineTo(x + u * cos - v * sin + i * 3, Y(y + u * sin + v * cos) + i * 2);
    ctx.fill();
  }
}

const GROW = 0.32; // seconds a tank takes to arrive
const LAYER = 136, WIDE_LAYER = 190; // side of the scratch canvas for see-through blocks
const layer = document.createElement("canvas").getContext("2d");

// Draws any player block: you or someone else. colors: { top, side }
function drawBlock(p, colors, alpha) {
  const age = time - (p.bornAt ?? -10);
  if (age < GROW && !calmMotion.matches) {
    // Arriving: grows out of the floor, a touch too far, then settles
    const k = age / GROW - 1, size = Math.max(0.01, 1 + 2.7 * k ** 3 + 1.7 * k ** 2);
    ctx.save();
    ctx.translate(p.x, Y(p.y));
    ctx.scale(size, size);
    ctx.translate(-p.x, -Y(p.y));
    paintBlock(p, colors);
    ctx.restore();
    return;
  }
  if (alpha > 0.99) { paintBlock(p, colors); return; }
  // See-through blocks are painted solid on a scratch canvas first, so overlapping faces do not show
  const dpr = view.dpr * view.scale;
  const main = ctx;
  const span = p.ship == null ? LAYER : WIDE_LAYER, left = p.x - span / 2, up = Y(p.y) - span / 2;
  const side = Math.ceil(span * dpr);
  if (layer.canvas.width !== side) layer.canvas.width = layer.canvas.height = side;
  layer.setTransform(1, 0, 0, 1, 0, 0);
  layer.clearRect(0, 0, side, side);
  layer.setTransform(dpr, 0, 0, dpr, -left * dpr, -up * dpr);
  ctx = layer;
  paintBlock(p, colors);
  ctx = main;
  ctx.globalAlpha = alpha;
  ctx.drawImage(layer.canvas, left, up, side / dpr, side / dpr);
  ctx.globalAlpha = 1;
}

let playerAlpha = 1;
function drawPlayer(dt) {
  if (player.dead) return;
  // Fade toward see-through while hidden, so you can still see yourself
  playerAlpha += ((player.hidden ? 0.7 : 1) - playerAlpha) * (1 - Math.exp(-10 * dt));
  if (player.rookie || time < player.shieldUntil) drawShield(player);
  drawStanding(player, paintOf(net), playerAlpha);
}

function drawRemote(r) {
  if (r.warded) drawShield(r);
  drawStanding(r, paintOf(r), r.hidden ? 0.6 : 1);
}

// In the water a tank stands lower, with rings around it and water in front of it
function drawStanding(e, colors, alpha) {
  if (!wading(e)) { drawBlock(e, colors, alpha); return; }
  drawRipples(e.x, e.y, (e.radius || combat.radius) + 8);
  if (hasPart(e, "hydro")) { drawBlock(e, colors, alpha); return; } // rides on top
  ctx.translate(0, 5);
  drawBlock(e, colors, alpha);
  ctx.translate(0, -5);
  drawWaterline(e);
}

// ---------- Main loop ----------
let last = performance.now();
let frames = 0;
let frameDue = 0; // when the next frame may be shown, with a limit from the settings
// One failure must not end the game: the next frame is asked for whatever happens in this one (guard.js)
function frame(now) {
  requestAnimationFrame(frame);
  try { tick(now); } catch (e) { recover(e); }
}
function tick(now) {
  if (prefs.fps) {
    const gap = 1000 / prefs.fps;
    if (now < frameDue - 1) return;
    frameDue = now - frameDue > gap ? now + gap : frameDue + gap;
  }
  frames++;
  countFrames(now);
  if (now - last > 1000) { // back from sleep: what we knew about bots and shapes is old
    quietBots();
    field.heardAt = -Infinity;
    if (!player.away) net.send("hello", { id: net.id });
  }
  keepSmooth(now - last);
  watchFrost(now - last);
  const dt = Math.max(0, Math.min((now - last) / 1000, 0.05));
  last = now;
  time += dt;

  readInput();
  gather();
  updateAim(dt);
  updatePlayer(dt);
  updateCombat(dt);
  updateShooting(dt);
  updateProjectiles(dt);
  updateShapes(dt);
  updateParts(dt);
  updateShips(dt);
  updateNet(dt);
  updateBots(dt);
  gather(); // bots may have come and gone
  growUp();
  updateAscension();
  const movers = everyone();
  updateBushes(dt, movers);
  updateCamera(dt);
  updateEffects(dt);
  updateView(dt);
  updateHud();
  updateScreens(dt);
  updateMusic();

  // Behind the title the arena is dim and drifts slowly, so painting every second frame is enough
  if (phase === "title" && frames % 2) return;

  // Screen units first, then world units for everything inside the arena
  ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
  drawVoid();
  ctx.save();
  ctx.scale(view.scale, view.scale);
  const shake = shakeOffset();
  ctx.translate(view.w / 2 - camera.x + shake.x, view.h / 2 - camera.y * TILT + shake.y);
  drawCliff();
  drawFloor();
  drawLake();
  drawScorches();
  drawBushBeds();
  drawBackWalls();
  drawAimGuides();
  drawRings();
  drawFields();
  drawShellMarks();
  drawTrails();
  drawHealingFloor();
  drawMasterFloor();
  drawShipFloor();

  // Things that stand on the floor are drawn back to front so grass can cover the player
  const items = collectGrass();
  items.push({ y: player.y, draw: () => drawPlayer(dt) });
  for (const r of net.remotes.values()) if (!r.dead && canSee(r) && nearCamera(r.x, r.y, 80)) items.push({ y: r.y, draw: () => drawRemote(r) });
  for (const b of bots.list) if (nearCamera(b.x, b.y, 80)) items.push({ y: b.y, draw: () => (b.flying ? drawBot(b) : drawStanding(b, paintOfBot(b), 1)) });
  for (const w of wrecks) if (nearCamera(w.x, w.y, 60)) items.push({ y: w.y, draw: () => drawWreck(w) });
  for (const s of shapes) if (standing(s) && nearCamera(s.x, s.y, 90)) items.push({ y: s.y, draw: () => drawShape(s) });
  for (const h of shards) if (nearCamera(h.x, h.y, 30)) items.push({ y: h.y, draw: () => drawShard(h) });
  for (const p of projectiles) if (nearCamera(p.x, p.y, 200)) items.push({ y: p.y, draw: () => drawProjectile(p) });
  for (const p of particles) items.push({ y: p.y, draw: () => drawParticle(p) });
  for (const e of movers) if (e.drones && !e.dead && (e === player || canSee(e))) {
    for (const d of e.drones) if (nearCamera(d.x, d.y, 40)) items.push({ y: d.y, draw: () => drawDrone(d, droneColors(e)) });
  }
  for (const m of mines) if (nearCamera(m.x, m.y, 30)) items.push({ y: m.y, draw: () => drawMine(m) });
  for (const c of eruptions) items.push({ y: c.y, draw: () => drawEruption(c) });
  riftItems(items);
  strikeItems(items);
  giftArt.items(items, (e) => (e === player ? playerAlpha : e.hidden ? 0.6 : 1));
  items.sort((a, b) => a.y - b.y);
  for (const it of items) it.draw();
  drawHealingSigns();
  drawMasterSky();
  drawShipSky();
  drawImpacts();
  drawShells();
  drawMark();
  drawLabels();
  drawPopups();

  drawFrontWall(dt);
  ctx.restore();

  updateScreenEdges();
  drawMinimap();
  if (phase === "play" && !player.dead) {
    drawHitFrom();
    drawMarks();
    drawReticle();
  }
}

// Start once every script has loaded
addEventListener("load", () => {
  startNet();
  last = performance.now();
  requestAnimationFrame(frame);
});
