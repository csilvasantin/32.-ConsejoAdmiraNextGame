// Credencial de dispositivo de los AdmiraNeXT (t1306u): el hackeo arranca sin login y sin abrir nada al público.
import test from 'node:test';
import assert from 'node:assert/strict';
import { emitir, verificar, COOKIE, sha256hex, dispositivoPuede } from './functions/_puerta.js';
import { onRequest } from './functions/_middleware.js';
import { onRequestGet, onRequestPost } from './functions/api/win95/hackeo.js';
import { _olvidarDispositivos, KEY_DISPOSITIVOS } from './functions/_dispositivos.js';

const S = 'firma-de-prueba-dispositivo-0123456789abcdef0123';
const K3 = 'k3-' + 'a1b2c3d4'.repeat(8);
const mem = () => { const m = new Map(); return { m, get: async (k) => (m.has(k) ? m.get(k) : null), put: async (k, v) => { m.set(k, String(v)); }, delete: async (k) => { m.delete(k); } }; };
async function entorno(extra = {}) {
  _olvidarDispositivos();
  const kv = mem();
  kv.m.set(KEY_DISPOSITIVOS, JSON.stringify({ '03': { h: await sha256hex(K3), gen: 1, alta: 1 }, ...extra }));
  return { PUERTA_FIRMA: S, RECORTE_KV: kv };
}
const form = (o) => new URLSearchParams(o).toString();
const entrar = (env, o) => onRequest({ request: new Request('https://www.admira.live/puerta/dispositivo', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: form(o) }), env, next: async () => new Response('X') });
const galleta = (r) => { const m = /(__Host-admira_puerta=[^;]+)/.exec(r.headers.get('set-cookie') || ''); return m ? m[1] : ''; };
const pagina = (env, path, cookie, method = 'GET') => onRequest({ request: new Request('https://www.admira.live' + path, { method, headers: cookie ? { Cookie: cookie } : {} }), env, next: async () => new Response('CONTENIDO') });

test('llave correcta → cookie HttpOnly + redirección solo a /windows95/; la llave nunca va en la URL ni en la respuesta', async () => {
  const env = await entorno();
  const r = await entrar(env, { pc: '03', k: K3, a: '/windows95/?pc=03' });
  assert.equal(r.status, 303);
  assert.equal(r.headers.get('location'), '/windows95/?pc=03');
  assert.match(r.headers.get('set-cookie'), /__Host-admira_puerta=.*HttpOnly; Secure/);
  assert.ok(!(r.headers.get('location') || '').includes(K3));
  assert.match(r.headers.get('cache-control'), /no-store/);
  const fuera = await entrar(env, { pc: '03', k: K3, a: 'https://malo.example/' });
  assert.equal(fuera.headers.get('location'), '/windows95/');
  const otra = await entrar(env, { pc: '03', k: K3, a: '/control/' });
  assert.equal(otra.headers.get('location'), '/windows95/');
});

test('llave mala, de otro equipo, vacía o equipo sin alta → 401; GET no existe', async () => {
  const env = await entorno();
  for (const o of [{ pc: '03', k: K3 + 'x' }, { pc: '01', k: K3 }, { pc: '03', k: '' }, { pc: '03', k: 'corta' }, { pc: '09', k: K3 }, { pc: '05', k: K3 }, {}]) {
    const r = await entrar(env, o);
    assert.equal(r.status, 401, JSON.stringify(Object.keys(o)));
    assert.equal(galleta(r), '');
  }
  const g = await onRequest({ request: new Request('https://www.admira.live/puerta/dispositivo?pc=03&k=' + K3), env, next: async () => new Response('X') });
  assert.equal(g.status, 405);
});

