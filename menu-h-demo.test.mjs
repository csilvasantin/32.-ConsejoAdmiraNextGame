// Menú H (12-dic-2026, Carlos 19:03): botón «Demo» a la derecha de Proyectos; activo solo si el proyecto elegido tiene demo.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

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
const abiertas = []; globalThis.open = (u, t, f) => { abiertas.push([u, t, f]); return null; };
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
V._setVoicesForTest([v('Pablo', 'es-ES'), v('Mónica', 'es-ES'), v('Paulina', 'es-MX'), v('Jorge', 'es-ES'), v('Reed (Español (España))', 'es-ES'), v('Juan', 'es-ES')]);
await import('./assets/consejo-menu-h.js');
const M = globalThis.ConsejoMenuH;
const espera = (ms = 30) => new Promise(r => setTimeout(r, ms));
const html = () => nodos['consejo-menu-h'].innerHTML;
const fila = (q) => ({ querySelector: s => (/input\.mh-preg/.test(s) ? q : null) });
const boton = (acc, val, f) => ({ disabled: false, getAttribute: k => ({ 'data-mh': acc, 'data-v': val })[k], closest: s => (s === '.mh-fila' ? f : null) });
const clic = b => nodos['consejo-menu-h'].handlers.click({ target: { closest: () => b } });
const cambia = (valor) => nodos['consejo-menu-h'].handlers.change({ target: { classList: { contains: c => c === 'mh-proy-sel' }, value: valor } });
const respuesta = (persona, text) => globalThis.dispatchEvent(new CustomEvent('consejo:respuesta', { detail: { persona, text } }));

const cambiaIdioma = v => { store.admira_idioma_consejeros = v; globalThis.dispatchEvent(new CustomEvent('admira:idioma', { detail: { idioma: v } })); };
const botonDemo = () => (html().match(/<button[^>]*data-mh="demo"[^>]*>Demo<\/button>/) || [''])[0];
const ES = 'https://www.portaventuranext.com/dmz/presentacion/?demo=15#consejo';
const EN = 'https://www.portaventuranext.com/dmz/presentation/?demo=15#consejo';

test('el botón Demo va en la misma fila que el desplegable de Proyectos, en estilo de botón del menú', async () => {
  store = {}; M.abrir(); await espera();
  const mesa = html().slice(html().indexOf('<h4>Mesa'), html().indexOf('<h4>Voz</h4>'));
  assert.match(mesa, /<div class="mh-proy-fila"><label class="mh-proy"[\s\S]*<\/select><\/label><span class="mh-demo-w"[^>]*><button type="button" class="mh-demo" data-mh="demo"/);
});

test('sin proyecto («Todos / sin proyecto») el botón está desactivado y dice que aún no hay demo (ES y EN)', async () => {
  store = {}; M.cerrar(); M.abrir(); await espera();
  assert.match(botonDemo(), /disabled/);
  assert.match(botonDemo(), /title="Este proyecto aún no tiene demo"/);
  cambiaIdioma('en');
  assert.match(botonDemo(), /title="This project has no demo yet"/);
  cambiaIdioma('es');
});

test('un proyecto sin demo (admira.studio) lo deja desactivado y el clic no abre nada', async () => {
  cambia('admira.studio'); abiertas.length = 0;
  assert.match(botonDemo(), /disabled/);
  clic({ disabled: true, getAttribute: k => ({ 'data-mh': 'demo' })[k], closest: () => null });
  assert.equal(abiertas.length, 0);
});

test('PortAventuraNeXT (como esté escrito) activa Demo y abre la demo de 15 min en pestaña nueva; con English, la inglesa', async () => {
  for (const valor of ['PortAventuraNeXT', 'PortAventura NeXT', 'portaventuranext.com']) {
    cambia(valor); abiertas.length = 0;
    assert.doesNotMatch(botonDemo(), /disabled/, valor);
    clic({ disabled: false, getAttribute: k => ({ 'data-mh': 'demo' })[k], closest: () => null });
    assert.deepEqual(abiertas, [[ES, '_blank', 'noopener']], valor);
  }
  cambia('PortAventuraNeXT'); cambiaIdioma('en'); abiertas.length = 0;
  assert.match(botonDemo(), /title="Open the PortAventuraNeXT demo/);
  clic({ disabled: false, getAttribute: k => ({ 'data-mh': 'demo' })[k], closest: () => null });
  assert.deepEqual(abiertas, [[EN, '_blank', 'noopener']]);
  cambiaIdioma('es'); cambia('');
  assert.match(botonDemo(), /disabled/);
});

test('el mapa de demos es un único objeto y solo trae la de PortAventuraNeXT (r214)', () => {
  assert.deepEqual(Object.keys(M.demos), ['portaventuranext']);
  assert.equal(M.demos.portaventuranext.es, ES);
  assert.equal(M.demos.portaventuranext.en, EN);
  assert.equal(M.demoDe('admira.store'), null);
  assert.equal(M.demoDe(''), null);
});

test('el desplegable se estrecha (puede encoger) para que quepa el botón y no quita nada del resto del menú', () => {
  assert.match(menuSrc, /\.mh-proy select\{flex:1 1 90px;min-width:0;width:100%/);
  assert.match(menuSrc, /\.mh-proy-fila\{flex:1 1 100%;display:flex/);
  for (const trozo of ['seccionVoz()', 'seccionConsejeros(gen)', 'seccionGadgets(gen)', 'seccionAtajos()']) assert.ok(menuSrc.includes(trozo), trozo);
});
