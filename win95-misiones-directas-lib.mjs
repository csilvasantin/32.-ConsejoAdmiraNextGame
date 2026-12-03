/**
 * Peticiones directas (Carlos Silva o un consejero, p. ej. John / Morfeo) a un DeepAgent en su app de
 * escritorio (Codex / Claude), anotadas en «Misiones a DeepAgents».
 *
 * Cada DeepAgent del censo de misiones tiene su carpeta (Trinity, Neo,
 * Oráculo, Morfeo). Smith (Grok CLI, equipo de Jobs) tiene carpeta propia
 * desde el 3-dic-2026 (Carlos t499u): sus encargos se lanzan desde la CLI en la
 * pantalla del AdmiraNeXT03 (C:\ProgramData\AdmiraNeXT\encargo-smith.ps1) y se
 * anotan aquí con interfaz CLI. No está en DEEPAGENTS de win95-misiones-lib.mjs
 * (las misiones del compositor siguen siendo de los cuatro de escritorio).
 *
 * El DeepAgent las registra con POST /api/win95/misiones/directa (sesión de
 * persona o token de máquina X-Council-Token). Nada es público.
 * Texto saneado: sin tokens, IPs, MACs, correos ni claves.
 */
import { sanear } from "./win95-misiones-lib.mjs";
import { fechaMadrid, horaMadrid } from "./win95-comunicaciones-lib.mjs";
import { consejeroPorId } from "./win95-escribir-consejero-lib.mjs";
import { nombreConsejeroCarpeta, parejaIdDe } from "./win95-deepagents-cli-lib.mjs";

export const DIRECTA_URL = "/api/win95/misiones/directa";
export const KV_KEY = "win95:misiones:directas:v1";
export const TIPO_DIRECTA = "peticion-directa";
export const TIPO_ES = "petición directa";
export const ORIGEN_DEFECTO = "app de escritorio";
export const DE_DEFECTO = "Carlos Silva";

/** Tipo visible: «petición directa de Carlos Silva» / «… de John / Morfeo». */
export function tipoEsDirecta(de) {
  const quien = String(de || "").trim() || DE_DEFECTO;
  return "petición directa de " + quien;
}
export const MAX_ENCARGO = 1500;
export const MIN_ENCARGO = 5;
export const MAX_RESULTADO = 4000;
export const MAX_ITEMS = 200;
export const MARCA_ASUNTO = "★ Petición directa";

/** Censo de carpetas de «Misiones a DeepAgents». Orden pedido por Carlos (t1253u). */
export const AGENTES_MISIONES = Object.freeze([
  { id: "trinity", persona: "Trinity", nombre: "Trinity" },
  { id: "neo", persona: "Neo", nombre: "Neo" },
  { id: "oraculo", persona: "Oraculo", nombre: "Oráculo" },
  { id: "morfeo", persona: "Morfeo", nombre: "Morfeo" },
  { id: "smith", persona: "Smith", nombre: "Smith" },
]);

const compact = (s) => String(s || "")
  .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
  .toLowerCase().replace(/[^a-z0-9]+/g, "");

const limpiar = (s) => String(s == null ? "" : s)
  .replace(/\r\n?/g, "\n")
  .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "")
  .trim();

export const ESTADOS_DIRECTA = Object.freeze({
  pending: "pendiente",
  ack: "acusado",
  in_progress: "en curso",
  done: "hecho",
  blocked: "bloqueado",
  cancelled: "anulado",
});

const ESTADO_ENTRADA = Object.freeze({
  pending: "pending", pendiente: "pending",
  ack: "ack", acusado: "ack",
  in_progress: "in_progress", "en curso": "in_progress", encurso: "in_progress",
  done: "done", hecho: "done", terminado: "done", cerrada: "done", cerrado: "done",
  blocked: "blocked", bloqueado: "blocked", bloqueada: "blocked",
  cancelled: "cancelled", anulado: "cancelled", anulada: "cancelled",
});

export function agentePorIdONombre(s) {
  const k = compact(s);
  if (!k) return null;
  return AGENTES_MISIONES.find((a) => k === a.id || k === compact(a.nombre) || k === compact(a.persona) || k.startsWith(a.id)) || null;
}

export function agenteIdDeNombre(s) {
  const a = agentePorIdONombre(String(s || "").split(/[·|,]/)[0]);
  return a ? a.id : "";
}

