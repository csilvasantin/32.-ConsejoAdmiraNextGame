/**
 * win95-contador-lib.mjs — contador de 1 hora de las sugerencias de misión de la Bandeja de admira.live/windows95
 * (Carlos t1220u, 29-11-2026 13:03 Madrid): «en todas las misiones tiene que haber un contador y si en una hora no se
 * ha escogido nada, se escoge la primera que siempre será la que los consejeros consideran más importante o que más
 * valor aporta, con lo que al final del dia, los agentes tienen que hacer unas 24 misiones».
 *
 * Una TANDA = las 3 sugerencias (ordenadas por valor) de un DeepAgent, con hora de creación y de vencimiento.
 *  - Si Carlos envía una misión a ese DeepAgent desde «Nuevo mensaje» → la tanda queda «elegida».
 *  - Si vence sin elección → el servidor (cron cada minuto, sin navegador abierto) lanza la sugerencia 1 con la
 *    marca [win95-arquitecto] al DeepAgent en su equipo (Trinity y Neo en MacStudio, Morfeo y Oráculo en MacMini)
 *    y la tanda queda «autolanzada». Luego se abre la siguiente tanda: ~24 misiones al día por DeepAgent.
 * Un documento por DeepAgent en KV (win95:contador:v1:<persona>): { actual, usadas, hoy }.
 * Funciones PURAS: el endpoint (functions/_win95-contador.js) pone KV, red y reloj.
 */
import { DESTINOS_ARQ, aMs, cuandoMadrid, MARCA_ARQ, PREFIJO_AUTO } from "./win95-arquitecto-lib.mjs";
export { PREFIJO_AUTO };
import { horaMadrid } from "./win95-comunicaciones-lib.mjs";

export const CONTADOR_URL = "/api/win95/contador";
export const TICK_PATH = "/api/win95/contador/tick";
export const PLAZO_MS = 60 * 60 * 1000;
export const OBJETIVO_DIA = 24;
export const AUTOR_AUTO = "Contador 1 h";
export const KEY_CONFIG = "win95:contador:config:v1";
export const MAX_INTENTOS = 3;
/** Cuánto tiempo no se repite una sugerencia ya lanzada: encargos pendientes 24 h, el resto 7 días. */
export const VETO_ENCARGO_MS = 24 * 3600e3;
export const VETO_MS = 7 * 24 * 3600e3;

const llave = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "");
export const keyDoc = (persona) => `win95:contador:v1:${llave(persona)}`;
export const destinoDePersona = (p) => DESTINOS_ARQ.find((d) => llave(d.persona) === llave(p)) || null;

/** Día civil en Madrid (YYYY-MM-DD). */
export function diaMadrid(ms) {
  const p = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date(ms));
  const g = (t) => (p.find((x) => x.type === t) || {}).value || "00";
  return `${g("year")}-${g("month")}-${g("day")}`;
}

/** Configuración: pausa global y sección (proyecto) de cada DeepAgent. */
export function normalizarConfig(c, seccionesValidas = []) {
  const x = c && typeof c === "object" ? c : {};
  const out = { pausa: x.pausa === true, seccionesActivas: x.seccionesActivas !== false, secciones: {} };
  const src = x.secciones && typeof x.secciones === "object" ? x.secciones : {};
  for (const d of DESTINOS_ARQ) {
    const k = Object.keys(src).find((k2) => llave(k2) === llave(d.persona));
    const v = k ? String(src[k] || "").toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 30) : "";
    if (v && (!seccionesValidas.length || seccionesValidas.includes(v))) out.secciones[d.persona] = v;
  }
  return out;
}

export function docVacio() { return { v: 1, actual: null, usadas: {}, hoy: { dia: "", n: 0, auto: 0, elegidas: 0, lista: [] }, ronda: 0, ultimoAuto: null }; }
export function normalizarDoc(d) {
  const b = docVacio();
  if (!d || typeof d !== "object") return b;
  return { ...b, ...d, usadas: d.usadas && typeof d.usadas === "object" ? d.usadas : {}, hoy: { ...b.hoy, ...(d.hoy || {}) }, ronda: Number(d.ronda || 0) };
}

