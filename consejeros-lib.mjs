/**
 * consejeros-lib.mjs — qué hace AHORA cada consejero legendario y su histórico, para /consejeros
 * (antes /asignaciones). Lógica pura, sin red: la usan /api/consejeros/estado y sus tests.
 *
 * Carlos, 5-dic-2026 12:42: «aquí igual que aparecen los 4 deepAgents tienen que aparecer los 4 consejeros
 * y en qué están en cada momento con su histórico para controlar remotamente qué se hace».
 * Solo datos reales de la bandeja pública de Yokup y del latido propio de cada consejero: donde falta, null.
 */
import { tituloCorto, EN_CURSO, PERSONAS as DEEPAGENTS } from "./deepagents-evidencia-lib.mjs";

/** Los cuatro leyendas. `persona` = nombre en la bandeja y el latido; `nombre` = nombre corto en la app;
 *  `proyecto` = dominio de su misión principal (memoria de Carlos, 27-sep-2026); `remitente` = cómo firma en from_name. */
export const CONSEJEROS = [
  { persona: "Jobs", nombre: "Jobs", rol: "CEO", proyecto: "admira.live", remitente: /\bjobs/i },
  { persona: "Wozniak", nombre: "Woz", rol: "CTO", proyecto: "xpaceos.com", remitente: /\b(wozniak|woz)\b/i },
  { persona: "Lucas", nombre: "Lucas", rol: "CSO", proyecto: "pixeria.com", remitente: /\blucas/i },
  { persona: "Disney", nombre: "Walt", rol: "CCO", proyecto: "admira.app", remitente: /\b(disney|walt)\b/i },
];
export const MAX_HISTORICO = 12;
export const CON_DETALLE = 5; // entradas por consejero de las que se lee el detalle (capturas)
export { DEEPAGENTS };

const ESTADOS = {
  done: "hecho", completed: "hecho", in_progress: "en curso", ack: "acusado", pending: "pendiente",
  blocked: "bloqueado", cancelled: "anulado", canceled: "anulado", failed: "fallido",
};
const IMAGEN_OK = /^https:\/\/api\.yokup\.com\/media\//;
/** Nada que parezca una dirección, una clave o un correo se enseña en una página. */
const PRIVADO = /192\.168\.|\b10\.\d+\.\d+\.\d+|\b100\.\d+\.\d+\.\d+|[\w.+-]+@[\w-]+\.[\w.]+|ssh-ed25519|ghp_|sk-[A-Za-z0-9]{12,}|Bearer\s|\b[0-9a-f]{2}(:[0-9a-f]{2}){5}\b/i;

export const estadoVisible = (s) => ESTADOS[String(s || "")] || (s ? String(s) : "sin dato");

/** Título corto (3-8 palabras) del encargo, sin corchetes de canal ni nada privado. */
export function titulo(texto) {
  const sinCanal = String(texto || "").replace(/^\s*(\[(?!entrega)[^\]]{1,40}\]\s*)+/i, "");
  if (PRIVADO.test(sinCanal.split(/\r?\n/).filter((l) => l.trim() && !/^\[entrega\]/i.test(l.trim()))[0] || "")) return "";
  return tituloCorto(sinCanal).replace(/\s*:\s*\S{1,3}$/, "");
}

/** Quién firma el encargo, tal como viene en la bandeja pero sin el prefijo «status-web ·»; null si no hay. */
export function remitenteVisible(fromName) {
  const partes = String(fromName || "").split("·").map((s) => s.trim()).filter(Boolean);
  if (partes[0] && /^status-web$/i.test(partes[0])) partes.shift();
  const s = partes.join(" · ");
  return s && !PRIVADO.test(s) ? s.slice(0, 48) : null;
}

const num = (v) => { const n = Number(v); return Number.isFinite(n) && n > 0 ? n : null; };

/** Última captura con imagen de un encargo con detalle (item.evidencias): { image, titulo, ts } o null. */
export function evidenciaDe(detalle) {
  let mejor = null;
  for (const ev of (detalle && Array.isArray(detalle.evidencias) ? detalle.evidencias : [])) {
    if (!ev || !IMAGEN_OK.test(String(ev.image || ""))) continue;
    const ts = Number(ev.captured_at || 0);
    if (!mejor || ts > mejor.ts) mejor = { image: String(ev.image), titulo: String(ev.titulo || "").slice(0, 160), ts };
  }
  return mejor;
}

/** Una línea de histórico. dir = «recibido» (en su bandeja) o «encargado» (lo encargó él a un DeepAgent). */
export function entrada(it, dir, detalle) {
  const t = titulo((detalle && detalle.text) || it.text);
  const dePersona = dir === "encargado" ? String(it.target_persona || "") : remitenteVisible(it.from_name);
  return {
    encargo: Number(it.id), etiqueta: it.etiqueta || "", ts: num(it.ts), hecho: num(it.done_at),
    estado: String(it.status || ""), titulo: t || "(contenido reservado)", dir,
    con: dePersona || null, proyecto: it.project_id && it.project_id !== "None" ? String(it.project_id) : null,
    evidencia: evidenciaDe(detalle),
  };
}

const porTsDesc = (a, b) => (b.ts || 0) - (a.ts || 0);

