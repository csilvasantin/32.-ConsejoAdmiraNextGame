/**
 * ICQGram · Envío y edición de vídeo estilo Telegram (Carlos pt1644u, 02-01-2027).
 * Lógica compartida (sin DOM) para validar vídeos, construir metadatos para consejeros,
 * agentes y asistentes de Win95, e interpretar instrucciones en español e inglés.
 */
export const MAX_VIDEO_BYTES = 20 * 1024 * 1024; // 20 MB (mismo límite privado que icqgram-archivo)
export const VIDEO_EXT_RE = /\.(mp4|mov|webm|m4v|ogv|avi|3gp)$/i;
export const VIDEO_MIME_RE = /^video\//i;
const BLOQ_EXT_RE = /\.(exe|dll|com|bat|cmd|msi|msp|scr|pif|cpl|hta|jar|js|mjs|vbs|vbe|wsf|ps1|sh|apk|dmg|pkg|lnk|reg|svg|html?|php)$/i;

export const ASISTENTES_ICQ = Object.freeze([
  Object.freeze({
    id: "admirito",
    contactId: "asist-admirito",
    nombre: "Admirito",
    rolEs: "Asistente Win95 · recorta y adapta vídeo",
    rolEn: "Win95 assistant · trims and adapts video",
    color: "#22a86b",
  }),
  Object.freeze({
    id: "creativo",
    contactId: "asist-creativo",
    nombre: "Creativito",
    rolEs: "Asistente Win95 · versiones y formatos",
    rolEn: "Win95 assistant · versions and aspect ratios",
    color: "#d95b26",
  }),
  Object.freeze({
    id: "bugito",
    contactId: "asist-bugito",
    nombre: "Bugito",
    rolEs: "Asistente Win95 · pruebas de vídeo",
    rolEn: "Win95 assistant · video testing",
    color: "#7a4cc2",
  }),
  Object.freeze({
    id: "arquitecto",
    contactId: "asist-arquitecto",
    nombre: "El Arquitecto",
    rolEs: "Asistente Win95 · adapta vídeo a pantallas",
    rolEn: "Win95 assistant · adapts video for screens",
    color: "#1b78b8",
  }),
  Object.freeze({
    id: "musicologo",
    contactId: "asist-musicologo",
    nombre: "El Musicólogo",
    rolEs: "Asistente Win95 · sonido y ritmo de vídeo",
    rolEn: "Win95 assistant · video audio and pacing",
    color: "#b88416",
  }),
]);

export function buscarAsistenteIcq(id) {
  const limpio = String(id || "").toLowerCase().trim().replace(/^asist-/, "");
  return ASISTENTES_ICQ.find((a) => a.id === limpio) || null;
}

export function esVideoArchivo(file) {
  if (!file) return false;
  const tipo = String(file.type || file.tipo || "").toLowerCase();
  const nombre = String(file.name || file.nombre || "");
  if (BLOQ_EXT_RE.test(nombre)) return false;
  return VIDEO_MIME_RE.test(tipo) || VIDEO_EXT_RE.test(nombre);
}

export function validarVideo(file, lang = "es") {
  const en = String(lang || "").toLowerCase().startsWith("en");
  if (!file) return { ok: false, error: en ? "No video file selected" : "No has elegido ningún vídeo" };
  const nombre = String(file.name || file.nombre || "");
  const size = Number(file.size ?? file.bytes ?? 0);
  if (BLOQ_EXT_RE.test(nombre)) {
    return { ok: false, error: en ? "This file type cannot be attached" : "Ese tipo de fichero no se puede adjuntar" };
  }
  if (!esVideoArchivo(file)) {
    return { ok: false, error: en ? "Select a video file (MP4, MOV or WebM)" : "Elige un vídeo (MP4, MOV o WebM)" };
  }
  if (!size || size <= 0) {
    return { ok: false, error: en ? "The video file is empty" : "El vídeo está vacío" };
  }
  if (size > MAX_VIDEO_BYTES) {
    return { ok: false, error: en ? "The video exceeds the 20 MB limit" : "El vídeo supera el límite de 20 MB" };
  }
  return { ok: true, error: "" };
}

