/**
 * GET /api/consejo/ideas-desarrollo-panel?pieza=N
 * Seguimiento de solo lectura del DeepAgent que desarrolla una idea (Carlos, 31-dic-2026 13:02).
 * Detrás del login. No crea, modifica ni reasigna encargos.
 */
import { lector } from '../deepagents/registro.js';
import { BOT_INBOX } from '../../../chat-hilo-lib.mjs';
import { INBOX_PUBLICO } from '../../../consejo-comunicaciones-lib.mjs';
import { KV_IDEAS, KV_DESARROLLO, normalizarDesarrollo, normalizarDocIdeas, todasLasIdeas, demoDeIdea } from '../../../ideas-consejeros-lib.mjs';
import { KV_TIEMPOS } from '../../_ideas-desarrollo-tiempos.mjs';
import { leerEdiciones, aplicarEdiciones, ideaCompleta } from '../../../ideas-edicion-lib.mjs';
import { isoDesarrollo, encargoTerminado } from '../../../ideas-desarrollo-tiempo.mjs';
import { partesMadrid } from '../../../win95-creacion-tiempo.mjs';
import { sanear, ESTADO_ES } from '../../../win95-misiones-lib.mjs';
import { kvCal } from '../win95/calendario.js';
import { KEY_PREFIX } from '../../../consumos-pulso-lib.mjs';
import { keyBitacora } from '../../../win95-calendario-bitacora-lib.mjs';
import { DEMOS } from '../../../win95-demos-lib.mjs';
import { cabecerasGithub, tokenGithub } from '../../../consejo-prs-lib.mjs';

const REPO = 'csilvasantin/32.-ConsejoAdmiraNextGame';
const cacheGh = new Map();
const normal = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
const array = (v) => Array.isArray(v) ? v : [];
const texto = (v) => typeof v === 'string' ? v : '';
function parse(v, def) { if (typeof v !== 'string') return v ?? def; try { return JSON.parse(v); } catch (_) { return def; } }

