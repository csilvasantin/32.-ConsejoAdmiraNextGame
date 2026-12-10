/**
 * Modo Entreno de la Demo Ventiladores (Inicio > Documentos; antes «Demo Universidad Entreno») · Carlos, 10-dic-2026:
 * «ver cómo entrenan los consejeros»: se asigna un consejero en modo entreno a los ventiladores de su superordenador.
 *   · El ventilador PRINCIPAL (el 1) muestra al consejero (su retrato de siempre, el de la Demo Ventiladores).
 *   · Los otros 6 reproducen, UNO POR VENTILADOR, los contenidos de su playlist del player virtual-win95 de admira.tv
 *     segmentada por su hashtag (HASHTAGS_CONSEJEROS en win95-emision-lib.mjs: inicial + apellido, p. ej. #csilva).
 *   · Con más de 6 contenidos se van alternando por temporizador (rondas de 6, cada ROTACION_SEG).
 *
 * Camino elegido (documentado en la ventana y en el PR): los ventiladores NO leen admira.tv ni hashtags por sí mismos;
 * solo reproducen piezas del Stock por id (escena «independiente» del superordenador, la misma de la Demo Ventiladores).
 * La emisión por hashtag de admira.tv (/api/emision?screen=virtual-win95&tag=…) ya devuelve piezas del Stock con su id,
 * así que se lee por /api/win95/emision?lista=entreno&tag=… y cada id se manda al ventilador que toca.
 * Limitación: la rotación solo corre con la ventana abierta y mientras el pase «consejo» de admira.store (1 h) sea válido.
 */
import { MAQUINAS, STORE, CLAVE_PREVIO, CONSEJEROS_VENTILADOR, consejeroPorNombre, guardarPrevio, esDemo, enlaceConsejo, motivoFallo, textoOrden, confirmaEstado } from './win95-demo-ventiladores-lib.mjs?v=20261210-cuadricula';
import { HASHTAGS_CONSEJEROS, tagConsejero, expertiseDe } from './win95-emision-lib.mjs?v=20261210-entreno';

export { MAQUINAS, STORE, CLAVE_PREVIO, guardarPrevio, enlaceConsejo, motivoFallo, textoOrden, confirmaEstado, HASHTAGS_CONSEJEROS, tagConsejero };
export { EXPERTISE_CONSEJEROS, expertiseDe, guardarExpertise, CLAVE_EXPERTISE, EXPERTISE_MAX } from './win95-emision-lib.mjs?v=20261210-entreno';
export const DEMO_ENTRENO_LABEL = 'Demo Ventiladores · Entreno';
export const CLAVE_CONSEJERO = 'admira.universidadEntreno.consejero';
/** Modo de la Demo Ventiladores unificada (Consejo | Entreno), recordado en localStorage. */
export const CLAVE_MODO = 'admira:ventiladores:modo';
export const MODOS = Object.freeze(['consejo', 'entreno']);
export const MODO_DEFECTO = 'consejo';
export function leerModo(raw) { return MODOS.includes(raw) ? raw : MODO_DEFECTO; }
export const PRINCIPAL = 1;
export const ROTACION_SEG = 45;
export const URL_EMISION = '/api/win95/emision?lista=entreno&tag=';

/** Consejeros sin pieza de retrato en el Stock (Tim Cook y Howard Schultz no tienen arte; Shotwell y Porat tampoco): entrenan con los 7 ventiladores en contenido. */
const SIN_RETRATO = [
  ['Tim Cook', 'COO', 'leyendas'], ['Howard Schultz', 'CXO', 'leyendas'],
  ['Gwynne Shotwell', 'COO', 'coetaneos'], ['Ruth Porat', 'CFO', 'coetaneos'],
];

/** Lista de la demo: todos los consejeros con su hashtag, máquina (01 Leyendas · 05 Coetáneos) y retrato del Stock si lo hay. */
export const CONSEJEROS = Object.freeze(Object.keys(HASHTAGS_CONSEJEROS).map((persona) => {
  const c = consejeroPorNombre(persona);
  const sr = SIN_RETRATO.find((x) => x[0] === persona);
  const gen = persona === 'Carlos Silva' ? 'leyendas' : (c ? c.generacion : (sr ? sr[2] : 'leyendas'));
  return Object.freeze({
    persona,
    rol: c ? c.rol : (sr ? sr[1] : ''),
    generacion: gen,
    hashtag: HASHTAGS_CONSEJEROS[persona],
    retrato: c ? c.id : null,
    img: c ? c.img : null,
  });
}));
export const CONSEJERO_DEFECTO = 'Carlos Silva';

