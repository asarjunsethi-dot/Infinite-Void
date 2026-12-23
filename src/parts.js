// Evolution parts: what a tank can bolt onto its body, what each part does to its numbers, and how
// it looks. How the parts act in a fight is in evolve.js.
//
// A tank evolves six times, at the levels in EVOLVE_AT. The first two times it picks one of two parts. Every
// part belongs to one class only, and the second choice depends on the first, so all 24 are different.
// The third time it picks one of four elements (elements.js), which are the same for every class.
// The fourth time nothing is left to pick: the first part grows into its final form by itself (`finals`).
// The fifth time the second part grows in the same way (`masters`), and the sixth time the element (`awakened`).
// Choices are stored by number, so `evo` is [], [0], [1, 0], [1, 0, 3], [1, 0, 3, 0], [1, 0, 3, 0, 0], [1, 0, 3, 0, 0, 0]. Every part of the first
// two stages costs something, so no build is simply better.

const EVOLVE_AT = [10, 25, 40, 65, 90, 100];
const EVOLVE_CHOICES = [2, 2, 4, 1, 1, 1]; // how many there are to pick from each time

// line: what it does. cost: what it takes away. change: multiplies class numbers. add: is added to them.
// blast: { damage, size, wait } an explosion around a point
const partList = {
  // Normal: gadgets
  turret: { name: "Auto turret", line: "Shoots on its own", cost: "Slower",
    change: { speed: 0.94 }, gun: { damage: 4, rate: 0.6, pellet: 800, range: 340, start: 14, streak: 35, bore: 3.5 } },
  drones: { name: "Drones", line: "Two drones hunt for you", cost: "Less health",
    change: { health: 0.9 }, drone: { damage: 8, wait: 2.6, range: 360, speed: 470, life: 1.2 } },
  repair: { name: "Repair kit", line: "Mends you, even in a fight", cost: "Slower",
    change: { speed: 0.96 }, mend: 0.03 },
  boost: { name: "Rocket boost", line: "The longer you move, the faster", cost: "Less health",
    change: { health: 0.97 }, rush: { gain: 0.46, spool: 0.7, fade: 0.3 } }, // most extra speed, seconds to reach and to lose it
  fire: { name: "Fire trail", line: "Leaves burning blue fire", cost: "Less health",
    change: { health: 0.97 }, burn: { damage: 15, time: 2, every: 0.6, last: 3, reach: 14 } }, // damage over `time` for each touch; the floor burns for `last`
  rockets: { name: "Rockets", line: "Rockets join your fire", cost: "Slower",
    change: { speed: 0.97 }, gun: { damage: 32, rate: 2.3, pellet: 640, range: 440, start: 20, streak: 0, bore: 6, splash: 80 } },

  // Tank: owns the ground around it
  spikes: { name: "Spiked body", line: "Ram for heavy damage", cost: "Shorter range",
    change: { range: 0.94, speed: 1.1, health: 1.16 }, add: { body: 34 }, crash: 0.25 },
  magnet: { name: "Magnet", line: "Pulls tanks toward you", cost: "Shorter range",
    change: { range: 0.97 }, pull: { reach: 280, speed: 120 } },
  quake: { name: "Quake", line: "Hurts everyone near you", cost: "Slower",
    change: { speed: 0.97 }, blast: { damage: 38, size: 150, wait: 2.7 } },
  shield: { name: "Bubble shield", line: "A dome soaks up damage", cost: "Slower",
    change: { speed: 0.93 }, add: { guard: 0.1 }, guardWait: 5, fill: 2.5, dome: 38 },
  mirror: { name: "Mirror", line: "Throws shots back", cost: "Slower",
    change: { speed: 0.97 }, back: 0.32 },
  nova: { name: "Nova", line: "Explodes when it breaks", cost: "Less health",
    change: { health: 0.96 }, blast: { damage: 50, size: 170, wait: 4 } },

  // Sniper: one perfect shot, seen or unseen
  scope: { name: "Scope", line: "See further, hit harder", cost: "Slower shots",
    change: { damage: 1.23, range: 1.05, zoom: 0.86, rate: 1.2 } },
  pierce: { name: "Piercing", line: "Shots fly through targets", cost: "Slower",
    change: { damage: 1.12, speed: 0.96 } },
  longshot: { name: "Long shot", line: "Hits harder from far away", cost: "Weak up close",
    far: [0.8, 1.45] }, // damage at the barrel, and at the end of the range
  cloak: { name: "Cloak", line: "Stand still to vanish", cost: "Shorter range",
    change: { speed: 1.1, range: 0.98, health: 1.09 }, vanish: 1.2 },
  ambush: { name: "Ambush", line: "Strike harder from hiding", cost: "Less health",
    change: { health: 0.98 }, vanish: 0.7, sly: 1.6 },
  mines: { name: "Mines", line: "Leaves mines behind you", cost: "Slower",
    change: { speed: 0.97 }, blast: { damage: 34, size: 85, wait: 0.3 }, mine: { wait: 3, apart: 90, most: 3, life: 18, arm: 0.7, near: 30 } },

  // Shotgun: once it has you, you stay
  frost: { name: "Frost", line: "Hits slow your target", cost: "Slower shots",
    change: { rate: 1.02 }, chill: 1.3 },
  shatter: { name: "Shatter", line: "Hits slowed tanks harder", cost: "Less health",
    change: { health: 0.96 }, crack: 1.35 },
  coldfield: { name: "Cold field", line: "Slows everyone near you", cost: "Slower",
    change: { speed: 0.96 }, field: 200 },
  leech: { name: "Leech", line: "Hits heal you", cost: "Less health",
    change: { health: 0.94 }, drink: 0.13 },
  venom: { name: "Venom", line: "Hits keep hurting", cost: "Slower",
    change: { speed: 0.97 }, poison: { part: 0.3, time: 2, every: 0.5 } },
  echo: { name: "Second volley", line: "A weaker second shot", cost: "Slower shots",
    change: { rate: 1.1 }, echo: { part: 0.3, wait: 0.14 } },

  // Elements, for every class. They change the shots of the main gun (elements.js) and have no price of their own
  flame: { name: "Fire", line: "Burning shots that keep on hurting", cost: "",
    burn: { part: 0.24, time: 2 } }, // the part of the damage that follows, over `time` seconds
  water: { name: "Water", line: "Icicles that build up until they freeze", cost: "",
    freeze: { need: 0.3, hold: 1, rest: 1.6, keep: 1, melt: 0.5, slow: 0.25 } }, // damage to freeze (as a part of full health), seconds frozen and safe after it
  earth: { name: "Earth", line: "Rocks that split into pieces on impact", cost: "",
    change: { damage: 1.1 }, split: { count: 6, few: 2, part: 0.35, speed: 520, range: 150 } }, // few: for guns with many pellets
  air: { name: "Air", line: "Shots that carry you away from your aim", cost: "",
    change: { pellet: 1.2, damage: 1.06 }, wind: { speed: 180, fade: 3.5, most: 460 } }, // extra speed while you shoot and move away from your aim

  // Final forms at level 65. The first part stays and gains this
  twin: { name: "Twin turrets", line: "A second turret with a target of its own", cost: "" },
  hydro: { name: "Hydro boost", line: "Full speed on water, and faster on land", cost: "",
    change: { speed: 1.04 } },
  saw: { name: "Spinning saw", line: "A blade in your hull cuts whatever is near", cost: "",
    change: { health: 1.065 }, blade: { damage: 12, every: 0.4, reach: 54 } }, // reach: from the middle of the tank
  bigdome: { name: "Great bubble", line: "A wider and much stronger dome", cost: "",
    add: { guard: 0.17 }, dome: 62 }, // it stops every shot that touches it (coverOf in combat.js)
  mark: { name: "Mark", line: "Point at an enemy, and shots that pass near turn to hit", cost: "",
    // How far beside the enemy a shot may be heading: near, and more for every unit still to fly, so far misses count too.
    // turn: radians per second. hold: seconds a mark stays after you look away. point: how near the cursor must be
    seek: { near: 60, wide: 0.16, turn: 1.1, hold: 4, point: 30 } },
  stealth: { name: "Stealth", line: "Never on the map of anyone, and faster and deadlier", cost: "",
    change: { damage: 1.15, speed: 1.05 } },
  icicles: { name: "Icicle blast", line: "Bursts of shards that stay stuck in tanks", cost: "",
    flurry: { count: 24, damage: 7, speed: 620, range: 190, near: 150, wait: 3, part: 0.6, time: 3 } }, // part: of the damage, that follows over `time`
  fang: { name: "Fang", line: "Drains what you hit, a fifth of it heals you", cost: "",
    drink: 0.2, drain: { part: 0.2, time: 2 } },

  // Master forms at level 90. The second part stays and gains this (masters.js)
  swarm: { name: "Drone swarm", line: "Four drones that attack whatever you point at", cost: "",
    hive: { count: 4, range: 460, point: 60 } }, // point: how near the cursor must be to an enemy
  core: { name: "Energy core", line: "Healing past full health fills a glass core, which fires by itself", cost: "",
    store: { part: 0.3, damage: 20, range: 430, speed: 640 } }, // part: of full health, until the glass is full
  ringfire: { name: "Ring of fire", line: "Close a ring with your trail and all inside it burns", cost: "",
    ring: { damage: 42, area: 6000, longest: 2400, near: 24, rest: 0.8 } }, // near: how far the ends may be apart
  quad: { name: "Quad rockets", line: "Every 10 seconds four rockets hunt your enemies", cost: "",
    salvo: { count: 4, damage: 7, wait: 10, range: 560, speed: 500, splash: 85 } },
  gravity: { name: "Gravity well", line: "Pulls from further away, slows tanks and draws in shards", cost: "",
    pull: { reach: 400, speed: 135, drag: 0.78, shards: 320, far: 520 } }, // drag: what is left of their speed
  stunquake: { name: "Stun quake", line: "Quakes lock tanks in stone for 3 seconds", cost: "",
    blast: { damage: 42, size: 175, wait: 2.7 }, stun: { hold: 3, rest: 7 } }, // rest: seconds safe from the next one
  truemirror: { name: "True mirror", line: "Every 10 seconds one attack goes back and never misses", cost: "",
    reflect: { wait: 10, open: 0.12, speed: 760, most: 150 } }, // open: seconds in which all pellets count as one attack
  supernova: { name: "Supernova", line: "A far larger blast, with shards that stay stuck and burn", cost: "",
    blast: { damage: 52, size: 250, wait: 4 }, flurry: { count: 20, damage: 4, speed: 640, range: 330, part: 0.6, time: 2 } },
  railgun: { name: "Railgun", line: "Stronger and faster with everything it flies through", cost: "",
    surge: { damage: 1.25, speed: 1.2, most: 5 } },
  ricochet: { name: "Ricochet", line: "Hits on a marked enemy can jump to 3 others nearby", cost: "",
    bounce: { most: 3, chance: 0.75, reach: 300, part: 0.7, speed: 900 } },
  boomerang: { name: "Boomerang", line: "Shots fly back to you and cut all in between", cost: "",
    comeback: { part: 0.55, speed: 0.85 } },
  cluster: { name: "Cluster mines", line: "More and larger mines, which go off by themselves in the end", cost: "",
    blast: { damage: 46, size: 120, wait: 0.3 }, mine: { wait: 1.6, apart: 80, most: 6, life: 12, arm: 0.7, near: 45 } },
  adrenaline: { name: "Adrenaline", line: "Every third hit makes you very fast for 2 seconds", cost: "",
    sprint: { hits: 3, time: 2, speed: 1.4 } },
  blizzard: { name: "Blizzard", line: "A wide storm that slows, and far more so close to you", cost: "",
    field: 300, deep: { reach: 190, slow: 0.52 } },
  quills: { name: "Quills", line: "Quills stick in enemies and turn their health into experience", cost: "",
    barb: { count: 5, cone: 0.24, damage: 6, speed: 720, range: 340, near: 270, wait: 4, part: 1.2, time: 3, xp: 2 } }, // xp: for each point drained
  shockwave: { name: "Shockwave", line: "A harder second shot that throws enemies away", cost: "",
    push: 16, part: 0.56 }, // push: units for each pellet that hits. part: takes the place of the one of Second volley

  // Awakened elements at level 100. The element stays and grows a body of its own, with a skill that works by itself (awaken.js)
  phoenix: { name: "Phoenix", line: "Molten wings bring you back in a blast of fire, then must glow again", cost: "",
    rise: { wait: 60, health: 0.15, damage: 12, size: 150 } }, // health: the part of it that you come back with
  glacier: { name: "Glacier", line: "Four plates of ice take damage first, and freeze who is near as they break", cost: "",
    plates: { count: 4, part: 0.035, wait: 5, size: 160, frost: 0.34 } }, // part: of full health, that one plate takes. wait: seconds to grow one. frost: 1 is frozen
  colossus: { name: "Colossus", line: "Three boulders circle you and throw themselves at enemies", cost: "",
    boulders: { count: 3, wait: 5, apart: 0.7, damage: 15, speed: 620, range: 380, near: 330, wide: 12, push: 26 } }, // wide: hitbox. push: units it shoves whoever it hits
  tempest: { name: "Tempest", line: "Four turbines bend shots away from you", cost: "",
    change: { speed: 1.05 }, veer: { reach: 160, turn: 0.0006 } }, // turn: radians for each unit a shot flies within reach
};
// What each first part becomes, and the parts whose model it takes the place of
const seekReach = (ahead) => partList.mark.seek.near + partList.mark.seek.wide * ahead; // also used by tools/balance.js
const finals = { turret: "twin", boost: "hydro", spikes: "saw", shield: "bigdome", scope: "mark", cloak: "stealth", frost: "icicles", leech: "fang" };
const replaced = { twin: "turret", saw: "spikes" };
// What each second part becomes at level 90
const masters = { drones: "swarm", repair: "core", fire: "ringfire", rockets: "quad", magnet: "gravity", quake: "stunquake", mirror: "truemirror", nova: "supernova",
  pierce: "railgun", longshot: "ricochet", ambush: "boomerang", mines: "cluster", shatter: "adrenaline", coldfield: "blizzard", venom: "quills", echo: "shockwave" };
