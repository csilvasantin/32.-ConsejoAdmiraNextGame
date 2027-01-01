/**
 * Cola privada del procesador permanente de formatos de Contenidos (Mac Studio, 1-ene-2027).
 * Solo máquinas con X-Council-Token. GET devuelve transformaciones pendientes o interrumpidas.
 * POST actualiza el estado de una transformación.
 */
import { autorizado } from '../consumos/lecturas.js';
import { central, centralDisponible } from '../../../win95-contenidos-central.mjs';

const PREFIJO = 'contenidos-acciones:job:';
const ID = /^[A-Za-z0-9_.:-]{3,160}$/;
const legados = new Set();

function resp(o, status = 200) {
  return new Response(JSON.stringify(o), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'private, no-store',
      'x-robots-tag': 'noindex, nofollow, noarchive',
      'x-content-type-options': 'nosniff',
    },
  });
}
const kvDe = (env) => (env && (env.RECORTE_KV || env.CHAT_KV || env.CONSUMOS_KV)) || null;
async function leer(store, key) {
  const raw = await store.get(key, { cacheTtl: 30 });
  if (!raw) return null;
  try { return JSON.parse(raw); } catch { return null; }
}
function acceso(request, env) {
  if (autorizado(request, env) !== true) return resp({ ok: false, error: 'no autorizado' }, 401);
  if (!kvDe(env)) return resp({ ok: false, error: 'sin almacén' }, 503);
  return null;
}
const minimo = (j) => ({
  job: j.job, op: j.op, pieza: j.pieza, formato: j.formato, modo: j.modo,
  estado: j.estado, creado: j.creado || null, procesador: j.procesador || null,
});

export async function onRequestGet({ request, env }) {
  const no = acceso(request, env); if (no) return no;
  const store = kvDe(env);
  const procesador = new URL(request.url).searchParams.get('procesador') || 'MacStudio';
  const clip = new URL(request.url).searchParams.get('clip');
  if (clip) {
    if (!ID.test(clip) || !/^[A-Za-z0-9_-]{1,40}$/.test(procesador)) return resp({ ok: false, error: 'trabajo' }, 400);
    const d = await central(env, null, { job: clip, procesador, bytes: new Uint8Array(), descargar: true });
    if (!d.ok || !d._respuesta) return resp({ ok: false, error: d.error || 'clip no disponible' }, d._status || 503);
    return new Response(d._respuesta.body, { headers: { 'content-type': 'video/mp4', 'cache-control': 'private, no-store', 'x-robots-tag': 'noindex, nofollow' } });
  }
  const jobs = [];
  const centrales = new Set();
  if (centralDisponible(env)) {
    const d = await central(env, { accion: 'mac', procesador });
    if (d.ok) {
      for (const j of d.trabajos || []) { jobs.push(j); centrales.add(j.job); }
    } else {
      console.warn('[contenidos-procesador] servicio central no disponible');
    }
  }
  let cursor;
  do {
    const page = await store.list({ prefix: PREFIJO, cursor });
    for (const k of page.keys || []) {
      const m = k.metadata;
      if (m) {
        if (m.op !== 'transformar') continue;
        if (m.estado !== 'pendiente' && m.estado !== 'procesando') continue;
      } else if (legados.has(k.name)) continue;
      const j = await leer(store, k.name);
      if (!j || centrales.has(j.job)) continue;
      if (!m && (j.op !== 'transformar' || j.estado === 'hecha' || j.estado === 'error')) {
        if (legados.size > 5000) legados.clear();
        legados.add(k.name);
      }
      if (j.op !== 'transformar') continue;
      if (j.estado === 'pendiente' || (j.estado === 'procesando' && j.procesador === procesador)) jobs.push(minimo(j));
    }
    cursor = page.list_complete === false ? page.cursor : undefined;
  } while (cursor);
  jobs.sort((a, b) => String(a.creado || '').localeCompare(String(b.creado || '')));
  return resp({ ok: true, trabajos: jobs });
}

