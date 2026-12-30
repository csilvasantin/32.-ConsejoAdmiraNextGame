// Puente Telegram ↔ ICQGram (Carlos, 30-dic-2026, 13:26 CET).
// Servidor: no depende de un navegador abierto. Solo admite los identificadores numéricos de Carlos.
import { kv } from "./chat-hilo-http.mjs";
import { BOT_INBOX, claveHilo } from "./chat-hilo-lib.mjs";
import {
  CLAVE_SALA, CONSEJEROS_SALA, MAX_TEXTO_SALA, MIN_GAP_SALA_MS, bandoDePersona, consejeroDe,
  etiquetaDestino, personaDestino, normalizarDoc, respuestaDeEncargo, respuestaDeHilo,
} from "./icqgram-sala-lib.mjs";
import { onRequestPost as enviarSala, CLAVE_SALA_DEEPAGENTS } from "./functions/api/chat/sala-comun.js";
import { RETRATOS_TELEGRAM } from "./telegram-icqgram-retratos.mjs";

export const RUTA_WEBHOOK = "/api/telegram/icqgram";
export const CABECERAS_TELEGRAM = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "private, no-store, no-cache, must-revalidate",
  "pragma": "no-cache",
  "x-robots-tag": "noindex, nofollow, noarchive",
  "referrer-policy": "no-referrer",
  "x-content-type-options": "nosniff",
};
export const salir = (d, status = 200) => new Response(JSON.stringify(d), { status, headers: CABECERAS_TELEGRAM });

const P = "icqgram:telegram:";
const ACTIVOS = P + "activos";
const COLA = P + "cola";
const TTL = 7 * 86400;
export const ESPERA_RESPALDO_MS = 60 * 1000;
const VENTANA = 72 * 3600 * 1000;
const SALAS = { consejo: CLAVE_SALA, deepagents: CLAVE_SALA_DEEPAGENTS };

const plano = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase();
const titulo = (s) => plano(s).replace(/[^a-z0-9]+/g, " ").trim();

export function configurado(env) {
  return !!(env && String(env.ICQGRAM_TELEGRAM_BOT_TOKEN || "").trim() &&
    String(env.ICQGRAM_TELEGRAM_WEBHOOK_SECRET || "").length >= 32 && permitidos(env).size && kv(env));
}
export function permitidos(env) {
  const xs = String((env && env.ICQGRAM_TELEGRAM_USER_ID) || "").split(",").map((x) => x.trim()).filter(Boolean);
  if (xs.some((x) => !/^[1-9][0-9]{0,19}$/.test(x))) return new Set();
  return new Set(xs);
}
export async function secretoIgual(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || b.length < 32 || !a || a.length > 512) return false;
  const enc = new TextEncoder();
  const [x, y] = await Promise.all([crypto.subtle.digest("SHA-256", enc.encode(a)), crypto.subtle.digest("SHA-256", enc.encode(b))]);
  const u = new Uint8Array(x), v = new Uint8Array(y);
  let d = 0;
  for (let i = 0; i < u.length; i++) d |= u[i] ^ v[i];
  return d === 0;
}
export function autenticarWebhook(request, env) {
  return secretoIgual(request.headers.get("X-Telegram-Bot-Api-Secret-Token") || "", String((env && env.ICQGRAM_TELEGRAM_WEBHOOK_SECRET) || ""));
}

async function leer(env, k, def = null) {
  const raw = await kv(env).get(k);
  if (raw == null || raw === "") return def;
  return typeof raw === "string" ? JSON.parse(raw) : raw;
}
async function guardar(env, k, v, ttl = 0) {
  await kv(env).put(k, JSON.stringify(v), ttl ? { expirationTtl: ttl } : undefined);
}

// Serializa las operaciones dentro de cada instancia.
const cadenas = new WeakMap();
function serie(env, fn) {
  const key = kv(env) || env;
  const prev = cadenas.get(key) || Promise.resolve();
  const next = prev.catch(() => {}).then(fn);
  cadenas.set(key, next);
  next.finally(() => { if (cadenas.get(key) === next) cadenas.delete(key); }).catch(() => {});
  return next;
}