/** Ids que no se vuelven a sugerir (lanzados hace poco). */
export function vetadas(doc, ahora) {
  const out = new Set();
  for (const [id, t] of Object.entries((doc && doc.usadas) || {})) {
    const lim = id.startsWith("enc-") ? VETO_ENCARGO_MS : VETO_MS;
    if (ahora - Number(t) < lim) out.add(id);
  }
  if (doc && doc.actual && Array.isArray(doc.actual.sugerencias) && doc.actual.estado !== "abierta") {
    // La tanda recién cerrada tampoco se repite tal cual en la siguiente.
    for (const s of doc.actual.sugerencias.slice(0, 1)) out.add(s.id);
  }
  return out;
}

/** Nueva tanda a partir de la respuesta de sugerenciasPara(). */
export function nuevaTanda(sug, ahora, opts = {}) {
  const d = DESTINOS_ARQ.find((x) => x.id === sug.para);
  const vence = Number(opts.vence) > Number(ahora) ? Number(opts.vence) : ahora + PLAZO_MS;
  return {
    id: `tanda-${llave(d ? d.persona : sug.agente)}-${Number(ahora).toString(36)}`,
    para: sug.para, persona: d ? d.persona : sug.agente, agente: sug.agente, equipo: sug.equipo,
    proyecto: sug.proyecto, proyectoId: sug.proyectoId, fuente: sug.fuente, fuenteEs: sug.fuenteEs, mision: sug.mision || "",
    creada: ahora, vence, estado: "abierta", intentos: 0,
    ...(opts.minuto != null ? { minuto: Number(opts.minuto) } : {}),
    sugerencias: (sug.sugerencias || []).slice(0, 3).map((s) => ({ id: s.id, tipo: s.tipo, ref: s.ref, estado: s.estado, valor: s.valor, titulo: s.titulo, asunto: s.asunto, accion: s.accion })),
  };
}

export const abierta = (t) => !!(t && t.estado === "abierta");
export const vencida = (t, ahora) => abierta(t) && ahora >= Number(t.vence || 0);

/** ¿Hay que abrir tanda nueva? (no hay, o la última ya se cerró). */
export const hayQueCrear = (doc) => !doc.actual || !["abierta", "lanzando"].includes(doc.actual.estado);

/** Misión que se lanza sola: la sugerencia 1 (la de más valor), con su origen explicado. */
export function envioAuto(t, ahora) {
  const s = (t && t.sugerencias && t.sugerencias[0]) || null;
  if (!s || !s.accion) return null;
  const destino = DESTINOS_ARQ.find((d) => d.id === t.para);
  if (!destino) return null;
  const que = s.tipo === "pendiente" ? `encargo pendiente ${s.ref}` : s.tipo === "roadmap" ? `roadmap ${s.ref}` : "propuesta del proyecto";
  return {
    destino,
    accion: `${PREFIJO_AUTO} ${s.accion}`.slice(0, 1500),
    autor: AUTOR_AUTO,
    origen: `Lanzada sola por el temporizador de la Bandeja: nadie eligió ${t.minuto != null ? ("en su minuto :" + String(t.minuto).padStart(2, "0") + " de cada hora") : "en 1 h"} (tanda ${t.id}, abierta el ${cuandoMadrid(t.creada)}). Sugerencia 1, la de más valor según los consejeros: ${que} [${s.id}]. Sección: ${t.proyecto}.`,
    ids: [s.id],
  };
}

