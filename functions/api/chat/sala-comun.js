/**
 * /api/chat/sala-comun — sala común «Leyendas ↔ Actuales» de ICQGram (Carlos, 27-12-2026).
 *
 * GET  ?limite=80 → { ok, sala, mensajes:[{id,tipo,de,de_bando,para,para_bando,texto,ts,hora,…}], bandeja, temas }
 *      Mensajes entre consejeros (bandeja del Consejo, Worker MCP /consejero/mensajes) + temas que
 *      Carlos lanzó a la sala, en orden cronológico.
 * POST { texto, destino?: "ambos"|"leyendas"|"actuales", msg_id, canal?: "win95" }
 *      Guarda el tema de Carlos y lo entrega como encargo a cada consejero del bando elegido
 *      (bot-inbox, máquina grokbot) y despierta su webhook si lo tiene.
 * Privado: la misma sesión de Google de Carlos (o token de máquina) que /api/chat/hilo.
 * KV: CHAT_KV || RECORTE_KV, clave icqgram:sala:v1.
 */
import { tokenMaquina, emailGoogle, BOT_INBOX, claveHilo } from "../../../chat-hilo-lib.mjs";
import { cabeceras, json, kv } from "../../../chat-hilo-http.mjs";
import {
  CLAVE_SALA, MIN_GAP_SALA_MS, juntar, normalizarDoc, validarTema, destinatarios, textoEncargoSala, lineaCarlos,
  validarRespuesta, lineaRespuesta, entregasPorSincronizar, respuestaDeEncargo, respuestaDeHilo, consejeroDe,
  bandoDePersona, maquinaDeepAgent,
} from "../../../icqgram-sala-lib.mjs";

import { ID_ARCHIVO_RE, metaPublica } from "../../../icqgram-adjuntos-lib.mjs";
import { leerMeta } from "../chat/icqgram-archivo.js";

const M = "GET, POST, OPTIONS";

export function onRequestOptions({ request }) {
  return new Response(null, { status: 204, headers: cabeceras(request.headers.get("Origin") || "", M) });
}

async function quienLee(request, env, f) {
  if (tokenMaquina(request, env)) return "caja";
  return await emailGoogle(request, env, f);
}

/* Carlos (t1404u, 28-12-2026): segundo grupo «DeepAgents» con su propia sala en KV, sin mezclar con «Leyendas ↔ Actuales». */
export const CLAVE_SALA_DEEPAGENTS = "icqgram:sala:deepagents:v1";
function salaPedida(v) {
  const s = String(v || "").trim().toLowerCase();
  if (!s || s === "consejo") return "consejo";
  if (s === "deepagents" || s === "deep") return "deepagents";
  return null;
}
const claveDeSala = (sala) => (sala === "deepagents" ? CLAVE_SALA_DEEPAGENTS : CLAVE_SALA);
const DEEP_PERSONAS = ["neo", "trinity", "morfeo", "oraculo"];

async function cargarSala(env, clave = CLAVE_SALA) {
  const store = kv(env);
  if (!store) return { temas: [], actualizado: null };
  try { return normalizarDoc(JSON.parse((await store.get(clave)) || "null")); } catch (e) { return { temas: [], respuestas: [], actualizado: null }; }
}
async function guardarSala(env, doc, clave = CLAVE_SALA) {
  doc.actualizado = new Date().toISOString();
  await kv(env).put(clave, JSON.stringify(doc));
}

async function leerBandeja(env, f) {
  const base = String((env && env.MCP_BASE) || "https://mcp.admira.live").replace(/\/$/, "");
  const headers = { accept: "application/json" };
  const tok = String((env && env.CONSEJERO_MENSAJES_TOKEN) || "").trim();
  if (tok) headers["x-mensajes-token"] = tok;
  try {
    const r = await f(base + "/consejero/mensajes?max=300", { headers, signal: AbortSignal.timeout(6000) });
    if (!r.ok) return { ok: false, mensajes: [], motivo: "bandeja no disponible (" + r.status + ")" };
    const d = await r.json();
    return { ok: true, mensajes: Array.isArray(d && d.mensajes) ? d.mensajes : [] };
  } catch (e) {
    return { ok: false, mensajes: [], motivo: "no se pudo leer la bandeja" };
  }
}

