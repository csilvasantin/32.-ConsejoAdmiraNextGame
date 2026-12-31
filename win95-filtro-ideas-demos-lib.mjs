/** Filtros «Ideas» y «Demos» del Diario del día (Carlos, 30-dic-2026 13:09). Lógica pura. */
import { instanteCreacion } from './win95-creacion-tiempo.mjs';
import { origenIdea, normalizarOrigen } from './ideas-origen-lib.mjs';
import { EXTRA } from './ideas-consejeros-extra.mjs';
export { instanteCreacion, partesMadrid, textoCreacion } from './win95-creacion-tiempo.mjs';
import { todasLasIdeas, ideasDelDiaCalendario, demoDeIdea, DEMO_DE_IDEA, consejeroPorNombre, ideaPorPieza, originalDe, videoStock } from './ideas-consejeros-lib.mjs';

/** Miniatura de la idea original (Carlos, 31-dic-2026 12:23). El navegador la carga solo al verla. */
function urlMiniatura(v) {
  if (typeof v !== 'string') return '';
  const s = v.trim();
  if (/^\/(?!\/)[^\\\s]*$/.test(s)) return s;
  try {
    const u = new URL(s);
    return u.protocol === 'https:' && !u.username && !u.password ? u.href : '';
  } catch (_) { return ''; }
}
function idYoutube(v) {
  try {
    const u = new URL(String(v || ''));
    if (!['https:', 'http:'].includes(u.protocol)) return '';
    const h = u.hostname.toLowerCase().replace(/^(www\.|m\.)/, '');
    let id = '';
    if (h === 'youtu.be') id = u.pathname.split('/')[1] || '';
    else if (['youtube.com', 'youtube-nocookie.com'].includes(h)) {
      const m = /^\/(?:shorts|live|embed)\/([^/]+)/.exec(u.pathname);
      id = m ? m[1] : u.pathname === '/watch' ? (u.searchParams.get('v') || '') : '';
    }
    return /^[A-Za-z0-9_-]{11}$/.test(id) ? id : '';
  } catch (_) { return ''; }
}
export function miniaturaOriginal(i, candidatos = []) {
  if (!i || typeof i !== 'object') return null;
  const fuentes = [i, ...candidatos.filter((x) => x && x !== i && Number(x.pieza) === Number(i.pieza))];
  const imagenes = [];
  const add = (v) => { const u = urlMiniatura(v); if (u && !imagenes.includes(u)) imagenes.push(u); };
  let video = '', stockId = '';
  for (const x of fuentes) {
    const o = x.original && typeof x.original === 'object' ? x.original : {};
    for (const d of [o, x]) for (const k of ['thumbnail', 'poster', 'fotograma', 'thumb', 'miniatura']) add(d[k]);
    const original = originalDe(x);
    const yt = [o.url, x.fuenteUrl, original.url].map(idYoutube).find(Boolean)
      || [o.shortId, o.youtubeId, x.shortId, x.youtubeId, x.videoId].find((v) => /^[A-Za-z0-9_-]{11}$/.test(String(v || '')));
    if (yt) add('https://i.ytimg.com/vi/' + yt + '/mqdefault.jpg');
    const u = urlMiniatura(original.url);
    if (u) {
      let ruta = '';
      try { ruta = new URL(u, 'https://www.admira.live').pathname; } catch (_) {}
      if (/\.(png|jpe?g|webp|gif)$/i.test(ruta)) add(u);
      if (!video && /\.(mp4|mov|webm)$/i.test(ruta)) video = u;
    }
    if (!stockId && /^[A-Za-z0-9_-]{4,60}$/.test(String(x.stockId || ''))) stockId = String(x.stockId);
    if (!video) video = urlMiniatura(x.video);
  }
  if (stockId) video = videoStock(stockId);
  if (!imagenes.length && !video && !stockId) return null;
  return { imagenes: imagenes.slice(0, 4), ...(stockId ? { stockId } : {}), ...(video ? { video } : {}) };
}



export function creacionIdea(i, docIdeas = null, desarrollo = null) {
  if (!i) return { creada: '', fuenteHora: '' };
  const buscar = (o, prefijo = '') => {
    if (!o || typeof o !== 'object') return null;
    for (const k of ['hora', 'creada', 'creado', 'creadaEn', 'creadoEn', 'createdAt', 'created_at', 'registrada', 'registrado', 'registradaEn', 'registro', 'registradoEn', 'fechaRegistro']) {
      let v = o[k];
      if (v && typeof v === 'object') v = v.cuando || v.hora || v.fecha || v.timestamp || '';
      const t = instanteCreacion(v);
      if (t != null) return { creada: new Date(t).toISOString(), fuenteHora: prefijo + k };
    }
    return null;
  };
  const propio = buscar(i);
  if (propio) return propio;
  const n = Number(i.pieza);
  for (const otra of (docIdeas && docIdeas.ideas) || []) {
    if (Number(otra.pieza) === n && otra !== i) { const r = buscar(otra); if (r) return r; }
  }
  for (const d of Object.values((desarrollo && desarrollo.descartes) || {})) {
    if (d && Number(d.sustituta) === n) {
      const t = instanteCreacion(d.sustituidaCuando);
      if (t != null) return { creada: new Date(t).toISOString(), fuenteHora: 'registro de la idea sustituta' };
    }
  }
  return { creada: '', fuenteHora: '' };
}

