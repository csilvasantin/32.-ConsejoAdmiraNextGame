// Modo de voz «Voz: Real / Robot» (12-dic-2026, Carlos t35u/t36u): cliente AdmiraVoces con motor Grok disponible.
import test from 'node:test';
import assert from 'node:assert/strict';

let store = {};
globalThis.localStorage = { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } };
globalThis.document = { addEventListener() {}, hidden: false };   // hay «document»: puedeGrok() = true
const fetchLog = [];
let fetchModo = 'ok';
globalThis.fetch = async (url, init) => {
  fetchLog.push({ url: String(url), body: init && init.body ? JSON.parse(init.body) : null });
  if (/yokup/.test(String(url))) return { ok: true, json: async () => ({ ok: true, customize: {} }) };
  if (fetchModo === '503') return { ok: false, status: 503, blob: async () => new Blob([]) };
  return { ok: true, status: 200, blob: async () => new Blob([new Uint8Array(400)], { type: 'audio/mpeg' }) };
};
const audios = [];
globalThis.Audio = class {
  constructor() { this.paused = true; this.ended = false; this.duration = 3.2; audios.push(this); }
  play() { this.paused = false; setTimeout(() => this.onplay && this.onplay(), 0); return Promise.resolve(); }
  pause() { this.paused = true; this.pausado = true; }
};
globalThis.URL.createObjectURL = () => 'blob:fake';
globalThis.URL.revokeObjectURL = () => {};
const spoken = [];
globalThis.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } };
globalThis.speechSynthesis = {
  getVoices: () => [], cancel() {},
  speak(u) { spoken.push(u); setTimeout(() => { u.onstart && u.onstart(); u.onend && u.onend(); }, 0); },
};
await import('./consejeros-voces.js');
const V = globalThis.AdmiraVoces;
const v = (name, lang) => ({ name, lang, voiceURI: name, localService: true });
V._setVoicesForTest([v('Pablo', 'es-ES'), v('Mónica', 'es-ES'), v('Jorge', 'es-ES'), v('Reed (Español (España))', 'es-ES')]);
const espera = (ms = 30) => new Promise(r => setTimeout(r, ms));
const reset = () => { store = {}; fetchLog.length = 0; spoken.length = 0; audios.length = 0; fetchModo = 'ok'; V.stop(); };

test('por defecto el modo es Real, global y por consejero', () => {
  reset();
  assert.equal(V.modoGlobal(), 'real');
  assert.equal(V.modoDe('Steve Wozniak'), 'real');
  assert.equal(V.modoPropio('Steve Wozniak'), '');
  assert.deepEqual(V.MODOS, ['real', 'robot']);
  assert.equal(V.motorDe('Steve Wozniak'), 'grok');
  assert.equal(V.motor(), 'grok');
});

test('el modo global y el de cada consejero se guardan con admira_voz_modo / admira_voz_modo_<slug>', () => {
  reset();
  V.setModoGlobal('robot');
  assert.equal(store.admira_voz_modo, 'robot');
  assert.equal(V.modoDe('Warren Buffett'), 'robot');
  assert.equal(V.motorDe('Warren Buffett'), 'navegador');
  V.setModoDe('Steve Wozniak', 'real');   // el consejero manda sobre el global
  assert.equal(store.admira_voz_modo_steve_wozniak, undefined);
  assert.equal(store['admira_voz_modo_steve-wozniak'], 'real');
  assert.equal(V.modoDe('Steve Wozniak'), 'real');
  assert.equal(V.modoDe('Warren Buffett'), 'robot');
  V.setModoDe('Steve Wozniak', null);   // vuelve a heredar
  assert.equal(V.modoPropio('Steve Wozniak'), '');
  assert.equal(V.modoDe('Steve Wozniak'), 'robot');
  V.setModoGlobal('real');   // Real es el valor por defecto: no se guarda nada
  assert.equal('admira_voz_modo' in store, false);
  V.setModoGlobal('basura');
  assert.equal(V.modoGlobal(), 'real');
});

test('Real: pide /api/consejo/tts con modo:"real" y suena el audio; onstart trae la duración', async () => {
  reset();
  let info = null, fin = false;
  assert.equal(V.speak('Steve Wozniak', 'Hola, soy Woz.', { onstart: (p, i) => { info = i; }, onend: () => { fin = true; } }), true);
  await espera();
  const tts = fetchLog.filter(f => /api\/consejo\/tts$/.test(f.url));
  assert.equal(tts.length, 1);
  assert.equal(tts[0].body.modo, 'real');
  assert.equal(tts[0].body.persona, 'Steve Wozniak');
  assert.equal(spoken.length, 0, 'sin speechSynthesis en modo Real');
  assert.equal(info.motor, 'grok');
  assert.equal(info.duracionMs, 3200);
  assert.ok(info.audio === audios[0]);
  audios[0].onended();
  assert.equal(fin, true);
});

