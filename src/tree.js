// The skill tree (Tab, or the corner button): everything your class can become, painted as your own
// tank. Your path is gold, what you can pick now is lit, what you passed over fades away.
// The fight goes on behind it, and you can still move and shoot.

const treeNodes = []; // { path, button, picture, name, line, cost, wire }
{
  const tree = el("tree").firstElementChild;
  const row = (paths, size) => paths.forEach((path) => {
    const button = document.createElement("button");
    button.type = "button";
    button.style.gridColumn = `span ${size}`;
    button.innerHTML = "<canvas></canvas><strong></strong><span></span><em></em>";
    // Picks this part, when it is the next step of your path
    button.addEventListener("click", () => { if (nodeState(path) === "now") evolve(path.at(-1)); button.blur(); });
    tree.append(button);
    const [picture, name, line, cost] = ["canvas", "strong", "span", "em"].map((tag) => button.querySelector(tag));
    treeNodes.push({ path, button, picture, name, line, cost });
  });
  // Lines from each parent to its two children, with the level they need
  const wires = (parents, level) => {
    const box = document.createElement("div");
    box.className = "wires";
    box.innerHTML = `<b>Level ${level}</b><svg viewBox="0 0 80 10" preserveAspectRatio="none" aria-hidden="true"></svg>`;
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
  row([[]], 4);
  wires([[]], EVOLVE_AT[0]);
  row([[0], [1]], 2);
  wires([[0], [1]], EVOLVE_AT[1]);
  row([[0, 0], [0, 1], [1, 0], [1, 1]], 1);
}

// "on" chosen, "now" can be picked, "later" still possible, "lost" passed over
function nodeState(path) {
  const evo = player.evo;
  if (path.some((choice, i) => i < evo.length && evo[i] !== choice)) return "lost";
  if (path.length <= evo.length) return "on";
  return path.length === evo.length + 1 && pendingEvolution() ? "now" : "later";
}

function toggleTree(open = !input.help) {
  input.help = open && phase === "play" && !player.dead;
}
el("treeButton").addEventListener("click", (e) => { toggleTree(); e.currentTarget.blur(); });

function updateTree() {
  if (player.dead) input.help = false;
  setClass("tree", "open", input.help);
  set("treeOpen", input.help, (v) => el("treeButton").setAttribute("aria-pressed", String(v)));
  if (!input.help) return;
  const id = classOf(player).id;
  set("treeState", [id, player.evo, !!pendingEvolution()].join("/"), () => {
    for (const { path, button, wire, name, line, cost } of treeNodes) {
      const state = nodeState(path);
      if (wire) { wire.setAttribute("class", state); continue; }
      button.className = state;
      const part = path.length ? partList[evolutions[id][path.length - 1][path.at(-1)]] : { name: classOf(player).name, line: "", cost: "" };
      name.textContent = part.name;
      line.textContent = part.line;
      cost.textContent = part.cost;
      button.tabIndex = -1; // Tab closes the tree
    }
    for (const wire of document.querySelectorAll("#tree .on[d]")) wire.parentNode.append(wire); // gold above the rest
  });
  const zoomTo = calmMotion.matches ? 0 : Math.sin(time * 1.2) * 0.5;
  for (const { path, picture } of treeNodes) {
    if (!picture) continue;
    // Only the tank you are, and those you can pick, look around; the others are painted once
    const alive = path.join() === player.evo.join() || nodeState(path) === "now";
    const look = alive ? "" : [id, net.color, net.turret, picture.clientWidth, picture.clientHeight].join();
    if (look && picture.dataset.look === look) continue;
    picture.dataset.look = look;
    paintTankOn(picture, { cls: player.cls, evo: path, angle: 0.55 + (alive ? zoomTo : 0), bodyAngle: 0.25 }, paintOf(net),
      Math.min(picture.clientHeight / 72, picture.clientWidth / 88), 10, 1);
  }
}
