/**
 * Launcher entry (D165, supersedes the run-time switching of D127/D135): ONE launcher entry, MainActivity, whose icon
 * and label Android picks from the PHONE's settings, never from the app's:
 *  - icon: the dark adaptive icon by default, the light one under `mipmap-notnight-anydpi-v26` (phone in light mode);
 *  - label: `@string/app_name` = «Shajarat al-Iman», `values-ar` = «شجرة الإيمان» (phone in Arabic).
 * Switching activity-aliases at run time closed the app, so the app no longer touches its launcher entry. The old
 * aliases are removed (idempotent). Both adaptive icons carry the monochrome layer (themed icons).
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

const LAUNCHER_FILTER = {
  action: [{ $: { 'android:name': 'android.intent.action.MAIN' } }],
  category: [{ $: { 'android:name': 'android.intent.category.LAUNCHER' } }],
};
const isLauncher = (f) => (f.category || []).some((c) => c.$['android:name'] === 'android.intent.category.LAUNCHER');

function patchManifest(manifest) {
  const app = manifest.manifest.application[0];
  const main = (app.activity || []).find((a) => a.$['android:name'] === '.MainActivity');
  if (!main) throw new Error('withLauncherIcons: MainActivity not found');
  const OLD = ['.MainActivityDark', '.MainActivityLight', '.MainActivityDarkAr', '.MainActivityLightAr'];
  const aliases = (app['activity-alias'] || []).filter((a) => !OLD.includes(a.$['android:name']));
  if (aliases.length) app['activity-alias'] = aliases;
  else delete app['activity-alias'];
  // The launcher entry is MainActivity again (its deep-link filter stays).
  const filters = main['intent-filter'] || [];
  if (!filters.some(isLauncher)) main['intent-filter'] = [LAUNCHER_FILTER, ...filters];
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
      // The light icon is the launcher icon whenever the phone is not in dark mode.
      fs.mkdirSync(path.join(res, 'mipmap-notnight-anydpi-v26'), { recursive: true });
      fs.writeFileSync(path.join(res, 'mipmap-notnight-anydpi-v26', 'ic_launcher.xml'), ADAPTIVE());
      fs.writeFileSync(path.join(res, 'mipmap-notnight-anydpi-v26', 'ic_launcher_round.xml'), ADAPTIVE());
      // Leftovers of the alias entries.
      for (const f of [
        ['mipmap-xxxhdpi', 'ic_launcher_light.png'],
        ['mipmap-xxxhdpi', 'ic_launcher_light_round.png'],
        ['mipmap-anydpi-v26', 'ic_launcher_light.xml'],
        ['mipmap-anydpi-v26', 'ic_launcher_light_round.xml'],
        ['values', 'launcher_names.xml'],
      ]) {
        fs.rmSync(path.join(res, ...f), { force: true });
      }
      // The app's name on an Arabic phone (launcher, Settings → Apps, recents).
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
