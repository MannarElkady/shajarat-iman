/**
 * Writes the iPhone notification sounds into assets/ios-sounds/. Apple plays a notification sound only
 * when it is under 30 seconds and in WAV/CAF, and an adhan is never cut off partway: each adhan's clip is
 * its opening takbir alone, ending at the reciter's own pause. The ios_full_ files are the whole adhan, for the
 * system alarm (AlarmKit) that has no such limit: µ-law at 16 kHz, a third of the size.
 *   node tools/make-ios-sounds.mjs
 * Decoding is done by Microsoft Edge without a window (the machine needs no audio tools).
 */
import { Buffer } from 'node:buffer';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const raw = resolve('modules/prayer-overlay/android/src/main/res/raw');
const out = resolve('assets/ios-sounds');
const jobs = [];
for (const file of readdirSync(raw)) {
  const name = file.replace(/\.\w+$/, '');
  jobs.push({ file, name: `ios_${name === 'adhan_full' ? 'adhan' : name}`, takbir: name === 'adhan_full' || name.startsWith('voice_') });
  if (name === 'adhan_full' || name.startsWith('voice_')) jobs.push({ file, name: `ios_full_${name === 'adhan_full' ? 'adhan' : name}`, full: true });
}

const page = `<!doctype html><script type="module">
const jobs = ${JSON.stringify(jobs)};
const RATE = 22050, FADE = 0.3, STEP = RATE / 20;
/** Where the first pause starts, in samples: at least 0.4 s of near silence after the voice began. */
function firstPause(pcm) {
  const loud = [];
  for (let i = 0; i + STEP <= pcm.length; i += STEP) loud.push(Math.hypot(...pcm.subarray(i, i + STEP)) / Math.sqrt(STEP));
  const floor = [...loud].sort((a, b) => a - b)[Math.floor(loud.length * 0.95)] * 0.08;
  let began = false, quiet = 0;
  for (const [i, v] of loud.entries()) {
    if (v > floor) { began = true; quiet = 0; }
    else if (began && ++quiet === 8) return (i - 4) * STEP;
  }
  return pcm.length;
}
const decoder = new OfflineAudioContext(1, 1, RATE);
/** One sample as a µ-law byte (G.711). */
function mulaw(v) {
  const x = Math.max(-32635, Math.min(32635, Math.round(v * 32767)));
  const sign = x < 0 ? 0x80 : 0, m = Math.abs(x) + 132;
  const exp = 31 - Math.clz32(m) - 7;
  return ~(sign | (exp << 4) | ((m >> (exp + 3)) & 15)) & 255;
}
function ulawWav(pcm, rate) {
  const wav = new DataView(new ArrayBuffer(58 + pcm.length + (pcm.length & 1)));
  const text = (at, s) => [...s].forEach((c, i) => wav.setUint8(at + i, c.charCodeAt(0)));
  text(0, 'RIFF'); wav.setUint32(4, wav.byteLength - 8, true); text(8, 'WAVEfmt ');
  wav.setUint32(16, 18, true); wav.setUint16(20, 7, true); wav.setUint16(22, 1, true);
  wav.setUint32(24, rate, true); wav.setUint32(28, rate, true); wav.setUint16(32, 1, true); wav.setUint16(34, 8, true);
  text(38, 'fact'); wav.setUint32(42, 4, true); wav.setUint32(46, pcm.length, true);
  text(50, 'data'); wav.setUint32(54, pcm.length, true);
  pcm.forEach((v, i) => wav.setUint8(58 + i, mulaw(v)));
  return wav;
}
for (const j of jobs) {
  const audio = await decoder.decodeAudioData(await (await fetch('/in/' + j.file)).arrayBuffer());
  if (j.full) {
    const ctx = new OfflineAudioContext(1, Math.ceil(audio.duration * 16000), 16000);
    const source = ctx.createBufferSource();
    source.buffer = audio;
    source.connect(ctx.destination);
    source.start();
    const pcm = (await ctx.startRendering()).getChannelData(0);
    await fetch('/out/' + j.name + '?s=' + audio.duration.toFixed(1), { method: 'POST', body: ulawWav(pcm, 16000) });
    continue;
  }
  const end = j.takbir ? firstPause(audio.getChannelData(0)) : audio.length;
  if (end > 29 * RATE) throw new Error(j.file + ": no pause within 29 s");
  const cut = end < audio.length;
  const length = Math.floor(end);
  const ctx = new OfflineAudioContext(1, length, RATE);
  const source = ctx.createBufferSource(), gain = ctx.createGain();
  source.buffer = audio;
  if (cut) { gain.gain.setValueAtTime(1, length / RATE - FADE); gain.gain.linearRampToValueAtTime(0, length / RATE); }
  source.connect(gain).connect(ctx.destination);
  source.start();
  const pcm = (await ctx.startRendering()).getChannelData(0);
  const wav = new DataView(new ArrayBuffer(44 + pcm.length * 2));
  const text = (at, s) => [...s].forEach((c, i) => wav.setUint8(at + i, c.charCodeAt(0)));
  text(0, 'RIFF'); wav.setUint32(4, 36 + pcm.length * 2, true); text(8, 'WAVEfmt ');
  wav.setUint32(16, 16, true); wav.setUint16(20, 1, true); wav.setUint16(22, 1, true);
  wav.setUint32(24, RATE, true); wav.setUint32(28, RATE * 2, true); wav.setUint16(32, 2, true); wav.setUint16(34, 16, true);
  text(36, 'data'); wav.setUint32(40, pcm.length * 2, true);
  pcm.forEach((v, i) => wav.setInt16(44 + i * 2, Math.max(-1, Math.min(1, v)) * 32767, true));
  await fetch('/out/' + j.name + '?s=' + (length / RATE).toFixed(1), { method: 'POST', body: wav });
}
await fetch('/done', { method: 'POST' });
</script>`;

mkdirSync(out, { recursive: true });
const edge = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe'].find(existsSync);
if (!edge) throw new Error('Microsoft Edge was not found.');
let browser;
const stop = (code) => {
  browser?.kill();
  server.close();
  process.exitCode = code;
};
const server = createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname === '/') return res.writeHead(200, { 'content-type': 'text/html' }).end(page);
  if (url.pathname.startsWith('/in/')) return res.end(readFileSync(join(raw, url.pathname.slice(4))));
  const body = [];
  req.on('data', (d) => body.push(d));
  req.on('end', () => {
    res.end();
    if (url.pathname === '/done') return stop(0);
    if (url.pathname.startsWith('/out/')) {
      const name = url.pathname.slice(5);
      writeFileSync(join(out, `${name}.wav`), Buffer.concat(body));
      console.log(name, `${url.searchParams.get('s')} s`);
    }
  });
});
server.listen(0, () => {
  browser = spawn(edge, ['--headless=new', '--no-first-run', `--user-data-dir=${mkdtempSync(join(tmpdir(), 'ios-sounds-'))}`, `http://localhost:${server.address().port}/`], { stdio: 'ignore' });
});
setTimeout(() => {
  console.error('Timed out.');
  stop(1);
}, 90_000).unref();
