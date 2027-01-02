import test from 'node:test';
import assert from 'node:assert/strict';
import { rangosDeUnidades, crearDescargasPorUnidades, claveUnidad } from './win95-winamp-unidades.mjs';
import { crearMediaCache } from './win95-media-cache-lib.mjs';

const canciones = Array.from({ length: 30 }, (_, k) => ({ inicioSeg: k * 266, finSeg: (k + 1) * 266 }));

test('rangos contiguos que cubren todo el archivo', () => {
  const r = rangosDeUnidades(canciones, 30 * 266, 1000003);
  assert.equal(r.length, 30);
  assert.equal(r[0].inicio, 0);
  assert.equal(r[29].fin, 1000002);
  for (let k = 1; k < 30; k++) assert.equal(r[k].inicio, r[k - 1].fin + 1);
});

function servidor(datos, conRangos, registro) {
  return async (url, init = {}) => {
    const range = init.headers && init.headers.Range;
    registro.push(range || 'completo');
    if (range && conRangos) {
      const m = /bytes=(\d+)-(\d+)/.exec(range);
      const a = Number(m[1]), b = Math.min(Number(m[2]), datos.length - 1);
      const trozo = datos.subarray(a, b + 1);
      return new Response(trozo, { status: 206, headers: { 'content-type': 'audio/mpeg', 'content-range': 'bytes ' + a + '-' + b + '/' + datos.length, 'content-length': String(trozo.length) } });
    }
    return new Response(datos, { status: 200, headers: { 'content-type': 'audio/mpeg', 'content-length': String(datos.length) } });
  };
}

function cachesFalsas() {
  const stores = new Map();
  return {
    async open(name) {
      if (!stores.has(name)) stores.set(name, new Map());
      const m = stores.get(name);
      return {
        async match(req) { const u = typeof req === 'string' ? req : req.url; const b = m.get(u); return b ? new Response(b) : undefined; },
        async put(req, res) { m.set(typeof req === 'string' ? req : req.url, await res.arrayBuffer()); },
        async keys() { return [...m.keys()].map((url) => ({ url })); },
        async delete(req) { return m.delete(typeof req === 'string' ? req : req.url); },
      };
    },
  };
}

for (const conRangos of [true, false]) {
  test('descarga por unidades ' + (conRangos ? 'con Range' : 'sin Range (streaming)') + ' y junta el archivo exacto', async () => {
    const datos = new Uint8Array(300000).map((_, i) => i % 251);
    const registro = [];
    const caches = cachesFalsas();
    let n = 0;
    const cache = crearMediaCache({ caches, storage: null, localStorage: null, URL: { createObjectURL: () => 'blob:x' + (++n), revokeObjectURL() {} }, fetch: servidor(datos, conRangos, registro) });
    const U = crearDescargasPorUnidades({ fetch: servidor(datos, conRangos, registro), caches });
    const url = 'https://www.admira.live/api/win95/audio?u=https%3A%2F%2Fcdn.admira.store%2F80s.mp3';
    const vistos = [];
    U.alCambiar(() => { const u = U.unidadesDe(url); if (u) vistos.push(u.map((x) => x.estado[0] + x.pct).join(',')); });
    const r = await U.descargar(cache, url, canciones, 30 * 266);
    assert.equal(r.completa, true, r.error);
    assert.equal(r.modo, conRangos ? 'rangos' : 'streaming');
    const guardado = await cache.leerDeDisco(url);
    assert.ok(guardado, 'archivo completo guardado en la caché del Winamp');
    assert.ok(await cache.estaEnDisco(url));
    const fin = U.unidadesDe(url);
    assert.equal(fin.length, 30);
    assert.ok(fin.every((u) => u.estado === 'descargada' && u.pct === 100));
    if (conRangos) {
      const rangos = registro.filter((x) => x !== 'bytes=0-0' && x !== 'completo');
      assert.equal(rangos.length, 30, 'una petición Range por unidad');
    }
    assert.ok(vistos.length >= (conRangos ? 5 : 2), "hubo avisos de progreso");
    // contenido idéntico
    const blob = r.blob;
    const out = new Uint8Array(await blob.arrayBuffer());
    assert.equal(out.length, datos.length);
    assert.ok(out.every((v, i) => v === datos[i]));
  });
}
