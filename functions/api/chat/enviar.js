/**
 * POST /api/chat/enviar — Carlos escribe al consejero desde admira.live (GrokBotBox, 09-10-2026).
 * { persona?: "jobs", texto, msg_id }  · auth: ID token de Google de Carlos o token de máquina de la caja.
 * 1) guarda el turno (rol carlos, origen live, msg_id) en el hilo; 2) lo entrega como encargo
 * [chat-coetaneos] al bot-inbox (bot.yokup.com); 3) despierta la rutina del consejero por el
 * webhook que registró con consejero_webhook_registrar (POST /consejero/despertar en mcp.admira.live).
 * Idempotente por msg_id: un msg_id ya entregado no se reenvía nunca.
 * Imagen (Carlos t1389u, 25-11-2026): { imagen: "<origen>/api/chat/adjunto?id=…" } opcional, subida antes
 * con POST /api/chat/adjunto. Se guarda en el turno (turno.imagen) y su URL viaja en el encargo, en el
 * mensaje limpio (imagenes[]) y en el despertar del consejero. El texto sigue limitado (300 en win95).
 */
import { OTROS_DEEP_HILO, normalizarPersona, normalizarTurno, anadirTurno, tokenMaquina, emailGoogle, claveHilo, textoEncargo, BOT_INBOX, PERSONA_INBOX, mensajeLimpio, limpiarTextoVisita, identidadDeEmail, MAX_TEXTO_WIN95, MIN_GAP_WIN95_MS } from "../../../chat-hilo-lib.mjs";
import { cabeceras, json, kv, cargarHilo } from "../../../chat-hilo-http.mjs";
import { ID_ADJUNTO, claveAdjunto } from "./adjunto.js";
import { ID_ARCHIVO_RE, metaPublica } from "../../../icqgram-adjuntos-lib.mjs";
import { maquinaDeepAgent } from "../../../icqgram-sala-lib.mjs";
// Hilo 1:1 de los DeepAgents (Carlos, 02-01-2027): a su máquina, como en la sala DeepAgents.
const DEEP_HILO = ["neo", "trinity", "morfeo", "oraculo", ...OTROS_DEEP_HILO];
const CASA_OTROS_DEEP = { smith: "macbookpro16", merovingio: "macmini", cypher: "grokbotbox" };
async function maquinaDeep(f, persona) {
  let presencia = [];
  try {
    const r = await f("https://bot.yokup.com/api/presence", { headers: { accept: "application/json" }, signal: AbortSignal.timeout(5000) });
    if (r.ok) { const d = await r.json(); if (Array.isArray(d && d.presence)) presencia = d.presence; }
  } catch (e) { /* sin presencia: su máquina de casa */ }
  if (persona === "whiterabbit") presencia = presencia.map((r) => r && String(r.persona || "").toLowerCase().replace(/[^a-z0-9]/g, "").startsWith("whiterabbit") ? { ...r, persona: "whiterabbit" } : null).filter(Boolean);
  // Sin latido ni casa: el encargo queda en la bandeja de ese mismo agente, nunca en la de otro.
  return maquinaDeepAgent(persona, presencia) || CASA_OTROS_DEEP[persona] || "";
}
import { leerMeta } from "./icqgram-archivo.js";

const ORIGENES_IMAGEN = new Set(["https://www.admira.live", "https://admira.live", "https://admira-live.pages.dev"]);
/** URL canónica de un adjunto ya subido (mismo origen que la petición), o null si no es válida. */
export function urlImagen(valor, requestUrl) {
  if (valor === undefined || valor === null || valor === "") return null;
  let u;
  try { u = new URL(String(valor), requestUrl); } catch (e) { return null; }
  const propio = new URL(requestUrl).origin;
  if (u.origin !== propio && !ORIGENES_IMAGEN.has(u.origin)) return null;
  if (u.pathname !== "/api/chat/adjunto") return null;
  const id = String(u.searchParams.get("id") || "").toLowerCase();
  if (!ID_ADJUNTO.test(id)) return null;
  return { id, url: propio + "/api/chat/adjunto?id=" + id };
}

