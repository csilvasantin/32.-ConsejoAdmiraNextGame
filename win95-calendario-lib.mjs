/**
 * Calendario de Win95 (Carlos pt1586u, 13-dic-2026): el parte diario del equipo de Silicio de AdmiraNeXT,
 * guardado en admira.live por día, y la elección de Carlos entre las mejoras a, b y c.
 *
 * KV (CONSUMOS_KV || RECORTE_KV, el mismo del panel «Día a día»):
 *   win95:calendario:parte:v1:<AAAA-MM-DD>  → el parte de ese día (JSON normalizado, ver normalizarParte)
 *   win95:calendario:indice:v1              → lista ordenada de días con parte
 *
 * Reglas: sin cifras de consumo ni de uso (ni tokens ni porcentajes): se quitan aunque vengan en los datos.
 * Elegir una mejora solo la marca (en el parte y en el panel «Día a día»); no lanza agentes ni encargos.
 */
export const KEY_INDICE = 'win95:calendario:indice:v1';
export const PREFIJO_PARTE = 'win95:calendario:parte:v1:';
export const MAX_INDICE = 1200;
export const MAX_BYTES_PARTE = 96000;
export const LETRAS = Object.freeze(['a', 'b', 'c']);
export const TONOS = Object.freeze(['bien', 'aviso', 'mal', 'normal']);
export const MESES = Object.freeze(['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']);
export const MESES_CORTOS = Object.freeze(['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']);
export const DIAS_SEMANA = Object.freeze(['L', 'M', 'X', 'J', 'V', 'S', 'D']);

export const keyParte = (fecha) => PREFIJO_PARTE + fecha;

export function fechaValida(s) {
  const t = String(s || '').trim();
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(t);
  if (!m) return '';
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  if (d.getUTCFullYear() !== +m[1] || d.getUTCMonth() !== +m[2] - 1 || d.getUTCDate() !== +m[3]) return '';
  if (+m[1] < 2020 || +m[1] > 2100) return '';
  return t;
}
export function mesValido(s) {
  const t = String(s || '').trim();
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(t) ? t : '';
}
export function diaSiguiente(fecha) {
  const f = fechaValida(fecha); if (!f) return '';
  const d = new Date(f + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}
/** «12-dic» */
export function fechaCorta(fecha) {
  const f = fechaValida(fecha); if (!f) return '';
  return String(+f.slice(8, 10)) + '-' + MESES_CORTOS[+f.slice(5, 7) - 1];
}
/** «sábado 12 de diciembre de 2026» */
export function fechaLarga(fecha) {
  const f = fechaValida(fecha); if (!f) return '';
  const d = new Date(f + 'T12:00:00Z');
  const dias = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
  return dias[d.getUTCDay()] + ' ' + (+f.slice(8, 10)) + ' de ' + MESES[+f.slice(5, 7) - 1] + ' de ' + f.slice(0, 4);
}
/** Hoy en Madrid, AAAA-MM-DD. */
export function hoyMadrid(ahora = Date.now()) {
  try {
    const p = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(ahora));
    return fechaValida(p) || new Date(ahora).toISOString().slice(0, 10);
  } catch (e) { return new Date(ahora).toISOString().slice(0, 10); }
}
export function horaMadrid(ms) {
  if (!ms) return '';
  try { return new Date(Number(ms)).toLocaleString('es-ES', { timeZone: 'Europe/Madrid', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }); } catch (e) { return ''; }
}

/** Rejilla del mes, semanas de lunes a domingo; huecos = null. */
export function rejillaMes(mes) {
  const m = mesValido(mes); if (!m) return [];
  const y = +m.slice(0, 4), mo = +m.slice(5, 7);
  const primero = new Date(Date.UTC(y, mo - 1, 1));
  const dias = new Date(Date.UTC(y, mo, 0)).getUTCDate();
  const hueco = (primero.getUTCDay() + 6) % 7;
  const celdas = [];
  for (let i = 0; i < hueco; i++) celdas.push(null);
  for (let d = 1; d <= dias; d++) celdas.push(m + '-' + String(d).padStart(2, '0'));
  while (celdas.length % 7) celdas.push(null);
  const semanas = [];
  for (let i = 0; i < celdas.length; i += 7) semanas.push(celdas.slice(i, i + 7));
  return semanas;
}
export function mesVecino(mes, paso) {
  const m = mesValido(mes); if (!m) return '';
  const d = new Date(Date.UTC(+m.slice(0, 4), +m.slice(5, 7) - 1 + (Number(paso) || 0), 1));
  return d.toISOString().slice(0, 7);
}
export function tituloMes(mes) {
  const m = mesValido(mes); if (!m) return '';
  const n = MESES[+m.slice(5, 7) - 1];
  return n.charAt(0).toUpperCase() + n.slice(1) + ' de ' + m.slice(0, 4);
}

