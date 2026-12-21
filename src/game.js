// Infinite Void: core loop, player, arena and rendering.
// Three quarter top down view: world (x, y, z) -> screen (x, y * TILT - z).
const canvas = document.getElementById("game");
let ctx = canvas.getContext("2d"); // swapped for a moment while a see-through block is drawn
const hud = document.getElementById("status");

const TILT = 0.8;

const palette = {
  void: "#08090b",
  floor: "#282a30",
  floorAlt: "rgba(255, 255, 255, 0.014)",
  floorLine: "rgba(255, 255, 255, 0.035)",
  wallTop: "#434750",
  wallRim: "rgba(255, 255, 255, 0.12)",
  wallFront: "#1b1d21",
  wallBand: "#2e3137",
  cliffTop: "#17191d",
  shadow: "rgba(0, 0, 0, 0.35)",
};

const arena = {
  size: 4000,   // playable side length
  wall: 48,     // wall thickness
  height: 56,   // wall height
  tile: 100,    // floor tile side length
  depth: 320,   // how far the platform edge drops into the void
};
const HALF = arena.size / 2;

const player = {
  x: (Math.random() - 0.5) * 500, y: (Math.random() - 0.5) * 500,
  vx: 0, vy: 0,
  size: 34, radius: 3, height: 21, // a cube: this camera shows heights at about 0.6 of their length
  angle: 0,
  maxSpeed: 320, accel: 2200, friction: 10,
  lastActive: -10,   // time of the last move or shot, used for hiding
  inBush: false,
  hidden: false,     // true when standing still inside a bush: enemies will read this later
};
const HIDE_DELAY = 0.45; // seconds of stillness in a bush before the player is hidden

const camera = { x: 0, y: 0 };
const keys = new Set();
const mouse = { x: innerWidth / 2 + 100, y: innerHeight / 2, down: false, clicked: false };
let time = 0;

