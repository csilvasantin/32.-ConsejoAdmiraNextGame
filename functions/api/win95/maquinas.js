/**
 * /api/win95/maquinas — puente de máquinas de Win95 (Carlos, 31-12-2026 11:51).
 *
 * Consejeros (clave del MCP de cualquiera de las dos cuentas, Actuales o Leyendas; o el MCP con su token de máquina):
 *   GET  ?estado=1                         → máquinas, último latido, SO y trabajos
 *   GET  ?trabajo=<id>                     → estado y salida de un trabajo
 *   GET  ?registro=1[&limite=100]          → registro: quién, máquina, interfaz, inicio de misión, comando, resultado
 *   POST { accion:"ejecutar", maquina, comando, timeout?, espera?, inicio_mision? }
 *   POST { accion:"alta", maquina, minutos? } → código de alta de un solo uso (para instalar el vigilante)
 * Carlos (sesión de persona en el navegador), además:
 *   GET  ?panel=1                          → pendientes de aprobación, trabajos recientes, máquinas y registro
 *   POST { accion:"aprobar"|"rechazar", id }
 *   POST { accion:"alta", maquina }
 * Vigilante (Authorization: Bearer <token propio del equipo>):
 *   GET  ?cola=1                           → siguiente trabajo
 *   POST { tipo:"latido", os, hostname, version }
 *   POST { tipo:"resultado", id, stdout, stderr, codigo }
 * Público, sin secretos:
 *   GET  ?instalador=mac|windows           → script del vigilante
 *   POST { accion:"canjear", codigo, maquina, os, hostname } → token del equipo (solo con código válido)
 * Nunca sirve fichas de consejeros ni el contexto personal de Carlos.
 */
import { verificar, leerCookie } from "../../_puerta.js";
import { emailGoogle } from "../../../chat-hilo-lib.mjs";
import { tokenMaquinaOk } from "../../../consejo-ask-lib.mjs";
import { esMaquina } from "../../_lanzadera.js";
import {
  maquinaPorToken, canjearAlta, crearAlta, crearTrabajo, estadoTrabajo, esperarTrabajo, decidir,
  latidoVigilante, tomarTrabajo, resultadoTrabajo, estadoMaquinas, leerRegistro, pendientesAprobacion, trabajosRecientes,
} from "../../_puente-maquinas.js";
import { VIGILANTE_MAC, VIGILANTE_WINDOWS } from "../../_puente-vigilantes.js";

const CAB = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "private, no-store, no-cache, must-revalidate",
  "x-content-type-options": "nosniff",
  "x-robots-tag": "noindex, nofollow, noarchive",
  "referrer-policy": "no-referrer",
};
const json = (d, status = 200) => new Response(JSON.stringify(d), { status, headers: CAB });
const texto = (d, tipo = "text/plain; charset=utf-8") => new Response(d, { status: 200, headers: { ...CAB, "content-type": tipo } });

function bearer(request) {
  const a = String(request.headers.get("authorization") || "");
  return a.slice(0, 7).toLowerCase() === "bearer " ? a.slice(7).trim() : "";
}

async function vigilante(request, env) {
  const tk = bearer(request) || String(request.headers.get("x-maquina-token") || "");
  if (!tk.startsWith("pmq_")) return null;
  return maquinaPorToken(env, tk);
}

/** Consejero por su clave del MCP: se pregunta al propio MCP quién es (la clave no se guarda ni se registra). */
async function consejeroPorClave(request, env, f) {
  const tk = bearer(request) || String(request.headers.get("x-mcp-key") || "");
  if (!tk || tk.startsWith("pmq_") || tk.length < 16 || tk.length > 300) return null;
  const base = String((env && env.MCP_BASE) || "https://mcp.admira.live").replace(/\/$/, "");
  try {
    const r = await f(base + "/puente/identidad", { headers: { authorization: "Bearer " + tk, accept: "application/json" }, signal: AbortSignal.timeout(8000) });
    if (!r.ok) return null;
    const d = await r.json();
    if (!d || !d.ok) return null;
    return { quien: d.agent || d.persona || "MCP admira.live", tipo: d.tipo || "", maquina: d.machine || "", via: "clave MCP" };
  } catch { return null; }
}

