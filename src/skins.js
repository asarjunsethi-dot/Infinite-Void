// Skins: the alloy a tank is made of and the stamp on it. Only for show: a skin never changes a number.
// An alloy is one clean sweep of light laid over every painted face, so it turns and leans with the tank.
// A stamp sits on the roof of the turret and on the sides of the body.
// Each picture is painted once and reused. paintOf in net.js hands the choice to the drawing code.

// stops: where along the sweep, and how light or dark. A roof gets the sweep from corner to corner, a side
// gets it straight down, so no edge ever crosses a face at an odd angle
const sheen = (stops, x, y) => (g) => {
  const light = g.createLinearGradient(0, 0, x, y);
  for (const [at, color] of stops) light.addColorStop(at, color);
  g.fillStyle = light;
  g.fillRect(0, 0, 64, 64);
};
const alloy = (name, roof, side) => ({ name, draw: sheen(roof, 64, 64), side: sheen(side, 0, 64) });
const alloyList = [
  { name: "Paint" },
  alloy("Steel", [[0, "rgba(232,237,247,0.72)"], [0.5, "rgba(186,194,210,0.7)"], [1, "rgba(150,159,178,0.7)"]], [[0, "rgba(178,186,203,0.68)"], [1, "rgba(98,106,126,0.72)"]]),
  alloy("Chrome", [[0, "rgba(255,255,255,0.75)"], [0.42, "rgba(255,255,255,0.12)"], [0.5, "rgba(255,255,255,0.9)"], [0.58, "rgba(255,255,255,0.12)"], [1, "rgba(20,28,48,0.25)"]], [[0, "rgba(255,255,255,0.7)"], [0.4, "rgba(255,255,255,0.1)"], [0.55, "rgba(10,14,26,0.55)"], [1, "rgba(255,255,255,0.28)"]]),
  alloy("Onyx", [[0, "rgba(38,42,54,0.86)"], [0.5, "rgba(20,22,30,0.88)"], [1, "rgba(14,16,22,0.9)"]], [[0, "rgba(28,31,41,0.86)"], [1, "rgba(8,9,13,0.9)"]]),
  alloy("Pearl", [[0, "rgba(255,232,243,0.78)"], [0.5, "rgba(255,255,255,0.74)"], [1, "rgba(214,232,255,0.78)"]], [[0, "rgba(236,222,246,0.66)"], [1, "rgba(172,184,220,0.62)"]]),
  alloy("Glass", [[0, "rgba(255,255,255,0.6)"], [0.45, "rgba(255,255,255,0.04)"], [1, "rgba(255,255,255,0.22)"]], [[0, "rgba(255,255,255,0.5)"], [0.2, "rgba(255,255,255,0.05)"], [1, "rgba(255,255,255,0.2)"]]),
];

const dot = (g, x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
const shapeOf = (g, points) => { g.beginPath(); for (let i = 0; i < points.length; i += 2) g.lineTo(points[i], points[i + 1]); g.closePath(); g.fill(); };
// Drawn on a square of 64 by 64, facing up
const stampList = [
  { name: "None" },
  { name: "Star", draw: (g) => shapeOf(g, Array.from({ length: 10 }, (_, i) => { const a = i * Math.PI / 5 - Math.PI / 2, r = i % 2 ? 12.5 : 30; return [32 + Math.cos(a) * r, 34 + Math.sin(a) * r]; }).flat()) },
  { name: "Bolt", draw: (g) => shapeOf(g, [38, 2, 12, 36, 28, 36, 22, 62, 52, 24, 35, 24, 46, 2]) },
  { name: "Heart", draw: (g) => { g.beginPath(); g.moveTo(32, 59); g.bezierCurveTo(-8, 32, 6, 4, 22, 7); g.quadraticCurveTo(30, 9, 32, 18); g.quadraticCurveTo(34, 9, 42, 7); g.bezierCurveTo(58, 4, 72, 32, 32, 59); g.fill(); } },
  { name: "Skull", draw: (g) => {
    dot(g, 32, 26, 23);
    g.fillRect(20, 40, 24, 18);
    g.globalCompositeOperation = "destination-out";
    dot(g, 23, 28, 7); dot(g, 41, 28, 7);
    shapeOf(g, [32, 35, 28, 42, 36, 42]);
    g.fillRect(26, 50, 3, 9); g.fillRect(35, 50, 3, 9);
    g.globalCompositeOperation = "source-over";
  } },
  { name: "Crown", draw: (g) => { shapeOf(g, [4, 16, 18, 32, 32, 8, 46, 32, 60, 16, 54, 46, 10, 46]); g.fillRect(10, 50, 44, 7); } },
  { name: "Paw", draw: (g) => { g.beginPath(); g.ellipse(32, 44, 16, 13, 0, 0, 7); g.fill(); dot(g, 11, 28, 6.5); dot(g, 24, 15, 7.5); dot(g, 41, 15, 7.5); dot(g, 53, 28, 6.5); } },
  { name: "Moon", draw: (g) => { dot(g, 30, 32, 27); g.globalCompositeOperation = "destination-out"; dot(g, 43, 25, 22); g.globalCompositeOperation = "source-over"; } },
];

const skinPictures = new Map();
function skinOf(list, index, color = "", part = "draw") {
  const draw = list[index]?.[part];
  if (!draw) return null;
  const key = list[index].name + color + part;
  let picture = skinPictures.get(key);
  if (!picture) {
    picture = document.createElement("canvas");
    picture.width = picture.height = 64;
    const g = picture.getContext("2d");
    if (color) g.fillStyle = color;
    draw(g);
    skinPictures.set(key, picture);
  }
  return picture;
}
const alloyOf = (colors) => { const roof = skinOf(alloyList, colors.alloy); return roof && { roof, side: skinOf(alloyList, colors.alloy, "", "side") }; };
// A stamp has the color of the other half of the tank, or a clear dark or light one when both are the same
const stampOf = (colors, own, other) => skinOf(stampList, colors.stamp, own.top !== other.top ? other.top : own.glow || colors.alloy === 3 ? "#d9dfec" : shade(own.side, 0.5));

// Lays a picture over one face. a is the corner at the start of the picture, b the end of its
// width, c the end of its height
function dressFace(picture, a, b, c) {
  ctx.save();
  ctx.transform(b[0] - a[0], b[1] - a[1], c[0] - a[0], c[1] - a[1], a[0], a[1]);
  ctx.drawImage(picture, 0, 0, 1, 1);
  ctx.restore();
}
// A stamp in the middle of one standing face, wide units long and high units tall
function stampFace(picture, a, b, c, wide, high) {
  if (b[0] < a[0]) { const down = [c[0] - a[0], c[1] - a[1]]; [a, b] = [b, a]; c = [a[0] + down[0], a[1] + down[1]]; } // never mirrored
  const size = high * 0.94, u = (wide - size) / 2 / wide, v = 0.03;
  const at = (s, t) => [a[0] + (b[0] - a[0]) * s + (c[0] - a[0]) * t, a[1] + (b[1] - a[1]) * s + (c[1] - a[1]) * t];
  dressFace(picture, at(u, v), at(u + size / wide, v), at(u, v + 0.94));
}
