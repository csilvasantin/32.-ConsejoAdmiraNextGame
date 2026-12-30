/**
 * /api/win95/ojo-pantalla — Idea #3298 de Steve Wozniak: «Ojo de pantalla».
 * Control visual por cámara de las pantallas de Callao (Palacio de la Prensa y FNAC) desde AdmiraNeXT01.
 *
 *   GET                        → estado actual, métricas, historial 24h, alertas y configuración de quads (sesión).
 *   GET ?img=overview|palacio|fnac → último JPEG (overview con entorno difuminado o recorte de pantalla) (sesión).
 *   POST { accion:"muestra", pantallas, imgs? } → sube captura y análisis (SOLO cookie de dispositivo AdmiraNeXT01).
 *   POST { accion:"config", regiones | reset }  → guarda calibración de quads (SOLO persona/Google, mismo origen).
 *
 * Siempre detrás de login. Sin IPs, MACs ni secretos. Cache-Control: private, no-store.
 */
import { json, sesion, mismoOrigen } from '../../_lanzadera.js';
import {
  IDEA_OJO, PANTALLAS_OJO, KV_ESTADO, KV_HISTORIAL, KV_ALERTAS, KV_CONFIG,
  KV_IMG_PREF, R2_IMG_PREF, MAX_IMG_BYTES,
  normalizarConfig, normalizarMuestra, camaraOnline, agregarHistorial, actualizarAlertas,
} from '../../../win95-ojo-pantalla-lib.mjs';

const TIPOS_IMG = new Set(['overview', 'palacio', 'fnac']);
const memoria = new Map();
const memImg = new Map();

const kvDe = (env) => (env && (env.RECORTE_KV || env.CONSUMOS_KV)) || null;

