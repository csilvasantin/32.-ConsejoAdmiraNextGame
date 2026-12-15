/**
 * Pulso de tokens en tiempo real (GrokBotBox, 09-10-2026) — funciones puras, sin red ni KV.
 *
 * Cada Mac de la flota (LaunchAgent com.admiranext.pulso-tokens, ~/.fleet/pulso-tokens.py) envía cada 60 s
 * POST /api/consumos/pulso { maquina, agentes:[{agente, motor, cuenta, tokHoy, cacheHoy, ultimoEvento}], ts }.
 * tokHoy = tokens acumulados HOY (día de Madrid): input + output + cache_creation; cacheHoy = cache_read aparte.
 * KV: una clave por máquina (consumos:pulso:v1:<maquina>) con, por agente, el último pulso y una serie compacta
 * [[tsSeg, tokHoy, cacheHoy], …] (~1 punto/min, 26 h) + un índice de máquinas que solo se reescribe al aparecer
 * una nueva. Como mucho 1 escritura/min por máquina.
 * Velocidad: tokHora = tokens de los últimos 15 min × 4. Un agente sin pulso hace >3 min está «parado» (stale):
 * no aporta velocidad (nunca se inventa). Una bajada del acumulado = día nuevo (cuenta el valor nuevo).
 * r19 (por proyecto): cada agente puede mandar porProyecto:{proyecto: tokHoy} (cwd → git remote → uno de los 13
 * proyectos de la Galaxia, tools/hackeo-corpus.py; sin casar → «otros»). El punto de la serie lleva un 4.º campo
 * {proyecto: tokHoy} y de ahí sale tokHora por proyecto con el mismo método (15 min × 4).
 * r20 (con Carlos): cada agente puede mandar conCarlos (bool), conCarlosMotivo (señales, sin contenido) y
 * conCarlosDesde (ISO). Regla de Carlos: si está trabajando directamente con un agente, nadie le inyecta encargos.
 * Un agente sin pulso fresco (>3 min) nunca cuenta como «con Carlos» (no se inventa).
 * r27 (Cursor / Grok Bot, 09-10-2026 — Carlos: «¿por qué no sales en la flota, Jobs?»): motores nuevos
 *  - «cursor»: uso de la cuenta Cursor Pro (export CSV de cursor.com/dashboard/usage, fleet/cursor-uso.py en GrokBotBox).
 *    El CSV llega con HORAS de retraso, así que el agente manda su propia SERIE EN HORA DEL EVENTO (`serie`, puntos
 *    acumulados de hoy cada 5 min) que sustituye a la anterior: re-mandar el mismo CSV no crea picos falsos. tok/h =
 *    tokens de la ÚLTIMA HORA CON DATOS (no «ahora») y `retrasoS` = cuánto van atrás los datos; fresco si el último
 *    envío tiene < 2,5 h (el job es horario). `cubre`: personas cuyo consumo ya va dentro de este total (consejeros Grok
 *    Bot): sus partes de Yokup (p. ej. la ESTIMACIÓN de Woz por consumo_reportar) se quitan de la suma → sin doble conteo.
 *  - «grok»: Grok CLI local (Smith en el Mac mini, ~/.grok/sessions/<cwd>/<id>/usage.json), mismo pulso de 60 s que Claude/Codex.
 */
import { incremento, madrid } from "./consumos-velocidad-lib.mjs";
import { agenteVisible } from "./consumos-perfiles.mjs";

export const KEY_PREFIX = "consumos:pulso:v1:";
export const KEY_INDICE = "consumos:pulso:v1:_maquinas";
export const RETENCION_MS = 26 * 3600 * 1000;
export const MIN_ESCRITURA_MS = 50 * 1000;
export const STALE_MS = 3 * 60 * 1000;
/** r225: un agente que solo pulsa cuando gasta (consejeros del motor Cloudflare, porEventos) no está «parado» por no pulsar
 *  cada minuto: su silencio es 0 tokens medidos. Pasa a parado tras 1 h sin pulso. */
export const STALE_EVENTOS_MS = 60 * 60 * 1000;
export const VENTANA_MS = 15 * 60 * 1000;
const M = 60000;
const MOTORES = new Set(["claude", "codex", "cursor", "grok"]);
export const STALE_CURSOR_MS = 150 * 60 * 1000;
export const VENTANA_CURSOR_MS = 60 * 60 * 1000;
/** r48: una ventana de Cursor solo es «uso reciente» si acaba hace ≤ 1 h. */
export const RETRASO_RECIENTE_MS = 60 * 60 * 1000;
/** ¿Este agente manda su serie en hora del evento (datos con retraso)? */
export const conRetraso = (a) => !!a && (a.motor === "cursor" || a.serieEventos === true);

const texto = (s, n) => String(s == null ? "" : s).replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, n);
const entero = (x) => { const n = Number(x); return Number.isFinite(n) && n >= 0 && n < 1e13 ? Math.round(n) : null; };

/** Clave «persona» para casar nombres: «Oráculo» = «Oraculo · Codex» = «oraculo». */
export function persona(nombre) {
  return String(nombre || "").split("·")[0].trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s*\(.*\)$/, "");
}

