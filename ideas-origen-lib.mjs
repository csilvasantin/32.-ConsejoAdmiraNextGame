// Origen del contenido del que nace una idea (Carlos, 30-dic-2026). Solo datos registrados.
export function normalizarOrigen(v) {
  const s = String(v == null ? '' : v).trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  if (['video', 'videos', 'youtube', 'short', 'shorts', 'youtube-short'].includes(s)) return 'video';
  if (['imagen', 'image', 'captura', 'screenshot'].includes(s)) return 'imagen';
  if (['texto', 'text'].includes(s)) return 'texto';
  return '';
}

function tipoUrl(u) {
  let url;
  try { url = new URL(String(u || '')); } catch (_) { return ''; }
  if (!['https:', 'http:'].includes(url.protocol)) return '';
  const h = url.hostname.toLowerCase().replace(/^(www\.|m\.)/, '');
  if (h === 'youtu.be' && url.pathname.length > 1) return 'video';
  if (h === 'youtube.com' && (/^\/(shorts|live|embed)\/[^/]+/.test(url.pathname) || (url.pathname === '/watch' && url.searchParams.get('v')))) return 'video';
  if ((h === 'vimeo.com' || h === 'tiktok.com') && url.pathname.length > 1) return 'video';
  if (/\.(mp4|mov|webm)$/i.test(url.pathname)) return 'video';
  if (/\.(png|jpe?g|webp|gif|heic)$/i.test(url.pathname)) return 'imagen';
  return '';
}

export function origenIdea(i, extra = null) {
  if (!i || typeof i !== 'object') return '';
  const explicito = normalizarOrigen(i.origen);
  if (explicito) return explicito;
  const fuente = String(typeof i.fuente === 'string' ? i.fuente : i.ideaSource || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  if (['email', 'correo', 'e-mail', 'email-captura', 'imagen', 'image', 'captura', 'screenshot'].includes(fuente) || i.emailPrivado === true) return 'imagen';
  const f = normalizarOrigen(fuente);
  if (f) return f;
  if (['manual', 'mensaje', 'chat', 'nota', 'encargo', 'escrito'].includes(fuente)) return 'texto';
  const o = i.original && typeof i.original === 'object' ? i.original : {};
  if (i.shortId || i.youtubeId || i.videoId || o.shortId || o.youtubeId) return 'video';
  for (const u of [o.url, i.fuenteUrl]) { const t = tipoUrl(u); if (t) return t; }
  if (!o.url && !i.fuenteUrl && extra) { const t = tipoUrl(extra.url); if (t) return t; }
  return '';
}
