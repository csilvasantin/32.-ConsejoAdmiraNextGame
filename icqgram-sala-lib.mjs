/**
 * icqgram-sala-lib.mjs — sala común «Leyendas ↔ Actuales» de ICQGram (Win95 de admira.live).
 * Carlos, 27-12-2026: sincronizar los consejeros leyendas (cuenta csilva@admira.com) y actuales
 * (cuenta csilvasantin@gmail.com) en una sala común dentro de ICQGram.
 *
 * La sala junta, en orden cronológico:
 *   · los mensajes privados ENTRE CONSEJEROS de la bandeja del Consejo (Worker MCP
 *     /consejero/mensajes sin «con» = todos; Durable Object BandejaConsejo), solo consejero ↔ consejero;
 *   · los temas que Carlos lanza a la sala desde ICQGram, guardados en KV
 *     (CHAT_KV || RECORTE_KV, clave icqgram:sala:v1) y entregados como encargo a cada
 *     consejero del bando elegido (ambos, leyendas o actuales).
 * Sin dependencias: la usan la Function de Pages y los tests de Node.
 */

export const CLAVE_SALA = "icqgram:sala:v1";
export const MAX_TEXTO_SALA = 300;
export const MAX_GUARDADOS = 300;
export const MIN_GAP_SALA_MS = 20000;

/** Consejeros de cada bando que reciben los temas de Carlos (los que tienen silla en Grok Bot). */
export const BANDOS = Object.freeze({
  leyendas: Object.freeze([
    { persona: "jobs", inbox: "Jobs", nombre: "Steve Jobs" },
    { persona: "wozniak", inbox: "Wozniak", nombre: "Steve Wozniak" },
    { persona: "disney", inbox: "Disney", nombre: "Walt Disney" },
    { persona: "lucas", inbox: "Lucas", nombre: "George Lucas" },
  ]),
  actuales: Object.freeze([
    { persona: "musk", inbox: "Musk", nombre: "Elon Musk" },
    { persona: "huang", inbox: "Huang", nombre: "Jensen Huang" },
    { persona: "murati", inbox: "Murati", nombre: "Mira Murati" },
    { persona: "lasseter", inbox: "Lasseter", nombre: "John Lasseter" },
    // Jony Ive (Carlos, 28-12-2026): un Actual más, con la misma entrega nativa a su Grok Bot.
    { persona: "ive", inbox: "Ive", nombre: "Jony Ive" },
  ]),
  // DeepAgents (Carlos, 28-12-2026): botón propio y «Uno en concreto…». NO entran en «Todos».
  deepagents: Object.freeze([
    { persona: "neo", inbox: "Neo", nombre: "Neo" },
    { persona: "trinity", inbox: "Trinity", nombre: "Trinity" },
    { persona: "morfeo", inbox: "Morfeo", nombre: "Morfeo" },
    { persona: "oraculo", inbox: "Oraculo", nombre: "Oráculo" },
  ]),
});
export const DESTINOS = Object.freeze(["ambos", "leyendas", "actuales", "deepagents"]);

const BANDO_DE = (() => {
  const m = {};
  for (const [bando, lista] of Object.entries(BANDOS)) for (const c of lista) m[c.inbox.toLowerCase()] = bando;
  // Otras sillas del Consejo que pueden aparecer en la bandeja.
  for (const n of ["buffett", "rams", "cook", "schultz"]) m[n] = "leyendas";
  for (const n of ["reynolds", "silva", "ratti", "shotwell", "porat", "y"]) m[n] = "actuales";
  for (const n of ["neo", "trinity", "morfeo", "oraculo"]) m[n] = "deepagents";
  Object.assign(m, { "steve jobs": "leyendas", "steve wozniak": "leyendas", "walt disney": "leyendas", "george lucas": "leyendas",
    "elon musk": "actuales", elon: "actuales", "jensen huang": "actuales", jensen: "actuales", "mira murati": "actuales", mira: "actuales",
    "john lasseter": "actuales", "carlos silva": "actuales" });
  return m;
})();

