// Win95: Inicio → Documentos → Presentaciones → AdmiraNeXT. La escaleta del 17-dic (9:00–10:00) la explican
// los consejeros sin Carlos (Carlos, 16-dic-2026 9:12, desde AdmiraNeXT03).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import {
  CARPETA, PRESENTACIONES, CONSEJEROS, RETRATOS, listPresentaciones, presentacionById, consejeroDe,
  siguiente, anterior, estimarSegundos, vozPermitida, horaMadrid, validar,
} from './win95-presentaciones-lib.mjs';

const html = readFileSync(new URL('./windows95/index.html', import.meta.url), 'utf8');
const enRepo = (ruta) => new URL('.' + ruta, import.meta.url);

test('la carpeta Presentaciones tiene AdmiraNeXT con los 9 bloques de la escaleta', () => {
  assert.equal(CARPETA, 'Presentaciones');
  const lista = listPresentaciones();
  assert.ok(lista.some((p) => p.id === 'admiranext' && p.label === 'AdmiraNeXT' && p.bloques === 9));
  const p = presentacionById('AdmiraNeXT');
  assert.ok(p);
  assert.deepEqual(validar(p), []);
  assert.deepEqual(p.bloques.map((b) => b.inicio + '-' + b.fin),
    ['9:00-9:05', '9:05-9:12', '9:12-9:18', '9:18-9:24', '9:24-9:30', '9:30-9:36', '9:36-9:44', '9:44-9:50', '9:50-10:00']);
  assert.deepEqual(p.bloques.map((b) => b.consejero),
    ['Elon Musk', 'Walt Disney', 'Jony Ive', 'Jensen Huang', 'Steve Wozniak', 'Warren Buffett', 'John Lasseter', 'George Lucas', 'Mira Murati']);
});

test('todas las presentaciones cumplen las normas: marca AdmiraNeXT, retrato, captura en disco', () => {
  for (const p of PRESENTACIONES) {
    assert.deepEqual(validar(p), [], p.id);
    assert.doesNotMatch(JSON.stringify(p), /portaventura/i);
    for (const b of p.bloques) {
      assert.ok(existsSync(enRepo(RETRATOS[b.consejero])), 'retrato ' + b.consejero);
      for (const w of b.vistas) assert.ok(existsSync(enRepo(w.captura)), 'captura ' + w.captura);
    }
  }
});

test('las webs con login (admira.store) solo se enseñan con captura, nunca en vivo', () => {
  const store = presentacionById('admiranext').bloques.find((b) => b.id === 'store');
  assert.ok(store.vistas.every((w) => w.vivo === false));
});

test('Mira es la única mujer y solo habla con voz femenina es-ES; los hombres, con voz masculina', () => {
  assert.deepEqual(Object.keys(CONSEJEROS).filter((k) => CONSEJEROS[k].genero === 'f'), ['Mira Murati']);
  assert.equal(consejeroDe('Mira Murati').genero, 'f');
  assert.equal(vozPermitida('Mira Murati', { motor: 'grok' }), true);
  assert.equal(vozPermitida('Mira Murati', { motor: 'navegador', genero: 'f', lang: 'es-ES' }), true);
  assert.equal(vozPermitida('Mira Murati', { motor: 'navegador', genero: 'm', lang: 'es-ES' }), false);
  assert.equal(vozPermitida('Mira Murati', { motor: 'navegador', genero: '', lang: 'es-ES' }), false);
  assert.equal(vozPermitida('Mira Murati', { motor: 'navegador', genero: 'f', lang: 'en-US' }), false);
  assert.equal(vozPermitida('Elon Musk', { motor: 'navegador', genero: 'f', lang: 'es-ES' }), false);
  assert.equal(vozPermitida('Elon Musk', { motor: 'navegador', genero: 'm', lang: 'es-ES' }), true);
  assert.equal(vozPermitida('Desconocido', { motor: 'grok' }), false);
});

test('navegación y tiempos', () => {
  const p = presentacionById('admiranext');
  assert.equal(siguiente(p, 0), 1);
  assert.equal(siguiente(p, 8), null);
  assert.equal(anterior(p, 0), 0);
  assert.equal(anterior(p, 5), 4);
  assert.ok(p.bloques.every((b) => estimarSegundos(b.texto) > 10));
  assert.equal(horaMadrid(Date.UTC(2026, 11, 17, 8, 0)), '09:00');
});

test('Documentos abre la subcarpeta Presentaciones (#sub2) y su ventana #presw', () => {
  assert.match(html, /item\('folder','Presentaciones',null,false,'presentaciones'\)/);
  assert.match(html, /<div id="sub2" class="win"><\/div>/);
  assert.match(html, /<div id="presw" class="win"/);
  assert.match(html, /function showPresSub\(/);
  assert.match(html, /function openPresentacion\(/);
  assert.match(html, /function closePresentacion\(/);
  assert.match(html, /import \* as Win95Presentaciones from '\/win95-presentaciones-lib\.mjs/);
  assert.match(html, /a==='presentaciones'\|\|a==='presentacion'\) openPresentacion\(/);
});

test('controles Pausa / Anterior / Siguiente / Salir, hora de inicio y voz validada', () => {
  for (const id of ['prAnt', 'prPausa', 'prSig', 'prSalir', 'prInicio', 'prIframe', 'prCaptura']) assert.match(html, new RegExp('id="' + id + '"'));
  assert.match(html, /Inicio de la misión: /);
  assert.match(html, /vozPermitida\(/);
  assert.match(html, /lang:'es-ES'/);
  // el iframe se escala con zoom (no transform) para no tapar los clics de los botones de debajo
  assert.match(html, /f\.style\.zoom=String\(k\); f\.style\.width='100%'; f\.style\.height='100%';/);
  // el cursor nunca se esconde en la presentación
  assert.doesNotMatch(html, /#presw[^{]*\{[^}]*cursor:\s*none/);
});
