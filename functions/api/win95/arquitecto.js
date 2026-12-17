/**
 * /api/win95/arquitecto — «Nuevo mensaje» de la Bandeja de admira.live/windows95 (Carlos t1463u, 28-11-2026).
 *   POST { para: "trinity-macstudio" | "neo-macstudio" | "morfeo-macmini" | "oraculo-macmini", accion, msg_id, sugerencias? }
 *        (sugerencias = [{ id, tipo, ref, editada }, …] (1 a 3) de /api/win95/sugerencias: se anota en el encargo de dónde salió)
 *        Cierra la tanda del contador de 1 hora de ese DeepAgent como «elegida» (Carlos t1220u).
 *        → encargo REAL en el bot-inbox (mismo contrato que agente_encargar del MCP) para ese DeepAgent
 *          en ese equipo. Devuelve { encargo, etiqueta }.
 *   GET  → los encargos del Arquitecto (marca [win95-arquitecto]) con estado, inicio, fin (Madrid),
 *          resultado y capturas registradas en el encargo.
 * Detrás del login: cookie de persona de la puerta o sesión de Google; kiosco y agente no escriben.
 * Mismo origen en POST. La llave del panel (ADMIRA_TELEGRAM_PANEL_KEY) vive solo en el servidor.
 * Nunca abre terminales ni toca equipos: el vigilante de cada DeepAgent decide cómo lo ejecuta.
 * Respeta la asignación de Herramientas (t1228u): no entrega a un ordenador o agente desactivado.
 * La entrega CLI / app de escritorio (t1229u) se escribe en el encargo; el vigilante aún no la aplica solo.
 * t1480u: también acepta { agente, equipo, entrega: "cli"|"desktop", abrir_si_cerrada } (los 13 equipos de EQUIPOS_ELEGIBLES);
 *   esa elección es explícita y no pasa por Herramientas. La línea «[entrega] equipo=… modo=… abrir_si_cerrada=…» queda
 *   en el texto del encargo para el lanzador; abrir la app de escritorio lo hace el navegador por el relay de la flota.
 */
import { json, sesion, mismoOrigen } from "../../_lanzadera.js";
import { BOT_INBOX } from "../../../chat-hilo-lib.mjs";
import { INBOX_PUBLICO } from "../../../consejo-comunicaciones-lib.mjs";
import { validarSugerencias, lineaSugerencia } from "../../../win95-sugerencias-lib.mjs";
import { registrarEleccion, registrarCambioAuto, crearEncargo } from "../../_win95-contador.js";
import { DESTINOS_ARQ, validarEnvio, cuerpoBotInbox, construirArq, necesitaDetalle, contieneSecretoArq, etiquetaDestino, mezclarDirectas } from "../../../win95-arquitecto-lib.mjs";
import { KV_KEY as KV_DIRECTAS, listaDirectas } from "../../../win95-misiones-directas-lib.mjs";
import { encargosPublicados } from "../../../win95-encargos-publicados-lib.mjs";
import { permitidoLanzar, asignacionDe } from "../../../win95-asignacion-lib.mjs";
import { urlsImagenes, comprobarImagenes } from "../chat/enviar.js";
import { leerAsignacion } from "../../_win95-asignacion.js";
import { REMITENTE_CARLOS, remitenteVisible } from "../../../win95-deepagents-cli-lib.mjs";

const RATE_MS = 15000;
const kvDe = (env) => (env && (env.CHAT_KV || env.RECORTE_KV || env.CONSUMOS_KV)) || null;
const leer = (f, url, headers = {}) => f(url, {
  headers: { accept: "application/json", "user-agent": "admira.live-win95-arquitecto", ...headers },
  signal: AbortSignal.timeout(8000),
}).then((r) => (r.ok ? r.json() : null)).catch(() => null);
const itemsDe = (d) => (d && Array.isArray(d.items) ? d.items : (d && Array.isArray(d.encargos) ? d.encargos : null));

