import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { crearMediaCache, urlCanonica, formatearTamano } from './win95-media-cache-lib.mjs';

function crearMockCacheStorage(backing = new Map()) {
  return {
    backing,
    async open() {
      return {
        async match(req) {
          const u = typeof req === 'string' ? req : req.url;
          const rec = backing.get(u);
          if (!rec) return undefined;
          return new Response(rec.blob, { status: 200, headers: rec.headers });
        },
        async put(req, res) {
          const u = typeof req === 'string' ? req : req.url;
          const blob = await res.blob();
          backing.set(u, { blob, headers: new Headers(res.headers) });
        },
        async keys() {
          return [...backing.keys()].map((u) => ({ url: u }));
        },
        async delete(req) {
          const u = typeof req === 'string' ? req : req.url;
          return backing.delete(u);
        },
      };
    },
  };
}

function crearMockURL() {
  let seq = 0;
  const revocados = [];
  return {
    revocados,
    createObjectURL() { return 'blob:https://www.admira.live/mock-' + (++seq); },
    revokeObjectURL(u) { revocados.push(u); },
  };
}

function respuestaStreaming(chunks, contentType = 'video/mp4') {
  const total = chunks.reduce((s, c) => s + c.byteLength, 0);
  let idx = 0;
  return {
    ok: true,
    status: 200,
    headers: new Headers({ 'content-type': contentType, 'content-length': String(total) }),
    body: {
      getReader() {
        return {
          async read() {
            if (idx >= chunks.length) return { done: true, value: undefined };
            return { done: false, value: chunks[idx++] };
          },
        };
      },
    },
  };
}

test('primera reproducción descarga con progreso real a disco; segunda (incluso tras recarga) sirve desde disco con 0 fetch', async () => {
  const backing = new Map();
  const mockUrl = crearMockURL();
  let fetchCalls = 0;
  let persistCalls = 0;

  const fetchMock = async () => {
    fetchCalls++;
    return respuestaStreaming([new Uint8Array(600000), new Uint8Array(400000)], 'video/mp4');
  };

  // Instancia 1 (primera visita)
  const mc1 = crearMediaCache({
    caches: crearMockCacheStorage(backing),
    URL: mockUrl,
    storage: { persist: async () => { persistCalls++; return true; } },
    fetch: fetchMock,
  });

  const progresos = [];
  const u1 = 'https://stock.admira.store/stock/1/asset.mp4?v=100';
  const r1 = await mc1.obtenerMedia(u1, { tipo: 'video', onProgress: (p) => progresos.push(p) });

  assert.equal(r1.origen, 'descargado');
  assert.equal(r1.esBlob, true);
  assert.ok(r1.url.startsWith('blob:'));
  assert.equal(r1.bytes, 1000000);
  assert.equal(fetchCalls, 1);
  assert.equal(persistCalls, 1);
  assert.equal(progresos.length, 2);
  assert.equal(progresos[0].pct, 60);
  assert.equal(progresos[1].pct, 99);

  // Revocar Blob URL al cambiar de pieza no borra el archivo en disco
  mc1.revocarBlob(r1.url);
  assert.deepEqual(mockUrl.revocados, [r1.url]);
  assert.equal(backing.size, 1);

  // Instancia 2 (simula recarga completa de la página con el mismo disco Cache Storage)
  const mc2 = crearMediaCache({
    caches: crearMockCacheStorage(backing),
    URL: mockUrl,
    storage: { persist: async () => true },
    fetch: async () => { throw new Error('NO debería llamar a fetch cuando ya está en disco'); },
  });

  const r2 = await mc2.obtenerMedia(u1, { tipo: 'video' });
  assert.equal(r2.origen, 'disco');
  assert.equal(r2.esBlob, true);
  assert.ok(r2.url.startsWith('blob:'));
  assert.equal(r2.bytes, 1000000);
  assert.equal(fetchCalls, 1, '0 llamadas extra a fetch tras recarga');
});

