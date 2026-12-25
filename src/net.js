// Multiplayer: shares player positions and shots through Supabase Realtime broadcast.
// Without Supabase settings it falls back to a local mode that links tabs of the same browser,
// which is how multiplayer can be tested without a server.
// Uses player, projectiles, time, HALF from game.js and the settings in config.js.

const emerald = { light: "#5fe3a1", mid: "#27b873", dark: "#0d6b40", glow: "#1fd07f" }; // the inset, the top and the side of a stone, and its light
const playerColors = [
  { name: "Gold", top: "#ffd166", side: "#e8963d" },
  { name: "Coral", top: "#ff8a7a", side: "#d1584a" },
  { name: "Mint", top: "#7fe0b5", side: "#3fa57c" },
  { name: "Sky", top: "#8fd3ff", side: "#4c97c9" },
  { name: "Lilac", top: "#c7a8ff", side: "#8a6bd1" },
  { name: "Orange", top: "#ff9f5a", side: "#c9692b" },
  { name: "Lime", top: "#c6e86c", side: "#86a93a" },
  { name: "Ruby", top: "#ee5a66", side: "#a42f3d" },
  { name: "Blue", top: "#5f8fff", side: "#355fc0" },
  { name: "White", top: "#eef1f7", side: "#a2aabb" },
  // Black would vanish as light, so its pellets, map marker and sparks use a silver glow
  { name: "Black", top: "#4b4f5c", side: "#23252d", glow: "#b4bdd2" },
  // Only for the player with this name. Always at the end of the list
  // gems: stones set into the body, the barrels and the turret of an Ascendant (setStone in tanks.js). barrel: of the barrels (tanks.js, ships.js)
  { name: "Black with emeralds", top: "#1d1e23", side: "#101115", glow: "#46dd95", gems: emerald, barrel: { top: "#2a2b32", side: "#141519" }, only: "niki" },
];
const ownColors = { niki: { color: 11, turret: 11, stamp: 1, mark: "#ffd23f", star: emerald, circle: "#35e08f" } }; // what that name wears at first. mark: the color of the stamps, star: the stone the star is cut from, circle: the color of the magic circle under the tank
const ownOf = (name) => (Object.hasOwn(ownColors, name.toLowerCase()) ? ownColors[name.toLowerCase()] : null);
const mayWear = (name, i) => inList(playerColors, i) && (!playerColors[i].only || playerColors[i].only === name.toLowerCase());
const glowOf = (colors) => colors.glow || colors.top;
// The paint of a whole tank. The body color is the player's color everywhere else (pellets, sparks, map).
const paintOf = (e) => ({ ...(playerColors[e.color] || playerColors[0]), turret: playerColors[e.turret], stamp: e.stamp, mark: ownOf(e.name || "")?.mark, star: ownOf(e.name || "")?.star, circle: ownOf(e.name || "")?.circle });

// Names: single spaces, no invisible or direction changing characters, at most 16 characters
const NAME_LENGTH = 16;
const cleanName = (v) => [...String(v ?? "").replace(/[\p{C}\p{Zl}\p{Zp}]/gu, "").replace(/\s+/g, " ").trim()].slice(0, NAME_LENGTH).join("");

const net = {
  id: newPlayerId(),
  name: "Player " + Math.floor(1000 + Math.random() * 9000),
  color: Math.floor(Math.random() * playerColors.filter((c) => !c.only).length),
  stamp: 0,             // on the turret (skins.js)
  turret: 0,            // color of the turret, set with the body color in screens.js
  remotes: new Map(),   // id -> remote player
  mode: "starting",     // starting, online, local, error
  lost: false,          // online, but the line is down for the moment
  count: 1,
  sendTimer: 0,
  out: () => {},        // hands a message to the server, or to the other tabs
  send: (type, payload) => net.out(type, payload),
};
// The player with this name may try every build in the game (test.js)
const TESTER = "arjun";
const testerName = () => net.name.toLowerCase() === TESTER;
const isTester = () => prefs.tools && testerName(); // a switch in the settings turns them off, and the levels then count as for everyone
const NET_RATE = 1 / 15;     // state messages per second: 15
const NET_TIMEOUT = 4;       // seconds without a message before a player is removed
const SNAP_RANGE = 300;      // a remote player further than this from their new position jumps there
const REVEAL_RANGE = 150;    // hidden players closer than this are visible, as in Brawl Stars

// A number from another player, kept between what their class starts with and a sensible ceiling
const limited = (v, base, most) => (typeof v === "number" && v >= base ? Math.min(v, most) : base);

// A target in a message: the number of a shape, or the id of a player or bot
const nameOfTarget = (e) => (e.kind ? e.slot : e.id);
const targetOf = (t) => (t === net.id ? player : typeof t === "number" ? shapes[t] : foeById(t)) || null;