async function api(env, f, metodo, datos) {
  try {
    const r = await f("https://api.telegram.org/bot" + String(env.ICQGRAM_TELEGRAM_BOT_TOKEN || "").trim() + "/" + metodo, {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify(datos), signal: AbortSignal.timeout(8000), redirect: "manual",
    });
    const d = await r.json().catch(() => null);
    if (r.ok && d && d.ok) return { ok: true, result: d.result };
    return { ok: false, code: (d && d.error_code) || r.status };
  } catch {
    // Nunca se registra el error: la URL contiene el token del bot.
    return { ok: false, code: 0 };
  }
}

function datosDestino(o, citar = false) {
  const data = { chat_id: o.privado ? o.user_id : o.chat_id };
  if (!o.privado && o.thread_id) data.message_thread_id = o.thread_id;
  if ((citar || !o.privado) && o.message_id && !o.sinCita) data.reply_parameters = { message_id: o.message_id, allow_sending_without_reply: true };
  return data;
}

function cortar(texto, limite) {
  if (texto.length <= limite) return [texto, ""];
  let n = limite;
  const espacio = Math.max(texto.lastIndexOf("\n", n), texto.lastIndexOf(" ", n));
  if (espacio > limite / 2) n = espacio;
  const c = texto.charCodeAt(n - 1);
  if (c >= 0xd800 && c <= 0xdbff) n--;
  return [texto.slice(0, n).trimEnd(), texto.slice(n).trimStart()];
}

async function fotoRetrato(env, f, o, c, nombre, texto) {
  try {
    const b64 = RETRATOS_TELEGRAM[c.persona];
    if (!b64) return null;
    const token = String(env.ICQGRAM_TELEGRAM_BOT_TOKEN || "").trim();
    const clave = P + "retrato:" + token.split(":")[0] + ":" + c.persona + ":v1";
    let cache = null;
    try { cache = await leer(env, clave, null); } catch { cache = null; }
    const caption = nombre + ": " + texto;
    const entities = [{ type: "bold", offset: 0, length: nombre.length }];
    const enviar = async (fileId) => {
      const datos = { ...datosDestino(o, true), caption, caption_entities: entities };
      let init;
      if (fileId) {
        init = { headers: { "content-type": "application/json" }, body: JSON.stringify({ ...datos, photo: fileId }) };
      } else {
        const form = new FormData();
        for (const [k, v] of Object.entries(datos)) form.append(k, typeof v === "object" ? JSON.stringify(v) : String(v));
        const bytes = Uint8Array.from(atob(b64), (ch) => ch.charCodeAt(0));
        form.append("photo", new Blob([bytes], { type: "image/jpeg" }), c.persona + ".jpg");
        init = { body: form };
      }
      const r = await f("https://api.telegram.org/bot" + token + "/sendPhoto", {
        method: "POST", ...init, signal: AbortSignal.timeout(10000), redirect: "manual",
      });
      const d = await r.json().catch(() => null);
      if (r.ok && d && d.ok) return { ok: true, result: d.result };
      return { ok: false, code: (d && d.error_code) || r.status };
    };
    let out = await enviar(cache);
    let subida = !cache;
    if (!out.ok && cache && out.code === 400) {
      out = await enviar(null);
      subida = true;
    }
    if (out.ok && subida) {
      const fotos = out.result && out.result.photo;
      const fileId = Array.isArray(fotos) && fotos.length ? fotos[fotos.length - 1].file_id : null;
      if (fileId) {
        try { await guardar(env, clave, fileId); } catch { /* la foto ya se envió */ }
      }
    }
    return out;
  } catch {
    return { ok: false, code: 0 };
  }
}

async function mensaje(env, f, o, texto, citar = false) {
  const data = { ...datosDestino(o, citar), text: String(texto).slice(0, 4000), link_preview_options: { is_disabled: true } };
  return api(env, f, "sendMessage", data);
}

