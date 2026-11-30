/**
 * GET /api/win95/captura?u=<URL https de la captura> — sirve la captura de un encargo o una misión
 * a Win95 desde el mismo origen y detrás de la verja (cookie de la puerta o sesión de Google).
 * Carlos t145u, 30-11-2026: «todos los consejeros tienen que poder pasar pantallazos del trabajo
 * hecho» → suben la captura con yokup_evidencia (su clave de silla) y Win95 la enseña aquí, sin
 * que el navegador la pida a un host externo. Solo hosts de HOSTS_IMG, sin parámetros de firma,
 * sin seguir redirecciones, solo png/jpeg/webp/gif/avif y como mucho 8 MB. Nunca escribe nada.
 */
import { verificar, leerCookie } from "../../_puerta.js";
import { emailGoogle } from "../../../chat-hilo-lib.mjs";
import { urlImagenSegura } from "../../../win95-arquitecto-lib.mjs";

export const MAX_CAPTURA = 8_000_000;
const TIPOS = /^image\/(?:png|jpeg|webp|gif|avif)$/i;
const PRIVADO = {
  "cache-control": "private, no-store",
  "x-content-type-options": "nosniff",
  "x-robots-tag": "noindex, nofollow",
  "referrer-policy": "no-referrer",
};
const texto = (msg, status) => new Response(msg + "\n", { status, headers: { "content-type": "text/plain; charset=utf-8", ...PRIVADO } });

async function autorizado(request, env, f) {
  if (await verificar(env && env.PUERTA_FIRMA, leerCookie(request))) return true;
  return !!(await emailGoogle(request, env, f));
}

export async function onRequestGet({ request, env, fetchImpl }) {
  const f = fetchImpl || fetch;
  if (!(await autorizado(request, env, f))) return texto("Acceso restringido", 401);
  const u = urlImagenSegura(new URL(request.url).searchParams.get("u") || "");
  if (!u) return texto("Captura no permitida", 400);
  let r;
  try {
    r = await f(u, { headers: { accept: "image/*", "user-agent": "admira.live-win95" }, redirect: "manual", signal: AbortSignal.timeout(15000) });
  } catch (_) { return texto("Captura no disponible", 502); }
  if (!r || r.status !== 200) return texto("Captura no encontrada", 404);
  const tipo = String(r.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
  if (!TIPOS.test(tipo)) return texto("No es una imagen", 415);
  const largo = Number(r.headers.get("content-length") || 0);
  if (largo > MAX_CAPTURA) return texto("Captura demasiado grande", 413);
  const buf = await r.arrayBuffer();
  if (buf.byteLength > MAX_CAPTURA) return texto("Captura demasiado grande", 413);
  return new Response(buf, {
    status: 200,
    headers: {
      "content-type": tipo,
      ...PRIVADO,
      "cache-control": "private, max-age=3600",
      "content-security-policy": "default-src 'none'; sandbox",
    },
  });
}
