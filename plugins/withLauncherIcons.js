/**
 * Launcher entries (D127, D135): the icon follows the app's appearance (dark / light) and the label follows the app's
 * language («Shajarat al-Iman» / «شجرة الإيمان»). Android cannot switch an app's icon or label at run time, so the
 * launcher entry moves from MainActivity to four <activity-alias> entries — Dark, Light, DarkAr, LightAr — of which the
 * native module enables exactly one (`setLauncherIcon(light, arabic)`). Only .MainActivityDark is enabled at install
 * (the app starts in English, night). Both adaptive icons carry the monochrome layer, so Android's themed icons always
 * show the monochrome mark. Resources for the light icon come from assets/images/*-light.png.
 * android/ is generated: change this file, not android/.
 */
const { withAndroidManifest, withDangerousMod } = require('expo/config-plugins');
const fs = require('fs');
const path = require('path');

const ADAPTIVE = (n) => `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
  <background android:drawable="@drawable/ic_launcher_background_light"/>
  <foreground android:drawable="@drawable/ic_launcher_foreground_light"/>
  <monochrome android:drawable="@mipmap/ic_launcher_monochrome"/>
</adaptive-icon>
`;

function patchManifest(manifest) {
  const app = manifest.manifest.application[0];
  const main = (app.activity || []).find((a) => a.$['android:name'] === '.MainActivity');
  if (!main) throw new Error('withLauncherIcons: MainActivity not found');
  const OURS = ['.MainActivityDark', '.MainActivityLight', '.MainActivityDarkAr', '.MainActivityLightAr'];
  // Idempotent: our aliases are rebuilt each time (older builds had two).
  const aliases = (app['activity-alias'] || []).filter((a) => !OURS.includes(a.$['android:name']));
  // The launcher entry leaves MainActivity (its deep-link filter stays).
  main['intent-filter'] = (main['intent-filter'] || []).filter(
    (f) => !(f.category || []).some((c) => c.$['android:name'] === 'android.intent.category.LAUNCHER'),
  );
  const alias = (name, icon, round, label, enabled) => ({
    $: { 'android:name': name, 'android:enabled': String(enabled), 'android:exported': 'true', 'android:icon': icon, 'android:roundIcon': round, 'android:targetActivity': '.MainActivity', 'android:label': label },
    'intent-filter': [{ action: [{ $: { 'android:name': 'android.intent.action.MAIN' } }], category: [{ $: { 'android:name': 'android.intent.category.LAUNCHER' } }] }],
  });
  app['activity-alias'] = [
    ...aliases,
    alias('.MainActivityDark', '@mipmap/ic_launcher', '@mipmap/ic_launcher_round', '@string/app_name_en', true),
    alias('.MainActivityLight', '@mipmap/ic_launcher_light', '@mipmap/ic_launcher_light_round', '@string/app_name_en', false),
    alias('.MainActivityDarkAr', '@mipmap/ic_launcher', '@mipmap/ic_launcher_round', '@string/app_name_ar', false),
    alias('.MainActivityLightAr', '@mipmap/ic_launcher_light', '@mipmap/ic_launcher_light_round', '@string/app_name_ar', false),
  ];
  return manifest;
}

module.exports = function withLauncherIcons(config) {
  config = withAndroidManifest(config, (cfg) => {
    cfg.modResults = patchManifest(cfg.modResults);
    return cfg;
  });
  return withDangerousMod(config, [
    'android',
    async (cfg) => {
      const root = cfg.modRequest.projectRoot;
      const res = path.join(cfg.modRequest.platformProjectRoot, 'app', 'src', 'main', 'res');
      const img = (n) => path.join(root, 'assets', 'images', n);
      const put = (dir, name, src) => {
        fs.mkdirSync(path.join(res, dir), { recursive: true });
        fs.copyFileSync(src, path.join(res, dir, name));
      };
      put('drawable-xxxhdpi', 'ic_launcher_foreground_light.png', img('android-icon-foreground-light.png'));
      put('drawable-xxxhdpi', 'ic_launcher_background_light.png', img('android-icon-background-light.png'));
      put('mipmap-xxxhdpi', 'ic_launcher_light.png', img('launcher-light-192.png'));
      put('mipmap-xxxhdpi', 'ic_launcher_light_round.png', img('launcher-light-192.png'));
      fs.mkdirSync(path.join(res, 'mipmap-anydpi-v26'), { recursive: true });
      fs.writeFileSync(path.join(res, 'mipmap-anydpi-v26', 'ic_launcher_light.xml'), ADAPTIVE());
      fs.writeFileSync(path.join(res, 'mipmap-anydpi-v26', 'ic_launcher_light_round.xml'), ADAPTIVE());
      // The two launcher labels (D135), and the app's own name for an Arabic phone (Settings → Apps, recents).
      fs.mkdirSync(path.join(res, 'values'), { recursive: true });
      fs.writeFileSync(
        path.join(res, 'values', 'launcher_names.xml'),
        `<?xml version="1.0" encoding="utf-8"?>
<resources>
  <string name="app_name_en" translatable="false">Shajarat al-Iman</string>
  <string name="app_name_ar" translatable="false">شجرة الإيمان</string>
</resources>
`,
      );
      fs.mkdirSync(path.join(res, 'values-ar'), { recursive: true });
      fs.writeFileSync(
        path.join(res, 'values-ar', 'app_name.xml'),
        `<?xml version="1.0" encoding="utf-8"?>
<resources>
  <string name="app_name">شجرة الإيمان</string>
</resources>
`,
      );
      return cfg;
    },
  ]);
};
module.exports.patchManifest = patchManifest;
