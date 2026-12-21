// Infinite Void: player movement prototype
const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");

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

const keys = new Set();
const mouse = { x: 0, y: 0 };

function resize() {
  const dpr = window.devicePixelRatio || 1;
  canvas.width = innerWidth * dpr;
  canvas.height = innerHeight * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
addEventListener("resize", resize);
resize();
player.x = innerWidth / 2;
player.y = innerHeight / 2;
mouse.x = player.x + 100;
mouse.y = player.y;

addEventListener("keydown", (e) => keys.add(e.code));
addEventListener("keyup", (e) => keys.delete(e.code));
addEventListener("blur", () => keys.clear());
addEventListener("mousemove", (e) => { mouse.x = e.clientX; mouse.y = e.clientY; });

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

  // Keep inside the screen
  const h = player.size / 2;
  player.x = Math.min(Math.max(player.x, h), innerWidth - h);
  player.y = Math.min(Math.max(player.y, h), innerHeight - h);

  player.angle = Math.atan2(mouse.y - player.y, mouse.x - player.x);
}

function drawGrid() {
  ctx.strokeStyle = "#151a24";
  ctx.lineWidth = 1;
  const step = 40;
  ctx.beginPath();
  for (let x = 0; x < innerWidth; x += step) { ctx.moveTo(x + 0.5, 0); ctx.lineTo(x + 0.5, innerHeight); }
  for (let y = 0; y < innerHeight; y += step) { ctx.moveTo(0, y + 0.5); ctx.lineTo(innerWidth, y + 0.5); }
  ctx.stroke();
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
  ctx.strokeStyle = "rgba(79, 209, 255, 0.15)";
  ctx.setLineDash([4, 6]);
  ctx.beginPath();
  ctx.moveTo(player.x, player.y);
  ctx.lineTo(mouse.x, mouse.y);
  ctx.stroke();
  ctx.setLineDash([]);
}

let last = performance.now();
function frame(now) {
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;
  update(dt);
  ctx.clearRect(0, 0, innerWidth, innerHeight);
  drawGrid();
  drawAimLine();
  drawPlayer();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
