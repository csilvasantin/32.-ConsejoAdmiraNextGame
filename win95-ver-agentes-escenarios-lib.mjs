/** Escenarios predefinidos de Ver → Ordenadores y agentes (Win95 Xperience).
 *  Compacta la leyenda larga y deja tres entornos: AdmiraNeXT Lab (mandan
 *  AdmiraNeXT01–05, Planeta 7 primera planta), AdmiraNeXT Home (mandan los
 *  dos pilares MacStudio y MacMini; es el escenario actual) y Portátiles
 *  (mandan MBP16 y MBP14). La elección se recuerda en este navegador.
 */
export const VERAG_ESCENARIO_KEY = 'win95-verag-escenario';
export const VERAG_ESCENARIO_DEFECTO = 'home';

export const VERAG_ESCENARIOS = Object.freeze({
  lab: Object.freeze({
    id: 'lab',
    etiqueta: 'AdmiraNeXT Lab',
    titulo: 'Mandan los sobremesa de Planeta 7, primera planta: AdmiraNeXT01 a 05',
    mandan: Object.freeze(['admiranext01', 'admiranext02', 'admiranext03', 'admiranext04', 'admiranext05']),
  }),
  home: Object.freeze({
    id: 'home',
    etiqueta: 'AdmiraNeXT Home',
    titulo: 'Mandan los dos pilares: MacStudio y MacMini',
    mandan: Object.freeze(['macstudio', 'macmini']),
  }),
  portatiles: Object.freeze({
    id: 'portatiles',
    etiqueta: 'Portátiles',
    titulo: 'Mandan los portátiles MBP16 y MBP14',
    mandan: Object.freeze(['mbp16', 'mbp14']),
  }),
});

export const VERAG_ESCENARIO_IDS = Object.freeze(['lab', 'home', 'portatiles']);

export function normalizarEscenario(id) {
  const k = String(id || '').trim().toLowerCase();
  return Object.prototype.hasOwnProperty.call(VERAG_ESCENARIOS, k) ? k : VERAG_ESCENARIO_DEFECTO;
}

export function mandanDe(id) {
  return VERAG_ESCENARIOS[normalizarEscenario(id)].mandan.slice();
}

export function esManda(ordenadorId, escenario) {
  return mandanDe(escenario).includes(String(ordenadorId || ''));
}

/** Los que mandan van primero, en el orden del escenario; el resto conserva el suyo. */
export function ordenarPorEscenario(ordenadores, escenario) {
  const lista = Array.isArray(ordenadores) ? ordenadores : [];
  const rank = new Map(mandanDe(escenario).map((id, i) => [id, i]));
  return lista
    .map((o, i) => ({ o, i }))
    .sort((a, b) => {
      const ia = rank.has(a.o && a.o.id) ? rank.get(a.o.id) : 1000;
      const ib = rank.has(b.o && b.o.id) ? rank.get(b.o.id) : 1000;
      if (ia !== ib) return ia - ib;
      return a.i - b.i;
    })
    .map((x) => x.o);
}

export function loadEscenario(storage, key = VERAG_ESCENARIO_KEY) {
  if (!storage || typeof storage.getItem !== 'function') return VERAG_ESCENARIO_DEFECTO;
  try {
    return normalizarEscenario(storage.getItem(key));
  } catch {
    return VERAG_ESCENARIO_DEFECTO;
  }
}

export function saveEscenario(storage, id, key = VERAG_ESCENARIO_KEY) {
  const n = normalizarEscenario(id);
  if (!storage || typeof storage.setItem !== 'function') return n;
  try { storage.setItem(key, n); } catch (_) {}
  return n;
}
