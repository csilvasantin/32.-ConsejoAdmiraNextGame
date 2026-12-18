// Menú H (12-dic-2026, Carlos 18:13): 🔊 junto a la casilla de la pregunta (oír la respuesta con la voz Robot o Real según el
// selector «Voz») y desplegable «Proyectos» junto a «Mesa» (proyectos AdmiraNeXT reales; el elegido se recuerda y se antepone a la pregunta).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PROYECTOS } from './win95-hackeo-lib.mjs';

const leer = f => readFileSync(new URL(f, import.meta.url), 'utf8');
const menuSrc = leer('./assets/consejo-menu-h.js');

// ── Entorno mínimo: localStorage, fetch, voz del navegador falsa y un DOM de mentira para el menú ──────────────────────────
let store = {};
globalThis.localStorage = { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } };
const fetchLog = [];
let proyectosApi = { ok: true, consejeros: {
  Jobs: { persona: 'Jobs', valor: 'Lanzadera AdmiraXperience Planeta' }, Wozniak: { persona: 'Wozniak', valor: 'Win95 DeepAgents en admira.live' },
  Disney: { persona: 'Disney', valor: 'PortAventuraNeXT' }, Lucas: { persona: 'Lucas', valor: 'Admira.TV' },   // repetido (otra mayúscula) con la lista fija
  Musk: { persona: 'Musk', valor: '' }, Huang: { persona: 'Huang', valor: null } } };
globalThis.fetch = async (url, init) => {
  fetchLog.push({ url: String(url), body: init && init.body ? JSON.parse(init.body) : null });
  if (/api\/consejeros\/proyecto/.test(String(url))) return { ok: true, status: 200, json: async () => proyectosApi };
  if (/yokup/.test(String(url))) return { ok: true, json: async () => ({ ok: true, customize: {} }) };
  return { ok: true, status: 200, blob: async () => new Blob([new Uint8Array(400)], { type: 'audio/mpeg' }) };
};
globalThis.Audio = class { constructor() { this.paused = true; this.ended = false; this.duration = 3; } play() { this.paused = false; return Promise.resolve(); } pause() { this.paused = true; } };
globalThis.URL.createObjectURL = () => 'blob:fake'; globalThis.URL.revokeObjectURL = () => {};
const habladas = []; let cancelaciones = 0;
globalThis.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } };
globalThis.speechSynthesis = { getVoices: () => [], cancel() { cancelaciones++; }, speak(u) { if (u.text) habladas.push(u); } }; /* el altavoz prepara el audio con una locución muda */   // no termina sola: así se puede pulsar «parar»
const oyentes = {};
globalThis.addEventListener = (t, f) => { (oyentes[t] = oyentes[t] || []).push(f); };
globalThis.dispatchEvent = e => { (oyentes[e.type] || []).forEach(f => f(e)); return true; };
const nodos = {};
const nuevoNodo = () => ({ hidden: false, innerHTML: '', handlers: {}, setAttribute() {}, appendChild(n) { if (n && n.id) nodos[n.id] = n; }, addEventListener(t, f) { this.handlers[t] = f; },
  querySelector: () => null, querySelectorAll: () => [], classList: { contains: () => false } });
globalThis.document = { readyState: 'complete', addEventListener() {}, getElementById: id => nodos[id] || null, createElement: () => nuevoNodo(),
  head: nuevoNodo(), body: nuevoNodo(), documentElement: { setAttribute() {}, removeAttribute() {} }, querySelector: () => null };
globalThis.ConsejoGadgets = { EVENTO: 'consejo-gadgets', esTeclaH: () => false, deMesa: () => [],
  estado: { todosDe: () => false, algunoDe: () => false, activo: () => false, set() {}, todos() {} } };
const preguntas = [];
globalThis.CouncilMenuH = { mesa: () => 'leyendas', vacantes: () => [], miembros: () => [{ persona: 'Steve Jobs', cargo: 'CEO' }, { persona: 'Steve Wozniak', cargo: 'CTO' }],
  preguntarTexto: (p, t) => { preguntas.push([p, t]); return true; }, preguntar() {}, ficha() {}, cambiarMesa() {} };

