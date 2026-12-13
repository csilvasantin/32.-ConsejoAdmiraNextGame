// Carlos, 13-12-2026 15:09: Previos solo enseña vídeos con #idea puesto a mano; una idea sin analizar dice «Work in Progress»
// (misión y responsable, sin datos falsos); y Previos abre por defecto en «Ideas» (data-view="desktop").
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import * as macHoy from './assets/mac-hoy.js';
import { soloIdeasAMano } from './win95-emision-lib.mjs';

const jobs = { id: 'jobs', persona: 'Steve Jobs', retrato: '', iniciales: 'SJ' };
const ayuda = [{ id: 'disney', persona: 'Walt Disney', retrato: '', iniciales: 'WD' }];

test('soloIdeasAMano: la «idea» de serie del Stock no cuenta; sí #idea en el comentario o título, #ideaWoz y las etiquetas añadidas en Tags', () => {
  const indice = [
    { id: 'a-serie', type: 'video', title: 'Nuevo', comment: 'Nuevo', tags: ['good', 'idea', 'prioridad2'] },
    { id: 'b-mano', type: 'video', title: 'Mío', comment: 'Mío\n#idea', tags: ['good', 'idea'] },
    { id: 'c-consejero', type: 'video', title: 'Otro', comment: '#ideaWoz', tags: ['good', 'idea', 'ideawoz'] },
    { id: 'd-extra', type: 'video', title: 'Etiquetado luego', comment: '', tags: ['good', 'idea'] },
  ];
  const piezas = ['a-serie', 'b-mano', 'c-consejero', 'd-extra', 'e-sin-indice'].map((id) => ({ id, tipo: 'video' }));
  const r = soloIdeasAMano(piezas, indice, (id) => (id === 'd-extra' ? ['ideaSteve'] : []));
  assert.deepEqual(r.piezas.map((p) => p.id), ['b-mano', 'c-consejero', 'd-extra']);
  assert.equal(r.deSerie, 1); assert.equal(r.sinIndice, 1);
  assert.deepEqual(soloIdeasAMano(piezas, indice).piezas.map((p) => p.id), ['b-mano', 'c-consejero']);
  assert.deepEqual(soloIdeasAMano(null, null).piezas, []);
});

test('Work in Progress: idea sin equipo, o con responsable solo «por carga» y sin misión, no enseña datos inventados', () => {
  for (const v of [null, undefined, {}, { dueno: jobs, ayudantes: ayuda, via: 'carga', mision: '', pendiente: true }]) {
    const m = macHoy.misionHtml(v), e = macHoy.equipoHtml(v), x = macHoy.maximizadaHtml(v);
    assert.match(m, />MISIÓN</); assert.match(m, />Work in Progress</);
    assert.doesNotMatch(m, /pensando la misión/);
    assert.match(e, />RESPONSABLE</); assert.match(e, />Work in Progress</);
    assert.doesNotMatch(e, /Steve Jobs|Walt Disney|COLABORADORES/, 'sin responsable ni colaboradores inventados');
    assert.match(x, /Work in Progress/); assert.doesNotMatch(x, /Steve Jobs|Walt Disney/);
  }
});

test('Work in Progress: un responsable real (etiqueta o plan) se enseña aunque la misión aún no esté; con misión, todo como antes', () => {
  const porEtiqueta = { dueno: jobs, ayudantes: ayuda, via: 'etiqueta', mision: '', pendiente: true };
  assert.match(macHoy.equipoHtml(porEtiqueta), /Steve Jobs[\s\S]*Walt Disney/);
  assert.match(macHoy.misionHtml(porEtiqueta), />Work in Progress</);
  const analizada = { dueno: jobs, ayudantes: ayuda, via: 'carga', mision: 'Escribir tres frases cortas.', motor: 'reglas' };
  assert.match(macHoy.equipoHtml(analizada), /Steve Jobs[\s\S]*COLABORADORES[\s\S]*Walt Disney/);
  assert.match(macHoy.misionHtml(analizada), /Escribir tres frases cortas\./);
  assert.doesNotMatch(macHoy.misionHtml(analizada), /Work in Progress/);
  assert.doesNotMatch(macHoy.maximizadaHtml(analizada), /Work in Progress/);
  assert.equal(macHoy.MISION_WIP, 'Work in Progress');
});

