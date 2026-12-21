// Minimal minimap in the top right corner: the arena and the player only.
// It has a canvas of its own (#map), painted less often than the arena.
// Uses ctx, player, HALF and palette from game.js.

const minimap = { size: 96 };

function drawMinimap() {
  const show = phase === "play" && !player.dead;
  set("map", show, () => { el("map").style.display = show ? "block" : "none"; });
  if (!show || frames % 3) return; // 20 times per second is plenty at this size
  const s = Math.round(Math.min(minimap.size, innerWidth * 0.22)), ox = 0, oy = 0;
  const scale = s / (HALF * 2);
  const dpr = window.devicePixelRatio || 1, side = Math.round(s * dpr);
  const picture = el("map"), main = ctx;
  if (picture.width !== side) { picture.width = picture.height = side; picture.style.width = picture.style.height = s + "px"; }
  ctx = picture.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, s, s);

  ctx.fillStyle = "rgba(12, 14, 18, 0.55)"; // dark backing, readable over grass
  ctx.beginPath();
  ctx.roundRect(ox + 0.5, oy + 0.5, s - 1, s - 1, 6);
  ctx.fill();

  const px = ox + (player.x + HALF) * scale;
  const py = oy + (player.y + HALF) * scale;
  // Other players you can currently see
  for (const r of net.remotes.values()) {
    if (r.dead || !canSee(r)) continue;
    ctx.fillStyle = "rgba(255, 255, 255, 0.6)";
    ctx.beginPath();
    ctx.arc(ox + (r.x + HALF) * scale, oy + (r.y + HALF) * scale, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  // Short line showing which way you face
  ctx.strokeStyle = ctx.fillStyle = glowOf(playerColors[net.color]);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(px, py);
  ctx.lineTo(px + Math.cos(player.angle) * 8, py + Math.sin(player.angle) * 8);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(px, py, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx = main;
}