const elementIds = ["flame", "water", "earth", "air"];
// What each element becomes at level 100
const awakened = { flame: "phoenix", water: "glacier", earth: "colossus", air: "tempest" };

// For each class: the two first choices, and the two that each of them leads to
const evolutions = {
  normal: [["turret", "boost"], [["drones", "repair"], ["fire", "rockets"]]],
  tank: [["spikes", "shield"], [["magnet", "quake"], ["mirror", "nova"]]],
  sniper: [["scope", "cloak"], [["pierce", "longshot"], ["ambush", "mines"]]],
  shotgun: [["frost", "leech"], [["shatter", "coldfield"], ["venom", "echo"]]],
};
// What there is to choose from after the choices in `evo`, or undefined once all are made
const nextParts = (id, evo) => {
  const [first, second] = evolutions[id], part = second[evo[0]]?.[evo[1]];
  return [first, second[evo[0]], elementIds, [finals[first[evo[0]]]], [masters[part]], [awakened[elementIds[evo[2]]]]][evo.length];
};

// A class with its parts on: the same kind of object as in classList, with the numbers changed
const forms = new Map();
function formOf(c, evo) {
  const key = c.id + evo.join("");
  let form = forms.get(key);
  if (!form) {
    form = { ...c, key, parts: evo.map((choice, i) => nextParts(c.id, evo.slice(0, i))[choice]) };
    for (const id of form.parts) {
      const part = partList[id];
      for (const k in part.change) form[k] *= part.change[k];
      for (const k in part.add) form[k] = (form[k] || 0) + part.add[k];
    }
    form.health = Math.round(form.health);
    form.shown = form.parts.filter((id) => !form.parts.some((other) => replaced[other] === id)); // the parts you can see
    form.element = form.parts.find((id) => elementIds.includes(id));
    forms.set(key, form);
  }
  return form;
}
// How strongly an awakened element works in the hands of a class (`fit` in classes.js)
const awakenedFit = (c, id) => c.fit?.[id] ?? 1;
const riseWait = (c) => partList.phoenix.rise.wait * (c.rest?.phoenix ?? 1);
const hasPart = (e, id) => !!classOf(e).parts?.includes(id);
// The master form of a second part when this tank has it, and numbers that it may replace
const masterOf = (e, id) => (hasPart(e, masters[id]) ? partList[masters[id]] : null);
const numberOf = (e, id, key) => masterOf(e, id)?.[key] ?? partList[id][key];

