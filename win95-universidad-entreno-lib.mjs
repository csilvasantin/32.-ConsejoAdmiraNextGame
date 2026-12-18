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
export { TAGS_ENTRENO_CONSEJERO, tagEntrenoConsejero } from './win95-entrenar-lib.mjs';
export { EXPERTISE_CONSEJEROS, expertiseDe, guardarExpertise, CLAVE_EXPERTISE, EXPERTISE_MAX } from './win95-emision-lib.mjs?v=20261210-entreno';
/* Consejero que aprende (Carlos, 16-dic-2026): tercer contenido del Entreno (#consejero<Nombre> → lo ya suyo → los últimos del Stock). */
export * as Aprende from './win95-consejero-aprende-lib.mjs?v=20261216-universidad';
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

/** Consejeros sin pieza de retrato en el Stock (Howard Schultz no tiene arte): entrena con los 7 ventiladores en contenido. Las sillas vacías (COO de Leyendas, CFO de Coetáneos) no entrenan. */
const SIN_RETRATO = [
  ['Howard Schultz', 'CXO', 'leyendas'],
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
/* Destino de «Ventiladores de» en Entreno (Carlos, 18-dic-2026): si el panel Gemelo digital está abierto en AdmiraNeXT01 o 05,
   esa máquina es el destino por defecto y cambiar de consejero NO la mueve. Sin gemelo abierto (o sin máquina de gemelo válida)
   se respeta la máquina pedida o, si no hay, la del grupo del consejero (Leyendas → 01, Coetáneos → 05). */
export function maquinaGemeloAbierto(gemelo) {
  return gemelo && gemelo.abierto && (gemelo.clave === '01' || gemelo.clave === '05') ? gemelo.clave : null;
}
export function maquinaDestinoEntreno(consejero, pedida, gemelo) {
  const g = maquinaGemeloAbierto(gemelo);
  if (g) return g;
  return maquinaDe(consejero, pedida === '01' || pedida === '05' ? pedida : null).clave;
}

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
 * Más vídeos que ventiladores (Carlos, 14-dic-2026: «si hay más los alternamos a medida que se acaben de reproducir»):
 * cada ventilador recibe SU lista (reparto en cartas: ventilador 2 → 1, 7, 13…; 3 → 2, 8, 14…) y el canal de admira.tv
 * pasa a la siguiente al acabar cada vídeo, sin temporizador y aunque la ventana esté cerrada. Las listas no se pisan,
 * así que un ventilador pasa siempre a un vídeo que no está en otro. El canal admite 12 piezas por ventilador.
 */
export const MAX_LISTA_VENTILADOR = 12;
export function listasPorVentilador(piezas, huecos = 6, tope = MAX_LISTA_VENTILADOR) {
  const lista = (Array.isArray(piezas) ? piezas : []).filter((p) => p && /^[A-Za-z0-9-]{1,80}$/.test(String(p.id || '')));
  const out = Array.from({ length: huecos }, () => []);
  lista.forEach((p, i) => { const k = i % huecos; if (out[k].length < tope && !out[k].includes(String(p.id))) out[k].push(String(p.id)); });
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
  const validas = (Array.isArray(piezas) ? piezas : []).filter((p) => p && /^[A-Za-z0-9-]{1,80}$/.test(String(p.id || '')));
  const listas = validas.length > fans.length ? listasPorVentilador(validas, fans.length) : null;
  fans.forEach((n, i) => {
    const p = rep[i];
    if (listas) ids[String(n)] = listas[i];
    else if (p) ids[String(n)] = [String(p.id)];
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
  if (n > 6) return n + ' contenidos con ' + tag + ': cada ventilador pasa al siguiente de su lista cuando acaba su vídeo.';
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
// «Previo» (Carlos, 16-dic-2026: «a la derecha del número de ventilador tiene que haber un previo de lo que emite cada
// ventilador como en el gemelo digital»): el último fotograma que el puente sube al gemelo, refrescado cada PREVIO_CADA_MS.
export const COLUMNAS_INFERIOR_CONSEJO = Object.freeze([
  ['Ventilador', 72], ['Previo', 44], ['Retrato', 52], ['Consejero', 118], ['Cargo', 78], ['Expertise', 86], ['Estado', 96],
]);
export const COLUMNAS_INFERIOR_ENTRENO = Object.freeze([
  ['Ventilador', 72], ['Previo', 44], ['Retrato', 52], ['Consejero', 118], ['Cargo', 78], ['Expertise', 86], ['Contenido', 220],
]);
// Columnas de antes del «Previo»: los anchos guardados con ellas se recolocan por nombre (el Previo coge su ancho de serie).
const COLUMNAS_INFERIOR_ANTES = Object.freeze({
  consejo: Object.freeze(['Ventilador', 'Retrato', 'Consejero', 'Cargo', 'Expertise', 'Estado']),
  entreno: Object.freeze(['Ventilador', 'Retrato', 'Consejero', 'Cargo', 'Expertise', 'Contenido']),
});
export const PREVIO_CADA_MS = 3000;
/** Previo en vivo del ventilador `n` de la máquina `clave` ('01' | '05'): la miniatura que el puente sube al gemelo
 *  (`<api>/miniatura/<n>.jpg`). El gemelo exige el Origin de admira.live, así que la página la pide con
 *  `<img crossorigin="anonymous">`; `t` evita la caché del navegador al refrescar. */
export function previoVentilador(clave, n, t = 0) {
  const m = MAQUINAS.find((x) => x.clave === String(clave));
  const k = Number(n);
  if (!m || !m.api || !Number.isInteger(k) || k < 1 || k > m.fans.length) return null;
  return m.api + '/miniatura/' + k + '.jpg' + (t ? '?t=' + Math.round(Number(t)) : '');
}
export const CLAVE_COLUMNAS_INFERIOR = 'admira:ventiladores:columnas-inferior';
export const GRID_INFERIOR_CONSEJO = 'demo-ventiladores-inferior-consejo';
export const GRID_INFERIOR_ENTRENO = 'demo-ventiladores-inferior-entreno';
export const ORDEN_INFERIOR = Object.freeze({ key: 'Ventilador', dir: 1 });
export function leerColumnasInferior(raw, modo = 'consejo') {
  const cols = modo === 'entreno' ? COLUMNAS_INFERIOR_ENTRENO : COLUMNAS_INFERIOR_CONSEJO;
  return anchosGuardados(cols, raw, COLUMNAS_INFERIOR_ANTES[modo === 'entreno' ? 'entreno' : 'consejo']);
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
      case 'Ventilador': case 'Previo': return Number(f.n);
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

/* ── Fichas de entreno (Carlos, 14-dic-2026): «en el ventilador 1 esté la imagen del consejero y en los otros 6 información
   relativa a él para que entrene y mejore, vamos con Steve Jobs para probarlo».
   Seis fichas 400×400 (fondo negro, alto contraste, texto corto) por consejero, ya en el Stock con los tags
   entreno-consejero + fichas-entreno + su hashtag. Contenido = {'fichas'}: el ventilador del consejero (1 por defecto)
   lleva su retrato de siempre y los otros 6 llevan, cada uno, la ficha de SU número (ventilador 2 → ficha 2 … ventilador 7 → ficha 7),
   en el orden de categorías de abajo. Si el consejero va a otro ventilador, ese queda libre para su ficha y el del consejero no lleva ficha.
   Consejero sin fichas todavía: sigue con su playlist por hashtag (vídeos), como hasta ahora. ── */
export const CONTENIDOS_ENTRENO = Object.freeze(['fichas', 'videos', 'aprende']);
export const CLAVE_CONTENIDO = 'admira:ventiladores:entreno-contenido';
export const CATEGORIAS_FICHAS = Object.freeze({
  2: 'Quién es', 3: 'Principios', 4: 'Cómo decide', 5: 'Su filtro', 6: 'En el Consejo', 7: 'Para mejorar',
});
const fc = (n, id, texto) => Object.freeze({ n, id, categoria: CATEGORIAS_FICHAS[n], texto, tipo: 'imagen' });
export const FICHAS_ENTRENO = Object.freeze({
  'Steve Jobs': Object.freeze([
    fc(2, '1797242586719-aj22mg', 'CEO · Leyendas · Producto, criterio y foco extremo'),
    fc(3, '1797242591704-ea03b5', '«Focusing is about saying no» · Steve Jobs, WWDC 1997'),
    fc(4, '1797242596313-oxlabw', 'Primero marca el rumbo · el feedback solo valida'),
    fc(5, '1797242601944-4n3obx', '¿Es lo bastante bueno para llevar nuestro nombre?'),
    fc(6, '1797242607132-xunj09', 'Claridad radical: se entiende de un vistazo o no es producto'),
    fc(7, '1797242615509-v32i54', 'Backlog de 3 esenciales · un «no» documentado · Lego, no megaproyecto'),
  ]),
  /* 15-dic-2026 (Carlos, 11:14): fichas de texto para los consejeros SIN vídeos #entreno<Nombre>. Mismo formato que las de Jobs
     (6 fichas 400×400 en el Stock, tags entreno-consejero + fichas-entreno + su hashtag). Contenido factual, sin citas inventadas;
     en los Coetáneos, su biografía pública y su cargo en AdmiraNeXT. Solo entran como reserva cuando el consejero no tiene vídeos. */
  'Walt Disney': Object.freeze([
    fc(2, '1797333271441-i5hufy', 'CCO · Leyendas · Animación, parques y narración'),
    fc(3, '1797333276931-m57x5d', 'Primero la historia · luego la técnica y el dibujo'),
    fc(4, '1797333282388-kmjdd3', 'Storyboard antes que producción · cada escena se prueba contada en imágenes'),
    fc(5, '1797333287159-alw2cw', '¿Emociona y se entiende para todos los públicos?'),
    fc(6, '1797333292601-ufba8o', 'Experiencias que se recuerdan · personajes con alma'),
    fc(7, '1797333297565-hp2ex0', 'Storyboard de la demo · un personaje guía · un final memorable'),
  ]),
  'George Lucas': Object.freeze([
    fc(2, '1797333303229-yi57uc', 'CSO · Leyendas · Mundos, saga y efectos visuales · creador de Star Wars'),
    fc(3, '1797333309087-3i61eg', 'Un mito moderno · héroes, viaje y transformación'),
    fc(4, '1797333314349-6yyhyb', 'Piensa en la saga completa y en la tecnología que hará falta'),
    fc(5, '1797333326098-dim0wv', '¿El mundo tiene reglas propias y coherentes?'),
    fc(6, '1797333331003-rn688s', 'Estrategia a largo plazo · construir el universo pieza a pieza'),
    fc(7, '1797333335786-czhjfg', 'Mapa del universo · arco en tres actos · biblia visual del proyecto'),
  ]),
  'Warren Buffett': Object.freeze([
    fc(2, '1797333340725-ma7zkq', 'CFO · Leyendas · Inversión a largo plazo y valor · Berkshire Hathaway'),
    fc(3, '1797333345262-xpag3n', 'Entender el negocio antes de invertir · círculo de competencia'),
    fc(4, '1797333350203-30sec5', 'Ventaja competitiva duradera · buen negocio, buen equipo y precio razonable'),
    fc(5, '1797333355647-ikqq75', '¿Lo entendemos y crea valor dentro de 10 años?'),
    fc(6, '1797333361048-hpts97', 'Números claros · coste, margen y retorno'),
    fc(7, '1797333366430-zyujen', 'Una página por proyecto · coste y retorno esperados · riesgo principal anotado'),
  ]),
  'Dieter Rams': Object.freeze([
    fc(2, '1797333371372-ntezzd', 'CDO · Leyendas · Diseño industrial y menos, pero mejor · Braun y Vitsœ'),
    fc(3, '1797333377018-vr62nm', 'Diez principios del buen diseño · menos, pero mejor'),
    fc(4, '1797333382081-b9uri9', 'Quita lo que sobra hasta que nada falta'),
    fc(5, '1797333387523-ub5mbu', '¿Es buen diseño? Útil, comprensible, honesto y duradero'),
    fc(6, '1797333392920-cxodij', 'Claridad visual · una interfaz que no estorba'),
    fc(7, '1797333397810-h5b48h', 'Quitar un elemento · revisar cada detalle · coherencia en todo el sistema'),
  ]),
  'Howard Schultz': Object.freeze([
    fc(2, '1797333402971-m1o20n', 'CXO · Leyendas · Experiencia de cliente y cultura de equipo · Starbucks'),
    fc(3, '1797333408047-7qxy2e', 'El tercer lugar, entre casa y trabajo · las personas primero'),
    fc(4, '1797333412998-l0ut63', 'La experiencia completa del cliente · espacio, trato, producto y marca'),
    fc(5, '1797333417851-gzq8b0', '¿Volvería el cliente y lo recomendaría?'),
    fc(6, '1797333422915-7n78r7', 'Experiencia en tienda y en pantalla · cada punto de contacto cuenta'),
    fc(7, '1797333428807-b3r8zs', 'Recorrido del cliente · un momento memorable · escuchar al equipo'),
  ]),
  'Jensen Huang': Object.freeze([
    fc(2, '1797333433688-n9054l', 'CTO · Coetáneos · Computación acelerada e IA · cofundador y CEO de NVIDIA'),
    fc(3, '1797333438524-dcczkz', 'Apostar por la plataforma antes de que exista el mercado · CUDA desde 2006'),
    fc(4, '1797333444046-hcd190', 'Primeros principios y ciclos largos · hardware, software y ecosistema juntos'),
    fc(5, '1797333449298-0e3z1y', '¿Acelera de verdad lo que importa?'),
    fc(6, '1797333454315-ouhwic', 'IA aplicada al contenido y a las pantallas · probar pronto, medir, escalar'),
    fc(7, '1797333459668-qksyt3', 'Un piloto con IA medido · métrica antes y después · documentar lo aprendido'),
  ]),
  'John Lasseter': Object.freeze([
    fc(2, '1797333464481-g823bw', 'CCO · Coetáneos · Animación, storytelling y creatividad · cofundador de Pixar'),
    fc(3, '1797333469771-3fb029', 'La historia es lo primero · la tecnología al servicio de los personajes'),
    fc(4, '1797333475315-kv8p2g', 'Reels de historia y pases con el equipo · iterar hasta que la emoción funciona'),
    fc(5, '1797333480655-sq0jtn', '¿Nos hace sentir algo? Personajes creíbles, ritmo y emoción'),
    fc(6, '1797333485701-3cho9y', 'Animación con intención · cada movimiento cuenta'),
    fc(7, '1797333491261-lqacw3', 'Animatic de la pieza · prueba con público · pulir el ritmo'),
  ]),
  'Jony Ive': Object.freeze([
    fc(2, '1797333496614-pzhylo', 'CDO · Coetáneos · Diseño de producto y hardware · Apple y LoveFrom'),
    fc(3, '1797333502157-qfb74l', 'Cuidar lo que no se ve · materiales, acabados y procesos'),
    fc(4, '1797333506877-s85ihs', 'Prototipos físicos una y otra vez · diseño e ingeniería desde el principio'),
    fc(5, '1797333512031-cwndo1', '¿Parece inevitable? Sencillo por fuera, cuidado por dentro'),
    fc(6, '1797333516999-c9vbrh', 'Objetos y pantallas con acabado impecable · menos piezas, mejor resueltas'),
    fc(7, '1797333521938-5e983x', 'Prototipo antes de producir · revisar materiales · eliminar lo innecesario'),
  ]),
  'Ryan Reynolds': Object.freeze([
    fc(2, '1797333527071-hucyw0', 'CSO · Coetáneos · Marca, humor y redes sociales · actor y fundador de Maximum Effort'),
    fc(3, '1797333532020-a5b4t6', 'Humor rápido y cercano · responder al momento'),
    fc(4, '1797333536717-9fkt65', 'Ideas que la gente quiere compartir · producción ágil y tono reconocible'),
    fc(5, '1797333541509-g0pn39', '¿Da ganas de compartirlo? Entretenido antes que publicitario'),
    fc(6, '1797333546230-hjl1ld', 'Campañas con chispa · historias breves'),
    fc(7, '1797333551027-r5ituc', 'Versión corta y divertida · reaccionar a la actualidad · medir lo compartido'),
  ]),
  'Mira Murati': Object.freeze([
    fc(2, '1797333556337-b1hlcg', 'COO · Coetáneos · IA, producto y operación · fue CTO de OpenAI · Thinking Machines Lab'),
    fc(3, '1797333561291-4tisj4', 'IA útil y fiable · que la gente entienda cómo funciona'),
    fc(4, '1797333566651-7vmobw', 'Del laboratorio al producto real · equipos técnicos y de producto juntos'),
    fc(5, '1797333571757-i7nz2n', '¿Es segura y útil para quien la usa?'),
    fc(6, '1797333576739-jxabj2', 'Operación ordenada · IA con propósito · procesos claros y repetibles'),
    fc(7, '1797333583100-q67qeh', 'Definir el proceso · probar con usuarios reales · anotar límites y riesgos'),
  ]),
});
export function fichasDe(consejero) {
  const p = typeof consejero === 'string' ? consejero : (consejero && consejero.persona);
  return (p && FICHAS_ENTRENO[p]) ? FICHAS_ENTRENO[p] : [];
}
export function tieneFichas(consejero) { return fichasDe(consejero).length > 0; }
/** Contenido efectivo: lo elegido si vale; si no, fichas cuando el consejero las tiene y vídeos si no. */
/** Contenido efectivo (Carlos, 14-dic-2026, t172u): mandan los vídeos #entreno<Nombre>. Las fichas solo entran si el
 *  consejero no tiene ningún vídeo (reserva), o si se eligen a mano y las tiene. nVideos = vídeos leídos (null = aún sin leer → vídeos). */
export function contenidoEntreno(consejero, elegido, nVideos = null) {
  if (elegido === 'aprende' && consejero && consejero.persona) return 'aprende'; /* 16-dic-2026: lo elegido a mano (o la demo «Consejero …») */
  if (elegido === 'fichas' && tieneFichas(consejero)) return 'fichas';
  if (nVideos === 0 && tieneFichas(consejero)) return 'fichas';
  return 'videos';
}
/** Retrato provisional (15-dic-2026): Howard Schultz no tiene retrato en el Stock; en la escena de FICHAS su ventilador lleva esta
 *  tarjeta provisional (silueta + nombre + cargo). En modo Consejo sigue sin retrato (no asignable), y con vídeos sigue con los 7 en contenido. */
export const RETRATO_PROVISIONAL = Object.freeze({ 'Howard Schultz': '1797333588482-043nxo' });
export function retratoFichas(consejero) {
  const c = typeof consejero === 'string' ? consejeroEntreno(consejero) : consejero;
  if (!c) return null;
  return c.retrato || RETRATO_PROVISIONAL[c.persona] || null;
}
/** Escena «independiente» con fichas: retrato en el ventilador del consejero; en cada otro, la ficha de su número
 *  (o, si el consejero ocupa ese número, la ficha del número que ocupa el consejero, para no repetir). */
export function escenaFichas(maquina, consejero, actual = null, ventilador = PRINCIPAL) {
  const c = consejero || consejeroEntreno(CONSEJERO_DEFECTO);
  const fichas = fichasDe(c);
  if (!fichas.length) return null;
  const vp = ventiladorValido(ventilador);
  const porN = new Map(fichas.map((f) => [f.n, f]));
  const ids = {};
  const retrato = retratoFichas(c);
  if (retrato) ids[String(vp)] = [retrato];
  const libres = VENTILADORES.filter((n) => !(retrato && n === vp));
  const usadas = new Set();
  for (const n of libres) {
    let f = porN.get(n);
    if (!f || usadas.has(f.n)) f = fichas.find((x) => !usadas.has(x.n) && x.n === vp) || fichas.find((x) => !usadas.has(x.n));
    if (f) { usadas.add(f.n); ids[String(n)] = [f.id]; }
    else if (c.retrato) ids[String(n)] = [c.retrato];
  }
  if (!Object.keys(ids).length) return null;
  const out = { modo: 'independiente', ids };
  if (actual && actual.audio) out.audio = actual.audio;
  return out;
}
/** Ficha que va a cada ventilador (para la lista de la ventana): [{n, principal, ficha|null}]. */
export function repartoFichas(consejero, ventilador = PRINCIPAL) {
  const c = consejero || consejeroEntreno(CONSEJERO_DEFECTO);
  const e = escenaFichas(null, c, null, ventilador);
  const vp = ventiladorValido(ventilador);
  const fichas = fichasDe(c);
  return VENTILADORES.map((n) => {
    if (retratoFichas(c) && n === vp) return { n, principal: true, ficha: null };
    const id = e && e.ids[String(n)] ? e.ids[String(n)][0] : null;
    return { n, principal: false, ficha: fichas.find((f) => f.id === id) || null };
  });
}
/** ¿La escena es la de fichas de este consejero? */
export function esFichas(escena, consejero, ventilador = PRINCIPAL) {
  const e = escenaFichas(null, consejero, null, ventilador);
  if (!e || !escena || escena.modo !== 'independiente' || !escena.ids) return false;
  return VENTILADORES.every((n) => String((escena.ids[String(n)] || [])[0] || '') === String((e.ids[String(n)] || [])[0] || ''));
}
export function textoFichas(consejero, ventilador = PRINCIPAL) {
  const c = consejero || {};
  const k = fichasDe(c).length;
  if (!k) return c.persona + ' aún no tiene fichas de entreno: los otros 6 ventiladores reproducen su playlist #' + c.hashtag + '.';
  return 'Entreno de ' + c.persona + ': su retrato en el ventilador ' + ventiladorValido(ventilador) + ' y ' + k + ' fichas (' +
    fichasDe(c).map((f) => f.categoria).join(' · ') + ') en los otros 6.';
}
