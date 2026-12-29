/**
 * win95-xpaceos-adaptador.mjs — el plano de XpaceOS como formato «Custom» del Adaptador de admira.studio
 * (Carlos, 19-12-2026: «definir nuevos formatos o combinaciones de pantallas desde XpaceOS en win95 con su canvas»).
 *
 * El plano vive en el localStorage de admira.live, que admira.studio no puede leer. Sale de dos maneras, siempre a
 * petición de la persona y sin pasar por ningún servidor:
 *   · «Usar en Adaptador» abre admira.studio/adaptaciones/#xpaceos=<plano> (el fragmento no viaja en la petición);
 *   · /windows95/plano-adaptador.html lo entrega con postMessage a la ventana del Adaptador que la abrió.
 * Solo viajan nombre, posición y medidas de cada pantalla. Formato: adaptaciones/custom-xpaceos.mjs (admira-studio).
 */
import { ID_NAVEGADOR_EL, huella, tamano, leerDisposicion } from "./win95-xpaceos-lib.mjs?v=20261229-columna-modo1";
import { repartoContenido } from "./win95-xpaceos-modos-contenido.mjs?v=20261229-columna-modo1";

export const ADAPTADOR_URL = "https://www.admira.studio/adaptaciones/";
export const DESTINOS = ["https://www.admira.studio", "https://admira.studio"];

/**
 * Plano para el Adaptador, o null si en el canvas solo está este navegador.
 * Lleva además el modo de contenido del Xpacio (normal | clonado | extendido), las pantallas objetivo
 * (selección con Ctrl de 2 o más, si se pasa; si no, todas) y, en Extendido, la región normalizada de cada una.
 */
export function planoParaAdaptador(disp, nombre, seleccion, disponibilidad = null) {
  const els = disp?.elementos || [];
  if (!els.some((e) => e.id !== ID_NAVEGADOR_EL)) return null;
  const plano = { v: 1, xpace: disp.xpace, nombre: disp.xpace === "navegador" ? "XpaceOS" : nombre || disp.xpace,
    pantallas: els.map((e) => {
      const t = tamano(e), p = huella(e);
      return { id: e.id, nombre: e.nombre, x: e.x, y: e.y, w: t.desconocido ? null : t.w, h: t.desconocido ? null : t.h,
        ...(e.id === ID_NAVEGADOR_EL && { navegador: true }), ...((p.w !== t.w || p.h !== t.h) && { pw: p.w, ph: p.h }) };
    }) };
  const reparto = repartoContenido(disp, seleccion, disponibilidad);
  plano.modoContenido = reparto.modoContenido;
  if (reparto.modoContenido !== "normal") plano.objetivoContenido = reparto.objetivo;
  if (reparto.modoContenido === "extendido") {
    plano.envolventeContenido = reparto.envolvente;
    plano.pantallas = plano.pantallas.map((p) => (reparto.regiones[p.id] ? { ...p, region: reparto.regiones[p.id] } : p));
  }
  if (reparto.modoContenido !== "normal" && reparto.excluidas) {
    plano.excluidasContenido = reparto.excluidas;
    plano.pantallas = plano.pantallas.map((p) => reparto.excluidas[p.id] ? { ...p, excluidaContenido: true } : p);
  }
  return plano;
}
export function enlaceAdaptador(plano) {
  const bytes = new TextEncoder().encode(JSON.stringify(plano));
  const b64 = btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join(""));
  return ADAPTADOR_URL + "#xpaceos=" + b64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** El plano guardado en este navegador: el del Xpace activo o, si no tiene pantallas, el de «Este navegador». */
export function planoGuardado(storage, activo) {
  for (const id of new Set([activo, "navegador"])) {
    const plano = planoParaAdaptador(leerDisposicion(storage, id));
    if (plano) return plano;
  }
  return null;
}
