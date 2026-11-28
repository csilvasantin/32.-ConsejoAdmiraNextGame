// Ronda 7 (Carlos 28-nov): interfaz compacta del modo Deus.
// El texto solo aparece en la caja; Determinismo y Libre Albedrío sustituyen a «Mostrar flujo».
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { alturaFranjaTextos } from './win95-deus-scene.mjs';

const html = readFileSync(new URL('./windows95/index.html', import.meta.url), 'utf8');
const sceneSrc = readFileSync(new URL('./win95-deus-scene.mjs', import.meta.url), 'utf8');

test('ronda 7: las 3 líneas de fuera quedan solo para lectores de pantalla', () => {
  assert.match(html, /\.deus-subs,\.deus-hint,\.deus-src\{position:absolute!important;width:1px!important;height:1px!important;overflow:hidden!important;clip:rect\(0,0,0,0\)!important/);
  assert.doesNotMatch(html, /\.deus-subs\{[^}]*min-height:3\.2em/);
  assert.doesNotMatch(html, /\.deus-hint\{[^}]*margin:6px/);
  assert.doesNotMatch(html, /\.deus-src\{[^}]*font-size:10px/);
  assert.match(sceneSrc, /aria-live="polite"/);
  assert.match(sceneSrc, /id="deus-src"/);
});

test('ronda 7: el texto visible solo está en la caja «¿Qué quieres?»', () => {
  assert.match(sceneSrc, /placeholder="¿Qué quieres\?"/);
  assert.doesNotMatch(sceneSrc, /placeholder="¿Qué quieres\? \(o hidef/);
  assert.match(sceneSrc, /function mensajeEnCaja\(/);
  assert.match(sceneSrc, /inp\.value = msg \|\| ''/);
  assert.doesNotMatch(sceneSrc, /#deus-hint'\)\.textContent = (hd\.error|sim\.mensaje)/);
});

test('ronda 7: Determinismo y Libre Albedrío sustituyen a Mostrar flujo; Píldora azul se mantiene', () => {
  assert.doesNotMatch(sceneSrc, />Mostrar flujo</);
  assert.match(sceneSrc, /data-deus-hidef="determinista">Determinismo</);
  assert.match(sceneSrc, /data-deus-hidef="libre">Libre Albedrío</);
  assert.doesNotMatch(sceneSrc, /Albedría/);
  assert.match(sceneSrc, /data-deus-exit>Píldora azul</);
  assert.match(sceneSrc, /hidef\('determinista', false\)/);
  assert.match(sceneSrc, /hidef\('libre', false\)/);
  // los comandos tecleados siguen llegando a parseHidef
  assert.match(sceneSrc, /const hd = parseHidef\(raw\)/);
  assert.match(html, /\.deus-btn-determinismo\{[^}]*#3a7ad4/);
  assert.match(html, /\.deus-btn-albedrio\{[^}]*#ffd078/);
});

test('ronda 7: la franja es compacta y el flujo de nodos se pinta siempre (Mostrar flujo no lo ocultaba)', () => {
  assert.equal(alturaFranjaTextos(480), 52);
  assert.equal(alturaFranjaTextos(720), 56);
  assert.ok(alturaFranjaTextos(720) < 150, 'gana espacio a la escena');
  // el enlace cara→nodos no depende de ningún botón
  assert.match(sceneSrc, /if \(consejo\) link\(bajo, consejo/);
  assert.match(sceneSrc, /link\(bajo, n, n\.color/);
  assert.match(sceneSrc, /«Mostrar flujo» no ocultaba el flujo/);
});
