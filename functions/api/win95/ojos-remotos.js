/**
 * GET  /api/win95/ojos-remotos  — último frame de la Insta360, solo con sesión de la puerta o Google.
 * PUT  /api/win95/ojos-remotos  — el puente del 04 sube el JPEG (X-Council-Token / Bearer).
 * Nunca público. Cache-Control private, no-store. Sin IPs en cabeceras ni cuerpo.
 */
import { verificar, leerCookie } from "../../_puerta.js";
import { emailGoogle } from "../../../chat-hilo-lib.mjs";
import { autorizado as tokenMaquina } from "../consumos/lecturas.js";

export const MAX_FRAME = 1_000_000;
export const CACHE_NAME_URL = "https://ojos.internal/philips07";
export const KV_KEY = "ojos-remotos:philips07";
const TIPOS = /^image\/jpeg$/i;
const PRIVADO = {
  "cache-control": "private, no-store",
  "x-content-type-options": "nosniff",
  "x-robots-tag": "noindex, nofollow",
  "referrer-policy": "no-referrer",
};

const texto = (msg, status) => new Response(msg + "\n", {
  status,
  headers: { "content-type": "text/plain; charset=utf-8", ...PRIVADO },
});
const json = (obj, status) => new Response(JSON.stringify(obj), {
  status,
  headers: { "content-type": "application/json; charset=utf-8", ...PRIVADO },
});

function kv(env) {
  return (env && (env.RECORTE_KV || env.CONSUMOS_KV)) || null;
}

export async function sesionConsejero(request, env, fetchImpl) {
  if (await verificar(env && env.PUERTA_FIRMA, leerCookie(request))) return true;
  return !!(await emailGoogle(request, env, fetchImpl || fetch));
}

async function leerCache() {
  try {
    const c = typeof caches !== "undefined" && caches.default;
    if (!c) return null;
    const r = await c.match(CACHE_NAME_URL);
    if (!r) return null;
    const takenAt = r.headers.get("x-ojos-taken-at") || null;
    const tipo = r.headers.get("content-type") || "image/jpeg";
    const buf = new Uint8Array(await r.arrayBuffer());
    return { bytes: buf, tipo, takenAt };
  } catch (_) {
    return null;
  }
}

async function leerKv(env) {
  const store = kv(env);
  if (!store || typeof store.get !== "function") return null;
  try {
    const raw = await store.get(KV_KEY);
    if (!raw) return null;
    const doc = typeof raw === "string" ? JSON.parse(raw) : raw;
    if (!doc || !doc.b64) return null;
    const bin = Uint8Array.from(atob(doc.b64), (c) => c.charCodeAt(0));
    return { bytes: bin, tipo: doc.tipo || "image/jpeg", takenAt: doc.takenAt || null };
  } catch (_) {
    return null;
  }
}

export async function guardarFrame(env, bytes, tipo, takenAt) {
  const meta = String(takenAt || new Date().toISOString());
  try {
    const c = typeof caches !== "undefined" && caches.default;
    if (c) {
      const res = new Response(bytes, {
        headers: {
          "content-type": tipo,
          "x-ojos-taken-at": meta,
          "content-length": String(bytes.byteLength),
        },
      });
      await c.put(CACHE_NAME_URL, res);
    }
  } catch (_) {}
  const store = kv(env);
  if (store && typeof store.put === "function") {
    let b64 = "";
    const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    if (typeof Buffer !== "undefined") b64 = Buffer.from(u8).toString("base64");
    else {
      let s = "";
      for (let i = 0; i < u8.length; i++) s += String.fromCharCode(u8[i]);
      b64 = btoa(s);
    }
    await store.put(KV_KEY, JSON.stringify({ b64, tipo, takenAt: meta, bytes: u8.byteLength }));
  }
  return meta;
}

export async function onRequestGet({ request, env, fetchImpl, authImpl }) {
  const ok = authImpl ? await authImpl(request, env) : await sesionConsejero(request, env, fetchImpl);
  if (!ok) return texto("Acceso restringido", 401);
  const url = new URL(request.url);
  const frame = (await leerCache()) || (await leerKv(env));
  if (url.searchParams.get("meta") === "1") {
    if (!frame) return json({ ok: true, hayFrame: false, takenAt: null }, 200);
    return json({ ok: true, hayFrame: true, takenAt: frame.takenAt, bytes: frame.bytes.byteLength }, 200);
  }
  if (!frame) return texto("Sin frame", 404);
  return new Response(frame.bytes, {
    status: 200,
    headers: {
      "content-type": frame.tipo || "image/jpeg",
      "x-ojos-taken-at": frame.takenAt || "",
      ...PRIVADO,
    },
  });
}

export async function onRequestPut({ request, env }) {
  return onRequestPost({ request, env });
}

function igualesOjos(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || !a || a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

function candToken(request) {
  const auth = String(request.headers.get("Authorization") || "");
  return (auth.startsWith("Bearer ") ? auth.slice(7) : request.headers.get("X-Council-Token") || "").trim();
}

export async function onRequestPost({ request, env }) {
  const cand = candToken(request);
  const ojos = String((env && env.OJOS_REMOTOS_TOKEN) || "").trim();
  const porOjos = !!(ojos && igualesOjos(ojos, cand));
  if (!porOjos) {
    const tok = tokenMaquina(request, env);
    if (tok === null && !ojos) return texto("Escritura cerrada: falta el token de máquina en el proyecto", 503);
    if (!tok) return texto("No autorizado", 401);
  }
  const typo = String(request.headers.get("content-type") || "image/jpeg").split(";")[0].trim();
  if (!TIPOS.test(typo)) return texto("Solo image/jpeg", 415);
  const buf = new Uint8Array(await request.arrayBuffer());
  if (!buf.byteLength) return texto("Frame vacío", 400);
  if (buf.byteLength > MAX_FRAME) return texto("Frame demasiado grande", 413);
  const taken = String(request.headers.get("x-ojos-taken-at") || new Date().toISOString()).slice(0, 40);
  const saved = await guardarFrame(env, buf, "image/jpeg", taken);
  return json({ ok: true, takenAt: saved, bytes: buf.byteLength }, 200);
}
