import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { crearMediaCache, esTipoCacheable } from './win95-media-cache-lib.mjs';
import {
  urlDescargaPista, resolverPista, descargarLista, siguienteGuardada, guardarListaLocal, leerListaLocal,
  listaConRespaldo, textoEstadoDescarga, guardarEscritorioSinConexion,
} from './win95-winamp-offline.mjs';
import { decidir, sePuedeGuardar } from './win95-offline-sw-lib.mjs';

const O = 'https://www.admira.live';

function almacenMemoria() {
  const m = new Map();
  return {
    m, tipo: 'mem',
    async has(u) { return m.has(u); },
    async get(u) { const r = m.get(u); return r ? { blob: r.blob, contentType: r.ct, bytes: r.blob.size } : null; },
    async put(u, blob, ct) { m.set(u, { blob, ct, at: Date.now() + m.size }); },
    async keysWithMeta() { return [...m.entries()].map(([url, r]) => ({ url, at: r.at, bytes: r.blob.size })); },
    async del(u) { m.delete(u); },
  };
}
function blobUrlApi() { let n = 0; return { createObjectURL: () => 'blob:' + O + '/' + (++n), revokeObjectURL() {} }; }
function fetchAudio(contador, tipo = 'audio/mpeg', bytes = 2048) {
  return async (url, opts) => {
    contador.n++; contador.opts = opts; contador.urls.push(url);
    const body = new Uint8Array(bytes);
    return new Response(body, { status: 200, headers: { 'content-type': tipo, 'content-length': String(bytes) } });
  };
}

test('el audio es un tipo que se guarda en disco', () => {
  assert.equal(esTipoCacheable('audio'), true);
  assert.equal(esTipoCacheable('video'), true);
  assert.equal(esTipoCacheable('html'), false);
});

test('la canción se descarga por el proxy propio y se guarda con esa clave', () => {
  assert.equal(urlDescargaPista('https://stock.admira.store/c/1.mp3', O), O + '/api/win95/audio?u=' + encodeURIComponent('https://stock.admira.store/c/1.mp3'));
  assert.equal(urlDescargaPista('/windows95/media/deus-voz-frase.mp3', O), O + '/windows95/media/deus-voz-frase.mp3');
  assert.equal(urlDescargaPista('blob:abc', O), '');
  assert.equal(urlDescargaPista('https://example.com/a.mp3', O), '');
});

test('una canción se descarga una sola vez y después suena desde el disco, también sin conexión', async () => {
  const store = almacenMemoria();
  const contador = { n: 0, urls: [] };
  const cache = crearMediaCache({ store, fetch: fetchAudio(contador), URL: blobUrlApi() });
  const t = { src: 'https://stock.admira.store/c/1.mp3', title: 'Uno' };
  const progresos = [];
  const r1 = await resolverPista(cache, t, { tracks: [t], origen: O, nav: { onLine: true }, onProgress: (p) => progresos.push(p.pct) });
  assert.equal(r1.accion, 'descargado');
  assert.ok(r1.url.startsWith('blob:'));
  assert.equal(contador.n, 1);
  assert.equal(contador.opts.credentials, 'same-origin');
  assert.ok(progresos.length >= 1);
  const r2 = await resolverPista(cache, t, { tracks: [t], origen: O, nav: { onLine: true } });
  assert.equal(r2.accion, 'disco');
  const r3 = await resolverPista(cache, t, { tracks: [t], origen: O, nav: { onLine: false } });
  assert.equal(r3.accion, 'disco');
  assert.equal(contador.n, 1);
});

test('sin conexión, una canción no guardada se salta sin pedir red', async () => {
  const cache = crearMediaCache({ store: almacenMemoria(), fetch: async () => { throw new Error('sin red'); }, URL: blobUrlApi() });
  const tracks = [{ src: 'https://stock.admira.store/a.mp3' }, { src: 'https://stock.admira.store/b.mp3' }];
  const r = await resolverPista(cache, tracks[0], { tracks, origen: O, nav: { onLine: false } });
  assert.equal(r.accion, 'saltar');
  assert.equal(await siguienteGuardada(cache, tracks, 0, 1, O), -1);
});

test('«Descargar para sin conexión» guarda la lista y no vuelve a descargar lo guardado', async () => {
  const store = almacenMemoria();
  const contador = { n: 0, urls: [] };
  const cache = crearMediaCache({ store, fetch: fetchAudio(contador), URL: blobUrlApi() });
  const tracks = [1, 2, 3].map((i) => ({ src: 'https://stock.admira.store/c/' + i + '.mp3', title: 'T' + i }));
  const estados = [];
  const r = await descargarLista(cache, tracks, { origen: O, onEstado: (e) => estados.push({ ...e }) });
  assert.equal(r.total, 3);
  assert.equal(r.enDisco, 3);
  assert.equal(r.terminado, true);
  assert.equal(contador.n, 3);
  assert.match(textoEstadoDescarga(r), /LISTA GUARDADA: 3\/3/);
  const r2 = await descargarLista(cache, tracks, { origen: O });
  assert.equal(r2.enDisco, 3);
  assert.equal(contador.n, 3);
  assert.equal(await siguienteGuardada(cache, tracks, 2, 1, O), 0);
});