test('Robot: speechSynthesis (el robot de siempre), sin llamar al servidor, y onboundary sigue funcionando', async () => {
  reset();
  V.setModoGlobal('robot');
  let info = null; const bounds = [];
  assert.equal(V.speak('Steve Wozniak', 'Hola, soy Woz.', { onstart: (p, i) => { info = i; }, onboundary: b => bounds.push(b) }), true);
  await espera();
  assert.equal(fetchLog.filter(f => /consejo\/tts/.test(f.url)).length, 0);
  assert.equal(spoken.length, 1);
  assert.equal(spoken[0].text, 'Hola, soy Woz.');
  assert.equal(info.motor, 'navegador');
  assert.equal(typeof spoken[0].onboundary, 'function');
});

test('modo por consejero y opts.modo mandan sobre el global', async () => {
  reset();
  V.setModoGlobal('robot'); V.setModoDe('Elon Musk', 'real');
  V.speak('Elon Musk', 'Hola.', {}); await espera();
  assert.equal(fetchLog.filter(f => /consejo\/tts/.test(f.url)).length, 1);
  assert.equal(spoken.length, 0);
  reset(); V.setModoGlobal('robot');
  V.speak('Steve Wozniak', 'Hola.', { modo: 'real' }); await espera();
  assert.equal(fetchLog.filter(f => /consejo\/tts/.test(f.url)).length, 1);
  reset(); V.setModoGlobal('real');
  V.speak('Steve Wozniak', 'Hola.', { modo: 'robot' }); await espera();
  assert.equal(fetchLog.filter(f => /consejo\/tts/.test(f.url)).length, 0);
  assert.equal(spoken.length, 1);
});

test('Real con el servidor caído: cae a la voz del navegador, como siempre', async () => {
  reset(); fetchModo = '503';
  let fin = false;
  V.speak('Steve Wozniak', 'Hola.', { onend: () => { fin = true; } });
  await espera(60);
  assert.equal(fetchLog.filter(f => /consejo\/tts/.test(f.url)).length, 1);
  assert.equal(spoken.length, 1);
  assert.equal(fin, true);
});

test('stop() corta el audio al instante y una locución nueva sustituye a la anterior', async () => {
  reset();
  V.speak('Steve Wozniak', 'Primera.', {}); await espera();
  const a1 = audios[0]; assert.equal(a1.paused, false);
  V.stop();
  assert.equal(a1.pausado, true);
  assert.equal(V.speaking(), false);
  V.speak('Steve Wozniak', 'Segunda.', {}); await espera();
  V.speak('Steve Wozniak', 'Tercera.', {}); await espera();
  assert.equal(audios[1].pausado, true, 'la segunda se corta al empezar la tercera');
});

test('puedeHablar: en Robot exige voz del navegador; en Real basta el servidor', () => {
  reset();
  assert.equal(V.puedeHablar('Steve Wozniak'), true);
  V._setVoicesForTest([]);
  V.setModoGlobal('robot');
  assert.equal(V.puedeHablar('Steve Wozniak'), false);
  V.setModoGlobal('real');
  assert.equal(V.puedeHablar('Steve Wozniak'), true);
  V._setVoicesForTest([v('Pablo', 'es-ES'), v('Mónica', 'es-ES'), v('Jorge', 'es-ES'), v('Reed (Español (España))', 'es-ES')]);
});

test('onModo avisa de los cambios', () => {
  reset();
  let n = 0; V.onModo(() => { n++; });
  V.setModoGlobal('robot'); V.setModoDe('Elon Musk', 'real');
  assert.equal(n, 2);
});


test('puedeHablar respeta opts.modo (Better/robot frente a Best/real) y opts.lang', () => {
  reset();
  V._setVoicesForTest([]);   // sin voces del sistema
  assert.equal(V.puedeHablar('Walt Disney', { lang: 'es-ES', modo: 'real' }), true);
  assert.equal(V.puedeHablar('Walt Disney', { lang: 'es-ES', modo: 'robot' }), false);
  assert.equal(V.puedeHablar('Walt Disney', { lang: 'ca-ES', modo: 'real' }), true);
  assert.equal(V.puedeHablar('Walt Disney', { lang: 'ca-ES', modo: 'robot' }), false);
  assert.equal(V.puedeHablar('Walt Disney', { lang: 'en-US', modo: 'real' }), true);
  assert.equal(V.puedeHablar('Walt Disney', { lang: 'en-US', modo: 'robot' }), false);
  // Con solo una voz femenina en catalán, un hombre en modo robot (Better) NO puede hablar; Mira sí
  V._setVoicesForTest([v('Microsoft Herena', 'ca-ES')]);
  assert.equal(V.puedeHablar('Walt Disney', { lang: 'ca-ES', modo: 'robot' }), false);
  assert.equal(V.puedeHablar('Mira Murati', { lang: 'ca-ES', modo: 'robot' }), true);
  V._setVoicesForTest([v('Pablo', 'es-ES'), v('Mónica', 'es-ES'), v('Jorge', 'es-ES'), v('Reed (Español (España))', 'es-ES')]);
});