/** Cierra la tanda y lo apunta en el día. modo: "elegida" | "autolanzada" | "detectada" | "sin_confirmar" | "fallida". */
export function cerrarTanda(doc, { modo, encargo = 0, etiqueta = "", ids = [], ahora, nota = "" }) {
  const d = normalizarDoc(doc);
  if (!d.actual) return d;
  const dia = diaMadrid(ahora);
  if (d.hoy.dia !== dia) d.hoy = { dia, n: 0, auto: 0, elegidas: 0, lista: [] };
  d.actual = { ...d.actual, estado: modo, cerrada: ahora, ...(encargo ? { encargo: Number(encargo), etiqueta: etiqueta || "#" + Number(encargo) } : {}), elegidas: ids, ...(nota ? { nota } : {}) };
  if (modo === "autolanzada" || modo === "elegida" || modo === "detectada") {
    d.hoy.n += 1;
    if (modo === "autolanzada") d.hoy.auto += 1; else d.hoy.elegidas += 1;
    const fila = { tanda: d.actual.id, modo, encargo: Number(encargo) || 0, cuando: ahora };
    if (modo === "autolanzada") {
      const snap = snapshotAuto(d.actual, { encargo, cuando: ahora });
      Object.assign(fila, snap);
      d.ultimoAuto = { ...snap, cambiada: false };
    }
    d.hoy.lista = [...d.hoy.lista, fila].slice(-40);
    for (const id of ids) d.usadas[id] = ahora;
  }
  // Limpieza de vetos viejos.
  for (const [id, t] of Object.entries(d.usadas)) if (ahora - Number(t) > VETO_MS) delete d.usadas[id];
  return d;
}

/** ¿Hay en la bandeja del DeepAgent una misión del Arquitecto enviada a mano dentro de la ventana de la tanda?
 *  (Comprobación cruzada antes de lanzar sola: evita duplicados si la elección no llegó a KV.) */
export function misionManualEnVentana(items, t, { excluir = [] } = {}) {
  const fuera = new Set((excluir || []).map(Number));
  for (const it of items || []) {
    const txt = String((it && it.text) || "");
    if (!txt.startsWith(MARCA_ARQ)) continue;
    if (txt.slice(MARCA_ARQ.length).trim().startsWith(PREFIJO_AUTO)) continue;
    if (fuera.has(Number(it.id))) continue;
    const ts = aMs(it.ts);
    if (ts && ts >= Number(t.creada) && ts <= Number(t.vence) + 5 * 60e3) return { id: Number(it.id), ts };
  }
  return null;
}

/** Lo que ve el navegador (sin datos internos). */
export function resumenTanda(t, doc, ahora, { pausa = false } = {}) {
  if (!t) return null;
  const hoy = doc && doc.hoy && doc.hoy.dia === diaMadrid(ahora) ? doc.hoy : { n: 0, auto: 0, elegidas: 0 };
  return {
    id: t.id, estado: t.estado, creada: t.creada, vence: t.vence, ahora,
    restanteMs: Math.max(0, Number(t.vence) - ahora), horaVence: horaMadrid(t.vence), plazoMin: Math.round(PLAZO_MS / 60000),
    primera: t.sugerencias && t.sugerencias[0] ? t.sugerencias[0].titulo : "",
    hoy: { n: hoy.n || 0, auto: hoy.auto || 0, elegidas: hoy.elegidas || 0, objetivo: OBJETIVO_DIA },
    pausa: !!pausa,
  };
}

export const TITULO_CORTO_MAX = 40;

/** Recorte del título para el aviso de la bandeja. */
export function tituloCorto(titulo, max = TITULO_CORTO_MAX) {
  const t = String(titulo || "").replace(/\s+/g, " ").trim();
  if (!t) return "la misión 1";
  const n = Number(max) > 8 ? Number(max) : TITULO_CORTO_MAX;
  if (t.length <= n) return t;
  return t.slice(0, n - 1).trimEnd() + "…";
}

/** «Elegí <título corto> por ti a las HH:MM · cambiar» (hora de Madrid). */
export function textoAvisoAuto({ titulo, cuando } = {}) {
  return `Elegí ${tituloCorto(titulo)} por ti a las ${horaMadrid(cuando)} · cambiar`;
}

