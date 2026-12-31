/**
 * /api/chat/icqgram-archivo — adjuntos de ICQGram estilo Telegram (Carlos pt1454u, 31-12-2026).
 * POST: cuerpo = bytes del fichero; cabeceras X-ICQGram-Nombre (encodeURIComponent), Content-Type, X-ICQGram-Sticker: 1 opcional.
 *       → 201 { ok, adjunto: { id, nombre, tipo, bytes, clase } }
 * GET ?id=<32 hex>[&descargar=1] → bytes, solo con sesión de admira.live (persona) o token de máquina. Nada público.
 * Almacén: R2 OJOS_R2 (prefijo icqgram-adjuntos/v1/) y metadatos en KV; sin R2, KV (hasta 20 MB).
 * Límite 20 MB. Nombres saneados; ejecutables, scripts, HTML y SVG rechazados.
 */
import { tokenMaquina, emailGoogle } from "../../../chat-hilo-lib.mjs";
import { kv } from "../../../chat-hilo-http.mjs";
import {
  MAX_ADJUNTO, ID_ARCHIVO_RE, claveArchivo, claveMeta, clasificar, nuevoIdArchivo, cabeceraNombre, metaPublica,
} from "../../../icqgram-adjuntos-lib.mjs";

const json = (body, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "private, no-store", "x-robots-tag": "noindex" },
});

async function quien(request, env) {
  if (tokenMaquina(request, env)) return "caja";
  return await emailGoogle(request, env, fetch);
}

function origenPropio(request) {
  const o = request.headers.get("Origin");
  if (!o) return true; // misma página sin Origin (algunos navegadores en GET)
  try { return o === new URL(request.url).origin; } catch (e) { return false; }
}

async function leerLimitado(request, max) {
  const decl = request.headers.get("Content-Length");
  if (decl && Number(decl) > max) return null;
  if (!request.body) return new Uint8Array(0);
  const reader = request.body.getReader();
  const partes = []; let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > max) { try { await reader.cancel(); } catch (e) {} return null; }
    partes.push(value);
  }
  const out = new Uint8Array(total); let off = 0;
  for (const p of partes) { out.set(p, off); off += p.byteLength; }
  return out;
}

function b64(bytes) {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(s);
}
function unb64(s) {
  const bin = atob(s); const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export async function guardarArchivo(env, meta, bytes) {
  const store = kv(env);
  if (env && env.OJOS_R2) {
    await env.OJOS_R2.put(claveArchivo(meta.id), bytes, { httpMetadata: { contentType: meta.tipo } });
    if (store) { await store.put(claveMeta(meta.id), JSON.stringify(meta)); return "r2"; }
    return null;
  }
  if (!store) return null;
  await store.put(claveArchivo(meta.id), bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
  await store.put(claveMeta(meta.id), JSON.stringify(meta));
  return "kv";
}

export async function leerMeta(env, id) {
  const store = kv(env);
  if (!store) return null;
  try { return JSON.parse((await store.get(claveMeta(id))) || "null"); } catch (e) { return null; }
}

export async function leerArchivo(env, id) {
  if (env && env.OJOS_R2) {
    try { const o = await env.OJOS_R2.get(claveArchivo(id)); if (o) return new Uint8Array(await o.arrayBuffer()); } catch (e) {}
  }
  const store = kv(env);
  if (!store) return null;
  const raw = await store.get(claveArchivo(id), "arrayBuffer");
  return raw ? new Uint8Array(raw) : null;
}

export async function onRequestPost({ request, env }) {
  const q = await quien(request, env);
  if (!q) return json({ ok: false, error: "privado: entra con tu cuenta de admira.live" }, 401);
  if (!origenPropio(request)) return json({ ok: false, error: "origen no permitido" }, 403);
  const bytes = await leerLimitado(request, MAX_ADJUNTO);
  if (bytes === null) return json({ ok: false, error: "el fichero supera el límite de 20 MB" }, 413);
  if (!bytes.byteLength) return json({ ok: false, error: "fichero vacío" }, 400);
  const c = clasificar({
    nombre: request.headers.get("X-ICQGram-Nombre") || "archivo",
    tipoDeclarado: request.headers.get("Content-Type") || "",
    bytes,
    sticker: request.headers.get("X-ICQGram-Sticker") === "1",
  });
  if (!c.ok) return json({ ok: false, error: c.error }, c.status);
  const meta = { id: nuevoIdArchivo(), nombre: c.nombre, tipo: c.tipo, bytes: bytes.byteLength, clase: c.clase, autor: q, ts: new Date().toISOString() };
  const donde = await guardarArchivo(env, meta, bytes);
  if (!donde) return json({ ok: false, error: "sin almacenamiento" }, 503);
  return json({ ok: true, adjunto: metaPublica(meta) }, 201);
}

export async function onRequestGet({ request, env }) {
  const q = await quien(request, env);
  if (!q) return json({ ok: false, error: "privado: entra con tu cuenta de admira.live" }, 401);
  const url = new URL(request.url);
  const id = String(url.searchParams.get("id") || "").toLowerCase();
  if (!ID_ARCHIVO_RE.test(id)) return json({ ok: false, error: "id inválido" }, 400);
  const meta = await leerMeta(env, id);
  if (!meta) return json({ ok: false, error: "no encontrado" }, 404);
  if (url.searchParams.get("meta") === "1") return json({ ok: true, adjunto: metaPublica(meta) });
  const bytes = await leerArchivo(env, id);
  if (!bytes) return json({ ok: false, error: "no encontrado" }, 404);
  const inline = /^(imagen|gif|video|audio|sticker)$/.test(meta.clase) || meta.tipo === "application/pdf" || meta.tipo === "text/plain";
  const descargar = url.searchParams.get("descargar") === "1" || !inline;
  return new Response(bytes, {
    status: 200,
    headers: {
      "content-type": meta.tipo === "text/plain" || meta.tipo === "text/csv" ? "text/plain; charset=utf-8" : meta.tipo,
      "content-length": String(bytes.byteLength),
      "content-disposition": cabeceraNombre(meta.nombre, descargar),
      "cache-control": "private, max-age=3600",
      "x-content-type-options": "nosniff",
      "content-security-policy": "default-src 'none'; img-src 'self'; media-src 'self'; sandbox",
      "x-robots-tag": "noindex, nofollow",
      "cross-origin-resource-policy": "same-origin",
    },
  });
}
