import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as api from './functions/api/win95/emision.js';
import { emitir as emitirPuerta, COOKIE as COOKIE_PUERTA } from './functions/_puerta.js';
import { ideasEnOrden, altaDePieza, ordenPieza, TAG_IDEA } from './win95-emision-lib.mjs';
import {
  ordenarIdeas, siguienteIdea, reubicar, leyendaIdea, tituloIdea, crearReproductorIdeas, IDEA_URL, IDEA_VACIO,
} from './assets/mac-idea.js';
import * as macHoy from './assets/mac-hoy.js';

const root = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(root, 'index.html'), 'utf8');
const src = readFileSync(join(root, 'assets/mac-hoy.js'), 'utf8');

const v = (id, num, extra = {}) => ({ id, num, tipo: 'video', titulo: 'Idea ' + num, url: 'https://api.admira.store/stock/asset/' + id, ...extra });

test('Mac1984 #idea · ordenarIdeas: solo vídeo, de la más nueva a la más antigua, sin repetidos', () => {
  const lista = ordenarIdeas([
    v('1797000000001-aaaaaa', 2370),
    v('1797103739981-u4t2gi', 2382),
    { id: 'img', num: 2383, tipo: 'image', url: 'https://api.admira.store/stock/asset/img' },
    { id: 'aud', num: 2384, tipo: 'audio', url: 'https://api.admira.store/stock/asset/aud' },
    v('1797095011983-zqskuj', 2379),
    v('1797095011983-zqskuj', 2379),                       // repetido
    v('http-malo', 2390, { url: 'http://inseguro.example/x.mp4' }),
    v('1797076788582-3538ha', 2378),
  ]);
  assert.deepEqual(lista.map((p) => p.num), [2382, 2379, 2378, 2370]);
  assert.ok(lista.every((p) => p.tipo === 'video'), 'solo vídeos: ni imágenes ni audio');
  assert.equal(lista[0].id, '1797103739981-u4t2gi', 'la primera es la última idea');
});

test('Mac1984 #idea · sin número de Stock manda la marca de tiempo del id; el empate lo rompe el id más nuevo', () => {
  const lista = ordenarIdeas([v('1797000000000-aaaaaa', undefined), v('1797100000000-bbbbbb', undefined), v('1796900000000-cccccc', undefined)]);
  assert.deepEqual(lista.map((p) => p.id.slice(0, 13)), ['1797100000000', '1797000000000', '1796900000000']);
  assert.deepEqual(ordenarIdeas(null), []);
  assert.deepEqual(ordenarIdeas([null, 3, 'x']), []);
});

test('Mac1984 #idea · el bucle: de la última idea (la más antigua) se vuelve a la primera', () => {
  assert.equal(siguienteIdea(0, 4), 1);
  assert.equal(siguienteIdea(2, 4), 3);
  assert.equal(siguienteIdea(3, 4), 0, 'al acabar la más antigua vuelve a la más nueva');
  assert.equal(siguienteIdea(0, 1), 0, 'con una sola idea se repite');
  assert.equal(siguienteIdea(5, 0), 0, 'sin ideas no se mueve');
  // recorrido completo: nueva → … → antigua → nueva
  const n = 5; const vistos = []; let i = 0;
  for (let k = 0; k < n + 1; k++) { vistos.push(i); i = siguienteIdea(i, n); }
  assert.deepEqual(vistos, [0, 1, 2, 3, 4, 0]);
});

test('Mac1984 #idea · al refrescar, una idea nueva pasa a ser la primera; si no, se sigue donde estaba', () => {
  const vieja = ordenarIdeas([v('3-c', 30), v('2-b', 20), v('1-a', 10)]);
  const igual = ordenarIdeas([v('3-c', 30), v('2-b', 20), v('1-a', 10)]);
  const nueva = ordenarIdeas([v('4-d', 40), v('3-c', 30), v('2-b', 20), v('1-a', 10)]);
  assert.equal(reubicar(vieja, 2, igual), 2, 'misma cabeza: sigue en la idea que sonaba');
  assert.equal(reubicar(vieja, 2, nueva), 0, 'idea recién etiquetada: salta a ella');
  assert.equal(reubicar([], 0, nueva), 0, 'primera carga: la última idea');
  assert.equal(reubicar(vieja, 1, ordenarIdeas([v('3-c', 30), v('1-a', 10)])), 0, 'la que sonaba ya no está: vuelve al principio');
  assert.equal(reubicar(vieja, 1, []), 0);
});