/** Valida el cuerpo del POST. Devuelve { ok, pulso } o { ok:false, error }. */
export function normalizarPulso(body) {
  if (!body || typeof body !== "object") return { ok: false, error: "cuerpo JSON requerido" };
  const maquina = texto(body.maquina, 60).replace(/[^\w.\-]/g, "");
  if (!maquina) return { ok: false, error: "maquina requerida" };
  // r14: un Mac sin agentes de tokens propios (MacBookProNegro14) manda solo grokbotApp: agentes puede ir vacío entonces.
  const grokbotApp = normalizarGrokbotApp(body.grokbotApp);
  const superficies = normalizarSuperficies(body.superficies);
  const limites = normalizarLimites(body.limites);
  if (!Array.isArray(body.agentes) || (!body.agentes.length && !grokbotApp && !(superficies && superficies.length) && !(limites && limites.length)) || body.agentes.length > 8) return { ok: false, error: "agentes: lista de 1 a 8" };
  const agentes = [];
  for (const a of body.agentes) {
    const agente = texto(a && a.agente, 40);
    const motor = texto(a && a.motor, 12).toLowerCase();
    const tokHoy = entero(a && a.tokHoy);
    if (!agente || !MOTORES.has(motor) || tokHoy === null) return { ok: false, error: "cada agente necesita agente, motor (claude|codex|cursor|grok) y tokHoy ≥ 0" };
    const ev = a.ultimoEvento ? Date.parse(a.ultimoEvento) : NaN;
    let porProyecto = null;
    if (a.porProyecto && typeof a.porProyecto === "object") {
      porProyecto = {};
      for (const [k, v] of Object.entries(a.porProyecto).slice(0, 30)) { const n = texto(k, 60), t = entero(v); if (n && t !== null) porProyecto[n] = t; }
    }
    const desde = a.conCarlosDesde ? Date.parse(a.conCarlosDesde) : NaN;
    const conCarlos = a.conCarlos === true;
    const extra = {};
    if (a.modelo) extra.modelo = texto(a.modelo, 80);
    if (a.fuente) extra.fuente = texto(a.fuente, 30);
    if (Array.isArray(a.cubre)) extra.cubre = a.cubre.slice(0, 12).map((x) => texto(x, 40)).filter(Boolean);
    if (a.nota) extra.nota = texto(a.nota, 240);
    if (a.porEventos === true) extra.porEventos = true;
    if (motor === "cursor" && Array.isArray(a.serie)) {
      const sr = normalizarSerie(a.serie);
      if (!sr) return { ok: false, error: "serie: lista de [tsSeg, tokHoy, cacheHoy, {proyecto: tok}?] creciente en el tiempo (≤ 400 puntos)" };
      extra.serie = sr;
    }
    agentes.push({ agente, motor, cuenta: texto(a.cuenta, 80), tokHoy, cacheHoy: entero(a.cacheHoy) || 0, ultimoEvento: Number.isFinite(ev) ? new Date(ev).toISOString() : null, porProyecto,
      conCarlos, conCarlosMotivo: texto(a.conCarlosMotivo, 240) || null, conCarlosDesde: conCarlos && Number.isFinite(desde) ? new Date(desde).toISOString() : null, ...extra });
  }
  return { ok: true, pulso: { maquina, agentes, ...(body.agentesCompletos === true ? { agentesCompletos: true } : {}), ...(grokbotApp ? { grokbotApp } : {}), ...(superficies ? { superficies } : {}), ...(limites ? { limites } : {}) } };
}

/**
 * r41 barra de agentes (11-10-2026 — criterio: «estado + encargos abiertos + % de tokens usados y hora de reinicio»):
 * cuota de cada CUENTA, tal y como la da su propio CLI. Claude Code: rate_limits de la statusline (five_hour /
 * seven_day: used_percentage, resets_at). Codex: rate_limits del último token_count (primary/secondary).
 *   [{ agente, motor, ventanas:[{ ventana:'5h'|'7d'|…, pct 0-100, reinicio:tsSeg }], medido:tsSeg, plan?, fuente? }]
 * Una ventana ya reiniciada no se acepta (su % caducó): sin dato fresco no hay número (normativa: nunca aproximado).
 */
export function normalizarLimites(l, ahoraS = Math.floor(Date.now() / 1000)) {
  if (!Array.isArray(l)) return null;
  const out = [];
  for (const x of l.slice(0, 12)) {
    const agente = texto(x && x.agente, 40);
    const motor = texto(x && x.motor, 12).toLowerCase();
    if (!agente || !MOTORES.has(motor) || !Array.isArray(x.ventanas)) continue;
    const ventanas = [];
    for (const v of x.ventanas.slice(0, 4)) {
      const pct = Number(v && v.pct), reinicio = entero(v && v.reinicio);
      const ventana = texto(v && v.ventana, 6).replace(/[^\w]/g, "");
      if (!ventana || !Number.isFinite(pct) || pct < 0 || pct > 100 || !reinicio || reinicio <= ahoraS || reinicio > ahoraS + 31 * 86400) continue;
      ventanas.push({ ventana, pct: Math.round(pct * 10) / 10, reinicio });
    }
    if (!ventanas.length) continue;
    const medido = entero(x.medido);
    out.push({ agente, motor, ventanas, medido: medido && medido <= ahoraS + 300 ? medido : ahoraS,
      ...(x.plan ? { plan: texto(x.plan, 20) } : {}), ...(x.fuente ? { fuente: texto(x.fuente, 40) } : {}) });
  }
  return out;
}

/** Edad máxima de un dato de cuota para enseñarlo (la statusline solo se refresca mientras el agente trabaja). */
export const LIMITE_MAX_EDAD_MS = 6 * 3600 * 1000;

/**
 * Cuotas de todos los Macs → una por persona (la medición más reciente), sin ventanas ya reiniciadas.
 * La ventana «manda» = la más gastada (la que antes corta al agente): pct + reinicio de esa.
 *   [{ agente, persona, motor, maquina, ventanas, pct, reinicio, ventana, medido, haceS, plan?, fuente? }]
 */
export function limitesDePulso(docs, ahora) {
  const ahoraS = Math.floor(ahora / 1000);
  const por = new Map();
  for (const d of docs || []) {
    const lim = d && d.limites;
    if (!lim || !Array.isArray(lim.lista) || !lim.ts || ahora - lim.ts > LIMITE_MAX_EDAD_MS) continue;
    for (const x of lim.lista) {
      const ventanas = (x.ventanas || []).filter((v) => v.reinicio > ahoraS);
      if (!ventanas.length || ahoraS - (x.medido || 0) > LIMITE_MAX_EDAD_MS / 1000) continue;
      const manda = ventanas.slice().sort((a, b) => b.pct - a.pct || a.reinicio - b.reinicio)[0];
      const p = persona(x.agente);
      const fila = { agente: x.agente, persona: p, motor: x.motor, maquina: d.maquina, ventanas, pct: manda.pct, reinicio: manda.reinicio,
        ventana: manda.ventana, medido: x.medido, haceS: Math.max(0, ahoraS - x.medido), ...(x.plan ? { plan: x.plan } : {}), ...(x.fuente ? { fuente: x.fuente } : {}) };
      const prev = por.get(p);
      if (!prev || fila.medido > prev.medido) por.set(p, fila);
    }
  }
  return [...por.values()];
}

/**
 * r28-sup (Carlos, 10-10-2026 17:28): superficies de un Mac — cómo corre cada agente. Sin contenido ni secretos.
 *  · { agente, tipo:"cli", sesion, motor, runtime, adjunto } — sesión tmux viva: canal de trabajo del agente.
 *  · { agente|null, tipo:"app", app:"Claude"|"Codex"|"GrokBot"|"OpenCode", alFrente, enUso, cuenta? } — app de escritorio:
 *    la usa SOLO Carlos; enUso = al frente o prompt tecleado < 5 min con reposo < 5 min. Abierta sin uso ≠ trabajo.
 * null si no viene (Mac con pulso-tokens viejo): entonces no se sabe nada de ese Mac (no se inventa).
 */
