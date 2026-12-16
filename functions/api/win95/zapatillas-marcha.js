import { sesion, mismoOrigen, kv } from '../../_lanzadera.js';
import { verificar, leerCookie } from '../../_puerta.js';
import { vigente as vigenteDispositivo } from '../../_dispositivos.js';

// Demo Zapatillas · «Poner todo en marcha» (Carlos, 15-12-2026).
// GET  (sesión Win95): estado del analizador 24/7, recuentos de hoy (pasos-hoy, los mismos de la cartela de la
//      Philips07), último volcado con su acuse y estado de la orden a la Philips07.
// POST (sesión de persona, mismo origen) {accion:'philips'}: pide al puente del AdmiraNeXT04 poner la Philips07
//      en el canal segmentado (navegador interno, marcador 3). La orden viaja por la cola de órdenes existente
//      con un vale de un solo uso; el puente devuelve el resultado con ese vale.
// POST {accion:'resultado', vale, ok, fuente, energia}: lo manda el puente del 04. Sin IPs ni datos de red.
const COLA_ID = 'philips07-win95-segmentado';
const COLA = 'https://api.admira.store/locations/cmd';
const KEY = 'win95:zapatillas-marcha:philips';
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
async function traer(f, url) {
  try { const r = await f(url, { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(8000) }); return r.ok ? await r.json() : null; } catch { return null; }
}
const FUENTES = { '10': 'navegador interno', '16': 'fuente anterior (0x16)' };
const VOLCADO_POST = 'https://admira.tv/videoanalytics/api/volcado';

// Sesión de la demo (Carlos, 16-12-2026: «no me puedes decir que inicie sesión en admira.live cuando ya estoy en
// admira.live»). Los AdmiraNeXT01–05 entran en Win95 con su cookie de DISPOSITIVO (/puerta/dispositivo), que la
// puerta acepta para /windows95/ pero sesion() rechazaba: el botón recibía 401 «sesion» estando dentro.
// Aquí vale esa cookie si el equipo sigue dado de alta, igual que la sesión de persona. El invitado sigue fuera.
async function sesionDemo(request, env, f) {
  const s = await sesion(request, env, f);
  if (s.ok) return s;
  const d = await verificar(env && env.PUERTA_FIRMA, leerCookie(request), undefined, { dispositivo: true });
  if (d && d.t === 'dispositivo' && (await vigenteDispositivo(env, d))) return { ok: true, tipo: 'dispositivo' };
  return s;
}

// Volcado a Xperiencia servidor a servidor con el secreto compartido VOLCADO_WIN95_TOKEN (nunca sale al navegador).
async function volcarDesdeServidor(env, f) {
  const token = env && env.VOLCADO_WIN95_TOKEN;
  if (!token) return { ok: false, error: 'volcado_no_configurado' };
  try {
    const r = await f(VOLCADO_POST, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token }, body: JSON.stringify({ destino: 'portaventuranext' }), redirect: 'error', signal: AbortSignal.timeout(8000) });
    const d = await r.json().catch(() => null);
    if (r.ok && d && d.ok === true && d.volcado) return { ok: true, volcado: { id: d.volcado.id, ts: d.volcado.ts } };
    return { ok: false, error: 'admira_tv_' + r.status };
  } catch { return { ok: false, error: 'admira_tv_no_responde' }; }
}

export async function onRequestGet({ request, env, fetchImpl = fetch }) {
  const s = await sesionDemo(request, env, fetchImpl);
  if (!s.ok) return json({ ok: false, error: 'sesion' }, s.status);
  const [vivo, vol] = await Promise.all([
    traer(fetchImpl, 'https://admira.tv/videoanalytics/api/pasos-hoy'),
    traer(fetchImpl, 'https://admira.tv/videoanalytics/api/volcado?destino=portaventuranext'),
  ]);
  const ph = await leer(env);
  let philips = ph ? { estado: ph.estado, pedido: ph.pedido || null, resultado: ph.resultado || null, fuente: ph.fuente || null, energia: ph.energia || null } : { estado: 'sin_orden' };
  if (ph && ph.estado === 'pendiente' && Date.now() - ph.pedido > 90000) philips.estado = 'sin_respuesta';
  return json({
    ok: true,
    analizador: vivo?.analisis ? { estado: vivo.analisis.estado, ultimoLatido: vivo.analisis.ultimoLatido } : { estado: 'desconocido', ultimoLatido: null },
    hoy: vivo?.ok === true ? { persona: vivo.persona, coche: vivo.coche, moto: vivo.moto, bici: vivo.bici } : null,
    volcado: vol?.volcado ? { id: vol.volcado.id, ts: vol.volcado.ts, fecha: vol.volcado.fecha, persona: vol.volcado.persona, coche: vol.volcado.coche, moto: vol.volcado.moto, bici: vol.volcado.bici, recibido: vol.volcado.recibido || null } : null,
    philips,
  });
}

export async function onRequestPost({ request, env, fetchImpl = fetch }) {
  if (!mismoOrigen(request)) return json({ ok: false, error: 'origen' }, 403);
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== 'object') return json({ ok: false, error: 'datos' }, 400);
  if (body.accion === 'resultado') {
    const ph = await leer(env);
    if (!ph || !ph.vale || typeof body.vale !== 'string' || body.vale !== ph.vale) return json({ ok: false, error: 'vale' }, 403);
    const fuente = typeof body.fuente === 'string' && /^[0-9a-f]{2}$/.test(body.fuente) ? body.fuente : null;
    const energia = body.energia === 'on' || body.energia === 'off' ? body.energia : null;
    await guardar(env, { ...ph, vale: null, estado: body.ok === true ? 'segmentado' : 'error', fuente: fuente ? (FUENTES[fuente] || 'otra fuente') : null, energia, resultado: Date.now() });
    return json({ ok: true });
  }
  const s = await sesionDemo(request, env, fetchImpl);
  if (!s.ok) return json({ ok: false, error: s.status === 401 ? 'sesion' : 'solo_lectura' }, s.status);
  if (s.tipo !== 'persona' && s.tipo !== 'google' && s.tipo !== 'dispositivo') return json({ ok: false, error: 'solo_lectura' }, 403);
  // Volcado a Xperiencia pedido por el botón (16-12-2026): lo hace el servidor, sin abrir la página de horas.
  if (body.accion === 'volcar') {
    const v = await volcarDesdeServidor(env, fetchImpl);
    return v.ok ? json({ ok: true, volcado: v.volcado }) : json({ ok: false, error: v.error }, v.error === 'volcado_no_configurado' ? 503 : 502);
  }
  if (body.accion !== 'philips') return json({ ok: false, error: 'accion' }, 400);
  const vale = crypto.randomUUID().replace(/-/g, '');
  try {
    const r = await fetchImpl(COLA, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: COLA_ID, screen: COLA_ID, cmd: 'segmentado:' + vale }), redirect: 'error', signal: AbortSignal.timeout(5000) });
    if (!r.ok) return json({ ok: false, error: 'cola_no_disponible' }, 502);
  } catch { return json({ ok: false, error: 'cola_no_disponible' }, 502); }
  const pedido = Date.now();
  await guardar(env, { vale, estado: 'pendiente', pedido });
  return json({ ok: true, estado: 'pendiente', pedido });
}
