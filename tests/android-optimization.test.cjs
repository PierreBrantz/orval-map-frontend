const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, '../plugins/withAndroidOptimization.js'), 'utf8');
function apply(contents, properties = []) {
  const module = { exports: {} };
  const plugins = {
    withGradleProperties: (config, action) => ({ ...config, properties: action({ modResults: properties }).modResults }),
    withAppBuildGradle: (config, action) => ({ ...config, contents: action({ modResults: { language: 'groovy', contents } }).modResults.contents }),
  };
  new Function('require', 'module', source)(() => plugins, module);
  return module.exports({});
}
test('release optimization supports Expo templates and is idempotent', () => {
  for (const setting of ['false', 'enableMinifyInReleaseBuilds']) {
    const result = apply(`release {\n minifyEnabled ${setting}\n proguardFiles getDefaultProguardFile("proguard-android.txt"), "proguard-rules.pro"\n}`);
    assert.match(result.contents, /minifyEnabled true/);
    assert.match(result.contents, /shrinkResources true/);
    assert.match(result.contents, /proguard-android-optimize.txt/);
    assert.equal(result.properties.length, 2);
    assert.ok(result.properties.every(item => item.value === 'true'));
    assert.deepEqual(apply(result.contents, result.properties), result);
  }
});
test('unexpected templates fail visibly', () => {
  assert.throws(() => apply('android {}'), /Cannot find minifyEnabled/);
});
