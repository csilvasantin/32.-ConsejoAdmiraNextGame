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
/** Leyendas (por defecto) y actuales. `persona` = nombre en tools, bandeja y latido (Musk, Huang, Murati, Lasseter).
 *  `nombre` = cómo se les llama en la tarjeta (Elon, Jensen, Mira, Lasseter). Sin proyecto inventado en los actuales. */
export const LEYENDAS = [
  { persona: "Jobs", nombre: "Jobs", rol: "CEO", proyecto: "admira.live", remitente: /\bjobs/i, grupo: "leyendas" },
  { persona: "Wozniak", nombre: "Woz", rol: "CTO", proyecto: "xpaceos.com", remitente: /\b(wozniak|woz)\b/i, grupo: "leyendas" },
  { persona: "Lucas", nombre: "Lucas", rol: "CSO", proyecto: "pixeria.com", remitente: /\blucas/i, grupo: "leyendas" },
  { persona: "Disney", nombre: "Walt", rol: "CCO", proyecto: "admira.app", remitente: /\b(disney|walt)\b/i, grupo: "leyendas" },
];
export const ACTUALES = [
  { persona: "Musk", nombre: "Elon", rol: "CEO", proyecto: "", remitente: /\b(musk|elon)\b/i, grupo: "actuales" },
  { persona: "Huang", nombre: "Jensen", rol: "CTO", proyecto: "", remitente: /\b(huang|jensen)\b/i, grupo: "actuales" },
  { persona: "Murati", nombre: "Mira", rol: "COO", proyecto: "", remitente: /\b(murati|mira)\b/i, grupo: "actuales" },
  { persona: "Lasseter", nombre: "Lasseter", rol: "CCO", proyecto: "", remitente: /\b(lasseter)\b/i, grupo: "actuales" },
];
export const GRUPOS = { leyendas: LEYENDAS, actuales: ACTUALES };
export const CONSEJEROS = [...LEYENDAS, ...ACTUALES];

export const CONSEJEROS_PROYECTO = ["Jobs", "Wozniak", "Lucas", "Disney", "Musk", "Huang", "Murati", "Lasseter"];