async function persona(request, env, f) {
  const d = await verificar(env && env.PUERTA_FIRMA, leerCookie(request));
  if (d && d.t === "persona") return { quien: "Carlos", tipo: "persona", via: "sesión de persona" };
  const email = await emailGoogle(request, env, f).catch(() => null);
  if (email && ["csilva@admira.com", "csilvasantin@gmail.com"].includes(String(email).toLowerCase())) return { quien: "Carlos", tipo: "persona", via: "sesión de Google" };
  return null;
}

/** Quién pide: vigilante, Carlos en el navegador, el MCP (token de máquina + identidad del consejero) o un consejero con su clave. */
async function quienPide(request, env, f) {
  const v = await vigilante(request, env);
  if (v) return { rol: "vigilante", maquina: v };
  if (tokenMaquinaOk(request, env) || esMaquina(request, env)) {
    return { rol: "consejero", quien: String(request.headers.get("x-puente-quien") || "MCP admira.live").slice(0, 60), interfaz: String(request.headers.get("x-puente-interfaz") || "MCP admira.live").slice(0, 80), via: "MCP" };
  }
  const p = await persona(request, env, f);
  if (p) return { rol: "carlos", ...p, interfaz: "admira.live/maquinas (navegador)" };
  const c = await consejeroPorClave(request, env, f);
  if (c) return { rol: "consejero", quien: c.quien, interfaz: "MCP admira.live · REST (" + (c.maquina || "consejero") + ")" };
  return null;
}

export async function onRequestGet({ request, env, fetchImpl }) {
  const f = fetchImpl || fetch;
  const u = new URL(request.url);
  const ahora = Date.now();
  try {
    const inst = u.searchParams.get("instalador");
    if (inst) {
      if (inst === "mac") return texto(VIGILANTE_MAC, "text/x-shellscript; charset=utf-8");
      if (inst === "windows") return texto(VIGILANTE_WINDOWS, "text/plain; charset=utf-8");
      return json({ ok: false, error: "instalador: mac o windows" }, 400);
    }
    const q = await quienPide(request, env, f);
    if (!q) return json({ ok: false, error: "no autorizado" }, 401);
    if (u.searchParams.get("cola") === "1") {
      if (q.rol !== "vigilante") return json({ ok: false, error: "solo el vigilante" }, 403);
      await latidoVigilante(env, q.maquina, {}, ahora);
      const trabajo = await tomarTrabajo(env, q.maquina, ahora);
      if (u.searchParams.get("diag") === "1") {
        const store = env.CHAT_KV ? "CHAT_KV" : env.RECORTE_KV ? "RECORTE_KV" : env.CONSUMOS_KV ? "CONSUMOS_KV" : "ninguno";
        const kv = env.CHAT_KV || env.RECORTE_KV || env.CONSUMOS_KV;
        const colaRaw = kv ? await kv.get("puente:cola:" + q.maquina) : null;
        let ids = []; try { ids = JSON.parse(colaRaw || "{}").ids || []; } catch {}
        const jobs = [];
        for (const id of ids.slice(0, 5)) { const raw = await kv.get("puente:job:" + id); jobs.push({ id, existe: !!raw, tipo: typeof raw, inicio: String(raw || "").slice(0, 60) }); }
        return json({ ok: true, maquina: q.maquina, trabajo, diag: { store, colaRaw, jobs, bindings: Object.keys(env).filter((k) => /KV|R2/.test(k)) } });
      }
      return json({ ok: true, maquina: q.maquina, trabajo });
    }
    if (q.rol === "vigilante") return json({ ok: true, maquina: q.maquina });
    if (u.searchParams.get("trabajo")) {
      const j = await estadoTrabajo(env, u.searchParams.get("trabajo"));
      return j ? json({ ok: true, trabajo: j }) : json({ ok: false, error: "trabajo no encontrado" }, 404);
    }
    if (u.searchParams.get("registro")) return json({ ok: true, registro: await leerRegistro(env, u.searchParams.get("limite")) });
    if (u.searchParams.get("panel")) {
      if (q.rol !== "carlos") return json({ ok: false, error: "el panel de aprobación es solo para Carlos" }, 403);
      const [pendientes, recientes, maquinas, registro] = await Promise.all([pendientesAprobacion(env), trabajosRecientes(env, 40), estadoMaquinas(env, ahora), leerRegistro(env, 80)]);
      return json({ ok: true, pendientes, recientes, maquinas, registro });
    }
    return json({ ok: true, maquinas: await estadoMaquinas(env, ahora) });
  } catch (e) { return json({ ok: false, error: "No se pudo leer el puente de máquinas." }, 503); }
}

