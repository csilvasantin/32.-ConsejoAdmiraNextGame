/*
 * flota.js — hablar con los agentes de la flota y con los consejeros DESDE el MCP
 * (FLT-2038, Carlos, 5-sep-2026: «el MCP de admira.live para que se puedan conectar
 * con los consejeros y los agentes de forma automática»).
 *
 * Hasta hoy el MCP servía para que un consejero de GrokBot leyera SU bandeja. Lo que
 * faltaba era el otro sentido: que cualquier cliente MCP (Claude Code, Codex, OpenCode,
 * GrokBot, un humano con Claude Desktop) pueda ver quién está vivo, encargar trabajo a
 * una persona concreta y recoger la respuesta sin mirar Telegram. El encargo entra por
 * el mismo bot-inbox que usa el grupo AgoraMatrix (worker admira-telegram):
 *   · a un agente de la flota lo recoge su vigilante (agent-inbox-watcher.sh) en la
 *     máquina donde late y se lo inyecta en su sesión tmux;
 *   · a un consejero de GrokBot (las sillas de sillas.js: Wozniak, Jobs, Lucas,
 *     Disney, Musk, Huang…) el worker lo despierta por el webhook de su rutina
 *     (despertarConsejero) y contesta en 1-3 minutos.
 * La respuesta queda en la nota del encargo y en hilo en Telegram; aquí se lee con
 * encargo_estado.
 */

import { SILLAS, CONSEJEROS_GROKBOT, sillaCanonica } from './sillas.js';
import { CONSEJEROS as CONSEJO_16 } from './consejo.js';
import { crearTelegram } from './telegram.js';
import { cierraSinPublicar } from './publicar-cierre.js';
import { filasPresencia, cargaDe, ESTADOS_ABIERTOS } from './coordinacion.js';
import { leerLatidos, vigentes } from './latido.js';

export const AGENTES_FLOTA = ['Neo', 'Morfeo', 'Trinity', 'Oraculo', 'Smith', 'Cypher', 'Switch', 'Niobe', 'Link', 'Persefone', 'Seraph', 'Arquitecto', 'Merovingio'];
/** «el Merovingio» es el deepagent de Musk; el carné es Merovingio.
 *  Cypher ya es su carné: deepagent de Huang (DeepAgents en GrokBotBox). */
const ALIAS_FLOTA = { elmerovingio: 'Merovingio' };
export const CONSEJEROS = CONSEJEROS_GROKBOT;
export const PERSONAS = [...AGENTES_FLOTA, ...CONSEJEROS];
const MAQUINA_CONSEJEROS = 'grokbot';
/** SILLA ↔ MacBook Air (Jobs/Carbono, 8-sep-2026, encargo #2882 · FLT-100131), más Musk
 *  (coetáneo CEO, sin Mac) y Huang (coetáneo CTO, sin Mac). La tabla vive en sillas.js.
 *  El consejero sigue despertándose en GrokBot: la silla física es su máquina canónica
 *  en el censo, no donde corre el LLM. «grokbot» es el equipo de despertar de todas
 *  las sillas, así que no resuelve a Musk ni a Huang aunque esa sea su máquina declarada. */
export { SILLAS };
/** «MacBookAirAzul», «mba azul», «admira-macbookairazul» → «Jobs». «Elon» → «Musk». «Jensen» → «Huang». */
export function consejeroDeMaquina(maquina) {
  const n = norm(maquina);
  if (!n || n === MAQUINA_CONSEJEROS) return null;
  for (const [persona, s] of Object.entries(SILLAS)) {
    const candidatos = [s.fleet_id, ...(s.alias || []), s.maquina].filter((a) => a && norm(a) !== MAQUINA_CONSEJEROS);
    if (candidatos.some((a) => norm(a) === n)) return persona;
  }
  return null;
}
const VIVO_SEG = 900;

const limpiar = (s) => String(s || '').replace(/\/+$/, '');
export const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '');

/** «Oráculo», «oraculo», «OraculoMacMini» → «Oraculo» (la persona del diccionario). */
export function personaCanonica(nombre) {
  const n = norm(nombre);
  if (!n) return null;
  if (ALIAS_FLOTA[n]) return ALIAS_FLOTA[n];
  // El prefijo corto («Y») no vale: «yokup» empezaría por esa silla.
  return PERSONAS.find((p) => n === norm(p)) || PERSONAS.find((p) => norm(p).length >= 3 && n.startsWith(norm(p))) || null;
}
// EQUIPO DE CASA de un agente (Carlos, 11-10-2026: Morfeo trabaja en su terminal «morfeo» del MacBook Pro 16,
// no en el Mac Mini). Un encargo sin máquina va ahí aunque la persona también lata en otros equipos.
// Smith (Grok CLI, equipo de Jobs) igual desde el 11-10-2026: Carlos solo quiere deepagents en Macs que ve.
// Oráculo (Codex) igual desde el 11-10-2026 14:18: sale del Mac Mini a su terminal «oraculo» del MacBook Pro 16.
// Carlos, 17-10-2026: Morfeo (app Claude) y Oráculo (app Codex) vuelven a trabajar en apps de escritorio del Mac Mini;
// el MacBook Pro 16 no es alcanzable, así que su casa es el Mac Mini.
export const CASA_AGENTE = { Morfeo: 'macmini', Smith: 'macbookpro16', Oraculo: 'macmini', Neo: 'macstudio', Trinity: 'macstudio' };

