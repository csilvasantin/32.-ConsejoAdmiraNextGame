/**
 * /api/win95/visitas — contador real de «Eres el visitante nº» de la home
 * http://www.admira.tv/ del Netscape de Vuelta al 95.
 * (Carlos #7729, 25-11-2026: dejó de ser decorativo — 427+1 por carga — y pasó
 * a KV win95:visitas:v1, POST una vez por sesión con cookie __Host-w95_visita.)
 * Carlos t706u, 02-12-2026: cambia #7729 de una vez por sesión a cada visita
 * a la home. Cada POST suma 1. GET no suma. La cookie de sesión ya no se usa
 * (si llega, se ignora). El total del KV no se resetea ni se reescribe a la baja.
 *   GET  → { ok, total }                       · no suma.
 *   POST → suma 1 → { ok, total, sumada: true }.
 * Solo con la cookie de la puerta (persona, agente o kiosco) o sesión de Google:
 * lo cuentan quienes de verdad entran en admira.live/windows95.
 */
import { verificar, leerCookie } from "../../_puerta.js";
import { emailGoogle } from "../../../chat-hilo-lib.mjs";
import { kv } from "../../../chat-hilo-http.mjs";

export const CLAVE = "win95:visitas:v1";
const CAB = { "content-type": "application/json; charset=utf-8", "cache-control": "private, no-store", "x-content-type-options": "nosniff", "x-robots-tag": "noindex, nofollow" };
const json = (d, status = 200, extra = {}) => new Response(JSON.stringify(d), { status, headers: { ...CAB, ...extra } });

async function autorizado(request, env, fetchImpl) {
  if (await verificar(env && env.PUERTA_FIRMA, leerCookie(request))) return true;
  return !!(await emailGoogle(request, env, fetchImpl || fetch));
}
async function total(almacen) { const n = Number(await almacen.get(CLAVE)); return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0; }

export async function onRequestGet({ request, env, fetchImpl }) {
  if (!(await autorizado(request, env, fetchImpl))) return json({ ok: false, error: "sesion" }, 401);
  const almacen = kv(env); if (!almacen) return json({ ok: false, error: "sin almacenamiento" }, 503);
  return json({ ok: true, total: await total(almacen) });
}

export async function onRequestPost({ request, env, fetchImpl }) {
  if (!(await autorizado(request, env, fetchImpl))) return json({ ok: false, error: "sesion" }, 401);
  const o = request.headers.get("Origin"); if (o && o !== new URL(request.url).origin) return json({ ok: false, error: "origen" }, 403);
  const almacen = kv(env); if (!almacen) return json({ ok: false, error: "sin almacenamiento" }, 503);
  const n = (await total(almacen)) + 1;
  await almacen.put(CLAVE, String(n));
  return json({ ok: true, total: n, sumada: true });
}
