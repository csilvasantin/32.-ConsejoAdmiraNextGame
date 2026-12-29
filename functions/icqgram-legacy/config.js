/*
 * /icqgram-legacy/config — configuración del grupo Legacy de ICQGram (Telegram personal).
 * Zona Superprotegida y fail-closed. Más estricta que la zona general: solo la cookie firmada
 * de una PERSONA. Agentes, kioscos, dispositivos, invitados y tokens de máquina no tienen
 * Telegram personal y reciben 403. Origin solo se exige como defensa CSRF, nunca autoriza.
 *
 * El servidor no ve ni guarda teléfonos, códigos, contraseñas, mensajes ni sesiones de Telegram.
 * Entrega a cada persona:
 *   · api_id / api_hash de la aplicación (secretos TELEGRAM_API_ID y TELEGRAM_API_HASH);
 *   · un identificador opaco y una clave AES propia, derivados por HMAC de su identidad,
 *     con los que su navegador cifra la sesión de Telegram en reposo.
 */
import { verificar, leerCookie, secretoValido, b64u } from '../_puerta.js';
import { CABECERAS_SUPERPROTEGIDA } from '../_zona-superprotegida.js';

const enc = new TextEncoder();
const responder = (cuerpo, status = 200, extra = {}) => new Response(JSON.stringify(cuerpo), {
  status,
  headers: { 'Content-Type': 'application/json; charset=utf-8', ...CABECERAS_SUPERPROTEGIDA, 'Cross-Origin-Resource-Policy': 'same-origin', Vary: 'Cookie', ...extra },
});

async function derivar(secreto, uso, email) {
  const k = await crypto.subtle.importKey('raw', enc.encode('icqgram-legacy-v1\0' + secreto), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return new Uint8Array(await crypto.subtle.sign('HMAC', k, enc.encode(uso + '\0' + email)));
}

function credenciales(env) {
  const id = String(env.TELEGRAM_API_ID || '').trim(), hash = String(env.TELEGRAM_API_HASH || '').trim();
  const faltan = [];
  if (!/^[1-9]\d{0,9}$/.test(id) || Number(id) > 2147483647) faltan.push('TELEGRAM_API_ID');
  if (!/^[0-9a-fA-F]{32}$/.test(hash)) faltan.push('TELEGRAM_API_HASH');
  return faltan.length ? { faltan } : { apiId: Number(id), apiHash: hash.toLowerCase() };
}

export async function onRequest({ request, env }) {
  try {
    const secreto = env && env.PUERTA_FIRMA;
    if (!secretoValido(secreto)) return responder({ ok: false, error: 'puerta' }, 503);
    const d = await verificar(secreto, leerCookie(request), undefined, { dispositivo: true, invitado: true });
    if (!d) return responder({ ok: false, error: 'sesion' }, 401);
    if (d.t !== 'persona') return responder({ ok: false, error: 'solo_personas' }, 403);
    const email = d.s.trim().toLowerCase();
    // emitir() recorta el sujeto a 80 caracteres: un sujeto recortado podría no ser único.
    if (d.s.length >= 80 || !/^[^\s@]+@[^\s@]+$/.test(email)) return responder({ ok: false, error: 'identidad' }, 403);
    if (request.method !== 'POST') return responder({ ok: false, error: 'metodo' }, 405, { Allow: 'POST' });
    const sitio = request.headers.get('Sec-Fetch-Site');
    if (request.headers.get('Origin') !== new URL(request.url).origin || (sitio && sitio !== 'same-origin') || request.headers.get('X-ICQGram-Legacy') !== '1') {
      return responder({ ok: false, error: 'origen' }, 403);
    }
    const base = secretoValido(env.ICQGRAM_LEGACY_KEY) ? env.ICQGRAM_LEGACY_KEY : secreto;
    const usuario = b64u((await derivar(base, 'id', email)).slice(0, 16));
    const c = credenciales(env);
    if (c.faltan) return responder({ ok: true, configurado: false, faltan: c.faltan, usuario });
    const clave = b64u(await derivar(base, 'aes', email));
    return responder({ ok: true, configurado: true, usuario, clave, apiId: c.apiId, apiHash: c.apiHash });
  } catch (_) {
    return responder({ ok: false, error: 'interno' }, 503);
  }
}
