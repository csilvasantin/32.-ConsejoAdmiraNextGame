/**
 * /api/win95/screensaver — modo screensaver de Dispositivos AdmiraNeXT (Carlos, 31-12-2026 11:32).
 *   GET ?pantalla=1&pc=05&saver=consejero[&consejero=ive]  → la pantalla del screensaver (pública: solo ideas diarias y retratos públicos).
 *   GET ?datos=1&pc=05&saver=consejero                    → datos públicos que pinta la pantalla (JSON).
 *   GET ?estado=1 (sesión de persona)                     → catálogo, screensaver elegido por equipo y si está activo.
 *   GET ?cola=1 (dispositivo vigente)                     → qué tiene que hacer ESTE equipo: mostrar | cerrar | nada.
 *   POST (dispositivo vigente) { tipo: latido | mostrado | fallo | cerrado, id, detalle }
 *   POST (persona, mismo origen) { op: "elegir", elegidos: { "05": "stars" } | { todos: "consejero" } } → guarda la elección.
 *   POST (persona, mismo origen) { op: "lanzar", id, pcs, savers, quien, simulado } → uso interno desde /api/win95/energia.
 * Nunca expone fichas de consejero ni el contexto personal de Carlos. Respuestas no-store y noindex.
 */
import { json, sesion, mismoOrigen } from "../../_lanzadera.js";
import { verificar, leerCookie } from "../../_puerta.js";
import { vigente } from "../../_dispositivos.js";
import { kvAsignacion } from "../../_win95-asignacion.js";
import { KEY_ENERGIA, normalizarEstado, estadoVacio } from "../../../win95-energia-lib.mjs";
import { KV_IDEAS, normalizarDocIdeas } from "../../../ideas-consejeros-lib.mjs";
import {
  KEY_SCREENSAVER, normalizarSS, elegirSS, lanzarSS, ordenParaEquipo, resultadoSS, resumenSS,
  MODOS_QUE_QUITAN, datosPantalla, fechaMadrid, pcSS, screensaverValido, SCREENSAVER_DEFECTO, consejeroParaEquipo,
} from "../../../win95-screensaver-lib.mjs";
import { claveRecepcion } from "../../../win95-energia-estado-lib.mjs";
import { paginaScreensaver } from "../../../win95-screensaver-pagina.mjs";
import { cargarHackeoSS } from "../../../win95-screensaver-hackeo.mjs";

const memoria = { ss: null };
const NOINDEX = { "X-Robots-Tag": "noindex, nofollow, noarchive", "Cache-Control": "no-store" };

async function leerSS(env) {
  const store = kvAsignacion(env);
  if (!store) return { store: null, ss: normalizarSS(memoria.ss) };
  let raw = null;
  try { raw = await store.get(KEY_SCREENSAVER); } catch (_) { raw = null; }
  return { store, ss: normalizarSS(raw) };
}
async function guardarSS(store, ss) {
  if (store) await store.put(KEY_SCREENSAVER, JSON.stringify(ss));
  else memoria.ss = ss;
}
async function leerEnergia(env) {
  const store = kvAsignacion(env);
  if (!store) return { store: null, e: estadoVacio() };
  let raw = null;
  try { raw = await store.get(KEY_ENERGIA); } catch (_) { raw = null; }
  let e = estadoVacio();
  try { e = raw ? JSON.parse(raw) : e; } catch (_) { e = estadoVacio(); }
  return { store, e: normalizarEstado(e) };
}
async function ideas(env) {
  const store = kvAsignacion(env);
  if (!store) return normalizarDocIdeas(null);
  try { return normalizarDocIdeas(await store.get(KV_IDEAS)); } catch (_) { return normalizarDocIdeas(null); }
}
async function equipo(request, env) {
  const d = await verificar(env && env.PUERTA_FIRMA, leerCookie(request), undefined, { dispositivo: true });
  if (!d || d.t !== "dispositivo" || !(await vigente(env, d))) return null;
  const m = /^pc-(0[1-5])\.\d+$/.exec(String(d.s || ""));
  return m ? m[1] : null;
}
async function persona(request, env, f) {
  const s = await sesion(request, env, f, { escritura: true });
  if (!s.ok) return null;
  return s.tipo === "persona" || s.tipo === "google" ? s : null;
}
function conCabeceras(r) { for (const [k, v] of Object.entries(NOINDEX)) r.headers.set(k, v); return r; }


