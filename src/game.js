// Infinite Void: core loop, player, arena and rendering.
// Three quarter top down view: world (x, y, z) -> screen (x, y * TILT - z).
const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const hud = document.getElementById("status");

const TILT = 0.8;

const palette = {
  void: "#08090b",
  floor: "#26282d",
  wallTop: "#3b3e45",
  wallFront: "#1b1d21",
  wallBand: "#2e3137",
  cliffTop: "#17191d",
    shadow: "rgba(0, 0, 0, 0.35)",
};

const arena = {
  size: 4000,   // playable side length
  wall: 48,     // wall thickness
  height: 56,   // wall height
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
const mouse = { x: innerWidth / 2 + 100, y: innerHeight / 2, down: false };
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
addEventListener("mousedown", (e) => { if (e.button === 0) mouse.down = true; });
addEventListener("mouseup", (e) => { if (e.button === 0) mouse.down = false; });
addEventListener("contextmenu", (e) => e.preventDefault());

const Y = (y, z = 0) => y * TILT - z;

function screenToWorld(sx, sy) {
  return {
    x: sx - innerWidth / 2 + camera.x,
    y: (sy - innerHeight / 2) / TILT + camera.y,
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
    const m = screenToWorld(mouse.x, mouse.y);
    player.angle = Math.atan2(m.y - player.y, m.x - player.x);
  }

  // Stealth: hidden only while inside a bush and still (no moving, no shooting)
  player.inBush = isInBush(player.x, player.y);
  player.hidden = player.inBush && time - player.lastActive > HIDE_DELAY;
}

function updateCamera(dt) {
  const follow = 1 - Math.exp(-8 * dt);
  camera.x += (player.x - camera.x) * follow;
  camera.y += (player.y - camera.y) * follow;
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

function drawFloor() {
  ctx.fillStyle = palette.floor;
  floorRect(-HALF, -HALF, arena.size, arena.size);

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
function roundedSquare(s, r) {
  ctx.beginPath();
  ctx.roundRect(-s / 2, -s / 2, s, s, r);
}

// Draws any player block: you or someone else. colors: { top, side }
function drawBlock(p, colors, alpha) {
  const s = player.size, r = player.radius, h = player.height;
  // Recoil and flinch: a short kick away from where the block was pushed
  const bx = p.x + (p.kx || 0), by = p.y + (p.ky || 0);
  const sy = Y(by);
  // Lean: the top of the block trails slightly into the direction of motion
  const lx = Math.max(-4, Math.min(4, (p.vx || 0) * 0.012));
  const ly = Math.max(-3, Math.min(3, (p.vy || 0) * 0.01));
  ctx.globalAlpha = alpha;

  ctx.save();
  ctx.translate(bx + 4, sy + 4);
  ctx.scale(1, TILT);
  ctx.fillStyle = palette.shadow;
  ctx.beginPath();
  ctx.ellipse(0, 0, s * 0.72, s * 0.72, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = colors.side;
  for (let z = 0; z < h; z += 1) {
    ctx.save();
    ctx.translate(bx + lx * z / h, sy - z + ly * z / h);
    ctx.scale(1, TILT);
    ctx.rotate(p.angle);
    roundedSquare(s, r);
    ctx.fill();
    ctx.restore();
  }

  ctx.save();
  ctx.translate(bx + lx, sy - h + ly);
  ctx.scale(1, TILT);
  ctx.rotate(p.angle);
  ctx.fillStyle = colors.top;
  roundedSquare(s, r);
  ctx.fill();
  if (p.flash > 0.02) {
    ctx.fillStyle = `rgba(255, 255, 255, ${(p.flash * 0.8).toFixed(3)})`;
    ctx.fill();
  }
  ctx.fillStyle = colors.side;
  ctx.beginPath();
  ctx.roundRect(s / 2 - 13, -4, 8, 8, 2);
  ctx.fill();
  ctx.restore();

  ctx.globalAlpha = 1;
}

let playerAlpha = 1;
function drawPlayer(dt) {
  if (player.dead) return;
  // Fade toward see-through while hidden, so you can still see yourself
  playerAlpha += ((player.hidden ? 0.4 : 1) - playerAlpha) * (1 - Math.exp(-10 * dt));
  drawBlock(player, playerColors[net.color], playerAlpha);
  drawShield();
  drawHealthBar(player, "#7fe08a");
}

function drawRemote(r) {
  const colors = playerColors[r.color] || playerColors[0];
  drawBlock(r, colors, r.hidden ? 0.6 : 1);
  drawHealthBar(r, "#ff6b6b");
  drawNameTag(r, r.name || "Player");
}

function drawAimLine() {
  const m = screenToWorld(mouse.x, mouse.y);
  ctx.strokeStyle = "rgba(255, 255, 255, 0.12)";
  ctx.lineWidth = 1.5;
  ctx.setLineDash([4, 7]);
  ctx.beginPath();
  ctx.moveTo(player.x, Y(player.y));
  ctx.lineTo(m.x, Y(m.y));
  ctx.stroke();
  ctx.setLineDash([]);
}

// ---------- Main loop ----------
let lastStatus = "", lastNet = "";
const netLine = document.getElementById("net");
function updateHud() {
  const status = player.dead ? "" : player.hidden ? "Hidden in the grass" : player.inBush ? "In the grass: stay still to hide" : "";
  if (status !== lastStatus) { hud.textContent = status; lastStatus = status; }
  const n = netStatus();
  if (n !== lastNet) { netLine.textContent = n; lastNet = n; }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;
  time += dt;

  updatePlayer(dt);
  updateCombat(dt);
  updateShooting(dt);
  updateProjectiles(dt);
  updateNet(dt);
  const movers = [player];
  for (const r of net.remotes.values()) movers.push(r);
  updateBushes(dt, movers);
  updateCamera(dt);

  drawVoid();
  ctx.save();
  ctx.translate(innerWidth / 2 - camera.x, innerHeight / 2 - camera.y * TILT);
  drawCliff();
  drawFloor();
  drawBushBeds();
  drawBackWalls();
  drawAimLine();

  // Things that stand on the floor are drawn back to front so grass can cover the player
  const items = collectGrass();
  items.push({ y: player.y, draw: () => drawPlayer(dt) });
  for (const r of net.remotes.values()) if (!r.dead && canSee(r)) items.push({ y: r.y, draw: () => drawRemote(r) });
  items.push({ y: dummy.y, draw: drawDummy });
  for (const p of projectiles) items.push({ y: p.y, draw: () => drawProjectile(p) });
  items.sort((a, b) => a.y - b.y);
  for (const it of items) it.draw();
  drawImpacts();
  drawPopups();

  drawFrontWall(dt);
  ctx.restore();

  drawMinimap();
  drawCombatOverlay();
  updateHud();
  requestAnimationFrame(frame);
}

// Start once every script has loaded
addEventListener("load", () => {
  startNet();
  last = performance.now();
  requestAnimationFrame(frame);
});