test('predescarga en segundo plano guarda el resto de la playlist en disco y limpia versiones obsoletas (?v=)', async () => {
  const backing = new Map();
  const mockUrl = crearMockURL();
  const descargadas = [];

  const mc = crearMediaCache({
    caches: crearMockCacheStorage(backing),
    URL: mockUrl,
    storage: { persist: async () => true },
    fetch: async (url) => {
      descargadas.push(url);
      return respuestaStreaming([new Uint8Array(1024)], 'video/mp4');
    },
  });

  const items = [
    { tipo: 'interactive', url: 'https://www.ainimation.studio/xperiencias/kiosko-pedido/' },
    { tipo: 'video', url: 'https://stock.admira.store/stock/a/asset.mp4?v=1' },
    { tipo: 'image', url: 'https://stock.admira.store/stock/b/asset.png?v=2' },
  ];

  const estados = [];
  await mc.predescargarPlaylist(items, 0, { onEstado: (s) => estados.push(s) });

  assert.deepEqual(descargadas, [
    'https://stock.admira.store/stock/a/asset.mp4?v=1',
    'https://stock.admira.store/stock/b/asset.png?v=2',
  ]);
  const ultimo = estados[estados.length - 1];
  assert.equal(ultimo.enDisco, 2);
  assert.equal(ultimo.totalCacheables, 2);

  // Al llegar versión nueva (?v=99) del mismo asset, borra la versión vieja (?v=1)
  await mc.obtenerMedia('https://stock.admira.store/stock/a/asset.mp4?v=99', { tipo: 'video' });
  assert.equal(backing.has('https://stock.admira.store/stock/a/asset.mp4?v=1'), false);
  assert.equal(backing.has('https://stock.admira.store/stock/a/asset.mp4?v=99'), true);
});

test('fallo de CORS hace fallback limpio a URL directa y QuotaExceededError purga entradas antiguas LRU', async () => {
  const mockUrl = crearMockURL();

  // 1. Error CORS -> fallback limpio sin lanzar excepción
  const mcCors = crearMediaCache({
    caches: crearMockCacheStorage(new Map()),
    URL: mockUrl,
    storage: null,
    fetch: async () => { throw new TypeError('Failed to fetch (CORS)'); },
  });
  const rFallback = await mcCors.obtenerMedia('https://externo.test/video.mp4', { tipo: 'video' });
  assert.equal(rFallback.origen, 'red');
  assert.equal(rFallback.esBlob, false);
  assert.equal(rFallback.url, 'https://externo.test/video.mp4');

  // 2. QuotaExceededError -> purga entrada más antigua fuera de playlist activa y reintenta
  const backing = new Map();
  backing.set('https://stock.admira.store/vieja.mp4', {
    blob: new Blob([new Uint8Array(10)]),
    headers: new Headers({ 'x-admira-cached-at': '100' }),
  });
  let falloUnaVez = false;
  const baseCache = crearMockCacheStorage(backing);
  const cachesCuota = {
    async open() {
      const c = await baseCache.open();
      return {
        ...c,
        async put(req, res) {
          if (!falloUnaVez) {
            falloUnaVez = true;
            const e = new Error('Quota exceeded');
            e.name = 'QuotaExceededError';
            throw e;
          }
          return c.put(req, res);
        },
      };
    },
  };
  const mcCuota = crearMediaCache({
    caches: cachesCuota,
    URL: mockUrl,
    storage: null,
    fetch: async () => respuestaStreaming([new Uint8Array(50)], 'video/mp4'),
  });
  const rOk = await mcCuota.obtenerMedia('https://stock.admira.store/nueva.mp4', {
    tipo: 'video',
    urlsActivas: ['https://stock.admira.store/nueva.mp4'],
  });
  assert.equal(rOk.origen, 'descargado');
  assert.equal(backing.has('https://stock.admira.store/vieja.mp4'), false);
  assert.equal(backing.has('https://stock.admira.store/nueva.mp4'), true);
});

test('utilidades y cableado en windows95/index.html y _headers', () => {
  assert.equal(urlCanonica('https://stock.admira.store/a.mp4?v=1#frag'), 'https://stock.admira.store/a.mp4?v=1');
  assert.equal(formatearTamano(500 * 1024), '500 KB');
  assert.equal(formatearTamano(3.2 * 1024 * 1024), '3,2 MB');
  const html = readFileSync(new URL('./windows95/index.html', import.meta.url), 'utf8');
  const hdr = readFileSync(new URL('./_headers', import.meta.url), 'utf8');
  assert.match(html, /win95-media-cache-lib.mjs/);
  assert.ok(hdr.includes('/win95-media-cache-lib.mjs'));
});
