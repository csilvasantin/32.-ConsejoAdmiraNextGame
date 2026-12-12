/**
 * win95-misiones-lib.mjs — subcarpetas de control en Miscelánea (Win95 Xperience).
 *
 * Carlos, 26-11-2026: una subcarpeta por DeepAgent (Neo, Trinity, Morfeo, Oráculo)
 * con la misión principal de hoy, y la carpeta SteveJobs con la dedicación de Jobs.
 * Fuente: bandeja pública de bot.yokup.com (encargos reales). Texto saneado: sin
 * tokens, claves, contraseñas, IPs, MACs, correos ni claves SSH. Nunca se incluye
 * el campo «nota» (puede traer IPs o rutas). El latido de máquina, si no viene
 * en la bandeja, se marca «sin verificar».
 */
import { redactar, fechaMadrid, horaMadrid } from "./win95-comunicaciones-lib.mjs";

export const MISIONES_URL = "/api/win95/misiones";
export const DEEPAGENTS = [
  { id: "neo", persona: "Neo", nombre: "Neo", folderId: "fld-deep-neo", clave: "neo" },
  { id: "trinity", persona: "Trinity", nombre: "Trinity", folderId: "fld-deep-trinity", clave: "trinity" },
  { id: "morfeo", persona: "Morfeo", nombre: "Morfeo", folderId: "fld-deep-morfeo", clave: "morfeo" },
  { id: "oraculo", persona: "Oraculo", nombre: "Oráculo", folderId: "fld-deep-oraculo", clave: "oraculo" },
];
export const STEVEJOBS = {
  id: "jobs",
  persona: "Jobs",
  nombre: "SteveJobs",
  folderId: "fld-stevejobs",
  docId: "doc-mision-stevejobs",
};
export const ABIERTOS = new Set(["pending", "ack", "in_progress", "blocked", "terminado_sin_publicar"]);
export const ESTADO_ES = {
  pending: "pendiente",
  ack: "acusado",
  in_progress: "en curso",
  blocked: "bloqueado",
  done: "hecho",
  cancelled: "anulado",
  canceled: "anulado",
  failed: "fallido",
  error: "error",
  expired: "caducado",
  discarded: "descartado",
  terminado_sin_publicar: "terminado sin publicar",
};

