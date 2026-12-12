// Menú H del home (12-dic-2026, Carlos 14:15): pulsar el nombre del consejero abre su Ficha; donde estaba «Ficha»
// va la casilla de la pregunta, y «Preguntar» (o Intro) se la envía a ese consejero.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const menu = readFileSync(new URL('./assets/consejo-menu-h.js', import.meta.url), 'utf8');
const app = readFileSync(new URL('./app.flt-100529.js', import.meta.url), 'utf8');
const idx = readFileSync(new URL('./index.html', import.meta.url), 'utf8');

test('el nombre del consejero es un botón «Ver ficha» que abre la ficha; ya no hay botón Ficha', () => {
  assert.match(menu, /<button type="button" class="mh-nom" data-mh="ficha" data-v="' \+ esc\(m\.persona\) \+ '" title="Ver ficha"/);
  assert.doesNotMatch(menu, />Ficha<\/button>/);
  assert.match(menu, /if \(acc === 'ficha' && a\) \{ a\.ficha\(v\); return; \}/);
  assert.match(menu, /button\.mh-nom\{[^}]*cursor:pointer/);
  assert.match(menu, /button\.mh-nom:hover[^{]*\{text-decoration:underline/);
});

test('donde estaba Ficha va la casilla de la pregunta, detrás de Preguntar', () => {
  const fila = menu.slice(menu.indexOf('miembros.forEach'), menu.indexOf('vac.forEach'));
  assert.ok(fila.indexOf('data-mh="preguntar"') < fila.indexOf('class="mh-preg"'));
  assert.match(fila, /placeholder="Escribe tu pregunta…"/);
  assert.match(menu, /input\.mh-preg\{/);
});

test('Preguntar e Intro envían la pregunta escrita; vacía, se elige al consejero y el foco va a la casilla', () => {
  assert.match(menu, /if \(acc === 'preguntar' && a\) \{ enviarPregunta\(b, v\); return; \}/);
  assert.match(menu, /e\.key !== 'Enter'[\s\S]*mh-preg/);
  assert.match(menu, /if \(!texto\) \{ a\.preguntar\(persona\); if \(inp\) inp\.focus\(\); return; \}/);
  assert.match(menu, /a\.preguntarTexto\(persona, conIdioma\(conProyecto\(texto\)\)\)/);
  assert.match(menu, /if \(ok !== false && inp\) inp\.value = '';/);
});

test('la pregunta sale por el mismo camino que la caja de abajo (sendMessage) en la copia servida', () => {
  const i = app.indexOf('preguntarTexto: (persona, texto) => {');
  assert.ok(i > 0);
  const cuerpo = app.slice(i, i + 1200);
  assert.match(cuerpo, /selectAgentByPersona\(persona\)/);
  assert.match(cuerpo, /sendMessage\(\)/);
});

test('la silla vacía sigue igual', () => {
  assert.match(menu, /Silla vacía<\/span><button type="button" disabled>Vacante<\/button>/);
});

test('la home carga las versiones nuevas del menú H y de la app', () => {
  assert.match(idx, /consejo-menu-h\.js\?v=20261212-gadgets-altavoz/);
  assert.match(idx, /app\.flt-100529\.js\?v=20261212-menu-h-altavoz/);
});
