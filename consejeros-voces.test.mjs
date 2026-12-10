import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Entorno de navegador mínimo: síntesis falsa con voces de serie de macOS/Edge/Chrome.
const spoken = [];
let store = {};
globalThis.localStorage = { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } };
globalThis.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } };
let cancelled = 0;
globalThis.speechSynthesis = {
  getVoices: () => [], cancel() { cancelled++; },
  speak(u) { spoken.push(u); setTimeout(() => { u.onstart && u.onstart(); u.onend && u.onend(); }, 0); },
};
await import('./consejeros-voces.js');
const V = globalThis.AdmiraVoces;
const v = (name, lang, uri) => ({ name, lang, voiceURI: uri || name, localService: true });
const MAC = [v('Jorge', 'es-ES'), v('Mónica', 'es-ES'), v('Juan', 'es-MX'), v('Paulina', 'es-MX'), v('Diego', 'es-AR'),
  v('Eddy (Español (España))', 'es-ES'), v('Reed (Español (España))', 'es-ES'), v('Rocko (Español (España))', 'es-ES'),
  v('Grandpa (Español (España))', 'es-ES'), v('Shelley (Español (España))', 'es-ES'), v('Sandy (Español (España))', 'es-ES'),
  v('Samantha', 'en-US')];

test('casting: los 14 consejeros del Consejo (2 sillas vacantes), una entrada cada uno', () => {
  const app = readFileSync(new URL('./app.js', import.meta.url), 'utf8');
  const personas = [...app.matchAll(/persona: "([^"]+)",\s+side:/g)].map(m => m[1]);
  assert.equal(personas.length, 14);
  assert.deepEqual(V.CASTING.map(c => c.persona).sort(), [...personas].sort());
  for (const c of V.CASTING) {
    assert.match(c.lang, /^es-ES$/);
    assert.ok(c.rate >= 0.8 && c.rate <= 1.25, c.persona);
    assert.ok(c.pitch >= 0.7 && c.pitch <= 1.35, c.persona);
    assert.ok(c.prefer.length >= 3 && c.timbre && c.frase, c.persona);
  }
  assert.equal(V.casting('Mira Murati').genero, 'f');
  assert.equal(V.casting('ruth-porat'), null);
  assert.equal(V.casting('tim-cook'), null);
});

test('ritmo y tono: no hay dos consejeros con el mismo par', () => {
  const pares = new Set(V.CASTING.map(c => c.rate + '/' + c.pitch));
  assert.equal(pares.size, 14);
});

test('en un Mac con las voces de serie, cada consejero suena con una de sus voces preferidas, repartidas', () => {
  V._setVoicesForTest(MAC);
  const perf = V.CASTING.map(c => V.profile(c.persona));
  for (const p of perf) assert.equal(p.via, 'casting', p.persona);
  // se usan las voces españolas de un Mac de serie (Jobs femenina suma una más que cuando era Jorge)
  const nVoces = new Set(perf.map(p => p.voiceName)).size;
  assert.ok(nVoces >= 9 && nVoces <= 11, 'voces distintas: ' + nVoces);
  assert.equal(V.profile('Walt Disney').voiceName, 'Grandpa (Español (España))');
  assert.equal(V.profile('George Lucas').voiceName, 'Rocko (Español (España))');
  assert.equal(V.profile('Mira Murati').voiceName, 'Mónica');
  assert.equal(V.generoDe(V.profile('Mira Murati').voice), 'f');
  assert.equal(V.profile('Steve Jobs').voiceName, 'Paulina');
  assert.equal(V.generoDe(V.profile('Steve Jobs').voice), 'f');
  assert.notEqual(V.profile('Steve Jobs').voiceName, V.profile('Mira Murati').voiceName);
  const usos = {}; for (const p of perf) usos[p.voiceName] = (usos[p.voiceName] || 0) + 1;
  assert.ok(Math.max(...Object.values(usos)) <= 3, JSON.stringify(usos));
  // las mujeres nunca caen en voz masculina conocida
  for (const n of ['Steve Jobs', 'Mira Murati']) assert.equal(V.generoDe(V.profile(n).voice), 'f', n);
  // nunca una voz que no sea española si hay españolas
  for (const p of perf) assert.match(p.lang, /^es/);
});

