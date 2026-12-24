/**
 * POST /api/musicologo/letra — letra bilingüe de la canción identificada (24-12-2026, Carlos:
 * «donde pone historial tiene que aparecer la letra de la canción a la izquierda en inglés y a la derecha en castellano»).
 * Cuerpo JSON: { titulo, artista }.
 * 1) Letra original desde lrclib.net (pública, sin clave).
 * 2) Traducción fiel con Grok (env.XAI_API_KEY, solo en Cloudflare) al otro idioma: si la original está en inglés → castellano;
 *    si está en castellano → inglés. La respuesta indica qué columna es cada una; el cliente pone siempre inglés a la izquierda.
 * Misma sesión que /escuchar (persona, agente, kiosco o dispositivo vigente del AdmiraNeXT).
 */
import { verificar, leerCookie } from "../../_puerta.js";
import { vigente as vigenteDispositivo } from "../../_dispositivos.js";
import { emailGoogle } from "../../../chat-hilo-lib.mjs";

const UA = "admira.live-musicologo/1.0 (+https://www.admira.live/windows95)";
const MODELO = "grok-4.20-0309-non-reasoning";
const HEADERS = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "private, no-store",
  "x-content-type-options": "nosniff",
  "x-robots-tag": "noindex, nofollow",
};
const cache = new Map();

function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: HEADERS });
}

async function autorizado(request, env) {
  const d = await verificar(env && env.PUERTA_FIRMA, leerCookie(request), undefined, { dispositivo: true });
  if (d && d.t === "dispositivo") return await vigenteDispositivo(env, d);
  if (d) return true;
  return !!(await emailGoogle(request, env));
}

