/**
 * win95-ver-agentes-lib.mjs — vista sencilla «Ordenadores y agentes» en Ver de la Bandeja
 * de admira.live/windows95 (Carlos t1233u, 29-11-2026 18:19 Madrid):
 * «ahora en ver tenemos que tener los ordenadores con los agentes y una visión muy sencilla
 *  para saber donde se está ejecutando un agente (que ordenador y si en cli o desktop app)
 *  y en que misión está».
 *
 * Combina la asignación de Herramientas (/api/win95/asignacion) con el estado real de los
 * encargos (in_progress / ack). No inventa estados: si el sitio o la entrega no se pueden
 * confirmar en el encargo, se etiquetan como «asignado»; si vienen del encargo vivo,
 * «confirmado». Un agente sin misión en curso se marca «sin misión en curso»; si no tiene
 * ruta vigente, «desactivado».
 *
 * Funciones PURAS: el endpoint GET /api/win95/ver-agentes (login obligatorio) lee KV y la
 * bandeja. El texto crudo del encargo no viaja al cliente, solo un título corto saneado.
 */
import { fechaMadrid, horaMadrid } from "./win95-comunicaciones-lib.mjs";
import { titularCorto, normalizarEncargo, ESTADO_ES } from "./win95-misiones-lib.mjs";
import {
  ORDENADORES, AGENTES, normalizarConfig, rutaDePersona, destinosPosibles, ordenadorPorId, entregaDe, asignacionDe, destinoId,
} from "./win95-asignacion-lib.mjs";
import { appDePersona, bolaProceso, procesoDe, procesoGrok, bolaGrok, GROK_BOT } from "./win95-control-lib.mjs";

export const VER_AGENTES_URL = "/api/win95/ver-agentes";

export const ESTADO_AGENTE_ES = {
  desactivado: "desactivado",
  libre: "sin misión en curso",
  aceptada: "aceptada, aún no en curso",
  en_curso: "en curso",
};

export function etiquetaEntrega(e) {
  if (e === "desktop") return "app de escritorio";
  if (e === "cli") return "CLI";
  return "";
}

function acortaVista(s, max = 72) {
  s = String(s || "").replace(/\s+/g, " ").trim();
  if (s.length <= max) return s;
  return s.slice(0, max - 1).replace(/\s+\S*$/, "").replace(/[.,;:]+$/, "") + "…";
}

/** Título corto del encargo, sin inventar: quita la marca del Arquitecto y, si hay, el texto tras «:». */
export function tituloVista(texto, estado) {
  let t = String(texto || "");
  t = t.replace(/^\s*\[win95-arquitecto\]\s*/i, "");
  t = t.replace(/^\s*\((?:auto|⏱)[^)]*\)\s*/i, "");
  const first = (t.split(/\n/).map((s) => s.trim()).find((s) => s && !/^(———|CÓMO DEVOLVERLA|Entrega pedida|Sin secretos|Lanzada sola)/i.test(s)) || "");
  const colon = first.match(/:\s+(.{12,})$/);
  if (colon) return acortaVista(colon[1]);
  const via = titularCorto(t, estado);
  if (via && via !== "misión en curso") return via;
  return acortaVista(first) || "misión en curso";
}

/** Entrega anotada en el encargo (texto «Entrega pedida: …» o campo entrega). null si no consta. */
export function entregaDeEncargo(raw) {
  if (raw && typeof raw === "object") {
    const campo = raw.entrega || raw.entrega_pedida || raw.delivery;
    if (campo === "cli" || campo === "desktop") return campo;
    if (typeof campo === "string" && /escritorio|desktop/i.test(campo)) return "desktop";
    if (typeof campo === "string" && /^cli$/i.test(campo.trim())) return "cli";
  }
  const t = String((raw && (raw.texto || raw.text)) || raw || "");
  const m = t.match(/Entrega pedida:\s*(CLI|app de escritorio)/i);
  if (!m) return null;
  return /escritorio/i.test(m[1]) ? "desktop" : "cli";
}

function aMs(v) {
  if (v == null || v === "") return 0;
  const n = Date.parse(v);
  if (Number.isFinite(n)) return n;
  const x = Number(v);
  if (Number.isFinite(x) && x > 0) return x < 1e12 ? x * 1000 : x;
  return 0;
}

