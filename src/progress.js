// Progress: experience, levels, and the seven stats that points are spent on.
// `tune` holds the numbers your tank uses right now; every other file reads them from there.
// Uses player, combat, shot, time, HALF and showBanner from the other files.

const MAX_LEVEL = 30;
const MAX_POINTS = 7; // per stat. 29 points in total cannot fill all 49 slots, so a build has to choose

// Experience needed to go from this level to the next. About 14000 in total for level 30.
const levelCost = (level) => 30 + level * 30;

// base: value with no points. per: change per point. show: how the menu writes the value
const statList = [
  { id: "damage", name: "Damage",        branch: "Attack",   value: (n) => 8 * (1 + 0.07 * n),    show: (v) => v.toFixed(1) + " per hit" },
  { id: "rate",   name: "Fire rate",     branch: "Attack",   value: (n) => 0.16 / (1 + 0.06 * n), show: (v) => (1 / v).toFixed(1) + " a second" },
  { id: "pellet", name: "Pellet speed",  branch: "Attack",   value: (n) => 950 * (1 + 0.06 * n),  show: (v) => Math.round(v) + " speed" },
  { id: "health", name: "Health",        branch: "Body",     value: (n) => 100 + 12 * n,          show: (v) => v + " health" },
  { id: "regen",  name: "Regeneration",  branch: "Body",     value: (n) => 13 * (1 + 0.2 * n),    show: (v) => v.toFixed(0) + " a second" },
  { id: "body",   name: "Body damage",   branch: "Body",     value: (n) => 6 + 3 * n,             show: (v) => v + " per crash" },
  { id: "speed",  name: "Move speed",    branch: "Movement", value: (n) => 320 * (1 + 0.035 * n), show: (v) => Math.round(v) + " speed" },
];

const build = { level: 1, xp: 0, points: 0, stats: {} };
const tune = {};

function applyBuild() {
  const before = tune.health;
  for (const s of statList) tune[s.id] = s.value(build.stats[s.id] || 0);
  player.maxSpeed = tune.speed;
  player.maxHp = tune.health;
  // Extra health is usable at once; health never stays above the maximum
  if (before && !player.dead && tune.health > before) player.hp += tune.health - before;
  player.hp = Math.min(player.hp, tune.health);
}
applyBuild();

function spendPoint(id) {
  const now = build.stats[id] || 0;
  if (build.points < 1 || now >= MAX_POINTS || !statList.some((s) => s.id === id)) return false;
  build.points--;
  build.stats[id] = now + 1;
  applyBuild();
  return true;
}

function gainXp(amount) {
  if (amount <= 0 || build.level >= MAX_LEVEL) return;
  build.xp += amount;
  const from = build.level;
  while (build.level < MAX_LEVEL && build.xp >= levelCost(build.level)) {
    build.xp -= levelCost(build.level);
    build.level++;
    build.points++;
  }
  if (build.level >= MAX_LEVEL) build.xp = 0;
  if (build.level > from) {
    effects.levelUp = 1;
    showBanner(`Level ${build.level}`, 1.5);
  }
}

// What knocking out a player of this level is worth
const knockOutXp = (level) => 60 + 40 * level;

// Knocked out: come back at half the level with every point free to spend again
function loseProgress() {
  build.level = Math.max(1, Math.floor(build.level / 2));
  build.xp = 0;
  build.points = build.level - 1;
  build.stats = {};
  applyBuild();
}
