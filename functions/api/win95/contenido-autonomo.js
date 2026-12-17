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
import { PANTALLAS, PIEZAS, ACTIVO_MS, MIN_ENTRE_ENVIOS_MS, pantallaDe, piezaDe, acuseDe, emisionDe, posterDe, modoDesdeOrdenes } from '../../../win95-contenido-autonomo-lib.mjs';

const COLA = 'https://api.admira.store/locations/cmd';
const AHORA_URL = 'https://api.admira.store/signage/now?screen=';
const PC_CAMARA = '01';
export const MAX_FOTO = 600000;
const K_ACTIVO = 'win95:contenido-autonomo:activo';
const K_FOTO = 'win95:contenido-autonomo:foto';
const R2_FOTO = 'contenido-autonomo/foto.jpg';
const RELOJ = 'https://brain.digitalavatar.ai/sync/clock';
const MODOS = ['independiente', 'sincro', 'extendido'];
const ADELANTO_MS = 12000;   // playat/muralat: arranque común 12 s después (las dos verticales reciben la orden a tiempo)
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

async function leerFotoR2(env) {
  if (!env || !env.OJOS_R2) return null;
  try {
    const o = await env.OJOS_R2.get(R2_FOTO);
    if (!o) return null;
    return { bytes: new Uint8Array(await o.arrayBuffer()), tomada: Number(o.customMetadata && o.customMetadata.tomada) || (o.uploaded ? o.uploaded.getTime() : 0) };
  } catch { return null; }
}
async function leerFoto(env) {
  // Se leen R2, la caché y KV y se devuelve la MÁS RECIENTE. Antes, si R2 tenía cualquier foto, se devolvía esa
  // aunque fuera vieja (p. ej. si una escritura en R2 falló y KV tenía la nueva): la página se quedaba con una foto antigua.
  const cand = [];
  const r2 = await leerFotoR2(env);
  if (r2) cand.push(r2);
  const c = cache();
  if (c) {
    try {
      const r = await c.match(C_FOTO);
      if (r) cand.push({ bytes: new Uint8Array(await r.arrayBuffer()), tomada: Number(r.headers.get('x-tomada')) || 0 });
    } catch {}
  }
  try {
    const raw = await kvGet(env, K_FOTO);
    if (raw) { const d = JSON.parse(raw); if (d && d.b64) cand.push({ bytes: Uint8Array.from(atob(d.b64), (ch) => ch.charCodeAt(0)), tomada: Number(d.tomada) || 0 }); }
  } catch {}
  if (!cand.length) return null;
  return cand.reduce((m, f) => (f.tomada > m.tomada ? f : m), cand[0]);
}
async function guardarFoto(env, bytes, tomada) {
  // R2 es consistente entre centros de datos: KV cachea las lecturas hasta 60 s y la caché es de cada centro,
  // por eso la página veía fotos de hace 30-50 s aunque el 01 subía una cada 3 s (Carlos 16-dic-2026 10:26 y 10:46).
  if (env && env.OJOS_R2) {
    try { await env.OJOS_R2.put(R2_FOTO, bytes, { httpMetadata: { contentType: 'image/jpeg' }, customMetadata: { tomada: String(tomada) } }); } catch {}
  }
  const c = cache();
  if (c) {
    try { await c.put(C_FOTO, new Response(bytes, { headers: { 'content-type': 'image/jpeg', 'x-tomada': String(tomada), 'cache-control': 'max-age=600' } })); } catch {}
  }
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  await kvPut(env, K_FOTO, JSON.stringify({ b64: btoa(s), tomada }), 3600);
}

