import test from 'node:test';
import assert from 'node:assert/strict';
import { estadoSSVacio, lanzarSS, resultadoSS, ordenParaEquipo, screensaverActivoSS } from './win95-screensaver-lib.mjs';
import { estadoVacio, aplicarResultado } from './win95-energia-lib.mjs';

test('un kiosko anterior que termina tarde no cierra un screensaver posterior', () => {
  const t = Date.now();
  let ss = lanzarSS(estadoSSVacio(), { id: 'ss', pcs: ['02'], savers: { '02': 'stars' }, quien: 'test' }, t + 10).estado;
  ss = resultadoSS(ss, '02', { tipo: 'mostrado', id: 'ss' }, t + 11).estado;
  const resultado = (creado, fin) => {
    const o = { id: 'k', accion: 'kiosko', pcs: ['admiranext02'], simulado: false, estado: 'recogida', creado };
    return aplicarResultado({ ...estadoVacio(), ordenes: [o] }, { id: 'k', ok: true, simulado: false, pcs: { admiranext02: { ok: true } } }, fin).estado.modos;
  };
  const anterior = resultado(t, t + 20);
  assert.equal(ordenParaEquipo(ss, '02', anterior, t + 21).accion, 'mostrar');
  assert.equal(screensaverActivoSS(ss, '02', anterior), true);
  const posterior = resultado(t + 30, t + 40);
  assert.equal(ordenParaEquipo(ss, '02', posterior, t + 41).accion, 'cerrar');
  assert.equal(screensaverActivoSS(ss, '02', posterior), false);
});
