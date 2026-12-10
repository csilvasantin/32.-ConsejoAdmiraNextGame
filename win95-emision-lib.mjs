/**
 * Inventario de las playlists del player virtual-win95 (admira.tv).
 * Admira Media Player — hashtags de fábrica (sin #, mayúsculas indiferentes en admira.tv):
 * #win95, #genero95 (traducción ya existente), #WindowsMediaPlayer y #AdmiraMediaPlayer.
 * AdmirAmp (Winamp) — #winamp, por el mismo camino directo.
 */
export const SCREEN = "virtual-win95";
export const TAGS = ["win95", "genero95", "WindowsMediaPlayer", "AdmiraMediaPlayer"];

/**
 * Playlist de AdmirAmp (Winamp): hashtag #winamp del Stock, servido por la
 * misma emisión de virtual-win95 (encargo #7751). Nada de raspar el Stock
 * en el cliente: el player virtual ya la expone como playlist alternativa.
 */
export const TAGS_WINAMP = ["winamp"];

/** Listas que sirve /api/win95/emision: ?lista=media (por defecto) o ?lista=winamp. Lista cerrada: no es un proxy abierto. */
export const LISTAS = { media: TAGS, winamp: TAGS_WINAMP };

/** Hashtags de una lista, o null si la lista no existe (→ 400 en el endpoint). */
export function tagsDeLista(lista) {
  const k = String(lista == null || lista === "" ? "media" : lista).trim().toLowerCase();
  return Object.prototype.hasOwnProperty.call(LISTAS, k) ? LISTAS[k] : null;
}

export function piezaClave(p) {
  if (!p || typeof p !== "object") return "";
  return String(p.id || p.stockId || p.url || "").slice(0, 120);
}

/** Une las piezas de varios hashtags, sin repetir id/url, en el orden de `tags`. */
export function playlistUnica(tags) {
  const seen = new Set();
  const out = [];
  for (const t of Array.isArray(tags) ? tags : []) {
    const piezas = t && Array.isArray(t.piezas) ? t.piezas : [];
    const tag = t && t.tag ? String(t.tag) : "";
    for (const p of piezas) {
      if (!p || typeof p !== "object") continue;
      const k = piezaClave(p);
      if (!k || seen.has(k)) continue;
      seen.add(k);
      out.push({ ...p, tag });
    }
  }
  return out;
}

/**
 * Encargo #8088 (Carlos, 2-dic-2026 18:20): un VÍDEO con #winamp va al Admira Media Player, no a AdmirAmp
 * (que solo reproduce audio: trackFromEmision tira el vídeo y se quedaba huérfano, p. ej. Livin' La Vida Loca).
 * Camino elegido: la lista media trae de #winamp SOLO los vídeos y los suma a #AdmiraMediaPlayer.
 * El audio #winamp no entra en la lista media.
 */
export function esVideo(p) {
  return !!p && /^video$/i.test(String(p.tipo || p.medio || ""));
}

export function unirVideosWinamp(tags, winamp) {
  const lista = Array.isArray(tags) ? tags.map((t) => ({ ...t, piezas: Array.isArray(t && t.piezas) ? t.piezas.slice() : [] })) : [];
  const videos = (winamp && Array.isArray(winamp.piezas) ? winamp.piezas : []).filter(esVideo);
  if (!videos.length) return lista;
  let destino = lista.find((t) => String((t && t.tag) || "").toLowerCase() === "admiramediaplayer");
  if (!destino) { destino = { tag: "AdmiraMediaPlayer", total: 0, piezas: [], aviso: "" }; lista.push(destino); }
  const seen = new Set();
  for (const t of lista) for (const p of t.piezas) seen.add(piezaClave(p));
  for (const p of videos) { const k = piezaClave(p); if (!k || seen.has(k)) continue; seen.add(k); destino.piezas.push({ ...p, via: "winamp" }); }
  destino.total = destino.piezas.length;
  return lista;
}

/**
 * Encargo Carlos 3-dic-2026 (t496u): el Admira Media Player es de VÍDEO e imagen; el audio es de AdmirAmp (#winamp).
 * Antes #AdmiraMediaPlayer traía también mp3 (p. ej. Killing In The Name, Money For Nothing, también con #winamp), el
 * <video> los reproducía sin imagen y parecía que sonaba música en vez de los vídeos con su etiqueta.
 */
export function esAudio(p) {
  return !!p && /^audio$/i.test(String(p.tipo || p.medio || ""));
}

