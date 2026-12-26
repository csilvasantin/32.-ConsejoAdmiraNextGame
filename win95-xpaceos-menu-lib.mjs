/**
 * win95-xpaceos-menu-lib.mjs — Lógica pura del menú contextual (botón derecho) de XpaceOS en Win95.
 * Bilingüe ES/EN mediante AdmiraIdioma.t (sin catalán). Sin dependencias DOM.
 */
import { cajaTotal, canal, EQUIPOS, huella, ID_NAVEGADOR_EL, IPHONE14, tamano, urlPlayerAdmiraTv } from "./win95-xpaceos-lib.mjs?v=20261226-menu1";
import { enlaceSalida } from "./win95-xpaceos-mural.mjs?v=20261218-protector2";
import { enlaceGemelo, tipoArranque } from "./win95-xpaceos-acciones.mjs?v=20261226-menu1";
import { pantalla } from "./win95-xpaceos-canales.mjs?v=20261215-iot12";

/** Equipos con puente físico / reanudación remota admitidos por POST /api/win95/arrancar-iot. */
export const PUENTE_FISICO = new Set([
  IPHONE14,
  "iphone-duo-fisico",
  "samsung-fold",
  "eink-sy11-ab"
]);

const TELEFONOS_CANAL = new Set([
  IPHONE14,
  "iphone-duo-fisico",
  "iphone-duo",
  "samsung-fold",
  "galaxy-z-fold5",
  "iphone-pro-max"
]);

/** Devuelve el texto en castellano o inglés (AdmiraIdioma.t por defecto). */
export function textoIdioma(es, en, lang) {
  if (typeof lang === "string" && lang) {
    return /^en\b/i.test(lang.trim()) ? en : es;
  }
  const api = globalThis.AdmiraIdioma;
  if (api && typeof api.t === "function") return api.t(es, en);
  const docLang = globalThis.document?.documentElement?.getAttribute?.("lang") || "";
  return /^en\b/i.test(docLang.trim()) ? en : es;
}

/** Identifica si un elemento de XpaceOS corresponde a un teléfono. */
export function esTelefono(elemento, gemelo) {
  if (!elemento && !gemelo) return false;
  if (elemento?.tipo === "movil" || gemelo?.tipo === "movil") return true;
  const id = canal(elemento?.gemelo || gemelo?.id || "");
  if (TELEFONOS_CANAL.has(id)) return true;
  const nombre = String(elemento?.nombre || gemelo?.nombre || elemento?.gemelo || "");
  return /iphone|fold|galaxy|phone|m[oó]vil|tel[eé]fono/i.test(nombre);
}

/** Devuelve la URL válida de admira.tv para abrir el player del equipo en ventana (webPlayer tiene prioridad si existe). */
export function enlacePlayer(gemelos, id) {
  if (!id || !Array.isArray(gemelos)) return "";
  const g = gemelos.find((x) => x.id === id) || gemelos.find((x) => x.id === canal(id));
  if (!g) return "";
  return urlPlayerAdmiraTv(g.webPlayer) || urlPlayerAdmiraTv(g.player) || "";
}

/** Indica si el equipo admite lanzamiento físico (por estado offline/sin señal o relanzamiento con puente configurado). */
export function puedeLanzarFisico(id, estado, salida = false) {
  if (!id) return false;
  if (salida) return true;
  if (PUENTE_FISICO.has(id)) return true;
  return Boolean(tipoArranque(id, estado));
}

/**
 * Construye la lista ordenada de opciones del menú contextual para un elemento de XpaceOS.
 * Devuelve [] si el elemento no tiene acciones aplicables (p. ej. el propio navegador).
 */
