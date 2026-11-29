/**
 * POST /api/win95/escribir-consejero — escribir a un consejero principal
 * desde Ver → Ordenadores y agentes (Carlos t1238u).
 *   { persona, texto, msg_id, maquina }
 * Login de persona (puerta o Google) y mismo origen. La llave del panel
 * vive solo en el servidor. No cambia de cuenta de Grok Bot ni copia sesiones.
 * El mensaje llega a la bandeja (bot-inbox, máquina grokbot) y, si el consejero
 * tiene hilo de chat, también se guarda en ese hilo.
 */
import { json, sesion, mismoOrigen } from "../../_lanzadera.js";
import {
  BOT_INBOX, anadirTurno, identidadDeEmail, emailGoogle, claveHilo, MAX_TEXTO_WIN95,
} from "../../../chat-hilo-lib.mjs";
import { kv, cargarHilo } from "../../../chat-hilo-http.mjs";
import { validarEscritura, cuerpoInbox, esPersonaConHilo } from "../../../win95-escribir-consejero-lib.mjs";
import { urlsImagenes, comprobarImagenes } from "../chat/enviar.js";

const RATE_MS = 20000;
const RATE_KEY = (quien) => "win95:escribir:rate:v1:" + quien;
const DUP_KEY = (id) => "win95:escribir:msg:v1:" + id;

export function onRequestOptions({ request }) {
  const origin = request.headers.get("Origin") || "";
  return new Response(null, { status: 204, headers: { "access-control-allow-origin": origin, "access-control-allow-methods": "POST, OPTIONS" } });
}

async function guardarHilo(env, persona, cambiar) {
  const doc = await cargarHilo(env, persona);
  const r = cambiar(doc);
  doc.actualizado = new Date().toISOString();
  await kv(env).put(claveHilo(persona), JSON.stringify(doc));
  return r;
}

