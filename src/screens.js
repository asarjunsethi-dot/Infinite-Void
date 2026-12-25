// The screens around a fight: title and knocked out, each with only what a player decides there.
// The tanks on the title are painted by the game's own drawing code, so they match the arena.
// phase is "loading", "title" or "play". A knocked out player is still in "play".

const profile = { name: "", color: net.color, turret: net.color, stamp: 0, cls: 0, ships: [], before: null }; // before: the looks from before a name with its own colors (dress). ships: the ones earned by ascending (ascend.js). Only the skill tree offers them
const PROFILE_KEY = "infinite-void-profile";
try {
  const saved = JSON.parse(localStorage.getItem(PROFILE_KEY));
  if (saved) {
    profile.name = cleanName(saved.name);
    if (mayWear(profile.name, saved.color)) profile.color = saved.color;
    profile.turret = mayWear(profile.name, saved.turret) ? saved.turret : profile.color;
    if (inList(stampList, saved.stamp)) profile.stamp = saved.stamp;
    if (inList(classList, saved.cls)) profile.cls = saved.cls;
    const old = saved.before;
    if (old && mayWear("", old.color) && mayWear("", old.turret) && inList(stampList, old.stamp)) profile.before = { color: old.color, turret: old.turret, stamp: old.stamp };
    if (Array.isArray(saved.ships)) profile.ships = shipList.map((_, i) => i).filter((i) => saved.ships.includes(i));
  }
} catch { /* storage can be blocked; the choices then last until the page closes */ }

const spareName = net.name; // used when the name is left empty
dress();
applyProfile();

// A name with its own colors (ownColors in net.js) puts them on, and any other name brings the earlier looks back
function dress() {
  const own = ownOf(profile.name), { color, turret, stamp } = profile;
  if (!own === !profile.before) return;
  Object.assign(profile, own ? { color: own.color, turret: own.turret, stamp: stamp || own.stamp } : profile.before);
  profile.before = own ? { color, turret, stamp } : null;
}
function applyProfile() {
  net.name = profile.name || spareName;
  net.color = profile.color;
  net.turret = profile.turret;
  net.stamp = profile.stamp;
  try { localStorage.setItem(PROFILE_KEY, JSON.stringify(profile)); } catch { /* see above */ }
}

// ---------- Tanks painted on the page ----------
// zoom is pixels per world unit, drop how far below the middle the tank stands, to leave room for its height
function paintTankOn(canvas, tank, colors, zoom, drop = 8, scale = uiScale) {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (!w || !h) return;
  const dpr = (window.devicePixelRatio || 1) * scale;
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
  const main = ctx;
  ctx = canvas.getContext("2d");
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(dpr * zoom, 0, 0, dpr * zoom, dpr * w / 2, dpr * (h / 2 + drop * zoom));
  tankPictures.off = true; // larger than in the arena, so without its pictures
  try { paintBlock({ x: 0, y: 0, vx: 0, vy: 0, ...tank }, colors); } finally { ctx = main; tankPictures.off = false; }
}

// ---------- Classes ----------
const picks = classList.map((c, i) => {
  const choice = document.createElement("label");
  choice.className = "class";
  const pick = document.createElement("input");
  pick.type = "radio";
  pick.name = "class";
  pick.addEventListener("change", () => chooseClass(i));
  const picture = document.createElement("canvas");
  const name = document.createElement("span");
  name.textContent = c.name;
  choice.append(pick, picture, name);
  el("classes").append(choice);
  return { pick, picture };
});

function paintClasses() {
  picks.forEach(({ picture }, i) => {
    // The chosen tank looks around; the others hold still and are painted only when they change
    const look = i === profile.cls ? "" : [profile.color, profile.turret, profile.stamp, picture.clientWidth, picture.clientHeight, uiScale].join();
    if (look && picture.dataset.look === look) return;
    picture.dataset.look = look;
    const sweep = i === profile.cls && !calmMotion.matches ? Math.sin(time * 1.4) * 0.5 : 0;
    paintTankOn(picture, { cls: i, angle: 0.55 + sweep, bodyAngle: 0.25 }, paintOf(profile), Math.min(picture.clientHeight / 66, picture.clientWidth / 84));
  });
}

