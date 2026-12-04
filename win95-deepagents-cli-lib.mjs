/**
 * win95-deepagents-cli-lib.mjs — registro de comunicaciones Consejo ↔ DeepAgents y panel
 * «CLI DeepAgents» de admira.live/windows95 (Carlos t1457u, 27-11-2026 10:58 Madrid):
 * «quiero ver todas las comunicaciones con los DeepAgents registradas en win95 de admira.live
 *  y cuando estén trabajando los deepagents por instrucciones de los consejeros debajo con el
 *  cli viendo qué hacen».
 *
 * Fuentes reales (solo lectura): bandeja pública de bot.yokup.com por DeepAgent (encargos en
 * cualquier estado), mensajes consejero_mensaje con de_tipo/para_tipo «agente» y latidos de
 * bot.yokup.com/api/presence. Nunca se fabrican líneas de terminal: si el agente no emite
 * stdout en vivo, streamEnVivo=false y una nota honesta. Texto saneado: sin tokens, claves,
 * contraseñas, IPs, MACs ni correos (sanear de win95-misiones-lib.mjs).
 */
import { sanear } from "./win95-misiones-lib.mjs";
import { fechaMadrid, horaMadrid } from "./win95-comunicaciones-lib.mjs";
import { listarConsejeros, personaCanonica, generacionDe, SILLA_CLAVE } from "./consejo-sillas-lib.mjs";

export const DA_COM_URL = "/api/win95/deepagents-comunicaciones";
export const DA_LEIDOS_KEY = "admira-win95-dacom-leidos";
export const MAX_LEIDOS_DA = 2000;
export const DA_CLI_CADA_SEG = 15;
export const MAX_COMUNICACIONES = 240;
export const MAX_POR_AGENTE = 40;
export const MAX_TEXTO_DA = 4000;
export const LATIDO_VIVO_MS = 15 * 60 * 1000;
export const NOTA_STREAM = "Sin stream de terminal en vivo todavía; mostrando eventos reales del encargo y latido";

/** CC real de cada hilo consejero · DeepAgent (Carlos siempre ve y queda en copia). */
export const CC_CARLOS = "Carlos Silva";

/** Nombre corto de carpeta, como los pidió Carlos: «Elon · Morfeo», «Huang · Neo». */
export const CONSEJERO_CARPETA = {
  musk: "Elon", elon: "Elon", elonmusk: "Elon",
  huang: "Huang", jensen: "Huang", jensenhuang: "Huang",
  jobs: "Jobs", stevejobs: "Jobs",
  wozniak: "Wozniak", woz: "Wozniak", stevewozniak: "Wozniak",
  disney: "Disney", waltdisney: "Disney",
  lucas: "Lucas", georgelucas: "Lucas",
  murati: "Murati", mira: "Murati", miramurati: "Murati",
  lasseter: "Lasseter", johnlasseter: "Lasseter",
  ive: "Ive", jony: "Ive", jonyive: "Ive",
  porat: "Porat", ruth: "Porat", ruthporat: "Porat",
  ratti: "Ratti", carlo: "Ratti", carloratti: "Ratti", carlosratti: "Ratti",
  reynolds: "Reynolds", ryan: "Reynolds", ryanreynolds: "Reynolds",
  cook: "Cook", tim: "Cook", timcook: "Cook",
  buffett: "Buffett", warren: "Buffett", warrenbuffett: "Buffett",
  rams: "Rams", dieter: "Rams", dieterrams: "Rams",
  schultz: "Schultz", howard: "Schultz", howardschultz: "Schultz",
  y: "Y",
  arquitecto: "Arquitecto",
  carlos: "Carlos Silva", carlossilva: "Carlos Silva",
  carlossilvasantin: "Carlos Silva",
};

/** DeepAgents de la flota. Los cuatro primeros ya tienen subcarpeta fija en «Misiones». */
export const DEEPAGENTS_COM = [
  { persona: "Neo", nombre: "Neo", id: "neo" },
  { persona: "Trinity", nombre: "Trinity", id: "trinity" },
  { persona: "Morfeo", nombre: "Morfeo", id: "morfeo" },
  { persona: "Oraculo", nombre: "Oráculo", id: "oraculo" },
  { persona: "Smith", nombre: "Smith", id: "smith" },
  { persona: "Merovingio", nombre: "Merovingio", id: "merovingio" },
  { persona: "Niobe", nombre: "Niobe", id: "niobe" },
  { persona: "Cypher", nombre: "Cypher", id: "cypher" },
  { persona: "Arquitecto", nombre: "Arquitecto", id: "arquitecto" },
  { persona: "Switch", nombre: "Switch", id: "switch" },
  { persona: "Link", nombre: "Link", id: "link" },
  { persona: "Persefone", nombre: "Perséfone", id: "persefone" },
  { persona: "Seraph", nombre: "Seraph", id: "seraph" },
];
export const ESTADOS_ES = {
  pending: "pendiente", ack: "acusado", in_progress: "en curso", blocked: "bloqueado",
  done: "hecho", cancelled: "anulado", failed: "fallido",
  // #8135: el bot-inbox deja así lo cerrado sin PR en el sello vivo; antes caía a «pendiente».
  terminado_sin_publicar: "terminado sin publicar",
};
export const TRABAJANDO = new Set(["ack", "in_progress"]);

const plain = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");

/** «Oraculo», «oráculo», «OraculoAdmiraNeXT03» → ficha del DeepAgent (o null). */
export function agenteDe(s) {
  const k = plain(s);
  if (!k) return null;
  for (const a of DEEPAGENTS_COM) {
    const p = plain(a.persona);
    if (k === p || k.startsWith(p)) return a;
  }
  return null;
}

export function asMs(v) {
  if (v == null || v === "" || v === "None" || v === "null") return 0;
  if (typeof v === "number" || /^\d+(\.\d+)?$/.test(String(v).trim())) {
    const n = Number(v);
    if (!Number.isFinite(n) || n <= 0) return 0;
    return n < 1e12 ? Math.round(n * 1000) : Math.round(n);
  }
  const p = Date.parse(v);
  return Number.isFinite(p) ? p : 0;
}

const PREFIJO_SISTEMA = /^(status-web|yokup-desk|yokup|task-web|bot-inbox|system)\b/i;

/** «status-web · Jensen Huang (por orden de Carlos Silva,» → «Jensen Huang»; «JobsGrokBot» → «Jobs».
 *  «por orden de Carlos» sin consejero → Carlos Silva. Prefijos de sistema (status-web, yokup-desk)
 *  sin un consejero real se quedan vacíos para que la carpeta sea «Sistema». */
