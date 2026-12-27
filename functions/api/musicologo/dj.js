/**
 * POST /api/musicologo/dj — Modo DJ de El Musicólogo (24-12-2026, Carlos): «si introducimos navidad el musicologo
 * busca la mejor musica para navidad y la pincha».
 * Cuerpo JSON: { autor } (10 éxitos) o { tema } (p. ej. "navidad").
 * Devuelve { ok, tema, temaNombre, curado, playlist: [{ posicion, titulo, artista, videoId, duracion, canal,
 *   presentacionDj, embedUrl, … }], presentacionDj, consultas, buscador } con 8–12 canciones reales y embebibles.
 * Busca en YouTube con las mismas piezas que /api/musicologo/youtube (YouTube Data API si hay YOUTUBE_API_KEY, o la
 * página pública de resultados), cruza con el índice público del Stock de Admira y comprueba con oEmbed que cada vídeo
 * se puede incrustar. Nunca inventa videoId.
 * Misma sesión que /escuchar (persona, agente, kiosco o dispositivo vigente del AdmiraNeXT).
 */
import { verificar, leerCookie } from "../../_puerta.js";
import { vigente as vigenteDispositivo } from "../../_dispositivos.js";
import { emailGoogle } from "../../../chat-hilo-lib.mjs";
import { ytInitialData, videosDeYtData, duracionSeg, vistasNum } from "../../../win95-entrenar-lib.mjs";
import { idYoutubeDe } from "../../../win95-musicologo-capitulos-lib.mjs";
import {
  limpiarTema,
  perfilTema, perfilAutor, candidatosAutor,
  candidatosDj,
  montarPlaylist,
  presentacionDj,
  piezasStockDelTema,
  MIN_PISTAS,
  MAX_PISTAS,
  OBJETIVO_PISTAS,
} from "../../../win95-musicologo-dj-lib.mjs";

const STOCK_INDEX = "https://stock.admira.store/stock/index.json";
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";
const HEADERS = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "private, no-store",
  "x-content-type-options": "nosniff",
  "x-robots-tag": "noindex, nofollow",
};
const ID_RE = /^[A-Za-z0-9_-]{11}$/;

let stockCache = { at: 0, items: null };
const playlistCache = new Map(); // tema normalizado → { at, datos }

function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: HEADERS });
}

async function autorizado(request, env) {
  const d = await verificar(env && env.PUERTA_FIRMA, leerCookie(request), undefined, { dispositivo: true });
  if (d && d.t === "dispositivo") return await vigenteDispositivo(env, d);
  if (d) return true;
  return !!(await emailGoogle(request, env));
}

const esperar = (ms) => new Promise((res) => setTimeout(res, ms));

async function buscarPublico(consulta, f, sp = "", intento = 0) {
    // Sin filtro de duración: muchas canciones duran menos de 4 min (p. ej. villancicos); los recopilatorios largos
  // se descartan después por su duración (DURACION_MAX) y por el título.
  const u = "https://www.youtube.com/results?hl=es&gl=ES&search_query=" + encodeURIComponent(consulta) + (sp ? "&sp=" + encodeURIComponent(sp) : "");
  const r = await f(u, {
    headers: { "user-agent": UA, "accept-language": "es-ES,es;q=0.9,en;q=0.8", cookie: "SOCS=CAI; CONSENT=YES+1", accept: "text/html" },
    signal: AbortSignal.timeout(12000),
  });
  if ((r.status === 429 || r.status >= 500) && intento < 2) {
    // YouTube limita ráfagas de búsquedas (429): reintento breve antes de rendirse.
    await esperar(700 + intento * 900 + Math.floor(Math.random() * 400));
    return buscarPublico(consulta, f, sp, intento + 1);
  }
  if (!r.ok) throw new Error("youtube " + r.status);
  const data = ytInitialData(await r.text());
  if (!data) throw new Error("youtube sin resultados legibles");
  return videosDeYtData(data);
}

