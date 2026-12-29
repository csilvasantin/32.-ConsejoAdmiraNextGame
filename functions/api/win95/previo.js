/**
 * /api/win95/previo — previo EN VIVO de cada pantalla en su tecla del Stream Deck (Carlos t1319u, 11-dic-2026).
 *   POST (cookie de DISPOSITIVO del AdmiraNeXT0N) { pantalla, estado, at, imagenB64?, w, h, titulo } → guarda SOLO
 *        el último fotograma de SU pantalla (el 01 también el 01V) en el Worker «supercomputer» (memoria, sin historial).
 *   GET  (sesión de persona o Google, o cookie de dispositivo vigente de un AdmiraNeXT01–05)            → { ok, ahora, pantallas: { "01": {...} } }
 *   GET  ?p=01|02|03|04|05|01V|05V                                                  → JPEG del último fotograma (no-store)
 * Nada es público: sin sesión, 401. El secreto hacia el Worker (SUPERCOMPUTER_PREVIO_KEY) nunca sale del servidor.
 * Lógica pura y pruebas: win95-streamdeck-previo-lib.mjs / win95-streamdeck-previo.test.mjs.
 */
import { json, sesion, mismoOrigen } from "../../_lanzadera.js";
import { NUBE, PANTALLAS, MAX_CUERPO, validarEnvio, puedeLeer, limpiarEstado } from "../../../win95-streamdeck-previo-lib.mjs";

const PRIVADO = { "cache-control": "private, no-store", "x-content-type-options": "nosniff", "x-robots-tag": "noindex, nofollow" };
const nube = (env) => String((env && env.SUPERCOMPUTER_API) || NUBE).replace(/\/$/, "");

export async function onRequestGet({ request, env, fetchImpl }) {
  const f = fetchImpl || fetch;
  const s = await sesion(request, env, f, { dispositivo: true });
  if (!s.ok) return json({ ok: false, error: s.error }, s.status);
  if (!puedeLeer(s)) return json({ ok: false, error: "sin permiso" }, 403);
  const clave = env && env.SUPERCOMPUTER_PREVIO_KEY;
  if (!clave) return json({ ok: false, error: "previo sin configurar" }, 503);
  const p = new URL(request.url).searchParams.get("p");
  if (p != null) {
    if (!PANTALLAS.includes(p)) return json({ ok: false, error: "pantalla" }, 400);
    const h = { "x-previo-key": clave };
    const inm = request.headers.get("If-None-Match"); if (inm) h["if-none-match"] = inm;
    let r = null;
    try { r = await f(nube(env) + "/streamdeck/previo/" + p, { headers: h, signal: AbortSignal.timeout(6000) }); } catch (e) { r = null; }
    if (!r) return json({ ok: false, error: "nube_inalcanzable" }, 502);
    if (r.status === 304) return new Response(null, { status: 304, headers: PRIVADO });
    if (r.status === 404) return json({ ok: false, error: "sin_imagen" }, 404);
    if (!r.ok) return json({ ok: false, error: "nube" }, 502);
    const tipo = String(r.headers.get("content-type") || "");
    if (!/^image\/(jpeg|webp)$/.test(tipo)) return json({ ok: false, error: "tipo" }, 502);
    const out = { ...PRIVADO, "content-type": tipo };
    for (const k of ["etag", "x-recibido"]) if (r.headers.get(k)) out[k] = r.headers.get(k);
    return new Response(await r.arrayBuffer(), { status: 200, headers: out });
  }
  let d = null;
  try {
    const r = await f(nube(env) + "/streamdeck/previos", { headers: { "x-previo-key": clave }, signal: AbortSignal.timeout(6000) });
    if (r && r.ok) d = await r.json();
  } catch (e) { d = null; }
  if (!d || !d.ok) return json({ ok: false, error: "nube_inalcanzable" }, 502);
  return json(limpiarEstado(d));
}

export async function onRequestPost({ request, env, fetchImpl }) {
  const f = fetchImpl || fetch;
  if (!mismoOrigen(request)) return json({ ok: false, error: "origen" }, 403);
  const s = await sesion(request, env, f, { dispositivo: true });
  if (!s.ok) return json({ ok: false, error: s.error }, s.status);
  if (s.tipo !== "dispositivo") return json({ ok: false, error: "solo los AdmiraNeXT suben su previo" }, 403);
  const crudo = await request.text();
  if (crudo.length > MAX_CUERPO) return json({ ok: false, error: "cuerpo demasiado grande" }, 413);
  let b; try { b = JSON.parse(crudo || "{}"); } catch (e) { return json({ ok: false, error: "json inválido" }, 400); }
  const fallo = validarEnvio(b, s.pc);
  if (fallo) return json({ ok: false, error: fallo }, fallo === "equipo" ? 403 : 400);
  const clave = env && env.SUPERCOMPUTER_PREVIO_KEY;
  if (!clave) return json({ ok: false, error: "previo sin configurar" }, 503);
  let r = null;
  try {
    r = await f(nube(env) + "/streamdeck/previo", { method: "POST", body: crudo, signal: AbortSignal.timeout(6000),
      headers: { "content-type": "application/json", "x-previo-key": clave, "x-previo-pc": s.pc } });
  } catch (e) { r = null; }
  if (!r) return json({ ok: false, error: "nube_inalcanzable" }, 502);
  let out = {}; try { out = await r.json(); } catch (e) { out = {}; }
  return json({ ok: !!out.ok, pantalla: out.pantalla || b.pantalla, error: out.ok ? undefined : String(out.error || "nube").slice(0, 40) }, r.ok ? 200 : r.status);
}
