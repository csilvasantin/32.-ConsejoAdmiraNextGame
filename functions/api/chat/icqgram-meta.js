/**
 * /api/chat/icqgram-meta — mejoras tipo Telegram de ICQGram (Carlos pt1533u, 02-01-2027).
 *
 * Metadatos de conversación que son nuestros (Sala común, grupo DeepAgents y chats 1:1 con consejeros):
 * respuestas citadas, reacciones, mensajes editados o eliminados por Carlos, mensaje fijado y lecturas.
 * No modifica los mensajes originales ni los encargos ya entregados: se guarda aparte y la interfaz lo superpone.
 *
 * GET  ?chat=<chat>            → { ok, chat, meta }
 * GET  ?resumen=1              → { ok, chats: { <chat>: { ultimo_ts, ultimo_entrante_ts, ultimo_entrante_id, n } } }
 * POST { chat, accion, ... }
 *   responder { mid, a, autor, cita }   cita de respuesta sobre un mensaje propio recién enviado
 *   reaccionar { mid, emoji }          alterna la reacción de Carlos
 *   editar { mid, texto }              solo mensajes de Carlos
 *   borrar { mid }                     solo mensajes de Carlos (se muestra «Mensaje eliminado»)
 *   fijar { mid|null }
 *   leer { ts }                        marca leído hasta ts (para no leídos en otros dispositivos)
 * Privado: la misma sesión de Google de Carlos (o token de máquina) que /api/chat/hilo.
 * KV: CHAT_KV || RECORTE_KV, clave icqgram:meta:v1:<chat>.
 */
import { OTROS_DEEP_HILO, DEEP_LISTA_HILO, tokenMaquina, emailGoogle, claveHilo } from "../../../chat-hilo-lib.mjs";
import { cabeceras, json, kv, cargarHilo } from "../../../chat-hilo-http.mjs";
import { CLAVE_SALA, normalizarDoc } from "../../../icqgram-sala-lib.mjs";
import { cargarVivo, escribiendoAhora, fundirReacciones, encargosSala, encargosHilo } from "../../../icqgram-vivo-lib.mjs";

const M = "GET, POST, OPTIONS";
const CLAVE_SALA_DEEPAGENTS = "icqgram:sala:deepagents:v1";
const HILOS = ["jobs", "wozniak", "disney", "lucas", "musk", "huang", "murati", "lasseter", "ive", "neo", "trinity", "morfeo", "oraculo"];
const CHATS = new Set(["sala", "sala-deep", ...[...HILOS, ...DEEP_LISTA_HILO].map((p) => "hilo:" + p)]);
const CHATS_ABIERTOS = new Set([...CHATS, ...OTROS_DEEP_HILO.map((p) => "hilo:" + p)]);
const EMOJIS = ["👍", "❤️", "😂", "😮", "😢", "🙏", "🔥", "👏", "🎉", "🤔"];
const MID = /^[A-Za-z0-9][A-Za-z0-9._:+-]{0,160}$/;
const MAX_TEXTO = 3000;

export function onRequestOptions({ request }) {
  return new Response(null, { status: 204, headers: cabeceras(request.headers.get("Origin") || "", M) });
}

async function quien(request, env, f) {
  if (tokenMaquina(request, env)) return "caja";
  return await emailGoogle(request, env, f);
}
const claveMeta = (chat) => "icqgram:meta:v1:" + chat;
function vacio() { return { respuestas: {}, reacciones: {}, editados: {}, borrados: {}, fijado: null, leido_ts: null, actualizado: null }; }
async function cargarMeta(env, chat) {
  const store = kv(env);
  if (!store) return vacio();
  try { const d = JSON.parse((await store.get(claveMeta(chat))) || "null"); return d && typeof d === "object" ? Object.assign(vacio(), d) : vacio(); } catch (e) { return vacio(); }
}
async function guardarMeta(env, chat, d) {
  d.actualizado = new Date().toISOString();
  await kv(env).put(claveMeta(chat), JSON.stringify(d));
}
async function leerJSON(env, clave) {
  try { return JSON.parse((await kv(env).get(clave)) || "null"); } catch (e) { return null; }
}

/** ¿Es «mid» un mensaje de Carlos en ese chat? Devuelve true/false, o null si no se encuentra. */
async function esDeCarlos(env, chat, mid) {
  if (chat === "sala" || chat === "sala-deep") {
    if (/^c:/.test(mid)) return true;
    if (/^[rb]:/.test(mid)) return false;
    return null;
  }
  const persona = chat.slice(5);
  const doc = await cargarHilo(env, persona);
  const t = (doc.turnos || []).find((x) => String(x.id) === mid);
  if (t) return t.rol === "carlos";
  return null;
}
async function existeMensaje(env, chat, mid) {
  const r = await esDeCarlos(env, chat, mid);
  if (r !== null) return true;
  if (chat.startsWith("hilo:")) return false;
  // En la sala también valen los mensajes entre consejeros y las respuestas.
  return /^[rb]:/.test(mid);
}

