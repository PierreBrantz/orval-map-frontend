const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
const path = require('node:path');
const code = ts.transpileModule(fs.readFileSync(path.join(__dirname, '../src/components/PhotoSharePreview.tsx'), 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.React, esModuleInterop: true },
}).outputText;
function setup({ ready = true, available = true, fail = false, page = '' } = {}) {
  let index = 0;
  const states = [false, ready, ready, 1, false], calls = [], alerts = [];
  const deps = {
    react: { createElement: (type, props, ...children) => ({ type, props, children }), useState: () => [states[index++], () => {}], useRef: current => ({ current }) },
    'react-native': { View: 'View', Text: 'Text', Image: 'Image', TouchableOpacity: 'Button', ActivityIndicator: 'Spinner', StyleSheet: { create: x => x }, Alert: { alert: (...args) => alerts.push(args) }, Linking: { openURL: async url => calls.push(url) } },
    'react-native-view-shot': { captureRef: async () => { calls.push('capture'); return 'file:///decorated.jpg'; }, releaseCapture: uri => calls.push(['release', uri]) },
    'expo-sharing': { isAvailableAsync: async () => available, shareAsync: async uri => { calls.push(['share', uri]); if (fail) throw Error('unavailable'); } },
    '../context/LanguageContext': { useLanguage: () => ({ t: x => x }) },
    '../config': { FACEBOOK_PAGE_URL: page }, '../../assets/icon.png': 1,
  };
  const exports = {};
  new Function('require', 'exports', code)(name => deps[name], exports);
  const tree = exports.default({ uri: 'file:///original.jpg', name: 'Test bar' });
  const button = tree.children.at(-1);
  return { calls, alerts, button, share: async () => {
    button.props.onPress();
    await alerts[0][2].find(action => action.text === 'Partager la photo').onPress();
  } };
}
test('shares a decorated copy, then releases only that copy', async () => {
  const ui = setup(); await ui.share();
  assert.deepEqual(ui.calls, ['capture', ['share', 'file:///decorated.jpg'], ['release', 'file:///decorated.jpg']]);
});
test('waits for images and handles unavailable sharing without exporting', async () => {
  assert.equal(setup({ ready: false }).button.props.disabled, true);
  const ui = setup({ available: false }); await ui.share();
  assert.deepEqual(ui.calls, []);
  assert.equal(ui.alerts.at(-1)[0], 'Erreur');
});
test('failed sharing releases the temporary photo and shows an error', async () => {
  const ui = setup({ fail: true }); await ui.share();
  assert.deepEqual(ui.calls.at(-1), ['release', 'file:///decorated.jpg']);
  assert.equal(ui.alerts.at(-1)[0], 'Erreur');
});
