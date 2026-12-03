/**
 * Guion de la presentación de PortAventuraNeXT por los consejeros (Carlos, 3-dic-2026, t157u):
 * «la parte inicial donde la comentan los consejeros basados en un guion que se tiene que poder
 * editar y todo se lanza desde Win95 o desde donde pone escribe aquí poniendo demo PortAventuraNeXT».
 *
 * - El guion vive en el servidor (KV, /api/consejo/guion) y se edita en Win95 → Correo → Conversaciones (tras la puerta de
 *   admira.live; guardar pide la sesión de Google de admira.live).
 * - La sala (assets/consejo-guion.js) lo dice línea a línea: cada consejero con SU voz
 *   (AdmiraVoces: Lasseter = Leo es-ES, la voz de Mira solo la usa Mira) y su subtítulo en la mesa.
 *   Carlos Silva es una persona real: su línea sale solo en subtítulo, sin voz sintética.
 * - Al terminar sigue con el control de la demo (admiranext.com/demo/PortAventuraNeXT/control/).
 *   Las pantallas de las salas no se tocan desde aquí: la cadena de mando sigue en el control.
 * Puro (sin DOM): lo usan la sala, el editor, Win95, la API y los tests.
 */

export const GUION_ID = 'pan';
export const CLAVE_KV = 'consejo:guion:pan-intro:v1';
export const VERSION = 1;
export const MAX_CUERPO = 64 * 1024;
export const MAX_LINEAS = 40;
export const MAX_TEXTO = 600;
export const MAX_TITULO = 120;
export const PAUSA_DEFECTO = 700;
export const PAUSA_MAX = 15000;
export const DURACION_MAX = 120;
export const CLAVE_MEDIDO = 'guion-pan-medido';

export const URL_API = '/api/consejo/guion';
export const URL_EDITOR = '/windows95/?abrir=conversaciones';
export const URL_SALA = '/?guion=pan';
export const URL_PUBLICA_SALA = 'https://www.admira.live/?guion=pan';
export const URL_PUBLICA_EDITOR = 'https://www.admira.live/windows95/?abrir=conversaciones';
export const URL_CONTROL_PAN = 'https://www.admiranext.com/demo/PortAventuraNeXT/control/';
export const URL_SHOW_PAN = 'https://www.admiranext.com/demo/PortAventuraNeXT/show/';

/** Quién puede hablar en el guion y en qué mesa se sienta (las dos fotos del Consejo). */
export const CONSEJEROS = Object.freeze([
  { persona: 'Steve Jobs', mesa: 'leyendas', rol: 'CEO' },
  { persona: 'Steve Wozniak', mesa: 'leyendas', rol: 'CTO' },
  { persona: 'Warren Buffett', mesa: 'leyendas', rol: 'CFO' },
  { persona: 'Carlos Silva', mesa: 'leyendas', rol: 'Arquitecto', sinVoz: true },
  { persona: 'Dieter Rams', mesa: 'leyendas', rol: 'CDO' },
  { persona: 'Walt Disney', mesa: 'leyendas', rol: 'CCO' },
  { persona: 'George Lucas', mesa: 'leyendas', rol: 'CSO' },
  { persona: 'Elon Musk', mesa: 'coetaneos', rol: 'CEO' },
  { persona: 'Jensen Huang', mesa: 'coetaneos', rol: 'CTO' },
  { persona: 'Mira Murati', mesa: 'coetaneos', rol: 'COO' },
  { persona: 'Jony Ive', mesa: 'coetaneos', rol: 'CDO' },
  { persona: 'John Lasseter', mesa: 'coetaneos', rol: 'CCO' },
  { persona: 'Ryan Reynolds', mesa: 'coetaneos', rol: 'CSO' },
].map(Object.freeze));

export const ACCIONES = Object.freeze({
  '': 'Nada',
  mapa: 'Mapa de PortAventura en el centro de la mesa',
  'quitar-mapa': 'Quitar el mapa de la mesa',
});

