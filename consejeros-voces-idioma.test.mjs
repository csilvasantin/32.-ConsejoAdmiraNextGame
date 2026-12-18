// Idioma de los consejeros es/en (12-dic-2026, Carlos t42u): la voz habla castellano o inglés según
// localStorage admira_idioma_consejeros ('es'|'en', por defecto 'es'; ?lang=en para pruebas) y el evento admira:idioma.
// Servidor: lang a xAI («en» / «es-ES») y al Mac (Chatterbox «en» / «es»), con caché separada por idioma.
import test from 'node:test';
import assert from 'node:assert/strict';
import { sintetizar } from './functions/api/consejo/tts.js';
import { readFileSync } from 'node:fs';

let store = {};
const oyentes = {};
globalThis.localStorage = { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } };
globalThis.addEventListener = (n, f) => { (oyentes[n] = oyentes[n] || []).push(f); };
globalThis.location = { search: '', origin: 'https://www.admira.live', protocol: 'https:' };
globalThis.document = { addEventListener() {}, hidden: false };
const fetchLog = [];
globalThis.fetch = async (url, init) => {
  fetchLog.push({ url: String(url), body: init && init.body ? JSON.parse(init.body) : null });
  if (/yokup/.test(String(url))) return { ok: true, json: async () => ({ ok: true, customize: {} }) };
  return { ok: true, status: 200, blob: async () => new Blob([new Uint8Array(400)], { type: 'audio/mpeg' }) };
};
globalThis.Audio = class { constructor() { this.paused = true; this.duration = 2; } play() { this.paused = false; setTimeout(() => this.onplay && this.onplay(), 0); return Promise.resolve(); } pause() {} };
globalThis.URL.createObjectURL = () => 'blob:x';
globalThis.URL.revokeObjectURL = () => {};
const spoken = [];
globalThis.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } };
let vocesNavegador = [];
globalThis.speechSynthesis = {
  getVoices: () => vocesNavegador, cancel() {},
  speak(u) { spoken.push(u); setTimeout(() => { u.onstart && u.onstart(); u.onend && u.onend(); }, 0); },
};
await import('./consejeros-voces.js');
const V = globalThis.AdmiraVoces;
const v = (name, lang) => ({ name, lang, voiceURI: name, localService: true });
vocesNavegador = [v('Pablo', 'es-ES'), v('Mónica', 'es-ES'), v('Jorge', 'es-ES'), v('Samantha', 'en-US'), v('Daniel', 'en-GB'), v('Alex', 'en-US'), v('Karen', 'en-AU'), v('Moira', 'en-IE')];
V._setVoicesForTest(vocesNavegador);
const espera = (ms = 30) => new Promise(r => setTimeout(r, ms));
const reset = () => { store = {}; location.search = ''; fetchLog.length = 0; spoken.length = 0; V.stop(); };
const post = () => fetchLog.filter(f => /\/api\/consejo\/tts/.test(f.url));

test('por defecto el idioma es es; lee admira_idioma_consejeros; ?lang= para pruebas; valores raros → es', () => {
  reset();
  assert.equal(V.idioma(), 'es');
  assert.deepEqual(V.IDIOMAS, ['es', 'ca', 'en']);
  store.admira_idioma_consejeros = 'en';
  assert.equal(V.idioma(), 'en');
  store.admira_idioma_consejeros = 'fr';
  assert.equal(V.idioma(), 'es');
  store.admira_idioma_consejeros = 'es';
  location.search = '?lang=en';
  assert.equal(V.idioma(), 'en');
  location.search = '?lang=both';   // escena 0 usa otros valores: se ignoran
  assert.equal(V.idioma(), 'es');
});

