/**
 * Win95 · El Musicólogo (Carlos, 22-12-2026): asistente de Admira que escucha el audio real
 * de Winamp en Win95 (AudioContext / AnalyserNode) e identifica qué canción está sonando.
 *
 * Reglas permanentes:
 * - Nunca inventar canciones ni metadatos: si Winamp está parado, en silencio o es un stream sin
 *   metadatos ni proveedor externo configurado, se dice con total claridad.
 * - El Musicólogo es figura masculina: al anunciar por voz usa SIEMPRE voz masculina (solo Mira
 *   Murati habla con voz femenina). Si no hay voz masculina disponible en el idioma activo, sale
 *   en solo texto.
 * - Módulo puro (sin DOM): probado por win95-musicologo.test.mjs.
 */

export const UMBRAL_RMS_AUDIO = 0.008;
export const UMBRAL_FREQ_AUDIO = 0.025;
export const MAX_HISTORIAL = 12;

const TEXTOS = {
  es: {
    parado: "Winamp no está sonando ahora mismo; dale al Play en Winamp para que pueda escuchar.",
    silencio: "Winamp está en Play pero no detecto señal de audio (volumen a cero o pista en silencio). Sube el volumen y vuelve a escuchar.",
    sinMetadatos: "Escucho música sonando en Winamp, pero es un stream externo sin metadatos ICY ni proveedor de reconocimiento configurado. No voy a inventarme el título.",
    fuenteStudio: "Catálogo Admira Studio",
    fuenteLocal: "Archivo local",
    fuenteStream: "Radio / Stream",
    fuenteSynth: "Sintetizador Winamp",
    fuenteAudd: "Reconocimiento de audio (AudD)",
    artistaDesconocido: "Artista sin especificar",
    anuncioConArtista: (t, a) => "Está sonando «" + t + "» de " + a + ".",
    anuncioSinArtista: (t) => "Está sonando «" + t + "».",
    apunteGraves: "señal con graves marcados",
    apunteAgudos: "señal brillante y aguda",
    apunteEquilibrada: "espectro equilibrado",
  },
  ca: {
    parado: "Winamp no està sonant ara mateix; prem Play a Winamp perquè pugui escoltar.",
    silencio: "Winamp està en Play però no detecto senyal d'àudio (volum a zero o pista en silenci). Puja el volum i torna a escoltar.",
    sinMetadatos: "Escolto música sonant a Winamp, però és un stream extern sense metadades ICY ni proveïdor de reconeixement configurat. No m'inventaré el títol.",
    fuenteStudio: "Catàleg Admira Studio",
    fuenteLocal: "Arxiu local",
    fuenteStream: "Ràdio / Stream",
    fuenteSynth: "Sintetitzador Winamp",
    fuenteAudd: "Reconeixement d'àudio (AudD)",
    artistaDesconocido: "Artista sense especificar",
    anuncioConArtista: (t, a) => "Està sonant «" + t + "» de " + a + ".",
    anuncioSinArtista: (t) => "Està sonant «" + t + "».",
    apunteGraves: "senyal amb greus marcats",
    apunteAgudos: "senyal brillant i agut",
    apunteEquilibrada: "espectre equilibrat",
  },
  en: {
    parado: "Winamp is not playing right now; press Play in Winamp so I can listen.",
    silencio: "Winamp is set to Play but I detect no audio signal (volume at zero or silent track). Turn up the volume and listen again.",
    sinMetadatos: "I hear audio playing in Winamp, but it is an external stream without ICY metadata or a configured audio-recognition provider. I will not guess the title.",
    fuenteStudio: "Admira Studio catalog",
    fuenteLocal: "Local file",
    fuenteStream: "Radio / Stream",
    fuenteSynth: "Winamp synthesizer",
    fuenteAudd: "Audio recognition (AudD)",
    artistaDesconocido: "Unspecified artist",
    anuncioConArtista: (t, a) => 'Now playing "' + t + '" by ' + a + ".",
    anuncioSinArtista: (t) => 'Now playing "' + t + '".',
    apunteGraves: "bass-forward signal",
    apunteAgudos: "bright high-frequency signal",
    apunteEquilibrada: "balanced spectrum",
  },
};

