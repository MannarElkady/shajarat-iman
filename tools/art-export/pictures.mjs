/**
 * The drawings the app keeps as files, painted by a browser: the two trees of the first intro page and the picture of
 * the branch widget. node tools/tree-mock/build.mjs && node tools/art-export/pictures.mjs
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const root = path.resolve(import.meta.dirname, '../..');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const edge = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe'].find(existsSync);
const profile = mkdtempSync(path.join(os.tmpdir(), 'art-'));
const browser = spawn(edge, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--allow-file-access-from-files', 'about:blank'], { stdio: 'ignore' });
try {
  const portFile = path.join(profile, 'DevToolsActivePort');
  for (let i = 0; i < 100 && !existsSync(portFile); i++) await sleep(100);
  const port = readFileSync(portFile, 'utf8').split('\n')[0];
  await sleep(300);
  const target = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === 'page');
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((ok, no) => ((ws.onopen = ok), (ws.onerror = no)));
  let id = 0;
  const waiting = new Map();
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    waiting.get(m.id)?.(m);
  };
  const send = (method, params = {}) => new Promise((ok) => (waiting.set(++id, ok), ws.send(JSON.stringify({ id, method, params }))));
  const js = async (expression) => {
    const r = (await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })).result;
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description);
    return r.result.value;
  };
  await send('Page.navigate', { url: pathToFileURL(path.join(import.meta.dirname, 'pictures.html')).href });
  for (let i = 0; i < 150 && !(await js('window.ready === true')); i++) await sleep(100);
  const save = async (file, call) => writeFileSync(path.join(root, file), Buffer.from((await js(call)).split(',')[1], 'base64'));
  for (const scheme of ['night', 'light']) {
    await save(`assets/images/onboarding/tree-first-${scheme}.png`, `tree('${scheme}', 1, 130, 0.72, 270)`);
    await save(`assets/images/onboarding/tree-grown-${scheme}.png`, `tree('${scheme}', 200, 230, 0.44, 60)`);
  }
  await save('modules/prayer-overlay/android/src/main/res/drawable-nodpi/widget_preview_branch.png', 'preview()');
  ws.close();
} finally {
  browser.kill();
}
