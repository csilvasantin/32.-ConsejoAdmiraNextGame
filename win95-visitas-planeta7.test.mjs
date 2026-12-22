import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { demoById, listDemos, parseOrdenDemo } from './win95-demos-lib.mjs';

const root = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(root, 'windows95/index.html'), 'utf8');

test('Visitas Planeta 7 · Terminator está en Inicio › Documentos › Demos con acción propia', () => {
  const d = demoById('visitas-planeta7');
  assert.ok(d, 'entrada visitas-planeta7 presente en DEMOS');
  assert.equal(d.label, 'Visitas Planeta 7 · Terminator');
  assert.equal(d.action, 'demo-visitas-planeta7');
  assert.equal(d.ico, 'demoPan');
  assert.ok(listDemos().some((x) => x.id === 'visitas-planeta7'));
});

test('Visitas Planeta 7 · Terminator se puede pedir por voz / Admirito', () => {
  for (const frase of [
    'Admira demo visitas planeta 7',
    'Admira demo planeta 7',
    'Admira demo terminator',
    'Admira demo planta de terminator',
  ]) {
    const r = parseOrdenDemo(frase);
    assert.ok(r && r.demo && r.demo.id === 'visitas-planeta7', 'debe resolver: ' + frase);
  }
});

test('Win95 cablea demo-visitas-planeta7 para lanzar Philips07 segmentado + segundo monitor dividido en un clic', () => {
  assert.match(html, /d\.action==='demo-visitas-planeta7'\|\|d\.id==='visitas-planeta7'[\s\S]{0,40}openVisitasPlaneta7\(\)/);
  assert.match(html, /id="visitasplaneta7"/);
  assert.match(html, /function openVisitasPlaneta7\(\)\{[\s\S]*?vp7Lanzar\(\);/);
  assert.match(html, /function vp7Lanzar\(\)\{[\s\S]*?dzEnviar\('philips'\)[\s\S]*?accion:'demo-pan04'/);
  assert.match(html, /Ambas órdenes enviadas \(Philips07 segmentado \+ segundo monitor del 04 dividido\)/);
  assert.match(html, /falló el segundo monitor del 04/);
  assert.match(html, /falló la Philips07/);
  assert.match(html, /win95-demos-lib\.mjs\?v=20261222-planeta7/);
});
