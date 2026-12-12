// /api/consejo/tts con modo Real / Robot y clones (12-dic-2026): clon activo con consentimiento, caída a la voz de serie, caché sin mezclar.
import test from 'node:test';
import assert from 'node:assert/strict';
import { sintetizar } from './functions/api/consejo/tts.js';
import { VOCES_REALES, resolverReal, consentimientoValido, consejerosConClon } from './consejeros-voces-reales.mjs';

const CONSENT = { tipo: 'propia', quien: 'Carlos Silva Santin', fecha: '2026-12-12', nota: 'su propia voz' };
const MAPA = { 'steve-wozniak': { voice_id: 'clon1234', estado: 'activa', consentimiento: CONSENT } };

function entorno({ rechazaClon = false } = {}) {
  const llamadas = [];
  globalThis.fetch = async (url, init) => {
    const b = JSON.parse(init.body); llamadas.push(b);
    if (rechazaClon && b.voice_id === 'clon1234') return new Response('no', { status: 400 });
    return new Response(new Uint8Array(500), { status: 200, headers: { 'content-type': 'audio/mpeg' } });
  };
  const almacen = new Map();
  globalThis.caches = { default: { match: async (r) => almacen.get(r.url) || undefined, put: async (r, resp) => { almacen.set(r.url, resp); } } };
  return { llamadas, almacen };
}
const pedir = (cuerpo, mapa) => sintetizar({ request: new Request('https://x/api/consejo/tts', { method: 'POST', body: JSON.stringify(cuerpo) }), env: { XAI_API_KEY: 'k' } }, mapa);

test('en el mapa de voces reales solo está Carlos (clon mac): el resto, Real = voz de serie de Grok', async () => {
  assert.deepEqual(Object.keys(VOCES_REALES), ['carlos-silva']);
  const { llamadas } = entorno();
  const r = await pedir({ persona: 'Steve Wozniak', text: 'Hola' });   // sin modo = real
  assert.equal(r.status, 200);
  assert.equal(llamadas[0].voice_id, 'kepler');
  assert.equal(r.headers.get('x-admira-voice'), 'kepler');
  assert.equal(r.headers.get('x-admira-voz'), 'real-serie');
});

test('modo robot no llama a xAI (409): la voz es la del navegador', async () => {
  const { llamadas } = entorno();
  const r = await pedir({ persona: 'woz', text: 'Hola', modo: 'robot' });
  assert.equal(r.status, 409);
  assert.equal(llamadas.length, 0);
});

test('con clon activo y consentimiento se usa el clon (velocidad 1) y la cabecera lo dice', async () => {
  const { llamadas } = entorno();
  const r = await pedir({ persona: 'Steve Wozniak', text: 'Hola', modo: 'real' }, MAPA);
  assert.equal(llamadas[0].voice_id, 'clon1234');
  assert.equal(llamadas[0].speed, 1);
  assert.equal(r.headers.get('x-admira-voice'), 'clon1234');
  assert.equal(r.headers.get('x-admira-voz'), 'real-clon');
});

test('si xAI rechaza el clon, se reintenta con la voz de serie (cabecera real-serie-fallback)', async () => {
  const { llamadas } = entorno({ rechazaClon: true });
  const r = await pedir({ persona: 'Steve Wozniak', text: 'Hola', modo: 'real' }, MAPA);
  assert.equal(r.status, 200);
  assert.deepEqual(llamadas.map(l => l.voice_id), ['clon1234', 'kepler']);
  assert.equal(r.headers.get('x-admira-voz'), 'real-serie-fallback');
});

test('la caché no mezcla clon y serie (la firma lleva el voice_id usado)', async () => {
  const { almacen, llamadas } = entorno();
  await pedir({ persona: 'Steve Wozniak', text: 'Misma frase' });
  await pedir({ persona: 'Steve Wozniak', text: 'Misma frase' }, MAPA);
  assert.equal(almacen.size, 2);
  assert.equal(llamadas.length, 2);
  const r3 = await pedir({ persona: 'Steve Wozniak', text: 'Misma frase' }, MAPA);   // ahora sí, desde caché y con su clon
  assert.equal(llamadas.length, 2);
  assert.equal(r3.headers.get('x-admira-tts-cache'), 'hit');
  assert.equal(r3.headers.get('x-admira-voice'), 'clon1234');
});

test('sin clave o con persona desconocida sigue igual (503 / 400)', async () => {
  entorno();
  const r = await sintetizar({ request: new Request('https://x/t', { method: 'POST', body: JSON.stringify({ persona: 'Steve Wozniak', text: 'Hola' }) }), env: {} });
  assert.equal(r.status, 503);
  assert.equal((await pedir({ persona: 'nadie', text: 'Hola' })).status, 400);
});

test('resolverReal: solo estado activa + voice_id válido + consentimiento completo', () => {
  assert.deepEqual(resolverReal('steve-wozniak', MAPA), { voice_id: 'clon1234' });
  assert.equal(resolverReal('steve-jobs', MAPA), null);
  const mal = (e) => resolverReal('x', { x: e });
  assert.equal(mal({ voice_id: 'clon1234', estado: 'pendiente', consentimiento: CONSENT }), null);
  assert.equal(mal({ voice_id: 'clon1234', estado: 'desactivada', consentimiento: CONSENT }), null);
  assert.equal(mal({ voice_id: 'clon1234', estado: 'activa' }), null, 'sin consentimiento no suena');
  assert.equal(mal({ voice_id: 'clon1234', estado: 'activa', consentimiento: { tipo: 'propia', quien: '', fecha: '2026-12-12' } }), null);
  assert.equal(mal({ voice_id: 'clon1234', estado: 'activa', consentimiento: { tipo: 'verbal', quien: 'x', fecha: '2026-12-12' } }), null);
  assert.equal(mal({ voice_id: '../x', estado: 'activa', consentimiento: CONSENT }), null);
  assert.equal(consentimientoValido(CONSENT), true);
  assert.deepEqual(consejerosConClon(MAPA), ['steve-wozniak']);
});
