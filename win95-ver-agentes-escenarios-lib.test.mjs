import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  VERAG_ESCENARIO_KEY, VERAG_ESCENARIO_DEFECTO, VERAG_ESCENARIOS, VERAG_ESCENARIO_IDS,
  normalizarEscenario, mandanDe, esManda, ordenarPorEscenario, loadEscenario, saveEscenario,
} from './win95-ver-agentes-escenarios-lib.mjs';

const raiz = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(raiz, 'windows95/index.html'), 'utf8');

const CATALOGO = [
  { id: 'macstudio' }, { id: 'macmini' }, { id: 'mbp14' }, { id: 'mbp16' },
  { id: 'admiranext01' }, { id: 'admiranext02' }, { id: 'admiranext03' },
  { id: 'admiranext04' }, { id: 'admiranext05' }, { id: 'mbaazul' },
];

test('normalizar: desconocido o vacío cae en Home, el escenario actual', () => {
  assert.equal(VERAG_ESCENARIO_DEFECTO, 'home');
  assert.equal(normalizarEscenario(null), 'home');
  assert.equal(normalizarEscenario(''), 'home');
  assert.equal(normalizarEscenario('inventado'), 'home');
  assert.equal(normalizarEscenario('LAB'), 'lab');
  assert.equal(normalizarEscenario('portatiles'), 'portatiles');
});

test('Lab manda AdmiraNeXT01–05; Home los pilares; Portátiles MBP16 y luego MBP14', () => {
  assert.deepEqual(mandanDe('lab'), ['admiranext01', 'admiranext02', 'admiranext03', 'admiranext04', 'admiranext05']);
  assert.deepEqual(mandanDe('home'), ['macstudio', 'macmini']);
  assert.deepEqual(mandanDe('portatiles'), ['mbp16', 'mbp14']);
  assert.equal(esManda('macstudio', 'home'), true);
  assert.equal(esManda('admiranext01', 'home'), false);
  assert.equal(esManda('mbp16', 'portatiles'), true);
  assert.equal(esManda('mbp14', 'portatiles'), true);
});

test('ordenarPorEscenario: los que mandan van primero y el resto conserva su orden', () => {
  assert.deepEqual(ordenarPorEscenario(CATALOGO, 'home').map((o) => o.id), [
    'macstudio', 'macmini', 'mbp14', 'mbp16',
    'admiranext01', 'admiranext02', 'admiranext03', 'admiranext04', 'admiranext05', 'mbaazul',
  ]);
  assert.deepEqual(ordenarPorEscenario(CATALOGO, 'lab').map((o) => o.id), [
    'admiranext01', 'admiranext02', 'admiranext03', 'admiranext04', 'admiranext05',
    'macstudio', 'macmini', 'mbp14', 'mbp16', 'mbaazul',
  ]);
  assert.deepEqual(ordenarPorEscenario(CATALOGO, 'portatiles').map((o) => o.id), [
    'mbp16', 'mbp14', 'macstudio', 'macmini',
    'admiranext01', 'admiranext02', 'admiranext03', 'admiranext04', 'admiranext05', 'mbaazul',
  ]);
  assert.deepEqual(ordenarPorEscenario([], 'home'), []);
  assert.deepEqual(ordenarPorEscenario(null, 'lab'), []);
});

test('load/save en storage falso; valor roto vuelve a Home', () => {
  const mem = {};
  const st = {
    getItem: (k) => (k in mem ? mem[k] : null),
    setItem: (k, v) => { mem[k] = String(v); },
  };
  assert.equal(loadEscenario(st), 'home');
  assert.equal(saveEscenario(st, 'lab'), 'lab');
  assert.equal(mem[VERAG_ESCENARIO_KEY], 'lab');
  assert.equal(loadEscenario(st), 'lab');
  st.setItem(VERAG_ESCENARIO_KEY, 'nope');
  assert.equal(loadEscenario(st), 'home');
  assert.equal(loadEscenario(null), 'home');
  assert.equal(saveEscenario(null, 'portatiles'), 'portatiles');
});

test('la ventana Ordenadores y agentes tiene los tres botones, Home por defecto y la leyenda detrás de ?', () => {
  assert.match(html, /id="verAgEscLab"/);
  assert.match(html, /id="verAgEscHome"/);
  assert.match(html, /id="verAgEscPort"/);
  assert.match(html, /data-escenario="lab"/);
  assert.match(html, /data-escenario="home"/);
  assert.match(html, /data-escenario="portatiles"/);
  assert.match(html, /<button class="btn on" id="verAgEscHome"/);
  assert.match(html, /id="verAgAyuda"/);
  assert.doesNotMatch(html, /class="verag-hint"/);
  assert.match(html, /Win95VerAgEscenarios/);
  assert.match(html, /win95-ver-agentes-escenarios-lib\.mjs/);
  for (const id of VERAG_ESCENARIO_IDS) {
    assert.ok(VERAG_ESCENARIOS[id].etiqueta);
    assert.ok(html.includes(VERAG_ESCENARIOS[id].etiqueta));
  }
});
