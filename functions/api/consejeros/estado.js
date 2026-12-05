/**
 * /api/consejeros/estado — qué hace cada consejero: leyendas (Jobs, Woz, Lucas, Walt) y actuales (Musk, Huang, Murati, Lasseter) y su histórico, para
 * admira.live/consejeros. Solo lectura. Carlos, 5-dic-2026 12:42.
 *
 * GET → { ok, consejeros: [ { persona, nombre, rol, proyecto, ahora: {texto, estado, encargo, ts, fuente}|null (SOLO tarea declarada
 *          por el consejero hace < 30 min), ultimo: {texto, ts, fuente, encargo}|null, abiertos: {total, bloqueados, recientes[]},
 *          latido: {ts, modo, caducado}|null, historico: [ {encargo, etiqueta, ts, estado, titulo, dir, con, proyecto,
 *          evidencia: {image, titulo, ts}|null} ], con_proof } ], sin_bandeja, sin_detalle, hora }
 *
 * Fuentes (todas ya públicas o con la llave de panel del servidor, que nunca viaja al cliente):
 *  · bandeja pública de bot.yokup.com de cada consejero (lo que recibe) y de los 4 DeepAgents (lo que ellos le encargan),
 *  · latido propio de cada consejero (mcp.admira.live/consejeros/latido: consejero_latido) y su estado declarado
 *    (bot.yokup.com/api/presence?all=1: yokup_presencia) y el diario de misiones de hoy (misiones_hoy del mismo latido),
 *  · con la llave de panel, el detalle de los encargos recientes para leer sus capturas (proof of play).
 * PRIVADO como /api/deepagents/*: cookie de la puerta de una persona o agente, token de máquina o sesión Google; si no, 401.
 */
import { cabeceras, json } from "../../../chat-hilo-http.mjs";
import { BOT_INBOX } from "../../../chat-hilo-lib.mjs";
import { INBOX_PUBLICO } from "../../../consejo-comunicaciones-lib.mjs";
import { CONSEJEROS, DEEPAGENTS, ficha, idsParaDetalle, vistaProyecto } from "../../../consejeros-lib.mjs";
import { lector } from "../deepagents/registro.js";

const METODOS = "GET, OPTIONS";
export const LATIDO = "https://mcp.admira.live/consejeros/latido";
export const PRESENCIA = "https://bot.yokup.com/api/presence?all=1";
export const PROYECTO = "https://mcp.admira.live/consejeros/proyecto";

export function onRequestOptions({ request }) {
  return new Response(null, { status: 204, headers: cabeceras(request.headers.get("Origin") || "", METODOS) });
}

const leer = (f, url, headers = {}) => f(url, {
  headers: { accept: "application/json", "user-agent": "admira.live-consejeros", ...headers },
  signal: AbortSignal.timeout(7000),
}).then((r) => (r.ok ? r.json() : null)).catch(() => null);

export async function construir({ env, fetchImpl, ahoraS } = {}) {
  const f = fetchImpl || fetch;
  const ahora = ahoraS || Math.floor(Date.now() / 1000);
  const llave = String((env && env.ADMIRA_TELEGRAM_PANEL_KEY) || "").trim();
  const base = String(INBOX_PUBLICO || "https://bot.yokup.com/api/public/inbox");
  let sinBandeja = 0, sinDetalle = 0;
  const bandeja = (p) => leer(f, `${base}?persona=${encodeURIComponent(p)}`).then((d) => (d && Array.isArray(d.items) ? d.items : null));
  const [lat, pres, proy, ...tandas] = await Promise.all([
    leer(f, LATIDO),
    leer(f, PRESENCIA),
    leer(f, PROYECTO),
    ...CONSEJEROS.map((c) => bandeja(c.persona)),
    ...DEEPAGENTS.map((p) => bandeja(p)),
  ]);
  const propias = tandas.slice(0, CONSEJEROS.length);
  const deAgentes = {};
  DEEPAGENTS.forEach((p, i) => { const t = tandas[CONSEJEROS.length + i]; if (t) deAgentes[p] = t; });
  sinBandeja = tandas.filter((t) => !t).length;
  const latidos = (lat && lat.consejeros) || {};
  const misionesHoy = (lat && lat.misiones_hoy) || {};
  const presencias = pres && Array.isArray(pres.presence) ? pres.presence : [];

  // Detalle (capturas): históricos recientes, 2 recibidos, y el encargo declarado en latido, presencia o el diario de hoy.
  const detalle = {};
  if (llave) {
    const ids = [...new Set(CONSEJEROS.flatMap((c, i) => idsParaDetalle(c, propias[i] || [], deAgentes, undefined, latidos[c.persona], presencias, misionesHoy[c.persona] || [], ahora)))];
    await Promise.all(ids.map(async (id) => {
      const x = await leer(f, `${BOT_INBOX}/${id}`, { authorization: "Bearer " + llave });
      if (x && x.item) detalle[id] = x.item; else sinDetalle += 1;
    }));
  } else sinDetalle = -1; // sin llave de panel: no se pueden leer capturas

  const porProy = (proy && proy.consejeros) || {};
  const consejeros = CONSEJEROS.map((c, i) => {
    const f = ficha(c, propias[i] || [], deAgentes, latidos[c.persona] || null, detalle, ahora, presencias, misionesHoy[c.persona] || []);
    f.proyecto_principal = vistaProyecto(c, porProy[c.persona]);
    return f;
  });
  return { ok: sinBandeja < tandas.length, consejeros, sin_bandeja: sinBandeja, sin_detalle: sinDetalle, latido_ok: !!lat, presencia_ok: !!pres, proyecto_ok: !!proy, hora: new Date(ahora * 1000).toISOString() };
}

export async function onRequestGet({ request, env, fetchImpl }) {
  const origin = request.headers.get("Origin") || "";
  const f = fetchImpl || fetch;
  const quien = await lector(request, env, f);
  if (!quien) return json({ ok: false, error: "privado: entra en admira.live con tu cuenta" }, 401, origin, METODOS);
  const datos = await construir({ env, fetchImpl: f });
  return json(datos, 200, origin, METODOS);
}
