/**
 * consumos-horas-lib.mjs — tokens por hora de un día de Madrid (#8270, 15-dic-2026), para el «Diario del día» del
 * Calendario de Win95. Misma fuente que admira.live/consumos: las series del PULSO de cada Mac (tokHoy acumulado por
 * minuto, sin caché) y, para los agentes que entran por partes de Yokup, su serie SIN caché.
 *
 * Por hora: suma de los incrementos de tokHoy de cada agente cuyos puntos caen en esa hora (Madrid). Un reinicio
 * (tokHoy baja: día nuevo) cuenta el valor nuevo. Nada se estima: una hora sin puntos suma 0 y, si un equipo que mide
 * no mandó nada en ella, se marca «sin dato» con su nombre (medición parcial).
 *
 * KV consumos:horas:v2 = { "AAAA-MM-DD": { horas:[24], sinDato:{ "07":["Neo, Trinity (MacStudio)"] }, ts } }, 40 días.
 * Las series del pulso se guardan 26 h: solo se recalculan las horas que empiezan hace menos de 25 h; las anteriores
 * se quedan como se guardaron (así el día cerrado conserva su desglose para comparar días).
 */
import { madrid, sinCache } from "./consumos-velocidad-lib.mjs";
import { agenteVisible } from "./consumos-perfiles.mjs";

export const KEY_HORAS = "consumos:horas:v2"; // v1 (r627) guardó horas de ayer sin los partes de Yokup: se descarta
export const RETENCION_DIAS_HORAS = 40;
export const VENTANA_RECALCULO_MS = 25 * 3600 * 1000;
export const ESCRITURA_HORAS_MS = 5 * 60 * 1000;
const ESPERA_PULSO_MS = 3 * 24 * 3600 * 1000;

const hh = (h) => String(h).padStart(2, "0");
/** Hora (0-23) de Madrid de un instante en ms. */
export const horaDe = (ms) => Math.min(23, Math.floor(madrid(ms).horas));

/** Instante (ms) del comienzo de la hora h del día de Madrid `dia` (vale en los cambios de hora: se busca). */
export function inicioHora(dia, h) {
  const base = Date.parse(dia + "T00:00:00Z") - 3 * 3600 * 1000;
  for (let t = base + h * 3600 * 1000; t < base + (h + 6) * 3600 * 1000; t += 15 * 60 * 1000) {
    const m = madrid(t);
    if (m.dia === dia && Math.floor(m.horas) === h) return t - Math.round((m.horas - h) * 3600) * 1000;
  }
  return NaN;
}

/** Incrementos por hora de una serie acumulada [{ ms, tok }] del día: → { horas:[24], conPunto:Set(horas) }. */
function sumarSerie(puntos, dia, horas, conPunto) {
  const del = puntos.filter((p) => Number.isFinite(p.ms) && Number.isFinite(p.tok) && madrid(p.ms).dia === dia).sort((a, b) => a.ms - b.ms);
  let prev = 0;
  for (const p of del) {
    const h = horaDe(p.ms);
    horas[h] += p.tok >= prev ? p.tok - prev : p.tok;
    prev = p.tok;
    conPunto.add(h);
  }
  return del.length;
}

/**
 * docs = documentos del pulso; yokup = { serie, nombres, incluidos:Set(agentes) } o null; ahora en ms.
 * → { horas:[24] (enteros), sinDato:{ "HH":[equipos] } } del día `dia`. Las horas futuras (hoy) van a 0 sin aviso.
 */