// Zona Superprotegida: un grupo del Consejo solo puede contener a Carlos y al bot.
async function grupoSeguro(env, f, chat, user) {
  const bot = String(env.ICQGRAM_TELEGRAM_BOT_TOKEN || "").split(":")[0];
  const [n, u, b] = await Promise.all([
    api(env, f, "getChatMemberCount", { chat_id: chat }),
    api(env, f, "getChatMember", { chat_id: chat, user_id: Number(user) }),
    api(env, f, "getChatMember", { chat_id: chat, user_id: Number(bot) }),
  ]);
  const dentro = (x) => x.ok && x.result && ["creator", "administrator", "member"].includes(x.result.status);
  return n.ok && Number(n.result) === 2 && dentro(u) && dentro(b);
}

function grupoPorTitulo(t) {
  const s = titulo(t);
  if (s === "consejo actuales") return "actuales";
  if (s === "consejo leyendas") return "leyendas";
  return null;
}

const EXTRA = { jony: "ive", walt: "disney", woz: "wozniak", george: "lucas", john: "lasseter" };
function persona(s) {
  const n = plano(s).replace(/_/g, " ").replace(/[,:;]+$/, "").trim();
  return personaDestino(n) || EXTRA[n] || null;
}

export function analizarDestino(texto, explicito = false) {
  const s = String(texto || "").trim();
  if (!s) return { error: "Escribe el nombre del consejero y el mensaje. Ejemplo: /a Mira hola" };
  const palabras = s.split(/\s+/);
  for (const n of [2, 1]) {
    if (palabras.length < n) continue;
    let cand = palabras.slice(0, n).join(" ");
    const corte = /^([^,.:]+)[,.:]+$/.test(cand);
    cand = cand.replace(/[,.:]+$/, "");
    const p = persona(cand);
    if (p) return { destino: p, texto: palabras.slice(n).join(" ").trim(), corte };
  }
  return { error: "No reconozco ese consejero. Escribe /consejeros para ver los nombres. No he enviado el mensaje." };
}

export const AYUDA = [
  "Escribe a los consejeros de AdmiraNeXT desde Telegram.",
  "/actuales — cambia a Actuales",
  "/leyendas — cambia a Leyendas",
  "/todos — cambia a ambos consejos",
  "/a Jobs tu mensaje — solo a un consejero",
  "Mira: tu mensaje — solo a un consejero (también al responder a su mensaje)",
  "/consejeros — lista de nombres",
  "/respuestas — recoge las respuestas pendientes",
  "Responde a un mensaje de un consejero para contestarle solo a él.",
  "Cada mensaje admite hasta " + MAX_TEXTO_SALA + " caracteres, igual que en Win95.",
].join("\n");

const listaNombres = () => ["actuales", "leyendas", "deepagents"].map((b) =>
  etiquetaDestino(b) + ": " + CONSEJEROS_SALA.filter((c) => bandoDePersona(c.persona) === b).map((c) => c.nombre + " (/a " + c.persona + ")").join(", ")
).join("\n");

