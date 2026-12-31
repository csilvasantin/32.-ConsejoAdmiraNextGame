/**
 * Edición de ideas antes de ejecutarlas (Carlos, 31-dic-2026 11:31).
 * Se guarda aparte de ideas-consejeros:v1: la versión original queda intacta aunque la rutina vuelva a registrar la idea.
 * Cada escritura guarda en una sola clave la versión vigente, la original y el historial.
 */
import { SEMILLA, validarIdea, originalDe, adaptacionDe, consejeroPorNombre, diaPorHora } from './ideas-consejeros-lib.mjs';
import { destinoManual } from './win95-arquitecto-lib.mjs';
import { EQUIPOS_ELEGIBLES } from './win95-envio-lib.mjs';
import { contieneSecreto } from './lanzadera-ejecucion-lib.mjs';

export const KV_EDICIONES = 'ideas-consejeros:ediciones:v1';
const memoria = { raw: null };
export const MAQUINAS_EDICION = EQUIPOS_ELEGIBLES.filter((e) => e.id !== 'admiranext03').map((e) => ({ id: e.id, nombre: e.etiqueta }));
export const EQUIPO_DEFECTO = { trinity: 'admiranext01', neo: 'admiranext02', morfeo: 'admiranext05', oraculo: 'admiranext04' };

const CAMPOS = { titulo: 140, lema: 160, adaptacion: 900, resumen: 1200 };
const ENCARGO = { agente: 30, equipo: 30, entrega: 20, pata: 80, desde: 30, hasta: 30, texto: 3000, hechoCuando: 800 };
const PASO = { accion: 800, pata: 150, responsable: 150, desde: 30, hasta: 30, hechoCuando: 800 };
const clonar = (x) => JSON.parse(JSON.stringify(x));
const norm = (s) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
const objeto = (x) => !!x && typeof x === 'object' && !Array.isArray(x);

export function ideaCompleta(doc, pieza) {
  const todas = [...SEMILLA, ...((doc && doc.ideas) || [])].filter((i) => Number(i.pieza) === Number(pieza));
  // Misma selección que ideaPorPieza: la más reciente y, a igualdad, la de KV.
  const t = (i) => { const n = Date.parse(String(i.hora || '')); return Number.isFinite(n) ? n : 0; };
  return todas.sort((a, b) => t(a) - t(b)).pop() || null;
}

export function planGuardado(i) {
  const p = i && (i.plan != null ? i.plan : i.acciones);
  if (p == null) return null;
  if (typeof p === 'string') return p.split(/\r?\n/).map(norm).filter(Boolean).map((accion) => ({ accion, pata: '', responsable: '', desde: '', hasta: '', hechoCuando: '' }));
  if (!Array.isArray(p)) return null;
  return p.map((x) => {
    if (typeof x === 'string') return { accion: norm(x), pata: '', responsable: '', desde: '', hasta: '', hechoCuando: '' };
    const o = objeto(x) ? x : {};
    return {
      accion: norm(o.accion || o.texto || o.titulo || o.descripcion || ''),
      pata: norm(o.pata), responsable: norm(o.responsable || o.agente),
      desde: norm(o.desde), hasta: norm(o.hasta), hechoCuando: norm(o.hechoCuando),
    };
  });
}

export function contenidoEditable(i, plan) {
  const pe = i.primerEncargo || {};
  const out = {
    titulo: norm(i.titulo), lema: norm(i.lema), adaptacion: adaptacionDe(i), resumen: norm(i.resumen),
    plan: clonar(plan != null ? plan : (planGuardado(i) || [])),
    primerEncargo: {},
  };
  for (const k of Object.keys(ENCARGO)) out.primerEncargo[k] = norm(pe[k]);
  if (!out.primerEncargo.entrega) out.primerEncargo.entrega = 'cli';
  return out;
}

export function nombreEditor(email) {
  const e = String(email || '').toLowerCase();
  if (/^(csilva|csilvasantin|carlos)/.test(e)) return 'Carlos Silva';
  return (e.split('@')[0] || 'superusuario') + ' (superusuario)';
}

export async function leerEdiciones(store) {
  let raw = store ? await store.get(KV_EDICIONES) : memoria.raw;
  if (raw == null || raw === '') return { v: 1, porPieza: {} };
  if (typeof raw === 'string') raw = JSON.parse(raw);
  if (!objeto(raw) || !objeto(raw.porPieza)) throw new Error('historial de ediciones no válido');
  return raw;
}

export async function guardarEdiciones(store, doc) {
  const raw = JSON.stringify(doc);
  if (store) await store.put(KV_EDICIONES, raw);
  else memoria.raw = raw;
}

