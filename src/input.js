// Input: turns mouse, keyboard and touch into one simple description of what the player wants.
// The rest of the game reads `input` and never needs to know which device was used.
//
//   Move   W A S D or arrow keys      left thumb
//   Aim    mouse                      right thumb
//   Shoot  left click, or E for auto  right thumb, dragged past its small inner ring
//   Focus  hold right click or Shift  (no focus on touch)
//   Boost  Space (with that part)     the Boost button
//   Evolve Q or R, or click           tap
//   Spend  1 to 4, or click           tap
//   Tree   Tab                        the corner button
//   Sound  M, or the corner button (sound.js)

const keys = new Set();
const mouse = { x: innerWidth / 2 + 120, y: innerHeight / 2, down: false, right: false, clicked: false };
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
  used: { move: false, fire: false },
};

const held = (...codes) => codes.some((c) => keys.has(c));

function readInput() {
  let x = (held("KeyD", "ArrowRight") ? 1 : 0) - (held("KeyA", "ArrowLeft") ? 1 : 0);
  let y = (held("KeyS", "ArrowDown") ? 1 : 0) - (held("KeyW", "ArrowUp") ? 1 : 0);
  if (sticks.move) { x = sticks.move.dx; y = sticks.move.dy; }
  const len = Math.hypot(x, y);
  if (len > 1) { x /= len; y /= len; }
  input.x = len < 0.15 ? 0 : x;
  input.y = len < 0.15 ? 0 : y;
  const aim = sticks.aim;
  input.fire = mouse.down || input.auto || !!(aim && Math.hypot(aim.dx, aim.dy) > STICK_FIRE);
  input.focus = mouse.right || held("ShiftLeft", "ShiftRight");
  if (input.x || input.y) input.used.move = true;
  if (input.fire || mouse.clicked) input.used.fire = true;
}

// Forget anything held down, so it does not carry over into a new life or a hidden window
function releaseInput() {
  mouse.down = mouse.right = mouse.clicked = input.auto = false;
  sticks.aim = null;
}

addEventListener("keydown", (e) => {
  if (phase !== "play" || player.dead) return; // the title and knocked out screens have their own keys
  if (e.code === "Tab") { e.preventDefault(); if (!e.repeat) toggleTree(); return; }
  if (e.code === "Escape") toggleTree(false);
  if (e.ctrlKey || e.metaKey || e.altKey) return; // leave browser shortcuts alone
  if (e.code.startsWith("Arrow") || e.code === "Space") e.preventDefault();
  keys.add(e.code);
  if (e.repeat) return;
  if (e.code === "KeyE") input.auto = !input.auto;
  if (e.code === "Space") boost();
  if (e.code === "KeyQ") evolve(0);
  if (e.code === "KeyR") evolve(1);
  const n = /^(?:Digit|Numpad)([1-4])$/.exec(e.code);
  if (n) spendPoint(statList[n[1] - 1].id);
});
addEventListener("keyup", (e) => {
  keys.delete(e.code);
});
addEventListener("blur", () => { keys.clear(); releaseInput(); sticks.move = null; });
addEventListener("contextmenu", (e) => e.preventDefault());

// Mouse. Buttons are re-read on every move, so letting go outside the window cannot leave one stuck.
addEventListener("pointermove", (e) => {
  if (e.pointerType === "touch") return;
  mouse.x = e.clientX; mouse.y = e.clientY;
  input.touch = false;
  if (!(e.buttons & 1)) mouse.down = false;
  if (!(e.buttons & 2)) mouse.right = false;
});
canvas.addEventListener("mousedown", (e) => {
  if (input.touch) return;
  if (e.button === 0) mouse.down = mouse.clicked = true;
  if (e.button === 2) mouse.right = true;
});
addEventListener("mouseup", (e) => {
  if (e.button === 0) mouse.down = false;
  if (e.button === 2) mouse.right = false;
});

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
