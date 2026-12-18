/**
 * /api/consejo/tts — voces Grok (xAI TTS) de los consejeros.
 * POST { persona, text, lang? } o GET ?persona=&text=
 * Devuelve audio/mpeg. Cacha por voz+texto. La clave XAI_API_KEY es un secreto
 * de Pages; nunca se envía al cliente. Si falta o falla, 503 y el cliente
 * cae a la síntesis del navegador sin bloquear la escena.
 *
 * Modo de voz (12-dic-2026, «Voz: Real / Robot»): el cliente manda modo:"real" (por defecto) o "robot".
 *   · real  → si el consejero tiene un clon ACTIVO con consentimiento en consejeros-voces-reales.mjs, se usa;
 *             si no hay clon, o xAI lo rechaza, se reintenta con su voz de serie de Grok (VOCES_GROK).
 *   · robot → la voz es la del navegador y no se llama a xAI (409).
 * Cabecera x-admira-voz: real-clon | real-serie | real-serie-fallback (el clon falló y habló la de serie).
 * La caché se firma con el voice_id realmente usado, así que clon y serie nunca se mezclan.
 *
 * Clones «mac» (12-dic-2026): la voz se genera en el Mac Studio (servidor AdmiraVoces, Chatterbox) a través de
 * Cloudflare Tunnel. Secretos de Pages: ADMIRA_VOZ_MAC_URL (https://voz.admira.live) y ADMIRA_VOZ_MAC_SECRET (cabecera
 * X-Admira-Voz-Secret). Español e inglés, hasta MAC_MAX_CHARS. Si el Mac no responde en MAC_TIMEOUT_MS, habla la voz de
 * serie (real-serie-fallback); el Mac termina igualmente y guarda el audio en su caché, así que la siguiente vez ya
 * sale el clon. Cabecera x-admira-voz: real-clon-mac.
 *
 * Idioma (12-dic-2026, ajuste admira_idioma_consejeros 'es'|'en' del cliente): el cliente manda lang «es-ES» o «en-US».
 *   · xAI: language «en» para inglés y «es-ES» para castellano (códigos BCP-47 de docs.x.ai; «es» a secas no existe).
 *   · Mac: lang «en» | «es» a Chatterbox Multilingual con la MISMA referencia de Carlos (el acento en inglés puede
 *     arrastrar algo del español). El inglés también va por el Mac; si falla, voz de serie de Grok en inglés.
 *   · La caché (Pages y Mac) lleva el idioma en la firma: es/en nunca se mezclan. Cabecera x-admira-lang: es | en.
 */
import { resolver, limpiarTexto, TTS_URL, TTS_LANG } from "../../../consejeros-voces-grok.mjs";
import { resolverReal } from "../../../consejeros-voces-reales.mjs";

const METODOS = "GET, POST, OPTIONS";
export const MAC_TIMEOUT_MS = 14000;      // referencia (~40 caracteres); el real crece con el texto
export const MAC_TIMEOUT_MAX_MS = 22000;  // tope: el cliente espera hasta 26 s a Carlos (consejeros-voces.js)
export const MAC_MAX_CHARS = 400;
/** El Mac genera a ~2,5× tiempo real: ~7 s fijos + ~200 ms por carácter (con el Mac cargado, 63 caracteres llegaron a tardar 17 s), con tope. */
export function macTimeoutMs(texto) {
  return Math.min(MAC_TIMEOUT_MAX_MS, 7000 + 200 * String(texto || "").length);
}

function cors(origin) {
  const o = origin || "*";
  return {
    "access-control-allow-origin": o,
    "access-control-allow-methods": METODOS,
    "access-control-allow-headers": "content-type",
    "vary": "Origin",
  };
}

function json(body, status, origin) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...cors(origin) },
  });
}

async function hashKey(s) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function leerPedido(request) {
  const url = new URL(request.url);
  if (request.method === "GET") {
    return {
      persona: url.searchParams.get("persona") || url.searchParams.get("quien") || "",
      text: url.searchParams.get("text") || url.searchParams.get("texto") || "",
      lang: url.searchParams.get("lang") || TTS_LANG,
      modo: url.searchParams.get("modo") || "real",
    };
  }
  const body = await request.json();
  return {
    persona: (body && (body.persona || body.quien)) || "",
    text: (body && (body.text || body.texto)) || "",
    lang: (body && body.lang) || TTS_LANG,
    modo: (body && body.modo) || "real",
  };
}

export function onRequestOptions({ request }) {
  return new Response(null, { status: 204, headers: cors(request.headers.get("Origin") || "*") });
}

export async function onRequestGet(ctx) {
  return sintetizar(ctx);
}

export async function onRequestPost(ctx) {
  return sintetizar(ctx);
}