test('el límite de tamaño nunca borra la lista actual del Winamp', async () => {
  const store = almacenMemoria();
  const contador = { n: 0, urls: [] };
  const cache = crearMediaCache({ store, fetch: fetchAudio(contador, 'audio/mpeg', 4096), URL: blobUrlApi(), maxBytes: 1024 * 1024 });
  // Llena con piezas antiguas que no son de la lista
  for (let i = 0; i < 3; i++) await store.put(O + '/viejo' + i + '.mp4', new Blob([new Uint8Array(10)]));
  const tracks = [1, 2].map((i) => ({ src: 'https://stock.admira.store/l/' + i + '.mp3' }));
  await descargarLista(cache, tracks, { origen: O });
  // Otra instancia (como tras recargar) con el mismo almacenamiento del navegador
  const kv = (() => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }; })();
  kv.setItem('admira.media.fijas.v1', JSON.stringify(tracks.map((t) => urlDescargaPista(t.src, O))));
  const pequeno = crearMediaCache({ store, fetch: fetchAudio(contador, 'video/mp4', 3 * 1024 * 1024), URL: blobUrlApi(), maxBytes: 1024 * 1024, localStorage: kv });
  await pequeno.obtenerMedia(O + '/nuevo-video.mp4', { tipo: 'video' });
  for (const t of tracks) assert.equal(await store.has(urlDescargaPista(t.src, O)), true);
});

test('una respuesta de acceso (HTML) no se guarda como canción', async () => {
  const store = almacenMemoria();
  const cache = crearMediaCache({ store, fetch: async () => new Response('<html>login</html>', { status: 200, headers: { 'content-type': 'text/html' } }), URL: blobUrlApi() });
  const t = { src: 'https://stock.admira.store/c/9.mp3' };
  const r = await resolverPista(cache, t, { tracks: [t], origen: O, nav: { onLine: true } });
  assert.equal(r.accion, 'directo');
  assert.equal(store.m.size, 0);
});

test('la lista se recuerda y se recupera sin conexión', () => {
  const mem = new Map();
  const st = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) };
  const tracks = [{ src: 'https://stock.admira.store/a.mp3', title: 'A', artist: 'X' }, { src: 'blob:local', title: 'L' }];
  assert.equal(guardarListaLocal(tracks, st), 1);
  const g = leerListaLocal(st);
  assert.equal(g.length, 1);
  assert.equal(g[0].title, 'A');
  assert.equal(listaConRespaldo([], g).desdeGuardada, true);
  assert.equal(listaConRespaldo([{ src: 'x' }], g).desdeGuardada, false);
});

test('reglas del trabajador sin conexión: nada de acceso, API ni escrituras', () => {
  const d = (url, extra = {}) => decidir({ method: 'GET', url: O + url, ...extra }, O);
  assert.equal(d('/windows95/', { mode: 'navigate' }), 'pagina');
  assert.equal(d('/windows95/index.html', { mode: 'navigate' }), 'pagina');
  assert.equal(d('/windows95/apps/winamp.js'), 'fichero');
  assert.equal(d('/win95-media-cache-lib.mjs?v=1'), 'fichero');
  assert.equal(d('/auth-gate.js'), 'fichero');
  assert.equal(d('/api/win95/emision?lista=winamp'), 'red');
  assert.equal(d('/api/win95/audio?u=x'), 'red');
  assert.equal(d('/puerta/estado'), 'red');
  assert.equal(d('/auth/callback'), 'red');
  assert.equal(d('/cdn-cgi/access/login'), 'red');
  assert.equal(d('/windows95/sw.js'), 'red');
  assert.equal(d('/control/', { mode: 'navigate' }), 'red');
  assert.equal(decidir({ method: 'POST', url: O + '/windows95/apps/winamp.js' }, O), 'red');
  assert.equal(decidir({ method: 'GET', url: 'https://accounts.google.com/gsi/client' }, O), 'red');
});

test('solo se guardan respuestas correctas del escritorio', () => {
  const html = new Response('<html id="plw">', { status: 200, headers: { 'content-type': 'text/html' } });
  assert.equal(sePuedeGuardar(html, 'pagina'), true);
  assert.equal(sePuedeGuardar(html, 'fichero'), false);
  assert.equal(sePuedeGuardar(new Response('x', { status: 401, headers: { 'content-type': 'text/html' } }), 'pagina'), false);
  assert.equal(sePuedeGuardar(new Response('x', { status: 200, headers: { 'content-type': 'text/javascript' } }), 'fichero'), true);
});

test('cableado: Winamp, escritorio, trabajador y acceso sin conexión', () => {
  const amp = readFileSync(new URL('./windows95/apps/winamp.js', import.meta.url), 'utf8');
  assert.match(amp, /DESCARGAR PARA SIN CONEXIÓN/);
  assert.match(amp, /ampPlayDesdeDisco\(t,i\)/);
  assert.match(amp, /leerListaLocal/);
  const html = readFileSync(new URL('./windows95/index.html', import.meta.url), 'utf8');
  assert.match(html, /win95-winamp-offline\.mjs/);
  assert.match(html, /arrancarSinConexion/);
  const sw = readFileSync(new URL('./windows95/sw.js', import.meta.url), 'utf8');
  assert.match(sw, /win95-offline-sw-lib\.mjs/);
  const gate = readFileSync(new URL('./auth-gate.js', import.meta.url), 'utf8');
  assert.match(gate, /esWin95SinConexion/);
  assert.equal(typeof guardarEscritorioSinConexion, 'function');
});
