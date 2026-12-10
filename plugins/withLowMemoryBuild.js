// Kyle's laptop has 8 GB of memory. By default the native (C++) part of the Android build
// compiles ~10 files at once, which uses all the memory and freezes the laptop.
// This limits every native library to a few compile jobs at a time (CMake "job pools").
// Set FITLOG_NATIVE_JOBS to change the number (default 2).
const { withProjectBuildGradle } = require('expo/config-plugins');

const MARK = '// fitlog: limit native compile jobs';

const SNIPPET = `
${MARK}
def fitlogNativeJobs = (System.getenv('FITLOG_NATIVE_JOBS') ?: '2')
subprojects { p ->
    ['com.android.library', 'com.android.application'].each { id ->
        p.plugins.withId(id) {
            p.android.defaultConfig.externalNativeBuild.cmake.arguments(
                "-DCMAKE_JOB_POOLS=fitlog=\${fitlogNativeJobs}",
                '-DCMAKE_JOB_POOL_COMPILE=fitlog',
                '-DCMAKE_JOB_POOL_LINK=fitlog',
            )
        }
    }
}
`;

module.exports = function withLowMemoryBuild(config) {
  return withProjectBuildGradle(config, cfg => {
    if (!cfg.modResults.contents.includes(MARK)) {
      cfg.modResults.contents += SNIPPET;
    }
    return cfg;
  });
};
