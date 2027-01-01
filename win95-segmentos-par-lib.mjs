/**
 * Segmentos heredados de una copia de formato alterno (etiqueta par-<id>) a partir de su original (Carlos, 1-ene-2027).
 * Lee el índice de El Musicólogo del original; si no lo tiene, sus capítulos del Stock o de YouTube.
 */
import { PREFIJO_KV, normalizarIndice } from "./win95-musicologo-indice-lib.mjs";
import { idYoutubeDe } from "./win95-musicologo-capitulos-lib.mjs";

const STOCK = "https://stock.admira.store/stock/";
const r2 = (n) => Math.round(n * 100) / 100;
const positivo = (...vs) => { for (const v of vs) { const n = Number(v); if (Number.isFinite(n) && n > 0) return n; } return 0; };

export function duracionMetaSeg(m) {
  return m ? positivo(m.durationSeconds, m.duracionSeg, m.duracion, m.validacion && m.validacion.duracion) : 0;
}

export function paresDe(meta, id = "") {
  const tags = meta && Array.isArray(meta.tags) ? meta.tags.map(String) : [];
  const out = [];
  for (const t of tags) {
    const m = /^#?par-([A-Za-z0-9][A-Za-z0-9_-]{2,79})$/.exec(t.trim());
    if (m && m[1] !== id && !out.includes(m[1])) out.push(m[1]);
  }
  return out;
}

/** Lee solo unas pocas cabeceras del MP4 (mvhd) para saber la duración del original sin descargar el vídeo. */
export async function duracionMp4(f, id, meta) {
  const ext = meta && /^[a-z0-9]{2,4}$/i.test(String(meta.ext || "")) ? String(meta.ext) : "mp4";
  if (!/^(mp4|m4v|mov|m4a)$/i.test(ext)) return 0;
  const url = STOCK + encodeURIComponent(id) + "/asset." + ext;
  try {
    let off = 0;
    for (let n = 0; n < 8; n++) {
      const r = await f(url, { headers: { range: "bytes=" + off + "-" + (off + 511) }, credentials: "omit", redirect: "manual", signal: AbortSignal.timeout(6000) });
      if (r.status !== 206) { try { await r.body?.cancel(); } catch {} return 0; }
      const b = new Uint8Array(await r.arrayBuffer());
      const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
      let p = 0, siguiente = -1;
      while (p + 8 <= b.length) {
        let size = v.getUint32(p);
        const type = String.fromCharCode(b[p + 4], b[p + 5], b[p + 6], b[p + 7]);
        let head = 8;
        if (size === 1) { if (p + 16 > b.length) break; size = Number(v.getBigUint64(p + 8)); head = 16; }
        if (size < head) return 0;
        if (type === "moov") { p += head; if (p + 8 > b.length) { siguiente = off + p; break; } continue; }
        if (type === "mvhd") {
          const q = p + head;
          if (q + 20 > b.length) return 0;
          const ver = b[q];
          if (ver === 1) {
            if (q + 32 > b.length) return 0;
            const ts = v.getUint32(q + 20), d = Number(v.getBigUint64(q + 24));
            return ts > 0 && d > 0 ? d / ts : 0;
          }
          const ts = v.getUint32(q + 12), d = v.getUint32(q + 16);
          return ts > 0 && d > 0 && d !== 0xffffffff ? d / ts : 0;
        }
        p += size;
        if (p + 8 > b.length) { siguiente = off + p; break; }
      }
      if (siguiente < 0 || siguiente <= off) return 0;
      off = siguiente;
    }
  } catch {}
  return 0;
}

export function normalizarSegmentos(canciones) {
  return (Array.isArray(canciones) ? canciones : [])
    .filter((x) => x && Number.isFinite(Number(x.inicioSeg)) && Number(x.inicioSeg) >= 0)
    .sort((a, b) => Number(a.inicioSeg) - Number(b.inicioSeg))
    .map((x) => ({
      titulo: [String(x.titulo || "Segmento"), x.artista ? String(x.artista) : ""].filter(Boolean).join(" — ").slice(0, 180),
      inicio: r2(Number(x.inicioSeg)),
      fin: x.finSeg != null && !x.finEstimado && Number(x.finSeg) > Number(x.inicioSeg) ? r2(Number(x.finSeg)) : null,
    }));
}

