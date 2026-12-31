/**
 * Win95 · Dispositivos AdmiraNeXT · modo screensaver (Carlos, 31-12-2026 11:32).
 * «otra opción para enviar a uno o a n equipos (o todos) que es el modo screensaver … por defecto ponemos el
 * screensaver del consejero y en cada equipo saldrá un consejero con la idea del día, llamemos a este screensaver Consejero».
 *
 * Lógica pura (sin red): catálogo de screensavers (ampliable), reparto determinista de consejeros por equipo y día,
 * y la cola por equipo que recoge el agente de cada AdmiraNeXT con su llave de dispositivo.
 * Solo datos públicos de las ideas diarias (#ideaIA) y retratos públicos. Nunca Carlos Silva (contexto personal,
 * Zona Superprotegida) ni fichas de consejero.
 */
import { CONSEJEROS, consejeroPorNombre, todasLasIdeas, ultimasPorConsejero } from './ideas-consejeros-lib.mjs';
import { PROYECTO_PRINCIPAL_PC, PROYECTOS } from './win95-hackeo-lib.mjs';

export const KEY_SCREENSAVER = 'win95:screensaver:v1';
export const PCS_SS = Object.freeze(['01', '02', '03', '04', '05']);
export const CADUCA_SS_MS = 10 * 60 * 1000;

/** Catálogo. tipo: «consejero» (uno distinto por equipo) | «leyenda» (ese consejero) | «clasico» (animación Win95). */
export const CATALOGO_SCREENSAVERS = Object.freeze([
  Object.freeze({ id: 'consejero', nombre: 'Consejero', tipo: 'consejero', descripcion: 'Un consejero distinto en cada equipo con su idea del día' }),
  Object.freeze({ id: 'leyenda-jobs', nombre: 'Leyenda · Steve Jobs', tipo: 'leyenda', consejero: 'jobs' }),
  Object.freeze({ id: 'leyenda-wozniak', nombre: 'Leyenda · Steve Wozniak', tipo: 'leyenda', consejero: 'wozniak' }),
  Object.freeze({ id: 'leyenda-buffett', nombre: 'Leyenda · Warren Buffett', tipo: 'leyenda', consejero: 'buffett' }),
  Object.freeze({ id: 'leyenda-disney', nombre: 'Leyenda · Walt Disney', tipo: 'leyenda', consejero: 'disney' }),
  Object.freeze({ id: 'leyenda-rams', nombre: 'Leyenda · Dieter Rams', tipo: 'leyenda', consejero: 'rams' }),
  Object.freeze({ id: 'leyenda-lucas', nombre: 'Leyenda · George Lucas', tipo: 'leyenda', consejero: 'lucas' }),
  Object.freeze({ id: 'admiratv', nombre: 'Player de admira.tv', tipo: 'clasico' }),
  Object.freeze({ id: 'admira', nombre: 'Admira volando', tipo: 'clasico' }),
  Object.freeze({ id: 'stars', nombre: 'Volando por el espacio', tipo: 'clasico' }),
  Object.freeze({ id: 'mystify', nombre: 'Mystify', tipo: 'clasico' }),
  Object.freeze({ id: 'bounce', nombre: 'Logotipo de Admira', tipo: 'clasico' }),
  Object.freeze({ id: 'hackeo', nombre: 'Hackeo', tipo: 'hackeo', descripcion: 'El código de un proyecto distinto en cada equipo' }),
]);
export const SCREENSAVER_DEFECTO = 'consejero';

export function screensaverPorId(id) {
  const k = String(id || '').trim().toLowerCase();
  return CATALOGO_SCREENSAVERS.find((s) => s.id === k) || null;
}
export const screensaverValido = (id) => (screensaverPorId(id) ? String(id).trim().toLowerCase() : null);
export const nombreScreensaver = (id) => { const s = screensaverPorId(id); return s ? s.nombre : ''; };

export function pcSS(x) {
  const s = String(x == null ? '' : x).trim().toLowerCase().replace(/[\s_-]+/g, '');
  let m = s.match(/^admiranext0?([1-5])$/);
  if (!m) m = s.match(/^0?([1-5])$/);
  return m ? '0' + m[1] : null;
}

