import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const html = readFileSync(new URL('./windows95/index.html', import.meta.url), 'utf8');
const src = html.match(/var RUN_HIST_KEY=[\s\S]*?\nfunction runHistLeer/)[0].replace(/\nfunction runHistLeer$/, '');
const { runHistAdd, runHistPaso } = new Function(src + '\nreturn {runHistAdd, runHistPaso};')();

test('#7994: Ejecutar guarda el comando más reciente primero, sin duplicados y hasta 10', () => {
  assert.deepEqual(runHistAdd([], 'matrix'), ['matrix']);
  assert.deepEqual(runHistAdd(['demo', 'matrix'], 'Matrix'), ['Matrix', 'demo']);
  assert.deepEqual(runHistAdd(['a'], '   '), ['a']);
  assert.deepEqual(runHistAdd(null, 'x'), ['x']);
  const muchos = Array.from({ length: 12 }, (_, i) => 'c' + i);
  assert.equal(runHistAdd(muchos, 'nuevo').length, 10);
  assert.equal(runHistAdd(muchos, 'nuevo')[0], 'nuevo');
});

test('#7994: ↑ va a comandos más antiguos y ↓ vuelve hasta el campo vacío', () => {
  assert.equal(runHistPaso(3, -1, 1), 0);
  assert.equal(runHistPaso(3, 0, 1), 1);
  assert.equal(runHistPaso(3, 2, 1), 2);
  assert.equal(runHistPaso(3, 1, -1), 0);
  assert.equal(runHistPaso(3, 0, -1), -1);
  assert.equal(runHistPaso(3, -1, -1), -1);
  assert.equal(runHistPaso(0, -1, 1), -1);
});

test('#7994: el cuadro Ejecutar abre con el último comando y lo guarda al aceptarlo', () => {
  assert.match(html, /RUN_HIST_KEY='admira-win95-ejecutar'/);
  assert.match(html, /list="runHistList"[^>]*><\/label><datalist id="runHistList"><\/datalist>/);
  assert.match(html, /if\(hist\.length\)\{ inp\.value=hist\[0\]; hIdx=0; \}/);
  assert.match(html, /runHistGuardar\(raw\);\n    if\(r\.action==='help'\)/);
  assert.match(html, /e\.key==='ArrowUp'\|\|e\.key==='ArrowDown'/);
});
