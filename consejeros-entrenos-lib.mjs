/**
 * Sincronización de entrenos de Demo Ventiladores › Entreno con las fichas de los consejeros.
 * Carlos (23-dic-2026): «cada vez que lanzamos un entreno de consejero que quede reflejado para
 * que se sepa qué ha entrenado y qué ha hecho».
 *
 * Módulo puro compartido entre el backend (/api/consejeros/entrenos), Win95 (Demo Ventiladores)
 * y las fichas (/consejero.html y /consejeros/).
 */
import { HASHTAGS_CONSEJEROS } from "./win95-emision-lib.mjs";

export const CLAVE_KV_PREFIX = "consejeros:entrenos:v1:";
export const CLAVE_KV_RESUMEN = "consejeros:entrenos:resumen:v1";
export const CLAVE_LOCAL = "admira:consejeros:entrenos:v1";
export const CANAL_BROADCAST = "admira:consejeros:entrenos";
export const URL_API_ENTRENOS = "/api/consejeros/entrenos";

export const MAX_ENTRENOS_CONSEJERO = 50;
export const MAX_PIEZAS_ENTRENO = 24;
export const DEDUP_VENTANA_MS = 15000;

export const ACCIONES_VALIDAS = Object.freeze([
  "activar_ventiladores",
  "importar_shorts",
  "entreno_comando",
  "capsula_aprendida",
]);

export const MODOS_VALIDOS = Object.freeze([
  "videos",
  "fichas",
  "aprende",
  "shorts",
  "capsula",
]);

