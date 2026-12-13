// Mac 1984 #idea (Carlos, 13-dic-2026 09:48): botones «Responsable» y «Misiones» de la barra, escenario limpio al cerrar las cajas,
// y rótulo de abajo con la frase de la idea (plan de Ideas del Consejo o Grok), título tras 5 s de ratón encima y desplazamiento.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as lib from './win95-idea-equipo-lib.mjs';
import { separarFrase } from './functions/api/win95/idea-equipo.js';

const leer = (f) => readFileSync(fileURLToPath(new URL(f, import.meta.url)), 'utf8');
const mac = leer('./assets/mac-hoy.js');
const html = leer('./index.html');
const api = leer('./functions/api/win95/idea-equipo.js');

test('frase del plan: primera frase del resumen; nada si no hay resumen o es de serie', () => {
  assert.equal(lib.fraseDePlan({ resumen: 'Una app reconoce caras. Luego las clasifica.' }), 'Una app reconoce caras.');
  assert.equal(lib.fraseDePlan({ resumen: '' }), '');
  assert.equal(lib.fraseDePlan({ resumen: 'Algo.', deSerie: true }), '');
  assert.equal(lib.fraseDePlan(null), '');
});

test('validarFrase: una sola frase, sin markdown, sin enlaces y sin cifras inventadas', () => {
  assert.equal(lib.validarFrase('Una aplicación que reconoce la expresión de una cara y la explica en pantalla.', '').ok, true);
  assert.equal(lib.validarFrase('Primera frase de la idea explicada. Segunda frase que sobra aquí.', '').ok, false);
  assert.equal(lib.validarFrase('Una idea que mejora un 40 % la atención de la gente.', 'sin numeros').ok, false);
  assert.equal(lib.validarFrase('Una idea con 40 mejoras explicadas para todo el mundo.', 'tiene 40 mejoras').ok, true);
  assert.equal(lib.validarFrase('Corto', '').ok, false);
  assert.equal(lib.validarFrase('Mira esto en https://example.com para entender la idea.', '').ok, false);
  assert.match(lib.encargoFrase({ id: 'abcd1234', title: 'Título' }, null).mensaje, /UNA sola frase/);
});

test('separarFrase: la respuesta combinada de Grok se parte en misión y frase', () => {
  const r = separarFrase('Primera frase de la misión. Segunda frase.\nFRASE: Una idea que explica algo con claridad.');
  assert.equal(r.mision.trim(), 'Primera frase de la misión. Segunda frase.');
  assert.equal(r.frase, 'Una idea que explica algo con claridad.');
  assert.deepEqual(separarFrase('Solo misión.'), { mision: 'Solo misión.', frase: '' });
});

test('endpoint: la frase solo se pide con frases=1, va con los mismos límites y se guarda junto a la misión', () => {
  assert.match(api, /qp\.get\("frases"\) === "1"/);
  assert.match(api, /tomarCerrojo\(store, "frase:" \+ id, ahora\)/);
  assert.match(api, /LIMITE_DIARIO/);
  assert.match(api, /fraseDePlan\(planes && planes\[id\]\)/);
  assert.match(api, /v\.fraseVia = "grok"/);
  assert.match(mac, /'&frases=1'/);
});

test('barra: «Responsable» a la izquierda del desplegable y «Misiones» alterna la caja MISIÓN solo con #idea a la vista', () => {
  assert.match(mac, /function montarBarraPestanas\(root\)/);
  assert.match(mac, /sel\.parentNode\.insertBefore\(botonResp, sel\)/);
  assert.match(mac, /data-misiones-toggle/);
  assert.match(mac, /if \(!b \|\| !ideaALaVista\(\)\) return;/);
  assert.match(mac, /stopImmediatePropagation\(\)/);
  assert.match(mac, /alternarCajaIdea\('preview-mision'\)/);
  assert.match(mac, /alternarCajaIdea\('preview-equipo'\)/);
  assert.doesNotMatch(mac, /mac-idea-caja-restaurar/);
  assert.match(mac, /k === 'r' \|\| k === 'R'/);
  assert.match(html, /\.mac-idea-tab-responsable \{/);
});

test('rótulo: frase de la idea, título tras 5 s con el ratón encima, desplazamiento ~40 px/s y prefers-reduced-motion', () => {
  assert.match(mac, /setTimeout\(\(\) => \{ hoverT = null; mostrandoTitulo = true; refrescarRotulo\(\); \}, 5000\)/);
  assert.match(mac, /sobra \/ ROTULO_VELOCIDAD/);
  assert.match(mac, /prefers-reduced-motion: reduce/);
  assert.match(html, /\.mac-idea-rotulo-mov \{ display: inline-block/);   // el desplazamiento lo anima rotuloDesplazar (WAAPI), ya no un @keyframes
  assert.match(html, /@media \(prefers-reduced-motion: reduce\)/);
});

test('caché nueva', () => {
  assert.match(html, /assets\/mac-hoy\.js\?v=20261213-tags-arrastra/);
  assert.match(mac, /mac-idea\.js\?v=20261213-tags-arrastra/);
});