/* ---------- Sin cifras de consumo ni de uso ---------- */
const RE_CONSUMO = /\b(tokens?|consumos?|cuotas?|l[ií]mites? de uso|uso de la suscripci[oó]n|suscripci[oó]n|cr[eé]ditos?)\b/i;
const RE_USO = /\buso\b/i;
/** Una frase con porcentaje, o con palabra de consumo/uso y una cifra, se quita entera. */
export function fraseDeConsumo(frase) {
  const f = String(frase || '');
  if (/%|\bpor ?ciento\b/i.test(f)) return true;
  if (/\d/.test(f) && (RE_CONSUMO.test(f) || RE_USO.test(f))) return true;
  return false;
}
export function limpiarConsumo(texto) {
  const t = String(texto == null ? '' : texto).replace(/\s+/g, ' ').trim();
  if (!t) return '';
  if (!fraseDeConsumo(t)) return t;
  const frases = t.split(/(?<=[.;!?])\s+/);
  return frases.filter((f) => !fraseDeConsumo(f)).join(' ').trim();
}

const txt = (v, max = 600) => limpiarConsumo(v).slice(0, max);
const num = (v) => {
  if (v === null || v === undefined || v === '') return null;
  const n = typeof v === 'number' ? v : Number(String(v).replace(/\./g, '').replace(',', '.').replace(/[^\d.-]/g, ''));
  return Number.isFinite(n) && String(v).trim() !== '' && /\d/.test(String(v)) ? n : null;
};
const seg = (v) => {
  if (v === null || v === undefined || v === '') return null;
  const n = typeof v === 'number' ? v : Number(String(v).replace(',', '.').replace(/[^\d.]/g, ''));
  return Number.isFinite(n) && /\d/.test(String(v)) ? Math.round(n * 100) / 100 : null;
};
export function tonoValido(t) {
  const k = String(t || '').toLowerCase();
  if (TONOS.includes(k)) return k;
  if (/success|ok|verde/.test(k)) return 'bien';
  if (/danger|error|rojo/.test(k)) return 'mal';
  if (/warn|amarill|naranja/.test(k)) return 'aviso';
  return 'normal';
}
const lista = (v, max) => (Array.isArray(v) ? v.slice(0, max) : []);

function mejoraLimpia(raw) {
  if (!raw) return null;
  const src = typeof raw === 'string' ? { titulo: raw } : raw;
  const titulo = txt(src.titulo || src.title || src.texto, 160);
  if (!titulo) return null;
  return { titulo, detalle: txt(src.detalle || src.detail || src.descripcion, 280), quien: txt(src.quien || src.responsable || src.owner, 60) };
}

/**
 * Normaliza el parte que manda la rutina nocturna. Solo pasan los campos conocidos (lista blanca) y se
 * quitan las frases con cifras de consumo o de uso. Devuelve { ok, parte } o { ok:false, error }.
 */
