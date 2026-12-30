/**
 * /api/consejeros/estilo — Lectura de la guía de estilo viva de cada consejero.
 *
 * GET /api/consejeros/estilo?slug=john-lasseter  (o ?p= / ?tag=jlasseter)
 *   → devuelve la guía viva completa (o la semilla v1 si todavía no se ha entrenado).
 * GET /api/consejeros/estilo?resumen=1           (o sin parámetros)
 *   → devuelve el resumen de los 14 consejeros y la última ejecución del cron diario.
 *
 * Lectura pública (CORS *, sin datos privados ni secretos): permite que admira.tv
 * consulte la guía actualizada del consejero que firma cada idea de Admirito.
 */
import {
  CLAVE_KV_ESTILO_RESUMEN,
  CLAVE_KV_ESTILO_ULTIMA_RUN,
  IDENTIDADES_ENTRENABLES,
  claveKvEstilo,
  crearGuiaSemilla,
  normalizarGuia,
  resolverIdentidadConsejero,
  resumenDeGuia,
} from "../../../consejeros-estilo-lib.mjs";

const CORS = {
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "no-store",
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
  "X-Content-Type-Options": "nosniff",
};

function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: CORS });
}

function kv(env) {
  return env && (env.CHAT_KV || env.CONSEJEROS_KV || null);
}

async function leerJson(almacen, clave, defecto) {
  if (!almacen) return defecto;
  try {
    const raw = await almacen.get(clave);
    if (!raw) return defecto;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : defecto;
  } catch (_) {
    return defecto;
  }
}

export async function onRequestOptions() {
  return new Response(null, { status: 204, headers: CORS });
}

export async function onRequestGet({ request, env }) {
  const almacen = kv(env);
  const url = new URL(request.url);
  const slugParam = url.searchParams.get("slug") || url.searchParams.get("p") || "";
  const personaParam = url.searchParams.get("persona") || "";
  const tagParam = url.searchParams.get("tag") || url.searchParams.get("hashtag") || "";
  const soloResumen = url.searchParams.get("resumen") === "1" || (!slugParam && !personaParam && !tagParam);

  if (soloResumen) {
    const guardado = await leerJson(almacen, CLAVE_KV_ESTILO_RESUMEN, {});
    const ultimaEjecucion = await leerJson(almacen, CLAVE_KV_ESTILO_ULTIMA_RUN, null);
    const resumen = {};
    for (const id of IDENTIDADES_ENTRENABLES) {
      if (guardado && guardado[id.slug]) {
        resumen[id.slug] = guardado[id.slug];
      } else {
        resumen[id.slug] = resumenDeGuia(crearGuiaSemilla(id.slug));
      }
    }
    return json({ ok: true, resumen, ultimaEjecucion });
  }

  const identidad = resolverIdentidadConsejero(slugParam || tagParam || personaParam);
  if (!identidad) {
    return json({ ok: false, error: "consejero no reconocido" }, 400);
  }

  const raw = await leerJson(almacen, claveKvEstilo(identidad.slug), null);
  const guia = raw ? normalizarGuia(raw, identidad.slug) : crearGuiaSemilla(identidad.slug);
  return json({ ok: true, consejero: identidad, guia });
}
