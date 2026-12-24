/**
 * Puts the iPhone notification sounds (assets/ios-sounds, made by tools/make-ios-sounds.mjs) into the
 * iOS app. The expo-notifications `sounds` option is not used because it copies them into Android too,
 * which has its own, full-length recordings.
 */
const { readdirSync } = require('fs');
const { join } = require('path');
const { withXcodeProject } = require('expo/config-plugins');
const { setNotificationSounds } = require('expo-notifications/plugin/build/withNotificationsIOS');

module.exports = (config) =>
  withXcodeProject(config, (c) => {
    const sounds = readdirSync(join(c.modRequest.projectRoot, 'assets/ios-sounds')).map((f) => `assets/ios-sounds/${f}`);
    setNotificationSounds(c.modRequest.projectRoot, { sounds, project: c.modResults, projectName: c.modRequest.projectName });
    return c;
  });
