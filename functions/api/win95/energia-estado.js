/**
 * GET /api/win95/energia-estado?id=...  (sesión personal)
 * Lectura del estado por orden y por equipo. No modifica órdenes.
 */
import { json, sesion } from "../../_lanzadera.js";
import { kvAsignacion } from "../../_win95-asignacion.js";
import { KEY_ENERGIA, normalizarEstado } from "../../../win95-energia-lib.mjs";
import { KEY_SCREENSAVER, normalizarSS } from "../../../win95-screensaver-lib.mjs";
import { derivarOrden, parsear, claveRecepcion } from "../../../win95-energia-estado-lib.mjs";

export async function onRequestGet({ request, env, fetchImpl, ahora }) {
  const t = ahora || Date.now();
  const s = await sesion(request, env, fetchImpl || fetch, { escritura: true });
  if (!s.ok || (s.tipo !== "persona" && s.tipo !== "google")) {
    return json({ ok: false, error: "sesion", detalle: "No se puede consultar el estado de las órdenes. Entra con tu cuenta personal de Google.", requiereLogin: true }, s.ok ? 403 : s.status);
  }
  const store = kvAsignacion(env);
  if (!store) return json({ ok: false, error: "energía sin almacén" }, 503);
  try {
    const e = normalizarEstado(parsear(await store.get(KEY_ENERGIA), null));
    const u = new URL(request.url);
    const ids = String(u.searchParams.get("id") || "").split(",").filter(Boolean).slice(0, 10);
    const todas = e.ordenes.filter((o) => o.accion !== "captura");
    const elegidas = ids.length ? todas.filter((o) => ids.includes(o.id)) : todas.slice(-10);
    let ss = normalizarSS(null);
    const recepciones = {};
    const pantallas = elegidas.filter((o) => o.accion === "screensaver");
    if (pantallas.length) {
      ss = normalizarSS(await store.get(KEY_SCREENSAVER));
      const claves = [];
      for (const o of pantallas) for (const pc of o.pcs || []) claves.push(claveRecepcion(o.id, String(pc).slice(-2)));
      await Promise.all(claves.map(async (k) => {
        try { const v = await store.get(k); if (v) recepciones[k] = Number(v); } catch (_) { /* se usa el resto de datos */ }
      }));
    }
    return json({ ok: true, ahora: t, ordenes: elegidas.slice().reverse().map((o) => derivarOrden(o, { ss, recepciones, modos: e.modos, ordenes: todas }, t)) });
  } catch (_) {
    return json({ ok: false, error: "No se pudo leer el estado de las órdenes." }, 503);
  }
}
