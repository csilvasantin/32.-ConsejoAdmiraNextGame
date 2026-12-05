/*
 * proyecto-principal.js — el proyecto del que es responsable cada consejero (Carlos, 5-dic-2026 18:51).
 * Dato compartido, bidireccional: se define en /consejeros (doble clic) o en Grok Bot (tool
 * consejero_proyecto, firmada por la silla como consejero_latido). Vive en el mismo KV
 * ADMIRA_LIVE_DESDE que el latido. GET público; la escritura exige silla o la sesión de Carlos.
 *
 * Los 8 de la página Consejeros (no Ive ni Y). Valor inicial de Jobs: el nombre actual de su bot.
 * Los demás empiezan vacíos: la UI muestra su dominio como reserva, sin inventar nombres.
 */
import { sillaCanonica } from './sillas.js';

export const CLAVE_PROYECTO = 'consejero-proyecto-principal:v1';
export const CONSEJEROS_PROYECTO = ['Jobs', 'Wozniak', 'Lucas', 'Disney', 'Musk', 'Huang', 'Murati', 'Lasseter'];
export const VALOR_INICIAL = { Jobs: 'Lanzadera AdmiraXperience Planeta' };
export const INICIAL_POR = 'sistema · valor inicial';
export const MAX_VALOR = 120;
export const MAX_HISTORICO = 10;

const PRIVADO = /192\.168\.|\b10\.\d+\.\d+\.\d+|\b100\.\d+\.\d+\.\d+|[\w.+-]+@[\w-]+\.[\w.]+|ssh-ed25519|ghp_|sk-[A-Za-z0-9]{12,}|Bearer\s|\b[0-9a-f]{2}(:[0-9a-f]{2}){5}\b/i;

const ALIAS = {
  jobs: 'Jobs', stevejobs: 'Jobs',
  wozniak: 'Wozniak', woz: 'Wozniak', stevewozniak: 'Wozniak',
  lucas: 'Lucas', georgelucas: 'Lucas',
  disney: 'Disney', walt: 'Disney', waltdisney: 'Disney',
  musk: 'Musk', elon: 'Musk', elonmusk: 'Musk',
  huang: 'Huang', jensen: 'Huang', jensenhuang: 'Huang',
  murati: 'Murati', mira: 'Murati', miramurati: 'Murati',
  lasseter: 'Lasseter', johnlasseter: 'Lasseter',
};

export function canonico(persona) {
  const plano = String(persona || '').normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '');
  if (ALIAS[plano]) return ALIAS[plano];
  const s = sillaCanonica(persona);
  return s && CONSEJEROS_PROYECTO.includes(s) ? s : null;
}

export function textoProyecto(s) {
  const t = String(s == null ? '' : s).replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!t) return '';
  if (PRIVADO.test(t)) throw new Error('el proyecto no puede llevar correos, direcciones ni claves');
  return t.slice(0, MAX_VALOR);
}

export function vacio(persona) {
  return { persona, valor: '', actualizado_en: null, actualizado_por: null, historico: [] };
}

export function publico(e, persona) {
  const hist = Array.isArray(e && e.historico) ? e.historico.filter((h) => h && (h.valor != null || h.actualizado_por)).slice(-MAX_HISTORICO) : [];
  return {
    persona,
    valor: (e && e.valor) ? String(e.valor) : '',
    actualizado_en: (e && Number(e.actualizado_en)) || null,
    actualizado_por: (e && e.actualizado_por) || null,
    historico: hist.map((h) => ({
      valor: String(h.valor || ''),
      actualizado_en: Number(h.actualizado_en) || null,
      actualizado_por: h.actualizado_por || null,
    })),
  };
}

/** Lo que se ve en la tarjeta: el valor definido, o el dominio del consejero como reserva (puede estar vacío). */
export function vistaProyecto(consejero, entrada) {
  const e = publico(entrada, consejero && consejero.persona);
  const reserva = String((consejero && consejero.proyecto) || '');
  return {
    ...e,
    reserva,
    visible: e.valor || reserva,
    definido: !!e.valor,
  };
}

export async function leerBruto(kv) {
  if (!kv || typeof kv.get !== 'function') return { consejeros: {} };
  try {
    const d = await kv.get(CLAVE_PROYECTO, 'json');
    if (d && typeof d === 'object' && d.consejeros && typeof d.consejeros === 'object') return d;
  } catch (_) {}
  return { consejeros: {} };
}

/** Si Jobs aún no tiene valor, se persiste el inicial (una sola vez). */
export async function asegurarInicial(kv, ahoraS = Math.floor(Date.now() / 1000)) {
  if (!kv || typeof kv.put !== 'function') return leerBruto(kv);
  const doc = await leerBruto(kv);
  const jobs = doc.consejeros.Jobs;
  if (jobs && String(jobs.valor || '').trim()) return doc;
  doc.consejeros.Jobs = {
    valor: VALOR_INICIAL.Jobs,
    actualizado_en: ahoraS,
    actualizado_por: INICIAL_POR,
    historico: [],
  };
  await kv.put(CLAVE_PROYECTO, JSON.stringify(doc));
  return doc;
}

export async function leerTodos(kv, ahoraS) {
  const doc = await asegurarInicial(kv, ahoraS);
  const out = {};
  for (const p of CONSEJEROS_PROYECTO) out[p] = publico(doc.consejeros[p], p);
  return { ok: true, consejeros: out };
}

export async function leerUno(kv, persona, ahoraS) {
  const p = canonico(persona);
  if (!p) throw new Error('consejero desconocido: usa Jobs, Wozniak, Lucas, Disney, Musk, Huang, Murati o Lasseter');
  const todos = await leerTodos(kv, ahoraS);
  return { ok: true, ...todos.consejeros[p] };
}

export function etiquetaBot(persona) {
  return 'Grok Bot · ' + (canonico(persona) || persona);
}

export function etiquetaPagina(sujeto) {
  const s = String(sujeto || '');
  if (/csilva|carlos/i.test(s)) return 'Carlos · /consejeros';
  return 'Carlos · /consejeros';
}

/**
 * Definir o borrar (proyecto vacío) el proyecto principal.
 * por = «Carlos · /consejeros» o «Grok Bot · Jobs».
 */
export async function definir(kv, persona, valor, por, ahoraS = Math.floor(Date.now() / 1000)) {
  if (!kv || typeof kv.put !== 'function') throw new Error('sin KV ADMIRA_LIVE_DESDE: no se puede guardar el proyecto');
  const p = canonico(persona);
  if (!p) throw new Error('consejero desconocido: usa Jobs, Wozniak, Lucas, Disney, Musk, Huang, Murati o Lasseter');
  const v = textoProyecto(valor);
  const who = String(por || '').trim().slice(0, 80) || 'desconocido';
  const doc = await asegurarInicial(kv, ahoraS);
  const prev = publico(doc.consejeros[p], p);
  if (prev.valor === v) {
    return { ok: true, sin_cambio: true, ...prev };
  }
  const hist = prev.historico.slice();
  if (prev.actualizado_en || prev.valor) {
    hist.push({ valor: prev.valor, actualizado_en: prev.actualizado_en, actualizado_por: prev.actualizado_por });
  }
  const next = {
    valor: v,
    actualizado_en: ahoraS,
    actualizado_por: who,
    historico: hist.slice(-MAX_HISTORICO),
  };
  doc.consejeros[p] = next;
  await kv.put(CLAVE_PROYECTO, JSON.stringify(doc));
  return { ok: true, sin_cambio: false, ...publico(next, p) };
}
