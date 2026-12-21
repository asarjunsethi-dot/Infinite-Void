// The skill tree menu, opened with Tab. The game keeps running behind it: you can still move.
// Uses statList, build, tune, spendPoint and MAX_POINTS from progress.js.

const tree = document.getElementById("tree");
const treeCards = new Map();

{
  const branches = document.getElementById("branches");
  for (const name of new Set(statList.map((s) => s.branch))) {
    const group = document.createElement("section");
    const title = document.createElement("h2");
    title.textContent = name;
    const row = document.createElement("div");
    row.className = "row";
    group.append(title, row);
    branches.append(group);
    for (const s of statList.filter((x) => x.branch === name)) {
      const card = document.createElement("button");
      card.type = "button";
      const label = document.createElement("strong");
      label.textContent = s.name;
      const key = document.createElement("kbd");
      key.textContent = statList.indexOf(s) + 1;
      const value = document.createElement("span");
      const next = document.createElement("em");
      const pips = document.createElement("i");
      for (let n = 0; n < MAX_POINTS; n++) pips.append(document.createElement("b"));
      card.append(key, label, value, next, pips);
      card.addEventListener("click", () => { spendPoint(s.id); card.blur(); });
      row.append(card);
      treeCards.set(s.id, { card, value, next, pips });
    }
  }
}

function toggleTree(open = tree.hidden) {
  tree.hidden = !open;
  mouse.down = mouse.clicked = false;
}

// Clicks on the menu must not fire a shot
tree.addEventListener("mousedown", (e) => e.stopPropagation());

addEventListener("keydown", (e) => {
  if (e.code === "Tab") { e.preventDefault(); if (!e.repeat) toggleTree(); return; }
  if (tree.hidden || e.repeat) return;
  if (e.code === "Escape") toggleTree(false);
  const n = /^(?:Digit|Numpad)([1-9])$/.exec(e.code);
  if (n && statList[n[1] - 1]) spendPoint(statList[n[1] - 1].id);
});

let treeShown = "";
function updateTree() {
  if (tree.hidden) return;
  const now = JSON.stringify([build.level, build.points, build.stats]);
  if (now === treeShown) return; // only touch the page when something changed
  treeShown = now;
  document.getElementById("points").textContent =
    build.points === 1 ? "1 point to spend" : `${build.points} points to spend`;
  document.getElementById("level").textContent = `Level ${build.level} of ${MAX_LEVEL}`;
  for (const s of statList) {
    const { card, value, next, pips } = treeCards.get(s.id);
    const n = build.stats[s.id] || 0;
    const full = n >= MAX_POINTS;
    value.textContent = s.show(s.value(n));
    next.textContent = full ? "Full" : "Next: " + s.show(s.value(n + 1));
    card.disabled = full || build.points < 1;
    [...pips.children].forEach((pip, i) => pip.classList.toggle("on", i < n));
  }
}
