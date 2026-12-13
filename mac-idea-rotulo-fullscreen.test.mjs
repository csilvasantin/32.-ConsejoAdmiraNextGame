import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { crearReproductorIdeas } from './assets/mac-idea.js';

/* 13-dic-2026 · Carlos: «la referencia que aparece en la pantalla la sacamos fuera para que no nos manche la imagen lo ponemos
   donde ahora esta sin actividad - imagen recibida y al hacer doble click en la pantalla se abre el monitor del Mac1984 a
   pantalla completa y con el boton esc o doble clic otra vez volvemos atrás». */
const rd = (p) => readFileSync(new URL('./' + p, import.meta.url), 'utf8');
const mac = rd('assets/mac-hoy.js');
const html = rd('index.html');

test('el rótulo y la etiqueta de estado ya no se pintan dentro de la pantalla', () => {
  assert.match(html, /\.mac-hoy-idea-cap \{ display: none !important; \}/);
  assert.match(html, /#mac-scumm \.mac-idea-estado \{ display: none !important; \}/);
});

test('el rótulo sale debajo del Mac pequeño, en el sitio de «sin actividad · Imagen recibida», solo mientras se ve #idea', () => {
  assert.match(mac, /rotulo\.className = 'council-preview__screen-status mac-idea-rotulo-bajo';/);
  assert.match(mac, /barra\.insertBefore\(rotulo, estado\.nextSibling\)/);
  assert.match(mac, /const on = !!rep && ideaEnPantallaBarra\(root\) && !!rep\.actual\(\);/);
  assert.match(mac, /barra\.classList\.toggle\('idea-rotulo-fuera', on\);/);
  // con captura real (la barra ya no está en modo idea) vuelve el texto de siempre
  assert.match(html, /#mac-scumm\.idea-rotulo-fuera > \.council-preview__screen-status:not\(\.mac-idea-rotulo-bajo\) \{ display: none !important; \}/);
  assert.match(mac, /montarRotuloYPantallaCompleta\(root\);/);
});

test('el reproductor avisa de los cambios de rótulo, pausa y mute', async () => {
  const rep = crearReproductorIdeas({ fetchImpl: null });
  let n = 0;
  const quitar = rep.alCambiar(() => { n++; });
  rep.pintarLeyenda();
  assert.equal(n, 1);
  rep.alternarPausa();
  rep.alternarMute();
  assert.equal(n, 3);
  quitar();
  rep.pintarLeyenda();
  assert.equal(n, 3);
});

test('doble clic en la pantalla: monitor a pantalla completa (Fullscreen API con fallback), Esc o doble clic vuelven', () => {
  assert.match(mac, /glass\.addEventListener\('dblclick'/);
  assert.match(mac, /capa\.requestFullscreen \? capa\.requestFullscreen\(/);
  assert.match(mac, /capa\.classList\.add\('sin-nativa'\)/);
  assert.match(mac, /capa\.addEventListener\('dblclick'/);
  assert.match(mac, /if \(k === 'Escape'\)/);
  assert.match(html, /\.mac-idea-pantalla-completa \{\s*position: fixed; inset: 0;/);
  // pantallas: Mac pequeño y Mac de la mesa, y la vista de cerca
  assert.match(mac, /root\.querySelectorAll\('#mac-hoy-glass, \.mac-scumm-glass'\)\.forEach\(\(glass\) => \{\s*let pendiente/);
  assert.match(mac, /const frontal = root\.querySelector\('#mac-hoy-front \.mac-hoy-front-stage'\);/);
});

test('en pantalla completa: ← → anterior/siguiente, espacio pausa, M mute y rótulo discreto abajo; conserva pausa y mute', () => {
  assert.match(mac, /else if \(k === 'ArrowRight'\)[^\n]*rep\.siguiente\(\);/);
  assert.match(mac, /else if \(k === 'ArrowLeft'\)[^\n]*rep\.anterior\(\);/);
  assert.match(mac, /k === ' ' \|\| k === 'Spacebar'\)[^\n]*rep\.alternarPausa\(\);/);
  assert.match(mac, /k === 'm' \|\| k === 'M'\)[^\n]*rep\.alternarMute\(\);/);
  assert.match(mac, /v\.muted = !!rep\.mudo \|\| \(media && !!pantallaCompleta\);/);
  assert.match(mac, /if \(rep\.pausado\) \{ if \(!v\.paused\) v\.pause\(\); \}/);
  assert.match(html, /\.mac-idea-pantalla-completa \.mac-idea-pc-rotulo \{/);
});

test('el clic simple espera por si llega el doble clic (ahora abre la media pantalla en el Mac pequeño); la capa de proyecto no lo intercepta con #idea', () => {
  assert.match(mac, /export const IDEA_DOBLE_CLIC_MS = 280;/);
  assert.match(mac, /if \(e\.detail >= 2\) return;/);
  assert.match(mac, /pendiente = setTimeout\(\(\) => \{[\s\S]*?alternarMedia\(\); return; \}[\s\S]*?openFront\(root, lastFetch\);\s*\}, IDEA_DOBLE_CLIC_MS\);/);
  const proy = rd('assets/mac-proyecto.js');
  assert.match(proy, /if \(sitio && sitio\.classList\.contains\('modo-idea'\)\) return;/);
});

test('cache-bust de los scripts cambiados', () => {
  assert.match(html, /assets\/mac-hoy\.js\?v=20261213-tags-arrastra/);
  assert.match(html, /assets\/mac-proyecto\.js\?v=20261213-tags-arrastra/);
  assert.match(mac, /mac-idea\.js\?v=20261213-tags-arrastra/);
});