export function formatearDuracion(seg) {
  const n = Number(seg);
  if (!Number.isFinite(n) || n < 0) return "";
  const total = Math.round(n);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return m + ":" + String(s).padStart(2, "0");
}

export function formatearTamano(bytes, lang = "es") {
  const n = Number(bytes) || 0;
  const en = String(lang || "").toLowerCase().startsWith("en");
  if (n < 1024) return n + " B";
  if (n < 1024 * 1024) return Math.round(n / 1024) + " KB";
  const mb = (n / 1024 / 1024).toFixed(1);
  return (en ? mb : mb.replace(".", ",")) + " MB";
}

export function parsearTiempo(raw) {
  const s = String(raw || "").trim().toLowerCase().replace(",", ".");
  if (!s) return null;
  const mmss = s.match(/^(\d{1,2}):(\d{1,2}(?:\.\d+)?)$/);
  if (mmss) {
    const m = Number(mmss[1]), sec = Number(mmss[2]);
    if (Number.isFinite(m) && Number.isFinite(sec) && sec < 60) return +(m * 60 + sec).toFixed(2);
  }
  const num = s.match(/^(\d+(?:\.\d+)?)\s*(?:s|seg|segs|sec|secs|segundos|seconds)?$/);
  if (num) {
    const v = Number(num[1]);
    if (Number.isFinite(v) && v >= 0) return +v.toFixed(2);
  }
  return null;
}