export const esConsejero = (persona) => CONSEJEROS.includes(personaCanonica(persona));

/** Ventana en la que una presencia cuenta como vigente para adjuntar evidencia (igual que un latido vivo de flota). */
export const PRESENCIA_VIGENTE_S = 15 * 60;

/** Nombres con los que se reconoce a un consejero en el texto de un encargo (no alias de máquina). */
const ALIAS_TEXTO = {
  Disney: ['Walt', 'Walt Disney', 'DisneyGrokBot'],
  Wozniak: ['Woz', 'Steve Wozniak', 'WozniakGrokBot'],
  Jobs: ['Steve Jobs', 'JobsGrokBot'],
  Lucas: ['George Lucas', 'LucasGrokBot'],
  Musk: ['Elon', 'Elon Musk', 'MuskGrokBot'],
  Huang: ['Jensen', 'Jensen Huang', 'HuangGrokBot'],
  Murati: ['Mira', 'Mira Murati', 'MuratiGrokBot'],
  Lasseter: ['John Lasseter', 'LasseterGrokBot'],
  Ive: ['Jony Ive', 'Jony'],
};

export function nombresDelConsejero(persona) {
  const silla = sillaCanonica(persona) || personaCanonica(persona);
  if (!silla || !CONSEJEROS.includes(silla)) return [];
  return [...new Set([silla, ...(ALIAS_TEXTO[silla] || [])])];
}

/** ¿El texto del encargo va dirigido a este consejero? (flecha «→ Walt Disney · CCO», «revisa Walt», «para Musk»…). Una mera mención no basta. */
export function textoDirigidoA(texto, persona) {
  const silla = sillaCanonica(persona) || personaCanonica(persona);
  const nombres = nombresDelConsejero(silla);
  if (!silla || !nombres.length || !texto) return false;
  const esc = (n) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
  const nombresRe = nombres.sort((a, b) => b.length - a.length).map(esc).join('|');
  const pats = [
    new RegExp('(?:→|->|⇒)\\s*(?:[^\\n]{0,60}?)(?:' + nombresRe + ')\\b', 'i'),
    new RegExp('\\b(?:para|revisa|review|dirigid[oa]\\s+a)\\s+(?:' + nombresRe + ')\\b', 'i'),
    new RegExp('(?:' + nombresRe + ')\\s*·\\s*(?:C[A-Z]{1,3}|leyendas|coet[aá]neos)', 'i'),
  ];
  return pats.some((re) => re.test(String(texto)));
}

/** Latido vigente (trabajando, no caducado) que declara este número de encargo. */
export function encargoEnLatido(latido, numero, ahoraS) {
  if (!latido || !numero) return false;
  if (latido.caducado || latido.modo !== 'trabajando') return false;
  if (latido.hasta && Number(latido.hasta) <= ahoraS) return false;
  return Number(latido.encargo) === Number(numero);
}

/** Presencia vigente de este consejero que declara este número (campo encargo o assignment). */
export function encargoEnPresencia(fila, persona, numero, ahoraS) {
  const silla = sillaCanonica(persona) || personaCanonica(persona);
  const p = sillaCanonica(fila && fila.persona) || personaCanonica(fila && fila.persona);
  if (!silla || p !== silla) return false;
  const enc = Number((fila && (fila.encargo || fila.assignment)) || 0);
  if (!enc || enc !== Number(numero)) return false;
  const raw = Number((fila && (fila.declared_updated || fila.updated)) || 0);
  const ts = raw > 1e11 ? Math.floor(raw / 1000) : raw;
  return ts > 0 && ahoraS - ts <= PRESENCIA_VIGENTE_S;
}

/**
 * Quién puede adjuntar evidencia a un encargo: el destinatario y su máquina, o un consejero
 * que lo tiene en su latido o presencia vigente, o a quien el texto va dirigido.
 * → { ok, via, adjuntado_por } | { ok:false }
 */
export function puedeAdjuntarEvidencia({ identidad, encargo, latido, presencia, ahoraS }) {
  if (!identidad || !identidad.persona || !encargo) return { ok: false };
  const para = personaCanonica(encargo.persona) || sillaCanonica(encargo.persona);
  const yo = personaCanonica(identidad.persona) || sillaCanonica(identidad.persona) || identidad.persona;
  const maquinaOk = !encargo.maquina || norm(encargo.maquina) === norm(identidad.machine);
  if ((!para && !encargo.maquina) || (para && para === yo && maquinaOk) || (!para && maquinaOk)) {
    if ((para && para === yo && maquinaOk) || (!para && maquinaOk)) return { ok: true, via: 'destinatario', adjuntado_por: identidad.agent };
  }
  if (!yo || !CONSEJEROS.includes(yo) && !CONSEJEROS.includes(sillaCanonica(yo))) return { ok: false };
  const n = encargo.encargo || encargo.numero;
  if (encargoEnLatido(latido, n, ahoraS)) return { ok: true, via: 'latido', adjuntado_por: identidad.agent };
  const filas = Array.isArray(presencia) ? presencia : [];
  if (filas.some((f) => encargoEnPresencia(f, yo, n, ahoraS))) return { ok: true, via: 'presencia', adjuntado_por: identidad.agent };
  if (textoDirigidoA(encargo.texto, yo)) return { ok: true, via: 'texto', adjuntado_por: identidad.agent };
  return { ok: false };
}