export function estadoDirecta(s, defecto = "in_progress") {
  const k = limpiar(s).toLowerCase();
  return ESTADO_ENTRADA[k] || ESTADO_ENTRADA[compact(k)] || defecto;
}

export function estadoEsDirecta(s) {
  return ESTADOS_DIRECTA[s] || ESTADOS_DIRECTA[estadoDirecta(s, "")] || String(s || "en curso");
}

export function idDirectaNuevo(ahora = Date.now()) {
  const azar = Math.random().toString(36).slice(2, 10);
  return `dir-${Number(ahora).toString(36)}-${azar}`;
}

export function idDirectaOk(id) {
  return /^dir-[A-Za-z0-9_-]{4,80}$/.test(String(id || ""));
}

function maquinaOk(s) {
  const m = limpiar(s).replace(/\s+/g, " ").slice(0, 80);
  if (m.length < 2) return { ok: false, error: "indica la máquina (por ejemplo AdmiraNeXT01)" };
  if (sanear(m) !== m) return { ok: false, error: "la máquina parece llevar un secreto: quítalo" };
  return { ok: true, maquina: m };
}

/** Valida el cuerpo de POST /api/win95/misiones/directa. */
export function validarDirecta(body, { ahora = Date.now() } = {}) {
  const b = body && typeof body === "object" ? body : {};
  const agente = agentePorIdONombre(b.agente || b.persona || b.para);
  if (!agente) return { ok: false, error: "agente no válido: Trinity, Neo, Oráculo, Morfeo o Smith" };
  const mq = maquinaOk(b.maquina || b.equipo || b.ordenador);
  if (!mq.ok) return mq;
  const encargo = limpiar(b.encargo || b.accion || b.asunto || b.texto);
  if (encargo.length < MIN_ENCARGO) return { ok: false, error: "escribe el encargo (mínimo 5 caracteres)" };
  if (encargo.length > MAX_ENCARGO) return { ok: false, error: `el encargo es demasiado largo (máx. ${MAX_ENCARGO})` };
  if (sanear(encargo) !== encargo) return { ok: false, error: "el encargo parece llevar un secreto (token, IP, correo o clave): quítalo" };
  const resultado = limpiar(b.resultado || b.nota || "");
  if (resultado.length > MAX_RESULTADO) return { ok: false, error: `el resultado es demasiado largo (máx. ${MAX_RESULTADO})` };
  if (resultado && sanear(resultado) !== resultado) return { ok: false, error: "el resultado parece llevar un secreto: quítalo" };
  const origen = limpiar(b.origen || ORIGEN_DEFECTO).slice(0, 80) || ORIGEN_DEFECTO;
  if (sanear(origen) !== origen) return { ok: false, error: "el origen parece llevar un secreto: quítalo" };
  const de = limpiar(b.de || DE_DEFECTO).slice(0, 80) || DE_DEFECTO;
  if (sanear(de) !== de) return { ok: false, error: "el remitente parece llevar un secreto: quítalo" };
  const estado = estadoDirecta(b.estado, resultado ? "done" : "in_progress");
  let id = String(b.id || "").trim();
  if (id && !idDirectaOk(id)) return { ok: false, error: "id no válido" };
  if (!id) id = idDirectaNuevo(ahora);
  const consejeroRaw = limpiar(b.consejero || b.cc || b.ccConsejero || "");
  let consejero = null;
  if (consejeroRaw) {
    const c = consejeroPorId(consejeroRaw);
    if (!c) return { ok: false, error: "consejero no válido (Jobs, Wozniak, Disney, Lucas, Elon, Huang, Murati, Lasseter o Ive)" };
    consejero = {
      id: c.id,
      inbox: c.inbox,
      nombre: nombreConsejeroCarpeta(c.corto || c.inbox || c.nombre) || c.corto || c.inbox,
    };
  }
  return { ok: true, agente, maquina: mq.maquina, encargo, resultado, origen, de, estado, id, consejero };
}

const cuandoMadrid = (ms) => (ms ? `${fechaMadrid(ms)} ${horaMadrid(ms)}` : "");