await import('./consejeros-voces.js');
const V = globalThis.AdmiraVoces;
const v = (name, lang) => ({ name, lang, voiceURI: name, localService: true });
V._setVoicesForTest([v('Pablo', 'es-ES'), v('Mónica', 'es-ES'), v('Paulina', 'es-MX'), v('Jorge', 'es-ES'), v('Reed (Español (España))', 'es-ES'), v('Juan', 'es-ES'), v('Daniel', 'en-GB')]);
await import('./assets/consejo-menu-h.js');
const M = globalThis.ConsejoMenuH;
const espera = (ms = 30) => new Promise(r => setTimeout(r, ms));
const html = () => nodos['consejo-menu-h'].innerHTML;
const fila = (q) => ({ querySelector: s => (/input\.mh-preg/.test(s) ? q : null) });
const boton = (acc, val, f) => ({ disabled: false, getAttribute: k => ({ 'data-mh': acc, 'data-v': val })[k], closest: s => (s === '.mh-fila' ? f : null) });
const clic = b => nodos['consejo-menu-h'].handlers.click({ target: { closest: () => b } });
const cambia = (valor) => nodos['consejo-menu-h'].handlers.change({ target: { classList: { contains: c => c === 'mh-proy-sel' }, value: valor } });
const respuesta = (persona, text) => globalThis.dispatchEvent(new CustomEvent('consejo:respuesta', { detail: { persona, text } }));
const botonOirHtml = persona => (html().match(new RegExp('<button[^>]*data-mh="oir" data-v="' + persona + '"[^>]*>[^<]*</button>')) || [''])[0];

test('la lista fija de Proyectos es la de win95-hackeo-lib (PROYECTOS) y el desplegable va junto a Mesa con «Todos / sin proyecto» por defecto', async () => {
  store = {}; M.abrir(); await espera();
  const mesa = html().slice(html().indexOf('<h4>Mesa'), html().indexOf('<h4>Voz</h4>'));
  assert.match(mesa, /data-mh="mesa" data-v="leyendas"/);
  assert.match(mesa, /<select class="mh-proy-sel"[^>]*>/);
  assert.match(mesa, /<option value="" selected>Todos \/ sin proyecto<\/option>/);
  const fijas = [...mesa.matchAll(/<option value="([^"]+)"[^>]*>\1<\/option>/g)].map(m => m[1]);
  for (const dominio of Object.values(PROYECTOS)) assert.ok(fijas.includes(dominio), dominio + ' falta en el desplegable');
  assert.deepEqual(fijas.slice(0, 5), ['admira.studio', 'admira.store', 'admira.tv', 'admira.app', 'admira.biz'], 'las 5 verticales, primero');
  assert.equal(menuSrc.match(/var PROYECTOS_ADMIRA = \[([^\]]+)\]/)[1].match(/'[^']+'/g).length, Object.keys(PROYECTOS).length);
});

test('el proyecto principal de cada consejero (en vivo, /api/consejeros/proyecto) se suma sin duplicados ni vacíos', async () => {
  assert.ok(fetchLog.some(f => /\/api\/consejeros\/proyecto$/.test(f.url)), 'se pide al abrir el menú');
  assert.match(html(), /<optgroup label="Proyecto principal de cada consejero">/);
  assert.match(html(), /<option value="PortAventuraNeXT">PortAventuraNeXT \(Disney\)<\/option>/);
  assert.match(html(), /<option value="Lanzadera AdmiraXperience Planeta">/);
  assert.match(html(), /<option value="Win95 DeepAgents en admira\.live">/);
  assert.doesNotMatch(html(), /<option value="Admira\.TV"/, 'ya está en la lista fija (admira.tv)');
  assert.doesNotMatch(html(), /<option value=""[^>]*>[^<]*\(Musk\)/);
});

