/**
 * /api/win95/misiones/directa — peticiones que Carlos (el Arquitecto) hace a un
 * DeepAgent en su app de escritorio (Codex / Claude), anotadas en la carpeta
 * de ese agente en «Misiones a DeepAgents» (Carlos t1253u, 1-12-2026).
 *
 *   POST { agente, maquina, origen?, de?, encargo, estado?, resultado?, id? }
 *        Crea o actualiza (mismo id) una petición directa. 201 al crear, 200 al actualizar.
 *   GET  [?agente=trinity] → { ok, items } de las peticiones directas.
 *
 * Autenticación: cookie de persona / sesión de Google, o token de máquina
 * (X-Council-Token o Authorization: Bearer): el de Consejo
 * (CONSUMOS_LECTURAS_TOKEN / COUNCIL_MACHINE_TOKEN) o el de flota
 * (FLEET_TOKEN en Pages; en los AdmiraNeXT, %LOCALAPPDATA%\AdmiraNeXT\fleet.token,
 * el mismo que usa el aviso de encendido). Nada es público. La llave nunca se
 * devuelve. Texto saneado; si parece un secreto, se rechaza o se retiene.
 */
import { json, sesion, mismoOrigen, esMaquina } from "../../../_lanzadera.js";
import { esMaquinaOFlota } from "../../../../win95-misiones-directas-auth.mjs";
import {
  KV_KEY, validarDirecta, itemDirecta, listaDirectas, upsertDirecta,
  esMisionDeAgente, contieneSecretoDirecta, agentePorIdONombre,
  parejasDirecta, cuerpoAvisoConsejero,
} from "../../../../win95-misiones-directas-lib.mjs";
import { BOT_INBOX } from "../../../../chat-hilo-lib.mjs";
import { REMITENTE_CARLOS, remitenteVisible } from "../../../../win95-deepagents-cli-lib.mjs";

const RATE_MS = 5000;
const kvDe = (env) => (env && (env.CHAT_KV || env.RECORTE_KV || env.CONSUMOS_KV)) || null;

async function quien(request, env, f, escritura) {
  if (await esMaquinaOFlota(request, env, esMaquina, f)) return { ok: true, tipo: "maquina" };
  return sesion(request, env, f, { escritura });
}

async function leerItems(env) {
  const store = kvDe(env);
  if (!store) return { items: [], persistencia: "memoria", store: null };
  const raw = await store.get(KV_KEY).catch(() => null);
  return { items: listaDirectas(raw), persistencia: "kv", store };
}

async function guardarItems(store, items) {
  if (!store) return "memoria";
  await store.put(KV_KEY, JSON.stringify({ items }));
  return "kv";
}

export async function onRequestGet({ request, env, fetchImpl }) {
  const f = fetchImpl || fetch;
  const s = await quien(request, env, f, false);
  if (!s.ok) return json({ ok: false, error: s.error }, s.status);
  const { items } = await leerItems(env);
  const url = new URL(request.url);
  const filtro = agentePorIdONombre(url.searchParams.get("agente") || "");
  const lista = (filtro ? items.filter((x) => esMisionDeAgente(x, filtro.id)) : items).map((x) => ({
    ...x,
    parejas: parejasDirecta(x),
    cc: "Carlos Silva" + (x.consejeroNombre ? " · " + x.consejeroNombre : ""),
  }));
  const cuerpo = { ok: true, generado: Date.now(), total: lista.length, items: lista };
  if (contieneSecretoDirecta(JSON.stringify(cuerpo))) {
    return json({ ok: true, generado: Date.now(), aviso: "Respuesta retenida por precaución (posible secreto).", total: 0, items: [] });
  }
  return json(cuerpo);
}

