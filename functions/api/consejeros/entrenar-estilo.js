/**
 * POST /api/consejeros/entrenar-estilo — Entrenamiento diario (cron) y manual de la guía de estilo viva.
 *
 * Protegido: requiere Bearer ESTILO_CRON_SECRET, Bearer FLEET_TOKEN / COUNCIL_MACHINE_TOKEN,
 * cookie válida de la puerta (__Host-admira_puerta) o sesión Google autorizada.
 *
 * Para cada consejero seleccionado:
 *  1. Lee sus entrenos recientes en CHAT_KV (consejeros:entrenos:v1:<slug>).
 *  2. Lee las valoraciones 👍/👎 de Carlos en admira.tv (/api/admirito-eink/ratings?slug=<slug>).
 *  3. Pide a Grok (xAI /v1/responses con env.XAI_API_KEY) destilar 1–3 lecciones concretas
 *     y refinar la guía (con respaldo determinista si Grok no está disponible).
 *  4. Guarda la guía en CHAT_KV (consejeros:estilo:v1:<slug>) y actualiza el resumen.
 */
import { verificar, leerCookie } from "../../_puerta.js";
import { emailGoogle } from "../../../chat-hilo-lib.mjs";
import { claveKvConsejero } from "../../../consejeros-entrenos-lib.mjs";
import {
  CLAVE_KV_ESTILO_RESUMEN,
  CLAVE_KV_ESTILO_ULTIMA_RUN,
  ESQUEMA_ACTUALIZACION_ESTILO,
  IDENTIDADES_ENTRENABLES,
  aplicarActualizacionEstilo,
  claveKvEstilo,
  construirPromptEntrenamientoEstilo,
  crearGuiaSemilla,
  destilarEstiloDeterminista,
  normalizarGuia,
  resolverIdentidadConsejero,
  resumenDeGuia,
} from "../../../consejeros-estilo-lib.mjs";

const RATINGS_API_DEFAULT = "https://admira.tv/api/admirito-eink/ratings";

const HEADERS = {
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "no-store, private",
  "X-Content-Type-Options": "nosniff",
};

function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: HEADERS });
}

function kv(env) {
  return env && (env.CHAT_KV || env.CONSEJEROS_KV || null);
}

function ctEq(a, b) {
  const s1 = String(a || "");
  const s2 = String(b || "");
  if (!s1 || s1.length !== s2.length) return false;
  let diff = 0;
  for (let i = 0; i < s1.length; i++) diff |= s1.charCodeAt(i) ^ s2.charCodeAt(i);
  return diff === 0;
}

function tokenValido(request, env) {
  const auth = request.headers.get("Authorization") || "";
  const m = auth.match(/^Bearer\s+(.+)$/i);
  if (!m) return false;
  const tok = m[1].trim();
  if (!tok) return false;
  const candidatos = [
    env && env.ESTILO_CRON_SECRET,
    env && env.FLEET_TOKEN,
    env && env.COUNCIL_MACHINE_TOKEN,
  ].filter(Boolean);
  return candidatos.some((c) => ctEq(tok, c));
}

async function autorizado(request, env, fetchImpl) {
  if (tokenValido(request, env)) return true;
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

function filtrarPorVentana(lista, desdeMs) {
  if (!Array.isArray(lista)) return [];
  return lista.filter((item) => {
    const t = Date.parse(item && (item.at || item.ts || item.fecha || ""));
    return Number.isFinite(t) && t >= desdeMs;
  });
}

async function leerValoracionesAdmirito(slug, env, fetchImpl) {
  const base = (env && env.ADMIRITO_RATINGS_URL) || RATINGS_API_DEFAULT;
  try {
    const url = base + "?slug=" + encodeURIComponent(slug) + "&limit=20";
    const r = await fetchImpl(url, {
      headers: { accept: "application/json", "user-agent": "admira-live-estilo-trainer" },
      signal: AbortSignal.timeout(4500),
    });
    if (!r.ok) return [];
    const d = await r.json();
    return d && d.ok && Array.isArray(d.ratings) ? d.ratings : [];
  } catch (_) {
    return [];
  }
}

function extraerTextoGrok(payload) {
  const fromResponses = payload?.output
    ?.find((item) => item?.type === "message")
    ?.content?.find((item) => item?.type === "output_text")?.text;
  if (fromResponses) return fromResponses;
  return payload?.choices?.[0]?.message?.content || "";
}

async function destilarConGrok(env, guiaActual, entrenos, valoraciones, fetchImpl) {
  const apiKey = env && env.XAI_API_KEY;
  if (!apiKey) return null;
  const { system, user } = construirPromptEntrenamientoEstilo(guiaActual, entrenos, valoraciones);
  const models = [
    (env && env.XAI_STYLE_MODEL) || "grok-4-1-fast-non-reasoning",
    "grok-3-mini",
  ];
  for (const model of models) {
    try {
      const res = await fetchImpl("https://api.x.ai/v1/responses", {
        method: "POST",
        signal: AbortSignal.timeout(12000),
        headers: {
          "content-type": "application/json",
          authorization: "Bearer " + apiKey,
        },
        body: JSON.stringify({
          model,
          store: false,
          temperature: 0.65,
          input: [
            { role: "system", content: [{ type: "input_text", text: system }] },
            { role: "user", content: [{ type: "input_text", text: user }] },
          ],
          text: {
            format: {
              type: "json_schema",
              name: "consejero_estilo_actualizacion",
              strict: true,
              schema: ESQUEMA_ACTUALIZACION_ESTILO,
            },
          },
        }),
      });
      if (!res.ok) continue;
      const data = await res.json();
      const raw = extraerTextoGrok(data);
      if (!raw) continue;
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.lecciones) && parsed.lecciones.length) {
        return { propuesta: parsed, motor: "grok:" + model };
      }
    } catch (_) {
      // probar siguiente modelo
    }
  }
  return null;
}

