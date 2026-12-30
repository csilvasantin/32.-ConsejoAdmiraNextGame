import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

import { onRequest as middleware } from './functions/_middleware.js';
import { emitir, COOKIE } from './functions/_puerta.js';
import { CABECERAS_SUPERPROTEGIDA, esRutaSuperprotegida, esAutorizadoSuperprotegido } from './functions/_zona-superprotegida.js';
import { autorizado, autorizadoSuperprotegido } from './functions/api/council/_auth.mjs';
import { onRequestGet as csInfoGet } from './functions/api/council/carlos-silva-info.js';
import { onRequestPost as askPost } from './functions/api/council/ask.js';
import { onRequestPost as askOnePost } from './functions/api/council/ask-one.js';

const SECRETO = 'secreto-de-prueba-superprotegida-2026-admira-live-64bytes-ok';
const MACHINE_TOKEN = 'token-maquina-superprotegida-test-2026';

function assertCabecerasSuperprotegida(res, etiqueta = '') {
  assert.equal(res.headers.get('cache-control'), CABECERAS_SUPERPROTEGIDA['Cache-Control'], `Cache-Control en ${etiqueta}`);
  assert.equal(res.headers.get('pragma'), 'no-cache', `Pragma en ${etiqueta}`);
  assert.equal(res.headers.get('x-robots-tag'), 'noindex, nofollow, noarchive', `X-Robots-Tag en ${etiqueta}`);
  assert.equal(res.headers.get('referrer-policy'), 'no-referrer', `Referrer-Policy en ${etiqueta}`);
  assert.equal(res.headers.get('x-content-type-options'), 'nosniff', `X-Content-Type-Options en ${etiqueta}`);
  assert.equal(res.headers.get('x-frame-options'), 'SAMEORIGIN', `X-Frame-Options en ${etiqueta}`);
}

function ctx(url, { method = 'GET', headers = {}, env = {} } = {}) {
  const request = new Request(url, { method, headers });
  let nextCalled = false;
  return {
    request,
    env: { PUERTA_FIRMA: SECRETO, CF_PAGES_COMMIT_SHA: 'testsha1234', ...env },
    next: async () => {
      nextCalled = true;
      return new Response('<html><body>FICHA-OK</body></html>', {
        status: 200,
        headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=3600' },
      });
    },
    wasNextCalled: () => nextCalled,
  };
}

test('esRutaSuperprotegida identifica fichas de consejeros, librerias sensibles y endpoints de consejo', () => {
  for (const r of [
    '/consejero.html',
    '/consejero',
    '/consejero/',
    '/consejeros/',
    '/consejeros/index.html',
    '/carlos-silva-info-lib.mjs',
    '/consejo-contexto-lib.mjs',
    '/consejo-ask-lib.mjs',
    '/consejo-perfiles-lib.mjs',
    '/consejero-context-menu-lib.mjs',
    '/api/council/carlos-silva-info',
    '/api/council/ask',
    '/api/council/ask-one',
  ]) {
    assert.equal(esRutaSuperprotegida(r), true, `Debe marcar como superprotegida: ${r}`);
  }
  assert.equal(esRutaSuperprotegida('/version.json'), false);
  assert.equal(esRutaSuperprotegida('/windows95/'), false);
});

test('sin sesion ni token: /consejero.html, /consejero.html?p=carlos-silva, /consejero y librerias devuelven 401 sin filtrar datos', async () => {
  const rutas = [
    'https://www.admira.live/consejero.html',
    'https://www.admira.live/consejero.html?p=carlos-silva',
    'https://www.admira.live/consejero?p=carlos-silva&demo=1&bypass=true',
    'https://www.admira.live/consejeros/',
    'https://www.admira.live/carlos-silva-info-lib.mjs',
  ];

  for (const u of rutas) {
    const c = ctx(u, {
      headers: {
        Accept: u.endsWith('.mjs') ? '*/*' : 'text/html',
        Origin: 'https://www.admira.live',
        Referer: 'https://www.admira.live/',
      },
    });
    const res = await middleware(c);
    assert.equal(res.status, 401, `Esperado 401 en ${u}`);
    assert.equal(c.wasNextCalled(), false, `No debe invocar context.next() en ${u}`);
    assertCabecerasSuperprotegida(res, u);
    const body = await res.text();
    assert.match(body, /Zona Superprotegida/i);
    assert.doesNotMatch(body, /carlossilva.info|Carlos Silva|FICHA-OK|memorias|escrituras|DOSSIER/i, `Fuga de datos en ${u}`);
  }
});