/** Instantánea de una tanda autolanzada (título, hora, las 3 sugerencias) para el aviso y para «cambiar». */
export function snapshotAuto(tanda, { encargo = 0, cuando } = {}) {
  const xs = Array.isArray(tanda && tanda.sugerencias) ? tanda.sugerencias : [];
  return {
    tanda: tanda && tanda.id ? String(tanda.id) : "",
    modo: "autolanzada",
    encargo: Number(encargo) || 0,
    cuando: Number(cuando) || 0,
    titulo: xs[0] && xs[0].titulo ? String(xs[0].titulo) : "",
    para: tanda && tanda.para ? tanda.para : "",
    persona: tanda && tanda.persona ? tanda.persona : "",
    agente: tanda && tanda.agente ? tanda.agente : "",
    sugerencias: xs.map((s) => ({ id: s.id, tipo: s.tipo, ref: s.ref, estado: s.estado, valor: s.valor, titulo: s.titulo, asunto: s.asunto, accion: s.accion })),
  };
}

/** Las otras sugerencias de la tanda (sin la 1, que ya lanzó el cron). */
export function alternativasAviso(aviso) {
  const xs = (aviso && Array.isArray(aviso.sugerencias)) ? aviso.sugerencias : [];
  const first = xs[0] && xs[0].id;
  return xs.filter((s) => s && s.id && s.id !== first);
}

/** Aviso visible: la autolanzada más reciente de hoy (Madrid) que no se ha cambiado ni ocultado. */
export function avisoAutoDe(docs, { ahora = Date.now(), ocultos = [] } = {}) {
  const dia = diaMadrid(ahora);
  const oculto = new Set((ocultos || []).map((x) => String(x)));
  const cand = [];
  for (const doc of docs || []) {
    const u = doc && doc.ultimoAuto;
    if (!u || u.cambiada) continue;
    if (!u.cuando || diaMadrid(u.cuando) !== dia) continue;
    if (!u.tanda || oculto.has(String(u.tanda))) continue;
    cand.push(u);
  }
  cand.sort((a, b) => Number(b.cuando) - Number(a.cuando));
  const u = cand[0];
  if (!u) return null;
  return {
    visible: true,
    texto: textoAvisoAuto(u),
    titulo: u.titulo || "",
    tituloCorto: tituloCorto(u.titulo),
    hora: horaMadrid(u.cuando),
    cuando: u.cuando,
    para: u.para || "",
    persona: u.persona || "",
    agente: u.agente || "",
    encargo: Number(u.encargo) || 0,
    tanda: u.tanda,
    sugerencias: u.sugerencias || [],
  };
}

/** Carlos eligió otra misión: el aviso se oculta; la tanda abierta de esta hora no se toca. */
export function marcarCambioAuto(doc, { tandaId, encargo = 0, etiqueta = "", ids = [], ahora } = {}) {
  const d = normalizarDoc(doc);
  if (!d.ultimoAuto) return { doc: d, ok: false, motivo: "sin aviso" };
  if (String(d.ultimoAuto.tanda) !== String(tandaId)) return { doc: d, ok: false, motivo: "tanda distinta" };
  if (d.ultimoAuto.cambiada) return { doc: d, ok: false, motivo: "ya cambiada" };
  d.ultimoAuto = {
    ...d.ultimoAuto,
    cambiada: true,
    encargoCambio: Number(encargo) || 0,
    etiquetaCambio: etiqueta || "",
    idsCambio: Array.isArray(ids) ? ids : [],
    cambiadaEn: ahora,
  };
  if (Array.isArray(d.hoy && d.hoy.lista)) {
    d.hoy.lista = d.hoy.lista.map((x) => (x && x.tanda === tandaId && x.modo === "autolanzada" ? { ...x, cambiada: true, encargoCambio: Number(encargo) || 0 } : x));
  }
  return { doc: d, ok: true };
}

/** mm:ss (o h:mm:ss) de lo que falta. */
export function cuentaAtras(ms) {
  const s = Math.max(0, Math.ceil(Number(ms || 0) / 1000));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
  const p = (n) => String(n).padStart(2, "0");
  return h ? `${h}:${p(m)}:${p(x)}` : `${p(m)}:${p(x)}`;
}

/** Comparación en tiempo constante de la llave del cron (hex de sha-256 de cada lado). */
export function igualConstante(a, b) {
  const x = String(a || ""), y = String(b || "");
  if (x.length !== y.length) return false;
  let r = 0;
  for (let i = 0; i < x.length; i++) r |= x.charCodeAt(i) ^ y.charCodeAt(i);
  return r === 0;
}