test('Mac1984 #idea · leyenda: «ULTIMA IDEA» la primera, «IDEA k/n» las demás, título limpio y corto', () => {
  const p = v('x-1', 1, { titulo: 'Creator Riley… | Innovation Network https://lnkd.in/p/abc #ai #tech' });
  assert.match(leyendaIdea(p, 0, 162), /^ULTIMA IDEA · Creator Riley… \| Innovation Network$/);
  assert.match(leyendaIdea(p, 4, 162), /^IDEA 5\/162 · /);
  assert.ok(tituloIdea({ titulo: 'x'.repeat(200) }).length <= 38);
  assert.equal(tituloIdea({ titulo: 'https://lnkd.in/p/eE9yUtSu' }), 'https://lnkd.in/p/eE9yUtSu', 'si solo hay un enlace se enseña el enlace');
  assert.equal(tituloIdea(null), 'sin titulo');
  assert.equal(tituloIdea({ titulo: '#ai #aisafety #agenticai | Alvin Ali | 13 comments' }), 'Alvin Ali | 13 comments', 'sin hashtags ni barras sobrantes');
});

// ---- servidor: /api/win95/emision?lista=idea -------------------------------------------------------------------------
const FIRMA = 'z'.repeat(48);
async function pide(qs, fetchImpl, conSesion = true) {
  const puerta = await emitirPuerta(FIRMA, 'agente', 'woz');
  const headers = conSesion ? { Cookie: COOKIE_PUERTA + '=' + puerta.valor } : {};
  return api.onRequestGet({ request: new Request('https://www.admira.live/api/win95/emision' + qs, { headers }), env: { PUERTA_FIRMA: FIRMA }, fetch: fetchImpl });
}