/** Quita el audio de las piezas de cada etiqueta (sin mutar la entrada) y cuenta lo omitido. */
export function soloVideoImagen(tags) {
  let omitidas = 0;
  const lista = (Array.isArray(tags) ? tags : []).map((t) => {
    const piezas = t && Array.isArray(t.piezas) ? t.piezas : [];
    const buenas = piezas.filter((p) => !esAudio(p));
    omitidas += piezas.length - buenas.length;
    return { ...t, piezas: buenas, total: buenas.length };
  });
  return { tags: lista, omitidas };
}

/**
 * Demo Universidad Entreno (Carlos, 10-dic-2026): cada consejero tiene una playlist del player virtual-win95
 * segmentada por su hashtag (inicial + apellido). ÚNICO MAPA de hashtags: se cambia aquí y lo usan el endpoint
 * (?lista=entreno&tag=…), la demo del Win95 y los tests. Propuesta pendiente del OK final de Carlos.
 */
export const HASHTAGS_CONSEJEROS = Object.freeze({
  'Carlos Silva': 'csilva',
  'Steve Jobs': 'sjobs',
  'Steve Wozniak': 'swozniak',
  'Walt Disney': 'wdisney',
  'George Lucas': 'glucas',
  'Warren Buffett': 'wbuffett',
  'Tim Cook': 'tcook',
  'Dieter Rams': 'drams',
  'Howard Schultz': 'hschultz',
  'Elon Musk': 'emusk',
  'Jensen Huang': 'jhuang',
  'Gwynne Shotwell': 'gshotwell',
  'Ruth Porat': 'rporat',
  'John Lasseter': 'jlasseter',
  'Jony Ive': 'jive',
  'Ryan Reynolds': 'rreynolds',
  'Mira Murati': 'mmurati',
});

/**
 * Entrenar consejero (Carlos, 10-dic-2026): la ESPECIALIDAD de cada consejero como consulta de búsqueda en YouTube.
 * MAPA EDITABLE, junto a HASHTAGS_CONSEJEROS (mismas claves): «Entrenar consejero» de la Demo Ventiladores busca vídeos
 * Shorts con «expertise (EXPERTISE_CONSEJEROS) + consulta», los importa al Stock de admira.studio con AdmiraStudioImporter y los etiqueta con su hashtag.
 * Para afinar a un consejero basta con cambiar aquí su consulta (en inglés suele haber más y mejores vídeos).
 */
export const ESPECIALIDADES_CONSEJEROS = Object.freeze({
  'Carlos Silva': { especialidad: 'Admira y digital signage', consulta: 'digital signage retail innovation' },
  'Steve Jobs': { especialidad: 'Producto y keynotes de Apple', consulta: 'Apple keynote product launch' },
  'Steve Wozniak': { especialidad: 'Ingeniería y electrónica', consulta: 'computer engineering electronics hardware design' },
  'Walt Disney': { especialidad: 'Animación y parques temáticos', consulta: 'Disney imagineering theme park animation' },
  'George Lucas': { especialidad: 'Cine y storyworld', consulta: 'filmmaking visual effects worldbuilding' },
  'Warren Buffett': { especialidad: 'Inversión en valor', consulta: 'value investing Berkshire Hathaway' },
  'Tim Cook': { especialidad: 'Operaciones y cadena de suministro', consulta: 'Apple operations supply chain Tim Cook' },
  'Dieter Rams': { especialidad: 'Diseño industrial', consulta: 'industrial design Dieter Rams good design' },
  'Howard Schultz': { especialidad: 'Retail y experiencia de café', consulta: 'Starbucks retail customer experience coffee' },
  'Elon Musk': { especialidad: 'Cohetes y coche eléctrico', consulta: 'SpaceX Starship Tesla' },
  'Jensen Huang': { especialidad: 'GPU e IA', consulta: 'NVIDIA GPU AI keynote' },
  'Gwynne Shotwell': { especialidad: 'Operaciones de SpaceX', consulta: 'SpaceX launch operations Falcon 9' },
  'Ruth Porat': { especialidad: 'Finanzas corporativas', consulta: 'corporate finance CFO strategy' },
  'John Lasseter': { especialidad: 'Pixar y animación 3D', consulta: 'Pixar animation behind the scenes' },
  'Jony Ive': { especialidad: 'Diseño de producto', consulta: 'Jony Ive product design' },
  'Ryan Reynolds': { especialidad: 'Marketing y cine', consulta: 'Ryan Reynolds marketing Maximum Effort ad' },
  'Mira Murati': { especialidad: 'Inteligencia artificial', consulta: 'artificial intelligence frontier models' },
});

