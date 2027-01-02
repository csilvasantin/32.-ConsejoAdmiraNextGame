/**
 * Caché persistente en disco y pseudostreaming para el reproductor de Win95 (admira.live/windows95/).
 *
 * Objetivo (Carlos, 19-dic-2026): descargar cada vídeo o imagen una sola vez con progreso real
 * de bytes, guardarlo de forma persistente en el disco del navegador (Cache Storage API con
 * respaldo en IndexedDB y storage.persist()) y reproducirlo siempre desde disco local (blob: URL)
 * sin volver a descargarlo de Internet en los siguientes bucles ni tras recargar la página.
 */

export const CACHE_NAME = 'admira-player-media-v1';
export const IDB_NAME = 'admira-player-media-v1';
export const IDB_STORE = 'blobs';
export const MAX_ENTRADAS = 120;

/** Normaliza la URL manteniendo query de versión (?v=...) y quitando #hash. */
export function urlCanonica(raw, base) {
  const s = String(raw || '').trim();
  if (!s) return '';
  try {
    // Rutas propias (/api/win95/audio?u=…) se resuelven contra el origen de la página.
    const b = base || (typeof location !== 'undefined' && location.href ? location.href : 'https://www.admira.live/');
    const u = new URL(s, b);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return '';
    u.hash = '';
    return u.toString();
  } catch (_) {
    return '';
  }
}

/** Ruta sin query para detectar versiones obsoletas del mismo asset. */
export function baseSinQuery(raw) {
  const c = urlCanonica(raw);
  if (!c) return '';
  // El proxy de audio del Winamp lleva la canción en ?u=: cada canción es una pieza distinta, no una versión.
  try { if (new URL(c).pathname === '/api/win95/audio') return c; } catch (_) {}
  const i = c.indexOf('?');
  return i >= 0 ? c.slice(0, i) : c;
}

export const MAX_BYTES = 600 * 1024 * 1024;

/** Vídeos, imágenes y (2-ene-2027, Carlos: «pseudostreaming») el audio del Winamp se reproducen desde Blob URL; los interactivos HTML cargan subrecursos relativos por origen. */
export function esTipoCacheable(tipo) {
  return tipo === 'video' || tipo === 'image' || tipo === 'audio';
}

/** ¿Es una URL del mismo origen que la página? (el proxy de audio pide la sesión). */
function mismoOrigen(url) {
  try {
    const o = typeof location !== 'undefined' && location.origin ? location.origin : 'https://www.admira.live';
    return new URL(url, o).origin === o;
  } catch (_) {
    return false;
  }
}

export function formatearTamano(bytes) {
  const n = Number(bytes) || 0;
  if (n <= 0) return '0 KB';
  if (n < 1024 * 1024) return Math.max(1, Math.round(n / 1024)) + ' KB';
  return (n / (1024 * 1024)).toFixed(1).replace('.', ',') + ' MB';
}

function esErrorCuota(err) {
  if (!err) return false;
  const name = String(err.name || '');
  const msg = String(err.message || '');
  return name === 'QuotaExceededError' || name === 'NS_ERROR_DOM_QUOTA_REACHED' || /quota/i.test(msg);
}

/** Almacén persistente en Cache Storage API (disco del navegador). */
function crearAlmacenCacheStorage(cachesApi, cacheName = CACHE_NAME) {
  let openPromise = null;
  const abrir = () => {
    if (!openPromise) openPromise = cachesApi.open(cacheName);
    return openPromise;
  };
  return {
    tipo: 'cache-storage',
    async has(url) {
      const cache = await abrir();
      const hit = await cache.match(url);
      return !!hit;
    },
    async get(url) {
      const cache = await abrir();
      const res = await cache.match(url);
      if (!res) return null;
      const blob = await res.blob();
      const contentType = res.headers.get('content-type') || blob.type || '';
      return { blob, contentType, bytes: blob.size };
    },
    async put(url, blob, contentType) {
      const cache = await abrir();
      const headers = new Headers();
      if (contentType || blob.type) headers.set('content-type', contentType || blob.type);
      headers.set('x-admira-cached-at', String(Date.now()));
      headers.set('x-admira-bytes', String(blob.size || 0));
      const res = new Response(blob, { status: 200, headers });
      await cache.put(url, res);
    },
    async listar() {
      const cache = await abrir();
      return (await cache.keys()).map((req) => typeof req === 'string' ? req : req.url);
    },
    async keysWithMeta() {
      const cache = await abrir();
      const reqs = await cache.keys();
      const out = [];
      for (const req of reqs) {
        const u = typeof req === 'string' ? req : req.url;
        let at = 0;
        let bytes = 0;
        try {
          const r = await cache.match(req);
          at = Number(r && r.headers && r.headers.get('x-admira-cached-at')) || 0;
          bytes = Number(r && r.headers && r.headers.get('x-admira-bytes')) || 0;
          if (!bytes && r) { try { bytes = (await r.blob()).size; } catch (_) {} }
        } catch (_) {}
        out.push({ url: u, at, bytes });
      }
      return out;
    },
    async del(url) {
      const cache = await abrir();
      await cache.delete(url);
    },
  };
}

