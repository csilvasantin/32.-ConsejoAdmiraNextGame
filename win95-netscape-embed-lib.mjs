// Resolución de URLs del Netscape de admira.live/windows95:
// YouTube (vídeo → youtube-nocookie embed; portada/búsqueda → YouTube 95),
// Vimeo, Google Maps y Spotify cuando hay embed oficial; Google Search/home
// se reescribe con igu=1 (cabeceras sin X-Frame-Options) para incrustarlo.
// Gmail, Drive, Accounts y el resto de sitios que bloquean iframe
// (X-Frame-Options / CSP frame-ancestors) salen como página de error Win95
// con «Abrir en ventana nueva». Sin proxies que quiten cabeceras de terceros.
// Se carga también desde windows95/index.html (window.Win95NetscapeEmbed).

const YT_ID = /^[A-Za-z0-9_-]{11}$/;
const YT_HOSTS = /^(?:www\.|m\.|music\.)?(youtube\.com|youtube-nocookie\.com|youtu\.be)$/i;
const VIMEO_HOSTS = /^(?:www\.)?(vimeo\.com|player\.vimeo\.com)$/i;
const SPOTIFY_HOSTS = /^(open|play)\.spotify\.com$/i;
const SPOTIFY_TYPES = /^(track|album|playlist|episode|show|artist)$/;

const BLOCKED_EXACT = new Set([
  't.co',
  'fb.com',
  'chat.openai.com',
  'news.ycombinator.com',
]);

const BLOCKED_SUFFIX = [
  'x.com',
  'twitter.com',
  'github.com',
  'facebook.com',
  'instagram.com',
  'linkedin.com',
  'reddit.com',
  'netflix.com',
  'chatgpt.com',
  'openai.com',
  'discord.com',
  'discordapp.com',
  'whatsapp.com',
  'stackoverflow.com',
  'stackexchange.com',
  'microsoft.com',
  'live.com',
  'office.com',
  'apple.com',
  'icloud.com',
  'paypal.com',
  'tiktok.com',
  'twitch.tv',
  'amazon.com',
  'amazon.es',
  'amazon.de',
  'amazon.fr',
  'amazon.it',
  'amazon.co.uk',
  'amazon.com.mx',
  'amazon.com.br',
  'amazon.co.jp',
  'bing.com',
  'yahoo.com',
  'baidu.com',
  'spotify.com',
];

const GOOGLE_HOST = /(^|\.)google\.[a-z]{2,}(?:\.[a-z]{2})?$/i;

export const ALLOW_EMBED =
  'autoplay; fullscreen; picture-in-picture; clipboard-write; encrypted-media; gyroscope';

export function looksLikeYoutubeVideoId(s) {
  return YT_ID.test(String(s || '').trim());
}

export function parseTimestampToSeconds(t) {
  if (t == null || t === '') return null;
  const raw = String(t).trim();
  if (/^\d+$/.test(raw)) return parseInt(raw, 10);
  const m = raw.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/i);
  if (m && (m[1] || m[2] || m[3])) {
    return (
      parseInt(m[1] || '0', 10) * 3600 +
      parseInt(m[2] || '0', 10) * 60 +
      parseInt(m[3] || '0', 10)
    );
  }
  return null;
}

function safeUrl(input) {
  try {
    const u = new URL(String(input || '').trim());
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
    return u;
  } catch {
    return null;
  }
}

export function bareHost(host) {
  return String(host || '')
    .toLowerCase()
    .replace(/^www\./, '')
    .replace(/^m\./, '')
    .replace(/^mobile\./, '');
}

function hostnameOf(u) {
  return String(u.hostname || '').toLowerCase();
}

export function isYoutubeHost(host) {
  return YT_HOSTS.test(String(host || '').toLowerCase());
}

function youtubeStart(u) {
  const start = parseTimestampToSeconds(u.searchParams.get('start'));
  if (start && start > 0) return start;
  const t = parseTimestampToSeconds(u.searchParams.get('t'));
  if (t && t > 0) return t;
  return null;
}

function youtubeList(u) {
  const list = u.searchParams.get('list');
  return list && /^[\w-]+$/.test(list) ? list : null;
}

function youtubeIdFromPath(u) {
  const host = hostnameOf(u);
  if (/^(?:www\.)?youtu\.be$/i.test(host)) {
    const id = u.pathname.split('/').filter(Boolean)[0] || '';
    return YT_ID.test(id) ? id : null;
  }
  const parts = u.pathname.split('/').filter(Boolean);
  const v = u.searchParams.get('v');
  if (v && YT_ID.test(v)) return v;
  if (!parts.length) return null;
  if (
    (parts[0] === 'embed' ||
      parts[0] === 'shorts' ||
      parts[0] === 'live' ||
      parts[0] === 'v' ||
      parts[0] === 'e') &&
    parts[1] &&
    YT_ID.test(parts[1])
  ) {
    return parts[1];
  }
  return null;
}

