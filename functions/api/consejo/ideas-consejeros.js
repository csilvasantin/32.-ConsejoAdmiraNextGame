/**
 * /api/consejo/ideas-consejeros — «Ideas de los consejeros» (Carlos, 30-dic-2026 08:43, pt1421u).
 *   GET                          → { ok, superusuario, consejeros:[ { id, persona, mesa, idea, desarrollo } ] }  (sesión)
 *   GET ?pdf=<pieza>             → el PDF del plan guardado en KV por la rutina nocturna (sesión)
 *   POST { op:"desarrollar", pieza, confirmar:true }  → crea el encargo de implementación (solo superusuario, mismo origen)
 *   POST { op:"registrar", idea:{…}, pdfBase64? }     → la rutina nocturna registra la idea de su consejero (solo superusuario, mismo origen)
 * Todo detrás de la puerta de admira.live; respuestas no-store y noindex.
 */
import { sincronizarTiempos, tiempoConTexto } from '../../_ideas-desarrollo-tiempos.mjs';
import { PDF_IDEAIA } from '../../../win95-presentaciones-lib.mjs';
import { diaDeIdea } from '../../../win95-presentaciones-fecha.mjs';
import {
  leerEdiciones, guardarEdiciones, aplicarEdiciones, ideaCompleta, contenidoEditable,
  planGuardado, prepararEdicion, enColaEdicion, nombreEditor, MAQUINAS_EDICION,
} from '../../../ideas-edicion-lib.mjs';
import { extraerPlanPdf } from '../../../ideas-plan-pdf.mjs';
import { CATALOGO_DEMOS } from '../../_demos-catalogo.mjs';
import { origenIdea } from '../../../ideas-origen-lib.mjs';
import { ideasParaDiario, todasIdeasParaDiario, demosParaDiario } from '../../../win95-filtro-ideas-demos-lib.mjs';
import { fechaValida } from '../../../win95-calendario-lib.mjs';
import { ideasDelDia } from "../../../demo-consejo-lib.mjs";
import { json, sesion, mismoOrigen } from "../../_lanzadera.js";
import { verificar, leerCookie } from "../../_puerta.js";
import { emailGoogle } from "../../../chat-hilo-lib.mjs";
import { leerSuperusers } from "../win95/protector-hashtags.js";
import { crearEncargo } from "../../_win95-contador.js";
import { destinoManual } from "../../../win95-arquitecto-lib.mjs";
import { INBOX_PUBLICO } from "../../../consejo-comunicaciones-lib.mjs";
import {
  KV_IDEAS, KV_DESARROLLO, SEMILLA, combinarIdeas, consejeroPorNombre, validarIdea, normalizarDocIdeas, registrarIdea,
  ultimasPorConsejero, normalizarDesarrollo, estadoTarjeta, textoDesarrollar,
  ideasDelDiaCalendario, sinDescartadas, ideaPorPieza, demoDeIdea, KV_REGENERAR, WEBHOOK_REGENERAR, todasLasIdeas,
} from "../../../ideas-consejeros-lib.mjs";

const kvDe = (env) => (env && (env.RECORTE_KV || env.CHAT_KV || env.CONSUMOS_KV)) || null;
const inicial = (pieza) => SEMILLA.some((i) => Number(i.pieza) === Number(pieza));
const PDF_KV = (pieza) => 'ideas-consejeros:pdf:' + pieza;
const LOCK_KV = (pieza) => 'ideas-consejeros:lock:' + pieza;
const memoria = { ideas: null, desarrollo: null, pdf: new Map(), lock: new Map() };

const NOINDEX = { 'x-robots-tag': 'noindex, nofollow, noarchive' };
const resp = (datos, status = 200) => { const r = json(datos, status); r.headers.set('x-robots-tag', NOINDEX['x-robots-tag']); return r; };

async function emailDe(request, env, f, s) {
  if (s && s.email) return String(s.email).toLowerCase();
  try {
    const d = await verificar(env && env.PUERTA_FIRMA, leerCookie(request));
    if (d && d.t === 'persona' && String(d.s || '').includes('@')) return String(d.s).toLowerCase();
  } catch (_) {}
  try { return String((await emailGoogle(request, env, f)) || '').toLowerCase(); } catch (_) { return ''; }
}

async function esSuperusuario(request, env, f, s) {
  if (!s || !s.ok || !['persona', 'google'].includes(s.tipo)) return false;
  const email = await emailDe(request, env, f, s);
  if (!email) return false;
  const lista = await leerSuperusers(env, f).catch(() => []);
  return lista.includes(email);
}

async function leerJson(store, key, mem) {
  if (!store) return mem;
  return store.get(key).catch(() => null);
}

