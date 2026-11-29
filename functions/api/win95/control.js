/**
 * /api/win95/control — cola de Abrir/Cerrar CLI o app de escritorio (Carlos t1235u).
 *   GET  (sesión) → comandos y latidos, sin secretos.
 *   POST (sesión, mismo origen) { accion: abrir|cerrar, persona, maquina, entrega, confirmar? }
 *        Cerrar exige confirmar: true. El navegador no ejecuta nada en los Macs.
 *   GET  ?cola=1&persona=&maquina=  (llave de máquina) → pendientes de ese agente en ese equipo.
 *   POST (llave de máquina) { tipo: "resultado"|"latido", ... } → el vigilante informa el resultado.
 * Detrás del login o de la llave de máquina (WIN95_CONTROL_SECRET / tick / council).
 */
import { json, sesion, mismoOrigen } from "../../_lanzadera.js";
import { autorizado as tokenMaquina } from "../consumos/lecturas.js";
import { llaveTickValida } from "../../_puerta-tick.js";
import { igualConstante } from "../../../win95-contador-lib.mjs";
import { contieneSecretoArq } from "../../../win95-arquitecto-lib.mjs";
import { kvAsignacion } from "../../_win95-asignacion.js";
import {
  KEY_CONTROL, CONTROL_URL, estadoVacio, normalizarEstado, encolarComando,
  colaDe, aplicarResultado, aplicarLatido, resumenPublico, caducarPendientes,
} from "../../../win95-control-lib.mjs";

const enc = new TextEncoder();
async function sha(s) {
  const b = await crypto.subtle.digest("SHA-256", enc.encode(String(s)));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
}

export async function llaveControlValida(request, env) {
  if (tokenMaquina(request, env) === true) return true;
  if (await llaveTickValida(request, env)) return true;
  const esperado = String((env && env.WIN95_CONTROL_SECRET) || "").trim();
  if (esperado.length < 32) return false;
  const auth = String(request.headers.get("Authorization") || "");
  const cand = (auth.startsWith("Bearer ") ? auth.slice(7) : request.headers.get("X-Win95-Control") || "").trim();
  if (!cand || cand.length < 32) return false;
  return igualConstante(await sha(cand), await sha(esperado));
}

async function leerControl(env) {
  const store = kvAsignacion(env);
  if (!store) return { ok: false, error: "control sin almacén", status: 503 };
  let raw = null;
  try { raw = await store.get(KEY_CONTROL); } catch (e) { return { ok: true, estado: estadoVacio(), store }; }
  return { ok: true, estado: normalizarEstado(raw ? JSON.parse(raw) : estadoVacio()), store };
}

async function guardarControl(store, estado) {
  if (store) await store.put(KEY_CONTROL, JSON.stringify(estado));
  return estado;
}

function limpio(cuerpo) {
  if (contieneSecretoArq(JSON.stringify(cuerpo))) return json({ ok: false, error: "respuesta retenida por precaución (posible secreto)" }, 200);
  return json(cuerpo);
}

export async function onRequestGet({ request, env, fetchImpl, ahora }) {
  const f = fetchImpl || fetch;
  const t = ahora || Date.now();
  const url = new URL(request.url);
  const esCola = url.searchParams.get("cola") === "1" || url.searchParams.get("cola") === "true";
  const leido = await leerControl(env);
  if (!leido.ok) return json({ ok: false, error: leido.error }, leido.status);
  if (esCola) {
    if (!await llaveControlValida(request, env)) return json({ ok: false, error: "sesion" }, 401);
    const { pendientes, estado } = colaDe(leido.estado, url.searchParams.get("persona"), url.searchParams.get("maquina") || url.searchParams.get("machine"), t);
    if (estado !== leido.estado) await guardarControl(leido.store, estado);
    return limpio({
      ok: true,
      url: CONTROL_URL,
      pendientes: pendientes.map((c) => ({
        id: c.id, accion: c.accion, persona: c.persona, maquina: c.maquina,
        equipo: c.equipo, computerName: c.computerName, entrega: c.entrega,
        app: c.app, sesion: c.sesion, creado: c.creado,
      })),
    });
  }
  const s = await sesion(request, env, f);
  if (!s.ok) return json({ ok: false, error: s.error }, s.status);
  const estado = caducarPendientes(leido.estado, t);
  if (estado !== leido.estado) await guardarControl(leido.store, estado);
  const id = String(url.searchParams.get("id") || "").trim();
  const cuerpo = resumenPublico(estado, t);
  if (id) cuerpo.comando = (cuerpo.comandos || []).find((c) => c.id === id) || null;
  return limpio(cuerpo);
}

export async function onRequestPost({ request, env, fetchImpl, ahora }) {
  const f = fetchImpl || fetch;
  const t = ahora || Date.now();
  const leido = await leerControl(env);
  if (!leido.ok) return json({ ok: false, error: leido.error }, leido.status);
  const crudo = await request.text();
  if (crudo.length > 4000) return json({ ok: false, error: "cuerpo demasiado grande" }, 413);
  let b;
  try { b = JSON.parse(crudo || "{}"); } catch (e) { return json({ ok: false, error: "json inválido" }, 400); }
  const tipo = String(b.tipo || b.kind || "").toLowerCase();

  if (tipo === "resultado" || tipo === "latido" || b.id && (b.estado || b.cli != null || b.desktop != null) && !b.accion) {
    if (!await llaveControlValida(request, env)) return json({ ok: false, error: "sesion" }, 401);
    if (tipo === "latido" || (b.cli != null || b.desktop != null) && !b.id && !b.accion) {
      const r = aplicarLatido(leido.estado, b, t);
      if (!r.ok) return json({ ok: false, error: r.error }, 400);
      await guardarControl(leido.store, r.estado);
      return limpio({ ok: true, latido: r.latido });
    }
    const r = aplicarResultado(leido.estado, b, t);
    if (!r.ok) return json({ ok: false, error: r.error }, 400);
    if (b.cli != null || b.desktop != null || b.grokbot != null) {
      const l = aplicarLatido(r.estado, { persona: r.comando.persona, maquina: r.comando.maquina, cli: b.cli, desktop: b.desktop, grokbot: b.grokbot }, t);
      if (l.ok) r.estado = l.estado;
    }
    await guardarControl(leido.store, r.estado);
    return limpio({ ok: true, comando: r.comando });
  }

  if (!mismoOrigen(request)) return json({ ok: false, error: "origen" }, 403);
  const s = await sesion(request, env, f, { escritura: true });
  if (!s.ok) return json({ ok: false, error: s.error }, s.status);
  const accion = String(b.accion || b.action || "").toLowerCase();
  if (accion === "cerrar" && b.confirmar !== true && b.confirmar !== "true") {
    return json({ ok: false, error: "Cerrar exige confirmación" }, 400);
  }
  const r = encolarComando(leido.estado, b, t);
  if (!r.ok) return json({ ok: false, error: r.error }, 400);
  await guardarControl(leido.store, r.estado);
  return limpio({ ok: true, comando: r.comando });
}
