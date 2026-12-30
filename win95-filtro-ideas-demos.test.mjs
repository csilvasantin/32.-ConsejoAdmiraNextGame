import test from 'node:test';
import assert from 'node:assert/strict';
import { creacionIdea, ideasParaDiario, demosParaDiario, textoCreacion } from './win95-filtro-ideas-demos-lib.mjs';
import { CATALOGO_DEMOS } from './functions/_demos-catalogo.mjs';
import { DEMOS } from './win95-demos-lib.mjs';
import { ordenarCreaciones, creacionesHtml, filtrarDiario } from './win95-calendario-ui.mjs';
import { onRequestGet } from './functions/api/consejo/ideas-consejeros.js';

test('las ideas usan su hora real, con respaldo en el registro y nunca una hora inventada', () => {
  assert.equal(creacionIdea({ pieza: 1, hora: '2026-12-30T09:50:00Z' }).creada, '2026-12-30T09:50:00.000Z');
  assert.equal(creacionIdea({ pieza: 1, registrada: '2026-12-30T08:00:00Z' }).fuenteHora, 'registrada');
  assert.equal(creacionIdea({ pieza: 2 }, null, { descartes: { 1: { sustituta: 2, sustituidaCuando: '2026-12-30T07:00:00Z' } } }).creada, '2026-12-30T07:00:00.000Z');
  assert.deepEqual(creacionIdea({ pieza: 3 }), { creada: '', fuenteHora: '' });
  const ahora = Date.parse('2026-12-30T12:00:00Z');
  assert.equal(textoCreacion('2026-12-30T09:50:00Z', ahora), '10:50');
  assert.equal(textoCreacion('2026-12-29T21:22:00Z', ahora), '29-dic 22:22');
  assert.equal(textoCreacion('2026-07-01T10:00:00Z', Date.parse('2026-07-01T12:00:00Z')), '12:00');
});

test('lista las ideas del día y todas las demos con su idea enlazada', () => {
  const doc = { ideas: [
    { pieza: 4000, dia: '2026-12-31', consejero: 'Steve Wozniak', titulo: 'Segunda', hora: '2026-12-30T22:30:00Z', demo: '/windows95/demo-nueva.html' },
    { pieza: 4001, dia: '2026-12-31', consejero: 'Steve Jobs', titulo: 'Primera', hora: '2026-12-30T22:00:00Z' },
  ] };
  const dev = { porPieza: {}, descartes: {} };
  assert.deepEqual(ideasParaDiario(doc, dev, '2026-12-31').map(i => i.pieza), [4001, 4000]);
  assert.equal(ideasParaDiario(doc, dev, '2026-12-29').length, 10);
  const demos = demosParaDiario(CATALOGO_DEMOS, doc, dev);
  for (const d of DEMOS) {
    const x = demos.find(y => y.id === d.id);
    assert.ok(x, d.id);
    assert.ok(x.creada, d.id + ' sin fecha');
  }
  assert.equal(demos.find(d => d.id === 'ojo-pantalla').ideas[0].pieza, 3298);
  const nueva = demos.find(d => d.url === '/windows95/demo-nueva.html');
  assert.equal(nueva.creada, '');
  assert.equal(nueva.ideas[0].pieza, 4000);
});

test('ordena por tipo y escapa el contenido', () => {
  const rows = [{ pieza: 10, titulo: '<b>', creada: '' }, { pieza: 9, titulo: 'a', creada: '2026-12-30T10:00:00Z' }, { pieza: 11, titulo: 'c', creada: '2026-12-29T10:00:00Z' }];
  assert.deepEqual(ordenarCreaciones(rows, 'ideas', { col: 'pieza', dir: 1 }).map(r => r.pieza), [9, 10, 11]);
  assert.deepEqual(ordenarCreaciones(rows, 'ideas', { col: 'creada', dir: -1 }).map(r => r.pieza), [9, 11, 10]);
  const html = creacionesHtml('ideas', { ok: true, ideas: rows }, null, Date.parse('2026-12-30T12:00:00Z'), '2026-12-30', true);
  assert.ok(html.includes('&lt;b&gt;'));
  const d = { ok: true, entradas: [] };
  assert.equal(filtrarDiario(d, 'ambos'), d);
});

test('los nuevos filtros requieren sesión', async () => {
  for (const q of ['filtro=ideas&dia=2026-12-30', 'filtro=ideas&dia=todas', 'filtro=demos']) {
    const r = await onRequestGet({ request: new Request('https://www.admira.live/api/consejo/ideas-consejeros?' + q), env: {}, fetchImpl: async () => new Response('{}', { status: 401 }) });
    assert.equal(r.status, 401);
  }
});
