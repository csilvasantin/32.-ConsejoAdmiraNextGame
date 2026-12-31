/**
 * win95-calendario-diario-lib.mjs — «Diario por horas» del Calendario de Win95 (Carlos pt1592u, 13-dic-2026).
 * Puro (lo prueba win95-calendario.test.mjs): convierte datos REALES con hora en entradas del diario del día.
 * Fuentes: versiones publicadas (releases.json), cambios de GitHub con hora (calendario-cambios.json y PRs recientes),
 * encargos abiertos y cerrados (bandeja pública de encargos), elecciones de Carlos en el Calendario y misiones
 * con hora de un parte. Nada se inventa: sin hora real, no hay entrada. Sin cifras de consumo.
 */
import { fechaValida, hoyMadrid, limpiarConsumo, misionesDelParte } from "./win95-calendario-lib.mjs";

export const REPO_URL = "https://github.com/csilvasantin/32.-ConsejoAdmiraNextGame";
export const MAX_ENTRADAS = 500;
const TZ = "Europe/Madrid";

const partesMadrid = (ms) => {
  const o = {};
  for (const p of new Intl.DateTimeFormat("en-GB", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" }).formatToParts(new Date(ms))) o[p.type] = p.value;
  return o;
};
/** Fecha AAAA-MM-DD de un instante, en hora de Madrid. */
export const fechaDeTs = (ms) => { const p = partesMadrid(ms); return p.year + "-" + p.month + "-" + p.day; };
/** Hora HH:MM de un instante, en hora de Madrid. */
export const horaDeTs = (ms) => { const p = partesMadrid(ms); return p.hour + ":" + p.minute; };
/** Instante (ms) de «AAAA-MM-DD» + «HH:MM» en hora de Madrid. */
export function tsDeMadrid(fecha, hora) {
  const f = fechaValida(fecha); const h = String(hora || "").match(/^(\d{1,2}):(\d{2})/);
  if (!f || !h) return NaN;
  const base = Date.UTC(+f.slice(0, 4), +f.slice(5, 7) - 1, +f.slice(8, 10), +h[1], +h[2]);
  let t = base;
  for (let i = 0; i < 2; i++) { const p = partesMadrid(t); t = base - (Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute) - t); }
  return t;
}

/** Quita correos, direcciones de red, cadenas que parezcan claves y cifras de consumo. */
export function limpiarDiario(t) {
  const s = String(t == null ? "" : t)
    .replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, " ")
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, "[correo]")
    .replace(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g, "[dirección]")
    .replace(/\b(?:[0-9a-f]{2}:){5}[0-9a-f]{2}\b/gi, "[dirección]")
    .replace(/\b(?=[A-Za-z0-9_\-]*\d)(?=[A-Za-z0-9_\-]*[A-Za-z])[A-Za-z0-9_\-]{32,}\b/g, "[oculto]")
    .replace(/\s+/g, " ").trim();
  return limpiarConsumo(s);
}

const corta = (s, max) => { s = String(s || ""); return s.length <= max ? s : s.slice(0, max - 1).replace(/\s+\S*$/, "").replace(/[.,;:·\s]+$/, "") + "…"; };
const mayus = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);
const CONV = { feat: "Novedad", fix: "Arreglo", docs: "Documentación", chore: "Mantenimiento", refactor: "Reorganización", test: "Pruebas", perf: "Rendimiento", style: "Estilo", build: "Compilación", ci: "Automatización", revert: "Se deshace un cambio" };
const VERBOS = { add: "Añade", adds: "Añade", added: "Añade", fix: "Arregla", fixes: "Arregla", fixed: "Arregla", update: "Actualiza", updates: "Actualiza", updated: "Actualiza", remove: "Quita", removes: "Quita", removed: "Quita", make: "Hace", makes: "Hace", use: "Usa", uses: "Usa", improve: "Mejora", improves: "Mejora", move: "Mueve", moves: "Mueve", rename: "Renombra", renames: "Renombra", revert: "Deshace", implement: "Implementa", implements: "Implementa", enable: "Activa", enables: "Activa", disable: "Desactiva", disables: "Desactiva", allow: "Permite", allows: "Permite", show: "Muestra", shows: "Muestra", hide: "Oculta", hides: "Oculta", merge: "Une", merges: "Une", create: "Crea", creates: "Crea", change: "Cambia", changes: "Cambia", clean: "Limpia", cleanup: "Limpieza de" };
const INGLES = new Set("the and for with when from this that into not are was were has have its your our only after before without instead should would could also but all new more less than then use using via per".split(" "));

