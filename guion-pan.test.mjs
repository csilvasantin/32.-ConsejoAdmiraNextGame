import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  GUION_DEFECTO, sanearGuion, guionEfectivo, esComandoDemoPan, consejero, mesaDe, urlContinuarSegura,
  URL_CONTROL_PAN, MAX_LINEAS, MAX_TEXTO, resumenGuion,
} from './guion-pan-lib.mjs';
import { demoById } from './win95-demos-lib.mjs';

test('el guion de serie es válido, en castellano y termina en el control de la demo', () => {
  const { guion, errores } = sanearGuion(GUION_DEFECTO);
  assert.deepEqual(errores, []);
  assert.equal(guion.lineas.length, GUION_DEFECTO.lineas.length);
  assert.ok(guion.lineas.length >= 8);
  assert.equal(guion.continuar.url, URL_CONTROL_PAN);
  assert.match(guion.lineas[0].texto, /PortAventuraNeXT/);
  for (const l of guion.lineas) assert.ok(consejero(l.persona), l.persona);
});

test('las dos mesas hablan: Leyendas y Coetáneos', () => {
  const mesas = new Set(GUION_DEFECTO.lineas.map((l) => mesaDe(l.persona)));
  assert.ok(mesas.has('leyendas') && mesas.has('coetaneos'));
  assert.equal(mesaDe('Lasseter'), 'coetaneos');
  assert.equal(consejero('mira').persona, 'Mira Murati');
  assert.equal(consejero('Carlos Silva').sinVoz, true);
});

test('el saneado descarta consejeros desconocidos, textos vacíos, acciones raras y recorta', () => {
  const { guion, errores } = sanearGuion({
    titulo: 'x'.repeat(500),
    lineas: [
      { persona: 'Bill Gates', texto: 'hola' },
      { persona: 'jobs', texto: '   ' },
      { persona: 'woz', texto: 'a'.repeat(MAX_TEXTO + 50), pausa: 999999, accion: 'pantallas-terminator' },
      { persona: 'Jony Ive', texto: '<script>alert(1)</script> hola\u0000', pausa: -5, accion: 'mapa' },
    ],
    continuar: { url: 'javascript:alert(1)', auto: false, segundos: 500 },
  });
  assert.equal(errores.length, 2);
  assert.equal(guion.lineas.length, 2);
  assert.equal(guion.titulo.length, 120);
  assert.equal(guion.lineas[0].persona, 'Steve Wozniak');
  assert.equal(guion.lineas[0].texto.length, MAX_TEXTO);
  assert.equal(guion.lineas[0].pausa, 15000);
  assert.equal(guion.lineas[0].accion, '');
  assert.equal(guion.lineas[1].pausa, 0);
  assert.equal(guion.lineas[1].accion, 'mapa');
  assert.equal(guion.continuar.url, URL_CONTROL_PAN);
  assert.equal(guion.continuar.auto, false);
  assert.equal(guion.continuar.segundos, 60);
});

test('máximo de líneas y guion efectivo de reserva', () => {
  const muchas = Array.from({ length: MAX_LINEAS + 3 }, () => ({ persona: 'Elon Musk', texto: 'sí' }));
  const r = sanearGuion({ lineas: muchas });
  assert.equal(r.guion.lineas.length, MAX_LINEAS);
  assert.ok(r.errores.some((e) => /máximo/.test(e)));
  assert.equal(guionEfectivo(null).lineas.length, GUION_DEFECTO.lineas.length);
  assert.equal(guionEfectivo({ lineas: [] }).lineas.length, GUION_DEFECTO.lineas.length);
  assert.equal(guionEfectivo({ lineas: [{ persona: 'Musk', texto: 'Uno' }] }).lineas.length, 1);
});

test('URL de seguir: solo https y solo las webs de la demo', () => {
  assert.equal(urlContinuarSegura('https://www.admiranext.com/demo/PortAventuraNeXT/show/'), 'https://www.admiranext.com/demo/PortAventuraNeXT/show/');
  assert.equal(urlContinuarSegura('/lanzadera/'), 'https://www.admira.live/lanzadera/');
  assert.equal(urlContinuarSegura('http://www.admiranext.com/'), URL_CONTROL_PAN);
  assert.equal(urlContinuarSegura('https://evil.example/'), URL_CONTROL_PAN);
  assert.equal(urlContinuarSegura('https://admiranext.com.evil.example/'), URL_CONTROL_PAN);
});

test('«demo PortAventuraNeXT» en «escribe aquí»', () => {
  for (const t of ['demo PortAventuraNeXT', 'DEMO portaventuranext', '/demo PortAventuraNeXT', 'demo PortAventura NeXT', '  demo   portaventuranext ', 'lanza la demo PortAventuraNeXT']) assert.equal(esComandoDemoPan(t), true, t);
  for (const t of ['demo portaventura', 'demo admiranext', 'demo portaventuranext interactivo', 'la demo PortAventuraNeXT mola']) assert.equal(esComandoDemoPan(t), false, t);
});

