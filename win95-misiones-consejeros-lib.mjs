/**
 * Carpetas de consejero en «Misiones a DeepAgents» (Correo Admira / Win95).
 *
 * Censo: el mismo que ICQGram y la Bandeja de Win95
 * (win95-presencia-lib CONSEJEROS / CONSEJEROS_BANDEJA / CONSEJEROS_ICQ):
 * 5 actuales y 4 leyendas. No se inventan nombres.
 *
 * Carlos (t472u / 30-11-2026 13:32, hora de Madrid) confirmó que el quinto
 * consejero actual es Jony Ive. El Consejo completo (consejo-sillas-lib)
 * tiene 16 sillas (dos vacantes: COO de Leyendas y CFO de Coetáneos); sillas.js
 * añade también a Y, y yk-quien.js lista a Reynolds. Esa silla aún no está en el
 * censo de Win95, así que no tiene carpeta aquí.
 *
 * Asignación de una misión a un consejero, en este orden:
 *  1) campos del encargo (consejero, creado_por, solicitante, origen, from_name, de, from, para);
 *  2) texto (acción, asunto, cuerpo) si nombra a un consejero del censo;
 *  3) DeepAgent de destino, solo si sillas.js / yk-quien lo empareja con un
 *     consejero de este censo (Trinity→Murati, Cypher→Huang, Merovingio→Musk,
 *     Mouse→Lasseter, Arquitecto→Ive). Oráculo ya no tiene silla (la CFO
 *     coetánea está vacante). «Carlos (Arquitecto)» no cuenta
 *     como el DeepAgent Arquitecto.
 * Si no hay consejero, la misión va a «Sin consejero».
 */
export const CUENTA_ACTUALES = "actuales";
export const CUENTA_LEYENDAS = "leyendas";

export const CONSEJEROS_MAIL = Object.freeze([
  { id: "jobs", cuenta: CUENTA_LEYENDAS, nombre: "Steve Jobs", claves: ["jobs", "stevejobs", "steve jobs"] },
  { id: "wozniak", cuenta: CUENTA_LEYENDAS, nombre: "Steve Wozniak", claves: ["wozniak", "stevewozniak", "steve wozniak", "woz"] },
  { id: "disney", cuenta: CUENTA_LEYENDAS, nombre: "Walt Disney", claves: ["disney", "waltdisney", "walt disney", "walt"] },
  { id: "lucas", cuenta: CUENTA_LEYENDAS, nombre: "George Lucas", claves: ["lucas", "georgelucas", "george lucas", "george"] },
  { id: "musk", cuenta: CUENTA_ACTUALES, nombre: "Elon Musk", claves: ["musk", "elonmusk", "elon musk", "elon"] },
  { id: "huang", cuenta: CUENTA_ACTUALES, nombre: "Jensen Huang", claves: ["huang", "jensenhuang", "jensen huang", "jensen"] },
  { id: "murati", cuenta: CUENTA_ACTUALES, nombre: "Mira Murati", claves: ["murati", "miramurati", "mira murati", "mira"] },
  { id: "lasseter", cuenta: CUENTA_ACTUALES, nombre: "John Lasseter", claves: ["lasseter", "johnlasseter", "john lasseter"] },
  { id: "ive", cuenta: CUENTA_ACTUALES, nombre: "Jony Ive", claves: ["ive", "jonyive", "jony ive", "jony"] },
]);

export const CONSEJEROS_ACTUALES = Object.freeze(CONSEJEROS_MAIL.filter((c) => c.cuenta === CUENTA_ACTUALES));
export const CONSEJEROS_LEYENDAS = Object.freeze(CONSEJEROS_MAIL.filter((c) => c.cuenta === CUENTA_LEYENDAS));

export const SIN_CONSEJERO = Object.freeze({
  id: "sin-consejero",
  cuenta: null,
  nombre: "Sin consejero",
  claves: ["sinconsejero"],
});

export const GRUPOS_MAIL = Object.freeze([
  { id: "actuales", cuenta: CUENTA_ACTUALES, nombre: "Consejeros actuales", abiertoPorDefecto: true },
  { id: "legendarios", cuenta: CUENTA_LEYENDAS, nombre: "Legendarios", abiertoPorDefecto: false },
]);

/** DeepAgent → consejero del censo Win95. Fuente: mcp/server/src/sillas.js y yk-quien.js. */
export const DEEPAGENT_A_CONSEJERO = Object.freeze({
  trinity: "murati",
  merovingio: "musk",
  cypher: "huang",
  mouse: "lasseter",
  arquitecto: "ive",
});

const plain = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const compact = (s) => plain(s).replace(/\s+/g, "");

export function consejeroPorId(id) {
  const k = String(id || "");
  if (k === SIN_CONSEJERO.id) return SIN_CONSEJERO;
  return CONSEJEROS_MAIL.find((c) => c.id === k) || null;
}

