/**
 * Lectura de Correo Admira → Com. DeepAgents para el MCP.
 * Solo lectura: hoy (Europe/Madrid) por defecto; historial opcional.
 * Filtra por equipo, DeepAgent o consejero. Sin secretos.
 */
const TZ = 'Europe/Madrid';

export function diaMadrid(ms, ahora = Date.now()) {
  const t = Number(ms);
  const n = Number.isFinite(t) && t > 0 ? t : ahora;
  return new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(n));
}

export function comEsDeHoy(c, ahora = Date.now()) {
  const ms = Number((c && (c.cuandoMs || c.inicioMs || c.finMs || c.enviadoMs)) || 0);
  if (!ms) return false;
  return diaMadrid(ms, ahora) === diaMadrid(ahora, ahora);
}

export function plain(s) {
  return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '');
}

const EQUIPOS = [
  { id: 'admiranext01', aliases: ['admiranext01', '01'] },
  { id: 'admiranext02', aliases: ['admiranext02', '02'] },
  { id: 'admiranext03', aliases: ['admiranext03', '03'] },
  { id: 'admiranext04', aliases: ['admiranext04', '04'] },
  { id: 'admiranext05', aliases: ['admiranext05', '05'] },
  { id: 'mbp14', aliases: ['mbp14', 'macbookpro14', 'macbookpronegro14', 'macbookpro14'] },
  { id: 'mbp16', aliases: ['mbp16', 'macbookpro16', 'macbook pro 16', 'macbookpro'] },
  { id: 'macstudio', aliases: ['macstudio', 'mac studio'] },
  { id: 'macmini', aliases: ['macmini', 'mac mini'] },
];

const AGENTES = [
  { id: 'trinity', aliases: ['trinity'] },
  { id: 'neo', aliases: ['neo'] },
  { id: 'oraculo', aliases: ['oraculo', 'oráculo'] },
  { id: 'morfeo', aliases: ['morfeo'] },
];

const CONSEJEROS = [
  { id: 'huang', aliases: ['huang', 'jensen', 'jensenhuang'] },
  { id: 'musk', aliases: ['musk', 'elon', 'elonmusk'] },
  { id: 'jobs', aliases: ['jobs', 'stevejobs'] },
  { id: 'murati', aliases: ['murati', 'mira', 'miramurati'] },
  { id: 'porat', aliases: ['porat', 'ruth', 'ruthporat'] },
  { id: 'ive', aliases: ['ive', 'jony', 'jonyive'] },
  { id: 'silva', aliases: ['silva', 'carlossilva', 'csilva'] },
  { id: 'lasseter', aliases: ['lasseter', 'johnlasseter'] },
  { id: 'wozniak', aliases: ['wozniak', 'woz'] },
  { id: 'disney', aliases: ['disney', 'walt', 'waltdisney'] },
  { id: 'lucas', aliases: ['lucas', 'george', 'georgelucas'] },
  { id: 'cook', aliases: ['cook', 'tim', 'timcook'] },
  { id: 'buffett', aliases: ['buffett', 'warren'] },
  { id: 'rams', aliases: ['rams', 'dieter'] },
  { id: 'schultz', aliases: ['schultz', 'howard'] },
  { id: 'reynolds', aliases: ['reynolds'] },
  { id: 'arquitecto', aliases: ['arquitecto', 'carlos', 'carlossilva'] },
];

function resuelve(lista, valor) {
  const p = plain(valor);
  if (!p) return '';
  for (const x of lista) {
    if (x.id === p || (x.aliases || []).some((a) => plain(a) === p)) return x.id;
  }
  // "AdmiraNeXT02" → admiranext02
  for (const x of lista) {
    if (p.includes(x.id) || x.id.includes(p)) return x.id;
  }
  return p;
}

