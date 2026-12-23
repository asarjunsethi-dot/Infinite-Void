// The lake in the middle of the arena. Water slows tanks down, and purple hexagons (shapes.js) keep
// rising from it, guarded by the stronger bots (bots.js).
// Uses HALF, TILT, Y, ctx and time from game.js.

const lake = {
  radius: 540,  // on average; the shore is uneven
  slow: 0.62,   // speed in the water
  deep: 9,      // how far the surface lies below the floor
};
// Distance from the middle to the shore, in the direction a
const shoreAt = (a) => lake.radius + 26 * Math.sin(3 * a + 0.6) + 16 * Math.sin(5 * a + 2.1) + 8 * Math.sin(9 * a);
const inLake = (x, y, pad = 0) => {
  const d = Math.hypot(x, y);
  return d < lake.radius + 52 + pad && d < shoreAt(Math.atan2(y, x)) + pad;
};
const wading = (e) => !e.flying && e.ship == null && // ships float above it
  inLake(e.x, e.y, -10);
const wade = (e) => (wading(e) && !hasPart(e, "hydro") ? lake.slow : 1);

const shore = Array.from({ length: 96 }, (_, i) => {
  const a = i * Math.PI * 2 / 96, r = shoreAt(a);
  return [Math.cos(a) * r, Math.sin(a) * r];
});
// The shore as a closed line on the screen: grown by pad, lowered by drop
function shorePath(pad = 0, drop = 0) {
  ctx.beginPath();
  for (const [x, y] of shore) {
    const f = 1 + pad / lake.radius;
    ctx.lineTo(x * f, Y(y * f) + drop);
  }
  ctx.closePath();
}

// Short bright dashes that drift over the surface, always in the same places so nothing flickers
const glints = Array.from({ length: 70 }, (_, i) => {
  const a = i * 2.39996, r = Math.sqrt((i + 0.5) / 70) * lake.radius * 0.93;
  return { x: Math.cos(a) * r, y: Math.sin(a) * r, len: 16 + (i * 37 % 30), at: i * 1.7 };
});

// The still part, painted once and reused: filling a shape this big anew costs as much as the rest of a frame
const LAKE_W = lake.radius + 90, LAKE_H = LAKE_W * TILT + 10;
let stillWater = null, fine = 0; // fine: pixels per world unit, those of the screen, so it can be copied without smoothing
function paintStillWater() {
  fine = Math.min(2.5, sharpFor());
  stillWater = document.createElement("canvas");
  stillWater.width = LAKE_W * 2 * fine;
  stillWater.height = LAKE_H * 2 * fine;
  const main = ctx;
  ctx = stillWater.getContext("2d");
  ctx.scale(fine, fine);
  ctx.translate(LAKE_W, LAKE_H);
  // A pale edge of stone, then the bank you look down on at the far side
  shorePath(14);
  ctx.fillStyle = "#2f343f";
  ctx.fill();
  shorePath();
  ctx.fillStyle = "#101a26";
  ctx.fill();
  shorePath();
  ctx.clip();
  shorePath(0, lake.deep);
  const water = ctx.createRadialGradient(0, 0, 60, 0, 0, lake.radius + 40);
  water.addColorStop(0, "#1c2f52");
  water.addColorStop(0.62, "#23466b");
  water.addColorStop(0.9, "#2d6484");
  water.addColorStop(1, "#3d8199");
  ctx.save();
  ctx.scale(1, TILT);
  ctx.fillStyle = water;
  ctx.fill();
  ctx.restore();
  // Foam where the water meets the bank
  shorePath(-3, lake.deep);
  ctx.strokeStyle = "rgba(214, 240, 255, 0.4)";
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx = main;
}
function drawLake() {
  if (Math.abs(camera.x) > LAKE_W + view.w / 2 || Math.abs(camera.y) * TILT > LAKE_H + view.h / 2) return;
  // A sharper one than needed stays: painting it is a hitch, and focusing or a lower quality would ask for it all the time
  const wanted = Math.min(2.5, sharpFor()), even = Math.abs(fine / (view.scale * view.dpr) - 1) < 0.15;
  if (wanted > fine * 1.15 || wanted < fine * 0.5) paintStillWater();
  // Only the part in view
  const x = Math.max(-LAKE_W, camera.x - view.w / 2 - 12), y = Math.max(-LAKE_H, camera.y * TILT - view.h / 2 - 12);
  const w = Math.min(LAKE_W, camera.x + view.w / 2 + 12) - x, h = Math.min(LAKE_H, camera.y * TILT + view.h / 2 + 12) - y;
  ctx.imageSmoothingEnabled = !even;
  if (w > 0 && h > 0) ctx.drawImage(stillWater, (x + LAKE_W) * fine, (y + LAKE_H) * fine, w * fine, h * fine, x, y, w, h);
  ctx.imageSmoothingEnabled = true;
  // Rings of light that wander toward the shore
  ctx.lineWidth = 2;
  for (let k = 0; k < 3; k++) {
    const part = calmMotion.matches ? k / 3 : (time * 0.05 + k / 3) % 1;
    ctx.strokeStyle = `rgba(170, 220, 255, ${(0.13 * Math.sin(Math.PI * part)).toFixed(3)})`;
    shorePath(-lake.radius * (1 - part) * 0.7 - 16, lake.deep);
    ctx.stroke();
  }
  ctx.lineCap = "round";
  ctx.lineWidth = 2;
  for (const g of glints) {
    const drift = calmMotion.matches ? 0 : Math.sin(time * 0.35 + g.at) * 16;
    if (!nearCamera(g.x + drift, g.y, 40)) continue;
    const lit = 0.5 + 0.5 * Math.sin(time * 0.9 + g.at);
    ctx.strokeStyle = `rgba(190, 230, 255, ${(0.05 + 0.2 * lit * lit).toFixed(3)})`;
    ctx.beginPath();
    ctx.moveTo(g.x + drift - g.len / 2, Y(g.y) + lake.deep);
    ctx.lineTo(g.x + drift + g.len / 2, Y(g.y) + lake.deep);
    ctx.stroke();
  }
}

// Rings on the water around something that stands in it
function drawRipples(x, y, r, strength = 1) {
  const still = calmMotion.matches;
  for (let k = 0; k < 2; k++) {
    const part = still ? 0.3 + k * 0.4 : (time * 0.55 + k / 2 + x * 0.01) % 1, size = r * (1 + part * 0.55);
    ctx.strokeStyle = `rgba(200, 234, 255, ${(0.42 * (1 - part) * strength).toFixed(3)})`;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(x, Y(y) + 3, size, size * TILT, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
}
// The water in front of a tank that stands in it, painted over its lower edge
function drawWaterline(e) {
  const r = (e.radius || combat.radius) + 7;
  ctx.fillStyle = "rgba(45, 100, 140, 0.62)";
  ctx.beginPath();
  ctx.ellipse(e.x, Y(e.y) + 7, r, r * TILT, 0, 0.12, Math.PI - 0.12);
  ctx.quadraticCurveTo(e.x, Y(e.y) + r * TILT * 0.75, e.x + r * 0.99, Y(e.y) + 10);
  ctx.fill();
  ctx.strokeStyle = "rgba(220, 244, 255, 0.6)";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.ellipse(e.x, Y(e.y) + 7, r, r * TILT, 0, 0.12, Math.PI - 0.12);
  ctx.stroke();
}