test('sin voz propia no se habla: nunca un respaldo genérico del sistema', () => {
  V._setVoicesForTest([v('Samantha', 'en-US'), v('Daniel', 'en-GB'), v('Spanish (Spain)', 'es')]);
  for (const c of V.CASTING) {
    const p = V.profile(c.persona);
    assert.equal(p.voice, null, c.persona);
    assert.equal(p.via, 'sin-voces');
    assert.equal(V.speak(c.persona, 'hola que tal'), false, c.persona);
    assert.equal(V.puedeHablar(c.persona), false);
  }
  assert.equal(spoken.filter(u => u && u.text && u.text.trim() && u.volume !== 0).length, 0);
  V._setVoicesForTest([]);
  assert.equal(V.profile('Steve Jobs').voice, null);
  assert.equal(V.profile('Steve Jobs').lang, 'es-ES');
  assert.equal(V.speak('Steve Jobs', 'hola'), false);
});

test('personalización local: pisa al casting y se puede deshacer', () => {
  V._setVoicesForTest(MAC);
  V.setOverride('Steve Jobs', { voice: 'Juan', rate: 1.3, pitch: 5 });
  let p = V.profile('Steve Jobs');
  assert.equal(p.voiceName, 'Juan'); assert.equal(p.via, 'personalizada');
  assert.equal(p.rate, 1.3); assert.equal(p.pitch, 2, 'tono acotado a 2');
  assert.ok(p.custom);
  V.setOverride('Steve Jobs', { voice: 'No existe aquí' });
  assert.notEqual(V.profile('Steve Jobs').voiceName, 'No existe aquí');
  V.resetOverride('Steve Jobs');
  p = V.profile('Steve Jobs');
  assert.equal(p.custom, false); assert.equal(p.rate, 0.95);
});

test('guardar para el equipo: solo cambia «voices» y conserva agentes, máquinas y tablero', async () => {
  let posted = null;
  const doc = { agents: { trinity: { img: 'x' } }, machines: {}, board: { density: 'compacta' } };
  const fakeFetch = async (url, opts) => {
    assert.equal(url, 'https://api.yokup.com/prefs/customize');
    if (opts && opts.method === 'POST') { posted = JSON.parse(opts.body); return { json: async () => ({ ok: true }) }; }
    return { json: async () => ({ ok: true, customize: JSON.parse(JSON.stringify(doc)) }) };
  };
  await V.saveShared({ 'walt-disney': { voice: 'Rocko (Español (España))', pitch: 0.9 }, 'nadie': { rate: 1 } }, fakeFetch);
  assert.deepEqual(posted.customize.agents, doc.agents);
  assert.deepEqual(posted.customize.board, doc.board);
  assert.deepEqual(posted.customize.voices, { 'walt-disney': { voice: 'Rocko (Español (España))', pitch: 0.9 } });
  assert.equal(V.profile('Walt Disney').voiceName, 'Rocko (Español (España))');
  await assert.rejects(V.saveShared({}, async () => ({ json: async () => ({ ok: false }) })));
  await V.saveShared({}, fakeFetch);
});

test('locución: trozos cortos por frases, con la voz, el ritmo y el tono del consejero', async () => {
  V._setVoicesForTest(MAC);
  spoken.length = 0;
  const largo = 'Primera frase corta. ' + 'palabra '.repeat(60) + 'final.';
  for (const t of V.chunks(largo)) assert.ok(t.length <= 220);
  await new Promise(res => V.speak('George Lucas', largo, { onend: res }));
  assert.ok(spoken.length >= 2);
  for (const u of spoken) { assert.equal(u.voice.name, 'Rocko (Español (España))'); assert.equal(u.rate, 0.9); assert.equal(u.pitch, 0.78); }
  assert.equal(V.speak('Nadie Conocido', 'hola'), false);
  assert.equal(V.speak('Steve Jobs', '   '), false);
});