/* Anota, una sola vez por orden y equipo, que el servidor ha entregado el screensaver.
   Va en una clave aparte para no pisar el estado del screensaver. Si falla, la orden se entrega igual. */
async function anotarRecepcionScreensaver(env, pc, orden, t) {
  const store = kvAsignacion(env);
  if (!store || !orden || orden.accion !== "mostrar" || !orden.id) return;
  try {
    const k = claveRecepcion(orden.id, pc);
    if (await store.get(k)) return;
    await store.put(k, String(t), { expirationTtl: 86400 });
  } catch (_) { /* el seguimiento no debe impedir la entrega */ }
}
/** Cierra en «Últimas órdenes» la orden screensaver cuando todos sus equipos han contestado. */
async function cerrarOrdenEnergia(env, ss, ordenId, t) {
  const { store, e } = await leerEnergia(env);
  const i = e.ordenes.findIndex((o) => o.id === ordenId && o.accion === "screensaver");
  if (i < 0) return;
  const o = e.ordenes[i];
  if (o.estado !== "pendiente" && o.estado !== "recogida") return;
  const porPc = {};
  let faltan = 0;
  for (const n of o.pcs) {
    const pc = pcSS(n);
    const p = ss.pcs[pc];
    if (!p || p.ordenId !== ordenId || p.estado === "pendiente") { faltan++; continue; }
    const ok = p.estado === "mostrado" || p.estado === "cerrado";
    porPc[n] = { ok, detalle: (p.detalle || (ok ? "screensaver " + p.saver + " en pantalla" : "fallo")) + (p.consejero ? " · " + p.consejero : ""), verificado: ok, error: ok ? "" : (p.detalle || "fallo") };
  }
  if (faltan) return;
  const ok = Object.values(porPc).every((r) => r.ok);
  const nueva = { ...o, estado: ok ? "hecha" : "fallida", terminado: t, resultado: porPc, detalle_equipos: porPc, verificacion: ok ? "verificada" : "fallida", detalle: ok ? "" : "algún equipo no pudo abrir el screensaver" };
  const ordenes = e.ordenes.slice(); ordenes[i] = nueva;
  let modos = { ...(e.modos || {}) };
  if (nueva.simulado === false) for (const n of o.pcs) {
    const p = ss.pcs[pcSS(n)];
    if (!porPc[n] || !porPc[n].ok || !p || !p.activo) continue;
    const actual = modos[n];
    if (actual && MODOS_QUE_QUITAN.includes(actual.modo) && Number(actual.pedido ?? actual.t) > Number(p.pedido)) continue;
    const anterior = actual?.modo === "screensaver" ? actual.anterior : actual;
    modos[n] = { modo: "screensaver", t, ...(anterior ? { anterior } : {}) };
  }
  if (store) await store.put(KEY_ENERGIA, JSON.stringify({ ...e, ordenes, modos }));
}

/** Llamada interna desde energía, después de comprobar PIN y sesión. */
export async function lanzarDesdeEnergia(env, datos, t) {
  const { store, ss } = await leerSS(env);
  const r = lanzarSS(ss, datos, t);
  await guardarSS(store, r.estado);
  return r.porPc;
}

