import test from 'node:test';
import assert from 'node:assert/strict';
import * as api from './functions/api/win95/visitas.js';

const kvF = (seed) => {
  const m = new Map();
  if (seed != null) m.set(api.CLAVE, String(seed));
  return { get: async (k) => m.get(k) ?? null, put: async (k, v) => { m.set(k, v); } };
};
const google = async () => new Response(JSON.stringify({
  aud: '861856772040-e1ri6kpu6maagtb6crdfbb923hsaalgb.apps.googleusercontent.com',
  email: 'csilva@admira.com', email_verified: 'true',
  exp: String(Math.floor(Date.now() / 1000) + 3600), iss: 'accounts.google.com',
}), { status: 200 });
const mk = (m, cookie, origin) => new Request('https://www.admira.live/api/win95/visitas', {
  method: m,
  headers: {
    authorization: 'Bearer a.b.c',
    ...(cookie ? { cookie } : {}),
    ...(origin ? { origin } : {}),
  },
});

test('t706u: sin sesión 401 (GET y POST); no se toca el KV', async () => {
  const almacen = kvF(27);
  const env = { RECORTE_KV: almacen, PUERTA_FIRMA: '' };
  const fail = async () => new Response('{}', { status: 400 });
  const r0 = await api.onRequestPost({ request: new Request('https://www.admira.live/api/win95/visitas', { method: 'POST' }), env, fetchImpl: fail });
  const r1 = await api.onRequestGet({ request: new Request('https://www.admira.live/api/win95/visitas', { method: 'GET' }), env, fetchImpl: fail });
  assert.equal(r0.status, 401);
  assert.equal(r1.status, 401);
  assert.equal(await almacen.get(api.CLAVE), '27');
});

test('t706u: cada POST a la home suma 1; GET no suma; el total previo (27) no se resetea; la cookie vieja se ignora', async () => {
  const env = { RECORTE_KV: kvF(27), PUERTA_FIRMA: '' };
  const g0 = await (await api.onRequestGet({ request: mk('GET'), env, fetchImpl: google })).json();
  assert.equal(g0.ok, true);
  assert.equal(g0.total, 27);

  const r1 = await api.onRequestPost({ request: mk('POST'), env, fetchImpl: google });
  const a = await r1.json();
  assert.equal(r1.status, 200);
  assert.equal(a.ok, true);
  assert.equal(a.total, 28);
  assert.equal(a.sumada, true);
  assert.equal(r1.headers.get('set-cookie'), null);

  const r2 = await api.onRequestPost({ request: mk('POST', '__Host-w95_visita=1'), env, fetchImpl: google });
  const b = await r2.json();
  assert.equal(b.total, 29);
  assert.equal(b.sumada, true);
  assert.equal(r2.headers.get('set-cookie'), null);

  const r3 = await api.onRequestPost({ request: mk('POST', '__Host-w95_visita=1'), env, fetchImpl: google });
  const c = await r3.json();
  assert.equal(c.total, 30);
  assert.equal(c.sumada, true);

  const g = await (await api.onRequestGet({ request: mk('GET'), env, fetchImpl: google })).json();
  assert.equal(g.total, 30);
});

test('t706u: POST de otro origen 403 y no suma', async () => {
  const almacen = kvF(27);
  const env = { RECORTE_KV: almacen, PUERTA_FIRMA: '' };
  const r = await api.onRequestPost({ request: mk('POST', '', 'https://evil.example'), env, fetchImpl: google });
  assert.equal(r.status, 403);
  assert.equal(await almacen.get(api.CLAVE), '27');
});