/** Retratos públicos (recortes de la sala del Consejo y del protector de leyendas). */
export const RETRATOS = Object.freeze({
  musk: '/assets/consejo-vacio/coetaneos-elon-musk.webp',
  huang: '/assets/consejo-vacio/coetaneos-jensen-huang.webp',
  murati: '/assets/consejo-vacio/coetaneos-mira-murati.webp',
  ive: '/assets/consejo-vacio/coetaneos-jony-ive.webp',
  lasseter: '/assets/consejo-vacio/coetaneos-john-lasseter.webp',
  reynolds: '/assets/consejo-vacio/coetaneos-ryan-reynolds.webp',
  jobs: '/assets/consejo-vacio/leyendas-steve-jobs.webp',
  wozniak: '/assets/consejo-vacio/leyendas-steve-wozniak.webp',
  buffett: '/assets/consejo-vacio/leyendas-warren-buffett.webp',
  disney: '/assets/consejo-vacio/leyendas-walt-disney.webp',
  rams: '/assets/consejo-vacio/leyendas-dieter-rams.webp',
  lucas: '/assets/consejo-vacio/leyendas-george-lucas.webp',
});
export const CARGOS_SS = Object.freeze({
  musk: 'CEO · Actuales', huang: 'Actuales', murati: 'COO · Actuales', ive: 'Actuales', lasseter: 'Actuales', reynolds: 'Actuales',
  jobs: 'CEO · Leyendas', wozniak: 'CTO · Leyendas', buffett: 'CFO · Leyendas', disney: 'CCO · Leyendas', rams: 'CDO · Leyendas', lucas: 'CSO · Leyendas',
});

/** Consejeros que pueden salir: los que tienen retrato público. Carlos Silva (arquitecto) queda fuera siempre. */
export const CONSEJEROS_SS = Object.freeze(CONSEJEROS.filter((c) => c.id !== 'carlos' && RETRATOS[c.id]).map((c) => c.id));

export function fechaMadrid(t = Date.now()) {
  const p = {};
  for (const x of new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Madrid', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date(t))) p[x.type] = x.value;
  return p.year + '-' + p.month + '-' + p.day;
}
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
export function fechaLarga(fecha) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(fecha || ''));
  if (!m) return '';
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return DIAS[d.getUTCDay()] + ', ' + (+m[3]) + ' de ' + MESES[+m[2] - 1] + ' de ' + m[1];
}