/**
 * Expertise de cada consejero (Carlos, 10-dic-2026: «añadir la columna expertise entre Cargo y Grupo para que se busquen
 * los shorts de YouTube más adecuados; por defecto ponemos a todos los leyenda creatividad y a los actuales tecnología»).
 * Claves por hashtag CON almohadilla. Valores por defecto: Leyendas = «creatividad», Coetáneos (actuales) = «tecnología»;
 * Carlos Silva (Presidente, en las dos mesas) = «tecnología». La columna Expertise de la Demo Ventiladores deja cambiarlo
 * (doble clic o F2 en la celda) y guarda el cambio en localStorage (CLAVE_EXPERTISE); ese cambio solo vive en ese navegador.
 * Este mapa es el valor de serie.
 */
export const EXPERTISE_CONSEJEROS = Object.freeze({
  '#csilva': 'tecnología',
  '#sjobs': 'creatividad',
  '#swozniak': 'creatividad',
  '#wdisney': 'creatividad',
  '#glucas': 'creatividad',
  '#wbuffett': 'creatividad',
  '#tcook': 'creatividad',
  '#drams': 'creatividad',
  '#hschultz': 'creatividad',
  '#emusk': 'tecnología',
  '#jhuang': 'tecnología',
  '#gshotwell': 'tecnología',
  '#rporat': 'tecnología',
  '#jlasseter': 'tecnología',
  '#jive': 'tecnología',
  '#rreynolds': 'tecnología',
  '#mmurati': 'tecnología',
});
export const CLAVE_EXPERTISE = 'admira:ventiladores:expertise';
export const EXPERTISE_MAX = 60;
/** Expertise efectivo de un hashtag: lo editado (guardado {hashtag: texto}) si lo hay, si no el de serie. */
export function expertiseDe(hashtag, guardado) {
  const k = '#' + String(hashtag == null ? '' : hashtag).trim().replace(/^#/, '').toLowerCase();
  const g = guardado && typeof guardado === 'object' ? (guardado[k] ?? guardado[k.slice(1)]) : undefined;
  if (typeof g === 'string' && g.trim()) return g.trim().slice(0, EXPERTISE_MAX);
  return EXPERTISE_CONSEJEROS[k] || '';
}
/** Guarda (o borra, si queda igual que el de serie o vacío) la expertise editada de un hashtag. Devuelve el mapa nuevo. */
export function guardarExpertise(guardado, hashtag, valor) {
  const out = {};
  if (guardado && typeof guardado === 'object') for (const [k, v] of Object.entries(guardado)) if (EXPERTISE_CONSEJEROS[k] && typeof v === 'string' && v.trim() && v.trim() !== EXPERTISE_CONSEJEROS[k]) out[k] = v.trim().slice(0, EXPERTISE_MAX);
  const k = '#' + String(hashtag == null ? '' : hashtag).trim().replace(/^#/, '').toLowerCase();
  if (!EXPERTISE_CONSEJEROS[k]) return out;
  const v = String(valor == null ? '' : valor).trim().slice(0, EXPERTISE_MAX);
  if (!v || v === EXPERTISE_CONSEJEROS[k]) delete out[k]; else out[k] = v;
  return out;
}

/** Especialidad de un hashtag de consejero ({persona, hashtag, especialidad, consulta}) o null si no es de la lista. */
export function especialidadDeTag(valor) {
  const t = tagConsejero(valor);
  if (!t) return null;
  const persona = Object.keys(HASHTAGS_CONSEJEROS).find((k) => HASHTAGS_CONSEJEROS[k] === t);
  const e = ESPECIALIDADES_CONSEJEROS[persona];
  if (!e) return null; // sin especialidad = no entrena (p. ej. una persona sin hashtag de especialidad)
  return { persona, hashtag: t, especialidad: e.especialidad, consulta: e.consulta };
}

/** Hashtag canónico (sin #, minúsculas) si es el de algún consejero; si no, null (lista cerrada: no es un proxy abierto). */
export function tagConsejero(valor) {
  const t = String(valor == null ? '' : valor).trim().replace(/^#/, '').toLowerCase();
  if (!t) return null;
  for (const k of Object.keys(HASHTAGS_CONSEJEROS)) if (HASHTAGS_CONSEJEROS[k] === t) return t;
  return null;
}
