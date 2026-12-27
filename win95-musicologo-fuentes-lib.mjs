/**
 * Win95 · Fuentes de audio para El Musicólogo.
 * Permite escuchar no solo Winamp, sino cualquier fuente activa dentro de Win95
 * (XpaceOS «Escuchar aquí» / salida local, Media Player, Napster), una pestaña o
 * el audio del equipo (getDisplayMedia) o el micrófono de la sala (getUserMedia).
 * Bilingüe ES/EN mediante AdmiraIdioma.t (sin catalán). Lógica pura y testeable.
 */

export const MODOS_FUENTE = Object.freeze(["auto", "winamp", "mediaplayer", "equipo", "microfono"]);

const PRIORIDAD_BASE = Object.freeze({
  winamp: 1,
  xpaceos: 2,
  mediaplayer: 3,
  napster: 4,
  equipo: 5,
  microfono: 6,
});

/** Devuelve el texto en castellano o inglés (AdmiraIdioma.t por defecto, sin catalán). */
export function textoFuente(es, en, lang) {
  if (typeof lang === "string" && lang.trim()) {
    return /^en\b/i.test(lang.trim()) ? en : es;
  }
  const api = globalThis.AdmiraIdioma;
  if (api && typeof api.t === "function") return api.t(es, en);
  const docLang = globalThis.document?.documentElement?.getAttribute?.("lang") || "";
  return /^en\b/i.test(docLang.trim()) ? en : es;
}

/** Etiqueta corta de cada modo del selector. */
export function etiquetaModo(modo, lang) {
  const m = String(modo || "auto").toLowerCase();
  if (m === "winamp") return "Winamp";
  if (m === "mediaplayer") return "Admira Media Player";
  if (m === "equipo") return textoFuente("Pestaña o equipo", "Tab or system", lang);
  if (m === "microfono") return textoFuente("Micrófono (sala)", "Microphone (room)", lang);
  return textoFuente("Automático (Win95)", "Auto (Win95)", lang);
}

/** Etiqueta legible de una fuente concreta (XpaceOS · equipo, Winamp, Media Player, Napster, etc.). */
export function etiquetaFuenteActiva(fuente, lang) {
  if (!fuente || typeof fuente !== "object") return "";
  const tipo = String(fuente.tipo || fuente.id || "").toLowerCase();
  if (tipo === "xpaceos") {
    const eq = String(fuente.equipo || "").trim();
    return eq ? "XpaceOS · " + eq : "XpaceOS";
  }
  if (tipo === "winamp") return "Winamp";
  if (tipo === "mediaplayer") return "Media Player";
  if (tipo === "napster") return "Napster";
  if (tipo === "equipo") return textoFuente("Pestaña o equipo", "Tab or system", lang);
  if (tipo === "microfono") return textoFuente("Micrófono (sala)", "Microphone (room)", lang);
  return String(fuente.etiqueta || "").trim();
}

/** Texto del indicador vivo: «Escuchando: XpaceOS · iPhone 14 Pro Max». */
export function textoEscuchandoFuente(fuente, lang) {
  const etq = etiquetaFuenteActiva(fuente, lang);
  if (!etq) return textoFuente("Sin señal activa", "No active signal", lang);
  return textoFuente("Escuchando: " + etq, "Listening: " + etq, lang);
}