async function vaciarCola(env, f) {
  let cola = await leer(env, COLA, []);
  while (cola.length) {
    const q = cola[0];
    const salaDoc = normalizarDoc(await leer(env, SALAS[q.sala], null));
    const ya = salaDoc.temas.find((t) => t.id === q.id);
    if (!ya) {
      const ultimo = salaDoc.temas.length ? Date.parse(salaDoc.temas[salaDoc.temas.length - 1].ts) : 0;
      if (ultimo && Date.now() - ultimo < MIN_GAP_SALA_MS) {
        if (!q.avisado) {
          q.avisado = true;
          await guardar(env, COLA, cola);
          await mensaje(env, f, q, "Mensaje en cola: se enviará automáticamente a " + etiquetaDestino(q.destino) + " en cuanto la sala admita otro mensaje (normalmente en un minuto).");
        }
        return;
      }
      // Vuelve a comprobar el grupo si el mensaje esperó en cola.
      if (!q.privado && !(await grupoSeguro(env, f, q.chat_id, q.user_id))) {
        cola = cola.slice(1);
        await guardar(env, COLA, cola);
        await mensaje(env, f, { ...q, privado: true }, "No he enviado el mensaje en cola: el grupo ya no contiene únicamente a Carlos y al bot.");
        continue;
      }
      if (!permitidos(env).has(String(q.user_id))) {
        cola = cola.slice(1);
        await guardar(env, COLA, cola);
        continue;
      }
      const activos = await leer(env, ACTIVOS, []);
      if (!activos.some((a) => a.id === q.id)) {
        activos.push({ id: q.id, sala: q.sala, ts: Date.now() });
        await guardar(env, ACTIVOS, activos);
      }
    }
    const request = new Request("https://www.admira.live/api/chat/sala-comun", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ texto: q.texto, destino: q.destino, msg_id: q.id, sala: q.sala, canal: "telegram" }),
    });
    const r = await enviarSala({ request, env, fetchImpl: f, telegram: q });
    const d = await r.json().catch(() => ({}));
    if (r.status === 429) return;
    cola = cola.slice(1);
    await guardar(env, COLA, cola);
    if (!d.duplicado) {
      const aviso = d.ok
        ? "Enviado a " + etiquetaDestino(q.destino) + " (" + d.entregados + "/" + d.total + "). También aparece en Win95."
        : "No se pudo entregar el mensaje a los consejeros" + (d.error ? ": " + d.error : ".") ;
      await mensaje(env, f, q, aviso);
    }
  }
}

