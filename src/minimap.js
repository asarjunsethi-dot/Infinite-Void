// Minimal minimap in the top right corner: the arena and the player only.
// Uses ctx, player, HALF and palette from game.js.

const minimap = { size: 96, margin: 14 };

function drawMinimap() {
  const s = Math.min(minimap.size, innerWidth * 0.22);
  const ox = innerWidth - s - minimap.margin;
  const oy = minimap.margin;
  const scale = s / (HALF * 2);

  ctx.fillStyle = "rgba(12, 13, 16, 0.6)"; // dark backing, readable over grass
  ctx.strokeStyle = "rgba(255, 255, 255, 0.18)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(ox + 0.5, oy + 0.5, s - 1, s - 1, 6);
  ctx.fill();
  ctx.stroke();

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
  ctx.strokeStyle = ctx.fillStyle = playerColors[net.color].top;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(px, py);
  ctx.lineTo(px + Math.cos(player.angle) * 8, py + Math.sin(player.angle) * 8);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(px, py, 3, 0, Math.PI * 2);
  ctx.fill();
}
