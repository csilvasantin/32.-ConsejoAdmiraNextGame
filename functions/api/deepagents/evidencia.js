/**
 * /api/deepagents/evidencia — qué hace cada DeepAgent fijo (Trinity, Neo, Oráculo, Morfeo) y su última prueba
 * (proof of play) para la casilla de admira.live/deepagents. Solo lectura.
 *
 * GET → { ok, agentes: { Oraculo: { tarea: { encargo, etiqueta, estado, titulo, maquina, ts } | null,
 *                                   evidencia: { encargo, etiqueta, image, titulo, momento, ts } | null } }, hora }
 *
 * Fuente: bandeja pública de bot.yokup.com (encargos) y, con la llave de panel del servidor (nunca viaja al
 * cliente), el detalle de los encargos recientes para leer sus capturas. PRIVADO como /api/deepagents/registro:
 * cookie de la puerta de una persona o de un agente, token de máquina o sesión Google; si no, 401.
 */
import { cabeceras, json } from "../../../chat-hilo-http.mjs";
import { BOT_INBOX } from "../../../chat-hilo-lib.mjs";
import { INBOX_PUBLICO } from "../../../consejo-comunicaciones-lib.mjs";
import { PERSONAS, delAgente, elegirTarea, fichaDe } from "../../../deepagents-evidencia-lib.mjs";
import { lector } from "./registro.js";

const METODOS = "GET, OPTIONS";

export function onRequestOptions({ request }) {
  return new Response(null, { status: 204, headers: cabeceras(request.headers.get("Origin") || "", METODOS) });
}

const leer = (f, url, headers = {}) => f(url, {
  headers: { accept: "application/json", "user-agent": "admira.live-deepagents", ...headers },
  signal: AbortSignal.timeout(7000),
}).then((r) => (r.ok ? r.json() : null)).catch(() => null);

export async function construir({ env, fetchImpl, ahoraS } = {}) {
  const f = fetchImpl || fetch;
  const ahora = ahoraS || Math.floor(Date.now() / 1000);
  const llave = String((env && env.ADMIRA_TELEGRAM_PANEL_KEY) || "").trim();
  const base = String(INBOX_PUBLICO || "https://bot.yokup.com/api/public/inbox");
  let sinBandeja = 0, sinDetalle = 0;
  const agentes = {};
  await Promise.all(PERSONAS.map(async (p) => {
    const d = await leer(f, `${base}?persona=${encodeURIComponent(p)}`);
    if (!d || !Array.isArray(d.items)) { sinBandeja += 1; agentes[p] = { tarea: null, evidencia: null }; return; }
    const lista = delAgente(d.items, p);
    const tarea = elegirTarea(lista, ahora);
    // Detalle (texto entero y capturas) de la tarea y de los 4 más recientes: ≤ 5 subpeticiones por agente.
    const ids = [...new Set([tarea && Number(tarea.id), ...lista.slice(0, 4).map((it) => Number(it.id))].filter(Boolean))];
    const detallePorId = {};
    if (llave) {
      await Promise.all(ids.map(async (id) => {
        const x = await leer(f, `${BOT_INBOX}/${id}`, { authorization: "Bearer " + llave });
        if (x && x.item) detallePorId[id] = { ...(lista.find((it) => Number(it.id) === id) || {}), ...x.item };
        else sinDetalle += 1;
      }));
    } else sinDetalle += ids.length;
    agentes[p] = fichaDe(lista, detallePorId, ahora);
  }));
  return { ok: sinBandeja < PERSONAS.length, agentes, sin_bandeja: sinBandeja, sin_detalle: sinDetalle, hora: new Date(ahora * 1000).toISOString() };
}

export async function onRequestGet({ request, env, fetchImpl }) {
  const origin = request.headers.get("Origin") || "";
  const f = fetchImpl || fetch;
  const quien = await lector(request, env, f);
  if (!quien) return json({ ok: false, error: "privado: entra en admira.live con tu cuenta" }, 401, origin, METODOS);
  const datos = await construir({ env, fetchImpl: f });
  return json(datos, 200, origin, METODOS);
}
