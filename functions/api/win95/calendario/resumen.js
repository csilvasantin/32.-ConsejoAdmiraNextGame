/**
 * /api/win95/calendario/resumen — resúmenes por semana, mes y trimestre del Calendario de Win95
 * (Carlos pt1588u, 13-dic-2026). Solo lectura.
 *
 * GET ?tipo=semana&dia=AAAA-MM-DD        (o &semana=AAAA-Wss; semanas ISO, de lunes a domingo)
 * GET ?tipo=mes&mes=AAAA-MM
 * GET ?tipo=trimestre&anio=AAAA&q=1|2|3|4  (trimestres naturales: Q1 enero–marzo … Q4 octubre–diciembre)
 *
 * Detrás del login de admira.live, igual que /api/win95/calendario; también vale el token del Consejo.
 * Suma los partes diarios guardados con reglas fijas (win95-calendario-lib.mjs, agregarResumen) y añade
 * el historial real del periodo: publicaciones de /releases.json y cambios del repositorio
 * (/calendario-historial.json, generado en cada publicación). Sin IA, sin coste y sin cifras de consumo.
 */
import { json, sesion } from "../../../_lanzadera.js";
import { autorizado } from "../../consumos/lecturas.js";
import { kvCal, leerIndice, leerParte } from "../calendario.js";
import { rangoResumen, agregarResumen, publicacionHistorial } from "../../../../win95-calendario-lib.mjs";

async function estatico(context, ruta) {
  try {
    const url = new URL(ruta, context.request.url);
    let r = null;
    if (context.env && context.env.ASSETS && typeof context.env.ASSETS.fetch === "function") r = await context.env.ASSETS.fetch(new Request(url));
    if (!r || !r.ok) r = await (context.fetchImpl || fetch)(url, { headers: { accept: "application/json" } });
    if (!r || !r.ok) return null;
    return await r.json();
  } catch (e) { return null; }
}

export async function onRequestGet(context) {
  const { request, env } = context;
  const f = context.fetchImpl || fetch;
  const s = await sesion(request, env, f, { escritura: false });
  if (!s.ok && autorizado(request, env) !== true) return json({ ok: false, error: s.error === "sesion" ? "inicia sesión en admira.live" : s.error }, s.status || 401);
  const u = new URL(request.url);
  const q = Object.fromEntries(u.searchParams.entries());
  const rango = rangoResumen(q);
  if (!rango.ok) return json({ ok: false, error: rango.error }, 400);
  const store = kvCal(env);
  if (!store) return json({ ok: false, error: "sin almacén" }, 503);
  const indice = await leerIndice(store);
  const dias = indice.filter((d) => d >= rango.desde && d <= rango.hasta);
  const partes = (await Promise.all(dias.map((d) => leerParte(store, d)))).filter(Boolean);

  const [rel, hist] = await Promise.all([estatico(context, "/releases.json"), estatico(context, "/calendario-historial.json")]);
  const listaRel = Array.isArray(rel) ? rel : (rel && Array.isArray(rel.releases) ? rel.releases : []);
  const publicaciones = listaRel.map(publicacionHistorial).filter(Boolean);
  const cambios = hist && Array.isArray(hist.cambios) ? hist.cambios : [];
  const fuentes = [];
  if (listaRel.length) fuentes.push("el historial de versiones publicadas de admira.live");
  if (cambios.length) fuentes.push("el historial de cambios guardados en el repositorio de admira.live");
  const resumen = agregarResumen(rango, partes, { publicaciones, cambios, fuentes });
  return json({ ok: true, ...resumen, primerParte: indice[0] || null, ultimoParte: indice[indice.length - 1] || null });
}
