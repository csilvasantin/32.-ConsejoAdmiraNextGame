/**
 * GET /api/musicologo/youtube?q=<consulta>&limit=5 — búsqueda real de vídeo en YouTube
 * para El Musicólogo de Win95.
 * Reutiliza el mismo parser probado de win95-entrenar-lib.mjs (YouTube Data API v3 si existe
 * YOUTUBE_API_KEY, o página pública de resultados ytInitialData si no hay clave) y comprueba
 * el índice del Stock (leerStock) para marcar si el vídeo ya está importado en Admira.Studio.
 * Nunca inventa videoId ni resultados.
 */
import { verificar, leerCookie } from "../../_puerta.js";
import { vigente as vigenteDispositivo } from "../../_dispositivos.js";
import { emailGoogle } from "../../../chat-hilo-lib.mjs";
import { ytInitialData, videosDeYtData, duracionSeg, vistasNum } from "../../../win95-entrenar-lib.mjs";
import { leerStock } from "../win95/entrenar.js";

const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";
const HEADERS = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "private, no-store",
  "x-content-type-options": "nosniff",
  "x-robots-tag": "noindex, nofollow",
};
const ID_RE = /^[A-Za-z0-9_-]{11}$/;

function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: HEADERS });
}

async function autorizado(request, env) {
  // 24-dic-2026: misma sesión que /escuchar; el AdmiraNeXT entra en Win95 con su cookie de dispositivo vigente.
  const d = await verificar(env && env.PUERTA_FIRMA, leerCookie(request), undefined, { dispositivo: true });
  if (d && d.t === "dispositivo") return await vigenteDispositivo(env, d);
  if (d) return true;
  return !!(await emailGoogle(request, env));
}

async function buscarPublico(consulta, f) {
  const u = "https://www.youtube.com/results?hl=es&gl=ES&search_query=" + encodeURIComponent(consulta);
  const r = await f(u, {
    headers: {
      "user-agent": UA,
      "accept-language": "es-ES,es;q=0.9,en;q=0.8",
      cookie: "SOCS=CAI; CONSENT=YES+1",
      accept: "text/html",
    },
    signal: AbortSignal.timeout(12000),
  });
  if (!r.ok) throw new Error("youtube " + r.status);
  const data = ytInitialData(await r.text());
  if (!data) throw new Error("youtube sin resultados legibles");
  return videosDeYtData(data);
}

async function buscarApi(consulta, key, limit, f) {
  const s = new URL("https://www.googleapis.com/youtube/v3/search");
  Object.entries({
    part: "snippet",
    type: "video",
    maxResults: String(Math.min(10, Math.max(3, limit * 2))),
    q: consulta,
    safeSearch: "moderate",
    key,
  }).forEach(([k, v]) => s.searchParams.set(k, v));
  const r = await f(s, { signal: AbortSignal.timeout(12000) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error("youtube api " + r.status);
  const items = (d.items || []).filter((i) => i && i.id && ID_RE.test(i.id.videoId));
  if (!items.length) return [];
  const v = new URL("https://www.googleapis.com/youtube/v3/videos");
  v.searchParams.set("part", "contentDetails,statistics");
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
    };
  });
}

export async function onRequestGet({ request, env, fetch: fetchImpl }) {
  if (!(await autorizado(request, env))) return json({ ok: false, error: "sesion" }, 401);
  const f = fetchImpl || fetch;
  const qp = new URL(request.url).searchParams;
  const q = String(qp.get("q") || "").replace(/[\u0000-\u001f<>]/g, " ").trim().slice(0, 140);
  if (q.length < 2) return json({ ok: false, error: "q" }, 400);
  const limit = Math.min(8, Math.max(1, parseInt(qp.get("limit") || "5", 10) || 5));

  const key = String((env && env.YOUTUBE_API_KEY) || "").trim();
  const buscador = key ? "youtube-data-api" : "youtube-publico";
  let rawVideos = [];
  let stock = new Map();
  try {
    [rawVideos, stock] = await Promise.all([
      key ? buscarApi(q, key, limit, f) : buscarPublico(q, f),
      leerStock(f).catch(() => new Map()),
    ]);
  } catch (e) {
    return json({ ok: false, error: "No se pudo buscar en YouTube (" + ((e && e.message) || "error") + ").", buscador }, 502);
  }

  const seen = new Set();
  const videos = [];
  for (const v of rawVideos || []) {
    if (!v || !ID_RE.test(String(v.id || "")) || seen.has(v.id) || v.directo) continue;
    seen.add(v.id);
    const enStock = stock.has(v.id);
    videos.push({
      videoId: v.id,
      title: String(v.titulo || "").trim(),
      channel: String(v.canal || "").trim(),
      duration: Number(v.duracion) || 0,
      thumbnail: "https://i.ytimg.com/vi/" + v.id + "/hqdefault.jpg",
      url: "https://www.youtube.com/watch?v=" + v.id,
      embedUrl: "https://www.youtube-nocookie.com/embed/" + v.id + "?rel=0&modestbranding=1&playsinline=1",
      yaEnStock: enStock,
      stockId: enStock ? String((stock.get(v.id) && stock.get(v.id).stockId) || "") : "",
    });
    if (videos.length >= limit) break;
  }

  return json({ ok: true, query: q, buscador, videos });
}
