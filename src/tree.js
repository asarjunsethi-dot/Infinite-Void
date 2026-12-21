// The skill tree (Tab, or the settings on a touch screen): everything your class can become, as plain names joined
// by lines, under one picture of your tank. Your path is gold, what you can pick now is lit, what you
// passed over fades away. Pointing at a part you can pick shows it on the tank.
// The fight goes on behind it, and you can still move and shoot.

const treeNodes = []; // { path, button, name, line, cost } or { path, wire }
let treePicture = null, treePreview = null; // the picture on top, and the path pointed at
{
  const tree = el("tree").firstElementChild;
  const row = (paths, size) => paths.forEach((path) => {
    const button = document.createElement("button");
    button.type = "button";
    button.style.gridColumn = `span ${size}`;
    button.innerHTML = (path.length ? "" : "<canvas></canvas>") + "<strong></strong><span></span><em></em>";
    // Picks this part, when it is the next step of your path
    button.addEventListener("click", () => { if (nodeState(path) !== "now" && !net.alone) return; if (net.alone) testBuild(player.cls, path); else evolve(path.at(-1)); button.blur(); });
    button.addEventListener("pointerenter", () => { treePreview = path; });
    button.addEventListener("pointerleave", () => { treePreview = null; });
    tree.append(button);
    treePicture ||= button.querySelector("canvas");
    const [name, line, cost] = ["strong", "span", "em"].map((tag) => button.querySelector(tag));
    treeNodes.push({ path, button, name, line, cost });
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
  if (path.some((choice, i) => i < evo.length && evo[i] !== choice)) return net.alone ? "later" : "lost";
  if (path.length <= evo.length) return "on";
  if (net.alone) return "later";
  return path.length === evo.length + 1 && pendingEvolution() ? "now" : "later";
}

function toggleTree(open = !input.help) {
  input.help = open && phase === "play" && !player.dead;
}

function updateTree() {
  if (player.dead) input.help = false;
  setClass("tree", "open", input.help);
  setClass("gear", "close", input.help);
  set("gearName", input.help ? "Close the skill tree" : "Settings", (v) => el("gear").setAttribute("aria-label", v));
  if (!input.help) return;
  const id = classOf(player).id;
  set("treeState", [id, player.evo, net.alone, !!pendingEvolution()].join("/"), () => {
    for (const { path, button, wire, name, line, cost } of treeNodes) {
      const state = nodeState(path);
      if (wire) { wire.setAttribute("class", state); continue; }
      button.className = state;
      const part = path.length ? partList[evolutions[id][path.length - 1][path.at(-1)]] : { name: classOf(player).name, line: "", cost: "" };
      name.textContent = part.name;
      line.textContent = part.line;
      cost.textContent = part.cost;
      button.tabIndex = -1; // Tab is a game key
    }
    for (const wire of document.querySelectorAll("#tree .on[d]")) wire.parentNode.append(wire); // gold above the rest
  });
  const turn = calmMotion.matches ? 0 : Math.sin(time * 1.2) * 0.5;
  const evo = treePreview && (net.alone || nodeState(treePreview) === "now") ? treePreview : player.evo;
  paintTankOn(treePicture, { cls: player.cls, evo, angle: 0.55 + turn, bodyAngle: 0.25 }, paintOf(net), treePicture.clientHeight / 72, 10, 1);
}
