// Win95: Inicio → Documentos → Presentaciones → AdmiraNeXT. La escaleta del 17-dic (9:00–10:00) la explican
// los consejeros sin Carlos (Carlos, 16-dic-2026 9:12, desde AdmiraNeXT03).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import {
  CARPETA, PRESENTACIONES, CONSEJEROS, RETRATOS, listPresentaciones, presentacionById, consejeroDe,
  siguiente, anterior, estimarSegundos, vozPermitida, horaMadrid, validar, URL_PRESENTACION_PAN,
  URL_PRESENTACION_PAN_SALA,
  URL_PRESENTACION_PAN_SALA_EN,
} from './win95-presentaciones-lib.mjs';
import { demoById } from './win95-demos-lib.mjs';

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
    if ((p.marca || 'admiranext') === 'admiranext') assert.doesNotMatch(JSON.stringify(p), /portaventura/i);
    for (const b of p.bloques) {
      assert.ok(existsSync(enRepo(RETRATOS[b.consejero])), 'retrato ' + b.consejero);
      for (const w of b.vistas) assert.ok(existsSync(enRepo(w.captura)), 'captura ' + w.captura);
    }
  }
});

test('las webs con login (admira.store) se enseñan con una vista pública sin login, nunca la puerta de Google', () => {
  const store = presentacionById('admiranext').bloques.find((b) => b.id === 'store');
  assert.ok(store.vistas.every((w) => w.vivo === true && !/^https:\/\/(www\.)?admira\.store\/?$/.test(w.url)));
  assert.ok(store.vistas.some((w) => w.url === 'https://www.admira.store/xpacios/'));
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

// Carlos 17-dic-2026 (t1346u): «siempre deja las presentaciones en su sitio dentro de win95 de admira.live».
test('Presentaciones tiene AdmiraNeXT y PortAventuraNeXT, en ese orden', () => {
  assert.deepEqual(listPresentaciones().map((p) => p.label), ['AdmiraNeXT', 'PortAventuraNeXT', 'PortAventuraNeXT · Sala del consejo']);
  const pan = listPresentaciones().find((p) => p.id === 'portaventuranext');
  assert.equal(pan.ico, 'demoPan');
  assert.equal(pan.bloques, 16);
  assert.equal(pan.marca, 'portaventuranext');
  assert.equal(presentacionById('PortAventuraNeXT').id, 'portaventuranext');
});

test('PortAventuraNeXT: apertura del Consejo (6 consejeros) + 10 capítulos, 15:00 en tres actos', () => {
  const p = presentacionById('portaventuranext');
  assert.deepEqual(validar(p), []);
  assert.deepEqual(p.bloques.slice(0, 6).map((b) => b.consejero),
    ['Steve Jobs', 'Steve Wozniak', 'George Lucas', 'Walt Disney', 'John Lasseter', 'Elon Musk']);
  assert.deepEqual(p.bloques.slice(6).map((b) => b.id),
    ['intro', 'mapa', 'pasaporte', 'ia', 'retail', 'ingresos', 'piloto', 'ruta', 'escenario', 'decisiones']);
  assert.deepEqual(p.bloques.slice(6).map((b) => b.consejero),
    ['Walt Disney', 'George Lucas', 'Steve Wozniak', 'Steve Wozniak', 'Steve Jobs', 'Steve Jobs', 'George Lucas', 'Walt Disney', 'Steve Jobs', 'Walt Disney']);
  assert.deepEqual(p.bloques.slice(6).map((b) => b.inicio + '-' + b.fin),
    ['0:45-3:00', '3:00-5:30', '5:30-6:00', '6:00-8:30', '8:30-9:30', '9:30-10:00', '10:00-10:40', '10:40-11:00', '11:00-13:30', '13:30-15:00']);
  assert.equal(p.bloques[0].inicio, '0:00');
  assert.equal(p.bloques[p.bloques.length - 1].fin, '15:00');
  // los bloques encadenan sin huecos
  for (let i = 1; i < p.bloques.length; i++) assert.equal(p.bloques[i].inicio, p.bloques[i - 1].fin, p.bloques[i].id);
  const actos = (a) => p.bloques.filter((b) => b.acto === a).map((b) => b.id);
  assert.deepEqual(actos('Desenlace'), ['escenario', 'decisiones']);
  assert.equal(actos('Intro').length, 7);
  assert.equal(actos('Nudo').length, 7);
  // las cifras de «Tokenizada» son las de la presentación (hipótesis)
  const esc = p.bloques.find((b) => b.id === 'escenario').texto;
  for (const n of ['96,9', '107,5', '10,6', '3,2', '100,1', '22,4', '119,3']) assert.ok(esc.includes(n), n);
  assert.match(esc, /hipótesis/);
});

test('PortAventuraNeXT: las webs están tras Access, se enseñan con captura y hay enlace a la web oficial y a la demo Win95', () => {
  const p = presentacionById('portaventuranext');
  for (const b of p.bloques) for (const w of b.vistas) {
    assert.equal(w.vivo, false, b.id);
    assert.match(w.url, /^\/pan\/presentacion\/#/);
    assert.ok(existsSync(enRepo(w.captura)), w.captura);
  }
  assert.equal(URL_PRESENTACION_PAN, '/pan/presentacion/?demo=15#consejo');
  assert.deepEqual(p.enlaces.map((e) => e.url || e.demo), [URL_PRESENTACION_PAN, 'portaventuranext']);
  assert.equal(demoById('portaventuranext').action, 'demo-pan');
  assert.equal(consejeroDe('Steve Jobs').rol, 'CEO');
  assert.ok(existsSync(enRepo(RETRATOS['Steve Jobs'])));
});

test('la ventana pinta los enlaces de la presentación y su icono', () => {
  assert.match(html, /<div class="pr-enlaces" id="prEnlaces" hidden><\/div>/);
  assert.match(html, /function prPintarEnlaces\(p\)\{/);
  assert.match(html, /prPintarEnlaces\(p\);/);
  assert.match(html, /openStartDemo\(d\);/);
  assert.match(html, /tbIco\.setAttribute\('data-ico',ic\)/);
  assert.match(html, /win95-presentaciones-lib\.mjs\?v=20261218-paneles-store/);
});

test('PortAventuraNeXT · Sala del consejo (Mac 1984): en Presentaciones con 15:00, capturas reales y enlaces ES/EN', () => {
  const p = presentacionById('portaventuranextsala');
  assert.ok(p, 'existe portaventuranextsala');
  assert.equal(p.label, 'PortAventuraNeXT · Sala del consejo');
  assert.equal(p.marca, 'portaventuranext');
  assert.deepEqual(validar(p), []);
  assert.equal(p.bloques[0].inicio, '0:00');
  assert.equal(p.bloques.at(-1).fin, '15:00');
  for (let i = 1; i < p.bloques.length; i++) assert.equal(p.bloques[i].inicio, p.bloques[i - 1].fin, p.bloques[i].id);
  for (const b of p.bloques) for (const w of b.vistas) {
    assert.equal(w.vivo, false, b.id);
    assert.match(w.url, /^\/pan\/presentacion\/sala\/\?demo=15/);
    assert.ok(existsSync(enRepo(w.captura)), w.captura);
  }
  assert.deepEqual(p.enlaces.map((e) => e.url), [URL_PRESENTACION_PAN_SALA, URL_PRESENTACION_PAN_SALA_EN, URL_PRESENTACION_PAN]);
});
