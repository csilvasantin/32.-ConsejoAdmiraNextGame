/**
 * /api/win95/sugerencias?para=<destino> — 3 misiones sugeridas para el DeepAgent elegido en «Para» del
 * «Nuevo mensaje - Misión para un DeepAgent» de la Bandeja de admira.live/windows95 (Carlos t1213u, 29-11-2026).
 * Detrás del login (cookie de la puerta o sesión de Google). Solo lectura: no crea encargos ni toca equipos.
 * Fuentes: foco del agente (KV consejo:foco:v1) · sus encargos (bandeja pública de bot.yokup.com) ·
 * mejoras a/b/c del proyecto (KV consejo:objetivos-abc:v1). Ver win95-sugerencias-lib.mjs.
 */
import { json, sesion } from "../../_lanzadera.js";
import { INBOX_PUBLICO } from "../../../consejo-comunicaciones-lib.mjs";
import { destinoArq } from "../../../win95-arquitecto-lib.mjs";
import { sugerenciasPara } from "../../../win95-sugerencias-lib.mjs";
import { contieneSecretoArq } from "../../../win95-arquitecto-lib.mjs";
import { KEY_FOCO } from "../../../consejo-foco-lib.mjs";
import { KEY_OBJETIVOS_ABC, normalizarDocumento } from "../../../consejo-objetivos-abc-lib.mjs";

const kvDe = (env) => (env && (env.CONSUMOS_KV || env.RECORTE_KV)) || null;
const llave = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "");
async function leerKV(store, k) {
  if (!store) return null;
  try { const raw = await store.get(k); return raw ? JSON.parse(raw) : null; } catch (e) { return null; }
}

export async function onRequestGet({ request, env, fetchImpl }) {
  const f = fetchImpl || fetch;
  const s = await sesion(request, env, f);
  if (!s.ok) return json({ ok: false, error: s.error }, s.status);
  const para = new URL(request.url).searchParams.get("para") || "";
  const destino = destinoArq(para);
  if (!destino) return json({ ok: false, error: "destinatario no válido" }, 400);
  const store = kvDe(env);
  const [bandeja, focos, objetivosRaw] = await Promise.all([
    f(INBOX_PUBLICO + "?" + new URLSearchParams({ persona: destino.persona }), {
      headers: { accept: "application/json", "user-agent": "admira.live-win95-sugerencias" }, signal: AbortSignal.timeout(8000),
    }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
    leerKV(store, KEY_FOCO),
    leerKV(store, KEY_OBJETIVOS_ABC),
  ]);
  const encargos = bandeja && Array.isArray(bandeja.items) ? bandeja.items : (bandeja && Array.isArray(bandeja.encargos) ? bandeja.encargos : []);
  const fk = focos && focos.focos ? Object.keys(focos.focos).find((k) => llave(k) === llave(destino.persona)) : null;
  const objetivos = objetivosRaw ? normalizarDocumento(objetivosRaw) : null;
  const r = sugerenciasPara(destino.id, { encargos, foco: fk ? focos.focos[fk] : null, objetivos });
  const avisos = [];
  if (!bandeja) avisos.push("La bandeja de encargos no ha respondido: sugerencias sin pendientes.");
  if (!objetivos) avisos.push("Sin roadmap del día.");
  const cuerpo = { ...r, aviso: avisos.join(" "), generado: Date.now() };
  if (contieneSecretoArq(JSON.stringify(cuerpo))) return json({ ok: false, error: "respuesta retenida por precaución (posible secreto)" }, 200);
  return json(cuerpo);
}
