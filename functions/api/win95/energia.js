/**
 * /api/win95/energia — Encender / Apagar AdmiraNeXT01–05 con PIN (Carlos t1273u / t1274u / t1280u).
 *   GET  (sesión) → estado público: energía de cada PC (latido del ejecutor), modo, bloqueo, últimas órdenes.
 *   POST (sesión de persona, mismo origen) { accion: encender|apagar, pcs: [...], pin, confirmar, simulado }
 *        PIN contra hash PBKDF2 (WIN95_ENERGIA_PIN_HASH), tiempo constante, 5 fallos/15 min → bloqueo 15 min.
 *        Solo AdmiraNeXT01..05. Con WIN95_ENERGIA_REAL=1 la orden es real salvo que pida simulación. Registro de quién y cuándo.
 *   GET  ?cola=1 (llave de máquina) → órdenes pendientes para el ejecutor de la LAN de Planeta.
 *   POST (llave de máquina) { tipo: "resultado"|"latido", ... } → el ejecutor informa.
 * El navegador nunca toca la red de Planeta: solo encola. Sin IP, MAC, usuarios ni secretos en respuestas.
 */
import { json, sesion, mismoOrigen } from "../../_lanzadera.js";
import { igualConstante } from "../../../win95-contador-lib.mjs";
import { contieneSecretoArq } from "../../../win95-arquitecto-lib.mjs";
import { kvAsignacion } from "../../_win95-asignacion.js";
import { llaveControlValida } from "./control.js";
import {
  KEY_ENERGIA, estadoVacio, normalizarEstado, normalizarOrden, pinValido, pinConfigurado,
  bloqueado, registrarFallo, limpiarFallos, intentosRestantes, encolar, anotarRechazo,
  colaEjecutor, aplicarResultado, aplicarLatido, resumenPublico, caducarPendientes,
} from "../../../win95-energia-lib.mjs";

const enc = new TextEncoder();
async function sha(s) {
  const b = await crypto.subtle.digest("SHA-256", enc.encode(String(s)));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
}

/** Llave del ejecutor: la dedicada WIN95_ENERGIA_SECRET si existe, o las de máquina de /control. */
export async function llaveEjecutorValida(request, env) {
  const propia = String((env && env.WIN95_ENERGIA_SECRET) || "").trim();
  if (propia.length >= 32) {
    const auth = String(request.headers.get("Authorization") || "");
    const cand = (auth.startsWith("Bearer ") ? auth.slice(7) : request.headers.get("X-Win95-Energia") || "").trim();
    if (cand.length >= 32 && igualConstante(await sha(cand), await sha(propia))) return true;
  }
  return llaveControlValida(request, env);
}

const modoReal = (env) => String((env && env.WIN95_ENERGIA_REAL) || "").trim() === "1";
const hashPin = (env) => String((env && env.WIN95_ENERGIA_PIN_HASH) || "").trim();

async function leer(env) {
  const store = kvAsignacion(env);
  if (!store) return { ok: false, error: "energía sin almacén", status: 503 };
  let raw = null;
  try { raw = await store.get(KEY_ENERGIA); } catch (e) { return { ok: true, estado: estadoVacio(), store }; }
  let e = estadoVacio();
  try { e = raw ? JSON.parse(raw) : e; } catch (err) { e = estadoVacio(); }
  return { ok: true, estado: normalizarEstado(e), store };
}
async function guardar(store, estado) { if (store) await store.put(KEY_ENERGIA, JSON.stringify(estado)); return estado; }

function limpio(cuerpo, status = 200) {
  if (contieneSecretoArq(JSON.stringify(cuerpo))) return json({ ok: false, error: "respuesta retenida por precaución (posible secreto)" }, 200);
  return json(cuerpo, status);
}

