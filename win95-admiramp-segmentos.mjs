/**
 * Segmentador de vídeos largos del Admira Media Player, igual que en Winamp (Carlos, 1-ene-2027,
 * «vamos con el segmentador de videos largos en Admira Media Player igual que funciona en winamp»).
 *
 * Reutiliza el segmentador que ya existía para arrastrar segmentos a XpaceOS (win95-xpaceos-previo.mjs),
 * que lee «los mismos capítulos e índice que Winamp (El Musicólogo)» en /api/win95/xpaceos-emision?segmentos=<id>.
 * Antes solo se montaba al abrir la vista Planeta de XpaceOS; aquí se monta siempre con el escritorio,
 * sin depender de XpaceOS, y añade sus estilos a la lista del Media Player.
 */
import { montarSegmentos, CSS_PREVIO } from "./win95-xpaceos-previo.mjs?v=20270101-segmentador-v2";

function estilos() {
  if (document.getElementById("mpSegmentosEstilo")) return;
  const st = document.createElement("style");
  st.id = "mpSegmentosEstilo";
  const reglas = Array.isArray(CSS_PREVIO) ? CSS_PREVIO : String(CSS_PREVIO || "").split("\n");
  st.textContent = reglas.filter((c) => c.includes("#mpList")).join("\n");
  document.head.appendChild(st);
}

function arrancar() {
  try { estilos(); montarSegmentos({}); } catch (e) { /* el escritorio sigue aunque falle el segmentador */ }
}

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", arrancar);
else arrancar();
