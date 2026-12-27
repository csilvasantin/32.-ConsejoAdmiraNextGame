/**
 * El Musicólogo · sincronización con el audio real (24-12-2026, Carlos: «se ha empezado a ver el video de Madonna y
 * todavía sonaba el fight the power de public enemy, no podemos fallar con diferencias entre lo que suena y se ve»).
 *
 * Los capítulos del vídeo de YouTube de un recopilatorio no coinciden al segundo con el MP3 descargado en Winamp:
 * pueden ir adelantados o atrasados varios segundos o decenas de segundos. Por eso el capítulo teórico nunca basta
 * para cambiar de canción, letra o vídeo cerca de una frontera, sin desfase calibrado o tras un salto manual.
 * Aquí vive la lógica pura (sin DOM ni red):
 *   - entornoCapitulos: capítulo teórico + anterior + siguiente + distancia a la frontera más cercana.
 *   - compararAudioConCandidatos: qué capítulo corresponde a lo que devuelve la escucha real (/escuchar).
 *   - decidirAntesDeEscuchar / resolverConAudio: máquina de estados por recopilatorio (desfase, calibrado, canción
 *     confirmada, observaciones de audio, detección de salto manual).
 * Convenio: desfaseSeg = segundoWinamp − segundoCapitulos. Positivo = el audio real va retrasado respecto a YouTube.
 */

import { capituloEn, partirCapitulo } from "./win95-musicologo-capitulos-lib.mjs";
import { palabrasLetra, palabraParecida } from "./win95-musicologo-escucha-lib.mjs";

export const ZONA_FRONTERA_SEG = 45;      // ±45 s alrededor de cualquier frontera: siempre se verifica con audio real
export const SALTO_MANUAL_SEG = 6;        // desvío respecto al avance natural del reloj que delata un seek
export const MARGEN_FRONTERA_SEG = 1;     // al acotar el desfase, la frontera confirmada queda al menos a 1 s
export const DESFASE_MAX_SEG = 240;       // desfases mayores no son creíbles: se ignoran
export const CLAVE_SYNC = "admira.musicologo.sync.v1";

const num = (v) => (v == null || v === "" || !isFinite(Number(v)) ? null : Number(v));

/** Capítulos normalizados [{ inicio, titulo, artista, pelicula }] ordenados, desde el formato del servidor o de respaldo. */
/**
 * Canciones que pueden sonar en «posiciones» (segundos): la del capítulo y sus vecinas, las del capítulo primero.
 * Son solo propuestas: el servidor las acepta únicamente si la letra oída es la suya. Se limpia la numeración
 * («8..Footloose») y la película entre paréntesis del artista («Kenny Loggins (Footloose)»).
 */
export function cancionesCercanas(capitulos, posiciones) {
  const caps = Array.isArray(capitulos) ? capitulos : [];
  const orden = [];
  for (const salto of [0, 1, -1]) {
    for (const pos of posiciones || []) {
      if (!Number.isFinite(pos)) continue;
      let i = -1;
      while (i + 1 < caps.length && caps[i + 1].inicio <= pos) i++;
      const j = i + salto;
      if (i >= 0 && caps[j] && !orden.includes(j)) orden.push(j);
    }
  }
  return orden.slice(0, 6).map((j) => ({
    titulo: String(caps[j].titulo || "").replace(/^\s*\d{1,3}\s*[.)\-:]+\s*/, "").trim(),
    artista: String(caps[j].artista || "").replace(/\s*-?\s*\([^)]*\)\s*$/, "").trim(),
  })).filter((c) => c.titulo);
}

export function normalizarCapitulos(lista) {
  const out = [];
  for (const c of Array.isArray(lista) ? lista : []) {
    if (!c) continue;
    if (Array.isArray(c)) {
      const inicio = num(c[0]);
      if (inicio == null || !c[1]) continue;
      out.push({ inicio, ...partirCapitulo(String(c[1])) });
      continue;
    }
    const inicio = num(c.inicio != null ? c.inicio : c.inicioSeg);
    if (inicio == null) continue;
    if (c.artista != null || c.pelicula != null) out.push({ inicio, titulo: String(c.titulo || "").trim(), artista: String(c.artista || "").trim(), pelicula: String(c.pelicula || "") });
    else if (c.titulo) out.push({ inicio, ...partirCapitulo(String(c.titulo)) });
  }
  return out.sort((a, b) => a.inicio - b.inicio);
}

