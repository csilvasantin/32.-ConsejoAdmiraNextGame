import test from 'node:test';
import assert from 'node:assert/strict';
import { LiveService, sessionSecretName, digest, writeSessionSecret, route } from '../src/service.js';
import { withDeadline } from '../src/deadline.js';

const OWNER = 'a'.repeat(64), OTHER = 'b'.repeat(64);
const SESSION = 'synthetic-session-for-private-fixture-only';
const NONCE = 'f47408af-08e9-4cca-9e32-97103249b75a';
const failRpc = text => { throw Object.assign(new Error('Sensitive upstream text must not escape'), { text }); };

function fixture({ saved = false, twoFactor = false, writerFails = false } = {}) {
  let time = 1000000, sent = 0, destroyed = 0, loggedOut = 0, secretWrites = [];
  const data = new Map();
  const state = { storage: {
    async get(k) { return structuredClone(data.get(k)); },
    async put(k, v) { data.set(k, structuredClone(v)); },
    async list({ prefix }) { return new Map([...data].filter(([key]) => key.startsWith(prefix))); },
    async delete(keys) { for (const k of Array.isArray(keys) ? keys : [keys]) data.delete(k); },
    async setAlarm(at) { state.alarmAt = at; },
  } };
  const env = { SESSION_VAULT: { fetch: async () => Response.json({ ok: true }) } };
  if (saved) env[sessionSecretName(OWNER)] = SESSION;
  const create = () => {
    let authenticated = false, isDestroyed = false;
    return {
      get destroyed() { return isDestroyed; },
      setSignal() {},
      async importSession() { authenticated = true; },
      async exportSession() { return SESSION; },
      async me() { if (!authenticated) failRpc('AUTH_KEY_UNREGISTERED'); return { name: 'Private fixture' }; },
      async sendCode() { return { phoneCodeHash: 'synthetic-otp-hash' }; },
      async signIn(_phone, _hash, code) {
        if (code !== '12345') failRpc('PHONE_CODE_INVALID');
        if (twoFactor) failRpc('SESSION_PASSWORD_NEEDED');
        authenticated = true;
      },
      async checkPassword(password) { if (password !== 'fixture-password') failRpc('PASSWORD_HASH_INVALID'); authenticated = true; },
      async dialogs() { return [{ id: '123', title: 'Private chat', unread: 2 }]; },
      async messages() { return [{ id: 42, text: '#KeepThisHashTag', date: new Date().toISOString(), out: false }]; },
      async send(_chat, text) { sent++; assert.equal(text, '#KeepThisHashTag'); return 43; },
      async logout() { loggedOut++; authenticated = false; },
      async destroy() { destroyed++; isDestroyed = true; },
    };
  };
  const writeSecret = async (_env, owner, session) => {
    if (writerFails) throw new Error('CF token private failure');
    secretWrites.push({ owner, session });
    if (session === null) delete env[sessionSecretName(owner)];
    else env[sessionSecretName(owner)] = session;
  };
  const service = new LiveService(state, env, create, { now: () => time, writeSecret });
  const req = (action, body, owner = OWNER, extras = {}) => new Request(`https://icqgram-live.internal/${action}`, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { 'X-ICQGram-Owner': owner, 'X-ICQGram-Api-Id': '1', 'X-ICQGram-Api-Hash': '0'.repeat(32),
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }), ...extras },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const call = async (action, body, owner, extra) => {
    const res = await service.fetch(req(action, body, owner, extra));
    return { status: res.status, body: await res.json(), headers: res.headers };
  };
  return { service, state, env, data, req, call, create, writeSecret,
    advance: milliseconds => { time += milliseconds; },
    stats: () => ({ sent, destroyed, loggedOut, secretWrites }),
  };
}

async function openChat(f) {
  await f.call('dialogs'); await f.call('messages?chatId=123');
}
const payload = { chatId: '123', text: '#KeepThisHashTag', replyTo: 42, idempotencyKey: NONCE };

test('private worker rejects missing owner before resolving any Durable Object', async () => {
  const result = await route(new Request('https://private/status'), { LIVE: { idFromName() { assert.fail(); } } });
  assert.equal(result.status, 403);
});

test('each owner routes to a separate deterministic coordinator', async () => {
  const names = [];
  const env = { LIVE: { idFromName(name) { names.push(name); return name; }, get(id) { return { fetch: async () => new Response(id) }; } } };
  for (const owner of [OWNER, OTHER]) await route(new Request('https://private/status', { headers: { 'X-ICQGram-Owner': owner } }), env);
  assert.deepEqual(names, [OWNER, OTHER]);
});