test('Real: el cliente manda lang es-ES por defecto y en-US con el ajuste en', async () => {
  reset();
  V.speak('Carlos Silva', 'Hola equipo'); await espera();
  assert.equal(post().at(-1).body.lang, 'es-ES');
  store.admira_idioma_consejeros = 'en';
  V.speak('Carlos Silva', 'Hi team'); await espera();
  assert.equal(post().at(-1).body.lang, 'en-US');
  assert.equal(post().at(-1).body.modo, 'real');
  V.speak('Carlos Silva', 'Hola', { lang: 'es-ES' }); await espera();   // opts.lang explícito manda
  assert.equal(post().at(-1).body.lang, 'es-ES');
});

test('el evento admira:idioma avisa a los oyentes y la siguiente locución usa el idioma nuevo', async () => {
  reset();
  const avisos = [];
  V.onIdioma(i => avisos.push(i));
  store.admira_idioma_consejeros = 'en';
  (oyentes['admira:idioma'] || []).forEach(f => f({ detail: { idioma: 'en' } }));
  assert.deepEqual(avisos, ['en']);
  V.speak('Steve Wozniak', 'Hello'); await espera();
  assert.equal(post().at(-1).body.lang, 'en-US');
  delete store.admira_idioma_consejeros;
  (oyentes['admira:idioma'] || []).forEach(f => f({ detail: { idioma: 'es' } }));
  assert.equal(V.idioma(), 'es');
});

test('Robot: en inglés elige una voz en-US/en-GB del género del consejero; en español, la de siempre', async () => {
  reset();
  store.admira_voz_modo = 'robot';
  store.admira_idioma_consejeros = 'en';
  V.speak('Steve Wozniak', 'Hello team'); await espera();
  assert.equal(post().length, 0, 'robot no llama al servidor');
  const u = spoken.at(-1);
  assert.match(u.voice.lang, /^en-(US|GB)$/);
  assert.match(u.lang, /^en-(US|GB)$/);
  assert.equal(u.voice.name === 'Karen' || u.voice.name === 'Samantha', false, 'Woz es masculino: no una voz femenina');
  V.speak('Mira Murati', 'Hello team'); await espera();
  assert.equal(spoken.at(-1).voice.name, 'Samantha');   // única femenina en-US/en-GB
  store.admira_idioma_consejeros = 'es';
  V.speak('Steve Wozniak', 'Hola equipo'); await espera();
  assert.match(spoken.at(-1).voice.lang, /^es/);
  assert.equal(spoken.at(-1).lang, 'es-ES');
});

test('Robot en inglés habla aunque no haya voces en español; sin voz inglesa, lo decide el navegador por u.lang', async () => {
  reset();
  store.admira_voz_modo = 'robot'; store.admira_idioma_consejeros = 'en';
  V._setVoicesForTest([v('Daniel', 'en-GB')]);
  assert.equal(V.puedeHablar('Steve Wozniak'), true);
  V.speak('Steve Wozniak', 'Hello'); await espera();
  assert.equal(spoken.at(-1).voice.name, 'Daniel');
  // sin ninguna voz inglesa instalada: habla igualmente con u.lang en-US y el navegador elige (voz vacía)
  V._setVoicesForTest([v('Pablo', 'es-ES')]);
  assert.equal(V.puedeHablar('Steve Wozniak'), false);
  V.speak('Steve Wozniak', 'Hello'); await espera();
  assert.equal(spoken.at(-1).lang, 'en-US');
  assert.equal(spoken.at(-1).voice, null);
  V._setVoicesForTest(vocesNavegador);
});