export function consejeroEntreno(nombre) {
  return CONSEJEROS.find((c) => c.persona === nombre) || CONSEJEROS.find((c) => c.persona === CONSEJERO_DEFECTO);
}
/** Máquina donde entrena: la de su generación (Carlos, que preside las dos, por defecto en la 01; se puede cambiar). */
export function maquinaDe(consejero, clave) {
  const k = clave || (consejero.generacion === 'coetaneos' ? '05' : '01');
  return MAQUINAS.find((m) => m.clave === k) || MAQUINAS[0];
}

/** Ventiladores del consejero: 1 (principal) por defecto, o cualquiera de los 7 (Carlos 10-dic-2026). */
export const VENTILADORES = Object.freeze([1, 2, 3, 4, 5, 6, 7]);
export function ventiladorValido(n) { const v = Math.trunc(Number(n)); return v >= 1 && v <= 7 ? v : PRINCIPAL; }

/** Ventiladores en contenido: los 6 que no son el del consejero (los 7 si no tiene retrato en el Stock). */
export function ventiladoresContenido(consejero, ventilador = PRINCIPAL) {
  const v = ventiladorValido(ventilador);
  return VENTILADORES.filter((n) => !(consejero && consejero.retrato && n === v));
}
/** Cuántas rondas de rotación hay (1 = sin rotación). */
export function rondas(total, huecos = 6) { return total > huecos ? Math.ceil(total / huecos) : 1; }

/** Reparte las piezas entre los huecos: con ≤ huecos se repiten en círculo; con más, la ronda avanza de hueco en hueco. */
export function repartir(piezas, huecos, ronda = 0) {
  const lista = (Array.isArray(piezas) ? piezas : []).filter((p) => p && /^[A-Za-z0-9-]{1,80}$/.test(String(p.id || '')));
  const out = [];
  for (let k = 0; k < huecos; k++) out.push(lista.length ? lista[(lista.length <= huecos ? k : k + ronda * huecos) % lista.length] : null);
  return out;
}

/**
 * Escena «independiente» del entrenamiento. Sin piezas, los ventiladores secundarios repiten el retrato del consejero
 * (estado vacío claro: lo avisa la ventana) y, si no tiene retrato, no hay escena (null).
 */
export function escenaEntreno(maquina, consejero, piezas, ronda = 0, actual = null, ventilador = PRINCIPAL) {
  const c = consejero || consejeroEntreno(CONSEJERO_DEFECTO);
  const vp = ventiladorValido(ventilador);
  const fans = ventiladoresContenido(c, vp);
  const rep = repartir(piezas, fans.length, ronda);
  const ids = {};
  if (c.retrato) ids[String(vp)] = [c.retrato];
  fans.forEach((n, i) => {
    const p = rep[i];
    if (p) ids[String(n)] = [String(p.id)];
    else if (c.retrato) ids[String(n)] = [c.retrato];
  });
  if (!Object.keys(ids).length) return null;
  const out = { modo: 'independiente', ids };
  if (actual && actual.audio) out.audio = actual.audio;
  return out;
}

/** ¿La escena es la del entrenamiento actual? (no se guarda como «lo de antes») */
export function esEntreno(maquina, escena, consejero, ventilador = null) {
  if (!escena || escena.modo !== 'independiente' || !escena.ids) return false;
  const c = consejero || consejeroEntreno(CONSEJERO_DEFECTO);
  const vs = ventilador == null ? VENTILADORES : [ventiladorValido(ventilador)];
  return !!c.retrato && vs.some((n) => Array.isArray(escena.ids[String(n)]) && escena.ids[String(n)][0] === c.retrato) && !esDemo(maquina, escena);
}

