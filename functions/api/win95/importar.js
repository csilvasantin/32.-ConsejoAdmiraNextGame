/**
 * /api/win95/importar — AdmiraStudio Importer DENTRO de admira.live/windows95 (Carlos, 10-dic-2026:
 * «creo que no puede descargar más de uno seguido, deberíamos abrir el importador dentro de admira.live/windows95»).
 *   · POST {tag, id, titulo}  → pide al nodo admira-tube de la flota (Mac Studio) que descargue el Short y lo publique en el
 *     Stock con las etiquetas #hashtag + entrenar-consejero (lo que lee admira.tv). Responde {ok, job, nodo} o {ok, yaEnStock, stockId}.
 *   · GET ?job=…&nodo=N      → estado del trabajo en el nodo (queued/running/done/published con assetId/error con detail).
 * Server-side: no depende de la cookie de admira.studio (SameSite=Lax, no viaja en iframes) ni de ventanas emergentes.
 * Seguridad: misma puerta que Entrenar (pase del consejo o sesión Google), POST solo desde el mismo origen, lista cerrada de
 * hashtags de consejeros, id de YouTube de 11 caracteres (no es un proxy abierto). Si el proyecto tiene el secreto
 * ADMIRA_TUBE_KEY se manda al nodo como X-Admira-Key (nunca llega al navegador).
 *   · POST {origen:'netscape', id, titulo, qa} → botón «Importar a admira.studio» del Netscape de Win95 (Carlos t1534u, 11-dic-2026:
 *     «podemos hacer que la importación no cambie el foco de win95»). Mismo nodo y mismo Stock, SIN ventana de admira.studio:
 *     cualquier vídeo de YouTube (id de 11), etiquetas fijas win95 + netscape (+ qa-win95 si qa:true). Misma puerta y mismo origen.
 */
import { verificar, leerCookie } from "../../_puerta.js";
import { emailGoogle } from "../../../chat-hilo-lib.mjs";
import * as EM from "../../../win95-emision-lib.mjs";
import { etiquetasImport } from "../../../win95-entrenar-lib.mjs";
import { leerStock } from "./entrenar.js";
import { escanear as escanearIdeas } from "./ideas-tag.js";

import { confirmarVideoConsejero } from '../../../consejeros-stock-lib.mjs';
export const NODOS = Object.freeze(["https://macstudio.tail48b61c.ts.net/admira/tube"]);
const CABECERAS = { "content-type": "application/json; charset=utf-8", "cache-control": "private, no-store", "x-content-type-options": "nosniff", "x-robots-tag": "noindex, nofollow" };
const json = (d, status = 200) => new Response(JSON.stringify(d), { status, headers: CABECERAS });
const ID = /^[A-Za-z0-9_-]{11}$/, JOB = /^[a-z0-9_-]{1,160}$/i;

async function autorizado(request, env) {
  if (await verificar(env && env.PUERTA_FIRMA, leerCookie(request))) return true;
  return !!(await emailGoogle(request, env));
}
export function cabecerasNodo(env) {
  const h = { accept: "application/json", "user-agent": "admira.live-win95-importer" };
  const k = String((env && env.ADMIRA_TUBE_KEY) || "").trim();
  if (k) h["x-admira-key"] = k;
  return h;
}
export function nodos(env) {
  const extra = String((env && env.ADMIRA_TUBE_NODES) || "").split(",").map((s) => s.trim()).filter((s) => /^https:\/\/[a-z0-9.-]+\.ts\.net\/admira\/tube$/i.test(s));
  return extra.length ? extra : NODOS.slice();
}

export const TAGS_NETSCAPE = Object.freeze(["win95", "netscape"]);
export const TAGS_MUSICOLOGO = Object.freeze(["win95", "musicologo"]);
export const TAG_QA = "qa-win95";
/** Cuerpo para /tube/import-to-stock cuando importa el Netscape de Win95 (cualquier vídeo de YouTube, etiquetas cerradas). */
export function pedidoNetscape(id, titulo, qa) {
  const t = String(titulo || "").replace(/[\u0000-\u001f<>]/g, " ").trim().slice(0, 180);
  return {
    url: "https://www.youtube.com/watch?v=" + id,
    format: "video",
    comment: ("Importado desde Netscape de Win95 (admira.live)" + (t ? " · " + t : "")).slice(0, 500),
    tags: qa ? [...TAGS_NETSCAPE, TAG_QA] : TAGS_NETSCAPE.slice(),
  };
}

/** Cuerpo para /tube/import-to-stock cuando importa El Musicólogo de Win95 (etiquetas cerradas). */
export function pedidoMusicologo(id, titulo) {
  const t = String(titulo || "").replace(/[\u0000-\u001f<>]/g, " ").trim().slice(0, 180);
  return {
    url: "https://www.youtube.com/watch?v=" + id,
    format: "video",
    comment: ("Importado desde El Musicólogo de Win95 (admira.live)" + (t ? " · " + t : "")).slice(0, 500),
    tags: TAGS_MUSICOLOGO.slice(),
  };
}

