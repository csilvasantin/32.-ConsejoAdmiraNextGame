/**
 * POST /api/musicologo/cunao — «Cuñao» de El Musicólogo (24-12-2026, Carlos: «el boton de cuñao (que es el tipico sabias que)
 * en castellano sobre la canción que esta sonando (video de 30 segundos en bucle…)»).
 * Cuerpo JSON: { titulo, artista, videoId?, origen?, evitar?: [titulares ya contados] }.
 * Devuelve { ok, titulo, artista, videoId, tema, titular, escenas: [4 escenas 0–7, 7–15, 15–23, 23–30 s], resumenVoz,
 *   fuente: "curada" | "grok" | "generica", indice, total }.
 * Orden: base curada de clásicos (instantánea) → Grok (env.XAI_API_KEY, prompt estricto: no inventar) → dato genérico prudente.
 * Caché en KV (RECORTE_KV → CHAT_KV → CONSUMOS_KV) por canción, salvo cuando se pide «Otro dato» (evitar).
 * Misma sesión que /escuchar, /dj, /letra e /indice (persona, agente, kiosco o dispositivo vigente del AdmiraNeXT).
 */
import { verificar, leerCookie } from "../../_puerta.js";
import { vigente as vigenteDispositivo } from "../../_dispositivos.js";
import { emailGoogle } from "../../../chat-hilo-lib.mjs";
import {
  curiosidadesCuradas,
  elegirCurada,
  normalizarRespuestaGrok,
  promptCunao,
  curiosidadGenerica,
  claveCancionCunao,
  limpiarTituloCancion,
  PREFIJO_KV_CUNAO,
  DURACION_CUNAO,
  cuerpoCapsulaCunao, capsulaExistente, STOCK_PUBLISH, STOCK_INDEX_URL,
} from "../../../win95-musicologo-cunao-lib.mjs";

const MODELO = "grok-4.20-0309-non-reasoning";
const HEADERS = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "private, no-store",
  "x-content-type-options": "nosniff",
  "x-robots-tag": "noindex, nofollow",
};
const ID_RE = /^[A-Za-z0-9_-]{11}$/;
const memoria = new Map(); // caché por isolate

function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: HEADERS });
}

async function autorizado(request, env) {
  const d = await verificar(env && env.PUERTA_FIRMA, leerCookie(request), undefined, { dispositivo: true });
  if (d && d.t === "dispositivo") return await vigenteDispositivo(env, d);
  if (d) return true;
  return !!(await emailGoogle(request, env));
}

const kv = (env) => (env && (env.RECORTE_KV || env.CHAT_KV || env.CONSUMOS_KV)) || null;

async function leerCache(env, clave) {
  if (memoria.has(clave)) return memoria.get(clave);
  const store = kv(env);
  if (!store) return null;
  try {
    const raw = await store.get(PREFIJO_KV_CUNAO + clave);
    const d = raw ? JSON.parse(raw) : null;
    if (d && Array.isArray(d.datos)) { memoria.set(clave, d); return d; }
  } catch { /* sin caché */ }
  return null;
}

async function guardarCache(env, clave, datos) {
  memoria.set(clave, { datos });
  const store = kv(env);
  if (!store) return;
  try { await store.put(PREFIJO_KV_CUNAO + clave, JSON.stringify({ datos, at: Date.now() }), { expirationTtl: 60 * 60 * 24 * 60 }); } catch { /* noop */ }
}

async function preguntarGrok({ titulo, artista, evitar, env, f }) {
  if (!env || !env.XAI_API_KEY) return null;
  const { sistema, usuario } = promptCunao({ titulo, artista, evitar });
  try {
    const r = await f("https://api.x.ai/v1/chat/completions", {
      method: "POST",
      headers: { authorization: "Bearer " + env.XAI_API_KEY, "content-type": "application/json" },
      body: JSON.stringify({
        model: MODELO,
        temperature: 0.3,
        response_format: { type: "json_object" },
        messages: [{ role: "system", content: sistema }, { role: "user", content: usuario }],
      }),
      signal: AbortSignal.timeout(20000),
    });
    if (!r.ok) return null;
    const d = await r.json();
    const texto = String((d && d.choices && d.choices[0] && d.choices[0].message && d.choices[0].message.content) || "");
    return normalizarRespuestaGrok(texto);
  } catch { return null; }
}

export async function curiosidadCunao({ titulo, artista, videoId = "", evitar = [], env = {}, fetchImpl } = {}) {
  const f = fetchImpl || fetch;
  const t = limpiarTituloCancion(titulo);
  const a = String(artista || "").trim();
  const ev = (Array.isArray(evitar) ? evitar : [evitar]).map((x) => String(x || "")).filter(Boolean);
  const clave = claveCancionCunao(t, a);
  const base = { ok: true, titulo: t, artista: a, videoId: ID_RE.test(videoId) ? videoId : "", duracionSeg: DURACION_CUNAO };

  // 1) Base curada (instantánea y verificada).
  const curadas = curiosidadesCuradas(t, a);
  if (curadas.length) {
    const d = elegirCurada(curadas, ev, ev.length);
    const indice = curadas.indexOf(d);
    return { ...base, ...d, fuente: "curada", indice, total: curadas.length };
  }

  // 2) Caché KV por canción (no cuando se pide «Otro dato»).
  const cache = await leerCache(env, clave);
  const guardadas = cache && Array.isArray(cache.datos) ? cache.datos : [];
  if (!ev.length && guardadas.length) return { ...base, ...guardadas[0], fuente: guardadas[0].fuente || "grok", indice: 0, total: guardadas.length, cache: true };
  if (ev.length && guardadas.length) {
    const otra = guardadas.find((d) => !ev.includes(d.titular));
    if (otra) return { ...base, ...otra, fuente: otra.fuente || "grok", indice: guardadas.indexOf(otra), total: guardadas.length, cache: true };
  }

  // 3) Grok con prompt estricto.
  const g = await preguntarGrok({ titulo: t, artista: a, evitar: ev, env, f });
  if (g) {
    const nuevas = [...guardadas.filter((d) => d.titular !== g.titular), { ...g, fuente: "grok" }].slice(-4);
    await guardarCache(env, clave, nuevas);
    return { ...base, ...g, fuente: "grok", indice: nuevas.length - 1, total: nuevas.length };
  }

  // 4) Si se pidió otro dato y Grok no responde, se repite el guardado antes que un genérico.
  if (guardadas.length) return { ...base, ...guardadas[0], fuente: guardadas[0].fuente || "grok", indice: 0, total: guardadas.length, cache: true };
  return { ...base, ...curiosidadGenerica(t, a), fuente: "generica", indice: 0, total: 1 };
}

