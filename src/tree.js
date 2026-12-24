// The skill tree (Tab, or the settings on a touch screen): everything your class can become, as names joined
// by thin lines, under one picture of your tank. Your path is gold, what you can pick now is white, the rest is dim.
// Pointing at any part shows it on the tank and says what it does in the one line below the tree.
// It is longer than the window: the wheel, a thumb or the word below it move it, and what leaves fades away. The first page
// is the tank, the second one Ascension (ascend.js): the Ascendant of each element with its passive skills below it.
// The fight goes on behind it, and you can still move and shoot.

const treeNodes = []; // { path, button } or { path, wire }
const shipNodes = []; // { ship, button }
const skillNodes = []; // { ship, skill, button, wire }
const giftNodes = []; // { ship, gift, button, wires }: what comes by itself at the next level (gifts.js)
let shipPreview = null, skillPreview = null, giftPreview = null; // the ship, the skill and the ship of the gift pointed at
let treeJump = 0; // frames left in which a tree that opens at its end is held there, because its lines are only filled in now
let shipShown = 0; // the ship of the skill pointed at
let treePicture = null, treePreview = null; // the picture on top, and the path pointed at
{
  const frame = el("tree").firstElementChild, tree = document.createElement("div"), peakPage = document.createElement("div"), rows = document.createElement("div");
  rows.id = "treeRows";
  tree.className = peakPage.className = "treePage";
  rows.append(tree, peakPage);
  const row = (paths, size) => paths.forEach((path) => {
    const button = document.createElement("button");
    button.type = "button";
    button.tabIndex = -1; // Tab is a game key
    button.style.gridColumn = `span ${size}`;
    // Picks this part, when it is the next step of your path
    button.addEventListener("click", () => {
      button.blur();
      const to = pathOf(path);
      if (isTester()) testBuild(player.cls, to);
      else if (nodeState(to) === "now" && !input.touch) evolve(to.at(-1));
    });
    tree.append(button);
    treeNodes.push({ get path() { return pathOf(path); }, button });
  });
  // Lines from each parent to its two children, with the level they need
  const wires = (parents, level) => {
    const box = document.createElement("div");
    box.className = "wires";
    box.innerHTML = `<b aria-label="Level ${level}">${level}</b><svg viewBox="0 0 80 10" preserveAspectRatio="none" aria-hidden="true"></svg>`;
    parents.forEach((path, i) => {
      const from = 80 / parents.length * (i + 0.5), step = 20 / parents.length;
      for (const side of [0, 1]) {
        const wire = document.createElementNS("http://www.w3.org/2000/svg", "path");
        wire.setAttribute("d", `M${from} 0V5H${from + (side ? step : -step)}V10`);
        box.lastChild.append(wire);
        treeNodes.push({ path: [...path, side], wire });
      }
    });
    tree.append(box);
  };
  treePicture = document.createElement("canvas");
  // On a computer the picture is above the tree and the line below it; on a phone they stand beside it (mobile.css)
  const info = document.createElement("div");
  info.id = "treeInfo";
  info.append(treePicture);
  const more = document.createElement("button");
  more.id = "treeMore";
  more.type = "button";
  more.tabIndex = -1;
  more.addEventListener("click", () => { more.blur(); el("treeRows").scrollTo({ top: treeAtEnd() ? 0 : 1e4, behavior: calmMotion.matches ? "auto" : "smooth" }); });
  frame.append(info, rows, more);
  row([[]], 4);
  wires([[]], EVOLVE_AT[0]);
  row([[0], [1]], 2);
  wires([[0], [1]], EVOLVE_AT[1]);
  row([[0, 0], [0, 1], [1, 0], [1, 1]], 1);
  // The four elements are open to every path, so all four ends run into one line. The gold wire is drawn by updateTree
  const box = document.createElement("div");
  box.className = "wires";
  box.innerHTML = `<b aria-label="Level ${EVOLVE_AT[2]}">${EVOLVE_AT[2]}</b><svg viewBox="0 0 80 10" preserveAspectRatio="none" aria-hidden="true"><path d="M10 0V10M30 0V10M50 0V10M70 0V10M10 5H70"/><path id="elementWire"/></svg>`;
  tree.append(box);
  row(elementIds.map((_, i) => ["element", i]), 1);
  // Level 65: what the first part becomes. It follows from the first choice, whatever the element
  const last = document.createElement("div");
  last.className = "wires";
  last.innerHTML = `<b aria-label="Level ${EVOLVE_AT[3]}">${EVOLVE_AT[3]}</b><svg viewBox="0 0 80 10" preserveAspectRatio="none" aria-hidden="true"><path d="M10 0V5M30 0V5M50 0V5M70 0V5M10 5H70M20 5V10M60 5V10"/><path id="finalWire"/></svg>`;
  tree.append(last);
  row([["final", 0], ["final", 1]], 2);
  // Level 90: what the second part becomes, so the lines part again
  const end = document.createElement("div");
  end.className = "wires";
  end.innerHTML = `<b aria-label="Level ${EVOLVE_AT[4]}">${EVOLVE_AT[4]}</b><svg viewBox="0 0 80 10" preserveAspectRatio="none" aria-hidden="true"><path d="M20 0V5M60 0V5M10 10V5H30V10M50 10V5H70V10"/><path id="masterWire"/></svg>`;
  tree.append(end);
  row([0, 1, 2, 3].map((i) => ["master", i]), 1);
  // Level 100: what the element becomes. All ends meet once more, as above the elements
  const peak = document.createElement("div");
  peak.className = "wires";
  peak.innerHTML = `<b aria-label="Level ${EVOLVE_AT[5]}">${EVOLVE_AT[5]}</b><svg viewBox="0 0 80 10" preserveAspectRatio="none" aria-hidden="true"><path d="M10 0V10M30 0V10M50 0V10M70 0V10M10 5H70"/><path id="awakenWire"/></svg>`;
  tree.append(peak);
  row(elementIds.map((_, i) => ["awaken", i]), 1);
  // The second page grows like the first: your class on top, and from it the lines part to its four Ascendants
  const root = document.createElement("button");
  root.type = "button";
  root.tabIndex = -1;
  root.id = "shipRoot";
  root.className = "on";
  peakPage.append(root);
  // Level 150: the Ascendant of each element
  const sky = document.createElement("div");
  sky.className = "wires";
  sky.innerHTML = `<b aria-label="Level ${LAST_LEVEL}">${LAST_LEVEL}</b><svg viewBox="0 0 80 10" preserveAspectRatio="none" aria-hidden="true"><path d="M40 0V5M10 10V5H70V10M30 5V10M50 5V10"/><path id="shipWire"/></svg>`;
  peakPage.append(sky);
  shipList.forEach((s, ship) => {
    const button = document.createElement("button");
    button.type = "button";
    button.tabIndex = -1;
    button.style.gridColumn = "span 2";
    button.addEventListener("click", () => {
      button.blur();
      if (isTester()) testShip(ship);
      else if (!input.touch) askAscend(ship);
    });
    peakPage.append(button);
    shipNodes.push({ ship, button });
  });
  // The passive skills: from each Ascendant the lines part to its two. Levels go on counting from 150 (levelShown)
  const gifts = document.createElement("div"), giftLevel = levelShown(SKILL_AT[0], 0);
  gifts.className = "wires skills";
  gifts.innerHTML = `<b aria-label="Level ${giftLevel}">${giftLevel}</b><svg viewBox="0 0 80 10" preserveAspectRatio="none" aria-hidden="true">${"<path/>".repeat(shipList.length * 2)}</svg>`;
  peakPage.append(gifts);
  for (const skill of [0, 1]) shipList.forEach((_, ship) => {
    const button = document.createElement("button");
    button.type = "button";
    button.tabIndex = -1;
    button.addEventListener("click", () => {
      button.blur();
      if (isTester()) testSkill(ship, skill);
      else if (skillState(ship, skill) === "now" && !input.touch) evolve(skill);
    });
    peakPage.append(button);
    skillNodes.push({ ship, skill, button, wire: gifts.querySelectorAll("path")[ship * 2 + skill] });
  });
  // The gift of the element: both lines of an Ascendant meet again in one name
  const last2 = document.createElement("div"), lastLevel = levelShown(SKILL_AT[1], 0);
  last2.className = "wires gifts";
  last2.innerHTML = `<b aria-label="Level ${lastLevel}">${lastLevel}</b><svg viewBox="0 0 80 10" preserveAspectRatio="none" aria-hidden="true">${shipList.map(() => '<path class="fork"/><path class="way"/>').join("")}</svg>`;
  peakPage.append(last2);
  shipList.forEach((_, ship) => {
    const button = document.createElement("button");
    button.type = "button";
    button.tabIndex = -1;
    button.addEventListener("click", () => {
      button.blur();
      if (isTester()) testGift(ship);
    });
    peakPage.append(button);
    giftNodes.push({ ship, gift: ship, button, fork: last2.querySelectorAll(".fork")[ship], way: last2.querySelectorAll(".way")[ship] });
  });
  const note = document.createElement("p");
  note.id = "treeNote";
  note.innerHTML = "<span></span><em></em>";
  // A thumb cannot point, so a tap on a name only shows it, and this button picks it
  const pick = document.createElement("button");
  pick.id = "treePick";
  pick.type = "button";
  pick.className = "go idle";
  pick.addEventListener("click", () => { if (skillPreview !== null) { if (skillState(shipShown, skillPreview) === "now") evolve(skillPreview); } else if (shipPreview !== null) askAscend(shipPreview); else if (treePreview && nodeState(treePreview) === "now") evolve(treePreview.at(-1)); });
  info.append(note, pick);
}
// An element stands below whatever was chosen before it, a final form below its first part, a master form below its
// second, and an awakened element below its element. For the tester missing choices are filled in
function pathOf(path) {
  const evo = treeEvo();
  if (path[0] === "final") return [path[1], evo[0] === path[1] ? evo[1] ?? 0 : 0, evo[2] ?? 0, 0];
  if (path[0] === "master") return [path[1] >> 1, path[1] & 1, evo[2] ?? 0, 0, 0];
  if (path[0] === "awaken") return [evo[0] ?? 0, evo[1] ?? 0, path[1], 0, 0, 0];
  if (path[0] !== "element") return path;
  return [evo[0] ?? 0, evo[1] ?? 0, path[1]];
}
// Names you cannot pick let clicks through to the fight, so pointing is worked out here and not by the names
for (const type of ["pointermove", "pointerdown"]) addEventListener(type, (e) => {
  if (!input.help) return;
  const inside = (box) => e.clientX >= box.left && e.clientX <= box.right && e.clientY >= box.top && e.clientY <= box.bottom;
  // Rows that have left the page are still there, above or below it
  const over = inside(el("treeRows").getBoundingClientRect()) && [...treeNodes, ...shipNodes, ...skillNodes, ...giftNodes].find(({ button }) => button && inside(button.getBoundingClientRect()));
  if (!over && e.pointerType === "touch") return;
  treePreview = over?.path || null;
  skillPreview = over?.skill ?? null;
  giftPreview = over?.gift ?? null;
  shipPreview = skillPreview === null && giftPreview === null ? over?.ship ?? null : null;
  if (skillPreview !== null) shipShown = over.ship;
});
// Names let the wheel through too, so it is taken from the whole window
addEventListener("wheel", (e) => { if (input.help) el("treeRows").scrollTop += e.deltaY * (e.deltaMode ? 24 : 1); }, { passive: true });
const treeAtEnd = () => { const r = el("treeRows"); return r.scrollTop + r.clientHeight > r.scrollHeight - 12; };
// One page is as high as the rows of the tank, or what the window leaves. The edges fade as long as there is more behind them
function measureTree() {
  const r = el("treeRows"), [first] = r.children, left = r.scrollHeight - r.clientHeight - r.scrollTop;
  set("treePage", first.offsetHeight, (v) => r.style.setProperty("--page", v + "px"));
  set("treeBox", r.clientHeight, (v) => r.style.setProperty("--box", v + "px"));
  set("treeUp", Math.round(Math.min(28, r.scrollTop)), (v) => r.style.setProperty("--up", v + "px"));
  set("treeDown", Math.round(Math.max(0, Math.min(28, left))), (v) => r.style.setProperty("--down", v + "px"));
  setText("treeMore", treeAtEnd() ? "ASCENDED" : "Ascension");
  setClass("treeMore", "end", treeAtEnd());
}
// A ship keeps showing the way of the tank it was
const treeEvo = () => (player.ship === null ? player.evo : player.past || []);

