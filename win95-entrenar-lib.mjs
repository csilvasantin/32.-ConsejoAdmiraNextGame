/**
 * Entrenar consejero (Carlos, 10-dic-2026 · Demo Ventiladores, modo Entreno):
 * «coger vídeos nuevos de la especialidad del consejero en YouTube a través del AdmiraStudio importer y llevarlos
 * al Stock de admira.studio para poder luego reproducirlos en el ventilador».
 *
 * Cadena completa (sin claves en el cliente):
 *   1. /api/win95/entrenar?tag=csilva busca en YouTube la especialidad (ESPECIALIDADES_CONSEJEROS de
 *      win95-emision-lib.mjs). Con el secreto YOUTUBE_API_KEY usa YouTube Data API v3; sin él lee la página pública
 *      de resultados (ytInitialData), igual que haría un navegador. Quita los vídeos que ya están en el Stock.
 *   2. Se eligen candidatos (por defecto los RECOMENDADOS mejores) y cada uno se manda a AdmiraStudioImporter con el
 *      MISMO handoff que usa la extensión de Chrome (stock.html?importSource=chrome&importUrl=…&importTags=…):
 *      admira.studio reutiliza su flujo yt-dlp → Stock con la sesión de quien lo abre. Etiqueta = hashtag del consejero.
 *   3. El Stock con ese tag sale en admira.tv /api/emision?screen=virtual-win95&tag=<hashtag> y, con «Releer playlist»,
 *      en los 6 ventiladores de contenido.
 * Este módulo es puro (sin DOM ni red): lo usan la función del servidor, la ventana del Win95 y los tests.
 */
export const STUDIO_STOCK = 'https://www.admira.studio/stock.html';
export const TAG_ENTRENO = 'entrenar-consejero';
export const MAX_CANDIDATOS = 15;
export const RECOMENDADOS = 4;          // «por defecto los 3–6 mejores»
export const MAX_IMPORTAR = 6;          // tope por tanda
export const DURACION_MIN = 20;         // s: fuera clips mudos/teasers
export const DURACION_MAX = 15 * 60;    // s: un ventilador no es un cine
export const ESPERA_IMPORT_MS = 8 * 60 * 1000; // por vídeo; luego se pasa al siguiente

/** Periodos de «vídeos nuevos» → filtro `sp` de la búsqueda pública de YouTube (tipo vídeo) y días para la Data API. */
export const PERIODOS = Object.freeze({
  semana: { sp: 'EgQIAxAB', dias: 7, txt: 'última semana' },
  mes: { sp: 'EgQIBBAB', dias: 31, txt: 'último mes' },
  'año': { sp: 'EgQIBRAB', dias: 365, txt: 'último año' },
});
export const PERIODO_DEFECTO = 'año';
export function periodoValido(p) { return Object.prototype.hasOwnProperty.call(PERIODOS, p) ? p : PERIODO_DEFECTO; }

