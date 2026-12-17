// Admirito lanza demos con el desplegable + ▶ y por voz (Carlos, 13-dic-2026, t681u).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DEMOS, listDemos, parseOrdenDemo, normalizarOrden, clavesDemo } from './win95-demos-lib.mjs';

const html = readFileSync(new URL('./windows95/index.html', import.meta.url), 'utf8');

test('normaliza mayúsculas, acentos, signos y espacios', () => {
  assert.equal(normalizarOrden('  Admira, DEMO   PortAventura-NeXT. '), 'admira demo portaventura next');
  assert.equal(normalizarOrden('Gràcia'), 'gracia');
});

test('«Admira Demo PortAventuraNeXT» y sus variantes lanzan la demo de PortAventuraNeXT', () => {
  for (const t of [
    'Admira Demo PortAventuraNeXT', 'admira demo portaventura next', 'ADMIRA DEMO PORTAVENTURANEXT',
    'Admira, demo Port Aventura Next.', 'Admirito, lanza la demo PortAventura NeXT', 'demo portaventuranext',
    'admira demo portaventura next por favor', 'Admira Demo PortAventura',
  ]) {
    const r = parseOrdenDemo(t);
    assert.ok(r && r.ok, t);
    assert.equal(r.demo.id, 'portaventuranext', t);
  }
});

test('cada demo de la lista se puede pedir por su nombre', () => {
  for (const d of listDemos()) {
    const nombre = d.label.replace(/^Demo /, '');
    const r = parseOrdenDemo('Admira Demo ' + nombre);
    assert.ok(r && r.ok, d.label);
    assert.equal(r.demo.id, d.id, d.label);
    assert.ok(clavesDemo(d).length >= 1, d.id); // desde el 16-dic-2026 las etiquetas ya no llevan «Demo », así que etiqueta e id pueden coincidir
  }
});

test('alias habituales y demo desconocida', () => {
  assert.equal(parseOrdenDemo('Admira demo stream deck').demo.id, 'streamdeck');
  assert.equal(parseOrdenDemo('admira demo zapatillas').demo.id, 'xtore-segmentado');
  assert.equal(parseOrdenDemo('Admira demo AdmiraNeXT').demo.id, 'admiranext');
  const x = parseOrdenDemo('Admira demo inventada');
  assert.equal(x.ok, false);
  assert.equal(x.motivo, 'desconocida');
  assert.equal(parseOrdenDemo('Admira demo').ok, false);
});

test('lo que no es una orden de demo se ignora', () => {
  assert.equal(parseOrdenDemo('hola qué tal'), null);
  assert.equal(parseOrdenDemo(''), null);
  assert.equal(parseOrdenDemo('Admira cuéntame un consejo'), null);
});

test('ventana de Admirito: desplegable de demos + ▶ sustituyen a «Ocultar»; ocultar sigue posible', () => {
  const win = html.slice(html.indexOf('<div id="asistf"'), html.indexOf('<!-- Energía de AdmiraNeXT01'));
  assert.doesNotMatch(win, /id="asistFin"/);
  assert.doesNotMatch(win, />Ocultar</);
  assert.match(win, /id="asistDemoSel"/);
  assert.match(win, /id="asistDemoPlay"/);
  assert.match(win, /id="asistMic"[^>]*aria-pressed="false"/);
  assert.doesNotMatch(win, /Otro consejo/);
  assert.doesNotMatch(win, /Elegir otro…/);
  assert.match(win, /<option value="metahuman">Metahuman<\/option>/);
  assert.match(win, /data-close="asistf"/); // × sigue ocultando
  assert.match(html, /op\('__ocultar','— Ocultar asistente —'\)/);
  assert.match(html, /if\(v==='__ocultar'\)\{ asOcultar\(\); return true; \}/);
});

test('un solo lanzador: Admirito llama a openStartDemo, el mismo de Inicio → Documentos', () => {
  const b = html.slice(html.indexOf('function asLanzarDemo'), html.indexOf('function asJugarDemo'));
  assert.match(b, /openStartDemo\(d\)/);
  assert.doesNotMatch(b, /window\.open|openBrowser|brNavegar|location\.href/);
  assert.match(html, /fila\(d\.ico,d\.name,function\(\)\{ openStartDemo\(d\); \}/); // el menú de siempre
  assert.match(html, /qs\('#asistDemoPlay'\)\.addEventListener\('click',asJugarDemo\)/);
});

test('voz: el resultado del reconocimiento pasa por parseOrdenDemo y Admirito confirma en el globo', () => {
  const b = html.slice(html.indexOf('function asVozDemo'), html.indexOf('function asMicPintar'));
  assert.match(b, /parseOrdenDemo\(texto\)/);
  assert.match(html, /asEscribirGlobo\('Lanzando '\+d\.name\+'…',true\)/);
  assert.match(html, /rec\.lang='es-ES'/);
  assert.match(html, /window\.AdmiritoDemos=\{/);
  // el micro solo con el botón, y se apaga al ocultar a Admirito
  assert.match(html, /qs\('#asistMic'\)\.addEventListener\('click',asMicAlternar\)/);
  assert.match(html, /asSondeoConsejos\(false\); asMicParar\(\);/);
});

test('el html importa la librería de demos con la versión nueva', () => {
  assert.match(html, /win95-demos-lib\.mjs\?v=20261216-universidad/); // 16-dic-2026: Universidad › Entrenos (ENTRENOS)
  assert.ok(DEMOS.length >= 8);
});