/** Convierte una petición validada (o una fila guardada) en un ítem de la bandeja. */
export function itemDirecta(datos, { ahora = Date.now(), previa = null } = {}) {
  const v = datos && datos.ok ? datos : validarDirecta(datos, { ahora });
  if (!v.ok) return null;
  const creadoMs = Number((previa && previa.enviadoMs) || ahora) || ahora;
  const actualizadoMs = ahora;
  const st = v.estado;
  const finMs = (st === "done" || st === "blocked" || st === "cancelled") ? actualizadoMs : 0;
  const inicioMs = previa && previa.inicioMs ? previa.inicioMs : (st === "pending" ? 0 : creadoMs);
  const resultado = v.resultado || (previa && previa.resultado) || "";
  const encargo = (previa && previa.accion) || v.encargo;
  const origen = v.origen || ORIGEN_DEFECTO;
  const de = v.de || DE_DEFECTO;
  const cons = v.consejero || (previa && previa.consejeroId ? { id: previa.consejeroId, inbox: previa.consejeroInbox, nombre: previa.consejeroNombre } : null);
  const nombre = v.agente.nombre;
  const equipo = v.maquina || (previa && previa.equipo) || "";
  const lineas = [
    `${tipoEsDirecta(de)}.`,
    "",
    `De: ${de}`,
    `Para: ${nombre} · ${equipo}`,
    `CC: Carlos Silva` + (cons ? ` · ${cons.nombre}` : ""),
    `Origen: ${origen}`,
    `Enviada: ${cuandoMadrid(creadoMs)} (Madrid)`,
    inicioMs ? `Inicio:  ${cuandoMadrid(inicioMs)} (Madrid)` : "Inicio:  al anotarla",
    finMs ? `Fin:     ${cuandoMadrid(finMs)} (Madrid)` : "Fin:     —",
    `Estado:  ${estadoEsDirecta(st)}`,
    "",
    `Encargo de ${de}:`,
    encargo,
    "",
    "Resultado:",
    resultado || (st === "done" ? "(cerrada sin nota)" : "(todavía sin resultado)"),
  ];
  return {
    id: v.id,
    encargo: 0,
    etiqueta: "",
    estado: st,
    estadoEs: estadoEsDirecta(st),
    auto: false,
    directa: true,
    tipo: TIPO_DIRECTA,
    tipoEs: tipoEsDirecta(de),
    origen,
    de,
    para: `${nombre} · ${equipo}`,
    destino: "",
    nombre,
    equipo,
    maquina: equipo,
    agenteId: v.agente.id,
    persona: v.agente.persona,
    asunto: `${MARCA_ASUNTO} · ${encargo.length > 80 ? encargo.slice(0, 79) + "…" : encargo}`,
    accion: encargo,
    resultado,
    enviado: cuandoMadrid(creadoMs),
    inicio: cuandoMadrid(inicioMs),
    fin: cuandoMadrid(finMs),
    enviadoMs: creadoMs,
    inicioMs,
    actualizadoMs,
    finMs,
    when: horaMadrid(finMs || inicioMs || creadoMs || ahora),
    fecha: cuandoMadrid(finMs || inicioMs || creadoMs),
    capturas: [],
    cuerpo: lineas.join("\n"),
    consejeroId: cons ? cons.id : "",
    consejeroInbox: cons ? cons.inbox : "",
    consejeroNombre: cons ? cons.nombre : "",
    avisoConsejeroMs: (previa && previa.avisoConsejeroMs) || 0,
  };
}

export function listaDirectas(crudo) {
  if (!crudo) return [];
  try {
    const d = typeof crudo === "string" ? JSON.parse(crudo) : crudo;
    const items = Array.isArray(d) ? d : (d && Array.isArray(d.items) ? d.items : []);
    return items.filter((x) => x && x.directa && idDirectaOk(x.id));
  } catch (e) {
    return [];
  }
}

export function upsertDirecta(items, fila) {
  const list = Array.isArray(items) ? items.slice() : [];
  if (!fila || !fila.id) return list;
  const i = list.findIndex((x) => x && x.id === fila.id);
  if (i >= 0) list[i] = fila;
  else list.unshift(fila);
  list.sort((a, b) => (b.actualizadoMs || b.enviadoMs || 0) - (a.actualizadoMs || a.enviadoMs || 0));
  return list.slice(0, MAX_ITEMS);
}

export function contarMisionesAgente(items) {
  const list = Array.isArray(items) ? items : [];
  const counts = {};
  for (const a of AGENTES_MISIONES) counts[a.id] = 0;
  let sin = 0;
  for (const it of list) {
    const id = it && (it.agenteId || agenteIdDeNombre(it.nombre || it.paraAg || it.para || ""));
    if (id && counts[id] != null) counts[id] += 1;
    else sin += 1;
  }
  return { counts, total: list.length, sin };
}

