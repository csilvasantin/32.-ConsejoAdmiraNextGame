/**
 * Núcleo de servidor de la escucha real de El Musicólogo (#8381). Lo usa
 * functions/api/musicologo/escuchar.js. Secretos SOLO en Cloudflare:
 *  - env.AUDD_API_TOKEN (opcional): huella acústica (AudD). Si no está, se omite.
 *  - env.AI (binding Workers AI): Whisper transcribe la letra del fragmento.
 *  - env.XAI_API_KEY: Grok propone candidatos a partir de la letra oída.
 *  - lrclib.net (público): letra real de cada candidato; solo se acepta si contiene lo oído.
 * Sin confianza suficiente responde { ok:false, escuchando:true } y el cliente reintenta.
 */
import { letraSuficiente, elegirCandidato, esNombreDelMix, palabrasLetra, palabrasDistintas, claveTitulo, aciertoSeguro,
} from "./win95-musicologo-escucha-lib.mjs";

export const MODELO_WHISPER = "@cf/openai/whisper-large-v3-turbo";
export const MODELO_GROK_RAPIDO = "grok-4.20-0309-non-reasoning";
export const MODELO_GROK_SABIO = "grok-4.3";
export const MODELO_LLAMA = "@cf/meta/llama-3.3-70b-instruct-fp8-fast";
const UA = "admira.live-musicologo/1.0 (+https://www.admira.live/windows95)";

