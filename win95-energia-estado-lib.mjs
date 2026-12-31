/* Estado de cada orden por equipo, derivado de lo que ya guardan Energía y el screensaver.
   No escribe nada ni cambia la entrega de las órdenes. */
import { normalizarPc } from "./win95-energia-lib.mjs";

export const ESPERA_MAX_MS = 90 * 1000;
const ALIAS = {
  pendiente: "enviada", enviada: "enviada", encolada: "enviada", queued: "enviada", sent: "enviada",
  recibida: "recibida", recogida: "recibida", recibida_por_equipo: "recibida", received: "recibida", entregada: "recibida", abriendo: "recibida",
  ejecutada: "ejecutada", ejecutado: "ejecutada", hecha: "ejecutada", hecho: "ejecutada", mostrado: "ejecutada", cerrada: "ejecutada", ok: "ejecutada",
  error: "error", fallo: "error", fallida: "error", rechazada: "rechazada", sustituida: "error", cancelada: "error",
  timeout: "timeout", caducada: "timeout",
  simulacion: "simulada", simulada: "simulada",
};
export const esFinal = (f) => ["ejecutada", "simulada", "error", "timeout", "rechazada"].includes(f);
export function parsear(v, def) {
  if (v == null) return def;
  if (typeof v === "object") return v;
  try { return JSON.parse(v) || def; } catch { return def; }
}
function texto(v) {
  return String(v == null ? "" : v)
    .replace(/[\w.-]+@[\w.-]+/g, "[usuario]")
    .replace(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g, "[ip]")
    .slice(0, 240);
}
function buscar(obj, id) {
  if (!obj || typeof obj !== "object") return null;
  if (Array.isArray(obj)) {
    return obj.find((x) => x && typeof x === "object" && normalizarPc(x.id ?? x.pc ?? x.equipo) === id) || null;
  }
  for (const [k, v] of Object.entries(obj)) if (normalizarPc(k) === id && v != null) return typeof v === "string" ? { estado: v } : v;
  return null;
}
const ts = (...xs) => { for (const x of xs) if (Number.isFinite(Number(x)) && Number(x) > 0) return Number(x); return null; };
export const claveRecepcion = (ordenId, pc) => "win95:energia-estado:recepcion:" + ordenId + ":" + pc;

