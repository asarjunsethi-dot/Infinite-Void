# Changelog

Every update to VOID (first called Infinite Void) is recorded here, newest first.

## 0.60.6 (2026-12-25)

- A green magic circle with a star turns under the tank of **Niki**, at every level and for every class. As an Ascendant she has the circle of her element, in green instead of white.

## 0.60.5 (2026-12-25)

- **Niki** is all black, barrels included, and emerald is the only other color. The stones are flat blocks like everything else in the game: long ones along the edges of the body, one in every side and one on each barrel. Her shots are emerald too.
- Her star is an emerald of the same kind instead of yellow. The other stamps stay yellow.

## 0.60.4 (2026-12-25)

- The player name **Niki** has a color nobody else can choose, a purple close to black like obsidian, trimmed with glowing emeralds in gold settings, with gold barrels and a yellow stamp. Typing the name puts them on, with a star if no stamp was chosen. Any other name brings the earlier colors back. In the customize window Niki can still pick everything else.
- Other players see this color too, and refuse it from anyone with another name.

## 0.60.3 (2026-12-24)

- Phones: a tap, Auto and the aim help no longer pick an enemy that flies, because nothing can hit it. They take the next one instead.
- Two players exactly on top of each other, for example after a landing, are pushed apart. Before, both were pushed the same way and stayed stuck for a moment.
- Space does not start a flight while the skill tree is open, and the Fly button is gone while it is.

## 0.60.2 (2026-12-24)

- **Rolling Boulders** float around the tank, turning slowly. Only to attack they drop to the floor, land with dust and roll into the enemy; on the way back they rise again. Damage, reach and pace are the same.

## 0.60.1 (2026-12-24)

- **Rolling Boulders** circle the tank and roll as they go, instead of lying to both sides of it.
- **Flight Tank**: a flight lasts 2.5 seconds instead of 1, about 1260 units, a whole screen. Still 15 seconds from one flight to the next.
- **Fire Stars** and **Rolling Boulders** attack only other players and bots, also bots that are still calm. They never touch shapes, so they no longer gather experience from them.

## 0.60.0 (2026-12-24)

- The next stage of the Ascendants, at level 180. Every element gives one gift to all four of its tanks. It arrives by itself, like the elements of the plain tanks grow:
  - **Fire Stars** (Fire): two burning stars circle the tank, fly at the nearest enemy for 9 damage, set it on fire and come back. Each goes again after 3.2 seconds.
  - **Healing Orb** (Water): a ball of water floats above the tank. Once you are hurt it pours out over you and heals a fifth of your health in 3 seconds, with falling drops, green signs and a ball that shrinks. Full again after 10 seconds.
  - **Rolling Boulders** (Earth): two large boulders roll into the nearest enemy for 17 damage and knock it back. Each goes again after 4.4 seconds.
  - **Flight Tank** (Air): a floating glass tank that five full attacks fill. Full, it locks on to the back, and Space (or Fly on a phone) lets you fly for one second over tanks, shapes and stones. Nothing hits you in the air and you cannot attack. 15 seconds between flights.
- The skill tree has a new row at 180 with the four gifts.
- New key in the settings: Fly, on Space.
- `tools/balance.js` knows the gifts (`"Gift of"`).

## 0.59.0 (2026-12-24)

- The four Ascendants of the Shotgun pick one of two skills at level 165, so all sixteen Ascendants have theirs. One rebuilds the gun, the other the hull:
  - **Fusion** (Scorcher, gun): three or more splinters in one enemy melt together into one blast, 40 percent stronger. Others close by take half.
  - **Reactive Plates** (Scorcher, hull): four plates. A hard hit sets off the one it lands on, which halves it, hurts for 12 and throws whoever stands on that side. Each is back after 10 seconds.
  - **Undertow** (Breaker, gun): the fangs lean toward you, drag everyone they strike up to 80 units closer and chill half as much again.
  - **Ice Ram** (Breaker, hull): drive into a chilled enemy for 30 damage and throw them 90 units, without being hurt by the crash. Ready again after 3 seconds.
  - **Slug** (Crusher, gun): a full charge is one block. It flies half as far again, stops at the first enemy and throws them 100 units.
  - **Rubble Armor** (Crusher, hull): every attack that hits an enemy adds a block, up to four. Each swallows 8 damage of one hit.
  - **Live Wire** (Squall, gun): the nearest enemy struck stays on the wire for a second and takes 10 more damage, unless they get away.
  - **Tailwind** (Squall, hull): every web that hits an enemy makes you 12 percent faster, up to three times, for 3 seconds.
- Aim help and the aiming lines know that a Slug flies further.
- Fixed: names in the skill tree moved away under the pointer when a longer description appeared.
- `tools/balance.js` knows these skills, and `BARE=1` adds a tank without a skill to the tables.

## 0.58.1 (2026-12-24)

- Other players and bots move evenly on uneven connections, such as mobile data: messages carry the clock of their sender, and a late one no longer pulls its sender back.
- Crowded fights cost less: the flash of a hit, fire and cold on a tank are now stored pictures, not painted anew in every frame.
- Fixed on phones: two fingers could zoom the whole page in the middle of a fight; the picture could keep its old size after turning an iPhone; the page could stay pushed up after typing a name.
- Fixed: when the connection broke, the game sent 15 web requests per second and still said "Online". It now waits, says "Connecting again" and comes back by itself, sooner after a phone slept or changed its network.

## 0.58.0 (2026-12-24)

- The four Ascendants of the Sniper pick one of two skills at level 165. One rebuilds the gun, the other the hull:
  - **Long Burn** (Javelin, gun): the Comet grows as it flies, from 15 percent weaker at the muzzle to 40 percent stronger at full reach.
  - **Backblast** (Javelin, hull): every full Comet also fires backwards: 15 damage, and enemies close behind you are thrown 120 units.
  - **Arbalest** (Harpoon, gun): keep holding a full lance for up to half a second more, for up to 50 percent more damage. You are 25 percent slower meanwhile.
  - **Spear Rack** (Harpoon, hull): a lance that hits an enemy loads a spare spear, and the next charge takes half the time. Two spears, each back after 5 seconds.
  - **Triple Needle** (Spire, gun): two smaller needles rise beside the great one, each with half of the damage. The great one does 15 percent less.
  - **Standing Stone** (Spire, hull): a full Obelisk stays for 3 seconds as solid rock. No tank drives and nothing shoots through it, whoever it belongs to. Back after 3 more seconds.
  - **Afterglow** (Arrow, gun): the line of Skylance stays for 0.8 seconds and strikes whoever crosses it once, with a quarter of the damage.
  - **Jump Jets** (Arrow, hull): every full Skylance makes you leap 50 units where you steer.
- `tools/balance.js` knows these skills, and tries other numbers with `TRY`.

## 0.57.0 (2026-12-24)

- Citadel and Cyclone pick one of two domes of glass at level 165, so all four Ascendants of the Tank have their skills:
  - **Obsidian Glass** (Citadel, black): no hit does more than 10 damage; it takes the rest, up to 40. Small hits go straight through. Whole again after 6 seconds without a hit.
  - **Jade Glass** (Citadel, green): takes 30 percent of every hit, up to 25, and grows back all the time, even in a fight. Once broken it is gone for 12 seconds.
  - **Storm Glass** (Cyclone, violet): takes 25 damage. Lightning strikes whoever breaks it for 20, from up to 480 units away. Back after 12 seconds.
  - **Wind Glass** (Cyclone, turquoise): takes 15 damage, then throws everyone near away and makes you 20 percent faster for 2 seconds. Back after 12 seconds.
- Fixed: when a Caldera was knocked out and came back quickly, the next burst of its Magma Glass did nothing to other players.

