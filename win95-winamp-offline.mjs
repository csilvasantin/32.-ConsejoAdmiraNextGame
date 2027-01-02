/**
 * Winamp (AdmirAmp) sin conexión · admira.live/windows95/
 *
 * Carlos, 2-ene-2027: «hazlo todo pseudostreaming, una vez descargado no hay que descargarlo más».
 * Cada canción del Winamp se descarga UNA vez (por el proxy propio /api/win95/audio, con la sesión),
 * se guarda en el disco del navegador (la misma caché persistente de vídeos e imágenes) y después
 * suena siempre desde el disco local (blob:), también sin conexión. La lista se recuerda para que
 * sin conexión el Winamp siga teniendo sus canciones.
 */
import { urlCanonica } from './win95-media-cache-lib.mjs?v=20270102-duo-unidades';

export const CLAVE_LISTA = 'admiramp.offline.playlist.v1';
export const CLAVE_SESION = 'admira.win95.sesionVista';

const HOSTS_ADMIRA = /^(?:[a-z0-9-]+\.)*admira\.(?:store|tv|studio|live)$/;

/** URL desde la que se descarga y con la que se guarda una canción. '' si no se puede guardar. */
export function urlDescargaPista(src, origen) {
  const s = String(src || '').trim();
  if (!s || /^(blob:|file:|data:)/i.test(s)) return '';
  const base = origen || (typeof location !== 'undefined' && location.origin ? location.origin : 'https://www.admira.live');
  try {
    if (s.startsWith('/api/win95/audio?')) return urlCanonica(s, base + '/');
    if (s.charAt(0) === '/') return urlCanonica(s, base + '/');
    const u = new URL(s);
    if (u.protocol !== 'https:') return '';
    const h = u.hostname.toLowerCase();
    if (u.origin === base) return u.toString();
    if (HOSTS_ADMIRA.test(h)) return base + '/api/win95/audio?u=' + encodeURIComponent(u.toString());
    return '';
  } catch (_) {
    return '';
  }
}

export function sinConexion(nav) {
  const n = nav || (typeof navigator !== 'undefined' ? navigator : null);
  return !!(n && n.onLine === false);
}

function limpiaPista(t) {
  if (!t || typeof t !== 'object' || typeof t.src !== 'string' || !t.src || /^(blob:|file:|data:)/i.test(t.src)) return null;
  const o = {};
  for (const k of ['stockId', 'artist', 'title', 'duration', 'bpm', 'src', 'tag', 'from']) if (t[k] !== undefined) o[k] = t[k];
  return o;
}

/** Guarda la lista actual (solo datos, nunca blobs) para recuperarla sin conexión. */
export function guardarListaLocal(tracks, storage) {
  const st = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
  if (!st) return 0;
  const lista = (Array.isArray(tracks) ? tracks : []).map(limpiaPista).filter(Boolean).slice(0, 500);
  if (!lista.length) return 0;
  try { st.setItem(CLAVE_LISTA, JSON.stringify({ v: 1, at: Date.now(), tracks: lista })); } catch (_) { return 0; }
  return lista.length;
}

export function leerListaLocal(storage) {
  const st = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
  if (!st) return [];
  try {
    const o = JSON.parse(st.getItem(CLAVE_LISTA) || 'null');
    return o && o.v === 1 && Array.isArray(o.tracks) ? o.tracks.map(limpiaPista).filter(Boolean) : [];
  } catch (_) {
    return [];
  }
}

/**
 * Decide qué lista usar. Si la red no trajo nada y hay una lista guardada, se usa la guardada
 * (sin conexión la emisión falla y el Winamp se quedaría vacío).
 */
export function listaConRespaldo(actual, guardada) {
  const a = Array.isArray(actual) ? actual : [];
  const g = Array.isArray(guardada) ? guardada : [];
  if (a.length) return { lista: a, desdeGuardada: false };
  if (g.length) return { lista: g.slice(), desdeGuardada: true };
  return { lista: a, desdeGuardada: false };
}

