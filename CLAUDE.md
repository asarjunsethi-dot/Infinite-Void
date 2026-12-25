# VOID: notes for Claude

This file is read automatically at the start of every Claude session in this repository.
It holds the context a new chat needs. **Keep it current: at the end of every task that changes
the game, update the sections below (state, files, decisions, open items) in the same commit.**
Add, correct or remove lines so it always describes the game as it is now, not as it was.

## What the game is

The game is called **VOID** (renamed from Infinite Void in 0.17.0). The repository, the web addresses,
the server channel and the saved profile key keep the old name on purpose.

A three quarter top down multiplayer arena shooter in plain HTML5 Canvas and JavaScript
(no framework, no build step). Players are small cubes that move, aim with the mouse, shoot
pellets, hide in grass like Brawl Stars bushes, and knock each other out. They pick a name, a
color and one of four classes (Normal, Tank, Sniper, Shotgun).

Current version: see the top entry of `CHANGELOG.md`.

## How to work on it

- **Every change**: add an entry at the top of `CHANGELOG.md` (version, date, what changed), set the same
  version in `boot.version` (`src/boot.js`, shown at the bottom of the title),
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
| `index.html` | Page, heads up text, the screens, script order. Game scripts carry `data-game`; their number is `boot.files` |
| `src/boot.js` | The version number. Loading bar: counts arriving scripts, reports a failed one. Also `uiScale`, the size of the screens |
| `src/classes.js` | `classList`: every number and model part of the four classes, `classOf(e)` |
| `src/parts.js` | Evolution parts: `partList` (numbers, cost), `evolutions`, `EVOLVE_AT` (the six levels), `finals` (fourth), `masters` (fifth), `awakened` (sixth) and `nextParts` (choices of each class), `formOf`, how each part looks (`looks`: rows of boxes, discs, six sided pieces and wedges; the dome in `paintBubble`) |
| `src/evolve.js` | Evolution in a fight: `evolve(choice)`, what every part does each frame, `landed` and `hitDamage` (what a shot does when it hits), trails, bursts, mines, fields, their messages |
| `src/masters.js` | Master forms (level 75): `bolts` that hunt a target (`boltKinds`), rings, stone, waves, `eruptions` (cubes rising from the floor), their messages (`sendMaster`, `receiveMaster`), moving pieces on the tank (`paintOrbit`, `paintMasterTop`) |
| `src/awaken.js` | Awakened elements at level 100: Phoenix (`updateFeathers`, `flingWings`; `featherOf` is where each spine sits, on the tank and as it leaves), Glacier (`stopOnIce`), Colossus (`updateBoulders`, `hurl`), Tempest (`bendShot`), their messages and how they look (`paintAwakened`, painted once behind and once before the tank) |
| `src/ships.js` | The sixteen Ascendant tanks (called ships in the code): `shipList` (`arms`: name and numbers of each class), `shipBodies` (health and speed of each class), `shipOf(e)`, `jetOf`, `strengthOf`, and everything painted (`shipArt`, wrapped, because all files share their names). `hulls[class](element)` builds each tank from `slab`, `tracks`, `turret`, `barrel`, `fan`; `TIPS` says where each muzzle ends |
| `src/ascend.js` | Ascending (`canAscend`, `mayAscend`, `askAscend`), the four attacks (`updateShipFire`, `updateStream`, `openRift`, `strikeThunder`), their messages (`shipNews`, `receiveShip`, `receiveCast`) |
| `src/passives.js` | Passive skills of the Ascendants in a fight: fires and flying ash (`ashen`), heat (`kiln`), the block of ice (`cryo`), halved healing (`lock`), plates of stone (`bedrock`), the second Rift (`aftershock`), faster charge (`slip`), rings (`coil`), domes of glass (`DOMES`, `glassTakes`, `updateGlass`, `receiveGlass`), `receiveHeat`, `receiveIce`, `receiveStone`, the ring of heat, and at its end the Snipers (`sniperNews`, `sniperState`, needles, Standing Stones). Numbers in `skillList` and levels in `SKILL_AT` (`ships.js`), parts in `ashenParts`, `kilnParts`, `cryoParts`, `lockParts`, `bedrockParts`, `aftershockParts`, `slipParts`, `coilParts`, `glassParts` (`dome`) there |
| `src/shotguns.js` | Skills of the Shotguns: `struckFoe`, `meltTogether`, `dragCloser`, `holdWire`, `platesTake`, `ramCrash`, `tailSpeed`, their messages (`shotgunNews`, `receiveShotgun`), short pictures (`flash`), what the parts show (`shotgunState`) |
| `src/strikes.js` | The thirteen kinds of attack that are neither a stream nor Rift or Thunder (`strikeKinds`: `begin`, `step`, `choose`), being thrown (`throwAway`), and how they and Furnace look (`strikeArt`: `floor`, `items`, `sky`, `charge`) |
| `src/gifts.js` | The gifts of the elements at level 180 (`GIFTS`, numbers in `skillList`, `ships.js`): stars and boulders (`updateMinions`, `sendMinion`, `receiveMinion`), the orb (`updateOrb`), flying (`updateAir`, `flyNow`, `aloft`, `flightWay`), their messages (`giftNews`, `receiveGift`) and how they look (`giftArt`) |
| `src/elements.js` | The four elements (level 30): what each does to a shot (`ignite`, `addFrost`, `splitRock`, `rideWind`), their pictures (`artOf`), auras, icebergs and molten metal on targets, smoke and mist (`puffs`). Numbers are in `partList` |
| `src/tanks.js` | How a tank is painted. Both halves are pictures kept for every step of a turn (`paintHalf`, `tankPicture`); what moves by itself is painted on top |
| `src/prefs.js` | Saved choices of the settings: volume, quality, frame limit, frame rate, shake, damage numbers (`setPref`) |
| `src/lake.js` | The lake: shape (`shoreAt`, `inLake`), slowing (`wade`), drawing, ripples. Its still part is one picture, copied without smoothing for speed |
| `src/bots.js` | Bots: `botKinds` (all numbers of the nine kinds), what they notice (`senses`, `noticed`, `nearLake`), how each kind fights (`fights`, by `style`), the host that moves them, their messages, mortar `shells` |
| `src/creatures.js` | How the bots look that are neither tanks nor drones (`creatures`), and the shells of the mortar |
| `src/board.js` | Leaderboard, count of players, `bounty` (what a knock out pays), revenge `marks` |
| `src/skins.js` | Stamps, on the turret roof only |
| `src/tree.js` | The skill tree overlay (`input.help` is true while it is open). `#treeRows` scrolls through two pages: the tank, and the four Ascendants of your class, each with its skills stacked below it (`updateShipPage`, `skillsAt`); `measureTree` sets heights and fading edges. Pointing is worked out from positions, because names you cannot pick let clicks through |
| `src/settings.js` | Settings window: a page of choices (`choiceList`) and a page with one key per action (`bindKey` trades keys), labels on tiles (`data-key`), full screen (`setFull`) |
| `src/test.js` | Tools of the tester (`isTester` in `net.js`: the name Arjun, unless the switch in the settings, `prefs.tools`, is off; on by default since 0.54.0): `testBuild`, the row of classes in the tree |
| `tools/balance.js` | `node tools/balance.js`: simulated duels between builds of one class, about 20 seconds. Run it after changing any number of a part or stat |
| `src/screens.js` | `phase` flow (loading, title, play), title, class choice, customize window, saved profile, knocked out screen, `enterArena` |
| `src/config.js` | Supabase project URL and **publishable** key (public by design). Never put a secret or `service_role` key here |
| `src/game.js` | Core loop, projection `Y(y, z)`, player movement, arena and wall drawing, solids (`drawPrism`, `drawSmallPrism`), equal view on every screen (`view`), automatic resolution (`keepSmooth`) |
| `src/sound.js` | All sound, made from tones and noise (`sounds` table, `playSound(name, x, y)`), mute |
| `src/songs.js` | The three songs as notes (`songs`), the instruments and drums, and the synthesizer (`makeSong`). Runs as a worker; not in `index.html` on purpose. All its names are wrapped, only `songBook` is seen outside |
| `src/music.js` | Which song is heard (`places`, `songFor`), the change between songs, `musicLoudness`, `setMusic` |
| `tools/songs.js` | `node tools/songs.js folder`: writes the songs as sound files and reports a part whose bars do not add up |
| `src/mobile.js` | Phones and tablets: sticks, tap to shoot, `thumbAim`, aim help, camera lean (`thumbLook`), taps of a second finger, vibration, full screen on Play. `setTouch` switches `input.touch` and `body.mobile` |
| `src/mobile.css` | The whole layout for touch, only under `.mobile`. Computers never see it |
| `manifest.json`, `src/icon.png` | For adding the game to a Home Screen |
| `src/guard.js` | Protection against broken and forged messages: `inList`, `within`, allowances (`allowed`, `spend`), `mayShoot`, `mayAttack`, ids of players, `recover` after a frame that failed |
| `vercel.json`, `.vercelignore` | Security headers of the website, and the files it does not serve |
| `src/input.js` | Mouse and keyboard turned into one `input` object (touch fills it from `mobile.js`). The `actions` list and the keys in use (`binds`). Add new controls here |
| `src/aim.js` | Aim direction, spread, focus, target finding, reticle, Mark (`updateMark`, `steer`) |
| `src/net.js` | Multiplayer over Supabase Realtime broadcast; falls back to a BroadcastChannel local mode linking tabs |
| `src/combat.js` | Hitboxes, collision, health, damage, regeneration, respawn, where a life starts (`clearSpot`), recoil (`recoil` moves barrels and turret, `kick` is a jolt that is only seen, `pushBack` moves the tank), the great bubble (`coverOf`), health bars |
| `src/bushes.js` | Grass patches as stepped green blocks, hiding check `isInBush`, spring physics |
| `src/projectiles.js` | Shooting, glowing pellets, swept hit checks via `pelletHit` |
| `src/minimap.js` | Minimap: the lake and dots, no directions. Marked players always show |
| `src/effects.js` | Show only: cube particles, rings, tanks blowing up (`wreck`: pieces and scorch marks), arrivals (`arrive`), hit direction, screen shake, glows (`drawGlow`), screen edges (`#shade`, `#hurt`) |
| `src/progress.js` | Experience, levels, the four stats; `tune` holds the numbers in use right now |
| `src/shapes.js` | Neutral shapes, shards, and how they stay the same for every player without a server |
| `src/hud.js` | All screen text and bars as page elements: dock, stat tiles, evolution cards, messages |
| `design/ascension.html` | Designs of the planned Ascension, a page of its own. Not part of the game |
| `design/gifts.png` | Pictures of the four gifts of level 180, taken in the game (0.60.0: the boulders still lie on the floor) |
| `CHANGELOG.md` | Full history of every update |

## Key numbers (change them in one place)

- Arena 4000 by 4000, walls 48 thick; camera tilt `TILT = 0.8` (heights show at about 0.6)
- Per class (health, damage, range, speed, hitbox, model): `classList` in `classes.js`. All tanks are
  20 high (body 10, turret above)
- Regeneration starts after 3 quiet seconds; the player may return 3 seconds after a knock out, with a 1.5 second shield
  that ends early if you shoot
