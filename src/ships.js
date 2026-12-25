// The sixteen tanks of the Ascendants, called ships everywhere in the code: their numbers and how they look. Ascending and how they fight is in ascend.js, the attacks
// that need more than a stream or a bolt in strikes.js.
//
// Whoever reaches level 150 may leave the tank behind and start again at level 1 as an Ascendant. The element decides its
// material (`ship` of a player, a place in shipList, or null for a plain tank), the class its hull and gun (`cls`, as before):
// sixteen tanks with sixteen attacks. shipOf(e) returns the ship together with the attack of its class. Its `form` has the same numbers as a
// class (classes.js), so the stats, health, messages and limits need no rules of their own.
//
// damage: of one hit. rate: seconds between two hits of a stream or two attacks. range: from the middle of the ship
// pellets: how many pieces one attack has, damage counts for each
// charge: every attack is gathered while you hold and begins when you let go. load: part of the rate that takes, least: the
//   smallest that can be let go
// jet: a stream that flows by itself once let go. on: seconds a full one lasts, rest: seconds until the next is gathered,
//   grow: seconds until it reaches its end, wide: half its width, push: units per second it shoves at first,
//   cone: radians to each side; it then reaches everyone in there
// strike: the kind of attack in strikes.js. Its numbers are explained there
// tired, least: whoever is pushed again and again is pushed less (shoveAlong in ascend.js)

const shipBase = {
  ship: true, regen: 15, body: 12, radius: 20, pellets: 1, pellet: 4000, cone: 0, spread: 0, zoom: 1, look: 130,
  kick: 0, push: 0, slide: 0, settle: 13, size: 36, turret: [16, 16], barrels: [], posts: false, muzzle: 34, streak: 0, bore: 0,
};
// What a ship keeps from the class of its tank. All ships have the same size
const shipBodies = [{ health: 150, speed: 315 }, { health: 190, speed: 300 }, { health: 125, speed: 305, look: 230 }, { health: 165, speed: 335, look: 90 }];
// Passive skills (passives.js), each with a part of its own on the tank. SKILL_AT: the levels of an Ascendant at which it picks one
// (`skills` of its attack: a list for each level, still missing where the tank has none yet). What was picked is in `evo`, as with a plain tank
// At the second level the gift of the element comes by itself (gifts.js), so its list has only one entry
const SKILL_AT = [15, 30];
// Levels as they are shown: an Ascendant goes on counting from 150, though its own levels begin at 1
const levelShown = (level, ship) => (ship == null ? level : LAST_LEVEL + level);
const skillList = {
  // burn: a part of the damage follows over `time` seconds. back: what one fire that goes out returns, fuel as a part of the whole beam
  ashen: { name: "Ashen Recovery", line: "Your beam leaves a fire. When it goes out, its ash refills your beam and heals you a little", cost: "",
    burn: { part: 0.1, time: 1 }, back: { fuel: 0.3, health: 6 } },
  // fill: seconds of hits until it is too hot. keep, cool: it stays this long after a hit, then cools within `cool`. gain: more damage at full heat. burst: health lost
  kiln: { name: "Furnace", line: "Hits heat you up, and heat makes the beam stronger", cost: "Too hot, and you burn yourself",
    heat: { fill: 4, keep: 0.8, cool: 3, gain: 0.4, burst: 12 } },
  // below: the part of your health at which the ice comes. hold, cool: seconds in it, and until it can come again. chill, push: seconds it slows, and how far it throws whoever is within reach when it breaks
  cryo: { name: "Cryostasis", line: "Below 20 percent health, ice shields you for 2 seconds, then bursts", cost: "You cannot move or attack in it",
    ice: { below: 0.2, hold: 2, cool: 30, reach: 130, push: 150, chill: 2 } },
  // chill, hold: seconds that a hit slows and locks. mend: what is left of all healing. later: seconds more until health comes back by itself
  lock: { name: "Thermal Lock", line: "Your water chills and halves healing", cost: "",
    bind: { chill: 1, hold: 6, mend: 0.5, later: 2 } },
  // after, close: seconds without driving until it begins to close, and that this takes. less: the part of all damage it keeps away once closed
  bedrock: { name: "Bedrock", line: "Stand still for a second, and stone takes 30 percent of all damage", cost: "Opens when you drive",
    stone: { after: 0.75, close: 0.25, less: 0.3 } },
  // wait: seconds until Rift strikes again. part: of its damage. size: of its rocks
  aftershock: { name: "Aftershock", line: "Rift strikes a second time, with half the damage", cost: "",
    again: { wait: 0.5, part: 0.5, size: 0.5 } },
  // gain: how much faster it gathers at full speed
  slip: { name: "Slipstream", line: "The faster you fly, the faster Thunder charges", cost: "Nothing while you stand still",
    wind: { gain: 0.15 } },
  // full: hits that fill it. gain: more damage of the strike after them. keep: seconds without a hit until it is empty
  coil: { name: "Storm coil", line: "After three hits on enemies, the next does double damage", cost: "Empty after 6 seconds without a hit",
    rings: { full: 3, gain: 1, keep: 6 } },
  // The domes of glass. hold: damage it takes until it is used up. part: of every hit (all of it where there is none). wait: seconds until a broken one is back
  magma: { name: "Magma Glass", line: "Takes 30 damage, then bursts and burns everyone close by", cost: "Gone for 12 seconds after",
    glass: { hold: 30, wait: 12 }, burst: { reach: 130, damage: 20, burn: 5, time: 1 } },
  // gain: more damage of the Furnace that leaves through used up glass
  forge: { name: "Forge Glass", line: "Takes a quarter of every hit. Once full, your next Furnace is 25 percent stronger", cost: "Full glass takes nothing",
    glass: { hold: 30, part: 0.25, gain: 0.25 } },
  // mend: seconds without a hit until it is whole again, as long as it is not broken
  iceglass: { name: "Ice Glass", line: "Takes 30 damage, and is whole again after 3 seconds without a hit", cost: "Gone for 15 seconds once broken",
    glass: { hold: 30, wait: 15, mend: 3 } },
  // fill: how much of it one enemy in the wave brings back
  tidal: { name: "Tidal Glass", line: "Water takes 40 percent of every hit, up to 30. Enemies in your wave refill it", cost: "Broken until 8 seconds pass without a hit",
    glass: { hold: 30, part: 0.4, mend: 8, fill: 0.25 } },
  // over: it only takes what a hit does beyond this
  obsidian: { name: "Obsidian Glass", line: "No hit does more than 10 damage. It takes the rest, up to 40", cost: "Small hits go straight through",
    glass: { hold: 40, over: 10, mend: 6 } },
  // grow: how much of it grows back each second, always
  jade: { name: "Jade Glass", line: "Takes 30 percent of every hit, up to 25, and grows back all the time", cost: "Gone for 12 seconds once broken",
    glass: { hold: 25, part: 0.3, wait: 12, grow: 0.08 } },
  // reach, damage: the lightning that strikes back at whoever broke it
  stormglass: { name: "Storm Glass", line: "Takes 25 damage. Lightning strikes whoever breaks it", cost: "Gone for 12 seconds after",
    glass: { hold: 25, wait: 12 }, answer: { reach: 480, damage: 20 } },
  // reach, push: it throws everyone near away. speed, time: and makes you faster for so long
  windglass: { name: "Wind Glass", line: "Takes 15 damage, then throws everyone near away and makes you faster", cost: "Gone for 12 seconds after",
    glass: { hold: 15, wait: 12 }, gale: { reach: 150, push: 80, speed: 0.2, time: 2 } },
};
// The Snipers. near, far: strength of the Comet at the muzzle and at the end of its reach
Object.assign(skillList, {
  longburn: { name: "Long Burn", line: "The Comet grows as it flies: 40 percent stronger at full reach", cost: "15 percent weaker close up",
    grow: { near: 0.85, far: 1.4 } },
  // part: of the damage of the Comet. cone: radians to each side. push: units it throws
  backblast: { name: "Backblast", line: "Every full Comet also fires backwards and throws enemies behind you away", cost: "Only behind you, close up",
    blast: { kind: "backblast", part: 0.215, reach: 130, cone: 0.65, throws: 120 } },
  // time: seconds beyond a full charge. gain: more damage at the end of them. slow: how much slower you are meanwhile
  arbalest: { name: "Arbalest", line: "Keep holding a full lance to draw it further, for up to 50 percent more damage", cost: "25 percent slower while you draw",
    draw: { time: 0.5, gain: 0.5, slow: 0.25 } },
  // back: seconds until a spear returns. pace: how much faster the charge after a hit is
  rack: { name: "Spear Rack", line: "A lance that hits an enemy loads a spare spear: the next charge takes half the time", cost: "Two spears, each back after 5 seconds",
    spears: { back: 5, pace: 2 } },
  // aside: how far the small needles stand from the great one. size: how near they hit. part: of the damage. great: what the great one keeps. scale: of the picture
  triple: { name: "Triple Needle", line: "Two smaller needles rise beside the great one, each with half of the damage", cost: "The great one does 15 percent less",
    needles: { aside: 90, size: 42, part: 0.5, great: 0.85, scale: 0.56 } },
  // stand: seconds it stays. rest: seconds until the next can stay. radius: how wide it is for tanks and shots
  standing: { name: "Standing Stone", line: "A full Obelisk stays for 3 seconds. Nothing drives or shoots through it", cost: "One at a time, back after 3 seconds. Enemies can hide behind it too",
    stone: { stand: 3, rest: 3, radius: 28 } },
  // time: seconds the line stays. part: of the damage, once for each
  afterglow: { name: "Afterglow", line: "The line stays for a moment and strikes whoever crosses it with a quarter of the damage", cost: "Once each, and not who was struck already",
    glow: { time: 0.8, part: 0.25 } },
  // leap: units
  jump: { name: "Jump Jets", line: "Every full Skylance makes you leap where you steer", cost: "Nothing while you stand still",
    jets: { leap: 50 } },
});
// The Shotguns (shotguns.js)
Object.assign(skillList, {
  // least: splinters in the same enemy that melt together. wait: seconds until they go off. gain: more damage than each by itself. around, size: what it does to everybody close by, and how near that is
  fusion: { name: "Fusion", line: "Three or more splinters in one enemy melt together into one blast, 40 percent stronger", cost: "Fewer than three go off as before",
    melt: { least: 3, wait: 0.25, gain: 0.4, around: 0.5, size: 75 } },
  // from: the smallest hit that sets one off. less: the part of that hit it takes. back: seconds until a plate returns. reach, cone, damage, push: its blast
  reactive: { name: "Reactive Plates", line: "Four plates. A hard hit sets off the one it lands on, which halves it and blasts outward", cost: "Each plate is back after 10 seconds",
    plate: { from: 15, less: 0.5, back: 10, reach: 120, cone: 0.95, damage: 12, push: 60 } },
  // pull: units. gap: it stops this far from you. frost: times as much as without it
  undertow: { name: "Undertow", line: "The fangs lean toward you and drag everyone they strike closer. They chill half as much again", cost: "Whoever is dragged can hit you more easily too",
    drag: { pull: 80, gap: 60, frost: 1.5 } },
  // wait: seconds until the bow is ready again
  plough: { name: "Ice Ram", line: "Drive into a chilled enemy: 30 damage, and they are thrown away. The crash does not hurt you", cost: "Ready again after 3 seconds",
    ram: { damage: 30, push: 90, wait: 3 } },
  // part: of the damage of one stone. pace: units per second
  slug: { name: "Slug", line: "A full charge presses all stones into one block, which flies half as far again and throws whoever it hits", cost: "One target only. A small charge still scatters",
    block: { kind: "slug", part: 6, reach: 330, pace: 820, wide: 13, throws: 100 } },
  // most: blocks at once. takes: damage that one swallows. from: smaller hits break none. keep: seconds without a hit of yours until all are lost
  rubble: { name: "Rubble Armor", line: "Every attack that hits an enemy adds a block, up to four. Each swallows 8 damage of one hit", cost: "Lost after 10 seconds without a hit",
    blocks: { most: 4, takes: 8, from: 4, keep: 10 } },
  // time: seconds it holds. beats: hits in that time. part: of the damage of one arc, each. reach: it snaps beyond this
  wire: { name: "Live Wire", line: "The nearest enemy you strike stays on the wire for a second and takes 10 more damage", cost: "It snaps when they get far enough away",
    hold: { time: 1, beats: 3, part: 0.4, reach: 260 } },
  // gain: faster for each web that hit. most: how many count. keep: seconds without a hit until all is gone
  tail: { name: "Tailwind", line: "Every web that hits an enemy makes you 12 percent faster, up to three times", cost: "Gone after 3 seconds without a hit",
    wind: { gain: 0.12, most: 3, keep: 3 } },
});
// The gifts of the elements (gifts.js), one for all four classes
Object.assign(skillList, {
  // wait: seconds between two flights of the same star. range, speed: how far it looks for enemies, and units per second. life: seconds until it gives up. burn, time: a part of the damage more, over so many seconds
  stars: { name: "Fire Stars", line: "Two burning stars fly at the nearest enemy, set it on fire and come back", cost: "They wait while you hide",
    minion: { damage: 9, burn: 0.5, time: 1, wait: 3.2, range: 300, speed: 680, life: 1.2 } },
  // holds: part of your full health in one ball. pours, fills: seconds until it is empty, and until it is full again
  orb: { name: "Healing Orb", line: "A ball of water pours out over you when you are hurt and heals a fifth of your health", cost: "Fills again in 10 seconds",
    ball: { holds: 0.2, pours: 3, fills: 10 } },
  // push: units it throws
  rollers: { name: "Rolling Boulders", line: "Two boulders float around you, drop down to roll into the nearest enemy and knock it back", cost: "They wait while you hide",
    minion: { damage: 17, push: 45, wait: 4.4, range: 280, speed: 460, life: 1.3 } },
  // attacks: full ones until it is full. time: seconds in the air. pace: how many times as fast as you drive. high: units above the floor. wait: seconds from one flight to the next
  wings: { name: "Flight Tank", line: "Attacks fill a glass tank. Full, it lets you fly over everything for 2.5 seconds", cost: "Every 15 seconds, no attacks in the air",
    flight: { attacks: 5, time: 2.5, pace: 1.6, high: 40, wait: 15 } },
});
const GIFTS = ["stars", "orb", "rollers", "wings"]; // in the order of shipList
const DOMES = ["magma", "forge", "iceglass", "tidal", "obsidian", "jade", "stormglass", "windglass"];
const shipList = [
  { id: "fire", element: "flame", title: "Fire", attacks: [
    { name: "Ember", attack: "Sunbeam", line: "A beam that burns hotter the longer it hits",
      numbers: { damage: 10, rate: 0.12, range: 440 }, jet: { held: true, on: 2.4, rest: 0.8, grow: 0.12, wide: 8, warm: 1.4, cold: 0.6, heat: [0.6, 1.4] }, skills: [["ashen", "kiln"]] },
    { name: "Caldera", attack: "Furnace", line: "A wide cone of white hot metal, close up",
      numbers: { damage: 10.9, rate: 0.12, range: 255 }, jet: { on: 1.3, rest: 0.95, grow: 0.2, cone: 0.55, wide: 0 }, skills: [["magma", "forge"]] },
    { name: "Javelin", attack: "Comet", line: "It flies through everyone and its trail burns",
      numbers: { damage: 70, rate: 1.05, range: 640, pellet: 1050 }, strike: { kind: "comet", wide: 16, burns: 1.6, trail: 0.12 }, skills: [["longburn", "backblast"]] },
    { name: "Scorcher", attack: "Cluster", line: "Seven splinters that stick, then go off one by one",
      numbers: { damage: 32, rate: 0.72, range: 220, pellets: 7 }, strike: { kind: "cluster", full: 2, cone: 0.42, fly: 0.25, fuse: 0.35, apart: 0.05, size: 56 }, skills: [["fusion", "reactive"]] },
  ] },
  { id: "water", element: "water", title: "Water", attacks: [
    { name: "Tide", attack: "Water pump", line: "A jet that pushes enemies away",
      numbers: { damage: 8.3, rate: 0.12, range: 400 }, jet: { held: true, on: 2.1, rest: 0.8, grow: 0.22, wide: 14, push: 210, tired: 1.2, least: 0.3 }, skills: [["cryo", "lock"]] },
    { name: "Dreadnought", attack: "Tidal wave", line: "A wall of water that carries everyone along",
      numbers: { damage: 68, rate: 0.95, range: 380 }, strike: { kind: "wave", half: 84, time: 0.75, push: 330, tired: 1.4, least: 0.3 }, skills: [["iceglass", "tidal"]] },
    { name: "Harpoon", attack: "Ice lance", line: "A spear that breaks inside its target and chills",
      numbers: { damage: 66, rate: 1.2, range: 640, pellet: 1500 }, strike: { kind: "lance", wide: 9, splash: 85, part: 0.4, throws: 70, frost: 0.45 }, skills: [["arbalest", "rack"]] },
    { name: "Breaker", attack: "Ice fangs", line: "Five rows of ice burst out of the floor and chill enemies",
      numbers: { damage: 64, rate: 0.77, range: 230 }, strike: { kind: "fangs", rows: 5, first: 62, wait: 0.08, apart: 0.06, cone: 0.36, deep: 28, stay: 0.55, frost: 0.4 }, skills: [["undertow", "plough"]] },
  ] },
  { id: "earth", element: "earth", title: "Earth", attacks: [
    { name: "Monolith", attack: "Rift", line: "Rock bursts out of the floor, larger and larger",
      numbers: { damage: 62, rate: 0.85, range: 440, pellet: 1300 }, rift: { first: 76, apart: 52, small: 32, large: 56, near: 0.75, far: 1.25, stay: 0.6 }, skills: [["bedrock", "aftershock"]] },
    { name: "Citadel", attack: "Boulder", line: "A great rock that rolls over everyone in its way",
      numbers: { damage: 67, rate: 0.85, range: 420 }, strike: { kind: "boulder", wide: 38, time: 0.8, throws: 60 }, skills: [["obsidian", "jade"]] },
    { name: "Spire", attack: "Obelisk", line: "Marks the spot you point at, then a needle of stone shoots up",
      numbers: { damage: 74, rate: 0.78, range: 620 }, strike: { kind: "obelisk", wait: 0.45, size: 68, stay: 0.8, throws: 60 }, skills: [["triple", "standing"]] },
    { name: "Crusher", attack: "Shrapnel", line: "A storm of sharp stones, close up",
      numbers: { damage: 11.5, rate: 0.65, range: 220, pellets: 16 }, strike: { kind: "swarm", full: 5, cone: 0.42, near: 0.6, time: 0.4, size: 8, throws: 0 }, skills: [["slug", "rubble"]] },
  ] },
  { id: "air", element: "air", title: "Air", attacks: [
    { name: "Zephyr", attack: "Thunder", line: "Lightning that strikes at once and jumps to whoever stands close",
      numbers: { damage: 45, rate: 1.05, range: 450 }, bolt: { wide: 24, splash: 75, part: 0.4 }, skills: [["slip", "coil"]] },
    { name: "Cyclone", attack: "Thunderclap", line: "A wall of pressure that throws everyone back",
      numbers: { damage: 62, rate: 0.95, range: 270 }, strike: { kind: "clap", wait: 0.12, cone: 0.8, time: 0.28, throws: 95 }, skills: [["stormglass", "windglass"]] },
    { name: "Arrow", attack: "Skylance", line: "A straight line of light through everyone",
      numbers: { damage: 70, rate: 1.3, range: 680 }, strike: { kind: "line", wide: 9 }, skills: [["afterglow", "jump"]] },
    { name: "Squall", attack: "Arc web", line: "Five arcs that jump from enemy to enemy",
      numbers: { damage: 8.2, rate: 0.8, range: 200, pellets: 5 }, strike: { kind: "web", cone: 0.75, most: 6, jump: 140, part: 2 }, skills: [["wire", "tail"]] },
  ] },
];
// Seconds to gather: 0.6 to 0.95, the Snipers a little longer. A beam (`held`) needs none: it flows while you hold
const loadOf = (k, cls) => (k.jet ? 0.75 : k.bolt ? 0.75 : cls === 2 ? 0.68 : 0.7);
shipList.forEach((s, el) => { s.arms = s.attacks.map((k, cls) => {
  const form = { ...shipBase, ...shipBodies[cls], ...k.numbers, jet: k.jet, id: s.id, key: `${s.id}/${cls}`, name: k.name, line: k.line };
  return { ...k, skills: [...k.skills, [GIFTS[el]]], charge: { load: loadOf(k, cls), least: 0.35 }, id: s.id, element: s.element, title: s.title, form };
}); });
const jetOf = (c) => (c.ship && c.jet) || null;
const shipOf = (e) => (e.ship == null ? null : shipList[e.ship].arms[e.cls]);
const hasSkill = (e, id) => e.ship != null && !!e.evo && shipOf(e).skills.some((list, i) => list[e.evo[i]] === id);
const skillOf = (e) => (e.ship == null || !e.evo ? undefined : shipOf(e).skills[0]?.[e.evo[0]]); // its skill of level 15
const glassOf = (e) => DOMES.find((id) => hasSkill(e, id)) || null;