/** Jobs, Woz, Walt, Elon… → la persona canónica de los 8; null si no es uno de ellos. */
export function canonicoProyecto(persona) {
  const n = String(persona || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
  if (!n) return null;
  const alias = {
    jobs: "Jobs", stevejobs: "Jobs",
    wozniak: "Wozniak", woz: "Wozniak", stevewozniak: "Wozniak",
    lucas: "Lucas", georgelucas: "Lucas",
    disney: "Disney", walt: "Disney", waltdisney: "Disney",
    musk: "Musk", elon: "Musk", elonmusk: "Musk",
    huang: "Huang", jensen: "Huang", jensenhuang: "Huang",
    murati: "Murati", mira: "Murati", miramurati: "Murati",
    lasseter: "Lasseter", johnlasseter: "Lasseter",
  };
  const plano = n.replace(/[^a-z0-9]+/g, "");
  if (alias[plano]) return alias[plano];
  const c = CONSEJEROS.find((x) => x.persona.toLowerCase() === n || x.nombre.toLowerCase() === n);
  return c && CONSEJEROS_PROYECTO.includes(c.persona) ? c.persona : null;
}

export function etiquetaProyectoPagina() { return "Carlos · /consejeros"; }

/** Proyecto visible en la tarjeta: el definido, o el dominio como reserva (sin inventar nombres). */
export function vistaProyecto(consejero, entrada) {
  const valor = entrada && entrada.valor ? String(entrada.valor) : "";
  const reserva = String((consejero && consejero.proyecto) || "");
  return {
    persona: (consejero && consejero.persona) || (entrada && entrada.persona) || "",
    valor,
    reserva,
    visible: valor || reserva,
    definido: !!valor,
    actualizado_en: (entrada && Number(entrada.actualizado_en)) || null,
    actualizado_por: (entrada && entrada.actualizado_por) || null,
  };
}

export const grupoDe = (q) => String(q || "").toLowerCase() === "actuales" ? "actuales" : "leyendas";
export const delGrupo = (q) => GRUPOS[grupoDe(q)];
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

/** captured_at de Yokup viene en milisegundos; el resto de la página va en segundos. */
const segundos = (v) => { const n = Number(v) || 0; return n > 1e11 ? Math.floor(n / 1000) : n; };
const num = (v) => { const n = Number(v); return Number.isFinite(n) && n > 0 ? n : null; };

/** Última captura con imagen de un encargo con detalle (item.evidencias): { image, titulo, ts } o null. */
export function evidenciaDe(detalle) {
  let mejor = null;
  for (const ev of (detalle && Array.isArray(detalle.evidencias) ? detalle.evidencias : [])) {
    if (!ev || !IMAGEN_OK.test(String(ev.image || ""))) continue;
    const ts = segundos(ev.captured_at);
    if (!mejor || ts > mejor.ts) mejor = { image: String(ev.image), titulo: String(ev.titulo || "").slice(0, 160), ts };
  }
  return mejor;
}

/** Tipos de captura de estado (proof of play de un consejero). El tipo va al principio del título de la evidencia:
 *  «Resultado · …», «Encargo · …» o «Conversación · …» (yokup_evidencia, campo titulo). */
export const TIPOS_CAPTURA = { resultado: "resultado", encargo: "encargo", conversacion: "conversación" };
const TIPO_RE = /^\s*(resultado|encargo|conversaci[oó]n)\s*[·:\-—]\s*/i;
export function tipoCaptura(tituloEv) {
  const m = TIPO_RE.exec(String(tituloEv || ""));
  return m ? TIPOS_CAPTURA[sinTilde(m[1])] : null;
}

/**
 * Captura del estado de un consejero: la más reciente, entre los detalles de sus encargos recientes, cuya evidencia
 * lleva imagen de api.yokup.com y un título con tipo (Resultado/Encargo/Conversación). Las capturas sin tipo
 * (highscore de inicio y cierre, etc.) no cuentan: no son un pantallazo del estado. → { image, tipo, titulo, ts, encargo } | null
 */
export function capturaDe(detalles) {
  let mejor = null;
  for (const d of detalles || []) {
    for (const ev of (d && Array.isArray(d.evidencias) ? d.evidencias : [])) {
      if (!ev || !IMAGEN_OK.test(String(ev.image || ""))) continue;
      const tipo = tipoCaptura(ev.titulo);
      if (!tipo) continue;
      const ts = segundos(ev.captured_at);
      if (!mejor || ts > mejor.ts) mejor = { image: String(ev.image), tipo, titulo: limpio(String(ev.titulo).replace(TIPO_RE, ""), 110), ts, encargo: Number(d.id || ev.inbox_id) || null };
    }
  }
  return mejor;
}

/**
 * Las dos casillas de captura: Encargo (título Encargo· o Conversación·) y Resultado (Resultado·).
 * Cada una es la más reciente de su tipo, con hora y número. → { encargo, resultado } (cada uno o null)
 */
export function capturasDe(detalles) {
  let encargo = null, resultado = null;
  for (const d of detalles || []) {
    for (const ev of (d && Array.isArray(d.evidencias) ? d.evidencias : [])) {
      if (!ev || !IMAGEN_OK.test(String(ev.image || ""))) continue;
      const tipo = tipoCaptura(ev.titulo);
      if (!tipo) continue;
      const ts = segundos(ev.captured_at);
      const item = { image: String(ev.image), tipo, titulo: limpio(String(ev.titulo).replace(TIPO_RE, ""), 110), ts, encargo: Number(d.id || ev.inbox_id) || null };
      if (tipo === "resultado") {
        if (!resultado || ts > resultado.ts) resultado = item;
      } else if (!encargo || ts > encargo.ts) encargo = item;
    }
  }
  return { encargo, resultado };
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
export function idsParaDetalle(consejero, itemsPropios, itemsPorAgente, n = CON_DETALLE, latido, presencias, misionesHoy, ahoraS) {
  // + sus 2 últimos recibidos + el encargo declarado en latido, presencia o el diario de hoy
  // + los de hoy (recibidos, enviados o cerrados), para que una captura como la de Lucas #8142
  // no se caiga cuando el histórico reciente se llena de otros encargos. Aunque el destinatario sea
  // un DeepAgent y aunque el latido vigente ya no lleve el número.
  const propios = recibidos(itemsPropios, consejero.persona).slice(0, 2).map((it) => Number(it.id));
  const declarados = [];
  const deLat = num(latido && latido.encargo); if (deLat) declarados.push(deLat);
  const dePres = presenciaDe(consejero, presencias); if (dePres && dePres.encargo) declarados.push(dePres.encargo);
  for (const x of Array.isArray(misionesHoy) ? misionesHoy : []) {
    const id = num(x && x.encargo); if (id) declarados.push(id);
  }
  const deHoy = hoyDe(consejero, itemsPropios, itemsPorAgente, misionesHoy, ahoraS);
  declarados.push(...deHoy.recibidas, ...deHoy.cerradas);
  return [...new Set([...historico(consejero, itemsPropios, itemsPorAgente, {}, n).map((e) => e.encargo), ...propios, ...declarados])];
}

/** Una tarea declarada solo cuenta como «ahora» si es de hace menos de 30 minutos (Carlos, 5-dic-2026 13:17). */
export const FRESCO_S = 30 * 60;
const limpio = (t, n = 160) => {
  const x = String(t == null ? "" : t).replace(/[\u0000-\u001f<>]/g, " ").replace(/\s+/g, " ").trim();
  return !x || PRIVADO.test(x) ? "" : x.length > n ? x.slice(0, n - 1).trimEnd() + "…" : x;
};
/** Misión que el consejero declaró de verdad. Cero si el texto es el auto-latido de yokup_evidencia
 *  («encargo #8145.12.05 · evidencia registrada») o el de acusar un encargo («encargo #8148»). */
export function misionDeclarada(texto) {
  const t = limpio(texto, 160);
  if (!t) return "";
  if (/evidencia registrada$/i.test(t)) return "";
  if (/^encargo\s+#\d/i.test(t)) return "";
  if (/^misi[oó]n\s+\S/i.test(t) && /\b(captura en paso|cerrada)\b/i.test(t)) return "";
  return t;
}
/** Diario público de hoy (GET /consejeros/latido → misiones_hoy): cada misión con hora, sin los auto-textos. */
export function misionesDeHoy(lista) {
  const out = [];
  for (const x of Array.isArray(lista) ? lista : []) {
    const texto = misionDeclarada(x && x.mision);
    const ts = num(x && x.cuando);
    if (!texto || !ts) continue;
    out.push({ texto, ts, encargo: num(x && x.encargo), fuente: "latido (consejero_latido)" });
  }
  return out;
}
const sinTilde = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Latidos de presencia (bot.yokup.com/api/presence?all=1) de un consejero: el más reciente con texto declarado.
 *  Texto = foco (yokup_presencia lo exige, es «en qué estás ahora») o, si falta, tarea. → { texto, ts, encargo, fuente } | null */
export function presenciaDe(consejero, presencias) {
  const k = sinTilde(consejero.persona);
  let mejor = null;
  for (const e of Array.isArray(presencias) ? presencias : []) {
    const p = sinTilde(e && e.persona);
    if (!e || (p !== k && p !== k + "grokbot")) continue;
    const ts = num(e.declared_updated) || num(e.updated);
    const texto = limpio(e.focus) || limpio(e.task);
    if (!ts || !texto) continue;
    if (!mejor || ts > mejor.ts) mejor = { texto, ts, encargo: num(e.encargo || e.assignment), fuente: "estado declarado (yokup_presencia)" };
  }
  return mejor;
}

/** Misión del latido propio (consejero_latido) con su hora; null si no declaró ninguna. */
export function latidoDe(latido) {
  const l = latido && typeof latido === "object" ? latido : null;
  const texto = l && misionDeclarada(l.mision);
  const ts = l && num(l.at);
  return texto && ts ? { texto: limpio(texto, 120), ts, encargo: num(l.encargo), fuente: "latido (consejero_latido)", modo: l.modo, caducado: !!l.caducado } : null;
}

/**
 * «Ahora» = SOLO una tarea declarada por el propio consejero hace menos de 30 min: la misión de su latido
 * (si no dijo reposo) o el foco de su estado. Nunca un encargo abierto viejo. Si no hay, null.
 * → { texto, estado: "declarado", encargo|null, fuente, ts } | null
 */
export function ahora(consejero, latido, presencias, ahoraS) {
  const t = Number(ahoraS) || Math.floor(Date.now() / 1000);
  const cands = [];
  const l = latidoDe(latido);
  // reposo explícito (no caducado) = «he acabado»: esa misión ya no es ahora.
  if (l && (l.modo === "trabajando" || l.caducado) && t - l.ts <= FRESCO_S) cands.push(l);
  const p = presenciaDe(consejero, presencias);
  if (p && t - p.ts <= FRESCO_S) cands.push(p);
  cands.sort((a, b) => b.ts - a.ts);
  const c = cands[0];
  return c ? { texto: c.texto, estado: "declarado", encargo: c.encargo || null, fuente: c.fuente, ts: c.ts } : null;
}

/** «Último» = lo más reciente con hora entre lo que declaró (latido vigente, diario de hoy, estado) y su histórico. → { texto, ts, fuente, encargo|null } | null */
export function ultimo(consejero, latido, presencias, hist, misionesHoy) {
  const cands = [];
  const l = latidoDe(latido); if (l) cands.push({ texto: l.texto, ts: l.ts, fuente: l.fuente, encargo: l.encargo });
  for (const m of misionesDeHoy(misionesHoy)) cands.push(m);
  const p = presenciaDe(consejero, presencias); if (p && misionDeclarada(p.texto)) cands.push({ texto: p.texto, ts: p.ts, fuente: p.fuente, encargo: p.encargo || null });
  const h = (hist || [])[0];
  if (h && (h.hecho || h.ts)) cands.push({ texto: h.titulo, ts: h.hecho || h.ts, fuente: h.dir === "encargado" ? "su último encargo a un DeepAgent" : "su último encargo recibido", encargo: h.encargo });
  cands.sort((a, b) => b.ts - a.ts);
  return cands[0] || null;
}

/** Encargos propios aún abiertos (en curso, acusados, pendientes o bloqueados): van aquí, nunca a «ahora». */
export function abiertos(consejero, itemsPropios) {
  const lista = recibidos(itemsPropios, consejero.persona).filter((it) => /^(in_progress|ack|pending|blocked)$/.test(String(it.status || "")));
  return {
    total: lista.length, bloqueados: lista.filter((it) => it.status === "blocked").length,
    recientes: lista.slice(0, 3).map((it) => ({ encargo: Number(it.id), etiqueta: it.etiqueta || "", ts: num(it.ts), estado: estadoVisible(it.status), titulo: titulo(it.text) || "(contenido reservado)" })),
  };
}

/** Día natural en Europe/Madrid (YYYY-MM-DD). Acepta segundos o milisegundos. */
export function diaMadrid(ts) {
  const n = Number(ts);
  if (!Number.isFinite(n) || n <= 0) return null;
  const ms = n < 1e11 ? n * 1000 : n;
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(ms));
}
const CERRADO_HOY = /^(done|completed|failed|blocked)$/;

/**
 * Contador del día de Madrid: (x/y).
 * x = encargos suyos (recibidos o enviados a un DeepAgent) cerrados hoy (done/failed/blocked, con hora de cierre).
 * y = encargos recibidos o enviados hoy, más las misiones que él declaró hoy (misiones_hoy), sin repetir número.
 * Una declaración sin número suma 1 a y. No usa el recorte del histórico (máx. 12).
 * → { x, y, cerradas: [id], recibidas: [id], declaradas: n }
 */
export function hoyDe(consejero, itemsPropios, itemsPorAgente, misionesHoy, ahoraS) {
  const hoy = diaMadrid((Number(ahoraS) || Math.floor(Date.now() / 1000)) * 1000);
  const esHoy = (ts) => ts && diaMadrid(ts) === hoy;
  const yIds = new Set(), xIds = new Set();
  let declaradas = 0;
  const contar = (it) => {
    if (!it || !(Number(it.id) > 0)) return;
    const id = Number(it.id);
    if (esHoy(num(it.ts))) yIds.add(id);
    if (CERRADO_HOY.test(String(it.status || "")) && esHoy(num(it.done_at))) xIds.add(id);
  };
  for (const it of recibidos(itemsPropios, consejero.persona)) contar(it);
  for (const it of encargados(itemsPorAgente, consejero)) contar(it);
  for (const m of Array.isArray(misionesHoy) ? misionesHoy : []) {
    if (!m || !esHoy(num(m.cuando))) continue;
    const id = num(m.encargo);
    if (id) yIds.add(id);
    else declaradas += 1;
  }
  return { x: xIds.size, y: yIds.size + declaradas, cerradas: [...xIds], recibidas: [...yIds], declaradas };
}

/** Una misión del día para recorrer el (x/y): número, título, horas y capturas Encargo/Resultado de esa misión. */
export function misionDeHoy(it, dir, detalle) {
  const caps = capturasDe(detalle ? [detalle] : []);
  const id = num(it && it.id);
  return {
    encargo: id,
    titulo: titulo((detalle && detalle.text) || (it && it.text)) || (id ? "#" + id : "Sin título"),
    ts: num(it && it.ts),
    hecho: num(it && it.done_at),
    estado: String((it && it.status) || ""),
    dir: dir || "recibido",
    con: dir === "encargado" ? (String((it && it.target_persona) || "") || null)
      : dir === "declarada" ? null
      : remitenteVisible(it && it.from_name),
    capturas: caps,
  };
}

/**
 * Listas navegables del (x/y). finalizadas = cerradas hoy (el x); encargadas = recibidas, enviadas
 * o declaradas hoy (el y). Lo más reciente primero. Una declaración sin número entra en y sin #.
 */
export function listasHoy(consejero, itemsPropios, itemsPorAgente, misionesHoy, detallePorId = {}, ahoraS) {
  const hoy = diaMadrid((Number(ahoraS) || Math.floor(Date.now() / 1000)) * 1000);
  const esHoy = (ts) => ts && diaMadrid(ts) === hoy;
  const detDe = (id) => (detallePorId && (detallePorId[id] || detallePorId[String(id)])) || null;
  const porId = new Map();
  for (const it of encargados(itemsPorAgente, consejero)) {
    if (it && Number(it.id) > 0) porId.set(Number(it.id), { it, dir: "encargado" });
  }
  for (const it of recibidos(itemsPropios, consejero.persona)) {
    if (it && Number(it.id) > 0) porId.set(Number(it.id), { it, dir: "recibido" });
  }
  const finalizadas = [], encargadas = [], vistosY = new Set();
  for (const [id, { it, dir }] of porId) {
    const m = misionDeHoy(it, dir, detDe(id));
    if (CERRADO_HOY.test(String(it.status || "")) && esHoy(num(it.done_at))) finalizadas.push(m);
    if (esHoy(num(it.ts))) { encargadas.push(m); vistosY.add(id); }
  }
  for (const m of Array.isArray(misionesHoy) ? misionesHoy : []) {
    if (!m || !esHoy(num(m.cuando))) continue;
    const id = num(m.encargo);
    if (id) {
      if (vistosY.has(id)) continue;
      const row = porId.get(id);
      const item = row
        ? misionDeHoy(row.it, row.dir, detDe(id))
        : misionDeHoy({ id, ts: num(m.cuando), text: m.mision, status: "" }, "declarada", detDe(id));
      if (!item.titulo || /^#\d+$/.test(item.titulo)) item.titulo = limpio(m.mision, 160) || item.titulo;
      encargadas.push(item);
      vistosY.add(id);
    } else {
      encargadas.push({
        encargo: null,
        titulo: limpio(m.mision, 160) || "Misión declarada",
        ts: num(m.cuando),
        hecho: null,
        estado: "",
        dir: "declarada",
        con: null,
        capturas: { encargo: null, resultado: null },
      });
    }
  }
  finalizadas.sort((a, b) => (b.hecho || 0) - (a.hecho || 0) || (b.ts || 0) - (a.ts || 0));
  encargadas.sort((a, b) => (b.ts || 0) - (a.ts || 0));
  return { finalizadas, encargadas };
}

export function listaDelModo(hoy, modo) {
  if (!hoy) return [];
  if (modo === "x") return Array.isArray(hoy.finalizadas) ? hoy.finalizadas : [];
  if (modo === "y") return Array.isArray(hoy.encargadas) ? hoy.encargadas : [];
  return [];
}

export function etiquetaModo(modo) {
  return modo === "x" ? "finalizadas" : modo === "y" ? "encargadas o recibidas" : "";
}

/** Estado de navegación del (x/y): sin modo la tarjeta se ve como siempre. */
export function estadoNav(hoy, modo, i) {
  const lista = listaDelModo(hoy, modo);
  if (!modo || !lista.length) return { modo: null, i: 0, item: null, pos: null, hayPrev: false, haySig: false, n: 0 };
  const n = lista.length;
  const j = Math.max(0, Math.min(n - 1, Number(i) || 0));
  return {
    modo,
    i: j,
    item: lista[j],
    pos: (j + 1) + " de " + n + " · " + etiquetaModo(modo),
    hayPrev: j > 0,
    haySig: j < n - 1,
    n,
  };
}

/** Pulsar x, y, prev «(» o sig «)». Si x=0 o y=0, ese lado no entra. Pulsar de nuevo el lado activo cancela la selección. */
export function pulsarContador(hoy, modoActual, i, lado) {
  if (lado === "x" || lado === "y") {
    if (!listaDelModo(hoy, lado).length) return estadoNav(hoy, modoActual, i);
    if (modoActual === lado) return estadoNav(hoy, null, 0);
    return estadoNav(hoy, lado, 0);
  }
  if (!modoActual) return estadoNav(hoy, null, 0);
  if (lado === "prev") return estadoNav(hoy, modoActual, (Number(i) || 0) - 1);
  if (lado === "sig") return estadoNav(hoy, modoActual, (Number(i) || 0) + 1);
  return estadoNav(hoy, modoActual, i);
}

/** Ficha de un consejero para la página. */
export function ficha(consejero, itemsPropios, itemsPorAgente, latido, detallePorId, ahoraS, presencias = [], misionesHoy = []) {
  const l = latido && typeof latido === "object" ? latido : null;
  const hist = historico(consejero, itemsPropios, itemsPorAgente, detallePorId);
  const dets = idsParaDetalle(consejero, itemsPropios, itemsPorAgente, CON_DETALLE, l, presencias, misionesHoy, ahoraS).map((id) => detallePorId && detallePorId[id]).filter(Boolean);
  const caps = capturasDe(dets);
  const h = hoyDe(consejero, itemsPropios, itemsPorAgente, misionesHoy, ahoraS);
  const listas = listasHoy(consejero, itemsPropios, itemsPorAgente, misionesHoy, detallePorId, ahoraS);
  return {
    persona: consejero.persona, nombre: consejero.nombre, rol: consejero.rol, proyecto: consejero.proyecto, grupo: consejero.grupo || "leyendas",
    ahora: ahora(consejero, l, presencias, ahoraS),
    ultimo: ultimo(consejero, l, presencias, hist, misionesHoy),
    abiertos: abiertos(consejero, itemsPropios),
    latido: l ? { ts: num(l.at), modo: String(l.modo || ""), caducado: !!l.caducado, encargo: num(l.encargo) } : null,
    captura: caps.encargo && caps.resultado ? ((caps.encargo.ts >= caps.resultado.ts) ? caps.encargo : caps.resultado) : (caps.encargo || caps.resultado),
    capturas: caps,
    hoy: { ...h, ...listas },
    historico: hist,
    con_proof: hist.filter((e) => e.evidencia).length,
  };
}