const PORCLAVE = new Map(CONSEJEROS.map((c) => [norm(c.persona), c]));
const ALIAS = Object.freeze({
  jobs: 'Steve Jobs', steve: 'Steve Jobs', woz: 'Steve Wozniak', wozniak: 'Steve Wozniak',
  buffett: 'Warren Buffett', warren: 'Warren Buffett', carlos: 'Carlos Silva', 'carlos silva santin': 'Carlos Silva',
  arquitecto: 'Carlos Silva', rams: 'Dieter Rams', dieter: 'Dieter Rams', disney: 'Walt Disney', walt: 'Walt Disney',
  lucas: 'George Lucas', george: 'George Lucas', elon: 'Elon Musk', musk: 'Elon Musk', jensen: 'Jensen Huang',
  huang: 'Jensen Huang', mira: 'Mira Murati', murati: 'Mira Murati', jony: 'Jony Ive', ive: 'Jony Ive',
  lasseter: 'John Lasseter', john: 'John Lasseter', ryan: 'Ryan Reynolds', reynolds: 'Ryan Reynolds',
});

function norm(s) {
  return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
}

/** Nombre canónico del consejero, o null si no está en las mesas. */
export function consejero(persona) {
  const n = norm(persona);
  if (!n) return null;
  if (PORCLAVE.has(n)) return PORCLAVE.get(n);
  if (ALIAS[n]) return PORCLAVE.get(norm(ALIAS[n]));
  return null;
}

export function mesaDe(persona) {
  const c = consejero(persona);
  return c ? c.mesa : null;
}

/** Guion de serie, en castellano de España (Carlos, 3-dic-2026): una reunión del Consejo en tres
 *  tiempos, los tres lanzados desde Win95 → Inicio → Documentos. 1) El sistema operativo propio
 *  (Admira 95, Netscape y la página de 1997). 2) El propio Consejo como equipo de presentación
 *  (cada uno con su voz, guion editable en Correo → Conversaciones, Demo Ventiladores). 3) La
 *  propuesta: la tienda de PortAventura convertida en Stranger Things con Physical AI (gemelo del
 *  Stream Deck hoy, Hawkins Supply Co. como gemelo de la tienda de NetflixVentura).
 *  duracion = segundos del turno (0 = se calcula del texto). */
