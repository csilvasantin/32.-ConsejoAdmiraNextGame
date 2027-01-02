/**
 * win95-xpacio-lib.mjs — XpaceOS (antes «Xpacio») de Win95 Xperience (Carlos, 13-12-2026; renombrado a XpaceOS a las 16:32).
 * Los nombres internos (Xpacio, xpacio…) se mantienen; todo lo que se ve dice «XpaceOS».
 *
 * Un Xpacio es el entorno físico/digital desde el que se ve Admira: un conjunto de elementos
 * (pantallas, una taza, un móvil…). El Xpacio por defecto es UNO solo, con un único elemento: este
 * navegador, con la resolución que tenga ahora mismo (se actualiza al redimensionar).
 * Más adelante los setups (3 pantallas, Pantalla + taza, Pantalla + móvil…) se definirán en
 * ainimation.studio → Digital Twins → Xpacios y llegarán por el GANCHO de carga de abajo.
 *
 * ── Modelo de datos (JSON) ───────────────────────────────────────────────────────────────────────
 *   Xpacio   = { id, nombre, origen, elementos: Elemento[] }
 *       id       cadena [a-z0-9._-], única. «navegador» está reservado para el Xpacio por defecto.
 *       nombre   texto visible.
 *       origen   'predeterminado' (este navegador) | 'ainimation.studio' (futuro) | 'ejemplo'.
 *   Elemento = { id, tipo, nombre, resolucion, orientacion }
 *       tipo         'pantalla' | 'taza' | 'movil' | 'tablet' | 'altavoz' | 'camara' | 'sensor' | 'otro'
 *       nombre       texto visible.
 *       resolucion   null (p. ej. una taza) o { ancho, alto, dpr?, pantallaAncho?, pantallaAlto? } en píxeles CSS.
 *                    Al cargar acepta también el texto «1920x1080» / «1920×1080».
 *       orientacion  'horizontal' | 'vertical' | null (se deduce de la resolución si falta).
 *
 * ── Gancho de carga de setups externos ───────────────────────────────────────────────────────────
 *   cargarXpaciosExternos({ cargador }) devuelve SOLO Xpacios válidos que no sean el por defecto.
 *   Hoy no hay cargador, así que devuelve []: no se muestra ningún setup inventado. Cuando exista la
 *   fuente de ainimation.studio (Digital Twins → Xpacios; p. ej. un KV o /api/xpacios), basta con
 *   definir window.WIN95_XPACIOS_LOADER = async () => ({ xpacios: [...] }) (o un array) y la ventana
 *   «Xpacio» los lista y deja elegirlos. Cada entrada se valida con normalizarXpacio().
 *
 * Todo son funciones puras (sin DOM): la ventana vive en windows95/index.html.
 */
import { MIX_ID, xpacioMix } from "./win95-xpaceos-mix.mjs";
import { FP_ID, xpacioFoldPhones } from "./win95-foldphones-lib.mjs?v=20270102-foldphones";

export const XPACIO_LS_KEY = "admira-win95-xpaceos";
/** Clave anterior (r599, «Xpacio»): se migra al leer a XPACIO_LS_KEY y se borra. */
export const XPACIO_LS_KEY_ANTIGUA = "admira-win95-xpacio";
export const XPACIO_ID_NAVEGADOR = "navegador";
/** Xpacio inicial de XpaceOS (Carlos, 28-12-2026): Planeta, con los cinco sobremesa AdmiraNeXT01–05. */
export const XPACIO_ID_PLANETA = "planeta";
export const XPACIO_ID_DEFECTO = XPACIO_ID_PLANETA;
/** Clave que marca que la persona ya eligió un Xpacio en el selector (se respeta su elección). */
export const XPACIO_LS_ELEGIDO = "admira-win95-xpaceos-elegido";

