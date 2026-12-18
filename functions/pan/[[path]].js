/*
 * Proxy autenticado /pan/* -> portaventuranext.pages.dev/dmz/* (Carlos, 18-dic-2026, pt1356u:
 * «tengo que tener las dos presentaciones y el lanzamiento de Screensaver sin loginarme dos veces»).
 *
 * Seguridad (fallo cerrado):
 *  - Ya corre detrás de functions/_middleware.js (puerta 401 de www.admira.live).
 *  - Vuelve a comprobar la cookie __Host-admira_puerta (persona, dispositivo vigente, kiosco o agente;
 *    nunca invitado ni anónimo) y exige PAN_BRIDGE_SECRET (>= 32 chars).
 *  - Solo permite rutas de las dos presentaciones y del visor 3D (lista blanca estricta).
 *  - Reescribe /dmz/ -> /pan/ en HTML/JS/CSS/JSON y Location para que todo viva en www.admira.live
 *    con la misma sesión y nunca salte Cloudflare Access de portaventuranext.com.
 */
import { verificar, leerCookie, secretoValido } from '../_puerta.js';
import { vigente } from '../_dispositivos.js';

const UPSTREAM_ORIGIN = 'https://portaventuranext.pages.dev';
const SIN_CACHE = {
  'Cache-Control': 'private, no-store',
  'X-Robots-Tag': 'noindex, nofollow',
  'Referrer-Policy': 'same-origin',
  'X-Content-Type-Options': 'nosniff',
};

export function rutaPermitida(dmzPath, method = 'GET') {
  let p = String(dmzPath || '');
  try { p = decodeURIComponent(p); } catch (_) { return false; }
  if (!p.startsWith('/dmz/') || p.includes('..') || p.includes('\\') || p.includes('\0')) return false;
  if (/^(GET|HEAD)$/.test(method)) {
    return /^\/dmz\/(?:presentacion|presentation|3d)(?:\/|$)/.test(p)
      || p === '/dmz/control/parking-model.js'
      || p === '/dmz/control/zona-videos.json'
      || p === '/dmz/presencia.js'
      || /^\/dmz\/control\/assets\//.test(p);
  }
  return method === 'PUT' && /^\/dmz\/(?:presentacion|presentation)\/api\/?$/.test(p);
}

export function reescribirLocation(loc) {
  if (!loc) return loc;
  return String(loc)
    .replace(/^https:\/\/(?:www\.portaventuranext\.com|portaventuranext\.pages\.dev)\/dmz(\/|$)/i, '/pan$1')
    .replace(/^\/dmz(\/|$)/i, '/pan$1');
}

