// Sound: short tones and puffs of noise made in the browser, so there are no files to load.
// Quiet and dry on purpose, in the spirit of the blocks. The settings and M change the
// volume, and it is remembered (prefs.js). Sounds from others get quieter with distance and sit left or right.
// Uses camera, classOf and time from the other files.

const sound = { ctx: null, out: null, noise: null, back: prefs.volume || 80, voices: 0, last: {} };
const SOUND_REACH = 900; // world units at which a sound has faded to nothing

// Browsers only allow sound after a click, a touch or a key
function wakeSound() {
  if (!prefs.volume) return;
  if (!sound.ctx) {
    const Maker = window.AudioContext || window.webkitAudioContext;
    if (!Maker) return;
    const c = sound.ctx = new Maker();
    sound.out = c.createGain();
    sound.out.gain.value = loudness();
    const press = c.createDynamicsCompressor(); // many sounds at once never get loud
    sound.out.connect(press).connect(c.destination);
    sound.noise = c.createBuffer(1, c.sampleRate * 0.5, c.sampleRate);
    const d = sound.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (sound.ctx.state === "suspended") sound.ctx.resume().catch(() => {});
}
for (const type of ["pointerup", "mousedown", "keydown"]) addEventListener(type, wakeSound);

const loudness = () => 0.45 * (prefs.volume / 100) ** 1.8; // even steps to the ear
function setVolume(v) {
  setPref("volume", v);
  if (v) sound.back = v;
  if (sound.out) sound.out.gain.value = loudness();
  if (v) wakeSound(); else sound.ctx?.suspend().catch(() => {});
}
const toggleSound = () => setVolume(prefs.volume ? 0 : sound.back);

// Each sound is a list of parts: a tone sliding from f to g, or filtered noise around f.
// f and g in cycles per second, t length in seconds, v loudness, at start time in seconds
const sounds = {
  normal: [{ f: 420, g: 160, t: 0.07, v: 0.22 }, { noise: 1, f: 2400, t: 0.04, v: 0.16 }],
  tank: [{ f: 260, g: 90, t: 0.1, v: 0.34 }, { noise: 1, f: 1100, t: 0.06, v: 0.2 }],
  sniper: [{ f: 900, g: 120, t: 0.16, v: 0.3 }, { noise: 1, f: 3200, t: 0.18, v: 0.34 }],
  shotgun: [{ f: 190, g: 55, t: 0.16, v: 0.5 }, { noise: 1, f: 900, t: 0.18, v: 0.6 }],
  hit: [{ f: 1250, g: 950, t: 0.04, v: 0.16 }],
  hurt: [{ f: 170, g: 70, t: 0.12, v: 0.5 }],
  break: [{ f: 320, g: 70, t: 0.18, v: 0.3 }, { noise: 1, f: 1500, t: 0.16, v: 0.36 }],
  down: [{ f: 300, g: 45, t: 0.55, v: 0.6 }, { noise: 1, f: 500, t: 0.4, v: 0.5 }],
  wreck: [{ f: 150, g: 32, t: 0.6, v: 0.6 }, { noise: 1, f: 900, t: 0.5, v: 0.6 }, { noise: 1, f: 2600, t: 0.12, v: 0.4 }],
  arrive: [{ f: 180, g: 520, t: 0.22, v: 0.24 }],
  pick: [{ f: 880, g: 1320, t: 0.08, v: 0.2 }],
  level: [{ f: 523, t: 0.12, v: 0.24 }, { f: 659, t: 0.12, v: 0.24, at: 0.09 }, { f: 784, t: 0.24, v: 0.26, at: 0.18 }],
  upgrade: [{ f: 659, t: 0.08, v: 0.24 }, { f: 988, t: 0.16, v: 0.24, at: 0.07 }],
  auto: [{ f: 620, g: 300, t: 0.05, v: 0.1 }],
  rocket: [{ f: 140, g: 260, t: 0.25, v: 0.26 }, { noise: 1, f: 700, t: 0.3, v: 0.3 }],
  boom: [{ f: 130, g: 38, t: 0.35, v: 0.6 }, { noise: 1, f: 650, t: 0.35, v: 0.6 }],
  drone: [{ f: 500, g: 900, t: 0.12, v: 0.1 }],
  boost: [{ f: 110, g: 330, t: 0.28, v: 0.32 }, { noise: 1, f: 1300, t: 0.32, v: 0.4 }],
  flame: [{ f: 90, g: 240, t: 0.45, v: 0.4 }, { noise: 1, f: 1500, t: 0.55, v: 0.6 }],
  water: [{ f: 320, g: 110, t: 0.6, v: 0.24 }, { noise: 1, f: 800, t: 0.8, v: 0.55 }],
  earth: [{ f: 95, g: 34, t: 0.5, v: 0.65 }, { noise: 1, f: 420, t: 0.45, v: 0.6 }, { noise: 1, f: 900, t: 0.12, v: 0.4, at: 0.16 }],
  air: [{ f: 260, g: 620, t: 0.9, v: 0.12 }, { noise: 1, f: 2600, t: 0.5, v: 0.34 }, { noise: 1, f: 1800, t: 0.5, v: 0.3, at: 0.4 }],
  evolve: [{ f: 262, t: 0.16, v: 0.24 }, { f: 392, t: 0.16, v: 0.24, at: 0.1 }, { f: 523, t: 0.16, v: 0.26, at: 0.2 }, { f: 784, t: 0.4, v: 0.28, at: 0.3 }],
  won: [{ f: 392, t: 0.14, v: 0.28 }, { f: 784, t: 0.3, v: 0.3, at: 0.11 }],
};

// Without a place the sound is your own: full volume, in the middle
function playSound(name, x, y) {
  const c = sound.ctx;
  if (!c || !prefs.volume || c.state !== "running" || sound.voices > 24) return;
  // The same sound twice within a few hundredths of a second is only louder, not richer
  if (c.currentTime - (sound.last[name] ?? -1) < 0.03) return;
  let volume = 1, side = 0;
  if (x !== undefined) {
    volume = (1 - Math.hypot(x - camera.x, y - camera.y) / SOUND_REACH) ** 2;
    if (Math.hypot(x - camera.x, y - camera.y) >= SOUND_REACH || volume < 0.01) return;
    side = Math.max(-0.7, Math.min(0.7, (x - camera.x) / SOUND_REACH));
  }
  sound.last[name] = c.currentTime;
  let out = sound.out;
  if (side && c.createStereoPanner) {
    out = c.createStereoPanner();
    out.pan.value = side;
    out.connect(sound.out);
  }
  const wobble = 0.96 + Math.random() * 0.08; // so repeated shots do not sound like a machine
  for (const p of sounds[name]) {
    const from = c.currentTime + (p.at || 0), end = from + p.t;
    const gain = c.createGain();
    gain.gain.setValueAtTime(p.v * volume, from);
    gain.gain.exponentialRampToValueAtTime(0.0005, end);
    gain.connect(out);
    let source;
    if (p.noise) {
      source = c.createBufferSource();
      source.buffer = sound.noise;
      const filter = c.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = p.f;
      source.connect(filter).connect(gain);
      source.start(from, Math.random() * 0.2);
    } else {
      source = c.createOscillator();
      source.type = "triangle";
      source.frequency.setValueAtTime(p.f * wobble, from);
      if (p.g) source.frequency.exponentialRampToValueAtTime(p.g * wobble, end);
      source.connect(gain);
      source.start(from);
    }
    source.stop(end);
    sound.voices++;
    source.onended = () => { sound.voices--; gain.disconnect(); if (out !== sound.out) out.disconnect(); };
  }
}

const playShot = (e) => (e === player ? playSound(classOf(e).id) : playSound(classOf(e).id, e.x, e.y));