export function normalizarSuperficies(l) {
  if (!Array.isArray(l)) return null;
  const out = [];
  const correo = (c) => { const x = texto(c, 80).toLowerCase(); return /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/.test(x) ? x : null; };
  for (const x of l.slice(0, 16)) {
    if (!x || typeof x !== "object") continue;
    if (x.tipo === "cli") {
      const agente = texto(x.agente, 40), sesion = texto(x.sesion, 40);
      if (!agente || !sesion) continue;
      out.push({ agente, tipo: "cli", sesion, motor: texto(x.motor, 12).toLowerCase() || null, runtime: texto(x.runtime, 30) || null, adjunto: x.adjunto === true });
    } else if (x.tipo === "app") {
      const app = texto(x.app, 20);
      if (!/^(Claude|Codex|GrokBot|OpenCode)$/.test(app)) continue;
      // r233: %cpu del proceso de la app y sus hijos (señal de actividad aunque la app no deje ficheros legibles).
      const cpu = Number(x.cpu);
      out.push({ agente: texto(x.agente, 40) || null, tipo: "app", app, alFrente: x.alFrente === true, enUso: x.enUso === true, cuenta: correo(x.cuenta), ...(x.cpu != null && isFinite(cpu) && cpu >= 0 ? { cpu: Math.round(Math.min(cpu, 6400) * 10) / 10 } : {}) });
    }
  }
  return out;
}

/** r28-sup: superficies frescas (pulso < 3 min) de todos los Macs → [{ maquina, …superficie }]. */
export function superficiesDePulso(docs, ahora) {
  const out = [];
  for (const d of docs || []) {
    const s = d && d.superficies;
    if (!s || !Array.isArray(s.lista) || !s.ts || ahora - s.ts >= STALE_MS) continue;
    for (const x of s.lista) out.push({ maquina: d.maquina, ...x });
  }
  return out;
}

/**
 * r14 (Carlos, 14:39): la app de escritorio Grok Bot de cada Mac → { abierta, firmada, cuenta, alFrente, reposoS, version }.
 * Sin secretos: proceso vivo, desktop-status.json (signedIn, appVersion), la cuenta de ~/.config/admiranext/grokbot-cuenta
 * (la app no la guarda en claro fuera de su sesión), app al frente (lsappinfo) y reposo HID (ioreg).
 */
export function normalizarGrokbotApp(g) {
  if (!g || typeof g !== "object") return null;
  const cuenta = texto(g.cuenta, 80).toLowerCase();
  const reposo = entero(g.reposoS);
  const esCorreo = (c) => /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/.test(c);
  // r17: cuentas REALES de la app (de los nombres de su persistencia por cuenta), la usada más recientemente primero.
  const cuentas = Array.isArray(g.cuentas) ? g.cuentas.slice(0, 6).map((c) => ({ cuenta: texto(c && c.cuenta, 80).toLowerCase(), haceS: entero(c && c.haceS) }))
    .filter((c) => esCorreo(c.cuenta) && c.haceS !== null) : [];
  return { abierta: g.abierta === true, firmada: g.firmada === true ? true : g.firmada === false ? false : null,
    cuenta: esCorreo(cuenta) ? cuenta : null, cuentas, forzada: g.forzada === true, alFrente: g.alFrente === true,
    // r254: cuenta ACTIVA de la app (ranura account-slot de su persistencia, leída en el Mac); manda sobre las horas.
    activa: esCorreo(texto(g.activa, 80).toLowerCase()) ? texto(g.activa, 80).toLowerCase() : null,
    reposoS: reposo, version: texto(g.version, 20) || null };
}

/** r17: una cuenta cuenta como «abierta en ese Mac» si la app la ha usado en la última hora. */
export const USO_CUENTA_S = 3600;
/** r248: la app abierta sin uso en la última hora conserva la última cuenta usada si fue hace ≤ 6 h. */
export const CUENTA_ULTIMA_S = 6 * 3600;
/** r14/r17: apps Grok Bot abiertas con pulso fresco → una entrada por (Mac, cuenta en uso):
 *  [{ maquina, cuenta, alFrente, reposoS, haceS, usoS, fuente }]. Solo la cuenta usada más recientemente es la que
 *  está a la vista (alFrente/«con Carlos»). Sin cuenta reciente → una entrada con cuenta null: app abierta, cuenta
 *  desconocida, no se atribuye a ningún consejero. */
export function appsGrokBot(docs, ahora) {
  const out = [];
  for (const d of docs || []) {
    const g = d && d.grokbotApp;
    if (!g || !g.abierta || !g.ts || ahora - g.ts >= STALE_MS) continue;
    const base = { maquina: d.maquina, reposoS: g.reposoS, firmada: g.firmada, haceS: Math.round((ahora - g.ts) / 1000) };
    const reales = (g.cuentas || []).filter((c) => c.haceS < USO_CUENTA_S);
    if (g.forzada && g.cuenta) out.push({ ...base, cuenta: g.cuenta, alFrente: !!g.alFrente, usoS: null, fuente: "forzada" });
    // r254 (Carlos, 22-11 19:20 «he cambiado de leyendas a actuales y sigues diciendome leyendas»): si el Mac sabe qué
    // cuenta está ACTIVA en la app, solo esa (una entrada). Las horas de las ranuras engañan: la app también escribe las
    // de la cuenta no activa en segundo plano y al cambiar de cuenta.
    else if (g.activa) { const c = (g.cuentas || []).find((x) => x && x.cuenta === g.activa); out.push({ ...base, cuenta: g.activa, alFrente: !!g.alFrente, usoS: c && c.haceS != null ? c.haceS : null, fuente: "activa" }); }
    else if (reales.length) reales.forEach((c, i) => out.push({ ...base, cuenta: c.cuenta, alFrente: i === 0 && !!g.alFrente, usoS: c.haceS, fuente: "app" }));
    else if (!(g.cuentas || []).length && g.cuenta) out.push({ ...base, cuenta: g.cuenta, alFrente: !!g.alFrente, usoS: null, fuente: "fichero" });
    // r248: la app sigue abierta pero nadie la ha usado en la última hora → la cuenta es la ÚLTIMA usada en ella
    // (antes salía «desconocida» y Musk/Jensen se quedaban «no conectados» en cuanto el MBP16 pasaba 1 h sin uso).
    // Solo si ese último uso es de hace ≤ 6 h (CUENTA_ULTIMA_S): más viejo sigue siendo «desconocida» (r17).
    else if ((g.cuentas || []).some((c) => c && c.cuenta && c.haceS != null && c.haceS <= CUENTA_ULTIMA_S)) { const c = [...g.cuentas].filter((x) => x && x.cuenta && x.haceS != null).sort((a, b) => a.haceS - b.haceS)[0]; out.push({ ...base, cuenta: c.cuenta, alFrente: !!g.alFrente, usoS: c.haceS ?? null, fuente: "ultima" }); }
    else out.push({ ...base, cuenta: null, alFrente: !!g.alFrente, usoS: null, fuente: "desconocida" });
  }
  return out;
}