export async function construir({ env, fetchImpl, ahora } = {}) {
  const f = fetchImpl || fetch;
  const t = ahora || Date.now();
  const personas = [...new Set(DESTINOS_ARQ.map((d) => d.persona))];
  const bandejas = {};
  let fallos = 0;
  await Promise.all(personas.map(async (p) => {
    const items = itemsDe(await leer(f, INBOX_PUBLICO + "?" + new URLSearchParams({ persona: p })));
    if (!items) { fallos += 1; bandejas[p] = []; return; }
    bandejas[p] = items;
  }));
  const llave = String((env && env.ADMIRA_TELEGRAM_PANEL_KEY) || "").trim();
  const detalles = {};
  let sinDetalle = 0;
  const pend = Object.values(bandejas).flat().filter(necesitaDetalle).slice(0, 24);
  if (llave) {
    await Promise.all(pend.map(async (it) => {
      const d = await leer(f, `${BOT_INBOX}/${Number(it.id)}`, { authorization: "Bearer " + llave });
      if (d && d.item) detalles[String(it.id)] = d.item; else sinDetalle += 1;
    }));
  } else sinDetalle = pend.length;
  const avisos = [];
  if (fallos === personas.length) avisos.push("La bandeja de encargos de la flota no ha respondido.");
  else if (fallos) avisos.push("Alguna bandeja de DeepAgent no ha respondido.");
  if (sinDetalle) avisos.push("Sin detalle de " + sinDetalle + (sinDetalle === 1 ? " misión" : " misiones") + " (resultado y capturas pendientes de leer).");
  const cuerpo = construirArq({ bandejas, detalles, ahora: t, aviso: avisos.join(" ") });
  const store = kvDe(env);
  let directas = [];
  if (store) {
    const raw = await store.get(KV_DIRECTAS).catch(() => null);
    directas = listaDirectas(raw);
  }
  return mezclarDirectas(cuerpo, [...directas, ...encargosPublicados()]);
}

export async function onRequestGet({ request, env, fetchImpl }) {
  const f = fetchImpl || fetch;
  const s = await sesion(request, env, f);
  if (!s.ok) return json({ ok: false, error: s.error }, s.status);
  const cuerpo = await construir({ env, fetchImpl: f });
  if (contieneSecretoArq(JSON.stringify(cuerpo))) {
    return json({ ok: true, generado: Date.now(), aviso: "Respuesta retenida por precaución (posible secreto).", destinos: cuerpo.destinos, total: 0, hechas: 0, abiertas: 0, items: [] });
  }
  return json(cuerpo);
}

