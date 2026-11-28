/**
 * GET /api/win95/bandeja — carpetas del Correo Admira de admira.live/windows95 (Carlos, 26-11-2026
 * y t1465u, 28-11-2026). Entrada = finalizaciones; Salida = en curso; Enviados = todo lo mandado a
 * un DeepAgent, agrupado en subcarpetas (Neo, Trinity, Morfeo, Oráculo) para el seguimiento del día;
 * Eliminados = no acabadas. Solo lectura, detrás de la verja: cookie de la puerta o sesión de Google.
 * Fuente: bandeja pública de bot.yokup.com/api/public/inbox?persona=… . Si hay llave de panel en el
 * servidor, se pide el detalle (nota y capturas) de los encargos abiertos o cerrados; la llave nunca
 * viaja al cliente. Texto saneado: sin tokens, IPs, MACs, correos ni claves SSH. Nunca escribe nada.
 */
import { verificar, leerCookie } from "../../_puerta.js";
import { emailGoogle, BOT_INBOX } from "../../../chat-hilo-lib.mjs";
import { INBOX_PUBLICO } from "../../../consejo-comunicaciones-lib.mjs";
import { DEEPAGENTS_BANDEJA, construirBandeja, BANDEJA_FALLBACK, contieneSecreto } from "../../../win95-bandeja-lib.mjs";

const CABECERAS = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "private, no-store",
  "x-content-type-options": "nosniff",
  "x-robots-tag": "noindex, nofollow",
};
const json = (datos, status = 200) => new Response(JSON.stringify(datos), { status, headers: CABECERAS });

async function autorizado(request, env, f) {
  if (await verificar(env && env.PUERTA_FIRMA, leerCookie(request))) return true;
  return !!(await emailGoogle(request, env, f));
}

const leer = (f, url, headers = {}) => f(url, {
  headers: { accept: "application/json", "user-agent": "admira.live-win95", ...headers },
  signal: AbortSignal.timeout(8000),
}).then((r) => (r.ok ? r.json() : null)).catch(() => null);

const itemsDe = (d) => (d && Array.isArray(d.items) ? d.items : (d && Array.isArray(d.encargos) ? d.encargos : null));

const DETALLE_ESTADOS = new Set(["done", "blocked", "in_progress", "ack"]);

export async function construir({ env, fetchImpl, ahora } = {}) {
  const f = fetchImpl || fetch;
  const t = ahora || Date.now();
  const bandejas = {};
  let fallos = 0;
  await Promise.all(DEEPAGENTS_BANDEJA.map(async (a) => {
    const d = await leer(f, INBOX_PUBLICO + "?" + new URLSearchParams({ persona: a.persona }));
    const items = itemsDe(d);
    if (!items) { fallos += 1; bandejas[a.persona] = []; return; }
    bandejas[a.persona] = items;
  }));
  const avisos = [];
  if (fallos === DEEPAGENTS_BANDEJA.length) {
    avisos.push("La bandeja pública de encargos no ha respondido; se muestra la instantánea de hoy.");
    return { ...BANDEJA_FALLBACK, generado: t, aviso: avisos.join(" ") };
  }
  if (fallos) avisos.push("Alguna bandeja de encargos no ha respondido; el resto está al día.");

  const llave = String((env && env.ADMIRA_TELEGRAM_PANEL_KEY) || "").trim();
  let sinDetalle = 0;
  const pend = [];
  for (const items of Object.values(bandejas)) {
    for (const it of items || []) {
      const st = String(it.status || it.estado || "");
      if (DETALLE_ESTADOS.has(st) && pend.length < 32) pend.push(it);
    }
  }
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
  } else if (pend.length) sinDetalle = pend.length;
  if (sinDetalle) avisos.push("Sin detalle de " + sinDetalle + (sinDetalle === 1 ? " misión" : " misiones") + " (resultado y capturas pendientes de leer).");

  return construirBandeja({ bandejas, ahora: t, aviso: avisos.join(" ") });
}

export async function onRequestGet({ request, env, fetchImpl }) {
  const f = fetchImpl || fetch;
  if (!(await autorizado(request, env, f))) return json({ ok: false, error: "sesion" }, 401);
  const cuerpo = await construir({ env, fetchImpl: f });
  const s = JSON.stringify(cuerpo);
  if (contieneSecreto(s)) {
    return json({ ok: true, generado: Date.now(), aviso: "La respuesta se ha retenido por precaución (posible secreto).", fuente: "admira.live", emails: BANDEJA_FALLBACK.emails });
  }
  return json(cuerpo);
}
