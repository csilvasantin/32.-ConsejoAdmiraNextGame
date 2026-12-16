/**
 * /api/win95/contenido-autonomo — Demo «Contenido autónomo» de Win95 (Carlos 16-dic-2026, t1334u).
 *
 * Con sesión de persona (puerta) o Google:
 *   GET                         estado: demo activa, última foto (solo hora), piezas, pantallas y lo que emite cada vertical.
 *   GET ?foto=1                 último JPEG de la cámara del AdmiraNeXT01 (ojos remotos de las verticales).
 *   GET ?acuse=ID&pantalla=S    acuse de una orden (api.admira.store/locations/cmd/ack), normalizado.
 *   POST {accion:'activar'}     la cámara del 01 empieza/sigue subiendo fotos (caduca a los 2 min sin renovar).
 *   POST {accion:'cerrar'}      deja de pedir fotos.
 *   POST {accion:'enviar', pantalla, num}  loop<num> a la vertical por la misma cola que el Stream Deck. Solo
 *                               pantallas y piezas de la lista, y como mucho un envío cada 20 s.
 * Con la cookie de DISPOSITIVO del AdmiraNeXT01 (su llave local, ver _dispositivos.js), y de ningún otro equipo:
 *   GET                         {activo} → si hay que subir fotos.
 *   PUT/POST image/jpeg         sube una foto (≤ 600 kB). La hora la pone el servidor.
 * Nunca público. Sin IPs, MACs ni claves en código ni respuestas. Cache-Control private, no-store.
 */
import { sesion, mismoOrigen } from '../../_lanzadera.js';
import { PANTALLAS, PIEZAS, ACTIVO_MS, MIN_ENTRE_ENVIOS_MS, pantallaDe, piezaDe, acuseDe, emisionDe, posterDe } from '../../../win95-contenido-autonomo-lib.mjs';

const COLA = 'https://api.admira.store/locations/cmd';
const AHORA_URL = 'https://api.admira.store/signage/now?screen=';
const PC_CAMARA = '01';
export const MAX_FOTO = 600000;
const K_ACTIVO = 'win95:contenido-autonomo:activo';
const K_FOTO = 'win95:contenido-autonomo:foto';
const K_ENVIO = 'win95:contenido-autonomo:envio';
const C_ACTIVO = 'https://contenido-autonomo.internal/activo';
const C_FOTO = 'https://contenido-autonomo.internal/foto';
const PRIVADO = { 'cache-control': 'private, no-store', 'x-content-type-options': 'nosniff', 'x-robots-tag': 'noindex, nofollow', 'referrer-policy': 'no-referrer' };
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json; charset=utf-8', ...PRIVADO } });
const memoria = new Map();

const kv = (env) => (env && (env.RECORTE_KV || env.CONSUMOS_KV)) || null;
const cache = () => { try { return typeof caches !== 'undefined' && caches.default ? caches.default : null; } catch { return null; } };

async function kvGet(env, k) {
  const s = kv(env);
  try { return s ? await s.get(k) : (memoria.get(k) || null); } catch { return null; }
}
async function kvPut(env, k, v, ttl) {
  const s = kv(env);
  if (s) await s.put(k, v, { expirationTtl: Math.max(60, ttl) }); else memoria.set(k, v);
}
async function kvDel(env, k) {
  const s = kv(env);
  try { if (s) await s.delete(k); else memoria.delete(k); } catch {}
}

