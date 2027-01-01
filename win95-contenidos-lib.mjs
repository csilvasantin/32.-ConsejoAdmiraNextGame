/**
 * Inicio → Documentos → Contenidos (Carlos, 1-ene-2027 21:25, pt1459u):
 * «tenemos que crear una nueva carpeta que sea contenidos donde volcaremos todas las adaptaciones y los contenidos
 * creados con carpetas separadas por mes y día».
 *
 * REGLA DE INCLUSIÓN (clara y ampliable; para añadir una fuente nueva basta con tocar las listas de abajo):
 *
 *   Una pieza del Stock de admira.studio entra en «Contenidos» si la ha CREADO la flota o un consejero, es decir:
 *     1. ADAPTACIONES: motor «adaptador» o «pixeria-adaptaciones», o el prompt empieza por «Adaptación ·»
 *        (formatos alternos 16:9 / 9:16, recortes, barridos, voz en off…). Clase «adaptacion».
 *     2. VERSIONES GRÁFICAS de #ideaIA #version: motor «ideaia-version» o etiqueta «version-grafica»
 *        (p. ej. Stock #3373, version-1798832146933-191ykq-isometrico-3d). Clase «version».
 *     3. CONTENIDOS CREADOS: cualquier otra pieza cuyo motor NO sea de importación (generadores de imagen, vídeo,
 *        música y voz, cápsulas «¿Sabías que?», Musicólogo, composiciones de Pixeria Studio, renders de agentes…).
 *        Clase «creado».
 *   NO entra:
 *     · lo importado tal cual desde fuera: motores «yt-dlp», «Telegram Import», «import», «Telegram Idea Email»,
 *       «Pixeria Import» (los originales de Telegram / LinkedIn / YouTube), aunque lleven #ideaIA o #version;
 *     · enlaces pendientes y piezas sin fichero reproducible (type «link»);
 *     · inventario 3D que no es contenido de pantalla: type «furni», «digital-twin» y «twin-npc»;
 *     · piezas marcadas como privadas (privado: true), que se quedan en el almacén privado.
 *   Además se añaden, desde las ideas de los consejeros (KV ideas-consejeros:v1):
 *     · cada entrada de idea.versiones (versiones gráficas), si no estaba ya en el Stock;
 *     · el vídeo realista de la adaptación (idea.videoRealista), cuando exista.
 *   La fecha de cada pieza es su createdAt (o «creada» en las versiones), en hora de Madrid, y agrupa por mes y día.
 *   Así el histórico anterior a esta carpeta queda volcado solo, sin mantenimiento manual.
 *
 * Lógica pura, sin red ni DOM: la usan la API (functions/api/win95/contenidos.js) y los tests.
 */

export const MOTORES_IMPORTACION = Object.freeze(['yt-dlp', 'telegram import', 'import', 'telegram idea email', 'pixeria import']);
export const MOTORES_ADAPTACION = Object.freeze(['adaptador', 'pixeria-adaptaciones']);
export const MOTORES_VERSION = Object.freeze(['ideaia-version']);
export const TIPOS_NO_CONTENIDO = Object.freeze(['link', 'furni', 'digital-twin', 'twin-npc']);
export const STOCK_BASE = 'https://stock.admira.store/stock/';
export const STOCK_WEB = 'https://www.admira.studio/stock.html?highlight=';

const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
const MESES_C = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const ID_RE = /^[A-Za-z0-9_.:-]{3,120}$/;