export const MAX_IMAGENES = 4;

/** Lista de 0–4 URLs de /api/chat/adjunto ya subidas, o error. */
export function urlsImagenes(valor, requestUrl) {
  if (valor === undefined || valor === null || valor === "") return { ok: true, imagenes: [] };
  const arr = Array.isArray(valor) ? valor : [valor];
  if (arr.length > MAX_IMAGENES) return { ok: false, error: "máximo " + MAX_IMAGENES + " imágenes" };
  const out = [];
  for (const v of arr) {
    const u = urlImagen(v, requestUrl);
    if (!u) return { ok: false, error: "imagen inválida (sube antes la imagen a /api/chat/adjunto)" };
    if (!out.some((x) => x.id === u.id)) out.push(u);
  }
  return { ok: true, imagenes: out };
}

export async function comprobarImagenes(env, imagenes) {
  for (const im of imagenes || []) {
    if (!(await kv(env).get(claveAdjunto(im.id)))) return { ok: false, error: "imagen no encontrada o caducada" };
  }
  return { ok: true };
}

export function lineasImagenes(urls) {
  const lista = (urls || []).map((u) => String(u || "").trim()).filter(Boolean);
  if (!lista.length) return "";
  return "Imágenes adjuntas (ábrelas con tu sesión de admira.live; no son públicas):\n" + lista.map((u) => {
    let path = u;
    try { path = new URL(u).pathname + new URL(u).search; } catch (e) {}
    return "- " + u + "\n  ruta: " + path;
  }).join("\n");
}

export function onRequestOptions({ request }) {
  return new Response(null, { status: 204, headers: cabeceras(request.headers.get("Origin") || "", "POST, OPTIONS") });
}

async function guardar(env, persona, cambiar) {
  const doc = await cargarHilo(env, persona);
  const r = cambiar(doc);
  doc.actualizado = new Date().toISOString();
  await kv(env).put(claveHilo(persona), JSON.stringify(doc));
  return r;
}

