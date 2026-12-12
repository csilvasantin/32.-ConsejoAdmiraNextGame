// Menú H (12-dic-2026, Carlos 18:42): Gadgets compactados y plegados por defecto (cabecera + «Todos» + ▸/▾; grupos Leyendas y
// Coetáneos también plegados, con recuento) y el 🔊 junto a Preguntar como interruptor: encendido, la respuesta del consejero se
// oye sola cuando llega (también la de Carlos Silva y las dos mesas).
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
  return { ok: true, status: 200, blob: async () => new Blob([new Uint8Array(400)], { type: 'audio/mpeg' }) };
};
globalThis.Audio = class { constructor() { this.paused = true; this.ended = false; this.duration = 3; this.volume = 1; } play() { this.paused = false; return Promise.resolve(); } pause() { this.paused = true; } };
globalThis.URL.createObjectURL = () => 'blob:fake'; globalThis.URL.revokeObjectURL = () => {};
const habladas = [];
globalThis.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } };
globalThis.speechSynthesis = { getVoices: () => [], cancel() {}, speak(u) { if (u.text) habladas.push(u); } };
const oyentes = {};
globalThis.addEventListener = (t, f) => { (oyentes[t] = oyentes[t] || []).push(f); };
globalThis.dispatchEvent = e => { (oyentes[e.type] || []).forEach(f => f(e)); return true; };
const nodos = {};
const nuevoNodo = () => ({ hidden: false, innerHTML: '', handlers: {}, setAttribute() {}, appendChild(n) { if (n && n.id) nodos[n.id] = n; }, addEventListener(t, f) { this.handlers[t] = f; },
  querySelector: () => null, querySelectorAll: () => [], classList: { contains: () => false } });
globalThis.document = { readyState: 'complete', addEventListener() {}, getElementById: id => nodos[id] || null, createElement: () => nuevoNodo(),
  head: nuevoNodo(), body: nuevoNodo(), documentElement: { setAttribute() {}, removeAttribute() {} }, querySelector: () => null };
let mesaActual = 'leyendas';
const MESAS = {
  leyendas: [{ persona: 'Steve Jobs', cargo: 'CEO' }, { persona: 'Steve Wozniak', cargo: 'CTO' }],
  coetaneos: [{ persona: 'Elon Musk', cargo: 'CEO' }, { persona: 'Carlos Silva', cargo: 'CXO' }],
};
globalThis.CouncilMenuH = { mesa: () => mesaActual, vacantes: () => [], miembros: g => MESAS[g || mesaActual],
  preguntarTexto: () => true, preguntar() {}, ficha() {}, cambiarMesa(g) { mesaActual = g; } };

await import('./assets/consejo-gadgets.js');
const G = globalThis.ConsejoGadgets;
await import('./consejeros-voces.js');
const V = globalThis.AdmiraVoces;
const v = (name, lang) => ({ name, lang, voiceURI: name, localService: true });
V._setVoicesForTest([v('Pablo', 'es-ES'), v('Mónica', 'es-ES'), v('Paulina', 'es-MX'), v('Jorge', 'es-ES'), v('Juan', 'es-ES')]);
await import('./assets/consejo-menu-h.js');
const M = globalThis.ConsejoMenuH;
const espera = (ms = 30) => new Promise(r => setTimeout(r, ms));
const html = () => nodos['consejo-menu-h'].innerHTML;
const fila = q => ({ querySelector: s => (/input\.mh-preg/.test(s) ? q : null) });
const boton = (acc, val, f) => ({ disabled: false, getAttribute: k => ({ 'data-mh': acc, 'data-v': val })[k], closest: s => (s === '.mh-fila' ? f : null) });
const clic = b => nodos['consejo-menu-h'].handlers.click({ target: { closest: () => b } });
const cambiaGadget = (id, checked) => nodos['consejo-menu-h'].handlers.change({ target: { type: 'checkbox', getAttribute: k => (k === 'data-gadget' ? id : null), checked } });
const respuesta = (persona, text) => globalThis.dispatchEvent(new CustomEvent('consejo:respuesta', { detail: { persona, text } }));
const gadgetsHtml = () => html().slice(html().indexOf('<section class="mh-gadgets"'), html().indexOf('<h4>Atajos</h4>'));
const oir = persona => (html().match(new RegExp('<button[^>]*data-mh="oir" data-v="' + persona + '"[^>]*>[^<]*</button>')) || [''])[0];