/** Mensajes ES/EN del selector de fuentes y de la escucha multi-fuente. */
export function textosFuentes(lang) {
  return {
    tituloPanel: textoFuente("El Musicólogo · oído de Win95", "The Musicologist · Win95 ear", lang),
    ariaPanel: textoFuente("Panel de El Musicólogo · Oído de Win95", "The Musicologist panel · Win95 ear", lang),
    etiquetaSelector: textoFuente("Fuente", "Source", lang),
    tituloSelector: textoFuente(
      "Elige qué audio escucha El Musicólogo: Win95 automático, pestaña/equipo o micrófono",
      "Choose which audio The Musicologist listens to: Win95 auto, tab/system or microphone",
      lang,
    ),
    escuchandoFuente: (f) => {
      const etq = etiquetaFuenteActiva(f, lang);
      return textoFuente(
        "Escuchando " + (etq || "el audio activo") + " para identificar qué suena…",
        "Listening to " + (etq || "the active audio") + " to identify what is playing…",
        lang,
      );
    },
    sinAudioCompartido: textoFuente(
      "No llega audio de la pestaña o del equipo. Vuelve a elegir «Pestaña o equipo» y marca «Compartir audio».",
      "No audio was shared from the tab or system. Pick “Tab or system” again and check “Share audio”.",
      lang,
    ),
    permisoEquipoDenegado: textoFuente(
      "No se ha compartido ninguna pestaña ni audio del equipo.",
      "No tab or system audio was shared.",
      lang,
    ),
    sinSoporteEquipo: textoFuente(
      "Este navegador no permite capturar el audio de otra pestaña o del equipo.",
      "This browser cannot capture audio from another tab or the system.",
      lang,
    ),
    permisoMicroDenegado: textoFuente(
      "No tengo permiso para usar el micrófono. Concede acceso al micrófono para escuchar la sala.",
      "Microphone permission was denied. Allow microphone access to listen to the room.",
      lang,
    ),
    sinSoporteMicro: textoFuente(
      "Este navegador no ofrece acceso al micrófono.",
      "This browser does not support microphone capture.",
      lang,
    ),
    sinCapturaFuente: (f) => {
      const etq = etiquetaFuenteActiva(f, lang);
      return textoFuente(
        "No puedo capturar el audio de " + (etq || "esta fuente") + " directamente. Prueba con «Pestaña o equipo».",
        "I can't capture audio from " + (etq || "this source") + " directly. Try “Tab or system”.",
        lang,
      );
    },
    compartirDetenido: textoFuente(
      "Se detuvo la captura de audio. Vuelve a elegir la fuente si quieres seguir escuchando.",
      "Audio capture stopped. Pick the source again if you want to keep listening.",
      lang,
    ),
  };
}

/** Comprueba si una URL admite crossOrigin="anonymous" con seguridad (Admira Stock/API o mismo origen). */
export function esUrlCorsSegura(url, originActual = "") {
  const s = String(url || "").trim();
  if (!s || /^(blob|data):/i.test(s)) return false;
  if (s.startsWith("/") && !s.startsWith("//")) return true;
  try {
    const base = originActual || (typeof location !== "undefined" && location?.origin) || "https://www.admira.live";
    const u = new URL(s, base);
    if (u.origin === base) return true;
    return u.protocol === "https:" && (u.hostname === "stock.admira.store" || u.hostname === "api.admira.store");
  } catch {
    return false;
  }
}

/** Calcula RMS normalizado (0..1) desde un buffer de tiempo (Uint8Array 0..255 o Float32Array). */
export function nivelRmsDesdeWave(wave) {
  if (!wave || !wave.length) return 0;
  let suma = 0;
  if (wave instanceof Uint8Array) {
    for (let i = 0; i < wave.length; i++) {
      const v = (wave[i] - 128) / 128;
      suma += v * v;
    }
  } else {
    for (let i = 0; i < wave.length; i++) {
      const v = Number(wave[i]) || 0;
      suma += v * v;
    }
  }
  return Math.sqrt(suma / wave.length);
}

/** Calcula energía media normalizada (0..1) desde un buffer de frecuencias (Uint8Array 0..255). */
export function nivelEnergiaDesdeFreq(freq) {
  if (!freq || !freq.length) return 0;
  let suma = 0;
  for (let i = 0; i < freq.length; i++) suma += freq[i];
  return suma / (freq.length * 255);
}