export async function onRequestPost({ request, env, fetchImpl }) {
  const origin = request.headers.get("Origin") || "";
  const M = "POST, OPTIONS";
  const doFetch = fetchImpl || fetch;
  const maquina = tokenMaquina(request, env);
  const quien = maquina ? "caja" : await emailGoogle(request, env, doFetch);
  if (!quien) return json({ ok: false, error: "privado: entra con tu cuenta de Google de admira.live" }, 401, origin, M);
  if (!kv(env)) return json({ ok: false, error: "sin almacenamiento" }, 503, origin, M);
  const llave = String(env.ADMIRA_TELEGRAM_PANEL_KEY || "").trim();
  if (!llave) return json({ ok: false, error: "entrega cerrada: falta ADMIRA_TELEGRAM_PANEL_KEY en el proyecto" }, 503, origin, M);
  const crudo = await request.text();
  if (crudo.length > 20000) return json({ ok: false, error: "cuerpo demasiado grande" }, 413, origin, M);
  let body;
  try { body = JSON.parse(crudo || "{}"); } catch (e) { return json({ ok: false, error: "json inválido" }, 400, origin, M); }
  if (body.privado === true && !String(body.persona || "").trim()) return json({ ok: false, error: "falta el destinatario de la conversación privada" }, 400, origin, M);
  const persona = normalizarPersona(body.persona || "jobs");
  if (!persona) return json({ ok: false, error: "persona inválida" }, 400, origin, M);
  if (!body.msg_id) return json({ ok: false, error: "falta msg_id" }, 400, origin, M);
  const canal = String(body.canal || "").toLowerCase() === "win95" ? "win95" : "";
  let imagen = null;
  if (body.imagen !== undefined && body.imagen !== null && body.imagen !== "") {
    imagen = urlImagen(body.imagen, request.url);
    if (!imagen) return json({ ok: false, error: "imagen inválida (sube antes la imagen a /api/chat/adjunto)" }, 400, origin, M);
    if (!(await kv(env).get(claveAdjunto(imagen.id)))) return json({ ok: false, error: "imagen no encontrada o caducada" }, 400, origin, M);
  }
  // Adjunto estilo Telegram (Carlos pt1454u, 31-12-2026): { adjunto: "<id de /api/chat/icqgram-archivo>" }.
  let adjunto = null;
  if (body.adjunto !== undefined && body.adjunto !== null && body.adjunto !== "") {
    const aid = String(typeof body.adjunto === "object" ? body.adjunto.id || "" : body.adjunto).toLowerCase();
    if (!ID_ARCHIVO_RE.test(aid)) return json({ ok: false, error: "adjunto inválido" }, 400, origin, M);
    const meta = await leerMeta(env, aid);
    if (!meta) return json({ ok: false, error: "adjunto no encontrado" }, 400, origin, M);
    adjunto = metaPublica(meta);
  }
  let texto = limpiarTextoVisita(body.texto);
  if (!texto && imagen) texto = "🖼 Imagen adjunta";
  if (!texto && adjunto) texto = (adjunto.clase === "sticker" ? "🌟 Sticker: " : adjunto.clase === "gif" ? "GIF: " : adjunto.clase === "video" ? "🎬 Vídeo: " : "📎 ") + adjunto.nombre;
  if (canal === "win95" && texto.length > MAX_TEXTO_WIN95) return json({ ok: false, error: "texto demasiado largo (máx. 300)" }, 400, origin, M);
  const { turno, error } = await normalizarTurno({ persona, rol: "carlos", origen: "live", texto, msg_id: body.msg_id });
  if (error) return json({ ok: false, error }, 400, origin, M);
  if (turno.texto.length > 3000) return json({ ok: false, error: "texto demasiado largo para el encargo (máx. 3000)" }, 400, origin, M);
  const identidad = identidadDeEmail(quien);
  turno.entrega = "enviando";
  turno.autor = quien === "caja" ? "caja" : quien;
  turno.autor_nombre = identidad.corto;
  if (canal) turno.canal = canal;
  if (imagen) turno.imagen = imagen.url;
  if (adjunto) turno.adjunto = adjunto;
  if (body.privado === true) turno.privado = true;

  const docPrev = await cargarHilo(env, persona);
  const ya = (docPrev.turnos || []).find((x) => x.id === turno.id);
  if (ya) {
    if (ya.texto !== turno.texto) return json({ ok: false, error: "msg_id ya usado con otro texto" }, 409, origin, M);
    return json({ ok: true, duplicado: true, turno: { id: ya.id, ts: ya.ts, entrega: ya.entrega, encargo: ya.encargo || null, autor_nombre: ya.autor_nombre || identidad.corto } }, 200, origin, M);
  }
  if (canal === "win95" && kv(env)) {
    const prev = Number(await kv(env).get("chat:rate:v1:" + quien) || 0);
    const ahora = Date.now();
    if (prev && ahora - prev < MIN_GAP_WIN95_MS) {
      const espera = Math.max(1, Math.ceil((MIN_GAP_WIN95_MS - (ahora - prev)) / 1000));
      return json({ ok: false, error: "espera " + espera + " s antes de enviar otro mensaje", espera_s: espera }, 429, origin, M);
    }
  }

  // Reserva idempotente antes de la única llamada al bot-inbox.
  const reserva = await guardar(env, persona, (doc) => {
    const r = anadirTurno(doc.turnos, turno);
    doc.turnos = r.turnos;
    return r;
  });
  const previo = reserva.turno;
  if (reserva.duplicado) {
    if (previo.texto !== turno.texto) return json({ ok: false, error: "msg_id ya usado con otro texto" }, 409, origin, M);
    return json({ ok: true, duplicado: true, turno: { id: previo.id, ts: previo.ts, entrega: previo.entrega, encargo: previo.encargo || null, autor_nombre: previo.autor_nombre || identidad.corto } }, 200, origin, M);
  }
  if (canal === "win95" && kv(env)) {
    await kv(env).put("chat:rate:v1:" + quien, String(Date.now()), { expirationTtl: 60 });
  }
  const doc = await cargarHilo(env, persona);
  let encargo = null, entrega = "error", detalle = "", enCola = false;
  try {
    const r = await doFetch(BOT_INBOX, {
      method: "POST", redirect: "manual", signal: AbortSignal.timeout(15000),
      headers: { "content-type": "application/json", accept: "application/json", authorization: "Bearer " + llave },
      body: JSON.stringify({ text: textoEncargo(persona, doc.turnos, turno, "https://www.admira.live", identidad), target_persona: PERSONA_INBOX[persona], ...(DEEP_HILO.includes(persona) ? { target_machine: await maquinaDeep(doFetch, persona).then((m) => { enCola = !m; return m; }) } : { target_machine: "grokbot", grokbot: true }), from: canal === "win95" ? "Admira.live · ICQGram/" + persona : "Admira.live · chat/" + persona, materialize_mission: false, mensaje: mensajeLimpio(persona, turno, quien) }),
    });
    const d = await r.json().catch(() => null);
    if (r.ok && d && d.ok && Number(d.id) > 0) { encargo = Number(d.id); entrega = "entregado"; }
    else detalle = `bot-inbox ${r.status}`;
  } catch (e) {
    // Ambiguo: el bot-inbox pudo aceptarlo. No se reintenta: queda «sin confirmar».
    entrega = "sin_confirmar"; detalle = "sin respuesta del bot-inbox";
  }
  if (entrega === "entregado" && encargo) {
    try {
      const base = String((env && env.MCP_BASE) || "https://mcp.admira.live").replace(/\/$/, "");
      const wr = await doFetch(base + "/consejero/despertar", {
        method: "POST", redirect: "manual", signal: AbortSignal.timeout(8000),
        headers: { "content-type": "application/json", accept: "application/json", authorization: "Bearer " + llave },
        body: JSON.stringify({
          persona: PERSONA_INBOX[persona], encargo, de: identidad.corto, resumen: turno.imagen ? turno.texto + " · imagen: " + turno.imagen : turno.texto,
          ...(turno.imagen ? { imagen: turno.imagen, imagenes: [turno.imagen] } : {}),
          canal: canal || "chat", id: turno.id, tipo: "chat",
          url: "https://www.admira.live/api/chat/hilo?persona=" + encodeURIComponent(persona),
        }),
      });
      const wd = await wr.json().catch(() => null);
      if (wd && wd.despertado) detalle = detalle || ("despertar webhook " + (wd.codigo || 200));
      else if (wd && wd.resultado) detalle = (detalle ? detalle + " · " : "") + "despertar: " + wd.resultado;
      else detalle = (detalle ? detalle + " · " : "") + "despertar " + wr.status;
    } catch (e) {
      detalle = (detalle ? detalle + " · " : "") + "despertar sin confirmar";
    }
  }
  await guardar(env, persona, (d2) => {
    const t = d2.turnos.find((x) => x.id === turno.id);
    if (t) { t.entrega = entrega; if (encargo) t.encargo = encargo; if (detalle) t.detalle = detalle; if (enCola) t.en_cola = true; }
  });
  const ok = entrega === "entregado";
  return json({ ok, turno: { id: turno.id, ts: turno.ts, entrega, encargo, autor_nombre: identidad.corto }, error: ok ? undefined : detalle }, ok ? 201 : 502, origin, M);
}
