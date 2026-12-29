/**
 * GET /api/win95/protector-hashtags — Catálogo de hashtags y generación automática de playlist
 * para el protector de pantalla de Win95 en función del usuario autenticado (Carlos, 19-dic-2026).
 *
 * Fuentes reales:
 *   · Stock de admira.studio (stock.admira.store/stock/index.json)
 *   · Xperiencias interactivas de ainimation.studio (www.ainimation.studio/xperiencias/index.json) → #admiraDirector
 *
 *   · Sin ?tag=     → devuelve { ok, usuario, totalPiezas, totalHashtags, hashtags }
 *   · Con ?tag=<h>  → devuelve { ok, usuario, playlist } generada automáticamente para ese hashtag
 */
import { verificar, leerCookie } from "../../_puerta.js";
import { emailGoogle, EMAILS_DEFECTO } from "../../../chat-hilo-lib.mjs";
import {
  STOCK_INDEX,
  AINIMATION_INDEX,
  MAX_PLAYLIST,
  MAX_HASHTAGS,
  normalizarXperienciasAinimation,
  combinarCatalogos,
  resolverAccesoUsuario,
  filtrarCatalogoPorUsuario,
  listarHashtags,
  construirPlaylist,
} from "../../../win95-protector-hashtag-lib.mjs";

const WHITELIST_URL = "https://whitelist.admira.store/list";
const CACHE_STOCK_MS = 60_000;
const CACHE_AINIM_MS = 60_000;
const CACHE_WL_MS = 60_000;

const CABECERAS = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "private, no-store",
  "x-content-type-options": "nosniff",
  "x-robots-tag": "noindex, nofollow",
};

let cacheStock = null;
let cacheAinim = null;
let cacheWhitelist = null;

function json(datos, status = 200) {
  return new Response(JSON.stringify(datos), { status, headers: CABECERAS });
}

export function vaciarCachesProtectorHashtags() {
  cacheStock = null;
  cacheAinim = null;
  cacheWhitelist = null;
}

export async function leerSuperusers(env, fetchImpl) {
  const base = new Set(EMAILS_DEFECTO.map((e) => String(e).toLowerCase()));
  if (env && env.SUPERUSERS) {
    for (const s of String(env.SUPERUSERS).split(",")) {
      const e = s.trim().toLowerCase();
      if (e) base.add(e);
    }
  }
  const token = env && env.WHITELIST_TOKEN ? String(env.WHITELIST_TOKEN).trim() : "";
  if (!token) return [...base];
  const ahora = Date.now();
  if (cacheWhitelist && ahora - cacheWhitelist.at < CACHE_WL_MS) {
    return [...new Set([...base, ...cacheWhitelist.list])];
  }
  try {
    const r = await fetchImpl(WHITELIST_URL, {
      headers: { "X-Whitelist-Token": token, Accept: "application/json" },
      signal: AbortSignal.timeout(5000),
    });
    if (r.ok) {
      const d = await r.json();
      const arr = Array.isArray(d && d.superusers)
        ? d.superusers.map((x) => String(x || "").trim().toLowerCase()).filter(Boolean)
        : [];
      cacheWhitelist = { at: ahora, list: arr };
      for (const e of arr) base.add(e);
    }
  } catch (_) {}
  return [...base];
}

async function leerStock(fetchImpl) {
  const ahora = Date.now();
  if (cacheStock && ahora - cacheStock.at < CACHE_STOCK_MS) {
    return cacheStock.items;
  }
  const r = await fetchImpl(STOCK_INDEX, {
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(12000),
  });
  if (!r.ok) {
    const err = new Error("admira.studio devolvió HTTP " + r.status);
    err.code = "upstream";
    throw err;
  }
  const data = await r.json();
  const items = Array.isArray(data) ? data : Array.isArray(data && data.items) ? data.items : [];
  cacheStock = { at: ahora, items };
  return items;
}