async function procesar(env, f, update) {
  const m = update.message;
  const chat = m.chat, user = m.from;
  const privado = chat.type === "private";
  const o = {
    chat_id: String(chat.id), user_id: String(user.id), message_id: Number(m.message_id),
    thread_id: m.is_topic_message && m.message_thread_id ? Number(m.message_thread_id) : null, privado,
  };
  if (!privado) {
    if (m.migrate_to_chat_id) {
      const b = await leer(env, P + "grupo:" + chat.id);
      if (b) await guardar(env, P + "grupo:" + m.migrate_to_chat_id, b);
      return;
    }
    if (m.migrate_from_chat_id) {
      const b = await leer(env, P + "grupo:" + m.migrate_from_chat_id);
      if (b) await guardar(env, P + "grupo:" + chat.id, b);
      return;
    }
    if (!m.text) return;
  } else if (!m.text) {
    await mensaje(env, f, o, "Por ahora solo puedo enviar mensajes de texto.\n\n" + AYUDA);
    return;
  }

  let texto = String(m.text).trim();
  let cmd = "", arg = "";
  const c = /^\/([A-Za-z0-9_]+)(?:@([A-Za-z0-9_]+))?(?:\s+([\s\S]*))?$/.exec(texto);
  if (c) {
    if (c[2] && env.ICQGRAM_TELEGRAM_BOT_USERNAME && plano(c[2]) !== plano(env.ICQGRAM_TELEGRAM_BOT_USERNAME)) return;
    cmd = c[1].toLowerCase(); arg = (c[3] || "").trim();
  }

  let destino = null;
  const gk = P + "grupo:" + chat.id;
  if (!privado) {
    const guardado = await leer(env, gk);
    const porTitulo = grupoPorTitulo(chat.title);
    destino = guardado && guardado.destino ? guardado.destino : porTitulo;
    if (guardado && porTitulo && guardado.titulo !== porTitulo) destino = porTitulo;
    if (cmd === "actuales" || cmd === "leyendas") destino = cmd;
    if (!destino) {
      await mensaje(env, f, o, "Este grupo no está enlazado. Escribe aquí /actuales o /leyendas, o usa un grupo llamado «Consejo · Actuales» o «Consejo · Leyendas».");
      return;
    }
    if (!(await grupoSeguro(env, f, chat.id, user.id))) {
      await mensaje(env, f, o, "Acceso cerrado: este grupo solo puede contener a Carlos y a este bot. Quita a los demás participantes y vuelve a enviar el mensaje.");
      return;
    }
    if (!guardado || guardado.destino !== destino || guardado.titulo !== porTitulo) await guardar(env, gk, { destino, titulo: porTitulo });
  } else {
    destino = (await leer(env, P + "modo:" + user.id)) || "actuales";
  }

  if (["start", "help", "ayuda"].includes(cmd)) {
    await mensaje(env, f, o, "Destino actual: " + etiquetaDestino(destino) + ".\n\n" + AYUDA);
    return;
  }
  if (cmd === "consejeros") { await mensaje(env, f, o, listaNombres()); return; }
  if (cmd === "respuestas") {
    const r = await recoger(env, f);
    await mensaje(env, f, o, r.enviados ? "Respuestas recogidas: " + r.enviados + "." : "No hay respuestas nuevas.");
    return;
  }

  if (["actuales", "leyendas", "todos"].includes(cmd)) {
    destino = cmd === "todos" ? "ambos" : cmd;
    if (!privado && cmd === "todos") {
      // Cambia solo este mensaje; el grupo conserva su vínculo.
    } else if (privado) {
      await guardar(env, P + "modo:" + user.id, destino);
    }
    if (!arg) {
      await mensaje(env, f, o, "Enlazado con " + etiquetaDestino(destino) + ". Escribe tu mensaje y llegará a esos consejeros.");
      return;
    }
    texto = arg;
  } else if (cmd === "a") {
    const a = analizarDestino(arg.replace(/^@/, ""), true);
    if (a.error || !a.texto) { await mensaje(env, f, o, a.error || "Escribe el mensaje después del nombre del consejero."); return; }
    destino = a.destino; texto = a.texto;
  } else if (cmd) {
    await mensaje(env, f, o, "No conozco ese comando.\n\n" + AYUDA);
    return;
  } else if (texto.startsWith("@")) {
    const a = analizarDestino(texto.slice(1), true);
    if (a.error || !a.texto) { await mensaje(env, f, o, a.error || "Escribe el mensaje después del nombre del consejero."); return; }
    destino = a.destino; texto = a.texto;
  } else {
    const prefijo = texto.match(/^([^:\n]{1,40}):\s*([\s\S]*)$/);
    const dirigido = prefijo ? persona(prefijo[1]) : null;
    if (dirigido) {
      if (!prefijo[2].trim()) { await mensaje(env, f, o, "Escribe el mensaje después del nombre del consejero."); return; }
      destino = dirigido; texto = prefijo[2].trim();
    } else if (m.reply_to_message && m.reply_to_message.message_id) {
      const reply = m.reply_to_message;
      const remitente = reply.from && reply.from.is_bot ? String(reply.from.id) : "";
      {
        const principal = String(env.ICQGRAM_TELEGRAM_BOT_TOKEN || "").trim().split(":")[0];
        if (!remitente || remitente === principal) {
          const citado = await leer(env, P + "cita:" + chat.id + ":" + reply.message_id);
          if (citado && consejeroDe(citado.persona)) destino = citado.persona;
        }
      }
    }
  }

  if (texto.length > MAX_TEXTO_SALA) {
    await mensaje(env, f, o, "El mensaje tiene " + texto.length + " caracteres y la sala admite " + MAX_TEXTO_SALA + ". Divídelo en mensajes más cortos. No he enviado nada.");
    return;
  }
  const cola = await leer(env, COLA, []);
  if (cola.length >= 30) {
    await mensaje(env, f, o, "Hay demasiados mensajes en cola. Vuelve a enviarlo dentro de unos minutos.");
    return;
  }
  const sala = bandoDePersona(destino) === "deepagents" ? "deepagents" : "consejo";
  cola.push({ ...o, id: "tg-" + update.update_id, texto, destino, sala, creado: Date.now() });
  await guardar(env, COLA, cola);
  await vaciarCola(env, f);
}