export async function onRequestPost({ request, env }) {
  const no = acceso(request, env); if (no) return no;
  const store = kvDe(env);
  const u = new URL(request.url);
  if (u.searchParams.has('archivo')) {
    const id = u.searchParams.get('archivo') || '';
    const procesador = u.searchParams.get('procesador') || '';
    if (!ID.test(id) || !/^[A-Za-z0-9_-]{1,40}$/.test(procesador)) return resp({ ok: false, error: 'trabajo' }, 400);
    const max = 20 * 1024 * 1024;
    if (Number(request.headers.get('content-length') || 0) > max) return resp({ ok: false, error: 'tamaño' }, 413);
    const bytes = new Uint8Array(await request.arrayBuffer());
    if (bytes.length > max) return resp({ ok: false, error: 'tamaño' }, 413);
    const d = await central(env, null, { job: id, procesador, bytes });
    const { _status, status, ...out } = d;
    return resp(out, _status || 500);
  }
  let b;
  try { b = await request.json(); } catch { return resp({ ok: false, error: 'json' }, 400); }
  const id = String(b && b.job || '');
  if (!ID.test(id)) return resp({ ok: false, error: 'job' }, 400);
  const procesador = String(b.procesador || '');
  if (!/^[A-Za-z0-9_-]{1,40}$/.test(procesador)) return resp({ ok: false, error: 'procesador' }, 400);
  const key = PREFIJO + id;
  if (centralDisponible(env)) {
    const d = await central(env, {
      accion: 'mac-informe', job: id, procesador, estado: String(b.estado || ''),
      reclamar: b.central ? Boolean(b.reclamar) : true,
      paso: b.paso, progreso: b.progreso, estiloNombre: b.estiloNombre,
      error: b.error, resultado: b.resultado, num: b.num, ancho: b.ancho, alto: b.alto, elemento: b.elemento,
    });
    if (d._status !== 404) {
      const { _status, status, ...out } = d;
      return resp(out, _status || 500);
    }
    if (b.central) return resp({ ok: false, error: 'trabajo no encontrado' }, 404);
  }
  const j = await leer(store, key);
  if (!j || j.op !== 'transformar') return resp({ ok: false, error: 'trabajo no encontrado' }, 404);

  const estado = String(b.estado || '');
  let next;
  if (estado === 'procesando') {
    if (j.estado !== 'pendiente' && !(j.estado === 'procesando' && j.procesador === procesador))
      return resp({ ok: false, error: 'trabajo no disponible', estado: j.estado }, 409);
    next = { ...j, estado, procesador, iniciado: j.iniciado || new Date().toISOString() };
  } else if (estado === 'hecha' || estado === 'error') {
    if (j.estado === 'hecha') return resp({ ok: true, estado: j.estado });
    if (j.estado !== 'procesando' || j.procesador !== procesador)
      return resp({ ok: false, error: 'trabajo no asignado a este procesador', estado: j.estado }, 409);
    next = { ...j, estado, terminado: new Date().toISOString() };
    if (estado === 'error') {
      next.error = String(b.error || 'error').slice(0, 300);
    } else {
      const resultado = String(b.resultado || '');
      if (!ID.test(resultado)) return resp({ ok: false, error: 'resultado' }, 400);
      Object.assign(next, {
        resultado,
        num: Number(b.num) || null,
        ancho: Number(b.ancho) || null,
        alto: Number(b.alto) || null,
      });
      const e = b.elemento;
      if (e && typeof e === 'object') {
        const url = String(e.url || '');
        if (!url.startsWith('https://stock.admira.store/stock/')) return resp({ ok: false, error: 'url' }, 400);
        next.elemento = {
          id: resultado, num: next.num || 0, titulo: String(e.titulo || '').slice(0, 200),
          clase: 'adaptacion', medio: e.medio === 'imagen' ? 'imagen' : 'video',
          tipo: e.medio === 'imagen' ? 'image' : 'video', motor: 'adaptador',
          dia: /^d{4}-d{2}-d{2}$/.test(String(e.dia || '')) ? e.dia : '',
          hora: /^d{2}:d{2}$/.test(String(e.hora || '')) ? e.hora : '',
          url, stock: 'https://www.admira.studio/stock.html?highlight=' + encodeURIComponent(resultado),
          origen: j.pieza,
        };
      }
    }
  } else return resp({ ok: false, error: 'estado' }, 400);

  await store.put(key, JSON.stringify(next), { metadata: { estado: next.estado, op: next.op } });
  return resp({ ok: true, estado: next.estado, trabajo: minimo(next) });
}
