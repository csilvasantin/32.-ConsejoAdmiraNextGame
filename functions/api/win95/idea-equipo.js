/**
 * /api/win95/idea-equipo — Equipo y misión de cada idea del Mac 1984 (Carlos, 13-dic-2026 08:14).
 *   GET ?ids=a,b,c (en el orden de la playlist #idea, la más nueva primero; hasta 300)
 *     → { ok, equipos:{ stockId:{ dueno, ayudantes:[2], via, motivo, mision } }, carga, persistencia }
 * Lógica pura en win95-idea-equipo-lib.mjs. Reutiliza los planes de «Ideas del Consejo» (win95:ideas-tag:v1, solo lectura)
 * y el índice del Stock que ya lee /api/win95/ideas-tag. La asignación se guarda en KV (win95:idea-equipo:v1) y no se
 * recalcula: solo las ideas nuevas reciben equipo. Sin efectos externos: no encarga nada ni avisa a nadie; solo guarda texto.
 * Misma puerta que /api/win95/emision: cookie de la puerta o sesión de Google; 401 si no hay sesión.
 */
import { verificar, leerCookie } from "../../_puerta.js";
import { emailGoogle } from "../../../chat-hilo-lib.mjs";
import { KV_KEY, MAX_IDS, ID_RE, normalizarEstado, asignar, completarMisiones, vistaEquipo, carga } from "../../../win95-idea-equipo-lib.mjs";
import { KV_KEY as PLANES_KEY, normalizarEstado as normalizarPlanes } from "../../../win95-idea-tag-lib.mjs";
import { leerIndice } from "./ideas-tag.js";

const CABECERAS = { "content-type": "application/json; charset=utf-8", "cache-control": "private, no-store", "x-content-type-options": "nosniff", "x-robots-tag": "noindex, nofollow" };
const json = (d, status = 200) => new Response(JSON.stringify(d), { status, headers: CABECERAS });
const kvDe = (env) => (env && (env.CHAT_KV || env.RECORTE_KV || env.CONSUMOS_KV)) || null;
let memoria = null;

async function autorizado(request, env) {
  const d = await verificar(env && env.PUERTA_FIRMA, leerCookie(request));
  if (d) return true;
  return !!(await emailGoogle(request, env));
}

export async function onRequestGet({ request, env, fetchImpl, fetch: fetchCtx }) {
  const f = fetchImpl || fetchCtx || fetch;
  if (!(await autorizado(request, env))) return json({ ok: false, error: "sin sesión" }, 401);
  const qp = new URL(request.url).searchParams;
  const ids = [...new Set(String(qp.get("ids") || "").split(",").map((s) => s.trim()).filter((s) => ID_RE.test(s)))].slice(0, MAX_IDS);
  if (!ids.length) return json({ ok: false, error: "ids" }, 400);
  const store = kvDe(env);
  const st = normalizarEstado(store ? await store.get(KV_KEY).catch(() => null) : memoria);
  const faltan = ids.filter((id) => !st.equipos[id] || !st.equipos[id].mision);
  let estado = st, cambios = 0, aviso = "";
  if (faltan.length) {
    let items = new Map(), indiceOk = false;
    try { items = new Map((await leerIndice(f)).filter((it) => it && it.id).map((it) => [String(it.id), it])); indiceOk = true; }
    catch (e) { aviso = "El Stock no contesta ahora; la misión de alguna idea llegará en el siguiente intento."; }
    const planes = normalizarPlanes(store ? await store.get(PLANES_KEY).catch(() => null) : null).planes;
    const ahora = Date.now();
    const r = asignar(st, ids, { items, planes, ahora, indiceOk });
    estado = r.estado;
    cambios = r.nuevos.length + completarMisiones(estado, ids, { items, ahora }).length;
    if (cambios) { estado.actualizado = ahora; if (store) await store.put(KV_KEY, JSON.stringify(estado)).catch(() => {}); else memoria = estado; }
  }
  const equipos = {};
  for (const id of ids) { const v = vistaEquipo(id, estado.equipos[id]); if (v) equipos[id] = v; }
  return json({ ok: true, equipos, carga: carga(estado).dueno, nuevos: cambios, persistencia: store ? "kv" : "memoria", aviso });
}

export function _olvidarMemoria() { memoria = null; }