test('el proyecto elegido se recuerda (localStorage) y se antepone a la pregunta; «Todos / sin proyecto» la deja como está', async () => {
  store = {}; preguntas.length = 0;
  cambia('PortAventuraNeXT');
  assert.equal(store.admira_menu_h_proyecto_v1, 'PortAventuraNeXT');
  assert.match(html(), /<option value="PortAventuraNeXT" selected>/);
  const caja = { value: 'qué toca esta semana?', getAttribute: () => 'Steve Jobs', focus() {} };
  clic(boton('preguntar', 'Steve Jobs', fila(caja)));
  assert.deepEqual(preguntas.pop(), ['Steve Jobs', 'Sobre el proyecto PortAventuraNeXT: qué toca esta semana?']);
  assert.equal(caja.value, '', 'la casilla se vacía como siempre');
  cambia('');
  assert.equal('admira_menu_h_proyecto_v1' in store, false);
  assert.match(html(), /<option value="" selected>Todos \/ sin proyecto<\/option>/);
  caja.value = 'hola';
  clic(boton('preguntar', 'Steve Jobs', fila(caja)));
  assert.deepEqual(preguntas.pop(), ['Steve Jobs', 'hola']);
  store.admira_menu_h_proyecto_v1 = 'Proyecto guardado que ya no está en la lista'; M.cerrar(); M.abrir();
  assert.match(html(), /<option value="Proyecto guardado que ya no está en la lista" selected>/, 'una elección guardada no se pierde');
  store = {};
});

const encender = persona => clic(boton('oir', persona));

test('el 🔊 es un interruptor siempre activo: apagado (🔇) por defecto, encendido (🔊) al pulsarlo, y se recuerda en localStorage', async () => {
  store = {}; M.cerrar(); M.abrir();
  assert.doesNotMatch(botonOirHtml('Steve Jobs'), /disabled/, 'ya no nace desactivado');
  assert.match(botonOirHtml('Steve Jobs'), /🔇/);
  assert.match(botonOirHtml('Steve Jobs'), /aria-pressed="false"/);
  encender('Steve Jobs');
  assert.match(botonOirHtml('Steve Jobs'), /aria-pressed="true"/);
  assert.match(botonOirHtml('Steve Jobs'), /🔊/);
  assert.match(botonOirHtml('Steve Wozniak'), /aria-pressed="false"/, 'solo el de ese consejero');
  assert.deepEqual(JSON.parse(store.admira_menu_h_altavoz_v1), { 'steve-jobs': true });
  M.cerrar(); M.abrir();
  assert.match(botonOirHtml('Steve Jobs'), /aria-pressed="true"/, 'sobrevive a cerrar y abrir');
  encender('Steve Jobs');
  assert.match(botonOirHtml('Steve Jobs'), /aria-pressed="false"/);
  assert.deepEqual(JSON.parse(store.admira_menu_h_altavoz_v1), {});
  // el botón va detrás de la casilla de la pregunta, en la misma fila
  const filaJobs = html().slice(html().indexOf('data-mh="ficha" data-v="Steve Jobs"'));
  assert.ok(filaJobs.indexOf('class="mh-preg"') < filaJobs.indexOf('data-mh="oir" data-v="Steve Jobs"'));
});

