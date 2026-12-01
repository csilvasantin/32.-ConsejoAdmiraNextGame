/**
 * /api/win95/ideas — «Nuevas Ideas» dentro de «Sin publicar» (Carlos t1475u, 01-12-2026).
 *   GET  → { ok, carpetas, ideas, persistencia }
 *   POST { op: carpeta | renombrar-carpeta | borrar-carpeta | idea | editar | borrar | evento, … }
 *        → { ok, item, carpetas, ideas }
 * Solo con sesión de persona (puerta o Google); POST exige escritura y mismo origen.
 * Persistencia en KV (CHAT_KV / RECORTE_KV / CONSUMOS_KV, el mismo que «Misiones a DeepAgents»).
 * Los envíos a consejeros y DeepAgents los hace el navegador con los endpoints que ya existen
 * (escribir-consejero y arquitecto); aquí solo se anota el historial de la idea.
 */
import { json, sesion, mismoOrigen } from "../../_lanzadera.js";
import { KV_KEY, normalizarEstado, aplicar, contieneSecretoIdea } from "../../../win95-ideas-lib.mjs";

const kvDe = (env) => (env && (env.CHAT_KV || env.RECORTE_KV || env.CONSUMOS_KV)) || null;
let memoria = null;

async function leer(env) {
  const store = kvDe(env);
  if (!store) return { st: normalizarEstado(memoria), store: null };
  const raw = await store.get(KV_KEY).catch(() => null);
  return { st: normalizarEstado(raw), store };
}

const salida = (st, extra = {}) => ({ ok: true, carpetas: st.carpetas, ideas: st.ideas, actualizado: st.actualizado, ...extra });

export async function onRequestGet({ request, env, fetchImpl }) {
  const f = fetchImpl || fetch;
  const s = await sesion(request, env, f, { escritura: false });
  if (!s.ok) return json({ ok: false, error: s.error }, s.status);
  const { st, store } = await leer(env);
  const cuerpo = salida(st, { persistencia: store ? "kv" : "memoria" });
  if (contieneSecretoIdea(JSON.stringify(cuerpo))) return json({ ok: true, aviso: "retenido por precaución", carpetas: [], ideas: [] });
  return json(cuerpo);
}

export async function onRequestPost({ request, env, fetchImpl }) {
  const f = fetchImpl || fetch;
  if (!mismoOrigen(request)) return json({ ok: false, error: "origen" }, 403);
  const s = await sesion(request, env, f, { escritura: true });
  if (!s.ok) return json({ ok: false, error: s.error }, s.status);
  const crudo = await request.text();
  if (crudo.length > 20000) return json({ ok: false, error: "cuerpo demasiado grande" }, 413);
  let body;
  try { body = JSON.parse(crudo || "{}"); } catch (e) { return json({ ok: false, error: "json inválido" }, 400); }
  const { st, store } = await leer(env);
  const r = aplicar(st, body, { ahora: Date.now() });
  if (!r.ok) return json({ ok: false, error: r.error }, 400);
  if (store) await store.put(KV_KEY, JSON.stringify(r.estado));
  else memoria = r.estado;
  return json(salida(r.estado, { item: r.item, persistencia: store ? "kv" : "memoria" }));
}
