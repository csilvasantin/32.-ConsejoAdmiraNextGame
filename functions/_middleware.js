/*
 * Puerta de servidor de www.admira.live — ver functions/_puerta.js.
 * Sin cookie válida: las páginas reciben solo la verja de login (401) y el resto 401 sin cuerpo útil.
 */
import {
  FLEET, VIDA, esPublico, verificar, emitir, cookieDe, cookieFuera, leerCookie,
  secretoValido, sha256hex, igual, rutaSegura, dispositivoPuede,
} from './_puerta.js';
import { verificarPase, destinoDe, invitadoPuede } from './_invitado.js';
import { foldAutenticado, tokenFold, canalFold, cookieFold } from './_fold-nube.js';
import { leerDispositivos, sujetoDe, vigente, PCS_DISPOSITIVO } from './_dispositivos.js';
import { emitirSesion, cookieSesion } from '../chat-hilo-lib.mjs';
import {
  CABECERAS_SUPERPROTEGIDA, esRutaSuperprotegida, esAutorizadoSuperprotegido,
  aplicarCabecerasSuperprotegida, pantallaSuperprotegidaHtml,
} from './_zona-superprotegida.js';

const SIN_CACHE = { 'Cache-Control': 'no-store, private', 'X-Robots-Tag': 'noindex, nofollow, noarchive', 'Referrer-Policy': 'no-referrer', 'X-Content-Type-Options': 'nosniff' };

// SEO (Carlos, 28-dic-2026): Google solo puede indexar la portada (/). Todo lo demás lleva noindex, y las rutas que no
// existen responden 404 real (antes la puerta daba 401 a cualquier ruta inventada, p. ej. /dxxihumn/tgm-panel-survey-login,
// y el fallback SPA de Pages daba 200 con index.html en /api/* o /favicon.ico).
const NOINDEX = 'noindex, nofollow, noarchive';
const CANONICA = 'https://www.admira.live/';
const esPortada = (ruta) => ruta === '/' || ruta === '/index.html';

function noEncontrado(request) {
  const html = '<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="robots" content="noindex,nofollow,noarchive"><title>admira.live · página no encontrada</title></head><body><p>404 · página no encontrada</p><p><a href="/">admira.live</a></p></body></html>';
  return new Response(request.method === 'HEAD' ? null : html, {
    status: 404,
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': NOINDEX, 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' },
  });
}

// El fallback SPA de Pages devuelve index.html (200) para cualquier fichero que no existe.
// Se reconoce porque el cuerpo es la portada y la ruta pedida no es la portada.
async function esFallbackPortada(res, ruta) {
  if (res.status !== 200 || esPortada(ruta)) return false;
  if (!/text\/html/i.test(res.headers.get('Content-Type') || '')) return false;
  try { return (await res.clone().text()).includes('id="papel-halos" class="papel-halos"'); } catch (_) { return false; }
}

// Rutas servidas solo por Functions (sin fichero estático): ASSETS daría 404 aunque existan.
const RUTAS_FUNCION = [/^\/fold-mix(?:\/.*)?$/, /^\/hackeo\/?$/, /^\/13rue\/api\/hablar\/?$/, /^\/hub(?:\/|$)/, /^\/pan(?:\/|$)/];

async function existeRuta(env, url) {
  const ruta = url.pathname;
  if (RUTAS_FUNCION.some((re) => re.test(ruta))) return true;
  // /win95/ es el mismo escritorio que /windows95/ (alias). ASSETS puede devolver 404 en la barra final.
  if (esAliasWin95(ruta)) return true;
  const assets = env && env.ASSETS;
  if (!assets || typeof assets.fetch !== 'function') return true; // sin ASSETS no se puede saber: se mantiene la verja
  try {
    const r = await assets.fetch(new Request(url.origin + ruta + url.search, { method: 'GET', redirect: 'manual' }));
    if (r.status === 404) return false;
    if (await esFallbackPortada(r, ruta)) return false;
    return true;
  } catch (_) { return true; }
}

