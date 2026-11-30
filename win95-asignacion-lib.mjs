/**
 * win95-asignacion-lib.mjs — asignación de ordenador y agente en Herramientas de la Bandeja
 * de admira.live/windows95 (Carlos t1228u y t1229u, 29-11-2026 16:45 Madrid):
 * «vamos a añadir en Herramientas un sistema para asignar ordenador y agente, por defecto son
 *  MacStudio con Trinity y Neo y MacMini con Oraculo y Morfeo pero se tienen que poder activar
 *  o desactivar y añade MacBookPro14 y MacBookPro16» y «añade si lo asignamos en Desktop App o en CLI».
 *
 * Por defecto (t1227u): las misiones van al MacStudio y al MacMini; los portátiles solo si Carlos
 * los activa. La entrega por defecto es CLI, no la app de escritorio.
 * Un documento en KV (win95:asignacion:v1). Funciones PURAS: el endpoint /api/win95/asignacion
 * (login obligatorio, como /api/win95/sugerencias) pone KV y sesión.
 *
 * Enrutado que SÍ se aplica: «Nuevo mensaje» (POST /api/win95/arquitecto) y el cron del contador
 * de 1 hora no entregan a un ordenador o agente desactivado; si el destino por defecto está apagado
 * pero el mismo DeepAgent está activo en otro ordenador, el cron lo manda allí.
 * Temporizador horario (t1230u): Trinity :00, Neo :15, Oráculo :30, Morfeo :45 (minutos editables;
 * el temporizador se puede apagar). El cron lanza la sugerencia 1 en ese minuto de cada hora, no
 * a la hora de haberse abierto la tanda, y sigue respetando ordenador/agente y CLI o app.
 *
 * Lo que AÚN NO se aplica: los vigilantes de inbox del MacStudio y del MacMini no cambian solos
 * entre CLI y app de escritorio; la preferencia queda escrita en el texto del encargo para que
 * el agente (y, más adelante, el vigilante) la lea.
 */
export const ASIGNACION_URL = "/api/win95/asignacion";
export const KEY_ASIGNACION = "win95:asignacion:v1";
export const ENTREGAS = ["cli", "desktop"];
export const ENTREGA_DEFECTO = "cli";

/** Ordenadores asignables (Carlos t1228u y t468u). maquina = valor de target_machine del bot-inbox.
 * Los 4 pilares (Lab + portátiles) y los 5 sobremesas Windows de la zona interactiva de Planeta.
 * Solo Studio y Mini nacen con asignación de misiones; el resto se puede activar en Herramientas. */
export const ORDENADORES = [
  { id: "macstudio", etiqueta: "MacStudio", maquina: "macstudio", activoDefecto: true, ubicacion: "Lab AdmiraNeXT" },
  { id: "macmini", etiqueta: "MacMini", maquina: "macmini", activoDefecto: true, ubicacion: "Lab AdmiraNeXT" },
  { id: "mbp14", etiqueta: "MacBookPro14", maquina: "macbookpronegro14", activoDefecto: false, ubicacion: "portátil" },
  { id: "mbp16", etiqueta: "MacBookPro16", maquina: "macbookpro16", activoDefecto: false, ubicacion: "portátil" },
  { id: "admiranext01", etiqueta: "AdmiraNeXT01", maquina: "admiranext01", activoDefecto: false, ubicacion: "Planeta" },
  { id: "admiranext02", etiqueta: "AdmiraNeXT02", maquina: "admiranext02", activoDefecto: false, ubicacion: "Planeta" },
  { id: "admiranext03", etiqueta: "AdmiraNeXT03", maquina: "admiranext03", activoDefecto: false, ubicacion: "Planeta" },
  { id: "admiranext04", etiqueta: "AdmiraNeXT04", maquina: "admiranext04", activoDefecto: false, ubicacion: "Planeta" },
  { id: "admiranext05", etiqueta: "AdmiraNeXT05", maquina: "admiranext05", activoDefecto: false, ubicacion: "Planeta" },
];

/** Los 4 DeepAgents de la Bandeja. persona = target_persona del bot-inbox (sin tilde en Oraculo). */
export const AGENTES = [
  { id: "trinity", persona: "Trinity", nombre: "Trinity" },
  { id: "neo", persona: "Neo", nombre: "Neo" },
  { id: "oraculo", persona: "Oraculo", nombre: "Oráculo" },
  { id: "morfeo", persona: "Morfeo", nombre: "Morfeo" },
];

