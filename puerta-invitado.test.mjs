// Pase de invitado (8-dic-2026): solo lectura de Win95 con cinco skins, con caducidad, sin abrir el resto de admira.live.
import test from 'node:test';
import assert from 'node:assert/strict';
import { webcrypto as c } from 'node:crypto';
import fs from 'node:fs';
import { emitir, verificar, COOKIE, b64u, esPublico } from './functions/_puerta.js';
import { onRequest } from './functions/_middleware.js';
import { verificarPase, invitadoPuede, SKINS_INVITADO, CLAVE_PUBLICA } from './functions/_invitado.js';

const S = 'firma-de-prueba-invitado-0123456789abcdef012345';
const enc = new TextEncoder();
const par = await c.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
const publica = par.publicKey;
async function pase(o = {}, clave = par.privateKey) {
  const ahora = Math.floor(Date.now() / 1000);
  const cuerpo = b64u(enc.encode(JSON.stringify({ v: 1, j: 'idPrueba01', k: 'next', i: ahora, x: ahora + 90 * 86400, ...o })));
  const firma = await c.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, clave, enc.encode('admira-pase-invitado-v1\0' + cuerpo));
  return cuerpo + '.' + b64u(firma);
}
const publicaReal = await c.subtle.importKey('jwk', { ...CLAVE_PUBLICA }, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
const ok = () => new Response('CONTENIDO');
const ctx = (path, { cookie, method = 'GET', env = { PUERTA_FIRMA: S }, accept } = {}) => ({
  request: new Request('https://www.admira.live' + path, { method, headers: { ...(cookie ? { Cookie: cookie } : {}), ...(accept ? { Accept: accept } : {}) } }), env, next: async () => ok(),
});
const galleta = (r) => { const m = /(__Host-admira_puerta=[^;]+)/.exec(r.headers.get('set-cookie') || ''); return m ? m[1] : ''; };

test('verificarPase: válido, caducado, manipulado, firma ajena, skin o duración fuera de regla, revocado', async () => {
  const ahora = Math.floor(Date.now() / 1000);
  assert.deepEqual(await verificarPase(await pase(), {}, ahora, publica), { skin: 'next', exp: (await verificarPase(await pase(), {}, ahora, publica)).exp, id: 'idPrueba01' });
  assert.equal(await verificarPase(await pase({ x: ahora - 10, i: ahora - 100 }), {}, ahora, publica), null);          // caducado
  assert.equal(await verificarPase(await pase({ k: 'win95' }), {}, ahora, publica), null);                            // skin fuera de las cinco
  assert.equal(await verificarPase(await pase({ x: ahora + 200 * 86400 }), {}, ahora, publica), null);               // demasiado largo
  assert.equal(await verificarPase(await pase({ v: 2 }), {}, ahora, publica), null);
  const otra = await c.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  assert.equal(await verificarPase(await pase({}, otra.privateKey), {}, ahora, publica), null);                       // firmado por otra clave
  const p = await pase(); const [cu, fi] = p.split('.');
  const cuerpoMal = b64u(enc.encode(JSON.stringify({ v: 1, j: 'idPrueba01', k: 'pa-sony', i: ahora, x: ahora + 90 * 86400 })));
  assert.equal(await verificarPase(cuerpoMal + '.' + fi, {}, ahora, publica), null);                                  // cuerpo cambiado
  assert.equal(await verificarPase(cu + '.' + fi.slice(0, -2) + 'AA', {}, ahora, publica), null);                    // firma tocada
  for (const x of ['', 'a.b', 'x'.repeat(500), null, undefined]) assert.equal(await verificarPase(x, {}, ahora, publica), null);
  assert.equal(await verificarPase(p, { PUERTA_INVITADO_REVOCADOS: 'otro, idPrueba01' }, ahora, publica) , null);   // revocado
  assert.equal(await verificarPase(p, {}, ahora, publicaReal), null);                                                // la clave pública del repo no valida pases de otra
});

test('la clave pública del repo es solo pública (sin componente privado)', () => {
  assert.equal(CLAVE_PUBLICA.d, undefined);
  assert.deepEqual(Object.keys(CLAVE_PUBLICA).sort(), ['crv', 'kty', 'x', 'y']);
  const src = fs.readFileSync(new URL('./functions/_invitado.js', import.meta.url), 'utf8');
  assert.doesNotMatch(src, /"d"\s*:|\bd:\s*'/);
});

test('/puerta/invitado: pase malo → 401 sin cookie; método ≠ GET → 405; sin PUERTA_FIRMA → 503', async () => {
  for (const q of ['', '?p=', '?p=abc.def', '?p=' + 'A'.repeat(60) + '.' + 'B'.repeat(86)]) {
    const r = await onRequest(ctx('/puerta/invitado' + q));
    assert.equal(r.status, 401, q); assert.equal(galleta(r), '');
  }
  assert.equal((await onRequest(ctx('/puerta/invitado?p=x', { method: 'POST' }))).status, 405);
  assert.equal((await onRequest(ctx('/puerta/invitado?p=x', { env: {} }))).status, 503);
});

test('alcance: con la cookie de invitado solo se lee Win95 y sus estáticos; el resto de admira.live sigue en 401', async () => {
  const c1 = await emitir(S, 'invitado', 'win95-next');
  const cookie = `${COOKIE}=${c1.valor}`;
  for (const p of ['/windows95/', '/windows95/?skin=next', '/windows95/?skin=pa-netflix', '/windows95/?tema=pa-sony', '/windows95/?theme=pa-universal&x=1', '/windows95/?skin=pa-skydance',
    '/assets/xpaceos/xpaceos-os.js?v=1', '/assets/xpaceos/pa.css', '/assets/win95-crt.css', '/win95-ayuda-lib.mjs', '/guion-pan-lib.mjs']) {
    const r = await onRequest(ctx(p, { cookie })); assert.equal(r.status, 200, p); assert.match(r.headers.get('cache-control'), /private/);
  }
  for (const p of ['/', '/control/', '/interactive', '/escena0/', '/mcp/llms.txt', '/consejeros/', '/failover.js', '/app.flt-100529.js', '/assets/interface-cli.js', '/assets/xpaceos/x.html', '/assets/xpaceos/../../app.js',
    '/windows95/../control/', '/windows95/?skin=win95', '/windows95/?skin=matrix', '/windows95/?skin=', '/control/hackeo-corpus/studio.json', '/chat/neo/', '/windows95%2f..%2fcontrol/']) {
    const r = await onRequest(ctx(p, { cookie, accept: 'text/html' }));
    if (p === '/') {   // portada pública mínima (Carlos, 28-dic-2026): 200 sin contenido privado
      assert.equal(r.status, 200, p); const t = await r.text(); assert.match(t, /ADMIRA_PUERTA/); assert.doesNotMatch(t, /CONTENIDO/); continue;
    }
    assert.equal(r.status, 401, p);
  }
  for (const m of ['POST', 'PUT', 'DELETE', 'PATCH']) assert.equal((await onRequest(ctx('/windows95/', { cookie, method: m }))).status, 401, m);
  assert.equal(invitadoPuede('/windows95/', 'POST'), false);
});

test('la cookie de invitado NO es una sesión: verificar() la rechaza salvo petición expresa; no se renueva', async () => {
  const c1 = await emitir(S, 'invitado', 'win95-next');
  assert.equal(await verificar(S, c1.valor), null);
  assert.equal(await verificar(S, c1.valor, undefined, { dispositivo: true }), null);
  assert.equal((await verificar(S, c1.valor, undefined, { invitado: true })).t, 'invitado');
  assert.ok(c1.maxAge <= 12 * 3600);
  const lejos = Math.floor(Date.now() / 1000) + 13 * 3600;
  assert.equal(await verificar(S, c1.valor, lejos, { invitado: true }), null);   // pasadas 12 h, caducada
  const est = await onRequest(ctx('/puerta/estado', { cookie: `${COOKIE}=${c1.valor}` }));
  assert.equal((await est.json()).tipo, 'invitado');
  const sinCookie = await onRequest(ctx('/', { cookie: `${COOKIE}=${c1.valor}` }));
  assert.equal(sinCookie.status, 200);   // portada pública mínima, no la privada
  const tPortada = await sinCookie.text();
  assert.match(tPortada, /ADMIRA_PUERTA/); assert.doesNotMatch(tPortada, /CONTENIDO/);
  assert.equal((await onRequest(ctx('/control/', { cookie: `${COOKIE}=${c1.valor}` }))).status, 401);
  // Una cookie de invitado de otra firma no sirve.
  const mala = await emitir('otra-firma-de-prueba-0123456789abcdef0123456', 'invitado', 'win95-next');
  assert.equal((await onRequest(ctx('/windows95/', { cookie: `${COOKIE}=${mala.valor}` }))).status, 401);
});

test('flujo completo con la clave pública del repo: no hay pase válido sin la privada; las cinco skins están permitidas', async () => {
  assert.deepEqual([...SKINS_INVITADO], ['next', 'pa-netflix', 'pa-sony', 'pa-universal', 'pa-skydance']);
  assert.equal((await onRequest(ctx('/puerta/invitado?p=' + await pase()))).status, 401);   // firmado con una clave de prueba ≠ la del repo
  assert.equal(esPublico('/windows95/'), false);
});

test('auth-gate: el invitado reconocido por /puerta/estado entra en solo lectura, sin csrf', () => {
  const src = fs.readFileSync(new URL('./auth-gate.js', import.meta.url), 'utf8');
  assert.match(src, /e\.tipo === "invitado"\) \{ entrarAgente\(\{ name: "invitado" \}\)/);
  assert.doesNotMatch(src, /gateCsrf = String\(e/);
});
