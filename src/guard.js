// Guards against broken and forged messages. Anyone can read the public key of the server and send what they like, so
// nothing that arrives is trusted: numbers are held to what is possible, places in lists must exist, and nobody
// attacks faster than their tank can. This limits what a cheater can do to others. It cannot stop one who only changes
// their own game (health, place, speed): that needs a server that plays along.

const MAX_PLAYERS = 40;  // others in the arena at once; more are not taken in
const NEWCOMER = 1;      // seconds before someone we have just heard of can hurt anybody
const SHOT_REACH = 300;  // units between a shot and the last known place of whoever fired it
const FASTEST = 2500;    // units per second, faster than any tank ever is

// Ids of players start with a p and those of bots with a b, so one can never pass for the other
const isPlayerId = (v) => typeof v === "string" && /^p[0-9a-z]{11}$/.test(v);
const newPlayerId = () => "p" + Array.from(crypto.getRandomValues(new Uint8Array(11)), (v) => (v % 36).toString(36)).join("");

// A place in a list. Without this "length" or "map" would pass, because lists have those too
const inList = (list, i) => Number.isInteger(i) && i >= 0 && i < list.length;
const within = (v, least, most, other = 0) => (Number.isFinite(v) ? Math.max(least, Math.min(most, v)) : other);

// Allowances: `most` at once, refilled by `each` per second of real time, because the clock of the game stands still in a
// hidden tab. box is any object that keeps them
function spend(box, key, each, most, cost = 1) {
  const now = performance.now() / 1000, a = box[key] ||= { left: most, at: now };
  a.left = Math.min(most, a.left + (now - a.at) * each);
  a.at = now;
  if (a.left < cost) return false;
  a.left -= cost;
  return true;
}
// They outlive the player, or leaving and coming back would fill them again
const allowances = new Map(); // id -> { box, at }
function allowed(id, key, each, most, cost) {
  const now = performance.now();
  if (allowances.size > MAX_PLAYERS * 5) for (const [k, a] of allowances) if (now - a.at > 30000) allowances.delete(k);
  if (allowances.size > 5000) allowances.clear(); // a flood of made up ids must not fill the memory
  let a = allowances.get(id);
  if (!a) allowances.set(id, a = { box: Object.create(null) });
  a.at = now;
  return spend(a.box, key, each, most, cost);
}

// Shots per second somebody may send, with room for messages that arrive in a bunch
const inBunches = (each) => [each * 1.25, Math.max(2, each)];
const fastest = () => mostGain("tempo"); // how much Tempo adds at most
function mayShoot(r, d) {
  if (r.ship !== null) return false; // ships have attacks of their own (receiveCast in ascend.js)
  if (Math.hypot(d.x - r.tx, d.y - r.ty) > SHOT_REACH) return false;
  const c = classOf(r);
  if (d.g === 1) return allowed(r.id, "turret", ...inBunches(gunSpots(c).length / partList.turret.gun.rate));
  if (d.g) return allowed(r.id, "rockets", ...inBunches(1 / partList.rockets.gun.rate));
  return allowed(r.id, "shot", ...inBunches((hasPart(r, "echo") ? 2 : 1) * fastest() / c.rate));
}
// Attacks wait for a moment after someone appears, and pile up nowhere while this tab is hidden
const mayAttack = (r) => time - r.since > NEWCOMER && performance.now() - last < NET_TIMEOUT * 1000;

// ---------- When a frame fails ----------
// The next frame always comes. Everything that others brought is dropped and arrives again with their next message
let failures = 0;
function recover(error) {
  if (failures++ < 5) console.error(error);
  ctx = canvas.getContext("2d");
  resize(); // also clears whatever state the canvas was left in
  net.remotes.clear();
  for (const list of [bots.list, projectiles, bolts, mines, shells, venoms, trails, rifts, thunders, strikes, ascents]) list.length = 0;
}