/** Id de vídeo de YouTube (11 caracteres) de una URL o de una miniatura i.ytimg/img.youtube; '' si no hay. */
export function idYoutube(raw) {
  const s = String(raw || '');
  const m = s.match(/(?:youtube\.com\/(?:watch\?(?:[^#]*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/|(?:i\.ytimg\.com|img\.youtube\.com)\/vi(?:_webp)?\/)([A-Za-z0-9_-]{11})(?![A-Za-z0-9_-])/);
  return m ? m[1] : '';
}
export function urlVideo(id) { return /^[A-Za-z0-9_-]{11}$/.test(String(id || '')) ? 'https://www.youtube.com/watch?v=' + id : ''; }
export function miniatura(id) { return 'https://i.ytimg.com/vi/' + id + '/mqdefault.jpg'; }

/** «1:02:03» / «4:02» → segundos; ISO 8601 «PT4M2S» también (Data API). 0 si no se entiende. */
export function duracionSeg(txt) {
  const s = String(txt || '').trim();
  const iso = s.match(/^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/);
  if (iso && s !== 'P' && s !== 'PT') return (+iso[1] || 0) * 86400 + (+iso[2] || 0) * 3600 + (+iso[3] || 0) * 60 + (+iso[4] || 0);
  if (!/^\d+(:\d{1,2}){1,2}$/.test(s)) return 0;
  return s.split(':').reduce((a, n) => a * 60 + Number(n), 0);
}
export function duracionTxt(seg) {
  const n = Math.max(0, Math.round(Number(seg) || 0)); if (!n) return '';
  const h = Math.floor(n / 3600), m = Math.floor((n % 3600) / 60), s = n % 60;
  return (h ? h + ':' + String(m).padStart(2, '0') : String(m)) + ':' + String(s).padStart(2, '0');
}
/** «1,7 M visualizaciones», «17 K», «1.234 views», «2 mil» → número aproximado. */
export function vistasNum(txt) {
  const s = String(txt || '').toLowerCase().replace(/\u00a0/g, ' ');
  const m = s.match(/([\d.,]+)\s*(k|m|mil|mill(?:ones?)?|b)?\b/);
  if (!m) return 0;
  let raw = m[1];
  const suf = m[2] || '';
  if (suf) raw = raw.replace(',', '.'); else raw = raw.replace(/[.,]/g, '');
  const n = parseFloat(raw) || 0;
  const mult = suf === 'k' || suf === 'mil' ? 1e3 : (suf === 'm' || suf.startsWith('mill')) ? 1e6 : suf === 'b' ? 1e9 : 1;
  return Math.round(n * mult);
}

function* recorrer(o, clave) {
  const pila = [o];
  while (pila.length) {
    const x = pila.pop();
    if (Array.isArray(x)) { for (let i = x.length - 1; i >= 0; i--) pila.push(x[i]); continue; }
    if (!x || typeof x !== 'object') continue;
    if (clave in x) yield x[clave];
    const ks = Object.keys(x); for (let i = ks.length - 1; i >= 0; i--) pila.push(x[ks[i]]);
  }
}
const txt = (t) => (t && (t.simpleText || t.content || (Array.isArray(t.runs) ? t.runs.map((r) => r.text).join('') : ''))) || '';

/** Saca el JSON ytInitialData de la página de resultados de YouTube (null si no está: consentimiento, captcha…). */
export function ytInitialData(html) {
  const s = String(html || '');
  const i = s.search(/(?:var |window\[["'])ytInitialData["'\]]*\s*=\s*\{/);
  if (i < 0) return null;
  const ini = s.indexOf('{', i);
  let prof = 0, enCad = false, esc = false;
  for (let k = ini; k < s.length; k++) {
    const c = s[k];
    if (enCad) { if (esc) esc = false; else if (c === '\\') esc = true; else if (c === '"') enCad = false; continue; }
    if (c === '"') enCad = true; else if (c === '{') prof++; else if (c === '}') { prof--; if (!prof) { try { return JSON.parse(s.slice(ini, k + 1)); } catch { return null; } } }
  }
  return null;
}

/** Vídeos de ytInitialData (formato clásico videoRenderer y el nuevo lockupViewModel). Sin Shorts ni canales. */
export function videosDeYtData(data) {
  const out = [], vistos = new Set();
  const meter = (v) => { if (v && /^[A-Za-z0-9_-]{11}$/.test(v.id) && !vistos.has(v.id)) { vistos.add(v.id); out.push(v); } };
  for (const v of recorrer(data, 'videoRenderer')) {
    if (!v || !v.videoId) continue;
    meter({
      id: v.videoId, titulo: txt(v.title), canal: txt(v.ownerText || v.longBylineText || v.shortBylineText),
      duracion: duracionSeg(txt(v.lengthText)), publicado: txt(v.publishedTimeText), vistas: vistasNum(txt(v.viewCountText)),
      directo: !v.lengthText,
    });
  }
  for (const l of recorrer(data, 'lockupViewModel')) {
    if (!l || l.contentType !== 'LOCKUP_CONTENT_TYPE_VIDEO' || !l.contentId) continue;
    const md = (l.metadata && l.metadata.lockupMetadataViewModel) || {};
    const filas = (md.metadata && md.metadata.contentMetadataViewModel && md.metadata.contentMetadataViewModel.metadataRows) || [];
    const partes = filas.flatMap((r) => (r && r.metadataParts) || []);
    const canalParte = partes.find((p) => p && p.avatarStack) || partes[0];
    const canal = canalParte ? txt(canalParte.text) || txt(canalParte.avatarStack && canalParte.avatarStack.avatarStackViewModel && canalParte.avatarStack.avatarStackViewModel.text) : '';
    const textos = partes.map((p) => txt(p && p.text)).filter(Boolean);
    let badge = '';
    for (const b of recorrer(l.contentImage, 'thumbnailBadgeViewModel')) { if (b && /^\d+(:\d{1,2}){1,2}$/.test(String(b.text || ''))) { badge = b.text; break; } }
    meter({
      id: l.contentId, titulo: txt(md.title), canal,
      duracion: duracionSeg(badge), publicado: textos.find((t) => /hace|ago|emitido|streamed/i.test(t)) || '',
      vistas: vistasNum(textos.find((t) => /\d/.test(t) && t !== canal && !/hace|ago/i.test(t)) || ''), directo: !badge,
    });
  }
  return out;
}

/** Ids de YouTube que YA están en el Stock (índice público stock/index.json): prompt de yt-dlp, URL o miniatura. */
export function idsEnStock(indice) {
  const items = Array.isArray(indice) ? indice : (indice && Array.isArray(indice.items) ? indice.items : []);
  const ids = new Map();
  for (const it of items) {
    if (!it || typeof it !== 'object') continue;
    const id = idYoutube(it.prompt) || idYoutube(it.externalRef) || idYoutube(it.thumbnail) || idYoutube(it.comment);
    if (id && !ids.has(id)) ids.set(id, { stockId: String(it.id || ''), tags: Array.isArray(it.tags) ? it.tags.map(String) : [] });
  }
  return ids;
}

/** Puntuación para recomendar: vistas (log) + duración apta para ventilador; los directos y los largos, abajo. */
export function puntuar(v) {
  let p = Math.log10(1 + (Number(v.vistas) || 0));
  const d = Number(v.duracion) || 0;
  if (v.directo || !d) p -= 3;
  else if (d < DURACION_MIN || d > DURACION_MAX) p -= 2;
  else if (d <= 5 * 60) p += 1;
  return Math.round(p * 100) / 100;
}

/** Candidatos limpios: sin los ya importados, puntuados, los mejores primero y los N recomendados marcados. */
export function candidatos(videos, enStock, n = RECOMENDADOS) {
  const ya = enStock instanceof Map ? enStock : new Map();
  const lista = (Array.isArray(videos) ? videos : [])
    .filter((v) => v && /^[A-Za-z0-9_-]{11}$/.test(v.id) && !ya.has(v.id))
    .map((v) => ({
      id: v.id, url: urlVideo(v.id), titulo: String(v.titulo || '').slice(0, 200), canal: String(v.canal || '').slice(0, 120),
      duracion: Number(v.duracion) || 0, duracionTxt: duracionTxt(v.duracion), publicado: String(v.publicado || '').slice(0, 60),
      vistas: Number(v.vistas) || 0, miniatura: miniatura(v.id), puntos: puntuar(v),
    }))
    .sort((a, b) => b.puntos - a.puntos)
    .slice(0, MAX_CANDIDATOS);
  let marcados = 0;
  for (const c of lista) {
    c.apto = !!c.duracion && c.duracion >= DURACION_MIN && c.duracion <= DURACION_MAX;
    c.recomendado = c.apto && marcados < Math.min(Math.max(1, n), MAX_IMPORTAR) ? (++marcados, true) : false;
  }
  return lista;
}

/** Etiquetas de la pieza en el Stock: el hashtag del consejero (lo que lee admira.tv) + marca de esta función. */
export function etiquetasImport(hashtag) {
  const t = String(hashtag || '').replace(/^#/, '').toLowerCase();
  return /^[a-z0-9]{2,40}$/.test(t) ? t + ', ' + TAG_ENTRENO : TAG_ENTRENO;
}

/**
 * URL de handoff a AdmiraStudioImporter: EXACTAMENTE el formato de la extensión de Chrome
 * (extensions/admira-studio-importer/shared.js → handoffUrl en el repo admira-studio). Abre el Stock de
 * admira.studio con la sesión del usuario y arranca solo la importación yt-dlp → Stock.
 */
export function urlImportador(video, hashtag, persona) {
  const id = idYoutube(video && video.url) || (video && video.id);
  const url = urlVideo(id);
  if (!url) return '';
  const u = new URL(STUDIO_STOCK);
  u.searchParams.set('importSource', 'chrome');
  u.searchParams.set('importUrl', url);
  u.searchParams.set('importFormat', 'video');
  u.searchParams.set('importAutostart', '1');
  const titulo = String((video && video.titulo) || '').trim().slice(0, 180);
  if (titulo) u.searchParams.set('importTitle', titulo);
  u.searchParams.set('importComment', ('Entrenar consejero · ' + (persona || '') + ' #' + String(hashtag || '').replace(/^#/, '') + (titulo ? ' · ' + titulo : '')).slice(0, 500));
  u.searchParams.set('importTags', etiquetasImport(hashtag));
  return u.toString();
}

/** Estado de una tanda: cuántos ya están en el Stock (por id de YouTube) y cuál toca importar ahora. */
export function estadoTanda(ids, enStock) {
  const st = enStock instanceof Set ? enStock : new Set(Array.isArray(enStock) ? enStock : []);
  const hechos = ids.filter((id) => st.has(id));
  return { total: ids.length, hechos: hechos.length, siguiente: ids.find((id) => !st.has(id)) || null, completo: hechos.length === ids.length };
}

export function textoProgreso(e, persona, hashtag) {
  if (!e.total) return 'Nada que importar.';
  if (e.completo) return '✓ ' + e.total + ' de ' + e.total + ' vídeos en el Stock con #' + hashtag + '. Releyendo la playlist de ' + persona + '…';
  return 'Importando con AdmiraStudioImporter: ' + e.hechos + ' de ' + e.total + ' en el Stock (#' + hashtag + ').';
}
