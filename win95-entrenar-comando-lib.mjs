/**
 * Comando «/entrenar <nombre>» de Inicio → Ejecutar de Win95 (Carlos, 11-dic-2026):
 * «si vamos con uno concreto en ejecutar te digo /entrenar jobs y tú lanzas un entreno de 3 vídeos de Steve Jobs y que se
 * vea en el escritorio de Win95 cómo lo buscas en YouTube, lo importas con el AdmiraStudio Importer y el resultado final
 * en Stock».
 * Módulo puro (sin DOM ni red): lo usan el analizador de comandos (win95-experto-lib.mjs), la ventana del Win95 y los tests.
 * Reutiliza, sin duplicar, el mapa de consejeros de win95-emision-lib.mjs y todo el «Entrenar consejero» de la Demo Ventiladores
 * (win95-entrenar-lib.mjs, /api/win95/entrenar, /api/win95/importar y win95-importer-panel.mjs).
 */
import { HASHTAGS_CONSEJEROS, ESPECIALIDADES_CONSEJEROS, EXPERTISE_CONSEJEROS } from './win95-emision-lib.mjs';
import { construirConsulta, expertiseDe, idYoutube } from './win95-entrenar-lib.mjs';

/** Para este comando son 3 vídeos (la Demo Ventiladores recomienda 4). */
export const N_COMANDO = 3;

/** Nombre corto con el que se escribe el comando, por consejero (clave = hashtag sin #). */
export const NOMBRES_CORTOS = Object.freeze({
  csilva: 'carlos', sjobs: 'jobs', swozniak: 'woz', wdisney: 'walt', glucas: 'lucas', wbuffett: 'buffett', drams: 'rams',
  hschultz: 'schultz', emusk: 'musk', jhuang: 'huang', jlasseter: 'lasseter', jive: 'ive', rreynolds: 'reynolds', mmurati: 'murati',
});