export async function recibirTelegram({ request, env, fetchImpl, context }) {
  const f = fetchImpl || ((...a) => fetch(...a));
  if (request.method !== "POST") return salir({ ok: false, error: "method" }, 405);
  if (!configurado(env)) return salir({ ok: false, error: "no configurado" }, 503);
  if (!(await autenticarWebhook(request, env))) return salir({ ok: false, error: "no autorizado" }, 401);
  const len = Number(request.headers.get("content-length") || 0);
  if (len > 65536) return salir({ ok: false, error: "demasiado grande" }, 413);
  const raw = await request.text();
  if (raw.length > 65536) return salir({ ok: false, error: "demasiado grande" }, 413);
  let u;
  try { u = JSON.parse(raw); } catch { return salir({ ok: false, error: "json inválido" }, 400); }
  if (!u || !Number.isSafeInteger(u.update_id)) return salir({ ok: false, error: "actualización inválida" }, 400);
  const m = u.message;
  if (!m || !m.from || !m.chat) return salir({ ok: true, ignorado: true });
  const tipoOk = m.chat.type === "private" ? String(m.chat.id) === String(m.from.id) : ["group", "supergroup"].includes(m.chat.type);
  if (!tipoOk || m.from.is_bot || m.sender_chat || !permitidos(env).has(String(m.from.id))) {
    return salir({ ok: true, ignorado: true });
  }
  try {
    const tarea = serie(env, async () => {
      const k = P + "update:" + u.update_id;
      if (await leer(env, k)) return;
      await procesar(env, f, u);
      await guardar(env, k, true, 2 * 86400);
    });
    if (context && typeof context.waitUntil === "function") {
      context.waitUntil(tarea.catch(() => { console.error("ICQGram Telegram: error al procesar un mensaje"); }));
      return salir({ ok: true });
    }
    await tarea;
    return salir({ ok: true });
  } catch {
    return salir({ ok: false, error: "error temporal" }, 500);
  }
}