function resumen(lista, idx) {
  if (idx < 0 || idx >= lista.length) return null;
  const c = lista[idx];
  const fin = idx + 1 < lista.length ? lista[idx + 1].inicio : null;
  return { indice: idx, titulo: c.titulo, artista: c.artista || "", pelicula: c.pelicula || "", inicio: c.inicio, fin, inicioSeg: c.inicio, finSeg: fin };
}

/**
 * Capítulo teórico en «posicion» más su entorno: { actual, anterior, siguiente, distFronteraSeg }.
 * distFronteraSeg = segundos hasta la frontera más cercana (inicio del actual o inicio del siguiente).
 */
export function entornoCapitulos(capitulos, posicion) {
  const lista = normalizarCapitulos(capitulos);
  const t = Number(posicion);
  if (!isFinite(t) || t < 0 || lista.length < 2) return null;
  const c = capituloEn(lista.map((x) => ({ inicio: x.inicio, titulo: x.titulo })), t);
  if (!c) return null;
  const idx = c.indice;
  const actual = resumen(lista, idx);
  const distIni = Math.max(0, t - actual.inicio);
  const distFin = actual.fin == null ? Infinity : Math.max(0, actual.fin - t);
  return {
    actual,
    anterior: resumen(lista, idx - 1),
    siguiente: resumen(lista, idx + 1),
    distFronteraSeg: Math.round(Math.min(distIni, distFin) * 10) / 10,
    total: lista.length,
  };
}

const norm = (s) => palabrasLetra(String(s || "").replace(/\(.*?\)|\[.*?\]/g, "")).join(" ");

function palabrasParecidas(a, b) {
  const pa = norm(a).split(" ").filter(Boolean), pb = norm(b).split(" ").filter(Boolean);
  if (!pa.length || !pb.length) return false;
  if (pa.join(" ") === pb.join(" ")) return true;
  const [corta, larga] = pa.length <= pb.length ? [pa, pb] : [pb, pa];
  if (corta.join("").length < 4) return false;
  return corta.every((w) => larga.some((x) => x === w || (w.length >= 5 && palabraParecida(w, x))));
}

/** ¿La canción oída (titulo/artista) es este capítulo? Tolera «Título - Artista» en un solo campo. */
export function mismaCancionCapitulo(oido, capitulo) {
  if (!oido || !capitulo || !oido.titulo || !capitulo.titulo) return false;
  const junto = (x) => [x.titulo, x.artista].filter(Boolean).join(" ");
  if (palabrasParecidas(oido.titulo, capitulo.titulo)) {
    if (!oido.artista || !capitulo.artista) return true;
    return palabrasParecidas(oido.artista, capitulo.artista) || palabrasParecidas(junto(oido), junto(capitulo));
  }
  return palabrasParecidas(junto(oido), junto(capitulo)) || palabrasParecidas(oido.titulo, junto(capitulo));
}

/**
 * Compara lo que devolvió la escucha real con los candidatos del recopilatorio.
 * candidatos: [{ rol: "anterior"|"actual"|"siguiente"|"mostrada"|"indice", capitulo }]
 * Devuelve { tipo: "candidato", rol, capitulo } | { tipo: "otro-capitulo", capitulo } | { tipo: "fuera", oido }
 *          | { tipo: "sin-confirmar", motivo }
 */
export function compararAudioConCandidatos(oido, candidatos, capitulos) {
  if (!oido || !oido.ok || !oido.titulo) return { tipo: "sin-confirmar", motivo: (oido && oido.motivo) || "sin-escucha" };
  for (const c of candidatos || []) {
    if (c && c.capitulo && mismaCancionCapitulo(oido, c.capitulo)) return { tipo: "candidato", rol: c.rol, capitulo: c.capitulo };
  }
  const lista = normalizarCapitulos(capitulos);
  for (let i = 0; i < lista.length; i++) {
    const cap = resumen(lista, i);
    if (mismaCancionCapitulo(oido, cap)) return { tipo: "otro-capitulo", capitulo: cap };
  }
  return { tipo: "fuera", oido: { titulo: String(oido.titulo).trim(), artista: String(oido.artista || "").trim() } };
}