// How strong somebody is, as the level of a tank. From tools/balance.js: a new ship equals a tank of about level 15, and
// passes a full one after its own level 40, because the four stats have to be earned again
const strengthOf = (level, ship) => (ship == null ? Math.min(100, level) : Math.min(110, Math.round(15 + 1.6 * level)));

// ---------- How they look ----------
// Everything is kept in here, because all files share their names. g is the canvas that is painted on
const shipArt = (() => {
  let g;
  const TAU = Math.PI * 2, HALO = 39, SCALE = 0.8; // the white circle of every Ascendant
  const paints = [
    { glow: "#ff7a3a", core: "#fff3cf", dark: { top: "#5a3a34", side: "#33201d" }, lit: { top: "#ff7a34", side: "#a83a18" }, bright: { top: "#ffb04a", side: "#c2551c" } },
    { glow: "#4fb4ff", core: "#eaf8ff", dark: { top: "#2f5f8c", side: "#1b3a5a" }, lit: { top: "#8fd3ff", side: "#4c97c9" }, bright: { top: "#d5f0ff", side: "#6fb4e6" } },
    { glow: "#e0a660", core: "#fff0d8", dark: { top: "#6a5b52", side: "#3a312c" }, lit: { top: "#a8968a", side: "#62544b" }, bright: { top: "#fff0d8", side: "#e0a660" } },
    { glow: "#9fe8d6", core: "#ffffff", dark: { top: "#48606a", side: "#2a3b43" }, lit: { top: "#d8f5ee", side: "#7fb8ab" }, bright: { top: "#ffffff", side: "#9fe8d6" } },
  ];
  const plate = { top: "#e9e8e4", side: "#9c9a96" }, steel = { top: "#6b7182", side: "#3a3f4c" }, tread = { top: "#5b606e", side: "#30343e" };
  const ice = { top: "#e2f5ff", side: "#7cc0ee" }, HOT = "#ffe39a", HOLE = "#1f3f3d"; // hot metal, and the inside of a fan

  const rnd = (n) => { const v = Math.sin(n * 127.1 + 11.7) * 43758.5; return v - Math.floor(v); };
  const poly = (pts, fill) => { g.fillStyle = fill; g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); g.fill(); };
  const dot = (x, y, r, color) => { g.fillStyle = color; g.beginPath(); g.arc(x, y, Math.max(0, r), 0, TAU); g.fill(); };
  const line = (pts, color, w, alpha = 1) => {
    const before = g.globalAlpha;
    g.globalAlpha = before * Math.max(0, alpha);
    g.strokeStyle = color; g.lineWidth = w; g.lineCap = g.lineJoin = "round";
    g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.stroke();
    g.globalAlpha = before;
  };
  const glow = (x, y, r, color, alpha) => drawGlow(x, y, r, color, alpha * g.globalAlpha); // on ctx, which g is then

  // ---------- The circle ----------
  // Two flat pictures that turn against each other: the figure of the element, and the marks around it
  const figures = [[3, 1, 2], [6, 2, 2], [4, 1, 2], [5, 2, 1]]; // corners, how many are skipped, how often it is laid over itself
  const figureArt = (el, color) => artOf("halo" + el + color, 124, 124, (q) => {
    const [n, skip, times] = figures[el], r = HALO;
    q.strokeStyle = color;
    for (const [w, a] of [[7, 0.13], [2.2, 0.95]]) {
      q.globalAlpha = a;
      q.lineWidth = w;
      q.beginPath(); q.arc(0, 0, r, 0, TAU); q.moveTo(r * 0.82, 0); q.arc(0, 0, r * 0.82, 0, TAU); q.stroke();
      q.lineWidth = w * 0.75;
      for (let k = 0; k < times; k++) {
        const water = el === 1, off = water ? k * TAU / 6 : k * Math.PI / n, corners = water ? 3 : n;
        q.beginPath();
        for (let i = 0; i <= corners; i++) { const a = off + i * skip * TAU / n; q.lineTo(Math.cos(a) * r * 0.82, Math.sin(a) * r * 0.82); }
        q.stroke();
      }
    }
  });
  const marksArt = (color) => artOf("haloMarks" + color, 124, 124, (q) => {
    q.fillStyle = color;
    for (let i = 0; i < 12; i++) {
      q.rotate(TAU / 12);
      q.globalAlpha = 0.95;
      q.fillRect(HALO * 0.87, -2.5, HALO * 0.08, 5);
      if (i % 3 === 0) { q.beginPath(); q.arc(HALO, 0, 4, 0, TAU); q.fill(); }
    }
  });
  function halo(el, x, y, size = 1, alpha = 1, color = "#ffffff") {
    if (size <= 0) return;
    const t = calmMotion.matches ? 0 : time, before = ctx.globalAlpha;
    ctx.globalAlpha = before * alpha;
    drawGlow(x, Y(y), HALO * 1.55 * size, color, (0.24 + 0.04 * Math.sin(t * 2)) * alpha);
    for (const [picture, turn] of [[figureArt(el, color), t * 0.25], [marksArt(color), -t * 0.4]]) {
      ctx.save();
      ctx.translate(x, Y(y));
      ctx.scale(size, size * TILT);
      ctx.rotate(turn);
      ctx.drawImage(picture, -62, -62, 124, 124);
      ctx.restore();
    }
    ctx.globalAlpha = before;
  }

  // ---------- The tanks ----------
  // A color on the way to another one: hits, ice and fire show on the whole ship
  const mixed = new Map();
  function mix(hex, to, part) {
    const step = Math.round(part * 16);
    if (!step) return hex;
    const key = hex + to + step;
    let c = mixed.get(key);
    if (!c) {
      if (mixed.size > 4000) mixed.clear();
      const at = (h, i) => parseInt(h.slice(i, i + 2), 16);
      c = "#" + [1, 3, 5].map((i) => Math.round(at(hex, i) + (at(to, i) - at(hex, i)) * step / 16).toString(16).padStart(2, "0")).join("");
      mixed.set(key, c);
    }
    return c;
  }
  let tint = []; // [[color, strength]] of the ship being painted
  const dyed = (hex) => tint.reduce((c, [to, part]) => mix(c, to, part), hex);

  function prism(out, x, y, a, z0, z1, paint) {
    const c = Math.cos(a), s = Math.sin(a), n = out.length, low = [], top = [];
    let area = 0;
    for (let i = 0; i < n; i++) {
      const [u, v] = out[i], q = out[(i + 1) % n], px = x + u * c - v * s, py = (y + u * s + v * c) * TILT;
      low.push([px, py - z0]); top.push([px, py - z1]);
      area += u * q[1] - q[0] * v;
    }
    const way = Math.sign(area), side = dyed(paint.side);
    for (let k = 0; k < n; k++) {
      const m = (k + 1) % n, normal = Math.atan2(-(out[m][0] - out[k][0]) * way, (out[m][1] - out[k][1]) * way) + a;
      if (Math.sin(normal) > 0.001) poly([low[k], low[m], top[m], top[k]], shade(side, 0.95 - 0.25 * Math.cos(normal)));
    }
    poly(top, dyed(paint.top));
  }
  const box = (l, w) => [[l / 2, -w / 2], [l / 2, w / 2], [-l / 2, w / 2], [-l / 2, -w / 2]];
  const hex = (r, w = r) => Array.from({ length: 6 }, (_, i) => [Math.cos(i * TAU / 6) * r, Math.sin(i * TAU / 6) * w]);

  const UP = 9; // how high they float
  const levitate = (e) => UP + (calmMotion.matches ? 0 : 2 * Math.sin(time * 2 + (e.x || 0) * 0.001)) + giftLift(e);

  // One solid like the hulls and turrets of plain tanks: sides that grow darker toward the floor, a thin bright edge, an inset
  // panel. k: how wide its top is, compared to its foot. o: panel (its size), fill (its color), treads (how many lines)
  function solid(out, x, y, a, z0, z1, k, p, o) {
    const c = Math.cos(a), s = Math.sin(a), n = out.length, top = dyed(p.top), side = dyed(p.side);
    const at = (u, v, f, z) => [x + (u * c - v * s) * f, (y + (u * s + v * c) * f) * TILT - z];
    const low = out.map(([u, v]) => at(u, v, 1, z0)), high = out.map(([u, v]) => at(u, v, k, z1));
    let area = 0;
    for (let i = 0; i < n; i++) { const q = out[(i + 1) % n]; area += out[i][0] * q[1] - q[0] * out[i][1]; }
    const way = Math.sign(area), sides = [];
    for (let i = 0; i < n; i++) {
      const m = (i + 1) % n, turn = Math.atan2(-(out[m][0] - out[i][0]) * way, (out[m][1] - out[i][1]) * way) + a;
      if (Math.sin(turn) > 0.001 || k < 0.9) sides.push([Math.sin(turn), i, m, 0.96 - 0.26 * Math.cos(turn)]);
    }
    for (const [, i, m, f] of sides.sort((q, r) => q[0] - r[0])) {
      if (o.flat || z1 - z0 < 8) { poly([low[i], low[m], high[m], high[i]], shade(side, f * 0.97)); continue; } // a gradient costs the most, and is not seen on what is low or moves
      const l = g.createLinearGradient(0, Math.min(high[i][1], high[m][1]), 0, Math.max(low[i][1], low[m][1]));
      l.addColorStop(0, shade(side, f * 1.1));
      l.addColorStop(1, shade(side, f * 0.8));
      poly([low[i], low[m], high[m], high[i]], l);
    }
    poly(high, top);
    if (o.panel) poly(out.map(([u, v]) => at(u * o.panel, v * o.panel, k, z1)), o.fill ? dyed(o.fill) : mix(top, side, 0.45));
    if (o.treads) {
      const us = out.map((q) => q[0]), vs = out.map((q) => q[1]), u0 = Math.min(...us), u1 = Math.max(...us), v0 = Math.min(...vs) + 1, v1 = Math.max(...vs) - 1;
      for (let i = 1; i < o.treads; i++) { const u = u0 + (u1 - u0) * i / o.treads; line([at(u, v0, k, z1), at(u, v1, k, z1)], "#14161d", 1.8, 0.75); }
    }
    line([...high, high[0]], mix(top, "#ffffff", 0.5), 1.1, 0.85);
  }

  // The tools of the sixteen hulls. Lengths go along the aim (u), widths across it (v), heights from the foot of the hull (z)
  let bits, pose; // the solids of the tank being painted, and { x, y, a, up, back: how far a shot pushes its barrels, deck, stamp }
  const slab = (out, u, v, turn, z0, z1, k, p, o = {}) => {
    const c = Math.cos(pose.a), s = Math.sin(pose.a), x = pose.x + (u * c - v * s) * SCALE, y = pose.y + (u * s + v * c) * SCALE, { a, up } = pose;
    // Painted from the lowest to the highest, but what stands beside the hull (v) goes before the turret when it is further away
    // and after it when it is nearer. o.on: it lies on such a part (0.1, 0.2: how many below it), so it follows that one
    const wing = o.on || Math.abs(v) > 15, near = y - pose.y > 9 * SCALE && (o.on || z1 > 13);
    const z = o.z ?? (wing ? (near ? 14.6 : Math.min(10.4, Math.max(0, z0))) + (o.on || 0) : Math.max(0, z0));
    bits.push({ z, y, draw: () => solid(out.map(([p, q]) => [p * SCALE, q * SCALE]), x, y, a + turn, up + z0 * SCALE, up + z1 * SCALE, k, p, o) });
  };
  const both = (f) => { f(1); f(-1); };
  const cut = (l, w, c) => [[l / 2, -w / 2 + c], [l / 2, w / 2 - c], [l / 2 - c, w / 2], [-l / 2 + c, w / 2], [-l / 2, w / 2 - c], [-l / 2, -w / 2 + c], [-l / 2 + c, -w / 2], [l / 2 - c, -w / 2]];
  const eight = (r) => Array.from({ length: 8 }, (_, i) => [Math.cos((i + 0.5) * TAU / 8) * r, Math.sin((i + 0.5) * TAU / 8) * r]);
  const sided = (o, m) => (m > 0 ? o : o.map(([u, v]) => [u, -v]));
  const tracks = (v, l, w, h = 11, u = 0) => both((m) => slab(cut(l, w, 3), u, m * v, 0, -3, h, 0.96, tread, { treads: Math.round(l / 6) }));
  // For what is fixed to the side of something that begins at height z: painted before it when it is behind, after it in front
  const beside = (u, v, z) => z + (u * Math.sin(pose.a) + v * Math.cos(pose.a) > 0 ? 0.06 : -0.06);
  // The body in the first color on a ring of steel, cheeks of the element, vents at the back, a shield around the gun, and a
  // raised hatch in the second color (or the stamp)
  function turret(u, l, w, z, h) {
    const { deck, roof, stamp, own } = pose;
    pose.ring = z - 0.1;
    slab(eight(Math.min(l, w) * 0.62), u, 0, 0, z - 1, z + 1.5, 1, steel, { z: z - 0.1 });
    slab(cut(l, w, 5), u, 0, 0, z + 1.5, z + h, 0.86, deck, { z });
    both((m) => slab(cut(l * 0.62, 5, 1.5), u - 1, m * (w / 2 + 0.5), 0, z + 2, z + h * 0.68, 0.9, own.lit, { z: beside(0, m * w, z) }));
    slab(box(6, w * 0.62), u - l / 2 - 1, 0, 0, z + 2, z + h * 0.72, 0.94, own.dark, { panel: 0.6, fill: own.bright.top, z: beside(-l, 0, z) });
    slab(cut(7, w * 0.6, 2), u + l / 2 - 0.5, 0, 0, z + 1.5, z + h * 0.86, 0.92, steel, { z: beside(l, 0, z) });
    if (deck.gems && !(deck.star && deck.stamp === 1)) both((m) => { for (const p of [-1, 1]) bits.push({ z: z + 0.3, y: m * p, draw: () => { // stones in the four corners of the turret (tanks.js). They would crowd a star of emerald
      const cos = Math.cos(pose.a), sin = Math.sin(pose.a), a = u + p * (l / 2 - 5.5), b = m * (w / 2 - 5.5);
      setStone(deck.gems, (i, j, k) => { const q = a + i, r = b + j; return [pose.x + (q * cos - r * sin) * SCALE, Y(pose.y + (q * sin + r * cos) * SCALE, pose.up + (z + h + k) * SCALE)]; }, 5.5, 5.5, true);
    } }); });
    if (!stamp) { slab(cut(l * 0.46, w * 0.46, 2), u - 1, 0, 0, z + h, z + h + 2.6, 0.88, { top: roof, side: mix(roof, "#000000", 0.35) }, { panel: 0.5, z: z + 0.2 }); return; }
    const c = Math.cos(pose.a), s = Math.sin(pose.a), half = Math.min(l, w) * 0.3, up = pose.up + (z + h) * SCALE;
    const at = (p, q) => [pose.x + ((u + p) * c - q * s) * SCALE, (pose.y + ((u + p) * s + q * c) * SCALE) * TILT - up];
    bits.push({ z: z + 0.2, y: 1e6, draw: () => dressFace(stamp, at(half, -half), at(half, half), at(-half, -half)) });
  }
  // The hull below it: a dark skirt, the light deck, a sloped front of the element and two lamps. out: the shape of the deck,
  // nose: how far in front it ends, w: how wide its front is
  const ahead = () => (Math.sin(pose.a) > 0 ? 0.3 : -0.2); // the same for what is in front of the whole hull
  function deck(out, h, nose, w) {
    const { own } = pose;
    slab(out.map(([u, v]) => [u * 1.05, v * 1.07]), 0, 0, 0, -2, 4, 1, own.dark);
    slab(out, 0, 0, 0, 4, h, 0.92, plate, { panel: 0.8, z: 0.1 });
    slab(cut(9, w, 3), nose - 2, 0, 0, 0, h - 3, 0.8, own.lit, { z: beside(1, 0, 0.1) });
    both((m) => slab(box(3.4, 4.4), nose + 0.5, m * w * 0.36, 0, h - 7, h - 3.5, 1, { top: own.core, side: own.core }, { z: beside(1, 0, 0.1) + 0.02 }));
  }
  // The order of the pieces of a gun (n: 0 to 3): over the turret, or before it when it aims away from you
  const guns = (n) => (Math.sin(pose.a) > -0.1 ? 14 + n * 0.1 : pose.ring + 0.02 + n * 0.005);
  // A barrel of steel in two steps, its muzzle of the element with a bright mouth. more: how much wider the muzzle is
  function barrel(u, l, w, z, h, p, v = 0, turn = 0, more = 4) {
    const end = l / 2 + 2, on = u - pose.back, c = Math.cos(turn), s = Math.sin(turn);
    slab(box(l, w), on, v, turn, z, z + h, 1, pose.deck.barrel || steel, { z: guns(0) });
    slab(box(l * 0.42, w + 2.4), on - c * l * 0.26, v - s * l * 0.26, turn, z - 0.8, z + h + 1, 1, pose.deck.barrel || steel, { z: guns(1) });
    slab(box(7, w + more), on + c * end, v + s * end, turn, z - 1.5, z + h + 1.5, 1, p, { panel: 0.55, fill: pose.own.bright.top, z: guns(2) });
  }
  function fan(u, v, z, r, a, p) { for (let i = 0; i < 3; i++) { const q = a + i * TAU / 3; slab(box(r, 3.4), u + Math.cos(q) * r / 2, v + Math.sin(q) * r / 2, q, z, z + 1, 1, p, { on: 0.2 }); } slab(eight(r * 0.32), u, v, 0, z, z + 2.5, 0.9, steel, { on: 0.3 }); }

  // Ashen Recovery: two scoops at the front draw in the ash, pipes lead it along the sides into a wide bin at the back. lit: 1 when some has just arrived
  const ASH = { top: "#c9c4bd", side: "#7d7770" }, IRON = { top: "#4a4550", side: "#26232b" };
  const heated = (p, part, to = "#ffb04a", low = "#c2441c") => ({ top: mix(p.top, to, part), side: mix(p.side, low, part) });
  const astern = () => (Math.sin(pose.a) < 0 ? 2.5 : 0.04); // what is behind the exhausts: painted over them when the tank aims away from you
  function ashenParts(e, lit) {
    both((m) => {
      slab(sided([[11, -7], [11, 7], [-7, 5], [-7, -5]], m), 25, m * 33, 0, 1, 13, 0.94, ASH, { panel: 0.68, fill: IRON.side });
      slab(box(44, 5), -4, m * 33, 0, 4, 9, 1, steel);
      for (const u of [-14, 6]) slab(box(4, 8), u, m * 33, 0, 3, 10.5, 1, ASH, { on: 0.1 });
    });
    slab(cut(17, 58, 5), -36, 0, 0, 0, 15, 0.94, ASH, { panel: 0.8, fill: IRON.side, z: astern() });
    for (const v of [-18, 0, 18]) slab(box(8, 12), -36, v, 0, 15, 16.5, 1, heated(ASH, 0.25 + 0.75 * lit, "#fff3cf"), { panel: 0.6, fill: mix("#ff8a3a", "#ffffff", lit), z: astern() + 0.03 });
  }
  // Furnace: a boiler at the back with two chimneys, ribs along the sides and collars on the barrel, all of which begin to glow with the heat (0 to 1)
  function kilnParts(e, heat) {
    const hot = heated(IRON, heat), behind = astern();
    slab(cut(19, 36, 5), -33, 0, 0, 0, 19, 0.92, IRON, { panel: 0.72, fill: mix("#8a2f16", HOT, heat), z: behind });
    both((m) => {
      const z = Math.sin(pose.a) < 0 ? 15 : 0.5; // the chimneys are the highest thing on the tank
      slab(eight(8), -34, m * 12, 0, 17, 31, 0.86, hot, { z: z + (m * Math.cos(pose.a) > 0 ? 0.04 : 0) });
      slab(eight(8.6), -34, m * 12, 0, 31, 35, 1, heated(e.dark, heat), { panel: 0.66, fill: mix("#5a1d10", "#fff3cf", heat), z: z + (m * Math.cos(pose.a) > 0 ? 0.05 : 0.01) });
      for (let i = 0; i < 4; i++) slab(box(6, 10), 15 - i * 10, m * 33, 0, 2, 14, 0.94, heated(IRON, Math.max(0, Math.min(1, heat * 4 - i * 0.6))));
    });
    for (const u of [21, 28]) slab(box(4, 15), u - pose.back, 0, 0, 12.5, 23.5, 1, hot, { z: guns(3) });
  }

  // Cryostasis: two bottles of cold at the back, and a folded shutter of ice at every corner. part: how full they are (0 to 1)
  const RIM = { top: "#f4fbff", side: "#8fc4e8" }, FROSTY = { top: "#cfeaf8", side: "#5f9cc8" };
  function cryoParts(e, full) {
    const back = Math.sin(pose.a) < 0 ? 2.5 : 0.04, bottle = { top: mix("#33475c", "#d5f0ff", full), side: mix("#1d2a3a", "#6fb4e6", full) };
    slab(cut(12, 40, 4), -31, 0, 0, 0, 11, 0.95, steel, { z: back });
    both((m) => {
      const z = Math.sin(pose.a) < 0 ? 15 : 0.5, n = m * Math.cos(pose.a) > 0 ? 0.04 : 0;
      slab(eight(9.5), -33, m * 11, 0, 9, 13, 1, steel, { z: z + n });
      slab(eight(8.5), -33, m * 11, 0, 13, 27, 0.96, bottle, { z: z + n + 0.005 });
      slab(eight(9.5), -33, m * 11, 0, 27, 30, 0.9, RIM, { panel: 0.55, fill: mix("#33475c", "#ffffff", full), z: z + n + 0.01 });
      for (const u of [19, -11]) {
        slab(cut(24, 7, 2), u, m * 36, 0, 0, 15, 0.94, FROSTY, { panel: 0.7, fill: "#ffffff" });
        slab(box(5, 9), u, m * 36, 0, 15, 18, 1, steel, { on: 0.1 });
      }
    });
  }
  // Thermal Lock: a cooler with ribs at the back, cold plates on the floats, and two clamps of ice around the barrel
  function lockParts(e, cold) {
    const back = Math.sin(pose.a) < 0 ? 2.5 : 0.04, rib = { top: mix("#5d7f9c", "#eaf8ff", cold), side: mix("#2f4c66", "#6fb4e6", cold) };
    slab(cut(20, 50, 4), -35, 0, 0, 0, 8, 1, steel, { z: back });
    for (let i = 0; i < 6; i++) slab(box(18, 4.5), -35, (i - 2.5) * 8.4 * (Math.cos(pose.a) < 0 ? -1 : 1), 0, 8, 20, 0.96, rib, { z: back + 0.01 + i * 0.001 });
    both((m) => {
      slab(box(40, 4), -2, m * 36, 0, 3, 8, 1, steel);
      for (const u of [18, 2, -14]) slab(cut(11, 8, 2), u, m * 37, 0, 0, 12, 0.9, rib, { panel: 0.6, fill: "#ffffff", on: 0.1 });
    });
    for (const u of [19, 28]) { slab(cut(5, 20, 1.5), u - pose.back, 0, 0, 11.5, 25, 1, FROSTY, { panel: 0.62, fill: "#ffffff", z: guns(3) }); }
  }

  const GOLD = { top: "#ffd98a", side: "#c98a3c" };
  // Bedrock: plates of stone on every side. k: 0 short and folded up while it moves, 1 let down to the floor and closed at the corners
  function bedrockParts(e, k) {
    const foot = 3 - 11 * k, head = 11 + 5 * k, out = 2 * k, seam = heated(GOLD, 0.6 * k, "#ffffff", "#e0a660"), behind = Math.sin(pose.a) < 0 ? 2.5 : 0.04;
    both((m) => {
      slab(cut(44 + 6 * k, 9, 3), 0, m * (37 + out), 0, foot, head, 0.94, e.lit, { panel: 0.7, fill: e.dark.top });
      for (const u of [-14, 0, 14]) slab(cut(8, 11, 2), u, m * (37 + out), 0, head, head + 3, 0.9, seam, { on: 0.1 });
      if (k > 0.05) for (const u of [33, -34]) { slab(cut(16, 16, 4), u, m * 34, 0, -8, 20 * k - 8, 0.88, e.dark); slab(cut(10, 10, 2), u, m * 34, 0, 20 * k - 8, 20 * k - 5, 0.86, seam, { on: 0.1 }); }
    });
    slab(cut(10, 38, 3), 36 + out, 0, 0, foot, 7 + 2 * k, 0.94, e.lit, { z: ahead() + 0.4 });
    slab(cut(7, 22, 2), 36 + out, 0, 0, 7 + 2 * k, 9 + 2 * k, 0.9, seam, { z: ahead() + 0.45 });
    slab(cut(10, 42, 3), -36 - out, 0, 0, foot, head, 0.94, e.lit, { panel: 0.7, fill: e.dark.top, z: behind });
    for (const v of [-11, 11]) slab(cut(12, 8, 2), -36 - out, v, 0, head, head + 3, 0.9, seam, { z: behind + 0.03 });
  }
  // Aftershock: a low block of stone at the back, no higher than the hull, that lifts and drops for the second strike. k: 0 down, 1 lifted
  function aftershockParts(e, k) {
    const up = 7 * k, back = astern();
    slab(cut(15, 36, 4), -32, 0, 0, -2, 5, 0.96, steel, { z: back });
    slab(cut(12, 29, 3), -32, 0, 0, 5 + up, 13 + up, 0.94, e.lit, { z: back + 0.01 });
    slab(cut(8, 20, 2), -32, 0, 0, 13 + up, 15 + up, 0.9, heated(GOLD, 0.6 * k, "#ffffff", "#e0a660"), { z: back + 0.02 });
    slab(cut(5, 16, 2), 24 - pose.back, 0, 0, 12.5, 23.5, 1, e.dark, { panel: 0.6, fill: GOLD.top, z: guns(3) });
  }
  // Slipstream: two turbines at the back and scoops that feed them. k: how fast it flies, 0 to 1
  function slipParts(e, k) {
    const high = Math.sin(pose.a) < 0 ? 15 : 0.5, lit = { top: mix("#3f6f72", "#c9fff2", k), side: mix("#24474a", "#5fd9c4", k) };
    slab(cut(12, 46, 3), -31, 0, 0, 2, 9, 1, steel, { z: high - 0.1 });
    both((m) => {
      const z = high + (m * Math.cos(pose.a) > 0 ? 0.05 : 0);
      slab(cut(30, 19, 5), -40, m * 15, 0, 5, 22, 0.96, e.lit, { z });
      slab(cut(8, 21, 4), -33, m * 15, 0, 4, 24, 1, e.dark, { z: z + 0.01 });
      slab(cut(17, 12, 3), -43, m * 15, 0, 22, 24, 0.95, lit, { z: z + 0.012 });
      slab(cut(6, 15, 3), -56, m * 15, 0, 7, 19, 0.9, lit, { z: z + (Math.sin(pose.a) < 0 ? 0.02 : -0.01) });
      slab(sided([[14, -6], [8, 7], [-13, 7], [-13, -6]], m), 0, m * 36, 0, 0, 13, 0.92, e.lit, { panel: 0.66, fill: HOLE });
      slab(box(5, 13), 9, m * 36, 0, 13, 15, 1, lit, { on: 0.1 });
    });
  }
  // Storm coil: two towers of three rings. n: how many of them are full. All three: arcs run between the towers
  function coilParts(e, n) {
    const high = Math.sin(pose.a) < 0 ? 15 : 0.5, full = { top: "#ffffff", side: "#6fe8d2" }, empty = { top: "#4f6e72", side: "#2c4448" };
    slab(cut(17, 52, 4), -35, 0, 0, 0, 9, 0.96, steel, { panel: 0.8, fill: e.dark.top, z: high - 0.1 });
    both((m) => {
      const z = high + (m * Math.cos(pose.a) > 0 ? 0.05 : 0);
      slab(eight(5), -35, m * 17, 0, 9, 41, 1, e.dark, { z });
      for (let i = 0; i < 3; i++) slab(eight(10.5 - i), -35, m * 17, 0, 12 + i * 10, 18 + i * 10, 0.96, i < n ? full : empty, { panel: 0.6, fill: i < n ? "#c9fff2" : "#2c4448", z: z + 0.002 * (i + 1) });
      slab(eight(4.5), -35, m * 17, 0, 41, 46, 0.7, n > 2 ? full : e.lit, { z: z + 0.01 });
      slab(cut(32, 8, 2), 0, m * 37, 0, 1, 9, 1, steel);
      for (let i = 0; i < 3; i++) slab(cut(8, 10, 2), 10 - i * 10, m * 37, 0, 9, 14, 0.92, i < n ? full : empty, { on: 0.1 });
    });
    const c = Math.cos(pose.a), s = Math.sin(pose.a), top = (v) => [pose.x + (-35 * c - v * s) * SCALE, (pose.y + (-35 * s + v * c) * SCALE) * TILT - pose.up - 45 * SCALE];
    if (n > 2) bits.push({ z: high + 0.2, y: 0, draw: () => { const p = top(-17), q = top(17); glow(...p, 13, "#7fe8d2", 0.8); glow(...q, 13, "#7fe8d2", 0.8); arc(p, q, 1.5, calmMotion.matches ? 1 : Math.floor(time * 14), 1, 5); } });
  }

  // ---------- Domes of glass (level 165 of the Tanks) ----------
  // One round dome of glass on a ring that is bolted to the hull. New glass is smooth. The more it has taken, the more of its thick plates
  // have slid out of it and fallen off. Every other one (stays) float loose and light up: it is about to break, and then they fly away.
  // o: r, high, color, edge, thin and solid (how strong the color of smooth glass and of plates is), k (0 new to 1 about to break), burst (0 to 1 while its plates fly), inside (painted within)
  const clear = (h, alpha) => h + Math.round(255 * Math.min(1, alpha)).toString(16).padStart(2, "0");
  const DANGER = 0.7; // from here on it warns
  const plates = []; // two rows of eight and a lid. from: how much the dome has taken when this plate slides out
  for (let i = 0; i < 17; i++) { const row = i < 8 ? 0 : i < 16 ? 1 : 2; plates.push({ t: ((i % 8) + row * 0.5) * TAU / 8, w: TAU / 16, f0: [0.03, 0.62, 1.16][row], f1: [0.62, 1.16, Math.PI / 2][row], lid: row === 2, stays: row < 2 && i % 2 === row, from: row < 2 && i % 2 === row ? 0.6 : 0.05 + 0.05 * [1, 12, 5, 8, 3, 14, 7, 10, 16].indexOf(i) }); }
  function dome(o) {
    const { x, a, up } = pose, R = o.r * SCALE, H = o.high * SCALE, k = o.k, foot = -1 * SCALE, still = calmMotion.matches, u = o.burst ?? 0;
    const late = Math.max(0, (k - DANGER) / (1 - DANGER)), beat = late && !still ? 0.5 + 0.5 * Math.sin(time * 7) : 0;
    const cx = x, cy = pose.y * TILT - up - foot, tall = Math.hypot(TILT * R, H), gone = o.burst != null;
    const at = (n, f = 1) => [cx + n[0] * R * f, cy + n[1] * R * TILT * f - n[2] * H * f], seen = (n) => H * n[1] + TILT * R * n[2] > 0;
    const shape = () => { g.ellipse(cx, cy, R, tall, 0, Math.PI, TAU); g.ellipse(cx, cy, R, R * TILT, 0, 0, Math.PI); g.closePath(); };
    const ring = (from, to) => { // the ring of metal: its side, its top, a bright line
      for (const [dy, w, c] of [[5, 5, o.metal.side], [2.5, 5, o.metal.side], [0, 4.6, o.metal.top]]) { g.strokeStyle = dyed(c); g.lineWidth = w; g.lineCap = "butt"; g.beginPath(); g.ellipse(cx, cy + dy, R + 1, (R + 1) * TILT, 0, from, to); g.stroke(); }
      g.strokeStyle = mix(dyed(o.metal.top), "#ffffff", 0.55); g.lineWidth = 0.9; g.beginPath(); g.ellipse(cx, cy - 1.6, R + 1, (R + 1) * TILT, 0, from, to); g.stroke();
    };
    const dir = (t, f) => [Math.cos(t) * Math.cos(f), Math.sin(t) * Math.cos(f), Math.sin(f)];
    // The outline of a plate. gap: how much smaller than its place it is
    const outline = (q, gap) => { const p = [], w = q.w * (1 - gap), m = (q.f1 - q.f0) * gap * 0.5, lo = q.f0 + m, hi = q.f1 - m, t = q.t + a;
      if (q.lid) { for (let i = 0; i < 16; i++) p.push(dir(t + i * TAU / 16, lo)); return p; }
      for (let i = 0; i <= 4; i++) p.push(dir(t - w + w * i / 2, lo)); for (let i = 4; i >= 0; i--) p.push(dir(t - w + w * i / 2, hi)); return p; };
    const list = plates.map((q) => { const n = q.lid ? [0, 0, 1] : dir(q.t + a, (q.f0 + q.f1) / 2), v = Math.max(0, Math.min(1, (k - q.from) / 0.1)); return { q, n, front: seen(n), out: gone ? 1 : v * v * (3 - 2 * v), off: q.stays ? 0 : gone ? 1 : Math.max(0, Math.min(1, (k - q.from - 0.16) / 0.12)) }; });
    const plate = ({ q, n, out, off }) => {
      const u = Math.max(off, o.burst ?? 0); if (u >= 1) return; // falling off looks like flying away, only closer
      const lift = 0.07 * out + 0.05 * late * out * (1 + beat) + u * (gone && q.stays ? o.reach / o.r : 0.45) * 0.9, before = g.globalAlpha, c = at(n), d = at(n, 1 + lift), fall = 34 * u * u;
      const turn = u * 2.4 * (q.from > 0.36 ? 1 : -1), small = 1 - 0.35 * u, cos = Math.cos(turn) * small, sin = Math.sin(turn) * small;
      const top = outline(q, 0.14).map((v) => { const e = at(v), X = e[0] - c[0], Y = e[1] - c[1]; return [d[0] + X * cos - Y * sin, d[1] + X * sin + Y * cos + fall]; });
      // Light comes from the upper left, as on every block
      const light = 0.5 - 0.42 * n[0] - 0.2 * n[1] + 0.25 * n[2], face = mix(mix(o.color, "#0d1018", 0.3 * Math.max(0, 0.6 - light)), "#ffffff", Math.max(0, light - 0.45) * 0.35 + 0.28 * late * beat);
      g.globalAlpha = before * (1 - u * u) * out;
      // Only the thickness below the plate, so that one can see through it
      for (let i = 0; i < top.length; i++) { const A = top[i], B = top[(i + 1) % top.length]; if (B[0] < A[0]) poly([A, B, [B[0], B[1] + 3.2], [A[0], A[1] + 3.2]], mix(o.color, "#0d1018", 0.45)); }
      g.globalAlpha *= (o.solid ?? 0.5) + (o.solid ? 0.1 : 0.3) * late * beat; poly(top, face); g.globalAlpha = before * (1 - u * u) * out;
      line([...top, top[0]], o.edge, 1.1, 0.95); g.globalAlpha = before;
    };
    bits.push({ z: -3, y: 0, draw: () => {
      ring(Math.PI - 0.03, TAU + 0.03);
      const before = g.globalAlpha;
      if (!gone) { g.beginPath(); shape(); g.globalAlpha = before * 0.2 * (o.thin ?? 1) * (1 - late); g.fillStyle = dyed(o.color); g.fill(); g.globalAlpha = before; }
      for (const p of list) if (!p.front && p.out > 0) plate(p);
    } });
    bits.push({ z: 90, y: 0, draw: () => {
      const before = g.globalAlpha, thin = o.thin ?? 1, whole = list.filter((p) => p.out === 0).length / list.length;
      if (!gone) {
        o.inside?.(cx, cy, R * 0.96, H * 0.96);
        // The smooth glass that is left: open where a plate has slid out
        const open = list.filter((p) => p.front && p.out > 0).map((p) => outline(p.q, 0).map((v) => at(v)));
        g.save(); g.beginPath(); g.rect(cx - 2 * R, cy - 3 * R, 4 * R, 5 * R); for (const h of open) { h.forEach((p, i) => g[i ? "lineTo" : "moveTo"](p[0], p[1])); g.closePath(); } g.clip("evenodd");
        const l = g.createRadialGradient(cx - R * 0.14, cy - H * 0.42, R * 0.18, cx, cy - H * 0.18, R * 1.2);
        l.addColorStop(0, clear(o.color, 0.1 * thin)); l.addColorStop(0.6, clear(o.color, 0.26 * thin)); l.addColorStop(0.95, clear(o.color, 0.72 * thin)); l.addColorStop(1, clear(o.edge, 0.85));
        if (whole > 0) {
          g.beginPath(); shape(); g.fillStyle = l; g.fill(); g.strokeStyle = o.edge; g.lineWidth = 1.5; g.globalAlpha = before * 0.95 * Math.min(1, whole * 1.6); g.stroke();
          const patch = (t0, t1, f0, f1, alpha) => { const p = [], q = (t, f) => p.push(at(dir(t, f), 0.97)); for (let i = 0; i <= 8; i++) q(t0 + (t1 - t0) * i / 8, f0); for (let i = 8; i >= 0; i--) q(t0 + (t1 - t0) * i / 8, f1); g.globalAlpha = before * alpha; poly(p, "#ffffff"); };
          patch(2.5, 3.55, 0.62, 1.02, 0.5); patch(2.05, 2.36, 0.66, 0.98, 0.42); patch(0.35, 1.25, 0.1, 0.2, 0.3);
        }
        g.restore(); g.globalAlpha = before;
      }
      ring(0, Math.PI);
      for (const p of list.filter((p) => p.front && p.out > 0).sort((A, B) => at(A.n)[1] - at(B.n)[1])) plate(p);
    } });
  }
  const BRASS = { top: "#e0b060", side: "#7a5222" };
  // Every dome has a color of its own: dark red, gold, white and deep blue
  const magmaGlass = (k, burst) => dome({ r: 54, high: 50, k, burst, reach: 95, color: "#c4122f", edge: "#ff4a5a", metal: IRON });
  const forgeGlass = (k, burst) => dome({ r: 54, high: 50, k, burst, reach: 40, color: "#ffb400", edge: "#ffe07a", metal: BRASS });
  const iceGlass = (k, burst) => dome({ r: 58, high: 52, k, burst, reach: 45, color: "#d9f3ff", edge: "#ffffff", metal: { top: "#dfe9f2", side: "#8199ad" } });
  // Black and green for the two of Earth, violet and turquoise for the two of Air
  const obsidianGlass = (k, burst) => dome({ r: 58, high: 52, k, burst, reach: 40, thin: 2.3, solid: 0.82, color: "#0b0a10", edge: "#cfd3e2", metal: { top: "#565a68", side: "#2a2c36" } });
  const jadeGlass = (k, burst) => dome({ r: 58, high: 52, k, burst, reach: 40, color: "#159a4c", edge: "#6fe89a", metal: { top: "#a8968a", side: "#62544b" } });
  const stormGlass = (k, burst) => dome({ r: 58, high: 52, k, burst, reach: 60, color: "#7a2ff0", edge: "#c39bff", metal: { top: "#5b4a86", side: "#2c2347" } });
  const windGlass = (k, burst) => dome({ r: 58, high: 52, k, burst, reach: 110, color: "#12c9b4", edge: "#9ffcec", metal: { top: "#d8f5ee", side: "#7fb8ab" } });
  // Its plates follow the water that is missing. level: how much is left
  function tidalGlass(level, burst) {
    dome({ r: 58, high: 52, k: 1 - level, burst, reach: 45, thin: 0.5, color: "#1550e0", edge: "#5a9cff", metal: { top: "#3d5f9c", side: "#1c2f57" }, inside: (cx, cy, R, H) => {
      const f = Math.asin(Math.min(1, 0.06 + 0.8 * level)), w = Math.cos(f) * R, top = cy - Math.sin(f) * H, before = g.globalAlpha, sway = calmMotion.matches ? 0 : Math.sin(time * 2.6) * 0.03;
      g.beginPath(); g.ellipse(cx, cy, R, R * TILT, 0, 0, Math.PI);
      for (let i = 1; i <= 8; i++) { const q = f * i / 8; g.lineTo(cx - Math.cos(q) * R, cy - Math.sin(q) * H); }
      g.ellipse(cx, top, w, w * TILT, sway, Math.PI, TAU);
      for (let i = 7; i >= 0; i--) { const q = f * i / 8; g.lineTo(cx + Math.cos(q) * R, cy - Math.sin(q) * H); }
      g.globalAlpha = before * 0.58; g.fillStyle = "#1a6cf0"; g.fill();
      g.beginPath(); g.ellipse(cx, top, w, w * TILT, sway, 0, TAU); g.globalAlpha = before * 0.22; g.fillStyle = "#7fd0ff"; g.fill(); g.globalAlpha = before; g.strokeStyle = "#e4f6ff"; g.lineWidth = 1.7; g.stroke();
    } });
  }

  // What is shown follows the real glass a little later (glassShown, updateGlass in passives.js), so plates slide and never jump
  const GLASS_FLY = 0.6; // seconds in which the last plates fly away
  function glassParts(id, e) {
    const k = e.glassShown || 0, burst = e.glassGone ? Math.min(1, Math.max(0, time - (e.glassBroke ?? -9)) / GLASS_FLY) : undefined;
    if (id === "magma") magmaGlass(k, burst);
    if (id === "forge") forgeGlass(k, burst);
    if (id === "iceglass") iceGlass(k, burst);
    if (id === "tidal") tidalGlass(1 - k, burst);
    if (id === "obsidian") obsidianGlass(k, burst);
    if (id === "jade") jadeGlass(k, burst);
    if (id === "stormglass") stormGlass(k, burst);
    if (id === "windglass") windGlass(k, burst);
  }

  // ---------- The Snipers: one skill rebuilds the gun, the other the hull ----------
  const over = (n = 0) => (Math.sin(pose.a) < 0 ? 15 + n : 0.5 + n); // what stands at the back and is higher than the turret
  const aft = (n = 0) => (Math.sin(pose.a) < 0 ? 2.5 + n : 0.04 + n); // what is low at the back

  // ---------- Javelin ----------
  // Long Burn (gun): a heavy breech and a jacket of iron with five cells that light up one after another. k: the charge
  function longBurnParts(e, k) {
    const b = pose.back, cell = (i) => Math.max(0, Math.min(1, k * 5 - i));
    slab(cut(17, 27, 4), 15 - b, 0, 0, 11, 25, 0.92, IRON, { panel: 0.62, fill: mix("#8a2f16", HOT, k), z: guns(3) });
    slab(cut(42, 17, 3), 43 - b, 0, 0, 10.5, 20, 0.94, IRON, { z: guns(4) });
    for (let i = 0; i < 5; i++) slab(box(4.6, 12), 27 + i * 8 - b, 0, 0, 20, 23, 0.94, heated(e.dark, cell(i), "#fff3cf", "#ff7a34"), { z: guns(5) + i * 0.001 });
    slab(cut(9, 21, 3), 67 - b, 0, 0, 9.5, 23, 0.96, e.lit, { panel: 0.6, fill: mix("#8a2f16", HOT, k), z: guns(6) });
  }
  // Backblast (hull): three wide nozzles across the back, fed from a tank of fuel on each side. k: 1 while they fire
  function backblastParts(e, k) {
    const fire = { top: mix("#ff8a3a", "#fff3cf", k), side: mix("#e0561f", "#ffe39a", k) };
    slab(cut(17, 62, 5), -40, 0, 0, -1, 15, 0.95, IRON, { panel: 0.8, fill: e.dark.side, z: aft() });
    for (const v of [-20, 0, 20]) {
      slab(cut(15, 16, 3), -52, v, 0, 0, 14, 0.96, e.dark, { z: aft(Math.sin(pose.a) < 0 ? 0.03 : -0.02) });
      slab(box(4, 11), -60, v, 0, 2.5, 11.5, 1, fire, { z: aft(Math.sin(pose.a) < 0 ? 0.04 : -0.03) });
      slab(cut(9, 11, 2), -40, v, 0, 15, 17.5, 0.92, fire, { z: aft(0.05) });
    }
    both((m) => {
      slab(cut(36, 11, 4), -8, m * 29, 0, 0, 13, 0.92, e.lit, { panel: 0.66, fill: IRON.top });
      for (const u of [-16, 0]) slab(box(4, 11), u, m * 29, 0, 13, 15, 1, IRON, { on: 0.1 });
    });
  }

  // ---------- Harpoon ----------
  // Arbalest (gun): a crossbow of ice blocks. k: how far it is drawn beyond a full charge
  function arbalestParts(e, k) {
    const b = pose.back, u0 = 44 - b, tilt = 0.12 + 0.42 * k, tips = [], order = Math.sin(pose.a) > -0.1 ? 14.35 : pose.ring + 0.03;
    slab(cut(20, 17, 3), u0, 0, 0, 10, 21, 0.94, e.dark, { panel: 0.6, fill: e.lit.top, z: order + 0.06 });
    both((m) => {
      const near = m * Math.cos(pose.a) > 0 ? 0.02 : 0, a = m * tilt, b2 = m * (tilt + 0.16 + 0.3 * k);
      const p = [u0 - Math.sin(tilt) * 17, m * Math.cos(tilt) * 17], q = [p[0] - Math.sin(tilt) * 9 - Math.sin(Math.abs(b2)) * 10, p[1] + m * (Math.cos(tilt) * 9 + Math.cos(b2) * 10)];
      slab(cut(12, 24, 3), p[0], p[1], a, 11, 19, 0.92, e.lit, { z: order + near });
      slab(cut(9, 24, 3), q[0], q[1], b2, 11.5, 18.5, 0.92, FROSTY, { panel: 0.6, fill: "#ffffff", z: order + near + 0.01 });
      const t = [q[0] - Math.sin(Math.abs(b2)) * 12, q[1] + m * Math.cos(b2) * 12];
      slab(cut(8, 8, 2), t[0], t[1], b2, 10, 21, 0.9, RIM, { z: order + near + 0.02 });
      tips.push(t);
    });
    const latch = 33 - 17 * k - b;
    slab(cut(9, 13, 2), latch, 0, 0, 18, 24, 0.92, { top: mix("#8fd3ff", "#ffffff", k), side: mix("#4c97c9", "#9ad6fb", k) }, { z: order + 0.08 });
    const c = Math.cos(pose.a), s = Math.sin(pose.a), at = ([u, v]) => [pose.x + (u * c - v * s) * SCALE, (pose.y + (u * s + v * c) * SCALE) * TILT - pose.up - 20 * SCALE];
    bits.push({ z: order + 0.07, y: 0, draw: () => line([at(tips[0]), at([latch, 0]), at(tips[1])], dyed("#eaf8ff"), 1.7, 0.95) });
  }
  // Spear Rack (hull): a spare spear in a cradle on each side. left, right: 0 gone, 1 there
  function rackParts(e, left, right) {
    both((m) => {
      const n = m > 0 ? right : left;
      slab(cut(52, 13, 3), -6, m * 32, 0, 0, 7, 0.96, steel, { panel: 0.74, fill: "#1b3a5a" });
      if (n > 0.02) {
        const u = -4 - 26 * (1 - n);
        slab([[36, 0], [21, 5.5], [-24, 4], [-24, -4], [21, -5.5]].map(([p, q]) => [p * (0.4 + 0.6 * n), q]), u, m * 32, 0, 8, 15, 0.86, ice, { panel: 0.6, fill: "#ffffff", on: 0.12 });
      }
      for (const u of [10, -20]) both((o) => slab(box(6, 3), u, m * 32 + o * 7, 0, 5, 15, 1, e.dark, { on: 0.1 + (o * Math.cos(pose.a) > 0 ? 0.05 : 0) }));
      slab(cut(9, 15, 3), -32, m * 32, 0, 0, 15, 0.92, e.lit, { panel: 0.55, fill: n > 0.5 ? "#ffffff" : "#1b3a5a", on: 0.1 });
    });
  }

  // ---------- Spire ----------
  // Triple Needle (gun): two short barrels of stone on a yoke beside the long one. k: the charge
  function tripleParts(e, k) {
    const b = pose.back, order = Math.sin(pose.a) > -0.1 ? 14.35 : pose.ring + 0.03, cap = heated(GOLD, 0.7 * k, "#ffffff", "#e0a660");
    slab(cut(15, 46, 4), 17 - b, 0, 0, 10, 21, 0.94, e.dark, { panel: 0.7, fill: e.lit.top, z: order });
    both((m) => {
      const n = 0.01 + (m * Math.cos(pose.a) > 0 ? 0.04 : -0.02);
      slab(cut(30, 10, 3), 34 - b, m * 15, 0, 10.5, 20, 0.94, e.lit, { z: order + n });
      slab(cut(8, 13, 3), 49 - b, m * 15, 0, 9.5, 21.5, 0.95, cap, { panel: 0.5, fill: "#3a312c", z: order + n + 0.01 });
    });
  }
  // Standing Stone (hull): the obelisk itself stands in a socket at the back. k: 1 there, 0 out in the arena
  function standingParts(e, k) {
    const h = 27 * k;
    slab(cut(30, 38, 6), -36, 0, 0, -3, 8, 0.94, e.dark, { z: aft() });
    slab(cut(24, 27, 5), -36, 0, 0, 8, 11, 0.96, GOLD, { panel: 0.74, fill: "#241d19", z: aft(0.02) });
    if (k > 0.03) {
      slab(box(18, 18), -36, 0, TAU / 8, 10, 10 + h, 0.72, e.lit, { z: over() });
      slab(box(16, 16), -36, 0, TAU / 8, 10 + h, 13 + h, 0.95, GOLD, { z: over(0.01) });
      slab(box(13, 13), -36, 0, TAU / 8, 13 + h, 13 + h + 12 * k, 0.06, GOLD, { z: over(0.02) });
    }
    both((m) => { slab(cut(30, 11, 3), 0, m * 32, 0, -3, 9, 0.92, e.dark); slab(cut(20, 6, 2), 0, m * 32, 0, 9, 11.5, 0.9, GOLD, { on: 0.1 }); });
  }

  // ---------- Arrow ----------
  // Afterglow (gun): a cut block of glass between the ends of the rails keeps the light. k: 1 while the line hangs in the air
  function afterglowParts(e, k) {
    const b = pose.back, order = Math.sin(pose.a) > -0.1 ? 14.35 : pose.ring + 0.03, glass = { top: mix("#8fe0d0", "#ffffff", k), side: mix("#3f9c8c", "#9fe8d6", k) };
    slab(cut(24, 25, 4), 13 - b, 0, 0, 10.5, 23, 0.94, e.dark, { panel: 0.74, fill: "#1f3f3d", z: order });
    for (const u of [6, 13, 20]) slab(box(4, 15), u - b, 0, 0, 23, 25, 1, glass, { z: order + 0.02 });
    both((m) => slab(cut(26, 6, 2), 60 - b, m * 12, 0, 11, 20, 0.95, e.lit, { z: order + (m * Math.cos(pose.a) > 0 ? 0.06 : 0.01) }));
    slab([[19, 0], [3, 11], [-13, 6], [-13, -6], [3, -11]], 63 - b, 0, 0, 9, 25, 0.72, glass, { panel: 0.55, fill: "#ffffff", z: order + 0.04 });
    if (k > 0.05) { const x = pose.x + Math.cos(pose.a) * 63 * SCALE, y = pose.y + Math.sin(pose.a) * 63 * SCALE; bits.push({ z: order + 0.03, y: 0, draw: () => glow(x, Y(y, pose.up + 14), 30, "#9fe8d6", 0.8 * k) }); }
  }
  // Jump Jets (hull): four thrusters at the corners. right, left: how strongly each side blows
  function jumpParts(e, right, left) {
    both((m) => {
      const k = m > 0 ? right : left, lit = { top: mix("#4f8f86", "#ffffff", k), side: mix("#2c5a55", "#9fe8d6", k) };
      slab(box(44, 5), -8, m * 25, 0, 1, 7, 1, steel);
      for (const [u, l, h] of [[17, 18, 12], [-32, 20, 14]]) {
        slab(cut(l, 15, 4), u, m * 29, 0, -2, h, 0.92, e.lit);
        slab(cut(l - 7, 8, 2), u, m * 29, 0, h, h + 2, 0.92, lit, { on: 0.1 });
        slab(cut(l - 5, 6, 1.5), u, m * 38, 0, 1, h - 3, 0.94, lit, { on: m * Math.cos(pose.a) > 0 ? 0.05 : -0.05 });
      }
    });
  }
  // Each part with what it shows right now (passives.js). In the skill tree `sway` moves it up and down
  function sniperParts(e, tank) {
    const id = skillOf(tank), [k, k2] = tank.sway === undefined ? sniperState(id, tank) : [tank.sway, 1 - tank.sway];
    if (id === "longburn") longBurnParts(e, k);
    if (id === "backblast") backblastParts(e, k);
    if (id === "arbalest") arbalestParts(e, k);
    if (id === "rack") rackParts(e, k, k2);
    if (id === "triple") tripleParts(e, k);
    if (id === "standing") standingParts(e, k);
    if (id === "afterglow") afterglowParts(e, k);
    if (id === "jump") jumpParts(e, k, k2);
  }

  // ---------- The Shotguns: one skill rebuilds the gun, the other the hull ----------
  const gunOrder = () => (Math.sin(pose.a) > -0.1 ? 14.35 : pose.ring + 0.03);
  const nearer = (m, d = 0.03) => (m * Math.cos(pose.a) > 0 ? d : 0);
  // Fusion (gun): a crucible on top, from which hot metal runs into one wide mouth. k: the charge
  function fusionParts(e, k) {
    const b = pose.back, o = gunOrder(), hot = mix("#8a2f16", HOT, k);
    slab(cut(17, 46, 4), 17 - b, 0, 0, 10, 21, 0.95, IRON, { z: o });
    for (const v of [-13, 0, 13]) slab(box(17, 6), 27 - b, v, 0, 20, 22.5, 1, heated(e.dark, 0.15 + 0.85 * k, "#fff3cf", "#ff7a34"), { z: o + 0.02 });
    slab(cut(12, 50, 4), 39 - b, 0, 0, 8.5, 23, 0.95, e.lit, { panel: 0.7, fill: hot, z: o + (Math.sin(pose.a) > -0.1 ? 0.04 : -0.01) });
    slab(cut(17, 26, 5), 13 - b, 0, 0, 21, 31, 1.08, IRON, { panel: 0.72, fill: mix("#c2441c", "#fff3cf", k), z: o + 0.05 });
  }
  // Reactive Plates (hull): four thick plates that stand away from the hull. there: [front, right, back, left], 1 there, 0 gone
  function reactiveParts(e, there) {
    const plateOf = (n, u, v, along, z) => {
      const side = along ? [44, 10] : [10, 40], at = (i) => (along ? [u + i * 13, v] : [u, v + i * 12]);
      slab(cut(along ? 28 : 12, along ? 12 : 26, 2), along ? u : u - Math.sign(u) * 7, along ? v - Math.sign(v) * 7 : v, 0, 1, 7, 1, steel, { z: z - 0.03 });
      if (n < 0.05) return;
      slab(cut(...side, 3), u, v, 0, -3, -3 + 17 * n, 0.93, { top: "#8d5546", side: "#6b3d31" }, { panel: 0.72, fill: e.dark.top, z });
      if (n > 0.6) for (const i of [-1, 0, 1]) slab(cut(along ? 10 : 7, along ? 7 : 9, 1.5), ...at(i), 0, 14, 18, 0.92, e.lit, { panel: 0.55, fill: HOT, z: z + 0.02 });
    };
    plateOf(there[0], 39, 0, false, ahead() + 0.5);
    plateOf(there[2], -38, 0, false, aft());
    for (const m of [1, -1]) plateOf(there[m > 0 ? 1 : 3], 0, m * 43, true, m * Math.cos(pose.a) > -0.05 ? 14.9 : 0.02);
  }
  // Undertow (gun): three blocks of ice on rails above the barrels slam back when it pulls. k: 0 in front, 1 at the back
  function undertowParts(e, k) {
    const b = pose.back, o = gunOrder();
    slab(cut(38, 48, 5), 18 - b, 0, 0, 10, 20.5, 0.96, e.dark, { panel: 0.84, fill: "#1b3a5a", z: o });
    for (const v of [-15, 0, 15]) {
      slab(box(33, 3), 18 - b, v, 0, 20.5, 22, 1, steel, { z: o + 0.02 });
      slab(cut(12, 12, 2.5), 29 - 22 * k - b, v, 0, 21, 31, 0.86, FROSTY, { panel: 0.6, fill: "#ffffff", z: o + 0.05 + (Math.cos(pose.a) > 0 ? 1 : -1) * v * 0.0005 });
    }
    slab(cut(7, 52, 3), 39 - b, 0, 0, 8.5, 23.5, 0.95, e.lit, { panel: 0.6, fill: "#ffffff", z: o + (Math.sin(pose.a) > -0.1 ? 0.07 : -0.01) });
  }
  // Ice Ram (hull): a heavy bow of ice on two pistons in front of the plough. k: 1 ready, 0 used
  function ploughParts(e, k) {
    const z = ahead() + 0.2, out = 4 * k, cap = { top: mix("#6f93b0", "#ffffff", k), side: mix("#3a5f80", "#a9dcff", k) };
    both((m) => {
      slab(box(40, 8), 20 + out / 2, m * 33, 0, 0, 7, 1, steel, { z: m * Math.cos(pose.a) > -0.05 ? 10.4 : z - 0.05 });
      slab(cut(18, 13, 3), 0, m * 34, 0, -2, 12, 0.92, e.dark, { panel: 0.6, fill: cap.top });
    });
    slab([[22, -5], [22, 5], [2, 40], [-9, 42], [-4, 14], [-4, -14], [-9, -42], [2, -40]], 38 + out, 0, 0, -6, 13, 0.92, e.lit, { z: z + 0.1 });
    slab([[17, -4], [17, 4], [0, 34], [-6, 35], [-2, 12], [-2, -12], [-6, -35], [0, -34]], 38 + out, 0, 0, 13, 18, 0.9, cap, { z: z + 0.12 });
  }
  // Slug (gun): one great barrel around all three, with a press on top that squeezes the stones together. k: the charge
  function slugParts(e, k) {
    const b = pose.back, o = gunOrder();
    slab(cut(44, 36, 5), 24 - b, 0, 0, 8, 23, 0.95, e.lit, { panel: 0.82, fill: "#3a312c", z: o });
    slab(cut(13, 21, 3), 11 + 13 * k - b, 0, 0, 21, 29, 0.92, e.dark, { panel: 0.6, fill: GOLD.top, z: o + 0.03 });
    both((m) => slab(box(36, 5), 23 - b, m * 15, 0, 22, 25, 1, e.dark, { z: o + 0.02 + nearer(m) }));
    slab(cut(12, 43, 5), 47 - b, 0, 0, 6.5, 25, 0.96, heated(GOLD, 0.6 * k, "#ffffff", "#e0a660"), { panel: 0.68, fill: "#3a312c", z: o + (Math.sin(pose.a) > -0.1 ? 0.07 : -0.02) });
  }
  // Rubble Armor (hull): trays around the back half which fill with blocks of stone. n: how many are there, 0 to 4
  function rubbleParts(e, n) {
    [[-13, 35], [-13, -35], [-38, 13], [-38, -13]].forEach(([u, v], i) => {
      const k = Math.max(0, Math.min(1, n - i)), side = Math.abs(v) > 20, z = side ? (v * Math.cos(pose.a) > 0 ? 10.4 : 0.3) : aft(0.05 + (v * Math.cos(pose.a) > 0 ? 0.03 : 0));
      slab(cut(25, 22, 4), u, v, 0, -3, 4, 0.96, e.dark, { panel: 0.78, fill: "#241d19", z });
      if (k < 0.05) return;
      slab(cut(21 * k, 19 * k, 5 * k), u, v, 0.12 * (i % 2 ? 1 : -1), 4, 4 + 10 * k, 0.9, e.lit, { panel: 0.62, z: z + 0.01 });
      slab(cut(11 * k, 10 * k, 2), u, v, 0.12 * (i % 2 ? 1 : -1), 4 + 10 * k, 4 + 12.5 * k, 0.9, GOLD, { z: z + 0.02 });
    });
  }
  // Live Wire (gun): two long prongs with a coil each. k: 1 while the wire holds
  function wireParts(e, k) {
    const b = pose.back, o = gunOrder(), lit = { top: mix("#8fc9bd", "#ffffff", k), side: mix("#4a8c80", "#9fe8d6", k) }, tips = [];
    slab(cut(16, 58, 4), 12 - b, 0, 0, 10, 20, 0.95, e.dark, { z: o - 0.01 });
    both((m) => {
      const z = o + 0.01 + nearer(m, 0.06), v = m * 24;
      slab(box(44, 7), 29 - b, v, 0, 11, 17, 1, steel, { z });
      for (const u of [18, 28, 38]) slab(cut(6, 15, 3), u - b, v, 0, 8.5, 21, 0.96, u === 18 ? e.lit : lit, { z: z + 0.01 });
      slab(cut(13, 13, 3), 54 - b, v, 0, 8, 22, 0.94, lit, { panel: 0.55, fill: "#ffffff", z: z + 0.02 });
      tips.push([54 - b, m * 18]);
    });
    if (k < 0.05) return;
    const c = Math.cos(pose.a), s = Math.sin(pose.a), at = ([u, v]) => [pose.x + (u * c - v * s) * SCALE, (pose.y + (u * s + v * c) * SCALE) * TILT - pose.up - 17 * SCALE];
    bits.push({ z: o + 0.1, y: 0, draw: () => { const p = at(tips[0]), q = at(tips[1]); glow((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, 24, "#7fe8d2", 0.7 * k); arc(p, q, 1.8, calmMotion.matches ? 1 : Math.floor(time * 14), k, 5); } });
  }
  // Tailwind (hull): a third great fan behind, between two upright rudders. n: how many of the three cells on each side are lit
  function tailParts(e, n) {
    const back = Math.sin(pose.a) < 0 ? 2.5 : 0.04, t = calmMotion.matches ? 0 : time;
    slab(box(26, 14), -30, 0, 0, 0, 6, 1, e.dark, { z: back });
    slab(eight(23), -50, 0, 0, -1, 6, 0.98, e.dark, { z: back + 0.01 });
    slab(eight(21.5), -50, 0, 0, 6, 10, 0.96, e.lit, { panel: 0.8, fill: HOLE, z: back + 0.02 });
    for (let i = 0; i < 3; i++) { const q = t * (5 + 4 * n) + i * TAU / 3; slab(box(16, 4), -50 + Math.cos(q) * 8, Math.sin(q) * 8, q, 10, 11.4, 1, e.bright, { z: back + 0.03 }); }
    slab(eight(5), -50, 0, 0, 10, 13, 0.9, steel, { z: back + 0.04 });
    both((m) => {
      const z = back + (m * Math.cos(pose.a) > 0 ? 0.06 : 0.005);
      slab(cut(34, 6, 2), -50, m * 24, 0, 0, 24, 0.9, e.lit, { z });
      for (let i = 0; i < 3; i++) { const lit = i < n - 0.02; slab(box(8, 7), -39 - i * 11, m * 24, 0, 22, 27, 0.94, lit ? { top: "#ffffff", side: "#6fe8d2" } : { top: "#4f6e72", side: "#2c4448" }, { z: z + 0.002 }); }
    });
  }
  function shotgunParts(e, tank) {
    const id = skillOf(tank), n = tank.sway, k = n === undefined ? shotgunState(id, tank) : n;
    if (id === "fusion") fusionParts(e, k);
    if (id === "reactive") reactiveParts(e, n === undefined ? k : [n, 1, 1, 1 - n]);
    if (id === "undertow") undertowParts(e, k);
    if (id === "plough") ploughParts(e, k);
    if (id === "slug") slugParts(e, k);
    if (id === "rubble") rubbleParts(e, n === undefined ? k : 4 * k);
    if (id === "wire") wireParts(e, k);
    if (id === "tail") tailParts(e, n === undefined ? k : 3 * k);
  }

  // One hull for each class in each element. e: its colors, t: the time, for what turns by itself, tip: the color of the muzzle
  const hulls = [
    (el, e, t, tip) => {
      if (el === 0) { // Ember: tracks under two layers of plates, two hot exhausts
        tracks(22, 56, 13);
        both((m) => {
          slab(sided([[27, -5], [17, 8], [-20, 8], [-26, -5]], m), 0, m * 22, 0, 11, 15, 0.94, e.lit);
          slab(sided([[15, -3], [9, 4], [-14, 4], [-18, -3]], m), -1, m * 22, 0, 15, 17, 0.92, e.bright, { panel: 0.6, fill: HOT, on: 0.1 });
          slab(cut(14, 9, 2), -29, m * 8, 0, 2, 13, 0.92, e.dark, { panel: 0.6, fill: HOT });
        });
      }
      if (el === 1) both((m) => { // Tide: two floats with a fin of ice each
        slab([[36, 0], [25, 9], [-22, 9], [-29, 3], [-29, -3], [-22, -9], [25, -9]], 0, m * 24, 0, -3, 10, 0.88, e.lit);
        slab([[20, 0], [13, 5], [-18, 5], [-18, -5], [13, -5]], -2, m * 24, 0, 10, 13, 0.88, e.bright, { panel: 0.6, fill: e.lit.side, on: 0.1 });
        slab(cut(10, 9, 2), -27, m * 24, 0, 0, 14, 0.9, e.dark, { panel: 0.55, fill: e.bright.top });
      });
      if (el === 2) both((m) => { for (let i = 0; i < 3; i++) { const h = [12, 15, 12][i] + Math.sin(t * 2 + i + m); slab(cut(18, 18, 4), 20 - i * 20, m * 25, 0, -3, h, 0.9, i === 1 ? e.lit : e.dark); slab(cut(11, 11, 2), 20 - i * 20, m * 25, 0, h, h + 2.5, 0.86, i === 1 ? e.bright : e.lit, { on: 0.1 }); } }); // Monolith: six stones, two of gold
      if (el === 3) both((m) => { slab(box(38, 6), 0, m * 21, 0, 0, 6, 1, e.dark); for (const u of [20, -20]) { slab(eight(14), u, m * 24, 0, 0, 8, 0.96, e.lit, { panel: 0.74, fill: HOLE, on: 0.1 }); fan(u, m * 24, 8.4, 9.5, t * 7 * m + u, e.bright); } }); // Zephyr: four fans on two beams
      deck(cut(46, el === 2 ? 34 : 32, 6), 12, 23, 22);
      turret(-2, 27, 27, 12, 12);
      barrel(24, 26, 10, 14, 8, tip);
      if (hasSkill(pose.e, "bedrock")) bedrockParts(e, pose.e.rock || 0);
      if (hasSkill(pose.e, "aftershock")) aftershockParts(e, hammerOf(pose.e));
      if (hasSkill(pose.e, "slip")) slipParts(e, pose.e.gust || 0);
      if (hasSkill(pose.e, "coil")) coilParts(e, pose.e.rings || 0);
      if (hasSkill(pose.e, "cryo")) cryoParts(e, cryoFull(pose.e));
      if (hasSkill(pose.e, "lock")) lockParts(e, 0.7 + 0.3 * (pose.e.jet || 0));
      if (hasSkill(pose.e, "ashen")) ashenParts(e, Math.max(0, 1 - (time - (pose.e.ashAt ?? -9)) / 0.7));
      if (hasSkill(pose.e, "kiln")) kilnParts(e, pose.e.kiln || 0);
    },
    (el, e, t, tip) => {
      if (el === 0) { // Caldera: four furnaces in rings of iron, joined by hot pipes
        tracks(27, 64, 14, 12);
        both((m) => slab(box(30, 6), 0, m * 26, 0, 11, 17, 1, e.dark, { panel: 0.6, fill: HOT }));
        for (const u of [-22, 22]) both((m) => { slab(cut(21, 21, 5), u, m * 26, 0, 12, 18, 0.94, e.dark); slab(cut(18, 18, 5), u, m * 26, 0, 18, 25, 0.86, e.lit, { panel: 0.62, fill: HOT, on: 0.1 }); });
      }
      if (el === 1) { // Dreadnought: a wall of armor at the front, in two layers
        tracks(27, 60, 13, 11);
        slab([[12, -40], [12, 40], [3, 47], [-8, 41], [-2, 30], [-2, -30], [-8, -41], [3, -47]], 27, 0, 0, -3, 15, 0.95, e.lit, { z: ahead() });
        slab([[7, -36], [7, 36], [2, 40], [-3, 34], [-3, -34], [2, -40]], 27, 0, 0, 15, 20, 0.92, e.bright, { z: ahead() + 0.05 });
        both((m) => slab(cut(38, 13, 3), -12, m * 28, 0, 11, 17, 0.9, e.lit, { panel: 0.6, fill: e.bright.top }));
      }
      if (el === 2) both((m) => { // Citadel: four towers with golden caps, walls between them
        slab(box(30, 13), 0, m * 27, 0, -3, 13, 0.96, e.dark);
        slab(box(20, 7), 0, m * 27, 0, 13, 16, 0.92, e.lit, { on: 0.05 });
        for (const u of [-25, 25]) { slab(cut(24, 24, 4), u, m * 26, 0, -4, 17, 0.9, e.lit); slab(cut(25, 25, 4), u, m * 26, 0, 17, 21, 0.96, e.dark, { on: 0.1 }); slab(cut(15, 15, 3), u, m * 26, 0, 21, 25, 0.84, e.bright, { on: 0.2 }); }
      });
      if (el === 3) for (let i = 0; i < 8; i++) { // Cyclone: a ring of blades that turns, every second one with a bright edge
        const q = (i + 0.5) * TAU / 8 + t * 0.5, x = Math.cos(q), y = Math.sin(q);
        slab([[7, -15], [7, 15], [-5, 12], [-5, -12]], x * 42, y * 42, q, 0, 11, 0.94, i % 2 ? e.dark : e.lit);
        slab(box(4, i % 2 ? 14 : 24), x * 42.5, y * 42.5, q, 11, 14, 0.94, i % 2 ? e.lit : e.bright, { on: 0.1 });
      }
      deck(cut(52, el === 3 ? 44 : 42, 8), 14, 26, 28);
      turret(-3, 34, 34, 14, 13);
      barrel(28, 26, 17, 15, 11, tip, 0, 0, 5);
      const glass = glassOf(pose.e);
      if (glass) glassParts(glass, pose.e);
    },
    (el, e, t, tip) => {
      if (el === 0) { // Javelin: a large exhaust, two rings of heat on the barrel
        tracks(17, 52, 10, 10, -10);
        both((m) => { slab(sided([[22, -4], [-16, 7], [-24, 7], [-24, -4]], m), -14, m * 17, 0, 10, 15, 0.94, e.lit); slab(box(12, 5), -28, m * 18, 0, 15, 17, 1, e.bright, { panel: 0.6, fill: HOT, on: 0.1 }); });
        slab(cut(13, 17, 3), -41, 0, 0, 1, 13, 0.92, e.dark, { panel: 0.64, fill: HOT });
      }
      if (el === 1) both((m) => { slab([[36, 0], [20, 7], [-24, 7], [-30, 0], [-24, -7], [20, -7]], -8, m * 18, 0, -3, 9, 0.9, e.lit); slab([[18, 0], [10, 3.5], [-18, 3.5], [-18, -3.5], [10, -3.5]], -8, m * 18, 0, 9, 12, 0.9, e.bright, { on: 0.1 }); }); // Harpoon: slim floats, a spear of ice
      if (el === 2) both((m) => { for (const [u, h, p, q] of [[8, 9, e.lit, e.bright], [-20, 13, e.dark, e.lit]]) { slab(cut(26, 15, 4), u, m * 20, 0, -4, h, 0.9, p); slab(cut(15, 8, 2), u, m * 20, 0, h, h + 3, 0.88, q, { on: 0.1 }); } }); // Spire: heavy stone
      if (el === 3) both((m) => { slab(sided([[20, 0], [6, 0], [-22, 26], [-15, 30], [-3, 26]], m), -4, m * 10, 0, 1, 6, 0.96, e.lit); slab(sided([[10, 3], [5, 3], [-14, 20], [-10, 22], [-4, 20]], m), -4, m * 10, 0, 6, 8, 0.96, e.bright, { on: 0.1 }); slab(eight(8.5), -36, m * 9, 0, 1, 12, 0.9, e.dark, { panel: 0.64, fill: e.bright.top }); }); // Arrow: swept plates
      deck([[24, -7], [24, 7], [12, 13], [-32, 13], [-36, 9], [-36, -9], [-32, -13], [12, -13]], 11, 24, 12);
      turret(-12, 28, 20, 11, 11);
      sniperParts(e, pose.e);
      const b = pose.back;
      if (el === 3) { both((m) => slab(box(58, 4), 30 - b, m * 4.5, 0, 13, 19, 1, tip, { z: guns(0) })); for (const [u, l, w] of [[8, 8, 14], [24, 4, 12], [40, 5, 13]]) slab(box(l, w), u - b, 0, 0, 12.5, 20, 1, pose.deck.barrel || steel, { z: guns(1) }); return; }
      barrel(27, 54, 6, 13, 6, tip, 0, 0, 6);
      if (el === 0) for (const u of [22, 30, 38]) slab(box(4, 11), u - b, 0, 0, 12, 20, 1, tip, { z: guns(3) });
      if (el === 1) slab([[15, 0], [-3, 5], [-3, -5]], 62 - b, 0, 0, 13, 19, 1, ice, { z: guns(3) });
      if (el === 2) { slab(cut(17, 13, 2), 24 - b, 0, 0, 11.5, 20, 0.92, e.lit, { z: guns(3) }); slab(box(5, 14), 37 - b, 0, 0, 12, 20, 0.96, e.bright, { z: guns(3) }); }
    },
    (el, e, t, tip) => {
      if (el === 0) { // Scorcher: hot grates over the tracks
        tracks(24, 52, 13, 11, -3);
        both((m) => { slab(sided([[18, -7], [9, 10], [-20, 10], [-20, -7]], m), 4, m * 25, 0, 11, 16, 0.92, e.lit); for (const u of [-9, -1, 7]) slab(box(4, 11), 4 + u, m * 26, 0, 16, 18, 1, { top: HOT, side: e.bright.side }, { on: 0.1 }); });
      }
      if (el === 1) { // Breaker: a wide plough on two arms
        tracks(23, 46, 12, 10, -6);
        both((m) => slab(box(20, 6), 18, m * 20, 0, 1, 8, 1, steel));
        slab([[3, -36], [13, -15], [13, 15], [3, 36], [-6, 36], [-2, 13], [-2, -13], [-6, -36]], 29, 0, 0, -4, 10, 0.97, e.lit, { z: ahead() });
        slab([[2, -32], [9, -13], [9, 13], [2, 32], [-3, 32], [2, 12], [2, -12], [-3, -32]], 29, 0, 0, 10, 14, 0.95, e.bright, { z: ahead() + 0.05 });
        both((m) => slab(cut(22, 12, 3), -12, m * 24, 0, 10, 14, 0.9, e.lit, { panel: 0.6, fill: e.bright.top }));
      }
      if (el === 2) { // Crusher: two huge blocks bound in gold
        tracks(23, 40, 12, 10, -10);
        both((m) => { slab(cut(27, 23, 5), 22, m * 28, 0, -4, 8, 0.94, e.dark); slab(cut(27, 23, 5), 22, m * 28, 0, 8, 11, 1, e.bright, { on: 0.1 }); slab(cut(25, 21, 5), 22, m * 28, 0, 11, 20, 0.86, e.lit, { panel: 0.6, on: 0.2 }); });
      }
      if (el === 3) both((m) => { slab(box(10, 22), 0, m * 20, 0, 0, 6, 1, e.dark); slab(eight(21), 0, m * 30, 0, 0, 6, 0.98, e.dark); slab(eight(20), 0, m * 30, 0, 6, 10, 0.96, e.lit, { panel: 0.8, fill: HOLE, on: 0.1 }); fan(0, m * 30, 10.4, 15, t * 6 * m, e.bright); }); // Squall: two very large fans
      deck([[20, -17], [20, 17], [14, 20], [-20, 15], [-24, 10], [-24, -10], [-20, -15], [14, -20]], 12, 20, 28);
      turret(-3, 22, 34, 12, 11);
      shotgunParts(e, pose.e);
      for (const k of [-1, 0, 1]) barrel(18 - Math.abs(k), 18, 8, 13, 7, tip, k * 11, k * 0.12, 2);
    },
  ];
  const TIPS = [[43, 18], [47, 20], [62, 16], [33, 16]].map((t) => t.map((v) => v * SCALE)); // of each class: how far its muzzle is from the middle, and how high
  const LONGER = { fusion: 45, undertow: 42, slug: 53, wire: 61 }; // skills that make the gun longer
  const tipOf = (e) => (LONGER[skillOf(e)] * SCALE || TIPS[e.cls][0]);

  // act: 0 to 1, how much it is attacking: the muzzle glows
  function hull(e, x, y, a, up, act, colors) {
    const own = paints[e.ship], late = time - (e.castAt ?? -9), back = late < 0.3 ? [4, 6, 8, 4][e.cls] * (1 - late / 0.3) ** 2 : 0;
    pose = { x, y, a, up, back, own, e, deck: colors, roof: colors.turret && colors.turret.top !== colors.top ? colors.turret.top : mix(colors.side, "#000000", 0.25), stamp: stampOf(colors) };
    bits = [];
    const lit = act > 0.05 ? { top: mix(own.lit.top, own.core, act * 0.8), side: mix(own.lit.side, own.glow, act * 0.8) } : own.lit;
    hulls[e.cls](e.ship, own, calmMotion.matches ? 0 : time, lit);
    for (const b of bits.sort((p, q) => p.z - q.z || p.y - q.y)) b.draw();
    if (act > 0.05) { const far = tipOf(e), high = TIPS[e.cls][1]; glow(x + Math.cos(a) * far, Y(y + Math.sin(a) * far, up + high), 14 + act * 18, own.glow, 0.7 * act); }
  }

  function paint(e, colors) {
    g = ctx;
    const x = e.x + (e.kx || 0), y = e.y + (e.ky || 0), up = levitate(e), a = e.angle || 0, act = e.act || 0;
    if (e.halo) halo(e.ship, x, y, 1, 1, colors.circle);
    ctx.fillStyle = "rgba(0, 0, 0, 0.32)";
    ctx.beginPath(); ctx.ellipse(x + 6, Y(y) + 7, 31, 24 * TILT, 0, 0, TAU); ctx.fill();
    tint = coldTints(e, 0.45, 0.4);
    if (aflame(e)) tint.push([HOT_TINT, 0.25]);
    if (e.flash > 0.06) tint.push([FLASH_TINT, Math.min(1, e.flash) * 0.6]);
    if (e.halo) giftArt.model(e, false);
    g = ctx;
    paintShards(e, x, y - 6, 17, true);
    paintFrost(e, x, y, true);
    hull(e, x, y, a, up, act, colors);
    paintShards(e, x, y - 6, 17, false);
    paintBurning(e, x, y, 21);
    paintFrost(e, x, y, false);
    if (casedNow(e)) shell(x, y, a, Math.min(1, (time - e.casedAt) * 8));
    if (e.halo) giftArt.model(e, true);
  }
  // Encased: one clear block of ice around the whole tank, with lumps at its corners. k: 0 to 1, how far it has grown
  function shell(x, y, a, k) {
    const before = g.globalAlpha, c = Math.cos(a), s = Math.sin(a), at = [[30, 28, 12], [30, -28, 9], [-34, 28, 8], [-34, -28, 13], [0, 32, 7], [-4, -32, 9]].map(([u, v, h]) => [x + u * c - v * s, y + u * s + v * c, h]);
    const lumps = (front) => { for (const [px, py, h] of at) if (py > y === front) solid(cut(16, 14, 4), px, py, a + 0.3, 0, h * k, 0.78, { top: "#ffffff", side: "#8fcdf5" }, { panel: 0.6, fill: "#d5f0ff", flat: true }); };
    tint = [];
    glow(x, Y(y, 10), 66, "#4fb4ff", 0.5 * k);
    lumps(false);
    g.globalAlpha = before * 0.42;
    solid(cut(74, 64, 9), x, y, a, 0, 36 * k, 0.95, { top: "#d5f0ff", side: "#4c97d9" }, { panel: 0.78, fill: "#8fd3ff", flat: true });
    g.globalAlpha = before;
    const pts = cut(74 * 0.95, 64 * 0.95, 9 * 0.95).map(([u, v]) => [x + u * c - v * s, Y(y + u * s + v * c, 36 * k)]);
    line([...pts, pts[0]], "#ffffff", 1.6, 0.9);
    lumps(true);
  }
  // Where the front of the gun is on the floor, and how high
  const mouth = (e, far = tipOf(e)) => [e.x + Math.cos(e.angle) * far, e.y + Math.sin(e.angle) * far, UP + TIPS[e.cls][1]];

  // ---------- Blocks: what every attack is made of ----------
  // Flat colors, a bright top and darker sides, as everything in the arena. Nothing here is round or blurred
  const block = (out, x, y, a, z0, z1, p, k = 1, o = {}) => { tint = []; solid(out, x, y, a, z0, z1, k, p, o); };
  const cube = (x, y, z, s, turn, p) => { if (s > 0.4) { tint = []; prism(box(s, s), x, y, turn, z, z + s * 0.75, p); } };
  // Cubes thrown from one spot, which rise, fall and shrink. u: 0 to 1
  function scatter(x, y, u, count, seed, far, high, size, colors) {
    if (u <= 0 || u >= 1) return;
    for (let i = 0; i < count; i++) {
      const a = i * TAU / count + rnd(seed + i), d = far * (1 - (1 - u) ** 3) * (0.5 + 0.6 * rnd(seed + i * 3));
      cube(x + Math.cos(a) * d, y + Math.sin(a) * d, 4 + 4 * high * u * (1 - u) * (0.4 + 0.6 * rnd(seed + i * 5)), size * (1 - u) * (0.6 + 0.6 * rnd(seed + i * 7)), a + u * 4, colors[i % colors.length]);
    }
  }
  // A cube with its corners cut off that rolls in the direction (dx, dy). r: half its size, z: how high its middle is
  const CUT = 0.72, chunkFaces = [];
  for (const axis of [0, 1, 2]) for (const m of [-1, 1]) chunkFaces.push({ n: [0, 1, 2].map((i) => (i === axis ? m : 0)), axis, pts: [[1, -CUT], [1, CUT], [CUT, 1], [-CUT, 1], [-1, CUT], [-1, -CUT], [-CUT, -1], [CUT, -1]].map(([p, q]) => { const v = [0, 0, 0]; v[axis] = m; v[(axis + 1) % 3] = p; v[(axis + 2) % 3] = q; return v; }) });
  for (const a of [-1, 1]) for (const b of [-1, 1]) for (const c of [-1, 1]) chunkFaces.push({ n: [a, b, c].map((v) => v / Math.sqrt(3)), axis: 3, pts: [[a * CUT, b, c], [a, b * CUT, c], [a, b, c * CUT]] });
  function chunk(x, y, z, r, dx, dy, roll, p, fill) {
    if (r < 0.5) return;
    const c = Math.cos(roll), s = Math.sin(roll), spun = ([u, v, w]) => { const f = u * c + w * s; return [f * dx - v * dy, f * dy + v * dx, w * c - u * s]; };
    const at = (v, f) => { const q = spun(v); return [x + q[0] * r * f, (y + q[1] * r * f) * TILT - z - q[2] * r * f * 0.6]; }; // heights show at 0.6, or it would be an egg
    for (const face of chunkFaces) {
      const n = spun(face.n);
      if (0.6 * n[1] + TILT * n[2] <= 0.01) continue; // it looks away
      const light = Math.max(0, Math.min(1, 0.42 + 0.5 * n[2] - 0.28 * n[0])), color = mix(p.side, p.top, light), pts = face.pts.map((v) => at(v, 1));
      poly(pts, color);
      if (face.axis === 3) continue;
      if (r > 7) { // the inset panel, on the face itself
        const inset = face.pts.map((v) => at(v.map((w, i) => (i === face.axis ? w : w * 0.6)), 1));
        poly(inset, face.axis === 1 && fill ? mix(fill.side, fill.top, light) : mix(color, p.side, 0.4));
      }
      line([...pts, pts[0]], mix(color, "#ffffff", 0.35), Math.min(1.2, r * 0.12), 0.8);
    }
  }
  // Flat shapes on the floor with eight sides: a tile, and its rim
  const ring8 = (x, y, r, turn = TAU / 16) => Array.from({ length: 8 }, (_, i) => [x + Math.cos(turn + i * TAU / 8) * r, Y(y + Math.sin(turn + i * TAU / 8) * r)]);
  const faded = (alpha, draw) => { if (alpha <= 0.01) return; const before = g.globalAlpha; g.globalAlpha = before * Math.min(1, alpha); draw(); g.globalAlpha = before; };
  const tile = (x, y, r, color, alpha) => { if (r > 0) faded(alpha, () => poly(ring8(x, y, r), color)); };
  const rim = (x, y, r, color, w, alpha) => { if (r > 0 && w > 0) { const pts = ring8(x, y, r); line([...pts, pts[0]], color, w, alpha); } };

  // ---------- Lightning ----------
  // A jagged path, split in half again and again, painted as one shape that grows thin
  function jag(p, q, seed, rough, depth = 4) {
    let pts = [p, q];
    for (let k = 0, off = rough; k < depth; k++, off *= 0.52) pts = pts.flatMap((a, i) => {
      const b = pts[i + 1];
      if (!b) return [a];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, d = (rnd(seed + i * 3.7 + k * 17) - 0.5) * 2 * off;
      return [a, [(a[0] + b[0]) / 2 - (b[1] - a[1]) / l * d, (a[1] + b[1]) / 2 + (b[0] - a[0]) / l * d]];
    });
    return pts;
  }
  function ribbon(pts, w0, w1, color, alpha) {
    const left = [], right = [], n = pts.length - 1;
    pts.forEach((p, i) => {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, w = (w0 + (w1 - w0) * i / n) / 2;
      const nx = -(b[1] - a[1]) / l * w, ny = (b[0] - a[0]) / l * w;
      left.push([p[0] + nx, p[1] + ny]); right.unshift([p[0] - nx, p[1] - ny]);
    });
    faded(alpha, () => poly([...left, ...right], color));
  }
  const AIR = [{ top: "#ffffff", side: "#b5dcd3" }, { top: "#d8f5ee", side: "#7fb8ab" }, { top: "#a9ddd1", side: "#5f9c90" }]; // as the tanks of air
  // Thunder of Zephyr: one jagged bolt of light with branches (the look the user asked back)
  const LAYERS = [[4.6, "#4fc9b4", 0.22], [2.3, "#8ff0dc", 0.6], [1, "#ffffff", 1]];
  function strikeBolt(p, q, w, seed, alpha) {
    const d = Math.hypot(q[0] - p[0], q[1] - p[1]), main = jag(p, q, seed, d * 0.13), arms = [];
    for (const k of [3, 6, 9, 12]) {
      const a = main[k], b = main[k + 1], l = d * (0.16 + 0.16 * rnd(seed + k * 5));
      const dir = Math.atan2(b[1] - a[1], b[0] - a[0]) + (rnd(seed + k) > 0.5 ? 1 : -1) * (0.5 + 0.4 * rnd(seed + k * 2));
      arms.push(jag(a, [a[0] + Math.cos(dir) * l, a[1] + Math.sin(dir) * l], seed + k * 31, l * 0.16));
    }
    for (const [f, c, a] of LAYERS) {
      for (const m of arms) ribbon(m, w * f * 0.5, 0, c, alpha * a);
      ribbon(main, w * f, w * f * 0.65, c, alpha * a);
    }
  }
  // The same without branches, for attacks that send out several at once
  function bolt(p, q, w, seed, alpha) {
    const m = jag(p, q, seed, Math.hypot(q[0] - p[0], q[1] - p[1]) * 0.1);
    for (const [f, c, a] of LAYERS) ribbon(m, w * f, w * f * 0.65, c, alpha * a);
  }
  function arc(p, q, w, seed, alpha, rough) {
    const m = jag(p, q, seed, rough);
    ribbon(m, w * 3, w * 3, "#8ff0dc", alpha * 0.4);
    ribbon(m, w, w, "#ffffff", alpha);
  }
  // Sparks that run to the prong while it charges
  function charging(e) {
    g = ctx;
    const c = e.load, [mx, my, mz] = mouth(e), x = mx, y = Y(my, mz);
    glow(x, y, 20 + 42 * c, "#7fe8d2", 0.85);
    for (let i = 0; i < 5; i++) {
      const s = Math.floor(time * 15) + i * 13, a = rnd(s) * TAU, d = 22 + 26 * c;
      arc([x + Math.cos(a) * d, y + Math.sin(a) * d * TILT], [x, y], 1.6, s, 0.4 + 0.6 * c, 7);
    }
    dot(x, y, 3 + 8 * c, "#eafffa");
  }
  // b: { x, y, z: where it starts, tx, ty: where it strikes, at, power, seed }
  function boltFloor(b) {
    g = ctx;
    const u = time - b.at, late = 1 - u / 0.9, x = b.tx, y = Y(b.ty);
    glow(x, y, 95 * b.power, "#5fd9c4", 0.8 * late);
    for (let i = 0; i < 7; i++) {
      const a = i * TAU / 7 + b.seed, m = jag([x, y], [x + Math.cos(a) * 66 * b.power, Y(b.ty + Math.sin(a) * 66 * b.power)], i * 5 + b.seed, 9);
      ribbon(m, 7, 0, "#14191b", late);
      ribbon(m, 3.4, 0, "#8ff0dc", late);
    }
  }
  function boltSky(b) {
    g = ctx;
    const u = time - b.at, a = u < 0.18 ? 1 : 1 - (u - 0.18) / 0.2, seed = b.seed * 100 + Math.floor(u / 0.07) * 13, p = [b.x, Y(b.y, b.z)], z = [b.tx, Y(b.ty, 14)];
    if (a > 0) {
      glow(...p, 60, "#8ff0dc", a);
      strikeBolt(p, z, 7 * (0.4 + 0.6 * b.power) * (0.75 + 0.25 * a), seed, a);
      glow(...z, 64, "#b8fff0", a);
      const before = g.globalAlpha;
      g.globalAlpha = before * a;
      poly(Array.from({ length: 16 }, (_, i) => { const q = i * TAU / 16, l = (i % 2 ? 9 : 26 + 12 * rnd(seed + i)) * (0.5 + 0.5 * b.power); return [z[0] + Math.cos(q) * l, z[1] + Math.sin(q) * l * 0.85]; }), "#ffffff");
      g.globalAlpha = before;
    }
    if (u > 0.08) for (let i = 0; i < 3; i++) {
      const s = Math.floor(time * 13) + i * 11, q = rnd(s) * TAU;
      arc([z[0] + Math.cos(q) * 24, z[1] + Math.sin(q) * 18], [z[0] + Math.cos(q + 2) * 24, z[1] + Math.sin(q + 2) * 18], 1.8, s, 1 - u / 0.9, 9);
    }
  }

  // ---------- Sunbeam and Water pump ----------
  const EMBER = [{ top: "#ffffff", side: "#ffe2a0" }, { top: "#ffe2a0", side: "#ff9a3a" }, { top: "#ff9a3a", side: "#c2441c" }];
  function beam(e, far, heat) {
    g = ctx;
    const [mx, my, mz] = mouth(e), p = [mx, Y(my, mz)], z = [e.x + Math.cos(e.angle) * far, Y(e.y + Math.sin(e.angle) * far, shot.height)];
    const w = (5 + 8 * heat) * (1 + 0.1 * Math.sin(time * 40));
    if (far > tipOf(e) + 2) {
      line([p, z], "#ff5a1f", w * 2.6, 0.3);
      line([p, z], "#ff8a3a", w * 1.5, 0.75);
      line([p, z], heat > 0.6 ? "#ffffff" : "#ffe2a0", w * 0.6);
    }
    glow(...z, 26 + 26 * heat, "#ff7a3a", 0.9);
    glow(...p, 24, "#ffd27a", 0.8);
    for (let i = 0; i < 7; i++) {
      const u = (time * 2 + rnd(i)) % 1;
      g.globalAlpha = 1 - u;
      g.fillStyle = "#ffc46b";
      g.fillRect(z[0] + (rnd(i + 3) - 0.5) * 60 * u, z[1] - 40 * u * rnd(i + 9) - 4, 4, 4);
    }
    g.globalAlpha = 1;
  }
  // Water pump: a beam like Skylance, but thinner and made of water. Rings run along it, and it bursts into drops on whoever it hits
  function jet(e, far, hits) {
    g = ctx;
    const from = Math.min(tipOf(e), far - 4), c = Math.cos(e.angle), s = Math.sin(e.angle), z = UP + TIPS[e.cls][1], beat = 1 + 0.08 * Math.sin(time * 38);
    const at = (u, v = 0, h = 0) => [e.x + u * c - v * s, Y(e.y + u * s + v * c, z + h)], p = at(from), q = at(far);
    g.globalCompositeOperation = "lighter";
    line([p, q], "#174f8a", 25 * beat, 0.5);
    line([p, q], "#2f8fdc", 13 * beat, 0.7);
    g.globalCompositeOperation = "source-over";
    glow(...p, 34, "#7fcbff", 0.8);
    line([p, q], "#bfe6ff", 6.5 * beat, 1);
    line([p, q], "#ffffff", 3.2, 1);
    const ring = (u, r, color, w) => { g.strokeStyle = color; g.lineWidth = w; g.beginPath(); for (let i = 0; i <= 16; i++) g.lineTo(...at(u, Math.cos(i * TAU / 16) * r, Math.sin(i * TAU / 16) * r * 0.9)); g.stroke(); };
    for (let u = from + (time * 330) % 58; u < far - 6; u += 58) {
      const k = (u - from) / Math.max(120, far - from), a = Math.min(1, (u - from) / 30, (far - u) / 24), r = 9 + 7 * k;
      faded(a, () => { ring(u, r, "#7fcbff55", 4.5); ring(u, r, "#eaf8ff", 1.7); });
    }
    glow(...q, hits ? 44 : 26, "#7fcbff", 0.8);
    if (hits) for (let i = 0; i < 9; i++) {
      const u = (time * 2.8 + rnd(i)) % 1, a = -1.6 + i * 0.4;
      faded(1 - u * u, () => dot(...at(far - 4 + Math.cos(a) * 34 * u, Math.sin(a) * 42 * u, 26 * u * (1 - u) * 2 - 6 * u), 5.5 * (1 - 0.5 * u), i % 3 ? "#9ad8ff" : "#f2fbff"));
    }
  }

  // ---------- The slabs of Rift ----------
  // Six sides that lean and narrow, a flat bright top, and light in the crack below. Every slab is painted once and then
  // stretched as it rises. size: 0 to 1
  function rockSlab(x, y, i, size, k, rise, flip) {
    if (rise <= 0.02) return;
    const r = (14 + 15 * size) * (k ? 0.6 : 1), h = (30 + 62 * size) * (k ? 0.48 : 1), lean = (14 + 10 * size) * (k ? 0.45 : 1), w = r * 2.6 + lean * 2 + 6, tall = h + r * 2.6;
    const picture = artOf(`slab${i}/${k}`, w, tall, (q) => {
      const main = g;
      g = q;
      const turn = i * 1.3 + k * 2.1, foot = tall / 2 - r * 1.15;
      const level = (f, z, dx) => Array.from({ length: 6 }, (_, j) => { const a = turn + j * TAU / 6, far = r * f * (0.82 + 0.36 * rnd(j * 3 + turn * 10)); return [dx + Math.cos(a) * far, foot + Math.sin(a) * far * TILT - z]; });
      const low = level(1, 0, 0), mid = level(0.86, h * 0.55, lean * 0.4), top = level(0.3, h, lean), faces = [];
      for (const [a, b, up] of [[low, mid, 0], [mid, top, 0.16]]) for (let j = 0; j < 6; j++) {
        const next = (j + 1) % 6, m = turn + (j + 0.5) * TAU / 6;
        if (Math.sin(m) > -0.35) faces.push([Math.sin(m) + up, [a[j], a[next], b[next], b[j]], 0.82 - 0.34 * Math.cos(m) + up]);
      }
      for (const [, points, light] of faces.sort((a, b) => a[0] - b[0])) poly(points, shade("#75645a", light * 1.08));
      poly(top, "#cbb7a4");
      const s = low[1], m = mid[1];
      line([s, [(s[0] * 2 + m[0]) / 3 + 3, (s[1] * 2 + m[1]) / 3], m, [(m[0] + top[2][0]) / 2, (m[1] + top[2][1]) / 2]], "#ff9a3a", 2.2, 0.95);
      line([s, m], "#ffe2a0", 0.8, 0.6);
      g = main;
    });
    const foot = tall - r * 1.15;
    drawGlow(x, Y(y), r * 1.7, "#ffb04a", 0.5 * Math.min(1, rise));
    ctx.save();
    ctx.translate(x, Y(y));
    ctx.scale(flip ? -1 : 1, rise);
    ctx.drawImage(picture, -w / 2, -foot, w, tall);
    ctx.restore();
  }

  // ---------- The moment of ascending ----------
  // A column of white light on the ship that comes out of it. u: 0 to 1
  const lightArt = () => artOf("column", 128, 64, (q) => {
    const across = q.createLinearGradient(-64, 0, 64, 0), up = q.createLinearGradient(0, -32, 0, 32);
    for (let i = 0; i <= 16; i++) { const d = Math.abs(i / 8 - 1); across.addColorStop(i / 16, `rgba(255, 255, 255, ${(Math.max(0, 1 - d) ** 2.2).toFixed(3)})`); }
    q.fillStyle = across;
    q.fillRect(-64, -32, 128, 64);
    up.addColorStop(0, "rgba(0, 0, 0, 0)");
    up.addColorStop(0.95, "#000");
    up.addColorStop(1, "rgba(0, 0, 0, 0)");
    q.globalCompositeOperation = "destination-in";
    q.fillStyle = up;
    q.fillRect(-64, -32, 128, 64);
  });
  function column(x, y, u) {
    const wide = 95 * Math.min(1, u * 7) * (1 - u) ** 0.6, foot = Y(y);
    if (wide < 1) return;
    drawGlow(x, foot, wide * 1.3, "#ffffff", 0.8 * (1 - u));
    ctx.globalCompositeOperation = "lighter";
    ctx.drawImage(lightArt(), x - wide, foot - 620, wide * 2, 628);
    ctx.globalCompositeOperation = "source-over";
  }

  // The brushes, for strikes.js. on(canvas) says where they paint
  const kit = { TAU, rnd, poly, dot, line, glow, ribbon, bolt, arc, block, cube, scatter, chunk, tile, rim, AIR, EMBER, prism: (...a) => { tint = []; prism(...a); }, box, hex, on: (canvas) => { g = canvas; } };
  return { paint, halo, mouth, tipOf, charging, boltFloor, boltSky, beam, jet, slab: rockSlab, column, kit };
})();