## 0.56.0 (2026-12-24)

- Caldera and Dreadnought pick one of two domes of glass at level 165, each with a color of its own. Thick plates slide out and fall off as a dome is used up; when every second plate is left, floating and lighting up, it is about to break.
  - **Magma Glass** (Caldera, dark red): takes 30 damage, then bursts. Enemies close by lose 20 health and burn for 5 more. Back after 12 seconds.
  - **Forge Glass** (Caldera, gold): takes a quarter of every hit. Once it has stored 30, your next Furnace does 25 percent more damage, and new glass closes after it.
  - **Ice Glass** (Dreadnought, white): takes 30 damage and is whole again after 3 seconds without a hit. Once broken it is gone for 15 seconds.
  - **Tidal Glass** (Dreadnought, deep blue): water takes 40 percent of every hit, 30 in total. Every enemy your Tidal wave strikes brings back a quarter; a broken dome returns after 8 seconds without a hit.
- The first numbers were much higher (60, 45 and 70 damage taken). Simulated duels showed them to be far too strong.

## 0.55.0 (2026-12-24)

- Monolith picks one of two passive skills at level 165:
  - **Bedrock**: stand still for a second and stone plates close around you. They take 30 percent of all damage, and you can still attack. They open as soon as you drive.
  - **Aftershock**: Rift strikes a second time half a second later, with smaller rocks and half the damage. A low block of stone at the back lifts and drops with it.
- Zephyr picks one of two at level 165:
  - **Slipstream**: the faster you fly, the faster Thunder charges, up to 15 percent. Two turbines at the back.
  - **Storm coil**: every hit on an enemy lights a ring on two coils. With three rings lit, the next hit does double damage. The rings go out after 6 seconds without a hit; misses and shapes never use them up.
- The numbers of three of them were changed after simulated duels: Slipstream had 30 percent, Storm coil 75 percent more damage, Aftershock 35 percent after 0.75 seconds.
- On tablets and phones held sideways the two skills of an Ascendant stand one above the other, because their names touched.

## 0.54.1 (2026-12-24)

- **Thermal Lock**: whoever is locked turns bluer, for as long as their healing is halved. The clamps on the health bar are gone.

## 0.54.0 (2026-12-24)

- **The name Arjun can pick everything in the skill tree at once**, whatever the level: every class, part, Ascendant and passive skill. The tester tools are now on by default for that name; the switch in the settings turns them off.

## 0.53.1 (2026-12-24)

- **The page of the Ascendants grows like levels 1 to 100**: your class on top, from it the lines part to its four Ascendants at 150, and from each of those to its two skills at 165. Your way is gold, and pointing at a name lights its way and dims the rest.
- Where eight names do not fit side by side (phones, narrow windows) the two skills of an Ascendant stand one above the other.

## 0.53.0 (2026-12-24)

- **Ascendants count on from level 150**: level 1 is shown as 151, the first skill comes at 165, the highest level is 250. The same in the skill tree, beside your health, on names and after a knock out. Nothing else about their levels changed.
- **Skill tree**: the passive skills of all four Ascendants are always listed below their names, instead of only those of the one pointed at.
- **ASCENDED** stands in bright white at the bottom of that page. The arrows and the words "Level 1 to 100" are gone.

## 0.52.0 (2026-12-24)

- **Passive skills of Tide** (Normal, Water) at level 15, worn as parts on its body:
  - **Cryostasis**: the hit that would leave less than 20 percent health puts the tank in a block of ice for 2 seconds instead, with at least 1 health left. Nothing hurts it there; it cannot move or attack, and its beam refills. Then the ice shatters, throws everyone near away (150 units) and slows them for 2 seconds. Ready again after 30 seconds: the two bottles at the back fill up. A ring above the tank shows how long the ice still holds.
  - **Thermal Lock**: the pump slows whoever it hits by 14 percent. For 6 seconds after the last hit all healing is halved and health comes back by itself 2 seconds later. Clamps of ice on the health bar show it.

## 0.51.0 (2026-12-23)

- **First passive skills of the Ascendants**: Ember (Normal, Fire) picks one of two at level 15, on the cards (Q and R) or in the skill tree, and wears it as parts on its body.
  - **Ashen Recovery**: the beam leaves a fire for 1 second (10 percent more damage). When it goes out on an enemy, its ash flies back and returns 30 percent of the beam and 6 health. Scoops, pipes and an ash bin.
  - **Furnace**: hits heat the tank, heat adds up to 40 percent damage, and at full heat it loses 12 health and starts cold again. Never knocks you out. A boiler with chimneys, ribs and collars that glow with the heat, and a ring above the tank.
- **Skill tree**: Ascendants are names like every other evolution, and the picture at the top shows the one you point at. Their skills are in a row below.
- The tree now opens fully at the Ascendants the first time too.

## 0.50.2 (2026-12-23)

- **No more ball at the gun while charging** for Monolith, Caldera, Dreadnought, Cyclone, Spire, Arrow and all four Shotguns. The light of the muzzle still grows. Arrow keeps its two aiming lines, Javelin its ball of fire, Citadel its rock and Harpoon its spear.
- **Thunderclap of Cyclone** is one front of wind that rises in steps, with a bright edge and bars of air drawn along behind it.
- **Arc web of Squall** is a net of glowing lightning: bolts in a fan, tied together by thin arcs.
- **No flat shapes under the attacks** any more: cones, tracks, tiles and circles on the floor are gone. Obelisk warns with eight small blocks that close in on the spot.

## 0.50.1 (2026-12-23)

- **Thunder of Zephyr has its old bolt back**: jagged, glowing lightning with branches, and arcs that gather at the gun while it charges. Its numbers did not change.

## 0.50.0 (2026-12-23)

- **All Ascendants are smaller**: a fifth less in every direction, with their circle, and as easy or hard to hit as a plain Normal (radius 20 instead of 24).
- **Better looking Ascendants**: a turret on a ring with cheeks, vents, a gun shield and a raised hatch, a hull with a skirt, a sloped front and lamps, barrels in two steps, and armor in layers for all sixteen.
- **Every attack but the two beams is charged**, as those of the Snipers were: hold to gather it, let go to attack. A tap gives a small one. Cubes of the element gather in front of the gun. Furnace flows by itself once let go, for as long as was gathered. Sunbeam and Water pump stay as they were: they flow while you hold.
- **Ascendant Shotguns reach less far**: Cluster and Shrapnel 220 (290), Ice fangs 230 (300), Arc web 200 (250).
- **Attacks built from blocks**, in the style of the arena: Furnace, Comet, Cluster, Tidal wave, Boulder, Obelisk, Shrapnel, Thunder, Thunderclap and Arc web. Tank and Shotgun attacks have more to see, those of Air have one clear shape each. Water pump is a thin blue beam with rings now, like Skylance. Sunbeam, Skylance, Rift, Ice lance and Ice fangs keep their look.
- Damage was set again for the new range and the charge. Close range and Furnace hit harder, Rift, Thunder, Boulder and Thunderclap a little less.
- Everyone has to reload the page: old and new versions do not meet.

## 0.49.1 (2026-12-23)

- Fixed: in low computer windows the pictures of the four Ascendants were missing in the skill tree (since 0.47.1).

## 0.49.0 (2026-12-23)

- **Sixteen new tanks for the Ascendants**, one for every class and element, in place of the four ships. They are built like the tanks you know: hull, turret and barrels in flat blocks, with the element as armor and drive.
  - **Normal**: Ember (Fire), Tide (Water), Monolith (Earth), Zephyr (Air).
  - **Tank**: Caldera, Dreadnought, Citadel, Cyclone.
  - **Sniper**: Javelin, Harpoon, Spire, Arrow.
  - **Shotgun**: Scorcher, Breaker, Crusher, Squall.
