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
import { tokenMaquina, emailGoogle, identidadDeEmail, BOT_INBOX } from "../../../chat-hilo-lib.mjs";
import { cabeceras, json, kv } from "../../../chat-hilo-http.mjs";
import {
  CLAVE_SALA, MIN_GAP_SALA_MS, juntar, normalizarDoc, validarTema, destinatarios, textoEncargoSala, lineaCarlos,
} from "../../../icqgram-sala-lib.mjs";

const M = "GET, POST, OPTIONS";

export function onRequestOptions({ request }) {
  return new Response(null, { status: 204, headers: cabeceras(request.headers.get("Origin") || "", M) });
}

async function quienLee(request, env, f) {
  if (tokenMaquina(request, env)) return "caja";
  return await emailGoogle(request, env, f);
}

async function cargarSala(env) {
  const store = kv(env);
  if (!store) return { temas: [], actualizado: null };
  try { return normalizarDoc(JSON.parse((await store.get(CLAVE_SALA)) || "null")); } catch (e) { return { temas: [], actualizado: null }; }
}
async function guardarSala(env, doc) {
  doc.actualizado = new Date().toISOString();
  await kv(env).put(CLAVE_SALA, JSON.stringify(doc));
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

export async function onRequestGet({ request, env, fetchImpl }) {
  const origin = request.headers.get("Origin") || "";
  const f = fetchImpl || fetch;
  const quien = await quienLee(request, env, f);
  if (!quien) return json({ ok: false, error: "privado: entra con tu cuenta de Google de admira.live" }, 401, origin, M);
  const limite = Math.min(300, Math.max(1, Number(new URL(request.url).searchParams.get("limite")) || 80));
  const [bandeja, doc] = await Promise.all([leerBandeja(env, f), cargarSala(env)]);
  const mensajes = juntar(bandeja.mensajes, doc.temas, limite);
  return json({
    ok: true, sala: "Leyendas ↔ Actuales", mensajes, total: mensajes.length,
    bandeja: bandeja.ok ? "ok" : bandeja.motivo, temas: doc.temas.length,
    lector: quien === "caja" ? "maquina" : "google",
  }, 200, origin, M);
}

async function entregar(env, f, tema, consejero, autorNombre, llave) {
  let encargo = null, entrega = "error", detalle = "";
  try {
    const r = await f(BOT_INBOX, {
      method: "POST", redirect: "manual", signal: AbortSignal.timeout(15000),
      headers: { "content-type": "application/json", accept: "application/json", authorization: "Bearer " + llave },
      body: JSON.stringify({
        text: textoEncargoSala(tema, consejero, autorNombre), target_persona: consejero.inbox, target_machine: "grokbot",
        from: "Admira.live · ICQGram/sala-comun", materialize_mission: false,
      }),
    });
    const d = await r.json().catch(() => null);
    if (r.ok && d && d.ok && Number(d.id) > 0) { encargo = Number(d.id); entrega = "entregado"; }
    else detalle = "bot-inbox " + r.status;
  } catch (e) {
    entrega = "sin_confirmar"; detalle = "sin respuesta del bot-inbox";
  }
  if (entrega === "entregado" && encargo) {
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

export async function onRequestPost({ request, env, fetchImpl }) {
  const origin = request.headers.get("Origin") || "";
  const f = fetchImpl || fetch;
  const quien = await quienLee(request, env, f);
  if (!quien) return json({ ok: false, error: "privado: entra con tu cuenta de Google de admira.live" }, 401, origin, M);
  if (!kv(env)) return json({ ok: false, error: "sin almacenamiento" }, 503, origin, M);
  const llave = String(env.ADMIRA_TELEGRAM_PANEL_KEY || "").trim();
  if (!llave) return json({ ok: false, error: "entrega cerrada: falta la llave de encargos en el proyecto" }, 503, origin, M);
  const crudo = await request.text();
  if (crudo.length > 4000) return json({ ok: false, error: "cuerpo demasiado grande" }, 413, origin, M);
  let body;
  try { body = JSON.parse(crudo || "{}"); } catch (e) { return json({ ok: false, error: "json inválido" }, 400, origin, M); }
  const v = validarTema(body);
  if (v.error) return json({ ok: false, error: v.error }, 400, origin, M);

  const doc = await cargarSala(env);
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
  const identidad = identidadDeEmail(quien);
  const tema = { id: v.id, texto: v.texto, destino: v.destino, ts: new Date(ahora).toISOString(), autor: quien === "caja" ? "caja" : quien, autor_nombre: identidad.corto, entrega: "enviando", entregas: [] };
  doc.temas.push(tema);
  if (doc.temas.length > 300) doc.temas = doc.temas.slice(-300);
  await guardarSala(env, doc);

  const entregas = await Promise.all(destinatarios(v.destino).map((c) => entregar(env, f, tema, c, identidad.corto, llave)));
  const okN = entregas.filter((e) => e.entrega === "entregado").length;
  const fresco = await cargarSala(env);
  const t = fresco.temas.find((x) => x.id === v.id) || tema;
  t.entregas = entregas;
  t.entrega = okN === entregas.length ? "entregado" : okN > 0 ? "parcial" : "error";
  await guardarSala(env, fresco);
  return json({ ok: okN > 0, tema: lineaCarlos(t), entregados: okN, total: entregas.length }, okN > 0 ? 201 : 502, origin, M);
}
