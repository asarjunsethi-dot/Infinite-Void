// The screens around a fight: title and knocked out, each with only what a player decides there.
// The tanks on the title are painted by the game's own drawing code, so they match the arena.
// phase is "loading", "title" or "play". A knocked out player is still in "play".

const profile = { name: "", color: net.color, turret: net.color, cls: 0 };
const PROFILE_KEY = "infinite-void-profile";
try {
  const saved = JSON.parse(localStorage.getItem(PROFILE_KEY));
  if (saved) {
    profile.name = cleanName(saved.name);
    if (playerColors[saved.color]) profile.color = saved.color;
    profile.turret = playerColors[saved.turret] ? saved.turret : profile.color;
    if (classList[saved.cls]) profile.cls = saved.cls;
  }
} catch { /* storage can be blocked; the choices then last until the page closes */ }

const spareName = net.name; // used when the name is left empty
applyProfile();

function applyProfile() {
  net.name = profile.name || spareName;
  net.color = profile.color;
  net.turret = profile.turret;
  try { localStorage.setItem(PROFILE_KEY, JSON.stringify(profile)); } catch { /* see above */ }
}

// ---------- Tanks painted on the page ----------
// zoom is pixels per world unit
function paintTankOn(canvas, tank, colors, zoom) { paintTanksOn(canvas, [tank], colors, zoom); }
function paintTanksOn(canvas, tanks, colors, zoom) {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (!w || !h) return;
  const dpr = window.devicePixelRatio || 1;
  if (canvas.width !== Math.round(w * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
  const main = ctx;
  ctx = canvas.getContext("2d");
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(dpr * zoom, 0, 0, dpr * zoom, dpr * w / 2, dpr * (h / 2 + 8 * zoom));
  try { for (const tank of tanks) paintBlock({ x: 0, y: 0, vx: 0, vy: 0, ...tank }, colors); } finally { ctx = main; }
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
    const look = i === profile.cls ? "" : [profile.color, profile.turret, picture.clientWidth, picture.clientHeight].join();
    if (look && picture.dataset.look === look) return;
    picture.dataset.look = look;
    const sweep = i === profile.cls && !calmMotion.matches ? Math.sin(time * 1.4) * 0.5 : 0;
    paintTankOn(picture, { cls: i, angle: 0.55 + sweep, bodyAngle: 0.25 }, paintOf(profile), Math.min(picture.clientHeight / 66, picture.clientWidth / 84));
  });
}

// The numbers of the chosen class. Gold is better than Normal, red is worse; the notch marks Normal.
const traits = [
  ["Health", (c) => c.health],
  ["Damage", (c) => c.damage * c.pellets],
  ["Shots a second", (c) => 1 / c.rate],
  ["Range", (c) => c.range],
  ["Speed", (c) => c.speed],
  ["Size", (c) => c.radius * 2, true], // smaller is harder to hit
];
const traitBars = traits.map(([label, value, lessIsBetter]) => {
  const row = document.createElement("div");
  row.innerHTML = `<span>${label}</span><strong></strong><i><b></b><u></u></i>`;
  el("traits").append(row);
  const [number, fill, notch] = ["strong", "b", "u"].map((tag) => row.querySelector(tag));
  const most = Math.max(...classList.map(value)), normal = value(classList[0]);
  notch.style.left = 100 * normal / most + "%";
  return (c) => {
    const v = value(c), gain = (v - normal) * (lessIsBetter ? -1 : 1);
    number.textContent = Number.isInteger(v) ? v : v.toFixed(1);
    row.className = gain > 0 ? "better" : gain < 0 ? "worse" : "";
    fill.style.width = 100 * v / most + "%";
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
    swatch.className = "swatch";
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
  swatches.color[profile.color].checked = swatches.turret[profile.turret].checked = true;
  applyProfile();
}

el("name").placeholder = spareName;
el("name").value = profile.name;
el("name").addEventListener("input", (e) => { profile.name = cleanName(e.target.value); applyProfile(); });
chooseClass(profile.cls);
choosePaint("color", profile.color);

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
  releaseInput();
  showScreen("title");
}

// A first life takes the class chosen on the title; coming back keeps the tank you had
function enterArena(firstLife) {
  document.activeElement?.blur();
  phase = "play";
  player.away = false;
  if (firstLife) player.cls = profile.cls;
  applyBuild();
  respawn(firstLife);
  Object.assign(life, { start: time, kos: 0 });
  showScreen(null);
}

el("titleForm").addEventListener("submit", (e) => { e.preventDefault(); if (phase === "title") enterArena(true); });
el("respawn").addEventListener("click", () => { if (canReturn()) enterArena(false); });
el("home").addEventListener("click", openTitle);
el("customize").addEventListener("click", () => el("custom").showModal());
el("customDone").addEventListener("click", () => el("custom").close());
el("custom").addEventListener("click", (e) => { if (e.target === el("custom")) el("custom").close(); }); // outside the window
const canReturn = () => phase === "play" && player.dead && time >= player.respawnAt;

// Keys on the screens: 1 to 4 choose a class on the title, Enter or Space starts or respawns
addEventListener("keydown", (e) => {
  const typing = e.target === el("name");
  const onScreen = phase === "title" || (phase === "play" && player.dead);
  if (!onScreen || typing || el("custom").open || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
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
const life = { start: 0, kos: 0, level: 1 }; // the life being played, for its one line summary
function showKnockOut(killer, crashed) {
  const secs = Math.floor(time - life.start), kos = life.kos;
  el("downBy").textContent = killer ? "Knocked out by" : "";
  el("downTitle").textContent = killer ? killer.name : crashed ? "You crashed" : "Knocked out";
  el("downTitle").style.color = killer ? glowOf(playerColors[killer.color] || playerColors[0]) : "";
  el("downLife").textContent = `Level ${life.level}, ${kos} knock out${kos === 1 ? "" : "s"}, ${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")} survived`;
  el("respawn").querySelector("span").textContent = `${classOf(player).name}, level ${build.level}`;
  showScreen("down");
  // Each choice shows what you get: your own tank, or any of the four
  const [mine, any] = ["respawn", "home"].map((id) => el(id).querySelector("canvas"));
  paintTankOn(mine, { cls: player.cls, angle: 0.55, bodyAngle: 0.25 }, paintOf(net), 1.4);
  paintTanksOn(any, classList.map((_, cls) => ({ cls, x: (cls - 1.5) * 58, angle: 0.55, bodyAngle: 0.25 })), playerColors[9], 0.62);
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
      paintTankOn(el("customTank"), { cls: profile.cls, angle: 0.55 + turn, bodyAngle: 0.25 + turn }, paintOf(profile), 2.6);
    }
  }
  if (phase === "play" && player.dead) {
    const left = player.respawnAt - time;
    set("respawnReady", left <= 0, (ready) => { el("respawn").disabled = !ready; });
    set("wait", (100 * Math.min(1, 1 - left / combat.respawn)).toFixed(0), (v) => el("respawn").style.setProperty("--done", v + "%"));
  }
}
