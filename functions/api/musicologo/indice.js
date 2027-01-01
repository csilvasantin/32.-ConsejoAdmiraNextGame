/**
 * GET/POST /api/musicologo/indice — índice persistente de tiempos por contenido de El Musicólogo (24-12-2026, Carlos).
 *
 * GET  /api/musicologo/indice              → { ok, indices: [índice…] } (todos los contenidos guardados)
 * GET  /api/musicologo/indice?id=<id>      → { ok, indice } (uno; vacío si aún no hay nada)
 * GET  /api/musicologo/indice?id=<id>&capitulos=1[&duracion=] → si el contenido tiene capítulos (YouTube o copia de
 *        respaldo), los guarda de golpe con sus inicios y fines exactos y devuelve el índice.
 * POST /api/musicologo/indice              → cuerpo { idContenido, tituloContenido?, duracionSeg?, canciones?: [...], capitulos?: [...] }
 *        fusiona y devuelve { ok, indice }.
 *
 * Almacenamiento: KV de admira.live (RECORTE_KV → CHAT_KV → CONSUMOS_KV), clave musicologo:indice:v1:<idContenido>.
 * Misma sesión que /api/musicologo/escuchar (persona, agente, kiosco o dispositivo vigente del AdmiraNeXT).
 */
import { verificar, leerCookie } from "../../_puerta.js";
import { vigente as vigenteDispositivo } from "../../_dispositivos.js";
import { emailGoogle } from "../../../chat-hilo-lib.mjs";
import * as capitulosLib from "../../../win95-musicologo-capitulos-lib.mjs";
import {
  PREFIJO_KV, CLAVE_LISTA_KV, MAX_CONTENIDOS_LISTA, idContenidoSeguro, normalizarIndice, indiceVacio,
  fusionarCanciones, cancionesDeCapitulos,
} from "../../../win95-musicologo-indice-lib.mjs";

const { idYoutubeDe, idStockDe, capitulosDeYoutube, partirCapitulo } = capitulosLib;
const STOCK_INDEX = "https://stock.admira.store/stock/index.json";
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";
const HEADERS = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "private, no-store",
  "x-content-type-options": "nosniff",
  "x-robots-tag": "noindex, nofollow",
};
const MAX_BODY = 256 * 1024;

function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: HEADERS });
}

async function autorizado(request, env) {
  const d = await verificar(env && env.PUERTA_FIRMA, leerCookie(request), undefined, { dispositivo: true });
  if (d && d.t === "dispositivo") return await vigenteDispositivo(env, d);
  if (d) return true;
  return !!(await emailGoogle(request, env));
}

const kv = (env) => (env && (env.RECORTE_KV || env.CHAT_KV || env.CONSUMOS_KV)) || null;

async function leerJSON(store, k) {
  if (!store) return null;
  try { const raw = await store.get(k); return raw ? JSON.parse(raw) : null; } catch { return null; }
}

async function leerIndice(env, id) {
  return normalizarIndice(await leerJSON(kv(env), PREFIJO_KV + id), id);
}

async function guardarIndice(env, indice) {
  const store = kv(env);
  if (!store) return false;
  await store.put(PREFIJO_KV + indice.idContenido, JSON.stringify(indice));
  const lista = await leerJSON(store, CLAVE_LISTA_KV);
  const ids = Array.isArray(lista) ? lista.filter((x) => x !== indice.idContenido) : [];
  ids.push(indice.idContenido);
  await store.put(CLAVE_LISTA_KV, JSON.stringify(ids.slice(-MAX_CONTENIDOS_LISTA)));
  return true;
}

// ---- Capítulos del vídeo original (misma fuente que /api/musicologo/capitulos) ----
let stockCache = { at: 0, mapa: null };
async function videoDeStock(id, f) {
  if (!stockCache.mapa || Date.now() - stockCache.at > 10 * 60 * 1000) {
    const r = await f(STOCK_INDEX, { headers: { accept: "application/json", "user-agent": "admira.live-musicologo/1.0" }, cf: { cacheTtl: 300 }, signal: AbortSignal.timeout(15000) });
    if (!r.ok) throw new Error("stock " + r.status);
    const d = await r.json();
    const mapa = new Map();
    for (const it of (d && d.items) || []) if (it && it.id) mapa.set(String(it.id), it);
    stockCache = { at: Date.now(), mapa };
  }
  const it = stockCache.mapa.get(id);
  if (!it) return "";
  return idYoutubeDe(it.prompt) || idYoutubeDe(it.comment) || idYoutubeDe(it.externalRef) || "";
}

export async function capitulosDeContenido(id, f = fetch) {
  let video = "";
  let capitulos = [];
  let temporal = false;
  try {
    video = await videoDeStock(id, f);
    if (video) {
      const r = await capitulosLib.leerCapitulosYoutube(video, f);
      capitulos = r.capitulos;
      temporal = r.temporal;
    }
  } catch { /* se prueba la copia de respaldo */ temporal = true; }
  if (capitulos.length < 2 && typeof capitulosLib.capitulosRespaldo === "function") {
    const rb = capitulosLib.capitulosRespaldo(id, video);
    if (rb && rb.capitulos && rb.capitulos.length >= 2) { capitulos = rb.capitulos; video = video || rb.video; }
  }
  return { video, capitulos, ...(temporal && capitulos.length < 2 ? { temporal: true } : {}) };
}