// ---------- Models ----------
const steel = { top: "#cdd3df", side: "#8a92a3" };
const gunmetal = { top: "#59606f", side: "#3a3f4b" };
const charged = { top: "#a9dcff", side: "#4f94c4" };
const ember = { top: "#ff9f5a", side: "#c9692b" };
const crimson = { top: "#e2566a", side: "#96303f" };
const toxic = { top: "#a6e36a", side: "#5f9636" };
const violet = { top: "#c7a8ff", side: "#8a6bd1" };

const pale = { top: "#eef1f7", side: "#a2aabb" };
const night = { top: "#4a3f63", side: "#2b2440" };

// Models: [along, across, length, width, bottom, top, colors, kind], where kind is a box unless it says
// "disc", "hex" or "wedge" (a point facing forward). `body` pieces sit around the body, `deck` ones on top of
// it, `top` ones on the turret. glows: [along, across, height, size, color], around the body or (tops) the turret.
const both = (list) => list.flatMap(([u, v, ...rest]) => [[u, -v, ...rest], [u, v, ...rest]]); // the same on both sides
const looks = {
  turret: { top: [[0, 0, 17, 17, 20, 22, gunmetal, "disc"]] },
  twin: { top: both([[-1, 13.5, 14, 14, 18, 22, gunmetal, "disc"]]) },
  hydro: { body: [...both([[4, 30, 42, 7, 0, 6, charged, "wedge"], [-17, 30, 6, 8, 0, 8, pale], [0, 26, 5, 10, 3, 6, gunmetal]])] },
  bigdome: { deck: both([[0, 17, 9, 6, 13, 19, pale, "hex"]]), top: [[-8, 0, 7, 7, 20, 28, charged, "hex"]], tops: [[-8, 0, 30, 14, "#8fd3ff"]] },
  mark: { top: [[-1, 7.5, 13, 4, 20, 24, crimson], [6, 7.5, 3, 5, 20, 25.5, steel]], tops: [[8, 7.5, 23, 10, "#ff6b6b"]] },
  stealth: { body: both([[0, 17, 22, 4, 1, 9, night], [-13, 19, 12, 3, 2, 11, violet, "wedge"]]), glows: both([[-6, 18, 8, 9, "#c7a8ff"]]) },
  fang: { top: both([[23, 18, 24, 8, 11, 18, pale, "wedge"], [11, 18, 4, 10, 9, 20, steel]]) },
  drones: { deck: both([[-12, 12, 9, 9, 10, 12, gunmetal, "disc"], [-12, 12, 5, 5, 12, 13, charged, "disc"]]), top: [[-7, 0, 5, 9, 20, 23, gunmetal]] },
  repair: { body: [[-21, 0, 9, 20, 1, 11, pale]], deck: [...both([[12, 13, 6, 5, 10, 13, pale]]), [-21, 0, 3, 11, 11, 12, { top: "#35b27d", side: "#248a5f" }], [-21, 0, 8, 3.5, 11, 12.2, { top: "#35b27d", side: "#248a5f" }]], glows: [[-21, 0, 12, 13, "#7fe0b5"]] },
  boost: { body: both([[-4, 21, 22, 8, 1, 9, gunmetal], [10, 21, 8, 8, 2, 8, steel, "wedge"], [-16, 21, 4, 10, 0, 10, steel]]), deck: [...both([[-15, 12, 3, 3, 10, 15, gunmetal]]), [-16, 0, 6, 32, 15, 17, steel]] },
  fire: { body: both([[-1, 21, 3, 10, 0, 10, charged], [-9, 21, 3, 10, 0, 10, charged]]), top: [[-7, 0, 5, 13, 20, 24, charged]] },
  rockets: { top: both([[-2, 16, 19, 11, 10, 20, gunmetal], [-11, 16, 3, 13, 9, 21, steel], [8, 16, 3, 13, 9, 21, steel], [11, 13.5, 7, 4, 12, 17, ember, "wedge"], [11, 18.5, 7, 4, 12, 17, ember, "wedge"]]) },
  spikes: { deck: both([[0, 17, 10, 5, 10, 13, steel]]) },
  magnet: { top: [[-6, 0, 16, 16, 20, 21.5, gunmetal, "disc"], [-7, 0, 7, 22, 21, 28, crimson], ...both([[4, 8, 16, 6, 21, 28, crimson], [2, 8, 3, 7.5, 20.5, 29, ember], [13, 8, 5, 6, 21, 28, steel]])] },
  quake: { top: [[-2, 0, 21, 21, 20, 22, gunmetal, "disc"], [-2, 0, 16, 16, 22, 25, ember, "disc"], [-2, 0, 9, 9, 25, 32, steel, "disc"], [-2, 0, 13, 13, 32, 35, gunmetal, "hex"]] },
  shield: { deck: [...both([[17, 17, 6, 6, 13, 17, charged, "hex"], [-17, 17, 6, 6, 13, 17, charged, "hex"]])] },
  mirror: { top: [[-2, 0, 17, 17, 20, 22, gunmetal, "disc"], [-2, 0, 13, 13, 22, 26, steel, "hex"], [-2, 0, 8, 8, 26, 28, pale, "hex"]] },
  nova: { top: [[-2, 0, 17, 17, 20, 22, gunmetal, "disc"], [-2, 0, 10, 10, 22, 29, violet, "disc"], ...both([[4, 6, 4, 4, 22, 27, steel], [-8, 6, 4, 4, 22, 27, steel]])], tops: [[-2, 0, 27, 15, "#c7a8ff"]] },
  scope: { top: [[-5, 0, 3, 5, 20, 23, steel], [4, 0, 3, 5, 20, 23, steel], [-1, 0, 20, 5, 22, 27, gunmetal], [10, 0, 6, 8, 21, 28.5, gunmetal], [-11, 0, 3, 7, 21.5, 28, steel]], tops: [[13.5, 0, 25, 9, "#8fd3ff"]] },
  pierce: { top: [[17, 0, 2.5, 9, 10, 18, steel], [25, 0, 2.5, 9, 10, 18, steel], [33, 0, 2.5, 9, 10, 18, steel], [50, 0, 15, 7, 11, 17, steel, "wedge"]] },
  longshot: { top: [...both([[28, 5.5, 32, 2.5, 11, 17, charged]]), [16, 0, 3, 14, 10, 18, gunmetal], [28, 0, 3, 14, 10, 18, gunmetal], [41, 0, 4, 15, 9, 19, gunmetal]], tops: [[45, 0, 14, 12, "#8fd3ff"]] },
  cloak: { deck: both([[10, 10, 6, 6, 10, 12, night, "hex"], [-10, 10, 6, 6, 10, 12, night, "hex"]]), top: both([[-2, 9.5, 18, 3, 9, 21, night], [-3, 11.5, 10, 2, 11, 18, violet]]), tops: [[-9, 0, 16, 10, "#c7a8ff"]] },
  ambush: { top: [[-3, 0, 14, 16, 20, 22, night], [5, 0, 5, 15, 20, 25, crimson], [7.5, 0, 2, 9, 21, 24, { top: "#ffd0d0", side: "#ff6b6b" }]], tops: [[8, 0, 22, 9, "#ff6b6b"]] },
  mines: { body: [[-19, 0, 10, 23, 1, 7, gunmetal]], deck: both([[-19, 5.8, 9, 9, 7, 10, steel, "disc"], [-19, 5.8, 4, 4, 10, 11.5, crimson, "disc"]]), glows: [[-19, -5.8, 11, 7, "#ff6b6b"], [-19, 5.8, 11, 7, "#ff6b6b"]] },
  frost: { top: [[-10, 0, 8, 15, 11, 22, charged, "disc"], ...both([[20, 6.5, 7, 11, 9, 18, charged], [24.5, 6.5, 2.5, 12.5, 8, 19, pale]])], tops: [[26, 0, 13, 13, "#8fd3ff"]] },
  shatter: { top: [[-3, -9, 7, 7, 20, 31, charged, "hex"], [-4, -2, 7, 7, 20, 27, pale, "hex"], [-2, 5, 6, 6, 20, 33, charged, "hex"], [-5, 11, 5, 5, 20, 26, pale, "hex"]] },
  coldfield: { top: [[-1, 0, 16, 16, 20, 22, gunmetal, "disc"], [-1, 0, 3, 22, 22, 24, pale], [-1, 0, 16, 3, 22, 24, pale], [-1, 0, 9, 9, 22, 28, charged, "disc"]], tops: [[-1, 0, 26, 14, "#8fd3ff"]] },
  leech: { top: both([[-1, 18, 13, 8, 10, 19, crimson], [7, 18, 3.5, 9.5, 9, 20, steel], [-9, 18, 3.5, 9.5, 9, 20, steel], [14, 13, 11, 3, 13, 17, crimson]]) },
  venom: { top: [[-2, 0, 14, 14, 20, 22, gunmetal, "disc"], [-2, 0, 11, 11, 22, 28, toxic, "disc"], [-2, 0, 7, 7, 28, 30, steel, "disc"], ...both([[28, 6.5, 8, 6, 11, 15, toxic, "wedge"]])], tops: [[-2, 0, 27, 13, "#a6e36a"]] },
  echo: { top: [[-3, 0, 10, 22, 20, 25, gunmetal], ...both([[12, 6.5, 18, 6, 19, 24, gunmetal], [21, 6.5, 4, 8.5, 18, 25, steel]])] },
};
Object.assign(looks, {
  swarm: { deck: both([[12, 12, 9, 9, 10, 12, gunmetal, "disc"], [12, 12, 5, 5, 12, 13, charged, "disc"]]), top: [[-8, 0, 2.5, 2.5, 23, 34, steel], [-8, 0, 2, 11, 30, 32, charged]], tops: [[-8, 0, 35, 10, "#8fd3ff"]] },
  core: { top: [[-1, 0, 20, 20, 20, 23, gunmetal, "disc"]] },
  ringfire: { top: [[-2, 0, 21, 21, 20, 22.5, gunmetal, "disc"], [-2, 0, 16, 16, 22.5, 24.5, charged, "disc"], [-2, 0, 10, 10, 24.5, 25, night, "disc"]] },
  quad: { top: [[-4, 0, 16, 19, 20, 32, gunmetal], [4.5, 0, 2.5, 21, 19.5, 33, steel], ...both([[8, 4.7, 6, 6, 21, 25.5, ember, "wedge"], [8, 4.7, 6, 6, 27, 31.5, ember, "wedge"]])] },
  gravity: { deck: both([[-13, 13, 8, 8, 10, 17, crimson, "hex"], [13, 13, 8, 8, 10, 17, crimson, "hex"]]), glows: both([[-13, 13, 18, 9, "#ff6b6b"], [13, 13, 18, 9, "#ff6b6b"]]) },
  stunquake: { deck: both([[-14, 14, 9, 9, 10, 16, steel, "disc"], [14, 14, 9, 9, 10, 16, steel, "disc"], [-14, 14, 7, 7, 16, 19, ember, "hex"], [14, 14, 7, 7, 16, 19, ember, "hex"]]), glows: both([[-14, 14, 20, 9, "#ffb84d"], [14, 14, 20, 9, "#ffb84d"]]) },
  truemirror: { deck: both([[0, 17, 16, 3.5, 10, 17, pale]]) },
  supernova: { top: both([[6, 9, 5, 5, 20, 30, violet, "hex"], [-10, 9, 5, 5, 20, 34, pale, "hex"], [-2, 12, 5, 5, 19, 27, violet, "hex"]]), tops: [...both([[-10, 9, 35, 9, "#c7a8ff"]]), [-2, 0, 30, 24, "#c7a8ff"]] },
  railgun: { top: both([[29, 6.8, 48, 3, 10.5, 17.5, pale], [30, 8.8, 34, 1.6, 12, 16, charged]]), tops: [[16, 0, 16, 9, "#8fd3ff"], [30, 0, 16, 9, "#8fd3ff"], [44, 0, 16, 11, "#8fd3ff"]] },
  ricochet: { top: both([[-7, 7.5, 3.5, 3.5, 20, 31, gunmetal, "disc"], [-7, 7.5, 6.5, 6.5, 31, 35, charged, "hex"]]), tops: both([[-7, 7.5, 34, 12, "#8fd3ff"]]) },
  boomerang: { top: both([[-2, 14, 28, 6, 12, 17, violet, "wedge"], [-13, 13, 7, 11, 11, 18, night], [-14, 18, 13, 4, 12, 16, violet, "wedge"]]), tops: both([[11, 14, 16, 8, "#c7a8ff"]]) },
  cluster: { body: both([[0, 17.5, 22, 7, 1, 7, gunmetal]]), deck: both([[6, 17.5, 8, 8, 7, 10, steel, "disc"], [6, 17.5, 4, 4, 10, 11.5, crimson, "disc"], [-6, 17.5, 8, 8, 7, 10, steel, "disc"], [-6, 17.5, 4, 4, 10, 11.5, crimson, "disc"]]), glows: both([[6, 17.5, 12, 7, "#ff6b6b"], [-6, 17.5, 12, 7, "#ff6b6b"]]) },
  adrenaline: { body: both([[-2, 20.5, 26, 6, 2, 8, charged, "wedge"], [-15, 21, 8, 7, 1, 10, gunmetal]]), deck: both([[-15, 21, 4, 3, 10, 12, pale]]) },
  blizzard: { deck: both([[13, 13, 7, 7, 10, 19, charged, "hex"], [-13, 13, 8, 8, 10, 24, pale, "hex"], [-6, 15, 5, 5, 10, 17, charged, "hex"]]), top: [[-1, 0, 13, 13, 28, 30, pale, "hex"]], glows: both([[-13, 13, 24, 12, "#d5efff"]]) },
  quills: { top: both([[5, 13, 24, 4, 19, 22, toxic, "wedge"], [0, 9.5, 24, 4, 21, 24.5, pale, "wedge"], [-10, 11.5, 6, 9, 18, 25, gunmetal]]), tops: both([[15, 13, 22, 7, "#a6e36a"]]) },
  shockwave: { top: [[-3, 0, 7, 15, 25, 28, ember], ...both([[28, 6.5, 3, 10.5, 17.5, 25.5, ember], [33, 6.5, 3.5, 13, 16.5, 26.5, steel]])], tops: both([[35, 6.5, 22, 11, "#ffb36b"]]) },
});
const roundOutline = (n, len, wide) => Array.from({ length: n }, (_, k) => [Math.cos((k + 0.5) * Math.PI * 2 / n) * len / 2, Math.sin((k + 0.5) * Math.PI * 2 / n) * wide / 2]);
const outlines = {
  box: (len, wide) => [[len / 2, -wide / 2], [len / 2, wide / 2], [-len / 2, wide / 2], [-len / 2, -wide / 2]],
  disc: (len, wide) => roundOutline(10, len, wide),
  hex: (len, wide) => roundOutline(6, len, wide),
  wedge: (len, wide) => [[len / 2, 0], [-len / 2, wide / 2], [-len / 2, -wide / 2]],
};
const outlineCache = new Map(); // the same few shapes are used over and over
function outlineOf(kind = "box", len, wide) {
  const key = kind + len + "/" + wide;
  let outline = outlineCache.get(key);
  if (!outline) outlineCache.set(key, outline = outlines[kind](len, wide));
  return outline;
}
const partBox = (t, angle, [u, v, len, wide, z0, z1, colors, kind]) => {
  const at = t.around(angle, u, v), solid = { x: at[0], y: at[1], angle, z0, z1, lx: t.lx, ly: t.ly };
  return { y: at[1], z: z0, draw: () => { solid.outline = outlineOf(kind, len, wide); drawSmallPrism(solid, colors); } };
};
const stacked = (list) => list.sort((q, r) => q.z - r.z || q.y - r.y);
const jetColors = (c) => (c.parts?.includes("fire") ? ["#3f7bff", "#8fd0ff", "#f2fbff"] : ["#ff7a3a", "#ffb36b", "#fff3cf"]);

