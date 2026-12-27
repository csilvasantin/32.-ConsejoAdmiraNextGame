/**
 * El Musicólogo · escucha real (#8381). Lógica pura compartida por el cliente (Win95) y el
 * endpoint POST /api/musicologo/escuchar (Cloudflare Pages Functions).
 *
 * - esRecopilatorio(): una pista larga (≥ 10 min) o con título de mix/recopilatorio NO se
 *   identifica por su título: hay que escuchar lo que suena.
 * - submuestrear()/codificarWav(): fragmento real de la salida de Winamp → WAV PCM16 mono 16 kHz.
 * - puntuarLetra()/elegirCandidato(): una canción solo se da por buena si su letra real
 *   (lrclib) contiene lo transcrito. Nunca se inventa ni se devuelve el nombre del mix.
 */

export const DURACION_RECOPILATORIO_S = 600;
export const SR_ESCUCHA = 16000;
export const MS_FRAGMENTO = 10000;
export const MIN_PALABRAS_LETRA = 4;
export const MIN_RUN = 5;
export const MIN_DISTINTAS = 4;

const RE_RECOPILATORIO = /\b(mix|megamix|mixtape|medley|non[- ]?stop|recopilatorio|recopilaci[oó]n|compilation|compilaci[oó]|best\s+of|the\s+best|best\b.*\bsongs|greatest\s+hits|hits|grandes\s+[eé]xitos|lo\s+mejor\s+de|playlist|lista\s+de\s+reproducci[oó]n|full\s+album|[aá]lbum\s+completo|top\s+\d+|\d+\s+songs|canciones)\b/i;

export function esRecopilatorio(track, duracionSeg = 0) {
  const t = track || {};
  const dur = Number(duracionSeg || t.duration || 0);
  if (isFinite(dur) && dur >= DURACION_RECOPILATORIO_S) return true;
  const titulo = String(t.title || t.name || "") + " " + String(t.album || "");
  return RE_RECOPILATORIO.test(titulo);
}

/** Promedia (anti-alias simple) y reduce de `de` Hz a `a` Hz. */
export function submuestrear(muestras, de, a = SR_ESCUCHA) {
  const src = muestras || new Float32Array(0);
  if (!de || de <= a) return Float32Array.from(src);
  const ratio = de / a;
  const n = Math.floor(src.length / ratio);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const ini = Math.floor(i * ratio), fin = Math.min(src.length, Math.floor((i + 1) * ratio));
    let s = 0;
    for (let j = ini; j < fin; j++) s += src[j];
    out[i] = fin > ini ? s / (fin - ini) : 0;
  }
  return out;
}

/** WAV PCM 16 bits mono. Devuelve Uint8Array. */
export function codificarWav(muestras, sampleRate = SR_ESCUCHA) {
  const n = muestras.length;
  const buf = new ArrayBuffer(44 + n * 2);
  const v = new DataView(buf);
  const str = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  str(0, "RIFF"); v.setUint32(4, 36 + n * 2, true); str(8, "WAVE");
  str(12, "fmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, sampleRate, true); v.setUint32(28, sampleRate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  str(36, "data"); v.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) {
    const s = Math.max(-1, Math.min(1, muestras[i] || 0));
    v.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  return new Uint8Array(buf);
}

export function rmsMuestras(muestras) {
  if (!muestras || !muestras.length) return 0;
  let s = 0;
  for (let i = 0; i < muestras.length; i++) s += muestras[i] * muestras[i];
  return Math.sqrt(s / muestras.length);
}

export function aBase64(bytes) {
  let bin = "";
  const paso = 0x8000;
  for (let i = 0; i < bytes.length; i += paso) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + paso));
  return btoa(bin);
}

