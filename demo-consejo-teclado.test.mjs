import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const leer = (f) => readFileSync(new URL(f, import.meta.url), 'utf8');

test('Demo Consejo: el teclado del Mac avanza con un clic y retrocede con doble clic', () => {
  const js = leer('./windows95/demo-consejo.js');
  const inicio = js.indexOf('  var tecladoTimer = null;');
  const fin = js.indexOf("  $('pantalla').addEventListener('click'");
  assert.ok(inicio >= 0 && fin > inicio);
  const listeners = {}, timers = new Map(), movimientos = [];
  let seq = 0;
  const ctx = {
    document: { addEventListener: (t, f) => { listeners[t] = f; }, querySelector: () => null },
    $: () => null, clicPendiente: null,
    mover: (d) => movimientos.push(d),
    setTimeout: (f) => { timers.set(++seq, f); return seq; },
    clearTimeout: (id) => timers.delete(id),
  };
  vm.runInNewContext(js.slice(inicio, fin), ctx);
  const target = { closest: (s) => s === '.tecladoMac' ? target : null };
  const emitir = (t, detail = 1) => listeners[t]({ target, detail, preventDefault() {}, stopImmediatePropagation() {} });
  const vaciar = () => { for (const [id, f] of timers) { timers.delete(id); f(); } };
  emitir('click');
  assert.deepEqual(movimientos, []);
  vaciar();
  assert.deepEqual(movimientos, [1]);
  emitir('click', 1); emitir('click', 2); emitir('dblclick', 2);
  vaciar();
  assert.deepEqual(movimientos, [1, -1]);
});

test('Demo Consejo: el Short cabe entero en la pantalla del Mac y el Mac está anclado a cada mesa', () => {
  const html = leer('./windows95/demo-consejo.html');
  const js = leer('./windows95/demo-consejo.js');
  assert.match(html, /#videoMesa\{[^}]*object-fit:contain/);
  for (const id of ['tecladoMac', 'tecladoMesa']) assert.match(html, new RegExp('id="' + id + '"'));
  assert.match(html, /Teclado: clic siguiente · doble clic anterior/);
  assert.match(js, /coetaneos: \{ cx: \d+, bottom: \d+, w: \d+ \}/);
  assert.match(js, /leyendas:\s+\{ cx: \d+, bottom: \d+, w: \d+ \}/);
});
