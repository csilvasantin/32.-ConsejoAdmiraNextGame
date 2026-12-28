/**
 * Feedback real de Energía (Carlos, 28-12-2026): nunca marcar «Monitor apagado»
 * al encolar. Solo el estado confirmado por el servidor/ejecutor
 * (monitorApagado === true y monitorVerificado === true) puede apagar el rótulo y el Previo.
 * El localStorage optimista de r806/r807 se ignora y se borra.
 */
export const CLAVE_OPTIMISTA = "admira-win95-xpaceos-monitores-apagados";
export const CLAVE_ORDEN_ACTIVA = "admira-energia-orden-activa";
export const TIMEOUT_SEGUIMIENTO_MS = 90 * 1000;

export function limpiarOptimista(storage) {
  try { (storage || globalThis.localStorage)?.removeItem(CLAVE_OPTIMISTA); } catch { /* sin almacenamiento */ }
}

export function idPc(x) {
  const s = String(x || "").trim().toLowerCase().replace(/[\s._-]+/g, "");
  const m = s.match(/^(?:admiranext)?0?([1-5])$/);
  return m ? "admiranext0" + m[1] : "";
}

export function etiquetaPc(id) {
  const n = idPc(id);
  return n ? "AdmiraNeXT" + n.slice(-2) : String(id || "");
}

/** true solo si el servidor confirma monitor apagado verificado. */
export function monitorVerificadoApagado(pc) {
  return !!(pc && pc.monitorApagado === true && pc.monitorVerificado === true);
}

export function equipoVerificadoApagado(pc) {
  return !!(pc && pc.apagadoVerificado === true);
}

function horaDe(o, campo) {
  if (campo === "fin") return o?.terminadoHora || o?.hora || "";
  return o?.hora || "";
}

function pcsDeOrden(o) {
  if (Array.isArray(o?.pcsIds) && o.pcsIds.length) return o.pcsIds.map(idPc).filter(Boolean);
  return (o?.pcs || []).map(idPc).filter(Boolean);
}

function detallePorEquipo(o) {
  const src = o?.detalleEquipos || o?.resultado || {};
  const out = {};
  if (!src || typeof src !== "object") return out;
  for (const [k, v] of Object.entries(src)) {
    const id = idPc(k);
    if (id) out[id] = v || {};
  }
  return out;
}

function verbo(accion) {
  if (accion === "apagar_monitor") return { ger: "Apagando monitor", hecho: "Monitor apagado", equipo: false };
  if (accion === "apagar") return { ger: "Apagando equipo", hecho: "Equipo apagado", equipo: true };
  if (accion === "encender") return { ger: "Encendiendo", hecho: "Equipo encendido", equipo: true };
  if (accion === "kiosko" || accion === "trabajo" || accion === "desarrollo" || accion === "hackeo") return { ger: "Aplicando modo " + accion, hecho: "Modo " + accion + " aplicado", equipo: false };
  return { ger: "Ejecutando", hecho: "Orden aplicada", equipo: false };
}

function listaEquipos(ids, por, marcaOk) {
  return ids.map((id) => {
    const r = por[id];
    const nom = etiquetaPc(id);
    if (!r) return nom;
    if (r.ok === false) return nom + " ✗" + (r.error || r.detalle ? " (" + (r.error || r.detalle) + ")" : "");
    if (marcaOk && r.verificado === true) return nom + " ✓";
    if (r.ok !== false && r.verificado !== true) return nom + " (sin verificar)";
    return nom + " ✓";
  }).join(", ");
}

/**
 * Fase visible de una orden.
 * tono: curso | ok | aviso | error
 */