export function youtubeEmbedSrc(id, extras) {
  const start = extras && extras.start;
  const list = extras && extras.list;
  const base = id
    ? 'https://www.youtube-nocookie.com/embed/' + encodeURIComponent(id)
    : 'https://www.youtube-nocookie.com/embed/videoseries';
  const params = new URLSearchParams();
  if (list) params.set('list', list);
  if (start && start > 0) params.set('start', String(start));
  const q = params.toString();
  return q ? base + '?' + q : base;
}

function youtubeTarget(u) {
  const id = youtubeIdFromPath(u);
  const list = youtubeList(u);
  const start = youtubeStart(u);
  if (id) {
    return {
      kind: 'embed',
      provider: 'youtube',
      src: youtubeEmbedSrc(id, { start, list }),
      pageUrl: u.toString(),
      videoId: id,
      list: list || null,
      start: start || null,
      title: 'YouTube',
      aspect: '16:9',
    };
  }
  if (list) {
    return {
      kind: 'embed',
      provider: 'youtube',
      src: youtubeEmbedSrc(null, { list, start }),
      pageUrl: u.toString(),
      videoId: null,
      list,
      start: start || null,
      title: 'YouTube',
      aspect: '16:9',
    };
  }
  const q = u.searchParams.get('search_query') || u.searchParams.get('q') || null;
  return {
    kind: 'youtube95',
    provider: 'youtube',
    pageUrl: u.toString(),
    query: q && String(q).trim() ? String(q).trim() : null,
    title: 'YouTube 95',
    searchUrl: q
      ? 'https://www.youtube.com/results?search_query=' + encodeURIComponent(String(q).trim())
      : 'https://www.youtube.com/',
  };
}

function vimeoIdFromPath(u) {
  const parts = u.pathname.split('/').filter(Boolean);
  if (hostnameOf(u).replace(/^www\./, '') === 'player.vimeo.com' && parts[0] === 'video' && /^\d+$/.test(parts[1] || '')) {
    return { id: parts[1], hash: u.searchParams.get('h') || null };
  }
  if (!parts.length) return null;
  if (parts[0] === 'video' && /^\d+$/.test(parts[1] || '')) {
    return { id: parts[1], hash: parts[2] || u.searchParams.get('h') || null };
  }
  const named = ['channels', 'groups', 'album', 'showcase'];
  if (named.includes(parts[0])) {
    const idx = parts[0] === 'groups' ? 3 : 2; // groups/name/videos/ID or channels/name/ID or album/ID/video/ID
    if (parts[0] === 'album' || parts[0] === 'showcase') {
      const vid = parts[2] === 'video' ? parts[3] : null;
      if (vid && /^\d+$/.test(vid)) return { id: vid, hash: null };
    }
    const id = parts[0] === 'groups' ? parts[3] : parts[2];
    if (id && /^\d+$/.test(id)) return { id, hash: null };
  }
  if (/^\d+$/.test(parts[0]) && (!parts[1] || /^[0-9a-f]+$/i.test(parts[1]))) {
    return { id: parts[0], hash: parts[1] || u.searchParams.get('h') || null };
  }
  return null;
}

function vimeoTarget(u) {
  const found = vimeoIdFromPath(u);
  if (!found) {
    return {
      kind: 'blocked',
      provider: 'vimeo',
      pageUrl: u.toString(),
      host: bareHost(hostnameOf(u)),
      title: 'Vimeo',
      reason:
        'La portada de Vimeo no se deja abrir dentro de otra web. Pega el enlace de un vídeo (vimeo.com/número) o ábrela en una ventana nueva.',
    };
  }
  let src = 'https://player.vimeo.com/video/' + found.id;
  const params = new URLSearchParams();
  if (found.hash) params.set('h', found.hash);
  const q = params.toString();
  if (q) src += '?' + q;
  return {
    kind: 'embed',
    provider: 'vimeo',
    src,
    pageUrl: u.toString(),
    videoId: found.id,
    title: 'Vimeo',
    aspect: '16:9',
  };
}