// How many seconds longer than usual a message was on its way. Mobile connections hand messages over in bunches, and
// without this a late one would pull its sender back. at: the clock of the sender in milliseconds, which only counts
// against itself
function lateBy(r, at) {
  if (!Number.isFinite(at)) return 0;
  const way = performance.now() - at;
  // The quickest message so far is the measure. It rises slowly, because clocks and routes change
  r.quickest = Math.min(way, (r.quickest ?? way) + 0.5);
  const late = (way - r.quickest) / 1000;
  if (late < 1) return Math.min(late, 0.25);
  r.quickest = way; // their clock stood still for a while, as on a phone that slept
  return 0;
}

function markDown(r) {
  if (r.dead === false) { // not for someone who was already down when we first heard of them
    wreck(r, paintOf(r));
    playSound("wreck", r.x, r.y);
  }
  r.dead = true;
}

// Whatever is wrong with a message, it must never stop the game
function receive(type, d) {
  if (!d || !isPlayerId(d.id) || d.id === net.id) return;
  if (!net.remotes.has(d.id) && net.remotes.size >= MAX_PLAYERS) return;
  if (!allowed(d.id, "message", 120, 240)) return;
  try { take(type, d); } catch (e) { if (failures++ < 5) console.warn("A message was left out:", e); }
}
function take(type, d) {
  if (type === "bye") { net.remotes.delete(d.id); return; }
  if (type === "down") {
    const victim = net.remotes.get(d.id);
    if (!victim) return;
    // Worth something once per life, only after you hurt them, and never more than the level they showed
    const real = victim.dead === false && time - (victim.struckAt ?? -99) < 15 && allowed(d.id, "down", 1 / combat.respawn, 1);
    markDown(victim);
    if (d.by === net.id && real) wonFight(victim, within(Math.floor(d.lv), 1, victim.level || 1, 1));
    return;
  }
  if (type === "field") { receiveField(d); return; }
  if (type === "hello") { welcome(d.id); return; } // someone on the title screen asks for the shapes
  let r = net.remotes.get(d.id);
  if (!r) {
    if (type !== "state" || ![d.x, d.y, d.a].every(Number.isFinite)) return;
    r = { id: d.id, x: within(d.x, -HALF, HALF), y: within(d.y, -HALF, HALF), angle: d.a, vx: 0, vy: 0, hidden: false, cls: 0, since: time };
    net.remotes.set(d.id, r);
    welcome(d.id);
  }
  if (type === "state") {
    if (![d.x, d.y, d.a].every(Number.isFinite)) return;
    r.last = time;
    r.name = cleanName(d.n) || "Player";
    r.cls = inList(classList, d.cl) ? d.cl : 0;
    receiveShip(r, d);
    r.level = within(Math.floor(d.lv), 1, topLevel(r), 1);
    // Evolutions: the number of each choice, and only as many as the level allows
    const picks = r.ship === null ? EVOLVE_CHOICES : shipOf(r).skills.map((list) => list.length);
    const evo = (Array.isArray(d.e) ? d.e : []).slice(0, Math.min(picks.length, (r.ship === null ? EVOLVE_AT : SKILL_AT).filter((at) => r.level >= at).length));
    const grown = r.evo && evo.length > r.evo.length;
    r.evo = evo.every((v, i) => isCount(v) && v < picks[i]) ? evo : [];
    receiveHeat(r, d);
    receiveIce(r, d);
    receiveStone(r, d);
    receiveGlass(r, d);
    receiveSniper(r, d);
    receiveShotgun(r, d);
    receiveGift(r, d);
    r.guard = within(d.g, 0, 1, 1);
    r.rush = within(d.j, 0, 1);
    r.frost = within(d.f, 0, 1);
    r.frostAt = time;
    if (d.z > 0) freeze(r, Math.min(d.z, partList.water.freeze.hold)); else r.heldUntil = 0;
    if (d.w > 0) showStun(r, Math.min(d.w, partList.stunquake.stun.hold)); else r.stunUntil = 0;
    r.charge = within(d.q, 0, 1);
    r.ward = within(d.u, 0, 1, 1);
    r.radius = classOf(r).radius;
    r.color = mayWear(r.name, d.c) ? d.c : 0;
    r.turret = mayWear(r.name, d.ct) ? d.ct : r.color;
    r.stamp = inList(stampList, d.sm) ? d.sm : 0;
    r.tx = within(d.x, -HALF, HALF); r.ty = within(d.y, -HALF, HALF); r.ta = d.a;
    r.vx = within(d.vx, -FASTEST, FASTEST); r.vy = within(d.vy, -FASTEST, FASTEST);
    r.hidden = !!d.h;
    r.warded = !!d.s; // the shield that is drawn
    r.shield = r.warded || casedNow(r) || aloft(r);
    r.rookie = d.s === 2; // still under the long shield of a new player: cannot hurt players either
    r.score = isCount(d.sc) ? d.sc : 0;
    r.maxHp = limited(d.mh, classOf(r).health, Math.ceil(classOf(r).health * mostGain("health")));
    r.hp = within(d.hp, 0, r.maxHp, r.maxHp);
    r.body = limited(d.b, classOf(r).body, classOf(r).body + 3 * MAX_RANK);
    r.heard = time - lateBy(r, d.at);
    receiveShapeNews(d);
    receiveBotNews(r, d);
    if (d.d) markDown(r);
    // A big jump is a respawn: appear there instead of sliding across the arena
    const back = r.dead && !d.d;
    if (back || Math.hypot(r.tx - r.x, r.ty - r.y) > SNAP_RANGE) { r.x = r.tx; r.y = r.ty; }
    if (grown && !r.hidden) showEvolution(r, playerColors[r.color]);
    if (back && !r.hidden) arrive(r, playerColors[r.color]);
    if (!d.d) r.dead = false;
  }
  if (type === "state" || !mayAttack(r)) return;
  if (type === "drone") (r.ship === null ? receiveDrone : receiveMinion)(r, d);
  if (type === "burst") receiveBurst(r, d);
  if (type === "mine") receiveMine(r, d);
  if (type === "cast") receiveCast(r, d);
  if (type === "shot") {
    if (!Array.isArray(d.a) || !Number.isFinite(d.x) || !Number.isFinite(d.y) || !mayShoot(r, d)) return;
    r.hidden = false;
    const c = classOf(r);
    if (d.g) { receiveGun(r, d); return; }
    const angles = d.a.slice(0, c.pellets).filter(Number.isFinite);
    if (!angles.length) return;
    const middle = angles.reduce((sum, a) => sum + a, 0) / angles.length;
    kick(r, -Math.cos(middle), -Math.sin(middle), c.kick);
    r.muzzle = 1;
    recoil(r);
    playShot(r);
    const power = { damage: limited(d.m, c.damage, c.damage * mostGain("damage")) * volleyGain(r, d.k), pellet: limited(d.v, c.pellet, c.pellet * mostGain("pellet") + 1), range: c.range };
    const from = { x: d.x, y: d.y, cls: r.cls, evo: r.evo };
    const seek = d.t !== undefined && c.parts?.includes("mark") && typeof d.t !== "number" ? targetOf(d.t) : null; // turns toward a marked target (aim.js)
    const push = d.k === ECHO && hasPart(r, "shockwave");
    if (push) wave(d.x, d.y, "#ffb36b", 95, 0.35, [middle, 0.55]);
    for (const a of angles) projectiles.push({ ...makePellet(from, d.id, a, power, glowOf(playerColors[r.color] || playerColors[0])), seek, push });
  }
}