/** Idioma aproximado de la letra: "es" o "en". */
export function idiomaLetra(texto) {
  const p = String(texto || "").toLowerCase().match(/[a-záéíóúñü']+/g) || [];
  const es = new Set("que de la el y en los las un una por con para mi tu su es se del al lo como pero más te me yo tú está estoy quiero corazón amor porque cuando donde si ya muy hay soy eres fue ser sin tus mis".split(" "));
  const en = new Set("the and you i to of a in it is my me your that we on for with be love don't i'm it's are was all so but not have what when your you're".split(" "));
  let a = 0, b = 0;
  for (const w of p) { if (es.has(w)) a++; if (en.has(w)) b++; }
  if (/[ñ¿¡]/.test(String(texto || ""))) a += 3;
  return a > b ? "es" : "en";
}

/** Busca en lrclib y elige la mejor coincidencia (título exacto si lo hay) que tenga letra. */
async function buscarLrclib(titulo, artista, f) {
  const probar = async (params) => {
    try {
      const r = await f("https://lrclib.net/api/search?" + new URLSearchParams(params), { headers: { "user-agent": UA }, signal: AbortSignal.timeout(8000) });
      if (!r.ok) return [];
      const d = await r.json();
      return Array.isArray(d) ? d : [];
    } catch { return []; }
  };
  let lista = await probar(artista ? { track_name: titulo, artist_name: artista } : { track_name: titulo });
  const tiene = (x) => x && !x.instrumental && (x.plainLyrics || x.syncedLyrics);
  if (!lista.some(tiene)) lista = await probar({ q: (artista ? artista + " " : "") + titulo });
  const norm = (s) => String(s || "").toLowerCase().replace(/\(.*?\)|\[.*?\]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
  const conLetra = lista.filter(tiene);
  const exactas = conLetra.filter((x) => norm(x.trackName) === norm(titulo));
  // Para el karaoke preferimos una coincidencia exacta con tiempos (syncedLyrics) si existe.
  const elegida = exactas.find((x) => x.syncedLyrics) || exactas[0] || conLetra.find((x) => x.syncedLyrics) || conLetra[0];
  return elegida || null;
}

async function letraLrclib(titulo, artista, f) {
  const elegida = await buscarLrclib(titulo, artista, f);
  return elegida && elegida.plainLyrics ? String(elegida.plainLyrics).replace(/\r/g, "").trim() : "";
}

/**
 * Parsea LRC (`[mm:ss.xx] verso`) → [{ seg, texto }] ordenado por tiempo.
 * Admite varias marcas por línea (`[00:12.00][01:30.00] estribillo`) y descarta metadatos ([ar:], [ti:]…).
 */
export function parsearLrc(lrc) {
  const salida = [];
  for (const bruta of String(lrc || "").replace(/\r/g, "").split("\n")) {
    const marcas = [];
    let resto = bruta;
    const re = /^\s*\[(\d{1,3}):(\d{1,2})(?:[.:](\d{1,3}))?\]/;
    let m;
    while ((m = re.exec(resto))) {
      const frac = m[3] ? Number("0." + m[3]) : 0;
      marcas.push(Number(m[1]) * 60 + Number(m[2]) + frac);
      resto = resto.slice(m[0].length);
    }
    if (!marcas.length) continue;
    const texto = resto.trim();
    for (const seg of marcas) salida.push({ seg: Math.round(seg * 100) / 100, texto });
  }
  salida.sort((a, b) => a.seg - b.seg);
  return salida;
}

/**
 * Alinea 1-a-1 la traducción con las líneas originales. Si la traducción trae distinto número de líneas,
 * reparte sus líneas no vacías proporcionalmente para que cada verso original tenga su pareja.
 */
export function alinearTraduccion(originales, traduccion) {
  const n = originales.length;
  if (!n) return [];
  const t = String(traduccion || "").replace(/\r/g, "").split("\n");
  if (!String(traduccion || "").trim()) return new Array(n).fill("");
  if (t.length === n) return t.map((x) => x.trim());
  const oSinVacias = originales.map((x, i) => (String(x).trim() ? i : -1)).filter((i) => i >= 0);
  const tSinVacias = t.map((x) => x.trim()).filter(Boolean);
  const salida = new Array(n).fill("");
  if (tSinVacias.length === oSinVacias.length) {
    oSinVacias.forEach((i, k) => { salida[i] = tSinVacias[k]; });
    return salida;
  }
  // Último recurso: proporción por posición.
  for (let k = 0; k < tSinVacias.length; k++) {
    const i = Math.min(n - 1, Math.floor((k * n) / tSinVacias.length));
    salida[i] = salida[i] ? salida[i] + " " + tSinVacias[k] : tSinVacias[k];
  }
  return salida;
}

async function traducir(texto, destino, env, f) {
  if (!env || !env.XAI_API_KEY) return "";
  const idioma = destino === "es" ? "Spanish (Spain)" : "English";
  const r = await f("https://api.x.ai/v1/chat/completions", {
    method: "POST",
    headers: { authorization: "Bearer " + env.XAI_API_KEY, "content-type": "application/json" },
    body: JSON.stringify({
      model: MODELO,
      temperature: 0.2,
      messages: [
        { role: "system", content: "You translate song lyrics faithfully into " + idioma + ". Keep exactly the same line breaks and blank lines (stanza structure). Do not add notes, titles or comments. Reply with only the translated lyrics." },
        { role: "user", content: texto.slice(0, 6000) },
      ],
    }),
    signal: AbortSignal.timeout(25000),
  });
  if (!r.ok) return "";
  const d = await r.json();
  return String((d && d.choices && d.choices[0] && d.choices[0].message && d.choices[0].message.content) || "").trim();
}

export async function letraBilingue({ titulo, artista, env, fetchImpl }) {
  const f = fetchImpl || fetch;
  const clave = (titulo + "|" + artista).toLowerCase();
  if (cache.has(clave)) return cache.get(clave);
  const elegida = await buscarLrclib(titulo, artista, f);
  if (!elegida) return { ok: false, motivo: "sin-letra" };
  // Karaoke (24-12-2026, Carlos): si lrclib trae tiempos (syncedLyrics) se usan esos versos con su segundo;
  // si no, las líneas de plainLyrics sin tiempo (el cliente estima el avance por el progreso de la canción).
  const sincro = parsearLrc(elegida.syncedLyrics).filter((l) => l.texto);
  const usaSincro = sincro.length >= 2;
  const lineasOrig = usaSincro
    ? sincro.map((l) => l.texto)
    : String(elegida.plainLyrics || "").replace(/\r/g, "").trim().split("\n").map((x) => x.trim());
  const original = usaSincro ? lineasOrig.join("\n") : String(elegida.plainLyrics || "").replace(/\r/g, "").trim();
  if (!original) return { ok: false, motivo: "sin-letra" };
  const idioma = idiomaLetra(original);
  let traduccion = "";
  try { traduccion = await traducir(original, idioma === "es" ? "en" : "es", env, f); } catch { traduccion = ""; }
  const trad = alinearTraduccion(lineasOrig, traduccion);
  const lineas = lineasOrig.map((texto, i) => {
    const seg = usaSincro ? sincro[i].seg : null;
    return idioma === "es" ? { seg, en: trad[i] || "", es: texto } : { seg, en: texto, es: trad[i] || "" };
  });
  const salida = idioma === "es"
    ? { ok: true, idiomaOriginal: "es", ingles: traduccion, castellano: original }
    : { ok: true, idiomaOriginal: "en", ingles: original, castellano: traduccion };
  salida.sincronizada = usaSincro;
  salida.lineas = lineas;
  if (traduccion) cache.set(clave, salida);
  return salida;
}

export async function onRequestPost({ request, env }) {
  if (!(await autorizado(request, env))) return json({ ok: false, error: "sesion" }, 401);
  let body;
  try { body = await request.json(); } catch { return json({ ok: false, motivo: "json" }, 400); }
  const titulo = String((body && body.titulo) || "").trim().slice(0, 160);
  const artista = String((body && body.artista) || "").trim().slice(0, 160);
  if (!titulo) return json({ ok: false, motivo: "sin-titulo" }, 400);
  try {
    return json(await letraBilingue({ titulo, artista, env }));
  } catch {
    return json({ ok: false, motivo: "error" });
  }
}

export function onRequest() {
  return json({ ok: false, error: "metodo" }, 405);
}