/** Cuerpo para /tube/import-to-stock del nodo. */
export function pedidoNodo(esp, id, titulo) {
  const t = String(titulo || "").replace(/[\u0000-\u001f<>]/g, " ").trim().slice(0, 180);
  return {
    url: "https://www.youtube.com/watch?v=" + id,
    format: "video",
    comment: ("Entrenar consejero · " + esp.persona + " #" + esp.hashtag + (t ? " · " + t : "")).slice(0, 500),
    tags: etiquetasImport(esp.hashtag).split(",").map((s) => s.trim()).filter(Boolean),
  };
}

export async function onRequestPost({ request, env, fetch: fetchImpl }) {
  if (!(await autorizado(request, env))) return json({ ok: false, error: "sesion" }, 401);
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) return json({ ok: false, error: "origen" }, 403);
  const f = fetchImpl || fetch;
  let body;
  try { const raw = await request.text(); if (raw.length > 4000) return json({ ok: false, error: "grande" }, 413); body = JSON.parse(raw); } catch (_) { return json({ ok: false, error: "json" }, 400); }
  const netscape = !!body && body.origen === "netscape";
  const musicologo = !!body && body.origen === "musicologo";
  const esp = (netscape || musicologo) ? null : EM.especialidadDeTag(body && body.tag);
  if (!netscape && !musicologo && !esp) return json({ ok: false, error: "tag" }, 400);
  const id = String((body && body.id) || "");
  if (!ID.test(id)) return json({ ok: false, error: "id" }, 400);
  let existente;
  try { existente = (await leerStock(f,{soloVideo:!!esp})).get(id); } catch (_) { /* si el índice no contesta, se importa igual */ }
  if (existente) {
    if (esp) {
      try { await confirmarVideoConsejero(env, f, {fuente:{tipo:'youtube',url:'https://www.youtube.com/watch?v='+id},consejero:esp,stockId:existente.stockId}); }
      catch (e) { return json({ok:false,error:'etiquetado-pendiente',detail:e.message},409); }
    }
    return json({ ok: true, yaEnStock: true, id, stockId: existente.stockId });
  }
  const pedido = netscape ? pedidoNetscape(id, body.titulo, body.qa === true) : (musicologo ? pedidoMusicologo(id, body.titulo) : pedidoNodo(esp, id, body.titulo));
  const lista = nodos(env);
  let ultimo = "";
  for (let n = 0; n < lista.length; n++) {
    try {
      const r = await f(lista[n] + "/import-to-stock", { method: "POST", headers: { ...cabecerasNodo(env), "content-type": "application/json" }, body: JSON.stringify(pedido), signal: AbortSignal.timeout(20000) });
      const d = await r.json().catch(() => ({}));
      if (r.ok && d && JOB.test(String(d.jobId || ""))) return json({ ok: true, id, job: d.jobId, nodo: n, state: d.state || "queued" }, 202);
      ultimo = "nodo " + r.status + (d && d.error ? ": " + d.error : "");
    } catch (e) { ultimo = "nodo sin respuesta (" + ((e && e.message) || "error") + ")"; }
  }
  return json({ ok: false, error: ultimo || "sin nodos" }, 502);
}

export async function onRequestGet({ request, env, fetch: fetchImpl, waitUntil }) {
  if (!(await autorizado(request, env))) return json({ ok: false, error: "sesion" }, 401);
  const f = fetchImpl || fetch;
  const qp = new URL(request.url).searchParams;
  const job = String(qp.get("job") || ""), n = Number(qp.get("nodo") || 0), lista = nodos(env);
  if (!JOB.test(job) || !Number.isInteger(n) || n < 0 || n >= lista.length) return json({ ok: false, error: "job" }, 400);
  try {
    const r = await f(lista[n] + "/status?id=" + encodeURIComponent(job), { headers: cabecerasNodo(env), signal: AbortSignal.timeout(15000) });
    const d = await r.json().catch(() => ({}));
    const tag = qp.get('tag'), video = qp.get('id');
    if (tag && /^(published|done)$/.test(String(d.state || '')) && d.assetId) {
      const esp = EM.especialidadDeTag(tag);
      if (!esp || !ID.test(video || '')) return json({ok:false,error:'tag o vídeo inválido'},400);
      try { await confirmarVideoConsejero(env, f, {fuente:{tipo:'youtube',url:'https://www.youtube.com/watch?v='+video},consejero:esp,stockId:d.assetId}); }
      catch(e) { return json({ok:false,state:'error',error:'etiquetado-pendiente',detail:e.message},409); }
    }
    // Ideas desde etiquetas (t1584u): al publicarse una pieza en el Stock, se mira si trae #idea y se le hace su plan (en segundo plano).
    if (typeof waitUntil === "function" && /^(published|done)$/.test(String(d.state || ""))) { try { waitUntil(escanearIdeas(env, f).catch(() => null)); } catch (_) {} }
    return json({ ok: d.ok !== false, state: String(d.state || (r.status === 404 ? "notfound" : "error")), size: Number(d.size) || 0, total: Number(d.total || d.totalSize || d.filesize) || 0, title: String(d.title || "").slice(0, 200),
      error: d.error ? String(d.error).slice(0, 200) : null, detail: String(d.detail || "").slice(0, 240), assetId: String(d.assetId || ""), nodo: n });
  } catch (e) { return json({ ok: false, state: "error", error: "nodo sin respuesta (" + ((e && e.message) || "error") + ")" }, 502); }
}