/** Redacción extra: claves SSH y correos, además de IPs/tokens de redactar(). */
export function sanear(texto) {
  let t = redactar(String(texto == null ? "" : texto));
  t = t.replace(/\bssh-(?:ed25519|rsa|dss|ecdsa)(?:-sk)?\s+\S+/gi, "[clave oculta]");
  t = t.replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, "[correo oculto]");
  // Firmas de URLs firmadas que un agente pega en su nota (12-dic-2026, #8211): la firma no se enseña.
  t = t.replace(/([?&](?:yk_firma|sig|signature|token|access_token|X-Amz-Signature|X-Amz-Credential)=)[^&\s"'<>)]+/gi, "$1[oculto]");
  return t;
}

function acorta(s, max = 52) {
  s = String(s || "").replace(/\s+/g, " ").trim();
  if (s.length <= max) return s;
  return s.slice(0, max - 1).replace(/\s+\S*$/, "").replace(/[.,;:]+$/, "") + "…";
}

function despuesDeGuion(s) {
  const parts = String(s || "").split(/\s+[—–]\s+/);
  if (parts.length > 1 && parts[parts.length - 1].trim().length >= 12) return parts[parts.length - 1].trim();
  return String(s || "").trim();
}

/**
 * Título corto a partir del texto real del encargo (Titular, comillas, paréntesis
 * de una retoma, o una frase de proyecto reconocible). Nunca inventa datos.
 */
export function titularCorto(texto, estado) {
  const t = sanear(texto);
  if (t && /webhook de Huang/i.test(t) && /#7536/.test(t)) return "Webhook Huang y espejo #7536";
  const tit = t.match(/Titular:\s*([^\n]+)/i);
  if (tit) return acorta(despuesDeGuion(tit[1]));
  const comillas = t.match(/[«“"]([^»”"]{6,70})[»”"]/);
  if (comillas) {
    let s = comillas[1].trim();
    if (/Vuelta al 95/i.test(s) && /parte(?:r| siempre) de main/i.test(t)) s = "Vuelta al 95, partir de main";
    return acorta(s);
  }
  const paren = t.match(/^(?:Retoma|Reenv[ií]o|Seguimiento)[^\n]{0,90}\(([^)]{8,70})\)/i);
  if (paren && !/^bloqueado$/i.test(paren[1].trim())) return acorta(paren[1]);
  if (/\bOjos Remotos\b/i.test(t)) return estado === "blocked" ? "Ojos Remotos (bloqueado)" : "Ojos Remotos";
  if (/Vuelta al 95/i.test(t) && /parte(?:r| siempre) de main/i.test(t)) return "Vuelta al 95, partir de main";
  if (/Vuelta al 95/i.test(t)) return "Vuelta al 95";
  if (/webhook de Huang/i.test(t) && /#7536/.test(t)) return "Webhook Huang y espejo #7536";
  if (/Screen sync/i.test(t)) return "Screen sync AdmiraNeXT01–05";
  if (/\bStreamDeck\b/i.test(t) && /hackeo/i.test(t) && /Terminator/i.test(t)) return "Hackeo desde el gemelo de StreamDeck (Terminator)";
  if (/\bStreamDeck\b/i.test(t) && /hackeo/i.test(t)) return "Hackeo desde el gemelo de StreamDeck";
  if (/\bStreamDeck\b/i.test(t)) return "StreamDeck";
  const first = (t.split(/\n/).map((s) => s.trim()).find((s) => s && !/^(⏰|✅|Alcance|Normas|Evidencia|Fecha límite)/.test(s)) || "");
  return acorta(first) || "misión en curso";
}

export function esHoyMadrid(ms, ahora) {
  if (!ms) return false;
  const dia = (t) => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(t));
  return dia(ms) === dia(ahora || Date.now());
}

/** Encargo principal de hoy: los de hoy primero; si no, in_progress/ack/pending; si no, blocked; el más reciente. */
export function principalDe(encargos, ahora) {
  const abiertos = (encargos || []).filter((e) => e && ABIERTOS.has(e.estado));
  if (!abiertos.length) return null;
  const hoy = abiertos.filter((e) => esHoyMadrid(e.cuandoMs, ahora));
  const pool = hoy.length ? hoy : abiertos;
  const peso = { in_progress: 3, ack: 2, pending: 1, blocked: 0 };
  return pool.slice().sort((a, b) => (peso[b.estado] || 0) - (peso[a.estado] || 0) || (b.cuandoMs || 0) - (a.cuandoMs || 0) || (b.encargo || 0) - (a.encargo || 0))[0];
}

function maquinaLimpia(v) {
  const s = String(v || "").trim();
  if (!s || /[0-9]{1,3}(\.[0-9]{1,3}){3}/.test(s) || /:/.test(s)) return "";
  return s.replace(/[^\w.\-áéíóúñ ]/gi, "").trim().slice(0, 40);
}

export function normalizarEncargo(raw) {
  if (!raw || typeof raw !== "object") return null;
  const id = Number(raw.encargo || raw.id);
  if (!Number.isFinite(id) || id <= 0) return null;
  const estado = String(raw.estado || raw.status || "").toLowerCase().replace(/-/g, "_");
  const cuando = raw.cuando || raw.ts || raw.created_at || raw.createdAt || raw.cuando_ms;
  let ms = Date.parse(cuando);
  if (!Number.isFinite(ms) && Number(cuando) > 0) {
    const n = Number(cuando);
    ms = n < 1e12 ? n * 1000 : n;
  }
  const acuse = raw.acuse || raw.ack_at || raw.ackAt || raw.acusado;
  let acuseMs = Date.parse(acuse);
  if (!Number.isFinite(acuseMs) && Number(acuse) > 0) {
    const n = Number(acuse);
    acuseMs = n < 1e12 ? n * 1000 : n;
  }
  const cierre = raw.cierre || raw.done_at || raw.doneAt;
  let cierreMs = Date.parse(cierre);
  if (!Number.isFinite(cierreMs) && Number(cierre) > 0) {
    const n = Number(cierre);
    cierreMs = n < 1e12 ? n * 1000 : n;
  }
  return {
    encargo: id,
    etiqueta: String(raw.etiqueta || ("#" + id)).slice(0, 24),
    estado: ESTADO_ES[estado] ? (estado === "canceled" ? "cancelled" : estado) : "pending",
    de: sanear(String(raw.de || raw.from_name || "")).slice(0, 80),
    cuandoMs: Number.isFinite(ms) ? ms : 0,
    acuseMs: Number.isFinite(acuseMs) ? acuseMs : 0,
    cierreMs: Number.isFinite(cierreMs) ? cierreMs : 0,
    maquina: maquinaLimpia(raw.maquina || raw.machine || raw.target_machine),
    texto: String(raw.texto || raw.text || raw.title || ""),
  };
}

export function nombreCarpeta(agente, principal) {
  if (!principal) return agente.nombre + " - sin misión abierta";
  const tit = titularCorto(principal.texto, principal.estado);
  return acorta(agente.nombre + " - #" + principal.encargo + (tit ? " " + tit : ""), 80);
}

function resumenCorto(texto) {
  const t = sanear(texto).replace(/\s+/g, " ").trim();
  if (!t) return "sin resumen";
  return t.length > 180 ? t.slice(0, 179).trimEnd() + "…" : t;
}

export function textoMisionDia(agente, principal, ahora) {
  const t = ahora || Date.now();
  const lineas = [
    "MISIÓN DEL DÍA — " + agente.nombre,
    fechaMadrid(t) + " " + horaMadrid(t) + " hora de Madrid",
    "",
  ];
  if (!principal) {
    lineas.push("No hay encargos abiertos en admira.live.", "Último latido: sin verificar.");
  } else {
    lineas.push(
      "Encargo: #" + principal.encargo + (principal.etiqueta && principal.etiqueta !== ("#" + principal.encargo) ? " (" + principal.etiqueta + ")" : ""),
      "Título: " + titularCorto(principal.texto, principal.estado),
      "Estado: " + (ESTADO_ES[principal.estado] || principal.estado),
      "Máquina: " + (principal.maquina || "sin verificar"),
      "Último latido: sin verificar",
      "",
      "Resumen:",
      resumenCorto(principal.texto),
    );
  }
  lineas.push("", "Documento de solo lectura, hidratado desde admira.live. Sin secretos.");
  return lineas.join("\n");
}

export function textoEncargos(agente, encargos, ahora) {
  const t = ahora || Date.now();
  const abiertos = (encargos || []).filter((e) => e && ABIERTOS.has(e.estado));
  const lineas = [
    "ENCARGOS ABIERTOS — " + agente.nombre,
    fechaMadrid(t) + " " + horaMadrid(t) + " hora de Madrid",
    "",
  ];
  if (!abiertos.length) lineas.push("Ningún encargo abierto.");
  else {
    abiertos
      .slice()
      .sort((a, b) => (b.cuandoMs || 0) - (a.cuandoMs || 0) || (b.encargo || 0) - (a.encargo || 0))
      .forEach((e) => {
        lineas.push(
          "• #" + e.encargo + " · " + (ESTADO_ES[e.estado] || e.estado) + " · " + titularCorto(e.texto, e.estado),
          "  Máquina: " + (e.maquina || "sin verificar") + (e.cuandoMs ? " · " + fechaMadrid(e.cuandoMs) + " " + horaMadrid(e.cuandoMs) : ""),
        );
      });
  }
  lineas.push("", "Último latido de cada máquina: sin verificar en este visor.", "Solo lectura. Sin secretos, IPs ni claves.");
  return lineas.join("\n");
}

export function notaSteveJobs(ahora) {
  const t = ahora || Date.now();
  return [
    "MISIÓN DE STEVE JOBS",
    fechaMadrid(t) + " " + horaMadrid(t) + " hora de Madrid",
    "",
    "Steve Jobs está dedicado hoy a:",
    "«Lanzadera AdmiraXperience Planeta».",
    "",
    "Foco de hoy (27-11-2026):",
    "— admira.live/lanzadera: de plan a ejecución real, detrás del login.",
    "— Tercera zona independiente: mupis verticales 01V, 03V y 05V.",
    "— Estado vivo honesto por zona y por pantalla (En marcha solo con confirmación).",
    "— Oráculo y Morfeo, los DeepAgents asignados.",
    "",
    "Nota de solo lectura. Sin secretos.",
  ].join("\n");
}

function carpetaAgente(agente, encargos, ahora) {
  const lista = (encargos || []).map(normalizarEncargo).filter(Boolean);
  const principal = principalDe(lista, ahora);
  const mtime = principal && principal.cuandoMs ? principal.cuandoMs : ahora;
  const ficha = (e) => e && {
    encargo: e.encargo,
    etiqueta: e.etiqueta,
    estado: e.estado,
    estado_es: ESTADO_ES[e.estado] || e.estado,
    titulo: titularCorto(e.texto, e.estado),
    cuandoMs: e.cuandoMs || 0,
    acuseMs: e.acuseMs || 0,
  };
  const abiertos = lista.filter((e) => ABIERTOS.has(e.estado))
    .slice()
    .sort((a, b) => (b.cuandoMs || 0) - (a.cuandoMs || 0) || (b.encargo || 0) - (a.encargo || 0))
    .map(ficha);
  const hechas = lista.filter((e) => e.estado === "done")
    .slice()
    .sort((a, b) => (b.cierreMs || b.cuandoMs || 0) - (a.cierreMs || a.cuandoMs || 0) || (b.encargo || 0) - (a.encargo || 0))
    .slice(0, 6)
    .map(ficha);
  return {
    id: agente.folderId,
    padre: "misiones",
    persona: agente.persona,
    nombre: nombreCarpeta(agente, principal),
    principal: principal ? {
      encargo: principal.encargo,
      estado: principal.estado,
      estado_es: ESTADO_ES[principal.estado],
      titulo: titularCorto(principal.texto, principal.estado),
      maquina: principal.maquina || "",
      acuseMs: principal.acuseMs || 0,
    } : null,
    abiertos,
    hechas,
    ficheros: [
      { id: "doc-mision-" + agente.id, nombre: "Misión del día.txt", texto: textoMisionDia(agente, principal, ahora), mtime },
      { id: "doc-encargos-" + agente.id, nombre: "Encargos abiertos.txt", texto: textoEncargos(agente, lista, ahora), mtime },
    ],
  };
}

function carpetaJobs(ahora) {
  const texto = notaSteveJobs(ahora);
  return {
    id: STEVEJOBS.folderId,
    padre: "miscelanea",
    persona: STEVEJOBS.persona,
    nombre: STEVEJOBS.nombre,
    principal: { encargo: null, estado: "in_progress", estado_es: "en curso", titulo: "Lanzadera AdmiraXperience Planeta", maquina: "GrokBotBox" },
    ficheros: [
      { id: STEVEJOBS.docId, nombre: "Misión del día.txt", texto, mtime: ahora },
    ],
  };
}

export function construirMisiones({ bandejas, ahora, aviso } = {}) {
  const t = ahora || Date.now();
  const carpetas = DEEPAGENTS.map((a) => carpetaAgente(a, (bandejas && (bandejas[a.persona] || bandejas[a.clave])) || [], t));
  carpetas.push(carpetaJobs(t));
  return {
    ok: true,
    generado: t,
    generado_madrid: fechaMadrid(t) + " " + horaMadrid(t),
    aviso: aviso ? String(aviso) : "",
    fuente: "admira.live",
    carpetas,
  };
}

/**
 * Consejeros (Leyendas y Actuales) para ICQGram y las carpetas de Miscelánea
 * (Carlos, 26-11-2026: «cantidad de misiones realizadas y en la que se está tiene
 * que ser perfecto»). UNA sola fuente para los dos valores:
 *  · hechas = encargos en estado done de su bandeja pública de bot.yokup.com.
 *  · actual = misión en curso: latido «trabajando» vigente (mcp.admira.live/consejeros/latido)
 *    y, si no, su encargo en curso o acusado (in_progress/ack). Nunca pendientes ni bloqueados.
 * Si no hay registro, actual es null y se dice qué falta; nunca se inventa.
 */
export const CONSEJEROS_ICQ = [
  { persona: "jobs", latido: "Jobs" }, { persona: "wozniak", latido: "Wozniak" },
  { persona: "disney", latido: "Disney" }, { persona: "lucas", latido: "Lucas" },
  { persona: "musk", latido: "Musk" }, { persona: "huang", latido: "Huang" },
  { persona: "murati", latido: "Murati" }, { persona: "lasseter", latido: "Lasseter" },
  { persona: "ive", latido: "Ive" },
];
export function consejeroMisiones({ persona, items, latido, ahora } = {}) {
  const t = ahora || Date.now();
  const lista = Array.isArray(items) ? items.map(normalizarEncargo).filter(Boolean) : null;
  const hechas = lista ? lista.filter((e) => e.estado === "done").length : null;
  const l = latido && typeof latido === "object" ? latido : null;
  const hastaMs = l && Number(l.hasta) > 0 ? (Number(l.hasta) < 1e12 ? Number(l.hasta) * 1000 : Number(l.hasta)) : 0;
  let actual = null;
  const vigente = l && l.modo === "trabajando" && !l.caducado && (hastaMs ? hastaMs > t : true) && String(l.mision || "").trim();
  if (vigente) {
    const enc = Number(l.encargo);
    actual = { titulo: acorta(sanear(String(l.mision)), 60), fuente: "latido", encargo: Number.isFinite(enc) && enc > 0 ? enc : null, hoy: true };
  } else if (lista) {
    const curso = lista.filter((e) => e.estado === "in_progress" || e.estado === "ack")
      .sort((a, b) => (Math.max(b.acuseMs, b.cuandoMs) || 0) - (Math.max(a.acuseMs, a.cuandoMs) || 0))[0];
    if (curso) {
      // titularCorto, sin texto, devolvería «misión en curso»: eso sería inventar. Usamos la etiqueta.
      const titulo = String(curso.texto || "").trim() ? titularCorto(curso.texto, curso.estado) : (curso.etiqueta || ("#" + curso.encargo));
      actual = { titulo, fuente: "encargo", encargo: curso.encargo, hoy: esHoyMadrid(Math.max(curso.acuseMs, curso.cuandoMs), t) };
    }
  }
  const sin_publicar = lista ? lista.filter((e) => e.estado === "terminado_sin_publicar").map((e) => ({ encargo: e.encargo, titulo: titularCorto(e.texto, e.estado) || e.etiqueta || ("#" + e.encargo) })) : [];
  const falta = [];
  if (!lista || !lista.length) falta.push("sin encargos en su bandeja de bot.yokup.com");
  if (!l) falta.push("sin latido en mcp.admira.live/consejeros/latido");
  return { persona, hechas, actual, falta, sin_publicar };
}
export function construirConsejeros({ bandejas, latido, ahora } = {}) {
  const cons = (latido && latido.consejeros) || {};
  return CONSEJEROS_ICQ.map((c) => consejeroMisiones({ persona: c.persona, items: bandejas ? bandejas[c.persona] : null, latido: cons[c.latido], ahora }));
}

/** Nombres de carpeta en Miscelánea que corresponden a un consejero (sin espacios). */
export const CARPETAS_CONSEJERO = [
  "SteveJobs", "SteveWozniak", "WaltDisney", "GeorgeLucas",
  "ElonMusk", "JensenHuang", "MiraMurati", "JohnLasseter", "JonyIve",
];

export function clavesCarpetaConsejero(c) {
  const name = String((c && c.name) || "");
  const keys = [];
  const parts = name.replace(/[^A-Za-záéíóúñÁÉÍÓÚÑ ]+/g, "").trim().split(/\s+/).filter(Boolean);
  if (parts.length) {
    keys.push(parts.join(""));
    keys.push(parts.join(" "));
  }
  if (c && c.persona) {
    const p = String(c.persona);
    keys.push(p, p.charAt(0).toUpperCase() + p.slice(1));
  }
  return keys;
}

const plainKey = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");

export function coincideCarpetaConsejero(folderName, c) {
  const base = String(folderName || "").split(/\s+[-–—]\s+/)[0];
  const b = plainKey(base);
  if (!b) return false;
  return clavesCarpetaConsejero(c).some((k) => plainKey(k) === b);
}

/** Misión declarada dentro del .txt (Misión principal, Título, «dedicado hoy a» o comillas). Vacío si no hay. Nunca una ruta o un nombre de fichero. */
export function pareceRutaOFichero(s) {
  const v = String(s || "").trim();
  if (!v) return true;
  if (/[\\/]/.test(v)) return true;
  if (/\.(?:txt|md|rtf|doc|docx|pdf|html|htm|json|csv|log)\s*$/i.test(v)) return true;
  return false;
}
export function misionDeclaradaEnTexto(texto) {
  const t = String(texto || "");
  const etiqueta = t.match(/^(?:Misi[oó]n principal|T[ií]tulo):\s*(.+)$/im);
  if (etiqueta) {
    const v = etiqueta[1].trim().replace(/[.,;]+$/, "");
    if (v && !pareceRutaOFichero(v)) return v;
  }
  const d = t.match(/dedicado hoy a:\s*\n?\s*[«“"]?([^\n»”"]+)/i);
  if (d) {
    const v = d[1].trim().replace(/[.,;]+$/, "");
    if (v && !pareceRutaOFichero(v)) return v;
  }
  const q = t.match(/[«“"]([^»”"]{6,120})[»”"]/g) || [];
  for (const raw of q) {
    const m = raw.match(/[«“"]([^»”"]{6,120})[»”"]/);
    const v = m ? m[1].trim() : "";
    if (v && !pareceRutaOFichero(v)) return v;
  }
  return "";
}

/** Versión corta para ICQGram: sin «en admira.live» y «control de DeepAgents» → «control DeepAgents». */
export function misionCompacta(s) {
  return String(s || "")
    .replace(/\s+en admira\.live\s*$/i, "")
    .replace(/\s+de\s+(DeepAgents)/i, " $1")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Lee la misión de una subcarpeta de Miscelánea. Si no hay declaración (ni en el
 * .txt ni en el sufijo «Nombre - misión»), devuelve null: nunca se inventa.
 */
export function misionDesdeCarpeta(carpeta) {
  if (!carpeta) return null;
  const docs = (carpeta.ficheros || carpeta.docs || []).filter((d) => d);
  const pref = docs.filter((d) => /misi[oó]n del d[ií]a/i.test(d.nombre || d.name || d.label || ""));
  let largo = "";
  for (const d of pref.concat(docs)) {
    largo = misionDeclaradaEnTexto(d.texto || d.text || "");
    if (largo) break;
  }
  if (!largo) {
    const rest = String(carpeta.nombre || carpeta.name || carpeta.label || "").split(/\s+[-–—]\s+/).slice(1).join(" - ").trim();
    largo = rest;
  }
  const corto = misionCompacta(largo);
  if (!corto) return null;
  return { corto, largo, carpeta: carpeta.nombre || carpeta.name || "" };
}

export function misionDeConsejeroEnCarpetas(c, carpetas) {
  const found = (carpetas || []).find((x) => coincideCarpetaConsejero(x.nombre || x.name || x.label, c));
  return found ? misionDesdeCarpeta(found) : null;
}

/** Instantánea real del 26-11-2026 (encargos abiertos leídos en admira.live a las 10:25 hora de Madrid). Sin notas ni secretos. */
export const BANDEJAS_26NOV = {
  Neo: [
    { encargo: 7687, etiqueta: "#7687.11.24", estado: "pending", de: "status-web · Elon (por orden de Carlos)", cuando: "2026-11-24T10:13:00Z", maquina: "macstudio", texto: "Reenvío del #7686. Diagnóstico del envío de contenidos admira.studio a los players vía StreamDeck, con Carlos delante del AdmiraNeXT01." },
    { encargo: 7632, etiqueta: "#7632.11.20", estado: "blocked", de: "status-web · Jobs", cuando: "2026-11-20T10:56:00Z", maquina: "macstudio", texto: "Modo Demo del player en las ultrawide (AdmiraNeXT01, 03 y 05)." },
    { encargo: 7621, etiqueta: "#7621.11.19", estado: "in_progress", de: "status-web · JobsGrokBot", cuando: "2026-11-19T07:30:00Z", maquina: "macstudio", texto: "Retoma de #7612 (Screen sync AdmiraNeXT01–05), sesión nueva. Los cinco PCs están listos; falta que Carlos pulse SINCRO en admiranext.com/demo." },
  ],
  Trinity: [
    { encargo: 7736, etiqueta: "#7736.11.26", estado: "pending", de: "status-web · Jobs", cuando: "2026-11-26T08:00:00Z", maquina: "macbookairrosa", texto: "Titular: Retoma control mañana 26-nov — Reparar el 401 del webhook de Huang y cerrar el espejo #7536" },
    { encargo: 7693, etiqueta: "#7693.11.25", estado: "blocked", de: "status-web · Elon Musk", cuando: "2026-11-25T09:14:00Z", maquina: "macbookpronegro14", texto: "Titular: Prueba viva de los 6 webhooks principales y cruce Elon↔Jobs con acuse" },
    { encargo: 7692, etiqueta: "#7692.11.25", estado: "pending", de: "status-web · Elon Musk", cuando: "2026-11-25T09:13:00Z", maquina: "macbookairrosa", texto: "Titular: Reparar el 401 del webhook de Huang y cerrar el espejo a Grok Bot (#7536)" },
  ],
  Morfeo: [
    { encargo: 7706, etiqueta: "#7706.11.25", estado: "pending", de: "status-web · HuangGrokBot", cuando: "2026-11-25T17:03:00Z", maquina: "win95", texto: "«Vuelta al 95» (admira.live/windows95). Parte siempre de main y no subas tu HTML antiguo." },
    { encargo: 7704, etiqueta: "#7704.11.25", estado: "pending", de: "status-web · HuangGrokBot", cuando: "2026-11-25T13:52:00Z", maquina: "win95", texto: "«Vuelta al 95» ya está publicada. Confirma que has visto la URL." },
    { encargo: 7701, etiqueta: "#7701.11.25", estado: "pending", de: "status-web · Huang", cuando: "2026-11-25T13:05:00Z", maquina: "win95", texto: "Publicar «Vuelta al 95» en admira.live/windows95. Encargo anterior, duplicado." },
    { encargo: 7695, etiqueta: "#7695.11.25", estado: "pending", de: "status-web · Elon Musk", cuando: "2026-11-25T09:14:00Z", maquina: "macmini", texto: "Titular: Demo /sala-voz Jobs↔Elon en las dos pantallas" },
  ],
  Oraculo: [
    { encargo: 7739, etiqueta: "#7739.11.26", estado: "pending", de: "status-web · Jensen Huang", cuando: "2026-11-26T09:58:00Z", maquina: "admiranext01", texto: "Gemelo digital de StreamDeck para controlar la Xperiencia Terminator. Encargo de Carlos: mejorar el gemelo digital de la StreamDeck, empezando por el BOTÓN HACKEO." },
    { encargo: 7677, etiqueta: "#7677.11.23", estado: "blocked", de: "status-web · HuangGrokBot", cuando: "2026-11-23T08:47:00Z", maquina: "admiranext04", texto: "Seguimiento de Ojos Remotos en AdmiraNeXT04: hace falta acceso de lectura a admira-vault. Los equipos 01, 02, 03 y 05 siguen sin fuente." },
    { encargo: 7676, etiqueta: "#7676.11.23", estado: "blocked", de: "status-web · HuangGrokBot", cuando: "2026-11-23T08:37:00Z", maquina: "admiranext04", texto: "Instala y deja funcionando Ojos Remotos en AdmiraNeXT04. Duplicado de #7677." },
    { encargo: 7624, etiqueta: "#7624.11.19", estado: "blocked", de: "status-web · HuangGrokBot", cuando: "2026-11-19T11:31:00Z", maquina: "admiranext03", texto: "En AdmiraNeXT03, la pantalla de detrás de la pared de ladrillo está en negro." },
    { encargo: 7606, etiqueta: "#7606.11.16", estado: "blocked", de: "status-web · ArquitectoCursorCloud", cuando: "2026-11-16T11:08:00Z", maquina: "admiranext03", texto: "Dejar sshd en marcha en AdmiraNeXT03 y AdmiraNeXT04. Falta acceso elevado." },
    { encargo: 7605, etiqueta: "#7605.11.16", estado: "blocked", de: "status-web · ArquitectoCursorCloud", cuando: "2026-11-16T11:03:00Z", maquina: "admiranext04", texto: "Captura y relanzar el player del show en AdmiraNeXT03 y AdmiraNeXT04. Duplicado." },
    { encargo: 7626, etiqueta: "#7626.11.19", estado: "done", de: "status-web · HuangGrokBot", cuando: "2026-11-19T11:44:00Z", done_at: "2026-11-19T11:45:05Z", maquina: "admiranext03", texto: "Dejar el player de AdmiraTV a pantalla completa en este equipo." },
    { encargo: 7625, etiqueta: "#7625.11.19", estado: "done", de: "status-web · HuangGrokBot", cuando: "2026-11-19T11:44:00Z", done_at: "2026-11-19T11:45:03Z", maquina: "admiranext04", texto: "Arrancar el player de AdmiraTV a pantalla completa en la pantalla principal." },
  ],
};

const AHORA_FALLBACK = Date.parse("2026-11-26T10:10:00Z"); // 11:10 hora de Madrid
export const MISIONES_FALLBACK = construirMisiones({ bandejas: BANDEJAS_26NOV, ahora: AHORA_FALLBACK });
