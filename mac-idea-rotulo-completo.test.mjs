// Mac 1984 #idea (Carlos, 13-dic-2026 12:22): el rótulo de abajo nunca se corta con «…»; si cabe entero se queda quieto,
// si no se desplaza entero (~40 px/s, pausa al principio y al final) y con prefers-reduced-motion se parte en varias líneas.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { leyendaIdea, tituloIdea } from './assets/mac-idea.js';

const leer = (f) => readFileSync(fileURLToPath(new URL(f, import.meta.url)), 'utf8');
const mac = leer('./assets/mac-hoy.js');
const html = leer('./index.html');

test('leyenda del rótulo: el título completo, sin recortar con «…»', () => {
  const largo = 'Niantic Spatial, Inc. just rebuilt Sanctuary of the Sound, the enormous 3D map of the world that now lets robots and phones know exactly where they are';
  const l = leyendaIdea({ titulo: largo }, 7, 164);
  assert.equal(l, 'IDEA 8/164 · ' + largo);
  assert.ok(!/…$/.test(l));
  assert.ok(tituloIdea({ titulo: 'x'.repeat(200) }).length <= 38, 'tituloIdea sigue recortando por defecto (otros usos)');
});

test('desplazamiento: texto interior animado por JS a 40 px/s con pausa; quieto si cabe; nada con reduced-motion', () => {
  assert.match(mac, /export const ROTULO_VELOCIDAD = 40/);
  assert.match(mac, /export function rotuloDesplazar\(txt\)/);
  assert.match(mac, /if \(rotuloQuieto\(\)\) return false/);
  assert.match(mac, /if \(sobra <= 2/);
  assert.match(mac, /mov\.animate\(\[/);
  assert.match(mac, /iterations: Infinity/);
  assert.match(mac, /<span class="mac-idea-rotulo-txt"><span class="mac-idea-rotulo-mov"><\/span><\/span>/, 'rótulo de abajo con texto interior');
  assert.match(mac, /<div class="mac-idea-pc-rotulo"><span class="mac-idea-rotulo-txt"><span class="mac-idea-rotulo-mov"><\/span><\/span><\/div>/, 'rótulo de pantalla completa con texto interior');
  assert.match(mac, /rotuloDesplazar\(rotTxt\)/);
  assert.match(mac, /rotuloDesplazar\(rotTxtPc\)/);
});

test('CSS: sin puntos suspensivos en el rótulo; con reduced-motion se parte en líneas', () => {
  const bloque = (ini, fin) => html.slice(html.indexOf(ini), html.indexOf(fin, html.indexOf(ini)));
  const rot = bloque('Rótulo con la frase de la idea', 'Cruz para cerrar las cajas');
  assert.doesNotMatch(rot, /text-overflow:\s*ellipsis/);
  assert.match(rot, /prefers-reduced-motion: reduce[\s\S]*white-space: normal/);
  assert.doesNotMatch(bloque('#mac-scumm .mac-idea-rotulo-bajo {', '#mac-scumm .mac-idea-rotulo-bajo[hidden]'), /text-overflow:\s*ellipsis/);
  assert.match(html, /#mac-scumm \.mac-idea-rotulo-txt \{ min-width: 0; flex: 0 1 auto; overflow: hidden; text-overflow: clip/);
  for (const sel of ['.mac-idea-pantalla-completa .mac-idea-pc-rotulo {', '.mac-idea-media-pantalla .mac-idea-pc-rotulo {']) {
    const i = html.indexOf(sel); assert.ok(i > 0, sel);
    assert.doesNotMatch(html.slice(i, html.indexOf('}', i)), /text-overflow:\s*ellipsis/, sel);
  }
  assert.doesNotMatch(html.slice(html.indexOf('.mac-idea-max-idea {'), html.indexOf('}', html.indexOf('.mac-idea-max-idea {'))), /ellipsis/);
});
