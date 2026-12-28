import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { onRequest } from './functions/_middleware.js';
import { emitir, COOKIE } from './functions/_puerta.js';

const S = 'x'.repeat(48);
const PORTADA = '<!DOCTYPE html><html><head><meta name="admiranext-version" content="v" /></head><body><div id="papel-halos" class="papel-halos" aria-hidden="true"></div></body></html>';
const REALES = new Set(['/', '/index.html', '/win95', '/control/', '/hola/', '/consumos.html', '/consejero.html']);
// Simula Cloudflare Pages sin 404.html: cualquier ruta inexistente devuelve index.html con 200 (fallback SPA).
const pages = (path) => REALES.has(path)
  ? new Response(path === '/' || path === '/index.html' ? PORTADA : '<html><body>PAGINA REAL</body></html>', { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' } })
  : path === '/api/consejo/estado' ? new Response('{"ok":true}', { status: 200, headers: { 'Content-Type': 'application/json' } })
  : path === '/robots.txt' ? new Response('User-agent: *\nAllow: /\n', { status: 200, headers: { 'Content-Type': 'text/plain' } })
  : path.startsWith('/api/') || path === '/favicon.ico' || /\.[a-z0-9]+$/i.test(path) || !/\.[a-z0-9]+$/i.test(path)
    ? new Response(PORTADA, { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' } })
    : new Response('nope', { status: 404 });
// Con 404.html publicado, Pages (y env.ASSETS) devuelve 404 real para lo que no existe.
const ASSETS = { fetch: async (req) => {
  const path = new URL(req.url).pathname;
  if (REALES.has(path) || path === '/robots.txt') return new Response('ok', { status: 200, headers: { 'Content-Type': 'text/html' } });
  if (['/win95/', '/xpaceos'].includes(path)) return new Response(null, { status: 308, headers: { Location: '/windows95/' } });
  return new Response('404', { status: 404, headers: { 'Content-Type': 'text/html' } });
} };
const ctx = (path, { cookie, method = 'GET' } = {}) => ({
  request: new Request('https://www.admira.live' + path, { method, headers: { Accept: 'text/html', ...(cookie ? { Cookie: cookie } : {}) } }),
  env: { PUERTA_FIRMA: S, ASSETS },
  next: async () => pages(new URL('https://www.admira.live' + path).pathname),
});
const sesion = async () => `${COOKIE}=${(await emitir(S, 'persona', 'a@b.c')).valor}`;

const privada = (t) => { assert.doesNotMatch(t, /papel-halos/); assert.doesNotMatch(t, /CONTENIDO/); };
const minima = async (r) => {
  assert.equal(r.status, 200);
  assert.equal(r.headers.get('x-robots-tag'), 'index, follow');
  assert.match(r.headers.get('link') || '', /^<https:\/\/www\.admira\.live\/>; rel="canonical"$/);
  assert.match(r.headers.get('cache-control') || '', /no-store/);
  const t = await r.text();
  assert.match(t, /ADMIRA_PUERTA/);
  assert.match(t, /auth-gate\.js\?v=puerta-/);
  assert.match(t, /<meta name="robots" content="index,follow">/);
  assert.match(t, /<link rel="canonical" href="https:\/\/www\.admira\.live\/">/);
  assert.match(t, /<meta name="description"/);
  privada(t);
};

test('portada / sin sesión: 200 con la portada pública mínima indexable, sin HTML privado', async () => {
  await minima(await onRequest(ctx('/')));
  const h = await onRequest(ctx('/', { method: 'HEAD' }));
  assert.equal(h.status, 200);
  assert.equal(h.headers.get('x-robots-tag'), 'index, follow');
  assert.equal(await h.text(), '');
});

test('portada / sin PUERTA_FIRMA: sigue fallando cerrada con 503', async () => {
  const c = ctx('/'); c.env = { ASSETS };
  assert.equal((await onRequest(c)).status, 503);
});

test('portada / con sesión de persona: portada real completa, con noindex', async () => {
  const r = await onRequest(ctx('/', { cookie: await sesion() }));
  assert.equal(r.status, 200);
  assert.match(await r.text(), /papel-halos/);
  assert.match(r.headers.get('x-robots-tag') || '', /noindex/);
});

test('portada / con cookie de invitado o dispositivo (sin alcance sobre /): portada pública mínima', async () => {
  for (const tipo of ['invitado', 'dispositivo']) {
    const cookie = `${COOKIE}=${(await emitir(S, tipo, tipo === 'invitado' ? 'win95-next' : 'pc-03.1')).valor}`;
    await minima(await onRequest(ctx('/', { cookie })));
  }
});

test('/index.html redirige a /', async () => {
  const r = await onRequest(ctx('/index.html'));
  assert.equal(r.status, 301);
  assert.equal(r.headers.get('location'), '/');
});

test('ruta inventada sin sesión: 404 + noindex (no 401)', async () => {
  for (const p of ['/dxxihumn/tgm-panel-survey-login', '/zz-random-404-test', '/dxxihumn/']) {
    const r = await onRequest(ctx(p));
    assert.equal(r.status, 404, p);
    assert.equal(r.headers.get('x-robots-tag'), 'noindex, nofollow, noarchive', p);
    assert.doesNotMatch(await r.text(), /papel-halos/, p);
  }
});

test('zona protegida existente sin sesión: sigue 401 + noindex', async () => {
  for (const p of ['/win95', '/control/', '/hola/', '/consumos.html', '/xpaceos', '/hackeo', '/hub/api']) {
    const r = await onRequest(ctx(p));
    assert.equal(r.status, 401, p);
    assert.match(r.headers.get('x-robots-tag') || '', /noindex/, p);
    assert.doesNotMatch(await r.text(), /PAGINA REAL/, p);
  }
});

test('fallback SPA público (/api/* inexistente, /favicon.ico) pasa a 404', async () => {
  for (const p of ['/api/no-existe', '/favicon.ico', '/assets/nope.png']) {
    const r = await onRequest(ctx(p));
    assert.equal(r.status, 404, p);
    assert.match(r.headers.get('x-robots-tag') || '', /noindex/, p);
  }
});

test('API real pública sigue 200 pero con noindex', async () => {
  const r = await onRequest(ctx('/api/consejo/estado'));
  assert.equal(r.status, 200);
  assert.equal(r.headers.get('x-robots-tag'), 'noindex, nofollow, noarchive');
});

test('con sesión: página real con noindex, ruta inventada 404', async () => {
  const cookie = await sesion();
  const ok = await onRequest(ctx('/win95', { cookie }));
  assert.equal(ok.status, 200);
  assert.equal(await ok.text(), '<html><body>PAGINA REAL</body></html>');
  assert.equal(ok.headers.get('x-robots-tag'), 'noindex, nofollow, noarchive');
  const nf = await onRequest(ctx('/dxxihumn/tgm-panel-survey-login', { cookie }));
  assert.equal(nf.status, 404);
});

test('sitemap.xml público con solo la portada', async () => {
  const r = await onRequest(ctx('/sitemap.xml'));
  assert.equal(r.status, 200);
  const t = await r.text();
  assert.equal((t.match(/<loc>/g) || []).length, 1);
  assert.match(t, /<loc>https:\/\/www\.admira\.live\/<\/loc>/);
});

test('robots.txt no bloquea el rastreo (para que Google lea 404/noindex) y declara el sitemap', () => {
  const t = readFileSync(new URL('./robots.txt', import.meta.url), 'utf8');
  const general = t.split(/\n(?=User-agent:)/).find((b) => /User-agent: \*/.test(b));
  assert.ok(general);
  assert.doesNotMatch(general, /Disallow: \/\s*$/m);
  assert.match(t, /Sitemap: https:\/\/www\.admira\.live\/sitemap\.xml/);
});

test('index.html (portada privada, solo con sesión) sigue con noindex', () => {
  const t = readFileSync(new URL('./index.html', import.meta.url), 'utf8');
  assert.match(t, /<meta name="robots" content="noindex,nofollow,noarchive,nosnippet">/);
});

test('sin sesión no se invoca context.next() en rutas protegidas (ni existentes ni inventadas)', async () => {
  for (const p of ['/win95', '/dxxihumn/tgm-panel-survey-login', '/consejero.html']) {
    let served = false;
    const c = ctx(p);
    c.next = async () => { served = true; return new Response('privado'); };
    await onRequest(c);
    assert.equal(served, false, p);
  }
});
