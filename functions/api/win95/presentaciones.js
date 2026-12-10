/**
 * /api/win95/presentaciones — Inicio → Configuración → «Modo presentaciones…» (Carlos, 10-dic-2026, t1567u).
 *   GET  (sesión)                         → resumen de la última orden para el diálogo de Win95.
 *   GET  ?maquina=MacBookAirRosa (sesión) → la orden viva para el vigilante del portátil (cookie de kiosco, solo lectura).
 *   POST {accion:"lanzar"}  (sesión de persona o Google, mismo origen) → encola la orden.
 *   POST {accion:"acuse", orden, ok, pantallas, nota} (sesión, incluida la de kiosco) → el portátil confirma.
 * El navegador solo encola; quien abre Chrome es el propio MacBookAirRosa. Sin secretos ni direcciones en respuestas.
 */
import { json, sesion as sesionReal, mismoOrigen } from '../../_lanzadera.js';
import { kvAsignacion } from '../../_win95-asignacion.js';
import { KV_KEY, estadoVacio, normalizarEstado, encolar, ordenPara, anotarAcuse, resumen } from '../../../win95-modo-presentaciones-lib.mjs';

async function leer(env) {
  const store = kvAsignacion(env);
  if (!store) return { store: null, estado: estadoVacio() };
  try {
    const raw = await store.get(KV_KEY);
    return { store, estado: normalizarEstado(raw ? JSON.parse(raw) : null) };
  } catch (e) { return { store, estado: estadoVacio() }; }
}

export async function onRequestGet({ request, env, fetchImpl, sesionImpl, ahora }) {
  const s = await (sesionImpl || sesionReal)(request, env, fetchImpl || fetch, { escritura: false });
  if (!s.ok) return json({ ok: false, error: 'inicia sesión en admira.live' }, s.status || 401);
  const t = ahora || Date.now();
  const { store, estado } = await leer(env);
  const maquina = new URL(request.url).searchParams.get('maquina');
  if (maquina) {
    if (!/^[A-Za-z0-9 ._-]{2,40}$/.test(maquina)) return json({ ok: false, error: 'maquina' }, 400);
    return json({ ok: true, maquina, orden: ordenPara(estado, maquina, t) });
  }
  return json({ ok: true, almacen: store ? 'kv' : 'ninguno', ...resumen(estado, t) });
}

export async function onRequestPost({ request, env, fetchImpl, sesionImpl, ahora }) {
  let body;
  try { body = JSON.parse((await request.text()) || '{}'); } catch (e) { return json({ ok: false, error: 'json inválido' }, 400); }
  const accion = String((body && body.accion) || '');
  const t = ahora || Date.now();
  if (accion === 'lanzar') {
    if (!mismoOrigen(request)) return json({ ok: false, error: 'origen' }, 403);
    const s = await (sesionImpl || sesionReal)(request, env, fetchImpl || fetch, { escritura: true });
    if (!s.ok) return json({ ok: false, error: s.status === 403 ? 'esta sesión no puede lanzar demos' : 'inicia sesión en admira.live' }, s.status || 401);
    const { store, estado } = await leer(env);
    if (!store) return json({ ok: false, error: 'sin almacén' }, 503);
    const r = encolar(estado, { quien: s.tipo, ahora: t });
    await store.put(KV_KEY, JSON.stringify(r.estado));
    return json({ ok: true, ...resumen(r.estado, t) });
  }
  if (accion === 'acuse') {
    const s = await (sesionImpl || sesionReal)(request, env, fetchImpl || fetch, { escritura: false });
    if (!s.ok) return json({ ok: false, error: 'sesion' }, s.status || 401);
    const { store, estado } = await leer(env);
    if (!store) return json({ ok: false, error: 'sin almacén' }, 503);
    const r = anotarAcuse(estado, body, t);
    if (r.error) return json({ ok: false, error: r.error }, 409);
    await store.put(KV_KEY, JSON.stringify(r.estado));
    return json({ ok: true, ...resumen(r.estado, t) });
  }
  return json({ ok: false, error: 'accion: lanzar | acuse' }, 400);
}
