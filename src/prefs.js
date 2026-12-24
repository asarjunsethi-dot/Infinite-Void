// What a player sets once and keeps: sound, picture and comfort. Changed in the settings (settings.js),
// read everywhere. Saved in the browser.

const PREFS_KEY = "infinite-void-prefs";
const prefs = {
  volume: 80,       // 0 to 100
  music: 60,        // 0 to 100, within the volume
  quality: "auto",  // auto, low, medium, high
  fps: 0,           // most frames per second, 0 for as many as the screen shows
  counter: false,   // show the frame rate
  shake: true,      // screen shake
  numbers: true,    // damage numbers
  tools: true,      // tools of the tester (test.js). Only the name in TESTER has them and sees the switch. Called tester, and off, before 0.54.0
  // Phones only (mobile.js)
  aimHelp: true,    // aim drawn toward an enemy it nearly hits
  vibrate: true,
  swap: false,      // left handed: aim on the left, move on the right
  full: true,       // full screen on Play
};
try {
  const saved = JSON.parse(localStorage.getItem(PREFS_KEY)) || {};
  for (const k in prefs) if (typeof saved[k] === typeof prefs[k]) prefs[k] = saved[k];
  if (!["auto", "low", "medium", "high"].includes(prefs.quality)) prefs.quality = "auto";
  if (![0, 30, 60, 120].includes(prefs.fps)) prefs.fps = 0;
  prefs.volume = Math.max(0, Math.min(100, prefs.volume));
  prefs.music = Math.max(0, Math.min(100, prefs.music));
  if (!(PREFS_KEY in localStorage) && localStorage.getItem("infinite-void-muted") === "1") prefs.volume = 0; // muted before 0.29.0
} catch { /* storage can be blocked; the choices then last until the page closes */ }

function setPref(key, value) {
  prefs[key] = value;
  try { localStorage.setItem(PREFS_KEY, JSON.stringify(prefs)); } catch { /* see above */ }
}
