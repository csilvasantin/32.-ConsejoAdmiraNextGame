import { KEY_SCREENSAVER as KEY_SS_ENERGIA, screensaverActivoSS, nombreScreensaver as nombreSS_ENERGIA, normalizarSS as normalizarSS_ENERGIA, MODOS_QUE_QUITAN as MODOS_SS_ENERGIA } from "../../../win95-screensaver-lib.mjs";
/**
 * /api/win95/energia — Encender / Apagar AdmiraNeXT01–05 con PIN (Carlos t1273u / t1274u / t1280u).
 *   GET  (sesión) → estado público: energía de cada PC (latido del ejecutor), modo, bloqueo, últimas órdenes.
 *   POST (sesión de persona, mismo origen) { accion: encender|apagar|kiosko|trabajo, pcs: [...], pin, confirmar, simulado }
 *        kiosko = Admira.tv a pantalla completa; trabajo = Grok Bot y apps repartidas por grupo de pantallas (ejecuta cada PC).
 *        { accion: "captura", pcs } pide una foto real de la pantalla (sin PIN, solo sesión) y no mueve nada.
 *   GET  ?captura=01..05 (sesión) → JPEG real de la pantalla de ese PC (la sube el ejecutor); PUT ?captura=NN (llave de máquina).
 *        PIN contra hash PBKDF2 (WIN95_ENERGIA_PIN_HASH), tiempo constante, 5 fallos/15 min → bloqueo 15 min.
 *        Solo AdmiraNeXT01..05. Con WIN95_ENERGIA_REAL=1 la orden es real (la UI ya no ofrece modo prueba). Registro de quién (nombre de la sesión, nunca el email) y cuándo, y del equipo si se indica.
 *   GET  ?cola=1 (llave de máquina) → órdenes pendientes para el ejecutor de la LAN de Planeta.
 *   POST (llave de máquina) { tipo: "resultado"|"latido", ... } → el ejecutor informa.
 * El navegador nunca toca la red de Planeta: solo encola. Sin IP, MAC, usuarios ni secretos en respuestas.
 */
