// Caja Tags arrastrable (Carlos, 13-dic-2026 13:22): se mueve por su barra de título, recuerda la posición en localStorage y por defecto
// sale abajo a la izquierda, sobre la caja del RESPONSABLE, sin tapar la previa del Mac1984.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { tagsPosDefecto, tagsPosLimitar, TAGS_POS_LS } from './assets/mac-hoy.js';

const leer = (f) => readFileSync(fileURLToPath(new URL(f, import.meta.url)), 'utf8');

test('por defecto: sobre la caja del responsable, abajo, sin pisar el Mac', () => {
  // normal: responsable a la izquierda del Mac
  const d = tagsPosDefecto({ W: 1051, H: 271, resp: { x: 8, y: 3, w: 341, h: 226 }, macX: 415, top0: 4, cajaW: 341, cajaH: 220 });
  assert.equal(d.x, 8); assert.equal(d.w, 341);
  assert.equal(d.y + 220, 229);
  assert.ok(d.x + d.w <= 415 - 6);
  // ampliado: la caja queda en la mitad inferior izquierda
  const a = tagsPosDefecto({ W: 1344, H: 1092, resp: { x: 8, y: 335, w: 388, h: 713 }, macX: 462, top0: 40, cajaW: 388, cajaH: 220 });
  assert.equal(a.x, 8); assert.equal(a.y, 1048 - 220);
  assert.ok(a.y > 1092 / 2);
});

test('sin caja del responsable visible: mitad izquierda abajo', () => {
  const d = tagsPosDefecto({ W: 1000, H: 270, resp: null, macX: 420, top0: 4, cajaW: 300, cajaH: 200 });
  assert.equal(d.x, 6);
  assert.ok(d.x + d.w <= 420 - 6);
  assert.equal(d.y, 270 - 6 - 200);
});

test('tagsPosLimitar mantiene la caja dentro del panel y bajo la barra de pestañas', () => {
  const g = { W: 1000, H: 270, top0: 40, cajaW: 300, cajaH: 200 };
  assert.deepEqual(tagsPosLimitar(-50, -50, g), { x: 4, y: 40 });
  assert.deepEqual(tagsPosLimitar(5000, 5000, g), { x: 696, y: 66 });
  assert.equal(TAGS_POS_LS, 'admira:mac-idea:caja:tags-pos');
});

test('código: asa en la barra de título, recuerdo en localStorage, tirador y cruz; ya no va centrada', () => {
  const mac = leer('./assets/mac-hoy.js');
  for (const k of ["cab.addEventListener('pointerdown'", "cab.setPointerCapture", 'guardarPos()', "hacerCajaRedimensionable(caja, 'tags', 'bd'", "ponerCruz(caja, 'Cerrar los tags', cerrar)", 'caja.hidden = false; colocar();']) assert.ok(mac.includes(k), k);
  const html = leer('./index.html');
  assert.ok(!html.includes('transform: translateX(-50%); width: min(460px'));
  assert.ok(html.includes('.mac-idea-tags-asa { cursor: move;'));
  assert.ok(html.includes('assets/mac-hoy.js?v=20261213-tags-arrastra'));
});
