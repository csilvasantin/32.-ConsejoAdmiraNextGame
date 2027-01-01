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

/** Objeto JSON incrustado en la página, sin ejecutar scripts. */
function objetosDe(h, clave) {
  const out = [];
  const marca = '"' + clave + '":';
  let p = 0;
  while ((p = h.indexOf(marca, p)) >= 0 && out.length < 500) {
    p += marca.length;
    while (h[p] === " ") p++;
    if (h[p] !== "{") continue;
    let nivel = 0, cadena = false, escape = false;
    for (let i = p; i < h.length && i - p < 200000; i++) {
      const c = h[i];
      if (cadena) {
        if (escape) escape = false;
        else if (c === "\\") escape = true;
        else if (c === '"') cadena = false;
      } else if (c === '"') cadena = true;
      else if (c === "{" || c === "[") nivel++;
      else if (c === "}" || c === "]") {
        nivel--;
        if (nivel === 0) {
          try { out.push(JSON.parse(h.slice(p, i + 1))); } catch {}
          p = i + 1;
          break;
        }
      }
    }
  }
  return out;
}

function textoYt(t) {
  if (typeof t === "string") return desescapar(t);
  if (!t || typeof t !== "object") return "";
  if (t.simpleText != null) return desescapar(t.simpleText);
  if (Array.isArray(t.runs)) return desescapar(t.runs.map((r) => (r && r.text) || "").join(""));
  if (t.content != null) return desescapar(t.content);
  return "";
}

/** Otros formatos de capítulos de YouTube: marcadores automáticos y lista del panel. Nunca el mapa de calor. */
function capitulosAlternativos(h) {
  const grupos = [];
  let actual = [], vistos = new Set();
  const nuevo = () => { actual = []; vistos = new Set(); grupos.push(actual); };
  const poner = (inicio, titulo) => {
    if (!Number.isFinite(inicio) || inicio < 0 || !titulo || vistos.has(inicio)) return;
    vistos.add(inicio);
    actual.push({ inicio, titulo });
  };
  for (const clave of ["chapterRenderer", "macroMarkersListItemRenderer", "markerChapterInfoRenderer"]) {
    nuevo();
    for (const c of objetosDe(h, clave)) {
      const titulo = textoYt(c.title);
      let inicio = NaN;
      if (c.timeRangeStartMillis != null) inicio = Math.round(Number(c.timeRangeStartMillis) / 1000);
      else if (c.startMillis != null) inicio = Math.round(Number(c.startMillis) / 1000);
      else {
        const w = (c.onTap && c.onTap.watchEndpoint) || (c.onActiveCommand && c.onActiveCommand.watchEndpoint);
        if (w && w.startTimeSeconds != null) inicio = Number(w.startTimeSeconds);
        else {
          const t = textoYt(c.timeDescription);
          if (t) inicio = segundosDeMarca(t);
        }
      }
      poner(inicio, titulo);
    }
    if (actual.length >= 2) return actual.slice().sort((a, b) => a.inicio - b.inicio);
  }
  nuevo();
  for (const l of objetosDe(h, "markersList")) {
    if (!["MARKER_TYPE_CHAPTERS", "MARKER_TYPE_AUTO_CHAPTERS"].includes(l.markerType)) continue;
    for (const c of Array.isArray(l.markers) ? l.markers : []) {
      if (c && c.startMillis != null) poner(Math.round(Number(c.startMillis) / 1000), textoYt(c.title));
    }
    if (actual.length >= 2) return actual.slice().sort((a, b) => a.inicio - b.inicio);
  }
  return [];
}

