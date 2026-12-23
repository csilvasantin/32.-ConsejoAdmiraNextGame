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
import { HASHTAGS_CONSEJEROS } from './win95-emision-lib.mjs';
export const STUDIO_STOCK = 'https://www.admira.studio/stock.html';
export const TAG_ENTRENO = 'entrenar-consejero';
export const MAX_CANDIDATOS = 15;
export const RECOMENDADOS = 4;          // «por defecto los 3–6 mejores»
export const MAX_IMPORTAR = 6;          // tope por tanda
export const DURACION_MIN = 20;         // s: fuera clips mudos/teasers
export const ESPERA_IMPORT_MS = 8 * 60 * 1000; // por vídeo; luego se pasa al siguiente

/**
 * Se buscan SHORTS de YouTube (Carlos, 10-dic-2026: «vídeos cortos, los más adecuados para el consejero»).
 * Periodo → filtro `sp` de la búsqueda pública (tipo Shorts) y días para la Data API. «todos» = relevancia sin fecha.
 */
export const PERIODOS = Object.freeze({
  todos: { sp: 'EgIQCQ==', dias: 0, txt: 'más adecuados (sin fecha)' },
  semana: { sp: 'EgQIAxAJ', dias: 7, txt: 'última semana' },
  mes: { sp: 'EgQIBBAJ', dias: 31, txt: 'último mes' },
  'año': { sp: 'EgQIBRAJ', dias: 365, txt: 'último año' },
});
export const PERIODO_DEFECTO = 'todos';
export const SHORT_MAX = 180;           // s: un Short dura hasta 3 min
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
  for (const sh of recorrer(data, 'shortsLockupViewModel')) {
    const ep = sh && sh.onTap && sh.onTap.innertubeCommand && sh.onTap.innertubeCommand.reelWatchEndpoint;
    const id = (ep && ep.videoId) || (String((sh && sh.entityId) || '').match(/([A-Za-z0-9_-]{11})$/) || [])[1];
    if (!id) continue;
    const om = sh.overlayMetadata || {};
    const fila = ((om.secondRow && om.secondRow.metadataParts) || []).map((p) => txt(p && p.text)).join(' · ');
    const acc = String(sh.accessibilityText || '');
    const vistasTxt = txt(om.secondaryText) || fila || (acc.match(/,\s*([^,]*(?:visualizaci|views)[^,]*)/i) || [])[1] || '';
    meter({ id, titulo: txt(om.primaryText) || acc.replace(/,\s*[^,]*(?:visualizaci|views).*$/i, ''), canal: '', duracion: 0,
      publicado: (fila.match(/(hace [^·]+|\d+ \w+ ago)/i) || acc.match(/(hace [^,-]+|\d+ \w+ ago)/i) || [])[1] || '',
      vistas: vistasNum(vistasTxt), short: true, directo: false });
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
  if (v.short) p += 1;                               // Short: corto y vertical, ideal para el ventilador
  else if (v.directo || !d) p -= 3;
  else if (d < DURACION_MIN || d > SHORT_MAX) p -= 2;
  else p += 0.5;
  return Math.round(p * 100) / 100;
}

/** Candidatos limpios: sin los ya importados, puntuados, los mejores primero y los N recomendados marcados. */
export function candidatos(videos, enStock, n = RECOMENDADOS) {
  const ya = enStock instanceof Map ? enStock : new Map();
  const lista = (Array.isArray(videos) ? videos : [])
    .filter((v) => v && /^[A-Za-z0-9_-]{11}$/.test(v.id) && !ya.has(v.id))
    .filter((v) => v.short || (Number(v.duracion) > 0 && Number(v.duracion) <= SHORT_MAX)) // solo vídeos cortos
    .map((v) => ({
      id: v.id, url: urlVideo(v.id), titulo: String(v.titulo || '').slice(0, 200), canal: String(v.canal || '').slice(0, 120),
      duracion: Number(v.duracion) || 0, duracionTxt: duracionTxt(v.duracion), publicado: String(v.publicado || '').slice(0, 60),
      vistas: Number(v.vistas) || 0, short: !!v.short, miniatura: miniatura(v.id), puntos: puntuar(v),
    }))
    .sort((a, b) => b.puntos - a.puntos)
    .slice(0, MAX_CANDIDATOS);
  let marcados = 0;
  for (const c of lista) {
    c.apto = c.short || (!!c.duracion && c.duracion >= DURACION_MIN && c.duracion <= SHORT_MAX);
    c.recomendado = c.apto && marcados < Math.min(Math.max(1, n), MAX_IMPORTAR) ? (++marcados, true) : false;
  }
  return lista;
}

