// Proposed parts of the four Shotguns (level 165), not in the game yet. Written to be put into shipArt in src/ships.js, before hulls,
// and called in the hull of the Shotguns before their barrels. Pictures: https://claude.ai/artifact/AZTstGo1abUKQRXyJkHWEk
  // ---------- The Shotguns: one skill rebuilds the gun, the other the hull ----------
  const gunOrder = () => (Math.sin(pose.a) > -0.1 ? 14.35 : pose.ring + 0.03);
  const nearer = (m, d = 0.03) => (m * Math.cos(pose.a) > 0 ? d : 0);
  // Fusion (gun): a crucible on top, from which hot metal runs into one wide mouth. k: the charge
  function fusionParts(e, k) {
    const b = pose.back, o = gunOrder(), hot = mix("#8a2f16", HOT, k);
    slab(cut(17, 46, 4), 17 - b, 0, 0, 10, 21, 0.95, IRON, { z: o });
    for (const v of [-13, 0, 13]) slab(box(17, 6), 27 - b, v, 0, 20, 22.5, 1, heated(e.dark, 0.15 + 0.85 * k, "#fff3cf", "#ff7a34"), { z: o + 0.02 });
    slab(cut(12, 50, 4), 39 - b, 0, 0, 8.5, 23, 0.95, e.lit, { panel: 0.7, fill: hot, z: o + (Math.sin(pose.a) > -0.1 ? 0.04 : -0.01) });
    slab(cut(17, 26, 5), 13 - b, 0, 0, 21, 31, 1.08, IRON, { panel: 0.72, fill: mix("#c2441c", "#fff3cf", k), z: o + 0.05 });
  }
  // Reactive Plates (hull): four thick plates that stand away from the hull. there: [front, right, back, left], 1 there, 0 gone
  function reactiveParts(e, there) {
    const plateOf = (n, u, v, along, z) => {
      const side = along ? [44, 10] : [10, 40], at = (i) => (along ? [u + i * 13, v] : [u, v + i * 12]);
      slab(cut(along ? 28 : 12, along ? 12 : 26, 2), along ? u : u - Math.sign(u) * 7, along ? v - Math.sign(v) * 7 : v, 0, 1, 7, 1, steel, { z: z - 0.03 });
      if (n < 0.05) return;
      slab(cut(...side, 3), u, v, 0, -3, -3 + 17 * n, 0.93, { top: "#8d5546", side: "#6b3d31" }, { panel: 0.72, fill: e.dark.top, z });
      if (n > 0.6) for (const i of [-1, 0, 1]) slab(cut(along ? 10 : 7, along ? 7 : 9, 1.5), ...at(i), 0, 14, 18, 0.92, e.lit, { panel: 0.55, fill: HOT, z: z + 0.02 });
    };
    plateOf(there[0], 39, 0, false, ahead() + 0.5);
    plateOf(there[2], -38, 0, false, aft());
    for (const m of [1, -1]) plateOf(there[m > 0 ? 1 : 3], 0, m * 43, true, m * Math.cos(pose.a) > -0.05 ? 14.9 : 0.02);
  }
  // Undertow (gun): three blocks of ice on rails above the barrels slam back when it pulls. k: 0 in front, 1 at the back
  function undertowParts(e, k) {
    const b = pose.back, o = gunOrder();
    slab(cut(38, 48, 5), 18 - b, 0, 0, 10, 20.5, 0.96, e.dark, { panel: 0.84, fill: "#1b3a5a", z: o });
    for (const v of [-15, 0, 15]) {
      slab(box(33, 3), 18 - b, v, 0, 20.5, 22, 1, steel, { z: o + 0.02 });
      slab(cut(12, 12, 2.5), 29 - 22 * k - b, v, 0, 21, 31, 0.86, FROSTY, { panel: 0.6, fill: "#ffffff", z: o + 0.05 + (Math.cos(pose.a) > 0 ? 1 : -1) * v * 0.0005 });
    }
    slab(cut(7, 52, 3), 39 - b, 0, 0, 8.5, 23.5, 0.95, e.lit, { panel: 0.6, fill: "#ffffff", z: o + (Math.sin(pose.a) > -0.1 ? 0.07 : -0.01) });
  }
  // Shatter Plough (hull): a heavy bow of ice on two pistons in front of the plough. k: 1 ready, 0 used
  function ploughParts(e, k) {
    const z = ahead() + 0.2, out = 4 * k, cap = { top: mix("#6f93b0", "#ffffff", k), side: mix("#3a5f80", "#a9dcff", k) };
    both((m) => {
      slab(box(40, 8), 20 + out / 2, m * 33, 0, 0, 7, 1, steel, { z: m * Math.cos(pose.a) > -0.05 ? 10.4 : z - 0.05 });
      slab(cut(18, 13, 3), 0, m * 34, 0, -2, 12, 0.92, e.dark, { panel: 0.6, fill: cap.top });
    });
    slab([[22, -5], [22, 5], [2, 40], [-9, 42], [-4, 14], [-4, -14], [-9, -42], [2, -40]], 38 + out, 0, 0, -6, 13, 0.92, e.lit, { z: z + 0.1 });
    slab([[17, -4], [17, 4], [0, 34], [-6, 35], [-2, 12], [-2, -12], [-6, -35], [0, -34]], 38 + out, 0, 0, 13, 18, 0.9, cap, { z: z + 0.12 });
  }
  // Slug (gun): one great barrel around all three, with a press on top that squeezes the stones together. k: the charge
  function slugParts(e, k) {
    const b = pose.back, o = gunOrder();
    slab(cut(44, 36, 5), 24 - b, 0, 0, 8, 23, 0.95, e.lit, { panel: 0.82, fill: "#3a312c", z: o });
    slab(cut(13, 21, 3), 11 + 13 * k - b, 0, 0, 21, 29, 0.92, e.dark, { panel: 0.6, fill: GOLD.top, z: o + 0.03 });
    both((m) => slab(box(36, 5), 23 - b, m * 15, 0, 22, 25, 1, e.dark, { z: o + 0.02 + nearer(m) }));
    slab(cut(12, 43, 5), 47 - b, 0, 0, 6.5, 25, 0.96, heated(GOLD, 0.6 * k, "#ffffff", "#e0a660"), { panel: 0.68, fill: "#3a312c", z: o + (Math.sin(pose.a) > -0.1 ? 0.07 : -0.02) });
  }
  // Rubble Armor (hull): trays around the back half which fill with blocks of stone. n: how many are there, 0 to 4
  function rubbleParts(e, n) {
    [[-13, 35], [-13, -35], [-38, 13], [-38, -13]].forEach(([u, v], i) => {
      const k = Math.max(0, Math.min(1, n - i)), side = Math.abs(v) > 20, z = side ? (v * Math.cos(pose.a) > 0 ? 10.4 : 0.3) : aft(0.05 + (v * Math.cos(pose.a) > 0 ? 0.03 : 0));
      slab(cut(25, 22, 4), u, v, 0, -3, 4, 0.96, e.dark, { panel: 0.78, fill: "#241d19", z });
      if (k < 0.05) return;
      slab(cut(21 * k, 19 * k, 5 * k), u, v, 0.12 * (i % 2 ? 1 : -1), 4, 4 + 10 * k, 0.9, e.lit, { panel: 0.62, z: z + 0.01 });
      slab(cut(11 * k, 10 * k, 2), u, v, 0.12 * (i % 2 ? 1 : -1), 4 + 10 * k, 4 + 12.5 * k, 0.9, GOLD, { z: z + 0.02 });
    });
  }
  // Live Wire (gun): two long prongs with a coil each. k: 1 while the wire holds
  function wireParts(e, k) {
    const b = pose.back, o = gunOrder(), lit = { top: mix("#8fc9bd", "#ffffff", k), side: mix("#4a8c80", "#9fe8d6", k) }, tips = [];
    slab(cut(16, 58, 4), 12 - b, 0, 0, 10, 20, 0.95, e.dark, { z: o - 0.01 });
    both((m) => {
      const z = o + 0.01 + nearer(m, 0.06), v = m * 24;
      slab(box(44, 7), 29 - b, v, 0, 11, 17, 1, steel, { z });
      for (const u of [18, 28, 38]) slab(cut(6, 15, 3), u - b, v, 0, 8.5, 21, 0.96, u === 18 ? e.lit : lit, { z: z + 0.01 });
      slab(cut(13, 13, 3), 54 - b, v, 0, 8, 22, 0.94, lit, { panel: 0.55, fill: "#ffffff", z: z + 0.02 });
      tips.push([54 - b, m * 18]);
    });
    if (k < 0.05) return;
    const c = Math.cos(pose.a), s = Math.sin(pose.a), at = ([u, v]) => [pose.x + (u * c - v * s) * SCALE, (pose.y + (u * s + v * c) * SCALE) * TILT - pose.up - 17 * SCALE];
    bits.push({ z: o + 0.1, y: 0, draw: () => { const p = at(tips[0]), q = at(tips[1]); glow((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, 24, "#7fe8d2", 0.7 * k); arc(p, q, 1.8, calmMotion.matches ? 1 : Math.floor(time * 14), k, 5); } });
  }
  // Tailwind (hull): a third great fan behind, between two upright rudders. n: how many of the three cells on each side are lit
  function tailParts(e, n) {
    const back = Math.sin(pose.a) < 0 ? 2.5 : 0.04, t = calmMotion.matches ? 0 : time;
    slab(box(26, 14), -30, 0, 0, 0, 6, 1, e.dark, { z: back });
    slab(eight(23), -50, 0, 0, -1, 6, 0.98, e.dark, { z: back + 0.01 });
    slab(eight(21.5), -50, 0, 0, 6, 10, 0.96, e.lit, { panel: 0.8, fill: HOLE, z: back + 0.02 });
    for (let i = 0; i < 3; i++) { const q = t * (5 + 4 * n) + i * TAU / 3; slab(box(16, 4), -50 + Math.cos(q) * 8, Math.sin(q) * 8, q, 10, 11.4, 1, e.bright, { z: back + 0.03 }); }
    slab(eight(5), -50, 0, 0, 10, 13, 0.9, steel, { z: back + 0.04 });
    both((m) => {
      const z = back + (m * Math.cos(pose.a) > 0 ? 0.06 : 0.005);
      slab(cut(34, 6, 2), -50, m * 24, 0, 0, 24, 0.9, e.lit, { z });
      for (let i = 0; i < 3; i++) { const lit = i < n - 0.02; slab(box(8, 7), -39 - i * 11, m * 24, 0, 22, 27, 0.94, lit ? { top: "#ffffff", side: "#6fe8d2" } : { top: "#4f6e72", side: "#2c4448" }, { z: z + 0.002 }); }
    });
  }
  function shotgunParts(id, e, k, k2) {
    if (id === "fusion") fusionParts(e, k);
    if (id === "reactive") reactiveParts(e, [k, 1, 1, k2]);
    if (id === "undertow") undertowParts(e, k);
    if (id === "plough") ploughParts(e, k);
    if (id === "slug") slugParts(e, k);
    if (id === "rubble") rubbleParts(e, k);
    if (id === "wire") wireParts(e, k);
    if (id === "tail") tailParts(e, k);
  }

