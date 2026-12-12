/**
 * /api/win95/ideas-tag — Ideas desde etiquetas (Carlos t1584u, 12-dic-2026 21:00).
 * Cuando una pieza del Stock de admira.studio lleva la etiqueta #idea (o #idea+consejero, p. ej. #ideaSteve), el Consejo
 * le hace UN plan (una sola vez por pieza): Dream · Plan · Do · Review, consejero responsable, cómo lo abordaría cada uno,
 * primer paso y riesgos. Si no está claro quién encaja, Steve Jobs. Lógica pura en win95-idea-tag-lib.mjs.
 *
 * Dónde salta: el Stock vive en admira.studio (otro proyecto) y publica su índice en stock.admira.store/stock/index.json.
 * admira.live mira ese índice: (1) al abrir la ventana «Ideas del Consejo» de Win95 (y cada minuto mientras está abierta),
 * (2) cuando el Importer de Win95 ve publicada una importación (/api/win95/importar), y (3) con GET ?escanear=1 (sin sesión,
 * solo devuelve recuentos, una vez cada 30 s). Toda pieza nueva con #idea recibe su plan; nunca se repite.
 *   GET            → { ok, planes, base, persistencia }            (sesión de persona)
 *   GET ?escanear=1 → { ok, nuevos:[{stockId, estado, dueno}], total } (sin sesión: sin textos del plan)
 *   POST { op:"elaborar", stockId, consejero? } → rehace o crea el plan de cualquier pieza del Stock (sesión + mismo origen)
 * Solo a mano (Carlos, 12-dic-2026 23:35): la «idea» que el Stock pone de serie a lo importado NO dispara; solo «#idea»
 * escrito a mano en el comentario o título, o «#idea+consejero» (#ideaSteve…). Los planes ya hechos por la «idea» de serie
 * no se borran: se marcan con deSerie.
 * Coste: cero. El plan sale de reglas fijas (sin modelo de pago). La opinión «de viva voz» de un consejero se pide desde
 * «Nuevas Ideas» con el botón «Al consejero» que ya existe (cada plan se copia allí, carpeta «Ideas del Stock (#idea)»).
 */
import { json, sesion, mismoOrigen } from "../../_lanzadera.js";
import { KV_KEY, MAX_POR_PASADA, MAX_PLANES, CARPETA_IDEAS, detectar, marcarDeSerie, elaborarPlan, planATexto, normalizarEstado, listaPlanes, resumenDeHtml, enlaceLegible } from "../../../win95-idea-tag-lib.mjs";
import { KV_KEY as IDEAS_KEY, aplicar as aplicarIdeas, normalizarEstado as normalizarIdeas } from "../../../win95-ideas-lib.mjs";
import { STOCK_INDEX } from "./entrenar.js";

const kvDe = (env) => (env && (env.CHAT_KV || env.RECORTE_KV || env.CONSUMOS_KV)) || null;
const RATE_KEY = "win95:ideas-tag:escaneo";
const RATE_MS = 30000;
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";
let memoria = null, memoriaIdeas = null, ultimoPublico = 0;

async function leer(env) {
  const store = kvDe(env);
  if (!store) return { st: normalizarEstado(memoria), store: null };
  return { st: normalizarEstado(await store.get(KV_KEY).catch(() => null)), store };
}
async function guardar(store, st) { if (store) await store.put(KV_KEY, JSON.stringify(st)); else memoria = st; }

export async function leerIndice(f) {
  const r = await f(STOCK_INDEX, { headers: { accept: "application/json", "user-agent": "admira.live-win95-ideas" }, cf: { cacheTtl: 30 }, signal: AbortSignal.timeout(15000) });
  if (!r.ok) throw new Error("stock " + r.status);
  const d = await r.json();
  return Array.isArray(d && d.items) ? d.items : [];
}

