/**
 * GET /api/win95/sincro-philips07 — estado de la Philips07 (pareja y emisión), con sesión.
 * Las IPs y demás datos de red del signage/now nunca salen al cliente.
 */
import { sesionConsejero } from "./ojos-remotos.js";
import {
  SCREEN_CANONICAL,
  SCREEN_ALIAS,
  VIRTUAL_PLAYER,
  estadoVisible,
  redactar,
} from "../../../win95-sincro-philips07-lib.mjs";

const PRIVADO = {
  "cache-control": "private, no-store",
  "x-content-type-options": "nosniff",
  "x-robots-tag": "noindex, nofollow",
};
const json = (obj, status) => new Response(JSON.stringify(obj), {
  status,
  headers: { "content-type": "application/json; charset=utf-8", ...PRIVADO },
});

async function leerJson(fetchImpl, url) {
  try {
    const r = await fetchImpl(url, { headers: { accept: "application/json", "user-agent": "admira.live-win95-sincro" }, signal: AbortSignal.timeout(8000) });
    if (!r || !r.ok) return null;
    return await r.json();
  } catch (_) {
    return null;
  }
}

export async function onRequestGet({ request, env, fetchImpl, authImpl }) {
  const f = fetchImpl || fetch;
  const ok = authImpl ? await authImpl(request, env) : await sesionConsejero(request, env, f);
  if (!ok) return json({ ok: false, error: "unauthorized" }, 401);
  const pairing = await leerJson(f, "https://admira.tv/api/virtual-players?device=" + encodeURIComponent(SCREEN_CANONICAL));
  const nowCanon = await leerJson(f, "https://api.admira.store/signage/now?screen=" + encodeURIComponent(SCREEN_CANONICAL));
  const nowAlias = await leerJson(f, "https://api.admira.store/signage/now?screen=" + encodeURIComponent(SCREEN_ALIAS));
  const nowVirt = await leerJson(f, "https://api.admira.store/signage/now?screen=" + encodeURIComponent(VIRTUAL_PLAYER));
  const now = (nowCanon && nowCanon.item) ? nowCanon : (nowAlias && nowAlias.item) ? nowAlias : (nowVirt && nowVirt.item) ? nowVirt : (nowCanon || nowAlias || nowVirt);
  const visible = estadoVisible({
    pairing: pairing && pairing.pairing,
    now,
  });
  // Cinturón: por si el recorte de estadoVisible se quedara corto.
  return json(redactar(visible), 200);
}
