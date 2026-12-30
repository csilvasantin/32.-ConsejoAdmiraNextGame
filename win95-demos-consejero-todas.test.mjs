import test from 'node:test';
import assert from 'node:assert/strict';
import { creacionesHtml, ordenarCreaciones } from './win95-calendario-ui.mjs';
import { demosParaDiario, todasIdeasParaDiario, ideasParaDiario } from './win95-filtro-ideas-demos-lib.mjs';
import { CATALOGO_DEMOS } from './functions/_demos-catalogo.mjs';
import { onRequestGet } from './functions/api/consejo/ideas-consejeros.js';

const ahora = Date.parse('2026-12-30T13:00:00Z');
test('demos e ideas se filtran por el día de Madrid y Todas muestra las fechas', () => {
  const demos = [
    { id: 'a', titulo: 'A', creada: '2026-12-29T23:30:00Z', consejero: 'Elon', ideas: [] },
    { id: 'b', titulo: 'B', creada: '2026-12-29T22:30:00Z', consejero: '', ideas: [] },
    { id: 'c', titulo: 'C', creada: '', ideas: [] },
  ];
  const hoy = creacionesHtml('demos', { ok: true, demos }, null, ahora, '2026-12-30');
  assert.match(hoy, /data-cal-cr-demo="a"/);
  assert.doesNotMatch(hoy, /data-cal-cr-demo="b"/);
  assert.match(hoy, /data-cal-cr-orden="consejero"/);
  assert.match(creacionesHtml('demos', { ok: true, demos }, null, ahora, '2026-12-28'), /No hay demos creadas ese día/);
  const todas = creacionesHtml('demos', { ok: true, demos }, null, ahora, '2026-12-30', true);
  assert.equal((todas.match(/data-cal-cr-demo=/g) || []).length, 3);
  assert.ok(todas.includes('<small>30-dic</small>00:30'));
  assert.ok(todas.includes('sin dato'));
  assert.deepEqual(ordenarCreaciones(demos, 'demos', { col: 'consejero', dir: 1 }).map(d => d.id), ['a','b','c']);
  const ideas = [{ pieza: 1, dia: '2026-12-30', creada: '2026-12-29T23:00:00Z' }, { pieza: 2, dia: '2026-12-29', creada: '2026-12-29T10:00:00Z' }];
  const d = creacionesHtml('ideas', { ok: true, ideas }, null, ahora, '2026-12-29');
  assert.ok(d.includes('data-idea-pieza="2"'));
  assert.ok(!d.includes('data-idea-pieza="1"'));
  const ti = creacionesHtml('ideas', { ok: true, ideas }, null, ahora, '2026-12-29', true);
  assert.ok(ti.includes('<small>30-dic</small>'));
  assert.ok(ti.includes('data-idea-pieza="1"') && ti.includes('data-idea-pieza="2"'));
});

test('el consejero de una demo sale de la idea enlazada o de un registro real', () => {
  const cat = { demos: [
    { id: 'x', titulo: 'X', url: '/windows95/x.html', creada: '2026-12-30T10:00:00Z', consejero: 'Elon', fuenteConsejero: 'commit' },
    { id: 'y', titulo: 'Y', url: '/windows95/y.html', creada: '2026-12-30T10:00:00Z', consejero: 'Neo', fuenteConsejero: 'PR' },
    { id: 'z', titulo: 'Z', url: '/windows95/z.html', creada: '2026-12-30T10:00:00Z' },
  ], archivos: {} };
  const doc = { ideas: [{ pieza: 5000, dia: '2026-12-30', consejero: 'Steve Wozniak', titulo: 'I', hora: '2026-12-30T09:00:00Z', demo: '/windows95/x.html' }] };
  const ds = demosParaDiario(cat, doc, {});
  assert.equal(ds.find(d => d.id === 'x').consejero, 'Wozniak');
  assert.equal(ds.find(d => d.id === 'y').consejero, 'Neo');
  assert.equal(ds.find(d => d.id === 'z').consejero, '');
  assert.equal(demosParaDiario(CATALOGO_DEMOS, { ideas: [] }, {}).find(d => d.id === 'consejo').consejero, 'Elon');
  const all = todasIdeasParaDiario(doc, {});
  assert.ok(all.some(i => i.pieza === 5000));
  for (const i of ideasParaDiario(doc, {}, '2026-12-29')) assert.ok(all.some(x => x.pieza === i.pieza));
});

test('Todas también requiere sesión', async () => {
  const r = await onRequestGet({ request: new Request('https://www.admira.live/api/consejo/ideas-consejeros?filtro=ideas&dia=todas'), env: {}, fetchImpl: async () => new Response('{}', { status: 401 }) });
  assert.equal(r.status, 401);
});
