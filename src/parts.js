// Evolution parts: what a tank can bolt onto its body, what each part does to its numbers, and how
// it looks. How the parts act in a fight is in evolve.js.
//
// A tank evolves twice, at the levels in EVOLVE_AT, and each time picks one of two parts. Every part
// belongs to one class only, and the second choice depends on the first, so all 24 are different.
// A choice is stored as 0 or 1, so `evo` is [], [0], [1, 0] and so on. Every part costs something,
// so no build is simply better.

const EVOLVE_AT = [10, 25];

// line: what it does. cost: what it takes away. change: multiplies class numbers. add: is added to them.
// blast: { damage, size, wait } an explosion around a point
const partList = {
  // Normal: gadgets
  turret: { name: "Auto turret", line: "Shoots on its own", cost: "Slower",
    change: { speed: 0.94 }, gun: { damage: 4, rate: 0.6, pellet: 800, range: 340, start: 14, streak: 35, bore: 3.5 } },
  drones: { name: "Drones", line: "Two drones hunt for you", cost: "Less health",
    change: { health: 0.9 }, drone: { damage: 8, wait: 2.6, range: 360, speed: 470, life: 1.2 } },
  repair: { name: "Repair kit", line: "Mends you, even in a fight", cost: "Slower",
    change: { speed: 0.96 }, mend: 0.03 },
  boost: { name: "Rocket boost", line: "Bursts of speed", cost: "Less health",
    change: { health: 0.97 }, dash: { speed: 3, time: 0.22, wait: 3 } },
  fire: { name: "Fire trail", line: "Boosting leaves fire", cost: "Less health",
    change: { health: 0.97 }, burn: { damage: 9, every: 0.3, time: 2.5, reach: 14 } },
  rockets: { name: "Rockets", line: "Rockets join your fire", cost: "Slower",
    change: { speed: 0.97 }, gun: { damage: 32, rate: 2.3, pellet: 640, range: 440, start: 20, streak: 0, bore: 6, splash: 80 } },

  // Tank: owns the ground around it
  spikes: { name: "Spiked body", line: "Ram for heavy damage", cost: "Shorter range",
    change: { range: 0.94, speed: 1.08, health: 1.08 }, add: { body: 34 }, crash: 0.25 },
  magnet: { name: "Magnet", line: "Pulls tanks toward you", cost: "Shorter range",
    change: { range: 0.97 }, pull: { reach: 280, speed: 120 } },
  quake: { name: "Quake", line: "Hurts everyone near you", cost: "Slower",
    change: { speed: 0.97 }, blast: { damage: 28, size: 140, wait: 3 } },
  shield: { name: "Bubble shield", line: "A dome soaks up damage", cost: "Slower",
    change: { speed: 0.93 }, add: { guard: 0.12 }, guardWait: 5, dome: 38 },
  mirror: { name: "Mirror", line: "Throws shots back", cost: "Slower",
    change: { speed: 0.97 }, add: { guard: 0.02 }, back: 0.4 },
  nova: { name: "Nova", line: "Explodes when it breaks", cost: "Less health",
    change: { health: 0.96 }, blast: { damage: 50, size: 170, wait: 4 } },

  // Sniper: one perfect shot, seen or unseen
  scope: { name: "Scope", line: "See further, hit harder", cost: "Slower shots",
    change: { damage: 1.25, range: 1.05, zoom: 0.86, rate: 1.24 } },
  pierce: { name: "Piercing", line: "Shots fly through targets", cost: "Slower",
    change: { damage: 1.12, speed: 0.96 } },
  longshot: { name: "Long shot", line: "Hits harder from far away", cost: "Weak up close",
    far: [0.8, 1.45] }, // damage at the barrel, and at the end of the range
  cloak: { name: "Cloak", line: "Stand still to vanish", cost: "Shorter range",
    change: { speed: 1.1, range: 0.98 }, vanish: 1.2 },
  ambush: { name: "Ambush", line: "Strike harder from hiding", cost: "Less health",
    change: { health: 0.96 }, vanish: 0.7, sly: 1.6 },
  mines: { name: "Mines", line: "Leaves mines behind you", cost: "Slower",
    change: { speed: 0.97 }, blast: { damage: 34, size: 85, wait: 0.3 }, mine: { wait: 3, apart: 90, most: 3, life: 18, arm: 0.7, near: 30 } },

  // Shotgun: once it has you, you stay
  frost: { name: "Frost", line: "Hits slow your target", cost: "Slower shots",
    change: { rate: 1.02 }, chill: 1.3 },
  shatter: { name: "Shatter", line: "Hits slowed tanks harder", cost: "Less health",
    change: { health: 0.96 }, crack: 1.35 },
  coldfield: { name: "Cold field", line: "Slows everyone near you", cost: "Slower",
    change: { speed: 0.96 }, field: 200 },
  leech: { name: "Leech", line: "Hits heal you", cost: "Less health",
    change: { health: 0.94 }, drink: 0.13 },
  venom: { name: "Venom", line: "Hits keep hurting", cost: "Slower",
    change: { speed: 0.97 }, poison: { part: 0.3, time: 2, every: 0.5 } },
  echo: { name: "Second volley", line: "A weaker second shot", cost: "Slower shots",
    change: { rate: 1.1 }, echo: { part: 0.3, wait: 0.14 } },
};

