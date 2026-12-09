/**
 * Release builds are signed with the Play upload key (M7 part 2, D99), read from Gradle properties
 * kept OUTSIDE the project (%USERPROFILE%\.gradle\gradle.properties):
 *   SHAJARAT_UPLOAD_STORE_FILE, SHAJARAT_UPLOAD_STORE_PASSWORD, SHAJARAT_UPLOAD_KEY_ALIAS, SHAJARAT_UPLOAD_KEY_PASSWORD
 * Without them the release build stays on the debug key (Expo's default), so nobody's build breaks.
 * android/ is generated: this plugin is the only place the signing is written.
 */
const { withAppBuildGradle } = require('expo/config-plugins');

const MARK = '// @shajarat-release-signing';
const HAS = "project.hasProperty('SHAJARAT_UPLOAD_STORE_FILE')";

const RELEASE_CONFIG = `
        ${MARK} (plugins/withReleaseSigning.js)
        if (${HAS}) {
            release {
                storeFile file(SHAJARAT_UPLOAD_STORE_FILE)
                storePassword SHAJARAT_UPLOAD_STORE_PASSWORD
                keyAlias SHAJARAT_UPLOAD_KEY_ALIAS
                keyPassword SHAJARAT_UPLOAD_KEY_PASSWORD
            }
        }`;

function apply(src) {
  if (src.includes(MARK)) return src;
  const sc = 'signingConfigs {';
  if (!src.includes(sc)) throw new Error('withReleaseSigning: signingConfigs block not found');
  let out = src.replace(sc, sc + RELEASE_CONFIG);
  // The release build type: the signingConfig line right after its "Caution!" comment.
  const re = /(release \{\s*\n(?:\s*\/\/[^\n]*\n)*\s*)signingConfig signingConfigs\.debug/;
  if (!re.test(out)) throw new Error('withReleaseSigning: release signingConfig not found');
  out = out.replace(re, `$1signingConfig ${HAS} ? signingConfigs.release : signingConfigs.debug`);
  return out;
}

module.exports = function withReleaseSigning(config) {
  return withAppBuildGradle(config, (cfg) => {
    cfg.modResults.contents = apply(cfg.modResults.contents);
    return cfg;
  });
};
module.exports.apply = apply;
