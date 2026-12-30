/**
 * /api/win95/verticales-philips
 *   Usuario: GET ?monitor=V01 → estado. Las órdenes de usuario entran por /api/win95/energia (sesión personal + PIN).
 *   Dispositivo vigente: GET ?cola=1 y POST {tipo:latido|resultado}; solo su propio monitor V01, V03 o V05.
 */
import { json, sesion, mismoOrigen } from "../../_lanzadera.js";
import { verificar, leerCookie } from "../../_puerta.js";
import { vigente } from "../../_dispositivos.js";
import { VERTICALES, estadoVertical, tomarVertical, resultadoVertical, latidoVertical } from "../../_verticales-philips.js";

async function equipo(request, env) {
  const d = await verificar(env && env.PUERTA_FIRMA, leerCookie(request), undefined, { dispositivo: true });
  if (!d || d.t !== "dispositivo" || !(await vigente(env, d))) return null;
  const m = /^pc-(0[135])\.\d+$/.exec(String(d.s || ""));
  return m ? m[1] : null;
}
const real = (env) => String((env && env.WIN95_ENERGIA_REAL) || "").trim() === "1";

export async function onRequestGet({ request, env, fetchImpl, ahora = Date.now() }) {
  try {
    const u = new URL(request.url);
    if (u.searchParams.get("cola") === "1") {
      const pc = await equipo(request, env);
      if (!pc) return json({ ok: false, error: "sesion" }, 401);
      return json({ ok: true, pc, orden: await tomarVertical(env, pc, ahora, real(env)) });
    }
    if (await equipo(request, env)) {
      // El dispositivo no necesita el estado de los demás; usa su propia cola.
      return json({ ok: false, error: "equipo" }, 403);
    }
    const s = await sesion(request, env, fetchImpl || fetch, { escritura: true });
    if (!s.ok) return json({ ok: false, error: s.error }, s.status);
    if (s.tipo !== "persona" && s.tipo !== "google") return json({ ok: false, error: "sesion" }, 403);
    const m = u.searchParams.get("monitor") || "";
    if (!Object.hasOwn(VERTICALES, m)) return json({ ok: false, error: "monitor" }, 400);
    return json({ ok: true, real: real(env), ...(await estadoVertical(env, VERTICALES[m], ahora)) });
  } catch { return json({ ok: false, error: "No se pudo leer el estado del monitor vertical." }, 503); }
}

export async function onRequestPost({ request, env, ahora = Date.now() }) {
  if (!mismoOrigen(request)) return json({ ok: false, error: "origen" }, 403);
  try {
    const pc = await equipo(request, env);
    if (!pc) return json({ ok: false, error: "sesion" }, 401);
    const raw = await request.text();
    if (raw.length > 4000) return json({ ok: false, error: "datos" }, 413);
    let b; try { b = JSON.parse(raw); } catch { return json({ ok: false, error: "datos" }, 400); }
    if (!b || typeof b !== "object") return json({ ok: false, error: "datos" }, 400);
    if (b.tipo === "latido") { await latidoVertical(env, pc, b, ahora); return json({ ok: true }); }
    if (b.tipo === "resultado") {
      const ok = await resultadoVertical(env, pc, b);
      return json({ ok }, ok ? 200 : 409);
    }
    return json({ ok: false, error: "datos" }, 400);
  } catch { return json({ ok: false, error: "almacen" }, 503); }
}
