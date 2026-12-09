/** plugins/withLauncherIcons.js (D127, D135): four launcher entries, exactly one enabled at install, idempotent. */
declare const require: (id: string) => unknown;
const { patchManifest } = require('../plugins/withLauncherIcons.js') as {
  patchManifest: (m: Manifest) => Manifest;
};

type Node = { $: Record<string, string>; 'intent-filter'?: { action?: { $: Record<string, string> }[]; category?: { $: Record<string, string> }[] }[] };
type Manifest = { manifest: { application: { activity: Node[]; 'activity-alias'?: Node[] }[] } };

const fresh = (): Manifest => ({
  manifest: {
    application: [
      {
        activity: [
          {
            $: { 'android:name': '.MainActivity' },
            'intent-filter': [
              { action: [{ $: { 'android:name': 'android.intent.action.MAIN' } }], category: [{ $: { 'android:name': 'android.intent.category.LAUNCHER' } }] },
              { action: [{ $: { 'android:name': 'android.intent.action.VIEW' } }], category: [{ $: { 'android:name': 'android.intent.category.BROWSABLE' } }] },
            ],
          },
        ],
      },
    ],
  },
});

describe('launcher entries', () => {
  it('moves the launcher to four aliases, only the English dark one enabled', () => {
    const app = patchManifest(fresh()).manifest.application[0];
    const aliases = app['activity-alias'] ?? [];
    expect(aliases.map((a) => a.$['android:name'])).toEqual(['.MainActivityDark', '.MainActivityLight', '.MainActivityDarkAr', '.MainActivityLightAr']);
    expect(aliases.filter((a) => a.$['android:enabled'] === 'true').map((a) => a.$['android:name'])).toEqual(['.MainActivityDark']);
    expect(aliases.map((a) => a.$['android:label'])).toEqual(['@string/app_name_en', '@string/app_name_en', '@string/app_name_ar', '@string/app_name_ar']);
    // MainActivity keeps its deep-link filter but is no longer a launcher entry.
    const filters = app.activity[0]['intent-filter'] ?? [];
    expect(filters).toHaveLength(1);
    expect(filters[0].category?.[0].$['android:name']).toBe('android.intent.category.BROWSABLE');
  });

  it('is idempotent (a second prebuild does not duplicate the aliases)', () => {
    const once = patchManifest(fresh());
    const twice = patchManifest(once);
    expect(twice.manifest.application[0]['activity-alias']).toHaveLength(4);
  });
});