// Portada pública mínima (Carlos, 28-dic-2026): sin sesión, `/` responde 200 con esta página indexable y la misma
// verja de acceso (ADMIRA_PUERTA + auth-gate.js). No incluye nada del HTML privado de index.html.
export const portadaPublicaHtml = (version) => `<!doctype html>
<html lang="es"><head><meta charset="utf-8">
<meta name="referrer" id="admira-google-referrer" content="strict-origin">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>admira.live · Consejo AdmiraNeXT</title>
<meta name="description" content="admira.live es el espacio de trabajo del Consejo AdmiraNeXT de Admira: consejeros y agentes que colaboran con el equipo. Acceso restringido con cuenta autorizada.">
<meta name="robots" content="index,follow">
<link rel="canonical" href="https://www.admira.live/">
<style>html,body{margin:0;min-height:100%;background:#070401;color:#d9b77a;font:15px/1.6 ui-monospace,Menlo,monospace}main{max-width:640px;margin:0 auto;padding:12vh 24px;text-align:center}h1{font-size:28px;letter-spacing:.04em;margin:0 0 16px}p{margin:0 0 14px}</style>
<script>window.ADMIRA_PUERTA=1;</script>
<script src="/auth-gate.js?v=puerta-${version}"></script>
</head><body><main>
<h1>admira.live</h1>
<p>Espacio de trabajo del Consejo AdmiraNeXT de Admira, donde los consejeros y los agentes colaboran con el equipo.</p>
<p>admira.live · acceso restringido</p>
</main></body></html>`;