test('GET /api/win95/emision?lista=idea: pide tag=idea a admira.tv, filtra a los #idea puestos a mano y entrega solo vídeos, de la última idea hacia atrás', async () => {
  const llamadas = [];
  const indice = [
    { id: 'img9', type: 'image', title: 'Foto', comment: '#idea', tags: ['good', 'idea'] },
    { id: '1797000000001-old', type: 'video', title: 'Vieja', comment: 'Vieja\n#idea', tags: ['good', 'idea', 'prioridad2'] },
    { id: '1797103739981-u4t2gi', type: 'video', title: 'Creator Riley… | Innovation Network', comment: 'Creator Riley…\n#analisisSentimiento #ideaSteve', tags: ['analisissentimiento', 'ideasteve', 'good', 'idea', 'prioridad2'] },
    { id: '1797170860915-serie', type: 'video', title: 'And this is… | Rinor Restelica', comment: 'And this is…', tags: ['good', 'idea', 'prioridad2'] },   // «idea» de SERIE: no cuenta
    { id: '1797170000000-extra', type: 'video', title: 'Con tag añadido', comment: '', tags: ['good', 'idea', 'prioridad2'] },
  ];
  for (let i = 0; i < 80; i++) indice.push({ id: '17960' + i + '-rel', type: 'video', title: 'Relleno ' + i, comment: 'Relleno', tags: ['good', 'idea', 'prioridad2'] });   // de serie
  const fake = async (url) => {
    llamadas.push(String(url));
    if (/stock\.admira\.store\/stock\/index\.json/.test(String(url))) return new Response(JSON.stringify({ items: indice }), { status: 200 });
    // admira.tv entrega mezclado y con más de 50 piezas: el endpoint no debe quedarse en las 50 primeras
    const piezas = [
      { id: 'img9', num: 2399, titulo: 'Foto', tipo: 'image', url: 'https://api.admira.store/stock/asset/img9' },
      { id: '1797000000001-old', num: 2300, titulo: 'Vieja', tipo: 'video', url: 'https://api.admira.store/stock/asset/1797000000001-old', miniatura: 'https://stock.admira.store/stock/old/poster.jpg' },
      { id: 'aud9', num: 2398, titulo: 'Canción', tipo: 'audio', url: 'https://api.admira.store/stock/asset/aud9' },
      { id: '1797103739981-u4t2gi', num: 2382, titulo: 'Creator Riley… | Innovation Network', tipo: 'video', url: 'https://api.admira.store/stock/asset/1797103739981-u4t2gi?v=1' },
      { id: '1797170860915-serie', num: 2400, titulo: 'And this is… | Rinor Restelica', tipo: 'video', url: 'https://api.admira.store/stock/asset/1797170860915-serie' },
      { id: '1797170000000-extra', num: 2390, titulo: 'Con tag añadido', tipo: 'video', url: 'https://api.admira.store/stock/asset/1797170000000-extra' },
      { id: 'ext', num: 2500, titulo: 'Externa', tipo: 'video', url: 'https://example.com/x.mp4' },
    ];
    for (let i = 0; i < 80; i++) piezas.push({ id: '17960' + i + '-rel', num: 1000 + i, titulo: 'Relleno ' + i, tipo: 'video', url: 'https://api.admira.store/stock/asset/rel' + i });
    return new Response(JSON.stringify({ ok: true, piezas, avisos: [] }), { status: 200 });
  };
  const kv = { get: async (k) => (k === 'win95:idea-tags:v1' ? JSON.stringify({ v: 1, piezas: { '1797170000000-extra': { tags: [{ tag: 'ideaWoz', en: 1, por: 'carlos' }] } }, orden: ['1797170000000-extra'], actualizado: 1 }) : null) };
  const puerta = await emitirPuerta(FIRMA, 'agente', 'woz');
  const r = await api.onRequestGet({ request: new Request('https://www.admira.live/api/win95/emision?lista=idea', { headers: { Cookie: COOKIE_PUERTA + '=' + puerta.valor } }), env: { PUERTA_FIRMA: FIRMA, CHAT_KV: kv }, fetch: fake });
  assert.equal(r.status, 200);
  const d = await r.json();
  assert.equal(d.lista, 'idea'); assert.equal(d.tag, 'idea'); assert.equal(d.criterio, 'idea-a-mano');
  const u = new URL(llamadas[0]);
  assert.equal(u.searchParams.get('tag'), 'idea');
  assert.equal(u.searchParams.get('screen'), 'virtual-win95');
  assert.equal(llamadas.length, 2, 'admira.tv + índice del Stock');
  assert.ok(d.playlist.every((p) => p.tipo === 'video' && p.tag === 'idea'), 'solo vídeos con #idea');
  assert.ok(!d.playlist.some((p) => ['img9', 'aud9', 'ext'].includes(p.id)), 'ni imagen, ni audio, ni hosts ajenos');
  assert.ok(!d.playlist.some((p) => p.id === '1797170860915-serie'), 'el vídeo nuevo con «idea» solo de serie NO aparece (ni como última idea)');
  assert.ok(!d.playlist.some((p) => /-rel$/.test(p.id)), 'ningún relleno de serie');
  assert.deepEqual(d.playlist.map((p) => p.id), ['1797170000000-extra', '1797103739981-u4t2gi', '1797000000001-old'], 'de la más nueva a la más antigua');
  assert.equal(d.playlist[1].alta, '2026-12-12T19:28:59.981Z');
  const nums = d.playlist.map((p) => p.orden);
  assert.deepEqual(nums, [...nums].sort((a, b) => b - a), 'orden descendente: de la más nueva a la más antigua');
  assert.equal(d.playlist.find((p) => p.id === '1797000000001-old').miniatura, 'https://stock.admira.store/stock/old/poster.jpg');
  assert.equal(d.total, 3);
  assert.equal(d.ideaDeSerie, 81, 'el nuevo de serie + 80 de relleno: se ocultan, no se borran');
  assert.equal(d.noVideo, 2, 'imagen y audio no cuentan como vídeo (el externo se descarta antes)');
});

test('GET /api/win95/emision?lista=idea: si el índice del Stock no contesta, 502 (nunca se cuelan las de serie) y sin piezas no hace falta índice', async () => {
  const piezas = [{ id: '1797170860915-serie', num: 2400, titulo: 'x', tipo: 'video', url: 'https://api.admira.store/stock/asset/x' }];
  const sinIndice = async (url) => (/index\.json/.test(String(url)) ? new Response('{}', { status: 503 }) : new Response(JSON.stringify({ ok: true, piezas, avisos: [] }), { status: 200 }));
  assert.equal((await pide('?lista=idea', sinIndice)).status, 502);
  const llamadas = [];
  const vacio = await (await pide('?lista=idea', async (u) => { llamadas.push(String(u)); return new Response(JSON.stringify({ ok: true, piezas: [], avisos: [] }), { status: 200 }); })).json();
  assert.equal(vacio.total, 0); assert.equal(llamadas.length, 1);
});

