// The four tank classes: their numbers and how their models are built.
// Every class gives something up for what it is best at. Stat ranks multiply these numbers, so the
// differences between classes stay the same at every level.
//
// Fighting numbers
//   health, regen (per second), speed, body (crash damage), radius (round hitbox)
//   damage (per pellet), pellets (per shot), rate (seconds between shots), pellet (its speed), range
//   cone (radians to each side that a multi pellet shot fans out), spread (added per shot, see aim.js)
//   zoom (below 1 shows more of the arena), look (how far focusing looks ahead), kick (recoil)
// Shown on the class cards: good, bad (what it is best at and what it pays for that)
// Model (all built from the same boxes; lengths in world units)
//   size (body side), turret [length, width], posts (armor blocks on the corners),
//   barrels [{ from, len, wide, side }], muzzle (distance from the center to the end of the barrel)

const classList = [
  {
    id: "normal", name: "Normal", good: "No weakness", bad: "No strength",
    health: 100, regen: 13, speed: 320, body: 6, radius: 20,
    damage: 8, pellets: 1, rate: 0.16, pellet: 950, range: 500,
    cone: 0, spread: 0.16, zoom: 1, look: 150, kick: 4,
    size: 34, turret: [21, 21], posts: false, muzzle: 27, streak: 80, bore: 5.5,
    barrels: [{ from: 10, len: 17, wide: 9, side: 0 }],
  },
  {
    id: "tank", name: "Tank", good: "Most health", bad: "Slow, large target",
    health: 160, regen: 15, speed: 265, body: 14, radius: 24,
    damage: 7, pellets: 1, rate: 0.19, pellet: 850, range: 430,
    cone: 0, spread: 0.12, zoom: 1, look: 110, kick: 3,
    size: 38, turret: [26, 26], posts: true, muzzle: 27, streak: 60, bore: 7,
    barrels: [{ from: 12, len: 15, wide: 14, side: 0 }],
  },
  {
    id: "sniper", name: "Sniper", good: "Longest range", bad: "Least health",
    health: 75, regen: 11, speed: 300, body: 4, radius: 18,
    damage: 30, pellets: 1, rate: 0.62, pellet: 1400, range: 700,
    cone: 0, spread: 0.5, zoom: 0.9, look: 270, kick: 9,
    size: 29, turret: [20, 14], posts: false, muzzle: 44, streak: 170, bore: 4.5,
    barrels: [{ from: 9, len: 29, wide: 6, side: 0 }, { from: 37, len: 7, wide: 10, side: 0 }],
  },
  {
    id: "shotgun", name: "Shotgun", good: "Huge close damage", bad: "Shortest range",
    health: 100, regen: 13, speed: 335, body: 8, radius: 20,
    damage: 8, pellets: 6, rate: 0.75, pellet: 900, range: 300,
    cone: 0.17, spread: 0, zoom: 1, look: 70, kick: 10,
    size: 34, turret: [17, 28], posts: false, muzzle: 25, streak: 45, bore: 4.5,
    barrels: [{ from: 8, len: 17, wide: 9, side: -6.5 }, { from: 8, len: 17, wide: 9, side: 6.5 }],
  },
];
const classOf = (e) => classList[e.cls] || classList[0];

// The most any class can reach with every rank, used to limit what other players may claim
const ceiling = (key, growth) => Math.max(...classList.map((c) => c[key])) * growth;