export async function sintetizar({ request, env, waitUntil }, mapaReales) {
  const origin = request.headers.get("Origin") || "*";
  let pedido;
  try {
    pedido = await leerPedido(request);
  } catch (e) {
    return json({ ok: false, error: "JSON inválido" }, 400, origin);
  }
  const voz = resolver(pedido.persona);
  const texto = limpiarTexto(pedido.text);
  if (!voz) return json({ ok: false, error: "persona desconocida" }, 400, origin);
  if (!texto) return json({ ok: false, error: "texto vacío" }, 400, origin);
  const modo = String(pedido.modo || "real").toLowerCase() === "robot" ? "robot" : "real";
  if (modo === "robot") return json({ ok: false, error: "modo robot: la voz es la del navegador" }, 409, origin);
  const key = env && env.XAI_API_KEY;
  const macUrl = env && env.ADMIRA_VOZ_MAC_URL ? String(env.ADMIRA_VOZ_MAC_URL).replace(/\/+$/, "") : "";
  const macSecret = env && env.ADMIRA_VOZ_MAC_SECRET ? String(env.ADMIRA_VOZ_MAC_SECRET) : "";

  // xAI TTS acepta «en» (no «en-US»): normalizamos para que la voz salga en inglés de verdad (Carlos 19-11, t112u).
  // Castellano: «es-ES» (o «es-MX» si lo piden); «es» a secas no está en la lista de xAI.
  let lang = String(pedido.lang || TTS_LANG).trim().replace("_", "-") || TTS_LANG;
  if (/^en(-|$)/i.test(lang)) lang = "en";
  else if (/^es-mx$/i.test(lang)) lang = "es-MX";
  else if (/^es(-|$)/i.test(lang)) lang = "es-ES";
  // Catalán (Carlos 18-dic-2026 11:20, t553u: «en catalan no suena»): xAI /v1/tts acepta language «auto» (detección
  // automática, que cubre idiomas como el catalán). Se pide «auto» con la voz Grok del consejero; el clon Chatterbox del Mac
  // no se usa en catalán. La caché y la cabecera siguen distinguiendo «ca» de es/en.
  const catalan = /^ca(-|$)/i.test(lang);
  if (catalan) lang = "auto";
  const idioma = catalan ? "ca" : lang === "en" ? "en" : "es";   // lo que entiende el Mac (y la cabecera x-admira-lang)

  // Candidatas por orden: clon activo (si lo hay) y la voz de serie. Los clones van a velocidad 1 (la velocidad de
  // serie está afinada para las voces de serie).
  const real = resolverReal(voz.slug, mapaReales);
  const candidatas = [];
  if (real && real.tipo === "mac") {
    if (!catalan && macUrl && macSecret && (idioma === "en" || /^es(-|$)/i.test(lang)) && texto.length <= MAC_MAX_CHARS) {
      candidatas.push({ voice_id: "mac:" + real.voz, voz: real.voz, origen: "clon-mac" });
    }
  } else if (real && key) candidatas.push({ voice_id: real.voice_id, speed: 1, origen: "clon" });
  if (key) candidatas.push({ voice_id: voz.voice_id, speed: voz.speed, origen: "serie" });
  if (!candidatas.length) return json({ ok: false, error: "tts no configurado" }, 503, origin);

  const cache = typeof caches !== "undefined" ? caches.default : null;
  let fallo = 0;
  for (let n = 0; n < candidatas.length; n++) {
    const c = candidatas[n];
    const esMac = c.origen === "clon-mac";
    // El idioma va en la firma (lang: «en» | «es-ES» | «es-MX»): es/en nunca comparten caché; las firmas en castellano no cambian.
    const langFirma = catalan ? "ca" : lang;   // catalán: firma propia «ca» (nunca coincide con es/en)
    const firma = await hashKey((esMac ? [c.voice_id, langFirma, texto] : [c.voice_id, c.speed, langFirma, texto]).join("|"));
    const cacheUrl = new Request("https://tts.admira.live/" + (esMac ? "mac/v1/" : "grok/v1/") + firma);
    try {
      if (cache) {
        const hit = await cache.match(cacheUrl);
        if (hit) {
          const h = withCors(hit, origin, true);
          // La misma voz de serie puede venir cacheada de antes: la etiqueta dice lo que pasa AHORA.
          h.headers.set("x-admira-lang", idioma);
          if (c.origen === "serie") h.headers.set("x-admira-voz", real ? "real-serie-fallback" : "real-serie");
          return h;
        }
      }
    } catch (e) {}

    const r = esMac
      ? await fetch(macUrl + "/tts", {
        method: "POST",
        headers: { "content-type": "application/json", "x-admira-voz-secret": macSecret },
        body: JSON.stringify({ text: texto, voz: c.voz, lang: idioma }),
        signal: AbortSignal.timeout(macTimeoutMs(texto)),
      }).catch((e) => e)
      : await fetch(TTS_URL, {
      method: "POST",
      headers: {
        authorization: "Bearer " + key,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        text: texto,
        voice_id: c.voice_id,
        language: lang,
        speed: c.speed,
        text_normalization: true,
      }),
      signal: AbortSignal.timeout(20000),
    }).catch((e) => e);

    if (!r || r instanceof Error || !r.ok) {
      fallo = r && !(r instanceof Error) ? r.status : 502;
      continue;   // el clon falló: se prueba con la voz de serie
    }
    const buf = await r.arrayBuffer();
    if (!buf || buf.byteLength < 200) { fallo = 502; continue; }
    const ctype = (r.headers.get("content-type") || "").includes("audio")
      ? r.headers.get("content-type")
      : "audio/mpeg";
    const etiqueta = esMac ? "real-clon-mac" : c.origen === "clon" ? "real-clon" : (real ? "real-serie-fallback" : "real-serie");
    const resp = new Response(buf, {
      status: 200,
      headers: {
        "content-type": ctype,
        "cache-control": "public, max-age=86400",
        "x-admira-voice": c.voice_id,
        "x-admira-voz": etiqueta,
        "x-admira-persona": voz.slug,
        "x-admira-lang": idioma,
        ...cors(origin),
      },
    });
    try {
      if (cache && waitUntil) waitUntil(cache.put(cacheUrl, resp.clone()));
      else if (cache) await cache.put(cacheUrl, resp.clone());
    } catch (e) {}
    return resp;
  }
  return json({ ok: false, error: "tts no disponible" }, fallo >= 400 && fallo < 600 ? fallo : 502, origin);
}

function withCors(resp, origin, cached) {
  const h = new Headers(resp.headers);
  Object.entries(cors(origin)).forEach(([k, v]) => h.set(k, v));
  if (cached) h.set("x-admira-tts-cache", "hit");
  return new Response(resp.body, { status: resp.status, headers: h });
}
