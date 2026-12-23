/**
 * /api/consejeros/entrenos — Historial persistente de entrenos lanzados desde
 * Demo Ventiladores › Entreno, sincronizado con las fichas de los consejeros.
 *
 *   GET  /api/consejeros/entrenos?slug=john-lasseter  (o ?persona=… o ?tag=jlasseter)
 *        → { ok: true, consejero: { slug, persona, hashtag }, total, ultimoEn, entrenos: [...] }
 *   GET  /api/consejeros/entrenos?resumen=1           (o sin slug)
 *        → { ok: true, resumen: { [slug]: { total, ultimoEn, ultimoResumen, ... } } }
 *   POST /api/consejeros/entrenos
 *        → valida y guarda el entreno en CHAT_KV, actualiza el índice resumen
 *        → { ok: true, duplicado, entreno, total }
 */
import { verificar, leerCookie } from "../../_puerta.js";
import { emailGoogle } from "../../../chat-hilo-lib.mjs";
import { kv } from "../../../chat-hilo-http.mjs";
import {
  CLAVE_KV_RESUMEN,
  claveKvConsejero,
  resolverIdentidadConsejero,
  normalizarEntreno,
  agregarEntreno,
  resumenDeLista,
} from "../../../consejeros-entrenos-lib.mjs";

const CAB = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "private, no-store",
  "x-content-type-options": "nosniff",
  "x-robots-tag": "noindex, nofollow",
};

const json = (d, status = 200, extra = {}) =>
  new Response(JSON.stringify(d), { status, headers: { ...CAB, ...extra } });

function tokenFlotaValido(request, env) {
  const esperado = env && (env.FLEET_TOKEN || env.COUNCIL_MACHINE_TOKEN);
  if (!esperado) return false;
  const auth = request.headers.get("Authorization") || "";
  const m = auth.match(/^Bearer\s+(.+)$/i);
  return !!(m && m[1] === esperado);
}

async function autorizado(request, env, fetchImpl) {
  if (tokenFlotaValido(request, env)) return true;
  if (await verificar(env && env.PUERTA_FIRMA, leerCookie(request))) return true;
  return !!(await emailGoogle(request, env, fetchImpl || fetch));
}

async function leerJson(almacen, clave, defecto) {
  try {
    const raw = await almacen.get(clave);
    if (!raw) return defecto;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : defecto;
  } catch (_) {
    return defecto;
  }
}

export async function onRequestGet({ request, env, fetchImpl }) {
  if (!(await autorizado(request, env, fetchImpl))) {
    return json({ ok: false, error: "sesion" }, 401);
  }
  const almacen = kv(env);
  if (!almacen) return json({ ok: false, error: "sin almacenamiento" }, 503);

  const url = new URL(request.url);
  const slugParam = url.searchParams.get("slug") || url.searchParams.get("p") || "";
  const personaParam = url.searchParams.get("persona") || "";
  const tagParam = url.searchParams.get("tag") || url.searchParams.get("hashtag") || "";
  const soloResumen = url.searchParams.get("resumen") === "1" || (!slugParam && !personaParam && !tagParam);

  if (soloResumen) {
    const resumen = await leerJson(almacen, CLAVE_KV_RESUMEN, {});
    return json({ ok: true, resumen });
  }

  const identidad = resolverIdentidadConsejero(slugParam || tagParam || personaParam);
  if (!identidad) {
    return json({ ok: false, error: "consejero no reconocido" }, 400);
  }

  const lista = await leerJson(almacen, claveKvConsejero(identidad.slug), []);
  const entrenos = Array.isArray(lista) ? lista : [];
  return json({
    ok: true,
    consejero: identidad,
    total: entrenos.length,
    ultimoEn: entrenos[0] ? entrenos[0].at : null,
    entrenos,
  });
}

export async function onRequestPost({ request, env, fetchImpl }) {
  if (!(await autorizado(request, env, fetchImpl))) {
    return json({ ok: false, error: "sesion" }, 401);
  }
  const origen = request.headers.get("Origin");
  if (origen && origen !== new URL(request.url).origin) {
    return json({ ok: false, error: "origen" }, 403);
  }
  const almacen = kv(env);
  if (!almacen) return json({ ok: false, error: "sin almacenamiento" }, 503);

  let body;
  try {
    body = await request.json();
  } catch (_) {
    return json({ ok: false, error: "json invalido" }, 400);
  }

  const nuevo = normalizarEntreno(body);
  if (!nuevo) {
    return json({ ok: false, error: "consejero no reconocido" }, 400);
  }

  const clave = claveKvConsejero(nuevo.slug);
  const actual = await leerJson(almacen, clave, []);
  const { lista, duplicado, item } = agregarEntreno(actual, nuevo);

  if (!duplicado) {
    await almacen.put(clave, JSON.stringify(lista));
    const resumen = await leerJson(almacen, CLAVE_KV_RESUMEN, {});
    resumen[nuevo.slug] = resumenDeLista(lista);
    await almacen.put(CLAVE_KV_RESUMEN, JSON.stringify(resumen));
  }

  return json(
    {
      ok: true,
      duplicado,
      entreno: item,
      total: lista.length,
    },
    duplicado ? 200 : 201
  );
}
