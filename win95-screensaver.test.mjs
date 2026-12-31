import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  CATALOGO_SCREENSAVERS, consejeroParaEquipo, CONSEJEROS_SS, datosPantalla, fechaMadrid, fechaLarga,
  estadoSSVacio, elegirSS, lanzarSS, ordenParaEquipo, resultadoSS, normalizarSS,
} from './win95-screensaver-lib.mjs';
import { normalizarOrden, encolar, colaEjecutor, estadoVacio, MODOS_ENERGIA } from './win95-energia-lib.mjs';
import { paginaScreensaver } from './win95-screensaver-pagina.mjs';

test('catálogo: Consejero por defecto y los protectores que ya existían', () => {
  assert.equal(CATALOGO_SCREENSAVERS[0].id, 'consejero');
  const ids = CATALOGO_SCREENSAVERS.map((s) => s.id);
  for (const x of ['leyenda-jobs', 'leyenda-lucas', 'admiratv', 'admira', 'stars', 'mystify', 'bounce']) assert.ok(ids.includes(x), x);
});

test('Consejero: determinista por equipo y día, sin repetir entre los cinco y nunca Carlos', () => {
  for (const f of ['2026-12-31', '2027-01-01', '2027-01-02', '2027-03-15']) {
    const cinco = ['01', '02', '03', '04', '05'].map((p) => consejeroParaEquipo(p, f));
    assert.equal(new Set(cinco).size, 5, f);
    assert.deepEqual(cinco, ['01', '02', '03', '04', '05'].map((p) => consejeroParaEquipo('admiranext' + p, f)));
    assert.ok(!cinco.includes('carlos'));
  }
  assert.ok(!CONSEJEROS_SS.includes('carlos'));
});

test('datos públicos: solo idea y retrato públicos', () => {
  const d = datosPantalla(null, { pc: '05', saver: 'consejero', fecha: '2026-12-31' });
  assert.equal(d.tipo, 'consejero');
  assert.ok(d.consejero.retrato.startsWith('/assets/'));
  assert.ok(d.idea && d.idea.titulo);
  assert.equal(d.fechaLarga, 'jueves, 31 de diciembre de 2026');
  const l = datosPantalla(null, { pc: '02', saver: 'leyenda-jobs', fecha: '2026-12-31' });
  assert.equal(l.consejero.id, 'jobs');
  const c = datosPantalla(null, { pc: '02', saver: 'consejero', consejero: 'carlos', fecha: '2026-12-31' });
  assert.notEqual(c.consejero.id, 'carlos');
  const html = paginaScreensaver(d);
  assert.ok(!/cursor\s*:\s*none/.test(html));
  assert.match(html, /AdmiraNeXT/);
  assert.equal(fechaMadrid(Date.UTC(2026, 11, 31, 10, 0)), '2026-12-31');
  assert.equal(fechaLarga('x'), '');
});

test('energía: la orden screensaver pasa por la lista cerrada y no la recoge el ejecutor de Planeta', () => {
  assert.ok(MODOS_ENERGIA.includes('screensaver'));
  const o = normalizarOrden({ accion: 'screensaver', pcs: ['05'], savers: { '05': 'Consejero', '09': 'x' } }, { real: true });
  assert.equal(o.ok, true);
  assert.deepEqual(o.savers, { '05': 'consejero' });
  assert.equal(o.simulado, false);
  const e = encolar(estadoVacio(), o, 'Carlos', Date.now());
  assert.equal(e.orden.accion, 'screensaver');
  const cola = colaEjecutor(e.estado, Date.now());
  assert.equal(cola.pendientes.length, 0);
  assert.equal(cola.estado.ordenes[0].estado, 'pendiente');
});

test('cola por equipo: mostrar, mantener y cerrar cuando llega kiosko o trabajo después', () => {
  const t0 = 1_000_000;
  let ss = lanzarSS(estadoSSVacio(), { id: 'en-1', pcs: ['admiranext05'], savers: {}, quien: 'Carlos', simulado: false }, t0).estado;
  assert.equal(ordenParaEquipo(ss, '05', {}, t0 + 1000).accion, 'mostrar');
  assert.equal(ordenParaEquipo(ss, '04', {}, t0 + 1000).accion, 'nada');
  ss = resultadoSS(ss, '05', { tipo: 'mostrado', id: 'en-1', detalle: 'ok' }, t0 + 5000).estado;
  assert.equal(ordenParaEquipo(ss, '05', { admiranext05: { modo: 'kiosko', t: t0 - 99999 } }, t0 + 6000).accion, 'mostrar');
  const cerrar = ordenParaEquipo(ss, '05', { admiranext05: { modo: 'kiosko', t: t0 + 20000 } }, t0 + 21000);
  assert.equal(cerrar.accion, 'cerrar');
  ss = resultadoSS(ss, '05', { tipo: 'cerrado', id: 'en-1' }, t0 + 22000).estado;
  assert.equal(ordenParaEquipo(ss, '05', { admiranext05: { modo: 'kiosko', t: t0 + 20000 } }, t0 + 23000).accion, 'nada');
});