function prepararEncargo(raw) {
  const n = normalizarEncargo(raw);
  if (!n) return null;
  const inicio = aMs(raw && (raw.in_progress_at || raw.inProgressAt)) || n.acuseMs || 0;
  n.inicioMs = n.estado === "in_progress" ? (inicio || 0) : (n.estado === "ack" ? (n.acuseMs || 0) : 0);
  n.entrega = entregaDeEncargo(raw);
  return n;
}

export const ANTIGUEDAD_MS = 24 * 3600e3;

function recenciaDe(e) {
  return (e && (e.inicioMs || e.cuandoMs)) || 0;
}

export function esEncargoAntiguo(e, ahora = Date.now()) {
  const r = recenciaDe(e);
  return !!(r && (ahora - r) > ANTIGUEDAD_MS);
}

/**
 * Misión actual: el in_progress (o ack) más reciente y de menos de 24 h.
 * Los in_progress/ack más viejos, o los sustituidos por uno más reciente, van a «antiguos».
 */
export function clasificarMisiones(encargos, ahora = Date.now()) {
  const peso = { in_progress: 2, ack: 1 };
  const list = (encargos || []).map(prepararEncargo).filter((e) => e && peso[e.estado]);
  const ord = (a, b) => (peso[b.estado] || 0) - (peso[a.estado] || 0) || recenciaDe(b) - recenciaDe(a) || (b.encargo || 0) - (a.encargo || 0);
  const frescos = list.filter((e) => !esEncargoAntiguo(e, ahora)).sort(ord);
  const antiguos = list.filter((e) => esEncargoAntiguo(e, ahora)).sort(ord);
  return { actual: frescos[0] || null, antiguos };
}

/** Misión en la que está ahora: in_progress fresco; si no, ack fresco. Nunca pending, blocked ni >24 h. */
export function misionEnCurso(encargos, ahora = Date.now()) {
  return clasificarMisiones(encargos, ahora).actual;
}

/** ¿Se puede dar por confirmado que corre en esa máquina? No, si el ordenador está apagado o el agente desactivado ahí. */
export function lugarConfirmable(cfg, persona, maquina) {
  const c = normalizarConfig(cfg);
  const pc = ordenadorPorId(maquina);
  if (!pc) return { ok: false, motivo: "maquina_desconocida" };
  if (!(c.ordenadores[pc.id] && c.ordenadores[pc.id].activo)) return { ok: false, motivo: "ordenador_apagado", ordenador: pc };
  const asg = asignacionDe(c, persona, pc.id);
  if (!asg || !asg.activo) return { ok: false, motivo: "agente_desactivado", ordenador: pc };
  return { ok: true, ordenador: pc };
}

function destinoDefectoDe(agenteId) {
  return destinosPosibles().find((d) => d.agente === agenteId && d.defecto) || null;
}

function resMision(mis) {
  if (!mis) return null;
  return {
    encargo: mis.encargo,
    etiqueta: mis.etiqueta,
    titulo: tituloVista(mis.texto, mis.estado),
    estado: mis.estado,
    estado_es: ESTADO_ES[mis.estado] || mis.estado,
    desdeMs: mis.inicioMs || 0,
    desde: mis.inicioMs ? (fechaMadrid(mis.inicioMs) + " " + horaMadrid(mis.inicioMs)) : "",
    maquina: mis.maquina || "",
    entrega: mis.entrega || null,
  };
}