/** Respaldo persistente en IndexedDB si Cache Storage no está disponible. */
function crearAlmacenIndexedDB(idbApi, dbName = IDB_NAME, storeName = IDB_STORE) {
  let dbPromise = null;
  const abrir = () => {
    if (!dbPromise) {
      dbPromise = new Promise((resolve, reject) => {
        const req = idbApi.open(dbName, 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(storeName)) {
            db.createObjectStore(storeName, { keyPath: 'url' });
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error || new Error('IDB open error'));
      });
    }
    return dbPromise;
  };
  const txRun = async (mode, fn) => {
    const db = await abrir();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, mode);
      const store = tx.objectStore(storeName);
      const req = fn(store);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error('IDB tx error'));
    });
  };
  return {
    tipo: 'indexeddb',
    async has(url) {
      const rec = await txRun('readonly', (s) => s.get(url));
      return !!(rec && rec.blob);
    },
    async get(url) {
      const rec = await txRun('readonly', (s) => s.get(url));
      if (!rec || !rec.blob) return null;
      return { blob: rec.blob, contentType: rec.contentType || rec.blob.type || '', bytes: rec.blob.size || 0 };
    },
    async put(url, blob, contentType) {
      await txRun('readwrite', (s) => s.put({ url, blob, contentType: contentType || blob.type || '', at: Date.now() }));
    },
    async listar() {
      const ks = await txRun('readonly', (s) => s.getAllKeys());
      return Array.isArray(ks) ? ks : [];
    },
    async keysWithMeta() {
      const all = await txRun('readonly', (s) => s.getAll());
      return Array.isArray(all) ? all.map((r) => ({ url: r.url, at: Number(r.at) || 0, bytes: (r.blob && r.blob.size) || 0 })) : [];
    },
    async del(url) {
      await txRun('readwrite', (s) => s.delete(url));
    },
  };
}

/**
 * Crea una instancia del gestor de pseudostreaming y caché persistente en disco.
 * Acepta dependencias inyectables para pruebas unitarias deterministas en Node.
 */