const NOMBRE_CORTO = {
  jobs: "Jobs", wozniak: "Wozniak", disney: "Disney", lucas: "Lucas", musk: "Musk", huang: "Huang",
  murati: "Murati", lasseter: "Lasseter", ive: "Ive", neo: "Neo", trinity: "Trinity", morfeo: "Morfeo", oraculo: "Oráculo", buffett: "Buffett", rams: "Rams", reynolds: "Reynolds", silva: "Carlos Silva",
};

const plano = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase();

export function bandoDe(nombre) {
  return BANDO_DE[plano(nombre)] || null;
}
export function nombreCorto(nombre) {
  const p = plano(nombre);
  return NOMBRE_CORTO[p] || String(nombre || "").trim();
}

const HORA = new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", hour: "2-digit", minute: "2-digit", hour12: false });
const DIA = new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", day: "2-digit", month: "2-digit" });
export function horaMadrid(iso) {
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return "";
  return DIA.format(t) + " " + HORA.format(t);
}

/** Todos los que pueden recibir un tema de la sala: consejeros de los dos bandos y los 4 DeepAgents. */
export const CONSEJEROS_SALA = Object.freeze([...BANDOS.leyendas, ...BANDOS.actuales, ...BANDOS.deepagents]);
/** Equipo de casa de cada DeepAgent (misma tabla que CASA_AGENTE de agente_encargar), en el slug del bot-inbox. */
export const CASA_DEEPAGENT = Object.freeze({ neo: "macstudio", trinity: "macstudio", morfeo: "macmini", oraculo: "macmini" });
const slugMaquina = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "");
export const PRESENCIA_FRESCA_S = 15 * 60;
/**
 * Máquina de un DeepAgent: donde late ahora (bot.yokup.com/api/presence, latido ≤15 min, el más
 * reciente; «NeoMBP14» cuenta como Neo), o su equipo de casa si no hay latido fresco.
 * Devuelve el slug normalizado que usa el bot-inbox (macstudio, macmini, macbookpronegro14…).
 */
export function maquinaDeepAgent(persona, presencia, ahoraMs = Date.now()) {
  const p = String(persona || "").toLowerCase();
  const casa = CASA_DEEPAGENT[p] || "";
  const filas = (Array.isArray(presencia) ? presencia : [])
    .filter((r) => r && slugMaquina(r.persona).startsWith(p) && slugMaquina(r.machine))
    .filter((r) => { const u = Number(r.updated); if (!Number.isFinite(u) || u <= 0) return false; const seg = u < 1e11 ? u : u / 1000; return ahoraMs / 1000 - seg <= PRESENCIA_FRESCA_S; })
    .sort((a, b) => Number(b.updated) - Number(a.updated));
  return filas.length ? slugMaquina(filas[0].machine) : casa;
}
const ALIAS_PERSONA = { elon: "musk", jensen: "huang", mira: "murati", steve: null };
/** Persona concreta (jobs…lasseter) o null. */
export function personaDestino(d) {
  const s = plano(d);
  if (!s) return null;
  if (CONSEJEROS_SALA.some((c) => c.persona === s)) return s;
  const porNombre = CONSEJEROS_SALA.find((c) => plano(c.nombre) === s || plano(c.inbox) === s);
  if (porNombre) return porNombre.persona;
  return ALIAS_PERSONA[s] || null;
}
export function consejeroDe(persona) {
  return CONSEJEROS_SALA.find((c) => c.persona === persona) || null;
}
export function bandoDePersona(persona) {
  for (const b of ["leyendas", "actuales", "deepagents"]) if (BANDOS[b].some((c) => c.persona === persona)) return b;
  return null;
}

export function normalizarDestino(d) {
  const s = plano(d || "ambos");
  if (s === "coetaneos") return "actuales";
  if (s === "todos") return "ambos";
  if (DESTINOS.includes(s)) return s;
  return personaDestino(s);
}