function spotifyTarget(u) {
  const parts = u.pathname.replace(/\/+$/, '').split('/').filter(Boolean);
  if (parts[0] && /^intl-/i.test(parts[0])) parts.shift();
  if (parts[0] === 'embed') parts.shift();
  const type = parts[0];
  const id = parts[1];
  if (!SPOTIFY_TYPES.test(type || '') || !id || !/^[\w]+$/.test(id)) {
    return {
      kind: 'blocked',
      provider: 'spotify',
      pageUrl: u.toString(),
      host: bareHost(hostnameOf(u)),
      title: 'Spotify',
      reason:
        'La portada de Spotify no se deja abrir aquí. Pega el enlace de una canción, álbum o lista (open.spotify.com/track/…) o ábrela en una ventana nueva.',
    };
  }
  return {
    kind: 'embed',
    provider: 'spotify',
    src: 'https://open.spotify.com/embed/' + type + '/' + encodeURIComponent(id),
    pageUrl: u.toString(),
    title: 'Spotify',
    aspect: type === 'track' || type === 'episode' ? 'audio' : 'panel',
  };
}

function isMapsUrl(u) {
  const host = bareHost(hostnameOf(u));
  if (host === 'maps.app.goo.gl') return 'short';
  if (host === 'goo.gl' && u.pathname.startsWith('/maps')) return 'short';
  if (/^maps\.google\.[a-z.]+$/.test(host)) return 'maps';
  if (GOOGLE_HOST.test(host) && /^\/maps(\/|$)/.test(u.pathname)) return 'maps';
  return null;
}

function mapsTarget(u) {
  const kind = isMapsUrl(u);
  if (kind === 'short') {
    return {
      kind: 'blocked',
      provider: 'maps',
      pageUrl: u.toString(),
      host: bareHost(hostnameOf(u)),
      title: 'Google Maps',
      reason:
        'Este enlace corto de Maps no se puede resolver aquí sin seguir redirecciones de terceros. Ábrelo en una ventana nueva.',
    };
  }
  if (u.pathname.includes('/maps/embed') || u.searchParams.get('output') === 'embed') {
    const src = u.protocol === 'http:' ? u.toString().replace(/^http:/, 'https:') : u.toString();
    return {
      kind: 'embed',
      provider: 'maps',
      src,
      pageUrl: u.toString(),
      title: 'Google Maps',
      aspect: '16:9',
    };
  }
  const at = u.pathname.match(/@(-?\d+\.\d+),(-?\d+\.\d+)(?:,(\d+(?:\.\d+)?)z)?/);
  let query = u.searchParams.get('q') || u.searchParams.get('query') || u.searchParams.get('ll');
  let zoom = u.searchParams.get('z');
  if (at) {
    if (!query) query = at[1] + ',' + at[2];
    if (!zoom && at[3]) zoom = String(Math.round(Number(at[3])));
  }
  const place = u.pathname.match(/\/maps\/place\/([^/]+)/);
  const search = u.pathname.match(/\/maps\/search\/([^/]+)/);
  if (!query && place) {
    try { query = decodeURIComponent(place[1].replace(/\+/g, ' ')); } catch { query = place[1]; }
  }
  if (!query && search) {
    try { query = decodeURIComponent(search[1].replace(/\+/g, ' ')); } catch { query = search[1]; }
  }
  if (!query) {
    return {
      kind: 'blocked',
      provider: 'maps',
      pageUrl: u.toString(),
      host: bareHost(hostnameOf(u)),
      title: 'Google Maps',
      reason:
        'La portada de Google Maps no se deja abrir dentro de otra web. Pega un enlace con un lugar o coordenadas, o ábrela en una ventana nueva.',
    };
  }
  let src = 'https://maps.google.com/maps?q=' + encodeURIComponent(query) + '&output=embed';
  if (zoom && /^\d+$/.test(String(zoom))) src += '&z=' + zoom;
  return {
    kind: 'embed',
    provider: 'maps',
    src,
    pageUrl: u.toString(),
    title: 'Google Maps',
    aspect: '16:9',
  };
}

const GOOGLE_BLOCKED_PATH = /^\/(mail|gmail|drive|docs|spreadsheets|presentation|accounts|calendar|contacts|chat|meet|voice|photos)\b/i;

export function isGoogleHost(host) {
  const h = bareHost(host);
  return GOOGLE_HOST.test(h) || GOOGLE_HOST.test(String(host || ''));
}

/** Búsqueda de Google incrustable: igu=1 quita X-Frame-Options (comprobado por curl). */
export function googleSearchUrl(query) {
  const q = String(query || '').trim();
  let url = 'https://www.google.com/search?igu=1';
  if (q) url += '&q=' + encodeURIComponent(q);
  return url;
}

export function googleEmbedUrl(input) {
  const u = typeof input === 'string' ? safeUrl(input) : input;
  if (!u) return googleSearchUrl('');
  const path = u.pathname === '/' || u.pathname === '' ? '/webhp' : u.pathname;
  const out = new URL('https://www.google.com' + path);
  u.searchParams.forEach((v, k) => { if (k !== 'igu') out.searchParams.set(k, v); });
  out.searchParams.set('igu', '1');
  return out.toString();
}

function isGoogleSearchHost(host) {
  const h = bareHost(host);
  return /^google\.[a-z]{2,}(?:\.[a-z]{2})?$/.test(h);
}