export function marcaEdicion(i) {
  return i && i.edicion ? { edicion: i.edicion } : {};
}

export function aplicarEdiciones(doc, ediciones) {
  const por = (ediciones && ediciones.porPieza) || {};
  const keys = Object.keys(por);
  if (!keys.length) return doc;
  const aplicar = (base, e) => {
    const c = e.contenido;
    const ult = e.historial[e.historial.length - 1];
    return {
      ...base,
      titulo: c.titulo, lema: c.lema, adaptacion: c.adaptacion, resumen: c.resumen,
      plan: clonar(c.plan),
      primerEncargo: { ...(base.primerEncargo || {}), ...clonar(c.primerEncargo) },
      edicion: { revision: e.revision, quien: nombreEditor(ult && ult.quien), cuando: (ult && ult.cuando) || '' },
    };
  };
  const ideas = (doc.ideas || []).map((i) => por[String(i.pieza)] ? aplicar(i, por[String(i.pieza)]) : i);
  const todas = [];
  // Las listas del calendario toman la primera aparición: devolvemos también las semillas editadas al principio
  // mediante una marca que todasLasIdeas respeta.
  for (const k of keys) {
    const actual = ideaCompleta(doc, k);
    if (!actual || ideas.some((i) => String(i.pieza) === k)) continue;
    ideas.push(aplicar(actual, por[k]));
  }
  for (const s of SEMILLA) if (por[String(s.pieza)]) todas.push(String(s.pieza));
  return { ...doc, ideas, editadas: todas };
}