export function resolverSel({ equipo, deepagent, consejero } = {}) {
  if (equipo) return { vista: 'equipo', id: resuelve(EQUIPOS, equipo) };
  if (deepagent) return { vista: 'agente', id: resuelve(AGENTES, deepagent) };
  if (consejero) {
    const p = plain(consejero);
    if (p === 'actuales' || p === 'leyendas') return { vista: 'cuenta', id: p };
    return { vista: 'consejero', id: resuelve(CONSEJEROS, consejero) };
  }
  return null;
}

function maquinaId(c) {
  return plain((c && (c.maquina || c.equipo || c.machine)) || '');
}

function agenteId(c) {
  return plain((c && (c.agenteId || c.agente || c.persona || c.para)) || '');
}

function consejeroIds(c) {
  const bits = [];
  if (c && c.consejero) bits.push(plain(c.consejero));
  if (c && c.consejeroId) bits.push(plain(c.consejeroId));
  if (c && c.de) bits.push(plain(c.de));
  if (Array.isArray(c && c.parejaIds)) {
    for (const id of c.parejaIds) {
      const p = String(id || '').split('-')[0];
      if (p) bits.push(plain(p));
    }
  }
  return [...new Set(bits.filter(Boolean))];
}

export function esDeVista(c, sel) {
  if (!sel || !sel.vista) return true;
  const id = String(sel.id || '');
  if (sel.vista === 'equipo') {
    const mid = maquinaId(c);
    return !id || mid === id || mid.includes(id) || id.includes(mid);
  }
  if (sel.vista === 'agente') {
    const ag = agenteId(c);
    return !id || ag === id || ag.startsWith(id);
  }
  if (sel.vista === 'cuenta') {
    // actuales / leyendas las resuelve el caller con el árbol; aquí no filtramos
    return true;
  }
  if (sel.vista === 'consejero') {
    return !id || consejeroIds(c).some((x) => x === id || x.startsWith(id));
  }
  return true;
}

const ACTUALES = new Set(['huang', 'musk', 'jobs', 'murati', 'porat', 'ive', 'silva', 'lasseter']);
const LEYENDAS = new Set(['wozniak', 'disney', 'lucas', 'cook', 'buffett', 'rams', 'schultz', 'reynolds']);

export function resumenVistas(comunicaciones, ahora = Date.now()) {
  const list = Array.isArray(comunicaciones) ? comunicaciones : [];
  const contar = (pred) => {
    const items = list.filter(pred);
    return { total: items.length, hoy: items.filter((c) => comEsDeHoy(c, ahora)).length };
  };
  const equipos = EQUIPOS.map((e) => ({ id: e.id, ...contar((c) => esDeVista(c, { vista: 'equipo', id: e.id })) }));
  const agentes = AGENTES.map((a) => ({ id: a.id, ...contar((c) => esDeVista(c, { vista: 'agente', id: a.id })) }));
  const actuales = [...ACTUALES].map((id) => ({ id, ...contar((c) => esDeVista(c, { vista: 'consejero', id })) }));
  const leyendas = [...LEYENDAS].map((id) => ({ id, ...contar((c) => esDeVista(c, { vista: 'consejero', id })) }));
  const arquitecto = { id: 'arquitecto', ...contar((c) => esDeVista(c, { vista: 'consejero', id: 'arquitecto' })) };
  return { equipos, agentes, actuales, leyendas, arquitecto };
}

function itemPublico(c) {
  if (!c || typeof c !== 'object') return c;
  const out = {
    id: c.id,
    de: c.de,
    para: c.para,
    consejero: c.consejero,
    agente: c.agente || c.persona,
    agenteId: c.agenteId,
    maquina: c.maquina,
    estado: c.estado || c.estadoEs,
    cuandoMs: c.cuandoMs,
    fecha: c.fecha,
    asunto: c.asunto || c.encargo || c.titulo || c.etiqueta,
    parejaNombre: c.parejaNombre,
    cc: c.cc,
  };
  if (c.resultado) out.resultado = String(c.resultado).slice(0, 500);
  return out;
}

