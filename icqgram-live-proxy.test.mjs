import test from 'node:test';
import assert from 'node:assert/strict';
import { onRequest as proxy } from './functions/api/win95/icqgram-live/[[path]].js';
import { onRequest as middleware } from './functions/_middleware.js';
import { emitir, COOKIE } from './functions/_puerta.js';
import { esRutaSuperprotegida } from './functions/_zona-superprotegida.js';

const ORIGIN = 'https://www.admira.live';
const PREFIX = ORIGIN + '/api/win95/icqgram-live/';
const SECRET = 'clave-ficticia-exclusiva-de-pruebas-live-2026-0123456789';
const API_HASH = 'ab'.repeat(16);
const BASE_ENV = { PUERTA_FIRMA: SECRET, TELEGRAM_API_ID: '12345', TELEGRAM_API_HASH: API_HASH };
const COOKIE_PERSONA = async (email = 'a@example.com', type = 'persona') => COOKIE + '=' + (await emitir(SECRET, type, email)).valor;
const defaults = { ok: true, cloud: true, configured: true, authorized: false };

function request(path = 'status', { method = 'GET', cookie, headers = {}, body } = {}) {
  return new Request(PREFIX + path, {
    method,
    headers: {
      ...(cookie ? { Cookie: cookie } : {}),
      ...(method === 'POST' ? { Origin: ORIGIN, 'X-ICQGram-Live': '1', 'Content-Type': 'application/json' } : {}),
      ...headers,
    },
    ...(body === undefined ? {} : { body: typeof body === 'string' ? body : JSON.stringify(body) }),
  });
}
function binding(response = defaults, status = 200, headers = {}) {
  const calls = [];
  return { calls, async fetch(req) { calls.push(req); return Response.json(response, { status, headers }); } };
}
function env(service = binding(), extra = {}) { return { ...BASE_ENV, ICQGRAM_LIVE: service, ...extra }; }
function chain(req, e) { return middleware({ request: req, env: e, next: () => proxy({ request: req, env: e }) }); }
function privacy(response) {
  assert.match(response.headers.get('Cache-Control'), /private.*no-store/);
  assert.match(response.headers.get('X-Robots-Tag'), /noindex/);
  assert.equal(response.headers.get('Cross-Origin-Resource-Policy'), 'same-origin');
  assert.equal(response.headers.get('Access-Control-Allow-Origin'), null);
}

test('Live UI y toda la API pertenecen a la Zona Superprotegida', async () => {
  for (const path of ['/icqgram-live', '/icqgram-live/', '/icqgram-live/live.js', '/api/win95/icqgram-live/status', '/api/win95/icqgram-live/desconocida']) {
    assert.equal(esRutaSuperprotegida(path), true);
  }
  for (const path of ['/icqgram-live/', '/icqgram-live/live.js']) {
    let passed = false;
    const res = await middleware({ request: new Request(ORIGIN + path), env: BASE_ENV, next: () => { passed = true; return new Response('PRIVATE'); } });
    assert.equal(res.status, 401);
    assert.equal(passed, false);
    assert.doesNotMatch(await res.text(), /PRIVATE/);
  }
});

test('sin cookie personal válida, ninguna API ni cabecera de máquina autoriza Live', async () => {
  for (const invoke of [(r, e) => proxy({ request: r, env: e }), chain]) {
    for (const path of ['status', 'dialogs', 'messages?chatId=123', 'login', 'send', 'logout', 'ruta-inventada']) {
      const b = binding();
      const res = await invoke(request(path, { headers: { Authorization: 'Bearer token-ficticio-de-maquina', 'X-Council-Token': 'machine', 'X-ICQGram-Owner': 'spoof', Origin: ORIGIN } }), env(b));
      assert.equal(res.status, 401, path); privacy(res);
      assert.equal(b.calls.length, 0);
    }
    const b = binding();
    const res = await invoke(request('status', { cookie: COOKIE + '=invalida.' + 'a'.repeat(43) }), env(b));
    assert.equal(res.status, 401); assert.equal(b.calls.length, 0);
  }
});

test('kioscos, agentes, dispositivos e invitados no acceden al Telegram personal', async () => {
  for (const type of ['agente', 'kiosco', 'dispositivo', 'invitado']) {
    const b = binding();
    const res = await chain(request('status', { cookie: await COOKIE_PERSONA('a@example.com', type) }), env(b));
    assert.equal(res.status, 403, type); privacy(res);
    assert.equal(b.calls.length, 0);
    assert.doesNotMatch(await res.text(), new RegExp(API_HASH));
  }
  for (const subject of ['sin-email', 'a'.repeat(80) + '@example.com']) {
    assert.equal((await proxy({ request: request('status', { cookie: await COOKIE_PERSONA(subject) }), env: env() })).status, 403);
  }
  const old = Math.floor(Date.now() / 1000) - 8 * 86400;
  const expired = COOKIE + '=' + (await emitir(SECRET, 'persona', 'a@example.com', old)).valor;
  assert.equal((await proxy({ request: request('status', { cookie: expired }), env: env() })).status, 401);
});