// For each class: the two first choices, and the two that each of them leads to
const evolutions = {
  normal: [["turret", "boost"], [["drones", "repair"], ["fire", "rockets"]]],
  tank: [["spikes", "shield"], [["magnet", "quake"], ["mirror", "nova"]]],
  sniper: [["scope", "cloak"], [["pierce", "longshot"], ["ambush", "mines"]]],
  shotgun: [["frost", "leech"], [["shatter", "coldfield"], ["venom", "echo"]]],
};
// The two parts to choose from after the choices in `evo`, or undefined once both are made
const nextParts = (id, evo) => (evo.length ? evo.length === 1 && evolutions[id][1][evo[0]] || undefined : evolutions[id][0]);

// A class with its parts on: the same kind of object as in classList, with the numbers changed
const forms = new Map();
function formOf(c, evo) {
  const key = c.id + evo.join("");
  let form = forms.get(key);
  if (!form) {
    form = { ...c, parts: evo.map((choice, i) => nextParts(c.id, evo.slice(0, i))[choice]) };
    for (const id of form.parts) {
      const part = partList[id];
      for (const k in part.change) form[k] *= part.change[k];
      for (const k in part.add) form[k] = (form[k] || 0) + part.add[k];
    }
    form.health = Math.round(form.health);
    forms.set(key, form);
  }
  return form;
}
const hasPart = (e, id) => !!classOf(e).parts?.includes(id);

// ---------- Models ----------
const steel = { top: "#cdd3df", side: "#8a92a3" };
const gunmetal = { top: "#59606f", side: "#3a3f4b" };
const charged = { top: "#a9dcff", side: "#4f94c4" };
const ember = { top: "#ff9f5a", side: "#c9692b" };
const crimson = { top: "#e2566a", side: "#96303f" };
const toxic = { top: "#a6e36a", side: "#5f9636" };
const violet = { top: "#c7a8ff", side: "#8a6bd1" };