export function derivarOrden(o, { ss = { pcs: {}, latidos: {} }, recepciones = {}, modos = {}, ordenes = [] } = {}, t = Date.now()) {
  const pcs = (o.pcs || []).map(normalizarPc).filter(Boolean);
  const equipos = {};
  for (const id of pcs) {
    const n = id.slice(-2);
    const r = { fase: "enviada", enviada: ts(o.creado), recibida: null, terminada: null, detalle: "", fuente: "energia" };
    const resultado = buscar(o.detalle_equipos, id) || buscar(o.detalleEquipos, id) || buscar(o.resultado, id);
    r.recibida = ts(o.recogida);

    const p = o.accion === "screensaver" && ss && ss.pcs ? ss.pcs[n] : null;
    const propia = p && p.ordenId === o.id ? p : null;
    const explicito = buscar(o.estadosEquipos, id) || buscar(o.estadoEquipos, id) || buscar(o.porEquipo, id) || buscar(o.estadosPorEquipo, id);
    const faseExplicita = explicito ? ALIAS[String(explicito.fase || explicito.estado || "").toLowerCase()] : null;

    if (o.accion === "screensaver") {
      r.fuente = "screensaver";
      r.recibida = ts(propia && (propia.recibida || propia.recogida), recepciones[claveRecepcion(o.id, n)], r.recibida);
    }

    if (faseExplicita) {
      r.fase = faseExplicita;
      r.recibida = ts(explicito.recibida, explicito.recogida, r.recibida);
      r.terminada = ts(explicito.terminada, explicito.terminado, explicito.ejecutada, esFinal(faseExplicita) ? o.terminado : null);
      r.detalle = texto(explicito.error || explicito.detalle || "");
      r.fuente = "por-equipo";
    } else if (propia && propia.estado !== "pendiente" && propia.estado !== "simulacion") {
      if (propia.estado === "mostrado" || propia.estado === "cerrado") {
        // Cerrar antes de mostrarse no demuestra que se haya ejecutado.
        if (propia.estado === "cerrado" && !propia.mostrado && !(resultado && resultado.ok)) {
          r.fase = "error";
          r.detalle = texto(propia.detalle || "El screensaver se cerró antes de confirmar que se mostraba.");
        } else {
          r.fase = "ejecutada";
          r.detalle = texto(propia.detalle || ("Screensaver " + (propia.saver || "") + " en pantalla"));
        }
        r.terminada = ts(propia.mostrado, propia.cerrado, o.terminado);
      } else if (propia.estado === "fallo") {
        r.fase = "error";
        r.detalle = texto(propia.detalle || "No se pudo abrir el screensaver.");
        r.terminada = ts(propia.terminado, propia.fallo, resultado && o.terminado);
      } else if (ALIAS[propia.estado]) {
        r.fase = ALIAS[propia.estado];
        r.detalle = texto(propia.detalle || "");
      }
    } else if (resultado && (resultado.ok === false || o.estado === "hecha" || o.estado === "fallida")) {
      r.fase = resultado.ok === false ? "error" : (o.simulado !== false ? "simulada" : "ejecutada");
      r.detalle = texto(resultado.ok === false ? (resultado.error || resultado.detalle || o.detalle || "El equipo devolvió un error.") : (resultado.detalle || ""));
      r.terminada = ts(o.terminado);
    } else if (o.estado === "hecha") {
      r.fase = o.simulado !== false ? "simulada" : "ejecutada";
      r.terminada = ts(o.terminado);
      r.detalle = texto(o.simulado !== false ? (o.detalle || "Simulación: no se ha ejecutado en el equipo.") : (o.detalle || "Orden terminada sin confirmación individual de este equipo."));
    } else if (o.estado === "fallida") {
      r.fase = "error";
      r.terminada = ts(o.terminado);
      r.detalle = texto(o.detalle || "La orden falló.");
    } else if (o.estado === "caducada") {
      r.fase = "timeout";
      r.terminada = ts(o.terminado);
      r.detalle = r.recibida ? "El equipo recibió la orden, pero no confirmó su ejecución a tiempo." : "La orden ha caducado: el equipo no la recibió a tiempo.";
    } else if (r.recibida || o.estado === "recogida") {
      r.fase = "recibida";
    }

    if (!esFinal(r.fase)) {
      // Una orden posterior para el mismo equipo puede haber sustituido a esta antes de ejecutarse.
      const posterior = ordenes.find((x) => x && x.id !== o.id && x.accion !== "captura" && x.accion !== "apagar_monitor" && Number(x.creado) > Number(o.creado) && (x.pcs || []).map(normalizarPc).includes(id) && x.simulado === false);
      if (o.accion === "screensaver" && ((p && p.ordenId && p.ordenId !== o.id && Number(p.pedido) >= Number(o.creado)) || posterior)) {
        r.fase = "error";
        r.detalle = "Otra orden posterior ha sustituido a esta antes de que el equipo la ejecutara.";
        r.terminada = ts(posterior && posterior.creado, p && p.pedido);
      } else if (r.enviada && t - r.enviada > ESPERA_MAX_MS) {
        const faseAntes = r.fase;
        r.fase = "timeout";
        r.timeout = r.enviada + ESPERA_MAX_MS;
        r.detalle = faseAntes === "recibida"
          ? "El equipo recibió la orden, pero no ha confirmado su ejecución en 90 segundos."
          : "El equipo no ha recibido la orden en 90 segundos.";
        if (o.accion === "screensaver") {
          const lat = ss && ss.latidos ? Number(ss.latidos[n]) : 0;
          if (!lat || t - lat >= 3 * 60 * 1000) r.detalle += " El agente del screensaver de este equipo no da señal reciente.";
        }
      }
    }
    r.final = esFinal(r.fase);
    equipos[id] = r;
  }
  return { id: o.id, accion: o.accion, simulado: o.simulado !== false, creado: o.creado, estado: o.estado, pcs, equipos, final: Object.values(equipos).every((x) => x.final) };
}