// "on" chosen, "now" can be picked, "later" still possible, "lost" passed over
function nodeState(path) {
  const evo = treeEvo();
  if (path.some((choice, i) => i < evo.length && evo[i] !== choice)) return isTester() ? "later" : "lost";
  if (path.length <= evo.length) return "on";
  if (player.ship !== null) return isTester() ? "later" : "lost";
  return path.length === evo.length + 1 && pendingEvolution() ? "now" : "later";
}

// The names on the way through a part. A first part leads to its final form, a second one to its master form as well.
// Elements belong to every path, so they light only what they become themselves
function trailOf(path) {
  const id = classList[player.cls].id, [a, b] = path, ends = [];
  if (!path.length) return ends;
  if (path.length === 3 || path.length === 6) return [elementIds[path[2]], awakened[elementIds[path[2]]]].map((part) => partList[part].name);
  const first = evolutions[id][0][a];
  ends.push(first, finals[first]);
  const seconds = path.length > 1 && !(path.length === 4) ? [evolutions[id][1][a][b]] : evolutions[id][1][a];
  for (const second of seconds) ends.push(second, masters[second]);
  return ends.map((part) => partList[part].name);
}

function toggleTree(open = !input.help) {
  open &&= phase === "play" && !player.dead;
  if (open && !input.help) { // on the page where you are
    measureTree();
    treeJump = player.ship !== null || reachedTop() ? 3 : 0;
    el("treeRows").scrollTop = treeJump ? 1e4 : 0;
  }
  input.help = open;
}