- Range is measured from the shooter's center; clicking is never faster than holding
- Aim (`aimRules`): spread grows per shot (class `spread`) up to 4 degrees, focus keeps 15% of it at 60% speed
- Points: one every second level up to 40, then one every tenth up to 70 (20 by level 40, 23 at most), six ranks per stat
- View: every screen shows an area of 1280 by 720 units
- Lake: radius 540, speed times 0.62, 27 hexagons of four sizes (`lakeStock`), back within 5 to 40 seconds. Bots: up to 26
- New player shield: 300 seconds (`combat.rookie`). Knock out: 60 + 40 per level + 1.5 per level squared, up to half more against higher levels, double for revenge
- Network: state sent 15 times per second; players removed after 4 seconds of silence;
  hidden players are invisible to others beyond 150 pixels

- Class numbers are the values with no points spent; ranks multiply them. `statList` in `progress.js` holds what each point adds
- Evolutions at levels 5, 15, 30, 50, 75, 100 (`EVOLVE_AT` in `parts.js`)
- Highest level: 150 for a tank, 100 for a ship (`topLevel`). Every level after 100 costs 1500.
- Level cost 30 + 30 per level. In total to level 5: 420, 15: 3570, 30: 13920, 50: 38220, 75: 85470, 100: 151470
- Recoil (class `push`, `kick`, `slide`, `settle`): a shot shoves 18 units (Sniper), 16 (Shotgun), 2.5 (Normal), 1 (Tank)
- A bot that never misses needs 6.1 minutes to level 30; 40 is not measured
- Shapes: health 24, 56, 120, 320 and experience 10, 25, 65, 200 (`shapeKinds`)

## Skill tree plan (chosen by the user on 2026-12-21)

- **Levels since 0.45.0: 5, 15, 30, 50, 75, 100** (chosen by the user from three proposals). The entries below name the levels of their time: 10, 25, 40, 65, 90, 100.
- Stage one (done, 0.14.0, rebuilt in 0.15.0): shapes, experience, levels, stats.
- Classes (done, 0.16.0): the user asked for Normal, Tank, Sniper and Shotgun, picked at the title only. This replaces the evolution at level 5.
- Stage two (done, 0.23.0): the user moved the evolutions to levels 10 and 25 and asked for parts on the body and a skill
  tree on Tab. Two choices each time, 16 builds. Since 0.27.0 every part belongs to one class and one branch (24 parts, none twice). `player.evo` holds the choices (0 or 1); `classOf` returns the class
  with its parts on, so every number, limit and picture follows by itself.
- Elements (done, 0.28.0, rebuilt in 0.30.0): at level 40, fire, water, earth or air, the same four for every class (asked by the user as one set).
  Since 0.30.0 they change the main shots and there is no special attack or key any more (asked by the user).
  `evo` holds 0 to 3 for the third choice.
- Final forms (done, 0.33.0): at level 65 the part of level 10 grows by itself, because there is nothing to choose (`growUp`). `evo` gets a fourth
  entry, always 0. The first part stays in `parts` and the form is added, so `hasPart` is true for both. A tester picks it in the tree.
- Master forms (done, 0.38.0): at level 90 the part of level 25 grows by itself. `evo` gets a fifth entry, always 0. `masterOf(e, secondPart)` gives
  its numbers, `numberOf` the number that counts (blast, mine, pull, field).
- Awakened elements (done, 0.43.0): at level 100 the element of level 40 grows by itself into a physical piece with a passive skill. `evo` gets a sixth entry,
  always 0. The user asked for "new elemental physical powerups", "passive skills" and level 100; the four forms, their names and the rule that the element grows are my reading.
- Not built, only if the user asks: named combo bonuses.
- Evolutions and major skills change the body; plain stat points stay invisible.
- Limits: level cap 100 (150 since 0.47.0), 6 ranks per stat, and each path carries a built in weakness.
- Knocked out: half the level and points to spend again, or Home and level 1. The user first chose a full
  tree on Tab, then asked for minimal tiles that appear only with a point to spend, then (0.23.0) for the evolution tree on Tab.
- The user plays and corrects each stage before the next begins.

## Ascension (asked by the user on 2026-12-23, designs approved, built in three steps)

- **Step one (0.47.0) and step two (0.48.0) are built**: the climb to 150, ascending, the white circle, and all sixteen attacks (the class decides; `player.cls` is kept on a ship for this).
  **Step three**: the skill tree with sixteen skills, and the circle that fills as the last skill charges (now always full). Each step waits until the user has played the one before.
- **Ships are not a class** (the user, 0.47.1: "not a separate class! Add onto the skill tree, just make it scrollable, make old info disappear as you scroll and reappear! Don't add them to the title screen!"). Never show a ship on the title or in a row of classes;
  everything about them goes into the tree, and the skills of step three will be further rows there. My choice: a ship earned before (`profile.ships`) can be picked in the tree at any level, or "permanent" would mean nothing. `player.past` keeps the parts of the tank for the tree.
- A canvas refuses swipes (`touch-action: none` for all of them), so a picture inside something that scrolls needs `touch-action: inherit`.
- `player.ship` is a place in `shipList` or null. `classOf` returns its `form`, so stats, limits and health follow by themselves. Never test it with `!e.ship`: Fire is 0. `evo` is empty on a ship.
- Approved: permanent, saved in the browser (`profile.ships`), and 1500 experience for every level after 100.
- Asked for: at level 150 an achievement "Ascension"; the player starts again at level 1 as an Ascendant, a new ship shaped by its element, with a new attack, a glowing white magic circle, the same four stats from zero,
  and a new skill tree with four skills that follow class and element.
- Streams (Sunbeam, Water pump) travel in the state (`o` ship, `p` charge, `pm` strength while it flows), so a lost message costs nothing. Rift and Thunder are one `cast` each. For Thunder the shooter names who was struck, because nothing flies that could
  be seen coming; the others only believe what is possible (reach, direction, pace).
- My choices: ships float over the lake without slowing; stats multiply, so a new ship is only as strong as a tank of level 15, not 30 as planned: at 30 it would beat full tanks almost always by its level 40. `strengthOf` turns a ship's level into
  that of a tank for the pay of a knock out. The card waits until all points are spent, because it shares its place with the tiles.
- The designs are in `design/ascension.html` (moving previews of the 4 ships, 16 attacks and the skills), also at https://claude.ai/artifact/24o3BZXHiRKFPUV1wScrpK. The website does not serve that folder.
- For step three: skills at 5, 15, 30, 60, all without keys.
- The four ships of 0.47.0 (Seraph, Leviathan, Monolith, Zephyr) were replaced by sixteen tanks in 0.49.0. The user asked for better
  lightning and rock than the first drawings, and for a smaller white circle (48 units instead of 63).
- 0.48.0, rules of the attacks: every game works out the same flight from the message (`seed` in `beginStrike`), and the victim's game decides about damage and being thrown. Only Skylance and Arc web name who was struck (`choose`), because nothing flies there.
  Everything goes by `f.age`, never by the length of a frame. Numbers in `shipList`: `full` is how many pieces of one attack hurt the same target fully (the rest a quarter): without it one Cluster did over 200 damage at once. Whoever is thrown tires (`thrown`).
  My choices: the bodies per class, all numbers, and that Obelisk rises where the cursor is (on a phone at the enemy in front of the thumb).
- Any model of a ship made by hand needs `cls` too (`shipModel`), or `shipOf` finds no attack and the game stops.
- Asked next: the water ends round, no cracks in the floor for Rift, far richer pictures for Corona, Daybreak and the like (all skills of 30 and 60 were redrawn), and real parts on the ship for the class skill:
  Twin cast two side guns, Bastion four shield plates, Farsight a long barrel with a lens, Blink two engines and blades. How many of these large effects run smoothly at once in the game is not measured.
- The user first asked to "make ascendents normal class for each class of tank", then (newest) for unique attacks for each class. So the class decides the attack and the skill of level 15, the element decides the ship, and all ships
  have one size. Sixteen attacks (Fire, Water, Earth, Air): Normal Sunbeam, Water pump, Rift, Thunder; Tank Furnace, Tidal wave, Boulder, Thunderclap; Sniper Comet, Ice lance, Obelisk, Skylance; Shotgun Cluster, Ice fangs (Bubble burst until 0.49.0), Shrapnel, Arc web.
  Comet is round everywhere (ball, tail, embers), asked by the user.
  The twelve new ones and their names are my proposals. In the page they are the table `A` (name, text, length, best moment, function).
- Level 60 at the user's request: Maelstrom became Hailstorm, Thunderhead became Static charge (no cloud, no rain), Daybreak was redrawn (a sun half sunk into the floor). The level 5 skill of Air is called Sparks now, because Static was taken.

