// Idioma de los consejeros Castellano / English (12-dic-2026): selector en el Menú H (junto a «Voz») y en /voces.
// Ajuste: localStorage admira_idioma_consejeros = 'es' | 'en' (por defecto 'es'); al cambiar, evento window admira:idioma { detail: { idioma } }.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const leer = f => readFileSync(new URL(f, import.meta.url), 'utf8');

let store = {};
globalThis.localStorage = { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } };
const fetchLog = [];
globalThis.fetch = async (url, init) => {
  fetchLog.push({ url: String(url), body: init && init.body ? JSON.parse(init.body) : null });
  if (/api\/consejeros\/proyecto/.test(String(url))) return { ok: true, status: 200, json: async () => ({ ok: true, consejeros: {} }) };
  if (/yokup/.test(String(url))) return { ok: true, json: async () => ({ ok: true, customize: {} }) };
  return { ok: true, status: 200, blob: async () => new Blob([new Uint8Array(400)], { type: 'audio/mpeg' }) };
};
globalThis.Audio = class { constructor() { this.paused = true; this.ended = false; this.duration = 3; } play() { this.paused = false; return Promise.resolve(); } pause() { this.paused = true; } };
globalThis.URL.createObjectURL = () => 'blob:fake'; globalThis.URL.revokeObjectURL = () => {};
const habladas = []; let cancelaciones = 0;
globalThis.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } };
globalThis.speechSynthesis = { getVoices: () => [], cancel() { cancelaciones++; }, speak(u) { if (u.text) habladas.push(u); } }; /* el altavoz prepara el audio con una locución muda */
const oyentes = {};
const eventos = [];
globalThis.addEventListener = (t, f) => { (oyentes[t] = oyentes[t] || []).push(f); };
globalThis.dispatchEvent = e => { eventos.push(e); (oyentes[e.type] || []).forEach(f => f(e)); return true; };
const nodos = {};
const nuevoNodo = () => ({ hidden: false, innerHTML: '', handlers: {}, setAttribute() {}, appendChild(n) { if (n && n.id) nodos[n.id] = n; }, addEventListener(t, f) { this.handlers[t] = f; },
  querySelector: () => null, querySelectorAll: () => [], classList: { contains: () => false } });
globalThis.document = { readyState: 'complete', addEventListener() {}, getElementById: id => nodos[id] || null, createElement: () => nuevoNodo(),
  head: nuevoNodo(), body: nuevoNodo(), documentElement: { setAttribute() {}, removeAttribute() {} }, querySelector: () => null };
globalThis.ConsejoGadgets = { EVENTO: 'consejo-gadgets', esTeclaH: () => false, deMesa: () => [],
  estado: { todosDe: () => false, algunoDe: () => false, activo: () => false, set() {}, todos() {} } };
const preguntas = [];
globalThis.CouncilMenuH = { mesa: () => 'leyendas', vacantes: () => [], miembros: () => [{ persona: 'Steve Jobs', cargo: 'CEO' }],
  preguntarTexto: (p, t) => { preguntas.push([p, t]); return true; }, preguntar() {}, ficha() {}, cambiarMesa() {} };

await import('./consejeros-voces.js');
const V = globalThis.AdmiraVoces;
const v = (name, lang) => ({ name, lang, voiceURI: name, localService: true });
V._setVoicesForTest([v('Mónica', 'es-ES'), v('Paulina', 'es-MX'), v('Jorge', 'es-ES'), v('Daniel', 'en-GB'), v('Samantha', 'en-US')]);
await import('./assets/consejo-menu-h.js');
const M = globalThis.ConsejoMenuH;
const espera = (ms = 30) => new Promise(r => setTimeout(r, ms));
const html = () => nodos['consejo-menu-h'].innerHTML;
const clic = b => nodos['consejo-menu-h'].handlers.click({ target: { closest: () => b } });
const boton = (acc, val, f) => ({ disabled: false, getAttribute: k => ({ 'data-mh': acc, 'data-v': val })[k], closest: s => (s === '.mh-fila' ? f : null) });
const fila = (q) => ({ querySelector: s => (/input\.mh-preg/.test(s) ? q : null) });
const respuesta = (persona, text) => globalThis.dispatchEvent(new CustomEvent('consejo:respuesta', { detail: { persona, text } }));

test('el Menú H tiene «Idioma: Castellano / English» junto a Voz; por defecto Castellano (clave vacía = es)', () => {
  store = {}; M.abrir();
  const voz = html().slice(html().indexOf('<h4>Voz</h4>'), html().indexOf('Consejeros ·'));
  assert.match(voz, /<b>Voz:<\/b>/);
  assert.match(voz, /<b>Idioma:<\/b>/);
  assert.ok(voz.indexOf('<b>Voz:</b>') < voz.indexOf('<b>Idioma:</b>'));
  assert.match(voz, /data-mh="idioma" data-v="es" aria-pressed="true"[^>]*>Castellano</);
  assert.match(voz, /data-mh="idioma" data-v="en" aria-pressed="false"[^>]*>English</);
  store.admira_idioma_consejeros = 'fr'; M.cerrar(); M.abrir();
  assert.match(html(), /data-mh="idioma" data-v="es" aria-pressed="true"/, 'un valor raro cuenta como es');
  store = {};
});

