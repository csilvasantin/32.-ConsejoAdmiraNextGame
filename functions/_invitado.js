/*
 * PASE DE INVITADO de www.admira.live (Lucas, 8-dic-2026 · Carlos: «un pase de invitado de solo lectura y con
 * caducidad para que los cinco enlaces de la web comercial dejen de quedarse en la puerta 401»).
 *
 * Los cinco enlaces de admiranext.com (botón «XpaceOS NeXT» de la portada y las cuatro tarjetas de Demos de
 * cliente PortAventuraNeXT) abren Win95/XpaceOS con una skin concreta. Sin sesión se quedaban en la verja.
 *
 *   · El enlace lleva un PASE firmado: /puerta/invitado?p=<pase>. El pase dice «esta skin, hasta esta fecha».
 *   · Se firma con una clave PRIVADA ECDSA P-256 que NO está en el repo ni en Cloudflare (la guarda quien emite los
 *     pases, fuera de aquí). Aquí solo está la clave PÚBLICA, que sirve para comprobar y no para fabricar pases.
 *     Por eso no hace falta ningún secreto nuevo en el servidor.
 *   · Si el pase es válido, el servidor canjea el pase por una cookie propia (__Host-admira_puerta, tipo «invitado»,
 *     firmada con PUERTA_FIRMA como las demás, 12 h) y redirige a /windows95/?skin=… SIN el pase en la URL.
 *   · La cookie de invitado NO es una sesión: verificar() la rechaza salvo petición expresa, y la puerta solo la deja
 *     leer (GET/HEAD) Win95 y sus estáticos (ver invitadoPuede). Todo lo demás de admira.live sigue en 401.
 *   · Sin csrf ni credencial de escritura: en el navegador entra como lector (auth-gate.js, «invitado · solo lectura»).
 *   · Caduca: el pase lleva su fecha (x) y el servidor la comprueba; revocable por identificador (j) en REVOCADOS o
 *     en la variable PUERTA_INVITADO_REVOCADOS, o rotando la clave pública.
 * Emisión de pases: tools/pase-invitado.mjs (lee la clave privada de un fichero fuera del repo; nunca la imprime).
 */
import { b64u, desB64u } from './_puerta.js';

export const CLAVE_PUBLICA = Object.freeze({
  kty: 'EC', crv: 'P-256',
  x: 'GoOWaJzW7kzxW7WaThepfIXC-KjtrNDKCRWOCywBnqk',
  y: 'ba5KxcOYQ9oYFuAZe2Op-YVRVeUxY0nm3jdxazcsD5c',
});
// Skins que un pase puede abrir (xpaceos-skins.js): la skin NeXT y las cuatro adaptaciones PortAventuraNeXT.
export const SKINS_INVITADO = Object.freeze(['next', 'pa-netflix', 'pa-sony', 'pa-universal', 'pa-skydance']);
// Pases revocados (identificador j). Sube aquí el id si hay que cortar uno antes de que caduque.
export const REVOCADOS = Object.freeze([]);
export const TOPE_PASE_S = 120 * 24 * 3600;   // ningún pase vale más de 120 días desde su emisión

const enc = new TextEncoder();
let claveCache = null;
async function claveVerif() {
  if (!claveCache) claveCache = crypto.subtle.importKey('jwk', { ...CLAVE_PUBLICA }, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
  return claveCache;
}

/** Comprueba un pase: devuelve { skin, exp, id } o null. Nunca lanza. */
export async function verificarPase(pase, env = {}, ahora = Math.floor(Date.now() / 1000), publica = null) {
  const v = String(pase || '');
  if (v.length > 400 || !/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]{86}$/.test(v)) return null;
  const [cuerpo, firma] = v.split('.');
  let ok = false;
  try {
    const k = publica || await claveVerif();
    ok = await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, k, desB64u(firma), enc.encode('admira-pase-invitado-v1\0' + cuerpo));
  } catch (_) { return null; }
  if (!ok) return null;
  let d;
  try { d = JSON.parse(new TextDecoder().decode(desB64u(cuerpo))); } catch (_) { return null; }
  if (!d || d.v !== 1 || !SKINS_INVITADO.includes(d.k) || typeof d.j !== 'string' || !/^[A-Za-z0-9_-]{4,24}$/.test(d.j)) return null;
  if (!Number.isFinite(d.i) || !Number.isFinite(d.x)) return null;
  if (d.x <= ahora || d.i > ahora + 300 || d.x - d.i > TOPE_PASE_S) return null;
  const rev = new Set([...REVOCADOS, ...String((env && env.PUERTA_INVITADO_REVOCADOS) || '').split(',').map((x) => x.trim()).filter(Boolean)]);
  if (rev.has(d.j)) return null;
  return { skin: d.k, exp: d.x, id: d.j };
}

/** Destino fijo de cada skin: el pase nunca decide una ruta libre. */
export function destinoDe(skin) {
  return '/windows95/?skin=' + encodeURIComponent(skin);
}

/** Skin pedida en la URL (?skin= / ?tema= / ?theme=), normalizada; null si no pide ninguna (una vacía cuenta como pedida). */
function skinPedida(search) {
  const p = new URLSearchParams(search || '');
  for (const n of ['skin', 'tema', 'theme']) { if (p.has(n)) return String(p.get(n) || '').trim().toLowerCase(); }
  return null;
}

/**
 * ALCANCE de la cookie de invitado: solo lectura, solo Win95 y lo que necesita para pintarse (incluye XpaceOS y sus mapas).
 * Si la URL pide una skin, tiene que ser una de las cinco del pase. Todo lo demás de la puerta le da 401.
 */
const INVITADO_RUTAS = [
  /^\/windows95(?:\/.*)?$/,
  /^\/win95\/?$/,
  /^\/win95-[\w.-]+\.mjs$/, /^\/guion-pan-lib\.mjs$/, /^\/consejo-(?:sillas|comunicaciones)-lib\.mjs$/,
  /^\/assets\/(?:win95|aviso-version|chat-hilo)[\w.-]*\.(?:js|css)$/,
  /^\/assets\/xpaceos\/[\w.-]+\.(?:js|css|mjs)$/,
  // Omarchy en vivo (15-dic-2026): el visor y su API. La API solo deja MIRAR al invitado, y solo con OMARCHY_INVITADOS=1.
  /^\/assets\/novnc\/(?:core|vendor)\/[\w./-]+\.js$/, /^\/api\/win95\/omarchy$/,
];
export function invitadoPuede(pathname, method = 'GET', search = '') {
  if (!/^(GET|HEAD)$/.test(method)) return false;
  let p = String(pathname || '/');
  try { p = decodeURIComponent(p); } catch (_) { return false; }
  if (p.includes('..') || p.includes('\\') || p.includes('\0')) return false;
  if (!INVITADO_RUTAS.some((re) => re.test(p))) return false;
  const s = skinPedida(search);
  return s === null || SKINS_INVITADO.includes(s);
}

export { b64u };