export function limpiarPanel(v, env = {}, max = 700) {
  let t = String(v == null ? '' : v);
  for (const [k, valor] of Object.entries(env || {})) {
    if (/TOKEN|KEY|SECRET|PASSWORD|PIN|FIRMA|HASH|GUARDIA/i.test(k) && typeof valor === 'string' && valor.length >= 6) t = t.split(valor).join('[oculto]');
  }
  t = t.replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '$1');
  t = t.replace(/https?:\/\/[^\s<>"')\]]+/gi, (u) => u.split(/[?#]/)[0].replace(/^(https?:\/\/)[^\s/@]+@/i, '$1'));
  t = sanear(t);
  t = t.split(String.fromCharCode(96)).join('').replace(/\*\*/g, '').replace(/[ \t]+/g, ' ').trim();
  return t.length > max ? t.slice(0, max - 1) + '…' : t;
}
function maquinaNombre(v) {
  const s = String(v || '').trim();
  const m = s.match(/^admiranext\s*0?([0-9]+)$/i);
  return m ? 'AdmiraNeXT' + m[1].padStart(2, '0') : s;
}
function agenteNombre(v) {
  const s = String(v || '').trim();
  return ({ trinity: 'Trinity', neo: 'Neo', oraculo: 'Oráculo', morfeo: 'Morfeo' })[normal(s)] || s;
}
function respuesta(d, status = 200) {
  return new Response(JSON.stringify(d), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'private, no-store', 'x-robots-tag': 'noindex, nofollow', 'x-content-type-options': 'nosniff' },
  });
}
async function kv(store, key, def = null) {
  if (!store) return def;
  try { return parse(await store.get(key), def); } catch (_) { return def; }
}
function prUrl(u) {
  const m = String(u || '').match(/^https:\/\/github\.com\/(csilvasantin)\/([A-Za-z0-9_.-]+)\/pull\/(\d+)(?:[/?#].*)?$/i);
  return m ? { repo: m[1] + '/' + m[2], numero: Number(m[3]), url: 'https://github.com/' + m[1] + '/' + m[2] + '/pull/' + Number(m[3]) } : null;
}
function pct(v) {
  if (typeof v === 'string') {
    const s = v.trim().replace(/%$/, '');
    if (!/^\d+(?:\.\d+)?$/.test(s)) return null;
    v = Number(s);
  }
  return typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 100 ? v : null;
}
function estadoPaso(p) {
  if (!p || typeof p !== 'object') return null;
  for (const k of ['hecho', 'done', 'completed', 'completado']) if (typeof p[k] === 'boolean') return p[k];
  const s = String(p.estado || p.status || '').toLowerCase();
  if (['done', 'completed', 'hecho', 'hecha', 'completado', 'completada', 'terminado'].includes(s)) return true;
  if (['pending', 'pendiente', 'todo', 'in_progress', 'en curso', 'blocked', 'bloqueado'].includes(s)) return false;
  return null;
}

export function calcularFalta({ item = {}, idea = {}, estado = '', demo = null, limpio = (x) => String(x) }) {
  const pendientes = [];
  if (estado === 'terminado_sin_publicar') pendientes.push('falta publicar');
  if (!demo) pendientes.push('falta demo Win95');
  if (estado === 'blocked') pendientes.push('el encargo está bloqueado');

  const p = item.progress && typeof item.progress === 'object' ? item.progress
    : item.progreso && typeof item.progreso === 'object' ? item.progreso : {};
  let porcentaje = null, fuentePorcentaje = '';
  for (const v of [item.progress_percent, item.progress_pct, item.porcentaje, p.percent, p.porcentaje, p.percentage, item.progress, item.progreso]) {
    porcentaje = pct(v);
    if (porcentaje != null) { fuentePorcentaje = 'informado por el DeepAgent'; break; }
  }
  const nota = texto(item.respuesta || item.nota || item.note || item.reply);
  if (porcentaje == null) {
    const m = nota.match(/(?:progreso|avance|progress)\s*[:=]\s*(\d{1,3}(?:\.\d+)?)\s*%/i);
    if (m) { porcentaje = pct(m[1]); if (porcentaje != null) fuentePorcentaje = 'informado por el DeepAgent'; }
  }

  let pasos = null;
  const fuentes = [item.steps, item.pasos, item.todo, item.todos, item.plan, p.steps, idea.plan, idea.acciones];
  for (const lista of fuentes) {
    if (!Array.isArray(lista) || !lista.length) continue;
    const estados = lista.map(estadoPaso);
    if (!estados.some((x) => x !== null)) continue;
    pasos = {
      total: lista.length,
      hechos: estados.filter((x) => x === true).length,
      sinDato: estados.filter((x) => x === null).length,
      pendientes: lista.filter((_, i) => estados[i] === false).slice(0, 8).map((x) => limpio(String(x.accion || x.titulo || x.title || x.text || x.name || ''))).filter(Boolean),
    };
    break;
  }
  if (!pasos) {
    const checks = [...nota.matchAll(/^\s*[-*]\s*\[([ xX])\]\s*(.+)$/gm)];
    if (checks.length) pasos = { total: checks.length, hechos: checks.filter((m) => m[1].toLowerCase() === 'x').length, sinDato: 0, pendientes: checks.filter((m) => m[1] === ' ').slice(0, 8).map((m) => limpio(m[2])) };
  }
  if (porcentaje == null && pasos && !pasos.sinDato) {
    porcentaje = Math.round(pasos.hechos * 100 / pasos.total);
    fuentePorcentaje = 'según los pasos del plan';
  }

  let eta = '';
  for (const v of [item.eta, item.eta_at, item.estimated_completion, p.eta]) {
    if (typeof v === 'string' && v.trim()) { eta = limpio(v.trim()).slice(0, 120); break; }
    if (typeof v === 'number' && isoDesarrollo(v)) { eta = isoDesarrollo(v); break; }
  }
  if (!eta) {
    const m = nota.match(/(?:^|\n)\s*(?:[-*]\s*)?(?:\*\*)?(?:ETA|tiempo restante|fin estimado)(?:\*\*)?\s*[:=]\s*([^\n]+)/i);
    if (m) eta = limpio(m[1].trim()).slice(0, 120);
  }

  const pe = idea.primerEncargo || {};
  const original = texto(item.text || item.texto);
  const fechas = original.match(/Fechas:\s*([^\n·]+?)\s*→\s*([^\n·]+)/i);
  const limpiaFecha = (v) => { const s = String(v || '').trim(); return s === '—' ? '' : limpio(s); };
  const desde = limpiaFecha((fechas && fechas[1]) || pe.desde);
  const hasta = limpiaFecha((fechas && fechas[2]) || pe.hasta);
  let limite = '';
  for (const v of [item.deadline, item.due_at, item.due, item.fecha_limite]) {
    if (v == null || v === '') continue;
    limite = isoDesarrollo(v) || (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : '');
    if (limite) break;
  }
  return { pendientes, porcentaje, fuentePorcentaje, eta, pasos, desde, hasta, limite };
}

export async function onRequestGet({ request, env, fetchImpl, ahora: ahoraCtx }) {
  const f = fetchImpl || globalThis.fetch;
  const ahora = ahoraCtx || Date.now();
  env = env || {};
  const quien = await lector(request, env, f).catch(() => null);
  if (!quien || !['persona', 'google', 'agente', 'maquina'].includes(quien)) return respuesta({ ok: false, error: 'Inicia sesión para ver el desarrollo.' }, 401);
  const q = new URL(request.url).searchParams.get('pieza') || '';
  if (!/^\d{1,9}$/.test(q) || Number(q) <= 0) return respuesta({ ok: false, error: 'pieza' }, 400);
  const pieza = Number(q);
  const store = env.RECORTE_KV || env.CHAT_KV || env.CONSUMOS_KV || null;
  if (!store) return respuesta({ ok: false, error: 'No hay almacén disponible.' }, 503);

  const [rawDev, rawTiempos, rawIdeas, ediciones] = await Promise.all([
    store.get(KV_DESARROLLO).catch(() => undefined),
    kv(store, KV_TIEMPOS, {}),
    kv(store, KV_IDEAS, { ideas: [] }),
    leerEdiciones(store).catch(() => null),
  ]);
  if (rawDev === undefined) return respuesta({ ok: false, error: 'No se ha podido leer el estado del desarrollo.' }, 503);
  const desarrollo = normalizarDesarrollo(rawDev);
  const dev = desarrollo.porPieza[String(pieza)];
  if (!dev || !dev.encargo) return respuesta({ ok: false, error: 'Esta idea no tiene un encargo de desarrollo.' }, 404);
  const id = Number(dev.encargo);
  if (!Number.isInteger(id) || id <= 0) return respuesta({ ok: false, error: 'encargo no válido' }, 404);

  let ideas = normalizarDocIdeas(rawIdeas);
  if (ediciones) ideas = aplicarEdiciones(ideas, ediciones);
  const idea = ideaCompleta(ideas, pieza) || {};
  const limpio = (v, max = 700) => limpiarPanel(v, env, max);

  const leer = async (url, headers = {}) => {
    try {
      const r = await f(url, { method: 'GET', redirect: 'manual', headers: { accept: 'application/json', 'user-agent': 'admira.live-win95', ...headers }, signal: AbortSignal.timeout(6000) });
      return r && r.ok ? await r.json() : null;
    } catch (_) { return null; }
  };
  const ghToken = tokenGithub(env);
  const gh = async (ruta) => {
    const usar = f === globalThis.fetch;
    const c = cacheGh.get(ruta);
    if (usar && c && Date.now() - c.t < (ghToken ? 120000 : 480000)) return c.p;
    const p = leer('https://api.github.com' + ruta, cabecerasGithub(ghToken));
    if (usar) {
      if (cacheGh.size > 100) cacheGh.clear();
      cacheGh.set(ruta, { t: Date.now(), p });
      p.then((v) => { if (v == null) cacheGh.delete(ruta); });
    }
    return p;
  };

  const llave = String(env.ADMIRA_TELEGRAM_PANEL_KEY || '').trim();
  const personaInicial = String(dev.personaAgente || dev.agente || '');
  const personaConsulta = normal(personaInicial) === 'oraculo' ? 'Oraculo' : personaInicial;
  const tiempos = rawTiempos && rawTiempos.porPieza && rawTiempos.porPieza[String(pieza)];
  const guardado = tiempos && Number(tiempos.encargo) === id ? tiempos : {};
  const inicio = isoDesarrollo(dev.inicio) || isoDesarrollo(dev.cuando) || isoDesarrollo(guardado.inicio);

  const hoy = partesMadrid(ahora).fecha;
  const diaInicio = inicio ? partesMadrid(Date.parse(inicio)).fecha : hoy;
  const dias = [];
  for (let n = 0; n < 7; n++) {
    const d = new Date(hoy + 'T12:00:00Z');
    d.setUTCDate(d.getUTCDate() - n);
    const fecha = d.toISOString().slice(0, 10);
    if (fecha < diaInicio && n > 0) break;
    dias.push(fecha);
  }
  if (!dias.includes(diaInicio)) dias.push(diaInicio);

  const pulsoDe = async (maquina) => {
    const ps = env.CONSUMOS_KV || env.RECORTE_KV || store;
    if (!maquina) return null;
    const indice = array(await kv(ps, KEY_PREFIX + '_maquinas', []));
    const clave = indice.find((m) => normal(m) === normal(maquina));
    return clave ? kv(ps, KEY_PREFIX + clave, null) : null;
  };

  const [publico, privado, presenciaD, listaPr, bitacoras] = await Promise.all([
    leer(INBOX_PUBLICO + '?' + new URLSearchParams({ persona: personaConsulta })),
    llave ? leer(BOT_INBOX + '/' + id, { authorization: 'Bearer ' + llave }) : Promise.resolve(null),
    leer('https://bot.yokup.com/api/presence'),
    gh('/repos/' + REPO + '/pulls?state=all&sort=updated&direction=desc&per_page=100'),
    Promise.all(dias.map((d) => kv(kvCal(env) || store, keyBitacora(d), []))).then((x) => x.flat()),
  ]);

  const items = (d) => array(d && (d.items || d.encargos));
  let pub = items(publico).find((x) => Number(x.id) === id) || null;
  const detail = privado && privado.item && Number(privado.item.id || id) === id ? privado.item : null;
  if (!pub && !detail) {
    const general = await leer(INBOX_PUBLICO);
    pub = items(general).find((x) => Number(x.id) === id) || null;
  }
  // El estado público leído ahora prevalece si coincide con una lectura privada anterior.
  const item = { ...(pub || {}), ...(detail || {}) };
  if (pub && pub.status) item.status = pub.status;
  const vivo = !!(pub || detail);
  const estado = String(item.status || item.estado || dev.estado || '').toLowerCase();
  const agente = agenteNombre(item.target_persona || item.persona || dev.agente || dev.personaAgente || '');
  const maquina = maquinaNombre(item.target_machine || item.maquina || dev.equipo || '');
  const pulso = await pulsoDe(maquina);
  const borde = new RegExp('(?:^|[^0-9])' + id + '(?:[^0-9]|$)');

  const delAgente = array(presenciaD && presenciaD.presence)
    .filter((p) => p && normal(p.persona) === normal(agente) && isoDesarrollo(p.updated))
    .map((p) => ({
      tipo: 'presencia', maquina: maquinaNombre(p.machine), hora: isoDesarrollo(p.updated),
      texto: [p.task, p.focus].filter((x) => typeof x === 'string' && x.trim()).join(' · '),
    }))
    .sort((a, b) => Date.parse(b.hora) - Date.parse(a.hora));
  const misma = delAgente.find((p) => normal(p.maquina) === normal(maquina));
  const ultimaAgente = misma || delAgente[0] || null;
  const tareaActual = delAgente.find((p) => borde.test(p.texto) && ahora - Date.parse(p.hora) <= 15 * 60 * 1000) || null;

  let ultimaMaquina = null, actividadPulse = null;
  if (pulso) {
    const t = isoDesarrollo(pulso.ts || pulso.recibido || pulso.actualizado);
    if (t) ultimaMaquina = { tipo: 'pulso de la máquina', maquina: maquinaNombre(pulso.maquina || maquina), hora: t };
    for (const a of array(pulso.agentes)) {
      const h = a && normal(a.agente) === normal(agente) ? isoDesarrollo(a.ultimoEvento) : '';
      if (h && (!actividadPulse || Date.parse(h) > Date.parse(actividadPulse.hora))) actividadPulse = { tipo: 'actividad', maquina: maquinaNombre(pulso.maquina || maquina), hora: h };
    }
  }

  const bit = bitacoras.filter((b) => {
    if (!b || typeof b !== 'object') return false;
    if (Number(b.encargo) === id || Number(b.ref) === id) return true;
    if (new RegExp('(?:^|-)encargo-' + id + '(?:-|$)').test(String(b.id || ''))) return true;
    if (new RegExp('encargo[ _-]*#?[ ]*' + id + '(?:[^0-9]|$)', 'i').test([b.titulo, b.resumen, b.ref].filter(Boolean).join(' '))) return true;
    return false;
  });

  const actividades = [];
  const vistos = new Set();
  const anotar = (hora, contenido, fuente) => {
    const t = limpio(contenido, 700);
    if (!t) return;
    const h = isoDesarrollo(hora);
    const k = h + '|' + t;
    if (vistos.has(k)) return;
    vistos.add(k);
    actividades.push({ hora: h, texto: t, fuente: limpio(fuente, 80) });
  };

  anotar(isoDesarrollo(item.ts) || inicio, 'Encargo creado', 'Encargo');
  if (isoDesarrollo(item.ack_at)) anotar(item.ack_at, 'El DeepAgent acusó recibo del encargo', 'Encargo');
  if (isoDesarrollo(item.in_progress_at)) anotar(item.in_progress_at, 'El DeepAgent empezó a trabajar', 'Encargo');

  const notas = [];
  for (const k of ['respuesta', 'nota', 'note', 'reply', 'result', 'resultado']) {
    const v = texto(item[k]).trim();
    if (v && !notas.includes(v)) notas.push(v);
  }
  // El aviso automático del sistema al final de la respuesta no es actividad del agente.
  const informe = notas.length ? notas[0].replace(/\n+ESTADO:\s*done\s*·\s*Para marcar el encargo como hecho[\s\S]*$/i, '').trim() : '';
  const horaNota = isoDesarrollo(item.updated_at) || isoDesarrollo(item.done_at) || isoDesarrollo(item.in_progress_at) || isoDesarrollo(item.ack_at);
  if (informe) {
    const primera = informe.split(/\n+/).map((x) => x.trim()).filter(Boolean)[0] || informe;
    anotar(horaNota, primera.replace(/^-\s+/, ''), 'Respuesta del DeepAgent');
  } else if (isoDesarrollo(item.done_at) && estado) {
    anotar(item.done_at, 'Encargo: ' + (ESTADO_ES[estado] || estado), 'Encargo');
  }
  for (const k of ['logs', 'historial', 'history', 'events', 'eventos']) {
    for (const e of array(item[k]).concat(array(detail && privado[k])).slice(-20)) {
      if (!e || typeof e !== 'object') continue;
      const h = e.ts || e.hora || e.created_at || e.time || e.timestamp;
      const c = e.texto || e.text || e.message || e.mensaje || e.nota || e.note || e.titulo || e.title || e.status || e.estado;
      if (typeof c === 'string') anotar(h, c, 'Encargo');
    }
  }
  const evidencias = array(item.evidencias).length ? array(item.evidencias) : array(detail && privado.evidencias);
  for (const e of evidencias) {
    if (e && typeof e === 'object') anotar(e.captured_at, 'Evidencia' + (e.titulo ? ': ' + e.titulo : ''), 'Evidencia');
  }
  for (const b of bit) anotar(b.actualizado || b.ts, b.resumen || b.titulo, 'Bitácora');

  const prs = new Map();
  const agregarPr = (pr, datos = {}) => {
    if (!pr) return;
    const previo = prs.get(pr.url) || { ...pr, titulo: '', estado: '', hora: '' };
    prs.set(pr.url, { ...previo, ...datos });
  };
  const desdeGithub = (pr, repo) => {
    const p = prUrl(pr && pr.html_url) || (pr && pr.number ? prUrl('https://github.com/' + repo + '/pull/' + pr.number) : null);
    if (p) agregarPr(p, {
      titulo: limpio(pr.title || '', 220),
      estado: pr.merged_at || pr.merged ? 'fusionada' : pr.state === 'closed' ? 'cerrada' : pr.draft ? 'borrador' : pr.state === 'open' ? 'abierta' : '',
      hora: isoDesarrollo(pr.created_at),
    });
  };
  const tituloIdea = new RegExp('#' + pieza + '(?:[^0-9]|$)');
  const cuerpoEncargo = new RegExp('encargo[ _-]*#?[ ]*' + id + '(?:[^0-9]|$)', 'i');
  for (const pr of array(listaPr)) {
    const rama = String(pr.head && pr.head.ref || '');
    if (borde.test(rama) || tituloIdea.test(String(pr.title || '')) || cuerpoEncargo.test(String(pr.body || ''))) desdeGithub(pr, REPO);
  }
  const fuentesPr = [
    ...notas,
    ...bit.map((b) => JSON.stringify([b.resumen || '', b.enlaces || []])),
    ...[item.pr_url, item.url, item.pr].map((v) => typeof v === 'string' ? v : (v && typeof v === 'object' ? texto(v.url || v.html_url) : '')),
    ...array(item.prs).map((v) => typeof v === 'string' ? v : texto(v && (v.url || v.html_url))),
  ];
  for (const fuente of fuentesPr) {
    for (const u of String(fuente || '').match(/https:\/\/github\.com\/csilvasantin\/[A-Za-z0-9_.-]+\/pull\/\d+/gi) || []) agregarPr(prUrl(u));
  }
  for (const b of bit) if (Number(b.pr) > 0) agregarPr(prUrl('https://github.com/' + REPO + '/pull/' + Number(b.pr)));

  await Promise.all([...prs.values()].filter((p) => !p.estado).slice(0, 4).map(async (p) => {
    const d = await gh('/repos/' + p.repo + '/pulls/' + p.numero);
    if (d && Number(d.number) === p.numero) desdeGithub(d, p.repo);
  }));
  for (const p of prs.values()) if (p.hora) anotar(p.hora, 'PR #' + p.numero + ' creada: ' + p.titulo, p.repo === REPO ? 'Win95' : p.repo.split('/')[1]);

  let demo = demoDeIdea({ ...idea, pieza });
  if (!demo) for (const i of todasLasIdeas(ideas)) if (Number(i.pieza) === pieza && demoDeIdea(i)) demo = demoDeIdea(i);
  let demoTitulo = demo ? String(idea.titulo || '') : '';
  if (!demo) {
    const d = DEMOS.find((x) => new RegExp('(?:^|-)' + pieza + '$').test(String(x.id || '')));
    if (d && typeof d.url === 'string' && d.url.startsWith('/') && !d.url.startsWith('//')) { demo = d.url; demoTitulo = String(d.label || ''); }
  }
  const demoPublicada = demo ? { url: demo, titulo: limpio(demoTitulo, 200) } : null;
  const falta = calcularFalta({ item, idea, estado, demo: demoPublicada, limpio: (x) => limpio(x, 240) });
  const prDemo = array(listaPr).find((pr) => prs.has('https://github.com/' + REPO + '/pull/' + Number(pr.number)) && pr.state === 'open' && /Documentos\s*[›>]\s*Demos|\/demos\//i.test(String(pr.body || '')));

  actividades.sort((a, b) => (Date.parse(b.hora) || 0) - (Date.parse(a.hora) || 0));
  const avisos = [];
  if (!vivo) avisos.push('No se ha podido leer el encargo en vivo; se muestra el estado guardado.');
  else if (!detail) avisos.push('El detalle privado del encargo no está disponible.');
  if (!presenciaD) avisos.push('La presencia de la flota no está disponible.');
  if (!Array.isArray(listaPr)) avisos.push('No se ha podido consultar la lista de PR de GitHub.');

  const senal = (x) => x ? {
    tipo: x.tipo, maquina: limpio(x.maquina, 80), hora: x.hora,
    reciente: ahora - Date.parse(x.hora) <= 15 * 60 * 1000,
  } : null;

  return respuesta({
    ok: true,
    pieza,
    titulo: limpio(idea.titulo || '', 200),
    actualizado: new Date(ahora).toISOString(),
    agente: limpio(agente, 80),
    maquina: limpio(maquina, 80),
    encargo: { numero: id, etiqueta: limpio(item.etiqueta || dev.etiqueta || ('#' + id), 80), estado: limpio(estado, 60), estadoTexto: limpio(ESTADO_ES[estado] || estado || (estado === 'published' || estado === 'publicado' ? 'publicado' : 'sin dato'), 80) },
    inicio: inicio || isoDesarrollo(item.ts),
    fin: encargoTerminado(estado) || demoPublicada ? (isoDesarrollo(guardado.fin) || isoDesarrollo(dev.fin) || (encargoTerminado(estado) ? isoDesarrollo(item.done_at) : '')) : '',
    presencia: senal(ultimaAgente || actividadPulse),
    actividad: actividadPulse ? senal(actividadPulse) : null,
    pulso: senal(ultimaMaquina),
    tareaActual: tareaActual ? limpio(tareaActual.texto, 400) : '',
    falta,
    demo: demoPublicada,
    demoEnPr: !demoPublicada && prDemo ? Number(prDemo.number) : null,
    prs: [...prs.values()].slice(0, 8).map(({ hora, ...p }) => p),
    siguientes: bit.filter((b) => b.siguientePaso && !b.pasoHecho).slice(0, 3).map((b) => limpio(b.siguientePaso, 300)),
    informe: informe ? limpio(informe, 2500) : '',
    actividades: actividades.slice(0, 12),
    avisos,
  });
}
