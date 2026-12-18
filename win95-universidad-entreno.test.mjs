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
    'Warren Buffett': 'wbuffett', 'Dieter Rams': 'drams', 'Elon Musk': 'emusk',
    'Jensen Huang': 'jhuang', 'John Lasseter': 'jlasseter', 'Jony Ive': 'jive',
    'Ryan Reynolds': 'rreynolds', 'Mira Murati': 'mmurati', 'Carlo Bonomi': 'cbonomi',
  });
  assert.equal(new Set(Object.values(HASHTAGS_CONSEJEROS)).size, 14);
  // Bajas del 10-dic-2026: ni nombre ni hashtag.
  for (const t of ['tcook', 'gshotwell', 'rporat', 'hschultz']) assert.ok(!Object.values(HASHTAGS_CONSEJEROS).includes(t), t);
  assert.equal(HASHTAGS_CONSEJEROS['Carlos Silva'], 'csilva');
  // todos los consejeros de las sillas (incl. Carlos Silva en la CXO coetánea) tienen hashtag
  for (const c of SILLAS) for (const g of ['leyendas', 'coetaneos']) if (c[g]) assert.ok(HASHTAGS_CONSEJEROS[c[g]], c[g]); // las sillas vacías no tienen hashtag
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
  assert.deepEqual(calls.filter((u) => !u.includes('stock/index.json')).map((u) => new URL(u).searchParams.get('tag')), ['csilva']);
  assert.equal(d.fuente, 'hashtag'); assert.equal(d.tagEntreno, 'entrenoSilva');
  assert.equal(new URL(calls.find((u) => !u.includes('stock/index.json'))).searchParams.get('screen'), 'virtual-win95');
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
  // t172u (14-dic-2026): con más de 6 cada ventilador lleva su lista y avanza al acabar su vídeo; la ronda ya no manda.
  assert.deepEqual(ronda(1), ['p0', 'p1', 'p2', 'p3', 'p4', 'p5']);
  assert.deepEqual(ronda(2), ['p0', 'p1', 'p2', 'p3', 'p4', 'p5']);
  assert.deepEqual(U.escenaEntreno(m, c, piezas(13)).ids['2'], ['p0', 'p6', 'p12']);
  // vacío: estado vacío claro, los ventiladores repiten el retrato, nada se rompe
  e = U.escenaEntreno(m, c, []);
  for (let n = 1; n <= 7; n++) assert.deepEqual(e.ids[String(n)], [c.retrato]);
  assert.match(U.textoContenidos(c, { ok: true, total: 0 }), /Sin contenidos con #csilva todavía/);
  assert.match(U.textoContenidos(c, { ok: false, error: 'sesion' }), /No se pudo leer la playlist #csilva/);
  assert.match(U.textoContenidos(c, { ok: true, total: 13 }), /13 contenidos con #csilva.*cuando acaba su vídeo/);
  // sin retrato en el Stock: los 7 ventiladores en contenido; sin contenido tampoco hay escena
  // Howard Schultz (sin retrato) fuera desde el 18-dic-2026; el invitado Carlo Bonomi es Coetáneo y entrena en el 05
  assert.equal(U.CONSEJEROS.some((x) => x.persona === 'Howard Schultz'), false);
  const cook = U.consejeroEntreno('Carlo Bonomi');
  assert.equal(cook.persona, 'Carlo Bonomi'); assert.equal(cook.generacion, 'coetaneos'); assert.equal(cook.rol, 'Invitado'); assert.equal(cook.hashtag, 'cbonomi');
  assert.equal(U.maquinaDe(cook).clave, '05');
  assert.ok(cook.retrato, 'Bonomi tiene retrato');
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
  assert.deepEqual([1, 2, 3, 5, 6, 7].map((n) => U.escenaEntreno(m, c, piezas(13), 1, null, 4).ids[String(n)][0]), ['p0', 'p1', 'p2', 'p3', 'p4', 'p5']);
  // sin retrato: los 7 en contenido, da igual el ventilador
  assert.equal(U.ventiladoresContenido(U.consejeroEntreno('Carlo Bonomi'), 4).length, 6);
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
  for (const id of ['ventdemo', 'vdModoConsejo', 'vdModoEntreno', 'vdPanelConsejo', 'vdPanelEntreno', 'vdActivar', 'vdDesactivar', 'vdEstado', 'ueConsejero', 'ueMaquina', 'ueFans', 'ueLista', 'ueLeer', 'vdTabla', 'vdTablaBtn', 'vgVer', 'vgPanel', 'vgFrame', 'vgReal', 'vg01', 'vg05']) {
    assert.equal((html.match(new RegExp('id="' + id + '"', 'g')) || []).length, 1, id);
  }
  assert.match(html, />Consejo<\/button>/); assert.match(html, />Entreno<\/button>/);
  // un solo Activar / Desactivar que reparte según el modo, y un solo pase
  assert.match(html, /function vdActivar\(\)\{\n  if\(VD\.modo==='entreno'\)\{ ueActivar\(\); return; \}/);
  assert.match(html, /function vdDesactivar\(\)\{\n  if\(VD\.modo==='entreno'\)\{ ueDesactivar\(\); return; \}/);
  assert.equal((html.match(/function vdPase\(/g) || []).length, 1);
  assert.match(html, /vdMandar\(m,\{accion:'activar',escena:ueEscena\(m,est\),parpadeo:\{veces:5,ventilador:1,olaBlanca:\{desde:2,hasta:7,delayMs:1000\}\}\},pase\)/, 'al activar un consejero pide parpadeo en V1 + ola blanca 2→7 con 1 s de delay');
  assert.match(html, /else if\(cambioConsejero\) UE\.ventilador=1;/, 'al cambiar de consejero en Entreno vuelve por defecto al ventilador 1');
  assert.match(html, /ueElegir\(g\.persona,g\.maquina,1\);/, 'al abrir Entreno arranca en el ventilador 1 por defecto');
  assert.doesNotMatch(html, /ueRotar[\s\S]{0,600}parpadeo:/, 'la rotación no parpadea');
  assert.match(html, /setInterval\(ueRotar,L\.ROTACION_SEG\*1000\)/);
  assert.match(html, /function ueStatus\(t\)\{ vdStatus\(t\); \}/);
  // H: abre/cierra la tabla de consejeros en los dos modos (ya no hay rejilla de retratos)
  assert.match(html, /function vdMenuToggle\(forzar\)\{\n  VT\.abierta=/);
  assert.doesNotMatch(html, /ueRejilla|ueRetratos/);
  // ventilador del consejero: botones 1-7 y clic en la fila; se recuerda
  assert.match(html, /function ueElegirVentilador\(/);
  assert.match(html, /row\.addEventListener\('click',function\(\)\{ ueElegirVentilador\(f\.n\); \}\)/);
  assert.match(html, /ventilador:UE\.ventilador/);
  assert.match(html, /L\.CLAVE_MODO/);
  assert.match(html, /win95-universidad-entreno-lib\.mjs\?v=/);
  assert.match(html, /window\.Win95Entreno = Win95Entreno/);
  assert.match(html, /URL_EMISION/);
});

test('tabla de consejeros tipo Excel: columnas, grupos, contenidos, ventilador asignado y orden asc/desc', () => {
  assert.deepEqual(U.COLUMNAS_TABLA.map((c) => c[0]), ['Retrato', 'Nombre', 'Cargo', 'Expertise', 'Grupo', 'Hashtag', 'Contenidos', 'Ventilador']);
  let f = U.filasTabla({});
  assert.equal(f.length, 14);
  assert.ok(!f.some((x) => /Ratti|Shotwell|Porat|Tim Cook/.test(x.persona)));
  const carlos = f.find((x) => x.persona === 'Carlos Silva');
  assert.equal(carlos.grupo, 'Presidente'); assert.equal(carlos.rol, 'Presidente'); assert.equal(carlos.hashtag, '#csilva');
  assert.equal(carlos.ventilador, '01 · V7');
  assert.equal(f.find((x) => x.persona === 'Steve Jobs').grupo, 'Leyendas');
  assert.equal(f.find((x) => x.persona === 'Elon Musk').grupo, 'Coetáneos');
  assert.ok(!f.some((x) => x.persona === 'Howard Schultz'), 'Schultz fuera (18-dic-2026)');
  assert.equal(f.find((x) => x.persona === 'Carlo Bonomi').grupo, 'Coetáneos');
  assert.equal(f.find((x) => x.persona === 'Carlo Bonomi').ventilador, '05 · V7');
  // Entreno: solo el consejero elegido lleva ventilador, y todos se pueden elegir
  f = U.filasTabla({ modo: 'entreno', entreno: { persona: 'Elon Musk', maquina: '05', ventilador: 4 }, cuentas: { emusk: 13, csilva: 1 } });
  assert.equal(f.find((x) => x.persona === 'Elon Musk').ventilador, '05 · V4');
  assert.equal(f.find((x) => x.persona === 'Carlos Silva').ventilador, '');
  assert.ok(f.every((x) => x.asignable));
  assert.equal(f.find((x) => x.persona === 'Elon Musk').contenidos, 13);
  assert.equal(f.find((x) => x.persona === 'Steve Jobs').contenidos, null);
  // orden: contenidos desc (vacíos al final), nombre asc/desc, grupo
  assert.deepEqual(U.ordenarTabla(f, 'Contenidos', -1).slice(0, 2).map((x) => x.persona), ['Elon Musk', 'Carlos Silva']);
  assert.deepEqual(U.ordenarTabla(f, 'Contenidos', 1).slice(0, 2).map((x) => x.persona), ['Carlos Silva', 'Elon Musk']);
  assert.equal(U.ordenarTabla(f, 'Nombre', 1)[0].persona, 'Carlo Bonomi');
  assert.equal(U.ordenarTabla(f, 'Nombre', -1)[0].persona, 'Warren Buffett');
  assert.equal(U.ordenarTabla(f, 'Grupo', 1)[0].grupo, 'Coetáneos');
  // anchos de columna y tamaño de ventana recordados, saneados
  assert.deepEqual(U.leerColumnas(null), U.COLUMNAS_TABLA.map((c) => c[1]));
  assert.deepEqual(U.leerColumnas([10, 900, 'x']).slice(0, 3), [U.COLUMNA_MIN, U.COLUMNA_MAX, 72]);
  assert.equal(U.leerTam(null), null); assert.equal(U.leerTam({ w: 'x', h: 3 }), null);
  assert.deepEqual(U.leerTam({ w: 700, h: 500, l: 10, t: -5 }), { w: 700, h: 500, l: 10, t: 0 });
  // en el Win95: cabeceras que ordenan (lvHeader + wireGridSort), bordes que ensanchan, doble clic / Intro elige
  assert.match(html, /lvHeader\(cols,\{sort:sort,resize:true\}\)/);
  assert.match(html, /wireGridSort\(box,/);
  assert.match(html, /box\.addEventListener\('dblclick'/);
  assert.match(html, /e\.key==='Enter'&&VT\.sel/);
  assert.match(html, /localStorage\.setItem\(Lb\.CLAVE_COLUMNAS/);
  assert.match(html, /function vdDestino\(clave,n\)/);
  assert.match(html, /vdElegir\(VT\.destino\.clave,VT\.destino\.n,persona\)/);
});

test('ventana redimensionable (asa y bordes de los 95) y tamaño recordado', () => {
  assert.match(html, /ventdemo:\{w:420,h:260\}/);
  assert.match(html, /makeDraggable\(qs\('\.tb',w\),w\); if\(typeof attachResize==='function'\) attachResize\(w\);\n  var mx=qs\('\[data-max="ventdemo"\]'/);
  assert.match(html, /if\(win\.id==='ventdemo'&&typeof vdGuardarTam==='function'\) vdGuardarTam\(\);/);
  assert.match(html, /function vdRestaurarTam\(\)/);
  assert.match(html, /#ventdemo\.dlg \.body\{height:calc\(100% - 22px\)/);
});

test('gemelo digital de ainimation.studio: misma escena por postMessage, solo vista', () => {
  assert.equal(U.ORIGEN_GEMELO, 'https://www.ainimation.studio');
  assert.equal(U.GEMELOS['01'], 'https://www.ainimation.studio/digital-twins/admiranext01/?embed=1');
  assert.equal(U.GEMELOS['05'], 'https://www.ainimation.studio/digital-twins/admiranext05/?embed=1');
  const c = U.consejeroEntreno('Carlos Silva'), m = U.maquinaDe(c, '05');
  const e = U.escenaEntreno(m, c, [{ id: 'p1' }], 0, { audio: { x: 1 } }, 3);
  const msg = U.mensajeGemelo('05', e, 'Entreno · Carlos Silva · V3');
  assert.deepEqual(msg, { type: 'admira:gemelo:escena', maquina: '05', escena: { modo: 'independiente', ids: e.ids }, etiqueta: 'Entreno · Carlos Silva · V3' });
  assert.equal(U.mensajeGemelo('05', null).escena, null);
  assert.equal(U.mensajeGemelo('99', e).maquina, '01');
  assert.deepEqual(U.leerGemelo(null), { abierto: false, clave: '01' });
  assert.deepEqual(U.leerGemelo({ abierto: true, clave: '05' }), { abierto: true, clave: '05' });
  // el Win95 lo manda solo al origen del gemelo y solo acepta respuestas de ese iframe
  assert.match(html, /postMessage\(L\.mensajeGemelo\(VG\.clave,real\?null:vgEscena\(VG\.clave\),vgEtiqueta\(\)\),L\.ORIGEN_GEMELO\)/);
  assert.match(html, /e\.origin!==L\.ORIGEN_GEMELO/);
  assert.match(html, /e\.source!==f\.contentWindow/);
  assert.match(html, /if\(r\.ok\) vgSync\(true\);/);
});

test('Expertise: mapa EXPERTISE_CONSEJEROS por hashtag (Leyendas creatividad, actuales y Carlos tecnología) y edición guardada', async () => {
  const E = await import('./win95-emision-lib.mjs');
  assert.deepEqual(Object.keys(E.EXPERTISE_CONSEJEROS).sort(), Object.values(E.HASHTAGS_CONSEJEROS).map((t) => '#' + t).sort());
  assert.equal(E.EXPERTISE_CONSEJEROS['#csilva'], 'tecnología');
  for (const t of ['#sjobs', '#swozniak', '#wdisney', '#glucas', '#wbuffett', '#drams']) assert.equal(E.EXPERTISE_CONSEJEROS[t], 'creatividad', t);
  for (const t of ['#emusk', '#jhuang', '#jlasseter', '#jive', '#rreynolds', '#mmurati', '#cbonomi']) assert.equal(E.EXPERTISE_CONSEJEROS[t], 'tecnología', t);
  assert.equal(E.EXPERTISE_CONSEJEROS['#cratti'], undefined);
  let g = E.guardarExpertise({}, 'sjobs', 'producto y diseño');
  assert.deepEqual(g, { '#sjobs': 'producto y diseño' });
  assert.equal(E.expertiseDe('#sjobs', g), 'producto y diseño');
  assert.equal(E.expertiseDe('emusk', g), 'tecnología');
  g = E.guardarExpertise(g, '#sjobs', 'creatividad');
  assert.deepEqual(g, {}, 'igual que el de serie: se borra lo editado');
  assert.deepEqual(E.guardarExpertise({ '#cratti': 'x', '#emusk': 'cohetes' }, 'hackeo', 'y'), { '#emusk': 'cohetes' });
  const f = U.filasTabla({ expertise: { '#emusk': 'cohetes' } });
  assert.equal(f.find((x) => x.persona === 'Elon Musk').expertise, 'cohetes');
  assert.equal(f.find((x) => x.persona === 'Walt Disney').expertise, 'creatividad');
  assert.equal(U.ordenarTabla(f, 'Expertise', 1)[0].expertise, 'cohetes');
  // anchos guardados antes de Expertise (lista de 7) se recolocan por nombre
  const w = U.leerColumnas([50, 120, 70, 80, 90, 60, 100]);
  assert.equal(w.length, 8); assert.equal(w[3], U.COLUMNAS_TABLA[3][1]); assert.equal(w[4], 80);
  // en el Win95: doble clic en la celda Expertise o F2 la editan
  assert.match(html, /if\(e\.target\.closest\('\.vt-exp'\)\)\{ vtEditarExpertise\(f\.persona\); return; \}/);
  assert.match(html, /e\.key==='F2'&&VT\.sel/);
});

test('zona inferior como hoja de cálculo: mismas cabeceras, cuadrícula, columnas redimensionables y ordenables', () => {
  assert.deepEqual(U.COLUMNAS_INFERIOR_CONSEJO.map((c) => c[0]), ['Ventilador', 'Previo', 'Retrato', 'Consejero', 'Cargo', 'Expertise', 'Estado']);
  assert.deepEqual(U.COLUMNAS_INFERIOR_ENTRENO.map((c) => c[0]), ['Ventilador', 'Previo', 'Retrato', 'Consejero', 'Cargo', 'Expertise', 'Contenido']);
  const f = U.filasInferiorConsejo(U.MAQUINAS[1], { destino: { clave: '05', n: 2 }, eleccion: { '05': { '3': 'Steve Jobs' } } });
  assert.equal(f.length, 7);
  assert.equal(f[1].estado, 'marcado'); assert.equal(f[2].estado, 'cambiado'); assert.equal(f[0].estado, 'de serie');
  assert.equal(f[6].persona, 'Carlo Bonomi');
  const e = U.filasInferiorEntreno([
    { n: 1, principal: true, img: '/x.png' }, { n: 2, txt: 'Short de cohetes', tipo: 'video' }, { n: 3, vacio: true, txt: 'sin contenidos' },
  ], { persona: 'Elon Musk', rol: 'CEO', hashtag: 'emusk' });
  assert.equal(e[0].persona, 'Elon Musk'); assert.equal(e[0].expertise, 'tecnología');
  assert.equal(e[1].contenido, 'Short de cohetes'); assert.equal(e[1].persona, '');
  assert.deepEqual(U.ordenarInferior(f, 'Consejero', 1).map((x) => x.persona).slice(0, 2), ['Carlo Bonomi', 'Elon Musk']);
  assert.deepEqual(U.ordenarInferior(f, 'Ventilador', -1).map((x) => x.n), [7, 6, 5, 4, 3, 2, 1]);
  assert.match(html, /function viCablear\(\)/);
  assert.match(html, /viCabecera\('consejo'\)/);
  assert.match(html, /viCabecera\('entreno'\)/);
  assert.match(html, /#ventdemo \.vd-grid \.lvr>div,#ventdemo \.vd-tabla \.lvr>div\{box-sizing:border-box;border-right:1px solid #d4d4d4/);
});

test('previo en vivo a la derecha del número de ventilador, como en el gemelo digital (Carlos, 16-dic-2026)', () => {
  // URL de la miniatura que el puente sube al gemelo de cada máquina; t rompe la caché al refrescar.
  assert.equal(U.previoVentilador('05', 1, 1797420000000), 'https://www.admira.store/supercomputer/pc-cocina/api/miniatura/1.jpg?t=1797420000000');
  assert.equal(U.previoVentilador('01', 7), 'https://www.admira.store/supercomputer/api/miniatura/7.jpg');
  assert.equal(U.previoVentilador('09', 1), null, 'máquina desconocida');
  assert.equal(U.previoVentilador('01', 0), null); assert.equal(U.previoVentilador('01', 8), null); assert.equal(U.previoVentilador(null, 1), null);
  assert.equal(U.PREVIO_CADA_MS, 3000);
  // Los anchos guardados antes del Previo se recolocan por nombre; el Previo coge su ancho de serie.
  assert.deepEqual(U.leerColumnasInferior([80, 60, 120, 70, 90, 100], 'consejo'), [80, 44, 60, 120, 70, 90, 100]);
  assert.deepEqual(U.leerColumnasInferior([80, 60, 120, 70, 90, 300], 'entreno'), [80, 44, 60, 120, 70, 90, 300]);
  assert.deepEqual(U.leerColumnasInferior(null, 'entreno'), U.COLUMNAS_INFERIOR_ENTRENO.map((c) => c[1]));
  const f = U.filasInferiorConsejo(U.MAQUINAS[0]);
  assert.deepEqual(U.ordenarInferior(f, 'Previo', -1).map((x) => x.n), [7, 6, 5, 4, 3, 2, 1], 'el Previo ordena como el ventilador');
  // La página: segunda celda de las dos hojas (Consejo por máquina y Entreno), crossorigin y refresco cada 3 s a la vista.
  assert.match(html, /\[String\(f\.n\),viPrevio\(m\.clave,f\.n\),viRetrato\(/);
  assert.match(html, /var celdas=\[String\(f\.n\),viPrevio\(UE\.maquinaClave,f\.n\),ret,/);
  assert.match(html, /<img class="vi-prev" crossorigin="anonymous"/);
  assert.match(html, /setInterval\(viPreviosRefrescar,3000\)/);
  assert.match(html, /document\.hidden\|\|w\.style\.display==='none'/);
  assert.match(html, /\.vi-prev\.vi-prev-off\{visibility:hidden\}/);
  assert.match(html, /#viPrevGrande\{position:fixed;display:none;width:144px;height:144px;border-radius:50%/, 'en grande al pasar el ratón');
  assert.match(html, /VI\.grande\.src=t\.src/);
});