/** Asignaciones activas por defecto (t1227u / t1228u / t1229u). El resto nace desactivado, entrega CLI. */
export const ASIGNACIONES_DEFECTO = [
  { ordenador: "macstudio", agente: "trinity", activo: true, entrega: "cli" },
  { ordenador: "macstudio", agente: "neo", activo: true, entrega: "cli" },
  { ordenador: "macmini", agente: "oraculo", activo: true, entrega: "cli" },
  { ordenador: "macmini", agente: "morfeo", activo: true, entrega: "cli" },
];

const llave = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
export const ordenadorPorId = (id) => {
  const s = String(id || ""), k = llave(s), low = s.toLowerCase();
  return ORDENADORES.find((o) => o.id === low || o.maquina === low || llave(o.etiqueta) === k) || null;
};
export const agentePorId = (id) => AGENTES.find((a) => a.id === llave(id)) || AGENTES.find((a) => llave(a.persona) === llave(id)) || null;
export const entregaDe = (v) => (String(v || "").toLowerCase() === "desktop" ? "desktop" : "cli");
export const destinoId = (agenteId, ordenadorId) => `${String(agenteId || "").toLowerCase()}-${String(ordenadorId || "").toLowerCase()}`;

function defectoDe(ordenadorId, agenteId) {
  return ASIGNACIONES_DEFECTO.find((x) => x.ordenador === ordenadorId && x.agente === agenteId) || { ordenador: ordenadorId, agente: agenteId, activo: false, entrega: ENTREGA_DEFECTO };
}

/** Los 16 destinos posibles (4 agentes × 4 ordenadores). Los 4 de siempre llevan defecto: true. */
export function destinosPosibles() {
  const out = [];
  for (const o of ORDENADORES) {
    for (const a of AGENTES) {
      const def = defectoDe(o.id, a.id);
      out.push({
        id: destinoId(a.id, o.id),
        persona: a.persona,
        nombre: a.nombre,
        maquina: o.maquina,
        equipo: o.etiqueta,
        ordenador: o.id,
        agente: a.id,
        defecto: !!def.activo,
        entrega: def.entrega,
      });
    }
  }
  return out;
}

/** Los 4 destinos históricos, en el mismo orden que DESTINOS_ARQ (Trinity, Neo, Morfeo, Oráculo). */
export function destinosDefecto() {
  const todos = destinosPosibles();
  const orden = ["trinity-macstudio", "neo-macstudio", "morfeo-macmini", "oraculo-macmini"];
  return orden.map((id) => todos.find((d) => d.id === id)).filter(Boolean);
}

export function destinoPorId(id) {
  const k = String(id || "").trim().toLowerCase();
  return destinosPosibles().find((d) => d.id === k) || null;
}

export function configVacia() {
  const asignaciones = {};
  for (const o of ORDENADORES) {
    for (const a of AGENTES) {
      const def = defectoDe(o.id, a.id);
      asignaciones[destinoId(a.id, o.id)] = { activo: !!def.activo, entrega: entregaDe(def.entrega) };
    }
  }
  return {
    v: 1,
    ordenadores: Object.fromEntries(ORDENADORES.map((o) => [o.id, { activo: !!o.activoDefecto }])),
    asignaciones,
    temporizador: temporizadorVacio(),
  };
}

/** Acepta el documento de KV o el cuerpo del POST y lo deja completo (faltantes = predeterminado). */
export function normalizarConfig(c) {
  const base = configVacia();
  const x = c && typeof c === "object" ? c : {};
  const ordSrc = x.ordenadores && typeof x.ordenadores === "object" ? x.ordenadores : {};
  const asgSrc = x.asignaciones && typeof x.asignaciones === "object" ? x.asignaciones : Array.isArray(x.asignaciones) ? null : {};
  const out = { v: 1, ordenadores: { ...base.ordenadores }, asignaciones: { ...base.asignaciones }, temporizador: temporizadorVacio() };
  for (const o of ORDENADORES) {
    const raw = ordSrc[o.id] ?? ordSrc[o.etiqueta] ?? ordSrc[o.maquina];
    if (typeof raw === "boolean") out.ordenadores[o.id] = { activo: raw };
    else if (raw && typeof raw === "object" && typeof raw.activo === "boolean") out.ordenadores[o.id] = { activo: raw.activo };
  }
  const aplicar = (ordenadorId, agenteId, activo, entrega) => {
    const o = ordenadorPorId(ordenadorId), a = agentePorId(agenteId);
    if (!o || !a) return;
    const id = destinoId(a.id, o.id);
    out.asignaciones[id] = {
      activo: activo === undefined ? out.asignaciones[id].activo : !!activo,
      entrega: entrega !== undefined ? entregaDe(entrega) : out.asignaciones[id].entrega,
    };
  };
  if (Array.isArray(x.asignaciones)) {
    for (const f of x.asignaciones) {
      if (!f || typeof f !== "object") continue;
      const dest = destinoPorId(f.destino || f.id);
      aplicar(f.ordenador || f.equipo || (dest && dest.ordenador), f.agente || f.persona || (dest && dest.agente), f.activo, f.entrega);
    }
  } else if (asgSrc) {
    for (const [k, v] of Object.entries(asgSrc)) {
      const dest = destinoPorId(k);
      if (dest && v && typeof v === "object") aplicar(dest.ordenador, dest.agente, v.activo, v.entrega);
      else if (dest && typeof v === "boolean") aplicar(dest.ordenador, dest.agente, v, undefined);
    }
  }
  out.temporizador = normalizarTemporizador(x.temporizador, base.temporizador);
  return out;
}