// The simple parts are a few boxes: [along, across, length, width, bottom, top, colors], and glows:
// [along, across, height, size, color]. `body` boxes sit around the body, `top` ones on the turret.
const looks = {
  repair: { body: [[-20, 0, 7, 16, 2, 11, { top: "#eef1f7", side: "#a2aabb" }]], glows: [[-20, 0, 12, 9, "#7fe0b5"]] },
  fire: { body: [[-13, -20, 13, 4, 2, 9, ember], [-13, 20, 13, 4, 2, 9, ember]] },
  magnet: { top: [[-7, 0, 5, 18, 20, 25, crimson], [1, -6.5, 12, 5, 20, 25, crimson], [1, 6.5, 12, 5, 20, 25, crimson], [8, -6.5, 4, 5, 20, 25, steel], [8, 6.5, 4, 5, 20, 25, steel]] },
  quake: { top: [[-2, 0, 15, 15, 20, 23, gunmetal], [-2, 0, 8, 8, 23, 28, ember]] },
  mirror: { top: [[-2, 0, 10, 10, 20, 24, steel]] },
  nova: { top: [[-2, 0, 10, 10, 20, 24, violet]] },
  pierce: { top: [[49, 0, 11, 3, 12, 15, steel]] },
  longshot: { top: [[27, -5, 30, 2.5, 12, 17, charged], [27, 5, 30, 2.5, 12, 17, charged]] },
  cloak: { top: [[-3, -9, 14, 3, 11, 19, violet], [-3, 9, 14, 3, 11, 19, violet]] },
  ambush: { top: [[6, 0, 4, 12, 20, 23, crimson]] },
  mines: { body: [[-18, 0, 7, 16, 2, 9, gunmetal]], glows: [[-18, 0, 10, 8, "#ff6b6b"]] },
  frost: { top: [[21, -6.5, 6, 11, 9, 18, charged], [21, 6.5, 6, 11, 9, 18, charged]] },
  shatter: { top: [[-4, -8, 6, 6, 20, 28, charged], [-4, 0, 6, 6, 20, 25, charged], [-4, 8, 6, 6, 20, 28, charged]] },
  coldfield: { top: [[-2, 0, 11, 11, 20, 23, gunmetal], [-2, 0, 6, 6, 23, 27, charged]] },
  leech: { top: [[-1, -16, 14, 5, 11, 19, crimson], [-1, 16, 14, 5, 11, 19, crimson]] },
  venom: { top: [[-2, 0, 8, 15, 20, 25, toxic]] },
  echo: { top: [[13, -6.5, 16, 6, 19, 23, gunmetal], [13, 6.5, 16, 6, 19, 23, gunmetal]] },
};
const partBox = (t, angle, [u, v, len, wide, z0, z1, colors]) => {
  const at = t.around(angle, u, v);
  return { y: at[1], draw: () => drawBox({ x: at[0], y: at[1], angle, len, wide, z0, z1, lx: t.lx, ly: t.ly, round: 2 }, colors) };
};

// Parts fixed around the body. `far` ones are painted before the body, the others after it.
// t: { x, y, lx, ly, around } from paintBlock
function paintLowParts(p, c, t, far) {
  const a = p.bodyAngle || 0, s = c.size;
  const list = [];
  for (const id of c.parts || []) {
    for (const box of looks[id]?.body || []) list.push(partBox(t, a, box));
    for (const [u, v, z, size, color] of looks[id]?.glows || []) {
      const at = t.around(a, u, v);
      list.push({ y: at[1] + 0.1, draw: () => drawGlow(at[0], Y(at[1], z), size, color, 0.8) });
    }
    if (id === "spikes") {
      // Two steel wedges on every side
      for (let k = 0; k < 4; k++) for (const v of [-s * 0.2, s * 0.2]) {
        const angle = a + k * Math.PI / 2, at = t.around(angle, s / 2 + 1, v);
        list.push({ y: at[1], draw: () => drawPrism({ x: at[0], y: at[1], angle, outline: [[-1, -4.5], [13, 0], [-1, 4.5]], z0: 2, z1: 8, lx: t.lx, ly: t.ly, round: 1.5 }, steel) });
      }
    }
    if (id === "boost") {
      for (const v of [-s * 0.24, s * 0.24]) {
        list.push(partBox(t, a, [-s / 2 - 4, v, 9, 9, 2, 10, gunmetal]));
        const out = t.around(a, -s / 2 - 11, v), power = p.dashing ? 1 : 0.28;
        list.push({ y: out[1], draw: () => drawGlow(out[0], Y(out[1], 6), 9 + 15 * power, "#ff9f5a", 0.35 + 0.6 * power) });
      }
    }
  }
  for (const it of list.filter((it) => it.y < t.y === far).sort((q, r) => q.y - r.y)) it.draw();
}

