// Multiplayer: shares player positions and shots through Supabase Realtime broadcast.
// Without Supabase settings it falls back to a local mode that links tabs of the same browser,
// which is how multiplayer can be tested without a server.
// Uses player, projectiles, time, HALF from game.js and the settings in config.js.

const playerColors = [
  { top: "#ffd166", side: "#e8963d" }, // gold
  { top: "#ff8a7a", side: "#d1584a" }, // coral
  { top: "#7fe0b5", side: "#3fa57c" }, // mint
  { top: "#8fd3ff", side: "#4c97c9" }, // sky
  { top: "#c7a8ff", side: "#8a6bd1" }, // lilac
];

const net = {
  id: Math.random().toString(36).slice(2, 10),
  name: "Player " + Math.floor(1000 + Math.random() * 9000),
  color: Math.floor(Math.random() * playerColors.length),
  remotes: new Map(),   // id -> remote player
  mode: "starting",     // starting, online, local, error
  count: 1,
  sendTimer: 0,
  send: () => {},
};
const NET_RATE = 1 / 15;     // state messages per second: 15
const NET_TIMEOUT = 4;       // seconds without a message before a player is removed
const SNAP_RANGE = 300;      // a remote player further than this from their new position jumps there
const REVEAL_RANGE = 150;    // hidden players closer than this are visible, as in Brawl Stars

// A number from another player, kept between the starting value and a sensible ceiling
const limited = (v, base, most) => (typeof v === "number" && v >= base ? Math.min(v, most) : base);

function markDown(r) {
  if (!r.dead) shatter(r, playerColors[r.color] || playerColors[0]);
  r.dead = true;
}

function receive(type, d) {
  if (!d || d.id === net.id) return;
  if (type === "bye") { net.remotes.delete(d.id); return; }
  if (type === "down") {
    const victim = net.remotes.get(d.id);
    if (victim) markDown(victim);
    if (d.by === net.id && victim) {
      const earned = knockOutXp(Math.max(1, Math.min(MAX_LEVEL, Math.floor(d.lv) || 1)));
      gainXp(earned); // first, so the message below replaces the level up message
      showBanner(`You knocked out ${victim.name}: +${earned} experience`);
    }
    return;
  }
  if (type === "field") { receiveField(d); return; }
  let r = net.remotes.get(d.id);
  if (!r) {
    if (type !== "state") return;
    r = { id: d.id, x: d.x, y: d.y, angle: d.a, vx: 0, vy: 0, hidden: false };
    net.remotes.set(d.id, r);
    welcome(d.id);
  }
  r.last = time;
  if (type === "state") {
    r.name = String(d.n).slice(0, 24);
    r.color = playerColors[d.c] ? d.c : 0;
    r.tx = d.x; r.ty = d.y; r.ta = d.a;
    r.vx = d.vx; r.vy = d.vy;
    r.hidden = !!d.h;
    r.hp = typeof d.hp === "number" ? d.hp : combat.maxHp;
    r.shield = !!d.s;
    r.level = isCount(d.lv) ? Math.min(d.lv, MAX_LEVEL) : 1;
    r.maxHp = limited(d.mh, 100, 200);
    r.body = limited(d.b, 6, 30);
    receiveShapeNews(d);
    r.heard = time;
    if (d.d) markDown(r);
    else r.dead = false;
    // A big jump is a respawn: appear there instead of sliding across the arena
    if (Math.hypot(r.tx - r.x, r.ty - r.y) > SNAP_RANGE) { r.x = r.tx; r.y = r.ty; }
  }
  if (type === "shot") {
    r.hidden = false;
    kick(r, -d.dx, -d.dy, 4);
    r.muzzle = 1;
    projectiles.push({ x: d.x, y: d.y, dx: d.dx, dy: d.dy, dist: shot.muzzle, trail: [], owner: d.id, damage: limited(d.m, 8, 20), speed: limited(d.v, 950, 1500), color: (playerColors[r.color] || playerColors[0]).top });
  }
}

function startLocalMode(reason) {
  if (net.mode === "local") return;
  net.mode = "local";
  net.reason = reason;
  try {
    const bc = new BroadcastChannel("infinite-void");
    bc.onmessage = (e) => receive(e.data.type, e.data.payload);
    net.send = (type, payload) => bc.postMessage({ type, payload });
  } catch {
    net.send = () => {};
  }
}

