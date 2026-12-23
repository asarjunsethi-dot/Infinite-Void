// Progress: experience, levels, and four stats.
// The class (classes.js) sets the starting numbers; ranks multiply them.
// Every second level gives one point up to level 40, and every tenth up to level 70. Each stat has six ranks, and a
// full tank has 23 points for 24 places, so every build has to leave something out.
// `tune` holds the numbers your tank uses right now; every other file reads them from there.
// Uses player, combat, time, effects and showBanner from the other files.

const MAX_LEVEL = 100;   // of a ship (ascend.js)
const LAST_LEVEL = 150;  // of a tank: here it may ascend
const topLevel = (e) => (e.ship == null ? LAST_LEVEL : MAX_LEVEL);
const MAX_RANK = 6;
const levelCost = (level) => (level < 100 ? 30 + level * 30 : 1500);          // experience from this level to the next
const pointsAt = (level) => Math.floor(Math.min(level, 40) / 2) + Math.min(3, Math.floor(Math.max(0, level - 40) / 10)); // points earned in total by this level
const knockOutXp = (level) => Math.round(60 + 40 * level + 1.5 * level * level); // what a player of this level is worth (bounty in board.js adds to it)

// effect: what n ranks do to the numbers of class c. note: the one line shown with the skill tree
const statList = [
  { id: "power", name: "Power",
    effect: (n, c) => ({ damage: c.damage * (1 + 0.08 * n), body: c.body + 3 * n }),
    note: (t, c) => jetOf(c) ? `${Math.round(t.damage / c.rate)} damage a second` : `${c.pellets > 1 ? c.pellets + " times " : ""}${t.damage.toFixed(1)} damage` },
  { id: "tempo", name: "Tempo",
    effect: (n, c) => ({ rate: c.rate / (1 + 0.08 * n) }),
    note: (t, c) => jetOf(c) ? `${Math.round(100 * c.rate / t.rate - 100)}% more, refills faster` : `${(1 / t.rate).toFixed(1)} shots a second` },
  { id: "armor", name: "Armor",
    effect: (n, c) => ({ health: Math.round(c.health * (1 + 0.08 * n)), regen: c.regen * (1 + 0.15 * n) }),
    note: (t) => `${t.health} health` },
  { id: "speed", name: "Speed",
    effect: (n, c) => ({ speed: c.speed * (1 + 0.08 * n), pellet: c.pellet * (1 + 0.12 * n) }),
    note: (t, c) => `${Math.round(t.speed)}${c.ship ? " units a second" : ", faster shots"}` },
];

// The most that ranks can multiply a number by. Messages from other players are held to it (net.js, guard.js)
const mostGain = (key) => {
  if (key === "tempo") return 1000 / statList[1].effect(MAX_RANK, { rate: 1000 }).rate; // shorter waits: more shots
  for (const s of statList) {
    const best = s.effect(MAX_RANK, { [key]: 1000 })[key]; // 1000, because health is rounded
    if (best) return best / 1000 + 0.001;
  }
  return 1;
};

const build = { level: 1, xp: 0, points: 0, stats: {}, score: 0 }; // score: all experience of this run, for the leaderboard
const tune = {};

function applyBuild() {
  const before = tune.health;
  const c = classOf(player);
  for (const s of statList) Object.assign(tune, s.effect(build.stats[s.id] || 0, c));
  tune.range = c.range; // ranks never change the range: it belongs to the class
  player.radius = c.radius;
  player.maxSpeed = tune.speed;
  player.maxHp = tune.health;
  // Extra health is usable at once; health never stays above the maximum
  if (before && !player.dead && tune.health > before) player.hp += tune.health - before;
  player.hp = Math.min(player.hp, tune.health);
}
applyBuild();

function spendPoint(id) {
  const rank = build.stats[id] || 0;
  if (isTester()) return testRank(id, rank);
  if (build.points < 1 || rank >= MAX_RANK || !statList.some((s) => s.id === id)) return false;
  build.points--;
  build.stats[id] = rank + 1;
  applyBuild();
  ring(player.x, player.y, "#ffd166", 60);
  playSound("upgrade");
  return true;
}

// For the tester (test.js): free, and after the last rank a stat starts over
function testRank(id, rank) {
  build.stats[id] = (rank + 1) % (MAX_RANK + 1);
  applyBuild();
  player.hp = tune.health;
  playSound("upgrade");
  return true;
}

function gainXp(amount) {
  if (amount <= 0) return;
  build.score += Math.round(amount);
  const top = topLevel(player);
  if (build.level >= top) return;
  build.xp += amount;
  const from = build.level;
  while (build.level < top && build.xp >= levelCost(build.level)) build.xp -= levelCost(build.level++);
  if (build.level >= top) build.xp = 0;
  if (build.level > from) {
    build.points += pointsAt(build.level) - pointsAt(from);
    ring(player.x, player.y, "#ffd166", 80, 0.7);
    playSound("level");
  }
}

// Knocked out: half the level, with every point free to spend again. Going home starts over at level 1.
function loseProgress() {
  build.score = Math.floor(build.score / 2);
  setLevel(Math.max(1, Math.floor(build.level / 2)));
}
function setLevel(level) {
  build.level = level;
  build.xp = 0;
  build.points = pointsAt(build.level);
  build.stats = {};
  resetParts(); // a lower level chooses its evolutions again
  applyBuild();
}