/** Frase de estado según lo que devolvió la emisión (sin romper si falla, 0 contenidos o hay de sobra). */
export function textoContenidos(consejero, resultado) {
  const tag = '#' + consejero.hashtag;
  if (!resultado || resultado.ok === false) {
    const motivo = resultado && resultado.error === 'sesion' ? 'hace falta sesión en admira.live' : (resultado && resultado.error) || 'sin red';
    return 'No se pudo leer la playlist ' + tag + ' de admira.tv (' + motivo + ').';
  }
  const n = Number(resultado.total) || 0;
  if (!n) return 'Sin contenidos con ' + tag + ' todavía: etiqueta vídeos con ' + tag + ' en admira.tv. Mientras tanto los ventiladores repiten el retrato de ' + consejero.persona + '.';
  if (n > 6) return n + ' contenidos con ' + tag + ': se alternan de 6 en 6 cada ' + ROTACION_SEG + ' s (' + rondas(n) + ' rondas).';
  return n + (n === 1 ? ' contenido' : ' contenidos') + ' con ' + tag + (n < 6 ? ': se repiten en círculo para llenar los ventiladores.' : '.');
}
export function textoHashtags() {
  return CONSEJEROS.map((c) => c.persona + ' #' + c.hashtag).join(' · ');
}
/** Lo recordado del modo Entreno ({persona, maquina, ventilador}), saneado: consejero válido (Carlos por defecto), máquina 01/05 o la suya, ventilador 1-7 (1 por defecto). */
export function leerEntreno(raw) {
  const g = raw && typeof raw === 'object' ? raw : {};
  const c = consejeroEntreno(g.persona);
  const maquina = MAQUINAS.some((m) => m.clave === g.maquina) && g.persona === c.persona ? g.maquina : maquinaDe(c).clave;
  return { persona: c.persona, maquina, ventilador: ventiladorValido(g.ventilador) };
}
export { consejeroPorNombre, CONSEJEROS_VENTILADOR };

/* ── Gemelo digital de ainimation.studio dentro de la Demo Ventiladores (Carlos, 10-dic-2026: «vemos los cambios en el
   ordenador digital y vemos el real») ──
   El simulador vive en el repo csilvasantin/ainimation (digital-twins/admiranext01 y admiranext05, three.js) y se publica
   en www.ainimation.studio (Cloudflare Pages). Con ?embed=1 solo enseña el 3D y la tira de ventiladores. La ventana le manda
   por postMessage la misma escena «independiente» que envía (o enviará) a los ventiladores reales; el gemelo la pinta con las
   piezas del Stock como vista previa y, en vivo, la retira sola cuando el PC real informa la misma escena. */
export const ORIGEN_GEMELO = 'https://www.ainimation.studio';
export const GEMELOS = Object.freeze({
  '01': ORIGEN_GEMELO + '/digital-twins/admiranext01/?embed=1',
  '05': ORIGEN_GEMELO + '/digital-twins/admiranext05/?embed=1',
});
export const CLAVE_GEMELO = 'admira:ventiladores:gemelo';
export function mensajeGemelo(clave, escena, etiqueta) {
  const e = escena && escena.modo === 'independiente' && escena.ids ? { modo: 'independiente', ids: escena.ids } : null;
  return { type: 'admira:gemelo:escena', maquina: GEMELOS[clave] ? clave : '01', escena: e, etiqueta: String(etiqueta || '').slice(0, 60) };
}
export function leerGemelo(raw) {
  const g = raw && typeof raw === 'object' ? raw : {};
  return { abierto: g.abierto === true, clave: GEMELOS[g.clave] ? g.clave : '01' };
}

