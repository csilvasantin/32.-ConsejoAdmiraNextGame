// Admirito se activa con «Hola Admira» / «Hi Admira» y escucha continua (Carlos, 13-dic-2026, 13:46).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseOrdenDemo } from './win95-demos-lib.mjs';
await import('./hola-intent.js');
const H = globalThis.HolaIntent;
const html = readFileSync(new URL('./windows95/index.html', import.meta.url), 'utf8');

test('/hola reconoce «Hi Admira» además de «Hola Admira» (mismo intérprete)', () => {
  for (const t of ['Hola Admira', 'Hi Admira', 'hi, Admira!', 'Hello Admira', 'HOLA ADMIRA.']) assert.equal(H.despertar(t).ok, true, t);
  assert.equal(H.despertar('Hi Admira, demo PortAventura NeXT').resto, 'demo portaventura next');
  assert.equal(H.despertar('Hola Steve').ok, false);
});

test('«Hi Admira, demo X» también es una orden de demo', () => {
  const r = parseOrdenDemo('Hi Admira, demo PortAventura NeXT');
  assert.ok(r && r.ok);
  assert.equal(r.demo.id, 'portaventuranext');
});

test('Win95 carga el intérprete de /hola y Admirito lo reutiliza (no lo duplica)', () => {
  assert.match(html, /<script src="\/hola-intent\.js\?v=[^"]+"><\/script>/);
  const b = html.slice(html.indexOf('function asDespertar('), html.indexOf('function asDormir('));
  assert.match(b, /window\.HolaIntent/);
  assert.match(b, /H\.despertar\(texto\)/);
  assert.doesNotMatch(html, /function despertar\(/);
});

test('«Hola Admira» solo despierta; la frase siguiente es la orden; en la misma frase se lanza ya', () => {
  const b = html.slice(html.indexOf('function asFraseVoz('), html.indexOf('function asMicPintar('));
  assert.match(b, /ASIST\.despierto=true/);
  assert.match(b, /Te escucho…/);
  assert.match(b, /I'm listening…/);
  assert.match(b, /if\(d\.resto\)/);
  assert.match(b, /if\(ASIST\.despierto\)/);
  assert.match(b, /return asVozDemo\(t\)/); // «Admira Demo X» sigue igual
  assert.match(html, /rec\.onresult[\s\S]{0,300}asFraseVoz\(t\)/);
});

test('escucha continua: reinicio con espera creciente, 🎙 como interruptor recordado, parar al ocultar', () => {
  assert.match(html, /rec\.continuous=true/);
  assert.match(html, /Math\.min\(8000,400\*Math\.pow\(2/);
  assert.match(html, /admira-admirito-escucha/);
  assert.match(html, /localStorage\.getItem\(ASIST_VOZ_KEY\)!=='off'/); // encendida por defecto
  assert.match(html, /navigator\.permissions\.query\(\{name:'microphone'\}\)/);
  assert.match(html, /document\.addEventListener\('pointerdown',asMicPrimerGesto,true\)/);
  assert.match(html, /if\(!abierta\) asMicAuto\(\);/);
  assert.match(html, /asSondeoConsejos\(false\); asMicParar\(\);/);
});