async function cargar(env) {
  const store = kvDe(env);
  const [rawIdeas, ediciones, rawDesarrollo] = await Promise.all([
    leerJson(store, KV_IDEAS, memoria.ideas),
    leerEdiciones(store).catch(() => null),
    leerJson(store, KV_DESARROLLO, memoria.desarrollo),
  ]);
  const base = normalizarDocIdeas(rawIdeas);
  const ideas = ediciones ? aplicarEdiciones(base, ediciones) : base;
  const desarrollo = normalizarDesarrollo(rawDesarrollo);
  return { store, ideas, base, ediciones, desarrollo };
}

async function estadosEncargos(f, desarrollos) {
  const personas = [...new Set(desarrollos.map((d) => d.personaAgente).filter(Boolean))];
  const mapa = new Map();
  await Promise.all(personas.map(async (p) => {
    try {
      const r = await f(INBOX_PUBLICO + '?' + new URLSearchParams({ persona: p }), { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(6000) });
      if (!r.ok) return;
      const d = await r.json();
      for (const it of (d && (d.items || d.encargos)) || []) mapa.set(Number(it.id), String(it.status || ''));
    } catch (_) {}
  }));
  return mapa;
}

// Presentaciones de Win95: descubre automáticamente los PDF guardados en KV, sin copiarlos al repositorio.
async function listarPresentacionesGuardadas(env) {
  const store = kvDe(env);
  const guardados = new Set();
  if (store) {
    let cursor;
    do {
      const pagina = await store.list({ prefix: 'ideas-consejeros:pdf:', limit: 1000, ...(cursor ? { cursor } : {}) });
      for (const k of pagina.keys || []) {
        const m = /^ideas-consejeros:pdf:([1-9]\d*)$/.exec(k.name || '');
        if (m) guardados.add(Number(m[1]));
      }
      cursor = pagina.list_complete === false ? pagina.cursor : undefined;
      if (pagina.list_complete === false && !cursor) throw new Error('listado incompleto');
    } while (cursor);
  } else {
    for (const n of memoria.pdf.keys()) guardados.add(Number(n));
  }
  if (!guardados.size) return [];
  const ideas = normalizarDocIdeas(store ? await store.get(KV_IDEAS) : memoria.ideas);
  const desarrollo = normalizarDesarrollo(store ? await store.get(KV_DESARROLLO) : memoria.desarrollo);
  const descartadas = new Set(Object.keys(desarrollo.descartes || {}).map(Number));
  const existentes = new Set(PDF_IDEAIA.map((p) => p.id));
  const privadas = new Set();
  const porPieza = new Map();
  for (const i of ideas.ideas) {
    const n = Number(i.pieza);
    if (!Number.isSafeInteger(n) || n <= 0) continue;
    const fuente = String(i.fuente || i.ideaSource || '').toLowerCase();
    if (i.emailPrivado || i.emailMeta || /^(email|correo|e-mail|email-captura)$/.test(fuente)) privadas.add(n);
    porPieza.set(n, i);
  }
  const resultado = [];
  for (const [n, i] of porPieza) {
    const id = 'ideaia' + n;
    if (!guardados.has(n) || existentes.has(id) || privadas.has(n) || descartadas.has(n)) continue;
    const c = consejeroPorNombre(i.consejero);
    const titulo = String(i.titulo || '').trim().slice(0, 140);
    if (!c || !titulo) continue;
    resultado.push({ id, pieza: n, label: '#ideaIA ' + n + ' · ' + c.corto + ' · ' + titulo, ico: 'txt', pdf: '/api/consejo/ideas-consejeros?pdf=' + n,
      dia: diaDeIdea(i), creado: String(i.hora || i.registrada || '') });
  }
  resultado.sort((a, b) => b.pieza - a.pieza);
  return resultado.map(({ pieza, ...p }) => p);
}

async function planDePdf(env, store, pieza, idea, request) {
  try {
    let bytes = null;
    const b64 = store ? await store.get(PDF_KV(pieza)) : memoria.pdf.get(pieza);
    if (b64) bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    else if (idea.pdf && idea.pdf.startsWith('/windows95/presentaciones/ideaia/') && !idea.pdf.includes('..') && env && env.ASSETS) {
      const r = await env.ASSETS.fetch(new Request(new URL(idea.pdf, request.url), { headers: request.headers }));
      if (r.ok) bytes = new Uint8Array(await r.arrayBuffer());
    }
    return bytes ? await extraerPlanPdf(bytes) : [];
  } catch (_) {
    return [];
  }
}