export function consejeroDe(from) {
  let s = sanear(String(from || ""));
  const porOrden = /por orden de carlos/i.test(s);
  s = s.replace(/^\s*[\w-]+\s*·\s*/, "");
  s = s.replace(/\(.*$/, "").replace(/GrokBot\b/gi, "").replace(/\s*por orden de carlos.*$/i, "").replace(/\s+/g, " ").trim();
  if (!s) return porOrden ? REMITENTE_CARLOS : "Consejo de Silicio";
  return s.slice(0, 60);
}

/** Máquina legible, sin IPs ni direcciones. */
export function maquinaDe(v) {
  const s = String(v || "").trim();
  if (!s || /\d{1,3}(\.\d{1,3}){3}/.test(s) || /:/.test(s) || /@/.test(s)) return "";
  return s.replace(/[^\w.\-áéíóúñ ]/gi, "").trim().slice(0, 40);
}

/** CLI o app de escritorio, a partir de host/origen/app del latido o del encargo.
 *  Se mira el texto crudo (con guiones) para reconocer «Claude-app» y «Claude-cli». */
export function tipoAppDe(c) {
  /* 1) Modo del encargo, si lo trae escrito (t1480u/t1482u): nunca se adivina. */
  const texto = String((c && (c.texto || c.text || c.body || c.cuerpo || c.textoFichero || c.entrega || "")) || "");
  const entrega = texto.match(/\[entrega\][^\n]*\bmodo\s*=\s*(cli|desktop)\b/i);
  if (entrega) return entrega[1].toLowerCase() === "desktop" ? "App" : "CLI";
  const pedida = texto.match(/Entrega pedida:\s*([^\n.]+)/i);
  if (pedida) {
    const p = pedida[1].toLowerCase();
    if (/escritorio|desktop|\bapp\b/.test(p)) return "App";
    if (/\bcli\b/.test(p)) return "CLI";
  }
  /* 2) Tipo de sesión/app conocido (latido, host, origen, campo app). */
  const raw = [c && (c.host || c.origen || c.app || c.fuente || c.runtime || c.open || c.tipoApp || "")].filter(Boolean).join(" ").toLowerCase();
  if (!raw.trim()) return "";
  if (raw === "cli" || raw === "app") return raw === "app" ? "App" : "CLI";
  if (/(desktop|escritorio|(^|[^a-z0-9])app([^a-z0-9]|$)|-app\b)/i.test(raw)) return "App";
  if (/(^|[^a-z0-9])cli([^a-z0-9]|$)|-cli\b/i.test(raw)) return "CLI";
  return "";
}

/** CLI, App o «?» si no se sabe (t1482u: nunca en blanco ni un valor inventado). */
export function appDeCom(c, latidos) {
  const filled = completarAppDesdeLatido(c, latidos);
  const a = filled && filled.app;
  return a === "CLI" || a === "App" ? a : "?";
}

function hostLimpio(v) {
  const s = String(v || "").trim().slice(0, 40);
  if (!s || /\d{1,3}(?:\.\d{1,3}){3}/.test(s) || /:/.test(s) || /@/.test(s)) return "";
  return s;
}

/** Mismo equipo, usando el censo si se puede, sin comparar IPs. */
export function mismaMaquinaDA(a, b) {
  const ea = equipoCarpetaDe(a);
  const eb = equipoCarpetaDe(b);
  if (ea && eb) return ea.id === eb.id;
  const pa = plain(a), pb = plain(b);
  return !!(pa && pb && pa === pb);
}

/** Rellena app (CLI/App) desde el latido de ese DeepAgent si el encargo no lo trae.
 *  Solo si la máquina coincide, o si el mensaje no trae máquina. */
export function completarAppDesdeLatido(com, latidos) {
  if (!com || typeof com !== "object") return com;
  const actual = tipoAppDe(com) || com.app || "";
  if (actual === "CLI" || actual === "App") return { ...com, app: actual };
  const lat = latidos && (latidos[com.persona] || (com.agenteId && latidos[com.agenteId]));
  if (!lat) return { ...com, app: "?" };
  if (com.maquina && lat.maquina && !mismaMaquinaDA(com.maquina, lat.maquina)) return { ...com, app: "?" };
  const app = tipoAppDe({ host: lat.host, origen: lat.origen, runtime: lat.runtime, open: lat.open, app: lat.app });
  return { ...com, app: app || "?", host: com.host || lat.host || "", origen: com.origen || lat.origen || "" };
}

/** Correos de Carlos (nunca se muestran; solo sirven para el nombre visible). */
export const EMAILS_CARLOS = Object.freeze(["csilva@admira.com", "csilvasantin@gmail.com"]);
export const REMITENTE_CARLOS = "Carlos Silva";

export function esEmailCarlos(email) {
  const e = String(email || "").trim().toLowerCase();
  return EMAILS_CARLOS.includes(e);
}

/** «Jony / Arquitecto», «John / Morfeo»: etiqueta de pareja, se conserva tal cual (t163u/t168u). */
export function etiquetaParejaDe(s) {
  const t = String(s || "").replace(/\s+/g, " ").trim();
  const m = t.match(/^([^/\n]{1,40}?)\s*\/\s*([^/\n]{1,40})$/);
  if (!m) return "";
  const a = m[1].trim();
  const b = m[2].trim();
  if (!a || !b) return "";
  return (a + " / " + b).slice(0, 40);
}

/** «Jensen Huang» → «Huang»; «Elon Musk» → «Elon»; «Carlos Silva» → «Carlos Silva».
 *  Las parejas con barra («Jony / Arquitecto», «John / Morfeo») no se recortan ni se
 *  convierten: la barra es el formato de remitente (t163u/t168u). «Arquitecto» a secas
 *  sigue siendo Arquitecto (el rol o el agente), no Carlos. */
export function nombreConsejeroCarpeta(from) {
  const crudo = String(from || "");
  const pareja = etiquetaParejaDe(crudo) || etiquetaParejaDe(consejeroDe(from));
  if (pareja) return pareja;
  const raw = consejeroDe(from);
  const k = plain(raw);
  if (CONSEJERO_CARPETA[k]) return CONSEJERO_CARPETA[k];
  const first = plain(String(raw).split(/\s+/)[0] || "");
  if (first && CONSEJERO_CARPETA[first]) return CONSEJERO_CARPETA[first];
  if (/por orden de carlos/i.test(crudo) && (!raw || agenteDe(raw))) return REMITENTE_CARLOS;
  if (PREFIJO_SISTEMA.test(crudo.trim()) && (agenteDe(raw) || !k || k === "consejodesilicio")) return "Sistema";
  if (agenteDe(from) || agenteDe(raw)) return null;
  if (raw === "Consejo de Silicio") return "Consejo";
  if (raw === "Arquitecto") return "Arquitecto";
  if (PREFIJO_SISTEMA.test(crudo.trim())) return "Sistema";
  return raw.slice(0, 24);
}

/** Remitente visible en De: Carlos Silva si es Carlos; pareja literal si viene «X / Y»;
 *  si no, el nombre corto del consejero. Nunca escribe el correo. */
export function remitenteVisible(from, { email } = {}) {
  const crudo = String(from || "").trim();
  if (!crudo) return esEmailCarlos(email) ? REMITENTE_CARLOS : "";
  const pareja = etiquetaParejaDe(from);
  if (pareja) return pareja;
  const corto = nombreConsejeroCarpeta(from);
  if (corto === REMITENTE_CARLOS) return REMITENTE_CARLOS;
  if (corto && corto !== "Sistema" && corto !== "Consejo") return corto;
  if (esEmailCarlos(email)) return REMITENTE_CARLOS;
  if (corto && corto !== "Consejo") return corto;
  return crudo.slice(0, 40);
}

export function parejaIdDe(consejeroNombre, agenteId) {
  return plain(consejeroNombre) + "-" + String(agenteId || "");
}

/** Primera línea con contenido, saltando el sello «[entrega] …» (encargo #8135: el MCP lo pone delante
 *  porque la bandeja pública recorta el texto a 140 caracteres y al final se perdía). */
export function primeraLineaUtil(texto) {
  const lineas = String(texto || "").split("\n").map((l) => l.trim());
  return lineas.find((l) => l && !/^\[entrega\]/i.test(l)) || lineas[0] || "";
}

/** Pareja consejero/Arquitecto · DeepAgent a partir de De/Para, en ambos sentidos. */
export function parejaDeCom(c) {
  if (!c || typeof c !== "object") return null;
  const ag = agenteDe(c.persona) || agenteDe(c.para) || agenteDe(c.de)
    || (c.agenteId ? DEEPAGENTS_COM.find((a) => a.id === c.agenteId) : null);
  if (!ag) return null;
  const deEsAgente = !!(agenteDe(c.de) && agenteDe(c.de).id === ag.id);
  const otro = deEsAgente ? (c.para || "") : (c.de || "");
  const consejero = nombreConsejeroCarpeta(otro);
  if (agenteDe(otro) && !consejero) return null;
  const nombreCons = consejero || "Consejo";
  return {
    id: parejaIdDe(nombreCons, ag.id),
    nombre: nombreCons + " · " + ag.nombre,
    consejero: nombreCons,
    agente: ag.nombre,
    agenteId: ag.id,
    persona: ag.persona,
  };
}


/** Todas las carpetas donde se ve una comunicación: la pareja De/Para y, si hay, la copia al consejero. */
export function parejasDeCom(c) {
  const base = (c && (c.pareja || parejaDeCom(c))) || null;
  const out = [];
  if (base) out.push(base);
  const cons = c && (c.consejeroNombre || c.consejeroId);
  if (cons) {
    const ag = agenteDe(c.persona) || agenteDe(c.para) || (c.agenteId ? DEEPAGENTS_COM.find((a) => a.id === c.agenteId) : null);
    const nombreCons = nombreConsejeroCarpeta(c.consejeroNombre || c.consejeroId);
    if (ag && nombreCons) {
      const extra = {
        id: parejaIdDe(nombreCons, ag.id),
        nombre: nombreCons + " · " + ag.nombre,
        consejero: nombreCons,
        agente: ag.nombre,
        agenteId: ag.id,
        persona: ag.persona,
      };
      if (!out.some((x) => x.id === extra.id)) out.push(extra);
    }
  }
  return out;
}

function diaMadridDA(ms) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(ms));
}