export function slugifyNombre(s) {
  return String(s == null ? "" : s)
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

const POR_SLUG = Object.create(null);
const POR_TAG = Object.create(null);

for (const [persona, hashtag] of Object.entries(HASHTAGS_CONSEJEROS)) {
  const slug = slugifyNombre(persona);
  const tag = String(hashtag).toLowerCase().replace(/^#/, "");
  const info = Object.freeze({ slug, persona, hashtag: tag });
  POR_SLUG[slug] = info;
  POR_TAG[tag] = info;
}

export const IDENTIDADES_ENTRENABLES = Object.freeze(Object.values(POR_SLUG));

/**
 * Resuelve un consejero entrenable por slug, persona o hashtag (con o sin #).
 * Incluye leyendas, coetáneos y consejeros invitados (como Carlo Bonomi / #cbonomi).
 */
export function resolverIdentidadConsejero(entrada) {
  if (!entrada) return null;
  if (typeof entrada === "object") {
    return (
      resolverIdentidadConsejero(entrada.slug) ||
      resolverIdentidadConsejero(entrada.hashtag || entrada.tag) ||
      resolverIdentidadConsejero(entrada.persona || entrada.nombre)
    );
  }
  const raw = String(entrada).trim();
  if (!raw) return null;
  const tagLimpio = raw.replace(/^#/, "").toLowerCase();
  if (POR_TAG[tagLimpio]) return POR_TAG[tagLimpio];
  const slug = slugifyNombre(raw);
  if (POR_SLUG[slug]) return POR_SLUG[slug];
  return null;
}

export function claveKvConsejero(slug) {
  return CLAVE_KV_PREFIX + slugifyNombre(slug);
}

function textoLimpio(v, max = 200) {
  return String(v == null ? "" : v).replace(/\s+/g, " ").trim().slice(0, max);
}

function urlSegura(u) {
  const s = textoLimpio(u, 500);
  if (!s) return "";
  if (/^https?:\/\//i.test(s) || s.startsWith("/")) return s;
  return "";
}

export function normalizarPieza(p) {
  if (!p || typeof p !== "object") return null;
  const id = textoLimpio(p.id || p.stockId || p.videoId || "", 120);
  const stockId = textoLimpio(p.stockId || "", 120);
  const titulo = textoLimpio(p.titulo || p.title || p.texto || id, 180);
  const url = urlSegura(p.url || p.src || p.href || "");
  const tipoRaw = textoLimpio(p.tipo || p.type || p.mediaType || "", 24).toLowerCase();
  const tipo = ["video", "imagen", "ficha", "short"].includes(tipoRaw) ? tipoRaw : (url.includes("youtube.com/shorts") ? "short" : "video");
  if (!id && !titulo && !url) return null;
  const out = { id: id || titulo.slice(0, 40), titulo: titulo || id, tipo };
  if (url) out.url = url;
  if (stockId && stockId !== out.id) out.stockId = stockId;
  return out;
}

export function etiquetaAccion(accion, modo) {
  if (accion === "capsula_aprendida") return "Cápsula analizada · aprendizaje guardado";
  if (accion === "importar_shorts") return "Importación de Shorts al Stock";
  if (accion === "entreno_comando") return "Entreno automático (Shorts al Stock)";
  if (modo === "fichas") return "Activación en ventiladores · fichas";
  if (modo === "aprende") return "Activación en ventiladores · aprende";
  return "Activación en ventiladores · vídeos";
}

export function construirResumen(item) {
  const n = item.totalPiezas || (Array.isArray(item.piezas) ? item.piezas.length : 0);
  const partes = [];
  if (item.accion === "capsula_aprendida") {
    partes.push("Cápsula analizada · aprendizaje guardado");
  } else if (item.accion === "importar_shorts" || item.accion === "entreno_comando") {
    partes.push(n > 0 ? `${n} Short${n === 1 ? "" : "s"} importado${n === 1 ? "" : "s"} al Stock con #${item.hashtag}` : `Búsqueda de Shorts con #${item.hashtag}`);
  } else {
    const dest = item.maquina ? `en ${item.maquina}` : "en ventiladores";
    const vent = item.ventilador ? `ventilador ${item.ventilador}` : "";
    const mod = item.modo === "fichas" ? "fichas" : (item.modo === "aprende" ? "modo aprende" : "vídeos");
    partes.push(`Activado ${dest}${vent ? " (" + vent + " · " + mod + ")" : " (" + mod + ")"}`);
    if (n > 0) partes.push(`${n} ${item.modo === "fichas" ? (n === 1 ? "ficha" : "fichas") : (n === 1 ? "pieza" : "piezas")}`);
  }
  if (item.tema) partes.push(`tema «${item.tema}»`);
  else if (item.expertise) partes.push(`expertise «${item.expertise}»`);
  return partes.join(" · ").slice(0, 280);
}

/**
 * Normaliza un registro de entreno entrante. Devuelve null si no corresponde a un consejero válido.
 */
export function normalizarEntreno(raw, ahoraMs = Date.now()) {
  if (!raw || typeof raw !== "object") return null;
  const idCons = resolverIdentidadConsejero(raw);
  if (!idCons) return null;

  const tsRaw = Number(raw.ts || (raw.at ? Date.parse(raw.at) : NaN));
  const ts = Number.isFinite(tsRaw) && tsRaw > 1700000000000 ? Math.floor(tsRaw) : Math.floor(ahoraMs);
  const at = new Date(ts).toISOString();

  const accion = ACCIONES_VALIDAS.includes(raw.accion) ? raw.accion : "activar_ventiladores";
  const modoDefecto = accion === "activar_ventiladores" ? "videos" : "shorts";
  const modo = MODOS_VALIDOS.includes(raw.modo) ? raw.modo : modoDefecto;

  const expertise = textoLimpio(raw.expertise, 80);
  const tema = textoLimpio(raw.tema || raw.consulta, 120);
  const maquina = textoLimpio(raw.maquina, 40);
  const maquinaClave = textoLimpio(raw.maquinaClave || (maquina.endsWith("01") ? "01" : maquina.endsWith("05") ? "05" : ""), 8);
  const vNum = Number(raw.ventilador);
  const ventilador = Number.isInteger(vNum) && vNum >= 1 && vNum <= 7 ? vNum : null;

  const piezasRaw = Array.isArray(raw.piezas) ? raw.piezas : [];
  const piezas = [];
  const vistos = new Set();
  for (const p of piezasRaw) {
    if (piezas.length >= MAX_PIEZAS_ENTRENO) break;
    const np = normalizarPieza(p);
    if (!np) continue;
    const k = (np.id || np.url || np.titulo).toLowerCase();
    if (vistos.has(k)) continue;
    vistos.add(k);
    piezas.push(np);
  }

  const totalPiezasRaw = Number(raw.totalPiezas);
  const totalPiezas = Number.isInteger(totalPiezasRaw) && totalPiezasRaw >= piezas.length ? totalPiezasRaw : piezas.length;
  const estado = raw.estado === "parcial" ? "parcial" : "ok";
  const origen = textoLimpio(raw.origen || "win95-entreno", 40) || "win95-entreno";
  const id = textoLimpio(raw.id, 80) || `ent-${ts}-${Math.random().toString(36).slice(2, 8)}`;

  const base = {
    id,
    at,
    ts,
    slug: idCons.slug,
    persona: idCons.persona,
    hashtag: idCons.hashtag,
    accion,
    modo,
    expertise,
    tema,
    maquina,
    maquinaClave,
    ventilador,
    piezas,
    totalPiezas,
    estado,
    origen,
  };
  base.resumen = textoLimpio(raw.resumen, 280) || construirResumen(base);
  return base;
}

export function firmaEntreno(e) {
  if (!e || typeof e !== "object") return "";
  const ids = (Array.isArray(e.piezas) ? e.piezas : []).map((p) => p.id || p.titulo).slice(0, 8).join(",");
  return [e.slug, e.accion, e.modo, e.maquinaClave || e.maquina || "", e.ventilador || "", e.expertise || "", e.tema || "", ids].join("|").toLowerCase();
}

/**
 * Añade un entreno a la lista de un consejero evitando duplicados accidentales en la ventana de dedup
 * sin perder entrenos repetidos reales. Devuelve la lista ordenada del más reciente al más antiguo.
 */
export function agregarEntreno(listaActual, nuevo, ventanaMs = DEDUP_VENTANA_MS) {
  const base = Array.isArray(listaActual) ? listaActual.filter((x) => x && typeof x === "object") : [];
  const sig = firmaEntreno(nuevo);
  const existente = base.find((x) => {
    if (x.id && nuevo.id && x.id === nuevo.id) return true;
    if (sig && firmaEntreno(x) === sig && Math.abs((Number(x.ts) || 0) - (Number(nuevo.ts) || 0)) <= ventanaMs) return true;
    return false;
  });
  if (existente) {
    return { lista: base.slice().sort((a, b) => (b.ts || 0) - (a.ts || 0)).slice(0, MAX_ENTRENOS_CONSEJERO), duplicado: true, item: existente };
  }
  const lista = [nuevo, ...base]
    .sort((a, b) => (Number(b.ts) || 0) - (Number(a.ts) || 0))
    .slice(0, MAX_ENTRENOS_CONSEJERO);
  return { lista, duplicado: false, item: nuevo };
}

export function resumenDeLista(lista) {
  const arr = Array.isArray(lista) ? lista : [];
  if (!arr.length) return null;
  const u = arr[0];
  return {
    slug: u.slug,
    persona: u.persona,
    hashtag: u.hashtag,
    total: arr.length,
    ultimoEn: u.at,
    ultimoTs: u.ts,
    ultimoResumen: u.resumen,
    ultimoExpertise: u.expertise || "",
    ultimoTema: u.tema || "",
    ultimoModo: u.modo || "",
    ultimaAccion: u.accion || "",
    ultimaMaquina: u.maquina || "",
    ultimoVentilador: u.ventilador || null,
  };
}

/**
 * Fusiona entrenos remotos (servidor) con locales (caché optimista del navegador),
 * eliminando duplicados por id o firma cercana y ordenando del más reciente al más antiguo.
 */
export function fusionarEntrenos(remotos, locales) {
  let acc = Array.isArray(remotos) ? remotos.slice() : [];
  for (const loc of Array.isArray(locales) ? locales : []) {
    acc = agregarEntreno(acc, loc).lista;
  }
  return acc.sort((a, b) => (Number(b.ts) || 0) - (Number(a.ts) || 0)).slice(0, MAX_ENTRENOS_CONSEJERO);
}

/**
 * Formatea una fecha ISO o timestamp en hora local de Madrid (Europe/Madrid) con etiqueta de zona.
 */
export function formatearFechaMadrid(isoOrMs) {
  const d = isoOrMs instanceof Date ? isoOrMs : new Date(isoOrMs);
  if (Number.isNaN(d.getTime())) return "—";
  try {
    return new Intl.DateTimeFormat("es-ES", {
      timeZone: "Europe/Madrid",
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      timeZoneName: "short",
    }).format(d);
  } catch (_) {
    return d.toISOString().slice(0, 16).replace("T", " ") + " UTC";
  }
}

export function leerCacheLocal(storage) {
  try {
    const raw = storage && storage.getItem(CLAVE_LOCAL);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch (_) {
    return {};
  }
}

export function guardarEnCacheLocal(storage, entreno) {
  if (!storage || !entreno || !entreno.slug) return [];
  const mapa = leerCacheLocal(storage);
  const res = agregarEntreno(mapa[entreno.slug], entreno);
  mapa[entreno.slug] = res.lista;
  try {
    storage.setItem(CLAVE_LOCAL, JSON.stringify(mapa));
  } catch (_) {}
  return res.lista;
}

export function entrenosLocalesDe(storage, slug) {
  const mapa = leerCacheLocal(storage);
  const lista = mapa[slugifyNombre(slug)];
  return Array.isArray(lista) ? lista : [];
}
