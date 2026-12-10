import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as api from './functions/api/win95/emision.js';
import { emitir as emitirPuerta, COOKIE as COOKIE_PUERTA } from './functions/_puerta.js';
import { HASHTAGS_CONSEJEROS, tagConsejero } from './win95-emision-lib.mjs';
import * as U from './win95-universidad-entreno-lib.mjs';
import { CONSEJEROS as SILLAS } from './consejo-sillas-lib.mjs';
import { DEMOS } from './win95-demos-lib.mjs';

const root = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(root, 'windows95/index.html'), 'utf8');

test('mapa de hashtags: inicial + apellido, único y completo (Leyendas, Coetáneos y Carlos)', () => {
  assert.deepEqual(HASHTAGS_CONSEJEROS, {
    'Carlos Silva': 'csilva', 'Steve Jobs': 'sjobs', 'Steve Wozniak': 'swozniak', 'Walt Disney': 'wdisney', 'George Lucas': 'glucas',
    'Warren Buffett': 'wbuffett', 'Tim Cook': 'tcook', 'Dieter Rams': 'drams', 'Howard Schultz': 'hschultz', 'Elon Musk': 'emusk',
    'Jensen Huang': 'jhuang', 'Gwynne Shotwell': 'gshotwell', 'Ruth Porat': 'rporat', 'John Lasseter': 'jlasseter', 'Jony Ive': 'jive',
    'Carlo Ratti': 'cratti', 'Ryan Reynolds': 'rreynolds', 'Mira Murati': 'mmurati',
  });
  assert.equal(new Set(Object.values(HASHTAGS_CONSEJEROS)).size, 18);
  // todos los consejeros de las sillas tienen hashtag
  for (const c of SILLAS) { assert.ok(HASHTAGS_CONSEJEROS[c.leyendas], c.leyendas); assert.ok(HASHTAGS_CONSEJEROS[c.coetaneos], c.coetaneos); }
  assert.equal(tagConsejero('#CSilva'), 'csilva');
  assert.equal(tagConsejero(' emusk '), 'emusk');
  for (const malo of ['', 'winamp', 'win95', 'csilva/../x', null, undefined, 'CSILVA&tag=x']) assert.equal(tagConsejero(malo), null, String(malo));
});

const FIRMA = 'z'.repeat(48);
function kvFalso() { const m = new Map(); return { async get(k) { return m.has(k) ? m.get(k) : null; }, async put(k, v) { m.set(k, v); }, m }; }

test('GET /api/win95/emision?lista=entreno&tag=csilva: solo hashtags de consejeros, vídeo e imagen, vacío sin romper', async () => {
  const e = { CHAT_KV: kvFalso(), PUERTA_FIRMA: FIRMA };
  const puerta = await emitirPuerta(FIRMA, 'agente', 'woz');
  const req = (qs, cookie = COOKIE_PUERTA + '=' + puerta.valor) => new Request('https://www.admira.live/api/win95/emision' + qs, { headers: cookie ? { Cookie: cookie } : {} });
  const nada = async () => { throw new Error('no debería llamar a admira.tv'); };
  assert.equal((await api.onRequestGet({ request: req('?lista=entreno&tag=csilva', ''), env: e, fetch: nada })).status, 401);
  for (const q of ['?lista=entreno', '?lista=entreno&tag=winamp', '?lista=entreno&tag=otro']) {
    const r = await api.onRequestGet({ request: req(q), env: e, fetch: nada });
    assert.equal(r.status, 400, q);
  }
  const calls = [];
  const fake = async (url) => {
    calls.push(String(url));
    const tag = new URL(url).searchParams.get('tag');
    const piezas = tag === 'csilva' ? [
      { id: '1796900444446-lujij3', titulo: 'SONY sent something Special...', tipo: 'video', url: 'https://api.admira.store/stock/asset/1796900444446-lujij3' },
      { id: 'img1', titulo: 'Foto', tipo: 'imagen', url: 'https://api.admira.store/stock/asset/img1' },
      { id: 'aud1', titulo: 'Canción', tipo: 'audio', url: 'https://api.admira.store/stock/asset/aud1' },
      { id: 'mal', titulo: 'Externa', tipo: 'video', url: 'https://example.com/x.mp4' },
    ] : [];
    return new Response(JSON.stringify({ ok: true, piezas, avisos: [] }), { status: 200 });
  };
  let r = await api.onRequestGet({ request: req('?lista=entreno&tag=%23CSilva'), env: e, fetch: fake });
  assert.equal(r.status, 200);
  let d = await r.json();
  assert.equal(d.lista, 'entreno'); assert.equal(d.tag, 'csilva'); assert.equal(d.total, 2);
  assert.deepEqual(d.playlist.map((p) => p.id), ['1796900444446-lujij3', 'img1']);
  assert.equal(d.audioOmitido, 1);
  assert.deepEqual(calls.map((u) => new URL(u).searchParams.get('tag')), ['csilva']);
  assert.equal(new URL(calls[0]).searchParams.get('screen'), 'virtual-win95');
  r = await api.onRequestGet({ request: req('?lista=entreno&tag=sjobs'), env: e, fetch: fake });
  d = await r.json(); assert.equal(d.ok, true); assert.equal(d.total, 0); assert.deepEqual(d.playlist, []);
  r = await api.onRequestGet({ request: req('?lista=entreno&tag=sjobs'), env: e, fetch: async () => { throw new Error('caído'); } });
  assert.equal(r.status, 502);
});