export async function onRequestPost({ request, env, fetchImpl }) {
  const f = fetchImpl || fetch;
  const ahora = Date.now();
  try {
    const raw = await request.text();
    if (raw.length > 80000) return json({ ok: false, error: "datos demasiado grandes" }, 413);
    let b; try { b = JSON.parse(raw); } catch { return json({ ok: false, error: "datos" }, 400); }
    if (!b || typeof b !== "object") return json({ ok: false, error: "datos" }, 400);
    if (b.accion === "canjear") {
      const r = await canjearAlta(env, b, ahora);
      return json(r, r.ok ? 200 : r.status || 400);
    }
    const q = await quienPide(request, env, f);
    if (!q) return json({ ok: false, error: "no autorizado" }, 401);
    if (q.rol === "vigilante") {
      if (b.tipo === "latido") { await latidoVigilante(env, q.maquina, b, ahora); return json({ ok: true, maquina: q.maquina }); }
      if (b.tipo === "resultado") { const r = await resultadoTrabajo(env, q.maquina, b, ahora); return json(r, r.ok ? 200 : r.status || 400); }
      return json({ ok: false, error: "tipo" }, 400);
    }
    if (b.accion === "ejecutar") {
      const inicio = b.inicio_mision || new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(ahora)) + " Madrid";
      const r = await crearTrabajo(env, { maquina: b.maquina, comando: b.comando, timeout: b.timeout, quien: q.quien, interfaz: q.interfaz, inicio_mision: inicio }, ahora);
      if (!r.ok) return json(r, r.status || 400);
      let trabajo = r.trabajo;
      const espera = b.espera == null ? (trabajo.estado === "en_cola" ? 20 : 0) : Number(b.espera);
      if (trabajo.estado === "en_cola" && espera > 0) trabajo = await esperarTrabajo(env, trabajo.id, espera);
      const terminado = ["hecho", "fallido", "denegado"].includes(trabajo.estado);
      return json({ ok: true, terminado, trabajo, seguir_con: terminado ? null : { trabajo: trabajo.id, consulta: "/api/win95/maquinas?trabajo=" + trabajo.id } });
    }
    if (b.accion === "alta") {
      if (q.rol !== "carlos" && q.via !== "MCP") return json({ ok: false, error: "el alta de vigilantes la pide Carlos o el MCP" }, 403);
      const r = await crearAlta(env, b.maquina, q.quien, ahora, b.minutos);
      return json(r, r.ok ? 200 : r.status || 400);
    }
    if (b.accion === "aprobar" || b.accion === "rechazar") {
      if (q.rol !== "carlos") return json({ ok: false, error: "solo Carlos aprueba comandos" }, 403);
      const origen = request.headers.get("origin");
      if (origen && origen !== new URL(request.url).origin) return json({ ok: false, error: "origen" }, 403);
      const r = await decidir(env, String(b.id || ""), b.accion === "aprobar", q.quien, ahora);
      return json(r, r.ok ? 200 : r.status || 400);
    }
    return json({ ok: false, error: "acción" }, 400);
  } catch (e) { return json({ ok: false, error: "No se pudo guardar en el puente de máquinas." }, 503); }
}
