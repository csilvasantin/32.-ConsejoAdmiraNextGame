/**
 * POST /api/musicologo/capitulos — qué canción suena dentro de un recopilatorio, por los capítulos del vídeo original.
 * 24-12-2026 (Carlos): «lo que me dice que esta sonando no es cierto porque se que es if you leave de omd».
 * Cuerpo JSON: { stockId?, src?, posicion } (posicion = segundos de Winamp).
 * 1) Busca la pieza en el índice público del Stock por su id y saca el vídeo de YouTube de origen (prompt/comment).
 * 2) Lee la página pública de ese vídeo y sus capítulos («0:00 Canción - Artista: Película»).
 * 3) Devuelve el capítulo que corresponde a «posicion». Sin capítulos: { ok:false } y el cliente sigue con la escucha por letra.
 * Misma sesión que /escuchar (persona, agente, kiosco o dispositivo vigente del AdmiraNeXT). Solo lee YouTube y el Stock: sin claves.
 */
import { verificar, leerCookie } from "../../_puerta.js";
import { vigente as vigenteDispositivo } from "../../_dispositivos.js";
import { emailGoogle } from "../../../chat-hilo-lib.mjs";
import { idYoutubeDe, idStockDe, capitulosDeYoutube, capituloEn, capitulosRespaldo } from "../../../win95-musicologo-capitulos-lib.mjs";
import { entornoCapitulos, normalizarCapitulos } from "../../../win95-musicologo-sync-lib.mjs";

const STOCK_INDEX = "https://stock.admira.store/stock/index.json";
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";
const HEADERS = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "private, no-store",
  "x-content-type-options": "nosniff",
  "x-robots-tag": "noindex, nofollow",
};

// Caché por isolate: el índice del Stock y los capítulos de cada vídeo.
let stockCache = { at: 0, mapa: null };
const capitulosCache = new Map();

function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: HEADERS });
}

async function autorizado(request, env) {
  const d = await verificar(env && env.PUERTA_FIRMA, leerCookie(request), undefined, { dispositivo: true });
  if (d && d.t === "dispositivo") return await vigenteDispositivo(env, d);
  if (d) return true;
  return !!(await emailGoogle(request, env));
}

async function videoDeStock(id, f) {
  if (!stockCache.mapa || Date.now() - stockCache.at > 10 * 60 * 1000) {
    const r = await f(STOCK_INDEX, { headers: { accept: "application/json", "user-agent": "admira.live-musicologo/1.0" }, cf: { cacheTtl: 300 }, signal: AbortSignal.timeout(15000) });
    if (!r.ok) throw new Error("stock " + r.status);
    const d = await r.json();
    const mapa = new Map();
    for (const it of (d && d.items) || []) if (it && it.id) mapa.set(String(it.id), it);
    stockCache = { at: Date.now(), mapa };
  }
  const it = stockCache.mapa.get(id);
  if (!it) return { video: "", motivo: "sin-pieza" };
  const video = idYoutubeDe(it.prompt) || idYoutubeDe(it.comment) || idYoutubeDe(it.externalRef) || "";
  return { video, motivo: video ? "" : "sin-youtube" };
}

async function capitulosDeVideo(video, f) {
  const c = capitulosCache.get(video);
  if (c && Date.now() - c.at < 6 * 60 * 60 * 1000) return c.capitulos;
  const r = await f("https://www.youtube.com/watch?v=" + video + "&hl=en", {
    headers: { "user-agent": UA, "accept-language": "en-US,en;q=0.9", cookie: "SOCS=CAI; CONSENT=YES+1", accept: "text/html" },
    signal: AbortSignal.timeout(12000),
  });
  if (!r.ok) throw new Error("youtube " + r.status);
  const capitulos = capitulosDeYoutube(await r.text());
  capitulosCache.set(video, { at: Date.now(), capitulos });
  return capitulos;
}

export async function onRequestPost({ request, env }) {
  if (!(await autorizado(request, env))) return json({ ok: false, error: "sesion" }, 401);
  let body;
  try { body = await request.json(); } catch { return json({ ok: false, motivo: "json" }, 400); }
  const id = idStockDe(body && body.stockId, body && body.src);
  const posicion = Number(body && body.posicion);
  if (!id) return json({ ok: false, motivo: "sin-stock" });
  if (!isFinite(posicion) || posicion < 0) return json({ ok: false, motivo: "posicion" }, 400);
  const f = fetch;
  try {
    let video = "";
    let motivo = "";
    let capitulos = [];
    let fuente = "youtube";
    try {
      ({ video, motivo } = await videoDeStock(id, f));
      if (video) capitulos = await capitulosDeVideo(video, f);
    } catch (e) {
      motivo = "error-lectura";
    }
    if (capitulos.length < 2) {
      // YouTube puede servir consentimiento o bloqueo a las IP de Cloudflare: copia conocida del recopilatorio.
      const rb = capitulosRespaldo(id, video);
      if (rb.capitulos.length >= 2) { capitulos = rb.capitulos; video = video || rb.video; fuente = "respaldo"; }
    }
    if (!video && !capitulos.length) return json({ ok: false, motivo: motivo || "sin-youtube" });
    if (capitulos.length < 2) return json({ ok: false, motivo: "sin-capitulos", video });
    const c = capituloEn(capitulos, posicion);
    if (!c || !c.titulo) return json({ ok: false, motivo: "fuera", video });
    // 24-12-2026 (Carlos): «se ha empezado a ver el video de Madonna y todavía sonaba fight the power». El capítulo teórico
    // puede ir desfasado respecto al MP3 de Winamp: se devuelve también el entorno (anterior, siguiente, distancia a la
    // frontera) y la lista completa para que el cliente ajuste con el desfase calibrado por el audio real y verifique.
    const env0 = entornoCapitulos(capitulos, posicion);
    const vecino = (v) => (v ? { indice: v.indice, titulo: v.titulo, artista: v.artista, pelicula: v.pelicula, inicioSeg: v.inicioSeg, finSeg: v.finSeg } : null);
    return json({ ok: true, fuente: "capitulos", origen: fuente, video, titulo: c.titulo, artista: c.artista, pelicula: c.pelicula, inicio: c.inicio, fin: c.fin, indice: c.indice, total: c.total, capitulo: c.titulo_original || undefined,
      anterior: vecino(env0 && env0.anterior), siguiente: vecino(env0 && env0.siguiente), distFronteraSeg: env0 ? env0.distFronteraSeg : null,
      capitulos: normalizarCapitulos(capitulos).map((x) => ({ inicio: x.inicio, titulo: x.titulo, artista: x.artista, pelicula: x.pelicula })) });
  } catch (e) {
    return json({ ok: false, motivo: "error", detalle: String((e && e.message) || e).slice(0, 80) });
  }
}

export function onRequest() {
  return json({ ok: false, error: "metodo" }, 405);
}
