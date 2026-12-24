/**
 * El Musicólogo · índice de tiempos por contenido (24-12-2026, Carlos: «es muy importante que indexemos los tiempos a los
 * contenidos para no tener que analizar un contenido que ya hemos descargado… la primera vez hacemos un análisis continuo y
 * podemos poner cuando empiezan y acaban cada canción y la próxima vez podremos lanzar la reproducción del conjunto o de una
 * canción en concreto»).
 *
 * Cada recopilatorio descargado en Winamp (admira.tv) guarda sus canciones con inicio y fin:
 *   { idContenido, tituloContenido, duracionSeg, actualizadoEn, canciones: [{ titulo, artista, inicioSeg, finSeg, fuente, verificadoEn }] }
 * Lógica pura (sin red ni almacenamiento): la usan el servidor (/api/musicologo/indice, KV), el navegador (El Musicólogo y la
 * lista de Winamp) y las pruebas.
 */

export const PREFIJO_KV = "musicologo:indice:v1:";
export const CLAVE_LISTA_KV = "musicologo:indice:v1:__lista";
export const CLAVE_LOCAL = "admira.musicologo.indice.v1";
export const MAX_CANCIONES = 400;
export const MAX_CONTENIDOS_LISTA = 500;
/** Margen para considerar que dos detecciones son la misma canción (la escucha llega unos segundos tarde). */
export const TOLERANCIA_S = 2;
/** Duración estimada de una canción detectada por escucha cuando aún no se sabe dónde empieza la siguiente. */
export const DURACION_ESTIMADA_S = 240;

const num = (v) => { const n = Number(v); return isFinite(n) ? n : NaN; };
const txt = (v, max = 160) => String(v == null ? "" : v).replace(/\s+/g, " ").trim().slice(0, max);

/** Identificador estable y seguro para clave (stockId o, si no hay, la URL o el título). */
export function idContenidoSeguro(id) {
  const s = txt(id, 200);
  if (!s) return "";
  return s.replace(/[^A-Za-z0-9_.:-]+/g, "_").slice(0, 180);
}