export async function onRequestPost({ request, env, fetchImpl }) {
  const f = fetchImpl || fetch;
  if (!mismoOrigen(request)) return json({ ok: false, error: "origen" }, 403);
  const s = await sesion(request, env, f, { escritura: true });
  if (!s.ok) return json({ ok: false, error: s.error }, s.status);
  const llave = String((env && env.ADMIRA_TELEGRAM_PANEL_KEY) || "").trim();
  if (!llave) return json({ ok: false, error: "entrega cerrada: falta la llave del panel en el proyecto" }, 503);
  const crudo = await request.text();
  if (crudo.length > 12000) return json({ ok: false, error: "cuerpo demasiado grande" }, 413);
  let body;
  try { body = JSON.parse(crudo || "{}"); } catch (e) { return json({ ok: false, error: "json inválido" }, 400); }
  const imgs = urlsImagenes(body && body.imagenes, request.url);
  if (!imgs.ok) return json({ ok: false, error: imgs.error }, 400);
  if (imgs.imagenes.length) {
    const hay = await comprobarImagenes(env, imgs.imagenes);
    if (!hay.ok) return json({ ok: false, error: hay.error }, 400);
  }
  const v = validarEnvio({ ...body, _nImagenes: imgs.imagenes.length });
  if (!v.ok) return json({ ok: false, error: v.error }, 400);
  // Decisión de Carlos (1-dic-2026 20:41, t1481): la elección MANUAL de equipo y modo en «Nuevo mensaje» manda sobre
  // Herramientas (no se filtra por permitidoLanzar). El cron/temporizador y el envío clásico «para» sí la respetan.
  if (!v.manual) {
    // Envío clásico (campo «para»): manda Herramientas → Asignar ordenador y agente.
    const asig = await leerAsignacion(env);
    if (!permitidoLanzar(asig, v.destino.persona, v.destino.maquina)) {
      return json({ ok: false, error: "ese DeepAgent o ese ordenador está desactivado en Herramientas → Asignar ordenador y agente" }, 403);
    }
    const asg = asignacionDe(asig, v.destino.agente || v.destino.persona, v.destino.ordenador || v.destino.equipo);
    if (asg) v.destino = { ...v.destino, entrega: asg.entrega, equipo: asg.equipo, maquina: asg.maquina };
    const ent = String((body && body.entrega) || "").toLowerCase();
    if (ent === "cli" || ent === "desktop") v.destino.entrega = ent;
  }
  // Envío con DeepAgent + equipo + modo (t1480u): es una elección explícita de Carlos y no pasa por Herramientas;
  // el modo y «abrir si cerrada» ya vienen en el destino y se escriben en el encargo ([entrega] …).
  // Sugerencia elegida en el compositor (opcional): queda escrita en el encargo y vuelve en la respuesta.
  const sug = validarSugerencias(body && (body.sugerencias || body.sugerencia));
  const store = kvDe(env);
  const ahora = Date.now();
  // Idempotencia por msg_id (doble clic o reintento del navegador) y un envío cada 15 s por sesión.
  if (store && v.msgId) {
    const ya = await store.get("win95:arq:msg:" + v.msgId).catch(() => null);
    if (ya) { try { return json({ ok: true, duplicado: true, ...JSON.parse(ya) }); } catch (e) {} }
  }
  if (store) {
    const prev = Number(await store.get("win95:arq:rate:" + s.tipo).catch(() => 0) || 0);
    if (prev && ahora - prev < RATE_MS) return json({ ok: false, error: "espera unos segundos antes de enviar otra misión" }, 429);
    await store.put("win95:arq:rate:" + s.tipo, String(ahora), { expirationTtl: 60 }).catch(() => {});
  }
  const r = await crearEncargo({ f, llavePanel: llave, destino: v.destino, accion: v.accion, autor: remitenteVisible("", { email: s.email }) || REMITENTE_CARLOS, ahora, origen: lineaSugerencia(sug), imagenes: imgs.imagenes.map((x) => x.url), asunto: v.asunto || "" });
  if (!r.ok) return json({ ok: false, error: r.error, ...(r.sinConfirmar ? { entrega: "sin_confirmar" } : {}) }, 502);
  const res = { encargo: r.id, etiqueta: r.etiqueta, para: etiquetaDestino(v.destino), destino: v.destino.id, entrega: v.destino.entrega || "cli", estado: "pending",
    equipo: v.destino.equipo, maquina: v.destino.maquina, modo: v.destino.entrega === "desktop" ? "Desktop App" : "CLI", abrirSiCerrada: v.destino.abrirSiCerrada !== false, manual: !!v.manual, ...(sug.length ? { sugerencias: sug.map((x) => x.id), sugerencia: sug[0].id } : {}) };
  // «cambiar» (aviso de la bandeja): otra misión de verdad, sin cerrar la tanda abierta de esta hora.
  const cambiarId = body && body.cambiar ? String(body.cambiar) : "";
  if (cambiarId) {
    const cam = await registrarCambioAuto({ env, destino: v.destino, tandaId: cambiarId, encargo: r.id, etiqueta: r.etiqueta, ids: sug.map((x) => x.id), ahora }).catch(() => null);
    res.tanda = cam && cam.ok
      ? { estado: "cambiada", aviso: "Has cambiado la misión que el cron eligió por ti." }
      : { estado: (cam && cam.motivo) || "cambio_no_aplicado", aviso: "La misión se ha enviado; no pude marcar el cambio del aviso" + (cam && cam.motivo ? " (" + cam.motivo + ")" : "") + "." };
  } else {
    // Contador de 1 hora (t1220u): cualquier misión enviada a ese DeepAgent cierra su tanda abierta como «elegida».
    const cierre = await registrarEleccion({ env, destino: v.destino, encargo: r.id, etiqueta: r.etiqueta, ids: sug.map((x) => x.id), ahora }).catch(() => null);
    if (cierre) res.tanda = cierre.yaCerrada ? { estado: cierre.estado, aviso: "La tanda de esta hora ya se había lanzado sola" + (cierre.encargoTanda ? " (encargo #" + cierre.encargoTanda + ")" : "") + "; tu misión se envía igualmente." } : { estado: "elegida" };
  }
  if (store && v.msgId) await store.put("win95:arq:msg:" + v.msgId, JSON.stringify(res), { expirationTtl: 86400 }).catch(() => {});
  return json({ ok: true, ...res }, 201);
}
