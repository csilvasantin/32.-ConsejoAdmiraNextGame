/**
 * /api/win95/contenidos — Inicio → Documentos → Contenidos (Carlos, 1-ene-2027 21:25, pt1459u).
 *
 *   GET (sesión de la puerta o de Google, igual que el resto de API de Win95)
 *     → { ok, generado, total, porClase, meses: [ { mes, etiqueta, total, dias: [ { dia, etiqueta, total, elementos } ] } ] }
 *   GET ?dia=AAAA-MM-DD → solo los elementos de ese día.
 *
 * Fuentes automáticas (sin mantenimiento manual): el índice del Stock de admira.studio y las ideas de los consejeros
 * (KV ideas-consejeros:v1: versiones gráficas y vídeo realista). La regla de inclusión está documentada en
 * win95-contenidos-lib.mjs. Nunca público: sin sesión responde 401. Respuestas privadas, no-store y noindex.
 * Sin secretos, IPs ni direcciones internas en la respuesta.
 */
import { json, sesion as sesionReal } from '../../_lanzadera.js';
import { KV_IDEAS, normalizarDocIdeas, todasLasIdeas } from '../../../ideas-consejeros-lib.mjs';
import { construirCatalogo, vistaContenidos } from '../../../win95-contenidos-lib.mjs';

export const STOCK_INDEX = 'https://stock.admira.store/stock/index.json';
export const CACHE_MS = 5 * 60 * 1000;
const kvDe = (env) => (env && (env.RECORTE_KV || env.CHAT_KV || env.CONSUMOS_KV)) || null;
const memoria = { at: 0, catalogo: null, pendiente: null };

const PRIVADO = { 'cache-control': 'private, no-store', 'x-robots-tag': 'noindex, nofollow, noarchive', 'x-content-type-options': 'nosniff' };
function resp(o, status = 200) {
  const r = json(o, status);
  const h = new Headers(r.headers);
  for (const [k, v] of Object.entries(PRIVADO)) h.set(k, v);
  return new Response(r.body, { status: r.status, headers: h });
}

async function leerStock(f) {
  const r = await f(STOCK_INDEX, { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error('stock ' + r.status);
  const d = await r.json();
  return Array.isArray(d) ? d : (Array.isArray(d && d.items) ? d.items : []);
}

async function leerIdeas(env) {
  const store = kvDe(env);
  if (!store) return [];
  try {
    const raw = await store.get(KV_IDEAS);
    const doc = normalizarDocIdeas(raw);
    return todasLasIdeas(doc);
  } catch (e) { return []; }
}

export async function catalogo(env, f, ahora, stockImpl) {
  const t = ahora || Date.now();
  if (memoria.catalogo && t - memoria.at < CACHE_MS) return memoria.catalogo;
  if (memoria.pendiente) return memoria.pendiente;
  memoria.pendiente = (async () => {
    try {
      const [stock, ideas] = await Promise.all([(stockImpl || leerStock)(f), leerIdeas(env)]);
      const c = construirCatalogo(stock, ideas);
      memoria.catalogo = { ...c, generado: t, stock: stock.length, ideas: ideas.length };
      memoria.at = t;
      return memoria.catalogo;
    } catch (e) {
      if (memoria.catalogo) return memoria.catalogo; // si Stock falla, se sirve la última lectura buena
      throw e;
    } finally { memoria.pendiente = null; }
  })();
  return memoria.pendiente;
}

export function _reiniciarCache() { memoria.at = 0; memoria.catalogo = null; memoria.pendiente = null; }

export async function onRequestGet({ request, env, fetchImpl, sesionImpl, ahora, stockImpl }) {
  const s = await (sesionImpl || sesionReal)(request, env, fetchImpl || fetch, { escritura: false });
  if (!s || !s.ok) return resp({ ok: false, error: 'inicia sesión en admira.live' }, (s && s.status) || 401);
  if (new URL(request.url).searchParams.get('actualizar') === '1' && Date.now() - memoria.at > 3000) memoria.at = 0;
  let c;
  try { c = await catalogo(env || {}, fetchImpl || fetch, ahora, stockImpl); }
  catch (e) { return resp({ ok: false, error: 'no se ha podido leer el Stock ahora' }, 503); }
  // La vista se calcula en cada respuesta, después de la caché: a medianoche de Madrid cambia sola.
  const v = vistaContenidos(c, ahora || Date.now());
  const dia = new URL(request.url).searchParams.get('dia');
  if (dia) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dia)) return resp({ ok: false, error: 'dia' }, 400);
    if (dia === v.hoy.dia) return resp({ ok: true, dia, elementos: v.hoy.elementos });
    const mes = v.meses.find((m) => m.mes === dia.slice(0, 7));
    const d = mes && mes.dias.find((x) => x.dia === dia);
    return resp({ ok: true, dia, elementos: d ? d.elementos : [] });
  }
  return resp({ ok: true, ...v });
}
