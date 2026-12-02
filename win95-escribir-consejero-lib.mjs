/**
 * Escribir a los consejeros del censo de Win95 desde la fila de Grok Bot
 * en Ver → Ordenadores y agentes (Carlos t1238u; Jony Ive añadido el 30-11-2026).
 *
 * Principales de la Bandeja / ICQGram / Miscelánea (no los 16 de la mesa):
 *   Leyendas: Jobs, Wozniak, Disney, Lucas.
 *   Actuales: Elon Musk, Jensen Huang, Mira Murati, John Lasseter, Jony Ive.
 *
 * El mensaje llega a la bandeja de admira.live (bot-inbox, máquina grokbot),
 * da igual qué cuenta de Grok Bot esté abierta en el Mac. Se anota el ordenador
 * desde el que se envió. No cambia de cuenta ni copia sesiones.
 */
import { ORDENADORES } from "./win95-asignacion-lib.mjs";
import { PERSONA_INBOX, NOMBRES, PERSONAS } from "./chat-hilo-lib.mjs";

export const MAX_TEXTO = 1500;
export const MIN_TEXTO = 1;

export const CONSEJEROS_ESCRIBIR = Object.freeze([
  { id: "jobs", persona: "jobs", inbox: "Jobs", nombre: "Steve Jobs", corto: "Jobs", grupo: "leyendas", grupo_es: "Leyendas", tieneChat: true },
  { id: "wozniak", persona: "wozniak", inbox: "Wozniak", nombre: "Steve Wozniak", corto: "Woz", grupo: "leyendas", grupo_es: "Leyendas", tieneChat: true },
  { id: "disney", persona: "disney", inbox: "Disney", nombre: "Walt Disney", corto: "Disney", grupo: "leyendas", grupo_es: "Leyendas", tieneChat: true },
  { id: "lucas", persona: "lucas", inbox: "Lucas", nombre: "George Lucas", corto: "Lucas", grupo: "leyendas", grupo_es: "Leyendas", tieneChat: true },
  { id: "musk", persona: "musk", inbox: "Musk", nombre: "Elon Musk", corto: "Elon", grupo: "actuales", grupo_es: "Actuales", tieneChat: true },
  { id: "huang", persona: "huang", inbox: "Huang", nombre: "Jensen Huang", corto: "Jensen", grupo: "actuales", grupo_es: "Actuales", tieneChat: true },
  { id: "murati", persona: "murati", inbox: "Murati", nombre: "Mira Murati", corto: "Mira", grupo: "actuales", grupo_es: "Actuales", tieneChat: false },
  { id: "lasseter", persona: "lasseter", inbox: "Lasseter", nombre: "John Lasseter", corto: "Lasseter", grupo: "actuales", grupo_es: "Actuales", tieneChat: false },
  { id: "ive", persona: "ive", inbox: "Ive", nombre: "Jony Ive", corto: "Jony", grupo: "actuales", grupo_es: "Actuales", tieneChat: false },
]);

const ALIAS = {
  jobs: "jobs", "steve jobs": "jobs", stevejobs: "jobs", steve: "jobs",
  wozniak: "wozniak", woz: "wozniak", "steve wozniak": "wozniak",
  disney: "disney", "walt disney": "disney", walt: "disney",
  lucas: "lucas", "george lucas": "lucas", george: "lucas",
  musk: "musk", elon: "musk", "elon musk": "musk",
  huang: "huang", jensen: "huang", "jensen huang": "huang",
  murati: "murati", mira: "murati", "mira murati": "murati",
  lasseter: "lasseter", "john lasseter": "lasseter", john: "lasseter",
  ive: "ive", jony: "ive", "jony ive": "ive", jonyive: "ive",
};

const plano = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

export function consejeroPorId(persona) {
  const k = ALIAS[plano(persona)];
  return CONSEJEROS_ESCRIBIR.find((c) => c.id === k) || null;
}

export function etiquetaMaquina(id) {
  const o = ORDENADORES.find((x) => x.id === String(id || "").toLowerCase());
  return o ? o.etiqueta : "";
}

export function normalizarMaquina(id) {
  const o = ORDENADORES.find((x) => x.id === String(id || "").toLowerCase());
  return o ? o.id : "";
}

