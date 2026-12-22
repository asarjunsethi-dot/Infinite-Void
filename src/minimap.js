// Minimal minimap in the top right corner: the arena, the lake, and a dot for every player you know of.
// It has a canvas of its own (#map), painted less often than the arena.
// Uses ctx, player, HALF and palette from game.js.

const minimap = { size: 96 };

function drawMinimap() {
  const show = phase === "play" && !player.dead;
  set("map", show, () => { el("map").style.display = show ? "block" : "none"; });
  if (!show || frames % 3) return; // 20 times per second is plenty at this size
  const s = Math.round(Math.min(minimap.size, innerWidth * 0.22));
  const scale = s / (HALF * 2);
  const dpr = window.devicePixelRatio || 1, side = Math.round(s * dpr);
  const picture = el("map"), main = ctx;
  if (picture.width !== side) { picture.width = picture.height = side; picture.style.width = picture.style.height = s + "px"; }
  ctx = picture.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, s, s);

  ctx.fillStyle = "rgba(12, 14, 18, 0.75)"; // dark backing, readable over grass
  ctx.beginPath();
  ctx.roundRect(0.5, 0.5, s - 1, s - 1, 12);
  ctx.fill();

  const dot = (e, r, color) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc((e.x + HALF) * scale, (e.y + HALF) * scale, r, 0, Math.PI * 2);
    ctx.fill();
  };
  dot({ x: 0, y: 0 }, lake.radius * scale, "rgba(79, 160, 214, 0.28)");
  // Players you can see, and whoever is marked for revenge wherever they are. Never anyone with Stealth
  for (const r of net.remotes.values()) {
    if (r.dead || hasPart(r, "stealth")) continue;
    if (marks.has(r.id)) { dot(r, 5 + Math.sin(time * 5), "rgba(255, 107, 107, 0.3)"); dot(r, 2.6, "#ff6b6b"); }
    else if (canSee(r)) dot(r, 2.2, "rgba(255, 255, 255, 0.6)");
  }
  dot(player, 3, glowOf(playerColors[net.color]));
  ctx = main;
}