function hash(s) {
  let h = 2166136261;
  for (const ch of String(s)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; }
  return h >>> 0;
}
function barajar(lista, semilla) {
  const a = lista.slice();
  let x = hash(semilla) || 1;
  for (let i = a.length - 1; i > 0; i--) {
    x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0;
    const j = x % (i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * Consejero del equipo «pc» (01..05) el día «fecha». Determinista: mismo equipo y día → mismo consejero.
 * Los cinco equipos reciben consejeros distintos ese día (baraja del día, posición = número de equipo − 1).
 * Si se pasa «evitar» (ids ya usados), se salta a los siguientes de la baraja.
 */
export function consejeroParaEquipo(pc, fecha, evitar = [], candidatos = null) {
  const n = Number(pcSS(pc) || '1') - 1;
  const base = Array.isArray(candidatos) && candidatos.length >= 5 ? candidatos.filter((c) => CONSEJEROS_SS.includes(c)) : CONSEJEROS_SS;
  const orden = barajar(base.length >= 5 ? base : CONSEJEROS_SS, 'consejero:' + fecha);
  const fuera = new Set(evitar);
  for (let k = 0; k < orden.length; k++) {
    const c = orden[(n + k) % orden.length];
    if (!fuera.has(c)) return c;
  }
  return orden[n % orden.length];
}

const limpio = (s, max) => String(s == null ? '' : s).replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim().slice(0, max);

/** Idea del día de un consejero: la de la tanda de hoy; si hoy no tiene, la última suya (se indica el día). */
export function ideaDelDiaDe(docKv, consejeroId, fecha) {
  const todas = todasLasIdeas(docKv).filter((i) => { const c = consejeroPorNombre(i.consejero); return c && c.id === consejeroId; });
  const deHoy = todas.filter((i) => i.dia === fecha).sort((a, b) => Date.parse(b.hora) - Date.parse(a.hora))[0];
  const ult = deHoy || (ultimasPorConsejero(docKv).find((c) => c.id === consejeroId) || {}).idea || null;
  if (!ult) return null;
  return {
    pieza: Number(ult.pieza) || 0,
    titulo: limpio(ult.titulo, 160),
    lema: limpio(ult.lema, 200),
    resumen: limpio(ult.resumen, 700),
    dia: ult.dia || '',
    deHoy: !!deHoy,
  };
}

/** Datos públicos que pinta la pantalla. */
export function datosPantalla(docKv, { pc, saver, consejero, fecha }) {
  const s = screensaverPorId(saver) || screensaverPorId(SCREENSAVER_DEFECTO);
  const out = { ok: true, saver: s.id, nombre: s.nombre, tipo: s.tipo, pc: pcSS(pc) || '', fecha, fechaLarga: fechaLarga(fecha) };
  if (s.tipo === 'clasico') return out;
  if (s.tipo === 'hackeo') {
    const clave = PROYECTO_PRINCIPAL_PC[out.pc] || PROYECTO_PRINCIPAL_PC['01'];
    out.hackeo = { clave, nombre: PROYECTOS[clave] };
    return out;
  }
  const conIdea = CONSEJEROS_SS.filter((c) => ideaDelDiaDe(docKv, c, fecha));
  const id = s.tipo === 'leyenda' ? s.consejero : (CONSEJEROS_SS.includes(consejero) && consejero !== 'carlos' ? consejero : consejeroParaEquipo(pc, fecha, [], conIdea));
  const c = CONSEJEROS.find((x) => x.id === id);
  out.consejero = { id, nombre: c ? c.persona : id, cargo: CARGOS_SS[id] || '', retrato: RETRATOS[id] || '' };
  out.idea = ideaDelDiaDe(docKv, id, fecha);
  return out;
}

/* ---------- Estado (KV propio) ---------- */
export function estadoSSVacio() { return { v: 1, elegidos: {}, pcs: {}, latidos: {} }; }
export function normalizarSS(raw) {
  let e = raw;
  if (typeof e === 'string') { try { e = JSON.parse(e); } catch (_) { e = null; } }
  const v = estadoSSVacio();
  if (!e || typeof e !== 'object') return v;
  for (const pc of PCS_SS) {
    const el = screensaverValido(e.elegidos && e.elegidos[pc]);
    if (el) v.elegidos[pc] = el;
    const p = e.pcs && e.pcs[pc];
    if (p && typeof p === 'object') v.pcs[pc] = { ...p };
    if (e.latidos && Number.isFinite(e.latidos[pc])) v.latidos[pc] = e.latidos[pc];
  }
  return v;
}

/** Guarda la elección por equipo (sin lanzar nada). elegidos: { "05": "consejero" } o { todos: "..." }. */
export function elegirSS(estado, elegidos) {
  const e = normalizarSS(estado);
  const o = elegidos && typeof elegidos === 'object' ? elegidos : {};
  if (o.todos != null) {
    const s = screensaverValido(o.todos);
    if (!s) return { ok: false, error: 'screensaver desconocido' };
    for (const pc of PCS_SS) e.elegidos[pc] = s;
  }
  for (const k of Object.keys(o)) {
    if (k === 'todos') continue;
    const pc = pcSS(k);
    if (!pc) return { ok: false, error: 'equipo fuera de la lista' };
    const s = screensaverValido(o[k]);
    if (!s) return { ok: false, error: 'screensaver desconocido' };
    e.elegidos[pc] = s;
  }
  return { ok: true, estado: e };
}

/**
 * Orden «screensaver» real: cada equipo recibe su screensaver (el indicado para él, o el elegido guardado, o Consejero).
 * savers: { "05": "stars" } opcional.
 */
export function lanzarSS(estado, { id, pcs, savers, quien, simulado }, t) {
  let e = normalizarSS(estado);
  const lista = (pcs || []).map(pcSS).filter(Boolean);
  const porPc = {};
  for (const pc of lista) {
    const pedido = savers && typeof savers === 'object' ? screensaverValido(savers[pc] ?? savers['admiranext' + pc]) : null;
    const saver = pedido || e.elegidos[pc] || SCREENSAVER_DEFECTO;
    e.elegidos[pc] = saver;
    porPc[pc] = saver;
    e.pcs[pc] = { ordenId: id, saver, pedido: t, estado: simulado ? 'simulacion' : 'pendiente', quien: String(quien || '').slice(0, 60), activo: false };
  }
  return { estado: e, porPc };
}

/**
 * Lo que tiene que hacer el equipo ahora:
 *  · mostrar: hay una orden pendiente (o ya mostrada) y ningún modo posterior la ha quitado.
 *  · cerrar: estaba mostrándose y después se aplicó kiosko/trabajo/desarrollo/hackeo (o llegó otra orden que lo quita).
 * modosEnergia: estado.modos de energía { admiranext05: { modo, t } }.
 */
export const MODOS_QUE_QUITAN = Object.freeze(['kiosko', 'trabajo', 'desarrollo', 'hackeo']);
export function ordenParaEquipo(estado, pc, modosEnergia, t) {
  const e = normalizarSS(estado);
  const p = e.pcs[pc];
  if (!p || p.estado === 'simulacion') return { accion: 'nada' };
  const m = modosEnergia && modosEnergia['admiranext' + pc];
  const quitado = !!(m && MODOS_QUE_QUITAN.includes(m.modo) && Number(m.pedido ?? m.t) > Number(p.pedido));
  if (p.estado === 'pendiente' && t - p.pedido > CADUCA_SS_MS) return { accion: p.activo ? 'cerrar' : 'nada', id: p.ordenId, caducada: true };
  if (quitado) return p.activo || p.estado === 'pendiente' ? { accion: 'cerrar', id: p.ordenId, motivo: m.modo } : { accion: 'nada' };
  if (p.estado === 'pendiente' || p.estado === 'mostrado') return { accion: 'mostrar', id: p.ordenId, saver: p.saver, desde: p.pedido };
  return { accion: 'nada' };
}

/** Resultado del equipo. Devuelve también si hay que cerrar la orden de energía. */
export function resultadoSS(estado, pc, b, t) {
  const e = normalizarSS(estado);
  const p = e.pcs[pc];
  const id = String((b && b.id) || '');
  if (!p || p.ordenId !== id) return { ok: false, estado: e };
  const tipo = String(b.tipo || '');
  if (tipo === 'mostrado' && p.estado === 'cerrado') return { ok: false, estado: e };
  if (tipo === 'mostrado') {
    p.estado = 'mostrado'; p.activo = true; p.mostrado = t; p.detalle = limpio(b.detalle, 160); p.consejero = limpio(b.consejero, 40);
  } else if (tipo === 'fallo') {
    p.estado = 'fallo'; p.activo = false; p.detalle = limpio(b.detalle, 160) || 'no se pudo abrir el screensaver';
  } else if (tipo === 'cerrado') {
    p.estado = 'cerrado'; p.activo = false; p.cerrado = t;
    if (b.motivo === 'esc') { p.cierreMotivo = 'esc'; p.detalle = 'cerrado con ESC'; }
    else if (b.motivo === 'ventana-cerrada') { p.cierreMotivo = 'ventana-cerrada'; p.detalle = 'cerrado al cerrar la ventana del screensaver'; }
  } else return { ok: false, estado: e };
  e.pcs[pc] = p;
  return { ok: true, estado: e, pc: p };
}

/** Estado efectivo de cada screensaver, teniendo en cuenta un cambio de modo posterior. */
export function screensaverActivoSS(estado, pc, modosEnergia) {
  const p = normalizarSS(estado).pcs[pc];
  if (!p || !p.activo || p.estado !== 'mostrado') return false;
  const m = modosEnergia && modosEnergia['admiranext' + pc];
  return !(m && MODOS_QUE_QUITAN.includes(m.modo) && Number(m.pedido ?? m.t) > Number(p.pedido));
}

export function resumenSS(estado, t, modosEnergia = null) {
  const e = normalizarSS(estado);
  const pcs = {};
  for (const pc of PCS_SS) {
    const p = e.pcs[pc] || null;
    pcs[pc] = {
      elegido: e.elegidos[pc] || SCREENSAVER_DEFECTO,
      activo: modosEnergia ? screensaverActivoSS(estado, pc, modosEnergia) : !!(p && p.activo),
      saver: p ? p.saver : '',
      saverNombre: p ? nombreScreensaver(p.saver) : '',
      consejero: p ? (p.consejero || '') : '',
      ordenId: p ? (p.ordenId || '') : '',
      estado: p ? p.estado : '',
      escuchando: !!(e.latidos[pc] && t - e.latidos[pc] < 3 * 60 * 1000),
    };
  }
  return { catalogo: CATALOGO_SCREENSAVERS.map((s) => ({ id: s.id, nombre: s.nombre, tipo: s.tipo })), defecto: SCREENSAVER_DEFECTO, pcs };
}
