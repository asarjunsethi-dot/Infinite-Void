// Turns the songs of the game into sound files, to listen to them outside of it.
// Run from the repository folder:  node tools/songs.js folder [times each song repeats]
const fs = require("fs"), path = require("path"), vm = require("vm");
const box = vm.createContext({});
vm.runInContext(fs.readFileSync(path.join(__dirname, "../src/songs.js"), "utf8"), box);
const { songs, makeSong, readNotes, SONG_RATE } = box.songBook;

const folder = process.argv[2] || ".", times = Number(process.argv[3]) || 1;
fs.mkdirSync(folder, { recursive: true });
for (const name in songs) {
  // Every part must fill the song exactly, or it would drift from the others
  for (const p of songs[name].parts) {
    const bars = p.chords ? p.chords.length : (p.notes || p.hits).split("|").length;
    if (bars !== songs[name].bars) console.log(`${name}: ${p.with} has ${bars} bars instead of ${songs[name].bars}`);
  }
  const start = Date.now(), work = makeSong(songs[name]);
  let step, longest = 0, before = performance.now();
  while (!(step = work.next()).done) { const now = performance.now(); longest = Math.max(longest, now - before); before = now; }
  const { left, right } = step.value, wav = Buffer.alloc(44 + left.length * 4 * times);
  let peak = 0;
  wav.write("RIFF", 0); wav.writeUInt32LE(wav.length - 8, 4); wav.write("WAVEfmt ", 8); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(2, 22);
  wav.writeUInt32LE(SONG_RATE, 24); wav.writeUInt32LE(SONG_RATE * 4, 28); wav.writeUInt16LE(4, 32); wav.writeUInt16LE(16, 34); wav.write("data", 36); wav.writeUInt32LE(wav.length - 44, 40);
  for (let i = 0; i < left.length * times; i++) {
    const l = left[i % left.length], r = right[i % left.length];
    peak = Math.max(peak, Math.abs(l), Math.abs(r));
    wav.writeInt16LE(Math.round(l * 32767), 44 + i * 4); wav.writeInt16LE(Math.round(r * 32767), 46 + i * 4);
  }
  fs.writeFileSync(path.join(folder, name + ".wav"), wav);
  console.log(`${name}: ${(left.length / SONG_RATE).toFixed(1)} seconds, peak ${peak.toFixed(2)}, made in ${Date.now() - start} ms, longest piece ${longest.toFixed(1)} ms`);
}