- **Rebuild of the Ascendants, asked by the user on 2026-12-23**: "similar to levels 1-100", each class with its own design, unique upgrades and a new skill tree, **one level at a time: pictures, their word, build, play, next level**. It replaces step three above.
  - **Level 1 is built (0.49.0)**, approved with "breaker doesn't need teeth of ice, update it and add it to the game and merge everything". Pictures: https://claude.ai/artifact/YNKcjVwFKAFyjjWorNuCj3
  - **0.50.0, asked by the user in four messages**: all Ascendants smaller (`SCALE` in `ships.js`, 0.8; radius 20), attacks in the block style ("similar to how all the water/ice attacks are"), Shotguns with less range, a charge for
    every attack like the Snipers, better tanks, better Shotgun and Tank attacks, and Air "too cluttered". Rule learned: **one clear shape per attack**, few cubes, no branches, frames or whirlwinds. My choices: only the Shotguns of the Ascendants
    lost range, not the plain class; Furnace gathers first and then flows by itself (`fuel`), still aimed by the player; the Comet is a cut block that rolls, though it was once asked to be round; the hitbox shrank with the picture.
    **Then asked: "keep the beams for all elemental attacks like how they were before".** My reading: Sunbeam and Skylance look exactly as in 0.49.1, Water pump is a thinner Skylance in blue (asked by the user right after; it still hits as wide as before), and Sunbeam and Water pump flow while held, without a charge (`held` in `shipList`, `holdBeam`). Do not redraw the beams from blocks again.
    0.50.1: the user asked for the old Thunder of Zephyr back ("convert zephyr thunder back to that old beam"), so it looks as in 0.49.1, charge included (`strikeBolt`, `charging`).
    0.50.2, asked by the user: no ball while charging (`charge` in `strikes.js`; the light of the muzzle shows it), and **no flat shapes on the floor under attacks**: no cones, tracks, tiles or circles, so never add one to a new attack. My choices: Comet, Boulder and the Ice lance still gather, because
    they are not in the user's list and their ball or spear is the shot itself; Skylance keeps its aiming lines; the warning of Obelisk became eight blocks, because without any nobody could step aside; Thunder keeps the light and cracks where it strikes, asked back one message before; small shadows stay.
    Cyclone is a front in steps, Arc web a net of glowing bolts (`bolt`, `arc`). `zig`, the plain lightning, is gone.
    Block tools for any new attack are in `shipArt.kit`: `block`, `cube`, `chunk` (rolls), `scatter`, `tile`, `rim`, `bolt`, `arc`. `o.on` in `slab` says that a piece lies on another, or the order of painting goes wrong; `o.flat` skips the costly gradient.
  - **Level 15 has begun (0.51.0)**: passive skills with parts on the body, two for each Ascendant, named by the user one tank at a time. `skills` of an attack in `shipList` is a list for each level; what was picked is in `evo`, as with plain tanks. A tank without `skills` shows no row.
    **Ember is built** (Ashen Recovery, Furnace). My choices: the numbers, that the ash also returns 6 health, that only enemies give it (never shapes), that a Furnace cannot knock you out. "Furnace" is also the name of the attack of Caldera; the user chose it, and was told.
    **Tide is built (0.52.0)**: Cryostasis and Thermal Lock; the user approved my additions ("The ice shatters outward and pushes everyone near you away. Merge everything and build it"): the ice catches the hit that crosses the line, 30 seconds wait, the pump chills, the lock lasts 6 seconds.
    My choices while building: no attacks in the ice (with them it won 99 percent in simulation), the beam refills in the ice and the burst slows for 2 seconds (without both it lost against the same Tide without a skill), and a slow of its own (`dampUntil`, 14 percent), because the usual chill of 28 made Thermal Lock win 72.
    The ice is told by its owner (`ci`), the throw is worked out by the game of whoever is near. All healing goes through `mendOf` and `mendWait` (`passives.js`): use them for any new way to heal. `r.warded` is the shield that is drawn, `r.shield` also counts the ice.
    Pictures of both: https://claude.ai/artifact/AZTstGo1abUKQRXyJkHWEk
    Asked in the same message: no pictures of the Ascendants inside the tree, only the one at the top, like every other evolution.
    **0.53.0, asked by the user**: levels of an Ascendant are shown as 150 and more (165, "and so on"), all skills stay visible in the tree, "ASCENDED" in bright white at its bottom, no arrows and no "Level 1 to 100". Only what is shown changed: `build.level`, `SKILL_AT` and the messages still count from 1.
    Every level that players read must go through `levelShown(level, ship)` (`ships.js`). My choices: the same numbers everywhere and not only in the tree; the two skills are stacked where the rows are narrower than 600 pixels (470 until 0.55.0) (`slim` in `updateShipPage`), because eight names side by side do not fit there; "Ascension" stays as a plain word on the first page.
    **0.53.1, asked by the user** ("Make the skill tee like how the level 1-100 play out"): the second page has the same shape as the first: the class on top (`#shipRoot`), forks at 150 and 165, gold way, the rest dims while pointing. Any later level of the Ascendants must be a further fork of this kind, never a plain list.
    **0.54.1, asked by the user**: Thermal Lock is shown by the enemy turning a little bluer (`LOCK_TINT`, `coldTints` in `tanks.js`), not on the health bar. Never put signs of a skill on health bars. Ordinary cold stays pale. A tank that is blue already changes less.
    **Monolith and Zephyr are built (0.55.0)**, approved with "Redesign aftershock to be less large, and then merge all the skills". The names, effects and numbers are my proposals. My reading of "less large": the tall drop hammer became a low block at the back, no higher than the hull, and the rocks of the second strike are half as large.
    So all four Ascendants of the Normal class have their skills. The proposals had Slipstream 30 percent, Storm coil 75, Aftershock 35 percent after 0.75 seconds; simulation changed them (open items).
    Rules: only the own steering opens Bedrock, being pushed does not; damage numbers shown to an attacker go through `stoneLeaves` in `confirmHit`. Rings fill on players and bots only. The strong Thunder is marked in its message (`c`) and believed only after three other hits (`coilBelieved`). Slipstream widens the allowance of casts (`slipPace`).
    `node tools/balance.js 40 "Skills of"` runs all skills; `HOLD` (0.6) says how much of a fight somebody with Bedrock stands still, a guess.
    **Caldera and Dreadnought are built (0.56.0)**. Asked: "types of shield based off their elementals. They need to be glass domes physically", "Make the domes rounder and three glasses of domes seems a bit op", "Base it off color for the domes differentiation", "the cracking graphics and signaling don't fit the style and visuals", then "okay merge it".
    So round domes are wanted here, although bubbles were refused before. **Refused: flat panes, three layers, webs of thin cracks, trembling, blinking red lamps.** The dome is made of thick flat plates of its own color with one bright edge: smooth when new, plates fall off with damage, from 70 percent every second plate is left, floating and lighting up in a steady beat.
    Colors: Magma Glass dark red, Forge Glass gold, Ice Glass white, Tidal Glass deep blue. Effects, names and numbers are mine; the pictures promised about twice as much (60 with a burst of 30, 30 percent and 40 percent more, 45, half of 70), which won 72 to 100 percent.
    Rules: the glass is told by its owner (`gl`, 2 while broken). `glassTakes` in `hurtLocal` comes after the plain bubble; Fang goes past it as it does past the bubble. The hitbox stays that of the tank. `glassShown` follows the real value slowly, or plates would jump. A wave cannot mend broken glass. Shapes neither refill nor are hurt by the burst.
    **Citadel and Cyclone are built (0.57.0)**, asked with "Now do the same for citadel and cyclone. Merge it to the live game", so without pictures to approve first. Names, colors, effects and numbers are mine: Obsidian black, Jade green, Storm violet, Wind turquoise.
    Storm names who broke it (`gw`); the game of that player believes it only if they hurt the owner within 5 seconds, or anybody could send lightning at anyone. `galeSpeed` belongs to the speed in `game.js`. Every dome so far has its own color: a new one needs a ninth.
    Eight of the sixteen have skills now, the four of the Normal class and the four of the Tank. The Snipers followed in 0.58.0, below.
    **The four Snipers are built (0.58.0)**: designs approved from pictures ("physical upgrades two different paths"), then "build all eight". One path rebuilds the gun, the other the hull. Names, effects and numbers are mine.
    Simulation changed four numbers the user had seen: Arbalest 1 second and 35 percent became 0.5 and 50 (it lost duels before), Triple Needle a third became a half, Afterglow 40 percent became 25, Jump Jets 90 units became 50. New: a Standing Stone needs 3 seconds after it sinks.
    Rules of the stone: `stones` holds those that stand; `stoneAhead`, `inSight`, `stoneMet` and `goRound` (`passives.js`) are the only places that know them, and every new shot must ask one of them (`wallAhead` does it already). What comes out of the floor (Rift, Ice fangs, Obelisk), the Tidal wave, mortars, quad rockets,
    drones and blades on their way home pass. Splash still reaches around it. Its owner marks it in the cast (`s`), or it would stand in one game and not in another. The blocks around it sink first, because only the middle is solid (`radius` 28).
    Only whole charges do Backblast, Standing Stone and Jump Jets (`q` above 0.99); `f.skill` is the skill at the moment of the shot. The aim of a held Arbalest: a mouse decides by itself, a thumb lets go at the end of the draw, automatic fire never draws. `sway` moves the parts in the tree (`sniperParts`).
    **The four Shotguns are built (0.59.0)**: designs approved with "build all eight shotgun skills and merge them into the game afterwards". Gun, then hull: Scorcher Fusion, Reactive Plates; Breaker Undertow, Ice Ram; Crusher Slug, Rubble Armor; Squall Live Wire, Tailwind. Names, effects and numbers are mine.
    Simulation changed numbers the user had seen: Fusion 25 percent after half a second became 40 after a quarter (it lost duels before); Undertow chills half as much again; Ice Ram 20 damage became 30; Live Wire 12 became 10; Tailwind 8 percent became 12; Slug a little weaker.
    Slug reaches 330 units, though the user asked for less range for Shotguns: they were told. `reachNow` (`aim.js`) is the range to aim with, not `tune.range`.
    Rules: attacks are worked out by every game; plates, blocks and wind are told by their owner (`pl`, `rb`, `tw`), the bow by `ra` and whom it met by `rt`. A plate goes off for others only when its bit is new since the last message. `struckFoe` counts once for each attack, on players and bots, never on shapes. Short pictures go through `flash` and `strikeArt.flare`.
    A longer gun needs its length in `LONGER` (`tipOf` in `ships.js`), or shots start inside it.
    All sixteen Ascendants have the skills of level 15 (shown as 165). The next stages are 75 and 100, only when the user asks.
    **Level 30 (shown as 180) is built (0.60.0)**, asked by the user with one gift for each element: "two fire ninjastars, that attack the nearest enemy", "a singular ball of water that floats above the tank and heals it. Show physical signs", "two large boulders that roll and hit the nearest enemy",
    "a floating glass tank that fills up overtime with attacks, attaches to the back and allows it fly for a short distance and duration. Cooldown 15 seconds". My choices: no choice and the same gift for all four classes, the level, names and all numbers; burning and pushing; that nothing hits a flying tank and it cannot attack;
    Space and a Fly button (skills had no keys before); the orb heals in portions, not all the time. Stars and boulders take the nearest enemy, as asked, not the one aimed at like other automatic parts.
    **0.60.1, asked by the user**: boulders "rotate around the tank", a longer flight, and "make sure the drones attack npcs and other players not help mine xp": never shapes. My reading: calm bots too (the only automatic parts that do), and only the drones of the Ascendants, because the user once asked that turret and drones
    of plain tanks work on shapes alone (0.28.0). My choices: 2.5 seconds (1 before), and that they rest after 30 seconds without a hand on the controls.
    **0.60.2, asked by the user**: boulders "float around, only coming down to attack" (`up` and `fall` of a boulder, `high` in `GIFT_LOOK`). Only the picture knows the height: when and whom they hit did not change.
    0.60.3: anything that picks a target by itself must leave out who flies (`openTo` in `mobile.js` did not), and no key of a fight works while the tree is open.
    Rules: `evo` of a ship is [skill, 0]; `giftOf` gives the gift, `skillOf` only the skill of level 15. Ask `aloft(e)` in every new attack, collision or push. Flying is told by its owner (`fy`) and believed only every 13.5 seconds; `flewAt` is never reset on purpose, or a new life would be a way around it. Launches are told once ("drone"), the victim's game takes the damage.
    A Standing Stone stops stars and boulders on their way out, never on the way home.
  - **After that**:  Evolutions only at 15, 30, 75 and 100 (they found six too many): choose 1 of 2 at 15, gift of the element at 30, choose 1 of 2 at 75, power of the element at 100. 24 class parts, none shared and none like a part of the plain tanks.
    First proposal with all pictures, drawn for the old hulls, so every part must be drawn again: https://claude.ai/artifact/Sy46GMj1Dg8vV3jMJyLvDZ
  - Style, learned from four versions: flat blocks like the tanks of the game (`solid`: thin bright edge, inset panel), hull, turret with a hatch, barrel; the element is armor and drive. Simple at level 1 (about 7 to 18 pieces), little glow.
    **Refused: animals, wings, legs, glossy painting, bubbles anywhere, wrecking ball and chains, Fault line, teeth on the Breaker.** Names of parts taken from animals (Jaws, Pounce, Talons) need new ones too.
  - My choices in 0.49.0: they float 11 units high instead of 15, so that shots leave the barrel; the hatch has the second color and the stamp sits on the turret; the pictures promised that Ice fangs freeze whoever is struck, but frost follows damage as everywhere:
    one hit takes a healthy tank of 100 health to 87 percent of freezing. A sure freeze would hold somebody for a third of the fight.
  - An Ascendant cost 0.11 ms (0.25 since 0.50.0, about as much as a full plain tank) to paint without a graphics card, a full plain tank 0.26, so they are painted fresh and not kept as pictures. The parts of later levels may change that.