/**
 * Selecciona la mejor fuente interna en modo Automático (Win95).
 * Prioriza las fuentes con señal real de audio y, entre ellas, la de señal más fuerte.
 * Si ninguna tiene señal medible aún pero hay fuentes activas (en reproducción), devuelve la activa prioritaria.
 */
export function seleccionarFuenteAuto(candidatas, opts = {}) {
  if (!Array.isArray(candidatas) || !candidatas.length) return null;
  const umbralRms = typeof opts.umbralRms === "number" ? opts.umbralRms : 0.008;
  const umbralFreq = typeof opts.umbralFreq === "number" ? opts.umbralFreq : 0.015;
  const lang = opts.lang;

  const evaluadas = [];
  for (const c of candidatas) {
    if (!c || typeof c !== "object") continue;
    const nivel = typeof c.nivel === "number" ? c.nivel : nivelRmsDesdeWave(c.wave);
    const energia = typeof c.energia === "number" ? c.energia : nivelEnergiaDesdeFreq(c.freq);
    const haySenal = nivel >= umbralRms || energia >= umbralFreq;
    const activa = !!c.activa || haySenal;
    if (!activa) continue;
    const score = Math.max(nivel, energia * 0.85);
    const tipo = String(c.tipo || c.id || "").toLowerCase();
    const prioridad = typeof c.prioridad === "number" ? c.prioridad : (PRIORIDAD_BASE[tipo] ?? 99);
    evaluadas.push({
      ...c,
      tipo,
      nivel,
      energia,
      haySenal,
      score,
      prioridad,
      etiqueta: etiquetaFuenteActiva(c, lang),
    });
  }
  if (!evaluadas.length) return null;

  evaluadas.sort((a, b) => {
    if (a.haySenal !== b.haySenal) return a.haySenal ? -1 : 1;
    if (a.haySenal && b.haySenal) {
      const diff = b.score - a.score;
      if (Math.abs(diff) > 0.01) return diff;
    }
    return a.prioridad - b.prioridad;
  });

  return evaluadas[0];
}

/** Fuentes internas de Win95 que se pueden fijar a mano en el selector (además de «Automático»). */
export function esModoReproductor(modo) {
  return modo === "winamp" || modo === "mediaplayer";
}

/**
 * Espectro real en `n` bandas logarítmicas (0..1) desde getByteFrequencyData. Cada banda es el pico de sus frecuencias;
 * por debajo del suelo de ruido vale 0, así que en silencio las barras se quedan abajo.
 */
export function bandasEspectro(freq, { sampleRate = 44100, n = 16, fMin = 50, fMax = 14000, suelo = 0.2 } = {}) {
  const out = new Array(n).fill(0);
  if (!freq || !freq.length) return out;
  const hzPorBin = sampleRate / 2 / freq.length;
  const tope = Math.min(fMax, sampleRate / 2);
  for (let i = 0; i < n; i++) {
    const desde = fMin * Math.pow(tope / fMin, i / n);
    const hasta = fMin * Math.pow(tope / fMin, (i + 1) / n);
    const a = Math.min(freq.length - 1, Math.max(1, Math.round(desde / hzPorBin)));
    const b = Math.min(freq.length, Math.max(a + 1, Math.round(hasta / hzPorBin)));
    let pico = 0;
    for (let k = a; k < b; k++) if (freq[k] > pico) pico = freq[k];
    out[i] = Math.max(0, Math.min(1, (pico / 255 - suelo) / (1 - suelo)));
  }
  return out;
}

/** Sube al instante y baja con caída constante (unidades/segundo), como un vúmetro. */
export function caidaBarras(previas, nuevas, segundos, caida = 2.6) {
  const baja = Math.max(0, segundos) * caida;
  return nuevas.map((v, i) => Math.max(v, (previas[i] || 0) - baja));
}