function normalizar(texto) {
  return String(texto || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Interpreta una instrucción en lenguaje natural sobre un vídeo (español o inglés).
 * Devuelve null si no hay orden de edición reconocible.
 */
export function parsearIntencionVideo(texto, meta = {}) {
  const t = normalizar(texto);
  if (!t) return null;
  const dur = Number.isFinite(Number(meta && meta.duracion)) && Number(meta.duracion) > 0 ? Number(meta.duracion) : 10;

  // 1. Recortar / Trim con rango explícito: "de 0:02 a 0:06", "from 1 to 4", "2-5s"
  const rango = t.match(/(?:de|desde|from|entre|between)?\s*(\d{1,2}:\d{2}(?:\.\d+)?|\d+(?:[.,]\d+)?\s*(?:s|seg|sec)?)\s*(?:a|hasta|to|-|–)\s*(\d{1,2}:\d{2}(?:\.\d+)?|\d+(?:[.,]\d+)?\s*(?:s|seg|sec)?)/);
  if (rango && /\b(recort|cort|trim|cut|clip|fragment|trozo|extra)/.test(t)) {
    const ini = parsearTiempo(rango[1]);
    const fin = parsearTiempo(rango[2]);
    if (ini !== null && fin !== null && fin > ini) {
      return { accion: "recortar", inicio: Math.max(0, ini), fin: Math.min(dur, fin) };
    }
  }
  // "primeros 5 segundos" / "first 3 seconds"
  const primeros = t.match(/(?:primeros?|first)\s+(\d+(?:[.,]\d+)?)\s*(?:s|seg|segs|sec|secs|segundos|seconds)?/);
  if (primeros) {
    const fin = parsearTiempo(primeros[1]);
    if (fin !== null && fin > 0) {
      return { accion: "recortar", inicio: 0, fin: Math.min(dur, fin) };
    }
  }

  // 2. Adaptar formato / relación de aspecto
  if (/\b(9\s*[:x/]\s*16|vertical|movil|mobile|stories|story|reels?|tiktok|shorts?)\b/.test(t)) {
    return { accion: "adaptar", formato: "9:16" };
  }
  if (/\b(1\s*[:x/]\s*1|cuadrad[oa]|square)\b/.test(t)) {
    return { accion: "adaptar", formato: "1:1" };
  }
  if (/\b(16\s*[:x/]\s*9|horizontal|panoramic[oa]|landscape|widescreen)\b/.test(t)) {
    return { accion: "adaptar", formato: "16:9" };
  }

  // 3. Nueva versión: portada, sin sonido, velocidad, reconvertir
  if (/\b(portada|miniatura|fotograma|captura|cover|thumbnail|poster|frame)\b/.test(t)) {
    return { accion: "nueva_version", modo: "portada" };
  }
  if (/\b(sin sonido|sin audio|silenci|quita(?:r|le)? el (?:sonido|audio)|mute|no audio|no sound|silent)\b/.test(t)) {
    return { accion: "nueva_version", modo: "sin_sonido" };
  }
  const velExplicit = t.match(/(\d+(?:[.,]\d+)?)\s*x\b/);
  if (velExplicit) {
    const v = Math.max(0.5, Math.min(2.5, Number(velExplicit[1].replace(",", "."))));
    if (Number.isFinite(v) && v !== 1) return { accion: "nueva_version", modo: "velocidad", velocidad: v };
  }
  if (/\b(mas rapid[oa]|rapida|rapido|acelera|faster|speed up|timelapse)\b/.test(t)) {
    return { accion: "nueva_version", modo: "velocidad", velocidad: 1.5 };
  }
  if (/\b(mas lent[oa]|camara lenta|slow|slower|slowmo)\b/.test(t)) {
    return { accion: "nueva_version", modo: "velocidad", velocidad: 0.75 };
  }
  if (/\b(recort|cort|trim|cut)\b/.test(t)) {
    const fin = Math.max(1, Math.min(dur, +(dur / 2).toFixed(1)));
    return { accion: "recortar", inicio: 0, fin };
  }
  if (/\b(nueva version|otra version|version nueva|reconvert|comprim|new version|re-?encode|adapt)\b/.test(t)) {
    return { accion: "nueva_version", modo: "reconvertir" };
  }
  return null;
}

function par(n) {
  const v = Math.max(2, Math.round(n));
  return v % 2 === 0 ? v : v - 1;
}

/**
 * Calcula dimensiones pares de salida y recorte centrado para 9:16, 1:1, 16:9 u original.
 */
export function calcularDimensionesSalida(ancho, alto, formato = "original", maxLado = 720) {
  const w = Math.max(2, Number(ancho) || 640);
  const h = Math.max(2, Number(alto) || 360);
  const ratioOrigen = w / h;
  let ratioDestino = ratioOrigen;
  if (formato === "9:16") ratioDestino = 9 / 16;
  else if (formato === "1:1") ratioDestino = 1;
  else if (formato === "16:9") ratioDestino = 16 / 9;

  let sx = 0, sy = 0, sw = w, sh = h;
  if (ratioOrigen > ratioDestino) {
    sw = h * ratioDestino;
    sx = (w - sw) / 2;
  } else if (ratioOrigen < ratioDestino) {
    sh = w / ratioDestino;
    sy = (h - sh) / 2;
  }

  let dw = sw, dh = sh;
  const maxDim = Math.max(dw, dh);
  if (maxDim > maxLado) {
    const escala = maxLado / maxDim;
    dw = dw * escala;
    dh = dh * escala;
  }
  return {
    formato,
    sx: Math.round(sx),
    sy: Math.round(sy),
    sw: Math.max(2, Math.round(sw)),
    sh: Math.max(2, Math.round(sh)),
    dw: par(dw),
    dh: par(dh),
  };
}

export function nombreArchivoProcesado(nombreOriginal, accion, ext = "webm") {
  const base = String(nombreOriginal || "video")
    .replace(/\.[^.]+$/, "")
    .replace(/[^a-zA-Z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40) || "video";
  let sufijo = "version";
  if (accion && accion.accion === "recortar") {
    sufijo = "recorte-" + Math.round(accion.inicio || 0) + "-" + Math.round(accion.fin || 0) + "s";
  } else if (accion && accion.accion === "adaptar") {
    sufijo = String(accion.formato || "adaptado").replace(":", "x");
  } else if (accion && accion.accion === "nueva_version") {
    if (accion.modo === "sin_sonido") sufijo = "sin-sonido";
    else if (accion.modo === "velocidad") sufijo = String(accion.velocidad || 1.5).replace(".", "_") + "x";
    else if (accion.modo === "portada") sufijo = "portada";
    else sufijo = "nueva-version";
  }
  return base + "-" + sufijo + "." + ext;
}

/**
 * Construye el paquete estándar de envío de vídeo para consejero, agente o asistente de Win95.
 */
export function construirPayloadVideo(destino, adjunto, texto = "") {
  const tipo = destino && destino.tipo ? String(destino.tipo) : "hilo";
  const persona = destino && destino.persona ? String(destino.persona) : "";
  const limpio = String(texto || "").trim();
  const nombre = (adjunto && (adjunto.nombre || adjunto.name)) || "video.mp4";
  const bytes = Number((adjunto && (adjunto.bytes ?? adjunto.size)) || 0);
  const mime = (adjunto && (adjunto.tipo || adjunto.type)) || "video/mp4";
  const duracion = adjunto && Number.isFinite(Number(adjunto.duracion)) ? Number(adjunto.duracion) : null;
  const ancho = adjunto && Number.isFinite(Number(adjunto.ancho)) ? Number(adjunto.ancho) : null;
  const alto = adjunto && Number.isFinite(Number(adjunto.alto)) ? Number(adjunto.alto) : null;
  return {
    destinoTipo: tipo,
    persona,
    texto: limpio || ("🎬 Vídeo: " + nombre),
    adjunto: {
      id: (adjunto && adjunto.id) || null,
      nombre,
      tipo: mime,
      bytes,
      clase: "video",
      duracion,
      ancho,
      alto,
      url: (adjunto && adjunto.url) || (adjunto && adjunto.id ? "/api/chat/icqgram-archivo?id=" + encodeURIComponent(adjunto.id) : ""),
    },
  };
}

export function etiquetasVideo(lang = "es") {
  const en = String(lang || "").toLowerCase().startsWith("en");
  return en ? {
    grupoAsistentes: "Win95 Assistants",
    btnVideo: "Send video (MP4, MOV, WebM · max 20 MB)",
    descargar: "Download",
    videoLabel: "Video",
    recortar: "Trim",
    adaptar916: "Vertical 9:16",
    adaptar11: "Square 1:1",
    adaptar169: "Wide 16:9",
    sinSonido: "Mute",
    rapido: "1.5× faster",
    lento: "0.75× slower",
    portada: "Cover PNG",
    aplicarRecorte: "Apply trim",
    desde: "From (s)",
    hasta: "To (s)",
    procesando: "Processing video…",
    listo: "New version ready:",
    portadaLista: "Cover frame ready:",
    saludoVideo: "Video received. Tap an action or write what you want me to do (trim, 9:16, 1:1, mute, faster, cover):",
    sinSoporte: "This browser cannot record re-encoded video here. You can still extract a PNG cover or download the original.",
    errorProceso: "Could not process the video in this browser.",
    soloVideoAsist: "Send me a video with the camera button (or write an edit for the last video) and I will trim it, adapt it to 9:16 / 1:1 / 16:9, or create a new version.",
  } : {
    grupoAsistentes: "Asistentes Win95",
    btnVideo: "Enviar vídeo (MP4, MOV, WebM · máx. 20 MB)",
    descargar: "Descargar",
    videoLabel: "Vídeo",
    recortar: "Recortar",
    adaptar916: "Vertical 9:16",
    adaptar11: "Cuadrado 1:1",
    adaptar169: "Horizontal 16:9",
    sinSonido: "Sin sonido",
    rapido: "Más rápido 1.5×",
    lento: "Más lento 0.75×",
    portada: "Portada PNG",
    aplicarRecorte: "Aplicar recorte",
    desde: "Desde (s)",
    hasta: "Hasta (s)",
    procesando: "Procesando vídeo…",
    listo: "Nueva versión lista:",
    portadaLista: "Portada lista:",
    saludoVideo: "Vídeo recibido. Pulsa una acción o escríbeme qué quieres hacer (recortar, 9:16, 1:1, sin sonido, más rápido o portada):",
    sinSoporte: "Este navegador no permite grabar vídeo re-codificado aquí. Puedes sacar una portada PNG o descargar el original.",
    errorProceso: "No se pudo procesar el vídeo en este navegador.",
    soloVideoAsist: "Envíame un vídeo con el botón de cámara (o escribe qué quieres cambiar del último vídeo) y lo recorto, lo adapto a 9:16 / 1:1 / 16:9 o saco una nueva versión.",
  };
}
