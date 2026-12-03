import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync, existsSync } from 'node:fs';
import { onRequest } from './functions/_middleware.js';
import { emitir, COOKIE } from './functions/_puerta.js';

const html = readFileSync(new URL('./windows95/index.html', import.meta.url), 'utf8');
const redirects = readFileSync(new URL('./_redirects', import.meta.url), 'utf8');
const headers = readFileSync(new URL('./_headers', import.meta.url), 'utf8');
const routes = ['/xpaceos', '/xpaceos/', '/xpaceOS', '/xpaceOS/'];
const bootstrap = html.match(/<script id="win95-theme-bootstrap">([\s\S]*?)<\/script>/)[1];

function load(route) {
  const classes = new Set(), bodyClasses = new Set(), stageClasses = new Set();
  const side = { textContent: 'Windows 95' }, word = {}, number = {};
  const elements = { stage: { classList: { add: c => stageClasses.add(c) } } };
  const bases = [], ready = [];
  const document = {
    title: 'Vuelta al 95 · AdmiraNeXT',
    documentElement: { classList: { add: c => classes.add(c) } },
    body: { classList: { add: c => bodyClasses.add(c) } },
    head: { appendChild: el => bases.push(el) }, createElement: () => ({}),
    getElementById: id => elements[id],
    querySelector: () => side,
    querySelectorAll: sel => sel.includes('.wname') ? [word] : [number],
    addEventListener: (event, fn) => { if (event === 'DOMContentLoaded') ready.push(fn); },
  };
  vm.runInNewContext(bootstrap, { document, location: new URL(route, 'https://www.admira.live'), URL });
  ready.forEach(fn => fn());
  return { document, classes, bodyClasses, stageClasses, side, word, number, bases };
}

test('las cuatro rutas reutilizan el HTML, los recursos y las cabeceras privadas del SO', () => {
  for (const route of routes) {
    assert.ok(redirects.split('\n').some(line => {
      const [from, to, status] = line.trim().split(/\s+/);
      return from === route && to === '/windows95/index.html' && status === '200';
    }), route);
    assert.ok(headers.includes(route + '\n  Cache-Control: private, no-store'), route);
  }
  assert.equal(existsSync(new URL('./xpaceos/index.html', import.meta.url)), false);
});

test('XpaceOS arranca Matrix sin query, con título y marca propios y recursos canónicos', () => {
  for (const route of routes) {
    const r = load(route);
    assert.ok(r.classes.has('theme-matrix'), route);
    assert.ok(r.bodyClasses.has('theme-matrix'), route);
    assert.ok(r.stageClasses.has('theme-matrix'), route);
    assert.equal(r.document.title, 'XpaceOS · AdmiraNeXT');
    assert.equal(r.side.textContent, 'XpaceOS');
    assert.equal(r.word.textContent, 'XpaceOS');
    assert.equal(r.number.textContent, '');
    assert.equal(new URL('icons/mypc.png', new URL(r.bases[0].href, 'https://www.admira.live')).pathname, '/windows95/icons/mypc.png');
  }
});

test('Win95 conserva su aspecto y marca; sus parámetros Matrix siguen funcionando', () => {
  for (const route of ['/win95', '/win95/', '/windows95/', '/xpaceos/otra']) {
    const r = load(route);
    assert.equal(r.classes.has('theme-matrix'), false, route);
    assert.equal(r.document.title, 'Vuelta al 95 · AdmiraNeXT');
    assert.equal(r.side.textContent, 'Windows 95');
    assert.equal(r.bases.length, 0);
  }
  for (const query of ['?tema=matrix', '?matrix=1', '?theme=matrix']) {
    const r = load('/win95' + query);
    assert.ok(r.classes.has('theme-matrix'));
    assert.equal(r.side.textContent, 'Windows 95');
  }
});

test('XpaceOS exige la misma cookie y admite una sesión de agente de solo lectura', async () => {
  const secret = crypto.randomUUID();
  const { valor } = await emitir(secret, 'agente', 'TrinityMBP14');
  for (const route of [...routes, '/win95']) {
    let served = 0;
    const context = {
      env: { PUERTA_FIRMA: secret },
      next: async () => { served++; return new Response(html, { headers: { 'Cache-Control': 'private, no-store' } }); },
      request: new Request('https://www.admira.live' + route),
    };
    const denied = await onRequest(context);
    assert.equal(denied.status, 401, route);
    assert.equal(served, 0);
    assert.match(await denied.text(), /ADMIRA_PUERTA/);
    context.request = new Request(context.request.url, { headers: { Cookie: COOKIE + '=' + valor } });
    const allowed = await onRequest(context);
    assert.equal(allowed.status, 200);
    assert.equal(await allowed.text(), html);
    assert.match(allowed.headers.get('Cache-Control'), /no-store/);
    assert.equal(served, 1);
  }
});