/** Estado de sincronización de un recopilatorio. */
export function nuevoEstadoSync(id) {
  return {
    id: String(id || ""),
    desfaseSeg: 0,
    calibrado: false,
    desfaseMin: -DESFASE_MAX_SEG,   // cotas del desfase deducidas del audio real (min exclusivo, max inclusivo)
    desfaseMax: DESFASE_MAX_SEG,
    confirmada: null,              // { indice, titulo, artista, pelicula, inicio, fin, via } último capítulo confirmado por audio
    confirmadaFuera: null,         // canción oída que no está en los capítulos
    observaciones: [],             // [{ pos, indice, t }] lecturas de audio confirmadas
    ultimoPos: null,
    ultimoReloj: null,
    saltoPendiente: false,
    pendiente: null,               // { indice, pos } cambio visto pero aún sin confirmar por audio
  };
}

/** Registra la posición de Winamp y detecta un salto manual (seek) respecto al avance natural. */
export function registrarPosicion(estado, posicion, ahoraMs, sonando = true) {
  const p = Number(posicion), t = Number(ahoraMs);
  let salto = false;
  if (estado.ultimoPos != null && estado.ultimoReloj != null && isFinite(p)) {
    const avance = sonando ? Math.max(0, (t - estado.ultimoReloj) / 1000) : 0;
    const esperado = estado.ultimoPos + avance;
    // Hacia delante: la posición se adelantó más que el reloj. Hacia atrás: la posición retrocedió (el análisis, que tarda
    // más que el audio grabado, nunca hace retroceder la posición, así que un retraso de red no cuenta como salto).
    if (p - esperado > SALTO_MANUAL_SEG) salto = true;
    else if (p < estado.ultimoPos - 2) salto = true;
  }
  if (isFinite(p)) estado.ultimoPos = p;
  if (isFinite(t)) estado.ultimoReloj = t;
  if (salto) {
    estado.saltoPendiente = true;
    estado.pendiente = null;
    estado.observaciones = []; // tras un salto no se interpolan fronteras con lecturas de antes
  }
  return salto;
}

function acotarDesfase(estado, pos, capitulo) {
  if (!capitulo || capitulo.indice == null) return;
  const max = pos - capitulo.inicio;
  estado.desfaseMax = Math.min(estado.desfaseMax, max);
  if (capitulo.fin != null) estado.desfaseMin = Math.max(estado.desfaseMin, pos - capitulo.fin + 0.001);
}

function estimarDesfase(estado) {
  let d = estado.desfaseSeg;
  if (estado.desfaseMin > estado.desfaseMax) return d; // cotas contradictorias: se conserva lo anterior
  if (d < estado.desfaseMin + MARGEN_FRONTERA_SEG) d = estado.desfaseMin + MARGEN_FRONTERA_SEG;
  if (d > estado.desfaseMax - MARGEN_FRONTERA_SEG && estado.desfaseMax - MARGEN_FRONTERA_SEG >= estado.desfaseMin) d = estado.desfaseMax - MARGEN_FRONTERA_SEG;
  if (d < estado.desfaseMin) d = (estado.desfaseMin + estado.desfaseMax) / 2;
  return Math.round(d * 10) / 10;
}

/** Frontera real entre dos observaciones consecutivas de capítulos distintos: punto medio → desfase. */
function desfasePorTransicion(estado, pos, indice) {
  let mejor = null;
  for (const o of estado.observaciones) {
    if (o.indice === indice) continue;
    if (Math.abs(o.indice - indice) !== 1) continue;
    if (Math.abs(pos - o.pos) > 120) continue;
    if (!mejor || Math.abs(pos - o.pos) < Math.abs(pos - mejor.pos)) mejor = o;
  }
  if (!mejor) return null;
  const frontera = indice > mejor.indice ? indice : mejor.indice;
  const lista = estado._inicios;
  const inicioFrontera = lista && lista[frontera] != null ? lista[frontera] : null;
  if (inicioFrontera == null) return null;
  return (pos + mejor.pos) / 2 - inicioFrontera;
}

/**
 * Antes de escuchar: ¿se puede mostrar el capítulo (ajustado) sin más, o hay que verificar con el audio real?
 * Devuelve { verificar, motivo, entorno, ajustado, teorico, referencia }.
 */
