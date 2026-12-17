/**
 * Panel lateral «AdmiraStudio Importer» de la Demo Ventiladores (Carlos, 10-dic-2026: «el botón de Entreno tiene que abrir,
 * como el gemelo digital, una pantalla al lado donde se vea el Admira.Studio Importer y cómo realiza la búsqueda del expertise
 * del consejero e importa los contenidos en admira.studio dentro de Stock»).
 *
 * Aquí solo lógica PURA (sin DOM ni red): el estado honesto de cada importación, el registro en vivo y los mensajes del Stock.
 * Qué se sabe de verdad desde el navegador de admira.live (otro origen que admira.studio):
 *   · «enviado»      → este panel ha puesto la URL de importación (handoff de AdmiraStudioImporter) en el visor o en la ventana.
 *   · «importando»   → el visor del Stock cargó sin pedir sesión; el Stock NO avisa del progreso entre orígenes: es una inferencia.
 *   · «en Stock»     → CONFIRMADO: el índice del Stock (/api/win95/entrenar?estado=) ya trae ese vídeo, con su id de Stock.
 *   · «pendiente de confirmar en Stock» → el Stock pidió sesión (mensaje framed-login) o venció la espera sin aparecer: lo dice tal cual.
 *
 * 10-dic-2026 (prueba real de Carlos, r517): la cookie de sesión de admira.studio es SameSite=Lax y NUNCA viaja dentro de un iframe de
 * admira.live, aunque Carlos esté dentro: el visor siempre enseñaba el login. Por eso la importación va por una VENTANA propia de
 * admira.studio (con su sesión) y es ESA ventana la que avisa por postMessage (origen verificado) de sesión / inicio / resultado:
 *   · «importando (confirmado por el Importer)» → la ventana avisó de que cargó con sesión o de que empezó la descarga.
 *   · «✓ en Stock · id» → la ventana avisó de que el Stock aceptó la pieza (o el índice del Stock la trae).
 *   · «falló» → la ventana avisó del motivo del fallo.
 */
import { ESPERA_IMPORT_MS, MAX_IMPORTAR } from './win95-entrenar-lib.mjs?v=20261210-shorts';

export const CLAVE_IMPORTER = 'admira:ventiladores:importer';
export const ORIGENES_STUDIO = Object.freeze(['https://admira.studio', 'https://www.admira.studio']);
export const ESPERA_SESION_MS = 3500;   // tras cargar el visor, si no llega «framed-login» en este tiempo se da por «importando»
export const MAX_LOG = 80;

export const ESTADO = Object.freeze({
  COLA: 'cola', ENVIADO: 'enviado', IMPORTANDO: 'importando', EN_STOCK: 'enstock', SESION: 'sesion', SIN_CONFIRMAR: 'sinconfirmar', ERROR: 'error',
});
const FINALES = new Set([ESTADO.EN_STOCK, ESTADO.SIN_CONFIRMAR, ESTADO.ERROR]);
export const ORIGEN_AVISO = 'admira-studio-importer';
export const MOTIVO_SESION = Object.freeze({ VISOR: 'visor', LOGIN: 'login', CERRADA: 'cerrada' });

/** Lo guardado ({abierto}) → {abierto:boolean}. */
export function leerImporter(raw) { return { abierto: !!(raw && typeof raw === 'object' && raw.abierto === true) }; }

/** ¿Este mensaje (window.postMessage) es del Stock pidiendo sesión dentro del visor? Solo de admira.studio. */
export function esMensajeSesion(origin, data) {
  return ORIGENES_STUDIO.includes(String(origin || '')) && !!data && typeof data === 'object' && data.source === 'admira-house' && data.type === 'framed-login';
}

/** ¿Es un aviso de la ventana/visor de admira.studio (Importer)? Solo de admira.studio y con la forma esperada. */
export function esAvisoImporter(origin, data) {
  return ORIGENES_STUDIO.includes(String(origin || '')) && !!data && typeof data === 'object' && data.source === ORIGEN_AVISO
    && ['session', 'start', 'result'].includes(data.type) && /^[A-Za-z0-9_-]{11}$/.test(String(data.videoId || ''));
}