/** Busca los capítulos en la cadena de originales enlazada por par-<id>, con límite y sin ciclos. */
export async function segmentosDePar({ id, meta, store, f, traer, capitulosDeContenido }) {
  if (!meta) return null;
  const vistos = new Set([String(id)]);
  let cola = paresDe(meta, String(id));
  for (let pasos = 0; cola.length && pasos < 4; pasos++) {
    const oid = cola.shift();
    if (vistos.has(oid)) continue;
    vistos.add(oid);
    let idx = null;
    if (store) {
      try {
        const raw = await store.get(PREFIJO_KV + oid);
        if (raw) idx = normalizarIndice(typeof raw === "string" ? JSON.parse(raw) : raw, oid);
      } catch {}
    }
    let om = null;
    try { om = await traer(f, STOCK + oid + "/meta.json", 8000); } catch {}
    if (om && om.oculto) continue;
    let canciones = idx && idx.canciones.length >= 2 ? idx.canciones : [];
    let fuente = "indice";
    if (canciones.length < 2 && om) {
      const propias = Array.isArray(om.chapters) ? om.chapters : Array.isArray(om.capitulos) ? om.capitulos : [];
      if (propias.length >= 2) {
        canciones = propias.map((x) => ({ titulo: x.titulo || x.title, inicioSeg: Number(x.inicio ?? x.inicioSeg ?? x.start_time), finSeg: x.fin ?? x.finSeg ?? x.end_time ?? null }));
        fuente = "stock";
      } else if (idYoutubeDe(om.prompt) || idYoutubeDe(om.comment) || idYoutubeDe(om.externalRef) || idYoutubeDe(om.externalIdOrigen)) {
        try {
          const r = await capitulosDeContenido(oid, f);
          const caps = (r && r.capitulos) || [];
          canciones = caps.map((x, i) => ({
            titulo: String(x.titulo || "").replace(/^[0-9]{1,3}[.)]+[ ]*/, "").trim(),
            inicioSeg: Number(x.inicio),
            finSeg: i + 1 < caps.length ? Number(caps[i + 1].inicio) : null,
          }));
          fuente = "youtube";
        } catch { canciones = []; }
      }
    }
    const segmentos = normalizarSegmentos(canciones);
    if (segmentos.length >= 2) {
      let duracionOriginal = duracionMetaSeg(om) || await duracionMp4(f, oid, om);
      if (!duracionOriginal) duracionOriginal = positivo(idx && idx.duracionSeg);
      if (!duracionOriginal && segmentos[segmentos.length - 1].fin > 0) duracionOriginal = Number(segmentos[segmentos.length - 1].fin);
      return { origen: oid, fuente: "par-" + fuente, segmentos, duracionOriginal, tags: Array.isArray(meta.tags) ? meta.tags.map(String) : [] };
    }
    for (const p of paresDe(om, oid)) if (!vistos.has(p) && !cola.includes(p)) cola.push(p);
  }
  return null;
}

/** Recorte explícito en el título de la copia: «… · 68.273–120.074 s · …». */
export function recorteDe(meta) {
  const t = String((meta && (meta.title || meta.titulo)) || "");
  const m = /(?:^|·)\s*(\d+(?:\.\d+)?)\s*[–—-]\s*(\d+(?:\.\d+)?)\s*s\s*(?:·|$)/.exec(t);
  if (!m) return null;
  const inicio = Number(m[1]), fin = Number(m[2]);
  return Number.isFinite(inicio) && Number.isFinite(fin) && fin > inicio ? { inicio, fin } : null;
}

/**
 * Ajusta los tiempos del original a la copia. Un recorte indicado desplaza los tiempos;
 * si cambia la duración de todo el vídeo, los escala proporcionalmente.
 */
export function ajustarSegmentosPar(par, duracionCopia) {
  if (!par || !Array.isArray(par.segmentos)) return [];
  const segs = par.segmentos;
  const copia = positivo(duracionCopia, par.duracionCopia);
  const original = positivo(par.duracionOriginal);
  let lista = segs.map((s, i) => ({
    ...s,
    fin: s.fin != null ? s.fin : i + 1 < segs.length ? segs[i + 1].inicio : original > s.inicio ? original : null,
  }));
  const rec = par.recorte;
  if (rec) {
    const largo = rec.fin - rec.inicio;
    const k = copia && Math.abs(copia - largo) > 1.5 ? copia / largo : 1;
    lista = lista
      .filter((s) => s.inicio < rec.fin && (s.fin == null || s.fin > rec.inicio))
      .map((s) => ({ ...s, inicio: r2(Math.max(0, s.inicio - rec.inicio) * k), fin: r2((Math.min(rec.fin, s.fin == null ? rec.fin : s.fin) - rec.inicio) * k) }));
  } else if (copia && original && Math.abs(copia - original) > 1) {
    const k = copia / original;
    lista = lista.map((s, i) => ({ ...s, inicio: r2(s.inicio * k), fin: s.fin != null ? r2(i === lista.length - 1 && Math.abs(s.fin - original) <= 1 ? copia : s.fin * k) : null }));
  }
  if (copia) lista = lista.filter((s) => s.inicio < copia).map((s) => ({ ...s, fin: s.fin != null ? Math.min(s.fin, copia) : copia }));
  return lista.filter((s) => s.fin == null || s.fin > s.inicio);
}