export function listarComDeepAgents(datos, opts = {}) {
  const ahora = opts.ahora || Date.now();
  const historial = !!opts.historial;
  const comunicaciones = (datos && (datos.comunicaciones || datos.items)) || [];
  const sel = resolverSel(opts);
  let items = comunicaciones.filter((c) => esDeVista(c, sel));
  if (sel && sel.vista === 'cuenta') {
    const set = sel.id === 'leyendas' ? LEYENDAS : ACTUALES;
    items = comunicaciones.filter((c) => consejeroIds(c).some((id) => set.has(id)));
  }
  const deHoy = items.filter((c) => comEsDeHoy(c, ahora));
  const visibles = historial ? items : deHoy;
  const vistas = resumenVistas(comunicaciones, ahora);
  return {
    ok: true,
    hoy: !historial,
    zona: TZ,
    filtro: sel,
    total: items.length,
    hoyCount: deHoy.length,
    mostrados: visibles.length,
    vistas,
    comunicaciones: visibles.map(itemPublico),
  };
}

const INBOX_PUBLICO = 'https://bot.yokup.com/api/public/inbox';
const PRESENCIA = 'https://bot.yokup.com/api/presence';
const AGENTES_INBOX = ['Neo', 'Trinity', 'Oraculo', 'Morfeo', 'Merovingio', 'Cypher', 'Smith', 'Mouse', 'Link', 'Arquitecto'];

async function construirDesdeFuentes(env, deps, aviso) {
  const f = deps.fetch || fetch;
  const leer = (url) => f(url, {
    headers: { accept: 'application/json', 'user-agent': 'admira-live-mcp-com-deepagents' },
    signal: AbortSignal.timeout(8000),
  }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  const itemsDe = (d) => (d && Array.isArray(d.items) ? d.items : (d && Array.isArray(d.encargos) ? d.encargos : []));
  const bandejas = {};
  const [pres, ...inbox] = await Promise.all([
    leer(PRESENCIA),
    ...AGENTES_INBOX.map(async (p) => {
      const items = itemsDe(await leer(INBOX_PUBLICO + '?' + new URLSearchParams({ persona: p })));
      bandejas[p] = items;
    }),
  ]);
  let construir;
  try {
    ({ construirComunicacionesDA: construir } = await import('../../../win95-deepagents-cli-lib.mjs'));
  } catch (e) {
    return { ok: true, generado: Date.now(), aviso: (aviso || '') + ' Sin librería de comunicaciones.', total: 0, comunicaciones: [], activos: [], enCola: [], agentes: [] };
  }
  return construir({
    bandejas,
    mensajes: [],
    presence: (pres && (pres.presence || pres.items)) || [],
    directas: [],
    ahora: (deps.now || Date.now)(),
    aviso: aviso || '',
  });
}

export async function leerComDeepAgents(env, deps = {}) {
  const sitio = String((env && env.SITIO) || 'https://www.admira.live').replace(/\/$/, '');
  const tok = String((env && (env.COUNCIL_MACHINE_TOKEN || env.CONSEJERO_MENSAJES_TOKEN)) || '').trim();
  const f = deps.fetch || fetch;
  if (tok) {
    const r = await f(sitio + '/api/win95/deepagents-comunicaciones', {
      headers: {
        accept: 'application/json',
        'x-council-token': tok,
        'x-mensajes-token': tok,
        authorization: 'Bearer ' + tok,
        'user-agent': 'admira-live-mcp-com-deepagents',
      },
      signal: AbortSignal.timeout(15000),
    });
    if (r.ok) return r.json();
    if (r.status !== 401) throw new Error('Com. DeepAgents HTTP ' + r.status);
  }
  // El token del MCP es el de Consejo, no el de flota: si Pages no lo tiene, leemos
  // las mismas fuentes públicas (bandeja y latidos) para no dejar al consejero a ciegas.
  return construirDesdeFuentes(env, deps, 'Lectura por fuentes de la flota (el API de Pages no aceptó el token de Consejo).');
}