export async function onRequestPost({ request, env, fetchImpl = fetch }) {
  if (!(await autorizado(request, env, fetchImpl))) {
    return json({ ok: false, error: "sesion" }, 401);
  }
  const origen = request.headers.get("Origin");
  if (origen && origen !== new URL(request.url).origin) {
    return json({ ok: false, error: "origen" }, 403);
  }

  const almacen = kv(env);
  if (!almacen) return json({ ok: false, error: "sin almacenamiento" }, 503);

  let body = {};
  try {
    const text = await request.text();
    if (text && text.trim()) body = JSON.parse(text);
  } catch (_) {
    return json({ ok: false, error: "json invalido" }, 400);
  }

  const todos = Boolean(body.todos);
  const forzar = Boolean(body.forzar);
  const dias = Math.max(1, Math.min(30, Number(body.dias) || 2));
  const fuenteBase = typeof body.fuente === "string" && body.fuente.trim() ? body.fuente.trim().slice(0, 32) : "";

  let objetivos = [];
  if (todos) {
    objetivos = [...IDENTIDADES_ENTRENABLES];
  } else {
    const id = resolverIdentidadConsejero(body.slug || body.p || body.tag || body.persona);
    if (!id) return json({ ok: false, error: "consejero no reconocido" }, 400);
    objetivos = [id];
  }

  const ahoraMs = Date.now();
  const ahoraIso = new Date(ahoraMs).toISOString();
  const ventanaMs = ahoraMs - dias * 24 * 60 * 60 * 1000;

  const resumen = await leerJson(almacen, CLAVE_KV_ESTILO_RESUMEN, {});
  const resultados = [];
  let actualizados = 0;

  for (const id of objetivos) {
    const rawGuia = await leerJson(almacen, claveKvEstilo(id.slug), null);
    const guiaActual = rawGuia ? normalizarGuia(rawGuia, id.slug) : crearGuiaSemilla(id.slug, ahoraIso);

    const entrenosTodos = await leerJson(almacen, claveKvConsejero(id.slug), []);
    const entrenosRecientes = filtrarPorVentana(entrenosTodos, ventanaMs);
    const valsTodas = await leerValoracionesAdmirito(id.slug, env, fetchImpl);
    const valsRecientes = filtrarPorVentana(valsTodas, ventanaMs);

    const desdeUltimaGuiaMs = Date.parse(guiaActual.actualizadoEn || "") || 0;
    const hayNovedades =
      filtrarPorVentana(entrenosRecientes, desdeUltimaGuiaMs).length > 0 ||
      filtrarPorVentana(valsRecientes, desdeUltimaGuiaMs).length > 0;

    if (!forzar && !hayNovedades) {
      resultados.push({
        slug: id.slug,
        persona: id.persona,
        actualizado: false,
        motivo: "sin_novedades",
        version: guiaActual.version,
      });
      continue;
    }

    const entrenosParaPrompt = entrenosRecientes.length
      ? entrenosRecientes
      : (Array.isArray(entrenosTodos) ? entrenosTodos.slice(0, 5) : []);
    const valsParaPrompt = valsRecientes.length ? valsRecientes : valsTodas.slice(0, 8);

    const resGrok = await destilarConGrok(env, guiaActual, entrenosParaPrompt, valsParaPrompt, fetchImpl);
    const propuesta = resGrok
      ? resGrok.propuesta
      : destilarEstiloDeterminista(guiaActual, entrenosParaPrompt, valsParaPrompt);
    const motor = resGrok ? resGrok.motor : "determinista";

    const fuente =
      fuenteBase ||
      (entrenosParaPrompt.length && valsParaPrompt.length
        ? "entreno+valoracion"
        : valsParaPrompt.length
          ? "valoracion"
          : entrenosParaPrompt.length
            ? "entreno"
            : "manual");

    const nuevaGuia = aplicarActualizacionEstilo(guiaActual, propuesta, {
      fecha: ahoraIso,
      fuente,
      entrenosUsados: entrenosParaPrompt.length,
      valoracionesUsadas: valsParaPrompt.length,
    });

    await almacen.put(claveKvEstilo(id.slug), JSON.stringify(nuevaGuia));
    resumen[id.slug] = resumenDeGuia(nuevaGuia);
    actualizados++;

    resultados.push({
      slug: id.slug,
      persona: id.persona,
      actualizado: true,
      version: nuevaGuia.version,
      motor,
      fuente,
      entrenosUsados: entrenosParaPrompt.length,
      valoracionesUsadas: valsParaPrompt.length,
      lecciones: nuevaGuia.leccionesRecientes.slice(0, 3),
    });
  }

  await almacen.put(CLAVE_KV_ESTILO_RESUMEN, JSON.stringify(resumen));
  const runInfo = {
    fecha: ahoraIso,
    fuente: fuenteBase || (todos ? "cron_diario" : "manual"),
    procesados: objetivos.length,
    actualizados,
  };
  await almacen.put(CLAVE_KV_ESTILO_ULTIMA_RUN, JSON.stringify(runInfo));

  return json({
    ok: true,
    ...runInfo,
    resultados,
    ...(objetivos.length === 1 && resultados[0]?.actualizado
      ? { guia: await leerJson(almacen, claveKvEstilo(objetivos[0].slug), null) }
      : {}),
  });
}