/** Resumen público del enlace original (solo LinkedIn/YouTube; si falla, el plan se hace con título y etiquetas). */
export async function leerResumen(url, f) {
  if (!enlaceLegible(url)) return "";
  try {
    const r = await f(url, { headers: { "user-agent": UA, accept: "text/html", "accept-language": "es-ES,es;q=0.9,en;q=0.8" }, redirect: "follow", signal: AbortSignal.timeout(6000) });
    if (!r.ok) return "";
    return resumenDeHtml((await r.text()).slice(0, 400000));
  } catch (_) { return ""; }
}

/** Copia los planes a «Nuevas Ideas» (carpeta «Ideas del Stock (#idea)») para trabajarlos con el botón «Al consejero». */
export async function copiarANuevasIdeas(store, planes, ahora) {
  if (!planes.length) return {};
  let st = normalizarIdeas(store ? await store.get(IDEAS_KEY).catch(() => null) : memoriaIdeas);
  let carpeta = st.carpetas.find((c) => c.nombre === CARPETA_IDEAS);
  if (!carpeta) { const r = aplicarIdeas(st, { op: "carpeta", nombre: CARPETA_IDEAS }, { ahora }); if (!r.ok) return {}; st = r.estado; carpeta = r.item; }
  const ids = {};
  for (const p of planes) {
    const marca = "Pieza del Stock: " + p.stockId;
    const ya = st.ideas.find((i) => i.carpeta === carpeta.id && String(i.texto || "").includes(marca));
    if (ya) { ids[p.stockId] = ya.id; continue; }
    const r = aplicarIdeas(st, { op: "idea", carpeta: carpeta.id, titulo: p.titulo, texto: planATexto(p, 5800) + "\n" + marca, enlaces: [p.enlace, p.stockUrl].filter(Boolean) }, { ahora });
    if (r.ok) { st = r.estado; ids[p.stockId] = r.item.id; }
  }
  if (store) await store.put(IDEAS_KEY, JSON.stringify(st)); else memoriaIdeas = st;
  return ids;
}

/** El gancho: mira el índice del Stock y hace el plan de cada pieza nueva con #idea (una sola vez). */
export async function escanear(env, f, { ahora = Date.now(), max = MAX_POR_PASADA } = {}) {
  const { st, store } = await leer(env);
  const items = await leerIndice(f);
  const { estado, nuevas } = detectar(st, items);
  const marcados = marcarDeSerie(estado, items);
  const hechos = [];
  for (const it of nuevas.slice(0, max)) {
    const resumen = await leerResumen(it.prompt, f);
    const p = elaborarPlan(it, { resumen, ahora });
    estado.planes[p.stockId] = p; hechos.push(p);
  }
  const quedan = Math.max(0, nuevas.length - hechos.length);
  for (const it of nuevas.slice(max)) {
    const id = String(it.id);
    if (!estado.planes[id]) estado.planes[id] = { stockId: id, titulo: String(it.title || id).slice(0, 110), estado: "pendiente", creado: ahora, actualizado: ahora };
  }
  const ideas = await copiarANuevasIdeas(store, hechos, ahora).catch(() => ({}));
  for (const p of hechos) if (ideas[p.stockId]) p.ideaId = ideas[p.stockId];
  const orden = listaPlanes(estado);
  if (orden.length > MAX_PLANES) for (const p of orden.slice(MAX_PLANES)) delete estado.planes[p.stockId];
  if (hechos.length || quedan || marcados || !st.baseHecha || !st.baseManualHecha) { estado.actualizado = ahora; await guardar(store, estado); }
  return { estado, hechos, quedan, persistencia: store ? "kv" : "memoria" };
}

/** Termina los «pendiente» que quedaron de una pasada anterior (se rehacen en la siguiente). */
function pendientes(estado) { return Object.values(estado.planes).filter((p) => p.estado === "pendiente").map((p) => p.stockId); }