/* Estado de descarga de cada canción (Carlos, 2-ene-2027): blanco = sin descargar, rojo = descargando, verde = guardada. */
export const COLORES_DESCARGA = Object.freeze({
  pendiente: '#ffffff',
  descargando: '#ff4d4d',
  descargada: '#00ff00',
});

export function crearEstadosDescarga() {
  const estados = new Map();
  const activos = new Map();
  const versiones = new Map();
  const oyentes = new Set();
  const pcts = new Map(); // progreso real 0–100 de la descarga en curso (barrido blanco → rojo → verde)

  function poner(url, estado) {
    versiones.set(url, (versiones.get(url) || 0) + 1);
    const antes = estados.get(url) || 'pendiente';
    if (estado === 'pendiente') estados.delete(url); else estados.set(url, estado);
    if (estado === 'descargando') { if (!pcts.has(url)) pcts.set(url, 0); } else pcts.delete(url);
    if (antes !== estado) for (const fn of oyentes) { try { fn(url, estado); } catch (_) {} }
  }

  function urlDe(track, origen) {
    return urlDescargaPista(track && track.src, origen);
  }

  /** Progreso 0–100 de la descarga en curso de una canción (0 si no se está descargando). */
  function progresoDe(track, origen) {
    const url = urlDe(track, origen);
    if (!url || (estados.get(url) || 'pendiente') !== 'descargando') return (url && estados.get(url) === 'descargada') ? 100 : 0;
    return pcts.get(url) || 0;
  }

  function ponerProgreso(url, pct) {
    url = urlCanonica(url);
    if (!url || (estados.get(url) || 'pendiente') !== 'descargando') return;
    const p = Math.max(0, Math.min(100, Math.round(Number(pct) || 0)));
    if (pcts.get(url) === p) return;
    pcts.set(url, p);
    for (const fn of oyentes) { try { fn(url, 'descargando', p); } catch (_) {} }
  }

  function estadoDe(track, origen) {
    if (track && typeof track.src === 'string' && /^(blob:|file:|data:)/i.test(track.src)) return 'descargada';
    const url = urlDescargaPista(track && track.src, origen);
    return (url && estados.get(url)) || 'pendiente';
  }

  async function comprobar(cache, tracks, origen) {
    if (!cache) return;
    const urls = [];
    for (const t of Array.isArray(tracks) ? tracks : []) {
      const u = urlDescargaPista(t && t.src, origen);
      if (u && !urls.includes(u)) urls.push(u);
    }
    if (!urls.length) return;
    const antes = new Map(urls.map((u) => [u, versiones.get(u) || 0]));
    let guardadas = null;
    if (typeof cache.listarGuardadas === 'function') {
      try {
        const l = await cache.listarGuardadas();
        if (Array.isArray(l)) guardadas = new Set(l.map((u) => urlCanonica(u)));
      } catch (_) {}
    }
    if (!guardadas) {
      guardadas = new Set();
      await Promise.all(urls.map(async (u) => {
        try { if (await cache.estaEnDisco(u)) guardadas.add(u); } catch (_) {}
      }));
    }
    for (const u of urls) {
      if (activos.get(u)) continue;
      if ((versiones.get(u) || 0) !== antes.get(u)) continue; // una descarga cambió el estado mientras se consultaba
      const nuevo = guardadas.has(u) ? 'descargada' : 'pendiente';
      if ((estados.get(u) || 'pendiente') !== nuevo) poner(u, nuevo);
    }
  }

  async function descargar(cache, url, opts = {}) {
    activos.set(url, (activos.get(url) || 0) + 1);
    poner(url, 'descargando');
    let r;
    let error = null;
    try {
      const previo = typeof opts.onProgress === 'function' ? opts.onProgress : null;
      r = await cache.obtenerMedia(url, { ...opts, tipo: 'audio', onProgress: (p) => {
        ponerProgreso(url, p && p.pct);
        if (previo) { try { previo(p); } catch (_) {} }
      } });
    } catch (e) {
      error = e;
    }
    let guardada = false;
    if (!error && r && r.esBlob && r.url && r.guardado !== false) guardada = true;
    if (error || !guardada) {
      try { guardada = !!(await cache.estaEnDisco(url)); } catch (_) { guardada = false; }
    }
    const quedan = (activos.get(url) || 1) - 1;
    if (quedan > 0) {
      activos.set(url, quedan);
      if (guardada) poner(url, 'descargada');
    } else {
      activos.delete(url);
      poner(url, guardada ? 'descargada' : 'pendiente');
    }
    if (error) throw error;
    return r;
  }

  function alCambiar(fn) {
    oyentes.add(fn);
    return () => oyentes.delete(fn);
  }

  return { estadoDe, progresoDe, ponerProgreso, comprobar, descargar, alCambiar, colorDe: (t, origen) => COLORES_DESCARGA[estadoDe(t, origen)] };
}