function publico(d) {
  return { respuestas: d.respuestas, reacciones: d.reacciones, editados: d.editados, borrados: d.borrados, fijado: d.fijado, leido_ts: d.leido_ts, actualizado: d.actualizado };
}

/* Presencia «escribiendo» y reacciones de los consejeros (documento aparte, escrito por el MCP).
   Además, si un encargo del chat está cogido (ack / in_progress) y aún no tiene respuesta, su
   consejero aparece escribiendo aunque nunca llame a la herramienta. */
async function conVivo(env, chat, meta) {
  const store = kv(env);
  let vivo = null, encargos = [];
  try { vivo = await cargarVivo(store, chat); } catch (e) { vivo = null; }
  try {
    if (chat === "sala" || chat === "sala-deep") encargos = encargosSala(normalizarDoc(await leerJSON(env, chat === "sala" ? CLAVE_SALA : CLAVE_SALA_DEEPAGENTS)));
    else encargos = encargosHilo(await cargarHilo(env, chat.slice(5)), chat.slice(5));
  } catch (e) { encargos = []; }
  return Object.assign({}, meta, { reacciones: fundirReacciones(meta.reacciones, vivo), escribiendo: escribiendoAhora(vivo, encargos) });
}

async function resumenChat(env, chat) {
  let msgs = [];
  if (chat === "sala" || chat === "sala-deep") {
    const doc = normalizarDoc(await leerJSON(env, chat === "sala" ? CLAVE_SALA : CLAVE_SALA_DEEPAGENTS));
    msgs = (doc.respuestas || []).map((r) => ({ id: "r:" + r.id, ts: r.ts, mio: false }));
    if (chat === "sala") {
      // Los temas de Carlos no cuentan como entrantes.
    }
  } else {
    const doc = await cargarHilo(env, chat.slice(5));
    msgs = (doc.turnos || []).map((t) => ({ id: String(t.id), ts: t.ts, mio: t.rol === "carlos" }));
  }
  let ultimo = null, entrante = null;
  for (const m of msgs) {
    const ts = Date.parse(m.ts);
    if (!Number.isFinite(ts)) continue;
    if (!ultimo || ts > ultimo) ultimo = ts;
    if (!m.mio && (!entrante || ts > entrante.ts)) entrante = { ts, id: m.id };
  }
  const meta = await cargarMeta(env, chat);
  return { ultimo_ts: ultimo, ultimo_entrante_ts: entrante ? entrante.ts : null, ultimo_entrante_id: entrante ? entrante.id : null, leido_ts: meta.leido_ts ? Date.parse(meta.leido_ts) : null, n: msgs.length };
}

export async function onRequestGet({ request, env, fetchImpl }) {
  const origin = request.headers.get("Origin") || "";
  const q = await quien(request, env, fetchImpl || fetch);
  if (!q) return json({ ok: false, error: "privado: entra con tu cuenta de admira.live" }, 401, origin, M);
  const url = new URL(request.url);
  if (!kv(env)) return json({ ok: true, meta: vacio(), chats: {}, almacen: "ninguno" }, 200, origin, M);
  if (url.searchParams.get("resumen") === "1") {
    const chats = {};
    await Promise.all([...CHATS].map(async (c) => { try { chats[c] = await resumenChat(env, c); } catch (e) { /* sin datos */ } }));
    // «escribiendo…» por chat para la lista de contactos (mismo estado que dentro de la conversación).
    await Promise.all([...CHATS].map(async (c) => { try { const v = await conVivo(env, c, {}); if (chats[c]) chats[c].escribiendo = v.escribiendo || []; } catch (e) { /* sin datos */ } }));
    return json({ ok: true, chats }, 200, origin, M);
  }
  const chat = String(url.searchParams.get("chat") || "");
  if (!CHATS_ABIERTOS.has(chat)) return json({ ok: false, error: "chat inválido" }, 400, origin, M);
  return json({ ok: true, chat, meta: await conVivo(env, chat, publico(await cargarMeta(env, chat))) }, 200, origin, M);
}