function parseFecha(s) {
  const t = norm(s).toLowerCase();
  let y, m, d;
  let a = /^(\d{4})-(\d{2})-(\d{2})$/.exec(t);
  if (a) { y = +a[1]; m = +a[2]; d = +a[3]; }
  else {
    a = /^(\d{1,2})[- /]([a-záéíóú]+)[- /](\d{4})$/.exec(t);
    if (a) {
      const meses = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
      const mes = a[2].startsWith('set') ? 'sep' : a[2].slice(0, 3);
      d = +a[1]; m = meses.indexOf(mes) + 1; y = +a[3];
    } else {
      a = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(t);
      if (!a) return null;
      d = +a[1]; m = +a[2]; y = +a[3];
    }
  }
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (m < 1 || dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
  return dt.getTime();
}

const ETIQUETAS = {
  titulo: 'título', lema: 'lema', adaptacion: 'adaptación', resumen: 'resumen',
  agente: 'DeepAgent', equipo: 'máquina', entrega: 'forma de entrega', pata: 'pata',
  desde: 'fecha de inicio', hasta: 'fecha de entrega', texto: 'instrucciones del encargo',
  hechoCuando: 'hecho cuando', accion: 'acción', responsable: 'responsable',
};

export function prepararEdicion(base, antes, cambios) {
  const fallo = (error) => ({ ok: false, error });
  if (!objeto(cambios)) return fallo('faltan los cambios');
  for (const k of Object.keys(cambios)) {
    if (!Object.hasOwn(CAMPOS, k) && k !== 'plan' && k !== 'primerEncargo') return fallo('campo no editable: ' + k);
  }
  const c = clonar(antes);
  for (const [k, max] of Object.entries(CAMPOS)) {
    if (!Object.hasOwn(cambios, k)) continue;
    if (typeof cambios[k] !== 'string') return fallo(ETIQUETAS[k] + ': debe ser texto');
    c[k] = norm(cambios[k]);
    if (c[k].length > max && c[k] !== antes[k]) return fallo(ETIQUETAS[k] + ': máximo ' + max + ' caracteres');
  }
  if (Object.hasOwn(cambios, 'primerEncargo')) {
    if (!objeto(cambios.primerEncargo)) return fallo('primer encargo no válido');
    for (const [k, v] of Object.entries(cambios.primerEncargo)) {
      if (!Object.hasOwn(ENCARGO, k)) return fallo('campo del encargo no editable: ' + k);
      if (typeof v !== 'string') return fallo(ETIQUETAS[k] + ': debe ser texto');
      c.primerEncargo[k] = norm(v);
      if (c.primerEncargo[k].length > ENCARGO[k]) return fallo(ETIQUETAS[k] + ': máximo ' + ENCARGO[k] + ' caracteres');
    }
  }
  if (Object.hasOwn(cambios, 'plan')) {
    if (!Array.isArray(cambios.plan) || cambios.plan.length > 30) return fallo('el plan debe ser una lista de hasta 30 pasos');
    c.plan = [];
    for (let n = 0; n < cambios.plan.length; n++) {
      const p = cambios.plan[n];
      if (!objeto(p)) return fallo('paso ' + (n + 1) + ' del plan no válido');
      const paso = {};
      for (const k of Object.keys(p)) if (!Object.hasOwn(PASO, k)) return fallo('campo del plan no editable: ' + k);
      for (const [k, max] of Object.entries(PASO)) {
        const v = p[k] == null ? '' : p[k];
        if (typeof v !== 'string') return fallo('paso ' + (n + 1) + ': ' + ETIQUETAS[k] + ' debe ser texto');
        paso[k] = norm(v);
        if (paso[k].length > max) return fallo('paso ' + (n + 1) + ': ' + ETIQUETAS[k] + ', máximo ' + max + ' caracteres');
      }
      if (!paso.accion) return fallo('falta la acción del paso ' + (n + 1));
      c.plan.push(paso);
    }
  }

  const pe = c.primerEncargo;
  const agente = pe.agente.toLowerCase();
  if (!['trinity', 'neo', 'morfeo', 'oraculo'].includes(agente)) return fallo('elige un DeepAgent válido: Trinity, Neo, Morfeo u Oráculo');
  pe.agente = agente;
  const equipo = pe.equipo.toLowerCase().replace(/[\s-]/g, '');
  if (equipo === 'admiranext03') return fallo('nunca AdmiraNeXT03');
  if (equipo && !MAQUINAS_EDICION.some((m) => m.id === equipo)) return fallo('máquina del primer encargo no válida');
  pe.equipo = equipo;
  if (!['cli', 'desktop'].includes(pe.entrega)) return fallo('forma de entrega: CLI o aplicación de escritorio');
  if (!destinoManual({ agente, equipo: equipo || EQUIPO_DEFECTO[agente], modo: pe.entrega, abrir: true })) return fallo('destino del primer encargo no válido');

  const revisarFechas = (actual, previo, donde) => {
    if (previo && actual.desde === previo.desde && actual.hasta === previo.hasta) return '';
    const a = actual.desde ? parseFecha(actual.desde) : null;
    const b = actual.hasta ? parseFecha(actual.hasta) : null;
    if ((actual.desde && a == null) || (actual.hasta && b == null)) return donde + ': fecha no válida; usa, por ejemplo, 7-ene-2027';
    if (a != null && b != null && b < a) return donde + ': la fecha de entrega es anterior a la de inicio';
    return '';
  };
  let error = revisarFechas(pe, antes.primerEncargo, 'Primer encargo');
  if (error) return fallo(error);
  for (let n = 0; n < c.plan.length; n++) {
    const p = c.plan[n];
    const previo = antes.plan.find((x) => JSON.stringify(x) === JSON.stringify(p));
    if (previo) continue;
    error = revisarFechas(p, null, 'Paso ' + (n + 1));
    if (error) return fallo(error);
  }

  const originalDoc = { ...base, consejero: (consejeroPorNombre(base.consejero) || {}).persona || base.consejero };
  const v = validarIdea({
    ...originalDoc,
    dia: base.dia || diaPorHora(base.hora),
    original: originalDe(base),
    titulo: c.titulo, lema: c.lema, adaptacion: c.adaptacion, resumen: c.resumen,
    primerEncargo: { ...(base.primerEncargo || {}), ...pe },
  });
  if (!v.ok) return fallo(v.error === 'faltan título o resumen' ? 'faltan el título o el resumen (mínimo 20 caracteres)' : v.error);
  for (const k of Object.keys(CAMPOS)) c[k] = v.idea[k];
  for (const k of Object.keys(ENCARGO)) c.primerEncargo[k] = v.idea.primerEncargo[k];

  const diferencias = [];
  for (const k of [...Object.keys(CAMPOS), 'plan']) {
    if (JSON.stringify(antes[k]) !== JSON.stringify(c[k])) diferencias.push({ campo: k, antes: clonar(antes[k]), despues: clonar(c[k]) });
  }
  for (const k of Object.keys(ENCARGO)) {
    if (antes.primerEncargo[k] !== c.primerEncargo[k]) diferencias.push({ campo: 'primerEncargo.' + k, antes: antes.primerEncargo[k], despues: c.primerEncargo[k] });
  }
  for (const d of diferencias) {
    if (contieneSecreto(JSON.stringify(d.despues))) return fallo('el texto parece contener una clave, un correo o una dirección privada; quítalo antes de guardar');
  }
  return { ok: true, contenido: c, diferencias };
}

// Serializa las ediciones dentro de un mismo proceso; la revisión detecta además editores desactualizados.
let cola = Promise.resolve();
export function enColaEdicion(fn) {
  const p = cola.then(fn, fn);
  cola = p.catch(() => {});
  return p;
}
