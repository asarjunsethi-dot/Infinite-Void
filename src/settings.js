// The settings window (the corner button, or Escape in a fight): volume, picture and comfort (kept in
// prefs.js) on the first page, a key for every action on the second.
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
  // The small key labels on the tiles and the cards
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

// ---------- The first page ----------
// Choices side by side, or a switch when there is only yes and no
const choiceList = [
  { key: "quality", name: "Quality", options: [["auto", "Auto"], ["low", "Low"], ["medium", "Medium"], ["high", "High"]], use: applyQuality },
  { key: "fps", name: "Frame limit", options: [[30, "30"], [60, "60"], [120, "120"], [0, "Off"]] },
  { key: "counter", name: "Show frame rate" },
  { key: "shake", name: "Screen shake" },
  { key: "numbers", name: "Damage numbers" },
  { key: "tester", name: "Tester tools", tester: true },
  { key: "aimHelp", name: "Aim help", mobile: true },
  ...(navigator.vibrate ? [{ key: "vibrate", name: "Vibration", mobile: true }] : []),
  { key: "swap", name: "Left handed", mobile: true, use: () => setSides() },
];
const choiceInputs = choiceList.flatMap(({ key, name, options, use, mobile, tester }) => {
  const row = document.createElement(options ? "div" : "label");
  row.className = mobile ? "row mobileOnly" : tester ? "row testerOnly" : "row";
  row.append(name);
  el("choices").append(row);
  const make = (type, set, isOn) => {
    const box = document.createElement("input");
    box.type = type;
    box.addEventListener("change", () => { setPref(key, set(box)); use?.(); });
    return { box, show: () => { box.checked = isOn(); } };
  };
  if (!options) {
    const it = make("checkbox", (box) => box.checked, () => prefs[key]);
    it.box.className = "switch";
    it.box.setAttribute("role", "switch");
    row.append(it.box);
    return [it];
  }
  const group = document.createElement("span");
  group.className = "choice";
  group.setAttribute("role", "radiogroup");
  group.setAttribute("aria-label", name);
  row.append(group);
  return options.map(([value, text]) => {
    const it = make("radio", () => value, () => prefs[key] === value), label = document.createElement("label");
    it.box.name = "pref-" + key;
    label.append(it.box, text);
    group.append(label);
    return it;
  });
});

// Full screen. Only a click may start it and the browser can end it at any time, so it is not a saved choice.
// Older Safari has its own names for it, and an iPhone has none: the row is then left out.
const page = document.documentElement;
const fullNow = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
async function setFull(on) {
  if (!on) return (document.exitFullscreen || document.webkitExitFullscreen).call(document);
  await (page.requestFullscreen || page.webkitRequestFullscreen).call(page);
  // Escape keeps opening the settings where the browser allows it; holding it down still leaves full screen
  navigator.keyboard?.lock?.(["Escape"]).catch(() => { /* Escape then leaves full screen */ });
}
const canFull = !!(document.fullscreenEnabled || document.webkitFullscreenEnabled);
if (canFull) {
  const row = document.createElement("label"), box = document.createElement("input");
  row.className = "row";
  box.id = "full";
  box.type = "checkbox";
  box.className = "switch";
  box.setAttribute("role", "switch");
  row.append("Full screen", box);
  el("choices").prepend(row);
  box.addEventListener("change", () => { if (input.touch) setPref("full", box.checked); });
  box.addEventListener("change", () => setFull(box.checked).catch(() => { box.checked = fullNow(); row.firstChild.data = "Full screen is blocked here"; }));
  for (const type of ["fullscreenchange", "webkitfullscreenchange"]) document.addEventListener(type, () => {
    box.checked = fullNow();
    // The page now lies above a window that was already open, so open it again on top
    if (el("settings").open) { el("settings").close(); openWindow("settings"); }
  });
}

const showVolume = () => { for (const k of ["volume", "music"]) { el(k).value = prefs[k]; el(k).style.setProperty("--done", prefs[k] + "%"); } };
el("volume").addEventListener("input", (e) => { setVolume(+e.target.value); showVolume(); });
el("music").addEventListener("input", (e) => { setMusic(+e.target.value); showVolume(); });
el("volume").addEventListener("change", () => playSound("pick"));

function showPage(keyPage) {
  stopWaiting();
  note("");
  el("keyPage").hidden = !keyPage;
  el("mainPage").hidden = keyPage;
  el("settingsDone").textContent = keyPage ? "Back" : "Done";
}

function openSettings() {
  dropInput();
  showPage(false);
  showVolume();
  choiceInputs.forEach((c) => c.show());
  openWindow("settings");
}
const closeSettings = () => el("settings").close();

el("gear").addEventListener("click", (e) => { e.currentTarget.blur(); if (input.help) toggleTree(false); else openSettings(); });
el("settingsDone").addEventListener("click", () => (el("keyPage").hidden ? closeSettings() : showPage(false)));
el("openKeys").addEventListener("click", () => showPage(true));
el("settings").addEventListener("click", (e) => { if (isOutside(e)) closeSettings(); });
el("settings").addEventListener("close", () => { stopWaiting(); document.activeElement?.blur(); });
el("resetKeys").addEventListener("click", () => {
  for (const a of actions) binds[a.id] = a.key;
  note("All keys are back");
  saveKeys();
});
// A click anywhere else gives up waiting
el("settings").addEventListener("mousedown", (e) => { if (waiting && e.target !== keyButtons[waiting]) stopWaiting(); });

showKeys();
navigator.keyboard?.getLayoutMap?.().then((map) => { layout = map; showKeys(); }).catch(() => { /* the names above are used */ });
