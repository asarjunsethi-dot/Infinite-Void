# Changelog

Every update to Infinite Void is recorded here, newest first.

## 0.5.0 (2026-12-21)
- Minimap in the top right corner: arena with walls, nearby islands, a white box for what the camera shows, and the player as a gold dot with a facing tick
- Minimap shrinks on narrow screens (at most 30 percent of the width)

## 0.4.0 (2026-12-21)
- Scenery: about 160 floating islands and stones in the sea around the arena, some carrying coral pillars with gold caps, blocky trees or stacked cubes
- Islands gently bob and fade down into the water; light glints shimmer on the sea
- Layout is seeded, so it is the same on every load; scenery is decorative only and does not collide

## 0.3.0 (2026-12-21)
- Art style: minimal pastel blocks with flat shading, inspired by soft isometric puzzle game palettes
- Three quarter top down camera: heights drawn upward so blocks read as 3D while W stays "up" on screen
- Player is now an extruded golden rounded block with a ground shadow
- Arena is a sandstone tiled platform with coral walls (top and front faces), floating over a teal sea
- South wall correctly hides the player when standing behind it

## 0.2.0 (2026-12-21)
- Arena: giant 4000 by 4000 square arena with a grid floor and a center mark
- Boundary walls the player cannot cross (uses the rotated square's full reach, so no corner pokes through)
- Camera follows the player smoothly; mouse aim now works in world space
- Space outside the arena is drawn as darker void

## 0.1.0 (2026-12-21)
- Player: rounded square that moves in any direction with W, A, S, D
- Movement uses acceleration, friction and a speed cap; diagonals are normalized
- Player rotates to face the mouse cursor; a dashed aim line shows the direction
- Static site (no build step) ready for Vercel