export function ideasParaDiario(docIdeas, desarrollo, dia, ahora = Date.now()) {
  const todas = todasLasIdeas(docIdeas);
  return ideasDelDiaCalendario(todas, desarrollo, dia, ahora).map((fila) => {
    const candidatos = todas.filter((i) => Number(i.pieza) === Number(fila.pieza));
    const original = candidatos.find((i) => String(i.dia) === dia && !Number(i.sustituye)) || candidatos[0] || {};
    // Las ideas sustitutas conservan su propia hora de creación.
    const elegida = fila.sustituye ? (candidatos.find((i) => Number(i.sustituye) === Number(fila.sustituye)) || original) : original;
    const mini = miniaturaOriginal(elegida, candidatos);
    return { ...fila, dia, ...creacionIdea(elegida, docIdeas, desarrollo), origen: origenIdea(elegida, EXTRA[Number(elegida.pieza)]), ...(mini ? { miniaturaOriginal: mini } : {}) };
  }).sort((a, b) => {
    const x = instanteCreacion(a.creada), y = instanteCreacion(b.creada);
    if (x == null || y == null) return x == null && y == null ? a.pieza - b.pieza : x == null ? 1 : -1;
    return x - y || a.pieza - b.pieza;
  });
}

const limpia = (u) => String(u || '').split(/[?#]/)[0];

/** Todas las ideas de todos los días, conservando las sustituciones de cada tanda. */
export function todasIdeasParaDiario(docIdeas, desarrollo, ahora = Date.now()) {
  const dias = [...new Set(todasLasIdeas(docIdeas).map((i) => String(i.dia || '')).filter(Boolean))].sort().reverse();
  return dias.flatMap((dia) => ideasParaDiario(docIdeas, desarrollo, dia, ahora));
}

export function demosParaDiario(catalogo, docIdeas, desarrollo) {
  const cat = catalogo || { demos: [], archivos: {} };
  const archivos = cat.archivos || {};
  const demos = (cat.demos || []).map((d) => ({ ...d, ideas: [] }));
  const todas = todasLasIdeas(docIdeas);
  const ultimas = new Map();
  for (const i of todas) {
    const n = Number(i.pieza);
    const prev = ultimas.get(n);
    ultimas.set(n, { ...(prev || {}), ...i });
  }
  for (const [p, u] of Object.entries(DEMO_DE_IDEA)) if (!ultimas.has(Number(p))) ultimas.set(Number(p), { pieza: Number(p), demo: u });
  const descartes = (desarrollo && desarrollo.descartes) || {};
  for (const i of ultimas.values()) {
    const url = demoDeIdea(i);
    if (!url || descartes[String(i.pieza)]) continue;
    let d = demos.find((x) => x.url && (x.url === url || limpia(x.url) === limpia(url)));
    if (!d) {
      const a = archivos[limpia(url)] || {};
      const explicita = [i.demoCreada, instanteCreacion(i.demoCreada) != null ? i.demoCreada : ''].find((v) => instanteCreacion(v) != null);
      d = {
        id: 'enlace:' + limpia(url), titulo: a.titulo || i.titulo || limpia(url).split('/').pop(), url,
        creada: a.creada || explicita || '', commit: a.commit || '', fuente: a.fuente || (explicita ? 'fecha guardada en la demo de la idea' : ''), ideas: [],
      };
      demos.push(d);
    }
    const c = ideaPorPieza(docIdeas || { ideas: [] }, Number(i.pieza));
    const quien = consejeroPorNombre(i.consejero || (c && c.persona));
    d.ideas.push({ origen: origenIdea(i, EXTRA[Number(i.pieza)]), pieza: Number(i.pieza), titulo: i.titulo || (c && c.idea.titulo) || '', consejero: i.consejero || (c && c.persona) || '', corto: quien ? quien.corto : (i.consejero || '') });
  }
  for (const d of demos) {
    const enlazadas = d.ideas.filter((i) => i.consejero);
    if (enlazadas.length) {
      d.consejero = [...new Set(enlazadas.map((i) => i.corto || i.consejero))].join(', ');
      d.fuenteConsejero = enlazadas.map((i) => 'idea #' + i.pieza + ': ' + i.consejero).join('; ');
    } else {
      d.consejero = d.consejero || '';
      d.fuenteConsejero = d.consejero ? (d.fuenteConsejero || '') : '';
    }
  }
  for (const d of demos) {
    const origenes = (d.ideas || []).filter((i) => normalizarOrigen(i.origen));
    if (d.ideas && d.ideas.length) {
      // Con idea enlazada manda el origen de esa idea.
      d.origen = [...new Set(origenes.map((i) => normalizarOrigen(i.origen)))].join(',');
      d.fuenteOrigen = origenes.map((i) => 'idea #' + i.pieza).join(', ');
    } else {
      d.origen = normalizarOrigen(d.origen);
      d.fuenteOrigen = d.origen ? (d.fuenteOrigen || '') : '';
    }
  }
  return demos;
}