export function decidirAntesDeEscuchar(estado, capitulos, posicion) {
  const lista = normalizarCapitulos(capitulos);
  const desfase = estado.calibrado ? Number(estado.desfaseSeg) || 0 : 0;
  const ajustado = Math.max(0, Number(posicion) - desfase);
  const entorno = entornoCapitulos(lista, ajustado);
  if (!entorno) return { verificar: true, motivo: "sin-capitulo", entorno: null, ajustado, teorico: null, referencia: null };
  const teorico = entorno.actual;
  const referencia = estado.confirmada || null;
  let motivo = "";
  if (estado.saltoPendiente) motivo = "salto-manual";
  else if (!estado.calibrado) motivo = "sin-calibrar";
  else if (!referencia) motivo = "sin-confirmar";
  else if (referencia.indice !== teorico.indice) motivo = "cambio-teorico";
  else if (entorno.distFronteraSeg <= ZONA_FRONTERA_SEG) motivo = "zona-frontera";
  return { verificar: !!motivo, motivo, entorno, ajustado, teorico, referencia, desfase };
}

/** Candidatos locales para comparar con la escucha: anterior, actual, siguiente y la canción mostrada. */
export function candidatosLocales(entorno, capitulos, referencia) {
  const out = [];
  if (entorno) {
    if (entorno.anterior) out.push({ rol: "anterior", capitulo: entorno.anterior });
    if (entorno.actual) out.push({ rol: "actual", capitulo: entorno.actual });
    if (entorno.siguiente) out.push({ rol: "siguiente", capitulo: entorno.siguiente });
  }
  if (referencia && referencia.indice != null && !out.some((c) => c.capitulo.indice === referencia.indice)) {
    const lista = normalizarCapitulos(capitulos);
    const cap = resumen(lista, referencia.indice);
    if (cap) out.push({ rol: "mostrada", capitulo: cap });
  }
  return out;
}

/**
 * Tras la escucha real. oido = respuesta de /escuchar ({ ok, titulo, artista } o { ok:false, motivo }).
 * Devuelve { accion: "mostrar"|"mantener"|"esperar"|"mostrar-oido", capitulo?, oido?, confirmadoAudio, desfaseSeg,
 *            desfaseCompensado, motivo, cambio }
 *  - mostrar: capítulo confirmado por audio (o zona segura ya calibrada).
 *  - mantener: el audio dice que sigue la canción anterior → no se cambia.
 *  - esperar: sin confirmación suficiente → no se cambia de canción ni de vídeo.
 */
