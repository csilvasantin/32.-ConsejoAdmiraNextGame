/**
 * Adjuntos de ICQGram estilo Telegram (Carlos pt1454u, 31-12-2026): reglas comunes de nombre, tipo y tamaño.
 * Los ficheros se guardan en privado (R2 OJOS_R2 con prefijo icqgram-adjuntos/, o KV) y solo se sirven con sesión.
 */
export const MAX_ADJUNTO = 20 * 1024 * 1024; // 20 MB
export const ID_ARCHIVO_RE = /^[a-f0-9]{32}$/;
export const PREFIJO_R2 = "icqgram-adjuntos/v1/";
export const claveArchivo = (id) => PREFIJO_R2 + id;
export const claveMeta = (id) => "icqgram:archivo:v1:" + id;

const BLOQUEADAS_EXT = new Set([
  "exe", "dll", "com", "bat", "cmd", "msi", "msp", "scr", "pif", "cpl", "hta", "jar", "js", "mjs", "jse", "vbs", "vbe",
  "wsf", "wsh", "ps1", "psm1", "sh", "bash", "apk", "app", "dmg", "pkg", "deb", "rpm", "lnk", "reg", "gadget", "inf",
  "scf", "application", "iso", "vhd", "svg", "svgz", "html", "htm", "xhtml", "shtml", "php", "py", "pl", "rb",
]);
const BLOQUEADAS_MIME = new Set([
  "application/x-msdownload", "application/x-dosexec", "application/x-executable", "application/x-sh",
  "application/x-shellscript", "application/javascript", "text/javascript", "text/html", "image/svg+xml",
  "application/vnd.microsoft.portable-executable", "application/x-msi",
]);