// Parts fixed to the turret, painted last
function paintHighParts(p, c, t, colors) {
  const h = player.height, deck = player.deck;
  const [tl, tw] = c.turret;
  const box = (angle, ...shape) => partBox(t, angle, shape).draw();
  for (const id of c.parts || []) {
    const boxes = (looks[id]?.top || []).map((shape) => ({ ...partBox(t, p.angle, shape), z: shape[4] }));
    for (const it of boxes.sort((q, r) => q.z - r.z || q.y - r.y)) it.draw();
    if (id === "rockets") {
      const sides = [-1, 1].sort((a, b) => a * Math.cos(p.angle) - b * Math.cos(p.angle));
      for (const side of sides) {
        box(p.angle, 8, side * (tw / 2 + 4), 5, 6, deck + 1, deck + 7, ember);
        box(p.angle, -1, side * (tw / 2 + 4), 18, 8, deck, deck + 9, gunmetal);
      }
    }
    if (id === "scope") {
      box(p.angle, 0, 0, tl * 0.9, 6, h, h + 5, gunmetal);
      const lens = t.around(p.angle, tl * 0.5, 0);
      drawGlow(lens[0] + t.lx, Y(lens[1], h + 3) + t.ly, 7, "#8fd3ff", 0.9);
    }
    if (id === "turret") {
      const g = p.gunAngle ?? p.angle;
      const barrel = () => box(g, 8, 0, 11, 4, h + 2, h + 5, gunmetal);
      if (Math.sin(g) < 0) barrel();
      box(g, 0, 0, 11, 11, h, h + 7, { top: shade(colors.top, 1.1), side: colors.side });
      if (Math.sin(g) >= 0) barrel();
    }
  }
}

// The bubble: a clear dome over the whole tank. Seen from above at a slant, a dome is a round top
// standing on the front half of its floor ring. Painted once for each color, then reused.
const domes = new Map();
const domeColor = (c) => (c.parts.includes("mirror") ? "#eef1f7" : c.parts.includes("nova") ? "#c7a8ff" : "#8fd3ff");
function domeOf(color) {
  let picture = domes.get(color);
  if (!picture) {
    picture = document.createElement("canvas");
    picture.width = picture.height = 256;
    const g = picture.getContext("2d"), R = 120;
    g.translate(128, 128);
    const outline = () => { g.beginPath(); g.arc(0, 0, R, Math.PI, 0); g.ellipse(0, 0, R, R * TILT, 0, 0, Math.PI); g.closePath(); };
    const fill = g.createRadialGradient(0, -8, R * 0.35, 0, -8, R * 1.04);
    fill.addColorStop(0, color + "0c");
    fill.addColorStop(0.7, color + "26");
    fill.addColorStop(1, color + "77");
    outline();
    g.fillStyle = fill;
    g.fill();
    g.strokeStyle = color;
    g.lineWidth = 5;
    g.stroke();
    // One shine on the side the light comes from
    g.strokeStyle = "rgba(255, 255, 255, 0.75)";
    g.lineWidth = 7;
    g.lineCap = "round";
    g.beginPath();
    g.arc(0, 0, R * 0.8, Math.PI * 1.14, Math.PI * 1.36);
    g.stroke();
    domes.set(color, picture);
  }
  return picture;
}
const bubbleUp = (e) => hasPart(e, "shield") && (e.guard ?? 1) > 0.02;
function paintBubble(p, c, x, y) {
  if (!bubbleUp(p)) return;
  const guard = p.guard ?? 1;
  const r = partList.shield.dome * Math.min(1, 0.7 + guard * 1.5) * 128 / 120; // swells back when it returns
  const alpha = ctx.globalAlpha;
  ctx.globalAlpha = Math.min(1, 0.4 + 0.5 * guard + 0.4 * (p.flash || 0));
  ctx.drawImage(domeOf(domeColor(c)), x - r, Y(y) - r, r * 2, r * 2);
  ctx.globalAlpha = alpha;
}

// One drone, floating beside its tank
function drawDrone(d, colors) {
  drawFootprint(d.x, d.y, d.angle, [[6, -6], [6, 6], [-6, 6], [-6, -6]]);
  const at = { x: d.x, y: d.y, angle: d.angle, lx: 0, ly: 0, round: 2 };
  const z = 15 + Math.sin(time * 5 + d.i * 3) * 1.5;
  drawBox({ ...at, len: 6, wide: 20, z0: z + 1, z1: z + 4 }, gunmetal);
  drawBox({ ...at, len: 13, wide: 10, z0: z, z1: z + 7 }, colors);
  if (d.target) drawGlow(d.x, Y(d.y, z + 3), 20, glowOf(colors), 0.6);
}
