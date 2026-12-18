import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import * as U from './win95-universidad-entreno-lib.mjs';

const SIN_VIDEOS = ['Walt Disney', 'George Lucas', 'Warren Buffett', 'Dieter Rams', 'Jensen Huang', 'John Lasseter', 'Jony Ive', 'Ryan Reynolds', 'Mira Murati'];

test('fichas de entreno: 6 por consejero sin vídeos, ids del Stock únicos y categorías 2-7', () => {
  const todos = [];
  for (const p of SIN_VIDEOS) {
    const f = U.fichasDe(p);
    assert.equal(f.length, 6, p);
    assert.deepEqual(f.map((x) => x.n), [2, 3, 4, 5, 6, 7], p);
    for (const x of f) { assert.match(x.id, /^\d{13}-[a-z0-9]{6}$/); todos.push(x.id); }
    assert.equal(U.tieneFichas(p), true, p);
    assert.equal(U.contenidoEntreno(U.consejeroEntreno(p), null, 0), 'fichas', p);
    assert.equal(U.contenidoEntreno(U.consejeroEntreno(p), null, 2), 'videos', p + ': con vídeos mandan los vídeos');
  }
  assert.equal(new Set(todos).size, todos.length);
  assert.equal(U.fichasDe('Steve Jobs').length, 6);
});

test('miniaturas locales de las fichas para la lista de la ventana', () => {
  for (const p of SIN_VIDEOS) {
    const h = U.consejeroEntreno(p).hashtag;
    for (let n = 2; n <= 7; n++) assert.ok(existsSync(new URL('./assets/demo-ventiladores/entreno-' + h + '-v' + n + '.png', import.meta.url)), p + ' v' + n);
  }
});

test('escena de fichas: retrato en el 1 y ficha n en el ventilador n', () => {
  for (const p of SIN_VIDEOS) {
    const c = U.consejeroEntreno(p);
    const e = U.escenaFichas(null, c, null, 1);
    assert.deepEqual(e.ids['1'], [c.retrato], p);
    U.fichasDe(c).forEach((f) => assert.deepEqual(e.ids[String(f.n)], [f.id], p));
  }
});