- Their turrets carry your color, your second color and your stamp. Barrels jump back when they shoot, muzzles glow, and shots leave from the end of the barrel.
- **Ice fangs replaces Bubble burst** (Breaker): five rows of ice burst out of the floor, each wider and higher, and chill whoever they strike.
- The skill tree and the card at level 150 show the four tanks of your own class. Whatever you earned stays yours.
- This is level 1 of the Ascendants. Their new parts at levels 15, 30, 75 and 100 follow one at a time.
- Players with an old tab must reload to meet the others (new channel).

## 0.48.1 (2026-12-23)

- **Weak ship attacks are stronger**: Obelisk rises sooner, wider and more often. Comet hits harder and charges again sooner. Cluster goes off sooner, wider, harder and more often. Rift and Water pump hurt slightly more.
- Boulder, Bubble burst and Shrapnel hurt slightly less.
- The simulation of duels now aims slow attacks ahead of a moving target and throws people as the game does. Some figures given with 0.48.0 were wrong because it did not.
- Players with an old tab must reload to meet the others (new channel).

## 0.48.0 (2026-12-23)

- **Ascension, second step: every class now has its own attack on every ship**, sixteen in all. The class you were as a tank decides the attack, your element decides the ship.
  - **Tank**, strong and close: Furnace (a wide cone of white hot metal), Tidal wave (carries everyone along), Boulder (rolls over everyone and throws them aside), Thunderclap (a wall of pressure that throws everyone back).
  - **Sniper**, far away: Comet (flies through everyone, its trail burns), Ice lance (breaks inside its target, chills and hurts whoever stands near), Obelisk (marks the spot at your cursor, then a needle of stone shoots up), Skylance (a line of light through everyone). All but Obelisk are charged: hold, then let go.
  - **Shotgun**, close up: Cluster (splinters that stick, then go off), Bubble burst (bubbles that shove), Shrapnel (a storm of stones), Arc web (arcs that jump from enemy to enemy).
  - **Normal** keeps Sunbeam, Water pump, Rift and Thunder.
- Ships also take after their class: a Tank has more health, a Shotgun is faster, a Sniper sees further.
- The skill tree and the card at level 150 name the attack of your own class.
- Whoever is thrown again and again is thrown less far each time, and one attack of many pieces cannot knock out a healthy tank by itself.
- Players with an old tab must reload to meet the others (new channel).

## 0.47.1 (2026-12-23)

- **Ships are the end of the skill tree, not a class.** They are gone from the title, which shows the four tanks and nothing else.
- **The skill tree scrolls**: the tank first, then Ascension at level 150 with the four ships. Use the wheel, a thumb, or the word below the tree. Rows fade away at the edge and come back when you scroll up.
- You can ascend right in the tree: press your ship twice (on a phone tap it, then the button twice). The card at level 150 stays.
- A ship keeps showing the way of the tank it was.
- A ship you have earned stays yours: pick it in the tree at any level. Home always begins with a tank.
- Testers pick ships in the tree, not in the row of classes.

## 0.47.0 (2026-12-23)

- New: **Ascension**, the first of three steps. Tanks now climb to **level 150**. There you unlock "Ascension": leave the tank behind and begin again at level 1 as a ship, shaped by the element of your tank. Press Q (or tap the card) twice.
  - **Seraph** (Fire), Sunbeam: a beam that burns hotter the longer it stays on the same enemy.
  - **Leviathan** (Water), Water pump: a jet that pushes enemies away. The push gets weaker on the same enemy, so nobody is held against a wall for good.
  - **Monolith** (Earth), Rift: rocks burst out of the floor in a line, each larger and stronger than the one before.
  - **Zephyr** (Air), Thunder: hold to charge, let go to strike. It jumps to whoever stands close to the target.
- Ships float above a glowing white circle, cross the lake without slowing down, and carry your colors.
- Every level from 100 to 150 costs 1500 experience, 75000 in all. A ship starts with no points, has the same four stats and climbs to level 100. It keeps being a ship when knocked out, at half the level.
- Ascending is saved in your browser for good: a new word on the title, Ships, lets you start as any ship you have unlocked.
- Knocking out a ship pays like a much higher tank. A level above 100 does not make a tank worth more.
- Until the next step all four classes have the same attack per element. The skill tree of the ships follows after that.
- Testers find the four ships in the skill tree, beside the classes.
- Players with an old tab must reload to meet the others (new channel).

## 0.46.0 (2026-12-23)

- **Parts attack where you aim**: turrets, drones, rockets, quills, the energy core and the forms of level 100 go for the enemy you aim at first, then for the nearest enemy, and only then for shapes. With several enemies in that direction, the one closest to your cursor counts.
- **Twin turrets** both attack an enemy you aim at. They only split up when you aim at nobody.
- **Phoenix and Colossus are kept for enemies**: they are never spent on a shape while an enemy is within about half a screen.
- If you shoot right at a calm bot, your parts now join in. Bots you do not aim at are still left alone.
- **Tempest**: the wide circling lines on the floor and the small loops above the turbines are gone. The skill itself did not change.

## 0.45.0 (2026-12-23)

- **New levels to evolve**: 5, 15, 30, 50, 75 and 100, instead of 10, 25, 40, 65, 90 and 100. The start is fast, and each step is longer than the one before.
- Experience needed in total: first part 420 (was 1620), second part 3570 (was 9720), element 13920 (was 24570), final form 38220 (was 64320), master form 85470 (was 122820), awakened element 151470 (the same).
- A knock out at level 100 leaves level 50, which now gives you four of the six stages back at once instead of three.
- What a level costs, the stat points and the highest level did not change.
- Players with an old tab must reload to meet the others (new channel).

## 0.44.0 (2026-12-23)

- **Phoenix is new**: the wings are now ten real spines of molten stone. When an enemy comes close, all ten shoot out of the wings in a fan and set whoever they hit on fire. Your tank is then without wings, and the spines grow back one by one within 7 seconds.
- Removed: the second life of the Phoenix. A knock out is a knock out again, for everyone. It won 90 percent of simulated duels for a Shotgun; the spines win 59.
- Spines can be dodged, bent away by a Tempest and stopped by a shield like any other shot. They leave bots alone that did nothing, and strike shapes only while you shoot.
- Players with an old tab must reload to meet the others (new channel).

## 0.43.0 (2026-12-23)

- New: **level 100**. The highest level is now 100 instead of 90, and there the element you chose at level 40 grows by itself into a real piece of your tank with a passive skill. No new key, nothing to press. All classes have the same four:
  - **Phoenix** (Fire): wings of molten stone. A knock out brings you back with a little health in a blast of fire, once a minute, or every two minutes with a Shotgun. The wings are cold and dark until they are ready again.
  - **Glacier** (Water): four plates of ice around the hull. They take damage before you do, each plate that breaks chills everyone near, and they grow back one by one.
  - **Colossus** (Earth): three boulders circle the tank. They throw themselves at enemies who come near, shove them and split into pieces. They grow back.
  - **Tempest** (Air): four turbines on the corners. Shots of others bend away as they come near, so some of them miss. It also makes you a little faster.
- Others see how much is left: the glow of the wings, the plates and the boulders are the true state of the tank.
- How strong a form is depends a little on the class, so that no class gets far more out of it than another.
- The skill tree has a new row at level 100. Pointing at an element now also lights what it becomes.
- The way from level 90 to 100 takes 28650 experience, 151470 from level 1. You get no more stat points than before.
- Players with an old tab must reload to meet the others (new channel).

## 0.42.1 (2026-12-22)