test('GET /api/win95/emision?lista=idea: sin sesión 401, admira.tv caído 502 y sin ideas total 0', async () => {
  const nada = async () => { throw new Error('no debería llamar a admira.tv'); };
  assert.equal((await pide('?lista=idea', nada, false)).status, 401);
  assert.equal((await pide('?lista=idea', async () => { throw new Error('caído'); })).status, 502);
  const vacio = await (await pide('?lista=idea', async () => new Response(JSON.stringify({ ok: true, piezas: [], avisos: [] }), { status: 200 }))).json();
  assert.equal(vacio.ok, true); assert.equal(vacio.total, 0); assert.deepEqual(vacio.playlist, []);
});

test('lib: ideasEnOrden / ordenPieza / altaDePieza', () => {
  assert.equal(TAG_IDEA, 'idea');
  assert.equal(ordenPieza({ num: 7 }), 7);
  assert.equal(ordenPieza({ id: '1797103739981-u4t2gi' }), 1797103739981);
  assert.equal(altaDePieza({ id: '1797103739981-u4t2gi' }), '2026-12-12T19:28:59.981Z');
  assert.equal(altaDePieza({ id: 'sin-marca' }), '');
  const o = ideasEnOrden([{ id: 'a', num: 1, tipo: 'video' }, { id: 'b', num: 3, tipo: 'video' }, { id: 'c', num: 2, tipo: 'image' }, { id: 'b', num: 3, tipo: 'video' }]);
  assert.deepEqual(o.map((p) => p.id), ['b', 'a']);
});

// ---- el reproductor sobre un DOM de mentira --------------------------------------------------------------------------
function dom() {
  const mk = () => {
    const attrs = new Map(); const ev = {};
    return {
      paused: true, muted: false, src: '', poster: '', currentTime: 0, played: 0,
      getAttribute: (k) => (attrs.has(k) ? attrs.get(k) : null), setAttribute: (k, val) => attrs.set(k, String(val)), removeAttribute: (k) => attrs.delete(k),
      getClientRects() { return [1]; }, offsetWidth: 512, load() {}, pause() { this.paused = true; }, play() { this.paused = false; this.played++; return Promise.resolve(); },
      addEventListener: (k, fn) => { ev[k] = fn; }, fire(k) { ev[k] && ev[k]({ target: this }); },
    };
  };
  const cap = { textContent: '' };
  const video = mk();
  const clases = new Set();
  const plano = { classList: { toggle: (c, on) => (on ? clases.add(c) : clases.delete(c)) }, setAttribute() {}, querySelector: (s) => (s === 'video' ? video : cap) };
  const doc = { hidden: false, querySelectorAll: () => [plano], addEventListener() {} };
  return { doc, video, cap, clases };
}
const resp = (playlist, status = 200) => async () => ({ ok: status === 200, status, json: async () => ({ ok: true, playlist }) });

test('reproductor #idea: arranca por la última idea, al acabar pasa a la anterior y tras la más antigua vuelve a la primera', async () => {
  const { doc, video, cap } = dom();
  const lista = [v('1797103739981-u4t2gi', 2382), v('1797095011983-zqskuj', 2379), v('1797076788582-3538ha', 2378)];
  const pedidas = [];
  const rep = crearReproductorIdeas({ document: doc, fetchImpl: async (u, o) => { pedidas.push(u); return resp(lista)(u, o); } });
  rep.arrancar();
  await rep.cargar();
  assert.equal(pedidas[0], IDEA_URL);
  assert.equal(video.muted, true, 'sin sonido: así el navegador deja arrancar solo');
  assert.equal(video.src, lista[0].url, 'suena primero la última idea');
  assert.equal(video.paused, false);
  assert.match(cap.textContent, /^ULTIMA IDEA · /);
  video.fire('ended');
  assert.equal(video.src, lista[1].url); assert.match(cap.textContent, /^IDEA 2\/3 · /);
  video.fire('ended');
  assert.equal(video.src, lista[2].url);
  video.fire('ended');
  assert.equal(video.src, lista[0].url, 'tras la más antigua, vuelta a la más nueva');
  assert.match(cap.textContent, /^ULTIMA IDEA · /);
});

test('reproductor #idea: al cerrar la vuelta relee el Stock y una idea recién etiquetada pasa a ser la primera', async () => {
  const { doc, video, cap } = dom();
  let lista = [v('3-c', 30), v('2-b', 20)];
  let pedidas = 0;
  const rep = crearReproductorIdeas({ document: doc, fetchImpl: async (u, o) => { pedidas++; return resp(lista)(u, o); } });
  rep.arrancar(); await rep.cargar();
  assert.equal(video.src, lista[0].url);
  lista = [v('4-d', 40), v('3-c', 30), v('2-b', 20)];      // alguien etiqueta una idea nueva mientras suena
  video.fire('ended');                                      // → 2-b (la más antigua)
  assert.equal(video.getAttribute('data-idea-id'), '2-b');
  video.fire('ended');                                      // fin de la vuelta → relee y vuelve a la cabeza
  await rep.cargar();
  assert.ok(pedidas >= 2);
  assert.equal(rep.lista[0].id, '4-d');
  assert.equal(video.getAttribute('data-idea-id'), '4-d', 'la idea nueva es lo primero que se ve');
  assert.match(cap.textContent, /^ULTIMA IDEA · Idea 40/);
});