function startSupabase() {
  const client = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  const ch = client.channel("infinite-void-arena", {
    config: { broadcast: { self: false }, presence: { key: net.id } },
  });
  for (const ev of ["state", "shot", "bye", "down", "field"]) {
    ch.on("broadcast", { event: ev }, ({ payload }) => receive(ev, payload));
  }
  ch.on("presence", { event: "leave" }, ({ key }) => net.remotes.delete(key));
  ch.subscribe((status) => {
    if (status === "SUBSCRIBED") {
      net.mode = "online";
      net.send = (type, payload) => ch.send({ type: "broadcast", event: type, payload });
      ch.track({ name: net.name });
    } else if ((status === "CHANNEL_ERROR" || status === "TIMED_OUT") && net.mode !== "online") {
      client.removeChannel(ch);
      startLocalMode("server unreachable");
    }
  });
  // Give up on the server if it has not answered in 8 seconds
  setTimeout(() => {
    if (net.mode === "starting") { client.removeChannel(ch); startLocalMode("server unreachable"); }
  }, 8000);
}

function startNet() {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) { startLocalMode("no server set"); return; }
  const s = document.createElement("script");
  s.src = SUPABASE_JS;
  s.onload = () => { try { startSupabase(); } catch { startLocalMode("server failed to start"); } };
  s.onerror = () => startLocalMode("could not load the server library");
  document.head.appendChild(s);
}

addEventListener("pagehide", () => net.send("bye", { id: net.id }));

// Send our state on the next frame instead of waiting, used right after taking damage
function sendStateNow() { net.sendTimer = 0; }

function sendShot(p) {
  net.send("shot", { id: net.id, x: p.x, y: p.y, dx: p.dx, dy: p.dy, m: +p.damage.toFixed(2), v: Math.round(p.speed) });
}

function updateNet(dt) {
  net.sendTimer -= dt;
  if (net.sendTimer <= 0) {
    net.sendTimer = NET_RATE;
    net.send("state", {
      id: net.id, n: net.name, c: net.color,
      x: Math.round(player.x), y: Math.round(player.y), a: +player.angle.toFixed(3),
      vx: Math.round(player.vx), vy: Math.round(player.vy), h: player.hidden ? 1 : 0,
      hp: Math.round(player.hp), d: player.dead ? 1 : 0,
      s: time < player.shieldUntil ? 1 : 0,
      lv: build.level, mh: tune.health, b: tune.body,
      // Shape damage and shards picked up since the last message, only when there are any
      ...(outbox.hits.length && { k: outbox.hits.splice(0, 40) }),
      ...(outbox.taken.length && { t: outbox.taken.splice(0, 20) }),
    });
  }
  // Smoothly move remote players toward their latest reported position
  const k = 1 - Math.exp(-14 * dt);
  for (const [id, r] of net.remotes) {
    if (time - r.last > NET_TIMEOUT) { net.remotes.delete(id); continue; }
    if (r.tx === undefined) continue;
    // Aim for where they are by now, not where they were when the message left:
    // carry their last speed forward, plus the lag that the smoothing itself adds
    const lead = Math.min(time - r.heard, 0.2) + 1 / 14;
    const edge = HALF - combat.radius;
    const gx = Math.max(-edge, Math.min(edge, r.tx + r.vx * lead));
    const gy = Math.max(-edge, Math.min(edge, r.ty + r.vy * lead));
    r.x += (gx - r.x) * k;
    r.y += (gy - r.y) * k;
    let da = r.ta - r.angle;
    da = Math.atan2(Math.sin(da), Math.cos(da));
    r.angle += da * k;
  }
  // Count everyone we are hearing from, plus ourselves
  net.count = net.remotes.size + 1;
}

function canSee(r) {
  return !r.hidden || Math.hypot(r.x - player.x, r.y - player.y) < REVEAL_RANGE;
}

function netStatus() {
  if (net.mode === "online") return `Online · ${net.count} ${net.count === 1 ? "player" : "players"}`;
  if (net.mode === "local") return `Local mode (${net.reason}) · ${net.count} here`;
  if (net.mode === "error") return "Could not reach the multiplayer server";
  return "Connecting…";
}
