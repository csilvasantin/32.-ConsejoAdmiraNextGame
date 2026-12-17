/**
 * Consejero que aprende · demo «Consejero Disney» de Win95 (Carlos, 16-dic-2026, pedido a Morfeo):
 * «al seleccionarla empieza a aprender: el consejero en el ventilador 1 (el que está arriba solo) y los otros 6 con contenidos
 *  relativos a él; si no tenemos identificados esos contenidos ponemos los 6 últimos y, a medida que haya nuevos con el hashtag
 *  #consejeroWalt o #consejeroDisney (o el del consejero que sea), los vamos sustituyendo».
 *
 * Es un tercer contenido del modo Entreno de la Demo Ventiladores (además de «vídeos #entreno» y «fichas»):
 *   · Relacionados = piezas del Stock de admira.studio con #consejero<Nombre> o #consejero<Apellido> (el Stock guarda las
 *     etiquetas en minúsculas: #consejeroWalt → «consejerowalt»). Ya se usaban a mano: #consejeroElon, #consejeroJobs.
 *     Un nombre de pila que comparten dos consejeros no cuenta (sería ambiguo), salvo el alias fijo de #ideaSteve:
 *     #consejeroSteve es Steve Jobs; Steve Wozniak es #consejeroWoz / #consejeroWozniak.
 *     Piloto (Carlos, 16-dic-2026 a media tarea): «coge a Steve Jobs y que los otros ventiladores hagan referencia a él».
 *   · Relleno = los 6 últimos vídeos del Stock en el momento de lanzar la demo. Se congelan: lo nuevo del Stock sin hashtag
 *     NO los cambia; solo los sustituye lo que llega con el hashtag del consejero.
 *   · Huecos fijos: cada ventilador conserva su pieza mientras siga valiendo; la pieza nueva entra en el hueco que deja
 *     la sustituida (el más antiguo de los últimos), así solo cambia un ventilador cada vez.
 * Módulo puro (sin red ni DOM): lo usan la ventana de Win95 y GET /api/win95/emision?lista=aprende.
 */
import { HASHTAGS_CONSEJEROS } from './win95-emision-lib.mjs';
import { TAGS_ENTRENO_CONSEJERO } from './win95-entrenar-lib.mjs';

export const CONTENIDO = 'aprende';
export const HUECOS = 6;
export const INTERVALO_SEG = 60;
export const MAX_RELACIONADOS = 24;
export const MAX_ULTIMOS = 12;
export const CLAVE_APRENDE = 'admira:ventiladores:aprende';
export const PREFIJO = 'consejero';
export const URL_APRENDE = '/api/win95/emision?lista=aprende&tag=';

const ID_OK = /^[A-Za-z0-9-]{1,80}$/;
const URL_VIDEO = /\.(mp4|webm|mov)(\?|$)/i;
const URL_IMAGEN = /\.(jpe?g|png|webp|gif)(\?|$)/i;
/** Piezas de la propia demo que no son contenido: retratos de los ventiladores y fichas de entreno. */
const RESERVADAS = Object.freeze(['demo-ventiladores', 'fichas-entreno', 'entreno-consejero']);

const sinAcentos = (s) => String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '');
const palabra = (s) => sinAcentos(s).replace(/[^A-Za-z0-9]/g, '');
const mayus = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);
export const idValido = (id) => ID_OK.test(String(id == null ? '' : id));

