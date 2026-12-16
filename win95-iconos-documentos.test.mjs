// Carlos 16-dic-2026 10:24 (t1336u): cada demo y cada presentación de Inicio → Documentos conserva su icono propio.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DEMOS } from './win95-demos-lib.mjs';
import * as PRES from './win95-presentaciones-lib.mjs';

const html = readFileSync(new URL('./windows95/index.html', import.meta.url), 'utf8');
const definido = (ico) => new RegExp('(^|[\\s{,])' + ico + '\\s*:\\s*(SV\\(|\'<svg|\'icons/|\'icono_)', 'm').test(html);

test('cada demo de Documentos → Demos tiene un icono propio definido (no el genérico ni la flecha)', () => {
  assert.ok(DEMOS.length >= 12);
  for (const d of DEMOS) {
    assert.ok(d.ico && !['txt', 'lnkarr', 'docs', 'folder'].includes(d.ico), d.label + ' sin icono propio: ' + d.ico);
    assert.ok(definido(d.ico), d.label + ': icono «' + d.ico + '» no definido en ICONS');
  }
  const ca = DEMOS.find((d) => d.id === 'contenido-autonomo');
  assert.equal(ca.ico, 'demoAuto');
});

test('cada presentación de Documentos → Presentaciones tiene un icono definido', () => {
  const lista = typeof PRES.listaPresentaciones === 'function' ? PRES.listaPresentaciones() : PRES.PRESENTACIONES;
  assert.ok(Array.isArray(lista) && lista.length >= 1);
  for (const p of lista) {
    const ico = p.ico || 'demoAdmira';
    assert.ok(!['txt', 'lnkarr'].includes(ico), p.label + ' con icono genérico');
    assert.ok(definido(ico), p.label + ': icono «' + ico + '» no definido');
  }
});

test('en el 2.º nivel (#sub2) la flechita de acceso directo es pequeña y va encima, como en #sub', () => {
  for (const sel of ['#sub2 .mi .lnk-arr{position:absolute', '#sub2 .mi .lnk-arr svg,#sub2 .mi .lnk-arr img{width:10px;height:10px']) assert.ok(html.includes(sel), sel);
  // el submenú de Demos sigue pintando el icono de cada demo
  assert.match(html, /function showDemosSub\(anchor\)[\s\S]{0,1500}fila\(d\.ico,d\.name/);
});