export function normalizarIdioma(lang) {
  const s = String(lang || "es").trim().toLowerCase();
  if (s.startsWith("ca")) return "ca";
  if (s.startsWith("en")) return "en";
  return "es";
}

export function textosIdioma(lang) {
  return TEXTOS[normalizarIdioma(lang)] || TEXTOS.es;
}

export function analizarFrecuencias(freqBytes, waveBytes, numBandas = 12) {
  const f = freqBytes && freqBytes.length ? freqBytes : null;
  const w = waveBytes && waveBytes.length ? waveBytes : null;

  let rms = 0;
  let peak = 0;
  if (w) {
    let sumSq = 0;
    for (let i = 0; i < w.length; i++) {
      const sample = (w[i] - 128) / 128;
      sumSq += sample * sample;
      const abs = Math.abs(sample);
      if (abs > peak) peak = abs;
    }
    rms = Math.sqrt(sumSq / w.length);
  }

  let energiaFreq = 0;
  let graves = 0;
  let medios = 0;
  let agudos = 0;
  const bandas = new Array(numBandas).fill(0);

  if (f) {
    let sumF = 0;
    const n = f.length;
    const c1 = Math.max(1, Math.floor(n * 0.12));
    const c2 = Math.max(c1 + 1, Math.floor(n * 0.45));
    let s1 = 0, s2 = 0, s3 = 0;
    for (let i = 0; i < n; i++) {
      const v = f[i] / 255;
      sumF += v;
      if (i < c1) s1 += v;
      else if (i < c2) s2 += v;
      else s3 += v;
    }
    energiaFreq = sumF / n;
    graves = s1 / c1;
    medios = s2 / Math.max(1, c2 - c1);
    agudos = s3 / Math.max(1, n - c2);

    const usable = Math.max(numBandas, Math.min(n, Math.floor(n * 0.72)));
    for (let b = 0; b < numBandas; b++) {
      const lo = Math.floor((b / numBandas) * usable);
      const hi = Math.max(lo + 1, Math.floor(((b + 1) / numBandas) * usable));
      let acc = 0;
      for (let k = lo; k < hi && k < n; k++) acc += f[k] / 255;
      bandas[b] = Number((acc / (hi - lo)).toFixed(3));
    }
  }

  const hayAudio = rms >= UMBRAL_RMS_AUDIO || energiaFreq >= UMBRAL_FREQ_AUDIO;
  const ref = Math.max(rms, energiaFreq * 0.5);
  const nivelDb = ref > 0.0001 ? Math.max(-60, Math.round(20 * Math.log10(ref))) : -60;
  const perfilEspectral = graves > medios * 1.25 && graves > 0.12
    ? "graves"
    : (agudos > graves * 1.2 && agudos > 0.08 ? "agudos" : "equilibrada");

  return {
    rms: Number(rms.toFixed(4)),
    peak: Number(peak.toFixed(4)),
    energiaFreq: Number(energiaFreq.toFixed(4)),
    bandas,
    hayAudio,
    nivelDb,
    perfilEspectral,
  };
}

export function estimarBpm(picosMs) {
  if (!Array.isArray(picosMs) || picosMs.length < 3) return null;
  const intervalos = [];
  for (let i = 1; i < picosMs.length; i++) {
    const dt = Number(picosMs[i]) - Number(picosMs[i - 1]);
    if (dt >= 250 && dt <= 1500) intervalos.push(dt);
  }
  if (intervalos.length < 2) return null;
  intervalos.sort((a, b) => a - b);
  const mediana = intervalos[Math.floor(intervalos.length / 2)];
  let bpm = 60000 / mediana;
  while (bpm < 65) bpm *= 2;
  while (bpm > 195) bpm /= 2;
  return Math.round(bpm);
}

