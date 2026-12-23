// The skill tree (Tab, or the settings on a touch screen): everything your class can become, as names joined
// by thin lines, under one picture of your tank. Your path is gold, what you can pick now is white, the rest is dim.
// Pointing at any part shows it on the tank and says what it does in the one line below the tree.
// It is longer than the window: the wheel, a thumb or the word below it move it, and what leaves fades away. The first page
// is the tank, the second one Ascension (ascend.js): what each element becomes at level 150.
// The fight goes on behind it, and you can still move and shoot.

const treeNodes = []; // { path, button } or { path, wire }
const shipNodes = []; // { ship, button, picture, name, attack }
let shipPreview = null; // the ship pointed at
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
  // Level 150: the Ascendant of each element, for your class
  const sky = document.createElement("div");
  sky.className = "wires";
  sky.innerHTML = `<b aria-label="Level ${LAST_LEVEL}">${LAST_LEVEL}</b><svg viewBox="0 0 80 10" preserveAspectRatio="none" aria-hidden="true"><path d="M10 0V10M30 0V10M50 0V10M70 0V10"/><path id="shipWire"/></svg>`;
  peakPage.append(sky);
  shipList.forEach((s, ship) => {
    const button = document.createElement("button"), picture = document.createElement("canvas"), name = document.createElement("strong"), attack = document.createElement("small");
    button.type = "button";
    button.tabIndex = -1;
    button.append(picture, name, attack);
    button.addEventListener("click", () => {
      button.blur();
      if (isTester()) testShip(ship);
      else if (!input.touch) askAscend(ship);
    });
    peakPage.append(button);
    shipNodes.push({ ship, button, picture, name, attack });
  });
  const note = document.createElement("p");
  note.id = "treeNote";
  note.innerHTML = "<span></span><em></em>";
  // A thumb cannot point, so a tap on a name only shows it, and this button picks it
  const pick = document.createElement("button");
  pick.id = "treePick";
  pick.type = "button";
  pick.className = "go idle";
  pick.addEventListener("click", () => { if (shipPreview !== null) askAscend(shipPreview); else if (treePreview && nodeState(treePreview) === "now") evolve(treePreview.at(-1)); });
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
  const over = inside(el("treeRows").getBoundingClientRect()) && [...treeNodes, ...shipNodes].find(({ button }) => button && inside(button.getBoundingClientRect()));
  if (!over && e.pointerType === "touch") return;
  treePreview = over && over.ship === undefined ? over.path : null;
  shipPreview = over ? over.ship ?? null : null;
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
  setText("treeMore", treeAtEnd() ? "\u2303 Level 1 to 100" : "Ascension \u2304");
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
    el("treeRows").scrollTop = player.ship !== null || reachedTop() ? 1e4 : 0;
  }
  input.help = open;
}

el("treePad").addEventListener("click", (e) => { e.currentTarget.blur(); toggleTree(); });

const shipState = (i) => (player.ship !== null ? (player.ship === i ? "on" : isTester() ? "later" : "lost") : mayAscend(i) ? "now" : player.evo.length > 2 && player.evo[2] !== i && !isTester() ? "lost" : "later");
// The second page. Only the ship pointed at, or your own, moves
function updateShipPage() {
  const seen = el("treeRows").getBoundingClientRect().bottom > shipNodes[0].button.getBoundingClientRect().top;
  const mine = player.ship ?? player.evo[2];
  set("shipPage", [mine, player.cls, player.ship, isTester(), profile.ships, reachedTop()].join("/"), () => {
    for (const { ship, button, name, attack } of shipNodes) {
      button.className = "ship " + shipState(ship);
      const own = shipOf({ ship, cls: player.cls });
      name.textContent = own.name;
      attack.textContent = own.attack;
    }
    el("shipWire").setAttribute("d", mine === undefined || !(player.ship !== null || reachedTop()) ? "" : `M${10 + 20 * mine} 0V10`);
    el("shipWire").setAttribute("class", "on");
  });
  if (!seen) return;
  for (const { ship, button, picture } of shipNodes) {
    const alive = (shipPreview ?? player.ship) === ship && !calmMotion.matches;
    button.classList.toggle("look", shipPreview === ship);
    const look = alive ? "" : [player.cls, picture.clientWidth, picture.clientHeight, net.color, net.turret, net.stamp].join();
    if (look && picture.dataset.look === look) continue;
    picture.dataset.look = look;
    paintTankOn(picture, shipModel(ship, alive ? Math.sin(time * 1.2) * 0.5 : 0), paintOf(net), Math.min(picture.clientHeight / 98, picture.clientWidth / 104), 14, 1);
  }
}
function shipNote(i) {
  const s = shipOf({ ship: i, cls: player.cls }), state = shipState(i), sure = surely() && ascent.asked === i;
  return [`${s.name}. ${s.line}${state === "on" && !s.jet?.held ? ". Hold to charge" : ""}`, state === "now" ? (sure ? "Press again" : "Level 1 again, without parts and stats") : state === "later" && !isTester() ? `Level ${LAST_LEVEL} with ${s.title.toLowerCase()}` : ""];
}

function updateTree() {
  if (player.dead) input.help = false;
  setClass("tree", "open", input.help);
  setClass("gear", "close", input.help);
  setClass("treePad", "now", !!pendingEvolution());
  set("treePadOpen", input.help, (v) => el("treePad").setAttribute("aria-expanded", v));
  set("gearName", input.help ? "Close the skill tree" : "Settings", (v) => el("gear").setAttribute("aria-label", v));
  if (!input.help) { treePreview = shipPreview = null; return; }
  measureTree();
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
  const shownPath = treePreview || treeEvo(), ship = treePreview ? null : shipPreview ?? player.ship;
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
  const canPick = !!(input.touch && !isTester() && (ship !== null ? shipState(ship) === "now" : treePreview && nodeState(treePreview) === "now"));
  set("treeNote", [id, shownPath, canPick, !!treePreview, ship, ship !== null && shipNote(ship)].join("/"), () => {
    const [line, cost] = el("treeNote").children;
    if (ship !== null) {
      [line.textContent, cost.textContent] = shipNote(ship);
      el("treePick").classList.toggle("idle", !canPick);
      if (canPick) el("treePick").textContent = surely() && ascent.asked === ship ? "Press again" : "Ascend";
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
  if (ship !== null) { paintTankOn(treePicture, shipModel(ship, calmMotion.matches ? 0 : Math.sin(time * 1.2) * 0.5), paintOf(net), treePicture.clientHeight / 102, 12, 1); return; }
  const turn = calmMotion.matches ? 0 : Math.sin(time * 1.2) * 0.5;
  paintTankOn(treePicture, { cls: player.cls, evo: shownPath, angle: 0.55 + turn, bodyAngle: 0.25 }, paintOf(net), treePicture.clientHeight / (shownPath.length > 5 ? 138 : shownPath.length > 3 ? 126 : shownPath.length > 2 ? 96 : 84), 5, 1);
}
