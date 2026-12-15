/**
 * GET /api/consumos/dia?dia=AAAA-MM-DD — consumo de tokens de un día de Madrid, total y por hora (#8270, 15-dic-2026),
 * para el «Diario del día» del Calendario de Win95. SOLO con sesión de admira.live (401 sin ella).
 * Misma fuente y cálculo que admira.live/consumos: el total es periodos (hoy en vivo; días pasados, libro diario) y las
 * horas, las series del pulso (consumos-horas-lib.mjs; días pasados, KV consumos:horas:v1). Sin correos ni cuentas.
 * → { ok, dia, tok|null, fuente, sinDato:[equipos], horas:[24]|null, sinDatoHoras:{HH:[equipos]}, sumaHoras }
 */
import { calcular } from "./velocidad.js";
import { sesionConsejero } from "../win95/ojos-remotos.js";
import { madrid, KEY_DIAS, corregirLibro } from "../../../consumos-velocidad-lib.mjs";
import { KEY_HORAS, respuestaDia } from "../../../consumos-horas-lib.mjs";

const cab = { "content-type": "application/json; charset=utf-8", "cache-control": "private, no-store" };
const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: cab });
const kv = (env) => (env && (env.CONSUMOS_KV || env.RECORTE_KV)) || null;
const leer = async (store, k) => { if (!store) return null; try { const s = await store.get(k); return s ? JSON.parse(s) : null; } catch (e) { return null; } };

export async function onRequestGet(ctx) {
  const { request, env } = ctx;
  const sesion = ctx.sesionImpl || sesionConsejero;
  if (!(await sesion(request, env, ctx.fetchImpl).catch(() => false))) return json({ ok: false, error: "Inicia sesión en admira.live" }, 401);
  const ahora = ctx.ahora || Date.now();
  const fecha = new URL(request.url).searchParams.get("dia") || "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha) || Number.isNaN(Date.parse(fecha + "T12:00:00Z"))) return json({ ok: false, error: "dia=AAAA-MM-DD" }, 400);
  const hoy = madrid(ahora).dia;
  if (fecha > hoy) return json(respuestaDia(fecha, null, null));
  if (fecha === hoy) {
    const r = await calcular({ env, fetchImpl: ctx.fetchImpl }).catch(() => null);
    const p = r && r.periodos && r.periodos.hoy && r.periodos.hoy.dias[0];
    return json(respuestaDia(fecha, p || null, r && r.horasHoy ? r.horasHoy : null));
  }
  const store = kv(env);
  const [libro, horas] = await Promise.all([leer(store, KEY_DIAS), leer(store, KEY_HORAS)]);
  const l = corregirLibro(libro);
  const dia = l && l[fecha] && Number.isFinite(l[fecha].tok) ? { dia: fecha, tok: l[fecha].tok, fuente: "libro diario", ...(Array.isArray(l[fecha].sinDato) && l[fecha].sinDato.length ? { sinDato: l[fecha].sinDato } : {}) } : null;
  return json(respuestaDia(fecha, dia, horas && horas[fecha]));
}