function montarPreview() {
  const events = {}, elements = [];
  const button = (view) => ({ dataset: { view }, setAttribute() {} });
  const buttons = ['conversation', 'desktop'].map(button);
  const doc = { addEventListener(k, fn) { (events[k] ||= []).push(fn); }, createElement(tag) {
    const e = { tag, hidden: false, textContent: '', listeners: {}, dataset: {}, classList: { add() {}, toggle() {} }, setAttribute() {}, append() {}, prepend() {}, addEventListener(k, fn) { this.listeners[k] = fn; }, querySelectorAll() { return buttons; }, querySelector() { return { focus() {}, setAttribute() {} }; } };
    elements.push(e); return e;
  } };
  const modos = [];
  const context = vm.createContext({ MacHoy: { closeFront() {}, setModo(m) { modos.push(m); }, showRemote() {} } });
  vm.runInContext(readFileSync(new URL('./council-preview.js', import.meta.url), 'utf8'), context);
  const element = { ownerDocument: doc, dataset: {}, classList: { add() {}, toggle() {} }, querySelector() { return {}; }, prepend() {}, append() {} };
  const ui = context.CouncilPreview.mount(element);
  const emitir = (k, ev) => (events[k] || []).forEach((fn) => fn(ev));
  const controls = elements.find((e) => e.className === 'council-preview__controls');
  return { ui, element, emitir, controls, buttons, modos };
}

test('Previos abre por defecto en «Ideas» y la selección automática de Steve Jobs al cargar no lo cambia a Conversación', () => {
  const t = montarPreview();
  assert.equal(t.ui.view, 'desktop');
  assert.equal(t.element.dataset.previewView, 'desktop');
  t.ui.select('Steve Jobs');   // lo que hace la página sola al cargar
  assert.equal(t.ui.view, 'desktop', 'sin gesto del usuario no se cambia de vista');
  assert.deepEqual(t.modos, [], 'ni se toca la pantalla del Mac');
});

test('Con un gesto real (clic o cambio del selector) elegir consejero abre su conversación; un gesto sintético no cuenta; la vista elegida con los botones se respeta', () => {
  const t = montarPreview();
  t.emitir('change', { isTrusted: false });
  t.ui.select('Walt Disney');
  assert.equal(t.ui.view, 'desktop', 'un evento sintético no es una elección del usuario');
  t.emitir('change', { isTrusted: true });
  t.ui.select('Walt Disney');
  assert.equal(t.ui.view, 'conversation', 'el usuario eligió consejero: conversación, como siempre');
  t.controls.listeners.click({ target: { closest() { return t.buttons[1]; } } });   // el usuario vuelve a «Ideas»
  assert.equal(t.ui.view, 'desktop');
  t.ui.select('Steve Jobs');   // selección automática posterior: elegir vista con el botón consume el gesto
  assert.equal(t.ui.view, 'desktop', 'no se pisa la elección del usuario');
});

test('código: el botón «Ideas» sigue siendo data-view="desktop" y la versión de los scripts se ha subido', () => {
  const cp = readFileSync(new URL('./council-preview.js', import.meta.url), 'utf8');
  assert.match(cp, /data-view="desktop">Ideas<\/button>/);
  assert.match(cp, /let persona=null, view='desktop'/);
  const html = readFileSync(new URL('./index.html', import.meta.url), 'utf8');
  assert.match(html, /council-preview\.js\?v=20261213-previos-ideas/);
  assert.match(html, /assets\/mac-hoy\.js\?v=20261213-idea-wip/);
});