export const estadosDescarga = crearEstadosDescarga();

/**
 * Resuelve de dónde suena una canción.
 * → { accion: 'disco'|'descargado'|'directo'|'saltar', url, pct }
 *  - disco: ya estaba guardada, 0 red.
 *  - descargado: se bajó ahora y quedó guardada.
 *  - directo: no se pudo guardar (fallo de red puntual, formato…), se reproduce como antes.
 *  - saltar: sin conexión y no está guardada.
 */
export async function resolverPista(cache, track, { tracks = [], origen, nav, onProgress, estados = estadosDescarga } = {}) {
  const src = track && track.src;
  const url = urlDescargaPista(src, origen);
  if (!cache || !url) return { accion: 'directo', url: src };
  try {
    const local = await cache.leerDeDisco(url);
    if (local) return { accion: 'disco', url: local };
  } catch (_) {}
  if (sinConexion(nav)) return { accion: 'saltar', url: '' };
  const activas = (Array.isArray(tracks) ? tracks : []).map((t) => urlDescargaPista(t && t.src, origen)).filter(Boolean);
  try {
    const r = await estados.descargar(cache, url, { urlsActivas: activas, onProgress });
    if (r && r.esBlob && r.url) return { accion: r.origen === 'disco' ? 'disco' : 'descargado', url: r.url, guardado: r.guardado !== false };
    // No se pudo descargar: si el navegador se quedó sin conexión, se salta; si no, como antes.
    if (sinConexion(nav)) return { accion: 'saltar', url: '' };
    return { accion: 'directo', url: src, error: r && r.error };
  } catch (e) {
    if (sinConexion(nav)) return { accion: 'saltar', url: '' };
    return { accion: 'directo', url: src, error: String(e && e.message || e) };
  }
}

/** Siguiente canción reproducible sin conexión: la siguiente guardada (o local). -1 si ninguna. */
export async function siguienteGuardada(cache, tracks, desde, dir = 1, origen) {
  const lista = Array.isArray(tracks) ? tracks : [];
  const n = lista.length;
  if (!n) return -1;
  for (let k = 1; k <= n; k++) {
    const i = ((desde + dir * k) % n + n) % n;
    const t = lista[i];
    if (!t || t.broken) continue;
    if (!t.src) return i; // pista sintetizada: no necesita red
    if (/^(blob:|file:|data:)/i.test(t.src)) return i;
    const url = urlDescargaPista(t.src, origen);
    if (url && cache) { try { if (await cache.estaEnDisco(url)) return i; } catch (_) {} }
  }
  return -1;
}

/**
 * «Descargar para sin conexión»: baja una sola vez cada canción de la lista que falte.
 * La lista actual queda fijada: el límite de tamaño nunca la borra.
 */
