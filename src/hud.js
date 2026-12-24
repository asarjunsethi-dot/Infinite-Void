// Everything on the glass: health, level, the four stats, messages. Plain page elements, so text
// stays sharp. Each value is written only when it changes.
// Rule for this file: show a thing only while it is useful. The stats appear when there is a point
// to spend, and again with U. The open skill tree hides them. Everything about controls is in the settings (settings.js).

const el = (id) => document.getElementById(id);
const shown = new Map();
function set(id, value, apply) {
  if (shown.get(id) === value) return;
  shown.set(id, value);
  apply(value);
}
// A quick swell on something that just changed for the better
const pop = (node, size = 1.35) => { if (!calmMotion.matches) node.animate([{ scale: size }, { scale: 1 }], { duration: 220, easing: "ease-out" }); };
const setText = (id, text) => set(id, text, () => { el(id).textContent = text; });
const setClass = (id, name, on) => set(id + "." + name, on, () => el(id).classList.toggle(name, on));

const tiles = statList.map((s, i) => {
  const tile = document.createElement("button");
  tile.type = "button";
  tile.innerHTML = `<kbd data-key="stat${i}"></kbd><strong>${s.name}</strong><i>${"<b></b>".repeat(MAX_RANK)}</i><small></small>`;
  tile.addEventListener("click", () => { upgradeStat(i); tile.blur(); });
  el("stats").append(tile);
  return { s, tile, pips: [...tile.querySelectorAll("b")], note: tile.querySelector("small") };
});

// Evolution: two cards (four for the elements) with your own tank wearing each part. They take the place of the stat tiles,
// with keys of their own so a quick upgrade can never choose one by accident.
const cards = [0, 1, 2, 3].map((i) => {
  const card = document.createElement("button");
  card.type = "button";
  card.innerHTML = `<kbd data-key="evolve${i}"></kbd><canvas></canvas><strong></strong><span></span><em></em>`;
  card.addEventListener("click", () => { evolve(i); card.blur(); });
  el("evolve").append(card);
  const [name, line, cost] = ["strong", "span", "em"].map((tag) => card.querySelector(tag));
  return { card, picture: card.querySelector("canvas"), name, line, cost };
});
// Points can be saved up for as long as you like. The tiles and cards show when there is something new
// to choose, leave again when you do not use them, and come back with U or a tap on the line that stays.
const STATS_TIME = 5, CARDS_TIME = 8; // seconds without using them; the cards have more to read
const upgrades = { until: 0, seen: "" };
const upgradesOpen = () => time < upgrades.until;
function toggleUpgrades(open = !upgradesOpen()) { upgrades.until = open ? time + (choicesNow() ? CARDS_TIME : STATS_TIME) : 0; }
// A tile or its key. Never while the skill tree hides the tiles, so no point is spent unseen
function upgradeStat(i) {
  if (input.help) return;
  spendPoint(statList[i].id);
  if (isTester()) toggleUpgrades(true); // for others watchUpgrades sees the points change
}
el("points").addEventListener("click", (e) => { toggleUpgrades(); e.currentTarget.blur(); });
function watchUpgrades() {
  const now = player.dead ? "" : [build.points, choicesNow()].join();
  const fresh = now !== upgrades.seen && (build.points > 0 || choicesNow());
  upgrades.seen = now;
  // Only the cards wait for a pointer: the mouse is also the aim, and would keep the tiles there for a whole fight
  const pointing = upgradesOpen() && document.querySelector("#evolve:hover") && !input.touch;
  if (now && (fresh || pointing)) toggleUpgrades(true);
}

function updateEvolution() {
  const options = player.dead ? null : choicesNow(), last = options?.[0] === "ascend";
  setClass("evolve", "open", !!options && !input.help && upgradesOpen()); // the open tree offers the same choice
  set("options", options ? options.join() + (last && surely()) : "", () => options && cards.forEach(({ card }, i) => {
    const id = options[i];
    card.hidden = !id;
    if (!id) return;
    const part = last ? ascendCard() : partList[id] || skillList[id];
    cards[i].name.textContent = part.name;
    cards[i].line.textContent = part.line;
    cards[i].cost.textContent = part.cost;
  }));
  setClass("evolve", "four", options?.length === 4);
  if (options && !input.help) cards.slice(0, options.length).forEach(({ picture }, i) => {
    const turn = calmMotion.matches ? 0 : Math.sin(time * 1.2) * 0.5;
    if (last) { paintTankOn(picture, shipModel(player.evo[2], turn), paintOf(net), picture.clientHeight / 98, 12, 1); return; }
    if (player.ship !== null) { const n = player.evo.length; paintTankOn(picture, shipModel(player.ship, turn, [...player.evo, i]), paintOf(net), picture.clientHeight / (n ? 136 : 108), n ? 26 : 16, 1); return; }
    paintTankOn(picture, { cls: player.cls, evo: [...player.evo, i], angle: 0.55 + turn, bodyAngle: 0.25 }, paintOf(net), picture.clientHeight / (options.length === 1 ? 126 : options.length > 2 ? 96 : 84), 5, 1);
  });
  return !!options;
}

// What there is to choose now: parts, or at the very end the Ascendant (ascend.js)
const choicesNow = () => pendingEvolution() || (canAscend() ? ["ascend"] : null);
const ascendCard = () => {
  const s = shipOf({ ship: player.evo[2], cls: player.cls });
  return { name: surely() ? "Press again" : "Ascend", line: `Level 1 again, as a tank of ${s.title.toLowerCase()}: ${s.name}, ${s.attack}`, cost: "Parts and stats are lost" };
};

