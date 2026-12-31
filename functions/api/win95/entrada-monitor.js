/**
 * /api/win95/entrada-monitor — cambio de entrada de monitor por DDC/CI (Carlos, 31-12-2026).
 *   Usuario (sesión personal): POST { accion: "cambiar_entrada", pantalla } o { pc, lado }; GET ?pc=04 → estado.
 *   Dispositivo vigente: GET ?cola=1 y POST { tipo: latido|resultado }; solo su propio PC.
 */
import { json, sesion, mismoOrigen } from "../../_lanzadera.js";
import { verificar, leerCookie } from "../../_puerta.js";
import { vigente } from "../../_dispositivos.js";
import { validarEntrada, normalizarPcEntrada, estadoEntrada, encolarEntrada, tomarEntrada, resultadoEntrada, latidoEntrada } from "../../_entrada-monitor.js";

async function equipo(request, env) {
  const d = await verificar(env && env.PUERTA_FIRMA, leerCookie(request), undefined, { dispositivo: true });
  if (!d || d.t !== "dispositivo" || !(await vigente(env, d))) return null;
  const m = /^pc-(0[1-5])\.\d+$/.exec(String(d.s || ""));
  return m ? m[1] : null;
}

export async function onRequestGet({ request, env, fetchImpl, ahora = Date.now() }) {
  try {
    const u = new URL(request.url);
    if (u.searchParams.get("cola") === "1") {
      const pc = await equipo(request, env);
      if (!pc) return json({ ok: false, error: "sesion" }, 401);
      return json({ ok: true, pc, orden: await tomarEntrada(env, pc, ahora) });
    }
    const s = await sesion(request, env, fetchImpl || fetch, { escritura: true });
    if (!s.ok) return json({ ok: false, error: s.error }, s.status);
    if (s.tipo !== "persona" && s.tipo !== "google") return json({ ok: false, error: "sesion" }, 403);
    const pc = normalizarPcEntrada(u.searchParams.get("pc"));
    if (!pc) return json({ ok: false, error: "pc" }, 400);
    return json({ ok: true, ...(await estadoEntrada(env, pc, ahora)) });
  } catch { return json({ ok: false, error: "No se pudo leer el estado de la entrada." }, 503); }
}

export async function onRequestPost({ request, env, fetchImpl, ahora = Date.now() }) {
  if (!mismoOrigen(request)) return json({ ok: false, error: "origen" }, 403);
  try {
    const raw = await request.text();
    if (raw.length > 4000) return json({ ok: false, error: "datos" }, 413);
    let b; try { b = JSON.parse(raw); } catch { return json({ ok: false, error: "datos" }, 400); }
    if (!b || typeof b !== "object") return json({ ok: false, error: "datos" }, 400);
    if (b.tipo === "latido" || b.tipo === "resultado") {
      const pc = await equipo(request, env);
      if (!pc) return json({ ok: false, error: "sesion" }, 401);
      if (b.tipo === "latido") { await latidoEntrada(env, pc, b, ahora); return json({ ok: true }); }
      const ok = await resultadoEntrada(env, pc, b);
      return json({ ok }, ok ? 200 : 409);
    }
    const s = await sesion(request, env, fetchImpl || fetch, { escritura: true });
    if (!s.ok) return json({ ok: false, error: s.error }, s.status);
    if (s.tipo !== "persona" && s.tipo !== "google") return json({ ok: false, error: "sesion" }, 403);
    const v = validarEntrada(b);
    if (!v.ok) return json({ ok: false, error: v.error }, 400);
    const r = await encolarEntrada(env, v, s.email || s.tipo, ahora);
    return json(r, r.ok ? 200 : r.status || 400);
  } catch { return json({ ok: false, error: "No se pudo guardar la orden de entrada." }, 503); }
}
