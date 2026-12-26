/** The lock screen shows the next prayer only: no tree on either phone (owner, 2026-12-25). */
declare const __dirname: string;
const { readFileSync } = require('fs') as { readFileSync: (path: string, enc: 'utf8') => string };
const read = (f: string) => readFileSync(`${__dirname}/../${f}`, 'utf8');
const res = 'modules/prayer-overlay/android/src/main';

test('Android offers no tree on the lock screen', () => {
  expect(read(`${res}/res/xml/widget_mytree_info.xml`)).toContain('widgetCategory="home_screen"');
  const manifest = read(`${res}/AndroidManifest.xml`);
  expect(manifest).toContain('LockLineWidget');
  expect(manifest).not.toContain('LockTreeWidget');
});

test('iPhone offers only the next prayer on the lock screen', () => {
  type Widget = { name: string; ios: { supportedFamilies: string[] } };
  const plugins = JSON.parse(read('app.json')).expo.plugins as [string, { widgets?: Widget[] }][];
  const widgets = plugins.find((p) => Array.isArray(p) && p[1]?.widgets)![1].widgets!;
  expect(widgets.filter((w) => w.ios.supportedFamilies.some((s) => s.startsWith('accessory'))).map((w) => w.name)).toEqual(['Lantern']);
});