/** Persona de un hashtag del Consejo (wdisney → Walt Disney), o null. */
export function personaDeHashtag(tag) {
  const t = String(tag == null ? '' : tag).trim().replace(/^#/, '').toLowerCase();
  return Object.keys(HASHTAGS_CONSEJEROS).find((p) => HASHTAGS_CONSEJEROS[p] === t) || null;
}

/** Nombres de pila compartidos que se quedan a un consejero, igual que en #ideaSteve (Steve = Jobs; Wozniak es #consejeroWoz). */
const ALIAS_NOMBRE = Object.freeze({ 'Steve Jobs': Object.freeze(['Steve']) });

function palabrasCompartidas() {
  const veces = new Map();
  Object.keys(HASHTAGS_CONSEJEROS).forEach((p) => {
    new Set(p.split(/\s+/).map((w) => palabra(w).toLowerCase()).filter(Boolean)).forEach((w) => veces.set(w, (veces.get(w) || 0) + 1));
  });
  return new Set([...veces].filter(([, n]) => n > 1).map(([w]) => w));
}

/**
 * Hashtags del consejero tal como se escriben: #consejeroWalt, #consejeroDisney, el alias de su entreno (#consejeroWoz)
 * y el nombre entero (#consejeroWaltDisney). Sin «#». [] si no es del Consejo.
 */
export function hashtagsAprende(persona) {
  const p = String(persona == null ? '' : persona);
  if (!HASHTAGS_CONSEJEROS[p]) return [];
  const compartidas = palabrasCompartidas();
  const partes = p.split(/\s+/).map(palabra).filter(Boolean);
  const out = [];
  const add = (x) => { if (x && x.length > PREFIJO.length && !out.some((o) => o.toLowerCase() === x.toLowerCase())) out.push(x); };
  const alias = ALIAS_NOMBRE[p] || [];
  partes.filter((w) => !compartidas.has(w.toLowerCase()) || alias.includes(w)).forEach((w) => add(PREFIJO + mayus(w)));
  const ent = TAGS_ENTRENO_CONSEJERO[HASHTAGS_CONSEJEROS[p]];
  if (ent) add(PREFIJO + mayus(ent.replace(/^entreno/i, '')));
  if (partes.length > 1) add(PREFIJO + partes.map(mayus).join(''));
  return out;
}
/**
 * Universidad › Entrenos (Carlos, 16-dic-2026: «para organizar mejor la demo creamos otra carpeta que sea Universidad y
 * dentro Entrenos con los diferentes consejeros»): un «Consejero <Nombre>» por consejero del Consejo, en el orden de
 * HASHTAGS_CONSEJEROS (un consejero nuevo allí sale aquí solo). Nombre corto el de su #entreno (Jobs, Woz, Disney…).
 * Todos en los ventiladores del AdmiraNeXT05, donde se entrena ahora (en la ventana se puede elegir otro equipo).
 */
export const MAQUINA_ENTRENO = '05';
export function entrenos() {
  return Object.keys(HASHTAGS_CONSEJEROS).map((persona) => {
    const hashtag = HASHTAGS_CONSEJEROS[persona];
    const corto = String(TAGS_ENTRENO_CONSEJERO[hashtag] || '').replace(/^entreno/i, '') || persona.split(/\s+/).pop();
    const alias = ['consejero ' + persona, 'entreno ' + corto, 'entreno ' + persona, persona]
      .concat(hashtagsAprende(persona))   // por voz, también como sus hashtags: «consejero Walt», «consejero Steve»…
      .concat(corto.length >= 4 ? [corto] : []);
    return {
      id: 'consejero-' + corto.toLowerCase(), label: 'Consejero ' + corto, url: null, action: 'consejero-aprende',
      persona, hashtag, maquina: MAQUINA_ENTRENO, ico: 'demoVent', alias,
    };
  });
}
/** Las mismas en minúsculas, como las guarda el Stock. */
export function tagsAprende(persona) { return hashtagsAprende(persona).map((t) => t.toLowerCase()); }
/** «#consejeroWalt o #consejeroDisney» (los dos primeros) para los textos de la ventana. */
export function textoHashtags(persona) {
  const h = hashtagsAprende(persona).slice(0, 2).map((t) => '#' + t);
  return h.length > 1 ? h[0] + ' o ' + h[1] : (h[0] || '');
}

/** 'video' | 'imagen' si los ventiladores pueden reproducir la pieza del Stock; '' si no. */
export function tipoJugable(it) {
  if (!it || typeof it !== 'object' || it.oculto || !idValido(it.id)) return '';
  const t = String(it.type || '').toLowerCase();
  const u = String(it.url || '');
  if ((t === 'video' || t === 'capsula') && URL_VIDEO.test(u)) return 'video';
  if (t === 'image' && URL_IMAGEN.test(u)) return 'imagen';
  return '';
}
const tagsDe = (it) => (Array.isArray(it && it.tags) ? it.tags : []).map((t) => String(t).trim().replace(/^#/, '').toLowerCase());
const masNuevo = (a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')) || (Number(b.num) || 0) - (Number(a.num) || 0);

function pieza(it, origen, etiqueta) {
  const p = {
    id: String(it.id),
    titulo: String(it.title || it.prompt || '').replace(/\s+/g, ' ').trim().slice(0, 200),
    tipo: tipoJugable(it),
    origen,
    url: String(it.url || ''),
  };
  if (Number(it.num) > 0) p.num = Number(it.num);
  if (it.createdAt) p.alta = String(it.createdAt);
  if (etiqueta) p.etiqueta = etiqueta;
  return p;
}

function unicos(lista) {
  const vistos = new Set();
  return lista.filter((it) => { const k = String(it.id); if (vistos.has(k)) return false; vistos.add(k); return true; });
}

/** Piezas del Stock con el hashtag del consejero (vídeo o imagen), de la más nueva a la más antigua. */
export function relacionados(items, persona, max = MAX_RELACIONADOS) {
  const hs = hashtagsAprende(persona);
  if (!hs.length) return [];
  const porTag = new Map(hs.map((h) => [h.toLowerCase(), h]));
  const lista = (Array.isArray(items) ? items : []).filter((it) => tipoJugable(it) && tagsDe(it).some((t) => porTag.has(t)));
  return unicos(lista.sort(masNuevo)).slice(0, max).map((it) => pieza(it, 'consejero', '#' + porTag.get(tagsDe(it).find((t) => porTag.has(t)))));
}

/**
 * Lo que ya estaba identificado como suyo en el Stock, aunque no lleve #consejero…: vídeos con su hashtag del Consejo (#sjobs),
 * su nombre entero (#stevejobs, #waltdisney) o su etiqueta de entreno (#entrenoJobs). Solo vídeo (con su nombre entero
 * también hay bocetos y documentos de proyectos que firmó). Sin retratos ni fichas de la demo. Del más nuevo al más antiguo.
 */
export function tagsIdentificados(persona) {
  const p = String(persona == null ? '' : persona);
  const h = HASHTAGS_CONSEJEROS[p];
  if (!h) return [];
  const ent = TAGS_ENTRENO_CONSEJERO[h];
  return [h, p.split(/\s+/).map(palabra).join('').toLowerCase(), ent ? ent.toLowerCase() : ''].filter((t, i, a) => t && a.indexOf(t) === i);
}
export function identificados(items, persona, { excluir = [], max = MAX_RELACIONADOS } = {}) {
  const tags = new Set(tagsIdentificados(persona));
  if (!tags.size) return [];
  const fuera = new Set((excluir || []).map(String));
  const lista = (Array.isArray(items) ? items : []).filter((it) => tipoJugable(it) === 'video' && !fuera.has(String(it.id))
    && !tagsDe(it).some((t) => RESERVADAS.includes(t)) && tagsDe(it).some((t) => tags.has(t)));
  return unicos(lista.sort(masNuevo)).slice(0, max).map((it) => pieza(it, 'identificado', '#' + tagsDe(it).find((t) => tags.has(t))));
}

/** ¿Lleva el hashtag de aprender de algún consejero? (lo de otro consejero no sirve de relleno). */
function esDeAlgunConsejero(it) {
  const tags = tagsDe(it);
  return Object.keys(HASHTAGS_CONSEJEROS).some((p) => tagsAprende(p).some((t) => tags.includes(t)));
}

/** Los últimos vídeos del Stock (relleno): sin retratos ni fichas de la demo ni lo marcado para otro consejero. */
export function ultimos(items, { excluir = [], max = MAX_ULTIMOS } = {}) {
  const fuera = new Set((excluir || []).map(String));
  const lista = (Array.isArray(items) ? items : []).filter((it) => tipoJugable(it) === 'video' && !fuera.has(String(it.id))
    && !tagsDe(it).some((t) => RESERVADAS.includes(t)) && !esDeAlgunConsejero(it));
  return unicos(lista.sort(masNuevo)).slice(0, max).map((it) => pieza(it, 'ultimos'));
}

/** Las piezas de `ids` que siguen en el Stock y se pueden reproducir, en el mismo orden (relleno ya congelado). */
export function vivos(items, ids) {
  const porId = new Map((Array.isArray(items) ? items : []).filter((it) => tipoJugable(it)).map((it) => [String(it.id), it]));
  return (Array.isArray(ids) ? ids : []).map(String).filter((id) => idValido(id) && porId.has(id)).filter((id, i, a) => a.indexOf(id) === i)
    .slice(0, MAX_ULTIMOS).map((id) => pieza(porId.get(id), 'ultimos'));
}

/** Ids de `?conservar=a,b,c` saneados (máximo MAX_ULTIMOS). */
export function leerConservar(raw) {
  return String(raw == null ? '' : raw).split(',').map((s) => s.trim()).filter(idValido).filter((id, i, a) => a.indexOf(id) === i).slice(0, MAX_ULTIMOS);
}

/**
 * Relleno congelado: lo que ya estaba congelado y sigue vivo (en su orden); si falta algo, se completa con los últimos
 * de ahora. Con `guardados` vacío (demo recién lanzada) = los 6 últimos del Stock.
 */
export function rellenoCongelado(vivosGuardados, ultimosAhora, huecos = HUECOS) {
  const out = [];
  const ids = new Set();
  for (const p of [...(vivosGuardados || []), ...(ultimosAhora || [])]) {
    if (out.length >= huecos) break;
    if (!p || !idValido(p.id) || ids.has(String(p.id))) continue;
    ids.add(String(p.id));
    out.push({ ...p, origen: 'ultimos' });
  }
  return out;
}

/**
 * Lo que debe sonar en los 6 huecos: primero lo de #consejero… (lo más nuevo manda), luego lo ya identificado como suyo
 * y, si aún faltan, el relleno (los últimos del Stock).
 */
export function deseados(rel, ident, relleno, huecos = HUECOS) {
  const out = [];
  const ids = new Set();
  for (const p of [...(rel || []), ...(ident || []), ...(relleno || [])]) {
    if (out.length >= huecos) break;
    if (!p || !idValido(p.id) || ids.has(String(p.id))) continue;
    ids.add(String(p.id));
    out.push(p);
  }
  return out;
}

/**
 * Reparte en huecos fijos (uno por ventilador de contenido): lo que ya estaba y sigue se queda en su hueco; lo nuevo entra
 * en los huecos libres, por orden. Devuelve `huecos` posiciones (pieza o null).
 */
export function asignarHuecos(anterior, lista, huecos = HUECOS) {
  const prev = Array.from({ length: huecos }, (_, i) => (Array.isArray(anterior) && anterior[i] ? String(anterior[i]) : null));
  const porId = new Map((lista || []).filter((p) => p && idValido(p.id)).map((p) => [String(p.id), p]));
  const out = prev.map((id) => (id && porId.has(id) ? porId.get(id) : null));
  const puestos = new Set(out.filter(Boolean).map((p) => String(p.id)));
  const nuevos = [...porId.values()].filter((p) => !puestos.has(String(p.id)));
  for (let i = 0; i < huecos && nuevos.length; i++) if (!out[i]) out[i] = nuevos.shift();
  return out;
}

/** Todo el cálculo de una lectura: {relleno, huecos} a partir de lo que devuelve la API y de lo guardado. */
export function calcular(respuesta, guardado, huecos = HUECOS) {
  const d = respuesta && typeof respuesta === 'object' ? respuesta : {};
  const g = guardado && typeof guardado === 'object' ? guardado : {};
  const relleno = rellenoCongelado(d.conservar, d.ultimos, huecos);
  const lista = deseados(d.relacionados, d.identificados, relleno, huecos);
  return { relleno, huecos: asignarHuecos(g.huecos, lista, huecos) };
}

/** Ids de los huecos (null en los vacíos), para guardar y comparar. */
export function idsHuecos(h) { return (Array.isArray(h) ? h : []).map((p) => (p && p.id ? String(p.id) : null)); }
export function cambiaron(a, b) {
  const x = idsHuecos(a), y = idsHuecos(b);
  return x.length !== y.length || x.some((id, i) => id !== y[i]);
}
/** Qué ha cambiado de una lectura a otra: [{hueco, antes, ahora}] (antes/ahora: pieza o null). */
export function sustituciones(antes, ahora) {
  const a = Array.isArray(antes) ? antes : [], b = Array.isArray(ahora) ? ahora : [];
  const out = [];
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const x = a[i] || null, y = b[i] || null;
    if ((x && x.id) !== (y && y.id)) out.push({ hueco: i, antes: x, ahora: y });
  }
  return out;
}

/** Lo recordado de la demo ({persona, relleno:[ids], huecos:[ids|null]}); vacío si es de otro consejero. */
export function leerAprende(raw, persona) {
  const g = raw && typeof raw === 'object' ? raw : {};
  if (!persona || g.persona !== persona) return { persona: persona || null, relleno: [], huecos: [] };
  return {
    persona,
    relleno: leerConservar((Array.isArray(g.relleno) ? g.relleno : []).join(',')).slice(0, HUECOS),
    huecos: Array.from({ length: HUECOS }, (_, i) => (Array.isArray(g.huecos) && idValido(g.huecos[i]) ? String(g.huecos[i]) : null)),
  };
}
export function guardable(persona, calculo) {
  return { persona, relleno: idsHuecos(calculo && calculo.relleno).filter(Boolean), huecos: idsHuecos(calculo && calculo.huecos), at: Date.now() };
}

/** Frase de estado de la ventana. */
export function textoAprende(persona, huecos) {
  const hs = textoHashtags(persona) || '#consejero…';
  const lista = (Array.isArray(huecos) ? huecos : []).filter(Boolean);
  if (!lista.length) return persona + ' aprende, pero el Stock no ha devuelto contenidos todavía: los otros 6 ventiladores repiten su retrato.';
  const n = lista.filter((p) => p.origen === 'consejero').length;
  const i = lista.filter((p) => p.origen === 'identificado').length;
  const r = lista.length - n - i;
  const partes = [];
  if (n) partes.push(n + ' con ' + hs);
  if (i) partes.push(i + ' que ya eran suyos en el Stock');
  if (r) partes.push(r + ' de los últimos del Stock');
  const lista3 = partes.length > 1 ? partes.slice(0, -1).join(', ') + ' y ' + partes[partes.length - 1] : partes[0];
  const sigue = n === lista.length ? 'cada nuevo con ' + hs + ' entra en lugar del más antiguo.' : 'cada contenido nuevo con ' + hs + ' sustituye a uno de los que no lo llevan.';
  return persona + ' aprende · en los otros 6 ventiladores: ' + lista3 + '. A partir de ahora ' + sigue;
}
/** Etiqueta corta del origen de una pieza para la lista de la ventana. */
export function origenTxt(p) {
  if (!p) return '';
  if (p.origen === 'consejero') return p.etiqueta || '#consejero';
  if (p.origen === 'identificado') return 'suyo' + (p.etiqueta ? ' ' + p.etiqueta : '');
  return 'último del Stock';
}
/** Texto de una sustitución («V3: «Nuevo» en lugar de «Viejo»»); `fans` = números de ventilador de los huecos. */
export function textoSustitucion(cambios, fans) {
  return (cambios || []).map((c) => {
    const n = Array.isArray(fans) && fans[c.hueco] ? fans[c.hueco] : c.hueco + 2;
    const nuevo = c.ahora ? '«' + (c.ahora.titulo || c.ahora.id) + '»' + (c.ahora.etiqueta ? ' (' + c.ahora.etiqueta + ')' : '') : 'nada';
    return 'V' + n + ': ' + nuevo + (c.antes ? ' en lugar de «' + (c.antes.titulo || c.antes.id) + '»' : '');
  }).join(' · ');
}