const txt = (v, n = 200) => String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, n);
const low = (v) => txt(v, 200).toLowerCase();
const tagsDe = (p) => (Array.isArray(p && p.tags) ? p.tags : []).map((t) => low(t).replace(/^#/, ''));

/** Día y hora de Madrid (AAAA-MM-DD, HH:MM) de una fecha ISO. */
export function fechaMadrid(iso) {
  const t = Date.parse(String(iso || ''));
  if (!Number.isFinite(t)) return null;
  const partes = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(t));
  const g = (k) => (partes.find((p) => p.type === k) || {}).value || '';
  return { dia: g('year') + '-' + g('month') + '-' + g('day'), hora: g('hour') + ':' + g('minute'), ms: t };
}

export function etiquetaMes(mes) {
  const m = /^(\d{4})-(\d{2})$/.exec(String(mes || ''));
  if (!m) return String(mes || '');
  return m[1] + '-' + m[2] + ' · ' + MESES[Number(m[2]) - 1] + ' ' + m[1];
}

export function etiquetaDia(dia) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dia || ''));
  if (!m) return String(dia || '');
  return m[3] + ' ' + MESES_C[Number(m[2]) - 1] + ' ' + m[1];
}

/** Clase de una pieza del Stock: 'adaptacion' | 'version' | 'creado' | null (no entra). */
export function claseDePieza(p) {
  if (!p || typeof p !== 'object') return null;
  if (p.privado === true) return null;
  const motor = low(p.motor);
  const tags = tagsDe(p);
  if (MOTORES_VERSION.includes(motor) || tags.includes('version-grafica') || /^version-/.test(String(p.id || ''))) return 'version';
  if (MOTORES_ADAPTACION.includes(motor) || /^adaptaci[oó]n\s*·/i.test(txt(p.prompt, 40))) return 'adaptacion';
  if (MOTORES_IMPORTACION.includes(motor)) return null;
  if (TIPOS_NO_CONTENIDO.includes(low(p.type))) return null;
  if (!motor && /^https?:/i.test(txt(p.prompt, 12))) return null;
  return 'creado';
}

function medioDe(p) {
  const tipo = low(p.type), mime = low(p.mime), ext = low(p.ext).replace(/[^a-z0-9]/g, '');
  if (mime.startsWith('video/') || tipo === 'video' || tipo === 'animation') return 'video';
  if (mime.startsWith('image/') || tipo === 'image') return 'imagen';
  if (mime.startsWith('audio/') || tipo === 'audio' || tipo === 'music' || (tipo === 'locucion' && ext !== 'bin')) return 'audio';
  if (mime === 'application/pdf' || ext === 'pdf') return 'pdf';
  if (mime.startsWith('text/html')) return 'web';
  return 'texto';
}

function urlAsset(id, p) {
  const ext = low(p && p.ext).replace(/[^a-z0-9]/g, '') || 'bin';
  return STOCK_BASE + encodeURIComponent(id) + '/asset.' + ext;
}

/** Normaliza una pieza del Stock a un elemento de Contenidos (o null si no entra o no tiene fecha). */
export function elementoDeStock(p) {
  const clase = claseDePieza(p);
  if (!clase) return null;
  const id = String(p.id || '');
  if (!ID_RE.test(id)) return null;
  const f = fechaMadrid(p.createdAt || p.updatedAt);
  if (!f) return null;
  const medio = medioDe(p);
  const num = Number(p.num) > 0 ? Number(p.num) : 0;
  const titulo = txt(p.title, 160) || txt(p.comment, 160) || ('Stock ' + (num ? '#' + num : id));
  return {
    id, num, titulo, clase, medio,
    tipo: txt(p.type, 30), motor: txt(p.motor, 80),
    dia: f.dia, hora: f.hora, ms: f.ms,
    url: urlAsset(id, p),
    poster: medio === 'video' ? STOCK_BASE + encodeURIComponent(id) + '/poster.jpg' : '',
    stock: STOCK_WEB + encodeURIComponent(id),
    origen: txt(p.sourceStockId || ((/origen\s+([A-Za-z0-9_-]+)/.exec(txt(p.prompt, 200)) || [])[1]) || '', 120),
    idea: Number(p.ideaPieza) > 0 ? Number(p.ideaPieza) : 0,
  };
}

