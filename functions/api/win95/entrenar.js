/**
 * GET /api/win95/entrenar — «Entrenar consejero» de la Demo Ventiladores (Carlos, 10-dic-2026).
 *   · ?tag=csilva[&periodo=todos|semana|mes|año][&expertise=…][&q=consulta] → SHORTS de YouTube para el consejero:
 *     consulta = expertise (EXPERTISE_CONSEJEROS o la editada que manda el Win95) + especialidad (ESPECIALIDADES_CONSEJEROS),
 *     sin los que ya están en el Stock.
 *   · ?tag=cbonomi&tema=info de The Economist[&n=6] → búsqueda escrita en la columna Contenido del Entreno (Carlos, 18-dic-2026):
 *     busca ese tema en internet (YouTube) tal cual (sin muletillas «info de»…) y SIEMPRE solo Shorts («hagamoslo siempre por
 *     defecto con shorts», Carlos 18-dic-2026): recomienda 6 por defecto; si salen menos de 6 Shorts nuevos se repite la búsqueda
 *     con «<tema> shorts» y se juntan, sin meter nunca vídeos largos.
 *   · ?tag=csilva&estado=ID1,ID2…  → qué ids de YouTube ya están en el Stock (para el progreso de la importación).
 * Buscador: YouTube Data API v3 si el proyecto Pages tiene el secreto YOUTUBE_API_KEY (search.list + videos.list);
 * si no, la página pública de resultados de YouTube (ytInitialData), sin clave. La importación NO pasa por aquí:
 * la hace AdmiraStudioImporter en admira.studio con la sesión del usuario (ver win95-entrenar-lib.mjs).
 * Lista cerrada de hashtags (no es un proxy abierto) y misma puerta que /api/win95/emision (cookie o sesión Google).
 */
import { verificar, leerCookie } from "../../_puerta.js";
import { emailGoogle } from "../../../chat-hilo-lib.mjs";
import * as EM from "../../../win95-emision-lib.mjs";
import { etiquetasImport } from '../../../win95-entrenar-lib.mjs';
import { PERIODOS, periodoValido, expertiseDe, construirConsulta, limpiarExpertise, SHORT_MAX, ytInitialData, videosDeYtData, idsEnStock, candidatos, duracionSeg, vistasNum, RECOMENDADOS, N_CONTENIDO, limpiarBusquedaContenido, consultaContenido } from "../../../win95-entrenar-lib.mjs";

export const STOCK_INDEX = "https://stock.admira.store/stock/index.json";
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";
const CABECERAS = { "content-type": "application/json; charset=utf-8", "cache-control": "private, no-store", "x-content-type-options": "nosniff", "x-robots-tag": "noindex, nofollow" };
const json = (d, status = 200) => new Response(JSON.stringify(d), { status, headers: CABECERAS });

async function autorizado(request, env) {
  if (await verificar(env && env.PUERTA_FIRMA, leerCookie(request))) return true;
  return !!(await emailGoogle(request, env));
}

export async function leerStock(f, {soloVideo = false} = {}) {
  const r = await f(STOCK_INDEX, { headers: { accept: "application/json", "user-agent": "admira.live-win95" }, cf: { cacheTtl: 30 }, signal: AbortSignal.timeout(15000) });
  if (!r.ok) throw new Error("stock " + r.status);
  const d = await r.json();
  return idsEnStock(soloVideo ? (Array.isArray(d) ? d : d.items || []).filter(it => it?.type === 'video') : d);
}

export async function buscarPublico(consulta, periodo, f) {
  const u = "https://www.youtube.com/results?hl=es&gl=ES&search_query=" + encodeURIComponent(consulta) + "&sp=" + encodeURIComponent(PERIODOS[periodo].sp);
  const r = await f(u, { headers: { "user-agent": UA, "accept-language": "es-ES,es;q=0.9,en;q=0.8", cookie: "SOCS=CAI; CONSENT=YES+1", accept: "text/html" }, signal: AbortSignal.timeout(12000) });
  if (!r.ok) throw new Error("youtube " + r.status);
  const data = ytInitialData(await r.text());
  if (!data) throw new Error("youtube sin resultados legibles");
  return videosDeYtData(data);
}