- Fixed: **lag that came back again and again**. The stored pictures of turning shapes did not fit on sharp screens, so the game threw all of them away and painted them again every few seconds. Now they fit, and only the ones not used for longest leave.
- Fixed: many new pictures in one frame were felt as a hitch. They are now spread over several frames, and a picture that is nearly the same stands in for a moment.
- Fixed: with a Sniper, every focus near the lake painted the whole lake again, twice.
- Fixed: a song that started stopped the game for a moment. It is now prepared in small pieces.
- Automatic quality no longer judges a device by its busy first seconds in the arena, and a change of quality no longer throws every picture away.
- Measured on a slowed computer with the same walk before and after: the worst frame went from 258 to 46 milliseconds, frames over 33 milliseconds from 80 to 14.

## 0.42.0 (2026-12-22)

A security check of the game and its website. Each problem below was first reproduced with a script that plays the attacker, then fixed and tried again.

- Fixed: **one broken message could freeze the game of every player** until they reloaded, for example a color or class that does not exist, or an angle that is no number. Everything that arrives is now checked, and a frame that fails no longer stops the game.
- Fixed: a cheater could send 100 shots in one moment, or shoot from the other side of the arena. Shots, turrets, rockets, drones, mines, blasts and master forms now count only as often as the tank can really use them, and only from near where it stands. The same holds for bots.
- Fixed: invented knock outs gave anyone level 90. One now pays once per life, only when you hurt that player within the last 15 seconds.
- Fixed: one message could make all shapes vanish and break them for good.
- Fixed: hundreds of invented players could fill the arena. At most 40 others are taken in, and someone new cannot hurt anybody for a second.
- Fixed: shots piled up while the game was in a hidden tab.
- Fixed: after a device slept, its shapes could stay different from those of the other players.
- **Website**: the browser now runs only the game's own scripts and the one library for online play, and refuses that library if a single character of it changes. Other sites can no longer show the game inside their page. Notes and tools are no longer served.
- Not solved: a cheater can still change their own health, place and speed, or pretend to be another player. That needs a game server.
- Players with an old tab must reload to meet the others (new channel).

## 0.41.0 (2026-12-22)

- **A clear new look** for the title, respawn, stats, evolution, settings, controls, customize, updates and the skill tree: thin words and lines on clear rounded panes, with the arena softly blurred behind them. Gold marks only what is chosen or on.
- The stats, and the choices of an evolution, share one pane instead of a box each.
- **Controls**: the keys are plain words in two groups, what you do in a fight and how your tank grows.
- Settings, controls and updates have a heading. The title steps aside while a window is open.
- **Speed**: low quality has no blur. Automatic quality takes it away on a device that is slow on the title or in a fight.
- Fixed: the list of updates opened at its end in low windows.

## 0.40.2 (2026-12-22)

- Fixed: the description in the skill tree lay on your health bar in short windows, with the tools of the tester on. The tree closes up there, and your health steps aside whenever a text would still reach it.
- Fixed: on phones held sideways the last row of the tree stood beside its lines, with the tools of the tester on.

## 0.40.1 (2026-12-22)

- **Undertow**, the song of the lake, has a new tune: a short climbing figure that the bells hint at and the horn takes over. Chords, drums and mood are the same.

## 0.40.0 (2026-12-22)

- **Music**: three songs that loop without a gap. Adrift, slow and weightless, on the title. Charcoal, a steady pulse, in the arena. Undertow, dark and heavy, near the lake.
- The songs fade into each other, and each goes on where it stopped when you come back to its place.
- **Settings**: a slider for the music, below the volume. M still silences everything.
- Sound stops while the game is in a hidden tab or the phone shows something else.
- The songs are written as notes and played by the game itself, so there are no sound files to load.

## 0.39.0 (2026-12-22)

- **No texts on top of each other**: messages share one column, on narrow windows above your health instead of over the corner buttons. The open skill tree puts away the leaderboard, messages and whatever else stood in its way.
- **Names of tanks close together** are stacked, with a thin line down to the tank. Damage numbers glide to a free place beside names and other numbers.
- **Phones**: names and numbers in the arena no longer shrink with the screen. The first hint and a message never show at once. "Upgrades" stands clear of the leaderboard. On small phones the tree breaks long names into two lines.
- Messages and the leaderboard have a darker backing, readable over grass and tanks.
- **Smoother crowds**: with many turning tanks the game threw its stored pictures away and painted them again all the time. Now it stores only what is shown again.

## 0.38.2 (2026-12-22)

- **Skill tree**: pointing at a part (or tapping it on a phone) lights its whole path, from the part of level 10 to the forms of levels 65 and 90, and fades the rest. The row of elements hid which part leads to which form.
- Fixed: a tank slowed by a Gravity well did not read "Slowed".

## 0.38.1 (2026-12-22)

- **Quad rockets** fire every 10 seconds, 30 before. Damage is unchanged. Other players' games accept salvos that often too.

## 0.38.0 (2026-12-22)

Master forms at level 90: every part of level 25 grows into something larger. It comes by itself, like the final forms.

- Normal. Drone swarm: four drones that prefer the enemy you point at. Energy core: healing past full health fills a glass core on the
  tank, which fires at the nearest enemy when full. Ring of fire: close a ring with your trail and everything inside it burns. Quad rockets:
  four rockets every 30 seconds that spread over up to four enemies.
- Tank. Gravity well: pulls from further away, slows, and draws in shards. Stun quake: locks tanks in stone for 3 seconds, then they are safe from
  the next one for 7. True mirror: every 10 seconds one whole attack goes back and never misses. Supernova: a much larger blast with shards that stay stuck.
- Sniper. Railgun: stronger and faster with everything a shot flies through, up to five times. Ricochet: hits on a marked enemy can jump to three
  others. Boomerang: shots fly home and cut what is in between. Cluster mines: six larger mines that go off by themselves in the end.
- Shotgun. Adrenaline: 2 seconds of speed after every third hit. Blizzard: a wide storm that slows, more so near you. Quills: stick in
  enemies and turn drained health into experience. Shockwave: the second shot is harder and throws enemies away.
- The level cap is 90. Points end at 23, one short of a full tank. The skill tree has a fifth row on every layout.
- A new part starts half a second after it is chosen. Before, its first attack could leave before other players knew of the part, and was lost.
- Fixed: when two mines went off at almost the same moment, the second did no damage to other players.
- Balance tool: a group for level 90.

## 0.37.0 (2026-12-22)

- **Mark** (level 65, Sniper) works on enemies only: players and bots, never shapes.
- Mark helps far shots much more. The further a shot still has to fly, the wider it may miss and still turn in: at full range about 175 units beside the enemy, 65 before. Up close nothing changes.
- Enemies are easier to mark: the cursor may be 30 units beside them, 16 before. On phones the enemy closest to your line of fire is marked.
- **Repair kit** shows its healing: a soft green light, a ring that spreads over the floor and small plus signs that rise, until you are at full health. Other players see it too.

## 0.36.0 (2026-12-22)

- **Fire trail** is made of small hot cubes now. They land behind the tank white hot, cool to blue and then dark, and shrink away as the fire goes out. A soft light under them shows where the floor burns. Damage and time are unchanged.
- Fixed: moving the mouse while the game was loading caused a hidden error.

## 0.35.1 (2026-12-22)

- **Skill tree button** at the top left, between the settings and the player count, on computers as well as phones. It turns gold while there is a part to choose. Tab still works.
- Fixed: **bots near the lake** forgot you the moment you stopped for half a second, even right next to them. Now:
  - Within 220 units of one near the lake you are always noticed, moving or not.
  - One that already hunts you gives up only after you stand still for 5 seconds out of its reach of 220 units.
  - From further away, standing still keeps you unnoticed as before. Stealth works at any distance.
- Fixed: on the smallest phones the health bar covered the button of the skill tree.
- **Fire trail** is a flowing molten track now, without pictures of flames.