// The flame of an engine at (x, y), blowing along the angle
function drawJet(x, y, angle, len, wide, colors) {
  const dx = Math.cos(angle), dy = Math.sin(angle) * TILT, before = ctx.globalAlpha;
  const flat = Math.hypot(dx, dy) || 1, nx = -dy / flat, ny = dx / flat;
  ctx.globalCompositeOperation = "lighter";
  [[1, 1, 0.45], [0.72, 0.66, 0.6], [0.42, 0.34, 0.9]].forEach(([l, w, a], i) => {
    ctx.globalAlpha = before * a;
    ctx.fillStyle = colors[i];
    ctx.beginPath();
    ctx.moveTo(x + nx * wide * w / 2, y + ny * wide * w / 2);
    ctx.quadraticCurveTo(x + dx * len * l * 0.4 + nx * wide * w * 0.6, y + dy * len * l * 0.4 + ny * wide * w * 0.6, x + dx * len * l, y + dy * len * l);
    ctx.quadraticCurveTo(x + dx * len * l * 0.4 - nx * wide * w * 0.6, y + dy * len * l * 0.4 - ny * wide * w * 0.6, x - nx * wide * w / 2, y - ny * wide * w / 2);
    ctx.fill();
  });
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha = before;
}

// Parts fixed around the body. `far` ones are painted before the body, the others after it.
// t: { x, y, lx, ly, around } from tanks.js
function paintLowParts(c, t, a, far) {
  const s = c.size, list = [];
  for (const id of c.shown || []) {
    for (const box of looks[id]?.body || []) list.push(partBox(t, a, box));
    if (id === "spikes") {
      // A ram plate on every side, with a long spike between two short ones
      for (let k = 0; k < 4; k++) {
        const angle = a + k * Math.PI / 2;
        list.push(partBox(t, angle, [s / 2 + 2, 0, 5, s * 0.72, 1, 9, gunmetal]));
        for (const [v, len] of [[-s * 0.27, 13], [0, 18], [s * 0.27, 13]]) list.push(partBox(t, angle, [s / 2 + 4 + len / 2, v, len, 9, 2, 8, steel, "wedge"]));
      }
    }
  }
  for (const it of list.filter((it) => it.y < t.y === far).sort((q, r) => q.y - r.y)) it.draw();
  if (!far) for (const it of stacked((c.shown || []).flatMap((id) => (looks[id]?.deck || []).map((shape) => partBox(t, a, shape))))) it.draw();
}