/** r251 (Carlos, 22-11 18:56): qué Mac informa de su app Grok Bot en el pulso y cuándo (abierta o cerrada), para que
 *  el reloj de Proyectos distinga «apagado» (el pulso fresco dice cerrada / otra cuenta) de «sin dato» (no hay pulso). */
export function grokbotPulso(docs, ahora) {
  const out = [];
  for (const d of docs || []) {
    const g = d && d.grokbotApp;
    if (!g || !d.maquina || !g.ts) continue;
    const haceS = Math.max(0, Math.round((ahora - g.ts) / 1000));
    out.push({ maquina: d.maquina, abierta: !!g.abierta, haceS, fresco: ahora - g.ts < STALE_MS });
  }
  return out;
}

/** r27: serie en hora del evento (Cursor) → puntos validados, ordenados, ts únicos; null si no vale. */
export function normalizarSerie(serie) {
  if (!Array.isArray(serie) || serie.length > 400) return null;
  const out = [];
  for (const p of serie) {
    if (!Array.isArray(p)) return null;
    const t = entero(p[0]), tok = entero(p[1]), cache = entero(p[2]) || 0;
    if (t === null || tok === null || t < 1e9 || t > 1e10) return null;
    let pp = null;
    if (p[3] && typeof p[3] === "object") { pp = {}; for (const [k, v] of Object.entries(p[3]).slice(0, 30)) { const n = texto(k, 60), x = entero(v); if (n && x !== null) pp[n] = x; } }
    if (out.length && t <= out[out.length - 1][0]) return null;
    out.push(pp ? [t, tok, cache, pp] : [t, tok, cache]);
  }
  return out;
}

/** Aplica un pulso al documento de la máquina. Devuelve { doc, guardar } (guardar=false si llegó antes de 50 s). */
/** #7037: ISO de la última actividad con tokens > 0 (máximo entre la guardada, el último evento con tokens y, si tokHoy creció, este pulso). */
export function ultimaActividadDe(prev, a, ahora) {
  const ts = [prev && prev.ultimaActividad ? Date.parse(prev.ultimaActividad) : NaN];
  if (Number(a.tokHoy) > 0 && a.ultimoEvento) ts.push(Date.parse(a.ultimoEvento));
  if (Number(a.tokHoy) > (Number(prev && prev.tokHoy) || 0)) ts.push(ahora);
  if (Number(a.tokHoy) > 0 && prev && prev.tokHoy == null && !a.ultimoEvento) ts.push(ahora);
  const v = ts.filter(Number.isFinite);
  return v.length ? new Date(Math.max(...v)).toISOString() : null;
}

export function aplicarPulso(doc, pulso, ahora) {
  const d = doc && typeof doc === "object" && doc.agentes ? doc : { maquina: pulso.maquina, agentes: {} };
  if (d.ultimoPulso && ahora - d.ultimoPulso < MIN_ESCRITURA_MS) return { doc: d, guardar: false };
  const t = Math.floor(ahora / 1000);
  const corte = Math.floor((ahora - RETENCION_MS) / 1000);
  for (const a of pulso.agentes) {
    const prev = d.agentes[a.agente] || { serie: [] };
    let serie = (prev.serie || []).filter((p) => Array.isArray(p) && p[0] >= corte);
    if (a.serie) {
      // r27: serie en hora del evento — la nueva SUSTITUYE a la vieja desde su primer punto (idempotente).
      const ini = a.serie.length ? a.serie[0][0] : Infinity;
      serie = [...serie.filter((p) => p[0] < ini), ...a.serie.filter((p) => p[0] >= corte)];
    } else serie.push(a.porProyecto ? [t, a.tokHoy, a.cacheHoy, a.porProyecto] : [t, a.tokHoy, a.cacheHoy]);
    // #7037: última actividad real (tokens > 0) que sobrevive al cambio de día: el último evento con tokens, o este pulso si
    // tokHoy ha crecido. Sin ella, un agente con encargo abierto y 0 tokens parecía «trabajando» sin saber desde cuándo no hace nada.
    const ultimaActividad = ultimaActividadDe(prev, a, ahora);
    d.agentes[a.agente] = { motor: a.motor, cuenta: a.cuenta, tokHoy: a.tokHoy, cacheHoy: a.cacheHoy, ultimoEvento: a.ultimoEvento, ultimoPulso: ahora, serie, ultimaActividad, porProyecto: a.porProyecto || null,
      conCarlos: !!a.conCarlos, conCarlosMotivo: a.conCarlosMotivo || null, conCarlosDesde: a.conCarlosDesde || null,
      ...(a.modelo ? { modelo: a.modelo } : {}), ...(a.fuente ? { fuente: a.fuente } : {}), ...(a.cubre ? { cubre: a.cubre } : {}), ...(a.nota ? { nota: a.nota } : {}), ...(a.serie ? { serieEventos: true } : {}), ...(a.porEventos ? { porEventos: true } : {}) };
  }
  if (pulso.grokbotApp) d.grokbotApp = { ...pulso.grokbotApp, ts: ahora };
  if (pulso.superficies) d.superficies = { lista: pulso.superficies, ts: ahora };
  if (pulso.limites) d.limites = { lista: pulso.limites, ts: ahora };
  for (const [n, a] of Object.entries(d.agentes)) if (!a.ultimoPulso || ahora - a.ultimoPulso > RETENCION_MS) delete d.agentes[n];
  // r49 (#6989): el colector declara la lista COMPLETA de agentes de su máquina → los que ya no están (Neo y Trinity en
  // el MBP16 tras pasar al MacStudio) se borran en vez de quedarse 26 h como fichas fantasma a 0.
  if (pulso.agentesCompletos) { const vivos = new Set(pulso.agentes.map((a) => a.agente)); for (const n of Object.keys(d.agentes)) if (!vivos.has(n)) delete d.agentes[n]; }
  d.maquina = pulso.maquina;
  d.ultimoPulso = ahora;
  return { doc: d, guardar: true };
}