function resize() {
  const dpr = window.devicePixelRatio || 1;
  canvas.width = innerWidth * dpr;
  canvas.height = innerHeight * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
addEventListener("resize", resize);
resize();

addEventListener("keydown", (e) => keys.add(e.code));
addEventListener("keyup", (e) => keys.delete(e.code));
addEventListener("blur", () => { keys.clear(); mouse.down = false; });
addEventListener("mousemove", (e) => { mouse.x = e.clientX; mouse.y = e.clientY; });
addEventListener("mousedown", (e) => { if (e.button === 0) mouse.down = mouse.clicked = true; });
addEventListener("mouseup", (e) => { if (e.button === 0) mouse.down = false; });
addEventListener("contextmenu", (e) => e.preventDefault());

const Y = (y, z = 0) => y * TILT - z;

// The world point under a screen position, at height z above the floor
function screenToWorld(sx, sy, z = 0) {
  return {
    x: sx - innerWidth / 2 + camera.x,
    y: (sy - innerHeight / 2 + z) / TILT + camera.y,
  };
}

function floorRect(x, y, w, h, z = 0) {
  ctx.fillRect(x, Y(y, z), w, h * TILT);
}

function updatePlayer(dt) {
  let ix = 0, iy = 0;
  if (!player.dead) {
    if (keys.has("KeyW") || keys.has("ArrowUp")) iy -= 1;
    if (keys.has("KeyS") || keys.has("ArrowDown")) iy += 1;
    if (keys.has("KeyA") || keys.has("ArrowLeft")) ix -= 1;
    if (keys.has("KeyD") || keys.has("ArrowRight")) ix += 1;
  }
  const len = Math.hypot(ix, iy);
  if (len > 0) { ix /= len; iy /= len; }

  // Turning around brakes harder, so changing direction feels snappy
  const turning = ix * player.vx + iy * player.vy < 0 ? 1.8 : 1;
  player.vx += ix * player.accel * turning * dt;
  player.vy += iy * player.accel * turning * dt;
  const damp = Math.exp(-player.friction * dt);
  if (ix === 0) player.vx *= damp;
  if (iy === 0) player.vy *= damp;

  const speed = Math.hypot(player.vx, player.vy);
  if (speed > player.maxSpeed) {
    player.vx *= player.maxSpeed / speed;
    player.vy *= player.maxSpeed / speed;
  }
  player.x += player.vx * dt;
  player.y += player.vy * dt;

  // Bump into other players, then keep the round hitbox inside the walls
  resolveCollisions();
  const limit = HALF - combat.radius;
  if (player.x < -limit) { player.x = -limit; player.vx = 0; }
  if (player.x > limit)  { player.x = limit;  player.vx = 0; }
  if (player.y < -limit) { player.y = -limit; player.vy = 0; }
  if (player.y > limit)  { player.y = limit;  player.vy = 0; }

  if (len > 0 || Math.hypot(player.vx, player.vy) > 25) player.lastActive = time;

  if (!player.dead) {
    // Aim at pellet height, so pellets fly exactly through the cursor
    const m = screenToWorld(mouse.x, mouse.y, shot.height);
    const mx = m.x - player.x, my = m.y - player.y;
    if (Math.hypot(mx, my) > 6) player.angle = Math.atan2(my, mx);
  }

  // Stealth: hidden only while inside a bush and still (no moving, no shooting)
  player.inBush = isInBush(player.x, player.y);
  player.hidden = player.inBush && time - player.lastActive > HIDE_DELAY;
}

// The camera follows the player and leans a little toward the cursor, to show more of what you aim at
const LOOK_AHEAD = 0.12;
function updateCamera(dt) {
  const follow = 1 - Math.exp(-8 * dt);
  const look = player.dead ? 0 : LOOK_AHEAD;
  const lx = Math.max(-90, Math.min(90, (mouse.x - innerWidth / 2) * look));
  const ly = Math.max(-90, Math.min(90, (mouse.y - innerHeight / 2) * look / TILT));
  camera.x += (player.x + lx - camera.x) * follow;
  camera.y += (player.y + ly - camera.y) * follow;
}

// ---------- Arena drawing ----------
function drawVoid() {
  ctx.fillStyle = palette.void;
  ctx.fillRect(0, 0, innerWidth, innerHeight);
}

function drawCliff() {
  const top = Y(HALF + arena.wall);
  const g = ctx.createLinearGradient(0, top, 0, top + arena.depth);
  g.addColorStop(0, palette.cliffTop);
  g.addColorStop(1, palette.void);
  ctx.fillStyle = g;
  ctx.fillRect(-HALF - arena.wall, top, arena.size + arena.wall * 2, arena.depth);
}

// Faint floor tiles, so you can feel how fast you are moving. Only tiles on screen are drawn.
function drawTiles() {
  const t = arena.tile;
  const clampTile = (v) => Math.max(0, Math.min(arena.size / t, v));
  const i0 = clampTile(Math.floor((camera.x - innerWidth / 2 + HALF) / t) - 1);
  const i1 = clampTile(Math.ceil((camera.x + innerWidth / 2 + HALF) / t) + 1);
  const j0 = clampTile(Math.floor((camera.y - innerHeight / 2 / TILT + HALF) / t) - 1);
  const j1 = clampTile(Math.ceil((camera.y + innerHeight / 2 / TILT + HALF) / t) + 1);
  const x0 = i0 * t - HALF, y0 = j0 * t - HALF, w = (i1 - i0) * t, d = (j1 - j0) * t;
  ctx.fillStyle = palette.floorAlt;
  for (let i = i0; i < i1; i++) for (let j = j0; j < j1; j++) {
    if ((i + j) % 2) floorRect(i * t - HALF, j * t - HALF, t, t);
  }
  ctx.fillStyle = palette.floorLine;
  for (let i = i0; i <= i1; i++) ctx.fillRect(i * t - HALF - 0.5, Y(y0), 1, d * TILT);
  for (let j = j0; j <= j1; j++) ctx.fillRect(x0, Y(j * t - HALF) - 0.5, w, 1);
}

function drawFloor() {
  ctx.fillStyle = palette.floor;
  floorRect(-HALF, -HALF, arena.size, arena.size);
  drawTiles();

  // Soft contact shadow along the inner edge of the back and side walls
  const s = 60;
  const edges = [
    [0, -HALF, 0, -HALF + s, -HALF, -HALF, arena.size, s],
    [-HALF, 0, -HALF + s, 0, -HALF, -HALF, s, arena.size],
    [HALF, 0, HALF - s, 0, HALF - s, -HALF, s, arena.size],
  ];
  for (const [x0, y0, x1, y1, rx, ry, rw, rh] of edges) {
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
function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const c = (v) => Math.min(255, Math.round(v * f)).toString(16).padStart(2, "0");
  return "#" + c(n >> 16) + c((n >> 8) & 255) + c(n & 255);
}

// Fills a polygon of [x, y] points. The matching outline rounds the corners slightly.
function fillPoly(points, color, round = player.radius) {
  ctx.beginPath();
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.fillStyle = ctx.strokeStyle = color;
  ctx.fill();
  ctx.lineWidth = round;
  ctx.lineJoin = "round";
  ctx.stroke();
}

// A flat topped solid standing on the floor plane, turned by angle. (x, y) is its center, outline
// its corners in turning order, z0 and z1 its bottom and top, lx and ly how far the top leans on
// screen. Light comes from the upper left: faces turned that way are brighter.
function drawPrism(b, colors) {
  const cos = Math.cos(b.angle), sin = Math.sin(b.angle);
  const round = b.round ?? player.radius;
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
  const round = b.round ?? player.radius;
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

const LAYER = 128; // side of the scratch canvas for see-through blocks
const layer = document.createElement("canvas").getContext("2d");

// Draws any player block: you or someone else. colors: { top, side }
function drawBlock(p, colors, alpha) {
  if (alpha > 0.99) { paintBlock(p, colors); return; }
  // See-through blocks are painted solid on a scratch canvas first, so overlapping faces do not show
  const dpr = window.devicePixelRatio || 1;
  const main = ctx;
  const left = p.x - LAYER / 2, up = Y(p.y) - LAYER / 2;
  layer.canvas.width = layer.canvas.height = LAYER * dpr; // also clears it
  layer.setTransform(dpr, 0, 0, dpr, -left * dpr, -up * dpr);
  ctx = layer;
  paintBlock(p, colors);
  ctx = main;
  ctx.globalAlpha = alpha;
  ctx.drawImage(layer.canvas, left, up, LAYER, LAYER);
  ctx.globalAlpha = 1;
}

function paintBlock(p, colors) {
  const h = player.height, s = player.size;
  // Recoil and flinch: a short kick away from where the block was pushed
  const x = p.x + (p.kx || 0), y = p.y + (p.ky || 0);
  // Lean: the top of the block trails slightly into the direction of motion
  const lx = Math.max(-4, Math.min(4, (p.vx || 0) * 0.012));
  const ly = Math.max(-3, Math.min(3, (p.vy || 0) * 0.01));
  const cos = Math.cos(p.angle), sin = Math.sin(p.angle);

  drawFootprint(x, y, p.angle, [[s / 2, -s / 2], [s / 2, s / 2], [-s / 2, s / 2], [-s / 2, -s / 2]]);

  // Barrel: a small dark box at pellet height that slides back when it fires
  const barrel = () => {
    const mid = s / 2 + 4 - 4 * (p.muzzle || 0);
    drawBox({
      x: x + cos * mid, y: y + sin * mid, angle: p.angle, len: 9, wide: 11,
      z0: shot.height - 5, z1: shot.height + 4, lx, ly, round: 2,
    }, { top: shade(colors.side, 0.8), side: shade(colors.side, 0.55) });
  };
  const facingAway = sin < 0;
  if (facingAway) barrel();

  const { place, top } = drawBox({ x, y, angle: p.angle, len: s, wide: s, z0: 0, z1: h, lx, ly }, colors);
  const quad = (u0, u1, v) => [place(u1, -v, h, 1), place(u1, v, h, 1), place(u0, v, h, 1), place(u0, -v, h, 1)];
  // Raised plate on top, and a dark visor along the front edge that shows where the block looks
  fillPoly(quad(-11, 3, 10), shade(colors.top, 0.9), 3);
  fillPoly(quad(-10, 2, 9), shade(colors.top, 1.1), 2);
  fillPoly(quad(8, 11, 9), shade(colors.side, 0.5), 3);
  if (p.flash > 0.02) fillPoly(top, `rgba(255, 255, 255, ${(p.flash * 0.8).toFixed(3)})`);

  if (!facingAway) barrel();

  // Muzzle flash at the end of the barrel, for a few frames after a shot
  if (p.muzzle > 0.05) {
    ctx.save();
    ctx.translate(x, Y(y, shot.height));
    ctx.scale(1, TILT);
    ctx.rotate(p.angle);
    ctx.globalAlpha = p.muzzle;
    ctx.fillStyle = "#fff1cf";
    const m = shot.muzzle, l = 16 * p.muzzle;
    ctx.beginPath();
    ctx.moveTo(m, -6 * p.muzzle);
    ctx.lineTo(m + l, 0);
    ctx.lineTo(m, 6 * p.muzzle);
    ctx.fill();
    ctx.restore();
    ctx.globalAlpha = 1;
  }
}

let playerAlpha = 1;
function drawPlayer(dt) {
  if (player.dead) return;
  // Fade toward see-through while hidden, so you can still see yourself
  playerAlpha += ((player.hidden ? 0.7 : 1) - playerAlpha) * (1 - Math.exp(-10 * dt));
  if (time < player.shieldUntil) drawShield(player);
  drawBlock(player, playerColors[net.color], playerAlpha);
}

function drawRemote(r) {
  const colors = playerColors[r.color] || playerColors[0];
  if (r.shield) drawShield(r);
  drawBlock(r, colors, r.hidden ? 0.6 : 1);
}

let aimCap = null; // the two ends of the range marker, drawn later so grass cannot hide it

// Shows where your pellets go and where they stop: a soft lane with a cap at full range
function drawAimLine() {
  aimCap = null;
  if (player.dead) return;
  const dx = Math.cos(player.angle), dy = Math.sin(player.angle);
  const start = shot.muzzle + 6;
  // Stop at the wall if that is closer than full range
  let end = shot.range;
  if (dx) end = Math.min(end, (Math.sign(dx) * HALF - player.x) / dx);
  if (dy) end = Math.min(end, (Math.sign(dy) * HALF - player.y) / dy);
  if (end <= start) return;
  const at = (d, side = 0) => [player.x + dx * d - dy * side, Y(player.y + dy * d + dx * side, shot.height)];
  const w = combat.pelletRadius;

  const g = ctx.createLinearGradient(...at(start), ...at(end));
  g.addColorStop(0, "rgba(255, 255, 255, 0.02)");
  g.addColorStop(1, "rgba(255, 255, 255, 0.1)");
  ctx.fillStyle = g;
  ctx.beginPath();
  for (const [d, side] of [[start, -w], [end, -w], [end, w], [start, w]]) ctx.lineTo(...at(d, side));
  ctx.fill();

  aimCap = [at(end, -w - 4), at(end, w + 4)];
}

function drawAimCap() {
  if (!aimCap) return;
  ctx.strokeStyle = "rgba(255, 255, 255, 0.45)";
  ctx.lineWidth = 2;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(...aimCap[0]);
  ctx.lineTo(...aimCap[1]);
  ctx.stroke();
}

// ---------- Main loop ----------
let lastStatus = "", lastNet = "";
const netLine = document.getElementById("net");
const hint = document.getElementById("hint");
function updateHud() {
  // The controls reminder fades once you have clearly learned it
  if (time > 12 && player.lastShot > 0) hint.classList.add("done");
  const status = player.dead ? "" : player.hidden ? "Hidden in the grass" : player.inBush ? "In the grass: stay still to hide" : "";
  if (status !== lastStatus) { hud.textContent = status; hud.hidden = !status; lastStatus = status; }
  const n = netStatus();
  if (n !== lastNet) { netLine.textContent = n; lastNet = n; }
}

let last = performance.now();
function frame(now) {
  const dt = Math.max(0, Math.min((now - last) / 1000, 0.05));
  last = now;
  time += dt;

  updatePlayer(dt);
  updateCombat(dt);
  updateShooting(dt);
  updateProjectiles(dt);
  updateShapes(dt);
  updateNet(dt);
  const movers = [player];
  for (const r of net.remotes.values()) movers.push(r);
  updateBushes(dt, movers);
  updateCamera(dt);
  updateEffects(dt);

  drawVoid();
  ctx.save();
  const shake = shakeOffset();
  ctx.translate(innerWidth / 2 - camera.x + shake.x, innerHeight / 2 - camera.y * TILT + shake.y);
  drawCliff();
  drawFloor();
  drawBushBeds();
  drawBackWalls();
  drawAimLine();
  drawLevelUp();

  // Things that stand on the floor are drawn back to front so grass can cover the player
  const items = collectGrass();
  items.push({ y: player.y, draw: () => drawPlayer(dt) });
  for (const r of net.remotes.values()) if (!r.dead && canSee(r)) items.push({ y: r.y, draw: () => drawRemote(r) });
  if (!dummy.dead) items.push({ y: dummy.y, draw: drawDummy });
  for (const s of shapes) if (standing(s) && nearCamera(s.x, s.y, 60)) items.push({ y: s.y, draw: () => drawShape(s) });
  for (const h of shards) if (nearCamera(h.x, h.y, 30)) items.push({ y: h.y, draw: () => drawShard(h) });
  for (const p of projectiles) items.push({ y: p.y, draw: () => drawProjectile(p) });
  for (const p of particles) items.push({ y: p.y, draw: () => drawParticle(p) });
  items.sort((a, b) => a.y - b.y);
  for (const it of items) it.draw();
  drawAimCap();
  drawImpacts();
  drawLabels();
  drawPopups();

  drawFrontWall(dt);
  ctx.restore();

  drawScreenEdges();
  drawMinimap();
  drawOwnHealth();
  drawHitMarker();
  drawCombatOverlay();
  updateHud();
  updateTree();
  requestAnimationFrame(frame);
}

// Start once every script has loaded
addEventListener("load", () => {
  startNet();
  last = performance.now();
  requestAnimationFrame(frame);
});