export async function onRequestPost({ request, env, fetchImpl }) {
  const f = fetchImpl || fetch;
  if (!mismoOrigen(request)) return json({ ok: false, error: "origen" }, 403);
  const s = await quien(request, env, f, true);
  if (!s.ok) return json({ ok: false, error: s.error }, s.status);
  const crudo = await request.text();
  if (crudo.length > 16000) return json({ ok: false, error: "cuerpo demasiado grande" }, 413);
  let body;
  try { body = JSON.parse(crudo || "{}"); } catch (e) { return json({ ok: false, error: "json inválido" }, 400); }
  const ahora = Date.now();
  if (!String((body && body.de) || "").trim()) {
    body = { ...body, de: remitenteVisible("", { email: s.email }) || REMITENTE_CARLOS };
  }
  const v = validarDirecta(body, { ahora });
  if (!v.ok) return json({ ok: false, error: v.error }, 400);
  const { items, store } = await leerItems(env);
  if (!store && !kvDe(env)) {
    // Sin KV no hay dónde persistir en producción; en tests el caller pasa un Map.
    return json({ ok: false, error: "no se puede guardar: falta el almacén" }, 503);
  }
  if (store) {
    const prev = Number(await store.get("win95:misiones:directas:rate:" + s.tipo).catch(() => 0) || 0);
    if (prev && ahora - prev < RATE_MS && !items.some((x) => x.id === v.id)) {
      return json({ ok: false, error: "espera unos segundos antes de anotar otra petición" }, 429);
    }
    await store.put("win95:misiones:directas:rate:" + s.tipo, String(ahora), { expirationTtl: 60 }).catch(() => {});
  }
  const previa = items.find((x) => x.id === v.id) || null;
  let fila = itemDirecta(v, { ahora, previa });
  if (!fila) return json({ ok: false, error: "no se pudo construir la petición" }, 400);
  let avisoConsejero = "no";
  const yaAvisado = !!(previa && previa.avisoConsejeroMs);
  const llave = String((env && env.ADMIRA_TELEGRAM_PANEL_KEY) || "").trim();
  if (fila.consejeroInbox && !yaAvisado && llave) {
    const aviso = cuerpoAvisoConsejero({
      consejero: { id: fila.consejeroId, inbox: fila.consejeroInbox, nombre: fila.consejeroNombre },
      agente: { nombre: fila.nombre, persona: fila.persona },
      encargo: fila.accion,
      estadoEs: fila.estadoEs,
      de: fila.de,
      id: fila.id,
      maquina: fila.equipo,
    });
    if (aviso && !contieneSecretoDirecta(JSON.stringify(aviso))) {
      try {
        const r = await f(BOT_INBOX, {
          method: "POST", redirect: "manual", signal: AbortSignal.timeout(12000),
          headers: { "content-type": "application/json", accept: "application/json", authorization: "Bearer " + llave },
          body: JSON.stringify(aviso),
        });
        const d = await r.json().catch(() => null);
        if (r.ok && d && (d.ok || d.id)) {
          fila = { ...fila, avisoConsejeroMs: ahora };
          avisoConsejero = "enviado";
        } else avisoConsejero = "sin_confirmar";
      } catch (e) {
        avisoConsejero = "sin_confirmar";
      }
    }
  } else if (fila.consejeroInbox && yaAvisado) avisoConsejero = "ya_enviado";
  else if (fila.consejeroInbox && !llave) avisoConsejero = "sin_llave_panel";
  const siguiente = upsertDirecta(items, fila);
  await guardarItems(store, siguiente);
  if (contieneSecretoDirecta(JSON.stringify(fila))) {
    return json({ ok: false, error: "respuesta retenida por precaución (posible secreto)" }, 500);
  }
  return json({
    ok: true,
    creado: !previa,
    id: fila.id,
    agente: fila.agenteId,
    maquina: fila.equipo,
    estado: fila.estado,
    estadoEs: fila.estadoEs,
    tipoEs: fila.tipoEs,
    consejero: fila.consejeroNombre || "",
    parejas: parejasDirecta(fila).map((x) => x.nombre),
    cc: "Carlos Silva" + (fila.consejeroNombre ? " · " + fila.consejeroNombre : ""),
    avisoConsejero,
  }, previa ? 200 : 201);
}
