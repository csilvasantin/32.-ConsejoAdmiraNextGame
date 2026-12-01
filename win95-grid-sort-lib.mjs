/**
 * win95-grid-sort-lib.mjs — cabezales de retículas informativas en Win95.
 * Clic en la columna ordena asc/desc (▲/▼), según el typo (texto, número, fecha)
 * y se recuerda por retícula en localStorage. Carlos, 1-dic-2026.
 */
export const STORAGE_KEY = "win95-grid-sort";

/** Tipo de columna por el título (y, si hace falta, por una muestra). */
export function tipoColumna(nombre, muestra) {
  const n = String(nombre || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  if (/recibido|enviada|enviado|inicio|fin|fecha|date|eliminacion|hora|cuando|mtime/.test(n)) return "date";
  if (/^(#|n)$|tamano|tama[nñ]o|size|numero|bitrate|duracion|progreso|velocidad|peso|\bkb\b|\bmb\b/.test(n)) return "number";
  if (typeof muestra === "number" && Number.isFinite(muestra)) return "number";
  if (muestra instanceof Date) return "date";
  return "text";
}

function parseFecha(v) {
  if (v == null || v === "" || v === "—") return null;
  if (typeof v === "number" && Number.isFinite(v)) return v > 0 ? v : null;
  if (v instanceof Date) {
    const t = v.getTime();
    return Number.isFinite(t) ? t : null;
  }
  const s = String(v).trim();
  if (!s || s === "—") return null;
  const iso = Date.parse(s);
  if (Number.isFinite(iso)) return iso;
  const dmy = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
  if (dmy) {
    const dd = +dmy[1], mm = +dmy[2] - 1, yy = +dmy[3] < 100 ? 1900 + +dmy[3] : +dmy[3];
    const hh = dmy[4] != null ? +dmy[4] : 0, mi = dmy[5] != null ? +dmy[5] : 0, ss = dmy[6] != null ? +dmy[6] : 0;
    const t = Date.UTC(yy, mm, dd, hh - 1, mi, ss); // Europe/Madrid invierno UTC+1 aproximado; solo para ordenar
    return Number.isFinite(t) ? t : null;
  }
  const hm = s.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
  if (hm) return ((+hm[1]) * 3600 + (+hm[2]) * 60 + (hm[3] ? +hm[3] : 0)) * 1000;
  return null;
}

function parseNumero(v) {
  if (v == null || v === "" || v === "—") return null;
  if (typeof v === "number" && Number.isFinite(v)) return v;
  const s = String(v).trim().replace(/\s/g, "").replace(",", ".");
  const n = parseFloat(s.replace(/[^\d.\-]/g, ""));
  return Number.isFinite(n) ? n : null;
}

/** Valor comparable, o null si está vacío. */
export function valorOrden(v, tipo) {
  const t = tipo || "text";
  if (t === "date") return parseFecha(v);
  if (t === "number") return parseNumero(v);
  if (v == null) return null;
  const s = String(v).trim();
  return (!s || s === "—") ? null : s;
}

/** Compara dos valores. Los vacíos van al final, tanto en asc como en desc. */
export function comparar(a, b, tipo, dir) {
  const d = dir < 0 ? -1 : 1;
  const va = valorOrden(a, tipo);
  const vb = valorOrden(b, tipo);
  const emptyA = va == null;
  const emptyB = vb == null;
  if (emptyA && emptyB) return 0;
  if (emptyA) return 1;
  if (emptyB) return -1;
  let cmp = 0;
  if (tipo === "text") cmp = String(va).localeCompare(String(vb), "es", { sensitivity: "base", numeric: true });
  else cmp = va < vb ? -1 : (va > vb ? 1 : 0);
  return d < 0 ? -cmp : cmp;
}

/**
 * Ordena una copia de las filas.
 * `valor(fila, key)` extrae el campo; si falta, se usa fila[key].
 * `desempate(a, b)` (opcional) resuelve los empates, siempre igual en asc y desc (p. ej. lo más reciente primero).
 */
export function ordenarFilas(filas, opts) {
  const o = opts || {};
  const key = o.key;
  const dir = o.dir < 0 ? -1 : 1;
  const list = Array.isArray(filas) ? filas.slice() : [];
  if (!key) return list;
  const primer = list.length ? (typeof o.valor === "function" ? o.valor(list[0], key) : list[0][key]) : null;
  const tipo = o.tipo || tipoColumna(key, primer);
  list.sort((a, b) => {
    const va = typeof o.valor === "function" ? o.valor(a, key) : (a ? a[key] : null);
    const vb = typeof o.valor === "function" ? o.valor(b, key) : (b ? b[key] : null);
    const c = comparar(va, vb, tipo, dir);
    // Empate (p. ej. casi todo «De: Jobs»): sin desempate el orden no parece cambiar al pulsar el cabezal.
    if (c === 0 && typeof o.desempate === "function") return o.desempate(a, b) || 0;
    return c;
  });
  return list;
}

export function leerOrden(gridId, def) {
  if (!gridId) return def && def.key ? { key: String(def.key), dir: def.dir < 0 ? -1 : 1 } : null;
  try {
    const raw = (typeof localStorage !== "undefined" && localStorage.getItem(STORAGE_KEY)) || "";
    const all = raw ? JSON.parse(raw) : {};
    const s = all && all[gridId];
    if (s && s.key) return { key: String(s.key), dir: s.dir < 0 ? -1 : 1 };
  } catch (e) { /* bóveda llena o JSON roto: se usa el valor por defecto */ }
  return def && def.key ? { key: String(def.key), dir: def.dir < 0 ? -1 : 1 } : null;
}

export function guardarOrden(gridId, sort) {
  if (!gridId || !sort || !sort.key) return sort;
  try {
    if (typeof localStorage === "undefined") return sort;
    const raw = localStorage.getItem(STORAGE_KEY) || "{}";
    const all = JSON.parse(raw) || {};
    all[gridId] = { key: String(sort.key), dir: sort.dir < 0 ? -1 : 1 };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
  } catch (e) { /* ignore quota */ }
  return { key: String(sort.key), dir: sort.dir < 0 ? -1 : 1 };
}

/** Primer clic de una columna: ascendente; si ya era esa, invierte. */
export function alternarOrden(actual, key) {
  const k = String(key || "");
  if (!k) return actual || null;
  if (actual && actual.key === k) return { key: k, dir: actual.dir < 0 ? 1 : -1 };
  return { key: k, dir: 1 };
}

export function flechaOrden(titulo, sort) {
  const t = String(titulo || "");
  if (!sort || sort.key !== t) return t;
  return t + (sort.dir < 0 ? " ▼" : " ▲");
}