async function leerAinimation(fetchImpl) {
  const ahora = Date.now();
  if (cacheAinim && ahora - cacheAinim.at < CACHE_AINIM_MS) {
    return cacheAinim.items;
  }
  try {
    const r = await fetchImpl(AINIMATION_INDEX, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(8000),
    });
    if (!r.ok) return cacheAinim ? cacheAinim.items : [];
    const data = await r.json();
    const items = normalizarXperienciasAinimation(data);
    cacheAinim = { at: ahora, items };
    return items;
  } catch (_) {
    return cacheAinim ? cacheAinim.items : [];
  }
}

async function detectarSesion(request, env, fetchImpl) {
  const cookie = leerCookie(request);
  if (cookie && env && env.PUERTA_FIRMA) {
    const d = await verificar(env.PUERTA_FIRMA, cookie, undefined, { invitado: true, dispositivo: true });
    if (d) {
      const tipo = String(d.t || "persona");
      const subj = typeof d.s === "string" ? d.s.trim() : "";
      if (tipo === "invitado") {
        return { ok: true, tipo: "invitado", email: "", skin: subj };
      }
      if (tipo === "dispositivo" || tipo === "kiosco") {
        return { ok: true, tipo, email: "", skin: "" };
      }
      if (tipo === "persona" && subj.includes("@")) {
        return { ok: true, tipo: "persona", email: subj.toLowerCase(), skin: "" };
      }
      if (tipo === "agente") {
        return { ok: true, tipo: "agente", email: "", skin: "" };
      }
    }
  }
  const email = await emailGoogle(request, env, fetchImpl);
  if (email) {
    return { ok: true, tipo: "persona", email: String(email).toLowerCase(), skin: "" };
  }
  return { ok: false };
}

export async function onRequestGet({ request, env, fetch: fetchImpl }) {
  const f = fetchImpl || fetch;
  const ses = await detectarSesion(request, env, f);
  if (!ses.ok) return json({ ok: false, error: "sesion" }, 401);

  const url = new URL(request.url);
  const tag = url.searchParams.get("tag");
  const limiteParam = Number(url.searchParams.get("limite"));
  const skinParam = ses.skin || url.searchParams.get("skin") || "";

  const superusers = await leerSuperusers(env, f);
  const perfil = resolverAccesoUsuario({
    email: ses.email,
    superusers,
    tipoSesion: ses.tipo,
    skin: skinParam,
  });

  const usuarioPublico = {
    rol: perfil.rol,
    esSuperUsuario: perfil.esSuperUsuario,
    alcance: perfil.alcance,
    etiqueta: perfil.etiqueta,
  };

  let stockItems = [];
  let ainimItems = [];
  try {
    const [stRes, aiRes] = await Promise.allSettled([leerStock(f), leerAinimation(f)]);
    if (stRes.status === "fulfilled") stockItems = stRes.value;
    if (aiRes.status === "fulfilled") ainimItems = aiRes.value;
    if (stRes.status === "rejected" && !ainimItems.length) {
      throw stRes.reason;
    }
  } catch (e) {
    const msg = e && e.code === "upstream" ? e.message : "No se pudo leer el catálogo de admira.studio";
    return json({ ok: false, error: msg }, 502);
  }

  const items = combinarCatalogos(stockItems, ainimItems);

  if (tag !== null) {
    const limite = Number.isFinite(limiteParam) && limiteParam > 0 ? limiteParam : MAX_PLAYLIST;
    const playlist = construirPlaylist(items, tag, perfil, { limite });
    return json({
      ok: true,
      usuario: usuarioPublico,
      playlist,
    });
  }

  const visibles = filtrarCatalogoPorUsuario(items, perfil);
  const limite = Number.isFinite(limiteParam) && limiteParam > 0 ? limiteParam : MAX_HASHTAGS;
  const hashtags = listarHashtags(visibles, perfil, { limite });
  return json({
    ok: true,
    usuario: usuarioPublico,
    totalPiezas: visibles.length,
    totalHashtags: hashtags.length,
    hashtags,
  });
}
