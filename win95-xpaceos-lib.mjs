import { MIX_ID, dispositivoMix, disposicionMix, completarMix } from "./win95-xpaceos-mix.mjs";
/**
 * win95-xpaceos-lib.mjs — XpaceOS: elementos IoT desde los gemelos digitales de ainimation.studio y su
 * disposición «como pantallas de un sistema operativo» (Carlos, 13-12-2026 16:32).
 *
 * ── De dónde salen los gemelos ───────────────────────────────────────────────────────────────────
 *   Fuente viva: GEMELOS_URL = https://www.ainimation.studio/digital-twins/catalogue.json
 *   (pública, JSON, Access-Control-Allow-Origin: *; en el repo csilvasantin/ainimation es
 *   digital-twins/catalogue.json). Si no se puede leer, se usa la copia GEMELOS_COPIA_URL
 *   (/windows95/xpaceos-gemelos-copia.json), con el commit de origen en el campo «origen» de la copia.
 *   Nunca se inventan especificaciones: si un gemelo no trae resolución en el catálogo, el elemento
 *   queda con resolucion:null («resolución desconocida») y se puede escribir a mano en XpaceOS.
 *
 * ── Disposición (por Xpace) ──────────────────────────────────────────────────────────────────────
 *   Disposicion = { v:1, xpace, elementos: ElementoD[] }
 *   ElementoD   = { id, tipo, nombre, gemelo|null, resolucion|null, rot:0|90, x, y, principal }
 *     x, y       esquina superior izquierda en píxeles del «escritorio virtual» (como en Pantallas de macOS).
 *     rot        90 gira el elemento (intercambia ancho y alto).
 *     El elemento «navegador-0» (este navegador) siempre está, toma su resolución viva y no se quita.
 *   Se guarda en localStorage con la clave DISPOSICION_LS_PREFIJO + id del Xpace.
 *
 * Funciones puras (sin DOM); la ventana vive en windows95/index.html + /win95-xpaceos-ui.mjs.
 */
import { FP_ID, fpDispositivo, disposicionFoldPhones, completarFoldPhones, cambiarPanelFoldPhones } from "./win95-foldphones-lib.mjs?v=20270102-foldphones";
export { FP_ID, fpDispositivo, completarFoldPhones, cambiarPanelFoldPhones };
export { MIX_ID, dispositivoMix, completarMix };
export const GEMELOS_URL = "https://www.ainimation.studio/digital-twins/catalogue.json";
export const GEMELOS_COPIA_URL = "/windows95/xpaceos-gemelos-copia.json";
export const GEMELOS_FUENTE_TEXTO = "ainimation.studio → Digital Twins (catalogue.json)";
export const DISPOSICION_LS_PREFIJO = "admira-win95-xpaceos-disposicion:";
export const ID_NAVEGADOR_EL = "navegador-0";
export const XPACE_PLANETA = "planeta";
/**
 * Máquinas del Xpacio Planeta (Carlos, 28-12-2026). pantallas según la flota (win95-energia-lib.mjs):
 * ultrawide = 01, 03 y 05; doble = dos monitores (02 y 04). dibujo = proporción SOLO para dibujar el
 * plano (ultrawide 21:9; dos monitores 16:9 + 16:9); no es una resolución y no se muestra como dato.
 */
export const MAQUINAS_PLANETA = [
  { id: "admiranext01", nombre: "AdmiraNeXT01", pantallas: "ultrawide" },
  { id: "admiranext02", nombre: "AdmiraNeXT02", pantallas: "doble" },
  { id: "admiranext03", nombre: "AdmiraNeXT03", pantallas: "ultrawide" },
  { id: "admiranext04", nombre: "AdmiraNeXT04", pantallas: "doble" },
  { id: "admiranext05", nombre: "AdmiraNeXT05", pantallas: "ultrawide" },
];
export const idMaquinaPlaneta = (pc) => "planeta-" + pc;
/**
 * Pantallas reales de Planeta Terminator (Carlos, 28-12-2026 11:45, con la foto de la sala):
 * los cinco puestos en una fila; 01, 03 y 05 con monitor ultrawide + un monitor vertical de extensión;
 * 02 y 04 con dos monitores independientes (Izq y Der). 10 pantallas.
 * caja = [x, y, ancho, alto] en píxeles de la foto de plantilla (1280×960), calcada sobre cada monitor real.
 * Los verticales no salen en la foto: van encima de su ultrawide, centrados, en proporción 9:16.
 */