export function etiquetaDestino(destino) {
  const d = normalizarDestino(destino) || "ambos";
  if (d === "ambos") return "Todos";
  if (d === "leyendas") return "Leyendas";
  if (d === "actuales") return "Actuales";
  if (d === "deepagents") return "DeepAgents";
  const c = consejeroDe(d);
  return c ? c.nombre : d;
}

export function destinatarios(destino) {
  const d = normalizarDestino(destino);
  if (!d) return [];
  // «Todos» = solo consejeros (Leyendas + Actuales, Jony incluido). Los DeepAgents, solo con su botón o en concreto.
  if (d === "ambos") return [...BANDOS.leyendas, ...BANDOS.actuales];
  if (BANDOS[d]) return [...BANDOS[d]];
  const c = consejeroDe(d);
  return c ? [c] : [];
}

/** Mensaje de la bandeja → línea de la sala, o null si no es entre consejeros. */
export function lineaBandeja(m) {
  if (!m || typeof m !== "object") return null;
  if (m.de_tipo === "agente" || m.para_tipo === "agente") return null;
  const deBando = bandoDe(m.de), paraBando = bandoDe(m.para);
  if (!deBando || !paraBando) return null;
  const ts = Date.parse(m.hora);
  if (!Number.isFinite(ts)) return null;
  return {
    id: "b:" + String(m.id || ""),
    tipo: "consejeros",
    de: nombreCorto(m.de),
    de_bando: deBando,
    para: nombreCorto(m.para),
    para_bando: paraBando,
    entre_bandos: deBando !== paraBando,
    texto: String(m.texto || ""),
    ts: new Date(ts).toISOString(),
    hora: horaMadrid(m.hora),
    responde_a: m.responde_a ? "b:" + String(m.responde_a) : null,
  };
}

export function lineaCarlos(t) {
  if (!t || !t.id) return null;
  const destino = normalizarDestino(t.destino) || "ambos";
  return {
    id: "c:" + String(t.id),
    tipo: "carlos",
    de: "Carlos Silva",
    de_bando: "carlos",
    para: etiquetaDestino(destino),
    para_bando: destino,
    entre_bandos: destino === "ambos",
    texto: String(t.texto || ""),
    ts: t.ts,
    hora: horaMadrid(t.ts),
    ...(t.adjunto && t.adjunto.id ? { adjunto: t.adjunto } : {}),
    entrega: t.entrega || null,
    entregas: Array.isArray(t.entregas) ? t.entregas : [],
    ...(t.canal === "telegram" ? { canal: "telegram", origen: "vía Telegram" } : {}),
  };
}

/** Respuesta de un consejero en la sala (directa con token de máquina o copiada del bot-inbox). */
export function lineaRespuesta(r) {
  if (!r || !r.id || !consejeroDe(r.persona)) return null;
  const c = consejeroDe(r.persona);
  return {
    id: "r:" + String(r.id),
    tipo: "respuesta",
    de: c.nombre,
    persona: r.persona,
    de_bando: bandoDePersona(r.persona),
    para: "Carlos Silva",
    para_bando: "carlos",
    texto: limpiarAvisoPublicacion(r.texto),
    ts: r.ts,
    hora: horaMadrid(r.ts),
    responde_a: r.responde_a ? "c:" + String(r.responde_a) : null,
    encargo: r.encargo || null,
    via: r.via || "directa",
  };
}

/**
 * Carlos (t1403u, 28-12-2026): en los envíos a grupo, cada respuesta lleva su puesto dentro de su bando
 * (bando_pos) y cuántos de ese bando recibieron el tema (bando_total): «Leyenda 1/4», «Actual 2/5».
 * Se calcula al leer, así que vale también para los mensajes ya guardados. En «Uno en concreto…»
 * (bando_total 1) no se añade.
 */
