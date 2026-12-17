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
 * Clones servidos desde el Mac Studio (tipo «mac», 12-dic-2026): en vez de voice_id de xAI llevan tipo: "mac" y
 * voz (nombre de la voz en el servidor AdmiraVoces del Mac Studio: Chatterbox Multilingual en local, publicado por
 * Cloudflare Tunnel en voz.admira.live con secreto compartido). tts.js lo llama con ADMIRA_VOZ_MAC_URL/SECRET y, si
 * falla o tarda, cae a la voz de serie de Grok. El clon de xAI no está disponible en nuestra región.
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

export const TIPOS_CLON = Object.freeze(["xai", "mac"]);

export const VOCES_REALES = Object.freeze({
  "carlos-silva": Object.freeze({
    tipo: "mac",
    voz: "carlos",
    estado: "activa",
    consentimiento: Object.freeze({
      tipo: "propia",
      quien: "Carlos Silva Santin",
      fecha: "2026-12-12",
      nota: "Su propia voz. Grabó un guion de ~2 min y lo envió por chat el 12-dic-2026 explícitamente para clonarla; activada por él el mismo día (servidor del Mac Studio).",
    }),
  }),
});

/** ¿El consentimiento está completo? */
export function consentimientoValido(c) {
  return !!(c && TIPOS_CONSENTIMIENTO.includes(c.tipo) && String(c.quien || "").trim() && /^\d{4}-\d{2}-\d{2}$/.test(String(c.fecha || "")));
}

/**
 * Clon activo del consejero (por slug), o null. Solo si estado «activa», consentimiento completo y:
 *   · tipo «xai» (por defecto): voice_id con forma de id → { voice_id }
 *   · tipo «mac»: voz con forma de nombre → { tipo: "mac", voz }
 * `mapa` se puede inyectar (tests); por defecto VOCES_REALES.
 */
export function resolverReal(slug, mapa) {
  const m = mapa || VOCES_REALES;
  const e = m && Object.prototype.hasOwnProperty.call(m, slug) ? m[slug] : null;
  if (!e || e.estado !== "activa") return null;
  if (e.tipo === "mac") {
    const voz = String(e.voz || "");
    if (!/^[a-z0-9-]{2,32}$/.test(voz)) return null;
    if (!consentimientoValido(e.consentimiento)) return null;
    return { tipo: "mac", voz };
  }
  if (e.tipo && e.tipo !== "xai") return null;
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