test('alcance: con la cookie de dispositivo solo se ven los recursos del hackeo; las páginas de Win95 piden Google y el resto sigue cerrado', async () => {
  const env = await entorno();
  const c = galleta(await entrar(env, { pc: '03', k: K3 }));
  for (const p of ['/win95-hackeo-lib.mjs', '/control/hackeo-corpus/studio.json', '/guion-pan-lib.mjs', '/consejo-sillas-lib.mjs']) {
    const r = await pagina(env, p, c); assert.equal(r.status, 200, p); assert.match(r.headers.get('cache-control'), /private/);
  }
  for (const p of ['/', '/control/', '/interactive', '/escena0/', '/mcp/x', '/failover.js', '/app.flt-100529.js', '/assets/interface-cli.js', '/windows95/../control/', '/control/hackeo-corpus/../x.json', '/control/hackeo-corpus/%2e%2e/x.json']) {
    const r = await pagina(env, p, c);
    if (p === '/') {   // portada pública mínima (Carlos, 28-dic-2026): 200 sin contenido privado
      assert.equal(r.status, 200, p); const t = await r.text(); assert.match(t, /ADMIRA_PUERTA/); assert.doesNotMatch(t, /CONTENIDO/); continue;
    }
    assert.equal(r.status, 401, p);
  }
  // Carlos, 31-dic-2026: dentro de Win95 siempre con su usuario; la sesión de equipo sola recibe la verja de Google.
  for (const p of ['/windows95/', '/windows95/?pc=03', '/windows95/index.html', '/windows95/hackeo.html']) {
    const r = await pagina(env, p, c);
    assert.equal(r.status, 401, p);
    assert.match(await r.text(), /ADMIRA_PUERTA/, p);
    assert.match(r.headers.get('cache-control') || '', /no-store/, p);
  }
  assert.equal((await pagina(env, '/windows95/', c, 'POST')).status, 401);
  assert.equal(dispositivoPuede('/windows95/', 'DELETE'), false);
});

test('la cookie de dispositivo NO es una sesión: verificar() la rechaza salvo petición expresa', async () => {
  const c = await emitir(S, 'dispositivo', 'pc-03.1');
  assert.equal(await verificar(S, c.valor), null);
  assert.equal((await verificar(S, c.valor, undefined, { dispositivo: true })).t, 'dispositivo');
  const env = await entorno();
  const sinOpt = await onRequestGet({ request: new Request('https://admira.live/api/win95/hackeo', { headers: { Cookie: `${COOKIE}=${c.valor}` } }), env, fetchImpl: async () => ({ ok: false, status: 401, json: async () => ({}) }) });
  assert.equal(sinOpt.status, 200);   // hackeo.js sí la acepta para leer…
  const otro = await onRequestGet({ request: new Request('https://admira.live/api/win95/hackeo'), env, fetchImpl: async () => ({ ok: false, status: 401, json: async () => ({}) }) });
  assert.equal(otro.status, 401);   // …y sin credencial sigue en 401
  const est = await onRequest({ request: new Request('https://www.admira.live/puerta/estado', { headers: { Cookie: `${COOKIE}=${c.valor}` } }), env, next: async () => new Response('X') });
  assert.deepEqual({ ok: (await est.json()).ok }, { ok: true });
});

test('hackeo: el dispositivo lee y da latido de SU equipo; no manda órdenes ni habla por otro', async () => {
  const env = await entorno();
  const c = `${COOKIE}=${galleta(await entrar(env, { pc: '03', k: K3 })).split('=')[1]}`;
  const f = async () => ({ ok: false, status: 401, json: async () => ({}) });
  const post = (b) => onRequestPost({ request: new Request('https://admira.live/api/win95/hackeo', { method: 'POST', headers: { Cookie: c, Origin: 'https://admira.live', 'Content-Type': 'application/json' }, body: JSON.stringify(b) }), env, fetchImpl: f });
  assert.equal((await post({ accion: 'latido', pc: '03' })).status, 200);
  assert.equal((await post({ accion: 'latido', pc: '04' })).status, 403);
  for (const b of [{ accion: 'lanzar' }, { accion: 'parar' }, { accion: 'nivel', nivel: 'go' }, { accion: 'velocidad', velocidad: 1000 }]) {
    const r = await post(b); assert.ok([401, 403].includes(r.status), b.accion);
  }
  const g = await onRequestGet({ request: new Request('https://admira.live/api/win95/hackeo', { headers: { Cookie: c } }), env, fetchImpl: f });
  assert.equal(g.status, 200);
  assert.equal((await g.json()).conectados['03'].vivo, true);   // su latido quedó registrado
});

