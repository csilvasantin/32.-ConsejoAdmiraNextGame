/**
 * El Musicólogo · índice de tiempos por contenido, lado navegador (24-12-2026).
 * Caché local inmediata (localStorage) + copia persistente en /api/musicologo/indice (KV del servidor).
 * Lo usan El Musicólogo (win95-musicologo-ui.mjs) y la lista de Winamp (windows95/apps/winamp.js).
 */
import {
  idContenidoDePista, idContenidoSeguro, leerIndiceLocal, guardarIndiceLocal, leerCacheLocal, normalizarIndice,
  fusionarCanciones, cancionEnSegundo,
} from "./win95-musicologo-indice-lib.mjs";

export { idContenidoDePista, cancionEnSegundo };

const EVENTO = "admira-musicologo-indice";
const enCurso = new Map(); // id → Promise
const capitulosPedidos = new Map(); // id → at
const oyentes = new Set();

const almacen = () => { try { return window.localStorage; } catch { return null; } };

function avisar(indice) {
  for (const f of oyentes) { try { f(indice); } catch { /* noop */ } }
  try { window.dispatchEvent(new CustomEvent(EVENTO, { detail: { idContenido: indice && indice.idContenido } })); } catch { /* noop */ }
}

export function alCambiarIndice(f) {
  oyentes.add(f);
  return () => oyentes.delete(f);
}

/** Índice local (síncrono) de un contenido, o null. */
export function indiceLocal(id) {
  const k = idContenidoSeguro(id);
  return k ? leerIndiceLocal(almacen(), k) : null;
}

export function todosLosIndicesLocales() {
  const d = leerCacheLocal(almacen());
  return Object.keys(d).map((k) => normalizarIndice(d[k], k));
}

function adoptar(remoto) {
  if (!remoto || !remoto.idContenido) return null;
  const local = leerIndiceLocal(almacen(), remoto.idContenido);
  let idx = normalizarIndice(remoto, remoto.idContenido);
  // Lo que solo está en local (sin conexión al guardar) se vuelve a fusionar para no perderlo.
  if (local && local.canciones.length) {
    const faltan = local.canciones.filter((c) => !idx.canciones.some((r) => Math.abs(r.inicioSeg - c.inicioSeg) < 2));
    if (faltan.length) idx = fusionarCanciones(idx, faltan, { idContenido: idx.idContenido });
  }
  guardarIndiceLocal(almacen(), idx);
  avisar(idx);
  return idx;
}

/** Trae el índice del servidor (y, si se pide, indexa de golpe los capítulos del recopilatorio). */
export function cargarIndice(id, opts = {}) {
  const k = idContenidoSeguro(id);
  if (!k) return Promise.resolve(null);
  const clave = k + (opts.capitulos ? ":cap" : "");
  if (enCurso.has(clave)) return enCurso.get(clave);
  const p = (async () => {
    try {
      const q = new URLSearchParams({ id: k });
      if (opts.capitulos) {
        const ultimo = capitulosPedidos.get(k) || 0;
        if (Date.now() - ultimo < 10 * 60 * 1000 && !opts.forzar) q.delete("capitulos");
        else { q.set("capitulos", "1"); capitulosPedidos.set(k, Date.now()); }
      }
      if (opts.duracionSeg > 0) q.set("duracion", String(Math.round(opts.duracionSeg)));
      if (opts.titulo) q.set("titulo", String(opts.titulo).slice(0, 200));
      const r = await fetch("/api/musicologo/indice?" + q.toString(), { credentials: "same-origin", cache: "no-store", signal: AbortSignal.timeout(20000) });
      if (!r.ok) return indiceLocal(k);
      const d = await r.json().catch(() => null);
      return d && d.ok && d.indice ? adoptar(d.indice) : indiceLocal(k);
    } catch {
      return indiceLocal(k);
    } finally {
      enCurso.delete(clave);
    }
  })();
  enCurso.set(clave, p);
  return p;
}

/** Trae todos los índices guardados (para desplegar la lista de Winamp aunque se analizada en otro equipo). */
export async function cargarTodos() {
  try {
    const r = await fetch("/api/musicologo/indice", { credentials: "same-origin", cache: "no-store", signal: AbortSignal.timeout(20000) });
    if (!r.ok) return todosLosIndicesLocales();
    const d = await r.json().catch(() => null);
    if (d && d.ok && Array.isArray(d.indices)) for (const i of d.indices) adoptar(i);
  } catch { /* sin red: queda lo local */ }
  return todosLosIndicesLocales();
}

/** Guarda/fusiona canciones: primero en local (inmediato), luego en el servidor. */
export async function guardarCanciones(contenido, canciones) {
  const k = idContenidoSeguro(contenido && contenido.idContenido);
  if (!k) return null;
  const lista = (Array.isArray(canciones) ? canciones : [canciones]).filter(Boolean);
  const previo = leerIndiceLocal(almacen(), k);
  const local = fusionarCanciones(previo, lista, { idContenido: k, tituloContenido: contenido.tituloContenido, duracionSeg: contenido.duracionSeg });
  guardarIndiceLocal(almacen(), local);
  avisar(local);
  try {
    const r = await fetch("/api/musicologo/indice", {
      method: "POST",
      credentials: "same-origin",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ idContenido: k, tituloContenido: contenido.tituloContenido || "", duracionSeg: Number(contenido.duracionSeg) || 0, canciones: lista }),
      signal: AbortSignal.timeout(15000),
    });
    if (r.ok) {
      const d = await r.json().catch(() => null);
      if (d && d.ok && d.indice && d.guardado) return adoptar(d.indice);
    }
  } catch { /* queda en local */ }
  return local;
}

/**
 * Canción ya indexada en el segundo t del contenido (síncrono, caché local). Devuelve null si ese tramo no está indexado.
 */
export function cancionIndexadaEn(id, t) {
  const idx = indiceLocal(id);
  return idx ? cancionEnSegundo(idx, t) : null;
}