test('identidad opaca estable por persona; propietario y claves solo atraviesan el binding', async () => {
  const owners = [];
  for (const email of ['a@example.com', ' A@EXAMPLE.COM ', 'b@example.com']) {
    const b = binding({ ...defaults, authorized: true, me: { name: 'Persona', session: 'SENSITIVE', phone: 'PRIVATE' }, apiHash: API_HASH, owner: 'SENSITIVE' });
    const res = await chain(request('status', { cookie: await COOKIE_PERSONA(email), headers: { 'X-ICQGram-Owner': 'spoof', 'X-ICQGram-Api-Hash': 'spoof' } }), env(b));
    assert.equal(res.status, 200); privacy(res);
    const internal = b.calls[0];
    assert.equal(internal.url, 'https://icqgram-live.internal/status');
    assert.equal(internal.headers.get('Cookie'), null);
    assert.equal(internal.headers.get('Authorization'), null);
    assert.equal(internal.headers.get('Origin'), null);
    assert.equal(internal.headers.get('X-ICQGram-Api-Id'), '12345');
    assert.equal(internal.headers.get('X-ICQGram-Api-Hash'), API_HASH);
    const owner = internal.headers.get('X-ICQGram-Owner');
    assert.match(owner, /^[a-f0-9]{64}$/); owners.push(owner);
    const result = await res.text();
    assert.doesNotMatch(result, /SENSITIVE|PRIVATE|example\.com/);
    assert.ok(!result.includes(API_HASH)); assert.ok(!result.includes(owner));
  }
  assert.equal(owners[0], owners[1]);
  assert.notEqual(owners[0], owners[2]);
});

test('solo rutas y métodos explícitos: no hay preflight ni caída al HTML estático', async () => {
  const cookie = await COOKIE_PERSONA();
  for (const [path, method, expected] of [['status', 'POST', 405], ['send', 'GET', 405], ['login', 'OPTIONS', 405], ['status/nested', 'GET', 404], ['', 'GET', 404], ['constructor', 'GET', 404]]) {
    const b = binding();
    const res = await proxy({ request: request(path, { method, cookie }), env: env(b) });
    assert.equal(res.status, expected, path + ' ' + method);
    assert.equal(b.calls.length, 0); privacy(res);
  }
});

test('mutaciones exigen el origen exacto y el marcador; lectura rechaza Fetch-Site externo', async () => {
  const cookie = await COOKIE_PERSONA();
  for (const headers of [{ Origin: '' }, { Origin: 'https://evil.example' }, { 'X-ICQGram-Live': '' }, { 'Sec-Fetch-Site': 'same-site' }, { 'Sec-Fetch-Site': 'cross-site' }]) {
    const b = binding();
    const res = await proxy({ request: request('login', { method: 'POST', cookie, body: { phone: '+12345678900' }, headers }), env: env(b) });
    assert.equal(res.status, 403); assert.equal(b.calls.length, 0);
  }
  assert.equal((await proxy({ request: request('dialogs', { cookie, headers: { 'Sec-Fetch-Site': 'cross-site' } }), env: env() })).status, 403);
});

test('JSON limitado en bytes y campos, incluidos cuerpos sin Content-Length', async () => {
  const cookie = await COOKIE_PERSONA();
  for (const [body, headers, expected] of [
    [{ phone: '+12345678900' }, { 'Content-Type': 'text/plain' }, 415],
    ['{', {}, 400],
    [' '.repeat(32769), {}, 413],
    [{ phone: '+12345678900' }, { 'Content-Length': '32769' }, 413],
    [[], {}, 400],
    [{ phone: '+12345678900', owner: 'spoof' }, {}, 400],
    [{ phone: '+12345678900', code: '12345' }, {}, 400],
  ]) {
    const b = binding();
    const res = await proxy({ request: request('login', { method: 'POST', cookie, body, headers }), env: env(b) });
    assert.equal(res.status, expected); assert.equal(b.calls.length, 0);
  }
});

test('login y lectura se envían sin cambiar el texto ni reenviar parámetros internos del cliente', async () => {
  const cookie = await COOKIE_PERSONA();
  const b = binding({ ok: true, configured: true, authorized: false, stage: 'code', session: 'PRIVATE' });
  const res = await proxy({ request: request('login', { method: 'POST', cookie, body: { phone: '+12345678900' } }), env: env(b) });
  assert.deepEqual(await b.calls[0].json(), { phone: '+12345678900' });
  assert.equal((await res.json()).stage, 'code');
  const messages = binding({ ok: true, messages: [{ id: 1, text: '#Café #TAG\nMensaje', date: '2026-12-29T11:00:00Z', out: false, session: 'PRIVATE' }] });
  const read = await proxy({ request: request('messages?chatId=123&owner=spoof&apiHash=spoof', { cookie }), env: env(messages) });
  assert.equal(messages.calls[0].url, 'https://icqgram-live.internal/messages?chatId=123');
  assert.equal((await read.json()).messages[0].text, '#Café #TAG\nMensaje');
});