export function numerarBandos(mensajes, temasCarlos) {
  const temas = new Map();
  for (const t of Array.isArray(temasCarlos) ? temasCarlos : []) if (t && t.id) temas.set(String(t.id), t);
  const cuenta = new Map();
  for (const m of Array.isArray(mensajes) ? mensajes : []) {
    if (!m || m.tipo !== "respuesta" || !m.responde_a || !m.de_bando) continue;
    const temaId = String(m.responde_a).replace(/^c:/, "");
    const tema = temas.get(temaId);
    if (!tema) continue;
    const bando = m.de_bando;
    let total = 0;
    const entregas = Array.isArray(tema.entregas) ? tema.entregas : [];
    if (entregas.length) total = entregas.filter((e) => e && bandoDePersona(e.persona) === bando).length;
    if (!total) {
      const d = normalizarDestino(tema.destino) || "ambos";
      if (consejeroDe(d)) total = bandoDePersona(d) === bando ? 1 : 0;
      else if (d === "ambos") total = bando === "deepagents" ? 0 : (BANDOS[bando] || []).length;
      else if (d === bando) total = (BANDOS[bando] || []).length;
    }
    const clave = temaId + "|" + bando;
    const pos = (cuenta.get(clave) || 0) + 1;
    cuenta.set(clave, pos);
    if (total > 1) { m.bando_pos = pos; m.bando_total = total; }
  }
  return mensajes;
}

/** Junta bandeja + temas de Carlos + respuestas de consejeros, orden cronológico, últimos «limite». */
export function juntar(mensajesBandeja, temasCarlos, limite = 80, respuestas = []) {
  const out = [];
  for (const m of Array.isArray(mensajesBandeja) ? mensajesBandeja : []) { const l = lineaBandeja(m); if (l) out.push(l); }
  for (const t of Array.isArray(temasCarlos) ? temasCarlos : []) { const l = lineaCarlos(t); if (l) out.push(l); }
  for (const r of Array.isArray(respuestas) ? respuestas : []) { const l = lineaRespuesta(r); if (l) out.push(l); }
  out.sort((a, b) => Date.parse(a.ts) - Date.parse(b.ts) || String(a.id).localeCompare(String(b.id)));
  numerarBandos(out, temasCarlos);
  const n = Math.min(300, Math.max(1, Number(limite) || 80));
  return out.slice(-n);
}

export function normalizarDoc(d) {
  if (d && Array.isArray(d.temas)) { if (!Array.isArray(d.respuestas)) d.respuestas = []; return d; }
  return { temas: [], respuestas: [], actualizado: null };
}

const MSG_ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{3,119}$/;
export function validarTema(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) return { error: "cuerpo inválido" };
  const texto = String(body.texto || "").replace(/\r\n/g, "\n").trim();
  if (!texto && body.adjunto) texto = "📎 " + String((typeof body.adjunto === "object" && body.adjunto.nombre) || "archivo adjunto").slice(0, 120); // adjunto sin texto (pt1454u)
  if (!texto) return { error: "falta texto" };
  if (texto.length > MAX_TEXTO_SALA) return { error: `texto demasiado largo (máx. ${MAX_TEXTO_SALA})` };
  const destino = normalizarDestino(body.destino);
  if (!destino) return { error: "destino inválido (ambos, leyendas, actuales o un consejero: " + CONSEJEROS_SALA.map((c) => c.persona).join(", ") + ")" };
  const id = String(body.msg_id || "").trim();
  if (!MSG_ID.test(id)) return { error: "msg_id inválido" };
  return { texto, destino, id };
}