function portadaPublica(request, env) {
  const version = String(env.CF_PAGES_COMMIT_SHA || '20261120').replace(/[^A-Za-z0-9]/g, '').slice(0, 12) || '20261120';
  return new Response(request.method === 'HEAD' ? null : portadaPublicaHtml(version), {
    status: 200,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store, private',
      'X-Robots-Tag': 'index, follow',
      'Link': `<${CANONICA}>; rel="canonical"`,
      'Referrer-Policy': 'no-referrer',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

function conNoindex(res) {
  if (res.status === 101) return res;
  const out = new Response(res.body, res);
  out.headers.set('X-Robots-Tag', NOINDEX);
  return out;
}



function json(datos, status = 200, extra = {}) {
  return new Response(JSON.stringify(datos), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', ...SIN_CACHE, ...extra } });
}

// La verja pide auth-gate.js con una URL propia de cada despliegue: la zona cachea 4 h en el navegador
// y una copia vieja (sin la lógica de la puerta) dejaría la pantalla en blanco.
export const verjaHtml = (version) => `<!doctype html>
<html lang="es"><head><meta charset="utf-8">
<meta name="referrer" id="admira-google-referrer" content="strict-origin">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="robots" content="noindex,nofollow">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="apple-mobile-web-app-title" content="Win95">
<link rel="apple-touch-icon" sizes="180x180" href="/windows95/icons/apple-touch-icon-180.png">
<link rel="manifest" href="/windows95/manifest.webmanifest">
<title>admira.live · acceso</title>
<style>html,body{margin:0;height:100%;background:#070401;color:#d9b77a;font:14px/1.5 ui-monospace,Menlo,monospace}main{display:flex;height:100%;align-items:center;justify-content:center;text-align:center}</style>
<script>window.ADMIRA_PUERTA=1;</script>
<script src="/auth-gate.js?v=puerta-${version}"></script>
<script src="/windows95/pwa-sesion.js?v=20270102-pwa1"></script>
</head><body><main><p>admira.live · acceso restringido</p></main></body></html>`;

// Navegador que envía un formulario o navega: Chrome manda Sec-Fetch-* y Accept text/html. Los procesos de máquina no.
function esNavegador(request) {
  const modo = String(request.headers.get('Sec-Fetch-Mode') || '').toLowerCase();
  const dest = String(request.headers.get('Sec-Fetch-Dest') || '').toLowerCase();
  if (modo === 'navigate' || dest === 'document') return true;
  return (request.headers.get('Accept') || '').includes('text/html');
}
// Página (documento) de Win95: el escritorio y sus .html. No incluye JS, CSS, imágenes ni JSON.
function esPaginaWin95(pathname, request) {
  if (!/^(GET|HEAD)$/.test(request.method)) return false;
  let p = String(pathname || '/');
  try { p = decodeURIComponent(p); } catch (_) { return true; }
  if (!/^\/(?:windows95|win95)(?:\/|$)/.test(p)) return false;
  return quierePagina(request, p);
}
function esAliasWin95(pathname) {
  return /^\/win95\/?$/.test(String(pathname || ''));
}

function quierePagina(request, pathname) {
  if (!/^(GET|HEAD)$/.test(request.method)) return false;
  const accept = request.headers.get('Accept') || '';
  if (accept.includes('text/html')) return true;
  return pathname.endsWith('/') || pathname.endsWith('.html') || !/\.[A-Za-z0-9]{1,8}$/.test(pathname);
}

function mismoOrigen(request, url) {
  return (request.headers.get('Origin') || '') === url.origin;
}


// Código de un solo uso para pasar la sesión del navegador a la app de la pantalla de inicio (iPhone PWA).
const PWA_ALFABETO = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const PWA_TTL = 300;
function pwaAlmacen(env) {
  const kv = env && (env.RECORTE_KV || env.CONSUMOS_KV);
  if (kv) return {
    get: (k) => kv.get(k),
    put: (k, v) => kv.put(k, v, { expirationTtl: PWA_TTL + 60 }),
    del: (k) => kv.delete(k),
  };
  const r2 = env && env.OJOS_R2;
  if (r2) return {
    get: async (k) => { const o = await r2.get('pwa-sesion/' + k); return o ? await o.text() : null; },
    put: (k, v) => r2.put('pwa-sesion/' + k, v),
    del: (k) => r2.delete('pwa-sesion/' + k),
  };
  return null;
}
function pwaNormalizar(c) { return String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); }
function pwaNuevoCodigo() {
  const b = new Uint8Array(8);
  crypto.getRandomValues(b);
  let s = '';
  for (const x of b) s += PWA_ALFABETO[x % PWA_ALFABETO.length];
  return s;
}
async function pwaCodigo(request, env, secreto) {
  if (request.method !== 'POST') return json({ ok: false, error: 'method' }, 405, { Allow: 'POST' });
  if (!mismoOrigen(request, new URL(request.url))) return json({ ok: false, error: 'origin' }, 403);
  const d = await verificar(secreto, leerCookie(request));
  if (!d || (d.t !== 'persona' && d.t !== 'kiosco')) return json({ ok: false, error: 'Inicia sesión primero.' }, 401);
  const store = pwaAlmacen(env);
  if (!store) return json({ ok: false, error: 'No hay almacenamiento para el código.' }, 503);
  const codigo = pwaNuevoCodigo();
  const clave = 'pwa:' + await sha256hex(codigo);
  await store.put(clave, JSON.stringify({ t: d.t, s: d.s, exp: Date.now() + PWA_TTL * 1000 }));
  return json({ ok: true, codigo: codigo.slice(0, 4) + '-' + codigo.slice(4), caducaEn: PWA_TTL }, 200, SIN_CACHE);
}
async function pwaCanje(request, env, secreto) {
  if (request.method !== 'POST') return json({ ok: false, error: 'method' }, 405, { Allow: 'POST' });
  if (!mismoOrigen(request, new URL(request.url))) return json({ ok: false, error: 'origin' }, 403);
  let codigo = '';
  try { codigo = pwaNormalizar(((await request.json()) || {}).codigo); } catch (_) {}
  if (codigo.length !== 8) return json({ ok: false, error: 'Código no válido.' }, 400);
  const store = pwaAlmacen(env);
  if (!store) return json({ ok: false, error: 'No hay almacenamiento para el código.' }, 503);
  const clave = 'pwa:' + await sha256hex(codigo);
  const raw = await store.get(clave);
  if (!raw) return json({ ok: false, error: 'Código no válido o ya usado.' }, 401);
  await store.del(clave);
  let d = null;
  try { d = JSON.parse(raw); } catch (_) {}
  if (!d || !(d.exp > Date.now()) || (d.t !== 'persona' && d.t !== 'kiosco')) return json({ ok: false, error: 'Código caducado.' }, 401);
  const c = await emitir(secreto, d.t, d.s);
  return json({ ok: true, tipo: d.t }, 200, { 'Set-Cookie': cookieDe(c.valor, c.maxAge), ...SIN_CACHE });
}

const CANJE_COOKIE = '__Host-admira_canje';
function leerCookieNombre(request, nombre) {
  for (const parte of String(request.headers.get('Cookie') || '').split(';')) {
    const i = parte.indexOf('=');
    if (i > 0 && parte.slice(0, i).trim() === nombre) return parte.slice(i + 1).trim();
  }
  return '';
}

async function puerta(context, url, secreto) {
  const { request, env } = context;
  const ruta = url.pathname;
  if (ruta === '/puerta/entrar') {
    if (request.method !== 'POST') return json({ ok: false, error: 'method' }, 405, { Allow: 'POST' });
    if (!mismoOrigen(request, url)) return json({ ok: false, error: 'origin' }, 403);
    let ticket = '';
    try { ticket = String(((await request.json()) || {}).ticket || ''); } catch (_) {}
    if (!/^[A-Za-z0-9_-]{32,128}$/.test(ticket)) return json({ ok: false, error: 'ticket' }, 400);
    let email = '';
    try {
      const r = await fetch(FLEET + '/api/auth/yokup-ticket/consume', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ticket }),
        redirect: 'manual', signal: AbortSignal.timeout(10000),
      });
      const d = r.ok ? await r.json() : null;
      email = d && d.ok === true && typeof d.email === 'string' ? d.email.trim().toLowerCase() : '';
    } catch (_) { return json({ ok: false, error: 'fleet_no_disponible' }, 503); }
    if (!/^[^\s@]+@[^\s@]+$/.test(email)) return json({ ok: false, error: 'ticket' }, 401);
    const c = await emitir(secreto, 'persona', email);
    const headers = { 'Set-Cookie': cookieDe(c.valor, c.maxAge) };
    const chat = await emitirSesion(env, email);
    const res = json({ ok: true, tipo: 'persona' }, 200, headers);
    if (chat) res.headers.append('Set-Cookie', cookieSesion(chat.valor, Math.floor((chat.exp - Date.now()) / 1000)));
    return res;
  }
  if (ruta === '/puerta/canje') {
    // Login sin relay (Carlos, 16-dic-2026: «no podemos depender de equipos, por eso lo tenemos todo en Cloudflare»).
    // El Worker admira-auth-edge canjea el código de Google en /auth/handoff y deja un vale de un solo uso
    // en la cookie HttpOnly __Host-admira_canje. Aquí se cambia ese vale, servidor a servidor, por la cookie
    // de www __Host-admira_puerta (tipo persona). No interviene ningún equipo de la flota.
    if (!/^(GET|HEAD)$/.test(request.method)) return json({ ok: false, error: 'method' }, 405, { Allow: 'GET, HEAD' });
    const vale = leerCookieNombre(request, CANJE_COOKIE);
    const fuera = CANJE_COOKIE + '=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax';
    const fallo = () => new Response(null, { status: 303, headers: { Location: '/?acceso=reintentar', 'Set-Cookie': fuera, ...SIN_CACHE } });
    if (!/^[A-Za-z0-9_-]{40,80}$/.test(vale)) return fallo();
    let d = null;
    try {
      // 16-dic-2026 (#8279): un fetch de Pages a su propia zona va directo al origen y se salta la
      // ruta del Worker (comprobado con wrangler tail: nunca llegaba). Por eso se usa el service
      // binding AUTH_EDGE (Pages → admira-auth-edge); el fetch público queda solo de reserva.
      const init = {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ticket: vale }),
        redirect: 'manual', signal: AbortSignal.timeout(8000),
      };
      const destinoCanje = 'https://www.admira.live/auth/handoff/canje';
      const r = env.AUTH_EDGE && typeof env.AUTH_EDGE.fetch === 'function'
        ? await env.AUTH_EDGE.fetch(destinoCanje, init)
        : await fetch(destinoCanje, init);
      d = r.ok ? await r.json() : null;
    } catch (_) { return fallo(); }
    const email = d && typeof d.email === 'string' ? d.email.trim().toLowerCase() : '';
    if (!/^[^\s@]+@[^\s@]+$/.test(email)) return fallo();
    const c = await emitir(secreto, 'persona', email);
    const regreso = rutaSegura(typeof d.returnPath === 'string' ? d.returnPath : '/');
    // Solo el canje interno ya autenticado puede pedir este salto. Nunca se toma
    // el destino ni el código de la URL del navegador. La web conserva su cookie
    // incluso si el relay no responde; el relay aún debe validar sesión y superuser.
    const control = /^\/(control|hackeo)(?:\/|[?#]|$)/.test(regreso);
    const fleetCode = typeof d.fleetCode === 'string' && /^[A-Za-z0-9_-]{40,80}$/.test(d.fleetCode) ? d.fleetCode : '';
    const destino = control && fleetCode ? 'https://fleet.admira.live/api/auth/handoff?code=' + encodeURIComponent(fleetCode) : regreso;
    const res = new Response(null, { status: 303, headers: { Location: destino, 'Set-Cookie': cookieDe(c.valor, c.maxAge), ...SIN_CACHE } });
    res.headers.append('Set-Cookie', fuera);
    const chat = await emitirSesion(env, email);
    if (chat) res.headers.append('Set-Cookie', cookieSesion(chat.valor, Math.floor((chat.exp - Date.now()) / 1000)));
    return res;
  }
  if (ruta === '/puerta/agente') {
    if (request.method !== 'POST') return json({ ok: false, error: 'method' }, 405, { Allow: 'POST' });
    const auth = request.headers.get('Authorization') || '';
    if (!/^Bearer\s+\S{16,512}$/i.test(auth)) return json({ ok: false, error: 'clave' }, 401);
    let d = null;
    try {
      const r = await fetch(FLEET + '/api/auth/agente', {
        method: 'POST', headers: { Authorization: auth, 'X-Agente': String(request.headers.get('X-Agente') || 'agente').slice(0, 40) },
        redirect: 'manual', signal: AbortSignal.timeout(15000),
      });
      d = r.ok ? await r.json() : null;
    } catch (_) { return json({ ok: false, error: 'fleet_no_disponible' }, 503); }
    if (!(d && d.ok === true && d.agent === true && d.readOnly === true)) return json({ ok: false, error: 'clave' }, 401);
    const c = await emitir(secreto, 'agente', String(d.name || 'agente'));
    return json({ ok: true, tipo: 'agente', readOnly: true }, 200, { 'Set-Cookie': cookieDe(c.valor, c.maxAge) });
  }
  if (ruta === '/puerta/kiosco') {
    if (request.method !== 'GET') return json({ ok: false, error: 'method' }, 405, { Allow: 'GET' });
    const k = url.searchParams.get('k') || '';
    const huellas = String(env.PUERTA_KIOSCO_SHA256 || '').split(',').map((x) => x.trim().toLowerCase()).filter((x) => /^[0-9a-f]{64}$/.test(x));
    const h = k.length >= 32 && k.length <= 256 ? await sha256hex(k) : '';
    const n = h ? huellas.findIndex((x) => igual(x, h)) : -1;
    if (n < 0) return new Response('Llave de kiosco no válida\n', { status: 401, headers: { 'Content-Type': 'text/plain; charset=utf-8', ...SIN_CACHE } });
    const c = await emitir(secreto, 'kiosco', 'kiosco-' + (n + 1));
    return new Response(null, { status: 303, headers: { Location: rutaSegura(url.searchParams.get('a')), 'Set-Cookie': cookieDe(c.valor, c.maxAge), ...SIN_CACHE } });
  }
  if (ruta === '/puerta/invitado') {
    // Pase de invitado de los enlaces de admiranext.com (8-dic-2026): GET con el pase firmado en p=. El pase se canjea
    // por una cookie de solo lectura de Win95 y la respuesta redirige a una ruta FIJA sin el pase en la URL.
    if (!/^(GET|HEAD)$/.test(request.method)) return json({ ok: false, error: 'method' }, 405, { Allow: 'GET, HEAD' });
    const p = url.searchParams.get('p') || '';
    const d = await verificarPase(p, env);
    if (!d) return new Response('Pase de invitado no válido o caducado\n', { status: 401, headers: { 'Content-Type': 'text/plain; charset=utf-8', ...SIN_CACHE } });
    const c = await emitir(secreto, 'invitado', 'win95-' + d.skin);
    // La cookie nunca vive más que el pase.
    const maxAge = Math.max(0, Math.min(c.maxAge, d.exp - Math.floor(Date.now() / 1000)));
    return new Response(null, { status: 303, headers: { Location: destinoDe(d.skin), 'Set-Cookie': cookieDe(c.valor, maxAge), ...SIN_CACHE } });
  }
  if (ruta === '/puerta/dispositivo') {
    // Entrada de un AdmiraNeXT con su llave de dispositivo (t1306u). POST con la llave en el CUERPO (nunca en la URL).
    if (request.method !== 'POST') return json({ ok: false, error: 'method' }, 405, { Allow: 'POST' });
    const texto = await request.text();
    if (texto.length > 2048) return json({ ok: false, error: 'cuerpo' }, 413);
    let campos = {};
    if (/json/i.test(request.headers.get('Content-Type') || '')) { try { campos = JSON.parse(texto) || {}; } catch (_) { campos = {}; } }
    else campos = Object.fromEntries(new URLSearchParams(texto));
    const pc = String(campos.pc || ''), k = String(campos.k || '');
    const reg = PCS_DISPOSITIVO.includes(pc) ? (await leerDispositivos(env))[pc] : null;
    const h = k.length >= 32 && k.length <= 256 ? await sha256hex(k) : '';
    if (!reg || !h || !igual(reg.h, h)) return new Response('Llave de dispositivo no válida\n', { status: 401, headers: { 'Content-Type': 'text/plain; charset=utf-8', ...SIN_CACHE } });
    const a = String(campos.a || '/windows95/');
    const destino = /^\/windows95(?:\/|\?|$)/.test(a) && rutaSegura(a) === a ? a : '/windows95/';
    // Carlos, 31-dic-2026 (MTT-71): Win95 solo se abre con la cuenta personal de Google. Si quien llama es un navegador
    // (el formulario local de arranque del AdmiraNeXT), NO se emite cookie de dispositivo: pisaría la cookie de persona
    // de Carlos (el POST desde file:// no la trae, así que no se puede saber si existe). Se redirige a Win95 tal cual:
    // con sesión de persona entra; sin ella, la verja pide Google. Los procesos de máquina (hackeo-escucha, ojos,
    // verticales) no son navegadores y siguen recibiendo su cookie de dispositivo para las APIs.
    if (esNavegador(request)) {
      return new Response(null, { status: 303, headers: { Location: destino, ...SIN_CACHE } });
    }
    const c = await emitir(secreto, 'dispositivo', sujetoDe(pc, reg.gen));
    return new Response(null, { status: 303, headers: { Location: destino, 'Set-Cookie': cookieDe(c.valor, c.maxAge), ...SIN_CACHE } });
  }
  if (ruta === '/puerta/pwa-codigo') return pwaCodigo(request, env, secreto);
  if (ruta === '/puerta/pwa-canje') return pwaCanje(request, env, secreto);
  if (ruta === '/puerta/salir') {
    const h = { Location: '/', 'Set-Cookie': cookieFuera(), ...SIN_CACHE };
    const res = new Response(null, { status: 303, headers: h });
    res.headers.append('Set-Cookie', cookieSesion('', 0));
    const fold = tokenFold(request);
    if (fold) {
      await canalFold(env, fold.equipo, 'salir', { token: fold.token });
      res.headers.append('Set-Cookie', cookieFold());
    }
    return res;
  }
  if (ruta === '/puerta/estado') {
    const d = await verificar(secreto, leerCookie(request), undefined, { dispositivo: true, invitado: true });
    if (d && d.t === 'dispositivo' && !(await vigente(env, d))) return json({ ok: false });
    return json(d ? { ok: true, tipo: d.t, hasta: d.x } : { ok: false });
  }
  return json({ ok: false, error: 'no encontrado' }, 404);
}