export async function onRequestPost({ request, env, fetch: fetchImpl }) {
  if (!(await autorizado(request, env))) return json({ ok: false, error: "sesion" }, 401);
  let body;
  try { body = await request.json(); } catch { return json({ ok: false, motivo: "json" }, 400); }
  const titulo = String((body && body.titulo) || "").trim().slice(0, 200);
  const artista = String((body && body.artista) || "").trim().slice(0, 160);
  if (!titulo) return json({ ok: false, motivo: "sin-titulo" }, 400);
  const videoId = String((body && body.videoId) || "").trim();
  const evitar = body && body.evitar ? (Array.isArray(body.evitar) ? body.evitar : [body.evitar]) : [];
  try {
    const d = await curiosidadCunao({ titulo, artista, videoId, evitar, env: env || {}, fetchImpl });
    // 24-12-2026 (Carlos): los clips del modo Cuñao se guardan en Admira.Store dentro de «Cápsulas».
    if (d && d.ok && d.fuente !== "generica" && !(body && body.guardar === false)) {
      d.capsula = await guardarCapsulaCunao(d, { env: env || {}, f: fetchImpl || fetch });
    }
    return json(d);
  } catch {
    return json({ ok: false, motivo: "error" }, 500);
  }
}

const capsulasPublicadas = new Map(); // externalRef → { id, url } (por isolate)
let indiceStock = { at: 0, items: null };

async function itemsStock(f) {
  if (indiceStock.items && Date.now() - indiceStock.at < 60 * 1000) return indiceStock.items;
  const r = await f(STOCK_INDEX_URL, { headers: { accept: "application/json" }, cf: { cacheTtl: 30 }, signal: AbortSignal.timeout(10000) });
  if (!r.ok) throw new Error("stock " + r.status);
  const j = await r.json();
  const items = Array.isArray(j) ? j : (j && j.items) || [];
  indiceStock = { at: Date.now(), items };
  return items;
}

/** Guarda el clip de Cuñao como cápsula (type "capsula") en el Stock de Admira.Store, sin duplicar. */
export async function guardarCapsulaCunao(d, { env = {}, f = fetch } = {}) {
  if (String(env.MUSICOLOGO_CUNAO_STORE || "").toLowerCase() === "off") return { guardada: false, motivo: "desactivado" };
  const cuerpo = cuerpoCapsulaCunao(d);
  const ref = cuerpo.externalRef;
  try {
    if (capsulasPublicadas.has(ref)) return { guardada: true, duplicada: true, ...capsulasPublicadas.get(ref), tipo: "capsula", titulo: cuerpo.title };
    const store = env.RECORTE_KV || env.CHAT_KV || env.CONSUMOS_KV || null;
    if (store) {
      try { const raw = await store.get("musicologo:cunao:capsula:v1:" + ref); if (raw) { const v = JSON.parse(raw); capsulasPublicadas.set(ref, v); return { guardada: true, duplicada: true, ...v, tipo: "capsula", titulo: cuerpo.title }; } } catch { /* sigue */ }
    }
    let existente = null;
    try { existente = capsulaExistente(await itemsStock(f), cuerpo); } catch { existente = null; }
    if (existente) {
      const v = { id: existente.id, url: existente.url || "" };
      capsulasPublicadas.set(ref, v);
      if (store) { try { await store.put("musicologo:cunao:capsula:v1:" + ref, JSON.stringify(v)); } catch { /* noop */ } }
      return { guardada: true, duplicada: true, ...v, tipo: "capsula", titulo: cuerpo.title };
    }
    const r = await f(STOCK_PUBLISH, {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify(cuerpo),
      signal: AbortSignal.timeout(15000),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !(j && (j.ok || j.id))) return { guardada: false, motivo: (j && (j.error || j.detail)) || "http-" + r.status };
    const v = { id: j.id || (j.item && j.item.id) || "", url: j.url || (j.item && j.item.url) || "" };
    capsulasPublicadas.set(ref, v);
    indiceStock = { at: 0, items: null };
    if (store) { try { await store.put("musicologo:cunao:capsula:v1:" + ref, JSON.stringify(v)); } catch { /* noop */ } }
    return { guardada: true, duplicada: false, ...v, tipo: "capsula", titulo: cuerpo.title };
  } catch (e) {
    return { guardada: false, motivo: "sin-conexion" };
  }
}

export function _vaciarCapsulasCunao() { capsulasPublicadas.clear(); indiceStock = { at: 0, items: null }; }

export function onRequest() {
  return json({ ok: false, error: "metodo" }, 405);
}

export function _vaciarMemoriaCunao() { memoria.clear(); }