export function textoEncargoSala(tema, consejero, autorNombre = "Carlos Silva") {
  const bando = BANDOS.leyendas.includes(consejero) ? "Leyendas" : BANDOS.deepagents.includes(consejero) ? "DeepAgent" : "Actuales";
  const para = etiquetaDestino(tema.destino);
  const solo = !!consejeroDe(normalizarDestino(tema.destino));
  return [
    `[sala-comun] Carlos Silva → ${para} · grupo «Leyendas ↔ Actuales» de ICQGram (admira.live/windows95)`,
    `Eres ${consejero.nombre} (${bando}). Estás en el grupo «Leyendas ↔ Actuales» de ICQGram con Carlos Silva y los demás consejeros de leyendas y actuales${bando === "DeepAgent" ? " y los DeepAgents" : ""}.`,
    solo ? `Carlos Silva se dirige a ti en concreto.` : `Carlos Silva se dirige a: ${para}.`,
    ...(tema.canal === "telegram" ? [`Canal: vía Telegram · inicio ${horaMadrid(tema.ts)} (hora de Madrid).`] : []),
    `Carlos Silva: ${tema.texto}`,
    bando === "DeepAgent"
      ? `Contesta breve y directo, como en un grupo de Telegram. Cierra este encargo con encargo_responder (done + tu respuesta, con publica=false porque es una conversación y no publica código): tu respuesta se publicará automáticamente en la sala para todos. Mensaje de la sala: ${tema.id}.`
      : `Contesta breve y directo, como en un grupo de Telegram. Cierra este encargo con encargo_responder (done + tu respuesta): tu respuesta se publicará automáticamente en la sala para todos. Mensaje de la sala: ${tema.id}.`,
  ].join("\n");
}

export const MAX_TEXTO_RESPUESTA = 1500;
/** Valida una respuesta directa de consejero: { tipo:"respuesta", persona, texto, responde_a?, msg_id? }. */
export function validarRespuesta(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) return { error: "cuerpo inválido" };
  const persona = personaDestino(body.persona);
  if (!persona) return { error: "persona inválida (" + CONSEJEROS_SALA.map((c) => c.persona).join(", ") + ")" };
  const texto = String(body.texto || "").replace(/\r\n/g, "\n").trim();
  if (!texto) return { error: "falta texto" };
  if (texto.length > MAX_TEXTO_RESPUESTA) return { error: `texto demasiado largo (máx. ${MAX_TEXTO_RESPUESTA})` };
  let responde_a = body.responde_a == null ? null : String(body.responde_a).trim().replace(/^c:/, "");
  if (responde_a && !MSG_ID.test(responde_a)) return { error: "responde_a inválido" };
  let id = body.msg_id == null ? "" : String(body.msg_id).trim();
  if (id && !MSG_ID.test(id)) return { error: "msg_id inválido" };
  return { persona, texto, responde_a: responde_a || null, id: id || null };
}

export const VENTANA_SYNC_MS = 72 * 3600 * 1000;
export const MAX_SYNC_SALA = 24;
/** Entregas de temas recientes cuyo encargo aún no tiene respuesta copiada en la sala. */
export function entregasPorSincronizar(doc, ahora = Date.now()) {
  const respuestas = (doc && doc.respuestas) || [];
  const copiadas = new Set(respuestas.filter((r) => Number(r.encargo) > 0).map((r) => Number(r.encargo)));
  const out = [];
  for (const t of (doc && doc.temas) || []) {
    if (ahora - Date.parse(t.ts) > VENTANA_SYNC_MS) continue;
    for (const e of Array.isArray(t.entregas) ? t.entregas : []) {
      const n = Number(e && e.encargo);
      if (!(n > 0) || copiadas.has(n)) continue;
      if (["cancelled"].includes(e.encargo_estado)) continue;
      if (["done", "terminado_sin_publicar"].includes(e.encargo_estado) && e.sin_respuesta) continue;
      out.push({ tema: t, entrega: e, encargo: n });
    }
  }
  return out.slice(-MAX_SYNC_SALA);
}

/**
 * Quita el aviso de la guardia de publicación que el bot-inbox añade a la nota cuando un cierre
 * queda «terminado sin publicar» (« · Para marcar el encargo como hecho hace falta … Queda como
 * «terminado sin publicar» …»). En la sala solo debe verse lo que dijo el consejero.
 */
export function limpiarAvisoPublicacion(texto) {
  let t = String(texto || "").trim();
  const cortes = [
    /\s*·?\s*Para marcar el encargo como hecho hace falta[\s\S]*$/i,
    /\s*·?\s*Queda como «terminado sin publicar»[\s\S]*$/i,
    /\s*·?\s*El PR o el sello no coinciden con lo publicado ahora\.[\s\S]*$/i,
  ];
  for (const rx of cortes) t = t.replace(rx, "").trim();
  return t;
}