test('Robot: con el 🔊 encendido, la respuesta que llega se dice sola con speechSynthesis y la voz del consejero; apagarlo la para', async () => {
  store = { admira_voz_modo: 'robot' }; habladas.length = 0; fetchLog.length = 0; cancelaciones = 0; V.stop(); cancelaciones = 0;
  M.cerrar(); M.abrir();
  respuesta('Steve Wozniak', 'Respuesta de otro consejero.');
  assert.equal(habladas.length, 0, 'apagado: no habla');
  encender('Steve Jobs');
  assert.equal(habladas.length, 0, 'encenderlo no repite nada: espera la siguiente respuesta');
  respuesta('Steve Wozniak', 'Otra de Woz.');
  assert.equal(habladas.length, 0, 'la respuesta de otro consejero no suena en el altavoz de Jobs');
  respuesta('Jobs', 'Esto sobra. **Quita** el botón y deja el gesto simple.');   // alias corto del hilo
  await espera();
  assert.equal(habladas.length, 1, 'speechSynthesis.speak llamado al llegar la respuesta');
  assert.match(habladas[0].voice.name, /Jorge/);   // Jobs, hombre: voz masculina (Carlos 18-12-2026 11:55)
  assert.equal(habladas[0].text, 'Esto sobra. Quita el botón y deja el gesto simple.', 'sin marcas de markdown');
  assert.equal(fetchLog.filter(f => /consejo\/tts/.test(f.url)).length, 0, 'en Robot no se llama al servidor de voz');
  encender('Steve Jobs');   // apagar mientras suena
  assert.ok(cancelaciones >= 1, 'apagar el altavoz corta la voz');
  assert.equal(V.speaking(), false);
});

test('idioma de la voz: admira_idioma_consejeros (es por defecto, en → inglés) llega a la voz del 🔊; cambiar de idioma para lo que suena', async () => {
  store = { admira_voz_modo: 'robot' }; habladas.length = 0; V.stop();
  M.cerrar(); M.abrir(); encender('Steve Jobs');
  respuesta('Steve Jobs', 'Remove what is not essential.'); await espera();
  assert.match(habladas[0].lang, /^es/, 'por defecto español');
  habladas.length = 0;
  store.admira_idioma_consejeros = 'en';
  respuesta('Steve Jobs', 'Simplicity is the ultimate sophistication.'); await espera();
  assert.match(habladas[0].lang, /^en/);
  V.stop(); store = {};
});

test('Real: con el 🔊 encendido, la respuesta se pide por el camino de voz real que ya existe (/api/consejo/tts con modo real, tope de 1200 caracteres)', async () => {
  store = {}; habladas.length = 0; fetchLog.length = 0; V.stop();
  M.cerrar(); M.abrir(); encender('Steve Wozniak');
  respuesta('Steve Wozniak', 'Frase larga. '.repeat(200)); await espera();
  const tts = fetchLog.filter(f => /api\/consejo\/tts$/.test(f.url));
  assert.equal(tts.length, 1);
  assert.equal(tts[0].body.modo, 'real');
  assert.equal(tts[0].body.persona, 'Steve Wozniak');
  assert.ok(tts[0].body.text.length <= 1201, 'tope de caracteres en voz real: ' + tts[0].body.text.length);
  assert.equal(habladas.length, 0, 'en Real no suena el navegador (si el servidor falla, cae solo al navegador)');
  V.stop(); store = {};
});

test('las respuestas llegan al menú por el aviso consejo:respuesta, desde el hilo compartido y desde ask-one', () => {
  const ci = leer('./council-integration.js');
  assert.match(ci, /function respuestaLista\(persona,text,fuente\)/);
  assert.match(ci, /new CustomEvent\('consejo:respuesta'/);
  assert.match(ci, /onSettled\(\{persona,status,text,messageId\}\)\{if\(status==='done'\)respuestaLista\(persona,text\);/);
  for (const f of ['./app.flt-100529.js', './app.js']) {
    const a = leer(f);
    const i = a.indexOf('async function askSingleAgent');
    assert.match(a.slice(i, i + 6000), /new CustomEvent\("consejo:respuesta", \{ detail: \{ persona: agent\.persona, text: String\(reply\.content/);
  }
});

test('la home carga las versiones nuevas (menú H, app e integración)', () => {
  const idx = leer('./index.html');
  assert.match(idx, /consejo-menu-h\.js\?v=20261212-demo/);
  assert.match(idx, /app\.flt-100529\.js\?v=20261212-menu-h-altavoz/);
  assert.match(idx, /council-integration\.js\?v=20261212-altavoz/);
});