async function datosEdicion(env, store, base, ediciones, pieza, request) {
  const actual = ideaCompleta(base, pieza);
  if (!actual) return null;
  const registro = ediciones.porPieza[String(pieza)] || null;
  if (registro) {
    return { base: actual, registro, contenido: registro.contenido, planFuente: 'edicion' };
  }
  let plan = planGuardado(actual);
  let planFuente = plan ? 'idea' : 'pdf';
  if (!plan) plan = await planDePdf(env, store, pieza, actual, request);
  if (!plan.length && planFuente === 'pdf') planFuente = 'ninguno';
  return { base: actual, registro: null, contenido: contenidoEditable(actual, plan), planFuente };
}

function historialVisible(registro) {
  return registro ? registro.historial.map((h) => ({
    revision: h.revision, quien: nombreEditor(h.quien), cuando: h.cuando,
    campos: h.cambios.map((c) => c.campo),
  })) : [];
}

export async function onRequestGet({ request, env, fetchImpl }) {
  const f = fetchImpl || fetch;
  const s = await sesion(request, env, f, { escritura: false });
  if (!s.ok) return resp({ ok: false, error: 'sesion' }, s.status || 401);
  const url = new URL(request.url);
  if (url.searchParams.get('presentaciones') === '1') {
    try {
      const e = env || {};
      const presentaciones = await listarPresentacionesGuardadas(e);
      const store = kvDe(e);
      const guardadas = normalizarDocIdeas(store ? await store.get(KV_IDEAS) : memoria.ideas);
      const ideas = new Map();
      for (const i of [...SEMILLA, ...guardadas.ideas]) ideas.set('ideaia' + Number(i.pieza), i);
      const fechas = {};
      for (const p of PDF_IDEAIA) {
        const i = ideas.get(p.id);
        const dia = diaDeIdea(i);
        if (dia) fechas[p.id] = { dia, creado: String(i.hora || i.registrada || '') };
      }
      const r = resp({ ok: true, presentaciones, fechas });
      r.headers.set('cache-control', 'private, no-store');
      return r;
    } catch (_) {
      return resp({ ok: false, error: 'presentaciones no disponibles' }, 503);
    }
  }
  const cargado = await cargar(env);
  const { store, ideas, base, ediciones } = cargado;
  let desarrollo = cargado.desarrollo;
  if (!ediciones) return resp({ ok: false, error: 'no se han podido leer los cambios guardados de las ideas' }, 503);
  if (url.searchParams.get('editar') != null) {
    if (!(await esSuperusuario(request, env, f, s))) return resp({ ok: false, error: 'solo un superusuario puede editar ideas' }, 403);
    const n = Number(url.searchParams.get('editar'));
    if (!Number.isInteger(n) || n <= 0) return resp({ ok: false, error: 'pieza' }, 400);
    const d = await datosEdicion(env, store, base, ediciones, n, request);
    if (!d) return resp({ ok: false, error: 'no encuentro esa idea' }, 404);
    const dev = desarrollo.porPieza[String(n)];
    return resp({
      ok: true, pieza: n, consejero: d.base.consejero,
      revision: d.registro ? d.registro.revision : 0,
      contenido: d.contenido, planFuente: d.planFuente,
      original: d.registro ? contenidoEditable(d.registro.original) : d.contenido,
      historial: historialVisible(d.registro),
      maquinas: MAQUINAS_EDICION,
      pdf: d.base.pdf || '/api/consejo/ideas-consejeros?pdf=' + n,
      encargo: dev && dev.encargo ? (dev.etiqueta || '#' + dev.encargo) : '',
      descartada: !!(desarrollo.descartes || {})[String(n)],
    });
  }
  let estadosVivos = null;
  const sincronizar = async () => {
    if (!estadosVivos) {
      const r = await sincronizarTiempos({ store, env, ideas, desarrollo, f });
      desarrollo = r.desarrollo;
      estadosVivos = r.estados;
    }
  };
  const tiempoDe = (n) => tiempoConTexto(desarrollo.tiemposIdea && desarrollo.tiemposIdea[String(n)]);

  // Diario del día: filtros «Ideas» y «Demos» (Carlos, 30-dic-2026 13:09).
  const filtroDiario = url.searchParams.get('filtro');
  if (filtroDiario === 'ideas') {
    const diaPedido = url.searchParams.get('dia');
    if (diaPedido === 'todas' || fechaValida(diaPedido)) await sincronizar();
    if (url.searchParams.get('dia') === 'todas') return resp({ ok: true, dia: 'todas', ideas: todasIdeasParaDiario(ideas, desarrollo) });
    const dia = fechaValida(url.searchParams.get('dia'));
    if (!dia) return resp({ ok: false, error: 'dia debe ser AAAA-MM-DD' }, 400);
    return resp({ ok: true, dia, ideas: ideasParaDiario(ideas, desarrollo, dia) });
  }
  if (filtroDiario === 'demos') {
    return resp({ ok: true, demos: demosParaDiario(CATALOGO_DEMOS, ideas, desarrollo) });
  }
  const piezaPdf = url.searchParams.get('pdf');
  if (piezaPdf) {
    const n = Number(piezaPdf);
    if (!Number.isInteger(n) || n <= 0) return resp({ ok: false, error: 'pieza' }, 400);
    let b64 = store ? await store.get(PDF_KV(n)).catch(() => null) : null;
    if (!b64 && memoria.pdf.has(n)) b64 = memoria.pdf.get(n);
    if (!b64) {
      const todas = [...SEMILLA, ...ideas.ideas];
      const i = todas.find((x) => Number(x.pieza) === n && x.pdf);
      if (i && env.ASSETS) return env.ASSETS.fetch(new Request(url.origin + i.pdf, { headers: request.headers }));
      return resp({ ok: false, error: 'sin PDF' }, 404);
    }
    const bin = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    return new Response(bin, { status: 200, headers: { 'content-type': 'application/pdf', 'cache-control': 'private, no-store', 'x-robots-tag': 'noindex, nofollow, noarchive', 'content-disposition': 'inline; filename="ideaia-' + n + '.pdf"' } });
  }
  // Explicación de una idea concreta (Carlos, 30-dic-2026 12:28): demo Consejo en modo una sola idea.
  if (url.searchParams.get('demo') === 'pieza') {
    const n = Number(url.searchParams.get('pieza'));
    const c = Number.isInteger(n) && n > 0 ? ideaPorPieza(ideas, n) : null;
    if (!c) return resp({ ok: false, error: 'no encuentro esa idea' }, 404);
    await sincronizar();
    const dev = desarrollo.porPieza[String(n)];
    const desc = (desarrollo.descartes || {})[String(n)] || null;
    const superusuario = await esSuperusuario(request, env, f, s);
    const delDia = ideasDelDiaCalendario(todasLasIdeas(ideas), desarrollo, c.idea.dia).filter((i) => i.estado !== 'descartada' || Number(i.pieza) === n).map((i) => Number(i.pieza));
    const pos = delDia.indexOf(n);
    return resp({ ok: true, superusuario, dia: c.idea.dia, titulo: 'Idea #' + n + ' · ' + c.persona, total: 1, consejeros: [c],
      navegacion: { posicion: pos + 1, total: delDia.length, anterior: pos > 0 ? delDia[pos - 1] : 0, siguiente: pos >= 0 && pos < delDia.length - 1 ? delDia[pos + 1] : 0 },
      desarrollo: dev && dev.encargo ? { encargo: dev.encargo, etiqueta: dev.etiqueta || ('#' + dev.encargo), estado: estadoTarjeta(dev.estadoVisible ?? dev.estado), agente: dev.agente || '', tiempoDesarrollo: tiempoDe(n) } : null,
      tiempoDesarrollo: desc ? null : tiempoDe(n),
      demo: demoDeIdea(combinarIdeas(ideas).filter((i) => Number(i.pieza) === n).pop() || {}),
      descartada: desc ? { cuando: desc.cuando || '', motivo: desc.motivo || '', sustituta: desc.sustituta || 0 } : null });
  }
  // Demo Consejo: solo lectura y solo el turno de la última noche.
  if (url.searchParams.get('demo') === 'dia') {
    // Una idea descartada sale de la demo; su sustituta (sustituye=<pieza>, mismo día) ocupa su sitio.
    const descartadas = new Set(Object.keys(desarrollo.descartes || {}).map(Number));
    const listaDia = ultimasPorConsejero(ideas).map((c) => {
      if (!c.idea || !descartadas.has(Number(c.idea.pieza))) return c;
      const sust = todasLasIdeas(ideas).filter((i) => Number(i.sustituye) === Number(c.idea.pieza) && !descartadas.has(Number(i.pieza))).sort((a, b) => Date.parse(b.hora) - Date.parse(a.hora))[0];
      return sust ? ideaPorPieza(ideas, sust.pieza) : { ...c, idea: null };
    }).filter((c) => c && c.idea);
    const hoy = ideasDelDia(listaDia, Date.now());
    const consejeros = hoy.consejeros.map((c) => {
      const { primerEncargo, ...idea } = c.idea;
      return { id: c.id, persona: c.persona, corto: c.corto, mesa: c.mesa, idea };
    });
    await sincronizar();
    for (const c of consejeros) c.tiempoDesarrollo = tiempoDe(c.idea.pieza);
    return resp({ ok: true, superusuario: await esSuperusuario(request, env, f, s), dia: hoy.dia, titulo: hoy.titulo, total: consejeros.length, consejeros });
  }
  const lista = ultimasPorConsejero(ideas);
  await sincronizar();
  const estados = estadosVivos;
  const pdfsKv = new Set();
  for (const c of lista) {
    if (!c.idea) continue;
    const d = desarrollo.porPieza[String(c.idea.pieza)];
    if (d && d.encargo) {
      const st = estados.has(Number(d.encargo)) ? estados.get(Number(d.encargo)) : d.estado;
      c.desarrollo = { encargo: d.encargo, etiqueta: d.etiqueta || ('#' + d.encargo), estado: estadoTarjeta(st), agente: d.agente || '', cuando: d.cuando || '', tiempoDesarrollo: tiempoDe(c.idea.pieza) };
    } else c.desarrollo = null;
    c.tiempoDesarrollo = tiempoDe(c.idea.pieza);
    if (!c.idea.pdf && store) {
      const hay = await store.get(PDF_KV(c.idea.pieza), { type: 'stream' }).catch(() => null);
      if (hay) c.idea.pdf = '/api/consejo/ideas-consejeros?pdf=' + c.idea.pieza;
    } else if (!c.idea.pdf && memoria.pdf.has(c.idea.pieza)) c.idea.pdf = '/api/consejo/ideas-consejeros?pdf=' + c.idea.pieza;
    if (c.idea.pdf && store && !c.idea.pdf.startsWith('/api/')) {
      // si la rutina subió un PDF más nuevo a KV, ese manda
      const hay = await store.get(PDF_KV(c.idea.pieza), { type: 'stream' }).catch(() => null);
      if (hay) c.idea.pdf = '/api/consejo/ideas-consejeros?pdf=' + c.idea.pieza;
    }
  }
  const superusuario = await esSuperusuario(request, env, f, s);
  // Estado de desarrollo de todas las piezas (también ideas de días anteriores, p. ej. del Calendario).
  const desarrollos = {};
  for (const [pz, d] of Object.entries(desarrollo.porPieza || {})) {
    if (!d || !d.encargo) continue;
    const st = estados.has(Number(d.encargo)) ? estados.get(Number(d.encargo)) : d.estado;
    desarrollos[pz] = { encargo: d.encargo, etiqueta: d.etiqueta || ('#' + d.encargo), estado: estadoTarjeta(st), agente: d.agente || '', tiempoDesarrollo: tiempoDe(pz) };
  }
  return resp({ ok: true, superusuario, persistencia: store ? 'kv' : 'memoria', consejeros: lista, desarrollos });
}