test('pulsar English guarda «en» en admira_idioma_consejeros y avisa con admira:idioma { idioma: "en" }; Castellano vuelve a «es»', () => {
  store = {}; eventos.length = 0; M.cerrar(); M.abrir();
  clic(boton('idioma', 'en'));
  assert.equal(store.admira_idioma_consejeros, 'en');
  const ev = eventos.filter(e => e.type === 'admira:idioma');
  assert.equal(ev.length, 1);
  assert.deepEqual(ev[0].detail, { idioma: 'en' });
  assert.match(html(), /data-mh="idioma" data-v="en" aria-pressed="true"/);
  clic(boton('idioma', 'es'));
  assert.equal(store.admira_idioma_consejeros, 'es');
  assert.deepEqual(eventos.filter(e => e.type === 'admira:idioma').pop().detail, { idioma: 'es' });
  assert.match(html(), /data-mh="idioma" data-v="es" aria-pressed="true"/);
  store = {};
});

test('el 🔊 escucha admira:idioma: al cambiar de idioma se para lo que sonaba y la siguiente respuesta suena en inglés', async () => {
  store = { admira_voz_modo: 'robot' }; habladas.length = 0; cancelaciones = 0; V.stop();
  M.cerrar(); M.abrir(); respuesta('Steve Jobs', 'Quita lo que sobra.');
  clic(boton('oir', 'Steve Jobs'));   // enciende el altavoz de Jobs
  respuesta('Steve Jobs', 'Quita lo que sobra.'); await espera();
  assert.equal(habladas.length, 1);
  assert.match(habladas[0].lang, /^es/);
  assert.equal(V.speaking(), true);
  clic(boton('idioma', 'en'));   // cambia el idioma mientras suena
  assert.equal(V.speaking(), false, 'se para la reproducción en curso');
  assert.ok(cancelaciones >= 1);
  habladas.length = 0;
  respuesta('Steve Jobs', 'Remove what is not essential.'); await espera();
  assert.equal(habladas.length, 1);
  assert.match(String(habladas[0].lang), /^en/, 'la voz suena en inglés: ' + habladas[0].lang);
  V.stop(); store = {};
});

test('con English la pregunta del Menú H pide responder en inglés; con Castellano va tal cual; con proyecto, el prefijo sigue delante', () => {
  store = {}; preguntas.length = 0;
  M.cerrar(); M.abrir(); clic(boton('idioma', 'es'));   // la capa de voz recuerda el último idioma anunciado: se parte de castellano
  const caja = { value: 'qué toca esta semana?', getAttribute: () => 'Steve Jobs', focus() {} };
  M.cerrar(); M.abrir();
  clic(boton('preguntar', 'Steve Jobs', fila(caja)));
  assert.deepEqual(preguntas.pop(), ['Steve Jobs', 'qué toca esta semana?']);
  clic(boton('idioma', 'en'));
  store.admira_menu_h_proyecto_v1 = 'PortAventuraNeXT';
  caja.value = 'qué toca esta semana?';
  clic(boton('preguntar', 'Steve Jobs', fila(caja)));
  assert.deepEqual(preguntas.pop(), ['Steve Jobs', 'Sobre el proyecto PortAventuraNeXT: qué toca esta semana?\n\n(Please answer in English.)']);
  delete store.admira_menu_h_proyecto_v1;
  caja.value = '/leyendas';
  clic(boton('preguntar', 'Steve Jobs', fila(caja)));
  assert.deepEqual(preguntas.pop(), ['Steve Jobs', '/leyendas'], 'una orden no se toca');
  store = {};
});

test('/voces tiene el selector de idioma junto al de Voz, con la misma clave y el mismo evento', () => {
  const h = leer('./voces/index.html');
  assert.match(h, /id="idiomaGlobal"/);
  assert.match(h, /<option value="es">Castellano<\/option>/);
  assert.match(h, /<option value="en">English<\/option>/);
  assert.ok(h.indexOf('id="modoGlobal"') < h.indexOf('id="idiomaGlobal"'));
  assert.match(h, /localStorage\.setItem\("admira_idioma_consejeros", v\)/);
  assert.match(h, /new CustomEvent\("admira:idioma", \{ detail: \{ idioma: v \} \}\)/);
});

test('no se toca la capa de voz: el menú solo lee y escribe la clave y dispara el evento acordado', () => {
  const m = leer('./assets/consejo-menu-h.js');
  assert.match(m, /var LS_IDIOMA = 'admira_idioma_consejeros'/);
  assert.match(m, /root\.addEventListener\('admira:idioma', alCambiarIdioma\)/);
  assert.match(leer('./index.html'), /consejo-menu-h\.js\?v=20261212-demo/);
});
