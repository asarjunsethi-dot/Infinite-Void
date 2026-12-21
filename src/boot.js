// The loading screen. This file runs first, so the bar can follow the real work: each game file
// that arrives, then the connection to the server.
const boot = {
  files: 15, // script tags marked data-game in index.html
  arrived: 0,
  failed: false,
  show(part, text) {
    document.getElementById("loadBar").style.width = Math.round(part * 100) + "%";
    document.getElementById("loadText").textContent = text;
  },
};
// Load and error events of scripts do not bubble, so listen on the way down
document.addEventListener("load", (e) => {
  if (!e.target.dataset || !("game" in e.target.dataset)) return;
  boot.arrived++;
  if (!boot.failed) boot.show(0.7 * Math.min(1, boot.arrived / boot.files), "Loading game");
}, true);
document.addEventListener("error", (e) => {
  if (!e.target.dataset || !("game" in e.target.dataset)) return;
  boot.failed = true;
  document.getElementById("loading").classList.add("failed");
  boot.show(1, "The game could not load. Check your connection and reload the page.");
}, true);