## 0.35.0 (2026-12-22)

- **Recoil** plays the same on a standing and on a moving tank. Barrels run back fast, the turret gives way with them, and both return at the pace of the gun: slowly for Sniper and Shotgun, quickly for Normal and Tank. Auto turrets and Twin turrets now have recoil and a flash of their own, and so do the bots.
- **What bots notice**:
  - Nobody far from the lake. The closer you are to it, the further away they notice you and the faster they shoot.
  - Nobody who stands still, and never someone with Stealth. Grass does not help against them.
  - Shooting or bumping into one always wakes it, wherever you are and whatever parts you have. It calms down 6 seconds after the last hit.
  - The long shield of a new player no longer keeps them away near the lake.
- **Five new bots**, each with a model of its own:
  - Grazer: harmless, runs away when hurt.
  - Urchin: harmless until hurt, then answers with rings of 12 needles.
  - Ram: winds up with a rising glow, dashes in a straight line and throws you aside.
  - Bomb: runs at you, blinks for half a second and explodes. Shoot it first.
  - Mortar: guards the lake and lobs shells. A ring on the floor shows where the next one lands.
- Auto turrets and drones leave calm bots alone until you shoot them yourself.
- **Experience shards** glow softly in their own color.
- **Stages**: parts at levels 10, 25, 40 and 65 for everyone. The tester tools, which skipped them, are now off until switched on in the settings. Only the name of the tester has that switch.
- **Balance** by simulated duels: stronger Speed stat (8 percent speed and 12 percent shot speed for each point), Scope, Great bubble and Stealth; weaker Cloak and Spinning saw. Fire is weaker and Water stronger on a Tank, Water stronger on a Shotgun and weaker on a Sniper.

## 0.34.0 (2026-12-22)

- **Phones and tablets have a layout and controls of their own.** The arena, the numbers and the other players are the same.
  - **Two visible sticks.** The moving one follows your thumb. The aiming one turns gold when it shoots.
  - **Tap to shoot** at the nearest target, without aiming.
  - **Focus and Auto buttons**, which phones did not have before. Auto aims at the nearest target and rests when there is none.
  - **Aim help**: aim is drawn part of the way to an enemy you nearly hit. It can be switched off.
  - **The camera leans the way you aim**, so a phone held upright also shows how far your shots go.
  - **Upgrades and evolution cards sit at the top**, away from your thumbs. Buttons now work while both thumbs are busy.
  - **The skill tree** has a button of its own, names large enough to tap, and a button to choose.
  - Title, customize, settings and knocked out screens are laid out for both ways of holding a phone, clear of the notch.
  - New settings: aim help, vibration (where the phone allows it) and left handed.
  - Play opens full screen. An iPhone does not allow that, but the game can be added to the Home Screen with an icon of its own.

## 0.33.0 (2026-12-22)

- **Final forms at level 65**, the new highest level. The part chosen at level 10 grows by itself, with a new model:
  - Auto turret becomes **Twin turrets**: a second turret that takes a target of its own.
  - Rocket boost becomes **Hydro boost**: water no longer slows you, and you are 4 percent faster everywhere.
  - Spiked body becomes **Spinning saw**: a toothed blade turns in the hull itself, between its base and a collar in your color, and cuts whatever is near. It brings 8 percent more health.
  - Bubble shield becomes **Great bubble**: a dome over half again as wide with 2.4 times the health. It stops every shot that touches it.
  - Scope becomes **Mark**: point at an enemy, bot or shape to mark it, and shots that pass close bend to hit it.
  - Cloak becomes **Stealth**: nobody sees you on their map, not even someone who has you marked for revenge. It brings 10 percent more damage and 5 percent more speed.
  - Frost becomes **Icicle blast**: a burst of shards at close range every 3 seconds. They stay stuck in the target and hurt for 3 more seconds.
  - Leech becomes **Fang**: hits keep draining the target, and a fifth of all that damage heals you.
- **Stat points** after level 40: one every tenth level, 22 in all.
- **Recoil** is real now: a shot pushes the tank back. Sniper and Shotgun by far the most, then Normal, then Tank. Barrels slide back by the same order.
- **Alloys are gone.** Colors and stamps stay, and a stamp sits on the roof of the turret only.
- Balance tool: both sides now take turns at moving first, which had favored one of them.

## 0.32.0 (2026-12-22)

- **Fire is molten** now, without pictures of flames: shots are glowing drops, and whatever burns glows at its foot, with a melting line around it and a little smoke. The color of the player stays visible. The blue fire trail of the Normal class keeps its flames.
- **Freezing**: a ring above every enemy fills with each icicle. When it is full, the tank stands in an iceberg for 1 second, with cold mist around it, and the ring runs down. Stop hitting and the ring starts to empty after 1 second and is gone about 2 seconds later at most, and the slowing goes with it.
- **Test mode is gone.** Whoever plays under the name Arjun can try everything inside the real game: any class and part from the skill tree at once, and stat upgrades that never run out. Everything else is the normal game.
- Fixed: burn numbers no longer cover the numbers of hits.
- Fixed: in the skill tree, an element could bring back earlier parts when picked a second time in testing.

## 0.31.0 (2026-12-22)

- **Full screen**: a switch at the top of the settings, also on the title. Where the browser allows it, Escape still opens the settings and holding it leaves full screen. Phones without full screen for pages (iPhone) do not show the switch.
- **Skill tree** hides the stat upgrades while it is open, in test mode too. The keys 1 to 4 do nothing until it closes, so no point is spent unseen.
- **Stat upgrades** leave after 5 seconds without spending a point (8 before). A mouse resting on them no longer keeps them there. The small line with the number of points stays; click it or press U to bring them back. A new point also shows them.
- Evolution cards keep their 8 seconds, because there is more to read.

## 0.30.0 (2026-12-22)

- **Elements change your main shots** instead of giving a special attack. The key (Space) and its button are gone.
  - Fire: burning shots. 24 percent of the damage follows over 2 seconds after each hit.
  - Water: icicles. Every hit adds frost, which slows; after damage worth 30 percent of full health the target freezes for 1 second. It then cannot be frozen again for 1.6 seconds.
  - Earth: rocks with 10 percent more damage that split into 6 pieces on impact (2 for each Shotgun pellet). The pieces hit whatever stands near.
  - Air: blades that fly 20 percent faster and hit 6 percent harder. Shooting while you move away from your aim carries you up to 180 faster.
- **Auras**: all four now share the design of the water aura, two ribbons and two turning rings, each in its own colors with flames, stones or curls of wind.
- **New looks for shots, impacts and targets**: flames, icicles, rocks and blades; burning tanks and shapes; ice that grows around a tank as frost builds up.
- **Leaderboard**: the top five and nobody else, on every screen size.
- **Speed**: a frame with eight fully evolved tanks takes 25 to 45 percent less time in the engines of Chrome, Firefox and Safari. Tanks are painted once for every step of their turn and copied from then on.
- Automatic quality reacts sooner on slow devices.
- Fixed: many burns or venoms on one target sent far too many messages; burn numbers covered hit numbers; rounded shapes failed in older browsers.

## 0.29.0 (2026-12-22)