const sinAcentos = (s) => String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '');
export const limpio = (s) => sinAcentos(s).toLowerCase().replace(/[#"'<>]/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim();

/** Consejeros con su ficha completa: [{persona, hashtag, nombre, especialidad, consulta}] (solo los que tienen especialidad). */
export function consejerosEntrenables() {
  return Object.keys(HASHTAGS_CONSEJEROS).filter((p) => ESPECIALIDADES_CONSEJEROS[p]).map((persona) => {
    const hashtag = HASHTAGS_CONSEJEROS[persona];
    return { persona, hashtag, nombre: NOMBRES_CORTOS[hashtag] || hashtag, especialidad: ESPECIALIDADES_CONSEJEROS[persona].especialidad, consulta: ESPECIALIDADES_CONSEJEROS[persona].consulta };
  });
}
export function nombresValidos() { return consejerosEntrenables().map((c) => c.nombre); }

/**
 * Busca al consejero por lo que escribe Carlos: nombre corto (jobs), hashtag (sjobs), nombre completo o una palabra de su nombre
 * (steve jobs, wozniak, disney…). {ok:true, consejero} · {ok:false, ambiguos:[…]} si «steve» vale para dos · {ok:false} si no existe.
 */
export function resolverConsejero(texto) {
  const t = limpio(texto);
  if (!t) return { ok: false, ambiguos: [] };
  const lista = consejerosEntrenables();
  const exactos = lista.filter((c) => t === c.nombre || t === c.hashtag || t === limpio(c.persona));
  if (exactos.length === 1) return { ok: true, consejero: exactos[0] };
  const porPalabra = lista.filter((c) => limpio(c.persona).split(' ').includes(t));
  if (porPalabra.length === 1) return { ok: true, consejero: porPalabra[0] };
  if (porPalabra.length > 1) return { ok: false, ambiguos: porPalabra };
  return { ok: false, ambiguos: [] };
}

export function textoErrorNombre(texto) {
  const r = resolverConsejero(texto), validos = nombresValidos();
  const lista = 'Nombres válidos: ' + validos.join(', ') + '.';
  if (!limpio(texto)) return 'Falta el nombre del consejero. Escriba por ejemplo «/entrenar jobs».\n' + lista;
  if (r.ambiguos && r.ambiguos.length > 1) return '«' + String(texto).trim() + '» puede ser ' + r.ambiguos.map((c) => c.persona + ' (' + c.nombre + ')').join(' o ') + '. Escriba «/entrenar ' + r.ambiguos[0].nombre + '» o «/entrenar ' + r.ambiguos[1].nombre + '».\n' + lista;
  return 'No hay ningún consejero llamado «' + String(texto).trim() + '».\n' + lista;
}

/**
 * Analizador del comando ya normalizado (sin acentos, minúsculas, sin «/» inicial; ver normalizeCommand del Modo Experto).
 * null si no es «entrenar …»; si lo es devuelve una acción de Ejecutar: {ok:true, action:'entrenar', …} con el consejero,
 * o con error:true y el mensaje (el Win95 lo enseña en un aviso con los nombres válidos).
 */
export function parseEntrenar(cmd, original = '') {
  const m = /^entrenar(?:\s+(.*))?$/.exec(String(cmd || '').trim());
  if (!m) return null;
  const resto = (m[1] || '').trim();
  const r = resolverConsejero(resto);
  if (!r.ok) return { ok: true, action: 'entrenar', error: true, message: textoErrorNombre(resto), raw: original, canonical: 'entrenar' };
  const c = r.consejero;
  return { ok: true, action: 'entrenar', error: false, persona: c.persona, hashtag: c.hashtag, nombre: c.nombre, n: N_COMANDO, raw: original, canonical: 'entrenar ' + c.nombre };
}

/** Texto que se «teclea» en la barra de búsqueda de YouTube: la consulta que devuelve el servidor, o la de la especialidad. */
export function consultaMostrada(datos, consejero) {
  const q = datos && typeof datos.consulta === 'string' ? datos.consulta.trim() : '';
  return q || (consejero && consejero.consulta) || '';
}

/** Los N mejores recomendados (ya vienen ordenados por puntos). */
export function elegirMejores(candidatos, n = N_COMANDO) {
  const lista = Array.isArray(candidatos) ? candidatos : [];
  const rec = lista.filter((v) => v && v.recomendado);
  return (rec.length >= n ? rec : lista.filter((v) => v && v.apto !== false)).slice(0, Math.max(1, n));
}

/** Piezas del Stock (índice público de admira.studio) con el hashtag y la marca de entreno, las más nuevas primero. */
export function piezasDeEntreno(indice, hashtag, { marca = 'entrenar-consejero' } = {}) {
  const t = String(hashtag || '').replace(/^#/, '').toLowerCase();
  const items = indice && Array.isArray(indice.items) ? indice.items : [];
  return items.filter((it) => it && Array.isArray(it.tags) && it.tags.map((x) => String(x).toLowerCase()).includes(t) && (!marca || it.tags.map((x) => String(x).toLowerCase()).includes(marca)))
    .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
}

/**
 * Consulta que se teclea en YouTube: el NOMBRE del consejero + su expertise (editada o de serie) + su especialidad.
 * Con el nombre delante salen vídeos de la propia persona (sin él, «creatividad Apple keynote…» devolvía productos de Apple
 * y no a Steve Jobs). Se manda al servidor como ?q= para que busque exactamente lo que se ve teclear.
 */
export function consultaPrevia(consejero, editada) {
  if (!consejero) return '';
  const base = construirConsulta(expertiseDe(consejero.hashtag, EXPERTISE_CONSEJEROS, editada), consejero.consulta);
  return (consejero.persona + ' ' + base).replace(/\s+/g, ' ').trim().slice(0, 120);
}

/** Id de YouTube de una pieza del Stock importada con yt-dlp ('' si no es de YouTube). */
export function idYoutubeDePieza(it) {
  if (!it) return '';
  return idYoutube(it.prompt) || idYoutube(it.externalRef) || idYoutube(it.thumbnail) || idYoutube(it.comment) || '';
}

/** Marca como «nuevas» las piezas que este entreno acaba de importar (por id del Stock o por id de YouTube). */
export function marcarNuevas(piezas, hechos) {
  const idsStock = new Set((hechos || []).map((h) => h.stockId).filter(Boolean));
  const idsYt = new Set((hechos || []).map((h) => h.id).filter(Boolean));
  return (piezas || []).map((it) => ({ ...it, nueva: idsStock.has(String(it.id)) || idsYt.has(idYoutubeDePieza(it)) }));
}
