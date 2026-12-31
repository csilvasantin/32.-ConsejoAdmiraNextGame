// Cola de «Cambiar entrada» de monitores (Carlos, 31-12-2026 11:11).
// Cada AdmiraNeXT recoge solo sus órdenes; el agente del PC cambia la entrada por DDC/CI (VCP 0x60).
import { kvAsignacion } from "./_win95-asignacion.js";

export const PCS_ENTRADA = Object.freeze(["01", "02", "03", "04", "05"]);
export const LADOS_ENTRADA = Object.freeze(["izq", "der", "principal", "vertical", "todos"]);
export const CADUCA_ENTRADA_MS = 3 * 60 * 1000;
const mem = new Map();

async function leerClave(env, k) {
  const store = kvAsignacion(env);
  if (!store) throw new Error("sin almacen");
  const raw = await store.get(k);
  let d = null;
  try { d = raw ? JSON.parse(raw) : null; } catch {}
  const m = mem.get(k);
  if (m && (!d || (m.v || 0) > (d.v || 0))) return m;
  return d;
}
async function escribir(env, pc, tipo, d) {
  const store = kvAsignacion(env);
  if (!store) throw new Error("sin almacen");
  const k = "win95:entrada-monitor:" + pc + ":" + tipo;
  const prev = await leerClave(env, k);
  const n = { ...d, v: Math.max(Date.now(), ((prev && prev.v) || 0) + 1) };
  await store.put(k, JSON.stringify(n));
  mem.set(k, n);
  return n;
}
const leerE = (env, pc, tipo) => leerClave(env, "win95:entrada-monitor:" + pc + ":" + tipo);

function texto(x) {
  return String(x == null ? "" : x).replace(/[\u0000-\u001f]/g, " ")
    .replace(/\b[\w.-]+@[\w.-]+/g, "[usuario]")
    .replace(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g, "[ip]").slice(0, 300);
}

export function normalizarPcEntrada(v) {
  const m = /^(?:admiranext)?\s*(0?[1-5])$/i.exec(String(v || "").trim());
  return m ? m[1].padStart(2, "0") : null;
}

/** Pantalla de Planeta → PC y lado. */
export function pantallaAPcLado(id) {
  const s = String(id || "").toLowerCase();
  let m = /^planeta-admiranext(0[1-5])-([ab])$/.exec(s);
  if (m) return { pc: m[1], lado: m[2] === "a" ? "izq" : "der" };
  m = /^planeta-admiranext(0[1-5])(-v)?$/.exec(s);
  if (m) return { pc: m[1], lado: m[2] ? "vertical" : "principal" };
  return null;
}

export function validarEntrada(b) {
  if (String(b.accion || "") !== "cambiar_entrada") return { ok: false, error: "acción no válida" };
  let pc = null, lado = null;
  if (b.pantalla) {
    const p = pantallaAPcLado(b.pantalla);
    if (!p) return { ok: false, error: "pantalla fuera de Planeta" };
    pc = p.pc; lado = p.lado;
  } else {
    pc = normalizarPcEntrada(b.pc);
    lado = String(b.lado || "todos");
  }
  if (!pc) return { ok: false, error: "equipo fuera de la lista (solo AdmiraNeXT01–05)" };
  if (!LADOS_ENTRADA.includes(lado)) return { ok: false, error: "lado no válido" };
  return { ok: true, pc, lado };
}

export async function estadoEntrada(env, pc, t) {
  const [o, r, a] = await Promise.all([leerE(env, pc, "orden"), leerE(env, pc, "resultado"), leerE(env, pc, "agente")]);
  let orden = null;
  if (o) {
    orden = { id: o.id, lado: o.lado, pc, creado: o.creado, estado: "pendiente", detalle: "" };
    if (r && r.id === o.id) { orden.estado = r.ok ? "hecha" : "fallida"; orden.detalle = r.detalle; }
    else if (t - o.creado > CADUCA_ENTRADA_MS) {
      orden.estado = "caducada";
      orden.detalle = "AdmiraNeXT" + pc + " no confirmó la orden a tiempo. Comprueba que su control de entrada de monitores está en marcha.";
    }
  }
  return { pc, orden, agente: a ? { t: a.t, activo: t - a.t < 10 * 60 * 1000, monitores: Array.isArray(a.monitores) ? a.monitores : [] } : null };
}

export async function encolarEntrada(env, v, quien, t) {
  const actual = await estadoEntrada(env, v.pc, t);
  if (actual.orden && actual.orden.estado === "pendiente") return { ok: false, status: 409, error: "Ya hay un cambio de entrada pendiente en AdmiraNeXT" + v.pc + "." };
  const o = await escribir(env, v.pc, "orden", { id: crypto.randomUUID(), lado: v.lado, pc: v.pc, creado: t, quien: texto(quien).slice(0, 40) });
  return { ok: true, orden: { id: o.id, lado: o.lado, pc: o.pc, estado: "pendiente" } };
}

export async function tomarEntrada(env, pc, t) {
  const e = await estadoEntrada(env, pc, t);
  const o = e.orden;
  if (!o || o.estado !== "pendiente") return null;
  return { id: o.id, lado: o.lado, creado: o.creado };
}

export async function resultadoEntrada(env, pc, b) {
  const o = await leerE(env, pc, "orden");
  if (!o || o.id !== String(b.id || "") || o.pc !== pc) return false;
  await escribir(env, pc, "resultado", { id: o.id, ok: b.ok === true, detalle: texto(b.detalle) });
  return true;
}

export async function latidoEntrada(env, pc, b, t) {
  const monitores = Array.isArray(b.monitores) ? b.monitores.slice(0, 4).map((m) => ({
    lado: LADOS_ENTRADA.includes(m?.lado) ? m.lado : "", modelo: texto(m?.modelo).slice(0, 40),
    conexion: texto(m?.conexion).slice(0, 20), entrada: texto(m?.entrada).slice(0, 20), ok: m?.ok === true,
  })) : [];
  await escribir(env, pc, "agente", { t, monitores });
}
