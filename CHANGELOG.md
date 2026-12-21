# Changelog

Every update to Infinite Void is recorded here, newest first.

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
