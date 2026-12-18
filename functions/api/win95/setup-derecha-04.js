import { sesion, mismoOrigen, kv } from '../../_lanzadera.js';
import { verificar, leerCookie } from '../../_puerta.js';
import { vigente as vigenteDispositivo } from '../../_dispositivos.js';

// Setup pantalla derecha del AdmiraNeXT04 (Carlos, 18-12-2026: «en la de la derecha lo dejaremos como esta con una
// pantalla partida con la demo 3D y la forma de lanzarlo automaticamente desde win95»).
// POST (sesión Win95, mismo origen) {accion:'setup'}: deja en la cola de órdenes «setup-derecha:<vale>». El puente
//      del AdmiraNeXT04 (setup-derecha-04) ejecuta setup-derecha-04.ps1, idempotente: Firefox maximizado en el monitor
//      derecho con vista dividida Xtore (izquierda) + mapa 3D de PortAventuraNeXT (derecha).
// POST {accion:'resultado', vale, ok, cambios, acciones}: lo manda el puente del 04 con el vale de un solo uso.
// GET  (sesión Win95): estado de la última orden.
const COLA_ID = 'admiranext04-win95-setup-derecha';
const COLA = 'https://api.admira.store/locations/cmd';
const KEY = 'win95:setup-derecha-04';
const CAB = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'private, no-store', 'x-content-type-options': 'nosniff', 'x-robots-tag': 'noindex, nofollow' };
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: CAB });
const memoria = new Map();

async function leer(env) {
  const store = kv(env);
  try { const raw = store ? await store.get(KEY) : memoria.get(KEY); return raw ? JSON.parse(raw) : null; } catch { return null; }
}
async function guardar(env, o) {
  const store = kv(env);
  const raw = JSON.stringify(o);
  if (store) await store.put(KEY, raw, { expirationTtl: 86400 }); else memoria.set(KEY, raw);
}
async function sesionDemo(request, env, f) {
  const s = await sesion(request, env, f);
  if (s.ok) return s;
  const d = await verificar(env && env.PUERTA_FIRMA, leerCookie(request), undefined, { dispositivo: true });
  if (d && d.t === 'dispositivo' && (await vigenteDispositivo(env, d))) return { ok: true, tipo: 'dispositivo' };
  return s;
}
function publico(st) {
  if (!st) return { estado: 'sin_orden' };
  let estado = st.estado;
  if (estado === 'pendiente' && Date.now() - st.pedido > 90000) estado = 'sin_respuesta';
  return { estado, pedido: st.pedido || null, resultado: st.resultado || null, cambios: st.cambios === true, acciones: st.acciones || '' };
}

export async function onRequestGet({ request, env, fetchImpl = fetch }) {
  const s = await sesionDemo(request, env, fetchImpl);
  if (!s.ok) return json({ ok: false, error: 'sesion' }, s.status);
  return json({ ok: true, setup: publico(await leer(env)) });
}

export async function onRequestPost({ request, env, fetchImpl = fetch }) {
  if (!mismoOrigen(request)) return json({ ok: false, error: 'origen' }, 403);
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== 'object') return json({ ok: false, error: 'datos' }, 400);
  if (body.accion === 'resultado') {
    const st = await leer(env);
    if (!st || !st.vale || typeof body.vale !== 'string' || body.vale !== st.vale) return json({ ok: false, error: 'vale' }, 403);
    const acciones = typeof body.acciones === 'string' ? body.acciones.replace(/[^\p{L}\p{N} ,.+·:()\-]/gu, '').slice(0, 200) : '';
    await guardar(env, { ...st, vale: null, estado: body.ok === true ? 'perfecto' : 'error', cambios: body.cambios === true, acciones, resultado: Date.now() });
    return json({ ok: true });
  }
  const s = await sesionDemo(request, env, fetchImpl);
  if (!s.ok) return json({ ok: false, error: s.status === 401 ? 'sesion' : 'solo_lectura' }, s.status);
  if (s.tipo !== 'persona' && s.tipo !== 'google' && s.tipo !== 'dispositivo') return json({ ok: false, error: 'solo_lectura' }, 403);
  // accion 'demo-pan04' (Carlos 18-dic-2026, t249u): demo «PortAventuraNeXT (AdmiraNeXT04)» de Inicio > Documentos > Demos.
  // Misma cola; el puente del 04 ejecuta demo-portaventuranext-04.ps1 (Chrome con vista dividida Xtore + mapa 3D en el segundo monitor).
  if (body.accion !== 'setup' && body.accion !== 'demo-pan04') return json({ ok: false, error: 'accion' }, 400);
  const prefijo = body.accion === 'demo-pan04' ? 'demo-pan04:' : 'setup-derecha:';
  const vale = crypto.randomUUID().replace(/-/g, '');
  try {
    const r = await fetchImpl(COLA, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: COLA_ID, screen: COLA_ID, cmd: prefijo + vale }), redirect: 'error', signal: AbortSignal.timeout(5000) });
    if (!r.ok) return json({ ok: false, error: 'cola_no_disponible' }, 502);
  } catch { return json({ ok: false, error: 'cola_no_disponible' }, 502); }
  const pedido = Date.now();
  await guardar(env, { vale, estado: 'pendiente', pedido });
  return json({ ok: true, estado: 'pendiente', pedido });
}
