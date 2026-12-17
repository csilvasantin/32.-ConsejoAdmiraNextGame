/**
 * /api/win95/calendario/contexto — «contexto para retomar» (Carlos pt69u, 13-dic-2026). Solo lectura.
 *
 * GET ?dias=N (por defecto 3, máx. 14) [&formato=json]
 *   → Markdown (text/markdown) con los últimos N días del Calendario —lo anotado en la bitácora más las versiones, los cambios de
 *     GitHub y los encargos que el Calendario ya recoge solos— y los siguientes pasos abiertos. Con formato=json:
 *     { ok, dias:[{ fecha, entradas }], abiertos, markdown }.
 * Sesión de admira.live o token del Consejo (X-Council-Token / Authorization: Bearer). Para que un agente que arranca (o que releva a
 * otro que se quedó sin cupo) tenga todo lo hecho en una sola lectura. Ver docs/calendario-repositorio.md.
 */
import { sesion } from "../../../_lanzadera.js";
import { estatico, encargosMemo } from "../../../_estatico.js";
import { autorizado } from "../../consumos/lecturas.js";
import { verificaTokenFlota } from "../../../../win95-misiones-directas-auth.mjs";
import { kvCal } from "../calendario.js";
import { leerBitacoraDias } from "./bitacora.js";
import { ultimosDias, contextoMarkdown, pasosAbiertos } from "../../../../win95-calendario-bitacora-lib.mjs";
import { entradasPublicaciones, entradasCambios, entradasEncargos, entradasBitacora, unirEntradas } from "../../../../win95-calendario-diario-lib.mjs";

const H = { "cache-control": "private, max-age=60", vary: "Cookie, Authorization, X-Council-Token" };

export async function onRequestGet(context) {
  const { request, env } = context;
  const f = context.fetchImpl || fetch;
  if (autorizado(request, env) !== true && !(await verificaTokenFlota(request, env, f))) {   // token del Consejo o de flota (16-dic-2026)
    const s = await sesion(request, env, f, { escritura: false });
    if (!s.ok) return new Response(JSON.stringify({ ok: false, error: s.error === "sesion" ? "inicia sesión en admira.live o usa el token del Consejo" : s.error }), { status: s.status || 401, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
  }
  const store = kvCal(env);
  if (!store) return new Response(JSON.stringify({ ok: false, error: "sin almacén" }), { status: 503, headers: { "content-type": "application/json; charset=utf-8" } });
  const u = new URL(request.url);
  const ahora = context.ahora || Date.now();
  const n = Math.max(1, Math.min(14, parseInt(u.searchParams.get("dias") || "3", 10) || 3));
  const fechas = ultimosDias(ahora, n);
  const [rel, cam, enc, bit, bit30] = await Promise.all([
    estatico(context, "/releases.json"),
    estatico(context, "/calendario-cambios.json"),
    encargosMemo(f, ahora, { probar: !!context.fetchImpl, esperaMs: 3500 }).catch(() => null),
    leerBitacoraDias(store, fechas),
    leerBitacoraDias(store, ultimosDias(ahora, 30)),
  ]);
  const listaRel = Array.isArray(rel) ? rel : (rel && Array.isArray(rel.releases) ? rel.releases : []);
  const dias = fechas.map((fecha) => ({
    fecha,
    entradas: unirEntradas([...entradasPublicaciones(listaRel, fecha), ...entradasCambios(cam, fecha), ...entradasEncargos(enc ? enc.items : [], fecha), ...entradasBitacora(bit, fecha)]).sort((a, b) => b.ts - a.ts),
  }));
  const abiertos = pasosAbiertos(bit30);
  const markdown = contextoMarkdown({ dias, abiertos, ahora, n, base: u.origin });
  if (u.searchParams.get("formato") === "json") {
    return new Response(JSON.stringify({ ok: true, dias, abiertos, markdown }), { status: 200, headers: { ...H, "content-type": "application/json; charset=utf-8" } });
  }
  return new Response(markdown, { status: 200, headers: { ...H, "content-type": "text/markdown; charset=utf-8" } });
}