export function crearMediaCache(deps = {}) {
  const fetchFn = deps.fetch || (typeof fetch === 'function' ? fetch.bind(globalThis) : null);
  const urlApi = deps.URL || (typeof URL !== 'undefined' ? URL : null);
  const storageApi = deps.storage !== undefined ? deps.storage : (typeof navigator !== 'undefined' ? navigator.storage : null);
  const cachesApi = deps.caches !== undefined ? deps.caches : (typeof caches !== 'undefined' ? caches : null);
  const idbApi = deps.indexedDB !== undefined ? deps.indexedDB : (typeof indexedDB !== 'undefined' ? indexedDB : null);
  const maxEntradas = Math.max(4, Number(deps.maxEntradas) || MAX_ENTRADAS);
  const maxBytes = Math.max(1024 * 1024, Number(deps.maxBytes) || MAX_BYTES);
  /** URLs que nunca se borran por límite (p. ej. la lista actual del Winamp). */
  const fijas = new Set();
  const CLAVE_FIJAS = 'admira.media.fijas.v1';
  const kv = deps.localStorage !== undefined ? deps.localStorage : (typeof localStorage !== 'undefined' ? localStorage : null);
  function fijarUrls(urls) {
    fijas.clear();
    for (const u of urls || []) { const c = urlCanonica(u); if (c) fijas.add(c); }
    // Se recuerda entre recargas: el límite tampoco borra la lista del Winamp después de recargar.
    try { if (kv) kv.setItem(CLAVE_FIJAS, JSON.stringify([...fijas])); } catch (_) {}
  }
  function esFija(u) {
    if (fijas.has(u)) return true;
    try { if (kv) { const a = JSON.parse(kv.getItem(CLAVE_FIJAS) || '[]'); return Array.isArray(a) && a.includes(u); } } catch (_) {}
    return false;
  }

  let almacen = deps.store || null;
  if (!almacen && cachesApi && typeof cachesApi.open === 'function') {
    almacen = crearAlmacenCacheStorage(cachesApi, deps.cacheName || CACHE_NAME);
  } else if (!almacen && idbApi && typeof idbApi.open === 'function') {
    almacen = crearAlmacenIndexedDB(idbApi, deps.idbName || IDB_NAME);
  }

  let persistPedido = false;
  async function pedirPersistencia() {
    if (persistPedido) return;
    persistPedido = true;
    try {
      if (storageApi && typeof storageApi.persist === 'function') {
        await storageApi.persist();
      }
    } catch (_) {}
  }

  /** Descargas en curso deduplicadas por URL canónica: { promise, listeners: Set } */
  const enCurso = new Map();
  const limitesFondo = new Map();
  const fondoFallos = new Set();
  /** Token de cancelación para la cola de predescarga en segundo plano */
  let prefetchTok = 0;

  async function limpiarVersionesViejas(urlNueva) {
    if (!almacen) return;
    const base = baseSinQuery(urlNueva);
    if (!base) return;
    try {
      const todas = await almacen.keysWithMeta();
      for (const e of todas) {
        if (e.url !== urlNueva && baseSinQuery(e.url) === base) {
          await almacen.del(e.url);
        }
      }
    } catch (_) {}
  }

  async function purgarAntiguas(urlsProtegidasSet, cantidad = 5) {
    if (!almacen) return 0;
    try {
      const todas = await almacen.keysWithMeta();
      const candidatas = todas
        .filter((e) => !urlsProtegidasSet.has(e.url) && !esFija(e.url))
        .sort((a, b) => a.at - b.at);
      let borradas = 0;
      for (const c of candidatas.slice(0, cantidad)) {
        await almacen.del(c.url);
        borradas++;
      }
      return borradas;
    } catch (_) {
      return 0;
    }
  }

  async function acotar(protegidas) {
    if (!almacen) return;
    try {
      let todas = await almacen.keysWithMeta();
      if (todas.length > maxEntradas) {
        await purgarAntiguas(protegidas, todas.length - maxEntradas);
        todas = await almacen.keysWithMeta();
      }
      let total = todas.reduce((n, e) => n + (Number(e.bytes) || 0), 0);
      if (total > maxBytes) {
        const candidatas = todas
          .filter((e) => !protegidas.has(e.url) && !esFija(e.url) && e.url !== undefined)
          .sort((a, b) => a.at - b.at);
        for (const c of candidatas) {
          if (total <= maxBytes) break;
          await almacen.del(c.url);
          total -= Number(c.bytes) || 0;
        }
      }
    } catch (_) {}
  }

  async function guardarConCuota(url, blob, contentType, urlsActivas = []) {
    if (!almacen) return false;
    const protegidas = new Set((urlsActivas || []).map(urlCanonica).filter(Boolean));
    protegidas.add(url);
    try {
      await limpiarVersionesViejas(url);
      await almacen.put(url, blob, contentType);
      // Mantener el total acotado (número y tamaño) sin tocar la playlist activa ni la lista fijada
      await acotar(protegidas);
      return true;
    } catch (err) {
      if (esErrorCuota(err)) {
        const borradas = await purgarAntiguas(protegidas, 8);
        if (borradas > 0) {
          try {
            await almacen.put(url, blob, contentType);
            return true;
          } catch (_) {}
        }
      }
      return false;
    }
  }

  async function descargarConProgreso(url, urlsActivas, onProgress) {
    if (!fetchFn) throw new Error('fetch no disponible');
    let entry = enCurso.get(url);
    if (entry) {
      if (typeof onProgress === 'function') entry.listeners.add(onProgress);
      try {
        return await entry.promise;
      } finally {
        if (typeof onProgress === 'function') entry.listeners.delete(onProgress);
      }
    }

    const listeners = new Set();
    if (typeof onProgress === 'function') listeners.add(onProgress);
    const emitir = (info) => {
      for (const fn of listeners) {
        try { fn(info); } catch (_) {}
      }
    };

    const promise = (async () => {
      // Mismo origen (proxy de audio de Winamp): se manda la sesión. Otros orígenes: como siempre, sin credenciales.
      const res = await fetchFn(url, { mode: 'cors', credentials: mismoOrigen(url) ? 'same-origin' : 'omit' });
      if (!res || !res.ok) {
        throw new Error('HTTP ' + (res ? res.status : 'error'));
      }
      const contentType = (res.headers && res.headers.get && res.headers.get('content-type')) || '';
      // Una respuesta que no es audio/vídeo/imagen (p. ej. la página de acceso o un error en JSON) nunca se guarda como medio.
      if (/text\/html|application\/json/i.test(contentType)) {
        throw new Error('tipo no válido: ' + contentType);
      }
      const total = Number(res.headers && res.headers.get && res.headers.get('content-length')) || 0;
      const comprobarLimite = (n) => {
        if (limitesFondo.has(url) && n > limitesFondo.get(url)) {
          fondoFallos.add(url);
          throw new Error('Espacio insuficiente para la descarga en segundo plano');
        }
      };
      try { comprobarLimite(total); } catch (err) {
        try { if (res.body && res.body.cancel) await res.body.cancel(); } catch (_) {}
        throw err;
      }
      let blob;

      if (res.body && typeof res.body.getReader === 'function') {
        const reader = res.body.getReader();
        const chunks = [];
        let loaded = 0;
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (value) {
            chunks.push(value);
            loaded += value.byteLength || value.length || 0;
              try { comprobarLimite(loaded); } catch (err) {
                try { await reader.cancel(); } catch (_) {}
                throw err;
              }
            const pct = total > 0 ? Math.min(99, Math.round((loaded / total) * 100)) : 0;
            emitir({
              loaded,
              total,
              pct,
              textoTamano: total > 0 ? (formatearTamano(loaded) + ' / ' + formatearTamano(total)) : formatearTamano(loaded),
            });
          }
        }
        blob = new Blob(chunks, contentType ? { type: contentType } : undefined);
      } else {
        blob = await res.blob();
        emitir({
          loaded: blob.size,
          total: blob.size,
          pct: 100,
          textoTamano: formatearTamano(blob.size),
        });
      }

      comprobarLimite(blob.size);
      const guardado = await guardarConCuota(url, blob, contentType, urlsActivas);
      return { blob, contentType: contentType || blob.type || '', bytes: blob.size, totalBytes: total || blob.size, guardado };
    })();

    entry = { promise, listeners };
    enCurso.set(url, entry);
    try {
      return await promise;
    } finally {
      enCurso.delete(url);
    }
  }

  function crearBlobUrl(blob) {
    if (!urlApi || typeof urlApi.createObjectURL !== 'function') return '';
    return urlApi.createObjectURL(blob);
  }

  function revocarBlob(blobUrl) {
    if (!blobUrl || typeof blobUrl !== 'string' || !blobUrl.startsWith('blob:')) return;
    try {
      if (urlApi && typeof urlApi.revokeObjectURL === 'function') urlApi.revokeObjectURL(blobUrl);
    } catch (_) {}
  }

  /**
   * Obtiene el recurso desde disco (0 peticiones de red) o lo descarga con progreso real y lo persiste.
   * Si falla CORS o almacenamiento, devuelve la URL original para no romper nunca la reproducción.
   */
  async function obtenerMedia(rawUrl, { tipo = 'video', urlsActivas = [], onProgress } = {}) {
    const url = urlCanonica(rawUrl);
    if (!url || !esTipoCacheable(tipo)) {
      return { url: rawUrl, esBlob: false, origen: 'red', bytes: 0, totalBytes: 0, contentType: '' };
    }
    await pedirPersistencia();

    // 1) Intento directo desde disco local (0 red)
    if (almacen) {
      try {
        const hit = await almacen.get(url);
        if (hit && hit.blob) {
          const blobUrl = crearBlobUrl(hit.blob);
          if (blobUrl) {
            return {
              url: blobUrl,
              esBlob: true,
              origen: 'disco',
              bytes: hit.bytes,
              totalBytes: hit.bytes,
              contentType: hit.contentType,
            };
          }
        }
      } catch (_) {}
    }

    // 2) Descarga streaming a disco con progreso real
    try {
      const d = await descargarConProgreso(url, urlsActivas, onProgress);
      const blobUrl = crearBlobUrl(d.blob);
      if (blobUrl) {
        return {
          url: blobUrl,
          esBlob: true,
          origen: 'descargado',
          bytes: d.bytes,
          totalBytes: d.totalBytes,
          contentType: d.contentType,
          guardado: d.guardado,
        };
      }
    } catch (err) {
      return { url: rawUrl, esBlob: false, origen: 'red', bytes: 0, totalBytes: 0, contentType: '', error: String(err && err.message || err) };
    }

    return { url: rawUrl, esBlob: false, origen: 'red', bytes: 0, totalBytes: 0, contentType: '' };
  }

  /** Cuenta cuántas piezas cacheables (vídeo/imagen) de la playlist ya están guardadas en disco. */
  async function contarEnDisco(items) {
    const cacheables = (Array.isArray(items) ? items : []).filter((it) => it && esTipoCacheable(it.tipo) && urlCanonica(it.url));
    if (!almacen || !cacheables.length) return { enDisco: 0, totalCacheables: cacheables.length };
    let enDisco = 0;
    for (const it of cacheables) {
      try {
        if (await almacen.has(urlCanonica(it.url))) enDisco++;
      } catch (_) {}
    }
    return { enDisco, totalCacheables: cacheables.length };
  }

  /** ¿Está guardada en disco esta URL? */
  async function estaEnDisco(rawUrl) {
    const url = urlCanonica(rawUrl);
    if (!almacen || !url) return false;
    try { return await almacen.has(url); } catch (_) { return false; }
  }

  /** URLs guardadas, sin leer el contenido ni usar la red. null si este almacén no sabe listarlas. */
  async function listarGuardadas() {
    if (!almacen || typeof almacen.listar !== 'function') return null;
    try { return await almacen.listar(); } catch (_) { return null; }
  }

  /** Guarda en disco un blob ya obtenido (p. ej. un contenido juntado desde sus unidades). */
  async function guardarEnDisco(rawUrl, blob, contentType) {
    const url = urlCanonica(rawUrl);
    if (!url || !blob || !almacen) return false;
    try { return await guardarConCuota(url, blob, contentType || blob.type || '', []); } catch (_) { return false; }
  }

  /** Lee de disco sin descargar nunca. Devuelve blob URL o ''. */
  async function leerDeDisco(rawUrl) {
    const url = urlCanonica(rawUrl);
    if (!almacen || !url) return '';
    try {
      const hit = await almacen.get(url);
      if (hit && hit.blob && hit.blob.size > 0) return crearBlobUrl(hit.blob);
    } catch (_) {}
    return '';
  }

  function cancelarPredescarga() {
    prefetchTok++;
  }

  /**
   * Predescarga en segundo plano (1 descarga concurrente) el resto de piezas cacheables de la playlist
   * para que los cambios de pieza y los siguientes bucles salgan 100 % desde disco local.
   */
  async function predescargarPlaylist(items, idxActual = 0, { onEstado } = {}) {
    const tok = ++prefetchTok;
    const lista = Array.isArray(items) ? items : [];
    const urlsActivas = lista.filter((it) => it && esTipoCacheable(it.tipo)).map((it) => urlCanonica(it.url)).filter(Boolean);
    const reportar = async (descargandoUrl = '', pctActual = 0) => {
      if (tok !== prefetchTok || typeof onEstado !== 'function') return;
      const st = await contarEnDisco(lista);
      if (tok === prefetchTok) {
        try { onEstado({ ...st, descargandoUrl, pctActual }); } catch (_) {}
      }
    };

    await reportar('', 0);
    if (!almacen || !urlsActivas.length) return;

    // Ordenar empezando por la siguiente pieza a la actual
    const orden = [];
    for (let offset = 1; offset <= lista.length; offset++) {
      const it = lista[(idxActual + offset) % lista.length];
      if (!it || !esTipoCacheable(it.tipo)) continue;
      const u = urlCanonica(it.url);
      if (u && !orden.includes(u)) orden.push(u);
    }

    for (const u of orden) {
      if (tok !== prefetchTok) return;
      try {
        if (await almacen.has(u)) continue;
        let ultPct = -1;
        await reportar(u, 0);
        await descargarConProgreso(u, urlsActivas, (p) => {
          if (tok !== prefetchTok) return;
          const pct = Number(p && p.pct) || 0;
          if (pct !== ultPct && (ultPct < 0 || pct - ultPct >= 5 || pct >= 99)) {
            ultPct = pct;
            reportar(u, pct);
          }
        });
        await reportar('', 100);
      } catch (_) {
        // Un fallo en una pieza no detiene la predescarga de las siguientes
      }
    }
  }

  return {
    tipoAlmacen: almacen ? almacen.tipo : 'ninguno',
    obtenerMedia,
    estaEnDisco,
    estaDescargando: function(rawUrl){ return enCurso.has(urlCanonica(rawUrl)); },
    fijarLimiteFondo: function(rawUrl, n){
      const u = urlCanonica(rawUrl);
      if (n == null) limitesFondo.delete(u);
      else { limitesFondo.set(u, Number(n)); fondoFallos.delete(u); }
    },
    fondoSinEspacio: function(rawUrl){ return fondoFallos.has(urlCanonica(rawUrl)); },
    leerDeDisco,
    guardarEnDisco,
    listarGuardadas,
    fijarUrls,
    contarEnDisco,
    predescargarPlaylist,
    cancelarPredescarga,
    revocarBlob,
    urlCanonica,
    esTipoCacheable,
    formatearTamano,
  };
}
