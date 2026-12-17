/**
 * /api/win95/hackeo — control del hackeo de AdmiraNeXT01–05 (Carlos t1297u, 3-dic-2026).
 *   GET  (sesión) → { activo, sesion, velocidad, pausa, pcs, proyectos, conectados, ... }
 *        Lo consulta cada AdmiraNeXT (Win95) cada pocos segundos para abrir/cerrar su vista y seguir velocidad y proyecto.
 *   POST (sesión) { accion: "latido", pc } → «este AdmiraNeXT está escuchando» (lo ve el lanzador).
 *   POST (sesión de persona, mismo origen) { accion: lanzar | parar | velocidad | pausa | proyecto, ... } → lo manda el lanzador.
 * Nunca público: /api/* se abre con la cookie de la puerta o la sesión de Google (nada sin login).
 * Sin IPs, MACs, correos ni secretos en el estado ni en las respuestas. Lógica pura: win95-hackeo-lib.mjs.
 */
import { json, sesion, mismoOrigen } from "../../_lanzadera.js";
import { verificar, leerCookie } from "../../_puerta.js";
import { emailGoogle, nombreDeEmail } from "../../../chat-hilo-lib.mjs";
import { kvAsignacion } from "../../_win95-asignacion.js";
import { KEY_HACKEO, estadoVacio, normalizarEstado, aplicarOrden, resumenPublico, normalizarPc } from "../../../win95-hackeo-lib.mjs";

const MAX_CUERPO = 2000;

async function leer(env) {
  const store = kvAsignacion(env);
  if (!store) return { store: null, estado: estadoVacio() };
  try {
    const raw = await store.get(KEY_HACKEO);
    return { store, estado: normalizarEstado(raw ? (typeof raw === "string" ? JSON.parse(raw) : raw) : null) };
  } catch (e) { return { store, estado: estadoVacio() }; }
}

async function nombreDeSesion(request, env, f) {
  let email = "";
  try { const d = await verificar(env && env.PUERTA_FIRMA, leerCookie(request)); if (d && typeof d.s === "string" && d.s.includes("@")) email = d.s; } catch (e) { /* sin cookie */ }
  if (!email) { try { email = (await emailGoogle(request, env, f)) || ""; } catch (e) { email = ""; } }
  return email ? nombreDeEmail(email) : "";
}

export async function onRequestGet({ request, env, fetchImpl, ahora }) {
  const f = fetchImpl || fetch;
  const s = await sesion(request, env, f, { dispositivo: true });   // un AdmiraNeXT con su credencial de dispositivo puede LEER
  if (!s.ok) return json({ ok: false, error: s.error }, s.status);
  const { estado } = await leer(env);
  return json(resumenPublico(estado, ahora || Date.now()));
}

export async function onRequestPost({ request, env, fetchImpl, ahora }) {
  const f = fetchImpl || fetch;
  const t = ahora || Date.now();
  const crudo = await request.text();
  if (crudo.length > MAX_CUERPO) return json({ ok: false, error: "cuerpo demasiado grande" }, 413);
  let b;
  try { b = JSON.parse(crudo || "{}"); } catch (e) { return json({ ok: false, error: "json inválido" }, 400); }
  if (!b || typeof b !== "object") return json({ ok: false, error: "json inválido" }, 400);
  const latido = String(b.accion || "").toLowerCase() === "latido";
  if (!mismoOrigen(request)) return json({ ok: false, error: "origen" }, 403);
  const s = await sesion(request, env, f, { escritura: !latido, dispositivo: latido });
  if (!s.ok) return json({ ok: false, error: s.error }, s.status);
  // Un dispositivo solo da latido de SU equipo (nunca manda órdenes ni habla por otro).
  if (s.tipo === 'dispositivo' && (!latido || normalizarPc(b.pc) !== s.pc)) return json({ ok: false, error: 'equipo' }, 403);
  const { store, estado } = await leer(env);
  if (!store) return json({ ok: false, error: "hackeo sin almacén" }, 503);
  const quien = latido ? "" : await nombreDeSesion(request, env, f);
  const r = aplicarOrden(estado, b, t, quien);
  if (!r.ok) return json({ ok: false, error: r.error }, 400);
  await store.put(KEY_HACKEO, JSON.stringify(r.estado));
  return json(resumenPublico(r.estado, t));
}