/** Tokens entre (desde, hasta] de una serie [[tsSeg, tok], …] sumando incrementos (reinicio = día nuevo). */
export function tokensEnVentana(serie, desdeMs, hastaMs, valor = (p) => p[1]) {
  let total = 0;
  for (let i = 1; i < serie.length; i++) {
    const ts = serie[i][0] * 1000;
    if (ts > desdeMs && ts <= hastaMs) total += incremento(valor(serie[i - 1]), valor(serie[i]));
  }
  return total;
}

/** Acumulado de un proyecto en un punto: sin desglose en ese punto → desconocido (no cuenta); con desglose → 0 si no sale. */
export const valorProyecto = (proy) => (p) => (p[3] && typeof p[3] === "object" ? Number(p[3][proy]) || 0 : undefined);

/**
 * r22 (Carlos: «un proyecto no puede superar a la flota»): reparto de los tokens de UN agente en (desde, hasta] por
 * proyecto, con la MISMA cuenta que su total (incremento del acumulado del agente). Por cada paso: Δagente =
 * incremento(total); Δproyecto = subida de su acumulado (bajadas = tokens re-atribuidos por el colector → 0; día nuevo
 * → el valor nuevo). Si Σ Δproyecto > Δagente se escala hacia abajo; si es menor, el resto va a «otros». Así
 * Σ proyectos == agente siempre, y Σ agentes == flota.
 */
export function repartoVentana(serie, desdeMs, hastaMs) {
  const por = {};
  let total = 0;
  for (let i = 1; i < serie.length; i++) {
    const ts = serie[i][0] * 1000;
    if (!(ts > desdeMs && ts <= hastaMs)) continue;
    const prev = serie[i - 1], cur = serie[i];
    const dA = incremento(prev[1], cur[1]);
    total += dA;
    if (!dA) continue;
    const reinicio = Number(cur[1]) < Number(prev[1]);
    const pc = cur[3] && typeof cur[3] === "object" ? cur[3] : null;
    const pp = prev[3] && typeof prev[3] === "object" ? prev[3] : {};
    const d = {};
    let suma = 0;
    if (pc) for (const [k, v] of Object.entries(pc)) {
      const x = reinicio ? Math.max(0, Number(v) || 0) : Math.max(0, (Number(v) || 0) - (Number(pp[k]) || 0));
      if (x > 0) { d[k] = x; suma += x; }
    }
    const f = suma > dA ? dA / suma : 1;
    for (const [k, x] of Object.entries(d)) por[k] = (por[k] || 0) + x * f;
    if (suma < dA) por.otros = (por.otros || 0) + (dA - suma);
  }
  return { total, porProyecto: por };
}

/**
 * Proyectos de todos los agentes con pulso: tokHoy = suma del último desglose de cada agente (también de los parados:
 * es un hecho); tokHora = reparto (repartoVentana) de los tokens de los últimos 15 min de cada agente NO parado,
 * escalado con la MISMA ventana que su tok/h → Σ tokHora de proyectos == Σ tokHora de agentes. Ordenado por tokHoy.
 */
export function proyectosDePulso(docs, ahora) {
  const acc = {};
  const de = (proy) => acc[proy] || (acc[proy] = { proyecto: proy, tokHoy: 0, tokHora: null, tokUltimos15min: 0, tokUltimaHora: null, agentes: [] });
  for (const doc of docs || []) for (const a of Object.values((doc && doc.agentes) || {})) {
    if (!deHoy(a, ahora)) continue; // #8239: mismo filtro que agentesDePulso; un Mac sin pulso hoy metía los tokens de ayer en «hoy»
    const serie = (a.serie || []).slice().sort((x, y) => x[0] - y[0]);
    const m = medirAgente(a, ahora);
    const hoy = a.porProyecto && typeof a.porProyecto === "object" ? a.porProyecto : { otros: Number(a.tokHoy) || 0 };
    for (const [proy, tok] of Object.entries(hoy)) {
      const p = de(proy);
      p.tokHoy += Number(tok) || 0;
      if (doc.maquina && !p.agentes.includes(doc.maquina)) p.agentes.push(doc.maquina);
    }
    if (m.tokHora === null) {
      // 19-11 (Carlos: «PROYECTOS · admiranext.com · sin datos»): un agente de Cursor (con retraso) no tiene tok/h en vivo,
      // pero la flota ya lo cuenta como ESTIMADO (tokHoraRetraso, FLT-102599). Se reparte igual en sus proyectos (según su
      // desglose de hoy) y se marca estimado → Σ proyectos == flota. Sin export fresco (stale) sigue «sin datos».
      if (m.conRetraso && !m.stale) {
        const est = Number.isFinite(m.tokHoraRetraso) ? m.tokHoraRetraso : 0;
        const tot = Object.values(hoy).reduce((s, t) => s + (Number(t) || 0), 0);
        for (const [proy, tok] of Object.entries(hoy)) {
          const p = de(proy);
          p.tokHora = (p.tokHora || 0) + (tot > 0 ? est * (Number(tok) || 0) / tot : 0);
          p.estimado = true;
          if (p.tokUltimaHora === null) p.tokUltimaHora = 0;
          if (Number.isFinite(m.tokUltimaHora)) p.tokUltimaHora += tot > 0 ? m.tokUltimaHora * (Number(tok) || 0) / tot : 0;
          p.retrasoS = Math.max(p.retrasoS || 0, m.retrasoS || 0);
        }
      }
      continue;
    }
    for (const proy of Object.keys(hoy)) { const p = de(proy); if (p.tokHora === null) p.tokHora = 0; }
    const v = ventanaAgente(a, ahora);
    // r47 (Carlos: «sale 0 proyectos»): «activo» = consumo en la ÚLTIMA HORA (como AGENTES); antes solo había tok/h de 15 min.
    for (const proy of Object.keys(hoy)) { const p = de(proy); if (p.tokUltimaHora === null) p.tokUltimaHora = 0; }
    const r60 = ahora - v.hasta <= RETRASO_RECIENTE_MS ? repartoVentana(serie, v.hasta - 60 * 60 * 1000, v.hasta) : { porProyecto: {} };
    for (const [proy, t] of Object.entries(r60.porProyecto)) { const p = de(proy); p.tokUltimaHora = (p.tokUltimaHora || 0) + t; }
    const r = repartoVentana(serie, v.desde, v.hasta);
    const factor = r.total > 0 ? m.tokHora / r.total : 0;
    for (const [proy, t] of Object.entries(r.porProyecto)) {
      const p = de(proy);
      if (doc.maquina && !p.agentes.includes(doc.maquina)) p.agentes.push(doc.maquina);
      if (!conRetraso(a)) p.tokUltimos15min += t;
      p.tokHora = (p.tokHora || 0) + t * factor;
    }
  }
  return Object.values(acc).map(({ agentes, ...p }) => ({ ...p, tokUltimos15min: Math.round(p.tokUltimos15min), tokHora: p.tokHora === null ? null : Math.round(p.tokHora), tokUltimaHora: p.tokUltimaHora === null ? null : Math.round(p.tokUltimaHora), maquinas: agentes.filter(Boolean) }))
    .sort((a, b) => b.tokHoy - a.tokHoy || (b.tokHora || 0) - (a.tokHora || 0));
}

