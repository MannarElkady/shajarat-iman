/**
 * Takes pictures of an animation, frame by frame, to look at it closely. Every run makes a folder in .anim-shots/ with
 * frame-0001.png … and sheet.png (all frames side by side).
 *
 * The design page:  node tools/anim-shots.mjs web tools/tree-mock/index.html --scene leaf [--times 0,300,600] [--theme light] [--day 30]
 * The app (Android): node tools/anim-shots.mjs app --scene leaf [--seconds 6] [--fps 10]
 * Scenes can be a list: --scene leaf,dew. `--scene all` takes every one.
 *
 * App mode needs ONE device or emulator with the development build open and onboarding done. It REPLACES that
 * device's prayer history with sample data (dev-seed), so never run it on a phone somebody really uses.
 */
import { execFile, spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { promisify } from 'node:util';

const run = promisify(execFile);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const root = path.resolve(import.meta.dirname, '..');

const START = 'reset=1&journey=reset&azkar=0&forget=1&awake=maghrib,isha';
const TWO_WEEKS = `${START}&days=14&prayers=maghrib,isha`;
/** App scenes: the history to start from, then what is new. */
const APP = {
  day1: [START, 'today=maghrib'],
  week: [`${START}&days=7&prayers=maghrib,isha`],
  month: [`${START}&days=30&prayers=maghrib,isha`],
  year: [`${START}&days=365&prayers=maghrib,isha`],
  leaf: [TWO_WEEKS, 'today=isha'],
  golden: [`${TWO_WEEKS}&missed=asr:1`, 'days=14&prayers=maghrib&revived=asr:1'],
  blossom: [TWO_WEEKS, 'reveal=fil.1'],
  juz: [TWO_WEEKS, 'readJuz=30'],
  duha: [TWO_WEEKS, 'sunnah=sunnah_duha'],
  qiyam: [TWO_WEEKS, 'sunnah=sunnah_qiyam'],
  dew: [TWO_WEEKS, 'azkar=morning'],
  firefly: [TWO_WEEKS, 'azkar=evening'],
};
const WEB = ['leaf', 'golden', 'leaflet', 'sunBlossom', 'starLeaf', 'lantern', 'blossom', 'readDay', 'juz', 'khatma', 'fruit', 'dew', 'firefly', 'three', 'idle'];

await run('ffmpeg', ['-version']).catch(() => fail('ffmpeg was not found. Install it (winget install --id Gyan.FFmpeg -e) and open a new terminal.'));

const [mode, ...rest] = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = rest.indexOf(`--${name}`);
  return i >= 0 ? rest[i + 1] : fallback;
};
function fail(text) {
  console.error(text);
  process.exit(1);
}

function folder(scene) {
  const d = new Date();
  const two = (n) => String(n).padStart(2, '0');
  const stamp = `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}_${two(d.getHours())}-${two(d.getMinutes())}-${two(d.getSeconds())}`;
  const dir = path.join(root, '.anim-shots', `${stamp}-${scene}-${process.pid}`);
  mkdirSync(dir, { recursive: true });
  return dir;
}

async function sheet(dir, count) {
  const rows = Math.ceil(count / 5);
  await run('ffmpeg', ['-y', '-loglevel', 'error', '-i', path.join(dir, 'frame-%04d.png'), '-vf', `scale=270:-2,tile=${Math.min(5, count)}x${rows}:padding=6:color=0x222222`, '-frames:v', '1', '-update', '1', path.join(dir, 'sheet.png')]);
}