/** Encargo cerrado (done) con nota → respuesta en la sala. */
export function respuestaDeEncargo(persona, temaId, item, ahora = Date.now()) {
  // «terminado_sin_publicar» también es un cierre con respuesta (Jobs y Disney cerraron así el 27-12-2026).
  if (!item || !["done", "terminado_sin_publicar"].includes(item.status)) return null;
  const texto = limpiarAvisoPublicacion(item.note || item.respuesta || "").slice(0, MAX_TEXTO_RESPUESTA);
  if (!texto || !consejeroDe(persona)) return null;
  let ts = Date.parse(String(item.done_at || item.updated_at || ""));
  if (!Number.isFinite(ts)) { const n = Number(item.done_at || item.updated_at); ts = Number.isFinite(n) && n > 0 ? (n < 1e11 ? n * 1000 : n) : ahora; }
  return { id: "enc-" + Number(item.id) + "-resp", persona, texto, responde_a: temaId, ts: new Date(Math.min(ts, ahora)).toISOString(), encargo: Number(item.id), via: "bot-inbox" };
}

/** Respuesta que el consejero dejó en su hilo 1:1 (chat:hilo:v1:<persona>, turno enc-<n>-resp) → respuesta en la sala. */
export function respuestaDeHilo(persona, temaId, encargo, turnos, ahora = Date.now()) {
  const id = "enc-" + Number(encargo) + "-resp";
  const t = (Array.isArray(turnos) ? turnos : []).find((x) => x && (x.id === id || Number(x.encargo) === Number(encargo)) && String(x.texto || "").trim());
  if (!t || !consejeroDe(persona)) return null;
  let ts = Date.parse(String(t.ts || ""));
  if (!Number.isFinite(ts)) ts = ahora;
  return { id, persona, texto: limpiarAvisoPublicacion(t.texto).slice(0, MAX_TEXTO_RESPUESTA), responde_a: temaId, ts: new Date(Math.min(ts, ahora)).toISOString(), encargo: Number(encargo), via: "hilo" };
}

/**
 * Carlos (t616u, 29-12-2026): «pestañas con cada uno de ellos si tenemos una conversación privada».
 * Mensajes de la sala que forman la conversación privada de Carlos con un consejero:
 *  a) los temas que Carlos dirigió a ese consejero en concreto (destino = persona, «Uno en concreto…»);
 *  b) las respuestas de ese consejero a esos temas (responde_a = c:<tema>);
 *  c) los mensajes de la bandeja entre consejeros que ese consejero cruzó con Carlos Silva.
 * Las respuestas a envíos de grupo (Todos / Leyendas / Actuales) no son privadas y no entran.
 */
export function mensajesPrivadosSala(mensajes, persona) {
  const p = personaDestino(persona);
  if (!p) return [];
  const lista = Array.isArray(mensajes) ? mensajes : [];
  const dirigidos = new Set();
  for (const m of lista) if (m && m.tipo === "carlos" && personaDestino(m.para_bando) === p) dirigidos.add(String(m.id));
  const corto = plano(nombreCorto((consejeroDe(p) || {}).inbox || p));
  const esEl = (nombre) => {
    const n = plano(nombre);
    return n === corto || personaDestino(n) === p;
  };
  const esCarlos = (nombre) => /^carlos( silva)?$/.test(plano(nombre));
  return lista.filter((m) => {
    if (!m) return false;
    if (m.tipo === "carlos") return dirigidos.has(String(m.id));
    if (m.tipo === "respuesta") return m.persona === p && !!m.responde_a && dirigidos.has(String(m.responde_a));
    if (m.tipo === "consejeros") return (esEl(m.de) && esCarlos(m.para)) || (esCarlos(m.de) && esEl(m.para));
    return false;
  });
}
