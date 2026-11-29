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
  ORDENADORES, AGENTES, normalizarConfig, rutaDePersona, destinosPosibles, ordenadorPorId, entregaDe,
} from "./win95-asignacion-lib.mjs";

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

/** Misión en la que está ahora: in_progress; si no, ack. Nunca pending ni blocked. */
export function misionEnCurso(encargos) {
  const list = (encargos || []).map(prepararEncargo).filter(Boolean);
  const peso = { in_progress: 2, ack: 1 };
  const cur = list.filter((e) => peso[e.estado]).sort((a, b) =>
    (peso[b.estado] || 0) - (peso[a.estado] || 0)
    || (b.inicioMs || 0) - (a.inicioMs || 0)
    || (b.encargo || 0) - (a.encargo || 0));
  return cur[0] || null;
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

export function construirAgente(cfg, persona, encargos) {
  const c = normalizarConfig(cfg);
  const a = AGENTES.find((x) => x.persona === persona) || AGENTES.find((x) => x.id === String(persona || "").toLowerCase());
  if (!a) return null;
  const ruta = rutaDePersona(c, a.persona);
  const def = destinoDefectoDe(a.id);
  const mis = misionEnCurso(encargos);
  const confPc = mis && mis.maquina ? ordenadorPorId(mis.maquina) : null;
  let estado = "desactivado";
  if (mis && mis.estado === "in_progress") estado = "en_curso";
  else if (mis && mis.estado === "ack") estado = "aceptada";
  else if (ruta && ruta.vigente) estado = "libre";
  const entregaAsig = ruta ? entregaDe(ruta.entrega) : null;
  const entregaConf = mis && mis.entrega ? mis.entrega : null;
  return {
    id: a.id,
    persona: a.persona,
    nombre: a.nombre,
    desactivado: !(ruta && ruta.vigente),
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
    certezaEntrega: entregaConf ? "confirmado" : (ruta && ruta.vigente && entregaAsig ? "asignado" : null),
    estado,
    estado_es: ESTADO_AGENTE_ES[estado],
    mision: resMision(mis),
  };
}

function apareceEn(ag, ordenadorId) {
  if (ag.asignado && ag.asignado.ordenador === ordenadorId) return true;
  if (ag.confirmado && ag.confirmado.ordenador === ordenadorId) return true;
  return false;
}

export function construirVista({ asignacion, bandejas = {}, ahora = Date.now(), aviso = "" } = {}) {
  const cfg = normalizarConfig(asignacion);
  const agentes = AGENTES.map((a) => {
    const items = (bandejas && (bandejas[a.persona] || bandejas[a.nombre] || bandejas[a.id])) || [];
    return construirAgente(cfg, a.persona, items);
  });
  const ordenadores = ORDENADORES.map((o) => {
    const activo = !!(cfg.ordenadores[o.id] && cfg.ordenadores[o.id].activo);
    const lista = agentes.filter((ag) => apareceEn(ag, o.id)).map((ag) => {
      const aqui = (ag.confirmado && ag.confirmado.ordenador === o.id)
        ? "confirmado"
        : ((ag.asignado && ag.asignado.ordenador === o.id) ? "asignado" : null);
      return { ...ag, aqui };
    });
    return { id: o.id, etiqueta: o.etiqueta, maquina: o.maquina, activo, agentes: lista };
  });
  return {
    ok: true,
    generado: ahora,
    aviso: String(aviso || ""),
    ordenadores,
    agentes,
    nota: "El lugar y la entrega «confirmados» salen del encargo en curso (máquina de destino y «Entrega pedida»). Si solo consta la asignación de Herramientas, se etiqueta «asignado». Los vigilantes aún pueden no cambiar solos entre CLI y app de escritorio.",
  };
}
