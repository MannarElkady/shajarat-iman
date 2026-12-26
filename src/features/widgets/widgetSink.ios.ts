/**
 * The iPhone widgets and Live Activity: paint the pictures the timeline needs, hand WidgetKit the timeline, and
 * show or end the next-prayer activity. One run at a time; a newer push replaces one still waiting.
 */
import { Directory } from 'expo-file-system';
import { widgetsDirectory } from 'expo-widgets';

import { getCardPrefs } from '@/features/prayer/cardPrefsRepo';
import { getLiveNext } from '@/notifications/liveNext';

import { fileName, painted, saveSizes, themed } from './iosArt';
import { nextPrayerActivity, widgets, type Drawn } from './iosLayouts';
import { IOS_WIDGETS, iosLive, iosTimeline, type Art, type Node } from './iosModel';
import type { WidgetData } from './widgetData';

export const widgetsAvailable = () => true;

let waiting: { data: WidgetData; live: () => WidgetData } | null = null;
let running = false;

/** `lock` is the same data in the phone's language, for the Live Activity. */
export function sendWidgets(data: WidgetData, lock = () => data) {
  waiting = { data, live: lock };
  if (running) return;
  running = true;
  void (async () => {
    try {
      while (waiting) {
        const next = waiting;
        waiting = null;
        await push(next.data, next.live);
      }
    } catch (e) {
      console.warn('widgets', e);
    } finally {
      running = false;
    }
  })();
}

/** Paints a picture (and its light twin) and returns the file name or names. */
async function source(art: Art, used: Set<string>) {
  const looks = themed(art) ? [false, true] : [false];
  const files = [];
  let size = { w: 0, h: 0 };
  for (const light of looks) {
    size = await painted(art, light);
    const name = fileName(art, light);
    used.add(name);
    files.push(name);
  }
  return { src: files.length > 1 ? files : files[0], ...size };
}

async function drawn(node: Node, used: Set<string>): Promise<Drawn> {
  if (node.t === 'img') {
    const { art, ...rest } = node;
    const s = await source(art, used);
    return { ...rest, src: s.src, w: node.w ?? s.w, h: node.h ?? s.h };
  }
  if (node.t === 'row' || node.t === 'col' || node.t === 'stack') {
    const ch = [];
    for (const c of node.ch) ch.push(await drawn(c, used));
    return { ...node, ch };
  }
  return node;
}

const dir = () => (widgetsDirectory.endsWith('/') ? widgetsDirectory : `${widgetsDirectory}/`);

async function push(data: WidgetData, lock: () => WidgetData, now = Date.now()) {
  const used = new Set<string>();
  for (const name of IOS_WIDGETS) {
    const entries = [];
    for (const e of iosTimeline(name, data, now)) {
      entries.push({
        date: new Date(e.atMs),
        props: {
          dir: dir(),
          bg: e.bg ? (await source(e.bg, used)).src : null,
          sys: await drawn(e.sys, used),
          ...(e.lock ? { lock: await drawn(e.lock, used) } : {}),
        },
      });
    }
    widgets[name].updateTimeline(entries);
  }
  await live(lock(), now, used);
  saveSizes(used);
  // Pictures no widget shows any more.
  for (const f of new Directory(widgetsDirectory).list()) {
    if (/^w\d+-.*\.png$/.test(f.name) && !used.has(f.name)) f.delete();
  }
}

/** Apple lets an activity start only while the app is open, and ends it after some hours. */
async function live(data: WidgetData, now: number, used: Set<string>) {
  try {
    const running = nextPrayerActivity.getInstances();
    const found = getLiveNext() ? iosLive(data, now) : null;
    // Same window and prayers as Android. An iPhone can only start it while the app is open.
    const { live: choice } = getCardPrefs();
    const next = found && found.toMs - now <= choice.leadMin * 60_000 && choice.prayers.includes(found.prayer) ? found : null;
    if (!next) {
      await Promise.all(running.map((a) => a.end('immediate')));
      return;
    }
    const props = { dir: dir(), banner: await drawn(next.banner, used), mark: await drawn(next.mark, used), time: await drawn(next.time, used) };
    const stale = new Date(next.toMs);
    if (running.length) await running[0].update(props, stale);
    else nextPrayerActivity.start(props, undefined, stale);
  } catch (e) {
    // Live Activities switched off in iPhone Settings, an older iOS, or started from the background.
    console.warn('live activity', e);
  }
}