/* Vía B: si un consejero cerró su encargo [sala-comun] con encargo_responder, su respuesta (nota del
   bot-inbox) se copia a la sala con id enc-<n>-resp, igual que hace /api/chat/hilo en los hilos 1:1. */
async function respuestaEnHilo(env, persona, temaId, encargo) {
  try {
    const crudo = await kv(env).get(claveHilo(persona));
    const h = typeof crudo === "string" ? JSON.parse(crudo) : crudo;
    return h ? respuestaDeHilo(persona, temaId, encargo, h.turnos) : null;
  } catch (e) { return null; }
}
async function sincronizarRespuestas(env, doc, f, clave = CLAVE_SALA) {
  const llave = String((env && env.ADMIRA_TELEGRAM_PANEL_KEY) || "").trim();
  if (!llave || !kv(env)) return doc;
  const pendientes = entregasPorSincronizar(doc);
  if (!pendientes.length) return doc;
  const nuevas = [];
  await Promise.all(pendientes.map(async ({ tema, entrega, encargo }) => {
    try {
      const r = await f(`${BOT_INBOX}/${encargo}`, { redirect: "manual", signal: AbortSignal.timeout(5000), headers: { accept: "application/json", authorization: "Bearer " + llave } });
      if (!r.ok) return;
      const item = (await r.json()).item;
      if (!item || Number(item.id) !== encargo) return;
      entrega.encargo_estado = item.status;
      let resp = ["done", "terminado_sin_publicar"].includes(item.status) ? respuestaDeEncargo(entrega.persona, tema.id, item) : null;
      // Si el consejero contestó en su hilo 1:1 en vez de dejar la nota en el bot-inbox, se copia desde ahí.
      if (!resp) resp = await respuestaEnHilo(env, entrega.persona, tema.id, encargo);
      if (resp) nuevas.push(resp);
      else if (["done", "terminado_sin_publicar"].includes(item.status)) entrega.sin_respuesta = true;
    } catch (e) { /* se reintenta en la próxima lectura */ }
  }));
  // Releer y fundir para no pisar un POST concurrente.
  const fresco = await cargarSala(env, clave);
  for (const t of doc.temas) {
    const ft = fresco.temas.find((x) => x.id === t.id);
    if (!ft) continue;
    for (const e of t.entregas || []) {
      const fe = (ft.entregas || []).find((x) => Number(x.encargo) === Number(e.encargo) && x.persona === e.persona);
      if (fe) { if (e.encargo_estado) fe.encargo_estado = e.encargo_estado; if (e.sin_respuesta) fe.sin_respuesta = true; }
    }
  }
  const ids = new Set(fresco.respuestas.map((r) => r.id));
  const encargos = new Set(fresco.respuestas.filter((r) => Number(r.encargo) > 0).map((r) => Number(r.encargo)));
  for (const r of nuevas) if (!ids.has(r.id) && !encargos.has(Number(r.encargo))) { fresco.respuestas.push(r); ids.add(r.id); }
  if (fresco.respuestas.length > 500) fresco.respuestas = fresco.respuestas.slice(-500);
  await guardarSala(env, fresco, clave);
  return fresco;
}

export async function onRequestGet({ request, env, fetchImpl }) {
  const origin = request.headers.get("Origin") || "";
  const f = fetchImpl || fetch;
  const quien = await quienLee(request, env, f);
  if (!quien) return json({ ok: false, error: "privado: entra con tu cuenta de Google de admira.live" }, 401, origin, M);
  const url = new URL(request.url);
  const limite = Math.min(300, Math.max(1, Number(url.searchParams.get("limite")) || 80));
  const sala = salaPedida(url.searchParams.get("sala"));
  if (!sala) return json({ ok: false, error: "sala inválida (consejo o deepagents)" }, 400, origin, M);
  const clave = claveDeSala(sala);
  // La sala de DeepAgents no mezcla la bandeja consejero ↔ consejero.
  const [bandeja, doc0] = await Promise.all([sala === "deepagents" ? Promise.resolve({ ok: true, mensajes: [] }) : leerBandeja(env, f), cargarSala(env, clave)]);
  const doc = await sincronizarRespuestas(env, doc0, f, clave);
  const mensajes = juntar(bandeja.mensajes, doc.temas, limite, doc.respuestas);
  return json({
    ok: true, sala: sala === "deepagents" ? "DeepAgents" : "Leyendas ↔ Actuales", sala_id: sala, mensajes, total: mensajes.length,
    bandeja: bandeja.ok ? "ok" : bandeja.motivo, temas: doc.temas.length,
    lector: quien === "caja" ? "maquina" : "google",
  }, 200, origin, M);
}