export function opcionesMenuContextual({ elemento, gemelos = [], estado = null, salida = false, ocupado = false, lang } = {}) {
  if (!elemento || elemento.id === ID_NAVEGADOR_EL) return [];
  const t = (es, en) => textoIdioma(es, en, lang);
  const id = canal(elemento.gemelo);
  const gem = Array.isArray(gemelos)
    ? (gemelos.find((g) => g.id === elemento.gemelo) || gemelos.find((g) => g.id === id) || null)
    : null;
  const tel = esTelefono(elemento, gem);
  const items = [];

  if (puedeLanzarFisico(id, estado, salida)) {
    items.push({
      id: "lanzar",
      accion: "lanzar",
      etiqueta: tel ? t("Lanzar en el teléfono", "Launch on phone") : t("Lanzar player", "Launch player"),
      deshabilitado: Boolean(ocupado)
    });
  }

  const urlPlayer = enlacePlayer(gemelos, elemento.gemelo);
  if (urlPlayer) {
    items.push({
      id: "ventana",
      accion: "ventana",
      etiqueta: tel ? t("Abrir teléfono en ventana", "Open phone in window") : t("Abrir player en ventana", "Open player in window"),
      url: urlPlayer
    });
  }

  const urlGemelo = enlaceGemelo(gemelos, elemento.gemelo);
  if (urlGemelo) {
    items.push({
      id: "gemelo",
      accion: "gemelo",
      etiqueta: t("Abrir gemelo digital", "Open digital twin"),
      url: urlGemelo
    });
  }

  if (elemento.gemelo && EQUIPOS.includes(elemento.gemelo)) {
    items.push({
      id: "ampliar",
      accion: "ampliar",
      etiqueta: t("Ampliar previo", "Enlarge preview")
    });
  }

  if (pantalla(id)) {
    items.push({
      id: "mando",
      accion: "mando",
      etiqueta: t("Mando y playlist…", "Remote & playlist…"),
      separadorAntes: items.length > 0
    });
  }

  return items;
}

/**
 * Calcula posición y tamaño iniciales de la ventana Win95 de un teléfono respetando sus proporciones reales
 * y asegurando que cabe íntegra dentro del escritorio Win95.
 */
export function medidasVentanaTelefono(elemento, escritorio = {}) {
  const deskW = Math.max(320, Number(escritorio.ancho) || 1024);
  const deskH = Math.max(240, Number(escritorio.alto) || 700);
  const t = tamano(elemento);
  const rawW = t.w > 0 ? t.w : 430;
  const rawH = t.h > 0 ? t.h : 932;

  const chromeW = 14;
  const chromeH = 62; // barra de título + barra de herramientas compacta + bordes
  const maxWinW = Math.max(260, Math.min(deskW - 16, 920));
  const maxWinH = Math.max(240, deskH - 16);
  const availW = Math.max(160, maxWinW - chromeW);
  const availH = Math.max(160, maxWinH - chromeH);

  const k = Math.min(1, availW / rawW, availH / rawH);
  const frameW = Math.max(160, Math.round(rawW * k));
  const frameH = Math.max(160, Math.round(rawH * k));

  const width = Math.min(maxWinW, Math.max(300, frameW + chromeW));
  const height = Math.min(maxWinH, Math.max(240, frameH + chromeH));
  const left = Math.max(4, Math.round((deskW - width) / 2));
  const top = Math.max(4, Math.round((deskH - height) / 2));

  return { width, height, left, top, frameW, frameH, ancho: rawW, alto: rawH };
}

/**
 * Devuelve la URL que debe cargar la ventana nativa Win95 de un teléfono:
 * - En modo "sincro" o "extendido", la salida sincronizada/recortada (/windows95/salida-xpaceos.html) con su zona real en el plano.
 * - En modo individual, la URL del player del teléfono en admira.tv.
 */
export function urlVentanaTelefono({ elemento, disp, modo = "", fuente = "", avance = 0, protector = "", urlBase = "", origen = "" } = {}) {
  const baseSegura = urlPlayerAdmiraTv(urlBase);
  if ((modo === "sincro" || modo === "extendido") && fuente && elemento && disp?.elementos?.length && origen) {
    const plano = cajaTotal(disp.elementos);
    const zona = { ...elemento, ...huella(elemento) };
    let url = enlaceSalida(origen, modo, fuente, plano, zona);
    if (fuente === "win95" && protector) url += "&protector=" + encodeURIComponent(protector);
    if (fuente === "iot" && Number.isSafeInteger(avance) && avance > 0) url += "&avance=" + avance;
    return url;
  }
  return baseSegura;
}
