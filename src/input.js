// Input: turns mouse, keyboard and touch into one simple description of what the player wants.
// The rest of the game reads `input` and never needs to know which device was used.
//
// Every action has one key or mouse button, listed below with the one it starts with. Players change
// them in the settings (settings.js). On touch the left thumb moves, the right thumb aims and shoots
// once it leaves a small inner ring, and everything else has a button to tap.

const actions = [
  { id: "up", name: "Move up", key: "KeyW" },
  { id: "left", name: "Move left", key: "KeyA" },
  { id: "down", name: "Move down", key: "KeyS" },
  { id: "right", name: "Move right", key: "KeyD" },
  { id: "shoot", name: "Shoot", key: "Mouse0" },
  { id: "focus", name: "Focus", key: "Mouse2" },
  { id: "auto", name: "Auto fire", key: "KeyE" },
  { id: "element", name: "Element attack", key: "Space" },
  { id: "stat0", name: "Power", key: "Digit1" },
  { id: "stat1", name: "Tempo", key: "Digit2" },
  { id: "stat2", name: "Armor", key: "Digit3" },
  { id: "stat3", name: "Speed", key: "Digit4" },
  { id: "evolve0", name: "Evolution 1", key: "KeyQ" },
  { id: "evolve1", name: "Evolution 2", key: "KeyR" },
  { id: "evolve2", name: "Evolution 3", key: "KeyF" },
  { id: "evolve3", name: "Evolution 4", key: "KeyC" },
  { id: "upgrades", name: "Show upgrades", key: "KeyU" },
  { id: "tree", name: "Skill tree", key: "Tab" },
  { id: "sound", name: "Sound", key: "KeyM" },
];
// Second keys that also work, as long as the player has not given them to something else
const spareKeys = {
  ArrowUp: "up", ArrowLeft: "left", ArrowDown: "down", ArrowRight: "right", ShiftLeft: "focus", ShiftRight: "focus",
  Numpad1: "stat0", Numpad2: "stat1", Numpad3: "stat2", Numpad4: "stat3",
};

const KEYS_KEY = "infinite-void-keys";
const binds = Object.fromEntries(actions.map((a) => [a.id, a.key])); // action -> key code or "Mouse0" to "Mouse2"
try {
  const saved = JSON.parse(localStorage.getItem(KEYS_KEY)) || {};
  if (saved.boost && !saved.element) saved.element = saved.boost; // the boost needs no key since 0.28.0
  // An action added since the keys were saved gets its own key, or a free one if that is taken
  for (const a of actions) {
    if (a.id in saved) continue;
    const taken = Object.values(saved), free = [..."UYIOPHJKLBNVCXZGFT"].map((letter) => "Key" + letter);
    saved[a.id] = [a.key, ...free].find((code) => !taken.includes(code));
  }
  const codes = actions.map((a) => saved[a.id]);
  // Used only when every action has a key of its own
  if (codes.every((c) => typeof c === "string" && c) && new Set(codes).size === codes.length) for (const a of actions) binds[a.id] = saved[a.id];
} catch { /* storage can be blocked; the keys then start as listed */ }

const actionOf = (code) => actions.find((a) => binds[a.id] === code)?.id || spareKeys[code];

const keys = new Set(); // codes held down, mouse buttons included
const mouse = { x: innerWidth / 2 + 120, y: innerHeight / 2, clicked: false }; // clicked: a shot was asked for and not fired yet
const sticks = { move: null, aim: null }; // each: { id, x0, y0, dx, dy } with dx and dy from -1 to 1
const STICK = 52;        // pixels a thumb travels for full tilt
const STICK_FIRE = 0.4;  // tilt at which the aiming thumb starts to shoot

const input = {
  x: 0, y: 0,            // movement, length 0 to 1
  fire: false,           // wants to keep shooting
  focus: false,          // steady, narrow aim
  auto: false,           // auto fire is switched on
  touch: matchMedia("(pointer: coarse)").matches, // a touch screen is in use
  help: false,           // the skill tree is open
};

const held = (action) => [...keys].some((code) => actionOf(code) === action);
const windowOpen = () => !!document.querySelector("dialog[open]");

function readInput() {
  let x = held("right") - held("left"), y = held("down") - held("up");
  if (sticks.move) { x = sticks.move.dx; y = sticks.move.dy; }
  const len = Math.hypot(x, y);
  if (len > 1) { x /= len; y /= len; }
  input.x = len < 0.15 ? 0 : x;
  input.y = len < 0.15 ? 0 : y;
  const aim = sticks.aim;
  input.fire = held("shoot") || input.auto || !!(aim && Math.hypot(aim.dx, aim.dy) > STICK_FIRE);
  input.focus = held("focus");
}