export async function descargarLista(cache, tracks, { origen, onEstado, estados = estadosDescarga } = {}) {
  const lista = (Array.isArray(tracks) ? tracks : []).filter((t) => t && t.src);
  const urls = [];
  for (const t of lista) { const u = urlDescargaPista(t.src, origen); if (u && !urls.includes(u)) urls.push(u); }
  const estado = { total: urls.length, enDisco: 0, fallidas: 0, pctActual: 0, terminado: false };
  const avisar = () => { if (typeof onEstado === 'function') { try { onEstado({ ...estado }); } catch (_) {} } };
  if (!cache || !urls.length) { estado.terminado = true; avisar(); return estado; }
  if (typeof cache.fijarUrls === 'function') cache.fijarUrls(urls);
  try { if (typeof navigator !== 'undefined' && navigator.storage && navigator.storage.persist) await navigator.storage.persist(); } catch (_) {}
  for (const t of lista) t.offlineMissing = false;
  for (const u of urls) {
    try {
      if (await cache.estaEnDisco(u)) { await estados.comprobar(cache, [{ src: u }], origen); estado.enDisco++; avisar(); continue; }
      estado.pctActual = 0;
      // Contenido largo troceado: unidad a unidad (win95-winamp-unidades.mjs), si está disponible.
      const porUnidades = typeof globalThis !== 'undefined' && globalThis.Win95WinampUnidades && globalThis.Win95WinampUnidades.descargarPistaPorUnidades;
      if (typeof porUnidades === 'function') {
        const pista = lista.find((x) => urlDescargaPista(x.src, origen) === u);
        let hecho = null;
        try { hecho = await porUnidades(pista, cache); } catch (_) { hecho = null; }
        if (hecho) {
          if (hecho.completa) estado.enDisco++;
          else { estado.fallidas++; if (pista) pista.offlineMissing = true; }
          estado.pctActual = 0;
          avisar();
          continue;
        }
      }
      const r = await estados.descargar(cache, u, {
      urlsActivas: urls,
        onProgress: (p) => { estado.pctActual = Number(p && p.pct) || 0; avisar(); },
      });
      if (r && r.esBlob && r.guardado !== false) estado.enDisco++;
      else { estado.fallidas++; const t = lista.find((x) => urlDescargaPista(x.src, origen) === u); if (t) t.offlineMissing = true; }
    } catch (_) {
      estado.fallidas++;
    }
    estado.pctActual = 0;
    avisar();
  }
  estado.terminado = true;
  avisar();
  return estado;
}

/** Cuántas canciones de la lista están ya guardadas. */
export async function contarGuardadas(cache, tracks, origen) {
  const urls = [];
  for (const t of Array.isArray(tracks) ? tracks : []) { const u = urlDescargaPista(t && t.src, origen); if (u && !urls.includes(u)) urls.push(u); }
  let enDisco = 0;
  for (const u of urls) { try { if (cache && await cache.estaEnDisco(u)) enDisco++; } catch (_) {} }
  return { enDisco, total: urls.length };
}

export function textoEstadoDescarga(e) {
  if (!e) return '';
  if (!e.total) return 'NO HAY CANCIONES PARA DESCARGAR';
  if (!e.terminado) return 'DESCARGANDO ' + Math.min(e.total, e.enDisco + 1) + '/' + e.total + (e.pctActual ? ' · ' + e.pctActual + '%' : '');
  if (e.enDisco >= e.total) return 'LISTA GUARDADA: ' + e.enDisco + '/' + e.total + ' · SUENA SIN CONEXIÓN';
  return 'GUARDADAS ' + e.enDisco + '/' + e.total + ' · ' + (e.total - e.enDisco) + ' SIN GUARDAR';
}

/** Marca en este navegador que la sesión se abrió con conexión (para abrir Win95 sin conexión). */
export function recordarSesion(storage) {
  try { (storage || localStorage).setItem(CLAVE_SESION, '1'); } catch (_) {}
}

/** Registra el trabajador sin conexión, solo para /windows95/. */
export function registrarSinConexion(nav) {
  const n = nav || (typeof navigator !== 'undefined' ? navigator : null);
  if (!n || !n.serviceWorker || typeof n.serviceWorker.register !== 'function') return Promise.resolve(null);
  // 2-ene-2027 (Carlos): interfaz guardada en local; solo se descarga lo que cambia (win95-interfaz-sw.js).
  // /win95 queda fuera del ámbito /windows95/, así que allí se registra con ámbito /win95.
  const enWin95 = typeof location !== 'undefined' && /^\/win95(\/|$)/i.test(location.pathname);
  const scope = enWin95 ? '/win95' : '/windows95/';
  return n.serviceWorker.register('/win95-interfaz-sw.js', { scope }).catch(() => null);
}

