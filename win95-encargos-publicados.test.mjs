import test from 'node:test';
import assert from 'node:assert/strict';
import { encargosPublicados, enlacesPREncargo } from './win95-encargos-publicados-lib.mjs';
import { mezclarDirectas } from './win95-misiones-directas-lib.mjs';

test('los PR publicados se ven como encargos terminados con hora de Madrid', () => {
  const items = encargosPublicados();
  assert.deepEqual(items.map(item => item.estado), ['done', 'done']);
  assert.deepEqual(items.map(item => item.fecha), ['03-12-2026 10:20', '03-12-2026 10:41']);
  assert.equal(items[0].de, 'Jony / Arquitecto');
  assert.equal(items[1].equipo, 'AdmiraNeXT01');
  assert.deepEqual(items.flatMap(item => enlacesPREncargo(item.cuerpo)).map(url => url.split('/').pop()), ['739', '740']);
  assert.equal(mezclarDirectas({ items: [] }, items).items.length, 2);
});

test('los enlaces de PR son únicos y se limitan al repositorio de Win95', () => {
  const enlace = 'https://github.com/csilvasantin/32.-ConsejoAdmiraNextGame/pull/744';
  assert.deepEqual(enlacesPREncargo(`PR ${enlace}\n${enlace}\nhttps://ejemplo.test/pull/99`), [enlace]);
});