test('el preview en inglés usa una frase en inglés', async () => {
  reset();
  store.admira_voz_modo = 'robot'; store.admira_idioma_consejeros = 'en';
  V.preview('Steve Jobs'); await espera();
  assert.match(spoken.at(-1).text, /I'm Steve Jobs/);
});

// ── servidor ─────────────────────────────────────────────────────────────────────────────────────────────────
const ENV = { XAI_API_KEY: 'k', ADMIRA_VOZ_MAC_URL: 'https://voz.example/', ADMIRA_VOZ_MAC_SECRET: 's3cr3t-de-prueba' };
function entorno() {
  const llamadas = [];
  globalThis.fetch = async (url, init) => {
    llamadas.push({ url: String(url), body: JSON.parse(init.body) });
    return new Response(new Uint8Array(900), { status: 200, headers: { 'content-type': 'audio/mpeg' } });
  };
  const almacen = new Map();
  globalThis.caches = { default: { match: async (r) => almacen.get(r.url) || undefined, put: async (r, resp) => { almacen.set(r.url, resp); } } };
  return { llamadas, almacen };
}
const pedir = (cuerpo, env = ENV) => sintetizar({ request: new Request('https://x/api/consejo/tts', { method: 'POST', body: JSON.stringify(cuerpo) }), env });

test('servidor: Carlos en inglés va al Mac con lang en; en castellano, lang es', async () => {
  const { llamadas } = entorno();
  const r = await pedir({ persona: 'Carlos Silva', text: 'Hi team', lang: 'en-US' });
  assert.equal(r.headers.get('x-admira-voz'), 'real-clon-mac');
  assert.equal(r.headers.get('x-admira-lang'), 'en');
  assert.deepEqual(llamadas[0].body, { text: 'Hi team', voz: 'carlos', lang: 'en' });
  const r2 = await pedir({ persona: 'Carlos Silva', text: 'Hola equipo', lang: 'es-ES' });
  assert.equal(r2.headers.get('x-admira-lang'), 'es');
  assert.deepEqual(llamadas[1].body, { text: 'Hola equipo', voz: 'carlos', lang: 'es' });
  await pedir({ persona: 'Carlos Silva', text: 'Hola equipo, sin lang' });   // sin lang: castellano como siempre
  assert.equal(llamadas[2].body.lang, 'es');
});

test('servidor: Grok recibe language «en» o «es-ES» (nunca «es» a secas ni «en-US»)', async () => {
  const { llamadas } = entorno();
  await pedir({ persona: 'Steve Wozniak', text: 'Hello', lang: 'en-US' });
  await pedir({ persona: 'Steve Wozniak', text: 'Hola', lang: 'es' });
  await pedir({ persona: 'Steve Wozniak', text: 'Hola otra', lang: 'es_ES' });
  await pedir({ persona: 'Steve Wozniak', text: 'Hola mx', lang: 'es-MX' });
  await pedir({ persona: 'Steve Wozniak', text: 'Sin lang' });
  assert.deepEqual(llamadas.map(l => l.body.language), ['en', 'es-ES', 'es-ES', 'es-MX', 'es-ES']);
});

test('servidor: la caché separa es y en (mismo texto, distinto idioma)', async () => {
  const { llamadas, almacen } = entorno();
  await pedir({ persona: 'Carlos Silva', text: 'Hola', lang: 'es-ES' });
  await pedir({ persona: 'Carlos Silva', text: 'Hola', lang: 'en-US' });
  assert.equal(llamadas.length, 2);
  assert.equal(almacen.size, 2);
  const r = await pedir({ persona: 'Carlos Silva', text: 'Hola', lang: 'en' });
  assert.equal(llamadas.length, 2);
  assert.equal(r.headers.get('x-admira-tts-cache'), 'hit');
  entorno();
  await pedir({ persona: 'Steve Wozniak', text: 'Hola', lang: 'es-ES' });
  const e2 = entorno();
  await pedir({ persona: 'Steve Wozniak', text: 'Hola', lang: 'en' });
  assert.equal(e2.llamadas.length, 1, 'Grok en inglés no sale de la caché del castellano');
});

test('servidor: si el Mac cae en inglés, habla la voz de serie de Grok en inglés', async () => {
  const llamadas = [];
  globalThis.fetch = async (url, init) => {
    llamadas.push({ url: String(url), body: JSON.parse(init.body) });
    if (String(url).startsWith('https://voz.example')) throw new TypeError('fetch failed');
    return new Response(new Uint8Array(500), { status: 200, headers: { 'content-type': 'audio/mpeg' } });
  };
  globalThis.caches = undefined;
  const r = await pedir({ persona: 'Carlos Silva', text: 'Hi', lang: 'en' });
  assert.equal(r.headers.get('x-admira-voz'), 'real-serie-fallback');
  assert.equal(llamadas[1].body.voice_id, 'rex');
  assert.equal(llamadas[1].body.language, 'en');
});


// Catalán en los consejeros (Carlos, 18-dic-2026 10:43, desde AdmiraNeXT03, pt551u): «podemos añadir el catalan en los consejeros».
test('catalán: IDIOMAS incluye ca; ?lang=ca y admira_idioma_consejeros=ca-ES dan ca', () => {
  reset();
  assert.ok(V.IDIOMAS.includes('ca'));
  store.admira_idioma_consejeros = 'ca';
  assert.equal(V.idioma(), 'ca');
  store.admira_idioma_consejeros = 'ca-ES';
  assert.equal(V.idioma(), 'ca');
  delete store.admira_idioma_consejeros;
  location.search = '?lang=ca';
  assert.equal(V.idioma(), 'ca');
  location.search = '';
});

test('catalán: solo voz catalana del navegador (ca-*); Mira solo con voz femenina catalana; sin voz catalana no habla', () => {
  reset();
  V._setVoicesForTest([
    { name: 'Microsoft Pablo - Spanish (Spain)', lang: 'es-ES' },
    { name: 'Microsoft Laura - Spanish (Spain)', lang: 'es-ES' },
  ]);
  assert.equal(V._vozCatalana({ slug: 'steve-jobs', genero: 'm' }), null);
  assert.equal(V.puedeHablar('Steve Jobs', { lang: 'ca-ES' }), false);
  V._setVoicesForTest([
    { name: 'Microsoft Pablo - Spanish (Spain)', lang: 'es-ES' },
    { name: 'Microsoft Herena - Catalan (Spain)', lang: 'ca-ES' },
    { name: 'Jordi Català', lang: 'ca-ES' },
  ]);
  const jobs = V._vozCatalana({ slug: 'steve-jobs', genero: 'm' });
  assert.ok(jobs && /^ca/i.test(jobs.lang));
  assert.equal(V._vozCatalana({ slug: 'mira-murati', genero: 'f' }).name, 'Microsoft Herena - Catalan (Spain)');
  assert.equal(V.puedeHablar('Mira Murati', { lang: 'ca-ES' }), true);
  V._setVoicesForTest([{ name: 'Jordi Català', lang: 'ca-ES' }]);
  assert.equal(V._vozCatalana({ slug: 'mira-murati', genero: 'f' }), null);
  assert.equal(V.puedeHablar('Mira Murati', { lang: 'ca' }), false);
});

test('catalán: si solo hay Herena (femenina), los consejeros la usan y Mira también', () => {
  reset();
  V._setVoicesForTest([{ name: 'Microsoft Herena - Catalan (Spain)', lang: 'ca-ES' }]);
  assert.equal(V._vozCatalana({ slug: 'steve-jobs', genero: 'm' }).name, 'Microsoft Herena - Catalan (Spain)');
  assert.equal(V.puedeHablar('Steve Jobs', { lang: 'ca-ES' }), true);
  assert.equal(V._vozCatalana({ slug: 'mira-murati', genero: 'f' }).name, 'Microsoft Herena - Catalan (Spain)');
  V._setVoicesForTest([{ name: 'Montserrat', lang: 'ca-ES' }, { name: 'Jordi Català', lang: 'ca-ES' }]);
  assert.equal(V._vozCatalana({ slug: 'mira-murati', genero: 'f' }).name, 'Montserrat');
});
test('catalán: /api/consejo/tts responde 422 porque Grok TTS no tiene catalán', () => {
  const src = readFileSync(new URL('./functions/api/consejo/tts.js', import.meta.url), 'utf8');
  assert.match(src, /if \(\/\^ca\(-\|\$\)\/i\.test\(lang\)\) return json\(/);
});