/** Identificador del contenido de una pista de Winamp: stockId → id del Stock en la URL → src → título. */
export function idContenidoDePista(track) {
  const t = track || {};
  const directo = String(t.stockId || "").trim();
  if (/^[A-Za-z0-9_-]{4,80}$/.test(directo)) return directo;
  const s = String(t.src || "");
  let m = s.match(/\/stock\/([A-Za-z0-9_-]{4,80})\/asset\./i) || s.match(/\/stock\/asset\/([A-Za-z0-9_-]{4,80})/i);
  if (m) return m[1];
  if (t.localId) return idContenidoSeguro("local:" + t.localId);
  if (s) return idContenidoSeguro("src:" + s.split(/[?#]/)[0]);
  const titulo = txt((t.artist ? t.artist + " - " : "") + (t.title || t.name || ""));
  return titulo ? idContenidoSeguro("titulo:" + titulo) : "";
}

export function normalizarTitulo(s) {
  return String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\(.*?\)|\[.*?\]/g, " ").replace(/[^a-z0-9]+/g, " ").trim();
}

export function mismaCancion(a, b) {
  if (!a || !b) return false;
  const ta = normalizarTitulo(a.titulo), tb = normalizarTitulo(b.titulo);
  if (!ta || !tb) return false;
  if (ta !== tb) return false;
  const aa = normalizarTitulo(a.artista), ab = normalizarTitulo(b.artista);
  return !aa || !ab || aa === ab || aa.includes(ab) || ab.includes(aa);
}

function limpiarCancion(c, ahora) {
  if (!c || typeof c !== "object") return null;
  const titulo = txt(c.titulo);
  const inicio = num(c.inicioSeg != null ? c.inicioSeg : c.inicio);
  if (!titulo || !isFinite(inicio) || inicio < 0) return null;
  let fin = c.finSeg != null ? num(c.finSeg) : (c.fin != null ? num(c.fin) : NaN);
  if (!isFinite(fin) || fin <= inicio) fin = null;
  const fuente = /^(capitulos|escucha|manual|letra|huella)/.test(String(c.fuente || "")) ? String(c.fuente).slice(0, 24) : "escucha";
  return {
    titulo,
    artista: txt(c.artista),
    inicioSeg: Math.round(inicio * 10) / 10,
    finSeg: fin == null ? null : Math.round(fin * 10) / 10,
    finEstimado: fin == null ? true : !!c.finEstimado,
    fuente,
    verificadoEn: txt(c.verificadoEn, 40) || ahora,
  };
}

export function indiceVacio(idContenido, tituloContenido = "", duracionSeg = 0) {
  return { idContenido: idContenidoSeguro(idContenido), tituloContenido: txt(tituloContenido, 200), duracionSeg: Math.max(0, Math.round(num(duracionSeg) || 0)), actualizadoEn: "", canciones: [] };
}

export function normalizarIndice(raw, idContenido) {
  const base = indiceVacio(idContenido || (raw && raw.idContenido) || "");
  if (!raw || typeof raw !== "object") return base;
  const ahora = new Date().toISOString();
  base.tituloContenido = txt(raw.tituloContenido, 200) || base.tituloContenido;
  base.duracionSeg = Math.max(0, Math.round(num(raw.duracionSeg) || 0));
  base.actualizadoEn = txt(raw.actualizadoEn, 40);
  base.canciones = (Array.isArray(raw.canciones) ? raw.canciones : []).map((c) => limpiarCancion(c, ahora)).filter(Boolean)
    .sort((a, b) => a.inicioSeg - b.inicioSeg).slice(0, MAX_CANCIONES);
  return base;
}

/**
 * Cierra y ordena: cada canción sin fin (o con fin estimado que pisa a la siguiente) termina donde empieza la siguiente;
 * la última, si no tiene fin, acaba en la duración del contenido (si se conoce) o queda estimada.
 */
export function cerrarRangos(indice) {
  const idx = indice;
  const lista = idx.canciones.slice().sort((a, b) => a.inicioSeg - b.inicioSeg);
  for (let i = 0; i < lista.length; i++) {
    const c = lista[i];
    const sig = lista[i + 1];
    if (sig) {
      if (c.finSeg == null || c.finEstimado || c.finSeg > sig.inicioSeg) { c.finSeg = sig.inicioSeg; c.finEstimado = false; }
    } else if (idx.duracionSeg > c.inicioSeg && (c.fuente === "capitulos" || idx.duracionSeg - c.inicioSeg <= DURACION_ESTIMADA_S + 120)) {
      // Último capítulo: acaba con el contenido. Una escucha solo se cierra con la duración si lo que queda cabe en una canción.
      if (c.finSeg == null || c.finEstimado || c.finSeg > idx.duracionSeg) { c.finSeg = idx.duracionSeg; c.finEstimado = false; }
    } else if (c.finSeg != null && idx.duracionSeg > 0 && c.finSeg > idx.duracionSeg) {
      c.finSeg = idx.duracionSeg;
    } else if (c.finSeg == null) {
      c.finSeg = Math.round((c.inicioSeg + DURACION_ESTIMADA_S) * 10) / 10;
      c.finEstimado = true;
    }
    if (c.finSeg != null && c.finSeg <= c.inicioSeg) { c.finSeg = Math.round((c.inicioSeg + 1) * 10) / 10; }
  }
  idx.canciones = lista;
  return idx;
}

/**
 * Fusiona canciones nuevas en el índice.
 * - Capítulos: tiempos exactos; sustituyen a lo detectado por escucha que se solape con ellos.
 * - Escucha: si el segundo t cae dentro de la misma canción ya indexada (o justo después), extiende su rango sin duplicarla;
 *   si es otra canción, se inserta en t (retrocediendo un poco por el retraso de la escucha, sin pisar el inicio anterior)
 *   y cierra la anterior donde empieza esta.
 */
export function fusionarCanciones(indicePrevio, nuevas, meta = {}) {
  const ahora = meta.ahora || new Date().toISOString();
  const idx = normalizarIndice(indicePrevio, meta.idContenido);
  if (meta.tituloContenido) idx.tituloContenido = txt(meta.tituloContenido, 200);
  if (num(meta.duracionSeg) > 0) idx.duracionSeg = Math.round(num(meta.duracionSeg));
  const entradas = (Array.isArray(nuevas) ? nuevas : [nuevas]).map((c) => limpiarCancion(c, ahora)).filter(Boolean);
  let cambios = 0;
  for (const n of entradas) {
    if (n.fuente === "capitulos") {
      // Quita duplicados exactos del mismo capítulo y detecciones por escucha de la misma canción dentro de su rango.
      idx.canciones = idx.canciones.filter((c) => {
        if (c.fuente === "capitulos") return Math.abs(c.inicioSeg - n.inicioSeg) > 0.5;
        const dentro = c.inicioSeg >= n.inicioSeg - TOLERANCIA_S && (n.finSeg == null || c.inicioSeg < n.finSeg);
        return !(dentro && mismaCancion(c, n));
      });
      n.finEstimado = n.finSeg == null;
      idx.canciones.push(n);
      cambios++;
      continue;
    }
    const lista = idx.canciones.slice().sort((a, b) => a.inicioSeg - b.inicioSeg);
    // ¿Ya hay una canción que cubre t, o la misma canción empezó antes y sigue?
    let cubre = -1;
    for (let i = 0; i < lista.length; i++) {
      const c = lista[i];
      const fin = c.finSeg == null ? Infinity : c.finSeg;
      if (c.inicioSeg <= n.inicioSeg + TOLERANCIA_S && n.inicioSeg < fin + (c.finEstimado ? DURACION_ESTIMADA_S : TOLERANCIA_S)) cubre = i;
    }
    if (cubre >= 0 && mismaCancion(lista[cubre], n)) {
      const c = lista[cubre];
      if (n.finSeg != null && !n.finEstimado && (c.finSeg == null || c.finEstimado || n.finSeg > c.finSeg)) { c.finSeg = n.finSeg; c.finEstimado = false; }
      else if ((c.finSeg == null || c.finEstimado) && n.inicioSeg + 30 > (c.finSeg == null ? 0 : c.finSeg)) {
        // La misma canción se vuelve a detectar más tarde: se alarga su rango (estimado hasta que empiece la siguiente).
        c.finSeg = Math.round((n.inicioSeg + 30) * 10) / 10;
        c.finEstimado = true;
      }
      if (!c.artista && n.artista) c.artista = n.artista;
      c.verificadoEn = ahora;
      idx.canciones = lista;
      cambios++;
      continue;
    }
    if (cubre >= 0 && lista[cubre].fuente === "capitulos") {
      // Los capítulos mandan: una escucha distinta dentro de un capítulo exacto no lo parte.
      continue;
    }
    // Canción nueva: empieza en t (la escucha va con retraso; nunca antes del inicio de la anterior + 20 s).
    let inicio = n.inicioSeg;
    const anterior = lista.filter((c) => c.inicioSeg < n.inicioSeg).pop();
    if (anterior && cubre >= 0 && anterior === lista[cubre]) {
      inicio = Math.max(anterior.inicioSeg + 20, n.inicioSeg - 8);
    }
    inicio = Math.round(inicio * 10) / 10;
    if (cubre >= 0) {
      const c = lista[cubre];
      if (c.finSeg == null || c.finEstimado || c.finSeg > inicio) { c.finSeg = inicio; c.finEstimado = false; }
    }
    // Si ya existe la misma canción justo después (detectada antes con otro desfase), se unen.
    const siguienteIgual = lista.find((c) => c.inicioSeg >= inicio && c.inicioSeg - inicio < 30 && mismaCancion(c, n) && c.fuente !== "capitulos");
    if (siguienteIgual) { siguienteIgual.inicioSeg = Math.min(siguienteIgual.inicioSeg, inicio); siguienteIgual.verificadoEn = ahora; idx.canciones = lista; cambios++; continue; }
    lista.push({ ...n, inicioSeg: inicio, finSeg: n.finSeg != null && !n.finEstimado ? n.finSeg : null, finEstimado: true, verificadoEn: ahora });
    idx.canciones = lista;
    cambios++;
  }
  cerrarRangos(idx);
  // Deduplicar contiguas iguales.
  const out = [];
  for (const c of idx.canciones) {
    const prev = out[out.length - 1];
    if (prev && mismaCancion(prev, c) && Math.abs(prev.finSeg - c.inicioSeg) <= TOLERANCIA_S) {
      prev.finSeg = Math.max(prev.finSeg || 0, c.finSeg || 0);
      prev.finEstimado = !!c.finEstimado;
      if (c.fuente === "capitulos") prev.fuente = "capitulos";
      continue;
    }
    out.push(c);
  }
  idx.canciones = out.slice(0, MAX_CANCIONES);
  if (cambios || meta.tituloContenido || meta.duracionSeg) idx.actualizadoEn = ahora;
  return idx;
}

/** Convierte capítulos [{ inicio, titulo }] (o ya partidos) en canciones exactas del índice. */
export function cancionesDeCapitulos(capitulos, duracionSeg = 0, partir) {
  const lista = (Array.isArray(capitulos) ? capitulos : []).filter((c) => c && isFinite(Number(c.inicio))).slice().sort((a, b) => a.inicio - b.inicio);
  return lista.map((c, i) => {
    const p = typeof partir === "function" && !c.artista ? partir(c.titulo) : { titulo: c.titulo, artista: c.artista || "" };
    const fin = i + 1 < lista.length ? Number(lista[i + 1].inicio) : (duracionSeg > 0 ? Number(duracionSeg) : null);
    return { titulo: p.titulo, artista: p.artista || "", inicioSeg: Number(c.inicio), finSeg: fin, finEstimado: fin == null, fuente: "capitulos" };
  });
}

/** Canción indexada que suena en el segundo t, o null si ese tramo aún no está indexado. */
export function cancionEnSegundo(indice, t) {
  const lista = indice && Array.isArray(indice.canciones) ? indice.canciones : [];
  const s = Number(t);
  if (!isFinite(s) || s < 0) return null;
  for (let i = 0; i < lista.length; i++) {
    const c = lista[i];
    const fin = c.finSeg == null ? c.inicioSeg + DURACION_ESTIMADA_S : c.finSeg;
    if (s + 0.25 >= c.inicioSeg && s < fin) return { ...c, indice: i, total: lista.length };
  }
  return null;
}

export function formatoTiempo(seg) {
  const s = Math.max(0, Math.floor(Number(seg) || 0));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
  const mm = h ? String(m).padStart(2, "0") : String(m);
  return (h ? h + ":" : "") + mm + ":" + String(r).padStart(2, "0");
}

export function etiquetaRango(c) {
  if (!c) return "";
  return formatoTiempo(c.inicioSeg) + (c.finSeg != null ? "–" + formatoTiempo(c.finSeg) : "");
}

// ---- Caché local (navegador) ----
export function leerCacheLocal(storage) {
  try { const d = JSON.parse((storage && storage.getItem(CLAVE_LOCAL)) || "{}"); return d && typeof d === "object" ? d : {}; } catch { return {}; }
}
export function leerIndiceLocal(storage, id) {
  const d = leerCacheLocal(storage);
  const k = idContenidoSeguro(id);
  return d[k] ? normalizarIndice(d[k], k) : null;
}
export function guardarIndiceLocal(storage, indice) {
  try {
    if (!storage || !indice || !indice.idContenido) return;
    const d = leerCacheLocal(storage);
    d[indice.idContenido] = normalizarIndice(indice, indice.idContenido);
    storage.setItem(CLAVE_LOCAL, JSON.stringify(d));
  } catch { /* almacenamiento lleno o bloqueado */ }
}