async function permitirPublico(store, ahora) {
  if (ahora - ultimoPublico < RATE_MS) return false;
  if (store) {
    const ult = Number(await store.get(RATE_KEY).catch(() => 0)) || 0;
    if (ahora - ult < RATE_MS) return false;
    await store.put(RATE_KEY, String(ahora), { expirationTtl: 120 }).catch(() => {});
  }
  ultimoPublico = ahora;
  return true;
}

export async function onRequestGet({ request, env, fetchImpl, fetch: fetchCtx }) {
  const f = fetchImpl || fetchCtx || fetch;
  const qp = new URL(request.url).searchParams;
  const s = await sesion(request, env, f, { escritura: false });
  if (!s.ok) {
    if (qp.get("escanear") !== "1") return json({ ok: false, error: s.error }, s.status);
    const ahora = Date.now();
    if (!(await permitirPublico(kvDe(env), ahora))) return json({ ok: true, espera: true, nuevos: [] });
    try {
      const r = await escanear(env, f, { ahora });
      return json({ ok: true, nuevos: r.hechos.map((p) => ({ stockId: p.stockId, estado: p.estado, dueno: p.dueno.persona })), quedan: r.quedan, total: Object.keys(r.estado.planes).length });
    } catch (e) { return json({ ok: false, error: "Stock no contesta (" + ((e && e.message) || "error") + ")" }, 502); }
  }
  let r, aviso = "";
  try { r = await escanear(env, f); }
  catch (e) { aviso = "No se pudo leer el Stock ahora (" + ((e && e.message) || "error") + "); se enseñan los planes guardados."; const l = await leer(env); r = { estado: l.st, hechos: [], quedan: 0, persistencia: l.store ? "kv" : "memoria" }; }
  return json({ ok: true, planes: listaPlanes(r.estado), nuevos: r.hechos.map((p) => p.stockId), pendientes: pendientes(r.estado), base: r.estado.base.length, persistencia: r.persistencia, aviso });
}

export async function onRequestPost({ request, env, fetchImpl, fetch: fetchCtx }) {
  const f = fetchImpl || fetchCtx || fetch;
  if (!mismoOrigen(request)) return json({ ok: false, error: "origen" }, 403);
  const s = await sesion(request, env, f, { escritura: true });
  if (!s.ok) return json({ ok: false, error: s.error }, s.status);
  let body;
  try { const raw = await request.text(); if (raw.length > 2000) return json({ ok: false, error: "cuerpo demasiado grande" }, 413); body = JSON.parse(raw || "{}"); }
  catch (_) { return json({ ok: false, error: "json inválido" }, 400); }
  if (!body || body.op !== "elaborar") return json({ ok: false, error: "operación desconocida" }, 400);
  const id = String(body.stockId || "");
  if (!/^[A-Za-z0-9_-]{4,64}$/.test(id)) return json({ ok: false, error: "pieza" }, 400);
  let items;
  try { items = await leerIndice(f); } catch (e) { return json({ ok: false, error: "Stock no contesta (" + ((e && e.message) || "error") + ")" }, 502); }
  const it = items.find((x) => x && String(x.id) === id);
  if (!it) return json({ ok: false, error: "esa pieza no está en el Stock" }, 404);
  const { st, store } = await leer(env);
  const ahora = Date.now();
  const forzado = /^[a-z]{2,12}$/.test(String(body.consejero || "")) ? String(body.consejero) : null;
  const p = elaborarPlan(it, { resumen: await leerResumen(it.prompt, f), ahora, forzado });
  const antes = st.planes[id];
  if (antes && antes.creado) p.creado = antes.creado;
  if (antes && antes.ideaId) p.ideaId = antes.ideaId;
  else { const ids = await copiarANuevasIdeas(store, [p], ahora).catch(() => ({})); if (ids[id]) p.ideaId = ids[id]; }
  st.planes[id] = p; st.actualizado = ahora;
  await guardar(store, st);
  return json({ ok: true, plan: p, planes: listaPlanes(st) });
}

export function _olvidarMemoria() { memoria = null; memoriaIdeas = null; ultimoPublico = 0; }
