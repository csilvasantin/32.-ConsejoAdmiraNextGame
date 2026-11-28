// Netscape de admira.live/windows95 · abrir siempre (encargos #7775 y #7780, Carlos 28-11-2026).
// Lógica pura (sin DOM) para:
//  · decidir cómo se abre una web: embed oficial, iframe, iframe con la extensión «Admira Netscape»
//    o pestaña nueva de Chrome (window.open(url, '_blank') sin features de popup) cuando no se deja incrustar;
//  · detectar la extensión opcional (atributo del <html> + mensaje del content script);
//  · veredicto de «¿se deja incrustar?» a partir de cabeceras (lo usa /api/win95/frame-check).
// Se carga desde windows95/index.html como window.Win95NetscapeChrome.

export const EXT_ATTR = 'data-admira-netscape';
export const EXT_SOURCE = 'admira-netscape-ext';
export const EXT_PING = 'admira-netscape-ping';
export const EXT_ID_NAME = 'Admira Netscape';
export const EXT_ZIP_PATH = '/windows95/extension/admira-netscape.zip';
export const EXT_PAGE_URL = 'https://www.admira.live/windows95/instalar-admira-netscape';
export const POPUP_NAME = 'admiraNetscapeChrome';
const MIN_POPUP = 160;

/** ¿El mensaje viene de nuestro content script (misma página, mismo origen)? */
export function parseExtensionHello(ev, pageOrigin, pageWindow) {
  if (!ev || typeof ev !== 'object') return null;
  if (pageWindow && ev.source !== pageWindow) return null;
  if (pageOrigin && ev.origin !== pageOrigin) return null;
  const d = ev.data;
  if (!d || typeof d !== 'object' || d.source !== EXT_SOURCE) return null;
  if (d.type !== 'hello' && d.type !== 'pong') return null;
  const version = typeof d.version === 'string' ? d.version.slice(0, 20) : '';
  if (!/^\d+(\.\d+){0,3}$/.test(version)) return null;
  return { version };
}

/** Lee el atributo que deja el content script en <html>. */
export function extensionVersionFromAttr(value) {
  const v = typeof value === 'string' ? value.trim() : '';
  return /^\d+(\.\d+){0,3}$/.test(v) ? v : '';
}

/**
 * Modo de apertura de un destino ya resuelto por win95-netscape-embed-lib.
 *  · embed (YouTube/Vimeo/Maps/Spotify/Google igu=1) y youtube95 con vídeo: no cambian (punto 3 del encargo).
 *  · blocked / youtube95 de portada: con extensión → iframe directo; sin ella → pestaña nueva de Chrome.
 *  · iframe (host desconocido): con extensión → iframe; sin ella → «comprobar» (frame-check) y, si no se deja, pestaña nueva de Chrome.
 */
export function decideOpenMode(target, { extension = false, frameVerdict = null } = {}) {
  if (!target || typeof target !== 'object') return { mode: 'iframe', reason: 'sin-destino' };
  if (target.kind === 'embed') return { mode: 'embed', reason: 'embed-oficial' };
  if (target.kind === 'youtube95') {
    return extension
      ? { mode: 'iframe', reason: 'extension', src: target.pageUrl || target.searchUrl || 'https://www.youtube.com/' }
      : { mode: 'youtube95', reason: 'youtube-sin-extension' };
  }
  if (target.kind === 'blocked') {
    return extension
      ? { mode: 'iframe', reason: 'extension', src: target.pageUrl }
      : { mode: 'chrome', reason: 'bloqueada', url: target.pageUrl };
  }
  // iframe / desconocido
  if (extension) return { mode: 'iframe', reason: 'extension' };
  if (frameVerdict && frameVerdict.embeddable === false) {
    return { mode: 'chrome', reason: 'detectada', url: target.pageUrl || target.src };
  }
  if (frameVerdict && frameVerdict.embeddable === true) return { mode: 'iframe', reason: 'comprobada' };
  return { mode: 'check', reason: 'sin-comprobar' };
}

/* ---------------- veredicto de cabeceras (X-Frame-Options / CSP frame-ancestors) ---------------- */

function firstValue(h, name) {
  if (!h) return '';
  if (typeof h.get === 'function') return String(h.get(name) || '');
  const k = Object.keys(h).find((x) => x.toLowerCase() === name.toLowerCase());
  return k ? String(h[k]) : '';
}

/** Valores de frame-ancestors de un CSP (o null si no lo trae). */
export function frameAncestorsOf(csp) {
  const policies = String(csp || '').split(',');
  let found = null;
  for (const pol of policies) {
    for (const part of pol.split(';')) {
      const m = part.trim().match(/^frame-ancestors\s+(.*)$/i);
      if (m) {
        const list = m[1].trim().split(/\s+/).filter(Boolean);
        // varias políticas: manda la más restrictiva → nos quedamos con la primera que prohíba
        if (found === null || list.length === 0 || list[0] === "'none'") found = list;
      }
    }
  }
  return found;
}