/** r27: ventana con la que se mide la velocidad: últimos 15 min (pulso) o la última hora CON DATOS (Cursor). */
export function ventanaAgente(a, ahora) {
  if (!conRetraso(a)) return { desde: ahora - VENTANA_MS, hasta: ahora };
  const s = a.serie || [];
  const fin = s.length ? Math.max(...s.map((p) => p[0])) * 1000 : ahora;
  const ev = a.ultimoEvento ? Date.parse(a.ultimoEvento) : NaN;
  const hasta = Number.isFinite(ev) ? Math.max(fin, Math.min(ev, ahora)) : fin;
  return { desde: hasta - VENTANA_CURSOR_MS, hasta };
}

/** Retraso nominal con el que Cursor publica su uso (~25 min). */
export const RETRASO_CURSOR_MIN = 25;
/** Cursor se considera «sin datos nuevos» si su último export tiene más de ~60 min. */
export const SIN_DATOS_CURSOR_MS = 60 * 60 * 1000;
/**
 * #mero-consumos (Carlos): el mero retraso de Cursor NO es «parado». tokHoraCursor = tasa de la última ventana publicada
 * (tokHoraRetraso) o, si no hay ventana, la media de hoy (tokHoy / horas desde medianoche Madrid). Solo informativa: la aguja
 * de la flota sigue sin contarla (tokHora null). cursorSinDatos = true si el último export tiene > 60 min.
 */
export function tasaCursor(a, ahora, ventana) {
  const ult = a && a.ultimoPulso ? (typeof a.ultimoPulso === "number" ? a.ultimoPulso : Date.parse(a.ultimoPulso)) : NaN;
  const sinDatos = !Number.isFinite(ult) || ahora - ult > SIN_DATOS_CURSOR_MS;
  let tasa = null, fuente = null;
  if (!sinDatos) {
    if (Number.isFinite(ventana) && ventana > 0) { tasa = Math.round(ventana); fuente = "ventana"; }
    else {
      const h = madrid(ahora).horas, hoy = Number(a.tokHoy) || 0;
      if (hoy > 0 && h > 0) { tasa = Math.round(hoy / Math.max(h, 0.25)); fuente = "media_hoy"; }
    }
  }
  return { tokHoraCursor: tasa, tokHoraCursorFuente: fuente, cursorSinDatos: sinDatos, retrasoCursorMin: RETRASO_CURSOR_MIN };
}

/** Medidas de un agente: tokUltimos5min, tokUltimos15min, tokUltimaHora, tokHora (15 min × 4), stale. */
export function medirAgente(a, ahora) {
  const serie = (a.serie || []).slice().sort((x, y) => x[0] - y[0]);
  if (conRetraso(a)) {
    // r27 (Cursor): tok/h = tokens de la última hora con datos; retrasoS = lo que van atrás los datos.
    const stale = !a.ultimoPulso || ahora - a.ultimoPulso > STALE_CURSOR_MS;
    const v = ventanaAgente(a, ahora);
    const tok60 = tokensEnVentana(serie, v.desde, v.hasta);
    return {
      // r39 (Carlos): datos con horas de retraso NO son «ahora»: tokHora = null (no cuentan en la velocidad de la flota,
      // la aguja, el pronóstico del cuentakilómetros ni el verde de «Trabajando ahora»). La última hora con datos queda
      // como tokHoraRetraso, solo informativa. Sus tokens de hoy SÍ cuentan en los totales.
      // r48 (Carlos: aguja a ~870 k tok/h sin uso desde las 22:21): la «última hora con datos» de Cursor puede ser de
      // hace horas (ventana anclada a su último evento). Solo cuenta como reciente si esa hora acaba hace ≤ 1 h; si no,
      // 0 en tokHoraRetraso/tokUltimaHora (no es uso reciente) y la cifra vieja queda en tokUltimaHoraConDatos.
      tokHora: null, tokHoraRetraso: !stale && serie.length >= 2 && ahora - v.hasta <= RETRASO_RECIENTE_MS ? tok60 : null, tokUltimos5min: null, tokUltimos15min: null,
      tokUltimaHora: ahora - v.hasta <= RETRASO_RECIENTE_MS ? tok60 : 0, tokUltimaHoraConDatos: tok60,
      ventanaMin: 60, stale, haceS: a.ultimoPulso ? Math.max(0, Math.round((ahora - a.ultimoPulso) / 1000)) : null,
      conRetraso: true, retrasoS: Math.max(0, Math.round((ahora - v.hasta) / 1000)), datosHasta: new Date(v.hasta).toISOString(),
      ...tasaCursor(a, ahora, !stale && serie.length >= 2 && ahora - v.hasta <= RETRASO_RECIENTE_MS ? tok60 : null),
    };
  }
  const stale = !a.ultimoPulso || ahora - a.ultimoPulso > (a.porEventos ? STALE_EVENTOS_MS : STALE_MS);
  const primero = serie.length ? serie[0][0] * 1000 : ahora;
  const cubierto = Math.min(VENTANA_MS, ahora - primero); // si el agente acaba de empezar, la ventana real es menor
  const tok5 = tokensEnVentana(serie, ahora - 5 * M, ahora);
  const tok15 = tokensEnVentana(serie, ahora - VENTANA_MS, ahora);
  const tok60 = tokensEnVentana(serie, ahora - 60 * M, ahora);
  let tokHora = null;
  if (!stale && serie.length >= 2 && cubierto >= 2 * M) tokHora = Math.round(tok15 * (3600000 / cubierto));
  return {
    tokHora, tokUltimos5min: tok5, tokUltimos15min: tok15, tokUltimaHora: tok60,
    ventanaMin: Math.round(cubierto / M), stale, haceS: a.ultimoPulso ? Math.max(0, Math.round((ahora - a.ultimoPulso) / 1000)) : null,
  };
}