export function resolverConAudio(estado, capitulos, posicion, decision, oido, ahoraMs = Date.now()) {
  const lista = normalizarCapitulos(capitulos);
  const pos = Number(posicion);
  const antes = estado.confirmada ? estado.confirmada.indice : null;
  const entorno = decision && decision.entorno;
  const candidatos = candidatosLocales(entorno, lista, estado.confirmada);
  const cmp = compararAudioConCandidatos(oido, candidatos, lista);
  const base = () => ({ desfaseSeg: estado.desfaseSeg, desfaseCompensado: estado.calibrado && Math.abs(estado.desfaseSeg) >= 2 });

  if (cmp.tipo === "sin-confirmar") {
    // Instrumental, silencio o escucha sin confianza: nunca se salta por el capítulo teórico si había que verificar.
    if (!decision.verificar && decision.teorico) {
      return { accion: "mostrar", capitulo: decision.teorico, confirmadoAudio: false, motivo: "zona-segura-calibrada", cambio: false, ...base() };
    }
    estado.pendiente = entorno ? { indice: entorno.actual.indice, pos } : null;
    const mantener = estado.confirmada && !estado.saltoPendiente ? estado.confirmada : null;
    return { accion: mantener ? "mantener" : "esperar", capitulo: mantener, confirmadoAudio: false, motivo: cmp.motivo, cambio: false, ...base() };
  }

  if (cmp.tipo === "fuera") {
    // La escucha real identifica otra canción que no está en los capítulos: manda el audio.
    estado.confirmadaFuera = cmp.oido;
    estado.saltoPendiente = false;
    estado.pendiente = null;
    return { accion: "mostrar-oido", oido: cmp.oido, confirmadoAudio: true, motivo: "audio-fuera-de-capitulos", cambio: true, ...base() };
  }

  const cap = cmp.capitulo;
  // 1) Acotar y calibrar el desfase con esta lectura real.
  acotarDesfase(estado, pos, cap);
  estado._inicios = lista.map((c) => c.inicio);
  const porTransicion = desfasePorTransicion(estado, pos, cap.indice);
  if (porTransicion != null && isFinite(porTransicion)) {
    estado.desfaseSeg = Math.round(porTransicion * 10) / 10;
    // la transición observada manda, siempre dentro de las cotas
    if (estado.desfaseSeg <= estado.desfaseMin) estado.desfaseSeg = Math.round((estado.desfaseMin + MARGEN_FRONTERA_SEG) * 10) / 10;
    if (estado.desfaseSeg > estado.desfaseMax) estado.desfaseSeg = Math.round((estado.desfaseMax - MARGEN_FRONTERA_SEG) * 10) / 10;
  } else {
    estado.desfaseSeg = estimarDesfase(estado);
  }
  if (Math.abs(estado.desfaseSeg) > DESFASE_MAX_SEG) estado.desfaseSeg = 0;
  estado.calibrado = true;
  estado.observaciones.push({ pos, indice: cap.indice, t: Number(ahoraMs) || Date.now() });
  if (estado.observaciones.length > 12) estado.observaciones.shift();

  // 2) ¿Sigue la canción anterior aunque el capítulo teórico ya haya cambiado?
  const teorico = entorno ? entorno.actual : null;
  const sigueAnterior = !!(teorico && cap.indice < teorico.indice);
  estado.confirmada = { indice: cap.indice, titulo: cap.titulo, artista: cap.artista, pelicula: cap.pelicula, inicio: cap.inicio, fin: cap.fin };
  estado.confirmadaFuera = null;
  estado.saltoPendiente = false;
  estado.pendiente = null;
  return {
    accion: sigueAnterior ? "mantener" : "mostrar",
    capitulo: cap,
    confirmadoAudio: true,
    motivo: sigueAnterior ? "audio-sigue-anterior" : cmp.rol === "actual" ? "audio-confirma-actual" : "audio-confirma",
    cambio: antes !== cap.indice,
    fronteraRealSeg: null,
    ...base(),
  };
}

/** Zona segura ya calibrada: el capítulo ajustado se muestra sin escuchar, marcado como ajustado si hay desfase. */
export function resultadoZonaSegura(estado, decision) {
  return {
    accion: "mostrar",
    capitulo: decision.teorico,
    confirmadoAudio: false,
    motivo: "zona-segura-calibrada",
    cambio: false,
    desfaseSeg: estado.desfaseSeg,
    desfaseCompensado: estado.calibrado && Math.abs(estado.desfaseSeg) >= 2,
  };
}

// ---- Persistencia local (localStorage) del desfase por recopilatorio ----
export function leerSyncLocal(almacen, id) {
  try {
    const d = JSON.parse((almacen && almacen.getItem(CLAVE_SYNC)) || "{}");
    const e = d && d[String(id)];
    if (!e || typeof e !== "object") return null;
    return e;
  } catch { return null; }
}

export function guardarSyncLocal(almacen, estado) {
  try {
    if (!almacen || !estado || !estado.id) return false;
    const d = JSON.parse(almacen.getItem(CLAVE_SYNC) || "{}") || {};
    d[estado.id] = {
      desfaseSeg: estado.desfaseSeg,
      calibrado: !!estado.calibrado,
      desfaseMin: estado.desfaseMin,
      desfaseMax: estado.desfaseMax,
      confirmada: estado.confirmada,
      at: Date.now(),
    };
    almacen.setItem(CLAVE_SYNC, JSON.stringify(d));
    return true;
  } catch { return false; }
}

export function restaurarEstadoSync(id, guardado) {
  const e = nuevoEstadoSync(id);
  if (!guardado || typeof guardado !== "object") return e;
  const d = Number(guardado.desfaseSeg);
  if (isFinite(d) && Math.abs(d) <= DESFASE_MAX_SEG) e.desfaseSeg = d;
  e.calibrado = !!guardado.calibrado && isFinite(d);
  if (isFinite(Number(guardado.desfaseMin))) e.desfaseMin = Number(guardado.desfaseMin);
  if (isFinite(Number(guardado.desfaseMax))) e.desfaseMax = Number(guardado.desfaseMax);
  if (guardado.confirmada && guardado.confirmada.indice != null) e.confirmada = guardado.confirmada;
  return e;
}