function esPrivadaIdea(i) {
  const fuente = low(i && (i.fuente || i.ideaSource));
  return !!(i && (i.emailPrivado || i.emailMeta || /^(email|correo|e-mail|email-captura)$/.test(fuente)));
}

/** Elementos que salen de las ideas de los consejeros: versiones gráficas y vídeos realistas de la adaptación. */
export function elementosDeIdeas(ideas, yaVistos) {
  const out = [];
  const vistos = yaVistos || new Set();
  for (const idea of Array.isArray(ideas) ? ideas : []) {
    if (!idea || typeof idea !== 'object') continue;
    const pieza = Number(idea.pieza) || 0;
    const privada = esPrivadaIdea(idea);
    for (const v of Array.isArray(idea.versiones) ? idea.versiones : []) {
      if (!v || typeof v !== 'object') continue;
      const id = String(v.stockId || '');
      if (!ID_RE.test(id) || vistos.has(id)) continue;
      if (privada || v.privado === true) continue; // las versiones de correos privados se quedan en el almacén privado
      const f = fechaMadrid(v.creada || idea.registrada || idea.hora);
      if (!f) continue;
      vistos.add(id);
      const estilo = txt(v.estiloNombre || v.estilo, 60);
      out.push({
        id, num: Number(v.num) > 0 ? Number(v.num) : 0,
        titulo: 'Versión gráfica · ' + (txt(idea.titulo, 120) || ('idea #' + pieza)) + (estilo ? ' · ' + estilo : ''),
        clase: 'version', medio: 'imagen', tipo: 'image', motor: 'ideaia-version',
        dia: f.dia, hora: f.hora, ms: f.ms,
        url: /^https:\/\//.test(String(v.url || '')) ? String(v.url) : STOCK_BASE + encodeURIComponent(id) + '/asset.jpg',
        poster: '', stock: STOCK_WEB + encodeURIComponent(id), origen: txt(v.sourceStockId || idea.stockId, 120), idea: pieza,
      });
    }
    const real = typeof idea.videoRealista === 'string' ? idea.videoRealista.trim() : '';
    if (real && !privada && (/^https:\/\//.test(real) || (real.startsWith('/') && !real.startsWith('//')))) {
      const id = 'realista-' + pieza;
      if (!vistos.has(id)) {
        const f = fechaMadrid(idea.videoRealistaCreado || idea.registrada || idea.hora);
        if (f) {
          vistos.add(id);
          out.push({ id, num: pieza, titulo: 'Vídeo realista · ' + (txt(idea.titulo, 120) || ('idea #' + pieza)), clase: 'version', medio: 'video', tipo: 'video', motor: 'adaptacion-realista', dia: f.dia, hora: f.hora, ms: f.ms, url: real, poster: '', stock: idea.stockId ? STOCK_WEB + encodeURIComponent(idea.stockId) : '', origen: txt(idea.stockId, 120), idea: pieza });
        }
      }
    }
  }
  return out;
}

/** Catálogo completo agrupado por mes y día (más reciente primero). */
export function construirCatalogo(stockItems, ideas) {
  const elementos = [];
  const vistos = new Set();
  for (const p of Array.isArray(stockItems) ? stockItems : []) {
    const e = elementoDeStock(p);
    if (!e || vistos.has(e.id)) continue;
    vistos.add(e.id);
    elementos.push(e);
  }
  elementos.push(...elementosDeIdeas(ideas, vistos));
  elementos.sort((a, b) => b.ms - a.ms || (b.num - a.num));
  const meses = new Map();
  for (const e of elementos) {
    const mes = e.dia.slice(0, 7);
    if (!meses.has(mes)) meses.set(mes, new Map());
    const dias = meses.get(mes);
    if (!dias.has(e.dia)) dias.set(e.dia, []);
    dias.get(e.dia).push(e);
  }
  const lista = [...meses.keys()].sort().reverse().map((mes) => {
    const dias = meses.get(mes);
    const dl = [...dias.keys()].sort().reverse().map((dia) => ({ dia, etiqueta: etiquetaDia(dia), total: dias.get(dia).length, elementos: dias.get(dia) }));
    return { mes, etiqueta: etiquetaMes(mes), total: dl.reduce((s, d) => s + d.total, 0), dias: dl };
  });
  const porClase = { adaptacion: 0, version: 0, creado: 0 };
  elementos.forEach((e) => { porClase[e.clase] = (porClase[e.clase] || 0) + 1; });
  return { total: elementos.length, porClase, meses: lista };
}

/* Carlos, 1-ene-2027 21:41 (pt1460u): los meses aparecen a medida que transcurren, empezando en enero de 2027.
   Solo se muestran las piezas creadas desde este día (hora de Madrid). Las anteriores siguen guardadas en el Stock
   y en el KV; no se borra nada, solo quedan ocultas del menú. */
export const CONTENIDOS_DESDE = '2027-01-01';

export function hoyMadrid(ahora = Date.now()) {
  return fechaMadrid(new Date(ahora).toISOString()).dia;
}

/** Vista del menú según la fecha actual de Madrid. Se calcula en cada petición y al pintar el menú, sin cron:
 *  las piezas de hoy van en «hoy» (primer nivel de Contenidos) y, al pasar la medianoche, dentro de su mes › día.
 *  Cada mes aparece solo cuando empieza. */
export function vistaContenidos(catalogo, ahora = Date.now()) {
  const hoy = hoyMadrid(ahora);
  const mesActual = hoy.slice(0, 7);
  const porId = new Map();
  const anadir = (e) => { if (e && e.id && !porId.has(e.id)) porId.set(e.id, e); };
  if (catalogo) {
    for (const m of catalogo.meses || []) for (const d of m.dias || []) for (const e of d.elementos || []) anadir(e);
    if (catalogo.hoy) for (const e of catalogo.hoy.elementos || []) anadir(e);
  }
  const visibles = [...porId.values()].filter((e) => e.dia >= CONTENIDOS_DESDE && e.dia <= hoy)
    .sort((a, b) => b.ms - a.ms || (b.num - a.num));
  const meses = [];
  const indice = new Map();
  if (mesActual >= CONTENIDOS_DESDE.slice(0, 7)) {
    let y = Number(CONTENIDOS_DESDE.slice(0, 4)), m = Number(CONTENIDOS_DESDE.slice(5, 7));
    for (;;) {
      const mes = y + '-' + String(m).padStart(2, '0');
      if (mes > mesActual) break;
      const o = { mes, etiqueta: etiquetaMes(mes), total: 0, dias: [] };
      meses.unshift(o); indice.set(mes, o);
      m++; if (m > 12) { m = 1; y++; }
    }
  }
  const deHoy = [];
  for (const e of visibles) {
    const m = indice.get(e.dia.slice(0, 7));
    if (!m) continue;
    m.total++;
    if (e.dia === hoy) { deHoy.push(e); continue; }
    let d = m.dias[m.dias.length - 1];
    if (!d || d.dia !== e.dia) {
      d = m.dias.find((x) => x.dia === e.dia);
      if (!d) { d = { dia: e.dia, etiqueta: etiquetaDia(e.dia), total: 0, elementos: [] }; m.dias.push(d); }
    }
    d.elementos.push(e); d.total++;
  }
  for (const m of meses) m.dias.sort((a, b) => b.dia.localeCompare(a.dia));
  const porClase = { adaptacion: 0, version: 0, creado: 0 };
  visibles.forEach((e) => { porClase[e.clase] = (porClase[e.clase] || 0) + 1; });
  const out = { ...(catalogo || {}), desde: CONTENIDOS_DESDE, total: visibles.length, porClase,
    hoy: { dia: hoy, etiqueta: etiquetaDia(hoy), total: deHoy.length, elementos: deHoy }, meses };
  return out;
}
