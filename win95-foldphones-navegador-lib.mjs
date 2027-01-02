/** Detección y órdenes del navegador de Win95. No usa identificadores del hardware. */
import { fpInterpretar, fpUrl } from "./win95-foldphones-lib.mjs";

export const FP_DUO = "iphone-duo-fisico";
export const FP_FOLD = "samsung-fold";
export const FP_LATIDO = 20000;
export const FP_VIGENCIA = 90000;

export function fpDetectarNavegador({ ua = "", platform = "", model = "", ancho = 0, alto = 0 } = {}) {
  ua = String(ua || ""); model = String(model || "");
  if (/iPhone|iPod|retroComputer95\//i.test(ua)) return FP_DUO;
  if (!/Android/i.test(ua) && !/^Android$/i.test(platform)) return null;
  const id = model + " " + ua;
  // Otros plegables conocidos (Fold5/6/7, Flip, Pixel Fold) no son el Fold8 Ultra.
  if (/SM-F(?:9[0-5]\d|958|96[0-9]|7\d)|Pixel[ ;].*Fold|Pixel Fold/i.test(id)) return null;
  if (/SM-F9\d|Galaxy Z Fold|Z Fold/i.test(id)) return FP_FOLD;
  // Si el navegador declara un modelo distinto, se necesita asociación manual.
  if (model || /\bSM-[A-Z0-9]+|\bPixel\b/i.test(ua)) return null;
  const min = Math.min(Number(ancho) || 0, Number(alto) || 0);
  const max = Math.max(Number(ancho) || 0, Number(alto) || 0);
  if (!min || !max) return null;
  const r = min / max;
  // Pantalla completa del móvil (plegada, desplegada o con pantalla partida).
  const desplegado = min >= 450 && min <= 1150 && max <= 1450 && r >= 0.65 && r <= 1;
  const plegado = min >= 260 && min <= 500 && max >= 600 && r >= 0.36 && r <= 0.45;
  return desplegado || plegado ? FP_FOLD : null;
}

/** Cualquier texto libre se muestra como aviso; las acciones conocidas se ejecutan en Win95. */
export function fpOrdenNavegador(equipo, accion, valor = "") {
  let a = accion, v = String(valor ?? "");
  if (a === "instruccion") {
    const i = fpInterpretar(equipo, v);
    if (i) { a = i.accion; v = i.valor; }
    else {
      const url = /^(?:(?:abre|abrir|open)\s+)?(https?:\/\/\S+)$/i.exec(v.trim());
      if (url) { a = "url"; v = url[1]; }
      else {
        const g = /^(?:gira|girar|rotar|rotation)(?: a)?\s+(0|90|180|270)(?:\s?°)?$/i.exec(v.trim());
        if (g) { a = "girar"; v = g[1]; }
      }
    }
  }
  if (a === "instruccion") return v.trim() ? { accion: "mensaje", valor: v } : null;
  if (a === "abrir_app" || a === "abrir_demo") return /^[a-z0-9_-]{1,64}$/i.test(v) ? { accion: a, valor: v } : null;
  if (a === "url") { const u = fpUrl(v); return u ? { accion: a, valor: u } : null; }
  if (a === "girar") return ["0", "90", "180", "270"].includes(v) ? { accion: a, valor: v } : null;
  if (a === "contenido") return /^\d{1,3}$/.test(v) ? { accion: a, valor: v } : null;
  if (["captura", "mute", "unmute", "pause", "play", "next", "prev", "etiqueta", "lanzar_sincro", "lanzar_extendido", "lanzar_random", "matar_tv"].includes(a)) return { accion: a, valor: v };
  return null;
}