## Decisions already made (and why)

- Art: minimal flat shaded blocks; charcoal arena floating in a black void; no scenery outside.
  Things are cubes, not rounded prisms.
- Light comes from the upper left: brighter left faces, shadows to the lower right.
- Aim is taken at pellet height (`shot.height`), so pellets pass exactly through the cursor.
- Remote players are drawn ahead of their last message by their speed (`lead` in `updateNet`).
- Three quarter view instead of isometric, so W is always up on screen and mouse aim is direct.
- Your own health is a fixed bar at the bottom center (the user found bars near the cube cluttered).
  Others: name above, bar below (only while hurt), damage numbers to the right.
- The user asked (0.24.0) for a much simpler interface with minimal visuals. Everything on the glass is flat: no block
  edges, icons, health number or control list. Controls live in the settings, behind the gear. One hint line shows in a
  player's first life only (`startHint` in `hud.js`, 0.25.0).
- Title: four tanks, one tradeoff `line`, four plain bars (removed in 0.24.0, brought back at the user's request in 0.26.0: keep them),
  name, Play, Customize as a plain word, version at the bottom. No cards or percentages. Colors live only in the
  customize window (`<dialog id="custom">`), never on the title.
- Knocked out: name, Respawn (same class, half the level), Home (level 1, choose everything again), and the
  level under each. Pictures and a life summary were tried twice and removed. No class choice there.
- Screen layout: one centered column (`--column`), same left and right edge for everything, 8 pixel grid,
  grown by `--ui` from `boot.js`. One clear button (`.go`) for the main step, plain words for the rest.
- Body and turret have separate colors (`paintOf`); the body color stands for the player everywhere else.
- Dark player colors need a `glow` (`glowOf` in `net.js`), so their pellets are never harder to see.
- 0.60.4 (asked by the user): the name Niki has its own black with flat emeralds (`gems`; `setStone`, `paintTrim`, `paintSideStones` in `tanks.js`), a barrel color (`barrel`) and stamps in yellow, the star in emerald (`ownColors`, `only`, `mayWear` in `net.js`; `dress` in `screens.js`). A green turret came first; then the user asked "do green accents", then "a dark more obsidian shade of purple and emerald stones glowing as the trim", "better emerald design" (plain green cubes were refused), "a blacker purple", and "make the barrel a gold yellow" (on an Ascendant the muzzle keeps its element, because it shows the charge). My choices: where the stones sit, a star when no stamp was chosen,
  capitals do not matter, and on a gold turret the stamp takes the body color. 0.60.5, asked by the user: "make it all black and make the emeralds fit the art style": no purple and no gold any more (my reading of "all": the barrels too), stones are flat blocks with an inset, without facets, gold settings or much glow; her shots are emerald (my choice). The star is an emerald (`star`, `paintStoneStar` in `skins.js`), with any colors; my choices: the other stamps stay yellow, and the four corner stones of an Ascendant are left out beside this star, because they crowded it. 0.60.6, asked by the user: a green magic circle under that tank (`circle`, `drawShipFloor`), from level 1; my choices: the star in it, and green instead of white as an Ascendant. The name is no lock: whoever types it gets them. Always check a color with `mayWear`, never `inList`. Colors with `only` stay at the end of `playerColors`.
  The channel was not raised: a tab from before shows this color as gold.
- Interface rule: show a thing only while it is useful. One accent (gold), one alert color (red).
- The tank body turns with movement (never more than 45 degrees, it is square); the turret aims.
- Multiplayer is client authoritative: each player's own game applies damage it receives.
  Fine for testing; needs server checks before a public release (open item).
- Speed: painting is nearly all of a frame, game logic about 3 percent. Paint a thing once and reuse it
  (`pictureOf`, `streakOf`, `fade`, `shade`) before anything else. Full screen effects are page elements.
- `tools/balance.js` compares choices inside one class. It gives no verdict between classes on purpose: that result swings
  from 14 to 66 percent for Sniper with how people are assumed to move. Class numbers were left alone in 0.24.0.
- Class balance was set by simulated duels (0.22.0), not by feel. Averages near 50 percent for good players; Shotgun wins
  against poor aim and Sniper loses with it, which is accepted. Real players have not confirmed it yet.
- Automatic parts hold fire while you are hidden. Turret and drones work on shapes alone (asked by the user in 0.28.0), players first;
  Quake still attacks shapes only while you shoot. Risk accepted: an idle player with a turret slowly gains levels.
- Rocket boost is passive (asked by the user in 0.28.0).
- The bubble is faint while it refills and solid only when full (asked by the user).
- Upgrades (0.26.0): points are saved up; stat tiles leave after 5 seconds unused (asked by the user in 0.31.0), evolution cards after 8, `#points` stays, U brings them back.
  The open skill tree hides the tiles and their keys do nothing (0.31.0).
- Full screen (0.31.0) is a switch in the settings and never saved, because browsers only allow it after a click.
- Skill tree (0.27.0, the user asked twice for less): names, thin lines, one picture, one line of text for the part pointed at.
- Parts must stay unique to a class and a branch (asked by the user in 0.27.0). Never share one between classes.
- The bubble shield is a dome over the tank (asked by the user). It changes the picture only: the hitbox stays that of the tank.
- Whose game decides: the victim's for damage, slowing and being pulled; the owner's for when a quake, nova or mine goes off.
- Evolution starts on Q and R, never 1 to 4, so spending points quickly cannot choose a part by accident.
- No training dummy (removed at the user's request in 0.24.0). Every life starts at a random clear spot (`clearSpot`). The title
  sends `hello`, and the arena answers with the shapes, so that the spot is right.

- 0.29.0 (all asked by the user in one request, while away): the long shield stops damage between players in both directions,
  or it would let someone attack for 5 minutes without risk. (Until 0.34.0 bots left shielded players alone; the rules of 0.35.0 replaced that.) A click on the
  shield timer drops it. It continues after a knock out and starts again only from Home.
- Marks end when you get revenge, go Home or the other leaves. A marked player is on your map even while hidden in grass.
- Bots have one host: the lowest id in the arena, or whoever already does it. It is kept while heard, handed over after 1.5 seconds.
  Bots are not shown on the map.
- Turrets and drones leave shapes alone after 30 seconds without a hand on the controls (`IDLE`), so nobody levels while away.
- Patterns were removed for stamps at the user's request. The online count is a sign with a number, top left. The version is at the
  bottom right and opens a short history (`updates` in `screens.js`: add a line for each larger update).

- 0.30.0: all auras follow the design of water, only colors and bits differ (asked by the user). Elements work on the main gun only,
  not on turrets, drones or rockets. Their shots have the colors of the element; the light on the floor keeps the color of the player.
- Wind carries only when you steer away from your aim, so it never slows an attack or moves a tank that stands still.
- Frozen tanks can still shoot, but slower, and are safe from ice for a moment after. The victim's game decides about frost (`f`, `z` in state).
- Leaderboard: the best five only (asked by the user), so you may not be on it.
- Pictures are stored at the size they are shown. Shrinking larger ones is slow in Safari, and copies that are turned cost more.

- 0.32.0: no pictures of flames for Fire; the user chose Molten from three looks. The ring above enemies (`drawFrostSign` in `combat.js`) shows
  frost, a full ring means an iceberg (asked by the user). Only enemies have the ring; you read "Slowed" and "Frozen" above your own bar.
- 0.32.0: the user asked to replace test mode with tools for the name Arjun, inside the real arena. The name is public and no lock: others can copy it.
  The user was told. A tester raises their level with the parts, because other players believe no more parts than a level allows.

- 0.33.0 (asked by the user): alloys removed, stamps on the turret roof only, recoil Sniper and Shotgun over Normal over Tank.
- The great bubble is the one exception to the hitbox rule: it stops shots that would miss the tank, but only the bubble pays for those (`grazes`).
- The saw is part of the hull (asked by the user): `paintSaw` draws the round lower half and the tank starts at `SAW_DECK`. The spikes are not drawn then.
- Mark bends shots by 1.1 radians per second at most. This number decides its strength: at 1.5 it won 82 percent in simulation, at 1 about 55.
- Stealth also hides from the revenge arrow at the edge of the screen ("cannot be seen in the radar at all"). The sign above the tank stays.

- 0.34.0 (the user asked for a separate version for phones): one game, two layouts. Not a second page, because players share one arena and every
  later change would have to be made twice. A change to the interface must be checked in both: `body.mobile` and without it.
- Phones: lower corners belong to the thumbs, choices at the top, everything to tap at least 44 pixels (34 on very small phones in the tree).
- Browsers send no click for a second finger, so `mobile.js` makes one. Any new button in a fight works by itself if it is a `<button>` with a click.
- Aim help pulls 60 percent toward an enemy within 8 degrees. Tap and Auto aim without leading, so they are weak against moving players. Not balanced
  against mouse players yet: the numbers are `aimHelp` in `mobile.js`.

- 0.35.0 (asked by the user): bots notice nobody far from the lake, nobody who stands still (see 0.35.1) and never Stealth; the closer to the lake, the more
  aggressive. Shots and bumps always wake them, also with Stealth (my choice, or guards could be killed without risk). Grass does not hide from them.
- 0.35.1: standing still only helps from a distance (`senses.close`) and does not shake off a hunter for 5 seconds (`senses.lose`). The user found that bots
  right next to them did nothing. Test bots with real key presses and pauses, not only with a tank that always moves.
- The skill tree has a button beside the gear on every layout (asked by the user). The fire trail is made of hot cubes (`paintFireTrack`, 0.36.0),
  chosen by the user from ten looks; no flame pictures. Every cube is worked out once and kept on its point (`hotCubes`), or it would flicker.
- 0.37.0 (asked by the user): Mark is for enemies only, never shapes, and forgives far misses (`seekReach` in `parts.js`: 60 plus 0.16 per unit still to fly).
  Its turning speed stayed, so close shots gain nothing. The healing (`drawHealingFloor`, `drawHealingSigns` in `evolve.js`) is worked out from the clock, without particles.
- Automatic guns spare calm bots, or they would start fights the player did not want (not so Fire Stars and Rolling Boulders, 0.60.1).
- Dangerous attacks of bots announce themselves (ram glows, bomb blinks, mortar marks the floor). Keep that for any new one.
- The user asked to change the stages back to what they first said. No other levels than 10, 25, 40 and 65 (90 and 100 came later) were found in the history, so these stayed (until 0.45.0) and
  the tester tools, which skip them, became a switch (off by default until 0.54.0).
- 0.54.0 (asked by the user: "remember for Testing (Arjun username) let me able to access the entire skill tree to playtest"): the tools are on by default for that name. **Every new row, class or skill of the tree must be pickable by Arjun at once**, by mouse and touch; check it by clicking every name.
- `fit` of a class is how strongly an element works in its hands. Balance between elements is set there, not by changing the element for all.

- 0.38.0 (all sixteen master forms were named by the user). My choices: a stun is followed by 7 seconds of safety, or the quake of 2.7 seconds would hold
  a tank forever; it holds the tank, not the gun. One attack for the mirror is everything one player fires within 0.12 seconds. Blades of Boomerang spare
  what they just struck. Adrenaline counts whole shots and only on players and bots. Drones follow the cursor only to enemies already hostile.
- Energy core and Quad rockets open a fight with damage nobody can avoid, so their numbers are low on purpose (89 percent won before that). Shockwave got a
  harder second shot, because throwing enemies away is bad for a Shotgun (26 percent before).
- 0.38.1: Quad rockets wait 10 seconds instead of 30 (asked by the user). A shorter `wait` of a master form also needs a look at `masterWaits` in `masters.js`,
  or other players ignore every second attack.
- 0.38.2: pointing at a part in the tree lights its path (`trailOf` in `tree.js`), because the user could not see which part leads to which form. An element lights nothing: it belongs to every path.
- 0.39.0 (the user asked that texts never overlap): messages live in `#messages` inside the dock. Never give a text a fixed place of its own over another; put it in a
  column that flows. Every new state needs a look at narrow desktop windows and the smallest phones (568 by 320, 320 by 568).
- Texts in the arena go through `textSize` (never below about 10 pixels on the glass). Names are stacked by `drawNames`, numbers find a free line in `drawPopups` (both `combat.js`).
- `worthKeeping` in `tanks.js`: about 1800 pictures of tanks fit, a crowd needs 5000. Storing all of them makes the store repaint without end.
- 0.40.2: the user plays with the tester tools on, which add a row to the tree. Check every layout with and without them. `updateTree` hides the health (`tight`) when a text would reach it.
- A part must not act before others know of it: `settleIn` in `evolve.js`.

- 0.40.0 (the user asked for three unique songs that loop; which song plays where was my choice): title Adrift, arena Charcoal, lake Undertow. Written as notes,
  no files, like all other sound. The lake song starts 160 units from the shore and ends at 420, so it never flips. Music goes past the compressor of the effects, or shots would pump it.
  Making a song blocks for up to 260 ms at once, so it runs in a worker; `askForSongs` has a slower way in small pieces for pages that forbid workers.
  All songs are brought to the same loudness, so a change to a part never needs a change of volume.

- 0.40.1: the user asked for a new melody for Undertow and named no change for Adrift and Charcoal.

- 0.41.0: the look of every screen, chosen by the user from pictures: "a combination of air and glass". Thin words, thin lines and space on clear rounded panes that
  blur the arena. All of it hangs on the variables at the top of `style.css` (`--pane`, `--rim`, `--frost`, `--veil`). Gold only marks what is chosen or on, never a button.
  Letters are heavier on phones. Seen and declined: Paper (white screens) and Edge (everything at the left).
- Blur is expensive over the whole screen: `.noFrost` on the body replaces it with darker panes (`applyFrost`, `watchFrost` in `game.js`). Never blur something that is always on the screen in a fight.
- The order of `actions` in `input.js` is the order in the controls: eleven for a fight, then eight for growing.

- 0.42.0 (the user asked to find vulnerabilities and protect the website): every message goes through `receive` (checks who and how often) and then `take` in `net.js`.
  Rules for any new message or field: numbers through `within`, places in a list through `inList` (never `list[d.x] ? `, because "length" passes that), attacks through `allowed`
  with the pace of the part, and nothing of others into `innerHTML`. A faster part or a new attack needs no change if the pace comes from `partList`; a pace written down by hand does.
- A knock out pays only with `struckAt` (you hurt them within 15 seconds). A new kind of damage to players must set it (`confirmHit` does).
- The website allows only its own scripts, styles and pictures (`vercel.json`). A new outside address, inline script or `style` attribute is blocked there but not with a plain
  `python3 -m http.server`: test with the headers. A new version of supabase-js needs its address in `config.js` and `vercel.json` and its fingerprint in `config.js`.
- 0.42.1 (the user reported lag): the average frame was fine, the lag was hitches from painting pictures. `mayPaint` and `timed` in `game.js` limit new pictures to 2 ms per frame; without time left
  the nearest step of the turn is shown (`pictureOf`, `paintHalf`). Sharpness of pictures comes from `sharpFor`, which ignores focus and scope on purpose. Never clear a whole store of pictures, and never
  key one by something that changes in a fight. Measure hitches (worst frames, slowed processor, sharp screen), not only the average.
- 0.43.0: `player.ward` (0 to 1, `u` in the state, sent only below 1) says how much of an awakened form is there, and the picture shows exactly that. A new form of this kind should do the same.
  My choices: the same four for every class, because the elements were asked as one set; strength per class through `fit`, as with elements. Boulders spare calm bots and attack shapes only while you
  shoot, like Quake. Plates that break in one hit chill once, or a heavy hit would freeze everybody. Shots bend in pieces of 12 units (`BEND_STEP`), or the bend would depend on the frame rate.
  The game of the one who is shot at decides whether a bent shot hits them, as with every shot, but every game draws it, so all must bend it the same way.
- 0.44.0 (asked by the user): Phoenix shoots the ten spines its wings are made of, instead of the second life of 0.43.0, which was removed whole. My choices: all ten at once in a fan at whoever is nearest, and only with full wings.
  Its reach (`near`) decides its strength, not its damage: at 200 units a Normal gained nothing in simulation whatever the damage.
- 0.45.0: other players believe no part before its level (`EVOLVE_AT` in `net.js`), so a change of these levels needs a new channel. `tools/balance.js` reads the levels, but its stat points per stage (`early`, `even`) are written by hand.
- 0.46.0 (asked by the user): automatic parts attack the enemy you aim at first (`AIM_CONE`, about 17 degrees; of several, the one at the cursor), then the nearest enemy, then shapes in the same order (`autoTarget`). My choices: both Twin turrets take an
  enemy you aim at and split only otherwise; shooting right at a calm bot counts as meant (`provoked`), so parts join in; on touch, walking is no aim. Phoenix and Colossus are kept for enemies (`saveForFoes`): never used on a shape while an enemy is
  within 650. The wide arcs and the rising loops of Tempest were removed at the user's request; the ring close to the tank is the aura of every element and stayed.
- 0.58.1 (asked by the user: "optimize everything for mobile as well, check for bugs, smoothen gameplay"): `at` in the state is the clock of the sender in milliseconds; `lateBy` (`net.js`) compares it only with that sender's quickest message, so clocks never need to agree. Optional: a message without it counts as on time.
  Tints of tanks (flash, fire, cold) are kept at 60 percent of the sharpness, for every third step of the turn and without lean (`haze` in `paintHalf`). A new tint needs nothing more; never paint a picture that is thrown away in the same frame.
  `net.lost`: online, but the line is down. Send only through `net.send`, because supabase-js turns every message into a web request while the line is down. On touch `body` has `touch-action: pan-x pan-y`; `manipulation` or `auto` on something new would bring back zooming with two thumbs.
- All files share one space of names: a second `const` of the same name in another file stops the whole file, and `node --check` does not see it.

## Multiplayer setup

- Supabase project: `https://ghplkxntgfymzixubzxu.supabase.co`, channel `infinite-void-arena-30`.
  Raise the number when a message format or a class number changes, so old tabs cannot mix with new ones.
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
- 2026-12-21 (0.15.0): aim precision, spread, focus, auto fire, tiles, touch (emulated phone), equal
  view on three screen shapes, knock out, hiding, shape sharing. Local mode only.
- 2026-12-21 (0.16.0): local mode: every class against every class, ranges, volleys, class change seen by
  others, limits on false shot messages, title, loading, failed file, knocked out flow by mouse, keyboard and
  emulated phone, layouts from 320 by 568 to 1920 by 1080, shape sharing. Real server (from a local copy, in a
  test channel, two browsers): all four classes, damage agrees, knock out, title player count.
  Seconds of steady fire to knock out a Normal, by calculation: Shotgun 1.5, Sniper 1.9, Normal 1.9, Tank 2.7.
- 2026-12-21 (0.17.0): title and knocked out layouts at four screen sizes, black tanks seen by a second
  player, saved color, class changes. Local mode only.
- 2026-12-21 (0.18.0): respawn and home rules, a second player's view of both, both screens at five sizes.
  Local mode only.
- 2026-12-21 (0.19.0): customize window by mouse, keyboard and emulated phone, two colors seen by a second
  player, both screens and the window at five sizes. Local mode only.
- 2026-12-21 (0.21.0): edges of every row measured equal at seven window sizes from 320 by 568 to 2560 by
  1080, knocked out flow by mouse, keyboard and emulated phone. Local mode only.

- 2026-12-21 (0.21.0, live site, two browsers): online, colors, damage agreed, knocked out, respawn, home.
- 2026-12-21 (0.22.0): local mode: all earlier scripts again (shapes, aim, hiding, touch, layouts at seven sizes), sound
  on, off and remembered, arrivals seen by a second player, automatic resolution. Real server in a test channel, two
  browsers: all four classes, damage agrees, knock out. Sound was checked to run, not listened to.
  Seconds of steady fire to knock out a still Normal, by calculation: Shotgun 1.4, Normal 1.9, Tank 2.3, Sniper 2.3.
- 2026-12-21 (0.22.0, live site, two browsers): all good.
- 2026-12-21 (0.23.0): every part between two players in local mode; turret, drones and rockets also over the real server
  in a test channel; false claims about parts refused; cards and tree by mouse, keyboard and emulated phone, both ways up.
  Balance of parts by simulation only. Spiked body is the weakest first choice for skilled players there.
- 2026-12-21 (0.24.0): local mode: every key change, trade, reset and saved key; 6000 starting spots among 12 tanks, none on grass, shapes
  or tanks; shapes known on the title; eight final builds dealing damage; layouts at five sizes; emulated phone.
  Real server, two browsers: online, shapes known on the title, 1024 apart at the start, damage arrives. Balance by simulation only.
- 2026-12-21 (0.26.0): local mode: test mode (24 builds, stats, crash, nobody sees the tester, shapes put back, normal play after), saving and
  hiding upgrades, keys saved by older versions, all earlier key and layout scripts, emulated phone both ways up.

- 2026-12-21 (0.27.0): all 24 parts between two players in local mode, trails and dome seen by both, false claims refused, tree
  by mouse, key and emulated phone, tree layout at five sizes, all 24 builds in test mode with everything put back.
  Real server in a test channel, two browsers: quake, mines and fire trail. Balance by simulation only.

- 2026-12-22 (0.28.0): local mode and the real server (test channels, two browsers): all 24 parts and four elements between two players.
  Local mode only: turret and drones without shooting, false cast claims, 40 builds in test mode, tree, cards and touch, layouts at five
  sizes, skins seen by a second player, old profiles, knock out at level 40. Balance by simulation only. Eight fully evolved tanks
  cost about 3 ms more per frame than 0.27.0 without a graphics card (7 to 10); plain tanks cost the same.

- 2026-12-22 (0.29.0): local mode and the real server (test channel, two browsers): same bots for both, damage to bots, long shield in
  every direction, bounty, marks, revenge, leaderboard, handing over the bots, slowing. Local mode only: all 24 parts and 4 elements
  between two players, three players fighting by themselves at the lake with the host leaving, tree, cards, touch, test mode, false claims,
  every setting, five screen sizes. Sound checked to run, not listened to. Balance by simulation only. The lake with bots adds about
  5 ms to a frame without a graphics card.

- 2026-12-22 (0.30.0): local mode, two players: each element with several classes, frost and freezing agree on both sides, burning after the last hit,
  rock pieces, wind for all classes, long shield, old saved keys, top five at three sizes, all builds firing, cards and tree. Real server (test
  channel, two browsers): all four elements. Frame times without a graphics card in Chromium, Firefox and WebKitGTK (the engine of Safari, not
  Safari itself): eight evolved tanks 21 to 12, 22 to 12 and 65 to 40 ms. Sound checked to run, not listened to. Balance by simulation only.

- 2026-12-22 (0.31.0): local mode, Chromium: tiles after 5 seconds, tree hiding them, test mode, emulated phone both ways up, full screen on, off,
  refused and with the settings window open. Full screen was not tried in Firefox, Safari or on a real phone.

- 2026-12-22 (0.32.0): local mode: ring filling, emptying and slowing with it, iceberg on players and both kinds of bots, burning, tester tools by mouse and
  emulated phone and their absence for others, 72 builds. Real server (test channel, two browsers): all four elements, freezing agrees. Eight tanks
  that all burn cost about 4 ms more per frame than in 0.31.0 without a graphics card, frozen ones 7 ms less (noisy).

- 2026-12-22 (0.33.0): local mode, two players: all eight final forms, recoil of each class and the same at 20, 60 and 240 frames, false claims, 88 builds,
  tester tools, tree at five sizes, customize window. Real server (test channel, two browsers): twin turrets, saw, icicles, fang, mark, great
  bubble, both sides agree on health within 5. Not over the real server: Stealth and Hydro boost. Frame time of eight tanks unchanged at level 40 (about 14 ms
  without a graphics card), 20 with final forms. Balance by simulation only.

- 2026-12-22 (0.34.0): emulated touch in Chromium with up to three fingers at once: sticks, tap, tile and Focus while both thumbs are down, Auto, aim help, tree,
  left handed, leaving the page. Every screen at 844 by 390, 390 by 844, 568 by 320, 320 by 568 and 1024 by 768. Desktop scripts again, and the real server
  (test channel). Not tried on a real phone, in Safari, or for vibration and the Home Screen.

- 2026-12-22 (0.35.0): by stepping the real code: every rule of what bots notice for all nine kinds, every attack dealing damage, the ram, turrets sparing calm bots.
  Two players in local mode and on the real server (test channel): same bots, moods, shots and blasts for both, the host leaving. Recoil of all classes and turrets
  compared standing and moving. A climb to level 65 with the stages at 10, 25, 40, 65. Tester switch, 88 builds, final forms, touch, tiles, every screen at four phone sizes,
  tablet and desktop. Chromium only this time. Not tried on a real phone or in Safari. Balance by simulation only.

- 2026-12-22 (0.35.1): bots with real keys, walking, pausing and standing, with and without Stealth; the tree button by mouse and emulated touch; all looks of the track. Local mode, Chromium.

- 2026-12-22 (0.36.0): hot cubes: they stay in place, seen by both players, still burn. One long trail costs about 0.9 ms per frame without a graphics card (0.2 before).
  Bots, two players, touch and all builds again in local mode; two browsers on the real server (test channel). Chromium only.

- 2026-12-22 (0.37.0): by stepping the real code: what can be marked with mouse and touch, how far beside an enemy a shot still hits at five distances. Two players in local mode:
  healing seen by both, only with the kit, gone at full health; final forms, bots, touch, all builds. Real server (test channel, two browsers): a shot 80 units beside a marked tank hits and both agree on health, all other final forms but two, bots. Chromium only.
  Mark by simulation: 71 percent against the same tank without it (65 before).

- 2026-12-22 (0.38.0): three players in local mode and on the real server (test channel, three browsers): all sixteen master forms, seen and felt by the others. On bots too (local). The climb to 90,
  104 builds, a ring driven with real keys, tree at eight sizes, final forms, Mark, healing, bots, touch, tester again. Chromium only, no real phone or Safari. Eight tanks with master forms cost
  about 1 to 3 ms more per frame than with final forms, without a graphics card. Sound checked to run, not listened to.

- 2026-12-22 (0.38.1): three salvos in a row hurt a second player, local mode and real server (test channel). All sixteen master forms picked by real clicks on the live site.

- 2026-12-22 (0.38.2): the climb from 1 to 90 on all 16 paths (28 climbs, not every element on each path) gives the parts the user named, and the tree shows the same. Four players with random full builds
  fighting for 80 seconds (71 builds): no errors, no broken numbers, no list that keeps growing. Boomerang at all four walls. All earlier scripts again, master forms on the real server (test channel).

- 2026-12-22 (0.39.0): 13 states at 19 window sizes (8 mouse, 11 touch) with the longest names: no text or button on another. In a simulated crowd of six tanks touching texts in the arena
  fell from 163 to 12 per 100 frames, 46 on a phone. Pictures painted in a turning crowd: about 2000 to 600 in 200 frames; the slowest 5 percent of frames 16 to 13 ms (desktop), 22 to 18 (phone size),
  the average only 3 percent better, without a graphics card. All 16 master forms locally and on the real server (test channel), climbs, 104 builds, bots, touch, tester again. Chromium only, no real phone or Safari.
- 2026-12-22 (0.40.2): all 56 descriptions of the tree, with and without tester tools, at 18 mouse and 14 touch sizes: none on the health bar, last row under its lines. Synthetic pointer events in a
  touch test need `pointerType: "touch"`, or the game switches to its computer layout. Chromium only.

- 2026-12-22 (0.40.0): local mode, Chromium: each song in its place, places kept, quick changes, knocked out, home, music off, mute, hidden tab, old saved choices, no workers and failing workers,
  no gap across the join, equal loudness (within 0.5 LUFS). Settings at four phone sizes and two desktop sizes. Measured, never listened to: nobody but the user has judged how the songs sound. Not tried on a real phone or in Safari.

- 2026-12-22 (0.41.0): nine screens at 6 mouse and 5 touch sizes: no text on another, nothing beyond the sides; only the list of updates scrolls on low windows. Classes, settings, new and traded keys, stats,
  evolution, tree, respawn and home by real clicks and keys. Local mode, Chromium. Without a graphics card the blur doubled a frame of the title (17 to 35 ms), so it is switched off there by itself;
  the pane of the stats cost nothing measurable. Not tried on a real phone, in Safari or Firefox.

- 2026-12-22 (0.42.0): 33 attacks in local mode, before and after: five kinds froze the game before, none now. Honest play with 16 full builds at full fire rate (four per class), two players: nothing
  refused but one blast when the tester tools changed the build in between. Knock out, pay, respawn, late joiner, same shapes and bots, in local mode and on the real server (test channel, two browsers), with
  the headers and the fingerprint. 0.42.1: the same seed and walk before and after at 2560 by 1440 with the processor slowed twice (worst frame 258 to 46 ms, 3217 to 912 pictures painted), without a graphics
  card; not measured on the computer of the user. Emulated phone, songs, a forced crash. Not tested: the headers on Vercel itself, bad connections with long gaps, Safari, a real phone. The settings of Supabase were not looked at.

- 2026-12-23 (0.43.0): two players in local mode: 22 checks of the four forms (the second life, gone since, plates first, frost, boulders by themselves, 49 of 49 shots hit without Tempest and 35 with it, the same at 20 and
  240 frames, forged messages, the climb to 100). All 64 builds at level 100 firing while a second player watches. Boulders, frost and the blast on bots. The four forms picked by mouse and emulated touch. The tree at 14 mouse
  and 12 touch sizes with and without tester tools. Real server (test channel, two browsers, with the headers): all four forms seen, Phoenix, Glacier and Colossus felt by the other. Painting one tank took 0.3 ms more
  on average without a graphics card (1.4 to 1.7). Chromium only, no real phone or Safari. Sound checked to run, not listened to.

- 2026-12-23 (0.44.0): local mode, two players: ten spines leave at once, burn, both agree on health, grow back at the same pace for both, wait while nobody is near; forged messages (100 at once give one burst, with limited damage); a knock out at 100
  is real; the other three forms again; all 64 builds; bots; the tree at 14 mouse and 12 touch sizes. Real server (test channel, two browsers): all four forms. Chromium only, no real phone or Safari. Sound not listened to.

- 2026-12-23 (0.45.0): local mode: all four classes climbed from 1 to 100 level by level, evolving exactly at 5, 15, 30, 50, 75, 100 with the experience above; what others believe one level before and at each stage; a knock out at 100 (level 50, four stages
  back); all 64 builds; the tree at 14 mouse and 12 touch sizes. Real server (test channel, two browsers): four full builds seen. A newcomer hurts nobody for a second, so an attack test under load must wait longer than that. Chromium only.

- 2026-12-23 (0.46.0): local mode: which target is chosen in 17 situations (mouse and touch), fights with two real bots, the enemy aimed at further away than one behind the tank: Phoenix, Colossus, turrets and drones all hurt the one aimed at. All 64 builds, two players,
  bots, tester tools by mouse and emulated touch, the tree at 14 mouse and 12 touch sizes. Real server (test channel, two browsers): all four awakened forms. Chromium only, no real phone or Safari.

- 2026-12-23 (0.47.0): local mode, two players: the climb 149 to 150, both presses, what the other sees, a ship to 100, knocked out, respawn, home, title, reload; all four attacks hurt and both agree; damage and push the same at 20, 60 and 240 frames; walls; 200 forged
  casts at once, strange ships, an endless beam, a tank that casts; tap and stick on an emulated phone; title, card and tree at 6 mouse and 6 touch sizes; the tree of tanks at 14 mouse and 12 touch sizes with and without tester tools; 64 tank builds, awakened forms, bots, targets again. Real server (test channel,
  two browsers, with the headers): all four ships. Eight ships that all attack cost 20 ms per frame without a graphics card, eight full tanks 18. Chromium only, no real phone or Safari. Sound not listened to.

- 2026-12-23 (0.47.1): local mode: scrolling by real wheel and real swipes, also from a picture, the word below, ascending in the tree by mouse and touch, only your own element, the way of the old tank, knocked out, home, an earned ship after a reload; both pages at 8 mouse and 8 touch sizes with and
  without tester tools; the climb to 150, forged messages, 64 builds, bots, tap and stick again. Chromium only, no real phone or Safari.

- 2026-12-23 (0.48.0): local mode, two players: all sixteen attacks from four directions, both agree on health, nobody behind is hurt; damage and distance thrown at 20, 60 and 240 frames (equal within 12 percent), walls; floods of 150 forged casts and strange fields for eleven of the twelve
  new attacks (an absurd angle broke other games before the release, now refused); tap and stick on an emulated phone; three players changing ship and class while fighting, one leaving; the tree at 8 mouse and 8 touch sizes with the longest lines; the climb, forged messages, 64 builds, bots, scrolling again.
  Real server (test channel, two browsers, with the headers): all twelve hurt and both agree. Eight ships that never stop attacking cost 20 to 26 ms per frame without a graphics card, eight full tanks 17. Chromium only, no real phone or Safari. Sound not listened to.

- 2026-12-23 (0.48.1): damage per second of all sixteen attacks in the real code against the simulation; all sixteen between two players, frame rates, thrown distance, walls, 150 forged casts, three players changing ships while fighting, the climb, 32 tank builds, awakened forms, title and tree with a mouse; tap and stick on an emulated phone (one tap of Comet missed
  once with several browsers running, then five of five hit). Real server (test channel, two browsers): Comet, Cluster, Obelisk, Bubble burst, Shrapnel. Chromium only. In tests, never move a player straight through another: they crash and are hurt.

- 2026-12-23 (0.49.0): all sixteen tanks looked at in the arena from three directions and in the tree. Local mode, two players: fifteen attacks from four directions and Ice fangs by itself (in front, at the far edge, beyond, beside, behind), both agree on health; the same damage at 20, 60 and 240 frames;
  150 forged casts for eleven attacks; three players changing tank and class while fighting; the climb to 150 and back; tap and stick on an emulated phone for twelve; the tree at 8 mouse and 8 touch sizes; 32 plain builds, bots, awakened forms. Real server (test channel, two browsers): Ice fangs,
  Tidal wave, Cluster, Thunderclap. Eight Ascendants standing cost 16 ms per frame without a graphics card, all attacking 26 to 29, eight full tanks 17. Chromium only, no real phone or Safari. Sound not listened to.

- 2026-12-23 (0.49.1): the four pictures in the tree are painted at 8 mouse and 6 touch sizes, with the tester tools, counted by their pixels. Before, a window of 900 by 560 stayed empty: a check of layout alone does not see an empty picture.

- 2026-12-23 (0.50.0): all sixteen tanks looked at from four directions, all attacks from two or more. Local mode, two players: all sixteen attacks hurt and both agree; the same damage at 20, 60 and 240 frames (Sunbeam 10 percent more at 20); 150 forged casts for eleven attacks; three players
  changing tank and class; the climb; taps on an emulated phone for all sixteen; Ice fangs in front, at the edge, beyond, beside and behind; real server (test channel, two browsers): Sunbeam, Furnace, Water pump, Tidal wave, Thunderclap, Skylance, Arc web; the tree at 8 mouse and 8 touch sizes. Eight Ascendants standing cost 22 to 24 ms per frame without a graphics card, attacking 22 to 40 on average, eight full tanks 19 to 20.
  Chromium only, no real phone or Safari. Sound not listened to.

- 2026-12-23 (0.50.1): Thunder compared with 0.49.1 in pictures, with and without a target; two players in local mode and on the real server (test channel) agree on health. Chromium only.

- 2026-12-23 (0.50.2): all sixteen attacks looked at, Cyclone and Arc web from three directions; all sixteen between two players in local mode, both agree on health; the same damage at 20, 60 and 240 frames; taps on an emulated phone for six; three players changing tanks; real server (test channel): Thunderclap, Arc web, Rift, Obelisk. Chromium only.

- 2026-12-23 (0.51.0): local mode, two players: cards, Q and R, ash and heat seen by both, both agree on health, overheating once, cooling, strange fields and levels refused, a knock out at 15; the same damage at 20, 60 and 240 frames (4 percent more at 20); by mouse, emulated touch and with the tester tools; the tree at 8 mouse and 8 touch sizes; the climb to 150; three players changing tanks.
  Real server (test channel, two browsers): both skills. Chromium only, no real phone or Safari. Sound not listened to.

- 2026-12-24 (0.52.0): local mode, two players: cards, no ice at 25 percent, ice at the line and on a hit of 500, no damage, moving or attacking in it, seen by the other, thrown 150 units, at the wall too, 30 seconds wait, forged endless ice ends once, a knock out after it; the lock seen by both, regeneration after 5 seconds and at half pace. The throw is the same at 20, 60 and 240 frames.
  Ember's skills, the climb, three players changing tanks, forged messages, cards and tree by mouse and emulated touch, the tree at 8 mouse and 8 touch sizes again. Real server (test channel, two browsers): both skills. Painting without a graphics card, noisy: Tide 0.38 ms, with Cryostasis 0.8, in the ice 1.1, Thermal Lock 0.62, a full plain tank 0.68. Chromium only. Throwing bots was not tried by itself.

- 2026-12-24 (0.53.0): local mode: levels 1, 100, 151, 165 and 250 beside the health and on the name seen by a second player, a knock out from 250 to 200; picking skills by mouse, emulated touch and with the tester tools; scrolling by wheel and swipe; the climb; both pages at 8 mouse and 8 touch sizes. Not repeated on the real server, because no message changed. Chromium only. 0.53.1: the same again for the tree, for three classes.
  The layout test had not seen the first page since 0.51.0 (at 150 the tree jumps to its end): set `treeJump = 0` before looking at the top.

- 2026-12-24 (0.54.0): local mode, Chromium: as Arjun, with an older saved choice that had the tools off, all 104 names of the tree (four classes) picked by real clicks and by emulated taps; the switch turns the tools off; another name has none.

- 2026-12-24 (0.54.1): the blue looked at on six colors, two Ascendants and full plain tanks, beside plain and chilled ones; both skill tests of Ember and Tide between two players again. Local mode, Chromium.

- 2026-12-24 (0.55.0): local mode, two players: all four skills seen by both, both agree on health; Bedrock closes after a second, stays when pushed, opens when driving, 40 becomes 28 for both; the second Rift can be avoided; coil 45, 45, 45, 90; a miss, a shape and 6 seconds; a cheat that marks every Thunder as strong gets one in four. The same at 20, 60 and 240 frames; Thunder every 0.95 seconds in full flight instead of 1.05.
  Ember's and Tide's tests, all 108 names of the tree as Arjun by mouse and emulated touch, the tree at 8 mouse and 8 touch sizes, the climb. Real server (test channel, two browsers): all four. Painting without a graphics card: closed Bedrock and Slipstream 0.46 ms, Storm coil 0.42, a full plain tank 0.24. Chromium only, no real phone or Safari.

- 2026-12-24 (0.56.0): local mode, two players: all four domes seen by both, both agree on health; what each takes, breaking, coming back after 12, 15, 3 and 8 seconds, the burst only close by and only once however often it is forged, on bots but not on shapes, a Furnace 25 percent stronger once, the wave refilling, a miss not, a knock out clearing it. The same at 20, 60 and 240 frames.
  All 112 names as Arjun by mouse and emulated touch, both pages of the tree at 8 mouse and 8 touch sizes for the Tank, the skills of Ember, Tide, Monolith and Zephyr again. Real server (test channel, two browsers): all four, in three of four runs; in the first one Anna took a little damage that was not logged and did not come back. Painting without a graphics card: 0.25 to 0.37 ms, a full plain tank 0.26. Chromium only.

- 2026-12-24 (0.57.0): local mode, two players: all four domes of Citadel and Cyclone seen by both, both agree on health; limits, growing, coming back, lightning (not from afar, not without a culprit, not believed by somebody who never hurt the owner, twice at most when forged, strange names), the throw of 80 units, the speed; on bots, never on shapes; the same at 20, 60 and 240 frames.
  All 116 names as Arjun by mouse and emulated touch, the tree at 8 mouse and 8 touch sizes for the Tank, the domes of Caldera and Dreadnought and Zephyr's skills again. Real server (test channel, two browsers): all four. That test found a guard that ignored a second burst within 10 seconds, also after a knock out (Magma Glass, 0.56.0); two are allowed now. Chromium only.

- 2026-12-24 (0.58.0): local mode, two players: all eight skills, both agree on health, the same at 20, 60 and 240 frames; the rhythm of the rack (0.8 seconds instead of 1.2, twice); a leap of 50 units, none while standing; a stone driven against and hit with a throw of 200 units, never entered; fifteen attacks of Ascendants and the four plain
  guns with and without a stone in between (all but Obelisk, which goes where it is aimed). Forged: strange values in every new field, 150 stones at once (two stand), stones without the skill or from a small charge. Three players with random Sniper skills and one mixed fight of all classes and full plain tanks at the lake with bots: no errors, nobody inside a stone.
  A rack that never stops for 20 seconds, with and without full Tempo: every cast believed. Allowances count real time, so a test that steps the clock by hand must tie `performance.now` to it, or casts are refused.
  All 16 older skills fired once more between two players. Painting without a graphics card: 0.37 to 0.67 ms, a bare Sniper 0.33, a full plain tank 0.29.
  All 12 names of the Snipers as Arjun by mouse and emulated touch at 6 sizes each; stick and tap on an emulated phone. Real server (test channel, two browsers, with the headers): all eight. Chromium only, no real phone or Safari. Sound not listened to.

- 2026-12-24 (0.58.1): emulated phone with the processor slowed three times, without a graphics card, six full tanks fighting: 30.6 ms per frame before, 23.7 after (two runs each); six Ascendants the same as before (17). By simulation of the connection, average error of another player's place: 32 to 26 units (up to 90 ms jitter), 59 to 47 (up to 250 ms); jumps of speed between frames halved.
  Random touches with up to four fingers for 42 seconds, upright and sideways: the page zoomed before, not after; no errors. The line cut for 5 seconds on the real server (test channel): no web requests, back by itself. All tints compared in pictures. All eight Sniper skills again locally and on the real server, 16 older skills, a mixed fight of three with bots, names of the Snipers by touch.
  WebKitGTK (the engine of Safari, not Safari itself): all classes and Ascendants firing without errors. Not tested: a real phone, the turn of a real iPhone, waking a real phone from sleep.

- 2026-12-24 (0.59.0): local mode, two players: all eight skills, both agree on health, the same at 20, 60 and 240 frames (a cluster right in front hurts 15 percent less at 20, with and without Fusion); plates on all four sides; the wire torn; every skill on bots, none counted on shapes; a Standing Stone in between (only what comes out of the floor and splash pass).
  Forged: strange values in every new field, plates and bow flooded for 3 seconds (36 and 90 damage), from afar, without the skill, without frost (0). Two mixed fights of three players with bots. The 24 older skills give the same numbers as 0.58.1. All 12 names of Shotguns as Arjun by mouse and emulated touch at 6 sizes each, Snipers by mouse. Stick and tap on an emulated phone.
  Real server (test channel, two browsers, with the headers): all eight agree. Painting without a graphics card: 0.38 to 0.61 ms, a bare Shotgun 0.35, a full plain tank 0.24. Chromium only, no real phone or Safari. Sound not listened to.
  A test that steps the clock must tie `performance.now` to it (`t10` of 0.58.0 failed at random without). The text of the tree always has room for two lines now: a line more moved the names under the pointer.

- 2026-12-24 (0.60.0): local mode, two players: all four gifts seen by both, both agree on health; stars and boulders do the same at 20, 60 and 240 frames on a bot (136 and 119 to 121 in 16 seconds), spare calm bots, hold fire while hidden, stop at a stone; the orb heals 30 of 150, less under Thermal Lock; a flight of about 480 to 500 units (5 percent shorter at 20 frames), over a bot, stopping at
  the wall, landing beside a stone, no damage in the air, ready after 5 seconds of attacks the first time and 15.0 later. Forged: endless flying (believed 0 percent of 4 seconds after a real flight), strange values, 200 launches at once (42 damage in 2.5 seconds). Three players with random skills and gifts for 48 seconds: no errors. Growing at 15 and 30 without tester tools, a knock out at 30.
  All 64 names of the second page as Arjun, by mouse at 1280x720 and 900x560 and by emulated touch at 844x390, 390x844 and 320x568. The Fly button at four phone sizes, for both hands. Real server (test channel, two browsers, with the headers): all four. A gift costs 0.04 to 0.5 ms to paint without a graphics card (noisy), a whole Ascendant 0.6 to 1.6 in the same runs.
  The older skills were not measured again one by one. Chromium only, no real phone or Safari. Sound not listened to. A test that clicks names of the tree must wait until its scrolling has ended (900 ms).

- 2026-12-24 (0.60.1): stars and boulders next to shapes only: no launch in 10 seconds; a calm bot between shapes: every hit on the bot, the same at 20, 60 and 240 frames; none when left alone; circles of 47 and 50 units; a flight of 2.5 seconds and 1260 units at all three rates, the next after 15.0. Two players in local mode and the real server (test channel, two browsers, with the headers): all four gifts.
  0.60.2: one attack looked at frame by frame (on the floor after 0.14 seconds), the same hits as before at three rates, two players in local mode, the tree at 320x568 by touch.
  Three players fighting for 48 seconds, all 64 names of the second page by mouse and emulated touch. Chromium only, no real phone or Safari.

- 2026-12-24 (0.60.3): the three fixes shown broken before and right after, two players in local mode. All 32 skills with their gifts hurt a second player and both agree on health; 50 seconds of random keys and clicks and of random taps (33 random builds each): no errors, no broken numbers.
  Three players fighting for 48 seconds with bots. Not repeated on the real server, because no message changed. Chromium only, no real phone or Safari.

- 2026-12-25 (0.60.4): local mode, Chromium: putting on and taking off by typing, a reload, capitals, 11 swatches for others and 12 for Niki, what a second player sees, the colors under another name refused (shown as gold),
  the window at 1280x720 and four emulated phone sizes, a plain tank, a full tank and an Ascendant looked at. Live site after the merge, two browsers: Niki's colors seen by the other. No real phone or Safari.

- 2026-12-25 (0.60.5): two players in local mode: the star seen by the other, not under another name; all four classes, evolved tanks and Ascendants looked at; the window on four emulated phones. Chromium only.
  A test of the live site must not use `waitForFunction`: its security headers forbid the eval it needs.

- 2026-12-25 (0.60.6): local mode, two players: the circle seen by the other for "niki" and "Niki", not for another name, not while hidden or knocked out; an Ascendant in green, another player's still white. Chromium only.

## Open items

- Gifts by simulation (0.60.0, 60 duels per pair, a few points of noise), points gained against full tanks and young ones at levels 30 and 100: Fire Stars 4 to 13 and 3 to 11; Healing Orb 5 to 9 and 5 to 11; Rolling Boulders 3 to 8 and 4 to 11; Flight Tank minus 1 to 1 and minus 2 to 1 (0.60.1, with 2.5 seconds: about the same, 46 to 52 against others). The simulation flies as soon as it is hurt and knows
  neither running away nor diving, which is what the Flight Tank is for, so its worth to people is not known. If it feels weak, this is the first to look at. Against their own tank without a gift, stars win 99 and 88 for Caldera, as every help does there.

- Skills of the Shotguns by simulation (0.59.0, 80 duels per pair, a few points of noise), points gained against full tanks and young ones at levels 15, 40 and 100: Fusion 4, 3, 4; Reactive Plates 3, 5, 5; Undertow 7, 7, 6; Ice Ram 4, 3, 7; Slug 18, 2, 1; Rubble Armor 4, 1, 3; Live Wire 11, 6, 6; Tailwind 7, 2, 2.
  Against their own tank without a skill Slug (76 to 81) and Live Wire (97) win far more, because two equal tanks at close range decide by a hair. Slug is the first to look at if one turns out too strong early, Rubble Armor and Tailwind if one is too weak.

- Skills of the Snipers by simulation (0.58.0, 40 to 80 duels per pair, so a few points of noise), points gained against full tanks and young ones at levels 15, 40 and 100: Long Burn 6, 8, 2; Arbalest 5, 3, 2 (drawn only when that saves a whole hit); Spear Rack 7, 7, 9; Triple Needle 0, 5, 6; Afterglow 13, 14, 17 (simulated players never step around the line, so probably less);
  Jump Jets 14, 10, 10. Not measured: Backblast (nobody comes from behind in a duel) and Standing Stone.

- Domes of Citadel and Cyclone by simulation (0.57.0), points gained the same way: Obsidian 8, 9, 7; Jade 8, 6, 5; Storm 9, 9, 9; Wind 10, 10, 13 (160 duels per pair). What makes Wind strong is the speed, not the throw. It is the first to look at if one turns out too strong.
- Domes of glass by simulation (0.56.0), points gained against full tanks and young ones at levels 15, 40 and 100: Magma 12, 8, 7; Forge 12, 9, 7; Ice 11, 9, 7; Tidal 10, 9, 6 (160 to 200 duels per pair). Against the same tank without one they win 73 to 78 (Dreadnought) and 97 to 100 (Caldera): two equal Furnaces at close range decide by a hair, so there any help wins. Judge Tanks by the points against others.

- Skills of Monolith and Zephyr by simulation (0.55.0), points gained against full tanks and young ones at levels 15, 40 and 100 (160 duels per pair, 2 to 3 points of noise): Bedrock 3, 2, 9; Aftershock 4, 1, 4; Slipstream 7, 8, 9; Storm coil 8, 6, 5. For comparison Ember's and Tide's gain 4 to 10. Aftershock is the weakest: simulated players walk out of the second strike. Bedrock lost duels against the same Monolith without it, because it must stand still in front of a Rift.

- Skills of Tide by simulation (0.52.0), against Tide without one at levels 15, 40 and 100: Cryostasis 59, 52, 44; Thermal Lock 58, 66, 63 (60 to 100 duels per pair, a few points of noise). Against the other classes Cryostasis adds 4 to 7 points. Simulated players never run away after the ice breaks, so it may be worth more to people. Healing in the ice was tried and is far too strong (85).

- Skills of Ember by simulation (0.51.0), against Ember without one at levels 15, 40 and 100: Ashen Recovery 57, 64, 63; Furnace 63, 63, 57. Against each other 42 to 51. With 60 duels per pair, so a few points of noise. The simulation never lets a Furnace cool on purpose.

- 0.50.0 after the beams came back (12 duels per pair, noisy), against the other fifteen at levels 1, 40, 100: Sunbeam 49, 57, 57; Water pump 36, 56, 57; Skylance 38, 37, 37; Ice fangs 54, 47, 50. Water pump wins 70 percent against full tanks at 100, the most of these four.
- 0.50.0 before that by simulation, share won against the other fifteen at levels 1, 40 and 100: 29 to 74, 36 to 59, 38 to 61. Against full tanks at 100: 39 to 70. Weakest: Skylance (38), strongest: Boulder (61). The simulation waits for the full charge and knows neither missing a release nor hitting several at once.

- Ice fangs by simulation (0.49.0): 50, 53 and 53 percent against the other fifteen at levels 1, 40 and 100, and 48 against full tanks.

- Ships by simulation (0.48.1, `node tools/balance.js 40 "Sixteen"`), share of duels won at ship level 100 against full tanks of all classes (Fire, Water, Earth, Air): Normal 54, 61, 47, 58; Tank 62, 43, 61, 48; Sniper 51, 56, 61, 54; Shotgun 44, 43, 47, 56. Among the sixteen ships 41 to 58.
  At ship level 1 among themselves they still differ much (Water pump 18, Furnace 26, Boulder 68, Rift 69). The figures noted for 0.48.0 were partly wrong: slow attacks were not aimed ahead. Damage per second of the simulation now agrees with the real game code within about 20 percent (Bubble burst and Shrapnel
  from far away do up to half more in the real code). Attacks on several enemies at once still count for nothing.

- Awakened elements by simulation, against the same tank without them (Normal, Tank, Sniper, Shotgun): Phoenix 65, 63, 49, 59 (0.44.0); Glacier 72, 78, 49, 70; Colossus 66, 70, 52, 65; Tempest 62, 71, 63, 63.
- How long the climb to each of the new levels takes in real play is not measured. By simulation the parts stay balanced at their new levels: at 15 and 30, choices of one class win 39 to 61 percent against each other. At 5 Auto turret wins 55 against 35 for Rocket boost,
  and Scope 63 against 38 for Cloak (few duels, so a few points of noise).

- Security, still open: anyone can send messages with the id of another player, and change their own health, place and speed; 40 invented players can fill the arena for others; the channel
  can be flooded until the free limits of Supabase are reached. Only a server that decides, or signed messages for the first, can solve these.
- The Supabase project accepts new accounts by email though the game has none: the user can switch that off in the dashboard.

- Music: about 45 megabytes of memory (stored pictures: up to 96 for shapes and 96 for tanks) once all three songs are made. Not measured on old phones.

- Master forms by simulation, against the same tank without them: Quad rockets 80 (ready at the start of the fight; the same at 10 and 30 seconds, because simulated duels end sooner), Energy core 71, True mirror 68, Supernova 67, Shockwave 60, Quills 53,
  Gravity well 53, Ring of fire 52 (how often a ring closes is a guess), Drone swarm 51, Stun quake 50, Blizzard 49, Adrenaline 47. Railgun and Ricochet need several enemies and are not measured.
- The way from 65 to 90 takes about as much experience as everything before it (58500). How long that is, is not measured.

- Phones against mice: whether aim help is too weak or too strong is not measured.

- Final forms by simulation (0.35.0), against the same tank without the last step: Great bubble 68, Mark 71 (0.37.0), Fang 61, Icicle blast 58, Spinning saw 56,
  Twin turrets 55, Hydro boost 53, Stealth 49 percent (water and hiding are not simulated).
- How long the climb from 40 to 65 takes is not measured. A knock out at 100 leaves level 50 (final form kept), at 75 level 37 (element kept), at 50 level 25 (element lost).

- Balance to watch (simulated duels, 0.29.0): choices of one class win 36 to 59 percent against each other. The Speed stat is still weakest.
- 0.35.0 by simulation, at levels 40 and 65: choices of one class win 40 to 62 percent against each other. Speed is still the weakest stat for a Tank (24).
- Not simulated: how hard the lake bots are, and how fast the lake gives levels.
- Elements by simulation (0.30.0): 41 to 59 percent against each other, except Water on a Tank (30). How much easier a frozen tank is to hit is an
  assumption in `tools/balance.js`, and the pieces of rocks are not simulated.
- Anyone who plays as Arjun has the tester tools. A real lock needs checks on a server.
- Server side checks against cheating (see above). A changed game could pose as the host of the bots.
- Two of the 120 shapes start inside grass (no clear spot in their square); harmless.
- Ideas raised but not built: damage and fire rate tuning if fights
  feel too short (currently about 2 seconds to knock someone out).
