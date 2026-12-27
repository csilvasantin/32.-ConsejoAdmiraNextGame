/**
 * POST /api/musicologo/identificar — soporte de servidor para El Musicólogo de Win95.
 * 1) Si recibe { streamUrl } (https público), consulta cabeceras ICY (icy-name / StreamTitle)
 *    con timeout y límite de bytes estrictos.
 * 2) Si recibe { audioBase64 } y env.AUDD_API_TOKEN está configurado, consulta AudD.
 * Nunca inventa canciones: si no hay metadatos ni proveedor configurado, responde ok:false.
 */
import { verificar, leerCookie } from "../../_puerta.js";
import { vigente as vigenteDispositivo } from "../../_dispositivos.js";
import { emailGoogle } from "../../../chat-hilo-lib.mjs";
import { limpiarTituloArchivo } from "../../../win95-musicologo-lib.mjs";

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
  // 24-dic-2026: misma sesión que /escuchar; el AdmiraNeXT entra en Win95 con su cookie de dispositivo vigente.
  const d = await verificar(env && env.PUERTA_FIRMA, leerCookie(request), undefined, { dispositivo: true });
  if (d && d.t === "dispositivo") return await vigenteDispositivo(env, d);
  if (d) return true;
  return !!(await emailGoogle(request, env));
}

function urlStreamSegura(raw) {
  try {
    const u = new URL(String(raw || "").trim());
    if (u.protocol !== "https:") return "";
    const h = u.hostname.toLowerCase();
    if (h === "localhost" || h === "127.0.0.1" || h === "::1" || /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.)/.test(h)) return "";
    return u.toString();
  } catch {
    return "";
  }
}

export async function onRequestPost({ request, env }) {
  if (!(await autorizado(request, env))) return json({ ok: false, error: "sesion" }, 401);

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ ok: false, error: "json" }, 400);
  }

  if (body && body.streamUrl) {
    const url = urlStreamSegura(body.streamUrl);
    if (!url) return json({ ok: false, motivo: "url-no-permitida" }, 400);
    try {
      const up = await fetch(url, {
        method: "GET",
        headers: { "Icy-MetaData": "1", "User-Agent": "admira.live-musicologo/1.0" },
        signal: AbortSignal.timeout(4000),
      });
      const icyName = (up.headers.get("icy-name") || "").trim();
      const metaInt = Number(up.headers.get("icy-metaint") || 0);
      let streamTitle = "";
      if (up.body && metaInt > 0 && metaInt <= 131072) {
        const reader = up.body.getReader();
        const chunks = [];
        let total = 0;
        const limit = metaInt + 4096;
        while (total < limit) {
          const { done, value } = await reader.read();
          if (done || !value) break;
          chunks.push(value);
          total += value.byteLength;
        }
        try { await reader.cancel(); } catch { /* noop */ }
        const buf = new Uint8Array(total);
        let off = 0;
        for (const c of chunks) { buf.set(c, off); off += c.byteLength; }
        if (buf.length > metaInt) {
          const len = buf[metaInt] * 16;
          if (len > 0 && metaInt + 1 + len <= buf.length) {
            const metaText = new TextDecoder("utf-8", { fatal: false }).decode(buf.subarray(metaInt + 1, metaInt + 1 + len));
            const m = metaText.match(/StreamTitle='([^']+)'/i);
            if (m && m[1]) streamTitle = m[1].trim();
          }
        }
      } else if (up.body) {
        try { await up.body.cancel(); } catch { /* noop */ }
      }
      if (streamTitle) {
        const parsed = limpiarTituloArchivo(streamTitle);
        if (parsed.titulo) {
          return json({ ok: true, fuente: "icy", titulo: parsed.titulo, artista: parsed.artista, album: icyName });
        }
      }
      return json({ ok: false, motivo: "stream-sin-metadatos", estacion: icyName });
    } catch {
      return json({ ok: false, motivo: "stream-no-accesible" });
    }
  }

  if (body && body.audioBase64) {
    const token = env && env.AUDD_ACTIVA === "1" && env.AUDD_API_TOKEN; // apagada: solo soluciones gratuitas (Carlos, 27-12-2026)
    if (!token) return json({ ok: false, motivo: "sin-proveedor" });
    try {
      const form = new FormData();
      form.append("api_token", token);
      form.append("audio", String(body.audioBase64));
      const r = await fetch("https://api.audd.io/", { method: "POST", body: form, signal: AbortSignal.timeout(8000) });
      const data = await r.json();
      if (data && data.status === "success" && data.result && data.result.title) {
        return json({
          ok: true,
          fuente: "audd",
          titulo: data.result.title,
          artista: data.result.artist || "",
          album: data.result.album || "",
          fecha: data.result.release_date || "",
        });
      }
      return json({ ok: false, motivo: "no-reconocida" });
    } catch {
      return json({ ok: false, motivo: "error-proveedor" });
    }
  }

  return json({ ok: false, motivo: "sin-datos" }, 400);
}