async function recoger(env, f, responderImpl = null) {
  const llave = String(env.ADMIRA_TELEGRAM_PANEL_KEY || "").trim();
  let activos = await leer(env, ACTIVOS, []);
  if (!activos.length) return { enviados: 0, pendientes: 0 };
  const docs = {};
  for (const a of activos) if (!docs[a.sala]) docs[a.sala] = normalizarDoc(await leer(env, SALAS[a.sala], null));
  const quedan = [];
  let enviados = 0;
  const grupos = new Map();
  let generadas = 0;

  for (const a of activos) {
    let doc = docs[a.sala];
    const tema = doc.temas.find((t) => t.id === a.id);
    const caducado = Date.now() - Number(a.ts) > VENTANA;
    if (!tema) {
      if (Date.now() - Number(a.ts) < 3600000) quedan.push(a);
      continue;
    }
    if (!tema.telegram || tema.canal !== "telegram") continue;
    const o = tema.telegram;
    if (!permitidos(env).has(String(o.user_id))) continue;

    const estadoKey = P + "enviado:" + tema.id;
    const enviado = await leer(env, estadoKey, {});
    const resp = () => docs[a.sala].respuestas.filter((r) => r.responde_a === tema.id);
    const terminados = new Set();

    for (const e of tema.entregas || []) {
      const n = Number(e.encargo);
      if (!n) continue;
      if (resp().some((r) => r.persona === e.persona)) continue;
      if (["cancelled", "done", "terminado_sin_publicar"].includes(e.encargo_estado) && (e.encargo_estado === "cancelled" || e.sin_respuesta)) continue;
      if (!llave) continue;
      try {
        const r = await f(BOT_INBOX + "/" + n, { headers: { accept: "application/json", authorization: "Bearer " + llave }, redirect: "manual", signal: AbortSignal.timeout(5000) });
        if (!r.ok) continue;
        const item = (await r.json()).item;
        if (!item || Number(item.id) !== n) continue;
        let nueva = ["done", "terminado_sin_publicar"].includes(item.status) ? respuestaDeEncargo(e.persona, tema.id, item) : null;
        if (!nueva) {
          const h = await leer(env, claveHilo(e.persona), null);
          if (h) nueva = respuestaDeHilo(e.persona, tema.id, n, h.turnos);
        }
        const cerradoSin = !nueva && ["done", "terminado_sin_publicar", "cancelled"].includes(item.status);
        if (nueva || cerradoSin) {
          const fresco = normalizarDoc(await leer(env, SALAS[a.sala], null));
          if (nueva && !fresco.respuestas.some((x) => x.responde_a === tema.id && (x.persona === e.persona || Number(x.encargo) === n))) {
            fresco.respuestas.push(nueva);
            if (fresco.respuestas.length > 500) fresco.respuestas = fresco.respuestas.slice(-500);
          }
          const ft = fresco.temas.find((t) => t.id === tema.id);
          const fe = ft && (ft.entregas || []).find((x) => x.persona === e.persona);
          if (fe) { fe.encargo_estado = item.status; if (cerradoSin) fe.sin_respuesta = true; }
          await kv(env).put(SALAS[a.sala], JSON.stringify(fresco));
          docs[a.sala] = fresco;
        }
      } catch { /* se reintenta en la siguiente pasada */ }
    }

    doc = docs[a.sala];
    const modeloDisponible = !!(env.XAI_API_KEY || env.ANTHROPIC_API_KEY || env.GOOGLE_API_KEY || env.NVIDIA_API_KEY);
    if (!caducado && (responderImpl || modeloDisponible) && Date.now() - Date.parse(tema.ts || new Date(a.ts).toISOString()) >= ESPERA_RESPALDO_MS) {
      const faltan = (tema.entregas || []).filter((e) => {
        const bando = bandoDePersona(e.persona);
        return (bando === "actuales" || bando === "leyendas") && !e.sin_respuesta && e.encargo_estado !== "cancelled" &&
          !resp().some((r) => r.persona === e.persona);
      }).slice(0, Math.max(0, 9 - generadas));
      const hacer = [];
      for (const e of faltan) {
        const k = P + "respaldo:" + tema.id + ":" + e.persona;
        const previo = await leer(env, k, { intentos: 0 });
        if (previo.intentos >= 3) continue;
        await guardar(env, k, { intentos: previo.intentos + 1 }, TTL);
        hacer.push(e);
      }
      generadas += hacer.length;
      if (hacer.length) {
        const generar = responderImpl || (async (args) => {
          const mod = await import("./consejo-ask-lib.mjs");
          return mod.preguntarConsejero(env, args);
        });
        const nuevas = await Promise.all(hacer.map(async (e) => {
          try {
            const r = await generar({
              rol: e.persona,
              generacion: bandoDePersona(e.persona) === "leyendas" ? "leyendas" : "coetaneos",
              mensaje: tema.texto,
              max_tokens: 180,
              autorizadoPersonal: false,
            });
            const texto = String((r && r.content) || "").trim();
            if (!texto) return null;
            return {
              id: "tg-" + tema.id + "-" + e.persona + "-respaldo",
              persona: e.persona, texto: texto.slice(0, 3500), responde_a: tema.id,
              ts: new Date().toISOString(), encargo: Number(e.encargo) || null, via: "cloudflare-respaldo",
            };
          } catch { return null; }
        }));
        const validas = nuevas.filter(Boolean);
        if (validas.length) {
          const fresco = normalizarDoc(await leer(env, SALAS[a.sala], null));
          for (const r of validas) {
            if (!fresco.respuestas.some((x) => x.responde_a === tema.id && x.persona === r.persona)) fresco.respuestas.push(r);
          }
          if (fresco.respuestas.length > 500) fresco.respuestas = fresco.respuestas.slice(-500);
          await kv(env).put(SALAS[a.sala], JSON.stringify(fresco));
          docs[a.sala] = fresco;
          doc = fresco;
        }
      }
    }

    doc = docs[a.sala];
    let fallo = false;
    for (const r of resp()) {
      if (enviado[r.persona]) continue; // una respuesta por consejero y mensaje, como en la sala
      const c = consejeroDe(r.persona);
      if (!c) continue;
      let destino = o;
      if (!o.privado) {
        const g = o.chat_id + ":" + o.user_id;
        if (!grupos.has(g)) grupos.set(g, await grupoSeguro(env, f, o.chat_id, o.user_id));
        if (!grupos.get(g)) destino = { ...o, privado: true, sinCita: true };
      }
      const enGrupoPrivado = !o.privado && !!consejeroDe(tema.destino);
      const nombre = c.nombre + (enGrupoPrivado ? " (conversación con un solo consejero)" : "");
      const contenido = String(r.texto || "") + (r.via === "cloudflare-respaldo" ? "\n\n(Respuesta automática de admira.live)" : "");
      const parcialKey = P + "parcial:" + tema.id + ":" + r.persona;
      let out = null;
      let resto = "";
      const parcial = await leer(env, parcialKey, null);
      if (parcial && parcial.id === r.id) {
        out = { ok: true, result: { message_id: parcial.message_id } };
        resto = parcial.resto;
      } else {
        const partes = RETRATOS_TELEGRAM[c.persona] ? cortar(contenido, 1024 - nombre.length - 2) : [contenido, ""];
        resto = partes[1];
        out = await fotoRetrato(env, f, destino, c, nombre, partes[0]);
        if (!out || (!out.ok && out.code === 400)) {
          resto = "";
          out = await mensaje(env, f, destino, nombre + ": " + contenido, true);
        }
        if (out && out.ok && resto) {
          await guardar(env, parcialKey, { id: r.id, message_id: out.result && out.result.message_id, resto }, TTL);
        }
      }
      if (!out || !out.ok) { fallo = true; continue; }
      let falloResto = false;
      while (resto) {
        const partes = cortar(resto, 4000);
        const siguiente = await mensaje(env, f, destino, partes[0], true);
        if (!siguiente.ok) { falloResto = true; break; }
        resto = partes[1];
        if (siguiente.result && siguiente.result.message_id) {
          const chat = destino.privado ? destino.user_id : destino.chat_id;
          await guardar(env, P + "cita:" + chat + ":" + siguiente.result.message_id, { persona: r.persona }, TTL);
        }
        if (resto) await guardar(env, parcialKey, { id: r.id, message_id: out.result && out.result.message_id, resto }, TTL);
      }
      if (falloResto) {
        await guardar(env, parcialKey, { id: r.id, message_id: out.result && out.result.message_id, resto }, TTL);
        fallo = true;
        continue;
      }
      enviado[r.persona] = { id: r.id, ts: Date.now() };
      enviados++;
      await guardar(env, estadoKey, enviado, TTL);
      if (out.result && out.result.message_id) {
        const chat = destino.privado ? destino.user_id : destino.chat_id;
        const claveCita = P + "cita:" + chat + ":" + out.result.message_id;
        await guardar(env, claveCita, { persona: r.persona }, TTL);
      }
    }
    const actual = docs[a.sala].temas.find((t) => t.id === tema.id) || tema;
    for (const e of actual.entregas || []) {
      if (enviado[e.persona] || !Number(e.encargo) || e.sin_respuesta || e.encargo_estado === "cancelled") terminados.add(e.persona);
    }
    const completo = actual.entrega !== "enviando" && (actual.entregas || []).every((e) => terminados.has(e.persona));
    if (!caducado && (!completo || fallo)) quedan.push(a);
  }
  if (JSON.stringify(quedan) !== JSON.stringify(activos)) await guardar(env, ACTIVOS, quedan);
  return { enviados, pendientes: quedan.length };
}

export async function sincronizarTelegram(env, fetchImpl, responderImpl = null) {
  if (!configurado(env)) return { ok: false, configurado: false };
  const f = fetchImpl || ((...a) => fetch(...a));
  return serie(env, async () => {
    await vaciarCola(env, f);
    const r = await recoger(env, f, responderImpl);
    return { ok: true, ...r };
  });
}
