/**
 * The window background shown between the native splash and the first React paint (D127): light paper by default
 * (app.json `backgroundColor`), the night colour when the phone is in dark mode (values-night). The splash colour and logo
 * have their own dark variant in the expo-splash-screen plugin config. Nothing here can follow the app's own appearance
 * setting (it is not readable that early); it follows the phone.
 */
const { withAndroidColorsNight, AndroidConfig } = require('expo/config-plugins');

module.exports = function withNightBackground(config) {
  return withAndroidColorsNight(config, (cfg) => {
    cfg.modResults = AndroidConfig.Colors.assignColorValue(cfg.modResults, { name: 'activityBackground', value: '#061114' });
    return cfg;
  });
};
