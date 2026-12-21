// Minimap in the top right corner: arena, scenery, view area and the player.
// Drawn in screen space. Uses ctx, camera, player, arena, HALF, TILT and scenery.

const minimap = {
  size: 168,      // pixels on screen
  margin: 16,     // distance from the screen edge
  extent: HALF + 600,  // world distance from the center shown at the map edge
};

function drawMinimap() {
  const s = Math.min(minimap.size, innerWidth * 0.3);
  const ox = innerWidth - s - minimap.margin;
  const oy = minimap.margin;
  const scale = s / (minimap.extent * 2);
  const mx = (x) => ox + (x + minimap.extent) * scale;
  const my = (y) => oy + (y + minimap.extent) * scale;

  ctx.save();

  // Panel (sea)
  ctx.beginPath();
  ctx.roundRect(ox, oy, s, s, 12);
  ctx.fillStyle = "rgba(30, 85, 100, 0.72)";
  ctx.fill();
  ctx.clip();

  // Scenery as small dots
  ctx.fillStyle = "rgba(246, 210, 172, 0.3)";
  for (const item of scenery) {
    const b = item.parts[0];
    ctx.fillRect(mx(item.x + b.dx), my(item.y + b.dy), Math.max(1.5, b.w * scale), Math.max(1.5, b.d * scale));
  }

  // Arena floor and walls
  const t = arena.wall;
  ctx.fillStyle = palette.wallTop;
  ctx.fillRect(mx(-HALF - t), my(-HALF - t), (arena.size + t * 2) * scale, (arena.size + t * 2) * scale);
  ctx.fillStyle = palette.floor;
  ctx.fillRect(mx(-HALF), my(-HALF), arena.size * scale, arena.size * scale);

  // What the camera currently shows
  const vw = innerWidth, vh = innerHeight / TILT;
  ctx.strokeStyle = "rgba(255, 255, 255, 0.85)";
  ctx.lineWidth = 1;
  ctx.strokeRect(mx(camera.x - vw / 2), my(camera.y - vh / 2), vw * scale, vh * scale);

  // Player: dot with a facing tick
  const px = mx(player.x), py = my(player.y);
  ctx.strokeStyle = palette.playerSide;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(px, py);
  ctx.lineTo(px + Math.cos(player.angle) * 9, py + Math.sin(player.angle) * 9);
  ctx.stroke();
  ctx.fillStyle = palette.playerTop;
  ctx.beginPath();
  ctx.arc(px, py, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = palette.playerSide;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.restore();

  // Border
  ctx.beginPath();
  ctx.roundRect(ox + 0.5, oy + 0.5, s - 1, s - 1, 12);
  ctx.strokeStyle = "rgba(255, 255, 255, 0.35)";
  ctx.lineWidth = 1;
  ctx.stroke();
}
