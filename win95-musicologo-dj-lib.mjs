/**
 * El Musicólogo · Modo DJ (24-12-2026, Carlos): «le ponemos un tema y nos haga una playlist, por ejemplo … navidad».
 * Librería pura (sin red ni DOM) que comparten el backend /api/musicologo/dj y el panel de Win95:
 *  - limpia el tema y decide las búsquedas de YouTube (curadas para temas conocidos, enriquecidas para cualquier otro),
 *  - filtra lo que no sirve para pinchar (Shorts, directos, recopilatorios largos, karaoke, reacciones, making-of…),
 *  - separa «Artista - Título», quita duplicados de la misma canción y ordena dando prioridad a los vídeos oficiales
 *    y a lo que ya está en el Stock de Admira,
 *  - escribe la presentación del DJ y la de cada canción, en castellano y en inglés.
 */

export const MIN_PISTAS = 8;
export const MAX_PISTAS = 12;
export const OBJETIVO_PISTAS = 10;
export const TEMA_MAX = 80;
export const DURACION_MIN = 60;    // s: menos es un Short, un teaser o un fragmento
export const DURACION_MAX = 600;   // s
export const MAX_POR_ARTISTA = 2;  // variedad: como mucho 2 canciones del mismo artista   // s: más es un recopilatorio, un mix o un directo largo

export const SUGERENCIAS_TEMA = Object.freeze([
  "Navidad", "Años 80", "Jazz & Chill", "Rock clásico", "Cine épico", "Años 90", "Pop español", "Flamenco", "Disco", "Soul & Funk",
]);

/** Tema limpio: sin controles ni < >, espacios normalizados, máximo TEMA_MAX. */
export function limpiarTema(v) {
  return Array.from(String(v == null ? "" : v))
    .map((c) => (c.charCodeAt(0) < 32 || c === "<" || c === ">" ? " " : c))
    .join("")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, TEMA_MAX)
    .trim();
}