// The flames of the engines, before or after the body like the engines themselves
function paintJets(p, c, t, far) {
  if (!c.parts?.includes("boost")) return;
  const a = p.bodyAngle || 0, rush = p.rush ?? 0.5, flicker = calmMotion.matches ? 1 : 0.88 + 0.12 * Math.sin(time * 40);
  for (const v of [-21, 21]) {
    const out = t.around(a, -18, v);
    if (out[1] < t.y !== far) continue;
    drawGlow(out[0], Y(out[1], 5), 12 + 16 * rush, jetColors(c)[0], 0.35 + 0.5 * rush);
    drawJet(out[0], Y(out[1], 5), a + Math.PI, (9 + 30 * rush) * flicker, 9 + 3 * rush, jetColors(c));
  }
}

// The lights on parts: `glows` around the body, `tops` on the turret, which leans further
function paintGlows(c, t, angle, kind) {
  const lean = kind === "tops" ? 1 : 0;
  for (const id of c.shown || []) for (const [u, v, z, size, color] of looks[id]?.[kind] || []) {
    const at = t.around(angle, u, v);
    drawGlow(at[0] + t.lx * lean, Y(at[1], z) + t.ly * lean, size, color, 0.8);
  }
}

// Parts fixed to the turret, painted last. Those out on the barrel slide back with it
function paintHighParts(c, t, a, slide = 0) {
  const moved = (shape) => (slide && shape[0] >= 12 ? [shape[0] - slide, ...shape.slice(1)] : shape);
  for (const it of stacked((c.shown || []).flatMap((id) => (looks[id]?.top || []).map((shape) => partBox(t, a, moved(shape)))))) it.draw();
}

