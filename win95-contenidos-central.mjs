// Canal autenticado entre admira.live y pixer-worker para los trabajos de Contenidos.
const enc = new TextEncoder();

export function centralDisponible(env) { return Boolean(env && env.PEDIDO_URL_KEY); }

async function firmar(secret, tiempo, ruta, bytes) {
  const root = await crypto.subtle.importKey('raw', enc.encode(String(secret)), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const derived = await crypto.subtle.sign('HMAC', root, enc.encode('admira-contenidos-trabajos-v1'));
  const key = await crypto.subtle.importKey('raw', derived, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const prefix = enc.encode(tiempo + '\n' + ruta + '\n');
  const all = new Uint8Array(prefix.length + bytes.length);
  all.set(prefix); all.set(bytes, prefix.length);
  return [...new Uint8Array(await crypto.subtle.sign('HMAC', key, all))].map(b => b.toString(16).padStart(2, '0')).join('');
}

export async function central(env, body, archivo = null) {
  if (!centralDisponible(env)) return { ok: false, error: 'servicio inmediato no configurado', _status: 503 };
  try {
    const ruta = archivo ? (archivo.descargar ? '/contenidos-trabajos/clip?' : '/contenidos-trabajos/archivo?') + new URLSearchParams({ job: archivo.job, procesador: archivo.procesador }).toString() : '/contenidos-trabajos';
    const bytes = archivo ? archivo.bytes : enc.encode(JSON.stringify(body));
    const tiempo = String(Date.now());
    const firma = await firmar(env.PEDIDO_URL_KEY, tiempo, ruta, bytes);
    const base = String(env.PEDIDO_URL_WORKER || 'https://api.admira.store').replace(/\/+$/, '');
    const f = env.CONTENIDOS_FETCH || fetch;
    const r = await f(base + ruta, {
      method: 'POST',
      headers: { 'content-type': archivo ? 'video/mp4' : 'application/json', 'x-contenidos-tiempo': tiempo, 'x-contenidos-firma': firma },
      body: bytes,
      signal: AbortSignal.timeout(archivo ? 60000 : 12000),
    });
    if (archivo?.descargar && r.ok) return { ok: true, _respuesta: r, _status: r.status };
    const d = await r.json().catch(() => ({ ok: false, error: 'respuesta no válida del servicio de Contenidos' }));
    return { ...d, _status: r.status };
  } catch (e) {
    return { ok: false, error: 'no se pudo contactar con el servicio de Contenidos', _status: 503 };
  }
}

export function sinEstadoHttp(d) {
  const { _status, status, ...rest } = d || {};
  return rest;
}