test('escena de entreno: principal = retrato, 6 ventiladores con una pieza cada uno y rotación por rondas', () => {
  const c = U.consejeroEntreno('Carlos Silva');
  assert.equal(c.hashtag, 'csilva'); assert.equal(U.CONSEJERO_DEFECTO, 'Carlos Silva');
  assert.equal(U.maquinaDe(c).clave, '01'); assert.equal(U.maquinaDe(U.consejeroEntreno('Elon Musk')).clave, '05'); assert.equal(U.maquinaDe(c, '05').clave, '05');
  const m = U.maquinaDe(c);
  const piezas = (n) => Array.from({ length: n }, (_, i) => ({ id: 'p' + i, titulo: 'P' + i }));
  // 1 contenido: se repite en círculo en los 6
  let e = U.escenaEntreno(m, c, piezas(1));
  assert.equal(e.modo, 'independiente'); assert.deepEqual(e.ids['1'], [c.retrato]);
  for (let n = 2; n <= 7; n++) assert.deepEqual(e.ids[String(n)], ['p0']);
  // 4: círculo
  e = U.escenaEntreno(m, c, piezas(4));
  assert.deepEqual([2, 3, 4, 5, 6, 7].map((n) => e.ids[String(n)][0]), ['p0', 'p1', 'p2', 'p3', 'p0', 'p1']);
  // 6 exactos
  e = U.escenaEntreno(m, c, piezas(6));
  assert.deepEqual([2, 3, 4, 5, 6, 7].map((n) => e.ids[String(n)][0]), ['p0', 'p1', 'p2', 'p3', 'p4', 'p5']);
  // 13: 3 rondas de 6 que se alternan
  assert.equal(U.rondas(13), 3); assert.equal(U.rondas(6), 1); assert.equal(U.rondas(0), 1);
  const ronda = (r) => [2, 3, 4, 5, 6, 7].map((n) => U.escenaEntreno(m, c, piezas(13), r).ids[String(n)][0]);
  assert.deepEqual(ronda(0), ['p0', 'p1', 'p2', 'p3', 'p4', 'p5']);
  assert.deepEqual(ronda(1), ['p6', 'p7', 'p8', 'p9', 'p10', 'p11']);
  assert.deepEqual(ronda(2), ['p12', 'p0', 'p1', 'p2', 'p3', 'p4']);
  // vacío: estado vacío claro, los ventiladores repiten el retrato, nada se rompe
  e = U.escenaEntreno(m, c, []);
  for (let n = 1; n <= 7; n++) assert.deepEqual(e.ids[String(n)], [c.retrato]);
  assert.match(U.textoContenidos(c, { ok: true, total: 0 }), /Sin contenidos con #csilva todavía/);
  assert.match(U.textoContenidos(c, { ok: false, error: 'sesion' }), /No se pudo leer la playlist #csilva/);
  assert.match(U.textoContenidos(c, { ok: true, total: 13 }), /13 contenidos con #csilva.*6 en 6/);
  // sin retrato en el Stock: los 7 ventiladores en contenido; sin contenido tampoco hay escena
  const cook = U.consejeroEntreno('Tim Cook');
  assert.equal(cook.retrato, null);
  assert.equal(U.escenaEntreno(m, cook, []), null);
  assert.equal(Object.keys(U.escenaEntreno(m, cook, piezas(7)).ids).length, 7);
  // el audio de la escena anterior se conserva
  assert.deepEqual(U.escenaEntreno(m, c, piezas(2), 0, { audio: { ventilador: 3 } }).audio, { ventilador: 3 });
  // ids siempre válidos para el superordenador
  for (const x of [c, cook]) for (const v of Object.values(U.escenaEntreno(m, x, piezas(7)).ids)) assert.match(v[0], /^[A-Za-z0-9-]{1,80}$/);
  // el retrato de cada consejero con arte existe en disco
  for (const k of U.CONSEJEROS.filter((x) => x.img)) assert.ok(existsSync(join(root, k.img)), k.img);
});

test('Entreno: el consejero puede ir a CUALQUIERA de los 7 ventiladores y los otros 6 reproducen su playlist', () => {
  const c = U.consejeroEntreno('Carlos Silva'), m = U.maquinaDe(c);
  const piezas = (n) => Array.from({ length: n }, (_, i) => ({ id: 'p' + i, titulo: 'P' + i }));
  assert.deepEqual(U.VENTILADORES, [1, 2, 3, 4, 5, 6, 7]);
  assert.equal(U.ventiladorValido(0), 1); assert.equal(U.ventiladorValido('x'), 1); assert.equal(U.ventiladorValido(8), 1); assert.equal(U.ventiladorValido('5'), 5);
  for (let v = 1; v <= 7; v++) {
    const e = U.escenaEntreno(m, c, piezas(13), 0, null, v);
    assert.deepEqual(e.ids[String(v)], [c.retrato], 'consejero en el ' + v);
    const otros = [1, 2, 3, 4, 5, 6, 7].filter((n) => n !== v);
    assert.deepEqual(U.ventiladoresContenido(c, v), otros);
    assert.deepEqual(otros.map((n) => e.ids[String(n)][0]), ['p0', 'p1', 'p2', 'p3', 'p4', 'p5']);
    assert.equal(Object.keys(e.ids).length, 7);
    assert.ok(U.esEntreno(m, e, c, v)); assert.ok(U.esEntreno(m, e, c));
  }
  // por defecto, el principal (1); con rotación el consejero no se mueve
  assert.deepEqual(U.escenaEntreno(m, c, piezas(2)).ids['1'], [c.retrato]);
  assert.deepEqual(U.escenaEntreno(m, c, piezas(13), 1, null, 4).ids['4'], [c.retrato]);
  assert.deepEqual([1, 2, 3, 5, 6, 7].map((n) => U.escenaEntreno(m, c, piezas(13), 1, null, 4).ids[String(n)][0]), ['p6', 'p7', 'p8', 'p9', 'p10', 'p11']);
  // sin retrato: los 7 en contenido, da igual el ventilador
  assert.equal(U.ventiladoresContenido(U.consejeroEntreno('Tim Cook'), 4).length, 7);
});

test('Entreno recordado: consejero (Carlos por defecto), máquina y ventilador saneados; modo Consejo|Entreno', () => {
  assert.deepEqual(U.leerEntreno(null), { persona: 'Carlos Silva', maquina: '01', ventilador: 1 });
  assert.deepEqual(U.leerEntreno({ persona: 'Elon Musk', maquina: '05', ventilador: 4 }), { persona: 'Elon Musk', maquina: '05', ventilador: 4 });
  assert.deepEqual(U.leerEntreno({ persona: 'Elon Musk', maquina: '99', ventilador: 12 }), { persona: 'Elon Musk', maquina: '05', ventilador: 1 });
  assert.deepEqual(U.leerEntreno({ persona: 'Nadie', maquina: '05', ventilador: 3 }), { persona: 'Carlos Silva', maquina: '01', ventilador: 3 });
  assert.equal(U.leerModo('entreno'), 'entreno'); assert.equal(U.leerModo('consejo'), 'consejo'); assert.equal(U.leerModo('x'), 'consejo'); assert.equal(U.leerModo(null), 'consejo');
  assert.equal(U.CLAVE_MODO, 'admira:ventiladores:modo');
});

test('Demo Ventiladores unificada: una sola entrada en Documentos con dos modos; la action antigua abre Entreno', () => {
  assert.equal(DEMOS.filter((d) => d.id === 'ventiladores').length, 1);
  assert.equal(DEMOS.some((d) => d.id === 'universidad-entreno' || /Universidad Entreno/.test(d.label)), false);
  assert.match(html, /if\(d\.action==='demo-universidad-entreno'\)\{ openDemoVentiladores\('entreno'\); return; \}/);
  assert.match(html, /if\(d\.action==='demo-ventiladores'\)\{ openDemoVentiladores\(\); return; \}/);
  // una sola ventana: no queda #entdemo ni openDemoEntreno
  assert.doesNotMatch(html, /id="entdemo"|openDemoEntreno|closeDemoEntreno|#entdemo|ueActivar'\)|id="ueActivar"|id="ueEstado"/);
  for (const id of ['ventdemo', 'vdModoConsejo', 'vdModoEntreno', 'vdPanelConsejo', 'vdPanelEntreno', 'vdActivar', 'vdDesactivar', 'vdEstado', 'ueConsejero', 'ueMaquina', 'ueRetratos', 'ueRejilla', 'ueFans', 'ueLista', 'ueLeer']) {
    assert.equal((html.match(new RegExp('id="' + id + '"', 'g')) || []).length, 1, id);
  }
  assert.match(html, />Consejo<\/button>/); assert.match(html, />Entreno<\/button>/);
  // un solo Activar / Desactivar que reparte según el modo, y un solo pase
  assert.match(html, /function vdActivar\(\)\{\n  if\(VD\.modo==='entreno'\)\{ ueActivar\(\); return; \}/);
  assert.match(html, /function vdDesactivar\(\)\{\n  if\(VD\.modo==='entreno'\)\{ ueDesactivar\(\); return; \}/);
  assert.equal((html.match(/function vdPase\(/g) || []).length, 1);
  assert.match(html, /vdMandar\(m,\{accion:'activar',escena:ueEscena\(m,est\)\},pase\)/);
  assert.match(html, /setInterval\(ueRotar,L\.ROTACION_SEG\*1000\)/);
  assert.match(html, /function ueStatus\(t\)\{ vdStatus\(t\); \}/);
  // H: en Entreno abre/cierra el selector de consejero (rejilla de retratos)
  assert.match(html, /function vdMenuToggle\(forzar\)\{\n  if\(VD\.modo==='entreno'\)\{ ueRejillaToggle\(forzar\); return; \}/);
  // ventilador del consejero: botones 1-7 y clic en la fila; se recuerda
  assert.match(html, /function ueElegirVentilador\(/);
  assert.match(html, /row\.addEventListener\('click',function\(\)\{ ueElegirVentilador\(f\.n\); \}\)/);
  assert.match(html, /ventilador:UE\.ventilador/);
  assert.match(html, /L\.CLAVE_MODO/);
  assert.match(html, /win95-universidad-entreno-lib\.mjs\?v=/);
  assert.match(html, /window\.Win95Entreno = Win95Entreno/);
  assert.match(html, /URL_EMISION/);
});
