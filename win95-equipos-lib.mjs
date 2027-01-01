/**
 * win95-equipos-lib.mjs — ¿qué equipos de AdmiraNeXT están en línea y qué agentes corren en cada uno?
 * Grupo «Fuera de línea x/y» del ICQGram de admira.live/win95 (Carlos t1421u, 28-11-2026 20:48).
 *
 * Los 13 equipos son la lista corregida de Carlos (t1422u, y = 13), en 4 grupos:
 *   Pilares AdmiraNeXT Lab: MacStudio, MacMini · Pilares portátiles: MBP14, MBP16 ·
 *   Superordenadores: AdmiraNeXT01…05 · MacBook Air: Rosa, Crema, Plata (= MacBookAir16plata, «MABPlata»), Azul.
 * Control remoto (t1422u): cada equipo lleva `control` = {id, disponible, motivo}. `id` es el id del registro de la flota
 * (el mismo que usa admira.live/control: /control/?rc=<id>); sin entrada en el registro → no hay ruta y se dice;
 * fuera de línea → no disponible («el control remoto necesita el equipo despierto», igual que /control).
 * Estado SOLO con datos reales, nunca inventado:
 *   · latido de presencia (bot.yokup.com/api/presence): cualquier latido < 8 min en esa máquina = en línea
 *     (agente activo, AGENT_ONLINE de /control; el umbral estricto de 3 min, PRESENCE_FRESH, queda contenido en este);
 *   · registro de la flota (fleet.yokup.com/machines): lastSeen < 5 min = en línea (FLEET_FRESH de /control).
 *   Si ninguna fuente tiene señal fresca pero sí hay alguna señal vieja, es «fuera de línea» con su último latido.
 *   Si ninguna fuente conoce el equipo: «sin dato» (se cuenta como no accesible, y se dice).
 * Agentes por equipo: los de los latidos de presencia con < 8 min (agente activo, como /control) SOLO si el equipo está en línea
 * (un equipo fuera de línea no «corre» nada: se enseñan como «último» con su antigüedad). Sin latidos: «sin agente registrado». Nada de agentes fijos.
 * Runtimes (Claude, Codex, Grok Bot) y si están en app de escritorio o CLI salen del campo runtime/host del mismo latido, sin inventar nombres.
 * Solo nombres, estados y horas: ni IPs, ni FQDN, ni textos libres de foco.
 */
export const FRESCO_PRESENCIA_S = 180;
export const FRESCO_REGISTRO_S = 300;
export const ACTIVO_AGENTE_S = 480;

/** Lista canónica (orden de Carlos). alias = claves normalizadas (minúsculas, sin «admira-» ni signos) de id, nombre o fqdn. */
export const GRUPOS = ["Pilares AdmiraNeXT Lab", "Pilares portátiles", "Superordenadores", "MacBook Air"];
export const EQUIPOS = [
  { id: "macstudio", etiqueta: "MacStudio", grupo: 0, alias: ["macstudio"] },
  { id: "macmini", etiqueta: "MacMini", grupo: 0, alias: ["macmini", "macminicarlos"] },
  { id: "mbp14", etiqueta: "MBP14", grupo: 1, alias: ["macbookpronegro14", "macbookpro14", "mbp14"] },
  { id: "mbp16", etiqueta: "MBP16", grupo: 1, alias: ["macbookpro16", "mbp16"] },
  ...Array.from({ length: 5 }, (_, i) => {
    const n = String(i + 1).padStart(2, "0");
    return { id: "admiranext" + n, etiqueta: "AdmiraNeXT" + n, grupo: 2, alias: ["admiranext" + n].concat(n === "01" ? ["metahuman"] : []) };
  }),
  { id: "mbarosa", etiqueta: "MBARosa", grupo: 3, alias: ["macbookairrosa", "mbarosa"] },
  { id: "mbacrema", etiqueta: "MBACrema", grupo: 3, alias: ["macbookaircrema", "mbacrema"] },
  // MacBookAir16plata: el registro la llama «MacBook Air 16 (DG)» con fqdn macbookair16plata y «MacBookAirPlata» aparte.
  { id: "mbaplata", etiqueta: "MBAPlata", grupo: 3, alias: ["macbookairplata", "macbookair16plata", "macbookair16", "mbaplata", "mabplata"] },
  { id: "mbaazul", etiqueta: "MBAAzul", grupo: 3, alias: ["macbookairazul", "mbaazul"] },
];

