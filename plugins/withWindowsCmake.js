// On Windows, the CMake that Android uses by default (3.22.1) comes with an old "ninja"
// that can't handle file paths longer than 260 characters, and the native build fails.
// If a newer CMake (which supports long paths) is installed in the Android SDK, point
// the build at it by writing cmake.dir into android/local.properties.
const fs = require('fs');
const path = require('path');
const { withDangerousMod } = require('expo/config-plugins');

const CMAKE_VERSION = '3.31.6';

module.exports = function withWindowsCmake(config) {
  return withDangerousMod(config, [
    'android',
    async cfg => {
      if (process.platform !== 'win32') return cfg;
      const sdk = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT;
      if (!sdk) return cfg;
      const cmakeDir = path.join(sdk, 'cmake', CMAKE_VERSION);
      if (!fs.existsSync(cmakeDir)) return cfg;

      const file = path.join(cfg.modRequest.platformProjectRoot, 'local.properties');
      const lines = fs.existsSync(file) ? fs.readFileSync(file, 'utf8').split(/\r?\n/).filter(l => l && !l.startsWith('cmake.dir=')) : [];
      // .properties files need ":" and "\" escaped.
      lines.push(`cmake.dir=${cmakeDir.replace(/\\/g, '\\\\').replace(/:/g, '\\:')}`);
      fs.writeFileSync(file, lines.join('\n') + '\n');
      return cfg;
    },
  ]);
};