async function buscarApi(consulta, key, f) {
  const s = new URL("https://www.googleapis.com/youtube/v3/search");
  Object.entries({ part: "snippet", type: "video", videoEmbeddable: "true", maxResults: "20", q: consulta, safeSearch: "moderate", key })
    .forEach(([k, v]) => s.searchParams.set(k, v));
  const r = await f(s, { signal: AbortSignal.timeout(12000) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error("youtube api " + r.status);
  const items = (d.items || []).filter((i) => i && i.id && ID_RE.test(i.id.videoId));
  if (!items.length) return [];
  const v = new URL("https://www.googleapis.com/youtube/v3/videos");
  v.searchParams.set("part", "contentDetails,statistics,status");
  v.searchParams.set("id", items.map((i) => i.id.videoId).join(","));
  v.searchParams.set("key", key);
  const r2 = await f(v, { signal: AbortSignal.timeout(12000) });
  const d2 = r2.ok ? await r2.json().catch(() => ({})) : {};
  const det = new Map((d2.items || []).map((i) => [i.id, i]));
  return items.map((i) => {
    const x = det.get(i.id.videoId) || {};
    return {
      id: i.id.videoId,
      titulo: i.snippet.title || "",
      canal: i.snippet.channelTitle || "",
      duracion: duracionSeg(x.contentDetails && x.contentDetails.duration),
      vistas: vistasNum(x.statistics && x.statistics.viewCount),
      directo: i.snippet.liveBroadcastContent !== "none",
      noEmbebible: !!(x.status && x.status.embeddable === false),
    };
  }).filter((x) => !x.noEmbebible);
}

async function itemsStock(f) {
  if (stockCache.items && Date.now() - stockCache.at < 10 * 60 * 1000) return stockCache.items;
  const r = await f(STOCK_INDEX, { headers: { accept: "application/json", "user-agent": "admira.live-musicologo/1.0" }, cf: { cacheTtl: 300 }, signal: AbortSignal.timeout(15000) });
  if (!r.ok) throw new Error("stock " + r.status);
  const d = await r.json();
  const items = Array.isArray(d) ? d : (d && d.items) || [];
  stockCache = { at: Date.now(), items };
  return items;
}

/** oEmbed público: 200 si el vídeo existe y permite incrustarse; 401/403/404 si no. */
async function embebible(videoId, f) {
  try {
    const r = await f("https://www.youtube.com/oembed?format=json&url=" + encodeURIComponent("https://www.youtube.com/watch?v=" + videoId), { signal: AbortSignal.timeout(6000) });
    if (r.status === 200) {
      const d = await r.json().catch(() => null);
      return { ok: true, canal: d && d.author_name ? String(d.author_name) : "" };
    }
    if (r.status === 401 || r.status === 403 || r.status === 404 || r.status === 400) return { ok: false };
    return { ok: true, canal: "", dudoso: true }; // 429/5xx: no descartamos por un fallo temporal
  } catch {
    return { ok: true, canal: "", dudoso: true };
  }
}

function leerCampos(b) {
  const autor = b?.autor != null;
  const valor = autor ? b.autor : b?.tema;
  return { autor, tema: typeof valor === "string" ? limpiarTema(valor) : "" };
}

async function leerTema(request) {
  const tipo = String(request.headers.get("content-type") || "");
  if (tipo.includes("application/json")) {
    try { const b = await request.json(); return leerCampos(b); } catch { return leerCampos(); }
  }
  try { const b = await request.formData(); return leerCampos(Object.fromEntries(b)); } catch { return leerCampos(Object.fromEntries(new URL(request.url).searchParams)); }
}

export async function construirSesionDj(tema, env, f, autor = false) {
  const perfil = autor ? perfilAutor(tema) : perfilTema(tema);
  const key = String((env && env.YOUTUBE_API_KEY) || "").trim();
  const buscador = key ? "youtube-data-api" : "youtube-publico";
  const consultas = perfil.consultas.slice(0, 4);
  const [resultados, stockItems] = await Promise.all([
    Promise.allSettled(consultas.map((q) => (key ? buscarApi(q, key, f) : buscarPublico(q, f, "")))),
    itemsStock(f).catch(() => []),
  ]);
  const listas = resultados.filter((r) => r.status === "fulfilled").map((r) => r.value || []);
  if (!listas.length) {
    const motivo = resultados.find((r) => r.status === "rejected");
    throw new Error("No se pudo buscar en YouTube (" + ((motivo && motivo.reason && motivo.reason.message) || "error") + ")");
  }
  const stock = new Map();
  for (const it of stockItems) {
    const id = idYoutubeDe(it && it.prompt) || idYoutubeDe(it && it.comment) || idYoutubeDe(it && it.externalRef);
    if (id && !stock.has(id)) stock.set(id, { stockId: String(it.id || "") });
  }
  const delStock = autor ? [] : piezasStockDelTema(stockItems, perfil, idYoutubeDe);
  if (delStock.length) listas.push(delStock);
  let candidatos = autor ? candidatosAutor(listas, tema, stock) : candidatosDj(listas, perfil, stock, 26);
  let consultasUsadas = consultas.slice();
  if (!autor && !key && candidatos.length < MIN_PISTAS + 6) {
    // Pocos temas sueltos (muchos mixes largos): repetimos las búsquedas filtrando vídeos de 4–20 min.
    const extra = await Promise.allSettled(consultas.slice(0, 3).map((q) => buscarPublico(q, f, "EgIYAw==")));
    for (const r of extra) if (r.status === "fulfilled") listas.push(r.value || []);
    consultasUsadas = consultasUsadas.concat(consultas.slice(0, 3).map((q) => q + " [4-20 min]"));
    candidatos = candidatosDj(listas, perfil, stock, 26);
  }

  // Comprobación de incrustación en paralelo, en orden de preferencia; nos quedamos con los embebibles.
  const comprobados = await Promise.all(candidatos.map(async (c) => ({ c, e: await embebible(c.videoId, f) })));
  const buenos = [];
  for (const { c, e } of comprobados) {
    if (!e.ok || (autor && buenos.some((p) => p.nombre === c.nombre))) continue;
    if (!c.canal && e.canal) c.canal = e.canal;
    buenos.push(c);
    if (buenos.length >= MAX_PISTAS) break;
  }
  const total = buenos.length >= OBJETIVO_PISTAS ? OBJETIVO_PISTAS : buenos.length;
  const playlist = montarPlaylist(buenos, perfil, total);
  return {
    ok: playlist.length > 0,
    tema: perfil.tema,
    temaId: perfil.id,
    temaNombre: perfil.nombre,
    curado: perfil.curado,
    total: playlist.length,
    completa: autor ? playlist.length === OBJETIVO_PISTAS : playlist.length >= MIN_PISTAS,
    playlist,
    presentacionDj: presentacionDj(perfil, playlist.length),
    consultas: consultasUsadas,
    buscador,
    candidatos: candidatos.length,
  };
}

export async function onRequestPost({ request, env, fetch: fetchImpl }) {
  if (!(await autorizado(request, env))) return json({ ok: false, error: "sesion" }, 401);
  const { tema, autor } = await leerTema(request);
  if (autor && !/[\p{L}\p{N}]/u.test(tema)) return json({ ok: false, error: "autor", mensaje: "Escribe un artista." }, 400);
  if (!autor && tema.length < 2) return json({ ok: false, error: "tema", mensaje: "Escribe un tema (por ejemplo, Navidad)." }, 400);
  const f = fetchImpl || fetch;
  const clave = (autor ? "autor:" : "tema:") + tema.toLowerCase();
  const c = playlistCache.get(clave);
  if (c && Date.now() - c.at < 30 * 60 * 1000) return json({ ...c.datos, cache: true });
  try {
    const datos = await construirSesionDj(tema, env, f, autor);
    if (!datos.ok) return json({ ...datos, error: "sin-resultados", mensaje: "No he encontrado canciones reproducibles para «" + tema + "»." }, 404);
    if (datos.completa) {
      playlistCache.set(clave, { at: Date.now(), datos });
      if (playlistCache.size > 40) playlistCache.delete(playlistCache.keys().next().value);
    }
    return json(datos);
  } catch (e) {
    return json({ ok: false, error: String((e && e.message) || e).slice(0, 160) }, 502);
  }
}

export function onRequest() {
  return json({ ok: false, error: "metodo" }, 405);
}
