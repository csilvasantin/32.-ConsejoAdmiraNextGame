// Cola independiente para el Philips vertical de AdmiraNeXT01, 03 y 05.
// Cada PC recoge únicamente las órdenes de SU monitor; el DGX Spark no las recibe.
import { kvAsignacion } from "./_win95-asignacion.js";

export const VERTICALES = Object.freeze({ V01: "01", V03: "03", V05: "05" });
export const esVerticalAccion = (a) => a === "encender_vertical" || a === "apagar_vertical";
export const CADUCA_VERTICAL_MS = 3 * 60 * 1000;
const mem = new Map();

async function leerClave(env, k) {
  const store = kvAsignacion(env);
  if (!store) throw new Error("sin almacen");
  const raw = await store.get(k);
  let d = null;
  try { d = raw ? JSON.parse(raw) : null; } catch {}
  const m = mem.get(k);
  if (m && (!d || (m.v || 0) > (d.v || 0))) return m;
  // Una escritura puede cambiar el estado sin... cada escritura incrementa v.
  return d;
}
async function escribir(env, pc, tipo, d) {
  const store = kvAsignacion(env);
  if (!store) throw new Error("sin almacen");
  const k = "win95:vertical-philips:" + pc + ":" + tipo;
  const prev = await leerClave(env, k);
  const n = { ...d, v: Math.max(Date.now(), ((prev && prev.v) || 0) + 1) };
  await store.put(k, JSON.stringify(n));
  mem.set(k, n);
  return n;
}
const leerV = (env, pc, tipo) => leerClave(env, "win95:vertical-philips:" + pc + ":" + tipo);

export function validarVertical(b) {
  const accion = String(b.accion || "");
  if (!esVerticalAccion(accion)) return { ok: false, error: "acción no válida" };
  const monitor = String(b.monitor || "");
  if (!Object.hasOwn(VERTICALES, monitor)) return { ok: false, error: "monitor fuera de la lista (solo V01, V03 y V05)" };
  const pc = VERTICALES[monitor];
  if (b.pcs != null && (!Array.isArray(b.pcs) || b.pcs.length !== 1 || b.pcs[0] !== "admiranext" + pc)) return { ok: false, error: "el monitor no corresponde a ese equipo" };
  if (b.confirmar !== true) return { ok: false, error: "Confirma la orden del monitor vertical" };
  return { ok: true, accion, monitor, pc };
}

function texto(x) {
  return String(x == null ? "" : x).replace(/[\u0000-\u001f]/g, " ")
    .replace(/\b[\w.-]+@[\w.-]+/g, "[usuario]")
    .replace(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g, "[ip]")
    .replace(/\b(?:[0-9a-fA-F]{2}[:-]){5}[0-9a-fA-F]{2}\b/g, "[mac]").slice(0, 300);
}

export async function estadoVertical(env, pc, t) {
  const [o, r, a] = await Promise.all([leerV(env, pc, "orden"), leerV(env, pc, "resultado"), leerV(env, pc, "agente")]);
  let orden = null;
  if (o) {
    orden = { id: o.id, accion: o.accion, monitor: o.monitor, pc: o.pc, simulado: o.simulado, creado: o.creado, estado: o.simulado ? "hecha" : "pendiente", detalle: o.simulado ? "Simulación: no se ha tocado el monitor." : "" };
    if (r && r.id === o.id) { orden.estado = r.ok ? "hecha" : "fallida"; orden.detalle = r.detalle; orden.verificado = !!r.verificado; }
    else if (!o.simulado && t - o.creado > CADUCA_VERTICAL_MS) {
      orden.estado = "caducada";
      orden.detalle = "AdmiraNeXT" + pc + " no confirmó la orden a tiempo. Comprueba que su control de monitores verticales está en marcha.";
    }
  }
  return { monitor: "V" + pc, orden, agente: a ? { t: a.t, activo: t - a.t < 40 * 60 * 1000, presente: !!a.presente, modelo: a.modelo || "", ddc: a.ddc ?? null, sicp: !!a.sicp } : null };
}

export async function encolarVertical(env, v, real, t) {
  const actual = await estadoVertical(env, v.pc, t);
  if (actual.orden && actual.orden.estado === "pendiente") return { ok: false, status: 409, error: "Ya hay una orden pendiente para " + v.monitor + ". Espera a que termine." };
  if (real && !actual.agente) return { ok: false, status: 409, error: "El control de monitores verticales no está instalado o no ha conectado en AdmiraNeXT" + v.pc + "." };
  const o = await escribir(env, v.pc, "orden", { id: crypto.randomUUID(), accion: v.accion, monitor: v.monitor, pc: v.pc, simulado: !real, creado: t });
  return { ok: true, orden: { id: o.id, accion: o.accion, monitor: o.monitor, pcs: ["admiranext" + o.pc], simulado: o.simulado, estado: o.simulado ? "hecha" : "pendiente" } };
}

export async function tomarVertical(env, pc, t, real) {
  const e = await estadoVertical(env, pc, t);
  const o = e.orden;
  if (!o || o.estado !== "pendiente" || o.simulado) return null;
  if (!real) {
    await resultadoVertical(env, pc, { id: o.id, ok: false, detalle: "El servidor ya no está en modo real; no se ha tocado el monitor." });
    return null;
  }
  return { id: o.id, accion: o.accion, monitor: o.monitor, creado: o.creado };
}
export async function resultadoVertical(env, pc, b) {
  const o = await leerV(env, pc, "orden");
  if (!o || o.id !== String(b.id || "") || o.pc !== pc || o.simulado) return false;
  const prev = await leerV(env, pc, "resultado");
  if (prev && prev.id === o.id) return true;
  await escribir(env, pc, "resultado", { id: o.id, ok: b.ok === true, verificado: b.verificado === true, detalle: texto(b.detalle) });
  return true;
}
export async function latidoVertical(env, pc, b, t) {
  await escribir(env, pc, "agente", { t, presente: b.presente === true, modelo: texto(b.modelo).slice(0, 40), ddc: Number.isInteger(b.ddc) ? b.ddc : null, sicp: b.sicp === true });
}
