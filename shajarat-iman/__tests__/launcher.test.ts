/** plugins/withLauncherIcons.js (D165): one launcher entry (MainActivity), the old aliases removed, idempotent. */
declare const require: (id: string) => unknown;
const { patchManifest } = require('../plugins/withLauncherIcons.js') as {
  patchManifest: (m: Manifest) => Manifest;
};

type Node = { $: Record<string, string>; 'intent-filter'?: { action?: { $: Record<string, string> }[]; category?: { $: Record<string, string> }[] }[] };
type Manifest = { manifest: { application: { activity: Node[]; 'activity-alias'?: Node[] }[] } };

const LAUNCHER = { action: [{ $: { 'android:name': 'android.intent.action.MAIN' } }], category: [{ $: { 'android:name': 'android.intent.category.LAUNCHER' } }] };
const VIEW = { action: [{ $: { 'android:name': 'android.intent.action.VIEW' } }], category: [{ $: { 'android:name': 'android.intent.category.BROWSABLE' } }] };
const alias = (name: string): Node => ({ $: { 'android:name': name, 'android:targetActivity': '.MainActivity' }, 'intent-filter': [LAUNCHER] });

/** A manifest as the alias-era plugin left it: MainActivity without the launcher filter, four aliases. */
const old = (): Manifest => ({
  manifest: {
    application: [
      {
        activity: [{ $: { 'android:name': '.MainActivity' }, 'intent-filter': [VIEW] }],
        'activity-alias': ['.MainActivityDark', '.MainActivityLight', '.MainActivityDarkAr', '.MainActivityLightAr'].map(alias),
      },
    ],
  },
});
const fresh = (): Manifest => ({ manifest: { application: [{ activity: [{ $: { 'android:name': '.MainActivity' }, 'intent-filter': [LAUNCHER, VIEW] }] }] } });

const launcherCount = (m: Manifest) =>
  (m.manifest.application[0].activity[0]['intent-filter'] ?? []).filter((f) => f.category?.some((c) => c.$['android:name'] === 'android.intent.category.LAUNCHER')).length;

describe('launcher entry', () => {
  it('removes the old aliases and makes MainActivity the launcher again, keeping its deep link', () => {
    const m = patchManifest(old());
    expect(m.manifest.application[0]['activity-alias']).toBeUndefined();
    expect(launcherCount(m)).toBe(1);
    const filters = m.manifest.application[0].activity[0]['intent-filter'] ?? [];
    expect(filters.some((f) => f.category?.[0].$['android:name'] === 'android.intent.category.BROWSABLE')).toBe(true);
  });

  it('leaves a fresh manifest with exactly one launcher filter, and is idempotent', () => {
    const twice = patchManifest(patchManifest(fresh()));
    expect(launcherCount(twice)).toBe(1);
    expect(twice.manifest.application[0]['activity-alias']).toBeUndefined();
  });
});
