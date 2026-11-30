/**
 * GET /api/win95/ver-agentes — vista de Ver «Ordenadores y agentes» (Carlos t1233u).
 * Combina la asignación de Herramientas con los encargos vivos (in_progress / ack).
 * Detrás del login (cookie de la puerta o sesión de Google), igual que /api/win95/asignacion.
 * Si hay llave de panel en el servidor, se pide el detalle de las misiones en curso (hora de
 * inicio y «Entrega pedida»); la llave nunca viaja al cliente. Solo lectura. Sin texto crudo.
 */
import { json, sesion } from "../../_lanzadera.js";
import { BOT_INBOX } from "../../../chat-hilo-lib.mjs";
import { INBOX_PUBLICO } from "../../../consejo-comunicaciones-lib.mjs";
import { contieneSecretoArq } from "../../../win95-arquitecto-lib.mjs";
import { AGENTES } from "../../../win95-asignacion-lib.mjs";
import { kvAsignacion, leerAsignacion } from "../../_win95-asignacion.js";
import { KEY_CONTROL, normalizarEstado, caducarPendientes } from "../../../win95-control-lib.mjs";
import { construirVista } from "../../../win95-ver-agentes-lib.mjs";
import { construir as construirFlota } from "./equipos.js";

const leer = (f, url, headers = {}) => f(url, {
  headers: { accept: "application/json", "user-agent": "admira.live-win95", ...headers },
  signal: AbortSignal.timeout(8000),
}).then((r) => (r.ok ? r.json() : null)).catch(() => null);

const itemsDe = (d) => (d && Array.isArray(d.items) ? d.items : (d && Array.isArray(d.encargos) ? d.encargos : null));

async function bandejasDe({ env, f }) {
  const bandejas = {};
  let fallos = 0;
  await Promise.all(AGENTES.map(async (a) => {
    const d = await leer(f, INBOX_PUBLICO + "?" + new URLSearchParams({ persona: a.persona }));
    const items = itemsDe(d);
    if (!items) { fallos += 1; bandejas[a.persona] = []; return; }
    bandejas[a.persona] = items;
  }));
  const avisos = [];
  if (fallos === AGENTES.length) avisos.push("La bandeja pública de encargos no ha respondido; no se muestran misiones en curso.");
  else if (fallos) avisos.push("Alguna bandeja de encargos no ha respondido; el resto está al día.");

  const llave = String((env && env.ADMIRA_TELEGRAM_PANEL_KEY) || "").trim();
  const pend = [];
  for (const items of Object.values(bandejas)) {
    for (const it of items || []) {
      const st = String(it.status || it.estado || "").toLowerCase().replace(/-/g, "_");
      if ((st === "in_progress" || st === "ack") && pend.length < 8) pend.push(it);
    }
  }
  let sinDetalle = 0;
  if (llave) {
    await Promise.all(pend.map(async (it) => {
      const id = Number(it.id || it.encargo);
      if (!id) { sinDetalle += 1; return; }
      const d = await leer(f, `${BOT_INBOX}/${id}`, { authorization: "Bearer " + llave });
      if (d && d.item) {
        const persona = String(it.target_persona || it.persona || "");
        const lista = bandejas[persona];
        if (!Array.isArray(lista)) return;
        const i = lista.findIndex((x) => Number(x.id || x.encargo) === id);
        if (i >= 0) lista[i] = { ...lista[i], ...d.item };
      } else sinDetalle += 1;
    }));
  }
  if (!llave && pend.length) avisos.push("Sin detalle de entrega ni hora de inicio: no hay llave de panel en el servidor.");
  else if (sinDetalle) avisos.push("Sin detalle de " + sinDetalle + (sinDetalle === 1 ? " misión" : " misiones") + " en curso.");
  return { bandejas, aviso: avisos.join(" ") };
}

export async function onRequestGet({ request, env, fetchImpl, ahora }) {
  const f = fetchImpl || fetch;
  const s = await sesion(request, env, f);
  if (!s.ok) return json({ ok: false, error: s.error }, s.status);
  if (!kvAsignacion(env)) return json({ ok: false, error: "asignación sin almacén" }, 503);
  const { bandejas, aviso } = await bandejasDe({ env, f });
  let latidos = {};
  try {
    const raw = await kvAsignacion(env).get(KEY_CONTROL);
    latidos = caducarPendientes(normalizarEstado(raw ? JSON.parse(raw) : null), ahora || Date.now()).latidos;
  } catch (e) { latidos = {}; }
  const cuando = ahora || Date.now();
  const flota = await construirFlota({ fetchImpl: f, ahoraMs: cuando });
  const avisoFlota = flota && flota.ok ? "" : "El latido de la flota no ha respondido; el estado en vivo puede faltar.";
  const cuerpo = construirVista({ asignacion: await leerAsignacion(env), bandejas, ahora: cuando, aviso: [aviso, avisoFlota].filter(Boolean).join(" "), latidos, flota });
  if (contieneSecretoArq(JSON.stringify(cuerpo))) return json({ ok: false, error: "respuesta retenida por precaución (posible secreto)" }, 200);
  return json(cuerpo);
}