export function construirAgente(cfg, persona, encargos, ahora = Date.now(), latidos = {}) {
  const c = normalizarConfig(cfg);
  const a = AGENTES.find((x) => x.persona === persona) || AGENTES.find((x) => x.id === String(persona || "").toLowerCase());
  if (!a) return null;
  const ruta = rutaDePersona(c, a.persona);
  const def = destinoDefectoDe(a.id);
  const { actual: mis, antiguos } = clasificarMisiones(encargos, ahora);
  const juicio = mis && mis.maquina ? lugarConfirmable(c, a.persona, mis.maquina) : null;
  const confPc = juicio && juicio.ok ? juicio.ordenador : null;
  const desactivado = !(ruta && ruta.vigente);
  let estado = "desactivado";
  if (confPc && mis && mis.estado === "in_progress") estado = "en_curso";
  else if (confPc && mis && mis.estado === "ack") estado = "aceptada";
  else if (ruta && ruta.vigente) estado = "libre";
  const entregaAsig = ruta ? entregaDe(ruta.entrega) : null;
  const entregaConf = mis && mis.entrega ? mis.entrega : null;
  const pcAsig = (ruta && ruta.ordenador) || (def && def.ordenador) || (confPc && confPc.id);
  const proceso = procesoDe(latidos, a.persona, pcAsig);
  let bola = "amarillo";
  if (desactivado) bola = "rojo";
  else {
    const bp = bolaProceso(proceso, entregaAsig);
    if (bp === "verde") bola = "verde";
    else if (bp === "rojo") bola = "rojo";
    else if (confPc && mis && mis.estado === "in_progress") bola = "verde";
  }
  const avisoLugar = (juicio && !juicio.ok && juicio.motivo === "ordenador_apagado")
    ? "el encargo apunta a un ordenador apagado"
    : ((juicio && !juicio.ok && juicio.motivo === "agente_desactivado") ? "el encargo apunta a un agente desactivado en ese ordenador" : "");
  const destinoEncargo = ruta && ruta.vigente
    ? { id: ruta.id || destinoId(a.id, ruta.ordenador), persona: a.persona, equipo: ruta.equipo, maquina: ruta.maquina, entrega: entregaAsig }
    : null;
  return {
    id: a.id,
    persona: a.persona,
    nombre: a.nombre,
    desactivado,
    bola,
    bola_es: bola === "verde" ? (desactivado ? "encendido" : ((proceso.cli === "abierto" || proceso.desktop === "abierto") ? "encendido" : "en curso, confirmado")) : (bola === "rojo" ? (desactivado ? "apagado o desactivado" : "apagado") : "no se sabe"),
    asignado: ruta ? {
      ordenador: ruta.ordenador,
      equipo: ruta.equipo,
      maquina: ruta.maquina,
      entrega: entregaAsig,
    } : (def ? {
      ordenador: def.ordenador,
      equipo: def.equipo,
      maquina: def.maquina,
      entrega: entregaDe(def.entrega),
    } : null),
    confirmado: confPc ? {
      ordenador: confPc.id,
      equipo: confPc.etiqueta,
      maquina: mis.maquina,
      entrega: entregaConf,
    } : null,
    certezaLugar: confPc ? "confirmado" : (ruta && ruta.vigente ? "asignado" : null),
    certezaEntrega: entregaConf && confPc ? "confirmado" : (ruta && ruta.vigente && entregaAsig ? "asignado" : null),
    estado,
    estado_es: ESTADO_AGENTE_ES[estado],
    mision: resMision(mis),
    antiguos: (antiguos || []).map((e) => ({ ...resMision(e), antiguo: true, estado_es: "encargo antiguo sin cerrar" })),
    avisoLugar,
    puedeEncargar: !!destinoEncargo,
    puedeAbrir: !!destinoEncargo,
    puedeCerrar: !!destinoEncargo,
    destinoEncargo,
    app: appDePersona(a.persona),
    proceso,
  };
}


/** Entrega por defecto de Abrir/Cerrar: la que está realmente abierta o cerrada, no solo la asignación (t1239u). */
export function modoControl(proceso = {}, asignada = "cli", accion = "cerrar") {
  const asg = asignada === "desktop" ? "desktop" : "cli";
  const cli = proceso && proceso.cli === "abierto";
  const desk = proceso && proceso.desktop === "abierto";
  if (accion === "cerrar") {
    if (desk && !cli) return "desktop";
    if (cli && !desk) return "cli";
    return asg;
  }
  if (!desk && cli) return "desktop";
  if (desk && !cli) return "cli";
  return asg;
}

export function construirGrok(ordenadorId, latidos = {}) {
  const o = ordenadorPorId(ordenadorId);
  if (!o) return null;
  const proceso = procesoGrok(latidos, o.id);
  const bola = bolaGrok(proceso);
  const abierto = proceso.grokbot === "abierto";
  const cerrado = proceso.grokbot === "cerrado";
  return {
    id: GROK_BOT.id,
    persona: GROK_BOT.persona,
    nombre: GROK_BOT.nombre,
    esGrokBot: true,
    bola,
    bola_es: abierto ? "encendido" : (cerrado ? "apagado" : "no se sabe"),
    estado_es: abierto ? "app abierta" : (cerrado ? "app cerrada" : "no se sabe"),
    puedeAbrir: true,
    puedeCerrar: true,
    puedeEncargar: false,
    app: "grokbot",
    proceso,
    destinoEncargo: {
      id: "grokbot-" + o.id,
      persona: GROK_BOT.persona,
      equipo: o.etiqueta,
      maquina: o.id,
      entrega: "desktop",
    },
  };
}

