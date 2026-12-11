const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
function load(file, dependencies = {}) {
  const code = ts.transpileModule(fs.readFileSync(path.join(__dirname, '../src/api', file), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText;
  const exports = {};
  new Function('require', 'exports', code)(name => dependencies[name], exports);
  return exports;
}
const definitions = load('contributionBadges.ts');
async function passport(approved, nextGoal = null) {
  const api = load('passport.ts', {
    './contributionBadges': definitions, './errors': {},
    './api': { authenticatedFetch: async () => ({ ok: true, json: async () => ({
      suggestions: { approved, pending: 200, rejected: 200 },
      badges: [{ name: 'Cartographe', unlocked: true }], nextGoal,
    }) }) },
  });
  return api.fetchPassportData('');
}
test('only approved suggestions unlock each new threshold', async () => {
  for (const { name, target } of definitions.contributionBadges) {
    assert.equal((await passport(target - 1)).badges.find(b => b.name === name).unlocked, false);
    assert.equal((await passport(target)).badges.find(b => b.name === name).unlocked, true);
  }
});
test('next goal advances and ends after all contribution tiers', async () => {
  assert.equal((await passport(5)).nextGoal.target, 10);
  assert.equal((await passport(10)).nextGoal.target, 25);
  assert.equal((await passport(100)).nextGoal, null);
  const discovery = { name: 'Explorateur', target: 5, current: 2 };
  assert.deepEqual((await passport(5, discovery)).nextGoal, discovery);
});