export function consejeroPorTexto(s) {
  const raw = String(s || "").trim();
  if (!raw) return null;
  const k = compact(raw);
  if (!k) return null;
  // Coincidencia exacta del nombre o de una clave (p. ej. «Elon Musk», «musk»).
  for (const c of CONSEJEROS_MAIL) {
    if (compact(c.nombre) === k || compact(c.id) === k) return c;
    if (c.claves.some((a) => compact(a) === k)) return c;
  }
  // El texto menciona un consejero (asunto, cuerpo, «de»). Las claves cortas
  // («woz», «mira», «elon») solo valen como palabra entera.
  const words = " " + plain(raw) + " ";
  let hit = null;
  for (const c of CONSEJEROS_MAIL) {
    const nombres = [c.nombre, c.id, ...c.claves].map((a) => plain(a)).filter(Boolean);
    for (const n of nombres) {
      if (!n) continue;
      const ok = n.length >= 5 ? words.includes(n) : words.includes(" " + n + " ");
      if (!ok) continue;
      if (hit && hit.id !== c.id) return null; // dos consejeros distintos: no se inventa uno
      hit = c;
      break;
    }
  }
  return hit;
}

export function consejeroPorDeepAgent(nombre) {
  const k = compact(nombre);
  if (!k) return null;
  for (const [agente, id] of Object.entries(DEEPAGENT_A_CONSEJERO)) {
    if (k === agente || k.startsWith(agente)) return consejeroPorId(id);
  }
  return null;
}

const CAMPOS_DIRECTOS = [
  "consejero", "creado_por", "solicitante", "origen", "from_name", "de", "from", "para", "to",
];
const CAMPOS_TEXTO = ["accion", "asunto", "subj", "cuerpo", "body", "texto", "text"];
const CAMPOS_AGENTE = ["nombre", "target_persona", "paraAg", "persona"];

function noEsFirmaArquitecto(s) {
  const k = compact(s);
  if (!k) return false;
  if (/^carlosarquitecto$/.test(k) || /^contador1harquitecto$/.test(k) || /^contador1hcarlossilva$/.test(k)) return false;
  if (k === "arquitecto" || k === "carlos" || k === "carlossilva" || k === "carlossilvasantin") return false;
  return true;
}

export function resolverConsejeroMision(item) {
  const x = item && typeof item === "object" ? item : {};
  if (x.consejeroId) {
    const ya = consejeroPorId(x.consejeroId);
    if (ya) return ya;
  }
  for (const campo of CAMPOS_DIRECTOS) {
    const v = x[campo];
    if (!v || !noEsFirmaArquitecto(v)) continue;
    const c = consejeroPorTexto(v);
    if (c) return c;
  }
  for (const campo of CAMPOS_TEXTO) {
    const c = consejeroPorTexto(x[campo]);
    if (c) return c;
  }
  for (const campo of CAMPOS_AGENTE) {
    const c = consejeroPorDeepAgent(x[campo]);
    if (c) return c;
  }
  // «Trinity · MacStudio» en para/de
  for (const campo of ["para", "de", "to", "from", "paraAg"]) {
    const c = consejeroPorDeepAgent(String(x[campo] || "").split("·")[0]);
    if (c) return c;
  }
  return SIN_CONSEJERO;
}

export function contarMisionesConsejero(items) {
  const list = Array.isArray(items) ? items : [];
  const counts = { [SIN_CONSEJERO.id]: 0 };
  for (const c of CONSEJEROS_MAIL) counts[c.id] = 0;
  for (const it of list) {
    const c = resolverConsejeroMision(it);
    counts[c.id] = (counts[c.id] || 0) + 1;
  }
  const deGrupo = (cuenta) => CONSEJEROS_MAIL.filter((c) => c.cuenta === cuenta).reduce((n, c) => n + (counts[c.id] || 0), 0);
  return {
    counts,
    total: list.length,
    actuales: deGrupo(CUENTA_ACTUALES),
    leyendas: deGrupo(CUENTA_LEYENDAS),
    sin: counts[SIN_CONSEJERO.id] || 0,
  };
}

export function esMisionDeSeleccion(item, sel) {
  if (!sel) return true;
  const c = resolverConsejeroMision(item);
  if (sel.consejero) return c.id === String(sel.consejero);
  if (sel.grupo === "actuales") return c.cuenta === CUENTA_ACTUALES;
  if (sel.grupo === "legendarios" || sel.grupo === "leyendas") return c.cuenta === CUENTA_LEYENDAS;
  if (sel.grupo === "sin-consejero" || sel.consejero === SIN_CONSEJERO.id) return c.id === SIN_CONSEJERO.id;
  return true;
}
