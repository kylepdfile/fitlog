// Signs Android release builds with FitLog's own upload key.
// The key and its password live outside this project (in ~/.gradle/gradle.properties),
// so they never end up on GitHub. Without them, release builds fall back to the debug key.
const { withAppBuildGradle } = require('expo/config-plugins');

const RELEASE_CONFIG = `
        release {
            if (project.hasProperty('FITLOG_UPLOAD_STORE_FILE')) {
                storeFile file(FITLOG_UPLOAD_STORE_FILE)
                storePassword FITLOG_UPLOAD_STORE_PASSWORD
                keyAlias FITLOG_UPLOAD_KEY_ALIAS
                keyPassword FITLOG_UPLOAD_KEY_PASSWORD
            }
        }`;

module.exports = function withReleaseSigning(config) {
  return withAppBuildGradle(config, cfg => {
    let src = cfg.modResults.contents;
    if (!src.includes('FITLOG_UPLOAD_STORE_FILE')) {
      // Add a "release" signing config next to the debug one.
      src = src.replace(/(signingConfigs\s*\{\s*debug\s*\{[^}]*\})/, `$1${RELEASE_CONFIG}`);
      // Use it for release builds when the key is available.
      src = src.replace(
        /(release\s*\{\s*(?:\/\/[^\n]*\n\s*)*)signingConfig signingConfigs\.debug/,
        `$1signingConfig project.hasProperty('FITLOG_UPLOAD_STORE_FILE') ? signingConfigs.release : signingConfigs.debug`,
      );
    }
    cfg.modResults.contents = src;
    return cfg;
  });
};