import { json, sesion, mismoOrigen } from "../../_lanzadera.js";
import { esVerticalAccion, validarVertical, encolarVertical } from "../../_verticales-philips.js";
import { verificar, leerCookie } from "../../_puerta.js";
import { emailGoogle, nombreDeEmail } from "../../../chat-hilo-lib.mjs";
import { igualConstante } from "../../../win95-contador-lib.mjs";
import { contieneSecretoArq } from "../../../win95-arquitecto-lib.mjs";
import { kvAsignacion } from "../../_win95-asignacion.js";
import { llaveControlValida } from "./control.js";
import { lanzarDesdeEnergia } from "./screensaver.js";
import { leerSuperusers } from "./protector-hashtags.js";
import { screensaverValido, nombreScreensaver } from "../../../win95-screensaver-lib.mjs";
import {
  KEY_ENERGIA, KEY_CAPTURA, MAX_CAPTURA_BYTES, normalizarPc, codigoPc, capturaPendiente, aplicarCaptura, estadoVacio, normalizarEstado, normalizarOrden, pinValido, pinConfigurado,
  bloqueado, registrarFallo, limpiarFallos, intentosRestantes, encolar, anotarRechazo,
  colaEjecutor, aplicarResultado, aplicarLatido, resumenPublico, caducarPendientes, etiquetaQuien,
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

// Mantiene el mismo rechazo y su código; solo explica por qué esta sesión no entra en Energía.
async function sinSesionEnergia(request, env, s) {
  let d = null;
  try { d = await verificar(env && env.PUERTA_FIRMA, leerCookie(request), undefined, { dispositivo: true, invitado: true }); } catch {}
  const t = d && d.t;
  let codigo = "sin-sesion", quien = "No hay una sesión personal activa en admira.live.";
  if (t === "dispositivo") {
    const m = /^pc-(0[1-5])\./.exec(String(d.s || ""));
    codigo = "dispositivo";
    quien = "Esta es la sesión de equipo" + (m ? " de AdmiraNeXT" + m[1] : "") + ", que no permite ver ni controlar la energía.";
  } else if (t === "kiosco") { codigo = "kiosco"; quien = "El modo kiosco no permite enviar órdenes de energía."; }
  else if (t === "invitado") { codigo = "invitado"; quien = "La sesión de invitado no permite ver ni controlar la energía."; }
  else if (t === "agente") { codigo = "agente"; quien = "Esta sesión de agente no permite controlar la energía."; }
  return json({ ok: false, error: s.error, codigo, detalle: quien + " Entra con tu cuenta personal de Google.", requiereLogin: true }, s.status);
}

const modoReal = (env) => String((env && env.WIN95_ENERGIA_REAL) || "").trim() === "1";
const hashPin = (env) => String((env && env.WIN95_ENERGIA_PIN_HASH) || "").trim();

/** Autor visible de la orden: nombre de la sesión (nunca el email) y, si viene, el equipo de la lista cerrada. */
async function quienDePeticion(request, env, f, body) {
  let email = "";
  try {
    const d = await verificar(env && env.PUERTA_FIRMA, leerCookie(request));
    if (d && typeof d.s === "string" && d.s.includes("@")) email = d.s;
  } catch (e) { /* sin cookie o firma: se intenta Google */ }
  if (!email) {
    try { email = (await emailGoogle(request, env, f)) || ""; } catch (e) { email = ""; }
  }
  const nombre = email ? nombreDeEmail(email) : "";
  return etiquetaQuien(nombre, body && (body.desde || body.equipo));
}

/** Carlos, 31-12-2026 13:17: solo la sesión personal de un superusuario envía órdenes sin PIN.
    Se usa la misma lista de superusuarios que en el resto de admira.live. Nunca equipos, kioscos ni agentes. */
const ACCIONES_DIRECTAS = new Set(["encender", "apagar", "apagar_monitor", "kiosko", "trabajo", "hackeo", "desarrollo", "screensaver"]);
async function superusuarioEnergia(request, env, f, s) {
  if (!s || !s.ok || (s.tipo !== "persona" && s.tipo !== "google")) return false;
  if (request.headers.get("X-Win95-Energia") || request.headers.get("X-Council-Token")) return false;
  try {
    let email = "";
    if (s.tipo === "persona") {
      const d = await verificar(env && env.PUERTA_FIRMA, leerCookie(request));
      if (d && d.t === "persona" && typeof d.s === "string") email = d.s;
    } else {
      email = s.email || "";
    }
    email = String(email).trim().toLowerCase();
    if (!email.includes("@")) return false;
    const lista = await leerSuperusers(env, f);
    return lista.includes(email);
  } catch (_) {
    return false;
  }
}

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
  if (!s.ok) return sinSesionEnergia(request, env, s);
  const capPc = url.searchParams.get("captura");
  if (capPc) {
    const n = normalizarPc(capPc);
    if (!n) return json({ ok: false, error: "equipo fuera de la lista" }, 400);
    let raw = null;
    try { raw = await leido.store.get(KEY_CAPTURA + codigoPc(n)); } catch (e) { raw = null; }
    let c = null; try { c = raw ? JSON.parse(raw) : null; } catch (e) { c = null; }
    if (!c || !c.jpg) return json({ ok: false, error: "sin captura todavía" }, 404);
    const bin = Uint8Array.from(atob(c.jpg), (x) => x.charCodeAt(0));
    return new Response(bin, { status: 200, headers: { "Content-Type": "image/jpeg", "Cache-Control": "no-store", "X-Captura-T": String(c.t || 0), "X-Content-Type-Options": "nosniff" } });
  }
  const estado = caducarPendientes(leido.estado, t);
  if (estado !== leido.estado) await guardar(leido.store, estado);
  const cuerpo = resumenPublico(estado, t, { pinListo: pinConfigurado(hashPin(env)), real: modoReal(env) });
  cuerpo.ordenDirecta = await superusuarioEnergia(request, env, f, s);
  // El Modo mostrado corresponde a lo que hay en cada equipo, no a una orden antigua.
  try {
    const rawSS = await leido.store.get(KEY_SS_ENERGIA);
    if (rawSS) {
      const ss = normalizarSS_ENERGIA(rawSS);
      for (const pc of cuerpo.pcs) {
        const n = String(pc.id || "").match(/^admiranext(0[1-5])$/)?.[1];
        if (!n) continue;
        const p = ss.pcs[n];
        if (screensaverActivoSS(ss, n, estado.modos || {})) {
          pc.modo = "screensaver";
          pc.modoNombre = "Screensaver · " + nombreSS_ENERGIA(p.saver);
          pc.screensaver = p.saver;
        } else if (pc.modo === "screensaver") {
          const guardado = estado.modos?.[pc.id]?.anterior;
          const previos = (estado.ordenes || []).filter(o => MODOS_SS_ENERGIA.includes(o.accion) && o.simulado === false && (o.pcs || []).includes(pc.id) && ((o.detalle_equipos || o.resultado || {})[pc.id]?.ok === true));
          const anterior = previos[previos.length - 1];
          pc.modo = guardado?.modo || anterior?.accion || "";
          pc.modoHora = p?.cerrado ? new Date(p.cerrado).toLocaleTimeString("es-ES", { timeZone: "Europe/Madrid", hour: "2-digit", minute: "2-digit" }) : (anterior?.terminado ? new Date(anterior.terminado).toLocaleTimeString("es-ES", { timeZone: "Europe/Madrid", hour: "2-digit", minute: "2-digit" }) : "");
        }
      }
    }
  } catch (_) { /* Se conserva el resumen de Energía si no se puede leer el screensaver. */ }
  const id = String(url.searchParams.get("id") || "").trim();
  if (id) {
    const hallada = cuerpo.ordenes.find((o) => o.id === id);
    if (hallada) cuerpo.orden = hallada;
    else {
      const cruda = (estado.ordenes || []).find((o) => o.id === id && o.accion !== "captura");
      cuerpo.orden = cruda ? (resumenPublico({ ...estado, ordenes: [cruda] }, t, { pinListo: pinConfigurado(hashPin(env)), real: modoReal(env) }).ordenes[0] || null) : null;
    }
  }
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
  if (!s.ok) return sinSesionEnergia(request, env, s);
  const quien = await quienDePeticion(request, env, f, b);
  let estado = caducarPendientes(leido.estado, t);
  if (String(b.accion || b.action || "").toLowerCase() === "captura") {
    // Una foto de pantalla no mueve nada: sin PIN, y no se apilan peticiones.
    const oc = normalizarOrden(b, { real: true });
    if (!oc.ok) return json({ ok: false, error: oc.error }, 400);
    const ya = capturaPendiente(estado, oc.pcs);
    if (ya) return limpio({ ok: true, orden: { id: ya.id, accion: ya.accion, pcs: ya.pcs, simulado: false, estado: ya.estado } });
    const rc = encolar(estado, oc, quien, t);
    await guardar(leido.store, rc.estado);
    return limpio({ ok: true, orden: { id: rc.orden.id, accion: rc.orden.accion, pcs: rc.orden.pcs, simulado: false, estado: rc.orden.estado } });
  }
  const accionPedida = String(b.accion || b.action || "").toLowerCase().trim();
  let directa = false;
  if (ACCIONES_DIRECTAS.has(accionPedida) && (b.sinPin === true || b.pin == null || b.pin === "")) {
    directa = await superusuarioEnergia(request, env, f, s);
  }
  if (directa) {
    const origen = request.headers.get("Origin") || "";
    const ct = String(request.headers.get("Content-Type") || "").toLowerCase();
    const sitio = request.headers.get("Sec-Fetch-Site") || "";
    if (origen !== new URL(request.url).origin || !ct.startsWith("application/json") || (sitio && sitio !== "same-origin")) {
      return json({ ok: false, error: "origen" }, 403);
    }
  }
  if (b.sinPin === true && !directa && !esVerticalAccion(b.accion)) {
    return json({ ok: false, error: "Esta orden necesita el PIN: solo la sesión personal de un superusuario puede enviarla sin PIN.", requierePin: true }, 403);
  }
  if (!directa && !pinConfigurado(hashPin(env))) return json({ ok: false, error: "PIN de energía sin configurar" }, 503);
  if (!directa && bloqueado(estado, t)) {
    await guardar(leido.store, anotarRechazo(estado, "bloqueado", quien, t));
    return json({ ok: false, error: "PIN bloqueado por demasiados intentos; espera 15 minutos" }, 429);
  }
  const vertical = esVerticalAccion(b.accion) ? validarVertical(b) : null;
  const orden = vertical || normalizarOrden(b, { real: modoReal(env) });
  if (!orden.ok) return json({ ok: false, error: orden.error }, 400);
  const pinOk = directa || await pinValido(b.pin, hashPin(env));
  if (!pinOk) {
    estado = anotarRechazo(registrarFallo(estado, t), "pin incorrecto", quien, t);
    await guardar(leido.store, estado);
    const quedan = intentosRestantes(estado, t);
    return json({ ok: false, error: bloqueado(estado, t) ? "PIN bloqueado por demasiados intentos; espera 15 minutos" : "PIN incorrecto", intentosRestantes: bloqueado(estado, t) ? 0 : quedan }, bloqueado(estado, t) ? 429 : 403);
  }
  if (!directa) estado = limpiarFallos(estado);
  if (vertical) {
    await guardar(leido.store, estado);
    try {
      const r = await encolarVertical(env, vertical, modoReal(env) && b.simulado !== true && b.dry !== true, t);
      return json(r, r.ok ? 200 : r.status || 400);
    } catch { return json({ ok: false, error: "No se pudo guardar la orden del monitor vertical." }, 503); }
  }
  if (orden.accion === "screensaver") {
    for (const c of Object.keys(orden.savers || {})) if (!screensaverValido(orden.savers[c])) delete orden.savers[c];
  }
  const r = encolar(estado, orden, quien, t);
  if (directa) {
    r.orden.autorizacion = "superusuario";
    const registro = r.estado.registro[r.estado.registro.length - 1];
    if (registro && registro.id === r.orden.id) registro.autorizacion = "superusuario";
  }
  await guardar(leido.store, r.estado);
  let screensavers;
  if (orden.accion === "screensaver") {
    try {
      const porPc = await lanzarDesdeEnergia(env, { id: r.orden.id, pcs: r.orden.pcs, savers: orden.savers, quien, simulado: r.orden.simulado !== false }, t);
      screensavers = Object.fromEntries(Object.entries(porPc).map(([pc, sv]) => [pc, { saver: sv, nombre: nombreScreensaver(sv) }]));
      if (r.orden.simulado !== false) {
        const e2 = r.estado; const i = e2.ordenes.findIndex((o) => o.id === r.orden.id);
        if (i >= 0) { e2.ordenes[i] = { ...e2.ordenes[i], estado: "hecha", terminado: t, detalle: "simulación: no se abre en los equipos" }; await guardar(leido.store, e2); }
      }
    } catch (e) { screensavers = undefined; }
  }
  return limpio({
    ok: true,
    orden: { id: r.orden.id, accion: r.orden.accion, pcs: r.orden.pcs, simulado: r.orden.simulado, estado: r.orden.estado },
    aviso: orden.realPedido && orden.simulado ? "modo real aún desactivado: la orden va en simulación" : undefined,
    ...(screensavers ? { screensavers } : {}),
  });
}

/** PUT ?captura=NN (llave de máquina): el ejecutor sube el JPEG real de la pantalla de ese PC. */
export async function onRequestPut({ request, env, ahora }) {
  const t = ahora || Date.now();
  if (!await llaveEjecutorValida(request, env)) return json({ ok: false, error: "sesion" }, 401);
  const n = normalizarPc(new URL(request.url).searchParams.get("captura"));
  if (!n) return json({ ok: false, error: "equipo fuera de la lista" }, 400);
  const buf = new Uint8Array(await request.arrayBuffer());
  if (!buf.length || buf.length > MAX_CAPTURA_BYTES) return json({ ok: false, error: "captura vacía o demasiado grande" }, 413);
  if (!(buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff)) return json({ ok: false, error: "solo JPEG" }, 415);
  const leido = await leer(env);
  if (!leido.ok) return json({ ok: false, error: leido.error }, leido.status);
  let bin = ""; for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
  await leido.store.put(KEY_CAPTURA + codigoPc(n), JSON.stringify({ t, jpg: btoa(bin) }));
  await guardar(leido.store, aplicarCaptura(leido.estado, n, t));
  return limpio({ ok: true, t });
}
