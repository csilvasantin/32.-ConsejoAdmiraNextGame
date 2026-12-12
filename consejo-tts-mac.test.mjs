// /api/consejo/tts con clones «mac» (12-dic-2026): la voz de Carlos se genera en el Mac Studio (voz.admira.live)
// con secreto compartido; si el Mac falla o tarda, habla la voz de serie de Grok (rex) y la cabecera lo dice.
import test from 'node:test';
import assert from 'node:assert/strict';
import { sintetizar, MAC_TIMEOUT_MS, MAC_TIMEOUT_MAX_MS, MAC_MAX_CHARS, macTimeoutMs } from './functions/api/consejo/tts.js';
import { readFileSync } from 'node:fs';
import { VOCES_REALES, resolverReal } from './consejeros-voces-reales.mjs';

const ENV = { XAI_API_KEY: 'k', ADMIRA_VOZ_MAC_URL: 'https://voz.example/', ADMIRA_VOZ_MAC_SECRET: 's3cr3t-de-prueba' };

function entorno({ mac = 'ok' } = {}) {
  const llamadas = [];
  globalThis.fetch = async (url, init) => {
    const b = JSON.parse(init.body);
    llamadas.push({ url: String(url), body: b, headers: init.headers, signal: init.signal });
    if (String(url).startsWith('https://voz.example')) {
      if (mac === 'caido') throw new TypeError('fetch failed');
      if (mac === 'lento') throw new DOMException('The operation timed out.', 'TimeoutError');
      if (mac === '401') return new Response('{}', { status: 401 });
      return new Response(new Uint8Array(900), { status: 200, headers: { 'content-type': 'audio/mpeg' } });
    }
    return new Response(new Uint8Array(500), { status: 200, headers: { 'content-type': 'audio/mpeg' } });
  };
  const almacen = new Map();
  globalThis.caches = { default: { match: async (r) => almacen.get(r.url) || undefined, put: async (r, resp) => { almacen.set(r.url, resp); } } };
  return { llamadas, almacen };
}
const pedir = (cuerpo, env = ENV, mapa) => sintetizar({ request: new Request('https://x/api/consejo/tts', { method: 'POST', body: JSON.stringify(cuerpo) }), env }, mapa);

test('Carlos está activo como clon mac con su consentimiento (propia, 12-dic-2026)', () => {
  const e = VOCES_REALES['carlos-silva'];
  assert.equal(e.tipo, 'mac');
  assert.equal(e.estado, 'activa');
  assert.equal(e.consentimiento.tipo, 'propia');
  assert.equal(e.consentimiento.quien, 'Carlos Silva Santin');
  assert.equal(e.consentimiento.fecha, '2026-12-12');
  assert.deepEqual(resolverReal('carlos-silva'), { tipo: 'mac', voz: 'carlos' });
  assert.equal(resolverReal('carlos-silva', { 'carlos-silva': { ...e, consentimiento: undefined } }), null);
  assert.equal(resolverReal('carlos-silva', { 'carlos-silva': { ...e, voz: '../x' } }), null);
});

test('Carlos en modo Real llama al Mac con el secreto y devuelve real-clon-mac', async () => {
  const { llamadas } = entorno();
  const r = await pedir({ persona: 'Carlos Silva', text: 'Hola, soy Carlos', modo: 'real' });
  assert.equal(r.status, 200);
  assert.equal(llamadas.length, 1);
  assert.equal(llamadas[0].url, 'https://voz.example/tts');
  assert.equal(llamadas[0].headers['x-admira-voz-secret'], 's3cr3t-de-prueba');
  assert.deepEqual(llamadas[0].body, { text: 'Hola, soy Carlos', voz: 'carlos', lang: 'es' });
  assert.ok(llamadas[0].signal, 'lleva timeout');
  assert.equal(r.headers.get('x-admira-voz'), 'real-clon-mac');
  assert.equal(r.headers.get('x-admira-voice'), 'mac:carlos');
  assert.equal(r.headers.get('content-type'), 'audio/mpeg');
});

test('la segunda vez sale de la caché (sin tocar el Mac) y sigue diciendo real-clon-mac', async () => {
  const { llamadas, almacen } = entorno();
  await pedir({ persona: 'carlos', text: 'Frase fija' });
  const r = await pedir({ persona: 'carlos', text: 'Frase fija' });
  assert.equal(llamadas.length, 1);
  assert.equal(r.headers.get('x-admira-tts-cache'), 'hit');
  assert.equal(r.headers.get('x-admira-voz'), 'real-clon-mac');
  assert.ok([...almacen.keys()][0].startsWith('https://tts.admira.live/mac/v1/'));
});