async function leerActivo(env) {
  // Igual que las fotos: la caché de un centro de datos puede tener un «activo» viejo; vale el «hasta» más alto.
  let hasta = 0;
  const c = cache();
  if (c) { try { const r = await c.match(C_ACTIVO); if (r) { const d = await r.json(); hasta = Number(d.hasta) || 0; } } catch {} }
  try { const raw = await kvGet(env, K_ACTIVO); const h = raw ? Number(JSON.parse(raw).hasta) || 0 : 0; if (h > hasta) hasta = h; } catch {}
  return hasta;
}
async function ponerActivo(env, hasta) {
  const raw = JSON.stringify({ hasta });
  const c = cache();
  if (c) { try { await c.put(C_ACTIVO, new Response(raw, { headers: { 'content-type': 'application/json', 'cache-control': 'max-age=180' } })); } catch {} }
  if (hasta) await kvPut(env, K_ACTIVO, raw, 180); else await kvDel(env, K_ACTIVO);
}

async function leerFoto(env) {
  const c = cache();
  let mejor = null;
  if (c) {
    try {
      const r = await c.match(C_FOTO);
      if (r) mejor = { bytes: new Uint8Array(await r.arrayBuffer()), tomada: Number(r.headers.get('x-tomada')) || 0 };
    } catch {}
  }
  // La caché es de cada centro de datos: si la subida entró por otro, aquí puede quedarse una foto vieja.
  // Se lee también KV y se devuelve la más reciente (Carlos 16-dic-2026 10:26, t1337u: foto de hace 33 s).
  {
    try {
      const raw = await kvGet(env, K_FOTO);
      if (raw) { const d = JSON.parse(raw); const t = Number(d.tomada) || 0; if (!mejor || t > mejor.tomada) mejor = { bytes: Uint8Array.from(atob(d.b64), (ch) => ch.charCodeAt(0)), tomada: t }; }
    } catch {}
  }
  return mejor;
}
async function guardarFoto(env, bytes, tomada) {
  const c = cache();
  if (c) {
    try { await c.put(C_FOTO, new Response(bytes, { headers: { 'content-type': 'image/jpeg', 'x-tomada': String(tomada), 'cache-control': 'max-age=600' } })); } catch {}
  }
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  await kvPut(env, K_FOTO, JSON.stringify({ b64: btoa(s), tomada }), 3600);
}

async function traer(f, url) {
  try { const r = await f(url, { headers: { accept: 'application/json' }, redirect: 'manual', signal: AbortSignal.timeout(6000) }); return r.ok ? await r.json() : null; } catch { return null; }
}