/** Descripciones con numeración, viñetas, intervalos o el minuto después del título. */
function capitulosDescripcionAlternativa(h, previos) {
  const textos = [];
  const d = h.match(/"shortDescription":"((?:[^"\\]|\\.)*)"/);
  if (d) { try { textos.push(JSON.parse('"' + d[1] + '"')); } catch { textos.push(d[1].replace(/\\n/g, "\n")); } }
  for (const a of objetosDe(h, "attributedDescription")) if (typeof a.content === "string") textos.push(a.content);
  let mejor = previos.slice();
  for (const desc of textos) {
    const lista = [], vistos = new Set();
    for (const original of desc.split(/\r?\n/)) {
      let linea = original.trim().replace(/^(?:[-*•·▪►▶▶️]+|\d{1,3}[.)]\s+|\(\d{1,3}\)\s*)\s*/u, "");
      let inicio = NaN, titulo = "";
      const antes = linea.match(/^[(\[]?(\d{1,2}:\d{2}(?::\d{2})?)(?:\s*[-–—]\s*\d{1,2}:\d{2}(?::\d{2})?)?[)\]]?\s*[-–—:.|)]?\s*(.+?)\s*$/);
      const despues = linea.match(/^(.+?)\s*[-–—:|]?\s*[(\[]?(\d{1,2}:\d{2}(?::\d{2})?)[)\]]?\s*$/);
      if (antes) { inicio = segundosDeMarca(antes[1]); titulo = antes[2]; }
      else if (despues) { inicio = segundosDeMarca(despues[2]); titulo = despues[1].replace(/\s*[-–—:|]\s*$/, ""); }
      titulo = desescapar(titulo);
      if (!Number.isFinite(inicio) || !titulo || vistos.has(inicio)) continue;
      vistos.add(inicio);
      lista.push({ inicio, titulo });
    }
    // Una descripción mezclada solo cuenta si forma una lista ordenada que empieza al principio del vídeo.
    if (lista.length >= 2 && lista[0].inicio === 0 && lista.every((c, i) => i === 0 || c.inicio > lista[i - 1].inicio) && lista.length > mejor.length) mejor = lista;
  }
  return mejor;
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
    const alternativos = capitulosAlternativos(h);
    if (alternativos.length >= 2) return alternativos;
  }
  const esDescripcion = out.length < 2;
  if (esDescripcion) {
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
  const resultado = out.sort((a, b) => a.inicio - b.inicio);
  return esDescripcion ? capitulosDescripcionAlternativa(h, resultado) : resultado;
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

/**
 * Copia de seguridad de capítulos conocidos (24-12-2026): si YouTube devuelve consentimiento, bloqueo o una página
 * sin capítulos a las IP de Cloudflare, el recopilatorio del Stock sigue identificándose por su minuto.
 * Clave: id del Stock. Valor: vídeo de origen y [inicio (s), «Título - Artista: Película»].
 */
export const CAPITULOS_RESPALDO = {
  "1796071838881-zk036u": {
    video: "Xfwo_E5cnoE",
    capitulos: [
  [0, "We Got The Beat - Go-Go's: Fast Times at Ridgemont High"],
  [149, "Danger Zone - Kenny Loggins: Top Gun"],
  [352, "Let's Hear It For The Boy - Deniece Williams: Footloose"],
  [579, "Maniac - Michael Sembello: Flashdance"],
  [810, "Nothing's Gonna Stop Us Now - Starship: Mannequin"],
  [1053, "The Power of Love - Huey Lewis & The News: Back to the Future"],
  [1270, "Hungry Eyes - Eric Carmen: Dirty Dancing"],
  [1476, "Cruel Summer - Bananarama: The Karate Kid"],
  [1677, "Axel F - Harold Faltermeyer: Beverly Hills Cop"],
  [1847, "Take a Look At Me Now - Phil Collins: Against All Odds"],
  [2040, "Fight The Power - Public Enemy: Do The Right Thing"],
  [2272, "Crazy For You - Madonna: Vision Quest"],
  [2500, "Man in Motion - John Parr: St. Elmo's Fire"],
  [2735, "Forever Young - Alphaville: Listen To Me"],
  [2924, "Glory of Love - Peter Cetera: The Karate Kid ll"],
  [3160, "There's No Stopping Us - Ollie & Jerry: Breakin'"],
  [3538, "I Melt With You - Modern English: Valley Girl"],
  [3751, "On The Dark Side - John Caferty & Beaver Down Band: Eddie And The Cruisers"],
  [3907, "What a Feeling - Irene Cara: Flashdance"],
  [4135, "People Are Strange - Echo & The Bunnymen: The Lost Boys"],
  [4349, "Footloose - Kenny Loggins: Footloose"],
  [4520, "She's Like The Wind - Patrick Swayze: Dirty Dancing"],
  [4740, "Up Where We Belong - Joe Cocker & Jennifer Warnes: An Officer and a Gentleman"],
  [4949, "Nuetron Dance - The Pointer Sisters: Beverly Hills Cop"],
  [5175, "The Eye of The Tiger - Survivor: Rocky lll"],
  [5404, "The Devil Went Down to Georgia - The Charlie Daniels Band: Urban Cowboy"],
  [5616, "Send Me An Angel - Real Life: Rad"],
  [5843, "9 to 5 - Dolly Parton: 9to5"],
  [6007, "Ghostbusters - Ray Parker Jr.: Ghostbusters"],
  [6233, "I can Dream About You - Dan Hartman :Streets of Fire"],
  [6440, "Holiday Road - Lindsey Buckingham: National Lampoons Vacation"],
  [6565, "If You Leave - Orchestral Manoeuvres in the Dark: Pretty in Pink"],
  [6823, "In Your Eyes - Peter Gabriel: Say Anything"],
  [7127, "Cry Little Sister - Gerard McMann: The Lost Boys"],
  [7370, "Live To Tell - Madonna: At Close Range"],
  [7659, "We Don't Need Another Hero - Tina Turner: Mad Max"],
  [7906, "Living in America - James Brown: Rocky lV"],
  [8262, "Meet Me Half Way - Kenny Loggins: Over The Top"],
  [8463, "The Heat is On - Glenn Frey: Beverly Hills Cop"],
  [8668, "Oh Yeah - Yellow: Ferris Bueller's Day Off"],
  [8850, "I'm Alright - Kenny Loggins: Caddyshack"],
  [9058, "Good Enough - Cyndi Lauper: The Goonies"],
  [9292, "When the Going Gets Tough The Tough Gets Going - Billy Ocean: The Jewel of The Nile"],
  [9513, "You're The Best - Joe Esposito: The Karate Kid"],
  [9687, "Who's Johnny - El DeBarge : Short Circuit"]
    ],
  },
};

/** Capítulos de respaldo por id del Stock o vídeo, o lista vacía si no hay copia. */
export function capitulosRespaldo(stockId, video) {
  const arma = (v) => ({ video: v.video, capitulos: v.capitulos.map(([inicio, titulo]) => ({ inicio, titulo })) });
  const porStock = CAPITULOS_RESPALDO[String(stockId || "")];
  if (porStock) return arma(porStock);
  for (const v of Object.values(CAPITULOS_RESPALDO)) if (video && v.video === video) return arma(v);
  return { video: "", capitulos: [] };
}

/** Lee la página pública de YouTube y, si omite los capítulos, prueba otra respuesta pública con esperas limitadas. */
export async function leerCapitulosYoutube(video, f = fetch) {
  const consultas = ["hl=en", "hl=en&gl=ES", "hl=en&gl=US"];
  let capitulos = [], temporal = false, error = null;
  for (let i = 0; i < consultas.length; i++) {
    if (i) await new Promise((resolve) => setTimeout(resolve, i === 1 ? 400 : 1200));
    try {
      const r = await f("https://www.youtube.com/watch?v=" + video + "&" + consultas[i], {
        headers: {
          "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36",
          "accept-language": "en-US,en;q=0.9", cookie: "SOCS=CAI; CONSENT=YES+1", accept: "text/html",
        },
        signal: AbortSignal.timeout(i === 0 ? 12000 : 8000),
      });
      if (!r.ok) {
        error = new Error("youtube " + r.status);
        temporal = r.status === 408 || r.status === 425 || r.status === 429 || r.status >= 500;
        continue;
      }
      const h = await r.text();
      const nuevos = capitulosDeYoutube(h);
      if (nuevos.length > capitulos.length) capitulos = nuevos;
      temporal = false;
      error = null;
      if (capitulos.length >= 2) break;
      const dur = Number((h.match(/"lengthSeconds":"(\d+)"/) || [])[1]);
      if (dur > 0 && dur < 120) break;
      // Si la respuesta alternativa también es válida pero no trae capítulos, se detiene aquí.
      if (i === 1) break;
    } catch (e) {
      error = e;
      temporal = true;
    }
  }
  return { capitulos, temporal, error };
}