export function esMisionDeAgente(item, agenteId) {
  if (!agenteId) return true;
  const id = item && (item.agenteId || agenteIdDeNombre(item.nombre || item.paraAg || item.para || ""));
  return id === String(agenteId);
}

/** Junta las peticiones directas con las misiones del compositor. Las directas no se caen del tope. */
export function mezclarDirectas(cuerpo, directas, { maxItems = 60 } = {}) {
  const base = cuerpo && typeof cuerpo === "object" ? { ...cuerpo } : { ok: true, items: [] };
  const mis = Array.isArray(base.items) ? base.items.slice() : [];
  const extra = (Array.isArray(directas) ? directas : []).filter((x) => x && x.directa);
  const ids = new Set(extra.map((x) => x.id));
  const resto = mis.filter((x) => !x || !ids.has(x.id));
  const items = extra.concat(resto).sort((a, b) => (b.enviadoMs || 0) - (a.enviadoMs || 0) || String(b.id).localeCompare(String(a.id)));
  // Las directas caben siempre; el tope recorta solo misiones normales.
  const dir = items.filter((x) => x && x.directa);
  const norm = items.filter((x) => !x || !x.directa).slice(0, Math.max(0, maxItems));
  const lista = dir.concat(norm).sort((a, b) => (b.enviadoMs || 0) - (a.enviadoMs || 0) || String(b.id).localeCompare(String(a.id)));
  const hechas = lista.filter((x) => x.estado === "done").length;
  const abiertas = lista.filter((x) => ["pending", "ack", "in_progress"].includes(x.estado)).length;
  return {
    ...base,
    ok: true,
    total: lista.length,
    hechas,
    abiertas,
    directas: dir.length,
    items: lista,
  };
}

export function contieneSecretoDirecta(s) {
  return /192\.168\.|\b10\.\d+\.\d+\.\d+|ssh-ed25519|BEGIN [A-Z ]*PRIVATE|ghp_|Bearer [A-Za-z0-9._-]{8,}/.test(String(s || ""));
}

/** Carpetas de Com. DeepAgents donde debe verse esta petición (Arquitecto · X y, si hay copia, Consejero · X). */
export function parejasDirecta(item) {
  if (!item || !item.agenteId) return [];
  const agId = item.agenteId;
  const agNombre = item.nombre || item.persona || agId;
  const deNombre = nombreConsejeroCarpeta(item.de) || "Arquitecto";
  const out = [{
    id: parejaIdDe(deNombre, agId),
    nombre: deNombre + " · " + agNombre,
  }];
  if (item.consejeroNombre && item.consejeroId) {
    const p = {
      id: parejaIdDe(item.consejeroNombre, agId),
      nombre: item.consejeroNombre + " · " + agNombre,
    };
    if (!out.some((x) => x.id === p.id)) out.push(p);
  }
  return out;
}

/** Cuerpo de la copia al consejero en bot-inbox (sin secretos, no es una misión nueva). */
export function cuerpoAvisoConsejero({ consejero, agente, encargo, estadoEs, de, id, maquina } = {}) {
  if (!consejero || !consejero.inbox) return null;
  const quien = de || DE_DEFECTO;
  const ag = (agente && (agente.nombre || agente.persona)) || "un DeepAgent";
  const par = (consejero.nombre || consejero.inbox) + " · " + ag;
  const texto = [
    "Copia de alineación · Com. DeepAgents.",
    quien + " ha pedido a " + ag + ": " + String(encargo || "").replace(/\s+/g, " ").trim().slice(0, 180),
    "Ver la carpeta «" + par + "» (y «" + quien + " · " + ag + "»). Estado: " + (estadoEs || "en curso") + ".",
  ].join(" ");
  return {
    text: texto.slice(0, 500),
    target_persona: consejero.inbox,
    target_machine: "grokbot",
    from: "Admira.live · Com. DeepAgents" + (maquina ? " · " + maquina : ""),
    materialize_mission: false,
    mensaje: {
      de: quien,
      para: consejero.inbox,
      texto: texto.slice(0, 400),
      canal: "win95-com-deepagents",
      desde: maquina || "",
      id: id || "",
    },
  };
}