- **Lake** in the middle of the arena. Water slows every tank. Purple hexagons of four sizes keep rising from it, back within 5 to 40 seconds.
- **Bots**: drones and tanks roam the arena and fight everyone. Stronger ones guard the lake. Experience is shared by damage dealt.
- **New player shield**: 5 minutes in which players cannot hurt you and you cannot hurt them. Click the timer to drop it. Bots leave you alone until you shoot at them.
- **Leaderboard** under the map, by experience gained since you started.
- **Knock outs** pay by the level of the other player, and more when they are above you.
- **Revenge**: whoever knocks you out is marked on your map, above their tank and at the edge of the screen. Knocking them out pays double.
- **Elements**: new auras. Fire leaves the ground burning, Water also slows, Earth bursts at the end of its crack, Air pulls harder and gives you speed.
- **Knocked out tanks** blow apart into their own pieces, with a flash and scorch marks, or a splash in the lake.
- **Customize**: patterns are gone. Seven stamps for the turret and body instead, and five clean alloys: Steel, Chrome, Onyx, Pearl and Glass.
- **Settings** made minimal: volume, quality, frame limit, frame rate, screen shake and damage numbers. Keys have their own page.
- **Interface**: the player count is a small sign, the minimap shows only dots, and the version sits in the bottom corner and opens a short history.
- **Balance**: weaker Scope, Bubble shield and Mirror; stronger Spiked body, Quake, Cloak, Ambush, Rocket boost, Fire trail and the Speed stat.
- Turrets and drones stop shooting shapes when nobody has touched the controls for 30 seconds.
- Fixed: the game could stop for a frame when a boosting tank was knocked out.

## 0.28.0 (2026-12-22)

- Auto turret and drones attack the nearest shape on their own, also while you do nothing. An enemy in range always comes first.
- Bubble shield: faint while it refills (2.5 seconds), fully visible only once it is full again.
- Rocket boost, rebuilt: no key any more. The engines spool up while you move, to 42 percent more speed after 0.7 seconds,
  with growing flames and a light trail.
- Fire trail: the engines leave blue fire that burns on the ground for 3 seconds. Crossing it costs 12 health over 2 seconds.
- New models for all 24 parts, with round, six sided and pointed pieces, spinning rotors, and a turret eye that turns red on a target.
- Elements at level 40 (the new highest level), the same four for every class: Fire, Water, Earth, Air. Each has an aura and an attack
  on Space: a burning ring, a wave that sweeps tanks away, stone spikes that hold, a whirlwind that pulls in.
- Customize: eight patterns and six alloys, seen by everyone.
- Fixed while testing: four cards no longer cover the tank on a phone.

## 0.27.0 (2026-12-21): 24 different parts, a bubble shield, a boost trail, a plainer skill tree
Parts: every part now belongs to one class only, and the second choice depends on the first. No part appears twice.
- Normal. Auto turret leads to Drones or Repair kit (mends you, even in a fight). Rocket boost leads to Fire trail
  (boosting leaves fire) or Rockets.
- Tank. Spiked body leads to Magnet (pulls tanks toward you) or Quake (hurts everyone near you). Bubble shield leads to
  Mirror (throws shots back) or Nova (explodes when it breaks).
- Sniper. Scope leads to Piercing (shots fly through targets, and through a bubble) or Long shot (harder from far
  away, weak up close). Cloak (stand still to vanish, also outside grass) leads to Ambush (harder from hiding) or Mines.
- Shotgun. Frost (hits slow) leads to Shatter (hits slowed tanks harder) or Cold field (slows everyone near you, and
  their guns). Leech (hits heal you) leads to Venom (hits keep hurting) or Second volley.
- Gone from classes that used to share them: boost for Sniper and Shotgun, shield for Sniper and Shotgun, spikes for
  Shotgun, turret and rockets for Tank, drones for Sniper, rockets for Shotgun.
Looks
- Bubble shield: a clear dome over the whole tank instead of four plates. It fades as it weakens, is gone when broken and
  swells back when it returns. White with Mirror, violet with Nova.
- Rocket boost leaves a trail of light that everyone sees. With Fire trail it stays on the floor for 2.5 seconds and burns.
Skill tree
- Only names, thin lines and your tank. One line below says what the part you point at does. Any part can be looked at.
  On a phone the first tap reads and the second one picks.
Inside
- New messages (burst, mine) are checked like the others. Server channel raised to 6, so old tabs cannot mix with new ones.
- `tools/balance.js` knows every new part.

## 0.26.0 (2026-12-21): test mode, saved up upgrades, plainer skill tree
- Test mode, on the title: every class, part and stat to try freely at level 30. The skill tree picks the tank, the stat tiles never
  run out (after the sixth rank a stat starts over), and a crash costs nothing. You are alone and cut off from the
  server; the shapes you break are put back when you leave.
- Upgrades can be saved up. The tiles and evolution cards leave after 8 seconds without use and one small line stays with
  the number waiting. U, or a tap on that line, brings them back. The key can be changed. The number keys always spend;
  the evolution keys choose only while the cards or the tree are in sight.
- Skill tree: plain names joined by thin lines, and one picture of your tank. Pointing at a part shows it on the tank.
- Title: the four bars (Health, Damage, Range, Speed) are back as they were.

## 0.25.0 (2026-12-21): one hint for new players
- The first life ever shows one line for 14 seconds: the keys for focus, auto fire, the skill tree and settings, or what
  the thumbs do on a phone. It follows changed keys, ends with a knock out, and never comes back.

## 0.24.0 (2026-12-21): simpler screens, settings with your own keys, fairer skill tree
Screens
- Everything on the glass is flat now: no edges, shadows or icons on buttons and tiles.
- Title: four tanks, one line about the chosen class, name, Play, Customize. The four bars are gone, because
  the line already says what they showed. The running version is at the bottom.
- In a fight: a gear, the minimap, your level and your bars. The health number, the sound and tree buttons, the
  connection text and the list of controls are gone from the screen.
- Settings, from the gear or Escape: sound, and a key or mouse button for each of the 16 actions. A key already in use
  trades places, so no action is ever without one. The keys are remembered, and one button resets them.
  The arrow keys, Shift and the number pad keep working beside them. The fight goes on while the window is open.
- On a phone the settings open the skill tree, and the gear becomes a cross that closes it.

Skill tree balance (duels between builds of the same class, six kinds of simulated players, `tools/balance.js`)
- Six points in Armor beat the other stats in 72 to 85 percent of duels for most classes. Power, Tempo and Armor now
  win 46 to 57 percent each. Each rank: Power 8 percent (was 9), Tempo 8, Armor 8 (was 15).
- Speed was close to worthless: 6 percent a rank (was 4.5), and it now makes your shots faster too, 8 percent a rank
  (this was part of Tempo). It wins 15 to 39 percent of pure duels, up from 3 to 22; the rest of its worth is in
  chasing, escaping and collecting.
- Tank: Shield beat Spiked body 85 to 13. Now 55 to 40.
- Spiked body: faster and tougher, rams harder, a little less range. Shield: holds 12 percent of health (was 22).
  Scope: 25 percent more damage as before, slower shots. Auto turret: slows you less. Rockets: slightly faster and stronger.
  Rocket boost: ready every 3 seconds (was 3.5).
- A full build is less far ahead of a new player than before.

Starting
- The training dummy is gone.
- Every life starts at a random spot anywhere in the arena, never on or right behind grass, on a shape (also not
  where one is about to return), or on a player, and out of sight of everyone where possible.
- The title screen now asks the arena where the shapes stand, so this is right for newcomers too.

## 0.23.0 (2026-12-21): evolution and the skill tree
- Tanks evolve at level 10 and again at level 25, each time picking one of two parts that are bolted onto the
  body for everyone to see. Four final builds for each class, 16 in all. The level limit stays 30.
- Normal: Auto turret or Rocket boost, then Drones or Rockets. Tank: Spiked body or Shield, then Auto turret or
  Rockets. Sniper: Scope or Rocket boost, then Drones or Shield. Shotgun: Spiked body or Rocket boost, then
  Rockets or Shield. Every part costs something: speed, health, range or rate of fire.
- Choosing: two cards with your own tank wearing each part, by click, tap, Q or R. The stat keys never choose.
- Skill tree: Tab, or the button beside the sound button. Every build of your class painted as your own tank, your
  path in gold. You can evolve from it, and keep moving and shooting behind it.