// Where the auto turrets stand on the turret of the tank: one in the middle, two on the shoulders
const gunSpots = (c) => (!c.parts?.includes("turret") ? [] : c.parts.includes("twin") ? [[-1, -13.5], [-1, 13.5]] : [[0, 0]]);
// Each is a small gun house of its own, with two barrels and an eye that lights up when it has a target
function paintGunHouses(p, c, tank, colors) {
  gunSpots(c).map(([u, v], i) => ({ i, at: tank.around(p.angle, u, v) })).sort((q, r) => q.at[1] - r.at[1])
    .forEach(({ i, at }) => paintGunHouse(p.guns?.[i] || p, { ...tank, around: pointAt(at[0], at[1]) }, colors));
}
function paintGunHouse(gun, t, colors) {
  const h = player.height, g = gun.angle, back = 6 * (gun.slide || 0); // its barrels run back, and the housing gives a little
  t = { ...t, around: ((around) => (angle, u, v) => around(angle, u - back * 0.3, v))(t.around) };
  const pieces = [[0, 0, 13, 12, h + 2, h + 8, { top: shade(colors.top, 1.1), side: colors.side }], [-7.5, 0, 4, 8, h + 2, h + 6, gunmetal],
    ...both([[11 - back, 3, 12, 3, h + 3.5, h + 6.5, gunmetal], [16.5 - back, 3, 2.5, 4.2, h + 3, h + 7, steel]])].map((shape) => partBox(t, g, shape));
  for (const it of pieces.sort((q, r) => q.y - r.y)) it.draw();
  const eye = t.around(g, 4, 0), tip = t.around(g, 20, 0);
  if (gun.recoiling || gun.slide > 0.6) drawGlow(tip[0] + t.lx, Y(tip[1], h + 5) + t.ly, 15, "#ffe2a0", 0.8);
  drawGlow(eye[0] + t.lx, Y(eye[1], h + 9) + t.ly, gun.busy ? 9 : 5, gun.busy ? "#ff6b6b" : "#8fd3ff", 0.9);
}

