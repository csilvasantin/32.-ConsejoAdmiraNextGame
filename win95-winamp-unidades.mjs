/**
 * Winamp · contenidos largos troceados: descarga por unidades (Carlos, 2-ene-2027, iPhone Duo:
 * «los contenidos largos como los de winamp que se trocean tiene que ir descargando como unidades solas y que el
 * progreso se vea como avanza con el cambio de color del blanco al verde con el rojo por medio»).
 *
 * Un recopilatorio es UN archivo de audio; sus canciones (1.1, 1.2…) son tramos de tiempo del índice del Musicólogo.
 * Aquí cada canción es una unidad: un tramo de bytes contiguo del archivo (proporcional a su tiempo), que se pide
 * por separado con HTTP Range a través del proxy propio /api/win95/audio (reenvía Range). Cada unidad se guarda en
 * el disco del navegador con su propio progreso real en bytes. Cuando están todas, se juntan en orden y el archivo
 * completo queda en la misma caché que usa el Winamp sin conexión, byte a byte igual al original.
 * Si el servidor no admite Range, se baja el archivo una vez en streaming y cada unidad mide su tramo de bytes.
 */
import { urlCanonica } from './win95-media-cache-lib.mjs?v=20270102-duo-unidades';
import { urlDescargaPista } from './win95-winamp-offline.mjs?v=20270102-duo-unidades';
import { idContenidoDePista } from './win95-musicologo-indice-lib.mjs';
import { indiceLocal } from './win95-musicologo-indice-cliente.mjs';

export const CACHE_UNIDADES = 'admira-winamp-unidades-v1';
const PARALELAS = 3;

/** Tramos de bytes contiguos, uno por canción, que cubren [0, total) sin huecos ni solapes. */
export function rangosDeUnidades(canciones, duracionSeg, total) {
  const lista = Array.isArray(canciones) ? canciones : [];
  const n = lista.length;
  total = Math.floor(Number(total) || 0);
  if (n < 1 || total < n) return [];
  const ultima = lista[n - 1] || {};
  let dur = Number(duracionSeg) || 0;
  if (!(dur > 0)) dur = Number(ultima.finSeg) || 0;
  if (!(dur > 0)) dur = (Number(ultima.inicioSeg) || 0) + 240;
  const cortes = [0];
  for (let k = 1; k < n; k++) {
    let b = Math.round(((Number(lista[k].inicioSeg) || 0) / dur) * total);
    b = Math.max(cortes[k - 1] + 1, Math.min(total - (n - k), b));
    cortes.push(b);
  }
  cortes.push(total);
  const rangos = [];
  for (let k = 0; k < n; k++) rangos.push({ k, inicio: cortes[k], fin: cortes[k + 1] - 1, bytes: cortes[k + 1] - cortes[k] });
  return rangos;
}

export function claveUnidad(url, rango, n) {
  return 'https://winamp-unidades.admira.invalid/u?f=' + encodeURIComponent(url) + '&k=' + rango.k + '&n=' + n + '&a=' + rango.inicio + '&b=' + rango.fin;
}

function parseContentRange(v) {
  const m = /^bytes\s+(\d+)-(\d+)\/(\d+|\*)$/i.exec(String(v || '').trim());
  if (!m || m[3] === '*') return null;
  return { inicio: Number(m[1]), fin: Number(m[2]), total: Number(m[3]) };
}

