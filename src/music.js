// Which song is heard, and the change from one to the next. The songs themselves are in songs.js, which
// runs beside the game as a worker, because making one takes a few seconds of work on a slow phone.
// Uses sound and loudness from sound.js, lake, player and phase.

const places = { title: "adrift", arena: "charcoal", lake: "undertow" };
const music = { out: null, now: null, tracks: {}, worker: null, asked: false };
const LAKE_NEAR = 160, LAKE_FAR = 420; // units from the shore where its song starts and ends. Apart, so it never flips back and forth
const SONG_SPEED = 32000; // samples per second, SONG_RATE in songs.js
const CROSS = 1.8; // seconds of the change
const REST = 0.8;  // a song keeps its place while another plays, less this moment

// The volume of the music counts within the volume of everything. 60 sits below the shots
const musicLoudness = () => 1.1 * loudness() * (prefs.music / 100) ** 1.8;
function setMusic(v) {
  setPref("music", v);
  if (music.out) music.out.gain.setTargetAtTime(musicLoudness(), sound.ctx.currentTime, 0.03);
}

// Songs are made once each, the one needed first in front. Nobody pays for music that is off
function askForSongs() {
  music.asked = true;
  const names = [...new Set([songFor(), ...Object.values(places)])];
  const keep = ({ name, left, right }) => { music.tracks[name] = { left, right, at: 0 }; };
  const beside = () => { // where workers are not allowed, in small pieces between the frames
    if (music.worker) music.worker.terminate();
    music.worker = null;
    const script = document.createElement("script");
    script.src = "src/songs.js";
    script.onload = () => {
      const left = names.filter((n) => !music.tracks[n]);
      let work = null;
      const go = () => {
        if (!work && !left.length) return;
        work ||= songBook.makeSong(songBook.songs[left[0]]);
        const stop = performance.now() + 4;
        let step;
        do step = work.next(); while (!step.done && performance.now() < stop);
        if (step.done) { keep({ name: left.shift(), ...step.value }); work = null; }
        setTimeout(go, 8);
      };
      go();
    };
    document.head.append(script);
  };
  try {
    const worker = music.worker = new Worker("src/songs.js");
    worker.onmessage = ({ data }) => {
      keep(data);
      if (names.every((n) => music.tracks[n])) { worker.terminate(); music.worker = null; }
    };
    worker.onerror = (e) => { e.preventDefault(); beside(); };
    for (const n of names) worker.postMessage(n);
  } catch { beside(); }
}

function songFor() {
  if (phase !== "play") return places.title;
  if (player.dead && music.now) return music.now; // the song goes on while you are knocked out
  const far = Math.hypot(player.x, player.y) - lake.radius;
  return far < (music.now === places.lake ? LAKE_FAR : LAKE_NEAR) ? places.lake : places.arena;
}

function endSong(track, c) {
  if (!track?.source) return;
  const gain = track.gain, source = track.source;
  const loud = gain.gain.value; // it may still be coming in
  gain.gain.cancelScheduledValues(c.currentTime);
  gain.gain.setValueAtTime(loud, c.currentTime);
  gain.gain.setTargetAtTime(0, c.currentTime, CROSS / 4);
  source.stop(c.currentTime + CROSS * 1.5);
  source.onended = () => gain.disconnect();
  track.at = Math.max(0, (track.at + c.currentTime - track.since - REST) % track.buffer.duration);
  track.source = null;
}

// A song is 15 megabytes. It moves into the sound system in small pieces, one per frame, or its start would be a hitch
const SONG_PIECE = 48000;
function loadSong(track, c) {
  const { left, right } = track, size = left.length;
  track.half ||= c.createBuffer(2, size, SONG_SPEED);
  const from = track.loaded || 0;
  [left, right].forEach((side, i) => track.half.getChannelData(i).set(side.subarray(from, from + SONG_PIECE), from));
  track.loaded = from + SONG_PIECE;
  if (track.loaded < size) return;
  track.buffer = track.half;
  track.half = track.left = track.right = null;
}

// Every frame: cheap unless the place changes
function updateMusic() {
  if (!prefs.music || !prefs.volume) {
    if (music.now) { endSong(music.tracks[music.now], sound.ctx); music.now = null; }
    return;
  }
  if (!music.asked) askForSongs();
  const c = sound.ctx, want = songFor(), track = music.tracks[want];
  if (!c || c.state !== "running") return;
  // The song that is wanted first, then the others while there is time
  const next = track && !track.buffer ? track : Object.values(music.tracks).find((t) => !t.buffer);
  if (next) loadSong(next, c);
  if (want === music.now || !track?.buffer) return;
  if (!music.out) {
    // Past the press of the effects, so loud shots never pump the music
    music.out = c.createGain();
    music.out.gain.value = musicLoudness();
    music.out.connect(c.destination);
  }
  endSong(music.tracks[music.now], c);
  const gain = track.gain = c.createGain(), source = track.source = c.createBufferSource();
  gain.gain.setValueAtTime(0, c.currentTime);
  gain.gain.linearRampToValueAtTime(1, c.currentTime + CROSS);
  source.buffer = track.buffer;
  source.loop = true;
  source.connect(gain).connect(music.out);
  source.start(0, track.at);
  track.since = c.currentTime;
  music.now = want;
}

// No music from a tab or a phone that shows something else
document.addEventListener("visibilitychange", () => {
  if (document.hidden) sound.ctx?.suspend().catch(() => {});
  else if (sound.ctx) wakeSound();
});