test('Gadgets: plegado por defecto, solo la cabecera con «Todos» y ▸; el ▸ despliega los grupos, también plegados, con su recuento', () => {
  store = {}; mesaActual = 'leyendas'; M.abrir();
  let g = gadgetsHtml();
  assert.match(g, /<h4>Gadgets<\/h4>/);
  assert.match(g, /data-mh="plegar" data-v="gadgets" aria-expanded="false"[^>]*>▸</);
  assert.match(g, /data-gadget="\*"/, 'la casilla Todos sigue en la cabecera');
  assert.doesNotMatch(g, /data-gadget="\*:leyendas"/, 'grupos ocultos');
  assert.doesNotMatch(g, /data-gadget="lampara"/, 'gadgets ocultos');
  clic(boton('plegar', 'gadgets'));
  g = gadgetsHtml();
  assert.match(g, /data-v="gadgets" aria-expanded="true"[^>]*>▾</);
  assert.match(g, /data-gadget="\*:leyendas"/);
  assert.match(g, /data-gadget="\*:coetaneos"/);
  assert.match(g, /\(0\/5\)/, 'recuento Leyendas');
  assert.match(g, /\(0\/6\)/, 'recuento Coetáneos');
  assert.doesNotMatch(g, /data-gadget="lampara"/, 'cada grupo sigue plegado');
  assert.ok(g.indexOf('*:leyendas') < g.indexOf('*:coetaneos'), 'primero la mesa que se ve');
  clic(boton('plegar', 'g:leyendas'));
  g = gadgetsHtml();
  for (const id of ['lampara', 'manzana', 'mickey', 'radio', 'sable']) assert.match(g, new RegExp('data-gadget="' + id + '"'));
  assert.doesNotMatch(g, /data-gadget="tesla"/, 'Coetáneos sigue plegado');
  clic(boton('plegar', 'g:coetaneos'));
  g = gadgetsHtml();
  for (const id of ['tesla', 'dgx', 'portatil', 'ipod', 'buzz', 'ferrariland']) assert.match(g, new RegExp('data-gadget="' + id + '"'));
});

test('Gadgets: las casillas siguen funcionando igual (uno a uno, grupo, Todos), persisten, y al volver a abrir el menú todo está plegado', () => {
  store = {}; M.cerrar(); M.abrir();
  assert.equal(G.estado.algunoDe(), false, 'gadgets OFF por defecto');
  clic(boton('plegar', 'gadgets')); clic(boton('plegar', 'g:leyendas'));
  cambiaGadget('lampara', true);
  assert.equal(G.estado.activo('lampara'), true);
  assert.match(store[G.KEY] || '', /lampara/, 'se guarda como siempre');
  assert.match(gadgetsHtml(), /data-gadget="lampara"[^>]* checked/, 'sigue desplegado tras el repintado');
  assert.match(gadgetsHtml(), /\(1\/5\)/);
  cambiaGadget('*:coetaneos', true);
  assert.equal(G.estado.todosDe('coetaneos'), true);
  cambiaGadget('*', false);
  assert.equal(G.estado.algunoDe(), false);
  cambiaGadget('*', true);
  assert.equal(G.estado.todosDe(), true);
  M.cerrar(); M.abrir();
  const g = gadgetsHtml();
  assert.match(g, /data-v="gadgets" aria-expanded="false"/, 'al abrir, plegado');
  assert.doesNotMatch(g, /data-gadget="\*:leyendas"/);
  assert.match(g, /data-gadget="\*" checked/, 'el estado de los gadgets se conserva');
  store = {};
});

test('altavoz: en la mesa de Coetáneos, encendido junto a Preguntar, la respuesta de Carlos Silva se dice sola con su persona', async () => {
  store = { admira_voz_modo: 'robot' }; habladas.length = 0; mesaActual = 'coetaneos'; V.stop();
  M.cerrar(); M.abrir();
  assert.match(oir('Carlos Silva'), /aria-pressed="false"/);
  clic(boton('oir', 'Carlos Silva'));
  assert.match(oir('Carlos Silva'), /aria-pressed="true"/);
  assert.deepEqual(JSON.parse(store.admira_menu_h_altavoz_v1), { 'carlos-silva': true });
  const caja = { value: 'hola', getAttribute: () => 'Carlos Silva', focus() {} };
  clic(boton('preguntar', 'Carlos Silva', fila(caja)));
  respuesta('Carlos Silva', 'Hola, soy Carlos.'); await espera();
  assert.equal(habladas.length, 1);
  assert.equal(habladas[0].text, 'Hola, soy Carlos.');
  respuesta('Elon Musk', 'Respuesta de Elon.'); await espera();
  assert.equal(habladas.length, 1, 'Elon tiene su altavoz apagado');
  V.stop(); store = {}; mesaActual = 'leyendas';
});

test('altavoz Real: la respuesta llega a /api/consejo/tts con la persona del consejero (Carlos Silva incluido)', async () => {
  store = {}; fetchLog.length = 0; mesaActual = 'coetaneos'; V.stop();
  M.cerrar(); M.abrir();
  clic(boton('oir', 'Carlos Silva'));
  respuesta('Carlos Silva', 'Construyamos experiencias.'); await espera(60);
  const tts = fetchLog.filter(f => /api\/consejo\/tts$/.test(f.url));
  assert.equal(tts.length, 1);
  assert.equal(tts[0].body.persona, 'Carlos Silva');
  assert.equal(tts[0].body.modo, 'real');
  V.stop(); store = {}; mesaActual = 'leyendas';
});

test('las respuestas del hilo compartido (Jobs, Woz, Disney, Lucas, Elon, Jensen) también avisan al menú con consejo:respuesta', () => {
  const ci = leer('./council-integration.js');
  assert.match(ci, /onAnswer\(\{persona,text,messageId,status,source\}\)\{if\(source==='hilo'&&\(!status\|\|status==='done'\)\)respuestaLista\(persona,text,'hilo'\)/);
  assert.match(leer('./council-grokbot.js'), /source:'hilo'/);
  assert.match(leer('./index.html'), /council-integration\.js\?v=20261212-altavoz-hilo/);
  assert.match(leer('./index.html'), /consejo-menu-h\.js\?v=20261212-gadgets-altavoz/);
});
