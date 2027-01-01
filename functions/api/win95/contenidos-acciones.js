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
import { central, centralDisponible } from '../../../win95-contenidos-central.mjs';
import { _reiniciarCache } from './contenidos.js';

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

const refrescados = new Set();
const nuevoId = (prefijo) => prefijo + '-' + Date.now().toString(36) + '-' + [...crypto.getRandomValues(new Uint8Array(4))].map(b => b.toString(16).padStart(2, '0')).join('');

async function legado(store, key) {
  try { return await leer(store, key); } catch { return null; }
}

export async function onRequestGet({ request, env, sesionImpl, superImpl }) {
  const s = await (sesionImpl || sesion)(request, env, fetch, { escritura: false });
  if (!s || !s.ok) return resp({ ok: false, error: 'inicia sesión en admira.live' }, (s && s.status) || 401);
  const store = kvDe(env);
  if (!store) return resp({ ok: false, error: 'sin almacén' }, 503);
  const u = new URL(request.url);
  if (centralDisponible(env) || u.searchParams.has('lista')) {
    const superOk = superImpl ? await superImpl(request, env, s) : await esSuperusuario(request, env, fetch, s);
    if (!superOk) return resp({ ok: false, error: 'solo un superusuario puede consultar estos trabajos' }, 403);
  }
  if (u.searchParams.has('lista')) {
    if (!centralDisponible(env)) return resp({ ok: true, trabajos: [] });
    const d = await central(env, { accion: 'lista' });
    if (!d.ok) return resp({ ok: false, error: d.error || 'no se pudieron leer los trabajos' }, 503);
    return resp({ ok: true, trabajos: d.trabajos || [] });
  }
  const job = u.searchParams.get('job') || '';
  if (!/^[A-Za-z0-9_.:-]{3,160}$/.test(job)) return resp({ ok: false, error: 'job' }, 400);

  let d = null;
  if (centralDisponible(env)) {
    d = await central(env, { accion: 'leer', job });
    if (d.ok && d.trabajo) {
      if (d.trabajo.estado === 'hecha' && !refrescados.has(job + ':' + d.trabajo.intento)) { refrescados.add(job + ':' + d.trabajo.intento); if (refrescados.size > 500) refrescados.clear(); _reiniciarCache(); }
      return resp({ ok: true, ...d.trabajo, central: true });
    }
  }
  const j = await leer(store, 'contenidos-acciones:job:' + job);
  if (j && j.estado === 'delegada') {
    return resp({ ok: false, error: 'no se pudo consultar el trabajo; vuelve a intentarlo' }, 503);
  }
  if (j && centralDisponible(env) && j.op === 'version') {
    const ref = await legado(store, 'contenidos-acciones:version:' + j.pieza);
    if (ref?.delegadaA) {
      const next = await central(env, { accion: 'leer', job: ref.delegadaA });
      if (next.ok && next.trabajo) return resp({ ok: true, ...next.trabajo, central: true });
    }
  }
  if (j) return resp({ ok: true, ...j });
  if (d && d._status !== 404) return resp({ ok: false, error: d.error || 'servicio no disponible' }, 503);
  return resp({ ok: false, error: 'trabajo no encontrado' }, 404);
}