/** Tokens por minuto (todos los agentes NO parados) en los últimos `min` minutos → [{ ts, tok }]. */
export function seriePorMinuto(agentes, ahora, min = 60) {
  const fin = Math.floor(ahora / M) * M;
  const cubos = new Array(min).fill(0);
  for (const a of agentes) {
    const s = (a.serie || []).slice().sort((x, y) => x[0] - y[0]);
    for (let i = 1; i < s.length; i++) {
      const ts = s[i][0] * 1000;
      const k = min - 1 - Math.floor((fin - Math.floor(ts / M) * M) / M);
      if (k >= 0 && k < min) cubos[k] += incremento(s[i - 1][1], s[i][1]);
    }
  }
  return cubos.map((tok, i) => ({ ts: fin - (min - 1 - i) * M, tok }));
}

/** Pico de tok/h (ventanas de 15 min × 4) en las últimas 24 h, de la suma de agentes con pulso. null si no hay serie. */
export function picoPulso(agentes, ahora) {
  if (!agentes.some((a) => (a.serie || []).length >= 2)) return null;
  const min = seriePorMinuto(agentes, ahora, 24 * 60).map((x) => x.tok);
  let suma = 0, pico = 0;
  for (let i = 0; i < min.length; i++) { suma += min[i]; if (i >= 15) suma -= min[i - 15]; pico = Math.max(pico, suma * 4); }
  return pico;
}

/** r22: proyecto en el que trabaja AHORA un agente: el que más tokens se lleva en los últimos 15 min; si nada, el que más lleva hoy. */
export function proyectoDeAgente(a, ahora) {
  const serie = (a && a.serie || []).slice().sort((x, y) => x[0] - y[0]);
  const top = (o) => Object.entries(o || {}).filter(([, v]) => Number(v) > 0).sort((x, y) => y[1] - x[1] || (x[0] === "otros") - (y[0] === "otros"))[0];
  const v = ventanaAgente(a || {}, ahora);
  const r = top(repartoVentana(serie, v.desde, v.hasta).porProyecto) || top(a && a.porProyecto);
  return r ? r[0] : null;
}

/** ¿El agente ha dado señal hoy (Madrid)? Último evento o último pulso con fecha de hoy. */
export function deHoy(a, ahora) {
  const hoy = madrid(ahora).dia;
  const ts = [a && a.ultimoEvento, a && a.ultimoPulso].map((x) => (typeof x === "number" ? x : Date.parse(x))).filter(Number.isFinite);
  return ts.some((t) => madrid(t).dia === hoy);
}

/** Documentos de máquina → lista plana de agentes con sus medidas. */
export function agentesDePulso(docs, ahora) {
  const out = [];
  for (const doc of docs || []) {
    if (!doc || !doc.agentes) continue;
    for (const [agente, a] of Object.entries(doc.agentes)) {
      // FLT-102599 (4): fuera las filas cuyo último evento y último pulso no son de hoy (Madrid): un Mac apagado desde
      // hace días (p. ej. MacBookAir16plata del 12-oct) inflaba tokHoy con totales viejos.
      if (!deHoy(a, ahora)) continue;
      const ret = conRetraso(a);
      // r42: la bolsa de Grok Bot («Grok Bot (Consejo)») se enseña como Merovingio.
      out.push({ agente: agenteVisible(agente), maquina: doc.maquina, motor: a.motor, cuenta: a.cuenta, tokHoy: a.tokHoy, cacheHoy: a.cacheHoy || 0,
        porProyecto: a.porProyecto || null, ultimoEvento: a.ultimoEvento || null, ultimaActividad: a.ultimaActividad || null, ultimoPulso: a.ultimoPulso ? new Date(a.ultimoPulso).toISOString() : null,
        ...(a.modelo ? { modelo: a.modelo } : {}), ...(a.fuente ? { fuente: a.fuente } : {}), ...(a.cubre ? { cubre: a.cubre } : {}), ...(a.nota ? { nota: a.nota } : {}),
        metodo: ret ? "cursor (con retraso)" : "tiempo real", ...medirAgente(a, ahora), ...estadoConCarlos(a, ahora), proyectoAhora: proyectoDeAgente(a, ahora), _serie: a.serie || [] });
    }
  }
  return out;
}

/** «Con Carlos» de un agente: solo con pulso fresco (≤3 min); si no, false con el porqué. */
export function estadoConCarlos(a, ahora) {
  const fresco = a && a.ultimoPulso && ahora - a.ultimoPulso <= STALE_MS;
  if (!fresco) return { conCarlos: false, conCarlosMotivo: a && a.conCarlos ? "sin pulso fresco: no se da por bueno" : (a && a.conCarlosMotivo) || null, conCarlosDesde: null };
  return { conCarlos: !!a.conCarlos, conCarlosMotivo: a.conCarlosMotivo || null, conCarlosDesde: a.conCarlos ? a.conCarlosDesde || null : null };
}

/** Lista pública (sin contenido ni motivo): [{ agente, maquina, desde }] de los agentes con Carlos ahora. */
export function conCarlosDePulso(docs, ahora) {
  return agentesDePulso(docs, ahora).filter((a) => a.conCarlos)
    .map((a) => ({ agente: a.agente, maquina: a.maquina || null, desde: a.conCarlosDesde || null }))
    .sort((x, y) => x.agente.localeCompare(y.agente));
}

/**
 * Une el pulso (preferente, «tiempo real») con el cálculo de Yokup (`yk`, salida de calcularVelocidad o null).
 * Un agente de Yokup se descarta si su persona tiene pulso fresco; el «Anónimo · Claude (MacMini)» se descarta si
 * hay un pulso fresco del mismo motor en esa máquina (son los mismos tokens). tokHora total = suma de los agentes
 * con velocidad medida. Sin pulso ni Yokup → sinDatos.
 */