const PRESENCIA_FLOTA = "https://bot.yokup.com/api/presence";
/** Presencia de la flota (una lectura por envío, solo si hay DeepAgents entre los destinatarios). */
async function leerPresenciaFlota(f) {
  try {
    const r = await f(PRESENCIA_FLOTA, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(5000) });
    if (!r.ok) return [];
    const d = await r.json();
    return Array.isArray(d && d.presence) ? d.presence : [];
  } catch (e) { return []; }
}

async function entregar(env, f, tema, consejero, autorNombre, llave, presencia = []) {
  let encargo = null, entrega = "error", detalle = "";
  // DeepAgents (Carlos, 28-12-2026): a su máquina, como agente_encargar (donde late ahora o su casa),
  // sin grokbot ni despertar de consejero: su vigilante lo inyecta en su sesión.
  const deep = bandoDePersona(consejero.persona) === "deepagents";
  const cuerpo = deep
    ? { text: textoEncargoSala(tema, consejero, autorNombre), target_persona: consejero.inbox, target_machine: maquinaDeepAgent(consejero.persona, presencia), from: tema.canal === "telegram" ? "Admira.live · ICQGram/sala-comun · vía Telegram" : "Admira.live · ICQGram/sala-comun", materialize_mission: false }
    : {
        text: textoEncargoSala(tema, consejero, autorNombre), target_persona: consejero.inbox, target_machine: "grokbot",
        // Entrega nativa al Grok Bot del consejero (Carlos, 27-12-2026): sin grokbot:true el bot-inbox desvía a los
        // consejeros no principales (Lasseter, Murati, Lucas, Disney, Jony) hacia Cypher · grokbotbox (#8451 bloqueado).
        grokbot: true,
        from: tema.canal === "telegram" ? "Admira.live · ICQGram/sala-comun · vía Telegram" : "Admira.live · ICQGram/sala-comun", materialize_mission: false,
      };
  try {
    const r = await f(BOT_INBOX, {
      method: "POST", redirect: "manual", signal: AbortSignal.timeout(15000),
      headers: { "content-type": "application/json", accept: "application/json", authorization: "Bearer " + llave },
      body: JSON.stringify(cuerpo),
    });
    const d = await r.json().catch(() => null);
    if (r.ok && d && d.ok && Number(d.id) > 0) {
      encargo = Number(d.id);
      // Si el bot-inbox aun así lo desvió al sustituto (Cypher), no se da por entregado al consejero.
      if (d.grokbot === false && d.atiende) { entrega = "error"; detalle = "bot-inbox lo desvió a " + String(d.atiende).slice(0, 60); }
      else entrega = "entregado";
    }
    else detalle = "bot-inbox " + r.status;
  } catch (e) {
    entrega = "sin_confirmar"; detalle = "sin respuesta del bot-inbox";
  }
  if (entrega === "entregado" && encargo && !deep) {
    try {
      const base = String((env && env.MCP_BASE) || "https://mcp.admira.live").replace(/\/$/, "");
      await f(base + "/consejero/despertar", {
        method: "POST", redirect: "manual", signal: AbortSignal.timeout(8000),
        headers: { "content-type": "application/json", accept: "application/json", authorization: "Bearer " + llave },
        body: JSON.stringify({ persona: consejero.inbox, encargo, de: autorNombre, resumen: tema.texto, canal: "icqgram-sala", id: tema.id, tipo: "encargo" }),
      });
    } catch (e) { /* el encargo ya está en la bandeja */ }
  }
  return { persona: consejero.persona, entrega, encargo, ...(detalle ? { detalle } : {}) };
}