export function limpiarTituloArchivo(raw, artistaActual = "") {
  let s = String(raw || "").trim();
  if (!s) return { artista: String(artistaActual || "").trim(), titulo: "" };
  try {
    if (/%[0-9a-f]{2}/i.test(s)) s = decodeURIComponent(s);
  } catch { /* conservar original */ }
  if (/^https?:\/\//i.test(s)) {
    try {
      const u = new URL(s);
      const seg = (u.pathname.split("/").pop() || "").trim();
      if (!seg || /^(stream|live|radio|listen|audio)$/i.test(seg.replace(/\.[a-z0-9]+$/i, ""))) {
        return { artista: String(artistaActual || "").trim(), titulo: "" };
      }
      s = seg;
    } catch {
      return { artista: String(artistaActual || "").trim(), titulo: "" };
    }
  }
  s = s.replace(/\.(mp3|wav|ogg|m4a|flac|aac|opus|webm|m3u8?)$/i, "");
  s = s.replace(/_/g, " ").replace(/\s+/g, " ").trim();
  s = s.replace(/^\d{1,3}\s*(?:\.|-|\))\s+/, "").trim();

  const art = String(artistaActual || "").trim();
  if (!art) {
    const m = s.match(/^(.+?)\s+[-–—]\s+(.+)$/);
    if (m && m[1].trim().length >= 2 && m[2].trim().length >= 2) {
      return { artista: m[1].trim(), titulo: m[2].trim() };
    }
  }
  return { artista: art, titulo: s };
}

export function formatearTiempo(seg) {
  const n = Number(seg);
  if (!isFinite(n) || n < 0) return "--:--";
  const total = Math.floor(n);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return m + ":" + (s < 10 ? "0" : "") + s;
}

