/**
 * /api/win95/escritorio — el escritorio de Win95 Xperience / XpaceOS de cada usuario (iconos, carpetas, papelera, skin).
 *   GET     → { ok, activo, perfil|null, rev, at }  · sesión de admira.live (cookie de la puerta de persona, sesión del chat o ID token de Google).
 *   PUT     → guarda { perfil } saneado              · misma Origin (anti-CSRF) · máx. 512 KB.
 *   DELETE  → «Restaurar escritorio por defecto»: borra el perfil del usuario.
 * La clave KV sale SIEMPRE del email de la sesión, nunca del cuerpo ni de la URL: un usuario no puede leer ni escribir el perfil de otro.
 * Interruptor sin revertir: variable WIN95_ESCRITORIO_OFF=1 en el proyecto Pages (el cliente vuelve a su caché local).
 * Esquema y validación: win95-escritorio-lib.mjs.
 */
import { emailGoogle } from "../../../chat-hilo-lib.mjs";
import { kv } from "../../../chat-hilo-http.mjs";
import { MAX_CUERPO, VERSION, ESQUEMA, claveKV, sanear, registro } from "../../../win95-escritorio-lib.mjs";

const CABECERAS = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "private, no-store",
  "x-content-type-options": "nosniff",
  "x-robots-tag": "noindex, nofollow",
};
const json = (datos, status = 200) => new Response(JSON.stringify(datos), { status, headers: CABECERAS });
const apagado = (env) => String((env && env.WIN95_ESCRITORIO_OFF) || "").trim() === "1";

async function leer(almacen, email) {
  try {
    const d = JSON.parse((await almacen.get(claveKV(email))) || "null");
    return d && typeof d === "object" && d.perfil && typeof d.perfil === "object" ? d : null;
  } catch (e) { return null; }
}

export async function onRequestGet({ request, env }) {
  if (apagado(env)) return json({ ok: true, activo: false, perfil: null });
  const email = await emailGoogle(request, env);
  if (!email) return json({ ok: false, error: "sesion" }, 401);
  const almacen = kv(env);
  if (!almacen) return json({ ok: true, activo: true, almacen: false, perfil: null });
  const d = await leer(almacen, email);
  return json({ ok: true, activo: true, almacen: true, esquema: ESQUEMA, version: VERSION, perfil: d ? d.perfil : null, rev: d ? d.rev : 0, at: d ? d.at : null });
}

export async function onRequestPut({ request, env }) {
  if (apagado(env)) return json({ ok: false, error: "desactivado" }, 503);
  const email = await emailGoogle(request, env);
  if (!email) return json({ ok: false, error: "sesion" }, 401);
  const almacen = kv(env);
  if (!almacen) return json({ ok: false, error: "sin almacenamiento" }, 503);
  const crudo = await request.text();
  if (crudo.length > MAX_CUERPO) return json({ ok: false, error: "cuerpo demasiado grande" }, 413);
  let body;
  try { body = JSON.parse(crudo || "{}"); } catch (e) { return json({ ok: false, error: "json inválido" }, 400); }
  const entrada = body && typeof body === "object" && body.perfil && typeof body.perfil === "object" ? body.perfil : body;
  const { perfil, errores } = sanear(entrada);
  if (!perfil) return json({ ok: false, error: "perfil no válido", errores }, 400);
  const previo = await leer(almacen, email);
  const reg = registro(email, perfil, previo);
  await almacen.put(claveKV(email), JSON.stringify(reg));
  return json({ ok: true, rev: reg.rev, at: reg.at, errores });
}

export async function onRequestDelete({ request, env }) {
  if (apagado(env)) return json({ ok: false, error: "desactivado" }, 503);
  const email = await emailGoogle(request, env);
  if (!email) return json({ ok: false, error: "sesion" }, 401);
  const almacen = kv(env);
  if (!almacen) return json({ ok: false, error: "sin almacenamiento" }, 503);
  await almacen.delete(claveKV(email));
  return json({ ok: true });
}
