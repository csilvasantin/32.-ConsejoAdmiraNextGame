/**
 * GET /api/win95/sin-publicar — PRs abiertos, ramas sin PR y encargos
 * terminados cuyo commit no está en el sello vivo. Solo lectura.
 * Detrás de la verja: cookie de la puerta o sesión de Google.
 * Usa GITHUB_TOKEN si está (nunca se devuelve). Sin IPs ni secretos en la respuesta.
 */
import { verificar, leerCookie } from "../../_puerta.js";
import { emailGoogle } from "../../../chat-hilo-lib.mjs";
import { INBOX_PUBLICO } from "../../../consejo-comunicaciones-lib.mjs";
import { auditarSinPublicar, sanearTexto } from "../../../publicar-guardia-lib.mjs";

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

function githubFetchDe(env, f) {
  const token = env && env.GITHUB_TOKEN;
  return (url) => f(url, {
    headers: {
      accept: "application/vnd.github+json",
      "user-agent": "admira.live-win95-guardia",
      ...(token ? { authorization: "Bearer " + token } : {}),
    },
    signal: AbortSignal.timeout(12000),
  });
}

function inboxFetchDe(env, f) {
  const key = env && env.ADMIRA_TELEGRAM_PANEL_KEY;
  const basePublico = INBOX_PUBLICO || "https://bot.yokup.com/api/public/inbox";
  return async (persona) => {
    const q = new URLSearchParams({ persona: String(persona || ""), include: "all" });
    if (key) {
      const r = await f("https://bot.yokup.com/api/bot-inbox?" + q, {
        headers: { accept: "application/json", authorization: "Bearer " + key, "user-agent": "admira.live-win95-guardia" },
        signal: AbortSignal.timeout(8000),
      }).catch(() => null);
      if (r && r.ok) return r.json();
    }
    const r = await f(basePublico + "?" + new URLSearchParams({ persona: String(persona || "") }), {
      headers: { accept: "application/json", "user-agent": "admira.live-win95-guardia" },
      signal: AbortSignal.timeout(8000),
    }).catch(() => null);
    return r && r.ok ? r.json() : { items: [] };
  };
}

export async function onRequestGet({ request, env, fetchImpl }) {
  const f = fetchImpl || fetch;
  if (!(await autorizado(request, env, f))) return json({ ok: false, error: "sesion" }, 401);
  const datos = await auditarSinPublicar({
    githubFetch: githubFetchDe(env, f),
    versionFetch: f,
    inboxFetch: inboxFetchDe(env, f),
    now: Date.now(),
  });
  const s = JSON.stringify(datos);
  if (/(?:ghp_|gho_|github_pat_|sk-|Bearer [A-Za-z0-9._-]{8,}|ssh-ed25519|BEGIN [A-Z ]*PRIVATE|192\.168\.|10\.\d+\.\d+\.\d+|100\.\d+\.\d+\.\d+)/.test(s)) {
    return json({ ok: true, sello: datos.sello || "", git: datos.git || "", generado: Date.now(), aviso: "La respuesta se ha retenido por precaución (posible secreto).", conteo: { total: 0, prs: 0, ramas: 0, encargos: 0, listos: 0 }, items: [] });
  }
  return json({ ...datos, aviso: sanearTexto(datos.aviso || "", 300) });
}