export async function onRequestGet({ request, env, fetchImpl = fetch }) {
  const s = await sesion(request, env, fetchImpl, { dispositivo: true });
  if (!s.ok) return json({ ok: false, error: 'sesion' }, s.status);
  const url = new URL(request.url);
  const ahora = Date.now();
  if (s.tipo === 'dispositivo') {
    if (s.pc !== PC_CAMARA) return json({ ok: false, error: 'equipo' }, 403);
    const hasta = await leerActivo(env);
    return json({ ok: true, activo: hasta > ahora, cada: 3 });
  }
  if (url.searchParams.get('foto') === '1') {
    const foto = await leerFoto(env);
    if (!foto) return new Response('Sin foto\n', { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8', ...PRIVADO } });
    return new Response(foto.bytes, { status: 200, headers: { 'content-type': 'image/jpeg', 'x-tomada': String(foto.tomada), ...PRIVADO } });
  }
  const acuse = url.searchParams.get('acuse');
  if (acuse !== null) {
    const p = pantallaDe(url.searchParams.get('pantalla'));
    if (!p || !/^[A-Za-z0-9_.:-]{4,80}$/.test(acuse)) return json({ ok: false, error: 'datos' }, 400);
    const raw = await traer(fetchImpl, COLA + '/ack?id=' + encodeURIComponent(p.screen) + '&action=' + encodeURIComponent(acuse));
    return json({ ok: !!raw, acuse: acuseDe(raw), consultado: ahora });
  }
  const [hasta, foto, ...emisiones] = await Promise.all([
    leerActivo(env), leerFoto(env),
    ...PANTALLAS.map((p) => traer(fetchImpl, AHORA_URL + encodeURIComponent(p.screen))),
  ]);
  const emite = {};
  PANTALLAS.forEach((p, i) => { emite[p.screen] = emisionDe(emisiones[i]); });
  return json({
    ok: true,
    ahora,
    activo: hasta > ahora,
    hasta: hasta || null,
    foto: foto ? { tomada: foto.tomada, bytes: foto.bytes.byteLength } : null,
    pantallas: PANTALLAS,
    piezas: PIEZAS.map((p) => ({ ...p, poster: posterDe(p.id) })),
    emite,
  });
}

async function subirFoto(request, env, fetchImpl) {
  const s = await sesion(request, env, fetchImpl, { dispositivo: true });
  if (!s.ok || s.tipo !== 'dispositivo') return json({ ok: false, error: 'sesion' }, s.ok ? 403 : s.status);
  if (s.pc !== PC_CAMARA) return json({ ok: false, error: 'equipo' }, 403);
  const tipo = String(request.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
  if (tipo !== 'image/jpeg') return json({ ok: false, error: 'tipo' }, 415);
  const buf = new Uint8Array(await request.arrayBuffer());
  if (buf.byteLength < 4 || buf[0] !== 0xff || buf[1] !== 0xd8) return json({ ok: false, error: 'jpeg' }, 400);
  if (buf.byteLength > MAX_FOTO) return json({ ok: false, error: 'grande' }, 413);
  const tomada = Date.now();
  await guardarFoto(env, buf, tomada);
  const hasta = await leerActivo(env);
  return json({ ok: true, tomada, activo: hasta > tomada });
}

export async function onRequestPut({ request, env, fetchImpl = fetch }) {
  return subirFoto(request, env, fetchImpl);
}

export async function onRequestPost({ request, env, fetchImpl = fetch }) {
  if (/^image\//i.test(request.headers.get('content-type') || '')) return subirFoto(request, env, fetchImpl);
  if (!mismoOrigen(request)) return json({ ok: false, error: 'origen' }, 403);
  const s = await sesion(request, env, fetchImpl, { escritura: true });
  if (!s.ok) return json({ ok: false, error: s.status === 401 ? 'sesion' : 'solo_lectura' }, s.status);
  const b = await request.json().catch(() => null);
  if (!b || typeof b !== 'object') return json({ ok: false, error: 'datos' }, 400);
  const ahora = Date.now();
  if (b.accion === 'activar') { await ponerActivo(env, ahora + ACTIVO_MS); return json({ ok: true, activo: true, hasta: ahora + ACTIVO_MS }); }
  if (b.accion === 'cerrar') { await ponerActivo(env, 0); return json({ ok: true, activo: false }); }
  if (b.accion !== 'enviar') return json({ ok: false, error: 'accion' }, 400);
  const p = pantallaDe(b.pantalla), pieza = piezaDe(b.num);
  if (!p || !pieza) return json({ ok: false, error: 'datos' }, 400);
  const ultimo = Number(await kvGet(env, K_ENVIO)) || 0;
  if (ahora - ultimo < MIN_ENTRE_ENVIOS_MS) return json({ ok: false, error: 'pronto', espera: MIN_ENTRE_ENVIOS_MS - (ahora - ultimo) }, 429);
  await kvPut(env, K_ENVIO, String(ahora), 60);
  const cmd = 'loop' + pieza.num;
  let d = null;
  try {
    const r = await fetchImpl(COLA, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: p.screen, screen: p.screen, cmd }), redirect: 'manual', signal: AbortSignal.timeout(6000) });
    d = r.ok ? await r.json().catch(() => ({})) : null;
  } catch { d = null; }
  if (!d) return json({ ok: false, error: 'cola_no_disponible' }, 502);
  const accion = typeof d.action === 'string' && /^[A-Za-z0-9_.:-]{4,80}$/.test(d.action) ? d.action : null;
  return json({ ok: true, pantalla: p.screen, num: pieza.num, cmd, accion, enviado: ahora });
}