export const PLANTILLA_PLANETA_FOTO = { url: "/windows95/assets/xpaceos-plantilla-planeta.webp", ancho: 1280, alto: 960, recorte: { x: 0, y: 292, ancho: 1280, alto: 226 } };
export const PANTALLAS_PLANETA = [
  { id: "planeta-admiranext01", pc: "admiranext01", nombre: "AdmiraNeXT01", clase: "ultrawide", caja: [16, 432, 238, 70], esquinas: [[17, 433], [253, 436], [253, 501], [16, 499]] },
  { id: "planeta-admiranext01-v", pc: "admiranext01", nombre: "AdmiraNeXT01 · Vertical", clase: "vertical", caja: [108, 322, 54, 96] },
  { id: "planeta-admiranext02-a", pc: "admiranext02", nombre: "AdmiraNeXT02 · Izq", clase: "doble", caja: [276, 388, 124, 86], esquinas: [[278, 392], [398, 388], [400, 468], [276, 474]] },
  { id: "planeta-admiranext02-b", pc: "admiranext02", nombre: "AdmiraNeXT02 · Der", clase: "doble", caja: [404, 386, 122, 82], esquinas: [[404, 388], [524, 386], [526, 466], [406, 468]] },
  { id: "planeta-admiranext03", pc: "admiranext03", nombre: "AdmiraNeXT03", clase: "ultrawide", caja: [548, 432, 198, 68], esquinas: [[548, 432], [746, 432], [746, 498], [548, 500]] },
  { id: "planeta-admiranext03-v", pc: "admiranext03", nombre: "AdmiraNeXT03 · Vertical", clase: "vertical", caja: [620, 322, 54, 96] },
  { id: "planeta-admiranext04-a", pc: "admiranext04", nombre: "AdmiraNeXT04 · Izq", clase: "doble", caja: [792, 390, 86, 64], esquinas: [[792, 392], [876, 390], [878, 452], [792, 454]] },
  { id: "planeta-admiranext04-b", pc: "admiranext04", nombre: "AdmiraNeXT04 · Der", clase: "doble", caja: [890, 386, 102, 68], esquinas: [[890, 388], [990, 386], [992, 452], [890, 454]] },
  { id: "planeta-admiranext05", pc: "admiranext05", nombre: "AdmiraNeXT05", clase: "ultrawide", caja: [1066, 414, 174, 74], esquinas: [[1066, 416], [1238, 414], [1240, 486], [1066, 488]] },
  { id: "planeta-admiranext05-v", pc: "admiranext05", nombre: "AdmiraNeXT05 · Vertical", clase: "vertical", caja: [1125, 308, 54, 96] },
];
export const pantallaPlaneta = (e) => {
  const id = typeof e === "string" ? e : e && e.id;
  return PANTALLAS_PLANETA.find((p) => p.id === id) || null;
};
/** La máquina de Planeta de un elemento del plano (cualquiera de sus pantallas), o null. */
export function maquinaPlaneta(e) {
  const p = pantallaPlaneta(e);
  return p ? MAQUINAS_PLANETA.find((m) => m.id === p.pc) || null : null;
}
export const textoClasePlaneta = (p) => !p ? "" : p.clase === "ultrawide" ? "ultrawide" : p.clase === "doble" ? "monitor doble" : "vertical extensión";
export const textoPantallasPlaneta = (m) => !m ? "" : m.pantallas === "ultrawide" ? "ultrawide" : "dos monitores";
/** Tamaño con el que se dibuja un elemento sin resolución conocida (solo para dibujar; no es un dato). */
export const TAM_DESCONOCIDO = { ancho: 400, alto: 400 };
/** Los tres de la «Configuración básica» de Carlos: este navegador (monitor) + iPhone Duo + Samsung Galaxy Z Fold 8. */
export const BASICA_GEMELOS = ["iphone-duo-fisico", "samsung-fold"];

export const PEQUENOS = ["eink-sy11-ab", "taza"];
// Alta física independiente del Pro Max del catálogo. No hereda su
// programación ni sus credenciales. Tamaño lógico en vertical, editable.
export const IPHONE14="iphone-14-pro-max-macstudio";
export function urlPlayerAdmiraTv(url) {
  if (typeof url !== "string" || !url) return "";
  try {
    const u = new URL(url);
    if (u.protocol !== "https:" || !["https://admira.tv", "https://www.admira.tv"].includes(u.origin) ||
        u.username || u.password) return "";
    return u.href;
  } catch { return ""; }
}
export function catalogoMacStudio(gemelos) {
  if(gemelos.some(g=>g.id===IPHONE14))return gemelos;
  return [...gemelos,{id:IPHONE14,nombre:"iPhone 14 Pro Max · USB",tipo:"movil",
    resolucion:{ancho:430,alto:932},dispositivos:null,
    url:"https://www.ainimation.studio/digital-twins/iphone-14-pro-max-macstudio/",
    player:"https://admira.tv/remotecontrol/?screen=iphone14&solo=1"}];
}
export const EQUIPOS = [IPHONE14,...BASICA_GEMELOS, ...PEQUENOS, "iphone-duo", "galaxy-z-fold5", "iphone-pro-max",
  "apple-watch-ultra", "galleon-100", "stream-deck", "admiranext01", "admiranext05"];
// Solo las dos vistas del Duo comparten canal. Cada Fold tiene su propio player.
export const canal = id => id === "iphone-duo" ? "iphone-duo-fisico" : id;
export const etiquetas = {[IPHONE14]:"iPhone 14 Pro Max",iot:"#IoT", "iphone-duo-fisico":"iPhone Duo", "iphone-duo":"Duo", "samsung-fold":"Fold 8",
  "galaxy-z-fold5":"Fold 5", "eink-sy11-ab":"SY11-ab", taza:"Taza", "apple-watch-ultra":"Watch",
  "iphone-pro-max":"Pro Max", "galleon-100":"Galleon", "stream-deck":"Stream Deck", admiranext01:"LCD 01", admiranext05:"LCD 05"};