export function crearTanda(ids, ahora = 0) {
  const lim = [...new Set((Array.isArray(ids) ? ids : []).map(String).filter((x) => /^[A-Za-z0-9_-]{11}$/.test(x)))].slice(0, MAX_IMPORTAR);
  const items = {}; lim.forEach((id) => { items[id] = { estado: ESTADO.COLA, stockId: '', desde: 0 }; });
  return { ids: lim, items, actual: null, inicio: ahora };
}
const copiar = (t) => ({ ...t, items: Object.fromEntries(Object.entries(t.items).map(([k, v]) => [k, { ...v }])) });

/** Siguiente vídeo en cola (el primero sin estado final ni en curso). */
export function siguiente(t) { return t.ids.find((id) => t.items[id].estado === ESTADO.COLA) || null; }
/** ¿Hay uno en curso (enviado/importando/sesión)? */
export function enCurso(t) { return t.ids.find((id) => [ESTADO.ENVIADO, ESTADO.IMPORTANDO, ESTADO.SESION].includes(t.items[id].estado)) || null; }

/** Marca el siguiente de la cola como «enviado». → {tanda, id|null}. */
export function enviar(t, ahora) {
  if (enCurso(t)) return { tanda: t, id: null };
  const id = siguiente(t); if (!id) return { tanda: t, id: null };
  const n = copiar(t); n.items[id] = { estado: ESTADO.ENVIADO, stockId: '', desde: ahora }; n.actual = id;
  return { tanda: n, id };
}
/** El visor cargó la página del Stock → el actual pasa a «importando» (inferido). */
export function alCargar(t) {
  const id = t.actual; if (!id || t.items[id].estado !== ESTADO.ENVIADO) return t;
  const n = copiar(t); n.items[id].estado = ESTADO.IMPORTANDO; return n;
}
/** El Stock no tiene (o no recibe) la sesión: visor (cookie SameSite), login en la ventana, o ventana cerrada/bloqueada. */
export function alPedirSesion(t, motivo = MOTIVO_SESION.LOGIN) {
  const id = t.actual; if (!id || FINALES.has(t.items[id].estado)) return t;
  const n = copiar(t); n.items[id].estado = ESTADO.SESION; n.items[id].motivo = Object.values(MOTIVO_SESION).includes(motivo) ? motivo : MOTIVO_SESION.LOGIN; return n;
}
/** Se vuelve a enviar el actual (el usuario abrió/reabrió la ventana): de «sesión» a «enviado». */
export function reenviar(t, ahora) {
  const id = t.actual; if (!id || t.items[id].estado !== ESTADO.SESION) return t;
  const n = copiar(t); n.items[id] = { estado: ESTADO.ENVIADO, stockId: '', desde: ahora }; return n;
}
/**
 * Aviso de admira.studio (ya verificado con esAvisoImporter) → {tanda, evento}. evento: 'sesion-ok' | 'importando' | 'en-stock' |
 * 'sesion' | 'error' | null (no es de esta tanda o no cambia nada). El id de la pieza del Stock viene en data.id.
 */