export const GUION_DEFECTO = Object.freeze({
  id: GUION_ID,
  titulo: 'PortAventuraNeXT · el Consejo presenta en tres tiempos',
  lineas: Object.freeze([
    { persona: 'Steve Jobs', texto: 'Empezamos. Hoy el Consejo presenta PortAventuraNeXT en tres tiempos: el sistema operativo que acabáis de ver, este equipo de presentación y una propuesta para la tienda. Woz, el primer tiempo es tuyo: ¿qué era esa pantalla con nubes?', pausa: 600, duracion: 0, accion: 'mapa' },
    { persona: 'Steve Wozniak', texto: 'Era Windows 95, pero nuestro: Admira 95. Arranca con las nubes de Admira, abre Netscape, el módem marca seis segundos y entra en la página de 1997: «¡Bienvenidos a Admira!», con su contador de visitas y el perro de la dinamita. No es un decorado: todo lo que veréis hoy se lanza desde ahí.', pausa: 600, duracion: 0, accion: '' },
    { persona: 'Dieter Rams', texto: 'Y fijaos en lo que no hay: ni un menú de más. Un escritorio, Documentos y una caja que dice «escribe aquí». Menos, pero mejor. Walt, el segundo tiempo.', pausa: 600, duracion: 0, accion: '' },
    { persona: 'Walt Disney', texto: 'Segundo tiempo: nosotros. Somos el equipo de presentación más potente del mundo, y no por los nombres: porque cada uno habla con su voz y su subtítulo en la mesa, y el guion se escribe en Win95, en Correo, en Conversaciones. Lo que decimos hoy se cambia mañana sin tocar código. George, ¿y fuera de la pantalla?', pausa: 600, duracion: 0, accion: '' },
    { persona: 'George Lucas', texto: 'También salimos de ella. Con Demo Ventiladores, las Leyendas giramos en los ventiladores del superordenador del 01 y los Coetáneos en los del 05. El Consejo se ve, se oye y se toca. Elon, el tercer tiempo lo abrís vosotros.', pausa: 600, duracion: 0, accion: '' },
    { persona: 'Elon Musk', texto: 'Tercer tiempo, la propuesta: convertir la tienda de PortAventura en Stranger Things con Physical AI. No una tienda temática: una tienda que sabe quién entra, qué coge y qué está pasando en el parque. Jensen, explica Physical AI con algo que ya tenemos.', pausa: 600, duracion: 0, accion: '' },
    { persona: 'Jensen Huang', texto: 'El gemelo digital del Stream Deck. En Demo StreamDeck veis el objeto físico y su gemelo con la telemetría en vivo: pulsas un botón de verdad y el digital lo sabe al instante, y al revés. Eso es Physical AI: lo físico y lo digital con el mismo reloj. Mira, llévalo a la tienda.', pausa: 600, duracion: 0, accion: '' },
    { persona: 'Mira Murati', texto: 'En la tienda el objeto físico es el producto. El visitante coge una camiseta de Hawkins y el escaparate reacciona: se da la vuelta al Upside Down. Nadie pulsa nada detrás de un mostrador: lo mueve lo que hace la gente.', pausa: 600, duracion: 0, accion: '' },
    { persona: 'Jony Ive', texto: 'Y ya existe en prototipo: Hawkins Supply Co., el gemelo digital de la tienda de NetflixVentura. Un recorrido en primera persona por la ropa, los coleccionables, el arcade y, al fondo, el portal. Lo que diseñamos en el gemelo es lo que se construye en la tienda.', pausa: 600, duracion: 0, accion: '' },
    { persona: 'John Lasseter', texto: 'Y el visitante no se lleva una camiseta: se lleva el capítulo que acaba de vivir. La tienda es el último acto de la atracción, no el pasillo de salida.', pausa: 600, duracion: 0, accion: '' },
    { persona: 'Warren Buffett', texto: 'A mí me vale con un dato: cada escaparate sabe cuánta gente tiene delante y qué producto se cogió. Si se mide, se vende. Y el gemelo nos lo cuenta antes de poner un solo ladrillo.', pausa: 600, duracion: 0, accion: '' },
    { persona: 'Steve Jobs', texto: 'Tres tiempos, una sola historia: el sistema es nuestro, el equipo somos nosotros y la tienda es Hawkins. Carlos, cuando quieras.', pausa: 600, duracion: 0, accion: '' },
    { persona: 'Carlos Silva', texto: 'Gracias, Consejo. Volvemos a Win95, Documentos, «Demo Tienda Virtual Stranger Things», y entramos en Hawkins Supply Co. El control de la demo queda abierto en esta pestaña.', pausa: 900, duracion: 0, accion: '' },
  ].map(Object.freeze)),
  continuar: Object.freeze({ url: URL_CONTROL_PAN, auto: true, segundos: 8 }),
});

/** Segundos que tarda en decirse un texto en castellano (voz del Consejo, ~14 caracteres/s). */
export function estimarSegundos(texto) {
  const n = String(texto || '').trim().length;
  return n ? Math.round((n / 14 + 0.8) * 10) / 10 : 0;
}

/** Duración del turno en segundos: la fijada en el editor o, si es 0, la estimada del texto. */
export function duracionLinea(l) {
  const d = Number(l && l.duracion);
  return d > 0 ? d : estimarSegundos(l && l.texto);
}

/** Tiempos de la presentación: inicio y fin de cada turno (s, con la pausa) y el total. */
export function tiemposGuion(guion) {
  const lineas = (guion && guion.lineas) || [];
  let t = 0;
  const filas = lineas.map((l) => {
    const dur = duracionLinea(l);
    const inicio = t;
    t += dur + (Math.max(0, Number(l.pausa) || 0) / 1000);
    return { inicio: Math.round(inicio * 10) / 10, duracion: dur, fin: Math.round(t * 10) / 10, fija: Number(l.duracion) > 0 };
  });
  return { filas, total: Math.round(t * 10) / 10 };
}

/** 75.4 → «1:15». */
export function mmss(seg) {
  const s = Math.max(0, Math.round(Number(seg) || 0));
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}

const HOSTS_CONTINUAR = /^(?:www\.)?(?:admiranext\.com|admira\.live|portaventuranext\.com)$/i;