test('la sala engancha el comando antes que la lanzadera (app.js y app.flt-100529.js)', () => {
  for (const f of ['app.js', 'app.flt-100529.js']) {
    const src = fs.readFileSync(new URL('./' + f, import.meta.url), 'utf8');
    const i = src.indexOf('ConsejoGuionPan.lanzar');
    const base = src.indexOf('function handleCliCommandBase');
    assert.ok(i > base && base > 0, f);
    const lanz = src.indexOf("var destLanza = '/lanzadera/'");
    if (lanz > 0) assert.ok(i < lanz, f + ': antes de la lanzadera');
  }
  const html = fs.readFileSync(new URL('./index.html', import.meta.url), 'utf8');
  assert.match(html, /assets\/consejo-guion\.js\?v=20261203-tres-tiempos/);
  const sala = fs.readFileSync(new URL('./assets/consejo-guion.js', import.meta.url), 'utf8');
  assert.doesNotMatch(sala, /lanzadera\/api|\/api\/lanzadera|ejecutar\(/, 'la intro no manda órdenes a las pantallas');
  assert.doesNotMatch(sala, /SpeechSynthesisUtterance/, 'nunca la voz genérica del sistema');
  assert.match(sala, /conv-racional/, 'la reunión queda en la caja Conversación');
});

test('Win95: Demo PortAventuraNeXT abre su ventana', () => {
  assert.equal(demoById('portaventuranext').action, 'demo-pan');
  const w = fs.readFileSync(new URL('./windows95/index.html', import.meta.url), 'utf8');
  assert.match(w, /id="pandemo"/);
  assert.match(w, /d\.action==='demo-pan'\)\{ openDemoPan\(\); return; \}/);
  assert.match(w, /guion-pan-lib\.mjs\?v=20261203-tres-tiempos/);
});

test('API del guion: GET con sesión, escritura solo con Google y misma web', () => {
  const api = fs.readFileSync(new URL('./functions/api/consejo/guion.js', import.meta.url), 'utf8');
  assert.match(api, /verificar\(env && env\.PUERTA_FIRMA, leerCookie\(request\)\)/);
  assert.match(api, /emailGoogle\(request, env\)/);
  assert.match(api, /origen !== new URL\(request\.url\)\.origin/);
  assert.equal(resumenGuion(GUION_DEFECTO).startsWith(GUION_DEFECTO.lineas.length + ' líneas'), true);
});

test('reunión: los consejeros se pasan la palabra y hay tiempos por turno y total', async () => {
  const { tiemposGuion, estimarSegundos, duracionLinea, mmss } = await import('./guion-pan-lib.mjs');
  const t = tiemposGuion(GUION_DEFECTO);
  assert.equal(t.filas.length, GUION_DEFECTO.lineas.length);
  assert.equal(t.filas[0].inicio, 0);
  for (let i = 1; i < t.filas.length; i++) assert.equal(t.filas[i].inicio, t.filas[i - 1].fin);
  assert.ok(t.total > 60 && t.total < 300, 'entre 1 y 5 minutos: ' + t.total);
  assert.equal(duracionLinea({ texto: 'hola', duracion: 12 }), 12);
  assert.equal(duracionLinea({ texto: 'x'.repeat(140), duracion: 0 }), estimarSegundos('x'.repeat(140)));
  assert.equal(mmss(75.4), '1:15');
  // se dirigen unos a otros por el nombre, como en una reunión
  const nombres = /\b(Walt|George|Woz|Jensen|Mira|Carlos)\b/;
  assert.ok(GUION_DEFECTO.lineas.filter((l) => nombres.test(l.texto)).length >= 5);
  const { guion } = sanearGuion({ lineas: [{ persona: 'Jobs', texto: 'a', duracion: 500 }, { persona: 'Jobs', texto: 'b', duracion: 'x' }] });
  assert.equal(guion.lineas[0].duracion, 120);
  assert.equal(guion.lineas[1].duracion, 0);
});

test('Win95: «Sin publicar» pasa a «Conversaciones» y la vista de siempre sigue en su subcarpeta', () => {
  const w = fs.readFileSync(new URL('./windows95/index.html', import.meta.url), 'utf8');
  assert.match(w, /id="mfUnpub" data-folder="unpub"[^>]*><span class="mf-gutter" aria-hidden="true"><\/span><span data-ico="folder"><\/span><span class="mf-lab">Conversaciones<\/span>/);
  assert.match(w, /id="mfUnpubVer"[^>]*>.*?<span class="mf-lab">Sin publicar<\/span>/);
  assert.match(w, /qs\('#mfUnpubVer'\); if\(unv\) unv\.addEventListener\('click',function\(e\)\{ e\.stopPropagation\(\); setMailView\('unpub'\); \}\)/);
  assert.match(w, /unpub:'mfUnpubVer'/);
  assert.match(w, /id="convw"/);
  assert.match(w, /function openConversaciones\(\)/);
  assert.match(w, /a==='conversaciones'\) openConversaciones\(\)/);
});