export async function onRequestPost({ request, env, fetchImpl }) {
  const f = fetchImpl || fetch;
  if (!mismoOrigen(request)) {
    const anonima = await sesion(request, env, f, { escritura: true });
    if (!anonima.ok && (anonima.status || 401) === 401) return resp({ ok: false, error: anonima.error || 'sesion' }, 401);
    return resp({ ok: false, error: 'origen' }, 403);
  }
  const s = await sesion(request, env, f, { escritura: true });
  if (!s.ok) return resp({ ok: false, error: s.error || 'sesion' }, s.status || 401);
  if (!(await esSuperusuario(request, env, f, s))) return resp({ ok: false, error: 'solo un superusuario puede hacer esto' }, 403);
  const crudo = await request.text();
  if (crudo.length > 7_000_000) return resp({ ok: false, error: 'cuerpo demasiado grande' }, 413);
  let body;
  try { body = JSON.parse(crudo || '{}'); } catch (_) { return resp({ ok: false, error: 'json inválido' }, 400); }
  const op = String((body && body.op) || '');
  const { store, ideas, base, ediciones, desarrollo } = await cargar(env);

  if (op === 'editar') {
    if (body.confirmar !== true) return resp({ ok: false, error: 'falta la confirmación' }, 400);
    const pieza = Number(body.pieza);
    if (!Number.isInteger(pieza) || pieza <= 0) return resp({ ok: false, error: 'pieza' }, 400);
    if (crudo.length > 150_000) return resp({ ok: false, error: 'cuerpo demasiado grande' }, 413);
    const quien = await emailDe(request, env, f, s);
    if (!quien) return resp({ ok: false, error: 'sesion' }, 401);
    try {
      return await enColaEdicion(async () => {
        const fresco = await cargar(env);
        if (!fresco.ediciones) return resp({ ok: false, error: 'no se han podido leer los cambios guardados de las ideas' }, 503);
        // No guardar cambios si la lectura de la idea original ha fallado.
        if (store) {
          const raw = await store.get(KV_IDEAS);
          const rawDev = await store.get(KV_DESARROLLO);
          const devDoc = normalizarDesarrollo(rawDev);
          fresco.desarrollo = devDoc;
          if (raw == null && fresco.base.ideas.length) return resp({ ok: false, error: 'no se ha podido leer la idea' }, 503);
        }
        const d = await datosEdicion(env, store, fresco.base, fresco.ediciones, pieza, request);
        if (!d) return resp({ ok: false, error: 'no encuentro esa idea' }, 404);
        const revision = d.registro ? d.registro.revision : 0;
        if (body.revision !== revision) return resp({ ok: false, error: 'la idea ha cambiado mientras la editabas; cancela y vuelve a abrir Editar' }, 409);
        const dev = fresco.desarrollo.porPieza[String(pieza)];
        if (dev && dev.estado === 'creando' && Date.now() - Date.parse(dev.cuando || 0) < 120000) {
          return resp({ ok: false, error: 'se está creando el encargo de esta idea; espera un momento' }, 409);
        }
        const r = prepararEdicion(d.base, d.contenido, body.cambios);
        if (!r.ok) return resp({ ok: false, error: r.error }, 400);
        if (!r.diferencias.length) {
          return resp({ ok: true, sinCambios: true, pieza, revision });
        }
        const cuando = new Date().toISOString();
        const original = d.registro ? d.registro.original : { ...JSON.parse(JSON.stringify(d.base)), plan: JSON.parse(JSON.stringify(d.contenido.plan)) };
        const registro = {
          original,
          contenido: r.contenido,
          revision: revision + 1,
          historial: [
            ...(d.registro ? d.registro.historial : []),
            { revision: revision + 1, quien, cuando, cambios: r.diferencias },
          ],
        };
        fresco.ediciones.porPieza[String(pieza)] = registro;
        // Límite de Cloudflare KV: 25 MiB por valor. No borramos historial para hacer sitio.
        if (JSON.stringify(fresco.ediciones).length > 20_000_000) return resp({ ok: false, error: 'el historial de ediciones está lleno' }, 507);
        await guardarEdiciones(store, fresco.ediciones);
        const nueva = ideaPorPieza(aplicarEdiciones(fresco.base, fresco.ediciones), pieza);
        return resp({ ok: true, pieza, revision: registro.revision, idea: nueva ? nueva.idea : null,
          historial: historialVisible(registro), persistencia: store ? 'kv' : 'memoria' });
      });
    } catch (_) {
      return resp({ ok: false, error: 'no se ha podido guardar la edición' }, 503);
    }
  }

  if (!ediciones && op === 'desarrollar') return resp({ ok: false, error: 'no se han podido leer los cambios guardados de las ideas' }, 503);

  if (op === 'registrar') {
    const v = validarIdea(body.idea);
    if (!v.ok) return resp({ ok: false, error: v.error }, 400);
    let pdfB64 = typeof body.pdfBase64 === 'string' ? body.pdfBase64.replace(/\s+/g, '') : '';
    if (pdfB64) {
      if (!/^[A-Za-z0-9+/=]+$/.test(pdfB64) || pdfB64.length > 6_500_000) return resp({ ok: false, error: 'pdfBase64 inválido' }, 400);
      if (!pdfB64.startsWith('JVBERi0')) return resp({ ok: false, error: 'el adjunto no es un PDF' }, 400);
      v.idea.pdf = '/api/consejo/ideas-consejeros?pdf=' + v.idea.pieza;
    }
    const sust = Number(body.sustituye || (body.idea && body.idea.sustituye) || 0);
    if (sust) {
      const d0 = (desarrollo.descartes || {})[String(sust)];
      if (!d0) return resp({ ok: false, error: 'sustituye: esa idea no está descartada' }, 409);
      if (d0.consejero && d0.consejero !== v.idea.consejero) return resp({ ok: false, error: 'sustituye: la idea nueva debe ser del mismo consejero' }, 409);
      if (d0.dia && d0.dia !== v.idea.dia) return resp({ ok: false, error: 'sustituye: la idea nueva debe ser del mismo día' }, 409);
      v.idea.sustituye = sust;
    }
    // Hora real del primer registro en el servidor; se conserva si la misma idea se vuelve a registrar.
    const anterior = (base.ideas || []).find((x) => Number(x.pieza) === Number(v.idea.pieza));
    if (anterior && !v.idea.origen) {
      const previo = origenIdea(anterior);
      if (previo) v.idea.origen = previo;
      if (!v.idea.fuente && anterior.fuente) v.idea.fuente = anterior.fuente;
      if (anterior.emailPrivado) v.idea.emailPrivado = true;
    }
    if (anterior) {
      if (anterior.registrada) v.idea.registrada = anterior.registrada;
      if (anterior.demo) v.idea.demo = anterior.demo;
      if (anterior.demoCreada) v.idea.demoCreada = anterior.demoCreada;
    } else if (!(inicial(v.idea.pieza))) {
      v.idea.registrada = new Date().toISOString();
    }
    if (body.idea && body.idea.demo) {
      const demoNueva = demoDeIdea({ demo: body.idea.demo });
      if (demoNueva) {
        v.idea.demo = demoNueva;
        if (!anterior || anterior.demo !== demoNueva) {
          const ruta = demoNueva.split(/[?#]/)[0];
          const cat = CATALOGO_DEMOS.archivos && CATALOGO_DEMOS.archivos[ruta];
          v.idea.demoCreada = (cat && cat.creada) || new Date().toISOString();
        }
      }
    }
    const nuevo = registrarIdea(base, v.idea);
    if (sust) {
      desarrollo.descartes[String(sust)] = { ...desarrollo.descartes[String(sust)], sustituta: v.idea.pieza, sustituidaCuando: new Date().toISOString() };
      if (store) await store.put(KV_DESARROLLO, JSON.stringify(desarrollo)); else memoria.desarrollo = JSON.stringify(desarrollo);
    }
    if (store) {
      if (pdfB64) await store.put(PDF_KV(v.idea.pieza), pdfB64);
      await store.put(KV_IDEAS, JSON.stringify(nuevo));
    } else {
      if (pdfB64) memoria.pdf.set(v.idea.pieza, pdfB64);
      memoria.ideas = JSON.stringify(nuevo);
    }
    return resp({ ok: true, pieza: v.idea.pieza, consejero: v.idea.consejero, pdf: v.idea.pdf || '', persistencia: store ? 'kv' : 'memoria' });
  }

  if (op === 'desarrollar') {
    if (body.confirmar !== true) return resp({ ok: false, error: 'falta la confirmación' }, 400);
    const pieza = Number(body.pieza);
    const lista = ultimasPorConsejero(ideas);
    let c = lista.find((x) => x.idea && x.idea.pieza === pieza);
    if (!c) {
      // Doble clic sobre una idea del calendario: puede ser de un día anterior.
      const todas = combinarIdeas(ideas).filter((i) => Number(i.pieza) === pieza);
      if (todas.length) { const i = todas[todas.length - 1]; const base = lista.find((x) => x.persona === i.consejero) || {}; c = { ...base, persona: i.consejero || base.persona, idea: i }; }
    }
    if (!c) return resp({ ok: false, error: 'no encuentro esa idea' }, 404);
    const ya = desarrollo.porPieza[String(pieza)];
    if (ya && ya.encargo) {
      const r = await sincronizarTiempos({ store, env, ideas, desarrollo, f });
      return resp({ ok: true, duplicado: true, pieza, desarrollo: { encargo: ya.encargo, etiqueta: ya.etiqueta, estado: estadoTarjeta(r.estados.has(Number(ya.encargo)) ? r.estados.get(Number(ya.encargo)) : ya.estado), agente: ya.agente, tiempoDesarrollo: tiempoConTexto(r.desarrollo.tiemposIdea[String(pieza)]) } });
    }
    if (ya && ya.estado === 'creando' && Date.now() - Date.parse(ya.cuando || 0) < 120000) return resp({ ok: false, error: 'ya se está creando este encargo' }, 409);
    // idea completa (con el texto del primer encargo), de la semilla o del KV
    let completa = [...SEMILLA, ...ideas.ideas].filter((i) => Number(i.pieza) === pieza).sort((a, b) => Date.parse(b.hora) - Date.parse(a.hora))[0];
    if (ediciones.porPieza[String(pieza)]) completa = ideaCompleta(ideas, pieza);
    const pe = completa && completa.primerEncargo;
    if (!pe) return resp({ ok: false, error: 'la idea no tiene primer encargo propuesto' }, 409);
    const equipo = pe.equipo || ({ trinity: 'admiranext01', neo: 'admiranext02', morfeo: 'admiranext05', oraculo: 'admiranext04' }[pe.agente]);
    const destino = destinoManual({ agente: pe.agente, equipo, modo: pe.entrega || 'cli', abrir: true });
    if (!destino) return resp({ ok: false, error: 'destino del primer encargo no válido' }, 409);
    destino.manual = true;
    const llave = String((env && env.ADMIRA_TELEGRAM_PANEL_KEY) || '').trim();
    if (!llave) return resp({ ok: false, error: 'entrega cerrada: falta la llave del panel en el proyecto' }, 503);
    const marcaCreando = { estado: 'creando', cuando: new Date().toISOString() };
    desarrollo.porPieza[String(pieza)] = marcaCreando;
    if (store) await store.put(KV_DESARROLLO, JSON.stringify(desarrollo)); else memoria.desarrollo = JSON.stringify(desarrollo);
    const consejero = consejeroPorNombre(c.persona);
    const accion = textoDesarrollar(consejero, completa, body.origen === 'doble-clic' ? 'doble clic sobre la idea' : '');
    const r = await crearEncargo({ f, llavePanel: llave, destino, accion, autor: 'Carlos · Ideas de los consejeros', ahora: Date.now(), origen: 'Origen: #ideaIA · Stock #' + pieza, asunto: '#ideaIA #' + pieza + ' · ' + completa.titulo });
    if (!r.ok) {
      delete desarrollo.porPieza[String(pieza)];
      if (store) await store.put(KV_DESARROLLO, JSON.stringify(desarrollo)); else memoria.desarrollo = JSON.stringify(desarrollo);
      return resp({ ok: false, error: r.error, ...(r.sinConfirmar ? { entrega: 'sin_confirmar' } : {}) }, 502);
    }
    const creadoEn = new Date().toISOString();
    const reg = { encargo: r.id, etiqueta: r.etiqueta, estado: 'pending', agente: destino.nombre, equipo: destino.equipo, personaAgente: destino.persona, consejero: c.persona, cuando: creadoEn, inicio: creadoEn };
    desarrollo.porPieza[String(pieza)] = reg;
    if (store) await store.put(KV_DESARROLLO, JSON.stringify(desarrollo)); else memoria.desarrollo = JSON.stringify(desarrollo);
    return resp({ ok: true, pieza, desarrollo: { encargo: r.id, etiqueta: r.etiqueta, estado: 'encargado', agente: destino.nombre, equipo: destino.equipo, tiempoDesarrollo: tiempoConTexto({ estado: 'en desarrollo', inicio: reg.inicio, fin: '' }) } });
  }

  if (op === 'descartar') {
    if (body.confirmar !== true) return resp({ ok: false, error: 'falta la confirmación' }, 400);
    const pieza = Number(body.pieza);
    const c = Number.isInteger(pieza) && pieza > 0 ? ideaPorPieza(ideas, pieza) : null;
    if (!c) return resp({ ok: false, error: 'no encuentro esa idea' }, 404);
    if (!desarrollo.descartes) desarrollo.descartes = {};
    const ya = desarrollo.descartes[String(pieza)];
    if (ya) return resp({ ok: true, duplicado: true, pieza, descarte: ya });
    const dev = desarrollo.porPieza[String(pieza)];
    const ideaRaw = [...SEMILLA, ...ideas.ideas].filter((i) => Number(i.pieza) === pieza).pop() || {};
    if ((dev && dev.encargo) || demoDeIdea(ideaRaw)) return resp({ ok: false, error: 'no se puede descartar una idea que ya está en desarrollo o tiene demo' }, 409);
    const motivo = String(body.motivo || '').replace(/\s+/g, ' ').trim().slice(0, 200);
    const reg = { cuando: new Date().toISOString(), motivo, consejero: c.persona, dia: c.idea.dia, titulo: c.idea.titulo, sustituta: 0, aviso: 'pendiente' };
    desarrollo.descartes[String(pieza)] = reg;
    if (store) await store.put(KV_DESARROLLO, JSON.stringify(desarrollo)); else memoria.desarrollo = JSON.stringify(desarrollo);
    const evento = { evento: 'idea-descartada', pieza, consejero: c.persona, dia: c.idea.dia, titulo: c.idea.titulo, motivo };
    const secreto = String((env && env.ROUTINE_WEBHOOK_REGENERAR) || '').trim();
    let aviso = 'pendiente';
    if (secreto) {
      try {
        const r = await f(WEBHOOK_REGENERAR, { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + secreto }, body: JSON.stringify(evento), signal: AbortSignal.timeout(10000) });
        aviso = r.ok ? 'enviado' : 'pendiente';
      } catch (_) { aviso = 'pendiente'; }
    }
    if (aviso !== 'enviado') {
      let cola = [];
      try { cola = JSON.parse((store ? await store.get(KV_REGENERAR) : memoria.regenerar) || '[]'); } catch (_) { cola = []; }
      if (!Array.isArray(cola)) cola = [];
      if (!cola.some((x) => Number(x.pieza) === pieza)) cola.push({ ...evento, cuando: reg.cuando });
      if (store) await store.put(KV_REGENERAR, JSON.stringify(cola)); else memoria.regenerar = JSON.stringify(cola);
    }
    reg.aviso = aviso;
    desarrollo.descartes[String(pieza)] = reg;
    if (store) await store.put(KV_DESARROLLO, JSON.stringify(desarrollo)); else memoria.desarrollo = JSON.stringify(desarrollo);
    return resp({ ok: true, pieza, descarte: reg });
  }

  return resp({ ok: false, error: 'op: desarrollar | registrar | descartar' }, 400);
}