const MSG_ID = /^[A-Za-z0-9._:-]{4,120}$/;

export function validarEscritura(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) return { ok: false, error: "cuerpo inválido" };
  const c = consejeroPorId(body.persona);
  if (!c) return { ok: false, error: "consejero inválido" };
  const maquina = normalizarMaquina(body.maquina);
  if (!maquina) return { ok: false, error: "ordenador inválido" };
  let texto = String(body.texto || "").replace(/\r\n/g, "\n").trim();
  const nImg = Number(body._nImagenes || 0) || 0;
  if (texto.length < MIN_TEXTO) {
    if (nImg > 0) texto = "🖼 Imagen adjunta";
    else return { ok: false, error: "falta texto" };
  }
  if (texto.length > MAX_TEXTO) return { ok: false, error: "texto demasiado largo (máx. " + MAX_TEXTO + ")" };
  let msgId = body.msg_id === undefined || body.msg_id === null ? "" : String(body.msg_id).trim();
  if (msgId && !MSG_ID.test(msgId)) return { ok: false, error: "msg_id inválido" };
  if (!msgId) msgId = "verag-" + Date.now();
  return { ok: true, consejero: c, maquina, equipo: etiquetaMaquina(maquina), texto, msgId };
}

/** Texto del encargo en el bot-inbox. Misma marca [chat-coetaneos] que ICQGram, con el Mac de origen. */
export function textoBandeja({ consejero, texto, equipo, autor, msgId, imagenes = [] }) {
  const nombreAutor = (autor && autor.completo) || "Carlos Silva";
  const nombre = consejero.nombre;
  const cabecera = `[chat-coetaneos] ${nombreAutor} → ${nombre} · escrito desde Ordenadores y agentes (${equipo})`;
  const instruccion = consejero.tieneChat
    ? `Lee el hilo https://www.admira.live/api/chat/hilo?persona=${consejero.persona} antes de contestar y responde en el hilo (rol ${consejero.persona}, origen rutina, msg_id enc-<número>-resp). Cierra también este encargo. Mensaje: msg_id ${msgId}.`
    : `Responde este encargo (encargo_responder). Aún no tiene hilo en admira.live/chat/${consejero.persona}. Mensaje: msg_id ${msgId}.`;
  const pie = `Mensaje de ${nombreAutor} desde Ordenadores y agentes (${equipo}) en admira.live/windows95:\n${texto}`;
  const urls = (imagenes || []).map((u) => String(u || "").trim()).filter(Boolean);
  const adj = urls.length ? ("Imágenes adjuntas (ábrelas con tu sesión de admira.live; no son públicas):\n" + urls.map((u) => {
    let path = u;
    try { const x = new URL(u); path = x.pathname + x.search; } catch (e) {}
    return "- " + u + "\n  ruta: " + path;
  }).join("\n")) : "";
  let t = [cabecera, instruccion, pie, adj].filter(Boolean).join("\n");
  if (t.length > 3900) t = t.slice(0, 3899) + "…";
  return t;
}

export function cuerpoInbox({ consejero, texto, equipo, autor, msgId, imagenes = [] }) {
  const urls = (imagenes || []).map((u) => String(u || "").trim()).filter(Boolean);
  return {
    text: textoBandeja({ consejero, texto, equipo, autor, msgId, imagenes: urls }),
    target_persona: consejero.inbox,
    target_machine: "grokbot",
    from: "Admira.live · Ordenadores y agentes · " + equipo + "/" + consejero.persona,
    materialize_mission: false,
    mensaje: {
      de: (autor && autor.corto) || "Carlos",
      para: consejero.inbox,
      texto,
      canal: "win95-ordenadores",
      desde: equipo,
      ...(urls.length ? { imagenes: urls } : {}),
    },
  };
}

export function esPersonaConHilo(id) {
  const c = consejeroPorId(id);
  return !!(c && c.tieneChat && PERSONAS.includes(c.persona) && PERSONA_INBOX[c.persona] && NOMBRES[c.persona]);
}

export const gruposEscribir = () => {
  const g = { leyendas: [], actuales: [] };
  for (const c of CONSEJEROS_ESCRIBIR) g[c.grupo].push(c);
  return g;
};