export function alAvisoImporter(t, data) {
  const id = String(data && data.videoId || ''), it = t && t.items[id];
  if (!it || it.estado === ESTADO.EN_STOCK) return { tanda: t, evento: null };
  const n = copiar(t), x = n.items[id];
  if (data.type === 'session' || data.type === 'start') {
    if (FINALES.has(x.estado)) return { tanda: t, evento: null };
    const antes = x.estado; x.estado = ESTADO.IMPORTANDO; x.confirmado = true; delete x.motivo;
    return { tanda: n, evento: data.type === 'session' && antes !== ESTADO.IMPORTANDO ? 'sesion-ok' : 'importando' };
  }
  if (data.ok === true) { x.estado = ESTADO.EN_STOCK; x.stockId = String(data.id || ''); x.confirmado = true; delete x.motivo; if (n.actual === id) n.actual = null; return { tanda: n, evento: 'en-stock' }; }
  if (data.reason === 'sesion') { x.estado = ESTADO.SESION; x.motivo = MOTIVO_SESION.LOGIN; return { tanda: n, evento: 'sesion' }; }
  x.estado = ESTADO.ERROR; x.error = String(data.error || data.reason || 'error').slice(0, 160); if (n.actual === id) n.actual = null;
  return { tanda: n, evento: 'error' };
}
/** El índice del Stock trae vídeos de la tanda: [{id, stockId}] → «en Stock» con su id. → {tanda, nuevos:[ids]}. */
export function conStock(t, lista) {
  const n = copiar(t), nuevos = [];
  for (const x of Array.isArray(lista) ? lista : []) {
    const it = n.items[x && x.id]; if (!it || it.estado === ESTADO.EN_STOCK) continue;
    it.estado = ESTADO.EN_STOCK; it.stockId = String(x.stockId || ''); nuevos.push(x.id);
  }
  if (n.actual && n.items[n.actual].estado === ESTADO.EN_STOCK) n.actual = null;
  return { tanda: nuevos.length ? n : t, nuevos };
}
/** Vence la espera del actual → «sin confirmar». → {tanda, vencido|null}. */
export function caducar(t, ahora, espera = ESPERA_IMPORT_MS) {
  const id = t.actual; if (!id) return { tanda: t, vencido: null };
  const it = t.items[id];
  if (FINALES.has(it.estado) || ahora - it.desde <= espera) return { tanda: t, vencido: null };
  const n = copiar(t); n.items[id].estado = ESTADO.SIN_CONFIRMAR; n.actual = null; return { tanda: n, vencido: id };
}
export function resumen(t) {
  const v = t.ids.map((id) => t.items[id].estado);
  const n = (e) => v.filter((x) => x === e).length;
  return { total: v.length, enStock: n(ESTADO.EN_STOCK), sinConfirmar: n(ESTADO.SIN_CONFIRMAR), errores: n(ESTADO.ERROR), enCurso: v.filter((x) => [ESTADO.ENVIADO, ESTADO.IMPORTANDO, ESTADO.SESION].includes(x)).length, cola: n(ESTADO.COLA),
    terminada: v.length > 0 && v.every((x) => FINALES.has(x)) };
}

/** Texto y clase de una fila de candidato. item = tanda.items[id] o undefined (sin importar). */
export function vistaEstado(item) {
  if (!item) return { cls: 'nuevo', txt: '—' };
  switch (item.estado) {
    case ESTADO.COLA: return { cls: 'cola', txt: 'en cola' };
    case ESTADO.ENVIADO: return { cls: 'enviado', txt: 'enviado al Importer' };
    case ESTADO.IMPORTANDO: return { cls: 'importando', txt: item.fase ? textoFaseNodo(item.fase, item.mb, item.intento) : item.confirmado ? 'importando… (confirmado por el Importer)' : 'importando… (inferido)' };
    case ESTADO.EN_STOCK: return { cls: 'enstock', txt: '✓ en Stock' + (item.stockId ? ' · id ' + item.stockId : '') };
    case ESTADO.SESION: return { cls: 'sesion', txt: item.motivo === MOTIVO_SESION.VISOR ? 'pendiente de confirmar en Stock · el visor no recibe tu sesión: usa la ventana'
      : item.motivo === MOTIVO_SESION.CERRADA ? 'pendiente de confirmar en Stock · ventana cerrada o bloqueada: ábrela' : 'pendiente de confirmar en Stock · pide sesión en la ventana' };
    case ESTADO.ERROR: return { cls: 'error', txt: 'falló en el Importer' + (item.error ? ': ' + item.error : '') };
    case ESTADO.SIN_CONFIRMAR: return { cls: 'sinconfirmar', txt: 'pendiente de confirmar en Stock' };
    default: return { cls: 'nuevo', txt: '—' };
  }
}