export async function onRequestGet({ request, env, fetchImpl, ahora }) {
  const f = fetchImpl || fetch;
  const t = ahora || Date.now();
  const u = new URL(request.url);
  if (u.searchParams.get("pantalla") === "1" || u.searchParams.get("datos") === "1") {
    const pc = pcSS(u.searchParams.get("pc")) || "";
    let saver = screensaverValido(u.searchParams.get("saver"));
    if (!saver && pc) { const { ss } = await leerSS(env); saver = ss.elegidos[pc] || SCREENSAVER_DEFECTO; }
    saver = saver || SCREENSAVER_DEFECTO;
    const fecha = /^\d{4}-\d{2}-\d{2}$/.test(u.searchParams.get("fecha") || "") ? u.searchParams.get("fecha") : fechaMadrid(t);
    const doc = await ideas(env);
    const datos = datosPantalla(doc, { pc, saver, consejero: String(u.searchParams.get("consejero") || ""), fecha });
    if (u.searchParams.get("datos") === "1") return conCabeceras(json(datos));
    return conCabeceras(new Response(paginaScreensaver(await cargarHackeoSS(datos, request, env)), { status: 200, headers: { "Content-Type": "text/html; charset=utf-8" } }));
  }
  if (u.searchParams.get("cola") === "1") {
    const pc = await equipo(request, env);
    if (!pc) return conCabeceras(json({ ok: false, error: "sesion" }, 401));
    const { ss } = await leerSS(env);
    const { e } = await leerEnergia(env);
    const orden = ordenParaEquipo(ss, pc, e.modos || {}, t);
    if (orden.accion === "mostrar") {
      const pendienteSS = ss.pcs[pc];
      if (pendienteSS && pendienteSS.ordenId === orden.id && pendienteSS.estado === "pendiente") await anotarRecepcionScreensaver(env, pc, orden, t);
      const fecha = fechaMadrid(t);
      if (orden.saver === "consejero") {
        const dd = datosPantalla(await ideas(env), { pc, saver: "consejero", fecha });
        orden.consejero = dd.consejero ? dd.consejero.id : "";
      } else orden.consejero = "";
      orden.url = "/api/win95/screensaver?pantalla=1&pc=" + pc + "&saver=" + encodeURIComponent(orden.saver) + (orden.consejero ? "&consejero=" + orden.consejero : "");
    }
    return conCabeceras(json({ ok: true, pc, orden }));
  }
  if (u.searchParams.get("estado") === "1") {
    const s = await sesion(request, env, f, { escritura: false });
    if (!s.ok || (s.tipo !== "persona" && s.tipo !== "google")) return conCabeceras(json({ ok: false, error: "sesion" }, s.ok ? 403 : s.status));
    const { ss } = await leerSS(env);
    const { e } = await leerEnergia(env);
    return conCabeceras(json({ ok: true, ...resumenSS(ss, t, e.modos || {}) }));
  }
  return conCabeceras(json({ ok: false, error: "petición no válida" }, 400));
}

export async function onRequestPost({ request, env, ahora }) {
  const t = ahora || Date.now();
  if (!mismoOrigen(request)) return json({ ok: false, error: "origen" }, 403);
  const raw = await request.text();
  if (raw.length > 4000) return json({ ok: false, error: "datos" }, 413);
  let b; try { b = JSON.parse(raw || "{}"); } catch { return json({ ok: false, error: "datos" }, 400); }
  if (!b || typeof b !== "object") return json({ ok: false, error: "datos" }, 400);
  const tipo = String(b.tipo || "");
  if (["latido", "mostrado", "fallo", "cerrado"].includes(tipo)) {
    const pc = await equipo(request, env);
    if (!pc) return json({ ok: false, error: "sesion" }, 401);
    const { store, ss } = await leerSS(env);
    if (tipo === "latido") { ss.latidos[pc] = t; await guardarSS(store, ss); return conCabeceras(json({ ok: true })); }
    const r = resultadoSS(ss, pc, { ...b, tipo }, t);
    if (!r.ok) return json({ ok: false, error: "orden desconocida" }, 409);
    await guardarSS(store, r.estado);
    if (tipo !== "cerrado") { try { await cerrarOrdenEnergia(env, r.estado, String(b.id || ""), t); } catch (_) {} }
    return conCabeceras(json({ ok: true }));
  }
  if (String(b.op || "") === "elegir") {
    if (!await persona(request, env, fetch)) return json({ ok: false, error: "sesion" }, 403);
    const { store, ss } = await leerSS(env);
    const r = elegirSS(ss, b.elegidos);
    if (!r.ok) return json({ ok: false, error: r.error }, 400);
    await guardarSS(store, r.estado);
    return conCabeceras(json({ ok: true, ...resumenSS(r.estado, t) }));
  }
  return json({ ok: false, error: "petición no válida" }, 400);
}
