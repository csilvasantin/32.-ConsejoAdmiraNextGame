/**
 * GET /api/win95/omarchy — Omarchy real por streaming (Carlos, 15-dic-2026).
 *
 * Omarchy de verdad corre en una VM del AdmiraNeXT03 y enseña su escritorio por VNC (wayvnc → websockify →
 * túnel de Cloudflare). Nadie llega al túnel directamente: lo protege Cloudflare Access con un token de servicio
 * que solo conoce esta función. Aquí se decide quién entra y cómo:
 *
 *   · Sesión de la puerta (o Google de consejero)  → «control»: ve y maneja el escritorio.
 *   · Pase de invitado                              → «ver»: solo mira. Apagado salvo OMARCHY_INVITADOS=1.
 *   · Kiosco, cookie de dispositivo o nadie         → 401.
 *
 *   GET normal              → { ok, configurado, modo } (la ventana de Win95 lo usa para pintarse).
 *   GET con Upgrade         → WebSocket (RFB) hacia el túnel: <origen>/control o <origen>/ver.
 *
 * Variables (Cloudflare Pages): OMARCHY_ORIGEN (https://…, el nombre público del túnel), OMARCHY_ACCESS_ID y
 * OMARCHY_ACCESS_SECRET (token de servicio de Access), OMARCHY_INVITADOS (opcional, «1»).
 * Sin las tres primeras responde «sin configurar» y no abre nada. Nunca devuelve el origen ni el token.
 * Montaje de la máquina: docs/OMARCHY-STREAMING.md.
 */
import { verificar, leerCookie } from "../../_puerta.js";
import { emailGoogle } from "../../../chat-hilo-lib.mjs";

const PRIVADO = {
  "cache-control": "private, no-store",
  "x-content-type-options": "nosniff",
  "x-robots-tag": "noindex, nofollow",
  "referrer-policy": "no-referrer",
};
const json = (obj, status = 200) => new Response(JSON.stringify(obj), {
  status, headers: { "content-type": "application/json; charset=utf-8", ...PRIVADO },
});

/** Origen del túnel saneado (solo https, sin ruta, sin credenciales) o null. */
export function origenDe(env) {
  const v = String((env && env.OMARCHY_ORIGEN) || "").trim();
  if (!v) return null;
  let u;
  try { u = new URL(v); } catch (_) { return null; }
  if (u.protocol !== "https:" || u.username || u.password || !u.hostname.includes(".")) return null;
  return "https://" + u.host;
}

export function configurado(env) {
  return !!(origenDe(env) && String((env && env.OMARCHY_ACCESS_ID) || "").length >= 8 && String((env && env.OMARCHY_ACCESS_SECRET) || "").length >= 16);
}

/** «control», «ver» o null según la sesión de quien pide. */
export async function modoDe(request, env, fetchImpl) {
  const secreto = env && env.PUERTA_FIRMA;
  const cookie = leerCookie(request);
  const d0 = await verificar(secreto, cookie);
  if (d0 && (d0.t === "persona" || d0.t === "agente")) return "control";   // un kiosco tiene sesión, pero no maneja un escritorio
  let google = null;
  try { google = await emailGoogle(request, env, fetchImpl || fetch); } catch (_) { google = null; }
  if (google) return "control";
  if (String((env && env.OMARCHY_INVITADOS) || "") === "1") {
    const d = await verificar(secreto, cookie, undefined, { invitado: true });
    if (d && d.t === "invitado") return "ver";
  }
  return null;
}

/** Un WebSocket solo se acepta desde una página de este mismo sitio (contra el secuestro entre sitios). */
export function origenPermitido(request) {
  const o = request.headers.get("origin");
  if (!o) return false;
  try { return new URL(o).host === new URL(request.url).host; } catch (_) { return false; }
}

export function esWebSocket(request) {
  return String(request.headers.get("upgrade") || "").toLowerCase() === "websocket";
}

/** Petición hacia el túnel: mismas cabeceras de WebSocket, sin cookies ni credenciales del visitante, con el token de Access. */
export function peticionTunel(request, env, modo) {
  const h = new Headers();
  for (const n of ["upgrade", "connection", "sec-websocket-key", "sec-websocket-version", "sec-websocket-protocol", "sec-websocket-extensions"]) {
    const v = request.headers.get(n);
    if (v) h.set(n, v);
  }
  h.set("CF-Access-Client-Id", String(env.OMARCHY_ACCESS_ID));
  h.set("CF-Access-Client-Secret", String(env.OMARCHY_ACCESS_SECRET));
  return new Request(origenDe(env) + (modo === "control" ? "/control" : "/ver"), { method: "GET", headers: h });
}

export async function onRequestGet(context) {
  const { request, env } = context;
  const fetchImpl = context.fetchImpl || fetch;
  const modo = await modoDe(request, env, fetchImpl);
  if (!esWebSocket(request)) {
    if (!modo) return json({ ok: false, error: "sin sesión" }, 401);
    return json({ ok: true, configurado: configurado(env), modo });
  }
  if (!modo) return json({ ok: false, error: "sin sesión" }, 401);
  if (!origenPermitido(request)) return json({ ok: false, error: "origen no permitido" }, 403);
  if (!configurado(env)) return json({ ok: false, error: "sin configurar" }, 503);
  let res;
  try { res = await fetchImpl(peticionTunel(request, env, modo)); }
  catch (_) { return json({ ok: false, error: "el equipo no responde" }, 502); }
  if (res.status !== 101) return json({ ok: false, error: "el equipo no responde", estado: res.status }, 502);
  return res;
}

export async function onRequest(context) {
  if (context.request.method === "GET") return onRequestGet(context);
  return json({ ok: false, error: "método no permitido" }, 405);
}