// Four bars for the chosen class. Gold is better than Normal, red is worse, white is about the same.
// Damage is per second, so slow heavy shots and fast light ones compare fairly.
const traits = [
  ["Health", (c) => c.health],
  ["Damage", (c) => c.damage * c.pellets / c.rate],
  ["Range", (c) => c.range],
  ["Speed", (c) => c.speed],
];
const traitBars = traits.map(([label, value]) => {
  const row = document.createElement("div");
  row.innerHTML = `${label}<i><b></b></i>`;
  el("traits").append(row);
  const fill = row.querySelector("b");
  const most = Math.max(...classList.map(value)), normal = value(classList[0]);
  return (c) => {
    const gain = value(c) / normal - 1;
    row.className = gain > 0.05 ? "better" : gain < -0.05 ? "worse" : "";
    row.setAttribute("aria-label", `${label}: ${gain > 0.05 ? "better than" : gain < -0.05 ? "worse than" : "same as"} Normal`);
    row.setAttribute("role", "img");
    fill.style.width = 100 * value(c) / most + "%";
  };
});

function chooseClass(i) {
  profile.cls = i;
  picks[i].pick.checked = true;
  setText("classLine", classList[i].line);
  traitBars.forEach((show) => show(classList[i]));
  applyProfile();
}

// ---------- Customize window and name ----------
// The body and the turret have a color each. Until they differ, the turret follows the body.
const swatches = {};
for (const part of ["color", "turret"]) {
  swatches[part] = playerColors.map((c, i) => {
    const swatch = document.createElement("label");
    swatch.className = c.only ? "swatch own" : "swatch";
    swatch.style.setProperty("--top", c.top);
    const pick = document.createElement("input");
    pick.type = "radio";
    pick.name = part;
    pick.setAttribute("aria-label", c.name);
    pick.addEventListener("change", () => choosePaint(part, i));
    swatch.append(pick);
    el(part === "color" ? "bodyColors" : "turretColors").append(swatch);
    return pick;
  });
}
function choosePaint(part, i) {
  if (part === "color" && profile.turret === profile.color) profile.turret = i;
  profile[part] = i;
  showPaint();
}
function showPaint() {
  el("custom").classList.toggle("owner", !!ownOf(profile.name)); // shows the swatches that belong to the name
  swatches.color[profile.color].checked = swatches.turret[profile.turret].checked = true;
  applyProfile();
  paintStamps();
}

// Stamps, each shown on a small square of your own colors
const stampPicks = stampList.map(({ name }, i) => {
  const swatch = document.createElement("label"), pick = document.createElement("input"), picture = document.createElement("canvas");
  swatch.className = "swatch";
  swatch.title = name;
  pick.type = "radio";
  pick.name = "stamp";
  pick.setAttribute("aria-label", name);
  pick.addEventListener("change", () => { profile.stamp = i; applyProfile(); paintStamps(); });
  picture.width = picture.height = 56;
  swatch.append(pick, picture);
  el("stamps").append(swatch);
  return { i, pick, picture };
});
function paintStamps() {
  const colors = paintOf(profile);
  for (const { i, pick, picture } of stampPicks) {
    pick.checked = profile.stamp === i;
    if (pick.checked) el("stamps").querySelector("legend").textContent = i ? stampList[i].name : "Stamp";
    const g = picture.getContext("2d");
    g.fillStyle = (colors.turret || colors).top; // the roof it sits on
    g.fillRect(0, 0, 56, 56);
    if (i) g.drawImage(stampOf({ ...colors, stamp: i }), 9, 9, 38, 38);
  }
}