/** Conserva los capítulos encontrados por el segmentador en el índice existente, en el almacén que este lee. */
export async function guardarCapitulosSegmentador(env, almacen, id, capitulos, meta = {}) {
  const guardarEn = async (store) => {
    if (!store || typeof store.put !== "function") return;
    try {
      const previo = normalizarIndice(await leerJSON(store, PREFIJO_KV + id), id);
      const yaEstaban = previo.canciones.filter((c) => c.fuente === "capitulos").length;
      if (yaEstaban >= capitulos.length) return;
      const nuevo = fusionarCanciones(previo, cancionesDeCapitulos(capitulos, Number(meta.duracionSeg) || previo.duracionSeg || 0, partirCapitulo), { idContenido: id, ...meta });
      await store.put(PREFIJO_KV + id, JSON.stringify(nuevo));
      const lista = await leerJSON(store, CLAVE_LISTA_KV);
      const ids = Array.isArray(lista) ? lista.filter((x) => x !== id) : [];
      ids.push(id);
      await store.put(CLAVE_LISTA_KV, JSON.stringify(ids.slice(-MAX_CONTENIDOS_LISTA)));
    } catch { /* los capítulos se siguen mostrando aunque no se puedan guardar */ }
  };
  const principal = kv(env);
  await guardarEn(almacen);
  if (principal && principal !== almacen) await guardarEn(principal);
}

async function indexarCapitulos(env, id, capitulos, meta) {
  const previo = await leerIndice(env, id);
  const canciones = cancionesDeCapitulos(capitulos, Number(meta.duracionSeg) || previo.duracionSeg || 0, partirCapitulo);
  const yaEstaban = previo.canciones.filter((c) => c.fuente === "capitulos").length;
  if (yaEstaban >= canciones.length && canciones.length) return previo;
  const nuevo = fusionarCanciones(previo, canciones, { idContenido: id, ...meta });
  await guardarIndice(env, nuevo);
  return nuevo;
}

export async function onRequestGet({ request, env }) {
  if (!(await autorizado(request, env))) return json({ ok: false, error: "sesion" }, 401);
  const url = new URL(request.url);
  const idRaw = url.searchParams.get("id");
  if (idRaw == null) {
    const store = kv(env);
    const lista = await leerJSON(store, CLAVE_LISTA_KV);
    const ids = Array.isArray(lista) ? lista : [];
    const indices = [];
    for (const id of ids) {
      const idx = await leerIndice(env, id);
      if (idx.canciones.length) indices.push(idx);
    }
    return json({ ok: true, indices, almacen: store ? "kv" : "sin-kv" });
  }
  const id = idContenidoSeguro(idRaw);
  if (!id) return json({ ok: false, motivo: "id" }, 400);
  let indice = await leerIndice(env, id);
  let capitulos = 0;
  if (/^(1|true|si)$/i.test(url.searchParams.get("capitulos") || "") && indice.canciones.filter((c) => c.fuente === "capitulos").length < 2) {
    const stockId = idStockDe(id, "") || id;
    const r = await capitulosDeContenido(stockId);
    capitulos = r.capitulos.length;
    if (capitulos >= 2) {
      indice = await indexarCapitulos(env, id, r.capitulos, { duracionSeg: Number(url.searchParams.get("duracion")) || 0, tituloContenido: url.searchParams.get("titulo") || "" });
    }
  }
  return json({ ok: true, indice, capitulos });
}

export async function onRequestPost({ request, env }) {
  if (!(await autorizado(request, env))) return json({ ok: false, error: "sesion" }, 401);
  const largo = Number(request.headers.get("content-length") || 0);
  if (largo > MAX_BODY) return json({ ok: false, motivo: "grande" }, 413);
  let body;
  try { body = await request.json(); } catch { return json({ ok: false, motivo: "json" }, 400); }
  const id = idContenidoSeguro(body && body.idContenido);
  if (!id) return json({ ok: false, motivo: "id" }, 400);
  const meta = { idContenido: id, tituloContenido: body.tituloContenido || "", duracionSeg: Number(body.duracionSeg) || 0 };
  let nuevas = [];
  if (Array.isArray(body.capitulos) && body.capitulos.length) nuevas = nuevas.concat(cancionesDeCapitulos(body.capitulos, meta.duracionSeg, partirCapitulo));
  if (Array.isArray(body.canciones)) nuevas = nuevas.concat(body.canciones);
  else if (body.cancion && typeof body.cancion === "object") nuevas.push(body.cancion);
  if (body.cargarCapitulos && !nuevas.some((c) => c.fuente === "capitulos")) {
    const r = await capitulosDeContenido(idStockDe(id, "") || id);
    if (r.capitulos.length >= 2) nuevas = cancionesDeCapitulos(r.capitulos, meta.duracionSeg, partirCapitulo).concat(nuevas.filter((c) => c.fuente !== "capitulos"));
  }
  const previo = await leerIndice(env, id);
  const indice = nuevas.length || meta.tituloContenido || meta.duracionSeg
    ? fusionarCanciones(previo, nuevas, meta)
    : (previo.idContenido ? previo : indiceVacio(id));
  const guardado = nuevas.length || meta.tituloContenido || meta.duracionSeg ? await guardarIndice(env, indice) : !!kv(env);
  return json({ ok: true, indice, guardado, almacen: kv(env) ? "kv" : "sin-kv" });
}

export function onRequest() {
  return json({ ok: false, error: "metodo" }, 405);
}