export function normalizarParte(raw, fechaUrl) {
  const src = raw && typeof raw === 'object' ? (raw.parte && typeof raw.parte === 'object' ? raw.parte : raw) : null;
  if (!src) return { ok: false, error: 'falta el parte (JSON)' };
  const fecha = fechaValida(src.fecha || fechaUrl || (raw && raw.fecha));
  if (!fecha) return { ok: false, error: 'fecha no válida: usa AAAA-MM-DD' };
  const kpis = lista(src.kpis, 8).map((k) => ({
    valor: txt(k && (k.valor ?? k.value), 24), etiqueta: txt(k && (k.etiqueta || k.label), 60), detalle: txt(k && (k.detalle || k.detail), 140),
  })).filter((k) => k.valor && k.etiqueta && !fraseDeConsumo(k.etiqueta + ' ' + k.valor) && !RE_CONSUMO.test(k.etiqueta));
  const encargos = lista(src.encargos, 30).map((e) => ({
    agente: txt(e && (e.agente || e.nombre), 40), maquina: txt(e && e.maquina, 80),
    abiertos: num(e && e.abiertos), bloqueados: num(e && e.bloqueados), detalle: txt(e && e.detalle, 160),
  })).filter((e) => e.agente);
  const agentes = lista(src.agentes, 30).map((a) => ({
    agente: txt(a && (a.agente || a.nombre), 40), estado: txt(a && a.estado, 40), tono: tonoValido(a && a.tono), texto: txt(a && (a.texto || a.detalle), 500),
  })).filter((a) => a.agente && (a.texto || a.estado));
  const parado = lista(src.parado, 20).map((p) => ({
    ref: txt(p && (p.ref || p.lead), 40), titulo: txt(p && p.titulo, 120), detalle: txt(p && p.detalle, 300), estado: txt(p && p.estado, 30), tono: tonoValido(p && p.tono),
  })).filter((p) => p.titulo);
  const webs = lista(src.webs, 20).map((w) => ({
    web: txt(w && (w.web || w.nombre), 60), visitas: num(w && w.visitas), paginas: num(w && (w.paginas ?? w.paginasVistas)), carga: seg(w && (w.carga ?? w.tiempoCarga)), nota: txt(w && w.nota, 120),
  })).filter((w) => w.web);
  const maquinas = lista(src.maquinas, 30).map((m) => ({
    nombre: txt(m && (m.nombre || m.maquina), 60), estado: txt(m && m.estado, 40), tono: tonoValido(m && m.tono), nota: txt(m && m.nota, 160),
  })).filter((m) => m.nombre);
  const entregado = lista(src.entregado, 20).map((e) => txt(e, 300)).filter(Boolean);
  // Misiones del día (Carlos pt1587u): lista opcional { numero, titulo, quien, hora }.
  const misiones = lista(src.misiones, 60).map((m) => {
    if (typeof m === 'string') return { numero: '', titulo: txt(m, 160), quien: '', hora: '' };
    return {
      numero: txt(m && (m.numero ?? m.ref ?? m.id), 24), titulo: txt(m && (m.titulo || m.title || m.texto), 160),
      quien: txt(m && (m.quien || m.agente || m.responsable), 60), hora: txt(m && m.hora, 24),
    };
  }).filter((m) => m.titulo || m.numero);
  const mj = src.mejoras && typeof src.mejoras === 'object' ? src.mejoras : {};
  const mejoras = { para: fechaValida(mj.para) || diaSiguiente(fecha) };
  for (const l of LETRAS) mejoras[l] = mejoraLimpia(mj[l]);
  const enlace = /^https:\/\/[^\s"<>]{4,300}$/.test(String(src.enlace || '')) ? String(src.enlace) : '';
  const parte = {
    fecha,
    titulo: txt(src.titulo, 120) || ('Parte del ' + fechaCorta(fecha)),
    resumen: txt(src.resumen, 1200),
    kpis, encargos, agentes, parado, webs, maquinas, entregado, mejoras, enlace,
    ...(misiones.length ? { misiones } : {}),
    autor: txt(src.autor, 40) || 'Jobs',
  };
  if (JSON.stringify(parte).length > MAX_BYTES_PARTE) return { ok: false, error: 'parte demasiado grande' };
  if (!parte.resumen && !kpis.length && !agentes.length && !webs.length && !LETRAS.some((l) => mejoras[l])) return { ok: false, error: 'el parte está vacío' };
  return { ok: true, parte };
}

/** Une el parte nuevo con el guardado: la elección de Carlos no se pierde si la rutina vuelve a escribir. */
export function fusionarGuardado(previo, nuevo, ahora = Date.now()) {
  const p = previo && typeof previo === 'object' ? previo : null;
  return { ...nuevo, eleccion: (p && p.eleccion) || null, creado: (p && p.creado) || ahora, actualizado: ahora };
}

export function indiceNormalizado(raw) {
  const arr = Array.isArray(raw) ? raw : (raw && Array.isArray(raw.dias) ? raw.dias : []);
  return [...new Set(arr.map(fechaValida).filter(Boolean))].sort().slice(-MAX_INDICE);
}
export function indiceCon(raw, fecha) {
  return indiceNormalizado([...indiceNormalizado(raw), fecha]);
}

/** Elegir (o cambiar) la mejora del día. Solo marca; no lanza nada. */
export function aplicarEleccion(parte, letra, { por = 'Carlos', ahora = Date.now() } = {}) {
  const l = String(letra || '').toLowerCase();
  if (!LETRAS.includes(l)) return { ok: false, error: 'letra no válida (a, b o c)' };
  if (!parte || !parte.mejoras || !parte.mejoras[l]) return { ok: false, error: 'esa mejora no existe en el parte' };
  const anterior = parte.eleccion && parte.eleccion.letra ? parte.eleccion.letra : null;
  const eleccion = { letra: l, titulo: parte.mejoras[l].titulo, por: String(por || 'Carlos').slice(0, 40), actualizado: ahora, para: parte.mejoras.para || diaSiguiente(parte.fecha) };
  return { ok: true, parte: { ...parte, eleccion }, anterior };
}
export function deshacerEleccion(parte) {
  if (!parte) return { ok: false, error: 'no hay parte' };
  const anterior = parte.eleccion && parte.eleccion.letra ? parte.eleccion.letra : null;
  return { ok: true, parte: { ...parte, eleccion: null }, anterior };
}

/**
 * Refleja la elección en el panel «Día a día» (documento de /api/consejo/objetivos-abc). Solo cambia el
 * campo «elegida» del proyecto dia-a-dia; no toca los textos a/b/c ni sus firmas.
 */
export function marcarEnPanel(doc, eleccion, fecha) {
  const proyectos = Array.isArray(doc && doc.proyectos) ? doc.proyectos.map((p) => ({ ...p })) : [];
  const i = proyectos.findIndex((p) => p && p.id === 'dia-a-dia');
  if (i < 0) return { doc, reflejado: false };
  const p = proyectos[i];
  if (eleccion) {
    p.elegida = { letra: eleccion.letra, fecha: fechaValida(fecha) || '', para: eleccion.para || '', titulo: eleccion.titulo || '', por: eleccion.por || 'Carlos', actualizado: eleccion.actualizado || Date.now() };
  } else if (p.elegida && (!fecha || p.elegida.fecha === fecha)) {
    p.elegida = null;
  }
  return { doc: { ...doc, proyectos }, reflejado: true };
}

/** ¿La marca del panel sigue valiendo para esa letra? (si el titular reescribe el hueco después, ya no) */
export function elegidaVigente(proy, letra) {
  const e = proy && proy.elegida;
  if (!e || e.letra !== letra) return false;
  const f = proy.firmas && proy.firmas[letra];
  const ts = Number(f && f.actualizado) || 0;
  return Number(e.actualizado) >= ts;
}

/** Lo que el calendario necesita de cada día del mes. */
export function resumenDia(parte) {
  if (!parte) return null;
  return {
    fecha: parte.fecha,
    titulo: parte.titulo,
    eleccion: parte.eleccion && parte.eleccion.letra ? parte.eleccion.letra : null,
    kpi: parte.kpis && parte.kpis[0] ? parte.kpis[0].valor + ' ' + parte.kpis[0].etiqueta : '',
  };
}

/* ---------- Misiones del día (Carlos pt1587u, 13-dic-2026) ---------- */
const limpiarTitulo = (t) => String(t || '')
  .replace(/^[\s,;:.\-–—(]+/, '')
  .replace(/[\s,;:.()]+$/, '')
  .replace(/^(?:el|la|los|las)\s+/i, '')
  .trim();
const capital = (t) => (t ? t.charAt(0).toUpperCase() + t.slice(1) : t);
const horaDe = (frase) => {
  const rango = frase.match(/\bde\s+(\d{1,2}:\d{2})\s+a\s+(\d{1,2}:\d{2})/);
  if (rango) return rango[1] + '–' + rango[2];
  const una = frase.match(/\ba\s+las\s+(\d{1,2}:\d{2})/);
  return una ? una[1] : '';
};
const VERBO_CIERRE = /(?<![\p{L}])(?:cerr[oó]|cerraron|entreg[oó]|entregaron)(?![\p{L}])/iu;
const VERBO_HECHO = /(?<![\p{L}])(?:contestad[oa]s?|resuelt[oa]s?|terminad[oa]s?)(?![\p{L}])/iu;

function normalizarMision(m) {
  if (typeof m === 'string') return { numero: '', titulo: m, quien: '', hora: '' };
  return { numero: String((m && (m.numero || m.ref)) || ''), titulo: String((m && m.titulo) || ''), quien: String((m && m.quien) || ''), hora: String((m && m.hora) || '') };
}

/**
 * Misiones o encargos cerrados o entregados ese día, sacados del propio parte.
 * Si el parte trae «misiones», se usan tal cual. Si no (partes antiguos), se deducen de lo que dice cada
 * agente («Cerró #8207, …», «… cerró #8203 y #8204 (…)», «contestados (#8213 a #8221, de 14:44 a 21:06)»)
 * y de «entregado». No inventa nada: número, título, quién y hora salen del texto del parte.
 */
export function misionesDelParte(parte) {
  if (!parte || typeof parte !== 'object') return [];
  if (Array.isArray(parte.misiones) && parte.misiones.length) return parte.misiones.map(normalizarMision).filter((m) => m.titulo || m.numero);
  const out = [];
  const vistos = new Set();
  const meter = (m) => { if (m.numero) { if (vistos.has(m.numero)) return; vistos.add(m.numero); } out.push(m); };
  for (const a of Array.isArray(parte.agentes) ? parte.agentes : []) {
    const frases = String((a && a.texto) || '').split(/(?<=[.;])\s+/);
    for (const frase of frases) {
      const cierre = frase.match(VERBO_CIERRE);
      const hecho = cierre ? null : frase.match(VERBO_HECHO);
      if (!cierre && !hecho) continue;
      let quien = String((a && a.agente) || '');
      const inicio = cierre ? cierre.index : 0;
      const otro = frase.slice(0, inicio).match(/([\p{Lu}][\p{L}]+),\s+que\s*$/u);
      if (otro) quien = otro[1];
      const resto = frase.slice(inicio);
      const refs = [...resto.matchAll(/#(\d{3,5})(?:\s+(?:a|y)\s+#?(\d{3,5}))?/g)];
      if (!refs.length) continue;
      // Lo que va antes del primer número (sin el verbo) o, si no hay nada, lo que va detrás del último.
      let antes = resto.slice(0, refs[0].index);
      if (cierre) antes = antes.replace(VERBO_CIERRE, '');
      else antes = antes.replace(/^.*?(?<![\p{L}])(?:contestad[oa]s?|resuelt[oa]s?|terminad[oa]s?)\s*/iu, '').replace(/\ben\s*$/i, '').replace(/\d+\s*$/, '');
      antes = antes.replace(/\ben\s*$/i, '');
      const ult = refs[refs.length - 1];
      let despues = resto.slice(ult.index + ult[0].length).replace(/^\s*(?:y|e)\s+/, '');
      despues = despues.replace(/\(?\s*\bde\s+\d{1,2}:\d{2}\s+a\s+\d{1,2}:\d{2}\b\s*\)?/, '').replace(/[,(\s]+$/, '');
      let comun = limpiarTitulo(antes) || limpiarTitulo(despues.replace(/^\s*,\s*/, ''));
      if (hecho && !comun) comun = 'Chat contestado';
      const hora = horaDe(frase);
      for (const r of refs) {
        const desde = +r[1], hasta = r[2] && /\sa\s/.test(r[0]) ? +r[2] : desde;
        const rango = hasta > desde && hasta - desde < 30;
        const numeros = rango ? Array.from({ length: hasta - desde + 1 }, (_, i) => desde + i) : [desde, ...(r[2] ? [+r[2]] : [])];
        for (const n of numeros) meter({ numero: '#' + n, titulo: capital(comun) || 'Encargo cerrado', quien, hora });
      }
    }
  }
  // Encargos seguidos con el mismo título, autor y hora (p. ej. 9 chats contestados) van en una sola línea.
  const agrup = [];
  for (const m of out) {
    const u = agrup[agrup.length - 1];
    const n = /^#(\d+)$/.exec(m.numero), un = u && /^#(\d+)(?: a #(\d+))?$/.exec(u.numero);
    if (u && n && un && m.titulo === u.titulo && m.quien === u.quien && m.hora === u.hora && +n[1] === +(un[2] || un[1]) + 1) {
      u.numero = '#' + un[1] + ' a #' + n[1];
      continue;
    }
    agrup.push({ ...m });
  }
  out.length = 0; out.push(...agrup);
  for (const e of Array.isArray(parte.entregado) ? parte.entregado : []) {
    const t = String(e || '').trim();
    if (!t) continue;
    const ver = t.match(/\b(?:versi[oó]n|versiones)\s+(r\d+(?:\s+y\s+r\d+)?)/i);
    const numero = ver ? ver[1].replace(/\s+/g, ' ') : '';
    let titulo = t.replace(/,?\s*\(?(?:versi[oó]n|versiones)\s+r\d+(?:\s+y\s+r\d+)?\)?/i, '').split(/:\s/)[0];
    titulo = capital(limpiarTitulo(titulo.replace(/\.$/, '')));
    meter({ numero, titulo: titulo || t, quien: String(parte.autor || 'Jobs'), hora: '' });
  }
  return out;
}
