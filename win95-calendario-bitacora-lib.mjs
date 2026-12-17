/**
 * win95-calendario-bitacora-lib.mjs — la BITÁCORA del Calendario de Win95: el Calendario como repositorio de trabajo
 * (Carlos pt69u, 13-dic-2026). Todo lo que se hace queda anotado por fecha para que los DeepAgents, los consejeros
 * (las Leyendas, los Coetáneos) y los Grok Bots se pongan al día rápido cuando otro deja de funcionar a mitad de trabajo.
 *
 * Puro (lo prueba win95-calendario-bitacora.test.mjs). Una entrada guarda: fecha y hora de Madrid, autor y máquina,
 * tipo (release, pr, mision, encargo, nota), título, resumen, enlaces, estado y «siguiente paso» para quien lo retome.
 * Las fuentes reales que ya existían (versiones, cambios de GitHub, encargos de la bandeja) siguen saliendo solas en el
 * diario; la bitácora añade lo que ellas no saben: el resumen, el estado y qué falta hacer.
 * Sin cifras de consumo, sin correos, sin direcciones de red y sin claves (limpiarDiario).
 */
import { fechaValida, hoyMadrid, sumarDias } from "./win95-calendario-lib.mjs";
import { limpiarDiario, fechaDeTs, horaDeTs, tsDeMadrid, REPO_URL } from "./win95-calendario-diario-lib.mjs";

export const KEY_BIT_INDICE = "win95:calendario:bitacora:indice:v1";
export const PREFIJO_BIT = "win95:calendario:bitacora:v1:";
export const keyBitacora = (fecha) => PREFIJO_BIT + fecha;
export const TIPOS = Object.freeze(["release", "pr", "mision", "encargo", "nota"]);
export const ESTADOS = Object.freeze(["hecho", "en curso", "pendiente", "bloqueado"]);
export const MAX_POR_DIA = 300;
export const MAX_INDICE = 1200;
export const MAX_LOTE = 60;
export const REPO = "csilvasantin/32.-ConsejoAdmiraNextGame";
const HOSTS = /^(?:[a-z0-9-]+\.)*(?:github\.com|admira\.live|admiranext\.com|ainimation\.studio|admira\.studio|admira\.store|admira\.tv|admira\.app|admira\.biz|yokup\.com|pages\.dev|cursor\.com)$/i;

/** Solo https, de los dominios de Admira/GitHub, sin usuario ni contraseña. "" si no vale. */
export function urlSegura(u) {
  try {
    const x = new URL(String(u || "").trim());
    if (x.protocol !== "https:" || x.username || x.password || !HOSTS.test(x.hostname)) return "";
    const s = x.href;
    return s.length <= 300 ? s : "";
  } catch (e) { return ""; }
}

const corto = (s, max) => { s = String(s == null ? "" : s); return s.length <= max ? s : s.slice(0, max - 1).replace(/\s+\S*$/, "") + "…"; };
const txt = (s, max) => corto(limpiarDiario(s), max);
// Los ids de despliegue (UUID de Cloudflare Pages) y los SHA de commit completos son públicos y necesarios para volver atrás o retomar:
// limpiarDiario los tomaría por claves y los taparía, así que se respetan en los textos libres y se limpia el resto.
const RX_ID = /([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|\b[0-9a-f]{40}\b)/gi;
const txtIds = (s, max) => corto(String(s == null ? "" : s).split(RX_ID).map((t, i) => { if (i % 2) return t; const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(t); const c = m[2] ? limpiarDiario(m[2]) : ""; return c ? m[1] + c + m[3] : (m[2] ? "" : t); }).join("").replace(/\s+/g, " ").trim(), max);
const slug = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 48);
const numeroDeVersion = (v) => { const m = String(v || "").match(/\.r(\d+)\.|^r(\d+)$/i); return m ? "r" + (m[1] || m[2]) : ""; };

/** Id estable: el mismo hecho anotado dos veces (p. ej. deploy.sh repetido) se sustituye, no se duplica. */
export function idDe(e, fecha) {
  if (e.tipo === "release" && e.version) return "release-" + numeroDeVersion(e.version) + "-" + fecha;
  if (e.tipo === "pr" && e.pr) return "pr-" + e.pr;
  return e.tipo + "-" + fecha + "-" + slug(e.titulo);
}

