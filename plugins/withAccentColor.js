// Gives Android's built-in pieces (the clock picker's OK/Cancel buttons, text cursors)
// FitLog's orange instead of Android's default teal.
const { AndroidConfig, withAndroidColors, withAndroidStyles } = require('expo/config-plugins');

const ACCENT = '#ff7a3d';

module.exports = function withAccentColor(config) {
  config = withAndroidColors(config, c => {
    c.modResults = AndroidConfig.Colors.assignColorValue(c.modResults, { name: 'colorAccent', value: ACCENT });
    return c;
  });
  config = withAndroidStyles(config, c => {
    c.modResults = AndroidConfig.Styles.assignStylesValue(c.modResults, {
      add: true,
      parent: AndroidConfig.Styles.getAppThemeGroup(),
      name: 'colorAccent',
      value: '@color/colorAccent',
    });
    return c;
  });
  return config;
};
