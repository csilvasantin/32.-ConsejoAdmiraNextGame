// Admirito: globo sin desbordes, altavoz, escenario maximizado y reconocimiento difuso (Carlos, 13-dic-2026, 13:51).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseOrdenDemo, demoParecida } from './win95-demos-lib.mjs';
const html = readFileSync(new URL('./windows95/index.html', import.meta.url), 'utf8');

test('reconoce transcripciones aproximadas de PortAventura', () => {
  for (const t of ['demo puerta ventura next', 'demo porta bentura', 'demo portabentura neks', 'demo puerta aventura', 'Admira demo puerta ventura']) {
    const r = parseOrdenDemo(t);
    assert.ok(r && r.ok, t);
    assert.equal(r.demo.id, 'portaventuranext', t);
  }
  assert.equal(parseOrdenDemo('demo matriks').demo.id, 'matrix');
  assert.equal(parseOrdenDemo('demo stream dek').demo.id, 'streamdeck');
});

test('lo que no se parece a ninguna demo sigue sin reconocerse', () => {
  for (const t of ['demo foo', 'demo inventada', 'demo tienda']) assert.equal(parseOrdenDemo(t).ok, false, t);
  assert.equal(demoParecida('xyz'), null);
  assert.equal(parseOrdenDemo('hola qué tal'), null);
});

test('el globo no deja salir el texto: alto fijo, recorte y desplazamiento interior', () => {
  assert.match(html, /<div class="asist-globo-txt" id="asistGloboTxt"><\/div>/);
  assert.match(html, /#asistf \.asist-globo\{height:64px;box-sizing:border-box;overflow:hidden/);
  assert.match(html, /\.asist-globo-txt\{height:100%;overflow-y:auto/);
  assert.match(html, /No te he entendido\. Elige en la lista o di «Demo PortAventuraNeXT»/);
  assert.match(html, /He oído: «/);
  assert.doesNotMatch(html, /No reconozco esa demo\. Prueba con/);
});

test('altavoz 🔊 con speechSynthesis, voz española o inglesa según la página', () => {
  assert.match(html, /id="asistAltavoz"/);
  assert.match(html, /new SpeechSynthesisUtterance\(t\)/);
  assert.match(html, /function asVozElegir\(idioma\)/);
  assert.match(html, /alt\.addEventListener\('click',asAltavozClic\)/);
  // mientras habla, el micro se pausa y no se reinicia solo
  assert.match(html, /ASIST\.pausaHabla\) return;/);
});

test('maximizar: botón □ y escenario con cara centrada, telón, foco, notas y confeti', () => {
  assert.match(html, /data-max="asistf"/);
  assert.match(html, /#asistf\.max \.asist-cara iframe\{left:50%/);
  assert.match(html, /@keyframes asistBaile/);
  assert.match(html, /asist-confeti/);
  assert.match(html, /asist-nota/);
  assert.match(html, /asEscenarioFiesta\(\);/);
  assert.match(html, /prefers-reduced-motion:reduce\)\{#asistf\.max \.asist-cara iframe\{animation:none\}/);
});