export function ordenadorActivo(cfg, ordenadorId) {
  const c = normalizarConfig(cfg);
  const o = ordenadorPorId(ordenadorId);
  return !!(o && c.ordenadores[o.id] && c.ordenadores[o.id].activo);
}

export function asignacionDe(cfg, agenteId, ordenadorId) {
  const c = normalizarConfig(cfg);
  const a = agentePorId(agenteId), o = ordenadorPorId(ordenadorId);
  if (!a || !o) return null;
  const id = destinoId(a.id, o.id);
  const asg = c.asignaciones[id] || { activo: false, entrega: ENTREGA_DEFECTO };
  const dest = destinoPorId(id);
  return {
    ...dest,
    activo: !!asg.activo,
    entrega: entregaDe(asg.entrega),
    ordenadorActivo: ordenadorActivo(c, o.id),
    vigente: !!asg.activo && ordenadorActivo(c, o.id),
  };
}

/** ¿Se puede entregar una misión a esta persona en esta máquina? */
export function permitidoLanzar(cfg, persona, maquina) {
  const c = normalizarConfig(cfg);
  const a = agentePorId(persona);
  const o = ORDENADORES.find((x) => x.maquina === String(maquina || "").toLowerCase() || x.id === String(maquina || "").toLowerCase() || llave(x.etiqueta) === llave(maquina)) || null;
  if (!a || !o) return false;
  return !!(asignacionDe(c, a.id, o.id) || {}).vigente;
}

/**
 * Ruta activa de un DeepAgent: el destino por defecto si sigue vigente; si no, el primero
 * vigente en el orden de ORDENADORES (Studio, Mini, MBP14, MBP16). null si no hay ninguno.
 */
export function rutaDePersona(cfg, persona) {
  const c = normalizarConfig(cfg);
  const a = agentePorId(persona);
  if (!a) return null;
  const todos = destinosPosibles().filter((d) => d.agente === a.id);
  const porDefecto = todos.find((d) => d.defecto);
  const vigentes = todos.map((d) => asignacionDe(c, d.agente, d.ordenador)).filter((x) => x && x.vigente);
  if (!vigentes.length) return null;
  const pref = porDefecto && vigentes.find((x) => x.id === porDefecto.id);
  return pref || vigentes[0];
}

/** Destinos vigentes (ordenador ON y agente ON) para el desplegable «Para». */
export function destinosVigentes(cfg) {
  const c = normalizarConfig(cfg);
  const pref = destinosDefecto().map((d) => d.id);
  const todos = destinosPosibles().map((d) => asignacionDe(c, d.agente, d.ordenador)).filter((x) => x && x.vigente);
  const peso = (id) => { const i = pref.indexOf(id); return i >= 0 ? i : 100 + id; };
  return todos.sort((a, b) => peso(a.id) - peso(b.id) || a.id.localeCompare(b.id));
}

export function etiquetaDestinoAsig(d) {
  if (!d) return "";
  const ent = d.entrega === "desktop" ? "app de escritorio" : "CLI";
  return `${d.nombre} · ${d.equipo} · ${ent}`;
}