function privada(res) {
  const out = new Response(res.body, res);
  const cc = out.headers.get('Cache-Control') || '';
  if (!/no-store/i.test(cc)) {
    const resto = cc.split(',').map((x) => x.trim()).filter((x) => x && !/^(public|private|s-maxage=.*)$/i.test(x));
    out.headers.set('Cache-Control', ['private', ...(resto.length ? resto : ['no-cache'])].join(', '));
  }
  return out;
}

export async function onRequest(context) {
  const { request, env } = context;
  const url = new URL(request.url);
  const secreto = env.PUERTA_FIRMA;
  if (url.pathname.startsWith('/puerta/')) {
    if (!secretoValido(secreto)) return json({ ok: false, error: 'puerta sin configurar' }, 503);
    return puerta(context, url, secreto);
  }
  if (url.pathname === '/sitemap.xml' && /^(GET|HEAD)$/.test(request.method)) {
    const xml = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>https://www.admira.live/</loc></url>\n</urlset>\n';
    return new Response(request.method === 'HEAD' ? null : xml, { status: 200, headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=3600', 'X-Content-Type-Options': 'nosniff' } });
  }
  if (esPublico(url.pathname)) {
    // La verja siempre trae auth-gate.js fresco (no-store pasa por encima del TTL de navegador de la zona).
    if (url.pathname === '/auth-gate.js' && (url.searchParams.get('v') || '').startsWith('puerta-')) {
      const base = await context.next();
      const r = new Response(base.body, base);
      r.headers.set('Cache-Control', 'no-store');
      r.headers.delete('ETag');
      return conNoindex(r);
    }
    const pub = await context.next();
    if (pub.status === 404 || await esFallbackPortada(pub, url.pathname)) return noEncontrado(request);
    return conNoindex(pub);
  }
  // Sin secreto la puerta no abre (falla cerrada): nunca se sirve el sitio sin comprobar.
  if (!secretoValido(secreto)) return new Response('admira.live · puerta sin configurar\n', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8', ...SIN_CACHE } });
  const ahora = Math.floor(Date.now() / 1000);
  let d = await verificar(secreto, leerCookie(request), ahora, { dispositivo: true, invitado: true });
  if (d && d.t === 'dispositivo') {
    // Cookie de dispositivo: solo lo que necesita el hackeo de Win95, y solo si su equipo sigue dado de alta (revocable).
    if (!dispositivoPuede(url.pathname, request.method) || !(await vigente(env, d))) d = null;
    // Carlos, 31-dic-2026: dentro de Win95 siempre se está con el usuario de Carlos. Una sesión de equipo sola no abre
    // el escritorio ni las páginas de Win95: se sirve la verja con el login de Google. Los recursos (JS, corpus) siguen.
    else if (esPaginaWin95(url.pathname, request)) d = null;
  }
  if (d && d.t === 'invitado') {
    // Cookie de invitado (pase de admiranext.com): solo lectura de Win95 con sus cinco skins; nada más.
    if (!invitadoPuede(url.pathname, request.method, url.search)) d = null;
  }
  const superprotegida = esRutaSuperprotegida(url.pathname);
  // Credencial propia de cada Fold: solo abre su player y el canal de ese móvil.
  if (!d && !superprotegida && (url.pathname === '/fold-mix' || url.pathname.startsWith('/fold-mix/')) &&
      tokenFold(request)) {
    const fold = await foldAutenticado(request, env);
    if (fold) {
      const base = await context.next();
      if (base.status === 101) return base;
      return conNoindex(privada(base));
    }
  }
  if (!d && !superprotegida && /^(GET|HEAD)$/.test(request.method)) {
    // Ruta inexistente: 404 real aunque no haya sesión, para que Google la retire.
    // Se pregunta solo al almacén de estáticos (env.ASSETS), nunca a context.next(): así no se ejecuta
    // ninguna Function ni se lee contenido protegido antes de autenticar.
    if (!(await existeRuta(env, url))) return noEncontrado(request);
  }
  if (url.pathname === '/index.html' && /^(GET|HEAD)$/.test(request.method)) {
    return new Response(null, { status: 301, headers: { Location: '/' + url.search, 'X-Robots-Tag': NOINDEX } });
  }
  if (!d && url.pathname === '/' && /^(GET|HEAD)$/.test(request.method)) {
    // Sin sesión válida (tampoco invitado ni dispositivo, que no alcanzan `/`): portada pública mínima indexable.
    return portadaPublica(request, env);
  }
  if (!d) {
    const version = String(env.CF_PAGES_COMMIT_SHA || '20261120').replace(/[^A-Za-z0-9]/g, '').slice(0, 12) || '20261120';
    if (superprotegida) {
      if (quierePagina(request, url.pathname)) {
        return new Response(request.method === 'HEAD' ? null : pantallaSuperprotegidaHtml(version, { denegado: false }), {
          status: 401,
          headers: { 'Content-Type': 'text/html; charset=utf-8', ...CABECERAS_SUPERPROTEGIDA },
        });
      }
      return new Response('Zona Superprotegida · Acceso restringido\n', {
        status: 401,
        headers: { 'Content-Type': 'text/plain; charset=utf-8', ...CABECERAS_SUPERPROTEGIDA },
      });
    }
    if (quierePagina(request, url.pathname)) {
      return new Response(request.method === 'HEAD' ? null : verjaHtml(version), { status: 401, headers: { 'Content-Type': 'text/html; charset=utf-8', ...SIN_CACHE } });
    }
    return new Response('Acceso restringido\n', { status: 401, headers: { 'Content-Type': 'text/plain; charset=utf-8', ...SIN_CACHE } });
  }
  if (superprotegida && !esAutorizadoSuperprotegido(d)) {
    const version = String(env.CF_PAGES_COMMIT_SHA || '20261120').replace(/[^A-Za-z0-9]/g, '').slice(0, 12) || '20261120';
    if (quierePagina(request, url.pathname)) {
      return new Response(request.method === 'HEAD' ? null : pantallaSuperprotegidaHtml(version, { denegado: true }), {
        status: 403,
        headers: { 'Content-Type': 'text/html; charset=utf-8', ...CABECERAS_SUPERPROTEGIDA },
      });
    }
    return new Response('Zona Superprotegida · Acceso denegado\n', {
      status: 403,
      headers: { 'Content-Type': 'text/plain; charset=utf-8', ...CABECERAS_SUPERPROTEGIDA },
    });
  }
  let base;
  if (esAliasWin95(url.pathname) && /^(GET|HEAD)$/.test(request.method) && env && env.ASSETS) {
    const destino = new URL(request.url);
    destino.pathname = '/windows95/';
    base = await env.ASSETS.fetch(new Request(destino.toString(), request));
  } else {
    base = await context.next();
  }
  // WebSocket ya aceptado (101, p. ej. /api/win95/omarchy): se devuelve tal cual; reenvolverlo podría perder el socket.
  if (base.status === 101) return base;
  if (/^(GET|HEAD)$/.test(request.method) && (base.status === 404 || await esFallbackPortada(base, url.pathname))) return noEncontrado(request);
  const res = conNoindex(superprotegida ? aplicarCabecerasSuperprotegida(base) : privada(base));
  // Renovación deslizante: a mitad de vida se reemite (sin pasar nunca del tope desde el login).
  const vida = VIDA[d.t];
  if (d.t !== 'invitado' && d.x - ahora < vida.renovar / 2 && ahora - d.i < vida.tope) {   // el invitado no se renueva: nunca vive más que su pase
    const c = await emitir(secreto, d.t, d.s, d.i, ahora);
    if (c.maxAge > 0) res.headers.append('Set-Cookie', cookieDe(c.valor, c.maxAge));
  }
  return res;
}