el("name").placeholder = spareName;
el("name").value = profile.name;
el("name").addEventListener("input", (e) => { profile.name = cleanName(e.target.value); dress(); showPaint(); });
el("version").textContent = boot.version;
// What each update brought, in a few words. The full story is in CHANGELOG.md
const updates = [
  ["0.60.6", "A green magic circle under Niki"],
  ["0.60.5", "Niki is all black, with flat emeralds and an emerald star"],
  ["0.60.4", "Black purple with glowing emeralds, a gold barrel and a yellow stamp for Niki"],
  ["0.60.3", "Small fixes: aiming on phones, flying and tanks on top of each other"],
  ["0.60.2", "Boulders float around the tank and only come down to attack"],
  ["0.60.1", "Boulders circle the tank, flights last 2.5 seconds, stars and boulders hunt only players and bots"],
  ["0.60", "Fire Stars, Healing Orb, Rolling Boulders and Flight Tank at level 180"],
  ["0.59", "Scorcher, Breaker, Crusher and Squall pick a skill at level 165"],
  ["0.58.1", "Smoother on phones, and other players move more evenly"],
  ["0.58", "Javelin, Harpoon, Spire and Arrow pick a skill at level 165"],
  ["0.57", "Citadel and Cyclone pick a dome of glass at level 165"],
  ["0.56", "Caldera and Dreadnought pick a dome of glass at level 165"],
  ["0.55", "Monolith and Zephyr pick a passive skill at level 165"],
  ["0.53", "Ascendants count on from level 150, and the tree shows all their skills"],
  ["0.52", "Tide picks a passive skill at level 165: Cryostasis or Thermal Lock"],
  ["0.51", "Ember picks a passive skill at level 165: Ashen Recovery or Furnace"],
  ["0.50", "Ascendants: attacks that charge, new pictures of all tanks and attacks"],
  ["0.49", "Sixteen new tanks for Ascendants, one for every class and element"],
  ["0.48", "Sixteen attacks for Ascendants"],
  ["0.47", "Ascension: begin again at level 150"],
  ["0.46", "Parts attack the enemy you aim at first"],
  ["0.45", "New levels to evolve: 5, 15, 30, 50, 75 and 100"],
  ["0.44", "The wings of a Phoenix shoot their spines at enemies"],
  ["0.43", "Elements awaken, with skills that work by themselves"],
  ["0.42", "Smoother, and safer against cheaters"],
  ["0.41", "A clear new look for every screen"],
  ["0.40", "Music: a song for the title, the arena and the lake"],
  ["0.39", "Texts make room for each other, clearer on phones"],
  ["0.38", "Master forms"],
  ["0.37", "Mark helps far shots, healing you can see"],
  ["0.36", "A trail of hot cubes behind blue fire"],
  ["0.35", "New enemies at the lake, real recoil"],
  ["0.34", "A layout of its own for phones"],
  ["0.33", "Final forms"],
  ["0.32", "Molten fire, icebergs"],
  ["0.31", "Full screen, and a calmer screen while you fight"],
  ["0.30", "Elements change every shot"],
  ["0.29", "The lake, bots, leaderboard, revenge"],
  ["0.28", "Four elements"],
  ["0.27", "Every part belongs to one class"],
  ["0.26", "Points can be saved up"],
  ["0.23", "Evolutions and the skill tree"],
  ["0.16", "Four classes"],
  ["0.14", "Shapes, experience and levels"],
];
for (const [version, text] of updates) {
  const row = document.createElement("p"), name = document.createElement("b");
  name.textContent = version;
  row.append(name, text);
  el("historyList").append(row);
}
// The window itself takes the focus, so no choice inside starts with an outline
const openWindow = (id) => { el(id).showModal(); el(id).focus(); el(id).scrollTop = 0; };
el("version").addEventListener("click", () => openWindow("history"));
el("historyDone").addEventListener("click", () => el("history").close());
chooseClass(profile.cls);
showPaint();

// ---------- Moving between screens ----------
function showScreen(id) {
  for (const screen of document.querySelectorAll(".screen")) screen.classList.toggle("open", screen.id === id);
  document.body.classList.toggle("playing", !id);
}