export function crearDescargasPorUnidades(deps = {}) {
  const fetchFn = deps.fetch || (typeof fetch === 'function' ? fetch.bind(globalThis) : null);
  const cachesApi = deps.caches !== undefined ? deps.caches : (typeof caches !== 'undefined' ? caches : null);
  const memoria = new Map(); // sin Cache Storage: respaldo en memoria
  const trabajos = new Map(); // url -> trabajo
  const oyentes = new Set();
  let cacheP = null;
  const abrir = () => {
    if (!cachesApi || typeof cachesApi.open !== 'function') return Promise.resolve(null);
    if (!cacheP) cacheP = cachesApi.open(CACHE_UNIDADES).catch(() => null);
    return cacheP;
  };
  async function leerParte(clave) {
    const c = await abrir();
    if (!c) return memoria.get(clave) || null;
    try { const r = await c.match(clave); return r ? await r.blob() : null; } catch (_) { return null; }
  }
  async function guardarParte(clave, blob) {
    const c = await abrir();
    if (!c) { memoria.set(clave, blob); return; }
    try { await c.put(clave, new Response(blob, { headers: { 'content-type': 'application/octet-stream' } })); } catch (_) { memoria.set(clave, blob); }
  }
  async function borrarParte(clave) {
    memoria.delete(clave);
    const c = await abrir();
    if (c) { try { await c.delete(clave); } catch (_) {} }
  }
  function avisar(url) { for (const fn of oyentes) { try { fn(url); } catch (_) {} } }
  const cred = (url) => { try { return new URL(url, 'https://www.admira.live').origin === (typeof location !== 'undefined' ? location.origin : '') ? 'same-origin' : 'omit'; } catch (_) { return 'same-origin'; } };

  async function sondear(url) {
    const res = await fetchFn(url, { headers: { Range: 'bytes=0-0' }, credentials: cred(url), cache: 'no-store' });
    if (!res) throw new Error('sin respuesta');
    const tipo = (res.headers && res.headers.get('content-type')) || '';
    if (!res.ok) throw new Error('HTTP ' + res.status);
    if (/text\/html|application\/json/i.test(tipo)) throw new Error('tipo no válido');
    if (res.status === 206) {
      const cr = parseContentRange(res.headers.get('content-range'));
      try { if (res.body && res.body.cancel) await res.body.cancel(); } catch (_) {}
      if (cr && cr.total > 0) return { rangos: true, total: cr.total, tipo };
    }
    const total = Number(res.headers.get('content-length')) || 0;
    return { rangos: false, total, tipo, res };
  }

  async function leerConProgreso(res, alAvanzar) {
    const partes = [];
    let leidos = 0;
    if (res.body && typeof res.body.getReader === 'function') {
      const reader = res.body.getReader();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) { partes.push(value); leidos += value.byteLength || value.length || 0; alAvanzar(leidos, value); }
      }
    } else {
      const b = new Uint8Array(await res.arrayBuffer());
      partes.push(b); leidos = b.byteLength; alAvanzar(leidos, b);
    }
    return { blob: new Blob(partes), bytes: leidos };
  }

  async function trabajoRangos(t, info) {
    const pend = t.unidades.map((u, k) => k).filter((k) => t.unidades[k].estado !== 'descargada');
    let siguiente = 0;
    const obrero = async () => {
      while (siguiente < pend.length) {
        const k = pend[siguiente++];
        const u = t.unidades[k], r = t.rangos[k];
        u.estado = 'descargando'; u.pct = 0; avisar(t.url);
        const res = await fetchFn(t.url, { headers: { Range: 'bytes=' + r.inicio + '-' + r.fin }, credentials: cred(t.url), cache: 'no-store' });
        if (!res || res.status !== 206) throw new Error('rango HTTP ' + (res ? res.status : 'error'));
        const cr = parseContentRange(res.headers.get('content-range'));
        if (!cr || cr.inicio !== r.inicio || cr.total !== t.total) throw new Error('rango inesperado');
        const { blob, bytes } = await leerConProgreso(res, (leidos) => { u.pct = Math.min(99, Math.floor((leidos / r.bytes) * 100)); avisar(t.url); });
        if (bytes !== r.bytes) throw new Error('unidad incompleta');
        await guardarParte(claveUnidad(t.url, r, t.rangos.length), blob);
        u.estado = 'descargada'; u.pct = 100; avisar(t.url);
      }
    };
    await Promise.all(Array.from({ length: Math.min(PARALELAS, pend.length) }, obrero));
    void info;
  }

  async function trabajoStreaming(t, info) {
    let res = info.res;
    if (!res || res.bodyUsed) res = await fetchFn(t.url, { credentials: cred(t.url) });
    if (!res || !res.ok) throw new Error('HTTP ' + (res ? res.status : 'error'));
    const total = Number(res.headers.get('content-length')) || t.total || 0;
    const trozos = [];
    await leerConProgreso(res, (leidos, value) => {
      trozos.push(value);
      if (total > 0 && t.rangos.length) {
        for (let k = 0; k < t.rangos.length; k++) {
          const r = t.rangos[k], u = t.unidades[k];
          const dentro = Math.max(0, Math.min(leidos, r.fin + 1) - r.inicio);
          u.pct = dentro >= r.bytes ? 100 : Math.floor((dentro / r.bytes) * 100);
          u.estado = dentro >= r.bytes ? 'descargada' : dentro > 0 ? 'descargando' : 'pendiente';
        }
      } else if (t.unidades.length) {
        t.unidades[0].estado = 'descargando';
      }
      avisar(t.url);
    });
    return new Blob(trozos, info.tipo ? { type: info.tipo } : undefined);
  }

  async function juntar(t) {
    const partes = [];
    for (let k = 0; k < t.rangos.length; k++) {
      const p = await leerParte(claveUnidad(t.url, t.rangos[k], t.rangos.length));
      if (!p || p.size !== t.rangos[k].bytes) return null;
      partes.push(p);
    }
    return new Blob(partes, t.tipo ? { type: t.tipo } : undefined);
  }

  /**
   * Descarga un contenido troceado unidad a unidad. canciones: índice del Musicólogo.
   * → { completa, blob, modo: 'rangos'|'streaming'|'disco' }
   */
  async function descargar(cache, url, canciones, duracionSeg) {
    url = urlCanonica(url);
    if (!url || !fetchFn) return { completa: false };
    if (trabajos.has(url) && trabajos.get(url).promesa) return trabajos.get(url).promesa;
    if (cache && typeof cache.estaEnDisco === 'function') {
      try { if (await cache.estaEnDisco(url)) return { completa: true, modo: 'disco' }; } catch (_) {}
    }
    const t = { url, unidades: [], rangos: [], total: 0, tipo: '', modo: '', error: null };
    trabajos.set(url, t);
    t.promesa = (async () => {
      try {
        const info = await sondear(url);
        t.total = info.total; t.tipo = (info.tipo || '').split(';')[0].trim();
        t.rangos = info.total > 0 ? rangosDeUnidades(canciones, duracionSeg, info.total) : [];
        if (!t.rangos.length) t.rangos = info.total > 0 ? [{ k: 0, inicio: 0, fin: info.total - 1, bytes: info.total }] : [];
        // Si hay menos unidades que canciones (archivo minúsculo), se reparte igual por bytes: la vista usa t.rangos.length.
        t.unidades = t.rangos.map(() => ({ estado: 'pendiente', pct: 0 }));
        let blob = null;
        if (info.rangos && t.rangos.length) {
          t.modo = 'rangos';
          for (let k = 0; k < t.rangos.length; k++) {
            const p = await leerParte(claveUnidad(url, t.rangos[k], t.rangos.length));
            if (p && p.size === t.rangos[k].bytes) { t.unidades[k] = { estado: 'descargada', pct: 100 }; }
          }
          avisar(url);
          await trabajoRangos(t, info);
          blob = await juntar(t);
          if (!blob) throw new Error('no se pudieron juntar las unidades');
        } else {
          t.modo = 'streaming';
          blob = await trabajoStreaming(t, info);
        }
        let guardado = false;
        if (cache && typeof cache.guardarEnDisco === 'function') guardado = await cache.guardarEnDisco(url, blob, t.tipo || blob.type || 'audio/mpeg');
        if (t.modo === 'rangos') for (let k = 0; k < t.rangos.length; k++) await borrarParte(claveUnidad(url, t.rangos[k], t.rangos.length));
        for (const u of t.unidades) { u.estado = 'descargada'; u.pct = 100; }
        t.terminado = true; t.guardado = guardado;
        avisar(url);
        return { completa: true, blob, modo: t.modo, guardado };
      } catch (e) {
        t.error = String((e && e.message) || e);
        t.terminado = true;
        for (const u of t.unidades) if (u.estado === 'descargando') u.estado = 'pendiente';
        avisar(url);
        return { completa: false, error: t.error, modo: t.modo };
      } finally {
        t.promesa = null;
      }
    })();
    return t.promesa;
  }

  /** Estado de cada unidad de una URL: [{estado, pct}] o null si no hay descarga por unidades conocida. */
  function unidadesDe(url) {
    const t = trabajos.get(urlCanonica(url));
    if (!t || !t.unidades.length) return null;
    return t.unidades.map((u) => ({ ...u }));
  }

  /** Tras recargar: marca verdes las unidades que quedaron guardadas a medias de una descarga anterior. */
  async function recuperarParciales(url, canciones, duracionSeg) {
    url = urlCanonica(url);
    if (!url || trabajos.has(url)) return;
    const c = await abrir();
    if (!c) return;
    let claves = [];
    try { claves = (await c.keys()).map((r) => r.url).filter((u) => u.includes('f=' + encodeURIComponent(url) + '&')); } catch (_) { return; }
    if (!claves.length) return;
    const m = /[?&]n=(\d+)&a=(\d+)&b=(\d+)$/.exec(claves[0]);
    if (!m) return;
    const n = Number(m[1]);
    const rangos = [];
    for (const u of claves) {
      const mm = /[?&]k=(\d+)&n=(\d+)&a=(\d+)&b=(\d+)$/.exec(u);
      if (mm && Number(mm[2]) === n) rangos[Number(mm[1])] = { k: Number(mm[1]), inicio: Number(mm[3]), fin: Number(mm[4]), bytes: Number(mm[4]) - Number(mm[3]) + 1 };
    }
    const t = { url, rangos: Array.from({ length: n }, (_, k) => rangos[k] || null), unidades: [], total: 0, promesa: null };
    if (t.rangos.some((r) => !r)) return;
    t.unidades = t.rangos.map((r) => (rangos[r.k] ? { estado: 'descargada', pct: 100 } : { estado: 'pendiente', pct: 0 }));
    // Solo vale si el troceo coincide con el índice actual.
    const total = t.rangos[n - 1].fin + 1;
    const esperados = rangosDeUnidades(canciones, duracionSeg, total);
    if (esperados.length !== n || esperados.some((r, k) => r.inicio !== t.rangos[k].inicio)) return;
    t.total = total;
    trabajos.set(url, t);
    avisar(url);
  }

  function alCambiar(fn) { oyentes.add(fn); return () => oyentes.delete(fn); }

  return { descargar, unidadesDe, recuperarParciales, alCambiar };
}