/* ── Tabla de consejeros tipo Excel (ListView «Detalles» de los 95): cabeceras que ordenan y columnas redimensionables ── */
export const CLAVE_TAM = 'admira:ventiladores:tam';
export const CLAVE_COLUMNAS = 'admira:ventiladores:columnas';
export const GRID_TABLA = 'demo-ventiladores-consejeros';
export const ORDEN_TABLA = Object.freeze({ key: 'Grupo', dir: 1 });
export const COLUMNAS_TABLA = Object.freeze([
  ['Retrato', 46], ['Nombre', 118], ['Cargo', 72], ['Expertise', 86], ['Grupo', 78], ['Hashtag', 82], ['Contenidos', 74], ['Ventilador', 92],
]);
/** Orden de columnas antes de añadir Expertise (anchos guardados como lista de 7). */
const COLUMNAS_ANTES_EXPERTISE = Object.freeze(['Retrato', 'Nombre', 'Cargo', 'Grupo', 'Hashtag', 'Contenidos', 'Ventilador']);
export const COLUMNA_MIN = 36;
export const COLUMNA_MAX = 420;
const anchoValido = (v, def) => { const x = Math.round(Number(v)); return Number.isFinite(x) ? Math.min(COLUMNA_MAX, Math.max(COLUMNA_MIN, x)) : def; };
/** Anchos guardados: lista (por posición; la antigua de 7 columnas se recoloca por nombre) u objeto {columna: ancho}. */
function anchosGuardados(cols, raw, antes) {
  return cols.map(([nombre, w], i) => {
    let v;
    if (Array.isArray(raw)) v = (antes && raw.length === antes.length && raw.length !== cols.length) ? raw[antes.indexOf(nombre)] : raw[i];
    else if (raw && typeof raw === 'object') v = raw[nombre];
    return anchoValido(v, w);
  });
}
export function leerColumnas(raw) { return anchosGuardados(COLUMNAS_TABLA, raw, COLUMNAS_ANTES_EXPERTISE); }
/** Tamaño recordado de la ventana (px del escritorio Win95), saneado; null si no hay. */
export function leerTam(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const n = (v, a, b) => { const x = Math.round(Number(v)); return Number.isFinite(x) ? Math.min(b, Math.max(a, x)) : null; };
  const w = n(raw.w, 360, 4000), h = n(raw.h, 240, 4000);
  if (w == null || h == null) return null;
  return { w, h, l: n(raw.l, 0, 4000) ?? 0, t: n(raw.t, 0, 4000) ?? 0 };
}
const GRUPO = { leyendas: 'Leyendas', coetaneos: 'Coetáneos' };
/** Grupo para la tabla: Carlos es el Presidente (está en las dos mesas). */
export function grupoDe(c) { return c.persona === CONSEJERO_DEFECTO ? 'Presidente' : (GRUPO[c.generacion] || ''); }
/**
 * Filas de la tabla (los 18 consejeros con hashtag). `maquinas` = MAQUINAS con la elección aplicada (modo Consejo),
 * `entreno` = {persona, maquina, ventilador} (modo Entreno), `cuentas` = {hashtag: nº de contenidos | null}.
 */
export function filasTabla({ modo = 'consejo', maquinas = MAQUINAS, entreno = null, cuentas = {}, expertise = null } = {}) {
  return CONSEJEROS.map((c) => {
    let ventilador = '';
    if (modo === 'entreno') {
      if (entreno && entreno.persona === c.persona) ventilador = (entreno.maquina || maquinaDe(c).clave) + ' · V' + ventiladorValido(entreno.ventilador);
    } else {
      ventilador = maquinas.flatMap((m) => m.fans.filter((x) => x.persona === c.persona).map((x) => m.clave + ' · V' + x.n)).join(', ');
    }
    const k = cuentas ? cuentas[c.hashtag] : undefined;
    return {
      persona: c.persona, rol: c.persona === CONSEJERO_DEFECTO ? 'Presidente' : (c.rol || ''), grupo: grupoDe(c),
      hashtag: '#' + c.hashtag, tag: c.hashtag, expertise: expertiseDe(c.hashtag, expertise), contenidos: Number.isFinite(k) ? k : null, ventilador, img: c.img,
      asignable: modo === 'entreno' || !!c.retrato, actual: modo === 'entreno' ? !!(entreno && entreno.persona === c.persona) : !!ventilador,
    };
  });
}
/** Valor de cada columna para ordenar (contenidos como número; vacío al final). */
export function valorTabla(f, key) {
  switch (key) {
    case 'Retrato': case 'Nombre': return f.persona;
    case 'Cargo': return f.rol;
    case 'Expertise': return f.expertise;
    case 'Grupo': return f.grupo;
    case 'Hashtag': return f.hashtag;
    case 'Contenidos': return f.contenidos == null ? '' : f.contenidos;
    case 'Ventilador': return f.ventilador;
    default: return f[key];
  }
}
/** Ordena como la retícula de los 95: texto con números naturales, vacíos al final en asc y desc. */
export function ordenarTabla(filas, key, dir = 1) {
  const d = dir < 0 ? -1 : 1;
  return filas.slice().sort((a, b) => {
    const va = valorTabla(a, key), vb = valorTabla(b, key);
    const ea = va === '' || va == null, eb = vb === '' || vb == null;
    if (ea && eb) return a.persona.localeCompare(b.persona, 'es');
    if (ea) return 1;
    if (eb) return -1;
    const c = (typeof va === 'number' && typeof vb === 'number') ? va - vb : String(va).localeCompare(String(vb), 'es', { sensitivity: 'base', numeric: true });
    return (c * d) || a.persona.localeCompare(b.persona, 'es');
  });
}

