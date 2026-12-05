/**
 * /api/consejeros/proyecto — proyecto principal de los 8 consejeros (Carlos, 5-dic-2026 18:51).
 * GET público (rellena desde mcp.admira.live/consejeros/proyecto).
 * PUT/POST: solo con la sesión de persona (Carlos). Escribe en el mismo dato vía el MCP
 * (Bearer de la llave de panel del servidor, que no viaja al cliente).
 */
import { cabeceras, json } from "../../../chat-hilo-http.mjs";
import { verificar, leerCookie } from "../../_puerta.js";
import { emailGoogle } from "../../../chat-hilo-lib.mjs";
import { etiquetaProyectoPagina, canonicoProyecto, CONSEJEROS_PROYECTO } from "../../../consejeros-lib.mjs";

const METODOS = "GET, PUT, POST, OPTIONS";
export const MCP_PROYECTO = "https://mcp.admira.live/consejeros/proyecto";

export function onRequestOptions({ request }) {
  return new Response(null, { status: 204, headers: cabeceras(request.headers.get("Origin") || "", METODOS) });
}

const leer = (f, url, init = {}) => f(url, {
  ...init,
  headers: { accept: "application/json", "user-agent": "admira.live-consejeros", ...(init.headers || {}) },
  signal: init.signal || AbortSignal.timeout(7000),
}).then(async (r) => {
  const d = await r.json().catch(() => ({}));
  return { status: r.status, body: d };
}).catch(() => ({ status: 502, body: { ok: false, error: "no se pudo leer el proyecto" } }));

export async function quienPersona(request, env, f) {
  const d = await verificar(env && env.PUERTA_FIRMA, leerCookie(request));
  if (d && d.t === "persona") return { tipo: "persona", sujeto: d.s };
  const mail = await emailGoogle(request, env, f);
  if (mail) return { tipo: "persona", sujeto: mail };
  return null;
}

export async function onRequestGet({ request, env, fetchImpl }) {
  const origin = request.headers.get("Origin") || "";
  const f = fetchImpl || fetch;
  const url = new URL(request.url);
  const persona = url.searchParams.get("persona") || "";
  const dest = persona ? `${MCP_PROYECTO}/${encodeURIComponent(persona)}` : MCP_PROYECTO;
  const r = await leer(f, dest);
  return json(r.body && Object.keys(r.body).length ? r.body : { ok: false, error: "sin respuesta" }, r.status === 200 ? 200 : (r.status || 502), origin, METODOS);
}

export async function onRequestPut(ctx) { return onRequestPost(ctx); }

export async function onRequestPost({ request, env, fetchImpl }) {
  const origin = request.headers.get("Origin") || "";
  const f = fetchImpl || fetch;
  const quien = await quienPersona(request, env, f);
  if (!quien) return json({ ok: false, error: "privado: entra en admira.live con tu cuenta para definir el proyecto" }, 401, origin, METODOS);
  const b = await request.json().catch(() => ({}));
  const dest = canonicoProyecto(b && b.persona);
  if (!dest) return json({ ok: false, error: "indica el consejero (Jobs, Wozniak, Lucas, Disney, Musk, Huang, Murati o Lasseter)" }, 400, origin, METODOS);
  const llave = String((env && env.ADMIRA_TELEGRAM_PANEL_KEY) || "").trim();
  if (!llave) return json({ ok: false, error: "el servidor no puede escribir el proyecto ahora mismo" }, 503, origin, METODOS);
  const r = await leer(f, MCP_PROYECTO, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: "Bearer " + llave },
    body: JSON.stringify({ persona: dest, proyecto: b && b.proyecto, actualizado_por: etiquetaProyectoPagina() }),
  });
  return json(r.body && Object.keys(r.body).length ? r.body : { ok: false, error: "sin respuesta" }, r.status >= 400 ? r.status : 200, origin, METODOS);
}

export { CONSEJEROS_PROYECTO };
