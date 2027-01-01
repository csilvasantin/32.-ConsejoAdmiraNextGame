import test from 'node:test';
import assert from 'node:assert/strict';
import { diaDeIdea, vistaPresentaciones, FECHAS_PDF_IDEAIA } from './win95-presentaciones-fecha.mjs';
import { PDF_IDEAIA } from './win95-presentaciones-lib.mjs';
import { vistaContenidos } from './win95-contenidos-lib.mjs';

const datos = [
  { id: 'admiranext', label: 'AdmiraNeXT' },
  { id: 'a', num: 3292, dia: '2026-12-29' },
  { id: 'b', num: 3301, dia: '2026-12-31' },
  { id: 'c', num: 3350, dia: '2027-01-01' },
  { id: 'd', num: 3372, dia: '2027-01-01' },
  { id: 'e', num: 3379, dia: '2027-01-02' },
];

test('usa el día de la idea o, si falta, su creación en hora de Madrid', () => {
  assert.equal(diaDeIdea({ dia: '2027-01-02', hora: '2027-01-01T20:00:00Z' }), '2027-01-02');
  assert.equal(diaDeIdea({ hora: '2026-12-31T23:30:00Z' }), '2027-01-01');
  assert.equal(diaDeIdea({ dia: '2027-02-31', creado: '2027-03-01T10:00:00Z' }), '2027-03-01');
  assert.equal(diaDeIdea({}), '');
  for (const p of PDF_IDEAIA) assert.match(FECHAS_PDF_IDEAIA[p.id].dia, /^2026-12-/);
});

test('proyectos arriba, hoy directo, todos los meses y orden por número', () => {
  const v = vistaPresentaciones(datos, Date.parse('2027-01-01T22:59:59Z'));
  assert.deepEqual(v.fijas.map(p => p.id), ['admiranext']);
  assert.deepEqual(v.hoy.elementos.map(p => p.num), [3372, 3350]);
  assert.deepEqual(v.proximas.map(p => p.num), [3379]);
  assert.deepEqual(v.meses.map(m => m.mes), ['2027-01', '2026-12']);
  assert.deepEqual(v.meses[1].dias.map(d => d.dia), ['2026-12-31', '2026-12-29']);
  assert.equal(v.todos.length, 5);
  assert.equal(vistaContenidos({ meses: [] }, Date.parse('2027-01-01T22:59:59Z')).desde, '2027-01-01');
});

test('a medianoche de Madrid lo de hoy pasa a la carpeta de su día', () => {
  const v = vistaPresentaciones(datos, Date.parse('2027-01-01T23:00:00Z'));
  assert.equal(v.hoy.dia, '2027-01-02');
  assert.deepEqual(v.hoy.elementos.map(p => p.num), [3379]);
  assert.deepEqual(v.meses[0].dias.map(d => [d.dia, d.elementos.map(p => p.num)]), [['2027-01-01', [3372, 3350]]]);
  assert.equal(v.proximas.length, 0);
});

test('fin de mes y de año', () => {
  const v = vistaPresentaciones([{ id: 'x', num: 1, dia: '2026-12-31' }], Date.parse('2026-12-31T23:00:01Z'));
  assert.equal(v.hoy.dia, '2027-01-01');
  assert.equal(v.meses[0].mes, '2026-12');
  assert.equal(v.meses[0].dias[0].dia, '2026-12-31');
});
