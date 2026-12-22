// Skins: the pattern and the alloy of a tank. Both are pictures laid over the painted faces of the body and
// turret, so they turn and lean with the tank. Only for show: a skin never changes a number.
// Each picture is painted once and reused (skinOf). paintOf in net.js hands the choice to the drawing code.

// Drawn on a square of 64 by 64, in the color of the other half of the tank
const patternList = [
  { name: "Plain" },
  { name: "Stripes", draw: (g) => { for (const y of [8, 40]) g.fillRect(0, y, 64, 14); } },
  { name: "Split", draw: (g) => g.fillRect(0, 0, 64, 32) },
  { name: "Checker", draw: (g) => { for (let i = 0; i < 16; i++) if ((i + (i >> 2)) % 2) g.fillRect((i % 4) * 16, (i >> 2) * 16, 16, 16); } },
  { name: "Hazard", draw: (g) => { for (let x = -64; x < 64; x += 32) { g.beginPath(); g.moveTo(x, 64); g.lineTo(x + 16, 64); g.lineTo(x + 80, 0); g.lineTo(x + 64, 0); g.fill(); } } },
  { name: "Camo", draw: (g) => { for (const [x, y, w, h] of [[0, 4, 22, 12], [12, 14, 18, 12], [40, 0, 14, 18], [50, 14, 14, 10], [4, 38, 14, 18], [16, 46, 20, 12], [38, 32, 20, 12], [46, 42, 12, 14]]) g.fillRect(x, y, w, h); } },
  { name: "Dots", draw: (g) => { for (let i = 0; i < 9; i++) { g.beginPath(); g.arc(11 + (i % 3) * 21, 11 + Math.floor(i / 3) * 21, 6, 0, 7); g.fill(); } } },
  { name: "Circuit", draw: (g) => { g.lineWidth = 4; for (const [x, y, u, v] of [[0, 12, 26, 28], [64, 20, 40, 8], [0, 48, 34, 60], [64, 50, 44, 38]]) { g.beginPath(); g.moveTo(x, y); g.lineTo(u, y); g.lineTo(u, v); g.stroke(); g.beginPath(); g.arc(u, v, 4.5, 0, 7); g.fill(); } } },
];

const sheen = (g, stops) => {
  const light = g.createLinearGradient(0, 0, 64, 64);
  for (const [at, color] of stops) light.addColorStop(at, color);
  g.fillStyle = light;
  g.fillRect(0, 0, 64, 64);
};
const alloyList = [
  { name: "Paint" },
  { name: "Steel", draw: (g) => { // brushed: fine lines along the tank and one soft shine
    for (let y = 0; y < 64; y += 2) { g.fillStyle = (y * 7) % 5 < 2 ? "rgba(255,255,255,0.16)" : "rgba(20,26,40,0.16)"; g.fillRect(0, y, 64, 1.2); }
    sheen(g, [[0, "rgba(200,212,232,0.35)"], [0.45, "rgba(255,255,255,0.42)"], [0.55, "rgba(120,134,160,0.3)"], [1, "rgba(60,70,92,0.4)"]]);
  } },
  { name: "Chrome", draw: (g) => sheen(g, [[0, "rgba(255,255,255,0.75)"], [0.22, "rgba(255,255,255,0.1)"], [0.42, "rgba(10,14,26,0.55)"], [0.5, "rgba(255,255,255,0.85)"], [0.6, "rgba(255,255,255,0.12)"], [0.86, "rgba(10,14,26,0.4)"], [1, "rgba(255,255,255,0.5)"]]) },
  { name: "Carbon", draw: (g) => {
    g.fillStyle = "rgba(12,14,20,0.62)";
    g.fillRect(0, 0, 64, 64);
    for (let i = 0; i < 64; i++) { g.fillStyle = (i + (i >> 3)) % 2 ? "rgba(255,255,255,0.13)" : "rgba(0,0,0,0.28)"; g.fillRect((i % 8) * 8, (i >> 3) * 8, 8, 8); }
  } },
  { name: "Damascus", draw: (g) => {
    g.fillStyle = "rgba(40,46,60,0.35)";
    g.fillRect(0, 0, 64, 64);
    g.lineWidth = 2.2;
    for (let k = -1; k < 9; k++) {
      g.strokeStyle = k % 2 ? "rgba(255,255,255,0.4)" : "rgba(10,12,20,0.4)";
      g.beginPath();
      for (let x = 0; x <= 64; x += 4) g.lineTo(x, k * 8 + 4 + 5 * Math.sin(x / 9 + k * 0.9));
      g.stroke();
    }
  } },
  { name: "Crystal", draw: (g) => {
    for (const [shape, a] of [[[0, 0, 40, 0, 22, 30], 0.5], [[40, 0, 64, 0, 64, 26, 22, 30], 0.18], [[0, 0, 22, 30, 0, 50], 0.12], [[22, 30, 64, 26, 46, 64], 0.36], [[0, 50, 22, 30, 46, 64, 0, 64], 0.55]]) {
      g.fillStyle = `rgba(255,255,255,${a})`;
      g.beginPath();
      for (let i = 0; i < shape.length; i += 2) g.lineTo(shape[i], shape[i + 1]);
      g.fill();
    }
  } },
];

const skinPictures = new Map();
function skinOf(list, index, color = "") {
  const draw = list[index]?.draw;
  if (!draw) return null;
  const key = list[index].name + color;
  let picture = skinPictures.get(key);
  if (!picture) {
    picture = document.createElement("canvas");
    picture.width = picture.height = 64;
    const g = picture.getContext("2d");
    g.fillStyle = g.strokeStyle = color || "#000";
    draw(g);
    skinPictures.set(key, picture);
  }
  return picture;
}
// The pictures for one half of a tank: its pattern in the color of the other half, then its alloy
function skinFor(colors, own, other) {
  const mark = own.top === other.top ? shade(own.side, own.glow ? 2.4 : 0.8) : other.top;
  return [skinOf(patternList, colors.pattern, mark), skinOf(alloyList, colors.alloy)].filter(Boolean);
}

// Lays the pictures over one face. a is the corner at the start of the picture, b the end of its
// width, c the end of its height; tall is how much of the height is used, so marks are never squashed
function dressFace(pictures, a, b, c, tall = 1) {
  for (const picture of pictures) {
    ctx.save();
    ctx.transform(b[0] - a[0], b[1] - a[1], c[0] - a[0], c[1] - a[1], a[0], a[1]);
    ctx.drawImage(picture, 0, 0, 64, 64 * tall, 0, 0, 1, 1);
    ctx.restore();
  }
}
