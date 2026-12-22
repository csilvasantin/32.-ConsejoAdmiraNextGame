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
  assert.match(html, /id:'docdir:presentaciones'[^}]*label:'Presentaciones'[^}]*carpeta:'presentaciones'/);
  assert.match(html, /<div id="sub2" class="win"><\/div>/);
  assert.match(html, /<div id="presw" class="win"/);
  assert.match(html, /function showPresSub\(/);
  assert.match(html, /function openPresentacion\(/);
  assert.match(html, /function closePresentacion\(/);
  assert.match(html, /import \* as Win95Presentaciones from '\/win95-presentaciones-lib\.mjs/);
  assert.match(html, /a==='presentaciones'\|\|a==='presentacion'\)\{[^}]*prLimpiarUrlPresentacion\(\);\s*if\(!prEsRecargaNavegador\(\)\) openPresentacion\(pid\);/);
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
  assert.deepEqual(listPresentaciones().map((p) => p.label), ['AdmiraNeXT', 'PortAventuraNeXT', 'PortAventuraNeXT · Sala del consejo', 'Alsea · Cafetería 3D (3 actos)', 'Proyecto Callao · Gustavo Cantatore (3 actos)']);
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

test('PortAventuraNeXT: se enseña la web interactiva real vía /pan/* con captura de respaldo y enlaces', () => {
  const p = presentacionById('portaventuranext');
  for (const b of p.bloques) for (const w of b.vistas) {
    assert.equal(w.vivo, true, b.id);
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
  assert.match(html, /win95-presentaciones-lib\.mjs\?v=20261222-dobleclic-fs/);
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
    assert.equal(w.vivo, true, b.id);
    assert.match(w.url, /^\/pan\/presentacion\/sala\/\?demo=15/);
    assert.ok(existsSync(enRepo(w.captura)), w.captura);
  }
  assert.deepEqual(p.enlaces.map((e) => e.url), [URL_PRESENTACION_PAN_SALA, URL_PRESENTACION_PAN_SALA_EN, URL_PRESENTACION_PAN]);
});

import { accionTeclaPresentacion, accionTeclaConsejeroFs } from './win95-presentacion-paneles-lib.mjs';

test('teclas de la presentación: Espacio pausa/sigue, flecha derecha siguiente, flecha izquierda anterior', () => {
  assert.equal(accionTeclaPresentacion({ code: 'Space', key: ' ' }), 'pausa');
  assert.equal(accionTeclaPresentacion({ key: 'Spacebar' }), 'pausa');
  assert.equal(accionTeclaPresentacion({ key: 'ArrowRight' }), 'siguiente');
  assert.equal(accionTeclaPresentacion({ key: 'ArrowLeft' }), 'anterior');
  assert.equal(accionTeclaPresentacion({ key: 'ArrowUp' }), null);
  assert.equal(accionTeclaPresentacion({ key: 'a' }), null);
});

test('teclas de la presentación: no actúan con Ctrl/Alt/Meta ni dentro de campos editables', () => {
  assert.equal(accionTeclaPresentacion({ code: 'Space', key: ' ', ctrlKey: true }), null);
  assert.equal(accionTeclaPresentacion({ key: 'ArrowRight', altKey: true }), null);
  assert.equal(accionTeclaPresentacion({ key: 'ArrowLeft', metaKey: true }), null);
  for (const tagName of ['INPUT', 'TEXTAREA', 'SELECT']) assert.equal(accionTeclaPresentacion({ code: 'Space', key: ' ' }, { tagName }), null);
  assert.equal(accionTeclaPresentacion({ key: 'ArrowRight' }, { tagName: 'DIV', isContentEditable: true }), null);
  assert.equal(accionTeclaPresentacion({ code: 'Space', key: ' ' }, { tagName: 'BUTTON' }), 'pausa');
});

test('teclas de la presentación: las flechas sobre un separador de paneles siguen redimensionando', () => {
  const sep = { tagName: 'DIV', getAttribute: (a) => (a === 'role' ? 'separator' : null) };
  assert.equal(accionTeclaPresentacion({ key: 'ArrowRight' }, sep), null);
  assert.equal(accionTeclaPresentacion({ key: 'ArrowLeft' }, sep), null);
  assert.equal(accionTeclaPresentacion({ code: 'Space', key: ' ' }, sep), 'pausa');
});

test('la ventana de presentación escucha las teclas y los botones indican el atajo', () => {
  const html = readFileSync(new URL('./windows95/index.html', import.meta.url), 'utf8');
  assert.match(html, /window\.addEventListener\('keydown',prTeclaPresentacion,true\)/);
  assert.ok(html.includes('title="Bloque anterior (←)"'));
  assert.ok(html.includes('title="Pausa / Seguir (Espacio)"'));
  assert.ok(html.includes('title="Bloque siguiente (→)"'));
});


// Idioma ES | EN y sincro de labios (Carlos, 18-dic-2026 10:19 y 10:21, pt549u y pt550u).
import * as EN from './win95-presentaciones-en.mjs';

test('idioma: ?lang manda, luego lo guardado, y por defecto castellano', () => {
  assert.equal(EN.idiomaElegido('', ''), 'es');
  assert.equal(EN.idiomaElegido('?lang=en', ''), 'en');
  assert.equal(EN.idiomaElegido('', 'en'), 'en');
  assert.equal(EN.idiomaElegido('?lang=es', 'en'), 'es');
  assert.equal(EN.idiomaElegido('?lang=fr', 'xx'), 'es');
  assert.equal(EN.CLAVE_IDIOMA, 'admira-win95-pres-idioma');
});

test('idioma: todos los bloques de las tres presentaciones tienen título y guion en inglés', () => {
  for (const p of listPresentaciones()) {
    const P = presentacionById(p.id);
    for (const b of P.bloques) {
      const e = EN.bloqueEnIdioma(p.id, b, 'en');
      assert.notEqual(e.texto, b.texto, p.id + '/' + b.id + ' sin guion en inglés');
      assert.ok(e.titulo, p.id + '/' + b.id);
      assert.equal(EN.bloqueEnIdioma(p.id, b, 'es'), b);
    }
  }
  assert.equal(EN.ui('en').pausa, '❚❚ Pause');
  assert.equal(EN.ui('es').inicio, 'Inicio de la misión: ');
  assert.match(EN.urlEnIdioma('https://admira.tv/?intro=0&lang=es', 'en'), /lang=en/);
});

test('idioma: Mira solo habla con voz femenina, es-ES en castellano y en-* en inglés', () => {
  assert.equal(vozPermitida('Mira Murati', { motor: 'navegador', genero: 'f', lang: 'es-ES' }), true);
  assert.equal(vozPermitida('Mira Murati', { motor: 'navegador', genero: 'f', lang: 'en-US' }), false);
  assert.equal(vozPermitida('Mira Murati', { motor: 'navegador', genero: 'f', lang: 'en-US', idioma: 'en' }), true);
  assert.equal(vozPermitida('Mira Murati', { motor: 'navegador', genero: 'm', lang: 'en-US', idioma: 'en' }), false);
  assert.equal(vozPermitida('Mira Murati', { motor: 'navegador', genero: 'f', lang: 'es-ES', idioma: 'en' }), false);
});

test('la ventana de presentación tiene el selector ES | EN y lo aplica a texto, voz y paneles', () => {
  const html = readFileSync(new URL('./windows95/index.html', import.meta.url), 'utf8');
  assert.match(html, /id="prIdioma"/);
  assert.match(html, /data-idioma="es"/);
  assert.match(html, /data-idioma="en"/);
  assert.match(html, /win95-presentaciones-en\.mjs/);
  assert.match(html, /prIdiomaActual\(\)==='en'\?'en-US':'es-ES'/);
  assert.match(html, /idioma:prIdiomaActual\(\)/);
  const pan = readFileSync(new URL('./win95-presentacion-paneles-lib.mjs', import.meta.url), 'utf8');
  assert.match(pan, /idioma\(id\)/);
  assert.match(pan, /'Guion': 'Script'/);
});

test('sincro de Elon: el retrato de la presentación monta admira-labios y el guion va en karaoke', () => {
  const html = readFileSync(new URL('./windows95/index.html', import.meta.url), 'utf8');
  assert.match(html, /assets\/admira-labios\.js/);
  assert.match(html, /class="pr-foto-caja"><img class="pr-foto" id="prFoto"/);
  assert.match(html, /A\.attach\(img,function\(\)\{ return PRS\.quien; \}/);
  assert.match(html, /onboundary:function\(ev\)/);
  assert.match(html, /prKaraokePintar\(b\.texto\)/);
  // sin voz (solo texto) la boca se mueve con la duración estimada
  assert.match(html, /prSincroEmpezar\(b\.texto,durM,false\)/);
  // pausa, cambio de bloque y cierre paran la sincro y devuelven la boca a reposo
  const parar = html.slice(html.indexOf('function prParar(){'), html.indexOf('function prParar(){') + 200);
  assert.match(parar, /prSincroParar\(false\)/);
  const cerrar = html.slice(html.indexOf('function closePresentacion(){'), html.indexOf('function closePresentacion(){') + 200);
  assert.match(cerrar, /prSincroParar\(false\)/);
  assert.match(html, /function prTerminar\(\)\{[\s\S]{0,400}prSincroParar\(true\)/);
  for (const f of ['coetaneos-elon-musk', 'coetaneos-mira-murati', 'leyendas-steve-jobs']) assert.ok(existsSync(enRepo('/assets/consejo-vacio/' + f + '.webp')) || existsSync(enRepo('assets/consejo-vacio/' + f + '.webp')), f);
});


// Catalán en las presentaciones (Carlos, 18-dic-2026 10:43, pt551u).
test('catalán: ?lang=ca, guardado ca y selector ES | CA | EN', () => {
  assert.equal(EN.idiomaElegido('?lang=ca', ''), 'ca');
  assert.equal(EN.idiomaElegido('?lang=ca-ES', 'en'), 'ca');
  assert.equal(EN.idiomaElegido('', 'ca'), 'ca');
  assert.equal(EN.idiomaElegido('?lang=en', 'ca'), 'en');
  assert.equal(EN.langVoz('ca'), 'ca-ES');
  assert.deepEqual([...EN.IDIOMAS], ['es', 'ca', 'en']);
  const html = readFileSync(new URL('./windows95/index.html', import.meta.url), 'utf8');
  assert.match(html, /data-idioma="ca" title="Català">CA</);
  assert.match(html, /lang:prIdiomaActual\(\)==='ca'\?'ca-ES'/);
  assert.match(html, /V\.puedeHablar\(persona,\{lang:prIdiomaActual\(\)==='ca'/);
});

test('catalán: todos los bloques de las tres presentaciones tienen título y guion en catalán', () => {
  for (const p of listPresentaciones()) {
    const P = presentacionById(p.id);
    for (const b of P.bloques) {
      const c = EN.bloqueEnIdioma(p.id, b, 'ca');
      assert.notEqual(c.texto, b.texto, p.id + '/' + b.id + ' sin guion en catalán');
      assert.notEqual(c.texto, EN.bloqueEnIdioma(p.id, b, 'en').texto);
    }
    assert.ok(EN.presentacionEnIdioma(P, 'ca').titulo);
  }
  assert.equal(EN.ui('ca').siguiente, 'Següent ▶');
  assert.equal(EN.ui('ca').salir, 'Sortir');
  assert.equal(EN.ui('ca').inicio, 'Inici de la missió: ');
  assert.equal(EN.ui('en').inicio, 'Mission start: ');
  // sincronización de URLs en catalán (ES | CA | EN) para /pan/* y webs AdmiraNeXT
  assert.equal(EN.urlEnIdioma('https://admira.tv/?intro=0&lang=es', 'ca'), 'https://admira.tv/?intro=0&lang=ca');
  assert.equal(EN.urlEnIdioma('/pan/presentacion/sala/?demo=15', 'ca'), '/pan/presentacion/sala/?demo=15&lang=ca');
  assert.equal(EN.MESAS_EN['Coetáneos'], 'Contemporaries table');
  assert.equal(EN.MESAS_CA['Leyendas'], 'Llegendes');
  const pan = readFileSync(new URL('./win95-presentacion-paneles-lib.mjs', import.meta.url), 'utf8');
  assert.match(pan, /'Guion': 'Guió'/);
  assert.match(pan, /'Paneles': 'Panells'/);
});

test('catalán: Mira solo habla con voz femenina ca-*', () => {
  assert.equal(vozPermitida('Mira Murati', { motor: 'navegador', genero: 'f', lang: 'ca-ES', idioma: 'ca' }), true);
  assert.equal(vozPermitida('Mira Murati', { motor: 'navegador', genero: 'm', lang: 'ca-ES', idioma: 'ca' }), false);
  assert.equal(vozPermitida('Mira Murati', { motor: 'navegador', genero: 'f', lang: 'es-ES', idioma: 'ca' }), false);
});


// Sincronización bidireccional de idioma y web interactiva real (Carlos, 18-dic-2026, pt558u y pt559u).
test('sincronización bidireccional: urlEnIdioma e idiomaDeUrl cubren ES, CA y EN en las 3 presentaciones', () => {
  // PortAventuraNeXT clásica
  assert.equal(EN.urlEnIdioma('/pan/presentacion/#consejo', 'es'), '/pan/presentacion/#consejo');
  assert.equal(EN.urlEnIdioma('/pan/presentacion/#consejo', 'en'), '/pan/presentation/#consejo');
  assert.equal(EN.urlEnIdioma('/pan/presentacion/#consejo', 'ca'), '/pan/presentacion/?lang=ca#consejo');
  assert.equal(EN.urlEnIdioma('/pan/presentation/#mapa', 'es'), '/pan/presentacion/#mapa');
  assert.equal(EN.urlEnIdioma('/pan/presentacion/?lang=ca#mapa', 'en'), '/pan/presentation/#mapa');

  // PortAventuraNeXT Sala del consejo
  assert.equal(EN.urlEnIdioma('/pan/presentacion/sala/?demo=15&t0=3:00', 'es'), '/pan/presentacion/sala/?demo=15&t0=3%3A00');
  assert.equal(EN.urlEnIdioma('/pan/presentacion/sala/?demo=15&t0=3:00', 'en'), '/pan/presentation/sala/?demo=15&t0=3%3A00');
  assert.equal(EN.urlEnIdioma('/pan/presentacion/sala/?demo=15&t0=3:00', 'ca'), '/pan/presentacion/sala/?demo=15&t0=3%3A00&lang=ca');

  // Webs externas de AdmiraNeXT
  assert.equal(EN.urlEnIdioma('https://admira.tv/?intro=0&lang=es', 'en'), 'https://admira.tv/?intro=0&lang=en');
  assert.equal(EN.urlEnIdioma('https://admira.tv/?intro=0&lang=es', 'ca'), 'https://admira.tv/?intro=0&lang=ca');
  assert.equal(EN.urlEnIdioma('https://admira.studio/', 'en'), 'https://admira.studio/?lang=en');
  assert.equal(EN.urlEnIdioma('https://digitalavatar.ai/nube.html?personaje=bugito', 'ca'), 'https://digitalavatar.ai/nube.html?personaje=bugito&lang=ca');

  // Detección de idioma desde URL (dirección Presentación -> Win95)
  assert.equal(EN.idiomaDeUrl('/pan/presentation/#consejo'), 'en');
  assert.equal(EN.idiomaDeUrl('/pan/presentacion/#consejo'), 'es');
  assert.equal(EN.idiomaDeUrl('/pan/presentacion/?lang=ca#consejo'), 'ca');
  assert.equal(EN.idiomaDeUrl('/pan/presentation/sala/?demo=15'), 'en');
  assert.equal(EN.idiomaDeUrl('https://admira.tv/?intro=0&lang=en'), 'en');
});

test('Win95 sincroniza idioma en ambos sentidos (postMessage + detección iframe) y navega #hash sin ocultar el iframe', () => {
  const html = readFileSync(new URL('./windows95/index.html', import.meta.url), 'utf8');
  assert.match(html, /window\.addEventListener\('message',prMensajeIframe\)/);
  assert.match(html, /function prMensajeIframe\(ev\)/);
  assert.match(html, /function prDetectarIdiomaIframe\(\)/);
  assert.match(html, /prCambiarIdioma\(id,\{desdeIframe:true\}\)/);
  assert.match(html, /conservarIframe/);
  assert.match(html, /soloHash/);
  assert.match(html, /b\.href=prUrlIdioma\(e\.url\)/);
  assert.ok(existsSync(enRepo('/assets/pan-idioma-bridge.js')));
});


test('Calidad de audio Good | Better | Best: valores, prioridad URL/storage y tooltips ES/CA/EN', () => {
  assert.deepEqual(EN.CALIDADES_AUDIO, ['good', 'better', 'best']);
  assert.equal(EN.CLAVE_CALIDAD_AUDIO, 'admira-win95-pres-calidad-audio');
  assert.equal(EN.normalizaCalidadAudio('GOOD'), 'good');
  assert.equal(EN.normalizaCalidadAudio('Better'), 'better');
  assert.equal(EN.normalizaCalidadAudio('best'), 'best');
  assert.equal(EN.normalizaCalidadAudio('otro'), '');
  assert.equal(EN.calidadAudioElegida('', ''), 'best');
  assert.equal(EN.calidadAudioElegida('', 'good'), 'good');
  assert.equal(EN.calidadAudioElegida('?audio=better', 'good'), 'better');
  assert.equal(EN.calidadAudioElegida('?calidad=good', 'best'), 'good');
  for (const lang of ['es', 'ca', 'en']) {
    const u = EN.ui(lang);
    assert.ok(u.calidadAudioT, lang + ' calidadAudioT');
    assert.ok(u.calidadGoodT && /Good/.test(u.calidadGoodT), lang + ' calidadGoodT');
    assert.ok(u.calidadBetterT && /Better/.test(u.calidadBetterT), lang + ' calidadBetterT');
    assert.ok(u.calidadBestT && /Best/.test(u.calidadBestT), lang + ' calidadBestT');
    assert.ok(u.modoGood, lang + ' modoGood');
  }
});

test('Win95 coloca Good | Better | Best ANTES de ES | CA | EN y sincroniza audio y labios con el iframe', () => {
  const html = readFileSync(new URL('./windows95/index.html', import.meta.url), 'utf8');
  const tbMatch = html.match(/<div id="presw"[^>]*>\s*<div class="tb">([\s\S]*?)<\/div>/);
  assert.ok(tbMatch, 'existe barra superior de #presw');
  const tb = tbMatch[1];
  const idxCal = tb.indexOf('id="prCalidad"');
  const idxIdi = tb.indexOf('id="prIdioma"');
  assert.ok(idxCal !== -1 && idxIdi !== -1 && idxCal < idxIdi, '#prCalidad debe aparecer ANTES de #prIdioma');
  assert.match(tb, /data-calidad="good"[^>]*>Good<\/button>/);
  assert.match(tb, /data-calidad="better"[^>]*>Better<\/button>/);
  assert.match(tb, /data-calidad="best"[^>]*>Best<\/button>/);

  // Comportamiento Good / Better / Best en prHablar y cambio en caliente en prCambiarCalidad
  assert.match(html, /if\(cal==='good'\)\{\s*prMudo\(b,tok,prT\(\)\.modoGood/);
  assert.match(html, /var modoVoz=\(cal==='better'\)\?'robot':'real';/);
  assert.match(html, /V\.puedeHablar\(persona,\{lang:prIdiomaActual\(\)==='ca'\?'ca-ES':prIdiomaActual\(\)==='en'\?'en-US':'es-ES',modo:modoVoz\}\)/);
  assert.match(html, /V\.speak\(persona,b\.texto,\{lang:prIdiomaActual\(\)==='ca'\?'ca-ES':prIdiomaActual\(\)==='en'\?'en-US':'es-ES',modo:modoVoz,/);
  assert.match(html, /function prCambiarCalidad\(c,opts\)/);
  assert.match(html, /admira:pres-calidad-audio/);
  assert.match(html, /function prEnviarLabiosIframe\(accion,datos\)/);
  assert.match(html, /admira:pres-labios/);

  // Puente interior: #pan-audio-pill ANTES de #pan-lang-pill + recepción de labios y calidad
  const bridge = readFileSync(new URL('./assets/pan-idioma-bridge.js', import.meta.url), 'utf8');
  const bAudio = bridge.indexOf("audioPill.id = 'pan-audio-pill'");
  const bLang = bridge.indexOf("pill.id = 'pan-lang-pill'");
  assert.ok(bAudio !== -1 && bLang !== -1 && bAudio < bLang, '#pan-audio-pill debe inyectarse ANTES de #pan-lang-pill');
  assert.match(bridge, /admira:pres-calidad-audio/);
  assert.match(bridge, /admira:pres-labios/);
  assert.match(bridge, /window\.nvLabios/);
  assert.match(bridge, /stopEmbeddedLips/);
});

import vm from 'node:vm';

test('arranque limpio al escritorio: limpia ?abrir=presentacion&p=... y no reabre al recargar (t1622u)', () => {
  const mLimpiar = html.match(/function prLimpiarUrlPresentacion\(\)\{[\s\S]*?\n\}/);
  const mRecarga = html.match(/function prEsRecargaNavegador\(\)\{[\s\S]*?\n\}/);
  assert.ok(mLimpiar, 'falta prLimpiarUrlPresentacion en windows95/index.html');
  assert.ok(mRecarga, 'falta prEsRecargaNavegador en windows95/index.html');
  assert.match(html, /function closePresentacion\(\)\{[\s\S]*?prLimpiarUrlPresentacion\(\)/);
  assert.match(html, /function cerrarProgramasArranque\(\)\{[\s\S]*?closePresentacion\(\)/);

  function runLimpiar(href) {
    let replaced = null;
    const ctx = {
      URL,
      location: { href },
      history: { replaceState: (_s, _t, u) => { replaced = u; } },
    };
    vm.runInNewContext(mLimpiar[0] + '\nprLimpiarUrlPresentacion();', ctx);
    return replaced;
  }

  assert.equal(runLimpiar('https://www.admira.live/windows95/?abrir=presentacion&p=alsea'), '/windows95/');
  assert.equal(
    runLimpiar('https://www.admira.live/windows95/?skin=omarchy&abrir=presentaciones&p=admiranext&lang=en#top'),
    '/windows95/?skin=omarchy&lang=en#top'
  );
  assert.equal(runLimpiar('https://www.admira.live/windows95/?abrir=conversaciones&p=1'), null);
  assert.equal(runLimpiar('https://www.admira.live/windows95/'), null);

  function runRecarga(type) {
    const ctx = { performance: { getEntriesByType: () => [{ type }] } };
    return vm.runInNewContext(mRecarga[0] + '\nprEsRecargaNavegador();', ctx);
  }
  assert.equal(runRecarga('reload'), true);
  assert.equal(runRecarga('navigate'), false);
});

test('Proyecto Callao (p=callao): 3 actos, enlaces Unreal y selector de consejeros con tecla H', () => {
  const p = presentacionById('callao');
  assert.ok(p, 'existe p=callao');
  assert.deepEqual(validar(p), []);
  const actos = [...new Set(p.bloques.map((b) => b.acto))];
  assert.deepEqual(actos, ['Intro', 'Nudo', 'Desenlace']);
  const urls = p.enlaces.map((e) => e.url);
  for (const u of ['callaocitylights://prensa/', 'callaocitylights://fnac/', 'callaocitylights://video/', 'callaocitylights://guia/']) {
    assert.ok(urls.includes(u), 'enlace ' + u);
  }
  assert.equal(accionTeclaPresentacion({ key: 'h' }), 'consejeros');
  assert.equal(accionTeclaPresentacion({ key: 'H' }), 'consejeros');
  assert.equal(accionTeclaPresentacion({ key: 'h', ctrlKey: true }), null);
  assert.equal(accionTeclaPresentacion({ key: 'h' }, { tagName: 'INPUT' }), null);
  const html = readFileSync(enRepo('/windows95/index.html'), 'utf8');
  assert.ok(html.includes('id="prConsejerosPanel"'));
  assert.ok(html.includes('id="prConsejerosBtn"'));
  assert.ok(html.includes("a==='consejeros'"));
  assert.ok(!/gratis/i.test(JSON.stringify(p)));
});

test('Doble clic en retrato -> consejero a pantalla completa: teclas H, Esc, Espacio y flechas (pt561u)', () => {
  assert.equal(accionTeclaConsejeroFs({ key: 'h' }), 'menu');
  assert.equal(accionTeclaConsejeroFs({ key: 'H' }), 'menu');
  assert.equal(accionTeclaConsejeroFs({ code: 'KeyH' }), 'menu');
  assert.equal(accionTeclaConsejeroFs({ key: 'Escape' }), 'volver');
  assert.equal(accionTeclaConsejeroFs({ key: ' ' }), 'pausa');
  assert.equal(accionTeclaConsejeroFs({ key: 'ArrowRight' }), 'siguiente');
  assert.equal(accionTeclaConsejeroFs({ key: 'ArrowLeft' }), 'anterior');
  assert.equal(accionTeclaConsejeroFs({ key: 'h', ctrlKey: true }), null);
  assert.equal(accionTeclaConsejeroFs({ key: 'h', altKey: true }), null);
  // Dentro de un input no secuestra H ni Espacio, pero Esc sigue saliendo
  assert.equal(accionTeclaConsejeroFs({ key: 'h' }, { tagName: 'INPUT' }), null);
  assert.equal(accionTeclaConsejeroFs({ key: ' ' }, { tagName: 'TEXTAREA' }), null);
  assert.equal(accionTeclaConsejeroFs({ key: 'Escape' }, { tagName: 'INPUT' }), 'volver');
});

test('Doble clic en retrato -> pantalla completa con audio, labios, menú H y vuelta atrás en ES/CA/EN (pt561u)', () => {
  for (const lang of ['es', 'ca', 'en']) {
    const u = EN.ui(lang);
    assert.ok(u.retratoDblT, lang + ' retratoDblT');
    assert.ok(u.fsVolver, lang + ' fsVolver');
    assert.ok(u.fsMenuH, lang + ' fsMenuH');
    assert.ok(u.fsAyuda, lang + ' fsAyuda');
    assert.ok(u.fsMenuTit, lang + ' fsMenuTit');
    assert.ok(u.fsPreguntarBtn && u.fsDecirBtn, lang + ' fsPreguntarBtn/fsDecirBtn');
  }
  const html = readFileSync(new URL('./windows95/index.html', import.meta.url), 'utf8');
  assert.match(html, /#presw \.pr-foto-caja\{[^}]*cursor:pointer/);
  assert.match(html, /id="prFotoCaja"[^>]*role="button"/);
  assert.match(html, /fc\.addEventListener\('dblclick',function\(ev\)\{[^}]*prAbrirConsejeroFullscreen\(\)/);
  assert.match(html, /id="prConsFs"/);
  assert.match(html, /id="prFsMenu"/);
  assert.match(html, /id="prFsMenuVolver"/);
  assert.match(html, /id="prFsCalidad"/);
  assert.match(html, /id="prFsIdioma"/);
  assert.match(html, /id="prFsForm"/);
  assert.match(html, /function prAbrirConsejeroFullscreen\(/);
  assert.match(html, /function prCerrarConsejeroFullscreen\(/);
  assert.match(html, /function prFsToggleMenu\(/);
  assert.match(html, /function prFsHablar\(/);
  // Sin doble voz: pausa y detiene la presentación de fondo al entrar
  assert.match(html, /PR\.pausado=true; prParar\(\); PR\.tok\+\+; prSincroParar\(false\);/);
  // Regla estricta de género en voces + labios animados en pantalla completa
  assert.match(html, /function prFsHablar\([\s\S]*?L\.vozPermitida\(persona,/);
  assert.match(html, /function prFsLabios\([\s\S]*?A\.attach\(img,/);
  // Foco inmediato para que H funcione a la primera + cierre limpio al salir de la presentación
  assert.match(html, /fs\.focus\(\{preventScroll:true\}\)/);
  assert.match(html, /if\(PRFS\.abierto\)\{[\s\S]*?accionTeclaConsejeroFs/);
  assert.match(html, /function closePresentacion\(\)\{[\s\S]*?prCerrarConsejeroFullscreen\(\)/);
});