function aBase64(bytes) {
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

/** AudD cobra por consulta: tope diario (AUDD_MAX_DIA, 100 por defecto). Sin almacén para contar no se gasta. */
export const HUELLAS_POR_DIA = 100;
export async function cupoHuella(env, ahora = new Date()) {
  const kv = env.RECORTE_KV || env.CHAT_KV || env.CONSUMOS_KV;
  if (!kv) return false;
  const n = Number(env.AUDD_MAX_DIA);
  const max = env.AUDD_MAX_DIA != null && Number.isFinite(n) ? n : HUELLAS_POR_DIA;
  const clave = "musicologo:huella:" + ahora.toISOString().slice(0, 10);
  const usadas = Number(await kv.get(clave)) || 0;
  if (usadas >= max) return false;
  await kv.put(clave, String(usadas + 1), { expirationTtl: 60 * 60 * 24 * 3 });
  return true;
}

async function huellaAudd(bytes, token, f) {
  const form = new FormData();
  form.append("api_token", token);
  form.append("file", new Blob([bytes], { type: "audio/wav" }), "fragmento.wav");
  const r = await f("https://api.audd.io/", { method: "POST", body: form, signal: AbortSignal.timeout(9000) });
  const d = await r.json();
  if (d && d.status === "success" && d.result && d.result.title) return { titulo: d.result.title, artista: d.result.artist || "" };
  if (d && d.status === "success") return null; // la oyó y no la conoce
  const e = (d && d.error) || {};
  throw Object.assign(new Error("audd"), { codigo: String(e.error_code || r.status), detalle: String(e.error_message || "").replace(/[A-Za-z0-9_-]{20,}/g, "…").slice(0, 120) });
}

export async function transcribir(env, bytes) {
  const r = await env.AI.run(MODELO_WHISPER, { audio: aBase64(bytes), task: "transcribe", initial_prompt: "Song lyrics:" });
  return String((r && r.text) || "").replace(/\s+/g, " ").trim();
}

function mensajesCandidatos(transcripcion, contexto, antes) {
  const sistema = "You identify songs from a short, imperfect speech-to-text transcript of sung lyrics (words may be misheard). " +
    "Reply JSON {\"candidatos\":[{\"titulo\":\"\",\"artista\":\"\"}]} with up to 6 ORIGINAL recordings whose lyrics contain those lines, most likely first. " +
    "Every candidate must be a DIFFERENT song: never list covers or several artists for the same title. " +
    "Think about mishearings: compare how the lines SOUND, not only the literal words, and do not just pick a title that shares one phrase. " +
    "When a context is given, use its era, genre or films: songs that usually appear in that kind of compilation come first. If it is not song lyrics, return an empty list. Do not return the compilation itself.";
  const usuario = (contexto ? "Context: playing inside \"" + contexto + "\".\n" : "") + (antes ? "Heard a few seconds earlier (probably the same song, maybe the previous one): " + antes + "\n" : "") + "Transcript: " + transcripcion;
  return [{ role: "system", content: sistema }, { role: "user", content: usuario }];
}

function leerCandidatos(contenido) {
  try {
    const j = typeof contenido === "string" ? JSON.parse(contenido.slice(contenido.indexOf("{"), contenido.lastIndexOf("}") + 1)) : contenido;
    return (Array.isArray(j.candidatos) ? j.candidatos : []).filter((c) => c && c.titulo).slice(0, 6)
      .map((c) => ({ titulo: String(c.titulo).slice(0, 120), artista: String(c.artista || "").slice(0, 120) }));
  } catch {
    return [];
  }
}

export async function candidatosLlama(env, transcripcion, contexto, antes = "", ms = 8000) {
  const r = await Promise.race([
    env.AI.run(MODELO_LLAMA, { messages: mensajesCandidatos(transcripcion, contexto, antes), temperature: 0, max_tokens: 400, response_format: { type: "json_object" } }),
    new Promise((_, no) => setTimeout(() => no(new Error("tiempo")), ms)),
  ]);
  return leerCandidatos(r && r.response);
}

export async function candidatosGrok(env, transcripcion, contexto, f, modelo = MODELO_GROK_RAPIDO, ms = 12000, antes = "", extra = {}) {
  const r = await f("https://api.x.ai/v1/chat/completions", {
    method: "POST",
    headers: { authorization: "Bearer " + env.XAI_API_KEY, "content-type": "application/json" },
    body: JSON.stringify({ model: modelo, temperature: 0, response_format: { type: "json_object" }, ...extra, messages: mensajesCandidatos(transcripcion, contexto, antes) }),
    signal: AbortSignal.timeout(ms),
  });
  if (!r.ok) throw new Error("http-" + r.status);
  const d = await r.json();
  return leerCandidatos(d && d.choices && d.choices[0] && d.choices[0].message && d.choices[0].message.content);
}

/**
 * Búsqueda en lrclib. Devuelve null si no se pudo consultar (límite 429, caída, red): NO es lo mismo que «no está».
 * lrclib limita las consultas seguidas, así que las respuestas buenas se guardan un día en Cloudflare y un 429/5xx
 * se reintenta una vez.
 */
async function lrclib(f, params) {
  const url = "https://lrclib.net/api/search?" + new URLSearchParams(params);
  for (let intento = 0; intento < 2; intento++) {
    try {
      const r = await f(url, {
        headers: { "user-agent": UA },
        signal: AbortSignal.timeout(7000),
        cf: { cacheEverything: true, cacheTtlByStatus: { "200-299": 86400, "300-599": -1 } },
      });
      if (r.ok) {
        const d = await r.json();
        return Array.isArray(d) ? d : [];
      }
      if (intento || (r.status !== 429 && r.status < 500)) return null;
      const pide = Number(r.headers && r.headers.get && r.headers.get("retry-after")) || 1;
      await new Promise((ok) => setTimeout(ok, Math.min(0.6, Math.max(0.3, pide)) * 1000));
    } catch {
      return null;
    }
  }
  return null;
}

/** Candidatos por búsqueda directa de la letra en lrclib (segunda fuente, sin LLM). */
export async function candidatosLrclib(transcripcion, f) {
  const pal = palabrasLetra(transcripcion);
  if (pal.length < 4) return [];
  const trozo = pal.slice(0, 8).join(" ");
  const res = await lrclib(f, { q: trozo });
  return (res || []).slice(0, 4).map((x) => ({ titulo: x.trackName, artista: x.artistName, letras: [x.plainLyrics || ""] }));
}

export async function conLetras(c, f, buscarHomonimas = true) {
  const res = await lrclib(f, { track_name: c.titulo, artist_name: c.artista });
  if (!res) return { ...c, letras: [], sinConsulta: true };
  if (!res.some((x) => x.plainLyrics)) {
    if (!buscarHomonimas) return { ...c, letras: [] };
    // Título acertado y artista no («Young Hearts» es de Commuter): se comparan las canciones con ese título, cada una con su artista.
    const porTitulo = await lrclib(f, { track_name: c.titulo });
    if (!porTitulo) return { ...c, letras: [], sinConsulta: true };
    return { ...c, letras: [], homonimas: porTitulo.filter((x) => x.plainLyrics).slice(0, 12).map((x) => ({ titulo: x.trackName, artista: x.artistName, letras: [x.plainLyrics] })) };
  }
  return { ...c, letras: res.slice(0, 3).map((x) => x.plainLyrics || "").filter(Boolean) };
}

/**
 * @param {{ env, bytes: Uint8Array, contexto?: string, actual?: { titulo, artista }, cercanas?: { titulo, artista }[], fetchImpl?: typeof fetch }} p
 */
export async function identificarPorEscucha(p) {
  const { env, bytes, contexto = "", huella = true, fetchImpl } = p;
  const f = fetchImpl || fetch;
  const pasos = [];
  const letra = porLetra({ ...p, f, pasos });
  // Apagada (Carlos, 27-12-2026: siempre soluciones gratuitas): sin AUDD_ACTIVA=1 no sale audio hacia AudD aunque haya clave.
  if (!huella || !env.AUDD_API_TOKEN || env.AUDD_ACTIVA !== "1") return letra;
  const porHuella = (async () => {
    try {
      if (!(await cupoHuella(env))) { pasos.push("huella:tope-diario"); return null; }
      const h = await huellaAudd(bytes, env.AUDD_API_TOKEN, f);
      pasos.push("huella:" + (h ? "ok" : "no"));
      return h && !esNombreDelMix(h.titulo, contexto) ? { ok: true, fuente: "huella", titulo: h.titulo, artista: h.artista, confianza: 0.95, pasos } : null;
    } catch (e) {
      pasos.push("huella:error" + (e && e.codigo ? "-" + e.codigo + " " + e.detalle : ""));
      return null;
    }
  })();
  // A la vez que la letra: vale lo primero que acierte con seguridad.
  const nunca = new Promise(() => {});
  return Promise.race([
    porHuella.then((h) => h || nunca),
    letra.then((l) => (l.ok && !l.provisional ? l : nunca)),
    Promise.all([porHuella, letra]).then(([h, l]) => h || l),
  ]);
}

async function porLetra({ env, bytes, contexto = "", actual = null, cercanas = [], antes = "", f, pasos }) {
  const t0 = Date.now();
  const seg = () => ((Date.now() - t0) / 1000).toFixed(1) + "s";
  if (!env.AI) return { ok: false, motivo: "sin-proveedor", pasos };
  let transcripcion = "";
  try {
    transcripcion = await transcribir(env, bytes);
    pasos.push("letra:" + palabrasLetra(transcripcion).length + "@" + seg());
  } catch {
    return { ok: false, motivo: "error-transcripcion", escuchando: true, pasos };
  }
  if (!letraSuficiente(transcripcion)) return { ok: false, motivo: "sin-letra", escuchando: true, letra: transcripcion.slice(0, 200), pasos };

  // ¿Sigue sonando la canción que ya está en pantalla? Mismo umbral de letra que para aceptarla, sin gastar en Grok.
  let sinConsulta = false; // alguna letra no se pudo consultar: el «no» no es concluyente
  if (actual && actual.titulo) {
    const conLetra = await conLetras(actual, f);
    const sigue = elegirCandidato(transcripcion, [conLetra]);
    sinConsulta = !!conLetra.sinConsulta;
    pasos.push("actual:" + (sigue ? "ok" : sinConsulta ? "sin-consulta" : "no"));
    if (sigue) return { ok: true, fuente: "letra", titulo: actual.titulo, artista: actual.artista, confianza: sigue.cobertura, letra: transcripcion.slice(0, 200), pasos };
  }

  // Canciones del recopilatorio cerca del minuto que suena: misma verificación por letra, sin esperar a Grok.
  if (cercanas.length) {
    const con = await Promise.all(cercanas.slice(0, 6).map((c) => conLetras(c, f)));
    const cerca = elegirCandidato(transcripcion, con.flatMap((c) => c.homonimas || [c]));
    pasos.push("cercanas:" + (cerca ? "ok" : "no") + "/" + con.length);
    if (cerca) return { ok: true, fuente: "letra", titulo: cerca.titulo, artista: cerca.artista, confianza: cerca.cobertura, letra: transcripcion.slice(0, 200), pasos };
  }

  // 27-12-2026 (Carlos: «tarda mucho en reconocer»): cada fuente comprueba sus candidatas en cuanto las tiene y vale la primera
  // canción con la letra verificada. Antes se esperaba siempre al modelo lento, aunque el rápido ya hubiera acertado.
  const vistos = new Set();
  const conTexto = [];
  let deGrok = 0, deLrclib = 0, elegido = null, reserva = null;
  const palabras = palabrasDistintas(transcripcion);
  const primeras = []; // la apuesta principal de cada modelo
  const seguro = (e) => aciertoSeguro(transcripcion, e.titulo, primeras);
  let debil = null;
  const verificar = (lista) => {
    const e = elegirCandidato(transcripcion, lista.filter((c) => !esNombreDelMix(c.titulo, contexto)));
    if (!e) return false;
    if (!seguro(e)) { debil = debil || e; return false; }
    if (!elegido) elegido = e;
    return true;
  };
  const porModelo = async (nombre, pedir) => {
    let fallo = "";
    const propuestas = await pedir().catch((e) => { fallo = String((e && e.message) || "error").slice(0, 60); return null; });
    pasos.push(nombre + ":" + (propuestas ? propuestas.length : fallo) + "@" + seg());
    if (propuestas && propuestas.length) primeras.push(claveTitulo(propuestas[0].titulo));
    if (debil && !elegido && seguro(debil)) { elegido = debil; return; }
    if (debil) throw new Error("sin-acierto"); // solo falta saber si otro modelo coincide: sin más consultas de letras
    const nuevas = (propuestas || []).filter((c) => {
      const k = palabrasLetra(c.titulo).join(" ") + "|" + palabrasLetra(c.artista).filter((p) => p !== "the").join(" ");
      if (vistos.has(k)) return false;
      vistos.add(k);
      return true;
    });
    deGrok += nuevas.length;
    // Pocas y las más probables primero: lrclib limita las consultas seguidas y son tres modelos preguntando.
    for (let i = 0; i < Math.min(nuevas.length, 5) && !elegido && !debil; i += i ? 2 : 3) {
      const tanda = await Promise.all(nuevas.slice(i, i + (i ? 2 : 3)).map((c, k) => conLetras(c, f, i + k < 2)));
      conTexto.push(...tanda);
      if (verificar(tanda)) return;
      // Mismo título con otro artista: puede ser una versión, así que espera por si otra fuente trae la original.
      reserva = reserva || elegirCandidato(transcripcion, tanda.flatMap((c) => c.homonimas || []).filter((c) => !esNombreDelMix(c.titulo, contexto)));
    }
    throw new Error("sin-acierto");
  };
  const porLrclib = async () => {
    const l = await candidatosLrclib(transcripcion, f);
    deLrclib = l.length;
    if (!verificar(l)) throw new Error("sin-acierto");
  };
  const fuentes = [porLrclib(), porModelo("llama", () => candidatosLlama(env, transcripcion, contexto, antes))];
  if (env.XAI_API_KEY) {
    fuentes.push(
      porModelo("rapido", () => candidatosGrok(env, transcripcion, contexto, f, MODELO_GROK_RAPIDO, 8000, antes)),
      // grok-4.3 razona por defecto y tardaba 10–20 s; sin razonar contesta enseguida.
      porModelo("sabio", () => candidatosGrok(env, transcripcion, contexto, f, MODELO_GROK_SABIO, 8000, antes, { reasoning_effort: "none" })),
    );
  }
  await Promise.any(fuentes).catch(() => { /* ninguna acertó */ });
  if (!elegido && debil && seguro(debil)) elegido = debil;
  const provisional = !elegido && !!(debil || reserva);
  if (provisional) elegido = debil || reserva;
  pasos.push("total@" + seg());
  pasos.push("candidatos:" + deGrok + "+" + deLrclib);
  if (conTexto.some((c) => c.sinConsulta)) sinConsulta = true;
  if (!elegido && sinConsulta) pasos.push("lrclib:sin-consulta");
  // Qué se propuso y con cuántas letras se comparó: sin esto no se sabe por qué se descarta una canción bien oída.
  if (!elegido) for (const c of conTexto) pasos.push("descartada:" + c.titulo.slice(0, 60) + "/" + c.artista.slice(0, 40) + "=" + (c.letras.length || (c.homonimas ? "t" + c.homonimas.length : 0)));
  // «sin-consulta» se tolera una vez en el cliente (vigenciaTrasFallo); «baja-confianza» retira la canción al momento.
  // Letras que lrclib no quiso servir a Cloudflare (límite por IP compartida): las comprueba el navegador, con su propio cupo.
  const porVerificar = [...(sinConsulta && actual && actual.titulo ? [actual] : []), ...conTexto.filter((c) => c.sinConsulta)]
    .slice(0, 8).map((c) => ({ titulo: c.titulo, artista: c.artista || "" }));
  if (!elegido) return { ok: false, motivo: sinConsulta ? "sin-consulta" : "baja-confianza", escuchando: true, letra: transcripcion.slice(0, 200), ...(porVerificar.length ? { porVerificar, primeras, oido: transcripcion.slice(0, 600) } : {}), pasos };
  return {
    ok: true,
    fuente: "letra",
    titulo: elegido.titulo,
    artista: elegido.artista,
    confianza: Math.round(elegido.cobertura * 100) / 100,
    provisional,
    palabras,
    letra: transcripcion.slice(0, 200),
    pasos,
  };
}