/* ── Zona inferior como hoja de cálculo (Carlos, 10-dic-2026: «en la zona inferior no está aplicada la cuadrícula como si
   fuera una hoja de cálculo, que sí está en la superior»). Mismo ListView «Detalles» con cabeceras, cuadrícula, columnas
   redimensionables y ordenables. Modo Consejo: una hoja por máquina (Leyendas · 01 y Coetáneos · 05). Modo Entreno: la
   lista de los 7 ventiladores. ── */
export const COLUMNAS_INFERIOR_CONSEJO = Object.freeze([
  ['Ventilador', 72], ['Retrato', 52], ['Consejero', 118], ['Cargo', 78], ['Expertise', 86], ['Estado', 96],
]);
export const COLUMNAS_INFERIOR_ENTRENO = Object.freeze([
  ['Ventilador', 72], ['Retrato', 52], ['Consejero', 118], ['Cargo', 78], ['Expertise', 86], ['Contenido', 220],
]);
export const CLAVE_COLUMNAS_INFERIOR = 'admira:ventiladores:columnas-inferior';
export const GRID_INFERIOR_CONSEJO = 'demo-ventiladores-inferior-consejo';
export const GRID_INFERIOR_ENTRENO = 'demo-ventiladores-inferior-entreno';
export const ORDEN_INFERIOR = Object.freeze({ key: 'Ventilador', dir: 1 });
export function leerColumnasInferior(raw, modo = 'consejo') {
  const cols = modo === 'entreno' ? COLUMNAS_INFERIOR_ENTRENO : COLUMNAS_INFERIOR_CONSEJO;
  return anchosGuardados(cols, raw, null);
}
const HASHTAG_DE = (persona) => HASHTAGS_CONSEJEROS[persona] || '';
/** Filas de la hoja de una máquina en modo Consejo: un ventilador por fila; `destino` = {clave, n} marcado en la tabla. */
export function filasInferiorConsejo(maquina, { destino = null, eleccion = null, expertise = null } = {}) {
  const el = (eleccion && eleccion[maquina.clave]) || {};
  return maquina.fans.map((x) => {
    const marcado = !!(destino && destino.clave === maquina.clave && Number(destino.n) === Number(x.n));
    const cambiado = !!el[String(x.n)];
    return {
      n: x.n, persona: x.persona, rol: x.rol, img: x.img, clave: maquina.clave,
      expertise: expertiseDe(HASHTAG_DE(x.persona), expertise),
      estado: (marcado ? 'marcado' : '') + (cambiado ? (marcado ? ' · cambiado' : 'cambiado') : (marcado ? '' : 'de serie')),
      marcado,
    };
  });
}
/** Filas de la hoja de ventiladores en modo Entreno a partir de lo que pinta la lista (ueFilas): {n, principal, img, txt, tipo, vacio}. */
export function filasInferiorEntreno(filas, consejero, expertise = null) {
  const c = consejero || {};
  const exp = expertiseDe(c.hashtag, expertise);
  return (filas || []).map((f) => ({
    n: f.n, principal: !!f.principal, vacio: !!f.vacio, img: f.img || null, tipo: f.tipo || '',
    persona: f.principal ? (c.persona || '') : '', rol: f.principal ? (c.rol || '') : '',
    expertise: f.principal ? exp : '',
    contenido: f.principal ? (c.persona || '') + ' · retrato' : (f.txt || ''),
  }));
}
/** Ordena filas de la zona inferior por una columna (Ventilador como número; vacíos al final). */
export function ordenarInferior(filas, key, dir = 1) {
  const d = dir < 0 ? -1 : 1;
  const val = (f) => {
    switch (key) {
      case 'Ventilador': return Number(f.n);
      case 'Retrato': case 'Consejero': return f.persona || '';
      case 'Cargo': return f.rol || '';
      case 'Expertise': return f.expertise || '';
      case 'Estado': return f.estado || '';
      case 'Contenido': return f.contenido || '';
      default: return '';
    }
  };
  return (filas || []).slice().sort((a, b) => {
    const va = val(a), vb = val(b);
    const ea = va === '' || va == null, eb = vb === '' || vb == null;
    if (ea && eb) return a.n - b.n;
    if (ea) return 1;
    if (eb) return -1;
    const c = (typeof va === 'number' && typeof vb === 'number') ? va - vb : String(va).localeCompare(String(vb), 'es', { sensitivity: 'base', numeric: true });
    return (c * d) || a.n - b.n;
  });
}