/** Lo que ve el navegador (sin datos internos). */
export function resumenAsignacion(cfg) {
  const c = normalizarConfig(cfg);
  return {
    ok: true,
    ordenadores: ORDENADORES.map((o) => ({
      id: o.id,
      etiqueta: o.etiqueta,
      maquina: o.maquina,
      ubicacion: o.ubicacion || "",
      activo: !!(c.ordenadores[o.id] && c.ordenadores[o.id].activo),
      agentes: AGENTES.map((a) => {
        const asg = asignacionDe(c, a.id, o.id);
        return { id: a.id, persona: a.persona, nombre: a.nombre, destino: asg.id, activo: asg.activo, entrega: asg.entrega, vigente: asg.vigente };
      }),
    })),
    destinos: destinosVigentes(c).map((d) => ({ id: d.id, nombre: d.nombre, equipo: d.equipo, persona: d.persona, maquina: d.maquina, entrega: d.entrega, etiqueta: etiquetaDestinoAsig(d) })),
    temporizador: {
      activo: !!c.temporizador.activo,
      minutos: Object.fromEntries(AGENTES.map((a) => [a.persona, c.temporizador.minutos[a.persona]])),
      agentes: AGENTES.map((a) => ({ id: a.id, persona: a.persona, nombre: a.nombre, minuto: c.temporizador.minutos[a.persona] })),
    },
    nota: "El «Nuevo mensaje» y el temporizador horario no entregan a un ordenador o agente desactivado. El cron lanza la sugerencia 1 en el minuto de cada DeepAgent (por defecto Trinity :00, Neo :15, Oráculo :30, Morfeo :45). Los vigilantes aún no cambian solos entre CLI y app de escritorio; la preferencia queda en el encargo.",
  };
}

export const esEntregaDesktop = (d) => !!(d && d.entrega === "desktop");

/** Minuto de cada hora (Madrid) en el que el cron lanza sola la sugerencia 1 (Carlos t1230u). */
export const MINUTOS_DEFECTO = { Trinity: 0, Neo: 15, Oraculo: 30, Morfeo: 45 };
export function temporizadorVacio() {
  return { activo: true, minutos: { ...MINUTOS_DEFECTO } };
}
export function normalizarMinuto(v, fallback = 0) {
  const n = Number(v);
  if (Number.isInteger(n) && n >= 0 && n <= 59) return n;
  const f = Number(fallback);
  return Number.isInteger(f) && f >= 0 && f <= 59 ? f : 0;
}
export function normalizarTemporizador(x, base) {
  const b = base && typeof base === "object" ? base : temporizadorVacio();
  const src = x && typeof x === "object" ? x : {};
  const minsIn = src.minutos && typeof src.minutos === "object" ? src.minutos : {};
  const minutos = { ...MINUTOS_DEFECTO, ...(b.minutos || {}) };
  for (const a of AGENTES) {
    const raw = minsIn[a.persona] ?? minsIn[a.nombre] ?? minsIn[a.id] ?? minsIn[a.persona.toLowerCase()];
    if (raw !== undefined && raw !== null && raw !== "") minutos[a.persona] = normalizarMinuto(raw, minutos[a.persona]);
  }
  const activo = typeof src.activo === "boolean" ? src.activo : (b.activo !== false);
  return { activo, minutos };
}
export function temporizadorActivo(cfg) {
  return normalizarConfig(cfg).temporizador.activo !== false;
}
export function minutoDe(cfg, persona) {
  const c = normalizarConfig(cfg);
  const a = agentePorId(persona);
  if (!a) return 0;
  return normalizarMinuto(c.temporizador.minutos[a.persona], MINUTOS_DEFECTO[a.persona]);
}

function partesMadrid(ms) {
  const p = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Madrid", year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
  }).formatToParts(new Date(ms));
  const g = (t) => Number((p.find((x) => x.type === t) || {}).value);
  return { y: g("year"), mo: g("month"), d: g("day"), h: g("hour"), mi: g("minute"), s: g("second") };
}
function madridAMs(y, mo, d, h, mi, s = 0) {
  const corte = `${String(y).padStart(4, "0")}-${String(mo).padStart(2, "0")}-${String(d).padStart(2, "0")}T${String(h).padStart(2, "0")}:${String(mi).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  for (const off of ["+01:00", "+02:00"]) {
    const ms = Date.parse(corte + off);
    if (!Number.isFinite(ms)) continue;
    const p = partesMadrid(ms);
    if (p.y === y && p.mo === mo && p.d === d && p.h === h && p.mi === mi && p.s === s) return ms;
  }
  return Date.parse(corte + "+01:00");
}
/** Próxima ocurrencia del minuto (0-59) en Europe/Madrid, estrictamente después de `desde`. */
export function siguienteSlot(minuto, desde) {
  const slot = normalizarMinuto(minuto, 0);
  const t0 = Number(desde);
  const p = partesMadrid(t0);
  const este = madridAMs(p.y, p.mo, p.d, p.h, slot, 0);
  if (este > t0) return este;
  for (let i = 1; i <= 4; i++) {
    const p2 = partesMadrid(este + i * 3600e3 + 1000);
    const n = madridAMs(p2.y, p2.mo, p2.d, p2.h, slot, 0);
    if (n > t0) return n;
  }
  return t0 + 3600e3;
}

export function etiquetaMinuto(m) {
  return ":" + String(normalizarMinuto(m, 0)).padStart(2, "0");
}
