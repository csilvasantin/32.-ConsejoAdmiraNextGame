// Admirito: interfaz limpia (Carlos, 13-dic-2026, 14:06).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const html = readFileSync(new URL('./windows95/index.html', import.meta.url), 'utf8');
const win = html.slice(html.indexOf('<div id="asistf"'), html.indexOf('<!-- Energía de AdmiraNeXT01'));

test('Estilo es un desplegable sin Vectorial, con los otros cinco', () => {
  assert.ok(win.includes('<select id="asistEstiloSel"'));
  assert.ok(!win.includes('Vectorial'));
  assert.ok(!win.includes('data-estilo='));
  for (const e of ['nube', '2d', '3d', 'realista', 'metahuman']) assert.ok(win.includes('<option value="' + e + '">'), e);
  assert.ok(html.includes("asCambiarEstilo(est.value)"));
  assert.ok(html.includes("localStorage.setItem('admira-admirito-estilo',e)"));
});

test('sin «Otro consejo» ni «Elegir otro…»; doble clic en el consejo y en la cara', () => {
  assert.ok(!win.includes('id="asistOtro"') && !win.includes('id="asistElegir"') && !win.includes('asist-acc"'));
  assert.ok(html.includes("qs('#asistGlobo').addEventListener('dblclick'"));
  assert.ok(html.includes('asOtroConsejo(true); });'));
  assert.ok(win.includes('id="asistCaptura"'));
  assert.ok(html.includes('openAsistentes(); });'));
  assert.ok(html.includes('#asistf .asist-captura{position:absolute;inset:0;z-index:5'));
});

test('pistas de descubrimiento, y se mantienen 🔊 y □', () => {
  assert.ok(win.includes('title="Doble clic: otro consejo"'));
  assert.ok(win.includes('title="Doble clic: elegir otro asistente"'));
  assert.ok(win.includes('id="asistAltavoz"'));
  assert.ok(win.includes('data-max="asistf"'));
});
