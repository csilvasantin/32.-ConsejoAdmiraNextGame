import test from 'node:test';
import assert from 'node:assert/strict';
import { check, checkLogin, transition } from '../src/index.js';

function kv() { const m = new Map(); return { get: async k => m.get(k) ?? null, put: async (k, v) => { m.set(k, v); }, m }; }

// Simula producción sana; `roto` permite tumbar un paso concreto.
function fakeFetch({ roto = null, relays = [{ relay: 'macmini', ok: false, status: 502 }, { relay: 'macstudio', ok: false, status: 525 }, { relay: 'macbookpro16', ok: false, status: 530 }] } = {}) {
  const enviados = [];
  const f = async (url, init = {}) => {
    const u = new URL(String(url));
    if (u.hostname === 'api.telegram.org') { enviados.push(JSON.parse(init.body).text); return new Response('{}'); }
    if (u.hostname === 'fleet.admira.live') return Response.json({ ok: true, relays });
    const ruta = u.pathname;
    if (roto === ruta) return new Response('{"error":"no encontrado"}', { status: 404 });
    if (ruta === '/') return new Response('<script>window.ADMIRA_PUERTA=1</script><script src="/auth-gate.js"></script>', { status: 401 });
    if (ruta === '/auth/challenge') return Response.json({ state: 's', nonce: 'n' });
    if (ruta === '/auth/health') return init.headers?.Authorization === 'Bearer k' ? Response.json({ ok: true, authorization: 'ready' }) : Response.json({ error: 'not_authorized' }, { status: 403 });
    if (ruta === '/auth/handoff') return Response.json({ error: 'handoff_invalid' }, { status: 409 });
    if (ruta === '/auth/handoff/canje') return Response.json({ error: 'canje_invalid' }, { status: 409 });
    if (ruta === '/puerta/canje') return new Response(null, { status: 303, headers: { Location: 'https://www.admira.live/?acceso=reintentar' } });
    return new Response('?', { status: 500 });
  };
  f.enviados = enviados;
  return f;
}
const env = () => ({ MON_KV: kv(), AUTH_EDGE_SHARED_SECRET: 'k', TELEGRAM_BOT_TOKEN: 't', TELEGRAM_CHAT_ID: 'c', LOGIN_ALERT_MS: '300000' });

test('con los tres relays caídos, el login sano sale ARRIBA (no depende de los Mac)', async () => {
  const e = env(); const f = fakeFetch();
  const r = await check(e, { fetchImpl: f, now: 1_000_000 });
  assert.equal(r.ok, true);
  assert.equal(r.relays.ok, false);
  assert.deepEqual(r.login.pasos.map(p => p.paso), ['web', 'reto', 'lista', 'canje_codigo', 'canje_vale', 'puerta_canje']);
});

test('/puerta/canje con 404 (lo de #8276) = login caído; aviso por Telegram solo tras 5 minutos, y aviso al volver', async () => {
  const e = env(); const roto = fakeFetch({ roto: '/puerta/canje' });
  let r = await check(e, { fetchImpl: roto, now: 0 });
  assert.equal(r.ok, false);
  assert.ok(roto.enviados.every(t => !t.includes('Login')), 'no avisa al primer fallo');
  await check(e, { fetchImpl: roto, now: 240_000 });
  assert.ok(roto.enviados.every(t => !t.includes('Login')), 'a los 4 min aún no');
  await check(e, { fetchImpl: roto, now: 300_000 });
  assert.equal(roto.enviados.filter(t => t.includes('Login de www.admira.live caído')).length, 1);
  assert.match(roto.enviados.find(t => t.includes('Login')), /puerta_canje \(http 404\)/);
  await check(e, { fetchImpl: roto, now: 360_000 });
  assert.equal(roto.enviados.filter(t => t.includes('Login de www.admira.live caído')).length, 1, 'no repite el aviso');
  const sano = fakeFetch(); sano.enviados.push(...[]);
  await check(e, { fetchImpl: sano, now: 420_000 });
  assert.equal(sano.enviados.filter(t => t.includes('recuperado')).length, 1);
});

test('sin el secreto de la lista privada, el paso «lista» falla (no se da por bueno)', async () => {
  const e = env(); delete e.AUTH_EDGE_SHARED_SECRET;
  const r = await checkLogin(e, fakeFetch());
  assert.equal(r.ok, false);
  assert.equal(r.pasos.find(p => p.paso === 'lista').ok, false);
});

test('los avisos no incluyen secretos', async () => {
  const e = env(); const roto = fakeFetch({ roto: '/auth/challenge' });
  await check(e, { fetchImpl: roto, now: 0 });
  await check(e, { fetchImpl: roto, now: 300_000 });
  for (const t of roto.enviados) assert.ok(!t.includes('Bearer') && !t.includes(' k ') );
});

test('transition: caído < umbral no avisa; >= umbral avisa una vez', () => {
  let s = transition({}, false, 0, 300_000); assert.equal(s.alert, null);
  s = transition(s.st, false, 299_999, 300_000); assert.equal(s.alert, null);
  s = transition(s.st, false, 300_000, 300_000); assert.equal(s.alert, 'caido');
  s = transition(s.st, false, 400_000, 300_000); assert.equal(s.alert, null);
  s = transition(s.st, true, 500_000, 300_000); assert.equal(s.alert, 'recuperado');
});