test('revocable por equipo: quitar su alta o subir su gen la invalida', async () => {
  const env = await entorno();
  const c = galleta(await entrar(env, { pc: '03', k: K3 }));
  assert.equal((await pagina(env, '/win95-hackeo-lib.mjs', c)).status, 200);
  env.RECORTE_KV.m.set(KEY_DISPOSITIVOS, JSON.stringify({ '03': { h: await sha256hex(K3), gen: 2, alta: 1 } }));
  _olvidarDispositivos();
  assert.equal((await pagina(env, '/windows95/', c)).status, 401);
  const g = await onRequestGet({ request: new Request('https://admira.live/api/win95/hackeo', { headers: { Cookie: c } }), env, fetchImpl: async () => ({ ok: false, status: 401, json: async () => ({}) }) });
  assert.equal(g.status, 401);
  env.RECORTE_KV.m.delete(KEY_DISPOSITIVOS); _olvidarDispositivos();
  assert.equal((await entrar(env, { pc: '03', k: K3 })).status, 401);
});

test('auth-gate.js ya no acepta el tipo «dispositivo»: pide la cuenta personal de Google (Carlos, 31-dic-2026)', async () => {
  const { readFileSync } = await import('node:fs');
  const g = readFileSync(new URL('./auth-gate.js', import.meta.url), 'utf8');
  assert.doesNotMatch(g, /e\.tipo === "dispositivo"\) \{ entrarAgente/);
  assert.match(g, /e\.tipo === "dispositivo"\) \{ loadGoogle\(\); return; \}/);
});

test('arranque desde el navegador del AdmiraNeXT: no emite cookie de equipo (no pisa la de persona) y lleva a Win95', async () => {
  const env = await entorno();
  const persona = await emitir(S, 'persona', 'csilva@admira.com');
  const nav = (headers) => onRequest({ request: new Request('https://www.admira.live/puerta/dispositivo', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', ...headers }, body: form({ pc: '03', k: K3, a: '/windows95/?pc=03' }) }), env, next: async () => new Response('X') });
  for (const h of [{ Accept: 'text/html,application/xhtml+xml' }, { 'Sec-Fetch-Mode': 'navigate', 'Sec-Fetch-Dest': 'document' }, { Cookie: `${COOKIE}=${persona.valor}`, Accept: 'text/html' }]) {
    const r = await nav(h);
    assert.equal(r.status, 303);
    assert.equal(r.headers.get('location'), '/windows95/?pc=03');
    assert.equal(r.headers.get('set-cookie'), null);
  }
  // Proceso de máquina: sigue recibiendo su cookie de dispositivo.
  const m = await nav({ 'User-Agent': 'admiranext-hackeo-escucha/1' });
  assert.match(m.headers.get('set-cookie') || '', /__Host-admira_puerta=/);
  const mala = await nav({ Accept: 'text/html' , });
  assert.equal(mala.status, 303);
});

test('persona manda: con cookie de persona Win95 y Energía reconocen a Carlos', async () => {
  const env = await entorno();
  const persona = await emitir(S, 'persona', 'csilva@admira.com');
  const r = await pagina(env, '/windows95/', `${COOKIE}=${persona.valor}`);
  assert.equal(r.status, 200);
  assert.equal(await r.text(), 'CONTENIDO');
});

test('arranque de los PCs: abre Win95 con la llave local por formulario POST, sin la llave en la URL ni en pantalla', async () => {
  const { readFileSync } = await import('node:fs');
  const ps = readFileSync(new URL('./fleet/windows/admiranext-modo.ps1', import.meta.url), 'utf8');
  assert.match(ps, /function AbrirWin95/);
  assert.match(ps, /chrome = \{ AbrirWin95 \}/);
  assert.match(ps, /dispositivo\.key/);
  assert.match(ps, /method="post" action="https:\/\/www\.admira\.live\/puerta\/dispositivo"/);
  assert.doesNotMatch(ps, /Write-(Output|Host)[^\n]*\$k\b/);
  assert.doesNotMatch(ps, /\?k=|&k=/);
});