function comEsDeHoy(c, ahora) {
  const t = ahora || Date.now();
  const ms = (c && (c.cuandoMs || c.inicioMs || c.finMs || c.enviadoMs)) || 0;
  if (!ms) return false;
  return diaMadridDA(ms) === diaMadridDA(t);
}

export function agruparParejas(comunicaciones, ahora) {
  const map = new Map();
  const t = ahora || Date.now();
  for (const c of Array.isArray(comunicaciones) ? comunicaciones : []) {
    for (const p of parejasDeCom(c)) {
      let row = map.get(p.id);
      if (!row) {
        row = { id: p.id, nombre: p.nombre, consejero: p.consejero, agente: p.agente, agenteId: p.agenteId, persona: p.persona, total: 0, hoy: 0, cuandoMs: 0 };
        map.set(p.id, row);
      }
      row.total += 1;
      if (comEsDeHoy(c, t)) row.hoy += 1;
      if ((c.cuandoMs || 0) > row.cuandoMs) row.cuandoMs = c.cuandoMs || 0;
    }
  }
  return [...map.values()].sort((a, b) => b.cuandoMs - a.cuandoMs || a.nombre.localeCompare(b.nombre, "es"));
}

/** Equipos canónicos de «Por equipo» (Carlos t1262u): 01–05, MBP14/16, Mac Studio, Mac Mini. */
export const EQUIPOS_DACOM = Object.freeze([
  { id: "admiranext01", nombre: "AdmiraNeXT01", claves: ["admiranext01", "admiranext1", "01"] },
  { id: "admiranext02", nombre: "AdmiraNeXT02", claves: ["admiranext02", "admiranext2", "02"] },
  { id: "admiranext03", nombre: "AdmiraNeXT03", claves: ["admiranext03", "admiranext3", "03"] },
  { id: "admiranext04", nombre: "AdmiraNeXT04", claves: ["admiranext04", "admiranext4", "04"] },
  { id: "admiranext05", nombre: "AdmiraNeXT05", claves: ["admiranext05", "admiranext5", "05"] },
  { id: "mbp14", nombre: "MBP14", claves: ["mbp14", "macbookpro14", "macbookpro14negro", "macbookpronegro14", "macbookpronegro", "macbookpron", "macbook-pro-negro-14"] },
  { id: "mbp16", nombre: "MBP16", claves: ["mbp16", "macbookpro16", "macbook-pro-16"] },
  { id: "mbaazul", nombre: "MBA Azul", claves: ["mbaazul", "macbookairazul", "macbookairazul"] },
  { id: "mbaplata", nombre: "MBA Plata", claves: ["mbaplata", "macbookairplata", "macbookair16plata"] },
  { id: "mbarosa", nombre: "MBA Rosa", claves: ["mbarosa", "macbookairrosa"] },
  { id: "mbacrema", nombre: "MBA Crema", claves: ["mbacrema", "macbookaircrema"] },
  { id: "macstudio", nombre: "Mac Studio", claves: ["macstudio", "mac studio"] },
  { id: "macmini", nombre: "Mac Mini", claves: ["macmini", "mac mini"] },
]);

export const SIN_EQUIPO = Object.freeze({ id: "sin-equipo", nombre: "Sin equipo", claves: [] });