function startLocalMode(reason) {
  if (net.mode === "local") return;
  net.mode = "local";
  net.reason = reason;
  try {
    const bc = new BroadcastChannel("infinite-void");
    bc.onmessage = (e) => receive(e.data?.type, e.data?.payload);
    net.out = (type, payload) => bc.postMessage({ type, payload });
  } catch {
    net.out = () => {};
  }
}

function startSupabase() {
  const client = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  const ch = client.channel("infinite-void-arena-30", {
    config: { broadcast: { self: false }, presence: { key: net.id } },
  });
  for (const ev of ["state", "shot", "bye", "down", "field", "drone", "burst", "mine", "cast", "hello"]) {
    ch.on("broadcast", { event: ev }, ({ payload }) => receive(ev, payload));
  }
  ch.on("presence", { event: "leave" }, ({ key }) => net.remotes.delete(key));
  ch.subscribe((status) => {
    if (status === "SUBSCRIBED") {
      net.mode = "online";
      net.lost = false;
      // While the line is down the library would send every message as a web request of its own, 15 each second
      net.out = (type, payload) => { if (ch.state === "joined") ch.send({ type: "broadcast", event: type, payload }); };
      ch.track({ name: net.name });
    } else if ((status === "CHANNEL_ERROR" || status === "TIMED_OUT") && net.mode !== "online") {
      client.removeChannel(ch);
      startLocalMode("server unreachable");
    } else if (net.mode === "online") net.lost = true; // the library tries again by itself
  });
  // A phone that slept or changed its network often has a dead line that looks alive for up to a minute. Ask at once: a
  // question still open at the next one makes the library connect again
  const check = () => {
    if (document.hidden || net.mode !== "online" || !client.realtime.isConnected()) return;
    client.realtime.sendHeartbeat();
    setTimeout(() => { if (client.realtime.pendingHeartbeatRef) client.realtime.sendHeartbeat(); }, 4000);
  };
  document.addEventListener("visibilitychange", check);
  addEventListener("online", check);
  // Give up on the server if it has not answered in 8 seconds
  setTimeout(() => {
    if (net.mode === "starting") { client.removeChannel(ch); startLocalMode("server unreachable"); }
  }, 8000);
}