export const descargasPorUnidades = typeof window !== 'undefined' ? crearDescargasPorUnidades() : null;

/** Canciones indexadas de una pista si es un contenido troceado (≥ 2), o null. */
export function cancionesTroceadas(track) {
  try {
    const id = idContenidoDePista(track);
    if (!id) return null;
    const idx = indiceLocal(id);
    if (!idx || !Array.isArray(idx.canciones) || idx.canciones.length < 2) return null;
    return idx;
  } catch (_) { return null; }
}

if (typeof window !== 'undefined') {
  window.Win95WinampUnidades = { descargasPorUnidades, cancionesTroceadas, urlDescargaPista, rangosDeUnidades };
}

/* ---------- Vista en la lista de Winamp ---------- */
if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  const W = window;
  const U = descargasPorUnidades;
  const urlDe = (t) => { try { return urlDescargaPista(t && t.src, location.origin); } catch (_) { return ''; } };
  const troceada = (t) => { const idx = cancionesTroceadas(t); return idx && urlDe(t) ? idx : null; };
  const enDiscoCache = new Map(); // url -> bool (última consulta)

  function resumen(unidades) {
    if (!unidades || !unidades.length) return null;
    const total = unidades.reduce((a, u) => a + (u.estado === 'descargada' ? 100 : u.estado === 'descargando' ? u.pct : 0), 0);
    const pct = Math.round(total / unidades.length);
    if (unidades.every((u) => u.estado === 'descargada')) return { estado: 'descargada', pct: 100 };
    if (unidades.some((u) => u.estado !== 'pendiente')) return { estado: 'descargando', pct };
    return { estado: 'pendiente', pct: 0 };
  }

  function estadoFila(t) {
    const idx = troceada(t);
    if (!idx) return null;
    const url = urlDe(t);
    if (enDiscoCache.get(url) === true) return { estado: 'descargada', pct: 100 };
    return resumen(U.unidadesDe(url));
  }

  function estadoUnidad(t, k) {
    const idx = troceada(t);
    if (!idx) return null;
    const url = urlDe(t);
    if (enDiscoCache.get(url) === true) return { estado: 'descargada', pct: 100 };
    const us = U.unidadesDe(url);
    if (!us || !us[k]) return { estado: 'pendiente', pct: 0 };
    return us[k];
  }

  async function refrescarDisco(tracks) {
    const cache = W.Win95MediaCache;
    if (!cache || typeof cache.estaEnDisco !== 'function') return;
    let cambio = false;
    for (const t of Array.isArray(tracks) ? tracks : []) {
      const idx = troceada(t);
      if (!idx) continue;
      const url = urlDe(t);
      let d = false;
      try { d = !!(await cache.estaEnDisco(url)); } catch (_) {}
      if (enDiscoCache.get(url) !== d) { enDiscoCache.set(url, d); cambio = true; }
      if (!d) { try { await U.recuperarParciales(url, idx.canciones, idx.duracionSeg); } catch (_) {} }
    }
    if (cambio) programarPintado();
  }

  async function descargarPistaPorUnidades(t, cache) {
    const idx = troceada(t);
    if (!idx) return null;
    const url = urlDe(t);
    const r = await U.descargar(cache || W.Win95MediaCache, url, idx.canciones, idx.duracionSeg);
    if (r && r.completa) enDiscoCache.set(url, true);
    programarPintado();
    return r;
  }

  /** Desde play(): true si la pista es troceada y se ha encargado esta función de reproducirla. */
  function alReproducir(t, i) {
    const idx = troceada(t);
    if (!idx) return false;
    const H = W.Win95WinampIndiceHost || {};
    const lib = W.Win95WinampOffline, cache = W.Win95MediaCache;
    const url = urlDe(t);
    (async () => {
      let local = '';
      try { local = await cache.leerDeDisco(url); } catch (_) {}
      if (local) {
        enDiscoCache.set(url, true);
        reproducirNormal(t, i, local);
        programarPintado();
        return;
      }
      if (lib && typeof lib.sinConexion === 'function' && lib.sinConexion()) { reproducirNormal(t, i, null); return; }
      // Suena ya desde la red (proxy propio) mientras las unidades se descargan en segundo plano.
      reproducirNormal(t, i, null);
      void descargarPistaPorUnidades(t, cache);
    })();
    return true;
  }

  function reproducirNormal(t, i, blobUrl) {
    const H = W.Win95WinampIndiceHost || {};
    try {
      if (H.PL && (H.PL.cur !== i || (H.CONFIG && H.CONFIG.tracks[i] !== t))) return;
      const A = H.A;
      if (!A || !A.el) return;
      // setAmpSrc no es global exportado; se usa el src del elemento igual que hace el Winamp con blob/proxy.
      // Si la canción ya estaba sonando desde la red (p. ej. se pulsó 1.2), no se reinicia.
      const pedido = W.__winampSaltoUnidad;
      const salto = pedido && pedido.i === i && Date.now() - pedido.at < 4000 ? Number(pedido.seg) || 0 : 0;
      if (blobUrl) { A.el.removeAttribute('crossorigin'); A.el.src = blobUrl; }
      else {
        const lib = W.Win95WinampOffline;
        const proxy = lib && typeof lib.urlDescargaPista === 'function' ? lib.urlDescargaPista(t.src, location.origin) : '';
        A.el.removeAttribute('crossorigin');
        A.el.src = proxy || t.src;
      }
      try { A.el.currentTime = salto; } catch (_) {}
      if (salto) A.el.addEventListener('loadedmetadata', () => { try { A.el.currentTime = salto; } catch (_) {} }, { once: true });
      const p = A.el.play(); if (p && p.catch) p.catch(() => {});
    } catch (_) {}
  }

  function aplicar(el, st) {
    if (!el || !st) return;
    const n = el.querySelector('.n');
    if (el.getAttribute('data-dl') !== st.estado) el.setAttribute('data-dl', st.estado);
    if (!n) return;
    const barrido = st.estado === 'descargando';
    n.classList.toggle('dl-barrido', barrido);
    if (barrido) n.style.setProperty('--dl-pct', String(Math.max(0, Math.min(100, Math.round(st.pct || 0)))));
    else n.style.removeProperty('--dl-pct');
  }

  function pintar() {
    const H = W.Win95WinampIndiceHost || {};
    const tracks = H.CONFIG && Array.isArray(H.CONFIG.tracks) ? H.CONFIG.tracks : [];
    const box = document.querySelector('#plist');
    if (!box) return;
    box.querySelectorAll(':scope > .prow-idx').forEach((s) => {
      const i = Number(s.dataset.pista), k = Number(s.dataset.cancion);
      const t = tracks[i];
      if (!t || !troceada(t)) return;
      aplicar(s, estadoUnidad(t, k));
    });
  }

  let pendiente = 0;
  function programarPintado() {
    if (pendiente) return;
    pendiente = setTimeout(() => {
      pendiente = 0;
      try {
        const H = W.Win95WinampIndiceHost || {};
        const filas = document.querySelectorAll('#plist > .prow');
        const tracks = H.CONFIG && H.CONFIG.tracks || [];
        filas.forEach((r, i) => { const st = estadoFila(tracks[i]); if (st) aplicar(r, st); });
        pintar();
      } catch (_) {}
    }, 40);
  }

  U.alCambiar(() => programarPintado());
  Object.assign(W.Win95WinampUnidades, { estadoFila, estadoUnidad, pintar, alReproducir, descargarPistaPorUnidades, refrescarDisco });
  const H0 = () => (W.Win95WinampIndiceHost || {});
  setInterval(() => { const h = H0(); if (h.CONFIG && document.querySelector('#plw')) refrescarDisco(h.CONFIG.tracks).catch(() => {}); }, 5000);
  setTimeout(() => { const h = H0(); if (h.CONFIG) refrescarDisco(h.CONFIG.tracks).catch(() => {}); }, 1500);
}

