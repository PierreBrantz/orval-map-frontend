const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const code = ts.transpileModule(fs.readFileSync(path.join(__dirname, '../src/components/Map.native.tsx'), 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, jsx: ts.JsxEmit.React, esModuleInterop: true },
}).outputText;

function setup(os = 'ios', pickingLocation = false) {
  let now = 1000, timerId = 0, cleanup;
  const timers = new Map(), calls = [];
  const dependencies = {
    react: {
      createElement: (type, props, ...children) => ({ type, props, children }),
      useRef: current => ({ current }),
      useEffect: effect => { cleanup = effect(); },
    },
    'react-native': { Platform: { OS: os }, StyleSheet: { absoluteFill: {} } },
    'react-native-maps': { __esModule: true, default: 'MapView', Marker: 'Marker' },
  };
  const exports = {};
  new Function('require', 'exports', 'Date', 'setTimeout', 'clearTimeout', code)(
    name => dependencies[name], exports, { now: () => now },
    callback => { timers.set(++timerId, callback); return timerId; }, id => timers.delete(id),
  );
  const place = { id: 42, lat: 50, lng: 4 };
  const tree = exports.default({ pickingLocation, places: [place], isPlaceVisited: () => false,
    onMarkerPress: value => calls.push(value.id), onMapPress: () => calls.push('close') });
  return {
    calls, marker: tree.children[0][0].props,
    mapPress: (action = 'press') => tree.props.onPress({ nativeEvent: { action }, persist() {} }),
    advance: () => { now += 1000; },
    flush: () => { const callbacks = [...timers.values()]; timers.clear(); callbacks.forEach(callback => callback()); },
    cleanup: () => cleanup(),
  };
}

test('iOS marker followed by map tap keeps the place open', () => {
  const map = setup();
  map.marker.onPress({ stopPropagation() {} });
  map.mapPress(); map.flush();
  assert.deepEqual(map.calls, [42]);
});

test('iOS location picking accepts a map tap immediately after a marker tap', () => {
  const map = setup('ios', true);
  map.marker.onPress({ stopPropagation() {} });
  map.mapPress();
  assert.deepEqual(map.calls, [42, 'close']);
  map.flush();
  assert.deepEqual(map.calls, [42, 'close']);
});

test('iOS map tap followed by native marker selection cancels closing', () => {
  const map = setup();
  map.mapPress(); map.marker.onSelect(); map.flush();
  assert.deepEqual(map.calls, [42]);
  map.advance(); map.mapPress(); map.flush();
  assert.deepEqual(map.calls, [42, 'close']);
  map.marker.onPress({ stopPropagation() {} });
  assert.deepEqual(map.calls, [42, 'close', 42]);
});

test('unmount cancels a pending map close', () => {
  const map = setup();
  map.mapPress(); map.cleanup(); map.flush();
  assert.deepEqual(map.calls, []);
});

test('Android background taps remain immediate and marker events do not close the panel', () => {
  const map = setup('android');
  map.mapPress('marker-press');
  assert.deepEqual(map.calls, []);
  map.mapPress();
  assert.deepEqual(map.calls, ['close']);
});