function apareceEn(ag, ordenadorId) {
  if (ag.asignado && ag.asignado.ordenador === ordenadorId) return true;
  if (ag.confirmado && ag.confirmado.ordenador === ordenadorId) return true;
  return false;
}

export const ESTADO_VIVO_ES = {
  "en-linea": "en línea",
  "fuera": "fuera de línea",
  "sin-dato": "sin datos",
};

/** Estado en vivo a partir de /api/win95/equipos (latido de presencia + registro de la flota). No se inventa: sin ficha o sin flota = «sin datos». */
export function vivoDe(flota, id, ahora = Date.now()) {
  const lista = (flota && Array.isArray(flota.equipos)) ? flota.equipos : (Array.isArray(flota) ? flota : []);
  const e = lista.find((x) => x && x.id === id) || null;
  if (!e) {
    return { estado: "sin-dato", estado_es: ESTADO_VIVO_ES["sin-dato"], haceS: null, hora: "", agentes: [], ultimosAgentes: [], fuentes: [] };
  }
  const estado = (e.estado === "en-linea" || e.estado === "fuera") ? e.estado : "sin-dato";
  const haceS = e.haceS == null || e.haceS === "" ? null : Number(e.haceS);
  const ms = (haceS != null && Number.isFinite(haceS)) ? (ahora - haceS * 1000) : null;
  const hora = ms != null ? (fechaMadrid(ms) + " " + horaMadrid(ms)) : "";
  return {
    estado,
    estado_es: ESTADO_VIVO_ES[estado],
    haceS: (haceS != null && Number.isFinite(haceS)) ? Math.max(0, Math.floor(haceS)) : null,
    hora,
    agentes: Array.isArray(e.agentes) ? e.agentes : [],
    ultimosAgentes: Array.isArray(e.ultimosAgentes) ? e.ultimosAgentes : [],
    fuentes: Array.isArray(e.fuentes) ? e.fuentes : [],
  };
}

function bolaVivo(estado) {
  if (estado === "en-linea") return { bola: "verde", bola_es: ESTADO_VIVO_ES["en-linea"] };
  if (estado === "fuera") return { bola: "rojo", bola_es: ESTADO_VIVO_ES["fuera"] };
  return { bola: "amarillo", bola_es: ESTADO_VIVO_ES["sin-dato"] };
}

export function construirVista({ asignacion, bandejas = {}, ahora = Date.now(), aviso = "", latidos = {}, flota = null } = {}) {
  const cfg = normalizarConfig(asignacion);
  const agentes = AGENTES.map((a) => {
    const items = (bandejas && (bandejas[a.persona] || bandejas[a.nombre] || bandejas[a.id])) || [];
    return construirAgente(cfg, a.persona, items, ahora, latidos);
  });
  const ordenadores = ORDENADORES.map((o) => {
    const activo = !!(cfg.ordenadores[o.id] && cfg.ordenadores[o.id].activo);
    const vivo = vivoDe(flota, o.id, ahora);
    const { bola, bola_es } = bolaVivo(vivo.estado);
    const lista = agentes.filter((ag) => apareceEn(ag, o.id)).map((ag) => {
      const aqui = (ag.confirmado && ag.confirmado.ordenador === o.id)
        ? "confirmado"
        : ((ag.asignado && ag.asignado.ordenador === o.id) ? "asignado" : null);
      return { ...ag, aqui };
    });
    return {
      id: o.id, etiqueta: o.etiqueta, maquina: o.maquina, ubicacion: o.ubicacion || "",
      activo, asignacion_es: activo ? "asignación activa" : "sin asignación de misiones",
      bola, bola_es, vivo, agentes: lista, agentesVivos: vivo.agentes, grokbot: construirGrok(o.id, latidos),
    };
  });
  return {
    ok: true,
    generado: ahora,
    aviso: String(aviso || ""),
    ordenadores,
    agentes,
    nota: "El estado en vivo (en línea / fuera de línea / sin datos) sale del latido de presencia y del registro de la flota, con la hora de Madrid del último latido; no se confunde con la asignación de misiones de Herramientas. El lugar y la entrega «confirmados» salen del encargo en curso de menos de 24 h, y nunca en un ordenador con la asignación apagada. Si solo consta la asignación de Herramientas, se etiqueta «asignado». Los vigilantes aún pueden no cambiar solos entre CLI y app de escritorio.",
  };
}
