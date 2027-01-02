/**
 * Reglas del trabajador sin conexión de Win95 (2-ene-2027). Solo decide; el trabajador las aplica.
 *
 * - Solo peticiones GET del mismo origen.
 * - Nunca guarda acceso/login (/auth, /puerta, /cdn-cgi, callback) ni escrituras.
 * - Nunca guarda respuestas de la API (/api/…): el audio lo guarda la caché de medios de la página.
 * - HTML de /windows95/: primero la red; si no hay red, la copia guardada.
 * - Ficheros del escritorio (JS, CSS, iconos, imágenes, tipos de letra): primero la red y se guarda la copia;
 *   sin red, la copia guardada.
 */
export const CACHE_SHELL = 'admira-win95-shell-v1';
export const PAGINA = '/windows95/index.html';

const AUTH = /^\/(auth|puerta|cdn-cgi|login|logout|callback)(\/|$)|callback|\/login/i;
const SHELL_EXT = /\.(m?js|css|png|jpe?g|gif|svg|webp|avif|ico|woff2?|ttf|otf|mp3|m4a|ogg|wav|mp4|webm|json|txt)$/i;
const PAGINAS_WIN95 = /^\/(windows95|win95)(\/|\/index\.html)?$/;

export function decidir(req, origen) {
  const method = String((req && req.method) || 'GET').toUpperCase();
  if (method !== 'GET') return 'red';
  let u;
  try { u = new URL(req.url); } catch (_) { return 'red'; }
  if (u.origin !== origen) return 'red';
  if (AUTH.test(u.pathname)) return 'red';
  if (u.pathname.startsWith('/api/')) return 'red';
  const nav = req.mode === 'navigate' || req.destination === 'document';
  if (nav) return PAGINAS_WIN95.test(u.pathname) ? 'pagina' : 'red';
  if (u.pathname === '/windows95/sw.js') return 'red';
  if (SHELL_EXT.test(u.pathname)) return 'fichero';
  return 'red';
}

/** ¿Se puede guardar esta respuesta como copia del escritorio? */
export function sePuedeGuardar(res, tipo) {
  if (!res || res.status !== 200 || res.redirected) return false;
  if (res.type && res.type !== 'basic' && res.type !== 'default') return false;
  const ct = String((res.headers && res.headers.get && res.headers.get('content-type')) || '');
  if (tipo === 'pagina') return /text\/html/i.test(ct);
  if (/text\/html/i.test(ct)) return false; // un fichero que devuelve HTML es la verja o un error
  return true;
}
