// DRAFT, not part of the game: the parts of the eight skills proposed for the Snipers of the Ascendants at level 165.
// Every Sniper has two paths: one rebuilds its gun, the other its hull. The functions use the tools inside shipArt (ships.js) and
// belong right before `const hulls` there once they are approved. The draft pictures were painted with them put in that place.
// e: the colors of the element. k: 0 to 1, how ready or how charged the part is, as said at each

  const over = (n = 0) => (Math.sin(pose.a) < 0 ? 15 + n : 0.5 + n); // what stands at the back and is higher than the turret
  const aft = (n = 0) => (Math.sin(pose.a) < 0 ? 2.5 + n : 0.04 + n); // what is low at the back

  // ---------- Javelin ----------
  // Long Burn (gun): a heavy breech and a jacket of iron with five cells that light up one after another. k: the charge
  function longBurnParts(e, k) {
    const b = pose.back, cell = (i) => Math.max(0, Math.min(1, k * 5 - i));
    slab(cut(17, 27, 4), 15 - b, 0, 0, 11, 25, 0.92, IRON, { panel: 0.62, fill: mix("#8a2f16", HOT, k), z: guns(3) });
    slab(cut(42, 17, 3), 43 - b, 0, 0, 10.5, 20, 0.94, IRON, { z: guns(4) });
    for (let i = 0; i < 5; i++) slab(box(4.6, 12), 27 + i * 8 - b, 0, 0, 20, 23, 0.94, heated(e.dark, cell(i), "#fff3cf", "#ff7a34"), { z: guns(5) + i * 0.001 });
    slab(cut(9, 21, 3), 67 - b, 0, 0, 9.5, 23, 0.96, e.lit, { panel: 0.6, fill: mix("#8a2f16", HOT, k), z: guns(6) });
  }
  // Backblast (hull): three wide nozzles across the back, fed from a tank of fuel on each side. k: 1 while they fire
  function backblastParts(e, k) {
    const fire = { top: mix("#ff8a3a", "#fff3cf", k), side: mix("#e0561f", "#ffe39a", k) };
    slab(cut(17, 62, 5), -40, 0, 0, -1, 15, 0.95, IRON, { panel: 0.8, fill: e.dark.side, z: aft() });
    for (const v of [-20, 0, 20]) {
      slab(cut(15, 16, 3), -52, v, 0, 0, 14, 0.96, e.dark, { z: aft(Math.sin(pose.a) < 0 ? 0.03 : -0.02) });
      slab(box(4, 11), -60, v, 0, 2.5, 11.5, 1, fire, { z: aft(Math.sin(pose.a) < 0 ? 0.04 : -0.03) });
      slab(cut(9, 11, 2), -40, v, 0, 15, 17.5, 0.92, fire, { z: aft(0.05) });
    }
    both((m) => {
      slab(cut(36, 11, 4), -8, m * 29, 0, 0, 13, 0.92, e.lit, { panel: 0.66, fill: IRON.top });
      for (const u of [-16, 0]) slab(box(4, 11), u, m * 29, 0, 13, 15, 1, IRON, { on: 0.1 });
    });
  }

  // ---------- Harpoon ----------
  // Arbalest (gun): a crossbow of ice blocks. k: how far it is drawn beyond a full charge
  function arbalestParts(e, k) {
    const b = pose.back, u0 = 44 - b, tilt = 0.12 + 0.42 * k, tips = [], order = Math.sin(pose.a) > -0.1 ? 14.35 : pose.ring + 0.03;
    slab(cut(20, 17, 3), u0, 0, 0, 10, 21, 0.94, e.dark, { panel: 0.6, fill: e.lit.top, z: order + 0.06 });
    both((m) => {
      const near = m * Math.cos(pose.a) > 0 ? 0.02 : 0, a = m * tilt, b2 = m * (tilt + 0.16 + 0.3 * k);
      const p = [u0 - Math.sin(tilt) * 17, m * Math.cos(tilt) * 17], q = [p[0] - Math.sin(tilt) * 9 - Math.sin(Math.abs(b2)) * 10, p[1] + m * (Math.cos(tilt) * 9 + Math.cos(b2) * 10)];
      slab(cut(12, 24, 3), p[0], p[1], a, 11, 19, 0.92, e.lit, { z: order + near });
      slab(cut(9, 24, 3), q[0], q[1], b2, 11.5, 18.5, 0.92, FROSTY, { panel: 0.6, fill: "#ffffff", z: order + near + 0.01 });
      const t = [q[0] - Math.sin(Math.abs(b2)) * 12, q[1] + m * Math.cos(b2) * 12];
      slab(cut(8, 8, 2), t[0], t[1], b2, 10, 21, 0.9, RIM, { z: order + near + 0.02 });
      tips.push(t);
    });
    const latch = 33 - 17 * k - b;
    slab(cut(9, 13, 2), latch, 0, 0, 18, 24, 0.92, { top: mix("#8fd3ff", "#ffffff", k), side: mix("#4c97c9", "#9ad6fb", k) }, { z: order + 0.08 });
    const c = Math.cos(pose.a), s = Math.sin(pose.a), at = ([u, v]) => [pose.x + (u * c - v * s) * SCALE, (pose.y + (u * s + v * c) * SCALE) * TILT - pose.up - 20 * SCALE];
    bits.push({ z: order + 0.07, y: 0, draw: () => line([at(tips[0]), at([latch, 0]), at(tips[1])], dyed("#eaf8ff"), 1.7, 0.95) });
  }
  // Spear Rack (hull): a spare spear in a cradle on each side. left, right: 0 gone, 1 there
  function rackParts(e, left, right) {
    both((m) => {
      const n = m > 0 ? right : left;
      slab(cut(52, 13, 3), -6, m * 32, 0, 0, 7, 0.96, steel, { panel: 0.74, fill: "#1b3a5a" });
      if (n > 0.02) {
        const u = -4 - 26 * (1 - n);
        slab([[36, 0], [21, 5.5], [-24, 4], [-24, -4], [21, -5.5]].map(([p, q]) => [p * (0.4 + 0.6 * n), q]), u, m * 32, 0, 8, 15, 0.86, ice, { panel: 0.6, fill: "#ffffff", on: 0.12 });
      }
      for (const u of [10, -20]) both((o) => slab(box(6, 3), u, m * 32 + o * 7, 0, 5, 15, 1, e.dark, { on: 0.1 + (o * Math.cos(pose.a) > 0 ? 0.05 : 0) }));
      slab(cut(9, 15, 3), -32, m * 32, 0, 0, 15, 0.92, e.lit, { panel: 0.55, fill: n > 0.5 ? "#ffffff" : "#1b3a5a", on: 0.1 });
    });
  }

  // ---------- Spire ----------
  // Triple Needle (gun): two short barrels of stone on a yoke beside the long one. k: the charge
  function tripleParts(e, k) {
    const b = pose.back, order = Math.sin(pose.a) > -0.1 ? 14.35 : pose.ring + 0.03, cap = heated(GOLD, 0.7 * k, "#ffffff", "#e0a660");
    slab(cut(15, 46, 4), 17 - b, 0, 0, 10, 21, 0.94, e.dark, { panel: 0.7, fill: e.lit.top, z: order });
    both((m) => {
      const n = 0.01 + (m * Math.cos(pose.a) > 0 ? 0.04 : -0.02);
      slab(cut(30, 10, 3), 34 - b, m * 15, 0, 10.5, 20, 0.94, e.lit, { z: order + n });
      slab(cut(8, 13, 3), 49 - b, m * 15, 0, 9.5, 21.5, 0.95, cap, { panel: 0.5, fill: "#3a312c", z: order + n + 0.01 });
    });
  }
  // Standing Stone (hull): the obelisk itself stands in a socket at the back. k: 1 there, 0 out in the arena
  function standingParts(e, k) {
    const h = 27 * k;
    slab(cut(30, 38, 6), -36, 0, 0, -3, 8, 0.94, e.dark, { z: aft() });
    slab(cut(24, 27, 5), -36, 0, 0, 8, 11, 0.96, GOLD, { panel: 0.74, fill: "#241d19", z: aft(0.02) });
    if (k > 0.03) {
      slab(box(18, 18), -36, 0, TAU / 8, 10, 10 + h, 0.72, e.lit, { z: over() });
      slab(box(16, 16), -36, 0, TAU / 8, 10 + h, 13 + h, 0.95, GOLD, { z: over(0.01) });
      slab(box(13, 13), -36, 0, TAU / 8, 13 + h, 13 + h + 12 * k, 0.06, GOLD, { z: over(0.02) });
    }
    both((m) => { slab(cut(30, 11, 3), 0, m * 32, 0, -3, 9, 0.92, e.dark); slab(cut(20, 6, 2), 0, m * 32, 0, 9, 11.5, 0.9, GOLD, { on: 0.1 }); });
  }

  // ---------- Arrow ----------
  // Afterglow (gun): a cut block of glass between the ends of the rails keeps the light. k: 1 while the line hangs in the air
  function afterglowParts(e, k) {
    const b = pose.back, order = Math.sin(pose.a) > -0.1 ? 14.35 : pose.ring + 0.03, glass = { top: mix("#8fe0d0", "#ffffff", k), side: mix("#3f9c8c", "#9fe8d6", k) };
    slab(cut(24, 25, 4), 13 - b, 0, 0, 10.5, 23, 0.94, e.dark, { panel: 0.74, fill: "#1f3f3d", z: order });
    for (const u of [6, 13, 20]) slab(box(4, 15), u - b, 0, 0, 23, 25, 1, glass, { z: order + 0.02 });
    both((m) => slab(cut(26, 6, 2), 60 - b, m * 12, 0, 11, 20, 0.95, e.lit, { z: order + (m * Math.cos(pose.a) > 0 ? 0.06 : 0.01) }));
    slab([[19, 0], [3, 11], [-13, 6], [-13, -6], [3, -11]], 63 - b, 0, 0, 9, 25, 0.72, glass, { panel: 0.55, fill: "#ffffff", z: order + 0.04 });
    if (k > 0.05) { const x = pose.x + Math.cos(pose.a) * 63 * SCALE, y = pose.y + Math.sin(pose.a) * 63 * SCALE; bits.push({ z: order + 0.03, y: 0, draw: () => glow(x, Y(y, pose.up + 14), 30, "#9fe8d6", 0.8 * k) }); }
  }
  // Jump Jets (hull): four thrusters at the corners. right, left: how strongly each side blows
  function jumpParts(e, right, left) {
    both((m) => {
      const k = m > 0 ? right : left, lit = { top: mix("#4f8f86", "#ffffff", k), side: mix("#2c5a55", "#9fe8d6", k) };
      slab(box(44, 5), -8, m * 25, 0, 1, 7, 1, steel);
      for (const [u, l, h] of [[17, 18, 12], [-32, 20, 14]]) {
        slab(cut(l, 15, 4), u, m * 29, 0, -2, h, 0.92, e.lit);
        slab(cut(l - 7, 8, 2), u, m * 29, 0, h, h + 2, 0.92, lit, { on: 0.1 });
        slab(cut(l - 5, 6, 1.5), u, m * 38, 0, 1, h - 3, 0.94, lit, { on: m * Math.cos(pose.a) > 0 ? 0.05 : -0.05 });
      }
    });
  }
  function sniperParts(id, e, k, k2) {
    if (id === "longburn") longBurnParts(e, k);
    if (id === "backblast") backblastParts(e, k);
    if (id === "arbalest") arbalestParts(e, k);
    if (id === "rack") rackParts(e, k, k2);
    if (id === "triple") tripleParts(e, k);
    if (id === "standing") standingParts(e, k);
    if (id === "afterglow") afterglowParts(e, k);
    if (id === "jump") jumpParts(e, k, k2);
  }
