import assert from 'node:assert/strict';
import app from './api/index.mjs';

const health = await app.request('http://localhost/v1/health');
assert.equal(health.status, 200, `expected /v1/health 200, got ${health.status}`);
assert.deepEqual(await health.json(), { ok: true });

const openapi = await app.request('http://localhost/openapi.json');
assert.equal(openapi.status, 200, `expected /openapi.json 200, got ${openapi.status}`);
const spec = await openapi.json();
assert.equal(spec.openapi, '3.1.0');

console.log('smoke ok: /v1/health 200, /openapi.json 200');
