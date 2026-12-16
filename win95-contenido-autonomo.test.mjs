import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PANTALLAS, PIEZAS, siguientePantalla, siguientePieza, acuseDe, emisionDe, veredicto, diferenciaLado, ordenarFilas } from './win95-contenido-autonomo-lib.mjs';
import { demoById, parseOrdenDemo } from './win95-demos-lib.mjs';
import * as api from './functions/api/win95/contenido-autonomo.js';

test('la demo está en Win95 > Demos y abre la página protegida', () => {
  const d = demoById('contenido-autonomo');
  assert.equal(d.label, 'Demo Contenido autónomo');
  assert.equal(d.url, '/windows95/demo-contenido-autonomo.html');
  assert.equal(parseOrdenDemo('demo contenido autónomo').demo.id, 'contenido-autonomo');
});

test('rota pantallas habilitadas y nunca repite la pieza que ya emite', () => {
  assert.equal(siguientePantalla(null), 'admiranext01-b');
  assert.equal(siguientePantalla('admiranext01-b'), 'admiranext05-b');
  assert.equal(siguientePantalla('admiranext05-b'), 'admiranext01-b');
  assert.equal(siguientePantalla('admiranext01-b', ['admiranext01-b']), 'admiranext01-b');
  assert.equal(siguientePantalla(null, []), null);
  for (const p of PIEZAS) assert.notEqual(siguientePieza(p.num, p.num - 1).num, p.num);
  assert.equal(PANTALLAS.find((p) => p.screen === 'admiranext05-b').lado, 'izquierda');
});

test('veredicto: «Cambio confirmado» solo con acuse executed + emisión + foto nueva', () => {
  const ej = acuseDe({ ack: { status: 'executed' } });
  assert.equal(veredicto({ acuse: ej, emite: true, fotoNueva: true }).ok, true);
  assert.equal(veredicto({ acuse: ej, emite: true, fotoNueva: false }).ok, false);
  assert.equal(veredicto({ acuse: ej, emite: false, fotoNueva: true }).ok, false);
  assert.equal(veredicto({ acuse: acuseDe({ ack: { seen: true } }), emite: true, fotoNueva: true }).ok, false);
  assert.equal(veredicto({ acuse: acuseDe(null), emite: true, fotoNueva: true }).estado, 'sin_acuse');
});

test('emisión y diferencia de imagen', () => {
  const e = emisionDe({ item: { id: 'x', title: 'Honda', sinc: { bucle: { num: 2203 } }, startedAt: 1, ts: 2 } });
  assert.equal(e.num, 2203);
  assert.equal(emisionDe({}), null);
  const a = new Uint8ClampedArray(4 * 4 * 4), b = new Uint8ClampedArray(4 * 4 * 4).fill(255);
  assert.equal(diferenciaLado(a, a, 4, 4, 'derecha'), 0);
  assert.equal(diferenciaLado(a, b, 4, 4, 'izquierda'), 100);
  assert.deepEqual(ordenarFilas([{ h: 2 }, { h: 1 }], 'h', true).map((f) => f.h), [1, 2]);
});

const sinSesion = new Request('https://www.admira.live/api/win95/contenido-autonomo');
test('API: sin sesión no da estado, ni foto, ni deja enviar ni subir', async () => {
  const env = { PUERTA_FIRMA: 'x'.repeat(64) };
  const f = async () => new Response('{}', { status: 401 });
  assert.equal((await api.onRequestGet({ request: sinSesion, env, fetchImpl: f })).status, 401);
  assert.equal((await api.onRequestGet({ request: new Request(sinSesion.url + '?foto=1'), env, fetchImpl: f })).status, 401);
  const post = new Request(sinSesion.url, { method: 'POST', headers: { 'content-type': 'application/json', origin: 'https://www.admira.live' }, body: JSON.stringify({ accion: 'enviar', pantalla: 'admiranext01-b', num: 2203 }) });
  assert.equal((await api.onRequestPost({ request: post, env, fetchImpl: f })).status, 401);
  const put = new Request(sinSesion.url, { method: 'PUT', headers: { 'content-type': 'image/jpeg' }, body: new Uint8Array([0xff, 0xd8, 1, 2]) });
  assert.notEqual((await api.onRequestPut({ request: put, env, fetchImpl: f })).status, 200);
});

test('página: un solo idioma, cabeceras ordenables y sin direcciones ni claves', () => {
  const html = readFileSync(new URL('./windows95/demo-contenido-autonomo.html', import.meta.url), 'utf8');
  assert.match(html, /<html lang="es">/);
  assert.match(html, /th\[data-c\]/);
  assert.equal((html.match(/<script\b/g) || []).length, (html.match(/<\/script>/g) || []).length, 'cada <script> se cierra con <\/script>');
  assert.doesNotMatch(html, /<\\\/script>/);
  assert.doesNotMatch(html, /\b\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}\b/);
  const ps = readFileSync(new URL('./fleet/windows/contenido-autonomo-ojos01.ps1', import.meta.url), 'utf8').split('\n').filter((l) => !l.trim().startsWith('#')).join('\n');
  assert.match(ps, /-WindowStyle Hidden/);
  assert.doesNotMatch(ps, /admira\.exe"|Stop-Process.*admira|player\.html|8765|4749/);
});

