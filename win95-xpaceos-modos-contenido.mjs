/**
 * win95-xpaceos-modos-contenido.mjs — modo de reparto de contenidos en XpaceOS
 * (Carlos, 28-12-2026 13:38: «tenemos que poder añadir los botones de extendido, clonado y normal
 * que es el que sale por defecto en los contenidos»).
 *
 *  · normal    (por defecto): cada pantalla reproduce su propio contenido.
 *  · clonado   : el mismo contenido en todas las pantallas del grupo (selección con Ctrl de 2 o más;
 *                si no, todas las del Xpacio).
 *  · extendido : un único lienzo continuo repartido entre las pantallas del grupo según su posición
 *                y tamaño reales en el plano (x, y, ancho, alto).
 *
 * Solo configura el reparto (se guarda por Xpacio y viaja al Adaptador). No toca el Previo en vivo:
 * un monitor sin señal o apagado sigue mostrando su estado real.
 */
import { huella, cajaTotal } from "./win95-xpaceos-lib.mjs?v=20261228-renombrar1";

export const MODOS_CONTENIDO = ["normal", "clonado", "extendido"];
export const ETIQUETAS_MODO_CONTENIDO = { normal: "Normal", clonado: "Clonado", extendido: "Extendido" };
const AYUDA = {
  normal: "Normal: cada pantalla reproduce su propio contenido (por defecto)",
  clonado: "Clonado: el mismo contenido en todas las pantallas del grupo seleccionado (o de todo el Xpacio)",
  extendido: "Extendido: un único lienzo repartido entre las pantallas del grupo según su posición en XpaceOS",
};

/** Solo «normal», «clonado» o «extendido»; cualquier otro valor vuelve a «normal». */
export function normalizarModoContenido(v) {
  return MODOS_CONTENIDO.includes(v) ? v : "normal";
}
export function modoContenidoDe(disp) {
  return normalizarModoContenido(disp?.modoContenido);
}
export function fijarModoContenido(disp, modo) {
  const m = normalizarModoContenido(modo);
  const d = { ...disp };
  if (m === "normal") delete d.modoContenido; else d.modoContenido = m;
  return d;
}

/**
 * Pantallas a las que aplica el modo: la selección múltiple (Ctrl) si tiene 2 o más pantallas del plano;
 * si hay una o ninguna seleccionada, todas las pantallas del Xpacio.
 */
export function objetivoContenido(disp, seleccion) {
  const els = disp?.elementos || [];
  const ids = els.map((e) => e.id);
  const sel = [...new Set((Array.isArray(seleccion) ? seleccion : []).filter((id) => ids.includes(id)))];
  if (sel.length >= 2) return { ids: ids.filter((id) => sel.includes(id)), grupo: true };
  return { ids, grupo: false };
}

const redondear = (n) => Math.round(n * 10000) / 10000;

/**
 * Regiones normalizadas (u0, v0, u1, v1) de cada pantalla dentro de la envolvente del grupo,
 * a partir de su geometría real en el plano. Devuelve { envolvente, regiones }.
 */
export function regionesExtendido(disp, ids) {
  const els = (disp?.elementos || []).filter((e) => !ids || ids.includes(e.id));
  const c = cajaTotal(els);
  const regiones = {};
  if (!(c.w > 0) || !(c.h > 0)) return { envolvente: c, regiones };
  for (const e of els) {
    const t = huella(e);
    regiones[e.id] = {
      u0: redondear((e.x - c.x) / c.w),
      v0: redondear((e.y - c.y) / c.h),
      u1: redondear((e.x + t.w - c.x) / c.w),
      v1: redondear((e.y + t.h - c.y) / c.h),
    };
  }
  return { envolvente: c, regiones };
}

/** Reparto completo: modo, pantallas objetivo y, en Extendido, regiones por pantalla. */
export function repartoContenido(disp, seleccion) {
  const modo = modoContenidoDe(disp);
  const obj = objetivoContenido(disp, seleccion);
  const r = { modoContenido: modo, objetivo: obj.ids, grupoSeleccionado: obj.grupo };
  if (modo === "extendido") {
    const { envolvente, regiones } = regionesExtendido(disp, obj.ids);
    r.envolvente = envolvente;
    r.regiones = regiones;
  }
  return r;
}

const plural = (n) => n + (n === 1 ? " pantalla" : " pantallas");

/** Texto de la barra de estado. */
export function textoModoContenido(disp, seleccion) {
  const r = repartoContenido(disp, seleccion);
  const alcance = r.grupoSeleccionado ? "del grupo seleccionado" : "del Xpacio";
  if (r.modoContenido === "normal") return "Modo de contenido: Normal · cada pantalla, su propio contenido";
  if (r.modoContenido === "clonado") return "Modo de contenido: Clonado (" + plural(r.objetivo.length) + " " + alcance + ")";
  return "Modo de contenido: Extendido (" + plural(r.objetivo.length) + " " + alcance + ", repartido según su posición)";
}

/** Grupo de 3 botones tipo radio con estilo Win95. */
export function barraModoContenido(disp) {
  const m = modoContenidoDe(disp);
  return '<span class="xo-modocont" role="group" aria-label="Modo de contenido"><span class="xo-lab">Contenido:</span>' +
    MODOS_CONTENIDO.map((k) => '<button type="button" class="btn xo-modo xo-modocont-btn" data-xo="modo-contenido" data-modo-contenido="' + k +
      '" aria-pressed="' + (k === m) + '" title="' + AYUDA[k] + '">' + ETIQUETAS_MODO_CONTENIDO[k] + "</button>").join("") +
    "</span>";
}

/** Etiqueta discreta para una pantalla según el modo (vacía si no aplica). */
export function etiquetaPantalla(reparto, id) {
  if (!reparto || !reparto.objetivo.includes(id)) return "";
  if (reparto.modoContenido === "clonado") return "Clonado";
  if (reparto.modoContenido === "extendido") {
    const g = reparto.regiones?.[id];
    if (!g) return "Extendido";
    const pc = (n) => Math.round(n * 100);
    return "Extendido " + pc(g.u0) + "–" + pc(g.u1) + "% × " + pc(g.v0) + "–" + pc(g.v1) + "%";
  }
  return "";
}
