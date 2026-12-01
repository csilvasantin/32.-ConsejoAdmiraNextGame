import assert from 'node:assert/strict';
import { test } from 'node:test';
import { comEsDeHoy, listarComDeepAgents, resolverSel, diaMadrid } from '../src/comunicaciones-da.js';

const TZ_OFFSET_CHECK = diaMadrid(Date.parse('2026-12-01T12:00:00Z'));

test('diaMadrid usa Europe/Madrid', () => {
  assert.equal(diaMadrid(Date.parse('2026-12-01T12:00:00Z')), '2026-12-01');
  // 00:30 UTC del 2 es 01:30 en Madrid (UTC+1 en diciembre)
  assert.equal(diaMadrid(Date.parse('2026-12-02T00:30:00Z')), '2026-12-02');
});

test('resolverSel acepta alias de equipo, agente y consejero', () => {
  assert.deepEqual(resolverSel({ equipo: 'AdmiraNeXT02' }), { vista: 'equipo', id: 'admiranext02' });
  assert.deepEqual(resolverSel({ deepagent: 'Neo' }), { vista: 'agente', id: 'neo' });
  assert.deepEqual(resolverSel({ consejero: 'Jensen' }), { vista: 'consejero', id: 'huang' });
  assert.deepEqual(resolverSel({ consejero: 'Leyendas' }), { vista: 'cuenta', id: 'leyendas' });
});

const AHORA = Date.parse('2026-12-01T12:30:00+01:00');
const AYER = Date.parse('2026-11-30T18:00:00+01:00');

const COM = [
  { id: 'n1', de: 'Huang', para: 'Neo', consejero: 'Huang', agente: 'Neo', agenteId: 'neo', persona: 'Neo', maquina: 'AdmiraNeXT02', cuandoMs: AHORA, parejaNombre: 'Huang · Neo', asunto: 'Prueba canal' },
  { id: 'n0', de: 'Huang', para: 'Neo', consejero: 'Huang', agente: 'Neo', agenteId: 'neo', persona: 'Neo', maquina: 'AdmiraNeXT02', cuandoMs: AYER, parejaNombre: 'Huang · Neo', asunto: 'Ayer' },
  { id: 't1', de: 'Arquitecto', para: 'Trinity', consejero: 'Arquitecto', agente: 'Trinity', agenteId: 'trinity', maquina: 'AdmiraNeXT01', cuandoMs: AHORA, parejaNombre: 'Arquitecto · Trinity', asunto: 'Hoy Trinity' },
  { id: 'l1', de: 'Wozniak', para: 'Morfeo', consejero: 'Wozniak', agente: 'Morfeo', agenteId: 'morfeo', maquina: 'AdmiraNeXT05', cuandoMs: AHORA, parejaNombre: 'Wozniak · Morfeo', asunto: 'Leyenda' },
];

test('por defecto solo lo de hoy', () => {
  const r = listarComDeepAgents({ comunicaciones: COM }, { ahora: AHORA });
  assert.equal(r.ok, true);
  assert.equal(r.hoy, true);
  assert.equal(r.mostrados, 3);
  assert.ok(r.comunicaciones.every((c) => c.id !== 'n0'));
});

test('historial incluye ayer', () => {
  const r = listarComDeepAgents({ comunicaciones: COM }, { ahora: AHORA, historial: true, deepagent: 'Neo' });
  assert.equal(r.hoy, false);
  assert.equal(r.total, 2);
  assert.equal(r.mostrados, 2);
  assert.deepEqual(r.comunicaciones.map((c) => c.id).sort(), ['n0', 'n1']);
});

test('filtra por equipo, deepagent y consejero; el mismo mensaje sale en las tres', () => {
  const a = listarComDeepAgents({ comunicaciones: COM }, { ahora: AHORA, equipo: '02' });
  const b = listarComDeepAgents({ comunicaciones: COM }, { ahora: AHORA, deepagent: 'Neo' });
  const c = listarComDeepAgents({ comunicaciones: COM }, { ahora: AHORA, consejero: 'Huang' });
  assert.deepEqual(a.comunicaciones.map((x) => x.id), ['n1']);
  assert.deepEqual(b.comunicaciones.map((x) => x.id), ['n1']);
  assert.deepEqual(c.comunicaciones.map((x) => x.id), ['n1']);
});

test('cuenta leyendas / actuales', () => {
  const ley = listarComDeepAgents({ comunicaciones: COM }, { ahora: AHORA, consejero: 'leyendas' });
  const act = listarComDeepAgents({ comunicaciones: COM }, { ahora: AHORA, consejero: 'actuales' });
  assert.deepEqual(ley.comunicaciones.map((x) => x.id), ['l1']);
  assert.ok(act.comunicaciones.some((x) => x.id === 'n1'));
  assert.ok(!act.comunicaciones.some((x) => x.id === 'l1'));
});

test('comEsDeHoy no cuenta fechas vacías', () => {
  assert.equal(comEsDeHoy({}, AHORA), false);
  assert.equal(comEsDeHoy({ cuandoMs: AHORA }, AHORA), true);
});

void TZ_OFFSET_CHECK;
