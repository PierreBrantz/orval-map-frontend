const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');

function load(file, dependencies) {
  const exports = {};
  const code = ts.transpileModule(fs.readFileSync(path.join(__dirname, '..', file), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, jsx: ts.JsxEmit.React, esModuleInterop: true },
  }).outputText;
  new Function('require', 'exports', code)(name => {
    if (name === './errors') return require('./helpers/errors.cjs');
    assert.ok(name in dependencies, `Unexpected import ${name}`);
    return dependencies[name];
  }, exports);
  return exports;
}

test('DELETE sends the exact password, JSON headers and stored bearer token; 204 needs no response body', async () => {
  const originalFetch = global.fetch;
  let request;
  global.fetch = async (url, options) => {
    request = { url, ...options };
    return { ok: true, status: 204 };
  };
  try {
    const api = load('src/api/api.ts', {
      '@react-native-async-storage/async-storage': { getItem: async () => 'test-token' },
      '../config': { API_BASE_URL: 'https://example.test' },
    });
    const auth = load('src/api/auth.ts', { './api': api });
    await auth.deleteCurrentAccount(' secret with spaces ');
    assert.equal(request.url, 'https://example.test/api/account');
    assert.equal(request.method, 'DELETE');
    assert.equal(request.headers.Authorization, 'Bearer test-token');
    assert.equal(request.headers['Content-Type'], 'application/json');
    assert.deepEqual(JSON.parse(request.body), { password: ' secret with spaces ' });
    let sessionReset = false;
    api.setUnauthorizedHandler(async () => { sessionReset = true; });
    global.fetch = async () => ({ ok: false, status: 401 });
    await assert.rejects(auth.deleteCurrentAccount('secret'), /SESSION_EXPIRED/);
    assert.equal(sessionReset, true);
  } finally { global.fetch = originalFetch; }
});

test('empty passwords make no request; status errors use the agreed messages', async () => {
  let calls = 0, status = 400;
  const auth = load('src/api/auth.ts', { './api': {
    authenticatedFetch: async () => { calls++; return { ok: false, status }; },
  } });
  await assert.rejects(auth.deleteCurrentAccount('  '), /Veuillez saisir votre mot de passe/);
  assert.equal(calls, 0);
  for (const [code, message] of [
    [400, 'Veuillez saisir votre mot de passe.'], [401, 'SESSION_EXPIRED'],
    [403, 'Le mot de passe est incorrect.'], [500, 'Impossible de supprimer le compte pour le moment.'],
  ]) {
    status = code;
    await assert.rejects(auth.deleteCurrentAccount('secret'), error => error.message === message);
  }
});

test('successful local cleanup clears user state and resets navigation to required login', async () => {
  const states = [];
  let index = 0, removed, fail = true;
  const react = {
    createContext: () => ({ Provider: 'Provider' }),
    createElement: (_, props) => props.value,
    useState: initial => {
      const i = index++;
      if (!(i in states)) states[i] = initial;
      return [states[i], value => { states[i] = typeof value === 'function' ? value(states[i]) : value; }];
    },
    useRef: value => ({ current: value }),
    useEffect: () => {},
  };
  const { AuthProvider } = load('src/context/AuthContext.tsx', {
    react,
    '@react-native-async-storage/async-storage': {
      multiRemove: async keys => { if (fail) throw new Error('Storage unavailable'); removed = keys; },
    },
    'jwt-decode': {}, '../api/api': {}, '../api/passport': {}, '../config': {},
    '../api/session': { clearSession: async () => {} },
  });
  const render = () => { index = 0; return AuthProvider({ children: null }); };
  let context = render();
  await assert.rejects(context.finishAccountDeletion(), /Storage unavailable/);
  assert.equal(render().navigationVersion, 0);
  fail = false;
  await context.finishAccountDeletion();
  context = render();
  assert.deepEqual(removed, ['jwtToken', 'orval_places_cache_v1', 'orval_places_cache_v2']);
  assert.equal(context.user, null);
  assert.equal(context.visitedPlaceIds.size, 0);
  assert.equal(context.isLoginRequired, true);
  assert.equal(context.isLoginVisible, true);
  assert.equal(context.navigationVersion, 1);
});