// Home: leave the arena and start over, free to pick another tank
function openTitle() {
  if (phase === "play") net.send("bye", { id: net.id });
  phase = "title";
  player.away = player.dead = true;
  setLevel(1);
  build.score = 0;
  marks.clear();
  releaseInput();
  net.send("hello", { id: net.id }); // someone in the arena answers with where the shapes stand
  showScreen("title");
}

// A first life takes the class chosen on the title; coming back keeps the tank you had
function enterArena(firstLife) {
  document.activeElement?.blur();
  phase = "play";
  player.away = false;
  if (firstLife) {
    player.cls = profile.cls;
    player.ship = player.past = null;
    quietBots();
    if (!net.remotes.size && time > 3) field.heardAt = performance.now(); // nobody else is here, so our shapes are the ones that count
  }
  applyBuild();
  Object.assign(quality, { frames: 0, sum: 0, wait: Math.max(quality.wait, 200) }); // the first seconds are busier than the rest and say nothing about the device
  respawn(firstLife);
  const target = [...marks].map((id) => net.remotes.get(id)?.name).filter(Boolean).at(-1);
  if (target && !firstLife) showBanner(`Revenge: ${target} is marked`, 4);
  startHint();
  showScreen(null);
}

el("titleForm").addEventListener("submit", (e) => { e.preventDefault(); if (phase === "title") enterArena(true); });
el("respawn").addEventListener("click", () => { if (canReturn()) enterArena(false); });
el("home").addEventListener("click", openTitle);
el("customize").addEventListener("click", () => openWindow("custom"));
el("customDone").addEventListener("click", () => el("custom").close());
// A click beside an open window closes it
const isOutside = (e) => {
  const box = e.currentTarget.getBoundingClientRect();
  return e.target === e.currentTarget && (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom);
};
for (const id of ["custom", "history"]) el(id).addEventListener("click", (e) => { if (isOutside(e)) el(id).close(); });
const canReturn = () => phase === "play" && player.dead && time >= player.respawnAt;

// Keys on the screens: 1 to 4 choose a class on the title, Enter or Space starts or respawns
addEventListener("keydown", (e) => {
  const typing = e.target === el("name");
  const onScreen = phase === "title" || (phase === "play" && player.dead);
  if (!onScreen || typing || windowOpen() || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
  const n = /^(?:Digit|Numpad)([1-4])$/.exec(e.code);
  if (n && phase === "title") chooseClass(n[1] - 1);
  // A focused button or link handles its own Enter and Space
  if ((e.code === "Enter" || e.code === "Space") && e.target.tagName !== "BUTTON") {
    e.preventDefault();
    if (phase === "title") enterArena(true);
    else if (canReturn()) enterArena(false);
  }
});

// ---------- Knocked out ----------
function showKnockOut(killer, crashed, bot) {
  if (bot) killer = { name: botKinds[bot.k].name };
  el("downBy").textContent = killer ? "Knocked out by" : "";
  el("downTitle").textContent = killer ? killer.name[0].toUpperCase() + killer.name.slice(1) : crashed ? "You crashed" : "Knocked out";
  el("respawnLevel").textContent = `Level ${levelShown(build.level, player.ship)}`;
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
    paintClasses();
    if (el("custom").open) {
      const turn = calmMotion.matches ? 0 : titleTime * 0.5;
      paintTankOn(el("customTank"), { cls: profile.cls, angle: 0.55 + turn, bodyAngle: 0.25 + turn }, paintOf(profile), el("customTank").clientHeight / 80, 14);
    }
  }
  if (phase === "play" && player.dead) {
    const left = player.respawnAt - time;
    set("respawnReady", left <= 0, (ready) => { el("respawn").disabled = !ready; });
    set("wait", (100 * Math.min(1, 1 - left / combat.respawn)).toFixed(0), (v) => el("respawn").style.setProperty("--done", v + "%"));
  }
}
