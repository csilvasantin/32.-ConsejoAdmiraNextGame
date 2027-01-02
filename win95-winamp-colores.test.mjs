import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { crearMediaCache } from './win95-media-cache-lib.mjs';
import { crearEstadosDescarga, estadosDescarga, resolverPista, descargarLista, urlDescargaPista } from './win95-winamp-offline.mjs?v=20270102-colores';

const O = 'https://www.admira.live';
const BLANCO = '#ffffff', ROJO = '#ff4d4d', VERDE = '#00ff00';

function preparar(control = {}) {
  const backing = new Map();
  let red = 0;
  const caches = {
    async open() {
      return {
        async match(req) {
          const u = typeof req === 'string' ? req : req.url;
          const b = backing.get(u);
          return b ? new Response(b, { headers: { 'content-type': 'audio/mpeg' } }) : undefined;
        },
        async put(req, res) { backing.set(typeof req === 'string' ? req : req.url, await res.arrayBuffer()); },
        async keys() { return [...backing.keys()].map((url) => ({ url })); },
        async delete(req) { return backing.delete(typeof req === 'string' ? req : req.url); },
      };
    },
  };
  let n = 0;
  const cache = crearMediaCache({
    caches, storage: null, localStorage: null,
    URL: { createObjectURL: () => 'blob:' + O + '/' + (++n), revokeObjectURL() {} },
    fetch: async (url) => {
      red++;
      if (control.esperar) await control.esperar;
      if (control.fallar && control.fallar(url)) return new Response('error', { status: 500 });
      if (control.lanzar) throw new Error('sin red');
      return new Response(new Uint8Array([1, 2, 3, 4]), { headers: { 'content-type': 'audio/mpeg' } });
    },
  });
  return { cache, backing, red: () => red };
}
const pista = (i) => ({ src: 'https://stock.admira.store/c/' + i + '.mp3', title: 'Canción ' + i });
const tic = async () => { for (let i = 0; i < 20; i++) await new Promise((r) => setImmediate(r)); };

test('colores al reproducir: blanco → rojo mientras descarga → verde al guardar; sin volver a descargar', async () => {
  let liberar;
  const control = { esperar: new Promise((r) => { liberar = r; }) };
  const p = preparar(control);
  const e = crearEstadosDescarga();
  const t = pista(1);
  const cambios = [];
  e.alCambiar((_, s) => cambios.push(s));
  assert.equal(e.colorDe(t, O), BLANCO);
  await e.comprobar(p.cache, [t], O);
  assert.equal(e.colorDe(t, O), BLANCO);
  assert.equal(p.red(), 0);

  const jugando = resolverPista(p.cache, t, { tracks: [t], origen: O, nav: { onLine: true }, estados: e });
  await tic();
  assert.equal(e.estadoDe(t, O), 'descargando');
  assert.equal(e.colorDe(t, O), ROJO);
  await e.comprobar(p.cache, [t], O); // consultar no quita el rojo
  assert.equal(e.colorDe(t, O), ROJO);
  liberar();
  await jugando;
  assert.equal(e.colorDe(t, O), VERDE);
  assert.deepEqual(cambios, ['descargando', 'descargada']);

  const nueva = crearEstadosDescarga(); // como al volver a abrir Win95
  await nueva.comprobar(p.cache, [t, pista(2)], O);
  assert.equal(nueva.colorDe(t, O), VERDE);
  assert.equal(nueva.colorDe(pista(2), O), BLANCO);
  await resolverPista(p.cache, t, { tracks: [t], origen: O, estados: nueva });
  assert.equal(p.red(), 1);
});