export function feedbackOrden(orden, datos, ahora = Date.now()) {
  if (!orden) return null;
  const v = verbo(orden.accion);
  const ids = pcsDeOrden(orden);
  const por = detallePorEquipo(orden);
  const ej = datos?.ejecutor;
  const sim = orden.simulado ? " · simulación" : "";
  const creado = Number(orden.creado) || 0;
  const edad = creado ? ahora - creado : 0;

  if (orden.estado === "pendiente" || orden.estado === "recogida") {
    if (edad > TIMEOUT_SEGUIMIENTO_MS) {
      return {
        fase: "timeout", tono: "error", final: true,
        texto: "✗ Sin respuesta del ejecutor de Planeta" + (ej && ej.vivo === false ? " (sin latido" + (ej.ultimo ? " desde las " + ej.ultimo : "") + ")" : "") + ". No se da nada por apagado.",
        transitorio: "",
      };
    }
    if (orden.estado === "recogida") {
      return { fase: "curso", tono: "curso", final: false, texto: "En curso en Planeta · " + v.ger + "…" + sim + " · encolada " + horaDe(orden), transitorio: v.ger + "… (en curso en Planeta)" };
    }
    const sinLatido = ej && ej.vivo === false ? " · ejecutor de Planeta sin latido" + (ej.ultimo ? " desde las " + ej.ultimo : "") : "";
    return { fase: "encolada", tono: "curso", final: false, texto: "Encolada " + horaDe(orden) + " · " + v.ger + "… (pendiente)" + sim + sinLatido, transitorio: v.ger + "… (pendiente)" };
  }

  if (orden.estado === "caducada") {
    return { fase: "caducada", tono: "error", final: true, texto: "✗ " + (orden.detalle || "ningún ejecutor de Planeta la recogió a tiempo") + ". No se da nada por apagado.", transitorio: "" };
  }

  if (orden.estado === "fallida") {
    const fallos = ids.filter((id) => por[id] && por[id].ok === false);
    const oks = ids.filter((id) => por[id] && por[id].ok !== false);
    const motivo = orden.detalle || (fallos[0] && (por[fallos[0]].error || por[fallos[0]].detalle)) || "el ejecutor no confirmó la orden";
    let texto;
    if (oks.length && fallos.length) {
      texto = "✗ Orden ejecutada en " + oks.length + "/" + ids.length + " · " + fallos.map((id) => etiquetaPc(id) + " falló: " + (por[id].error || por[id].detalle || motivo)).join(" · ");
    } else {
      const que = orden.accion === "apagar_monitor" ? "No se apagó el monitor" : orden.accion === "apagar" ? "No se apagó el equipo" : "La orden falló";
      texto = "✗ " + que + ": " + motivo;
    }
    if (orden.terminadoHora) texto += " (" + orden.terminadoHora + ")";
    return { fase: "fallida", tono: "error", final: true, texto, transitorio: "" };
  }

  if (orden.estado === "hecha") {
    const hora = orden.terminadoHora || orden.hora || "";
    if (orden.simulado) {
      return { fase: "simulada", tono: "aviso", final: true, texto: "Orden simulada" + (hora ? " (" + hora + ")" : "") + ": no toca los equipos. No se da nada por apagado.", transitorio: "" };
    }
    const verificada = orden.verificacion === "verificada" || (ids.length > 0 && ids.every((id) => por[id] && por[id].ok !== false && por[id].verificado === true));
    if (verificada) {
      const extra = orden.accion === "apagar" ? " (sin respuesta en red)" : "";
      return {
        fase: "verificada", tono: "ok", final: true,
        texto: "✓ " + v.hecho + " verificado" + extra + (hora ? " (" + hora + ")" : "") + ": " + listaEquipos(ids, por, true),
        transitorio: "",
      };
    }
    const oks = ids.filter((id) => !por[id] || por[id].ok !== false);
    const partes = listaEquipos(ids, por, true);
    return {
      fase: "sin_verificar", tono: "aviso", final: true,
      texto: "Orden ejecutada en " + oks.length + "/" + (ids.length || oks.length) + (hora ? " (" + hora + ")" : "") + " · sin verificación de hardware" + (partes ? ": " + partes : "") + ". No se marca como apagado hasta verificarlo.",
      transitorio: "",
    };
  }

  return { fase: String(orden.estado || ""), tono: "curso", final: false, texto: String(orden.estado || ""), transitorio: "" };
}

/** Orden que hay que seguir: la activa guardada, o la más reciente pendiente/recogida. */
export function ordenSeguida(datos, idActiva) {
  const ordenes = datos?.ordenes || [];
  if (idActiva) {
    if (datos?.orden && datos.orden.id === idActiva) return datos.orden;
    const hit = ordenes.find((o) => o.id === idActiva);
    if (hit) return hit;
  }
  return ordenes.find((o) => o.estado === "pendiente" || o.estado === "recogida") || null;
}

export function pcPorId(datos, id) {
  const n = idPc(id);
  return (datos?.pcs || []).find((p) => p.id === n) || null;
}

/** Texto de equipo y de monitor, separado, a partir del estado confirmado y de la orden en curso. */
export function estadoVisible(id, datos, orden, ahora = Date.now()) {
  const pc = pcPorId(datos, id);
  const n = idPc(id);
  const fb = orden ? feedbackOrden(orden, datos, ahora) : null;
  const enCurso = !!(fb && !fb.final && pcsDeOrden(orden).includes(n));
  let equipo = pc ? (pc.energia === "encendido" ? "encendido" : pc.energia === "apagado" ? "apagado" : "sin datos") : "sin datos";
  if (equipoVerificadoApagado(pc)) equipo = "apagado verificado" + (pc.apagadoVerificadoHora ? " (" + pc.apagadoVerificadoHora + ")" : "");
  let monitor = monitorVerificadoApagado(pc) ? "monitor apagado verificado" + (pc.monitorVerificadoHora ? " (" + pc.monitorVerificadoHora + ")" : "") : "activo";
  if (pc && pc.ultimoErrorEnergia && !monitorVerificadoApagado(pc)) {
    // El error se muestra, pero no cambia el estado real a apagado.
  }
  if (enCurso && orden.accion === "apagar_monitor") monitor = fb.transitorio || "apagando monitor…";
  else if (enCurso && orden.accion === "apagar") equipo = fb.transitorio || "apagando…";
  else if (enCurso && orden.accion === "encender") equipo = fb.transitorio || "encendiendo…";
  else if (orden && orden.estado === "fallida" && pcsDeOrden(orden).includes(n) && orden.accion === "apagar_monitor" && !monitorVerificadoApagado(pc)) {
    monitor = "error al apagar";
  }
  return { equipo, monitor, monitorApagado: monitorVerificadoApagado(pc) };
}
