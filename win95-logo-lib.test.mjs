import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  PALETA, COLORES_MICROSOFT, logoSVG, medidaLogo, estelaCuadros, VB_W, VB_H,
} from './win95-logo-lib.mjs';

const html = readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'windows95/index.html'), 'utf8');

test('el logo se centra en Monitor, Extended, barra fija u oculta y al cambiar de tamaño', () => {
  const casos = [
    { deskW: 640, deskH: 452 },
    { deskW: 640, deskH: 480 },
    { deskW: 1280, deskH: 800 },
    { deskW: 1600, deskH: 872 },
    { deskW: 900, deskH: 360 },
    { deskW: 800, deskH: 772 },
  ];
  for (const c of casos) {
    const m = medidaLogo(c);
    assert.ok(Math.abs(m.cx - m.deskCx) < 0.51, `cx ${m.cx} vs ${m.deskCx} en ${c.deskW}x${c.deskH}`);
    assert.ok(Math.abs(m.cy - m.deskCy) < 0.51, `cy ${m.cy} vs ${m.deskCy} en ${c.deskW}x${c.deskH}`);
    assert.ok(m.left >= -0.5 && m.top >= -0.5);
    assert.ok(m.left + m.width <= c.deskW + 0.5);
    assert.ok(m.top + m.height <= c.deskH + 0.5);
    assert.ok(m.width / m.height === VB_W / VB_H || Math.abs(m.width / m.height - VB_W / VB_H) < 0.02);
  }
});

test('la estela tiene filas de color, se encoge y se separa hacia la izquierda, con trazo negro', () => {
  const sq = estelaCuadros();
  assert.ok(sq.length >= 24);
  const filas = new Set(sq.map((s) => s.row));
  assert.equal(filas.size, 4);
  PALETA.filas.forEach((c, i) => {
    assert.ok(sq.some((s) => s.row === i && s.color === c));
  });
  sq.forEach((s) => {
    assert.equal(s.stroke, '#000000');
    assert.ok(s.sw >= 1);
  });
  const porFila = (r) => sq.filter((s) => s.row === r).sort((a, b) => a.x - b.x);
  const f = porFila(1);
  assert.ok(f.length >= 4);
  assert.ok(f[0].size < f[f.length - 1].size, 'más pequeños a la izquierda');
  const gapL = f[1].x - f[0].x;
  const gapR = f[f.length - 1].x - f[f.length - 2].x;
  assert.ok(gapL > gapR, `más separados a la izquierda (${gapL} vs ${gapR})`);
});

test('el paño es la nube Admira en verde, sin la bandera de 4 colores de Microsoft', () => {
  const svg = logoSVG({ txt: '#ffffff', sub: '#d8f4f4', id: 't' });
  assert.match(svg, /<svg /);
  assert.match(svg, /AdmiraNeXT/);
  assert.match(svg, />Admira</);
  assert.match(svg, />95</);
  assert.match(svg, new RegExp(PALETA.bandera, 'i'));
  const upper = svg.toUpperCase();
  COLORES_MICROSOFT.forEach((c) => {
    assert.equal(upper.includes(c.toUpperCase()), false, 'no debe usarse ' + c);
  });
  assert.doesNotMatch(svg, /#F14C28|#00A2E8|#FBB032|#7FBA00/i);
});

test('el escritorio centra el arte del fondo con CSS y la librería', () => {
  assert.match(html, /#wall \.art\{[^}]*left:\s*50%/);
  assert.match(html, /#wall \.art\{[^}]*top:\s*50%/);
  assert.match(html, /translate\(-50%,\s*-50%\)/);
  assert.match(html, /import \* as Win95Logo from '\/win95-logo-lib\.mjs/);
  assert.match(html, /function aplicarLogoFondo\(/);
  assert.match(html, /L\.medidaLogo|Win95Logo/);
  assert.match(html, /container-type:\s*size/);
});