test('status reflects missing configuration and never returns credentials', async () => {
  const f = fixture(); delete f.env.SESSION_VAULT;
  const r = await f.call('status');
  assert.deepEqual(r.body, { ok: true, cloud: true, configured: false, authorized: false });
  assert.match(r.headers.get('cache-control'), /no-store/);
});

test('saved session restores from Worker secret, no session is persisted in DO', async () => {
  const f = fixture({ saved: true });
  const r = await f.call('status');
  assert.equal(r.body.authorized, true);
  assert.deepEqual(r.body.me, { name: 'Private fixture' });
  assert.equal(JSON.stringify([...f.data]).includes(SESSION), false);
});

test('unlogged requests cannot list or send, and owner cannot change', async () => {
  const f = fixture();
  assert.equal((await f.call('dialogs')).status, 401);
  assert.equal((await f.call('status', undefined, OTHER)).status, 403);
  assert.equal(f.stats().sent, 0);
});

test('fresh login stores session only through cloud secret writer', async () => {
  const f = fixture();
  assert.equal((await f.call('login', { phone: '+12025550123' })).body.stage, 'code');
  assert.equal((await f.call('login', { code: '00000' })).body.error, 'code_invalid');
  const r = await f.call('login', { code: '12345' });
  assert.equal(r.body.stage, 'ready');
  assert.equal(r.body.authorized, true);
  assert.deepEqual(f.stats().secretWrites, [{ owner: OWNER, session: SESSION }]);
  assert.equal(await f.state.storage.get('session-version'), await digest(SESSION));
  const persisted = JSON.stringify([...f.data]);
  for (const sensitive of [SESSION, '+12025550123', '12345', 'synthetic-otp-hash']) assert.equal(persisted.includes(sensitive), false);
  assert.equal(JSON.stringify(r.body).includes(SESSION), false);
});

test('two-factor login keeps code/password transient and returns only stage', async () => {
  const f = fixture({ twoFactor: true });
  await f.call('login', { phone: '+12025550123' });
  assert.equal((await f.call('login', { code: '12345' })).body.stage, 'password');
  assert.equal((await f.call('login', { password: 'wrong' })).body.error, 'password_invalid');
  assert.equal((await f.call('login', { password: 'fixture-password' })).body.authorized, true);
  assert.equal(JSON.stringify([...f.data]).includes('fixture-password'), false);
});

test('expired transient login cannot accept a delayed OTP', async () => {
  const f = fixture(); await f.call('login', { phone: '+12025550123' }); f.advance(11 * 60_000);
  assert.equal((await f.call('login', { code: '12345' })).body.error, 'code_expired');
  assert.equal(f.stats().secretWrites.length, 0);
});

test('failed secret persistence revokes new Telegram session and fails closed', async () => {
  const f = fixture({ writerFails: true }); await f.call('login', { phone: '+12025550123' });
  const r = await f.call('login', { code: '12345' });
  assert.equal(r.body.ok, false); assert.equal(f.stats().loggedOut, 1);
  assert.equal(f.service.client, null);
  assert.equal(JSON.stringify(r.body).includes('private failure'), false);
});

test('send requires previously viewed chat and a visible reply target', async () => {
  const f = fixture({ saved: true });
  assert.equal((await f.call('send', payload)).body.error, 'invalid_chat');
  await openChat(f);
  assert.equal((await f.call('send', { ...payload, replyTo: 99 })).body.error, 'invalid_message');
  assert.equal(f.stats().sent, 0);
});

test('concurrent identical sends execute once, preserve hashtags, and store hashes only', async () => {
  const f = fixture({ saved: true }); await openChat(f);
  const [a, b] = await Promise.all([f.call('send', payload), f.call('send', payload)]);
  assert.equal(a.body.sent, true); assert.equal(b.body.duplicate, true);
  assert.equal(f.stats().sent, 1);
  const persisted = JSON.stringify([...f.data]);
  for (const privateValue of [payload.text, payload.idempotencyKey, SESSION, 'Private chat']) assert.equal(persisted.includes(privateValue), false);
  assert.equal((await f.call('send', { ...payload, text: 'different' })).status, 409);
});

test('unknown delivery results are never automatically sent a second time', async () => {
  const f = fixture({ saved: true }); await openChat(f);
  f.service.client.send = async () => { throw new Error('connection lost'); };
  assert.equal((await f.call('send', payload)).body.ok, false);
  assert.equal((await f.call('send', payload)).body.error, 'send_failed');
});

