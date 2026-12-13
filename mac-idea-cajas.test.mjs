// Cajas del consejero en el Mac 1984 #idea (Carlos, 13-dic-2026 09:02 y 09:08): redimensionables, misión maximizada,
// COLABORADORES sin cargos, barra de tiempo en lugar del rótulo de arriba, caja que llena el hueco con la letra ajustada.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as macHoy from './assets/mac-hoy.js';

const mac = readFileSync(fileURLToPath(new URL('./assets/mac-hoy.js', import.meta.url)), 'utf8');
const html = readFileSync(fileURLToPath(new URL('./index.html', import.meta.url)), 'utf8');

const v = {
  dueno: { id: 'jobs', persona: 'Steve Jobs', cargo: 'CEO de las Leyendas', retrato: '/assets/x.png', iniciales: 'SJ' },
  ayudantes: [{ id: 'disney', persona: 'Walt Disney', cargo: 'CDO', retrato: '', iniciales: 'WD' }, { id: 'murati', persona: 'Mira Murati', cargo: 'CTO de las Leyendas', retrato: '', iniciales: 'MM' }],
  mision: 'Montar la prueba más pequeña posible.', motor: 'grok',
};

test('textos: COLABORADORES en vez de LE AYUDAN y sin cargos en ninguna caja', () => {
  for (const h of [macHoy.equipoHtml(v), macHoy.misionHtml(v), macHoy.maximizadaHtml(v)]) {
    assert.doesNotMatch(h, /LE AYUDAN/);
    assert.doesNotMatch(h, /CEO|CDO|CTO|de las Leyendas/);
  }
  assert.match(macHoy.equipoHtml(v), />COLABORADORES</);
  assert.match(macHoy.equipoHtml(v), />RESPONSABLE</);
  assert.match(macHoy.equipoHtml(v), /Walt Disney/);
  assert.match(macHoy.equipoHtml(v), /Mira Murati/);
  assert.match(macHoy.maximizadaHtml(v), /RESPONSABLE[\s\S]*Steve Jobs[\s\S]*COLABORADORES[\s\S]*Walt Disney[\s\S]*Mira Murati[\s\S]*MISIÓN[\s\S]*Montar la prueba/);
  assert.doesNotMatch(mac, /mac-idea-eq-cargo|LE AYUDAN/);
  assert.doesNotMatch(html, /mac-idea-eq-cargo/);
});

test('tamaños: mínimos y máximos razonables, y la letra no baja del suelo ni se dispara', () => {
  for (const k of ['preview-equipo', 'preview-mision', 'media', 'completa']) assert.ok(macHoy.CAJAS[k], k);
  const a = macHoy.cajaLimitar('preview-mision', 10, 10, 2000, 1200);
  assert.deepEqual(a, { w: macHoy.CAJAS['preview-mision'].min.w, h: macHoy.CAJAS['preview-mision'].min.h });
  const b = macHoy.cajaLimitar('completa', 99999, 99999, 1000, 700);
  assert.equal(b.w, 976); assert.equal(b.h, 676);   // nunca más que la ventana
  assert.ok(macHoy.cajaEscala('completa', 500, 240) === 1);
  assert.ok(macHoy.cajaEscala('completa', 20, 20) >= 0.9);
  assert.ok(macHoy.cajaEscala('completa', 5000, 5000) <= 2.6);
  assert.ok(macHoy.ESC_MIN >= 0.85 && macHoy.ESC_MAX <= 3);
});

