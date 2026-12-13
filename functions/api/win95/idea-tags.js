/**
 * /api/win95/idea-tags — Etiquetas de una idea del Mac 1984 (Carlos, 13-dic-2026 12:34: pestaña «Tags» del PREVIEW).
 *   GET  ?id=<stockId>  → { ok, id, titulo, tags:[{ tag, origen:"stock"|"añadida", consejero }], equipo, indice, persistencia }
 *        (cookie de la puerta o sesión de Google; 401 si no hay)
 *   POST { op:"anadir"|"quitar", id, tag } → guarda la etiqueta y rehace el reparto de ESA idea con la regla de siempre
 *        (etiqueta #idea+consejero → plan de «Ideas del Consejo» → consejero con menos ideas; ver reasignar en
 *        win95-idea-equipo-lib.mjs). Sesión de persona + mismo origen. Responde { ok, tags, reparto:{ cambio, antes, despues }, equipo }.
 *        «quitar» solo vale para etiquetas añadidas desde aquí; el cliente pide confirmación antes de mandarla.
 * Dónde se guardan: las etiquetas del Stock (admira.studio) solo se LEEN del índice público; las nuevas viven en el KV de admira.live
 * (win95:idea-tags:v1) y se suman a las del Stock al repartir. Nada se escribe fuera de este sitio y no se avisa a nadie.
 * Sin IA: la misión de reglas se rehace al momento y, si hay Grok, la vuelve a pedir el Mac con el flujo y los topes de idea-equipo.
 */
import { json, sesion, mismoOrigen } from "../../_lanzadera.js";
import { verificar, leerCookie } from "../../_puerta.js";
import { emailGoogle } from "../../../chat-hilo-lib.mjs";
import { tituloIdea, KV_KEY as PLANES_KEY, normalizarEstado as normalizarPlanes } from "../../../win95-idea-tag-lib.mjs";
import { KV_KEY as EQUIPO_KEY, normalizarEstado as normalizarEquipo, reasignar, vistaEquipo, ficha } from "../../../win95-idea-equipo-lib.mjs";
import { KV_KEY, ID_RE, normalizarEstado, anadir, quitar, extrasDe, conExtras, listarTags } from "../../../win95-idea-tags-lib.mjs";
import { leerIndice } from "./ideas-tag.js";

const kvDe = (env) => (env && (env.CHAT_KV || env.RECORTE_KV || env.CONSUMOS_KV)) || null;
let memoria = null, memoriaEquipo = null;

async function autorizado(request, env) {
  if (await verificar(env && env.PUERTA_FIRMA, leerCookie(request))) return true;
  return !!(await emailGoogle(request, env));
}
const nombre = (id) => { const f = ficha(id); return f ? f.persona : id; };
const resumenReparto = (r) => (r ? { dueno: nombre(r.dueno), ayudantes: (r.ayudantes || []).map(nombre), via: r.via } : null);

export async function onRequestGet({ request, env, fetchImpl, fetch: fetchCtx }) {
  const f = fetchImpl || fetchCtx || fetch;
  if (!(await autorizado(request, env))) return json({ ok: false, error: "sin sesión" }, 401);
  const id = String(new URL(request.url).searchParams.get("id") || "");
  if (!ID_RE.test(id)) return json({ ok: false, error: "pieza" }, 400);
  const store = kvDe(env);
  const st = normalizarEstado(store ? await store.get(KV_KEY).catch(() => null) : memoria);
  let item = null, indice = true;
  try { item = (await leerIndice(f)).find((x) => x && String(x.id) === id) || null; } catch (_) { indice = false; }
  const eq = normalizarEquipo(store ? await store.get(EQUIPO_KEY).catch(() => null) : memoriaEquipo).equipos[id];
  return json({ ok: true, id, titulo: item ? tituloIdea(item) : "", tags: listarTags(item, extrasDe(st, id)), equipo: eq ? vistaEquipo(id, eq, {}) : null, indice, enStock: !!item, persistencia: store ? "kv" : "memoria" });
}

export async function onRequestPost({ request, env, fetchImpl, fetch: fetchCtx, ahoraImpl }) {
  const f = fetchImpl || fetchCtx || fetch;
  if (!mismoOrigen(request)) return json({ ok: false, error: "origen" }, 403);
  const s = await sesion(request, env, f, { escritura: true });
  if (!s.ok) return json({ ok: false, error: s.error }, s.status);
  let body;
  try { const raw = await request.text(); if (raw.length > 1000) return json({ ok: false, error: "cuerpo demasiado grande" }, 413); body = JSON.parse(raw || "{}"); }
  catch (_) { return json({ ok: false, error: "json inválido" }, 400); }
  const op = body && body.op;
  if (op !== "anadir" && op !== "quitar") return json({ ok: false, error: "operación desconocida" }, 400);
  const id = String(body.id || "");
  if (!ID_RE.test(id)) return json({ ok: false, error: "pieza" }, 400);
  const ahora = ahoraImpl ? ahoraImpl() : Date.now();
  let item;
  try { item = (await leerIndice(f)).find((x) => x && String(x.id) === id) || null; }
  catch (e) { return json({ ok: false, error: "El Stock no contesta ahora; no se ha guardado nada" }, 502); }
  if (!item) return json({ ok: false, error: "esa pieza no está en el Stock" }, 404);
  const store = kvDe(env);
  const st = normalizarEstado(store ? await store.get(KV_KEY).catch(() => null) : memoria);
  const por = s.email || s.tipo || "";
  const r = op === "anadir"
    ? anadir(st, id, body.tag, { ahora, por, yaEnStock: listarTags(item, []).map((t) => t.tag) })
    : quitar(st, id, body.tag, { ahora });
  if (!r.ok) return json({ ok: false, error: r.motivo }, 422);
  if (store) await store.put(KV_KEY, JSON.stringify(r.estado)); else memoria = r.estado;
  // ── redistribución automática de ESTA idea con la regla de siempre ──
  const planes = normalizarPlanes(store ? await store.get(PLANES_KEY).catch(() => null) : null).planes;
  const plan = planes[id] && !planes[id].deSerie ? planes[id] : null;
  const itemConTags = conExtras(item, extrasDe(r.estado, id));
  const equipoSt = normalizarEquipo(store ? await store.get(EQUIPO_KEY).catch(() => null) : memoriaEquipo);
  const re = reasignar(equipoSt, id, { item: itemConTags, plan, ahora });
  if (re.estado.equipos[id] && (re.cambio || re.estado.actualizado !== equipoSt.actualizado)) {
    if (store) await store.put(EQUIPO_KEY, JSON.stringify(re.estado)); else memoriaEquipo = re.estado;
  }
  const eq = re.estado.equipos[id];
  return json({
    ok: true, id, tags: listarTags(item, extrasDe(r.estado, id)),
    reparto: { asignada: !!eq, cambio: re.cambio, antes: resumenReparto(re.antes), despues: resumenReparto(re.despues) },
    equipo: eq ? vistaEquipo(id, eq, { grokOn: false, ahora }) : null,
    persistencia: store ? "kv" : "memoria",
  });
}

export function _olvidarMemoria() { memoria = null; memoriaEquipo = null; }