/**
 * Los cinco sobremesa de la zona interactiva de Planeta (mismos id que win95-envio-lib.mjs y
 * win95-asignacion-lib.mjs). pantallas: disposición registrada por la flota (win95-energia-lib.mjs,
 * GRUPO_ULTRAWIDE): 01, 03 y 05 son ultrawide; 02 y 04 tienen dos monitores.
 * No se registra ninguna resolución: la tabla muestra «—» mientras no haya un dato real.
 */
export const MAQUINAS_PLANETA = [
  { id: "admiranext01", nombre: "AdmiraNeXT01", pantallas: "ultrawide" },
  { id: "admiranext02", nombre: "AdmiraNeXT02", pantallas: "doble" },
  { id: "admiranext03", nombre: "AdmiraNeXT03", pantallas: "ultrawide" },
  { id: "admiranext04", nombre: "AdmiraNeXT04", pantallas: "doble" },
  { id: "admiranext05", nombre: "AdmiraNeXT05", pantallas: "ultrawide" },
];
export const PREFIJO_MAQUINA_PLANETA = "planeta-";

/** El Xpacio Planeta: cinco elementos, uno por máquina. */
export function xpacioPlaneta() {
  return {
    id: XPACIO_ID_PLANETA, nombre: "Planeta", origen: "flota",
    elementos: MAQUINAS_PLANETA.map((m) => ({ id: PREFIJO_MAQUINA_PLANETA + m.id, tipo: "pantalla", nombre: m.nombre, resolucion: null, orientacion: "horizontal" })),
  };
}
export const TIPOS_ELEMENTO = ["pantalla", "taza", "movil", "tablet", "reloj", "teclado", "ventilador", "altavoz", "camara", "sensor", "otro"];
export const ETIQUETA_TIPO = { pantalla: "Pantalla", taza: "Taza", movil: "Móvil", tablet: "Tablet", reloj: "Reloj", teclado: "Teclado", ventilador: "Ventilador", altavoz: "Altavoz", camara: "Cámara", sensor: "Sensor", otro: "Otro" };
export const ORIGEN_AINIMATION = "ainimation.studio";
export const RUTA_DEFINICION = "ainimation.studio → Digital Twins";

const ID_OK = /^[a-z0-9][a-z0-9._-]{0,63}$/;
const entero = (n) => (Number.isFinite(+n) && +n > 0 ? Math.round(+n) : 0);

/** Mide el navegador: viewport, devicePixelRatio y tamaño de pantalla. Tolera un win sin screen. */
export function medirNavegador(win) {
  const w = win || {};
  const scr = w.screen || {};
  return {
    ancho: entero(w.innerWidth), alto: entero(w.innerHeight),
    dpr: Number.isFinite(+w.devicePixelRatio) && +w.devicePixelRatio > 0 ? Math.round(+w.devicePixelRatio * 100) / 100 : 1,
    pantallaAncho: entero(scr.width), pantallaAlto: entero(scr.height),
  };
}

export function orientacionDe(ancho, alto) {
  const a = entero(ancho), b = entero(alto);
  if (!a || !b) return null;
  return b > a ? "vertical" : "horizontal";
}

/** El Xpacio por defecto: un único elemento, este navegador, con su resolución viva. */
export function xpacioNavegador(medida) {
  const m = medida || {};
  const res = { ancho: entero(m.ancho), alto: entero(m.alto), dpr: m.dpr || 1, pantallaAncho: entero(m.pantallaAncho), pantallaAlto: entero(m.pantallaAlto) };
  return {
    id: XPACIO_ID_NAVEGADOR, nombre: "Este navegador", origen: "predeterminado",
    elementos: [{ id: "navegador-0", tipo: "pantalla", nombre: "Navegador", resolucion: res, orientacion: orientacionDe(res.ancho, res.alto) }],
  };
}

/** «1280×720», «1280×720 @2x», o «sin resolución». */
export function textoResolucion(res) {
  if (!res || !entero(res.ancho) || !entero(res.alto)) return "sin resolución";
  const dpr = res.dpr && res.dpr !== 1 ? " @" + res.dpr + "x" : "";
  return entero(res.ancho) + "×" + entero(res.alto) + dpr;
}