export function clasificarFuente(track, lang = "es") {
  const T = textosIdioma(lang);
  if (!track) return T.fuenteStream;
  const src = String(track.src || "");
  if (track.local || /^(blob:|file:)/i.test(src)) return T.fuenteLocal;
  if (track.stockId || /admira\.(store|studio|tv|live)/i.test(src)) return T.fuenteStudio;
  if (/^https?:\/\//i.test(src) && !/\.(mp3|wav|ogg|m4a|flac|aac)(\?|$)/i.test(src)) return T.fuenteStream;
  if (!src) return T.fuenteSynth;
  return T.fuenteStream;
}

export function construirApunte(datos, lang = "es") {
  const T = textosIdioma(lang);
  const partes = [];
  if (datos.bpm && isFinite(datos.bpm) && datos.bpm >= 50 && datos.bpm <= 220) {
    partes.push(Math.round(datos.bpm) + " BPM");
  }
  if (datos.perfilEspectral === "graves") partes.push(T.apunteGraves);
  else if (datos.perfilEspectral === "agudos") partes.push(T.apunteAgudos);
  else if (datos.perfilEspectral === "equilibrada") partes.push(T.apunteEquilibrada);
  if (datos.fuente) partes.push(datos.fuente);
  if (datos.duracion > 0) partes.push(formatearTiempo(datos.duracion));
  return partes.join(" · ");
}

export function identificarPistaWinamp(estadoWinamp, muestraAudio, opciones = {}) {
  const lang = normalizarIdioma(opciones.idioma || "es");
  const T = textosIdioma(lang);
  const est = estadoWinamp || {};
  const muestra = muestraAudio || {};

  if (!est.open || est.state !== "play") {
    return {
      ok: false,
      motivo: "parado",
      mensaje: T.parado,
    };
  }

  const analizable = muestra.audioAnalizable !== false;
  if (analizable && muestra.hayAudio === false && Number(muestra.duracionMuestraMs || 0) >= 1200) {
    return {
      ok: false,
      motivo: "silencio",
      mensaje: T.silencio,
      nivelDb: muestra.nivelDb ?? -60,
    };
  }

  const track = est.track || null;
  const duracion = Number(est.duration || (track && track.duration) || 0);
  const transcurrido = Number(est.elapsed || 0);
  const bpm = Number(muestra.bpmEstimado || (track && track.bpm) || 0) || null;
  const nivelDb = typeof muestra.nivelDb === "number" ? muestra.nivelDb : null;
  const perfilEspectral = muestra.perfilEspectral || "equilibrada";

  const ext = opciones.reconocimientoExterno;
  if (ext && ext.ok && ext.titulo) {
    const res = {
      ok: true,
      metodo: ext.fuente || "audd",
      titulo: String(ext.titulo).trim(),
      artista: String(ext.artista || "").trim() || T.artistaDesconocido,
      album: String(ext.album || "").trim(),
      fuente: ext.fuente === "icy" ? T.fuenteStream : T.fuenteAudd,
      duracion,
      transcurrido,
      bpm,
      nivelDb,
      perfilEspectral,
      clave: String(ext.artista || "").toLowerCase() + "::" + String(ext.titulo).toLowerCase(),
    };
    res.apunte = construirApunte(res, lang);
    return res;
  }

  if (est.icyTitle && String(est.icyTitle).trim()) {
    const parsed = limpiarTituloArchivo(est.icyTitle);
    if (parsed.titulo) {
      const res = {
        ok: true,
        metodo: "icy",
        titulo: parsed.titulo,
        artista: parsed.artista || T.artistaDesconocido,
        album: String(est.icyStation || "").trim(),
        fuente: T.fuenteStream,
        duracion,
        transcurrido,
        bpm,
        nivelDb,
        perfilEspectral,
        clave: "icy::" + parsed.artista.toLowerCase() + "::" + parsed.titulo.toLowerCase(),
      };
      res.apunte = construirApunte(res, lang);
      return res;
    }
  }

  if (track) {
    const parsed = limpiarTituloArchivo(track.title || track.name || track.src || "", track.artist || "");
    if (parsed.titulo) {
      const fuente = clasificarFuente(track, lang);
      const res = {
        ok: true,
        metodo: track.src ? "winamp-track" : "winamp-synth",
        titulo: parsed.titulo,
        artista: parsed.artista || T.artistaDesconocido,
        album: String(track.album || "").trim(),
        fuente,
        duracion,
        transcurrido,
        bpm,
        nivelDb,
        perfilEspectral,
        clave: String(track.stockId || track.src || (parsed.artista + "::" + parsed.titulo)).toLowerCase(),
      };
      res.apunte = construirApunte(res, lang);
      return res;
    }
  }

  return {
    ok: false,
    motivo: "stream-sin-metadatos",
    mensaje: T.sinMetadatos,
    nivelDb,
  };
}

export function fraseAnuncio(res, idioma = "es") {
  if (!res || !res.ok || !res.titulo) return "";
  const T = textosIdioma(idioma);
  const sinArt = !res.artista || res.artista === T.artistaDesconocido || /^(artista sin especificar|unspecified artist|artista sense especificar)$/i.test(res.artista);
  return sinArt ? T.anuncioSinArtista(res.titulo) : T.anuncioConArtista(res.titulo, res.artista);
}

const VOCES_FEMENINAS = /\b(m[oó]nica|paulina|helena|laura|elvira|luc[ií]a|conchita|marisol|paloma|herena|montserrat|joana|shelley|sandy|flo|samantha|victoria|karen|moira|tessa|serena|aria|jenny|zira|susan|hazel|catherine|allison|ava|nicky|kate|fiona|veena|emily|emma|amy|joanna|salli|kendra|kimberly|ivy|celeste|female|mujer|dona)\b/i;
const VOCES_MASCULINAS = /\b(jorge|diego|[aá]lvaro|alvaro|juan|pablo|gonzalo|tom[aá]s|alonso|carlos|sergio|enrique|ra[uú]l|david|daniel|alex|aaron|arthur|fred|ralph|reed|rocko|grandpa|guy|ryan|christopher|eric|andrew|brian|george|oliver|enric|pau|marc|male|hombre|home)\b/i;

export function esVozFemenina(v) {
  const nombre = String((v && v.name) || "");
  return VOCES_FEMENINAS.test(nombre);
}

export function esVozMasculina(v) {
  const nombre = String((v && v.name) || "");
  if (VOCES_FEMENINAS.test(nombre)) return false;
  return VOCES_MASCULINAS.test(nombre);
}

export function elegirVozMasculina(voces, idioma = "es") {
  const lista = Array.isArray(voces) ? voces : [];
  const lang = normalizarIdioma(idioma);
  const pref = lang === "ca" ? /^ca([-_]|$)/i : (lang === "en" ? /^en([-_]|$)/i : /^es([-_]|$)/i);
  const delIdioma = lista.filter((v) => pref.test(String((v && v.lang) || "")));
  const masculinas = delIdioma.filter((v) => esVozMasculina(v));
  if (masculinas.length) return masculinas[0];
  const noFemeninas = delIdioma.filter((v) => !esVozFemenina(v) && !/google\s+espa[nñ]ol/i.test(String((v && v.name) || "")));
  if (noFemeninas.length) return noFemeninas[0];
  return null;
}

export function actualizarHistorial(historial, identificacion, max = MAX_HISTORIAL, ahoraIso = "") {
  const prev = Array.isArray(historial) ? historial.slice() : [];
  if (!identificacion || !identificacion.ok || !identificacion.titulo) return prev;
  if (prev.length && prev[0].clave === identificacion.clave) return prev;
  const hora = ahoraIso || new Date().toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
  const entrada = {
    clave: identificacion.clave,
    titulo: identificacion.titulo,
    artista: identificacion.artista,
    fuente: identificacion.fuente,
    bpm: identificacion.bpm || null,
    duracion: identificacion.duracion || 0,
    hora,
  };
  return [entrada, ...prev].slice(0, Math.max(1, max));
}

const YT_ID_RE = /^[A-Za-z0-9_-]{11}$/;

/**
 * Construye una consulta limpia de YouTube para la canción identificada.
 * Devuelve "" si no hay canción identificada (Winamp parado/silencio/sin metadatos).
 */
export function construirQueryYoutube(res) {
  if (!res || !res.ok || !res.titulo) return "";
  const titulo = String(res.titulo || "").trim();
  const artRaw = String(res.artista || "").trim();
  const sinArt = !artRaw || /^(artista sin especificar|unspecified artist|artista sense especificar)$/i.test(artRaw);
  const base = sinArt ? titulo : (artRaw + " - " + titulo);
  return (base + " official video").replace(/\s+/g, " ").trim().slice(0, 140);
}

/** URL segura de embed YouTube (youtube-nocookie, sin autoplay encima de Winamp). */
export function urlEmbedYoutube(videoId) {
  const id = String(videoId || "").trim();
  if (!YT_ID_RE.test(id)) return "";
  return "https://www.youtube-nocookie.com/embed/" + id + "?rel=0&modestbranding=1&playsinline=1";
}

/** Embed modo cine (Carlos t565u): autoplay en mute, sin controles ni cartelas, en bucle. */
export function urlEmbedYoutubeCine(videoId) {
  const id = String(videoId || "").trim();
  if (!YT_ID_RE.test(id)) return "";
  return "https://www.youtube-nocookie.com/embed/" + id + "?autoplay=1&mute=1&controls=0&modestbranding=1&rel=0&iv_load_policy=3&disablekb=1&fs=0&playsinline=1&loop=1&playlist=" + id + "&enablejsapi=1";
}

/** URL real del Admira.Studio Importer (mismo contrato que el handoff de Chrome / Netscape Win95). */
export function urlAdmiraStudioImporter(videoId) {
  const id = String(videoId || "").trim();
  if (!YT_ID_RE.test(id)) return "";
  const ytUrl = "https://www.youtube.com/watch?v=" + id;
  return "https://admira.studio/stock.html?importSource=chrome&importUrl=" + encodeURIComponent(ytUrl);
}

/** Normaliza y valida resultados de /api/musicologo/youtube descartando cualquier videoId inválido. */
export function normalizarVideosYoutube(lista) {
  if (!Array.isArray(lista)) return [];
  const out = [];
  const seen = new Set();
  for (const v of lista) {
    const id = String((v && (v.videoId || v.id)) || "").trim();
    if (!YT_ID_RE.test(id) || seen.has(id)) continue;
    seen.add(id);
    out.push({
      videoId: id,
      title: String((v && (v.title || v.titulo)) || "").trim(),
      channel: String((v && (v.channel || v.canal)) || "").trim(),
      duration: Number((v && (v.duration || v.duracion)) || 0) || 0,
      thumbnail: "https://i.ytimg.com/vi/" + id + "/hqdefault.jpg",
      url: "https://www.youtube.com/watch?v=" + id,
      embedUrl: urlEmbedYoutubeCine(id),
      importerUrl: urlAdmiraStudioImporter(id),
      yaEnStock: !!(v && v.yaEnStock),
      stockId: String((v && v.stockId) || ""),
    });
  }
  return out;
}
