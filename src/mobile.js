// Everything only phones and tablets have: the two thumb sticks, the buttons beside them, aiming with a thumb,
// the camera that follows it, vibration and full screen. The layout is in mobile.css, under body.mobile.
// The arena, the numbers and the other players are the same as on a computer.
//
// One thumb moves. The other aims, and shoots once it leaves the inner ring. A quick tap with it shoots at the
// nearest target. `input` in input.js is filled in from here, so the rest of the game does not know the difference.

const STICK = 52;        // pixels a thumb travels for full tilt
const STICK_FIRE = 0.4;  // tilt at which the aiming thumb starts to shoot
const TAP_TIME = 0.25;   // seconds; a shorter touch that stays in place is a tap
const thumbs = {
  shot: null,            // what the last tap was meant for: { e }, until that shot is fired
  busy: false,           // auto fire has something to shoot at
  lookX: 0, lookY: 0,    // how far the camera leans, eased
};
// Help for a thumb, which is far less exact than a mouse: the aim is drawn part of the way to an enemy it nearly hits
const aimHelp = { cone: 0.14, pull: 0.6 }; // radians to each side, and the part of the way

function setTouch(on) {
  if (input.touch === on && document.body.classList.contains("mobile") === on) return;
  input.touch = on;
  document.body.classList.toggle("mobile", on);
}
setTouch(input.touch);
const setSides = () => document.body.classList.toggle("swapped", prefs.swap);
setSides();
addEventListener("pointerdown", (e) => { if (e.pointerType === "touch") setTouch(true); }, true);

// ---------- Sticks ----------
// A stick jumps to wherever its thumb lands on its half of the screen
canvas.addEventListener("pointerdown", (e) => {
  if (e.pointerType !== "touch" || phase !== "play" || player.dead) return;
  const side = (e.clientX < innerWidth / 2) !== prefs.swap ? "move" : "aim";
  if (!sticks[side]) sticks[side] = { id: e.pointerId, x0: e.clientX, y0: e.clientY, dx: 0, dy: 0, at: performance.now(), most: 0 };
});
addEventListener("pointermove", (e) => {
  for (const side in sticks) {
    const s = sticks[side];
    if (s?.id !== e.pointerId) continue;
    let dx = (e.clientX - s.x0) / STICK, dy = (e.clientY - s.y0) / STICK;
    const far = Math.hypot(dx, dy), over = Math.max(1, far);
    // The moving stick is dragged along, so turning around never needs a long way back. The aiming one stays: a
    // thumb further out aims more exactly
    if (side === "move" && far > 1.3) { s.x0 += dx * STICK * (1 - 1.3 / far); s.y0 += dy * STICK * (1 - 1.3 / far); }
    s.dx = dx / over; s.dy = dy / over;
    s.most = Math.max(s.most, far);
  }
});
for (const type of ["pointerup", "pointercancel"]) addEventListener(type, (e) => {
  for (const side in sticks) {
    const s = sticks[side];
    if (s?.id !== e.pointerId) continue;
    sticks[side] = null;
    if (side === "aim" && type === "pointerup" && s.most < 0.25 && performance.now() - s.at < TAP_TIME * 1000) {
      thumbs.shot = { e: nearestTarget() };
      mouse.clicked = true;
    }
  }
});
const tiltOf = (s) => (s ? Math.hypot(s.dx, s.dy) : 0);

// Safari scrolls, zooms and marks text unless told not to
canvas.addEventListener("touchstart", (e) => { if (e.cancelable) e.preventDefault(); }, { passive: false });
// The keyboard pushes the page up, and an iPhone leaves it there
addEventListener("focusout", () => { if (input.touch) setTimeout(() => scrollTo(0, 0), 60); });
addEventListener("gesturestart", (e) => e.preventDefault());
document.addEventListener("visibilitychange", () => { if (document.hidden) dropInput(); });

// Browsers send no click for a second finger while the first is down, and in a fight a thumb always is
const taps = new Map(); // finger -> the button it came down on
let tapped = { node: null, at: -1e9 };
addEventListener("pointerdown", (e) => {
  if (e.pointerType !== "touch" || e.isPrimary) return;
  const button = e.target.closest?.("button");
  if (button) taps.set(e.pointerId, button);
}, true);
addEventListener("pointerup", (e) => {
  const button = taps.get(e.pointerId);
  taps.delete(e.pointerId);
  if (!button || button.disabled || !button.contains(document.elementFromPoint(e.clientX, e.clientY))) return;
  tapped = { node: button, at: performance.now() };
  button.click();
}, true);
addEventListener("pointercancel", (e) => taps.delete(e.pointerId), true);
// A browser that does send the click would count the tap twice
addEventListener("click", (e) => {
  if (e.isTrusted && tapped.node?.contains(e.target) && performance.now() - tapped.at < 400) { e.stopPropagation(); e.preventDefault(); }
}, true);

