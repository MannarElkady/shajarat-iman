/**
 * The widget drawing function runs in the widget extension from its own source text, so anything it takes from
 * outside itself fails only on the phone. Here its compiled text is run with nothing but the widget globals.
 */
import { iosLive, iosTimeline, IOS_WIDGETS, type Node } from '@/features/widgets/iosModel';
import type { WidgetData } from '@/features/widgets/widgetData';

// The app's types do not include Node's.
declare const __dirname: string;
const { readFileSync } = require('fs');
const { join } = require('path');
const { transformSync } = require('@babel/core');

/** The names the widget runtime gives: the SwiftUI views and modifiers this file imports, and JSX. */
function load(): (props: unknown, env: unknown) => unknown {
  const file = join(__dirname, '../src/features/widgets/iosLayouts.tsx');
  const source = readFileSync(file, 'utf8');
  const { code } = transformSync(source, { filename: file, babelrc: false, configFile: false, presets: ['babel-preset-expo'], caller: { name: 'metro', bundler: 'metro', platform: 'ios' } });
  const text = code.match(/var draw=`([\s\S]*?)`;/)[1];
  const names = [...source.matchAll(/import \{([^}]*)\} from '@expo\/ui\/swift-ui(?:\/modifiers)?'/g)].flatMap((m: string[]) => m[1].split(',').map((n: string) => n.trim()).filter(Boolean));
  const jsx = (type: unknown, props: unknown) => ({ type, props });
  const stubs = names.map((n) => (n === 'shapes' ? { capsule: () => 'capsule' } : /^[A-Z]/.test(n) ? n : (...args: unknown[]) => [n, ...args]));
  // The template's text is a JavaScript string body: undo its escapes as the engine would.
  const body = new Function(`return \`${text}\``)() as string;
  return new Function('_jsx', '_jsxs', ...names, `return (${body})`)(jsx, jsx, ...stubs);
}

/** As the sink does, with a file name in place of each picture. */
const drawn = (n: Node): any => (n.t === 'img' ? { ...n, src: 'w.png', w: n.w ?? 10, h: n.h ?? 10 } : 'ch' in n ? { ...n, ch: n.ch.map(drawn) } : n);

const at = new Date('2026-12-23T13:00:00').getTime();
const data: WidgetData = {
  rtl: true,
  digits: '0123456789',
  labels: { after: 'after', open: 'open', stale: 'stale', target: '%DONE%/%TOTAL%', next: 'next', left: ['0', '1', '2', '3', '4', '5'], until: { min: ['m1', 'm2', 'm%N%', 'M%N%'], over: ['h1', 'h2', 'h%N%', 'H%N%'] } },
  days: [
    {
      date: '2026-12-23',
      header: 'today',
      prayers: ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'].map((p, i) => ({
        key: `2026-12-23|${p}`, name: p, time: p, atMs: at + (i - 2) * 3_600_000, endMs: at + (i - 1) * 3_600_000, state: '' as const, awake: true, revCounts: false, tracked: true,
      })),
    },
  ],
};

test('every widget entry and the Live Activity can be drawn by the compiled function', () => {
  const draw = load();
  for (const name of IOS_WIDGETS) {
    for (const e of iosTimeline(name, data, at - 60_000)) {
      const props = { dir: 'file:///w/', bg: e.bg ? 'bg.png' : null, sys: drawn(e.sys), lock: e.lock ? drawn(e.lock) : undefined };
      for (const widgetFamily of ['systemMedium', 'accessoryRectangular']) {
        for (const colorScheme of ['light', 'dark']) expect(draw(props, { widgetFamily, colorScheme })).toBeTruthy();
      }
    }
  }
  const live = iosLive(data, at)!;
  const activity = draw({ dir: 'file:///w/', banner: drawn(live.banner), mark: drawn(live.mark), time: drawn(live.time) }, {});
  expect(Object.keys(activity as object)).toEqual(expect.arrayContaining(['banner', 'compactLeading', 'compactTrailing', 'minimal']));
});