export const CACHE_SHELL = 'admira-win95-shell-v1';

/**
 * Guarda el escritorio para abrirlo sin conexión: la página y todos los ficheros propios que cargó
 * (incluidos los que se cargaron antes de que el trabajador tomara el control, en la primera visita).
 */
/* Win95 · marca persistente de cierre de sesión (2-ene-2027). No guarda contenido ni datos personales.
   Se guarda fuera de Cache Storage para que, tras cerrar sesión, no quede ninguna caché de la interfaz. */
(function (g) {
  'use strict';
  var memoria = { cerrado: false, id: '' };
  function normal(v) { return v || { cerrado: false, id: '' }; }
  function nuevoId() { return Date.now().toString(36) + '-' + Math.random().toString(36).slice(2); }
  g.win95Acceso = function (accion, idEsperado) {
    function aplicar(v) {
      v = normal(v);
      if (accion === 'cerrar') return { cerrado: true, id: nuevoId() };
      if (accion === 'abrir' && v.cerrado && v.id === idEsperado) return { cerrado: false, id: v.id };
      return v;
    }
    return new Promise(function (resolve, reject) {
      var idb;
      try { idb = g.indexedDB; } catch (_) {}
      if (!idb) { memoria = aplicar(memoria); resolve(memoria); return; }
      var r;
      try { r = idb.open('admira-win95-acceso', 1); } catch (e) { reject(e); return; }
      r.onupgradeneeded = function () {
        if (!r.result.objectStoreNames.contains('acceso')) r.result.createObjectStore('acceso');
      };
      r.onerror = function () { reject(r.error); };
      r.onsuccess = function () {
        var db = r.result;
        try {
          var tx = db.transaction('acceso', accion ? 'readwrite' : 'readonly');
          var os = tx.objectStore('acceso');
          var q = os.get('actual');
          var out;
          q.onsuccess = function () {
            out = aplicar(q.result);
            if (accion) os.put(out, 'actual');
          };
          tx.oncomplete = function () { db.close(); resolve(out); };
          tx.onerror = tx.onabort = function () { db.close(); reject(tx.error || new Error('IndexedDB')); };
        } catch (e) { db.close(); reject(e); }
      };
    });
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);

function marcaLocal() {
  try { return typeof localStorage !== 'undefined' ? localStorage.getItem('admira.win95.salida') : null; } catch (_) { return null; }
}
let colaLegada = Promise.resolve();

export async function guardarEscritorioSinConexion({ cachesApi, fetchFn, perf, origen, doc } = {}) {
  const cs = cachesApi || (typeof caches !== 'undefined' ? caches : null);
  const f = fetchFn || (typeof fetch === 'function' ? fetch.bind(globalThis) : null);
  const o = origen || location.origin;
  if (!cs || !f) return { guardados: 0 };
  const proteger = !cachesApi && typeof window !== 'undefined';
  const inicioMarca = proteger ? marcaLocal() : null;
  let inicio = null;
  try { if (proteger) inicio = await globalThis.win95Acceso(); } catch (_) { return { guardados: 0 }; }
  async function permitido() {
    if (!proteger) return true;
    try {
      if (window.__win95Salida || marcaLocal() !== inicioMarca) return false;
      const actual = await globalThis.win95Acceso();
      return !actual.cerrado && !!inicio && !inicio.cerrado && actual.id === inicio.id;
    } catch (_) { return false; }
  }
  async function limpiarSiCerrado() {
    try {
      const actual = await globalThis.win95Acceso();
      if (actual.cerrado || window.__win95Salida || marcaLocal() !== inicioMarca) {
        if (actual.cerrado) await cs.delete(CACHE_SHELL);
      }
    } catch (_) {}
  }
  if (!(await permitido())) return { guardados: 0 };
  const reglas = await import('./win95-offline-sw-lib.mjs');
  let c;
  try {
    if (proteger) {
      // Serializar con otras copias de esta página.
      const abrir = async () => {
        if (!(await permitido())) return null;
        const cache = await cs.open(CACHE_SHELL);
        if (!(await permitido())) { await limpiarSiCerrado(); return null; }
        return cache;
      };
      colaLegada = colaLegada.catch(() => {}).then(abrir);
      c = await colaLegada;
    } else c = await cs.open(CACHE_SHELL);
  } catch (_) { return { guardados: 0 }; }
  if (!c) return { guardados: 0 };
  let guardados = 0;
  const meter = async (url, tipo) => {
    try {
      if (!(await permitido())) return;
      // Reutilizar la copia que ya guardó la interfaz, sin volver a descargarla.
      let res = null;
      if (proteger && typeof cs.match === 'function') {
        try {
          const meta = await cs.match(o + '/__win95ui/estado', { cacheName: 'admira-win95-ui-meta' });
          const st = meta ? await meta.json() : null;
          if (st && st.activa) {
            const clave = tipo === 'pagina' ? reglas.PAGINA : new URL(url, o).pathname;
            res = await cs.match(o + clave, { cacheName: st.activa }) || null;
          }
        } catch (_) { res = null; }
      }
      if (!res) {
        // El propio archivo del trabajador no es contenido de la interfaz.
        if (proteger && new URL(url, o).pathname === '/win95-interfaz-sw.js') return;
        res = await f(url, { credentials: 'same-origin' });
      }
      if (!reglas.sePuedeGuardar(res, tipo)) return;
      if (tipo === 'pagina' && !(await res.clone().text()).includes('id="plw"')) return;
      if (!(await permitido())) return;
      await c.put(tipo === 'pagina' ? reglas.PAGINA : url, res);
      if (!(await permitido())) { await limpiarSiCerrado(); return; }
      guardados++;
    } catch (_) {}
  };
  await meter(o + '/windows95/', 'pagina');
  const urls = new Set();
  try {
    const p = perf || performance;
    for (const e of p.getEntriesByType('resource')) {
      if (e.responseStatus >= 400) continue;
      urls.add(e.name);
    }
  } catch (_) {}
  try {
    const d = doc || document;
    d.querySelectorAll('script[src],link[rel="stylesheet"][href]').forEach((el) => urls.add(el.src || el.href));
  } catch (_) {}
  for (const u of urls) {
    if (!(await permitido())) break;
    let x;
    try { x = new URL(u, o); } catch (_) { continue; }
    if (reglas.decidir({ method: 'GET', url: x.toString(), mode: 'cors', destination: '' }, o) !== 'fichero') continue;
    if (await c.match(x.toString())) { guardados++; continue; }
    await meter(x.toString(), 'fichero');
  }
  return { guardados };
}

function recordarSiActiva() {
  try {
    const marca = marcaLocal();
    globalThis.win95Acceso().then(function (a) {
      try {
        if (!a.cerrado && !window.__win95Salida && marcaLocal() === marca && localStorage.getItem(CLAVE_SESION) !== '1' && !document.documentElement.classList.contains('gate-locked')) recordarSesion();
      } catch (_) {}
    }).catch(function () {});
  } catch (_) {}
}

/** Arranque: registra el trabajador y, con conexión, guarda el escritorio cuando ha terminado de cargar. */
export function arrancarSinConexion() {
  const reg = registrarSinConexion();
  if (typeof window === 'undefined') return reg;
  const lanzar = () => setTimeout(() => {
    if (sinConexion()) return;
    if (window.__win95Salida) return;
    guardarEscritorioSinConexion().catch(() => {});
    recordarSiActiva();
  }, 4000);
  if (document.readyState === 'complete') lanzar();
  else window.addEventListener('load', lanzar, { once: true });
  return reg;
}
