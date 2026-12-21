// Everything on the glass: health, level, the four stats, messages. Plain page elements, so text
// stays sharp. Each value is written only when it changes.
// Rule for this file: show a thing only while it is useful. The stats appear when there is a point
// to spend or Tab is held; the controls appear at the start or while Tab is held.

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

const statIcons = {
  power: "M9 1 17 9 9 17 1 9ZM9 6 6 9l3 3 3-3Z",
  tempo: "M1 3h5l5 6-5 6H1l5-6ZM9 3h4l5 6-5 6H9l5-6Z",
  armor: "M2 2h14v8l-7 7-7-7ZM5 5v4l4 4 4-4V5Z",
  speed: "M10 1 2 10h5l-1 7 9-10h-5Z",
};

const tiles = statList.map((s, i) => {
  const tile = document.createElement("button");
  tile.type = "button";
  tile.innerHTML = `<kbd>${i + 1}</kbd><svg viewBox="0 0 19 18" aria-hidden="true"><path fill-rule="evenodd" d="${statIcons[s.id]}"/></svg>` +
    `<strong>${s.name}</strong><i>${"<b></b>".repeat(MAX_RANK)}</i><small></small>`;
  tile.addEventListener("click", () => { spendPoint(s.id); tile.blur(); });
  el("stats").append(tile);
  return { s, tile, pips: [...tile.querySelectorAll("b")], note: tile.querySelector("small") };
});

const banner = { text: "", until: 0 };
function showBanner(text, seconds = 2.5) {
  banner.text = text;
  banner.until = time + seconds;
}

let learned = 0; // seconds since the player has both moved and shot
function updateHud(dt) {
  // Health, level and experience
  const hp = Math.ceil(player.hp), full = build.level >= MAX_LEVEL;
  setText("hp", hp);
  set("level", build.level, (v) => {
    if (v > (el("level").textContent || v)) pop(el("level"), 1.7);
    el("level").textContent = v;
  });
  set("life", (100 * player.hp / tune.health).toFixed(1), (v) => { el("life").style.width = el("lost").style.width = v + "%"; });
  set("xp", (full ? 100 : 100 * build.xp / levelCost(build.level)).toFixed(1), (v) => { el("xp").style.width = v + "%"; });
  setClass("dock", "low", !player.dead && player.hp <= combat.low * tune.health);

  // Stats
  const canSpend = build.points > 0;
  setClass("stats", "open", canSpend || input.help);
  setClass("stats", "help", input.help);
  setText("points", canSpend ? (build.points === 1 ? "1 upgrade" : build.points + " upgrades") : "");
  set("ranks", JSON.stringify([build.stats, canSpend, player.cls]), () => {
    for (const { s, tile, pips, note } of tiles) {
      const rank = build.stats[s.id] || 0;
      if (rank > pips.filter((p) => p.classList.contains("on")).length) pop(tile, 1.08);
      tile.disabled = !canSpend || rank >= MAX_RANK;
      pips.forEach((p, i) => p.classList.toggle("on", i < rank));
      note.textContent = s.note(s.effect(rank, classOf(player)), classOf(player));
      tile.setAttribute("aria-label", `${s.name}, rank ${rank} of ${MAX_RANK}, ${note.textContent}`);
    }
  });

  // Controls: shown until they have been used, then only with Tab
  if (input.used.move && input.used.fire) learned += dt;
  setClass("controls", "open", input.help || (learned < 2 && !canSpend && !player.dead));
  setClass("controls", "touch", input.touch);

  // One line of state above the dock
  setText("state", player.dead ? "" : input.auto ? "Auto fire" : player.hidden ? "Hidden" : player.inBush ? "Stay still to hide" : "");
  setText("net", netStatus());

  set("banner", !player.dead && time < banner.until ? banner.text : "", (v) => {
    el("banner").textContent = v;
    if (v) pop(el("banner"), 1.1);
  });
}