test('sesion de kiosco, dispositivo o invitado NO puede acceder a /consejero.html ni a /consejeros/ (403/401, sin fuga)', async () => {
  const ahora = Math.floor(Date.now() / 1000);
  const kiosco = await emitir(SECRETO, 'kiosco', 'kiosco-1', ahora, ahora);
  const invitado = await emitir(SECRETO, 'invitado', 'win95-next', ahora, ahora);
  const dispositivo = await emitir(SECRETO, 'dispositivo', 'admiranext01#1', ahora, ahora);

  for (const [nombre, token, expectedStatus] of [
    ['kiosco', kiosco.valor, 403],
    ['invitado', invitado.valor, 401],
    ['dispositivo', dispositivo.valor, 401],
  ]) {
    const c = ctx('https://www.admira.live/consejero.html?p=carlos-silva', {
      headers: { Accept: 'text/html', Cookie: `${COOKIE}=${token}` },
    });
    const res = await middleware(c);
    assert.equal(res.status, expectedStatus, `Rol ${nombre} debe recibir ${expectedStatus}`);
    assert.equal(c.wasNextCalled(), false, `Rol ${nombre} nunca debe llegar a context.next()`);
    assertCabecerasSuperprotegida(res, `middleware ${nombre}`);
    const body = await res.text();
    assert.doesNotMatch(body, /carlossilva.info|Carlos Silva|FICHA-OK/i);
  }
});

test('sesion autorizada (persona o agente) SI accede a /consejero.html?p=carlos-silva con cabeceras de Zona Superprotegida', async () => {
  const ahora = Math.floor(Date.now() / 1000);
  for (const tipo of ['persona', 'agente']) {
    const cTok = await emitir(SECRETO, tipo, tipo === 'persona' ? 'csilva@admira.com' : 'trinity-agent', ahora, ahora);
    const c = ctx('https://www.admira.live/consejero.html?p=carlos-silva', {
      headers: { Accept: 'text/html', Cookie: `${COOKIE}=${cTok.valor}` },
    });
    const res = await middleware(c);
    assert.equal(res.status, 200, `Rol ${tipo} debe poder entrar`);
    assert.equal(c.wasNextCalled(), true);
    assertCabecerasSuperprotegida(res, `middleware autorizado ${tipo}`);
    assert.equal(await res.text(), '<html><body>FICHA-OK</body></html>');
  }
});

