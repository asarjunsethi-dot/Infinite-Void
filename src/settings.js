// The settings window (the corner button, or Escape in a fight): sound, and a key for every action.
// The fight goes on behind it. The actions and the keys in use are in input.js.

const keyNames = {
  Mouse0: "Left click", Mouse1: "Middle click", Mouse2: "Right click", ArrowUp: "Up", ArrowLeft: "Left", ArrowDown: "Down", ArrowRight: "Right",
  ShiftLeft: "Left shift", ShiftRight: "Right shift", CapsLock: "Caps lock", Backquote: "`", Minus: "-", Equal: "=", BracketLeft: "[",
  BracketRight: "]", Backslash: "\\", Semicolon: ";", Quote: "'", Comma: ",", Period: ".", Slash: "/",
};
let layout = null; // what is printed on the keys of this keyboard, where the browser can tell
function nameOfKey(code) {
  const printed = layout?.get(code);
  if (printed?.trim()) return printed.toUpperCase();
  return keyNames[code] || code.replace(/^(Key|Digit)/, "").replace(/^Numpad/, "Pad ").replace(/([a-z])([A-Z])/g, "$1 $2");
}

// Keys the browser or the window itself needs
const reserved = /^(Escape|F\d+|Control|Alt|Meta|ContextMenu|PrintScreen)/;

let waiting = null; // the action that gets the next key pressed
let skipClick = false; // the click that ends with a mouse button just chosen
const keyButtons = {};
for (const { id, name } of actions) {
  const row = document.createElement("div");
  row.className = "row";
  row.append(name);
  const button = keyButtons[id] = document.createElement("button");
  button.type = "button";
  button.addEventListener("mousedown", (e) => {
    skipClick = false;
    if (waiting !== id || e.button > 2) return;
    // Waiting: a mouse button pressed on the button itself is the answer
    e.preventDefault();
    bindKey("Mouse" + e.button);
    skipClick = e.button === 0;
  });
  button.addEventListener("click", () => {
    if (skipClick) { skipClick = false; return; }
    waiting = id;
    note(`Press a key for ${name}, or click here with a mouse button`);
    showKeys();
  });
  row.append(button);
  el("keyList").append(row);
}

const note = (text) => { el("keyNote").textContent = text; };

function showKeys() {
  for (const { id, name } of actions) {
    const text = waiting === id ? "Press a key" : nameOfKey(binds[id]);
    keyButtons[id].textContent = text;
    keyButtons[id].classList.toggle("waiting", waiting === id);
    keyButtons[id].setAttribute("aria-label", `${name}: ${text}`);
  }
  // The small key labels on the tiles, the cards and the element button
  for (const label of document.querySelectorAll("[data-key]")) label.textContent = nameOfKey(binds[label.dataset.key]);
}

function saveKeys() {
  try { localStorage.setItem(KEYS_KEY, JSON.stringify(binds)); } catch { /* lasts until the page closes */ }
  waiting = null;
  showKeys();
}

// Give the waiting action a key. If another action had it, the two trade keys, so none is ever without one
function bindKey(code) {
  const mine = actions.find((a) => a.id === waiting), other = actions.find((a) => a.id !== waiting && binds[a.id] === code);
  if (other) binds[other.id] = binds[waiting];
  binds[waiting] = code;
  note(other ? `${other.name} is now ${nameOfKey(binds[other.id])}` : `${mine.name} is now ${nameOfKey(code)}`);
  saveKeys();
}

function stopWaiting() {
  if (!waiting) return;
  waiting = null;
  note("");
  showKeys();
}

// Before anything else on the page sees the key
addEventListener("keydown", (e) => {
  if (!waiting) return;
  e.preventDefault();
  e.stopPropagation();
  bound = e.code;
  if (e.code === "Escape") stopWaiting();
  else if (!e.code || reserved.test(e.code)) note("That key cannot be used. Press another one");
  else if (!e.repeat) bindKey(e.code);
}, true);
// The space bar and Enter would also click the button that has just been given a key
let bound = null;
addEventListener("keyup", (e) => { if (bound === e.code) { e.preventDefault(); bound = null; } }, true);

function openSettings() {
  dropInput();
  note("");
  el("soundOn").checked = !sound.muted;
  el("settings").classList.toggle("touch", input.touch);
  el("openTree").hidden = !(input.touch && phase === "play" && !player.dead);
  el("settings").showModal();
}
const closeSettings = () => el("settings").close();

el("gear").addEventListener("click", (e) => { e.currentTarget.blur(); if (input.help) toggleTree(false); else openSettings(); });
el("settingsDone").addEventListener("click", closeSettings);
el("settings").addEventListener("click", (e) => { if (isOutside(e)) closeSettings(); });
el("settings").addEventListener("close", () => { stopWaiting(); document.activeElement?.blur(); });
el("soundOn").addEventListener("change", toggleSound);
el("openTree").addEventListener("click", () => { closeSettings(); toggleTree(true); });
el("resetKeys").addEventListener("click", () => {
  for (const a of actions) binds[a.id] = a.key;
  note("All keys are back to how they started");
  saveKeys();
});
// A click anywhere else gives up waiting
el("settings").addEventListener("mousedown", (e) => { if (waiting && e.target !== keyButtons[waiting]) stopWaiting(); });

function updateSettings() {
  if (el("settings").open) setText("net", netStatus());
}

showKeys();
navigator.keyboard?.getLayoutMap?.().then((map) => { layout = map; showKeys(); }).catch(() => { /* the names above are used */ });
