import test from 'node:test';
import assert from 'node:assert/strict';
import { onRequestGet as getOjos, onRequestPost as postOjos, MAX_FRAME } from './functions/api/win95/ojos-remotos.js';
import { onRequestGet as getEstado } from './functions/api/win95/sincro-philips07.js';
import { SIN_DATO, VIRTUAL_PLAYER } from './win95-sincro-philips07-lib.mjs';

function req(method, url, { headers, body } = {}) {
  return new Request(url, { method, headers: headers || {}, body });
}

test('GET ojos y estado exigen sesión', async () => {
  const deny = async () => false;
  const r1 = await getOjos({ request: req('GET', 'https://www.admira.live/api/win95/ojos-remotos'), env: {}, authImpl: deny });
  assert.equal(r1.status, 401);
  const r2 = await getEstado({ request: req('GET', 'https://www.admira.live/api/win95/sincro-philips07'), env: {}, authImpl: deny, fetchImpl: async () => { throw new Error('no fetch'); } });
  assert.equal(r2.status, 401);
  const j = await r2.json();
  assert.equal(j.ok, false);
});

test('el puente sube un JPEG con token de máquina y el consejero lo lee; sin token, 401', async () => {
  const kv = new Map();
  const env = {
    COUNCIL_MACHINE_TOKEN: 'token-de-prueba-32chars-abcdefgh',
    RECORTE_KV: {
      async get(k) { return kv.get(k) || null; },
      async put(k, v) { kv.set(k, v); },
    },
  };
  const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xd9, 1, 2, 3, 4]);
  const denied = await postOjos({
    request: req('POST', 'https://www.admira.live/api/win95/ojos-remotos', {
      headers: { 'content-type': 'image/jpeg' },
      body: jpeg,
    }),
    env,
  });
  assert.equal(denied.status, 401);

  const taken = '2026-12-02T10:52:57.000Z';
  const ok = await postOjos({
    request: req('POST', 'https://www.admira.live/api/win95/ojos-remotos', {
      headers: { 'content-type': 'image/jpeg', 'X-Council-Token': env.COUNCIL_MACHINE_TOKEN, 'x-ojos-taken-at': taken },
      body: jpeg,
    }),
    env,
  });
  assert.equal(ok.status, 200, await ok.clone().text());
  const saved = await ok.json();
  assert.equal(saved.ok, true);
  assert.equal(saved.bytes, jpeg.byteLength);

  const allow = async () => true;
  const got = await getOjos({
    request: req('GET', 'https://www.admira.live/api/win95/ojos-remotos'),
    env,
    authImpl: allow,
  });
  assert.equal(got.status, 200);
  assert.equal(got.headers.get('content-type'), 'image/jpeg');
  assert.equal(got.headers.get('cache-control'), 'private, no-store');
  assert.equal(got.headers.get('x-ojos-taken-at'), taken);
  const buf = new Uint8Array(await got.arrayBuffer());
  assert.equal(buf.byteLength, jpeg.byteLength);

  const meta = await getOjos({
    request: req('GET', 'https://www.admira.live/api/win95/ojos-remotos?meta=1'),
    env,
    authImpl: allow,
  });
  const m = await meta.json();
  assert.equal(m.hayFrame, true);
  assert.equal(m.takenAt, taken);
});

test('GET estado recorta IPs y, sin lastSeen, dice sin dato', async () => {
  const allow = async () => true;
  const fetchImpl = async (url) => {
    if (String(url).includes('virtual-players')) {
      return new Response(JSON.stringify({
        ok: true,
        pairing: { screen: 'p7-mupi', source: { screen: VIRTUAL_PLAYER, mode: 'conditional' } },
      }), { status: 200, headers: { 'content-type': 'application/json' } });
    }
    return new Response(JSON.stringify({
      ok: true, screen: 'p7-mupi', item: null, ip: '192.0.2.10', mac: '00:11:22:33:44:55',
      device: { foo: 1 }, producer: 'x', lastSeen: null, health: null,
    }), { status: 200, headers: { 'content-type': 'application/json' } });
  };
  const r = await getEstado({
    request: req('GET', 'https://www.admira.live/api/win95/sincro-philips07'),
    env: {},
    authImpl: allow,
    fetchImpl,
  });
  assert.equal(r.status, 200);
  const j = await r.json();
  const raw = JSON.stringify(j);
  assert.equal(j.emite, SIN_DATO);
  assert.equal(j.telemetria, SIN_DATO);
  assert.equal(j.pareja, VIRTUAL_PLAYER);
  assert.doesNotMatch(raw, /192\.0\.2\.10/);
  assert.doesNotMatch(raw, /00:11:22:33:44:55/);
  assert.equal(j.ip, undefined);
  assert.equal(j.mac, undefined);
});

test('un frame demasiado grande se rechaza', async () => {
  const env = { COUNCIL_MACHINE_TOKEN: 'token-de-prueba-32chars-abcdefgh' };
  const big = new Uint8Array(MAX_FRAME + 2);
  const r = await postOjos({
    request: req('POST', 'https://www.admira.live/api/win95/ojos-remotos', {
      headers: { 'content-type': 'image/jpeg', 'X-Council-Token': env.COUNCIL_MACHINE_TOKEN },
      body: big,
    }),
    env,
  });
  assert.equal(r.status, 413);
});

test('el puente también sube con OJOS_REMOTOS_TOKEN, sin el token de máquina genérico', async () => {
  const kv = new Map();
  const env = {
    OJOS_REMOTOS_TOKEN: 'ojos-token-de-prueba-32chars-abcd',
    RECORTE_KV: {
      async get(k) { return kv.get(k) || null; },
      async put(k, v) { kv.set(k, v); },
    },
  };
  const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xd9, 5, 6, 7, 8]);
  const denied = await postOjos({
    request: req('POST', 'https://www.admira.live/api/win95/ojos-remotos', {
      headers: { 'content-type': 'image/jpeg', 'X-Council-Token': 'token-incorrecto-de-la-misma-longitudxxxx' },
      body: jpeg,
    }),
    env,
  });
  assert.equal(denied.status, 401);

  const taken = '2026-12-03T11:50:00.000Z';
  const ok = await postOjos({
    request: req('POST', 'https://www.admira.live/api/win95/ojos-remotos', {
      headers: { 'content-type': 'image/jpeg', 'X-Council-Token': env.OJOS_REMOTOS_TOKEN, 'x-ojos-taken-at': taken },
      body: jpeg,
    }),
    env,
  });
  assert.equal(ok.status, 200, await ok.clone().text());
  const saved = await ok.json();
  assert.equal(saved.ok, true);
  assert.equal(saved.bytes, jpeg.byteLength);
  assert.equal(saved.takenAt, taken);
});
