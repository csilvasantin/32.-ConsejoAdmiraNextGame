/**
 * Etiquetas de una idea del Mac 1984 (Carlos, 13-dic-2026 12:34): la caja «Tags» enseña todas las etiquetas del contenido y deja
 * añadir nuevas para que el reparto de la idea (responsable, colaboradores, misión) se rehaga solo.
 *
 * Dónde viven: las etiquetas de la pieza están en el Stock de admira.studio (stock.admira.store/stock/index.json) y este sitio solo
 * puede LEERLAS (no hay ninguna API de escritura de etiquetas del Stock en admira.live y no se escribe fuera). Las que se añaden
 * desde la caja se guardan en el propio KV de admira.live (win95:idea-tags:v1), por pieza, y se SUMAN a las del Stock cuando se
 * decide el responsable (disparoPieza las lee igual que las del Stock: «#ideaWoz» manda). Nunca se tocan las del Stock.
 * Lógica pura (sin red ni DOM).
 */
import { hashtagsEscritos, leerEtiqueta, norm, CONSEJEROS } from "./win95-idea-tag-lib.mjs";

export const KV_KEY = "win95:idea-tags:v1";
export const MAX_POR_PIEZA = 30;
export const MAX_PIEZAS = 800;
export const ID_RE = /^[A-Za-z0-9_-]{4,80}$/;
export const TAG_RE = /^[\p{L}\p{N}_-]{2,40}$/u;

export function estadoVacio() { return { v: 1, piezas: {}, orden: [], actualizado: 0 }; }
export function normalizarEstado(raw) {
  let d = raw;
  if (typeof raw === "string") { try { d = JSON.parse(raw); } catch { d = null; } }
  const out = estadoVacio();
  if (!d || typeof d !== "object") return out;
  const pz = d.piezas && typeof d.piezas === "object" ? d.piezas : {};
  for (const [k, p] of Object.entries(pz)) {
    if (!ID_RE.test(k) || !p || typeof p !== "object") continue;
    const seen = new Set(); const tags = [];
    for (const t of Array.isArray(p.tags) ? p.tags : []) {
      const x = t && typeof t === "object" ? t : { tag: t };
      const tag = limpiarTag(x.tag);
      if (!tag || seen.has(norm(tag))) continue;
      seen.add(norm(tag)); tags.push({ tag, en: Number(x.en) || 0, por: String(x.por || "").slice(0, 80) });
    }
    if (tags.length) out.piezas[k] = { tags: tags.slice(0, MAX_POR_PIEZA) };
  }
  out.orden = (Array.isArray(d.orden) ? d.orden : []).map(String).filter((k) => out.piezas[k]);
  for (const k of Object.keys(out.piezas)) if (!out.orden.includes(k)) out.orden.push(k);
  out.actualizado = Number(d.actualizado) || 0;
  return out;
}

/** «#ideaWoz» / " ideaWoz " → «ideaWoz» (2-40 letras, cifras, «_» o «-»); si no vale, "". */
export function limpiarTag(raw) {
  const t = String(raw == null ? "" : raw).normalize("NFC").replace(/^[\s#]+/, "").trim();
  return TAG_RE.test(t) ? t : "";
}

/** Añade una etiqueta a una pieza. → { estado, ok, motivo?, tag } (no duplica, ni con otra mayúscula; tope por pieza). */
export function anadir(estadoIn, id, tagRaw, { ahora = 0, por = "", yaEnStock = [] } = {}) {
  const st = normalizarEstado(JSON.parse(JSON.stringify(estadoIn || estadoVacio())));
  if (!ID_RE.test(String(id))) return { estado: st, ok: false, motivo: "pieza" };
  const tag = limpiarTag(tagRaw);
  if (!tag) return { estado: st, ok: false, motivo: "etiqueta: 2 a 40 letras, cifras, «_» o «-»" };
  if (yaEnStock.some((t) => norm(String(t).replace(/^#/, "")) === norm(tag))) return { estado: st, ok: false, motivo: "esa etiqueta ya la tiene la pieza", tag };
  const p = st.piezas[id] || (st.piezas[id] = { tags: [] });
  if (p.tags.some((x) => norm(x.tag) === norm(tag))) return { estado: st, ok: false, motivo: "esa etiqueta ya está añadida", tag };
  if (p.tags.length >= MAX_POR_PIEZA) return { estado: st, ok: false, motivo: "máximo " + MAX_POR_PIEZA + " etiquetas añadidas por pieza" };
  p.tags.push({ tag, en: ahora, por: String(por || "").slice(0, 80) });
  if (!st.orden.includes(id)) st.orden.push(id);
  while (st.orden.length > MAX_PIEZAS) delete st.piezas[st.orden.shift()];
  st.actualizado = ahora;
  return { estado: st, ok: true, tag };
}

/** Quita una etiqueta AÑADIDA aquí (las del Stock no se tocan). → { estado, ok, motivo? } */
export function quitar(estadoIn, id, tagRaw, { ahora = 0 } = {}) {
  const st = normalizarEstado(JSON.parse(JSON.stringify(estadoIn || estadoVacio())));
  const p = st.piezas[id];
  const k = norm(limpiarTag(tagRaw));
  if (!p || !k || !p.tags.some((x) => norm(x.tag) === k)) return { estado: st, ok: false, motivo: "esa etiqueta no se añadió desde aquí (las del Stock no se pueden quitar)" };
  p.tags = p.tags.filter((x) => norm(x.tag) !== k);
  if (!p.tags.length) { delete st.piezas[id]; st.orden = st.orden.filter((x) => x !== id); }
  st.actualizado = ahora;
  return { estado: st, ok: true };
}

/** Etiquetas añadidas de una pieza (solo los textos). */
export function extrasDe(estado, id) { const p = estado && estado.piezas && estado.piezas[id]; return p ? p.tags.map((x) => x.tag) : []; }

/** Pieza del Stock con las etiquetas añadidas sumadas a las suyas (con «#», como las escritas a mano). */
export function conExtras(item, extras) {
  const base = item && typeof item === "object" ? item : {};
  const add = (Array.isArray(extras) ? extras : []).map((t) => "#" + String(t).replace(/^#/, ""));
  return add.length ? { ...base, tags: [...(Array.isArray(base.tags) ? base.tags : []), ...add] } : base;
}

/**
 * Todas las etiquetas del contenido, para enseñarlas → [{ tag, origen: "stock"|"añadida", consejero }]
 * (las del Stock: sus tags y los #hashtags de su comentario/título; luego las añadidas). Sin repetir.
 */
export function listarTags(item, extras = []) {
  const out = []; const visto = new Set();
  const poner = (raw, origen) => {
    const t = String(raw == null ? "" : raw).replace(/^[\s#]+/, "").trim();
    if (!t || visto.has(norm(t))) return;
    visto.add(norm(t));
    const r = leerEtiqueta(t);
    const c = r && r.consejero ? CONSEJEROS.find((x) => x.id === r.consejero) : null;
    out.push({ tag: t, origen, consejero: c ? c.persona : "" });
  };
  for (const t of (item && Array.isArray(item.tags)) ? item.tags : []) poner(t, "stock");
  if (item) for (const h of hashtagsEscritos(item)) poner(h, "stock");
  for (const t of extras) poner(t, "añadida");
  return out;
}
