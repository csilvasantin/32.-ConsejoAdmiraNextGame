/**
 * GET /api/win95/frame-check?u= — ¿esta web se deja incrustar en un iframe de admira.live?
 * Lo usa el Netscape de Win95 para los sitios que no están en la lista conocida: si NO se deja
 * (X-Frame-Options o CSP frame-ancestors), se abre en una ventana real de Chrome.
 * Solo lee CABECERAS (cancela el cuerpo). No es un proxy: no devuelve contenido.
 * Exige sesión, solo https público (sin IP, localhost, puertos raros ni credenciales), máx. 3 redirecciones.
 * Sin secretos.
 */
import { verificar, leerCookie } from "../../_puerta.js";
import { emailGoogle } from "../../../chat-hilo-lib.mjs";
import { frameVerdict, publicHttpsUrl } from "../../../win95-netscape-chrome-lib.mjs";

const BASE = {
  "cache-control": "private, max-age=300",
  "x-content-type-options": "nosniff",
  "x-robots-tag": "noindex, nofollow",
};

function json(datos, status = 200) {
  return new Response(JSON.stringify(datos), {
    status,
    headers: { ...BASE, "content-type": "application/json; charset=utf-8" },
  });
}

async function autorizado(request, env) {
  const d = await verificar(env && env.PUERTA_FIRMA, leerCookie(request));
  if (d) return true;
  return !!(await emailGoogle(request, env));
}

export async function onRequestGet({ request, env, fetch: fetchImpl }) {
  if (!(await autorizado(request, env))) return json({ ok: false, error: "sesion" }, 401);
  const u = publicHttpsUrl(new URL(request.url).searchParams.get("u") || "");
  if (!u) return json({ ok: false, error: "url" }, 400);
  const f = fetchImpl || fetch;
  const embedOrigin = new URL(request.url).origin;
  let destino = u;
  try {
    for (let hop = 0; hop < 4; hop++) {
      const res = await f(destino, {
        method: "GET",
        redirect: "manual",
        headers: { "user-agent": "admira.live-win95-frame-check", accept: "text/html,*/*;q=0.5" },
        signal: AbortSignal.timeout(8000),
      });
      try { if (res.body && res.body.cancel) await res.body.cancel(); } catch {}
      if (res.status >= 300 && res.status < 400) {
        const loc = res.headers.get("location");
        const next = loc ? publicHttpsUrl(new URL(loc, destino).toString()) : "";
        if (!next) return json({ ok: false, error: "redirect" }, 502);
        destino = next;
        continue;
      }
      const v = frameVerdict(res.headers, embedOrigin);
      return json({ ok: true, status: res.status, url: destino, ...v });
    }
    return json({ ok: false, error: "redirect" }, 502);
  } catch (e) {
    return json({ ok: false, error: "sin-respuesta (" + (e && e.name ? e.name : "error") + ")" }, 502);
  }
}