async function mandarCola(fetchImpl, screen, cmd) {
  let d = null;
  try {
    const r = await fetchImpl(COLA, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: screen, screen, cmd }), redirect: 'manual', signal: AbortSignal.timeout(6000) });
    d = r.ok ? await r.json().catch(() => ({})) : null;
  } catch { d = null; }
  if (!d) return { pantalla: screen, cmd, accion: null, ok: false };
  const accion = typeof d.action === 'string' && /^[A-Za-z0-9_.:-]{4,80}$/.test(d.action) ? d.action : null;
  return { pantalla: screen, cmd, accion, ok: true };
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
    return json({ ok: true, activo: hasta > ahora, cada: 1 });   // 1 foto por segundo mientras la demo está abierta (Carlos 16-dic-2026 11:45)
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
  const [hasta, foto, ...resto] = await Promise.all([
    leerActivo(env), leerFoto(env),
    ...PANTALLAS.map((p) => traer(fetchImpl, AHORA_URL + encodeURIComponent(p.screen))),
    ...PANTALLAS.map((p) => traer(fetchImpl, COLA + '?id=' + encodeURIComponent(p.screen))),
  ]);
  const emisiones = resto.slice(0, PANTALLAS.length), ordenes = resto.slice(PANTALLAS.length);
  const emite = {}, modos = {};
  PANTALLAS.forEach((p, i) => { emite[p.screen] = emisionDe(emisiones[i]); modos[p.screen] = ordenes[i] ? modoDesdeOrdenes(ordenes[i]) : null; });
  return json({
    ok: true,
    ahora,
    activo: hasta > ahora,
    hasta: hasta || null,
    foto: foto ? { tomada: foto.tomada, bytes: foto.bytes.byteLength } : null,
    pantallas: PANTALLAS,
    piezas: PIEZAS.map((p) => ({ ...p, poster: posterDe(p.id) })),
    emite,
    modos,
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
  if (b.accion === 'corregir') {
    // Desajuste entre verticales: loop<N> a las dos quita el muro extendido (también en players antiguos) y deja
    // la misma pieza entera en ambas. Solo piezas de la lista.
    const pieza = piezaDe(b.num);
    if (!pieza) return json({ ok: false, error: 'datos' }, 400);
    const ultimo = Number(await kvGet(env, K_ENVIO)) || 0;
    if (ahora - ultimo < MIN_ENTRE_ENVIOS_MS) return json({ ok: false, error: 'pronto', espera: MIN_ENTRE_ENVIOS_MS - (ahora - ultimo) }, 429);
    await kvPut(env, K_ENVIO, String(ahora), 60);
    const envios = await Promise.all(['admiranext05-b', 'admiranext01-b'].map((screen) => mandarCola(fetchImpl, screen, 'loop' + pieza.num)));
    if (envios.some((e) => !e.ok)) return json({ ok: false, error: 'cola_no_disponible', envios }, 502);
    return json({ ok: true, modo: 'correccion', num: pieza.num, envios, enviado: Date.now() });
  }
  if (b.accion !== 'enviar') return json({ ok: false, error: 'accion' }, 400);
  const modo = b.modo == null ? 'independiente' : String(b.modo);
  if (!MODOS.includes(modo)) return json({ ok: false, error: 'modo' }, 400);
  const pieza = piezaDe(b.num);
  const p = modo === 'independiente' ? pantallaDe(b.pantalla) : null;
  if (!pieza || (modo === 'independiente' && !p)) return json({ ok: false, error: 'datos' }, 400);
  const ultimo = Number(await kvGet(env, K_ENVIO)) || 0;
  if (ahora - ultimo < MIN_ENTRE_ENVIOS_MS) return json({ ok: false, error: 'pronto', espera: MIN_ENTRE_ENVIOS_MS - (ahora - ultimo) }, 429);
  await kvPut(env, K_ENVIO, String(ahora), 60);
  const mandar = (screen, cmd) => mandarCola(fetchImpl, screen, cmd);
  if (modo === 'independiente') {
    const cmd = 'loop' + pieza.num;
    const r = await mandar(p.screen, cmd);
    if (!r.ok) return json({ ok: false, error: 'cola_no_disponible' }, 502);
    return json({ ok: true, modo, pantalla: p.screen, num: pieza.num, cmd, accion: r.accion, envios: [r], enviado: ahora });
  }
  // Sincro y Extendido: misma pieza y misma hora de arranque (reloj común) en las dos verticales.
  let reloj = null;
  try { const r = await fetchImpl(RELOJ, { headers: { accept: 'application/json' }, redirect: 'manual', signal: AbortSignal.timeout(5000) }); reloj = r.ok ? await r.json() : null; } catch { reloj = null; }
  const base = reloj && reloj.ok && Number.isInteger(reloj.serverSentAt) ? reloj.serverSentAt : Date.now();
  const at = base + ADELANTO_MS;
  // Extendido: mitad izquierda (col 0) en la Vertical 05, mitad derecha (col 1) en la Vertical 01.
  const ordenes = modo === 'sincro'
    ? [['admiranext05-b', 'playat-' + pieza.num + '-' + at], ['admiranext01-b', 'playat-' + pieza.num + '-' + at]]
    : [['admiranext05-b', 'muralat-' + pieza.num + '-' + at + '-0-2'], ['admiranext01-b', 'muralat-' + pieza.num + '-' + at + '-1-2']];
  const envios = await Promise.all(ordenes.map(([sc, cmd]) => mandar(sc, cmd)));
  if (envios.some((e) => !e.ok)) return json({ ok: false, error: 'cola_no_disponible', envios }, 502);
  return json({ ok: true, modo, num: pieza.num, at, envios, enviado: Date.now() });
}
