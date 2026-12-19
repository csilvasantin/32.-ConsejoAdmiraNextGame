import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  SAVERS, normalizarSs, normalizarTb, leerSs, guardarSs, leerTb, esperaMs,
  altoEscritorio, TASKBAR_H, estadoSaver, tickSaver, enZonaBarra, saverPorId,
} from './win95-pantalla-lib.mjs';

const html = readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'windows95/index.html'), 'utf8');
const css = readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'assets/win95-crt.css'), 'utf8');

test('hay protectores recreados en canvas, no .scr de Microsoft, más Media Player y Winamp', () => {
  const ids = SAVERS.map((s) => s.id);
  assert.deepEqual(ids, ['none', 'admira', 'stars', 'mystify', 'bounce', 'mediaplayer', 'winamp', 'admiratv', 'hashtag',
    'leyenda-jobs', 'leyenda-wozniak', 'leyenda-buffett', 'leyenda-disney', 'leyenda-rams', 'leyenda-lucas']);
  assert.equal(saverPorId('stars').label, 'Volando por el espacio');
  assert.doesNotMatch(html, /src=["'][^"']+\.scr/i);
  assert.doesNotMatch(html, /application\/octet-stream/);
});

test('preferencias: espera 1–99 min, por defecto 5; (Ninguno) desactiva el disparo', () => {
  assert.deepEqual(normalizarSs(null), { id: 'admira', waitMin: 5, activo: true });
  assert.equal(normalizarSs({ id: 'mystify', waitMin: 0 }).waitMin, 1);
  assert.equal(normalizarSs({ id: 'bounce', waitMin: 200 }).waitMin, 99);
  assert.equal(esperaMs(5), 5 * 60 * 1000);
  assert.equal(normalizarSs({ id: 'admira' }).activo, true);
  const mem = {};
  const st = { getItem: (k) => mem[k], setItem: (k, v) => { mem[k] = String(v); } };
  guardarSs(st, { id: 'stars', waitMin: 8 });
  assert.deepEqual(leerSs(st), { id: 'stars', waitMin: 8, activo: true });
});

test('barra fija reserva 28 px; auto-ocultable deja el escritorio a pantalla completa (snap usa deskH)', () => {
  assert.deepEqual(altoEscritorio({ extended: false, autohide: false }), { stageH: 480, deskH: 452, taskbarH: TASKBAR_H, topMax: 430 });
  assert.equal(altoEscritorio({ extended: false, autohide: true }).deskH, 480);
  assert.equal(altoEscritorio({ extended: true, viewportH: 800, autohide: false }).deskH, 772);
  assert.equal(altoEscritorio({ extended: true, viewportH: 800, autohide: true }).deskH, 800);
  assert.equal(enZonaBarra(476, 480, 8), true);
  assert.equal(enZonaBarra(400, 480, 8), false);
  assert.deepEqual(normalizarTb('auto'), { auto: true });
  assert.deepEqual(normalizarTb({ auto: false }), { auto: false });
});

test('los protectores de canvas avanzan y no se salen del marco', () => {
  const st = estadoSaver('mystify', 160, 100);
  tickSaver(st, 160, 100, 0.5);
  st.lines.forEach((ln) => ln.pts.forEach((p) => {
    assert.ok(p.x >= 0 && p.x <= 160);
    assert.ok(p.y >= 0 && p.y <= 100);
  }));
  const b = estadoSaver('bounce', 200, 120);
  b.logo.x = 190; b.logo.vx = 80;
  tickSaver(b, 200, 120, 1);
  assert.ok(b.logo.x + b.logo.w <= 200 + 0.01);
  assert.ok(b.logo.vx < 0);
});

test('el cristal CRT no cubre las ventanas; el diálogo tiene pestañas, espera y barra configurable', () => {
  // #crt-fx vive DENTRO de #stage, detrás de #desk / ventanas / barra
  const stage = html.slice(html.indexOf('id="stage"'), html.indexOf('id="crt-fx"') + 80);
  assert.match(stage, /id="stage"/);
  assert.match(html, /#stage #crt-fx\{/);
  assert.match(html, /#stage #crt-fx\{[^}]*z-index:\s*1/);
  assert.match(html, /#dispw[^}]*text-shadow:\s*none/);
  assert.match(html, /id="dispSsWait"/);
  assert.match(html, /Esperar:/);
  assert.match(html, /data-disptab="taskbar"/);
  assert.match(html, /Ocultar automáticamente/);
  assert.match(html, /Siempre visible/);
  assert.match(html, /id="tbmenu"/);
  assert.match(html, /id="tb-hot"/);
  assert.match(html, /Volando por el espacio/);
  assert.match(html, /Mystify/);
  assert.match(html, /import \* as Win95Pantalla from '\/win95-pantalla-lib\.mjs/);
  assert.match(css, /#crt-fx \.scan/);
});
