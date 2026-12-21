// Infinite Void: player movement in a giant walled arena
const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");

// The arena is a large square in world coordinates, centered on (0, 0)
const arena = {
  size: 4000,   // side length in pixels
  wall: 24,     // visual thickness of the boundary wall
};
const HALF = arena.size / 2;

const player = {
  x: 0, y: 0,
  vx: 0, vy: 0,
  size: 36,          // side length of the rounded square
  radius: 8,         // corner radius
  angle: 0,          // facing angle in radians
  maxSpeed: 320,     // pixels per second
  accel: 2200,       // pixels per second squared
  friction: 10,      // higher stops faster
};

// Camera position is the world point shown at the center of the screen
const camera = { x: 0, y: 0 };

const keys = new Set();
const mouse = { x: innerWidth / 2 + 100, y: innerHeight / 2 }; // screen coordinates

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

// Convert a screen point to a world point using the camera
function screenToWorld(sx, sy) {
  return { x: sx - innerWidth / 2 + camera.x, y: sy - innerHeight / 2 + camera.y };
}

function update(dt) {
  // Input direction, normalized so diagonals are not faster
  let ix = 0, iy = 0;
  if (keys.has("KeyW")) iy -= 1;
  if (keys.has("KeyS")) iy += 1;
  if (keys.has("KeyA")) ix -= 1;
  if (keys.has("KeyD")) ix += 1;
  const len = Math.hypot(ix, iy);
  if (len > 0) { ix /= len; iy /= len; }

  player.vx += ix * player.accel * dt;
  player.vy += iy * player.accel * dt;

  // Friction when no input on an axis
  const damp = Math.exp(-player.friction * dt);
  if (ix === 0) player.vx *= damp;
  if (iy === 0) player.vy *= damp;

  // Clamp speed
  const speed = Math.hypot(player.vx, player.vy);
  if (speed > player.maxSpeed) {
    player.vx *= player.maxSpeed / speed;
    player.vy *= player.maxSpeed / speed;
  }

  player.x += player.vx * dt;
  player.y += player.vy * dt;

  // Arena boundary: the player cannot cross the walls.
  // A bounding circle is used so the rotated square never pokes through a wall.
  const reach = (player.size / 2) * Math.SQRT2;
  const limit = HALF - reach;
  if (player.x < -limit) { player.x = -limit; player.vx = 0; }
  if (player.x > limit)  { player.x = limit;  player.vx = 0; }
  if (player.y < -limit) { player.y = -limit; player.vy = 0; }
  if (player.y > limit)  { player.y = limit;  player.vy = 0; }

  // Camera follows the player smoothly
  const follow = 1 - Math.exp(-8 * dt);
  camera.x += (player.x - camera.x) * follow;
  camera.y += (player.y - camera.y) * follow;

  const m = screenToWorld(mouse.x, mouse.y);
  player.angle = Math.atan2(m.y - player.y, m.x - player.x);
}

function drawArena() {
  // Void outside the arena
  ctx.fillStyle = "#05060a";
  ctx.fillRect(camera.x - innerWidth / 2, camera.y - innerHeight / 2, innerWidth, innerHeight);

  // Arena floor
  ctx.fillStyle = "#0b0d12";
  ctx.fillRect(-HALF, -HALF, arena.size, arena.size);

  // Grid, only the lines that are on screen
  const step = 80;
  const left = Math.max(-HALF, camera.x - innerWidth / 2);
  const right = Math.min(HALF, camera.x + innerWidth / 2);
  const top = Math.max(-HALF, camera.y - innerHeight / 2);
  const bottom = Math.min(HALF, camera.y + innerHeight / 2);
  ctx.strokeStyle = "#151a24";
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = Math.ceil(left / step) * step; x <= right; x += step) { ctx.moveTo(x, top); ctx.lineTo(x, bottom); }
  for (let y = Math.ceil(top / step) * step; y <= bottom; y += step) { ctx.moveTo(left, y); ctx.lineTo(right, y); }
  ctx.stroke();

  // Center mark
  ctx.strokeStyle = "#1f2633";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 120, 0, Math.PI * 2);
  ctx.stroke();

  // Boundary wall, drawn just outside the playable area
  ctx.strokeStyle = "#ff5c8a";
  ctx.lineWidth = arena.wall;
  ctx.shadowColor = "#ff5c8a";
  ctx.shadowBlur = 24;
  ctx.strokeRect(-HALF - arena.wall / 2, -HALF - arena.wall / 2, arena.size + arena.wall, arena.size + arena.wall);
  ctx.shadowBlur = 0;
}

function drawPlayer() {
  const s = player.size, r = player.radius;
  ctx.save();
  ctx.translate(player.x, player.y);
  ctx.rotate(player.angle);

  ctx.shadowColor = "#4fd1ff";
  ctx.shadowBlur = 18;
  ctx.fillStyle = "#4fd1ff";
  ctx.beginPath();
  ctx.roundRect(-s / 2, -s / 2, s, s, r);
  ctx.fill();

  // Facing marker so rotation is visible
  ctx.shadowBlur = 0;
  ctx.fillStyle = "#0b0d12";
  ctx.beginPath();
  ctx.roundRect(s / 2 - 12, -4, 8, 8, 2);
  ctx.fill();
  ctx.restore();
}

function drawAimLine() {
  const m = screenToWorld(mouse.x, mouse.y);
  ctx.strokeStyle = "rgba(79, 209, 255, 0.15)";
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 6]);
  ctx.beginPath();
  ctx.moveTo(player.x, player.y);
  ctx.lineTo(m.x, m.y);
  ctx.stroke();
  ctx.setLineDash([]);
}

let last = performance.now();
function frame(now) {
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;
  update(dt);

  ctx.save();
  ctx.translate(innerWidth / 2 - camera.x, innerHeight / 2 - camera.y);
  drawArena();
  drawAimLine();
  drawPlayer();
  ctx.restore();

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