el("treePad").addEventListener("click", (e) => { e.currentTarget.blur(); toggleTree(); });

const shipState = (i) => (player.ship !== null ? (player.ship === i ? "on" : isTester() ? "later" : "lost") : mayAscend(i) ? "now" : player.evo.length > 2 && player.evo[2] !== i && !isTester() ? "lost" : "later");
// The skills of a ship to choose from, for your class. Not every one has them yet
const skillsAt = (ship) => shipOf({ ship, cls: player.cls }).skills[0] || [];
function skillState(ship, i) {
  if (player.ship !== ship) return player.ship === null || isTester() ? "later" : "lost";
  if (player.evo.length) return player.evo[0] === i ? "on" : isTester() ? "later" : "lost";
  return pendingEvolution() ? "now" : "later";
}
// The gift of a ship, the same for all classes
const giftAt = (ship) => shipOf({ ship, cls: player.cls }).skills[1][0];
const giftState = (ship) => (player.ship === ship ? (player.evo.length > 1 ? "on" : "later") : player.ship === null || isTester() ? "later" : "lost");
// The second page: names, as on the first one. The picture above shows whatever is pointed at
function updateShipPage() {
  const mine = player.ship ?? player.evo[2], slim = el("treeRows").clientWidth < 600; // eight names side by side do not fit there: the two of an Ascendant stand one above the other
  // As on the first page, pointing at a name lights its way and dims the rest
  const lit = shipPreview ?? giftPreview ?? (skillPreview !== null ? shipShown : null);
  set("shipPage", [mine, player.cls, player.ship, player.evo, isTester(), profile.ships, reachedTop(), !!pendingEvolution(), shipShown, shipPreview, skillPreview, giftPreview, slim].join("/"), () => {
    el("shipRoot").textContent = classList[player.cls].name;
    for (const { ship, button } of shipNodes) {
      button.className = "ship " + shipState(ship);
      button.classList.toggle("look", lit === ship);
      button.classList.toggle("aside", lit !== null && lit !== ship);
      button.textContent = shipOf({ ship, cls: player.cls }).name;
    }
    el("shipWire").setAttribute("d", mine === undefined || !(player.ship !== null || reachedTop()) ? "" : `M40 0V5H${10 + 20 * mine}V10`);
    el("shipWire").setAttribute("class", "on");
    const gifts = el("tree").querySelector(".skills");
    gifts.classList.toggle("none", !shipList.some((_, ship) => skillsAt(ship).length));
    for (const { ship, skill, button, wire } of skillNodes) {
      const id = skillsAt(ship)[skill], state = skillState(ship, skill);
      button.hidden = !id;
      button.className = state;
      button.classList.toggle("look", skillPreview === skill && shipShown === ship);
      button.classList.toggle("trail", shipPreview === ship || (giftPreview === ship && !(player.ship === ship && player.evo.length && player.evo[0] !== skill)));
      button.classList.toggle("aside", lit !== null && (lit !== ship || (skillPreview ?? skill) !== skill));
      button.style.gridArea = slim ? `${5 + skill} / ${ship * 2 + 1} / auto / span 2` : `5 / ${ship * 2 + skill + 1}`; // a place of its own, because some have no skills yet
      wire.setAttribute("class", id ? state : "none");
      wire.setAttribute("d", slim ? `M${10 + 20 * ship} 0V10` : `M${10 + 20 * ship} 0V5H${5 + 20 * ship + 10 * skill}V10`);
      button.textContent = id ? skillList[id].name : "";
    }
    el("tree").querySelector(".gifts").style.gridRow = slim ? 7 : 6;
    for (const { ship, button, fork, way } of giftNodes) {
      const state = giftState(ship), x = 10 + 20 * ship, from = x - 5 + 10 * (player.evo[0] ?? 0);
      button.className = state;
      button.classList.toggle("look", giftPreview === ship);
      button.classList.toggle("trail", lit === ship && giftPreview === null);
      button.classList.toggle("aside", lit !== null && lit !== ship);
      button.style.gridArea = `${slim ? 8 : 7} / ${ship * 2 + 1} / auto / span 2`;
      button.textContent = skillList[giftAt(ship)].name;
      fork.setAttribute("class", "fork " + (state === "on" ? "later" : state));
      fork.setAttribute("d", slim ? `M${x} 0V10` : `M${x - 5} 0V5H${x + 5}V0M${x} 5V10`);
      way.setAttribute("class", "way " + (state === "on" ? "on" : "none"));
      way.setAttribute("d", state !== "on" ? "" : slim ? `M${x} 0V10` : `M${from} 0V5H${x}V10`);
    }
    for (const wire of gifts.querySelectorAll(".on")) wire.parentNode.append(wire); // gold above the rest
  });
}
function shipNote(i) {
  const s = shipOf({ ship: i, cls: player.cls }), state = shipState(i), sure = surely() && ascent.asked === i;
  return [`${s.name}. ${s.line}${state === "on" && !s.jet?.held ? ". Hold to charge" : ""}`, state === "now" ? (sure ? "Press again" : "You start over, without parts and stats") : state === "later" && !isTester() ? `Level ${LAST_LEVEL} with ${s.title.toLowerCase()}` : ""];
}