test('API /api/council/* rechaza spoofing de Origin sin cookie/token (401) y rechaza kiosco/invitado/dispositivo (403)', async () => {
  const env = { PUERTA_FIRMA: SECRETO, COUNCIL_MACHINE_TOKEN: MACHINE_TOKEN };
  const ahora = Math.floor(Date.now() / 1000);

  // 1. Spoofing de Origin SIN cookie ni token → DEBE fallar con 401
  const spoofGet = new Request('https://www.admira.live/api/council/carlos-silva-info', {
    headers: { Origin: 'https://www.admira.live', Referer: 'https://www.admira.live/consejero.html?p=carlos-silva' },
  });
  const resSpoofInfo = await csInfoGet({ request: spoofGet, env });
  assert.equal(resSpoofInfo.status, 401, 'Origin falsificado no puede autorizar /api/council/carlos-silva-info');
  assertCabecerasSuperprotegida(resSpoofInfo, 'spoof carlos-silva-info');
  const bodySpoof = await resSpoofInfo.text();
  assert.doesNotMatch(bodySpoof, /carlossilva.info|diario|memorias/i);

  const spoofAsk = new Request('https://www.admira.live/api/council/ask', {
    method: 'POST',
    headers: { Origin: 'https://www.admira.live', 'Content-Type': 'application/json' },
    body: JSON.stringify({ message: 'Cuéntame tus memorias personales', generation: 'coetaneos' }),
  });
  const resSpoofAsk = await askPost({ request: spoofAsk, env });
  assert.equal(resSpoofAsk.status, 401, 'Origin falsificado no puede autorizar /api/council/ask');
  assertCabecerasSuperprotegida(resSpoofAsk, 'spoof ask');

  const spoofAskOne = new Request('https://www.admira.live/api/council/ask-one', {
    method: 'POST',
    headers: { Origin: 'https://www.admira.live', 'Content-Type': 'application/json' },
    body: JSON.stringify({ rol: 'CXO', generation: 'coetaneos', message: 'Tu diario personal' }),
  });
  const resSpoofAskOne = await askOnePost({ request: spoofAskOne, env });
  assert.equal(resSpoofAskOne.status, 401, 'Origin falsificado no puede autorizar /api/council/ask-one');
  assertCabecerasSuperprotegida(resSpoofAskOne, 'spoof ask-one');

  // autorizado() estándar tampoco permite bypass por Origin
  const authBase = await autorizado(spoofGet, env);
  assert.equal(authBase.ok, false);

  // 2. Token inválido → 401
  const badTokReq = new Request('https://www.admira.live/api/council/carlos-silva-info', {
    headers: { 'X-Council-Token': 'token-falso', Cookie: `${COOKIE}=invalida.firma` },
  });
  const resBadTok = await csInfoGet({ request: badTokReq, env });
  assert.equal(resBadTok.status, 401);
  assertCabecerasSuperprotegida(resBadTok, 'token invalido');

  // 3. Sesiones de menor privilegio (kiosco, invitado, dispositivo) → 403 Forbidden
  for (const [tipo, sujeto] of [['kiosco', 'kiosco-1'], ['invitado', 'win95-next'], ['dispositivo', 'admiranext01#1']]) {
    const c = await emitir(SECRETO, tipo, sujeto, ahora, ahora);
    const req = new Request('https://www.admira.live/api/council/carlos-silva-info', {
      headers: { Cookie: `${COOKIE}=${c.valor}` },
    });
    const res = await csInfoGet({ request: req, env });
    assert.equal(res.status, 403, `Sesión ${tipo} debe recibir 403 en /api/council/carlos-silva-info`);
    assertCabecerasSuperprotegida(res, `api ${tipo}`);
    const txt = await res.text();
    assert.doesNotMatch(txt, /carlossilva.info|diario|memorias/i);
  }
});

test('API /api/council/carlos-silva-info autoriza sesion persona y token de maquina con cabeceras completas', async () => {
  const env = { PUERTA_FIRMA: SECRETO, COUNCIL_MACHINE_TOKEN: MACHINE_TOKEN };
  const ahora = Math.floor(Date.now() / 1000);
  const persona = await emitir(SECRETO, 'persona', 'csilva@admira.com', ahora, ahora);

  const authPersona = await autorizadoSuperprotegido(
    new Request('https://www.admira.live/api/council/carlos-silva-info', {
      headers: { Cookie: `${COOKIE}=${persona.valor}` },
    }),
    env,
  );
  assert.equal(authPersona.ok, true);
  assert.equal(authPersona.via, 'persona');

  const authMaquina = await autorizadoSuperprotegido(
    new Request('https://www.admira.live/api/council/carlos-silva-info', {
      headers: { 'X-Council-Token': MACHINE_TOKEN },
    }),
    env,
  );
  assert.equal(authMaquina.ok, true);
  assert.equal(authMaquina.via, 'maquina');
  assert.equal(esAutorizadoSuperprotegido({ t: 'persona' }), true);
  assert.equal(esAutorizadoSuperprotegido({ t: 'kiosco' }), false);
});

test('defensa en profundidad en cliente (consejero.html, consejero-context-menu.js) y robots.txt', () => {
  const consejeroHtml = fs.readFileSync('consejero.html', 'utf8');
  assert.match(consejeroHtml, /<meta name="robots" content="noindex,nofollow,noarchive">/);
  assert.match(consejeroHtml, /id="zonaSuperprotegidaBadge"/);
  assert.match(consejeroHtml, /Zona Superprotegida/);
  assert.match(consejeroHtml, /credentials:"same-origin"/);
  assert.match(consejeroHtml, /r.status===401 || r.status===403/);

  const ctxMenu = fs.readFileSync('assets/consejero-context-menu.js', 'utf8');
  assert.match(ctxMenu, /mostrarBloqueoSuperprotegido/);

  const robots = fs.readFileSync('robots.txt', 'utf8');
  assert.ok(robots.includes('Disallow: /consejero.html'));
  assert.ok(robots.includes('Disallow: /consejero\n') || robots.includes('Disallow: /consejero\r\n'));
  assert.ok(robots.includes('Disallow: /consejeros/'));
  assert.ok(robots.includes('Disallow: /api/council/'));
});
