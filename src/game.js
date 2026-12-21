// Infinite Void: player in a giant walled arena, three quarter top down view
// Art direction: minimal pastel blocks, flat shading, floating platform over a calm sea.
const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");

// Projection: world (x, y, z) -> screen (x, y * TILT - z). z is height above the floor.
const TILT = 0.8;

const palette = {
  seaTop: "#2b6c85",
  seaBottom: "#3f9e95",
  floor: "#f3cfa6",
  floorTile: "#e9bd92",
  wallTop: "#f39a83",
  wallFront: "#cf6652",
  wallBand: "#b9533f",
  cliffTop: "#d9946d",
  cliffBottom: "#3f9e95",
  tileFill: "#f7dab8",
  playerTop: "#ffd166",
  playerSide: "#e8963d",
  shadow: "rgba(90, 50, 30, 0.22)",
};

const arena = {
  size: 4000,   // playable side length
  wall: 48,     // wall thickness
  height: 56,   // wall height
  depth: 260,   // how far the platform cliff drops into the sea
  tile: 200,    // floor tile size (divides the arena size evenly)
};
const HALF = arena.size / 2;

const player = {
  x: 0, y: 0,
  vx: 0, vy: 0,
  size: 36,          // side length of the rounded square
  radius: 9,         // corner radius
  height: 22,        // block height
  angle: 0,          // facing angle in radians
  maxSpeed: 320,     // pixels per second
  accel: 2200,       // pixels per second squared
  friction: 10,      // higher stops faster
};

const camera = { x: 0, y: 0 };
const keys = new Set();
const mouse = { x: innerWidth / 2 + 100, y: innerHeight / 2 };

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
addEventListener("blur", () => keys.clear());
addEventListener("mousemove", (e) => { mouse.x = e.clientX; mouse.y = e.clientY; });

// Screen point -> point on the floor (z = 0)
function screenToWorld(sx, sy) {
  return {
    x: sx - innerWidth / 2 + camera.x,
    y: (sy - innerHeight / 2) / TILT + camera.y,
  };
}

function update(dt) {
  let ix = 0, iy = 0;
  if (keys.has("KeyW")) iy -= 1;
  if (keys.has("KeyS")) iy += 1;
  if (keys.has("KeyA")) ix -= 1;
  if (keys.has("KeyD")) ix += 1;
  const len = Math.hypot(ix, iy);
  if (len > 0) { ix /= len; iy /= len; }

  player.vx += ix * player.accel * dt;
  player.vy += iy * player.accel * dt;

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

  // Arena boundary: bounding circle so the rotated square never enters a wall
  const limit = HALF - (player.size / 2) * Math.SQRT2;
  if (player.x < -limit) { player.x = -limit; player.vx = 0; }
  if (player.x > limit)  { player.x = limit;  player.vx = 0; }
  if (player.y < -limit) { player.y = -limit; player.vy = 0; }
  if (player.y > limit)  { player.y = limit;  player.vy = 0; }

  const follow = 1 - Math.exp(-8 * dt);
  camera.x += (player.x - camera.x) * follow;
  camera.y += (player.y - camera.y) * follow;

  const m = screenToWorld(mouse.x, mouse.y);
  player.angle = Math.atan2(m.y - player.y, m.x - player.x);
}

// ---------- Drawing helpers (inside the world transform) ----------
const Y = (y, z = 0) => y * TILT - z;

function floorRect(x, y, w, h, z = 0) {
  ctx.fillRect(x, Y(y, z), w, h * TILT);
}

function drawSea() {
  const g = ctx.createLinearGradient(0, 0, 0, innerHeight);
  g.addColorStop(0, palette.seaTop);
  g.addColorStop(1, palette.seaBottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, innerWidth, innerHeight);
}

function drawCliff() {
  // Front face of the floating platform, fading down into the sea
  const top = Y(HALF + arena.wall);
  const g = ctx.createLinearGradient(0, top, 0, top + arena.depth);
  g.addColorStop(0, palette.cliffTop);
  g.addColorStop(1, palette.cliffBottom);
  ctx.fillStyle = g;
  ctx.fillRect(-HALF - arena.wall, top, arena.size + arena.wall * 2, arena.depth);
}