test('envío conserva hashtags y cita y exige idempotencia sin aceptar identidad inyectada', async () => {
  const cookie = await COOKIE_PERSONA();
  const body = { chatId: '123', text: '#Hola #AdmiraNéXT\nTexto', replyTo: 4, idempotencyKey: 'test-idempotencia-0001' };
  const b = binding({ ok: true, sent: true, id: 5, duplicate: false });
  const res = await proxy({ request: request('send', { method: 'POST', cookie, body }), env: env(b) });
  assert.equal(res.status, 200);
  assert.deepEqual(await b.calls[0].json(), body);
  assert.deepEqual(await res.json(), { ok: true, cloud: true, sent: true, id: 5, duplicate: false });
  for (const bad of [{ ...body, idempotencyKey: '' }, { ...body, replyTo: -1 }, { ...body, owner: 'spoof' }]) {
    assert.equal((await proxy({ request: request('send', { method: 'POST', cookie, body: bad }), env: env() })).status, 400);
  }
});

test('fallos y cabeceras del upstream no exponen secretos, redirecciones ni cookies', async () => {
  const cookie = await COOKIE_PERSONA();
  const b = binding({ ok: false, error: 'PRIVATE_SECRET', message: API_HASH, stack: 'PRIVATE_STACK' }, 503, { 'Set-Cookie': 'leak=PRIVATE', 'Access-Control-Allow-Origin': '*', Location: 'https://evil.example' });
  const res = await proxy({ request: request('status', { cookie }), env: env(b) });
  assert.deepEqual(await res.json(), { ok: false, error: 'telegram_unavailable' });
  assert.equal(res.headers.get('Set-Cookie'), null); assert.equal(res.headers.get('Location'), null); privacy(res);
  const failing = { async fetch() { throw new Error('PRIVATE_STACK ' + API_HASH); } };
  const failure = await proxy({ request: request('status', { cookie }), env: env(failing) });
  assert.equal(failure.status, 503);
  assert.deepEqual(await failure.json(), { ok: false, error: 'cloud_unavailable' });
  const redirect = { async fetch() { return new Response(null, { status: 302, headers: { Location: 'https://evil.example' } }); } };
  assert.equal((await proxy({ request: request('status', { cookie }), env: env(redirect) })).status, 502);
  const missing = await proxy({ request: request('status', { cookie }), env: BASE_ENV });
  assert.equal(missing.status, 503);
  assert.deepEqual(await missing.json(), { ok: false, cloud: true, configured: false, authorized: false, error: 'cloud_unavailable' });
});

test('Live búsqueda: solo sesión personal, consulta limitada y metadatos filtrados', async () => {
  const payload = { ok: true, search: true, dialogs: [{
    id: '123', title: 'Mónica', unread: 0, username: 'monica_lab', usernames: ['monica_lab', 'otra'],
    date: '2027-01-01T13:00:00Z', self: true, accessHash: 'privado', session: 'privado',
  }] };
  for (const type of ['agente', 'kiosco', 'dispositivo', 'invitado']) {
    const b = binding(payload);
    const res = await proxy({ request: request('search', { method: 'POST', cookie: await COOKIE_PERSONA('a@example.com', type), body: { q: 'monica' } }), env: env(b) });
    assert.equal(res.status, 403, type);
    assert.equal(b.calls.length, 0);
  }
  const cookie = await COOKIE_PERSONA();
  const b = binding(payload);
  const res = await proxy({ request: request('search', { method: 'POST', cookie, body: { q: ' @monica ' } }), env: env(b) });
  assert.equal(res.status, 200); privacy(res);
  assert.deepEqual(await b.calls[0].json(), { q: '@monica' });
  assert.equal(b.calls[0].url, 'https://icqgram-live.internal/search');
  const expected = { id: '123', title: 'Mónica', unread: 0, username: 'monica_lab', usernames: ['monica_lab', 'otra'], date: '2027-01-01T13:00:00.000Z', self: true };
  assert.deepEqual((await res.json()).dialogs, [expected]);
  const list = await proxy({ request: request('dialogs', { cookie }), env: env(binding(payload)) });
  const data = await list.json();
  assert.equal(data.search, true); assert.deepEqual(data.dialogs, [expected]);
  for (const body of [{ q: 'a' }, { q: '@' }, { q: 'x'.repeat(65) }, { q: 'ab', owner: 'otro' }, { q: 12 }]) {
    const bad = binding(payload);
    assert.equal((await proxy({ request: request('search', { method: 'POST', cookie, body }), env: env(bad) })).status, 400);
    assert.equal(bad.calls.length, 0);
  }
  const cross = binding(payload);
  assert.equal((await proxy({ request: request('search', { method: 'POST', cookie, headers: { Origin: 'https://example.org' }, body: { q: 'ab' } }), env: env(cross) })).status, 403);
  assert.equal(cross.calls.length, 0);
});