for (const caso of ['caido', 'lento', '401']) {
  test('si el Mac está ' + caso + ', habla la voz de serie (rex) con real-serie-fallback', async () => {
    const { llamadas, almacen } = entorno({ mac: caso });
    const r = await pedir({ persona: 'Carlos Silva', text: 'Hola' });
    assert.equal(r.status, 200);
    assert.equal(llamadas.length, 2);
    assert.equal(llamadas[1].body.voice_id, 'rex');
    assert.equal(r.headers.get('x-admira-voz'), 'real-serie-fallback');
    assert.equal(r.headers.get('x-admira-voice'), 'rex');
    assert.ok(![...almacen.keys()].some((k) => k.includes('/mac/')), 'el fallo no se cachea como clon');
  });
}

test('sin secretos del Mac o con texto largo no se llama al Mac: voz de serie', async () => {
  for (const [cuerpo, env] of [
    [{ persona: 'carlos', text: 'Hola' }, { XAI_API_KEY: 'k' }],
    [{ persona: 'carlos', text: 'Hello', lang: 'en' }, { XAI_API_KEY: 'k' }],
    [{ persona: 'carlos', text: 'a'.repeat(MAC_MAX_CHARS + 1) }, ENV],
  ]) {
    const { llamadas } = entorno();
    const r = await pedir(cuerpo, env);
    assert.equal(r.status, 200);
    assert.ok(llamadas.every((l) => !l.url.startsWith('https://voz.example')));
    assert.equal(r.headers.get('x-admira-voice'), 'rex');
  }
});

test('con el Mac configurado pero sin clave xAI, Carlos sigue sonando con su clon', async () => {
  entorno();
  const r = await pedir({ persona: 'carlos', text: 'Hola' }, { ADMIRA_VOZ_MAC_URL: ENV.ADMIRA_VOZ_MAC_URL, ADMIRA_VOZ_MAC_SECRET: 'x'.repeat(30) });
  assert.equal(r.headers.get('x-admira-voz'), 'real-clon-mac');
});

test('modo robot nunca llama al Mac', async () => {
  const { llamadas } = entorno();
  assert.equal((await pedir({ persona: 'carlos', text: 'Hola', modo: 'robot' })).status, 409);
  assert.equal(llamadas.length, 0);
});

test('límites razonables: ~12 s para una frase corta, crece con el texto, tope 20 s; 400 caracteres como el Mac', () => {
  assert.ok(Math.abs(macTimeoutMs('x'.repeat(36)) - MAC_TIMEOUT_MS) < 1000);
  assert.ok(macTimeoutMs('x'.repeat(80)) > macTimeoutMs('x'.repeat(20)));
  assert.equal(macTimeoutMs('x'.repeat(400)), MAC_TIMEOUT_MAX_MS);
  assert.ok(MAC_TIMEOUT_MAX_MS <= 20000);
  assert.equal(MAC_MAX_CHARS, 400);
});

test('el cliente espera a Carlos más que a las voces de xAI (24 s > tope del servidor + voz de serie)', () => {
  const src = readFileSync(new URL('./consejeros-voces.js', import.meta.url), 'utf8');
  assert.match(src, /TTS_ESPERA_LENTA\s*=\s*\{\s*"carlos-silva":\s*24000\s*\}/);
  assert.match(src, /TTS_ESPERA_LENTA\[c\.slug\]\)\s*\|\|\s*8000/);
  assert.ok(24000 > MAC_TIMEOUT_MAX_MS + 2000);
});

test('una voz de serie ya cacheada que entra como respaldo del clon dice real-serie-fallback', async () => {
  const { almacen } = entorno({ mac: 'caido' });
  await pedir({ persona: 'carlos', text: 'Hola' }, { XAI_API_KEY: 'k' });          // sin Mac: rex cacheado como real-serie
  const r = await pedir({ persona: 'carlos', text: 'Hola' });                        // con Mac caído: rex desde caché
  assert.equal(r.headers.get('x-admira-tts-cache'), 'hit');
  assert.equal(r.headers.get('x-admira-voz'), 'real-serie-fallback');
  assert.equal(almacen.size, 1);
});

test('los demás consejeros no se tocan: Woz sigue con su voz de serie', async () => {
  const { llamadas } = entorno();
  const r = await pedir({ persona: 'Steve Wozniak', text: 'Hola' });
  assert.equal(llamadas[0].body.voice_id, 'kepler');
  assert.equal(r.headers.get('x-admira-voz'), 'real-serie');
});