function drawFloor() {
  ctx.fillStyle = palette.floor;
  floorRect(-HALF, -HALF, arena.size, arena.size);

  // Inset tile outlines, only the ones on screen
  const t = arena.tile;
  const view = {
    l: camera.x - innerWidth / 2 - t, r: camera.x + innerWidth / 2 + t,
    tp: camera.y - innerHeight / 2 / TILT - t, b: camera.y + innerHeight / 2 / TILT + t,
  };
  // Grid is anchored to the arena edge so tiles never spill past it
  const x0 = -HALF + Math.max(0, Math.floor((view.l + HALF) / t)) * t;
  const x1 = Math.min(HALF, view.r);
  const y0 = -HALF + Math.max(0, Math.floor((view.tp + HALF) / t)) * t;
  const y1 = Math.min(HALF, view.b);
  const inset = 28;
  ctx.beginPath();
  for (let x = x0; x < x1; x += t) {
    for (let y = y0; y < y1; y += t) {
      ctx.rect(x + inset, Y(y + inset), t - inset * 2, (t - inset * 2) * TILT);
    }
  }
  ctx.fillStyle = palette.tileFill;
  ctx.fill();
  ctx.strokeStyle = palette.floorTile;
  ctx.lineWidth = 2;
  ctx.stroke();

  // Soft contact shadow along the inner edge of the walls
  const s = 70;
  let g = ctx.createLinearGradient(0, Y(-HALF), 0, Y(-HALF + s));
  g.addColorStop(0, palette.shadow); g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g;
  floorRect(-HALF, -HALF, arena.size, s);
  g = ctx.createLinearGradient(-HALF, 0, -HALF + s, 0);
  g.addColorStop(0, palette.shadow); g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g;
  floorRect(-HALF, -HALF, s, arena.size);
  g = ctx.createLinearGradient(HALF, 0, HALF - s, 0);
  g.addColorStop(0, palette.shadow); g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g;
  floorRect(HALF - s, -HALF, s, arena.size);
}

// A wall block: top face plus the front face that points toward the camera
function wallBlock(x, y, w, d, topAlpha = 1) {
  const h = arena.height;
  ctx.fillStyle = palette.wallFront;
  ctx.fillRect(x, Y(y + d, h), w, h);
  ctx.fillStyle = palette.wallBand;
  ctx.fillRect(x, Y(y + d, h * 0.38), w, 3);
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
  // Fade the south wall when the player stands behind it, so they stay visible
  const behind = player.y > HALF - 140;
  const target = behind ? 0.4 : 1;
  frontFade += (target - frontFade) * (1 - Math.exp(-10 * dt));
  wallBlock(-HALF - t, HALF, arena.size + t * 2, t, frontFade); // south, drawn over the player
}

function roundedSquare(s, r) {
  ctx.beginPath();
  ctx.roundRect(-s / 2, -s / 2, s, s, r);
}

function drawPlayer() {
  const s = player.size, r = player.radius, h = player.height;
  const sy = Y(player.y);

  // Ground shadow
  ctx.save();
  ctx.translate(player.x + 4, sy + 4);
  ctx.scale(1, TILT);
  ctx.fillStyle = palette.shadow;
  ctx.beginPath();
  ctx.ellipse(0, 0, s * 0.72, s * 0.72, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Extruded body: stack the footprint from the floor up to the top
  ctx.fillStyle = palette.playerSide;
  for (let z = 0; z < h; z += 1) {
    ctx.save();
    ctx.translate(player.x, sy - z);
    ctx.scale(1, TILT);
    ctx.rotate(player.angle);
    roundedSquare(s, r);
    ctx.fill();
    ctx.restore();
  }

  // Top face with a facing notch
  ctx.save();
  ctx.translate(player.x, sy - h);
  ctx.scale(1, TILT);
  ctx.rotate(player.angle);
  ctx.fillStyle = palette.playerTop;
  roundedSquare(s, r);
  ctx.fill();
  ctx.fillStyle = palette.playerSide;
  ctx.beginPath();
  ctx.roundRect(s / 2 - 13, -4, 8, 8, 2);
  ctx.fill();
  ctx.restore();
}

function drawAimLine() {
  const m = screenToWorld(mouse.x, mouse.y);
  ctx.strokeStyle = "rgba(255, 255, 255, 0.35)";
  ctx.lineWidth = 1.5;
  ctx.setLineDash([4, 7]);
  ctx.beginPath();
  ctx.moveTo(player.x, Y(player.y));
  ctx.lineTo(m.x, Y(m.y));
  ctx.stroke();
  ctx.setLineDash([]);
}

let last = performance.now();
function frame(now) {
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;
  update(dt);

  drawSea();
  ctx.save();
  ctx.translate(innerWidth / 2 - camera.x, innerHeight / 2 - camera.y * TILT);
  drawSceneryBack(now / 1000);
  drawCliff();
  drawFloor();
  drawBackWalls();
  drawAimLine();
  drawPlayer();
  drawFrontWall(dt);
  drawSceneryFront(now / 1000);
  ctx.restore();
  drawMinimap();

  requestAnimationFrame(frame);
}
// Start once every script (including scenery.js) has loaded
addEventListener("load", () => {
  last = performance.now();
  requestAnimationFrame(frame);
});