/** Los cuatro DeepAgents a los que se pide la tarea (Carlos t1262u). Otros aparecen si hay correo. */
export const DEEPAGENTS_DACOM_CARPETA = Object.freeze([
  { id: "trinity", nombre: "Trinity" },
  { id: "neo", nombre: "Neo" },
  { id: "oraculo", nombre: "Oráculo" },
  { id: "morfeo", nombre: "Morfeo" },
]);

export const ARQUITECTO_CARPETA = Object.freeze({ id: "arquitecto", nombre: "Carlos Silva", cuenta: "arquitecto" });
export const SISTEMA_CARPETA = Object.freeze({ id: "sistema", nombre: "Sistema", cuenta: "sistema" });

export const CONSEJEROS_DACOM_ACTUALES = Object.freeze(
  listarConsejeros("coetaneos").map((c) => ({ id: plain(c.silla || c.persona), nombre: c.silla || c.persona, persona: c.persona, cuenta: "actuales" })),
);
export const CONSEJEROS_DACOM_LEYENDAS = Object.freeze(
  listarConsejeros("leyendas").map((c) => ({ id: plain(c.silla || c.persona), nombre: c.silla || c.persona, persona: c.persona, cuenta: "leyendas" })),
);

function claveMaquina(v) {
  return plain(maquinaDe(v) || v);
}

/** «macstudio», «MacBookPro14», «AdmiraNeXT02» → carpeta canónica, o null. */
export function equipoCarpetaDe(v) {
  const k = claveMaquina(v);
  if (!k) return null;
  // Evitar que «mbp16» case con un alias corto ambiguo: coincidencia exacta de id o clave, o nombre.
  for (const e of EQUIPOS_DACOM) {
    if (k === e.id || k === plain(e.nombre)) return e;
    if ((e.claves || []).some((c) => k === plain(c))) return e;
  }
  // «AdmiraNeXT 02», «oraculoadmiranext04»
  const m = k.match(/admiranext0?([1-5])$/);
  if (m) return EQUIPOS_DACOM.find((e) => e.id === "admiranext0" + m[1]) || null;
  if (/mbp14|macbookpro14|macbookpronegro|macbookpro.?negro.?14/.test(k)) return EQUIPOS_DACOM.find((e) => e.id === "mbp14") || null;
  if (/mbp16|macbookpro16|macbook-pro-16/.test(k)) return EQUIPOS_DACOM.find((e) => e.id === "mbp16") || null;
  if (/macbookairazul|mbaazul/.test(k)) return EQUIPOS_DACOM.find((e) => e.id === "mbaazul") || null;
  if (/macbookairrosa|mbarosa/.test(k)) return EQUIPOS_DACOM.find((e) => e.id === "mbarosa") || null;
  if (/macbookaircrema|mbacrema/.test(k)) return EQUIPOS_DACOM.find((e) => e.id === "mbacrema") || null;
  if (/macbookairplata|macbookair16plata|mbaplata/.test(k)) return EQUIPOS_DACOM.find((e) => e.id === "mbaplata") || null;
  if (/macstudio/.test(k)) return EQUIPOS_DACOM.find((e) => e.id === "macstudio") || null;
  if (/macmini/.test(k)) return EQUIPOS_DACOM.find((e) => e.id === "macmini") || null;
  return null;
}

export function equipoDeCom(c) {
  return equipoCarpetaDe((c && (c.maquina || c.equipo || c.target_machine || c.maquinaId)) || "") || SIN_EQUIPO;
}

export function agenteCarpetaDe(c) {
  const ag = agenteDe((c && (c.persona || c.agenteId || c.agente || c.nombre || c.para || c.de)) || "")
    || (c && c.agenteId ? DEEPAGENTS_COM.find((a) => a.id === c.agenteId) : null);
  if (!ag) return null;
  return { id: ag.id, nombre: ag.nombre, persona: ag.persona };
}

/** Arquitecto (Carlos) o un consejero de las 16 sillas; nunca un DeepAgent. */
export function consejeroCarpetaDe(from) {
  const raw = String(from || "").trim();
  if (!raw) return null;
  if (agenteDe(raw) && !plain(nombreConsejeroCarpeta(raw) || "") && plain(raw) !== "arquitecto") return null;
  const pareja = etiquetaParejaDe(raw);
  if (pareja) {
    const izq = pareja.split(" / ")[0];
    return consejeroCarpetaDe(izq);
  }
  const corto = nombreConsejeroCarpeta(raw);
  if (corto === "Arquitecto" || corto === REMITENTE_CARLOS) return ARQUITECTO_CARPETA;
  if (corto === "Sistema") return SISTEMA_CARPETA;
  const k = plain(corto || raw);
  if (k === "arquitecto" || k === "carlos" || k === "carlossilva" || k === "carlossilvasantin") return ARQUITECTO_CARPETA;
  const canon = personaCanonica(corto) || personaCanonica(raw);
  if (!canon) {
    if (corto && CONSEJERO_CARPETA[plain(corto)]) {
      // Y u otros alias no sentados en sillas
      const id = plain(corto);
      return { id, nombre: corto, persona: corto, cuenta: null };
    }
    return null;
  }
  const gen = generacionDe(canon);
  const nombre = SILLA_CLAVE[canon] || canon;
  const cuenta = gen === "coetaneos" ? "actuales" : (gen === "leyendas" ? "leyendas" : null);
  return { id: plain(nombre), nombre, persona: canon, cuenta };
}

/** Todos los consejeros (y el Arquitecto) de un hilo, en ambos sentidos y en copia. */
export function consejerosDeCom(c) {
  if (!c || typeof c !== "object") return [];
  const seen = new Set();
  const out = [];
  const add = (v) => {
    String(v || "").split(/[·,;]/).forEach((part) => {
      const r = consejeroCarpetaDe(part);
      if (r && r.id && !seen.has(r.id)) { seen.add(r.id); out.push(r); }
    });
  };
  for (const p of parejasDeCom(c)) add(p.consejero);
  add(c.consejero); add(c.consejeroNombre); add(c.de); add(c.para); add(c.cc); add(c.from); add(c.to);
  return out;
}

function comEsDeHoyDA(c, ahora) {
  const t = ahora || Date.now();
  const ms = (c && (c.cuandoMs || c.inicioMs || c.finMs || c.enviadoMs)) || 0;
  if (!ms) return false;
  return diaMadridDA(ms) === diaMadridDA(t);
}

export function esComDeVista(c, sel) {
  if (!sel || !sel.vista) return true;
  const vista = String(sel.vista);
  const id = String(sel.id || "");
  if (vista === "grupo") return true; // «Por equipo» / «Por DeepAgent» / «Por consejero» sin hoja: todo
  if (vista === "equipo") {
    const eq = equipoDeCom(c);
    return !id || eq.id === id;
  }
  if (vista === "agente") {
    const ag = agenteCarpetaDe(c);
    return !id || (ag && ag.id === id);
  }
  if (vista === "cuenta") {
    return consejerosDeCom(c).some((x) => x.cuenta === id);
  }
  if (vista === "consejero") {
    if (id === "arquitecto") return consejerosDeCom(c).some((x) => x.id === "arquitecto");
    return consejerosDeCom(c).some((x) => x.id === id);
  }
  if (vista === "pareja") {
    const ids = Array.isArray(c.parejaIds) && c.parejaIds.length ? c.parejaIds : (c.parejaId ? [c.parejaId] : []);
    return !id || ids.indexOf(id) >= 0;
  }
  return true;
}

