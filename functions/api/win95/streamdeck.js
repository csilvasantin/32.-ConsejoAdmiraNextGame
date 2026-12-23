/**
 * /api/win95/streamdeck — Demo StreamDeck (Carlos t1288u, 2-dic-2026): telemetría en vivo del Stream Deck XL
 * físico (AdmiraNeXT01) para el panel de Win95 y su gemelo digital.
 *   GET            (sesión) → { ok, generado, rttMs, fisico } con el estado normalizado del puente del XL.
 *   GET ?cara=1    (sesión) → PNG real de la cara 8×4 (atlas del puente), sin tocar.
 * Solo LEE de admira.store (rutas públicas de solo lectura del gemelo) y NO manda nada al deck ni a los players.
 * Nada es público: sin sesión, 401. Sin IP, MAC, número de serie, usuario ni clave en la respuesta.
 */
import { json, sesion } from "../../_lanzadera.js";
import { contieneSecretoArq } from "../../../win95-arquitecto-lib.mjs";
import { ORIGEN_ESTADO, ORIGEN_CARA, normalizarFisico } from "../../../win95-streamdeck-lib.mjs";

const MAX_CARA = 2 * 1024 * 1024;
const PRIVADO = {
  "cache-control": "private, no-store",
  "x-content-type-options": "nosniff",
  "x-robots-tag": "noindex, nofollow",
};

export async function onRequestGet({ request, env, fetchImpl, ahora }) {
  const f = fetchImpl || fetch;
  const s = await sesion(request, env, f);
  if (!s.ok) return json({ ok: false, error: s.error }, s.status);
  const url = new URL(request.url);
  // #8378: admira.store pide identidad para leer el XL; este servidor (con sesión del consejero) firma con su clave.
  const lecturaSD = env && env.STREAMDECK_LECTURA_KEY ? { "X-Streamdeck-Lectura": env.STREAMDECK_LECTURA_KEY } : {};

  if (url.searchParams.get("cara")) {
    const cab = { accept: "image/png", "user-agent": "admira.live-win95-streamdeck", ...lecturaSD };
    const inm = request.headers.get("If-None-Match");
    if (inm) cab["If-None-Match"] = inm;
    let r = null;
    try { r = await f(ORIGEN_CARA, { headers: cab, signal: AbortSignal.timeout(8000) }); } catch (e) { r = null; }
    if (!r) return json({ ok: false, error: "nube_inalcanzable" }, 502);
    if (r.status === 304) return new Response(null, { status: 304, headers: PRIVADO });
    if (!r.ok) return json({ ok: false, error: "sin_cara" }, r.status === 404 ? 404 : 502);
    const buf = await r.arrayBuffer();
    if (!buf.byteLength || buf.byteLength > MAX_CARA) return json({ ok: false, error: "cara_invalida" }, 502);
    const h = { ...PRIVADO, "content-type": "image/png" };
    const et = r.headers.get("etag");
    if (et) h.etag = et;
    return new Response(buf, { status: 200, headers: h });
  }

  const t0 = Date.now();
  let raw = null;
  try {
    const r = await f(ORIGEN_ESTADO, { headers: { accept: "application/json", "user-agent": "admira.live-win95-streamdeck", ...lecturaSD }, signal: AbortSignal.timeout(8000) });
    if (r && r.ok) raw = await r.json();
  } catch (e) { raw = null; }
  const rttMs = Date.now() - t0;
  const t = ahora || Date.now();
  const fisico = normalizarFisico(raw, raw && raw.ahora ? raw.ahora : t, rttMs);
  const cuerpo = { ok: true, generado: t, rttMs, fisico };
  if (contieneSecretoArq(JSON.stringify(cuerpo))) return json({ ok: false, error: "respuesta retenida por precaución (posible secreto)" }, 200);
  return json(cuerpo);
}