export async function buscarApi(consulta, periodo, key, f) {
  const dias = PERIODOS[periodo].dias;
  const s = new URL("https://www.googleapis.com/youtube/v3/search");
  Object.entries({ part: "snippet", type: "video", videoDuration: "short", maxResults: "25", q: consulta + " #shorts", relevanceLanguage: "es", safeSearch: "moderate", key, ...(dias ? { publishedAfter: new Date(Date.now() - dias * 86400000).toISOString() } : {}) }).forEach(([k, v]) => s.searchParams.set(k, v));
  const r = await f(s, { signal: AbortSignal.timeout(12000) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error("youtube api " + r.status + (d && d.error && d.error.errors && d.error.errors[0] ? " " + d.error.errors[0].reason : ""));
  const items = (d.items || []).filter((i) => i && i.id && i.id.videoId);
  if (!items.length) return [];
  const v = new URL("https://www.googleapis.com/youtube/v3/videos");
  v.searchParams.set("part", "contentDetails,statistics"); v.searchParams.set("id", items.map((i) => i.id.videoId).join(",")); v.searchParams.set("key", key);
  const r2 = await f(v, { signal: AbortSignal.timeout(12000) });
  const d2 = r2.ok ? await r2.json().catch(() => ({})) : {};
  const det = new Map((d2.items || []).map((i) => [i.id, i]));
  return items.map((i) => {
    const x = det.get(i.id.videoId) || {};
    return { id: i.id.videoId, titulo: i.snippet.title, canal: i.snippet.channelTitle, publicado: String(i.snippet.publishedAt || "").slice(0, 10),
      duracion: duracionSeg(x.contentDetails && x.contentDetails.duration), vistas: vistasNum(x.statistics && x.statistics.viewCount),
      directo: i.snippet.liveBroadcastContent !== "none", short: duracionSeg(x.contentDetails && x.contentDetails.duration) <= SHORT_MAX };
  });
}

export async function onRequestGet({ request, env, fetch: fetchImpl }) {
  if (!(await autorizado(request, env))) return json({ ok: false, error: "sesion" }, 401);
  const f = fetchImpl || fetch;
  const qp = new URL(request.url).searchParams;
  const esp = EM.especialidadDeTag(qp.get("tag"));
  if (!esp) return json({ ok: false, error: "tag" }, 400);

  if (qp.has("estado")) {
    const ids = String(qp.get("estado") || "").split(",").map((s) => s.trim()).filter((s) => /^[A-Za-z0-9_-]{11}$/.test(s)).slice(0, 12);
    try {
      const st = await leerStock(f,{soloVideo:qp.get('entreno')==='1'});
      if (qp.get('entreno') === '1') {
        const necesarias = etiquetasImport(esp.hashtag).split(',').map(t=>t.trim().toLowerCase());
        for (const [id, item] of st) if (necesarias.some(t=>!item.tags.map(x=>x.toLowerCase()).includes(t))) st.delete(id);
      }
      return json({ ok: true, tag: esp.hashtag, enStock: ids.filter((id) => st.has(id)).map((id) => ({ id, stockId: st.get(id).stockId, conTag: st.get(id).tags.map((t) => t.toLowerCase()).includes(esp.hashtag) })), at: new Date().toISOString() });
    } catch (e) { return json({ ok: false, error: "Stock no contesta (" + (e && e.message || "error") + ")" }, 502); }
  }

  const periodo = periodoValido(qp.get("periodo"));
  const q = String(qp.get("q") || "").replace(/[\u0000-\u001f<>]/g, " ").trim().slice(0, 120);
  // tema: lo que Carlos escribe en la columna Contenido de la fila del consejero (Entreno). Manda sobre q y sobre la expertise.
  const tema = limpiarBusquedaContenido(qp.get("tema"));
  // Expertise: la que manda el Win95 (editada por el usuario en localStorage) > EXPERTISE_CONSEJEROS > defecto por generación.
  const editada = limpiarExpertise(qp.get("expertise"));
  const expertise = expertiseDe(esp.hashtag, EM.EXPERTISE_CONSEJEROS, editada ? { [esp.hashtag]: editada } : null);
  const consulta = tema ? consultaContenido(tema) : (q || construirConsulta(expertise, esp.consulta));
  const key = String((env && env.YOUTUBE_API_KEY) || "").trim();
  const buscador = key ? "youtube-data-api" : "youtube-publico";
  let videos, stock, aviso = "";
  try {
    [videos, stock] = await Promise.all([
      key ? buscarApi(consulta, periodo, key, f) : buscarPublico(consulta, periodo, f),
      leerStock(f,{soloVideo:true}).catch((e) => { aviso = "No se pudo leer el Stock para quitar duplicados (" + (e && e.message) + ")."; return new Map(); }),
    ]);
  } catch (e) {
    return json({ ok: false, error: "No se pudo buscar en YouTube (" + (e && e.message || "error") + ")." + (key ? "" : " Sin YOUTUBE_API_KEY se usa la búsqueda pública."), buscador }, 502);
  }
  const yaEnStock = videos.filter((v) => stock.has(v.id)).length;
  // ?n=3 (comando /entrenar): cuántos se marcan como recomendados; sin él, los RECOMENDADOS de la Demo Ventiladores.
  const nPedido = parseInt(qp.get("n") || "", 10);
  const nOk = nPedido >= 1 && nPedido <= 6;
  const n = nOk ? nPedido : (tema ? N_CONTENIDO : RECOMENDADOS);
  let lista = candidatos(videos, stock, n), shortsExtra = "";
  if (tema && lista.filter((c) => c.recomendado).length < n && !/\bshorts?\b/i.test(consulta)) {
    // Siempre Shorts: si el tema da menos de n Shorts nuevos, se busca también «<tema> shorts» y se juntan (nunca vídeos largos).
    shortsExtra = (consulta + " shorts").slice(0, 130);
    try {
      const mas = key ? await buscarApi(shortsExtra, periodo, key, f) : await buscarPublico(shortsExtra, periodo, f);
      const ids = new Set(videos.map((v) => v.id));
      videos = videos.concat(mas.filter((v) => !ids.has(v.id)));
      lista = candidatos(videos, stock, n);
    } catch (e) { aviso = (aviso ? aviso + " " : "") + "No se pudo ampliar la búsqueda de Shorts (" + (e && e.message || "error") + ")."; }
  }
  const yaEnStockTema = videos.filter((v) => stock.has(v.id)).length;
  return json({ ok: true, persona: esp.persona, tag: esp.hashtag, especialidad: esp.especialidad, expertise, formato: "shorts", consulta, ...(tema ? { tema, pedidos: n, recomendados: lista.filter((c) => c.recomendado).length, ...(shortsExtra ? { shortsExtra } : {}) } : {}), periodo, buscador, encontrados: videos.length, yaEnStock: tema ? yaEnStockTema : yaEnStock, candidatos: lista, aviso, at: new Date().toISOString() });
}
