/**
 * Netscape de Win95 («Chrome disfrazado», Carlos t1532u · 11-dic-2026): lógica PURA de portapapeles y
 * arrastrar-y-soltar de la barra de direcciones. Sin DOM propio: recibe nodos o DataTransfer ya hechos.
 *
 * Causa de «no me deja pegar URLs» (windows95/index.html):
 *   1. `document.addEventListener('contextmenu', e => e.preventDefault())` mataba el menú nativo
 *      (clic derecho → Pegar / Copiar / Seleccionar todo) también en los campos de texto.
 *   2. Tras Intro la barra perdía el foco (blur) y Ctrl/Cmd+V caía en el atajo del escritorio
 *      «pegar iconos», que hace preventDefault: parecía que no pegaba nada.
 *   3. Arrastrar un enlace sobre la ventana no hacía nada (y sobre el iframe lo recibía el iframe).
 *   4. `body{user-select:none}` sin excepción para inputs (Safari/WebKit no deja escribir ni pegar así).
 */

const TIPOS_TEXTO_INPUT = new Set(["", "text", "search", "url", "tel", "email", "password", "number"]);

/** ¿Es un campo donde se escribe (se debe dejar el menú nativo y los atajos de portapapeles)? */
export function esCampoDeTexto(el) {
  if (!el || el.nodeType !== 1) return false;
  const tag = String(el.tagName || "").toUpperCase();
  if (tag === "TEXTAREA") return true;
  if (tag === "INPUT") return TIPOS_TEXTO_INPUT.has(String(el.getAttribute ? el.getAttribute("type") || "" : el.type || "").toLowerCase());
  if (el.isContentEditable === true) return true;
  return false;
}

/** Devuelve la primera dirección http(s) de un texto (o ""), tolerando espacios, saltos y <> o comillas. */
export function primeraDireccion(texto) {
  const t = String(texto == null ? "" : texto).replace(/[\u200b-\u200d\ufeff]/g, "");
  const m = t.match(/https?:\/\/[^\s<>"'`]+/i);
  return m ? m[0].replace(/[),.;]+$/, "") : "";
}

/**
 * Qué se hace con un texto pegado/soltado: una dirección → «url»; una sola línea → se deja tal cual (el omnibox
 * decide: dominio sin esquema o búsqueda); varias líneas → se toma la primera no vacía.
 */
export function textoParaBarra(texto) {
  const crudo = String(texto == null ? "" : texto).replace(/[\u200b-\u200d\ufeff]/g, "");
  const url = primeraDireccion(crudo);
  if (url) return { tipo: "url", texto: url };
  const linea = crudo.split(/\r?\n/).map((s) => s.trim()).find(Boolean) || "";
  return { tipo: linea ? "texto" : "vacio", texto: linea };
}

/**
 * Lo que trae un arrastre: URL (text/uri-list, primero), si no text/plain. Ignora ficheros.
 * `dt` = DataTransfer (o algo con getData y types).
 */
export function textoDeArrastre(dt) {
  if (!dt) return "";
  let uri = "", plano = "";
  try { uri = String(dt.getData("text/uri-list") || ""); } catch (_) {}
  const lineaUri = uri.split(/\r?\n/).map((s) => s.trim()).find((s) => s && !s.startsWith("#"));
  if (lineaUri) return lineaUri;
  try { plano = String(dt.getData("text/plain") || ""); } catch (_) {}
  if (!plano) { try { plano = String(dt.getData("text") || ""); } catch (_) {} }
  return textoParaBarra(plano).texto;
}

/** ¿El arrastre lleva texto o enlace (y no solo ficheros)? Sirve para armar la zona de soltar. */
export function arrastreConTexto(dt) {
  if (!dt) return false;
  const tipos = Array.from(dt.types || []).map((t) => String(t).toLowerCase());
  return tipos.includes("text/uri-list") || tipos.includes("text/plain") || tipos.includes("text");
}

/** ¿El arrastre lleva ficheros? (se ignoran: soltarlos fuera de un campo haría que Chrome abra el fichero y deje Win95). */
export function arrastreConFicheros(dt) {
  if (!dt) return false;
  return Array.from(dt.types || []).map((t) => String(t).toLowerCase()).includes("files");
}

/** Añade autoplay=1 a un embed de YouTube (las URLs pegadas se reproducen dentro de la ventana). */
export function conAutoplay(src) {
  try {
    const u = new URL(String(src));
    if (!/(^|\.)youtube(-nocookie)?\.com$/i.test(u.hostname)) return String(src);
    if (!/^\/embed\//.test(u.pathname)) return String(src);
    if (!u.searchParams.has("autoplay")) u.searchParams.set("autoplay", "1");
    return u.toString();
  } catch (_) {
    return String(src);
  }
}
