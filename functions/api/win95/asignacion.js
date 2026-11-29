/**
 * /api/win95/asignacion — asignación de ordenador y agente de la Bandeja (Carlos t1228u / t1229u).
 *   GET  → ordenadores (MacStudio, MacMini, MacBookPro14, MacBookPro16), cada uno con on/off,
 *          y los 4 DeepAgents con on/off y entrega CLI | app de escritorio. Incluye los destinos vigentes.
 *   POST { ordenadores?, asignaciones?, temporizador?: { activo, minutos: { Trinity: 0, Neo: 15, Oraculo: 30, Morfeo: 45 } } }
 *        o { asignaciones: [{ ordenador, agente, activo, entrega }, …] } → guarda y devuelve el resumen.
 *        El temporizador (t1230u) reparte la misión automática de cada hora: por defecto Trinity :00,
 *        Neo :15, Oráculo :30, Morfeo :45. Se puede apagar y los minutos se editan en Herramientas.
 * Detrás del login (cookie de la puerta o sesión de Google), igual que /api/win95/sugerencias.
 * POST solo mismo origen. Sin almacén KV → 503.
 */
import { json, sesion, mismoOrigen } from "../../_lanzadera.js";
import { contieneSecretoArq } from "../../../win95-arquitecto-lib.mjs";
import { normalizarConfig, resumenAsignacion } from "../../../win95-asignacion-lib.mjs";
import { kvAsignacion, leerAsignacion, guardarAsignacion } from "../../_win95-asignacion.js";

export async function onRequestGet({ request, env, fetchImpl }) {
  const f = fetchImpl || fetch;
  const s = await sesion(request, env, f);
  if (!s.ok) return json({ ok: false, error: s.error }, s.status);
  if (!kvAsignacion(env)) return json({ ok: false, error: "asignación sin almacén" }, 503);
  const cuerpo = resumenAsignacion(await leerAsignacion(env));
  if (contieneSecretoArq(JSON.stringify(cuerpo))) return json({ ok: false, error: "respuesta retenida por precaución (posible secreto)" }, 200);
  return json(cuerpo);
}

export async function onRequestPost({ request, env, fetchImpl }) {
  const f = fetchImpl || fetch;
  if (!mismoOrigen(request)) return json({ ok: false, error: "origen" }, 403);
  const s = await sesion(request, env, f, { escritura: true });
  if (!s.ok) return json({ ok: false, error: s.error }, s.status);
  if (!kvAsignacion(env)) return json({ ok: false, error: "asignación sin almacén" }, 503);
  const crudo = await request.text();
  if (crudo.length > 8000) return json({ ok: false, error: "cuerpo demasiado grande" }, 413);
  let b;
  try { b = JSON.parse(crudo || "{}"); } catch (e) { return json({ ok: false, error: "json inválido" }, 400); }
  if (b.restaurar === true) {
    const guardado = await guardarAsignacion(env, null);
    const cuerpo = resumenAsignacion(guardado);
    if (contieneSecretoArq(JSON.stringify(cuerpo))) return json({ ok: false, error: "respuesta retenida por precaución (posible secreto)" }, 200);
    return json({ ok: true, restaurado: true, ...cuerpo });
  }
  const actual = await leerAsignacion(env);
  const mezcla = { v: 1, ordenadores: { ...actual.ordenadores }, asignaciones: { ...actual.asignaciones }, temporizador: { ...actual.temporizador } };
  if (b.ordenadores && typeof b.ordenadores === "object") mezcla.ordenadores = { ...mezcla.ordenadores, ...b.ordenadores };
  if (Array.isArray(b.asignaciones)) {
    mezcla.asignaciones = Object.entries(actual.asignaciones).map(([id, v]) => ({ destino: id, ...v })).concat(b.asignaciones);
  } else if (b.asignaciones && typeof b.asignaciones === "object") {
    mezcla.asignaciones = { ...actual.asignaciones, ...b.asignaciones };
  }
  if (b.temporizador && typeof b.temporizador === "object") mezcla.temporizador = { ...actual.temporizador, ...b.temporizador, minutos: { ...(actual.temporizador && actual.temporizador.minutos), ...((b.temporizador && b.temporizador.minutos) || {}) } };
  if (!b.ordenadores && !b.asignaciones && !b.temporizador) return json({ ok: false, error: "nada que cambiar" }, 400);
  const guardado = await guardarAsignacion(env, normalizarConfig(mezcla));
  const cuerpo = resumenAsignacion(guardado);
  if (contieneSecretoArq(JSON.stringify(cuerpo))) return json({ ok: false, error: "respuesta retenida por precaución (posible secreto)" }, 200);
  return json({ ok: true, ...cuerpo });
}
