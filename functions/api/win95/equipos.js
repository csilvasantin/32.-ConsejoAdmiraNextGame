/**
 * GET /api/win95/equipos — equipos de AdmiraNeXT en línea / fuera de línea y agentes que corren en cada uno,
 * para el grupo «Fuera de línea x/y» del ICQGram de admira.live/win95 (Carlos t1421u).
 * Solo lectura y sin secretos: junta dos fuentes públicas ya usadas por /control — los latidos de
 * bot.yokup.com/api/presence y el registro de la flota fleet.yokup.com/machines (solo id, nombre y lastSeen).
 * Devuelve nombres, estados y horas: ni IPs, ni FQDN, ni textos de foco. Regla en win95-equipos-lib.mjs.
 */
import { equipos } from "../../../win95-equipos-lib.mjs";

const PRESENCIA = "https://bot.yokup.com/api/presence";
const REGISTRO = "https://fleet.yokup.com/machines";
const CAB = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "public, max-age=15",
  "x-content-type-options": "nosniff",
  "x-robots-tag": "noindex, nofollow",
};
const leer = (f, url) => f(url, { headers: { accept: "application/json", "user-agent": "admira.live-win95" }, signal: AbortSignal.timeout(8000) })
  .then((r) => (r.ok ? r.json() : null)).catch(() => null);

export async function construir({ fetchImpl, ahoraMs, presencia, registro } = {}) {
  const f = fetchImpl || fetch;
  const [p, r] = await Promise.all([
    presencia !== undefined ? Promise.resolve(presencia) : leer(f, PRESENCIA),
    registro !== undefined ? Promise.resolve(registro) : leer(f, REGISTRO),
  ]);
  const presenciaOk = !!(p && Array.isArray(p.presence)), registroOk = !!(r && Array.isArray(r.machines));
  return equipos({
    presence: presenciaOk ? p.presence : [], registro: registroOk ? r.machines : [],
    ahoraS: Math.floor((ahoraMs || Date.now()) / 1000), presenciaOk, registroOk,
  });
}

export async function onRequestGet() {
  return new Response(JSON.stringify(await construir()), { status: 200, headers: CAB });
}