/** Hora de Madrid «HH:MM:SS» de un instante (ms). */
export function horaLog(ms) {
  try { return new Intl.DateTimeFormat('es-ES', { timeZone: 'Europe/Madrid', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }).format(new Date(ms)); }
  catch (_) { return ''; }
}
/** Añade una línea al registro (los más recientes al final, tope MAX_LOG). tipo: info|busca|ok|aviso|error. */
export function anotar(log, ms, tipo, texto) {
  const l = (Array.isArray(log) ? log : []).concat([{ ms, hora: horaLog(ms), tipo: ['info', 'busca', 'ok', 'aviso', 'error'].includes(tipo) ? tipo : 'info', texto: String(texto == null ? '' : texto).slice(0, 300) }]);
  return l.length > MAX_LOG ? l.slice(l.length - MAX_LOG) : l;
}

/** Ficha del consejero para la cabecera del panel: nombre, hashtag, expertise y especialidad. */
export function fichaTexto(persona, hashtag, expertise, especialidad) {
  return [persona || '—', hashtag ? '#' + String(hashtag).replace(/^#/, '') : '', expertise ? 'expertise: ' + expertise : '', especialidad ? 'especialidad: ' + especialidad : ''].filter(Boolean).join(' · ');
}

/** Distribución de la columna derecha: gemelo y/o importer. → {lado:'derecha'|'arriba', paneles:n, ancho, alto}. */
export function layoutLateral({ gemelo, importer, deskW, deskH, anchoActual = 0, altoActual = 0 }) {
  const n = (gemelo ? 1 : 0) + (importer ? 1 : 0);
  if (!n) return { paneles: 0, estrecho: false };
  const estrecho = deskW < 900;
  const anchoMin = importer ? 1000 : 900, altoMin = n === 2 ? 760 : (importer ? 680 : 440);
  return { paneles: n, estrecho, ancho: Math.min(deskW, Math.max(anchoActual, anchoMin)), alto: Math.min(deskH, Math.max(altoActual, altoMin)) };
}

/* ── Importación en el SERVIDOR (10-dic-2026, Carlos: «deberíamos abrir el importador dentro de admira.live/windows95») ──
 * /api/win95/importar (Pages Function de admira.live, con la misma puerta que Entrenar) pide al nodo admira-tube de la flota
 * que descargue y publique en el Stock. Nada depende de la cookie de admira.studio ni de ventanas emergentes.
 * El nodo hace UNA descarga cada vez; el panel además espera el resultado final de una antes de mandar la siguiente,
 * hace una pausa entre descargas y reintenta 2 veces con espera creciente si el fallo es pasajero. */
export const NODO_PAUSA_MS = 4000;
export const NODO_SONDEO_MS = 3000;
export const NODO_REINTENTOS = Object.freeze([6000, 15000]);
export const NODO_ESPERA_MS = 12 * 60 * 1000;

/** Respuesta de /api/win95/importar?job= → {fase, mb, stockId, error, detail, final}. fase: cola|descargando|publicando|enstock|error. */
export function estadoNodo(d) {
  if (!d || typeof d !== 'object') return { fase: 'error', error: 'sin respuesta', detail: '', final: true };
  const st = String(d.state || ''), b = bytesNodo(d), mb = b.mb, totalMb = b.totalMb;
  if (d.ok === false && st !== 'error') return { fase: 'error', error: String(d.error || 'error'), detail: String(d.detail || ''), final: true };
  if (st === 'queued') return { fase: 'cola', mb, totalMb, final: false };
  if (st === 'running') return { fase: 'descargando', mb, totalMb, final: false };
  if (st === 'done') return { fase: 'publicando', mb, totalMb, final: false };
  if (st === 'published') return { fase: 'enstock', mb, totalMb, stockId: String(d.assetId || ''), final: true };
  if (st === 'error') return { fase: 'error', error: String(d.error || 'error'), detail: String(d.detail || ''), final: true };
  if (st === 'notfound') return { fase: 'error', error: 'el nodo ya no tiene ese trabajo', detail: '', final: true };
  return { fase: 'descargando', mb, totalMb, final: false };
}
/** ¿Reintentar? No si el vídeo no existe, es privado/restringido o es demasiado grande. */
export function reintentable(error, detail) {
  const e = String(error || ''), d = String(detail || '');
  if (/too-large|^sesion$|^tag$|^id$|^origen$|^json$|Host not allowed/i.test(e)) return false;
  return !/unavailable|private|removed|not available in your country|age-restricted|confirm your age|members-only|copyright|does not exist|no longer available/i.test(e + ' ' + d);
}
/** El nodo está trabajando en este vídeo: fase (cola|descargando|publicando), MB e intento. */
export function marcarNodo(t, id, { fase, mb = 0, totalMb = 0, intento = 0 } = {}) {
  const it = t && t.items[id]; if (!it || FINALES.has(it.estado)) return t;
  const n = copiar(t); Object.assign(n.items[id], { estado: ESTADO.IMPORTANDO, confirmado: true, fase, mb, totalMb: totalMb || n.items[id].totalMb || 0, intento }); delete n.items[id].motivo; return n;
}
/** Motivo legible (el real del nodo si viene: «[youtube] ID: This video is unavailable» → «This video is unavailable»). */
export function motivoNodo(error, detail) {
  const d = String(detail || '').replace(/^\[youtube\]\s*[A-Za-z0-9_-]{11}:\s*/, '').trim();
  const e = String(error || '');
  const base = e === 'import-download' ? 'el nodo no pudo descargar el vídeo' : e === 'import-timeout' ? 'la descarga tardó demasiado' : e === 'import-too-large' ? 'el vídeo es demasiado grande' : e;
  return (base + (d ? ' · ' + d : '')).slice(0, 200);
}
/** Texto de la fila mientras el nodo trabaja. */
export function textoFaseNodo(fase, mb, intento) {
  const r = intento ? ' · reintento ' + intento : '';
  if (fase === 'cola') return 'en la cola del nodo' + r;
  if (fase === 'descargando') return 'descargando en el nodo' + (mb ? ' · ' + mb + ' MB' : '') + r;
  if (fase === 'publicando') return 'publicando en Stock' + (mb ? ' · ' + mb + ' MB' : '') + r;
  return fase;
}

/* ── Tabla de candidatos del Importer (Carlos, 10-dic-2026: «añade columnas en la pestaña de importación múltiple de los
 * consejeros en la demo de los ventiladores para poder ordenar por porcentaje de descarga o nombre»).
 * Misma retícula Excel/Win95 que la tabla de consejeros: cabeceras que ordenan (▲/▼) y bordes que ensanchan.
 * Ordenar es solo de VISTA: la cola real de importación (tanda.ids) sigue el orden de los candidatos.
 * Progreso: el % solo con dato REAL del nodo (bytes descargados / total). El nodo admira-tube hoy solo da `size`
 * (bytes ya descargados, por el tamaño de los ficheros parciales): entonces se enseñan los MB sin %. 100 % al publicar. */
export const GRID_IMPORTER = 'demo-ventiladores-importer';
export const COLUMNAS_IMPORTER = Object.freeze([
  ['☐', 24, false], ['Miniatura', 50, false], ['Nombre', 120, true], ['Vistas', 48, true], ['Progreso', 92, true], ['Estado', 110, true],
]);
export const CLAVE_COLUMNAS_IMPORTER = 'admira:ventiladores:importer-columnas';
export const COL_IMP_MIN = 22, COL_IMP_MAX = 520;

export function columnasImporter(guardado) {
  const g = Array.isArray(guardado) ? guardado : [];
  return COLUMNAS_IMPORTER.map((c, i) => { const x = Math.round(Number(g[i])); return [c[0], Number.isFinite(x) && x > 0 ? Math.min(COL_IMP_MAX, Math.max(COL_IMP_MIN, x)) : c[1], c[2]]; });
}

const mb1 = (bytes) => Math.round(Number(bytes) / 104857.6) / 10;
/** Respuesta del nodo → bytes descargados y total (0 si el nodo no lo da). Acepta total/totalSize/filesize si algún día llega. */
export function bytesNodo(d) {
  const bajados = Number(d && d.size) > 0 ? Number(d.size) : 0;
  const total = Number(d && (d.total || d.totalSize || d.filesize)) > 0 ? Number(d.total || d.totalSize || d.filesize) : 0;
  return { bajados, total, mb: bajados ? mb1(bajados) : 0, totalMb: total ? mb1(total) : 0 };
}

/** Progreso de una fila. → {pct:number|null, mb, totalMb, texto, nota, barra:boolean}. */
export function progresoFila(item) {
  const vacio = { pct: null, mb: 0, totalMb: 0, texto: '', nota: '', barra: false };
  if (!item) return vacio;
  const e = item.estado, mb = Number(item.mb) || 0, totalMb = Number(item.totalMb) || 0;
  if (e === ESTADO.EN_STOCK) return { pct: 100, mb, totalMb, texto: '100 %', nota: '', barra: true };
  if (e === ESTADO.COLA) return vacio;
  if (e === ESTADO.IMPORTANDO && item.fase === 'cola') return vacio;
  if (e === ESTADO.ERROR && !mb) return vacio;
  if (totalMb > 0 && mb > 0) {
    const pct = Math.min(99, Math.max(0, Math.round((mb / totalMb) * 100)));
    return { pct, mb, totalMb, texto: pct + ' %', nota: mb + ' / ' + totalMb + ' MB', barra: true };
  }
  if (mb > 0) return { pct: null, mb, totalMb: 0, texto: mb + ' MB', nota: 'el nodo no da el total: sin %', barra: false };
  if (e === ESTADO.IMPORTANDO && item.fase === 'publicando') return { pct: null, mb: 0, totalMb: 0, texto: 'descargado', nota: '', barra: false };
  return vacio;
}

const ORDEN_ESTADO = { error: 0, sesion: 1, sinconfirmar: 2, importando: 3, enviado: 3, cola: 4, enstock: 5, nuevo: 6 };
/** Orden de vista de los candidatos. sort = {key:'Nombre'|'Vistas'|'Progreso'|'Estado', dir:1|-1}; sin sort → orden original (el de la cola). */
export function ordenarCandidatos(lista, itemDe, sort) {
  const base = (Array.isArray(lista) ? lista : []).map((v, i) => ({ v, i }));
  if (!sort || !sort.key) return base.map((x) => x.v);
  const dir = sort.dir < 0 ? -1 : 1;
  const col = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const valor = (x) => {
    const it = itemDe ? itemDe(x.v.id) : null;
    if (sort.key === 'Nombre') return col(x.v.titulo);
    if (sort.key === 'Vistas') return Number(x.v.vistas) || 0;
    if (sort.key === 'Estado') return ORDEN_ESTADO[(it && it.estado) || 'nuevo'] ?? 6;
    // Con % real (o 100 % publicado) manda el %; si el nodo solo da MB, manda el MB pero por debajo de cualquier %.
    if (sort.key === 'Progreso') { const p = progresoFila(it); return p.pct != null ? [1, p.pct] : (p.mb > 0 ? [0, p.mb] : [-1, 0]); }
    return 0;
  };
  base.sort((a, b) => {
    const va = valor(a), vb = valor(b);
    const c = Array.isArray(va) ? (va[0] - vb[0] || va[1] - vb[1]) : typeof va === 'string' ? va.localeCompare(vb, 'es') : va - vb;
    return c ? c * dir : a.i - b.i;   // estable: a igualdad, el orden original
  });
  return base.map((x) => x.v);
}

/** Estado CORTO para la columna Estado de la tabla (los MB van en la columna Progreso). */
export function estadoColumna(item) {
  const v = vistaEstado(item);
  if (!item) return { cls: v.cls, txt: '' };
  const r = item.intento ? ' · reintento ' + item.intento : '';
  if (item.estado === ESTADO.IMPORTANDO && item.fase) {
    if (item.fase === 'cola') return { cls: 'cola', txt: 'en cola' + r };
    if (item.fase === 'descargando') return { cls: 'importando', txt: 'descargando' + r };
    if (item.fase === 'publicando') return { cls: 'importando', txt: 'publicando' + r };
  }
  if (item.estado === ESTADO.ERROR) return { cls: 'error', txt: 'falló' + (item.error ? ': ' + item.error : '') };
  return v;
}