function updateTree() {
  if (player.dead) input.help = false;
  setClass("tree", "open", input.help);
  setClass("gear", "close", input.help);
  setClass("treePad", "now", !!pendingEvolution());
  set("treePadOpen", input.help, (v) => el("treePad").setAttribute("aria-expanded", v));
  set("gearName", input.help ? "Close the skill tree" : "Settings", (v) => el("gear").setAttribute("aria-label", v));
  if (!input.help) { treePreview = shipPreview = skillPreview = giftPreview = null; return; }
  measureTree();
  if (treeJump) { treeJump--; el("treeRows").scrollTop = 1e4; }
  updateShipPage();
  const id = classList[player.cls].id;
  const partAt = (path) => partList[nextParts(id, path.slice(0, -1))[path.at(-1)]];
  set("treeState", [id, treeEvo(), player.ship, isTester(), !!pendingEvolution()].join("/"), () => {
    for (const { path, button, wire } of treeNodes) {
      const state = nodeState(path);
      if (wire) { wire.setAttribute("class", state); continue; }
      button.className = state;
      button.textContent = path.length ? partAt(path).name : classList[player.cls].name;
    }
    const [a, b, element, grown, master, awake] = treeEvo();
    el("elementWire").setAttribute("d", element === undefined ? "" : `M${10 + 40 * a + 20 * b} 0V5H${10 + 20 * element}V10`);
    el("finalWire").setAttribute("d", grown === undefined ? "" : `M${10 + 20 * element} 0V5H${20 + 40 * a}V10`);
    el("masterWire").setAttribute("d", master === undefined ? "" : `M${20 + 40 * a} 0V5H${10 + 40 * a + 20 * b}V10`);
    el("awakenWire").setAttribute("d", awake === undefined ? "" : `M${10 + 40 * a + 20 * b} 0V5H${10 + 20 * element}V10`);
    for (const id of ["elementWire", "finalWire", "masterWire", "awakenWire"]) el(id).setAttribute("class", "on");
    for (const wire of document.querySelectorAll("#tree .on[d]")) wire.parentNode.append(wire); // gold above the rest
  });
  const shownPath = treePreview || treeEvo(), ship = treePreview ? null : skillPreview !== null ? shipShown : giftPreview ?? shipPreview ?? player.ship;
  const skillEvo = ship === null ? [] : skillPreview !== null ? [skillPreview] : giftPreview !== null ? [ship === player.ship ? player.evo[0] ?? 0 : 0, 0] : ship === player.ship ? player.evo : [];
  const skill = skillEvo.length && shipPreview === null ? skillList[skillEvo.length > 1 ? giftAt(ship) : skillsAt(ship)[skillEvo[0]]] : null; // the last one of them
  // Pointing at a part lights its whole path, from the first part to the last form, because the row of elements
  // hides which part leads to which form
  set("treeTrail", [id, treePreview, treeEvo(), isTester(), !!pendingEvolution()].join("/"), () => {
    const forms = treePreview ? trailOf(treePreview) : [];
    for (const { path, button } of treeNodes) {
      if (!button) continue;
      const lit = path.length > 0 && forms.includes(partAt(path).name);
      button.classList.toggle("trail", lit);
      button.classList.toggle("aside", forms.length > 0 && path.length > 0 && !lit);
    }
  });
  const canPick = !!(input.touch && !isTester() && (giftPreview !== null ? false : skillPreview !== null ? skillState(ship, skillPreview) === "now" : ship !== null ? shipState(ship) === "now" : treePreview && nodeState(treePreview) === "now"));
  set("treeNote", [id, shownPath, canPick, !!treePreview, ship, skill?.name, ship !== null && shipNote(ship)].join("/"), () => {
    const [line, cost] = el("treeNote").children;
    if (ship !== null) {
      [line.textContent, cost.textContent] = skill ? [skill.line, skill.cost] : shipNote(ship);
      el("treePick").classList.toggle("idle", !canPick);
      if (canPick) el("treePick").textContent = skill ? "Choose " + skill.name : surely() && ascent.asked === ship ? "Press again" : "Ascend";
      return;
    }
    line.textContent = shownPath.length ? partAt(shownPath).line : classList[player.cls].line;
    cost.textContent = shownPath.length ? partAt(shownPath).cost : "";
    el("treePick").classList.toggle("idle", !canPick);
    if (canPick) el("treePick").textContent = "Choose " + partAt(shownPath).name;
    for (const { path, button } of treeNodes) button?.classList.toggle("look", input.touch && !!treePreview && path.join() === treePreview.join());
  });
  // Your health steps aside when the names or the description would reach it, whatever the window, the font or the tools of the tester
  if (frames % 6 === 0) {
    const bars = el("vitals").getBoundingClientRect();
    const reach = Math.max(...[...document.querySelectorAll("#treeRows, #treeMore, #treePick:not(.idle), #treeNote")].map((e) => e.getBoundingClientRect()).filter((b) => b.right > bars.left - 8 && b.left < bars.right + 8).map((b) => b.bottom));
    setClass("dock", "tight", reach > bars.top - 8);
  }
  if (ship !== null) { paintTankOn(treePicture, shipModel(ship, calmMotion.matches ? 0 : Math.sin(time * 1.2) * 0.5, skillEvo), paintOf(net), treePicture.clientHeight / (skillEvo.length > 1 ? 136 : 108), skillEvo.length > 1 ? 26 : 16, 1); return; }
  const turn = calmMotion.matches ? 0 : Math.sin(time * 1.2) * 0.5;
  paintTankOn(treePicture, { cls: player.cls, evo: shownPath, angle: 0.55 + turn, bodyAngle: 0.25 }, paintOf(net), treePicture.clientHeight / (shownPath.length > 5 ? 138 : shownPath.length > 3 ? 126 : shownPath.length > 2 ? 96 : 84), 5, 1);
}
