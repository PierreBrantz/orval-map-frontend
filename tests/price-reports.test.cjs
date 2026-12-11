const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const code = ts.transpileModule(fs.readFileSync(path.join(__dirname, '../src/api/priceReports.ts'), 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText;
function setup(status = 204, data = []) {
  const requests = [], exports = {};
  new Function('require', 'exports', code)(name => name === './errors' ? require('./helpers/errors.cjs') : {
    authenticatedFetch: async (url, options) => {
      requests.push({ url, ...options });
      return { ok: status < 400, status, json: async () => data };
    },
  }, exports);
  return { ...exports, requests };
}
test('prices accept decimal comma or point without silently changing invalid input', () => {
  const { parsePrice } = setup();
  assert.equal(parsePrice(' 5,50 '), 5.5);
  assert.equal(parsePrice('0.01'), 0.01);
  assert.equal(parsePrice('999,99'), 999.99);
  for (const input of ['', '0', '-1', '1000', '5.555', '5,5.0', '5 euros', 'NaN', 'Infinity']) assert.equal(parsePrice(input), null, input);
});
test('missing, invalid and future dates never imply a current price', () => {
  const { priceDate } = setup();
  for (const value of [undefined, null, '', 'invalid', '2999-01-01']) assert.equal(priceDate(value), null);
  assert.equal(priceDate('2020-01-02T10:00:00Z'), '02/01/2020');
});
test('submission sends only the proposed price and place ID', async () => {
  const api = setup(201);
  await api.submitPriceReport(12, 5.5);
  assert.deepEqual(api.requests, [{ url: '/api/price-reports', method: 'POST', body: '{"placeId":12,"proposedPrice":5.5}' }]);
});
test('pending queue and decisions use distinct admin endpoints', async () => {
  const api = setup(200, [{ id: 9 }]);
  assert.deepEqual(await api.fetchPriceReports(), [{ id: 9 }]);
  await api.decidePriceReport(9, true);
  await api.decidePriceReport(10, false);
  assert.deepEqual(api.requests.map(r => r.url), ['/api/price-reports/pending', '/api/price-reports/9/validate', '/api/price-reports/10/reject']);
});
test('duplicate submissions and stale approvals surface conflicts', async () => {
  const api = setup(409);
  await assert.rejects(api.submitPriceReport(12, 5.5), e => e.status === 409 && e.message.includes('en attente'));
  await assert.rejects(api.decidePriceReport(9, true), e => e.status === 409 && e.message.includes('Actualisez'));
});
test('failed requests never report successful submission or approval', async () => {
  for (const status of [401, 403, 404, 500]) {
    const api = setup(status);
    await assert.rejects(api.submitPriceReport(12, 5.5), e => e.status === status);
    await assert.rejects(api.fetchPriceReports(), e => e.status === status);
    await assert.rejects(api.decidePriceReport(9, true), e => e.status === status);
  }
});
