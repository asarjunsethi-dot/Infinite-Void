// Test mode: try every tank with every part and stat, from the title screen. You are alone and cut off
// from the server (net.alone), so nothing here reaches other players or the shared arena.
// The skill tree is the control panel: any class and any part. The stat tiles never run out; U shows them once the tree is closed.

const TEST_KEEP = 1; // seconds before you stand up again after a crash
let fieldBefore = null; // the shapes as they were, put back when leaving

function startTest() {
  net.alone = true;
  net.remotes.clear();
  fieldBefore = { at: time, slots: shapes.map((s) => [s.gen, s.hp, s.wait]) };
  setLevel(MAX_LEVEL);
  trails.length = projectiles.length = 0;
  enterArena(true);
  document.body.classList.add("testing");
  toggleTree(true);
}

// Called on the way to the title. Newer shapes win when players compare them, so whatever was
// broken here has to be undone, or it would spread to everyone.
function stopTest() {
  if (!net.alone) return;
  document.body.classList.remove("testing");
  const gone = time - fieldBefore.at;
  shapes.forEach((s, i) => {
    const [gen, hp, wait] = fieldBefore.slots[i];
    resetShape(s, gen, hp, Math.max(0, wait - gone));
  });
  shards.length = projectiles.length = trails.length = venoms.length = mines.length = outbox.hits.length = outbox.taken.length = 0;
  takenShards.clear();
  fieldBefore = null;
  net.alone = false;
  quietBots();
}

// Become this tank, unhurt and with its parts ready. The stats stay as they are
function testBuild(cls, evo) {
  resetParts();
  player.cls = cls;
  player.evo = evo;
  applyBuild();
  player.hp = tune.health;
  showEvolution(player, playerColors[net.color]);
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

function updateTest() {
  if (!net.alone) return;
  if (player.dead && time >= player.respawnAt) enterArena(false);
  set("testClass", player.cls, (v) => testClasses.forEach((b, i) => b.setAttribute("aria-pressed", String(i === v))));
}

el("testMode").addEventListener("click", startTest);
el("leaveTest").addEventListener("click", openTitle);
