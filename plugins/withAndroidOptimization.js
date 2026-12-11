const { withAppBuildGradle, withGradleProperties } = require('expo/config-plugins');

// Keep release optimization enabled when EAS regenerates the ignored android folder.
module.exports = function withAndroidOptimization(config) {
  config = withGradleProperties(config, config => {
    for (const key of ['android.enableMinifyInReleaseBuilds', 'android.enableShrinkResourcesInReleaseBuilds']) {
      config.modResults = config.modResults.filter(item => item.type !== 'property' || item.key !== key);
      config.modResults.push({ type: 'property', key, value: 'true' });
    }
    return config;
  });
  return withAppBuildGradle(config, config => {
    if (config.modResults.language !== 'groovy') throw new Error('Android optimization requires the Expo Groovy build template.');
    let contents = config.modResults.contents;
    if (!/^\s*minifyEnabled\s+.+$/m.test(contents)) {
      throw new Error('Cannot find minifyEnabled in the Android build template. Review release optimization.');
    }
    contents = contents.replace(/^(\s*)minifyEnabled\s+[^\r\n]+/gm, '$1minifyEnabled true');
    if (/^\s*shrinkResources\s+/m.test(contents)) {
      contents = contents.replace(/^(\s*)shrinkResources\s+[^\r\n]+/gm, '$1shrinkResources true');
    } else {
      contents = contents.replace(/^(\s*)minifyEnabled true/m, '$1minifyEnabled true\n$1shrinkResources true');
    }
    contents = contents.replace(/proguard-android\.txt/g, 'proguard-android-optimize.txt');
    config.modResults.contents = contents;
    return config;
  });
};
