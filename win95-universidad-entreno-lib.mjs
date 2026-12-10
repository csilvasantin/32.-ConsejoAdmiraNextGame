/**
 * Demo Universidad Entreno (Inicio > Documentos) · Carlos, 10-dic-2026:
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
import { MAQUINAS, STORE, CLAVE_PREVIO, CONSEJEROS_VENTILADOR, consejeroPorNombre, guardarPrevio, esDemo, enlaceConsejo, motivoFallo, textoOrden, confirmaEstado } from './win95-demo-ventiladores-lib.mjs?v=20261210-menu-h';
import { HASHTAGS_CONSEJEROS, tagConsejero } from './win95-emision-lib.mjs?v=20261210-entreno';

export { MAQUINAS, STORE, CLAVE_PREVIO, guardarPrevio, enlaceConsejo, motivoFallo, textoOrden, confirmaEstado, HASHTAGS_CONSEJEROS, tagConsejero };
export const DEMO_ENTRENO_LABEL = 'Demo Universidad Entreno';
export const CLAVE_CONSEJERO = 'admira.universidadEntreno.consejero';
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

/** Ventiladores en contenido: del 2 al 7 (y también el 1 si el consejero no tiene retrato en el Stock). */
export function ventiladoresContenido(consejero) {
  const n = [];
  for (let i = consejero && consejero.retrato ? PRINCIPAL + 1 : PRINCIPAL; i <= 7; i++) n.push(i);
  return n;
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
export function escenaEntreno(maquina, consejero, piezas, ronda = 0, actual = null) {
  const c = consejero || consejeroEntreno(CONSEJERO_DEFECTO);
  const fans = ventiladoresContenido(c);
  const rep = repartir(piezas, fans.length, ronda);
  const ids = {};
  if (c.retrato) ids[String(PRINCIPAL)] = [c.retrato];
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
export function esEntreno(maquina, escena, consejero) {
  if (!escena || escena.modo !== 'independiente' || !escena.ids) return false;
  const c = consejero || consejeroEntreno(CONSEJERO_DEFECTO);
  return !!c.retrato && Array.isArray(escena.ids[String(PRINCIPAL)]) && escena.ids[String(PRINCIPAL)][0] === c.retrato && !esDemo(maquina, escena);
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
export { consejeroPorNombre, CONSEJEROS_VENTILADOR };