/** Estado del ecualizador para una señal: { estado: "sin-fuente" | "ilegible" | "silencio" | "sonando", texto }. */
export function estadoEcualizador(senal, lang) {
  const t = (es, en) => textoFuente(es, en, lang);
  const s = senal || {};
  if (s.dj) return { estado: "ilegible", texto: t("Modo DJ (YouTube): elige «Pestaña o equipo» para ver su sonido", "DJ Mode (YouTube): pick “Tab or system” to see its sound") };
  const etq = s.etiqueta || (s.modo && s.modo !== "auto" ? etiquetaModo(s.modo, lang) : "");
  if (!s.tipo) return { estado: "sin-fuente", texto: etq ? etq + " · " + t("parado", "stopped") : t("Nada sonando en Win95", "Nothing playing in Win95") };
  if (!s.running || !s.freq || !s.wave) return { estado: "ilegible", texto: etq + " · " + t("audio no accesible", "audio not accessible") };
  if (nivelRmsDesdeWave(s.wave) < 0.002) return { estado: "silencio", texto: etq + " · " + t("silencio", "silence") };
  return { estado: "sonando", texto: etq };
}

/**
 * ¿Sigue valiendo la canción en pantalla tras una escucha que no la confirma?
 * - «baja-confianza»: se oyó letra y no es la suya → suena otra cosa, se retira ya.
 * - «silencio», «sesion» y «sin-captura»: no suena o no se puede comprobar → se retira ya.
 * - Resto (tramo instrumental, fallo de red…): se tolera una vez y a la segunda seguida se retira.
 */
export function vigenciaTrasFallo(motivo, fallosPrevios = 0) {
  const fallos = fallosPrevios + 1;
  const directo = ["baja-confianza", "silencio", "sesion", "sin-captura"].includes(String(motivo || ""));
  return { retirar: directo || fallos >= 2, fallos };
}

/** Detiene limpiamente todas las pistas de un MediaStream. */
export function detenerStream(stream) {
  if (!stream || typeof stream.getTracks !== "function") return;
  for (const track of stream.getTracks()) {
    try { track.stop(); } catch { /* noop */ }
  }
}

/** Captura audio de una pestaña o del sistema mediante getDisplayMedia({ video: true, audio: true }). */
export async function capturarStreamEquipo(mediaDevices, lang) {
  const T = textosFuentes(lang);
  if (!mediaDevices || typeof mediaDevices.getDisplayMedia !== "function") {
    return { ok: false, motivo: "sin-soporte", mensaje: T.sinSoporteEquipo };
  }
  try {
    const stream = await mediaDevices.getDisplayMedia({
      video: true,
      // Sin procesado de voz, para que el espectro sea el de la música tal cual suena.
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      systemAudio: "include",
      windowAudio: "window",
    });
    const audioTracks = typeof stream?.getAudioTracks === "function" ? stream.getAudioTracks() : [];
    if (!audioTracks.length) {
      detenerStream(stream);
      return { ok: false, motivo: "sin-audio", mensaje: T.sinAudioCompartido };
    }
    return { ok: true, stream, audioTracks };
  } catch (err) {
    const nombre = String(err?.name || "");
    const denegado = nombre === "NotAllowedError" || nombre === "AbortError";
    return {
      ok: false,
      motivo: denegado ? "cancelado" : "error",
      mensaje: T.permisoEquipoDenegado,
    };
  }
}

/** Captura audio del micrófono de la sala sin cancelación de eco ni procesado agresivo. */
export async function capturarStreamMicrofono(mediaDevices, lang) {
  const T = textosFuentes(lang);
  if (!mediaDevices || typeof mediaDevices.getUserMedia !== "function") {
    return { ok: false, motivo: "sin-soporte", mensaje: T.sinSoporteMicro };
  }
  try {
    const stream = await mediaDevices.getUserMedia({
      audio: {
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: false,
      },
    });
    const audioTracks = typeof stream?.getAudioTracks === "function" ? stream.getAudioTracks() : [];
    if (!audioTracks.length) {
      detenerStream(stream);
      return { ok: false, motivo: "sin-audio", mensaje: T.permisoMicroDenegado };
    }
    return { ok: true, stream, audioTracks };
  } catch {
    return { ok: false, motivo: "denegado", mensaje: T.permisoMicroDenegado };
  }
}

