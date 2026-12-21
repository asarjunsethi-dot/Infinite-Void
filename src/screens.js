// The screens around a fight: title and knocked out. Both use the same class cards, and every tank
// on them is painted by the game's own drawing code, so models never differ from the arena.
// phase is "loading", "title" or "play". A knocked out player is still in "play".

const profile = { name: "", color: net.color, cls: 0 };
const PROFILE_KEY = "infinite-void-profile";
try {
  const saved = JSON.parse(localStorage.getItem(PROFILE_KEY));
  if (saved) {
    profile.name = cleanName(saved.name);
    if (playerColors[saved.color]) profile.color = saved.color;
    if (classList[saved.cls]) profile.cls = saved.cls;
  }
} catch { /* storage can be blocked; the choices then last until the page closes */ }

const spareName = net.name; // used when the name is left empty
applyProfile();

function applyProfile() {
  net.name = profile.name || spareName;
  net.color = profile.color;
  try { localStorage.setItem(PROFILE_KEY, JSON.stringify(profile)); } catch { /* see above */ }
}

// ---------- Tanks painted on the page ----------
// zoom is pixels per world unit
function paintTankOn(canvas, tank, colors, zoom) {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (!w || !h) return;
  const dpr = window.devicePixelRatio || 1;
  if (canvas.width !== Math.round(w * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
  const main = ctx;
  ctx = canvas.getContext("2d");
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(dpr * zoom, 0, 0, dpr * zoom, dpr * w / 2, dpr * (h / 2 + 8 * zoom));
  try { paintBlock({ x: 0, y: 0, vx: 0, vy: 0, ...tank }, colors); } finally { ctx = main; }
}

// ---------- Class cards ----------
const cardSets = [];
function buildCards(holder, group) {
  const cards = classList.map((c, i) => {
    const card = document.createElement("label");
    card.className = "card";
    const pick = document.createElement("input");
    pick.type = "radio";
    pick.name = group;
    pick.addEventListener("change", () => chooseClass(i));
    const picture = document.createElement("canvas");
    const name = document.createElement("strong");
    name.textContent = c.name;
    const line = document.createElement("span");
    line.textContent = c.line;
    card.append(pick, picture, name, line);
    holder.append(card);
    return { pick, picture };
  });
  cardSets.push({ holder, cards });
}
buildCards(el("titleClasses"), "titleClass");
buildCards(el("downClasses"), "downClass");

function paintCards(holder) {
  const set = cardSets.find((s) => s.holder === holder);
  set.cards.forEach(({ picture }, i) => {
    // The chosen tank looks around; the others hold still and are painted only when they change
    const look = i === profile.cls ? "" : [profile.color, picture.clientWidth, picture.clientHeight].join();
    if (look && picture.dataset.look === look) return;
    picture.dataset.look = look;
    const sweep = i === profile.cls && !calmMotion.matches ? Math.sin(time * 1.4) * 0.5 : 0;
    paintTankOn(picture, { cls: i, angle: 0.55 + sweep, bodyAngle: 0.25 }, playerColors[profile.color], Math.min(picture.clientHeight / 66, picture.clientWidth / 84));
  });
}

// Bars that compare the chosen class with the best class in each trait
const traits = [
  ["Health", (c) => c.health],
  ["Damage", (c) => c.damage * c.pellets / c.rate],
  ["Range", (c) => c.range],
  ["Speed", (c) => c.speed - 200],
];
const traitBars = traits.map(([label, value]) => {
  const row = document.createElement("div");
  const text = document.createElement("span");
  text.textContent = label;
  const track = document.createElement("i");
  const fill = document.createElement("b");
  track.append(fill);
  row.append(text, track);
  el("traits").append(row);
  const best = Math.max(...classList.map(value));
  return (c) => { fill.style.width = (100 * value(c) / best).toFixed(0) + "%"; };
});

function chooseClass(i) {
  profile.cls = i;
  for (const { cards } of cardSets) cards[i].pick.checked = true;
  traitBars.forEach((show) => show(classList[i]));
  applyProfile();
}

// ---------- Colors and name ----------
const swatches = playerColors.map((c, i) => {
  const swatch = document.createElement("label");
  swatch.className = "swatch";
  swatch.style.setProperty("--top", c.top);
  swatch.style.setProperty("--side", c.side);
  const pick = document.createElement("input");
  pick.type = "radio";
  pick.name = "color";
  pick.setAttribute("aria-label", c.name);
  pick.addEventListener("change", () => chooseColor(i));
  swatch.append(pick);
  el("colors").append(swatch);
  return pick;
});
function chooseColor(i) {
  profile.color = i;
  swatches[i].checked = true;
  applyProfile();
}

el("name").placeholder = spareName;
el("name").value = profile.name;
el("name").addEventListener("input", (e) => { profile.name = cleanName(e.target.value); applyProfile(); });
chooseClass(profile.cls);
chooseColor(profile.color);

// ---------- Moving between screens ----------
function showScreen(id) {
  for (const screen of document.querySelectorAll(".screen")) screen.classList.toggle("open", screen.id === id);
  document.body.classList.toggle("playing", !id);
}

function openTitle() {
  if (phase === "play") net.send("bye", { id: net.id });
  phase = "title";
  player.away = player.dead = true;
  releaseInput();
  showScreen("title");
}

function enterArena(firstLife) {
  document.activeElement?.blur();
  phase = "play";
  player.away = false;
  player.cls = profile.cls;
  applyBuild();
  respawn(firstLife);
  startLife();
  showScreen(null);
}

el("titleForm").addEventListener("submit", (e) => { e.preventDefault(); if (phase === "title") enterArena(true); });
el("respawn").addEventListener("click", () => { if (canReturn()) enterArena(false); });
el("toTitle").addEventListener("click", openTitle);
const canReturn = () => phase === "play" && player.dead && time >= player.respawnAt;

// Keys on the screens: 1 to 4 choose a class, Enter or Space starts
addEventListener("keydown", (e) => {
  const typing = e.target === el("name");
  const onScreen = phase === "title" || (phase === "play" && player.dead);
  if (!onScreen || typing || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
  const n = /^(?:Digit|Numpad)([1-4])$/.exec(e.code);
  if (n) chooseClass(n[1] - 1);
  // A focused button or link handles its own Enter and Space
  if ((e.code === "Enter" || e.code === "Space") && e.target.tagName !== "BUTTON") {
    e.preventDefault();
    if (phase === "title") enterArena(true);
    else if (canReturn()) enterArena(false);
  }
});

// ---------- The life that just ended ----------
const life = { start: 0, kos: 0, xp: 0, level: 1 };
function startLife() { Object.assign(life, { start: time, kos: 0, xp: 0 }); }

function showKnockOut(killer, crashed) {
  const secs = Math.floor(time - life.start);
  el("downTitle").textContent = killer ? killer.name : crashed ? "You crashed" : "Knocked out";
  el("downBy").textContent = killer ? `knocked you out · level ${killer.level || 1} ${classOf(killer).name}` : crashed ? "Shapes hit back when you ram them" : "Your opponent has left";
  el("killer").hidden = !killer;
  life.killer = killer && { cls: killer.cls, colors: playerColors[killer.color] || playerColors[0] };
  el("lifeTime").textContent = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}`;
  el("lifeKos").textContent = life.kos;
  el("lifeXp").textContent = Math.round(life.xp);
  el("levelFrom").textContent = life.level;
  el("levelTo").textContent = build.level;
  showScreen("down");
}

let titleTime = 0, loadShown = 0;
function updateScreens(dt) {
  if (phase === "loading") {
    // The bar rests at the connection step until the server answers or local mode takes over
    loadShown += dt;
    const ready = net.mode !== "starting";
    boot.show(ready ? 1 : Math.min(0.95, 0.7 + loadShown * 0.04), ready ? "Ready" : "Connecting to the arena");
    if (ready && loadShown > 0.5) openTitle();
  }
  if (phase === "title") {
    titleTime += dt;
    // The camera drifts over the live arena behind the title
    const a = titleTime * (calmMotion.matches ? 0 : 0.03) + 0.6;
    camera.x = Math.cos(a) * 900;
    camera.y = Math.sin(a) * 900;
    paintCards(el("titleClasses"));
    const n = net.remotes.size;
    setText("online", net.mode === "online" ? (n === 0 ? "Nobody is playing right now" : n === 1 ? "1 player in the arena" : `${n} players in the arena`)
      : `Local play only (${net.reason})`);
  }
  if (phase === "play" && player.dead) {
    paintCards(el("downClasses"));
    if (life.killer) paintTankOn(el("killer"), { cls: life.killer.cls, angle: 0.55, bodyAngle: 0.25 }, life.killer.colors, 1.4);
    const left = player.respawnAt - time;
    setText("respawn", left > 0 ? `Return in ${Math.ceil(left)}` : "Return to the arena");
    set("respawnReady", left <= 0, (ready) => {
      el("respawn").disabled = !ready;
      if (ready) el("respawn").focus({ preventScroll: true });
    });
    set("wait", (100 * Math.min(1, 1 - left / combat.respawn)).toFixed(0), (v) => el("respawn").style.setProperty("--done", v + "%"));
  }
}
