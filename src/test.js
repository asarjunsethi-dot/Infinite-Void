// Testing inside the real game, for whoever plays under the name in TESTER (net.js): the skill tree then picks
// any class and any part at once, whatever the level, and the stat tiles never run out.
// On by default (asked by the user). A switch in the settings, which only this name sees, turns it off to play like everyone else.
// Everything else is the normal game: other players see you, and you can be knocked out.
// This is no lock. Anyone who types the name gets it, and a real lock needs checks on a server.

// Become this tank, unhurt and with its parts ready. The level rises to what the parts need, because the
// other players believe no more parts than a level allows
function testBuild(cls, evo) {
  const need = evo.length ? EVOLVE_AT[evo.length - 1] : 1;
  if (build.level < need) { build.points += pointsAt(need) - pointsAt(build.level); build.level = need; build.xp = 0; }
  resetParts();
  player.ship = null;
  player.cls = cls;
  player.evo = evo;
  applyBuild();
  player.hp = tune.health;
  showEvolution(player, playerColors[net.color]);
  settleIn();
}

const testClasses = classList.map((c, i) => {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = c.name;
  button.tabIndex = -1;
  button.addEventListener("click", () => { testBuild(i, []); button.blur(); });
  el("testClasses").append(button);
  return button;
});

// The same for a ship, from the skill tree. A ship ends at level 100
function testShip(i) {
  if (build.level > MAX_LEVEL) build.level = MAX_LEVEL;
  player.past = player.ship === null && player.evo[2] === i ? [...player.evo] : [0, 0, i, 0, 0, 0];
  resetParts();
  player.ship = i;
  freshShip(player);
  applyBuild();
  player.hp = tune.health;
  showAscent(player);
  sendStateNow();
}
// And with one of its passive skills
const testSkill = (ship, i) => testSkills(ship, [i, ...(player.ship === ship ? player.evo.slice(1) : [])]); // a gift stays
const testGift = (ship) => testSkills(ship, [player.ship === ship ? player.evo[0] ?? 0 : 0, 0]);
function testSkills(ship, evo) {
  const need = SKILL_AT[evo.length - 1];
  if (build.level < need) { build.points += pointsAt(need) - pointsAt(build.level); build.level = need; build.xp = 0; }
  if (player.ship !== ship) testShip(ship);
  freshShip(player);
  player.evo = evo;
  showEvolution(player, playerColors[net.color]);
  sendStateNow();
}

function updateTest() {
  set("testerName", testerName(), (on) => document.body.classList.toggle("tester", on));
  const on = isTester() && phase === "play";
  set("testing", on, () => document.body.classList.toggle("testing", on));
  if (on) set("testClass", player.cls, (v) => testClasses.forEach((b, i) => b.setAttribute("aria-pressed", String(i === v))));
}
