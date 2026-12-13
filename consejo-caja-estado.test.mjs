// Cajas de encima de las cabezas (Carlos, 13-dic-2026 12:23): idea/proyecto + última misión, y color por estado:
// verde acabada · rojo sin acabar · amarillo en ello · neutra si no hay dato.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { cierreMision, aplicarLatidoEnMesa } from './consejo-globo-lib.mjs';

const leer = (f) => readFileSync(fileURLToPath(new URL(f, import.meta.url)), 'utf8');
const AHORA = 1797162000;

test('cierreMision: vigente = en curso; caducado sin cerrar = sin acabar; cerrado = acabada; sin dato = neutra', () => {
  assert.equal(cierreMision({ modo: 'trabajando', mision: 'x', at: AHORA - 10, desde: AHORA - 100, hasta: AHORA + 600 }, AHORA), 'en-curso');
  assert.equal(cierreMision({ modo: 'trabajando', mision: 'x', at: AHORA - 5400, desde: AHORA - 7200, hasta: AHORA - 3000 }, AHORA), 'abierta');
  assert.equal(cierreMision({ modo: 'reposo', mision: 'x', at: AHORA - 8000, desde: AHORA - 9000 }, AHORA), 'hecha');
  assert.equal(cierreMision({ modo: 'reposo', encargo: 8225, at: 1 }, AHORA), 'hecha');
  assert.equal(cierreMision({ modo: 'reposo', mision: null, encargo: null }, AHORA), '');
  assert.equal(cierreMision(null, AHORA), '');
  assert.equal(cierreMision(null, AHORA, { fin: AHORA - 100 }), 'hecha', 'done de la bandeja');
  assert.equal(cierreMision(null, AHORA, { fin: 0 }), '');
});

test('aplicarLatidoEnMesa renueva el estado de la misión con el latido en vivo', () => {
  const mesa = { leyendas: [{ persona: 'Steve Jobs', bot: 'Jobs', estado: 'libre' }, { persona: 'George Lucas', bot: 'Lucas', estado: 'libre' }] };
  aplicarLatidoEnMesa(mesa, {
    Jobs: { modo: 'trabajando', mision: 'Montar la demo', at: AHORA - 5, desde: AHORA - 600, hasta: AHORA + 600 },
    Lucas: { modo: 'trabajando', mision: 'Revisar guion', at: AHORA - 5400, desde: AHORA - 7200, hasta: AHORA - 3000 },
  }, AHORA);
  assert.equal(mesa.leyendas[0].cierre, 'en-curso');
  assert.equal(mesa.leyendas[1].cierre, 'abierta');
});

test('cliente: la caja lleva data-cierre, insignia con texto (no solo color) y colores verde/rojo/amarillo; el flujo vivo lo renueva', () => {
  const g = leer('./council-globo.js');
  assert.match(g, /'en-curso': { color: '#ffd60a', texto: 'EN CURSO' }/);
  assert.match(g, /hecha: { color: '#3ddc84', texto: 'ACABADA' }/);
  assert.match(g, /abierta: { color: '#e23d3d', texto: 'SIN ACABAR' }/);
  assert.match(g, /.consejero-ranking[data-cierre=hecha]{color:#3ddc84/);
  assert.match(g, /.consejero-ranking[data-cierre=abierta]{color:#e23d3d/);
  assert.match(g, /.consejero-ranking[data-cierre=en-curso]{color:#ffd60a/);
  assert.match(g, /lab.setAttribute('data-cierre', cierre)/);
  assert.match(g, /data-cierre', 'neutro'/);
  assert.match(g, /est.className = 'ranking-estado'/);
  assert.match(g, /s.cierre = vivo ? 'en-curso'/);
  assert.match(g, /frase = 'Última: ' + u/);
  // se mantienen la cruz, el tirador, las flechas y el «+»
  for (const k of ["prev.textContent = '◀'", "next.textContent = '▶'", 'cromarCaja(lab, persona)', "btn.className = 'caja-reabrir'"]) assert.ok(g.includes(k), k);
  assert.match(leer('./index.html'), /council-globo.js?v=20261213-estado/);
});