/**
 * Normaliza lo que manda un agente. Devuelve { ok, entrada } o { ok:false, error }.
 * Campos: tipo, titulo, autor (obligatorios) · resumen, maquina, estado, siguientePaso, pasoHecho, enlaces [{etiqueta,url}],
 * version, pr, commit, despliegue, rollback, ref, id · cuándo: ts (ms) o fecha + hora (Madrid); si no, ahora.
 */
export function normalizarEntrada(body, ahora = Date.now()) {
  if (!body || typeof body !== "object" || Array.isArray(body)) return { ok: false, error: "entrada no válida" };
  const tipo = String(body.tipo || "nota").trim().toLowerCase();
  if (!TIPOS.includes(tipo)) return { ok: false, error: "tipo no válido (" + TIPOS.join(", ") + ")" };
  const titulo = txt(body.titulo, 160);
  if (!titulo) return { ok: false, error: "falta el título" };
  const autor = txt(body.autor, 60);
  if (!autor) return { ok: false, error: "falta el autor" };
  let ts = Number(body.ts);
  let explicito = true;
  if (!Number.isFinite(ts) || ts <= 0) {
    const f = fechaValida(body.fecha);
    if (f) ts = tsDeMadrid(f, String(body.hora || "12:00"));
    else { ts = ahora; explicito = false; }
  }
  if (!Number.isFinite(ts) || ts < Date.UTC(2020, 0, 1) || ts > ahora + 2 * 86400000) return { ok: false, error: "fecha u hora no válidas" };
  const fecha = fechaDeTs(ts);
  const estado = body.estado == null || body.estado === "" ? "" : String(body.estado).trim().toLowerCase();
  if (estado && !ESTADOS.includes(estado)) return { ok: false, error: "estado no válido (" + ESTADOS.join(", ") + ")" };
  const version = String(body.version || "").trim().slice(0, 40);
  if (version && !/^(?:v\.\d{2}\.\d{2}\.\d{4}\.r\d+\.\d{2}:\d{2}|r\d+)$/.test(version)) return { ok: false, error: "versión no válida" };
  const pr = body.pr == null || body.pr === "" ? 0 : Math.floor(Number(body.pr));
  if (body.pr != null && body.pr !== "" && !(pr > 0 && pr < 1e6)) return { ok: false, error: "PR no válido" };
  const commit = String(body.commit || "").trim().toLowerCase();
  if (commit && !/^[0-9a-f]{7,40}$/.test(commit)) return { ok: false, error: "commit no válido" };
  const despliegue = String(body.despliegue || "").trim().toLowerCase();
  if (despliegue && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(despliegue)) return { ok: false, error: "despliegue no válido (UUID de Cloudflare Pages)" };
  const enlaces = [];
  for (const x of (Array.isArray(body.enlaces) ? body.enlaces : []).slice(0, 8)) {
    const url = urlSegura(x && typeof x === "object" ? x.url : x);
    if (url && !enlaces.some((y) => y.url === url)) enlaces.push({ etiqueta: txt(x && x.etiqueta, 40) || url.replace(/^https:\/\/(?:www\.)?/, "").slice(0, 40), url });
  }
  const e = {
    id: "", ts, fecha, hora: horaDeTs(ts), autor, maquina: txt(body.maquina, 40), tipo, titulo,
    resumen: txtIds(body.resumen, 800), enlaces, estado: estado || (tipo === "nota" ? "" : "hecho"),
    siguientePaso: txtIds(body.siguientePaso != null ? body.siguientePaso : body.siguiente_paso, 500),
    pasoHecho: body.pasoHecho === true, version, pr, commit, despliegue,
    rollback: txtIds(body.rollback, 240), ref: txt(body.ref, 40),
  };
  if (tipo === "release" && version) e.ref = numeroDeVersion(version);
  else if (tipo === "pr" && pr) e.ref = "PR #" + pr;
  const id = String(body.id || "").trim();
  if (id && !/^[A-Za-z0-9._:#\/-]{3,80}$/.test(id)) return { ok: false, error: "id no válido" };
  e.id = id || idDe(e, fecha);
  return { ok: true, entrada: e, tsExplicito: explicito, pasoHechoExplicito: body.pasoHecho === true || body.pasoHecho === false };
}

/** Sustituye por id (o añade) en la lista de un día. Conserva la hora de creación y el «paso hecho» si no se dice lo contrario. */
export function fusionarDia(previas, norm, ahora = Date.now()) {
  const lista = Array.isArray(previas) ? previas.slice() : [];
  const e = { ...norm.entrada, actualizado: ahora };
  const i = lista.findIndex((x) => x && x.id === e.id);
  if (i >= 0) {
    const p = lista[i];
    if (!norm.tsExplicito) { e.ts = p.ts; e.hora = p.hora; e.fecha = p.fecha; }
    if (!norm.pasoHechoExplicito && p.pasoHecho) e.pasoHecho = true;
    e.creado = p.creado || p.actualizado || ahora;
    lista[i] = e;
  } else {
    e.creado = ahora;
    lista.push(e);
  }
  lista.sort((a, b) => a.ts - b.ts || String(a.id).localeCompare(String(b.id)));
  return { lista: lista.slice(-MAX_POR_DIA), nueva: i < 0 };
}

/** Marca como hecho (o reabre) el «siguiente paso» de una entrada. */
export function cerrarPaso(lista, id, { por = "", hecho = true, ahora = Date.now(), nota = "" } = {}) {
  const i = (lista || []).findIndex((x) => x && x.id === id);
  if (i < 0) return null;
  const x = { ...lista[i], pasoHecho: !!hecho, actualizado: ahora };
  if (hecho) { x.pasoHechoPor = txt(por, 60); x.pasoHechoEn = ahora; if (nota) x.pasoNota = txtIds(nota, 300); } else { delete x.pasoHechoPor; delete x.pasoHechoEn; delete x.pasoNota; }
  const out = lista.slice(); out[i] = x;
  return { lista: out, entrada: x };
}

export function indiceBitacoraCon(raw, fecha) {
  const arr = Array.isArray(raw) ? raw : [];
  return [...new Set([...arr, fecha].map(fechaValida).filter(Boolean))].sort().slice(-MAX_INDICE);
}

/** Pasos abiertos: entradas con «siguiente paso» sin marcar como hecho, las más nuevas primero. */
export function pasosAbiertos(entradas) {
  return (entradas || []).filter((e) => e && e.siguientePaso && !e.pasoHecho).sort((a, b) => b.ts - a.ts);
}

/**
 * Entrada de bitácora para una versión recién publicada (la usa deploy.sh vía tools/calendario-bitacora-anotar.mjs).
 * vj = el version.json publicado. opts: { prs:[números], titulos:[...], despliegueAnterior, versionAnterior, despliegue, siguiente }
 */
export function entradaDeRelease(vj, opts = {}) {
  const v = String((vj && vj.version) || "");
  const n = numeroDeVersion(v);
  const nov = (Array.isArray(vj && vj.novedades) ? vj.novedades : []).map((x) => String(x));
  const prs = (opts.prs || []).filter((p) => Number(p) > 0);
  const enlaces = [{ etiqueta: "version.json", url: "https://www.admira.live/version.json" }, { etiqueta: "historial de versiones", url: "https://www.admira.live/releases.json" }];
  for (const p of prs.slice(0, 5)) enlaces.push({ etiqueta: "PR #" + p, url: "https://github.com/" + REPO + "/pull/" + Number(p) });
  const commit = String((vj && (vj.gitFull || vj.git)) || "");
  if (/^[0-9a-f]{7,40}$/i.test(commit)) enlaces.push({ etiqueta: "commit " + commit.slice(0, 7), url: "https://github.com/" + REPO + "/commit/" + commit });
  const rb = opts.despliegueAnterior ? "Volver a " + (opts.versionAnterior || "la versión anterior") + ": despliegue " + opts.despliegueAnterior + " de Cloudflare Pages (panel Pages → admira-live → Deployments → Rollback)." : "";
  return {
    tipo: "release", id: undefined,
    ts: Date.parse(vj && vj.deployedAt) || undefined,
    autor: String((vj && vj.deployer) || "deploy.sh"), maquina: String((vj && vj.machine) || ""),
    titulo: (n ? n + " · " : "") + (nov[0] ? nov[0].slice(0, 120) : "Versión publicada"),
    resumen: nov.length ? nov.join(" · ") : "Versión publicada de admira.live.",
    version: /^v\.\d{2}\.\d{2}\.\d{4}\.r\d+\.\d{2}:\d{2}$/.test(v) ? v : "",
    pr: prs[0] || undefined, commit: /^[0-9a-f]{7,40}$/i.test(commit) ? commit : "",
    despliegue: opts.despliegue || "", rollback: rb, enlaces, estado: "hecho",
    siguientePaso: opts.siguiente || "Comprobar la versión en admira.live con la sesión de Carlos; si algo falla, volver atrás (ver «rollback»).",
  };
}

/** Texto de un enlace en Markdown. */
const md = (x) => "[" + String(x.etiqueta || x.url).replace(/[\[\]]/g, "") + "](" + x.url + ")";
const fechaEs = (f) => f.slice(8, 10) + "-" + f.slice(5, 7) + "-" + f.slice(0, 4);
const linea = (e) => {
  const partes = [];
  partes.push("**" + e.hora + "** · " + (e.tipoEtiqueta || e.tipo) + (e.ref ? " " + e.ref : "") + " — " + e.titulo);
  const quien = [e.quien || e.autor, e.maquina].filter(Boolean).join(" @ ");
  if (quien) partes.push("(" + quien + ")");
  if (e.estado) partes.push("[" + e.estado + "]");
  let s = "- " + partes.join(" ");
  const det = e.resumen || e.detalle;
  if (det) s += "\n  - Qué: " + det;
  if (e.siguiente) s += "\n  - Siguiente paso" + (e.pasoHecho ? " (hecho)" : "") + ": " + e.siguiente;
  if (e.rollback) s += "\n  - Vuelta atrás: " + e.rollback;
  const en = (e.enlaces && e.enlaces.length ? e.enlaces : (e.url ? [{ etiqueta: e.ref || "enlace", url: e.url }] : []));
  if (en.length) s += "\n  - Enlaces: " + en.map(md).join(" · ");
  return s;
};
const ETIQ = { version: "versión", cambio: "cambio", mision: "misión", encargo: "encargo", nota: "nota", eleccion: "decisión" };

/**
 * «Contexto para retomar»: Markdown con los últimos N días (más reciente primero) y los siguientes pasos abiertos.
 * dias: [{ fecha, entradas:[entradas del diario con campos de bitácora] }] · abiertos: entradas crudas de bitácora.
 */
export function contextoMarkdown({ dias = [], abiertos = [], ahora = Date.now(), n = 7, base = "https://www.admira.live" } = {}) {
  const hoy = hoyMadrid(ahora);
  const hora = horaDeTs(ahora);
  const L = [];
  L.push("# Contexto para retomar — Calendario de Win95");
  L.push("");
  L.push("Generado el " + fechaEs(hoy) + " a las " + hora + " (Europe/Madrid). Últimos " + n + " días. Fuente única: la bitácora del Calendario de Win95 (" + base + "/api/win95/calendario/bitacora) más las versiones, cambios de GitHub y encargos que el Calendario ya recoge solos.");
  L.push("Si retomas el trabajo de otro agente: lee primero «Siguientes pasos abiertos», luego los días de arriba abajo. Al terminar, anota lo tuyo (ver docs/calendario-repositorio.md).");
  L.push("");
  L.push("## Siguientes pasos abiertos (" + abiertos.length + ")");
  L.push("");
  if (!abiertos.length) L.push("Ninguno: no hay pasos pendientes anotados.");
  for (const e of abiertos) {
    L.push("- **" + fechaEs(e.fecha) + " " + e.hora + "** · " + e.titulo + " (" + [e.autor, e.maquina].filter(Boolean).join(" @ ") + ")" + (e.estado ? " [" + e.estado + "]" : "") + "\n  - Hacer: " + e.siguientePaso + "\n  - id: " + e.id + (e.enlaces && e.enlaces.length ? "\n  - Enlaces: " + e.enlaces.map(md).join(" · ") : ""));
  }
  for (const d of dias) {
    L.push("");
    L.push("## " + fechaEs(d.fecha) + (d.fecha === hoy ? " (hoy)" : "") + " — " + d.entradas.length + (d.entradas.length === 1 ? " entrada" : " entradas"));
    L.push("");
    if (!d.entradas.length) L.push("Sin actividad registrada.");
    for (const e of d.entradas) L.push(linea({ ...e, tipoEtiqueta: ETIQ[e.tipo] || e.tipo }));
  }
  L.push("");
  L.push("---");
  L.push("Escribir: POST " + base + "/api/win95/calendario/bitacora (cabecera X-Council-Token). Leer: GET " + base + "/api/win95/calendario/bitacora?dias=7 (JSON) o " + base + "/api/win95/calendario/contexto?dias=7 (este texto).");
  return L.join("\n") + "\n";
}

/** Ventana de fechas AAAA-MM-DD de los últimos n días (hoy incluido), de más reciente a más antigua. */
export function ultimosDias(ahora, n) {
  const hoy = hoyMadrid(ahora), out = [];
  for (let i = 0; i < Math.max(1, Math.min(60, n | 0)); i++) out.push(sumarDias(hoy, -i));
  return out;
}
export { REPO_URL, fechaDeTs, horaDeTs };
