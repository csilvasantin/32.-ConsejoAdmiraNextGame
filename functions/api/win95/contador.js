/**
 * /api/win95/contador — estado y ajustes del contador de 1 hora de las sugerencias de misión (Carlos t1220u).
 *   GET  → por DeepAgent: tanda vigente (cuenta atrás, la 1 que se lanzaría), misiones de hoy (elegidas / solas),
 *          avisoAuto (si el cron eligió por ti: texto «Elegí X por ti a las HH:MM · cambiar»).
 *   POST { pausa?: bool, secciones?: { Trinity: "amp", Neo: "winamp", Oraculo: "netscape", Morfeo: "interfaz" },
 *          seccionesActivas?: bool } → guarda la configuración.
 * Detrás del login (persona); POST solo mismo origen. El lanzamiento automático lo hace el cron (contador/tick).
 */
import { json, sesion, mismoOrigen } from "../../_lanzadera.js";
import { DESTINOS_ARQ } from "../../../win95-arquitecto-lib.mjs";
import { SECCIONES } from "../../../win95-sugerencias-lib.mjs";
import { kvTandas, leerConfig, guardarConfig, leerDoc, seccionDe, resumenTanda, avisoAutoDe } from "../../_win95-contador.js";

export async function onRequestGet({ request, env, fetchImpl, ahora }) {
  const f = fetchImpl || fetch;
  const t0 = ahora || Date.now();
  const s = await sesion(request, env, f);
  if (!s.ok) return json({ ok: false, error: s.error }, s.status);
  if (!kvTandas(env)) return json({ ok: false, error: "contador sin almacén" }, 503);
  const config = await leerConfig(env);
  const docs = [];
  const agentes = await Promise.all(DESTINOS_ARQ.map(async (d) => {
    const doc = await leerDoc(env, d.persona);
    docs.push(doc);
    const sec = seccionDe(d.persona, config);
    return { para: d.id, agente: d.nombre, equipo: d.equipo, seccion: sec ? { id: sec.id, nombre: sec.nombre, mision: sec.mision } : null,
      tanda: doc.actual ? { ...resumenTanda(doc.actual, doc, t0, { pausa: config.pausa }), encargo: doc.actual.encargo || 0 } : null,
      hoy: doc.hoy && doc.hoy.lista ? doc.hoy.lista.slice(-24) : [] };
  }));
  return json({ ok: true, ahora: t0, pausa: config.pausa, plazoMin: 60, objetivoDia: 24, secciones: SECCIONES.map((x) => ({ id: x.id, nombre: x.nombre, mision: x.mision })), agentes, avisoAuto: avisoAutoDe(docs, { ahora: t0 }) });
}

export async function onRequestPost({ request, env, fetchImpl }) {
  const f = fetchImpl || fetch;
  if (!mismoOrigen(request)) return json({ ok: false, error: "origen" }, 403);
  const s = await sesion(request, env, f, { escritura: true });
  if (!s.ok) return json({ ok: false, error: s.error }, s.status);
  if (!kvTandas(env)) return json({ ok: false, error: "contador sin almacén" }, 503);
  const crudo = await request.text();
  if (crudo.length > 2000) return json({ ok: false, error: "cuerpo demasiado grande" }, 413);
  let b;
  try { b = JSON.parse(crudo || "{}"); } catch (e) { return json({ ok: false, error: "json inválido" }, 400); }
  const cambios = {};
  if (typeof b.pausa === "boolean") cambios.pausa = b.pausa;
  if (typeof b.seccionesActivas === "boolean") cambios.seccionesActivas = b.seccionesActivas;
  if (b.secciones && typeof b.secciones === "object") cambios.secciones = b.secciones;
  if (!Object.keys(cambios).length) return json({ ok: false, error: "nada que cambiar" }, 400);
  const config = await guardarConfig(env, cambios);
  return json({ ok: true, config });
}
