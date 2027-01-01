/**
 * /api/win95/contenidos-acciones — botón derecho de Contenidos (Carlos, 1-ene-2027 21:53).
 * POST { op:'transformar', id, formato, modo }  formato: 16:9 | 9:16 | 1:1 | 4:5 | 32:9
 *      modo: fondo | recorte
 * POST { op:'version', id }
 * GET  ?job=<id>
 * Solo superusuario. Sin sesión: 401. Idempotente por pieza + formato + modo.
 * Los trabajos quedan en RECORTE_KV. El procesador con ffmpeg y el cron de versión gráfica los terminan.
 */
import { json, sesion, mismoOrigen } from '../../_lanzadera.js';
import { verificar, leerCookie } from '../../_puerta.js';
import { leerSuperusers } from './protector-hashtags.js';

const FORMATOS = new Set(['16:9', '9:16', '1:1', '4:5', '32:9']);
const MODOS = new Set(['fondo', 'recorte']);
const ID_RE = /^[A-Za-z0-9_.:-]{3,120}$/;
const PRIVADO = { 'cache-control': 'private, no-store', 'x-robots-tag': 'noindex, nofollow, noarchive' };

function resp(o, status = 200) {
  const r = json(o, status);
  const h = new Headers(r.headers);
  for (const [k, v] of Object.entries(PRIVADO)) h.set(k, v);
  return new Response(r.body, { status: r.status, headers: h });
}
const kvDe = (env) => (env && (env.RECORTE_KV || env.CHAT_KV || env.CONSUMOS_KV)) || null;

async function esSuperusuario(request, env, f, s) {
  if (!s || !s.ok || (s.tipo !== 'persona' && s.tipo !== 'google')) return false;
  try {
    let email = '';
    if (s.tipo === 'persona') {
      const d = await verificar(env && env.PUERTA_FIRMA, leerCookie(request));
      if (d && d.t === 'persona' && typeof d.s === 'string') email = d.s;
    } else email = s.email || '';
    email = String(email).trim().toLowerCase();
    if (!email.includes('@')) return false;
    const lista = await leerSuperusers(env, f);
    return lista.includes(email);
  } catch (_) { return false; }
}

async function leer(store, key) {
  const raw = await store.get(key);
  if (!raw) return null;
  try { return JSON.parse(raw); } catch { return null; }
}

export async function onRequestGet({ request, env, sesionImpl }) {
  const s = await (sesionImpl || sesion)(request, env, fetch, { escritura: false });
  if (!s || !s.ok) return resp({ ok: false, error: 'inicia sesión en admira.live' }, (s && s.status) || 401);
  const store = kvDe(env);
  if (!store) return resp({ ok: false, error: 'sin almacén' }, 503);
  const job = new URL(request.url).searchParams.get('job') || '';
  if (!/^[A-Za-z0-9_.:-]{3,160}$/.test(job)) return resp({ ok: false, error: 'job' }, 400);
  const j = await leer(store, 'contenidos-acciones:job:' + job);
  if (!j) return resp({ ok: false, error: 'trabajo no encontrado' }, 404);
  return resp({ ok: true, ...j });
}

export async function onRequestPost({ request, env, sesionImpl, superImpl }) {
  const s = await (sesionImpl || sesion)(request, env, fetch, { escritura: true });
  if (!s || !s.ok) return resp({ ok: false, error: 'inicia sesión en admira.live' }, (s && s.status) || 401);
  if (!mismoOrigen(request)) return resp({ ok: false, error: 'origen' }, 403);
  const superOk = superImpl ? await superImpl(request, env, s) : await esSuperusuario(request, env, fetch, s);
  if (!superOk) return resp({ ok: false, error: 'solo un superusuario puede transformar contenidos' }, 403);
  const store = kvDe(env);
  if (!store) return resp({ ok: false, error: 'sin almacén' }, 503);
  let body;
  try { body = await request.json(); } catch { return resp({ ok: false, error: 'json' }, 400); }
  const id = String(body && body.id || '');
  if (!ID_RE.test(id)) return resp({ ok: false, error: 'pieza' }, 400);
  const op = String(body && body.op || '');
  if (op === 'transformar') {
    const formato = String(body.formato || '');
    const modo = String(body.modo || 'fondo');
    if (!FORMATOS.has(formato) || !MODOS.has(modo)) return resp({ ok: false, error: 'formato o modo' }, 400);
    const clave = id + ':' + formato + ':' + modo;
    const previa = await leer(store, 'contenidos-acciones:clave:' + clave);
    if (previa && previa.job) {
      const j = await leer(store, 'contenidos-acciones:job:' + previa.job);
      if (j && j.estado !== 'error') return resp({ ok: true, job: previa.job, estado: j.estado, reutilizado: true });
    }
    const job = 'fmt-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
    const doc = { job, op, pieza: id, formato, modo, estado: 'pendiente', creado: new Date().toISOString() };
    await store.put('contenidos-acciones:job:' + job, JSON.stringify(doc), { metadata: { estado: doc.estado, op: doc.op } });
    await store.put('contenidos-acciones:clave:' + clave, JSON.stringify({ job }));
    return resp({ ok: true, job, estado: 'pendiente' });
  }
  if (op === 'version') {
    const clave = 'contenidos-acciones:version:' + id;
    const previa = await leer(store, clave);
    if (previa && previa.job && previa.estado !== 'error' && previa.estado !== 'hecha') {
      return resp({ ok: true, job: previa.job, estado: previa.estado, reutilizado: true });
    }
    const job = 'ver-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
    const doc = { job, op, pieza: id, another: true, estado: 'pendiente', creado: new Date().toISOString() };
    await store.put('contenidos-acciones:job:' + job, JSON.stringify(doc), { metadata: { estado: doc.estado, op: doc.op } });
    await store.put(clave, JSON.stringify({ job, estado: 'pendiente' }));
    return resp({ ok: true, job, estado: 'pendiente' });
  }
  return resp({ ok: false, error: 'op' }, 400);
}