const banner = { text: "", until: 0 };
function showBanner(text, seconds = 2.5) {
  banner.text = text;
  banner.until = time + seconds;
}

// One line in the very first life, for what nobody would guess. It names the keys in use.
const HINT_KEY = "infinite-void-hinted", HINT_TIME = 14; // seconds
let hintUntil = 0;
function startHint() {
  try {
    if (localStorage.getItem(HINT_KEY)) return;
    localStorage.setItem(HINT_KEY, "1");
  } catch { if (hintUntil) return; /* storage can be blocked; then once for each visit */ }
  hintUntil = time + HINT_TIME;
}
function updateHint() {
  if (player.dead) hintUntil = Math.min(hintUntil, time);
  const show = time < hintUntil && !input.help;
  const keysNow = ["focus", "auto", "tree"].map((id) => nameOfKey(binds[id]));
  set("hint", show && (input.touch ? "touch" + prefs.swap : keysNow.join()), (v) => {
    el("hint").replaceChildren();
    if (!v) return;
    if (input.touch) { el("hint").textContent = prefs.swap ? "Right thumb moves. Left thumb aims and shoots, a tap shoots at the nearest target." : "Left thumb moves. Right thumb aims and shoots, a tap shoots at the nearest target."; return; }
    ["focus", "auto fire", "skill tree", "settings"].forEach((what, i) => {
      const part = document.createElement("span"), key = document.createElement("b");
      key.textContent = keysNow[i] || "Escape";
      part.append(key, what);
      el("hint").append(part);
    });
  });
}

// The long shield of a new player: how much is left. A click drops it, for those who want to fight
el("rookie").addEventListener("click", (e) => { player.rookieUntil = time; e.currentTarget.blur(); });
function updateRookie() {
  const left = player.rookie && !player.dead ? Math.ceil(player.rookieUntil - time) : 0;
  setClass("rookie", "open", left > 0);
  setText("rookieTime", left > 0 ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}` : "");
}

// Frames of the last half second, for the number in the corner
const pace = { from: 0, count: 0 };
function countFrames(now) {
  pace.count++;
  if (now - pace.from < 500) return;
  setText("fps", prefs.counter ? String(Math.round(1000 * pace.count / (now - pace.from))) : "");
  pace.from = now;
  pace.count = 0;
}

function updateHud() {
  // Health, level and experience
  const full = build.level >= topLevel(player);
  set("level", levelShown(build.level, player.ship), (v) => {
    if (v > (el("level").textContent || v)) pop(el("level"), 1.7);
    el("level").textContent = v;
  });
  set("life", (100 * player.hp / tune.health).toFixed(1), (v) => { el("life").style.width = el("lost").style.width = v + "%"; });
  set("guard", hasPart(player, "shield") ? (100 * player.guard).toFixed(0) : "0", (v) => { el("guard").style.width = v + "%"; });
  set("xp", (full ? 100 : 100 * build.xp / levelCost(build.level)).toFixed(1), (v) => { el("xp").style.width = v + "%"; });
  setClass("dock", "low", !player.dead && player.hp <= combat.low * tune.health);

  // Stats
  watchUpgrades();
  const evolving = updateEvolution();
  updateTree();
  updateBoard();
  updateRookie();
  updateTest();
  updateHint();
  updateThumbs();
  const canSpend = !evolving && (isTester() || build.points > 0);
  setClass("stats", "open", canSpend && !input.help && upgradesOpen());
  setText("pointsText", input.help || player.dead ? "" : evolving ? (canAscend() ? "Ascend" : "Evolve") : isTester() ? "Stats" : canSpend ? (build.points === 1 ? "1 upgrade" : build.points + " upgrades") : "");
  set("ranks", JSON.stringify([build.stats, canSpend, isTester(), player.cls, player.evo, player.ship]), () => {
    for (const { s, tile, pips, note } of tiles) {
      const rank = build.stats[s.id] || 0;
      if (rank > pips.filter((p) => p.classList.contains("on")).length) pop(tile, 1.08);
      tile.disabled = !canSpend || (rank >= MAX_RANK && !isTester());
      pips.forEach((p, i) => p.classList.toggle("on", i < rank));
      note.textContent = s.note(s.effect(rank, classOf(player)), classOf(player));
      tile.setAttribute("aria-label", `${s.name}, rank ${rank} of ${MAX_RANK}, ${note.textContent}`);
    }
  });

  // One line of state above the dock
  setText("state", player.dead ? "" : casedNow(player) ? "Safe in the ice" : aloft(player) ? "Flying" : airReady() && !input.touch ? `${nameOfKey(binds.fly)} to fly` : input.auto && !input.touch ? "Auto fire" : player.hidden ? "Hidden" : stunnedNow(player) ? "Stunned" : heldNow(player) ? "Frozen" : aflame(player) ? "Burning" : chillOf(player) < 0.98 ? (lockedNow(player) ? "Slowed, healing halved" : "Slowed") : lockedNow(player) ? "Healing halved" : player.rock === 1 ? "Behind stone" : player.inBush ? "Stay still to hide" : "");

  set("banner", !player.dead && time < banner.until ? banner.text : "", (v) => {
    el("banner").textContent = v;
    if (v) pop(el("banner"), 1.1);
  });
}