test('logout revokes Telegram and prevents stale secret from restoring', async () => {
  const f = fixture({ saved: true }); await f.call('status');
  assert.deepEqual((await f.call('logout', {})).body, { ok: true, authorized: false });
  assert.equal(f.stats().loggedOut, 1);
  assert.equal(f.data.get('session-version'), 'revoked');
  f.env[sessionSecretName(OWNER)] = SESSION; // Old version still propagating.
  assert.equal((await f.call('status')).body.authorized, false);
});

test('login attempts are limited and unexpected upstream messages stay private', async () => {
  const f = fixture();
  for (let i = 0; i < 3; i++) await f.call('login', { phone: '+12025550123' });
  assert.equal((await f.call('login', { phone: '+12025550123' })).status, 429);
  assert.equal((await f.call('login', { phone: '+12025550123', code: '12345' })).status, 400);
});

test('secret writes use the private vault binding and never return their value', async () => {
  const f = fixture(); const calls = [];
  f.env.SESSION_VAULT.fetch = async request => {
    calls.push({ url: request.url, method: request.method, body: await request.json() });
    return Response.json({ ok: true, neverForward: SESSION });
  };
  const result = await writeSessionSecret(f.env, OWNER, SESSION);
  assert.equal(result, undefined);
  assert.equal(new URL(calls[0].url).hostname, 'icqgram-session-vault.internal');
  assert.equal(calls[0].method, 'POST');
  assert.equal(calls[0].body.session, SESSION);
});

test('a late queued alarm cannot destroy the client just renewed by a request', async () => {
  const f = fixture({ saved: true }); await f.call('status');
  const client = f.service.client;
  f.advance(119000); await f.call('dialogs');
  await f.service.alarm();
  assert.equal(f.service.client, client);
  assert.equal(f.stats().destroyed, 0);
  f.advance(121000); await f.service.alarm();
  assert.equal(f.service.client, null);
});

test('initial login schedules the full transient OTP deadline, not the idle interval', async () => {
  const f = fixture(); await f.call('login', { phone: '+12025550123' });
  assert.equal(f.state.alarmAt, 1000000 + 10 * 60000);
});

test('a stalled handshake is cancelled and never holds the coordinator indefinitely', async () => {
  const controller = new AbortController(); let cancelled = 0;
  const operation = withDeadline(() => new Promise(() => {}), controller.signal, () => { cancelled++; });
  controller.abort(new Error('synthetic timeout'));
  await assert.rejects(operation, /synthetic timeout/);
  assert.equal(cancelled, 1);
});

test('an aborted deadline never starts another Telegram operation', async () => {
  const controller = new AbortController(); controller.abort();
  await assert.rejects(withDeadline(() => { assert.fail(); }, controller.signal, () => {}));
});

test('a destroyed connection restores its cloud session on the next request without another OTP', async () => {
  const f = fixture({ saved: true }); await f.call('status');
  const first = f.service.client;
  await first.destroy(); // Same final state as handshake deadline cancellation.
  assert.equal((await f.call('status')).body.authorized, true);
  assert.notEqual(f.service.client, first);
  assert.equal(f.stats().secretWrites.length, 0);
});

test('search requires authorization and allows opening only discovered chats after dialog refresh', async () => {
  const base = fixture({ saved: true });
  let client;
  const create = () => {
    client = base.create();
    client.search = async q => [{ id: '999', title: 'Encontrado ' + q, unread: 0 }];
    return client;
  };
  const anonymous = new LiveService(base.state, {}, create, { writeSecret: base.writeSecret });
  assert.equal((await anonymous.fetch(base.req('search', { q: 'hola' }))).status, 401);
  const service = new LiveService(base.state, base.env, create, { writeSecret: base.writeSecret });
  const call = async (action, body) => {
    const r = await service.fetch(base.req(action, body));
    return { status: r.status, body: await r.json() };
  };
  assert.equal((await call('messages?chatId=999')).status, 404);
  assert.equal((await call('search', { q: 'x' })).status, 400);
  assert.equal((await call('search', { q: 'hola', owner: 'otro' })).status, 400);
  const found = await call('search', { q: 'hola' });
  assert.equal(found.status, 200);
  assert.equal(found.body.dialogs[0].id, '999');
  assert.equal((await call('messages?chatId=999')).status, 200);
  assert.equal((await call('dialogs')).body.search, true);
  assert.equal((await call('messages?chatId=999')).status, 200);
  assert.equal((await call('messages?chatId=888')).status, 404);
});
