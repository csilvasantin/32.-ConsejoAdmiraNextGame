/**
 * POST /api/musicologo/escuchar — escucha real de El Musicólogo (#8381).
 * Cuerpo: audio/wav (PCM16 mono, 8–12 s de la salida de Winamp, ≤ 1 MB).
 * Cabeceras opcionales: x-musicologo-contexto (título del recopilatorio, URI-encoded).
 *   y x-musicologo-actual (JSON {titulo, artista} URI-encoded de la canción en pantalla: se comprueba antes de buscar otra).
 * Login obligatorio (cookie de la puerta —persona, agente, kiosco o dispositivo vigente del AdmiraNeXT— o sesión de Google). Secretos solo en Cloudflare:
 * binding AI (Whisper), XAI_API_KEY (Grok) y, si existe, AUDD_API_TOKEN (huella).
 * Nunca inventa: sin letra verificada responde { ok:false, escuchando:true }.
 */
import { verificar, leerCookie } from "../../_puerta.js";
import { vigente as vigenteDispositivo } from "../../_dispositivos.js";
import { emailGoogle } from "../../../chat-hilo-lib.mjs";
import { identificarPorEscucha } from "../../../win95-musicologo-escucha-servidor.mjs";

const MAX_BYTES = 1024 * 1024;
const HEADERS = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "private, no-store",
  "x-content-type-options": "nosniff",
  "x-robots-tag": "noindex, nofollow",
};

function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: HEADERS });
}

async function autorizado(request, env) {
  // 24-dic-2026: los AdmiraNeXT abren Win95 con su cookie de DISPOSITIVO (entrada local → /puerta/dispositivo).
  // verificar() la descarta salvo que se pida a propósito, así que El Musicólogo decía «inicia sesión» aunque
  // el equipo ya estaba dentro de Win95. Se acepta solo si el equipo sigue dado de alta (vigente, revocable).
  // El invitado (pase de admiranext.com) sigue sin aceptarse, igual que antes.
  const d = await verificar(env && env.PUERTA_FIRMA, leerCookie(request), undefined, { dispositivo: true });
  if (d && d.t === "dispositivo") return await vigenteDispositivo(env, d);
  if (d) return true;
  return !!(await emailGoogle(request, env));
}

function esWav(b) {
  return b.length > 44 && b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x41 && b[10] === 0x56 && b[11] === 0x45;
}

export async function onRequestPost({ request, env }) {
  if (!(await autorizado(request, env))) return json({ ok: false, error: "sesion" }, 401);
  const largo = Number(request.headers.get("content-length") || 0);
  if (largo > MAX_BYTES) return json({ ok: false, motivo: "fragmento-grande" }, 413);
  let bytes;
  try {
    bytes = new Uint8Array(await request.arrayBuffer());
  } catch {
    return json({ ok: false, motivo: "sin-datos" }, 400);
  }
  if (bytes.length > MAX_BYTES) return json({ ok: false, motivo: "fragmento-grande" }, 413);
  if (!esWav(bytes)) return json({ ok: false, motivo: "formato" }, 400);
  let contexto = "";
  try {
    contexto = decodeURIComponent(request.headers.get("x-musicologo-contexto") || "").slice(0, 160);
  } catch { /* sin contexto */ }
  let antes = "";
  try {
    antes = decodeURIComponent(request.headers.get("x-musicologo-oido") || "").replace(/\s+/g, " ").trim().slice(0, 400);
  } catch { /* primera consulta */ }
  let actual = null;
  try {
    const a = JSON.parse(decodeURIComponent(request.headers.get("x-musicologo-actual") || "null"));
    if (a && typeof a.titulo === "string" && a.titulo.trim()) actual = { titulo: a.titulo.trim().slice(0, 160), artista: String(a.artista || "").trim().slice(0, 160) };
  } catch { /* sin canción en pantalla */ }
  let cercanas = [];
  try {
    const c = JSON.parse(decodeURIComponent(request.headers.get("x-musicologo-cercanas") || "[]"));
    if (Array.isArray(c)) cercanas = c.filter((x) => x && typeof x.titulo === "string" && x.titulo.trim()).slice(0, 6)
      .map((x) => ({ titulo: x.titulo.trim().slice(0, 160), artista: String(x.artista || "").trim().slice(0, 160) }));
  } catch { /* sin capítulos */ }
  try {
    const r = await identificarPorEscucha({ env, bytes, contexto, actual, cercanas, antes, huella: request.headers.get("x-musicologo-huella") === "1" });
    return json(r);
  } catch {
    return json({ ok: false, motivo: "error", escuchando: true });
  }
}

export function onRequest() {
  return json({ ok: false, error: "metodo" }, 405);
}