// The saw is the lower half of the hull: a round base, the blade turning in a slot above it, and a collar in the
// color of the body on top, which carries the rest of the tank (paintLower starts at SAW_DECK then).
// The blade is painted flat once, then turned and laid down; everything else is round and needs no turning
const SAW_DECK = 6, SAW_COLLAR = 34;
const sawArt = () => artOf("saw", 116, 116, (g) => {
  const teeth = 16, R = partList.saw.blade.reach, root = R - 9, step = Math.PI * 2 / teeth;
  const at = (r, a) => [Math.cos(a) * r, Math.sin(a) * r];
  const steelish = g.createRadialGradient(0, 0, SAW_COLLAR - 4, 0, 0, R);
  steelish.addColorStop(0, "#7e8696"); steelish.addColorStop(0.45, "#b9c0ce"); steelish.addColorStop(1, "#e6eaf2");
  // Hooked teeth: a long curved back and a short straight face, all leaning the way it turns
  g.beginPath();
  for (let i = 0; i < teeth; i++) {
    const a = i * step;
    g.lineTo(...at(root, a));
    g.quadraticCurveTo(...at(root + 3, a + step * 0.55), ...at(R, a + step * 0.86));
    g.lineTo(...at(root, a + step));
  }
  g.closePath();
  g.fillStyle = steelish; g.fill();
  g.lineWidth = 1.2; g.strokeStyle = "#5b6271"; g.stroke();
  // The sharpened faces
  g.strokeStyle = "#ffffff"; g.lineWidth = 1.6;
  g.beginPath();
  for (let i = 1; i <= teeth; i++) { g.moveTo(...at(R - 1, i * step - step * 0.14)); g.lineTo(...at(root + 1, i * step - step * 0.01)); }
  g.stroke();
  // Slots, so that the turning can be seen
  g.strokeStyle = "#565d6c"; g.lineWidth = 2.6;
  for (let i = 0; i < 8; i++) { g.beginPath(); g.arc(0, 0, root - 4, i * step * 2, i * step * 2 + 0.34); g.stroke(); }
});
// A round slab standing on the floor plane, lit from the left like everything else
function paintDrum(x, y, r, z0, z1, top, side) {
  const light = ctx.createLinearGradient(x - r, 0, x + r, 0);
  light.addColorStop(0, shade(side, 1.08)); light.addColorStop(1, shade(side, 0.66));
  ctx.fillStyle = light;
  ctx.beginPath();
  ctx.ellipse(x, Y(y, z1), r, r * TILT, 0, Math.PI, 0);
  ctx.ellipse(x, Y(y, z0), r, r * TILT, 0, 0, Math.PI);
  ctx.fill();
  ctx.fillStyle = top;
  ctx.beginPath();
  ctx.ellipse(x, Y(y, z1), r, r * TILT, 0, 0, 7);
  ctx.fill();
}
function paintSaw(p, c, x, y, colors) {
  if (!c.parts?.includes("saw")) return;
  const picture = sawArt(), side = 116, body = p.flash > 0.4 ? { top: "#ffffff", side: "#d5d9e2" } : colors;
  ctx.fillStyle = "rgba(0, 0, 0, 0.26)";
  ctx.beginPath();
  ctx.ellipse(x + 6, Y(y) + 5, 50, 50 * TILT, 0, 0, 7);
  ctx.fill();
  paintDrum(x, y, SAW_COLLAR - 1, 0, 2, gunmetal.side, gunmetal.side);
  ctx.save();
  ctx.translate(x, Y(y, 3));
  ctx.scale(1, TILT);
  ctx.rotate(calmMotion.matches ? 0 : time * 11);
  ctx.drawImage(picture, -side / 2, -side / 2, side, side);
  ctx.restore();
  paintDrum(x, y, SAW_COLLAR + 1.5, 3, 4, gunmetal.top, gunmetal.side);
  paintDrum(x, y, SAW_COLLAR, 3, SAW_DECK, shade(body.top, 0.8), shade(body.side, 0.92));
  ctx.strokeStyle = "rgba(255, 255, 255, 0.45)";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(x, Y(y, SAW_DECK), SAW_COLLAR, SAW_COLLAR * TILT, 0, 0.1, Math.PI - 0.1);
  ctx.stroke();
}

