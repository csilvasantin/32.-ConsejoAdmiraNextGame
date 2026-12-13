// Mac 1984 #idea (Carlos, 13-dic-2026 09:21 y 09:24): media pantalla sin caja encima del vídeo, cruz para cerrar las cajas,
// altavoz retro pulsable en el rótulo de abajo y botón reproducir/pausar en la barra de tiempo.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as macHoy from './assets/mac-hoy.js';

const mac = readFileSync(fileURLToPath(new URL('./assets/mac-hoy.js', import.meta.url)), 'utf8');
const html = readFileSync(fileURLToPath(new URL('./index.html', import.meta.url)), 'utf8');

test('media pantalla: ninguna caja de información encima del vídeo; pantalla completa la conserva', () => {
  const media = mac.match(/capa\.innerHTML = media\s*\? '([^']*)'/)[1];
  assert.doesNotMatch(media, /mac-idea-pc-equipo/);
  assert.match(media, /mac-idea-slider/);
  const completa = mac.slice(mac.indexOf("capa.innerHTML = media"), mac.indexOf("capa.innerHTML = media") + 3000).split("\n").find((l) => l.trim().startsWith(": '<video"));
  assert.match(completa, /mac-idea-pc-equipo/);
});

test('cruz: en las cajas del PREVIEW, en la de pantalla completa y en la misión maximizada (ahí = Volver); se recuerda en localStorage', () => {
  assert.match(mac, /ponerCruz\(caja, 'Ocultar ' \+ texto/);
  assert.match(mac, /ponerCruz\(cajaEq, 'Ocultar la caja del consejero'/);
  assert.match(mac, /mac-idea-caja-cruz mac-idea-max-cerrar/);
  assert.match(mac, /closest\('\.mac-idea-max-cerrar'\)/);
  assert.match(mac, /'admira:mac-idea:caja-oculta:'/);
  assert.doesNotMatch(mac, /mac-idea-caja-restaurar/);   // desde el 13-dic 09:48 se reabren desde la barra (Responsable / Misiones)
  assert.match(html, /\.mac-idea-caja-cruz \{/);
  assert.match(html, /\.mac-idea-pc-equipo\.oculta-usuario \{ display: none !important; \}/);
});

test('altavoz retro: SVG de pixel art, sin emoji, pulsable (≥ 28 px) y con aria-label; quita el emoji del texto', () => {
  const mudo = macHoy.altavozSvg(true), sonido = macHoy.altavozSvg(false);
  assert.match(mudo, /^<svg /); assert.match(sonido, /^<svg /);
  assert.notEqual(mudo, sonido);
  assert.doesNotMatch(mudo + sonido, /🔇|🔊/);
  assert.match(mudo, /#e0503a/); assert.match(sonido, /#9dffb8/);
  assert.equal(macHoy.leyendaSinIcono('IDEA 2/162 · Alvin Ali · 🔇'), 'IDEA 2/162 · Alvin Ali');
  assert.equal(macHoy.leyendaSinIcono('IDEA 2/162 · Alvin Ali · PAUSA · 🔊'), 'IDEA 2/162 · Alvin Ali');
  assert.equal(macHoy.pausaEnLeyenda('X · PAUSA · 🔊'), true);
  assert.equal(macHoy.pausaEnLeyenda('X · 🔊'), false);
  assert.match(mac, /altavoz\.addEventListener\('click'[\s\S]{0,200}alternarMute\(\)/);
  assert.match(html, /\.mac-idea-altavoz \{[^}]*min-width: 30px; min-height: 28px;[^}]*cursor: pointer/);
  assert.match(html, /\.mac-idea-altavoz:focus-visible/);
});

test('barra de tiempo: botón reproducir/pausar a la izquierda del tiempo, pixel art, estado de pausa compartido, visible en pausa', () => {
  assert.match(mac, /<button type="button" class="mac-idea-slider-pp"/);
  assert.ok(mac.indexOf('mac-idea-slider-pp"') < mac.indexOf('mac-idea-slider-act'));
  assert.match(macHoy.playPausaSvg(false), /^<svg /);
  assert.notEqual(macHoy.playPausaSvg(true), macHoy.playPausaSvg(false));
  assert.match(mac, /pp\.addEventListener\('click'[\s\S]{0,200}rep\.alternarPausa\(\)/);
  assert.match(mac, /if \(rep\.pausado\) \{ ocultaT = setTimeout\(ocultarBarra, 600\); return; \}/);
  assert.match(html, /\.mac-idea-slider-pp \{[^}]*min-width: 30px; min-height: 28px/);
});

test('caché nueva', () => {
  assert.match(html, /assets\/mac-hoy\.js\?v=20261213-tags-arrastra/);
  assert.match(mac, /mac-idea\.js\?v=20261213-tags-arrastra/);
});
