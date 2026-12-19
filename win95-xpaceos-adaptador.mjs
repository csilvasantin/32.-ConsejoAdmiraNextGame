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
import { ID_NAVEGADOR_EL, huella, tamano, leerDisposicion } from "./win95-xpaceos-lib.mjs?v=20261215-iot13";

export const ADAPTADOR_URL = "https://www.admira.studio/adaptaciones/";
export const DESTINOS = ["https://www.admira.studio", "https://admira.studio"];

/** Plano para el Adaptador, o null si en el canvas solo está este navegador. */
export function planoParaAdaptador(disp, nombre) {
  const els = disp?.elementos || [];
  if (!els.some((e) => e.id !== ID_NAVEGADOR_EL)) return null;
  return { v: 1, xpace: disp.xpace, nombre: disp.xpace === "navegador" ? "XpaceOS" : nombre || disp.xpace,
    pantallas: els.map((e) => {
      const t = tamano(e), p = huella(e);
      return { id: e.id, nombre: e.nombre, x: e.x, y: e.y, w: t.desconocido ? null : t.w, h: t.desconocido ? null : t.h,
        ...(e.id === ID_NAVEGADOR_EL && { navegador: true }), ...((p.w !== t.w || p.h !== t.h) && { pw: p.w, ph: p.h }) };
    }) };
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