export async function onRequestPost({ request, env, fetchImpl }) {
  const origin = request.headers.get("Origin") || "";
  const q = await quien(request, env, fetchImpl || fetch);
  if (!q) return json({ ok: false, error: "privado: entra con tu cuenta de admira.live" }, 401, origin, M);
  if (!kv(env)) return json({ ok: false, error: "sin almacenamiento" }, 503, origin, M);
  const crudo = await request.text();
  if (crudo.length > 8000) return json({ ok: false, error: "cuerpo demasiado grande" }, 413, origin, M);
  let b;
  try { b = JSON.parse(crudo || "{}"); } catch (e) { return json({ ok: false, error: "json inválido" }, 400, origin, M); }
  const chat = String(b.chat || "");
  if (!CHATS_ABIERTOS.has(chat)) return json({ ok: false, error: "chat inválido" }, 400, origin, M);
  const accion = String(b.accion || "");
  const mid = b.mid == null ? null : String(b.mid);
  if (mid !== null && !MID.test(mid)) return json({ ok: false, error: "mensaje inválido" }, 400, origin, M);
  const d = await cargarMeta(env, chat);
  const ahora = new Date().toISOString();

  if (accion === "responder") {
    if (!mid) return json({ ok: false, error: "falta mensaje" }, 400, origin, M);
    const a = String(b.a || "");
    if (!MID.test(a)) return json({ ok: false, error: "cita inválida" }, 400, origin, M);
    d.respuestas[mid] = { a, autor: String(b.autor || "").slice(0, 60), cita: String(b.cita || "").slice(0, 160), ts: ahora };
  } else if (accion === "reaccionar") {
    if (!mid) return json({ ok: false, error: "falta mensaje" }, 400, origin, M);
    const emoji = String(b.emoji || "");
    if (!EMOJIS.includes(emoji)) return json({ ok: false, error: "reacción no permitida" }, 400, origin, M);
    const r = d.reacciones[mid] || {};
    const lista = Array.isArray(r[emoji]) ? r[emoji] : [];
    if (lista.includes("carlos")) { r[emoji] = lista.filter((x) => x !== "carlos"); if (!r[emoji].length) delete r[emoji]; }
    else r[emoji] = lista.concat(["carlos"]);
    if (Object.keys(r).length) d.reacciones[mid] = r; else delete d.reacciones[mid];
  } else if (accion === "editar") {
    if (!mid) return json({ ok: false, error: "falta mensaje" }, 400, origin, M);
    const texto = String(b.texto || "").replace(/\r\n/g, "\n").trim();
    if (!texto) return json({ ok: false, error: "falta texto" }, 400, origin, M);
    if (texto.length > MAX_TEXTO) return json({ ok: false, error: "texto demasiado largo" }, 400, origin, M);
    if ((await esDeCarlos(env, chat, mid)) !== true) return json({ ok: false, error: "solo puedes editar tus propios mensajes" }, 403, origin, M);
    if (d.borrados[mid]) return json({ ok: false, error: "el mensaje está eliminado" }, 409, origin, M);
    d.editados[mid] = { texto, ts: ahora };
  } else if (accion === "borrar") {
    if (!mid) return json({ ok: false, error: "falta mensaje" }, 400, origin, M);
    if ((await esDeCarlos(env, chat, mid)) !== true) return json({ ok: false, error: "solo puedes eliminar tus propios mensajes" }, 403, origin, M);
    d.borrados[mid] = ahora;
    delete d.editados[mid];
    if (d.fijado && d.fijado.mid === mid) d.fijado = null;
  } else if (accion === "fijar") {
    if (mid === null) d.fijado = null;
    else {
      if (!(await existeMensaje(env, chat, mid)) && !/^[crb]:/.test(mid)) return json({ ok: false, error: "mensaje no encontrado" }, 404, origin, M);
      d.fijado = { mid, autor: String(b.autor || "").slice(0, 60), texto: String(b.texto || "").slice(0, 200), ts: ahora };
    }
  } else if (accion === "leer") {
    const ts = Number(b.ts);
    if (!Number.isFinite(ts)) return json({ ok: false, error: "ts inválido" }, 400, origin, M);
    const prev = d.leido_ts ? Date.parse(d.leido_ts) : 0;
    if (ts > prev) d.leido_ts = new Date(ts).toISOString();
  } else {
    return json({ ok: false, error: "acción inválida" }, 400, origin, M);
  }
  // Poda sencilla para que el documento no crezca sin límite.
  for (const k of ["respuestas", "editados", "borrados"]) {
    const ks = Object.keys(d[k]);
    if (ks.length > 1500) ks.slice(0, ks.length - 1500).forEach((x) => delete d[k][x]);
  }
  await guardarMeta(env, chat, d);
  return json({ ok: true, chat, meta: await conVivo(env, chat, publico(d)) }, 200, origin, M);
}