export function horasDelDia(docs, dia, ahora, yokup = null) {
  const horas = Array(24).fill(0), sinDato = {};
  const hoy = madrid(ahora).dia, hAhora = dia === hoy ? horaDe(ahora) : 23;
  if (dia > hoy) return { horas, sinDato };
  for (const doc of docs || []) {
    if (!doc || !doc.agentes || !doc.maquina) continue;
    const conPunto = new Set();
    let puntos = 0;
    const nombres = [];
    for (const [ag, a] of Object.entries(doc.agentes)) {
      nombres.push(agenteVisible(ag));
      puntos += sumarSerie((a.serie || []).filter(Array.isArray).map((p) => ({ ms: p[0] * 1000, tok: Number(p[1]) })), dia, horas, conPunto);
    }
    // Un equipo cuenta como «suele medir» si tiene agentes y pulsó en los 3 días anteriores a este día.
    if (!nombres.length || !Number.isFinite(doc.ultimoPulso)) continue;
    const finDia = dia === hoy ? ahora : inicioHora(dia, 23) + 3600 * 1000;
    if (doc.ultimoPulso < inicioHora(dia, 0) - ESPERA_PULSO_MS) continue;
    const etiqueta = [...new Set(nombres)].sort().join(", ") + " (" + doc.maquina + ")";
    for (let h = 0; h <= hAhora; h++) {
      // La hora en curso solo se marca si el equipo no ha mandado nada en todo el día.
      if (conPunto.has(h) || (h === hAhora && dia === hoy && puntos)) continue;
      if (inicioHora(dia, h) > finDia) continue;
      (sinDato[hh(h)] ||= []).push(etiqueta);
    }
  }
  if (yokup && yokup.serie && yokup.incluidos && yokup.incluidos.size) {
    const conPunto = new Set();
    for (const [clave, pts] of Object.entries(yokup.serie)) {
      const ag = (yokup.nombres && yokup.nombres[clave]) || clave.split("|")[0];
      if (!yokup.incluidos.has(ag)) continue;
      sumarSerie((pts || []).map((p) => ({ ms: p && p.ts, tok: p ? sinCache(p.total, p.cache) : NaN })), dia, horas, conPunto);
    }
  }
  for (const k of Object.keys(sinDato)) sinDato[k] = [...new Set(sinDato[k])].sort();
  return { horas: horas.map((n) => Math.round(n)), sinDato };
}

/** Guarda el día calculado en el libro de horas: recalcula solo las horas aún cubiertas por las series (< 25 h). */
export function anotarHoras(libro, dia, calc, ahora, soloVacias = false) {
  const out = {};
  const corte = new Date(Date.parse(dia + "T12:00:00Z") - RETENCION_DIAS_HORAS * 86400000).toISOString().slice(0, 10);
  for (const [k, v] of Object.entries(libro && typeof libro === "object" ? libro : {})) if (/^\d{4}-\d{2}-\d{2}$/.test(k) && k >= corte && v && Array.isArray(v.horas)) out[k] = v;
  // Hora nunca calculada = null («sin dato»), nunca 0: el primer día solo se conocen las últimas 25 h.
  const prev = out[dia] || { horas: Array(24).fill(null), sinDato: {} };
  const horas = prev.horas.slice(0, 24), sinDato = { ...(prev.sinDato || {}) };
  while (horas.length < 24) horas.push(null);
  for (let h = 0; h < 24; h++) {
    const ini = inicioHora(dia, h);
    if (!Number.isFinite(ini) || ini < ahora - VENTANA_RECALCULO_MS || ini > ahora) continue;
    if (soloVacias && horas[h] != null) continue; // ayer: lo calculado mientras era «hoy» manda
    horas[h] = calc.horas[h] || 0;
    if (calc.sinDato[hh(h)]) sinDato[hh(h)] = calc.sinDato[hh(h)]; else delete sinDato[hh(h)];
  }
  out[dia] = { horas, sinDato, ts: ahora };
  return out;
}

/** Respuesta de un día: total (mismo cálculo que /consumos), horas y avisos. dia = entrada de periodos ({tok, fuente, sinDato}). */
export function respuestaDia(fecha, diaPeriodo, entradaHoras) {
  const tok = diaPeriodo && Number.isFinite(diaPeriodo.tok) && !/ninguno|sin datos/.test(diaPeriodo.fuente || "") ? diaPeriodo.tok : null;
  const horas = entradaHoras && Array.isArray(entradaHoras.horas) ? entradaHoras.horas : null;
  return { ok: true, dia: fecha, tok, fuente: tok == null ? "sin datos" : diaPeriodo.fuente, sinDato: (diaPeriodo && diaPeriodo.sinDato) || [],
    horas, sinDatoHoras: horas ? entradaHoras.sinDato || {} : {}, sumaHoras: horas ? horas.reduce((s, n) => s + (n || 0), 0) : null,
    // Tokens del total que no caen en ninguna hora (horas sin desglose, o partes sin serie): se avisan, no se reparten.
    sinHora: horas && tok != null ? Math.max(0, tok - horas.reduce((s, n) => s + (n || 0), 0)) : null, horasSinDato: horas ? horas.map((n, i) => (n == null ? String(i).padStart(2, "0") : "")).filter(Boolean) : [] };
}