function resolucionDe(r) {
  if (!r) return null;
  if (typeof r === "string") {
    const m = r.trim().match(/^(\d{2,5})\s*[x×]\s*(\d{2,5})$/i);
    return m ? { ancho: +m[1], alto: +m[2] } : null;
  }
  if (typeof r === "object" && entero(r.ancho) && entero(r.alto)) {
    const o = { ancho: entero(r.ancho), alto: entero(r.alto) };
    if (Number.isFinite(+r.dpr) && +r.dpr > 0) o.dpr = Math.round(+r.dpr * 100) / 100;
    if (entero(r.pantallaAncho) && entero(r.pantallaAlto)) { o.pantallaAncho = entero(r.pantallaAncho); o.pantallaAlto = entero(r.pantallaAlto); }
    return o;
  }
  return null;
}

const texto = (s, max) => String(s == null ? "" : s).replace(/[\u0000-\u001f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);

/** Valida y limpia un Elemento; devuelve null si no vale. */
export function normalizarElemento(e, idx) {
  if (!e || typeof e !== "object") return null;
  const tipo = String(e.tipo || "").toLowerCase();
  if (!TIPOS_ELEMENTO.includes(tipo)) return null;
  const nombre = texto(e.nombre, 60) || ETIQUETA_TIPO[tipo];
  const resolucion = resolucionDe(e.resolucion);
  let orientacion = e.orientacion === "vertical" || e.orientacion === "horizontal" ? e.orientacion : null;
  if (!orientacion && resolucion) orientacion = orientacionDe(resolucion.ancho, resolucion.alto);
  const id = ID_OK.test(String(e.id || "")) ? String(e.id) : tipo + "-" + (idx || 0);
  return { id, tipo, nombre, resolucion, orientacion };
}

/** Valida y limpia un Xpacio; devuelve null si no vale (sin id válido, sin nombre o sin elementos). */
export function normalizarXpacio(x) {
  if (!x || typeof x !== "object") return null;
  const id = String(x.id || "");
  if (!ID_OK.test(id)) return null;
  const nombre = texto(x.nombre, 80);
  if (!nombre) return null;
  const elementos = (Array.isArray(x.elementos) ? x.elementos : []).map((e, i) => normalizarElemento(e, i)).filter(Boolean).slice(0, 24);
  if (!elementos.length) return null;
  const origen = x.origen === "ejemplo" ? "ejemplo" : x.origen === ORIGEN_AINIMATION ? ORIGEN_AINIMATION : x.origen === "predeterminado" ? "predeterminado" : ORIGEN_AINIMATION;
  return { id, nombre, origen, elementos };
}

/**
 * Gancho: carga setups definidos fuera (ainimation.studio → Digital Twins → Xpacios).
 * Sin cargador devuelve [] (por ahora solo existe el Xpacio por defecto). Nunca lanza.
 * El por defecto («navegador») no se puede redefinir desde fuera.
 */
export async function cargarXpaciosExternos(opciones) {
  const cargador = opciones && opciones.cargador;
  if (typeof cargador !== "function") return [];
  try {
    const r = await cargador();
    const lista = Array.isArray(r) ? r : r && Array.isArray(r.xpacios) ? r.xpacios : [];
    const vistos = new Set([XPACIO_ID_NAVEGADOR]);
    const out = [];
    for (const x of lista) {
      const n = normalizarXpacio(x);
      if (!n || vistos.has(n.id) || n.origen === "ejemplo") continue;
      vistos.add(n.id); out.push(n);
    }
    return out;
  } catch (_) { return []; }
}

/**
 * Ejemplos de lo que vendrá. NO son reales: se etiquetan «ejemplo / próximamente» y no se pueden elegir.
 * No llevan resolución (no se inventa ningún dato).
 */
export const EJEMPLOS_PROXIMAMENTE = [
  { id: "ejemplo-3-pantallas", nombre: "3 pantallas", origen: "ejemplo", elementos: [{ tipo: "pantalla", nombre: "Pantalla 1" }, { tipo: "pantalla", nombre: "Pantalla 2" }, { tipo: "pantalla", nombre: "Pantalla 3" }] },
  { id: "ejemplo-pantalla-taza", nombre: "Pantalla + taza", origen: "ejemplo", elementos: [{ tipo: "pantalla", nombre: "Pantalla" }, { tipo: "taza", nombre: "Taza" }] },
  { id: "ejemplo-pantalla-movil", nombre: "Pantalla + móvil", origen: "ejemplo", elementos: [{ tipo: "pantalla", nombre: "Pantalla" }, { tipo: "movil", nombre: "Móvil", orientacion: "vertical" }] },
].map((x) => normalizarXpacio(x));

export function esSeleccionable(x) { return !!x && x.origen !== "ejemplo"; }

/** Lista elegible: Planeta (inicial), «Este navegador» (con la medida viva) y luego los externos válidos. */
export function listaXpacios(medida, externos) {
  const lista = [xpacioPlaneta(), xpacioFoldPhones(), xpacioMix(), xpacioNavegador(medida)];
  lista.push({ id: "custom", nombre: "Custom", origen: "personal", elementos: [] });
  for (const x of externos || []) { const n = normalizarXpacio(x); if (n && n.id !== XPACIO_ID_NAVEGADOR && n.id !== XPACIO_ID_PLANETA && n.id !== FP_ID && n.id !== MIX_ID && esSeleccionable(n) && !lista.some((y) => y.id === n.id)) lista.push(n); }
  return lista;
}

/** El Xpacio activo: el elegido si sigue en la lista; si no, el inicial (Planeta) o el primero. */
export function elegirActivo(lista, id) {
  const l = lista || [];
  return l.find((x) => x.id === id && esSeleccionable(x)) || l.find((x) => x.id === XPACIO_ID_DEFECTO && esSeleccionable(x)) || l[0] || null;
}

/**
 * Xpacio elegido. Sin elección guardada, Planeta (inicial). Una elección hecha en el selector se
 * respeta siempre (también «Este navegador»). Un «navegador» guardado antes de existir el selector
 * de Xpacios no era una elección (era el único posible), así que pasa a Planeta una sola vez.
 */
export function leerElegido(storage) {
  try {
    let v = storage && storage.getItem(XPACIO_LS_KEY);
    if (!v && storage) {   // migración desde «Xpacio» (r599)
      const viejo = storage.getItem(XPACIO_LS_KEY_ANTIGUA);
      if (viejo && ID_OK.test(viejo)) { storage.setItem(XPACIO_LS_KEY, viejo); v = viejo; }
      if (viejo != null && typeof storage.removeItem === "function") storage.removeItem(XPACIO_LS_KEY_ANTIGUA);
    }
    if (!v || !ID_OK.test(v)) return XPACIO_ID_DEFECTO;
    const elegido = storage.getItem(XPACIO_LS_ELEGIDO) === "1";
    if (!elegido && v === XPACIO_ID_NAVEGADOR) return XPACIO_ID_DEFECTO;
    return v;
  } catch (_) { return XPACIO_ID_DEFECTO; }
}
export function guardarElegido(storage, id) {
  try { if (storage && ID_OK.test(String(id))) { storage.setItem(XPACIO_LS_KEY, String(id)); storage.setItem(XPACIO_LS_ELEGIDO, "1"); return true; } } catch (_) {}
  return false;
}

/** Resumen de un elemento: «Pantalla · 1280×720 @2x · horizontal». */
export function resumenElemento(e) {
  const partes = [ETIQUETA_TIPO[e.tipo] || e.tipo];
  if (e.resolucion) partes.push(textoResolucion(e.resolucion));
  if (e.orientacion) partes.push(e.orientacion);
  return partes.join(" · ");
}

/** Texto del tooltip del icono de la bandeja: «Xpacio: Este navegador · 1280×720 @2x». */
export function tooltipXpacio(x) {
  if (!x) return "XpaceOS";
  const el = x.elementos || [];
  if (x.id === XPACIO_ID_PLANETA) return "XpaceOS: " + x.nombre + " · " + el.length + " máquinas";
  if (el.length === 1) return "XpaceOS: " + x.nombre + " · " + textoResolucion(el[0].resolucion);
  return "XpaceOS: " + x.nombre + " · " + el.length + " elementos";
}

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/** Dibujo sencillo del Xpacio como SVG retro (una caja por elemento, a escala de su proporción). */
export function svgXpacio(x) {
  const els = (x && x.elementos) || [];
  const H = 96, pad = 10, gap = 14;
  let cx = pad, partes = [];
  els.forEach((e) => {
    const vert = e.orientacion === "vertical";
    let w = 0, h = 0, cuerpo = "";
    if (e.tipo === "taza") {
      w = 30; h = 34;
      cuerpo = '<rect x="0.5" y="6.5" width="22" height="26" fill="#fff" stroke="#000"/><path d="M22.5 11.5h5v12h-5" fill="none" stroke="#000" stroke-width="2"/><rect x="2" y="8" width="19" height="4" fill="#804000"/>';
    } else if (e.tipo === "movil" || e.tipo === "tablet") {
      const base = e.tipo === "movil" ? 34 : 54, largo = e.tipo === "movil" ? 62 : 72;
      w = vert ? base : largo; h = vert ? largo : base;
      cuerpo = '<rect x="0.5" y="0.5" width="' + (w - 1) + '" height="' + (h - 1) + '" rx="3" fill="#c0c0c0" stroke="#000"/><rect x="3" y="4" width="' + (w - 6) + '" height="' + (h - 10) + '" fill="#008080"/>';
    } else if (e.tipo === "pantalla") {
      const r = e.resolucion && e.resolucion.ancho && e.resolucion.alto ? e.resolucion.ancho / e.resolucion.alto : (vert ? 9 / 16 : 16 / 9);
      let ph = 54, pw = Math.round(ph * r);
      if (pw > 100) { pw = 100; ph = Math.max(24, Math.round(pw / r)); }
      if (pw < 30) { pw = 30; ph = Math.min(74, Math.round(pw / r)); }
      w = pw + 8; h = ph + 14;
      cuerpo = '<rect x="0.5" y="0.5" width="' + (w - 1) + '" height="' + (ph + 7) + '" fill="#c0c0c0" stroke="#000"/><rect x="4" y="4" width="' + pw + '" height="' + ph + '" fill="#008080"/><rect x="' + (w / 2 - 6) + '" y="' + (ph + 8) + '" width="12" height="3" fill="#808080"/>';
    } else {
      w = 36; h = 36;
      cuerpo = '<rect x="0.5" y="0.5" width="35" height="35" fill="#c0c0c0" stroke="#000"/><circle cx="18" cy="18" r="6" fill="#ffff00" stroke="#000"/>';
    }
    const y = Math.max(2, Math.round((H - 22 - h) / 2) + 2);
    partes.push('<g transform="translate(' + cx + ',' + y + ')">' + cuerpo + '</g>');
    const etiq = esc((ETIQUETA_TIPO[e.tipo] || e.tipo));
    partes.push('<text x="' + Math.round(cx + w / 2) + '" y="' + (H - 6) + '" text-anchor="middle" font-size="10" font-family="Tahoma,Arial,sans-serif" fill="#000">' + etiq + '</text>');
    cx += Math.max(w, 44) + gap;
  });
  const W = Math.max(120, cx - gap + pad);
  return '<svg viewBox="0 0 ' + W + " " + H + '" width="' + W + '" height="' + H + '" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="' + esc(x ? x.nombre : "Xpacio") + '">' + partes.join("") + "</svg>";
}