test('portada: muda por defecto; las páginas cargan el módulo', () => {
  assert.equal(V.portadaOn(), false);
  V.setPortada(true); assert.equal(V.portadaOn(), true); V.setPortada(false);
  const leer = f => readFileSync(new URL('./' + f, import.meta.url), 'utf8');
  for (const f of ['index.html', 'reunion.html', 'consejero.html', 'voces/index.html'])
    assert.match(leer(f), /consejeros-voces\.js/, f);
  assert.match(leer('council-integration.js'), /V\.portadaOn\(\)/);
  assert.match(leer('reunion.html'), /AdmiraVoces\.speak\(c\.persona/);
});

test('Jobs y Elon: Jobs voz femenina provisional, Elon Reed, nunca la misma voz si hay otra en español', () => {
  const J = V.casting('Steve Jobs'), E = V.casting('Elon Musk');
  assert.equal(J.genero, 'f');
  assert.equal(J.prefer[0], 'Monica');
  assert.ok(!J.prefer.some(x => /eddy/i.test(x)));
  assert.equal(J.rate, 0.95); assert.equal(J.pitch, 1.05);
  assert.ok(E.rate > J.rate && E.pitch > J.pitch);
  assert.ok((E.evita || []).includes('steve-jobs'));
  const escenarios = [
    MAC,
    [v('Jorge', 'es-ES'), v('Juan', 'es-MX')],
    [v('Google español', 'es-ES'), v('Spanish (Spain)', 'es')],
    [v('Microsoft Alvaro Online (Natural) - Spanish (Spain)', 'es-ES'), v('Microsoft Elvira Online (Natural) - Spanish (Spain)', 'es-ES')],
    [v('Rocko (Español (España))', 'es-ES'), v('Mónica', 'es-ES'), v('Paulina', 'es-MX')],
  ];
  for (const lista of escenarios) {
    V._setVoicesForTest(lista);
    const a = V.profile('Steve Jobs'), b = V.profile('Elon Musk');
    // Solo hablan si está una voz de SU lista; nunca un respaldo genérico.
    assert.notEqual(a.via, 'respaldo');
    assert.notEqual(b.via, 'respaldo');
    if (a.voice && b.voice) {
      assert.notEqual(a.voiceName, b.voiceName, lista.map(x => x.name).join(','));
    }
    if (!a.voice) assert.equal(V.speak('Steve Jobs', 'hola'), false);
    if (!b.voice) assert.equal(V.speak('Elon Musk', 'hola'), false);
  }
  V._setVoicesForTest(MAC);
  assert.equal(V.profile('Steve Jobs').voiceName, 'Paulina');
  assert.equal(V.profile('Elon Musk').voiceName, 'Reed (Español (España))');
});

test('Chrome en Mac: Mira toma Mónica; Jobs voz femenina (Paulina) y nunca Eddy; Elon sigue en Reed', () => {
  const nombres = ['Eddy', 'Flo', 'Grandma', 'Grandpa', 'Reed', 'Rocko', 'Sandy', 'Shelley'];
  const CHROME = [...nombres.map(n => v(n + ' (español (España))', 'es-ES')), ...nombres.map(n => v(n + ' (español (México))', 'es-MX')),
    v('Mónica', 'es-ES'), v('Paulina', 'es-MX'), v('Google español', 'es-ES'), v('Google español de Estados Unidos', 'es-US')];
  V._setVoicesForTest(CHROME);
  const jobs = V.profile('Steve Jobs'), elon = V.profile('Elon Musk'), mira = V.profile('Mira Murati');
  assert.equal(mira.voiceName, 'Mónica');
  assert.equal(V.generoDe(mira.voice), 'f');
  assert.equal(jobs.voiceName, 'Paulina');
  assert.equal(V.generoDe(jobs.voice), 'f');
  assert.doesNotMatch(jobs.voiceName, /Eddy/i);
  assert.notEqual(elon.voiceName, jobs.voiceName);
  assert.equal(elon.voiceName, 'Reed (español (España))');
  assert.equal(jobs.rate, 0.95); assert.equal(jobs.pitch, 1.05);
  // con Jorge instalado, Jobs se queda en Paulina (Mira tiene Mónica), no vuelve a Jorge
  V._setVoicesForTest([v('Jorge', 'es-ES'), ...CHROME]);
  assert.equal(V.profile('Steve Jobs').voiceName, 'Paulina');
});

test('Jobs provisional: un Jorge guardado en localStorage o en prefs compartidas no pisa la voz femenina', async () => {
  V._setVoicesForTest(MAC);
  store['admira_voces_v1'] = JSON.stringify({ 'steve-jobs': { voice: 'Jorge', rate: 0.88, pitch: 0.75 } });
  assert.equal(V.profile('Steve Jobs').voiceName, 'Paulina');
  assert.equal(V.profile('Steve Jobs').via, 'casting');
  // una personalización NUEVA (con sello) sí se respeta
  V.setOverride('Steve Jobs', { voice: 'Paulina' });
  assert.equal(V.profile('Steve Jobs').voiceName, 'Paulina');
  assert.equal(V.profile('Steve Jobs').via, 'personalizada');
  const local = JSON.parse(store['admira_voces_v1']);
  assert.equal(local['steve-jobs'].sello, V.JOBS_SELLO);
  V.resetOverride('Steve Jobs');
  assert.equal(V.profile('Steve Jobs').voiceName, 'Paulina');
  // prefs compartidas antiguas (sin sello) tampoco pisan; las de otro consejero siguen
  const fakeFetch = async (url, opts) => ({
    json: async () => ({ ok: true, customize: { voices: { 'steve-jobs': { voice: 'Jorge' }, 'walt-disney': { voice: 'Rocko (Español (España))' } } } })
  });
  await V.loadShared(fakeFetch);
  assert.equal(V.profile('Steve Jobs').voiceName, 'Paulina');
  assert.equal(V.profile('Walt Disney').voiceName, 'Rocko (Español (España))');
});

test('al salir de la página se cancela la síntesis (pagehide, beforeunload, visibility)', () => {
  V._setVoicesForTest(MAC);
  const evs = {};
  const doc = {
    hidden: false,
    visibilityState: 'visible',
    addEventListener(type, fn) { (evs[type] = evs[type] || []).push(fn); },
  };
  const target = {
    addEventListener(type, fn) { (evs[type] = evs[type] || []).push(fn); },
    document: doc,
  };
  assert.equal(V._instalarParadaAlSalir(target), true);
  cancelled = 0;
  spoken.length = 0;
  assert.equal(V.speak('Steve Jobs', 'un mensaje del consejero'), true);
  assert.ok(spoken.length >= 1);
  evs.pagehide.forEach(fn => fn({ type: 'pagehide' }));
  assert.ok(cancelled >= 1, 'pagehide cancela');
  assert.equal(V.speaking(), false);
  cancelled = 0;
  V.speak('Elon Musk', 'otro mensaje');
  evs.beforeunload.forEach(fn => fn({ type: 'beforeunload' }));
  assert.ok(cancelled >= 1, 'beforeunload cancela');
  cancelled = 0;
  V.speak('Steve Jobs', 'tercero');
  doc.hidden = true;
  doc.visibilityState = 'hidden';
  evs.visibilitychange.forEach(fn => fn({ type: 'visibilitychange' }));
  assert.ok(cancelled >= 1, 'visibility hidden cancela');
  assert.equal(V.speaking(), false);
});

test('speak reenvía onboundary con charIndex global entre trozos', async () => {
  V._setVoicesForTest(MAC);
  const events = [];
  const nSpoken = spoken.length;
  const ok = V.speak('Steve Jobs', 'Hola Carlos', {
    onboundary: (ev) => events.push(ev),
  });
  assert.equal(ok, true);
  const u = spoken[nSpoken];
  assert.ok(u, 'hay locución');
  assert.equal(typeof u.onboundary, 'function');
  u.onboundary({ name: 'word', charIndex: 5 });
  assert.equal(events.length, 1);
  assert.equal(events[0].name, 'word');
  assert.equal(events[0].charIndex, 5);
  assert.equal(events[0].charIndexLocal, 5);
  assert.equal(events[0].chunkIndex, 0);

  // segundo trozo: el charIndex local se suma al offset del primero
  events.length = 0;
  spoken.length = 0;
  const largo = 'A'.repeat(200) + '. ' + 'Segunda frase del consejero.';
  assert.equal(V.speak('Steve Jobs', largo, { onboundary: (ev) => events.push(ev), max: 220 }), true);
  assert.ok(spoken.length >= 1);
  // disparamos el boundary del primer trozo (aún no ha terminado el setTimeout de onend)
  spoken[0].onboundary({ name: 'word', charIndex: 10 });
  assert.equal(events[0].charIndex, 10);
  assert.equal(events[0].chunkIndex, 0);
});

test('al encadenar una locución ya terminada no se llama a cancel (evita el clic de Chrome)', async () => {
  V._setVoicesForTest(MAC);
  cancelled = 0;
  await new Promise((res) => { assert.equal(V.speak('Steve Jobs', 'primera frase', { onend: res }), true); });
  assert.equal(V.speaking(), false);
  const antes = cancelled;
  await new Promise((res) => { assert.equal(V.speak('Elon Musk', 'segunda frase', { onend: res }), true); });
  assert.equal(cancelled, antes, 'no cancelar si la anterior ya había terminado');
});

test('sí se cancela si se interrumpe una locución en curso', () => {
  V._setVoicesForTest(MAC);
  cancelled = 0;
  assert.equal(V.speak('Steve Jobs', 'frase larga que aún no termina'), true);
  assert.equal(V.speaking(), true);
  assert.equal(V.speak('Elon Musk', 'la siguiente'), true);
  assert.ok(cancelled >= 1, 'cancelar al interrumpir');
});

test('Mira, Murati y Trinity son la misma consejera y solo hablan con voz de mujer', () => {
  assert.equal(V.casting('Trinity').persona, 'Mira Murati');
  assert.equal(V.casting('Mira').persona, 'Mira Murati');
  assert.equal(V.casting('Murati').persona, 'Mira Murati');
  assert.equal(V.esMira('Trinity'), true);
  assert.equal(V.esMira('Steve Jobs'), false);
  V._setVoicesForTest(MAC);
  for (const n of ['Mira Murati', 'Trinity', 'Mira', 'Murati']) {
    const p = V.profile(n);
    assert.ok(V.esVozFemenina(p.voice), n);
    assert.match(p.voice.lang, /^es/i, n);
  }
  assert.equal(V.profile('Mira Murati').voiceName, 'Mónica');
  assert.equal(V.speak('Trinity', 'Hola, soy Mira.'), true);
  assert.equal(spoken.at(-1).voice && spoken.at(-1).voice.name, 'Mónica');
});

test('si no hay voz femenina en español, Mira no habla: solo queda el texto', () => {
  spoken.length = 0;
  V._setVoicesForTest([
    v('Jorge', 'es-ES'), v('Juan', 'es-MX'), v('Reed (Español (España))', 'es-ES'),
    v('Eddy (Español (España))', 'es-ES'), v('Samantha', 'en-US'),
  ]);
  const p = V.profile('Trinity');
  assert.equal(p.voice, null);
  assert.equal(p.via, 'sin-voces');
  assert.equal(V.puedeHablar('Mira Murati'), false);
  assert.equal(V.speak('Mira Murati', 'Hola, soy Mira.'), false);
  assert.equal(spoken.length, 0);
});

test('Google Español no cuenta como voz femenina y Mira no la usa', () => {
  assert.notEqual(V.generoDe(v('Google español', 'es-ES')), 'f');
  assert.notEqual(V.generoDe(v('Google español de Estados Unidos', 'es-US')), 'f');
  V._setVoicesForTest([v('Google español', 'es-ES'), v('Jorge', 'es-ES'), v('Reed (Español (España))', 'es-ES')]);
  const p = V.profile('Mira Murati');
  assert.equal(p.voice, null);
  assert.equal(p.via, 'sin-voces');
  assert.equal(V.speak('Mira', 'Hola'), false);
});

test('un Jorge guardado en localStorage no hace hablar a Mira con voz de hombre', () => {
  V._setVoicesForTest(MAC);
  store['admira_voces_v1'] = JSON.stringify({ 'mira-murati': { voice: 'Jorge', rate: 1, pitch: 1 } });
  const p = V.profile('Mira Murati');
  assert.notEqual(p.voiceName, 'Jorge');
  assert.equal(V.generoDe(p.voice), 'f');
  assert.equal(p.voiceName, 'Mónica');
  delete store['admira_voces_v1'];
  V._setVoicesForTest(MAC);
});
