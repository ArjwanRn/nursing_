import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp, openDb } from '../server.js';
const app = createApp({ db: openDb(':memory:') });
await new Promise(r => app.listen(0, '127.0.0.1', r));
const url = `http://127.0.0.1:${app.address().port}`;
test.after(() => { app.close(); app.closeAllConnections(); });
const client = () => { let jar = ''; return async (method, p, body, headers = {}) => {
  const r = await fetch(url + p, { method, headers: { cookie: jar, ...(body ? { 'content-type': 'application/json' } : {}), ...headers }, body: body && JSON.stringify(body) });
  const c = r.headers.get('set-cookie'); if (c) { jar = c.split(';')[0]; r.cookie = c; }
  r.d = (r.headers.get('content-type') || '').includes('application/json') ? await r.json() : await r.text(); return r; }; };

test('register, save, read on another device, conflict', async () => {
  const a = client(), b = client();
  let r = await a('POST', '/api/register', { user: 'سارة_1', pass: 'long enough' });
  assert.equal(r.status, 200); assert.match(r.cookie, /HttpOnly; SameSite=Lax/);
  assert.equal((await a('PUT', '/api/state', { j: '{"d":{"x":1}}', rev: 0 })).d.rev, 1);
  assert.equal((await b('GET', '/api/state')).status, 401);
  assert.equal((await b('POST', '/api/login', { user: 'سارة_1', pass: 'wrong pass' })).status, 403);
  assert.equal((await b('POST', '/api/login', { user: 'سارة_1', pass: 'long enough' })).d.user, 'سارة_1');
  assert.deepEqual((await b('GET', '/api/state')).d, { j: '{"d":{"x":1}}', rev: 1 });
  assert.equal((await b('PUT', '/api/state', { j: '{}', rev: 0 })).status, 409);
  assert.equal((await b('POST', '/api/password', { pass: 'long enough', next: 'another one' })).status, 200);
  assert.equal((await a('GET', '/api/me')).d.user, null, 'other devices are signed out');
  assert.equal((await b('POST', '/api/delete', { pass: 'nope nope' })).status, 403);
  assert.equal((await b('POST', '/api/delete', { pass: 'another one' })).status, 200);
  assert.equal((await b('GET', '/api/me')).d.user, null);
});
test('accounts are separate and names are unique', async () => {
  const a = client(), b = client();
  await a('POST', '/api/register', { user: 'Noura', pass: 'password-a' });
  assert.equal((await b('POST', '/api/register', { user: 'noura', pass: 'password-b' })).status, 409);
  await b('POST', '/api/register', { user: 'Hind', pass: 'password-b' });
  await a('PUT', '/api/state', { j: '{"l":"a"}', rev: 0 });
  assert.equal((await b('GET', '/api/state')).d.j, null);
});
test('refuses bad input, other sites and guessing', async () => {
  const a = client();
  assert.equal((await a('POST', '/api/register', { user: '<b>x</b>', pass: 'password-a' })).status, 400);
  assert.equal((await a('POST', '/api/register', { user: 'short', pass: '123' })).status, 400);
  assert.equal((await a('POST', '/api/login', { user: 'x', pass: 'y' }, { origin: 'https://evil.example' })).status, 403);
  let r; for (let i = 0; i < 11; i++) r = await a('POST', '/api/login', { user: 'guess', pass: 'nope' }); assert.equal(r.status, 429);
});
test('serves the site and nothing outside it', async () => {
  const a = client();
  assert.match((await a('GET', '/')).d, /Arjwan's Library/);
  for (const p of ['/..%2fserver.js', '/%2e%2e%2fpackage.json', '/nope.html', '/server.js']) assert.equal((await a('GET', p)).status, 404, p);
});