const CONTRACCIONES = [
  [/\b(\w+)'re\b/g, "$1 are"], [/\b(\w+)'ve\b/g, "$1 have"], [/\b(\w+)'ll\b/g, "$1 will"],
  [/\b(\w+)'d\b/g, "$1 would"], [/\bi'm\b/g, "i am"], [/\b(\w+)n't\b/g, "$1 not"], [/\b(\w+)in'\b/g, "$1ing"],
];

export function palabrasLetra(texto) {
  let s = String(texto || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[’`´]/g, "'");
  for (const [re, rep] of CONTRACCIONES) s = s.replace(re, rep);
  return s.replace(/'s\b/g, "").replace(/[^a-z0-9ñç\s]/g, " ").split(/\s+/).filter(Boolean);
}

function lev1(a, b) {
  // ¿distancia de edición ≤ 1?
  if (a === b) return true;
  const la = a.length, lb = b.length;
  if (Math.abs(la - lb) > 1) return false;
  let i = 0, j = 0, dif = 0;
  while (i < la && j < lb) {
    if (a[i] === b[j]) { i++; j++; continue; }
    if (++dif > 1) return false;
    if (la > lb) i++; else if (lb > la) j++; else { i++; j++; }
  }
  return dif + (la - i) + (lb - j) <= 1;
}

export function palabraParecida(a, b) {
  if (a === b) return true;
  return a.length >= 4 && b.length >= 4 && lev1(a, b);
}

/**
 * Verificación de letra: la secuencia CONTIGUA más larga de palabras de la transcripción que
 * aparece en la letra (tolera una letra mal oída por palabra de ≥ 4 letras). Bigramas sueltos
 * no bastan: «the world» está en cientos de canciones. Devuelve
 * { cobertura (run / palabras oídas), coincidencias (palabras del run), distintas, total }.
 */
export function puntuarLetra(transcripcion, letra) {
  const t = palabrasLetra(transcripcion).slice(0, 80);
  if (!t.length) return { cobertura: 0, coincidencias: 0, distintas: 0, total: 0 };
  const L = palabrasLetra(letra).slice(0, 1500);
  let mejor = 0, fin = 0;
  let prev = new Uint16Array(L.length + 1);
  for (let i = 1; i <= t.length; i++) {
    const cur = new Uint16Array(L.length + 1);
    for (let j = 1; j <= L.length; j++) {
      if (palabraParecida(t[i - 1], L[j - 1])) {
        cur[j] = prev[j - 1] + 1;
        if (cur[j] > mejor) { mejor = cur[j]; fin = i; }
      }
    }
    prev = cur;
  }
  const run = t.slice(fin - mejor, fin);
  return { cobertura: mejor / t.length, coincidencias: mejor, distintas: new Set(run).size, total: t.length };
}

export function letraSuficiente(transcripcion) {
  const pal = palabrasLetra(transcripcion);
  if (pal.length < MIN_PALABRAS_LETRA) return false;
  // Whisper rellena el silencio o la música sin voz con frases típicas.
  const s = pal.join(" ");
  if (/^(thank you|thanks for watching|music|instrumental|subtitles by|you)( \w+){0,4}$/.test(s)) return false;
  if (new Set(pal).size < 3) return false;
  // «I don't need it» está en decenas de canciones: hacen falta palabras con contenido, no solo muletillas (27-12-2026,
  // en un recopilatorio real se dio por «I Don't Need It» de Jamie Foxx lo que era «True» de Spandau Ballet).
  const contenido = new Set(pal.filter((p) => !PALABRAS_VACIAS.has(p))).size;
  return contenido >= 3 || (contenido === 2 && pal.length >= 7);
}

/**
 * candidatos: [{ titulo, artista, letras: [texto…] }]. Devuelve el mejor que supere el umbral
 * o null. Nunca devuelve un candidato sin letra verificada.
 */
export const MIN_COBERTURA_GLOBAL = 0.6;   // parte de TODA la letra oída que debe estar, en orden, en la canción
export const MIN_FRASES_CUBIERTAS = 0.5;   // parte de los versos oídos que deben aparecer en la canción
const PALABRAS_VACIAS = new Set("a an the and or but of to in on at for with i you he she it we they me him her us them my your his its our their is am are was were be been do does did have has had will would can could just so oh ooh yeah ah uh la na that this there here not no yes all then than as by from up out if".split(" "));

/** Subsecuencia común más larga (en orden, con huecos) tolerando una letra mal oída en palabras de ≥ 4 letras. */
function subsecuenciaComun(t, L) {
  let prev = new Uint16Array(L.length + 1);
  for (let i = 1; i <= t.length; i++) {
    const cur = new Uint16Array(L.length + 1);
    for (let j = 1; j <= L.length; j++) {
      cur[j] = palabraParecida(t[i - 1], L[j - 1]) ? prev[j - 1] + 1 : Math.max(prev[j], cur[j - 1]);
    }
    prev = cur;
  }
  return prev[L.length];
}

/**
 * Verificación global (24-12-2026): no basta un verso compartido. «All the way, promise me just one more night / There we go,
 * our separate ways / We always have time» comparte «promise me just one more night» con «One More Night» de Phil Collins,
 * pero el resto de lo oído no está en esa canción. Se mide:
 *  - global: subsecuencia común en orden / palabras oídas (en un tramo de la letra de ~2,5× lo oído);
 *  - frases: versos oídos (cortes por puntuación de la transcripción) cuyas palabras aparecen casi todas en la canción.
 */
export function puntuarLetraGlobal(transcripcion, letra) {
  const t = palabrasLetra(transcripcion).slice(0, 80);
  const L = palabrasLetra(letra).slice(0, 1500);
  if (!t.length || !L.length) return { global: 0, frases: 0, versos: 0 };
  const ancho = Math.max(24, Math.ceil(t.length * 2.5));
  let mejor = 0;
  const paso = Math.max(4, Math.floor(ancho / 3));
  for (let ini = 0; ini < L.length; ini += paso) {
    const w = L.slice(ini, ini + ancho);
    const c = subsecuenciaComun(t, w);
    if (c > mejor) mejor = c;
    if (ini + ancho >= L.length) break;
  }
  const enLetra = (p) => L.some((q) => palabraParecida(p, q));
  const versos = String(transcripcion || "").split(/[,.;:!?\n]+/).map((v) => palabrasLetra(v)).filter((v) => v.length >= 3);
  let cubiertos = 0;
  for (const v of versos) {
    const contenido = v.filter((p) => !PALABRAS_VACIAS.has(p));
    const base = contenido.length >= 2 ? contenido : v;
    if (base.filter(enLetra).length / base.length >= 0.75) cubiertos++;
  }
  return { global: mejor / t.length, frases: versos.length ? cubiertos / versos.length : 1, versos: versos.length };
}

/**
 * candidatos: [{ titulo, artista, letras: [texto…] }]. Devuelve el mejor que supere el umbral
 * o null. Nunca devuelve un candidato sin letra verificada.
 */
export function elegirCandidato(transcripcion, candidatos) {
  let mejor = null;
  for (const c of candidatos || []) {
    if (!c || !c.titulo) continue;
    for (const letra of c.letras || []) {
      const p = puntuarLetra(transcripcion, letra);
      if (!(p.coincidencias >= MIN_RUN && p.distintas >= MIN_DISTINTAS)) continue;
      const g = puntuarLetraGlobal(transcripcion, letra);
      if (g.global < MIN_COBERTURA_GLOBAL) continue;
      if (g.versos >= 2 && g.frases < MIN_FRASES_CUBIERTAS) continue;
      const puntos = g.global + p.cobertura / 10;
      if (!mejor || puntos > mejor.puntos) {
        mejor = { titulo: String(c.titulo).trim(), artista: String(c.artista || "").trim(), cobertura: Math.round(g.global * 100) / 100, coincidencias: p.coincidencias, puntos };
      }
    }
  }
  if (mejor) delete mejor.puntos;
  return mejor;
}

/**
 * Búsqueda sin canción en pantalla (27-12-2026): se graba sin parar y se consulta con lo último oído a los 6, 10 y 14 s y luego
 * cada 5 s (cada 10 s pasado un minuto), sin esperar a la respuesta anterior. Antes: 12 s de grabación, respuesta y 8 s sin oír.
 */
export const SEG_VENTANA_BUSQUEDA = 14;
export const MAX_CONSULTAS_A_LA_VEZ = 3;
export function siguienteConsulta(hechas) {
  if (hechas < 3) return 6 + 4 * hechas;
  const n = hechas - 2;
  return n <= 9 ? 14 + 5 * n : 59 + 10 * (n - 9);
}

/**
 * Una frase suelta está en muchas canciones: «there's no turning back» se dio por la de Sarah Blasko sonando «Young Hearts».
 * Con menos de estas palabras distintas el acierto es provisional: lo confirma otra escucha con más letra.
 */
export const MIN_PALABRAS_SEGURAS = 12;
export function palabrasDistintas(texto) {
  return new Set(palabrasLetra(texto)).size;
}

export function claveTitulo(t) {
  return palabrasLetra(String(t || "").replace(/\(.*?\)|\[.*?\]/g, "")).join(" ") || palabrasLetra(t).join(" ");
}

/**
 * ¿Basta esta escucha para nombrar la canción? Sí con letra de sobra (12 palabras distintas, 3 de ellas con contenido: con 8,
 * «I've never felt this way before» se dio por una de Duke Ellington sonando «The Time of My Life») o con un estribillo corto si dos modelos apuestan antes que nada por la misma.
 */
export function aciertoSeguro(transcripcion, titulo, primeras = []) {
  const pal = new Set(palabrasLetra(transcripcion));
  const contenido = [...pal].filter((p) => !PALABRAS_VACIAS.has(p) && !/^(when|where|what|then|there|here|now|never|ever|always)$/.test(p)).length;
  if (pal.size >= MIN_PALABRAS_SEGURAS && contenido >= 3) return true;
  return pal.size >= 6 && primeras.filter((t) => t === claveTitulo(titulo)).length >= 2;
}

/** «12 s», «1 min 05 s». */
export function textoSegundos(seg) {
  const s = Math.max(0, Math.floor(Number(seg) || 0));
  return s < 60 ? s + " s" : Math.floor(s / 60) + " min " + String(s % 60).padStart(2, "0") + " s";
}

export function claveCancion(titulo, artista) {
  const n = (s) => palabrasLetra(String(s || "").replace(/\(.*?\)|\[.*?\]/g, "")).join(" ");
  return "escucha::" + n(artista) + "::" + n(titulo);
}

/** Un recopilatorio nunca es «la canción»: descarta candidatos iguales al título del mix. */
export function esNombreDelMix(titulo, tituloMix) {
  const a = palabrasLetra(titulo).join(" "), b = palabrasLetra(tituloMix).join(" ");
  return !!a && !!b && (a === b || (b.length > 12 && a.includes(b)));
}

const TEXTOS = {
  es: {
    escuchando: "Escuchando…",
    escuchandoMix: (m) => "Escuchando el recopilatorio «" + m + "» para saber qué canción suena ahora…",
    reintento: "Aún no estoy seguro (puede ser una transición o una parte sin voz). Sigo escuchando…",
    sinCaptura: "No puedo grabar la salida de Winamp ahora mismo (¿volumen a cero o pista protegida?).",
    sesion: "Inicia sesión en admira.live para que pueda escuchar la música de verdad.",
    enMix: (m) => "En: " + m,
    fuenteLetra: "Escucha real · letra verificada",
    fuenteHuella: "Escucha real · huella acústica",
    letra: "Letra oída",
  },
  ca: {
    escuchando: "Escoltant…",
    escuchandoMix: (m) => "Escoltant el recopilatori «" + m + "» per saber quina cançó sona ara…",
    reintento: "Encara no n'estic segur (pot ser una transició o una part sense veu). Continuo escoltant…",
    sinCaptura: "Ara mateix no puc gravar la sortida de Winamp (volum a zero o pista protegida?).",
    sesion: "Inicia sessió a admira.live perquè pugui escoltar la música de veritat.",
    enMix: (m) => "A: " + m,
    fuenteLetra: "Escolta real · lletra verificada",
    fuenteHuella: "Escolta real · empremta acústica",
    letra: "Lletra sentida",
  },
  en: {
    escuchando: "Listening…",
    escuchandoMix: (m) => "Listening to the compilation \"" + m + "\" to find out which song is playing now…",
    reintento: "Not sure yet (it may be a transition or a part without vocals). Still listening…",
    sinCaptura: "I can't record Winamp's output right now (volume at zero or a protected track?).",
    sesion: "Sign in to admira.live so I can really listen to the music.",
    enMix: (m) => "On: " + m,
    fuenteLetra: "Live listening · verified lyrics",
    fuenteHuella: "Live listening · audio fingerprint",
    letra: "Lyrics heard",
  },
};

export function textosEscucha(lang) {
  const s = String(lang || "es").toLowerCase();
  return TEXTOS[s.startsWith("en") ? "en" : s.startsWith("ca") ? "ca" : "es"];
}
