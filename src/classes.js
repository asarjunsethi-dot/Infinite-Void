// The four tank classes: their numbers and how their models are built.
// Every class gives something up for what it is best at. Stat ranks multiply these numbers, so the
// differences between classes stay the same at every level.
//
// Fighting numbers
//   health, regen (per second), speed, body (crash damage), radius (round hitbox)
//   damage (per pellet), pellets (per shot), rate (seconds between shots), pellet (its speed), range
//   cone (radians to each side that a multi pellet shot fans out), spread (added per shot, see aim.js)
//   zoom (below 1 shows more of the arena), look (how far focusing looks ahead), kick (jolt of a shot, only seen),
//   push (how far a shot really shoves you back, in units), slide (how far the barrels run back into the
//   turret), settle (how fast they return, per second)
// fit: how strongly an element, or what it awakens to, works in the hands of this class (1 when not named)
// line: the tradeoff in a few words, shown on the title screen for the chosen class
// Model (all built from the same boxes; lengths in world units)
//   size (body side), turret [length, width], posts (armor blocks on the corners),
//   barrels [{ from, len, wide, side }], muzzle (distance from the center to the end of the barrel)

const classList = [
  {
    id: "normal", name: "Normal", line: "No weakness, no strength",
    health: 100, regen: 13, speed: 320, body: 6, radius: 20,
    damage: 8, pellets: 1, rate: 0.16, pellet: 950, range: 470,
    cone: 0, spread: 0.16, zoom: 1, look: 150, kick: 5, push: 2.5, slide: 7, settle: 13,
    size: 34, turret: [21, 21], posts: false, muzzle: 27, streak: 80, bore: 5.5,
    barrels: [{ from: 10, len: 17, wide: 9, side: 0 }],
  },
  {
    id: "tank", name: "Tank", line: "Most health, but slow",
    health: 170, regen: 15, speed: 285, body: 14, radius: 24,
    damage: 8, pellets: 1, rate: 0.19, pellet: 870, range: 440,
    cone: 0, spread: 0.12, zoom: 1, look: 110, kick: 2.5, push: 1, slide: 4.5, settle: 13,
    fit: { flame: 0.7, water: 1.2, phoenix: 0.7, glacier: 0.9, colossus: 0.9 },
    size: 38, turret: [26, 26], posts: true, muzzle: 27, streak: 60, bore: 7,
    barrels: [{ from: 12, len: 15, wide: 14, side: 0 }],
  },
  {
    id: "sniper", name: "Sniper", line: "Longest range, least health",
    health: 75, regen: 11, speed: 290, body: 4, radius: 18,
    damage: 32, pellets: 1, rate: 0.78, pellet: 1250, range: 660,
    cone: 0, spread: 0.5, zoom: 0.9, look: 270, kick: 14, push: 18, slide: 16, settle: 5.5,
    fit: { water: 0.8, phoenix: 0.6, glacier: 1.6, colossus: 2.2, tempest: 0.3 },
    size: 29, turret: [20, 14], posts: false, muzzle: 44, streak: 170, bore: 4.5,
    barrels: [{ from: 9, len: 29, wide: 6, side: 0 }, { from: 37, len: 7, wide: 10, side: 0 }],
  },
  {
    id: "shotgun", name: "Shotgun", line: "Huge close damage, shortest range",
    health: 105, regen: 13, speed: 360, body: 8, radius: 20,
    damage: 8, pellets: 6, rate: 0.72, pellet: 900, range: 310,
    cone: 0.15, spread: 0, zoom: 1, look: 70, kick: 15, push: 16, slide: 11, settle: 6.5,
    fit: { water: 1.2, phoenix: 0.4, glacier: 1.15, colossus: 1.1 },
    rest: { phoenix: 2 }, // times the wait of an awakened element: a second life swallows a whole volley here
    size: 34, turret: [17, 28], posts: false, muzzle: 25, streak: 45, bore: 4.5,
    barrels: [{ from: 8, len: 17, wide: 9, side: -6.5 }, { from: 8, len: 17, wide: 9, side: 6.5 }],
  },
];
// The numbers of a tank: its class, with its evolution parts on (parts.js)
const classOf = (e) => (e.evo?.length ? formOf(classList[e.cls] || classList[0], e.evo) : classList[e.cls] || classList[0]);
for (const c of classList) c.key = c.id; // names the pictures of this form (tanks.js)