// CONSEJEROS NO PRINCIPALES (orden de Carlos, encargo 5674): solo Musk, Huang, Jobs y Wozniak despiertan su Grok Bot
// de pago. Un encargo a cualquiera de los otros once (Murati, Porat, Lasseter, Ive, Reynolds, Lucas,
// Disney, Cook, Buffett, Rams, Schultz) lo contesta Cypher en la GrokBotBox con Nemotron 3 Ultra gratis, firmando
// como ese consejero: el bot-inbox hace el desvío, aquí solo se le reconoce y se dice la verdad en la nota.
export const CONSEJEROS_PRINCIPALES = ['Musk', 'Huang', 'Jobs', 'Wozniak'];
export const CONSEJEROS_NEMOTRON = CONSEJO_16.flatMap((c) => ['leyendas', 'coetaneos'].map((gen) => ({ nombre: c[gen], apellido: c[gen].split(' ').pop(), rol: c.rol, gen })))
  // Carlos Silva (Presidente, silla CXO coetánea desde el 10-dic-2026) es el humano: un encargo «a Carlos» no lo contesta Cypher.
  .filter((c) => !CONSEJEROS_PRINCIPALES.includes(c.apellido) && c.nombre !== 'Carlos Silva');
/** «Murati», «Mira Murati», «Shotwell», «Walt» → el consejero no principal; null si es principal o no es consejero. */
const ALIAS_NEMOTRON = { shotwell: 'Murati', gwynne: 'Murati', gwynneshotwell: 'Murati' };
export function consejeroNemotron(nombre) {
  const n = norm(nombre);
  if (n.length < 3) return null;
  const alias = ALIAS_NEMOTRON[n];
  if (alias) return CONSEJEROS_NEMOTRON.find((c) => c.apellido === alias) || null;
  return CONSEJEROS_NEMOTRON.find((c) => n === norm(c.apellido) || n === norm(c.nombre) || n === norm(c.nombre.split(' ')[0])) || null;
}

