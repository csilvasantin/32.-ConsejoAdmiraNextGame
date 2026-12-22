/**
 * /api/win95/callao-3d — Lanzamiento remoto de CallaoCityLights 3D (Unreal) en AdmiraNeXT01
 * desde cualquier equipo autenticado de la red a través de Win95.
 *   GET  (sesión persona/google/dispositivo) → estado del puente y de la última orden.
 *   POST { accion: "lanzar", modo }          → encola orden fija (visita | guia | fnac | ciudad) para AdmiraNeXT01.
 *   POST { accion: "latido", pc: "01" }      → latido del servicio local de AdmiraNeXT01 (cookie dispositivo 01).
 *   POST { accion: "resultado", id, ok, detalle } → confirmación de AdmiraNeXT01 (cookie dispositivo 01).
 * Sin IPs, MACs, rutas internas ni secretos. Solo modos fijos aceptados por CallaoCityLights.exe.
 */
import { json, sesion, mismoOrigen, kv } from '../../_lanzadera.js';

const KEY = 'win95:callao-3d:01';
const MODOS = new Set(['visita', 'guia', 'fnac', 'ciudad']);
const ONLINE_MS = 90_000;
const EXPIRA_ORDEN_MS = 120_000;
let memoria = null;

function vacio() {
  return { ultimoLatido: 0, id: '', modo: 'visita', estado: 'inactivo', pedido: 0, resultado: 0, detalle: '' };
}

async function leer(env) {
  const store = kv(env);
  try {
    const raw = store ? await store.get(KEY) : memoria;
    if (!raw) return vacio();
    const o = typeof raw === 'string' ? JSON.parse(raw) : raw;
    return { ...vacio(), ...(o && typeof o === 'object' ? o : {}) };
  } catch {
    return vacio();
  }
}

async function guardar(env, st) {
  const store = kv(env);
  const raw = JSON.stringify(st);
  if (store) await store.put(KEY, raw, { expirationTtl: 86400 });
  else memoria = raw;
}

function limpio(txt) {
  return String(txt || '').replace(/[^\p{L}\p{N} ,.+·:()\-_]/gu, '').slice(0, 160);
}

function resumen(st, ahoraMs) {
  const online = Boolean(st.ultimoLatido && ahoraMs - st.ultimoLatido < ONLINE_MS);
  let estado = st.estado || 'inactivo';
  if (estado === 'pendiente' && st.pedido && ahoraMs - st.pedido > EXPIRA_ORDEN_MS) {
    estado = 'sin_respuesta';
  }
  return {
    online,
    ultimoLatido: st.ultimoLatido || null,
    id: st.id || '',
    modo: st.modo || 'visita',
    estado,
    pedido: st.pedido || null,
    resultado: st.resultado || null,
    detalle: st.detalle || '',
  };
}

export async function onRequestGet({ request, env, fetchImpl, ahora }) {
  const f = fetchImpl || fetch;
  const s = await sesion(request, env, f, { dispositivo: true });
  if (!s.ok) return json({ ok: false, error: s.error }, s.status);
  const ahoraMs = Number.isFinite(ahora) ? ahora : Date.now();
  const st = await leer(env);
  return json({ ok: true, puente: resumen(st, ahoraMs) });
}

export async function onRequestPost({ request, env, fetchImpl, ahora }) {
  if (!mismoOrigen(request)) return json({ ok: false, error: 'origen' }, 403);
  const f = fetchImpl || fetch;
  const s = await sesion(request, env, f, { dispositivo: true });
  if (!s.ok) return json({ ok: false, error: s.error }, s.status);
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== 'object') return json({ ok: false, error: 'datos' }, 400);
  const ahoraMs = Number.isFinite(ahora) ? ahora : Date.now();
  const accion = String(body.accion || '').trim().toLowerCase();

  if (accion === 'latido') {
    if (s.tipo !== 'dispositivo' || s.pc !== '01') return json({ ok: false, error: 'solo_admiranext01' }, 403);
    const st = await leer(env);
    st.ultimoLatido = ahoraMs;
    await guardar(env, st);
    return json({ ok: true, puente: resumen(st, ahoraMs) });
  }

  if (accion === 'resultado') {
    if (s.tipo !== 'dispositivo' || s.pc !== '01') return json({ ok: false, error: 'solo_admiranext01' }, 403);
    const id = String(body.id || '').trim();
    const st = await leer(env);
    if (!id || !st.id || st.id !== id) return json({ ok: false, error: 'orden_desconocida' }, 409);
    st.ultimoLatido = ahoraMs;
    st.estado = body.ok === true ? 'lanzado' : 'error';
    st.resultado = ahoraMs;
    st.detalle = limpio(body.detalle || (body.ok === true ? 'Lanzado en AdmiraNeXT01' : 'No se pudo lanzar'));
    await guardar(env, st);
    return json({ ok: true, puente: resumen(st, ahoraMs) });
  }

  if (accion === 'lanzar') {
    if (s.tipo !== 'persona' && s.tipo !== 'google' && s.tipo !== 'dispositivo') {
      return json({ ok: false, error: 'solo_lectura' }, 403);
    }
    const modo = String(body.modo || 'visita').trim().toLowerCase();
    if (!MODOS.has(modo)) return json({ ok: false, error: 'modo_invalido' }, 400);
    const st = await leer(env);
    const id = crypto.randomUUID().replace(/-/g, '').slice(0, 16);
    const nuevo = {
      ...st,
      id,
      modo,
      estado: 'pendiente',
      pedido: ahoraMs,
      resultado: 0,
      detalle: '',
    };
    await guardar(env, nuevo);
    return json({ ok: true, puente: resumen(nuevo, ahoraMs) });
  }

  return json({ ok: false, error: 'accion_invalida' }, 400);
}