export function frameVerdict(headers, embedOrigin = 'https://www.admira.live') {
  const xfo = firstValue(headers, 'x-frame-options').trim();
  const csp = firstValue(headers, 'content-security-policy');
  const fa = frameAncestorsOf(csp);
  let embeddable = true;
  let reason = '';
  if (xfo) {
    const x = xfo.toLowerCase();
    if (/(deny|sameorigin)/.test(x)) { embeddable = false; reason = 'X-Frame-Options: ' + xfo.slice(0, 40); }
    else if (/allow-from/.test(x) && !x.includes(new URL(embedOrigin).host)) { embeddable = false; reason = 'X-Frame-Options: ' + xfo.slice(0, 60); }
  }
  if (embeddable && fa !== null) {
    const host = new URL(embedOrigin).host;
    const ok = fa.some((s) => s === '*' || s === embedOrigin || s === 'https://' + host || s === host || s === 'https:' );
    if (!ok) { embeddable = false; reason = 'CSP frame-ancestors ' + (fa.join(' ').slice(0, 60) || "'none'"); }
  }
  return { embeddable, reason, xfo: xfo.slice(0, 80), frameAncestors: fa ? fa.join(' ').slice(0, 160) : '' };
}

/** Solo https públicos: nada de IP, localhost, puertos raros ni credenciales (anti-SSRF del frame-check). */
export function publicHttpsUrl(raw) {
  let u;
  try { u = new URL(String(raw || '')); } catch { return ''; }
  if (u.protocol !== 'https:') return '';
  if (u.username || u.password) return '';
  if (u.port && u.port !== '443') return '';
  const h = u.hostname.toLowerCase();
  if (!h.includes('.') || h.endsWith('.')) return '';
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(h) || h.includes(':') || h.startsWith('[')) return '';
  if (/(^|\.)(localhost|local|internal|lan|home|corp|intranet|test|invalid)$/.test(h)) return '';
  if (!/^[a-z0-9.-]+$/.test(h)) return '';
  if (u.toString().length > 1000) return '';
  return u.toString();
}

/* ---------------- geometría de la ventana real de Chrome ---------------- */

/**
 * Rectángulo del hueco de contenido en coordenadas de PANTALLA.
 * view: getBoundingClientRect() del #brView (px CSS del viewport, ya con el escalado del CRT).
 * win: window.screenX/Y, outerWidth/Height, innerWidth/Height de la página.
 */
export function viewScreenRect(view, win) {
  const borderX = Math.max(0, Math.round((win.outerWidth - win.innerWidth) / 2));
  const chromeTop = Math.max(0, win.outerHeight - win.innerHeight - borderX);
  return {
    left: Math.round(win.screenX + borderX + view.left),
    top: Math.round(win.screenY + chromeTop + view.top),
    width: Math.round(view.width),
    height: Math.round(view.height),
  };
}

/**
 * Geometría de window.open: width/height son el área de contenido (viewport) de la popup;
 * left/top son de la ventana EXTERIOR, así que se resta el cromado de la propia popup
 * (calibrado con una popup about:blank del mismo origen: outer - inner).
 */
export function popupGeometry(screenRect, popupChrome = { dx: 0, dy: 0 }, screen = null) {
  const dx = Math.max(0, popupChrome.dx || 0);
  const dy = Math.max(0, popupChrome.dy || 0);
  let width = Math.max(MIN_POPUP, screenRect.width);
  let height = Math.max(MIN_POPUP, screenRect.height);
  let left = Math.round(screenRect.left - dx / 2);
  let top = Math.round(screenRect.top - dy + dx / 2);
  if (screen && screen.width && screen.height) {
    const sl = screen.left || 0, st = screen.top || 0;
    width = Math.min(width, screen.width);
    height = Math.min(height, screen.height);
    left = Math.min(Math.max(left, sl), sl + screen.width - width);
    top = Math.min(Math.max(top, st), st + screen.height - height);
  }
  return { left, top, width, height };
}

export function popupFeatures(g) {
  return 'popup=yes,width=' + g.width + ',height=' + g.height + ',left=' + g.left + ',top=' + g.top +
    ',resizable=yes,scrollbars=yes';
}

export function rectChanged(a, b, tol = 2) {
  if (!a || !b) return true;
  return ['left', 'top', 'width', 'height'].some((k) => Math.abs((a[k] || 0) - (b[k] || 0)) > tol);
}

/** Pestaña nueva: window.open(url, target) sin tercer argumento (sin features de popup). Carlos #7780. */
export function externalTabOpen(url) {
  return { url: String(url || ''), target: '_blank', features: '' };
}

/** Texto de estado de la barra de Netscape al abrir fuera. */
export function chromeStatusText(state, host = '') {
  switch (state) {
    case 'tab': return 'Abierto en una pestaña nueva de Chrome' + (host ? ' · ' + host : '');
    case 'connected': return 'Conectado a Chrome' + (host ? ' · ' + host : '');
    case 'behind': return 'Conectado a Chrome (detrás) · pulsa para traerla al frente';
    case 'detached': return 'Chrome abierto sin control (la web separa la ventana) · ' + host;
    case 'blocked': return 'El bloqueador de ventanas ha impedido abrir Chrome';
    case 'closed': return 'Ventana de Chrome cerrada';
    default: return 'Sin ventana de Chrome';
  }
}