async function web(page) {
  const names = opt('scene', 'leaf') === 'all' ? WEB : opt('scene', 'leaf').split(',');
  const times = opt('times', '0,300,600,900,1200,1500,1800,2200,2600,3000').split(',').map(Number);
  const edge = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe'].find(existsSync);
  if (!edge) fail('Microsoft Edge was not found.');
  const profile = mkdtempSync(path.join(os.tmpdir(), 'anim-shots-'));
  const browser = spawn(edge, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--window-size=390,844', '--no-first-run', '--allow-file-access-from-files', 'about:blank'], { stdio: 'ignore' });
  let ws;
  try {
    const portFile = path.join(profile, 'DevToolsActivePort');
    for (let i = 0; i < 100 && !existsSync(portFile); i++) await sleep(100);
    const port = readFileSync(portFile, 'utf8').split('\n')[0];
    let target;
    for (let i = 0; i < 50 && !target; i++) {
      target = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === 'page');
      if (!target) await sleep(100);
    }
    ws = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((ok, no) => {
      ws.onopen = ok;
      ws.onerror = no;
    });
    let id = 0;
    const waiting = new Map();
    ws.onmessage = (e) => {
      const m = JSON.parse(e.data);
      if (m.method === 'Runtime.exceptionThrown') console.error('Page error:', m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
      waiting.get(m.id)?.(m);
      waiting.delete(m.id);
    };
    const send = (method, params = {}) =>
      new Promise((ok, no) => {
        waiting.set(++id, (m) => (m.error ? no(new Error(m.error.message)) : ok(m.result)));
        ws.send(JSON.stringify({ id, method, params }));
      });
    const js = async (expression) => {
      const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
      return r.result.value;
    };
    await send('Runtime.enable');
    await send('Page.enable');
    const w = Number(opt('width', 390));
    const h = Number(opt('height', 844));
    await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 2, mobile: w < 600 });
    const url = /^https?:/.test(page) ? page : pathToFileURL(path.resolve(page)).href;
    await send('Page.navigate', { url: `${url}#${opt('hash', 'shot')}` });
    const until = Date.now() + 15000;
    while ((await js('window.treeReady === true').catch(() => false)) !== true) {
      if (Date.now() > until) fail('The page did not become ready in 15 s.');
      await sleep(100);
    }
    for (const scene of names) {
      const dir = folder(`web-${scene}${opt('theme') ? `-${opt('theme')}` : ''}${opt('day') ? `-day${opt('day')}` : ''}`);
      await js(`window.scene(${JSON.stringify(scene)}, ${JSON.stringify({ theme: opt('theme'), day: opt('day') ? Number(opt('day')) : undefined })})`);
      for (const [i, ms] of times.entries()) {
        await js(`window.seek(${ms})`);
        // Headless Edge sometimes returns a half-drawn picture: keep one only when it comes out the same twice.
        let shot;
        for (let i = 0, last; i < 6; i++) {
          shot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: opt('full') === '1' });
          if (shot.data === last) break;
          last = shot.data;
        }
        writeFileSync(path.join(dir, `frame-${String(i + 1).padStart(4, '0')}.png`), Buffer.from(shot.data, 'base64'));
      }
      await sheet(dir, times.length);
      console.log(dir);
    }
  } finally {
    // Edge must be fully closed before its folder can go.
    const closed = new Promise((ok) => browser.once('exit', ok));
    if (ws?.readyState === 1) ws.send(JSON.stringify({ id: 0, method: 'Browser.close' }));
    else browser.kill();
    await Promise.race([closed, sleep(5000)]);
    try {
      rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 });
    } catch {
      console.error(`Could not delete the temporary folder ${profile}`);
    }
  }
}

async function app() {
  const names = opt('scene', 'leaf') === 'all' ? Object.keys(APP) : opt('scene', 'leaf').split(',');
  const seconds = Number(opt('seconds', 6));
  const fps = Number(opt('fps', 10));
  const adb = path.join(process.env.LOCALAPPDATA ?? '', 'Android/Sdk/platform-tools/adb.exe');
  if (!existsSync(adb)) fail(`adb was not found at ${adb}`);
  const list = (await run(adb, ['devices'])).stdout.trim().split(/\r?\n/).slice(1).filter((l) => /\tdevice$/.test(l));
  if (list.length !== 1) fail(`Connect exactly one device. Now: ${list.length ? list.join(', ') : 'none'}`);
  // The device's own shell reads the link, so it is quoted for it.
  const open = (query) => run(adb, ['shell', `am start -a android.intent.action.VIEW -d 'shajaratiman://dev-seed?${query}' app.shajaratiman`]);
  for (const scene of names) {
    if (!APP[scene]) fail(`Unknown scene ${scene}. Known: ${Object.keys(APP).join(', ')}`);
    const [before, after] = APP[scene];
    const dir = folder(`app-${scene}`);
    await open(before);
    await sleep(6000);
    const film = run(adb, ['shell', `screenrecord --time-limit ${seconds} /sdcard/anim.mp4`]);
    await sleep(500);
    if (after) await open(after);
    await film;
    await sleep(500);
    const mp4 = path.join(dir, 'anim.mp4');
    await run(adb, ['pull', '/sdcard/anim.mp4', mp4]);
    await run(adb, ['shell', 'rm /sdcard/anim.mp4']);
    await run('ffmpeg', ['-y', '-loglevel', 'error', '-i', mp4, '-vf', `fps=${fps}`, path.join(dir, 'frame-%04d.png')]);
    let count = 0;
    while (existsSync(path.join(dir, `frame-${String(count + 1).padStart(4, '0')}.png`))) count++;
    await sheet(dir, count);
    console.log(dir);
  }
}

if (mode === 'web' && rest[0] && !rest[0].startsWith('--')) await web(rest[0]);
else if (mode === 'app') await app();
else fail('Use: node tools/anim-shots.mjs web <page.html> --scene leaf   or   node tools/anim-shots.mjs app --scene leaf');
