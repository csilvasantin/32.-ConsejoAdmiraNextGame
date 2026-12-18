// Salvapantallas de las leyendas en Win95 · lip-sync Cartoon Cel compartido (Carlos, 18-dic-2026, pt1354u).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { LEYENDAS_PROTECTOR } from './win95-protector-consejeros-lib.mjs';

const html = readFileSync(new URL('./windows95/index.html', import.meta.url), 'utf8');
const motor = readFileSync(new URL('./assets/admira-labios.js', import.meta.url), 'utf8');

test('el salvapantallas carga el módulo compartido y ya no el sistema antiguo de boca', () => {
  assert.match(html, /\/assets\/admira-labios\.js\?v=20261218-salvapantallas/);
  assert.doesNotMatch(html, /win95-boca-lib\.mjs\?/);
  assert.match(motor, /version: '2\.1\.0'/);
  assert.match(motor, /protector/);
});

test('cada leyenda del salvapantallas tiene su tira de 6 celdas Cartoon Cel', () => {
  assert.equal(LEYENDAS_PROTECTOR.length, 6);
  for (const l of LEYENDAS_PROTECTOR) {
    const u = new URL('./assets/labios-cels/protector-' + l.id + '.webp', import.meta.url);
    assert.ok(existsSync(u), 'falta ' + u.pathname);
    assert.match(motor, new RegExp('\\b' + l.id + ": '"), l.id + ' en PROTECTORES');
  }
  assert.match(motor, /CEL_FPS = 12/);
});