- Rocket boost is on Space or its own button. All other parts work by themselves. Automatic parts leave shapes alone
  unless you are shooting, so nobody gains levels by standing still.
- Knocked out: evolutions are chosen again at half the level.
- Numbers from simulated duels: against its own plain class, every part wins 50 percent or more for good players.

## 0.22.0 (2026-12-21): faster, fairer, livelier
Speed (busy test scene without a graphics card: 40 pellets, 8 tanks, dense grass)
- About 35 percent less time per frame on sharp screens, about 20 percent less on ordinary ones.
- Resting shapes, pellet streaks and color shades are painted once and reused; grass faces nobody can see,
  and tanks and pellets off the screen, are skipped; the dark and red edges are blended by the browser.
- Never paints more than 2 pixels per screen pixel, and lowers the resolution by itself on a slow device.

Balance (from thousands of simulated duels between moving players with imperfect aim, four skill levels)
- Sniper won 87 percent of good duels and Tank 20. Now every class wins 46 to 54 percent of them.
- Tank: health 170, damage 8, speed 285, range 440. Sniper: damage 32 every 0.78 seconds, speed 290, range 660,
  slower pellet. Shotgun: health 105, speed 360, range 310, a little faster and tighter. Normal: range 470.

Feel
- Sound, made in the browser with no files: every class has its own shot, plus hits, breaks, levels and more.
  Others are quieter with distance. M or the corner button turns it off, and the choice is remembered.
- A red arc shows which side a hit came from. Slow guns show their reload around the cursor.
- Tanks grow out of the floor when they arrive; rings mark arrivals, breaks, levels and upgrades.
- The health you just lost drains behind your bar. The level, upgrades and messages swell when they change.
- Upgrade tiles are blocks like the other buttons. Screens rise in, and the chosen class is slightly larger.

Fixed
- Someone already knocked out when you join no longer appears to break apart.
- A returning player appears at once in the right place, instead of sliding there when they return nearby.
- Phones no longer show a mouse reticle before the first touch.

## 0.21.0 (2026-12-21): block buttons, simpler knocked out screen, one aligned column
- Buttons are blocks like everything in the arena: a lit top, a darker front, and they sink when pressed.
- Knocked out: who did it, Respawn and Home, and the level each one gives. Pictures and summary are gone.
- Tanks, bars, name and buttons share one column with the same edges, on an 8 pixel grid, slightly above
  the middle of the screen.
- All screens and the customize window now grow with large monitors, where they used to look tiny.

## 0.20.0 (2026-12-21): four simple class bars
- The title shows four bars for the chosen class instead of six numbers: Health, Damage, Range, Speed.
  Gold is better than Normal, red is worse, white is within 5 percent. No figures, no notch.
- Damage is now per second, so slow heavy shots and fast light ones compare fairly.

## 0.19.0 (2026-12-21): better knocked out screen, class numbers, customize window
- Knocked out: the opponent's name in their color, one line about your life, and two choices that show what
  you get: your own tank at half your level, or any tank at level 1. The arena stays in view for half a
  second first, so you see what hit you.
- Title: six numbers for the chosen class (health, damage, shots a second, range, speed, size). Gold is
  better than Normal, red is worse, a notch marks Normal.
- Customize opens its own window with a large turning tank. The body and the turret now each have a color
  (121 combinations), everyone sees both, and they are remembered. Pellets keep the body color.

## 0.18.0 (2026-12-21): minimal title and knocked out screens
- Title: the name, four tanks, one line with the tradeoff of the chosen class, your name, colors, Play.
  Cards, trait bars and percentages are gone.
- Knocked out: who did it and two choices. Respawn keeps the same tank at half your level, with the
  points free to spend again. Home starts over at level 1 with a free choice of class, name and color.
- The class can no longer be changed on the knocked out screen.

## 0.17.0 (2026-12-21): VOID, visible tradeoffs, black
- The game is now called VOID. Web addresses, the repository and saved profiles keep their names.
- Every class card, on the title and after a knock out, says what the class is best at (gold, up) and
  what it pays for that (red, down).
- The trait bars show real numbers and the difference from Normal: gold is better, red is worse, and a
  notch marks Normal. Damage per shot and fire rate are now separate.
- New color: Black. Its pellets, sparks and map marker glow silver, so shots stay as visible as any other.
- Cards on upright phones are two by two on the knocked out screen as well.

## 0.16.0 (2026-12-21): four classes, title, loading and knocked out screens

**Classes** (`src/classes.js`). Chosen on the title screen and again after every knock out.

| Class | Health | Damage | Shots a second | Range | Speed | Hitbox | Gives up |
|---|---|---|---|---|---|---|---|
| Normal | 100 | 8 | 6.3 | 500 | 320 | 20 | No peak |
| Tank | 160 | 7 | 5.3 | 430 | 265 | 24 | Slow, large, least damage |
| Sniper | 75 | 30 | 1.6 | 700 | 300 | 18 | Least health, a miss costs a lot |
| Shotgun | 100 | 6 times 8 | 1.3 | 300 | 335 | 20 | Shortest range, pellets fan out |

- Stat points multiply the class numbers, so classes stay different at every level. Range has no stat.
- The Sniper sees slightly more of the arena and looks further ahead while focusing.
- New models from the same lit blocks: armor posts and a wide barrel (Tank), a slim body and long barrel
  with a muzzle brake (Sniper), a wide turret with two barrels (Shotgun).
- A whole shot is one network message, however many pellets it has.

**Screens** (`src/screens.js`, `src/boot.js`)
- Loading: the bar follows real progress (game files, then the server) and says so if a file fails.
- Title: live arena behind, class cards with live models, trait bars, name, ten colors, Play.
  Name, color and class are remembered on this device.
- Knocked out: who did it with their tank, class and level, a short summary of the life, a class for
  the next one, and a return button that fills up over three seconds. You now return when you choose.
- Players on the title screen are not in the arena: nobody sees them or can hit them.

**Other**
- The server channel has a new name, so a tab still running an older version cannot mix with this one.

## 0.15.0 (2026-12-21)
Rebuilt stats, interface, controls, aim and graphics.
### Stats (replaces the seven stats and the Tab menu of 0.14.0)
- Four stats instead of seven: Power (damage and crash damage), Tempo (fire rate and pellet speed), Armor (health and regeneration), Speed
- Six ranks each, one point every second level: 15 points for 24 places
- No menu. Four small tiles appear above your health only when you have a point; press 1 to 4, click or tap
### Interface
- Everything about your tank sits in one small column at the bottom center: level, health, experience
- Controls are shown at the start and fade once used; hold Tab to see them and your exact numbers
- Simpler knocked out screen with a large countdown
### Aim
- The first shots go exactly through the cursor. Holding fire spreads the aim up to 4 degrees; pausing settles it
- Hold right click (or Shift) to focus: almost no spread, a further view and a line showing your reach, at 60% speed
- The reticle opens with spread, turns red on an enemy and fades beyond your range; a ring marks what you would hit
### Controls
- Movement eases in and out and works in any direction and strength; E switches auto fire on and off
- Touch screens: left thumb moves, right thumb aims and shoots
- Every screen size shows the same amount of arena, so large monitors no longer see further
- Letting go of a button outside the window no longer leaves it stuck
### Graphics
- Tanks: the body turns with movement, a separate turret and barrel turn with the aim
- Pellets glow, leave a streak of light and light the floor; glowing shards, impacts and muzzle flashes
- Cooler, calmer floor with thin lines and a hexagon marking the middle; cleaner bushes; lit wall edges

