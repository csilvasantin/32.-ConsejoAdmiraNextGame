import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as U from './win95-universidad-entreno-lib.mjs';

const jobs = U.consejeroEntreno('Steve Jobs');

test('fichas de entreno de Jobs: 6 fichas (ventiladores 2-7) con ids del Stock y categorías', () => {
  const f = U.fichasDe(jobs);
  assert.equal(f.length, 6);
  assert.deepEqual(f.map((x) => x.n), [2, 3, 4, 5, 6, 7]);
  for (const x of f) assert.match(x.id, /^\d{13}-[a-z0-9]{6}$/);
  assert.equal(new Set(f.map((x) => x.id)).size, 6);
  assert.equal(U.tieneFichas(jobs), true);
  assert.equal(U.tieneFichas(U.consejeroEntreno('Steve Wozniak')), false);
});

test('contenido por defecto: fichas si el consejero las tiene, vídeos si no; «videos» siempre se respeta', { skip: 't172u: mandan los vídeos; ver win95-entreno-videos.test.mjs' }, () => {
  assert.equal(U.contenidoEntreno(jobs, null), 'fichas');
  assert.equal(U.contenidoEntreno(jobs, 'videos'), 'videos');
  const woz = U.consejeroEntreno('Steve Wozniak');
  assert.equal(U.contenidoEntreno(woz, null), 'videos');
  assert.equal(U.contenidoEntreno(woz, 'fichas'), 'videos');
});

test('escena de fichas: retrato de Jobs en el 1 y la ficha n en el ventilador n', () => {
  const e = U.escenaFichas(null, jobs, null, 1);
  assert.equal(e.modo, 'independiente');
  assert.deepEqual(e.ids['1'], [jobs.retrato]);
  U.fichasDe(jobs).forEach((f) => assert.deepEqual(e.ids[String(f.n)], [f.id]));
  assert.equal(U.esFichas(e, jobs, 1), true);
  const r = U.repartoFichas(jobs, 1);
  assert.equal(r[0].principal, true);
  assert.deepEqual(r.slice(1).map((x) => x.ficha.n), [2, 3, 4, 5, 6, 7]);
});

test('escena de fichas con el consejero en otro ventilador: ese lleva el retrato y se usan las 6 fichas sin repetir', () => {
  const e = U.escenaFichas(null, jobs, { audio: { ventilador: 0 } }, 3);
  assert.deepEqual(e.ids['3'], [jobs.retrato]);
  const usados = ['1', '2', '4', '5', '6', '7'].map((k) => e.ids[k][0]);
  assert.deepEqual(new Set(usados), new Set(U.fichasDe(jobs).map((f) => f.id)));
  assert.ok(e.audio);
  assert.equal(U.escenaFichas(null, U.consejeroEntreno('Steve Wozniak'), null, 1), null);
});

test('ventana: selector «En los otros 6» con Fichas de entreno / Vídeos #hashtag y módulo versionado', () => {
  const html = readFileSync(new URL('./windows95/index.html', import.meta.url), 'utf8');
  assert.match(html, /id="ueContenido"/);
  assert.match(html, /data-contenido="fichas"/);
  assert.match(html, /data-contenido="videos"/);
  assert.match(html, /win95-universidad-entreno-lib\.mjs\?v=20261218-gemelo-destino/); // 16-dic-2026: «Aprende» y Universidad › Entrenos (win95-consejero-aprende.test.mjs)
  assert.match(html, /L\.escenaFichas\(m,UE\.consejero/);
});
