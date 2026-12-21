// Minimal minimap in the top right corner: the arena and the player only.
// Uses ctx, player, HALF and palette from game.js.

const minimap = { size: 96, margin: 14 };

function drawMinimap() {
  const s = Math.min(minimap.size, innerWidth * 0.22);
  const ox = innerWidth - s - minimap.margin;
  const oy = minimap.margin;
  const scale = s / (HALF * 2);

  ctx.fillStyle = "rgba(255, 255, 255, 0.04)";
  ctx.strokeStyle = "rgba(255, 255, 255, 0.18)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(ox + 0.5, oy + 0.5, s - 1, s - 1, 6);
  ctx.fill();
  ctx.stroke();

  const px = ox + (player.x + HALF) * scale;
  const py = oy + (player.y + HALF) * scale;
  ctx.fillStyle = palette.playerTop;
  ctx.beginPath();
  ctx.arc(px, py, 3, 0, Math.PI * 2);
  ctx.fill();
}
