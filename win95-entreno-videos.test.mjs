import test from 'node:test';
import assert from 'node:assert/strict';
import * as U from './win95-universidad-entreno-lib.mjs';
import { etiquetasImport, tagEntrenoConsejero, TAGS_ENTRENO_CONSEJERO } from './win95-entrenar-lib.mjs';

const jobs = U.consejeroEntreno('Steve Jobs');
const piezas = (n) => Array.from({ length: n }, (_, i) => ({ id: 'v' + (i + 1) }));

test('mapa #entreno<Nombre> de todos los consejeros', () => {
  assert.equal(Object.keys(TAGS_ENTRENO_CONSEJERO).length, 14);
  assert.equal(tagEntrenoConsejero('sjobs'), 'entrenoJobs');
  assert.equal(tagEntrenoConsejero('#swozniak'), 'entrenoWoz');
  assert.equal(tagEntrenoConsejero('entrenojobs'), 'entrenoJobs');
  assert.equal(tagEntrenoConsejero('otro'), '');
  assert.equal(etiquetasImport('sjobs'), 'sjobs, entrenar-consejero, entrenoJobs');
});

test('1 vídeo: retrato en el 1 y el mismo vídeo repetido en los otros 6', () => {
  const e = U.escenaEntreno(null, jobs, piezas(1));
  assert.equal(e.ids['1'][0], jobs.retrato);
  for (const n of [2, 3, 4, 5, 6, 7]) assert.deepEqual(e.ids[String(n)], ['v1']);
});

test('3 vídeos: se repiten en círculo para llenar los 6', () => {
  const e = U.escenaEntreno(null, jobs, piezas(3));
  assert.deepEqual([2, 3, 4, 5, 6, 7].map((n) => e.ids[String(n)][0]), ['v1', 'v2', 'v3', 'v1', 'v2', 'v3']);
});

test('más de 6: cada ventilador tiene su lista y pasa al siguiente al acabar', () => {
  const e = U.escenaEntreno(null, jobs, piezas(14));
  assert.deepEqual(e.ids['2'], ['v1', 'v7', 'v13']);
  assert.deepEqual(e.ids['3'], ['v2', 'v8', 'v14']);
  assert.deepEqual(e.ids['7'], ['v6', 'v12']);
  const todos = [2, 3, 4, 5, 6, 7].flatMap((n) => e.ids[String(n)]);
  assert.equal(new Set(todos).size, 14);
});

test('fichas solo como reserva si no hay vídeos', () => {
  assert.equal(U.contenidoEntreno(jobs, null, 1), 'videos');
  assert.equal(U.contenidoEntreno(jobs, null, null), 'videos');
  assert.equal(U.contenidoEntreno(jobs, null, 0), 'fichas');
  assert.equal(U.contenidoEntreno(jobs, 'fichas', 3), 'fichas');
  assert.equal(U.contenidoEntreno(U.consejeroEntreno('Steve Wozniak'), null, 0), 'videos');
});