const ID_OK = /^[a-z0-9][a-z0-9._-]{0,63}$/;
const entero = (n) => (Number.isFinite(+n) && +n > 0 ? Math.round(+n) : 0);
const texto = (s, max) => String(s == null ? "" : s).replace(/[\u0000-\u001f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);

/** Tipo de elemento a partir del id del gemelo (el catálogo no trae «tipo»). */
export function tipoDeGemelo(id) {
  const s = String(id || "");
  if (/watch/.test(s)) return "reloj";
  if (/iphone|fold|galaxy|phone/.test(s)) return "movil";
  if (/eink/.test(s)) return "pantalla";
  if (/stream-deck|galleon/.test(s)) return "teclado";
  if (/^admiranext/.test(s)) return "ventilador";
  if (/taza/.test(s)) return "taza";
  return "otro";
}

/** Resolución tal como viene en el catálogo: {width,height} o lcd:[w,h]; si no, null (desconocida). */
export function resolucionDeGemelo(screen) {
  if (!screen || typeof screen !== "object") return null;
  if (entero(screen.width) && entero(screen.height)) return { ancho: entero(screen.width), alto: entero(screen.height) };
  if (Array.isArray(screen.lcd) && entero(screen.lcd[0]) && entero(screen.lcd[1])) return { ancho: entero(screen.lcd[0]), alto: entero(screen.lcd[1]) };
  return null;
}

// No deducir una pantalla de la otra. El antiguo 1080×960 es el formato del vídeo.
const esVideoFold = (r) => r?.ancho === 1080 && r.alto === 960;
function pantallasFold(o) {
  if (o.id !== "samsung-fold") return null;
  const abierto = resolucionDeGemelo(o.screens?.open);
  const cerrado = resolucionDeGemelo(o.screens?.closed);
  return abierto && cerrado && !esVideoFold(abierto) && !esVideoFold(cerrado) ? { abierto, cerrado } : null;
}

/** Lee el catalogue.json de ainimation.studio (o su copia) y devuelve los gemelos normalizados. */
export function normalizarCatalogo(json, fuente) {
  const cat = json && json.catalogo ? json.catalogo : json;
  const objs = cat && Array.isArray(cat.objects) ? cat.objects : [];
  const gemelos = [];
  const vistos = new Set();
  for (const o of objs) {
    if (!o || !ID_OK.test(String(o.id || "")) || vistos.has(o.id)) continue;
    const nombre = texto(o.name, 80); if (!nombre) continue;
    vistos.add(o.id);
    const grupo = Array.isArray(o.devices) ? o.devices.filter((d) => ID_OK.test(String(d))) : null;
    const pantallas = pantallasFold(o);
    // El contrato del player (tools/playertaza-console y playertaza-bridge) fija el GIF en 32×16.
    const r = pantallas?.abierto || resolucionDeGemelo(o.screen) || (o.id === "taza" ? {ancho:32,alto:16} : null);
    const player = urlPlayerAdmiraTv(o.player);
    const webPlayer = urlPlayerAdmiraTv(o.webPlayer);
    gemelos.push({
      id: o.id, nombre, tipo: grupo && grupo.length ? "grupo" : tipoDeGemelo(o.id),
      resolucion: o.id === "samsung-fold" && esVideoFold(r) ? null : r,
      ...(pantallas && { pantallas }),
      url: typeof o.url === "string" && /^https:\/\//.test(o.url) ? o.url : "",
      ...(player && { player }),
      ...(webPlayer && { webPlayer }),
      dispositivos: grupo && grupo.length ? grupo : null,
    });
  }
  return { gemelos, actualizado: cat && /^\d{4}-\d{2}-\d{2}$/.test(String(cat.updated || "")) ? cat.updated : "", fuente: fuente || "" };
}

/** Carga los gemelos: primero la fuente viva, luego la copia. fetcher = fetch inyectable. Nunca lanza. */
export async function cargarGemelos(fetcher, opciones) {
  const urls = [[(opciones && opciones.url) || GEMELOS_URL, "vivo"], [(opciones && opciones.copia) || GEMELOS_COPIA_URL, "copia"]];
  let vivo;
  for (const [url, fuente] of urls) {
    const control = new AbortController();
    const reloj = setTimeout(() => control.abort(), opciones?.timeoutMs ?? 4000);
    try {
      // La copia de Win95 exige sesión. El catálogo externo nunca recibe credenciales.
      const r = await fetcher(url, { cache: "no-store", credentials: fuente === "copia" ? "same-origin" : "omit",
        signal: control.signal, headers: { accept: "application/json" } });
      if (!r || !r.ok) continue;
      const n = normalizarCatalogo(await r.json(), fuente);
      if (!n.gemelos.length) continue;
      const fold = n.gemelos.find((g) => g.id === "samsung-fold");
      // Si la CDN conserva la ficha antigua, sustituir solo el Fold y conservar los demás gemelos vivos.
      if (fuente === "vivo" && !fold?.pantallas) { vivo = n; continue; }
      if (!vivo) return n;
      if (fold?.pantallas) {
        vivo.gemelos = vivo.gemelos.filter((g) => g.id !== fold.id).concat(fold);
        vivo.fuente = "mixta";
      }
    } catch (_) {
      // Fallo de red, espera agotada o respuesta no válida: continuar con la copia.
    } finally { clearTimeout(reloj); }
  }
  return vivo || { gemelos: [], actualizado: "", fuente: "ninguna" };
}

/** Ancho y alto efectivos (girado si rot=90). desconocido=true si no hay resolución. */
export function tamano(el) {
  const r = el && el.resolucion && entero(el.resolucion.ancho) && entero(el.resolucion.alto) ? el.resolucion : null;
  const base = r || TAM_DESCONOCIDO;
  const giro = el && el.rot === 90;
  return { w: giro ? base.alto : base.ancho, h: giro ? base.ancho : base.alto, desconocido: !r };
}
export function orientacionD(el) { const t = tamano(el); return t.desconocido ? null : t.h > t.w ? "vertical" : "horizontal"; }

function elNavegador(medida) {
  const m = medida || {};
  return { id: ID_NAVEGADOR_EL, tipo: "pantalla", nombre: "Este navegador", gemelo: null,
    resolucion: entero(m.ancho) && entero(m.alto) ? { ancho: entero(m.ancho), alto: entero(m.alto) } : null, rot: 0, x: 0, y: 0, principal: true };
}

/** Elemento de disposición a partir de un gemelo (copia su resolución del catálogo, o null). */
export function elementoDeGemelo(g, idsUsados) {
  const usados = idsUsados || new Set();
  let id = "g-" + g.id, n = 2;
  while (usados.has(id)) id = "g-" + g.id + "-" + n++;
  return { id, tipo: g.tipo === "grupo" ? "otro" : g.tipo, nombre: g.nombre, gemelo: g.id,
    ...(g.pantallas && { estadoFold: "abierto" }),
    resolucion: g.resolucion ? { ancho: g.resolucion.ancho, alto: g.resolucion.alto } : null, rot: 0, x: 0, y: 0, principal: false };
}

/** Tamaño del rectángulo en el plano. La taza se amplía 20×, sin cambiar sus 32×16 píxeles. */
const DIBUJO_PLANETA = { ultrawide: { w: 2100, h: 900 }, doble: { w: 3200, h: 900 } };
export function huella(e) {
  if (e && entero(e.ancho) && entero(e.alto)) {
    // Tamaño propio en el plano (pantallas calcadas sobre una foto de plantilla o redimensionadas a mano).
    return { w: e.rot === 90 ? entero(e.alto) : entero(e.ancho), h: e.rot === 90 ? entero(e.ancho) : entero(e.alto), desconocido: !(e.resolucion && entero(e.resolucion.ancho)) };
  }
  const m = maquinaPlaneta(e);
  if (m && !(e.resolucion && entero(e.resolucion.ancho) && entero(e.resolucion.alto))) {
    const b = DIBUJO_PLANETA[m.pantallas] || DIBUJO_PLANETA.ultrawide;
    return { w: e.rot === 90 ? b.h : b.w, h: e.rot === 90 ? b.w : b.h, desconocido: true };
  }
  const t = tamano(e);
  if (e.gemelo==="taza" && e.resolucion?.ancho===32 && e.resolucion.alto===16)
    return {...t,w:t.w*20,h:t.h*20};
  return t;
}

/** Añadir también fichas sin señal, agrupando solo las distintas vistas de un mismo canal. */
export function agregarEquipos(d,gemelos,ids,ocultos=[]) {
  for (const id of ids) {
    if (d.elementos.length>=24 || ocultos.some(x=>canal(x)===canal(id)) || d.elementos.some(e=>canal(e.gemelo)===canal(id))) continue;
    const g=gemelos.find(x=>x.id===id);
    if (g && g.tipo!=="grupo") d=anadirGemelo(d,g,gemelos);
  }
  return d;
}

export function actualizarTaza(d) {
  for (const e of d.elementos.filter(e=>e.gemelo==="taza"&&!e.resolucion)) {
    const otros=d.elementos.filter(x=>x!==e);
    let nueva={...e,resolucion:{ancho:32,alto:16}};
    nueva.y+=huella(e).h-huella(nueva).h;
    if (otros.some(x=>solapan(nueva,x))) nueva=colocarALaDerecha(otros,nueva);
    d={...d,elementos:d.elementos.map(x=>x===e?nueva:x)};
  }
  return d;
}

/** Caja que envuelve todos los elementos. */
export function cajaTotal(els) {
  if (!els || !els.length) return { x: 0, y: 0, w: 0, h: 0 };
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const e of els) { const t = huella(e); x0 = Math.min(x0, e.x); y0 = Math.min(y0, e.y); x1 = Math.max(x1, e.x + t.w); y1 = Math.max(y1, e.y + t.h); }
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

/** Coloca un elemento nuevo a la derecha de todo, alineado abajo con el principal (como un móvil junto al monitor). */
export function colocarALaDerecha(els, nuevo) {
  const caja = cajaTotal(els);
  const p = els.find((e) => e.principal) || els[0];
  const t = huella(nuevo);
  const base = p ? p.y + huella(p).h : 0;
  return { ...nuevo, x: els.length ? caja.x + caja.w : 0, y: els.length ? base - t.h : 0 };
}

export function solapan(a, b) {
  const ta = huella(a), tb = huella(b);
  return a.x < b.x + tb.w && b.x < a.x + ta.w && a.y < b.y + tb.h && b.y < a.y + ta.h;
}

/**
 * Imán de bordes: dado el elemento id movido a (x,y), alinea sus bordes con los de los vecinos
 * (izq/der/arriba/abajo, pegados o enrasados) si quedan a menos de «umbral» píxeles virtuales.
 */
export function encajar(els, id, x, y, umbral) {
  const yo = els.find((e) => e.id === id); if (!yo) return { x, y };
  const t = huella(yo); const u = umbral > 0 ? umbral : 0;
  let bx = { d: u + 1, v: x }, by = { d: u + 1, v: y };
  for (const o of els) {
    if (o.id === id) continue;
    const to = huella(o);
    for (const c of [o.x, o.x + to.w, o.x - t.w, o.x + to.w - t.w]) { const d = Math.abs(c - x); if (d <= u && d < bx.d) bx = { d, v: c }; }
    for (const c of [o.y, o.y + to.h, o.y - t.h, o.y + to.h - t.h]) { const d = Math.abs(c - y); if (d <= u && d < by.d) by = { d, v: c }; }
  }
  return { x: Math.round(bx.v), y: Math.round(by.v) };
}

/** Mueve un elemento (con imán); si queda encima de otro, no se mueve (como en Pantallas del sistema). */
export function mover(disp, id, x, y, umbral) {
  const els = disp.elementos;
  const p = encajar(els, id, x, y, umbral);
  const prueba = els.map((e) => (e.id === id ? { ...e, x: p.x, y: p.y } : e));
  const yo = prueba.find((e) => e.id === id);
  if (!yo || prueba.some((o) => o.id !== id && solapan(yo, o))) return { ...disp, ok: false };
  return { ...disp, elementos: prueba, ok: true };
}

export function anadirGemelo(disp, g, catalogo) {
  const usados = new Set(disp.elementos.map((e) => e.id));
  const lista = g.tipo === "grupo" && g.dispositivos ? g.dispositivos.map((id) => (catalogo || []).find((x) => x.id === id)).filter(Boolean) : [g];
  let els = disp.elementos.slice();
  for (const gg of lista) { const nuevo = colocarALaDerecha(els, elementoDeGemelo(gg, usados)); usados.add(nuevo.id); els.push(nuevo); }
  return { ...disp, elementos: els };
}

export function quitar(disp, id) {
  if (disp.xpace === MIX_ID && dispositivoMix(id)) return disp;
  if (id === ID_NAVEGADOR_EL) return disp;
  if (disp.xpace === FP_ID && FP_ID && disp.elementos.some((e) => e.id === id && fpDispositivo(e))) return disp;
  if (!disp.elementos.some(e=>e.id===id)) return disp;
  let els = disp.elementos.filter((e) => e.id !== id);
  if (!els.some((e) => e.principal) && els.length) els = els.map((e, i) => ({ ...e, principal: i === 0 }));
  return compactar({...disp,elementos:els});
}

export const ordenPlano=els=>els.slice().sort((a,b)=>a.x-b.x || a.y-b.y);

/** Recolocar sin cambiar el principal, la identidad de las salidas ni su altura real. */
export function compactar(disp,plano=ordenPlano(disp.elementos)) {
  const els=disp.elementos;
  const principal=els.find(e=>e.principal);
  if(!principal) return disp;
  const base=principal.y+huella(principal).h;
  let x=principal.x-plano.slice(0,plano.indexOf(principal)).reduce((n,e)=>n+huella(e).w,0);
  const nuevas=new Map();
  for(const e of plano) {
    const {w,h}=huella(e);
    nuevas.set(e.id,{...e,x,y:base-h});
    x+=w;
  }
  return {...disp,elementos:els.map(e=>nuevas.get(e.id))};
}

// El puntero decide la ranura respecto al plano de inicio, no a las cajas
// que ya se están desplazando para hacer hueco durante el gesto.
export function ranura(els,id,x) {
  return els.filter(e=>e.id!==id && x>e.x+huella(e).w/2).length;
}
export function insertar(disp,id,indice) {
  const plano=ordenPlano(disp.elementos);
  const origen=plano.findIndex(e=>e.id===id);
  if(origen<0 || !Number.isInteger(indice))return disp;
  const [e]=plano.splice(origen,1);
  plano.splice(Math.max(0,Math.min(plano.length,indice)),0,e);
  return compactar(disp,plano);
}

export function marcarPrincipal(disp, id) {
  if (!disp.elementos.some((e) => e.id === id)) return disp;
  return { ...disp, elementos: disp.elementos.map((e) => ({ ...e, principal: e.id === id })) };
}

/** Cambia el panel conservando rotación y borde inferior. Si no cabe, aplica la misma regla que al girar. */
export function cambiarFold(disp, id, estado, gemelo) {
  const e = disp.elementos.find((x) => x.id === id);
  if (disp.xpace === FP_ID && fpDispositivo(e)) return cambiarPanelFoldPhones(disp, id, estado);
  if (e?.gemelo !== "samsung-fold" || gemelo?.id !== e.gemelo || !gemelo.pantallas ||
      (estado !== "abierto" && estado !== "cerrado")) return disp;
  const nuevo = { ...e, nombre: gemelo.nombre, estadoFold: estado, resolucion: { ...gemelo.pantallas[estado] } };
  if (disp.xpace === MIX_ID) {
    nuevo.nombre = e.nombre;
    const r = nuevo.resolucion, h = huella(e).h;
    nuevo.alto = h;
    nuevo.ancho = Math.max(1, Math.round(h * r.ancho / r.alto));
    nuevo.rot = 0;
  }
  nuevo.y += huella(e).h - huella(nuevo).h;
  const resto = disp.elementos.filter((x) => x.id !== id);
  const colocado = !disp.automatico && resto.some((x) => solapan(nuevo, x)) ? colocarALaDerecha(resto, nuevo) : nuevo;
  return { ...disp, elementos: disp.elementos.map((x) => x.id === id ? colocado : x) };
}

/** Actualiza disposiciones anteriores al Fold 8 sin borrar medidas que el usuario escribió a mano. */
export function sincronizarFold(disp, gemelo) {
  if (disp.xpace === MIX_ID) return disp;
  if (disp.xpace === FP_ID) return disp;
  if (!gemelo?.pantallas || gemelo.id !== "samsung-fold") return disp;
  let d = disp;
  for (const e of disp.elementos) {
    if (e.gemelo !== gemelo.id) continue;
    const r = e.resolucion;
    const estado = e.estadoFold || (!r || esVideoFold(r) ? "abierto" :
      Object.keys(gemelo.pantallas).find((k) => r.ancho === gemelo.pantallas[k].ancho && r.alto === gemelo.pantallas[k].alto));
    if (estado) {
      const t = gemelo.pantallas[estado];
      if (estado !== e.estadoFold || e.nombre !== gemelo.nombre || r?.ancho !== t.ancho || r?.alto !== t.alto)
        d = cambiarFold(d, e.id, estado, gemelo);
    } else if (e.nombre !== gemelo.nombre) {
      d = { ...d, elementos: d.elementos.map((x) => x.id === e.id ? { ...x, nombre: gemelo.nombre } : x) };
    }
  }
  return d;
}

/** Gira 90° (intercambia ancho y alto). Si al girar pisa a otro, se corre a la derecha de todo. */
export function girar(disp, id) {
  const els = disp.elementos.map((e) => (e.id === id ? { ...e, rot: e.rot === 90 ? 0 : 90 } : e));
  const yo = els.find((e) => e.id === id);
  if (!disp.automatico && yo && els.some((o) => o.id !== id && solapan(yo, o))) {
    const resto = els.filter((e) => e.id !== id);
    return { ...disp, elementos: resto.concat(colocarALaDerecha(resto, yo)) };
  }
  return { ...disp, elementos: els };
}

/** Escribe a mano la resolución de un elemento sin ella (o la corrige); null la deja desconocida. */
export function fijarResolucion(disp, id, ancho, alto) {
  const a = entero(ancho), b = entero(alto);
  return { ...disp, elementos: disp.elementos.map((e) => (e.id === id && e.id !== ID_NAVEGADOR_EL ? { ...e, ...(e.estadoFold && { estadoFold: undefined }), resolucion: a && b ? { ancho: a, alto: b } : null } : e)) };
}

/** Disposición inicial de Planeta: las cinco máquinas en fila, 01 a 05, separadas y alineadas abajo. */
export function disposicionPlaneta() {
  // Plantilla Planeta Terminator: cada pantalla en su sitio sobre la foto, en coordenadas de la foto.
  return { v: 2, xpace: XPACE_PLANETA, plantilla: true, elementos: PANTALLAS_PLANETA.map((p, i) => ({
    id: p.id, tipo: "pantalla", nombre: p.nombre, gemelo: null, resolucion: null, rot: 0,
    x: p.caja[0], y: p.caja[1], ancho: p.caja[2], alto: p.caja[3], principal: i === 0,
    ...(p.esquinas ? { esquinas: p.esquinas.map((q) => [...q]) } : {}) })) };
}

/** Planeta enseña siempre sus 10 pantallas. Una disposición guardada antes de la plantilla (v < 2, cinco máquinas
 * en dos filas) se sustituye por la plantilla; después solo se reponen las pantallas que falten, sin mover las demás. */
export function completarPlaneta(d) {
  if (!d || d.xpace !== XPACE_PLANETA) return d;
  if (!(d.v >= 2)) return disposicionPlaneta();
  let els = d.elementos.filter((e) => e.id !== ID_NAVEGADOR_EL && pantallaPlaneta(e));
  // Si una pantalla sigue exactamente en la caja anterior a este ajuste y no tiene esquinas propias,
  // se le aplica el calce fino inicial. Si Carlos ya la movió, se respeta.
  const ANTERIOR = {
    "planeta-admiranext01": [14, 432, 242, 58],
    "planeta-admiranext02-a": [278, 398, 120, 72],
    "planeta-admiranext02-b": [402, 396, 122, 72],
    "planeta-admiranext03": [546, 432, 202, 60],
    "planeta-admiranext04-a": [790, 398, 88, 56],
    "planeta-admiranext04-b": [888, 394, 102, 58],
    "planeta-admiranext05": [1064, 418, 176, 62],
  };
  els = els.map((e) => {
    const ant = ANTERIOR[e.id];
    const p = pantallaPlaneta(e);
    if (!ant || !p?.esquinas || (Array.isArray(e.esquinas) && (e.esquinas.length === 4 || e.esquinas.length === 6))) return e;
    if (e.x !== ant[0] || e.y !== ant[1] || e.ancho !== ant[2] || e.alto !== ant[3]) return e;
    return { ...e, x: p.caja[0], y: p.caja[1], ancho: p.caja[2], alto: p.caja[3], esquinas: p.esquinas.map((q) => [...q]) };
  });
  const faltan = PANTALLAS_PLANETA.filter((p) => !els.some((e) => e.id === p.id));
  const base = disposicionPlaneta().elementos;
  for (const p of faltan) els = els.concat([base.find((e) => e.id === p.id)]);
  const migrado = els.some((e) => e !== d.elementos.find((x) => x.id === e.id));
  if (!faltan.length && els.length === d.elementos.length && !migrado) return d;
  if (!els.some((e) => e.principal)) els = els.map((e, i) => ({ ...e, principal: i === 0 }));
  return { ...d, elementos: els };
}

/** Disposición inicial de un Xpace: este navegador y, si es externo, sus elementos en fila. */
export function disposicionInicial(xpaceId, medida, elementosXpace) {
  if (xpaceId === XPACE_PLANETA) return disposicionPlaneta();
  if (xpaceId === FP_ID) return disposicionFoldPhones();
  if (xpaceId === MIX_ID) return disposicionMix();
  let els = [elNavegador(medida)];
  if (xpaceId !== "navegador") {
    els = [];
    (elementosXpace || []).forEach((e, i) => {
      const n = { id: "x-" + i, tipo: e.tipo, nombre: e.nombre, gemelo: null, resolucion: e.resolucion ? { ancho: e.resolucion.ancho, alto: e.resolucion.alto } : null, rot: e.orientacion === "vertical" && e.resolucion && e.resolucion.ancho > e.resolucion.alto ? 90 : 0, x: 0, y: 0, principal: i === 0 };
      els.push(i ? colocarALaDerecha(els, n) : n);
    });
  }
  return { v: 1, xpace: xpaceId, elementos: els };
}

/** «Configuración básica»: monitor (este navegador) + iPhone Duo + Samsung Galaxy Z Fold 8, con datos del catálogo. */
export function configuracionBasica(medida, gemelos) {
  let d = disposicionInicial("navegador", medida);
  const faltan = [];
  for (const id of BASICA_GEMELOS) {
    const g = (gemelos || []).find((x) => x.id === id);
    if (g) d = anadirGemelo(d, g, gemelos); else faltan.push(id);
  }
  return { disp: d, faltan };
}

/** El navegador siempre está y con su resolución viva. */
export function conNavegadorVivo(disp, medida) {
  const nav = elNavegador(medida);
  const hay = disp.elementos.find((e) => e.id === ID_NAVEGADOR_EL);
  if (!hay) {
    if (disp.xpace !== "navegador") return disp;
    const els = disp.elementos.map((e) => ({ ...e, principal: false }));
    return { ...disp, elementos: [{ ...nav, principal: true }].concat(els) };
  }
  return { ...disp, elementos: disp.elementos.map((e) => (e.id === ID_NAVEGADOR_EL ? { ...e, resolucion: nav.resolucion, nombre: nav.nombre, tipo: "pantalla", gemelo: null } : e)) };
}

function limpiarD(e) {
  if (!e || !ID_OK.test(String(e.id || ""))) return null;
  const r = e.resolucion && entero(e.resolucion.ancho) && entero(e.resolucion.alto) ? { ancho: entero(e.resolucion.ancho), alto: entero(e.resolucion.alto) } : null;
  return { id: e.id, tipo: String(e.tipo || "otro").replace(/[^a-z]/g, "").slice(0, 20) || "otro", nombre: texto(e.nombre, 80) || "Elemento",
    ...((e.gemelo === "samsung-fold" || fpDispositivo(e)) && ["abierto", "cerrado"].includes(e.estadoFold) && { estadoFold: e.estadoFold }),
    ...(entero(e.ancho) && entero(e.alto) && { ancho: entero(e.ancho), alto: entero(e.alto) }),
    ...(() => { const c = e.esquinas; if (!Array.isArray(c) || (c.length !== 4 && c.length !== 6) || !c.every((q) => Array.isArray(q) && Number.isFinite(+q[0]) && Number.isFinite(+q[1]))) return {}; const pts = c.map((q) => [Math.round(+q[0] * 10) / 10, Math.round(+q[1] * 10) / 10]); if (pts.length === 6) return { esquinas: pts }; const [tl, tr, br, bl] = pts; const mid = (a, b) => [Math.round(((a[0] + b[0]) / 2) * 10) / 10, Math.round(((a[1] + b[1]) / 2) * 10) / 10]; return { esquinas: [tl, mid(tl, tr), tr, br, mid(bl, br), bl] }; })(),
    gemelo: e.gemelo && ID_OK.test(String(e.gemelo)) ? String(e.gemelo) : null, resolucion: r, rot: e.rot === 90 ? 90 : 0,
    // Las marcas manuales de Planeta anteriores al 29-12-2026 13:00 se descartan una vez; las nuevas llevan marcaV.
    ...(["apagada", "encendida"].includes(e.pantallaManual) && (e.marcaV === 2 || !String(e.id).startsWith("planeta-")) && { pantallaManual: e.pantallaManual, marcaV: 2 }),
    x: Number.isFinite(+e.x) ? Math.round(+e.x) : 0, y: Number.isFinite(+e.y) ? Math.round(+e.y) : 0, principal: !!e.principal };
}

export function leerDisposicion(storage, xpaceId) {
  const d = leerDisposicionCruda(storage, xpaceId);
  return d && xpaceId === XPACE_PLANETA ? completarPlaneta(d) : d && xpaceId === FP_ID ? completarFoldPhones(d) : d && xpaceId === MIX_ID ? completarMix(d) : d;
}
function leerDisposicionCruda(storage, xpaceId) {
  try {
    const j = JSON.parse((storage && storage.getItem(DISPOSICION_LS_PREFIJO + xpaceId)) || "null");
    if (!j || !Array.isArray(j.elementos)) return null;
    const els = j.elementos.map(limpiarD).filter(Boolean).slice(0, 24);
    if (!els.length) return null;
    if (!els.some((e) => e.principal)) els[0].principal = true;
    return { v: j.v === 2 ? 2 : 1, xpace: xpaceId, elementos: els, ...(j.automatico===true && {automatico:true}), ...(["clonado", "extendido"].includes(j.modoContenido) && { modoContenido: j.modoContenido }) };
  } catch (_) { return null; }
}
export function guardarDisposicion(storage, disp) {
  try {
    if (!storage || !disp || !ID_OK.test(String(disp.xpace))) return false;
    const els = disp.elementos.map((e) => (e.id === ID_NAVEGADOR_EL ? { ...e, resolucion: null } : e));   // la del navegador es viva: no se guarda
    storage.setItem(DISPOSICION_LS_PREFIJO + disp.xpace, JSON.stringify({ v: disp.xpace === XPACE_PLANETA ? 2 : 1, xpace: disp.xpace, elementos: els, ...(disp.automatico===true && {automatico:true}), ...(["clonado", "extendido"].includes(disp.modoContenido) && { modoContenido: disp.modoContenido }) }));
    return true;
  } catch (_) { return false; }
}

/** Con reajuste la numeración sigue el orden visible sin cambiar la pantalla principal. */
export function numerar(els,automatico=false) {
  // Planeta: numeración fija AdmiraNeXT01 = 1 … AdmiraNeXT05 = 5, aunque estén en dos filas.
  if (els.length && els.every((e) => pantallaPlaneta(e))) {
    const m = {};
    els.forEach((e) => { m[e.id] = PANTALLAS_PLANETA.indexOf(pantallaPlaneta(e)) + 1; });
    return m;
  }
  const orden = automatico ? ordenPlano(els) : els.slice().sort((a, b) => (b.principal - a.principal) || (a.x - b.x) || (a.y - b.y));
  const m = {}; orden.forEach((e, i) => { m[e.id] = i + 1; }); return m;
}

/** Escala para que todo quepa en un área de W×H píxeles con margen. */
export function escalaPara(els, W, H, margen) {
  const c = cajaTotal(els); const m = margen == null ? 16 : margen;
  if (!c.w || !c.h || W <= 2 * m || H <= 2 * m) return { k: 0.1, ox: m, oy: m };
  const k = Math.min((W - 2 * m) / c.w, (H - 2 * m) / c.h);
  return { k, ox: Math.round((W - c.w * k) / 2 - c.x * k), oy: Math.round((H - c.h * k) / 2 - c.y * k) };
}

/** Vincular por gemelo, nunca por nombre ni por el orden de los latidos.
 * La ausencia de una señal solo cambia el indicador, no la geometría guardada. */
export function incorporarMonitores(disp, gemelos, monitores, ocultos = []) {
  if (disp.xpace !== "navegador") return disp;
  let d = disp;
  for (const id of [...BASICA_GEMELOS, "galaxy-z-fold5", ...PEQUENOS, "galleon-100"]) {
    if (!["emitiendo", "pausa", "conectado"].includes(monitores?.[id]?.estado) || ocultos.some(x=>canal(x)===id)) continue;
    if (d.elementos.length >= 24 || d.elementos.some((e) => canal(e.gemelo) === id)) continue;
    const g = gemelos.find((gemelo) => gemelo.id === id);
    if (g) d = anadirGemelo(d, g, gemelos);
  }
  return d;
}