export async function onRequestGet({ request, env, fetchImpl, ahora }) {
  const f = fetchImpl || fetch;
  const t = ahora || Date.now();
  const url = new URL(request.url);
  const esCola = url.searchParams.get("cola") === "1" || url.searchParams.get("cola") === "true";
  const leido = await leer(env);
  if (!leido.ok) return json({ ok: false, error: leido.error }, leido.status);
  if (esCola) {
    if (!await llaveEjecutorValida(request, env)) return json({ ok: false, error: "sesion" }, 401);
    const base = caducarPendientes(leido.estado, t);
    const { pendientes, estado } = colaEjecutor(base, t);
    if (estado !== leido.estado) await guardar(leido.store, estado);
    return limpio({ ok: true, modo: modoReal(env) ? "real" : "simulacion", pendientes });
  }
  const s = await sesion(request, env, f);
  if (!s.ok) return json({ ok: false, error: s.error }, s.status);
  const estado = caducarPendientes(leido.estado, t);
  if (estado !== leido.estado) await guardar(leido.store, estado);
  const cuerpo = resumenPublico(estado, t, { pinListo: pinConfigurado(hashPin(env)), real: modoReal(env) });
  const id = String(url.searchParams.get("id") || "").trim();
  if (id) cuerpo.orden = cuerpo.ordenes.find((o) => o.id === id) || null;
  return limpio(cuerpo);
}

export async function onRequestPost({ request, env, fetchImpl, ahora }) {
  const f = fetchImpl || fetch;
  const t = ahora || Date.now();
  const crudo = await request.text();
  if (crudo.length > 4000) return json({ ok: false, error: "cuerpo demasiado grande" }, 413);
  let b;
  try { b = JSON.parse(crudo || "{}"); } catch (e) { return json({ ok: false, error: "json inválido" }, 400); }
  if (!b || typeof b !== "object") return json({ ok: false, error: "json inválido" }, 400);
  const tipo = String(b.tipo || "").toLowerCase();
  const leido = await leer(env);
  if (!leido.ok) return json({ ok: false, error: leido.error }, leido.status);

  if (tipo === "resultado" || tipo === "latido") {
    if (!await llaveEjecutorValida(request, env)) return json({ ok: false, error: "sesion" }, 401);
    if (tipo === "latido") {
      await guardar(leido.store, aplicarLatido(leido.estado, b, t));
      return limpio({ ok: true });
    }
    const r = aplicarResultado(leido.estado, b, t);
    if (!r.ok) return json({ ok: false, error: r.error }, 400);
    await guardar(leido.store, r.estado);
    return limpio({ ok: true, id: r.orden.id, estado: r.orden.estado });
  }

  // Orden de persona: login de escritura + mismo origen + PIN + lista cerrada.
  if (!mismoOrigen(request)) return json({ ok: false, error: "origen" }, 403);
  const s = await sesion(request, env, f, { escritura: true });
  if (!s.ok) return json({ ok: false, error: s.error }, s.status);
  const quien = s.tipo === "google" ? "sesión Google" : "sesión " + (s.tipo || "persona");
  let estado = caducarPendientes(leido.estado, t);
  if (!pinConfigurado(hashPin(env))) return json({ ok: false, error: "PIN de energía sin configurar" }, 503);
  if (bloqueado(estado, t)) {
    await guardar(leido.store, anotarRechazo(estado, "bloqueado", quien, t));
    return json({ ok: false, error: "PIN bloqueado por demasiados intentos; espera 15 minutos" }, 429);
  }
  const orden = normalizarOrden(b, { real: modoReal(env) });
  if (!orden.ok) return json({ ok: false, error: orden.error }, 400);
  const pinOk = await pinValido(b.pin, hashPin(env));
  if (!pinOk) {
    estado = anotarRechazo(registrarFallo(estado, t), "pin incorrecto", quien, t);
    await guardar(leido.store, estado);
    const quedan = intentosRestantes(estado, t);
    return json({ ok: false, error: bloqueado(estado, t) ? "PIN bloqueado por demasiados intentos; espera 15 minutos" : "PIN incorrecto", intentosRestantes: bloqueado(estado, t) ? 0 : quedan }, bloqueado(estado, t) ? 429 : 403);
  }
  estado = limpiarFallos(estado);
  const r = encolar(estado, orden, quien, t);
  await guardar(leido.store, r.estado);
  return limpio({
    ok: true,
    orden: { id: r.orden.id, accion: r.orden.accion, pcs: r.orden.pcs, simulado: r.orden.simulado, estado: r.orden.estado },
    aviso: orden.realPedido && orden.simulado ? "modo real aún desactivado: la orden va en simulación" : undefined,
  });
}