test('reproductor #idea: sin ideas, cartel de «SIN IDEAS» y nada que reproducir; sin sesión lo dice', async () => {
  const a = dom();
  const rep = crearReproductorIdeas({ document: a.doc, fetchImpl: resp([]) });
  rep.arrancar(); await rep.cargar();
  assert.equal(a.cap.textContent, IDEA_VACIO);
  assert.ok(a.clases.has('vacia'));
  assert.equal(a.video.paused, true);
  const b = dom();
  const rep2 = crearReproductorIdeas({ document: b.doc, fetchImpl: resp([], 401) });
  rep2.arrancar(); await rep2.cargar();
  assert.match(b.cap.textContent, /INICIA SESION/);
  assert.equal(rep2.estado, 'sin-sesion');
});

test('reproductor #idea: un vídeo que no abre salta al siguiente y las pantallas ocultas no descargan nada', async () => {
  const { doc, video } = dom();
  const lista = [v('3-c', 30), v('2-b', 20)];
  const rep = crearReproductorIdeas({ document: doc, fetchImpl: resp(lista) });
  rep.arrancar(); await rep.cargar();
  video.getClientRects = () => [];                          // pantalla oculta (Mac de la mesa apagado)
  video.pause(); video.removeAttribute('data-idea-id'); video.src = '';
  rep.aplicar();
  assert.equal(video.src, '', 'oculta: ni src ni play');
  assert.equal(video.paused, true);
  video.getClientRects = () => [1];
  rep.aplicar();
  assert.equal(video.src, lista[0].url);
});

// ---- cableado en la página y en mac-hoy.js ---------------------------------------------------------------------------
test('Mac 1984: el modo de inicio es #idea y hay un plano de vídeo en la mesa, en la vista frontal y en la barra', () => {
  assert.equal(macHoy.MODO_INICIO, 'idea');
  assert.ok(macHoy.MODOS.includes('idea'));
  assert.equal((html.match(/class="mac-hoy-idea-plano[ "]/g) || []).length, 3, 'mesa + vista frontal + barra SCUMM');
  assert.equal((html.match(/class="mac-hoy-idea-video" muted playsinline/g) || []).length, 3, 'sin sonido');
  assert.match(html, /\.modo-idea \.mac-hoy-idea-plano \{ display: block; \}/);
  assert.match(html, /\.mac-hoy-lista-crt,\s*\n\s*\.mac-hoy-idea-plano-front,/, 'el plano frontal se proyecta con la matriz del tubo frontal');
  assert.match(html, /assets\/mac-hoy\.js\?v=20261213-idea-wip/);
  assert.match(src, /import \{ crearReproductorIdeas[,}][^\n]* from '\.\/mac-idea\.js/);
  assert.match(src, /let modo = MODO_INICIO/);
  assert.match(src, /startMosaic\(root, fetchImpl\);[\s\S]*crearReproductorIdeas\(/);
});

test('Mac 1984: apagar el Mac, soltar el Pong o quitar la captura vuelven a #idea (no al logo)', () => {
  assert.match(src, /remotePersona = null; modo = MODO_INICIO; detalleIdx = 0; paraPong\(\)/);
  assert.match(src, /if \(modo === 'pong'\) \{ modo = MODO_INICIO;/);
  assert.match(src, /if \(modo === 'remote'\) \{\s*modo = MODO_INICIO;/);
  // anillo de mandos: idea → fichas → mosaico → idea
  assert.match(src, /else if \(modo === 'logo'\) \{[\s\S]*?modo = MODO_INICIO;/);
  assert.match(src, /if \(detalleIdx >= n \|\| detalleIdx < 0\) \{ modo = 'logo'; detalleIdx = 0; \}/);
});

test('Mac 1984: la vista «conversación» de Previos también vuelve a la pantalla de inicio (#idea)', () => {
  const prev = readFileSync(join(root, 'council-preview.js'), 'utf8');
  assert.match(prev, /setModo\(mac\.MODO_INICIO\|\|'logo'\)/);
});