/**
 * Conecta un MediaStream externo (equipo o micrófono) a un AnalyserNode SIN conectarlo
 * jamás a audioCtx.destination (evita eco y acople).
 */
export function crearGrafoStreamExterno(AudioContextCtor, stream) {
  if (!AudioContextCtor || !stream) return null;
  const ctx = new AudioContextCtor();
  if (ctx.state === "suspended" && typeof ctx.resume === "function") {
    try { ctx.resume().catch?.(() => {}); } catch { /* noop */ }
  }
  const source = ctx.createMediaStreamSource(stream);
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 2048;
  analyser.smoothingTimeConstant = 0.8;
  // NUNCA conectar source ni analyser a ctx.destination (evitar eco/acople).
  source.connect(analyser);
  const freq = new Uint8Array(analyser.frequencyBinCount);
  const wave = new Uint8Array(analyser.fftSize);
  let cerrado = false;
  return {
    ctx,
    source,
    analyser,
    freq,
    wave,
    stream,
    leer() {
      if (cerrado) return { running: false, freq: null, wave: null };
      try {
        analyser.getByteFrequencyData(freq);
        analyser.getByteTimeDomainData(wave);
      } catch { /* noop */ }
      return { running: ctx.state === "running", freq, wave };
    },
    detener() {
      if (cerrado) return;
      cerrado = true;
      try { source.disconnect(); } catch { /* noop */ }
      try { analyser.disconnect(); } catch { /* noop */ }
      detenerStream(stream);
      if (typeof ctx.close === "function") {
        try { ctx.close().catch?.(() => {}); } catch { /* noop */ }
      }
    },
  };
}

/** Textos y botones bilingües (ES/EN, sin catalán) de la tarjeta vacía de «Cuñao · ¿Sabías que…?». */
export function textosCunaoVacio(lang) {
  const t = (es, en) => textoFuente(es, en, lang);
  return {
    mensaje: t(
      "🤓 Todavía no hay ninguna canción identificada. Elige qué escuchar (Win95 / XpaceOS, una pestaña o tu equipo, o el micrófono) o lanza el Modo DJ escribiendo un tema (p. ej. «Navidad») y te cuento un «¿Sabías que…?» de lo que suene.",
      "🤓 No song identified yet. Choose what to listen to (Win95 / XpaceOS, a tab or your computer, or the microphone) or start DJ Mode by typing a theme (e.g. “Christmas”) and I will tell you a “Did you know…?” about what is playing."
    ),
    btnAuto: t("🎧 Escuchar Win95 / XpaceOS", "🎧 Listen to Win95 / XpaceOS"),
    btnEquipo: t("🖥️ Escuchar pestaña o equipo", "🖥️ Listen to tab or computer"),
    btnMicrofono: t("🎙️ Escuchar micrófono", "🎙️ Listen to microphone"),
    tituloAuto: t("Abrir El Musicólogo y escuchar Win95 / XpaceOS automáticamente", "Open The Musicologist and listen to Win95 / XpaceOS automatically"),
    tituloEquipo: t("Abrir El Musicólogo y capturar el audio de otra pestaña o del equipo", "Open The Musicologist and capture audio from another tab or your computer"),
    tituloMicrofono: t("Abrir El Musicólogo y escuchar por el micrófono de la sala", "Open The Musicologist and listen via the room microphone"),
    sinReconocer: (etiqueta) => t(
      `🎧 Escuchando ${etiqueta || "la fuente elegida"}… Aún no reconozco lo que suena. En cuanto lo sepa, te cuento su «¿Sabías que…?».`,
      `🎧 Listening to ${etiqueta || "the selected source"}… I don't recognise what is playing yet. As soon as I do, I'll tell you its “Did you know…?”.`
    ),
    esperandoSenal: (etiqueta) => t(
      `Esperando sonido en ${etiqueta || "la fuente elegida"}… En cuanto suene, lo identifico automáticamente.`,
      `Waiting for sound on ${etiqueta || "the selected source"}… As soon as audio starts, I will identify it automatically.`
    ),
  };
}