// Forget the trigger and focus, so they do not carry over into a new life
function releaseInput() {
  for (const code of keys) if (["shoot", "focus"].includes(actionOf(code))) keys.delete(code);
  mouse.clicked = input.auto = false;
  sticks.aim = null;
}
// Forget everything held down: the window lost focus, or the settings opened
function dropInput() {
  releaseInput();
  keys.clear();
  sticks.move = null;
}

function press(code) {
  keys.add(code);
  const action = actionOf(code);
  if (action === "shoot") mouse.clicked = true;
  if (action === "auto") input.auto = !input.auto;
  if (action === "element") castElement();
  if (action === "tree") toggleTree();
  if (action === "upgrades") toggleUpgrades();
  // A part is for the whole life, so it is never chosen while the cards are out of sight
  if (action?.startsWith("evolve")) { if (upgradesOpen() || input.help) evolve(+action.at(-1)); else toggleUpgrades(true); }
  if (action?.startsWith("stat")) spendPoint(statList[action.at(-1)].id);
}

addEventListener("keydown", (e) => {
  if (windowOpen() || e.ctrlKey || e.metaKey || e.altKey) return; // leave windows and browser shortcuts alone
  const action = actionOf(e.code);
  if (action === "sound" && !e.repeat && e.target !== el("name")) toggleSound();
  if (phase !== "play" || player.dead) return; // the title and knocked out screens have their own keys
  if (e.code === "Escape" && !e.repeat) {
    e.preventDefault(); // or the same press would close the window again
    if (input.help) toggleTree(false);
    else openSettings();
    return;
  }
  if (!action) return;
  e.preventDefault();
  if (!e.repeat) press(e.code);
  else if (["up", "left", "down", "right"].includes(action)) keys.add(e.code); // still held from before
});
addEventListener("keyup", (e) => keys.delete(e.code));
addEventListener("blur", dropInput);
addEventListener("contextmenu", (e) => e.preventDefault());

// Mouse. Buttons are re-read on every move, so letting go outside the window cannot leave one stuck.
const buttonBits = [1, 4, 2]; // of left, middle and right in e.buttons
addEventListener("pointermove", (e) => {
  if (e.pointerType === "touch") return;
  mouse.x = e.clientX; mouse.y = e.clientY;
  input.touch = false;
  buttonBits.forEach((bit, b) => { if (!(e.buttons & bit)) keys.delete("Mouse" + b); });
});
canvas.addEventListener("mousedown", (e) => {
  if (e.button === 1) e.preventDefault(); // no scrolling mode
  if (input.touch || e.button > 2 || phase !== "play" || player.dead) return;
  press("Mouse" + e.button);
});
addEventListener("mouseup", (e) => keys.delete("Mouse" + e.button));

// Touch: a stick appears wherever a thumb lands. Left half moves, right half aims and shoots.
canvas.addEventListener("pointerdown", (e) => {
  if (e.pointerType !== "touch") return;
  e.preventDefault();
  input.touch = true;
  const side = e.clientX < innerWidth / 2 ? "move" : "aim";
  if (!sticks[side]) sticks[side] = { id: e.pointerId, x0: e.clientX, y0: e.clientY, dx: 0, dy: 0 };
});
addEventListener("pointermove", (e) => {
  for (const s of Object.values(sticks)) {
    if (!s || s.id !== e.pointerId) continue;
    const dx = (e.clientX - s.x0) / STICK, dy = (e.clientY - s.y0) / STICK;
    const over = Math.max(1, Math.hypot(dx, dy));
    s.dx = dx / over; s.dy = dy / over;
  }
});
for (const type of ["pointerup", "pointercancel"]) addEventListener(type, (e) => {
  for (const side of ["move", "aim"]) if (sticks[side]?.id === e.pointerId) sticks[side] = null;
});

function drawSticks() {
  for (const s of Object.values(sticks)) {
    if (!s) continue;
    ctx.lineWidth = 2;
    ctx.strokeStyle = "rgba(255, 255, 255, 0.2)";
    ctx.beginPath();
    ctx.arc(s.x0, s.y0, STICK, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = "rgba(255, 255, 255, 0.35)";
    ctx.beginPath();
    ctx.arc(s.x0 + s.dx * STICK, s.y0 + s.dy * STICK, 20, 0, Math.PI * 2);
    ctx.fill();
  }
}