// Modos Sincro y Extendido + fotos en R2 (Carlos 16-dic-2026 10:27 y 10:46)
const apiSrc = readFileSync(new URL('./functions/api/win95/contenido-autonomo.js', import.meta.url), 'utf8');
const pagSrc = readFileSync(new URL('./windows95/demo-contenido-autonomo.html', import.meta.url), 'utf8');
test('modos: sincro manda el mismo playat a las dos verticales y extendido muralat 0-2 al 05 y 1-2 al 01', () => {
  assert.ok(apiSrc.includes("'playat-' + pieza.num + '-' + at], ['admiranext01-b', 'playat-' + pieza.num"));
  assert.ok(apiSrc.includes("'muralat-' + pieza.num + '-' + at + '-0-2'], ['admiranext01-b', 'muralat-' + pieza.num + '-' + at + '-1-2'"));
});
test('modos: la página tiene el selector Independiente/Sincro/Extendido y columna Modo ordenable', () => {
  for (const m of ['independiente', 'sincro', 'extendido']) assert.ok(pagSrc.includes('name="modo" value="' + m + '"'));
  assert.ok(pagSrc.includes('data-c="modo"'));
  assert.ok(pagSrc.includes('todos = acuses.length === 2'));
});
test('cámara: las fotos se guardan y leen primero en R2', () => {
  assert.ok(apiSrc.includes('env.OJOS_R2.put(R2_FOTO'));
  assert.ok(apiSrc.includes('const r2 = await leerFotoR2(env);'));
});

// Franja inferior, foto más reciente y desajuste entre verticales (Carlos 16-dic-2026 11:41 y 11:45)
import { modoDesdeOrdenes, desajusteDe } from './win95-contenido-autonomo-lib.mjs';
test('leerFoto devuelve la foto más reciente de R2, caché o KV', () => {
  const f = apiSrc.slice(apiSrc.indexOf('async function leerFoto(env)'), apiSrc.indexOf('async function guardarFoto'));
  assert.ok(!/if \(r2\) return r2;/.test(f));
  assert.ok(f.includes('f.tomada > m.tomada'));
});
test('modo por pantalla según sus órdenes: muralat extendido, playat sincro, loop independiente', () => {
  const c = (cmd, ts) => ({ cmd, ts });
  assert.equal(modoDesdeOrdenes([c('muralat-2203-1797417138052-0-2', 1)]).modo, 'extendido');
  assert.equal(modoDesdeOrdenes([c('muralat-2203-1797417138052-0-2', 1), c('loop2330', 2)]).modo, 'independiente');
  assert.equal(modoDesdeOrdenes([c('muralat-2203-1797417138052-0-2', 1), c('loop2330', 2), c('playat-2183-1797417825137', 3)]).modo, 'sincro');
  assert.equal(modoDesdeOrdenes([]), null);
});
test('desajuste: una vertical en extendido y la otra en sincro', () => {
  const d = desajusteDe({ modos: { 'admiranext05-b': { modo: 'extendido' }, 'admiranext01-b': { modo: 'sincro' } } });
  assert.equal(d.desajuste, true);
  assert.match(d.razones[0], /Vertical 05 sigue en Extendido/);
  assert.equal(desajusteDe({ modos: { 'admiranext05-b': { modo: 'sincro' }, 'admiranext01-b': { modo: 'sincro' } } }).desajuste, false);
  assert.equal(desajusteDe({ modos: { 'admiranext05-b': { modo: 'sincro' }, 'admiranext01-b': { modo: 'sincro' } }, camaraDistintaSeguidas: 3 }).desajuste, true);
});
test('página: cartela en la franja inferior entre los previos, sin cartel en medio de la cámara', () => {
  assert.ok(!pagSrc.includes('<div class="sin" id="camSin">Despertando la cámara del AdmiraNeXT01… (tarda unos segundos)</div>\n      <span class="lado izq"'));
  assert.ok(!/<div class="cam" id="cam">[\s\S]*?id="camSin"[\s\S]*?<span class="lado izq"/.test(pagSrc));
  const fr = pagSrc.indexOf('class="franja"');
  assert.ok(fr > 0 && pagSrc.indexOf('id="pv05"') > fr && pagSrc.indexOf('id="camSin"') > pagSrc.indexOf('id="pv05"') && pagSrc.indexOf('id="pv01"') > pagSrc.indexOf('id="camSin"'));
  assert.ok(pagSrc.includes('id="corregir"'));
  assert.ok(apiSrc.includes("b.accion === 'corregir'"));
});
