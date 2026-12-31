/** Sincroniza solo las horas de las ideas. Lee los encargos; nunca los modifica. */
import { CATALOGO_DEMOS } from './_demos-catalogo.mjs';
import { INBOX_PUBLICO } from '../consejo-comunicaciones-lib.mjs';
import { todasLasIdeas, demoDeIdea } from '../ideas-consejeros-lib.mjs';
import { calcularTiempoDesarrollo, encargoTerminado, vistaTiempoDesarrollo } from '../ideas-desarrollo-tiempo.mjs';

// Clave separada: una lectura no puede sobrescribir un encargo que se esté creando o descartando.
export const KV_TIEMPOS = 'ideas-consejeros:desarrollo:tiempos:v1';
const memorias = new WeakMap();
let memoriaGlobal = null;
const cache = new Map();

async function leerBandeja(f, persona) {
  const clave = persona || '*';
  const usarCache = f === globalThis.fetch;
  const previo = cache.get(clave);
  if (usarCache && previo && Date.now() - previo.t < 15000) return previo.p;
  const url = persona ? INBOX_PUBLICO + '?' + new URLSearchParams({ persona }) : INBOX_PUBLICO;
  const p = (async () => {
    try {
      const r = await f(url, { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(6000) });
      if (!r.ok) return [];
      const d = await r.json();
      return (d && (d.items || d.encargos)) || [];
    } catch (_) { return []; }
  })();
  if (usarCache) cache.set(clave, { t: Date.now(), p });
  return p;
}

function parsear(raw) {
  try {
    const d = typeof raw === 'string' ? JSON.parse(raw) : raw;
    return d && d.porPieza && typeof d.porPieza === 'object' ? d : { v: 1, porPieza: {} };
  } catch (_) { return { v: 1, porPieza: {} }; }
}

export function tiempoConTexto(t, ahora = Date.now()) {
  return t ? { ...t, ...vistaTiempoDesarrollo(t, ahora) } : null;
}

export async function sincronizarTiempos({ store, env, ideas, desarrollo, f = fetch }) {
  const claveEnv = store || env || null;
  let guardados;
  let lecturaOk = true;
  try {
    guardados = parsear(store ? await store.get(KV_TIEMPOS) : (claveEnv ? memorias.get(claveEnv) : memoriaGlobal));
  } catch (_) {
    guardados = { v: 1, porPieza: {} };
    lecturaOk = false;
  }
  const entradas = Object.entries(desarrollo.porPieza || {}).filter(([, d]) => d && d.encargo);
  const personas = [...new Set(entradas.map(([, d]) => d.personaAgente).filter(Boolean))];
  const mapa = new Map();
  const anadir = (items) => {
    for (const it of Array.isArray(items) ? items : []) if (it && it.id != null) mapa.set(Number(it.id), it);
  };
  await Promise.all(personas.map(async (p) => anadir(await leerBandeja(f, p))));
  if (entradas.some(([, d]) => !mapa.has(Number(d.encargo)))) {
    // Un encargo reasignado puede estar en otra bandeja.
    const general = await leerBandeja(f, '');
    for (const it of Array.isArray(general) ? general : []) {
      if (it && it.id != null && !mapa.has(Number(it.id))) mapa.set(Number(it.id), it);
    }
  }

  const porPieza = {};
  for (const [pz, original] of Object.entries(desarrollo.porPieza || {})) {
    if (!original || typeof original !== 'object') { porPieza[pz] = original; continue; }
    const d = { ...original };
    const previo = guardados.porPieza[pz];
    const g = previo && String(previo.encargo || 0) === String(d.encargo || 0) ? previo : {};
    const item = d.encargo ? mapa.get(Number(d.encargo)) : null;
    d.inicio = d.inicio || d.cuando || g.inicio || '';
    if (item) {
      d.encargoVivo = { status: String(item.status || ''), ts: item.ts || item.created_at || null, done_at: item.done_at || null, published_at: item.published_at || null };
      d.desarrolloTerminado = encargoTerminado(item.status);
    } else {
      d.desarrolloTerminado = encargoTerminado(d.estado) || !!g.terminado;
    }
    if (d.desarrolloTerminado || d.fin) {
      d.fin = d.fin || g.fin || '';
      d.fuenteFin = d.fuenteFin || g.fuenteFin || '';
    } else if (g.terminado && !item) {
      d.fin = g.fin || '';
      d.fuenteFin = g.fuenteFin || '';
    }
    porPieza[pz] = d;
  }

  const out = { ...desarrollo, porPieza, catalogoDemos: CATALOGO_DEMOS, tiemposIdea: {} };
  const ideasPorPieza = new Map();
  for (const i of todasLasIdeas(ideas)) {
    const pz = String(i.pieza);
    const prev = ideasPorPieza.get(pz);
    ideasPorPieza.set(pz, prev && demoDeIdea(prev) && !demoDeIdea(i) ? prev : i);
  }
  const piezas = new Set([...Object.keys(porPieza), ...[...ideasPorPieza].filter(([, i]) => demoDeIdea(i)).map(([pz]) => pz)]);
  const nuevos = {};
  for (const pz of piezas) {
    if ((desarrollo.descartes || {})[pz]) continue;
    const i = ideasPorPieza.get(pz) || { pieza: Number(pz) };
    const d = porPieza[pz] || null;
    const demo = demoDeIdea(i);
    const g = guardados.porPieza[pz];
    const guardado = g && String(g.encargo || 0) === String((d && d.encargo) || 0) ? g : {};
    const contexto = d ? { ...d } : {};
    if (demo && !contexto.fin && guardado.fin) {
      contexto.fin = guardado.fin;
      contexto.fuenteFin = guardado.fuenteFin || '';
    }
    const t = calcularTiempoDesarrollo({ ...i, demo }, contexto, CATALOGO_DEMOS);
    if (!t) continue;
    out.tiemposIdea[pz] = t;
    if (d) {
      d.tiempoDesarrollo = t;
      if (d.encargoVivo) d.estadoVisible = d.encargoVivo.status;
    }
    if (d || demo) {
      const registro = {
        encargo: (d && d.encargo) || 0,
        inicio: t.inicio, fin: t.fin, fuenteFin: t.fuenteFin,
        terminado: t.estado === 'desarrollada',
      };
      if (registro.inicio || registro.fin || registro.terminado) nuevos[pz] = registro;
    }
  }

  const cambios = Object.entries(nuevos).filter(([pz, r]) => JSON.stringify(guardados.porPieza[pz]) !== JSON.stringify(r));
  if (lecturaOk && cambios.length) {
    try {
      const fresco = store ? parsear(await store.get(KV_TIEMPOS)) : guardados;
      const doc = { ...fresco, v: 1, porPieza: { ...fresco.porPieza } };
      for (const [pz, r] of cambios) doc.porPieza[pz] = r;
      const raw = JSON.stringify(doc);
      if (store) await store.put(KV_TIEMPOS, raw);
      else if (claveEnv) memorias.set(claveEnv, raw);
      else memoriaGlobal = raw;
    } catch (_) {
      // La lectura sigue mostrando las horas reales aunque falle el guardado.
    }
  }
  const estados = new Map([...mapa].map(([id, it]) => [id, String(it.status || '')]));
  return { desarrollo: out, estados };
}