/** URL de «seguir»: solo https y solo las webs de la demo; si no, la del control. */
export function urlContinuarSegura(u) {
  try {
    const url = new URL(String(u || ''), 'https://www.admira.live/');
    if (url.protocol !== 'https:' || !HOSTS_CONTINUAR.test(url.hostname)) return URL_CONTROL_PAN;
    return url.href;
  } catch (e) {
    return URL_CONTROL_PAN;
  }
}

function texto(v, max) {
  return String(v == null ? '' : v).replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
}

function entero(v, def, min, max) {
  const n = Math.round(Number(v));
  if (!Number.isFinite(n)) return def;
  return Math.max(min, Math.min(max, n));
}

/** Sanea un guion recibido del editor. Devuelve { guion, errores }. Nunca lanza. */
export function sanearGuion(entrada) {
  const errores = [];
  const e = entrada && typeof entrada === 'object' ? entrada : {};
  const crudas = Array.isArray(e.lineas) ? e.lineas : [];
  if (crudas.length > MAX_LINEAS) errores.push('máximo ' + MAX_LINEAS + ' líneas: sobran ' + (crudas.length - MAX_LINEAS));
  const lineas = [];
  crudas.slice(0, MAX_LINEAS).forEach((l, i) => {
    const c = consejero(l && l.persona);
    const t = texto(l && l.texto, MAX_TEXTO);
    if (!c) { errores.push('línea ' + (i + 1) + ': consejero desconocido «' + texto(l && l.persona, 40) + '»'); return; }
    if (!t) { errores.push('línea ' + (i + 1) + ': texto vacío'); return; }
    const accion = Object.prototype.hasOwnProperty.call(ACCIONES, String(l.accion || '')) ? String(l.accion || '') : '';
    const dur = Math.round(Math.max(0, Math.min(DURACION_MAX, Number(l.duracion) || 0)) * 10) / 10;
    lineas.push({ persona: c.persona, texto: t, pausa: entero(l.pausa, PAUSA_DEFECTO, 0, PAUSA_MAX), duracion: dur, accion });
  });
  const c = e.continuar && typeof e.continuar === 'object' ? e.continuar : {};
  const guion = {
    id: GUION_ID,
    titulo: texto(e.titulo, MAX_TITULO) || GUION_DEFECTO.titulo,
    lineas,
    continuar: {
      url: urlContinuarSegura(c.url || URL_CONTROL_PAN),
      auto: c.auto !== false,
      segundos: entero(c.segundos, 8, 0, 60),
    },
  };
  if (!lineas.length) errores.push('el guion no tiene ninguna línea válida');
  return { guion, errores };
}

/** El guion que se dice: el guardado si es válido, si no el de serie. */
export function guionEfectivo(guardado) {
  if (guardado && Array.isArray(guardado.lineas)) {
    const { guion } = sanearGuion(guardado);
    if (guion.lineas.length) return guion;
  }
  return sanearGuion(GUION_DEFECTO).guion;
}

/** «demo PortAventuraNeXT» en la caja «escribe aquí» (mayúsculas, tildes y barra inicial dan igual). */
export function esComandoDemoPan(t) {
  const s = norm(t).replace(/^\//, '');
  return /^(?:lanza(?:r)?\s+(?:la\s+)?)?demo\s+port\s?aventura\s?next$/.test(s);
}

/** Resumen corto para Win95: «11 líneas · Jobs, Lucas, …». */
export function resumenGuion(guion) {
  const g = guion && Array.isArray(guion.lineas) ? guion : GUION_DEFECTO;
  const quien = [];
  for (const l of g.lineas) {
    const apellido = String(l.persona || '').split(' ').slice(-1)[0];
    if (apellido && !quien.includes(apellido)) quien.push(apellido);
  }
  return g.lineas.length + (g.lineas.length === 1 ? ' línea' : ' líneas') + ' · ' + quien.join(', ');
}

/** Hora de Madrid para «guardado a las…». */
export function horaMadrid(iso) {
  const d = new Date(iso);
  if (!iso || Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('es-ES', { timeZone: 'Europe/Madrid', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false }).format(d).replace(/\./g, '') + ' (Madrid)';
}