test('elección por equipo persistida y validada', () => {
  let r = elegirSS(estadoSSVacio(), { todos: 'stars' });
  assert.equal(r.ok, true);
  assert.equal(r.estado.elegidos['03'], 'stars');
  r = elegirSS(r.estado, { '05': 'consejero' });
  assert.equal(r.estado.elegidos['05'], 'consejero');
  assert.equal(elegirSS(r.estado, { '05': 'no-existe' }).ok, false);
  const l = lanzarSS(r.estado, { id: 'en-2', pcs: ['03', '05'], quien: 'Carlos' }, 5);
  assert.deepEqual(l.porPc, { '03': 'stars', '05': 'consejero' });
  assert.equal(normalizarSS(JSON.stringify(l.estado)).pcs['03'].saver, 'stars');
});

test('ventana Dispositivos AdmiraNeXT: botones y selectores del screensaver', () => {
  const html = readFileSync(new URL('./windows95/index.html', import.meta.url), 'utf8');
  for (const x of ['Modo screensaver (selec.)', 'Screensaver todos', 'id="energiaSsTodos"', 'data-energia-ss', "energiaPedir('screensaver'"]) assert.ok(html.includes(x), x);
});

test('dos monitores: retrato a la izquierda y texto entero a la derecha', () => {
  for (const pc of ['02', '04']) {
    const html = paginaScreensaver(datosPantalla(null, { pc, saver: 'consejero', fecha: '2026-12-31' }));
    assert.match(html, /html\.dual \.escena\{display:grid;grid-template-columns:minmax\(0,1fr\) minmax\(0,1fr\)/);
    assert.match(html, /D\.pc === '02' \|\| D\.pc === '04'/);
    assert.ok(!/cursor\s*:\s*none/.test(html));
  }
});

test('los vigilantes respetan la prioridad del screensaver hasta una orden de cierre', () => {
  for (const f of ['player-siempre-encima', 'vigilante-player', 'vigilante-player-04', 'screensaver-escucha']) {
    const ps = readFileSync(new URL('./fleet/windows/' + f + '.ps1', import.meta.url), 'utf8');
    assert.match(ps, /screensaver-activo\.json/);
  }
  const ss = readFileSync(new URL('./fleet/windows/screensaver-escucha.ps1', import.meta.url), 'utf8');
  assert.match(ss, /LiberarPrioridad/);
  assert.ok(!/vuelve lo anterior/.test(ss));
});

test('ESC cierra la orden y una orden nueva puede volver a abrir el screensaver', () => {
  const t0 = 2_000_000;
  let ss = lanzarSS(estadoSSVacio(), { id: 'en-esc', pcs: ['02', '04'], savers: {}, quien: 'Carlos' }, t0).estado;
  ss = resultadoSS(ss, '02', { tipo: 'mostrado', id: 'en-esc', detalle: 'ok' }, t0 + 1000).estado;
  ss = resultadoSS(ss, '02', { tipo: 'cerrado', id: 'en-esc', motivo: 'esc' }, t0 + 2000).estado;
  assert.equal(ordenParaEquipo(ss, '02', {}, t0 + 3000).accion, 'nada');
  assert.equal(ss.pcs['02'].cierreMotivo, 'esc');
  assert.equal(ordenParaEquipo(ss, '04', {}, t0 + 3000).accion, 'mostrar');
  ss = lanzarSS(ss, { id: 'en-nuevo', pcs: ['02'], savers: {}, quien: 'Carlos' }, t0 + 4000).estado;
  assert.equal(ordenParaEquipo(ss, '02', {}, t0 + 5000).accion, 'mostrar');
  const ps = readFileSync(new URL('./fleet/windows/screensaver-escucha.ps1', import.meta.url), 'utf8');
  assert.match(ps, /GetAsyncKeyState\(0x1B\)/);
  assert.match(ps, /PerfilMonitor/);
});

test('cerrar la ventana del screensaver consume la orden y un aviso tardío no la reabre', () => {
  const t = Date.now();
  let e = lanzarSS(estadoSSVacio(), { id: 'orden-cierre', pcs: ['02'], savers: { '02': 'consejero' }, quien: 'test' }, t).estado;
  e = resultadoSS(e, '02', { tipo: 'mostrado', id: 'orden-cierre' }, t + 1).estado;
  e = resultadoSS(e, '02', { tipo: 'cerrado', id: 'orden-cierre', motivo: 'ventana-cerrada' }, t + 2).estado;
  assert.equal(e.pcs['02'].cierreMotivo, 'ventana-cerrada');
  assert.equal(e.pcs['02'].activo, false);
  assert.equal(ordenParaEquipo(e, '02', {}, t + 3).accion, 'nada');
  const tarde = resultadoSS(e, '02', { tipo: 'mostrado', id: 'orden-cierre' }, t + 4);
  assert.equal(tarde.ok, false);
  assert.equal(ordenParaEquipo(tarde.estado, '02', {}, t + 5).accion, 'nada');
  e = lanzarSS(e, { id: 'orden-nueva', pcs: ['02'], savers: { '02': 'consejero' }, quien: 'test' }, t + 6).estado;
  assert.equal(ordenParaEquipo(e, '02', {}, t + 7).accion, 'mostrar');
});