export function mailsDeVista(mails, sel) {
  const arr = Array.isArray(mails) ? mails : [];
  if (!sel || !sel.vista) return arr.slice();
  return arr.filter((m) => esComDeVista(m, sel));
}

function filaGrupo(id, nombre, items, ahora) {
  const hoy = items.filter((c) => comEsDeHoyDA(c, ahora)).length;
  return { id, nombre, total: items.length, hoy };
}

/** Árbol de las 3 vistas: el mismo mensaje cuenta en equipo, DeepAgent y consejero. */
export function agruparVistasDA(comunicaciones, ahora) {
  const list = Array.isArray(comunicaciones) ? comunicaciones : [];
  const t = ahora || Date.now();
  const porEq = new Map();
  const porAg = new Map();
  const porCons = new Map();
  for (const c of list) {
    const eq = equipoDeCom(c);
    if (!porEq.has(eq.id)) porEq.set(eq.id, { ...eq, items: [] });
    porEq.get(eq.id).items.push(c);
    const ag = agenteCarpetaDe(c);
    if (ag) {
      if (!porAg.has(ag.id)) porAg.set(ag.id, { ...ag, items: [] });
      porAg.get(ag.id).items.push(c);
    }
    for (const cons of consejerosDeCom(c)) {
      if (!porCons.has(cons.id)) porCons.set(cons.id, { ...cons, items: [] });
      porCons.get(cons.id).items.push(c);
    }
  }
  const equipos = EQUIPOS_DACOM.map((e) => filaGrupo(e.id, e.nombre, (porEq.get(e.id) || { items: [] }).items, t));
  if (porEq.has(SIN_EQUIPO.id) && porEq.get(SIN_EQUIPO.id).items.length) {
    equipos.push(filaGrupo(SIN_EQUIPO.id, SIN_EQUIPO.nombre, porEq.get(SIN_EQUIPO.id).items, t));
  }
  const agentesFijos = DEEPAGENTS_DACOM_CARPETA.map((a) => filaGrupo(a.id, a.nombre, (porAg.get(a.id) || { items: [] }).items, t));
  const agentesExtra = [...porAg.values()]
    .filter((a) => !DEEPAGENTS_DACOM_CARPETA.some((f) => f.id === a.id))
    .map((a) => filaGrupo(a.id, a.nombre, a.items, t));
  // En la carpeta usamos «Elon» (como en las parejas), no «Musk».
  const actuales = CONSEJEROS_DACOM_ACTUALES.map((c) => {
    const nombre = c.id === "musk" ? "Elon" : c.nombre;
    const items = (porCons.get(c.id) || porCons.get(plain(nombre)) || { items: [] }).items;
    return { ...filaGrupo(c.id, nombre, items, t), cuenta: "actuales", persona: c.persona };
  });
  const leyendas = CONSEJEROS_DACOM_LEYENDAS.map((c) => {
    const items = (porCons.get(c.id) || { items: [] }).items;
    return { ...filaGrupo(c.id, c.nombre, items, t), cuenta: "leyendas", persona: c.persona };
  });
  const itemsArq = (porCons.get("arquitecto") || { items: [] }).items;
  const itemsSis = (porCons.get("sistema") || { items: [] }).items;
  return {
    equipos,
    agentes: agentesFijos.concat(agentesExtra),
    actuales,
    leyendas,
    arquitecto: { ...filaGrupo("arquitecto", "Arquitecto", itemsArq, t), cuenta: "arquitecto" },
    sistema: { ...filaGrupo("sistema", "Sistema", itemsSis, t), cuenta: "sistema" },
    actualesTotal: actuales.reduce((n, x) => n + x.total, 0),
    actualesHoy: actuales.reduce((n, x) => n + x.hoy, 0),
    leyendasTotal: leyendas.reduce((n, x) => n + x.total, 0),
    leyendasHoy: leyendas.reduce((n, x) => n + x.hoy, 0),
  };
}

export function noLeidosPorVista(mails, vista) {
  const por = {};
  for (const m of Array.isArray(mails) ? mails : []) {
    if (!m || !m.unread) continue;
    let ids = [];
    if (vista === "equipo") ids = [equipoDeCom(m).id];
    else if (vista === "agente") { const a = agenteCarpetaDe(m); if (a) ids = [a.id]; }
    else if (vista === "consejero") ids = consejerosDeCom(m).map((c) => c.id);
    else if (vista === "cuenta") ids = [...new Set(consejerosDeCom(m).map((c) => c.cuenta).filter(Boolean))];
    for (const id of ids) por[id] = (por[id] || 0) + 1;
  }
  return por;
}

export function guardarLeidosVistaDA(leidos, mails, sel) {
  let list = Array.isArray(leidos) ? leidos.slice() : [];
  for (const m of mailsDeVista(mails, sel)) {
    if (m && m.id) list = guardarIdLeidoDA(list, m.id);
  }
  return list;
}

export function etiquetaVistaDA(nombre, unread, total) {
  return etiquetaCarpetaDA(nombre, unread, total);
}

/** Petición directa del Arquitecto → misma forma que un encargo/mensaje, carpeta «Arquitecto · X». */
export function desdeDirectaDA(item) {
  if (!item || typeof item !== "object" || !item.directa) return null;
  const ag = agenteDe(item.agenteId || item.persona || item.nombre || item.paraAg || item.para);
  if (!ag) return null;
  const cuandoMs = Number(item.enviadoMs || item.cuandoMs || 0) || 0;
  const acuseMs = Number(item.inicioMs || 0) || 0;
  const cierreMs = Number(item.finMs || 0) || 0;
  const estado = String(item.estado || "pending").toLowerCase().replace(/-/g, "_");
  const est = ESTADOS_ES[estado] ? estado : "pending";
  const de = remitenteVisible(item.de) || REMITENTE_CARLOS;
  const texto = recorta(sanear(String(item.accion || item.encargo || item.texto || "")), MAX_TEXTO_DA);
  const respuesta = recorta(sanear(String(item.resultado || item.respuesta || "")), 1200);
  const idCrudo = String(item.id || "").replace(/[^\w.-]/g, "").slice(0, 40);
  if (!idCrudo) return null;
  const eventos = [];
  if (cuandoMs) eventos.push({ ms: cuandoMs, tipo: "orden", texto: `${de} → ${ag.nombre}: petición directa` });
  if (acuseMs) eventos.push({ ms: acuseMs, tipo: "acuse", texto: `${ag.nombre} la tiene en curso` });
  if (cierreMs) eventos.push({ ms: cierreMs, tipo: est === "cancelled" ? "anulado" : "cierre", texto: `petición ${ESTADOS_ES[est]}` });
  if (respuesta) eventos.push({ ms: cierreMs || acuseMs || cuandoMs, tipo: "respuesta", texto: `Resultado de ${ag.nombre}: ${recorta(respuesta, 300)}` });
  return {
    id: "da-dir-" + idCrudo,
    tipo: "directa",
    encargo: 0,
    etiqueta: "",
    estado: est,
    estadoEs: ESTADOS_ES[est],
    de,
    para: ag.nombre,
    persona: ag.persona,
    agenteId: ag.id,
    proyecto: "",
    maquina: maquinaDe(item.maquina || item.equipo),
    cuandoMs, acuseMs, cierreMs,
    fecha: fechaHora(cuandoMs),
    texto,
    respuesta,
    eventos,
    consejeroId: item.consejeroId || "",
    consejeroNombre: item.consejeroNombre || "",
  };
}

