// The three songs, written as notes and played by a small synthesizer in this file. Nothing here touches the
// page, so tools/songs.js can turn the same songs into sound files. music.js decides which one is heard.
//
// Every bar is cut into equal steps: a note such as f#4, "-" to hold it, "." for silence, "|" between bars.
// Songs loop without a seam because everything that rings past the end is added to the beginning.

// Wrapped, so that its names never meet those of the game. songBook is all the outside sees.
(() => {
const SONG_RATE = 32000; // samples per second

// How each instrument sounds. wave: saw, square, triangle, sine or bell; spread: cents between the two voices;
// a, d, s, r: attack, decay, sustain (part) and release; cut: filter from, to, seconds; far, echo: part sent to hall and echo
const instruments = {
  pad: { wave: "saw", spread: 9, wide: true, a: 0.9, d: 1, s: 0.9, r: 1.4, cut: [500, 1100, 2.2], v: 0.075, far: 0.5 },
  dark: { wave: "saw", spread: 13, wide: true, a: 0.5, d: 1, s: 0.8, r: 0.8, cut: [900, 420, 1.2], v: 0.1, far: 0.4 },
  glass: { wave: "bell", a: 0.004, d: 0.7, s: 0, r: 0.3, v: 0.13, far: 0.45, echo: 0.4 },
  voice: { wave: "triangle", spread: 5, a: 0.07, d: 0.6, s: 0.7, r: 0.35, vibrato: 7, v: 0.2, far: 0.45, echo: 0.3 },
  lead: { wave: "square", spread: 7, a: 0.012, d: 0.35, s: 0.55, r: 0.16, cut: [3400, 1500, 0.3], vibrato: 6, v: 0.12, far: 0.25, echo: 0.35 },
  horn: { wave: "saw", spread: 8, a: 0.05, d: 0.5, s: 0.7, r: 0.3, cut: [700, 1700, 0.25], vibrato: 6, v: 0.15, far: 0.45, echo: 0.2 },
  pluck: { wave: "square", a: 0.003, d: 0.14, s: 0.05, r: 0.06, cut: [3200, 500, 0.09], v: 0.11, far: 0.15, echo: 0.3 },
  thumb: { wave: "saw", a: 0.004, d: 0.22, s: 0.15, r: 0.08, cut: [1500, 320, 0.12], v: 0.17, far: 0.12, echo: 0.1 },
  bass: { wave: "saw", spread: 4, a: 0.005, d: 0.25, s: 0.6, r: 0.05, cut: [950, 260, 0.14], v: 0.25 },
  deep: { wave: "triangle", a: 0.06, d: 0.6, s: 0.8, r: 0.5, v: 0.2 },
};
// tone: a sliding sine from, to, seconds of the slide; hiss: loudness, lowest and highest pitch of the noise; t: length
const drums = {
  kick: { tone: [150, 46, 0.045], t: 0.3, hiss: [0.08, 0, 3000], v: 0.5 },
  heart: { tone: [80, 42, 0.05], t: 0.4, v: 0.4 },
  snare: { tone: [230, 170, 0.03], t: 0.17, hiss: [1.1, 900, 7000], v: 0.36, far: 0.3 },
  hat: { t: 0.045, hiss: [1, 7000, 15000], v: 0.5 },
  open: { t: 0.2, hiss: [1, 6500, 14000], v: 0.32, far: 0.1 },
  low: { tone: [135, 68, 0.07], t: 0.42, hiss: [0.12, 0, 1500], v: 0.36, far: 0.3 },
  high: { tone: [235, 128, 0.05], t: 0.26, hiss: [0.12, 0, 2500], v: 0.3, far: 0.35 },
  tick: { tone: [1900, 1300, 0.01], t: 0.03, hiss: [0.4, 2500, 9000], v: 0.36, far: 0.35 },
};

const again = (text, n) => Array(n).fill(text).join(" | ");
// A pattern of chord numbers played over a list of chords: 0 is the lowest note, one past the last is an octave up
function over(chords, pattern) {
  const steps = pattern.split(/\s+/);
  return chords.map((chord) => steps.map((s) => {
    if (s === "." || s === "-") return s;
    return keyOf(chord[s % chord.length]) + 12 * Math.floor(s / chord.length);
  }).join(" ")).join(" | ");
}
const chordsOf = (text) => text.trim().split("|").map((c) => c.trim().split(/\s+/));
const letters = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
function keyOf(name) {
  if (!Number.isNaN(+name)) return +name;
  const [, letter, sharp, octave] = /^([a-g])(#?)(\d)$/.exec(name);
  return letters[letter] + (sharp ? 1 : 0) + 12 * (+octave + 1);
}

const songs = {
  // Title: slow and weightless, in D
  adrift: (() => {
    const chords = chordsOf(`f#3 a3 d4 e4 | f#3 a3 d4 e4 | f#3 a3 b3 d4 | f#3 a3 b3 d4 | g3 b3 d4 f#4 | g3 b3 d4 f#4 | g3 b3 d4 e4 | a3 d4 e4 a4 |
      g3 b3 d4 f#4 | a3 c#4 e4 a4 | a3 c#4 e4 f#4 | f#3 a3 b3 d4 | g3 b3 d4 e4 | a3 c#4 e4 f#4 | g3 b3 d4 f#4 | a3 d4 e4 a4`);
    return {
      tempo: 76, beats: 4, bars: 16, delay: 0.75,
      parts: [
        { with: "pad", chords },
        { with: "deep", notes: "d2 - - - | d2 - - a2 | b1 - - - | b1 - - f#2 | g1 - - - | g1 - - d2 | e2 - - - | a1 - - - | g1 - - - | a1 - - - | f#2 - - - | b1 - - - | e2 - - - | f#2 - - - | g1 - - - | a1 - - a2" },
        { with: "glass", pan: -0.35, v: 0.8, notes: over(chords.slice(0, 8), "4 . 6 . 7 . 5 .") + " | " + over(chords.slice(8), "4 . 6 5 . 7 . 5") },
        { with: "glass", pan: 0.45, v: 0.4, notes: over(chords, ". . . 9 . . 10 .") },
        { with: "voice", notes: `. | . . . . . . a4 d5 | f#5 - - - e5 - d5 - | a4 - - - - - b4 d5 | d5 - - - b4 - g4 - | a4 - - - - - g4 a4 | b4 - - - d5 - e5 - | e5 - - - - - d5 e5 |
          f#5 - - - - - e5 f#5 | e5 - - - - - c#5 e5 | a5 - - - f#5 - e5 - | d5 - - - - - c#5 d5 | g5 - - - f#5 - d5 - | e5 - - - c#5 - a4 - | b4 - - - d5 - f#5 - | e5 - - - - - . .` },
        { with: "heart", v: 0.7, hits: again(".", 8) + " | " + again("x . . . . . . x", 8) },
        { with: "tick", pan: 0.3, v: 0.6, hits: again(".", 8) + " | " + again(". . x . . . x o", 8) },
      ],
    };
  })(),

  // The arena: a steady pulse to fight to, in A minor. Groove, tune, a breath, the tune again
  charcoal: (() => {
    const am = "a3 c4 e4 g4", f = "f3 a3 c4 e4", g = "g3 b3 d4 g4", c = "g3 c4 e4 g4", em = "g3 b3 e4 g4", dm = "f3 a3 d4 f4", e = "g#3 b3 e4 g#4";
    const verse = [am, am, f, g, am, am, f, em], tune = [f, g, am, c, f, g, am, am], rest = [dm, dm, am, am, f, f, e, e];
    const chords = chordsOf([...verse, ...tune, ...rest, ...tune.slice(0, 7), em].join(" | "));
    const roots = chordsOf([..."aafgaafe", ..."fgacfgaa", ..."ddaaffee", ..."fgacfgae"].map((n) => (n === "c" ? "c2" : n + 1)).join(" | "));
    const drive = "0 . . 0 . . 1 . 0 . 0 . . 1 . 0", calm = "0 - - - - - - - . . . . . . 1 -";
    const beat = "x . . . . . x . . . x . . . . .", back = ". . . . x . . . . . . . x . . .", full = "x . . . x . . . x . . . x . . o";
    const melody = `a4 - c5 - e5 - d5 c5 | d5 - - b4 - - g4 - | c5 - - d5 e5 - - - | g5 - e5 - d5 - c5 - | a5 - - g5 - e5 - c5 | d5 - - e5 - d5 - b4 |`;
    return {
      tempo: 112, beats: 4, bars: 32, delay: 0.75,
      parts: [
        { with: "pad", v: 0.8, soft: true, chords },
        { with: "bass", soft: true, notes: over(roots.slice(0, 16), drive) + " | " + over(roots.slice(16, 24), calm) + " | " + over(roots.slice(24), drive) },
        { with: "pluck", pan: -0.3, soft: true, v: 0.7, notes: over(chords.slice(0, 8), "4 . 6 . 5 . 7 . 4 . 6 . 8 . 7 .") + " | " + over(chords.slice(8, 16), "0 2 4 6 5 3 2 4 0 2 4 6 7 6 5 3") + " | " + over(chords.slice(16, 24), "4 . . 6 . . 7 . . 5 . . 6 . . .") + " | " + over(chords.slice(24), "4 6 5 7 6 8 7 5 4 6 5 7 6 8 7 5") },
        { with: "lead", pan: 0.12, notes: again(".", 8) + ` | ${melody} a4 - - - - - e4 g4 | a4 - - - . . . . | ` + again(".", 8) + ` | ${melody} c5 - b4 - a4 - - - | b4 - - - g4 - e4 -` },
        { with: "glass", pan: 0.35, v: 0.9, notes: again(".", 16) + " | f5 - - e5 - - d5 - | a4 - - - - - - - | e5 - - d5 - - c5 - | a4 - - - - - - - | c5 - - d5 - - e5 - | a5 - - g5 - - e5 - | g#5 - - e5 - - b4 - | d5 - - c5 - - b4 - | " + again(".", 8) },
        { with: "kick", hits: again(beat, 8) + " | " + again(full, 8) + " | " + again("x . . . . . . . . . . . . . . .", 6) + " | " + again("x . . . x . . . x . . . x . . .", 2) + " | " + again(full, 8) },
        { with: "snare", hits: again(".", 4) + " | " + again(back, 11) + " | . . . . x . . . . . o . x . o x | " + again(".", 7) + " | x . . . x . . . x . x . x x x x | " + again(back, 7) + " | . . . . x . . o . . o . x . o x" },
        { with: "hat", pan: 0.25, hits: again("x . o . x . o . x . o . x . o .", 8) + " | " + again("x o o o x o o o x o o o x o o o", 8) + " | " + again("x . . . x . . . x . . . x . . .", 8) + " | " + again("x o o o x o o o x o o o x o o o", 8) },
        { with: "open", pan: 0.25, hits: again(".", 8) + " | " + again(". . x . . . x . . . x . . . x .", 8) + " | " + again(".", 8) + " | " + again(". . x . . . x . . . x . . . x .", 8) },
      ],
    };
  })(),

  // The lake: dark and heavy, three steps to a beat, in E with a low second note
  undertow: (() => {
    const em = "e3 g3 b3 e4", f = "f3 a3 c4 e4", c = "e3 g3 c4 e4", b = "d#3 f#3 b3 d#4", am = "e3 a3 c4 e4";
    const list = [em, em, f, em, em, em, f, b, em, em, f, em, em, em, c, b, am, f, c, b, am, f, b, b];
    const roots = chordsOf([..."eefeeefbeefeeecbafcbafbb"].map((n) => n + "1").join(" | "));
    const chords = chordsOf(list.join(" | "));
    return {
      tempo: 100, beats: 4, bars: 24, delay: 1,
      parts: [
        { with: "dark", chords },
        { with: "bass", v: 0.9, notes: over(roots.slice(0, 16), "0 - - - - . 0 - - 0 - .") + " | " + over(roots.slice(16), "0 - 0 . 0 . 0 - 0 . 1 .") },
        { with: "thumb", pan: -0.3, notes: over(chords.slice(0, 16), "4 . 6 4 . 7 4 . 6 . 5 .") + " | " + over(chords.slice(16), "4 6 7 4 6 7 8 7 6 5 6 7") },
        // The bells hint at the tune before the horn plays it, then answer in its pauses
        { with: "glass", pan: 0.4, v: 1.1, notes: `. | . . . . . . e5 - f5 g5 - - | . | . . . . . . b5 - a5 g5 - - | . | . . . . . . e5 - g5 b5 - - | . | . . . . . . f#5 - e5 d#5 - - |
          . | . . . . . . . . . b5 - g5 | . | . . . . . . . . . g5 - b5 | . | . . . . . . . . . e6 - b5 | ` + again(".", 10) },
        { with: "horn", pan: 0.08, notes: again(".", 8) + ` | e4 - f4 g4 - - b4 - - - - - | a4 - g4 f4 - - e4 - - - . . | f4 - g4 a4 - - c5 - - - - - | b4 - a4 g4 - - e4 - - - . . |
          e4 - g4 b4 - - e5 - - - - - | d5 - b4 g4 - - b4 - - - . . | c5 - b4 g4 - - e4 - - g4 - - | f#4 - g4 f#4 - - d#4 - - f#4 - - |
          e5 - - - - d5 c5 - - a4 - - | c5 - - - - b4 a4 - - f4 - - | g4 - a4 c5 - - e5 - - g5 - - | f#5 - - - - e5 d#5 - - - . . |
          e5 - f5 e5 - - c5 - - a4 - - | a4 - c5 f5 - - e5 - - c5 - - | d#5 - e5 f#5 - - d#5 - - b4 - - | b4 - - a4 - - f#4 - - d#4 - -` },
        { with: "low", hits: again("x . . . . o x . . . . .", 8) + " | " + again("x . . o . . x . o . . .", 8) + " | " + again("x . o . . o x . o x . .", 7) + " | x . x x . x x . x x x x" },
        { with: "high", pan: -0.25, hits: again(". . . x . . . . . x . o", 8) + " | " + again(". . o x . o . . . x . o", 15) + " | . x . . x . . x . . o x" },
        { with: "tick", pan: 0.35, hits: again("x . o x . o x . o x . o", 16) + " | " + again("x o o x o o x o o x o o", 8) },
        { with: "snare", v: 0.8, hits: again(".", 16) + " | " + again(". . . x . . . . . x . .", 7) + " | . . . x . . . . . x o x" },
      ],
    };
  })(),
};

// ---------- The synthesizer ----------
// Everything below runs in small pieces (yield), so the game keeps moving where a song must be made beside it.
const PIECE = 4096;

// Saw and square with their corners rounded, or they would whistle at high notes
function corner(p, step) {
  if (p < step) { const t = p / step; return t + t - t * t - 1; }
  if (p > 1 - step) { const t = (p - 1) / step; return t * t + t + t + 1; }
  return 0;
}
const waves = {
  sine: (p) => Math.sin(2 * Math.PI * p),
  triangle: (p) => 4 * Math.abs(p - 0.5) - 1,
  saw: (p, step) => 2 * p - 1 - corner(p, step),
  square: (p, step) => (p < 0.5 ? 1 : -1) + corner(p, step) - corner((p + 0.5) % 1, step),
};

function* playNote(it, key, secs, cents, start) {
  const out = new Float32Array(Math.ceil((secs + it.r * 1.5) * SONG_RATE));
  const step = 440 * 2 ** ((key - 69 + cents / 100) / 12) / SONG_RATE, held = secs * SONG_RATE;
  const wave = waves[it.wave], bell = it.wave === "bell";
  let p = start, low = 0, band = 0, g = 0, a1 = 0, a2 = 0, a3 = 0, level = 0, bend = 1;
  const fade = Math.exp(-1 / (it.d * 0.45 * SONG_RATE)), leave = Math.exp(-1 / (it.r * 0.28 * SONG_RATE)), rise = it.a * SONG_RATE;
  let body = 1;
  for (let i = 0; i < out.length; i++) {
    if (i % 32 === 0) {
      const t = i / SONG_RATE;
      if (it.vibrato) bend = 2 ** (it.vibrato * Math.min(1, Math.max(0, t - 0.25) * 3) * Math.sin(t * 33) / 1200);
      if (it.cut) {
        const f = it.cut[1] + (it.cut[0] - it.cut[1]) * Math.exp(-t / it.cut[2]);
        g = Math.tan(Math.PI * Math.min(0.45, f / SONG_RATE));
        a1 = 1 / (1 + g * (g + 1.1)); a2 = g * a1; a3 = g * a2;
      }
    }
    let x;
    if (bell) { // one tone shakes another, less and less
      x = Math.sin(2 * Math.PI * p + 1.6 * body * body * Math.sin(2 * Math.PI * p * 3.5));
      p += step;
    } else {
      x = wave(p, step);
      p += step * bend;
      if (p >= 1) p -= 1;
    }
    if (it.cut) {
      const v3 = x - low, v1 = a1 * band + a2 * v3, v2 = low + a2 * band + a3 * v3;
      band = 2 * v1 - band; low = 2 * v2 - low; x = v2;
    }
    if (i < held) {
      if (i >= rise) body *= fade;
      level = i < rise ? i / rise : it.s + (1 - it.s) * body;
    } else level *= leave;
    out[i] = x * level;
    if (i % PIECE === PIECE - 1) yield;
  }
  // The last moment glides to nothing, or it would click
  const tail = Math.min(out.length, 400);
  for (let i = 0; i < tail; i++) out[out.length - 1 - i] *= i / tail;
  return out;
}

function playDrum(it, random) {
  const out = new Float32Array(Math.ceil(it.t * SONG_RATE * 1.3));
  let p = 0, slow = 0, slower = 0;
  const pass = (f) => 1 - Math.exp(-2 * Math.PI * f / SONG_RATE);
  const top = it.hiss && pass(it.hiss[2]), bottom = it.hiss && pass(it.hiss[1]);
  for (let i = 0; i < out.length; i++) {
    const t = i / SONG_RATE;
    let x = 0;
    if (it.tone) {
      p += (it.tone[1] + (it.tone[0] - it.tone[1]) * Math.exp(-t / it.tone[2])) / SONG_RATE;
      x = Math.sin(2 * Math.PI * p) * Math.exp(-t * 4.5 / it.t);
    }
    if (it.hiss) {
      slow += top * (random() * 2 - 1 - slow);
      slower += bottom * (slow - slower);
      x += it.hiss[0] * (slow - slower) * Math.exp(-t * (it.tone && it.hiss[0] < 0.5 ? 40 : 6 / it.t));
    }
    out[i] = x * Math.min(1, i / 24, (out.length - i) / 200);
  }
  return out;
}

// Notes of one part: { at, length } in bars, key
function readNotes(text) {
  const found = [];
  let last = null;
  text.split("|").forEach((bar, b) => {
    const steps = bar.trim().split(/\s+/);
    steps.forEach((s, i) => {
      if (s === "-") { if (last) last.length += 1 / steps.length; return; }
      last = null;
      if (s === ".") return;
      last = { at: b + i / steps.length, length: 1 / steps.length, key: s };
      found.push(last);
    });
  });
  return found;
}

// Makes a whole song: { left, right }, ready to repeat
function* makeSong(song) {
  const bar = 60 / song.tempo * song.beats, size = Math.round(bar * song.bars * SONG_RATE);
  const left = new Float32Array(size), right = new Float32Array(size), far = new Float32Array(size), echo = new Float32Array(size);
  let seed = 7;
  const random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };

  // Soft parts step back for a moment at every kick, which makes the pulse
  const duck = new Float32Array(size).fill(1);
  for (const part of song.parts) if (part.with === "kick") for (const n of readNotes(part.hits)) {
    const from = Math.round(n.at * bar * SONG_RATE);
    for (let i = 0; i < 9000; i++) { const k = (from + i) % size; duck[k] = Math.min(duck[k], 1 - 0.55 * Math.exp(-i / 2600) * Math.min(1, i / 60)); }
  }
  yield;

  function* add(sound, at, v, pan, part, it) {
    const l = v * Math.min(1, 1 - pan), r = v * Math.min(1, 1 + pan), f = v * (it.far || 0), e = v * (it.echo || 0);
    let k = Math.round(at * bar * SONG_RATE) % size;
    for (let i = 0; i < sound.length; i++) {
      const x = part.soft ? sound[i] * duck[k] : sound[i];
      left[k] += x * l; right[k] += x * r; far[k] += x * f; echo[k] += x * e;
      if (++k === size) k = 0;
      if (i % 16384 === 16383) yield;
    }
  }

  for (const part of song.parts) {
    const it = instruments[part.with] || drums[part.with], v = it.v * (part.v || 1), pan = part.pan || 0;
    if (part.hits) {
      const made = [playDrum(it, random), playDrum(it, random)]; // two takes, so repeats sound alive
      let i = 0;
      for (const n of readNotes(part.hits)) yield* add(made[i++ % 2], n.at, v * (n.key === "o" ? 0.45 : 1), pan, part, it);
      yield;
      continue;
    }
    const made = new Map();
    // A chord that stays is held, not struck again
    const notes = part.notes ? readNotes(part.notes) : [];
    part.chords?.forEach((chord, b) => {
      if (b && chord.join() === part.chords[b - 1].join()) { for (const n of notes) if (n.bar === b - 1) { n.length++; n.bar = b; } return; }
      for (const key of chord) notes.push({ at: b, length: 1, key, bar: b });
    });
    for (const n of notes) {
      const key = keyOf(n.key), voices = it.spread ? [-it.spread, it.spread] : [0], id = key + " " + n.length.toFixed(4);
      if (!made.has(id)) {
        const takes = [];
        for (const cents of voices) takes.push(yield* playNote(it, key, n.length * bar * 0.96, cents, voices.length > 1 ? random() : 0));
        made.set(id, takes);
      }
      const accent = Number.isInteger(n.at * song.beats) || part.chords ? 1 : 0.8 + 0.08 * random();
      for (const [i, sound] of made.get(id).entries()) yield* add(sound, n.at, v * accent * (voices.length > 1 ? 0.6 : 1), it.wide ? (i ? 0.7 : -0.7) : pan, part, it);
    }
    yield;
  }

  // Echo from side to side, then the hall. Both start before the beginning, with the end of the song,
  // so the first bar already carries what the last one left behind
  const wait = Math.round(60 / song.tempo * song.delay * SONG_RATE);
  const a = new Float32Array(wait), b = new Float32Array(wait);
  let dull = 0;
  for (let i = -Math.min(size, 6 * SONG_RATE), n = 0; i < size; i++, n = (n + 1) % wait) {
    const k = i < 0 ? i + size : i, x = a[n], y = b[n];
    dull += 0.35 * (y - dull);
    a[n] = echo[k] + dull * 0.45;
    b[n] = x;
    if (i >= 0) { left[k] += x * 0.75; right[k] += y * 0.75; far[k] += (x + y) * 0.2; }
    if (i % PIECE === 0) yield;
  }
  const hall = (sizes, spread) => sizes.map((s) => ({ line: new Float32Array(Math.round((s + spread) * SONG_RATE / 44100)), n: 0, dull: 0 }));
  const sides = [[left, 0], [right, 23]].map(([to, spread]) => ({ to, combs: hall([1557, 1617, 1491, 1422, 1277, 1356], spread), passes: hall([556, 441, 225], spread) }));
  for (let i = -Math.min(size, 5 * SONG_RATE); i < size; i++) {
    const k = i < 0 ? i + size : i, x = far[k];
    for (const { to, combs, passes } of sides) {
      let sum = 0;
      for (const c of combs) {
        const y = c.line[c.n];
        c.dull += 0.6 * (y - c.dull);
        c.line[c.n] = x + c.dull * 0.86;
        if (++c.n === c.line.length) c.n = 0;
        sum += y;
      }
      for (const c of passes) {
        const y = c.line[c.n], z = sum + y * 0.5;
        c.line[c.n] = z;
        if (++c.n === c.line.length) c.n = 0;
        sum = y - z * 0.5;
      }
      if (i >= 0) to[k] += sum * 0.11;
    }
    if (i % PIECE === 0) yield;
  }

  // Take away what is too low to hear, bring every song to the same loudness, and round off the peaks
  for (const side of [left, right]) {
    let slow = 0;
    const pass = 1 - Math.exp(-2 * Math.PI * 28 / SONG_RATE);
    for (let i = -SONG_RATE; i < size; i++) {
      const k = i < 0 ? i + size : i;
      slow += pass * (side[k] - slow);
      far[k] = side[k] - slow;
    }
    side.set(far);
    yield;
  }
  let power = 0;
  for (let i = 0; i < size; i++) power += left[i] ** 2 + right[i] ** 2;
  const gain = 0.14 / Math.sqrt(power / size / 2);
  for (let i = 0; i < size; i++) {
    left[i] = Math.tanh(left[i] * gain); right[i] = Math.tanh(right[i] * gain);
    if (i % 65536 === 0) yield;
  }
  return { left, right };
}

globalThis.songBook = { songs, makeSong, readNotes, keyOf, SONG_RATE };

// As a worker (music.js starts it): a name comes in, the finished song goes out
if (typeof WorkerGlobalScope !== "undefined" && self instanceof WorkerGlobalScope) onmessage = ({ data: name }) => {
  const work = makeSong(songs[name]);
  let step;
  do step = work.next(); while (!step.done);
  const { left, right } = step.value;
  postMessage({ name, left, right }, [left.buffer, right.buffer]);
};
})();