async function kvGetJson(env, k, fallback) {
  const s = kvDe(env);
  try {
    const raw = s ? await s.get(k) : (memoria.get(k) || null);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

async function kvPutJson(env, k, val, ttl) {
  const raw = JSON.stringify(val);
  const s = kvDe(env);
  if (s) {
    const opts = ttl ? { expirationTtl: Math.max(60, ttl) } : undefined;
    await s.put(k, raw, opts);
  } else {
    memoria.set(k, raw);
  }
}

function b64ABytes(b64) {
  if (typeof b64 !== 'string' || !b64 || b64.length > Math.ceil(MAX_IMG_BYTES * 1.45)) return null;
  try {
    const bin = atob(b64);
    if (bin.length < 200 || bin.length > MAX_IMG_BYTES) return null;
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    // Verificar cabecera JPEG (FF D8)
    if (out[0] !== 0xff || out[1] !== 0xd8) return null;
    return out;
  } catch {
    return null;
  }
}

async function guardarImagen(env, tipo, bytes, tomadaMs) {
  const r2Key = R2_IMG_PREF + tipo + '.jpg';
  if (env && env.OJOS_R2) {
    try {
      await env.OJOS_R2.put(r2Key, bytes, {
        httpMetadata: { contentType: 'image/jpeg' },
        customMetadata: { tomada: String(tomadaMs) },
      });
      return;
    } catch { /* fallback a KV */ }
  }
  const s = kvDe(env);
  if (s) {
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    await s.put(KV_IMG_PREF + tipo, JSON.stringify({ t: tomadaMs, b64: btoa(bin) }), { expirationTtl: 86400 });
  } else {
    memImg.set(tipo, { bytes, t: tomadaMs });
  }
}

async function leerImagen(env, tipo) {
  const r2Key = R2_IMG_PREF + tipo + '.jpg';
  if (env && env.OJOS_R2) {
    try {
      const o = await env.OJOS_R2.get(r2Key);
      if (o) {
        return {
          bytes: new Uint8Array(await o.arrayBuffer()),
          t: Number(o.customMetadata && o.customMetadata.tomada) || (o.uploaded ? o.uploaded.getTime() : 0),
        };
      }
    } catch { /* fallback a KV */ }
  }
  const s = kvDe(env);
  if (s) {
    try {
      const raw = await s.get(KV_IMG_PREF + tipo);
      if (raw) {
        const d = JSON.parse(raw);
        if (d && d.b64) {
          const bin = atob(d.b64);
          const out = new Uint8Array(bin.length);
          for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
          return { bytes: out, t: Number(d.t) || 0 };
        }
      }
    } catch {}
  }
  return memImg.get(tipo) || null;
}

export async function onRequestGet({ request, env, fetchImpl, ahora }) {
  const f = fetchImpl || fetch;
  const s = await sesion(request, env, f, { dispositivo: true });
  if (!s.ok) return json({ ok: false, error: s.error }, s.status);

  const url = new URL(request.url);
  const imgTipo = url.searchParams.get('img');
  if (imgTipo) {
    if (!TIPOS_IMG.has(imgTipo)) return json({ ok: false, error: 'imagen_invalida' }, 400);
    const img = await leerImagen(env, imgTipo);
    if (!img) return json({ ok: false, error: 'sin_imagen' }, 404);
    return new Response(img.bytes, {
      status: 200,
      headers: {
        'content-type': 'image/jpeg',
        'cache-control': 'private, no-store',
        'x-content-type-options': 'nosniff',
        'x-robots-tag': 'noindex, nofollow, noarchive',
        'x-tomada': String(img.t || 0),
      },
    });
  }

  const ahoraMs = Number.isFinite(ahora) ? ahora : Date.now();
  const [estado, historial, alertas, configRaw] = await Promise.all([
    kvGetJson(env, KV_ESTADO, null),
    kvGetJson(env, KV_HISTORIAL, []),
    kvGetJson(env, KV_ALERTAS, []),
    kvGetJson(env, KV_CONFIG, null),
  ]);
  const config = normalizarConfig(configRaw);
  const ultimoMs = estado && Number(estado.t) ? Number(estado.t) : 0;
  const online = camaraOnline(ultimoMs, ahoraMs);

  return json({
    ok: true,
    idea: IDEA_OJO,
    online,
    ultimoMs: ultimoMs || null,
    edadMs: ultimoMs ? Math.max(0, ahoraMs - ultimoMs) : null,
    camara: estado ? estado.camara : 'Creative Live! Cam Sync 1080p V2',
    resolucion: estado ? estado.resolucion : '1920x1080',
    catalogo: PANTALLAS_OJO,
    config,
    pantallas: estado ? estado.pantallas : null,
    historial: Array.isArray(historial) ? historial : [],
    alertas: Array.isArray(alertas) ? alertas : [],
  });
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

  if (accion === 'muestra') {
    if (s.tipo !== 'dispositivo' || s.pc !== '01') {
      return json({ ok: false, error: 'solo_admiranext01' }, 403);
    }
    const muestra = normalizarMuestra(body, ahoraMs);
    const [prevEstado, prevHist, prevAlertas, configRaw] = await Promise.all([
      kvGetJson(env, KV_ESTADO, null),
      kvGetJson(env, KV_HISTORIAL, []),
      kvGetJson(env, KV_ALERTAS, []),
      kvGetJson(env, KV_CONFIG, null),
    ]);

    const imgs = body.imgs && typeof body.imgs === 'object' ? body.imgs : {};
    const imgTasks = [];
    for (const tipo of TIPOS_IMG) {
      if (imgs[tipo]) {
        const bytes = b64ABytes(imgs[tipo]);
        if (bytes) imgTasks.push(guardarImagen(env, tipo, bytes, ahoraMs));
      }
    }

    const historial = agregarHistorial(prevHist, muestra, ahoraMs);
    const alertas = actualizarAlertas(prevAlertas, prevEstado, muestra, ahoraMs);

    await Promise.all([
      ...imgTasks,
      kvPutJson(env, KV_ESTADO, muestra, 86400),
      kvPutJson(env, KV_HISTORIAL, historial, 90000),
      kvPutJson(env, KV_ALERTAS, alertas, 7 * 86400),
    ]);

    return json({ ok: true, t: ahoraMs, config: normalizarConfig(configRaw) });
  }

  if (accion === 'config') {
    if (s.tipo !== 'persona' && s.tipo !== 'google') {
      return json({ ok: false, error: 'solo_persona' }, 403);
    }
    const nueva = body.reset === true ? normalizarConfig(null) : normalizarConfig(body);
    await kvPutJson(env, KV_CONFIG, nueva);
    return json({ ok: true, config: nueva });
  }

  return json({ ok: false, error: 'accion_invalida' }, 400);
}
