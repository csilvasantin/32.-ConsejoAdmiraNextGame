/**
 * POST /api/win95/pedido-url — ICQGram pide una URL para Stock de admira.studio (Carlos, 13-12-2026).
 *   { texto, msg_id }  · auth: sesión de Google de admira.live (Directorio NeXT) o token de máquina de la caja.
 *   → { ok, estado, id, num?, titulo?, stock? }
 * GET  /api/win95/pedido-url?id=…  → estado del pedido (para que ICQGram avise al publicarse).
 * El servidor firma la llamada al worker con PEDIDO_URL_KEY; sin ese secret responde 503 y ICQGram lo dice.
 */
import { tokenMaquina, emailGoogle, identidadDeEmail } from "../../../chat-hilo-lib.mjs";
import { json, kv, cabeceras } from "../../../chat-hilo-http.mjs";
import { cuerpoPedido, quiereImportar, enlaceStock, textoEstado, avisoError, claveRatePedido, PEDIDO_WORKER_DEFECTO, PEDIDO_MAX_HORA } from "../../../win95-pedido-url-lib.mjs";

const M = "GET, POST, OPTIONS";
const ID_PEDIDO = /^(link-\d{12,14}-[a-z0-9]{1,12}|\d{10,16}-[a-z0-9]{1,12})$/;
const MSG_ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{3,119}$/;

export function onRequestOptions({ request }) {
  return new Response(null, { status: 204, headers: cabeceras(request.headers.get("Origin") || "", M) });
}

async function quienEs(request, env, doFetch) {
  if (tokenMaquina(request, env)) return "caja";
  return emailGoogle(request, env, doFetch);
}

function base(env) {
  return String(env.PEDIDO_URL_WORKER || PEDIDO_WORKER_DEFECTO).replace(/\/+$/, "");
}

async function alWorker(env, doFetch, path, init) {
  let r;
  try {
    r = await doFetch(base(env) + path, { ...init, signal: AbortSignal.timeout(15000), headers: { ...(init.headers || {}), "X-Admira-Pedido": String(env.PEDIDO_URL_KEY), accept: "application/json" } });
  } catch (e) { return { status: 502, d: { ok: false, error: "el importador de Stock no responde" } }; }
  const d = await r.json().catch(() => ({ ok: false, error: "respuesta no válida del importador" }));
  return { status: r.status, d };
}

function salida(d, status) {
  const out = { ok: !!d.ok, estado: d.estado || null, id: d.id || null };
  for (const k of ["num", "titulo", "assetId", "intentos", "detalle", "repetido", "error", "motivo", "mensaje"]) if (d[k] !== undefined && d[k] !== null) out[k] = d[k];
  const stock = enlaceStock(d);
  if (stock) out.stock = stock;
  if (d.estado) out.texto = textoEstado(d);
  else if (d.error || (status && !(status >= 200 && status < 300))) out.texto = avisoError(status, d.error);
  return out;
}

export async function onRequestPost({ request, env, fetchImpl }) {
  const origin = request.headers.get("Origin") || "";
  const doFetch = fetchImpl || fetch;
  const quien = await quienEs(request, env, doFetch);
  if (!quien) return json({ ok: false, error: "privado: entra con tu cuenta de Google de admira.live" }, 401, origin, M);
  if (!env.PEDIDO_URL_KEY) return json({ ok: false, error: "pedidos a Stock aún no activados (falta PEDIDO_URL_KEY)", texto: avisoError(503, "pedidos a Stock aún no activados") }, 503, origin, M);
  const crudo = await request.text();
  if (crudo.length > 5000) return json({ ok: false, error: "cuerpo demasiado grande" }, 413, origin, M);
  let body;
  try { body = JSON.parse(crudo || "{}"); } catch (e) { return json({ ok: false, error: "json inválido" }, 400, origin, M); }
  const texto = String(body.texto || "");
  if (!quiereImportar(texto)) return json({ ok: false, error: "el mensaje no trae una URL para importar", texto: avisoError(400, "el mensaje no trae una URL para importar") }, 400, origin, M);
  if (!MSG_ID.test(String(body.msg_id || ""))) return json({ ok: false, error: "falta msg_id" }, 400, origin, M);
  const almacen = kv(env);
  const max = Number(env.PEDIDO_URL_MAX_HORA) || PEDIDO_MAX_HORA;
  const kRate = claveRatePedido(quien);
  if (almacen) {
    const n = Number(await almacen.get(kRate)) || 0;
    if (n >= max) return json({ ok: false, error: "máximo " + max + " pedidos por hora", texto: avisoError(429, "máximo pedidos") }, 429, origin, M);
  }
  const { status, d } = await alWorker(env, doFetch, "/stock/pedido", {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify(cuerpoPedido({ texto, msgId: "win95-" + body.msg_id, identidad: identidadDeEmail(quien) })),
  });
  if (almacen && status < 300 && !d.repetido) {
    const n = Number(await almacen.get(kRate)) || 0;
    await almacen.put(kRate, String(n + 1), { expirationTtl: 7200 });
  }
  return json(salida(d, status), status >= 200 && status < 300 ? status : (status === 401 || status === 503 ? 503 : status), origin, M);
}

export async function onRequestGet({ request, env, fetchImpl }) {
  const origin = request.headers.get("Origin") || "";
  const doFetch = fetchImpl || fetch;
  const quien = await quienEs(request, env, doFetch);
  if (!quien) return json({ ok: false, error: "privado: entra con tu cuenta de Google de admira.live" }, 401, origin, M);
  if (!env.PEDIDO_URL_KEY) return json({ ok: false, error: "pedidos a Stock aún no activados (falta PEDIDO_URL_KEY)", texto: avisoError(503, "pedidos a Stock aún no activados") }, 503, origin, M);
  const id = String(new URL(request.url).searchParams.get("id") || "");
  if (!ID_PEDIDO.test(id)) return json({ ok: false, error: "id inválido" }, 400, origin, M);
  const { status, d } = await alWorker(env, doFetch, "/stock/pedido?id=" + encodeURIComponent(id), { method: "GET" });
  return json(salida(d, status), status >= 200 && status < 300 ? 200 : (status === 401 || status === 503 ? 503 : status), origin, M);
}