// ---------- Buttons ----------
el("autoPad").addEventListener("pointerdown", () => { input.auto = !input.auto; });
el("focusPad").addEventListener("pointerdown", () => { input.steady = !input.steady; });
el("flyPad").addEventListener("pointerdown", flyNow); // only there while it does something

function updateThumbs() {
  if (!input.touch) return;
  for (const side of ["move", "aim"]) {
    const s = sticks[side];
    set("stick" + side, s ? [s.x0, s.y0, s.dx, s.dy].map((v) => +v.toFixed(2)).join() : "", () => {
      const node = el(side + "Stick");
      node.classList.toggle("on", !!s);
      node.style.left = s ? s.x0 + "px" : "";
      node.style.top = s ? s.y0 + "px" : "";
      node.firstElementChild.style.transform = s ? `translate(${s.dx * STICK}px, ${s.dy * STICK}px)` : "";
    });
  }
  set("flyPad", airReady() && !input.help, (on) => { el("flyPad").hidden = !on; });
  setClass("aimStick", "fire", tiltOf(sticks.aim) > STICK_FIRE);
  for (const [id, on] of [["autoPad", input.auto], ["focusPad", input.steady]]) set(id, on, () => el(id).setAttribute("aria-pressed", on));
}

// ---------- Aiming ----------
// The nearest one you can see and hurt within reach. Tanks and drones come before shapes
function nearestTarget() {
  const pick = (list, fits) => {
    let best = null, nearest = input.auto ? reachNow() : tune.range;
    for (const e of list) {
      const d = Math.hypot(e.x - player.x, e.y - player.y) - (e.radius || combat.radius);
      if (d < nearest && fits(e)) { nearest = d; best = e; }
    }
    return best;
  };
  return pick(foes(), openTo) || pick(shapes, standing);
}
// Long shields stop every shot between players and nothing reaches a tank that flies, so those are no targets
const openTo = (e) => !e.dead && canSee(e) && !aloft(e) && !(net.remotes.has(e.id) && (player.rookie || e.rookie));
const toward = (e) => Math.atan2(e.y - player.y, e.x - player.x);
const angleGap = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

function helpedAim(angle) {
  if (!prefs.aimHelp) return angle;
  let gap = null;
  for (const e of foes()) {
    if (!openTo(e) || Math.hypot(e.x - player.x, e.y - player.y) > reachNow() + combat.radius) continue;
    const g = angleGap(leadAngle(e, classOf(player).pellet), angle);
    if (Math.abs(g) < aimHelp.cone && (gap === null || Math.abs(g) < Math.abs(gap))) gap = g;
  }
  return angle + (gap || 0) * aimHelp.pull;
}

function thumbAim() {
  const s = sticks.aim, aiming = tiltOf(s) > 0.15;
  if (thumbs.shot && !mouse.clicked) thumbs.shot = null; // it has been fired
  const free = input.auto && !aiming ? nearestTarget() : null;
  thumbs.busy = aiming || !!free;
  if (aiming) { thumbs.shot = null; player.angle = helpedAim(Math.atan2(s.dy / TILT, s.dx)); }
  else if (thumbs.shot?.e && !thumbs.shot.e.dead) player.angle = toward(thumbs.shot.e);
  else if (free) player.angle = toward(free);
  else if (!thumbs.shot && time - player.lastShot > 0.3 && (input.x || input.y)) player.angle = Math.atan2(input.y, input.x); // look where you go
}

// The camera leans the way you aim, just far enough to show where your shots end. Held upright a phone is
// narrower than most guns reach
function thumbLook(dt) {
  let far = 0;
  const dx = Math.cos(player.angle), dy = Math.sin(player.angle);
  if (!player.dead && tiltOf(sticks.aim) > 0.15) {
    const edge = Math.min(view.w / 2 / Math.max(0.001, Math.abs(dx)), view.h / 2 / TILT / Math.max(0.001, Math.abs(dy)));
    far = Math.min(edge * 0.6, Math.max(0, reachNow() - edge + 60) + classOf(player).look * 0.7 * aim.focus);
  }
  const ease = 1 - Math.exp(-5 * dt);
  thumbs.lookX += (dx * far - thumbs.lookX) * ease;
  thumbs.lookY += (dy * far - thumbs.lookY) * ease;
}

// ---------- Phone ----------
const buzz = (ms) => { if (input.touch && prefs.vibrate) navigator.vibrate?.(ms); };

// Browser bars take a quarter of a phone, so Play also asks for full screen. Turning it off in the settings is
// remembered. An iPhone cannot do it from a page: there the settings say how to add the game to the Home Screen
el("titleForm").addEventListener("submit", () => {
  if (input.touch && prefs.full && canFull && !fullNow()) setFull(true).catch(() => { /* blocked here; the game runs anyway */ });
});
const installed = navigator.standalone || matchMedia("(display-mode: fullscreen), (display-mode: standalone)").matches;
el("touchNote").hidden = canFull || installed || window.top !== window;
