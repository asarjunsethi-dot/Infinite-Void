// Sound: short tones and puffs of noise made in the browser, so there are no files to load.
// Quiet and dry on purpose, in the spirit of the blocks. M or the corner button turns it off, and
// the choice is remembered. Sounds from others get quieter with distance and sit left or right.
// Uses camera, classOf and time from the other files.

const sound = { ctx: null, out: null, noise: null, muted: false, voices: 0, last: {} };
const SOUND_KEY = "infinite-void-muted";
const SOUND_REACH = 900; // world units at which a sound has faded to nothing
try { sound.muted = localStorage.getItem(SOUND_KEY) === "1"; } catch { /* storage can be blocked */ }

// Browsers only allow sound after a click, a touch or a key
function wakeSound() {
  if (sound.muted) return;
  if (!sound.ctx) {
    const Maker = window.AudioContext || window.webkitAudioContext;
    if (!Maker) return;
    const c = sound.ctx = new Maker();
    sound.out = c.createGain();
    sound.out.gain.value = 0.3;
    const press = c.createDynamicsCompressor(); // many sounds at once never get loud
    sound.out.connect(press).connect(c.destination);
    sound.noise = c.createBuffer(1, c.sampleRate * 0.5, c.sampleRate);
    const d = sound.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (sound.ctx.state === "suspended") sound.ctx.resume().catch(() => {});
}
for (const type of ["pointerup", "mousedown", "keydown"]) addEventListener(type, wakeSound);

function showSound() {
  const button = document.getElementById("sound");
  button.classList.toggle("muted", sound.muted);
  button.setAttribute("aria-pressed", String(!sound.muted));
}
function toggleSound() {
  sound.muted = !sound.muted;
  try { localStorage.setItem(SOUND_KEY, sound.muted ? "1" : "0"); } catch { /* lasts until the page closes */ }
  if (sound.muted) sound.ctx?.suspend().catch(() => {});
  else wakeSound();
  showSound();
}
document.getElementById("sound").addEventListener("click", (e) => { toggleSound(); e.currentTarget.blur(); });
addEventListener("keydown", (e) => {
  if (e.code !== "KeyM" || e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.target.id === "name") return;
  toggleSound();
});
showSound();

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
  arrive: [{ f: 180, g: 520, t: 0.22, v: 0.24 }],
  pick: [{ f: 880, g: 1320, t: 0.08, v: 0.2 }],
  level: [{ f: 523, t: 0.12, v: 0.24 }, { f: 659, t: 0.12, v: 0.24, at: 0.09 }, { f: 784, t: 0.24, v: 0.26, at: 0.18 }],
  upgrade: [{ f: 659, t: 0.08, v: 0.24 }, { f: 988, t: 0.16, v: 0.24, at: 0.07 }],
  auto: [{ f: 620, g: 300, t: 0.05, v: 0.1 }],
  rocket: [{ f: 140, g: 260, t: 0.25, v: 0.26 }, { noise: 1, f: 700, t: 0.3, v: 0.3 }],
  boom: [{ f: 130, g: 38, t: 0.35, v: 0.6 }, { noise: 1, f: 650, t: 0.35, v: 0.6 }],
  drone: [{ f: 500, g: 900, t: 0.12, v: 0.1 }],
  boost: [{ f: 110, g: 330, t: 0.28, v: 0.32 }, { noise: 1, f: 1300, t: 0.32, v: 0.4 }],
  evolve: [{ f: 262, t: 0.16, v: 0.24 }, { f: 392, t: 0.16, v: 0.24, at: 0.1 }, { f: 523, t: 0.16, v: 0.26, at: 0.2 }, { f: 784, t: 0.4, v: 0.28, at: 0.3 }],
  won: [{ f: 392, t: 0.14, v: 0.28 }, { f: 784, t: 0.3, v: 0.3, at: 0.11 }],
};

// Without a place the sound is your own: full volume, in the middle
function playSound(name, x, y) {
  const c = sound.ctx;
  if (!c || sound.muted || c.state !== "running" || sound.voices > 24) return;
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
