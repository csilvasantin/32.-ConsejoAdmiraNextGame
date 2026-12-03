/**
 * /api/consejo/guion — guion editable de la presentación de PortAventuraNeXT por los consejeros
 * (Carlos, 3-dic-2026, t157u). Esquema y saneado: guion-pan-lib.mjs.
 *   GET     → { ok, guion, defecto, at, by, guardado }  · cookie de la puerta (persona, agente o kiosco)
 *                                                          o sesión de Google. Sin sesión: 401.
 *   PUT     → guarda { guion } saneado                    · solo persona con sesión de Google, misma Origin.
 *   DELETE  → vuelve al guion de serie                    · solo persona con sesión de Google, misma Origin.
 * Sin secretos: solo nombres de consejeros, frases, pausas y la URL del control de la demo.
 */
import { verificar, leerCookie } from "../../_puerta.js";
import { emailGoogle, identidadDeEmail } from "../../../chat-hilo-lib.mjs";
import { kv } from "../../../chat-hilo-http.mjs";
import { CLAVE_KV, MAX_CUERPO, VERSION, GUION_DEFECTO, sanearGuion, guionEfectivo } from "../../../guion-pan-lib.mjs";

const CABECERAS = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "private, no-store",
  "x-content-type-options": "nosniff",
  "x-robots-tag": "noindex, nofollow",
};
const json = (datos, status = 200) => new Response(JSON.stringify(datos), { status, headers: CABECERAS });

async function autorizadoLectura(request, env) {
  if (await verificar(env && env.PUERTA_FIRMA, leerCookie(request))) return true;
  return !!(await emailGoogle(request, env));
}

/** Escritura: persona con Google y la petición sale de la propia web (anti-CSRF). */
async function quienEscribe(request, env) {
  const origen = request.headers.get("Origin") || "";
  if (origen && origen !== new URL(request.url).origin) return { error: "origen", status: 403 };
  const quien = await emailGoogle(request, env);
  if (!quien) return { error: "privado: entra con tu cuenta de Google de admira.live", status: 401 };
  return { quien };
}

async function leer(env) {
  const almacen = kv(env);
  if (!almacen) return null;
  try {
    const d = JSON.parse((await almacen.get(CLAVE_KV)) || "null");
    return d && typeof d === "object" && d.guion && typeof d.guion === "object" ? d : null;
  } catch {
    return null;
  }
}

export async function onRequestGet({ request, env }) {
  if (!(await autorizadoLectura(request, env))) return json({ ok: false, error: "sesion" }, 401);
  const d = await leer(env);
  return json({
    ok: true, version: VERSION,
    guion: guionEfectivo(d && d.guion),
    defecto: sanearGuion(GUION_DEFECTO).guion,
    guardado: !!d, at: (d && d.at) || null, by: (d && d.by) || "", almacen: !!kv(env),
  });
}

export async function onRequestPut({ request, env }) {
  const w = await quienEscribe(request, env);
  if (w.error) return json({ ok: false, error: w.error }, w.status);
  const almacen = kv(env);
  if (!almacen) return json({ ok: false, error: "sin almacenamiento" }, 503);
  const crudo = await request.text();
  if (crudo.length > MAX_CUERPO) return json({ ok: false, error: "cuerpo demasiado grande" }, 413);
  let body;
  try { body = JSON.parse(crudo || "{}"); } catch { return json({ ok: false, error: "json inválido" }, 400); }
  const entrada = body && typeof body === "object" && body.guion && typeof body.guion === "object" ? body.guion : body;
  const { guion, errores } = sanearGuion(entrada);
  if (!guion.lineas.length) return json({ ok: false, error: "nada válido que guardar", errores }, 400);
  const by = identidadDeEmail(w.quien).corto;
  const at = new Date().toISOString();
  await almacen.put(CLAVE_KV, JSON.stringify({ v: VERSION, at, by, guion }));
  return json({ ok: true, guion, errores, at, by, guardado: true });
}

export const onRequestPost = onRequestPut;

export async function onRequestDelete({ request, env }) {
  const w = await quienEscribe(request, env);
  if (w.error) return json({ ok: false, error: w.error }, w.status);
  const almacen = kv(env);
  if (!almacen) return json({ ok: false, error: "sin almacenamiento" }, 503);
  await almacen.delete(CLAVE_KV);
  return json({ ok: true, guion: sanearGuion(GUION_DEFECTO).guion, at: null, by: identidadDeEmail(w.quien).corto, guardado: false });
}