export function reescribirTexto(texto) {
  return String(texto)
    .replace(/https:\/\/(?:www\.portaventuranext\.com|portaventuranext\.pages\.dev)\/dmz\//gi, '/pan/')
    .replace(/\/dmz\//g, '/pan/');
}


export function inyectarPuenteIdioma(html, dmzPath) {
  const s = String(html || '');
  if (!/^\/dmz\/(?:presentacion|presentation)(?:\/|$)/.test(String(dmzPath || ''))) return s;
  if (s.includes('/assets/pan-idioma-bridge.js')) return s;
  const tag = '<script src="/assets/pan-idioma-bridge.js"></script>';
  if (/<\/body>/i.test(s)) return s.replace(/<\/body>/i, tag + '</body>');
  return s + tag;
}

function esReescribible(ct) {
  return /^(?:text\/(?:html|javascript|css)|application\/(?:javascript|json|x-javascript))/i.test(String(ct || '').trim());
}

function mismoOrigen(request, url) {
  const o = request.headers.get('Origin');
  return !o || o === url.origin;
}

export async function onRequest(context) {
  const { request, env } = context;
  const url = new URL(request.url);
  const fetchImpl = context.fetchImpl || fetch;

  if (!secretoValido(env.PUERTA_FIRMA) || !secretoValido(env.PAN_BRIDGE_SECRET)) {
    return new Response('admira.live · puente sin configurar\n', {
      status: 503,
      headers: { 'Content-Type': 'text/plain; charset=utf-8', ...SIN_CACHE },
    });
  }

  const ahora = Math.floor(Date.now() / 1000);
  let d = await verificar(env.PUERTA_FIRMA, leerCookie(request), ahora, { dispositivo: true, invitado: false });
  if (d && d.t === 'dispositivo' && !(await vigente(env, d))) d = null;
  if (!d) {
    return new Response('Acceso restringido\n', {
      status: 401,
      headers: { 'Content-Type': 'text/plain; charset=utf-8', ...SIN_CACHE },
    });
  }

  const sufijo = url.pathname.replace(/^\/pan/, '');
  const dmzPath = '/dmz' + (sufijo.startsWith('/') ? sufijo : '/' + sufijo);
  if (!rutaPermitida(dmzPath, request.method)) {
    return new Response('Ruta no disponible\n', {
      status: 404,
      headers: { 'Content-Type': 'text/plain; charset=utf-8', ...SIN_CACHE },
    });
  }
  if (request.method === 'PUT') {
    if (d.t !== 'persona' || !mismoOrigen(request, url)) {
      return new Response('Prohibido\n', {
        status: 403,
        headers: { 'Content-Type': 'text/plain; charset=utf-8', ...SIN_CACHE },
      });
    }
  }

  const bridgeUser = d.t === 'persona' ? d.s : (d.t + ':' + d.s);
  const upstreamUrl = UPSTREAM_ORIGIN + dmzPath + url.search;
  const fwdHeaders = new Headers();
  const accept = request.headers.get('Accept');
  if (accept) fwdHeaders.set('Accept', accept);
  const range = request.headers.get('Range');
  if (range) fwdHeaders.set('Range', range);
  const ctReq = request.headers.get('Content-Type');
  if (ctReq && request.method === 'PUT') fwdHeaders.set('Content-Type', ctReq);
  fwdHeaders.set('X-Admira-Bridge-Token', env.PAN_BRIDGE_SECRET);
  fwdHeaders.set('X-Admira-User', bridgeUser);

  const init = {
    method: request.method,
    headers: fwdHeaders,
    redirect: 'manual',
    signal: AbortSignal.timeout(25000),
  };
  if (request.method === 'PUT') init.body = await request.text();

  let upstream;
  try {
    upstream = await fetchImpl(upstreamUrl, init);
  } catch (_) {
    return new Response('PortAventuraNeXT no responde ahora mismo\n', {
      status: 502,
      headers: { 'Content-Type': 'text/plain; charset=utf-8', ...SIN_CACHE },
    });
  }

  const outHeaders = new Headers(upstream.headers);
  outHeaders.delete('set-cookie');
  outHeaders.delete('content-length');
  outHeaders.set('X-Robots-Tag', 'noindex, nofollow');
  outHeaders.set('X-Frame-Options', 'SAMEORIGIN');
  outHeaders.set('Cache-Control', esReescribible(outHeaders.get('Content-Type')) ? 'private, no-store' : 'private, no-cache');
  const csp = outHeaders.get('Content-Security-Policy');
  if (csp) {
    outHeaders.set('Content-Security-Policy', csp.replace(/frame-ancestors\s+'none'/gi, "frame-ancestors 'self'"));
  }
  const loc = outHeaders.get('Location');
  if (loc) outHeaders.set('Location', reescribirLocation(loc));

  if (upstream.status >= 300 && upstream.status < 400) {
    return new Response(null, { status: upstream.status, headers: outHeaders });
  }
  if (request.method === 'HEAD') {
    return new Response(null, { status: upstream.status, headers: outHeaders });
  }
  const ct = outHeaders.get('Content-Type') || '';
  if (esReescribible(ct)) {
    let body = reescribirTexto(await upstream.text());
    if (/^text\/html/i.test(ct.trim())) body = inyectarPuenteIdioma(body, dmzPath);
    return new Response(body, { status: upstream.status, headers: outHeaders });
  }
  return new Response(upstream.body, { status: upstream.status, headers: outHeaders });
}