function settingsHarness() {
  const slots = [];
  let index = 0, alertButtons, deleteCalls = 0, cleanupCalls = 0, mode = 'success';
  const react = {
    createElement: (type, props, ...children) => ({ type, props, children }),
    useState: initial => {
      const i = index++;
      if (!(i in slots)) slots[i] = initial;
      return [slots[i], value => { slots[i] = value; }];
    },
    useRef: current => {
      const i = index++;
      if (!(i in slots)) slots[i] = { current };
      return slots[i];
    },
    useEffect: () => {},
  };
  const native = Object.fromEntries(['View', 'Text', 'ScrollView', 'TouchableOpacity', 'ActivityIndicator', 'TextInput', 'KeyboardAvoidingView', 'Modal'].map(x => [x, x]));
  Object.assign(native, { StyleSheet: { create: x => x }, Platform: { OS: 'ios' }, Keyboard: { dismiss() {} }, Alert: { alert: (_, __, buttons) => { alertButtons = buttons; } } });
  const screen = load('src/screens/SettingsScreen.tsx', {
    react, 'react-native': native, 'react-native-safe-area-context': { SafeAreaView: 'SafeAreaView' },
    '@expo/vector-icons': { Ionicons: 'Ionicons' }, 'expo-application': {}, 'expo-constants': {},
    '../components/LanguageSelector': {}, '../config': {},
    '../context/LanguageContext': { useLanguage: () => ({ t: x => x, errorMessage: e => e.message }) },
    '../context/AuthContext': { useAuth: () => ({ isGuest: false, finishAccountDeletion: async () => {
      cleanupCalls++;
      if (mode === 'storage') throw new Error('Storage unavailable');
    } }) },
    '../api/auth': { deleteCurrentAccount: async () => { deleteCalls++; if (mode === 'password') throw new Error('Le mot de passe est incorrect.'); } },
  }).default;
  const render = () => {
    index = 0;
    const nodes = [];
    function visit(node) {
      if (Array.isArray(node)) return node.forEach(visit);
      if (!node || typeof node !== 'object') return;
      nodes.push(node); node.children?.forEach(visit);
    }
    visit(screen()); return nodes;
  };
  const button = (nodes, text) => nodes.find(n => n.type === 'TouchableOpacity' && n.children.some(c => c?.type === 'Text' && c.children.includes(text)));
  button(render(), 'Supprimer mon compte').props.onPress();
  alertButtons.find(b => b.style === 'destructive').onPress();
  return { render, button, setMode: value => { mode = value; }, counts: () => [deleteCalls, cleanupCalls] };
}

test('iOS deletion uses an inline form and errors; keyboard Done does not delete the account', async () => {
  const h = settingsHarness();
  let nodes = h.render();
  assert.equal(nodes.some(n => n.type === 'Modal'), false);
  nodes.find(n => n.type === 'TextInput').props.onSubmitEditing();
  assert.deepEqual(h.counts(), [0, 0]);
  await h.button(nodes, 'Supprimer définitivement le compte ?').props.onPress();
  assert.deepEqual(h.counts(), [0, 0]);
  assert.ok(h.render().some(n => n.props?.accessibilityRole === 'alert'));
  h.render().find(n => n.type === 'TextInput').props.onChangeText('secret');
  h.setMode('password');
  await h.button(h.render(), 'Supprimer définitivement le compte ?').props.onPress();
  assert.deepEqual(h.counts(), [1, 0]);
  nodes = h.render();
  assert.ok(nodes.some(n => n.children.includes('Le mot de passe est incorrect.')));
  assert.equal(nodes.find(n => n.type === 'TextInput').props.value, '');
});

test('iOS retries cleanup after deletion without submitting a second DELETE', async () => {
  const h = settingsHarness();
  h.render().find(n => n.type === 'TextInput').props.onChangeText('secret');
  h.setMode('storage');
  await h.button(h.render(), 'Supprimer définitivement le compte ?').props.onPress();
  assert.deepEqual(h.counts(), [1, 1]);
  assert.equal(h.render().some(n => n.type === 'TextInput'), false);
  h.setMode('success');
  await h.button(h.render(), 'Réessayer').props.onPress();
  assert.deepEqual(h.counts(), [1, 2]);
});