/** Encargos de la bandeja de un consejero (los que recibe), solo los que tienen número. */
export function recibidos(items, persona) {
  const p = String(persona || "").toLowerCase();
  return (Array.isArray(items) ? items : [])
    .filter((it) => it && Number(it.id) > 0 && String(it.target_persona || "").toLowerCase() === p)
    .sort((a, b) => Number(b.ts || 0) - Number(a.ts || 0));
}

/** Encargos que el consejero ha hecho a los DeepAgents: los que llevan su firma en from_name. */
export function encargados(itemsPorAgente, consejero) {
  const out = [];
  for (const [agente, items] of Object.entries(itemsPorAgente || {})) {
    for (const it of Array.isArray(items) ? items : []) {
      if (!it || !(Number(it.id) > 0) || !consejero.remitente.test(String(it.from_name || ""))) continue;
      out.push({ ...it, target_persona: it.target_persona || agente });
    }
  }
  return out.sort((a, b) => Number(b.ts || 0) - Number(a.ts || 0));
}

/** Histórico unido (sin repetidos), lo más reciente primero. */
export function historico(consejero, itemsPropios, itemsPorAgente, detallePorId = {}, max = MAX_HISTORICO) {
  const vistos = new Set();
  const lista = [];
  const poner = (it, dir) => {
    const id = Number(it.id);
    if (vistos.has(id)) return;
    vistos.add(id);
    lista.push(entrada(it, dir, detallePorId[id]));
  };
  for (const it of encargados(itemsPorAgente, consejero)) poner(it, "encargado");
  for (const it of recibidos(itemsPropios, consejero.persona)) poner(it, "recibido");
  return lista.sort(porTsDesc).slice(0, max);
}

/** Ids de los encargos de los que conviene leer el detalle (capturas): los más recientes del histórico. */
export function idsParaDetalle(consejero, itemsPropios, itemsPorAgente, n = CON_DETALLE) {
  return historico(consejero, itemsPropios, itemsPorAgente, {}, n).map((e) => e.encargo);
}

/**
 * Qué está haciendo AHORA, por este orden, con lo que de verdad hay:
 *  1. encargo propio en curso (el más reciente) · 2. encargo suyo a un DeepAgent aún abierto ·
 *  3. latido «trabajando» vigente · 4. última misión declarada (en reposo) · si nada, null.
 * → { texto, estado, encargo|null, etiqueta, fuente, ts, otrosEnCurso } | null
 */
export function ahora(consejero, itemsPropios, itemsPorAgente, latido, ahoraS) {
  const propios = recibidos(itemsPropios, consejero.persona);
  const enCurso = propios.filter((it) => EN_CURSO.has(String(it.status || "")));
  if (enCurso.length) {
    const it = enCurso[0];
    return { texto: titulo(it.text) || "(contenido reservado)", estado: estadoVisible(it.status), encargo: Number(it.id), etiqueta: it.etiqueta || "",
      fuente: "encargo en su bandeja", ts: num(it.ack_at) || num(it.ts), otrosEnCurso: enCurso.length - 1 };
  }
  const abiertos = encargados(itemsPorAgente, consejero).filter((it) => /^(pending|ack|in_progress)$/.test(String(it.status || "")) && (ahoraS || 0) - Number(it.ts || 0) <= 24 * 3600);
  if (abiertos.length) {
    const it = abiertos[0];
    return { texto: `Esperando a ${String(it.target_persona || "un DeepAgent")}: ${titulo(it.text) || "(contenido reservado)"}`, estado: estadoVisible(it.status),
      encargo: Number(it.id), etiqueta: it.etiqueta || "", fuente: "encargo suyo a un DeepAgent", ts: num(it.ts), otrosEnCurso: abiertos.length - 1 };
  }
  const l = latido && typeof latido === "object" ? latido : null;
  if (l && l.modo === "trabajando" && !l.caducado) {
    const origen = String(l.origen || "");
    const texto = (l.mision && String(l.mision).slice(0, 120)) || (/agente_encargar/.test(origen) ? "Encargando un trabajo a un DeepAgent" : "Trabajando, sin misión declarada");
    return { texto, estado: "trabajando", encargo: num(l.encargo), etiqueta: "", fuente: "latido del consejero", ts: num(l.at), otrosEnCurso: 0 };
  }
  if (l && l.mision) {
    return { texto: String(l.mision).slice(0, 120), estado: "en reposo", encargo: num(l.encargo), etiqueta: "", fuente: "última misión declarada", ts: num(l.at), otrosEnCurso: 0 };
  }
  return null;
}

/** Ficha de un consejero para la página. */
export function ficha(consejero, itemsPropios, itemsPorAgente, latido, detallePorId, ahoraS) {
  const l = latido && typeof latido === "object" ? latido : null;
  const hist = historico(consejero, itemsPropios, itemsPorAgente, detallePorId);
  return {
    persona: consejero.persona, nombre: consejero.nombre, rol: consejero.rol, proyecto: consejero.proyecto,
    ahora: ahora(consejero, itemsPropios, itemsPorAgente, l, ahoraS),
    latido: l ? { ts: num(l.at), modo: String(l.modo || ""), caducado: !!l.caducado } : null,
    historico: hist,
    con_proof: hist.filter((e) => e.evidencia).length,
  };
}