/**
 * Convierte el título de un cambio en una frase clara en español con reglas fijas (sin IA de pago):
 * quita marcas técnicas del final («(Carlos 13-dic 08:14)», «(#123)»), traduce el prefijo «feat:/fix:…»
 * y los verbos ingleses de arranque, y si lo demás sigue en inglés lo señala como «Cambio técnico».
 * Devuelve { texto, tecnico }.
 */
export function fraseClara(titulo) {
  let t = limpiarDiario(titulo);
  if (!t) return { texto: "Cambio sin título", tecnico: false };
  t = t.replace(/\s*\[skip ci\]/gi, "");
  for (let i = 0; i < 3; i++) t = t.replace(/\s*\((?:Carlos|pt\d+u|t\d+u|#\d{2,5})[^)]*\)\s*$/i, "").trim();
  let etiqueta = "";
  const cv = t.match(/^(feat|fix|docs|chore|refactor|test|perf|style|build|ci|revert)(?:\(([^)]+)\))?!?:\s*/i);
  if (cv) { etiqueta = CONV[cv[1].toLowerCase()] + (cv[2] ? " (" + cv[2] + ")" : ""); t = t.slice(cv[0].length); }
  t = t.replace(/\s*#([A-Za-zÁÉÍÓÚáéíóúñ]+):\s*/g, " · ").replace(/\s+/g, " ").trim();
  const palabras = t.toLowerCase().match(/[a-záéíóúñ]+/g) || [];
  const ing = palabras.filter((p) => INGLES.has(p)).length;
  const tecnico = palabras.length >= 4 && ing >= 2 && ing / palabras.length > 0.15;
  if (!tecnico) {
    const v = t.match(/^([A-Za-z]+)\s+(?=\S)/);
    if (v && VERBOS[v[1].toLowerCase()] && /^[A-Z]/.test(v[1]) && INGLES_FUERTE(t.slice(v[0].length))) t = VERBOS[v[1].toLowerCase()] + " " + t.slice(v[0].length);
  }
  let texto = mayus(t);
  if (tecnico) texto = "Cambio técnico" + (etiqueta ? " (" + etiqueta.toLowerCase().replace(/ \((.*)\)/, " de $1") + ")" : "") + ": " + texto;
  else if (etiqueta) texto = etiqueta + ": " + texto;
  return { texto: corta(texto, 200), tecnico };
}
// Un verbo inglés de arranque solo se traduce si lo que sigue parece inglés (no «Add» en medio de un título en español).
function INGLES_FUERTE(resto) {
  const p = String(resto).toLowerCase().match(/[a-záéíóúñ]+/g) || [];
  if (!p.length) return false;
  const esp = p.filter((x) => /^(el|la|los|las|un|una|de|del|en|y|que|para|con|por|se|al)$/.test(x)).length;
  return esp === 0;
}

const E = (o) => ({ ts: o.ts, hora: horaDeTs(o.ts), tipo: o.tipo, titulo: o.titulo, quien: limpiarDiario(o.quien || "").slice(0, 60), ref: o.ref || "", url: urlSegura(o.url), detalle: o.detalle || "", ...(o.extra || {}) });
function urlSegura(u) { const s = String(u || ""); return /^https:\/\/github\.com\/[\w.\-]+\/[\w.\-]+\/(?:pull\/\d+|commit\/[0-9a-f]{7,40})$/.test(s) ? s : ""; }
const coincide = (ts, filtro) => Number.isFinite(ts) && (!filtro || fechaDeTs(ts).startsWith(filtro));
const norm = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/** Versiones publicadas (releases.json). */
export function entradasPublicaciones(releases, filtro) {
  const out = [];
  for (const r of Array.isArray(releases) ? releases : []) {
    const ts = Date.parse(r && (r.deployedAt || r.fecha));
    if (!coincide(ts, filtro)) continue;
    const num = String(r.version || "").match(/\.r(\d+)\./);
    const nov = (Array.isArray(r.novedades) ? r.novedades : []).map((n) => fraseClara(n).texto).filter(Boolean);
    const titulo = nov.length ? corta(nov.slice(0, 2).join(" · "), 200) : "Versión publicada";
    out.push(E({ ts, tipo: "version", titulo, quien: r.quien || r.deployer || "", ref: num ? "r" + num[1] : "", detalle: "Versión " + limpiarDiario(r.version || ""), extra: { sha: String(r.gitFull || r.git || ""), version: num ? "r" + num[1] : "" } }));
  }
  return out;
}

/** Cambios con hora de calendario-cambios.json (fusiones de PR y commits directos de main). */
export function entradasCambios(doc, filtro) {
  const out = [];
  for (const c of (doc && Array.isArray(doc.cambios) ? doc.cambios : [])) {
    const ts = Number(c.ts);
    if (!coincide(ts, filtro)) continue;
    const repo = (doc.repo || "csilvasantin/32.-ConsejoAdmiraNextGame");
    const pr = c.pr ? "https://github.com/" + repo + "/pull/" + Number(c.pr) : "";
    out.push(E({ ts, tipo: "cambio", titulo: fraseClara(c.titulo).texto, quien: c.quien, ref: c.pr ? "PR #" + Number(c.pr) : "cambio " + String(c.sha || "").slice(0, 7), url: pr || (c.sha ? "https://github.com/" + repo + "/commit/" + c.sha : ""), extra: { sha: String(c.sha || ""), ficheros: Array.isArray(c.ficheros) ? c.ficheros.map((x) => String(x).slice(0, 80)).slice(0, 40) : [], rama: limpiarDiario(c.rama || "").slice(0, 120), clavePr: c.pr ? repo + "#" + Number(c.pr) : "" } }));
  }
  return out;
}

/** PR fusionados recientes leídos de GitHub (lib de PRs): mismo formato que los de git, con el título real del PR. */
export function entradasPrs(prs, filtro) {
  const out = [];
  for (const p of Array.isArray(prs) ? prs : []) {
    const ts = Date.parse(p && (p.mergedAt || p.merged_at || p.mergeadoEn));
    if (!coincide(ts, filtro) || !p.numero && !p.number) continue;
    const n = Number(p.numero || p.number); const repo = String(p.repo || "csilvasantin/32.-ConsejoAdmiraNextGame");
    out.push(E({ ts, tipo: "cambio", titulo: fraseClara(p.titulo || p.title).texto, quien: p.autor || p.author || "", ref: "PR #" + n, url: "https://github.com/" + repo + "/pull/" + n, extra: { clavePr: repo + "#" + n, vivo: true } }));
  }
  return out;
}

const TAGS_CHAT = /^\[(?:chat|conversaci)/i;
/** Título legible de un encargo sin enseñar el contenido de las conversaciones privadas. */
export function titularEncargo(texto, persona) {
  const t = limpiarDiario(texto);
  if (!t) return "Encargo sin texto";
  if (TAGS_CHAT.test(t)) return "Conversación con " + persona;
  const ag = t.match(/\bagente=([\wáéíóúñ-]+)/i), eq = t.match(/\bequipo=([\wáéíóúñ-]+)/i);
  if (ag && eq) return "Arrancar a " + mayus(ag[1]) + " en " + eq[1];
  const sin = t.replace(/^(?:\[[^\]]{1,30}\]\s*)+/, "").replace(/^(?:Encargo|Misi[oó]n)\s*[:#\-]?\s*/i, "");
  const primera = sin.split(/\n| · |\. (?=[A-ZÁÉÍÓÚ])/)[0] || sin;
  return corta(mayus(primera.trim()), 140) || "Encargo";
}

/**
 * Encargos abiertos y cerrados ese día. items: la bandeja pública de encargos
 * ({ id, ts, done_at (segundos), target_persona, from_name, text }). El contenido de las conversaciones no se enseña.
 */
export function entradasEncargos(items, filtro) {
  const vistos = new Set(); const out = [];
  for (const it of Array.isArray(items) ? items : []) {
    const id = it && it.id != null ? String(it.id) : ""; if (!id || vistos.has(id)) continue; vistos.add(id);
    const persona = limpiarDiario(it.target_persona || it.persona || "").slice(0, 30) || "el equipo";
    const texto = it.text != null ? it.text : it.texto;
    const conv = TAGS_CHAT.test(limpiarDiario(texto)) || /\bchat\//i.test(String(it.from_name || ""));
    const tit = conv ? "Conversación con " + persona : titularEncargo(texto, persona);
    const abre = Number(it.ts) * 1000, cierra = it.done_at ? Number(it.done_at) * 1000 : NaN;
    const base = { quien: persona, ref: "encargo #" + id, extra: { encargo: id, de: limpiarDiario(it.from_name || it.from || "").slice(0, 80) } };
    if (Number.isFinite(abre) && Number.isFinite(cierra) && cierra - abre <= 120000 && coincide(cierra, filtro)) {
      out.push(E({ ...base, ts: abre, tipo: "encargo", titulo: conv ? tit : "Encargo resuelto en menos de 2 minutos: " + tit }));
      continue;
    }
    if (coincide(abre, filtro)) out.push(E({ ...base, ts: abre, tipo: "encargo", titulo: conv ? tit : "Encargo abierto: " + tit }));
    if (!conv && coincide(cierra, filtro)) out.push(E({ ...base, ts: cierra, tipo: "encargo", titulo: "Encargo cerrado: " + tit, detalle: "Cerrado por " + persona, extra: { encargo: id, cierre: true, de: limpiarDiario(it.from_name || it.from || "").slice(0, 80) } }));
  }
  return out;
}

/** Elecciones de Carlos en el Calendario (partes con eleccion.actualizado ese día). */
export function entradasElecciones(partes, filtro) {
  const out = [];
  for (const p of Array.isArray(partes) ? partes : []) {
    const e = p && p.eleccion; if (!e || !coincide(Number(e.actualizado), filtro)) continue;
    const para = e.para ? " (para el " + e.para.slice(8, 10) + "-" + e.para.slice(5, 7) + ")" : "";
    out.push(E({ ts: Number(e.actualizado), tipo: "eleccion", titulo: "Eligió la mejora " + limpiarDiario(e.letra).toLowerCase() + ": " + limpiarDiario(e.titulo) + para, quien: e.por || "Carlos", ref: "mejora " + limpiarDiario(e.letra).toLowerCase() }));
  }
  return out;
}

/** Misiones con hora del parte guardado de ese día (si no se repiten con un encargo ya listado). */
export function entradasMisionesParte(parte, fecha) {
  const out = [];
  for (const m of parte ? misionesDelParte(parte) : []) {
    const ts = tsDeMadrid(fecha, m.hora); if (!Number.isFinite(ts)) continue;
    out.push(E({ ts, tipo: "mision", titulo: limpiarDiario(m.titulo), quien: m.quien || "", ref: m.numero || "", extra: { numeros: String(m.numero || "").match(/#?\d{4,5}/g) || [] } }));
  }
  return out;
}

/** Entradas de la bitácora del Calendario (win95-calendario-bitacora-lib.mjs): lo anotado por agentes y consejeros. */
const TIPO_BIT = { release: "version", pr: "cambio", mision: "mision", encargo: "encargo", nota: "nota" };
export function entradasBitacora(items, filtro) {
  const out = [];
  for (const b of Array.isArray(items) ? items : []) {
    const ts = Number(b && b.ts);
    if (!b || !b.id || !coincide(ts, filtro)) continue;
    const tipo = TIPO_BIT[b.tipo] || "nota";
    const repo = REPO_URL.replace("https://github.com/", "");
    const enlaces = (Array.isArray(b.enlaces) ? b.enlaces : []).filter((x) => x && /^https:\/\//.test(String(x.url || ""))).slice(0, 8).map((x) => ({ etiqueta: String(x.etiqueta || "").slice(0, 40), url: String(x.url) }));
    const pr = Number(b.pr) > 0 ? Number(b.pr) : 0;
    const sha = /^[0-9a-f]{7,40}$/.test(String(b.commit || "")) ? String(b.commit) : "";
    const extra = { bitacoraId: String(b.id), resumen: b.resumen || "", siguiente: b.siguientePaso || "", pasoHecho: !!b.pasoHecho, estado: b.estado || "", maquina: b.maquina || "", enlaces, despliegue: b.despliegue || "", rollback: b.rollback || "", sha };
    if (tipo === "version") extra.version = b.ref || "";
    if (tipo === "cambio" && pr) extra.clavePr = repo + "#" + pr;
    if (tipo === "mision") extra.numeros = String(b.ref || "").match(/#?\d{4,5}/g) || [];
    out.push(E({ ts, tipo, titulo: limpiarDiario(b.titulo), quien: b.autor, ref: b.ref || (pr ? "PR #" + pr : ""), url: pr ? "https://github.com/" + repo + "/pull/" + pr : (sha ? "https://github.com/" + repo + "/commit/" + sha : ""), detalle: b.resumen || "", extra }));
  }
  return out;
}
const EXTRAS_BIT = ["resumen", "siguiente", "pasoHecho", "estado", "maquina", "bitacoraId", "despliegue", "rollback"];
/** Si src viene de la bitácora y dst no, dst hereda su resumen, estado, siguiente paso y enlaces (y el título, que es el curado). */
function heredarBitacora(dst, src) {
  if (!src || !src.bitacoraId || dst.bitacoraId === src.bitacoraId) return;
  if (!dst.bitacoraId) { for (const k of EXTRAS_BIT) if (src[k] !== undefined && src[k] !== "") dst[k] = src[k]; dst.titulo = src.titulo || dst.titulo; dst.detalle = src.detalle || dst.detalle; if (src.quien) dst.quien = src.quien; }
  const vistos = new Set((dst.enlaces || []).map((x) => x.url));
  dst.enlaces = [...(dst.enlaces || []), ...(src.enlaces || []).filter((x) => !vistos.has(x.url))];
}

/**
 * Une todas las entradas: una publicación y su PR (misma versión de git o mismo título) son UNA sola entrada,
 * un PR que está en git y en GitHub también, y las misiones del parte que ya son un encargo se quitan.
 */
export function unirEntradas(lista) {
  const todas = (lista || []).filter((e) => e && Number.isFinite(e.ts) && e.titulo).sort((a, b) => a.ts - b.ts);
  const cambios = new Map(); const resto = []; const versiones = new Map();
  for (const e of todas) {
    if (e.tipo === "version" && e.version) { // la misma versión anotada en la bitácora y en releases.json es una sola entrada
      const pv = versiones.get(e.version);
      if (pv) { heredarBitacora(pv, e); heredarBitacora(e, pv); if (!pv.bitacoraId && e.bitacoraId) { pv.sha = pv.sha || e.sha; } continue; }
      versiones.set(e.version, e);
    }
    if (e.tipo === "cambio" && e.clavePr) {
      const previo = cambios.get(e.clavePr);
      if (previo) { // mismo PR en git y en GitHub: se queda con el título real del PR y el autor/sha de git
        heredarBitacora(previo, e); heredarBitacora(e, previo);
        if (e.vivo && !previo.bitacoraId) previo.titulo = e.titulo; else { previo.sha = previo.sha || e.sha; previo.quien = previo.quien || e.quien; }
        previo.sha = previo.sha || e.sha; previo.quien = previo.quien || e.quien; previo.vivo = false;
        if ((!previo.ficheros || !previo.ficheros.length) && e.ficheros) previo.ficheros = e.ficheros; previo.rama = previo.rama || e.rama;
        continue;
      }
      cambios.set(e.clavePr, e);
    }
    resto.push(e);
  }
  const cambiosL = resto.filter((e) => e.tipo === "cambio");
  const salida = [];
  const numerosEncargo = new Set(resto.filter((e) => e.encargo).map((e) => e.encargo));
  for (const e of resto) {
    if (e.tipo === "mision" && (e.numeros || []).some((n) => numerosEncargo.has(String(n).replace("#", "")))) continue;
    if (e.tipo === "version") {
      const c = cambiosL.find((x) => !x.version && ((e.sha && x.sha && (e.sha === x.sha || e.sha.startsWith(x.sha) || x.sha.startsWith(e.sha))) || (norm(x.titulo) && norm(x.titulo) === norm(e.titulo))));
      if (c) { heredarBitacora(c, e); c.version = e.version || e.ref; c.publicada = e.hora; c.detalle = ("Publicada como " + (e.version || "una versión") + " a las " + e.hora + ".").trim(); c.versionQuien = e.quien; c.quien = c.quien || e.quien; continue; }
    }
    salida.push(e);
  }
  // Versión publicada que no casó por sha ni por título (por ejemplo, un PR leído de GitHub sin su sha):
  // se une al cambio sin versión más cercano en el tiempo, si se publicó entre 1 minuto antes y 25 minutos después de él.
  for (const v of salida.filter((e) => e.tipo === "version")) {
    let mejor = null, dist = Infinity;
    for (const c of salida) {
      if (c.tipo !== "cambio" || c.version || c._unida) continue;
      const d = v.ts - c.ts;
      if (d < -60000 || d > 25 * 60000) continue;
      if (Math.abs(d) < dist) { dist = Math.abs(d); mejor = c; }
    }
    if (mejor) { heredarBitacora(mejor, v); mejor.version = v.version || v.ref; mejor.publicada = v.hora; mejor.detalle = ("Publicada como " + (v.version || "una versión") + " a las " + v.hora + ".").trim(); mejor.versionQuien = v.quien; mejor.quien = mejor.quien || v.quien; v._unida = true; }
  }
  for (let i = salida.length - 1; i >= 0; i--) if (salida[i]._unida) salida.splice(i, 1);
  // Proyectos trabajados (pt1595u) y clasificación Silicio / Carbono (pt1594u)
  for (const e of salida) e.proyectos = proyectosDe(e);
  // Clasificación Silicio / Carbono (pt1594u)
  for (const e of salida) { const c = clasificar(e); e.clase = c.clase; if (c.etiqueta) e.quienEtiqueta = c.etiqueta; }
  // Varias conversaciones con la misma persona en la misma hora son una sola entrada.
  const fin = [];
  for (const e of salida) {
    const previo = e.tipo === "encargo" && /^Conversación con /.test(e.titulo) ? fin.find((x) => x.tipo === "encargo" && x.titulo.replace(/ \(\d+ mensajes\)$/, "") === e.titulo && x.hora.slice(0, 2) === e.hora.slice(0, 2)) : null;
    if (previo) { previo.veces = (previo.veces || 1) + 1; previo.titulo = e.titulo + " (" + previo.veces + " mensajes)"; previo.ref = previo.veces + " encargos"; previo.hastaHora = e.hora; continue; }
    fin.push(e);
  }
  return fin.slice(-MAX_ENTRADAS);
}

const CERO = () => Array.from({ length: 24 }, () => 0);
/** Contadores y barras por hora del día. */
export function resumirDiario(entradas, fecha, ahora = Date.now()) {
  const horas = CERO();
  const c = { entradas: entradas.length, versiones: 0, cambios: 0, encargosAbiertos: 0, encargosCerrados: 0, decisiones: 0, misiones: 0, ideas: 0 };
  for (const e of entradas) {
    const h = +String(e.hora).slice(0, 2); if (h >= 0 && h < 24) horas[h]++;
    if (e.version || e.tipo === "version") c.versiones++;
    if (e.tipo === "cambio" || e.tipo === "version") c.cambios++; // todo lo publicado es un cambio; así no depende de que se lea GitHub
    if (e.tipo === "encargo") { if (e.cierre) c.encargosCerrados++; else c.encargosAbiertos++; if (!e.cierre && /resuelto/i.test(e.titulo)) c.encargosCerrados++; }
    if (e.tipo === "eleccion") c.decisiones++;
    if (e.tipo === "mision") c.misiones++;
    if (e.tipo === "idea") c.ideas++;
  }
  const hoy = fecha === hoyMadrid(ahora);
  return { horas, contadores: c, primera: entradas.length ? entradas[0].hora : "", ultima: entradas.length ? entradas[entradas.length - 1].hora : "", hoy, horaActual: hoy ? horaDeTs(ahora) : "" };
}

/** Número de entradas por día de un mes (versiones, cambios y encargos con hora): para marcar el Calendario. */
export function actividadDelMes(releases, cambiosDoc, mes, encargos = [], bitacora = []) {
  const unidas = unirEntradas([...entradasPublicaciones(releases, mes), ...entradasCambios(cambiosDoc, mes), ...entradasEncargos(encargos, mes), ...entradasBitacora(bitacora, mes)]);
  const m = {};
  for (const e of unidas) { const f = fechaDeTs(e.ts); m[f] = (m[f] || 0) + 1; }
  return m;
}

/* ---------- Silicio / Carbono (Carlos pt1594u, 13-dic-2026) ----------
 * Carbono = una persona (hoy Carlos) hizo la acción en persona. Silicio = la hizo un agente, bot o consejero.
 * Reglas fijas:
 *  - Una mejora elegida en el Calendario es de Carlos: Carbono.
 *  - Un encargo es Carbono si lo escribió Carlos en persona: quien lo pidió es «Carlos» a secas, o es un mensaje suyo
 *    por el chat de admira.live. Si lo pidió un agente, aunque sea «por orden de Carlos», es Silicio.
 *  - Versiones y cambios: si el autor es «Carlos Silva (Grok Bot)» (o cualquier nombre con bot/grok), lo hizo el asistente:
 *    Silicio, con la etiqueta «Grok Bot por Carlos». Si el autor es «Carlos Silva» a secas, Carbono. Cualquier otro autor
 *    (consejeros, bots, PortAventuraNeXT, DisneyGrokBot…) es Silicio.
 */
const esCarlosSolo = (q) => /^carlos(\s+silva(\s+santin)?)?$/i.test(String(q || "").trim());
const esBot = (q) => /\b(bot|grok|grokbot)\b/i.test(String(q || "")) || /grok\s*bot/i.test(String(q || ""));
export function clasificar(e) {
  const q = String((e && e.quien) || "").trim();
  if (!e) return { clase: "silicio" };
  if (e.tipo === "eleccion") return { clase: "carbono" };
  if (e.tipo === "encargo") {
    const de = String((e.extra && e.extra.de) || e.de || "").replace(/^status-web\s*·\s*/i, "").trim();
    if (esCarlosSolo(de) || /chat\//i.test(de)) return { clase: "carbono" };
    return { clase: "silicio" };
  }
  if (esBot(q)) return { clase: "silicio", etiqueta: /carlos/i.test(q) ? "Grok Bot por Carlos" : "" };
  if (esCarlosSolo(q)) return { clase: "carbono" };
  return { clase: "silicio" };
}

/* ---------- Proyectos trabajados (Carlos pt1595u, 13-dic-2026) ----------
 * Reglas fijas, sin IA. Una entrada puede tener varios proyectos; si no se reconoce ninguno, «Otros».
 *  1. Título: prefijos y palabras clave con nombres que reconoce Carlos (Calendario, Admirito, Mac 1984, ICQGram, Stock…).
 *     Si el título nombra algún proyecto, manda el título.
 *  2. Si el título no dice nada: el nombre de la rama y los ficheros tocados (guardados en calendario-cambios.json).
 *  3. Encargos: el proyecto que nombra el encargo; si no, el consejero que lo tiene (Walt → PortAventuraNeXT).
 */
export const PROYECTOS = [
  ["Calendario", /calendario/i],
  ["Admirito", /admirito|asistente de admira|hola admira/i],
  ["Mac 1984", /mac ?1984|mac pequeño|mac-idea|ideas? del consejo/i],
  ["ICQGram", /icq ?gram|\bicq\b/i],
  ["Stock", /\bstock\b|importador/i],
  ["PortAventuraNeXT", /portaventura|port aventura/i],
  ["admira.tv", /admira\.tv/i],
  ["admira.studio", /admira\.studio/i],
  ["admira.store", /admira\.store|\bxtore\b/i],
  ["admira.app", /admira\.app/i],
  ["admira.biz", /admira\.biz/i],
  ["admira.live", /admira\.live/i],
  ["Winamp", /winamp|admiramp/i],
  ["Alsea", /\balsea\b/i],
  ["Napster", /napster/i],
  ["Netscape", /netscape|navegador/i],
  ["Win95", /win ?95|windows ?95|xpaceos|vuelta al 95/i],
];
const FICHEROS = [
  ["Calendario", /calendario/i],
  ["Admirito", /admirito|asistente|hola-intent|win95-demos/i],
  ["Mac 1984", /mac-idea|win95-idea/i],
  ["Stock", /pedido|stock/i],
  ["ICQGram", /icq/i],
  ["PortAventuraNeXT", /portaventura|walt/i],
  ["admira.tv", /admiratv|admira-tv/i],
  ["Winamp", /winamp/i],
  ["Napster", /napster/i],
  ["Netscape", /netscape|navegador/i],
];
const CONSEJERO_PROYECTO = { walt: "PortAventuraNeXT" };
const buscar = (texto, tabla) => { const t = String(texto || ""); return tabla.filter(([, re]) => re.test(t)).map(([n]) => n); };
export function proyectosDe(e) {
  if (!e) return ["Otros"];
  const tit = String(e.titulo || "");
  // Si el título tiene prefijo («XpaceOS: …», «Mac 1984 · …»), mandan los proyectos del prefijo;
  // del resto solo se suman los que no son una simple referencia de lugar («entre … e ICQGram»).
  const pre = tit.match(/^(.{2,40}?)\s*(?::|·)\s+\S/);
  let p;
  if (pre && buscar(pre[1], PROYECTOS).length) {
    p = buscar(pre[1], PROYECTOS);
    const resto = tit.slice(pre[0].length - 1).replace(/\b(?:entre|junto a|al lado de|cerca de)\b[^,.;()]*/gi, " ");
    for (const x of buscar(resto, PROYECTOS)) if (!p.includes(x)) p.push(x);
  } else p = buscar(tit.replace(/\b(?:entre|junto a|al lado de|cerca de)\b[^,.;()]*/gi, " "), PROYECTOS);
  // «Win95 Calendario» o «XpaceOS: … Calendario» es el Calendario; Win95 solo si no hay otro proyecto más concreto.
  if (p.length > 1 && p.includes("Win95") && !(pre && /^\s*(?:xpaceos|win ?95|windows ?95)\b/i.test(pre[1]))) p = p.filter((x) => x !== "Win95");
  if (e.tipo === "encargo" || e.tipo === "mision") {
    if (!p.length) { const c = CONSEJERO_PROYECTO[norm(e.quien)]; if (c) p = [c]; }
    return p.length ? p : ["Otros"];
  }
  if (!p.length) {
    p = buscar(String(e.rama || "").replace(/^[^/]*\//, ""), PROYECTOS);
    if (p.length > 1 && p.includes("Win95")) p = p.filter((x) => x !== "Win95");
  }
  if (!p.length && Array.isArray(e.ficheros)) {
    const cuenta = new Map();
    for (const f of e.ficheros) for (const n of buscar(f, FICHEROS)) cuenta.set(n, (cuenta.get(n) || 0) + 1);
    if (cuenta.size) { const max = Math.max(...cuenta.values()); p = [...cuenta].filter(([, n]) => n === max || n >= 2).map(([n]) => n); }
    if (!p.length && e.ficheros.some((f) => /^windows95\//.test(f))) p = ["Win95"];
  }
  return p.length ? p : ["Otros"];
}
export function contarProyectos(entradas) {
  const c = new Map();
  for (const e of entradas || []) for (const p of (e.proyectos && e.proyectos.length ? e.proyectos : ["Otros"])) c.set(p, (c.get(p) || 0) + 1);
  return [...c].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([nombre, n]) => ({ nombre, n }));
}

/* ---------- Ideas del Consejo (Carlos, 30-dic-2026) ----------
 * Cada mañana a las 08:00 aparecen las ideas de la tanda de ese día (campo «dia» de cada idea; semilla + KV ideas-consejeros:v1).
 * Automático: en cuanto la rutina nocturna registra una idea con su «dia», sale sola en el calendario de ese día.
 */
export const HORA_IDEAS = "08:00";
const MESES_IDEA = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
export function fechaCortaIdea(dia) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(dia || ""))) return "";
  const [y, m, d] = String(dia).split("-");
  return Number(d) + "-" + MESES_IDEA[Number(m) - 1] + "-" + y;
}
/** Instante (ms) de las 08:00 de Madrid de un día AAAA-MM-DD. */
export function tsOchoMadrid(dia) {
  const base = Date.parse(dia + "T08:00:00Z");
  if (!Number.isFinite(base)) return NaN;
  for (const off of [1, 2]) {
    const t = base - off * 3600000;
    if (horaDeTs(t) === "08:00" && fechaDeTs(t) === dia) return t;
  }
  return base - 3600000;
}
export function entradasIdeas(ideas, filtro, ahora = Date.now()) {
  const vistas = new Set();
  const out = [];
  for (const i of ideas || []) {
    const dia = String((i && i.dia) || "");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dia) || !coincide(tsOchoMadrid(dia), filtro)) continue;
    const pieza = Number(i.pieza);
    if (!pieza || vistas.has(pieza)) continue;
    vistas.add(pieza);
    const ts = tsOchoMadrid(dia);
    if (ts > ahora) continue; // antes de las 08:00 todavía no se presentan
    const pdf = typeof i.pdf === "string" && i.pdf.startsWith("/windows95/presentaciones/ideaia/") && /\.pdf$/i.test(i.pdf) && !i.pdf.includes("..") ? i.pdf : "/api/consejo/ideas-consejeros?pdf=" + pieza;
    out.push({
      ts, hora: HORA_IDEAS, tipo: "idea", clase: "silicio",
      titulo: limpiarDiario("Mac 1984 · Idea #" + pieza + " · " + (i.consejero || "") + " · " + (i.titulo || "") + (i.edicion ? " · editada" : "")),
      quien: limpiarDiario(i.consejero || ""), ref: "#" + pieza, url: "", detalle: limpiarDiario("Ideas del día " + fechaCortaIdea(dia) + (i.lema ? " · " + i.lema : "")),
      pieza, dia,
      enlaces: [
        { texto: "PDF", url: pdf },
        ...(i.stockId && /^[A-Za-z0-9_-]{4,60}$/.test(i.stockId) ? [{ texto: "Stock", url: "https://www.admira.studio/stock.html?highlight=" + i.stockId }] : []),
        { texto: "Ideas del Consejo", url: "/windows95/?abrir=ideas" },
      ],
      proyectos: ["Mac 1984"],
    });
  }
  return out.sort((a, b) => a.pieza - b.pieza);
}