test('colores en «Descargar para sin conexión»: una en rojo cada vez, las guardadas en verde y un fallo vuelve a blanco', async () => {
  const e = crearEstadosDescarga();
  const control = {};
  const tracks = [pista(11), pista(12), pista(13)];
  const falla = urlDescargaPista(tracks[1].src, O);
  control.fallar = (u) => u === falla;
  const p = preparar(control);
  const fotos = [];
  e.alCambiar(() => fotos.push(tracks.map((t) => e.colorDe(t, O))));
  await descargarLista(p.cache, tracks.slice(0, 1), { origen: O, estados: e });
  assert.deepEqual(tracks.map((t) => e.colorDe(t, O)), [VERDE, BLANCO, BLANCO]);
  fotos.length = 0;
  const r = await descargarLista(p.cache, tracks, { origen: O, estados: e });
  assert.deepEqual(fotos, [
    [VERDE, ROJO, BLANCO],
    [VERDE, BLANCO, BLANCO],
    [VERDE, BLANCO, ROJO],
    [VERDE, BLANCO, VERDE],
  ]);
  assert.equal(r.fallidas, 1);
  assert.equal(p.red(), 3);
});

test('si falla la descarga al reproducir, vuelve a blanco; si se borra del disco, también', async () => {
  const control = { lanzar: true };
  const p = preparar(control);
  const t = pista(21);
  const cambios = [];
  const quitar = estadosDescarga.alCambiar((_, s) => cambios.push(s));
  try {
    await resolverPista(p.cache, t, { tracks: [t], origen: O, nav: { onLine: true } });
    assert.deepEqual(cambios, ['descargando', 'pendiente']);
    assert.equal(estadosDescarga.colorDe(t, O), BLANCO);
    control.lanzar = false;
    await resolverPista(p.cache, t, { tracks: [t], origen: O, nav: { onLine: true } });
    assert.equal(estadosDescarga.colorDe(t, O), VERDE);
    p.backing.clear();
    await estadosDescarga.comprobar(p.cache, [t], O);
    assert.equal(estadosDescarga.colorDe(t, O), BLANCO);
  } finally { quitar(); }
});

test('las filas de Winamp y sus estilos muestran blanco, rojo y verde, también en la fila seleccionada', () => {
  const js = readFileSync(new URL('./windows95/apps/winamp.js', import.meta.url), 'utf8');
  const css = readFileSync(new URL('./windows95/apps/winamp.css', import.meta.url), 'utf8');
  const a = js.indexOf('function ampPaintPlaylistRows(){');
  const b = js.indexOf('/* Solo consulta el disco', a);
  assert.ok(a >= 0 && b > a);
  const tracks = [pista(31), pista(32), pista(33)];
  const estados = ['pendiente', 'descargando', 'descargada'];
  const filas = tracks.map(() => {
    const attrs = new Map();
    return { attrs, classList: { toggle() {} }, getAttribute: (k) => attrs.get(k) ?? null, setAttribute: (k, v) => attrs.set(k, v) };
  });
  const ctx = {
    qs: () => ({}), qsa: () => filas, PL: { cur: 0, sel: 1 }, CONFIG: { tracks },
    ampOfflineLib: () => ({ estadosDescarga: { estadoDe: (t) => estados[tracks.indexOf(t)] } }),
  };
  vm.createContext(ctx);
  vm.runInContext(js.slice(a, b) + '\nampPaintPlaylistRows();', ctx);
  assert.deepEqual(filas.map((f) => f.attrs.get('data-dl')), estados);
  estados[1] = 'descargada';
  estados[2] = 'pendiente';
  vm.runInContext('ampPaintPlaylistRows();', ctx);
  assert.deepEqual(filas.map((f) => f.attrs.get('data-dl')), ['pendiente', 'descargada', 'pendiente']);

  assert.match(css, /#plist \.prow\[data-dl="pendiente"\][^\n]*\{color:#ffffff\}/);
  assert.match(css, /#plist \.prow\[data-dl="descargando"\][^\n]*\{color:#ff4d4d\}/);
  assert.match(css, /#plist \.prow\[data-dl="descargada"\][^\n]*\{color:#00ff00\}/);
  assert.match(css, /#plist \.prow\.sel\[data-dl\][^\n]*background:#00007a/);
  assert.match(css, /#plist \.prow\.sel\[data-dl="descargando"\][^\n]*\{color:#ffaaaa\}/);
});
