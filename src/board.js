// Who is here and who is ahead: the count of players, the leaderboard, and the marks for revenge.
// A mark is on everyone who knocked you out since you started from level 1. Marked players show on the
// map wherever they are, and knocking one out is worth double.

const marks = new Set(); // ids
const REVENGE = 2;       // times the experience

// What knocking out this player is worth to you: more for higher levels, and more again when they are above you
// level: their strength, where a ship counts as a tank of a higher level (strengthOf in ships.js)
function bounty(level, marked) {
  const ahead = Math.max(0, level - strengthOf(build.level, player.ship));
  return Math.round(knockOutXp(level) * (1 + Math.min(0.5, ahead * 0.03)) * (marked ? REVENGE : 1));
}

function wonFight(victim, level) {
  const marked = marks.delete(victim.id), earned = bounty(strengthOf(level, victim.ship), marked);
  gainXp(earned); // first, so the message below replaces the level up message
  playSound("won");
  showBanner(`${marked ? "Revenge" : victim.name} +${earned}`);
}

const short = (n) => (n < 1000 ? String(n) : (n / 1000).toFixed(n < 10000 ? 1 : 0) + "k");

const BOARD_ROWS = 5; // the best five and nobody else
let boardAt = 0;
function updateBoard() {
  // One small sign for the connection: a dot and the number of players
  const people = net.count;
  setText("count", String(people));
  set("mode", net.lost ? "starting" : net.mode, (v) => { el("online").dataset.mode = v; });
  set("onlineName", netStatus(), (v) => { el("online").title = v; el("online").setAttribute("aria-label", v); });

  if (frames < boardAt) return;
  boardAt = frames + 20;
  for (const id of marks) if (!net.remotes.has(id)) marks.delete(id);
  const show = phase === "play" && !player.away && net.remotes.size > 0;
  setClass("board", "open", show);
  if (!show) return;
  const rows = [{ name: net.name, score: build.score, me: true }, ...[...net.remotes.values()].map((r) => ({ name: r.name || "Player", score: r.score || 0, marked: marks.has(r.id) }))]
    .sort((a, b) => b.score - a.score);
  const top = rows.slice(0, BOARD_ROWS);
  set("rows", JSON.stringify(top.map((r) => [rows.indexOf(r), r.name, short(r.score), r.me, r.marked])), () => {
    el("board").replaceChildren(...top.map((r) => {
      const row = document.createElement("li"), name = document.createElement("span"), score = document.createElement("b");
      row.value = rows.indexOf(r) + 1;
      row.className = r.me ? "me" : r.marked ? "marked" : "";
      name.textContent = r.name;
      score.textContent = short(r.score);
      row.append(name, score);
      return row;
    }));
  });
}

// A small red arrow at the edge of the screen points to a marked player who is out of view
function drawMarks() {
  for (const id of marks) {
    const r = net.remotes.get(id);
    if (!r || r.dead || hasPart(r, "stealth")) continue;
    const x = innerWidth / 2 + (r.x - camera.x) * view.scale, y = innerHeight / 2 + (r.y - camera.y) * TILT * view.scale;
    if (x > 0 && x < innerWidth && y > 0 && y < innerHeight) continue;
    const a = Math.atan2(y - innerHeight / 2, x - innerWidth / 2), pad = 34;
    const far = Math.min((innerWidth / 2 - pad) / Math.max(0.001, Math.abs(Math.cos(a))), (innerHeight / 2 - pad) / Math.max(0.001, Math.abs(Math.sin(a))));
    ctx.save();
    ctx.translate(innerWidth / 2 + Math.cos(a) * far, innerHeight / 2 + Math.sin(a) * far);
    ctx.rotate(a);
    ctx.fillStyle = "#ff6b6b";
    ctx.globalAlpha = 0.65 + 0.3 * Math.sin(time * 5);
    ctx.beginPath();
    ctx.moveTo(10, 0); ctx.lineTo(-6, -8); ctx.lineTo(-2, 0); ctx.lineTo(-6, 8);
    ctx.fill();
    ctx.restore();
  }
}
// And a small one above their head
function drawMarkSign(e) {
  const y = e.nameY - 16 + 2 * Math.sin(time * 4);
  fillPoly([[e.x - 6, y - 6], [e.x + 6, y - 6], [e.x, y + 1]], "#ff6b6b", 2);
}