export async function onRequestPost({ request, env, fetchImpl }) {
  const f = fetchImpl || fetch;
  if (!mismoOrigen(request)) return json({ ok: false, error: "origen" }, 403);
  const s = await sesion(request, env, f, { escritura: true });
  if (!s.ok) return json({ ok: false, error: s.error }, s.status);
  const llave = String((env && env.ADMIRA_TELEGRAM_PANEL_KEY) || "").trim();
  if (!llave) return json({ ok: false, error: "entrega cerrada: falta la llave del panel en el proyecto" }, 503);
  const crudo = await request.text();
  if (crudo.length > 16000) return json({ ok: false, error: "cuerpo demasiado grande" }, 413);
  let body;
  try { body = JSON.parse(crudo || "{}"); } catch (e) { return json({ ok: false, error: "json inválido" }, 400); }
  const imgs = urlsImagenes(body && body.imagenes, request.url);
  if (!imgs.ok) return json({ ok: false, error: imgs.error }, 400);
  if (imgs.imagenes.length) {
    const hay = await comprobarImagenes(env, imgs.imagenes);
    if (!hay.ok) return json({ ok: false, error: hay.error }, 400);
  }
  const urls = imgs.imagenes.map((x) => x.url);
  const v = validarEscritura({ ...body, _nImagenes: urls.length });
  if (!v.ok) return json({ ok: false, error: v.error }, 400);
  if (v.texto.length > MAX_TEXTO_WIN95) return json({ ok: false, error: "texto demasiado largo (máx. 300)" }, 400);

  const email = await emailGoogle(request, env, f);
  const identidad = identidadDeEmail(email || "");
  const quien = email || "persona";
  const store = (env && (env.CHAT_KV || env.RECORTE_KV || env.CONSUMOS_KV)) || kv(env);

  if (store) {
    const ya = await store.get(DUP_KEY(v.msgId));
    if (ya) {
      let d; try { d = JSON.parse(ya); } catch (e) { d = null; }
      if (d && d.texto && d.texto !== v.texto) return json({ ok: false, error: "msg_id ya usado con otro texto" }, 409);
      return json({ ok: true, duplicado: true, encargo: d && d.encargo || null, persona: v.consejero.persona, maquina: v.maquina, equipo: v.equipo });
    }
    const prev = Number(await store.get(RATE_KEY(quien)) || 0);
    const ahora = Date.now();
    if (prev && ahora - prev < RATE_MS) {
      const espera = Math.max(1, Math.ceil((RATE_MS - (ahora - prev)) / 1000));
      return json({ ok: false, error: "espera " + espera + " s antes de enviar otro mensaje", espera_s: espera }, 429);
    }
  }

  const cuerpo = cuerpoInbox({ consejero: v.consejero, texto: v.texto, equipo: v.equipo, autor: identidad, msgId: v.msgId, imagenes: urls });

  const hiloKv = kv(env);
  if (esPersonaConHilo(v.consejero.persona) && hiloKv) {
    const turno = {
      id: v.msgId, persona: v.consejero.persona, rol: "carlos", origen: "live",
      texto: v.texto, ts: new Date().toISOString(), recibido: new Date().toISOString(),
      canal: "win95", desde: v.maquina, equipo: v.equipo,
      entrega: "enviando", autor: quien, autor_nombre: identidad.corto,
      ...(urls.length ? { imagen: urls[0], imagenes: urls } : {}),
    };
    const reserva = await guardarHilo(env, v.consejero.persona, (doc) => {
      const r = anadirTurno(doc.turnos, turno);
      doc.turnos = r.turnos;
      return r;
    });
    if (reserva.duplicado) {
      if (reserva.turno.texto !== v.texto) return json({ ok: false, error: "msg_id ya usado con otro texto" }, 409);
      return json({ ok: true, duplicado: true, encargo: reserva.turno.encargo || null, persona: v.consejero.persona, maquina: v.maquina, equipo: v.equipo, turno: { id: reserva.turno.id, entrega: reserva.turno.entrega, encargo: reserva.turno.encargo || null } });
    }
  }

  let encargo = null, entrega = "error", detalle = "";
  try {
    const r = await f(BOT_INBOX, {
      method: "POST", redirect: "manual", signal: AbortSignal.timeout(15000),
      headers: { "content-type": "application/json", accept: "application/json", authorization: "Bearer " + llave },
      body: JSON.stringify(cuerpo),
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
      const wr = await f(base + "/consejero/despertar", {
        method: "POST", redirect: "manual", signal: AbortSignal.timeout(8000),
        headers: { "content-type": "application/json", accept: "application/json", authorization: "Bearer " + llave },
        body: JSON.stringify({
          persona: v.consejero.inbox, encargo, de: identidad.corto,
          resumen: urls.length ? v.texto + " · imagen: " + urls[0] : v.texto,
          canal: "win95-ordenadores", id: v.msgId, tipo: "chat",
          url: v.consejero.tieneChat
            ? ("https://www.admira.live/api/chat/hilo?persona=" + encodeURIComponent(v.consejero.persona))
            : "https://www.admira.live/windows95",
          ...(urls.length ? { imagen: urls[0], imagenes: urls } : {}),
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

  if (esPersonaConHilo(v.consejero.persona) && hiloKv) {
    await guardarHilo(env, v.consejero.persona, (d2) => {
      const t = (d2.turnos || []).find((x) => x.id === v.msgId);
      if (t) { t.entrega = entrega; if (encargo) t.encargo = encargo; if (detalle) t.detalle = detalle; }
      return d2;
    });
  }
  if (store) {
    await store.put(RATE_KEY(quien), String(Date.now()), { expirationTtl: 60 });
    await store.put(DUP_KEY(v.msgId), JSON.stringify({ texto: v.texto, encargo, maquina: v.maquina }), { expirationTtl: 86400 });
  }

  const ok = entrega === "entregado";
  const res = {
    ok,
    persona: v.consejero.persona,
    nombre: v.consejero.nombre,
    maquina: v.maquina,
    equipo: v.equipo,
    encargo,
    etiqueta: encargo ? ("#" + encargo) : undefined,
    entrega,
    error: ok ? undefined : (detalle || "no se pudo entregar"),
  };
  if (JSON.stringify(res).includes(llave)) return json({ ok: false, error: "respuesta retenida por precaución" }, 500);
  return json(res, ok ? 201 : 502);
}