export const clave = (s) => String(s == null ? "" : s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
  .replace(/\.local$/, "").replace(/^admira-?/, "").replace(/[^a-z0-9]/g, "");
const PORCLAVE = new Map();
for (const e of EQUIPOS) for (const a of e.alias) PORCLAVE.set(clave(a), e.id);
// «admiranext01» empieza por admira: la clave canónica se calcula igual, así que se añade también sin quitar el prefijo.
for (const e of EQUIPOS) if (e.id.startsWith("admiranext")) PORCLAVE.set(e.id, e.id);
export const equipoDe = (...nombres) => { for (const n of nombres) { const k = clave(n); if (k && PORCLAVE.has(k)) return PORCLAVE.get(k); } return null; };

const AGENTES = ["Neo", "Morfeo", "Trinity", "Oráculo", "Smith", "Merovingio", "Niobe", "Cypher", "Link", "WhiteRabbit", "Lucas", "Switch", "Mouse", "Arquitecto", "Persefone", "Seraph"];
const sinTilde = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
/** «NeoMBP16» → Neo, «Oraculo» → Oráculo. Devuelve null si no es un agente conocido (no se inventan nombres). */
export function agenteDe(persona) {
  const p = sinTilde(persona).replace(/[^a-z0-9]/g, "");
  if (!p) return null;
  const hit = AGENTES.filter((a) => p === sinTilde(a) || p.startsWith(sinTilde(a))).sort((a, b) => b.length - a.length)[0];
  return hit || null;
}
/** Claude / Codex / Grok Bot a partir del runtime (o persona si solo viene eso). host/focus dicen si es CLI o app. null si no se reconoce. */
export function runtimeDe(runtime, persona, host, focus) {
  const r = sinTilde(runtime).replace(/[^a-z0-9]/g, "");
  const p = sinTilde(persona).replace(/[^a-z0-9]/g, "");
  let nombre = null;
  if (r === "claude" || p === "claude") nombre = "Claude";
  else if (r === "codex" || r === "chatgpt" || p === "codex") nombre = "Codex";
  else if (r === "grok" || r === "grokbot" || p === "grok" || p === "grokbot") nombre = "Grok Bot";
  if (!nombre) return null;
  const h = sinTilde([host, focus].filter(Boolean).join(" "));
  let superficie = "";
  if (/\bcli\b/.test(h) || r.endsWith("cli") || sinTilde(host).replace(/[^a-z0-9]/g, "") === "cli") superficie = "cli";
  else if (/\bapp\b/.test(h) || /escritorio|desktop/.test(h) || sinTilde(host).replace(/[^a-z0-9]/g, "") === "app") superficie = "desktop";
  return { runtime: nombre, superficie };
}
const seg = (v) => { const n = Number(v); return Number.isFinite(n) && n > 0 ? (n > 1e12 ? Math.floor(n / 1000) : Math.floor(n)) : 0; };

/**
 * @param {{presence?:object[], ahoraS:number, registro?:object[], presenciaOk?:boolean, registroOk?:boolean}} p
 * @returns {{ok:boolean, total:number, enLinea:number, fueraDeLinea:number, sinDato:number, equipos:object[], fuentes:object, generado:number}}
 */
export function equipos({ presence = [], registro = [], ahoraS, presenciaOk = true, registroOk = true } = {}) {
  const ahora = ahoraS || Math.floor(Date.now() / 1000);
  const por = new Map(EQUIPOS.map((e) => [e.id, { presencia: 0, registro: 0, regId: null, agentes: new Map(), runtimes: new Map(), fuentes: new Set() }]));
  for (const p of presence || []) {
    const id = equipoDe(p && p.machine);
    if (!id) continue;
    const d = por.get(id), t = seg(p.updated);
    if (!t) continue;
    d.presencia = Math.max(d.presencia, t); d.fuentes.add("latido de presencia");
    const ag = agenteDe(p.persona);
    if (ag) d.agentes.set(ag, Math.max(d.agentes.get(ag) || 0, t));
    const rt = runtimeDe(p && p.runtime, p && p.persona, p && (p.host || p.surface || p.superficie), p && p.focus);
    if (rt) {
      const key = rt.runtime + "\t" + (rt.superficie || "");
      const prev = d.runtimes.get(key);
      d.runtimes.set(key, { ...rt, t: Math.max(prev ? prev.t : 0, t) });
    }
  }
  for (const m of registro || []) {
    const id = equipoDe(m && m.id, m && m.name, m && m.fqdn);
    if (!id) continue;
    const d = por.get(id), t = seg(m.lastSeen);
    if (!t) continue;
    if (t >= d.registro && m && m.id) d.regId = String(m.id);   // si hay varias fichas del mismo equipo, la más reciente
    d.registro = Math.max(d.registro, t); d.fuentes.add("registro de la flota");
  }
  const lista = EQUIPOS.map((e) => {
    const d = por.get(e.id);
    const latP = d.presencia ? ahora - d.presencia : null, latR = d.registro ? ahora - d.registro : null;
    // Mismas señales que admira.live/control (t1423u): agente con latido < 8 min (viaAgent), latido < 3 min (viaPresence) o registro < 5 min (viaFleet).
    // Falta la sonda SSH del hub y su gracia de 90 s, que no son públicas: por eso un equipo puede verse un momento distinto en cada sitio.
    const enLinea = (latP !== null && (latP < FRESCO_PRESENCIA_S || latP < ACTIVO_AGENTE_S)) || (latR !== null && latR < FRESCO_REGISTRO_S);
    const ultimo = Math.max(d.presencia, d.registro);
    const estado = enLinea ? "en-linea" : ultimo ? "fuera" : "sin-dato";
    const activos = [], vistos = [];
    for (const [a, t] of [...d.agentes].sort((x, y) => y[1] - x[1])) (enLinea && ahora - t < ACTIVO_AGENTE_S ? activos : vistos).push({ agente: a, haceS: Math.max(0, ahora - t) });
    const rtActivos = [], rtVistos = [];
    const rtLista = [...d.runtimes.values()].sort((x, y) => y.t - x.t);
    for (const r of rtLista) (enLinea && ahora - r.t < ACTIVO_AGENTE_S ? rtActivos : rtVistos).push({ runtime: r.runtime, superficie: r.superficie || "", haceS: Math.max(0, ahora - r.t) });
    const control = !d.regId
      ? { id: null, disponible: false, motivo: registroOk ? "sin ruta de control: no figura en la flota de /control" : "sin ruta de control: no ha llegado el registro de la flota" }
      : enLinea ? { id: d.regId, disponible: true, motivo: "" }
        : { id: d.regId, disponible: false, motivo: "fuera de línea: necesita el equipo despierto" };
    return { id: e.id, etiqueta: e.etiqueta, grupo: e.grupo, grupoNombre: GRUPOS[e.grupo], control, estado, haceS: ultimo ? Math.max(0, ahora - ultimo) : null,
      agentes: activos.map((x) => x.agente), ultimosAgentes: activos.length ? [] : vistos.map((x) => x.agente),
      agentesHaceS: activos.length ? null : (vistos[0] ? vistos[0].haceS : null),
      runtimes: rtActivos, ultimosRuntimes: rtActivos.length ? [] : rtVistos,
      fuentes: [...d.fuentes] };
  });
  const enLinea = lista.filter((e) => e.estado === "en-linea").length;
  const sinDato = lista.filter((e) => e.estado === "sin-dato").length;
  return { ok: presenciaOk || registroOk, grupos: GRUPOS, total: lista.length, enLinea, fueraDeLinea: lista.length - enLinea, sinDato, equipos: lista,
    fuentes: { presencia: !!presenciaOk, registro: !!registroOk }, generado: ahora };
}