function recorta(t, max) {
  const s = String(t || "").replace(/\u0000/g, "").trim();
  return s.length > max ? s.slice(0, max - 1).trimEnd() + "…" : s;
}

export function fechaHora(ms) {
  return ms ? fechaMadrid(ms) + " " + horaMadrid(ms) : "";
}

/** Encargo de la bandeja pública → comunicación (con su línea de eventos reales). */
export function desdeEncargoDA(raw, personaBandeja) {
  if (!raw || typeof raw !== "object") return null;
  const n = Number(raw.id || raw.encargo);
  if (!Number.isFinite(n) || n <= 0) return null;
  const ag = agenteDe(raw.target_persona || personaBandeja);
  if (!ag) return null;
  const estado = String(raw.status || raw.estado || "pending").toLowerCase().replace(/-/g, "_");
  const est = ESTADOS_ES[estado] ? estado : "pending";
  const cuandoMs = asMs(raw.ts || raw.cuando);
  const acuseMs = asMs(raw.ack_at || raw.acuse);
  const cierreMs = asMs(raw.done_at || raw.cierre);
  const de = consejeroDe(raw.from_name || raw.de);
  const maquina = maquinaDe(raw.target_machine || raw.maquina);
  const proyecto = sanear(String(raw.project_id || raw.proyecto_id || "")).replace(/[^\w.\-]/g, "").slice(0, 40);
  const texto = recorta(sanear(String(raw.text || raw.texto || "")), MAX_TEXTO_DA);
  const respuesta = recorta(sanear(String(raw.respuesta || raw.reply || "")), 1200);
  const etiqueta = String(raw.etiqueta || ("#" + n)).replace(/[^#\w.]/g, "").slice(0, 24);
  const eventos = [];
  if (cuandoMs) eventos.push({ ms: cuandoMs, tipo: "orden", texto: `${de} → ${ag.nombre}: orden ${etiqueta}${maquina ? " en " + maquina : ""}${proyecto ? " · " + proyecto : ""}` });
  if (acuseMs) eventos.push({ ms: acuseMs, tipo: "acuse", texto: `${ag.nombre} acusa recibo de ${etiqueta}` });
  if (cierreMs) eventos.push({ ms: cierreMs, tipo: est === "cancelled" ? "anulado" : "cierre", texto: `${etiqueta} ${est === "cancelled" ? "anulado" : "cerrado"} (${ESTADOS_ES[est]})` });
  if (respuesta) eventos.push({ ms: cierreMs || acuseMs || cuandoMs, tipo: "respuesta", texto: `Respuesta de ${ag.nombre}: ${recorta(respuesta, 300)}` });
  return {
    id: "da-enc-" + n,
    tipo: "encargo",
    encargo: n,
    etiqueta,
    estado: est,
    estadoEs: ESTADOS_ES[est],
    de,
    para: ag.nombre,
    persona: ag.persona,
    agenteId: ag.id,
    proyecto,
    maquina,
    host: String(raw.host || raw.origen || raw.app || "").slice(0, 40),
    origen: String(raw.origen || raw.host || "").slice(0, 40),
    app: tipoAppDe({ host: raw.host, origen: raw.origen, app: raw.app, fuente: raw.fuente, texto }),
    cuandoMs,
    acuseMs,
    cierreMs,
    fecha: fechaHora(cuandoMs),
    texto,
    respuesta,
    eventos,
  };
}

/** Mensaje privado consejero ↔ DeepAgent (consejero_mensaje con tipo «agente»). */
export function desdeMensajeDA(m) {
  if (!m || typeof m !== "object" || m.id == null) return null;
  const agDe = m.de_tipo === "agente" ? agenteDe(m.de) : null;
  const agPara = m.para_tipo === "agente" ? agenteDe(m.para) : null;
  const ag = agPara || agDe;
  if (!ag) return null;
  const ms = asMs(m.hora);
  const texto = recorta(sanear(String(m.texto || "")), MAX_TEXTO_DA);
  if (!ms || !texto) return null;
  const de = agDe ? agDe.nombre : consejeroDe(m.de);
  const para = agPara ? agPara.nombre : consejeroDe(m.para);
  return {
    id: "da-msg-" + String(m.id).replace(/[^\w.-]/g, "").slice(0, 40),
    tipo: "mensaje",
    encargo: 0,
    etiqueta: "",
    estado: m.leido ? "leido" : "sin_leer",
    estadoEs: m.leido ? "leído" : "sin leer",
    de, para,
    persona: ag.persona,
    agenteId: ag.id,
    proyecto: "",
    maquina: "",
    cuandoMs: ms, acuseMs: 0, cierreMs: 0,
    fecha: fechaHora(ms),
    texto,
    respuesta: "",
    eventos: [{ ms, tipo: "mensaje", texto: `${de} → ${para}: ${recorta(texto, 200)}` }],
  };
}

/** Último latido por DeepAgent desde /api/presence (sin foco crudo, sin cuentas). */
export function latidosDe(presence, ahora) {
  const out = {};
  for (const p of Array.isArray(presence) ? presence : []) {
    const ag = agenteDe(p && p.persona);
    if (!ag) continue;
    const ms = asMs(p.updated);
    if (!ms) continue;
    const prev = out[ag.persona];
    if (prev && prev.ms >= ms) continue;
    out[ag.persona] = {
      ms,
      haceS: Math.max(0, Math.round((ahora - ms) / 1000)),
      vivo: ahora - ms < LATIDO_VIVO_MS,
      maquina: maquinaDe(p.machine),
      runtime: sanear(String(p.runtime || "")).slice(0, 24),
      host: hostLimpio(p.host || p.origin || p.origen),
      open: sanear(String(p.open || p.apps || "")).slice(0, 80),
      tarea: recorta(sanear(String(p.task || "")).replace(/\s+/g, " "), 160),
      terminalVisible: p.terminal_visible === true || p.terminal_visible === "True",
    };
  }
  return out;
}

export function haceTexto(s) {
  if (s == null) return "sin latido";
  if (s < 60) return `hace ${s} s`;
  if (s < 3600) return `hace ${Math.round(s / 60)} min`;
  return `hace ${Math.round(s / 3600)} h`;
}

/** Bolita según la regla de Carlos (8-nov): rojo trabajando, verde libre, amarillo sin señal. */
export function bolitaDe(trabajando, latido) {
  if (trabajando) return "rojo";
  if (latido && latido.vivo) return "verde";
  return "amarillo";
}

const ETQ = { orden: "ORDEN ", acuse: "ACUSE ", cierre: "CIERRE", anulado: "ANULA ", respuesta: "RESP  ", mensaje: "MSG   ", latido: "LATIDO", estado: "ESTADO", tarea: "TAREA ", stream: "STREAM" };

/** Líneas de log del panel CLI: solo eventos reales, en orden temporal. */
export function horaCli(ms, ahora) {
  if (!ms) return "--:--";
  return fechaMadrid(ms) === fechaMadrid(ahora) ? horaMadrid(ms) : fechaMadrid(ms).slice(0, 5) + " " + horaMadrid(ms);
}

export function lineasCli(com, latido, ahora) {
  const ev = (com && com.eventos ? com.eventos.slice() : []).sort((a, b) => a.ms - b.ms);
  const lines = ev.map((e) => ({ ms: e.ms, hora: horaCli(e.ms, ahora), tipo: e.tipo, txt: `${ETQ[e.tipo] || "EVENTO"} ${e.texto}` }));
  if (com) lines.push({ ms: ahora, hora: horaMadrid(ahora), tipo: "estado", txt: `${ETQ.estado} ${com.etiqueta || ""} ${com.estadoEs || ""}`.replace(/\s+/g, " ").trim() });
  if (latido) {
    lines.push({ ms: latido.ms, hora: horaCli(latido.ms, ahora), tipo: "latido", txt: `${ETQ.latido} ${latido.maquina || "máquina sin verificar"}${latido.runtime ? " · " + latido.runtime : ""} · ${haceTexto(latido.haceS)}${latido.vivo ? "" : " (sin señal)"}` });
    if (latido.tarea) lines.push({ ms: latido.ms, hora: horaCli(latido.ms, ahora), tipo: "tarea", txt: `${ETQ.tarea} declarada: ${latido.tarea}` });
  } else {
    lines.push({ ms: ahora, hora: horaMadrid(ahora), tipo: "latido", txt: `${ETQ.latido} sin latido en los últimos 15 min` });
  }
  lines.push({ ms: ahora, hora: horaMadrid(ahora), tipo: "stream", txt: `${ETQ.stream} ${NOTA_STREAM}` });
  return lines;
}

export function nombreFicheroCom(c) {
  const d = c.cuandoMs ? fechaMadrid(c.cuandoMs).slice(0, 5) + " " + horaMadrid(c.cuandoMs).replace(":", "h") : "sin fecha";
  const ref = c.encargo ? "#" + c.encargo : "Mensaje";
  return recorta(`${ref} · ${d} · ${c.de} → ${c.para} (${c.estadoEs}).txt`.replace(/[\\/:*?"<>|]/g, "-"), 96);
}

export function textoFicheroCom(c) {
  const L = [];
  L.push(c.tipo === "encargo" ? `Encargo ${c.etiqueta} · ${c.estadoEs}` : `Mensaje privado · ${c.estadoEs}`);
  L.push("".padEnd(60, "="));
  L.push(`De:        ${c.de}`);
  L.push(`Para:      ${c.para}`);
  L.push(`CC:        ${c.cc || CC_CARLOS}`);
  if (c.proyecto) L.push(`Proyecto:  ${c.proyecto}`);
  if (c.maquina) L.push(`Máquina:   ${c.maquina}`);
  L.push(`Fecha:     ${c.fecha || "sin fecha"} (hora de Madrid)`);
  if (c.acuseMs) L.push(`Acuse:     ${fechaHora(c.acuseMs)}`);
  else if (c.tipo === "encargo") L.push("Acuse:     sin acuse todavía (recepción en sesión real sin verificar)");
  if (c.cierreMs) L.push(`Cierre:    ${fechaHora(c.cierreMs)}`);
  L.push("");
  L.push(c.texto || "(sin texto)");
  if (c.respuesta) { L.push(""); L.push("Respuesta:"); L.push(c.respuesta); }
  L.push("");
  L.push("Eventos registrados:");
  for (const e of (c.eventos || []).slice().sort((a, b) => a.ms - b.ms)) L.push(`  ${e.ms ? fechaHora(e.ms) : "--"}  ${e.texto}`);
  L.push("");
  L.push("Fuente: bandeja de encargos de la flota (solo lectura, sin secretos).");
  return L.join("\n");
}

/**
 * Todo junto: comunicaciones (recientes primero), activos (DeepAgents trabajando por orden de un
 * consejero), enCola (pendientes) y carpetas para «Misiones» con un .txt por comunicación.
 */
export function construirComunicacionesDA({ bandejas = {}, mensajes = [], presence = [], directas = [], ahora = Date.now(), aviso = "" } = {}) {
  const vistos = new Set();
  const coms = [];
  for (const persona of Object.keys(bandejas || {})) {
    for (const raw of bandejas[persona] || []) {
      const c = desdeEncargoDA(raw, persona);
      if (!c || vistos.has(c.id)) continue;
      vistos.add(c.id); coms.push(c);
    }
  }
  for (const m of Array.isArray(mensajes) ? mensajes : []) {
    const c = desdeMensajeDA(m);
    if (!c || vistos.has(c.id)) continue;
    vistos.add(c.id); coms.push(c);
  }
  for (const it of Array.isArray(directas) ? directas : []) {
    const c = desdeDirectaDA(it);
    if (!c || vistos.has(c.id)) continue;
    vistos.add(c.id); coms.push(c);
  }
  coms.sort((a, b) => b.cuandoMs - a.cuandoMs || b.encargo - a.encargo);
  const latidos = latidosDe(presence, ahora);
  const comunicaciones = coms.slice(0, MAX_COMUNICACIONES).map((c) => {
    const lista = parejasDeCom({ ...c, pareja: parejaDeCom(c) });
    const pareja = lista[0] || null;
    const fila = completarAppDesdeLatido({
      ...c,
      cc: CC_CARLOS + (c.consejeroNombre ? " · " + c.consejeroNombre : ""),
      pareja,
      parejas: lista,
      parejaId: pareja ? pareja.id : "",
      parejaIds: lista.map((p) => p.id),
      parejaNombre: pareja ? pareja.nombre : "",
      asunto: (c.tipo === "encargo" ? `${c.etiqueta} · ${c.estadoEs} · ` : (c.tipo === "directa" ? "Petición directa · " : "Mensaje · ")) + recorta(primeraLineaUtil(c.texto), 80),
      when: c.cuandoMs ? (fechaMadrid(c.cuandoMs) === fechaMadrid(ahora) ? horaMadrid(c.cuandoMs) : fechaMadrid(c.cuandoMs).slice(0, 5)) : "",
    }, latidos);
    return { ...fila, nombreFichero: nombreFicheroCom(fila), textoFichero: textoFicheroCom(fila) };
  });

  const activos = [];
  const enCola = [];
  const agentes = [];
  for (const ag of DEEPAGENTS_COM) {
    const mias = comunicaciones.filter((c) => c.persona === ag.persona);
    const lat = latidos[ag.persona] || null;
    const trabajo = mias.filter((c) => c.tipo === "encargo" && TRABAJANDO.has(c.estado))
      .sort((a, b) => (b.acuseMs || b.cuandoMs) - (a.acuseMs || a.cuandoMs));
    const cola = mias.filter((c) => c.tipo === "encargo" && c.estado === "pending");
    const bolita = bolitaDe(trabajo.length > 0, lat);
    if (mias.length || lat) agentes.push({ persona: ag.persona, nombre: ag.nombre, id: ag.id, bolita, comunicaciones: mias.length, trabajando: trabajo.length, enCola: cola.length, latido: lat });
    const ficha = (c, trabajando) => ({
      persona: ag.persona, nombre: ag.nombre, id: ag.id, bolita, trabajando,
      encargo: c.encargo, etiqueta: c.etiqueta, estado: c.estado, estadoEs: c.estadoEs,
      consejero: c.de, maquina: c.maquina || (lat && lat.maquina) || "", proyecto: c.proyecto,
      cabecera: `${c.etiqueta} · ${c.de} → ${ag.nombre} · ${c.maquina || (lat && lat.maquina) || "máquina sin verificar"} · ${c.proyecto || "sin proyecto"}`,
      ultimoLatido: lat ? { maquina: lat.maquina, runtime: lat.runtime, haceS: lat.haceS, vivo: lat.vivo, texto: haceTexto(lat.haceS) } : null,
      streamEnVivo: false,
      notaStream: NOTA_STREAM,
      titulo: recorta(primeraLineaUtil(c.texto), 140),
      log: lineasCli(c, lat, ahora),
    });
    if (trabajo.length) activos.push(ficha(trabajo[0], true));
    for (const c of cola.slice(0, 3)) enCola.push(ficha(c, false));
  }

  const carpetas = DEEPAGENTS_COM.map((ag) => {
    const mias = comunicaciones.filter((c) => c.persona === ag.persona).slice(0, MAX_POR_AGENTE);
    if (!mias.length) return null;
    return {
      id: "fld-deep-" + ag.id,
      persona: ag.persona,
      nombreSiNueva: `${ag.nombre} - comunicaciones`,
      subId: "fld-dacom-" + ag.id,
      subNombre: `Comunicaciones de ${ag.nombre} (${mias.length})`,
      ficheros: mias.map((c) => ({ id: "doc-dacom-" + c.id, comId: c.id, mtime: c.cuandoMs || ahora, estado: c.estado })),
    };
  }).filter(Boolean);

  return {
    ok: true,
    generado: ahora,
    generado_madrid: fechaHora(ahora),
    aviso,
    total: comunicaciones.length,
    comunicaciones,
    activos,
    enCola,
    agentes,
    carpetas,
    parejas: agruparParejas(comunicaciones),
    streamEnVivo: false,
    notaStream: NOTA_STREAM,
  };
}


/** Leídos por visor (localStorage). Un id no listado cuenta como no leído. */
export function idsLeidosDA(crudo) {
  if (Array.isArray(crudo)) return crudo.map((x) => String(x || "")).filter(Boolean);
  try {
    const d = typeof crudo === "string" ? JSON.parse(crudo) : crudo;
    return Array.isArray(d) ? d.map((x) => String(x || "")).filter(Boolean) : [];
  } catch (e) { return []; }
}

export function guardarIdLeidoDA(leidos, id) {
  const list = idsLeidosDA(leidos);
  const k = String(id || "");
  if (!k || list.includes(k)) return list.slice(-MAX_LEIDOS_DA);
  list.push(k);
  return list.slice(-MAX_LEIDOS_DA);
}

export function guardarLeidosParejaDA(leidos, mails, parejaId) {
  let list = idsLeidosDA(leidos);
  for (const m of Array.isArray(mails) ? mails : []) {
    const ids = Array.isArray(m.parejaIds) && m.parejaIds.length ? m.parejaIds : (m.parejaId ? [m.parejaId] : []);
    if (!parejaId || ids.indexOf(parejaId) >= 0) list = guardarIdLeidoDA(list, m.id);
  }
  return list.slice(-MAX_LEIDOS_DA);
}

export function aplicarLeidosDA(mails, leidos) {
  const set = new Set(idsLeidosDA(leidos));
  return (Array.isArray(mails) ? mails : []).map((m) => ({ ...m, unread: !!(m && m.id) && !set.has(String(m.id)) }));
}

/** Recuento de no leídos por id de pareja (un mensaje en dos carpetas cuenta en las dos). */
export function noLeidosPorPareja(mails) {
  const map = {};
  for (const m of Array.isArray(mails) ? mails : []) {
    if (!m || !m.unread) continue;
    const ids = Array.isArray(m.parejaIds) && m.parejaIds.length ? m.parejaIds : (m.parejaId ? [m.parejaId] : []);
    for (const id of ids) {
      if (!id) continue;
      map[id] = (map[id] || 0) + 1;
    }
  }
  return map;
}

export function totalNoLeidosDA(mails) {
  return (Array.isArray(mails) ? mails : []).filter((m) => m && m.unread).length;
}

export function etiquetaCarpetaDA(nombre, unread, total) {
  const n = Number(unread) || 0;
  if (n > 0) return String(nombre || "") + " (" + n + ")";
  const t = Number(total) || 0;
  return t > 0 ? String(nombre || "") + " (" + t + ")" : String(nombre || "");
}

export function contieneSecretoDA(s) {
  return /192\.168\.|\b10\.\d+\.\d+\.\d+|\b100\.\d+\.\d+\.\d+|ssh-ed25519|BEGIN [A-Z ]*PRIVATE|ghp_|github_pat_|Bearer [A-Za-z0-9._-]{8,}|(?:[0-9A-Fa-f]{2}:){5}[0-9A-Fa-f]{2}/.test(String(s || ""));
}