async function encargar(env, store, doc, legacyKey, legacyValue) {
  if (centralDisponible(env)) {
    let d = await central(env, { accion: 'crear', trabajo: doc });
    if (!d.ok && (d._status === 503 || d._status >= 500)) d = await central(env, { accion: 'crear', trabajo: doc });
    if (d.ok && d.trabajo) {
      return resp({ ok: true, job: d.trabajo.job, estado: d.trabajo.estado, reutilizado: Boolean(d.reutilizado), inicioInmediato: Boolean(d.inicioInmediato), central: true });
    }
    if (doc.op === 'animacion') return resp({ ok: false, error: d.error || 'no se pudo iniciar la animación' }, 503);
  } else if (doc.op === 'animacion') {
    return resp({ ok: false, error: 'el servicio de animaciones no está configurado' }, 503);
  }
  await store.put('contenidos-acciones:job:' + doc.job, JSON.stringify(doc), { metadata: { estado: doc.estado, op: doc.op } });
  await store.put(legacyKey, JSON.stringify(legacyValue));
  return resp({ ok: true, job: doc.job, estado: 'pendiente', central: false });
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
  if (body && body.op === 'reintentar') {
    const job = String(body.job || '');
    if (!/^(fmt|ver|ani)-[A-Za-z0-9_-]{3,120}$/.test(job)) return resp({ ok: false, error: 'job' }, 400);
    if (centralDisponible(env)) {
      const actual = await central(env, { accion: 'leer', job });
      if (actual.ok) {
        const d = await central(env, { accion: 'reintentar', job });
        if (!d.ok) return resp({ ok: false, error: d.error || 'no se pudo reintentar' }, d._status >= 400 ? d._status : 503);
        return resp({ ok: true, job: d.trabajo.job, estado: d.trabajo.estado, central: true });
      }
      if (actual._status !== 404) return resp({ ok: false, error: actual.error || 'servicio no disponible' }, 503);
    }
    const old = await leer(store, 'contenidos-acciones:job:' + job);
    if (!old) return resp({ ok: false, error: 'trabajo no encontrado' }, 404);
    if (old.estado !== 'error' && old.estado !== 'pendiente') return resp({ ok: true, job, estado: old.estado, reutilizado: true });
    const prefix = old.op === 'transformar' ? 'fmt' : old.op === 'animacion' ? 'ani' : 'ver';
    const doc = { job: nuevoId(prefix), op: old.op, pieza: old.pieza, estado: 'pendiente', creado: new Date().toISOString() };
    if (old.op === 'transformar') Object.assign(doc, { formato: old.formato, modo: old.modo });
    else doc.another = true;
    const key = old.op === 'transformar' ? 'contenidos-acciones:clave:' + old.pieza + ':' + old.formato + ':' + old.modo : 'contenidos-acciones:version:' + old.pieza;
    const r = await encargar(env, store, doc, key, old.op === 'transformar' ? { job: doc.job } : { job: doc.job, estado: 'pendiente' });
    if (r.ok && old.op === 'version' && old.estado === 'pendiente' && centralDisponible(env)) {
      const prev = await legado(store, key);
      const creado = await r.clone().json().catch(() => ({}));
      if (prev?.job === job) await store.put(key, JSON.stringify({ ...prev, estado: 'delegada', delegadaA: creado.job || doc.job }));
    }
    if (r.ok && old.estado === 'pendiente' && centralDisponible(env)) {
      await store.put('contenidos-acciones:job:' + job, JSON.stringify({ ...old, estado: 'error', error: 'sustituido por un reintento' }), { metadata: { estado: 'error', op: old.op } });
    }
    return r;
  }

  const id = String(body && body.id || '');
  if (!ID_RE.test(id)) return resp({ ok: false, error: 'pieza' }, 400);
  const op = String(body && body.op || '');
  if (op === 'transformar') {
    const formato = String(body.formato || '');
    const modo = String(body.modo || 'fondo');
    if (!FORMATOS.has(formato) || !MODOS.has(modo)) return resp({ ok: false, error: 'formato o modo' }, 400);
    const key = 'contenidos-acciones:clave:' + id + ':' + formato + ':' + modo;
    const previa = await leer(store, key);
    if (previa && previa.job) {
      const j = await leer(store, 'contenidos-acciones:job:' + previa.job);
      if (j && j.estado !== 'error') return resp({ ok: true, job: previa.job, estado: j.estado, reutilizado: true });
    }
    const job = nuevoId('fmt');
    const doc = { job, op, pieza: id, formato, modo, estado: 'pendiente', creado: new Date().toISOString() };
    return encargar(env, store, doc, key, { job });
  }
  if (op === 'version') {
    const key = 'contenidos-acciones:version:' + id;
    const previa = await leer(store, key);
    if (previa && previa.job && previa.estado !== 'error' && previa.estado !== 'hecha' && previa.estado !== 'delegada') {
      if (!centralDisponible(env)) return resp({ ok: true, job: previa.job, estado: previa.estado, reutilizado: true });
      const old = await leer(store, 'contenidos-acciones:job:' + previa.job);
      const doc = { job: previa.job, op, pieza: id, another: true, estado: 'pendiente', creado: old?.creado || new Date().toISOString() };
      const d = await central(env, { accion: 'crear', trabajo: doc });
      if (d.ok && d.trabajo) {
        await store.put(key, JSON.stringify({ ...previa, estado: 'delegada', delegadaA: d.trabajo.job }));
        return resp({ ok: true, job: d.trabajo.job, estado: d.trabajo.estado, reutilizado: true, inicioInmediato: true, central: true });
      }
      return resp({ ok: true, job: previa.job, estado: previa.estado, reutilizado: true });
    }
    const job = nuevoId('ver');
    const doc = { job, op, pieza: id, another: true, estado: 'pendiente', creado: new Date().toISOString() };
    return encargar(env, store, doc, key, { job, estado: 'pendiente' });
  }
  if (op === 'animacion') {
    const job = nuevoId('ani');
    const doc = { job, op, pieza: id, estado: 'pendiente', creado: new Date().toISOString() };
    return encargar(env, store, doc, '', null);
  }
  return resp({ ok: false, error: 'op' }, 400);
}