// One icicle on the side of something: r from its middle, z high, pointing outward
function paintIcicle(x, y, r, z, a, size, [dark, light] = ["#5aaeea", "#e6f6ff"]) {
  const dx = Math.cos(a), dy = Math.sin(a) * TILT, flat = Math.hypot(dx, dy) || 1, nx = -dy / flat * size, ny = dx / flat * size;
  const sx = x + dx * r, sy = Y(y, z) + dy * r, at = (u, v) => [sx + dx * u * size + nx * v, sy + dy * u * size + ny * v];
  blob(ctx, [at(-3, -3.6), at(17, 0), at(-3, 3.6)], dark);
  blob(ctx, [at(-3, -3.6), at(17, 0), at(-3, 0.4)], light);
}
function paintShards(e, x, y, r, back) {
  // The tank that throws them wears a crown of its own, which is gone right after a blast
  if (hasPart(e, "icicles")) {
    const grown = Math.min(1, 0.2 + (time - (e.flurryAt ?? -9)) / partList.icicles.flurry.wait);
    for (let i = 0; i < 9; i++) {
      const a = (e.bodyAngle || 0) + i * 0.698 + 0.2;
      if (Math.sin(a) < 0 === back) paintIcicle(x, y, r + 2, 6, a, (i % 2 ? 1 : 1.35) * grown);
    }
  }
  if (!e.shards?.length) return;
  e.shards = e.shards.filter((s) => time < s.until);
  const before = ctx.globalAlpha;
  for (const s of e.shards) {
    const a = s.angle + (e.bodyAngle || 0);
    if (Math.sin(a) < 0 !== back) continue;
    ctx.globalAlpha = before * Math.min(1, (s.until - time) * 3);
    paintIcicle(x, y, r, s.z, a, s.size || 1, s.colors);
  }
  ctx.globalAlpha = before;
}

// The bubble: a clear dome over the whole tank. Seen from above at a slant, a dome is a round top
// standing on the front half of its floor ring. Painted once for each color, then reused.
const domes = new Map();
const domeColor = (c) => (c.parts.includes("mirror") ? "#eef1f7" : c.parts.includes("nova") ? "#c7a8ff" : "#8fd3ff");
function domeOf(color) {
  let picture = domes.get(color);
  if (!picture) {
    picture = document.createElement("canvas");
    picture.width = picture.height = 256;
    const g = picture.getContext("2d"), R = 120;
    g.translate(128, 128);
    const outline = () => { g.beginPath(); g.arc(0, 0, R, Math.PI, 0); g.ellipse(0, 0, R, R * TILT, 0, 0, Math.PI); g.closePath(); };
    const fill = g.createRadialGradient(0, -8, R * 0.35, 0, -8, R * 1.04);
    fill.addColorStop(0, color + "0c");
    fill.addColorStop(0.7, color + "26");
    fill.addColorStop(1, color + "77");
    outline();
    g.fillStyle = fill;
    g.fill();
    g.strokeStyle = color;
    g.lineWidth = 5;
    g.stroke();
    // One shine on the side the light comes from
    g.strokeStyle = "rgba(255, 255, 255, 0.75)";
    g.lineWidth = 7;
    g.lineCap = "round";
    g.beginPath();
    g.arc(0, 0, R * 0.8, Math.PI * 1.14, Math.PI * 1.36);
    g.stroke();
    domes.set(color, picture);
  }
  return picture;
}
const domeSize = (e) => (hasPart(e, "bigdome") ? partList.bigdome : partList.shield).dome;
const bubbleUp = (e) => hasPart(e, "shield") && (e.guard ?? 1) > 0.02;
function paintBubble(p, c, x, y) {
  if (!bubbleUp(p)) return;
  const guard = p.guard ?? 1;
  const r = domeSize(p) * Math.min(1, 0.7 + guard * 1.5) * 128 / 120; // swells back when it returns
  const alpha = ctx.globalAlpha;
  // Faint while it fills, and solid only once it is full again
  ctx.globalAlpha = alpha * Math.min(1, (guard > 0.995 ? 1 : 0.12 + 0.5 * guard) + 0.4 * (p.flash || 0));
  ctx.drawImage(domeOf(domeColor(c)), x - r, Y(y) - r, r * 2, r * 2);
  ctx.globalAlpha = alpha;
}

// One drone, floating beside its tank: a small hull on a cross of arms with four spinning rotors
function drawDrone(d, colors) {
  drawFootprint(d.x, d.y, d.angle, [[8, -8], [8, 8], [-8, 8], [-8, -8]]);
  const z = 16 + Math.sin(time * 5 + d.i * 3) * 1.5, solid = { x: d.x, y: d.y, lx: 0, ly: 0 };
  for (const turn of [0.785, 2.356]) drawSmallPrism({ ...solid, angle: d.angle + turn, outline: outlineOf("box", 24, 3), z0: z + 1, z1: z + 3 }, gunmetal);
  drawSmallPrism({ ...solid, angle: d.angle, outline: [[9, 0], [3, 5.5], [-7, 4.5], [-7, -4.5], [3, -5.5]], z0: z - 1, z1: z + 6 }, colors);
  for (let k = 0; k < 4; k++) {
    const a = d.angle + 0.785 + k * Math.PI / 2, x = d.x + Math.cos(a) * 12, y = Y(d.y + Math.sin(a) * 12, z + 5), spin = time * 38 + k;
    ctx.fillStyle = "rgba(205, 211, 223, 0.22)";
    ctx.beginPath(); ctx.ellipse(x, y, 6, 6 * TILT, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = "rgba(238, 241, 247, 0.8)";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(x - Math.cos(spin) * 6, y - Math.sin(spin) * 6 * TILT);
    ctx.lineTo(x + Math.cos(spin) * 6, y + Math.sin(spin) * 6 * TILT);
    ctx.stroke();
  }
  drawGlow(d.x + Math.cos(d.angle) * 7, Y(d.y + Math.sin(d.angle) * 7, z + 3), d.target ? 12 : 6, d.target ? "#ff6b6b" : glowOf(colors), 0.9);
}