/** Clave comparable: minúsculas, sin acentos, sin signos. */
export function claveTema(v) {
  return limpiarTema(v)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9&+ ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Temas conocidos: alias que los reconocen, nombre bonito ES/EN, búsquedas curadas en YouTube,
 * palabras que confirman que el vídeo es del tema y clásicos (Artista – Título) que suben en el orden.
 */
export const TEMAS_CURADOS = Object.freeze([
  {
    id: "navidad",
    alias: ["navidad", "navidades", "navideno", "navidena", "navidenas", "christmas", "xmas", "villancicos", "villancico", "nochebuena", "reyes", "holiday"],
    nombre: { es: "Navidad", en: "Christmas" },
    consultas: [
      "christmas songs official music video",
      "villancicos navideños vídeo oficial",
      "classic christmas songs official video",
      "best christmas songs",
    ],
    palabras: ["christmas", "navidad", "naviden", "xmas", "noel", "villancico", "santa", "jingle", "snow", "sleigh", "feliz navidad", "holiday", "belen", "reyes", "winter", "invierno", "noche"],
    clasicos: [
      ["mariah carey", "all i want for christmas"], ["wham", "last christmas"], ["brenda lee", "rockin"], ["bing crosby", "white christmas"],
      ["feliz navidad", ""], ["jose feliciano", "feliz navidad"], ["nat king cole", "christmas song"], ["andy williams", "wonderful time"],
      ["buble", "christmas"], ["band aid", "do they know"], ["shakin stevens", "merry christmas everyone"], ["dean martin", "let it snow"],
      ["frank sinatra", "jingle bells"], ["ariana grande", "santa tell me"], ["kelly clarkson", "underneath the tree"], ["david bisbal", "burrito sabanero"],
      ["john lennon", "happy xmas"], ["paul mccartney", "wonderful christmastime"], ["chris rea", "driving home"], ["ed sheeran", "merry christmas"],
      ["burrito sabanero", ""], ["campana sobre campana", ""], ["raphael", "navidad"],
    ],
  },
  {
    id: "ochentas",
    alias: ["anos 80", "80s", "80", "ochentas", "los 80", "eighties", "musica de los 80", "80 s"],
    nombre: { es: "Años 80", en: "80s" },
    consultas: ["80s hits official music video", "best 80s songs official video", "éxitos de los 80 videoclip oficial", "80s classics official video"],
    palabras: [],
    clasicos: [
      ["a-ha", "take on me"], ["michael jackson", "billie jean"], ["queen", ""], ["toto", "africa"], ["journey", "don't stop"], ["bon jovi", "livin"],
      ["madonna", ""], ["prince", ""], ["duran duran", ""], ["eurythmics", "sweet dreams"], ["depeche mode", ""], ["cyndi lauper", "girls just"],
      ["wham", "wake me up"], ["dire straits", "money for nothing"], ["rick astley", "never gonna"], ["survivor", "eye of the tiger"], ["omd", "if you leave"],
    ],
  },
  {
    id: "jazz",
    alias: ["jazz & chill", "jazz and chill", "jazz", "jazz chill", "chill jazz", "smooth jazz"],
    nombre: { es: "Jazz & Chill", en: "Jazz & Chill" },
    consultas: ["jazz classics official audio", "smooth jazz chill", "best jazz songs", "jazz standards"],
    palabras: ["jazz"],
    clasicos: [["miles davis", ""], ["john coltrane", ""], ["ella fitzgerald", ""], ["louis armstrong", ""], ["billie holiday", ""], ["dave brubeck", "take five"], ["chet baker", ""], ["norah jones", ""]],
  },
  {
    id: "rock",
    alias: ["rock clasico", "classic rock", "rock", "rock classics"],
    nombre: { es: "Rock clásico", en: "Classic rock" },
    consultas: ["classic rock songs official music video", "best classic rock songs", "rock clásico videoclip oficial", "classic rock hits"],
    palabras: [],
    clasicos: [["queen", "bohemian"], ["led zeppelin", "stairway"], ["ac/dc", ""], ["guns n' roses", "sweet child"], ["the rolling stones", ""], ["pink floyd", ""], ["nirvana", "smells like"], ["deep purple", "smoke"], ["eagles", "hotel california"]],
  },
  {
    id: "cine",
    alias: ["cine epico", "epic movie", "cine", "bandas sonoras", "banda sonora", "soundtrack", "soundtracks", "peliculas", "movie themes", "epico"],
    nombre: { es: "Cine épico", en: "Epic movie themes" },
    consultas: ["epic movie themes soundtrack", "best movie soundtracks epic", "bandas sonoras épicas de cine", "iconic film scores"],
    palabras: [],
    clasicos: [["star wars", ""], ["gladiator", ""], ["interstellar", ""], ["pirates of the caribbean", ""], ["lord of the rings", ""], ["indiana jones", ""], ["jurassic park", ""], ["superman", ""], ["rocky", ""], ["titanic", ""]],
  },
  {
    id: "noventas",
    alias: ["anos 90", "90s", "noventas", "los 90", "nineties", "90 s"],
    nombre: { es: "Años 90", en: "90s" },
    consultas: ["90s hits official music video", "best 90s songs official video", "éxitos de los 90 videoclip oficial"],
    palabras: [],
    clasicos: [["nirvana", ""], ["spice girls", ""], ["backstreet boys", ""], ["britney spears", ""], ["oasis", "wonderwall"], ["tlc", ""], ["la oreja de van gogh", ""]],
  },
  {
    id: "pop-espanol",
    alias: ["pop espanol", "pop en espanol", "spanish pop", "musica espanola"],
    nombre: { es: "Pop español", en: "Spanish pop" },
    consultas: ["pop español grandes éxitos videoclip oficial", "mejores canciones pop español", "spanish pop hits official video"],
    palabras: [],
    clasicos: [],
  },
  {
    id: "flamenco",
    alias: ["flamenco", "rumba", "rumba flamenca"],
    nombre: { es: "Flamenco", en: "Flamenco" },
    consultas: ["flamenco grandes éxitos", "best flamenco songs", "rumba flamenca éxitos"],
    palabras: ["flamenc", "rumba"],
    clasicos: [],
  },
  {
    id: "disco",
    alias: ["disco", "disco music", "musica disco", "funk disco"],
    nombre: { es: "Disco", en: "Disco" },
    consultas: ["disco hits official video", "best disco songs 70s", "éxitos música disco"],
    palabras: ["disco"],
    clasicos: [["bee gees", "stayin"], ["donna summer", ""], ["chic", ""], ["abba", ""], ["gloria gaynor", "i will survive"]],
  },
  {
    id: "soul",
    alias: ["soul & funk", "soul and funk", "soul", "funk", "soul funk"],
    nombre: { es: "Soul & Funk", en: "Soul & Funk" },
    consultas: ["soul classics official video", "funk classics official video", "best soul funk songs"],
    palabras: [],
    clasicos: [["stevie wonder", ""], ["marvin gaye", ""], ["aretha franklin", ""], ["earth wind", ""], ["james brown", ""]],
  },
]);

/** Perfil del tema: curado si se reconoce, o genérico enriquecido con el texto que escribió Carlos. */
export function perfilTema(tema) {
  const limpio = limpiarTema(tema);
  const clave = claveTema(limpio);
  for (const t of TEMAS_CURADOS) {
    if (t.alias.includes(clave)) return { ...t, curado: true, tema: limpio };
  }
  // «música de navidad», «playlist navideña», «christmas party»… también reconocen el tema curado.
  const palabrasClave = clave.split(" ").filter((p) => !["musica", "music", "de", "la", "el", "los", "las", "playlist", "canciones", "songs", "para", "the", "of"].includes(p));
  for (const t of TEMAS_CURADOS) {
    if (palabrasClave.length && palabrasClave.every((p) => t.alias.includes(p) || t.alias.includes(palabrasClave.join(" ")))) return { ...t, curado: true, tema: limpio };
  }
  const nombre = limpio.charAt(0).toUpperCase() + limpio.slice(1);
  return {
    id: "libre",
    curado: false,
    tema: limpio,
    nombre: { es: nombre, en: nombre },
    consultas: [limpio + " official music video", "best " + limpio + " songs", limpio + " mejores canciones videoclip", limpio + " music"],
    palabras: palabrasClave.filter((p) => p.length >= 3),
    clasicos: [],
  };
}

const RE_COMPILACION = /\b(\d+\s*(mejores|best|top|grandes|hits)|top\s*\d+|los mejores|las mejores|best of|the best|greatest hits|playlist|mix|recopila|compilation|soundtracks|classics|clasicos|collection|coleccion|seleccion|selection|nostalgia|ambiente|ambience|\d+\s*(hours?|horas?)|\d+\s*h\b|non[- ]?stop|medley|megamix|full album|album completo|1 hour|hour)\b/i;
const RE_NO_MUSICA = /\b(karaoke|reaction|reaccion|reacciona|reacts|tutorial|lesson|how to play|como tocar|making of|making-of|behind the scenes|detras de|trailer|teaser|interview|entrevista|review|cover dance|dance cover|coreografia|choreography|explicad|historia de|the making|vevo footnotes|footnnotes|footnotes|shorts?|tiktok|8d audio|slowed|sped up|nightcore|1 hour loop|loop)\b/i;
const RE_NO_CANCION = /\b(backing track|tribute|tributo|improvis\w*|pov|reliving|you made it back|trailer|escena|scene|making|historia|history|documental|documentary|explicaci\w*)\b|😭|\bhits? (mix|of)\b/i;
const RE_DIRECTO_LARGO = /\b(full concert|concierto completo|live concert|en directo completo)\b/i;

/** ¿Sirve este vídeo de YouTube para pincharlo como una canción? */
export function descartable(v, maxSeg = DURACION_MAX) {
  if (!v || !/^[A-Za-z0-9_-]{11}$/.test(String(v.id || v.videoId || ""))) return "id";
  if (v.short) return "short";
  if (v.directo) return "directo";
  const t = String(v.titulo || v.title || "");
  const d = Number(v.duracion != null ? v.duracion : v.duration) || 0;
  if (d && d < DURACION_MIN) return "corto";
  if (d > maxSeg) return "largo";
  if (RE_COMPILACION.test(t)) return "recopilatorio";
  if (RE_NO_MUSICA.test(t) || RE_DIRECTO_LARGO.test(t)) return "no-musica";
  if (/#shorts?\b/i.test(t)) return "short";
  if (RE_NO_CANCION.test(t)) return "no-cancion";
  return "";
}

function limpiarTitulo(s) {
  return String(s || "")
    .replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

const RE_RUIDO = /\s*[\(\[][^\)\]]*(official|oficial|video|vídeo|audio|lyric|letra|hd|4k|remaster|visuali[sz]er|music video|videoclip|clip|mv|edition|version|versión|explicit)[^\)\]]*[\)\]]/gi;

