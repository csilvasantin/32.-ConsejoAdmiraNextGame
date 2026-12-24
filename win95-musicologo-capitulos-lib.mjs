/**
 * El Musicólogo · recopilatorios con capítulos (24-12-2026, Carlos: «mira porque no detecta la canción que está sonando»
 * y «lo que me dice que esta sonando no es cierto porque se que es if you leave de omd»).
 *
 * «Best 80's Songs from 80's Films» es un único MP3 de 2 h 45 min (45 canciones) sacado de YouTube
 * (youtube.com/watch?v=Xfwo_E5cnoE). Ese vídeo trae la lista de canciones con su minuto (capítulos). Con el stockId de la
 * pista de Winamp se sabe el vídeo de origen (campo prompt del Stock), se leen sus capítulos y, con el segundo en el que va
 * Winamp, se sabe exactamente qué canción suena. Lógica pura: sin red.
 */

const ID_YT = /^[A-Za-z0-9_-]{11}$/;

/** Id de YouTube a partir de una URL (watch, youtu.be, shorts, embed) o de un texto que la contenga. */
export function idYoutubeDe(texto) {
  const s = String(texto || "");
  const m = s.match(/(?:youtube\.com\/(?:watch\?(?:[^\s]*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/i);
  return m && ID_YT.test(m[1]) ? m[1] : "";
}

/** Id del Stock a partir del stockId o de la URL del asset (/stock/<id>/asset.mp3 o /stock/asset/<id>). */
export function idStockDe(stockId, src) {
  const directo = String(stockId || "").trim();
  if (/^[A-Za-z0-9_-]{4,80}$/.test(directo)) return directo;
  const s = String(src || "");
  let m = s.match(/\/stock\/([A-Za-z0-9_-]{4,80})\/asset\./i);
  if (m) return m[1];
  m = s.match(/\/stock\/asset\/([A-Za-z0-9_-]{4,80})/i);
  return m ? m[1] : "";
}

function desescapar(s) {
  return String(s || "")
    .replace(/\\u([0-9a-fA-F]{4})/g, (_, h) => String.fromCharCode(parseInt(h, 16)))
    .replace(/\\\//g, "/")
    .replace(/\\"/g, '"')
    .replace(/&amp;/g, "&")
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, " ")
    .trim();
}

function segundosDeMarca(marca) {
  const p = String(marca || "").split(":").map((x) => Number(x));
  if (p.some((n) => !isFinite(n))) return NaN;
  if (p.length === 3) return p[0] * 3600 + p[1] * 60 + p[2];
  if (p.length === 2) return p[0] * 60 + p[1];
  return NaN;
}

/** Capítulos [{ inicio (s), titulo }] de la página de YouTube: chapterRenderer y, si no hay, la lista «0:00 Canción» de la descripción. */
export function capitulosDeYoutube(html) {
  const h = String(html || "");
  const out = [];
  const vistos = new Set();
  const re = /"chapterRenderer":\{"title":\{(?:"simpleText":"((?:[^"\\]|\\.)*)"|"runs":\[\{"text":"((?:[^"\\]|\\.)*)")\},"timeRangeStartMillis":(\d+)/g;
  let m;
  while ((m = re.exec(h))) {
    const inicio = Math.round(Number(m[3]) / 1000);
    const titulo = desescapar(m[1] || m[2] || "");
    if (!titulo || vistos.has(inicio)) continue;
    vistos.add(inicio);
    out.push({ inicio, titulo });
  }
  if (out.length < 2) {
    const d = h.match(/"shortDescription":"((?:[^"\\]|\\.)*)"/);
    const desc = d ? d[1].replace(/\\n/g, "\n") : "";
    for (const linea of desc.split("\n")) {
      const t = linea.match(/^\s*[(\[]?(\d{1,2}:\d{2}(?::\d{2})?)[)\]]?\s*[-–—:.]?\s*(.+?)\s*$/);
      if (!t) continue;
      const inicio = segundosDeMarca(t[1]);
      const titulo = desescapar(t[2]);
      if (!isFinite(inicio) || !titulo || vistos.has(inicio)) continue;
      vistos.add(inicio);
      out.push({ inicio, titulo });
    }
  }
  return out.sort((a, b) => a.inicio - b.inicio);
}

/** «Título - Artista: Película» → { titulo, artista, pelicula }. Sin guion: todo es título. */
export function partirCapitulo(texto) {
  let s = desescapar(texto).replace(/^\d{1,3}[.)]\s+/, "");
  let pelicula = "";
  const dosPuntos = s.match(/^(.*\S)\s*:\s*(\S.*)$/);
  if (dosPuntos && /\s[-–—]\s/.test(dosPuntos[1])) {
    s = dosPuntos[1];
    pelicula = dosPuntos[2].trim();
  }
  const guion = s.match(/^(.+?)\s+[-–—]\s+(.+)$/);
  if (guion) return { titulo: guion[1].trim(), artista: guion[2].trim(), pelicula };
  return { titulo: s.trim(), artista: "", pelicula };
}

/** Capítulo que suena en el segundo «posicion», o null. */
export function capituloEn(capitulos, posicion) {
  const lista = Array.isArray(capitulos) ? capitulos : [];
  const t = Number(posicion);
  if (!isFinite(t) || t < 0 || lista.length < 2) return null;
  let idx = -1;
  for (let i = 0; i < lista.length; i++) if (lista[i].inicio <= t + 0.5) idx = i;
  if (idx < 0) return null;
  const c = lista[idx];
  const fin = idx + 1 < lista.length ? lista[idx + 1].inicio : null;
  return { ...c, fin, indice: idx, total: lista.length, ...partirCapitulo(c.titulo) };
}
