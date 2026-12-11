const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
const path = require('node:path');
const code = ts.transpileModule(fs.readFileSync(path.join(__dirname, '../src/services/appVersionService.ts'), 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText;
const info = { minimumVersion: '1.1.0', latestVersion: '1.2.0', playStoreUrl: 'https://play.google.com/store/apps/details?id=com.gmail.orvalmaps' };
function setup(os, version, data = info) {
  const exports = {};
  const deps = {
    'expo-application': { nativeApplicationVersion: version },
    'react-native': { Platform: { OS: os } },
    '../config': { API_BASE_URL: 'https://example.test' },
  };
  new Function('require', 'exports', 'fetch', code)(name => deps[name], exports, async () => ({ ok: true, json: async () => data }));
  return exports;
}
test('iOS required and optional updates open the App Store', async () => {
  for (const [version, status] of [['1.0.3', 'REQUIRED_UPDATE'], ['1.1.0', 'OPTIONAL_UPDATE']]) {
    assert.deepEqual(await setup('ios', version).checkForUpdate(), { status, storeUrl: 'https://apps.apple.com/app/id6775505635' });
  }
});
test('Android keeps its Play Store destination', async () => {
  assert.deepEqual(await setup('android', '1.0.3').checkForUpdate(), { status: 'REQUIRED_UPDATE', storeUrl: info.playStoreUrl });
});
test('current and newer versions are allowed', async () => {
  for (const version of ['1.2.0', '1.10.0']) {
    assert.deepEqual(await setup('ios', version).checkForUpdate(), { status: 'UP_TO_DATE' });
  }
});
test('web and missing native version skip invalid remote configuration', async () => {
  for (const [os, version] of [['web', '1.0.0'], ['ios', null]]) {
    assert.deepEqual(await setup(os, version, {}).checkForUpdate(), { status: 'UP_TO_DATE' });
  }
});
test('invalid policy rejects rather than forcing an update', async () => {
  await assert.rejects(setup('ios', '1.0.3', {}).checkForUpdate());
});
