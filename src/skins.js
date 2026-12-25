// Skins: the stamp on the roof of the turret, and nowhere else. Only for show: a skin never changes a number.
// Each picture is painted once and reused. paintOf in net.js hands the choice to the drawing code.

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

// A star of stone: flat like the other stamps, with the dark side and the lighter inset of a stone (setStone in tanks.js)
function paintStoneStar(g, gems) {
  const star = (k, y) => shapeOf(g, Array.from({ length: 10 }, (_, i) => { const a = i * Math.PI / 5 - Math.PI / 2, r = (i % 2 ? 13.5 : 30) * k; return [32 + Math.cos(a) * r, y + Math.sin(a) * r]; }).flat());
  g.fillStyle = gems.dark; star(1, 36);
  g.fillStyle = gems.mid; star(1, 33);
  g.fillStyle = gems.light; star(0.56, 33);
}

const skinPictures = new Map();
// In the color that belongs to the name (mark, net.js), the color of the body, or a clear dark or light one when the turret has the same color. Null without a stamp
function stampOf(colors) {
  const { draw, name } = stampList[colors.stamp] || {}, roof = colors.turret || colors;
  if (!draw) return null;
  const stone = name === "Star" && colors.star, color = stone ? stone.glow : colors.mark && roof.top !== playerColors[0].top ? colors.mark : roof.top !== colors.top ? colors.top : roof.glow ? "#d9dfec" : shade(roof.side, 0.5), key = name + color + (stone ? "stone" : "");
  let picture = skinPictures.get(key);
  if (!picture) {
    picture = document.createElement("canvas");
    picture.width = picture.height = 64;
    const g = picture.getContext("2d");
    g.fillStyle = color;
    if (stone) paintStoneStar(g, stone); else draw(g);
    skinPictures.set(key, picture);
  }
  return picture;
}

// Lays a picture over one face. a is the corner at the start of the picture, b the end of its
// width, c the end of its height
function dressFace(picture, a, b, c) {
  ctx.save();
  ctx.transform(b[0] - a[0], b[1] - a[1], c[0] - a[0], c[1] - a[1], a[0], a[1]);
  ctx.drawImage(picture, 0, 0, 1, 1);
  ctx.restore();
}