export function limpiarNombre(nombre) {
  let s = String(nombre || "");
  try { s = decodeURIComponent(s); } catch (e) { /* ya venía sin codificar */ }
  s = s.replace(/[\\/]+/g, "/").split("/").pop() || "";
  s = s.replace(/[\u0000-\u001f\u007f<>:"|?*\u202a-\u202e\u2066-\u2069]/g, "").replace(/\s+/g, " ").trim();
  s = s.replace(/^\.+/, "");
  if (!s) s = "archivo";
  if (s.length > 120) {
    const p = s.lastIndexOf(".");
    const ext = p > 0 && s.length - p <= 10 ? s.slice(p) : "";
    s = s.slice(0, 120 - ext.length) + ext;
  }
  return s;
}

export function extensionDe(nombre) {
  const s = String(nombre || "").toLowerCase();
  const p = s.lastIndexOf(".");
  return p >= 0 ? s.slice(p + 1) : "";
}

function empieza(b, arr, off = 0) { return arr.every((x, i) => b[off + i] === x); }

export function olfatear(bytes) {
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes || 0);
  if (b.length >= 3 && empieza(b, [0xff, 0xd8, 0xff])) return "image/jpeg";
  if (b.length >= 8 && empieza(b, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "image/png";
  if (b.length >= 6 && empieza(b, [0x47, 0x49, 0x46, 0x38])) return "image/gif";
  if (b.length >= 12 && empieza(b, [0x52, 0x49, 0x46, 0x46]) && empieza(b, [0x57, 0x45, 0x42, 0x50], 8)) return "image/webp";
  if (b.length >= 12 && empieza(b, [0x52, 0x49, 0x46, 0x46]) && empieza(b, [0x57, 0x41, 0x56, 0x45], 8)) return "audio/wav";
  if (b.length >= 12 && empieza(b, [0x52, 0x49, 0x46, 0x46]) && empieza(b, [0x41, 0x56, 0x49, 0x20], 8)) return "video/x-msvideo";
  if (b.length >= 12 && empieza(b, [0x66, 0x74, 0x79, 0x70], 4)) {
    const marca = String.fromCharCode(b[8], b[9], b[10], b[11]);
    if (/^(M4A|M4B)/.test(marca)) return "audio/mp4";
    if (/^qt/.test(marca)) return "video/quicktime";
    return "video/mp4";
  }
  if (b.length >= 4 && empieza(b, [0x1a, 0x45, 0xdf, 0xa3])) return "video/webm";
  if (b.length >= 4 && empieza(b, [0x4f, 0x67, 0x67, 0x53])) return "audio/ogg";
  if (b.length >= 3 && empieza(b, [0x49, 0x44, 0x33])) return "audio/mpeg";
  if (b.length >= 2 && b[0] === 0xff && (b[1] & 0xe0) === 0xe0) return "audio/mpeg";
  if (b.length >= 5 && empieza(b, [0x25, 0x50, 0x44, 0x46, 0x2d])) return "application/pdf";
  if (b.length >= 4 && empieza(b, [0x50, 0x4b, 0x03, 0x04])) return "application/zip";
  return null;
}

export function esEjecutable(bytes) {
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes || 0);
  if (b.length >= 2 && b[0] === 0x4d && b[1] === 0x5a) return true;
  if (b.length >= 4 && empieza(b, [0x7f, 0x45, 0x4c, 0x46])) return true;
  if (b.length >= 4 && (empieza(b, [0xfe, 0xed, 0xfa, 0xce]) || empieza(b, [0xfe, 0xed, 0xfa, 0xcf]) || empieza(b, [0xcf, 0xfa, 0xed, 0xfe]) || empieza(b, [0xca, 0xfe, 0xba, 0xbe]))) return true;
  if (b.length >= 2 && b[0] === 0x23 && b[1] === 0x21) return true;
  return false;
}

const ZIP_EXT = { docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation", odt: "application/vnd.oasis.opendocument.text", ods: "application/vnd.oasis.opendocument.spreadsheet", odp: "application/vnd.oasis.opendocument.presentation", zip: "application/zip" };
const TEXTO_EXT = new Set(["txt", "md", "csv", "json", "log", "rtf", "xml", "yaml", "yml"]);

export function clasificar({ nombre, tipoDeclarado, bytes, sticker = false }) {
  const nom = limpiarNombre(nombre);
  const ext = extensionDe(nom);
  const decl = String(tipoDeclarado || "").split(";")[0].trim().toLowerCase();
  if (BLOQUEADAS_EXT.has(ext)) return { ok: false, status: 415, error: "tipo de fichero no permitido (." + ext + ")" };
  if (BLOQUEADAS_MIME.has(decl)) return { ok: false, status: 415, error: "tipo de fichero no permitido" };
  if (esEjecutable(bytes)) return { ok: false, status: 415, error: "los programas y scripts no se pueden adjuntar" };
  const real = olfatear(bytes);
  let tipo = real || decl || "application/octet-stream";
  if (real === "application/zip" && ZIP_EXT[ext]) tipo = ZIP_EXT[ext];
  if (real === "video/webm" && decl === "audio/webm") tipo = "audio/webm";
  if (!real) {
    if (TEXTO_EXT.has(ext) || decl.startsWith("text/")) tipo = ext === "csv" ? "text/csv" : "text/plain";
    else tipo = "application/octet-stream";
  }
  let clase = "archivo";
  if (tipo === "image/gif") clase = "gif";
  else if (tipo.startsWith("image/")) clase = "imagen";
  else if (tipo.startsWith("video/")) clase = "video";
  else if (tipo.startsWith("audio/")) clase = "audio";
  if (sticker && clase === "imagen") clase = "sticker";
  return { ok: true, nombre: nom, tipo, clase };
}

export function metaPublica(m) {
  if (!m) return null;
  return { id: m.id, nombre: m.nombre, tipo: m.tipo, bytes: m.bytes, clase: m.clase };
}

export function nuevoIdArchivo() {
  const b = new Uint8Array(16);
  crypto.getRandomValues(b);
  return [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
}

export function cabeceraNombre(nombre, descargar) {
  const ascii = String(nombre || "archivo").replace(/[^\x20-\x7e]/g, "_").replace(/"/g, "'");
  return (descargar ? "attachment" : "inline") + '; filename="' + ascii + "\"; filename*=UTF-8''" + encodeURIComponent(nombre || "archivo");
}