function googleTarget(u) {
  if (!isGoogleSearchHost(hostnameOf(u)) || GOOGLE_BLOCKED_PATH.test(u.pathname)) {
    return {
      kind: 'blocked',
      provider: 'google',
      pageUrl: u.toString(),
      host: bareHost(hostnameOf(u)),
      title: bareHost(hostnameOf(u)),
      reason: blockedReason(hostnameOf(u)),
    };
  }
  return {
    kind: 'embed',
    provider: 'google',
    src: googleEmbedUrl(u),
    pageUrl: u.toString(),
    title: 'Google',
    aspect: 'page',
  };
}

export function isKnownBlockedHost(host) {
  const h = bareHost(host);
  if (!h) return false;
  if (isYoutubeHost(host) || isYoutubeHost(h)) return false;
  if (VIMEO_HOSTS.test(host) || VIMEO_HOSTS.test(h)) return false;
  if (SPOTIFY_HOSTS.test(h) || SPOTIFY_HOSTS.test(host)) return false;
  if (h === 'maps.app.goo.gl' || h === 'goo.gl' || /^maps\.google\./.test(h)) return false;
  if (BLOCKED_EXACT.has(h)) return true;
  if (GOOGLE_HOST.test(h)) return true;
  for (const suf of BLOCKED_SUFFIX) {
    if (h === suf || h.endsWith('.' + suf)) return true;
  }
  return false;
}

export function blockedReason(host) {
  const h = bareHost(host);
  return (
    h +
    ' envía X-Frame-Options o CSP frame-ancestors y no se deja abrir dentro de otra web. No quitamos esas cabeceras: ábrela en una ventana nueva.'
  );
}

export function youtubeSearchUrl(query) {
  return 'https://www.youtube.com/results?search_query=' + encodeURIComponent(String(query || '').trim());
}

/**
 * Decide cómo debe abrir el Netscape una URL.
 * @returns {{kind:'embed'|'youtube95'|'blocked'|'iframe', src?:string, pageUrl:string, title?:string, aspect?:string, provider?:string, reason?:string, host?:string, query?:string, searchUrl?:string}}
 */
export function resolveBrowserTarget(input) {
  const u = safeUrl(input);
  if (!u) {
    return {
      kind: 'blocked',
      pageUrl: String(input || ''),
      host: '',
      title: 'Dirección no válida',
      reason: 'Esa dirección no es una URL http(s) válida.',
    };
  }
  const host = hostnameOf(u);
  if (isYoutubeHost(host)) return youtubeTarget(u);
  if (VIMEO_HOSTS.test(host)) return vimeoTarget(u);
  if (SPOTIFY_HOSTS.test(host)) return spotifyTarget(u);
  const maps = isMapsUrl(u);
  if (maps) return mapsTarget(u);
  if (isGoogleHost(host)) return googleTarget(u);
  if (isKnownBlockedHost(host)) {
    return {
      kind: 'blocked',
      pageUrl: u.toString(),
      host: bareHost(host),
      title: bareHost(host),
      reason: blockedReason(host),
    };
  }
  return {
    kind: 'iframe',
    src: u.toString(),
    pageUrl: u.toString(),
    host: bareHost(host),
    title: bareHost(host),
  };
}

/**
 * Interpreta lo que se escribe en la caja de YouTube 95:
 * enlace o id de vídeo, otra URL, o una búsqueda (sin inventar resultados).
 */
export function normalizeYoutube95Input(raw) {
  const t = String(raw || '').trim();
  if (!t) return null;
  if (looksLikeYoutubeVideoId(t)) {
    return { kind: 'video', url: 'https://www.youtube.com/watch?v=' + t };
  }
  let u = t;
  if (!/^https?:\/\//i.test(u) && /^(www\.|m\.|music\.)?(youtube\.com|youtube-nocookie\.com|youtu\.be)\//i.test(u)) {
    u = 'https://' + u;
  }
  if (!/^https?:\/\//i.test(u) && /^(localhost|[^\s/]+\.[a-z]{2,})(:\d+)?(\/\S*)?$/i.test(u)) {
    u = 'https://' + u;
  }
  if (/^https?:\/\//i.test(u)) {
    const r = resolveBrowserTarget(u);
    if (r) {
      const kind = r.kind === 'youtube95' ? 'youtube95' : (r.kind === 'embed' ? 'video' : 'nav');
      return { kind, url: u, target: r };
    }
  }
  return { kind: 'search', url: youtubeSearchUrl(t), query: t };
}

export const BLOCKED_EXACT_HOSTS = BLOCKED_EXACT;
export const BLOCKED_SUFFIX_HOSTS = BLOCKED_SUFFIX;
