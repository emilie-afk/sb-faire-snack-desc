// App-level read-only API tests (synthetic values only).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fn, { readonlyHandler as handler, config } from '../netlify/functions/readonly-api.mjs';

const TOKEN = 'synthetic-readonly-token-aaaaaaaaaaaaaaaaaaaa';
const env = { READONLY_API_ENABLED: 'true', READONLY_API_TOKEN: TOKEN, ACCESS_PASSWORD: 'synthetic-other-secret-zzzzzzzzzzzzzzzzzzzz', COMMIT_REF: 'abcdef1234567890', CONTEXT: 'production' };
const req = (p, token = TOKEN, method = 'GET') => new Request('https://example.test' + p, { method, headers: token ? { authorization: 'Bearer ' + token } : {} });

test('route is mounted on the read-only path only', () => {
  assert.deepEqual(config.path, ['/api/readonly/v1', '/api/readonly/v1/*']);
  assert.equal(typeof fn, 'function');
});

test('status dataset: metadata only, no saved records', async () => {
  const r = await handler(req('/api/readonly/v1/datasets/status'), env);
  assert.equal(r.status, 200);
  const b = await r.json();
  assert.equal(b.app, 'sb-faire-snack-desc');
  assert.deepEqual(Object.keys(b.data).sort(), ['deployment', 'history_available', 'inputs', 'produces', 'saved_records', 'saved_records_reason']);
  assert.equal(b.data.saved_records, 'unavailable');
  assert.equal(b.data_updated_at, null);
  assert.equal(b.data_updated_at_basis, 'unknown');
  assert.equal(b.data.deployment.commit_ref, 'abcdef123456');
  const meta = await (await handler(req('/api/readonly/v1'), env)).json();
  assert.equal(meta.data.saved_records, 'unavailable');
});

test('another secret of this app is not a read-only credential, and writes are refused', async () => {
  assert.equal((await handler(req('/api/readonly/v1/datasets/status', env.ACCESS_PASSWORD), env)).status, 401);
  assert.equal((await handler(req('/api/readonly/v1/datasets/status', TOKEN, 'POST'), env)).status, 405);
  assert.equal((await handler(req('/api/readonly/v1/datasets/status'), { ...env, READONLY_API_TOKEN: env.ACCESS_PASSWORD })).status, 503);
});

test('a credential for another app is rejected', async () => {
  const otherApp = 'synthetic-readonly-token-for-another-app-0000';
  assert.equal((await handler(req('/api/readonly/v1/datasets/status', otherApp), env)).status, 401);
});