function startNet() {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) { startLocalMode("no server set"); return; }
  const s = document.createElement("script");
  s.src = SUPABASE_JS;
  s.integrity = SUPABASE_JS_HASH;
  s.crossOrigin = "anonymous";
  s.onload = () => { try { startSupabase(); } catch { startLocalMode("server failed to start"); } };
  s.onerror = () => startLocalMode("could not load the server library");
  document.head.appendChild(s);
}

addEventListener("pagehide", () => net.send("bye", { id: net.id }));

// Send our state on the next frame instead of waiting, used right after taking damage
function sendStateNow() { net.sendTimer = 0; }

// One message for a whole shot, however many pellets it has
function sendShot(angles, kind, seek) {
  net.send("shot", {
    id: net.id, x: +player.x.toFixed(1), y: +player.y.toFixed(1),
    a: angles.map((a) => +a.toFixed(4)), m: +tune.damage.toFixed(2), v: Math.round(tune.pellet),
    ...(kind && { k: kind }), ...(seek && { t: nameOfTarget(seek) }),
  });
}

function updateNet(dt) {
  net.sendTimer -= dt;
  if (net.sendTimer <= 0 && !player.away) {
    net.sendTimer = NET_RATE;
    net.send("state", {
      id: net.id, at: Math.round(performance.now()), n: net.name, c: net.color, ct: net.turret, cl: player.cls,
      x: Math.round(player.x), y: Math.round(player.y), a: +player.angle.toFixed(3),
      vx: Math.round(player.vx + (player.gustX || 0)), vy: Math.round(player.vy + (player.gustY || 0)), h: player.hidden ? 1 : 0,
      hp: Math.round(player.hp), d: player.dead ? 1 : 0,
      s: player.rookie ? 2 : time < player.shieldUntil ? 1 : 0, sc: Math.min(999999, build.score),
      e: player.evo, ...(hasPart(player, "shield") && { g: +player.guard.toFixed(2) }), ...(player.rush > 0 && { j: +player.rush.toFixed(1) }), ...(frostOf(player) > 0.03 && { f: +frostOf(player).toFixed(2) }), ...(icedNow(player) && !player.dead && { z: +(player.heldUntil - time).toFixed(2) }), ...(stunnedNow(player) && !player.dead && { w: +(player.stunUntil - time).toFixed(2) }), ...(chargeShown(player) && { q: +(player.charge || 0).toFixed(2) }), ...(player.ward < 1 && { u: +player.ward.toFixed(2) }), ...(net.stamp && { sm: net.stamp }),
      lv: build.level, mh: tune.health, b: tune.body,
      // Shape damage and shards picked up since the last message, only when there are any
      ...(outbox.hits.length && { k: outbox.hits.splice(0, 40) }),
      ...(outbox.taken.length && { t: outbox.taken.splice(0, 20) }),
      ...shipNews(),
      ...botNews(),
    });
  }
  for (const [id, r] of net.remotes) {
    if (time - r.last > NET_TIMEOUT) { net.remotes.delete(id); continue; }
    if (r.tx !== undefined) followNews(r, dt);
  }
  // Count everyone we are hearing from, plus ourselves
  net.count = net.remotes.size + (player.away ? 0 : 1);
}

// Smoothly move a remote player or a bot toward the latest reported position
function followNews(r, dt) {
  const k = 1 - Math.exp(-14 * dt);
  // Aim for where they are by now, not where they were when the message left:
  // carry their last speed forward, plus the lag that the smoothing itself adds
  const lead = Math.min(time - r.heard, 0.3) + 1 / 14;
  const edge = HALF - (r.radius || combat.radius);
  const gx = Math.max(-edge, Math.min(edge, r.tx + r.vx * lead));
  const gy = Math.max(-edge, Math.min(edge, r.ty + r.vy * lead));
  r.x += (gx - r.x) * k;
  r.y += (gy - r.y) * k;
  const da = r.ta - r.angle;
  r.angle += Math.atan2(Math.sin(da), Math.cos(da)) * k;
}

function canSee(r) {
  return !r.hidden || Math.hypot(r.x - player.x, r.y - player.y) < REVEAL_RANGE;
}

function netStatus() {
  const people = net.count === 1 ? "1 player" : net.count + " players";
  if (net.mode === "online") return net.lost ? "Connecting again" : `Online, ${people}`;
  if (net.mode === "local") return `Offline (${net.reason})`;
  return "Connecting";
}
