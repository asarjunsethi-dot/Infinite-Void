# Infinite Void: notes for Claude

This file is read automatically at the start of every Claude session in this repository.
It holds the context a new chat needs. **Keep it current: at the end of every task that changes
the game, update the sections below (state, files, decisions, open items) in the same commit.**
Add, correct or remove lines so it always describes the game as it is now, not as it was.

## What the game is

A three quarter top down multiplayer arena shooter in plain HTML5 Canvas and JavaScript
(no framework, no build step). Players are small cubes that move, aim with the mouse, shoot
pellets, hide in grass like Brawl Stars bushes, and knock each other out.

Current version: see the top entry of `CHANGELOG.md`.

## How to work on it

- **Every change**: add an entry at the top of `CHANGELOG.md` (version, date, what changed),
  commit, push to the working branch, and open a pull request into `main`. One feature per
  pull request. Only merge when the user asks.
- **After every task**, give the user links to test it:
  - Test page on claude.ai: https://claude.ai/artifact/Ap7W22NxUfSSpWZ7QuKUL1
    (artifact slug `4f763609-a6d1-4702-a3a3-f58b81a63b0a`). Republish `index.html` and the
    changed `src/` files to that slug with the artifact tools. This page blocks outside
    connections, so it always runs in local multiplayer mode.
  - Live site on Vercel: https://infinite-void-wheat.vercel.app/ (deploys `main` automatically,
    so changes show here only after a pull request is merged). This is where online play works.
- **Test before pushing** with Playwright (preinstalled). Serve the folder with
  `python3 -m http.server`, open two pages in one browser context to test local multiplayer,
  and check numbers (health, positions, hidden state) plus screenshots. Report what was and
  was not tested.
- Look at screenshots of every visual change before calling it done.

## Files

| File | What it holds |
|---|---|
| `index.html` | Page, heads up text, script order (config, game, net, combat, bushes, projectiles, minimap, effects,
  progress, shapes, tree) |
| `src/config.js` | Supabase project URL and **publishable** key (public by design). Never put a secret or `service_role` key here |
| `src/game.js` | Core loop, projection `Y(y, z)`, player movement, arena and wall drawing, cube drawing (`drawBlock`) |
| `src/net.js` | Multiplayer over Supabase Realtime broadcast; falls back to a BroadcastChannel local mode linking tabs |
| `src/combat.js` | Hitboxes, collision, health, damage, regeneration, respawn, recoil (`kick`), health bars, training dummy |
| `src/bushes.js` | Grass patches as stepped green blocks, hiding check `isInBush`, spring physics |
| `src/projectiles.js` | Shooting, pellets with ghost trails, swept hit checks via `pelletHit` |
| `src/minimap.js` | Small minimal minimap: arena outline, you, visible players |
| `src/effects.js` | Show only: cube particles, screen shake, hit marker, dark and red screen edges |
| `src/progress.js` | Experience, levels, the seven stats; `tune` holds the numbers in use right now |
| `src/shapes.js` | Neutral shapes, shards, and how they stay the same for every player without a server |
| `src/tree.js` | Skill tree menu on Tab |
| `CHANGELOG.md` | Full history of every update |

## Key numbers (change them in one place)

- Arena 4000 by 4000, walls 48 thick; camera tilt `TILT = 0.8` (heights show at about 0.6)
- Player cube: size 34, height 21, hitbox circle radius 20, max speed 320
- Health 100, 8 damage per pellet, regeneration 13 per second after 3 quiet seconds,
  respawn after 3 seconds with a 1.5 second shield
  that ends early if you shoot
- Pellets: range 500 from the shooter's center (`shot.range`), speed 950, one shot per 0.16 seconds, whether clicking or holding
- Network: state sent 15 times per second; players removed after 4 seconds of silence;
  hidden players are invisible to others beyond 150 pixels

- Damage, fire rate, pellet speed, health, regeneration and move speed above are the values with no
  points spent. `statList` in `progress.js` holds what each point adds
- Level cost 30 + 30 per level (13920 in total to level 30). A bot that never misses needs 5.7 minutes
- Shapes: health 24, 56, 120, 320 and experience 10, 25, 65, 200 (`shapeKinds`)

## Skill tree plan (chosen by the user on 2026-12-21)

- Stage one (done, 0.14.0): shapes, experience, levels, stats, menu.
- Stage two: evolutions at level 5 (Sniper, Rapid, Shotgun, Brawler) and 15 (two forms each, 8 in
  total), plus named combo bonuses shown in the menu (example: 5 move speed and 5 body damage gives
  Battering Ram).
- Stage three: evolution at level 30, 16 final forms, each with a new body and one ability on the
  right mouse button or Space with a cooldown.
- Ranges: Shotgun 300, Rapid 480, Sniper 700 with a slightly zoomed out camera, Brawler very short.
- Evolutions and major skills change the body; plain stat points stay invisible.
- Limits: level cap 30, 7 points per stat, and each path carries a built in weakness.
- Knocked out: lose half the level and choose again. The full tree opens on a key (Tab), no quick panel.
- The user plays and corrects each stage before the next begins.

## Decisions already made (and why)

- Art: minimal flat shaded blocks; charcoal arena floating in a black void; no scenery outside.
  Things are cubes, not rounded prisms.
- Light comes from the upper left: brighter left faces, shadows to the lower right.
- Aim is taken at pellet height (`shot.height`), so pellets pass exactly through the cursor.
- Remote players are drawn ahead of their last message by their speed (`lead` in `updateNet`).
- Three quarter view instead of isometric, so W is always up on screen and mouse aim is direct.
- Your own health is a fixed bar at the bottom center (the user found bars near the cube cluttered).
  Others: name above, bar below (only while hurt), damage numbers to the right.
- Cubes are drawn by `drawBox` and `paintBlock`; the barrel and visor show where a player aims.
- Multiplayer is client authoritative: each player's own game applies damage it receives.
  Fine for testing; needs server checks before a public release (open item).
- The training dummy is local only, for testing combat alone.

## Multiplayer setup

- Supabase project: `https://ghplkxntgfymzixubzxu.supabase.co`, channel `infinite-void-arena`.
  No database tables are used.
- supabase-js 2.119.2 is loaded from jsdelivr only when settings are present.
- The cloud environment "Infinite-Void" allows the Supabase host, the Vercel site and
  cdn.jsdelivr.net, so real two browser tests can run against the live site.
- Free Supabase projects pause after about a week idle: if online play stops, restore it in
  the Supabase dashboard.

## Verified

- 2026-12-21: live site tested with two separate browsers: supabase-js loaded from jsdelivr,
  both online, positions synced, shots dealt damage and both agreed on health.

- 2026-12-21 (0.12.0): two pages in local mode: aim, fire rate, damage, knock out, shield, hiding,
  sync error and respawn position. Also tested on the live site with two
  browsers: 8.2 pixels average position error, health and shield agree.
- 2026-12-21 (0.13.0): range edge (hit at 515, miss at 535), same reach at 20, 60 and 240 frames
  per second, health shown by both players. Local mode only.

- 2026-12-21 (0.14.0): three pages in local mode: same shapes for all, shared experience (39 and 26 of
  65), shard pickup, late joiner, repair of lost messages, stats, caps, crash knock out, losing half.
  Not yet tested over the real server.

## Open items

- Server side checks against cheating.
- Two of the 120 shapes start inside grass (no clear spot in their square); harmless.
- Ideas raised but not built: enemies or bots, scores, damage and fire rate tuning if fights
  feel too short (currently about 2 seconds to knock someone out).