export function mezclar(yk, docs, ahora) {
  const pulso = agentesDePulso(docs, ahora);
  const frescos = pulso.filter((a) => !a.stale);
  const personas = new Set(frescos.map((a) => persona(a.agente)));
  const maqMotor = new Set(frescos.map((a) => String(a.maquina).toLowerCase() + "|" + a.motor));
  // r27: personas cuyo consumo ya va dentro de un total real (p. ej. los consejeros Grok Bot dentro de Cursor Pro).
  const cubiertas = new Map();
  for (const a of frescos) for (const c of a.cubre || []) cubiertas.set(persona(c), a.agente);
  const excluidosYokup = [];
  const deYokup = ((yk && yk.porAgente) || []).filter((a) => {
    const p = persona(a.agente);
    if (personas.has(p)) return false;
    if (cubiertas.has(p)) { excluidosYokup.push({ agente: a.agente, tokHoy: a.tokHoy || 0, motivo: "va dentro del total real de " + cubiertas.get(p) + " (sin doble conteo)" }); return false; }
    const m = /^an[oó]nimo\s*·\s*(\w+)\s*\(([^)]+)\)/i.exec(a.agente);
    if (m && maqMotor.has(m[2].toLowerCase() + "|" + m[1].toLowerCase())) return false;
    return true;
  }).map((a) => ({ ...a, metodo: yk.metodo === "ultima-hora" ? "partes Yokup (última hora)" : "partes Yokup (media de hoy)" }));
  const conYokup = new Set(deYokup.map((a) => persona(a.agente)));
  const parados = pulso.filter((a) => a.stale && !conYokup.has(persona(a.agente)));
  const limpia = ({ _serie, ...a }) => a;
  const porAgente = [...frescos.map(limpia), ...deYokup, ...parados.map(limpia)]
    .sort((a, b) => (b.tokHora || 0) - (a.tokHora || 0) || (b.tokHoy || 0) - (a.tokHoy || 0));
  const medidos = porAgente.filter((a) => Number.isFinite(a.tokHora));
  if (!frescos.length && !yk) return { sinDatos: true, tokHora: null, porAgente, metodo: null, porProyecto: proyectosDePulso(docs, ahora).map((p) => ({ ...p, tokHora: null })), proyectoTop: null };
  // FLT-102599 (3): los consejeros y Merovingio (CSV de Cursor, ~13 min de retraso, tokHora null) entran en la aguja
  // como ESTIMADO con su última hora con datos (tokHoraRetraso). Va aparte en tokHoraEstimado para que se vea.
  const tokHoraEstimado = porAgente.filter((a) => a.conRetraso && !a.stale && Number.isFinite(a.tokHoraRetraso)).reduce((s, a) => s + a.tokHoraRetraso, 0);
  const tokHora = medidos.reduce((s, a) => s + a.tokHora, 0) + tokHoraEstimado;
  const vivos = frescos.filter((a) => !a.conRetraso); // r39: solo fuentes en vivo para lo que es «ahora»
  const tokHoy = porAgente.reduce((s, a) => s + (Number(a.tokHoy) || 0), 0);
  const suma = (k) => vivos.reduce((s, a) => s + (a[k] || 0), 0);
  const ultimo = frescos.reduce((m, a) => Math.max(m, Date.parse(a.ultimoPulso) || 0), 0);
  const conSerie = pulso.filter((a) => !a.stale && !a.conRetraso).map((a) => ({ serie: a._serie }));
  const conRet = frescos.filter((a) => a.conRetraso);
  const etqRet = conRet.length ? " + Cursor (datos con ~" + Math.max(1, Math.round(Math.max(...conRet.map((a) => a.retrasoS || 0)) / 3600)) + " h de retraso)" : "";
  const picoRT = picoPulso(conSerie, ahora);
  const proys = proyectosDePulso(docs, ahora);
  return {
    sinDatos: false,
    tokHora: Math.round(tokHora), tokHoraEstimado: Math.round(tokHoraEstimado),
    metodo: frescos.length ? "tiempo real" : yk.metodo,
    etiqueta: frescos.length ? (deYokup.length ? "tiempo real + partes Yokup" : "tiempo real") + etqRet : yk.etiqueta,
    ventanaMin: frescos.length ? 15 : yk.ventanaMin,
    tokUltimos5min: frescos.length ? suma("tokUltimos5min") : null,
    tokUltimos15min: frescos.length ? suma("tokUltimos15min") : null,
    tokUltimaHora: frescos.length ? suma("tokUltimaHora") : null,
    ultimoPulso: ultimo ? new Date(ultimo).toISOString() : null,
    haceS: ultimo ? Math.max(0, Math.round((ahora - ultimo) / 1000)) : null,
    serie60: frescos.length ? seriePorMinuto(conSerie, ahora, 60) : [],
    porAgente, tokHoy,
    pico24h: frescos.length ? Math.max(picoRT || 0, Math.round(tokHora)) : (yk ? yk.pico24h : null),
    porProyecto: proys,
    proyectoTop: proys.length ? proys[0].proyecto : null,
    agentesTiempoReal: vivos.length, agentesParados: pulso.filter((a) => a.stale).map((a) => a.agente),
    agentesConRetraso: conRet.map((a) => ({ agente: a.agente, retrasoS: a.retrasoS, datosHasta: a.datosHasta })), excluidosYokup,
  };
}

/** #8269: equipos que suelen medir y HOY no han mandado ningún pulso: su último pulso es de los 3 días anteriores
 * (Madrid). Un equipo retirado (sin pulso desde hace más) no cuenta, ni uno que pulsa hoy sin agentes que medir. → ["Neo, Trinity (MacStudio)", …] para la
 * «medición parcial» del día y del libro diario. Sin contenido: solo nombres de agente y de equipo. */
export const ESPERA_PULSO_MS = 3 * 24 * 3600 * 1000;
export function sinDatoDePulso(docs, ahora) {
  const out = [];
  for (const doc of docs || []) {
    if (!doc || !doc.maquina || !Number.isFinite(doc.ultimoPulso)) continue;
    if (ahora - doc.ultimoPulso > ESPERA_PULSO_MS) continue;
    if (madrid(doc.ultimoPulso).dia === madrid(ahora).dia) continue;
    const agentes = Object.entries(doc.agentes || {});
    const nombres = [...new Set(agentes.map(([n]) => agenteVisible(n)))].sort();
    out.push((nombres.length ? nombres.join(", ") + " " : "") + "(" + doc.maquina + ")");
  }
  return out.sort();
}

/** #8269: copia sin correos. Los campos email/correo salen a null y cualquier correo dentro de un texto se cambia por
 * «cuenta de <dominio>». Para las respuestas HTTP de /api/consumos (regla: nunca correos de cuentas en una API). */
const CORREO = /[A-Za-z0-9._%+-]+@([A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+)/g;
export function sinCorreos(x) {
  if (typeof x === "string") return x.replace(CORREO, (_, dom) => "cuenta de " + dom.toLowerCase());
  if (Array.isArray(x)) return x.map(sinCorreos);
  if (x && typeof x === "object") {
    const o = {};
    for (const [k, v] of Object.entries(x)) o[k] = /^(email|correo|mail)$/i.test(k) ? null : sinCorreos(v);
    return o;
  }
  return x;
}