test('redimensionables: tirador propio con tamaño recordado en localStorage y doble clic = por defecto', () => {
  assert.match(mac, /export function hacerCajaRedimensionable/);
  assert.match(mac, /'admira:mac-idea:caja:'/);
  assert.match(mac, /hacerCajaRedimensionable\(izq, 'preview-equipo', 'bi'/);
  assert.match(mac, /hacerCajaRedimensionable\(der, 'preview-mision', 'bd'/);
  assert.match(mac, /hacerCajaRedimensionable\(cajaEq, media \? 'media' : 'completa', 'sd'/);
  assert.match(mac, /tir\.addEventListener\('dblclick'[\s\S]{0,120}restablecer\(\)/);
  assert.match(mac, /cajaGuardar\(clave, \{ w: el\.offsetWidth, h: el\.offsetHeight \}\)/);
  assert.match(html, /\.mac-idea-caja-tirador \{/);
  assert.match(html, /data-esquina="bd"\] \{[^}]*cursor: nwse-resize/);
  // no rompe los clics del Mac pequeño: las cajas y el tirador paran la propagación
  assert.match(mac, /tir\.addEventListener\('click', \(e\) => \{ e\.stopPropagation\(\); \}\)/);
});

test('misión maximizada: doble clic en el consejero o en la caja; Esc cierra primero la maximizada', () => {
  assert.match(mac, /alternarMisionMax\(doc, root\)/);
  assert.match(mac, /caja\.addEventListener\('dblclick'[\s\S]{0,160}alternarMisionMax/);
  assert.match(mac, /cajaEq\.addEventListener\('dblclick'[\s\S]{0,160}alternarMisionMax/);
  assert.match(mac, /if \(misionMax && e\.key === 'Escape'\) \{[^}]*misionMax\.cerrar\(\); return; \}/);
  // Firefox no deja interceptar Esc en la pantalla completa nativa: la maximizada se cierra sola y el monitor se queda en la ventana
  assert.match(mac, /sin-nativa/);
  assert.match(mac, /navigator\.keyboard\.lock\(\['Escape'\]\)/);
  assert.match(html, /\.mac-idea-max \{[^}]*position: fixed/);
  assert.match(html, /\.mac-idea-pantalla-completa \.mac-idea-max\.dentro \{ position: absolute/);
});

test('el rótulo de arriba (media pantalla) ya no existe; la barra de tiempo lo sustituye y solo aparece con el ratón', () => {
  const media = mac.match(/capa\.innerHTML = media\s*\? '([^']*)'/)[1];
  assert.doesNotMatch(media, /mac-idea-pc-rotulo/);
  assert.match(media, /mac-idea-slider/);
  assert.match(mac, /<div class="mac-idea-pc-rotulo"><span class="mac-idea-rotulo-txt"><span class="mac-idea-rotulo-mov"><\/span><\/span><\/div>[^']*mac-idea-slider/);   // pantalla completa: rótulo + barra que lo cubre
  assert.match(mac, /pointermove', mostrarBarra/);
  assert.match(mac, /setTimeout\(ocultarBarra, 2000\)/);
  assert.match(mac, /const buscable = \(\) => [^;]*Number\.isFinite\(v\.duration\)[^;]*v\.seekable/);
  assert.match(mac, /sl\.hidden = !ok/);
  assert.match(mac, /x\.getAttribute\('data-idea-id'\) === String\(p\.id\)\) \{ try \{ x\.currentTime = t;/);   // estado compartido con los vídeos pequeños
  assert.match(html, /\.mac-idea-slider \{[^}]*opacity: 0; pointer-events: none; transition: opacity/);
  assert.match(html, /\.ver-barra \.mac-idea-slider[^{]*\{ opacity: 1; pointer-events: auto; \}/);
  // el rótulo de abajo, bajo el Mac pequeño, se queda
  assert.match(mac, /council-preview__screen-status mac-idea-rotulo-bajo/);
});

test('la caja del PREVIEW llena el hueco libre y ajusta la letra con búsqueda binaria; sin scroll si cabe', () => {
  assert.match(mac, /porDefecto: 'llenar'/);
  assert.match(mac, /const llenarCajas = \(forzar\) =>/);
  assert.match(mac, /export function ajustarCaja\(el\)/);
  assert.match(mac, /for \(let i = 0; i < 9; i\+\+\) \{ const mid = \(lo \+ hi\) \/ 2; if \(cabe\(mid\)\) lo = mid; else hi = mid; \}/);
  assert.match(mac, /scrollHeight <= cont\.clientHeight \+ 1/);
  assert.match(mac, /rr && rr\.height \? rr\.top : m\.bottom/);   // hasta el rótulo de abajo
  assert.match(html, /font: calc\(12px \* var\(--esc, 1\)\)/);
});

test('caché nueva', () => {
  assert.match(html, /assets\/mac-hoy\.js\?v=20261213-tags-arrastra/);
  assert.match(html, /assets\/mac-proyecto\.js\?v=20261213-tags-arrastra/);
  assert.match(mac, /mac-idea\.js\?v=20261213-tags-arrastra/);
});