/** Separa «Artista - Título (Official Video)» en artista y título de la canción. */
export function separarArtistaTitulo(tituloVideo, canal) {
  let t = limpiarTitulo(tituloVideo);
  t = t.replace(RE_RUIDO, "").replace(/\s*[\(\[]\s*[\)\]]/g, "").replace(/\s*\|.*$/, "").trim();
  t = t.replace(/\s*[-–—]\s*(official|oficial)\s*(music\s*)?(video|vídeo|audio)\s*$/i, "").trim();
  const canalLimpio = limpiarTitulo(canal).replace(/\s*-\s*Topic$/i, "").replace(/VEVO$/i, "").trim();
  const m = t.match(/^(.{1,80}?)\s+[-–—]\s+(.{1,120})$/);
  let artista = "";
  let titulo = t;
  if (m) {
    const izq = m[1].trim(), der = m[2].trim();
    const igualCanal = canalLimpio && claveTexto(der).replace(/\s+/g, "") === claveTexto(canalLimpio).replace(/\s+/g, "");
    if (igualCanal) { titulo = izq; artista = canalLimpio; } // «Mi Burrito Sabanero - Mundo Canticuentos»
    else { artista = izq; titulo = der; }
  }
  const comillas = titulo.match(/^"\s*(.+?)\s*"\s*(.*)$/) || titulo.match(/^“\s*(.+?)\s*”\s*(.*)$/);
  if (comillas) {
    titulo = comillas[1];
    if (!artista && comillas[2]) artista = comillas[2].replace(/^[-–—\s]+/, "");
  }
  titulo = titulo.replace(/^"\s*|\s*"$/g, "").trim();
  titulo = titulo.replace(/\s+[-–—]\s+(official|oficial)\s*[-–—]?\s*(\d{4})?\s*$/i, "").replace(/\s+[-–—]\s+(official|oficial)\s+(video|vídeo|audio|music video)\s*$/i, "").trim();
  if (!artista) {
    const c = limpiarTitulo(canal).replace(/\s*-\s*Topic$/i, "").replace(/VEVO$/i, "").trim();
    artista = c;
  }
  artista = artista.replace(/\s*(ft\.?|feat\.?|featuring)\s.*$/i, "").trim();
  titulo = titulo.replace(/^["“”']+|["“”']+$/g, "").trim();
  return { artista: artista.slice(0, 80), titulo: (titulo || limpiarTitulo(tituloVideo)).slice(0, 120) };
}

function claveTexto(s) {
  return String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\b(feat|ft|featuring)\b.*$/, "").replace(/[^a-z0-9]+/g, " ").trim();
}

/** Dos claves son la misma canción si coinciden o si una contiene a la otra (versiones, «~ Band Aid 1984», «SuperFestive»). */
export function mismaCancion(a, b) {
  if (!a || !b) return false;
  if (a === b) return true;
  const [corta, larga] = a.length <= b.length ? [a, b] : [b, a];
  return corta.length >= 10 && (" " + larga + " ").includes(" " + corta + " ");
}

/** Clave de canción para no repetir la misma canción en dos versiones (oficial, lyrics, remaster…). */
export function claveCancionDj(tituloVideo, canal) {
  const { artista, titulo } = separarArtistaTitulo(tituloVideo, canal);
  const tt = claveTexto(titulo).replace(/\b(live|en vivo|acoustic|acustico|remix|radio edit)\b/g, "").replace(/\s+/g, " ").trim();
  return tt || claveTexto(tituloVideo);
}

function contieneTema(texto, perfil) {
  const c = claveTema(texto);
  return (perfil.palabras || []).some((p) => p && c.includes(claveTema(p)));
}

/** Puntuación para ordenar: oficial, canal del artista (VEVO / Topic), clásico del tema, vistas, Stock de Admira. */
export function puntuarVideo(v, perfil, stock) {
  const t = String(v.titulo || v.title || "");
  const canal = String(v.canal || v.channel || "");
  const id = String(v.id || v.videoId || "");
  let p = 0;
  if (/\bofficial\b|\boficial\b/i.test(t)) p += 3;
  if (/vevo$/i.test(canal) || / - topic$/i.test(canal)) p += 2.5;
  if (/lyric|letra/i.test(t)) p -= 1.5;
  if (/\blive\b|\ben vivo\b|\ben directo\b/i.test(t)) p -= 1.5;
  if (/\bcover\b|\bremix\b/i.test(t)) p -= 2;
  if (/sub español|subtitul/i.test(t)) p -= 1;
  const tt = claveTexto(t + " " + canal);
  if ((perfil.clasicos || []).some(([a, s]) => (!a || tt.includes(claveTexto(a))) && (!s || tt.includes(claveTexto(s))))) p += 3;
  if ((perfil.palabras || []).length) p += contieneTema(t + " " + canal, perfil) ? 1.5 : -1.5;
  const vistas = Number(v.vistas) || 0;
  if (vistas > 0) p += Math.min(3, Math.log10(vistas) / 3);
  const enStock = !!(stock && stock.has && stock.has(id)) || !!v.yaEnStock || !!v.enStock;
  if (enStock) p += 2;
  const d = Number(v.duracion != null ? v.duracion : v.duration) || 0;
  if (d >= 120 && d <= 420) p += 0.5;
  return Math.round(p * 100) / 100;
}

/**
 * Candidatos ordenados y sin duplicados a partir de los resultados de varias búsquedas (y del Stock).
 * Devuelve hasta «limite» candidatos para comprobar después si se pueden incrustar.
 */
export function candidatosDj(listas, perfil, stock, limite = 24) {
  const porId = new Map();
  for (const lista of listas || []) {
    for (const v of lista || []) {
      const id = String((v && (v.id || v.videoId)) || "");
      if (!id || porId.has(id)) continue;
      if (descartable({ ...v, id })) continue;
      porId.set(id, v);
    }
  }
  let validos = [...porId.values()];
  if (!perfil.curado && (perfil.palabras || []).length) {
    // Tema libre: si hay suficientes vídeos que nombran el tema, fuera los que no lo mencionan (p. ej. «Boza» en «bossa nova»).
    const delTema = validos.filter((v) => contieneTema(String(v.titulo || v.title || "") + " " + String(v.canal || v.channel || ""), perfil)
      || (perfil.palabras.length > 1 && claveTema(String(v.titulo || v.title || "") + " " + String(v.canal || v.channel || "")).replace(/ /g, "").includes(perfil.palabras.join(""))));
    if (delTema.length >= MIN_PISTAS) validos = delTema;
  }
  const puntuados = validos.map((v) => ({ v, p: puntuarVideo(v, perfil, stock) })).sort((a, b) => b.p - a.p);
  const canciones = [];
  const artistas = new Map();
  const out = [];
  for (const { v, p } of puntuados) {
    const id = String(v.id || v.videoId);
    const tituloVideo = String(v.titulo || v.title || "");
    const canal = String(v.canal || v.channel || "");
    const clave = claveCancionDj(tituloVideo, canal);
    if (canciones.some((c) => mismaCancion(c, clave))) continue;
    canciones.push(clave);
    const { artista: artPrev } = separarArtistaTitulo(tituloVideo, canal);
    const claveArt = claveTexto(String(artPrev).split(/,|&| feat| ft/)[0]);
    if (claveArt && (artistas.get(claveArt) || 0) >= MAX_POR_ARTISTA) continue;
    if (claveArt) artistas.set(claveArt, (artistas.get(claveArt) || 0) + 1);
    const { artista, titulo } = separarArtistaTitulo(tituloVideo, canal);
    const enStock = !!(stock && stock.has && stock.has(id));
    out.push({
      videoId: id,
      titulo,
      artista,
      tituloVideo,
      canal,
      duracion: Number(v.duracion != null ? v.duracion : v.duration) || 0,
      vistas: Number(v.vistas) || 0,
      puntuacion: p,
      yaEnStock: enStock,
      stockId: enStock && stock.get(id) && stock.get(id).stockId ? String(stock.get(id).stockId) : "",
      origen: v.origen === "stock" ? "stock" : "youtube",
    });
    if (out.length >= limite) break;
  }
  return out;
}

function dur(seg) {
  const n = Math.max(0, Math.round(Number(seg) || 0));
  if (!n) return "";
  return Math.floor(n / 60) + ":" + String(n % 60).padStart(2, "0");
}

/** Frase del DJ para presentar una canción de la playlist. */
export function presentacionPista(pista, indice, total, perfil) {
  const quien = pista.artista ? pista.artista + " – " + pista.titulo : pista.titulo;
  const temaEs = perfil.nombre.es, temaEn = perfil.nombre.en;
  const es = indice === 0
    ? "Abrimos la sesión de " + temaEs + " con " + quien + "."
    : indice === total - 1
      ? "Y cerramos con " + quien + "."
      : ["Seguimos con ", "Ahora suena ", "Y ahora, ", "Subimos el ritmo con "][indice % 4] + quien + ".";
  const en = indice === 0
    ? "Opening the " + temaEn + " set with " + quien + "."
    : indice === total - 1
      ? "And closing with " + quien + "."
      : ["Next up, ", "Now playing ", "And now, ", "Turning it up with "][indice % 4] + quien + ".";
  return { es, en };
}

/** Presentación de la sesión DJ. */
export function presentacionDj(perfil, total) {
  const temaEs = perfil.nombre.es, temaEn = perfil.nombre.en;
  return {
    es: "🎧 ¡El Musicólogo se pone a los platos! Sesión DJ «" + temaEs + "»: " + total + " canciones elegidas para ti. ¡Que suene!",
    en: "🎧 The Musicologist hits the decks! DJ set “" + temaEn + "”: " + total + " hand-picked tracks for you. Let the music play!",
  };
}

/** Da forma final a la playlist (8–12 pistas) con URLs de reproducción y presentaciones. */
export function montarPlaylist(candidatos, perfil, maximo = OBJETIVO_PISTAS) {
  const lista = (candidatos || []).slice(0, Math.min(MAX_PISTAS, Math.max(1, maximo)));
  return lista.map((c, i) => ({
    posicion: i + 1,
    videoId: c.videoId,
    titulo: c.titulo,
    artista: c.artista,
    tituloVideo: c.tituloVideo,
    canal: c.canal,
    duracion: c.duracion,
    duracionTxt: dur(c.duracion),
    yaEnStock: !!c.yaEnStock,
    stockId: c.stockId || "",
    origen: c.origen || "youtube",
    thumbnail: "https://i.ytimg.com/vi/" + c.videoId + "/hqdefault.jpg",
    url: "https://www.youtube.com/watch?v=" + c.videoId,
    embedUrl: "https://www.youtube-nocookie.com/embed/" + c.videoId + "?rel=0&modestbranding=1&playsinline=1&enablejsapi=1&autoplay=1",
    presentacionDj: presentacionPista(c, i, lista.length, perfil),
  }));
}

/** Piezas del Stock de Admira con vídeo de YouTube de origen que encajan con el tema (para priorizarlas). */
export function piezasStockDelTema(items, perfil, idYoutubeDe) {
  const out = [];
  const claves = [...(perfil.palabras || [])];
  if (perfil.curado) for (const a of perfil.alias || []) if (a.length >= 3) claves.push(a);
  if (!claves.length) return out;
  for (const it of items || []) {
    if (!it || !["audio", "music", "video"].includes(it.type)) continue;
    const texto = String(it.title || "") + " " + (Array.isArray(it.tags) ? it.tags.join(" ") : "");
    const c = claveTema(texto);
    if (!claves.some((k) => { const kk = claveTema(k); return kk && new RegExp("(^| )" + kk.replace(/[.*+?^$()|[\]\\{}]/g, "\\$&") + "( |$)").test(c); })) continue; // palabra completa: «rock» no es «rockefeller»
    const id = idYoutubeDe(it.prompt) || idYoutubeDe(it.comment) || idYoutubeDe(it.externalRef);
    if (!id) continue;
    if (/formato-alterno/.test((it.tags || []).join(","))) continue; // adaptaciones verticales duplicadas
    const tituloStock = String(it.title || "").replace(/\s*·\s*#\d+.*$/, "").trim();
    if (!/\S\s[-–—]\s\S/.test(tituloStock)) continue; // solo canciones «Artista - Título», nunca recopilatorios ni vídeos de tema
    if (descartable({ id, titulo: tituloStock, duracion: 0 })) continue;
    out.push({ id, titulo: tituloStock, canal: "", duracion: 0, vistas: 0, origen: "stock", stockId: String(it.id || "") });
  }
  return out;
}


// Autor: no se aplica el límite de dos pistas por intérprete del modo Tema.
export function perfilAutor(tema) {
  return {
    tema, id: "autor", nombre: { es: tema, en: tema }, curado: false,
    consultas: [tema + " official music video", tema + " most popular songs", tema + " videos oficiales"],
  };
}

function normalizarAutor(s) {
  return limpiarTitulo(s).toLowerCase().normalize("NFD").replace(/\p{M}/gu, "")
    .replace(/[^\p{L}\p{N}]+/gu, "");
}

export function candidatosAutor(listas, autor, stock) {
  const clave = normalizarAutor(autor);
  const grupos = new Map(), vistos = new Set();
  for (const v of listas.flat()) {
    // Algunos cortos oficiales, como Thriller, superan los diez minutos.
    if (!clave || descartable(v, 1200) || vistos.has(v.id)) continue;
    vistos.add(v.id);
    const { artista, titulo } = separarArtistaTitulo(v.titulo, v.canal);
    const canal = normalizarAutor(v.canal).replace(/(vevo|official|oficial|topic)$/, "");
    if (normalizarAutor(artista) !== clave && !(artista === v.canal && canal === clave)) continue;
    if (/\b(cover|parodia|parody|remix|mashup|fanmade|impersonator|imitador)\b/i.test(v.titulo)) continue;
    const nombre = normalizarAutor(titulo.replace(/\s*[(\[][^)\]]*\b(live|en vivo|directo|acoustic|short film|feat|ft)\b[^)\]]*[)\]]/gi, "")
      .replace(/\s+(?:ft\.?|feat\.?|featuring|live at|live in|lyrics)(?:\s+.*)?$/i, ""));
    if (!nombre || (nombre === clave && !/\s+[-–—]\s+/.test(v.titulo))) continue;
    const vistas = Number(v.vistas) || 0;
    const grupo = grupos.get(nombre) || { vistas: 0, videos: [] };
    grupo.vistas = Math.max(grupo.vistas, vistas);
    const oficial = /\b(official|oficial)\b/i.test(v.titulo);
    const alternativo = /\b(audio|lyrics?|letra|live|en vivo|acoustic)\b/i.test(v.titulo);
    grupo.videos.push({
      videoId: v.id, titulo, artista, tituloVideo: v.titulo, canal: v.canal,
      duracion: v.duracion, vistas, yaEnStock: stock.has(v.id), stockId: stock.get(v.id)?.stockId,
      nombre, prioridad: (canal === clave ? 2 : 0) + Number(oficial) - (alternativo ? 4 : 0),
    });
    grupos.set(nombre, grupo);
  }
  const orden = [...grupos.values()].sort((a, b) => b.vistas - a.vistas);
  for (const g of orden) g.videos.sort((a, b) => b.prioridad - a.prioridad || b.vistas - a.vistas);
  // Reservar verificaciones para canciones distintas y para versiones de respaldo.
  return orden.slice(0, 16).flatMap((g, i) => g.videos.slice(0, i < OBJETIVO_PISTAS ? 2 : 1));
}