/** Expertise por defecto si win95-emision-lib.mjs aún no exporta EXPERTISE_CONSEJEROS: Leyendas → creatividad, actuales → tecnología. */
export const LEYENDAS = Object.freeze(['csilva', 'sjobs', 'swozniak', 'wdisney', 'glucas', 'wbuffett', 'drams']);
export function expertiseDefecto(hashtag) { return LEYENDAS.includes(String(hashtag || '').replace(/^#/, '').toLowerCase()) ? 'creatividad' : 'tecnología'; }
export function limpiarExpertise(v) { return String(v == null ? '' : v).replace(/[\u0000-\u001f<>#"]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60); }
/** Expertise efectiva: la editada por el usuario (localStorage, mapa {hashtag: texto}) > EXPERTISE_CONSEJEROS > defecto. */
export function expertiseDe(hashtag, mapa, editado) {
  const t = String(hashtag || '').replace(/^#/, '').toLowerCase();
  const leer = (o) => (o && typeof o === 'object' ? limpiarExpertise(o['#' + t] ?? o[t]) : ''); // claves con # (EXPERTISE_CONSEJEROS) o sin #
  const e = leer(editado);
  if (e) return e;
  const m = leer(mapa);
  return m || expertiseDefecto(t);
}
/** Consulta de Shorts: expertise + especialidad del consejero (que ya nombra su mundo; p. ej. «creatividad Apple keynote product launch»). */
export function construirConsulta(expertise, especialidadConsulta) {
  const ex = limpiarExpertise(expertise), base = String(especialidadConsulta || '').trim();
  const repetida = ex && base.toLowerCase().includes(ex.toLowerCase());
  return [repetida ? '' : ex, base].filter(Boolean).join(' ').slice(0, 120);
}

/** Etiquetas de la pieza en el Stock: el hashtag del consejero (lo que lee admira.tv) + marca de esta función. */
/** Etiqueta de entreno por consejero (Carlos, 14-dic-2026): «#entrenoJobs o #entrenoWoz etc.». Clave = hashtag del consejero. */
export const TAGS_ENTRENO_CONSEJERO = Object.freeze({
  csilva: 'entrenoSilva', sjobs: 'entrenoJobs', swozniak: 'entrenoWoz', wdisney: 'entrenoDisney', glucas: 'entrenoLucas',
  wbuffett: 'entrenoBuffett', drams: 'entrenoRams', emusk: 'entrenoMusk', jhuang: 'entrenoHuang',
  jlasseter: 'entrenoLasseter', jive: 'entrenoIve', rreynolds: 'entrenoReynolds', mmurati: 'entrenoMurati', cbonomi: 'entrenoBonomi',
});
/** «entrenoJobs» para el hashtag sjobs (o para «entrenoJobs»/«#entrenoJobs»); '' si no es un consejero. */
export function tagEntrenoConsejero(hashtag) {
  const t = String(hashtag || '').replace(/^#/, '').trim();
  const k = t.toLowerCase();
  if (TAGS_ENTRENO_CONSEJERO[k]) return TAGS_ENTRENO_CONSEJERO[k];
  return Object.values(TAGS_ENTRENO_CONSEJERO).find((v) => v.toLowerCase() === k) || '';
}

/** Etiquetas de la pieza en el Stock: hashtag del consejero + marca de esta función + #entreno<Nombre> (lo que leen los ventiladores en Entreno). */
export function etiquetasImport(hashtag) {
  const t = String(hashtag || '').replace(/^#/, '').toLowerCase();
  const base = /^[a-z0-9]{2,40}$/.test(t) ? t + ', ' + TAG_ENTRENO : TAG_ENTRENO;
  const e = tagEntrenoConsejero(t);
  const persona = Object.keys(HASHTAGS_CONSEJEROS).find(p => HASHTAGS_CONSEJEROS[p] === t);
  const nombre = persona ? persona.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9]/g, '') : '';
  return e ? base + ', ' + e + ', consejero, consejero' + e.slice('entreno'.length) + (nombre ? ', consejero' + nombre : '') : base;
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

/* ── Contenido editable del Entreno (Carlos, 18-dic-2026): «Contenido tenemos que poder poner lo que hay que buscar en internet
   para entrenarlo, por ejemplo info de The Economist y a traves del plugin de admira.studio importer cargamos 6 videos».
   Siempre Shorts por defecto («hagamoslo siempre por defecto con shorts»). ── */
export const N_CONTENIDO = 6;                 // un Short por cada uno de los otros 6 ventiladores
export const CLAVE_BUSQUEDA_CONTENIDO = 'admira:ventiladores:contenido-busqueda';
export const BUSQUEDA_CONTENIDO_MAX = 120;
export function limpiarBusquedaContenido(v) { return Array.from(String(v == null ? '' : v)).map((c) => (c.charCodeAt(0) < 32 || c === '<' || c === '>' ? ' ' : c)).join('').replace(/\s+/g, ' ').trim().slice(0, BUSQUEDA_CONTENIDO_MAX); }
/** Consulta real en YouTube: se quitan muletillas («info de», «información sobre», «vídeos de»…) y queda el tema («The Economist»). */
export function consultaContenido(v) {
  const s = limpiarBusquedaContenido(v);
  const t = s.replace(/^(?:(?:busca(?:r)?|info(?:rmaci[oó]n)?|v[ií]deos?|videos?|contenido|noticias)\s+)?(?:(?:de|del|sobre|acerca de|about)\s+)?/i, '').trim();
  return t || s;
}
const claveTag = (h) => '#' + String(h == null ? '' : h).trim().replace(/^#/, '').toLowerCase();
/** Mapa guardado {#hashtag: texto} limpio. */
export function leerBusquedasContenido(raw) {
  const out = {};
  if (raw && typeof raw === 'object') for (const [k, v] of Object.entries(raw)) { const t = limpiarBusquedaContenido(v); if (t && /^#[a-z0-9]{2,40}$/.test(claveTag(k))) out[claveTag(k)] = t; }
  return out;
}
export function busquedaContenidoDe(guardado, hashtag) { const g = leerBusquedasContenido(guardado); return g[claveTag(hashtag)] || ''; }
export function guardarBusquedaContenido(guardado, hashtag, valor) {
  const out = leerBusquedasContenido(guardado), k = claveTag(hashtag), t = limpiarBusquedaContenido(valor);
  if (!/^#[a-z0-9]{2,40}$/.test(k)) return out;
  if (t) out[k] = t; else delete out[k];
  return out;
}
