/**
 * Voces REALES (clonadas) de los consejeros de admira.live. Modo «Voz: Real» (12-dic-2026, Carlos t35u/t36u).
 *
 * Mapa slug → { voice_id, estado, consentimiento }. VACÍO de momento: mientras un consejero no tenga aquí un clon
 * ACTIVO, el modo «Real» usa su voz de serie de Grok (consejeros-voces-grok.mjs → VOCES_GROK), y si xAI falla, la voz
 * del navegador. El servidor (functions/api/consejo/tts.js) es el único que lee este fichero.
 *
 * Reglas para añadir una entrada:
 *   · voice_id: el id de 8 caracteres de una voz propia de xAI (consola → Voces → Copiar Voice ID).
 *   · estado: «pendiente» (creada, sin revisar), «activa» (se usa) o «desactivada».
 *   · consentimiento: OBLIGATORIO para que la voz se use. Solo se clona la voz de quien lo autoriza por escrito
 *     (la propia de Carlos, o una persona que firma). Sin consentimiento completo la entrada se ignora.
 *     { tipo: «propia» | «autorizada-por-escrito», quien: «nombre de quien autoriza», fecha: «AAAA-MM-DD», nota: «dónde consta» }
 *
 * Ejemplo (NO activo, solo documenta la forma):
 *   "carlos-silva": {
 *     voice_id: "abcd1234",
 *     estado: "activa",
 *     consentimiento: { tipo: "propia", quien: "Carlos Silva Santin", fecha: "2026-12-12", nota: "su propia voz" },
 *   },
 */
export const ESTADOS = Object.freeze(["pendiente", "activa", "desactivada"]);
export const TIPOS_CONSENTIMIENTO = Object.freeze(["propia", "autorizada-por-escrito"]);

export const VOCES_REALES = Object.freeze({});

/** ¿El consentimiento está completo? */
export function consentimientoValido(c) {
  return !!(c && TIPOS_CONSENTIMIENTO.includes(c.tipo) && String(c.quien || "").trim() && /^\d{4}-\d{2}-\d{2}$/.test(String(c.fecha || "")));
}

/**
 * Clon activo del consejero (por slug), o null. Solo si estado «activa», voice_id con forma de id y consentimiento completo.
 * `mapa` se puede inyectar (tests); por defecto VOCES_REALES.
 */
export function resolverReal(slug, mapa) {
  const m = mapa || VOCES_REALES;
  const e = m && Object.prototype.hasOwnProperty.call(m, slug) ? m[slug] : null;
  if (!e || e.estado !== "activa") return null;
  const id = String(e.voice_id || "");
  if (!/^[A-Za-z0-9_-]{4,64}$/.test(id)) return null;
  if (!consentimientoValido(e.consentimiento)) return null;
  return { voice_id: id };
}

/** Resumen público sin ids (para diagnóstico): qué consejeros tienen clon activo. */
export function consejerosConClon(mapa) {
  const m = mapa || VOCES_REALES;
  return Object.keys(m).filter((k) => resolverReal(k, m));
}
