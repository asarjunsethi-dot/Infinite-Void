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
  if (sound.ctx.state !== "running") sound.ctx.resume().catch(() => {});
}
for (const type of ["pointerup", "mousedown", "keydown"]) addEventListener(type, wakeSound);

const loudness = () => 0.45 * (prefs.volume / 100) ** 1.8; // even steps to the ear
function setVolume(v) {
  setPref("volume", v);
  if (v) sound.back = v;
  if (sound.out) sound.out.gain.value = loudness();
  setMusic(prefs.music); // counts within this one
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
  mark: [{ f: 1400, t: 0.03, v: 0.1 }, { f: 1900, t: 0.05, v: 0.1, at: 0.04 }],
  saw: [{ noise: 1, f: 3400, t: 0.09, v: 0.22 }, { f: 760, g: 540, t: 0.08, v: 0.08 }],
  auto: [{ f: 620, g: 300, t: 0.05, v: 0.1 }],
  rocket: [{ f: 140, g: 260, t: 0.25, v: 0.26 }, { noise: 1, f: 700, t: 0.3, v: 0.3 }],
  boom: [{ f: 130, g: 38, t: 0.35, v: 0.6 }, { noise: 1, f: 650, t: 0.35, v: 0.6 }],
  drone: [{ f: 500, g: 900, t: 0.12, v: 0.1 }],
  boost: [{ f: 110, g: 330, t: 0.28, v: 0.32 }, { noise: 1, f: 1300, t: 0.32, v: 0.4 }],
  ignite: [{ f: 90, g: 210, t: 0.2, v: 0.16 }, { noise: 1, f: 1500, t: 0.24, v: 0.3 }],
  freeze: [{ f: 1500, g: 2300, t: 0.1, v: 0.16 }, { f: 2100, g: 1200, t: 0.22, v: 0.14, at: 0.05 }, { noise: 1, f: 5200, t: 0.2, v: 0.28 }],
  shards: [{ f: 2400, g: 1300, t: 0.1, v: 0.12 }, { noise: 1, f: 4600, t: 0.14, v: 0.3 }],
  split: [{ f: 170, g: 60, t: 0.09, v: 0.24 }, { noise: 1, f: 1100, t: 0.08, v: 0.26 }],
  gust: [{ noise: 1, f: 1700, t: 0.16, v: 0.14 }],
  evolve: [{ f: 262, t: 0.16, v: 0.24 }, { f: 392, t: 0.16, v: 0.24, at: 0.1 }, { f: 523, t: 0.16, v: 0.26, at: 0.2 }, { f: 784, t: 0.4, v: 0.28, at: 0.3 }],
  core: [{ f: 220, g: 880, t: 0.16, v: 0.26 }, { f: 1300, g: 500, t: 0.2, v: 0.14, at: 0.05 }],
  salvo: [0, 0.07, 0.14, 0.21].flatMap((at) => [{ f: 150, g: 320, t: 0.2, v: 0.22, at }, { noise: 1, f: 800, t: 0.24, v: 0.24, at }]),
  ringfire: [{ f: 80, g: 340, t: 0.5, v: 0.42 }, { noise: 1, f: 1100, t: 0.7, v: 0.5 }],
  stun: [{ f: 120, g: 48, t: 0.3, v: 0.5 }, { noise: 1, f: 420, t: 0.28, v: 0.5 }],
  mirror: [{ f: 1760, g: 2640, t: 0.14, v: 0.16 }, { f: 2640, g: 1320, t: 0.3, v: 0.12, at: 0.06 }],
  rail: [{ f: 700, g: 1700, t: 0.09, v: 0.16 }, { noise: 1, f: 3800, t: 0.08, v: 0.14 }],
  zap: [{ f: 1900, g: 300, t: 0.07, v: 0.14 }, { noise: 1, f: 4200, t: 0.1, v: 0.24 }],
  quill: [{ f: 760, g: 240, t: 0.09, v: 0.16 }, { noise: 1, f: 2600, t: 0.1, v: 0.2 }],
  wings: [{ noise: 1, f: 2600, t: 0.22, v: 0.45 }, { f: 520, g: 130, t: 0.24, v: 0.3 }, { noise: 1, f: 900, t: 0.35, v: 0.3, at: 0.06 }],
  plate: [{ f: 1900, g: 700, t: 0.16, v: 0.16 }, { noise: 1, f: 4200, t: 0.22, v: 0.34 }],
  hurl: [{ f: 110, g: 60, t: 0.22, v: 0.36 }, { noise: 1, f: 520, t: 0.22, v: 0.3 }],
  veer: [{ noise: 1, f: 2100, t: 0.12, v: 0.07 }],
  ascend: [262, 392, 523, 659, 784, 1047].map((f, i) => ({ f, t: 0.5 + i * 0.12, v: 0.2, at: i * 0.11 })).concat({ noise: 1, f: 2400, t: 0.5, v: 0.2, at: 0.5 }),
  beam: [{ f: 210, g: 260, t: 0.2, v: 0.12 }, { noise: 1, f: 1500, t: 0.2, v: 0.12 }],
  pump: [{ noise: 1, f: 1000, t: 0.22, v: 0.24 }, { f: 120, g: 90, t: 0.18, v: 0.1 }],
  furnace: [{ noise: 1, f: 700, t: 0.22, v: 0.3 }, { f: 85, g: 70, t: 0.2, v: 0.14 }],
  comet: [{ f: 240, g: 70, t: 0.4, v: 0.3 }, { noise: 1, f: 1300, t: 0.5, v: 0.4 }],
  cluster: [{ f: 180, g: 80, t: 0.12, v: 0.3 }, { noise: 1, f: 2200, t: 0.16, v: 0.3 }],
  pop: [{ f: 150, g: 50, t: 0.14, v: 0.24 }, { noise: 1, f: 1000, t: 0.16, v: 0.26 }],
  wave: [{ noise: 1, f: 650, t: 0.9, v: 0.5 }, { noise: 1, f: 1700, t: 0.5, v: 0.2, at: 0.15 }],
  lance: [{ f: 1800, g: 700, t: 0.16, v: 0.16 }, { noise: 1, f: 3600, t: 0.2, v: 0.28 }],
  fangs: [{ noise: 1, f: 3400, t: 0.16, v: 0.3 }, { noise: 1, f: 900, t: 0.34, v: 0.34 }, { f: 1250, g: 420, t: 0.22, v: 0.12 }],
  swarm: [{ noise: 1, f: 1500, t: 0.2, v: 0.36 }, { f: 260, g: 120, t: 0.12, v: 0.2 }],
  boulder: [{ f: 70, g: 45, t: 0.8, v: 0.45 }, { noise: 1, f: 380, t: 0.9, v: 0.45 }],
  mark: [{ f: 320, g: 420, t: 0.3, v: 0.12 }],
  clap: [{ noise: 1, f: 900, t: 0.3, v: 0.6 }, { f: 130, g: 40, t: 0.35, v: 0.45 }],
  skylance: [{ f: 1500, g: 320, t: 0.3, v: 0.2 }, { noise: 1, f: 4800, t: 0.16, v: 0.4 }, { f: 90, g: 50, t: 0.3, v: 0.25 }],
  rift: [{ f: 95, g: 38, t: 0.6, v: 0.55 }, { noise: 1, f: 480, t: 0.7, v: 0.55 }, { noise: 1, f: 1500, t: 0.2, v: 0.25 }],
  thunder: [{ noise: 1, f: 5200, t: 0.1, v: 0.55 }, { f: 1500, g: 90, t: 0.14, v: 0.22 }, { noise: 1, f: 420, t: 0.7, v: 0.6, at: 0.04 }],
  star: [{ noise: 1, f: 3000, t: 0.16, v: 0.2 }, { f: 900, g: 1500, t: 0.12, v: 0.09 }],
  roll: [{ f: 80, g: 60, t: 0.35, v: 0.26 }, { noise: 1, f: 360, t: 0.4, v: 0.26 }],
  thud: [{ f: 120, g: 42, t: 0.2, v: 0.45 }, { noise: 1, f: 620, t: 0.18, v: 0.4 }],
  pour: [{ noise: 1, f: 1300, t: 0.5, v: 0.12 }, { f: 700, g: 1050, t: 0.14, v: 0.09 }, { f: 880, g: 1320, t: 0.14, v: 0.09, at: 0.14 }],
  dock: [{ f: 420, g: 300, t: 0.06, v: 0.2 }, { f: 988, t: 0.16, v: 0.16, at: 0.07 }],
  fly: [{ noise: 1, f: 1100, t: 0.7, v: 0.42 }, { f: 150, g: 420, t: 0.4, v: 0.22 }],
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