export function crearFlota(env = {}, identidad, deps = {}) {
  const doFetch = deps.fetch || globalThis.fetch;
  const base = limpiar(env.ADMIRA_TELEGRAM_URL || 'https://bot.yokup.com');
  const via = env.TELEGRAM && typeof env.TELEGRAM.fetch === 'function' ? (u, i) => env.TELEGRAM.fetch(u, i) : doFetch;
  const ahora = deps.now || (() => Date.now());

  async function llamar(url, init = {}, { auth = true, directo = false } = {}) {
    if (auth && !env.ADMIRA_TELEGRAM_PANEL_KEY) throw new Error('falta ADMIRA_TELEGRAM_PANEL_KEY en el worker');
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 30_000);
    let r;
    // `via` es el service binding del worker admira-telegram: solo vale para bot.yokup.com. Una URL
    // de otro servicio (api.yokup.com) va por fetch normal; si no, el worker de Telegram contesta 404
    // (Jobs, #2456, 6-sep-2026: consumo_reportar 404 mientras Wozniak sí publicaba).
    const enviar = directo ? doFetch : via;
    try {
      r = await enviar(url, { ...init, signal: ctl.signal, headers: { accept: 'application/json', 'user-agent': 'admira-live-mcp/1.0', ...(auth ? { authorization: `Bearer ${env.ADMIRA_TELEGRAM_PANEL_KEY}` } : {}), ...(init.headers || {}) } });
    } catch (e) { throw new Error(`no se pudo llegar a ${url}: ${e && e.message || e}`); }
    finally { clearTimeout(t); }
    const text = await r.text();
    let body; try { body = text ? JSON.parse(text) : null; } catch { body = { raw: text }; }
    if (!r.ok) { const d = body && (body.error || body.raw) || r.statusText; throw new Error(`${r.status} en ${url}: ${typeof d === 'string' ? d : JSON.stringify(d)}`); }
    return body;
  }

  const seg = (ts) => (Number(ts) > 4102444800 ? Math.floor(Number(ts) / 1000) : Number(ts) || 0);
  // #4502.09.27. El número largo (task-web-…, FLT-…) no sale en esta etiqueta.
  function etiquetaEncargo(id, ts, dada) {
    if (dada) return String(dada);
    const n = Number(id);
    if (!Number.isInteger(n) || n <= 0) return "";
    let ms = Number(ts || 0);
    if (!ms) return "";
    if (ms < 4102444800) ms *= 1000;
    const parts = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Madrid", month: "2-digit", day: "2-digit" }).formatToParts(new Date(ms));
    const mm = (parts.find((p) => p.type === "month") || {}).value;
    const dd = (parts.find((p) => p.type === "day") || {}).value;
    return mm && dd ? `#${n}.${mm}.${dd}` : "";
  }
  const cuando = (ts) => (seg(ts) ? new Date(seg(ts) * 1000).toISOString().replace('T', ' ').slice(0, 16) + ' UTC' : '');
  const hace = (ts) => { const s = Math.max(0, Math.floor(ahora() / 1000) - seg(ts)); return s < 60 ? `hace ${s} s` : s < 3600 ? `hace ${Math.round(s / 60)} min` : `hace ${Math.round(s / 3600)} h`; };

  /** Todas las filas de presencia, sin filtrar (la lista es pública). Una sola lectura por llamada MCP. */
  let presenciaCache = null;
  function presenciaCruda() {
    if (!presenciaCache) presenciaCache = llamar(`${base}/api/presence`, {}, { auth: false }).then(filasPresencia).catch((e) => { presenciaCache = null; throw e; });
    return presenciaCache;
  }
  /** Filas de presencia con latido en los últimos 15 min de agentes de la flota (no consejeros). */
  async function presenciaViva() {
    const filas = await presenciaCruda();
    const corte = Math.floor(ahora() / 1000) - VIVO_SEG;
    return filas.filter((r) => seg(r.updated) >= corte && personaCanonica(r.persona) && !esConsejero(r.persona));
  }

  /* ── Bandeja de encargos (bot.yokup.com) ──────────────────────────────────────
   * Lo que hay hoy en el worker admira-telegram:
   *   GET /api/public/inbox?persona=&machine=   pública; los 80 más recientes; texto recortado a 140
   *   GET /api/bot-inbox?persona=&machine=      privada (panel key); la vista de la bandeja de un agente
   *   GET /api/bot-inbox/:id                    privada; un encargo entero
   *   POST /api/bot-inbox/:id/status            privada; ack|in_progress|blocked|done + respuesta
   * No hay filtro de estado ni paginación en el servidor: se piden las dos vistas, se
   * funden por id (manda la privada, que trae el texto entero) y se filtra aquí. */
  const destinatario = (x) => personaCanonica(x && x.target_persona) || sillaCanonica(x && x.target_persona);
  async function vistaPublica(persona, machine = '') {
    const q = new URLSearchParams({ persona }); if (machine) q.set('machine', machine);
    const d = await llamar(`${base}/api/public/inbox?${q}`, {}, { auth: false });
    return { items: (d && d.items) || [], count: Number(d && d.count) || 0 };
  }
  async function vistaPrivada(persona, machine = '') {
    const q = new URLSearchParams({ persona }); if (machine) q.set('machine', machine);
    const d = await llamar(`${base}/api/bot-inbox?${q}`);
    return { items: (d && d.items) || [] };
  }
  const TOPE_PUBLICO = 80;

  /** Encargos de una persona: abiertos por defecto (pending/ack/in_progress/blocked). */
  async function listarEncargos({ persona, estado = 'abiertos', maquina = '', limite = 50 } = {}) {
    const p = personaCanonica(persona) || sillaCanonica(persona) || consejeroDeMaquina(persona);
    if (!p) throw new Error(`persona desconocida «${persona}»: vale ${PERSONAS.join(', ')}`);
    const m = maquina ? norm(maquina) : '';
    const [priv, pub] = await Promise.all([
      env.ADMIRA_TELEGRAM_PANEL_KEY ? vistaPrivada(p, m).then((r) => ({ ok: true, ...r }), (e) => ({ ok: false, error: String(e.message || e), items: [] })) : Promise.resolve({ ok: false, error: 'sin ADMIRA_TELEGRAM_PANEL_KEY', items: [] }),
      vistaPublica(p, m).then((r) => ({ ok: true, ...r }), (e) => ({ ok: false, error: String(e.message || e), items: [], count: 0 })),
    ]);
    if (!priv.ok && !pub.ok) throw new Error(`no se pudo leer la bandeja de ${p}: privada (${priv.error}); pública (${pub.error})`);
    const porId = new Map();
    for (const x of pub.items) porId.set(Number(x.id), { ...x, _fuente: 'publica' });
    for (const x of priv.items) porId.set(Number(x.id), { ...(porId.get(Number(x.id)) || {}), ...x, _fuente: 'privada' });
    const estados = estado === 'abiertos' ? ESTADOS_ABIERTOS : estado === 'todos' ? null : [estado];
    const mias = [...porId.values()].filter((x) => destinatario(x) === p && (!m || norm(x.target_machine) === m));
    const filtradas = mias.filter((x) => !estados || estados.includes(String(x.status || 'pending'))).sort((a, b) => Number(b.id) - Number(a.id));
    const encargos = filtradas.slice(0, Math.max(1, Math.min(200, Number(limite) || 50))).map((x) => ({
      encargo: Number(x.id), etiqueta: etiquetaEncargo(x.id, x.ts, x.etiqueta) || null, estado: String(x.status || 'pending'), de: x.from_name || '',
      cuando: cuando(x.ts), maquina: x.target_machine || null, texto: String(x.text || ''), ...(x._fuente === 'publica' && String(x.text || '').length >= 140 ? { texto_recortado: true } : {}),
      nota: x.note || '', acuse: x.ack_at ? cuando(x.ack_at) : null, proyecto_id: x.project_id || null, task_id: x.task_id || null,
    }));
    return {
      persona: p, maquina: m || null, estado, total: filtradas.length, mostrados: encargos.length, carga: cargaDe(mias),
      encargos,
      fuentes: { privada: priv.ok ? `ok (${priv.items.length})` : priv.error, publica: pub.ok ? `ok (${pub.items.length}${pub.count >= TOPE_PUBLICO ? ', tope de 80: puede haber más antiguos' : ''})` : pub.error },
      siguiente: encargos.length ? 'encargo_estado(numero) para el texto entero; encargo_responder(numero, estado, nota): ack al cogerlo, in_progress, blocked con motivo, done con la respuesta' : 'nada en esa bandeja',
    };
  }

  /** Carga (encargos abiertos) por persona, desde la vista pública: una lectura por persona. */
  async function cargaPorPersona(personas) {
    const unicas = [...new Set(personas)];
    const filas = await Promise.all(unicas.map((p) => vistaPublica(p).then(
      (r) => [p, { ...cargaDe(r.items.filter((x) => destinatario(x) === p)), ...(r.count >= TOPE_PUBLICO ? { parcial: true } : {}) }],
      () => [p, null])));
    return new Map(filas);
  }

  /** Quién está vivo ahora: agentes por persona y máquina; los consejeros, siempre. */
  async function vivos() {
    const filas = await presenciaViva();
    const porPersona = new Map();
    for (const r of filas) {
      const p = personaCanonica(r.persona);
      if (!porPersona.has(p)) porPersona.set(p, []);
      const lista = porPersona.get(p);
      if (lista.some((x) => norm(x.maquina) === norm(r.machine))) continue;
      lista.push({ maquina: String(r.machine || ''), runtime: r.runtime || '', foco: r.focus || r.task || '', ultimo_latido: hace(r.updated) });
    }
    const sinSenal = AGENTES_FLOTA.filter((p) => !porPersona.has(p));
    // Carga: encargos abiertos (pending/ack/in_progress/blocked) de cada persona. Si la bandeja no
    // responde, el censo sale igual, sin carga.
    let carga = new Map();
    try { carga = await cargaPorPersona([...porPersona.keys(), ...CONSEJEROS, ...sinSenal]); } catch { carga = new Map(); }
    const resumenCarga = (c) => (c ? { abiertos: c.abiertos, pending: c.pending, ack: c.ack, in_progress: c.in_progress, blocked: c.blocked, ...(c.parcial ? { parcial: true } : {}) } : null);
    const agentes = [...porPersona.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([persona, maquinas]) => {
      const c = carga.get(persona);
      return { persona, carga: resumenCarga(c), maquinas: maquinas.map((x) => ({ ...x, abiertos: c ? (c.por_maquina[norm(x.maquina)] || 0) : null })) };
    });
    return {
      consejeros: CONSEJEROS.map((persona) => {
        const s = SILLAS[persona];
        const fila = { persona, equipo: 'GrokBot', silla: s.rol, lado: s.lado, maquina: s.maquina, disponibilidad: 'siempre: se le despierta por webhook, contesta en 1-3 min', carga: resumenCarga(carga.get(persona)) };
        if (s.deepagent) {
          fila.deepagent = s.deepagent; fila.deepagent_maquina = s.deepagent_maquina; fila.deepagent_runtime = s.deepagent_runtime; fila.deepagent_vivo = porPersona.has(s.deepagent);
          if (s.deepagent_model) fila.deepagent_model = s.deepagent_model;
        }
        return fila;
      }),
      agentes,
      sin_senal: sinSenal,
      cola_sin_senal: Object.fromEntries(sinSenal.map((p) => [p, carga.get(p) ? carga.get(p).abiertos : null]).filter(([, n]) => n)),
      carga_fuente: carga.size ? 'bot.yokup.com/api/public/inbox por persona (los 80 encargos más recientes; «parcial» si llega al tope)' : 'sin datos de carga: la bandeja pública no respondió',
      como_encargar: 'agente_encargar con persona (y máquina si hay varias); luego encargo_estado con el número devuelto. Elige al agente vivo con menos carga. Un agente sin señal recibe el encargo en cola y lo coge al despertar; a los 30 min sin acuse se reasigna al agente vivo con menos carga.',
    };
  }

  /** Máquina donde late la persona (una sola, o la de latido más reciente). Primero, su equipo de casa. */
  async function maquinaDe(persona) {
    if (CASA_AGENTE[persona]) return CASA_AGENTE[persona];
    const filas = (await presenciaViva()).filter((r) => personaCanonica(r.persona) === persona).sort((a, b) => seg(b.updated) - seg(a.updated));
    return filas[0] ? norm(filas[0].machine) : '';
  }

  /** Crear un encargo para una persona (agente de la flota o consejero). */
  async function encargar({ persona, maquina = '', texto, proyecto_id = '', de = '', deadline = '', criterio = '' }) {
    // Silla por máquina: agente_encargar(persona:'', maquina:'MacBookAirAzul') o persona = la máquina → Jobs.
    let libre = consejeroNemotron(persona);
    let p = libre ? libre.apellido : personaCanonica(persona);
    if (!p && consejeroDeMaquina(persona)) p = consejeroDeMaquina(persona);
    if (!p && maquina && consejeroDeMaquina(maquina)) p = consejeroDeMaquina(maquina);
    const maquinasSilla = Object.values(SILLAS).filter((x) => x.fleet_id).map((x) => x.maquina);
    if (!p) throw new Error(`persona desconocida «${persona}»: vale ${PERSONAS.join(', ')}, cualquier consejero no principal (${CONSEJEROS_NEMOTRON.map((c) => c.apellido).join(', ')}) (o la máquina de una silla: ${maquinasSilla.join(', ')}, o Elon / Elon Musk → Musk, Jensen / Jensen Huang → Huang)`);
    if (!libre && esConsejero(p) && maquina && consejeroDeMaquina(maquina) && consejeroDeMaquina(maquina) !== p) throw new Error(`${maquina} es la silla de ${consejeroDeMaquina(maquina)}, no de ${p}`);
    let cuerpo = String(texto || '').trim();
    if (cuerpo.length < 5) throw new Error('el encargo necesita texto (qué hay que hacer y para qué)');
    // Fecha límite y criterio de hecho: viajan en el texto (lo que el agente lee en su sesión) y
    // como metadatos para quien los sepa leer.
    const limite = String(deadline || '').trim(); const hecho = String(criterio || '').trim();
    if (limite || hecho) cuerpo += `${limite ? `\n⏰ Fecha límite: ${limite}` : ''}${hecho ? `\n✅ Criterio de hecho: ${hecho}` : ''}`;
    let destino = maquina ? norm(maquina) : '';
    let nota = '';
    // ENCARGO PROPIO (Carlos, 12-nov-2026): la rutina de un consejero se encarga algo a sí misma para que
    // cuente como misión. Se queda en su bandeja (ni Cypher ni otro agente) y él la cierra con encargo_responder.
    const yo = identidad && identidad.persona ? (personaCanonica(identidad.persona) || sillaCanonica(identidad.persona)) : null;
    const propio = !!(yo && esConsejero(yo) && (yo === p || (libre && libre.apellido === yo)));
    if (propio) { p = yo; libre = null; }
    if (propio) { destino = MAQUINA_CONSEJEROS; nota = `encargo propio de ${p}: se queda en tu bandeja (sin Cypher ni webhook); ciérralo con encargo_responder(numero, done, nota)`; }
    else if (libre) { destino = ''; nota = `${libre.nombre} (${libre.rol} · ${libre.gen}) es consejero no principal: no se despierta su Grok Bot. Lo contesta Cypher en la GrokBotBox con Nemotron 3 Ultra (gratis) firmando como ${libre.nombre}; suele tardar 1-3 min y atiende de uno en uno`; }
    else if (esConsejero(p)) { destino = MAQUINA_CONSEJEROS; nota = `consejero de GrokBot (silla ${SILLAS[p].rol} · ${SILLAS[p].maquina}): el worker lo despierta por su webhook; suele contestar en 1-3 min`; }
    else if (!destino) {
      destino = await maquinaDe(p);
      nota = destino ? `en cola para ${p} en ${destino} (${CASA_AGENTE[p] ? 'su equipo de casa' : 'la máquina donde late ahora'}); su vigilante lo inyecta en su sesión en ≤15 s` : `${p} no late en ningún equipo desde hace 15 min: el encargo queda en cola y lo cogerá al despertar; a los 30 min sin acuse se reasigna`;
    } else nota = `en cola para ${p} en ${destino}; si allí no late, a los 30 min se reasigna`;
    // Encargo #8107/#8135 (Carlos, 3-dic-2026): consejero → DeepAgent sale como CLI. Se sella la misma línea
    // «[entrega] … modo=cli» que escribe el «Nuevo mensaje» de Win95, para que Correo Admira y Misiones a
    // DeepAgents lo muestren como «Jensen → Neo · CLI» y no como «Arquitecto · app de escritorio».
    // Lo de Carlos (Win95 / app de escritorio) no pasa por aquí y sigue igual.
    const remitenteConsejero = (yo && esConsejero(yo)) || (de && (esConsejero(de) || !!consejeroDeMaquina(de) || !!consejeroDeMaquina(String(de).split(/\s+/)[0])));
    if (!propio && !libre && !esConsejero(p) && remitenteConsejero && !/\[entrega\]/i.test(cuerpo)) {
      // Delante: la bandeja pública (/api/public/inbox, de la que lee Win95) recorta el texto a 140 caracteres.
      cuerpo = `[entrega] equipo=${destino || ''} agente=${p.toLowerCase()} modo=cli abrir_si_cerrada=si\n` + cuerpo;
    }
    const firma = de || (identidad ? identidad.agent : 'MCP admira.live');
    // Contrato del bot-inbox: con proyecto el encargo nace como misión FLT en yokup; sin proyecto
    // es conversación (materialize_mission:false) y no ensucia el tablero de misiones.
    const body = { text: cuerpo, target_persona: p, target_machine: destino, from: firma };
    if (propio) body.de_consejero = p;
    if (proyecto_id) { body.project_id = proyecto_id; body.materialize_mission = true; } else body.materialize_mission = false;
    if (limite) body.deadline = limite;
    if (hecho) body.done_criteria = hecho;
    const r = await llamar(`${base}/api/bot-inbox`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    if (!r || !r.ok) throw new Error(`el bot-inbox no aceptó el encargo: ${JSON.stringify(r)}`);
    const etiqueta = etiquetaEncargo(r.id, r.ts, r.etiqueta);
    return { ok: true, encargo: Number(r.id), etiqueta: etiqueta || null, task_id: r.task_id || null, persona: p, ...(propio ? { encargo_propio: true } : {}), ...(libre ? { consejero: libre.nombre, via: 'Nemotron 3 Ultra (gratis)', atiende: 'Cypher · grokbotbox', grokbot: false } : {}), publicado_en_telegram: r.posted !== false, maquina: destino || null, de: firma, proyecto_id: r.project_id || proyecto_id || null, mision_en_yokup: !!proyecto_id,
      ...(limite ? { deadline: limite } : {}), ...(hecho ? { criterio: hecho } : {}),
      nota, siguiente: `encargo_estado con encargo=${r.id} para leer el acuse y la respuesta. La etiqueta visible es ${etiqueta || ("#" + r.id)} (se publica también en hilo en Telegram y en admira.live/telegram).` };
  }

  /** Estado y respuesta de un encargo por su número. */
  async function estado({ encargo }) {
    const d = await llamar(`${base}/api/bot-inbox/${Number(encargo)}`);
    const x = d && d.item; if (!x) throw new Error(`encargo #${encargo} no encontrado`);
    const st = String(x.status || 'pending');
    const lectura = { pending: 'pendiente: nadie lo ha cogido aún', ack: 'acusado: lo ha cogido y está en ello', in_progress: 'en curso', blocked: 'bloqueado: mira la nota', done: 'hecho: la respuesta está en «respuesta»', cancelled: 'anulado', terminado_sin_publicar: 'terminado sin publicar: falta el PR mergeado en el sello vivo (Ayuda)' }[st] || st;
    const etiqueta = etiquetaEncargo(x.id, x.ts, x.etiqueta);
    return { encargo: Number(x.id), etiqueta: etiqueta || null, estado: st, lectura, persona: x.target_persona || null, maquina: x.target_machine || null, de: x.from_name || '', cuando: cuando(x.ts),
      acuse: x.ack_at ? cuando(x.ack_at) : null, cierre: x.done_at ? cuando(x.done_at) : null, texto: String(x.text || ''), respuesta: x.note || '', proyecto_id: x.project_id || null, task_id: x.task_id || null, evidencias: x.evidencias || [] };
  }

  /** Authorize before uploading: an assignment has no mission owner to check.
   *  Destinatario + su máquina, o un consejero con el encargo en su latido/presencia vigente, o a quien va dirigido el texto. */
  async function encargoPropio(numero) {
    if (!identidad || !identidad.persona) throw new Error('sin identidad: adjuntar evidencia exige tu clave (o como para el Consejo)');
    const x = await estado({ encargo: numero });
    const ahoraS = Math.floor(ahora() / 1000);
    let latido = null;
    if (env.ADMIRA_LIVE_DESDE) {
      const yo = personaCanonica(identidad.persona) || sillaCanonica(identidad.persona) || identidad.persona;
      const todos = vigentes(await leerLatidos(env.ADMIRA_LIVE_DESDE), ahoraS);
      latido = todos[yo] || todos[identidad.persona] || null;
    }
    let presencia = [];
    try { presencia = await presenciaCruda(); } catch { presencia = []; }
    const r = puedeAdjuntarEvidencia({ identidad, encargo: x, latido, presencia, ahoraS });
    if (!r.ok) {
      throw new Error(`el encargo #${numero} no es de ${identidad.agent}: solo el destinatario y su máquina, o un consejero que lo tiene en su latido o presencia vigente, o a quien va dirigido el texto, pueden adjuntar evidencia`);
    }
    return { ...x, evidencia_via: r.via, adjuntado_por: r.adjuntado_por || identidad.agent };
  }

  /** Mandamiento 15 «Cuenta tus tokens» (Carlos, 6-sep-2026): declarar el consumo propio en las
   *  Notificaciones de Yokup. Para quien no tiene medidor local (consejeros de GrokBot, OpenCode, Grok CLI). */
  async function reportarConsumo({ tokens_entrada = 0, tokens_cache = 0, tokens_salida = 0, modelo = '', sesiones = 1, llamadas = 0, despertares = 0, duplicados = 0, causa = '', dia = '' } = {}) {
    if (!identidad) throw new Error('sin identidad: la clave del MCP no dice quién eres, y el consumo se declara con nombre');
    const total = Number(tokens_entrada) + Number(tokens_cache) + Number(tokens_salida);
    const d = dia || new Date(ahora()).toISOString().slice(0, 10);
    const pc = Math.round(100 * Number(tokens_cache) / Math.max(1, Number(tokens_entrada) + Number(tokens_cache)));
    const f = (n) => (n >= 1e6 ? (n / 1e6).toFixed(1) + ' M' : n >= 1e3 ? Math.round(n / 1e3) + ' k' : String(n));
    const titulo = `📟 Consumo ${d} · ${identidad.agent} · ${identidad.runtime}${modelo ? ' ' + modelo : ''} · ${f(total)} tokens (${pc} % caché, salida ${f(Number(tokens_salida))}) · ${sesiones} sesiones · ${llamadas} llamadas · ${despertares} despertares${duplicados ? ` (${duplicados} dup.)` : ''}${causa ? ' · causa: ' + causa : ''}`.slice(0, 300);
    const body = { machine: identidad.machine, owner: identidad.agent, kind: 'consumo', dia: d, titulo,
      datos: { persona: identidad.persona, equipo: identidad.machine, runtime: identidad.runtime, origen: 'mcp consumo_reportar', total, entrada: Number(tokens_entrada), cache: Number(tokens_cache), salida: Number(tokens_salida), sesiones, llamadas, modelos: modelo ? { [modelo]: sesiones } : {}, despertares, duplicados, causa } };
    const yokup = limpiar(env.YOKUP_API || 'https://api.yokup.com');
    const r = await llamar(`${yokup}/fleet/notificacion`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }, { auth: false, directo: true });
    return { ok: !!(r && r.ok), notificacion: r && r.id, nueva: r && r.nueva, titulo, ver: 'https://www.yokup.com/notificaciones' };
  }

  /** Acuse/respuesta genérica de un encargo (ack, in_progress, blocked, done) para CUALQUIER agente o
   *  consejero, por el mismo mecanismo que telegram_responder (POST /api/bot-inbox/:id/status). Solo
   *  el destinatario contesta: se lee el encargo antes y se rechaza si es de otra persona. */
  async function responder({ numero, estado: st = 'ack', nota = '', commit = '', url = '', verificacion = '', sello = '', pr_url = '', publica } = {}) {
    if (!identidad || !identidad.persona) throw new Error('sin identidad: la clave del MCP no dice quién eres y un acuse se firma con nombre (consejero con clave compartida: pasa como)');
    const n = Number(numero);
    const d = await llamar(`${base}/api/bot-inbox/${n}`);
    const x = d && d.item; if (!x) throw new Error(`encargo #${n} no encontrado`);
    const para = destinatario(x);
    const yo = personaCanonica(identidad.persona) || sillaCanonica(identidad.persona) || identidad.persona;
    if (para && para !== yo) throw new Error(`el encargo #${n} es de ${para}, no de ${yo}: solo su destinatario lo acusa o lo cierra (si debe pasar a otro, encárgaselo con agente_encargar citando #${n})`);
    if (!para && x.target_machine && identidad.machine && norm(x.target_machine) !== norm(identidad.machine)) throw new Error(`el encargo #${n} es para la máquina ${x.target_machine}, no para ${identidad.machine}`);
    const texto = String(nota || '').trim();
    if (st === 'blocked' && !texto) throw new Error('blocked necesita nota con el motivo (qué falta y quién lo desbloquea)');
    if (st === 'done' && !texto && !commit && !url && !verificacion && !sello && !pr_url) throw new Error('para cerrar hace falta nota con la respuesta (o commit/url/verificación/sello)');
    let pub = publica;
    if (st === 'done' && pub == null && cierraSinPublicar(x, { commit, url, pr_url, sello, via: 'encargo_responder' })) pub = false;
    const antes = String(x.status || 'pending');
    const r = await crearTelegram(env, identidad, deps).responder({ encargo: n, estado: st, respuesta: texto, commit, url, verificacion, sello, pr_url, publica: pub, via: 'encargo_responder' });
    const stFinal = (r && r.item && r.item.status) || (r && r.estado) || st;
    const siguiente = stFinal === 'terminado_sin_publicar'
      ? ((r && r.error) || 'Quedó como terminado sin publicar: para darlo por hecho hace falta el PR mergeado y que su commit esté en el /version.json vivo DEL PROYECTO del encargo (admira.live, admiranext.com, ainimation.studio, portaventuranext.com); si lo está, se anota solo el sello vivo de ese proyecto. Si no publica código, vuelve a cerrar con publica=false y una nota.')
      : (stFinal === 'done' ? 'cerrado: la respuesta queda en la nota del encargo (encargo_estado) y en hilo en Telegram' : 'cuando avances, encargo_responder con in_progress / blocked (motivo) / done (respuesta, y si publicas código: url del PR mergeado + sello vivo)');
    return { ...r, etiqueta: etiquetaEncargo(x.id, x.ts, x.etiqueta) || null, antes, destinatario: para || null, estado: stFinal, siguiente };
  }

  /** Anula un encargo (Carlos, 4-oct-2026). No hace falta ser el destinatario: puede
   *  quien lo encargó o un consejero (entra con la clave del Consejo). La escritura
   *  al worker va con la clave del panel, que es la otra vía autorizada. */
  // El worker antepone al remitente el canal por el que entró el encargo («status-web · MorfeoMacMini»):
  // se compara sin él, o quien lo encargó desde el panel no podría anularlo (Carlos, 14-oct-2026).
  const sinCanal = (s) => String(s || '').replace(/^\s*[a-z]+(?:-[a-z]+)+\s*·\s*/, '');
  function esQuienEncargo(fila) {
    const de = norm(sinCanal(fila && fila.from_name));
    if (!de) return false;
    const candidatos = [identidad && identidad.agent, identidad && identidad.persona, personaCanonica(identidad && identidad.persona)].filter(Boolean);
    return candidatos.some((c) => {
      const n = norm(c);
      return n && (de === n || de.startsWith(n) || n.startsWith(de));
    });
  }
  async function anular({ numero, nota }) {
    if (!identidad || !identidad.persona) throw new Error('sin identidad: la clave del MCP no dice quién eres y anular se firma con nombre (consejero con clave compartida: pasa como)');
    const texto = String(nota || '').trim();
    if (!texto) throw new Error('anular exige nota: por qué queda anulado');
    const n = Number(numero);
    const d = await llamar(`${base}/api/bot-inbox/${n}`);
    const x = d && d.item; if (!x) throw new Error(`encargo #${n} no encontrado`);
    const consejero = identidad.tipo === 'consejero' || identidad.tipo === 'consejo-compartido' || esConsejero(identidad.persona);
    if (!consejero && !esQuienEncargo(x)) {
      const de = x.from_name || 'sin remitente';
      throw new Error(`anular el encargo #${n} solo puede quien lo encargó (${de}) o un consejero con la clave del Consejo; ${identidad.agent} no es ninguna de las dos cosas`);
    }
    const r = await crearTelegram(env, identidad, deps).responder({ encargo: n, estado: 'cancelled', respuesta: texto });
    return { ...r, etiqueta: etiquetaEncargo(x.id, x.ts, x.etiqueta) || null, estado: 'cancelled', lectura: 'anulado', nota: texto, destinatario: destinatario(x) || null,
      siguiente: 'anulado: no cuenta como pendiente ni dispara alarmas. encargo_estado devuelve cancelled y la nota.' };
  }

  return { vivos, encargar, estado, encargoPropio, maquinaDe, reportarConsumo, presenciaCruda, listarEncargos, cargaPorPersona, responder, anular };
}
