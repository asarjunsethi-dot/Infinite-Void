// Evolution parts: what a tank can bolt onto its body, what each part does to its numbers, and how
// it looks. How the parts act in a fight is in evolve.js.
//
// A tank evolves twice, at the levels in EVOLVE_AT, and each time picks one of two parts of its
// class. A choice is stored as 0 or 1, so `evo` is [], [0], [1, 0] and so on. Every part costs
// something, so no build is simply better.

const EVOLVE_AT = [10, 25];

// line: what it does. cost: what it takes away. change: multiplies class numbers. add: is added to them
const partList = {
  turret: { name: "Auto turret", line: "Shoots on its own", cost: "Slower",
    change: { speed: 0.94 }, gun: { damage: 4, rate: 0.6, pellet: 800, range: 340, start: 14, streak: 35, bore: 3.5 } },
  drones: { name: "Drones", line: "Two drones hunt for you", cost: "Less health",
    change: { health: 0.9 }, drone: { damage: 8, wait: 2.6, range: 360, speed: 470, life: 1.2 } },
  rockets: { name: "Rockets", line: "Rockets join your fire", cost: "Slower",
    change: { speed: 0.97 }, gun: { damage: 32, rate: 2.3, pellet: 640, range: 440, start: 20, streak: 0, bore: 6, splash: 80 } },
  spikes: { name: "Spiked body", line: "Ram for heavy damage", cost: "Shorter range",
    change: { range: 0.94, speed: 1.08, health: 1.08 }, add: { body: 34 }, crash: 0.25 },
  shield: { name: "Shield", line: "Soaks up damage, recharges", cost: "Slower",
    change: { speed: 0.93 }, guard: 0.12, guardWait: 5 },
  boost: { name: "Rocket boost", line: "Bursts of speed", cost: "Less health",
    change: { health: 0.97 }, dash: { speed: 3, time: 0.22, wait: 3 } },
  scope: { name: "Scope", line: "See further, hit harder", cost: "Slower shots",
    change: { damage: 1.25, range: 1.05, zoom: 0.86, rate: 1.24 } },
};

// The two choices of each class at each evolution
const evolutions = {
  normal: [["turret", "boost"], ["drones", "rockets"]],
  tank: [["spikes", "shield"], ["turret", "rockets"]],
  sniper: [["scope", "boost"], ["drones", "shield"]],
  shotgun: [["spikes", "boost"], ["rockets", "shield"]],
};

// A class with its parts on: the same kind of object as in classList, with the numbers changed
const forms = new Map();
function formOf(c, evo) {
  const key = c.id + evo.join("");
  let form = forms.get(key);
  if (!form) {
    form = { ...c, parts: evo.map((choice, i) => evolutions[c.id][i][choice]) };
    for (const id of form.parts) {
      const part = partList[id];
      for (const k in part.change) form[k] *= part.change[k];
      for (const k in part.add) form[k] += part.add[k];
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

// Parts fixed around the body. `far` ones are painted before the body, the others after it.
// t: { x, y, lx, ly, around } from paintBlock
function paintLowParts(p, c, t, far) {
  const a = p.bodyAngle || 0, s = c.size;
  const list = [];
  const box = (at, len, wide, z0, z1, colors, angle = a) =>
    list.push({ y: at[1], draw: () => drawBox({ x: at[0], y: at[1], angle, len, wide, z0, z1, lx: t.lx, ly: t.ly, round: 2 }, colors) });
  for (const id of c.parts || []) {
    if (id === "spikes") {
      // Two steel wedges on every side
      for (let k = 0; k < 4; k++) for (const v of [-s * 0.2, s * 0.2]) {
        const angle = a + k * Math.PI / 2, at = t.around(angle, s / 2 + 1, v);
        list.push({ y: at[1], draw: () => drawPrism({ x: at[0], y: at[1], angle, outline: [[-1, -4.5], [13, 0], [-1, 4.5]], z0: 2, z1: 8, lx: t.lx, ly: t.ly, round: 1.5 }, steel) });
      }
    }
    if (id === "shield") {
      // A plate on every side: blue while it holds, dark once broken
      const colors = (p.guard ?? 1) > 0.02 ? charged : gunmetal;
      for (let k = 0; k < 4; k++) {
        const angle = a + k * Math.PI / 2;
        box(t.around(angle, s / 2 + (c.posts ? 9 : 6), 0), 4, s * 0.62, 1, 12, colors, angle);
      }
    }
    if (id === "boost") {
      for (const v of [-s * 0.24, s * 0.24]) {
        const at = t.around(a, -s / 2 - 4, v);
        box(at, 9, 9, 2, 10, gunmetal);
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
  const box = (angle, u, v, len, wide, z0, z1, paint) => {
    const at = t.around(angle, u, v);
    drawBox({ x: at[0], y: at[1], angle, len, wide, z0, z1, lx: t.lx, ly: t.ly, round: 2 }, paint);
  };
  for (const id of c.parts || []) {
    if (id === "rockets") {
      const sides = [-1, 1].sort((a, b) => a * Math.cos(p.angle) - b * Math.cos(p.angle));
      for (const side of sides) {
        box(p.angle, 8, side * (tw / 2 + 4), 5, 6, deck + 1, deck + 7, { top: "#ff9f5a", side: "#c9692b" });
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

// One drone, floating beside its tank
function drawDrone(d, colors) {
  drawFootprint(d.x, d.y, d.angle, [[6, -6], [6, 6], [-6, 6], [-6, -6]]);
  const at = { x: d.x, y: d.y, angle: d.angle, lx: 0, ly: 0, round: 2 };
  const z = 15 + Math.sin(time * 5 + d.i * 3) * 1.5;
  drawBox({ ...at, len: 6, wide: 20, z0: z + 1, z1: z + 4 }, gunmetal);
  drawBox({ ...at, len: 13, wide: 10, z0: z, z1: z + 7 }, colors);
  if (d.target) drawGlow(d.x, Y(d.y, z + 3), 20, glowOf(colors), 0.6);
}