## 0.14.0 (2026-12-21)
Skill tree, stage one of three: shapes, experience, levels and stats.
### Shapes and experience
- 120 neutral shapes in the same block style: squares (10 experience), triangles (25), diamonds (65) and hexagons (200), from easiest to hardest to destroy
- The six hexagons stand in a ring around the middle, so the best experience is also the most contested
- Experience is shared by damage dealt, so nobody can steal a shape with the last hit
- A destroyed shape leaves a small shard worth 30% more for whoever picks it up within 20 seconds
- Knocking out a player gives 60 plus 40 for each of their levels
- Every player sees the same shapes, including players who join late
### Levels and stats
- 30 levels; each gives a point for one of seven stats, at most 7 points per stat (29 points for 49 places)
- Stats: damage, fire rate, pellet speed, health, regeneration, body damage, move speed
- Tab opens the skill tree while the game keeps running; press 1 to 7 or click to spend
- Being knocked out halves your level and gives every remaining point back to spend again
- Level and experience show under your health bar; other players' levels show next to their names
### Combat
- Crashing into players, shapes and the dummy now deals body damage to both sides, twice a second

## 0.13.0 (2026-12-21)
### Interface
- Your own health is now a fixed bar with a number at the bottom center, always visible, red at 35 or below
- Other players: name above the cube, health bar below it, damage numbers to the right, so nothing piles up
- Names and bars are drawn over the grass instead of being cut by it
- The controls reminder fades after 12 seconds once you have fired a shot
### Combat
- Attacks have a range: pellets reach 500 from the center of the shooter, shrink near the end, then fizzle out
- The aim line is now a soft lane that ends in a marker at full range (or at a wall)
### Cube
- New cube: a barrel that slides back when it fires, a dark visor showing where it looks, a raised plate on top, bright bevels and shaded sides
- See-through cubes (hidden in grass) no longer show overlapping faces

## 0.12.0 (2026-12-21)
### Visuals
- Cubes have separately lit sides (light from the upper left) and a shadow shaped like the cube
- Faint floor tiles, so speed and direction are easy to read; brighter wall edges; soft dark screen edges
- Bushes: deeper greens, shaded front faces and small tufts on top (same layout as before)
- New effects: muzzle flash, impact sparks, footstep dust, falling leaves, and cubes that shatter when knocked out
- Other players' pellets carry their cube's color; yours stay cream
- Red screen edges when hit and while below 35 health; a small shake when hit (off if the system asks for reduced motion)
- New ring cursor with tick marks when a pellet lands; the minimap shows which way you face
- Hiding status moved to the bottom center; damage numbers no longer overlap name tags
### Mechanics
- Pellets now fly exactly through the cursor (they passed 12 pixels beside it before)
- Clicking and holding share one fire rate. Fast clicking used to fire about three times faster than holding
- Clicks during the cooldown are remembered, and clicks shorter than one frame are no longer lost
- Fire rate and pellet trails no longer depend on the screen's refresh rate
- The camera leans slightly toward the cursor
- Moving players are shown where they are now: position error fell from about 35 to 3 pixels in a local test
- Respawning players appear in place instead of sliding across the arena
- The respawn shield is visible to everyone, blocked shots say "Blocked", and shooting ends your shield
- The training dummy breaks apart and returns after 1.2 seconds

## 0.11.1 (2026-12-21)
- Live site: https://infinite-void-wheat.vercel.app/ (deploys from `main`)
- Verified online play on the live site with two separate browsers: library loads from jsdelivr, both connect, positions, shots and health sync
- `CLAUDE.md` updated with the live address and test results

## 0.11.0 (2026-12-21)
### Interface
- Health bars only appear while someone is below full health, fade in when hit, and fade out once health is full again
- Health bars are smaller and sit in a gap above the cube, so they never cover the character
- A pale "recent damage" segment drains behind the bar so you can read how much a burst took
- Name tags are smaller and stay in a fixed spot above the bar
### Feel
- Recoil: your cube jolts back a few pixels when you fire; other players' cubes do too when they fire
- Flinch: a cube that is hit is nudged in the direction of the pellet
- Player is now a crisp cube (nearly square corners, true cube proportions for this camera) instead of a rounded prism
- Bush blocks resized to match the cube, still tall enough to hide a player
### Notes
- Added `CLAUDE.md`, the notes file every new Claude session reads first, with instructions to keep it updated after every task

## 0.10.0 (2026-12-21)
- Connected the game to the Infinite Void Supabase project, so online multiplayer is on wherever the game is hosted on its own domain (Vercel)
- If Supabase cannot be reached (an error, or no answer within 8 seconds), the game falls back to local mode instead of stopping
- Player count now counts everyone you are hearing from, which is always accurate
- Verified with two separate browsers through the real Supabase project: positions, shots and health all sync

## 0.9.0 (2026-12-21)
### Combat and interactions
- Hitboxes: every player is a circle of radius 20; pellets have radius 5 and are checked along their whole path, so fast pellets never skip through a target
- Player collision: you bump into other players and the training dummy instead of passing through them
- Health: 100 health, 8 damage per pellet (13 hits to knock out); green bar over you, red bars over others
- Regeneration: after 3 seconds without shooting or being hit, health refills at 13 per second
- Knock out and respawn: 3 second countdown, respawn at a clear spot away from others, 1.5 second shield
- Hit feedback: white flash on the block that was hit; damage numbers that add up during rapid fire; "You knocked out ..." and "Knocked out by ..." messages
- Getting hit reveals you if you were hiding in grass
- Training dummy near spawn for practising alone (only on your own screen)
- Each player's own game applies damage it receives and shares its health with everyone
### Movement
- Arrow keys work as well as W, A, S, D
- Turning around brakes harder, so direction changes feel snappier
- Block leans slightly in the direction you move
- Walls now use the round hitbox, so you can get a little closer to them

## 0.8.0 (2026-12-21)
- Bushes are now green blocks that match the block art style: one block per grass cell, with small height steps so each patch reads as a clump
- Blocks lean and spring back when players walk through or pellets pass through
- Removed the hard edged dark squares under bushes; the floor shadow in front of a patch is now a soft gradient
- Hiding, see-through cover around you, and multiplayer visibility work as before

## 0.7.0 (2026-12-21)
### Multiplayer
- Multiplayer through Supabase Realtime broadcast and presence (no database tables needed)
- Players share position, facing, movement, hidden state and shots 15 times per second; remote players are smoothed
- Each player gets a random name and one of five block colors; names show above other players
- Hidden players are invisible to others unless they come within 150 pixels (like Brawl Stars); other players' movement also parts the grass
- Players who close the tab, or send nothing for 4 seconds, are removed
- Without Supabase settings (src/config.js) the game runs in a local mode that links tabs of the same browser, for testing
- Minimap shows other players you can currently see
### Grass graphics
- Bushes redrawn as dense overlapping rounded leaves with lit tips, a green bed, a dark front edge and a floor shadow, in the flat block style

## 0.6.0 (2026-12-21)
### Mechanics
- Shooting: click to fire a small rounded arrow pellet toward the mouse; hold to keep firing (about 6 per second)
- Pellets have a ghost trail, a floor shadow, and pop with a small ring when they hit a wall
- Grass patches (22 seeded patches) you can hide in: stand still inside for about half a second to become hidden; moving or shooting reveals you
- While inside grass, nearby grass turns see-through and the player fades so you can still see yourself
- Grass physics: tufts bend away when you walk through and spring back; pellets flick the grass they pass through; gentle idle sway
- `player.hidden` flag ready for future enemies to check
### Visuals
- Removed islands, trees and all scenery outside the arena; outside is now a black void
- Arena restyled in charcoal and grey tones; floor is one consistent shade (tiles removed)
- Minimap is smaller and minimal: arena outline and player dot only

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
