// Encargo #7779 · Extended/Monitor y salvapantallas en Configuración, fuera de Ejecutar y del reloj.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(raiz, 'windows95/index.html'), 'utf8');

test('Inicio → Configuración abre Propiedades de Pantalla con Monitor/Extended y Vista previa', () => {
  assert.match(html, /id="dispw"/);
  assert.match(html, /Propiedades de Pantalla/);
  assert.match(html, /data-disptab="ssaver"/);
  assert.match(html, /data-disptab="settings"/);
  assert.match(html, /id="dispSsPrev"/);
  assert.match(html, />Vista previa</);
  assert.match(html, /name="dispMode"/);
  assert.match(html, /value="monitor"/);
  assert.match(html, /value="extended"/);
  assert.match(html, /id="dispOk"/);
  assert.match(html, /id="dispApply"/);
  assert.match(html, /function openDisplayProps\(/);
  assert.match(html, /function displayModeWrite\(/);
  assert.match(html, /function wireDisplayProps\(/);
  assert.match(html, /applyCrtCommand\(\{action:'crt',feature:'extended',mode:'on'\}/);
  assert.match(html, /applyCrtCommand\(\{action:'crt',feature:'monitor',mode:'on'\}/);
  assert.match(html, /item\('ssaver','Pantalla\.\.\.',function\(\)\{ openDisplayProps\('settings'\); \}\);/);
  assert.match(html, /item\('ssaver','Protector de pantalla\.\.\.',function\(\)\{ openDisplayProps\('ssaver'\); \}\);/);
  assert.match(html, /case 'ssaver': openDisplayProps\('ssaver'\);/);
  assert.match(html, /openDisplayProps\('settings'\)/);
  assert.match(html, /ssStart\(\)/);
});

test('el clic en el reloj de la bandeja ya no lanza el salvapantallas', () => {
  const i = html.indexOf("qs('#clock')");
  assert.ok(i > 0);
  // El bloque de arranque del reloj no llama a ssStart ni pone el título de protector.
  const clockBlock = html.slice(html.indexOf('// reloj:'), html.indexOf('// reloj:') + 500);
  assert.match(clockBlock, /solo muestra la hora/);
  assert.doesNotMatch(clockBlock, /ssStart\(/);
  assert.doesNotMatch(clockBlock, /Protector de pantalla/);
  assert.doesNotMatch(html, /#clock\{cursor:pointer\}/);
  assert.match(html, /#clock\{cursor:default\}/);
  assert.doesNotMatch(html, /qs\('#clock'\)\.title='Protector de pantalla'/);
  assert.doesNotMatch(html, /qs\('#clock'\)\.addEventListener\('click'/);
});

test('Ejecutar no sugiere monitor ni extended y el script principal sigue siendo válido', () => {
  const run = html.slice(html.indexOf('function openRunDlg'), html.indexOf('function openRunDlg') + 2500);
  assert.doesNotMatch(run, /<b>Monitor<\/b>/);
  assert.doesNotMatch(run, /<b>Extended<\/b>/);
  const m = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((x) => x[1]).find((s) => s.includes('var DISP='));
  assert.ok(m);
  assert.doesNotThrow(() => new Function(m));
});