/**
 * Espera brevemente hasta detectar señal de audio real en una fuente externa
 * (p. ej. al conceder permiso a una pestaña o al micrófono) para no grabar
 * 8 segundos de silencio inicial.
 */
export async function esperarSenalReal(leerFn, opts = {}) {
  const maxMs = Math.max(0, Number(opts.maxMs ?? 2200));
  const intervalMs = Math.max(10, Number(opts.intervalMs ?? 120));
  const umbral = Number(opts.umbral ?? 0.004);
  const seguir = typeof opts.seguir === "function" ? opts.seguir : () => true;
  const ahoraFn = typeof opts.now === "function" ? opts.now : () => Date.now();
  const dormir = typeof opts.sleep === "function" ? opts.sleep : (ms) => new Promise((r) => setTimeout(r, ms));
  const inicio = ahoraFn();
  if (typeof leerFn !== "function") return { haySenal: false, analizable: false, nivel: 0, esperadoMs: 0 };
  let analizable = false;
  let maxNivel = 0;
  while (seguir()) {
    const sig = leerFn();
    if (!sig || !sig.running || !sig.freq || !sig.wave) {
      return { haySenal: false, analizable, nivel: maxNivel, esperadoMs: Math.max(0, ahoraFn() - inicio) };
    }
    analizable = true;
    const nivel = Math.max(nivelRmsDesdeWave(sig.wave), nivelEnergiaDesdeFreq(sig.freq));
    if (nivel > maxNivel) maxNivel = nivel;
    if (nivel >= umbral) {
      return { haySenal: true, analizable: true, nivel: maxNivel, esperadoMs: Math.max(0, ahoraFn() - inicio) };
    }
    if (ahoraFn() - inicio >= maxMs) break;
    await dormir(intervalMs);
  }
  return { haySenal: false, analizable, nivel: maxNivel, esperadoMs: Math.max(0, ahoraFn() - inicio) };
}

/**
 * Texto de estado en vivo para la barra inferior del asistente (#asistIotEstado)
 * cuando El Musicólogo escucha por pestaña/equipo, micrófono, XpaceOS u otra fuente.
 * Devuelve "" si no hay nada relevante que sustituya al estado por defecto.
 */
export function textoBarraEstadoMusicologo(estado, lang) {
  if (!estado || typeof estado !== "object") return "";
  const t = (es, en) => textoFuente(es, en, lang);
  const f = estado.fuente || null;
  const etq = f ? (f.etiqueta || etiquetaFuenteActiva(f, lang)) : "";
  if (estado.cancion && estado.cancion.titulo) {
    const art = estado.cancion.artista ? ` · ${estado.cancion.artista}` : "";
    const suf = etq ? ` · ${etq}` : "";
    return `♪ ${estado.cancion.titulo}${art}${suf}`;
  }
  const modo = estado.modo || "auto";
  const externa = (f && (f.tipo === "equipo" || f.tipo === "microfono" || f.tipo === "xpaceos" || f.tipo === "napster"))
    || modo === "equipo" || modo === "microfono";
  if (externa) {
    const nombre = etq || etiquetaModo(modo, lang);
    return t(`🎧 Escuchando · ${nombre}`, `🎧 Listening · ${nombre}`);
  }
  if (estado.escuchando) {
    const nombre = etq || etiquetaModo(modo, lang);
    return t(`🎧 Analizando · ${nombre}`, `🎧 Analysing · ${nombre}`);
  }
  return "";
}