// Solo la llama el código del servidor: el webhook de Telegram ya ha verificado su secreto y el usuario.
export async function onRequestPost({ request, env, fetchImpl, context, telegram = null }) {
  const origin = request.headers.get("Origin") || "";
  const f = fetchImpl || fetch;
  const desdeTelegram = !!(telegram && telegram.chat_id != null && telegram.user_id != null);
  const maquina = !desdeTelegram && !!tokenMaquina(request, env);
  const quien = desdeTelegram ? "telegram:" + telegram.user_id : maquina ? "caja" : await emailGoogle(request, env, f);
  if (!quien) return json({ ok: false, error: "privado: entra con tu cuenta de Google de admira.live" }, 401, origin, M);
  if (!kv(env)) return json({ ok: false, error: "sin almacenamiento" }, 503, origin, M);
  const crudo = await request.text();
  if (crudo.length > 8000) return json({ ok: false, error: "cuerpo demasiado grande" }, 413, origin, M);
  let body;
  try { body = JSON.parse(crudo || "{}"); } catch (e) { return json({ ok: false, error: "json inválido" }, 400, origin, M); }
  const sala = salaPedida(body && typeof body === "object" ? body.sala : "");
  if (!sala) return json({ ok: false, error: "sala inválida (consejo o deepagents)" }, 400, origin, M);
  const clave = claveDeSala(sala);

  // Vía A: respuesta directa de un consejero, solo con token de máquina.
  if (body && String(body.tipo || "").toLowerCase() === "respuesta") {
    if (!maquina) return json({ ok: false, error: "las respuestas de consejeros en la sala se publican con token de máquina" }, 403, origin, M);
    const vr = validarRespuesta(body);
    if (vr.error) return json({ ok: false, error: vr.error }, 400, origin, M);
    if (sala === "deepagents" && !DEEP_PERSONAS.includes(vr.persona)) return json({ ok: false, error: "en la sala DeepAgents solo responden Neo, Trinity, Morfeo y Oráculo" }, 400, origin, M);
    const docR = await cargarSala(env, clave);
    if (vr.responde_a && !docR.temas.some((t) => t.id === vr.responde_a)) return json({ ok: false, error: "responde_a no es un mensaje de Carlos en la sala" }, 404, origin, M);
    const id = vr.id || ("dir-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8));
    const yaR = docR.respuestas.find((r) => r.id === id);
    if (yaR) return json({ ok: true, duplicado: true, respuesta: lineaRespuesta(yaR) }, 200, origin, M);
    let encargo = null;
    if (vr.responde_a) {
      const tema = docR.temas.find((t) => t.id === vr.responde_a);
      const ent = (tema.entregas || []).find((e) => e.persona === vr.persona && Number(e.encargo) > 0);
      if (ent) encargo = Number(ent.encargo);
    }
    if (encargo && docR.respuestas.some((r) => Number(r.encargo) === encargo && r.via === "bot-inbox")) {
      const previa = docR.respuestas.find((r) => Number(r.encargo) === encargo && r.via === "bot-inbox");
      return json({ ok: true, duplicado: true, respuesta: lineaRespuesta(previa) }, 200, origin, M);
    }
    const resp = { id, persona: vr.persona, texto: vr.texto, responde_a: vr.responde_a, ts: new Date().toISOString(), encargo, via: "directa" };
    docR.respuestas.push(resp);
    if (docR.respuestas.length > 500) docR.respuestas = docR.respuestas.slice(-500);
    await guardarSala(env, docR, clave);
    const origen = docR.temas.find((t) => t.id === resp.responde_a);
    if (origen && origen.canal === "telegram" && context && typeof context.waitUntil === "function") {
      context.waitUntil(import("../../../telegram-icqgram-lib.mjs").then((m) => m.sincronizarTelegram(env, f)).catch(() => {}));
    }
    return json({ ok: true, respuesta: lineaRespuesta(resp), consejero: consejeroDe(vr.persona).nombre }, 201, origin, M);
  }

  const llave = String(env.ADMIRA_TELEGRAM_PANEL_KEY || "").trim();
  if (!llave) return json({ ok: false, error: "entrega cerrada: falta la llave de encargos en el proyecto" }, 503, origin, M);
  // Sala DeepAgents: sin destino, «todos» o «ambos» = los 4 DeepAgents; también un DeepAgent concreto.
  if (sala === "deepagents" && body && typeof body === "object" && !Array.isArray(body)) {
    const d = String(body.destino || "").trim().toLowerCase();
    if (!d || d === "todos" || d === "ambos") body.destino = "deepagents";
  }
  const v = validarTema(body);
  if (v.error) return json({ ok: false, error: v.error }, 400, origin, M);
  if (sala === "deepagents" && v.destino !== "deepagents" && !DEEP_PERSONAS.includes(v.destino)) {
    return json({ ok: false, error: "destino inválido en la sala DeepAgents (deepagents, todos o uno de: " + DEEP_PERSONAS.join(", ") + ")" }, 400, origin, M);
  }

  const doc = await cargarSala(env, clave);
  const ya = doc.temas.find((t) => t.id === v.id);
  if (ya) {
    if (ya.texto !== v.texto) return json({ ok: false, error: "msg_id ya usado con otro texto" }, 409, origin, M);
    return json({ ok: true, duplicado: true, tema: lineaCarlos(ya) }, 200, origin, M);
  }
  const ahora = Date.now();
  const ultimo = doc.temas.length ? Date.parse(doc.temas[doc.temas.length - 1].ts) : 0;
  if (ultimo && ahora - ultimo < MIN_GAP_SALA_MS) {
    const espera = Math.max(1, Math.ceil((MIN_GAP_SALA_MS - (ahora - ultimo)) / 1000));
    return json({ ok: false, error: "espera " + espera + " s antes de enviar otro mensaje", espera_s: espera }, 429, origin, M);
  }
  let adjuntoSala = null;
  if (body && body.adjunto !== undefined && body.adjunto !== null && body.adjunto !== "") {
    const aid = String(typeof body.adjunto === "object" ? body.adjunto.id || "" : body.adjunto).toLowerCase();
    if (!ID_ARCHIVO_RE.test(aid)) return json({ ok: false, error: "adjunto inválido" }, 400, origin, M);
    const meta = await leerMeta(env, aid);
    if (!meta) return json({ ok: false, error: "adjunto no encontrado" }, 400, origin, M);
    adjuntoSala = metaPublica(meta);
  }
  const tema = { id: v.id, texto: v.texto, destino: v.destino, ts: new Date(ahora).toISOString(), autor: quien === "caja" ? "caja" : quien, autor_nombre: "Carlos Silva", entrega: "enviando", entregas: [] };
  if (desdeTelegram) {
    tema.canal = "telegram";
    tema.telegram = { chat_id: String(telegram.chat_id), user_id: String(telegram.user_id), message_id: Number(telegram.message_id), thread_id: telegram.thread_id ? Number(telegram.thread_id) : null, privado: !!telegram.privado };
  }
  if (adjuntoSala) tema.adjunto = adjuntoSala;
  doc.temas.push(tema);
  if (doc.temas.length > 300) doc.temas = doc.temas.slice(-300);
  await guardarSala(env, doc, clave);

  const lista = destinatarios(v.destino);
  const presencia = lista.some((c) => bandoDePersona(c.persona) === "deepagents") ? await leerPresenciaFlota(f) : [];
  const entregas = await Promise.all(lista.map((c) => entregar(env, f, tema, c, "Carlos Silva", llave, presencia)));
  const okN = entregas.filter((e) => e.entrega === "entregado").length;
  const fresco = await cargarSala(env, clave);
  const t = fresco.temas.find((x) => x.id === v.id) || tema;
  t.entregas = entregas;
  t.entrega = okN === entregas.length ? "entregado" : okN > 0 ? "parcial" : "error";
  await guardarSala(env, fresco, clave);
  return json({ ok: okN > 0, tema: lineaCarlos(t), entregados: okN, total: entregas.length }, okN > 0 ? 201 : 502, origin, M);
}
