/**
 * «Trabajo en curso» del Diario por horas del Calendario de Win95 (Carlos t517u, 14-dic-2026).
 * El Diario solo leía cosas publicadas o cerradas (versiones, PR, encargos, mejoras, bitácora, misiones del parte).
 * Aquí se juntan, solo con datos reales, las señales de lo que cada consejero está haciendo AHORA:
 *   1. el «parte en curso» que declara el propio consejero (/api/win95/calendario/curso): quién, equipo, interfaz, tema, inicio;
 *   2. su latido de consejero (mcp.admira.live/consejeros/latido, lo que escribe consejero_latido con modo trabajando);
 *   3. una entrada de la bitácora con estado «en curso».
 * Si ninguna señal dice qué hace, sale «sin señal»: no se inventa ni el tema ni la hora de inicio.
 */
import { hoyMadrid } from "./win95-calendario-lib.mjs";
import { limpiarDiario, fechaDeTs, horaDeTs } from "./win95-calendario-diario-lib.mjs";

export const KEY_CURSO = "win95:calendario:curso:v1";
/** Consejeros del Consejo (los cinco que trabajan en AdmiraNeXT01–05 y el resto). Mira = Trinity. */
export const CONSEJEROS = Object.freeze([
  { id: "Jobs", nombre: "Jobs", alias: ["steve", "stevejobs"] },
  { id: "Jensen", nombre: "Jensen", alias: ["huang", "jensenhuang"] },
  { id: "Mira", nombre: "Mira (Trinity)", alias: ["trinity", "mira", "miratrinity", "trinityadmiranext03", "admiranext03"] },
  { id: "Jony", nombre: "Jony", alias: ["ive", "jonyive", "johnny"] },
  { id: "Lasseter", nombre: "Lasseter", alias: ["johnlasseter"] },
  { id: "Wozniak", nombre: "Wozniak", alias: ["stevewozniak", "woz"] },
  { id: "Lucas", nombre: "Lucas", alias: ["georgelucas"] },
  { id: "Disney", nombre: "Disney", alias: ["waltdisney"] },
  { id: "Musk", nombre: "Musk", alias: ["elon", "elonmusk"] },
  { id: "Murati", nombre: "Murati", alias: ["miramurati"] },
  { id: "Y", nombre: "Y", alias: [] },
]);
const PRINCIPALES = ["Jobs", "Jensen", "Mira", "Jony", "Lasseter"];
const clave = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/g, "");

/** Nombre canónico del consejero a partir de cómo se firme («Huang», «TrinityAdmiraNeXT03», «Ive»…). "" si no se reconoce. */
export function consejeroCanonico(nombre) {
  const k = clave(nombre);
  if (!k) return "";
  for (const c of CONSEJEROS) if (clave(c.id) === k || clave(c.nombre) === k || c.alias.includes(k)) return c.id;
  // Firmas con la máquina pegada: «TrinityAdmiraNeXT03», «Jobs-AdmiraNeXT01».
  for (const c of CONSEJEROS) for (const a of [clave(c.id), ...c.alias]) if (a.length >= 3 && k.startsWith(a)) return c.id;
  return "";
}
export const nombreConsejero = (id) => (CONSEJEROS.find((c) => c.id === id) || {}).nombre || id;

const txt = (v, n) => limpiarDiario(String(v == null ? "" : v)).replace(/\s+/g, " ").trim().slice(0, n);
const tsDe = (v) => { const n = Number(v); if (!Number.isFinite(n) || n <= 0) { const p = Date.parse(String(v || "")); return Number.isFinite(p) ? p : 0; } return n < 1e11 ? n * 1000 : n; };

/** Valida un «parte en curso». inicio es obligatorio al empezar. */
export function normalizarCurso(body, ahora = Date.now()) {
  if (!body || typeof body !== "object" || Array.isArray(body)) return { ok: false, error: "parte no válido" };
  const accion = String(body.accion || "empezar").trim().toLowerCase();
  if (!["empezar", "renovar", "terminar"].includes(accion)) return { ok: false, error: "acción no válida (empezar, renovar, terminar)" };
  const consejero = consejeroCanonico(body.consejero || body.quien || body.como);
  if (!consejero) return { ok: false, error: "consejero no reconocido (Jobs, Jensen, Mira/Trinity, Jony/Ive, Lasseter…)" };
  const out = { accion, consejero };
  if (accion === "terminar") { out.resultado = txt(body.resultado || body.resumen, 300); return { ok: true, parte: out }; }
  out.tema = txt(body.tema || body.mision, 160);
  out.maquina = txt(body.maquina || body.equipo, 40);
  out.interfaz = txt(body.interfaz, 40);
  out.proyecto = txt(body.proyecto, 60);
  const enc = Math.floor(Number(body.encargo));
  out.encargo = enc > 0 && enc < 1e7 ? enc : 0;
  let inicio = 0;
  if (body.inicio != null && body.inicio !== "") {
    if (/^\d{1,2}:\d{2}$/.test(String(body.inicio))) {
      const [hh, mm] = String(body.inicio).split(":").map(Number);
      const hoy = hoyMadrid(ahora);
      // Hora de Madrid de hoy.
      inicio = medianocheMadrid(hoy) + (hh * 60 + mm) * 60000;
    } else inicio = tsDe(body.inicio);
  }
  if (accion === "empezar") {
    if (!out.tema) return { ok: false, error: "falta el tema" };
    if (!inicio) return { ok: false, error: "falta la hora de inicio de la misión (inicio: ISO, epoch o HH:MM)" };
  }
  if (inicio && (inicio < ahora - 3 * 86400000 || inicio > ahora + 5 * 60000)) return { ok: false, error: "hora de inicio no válida" };
  out.inicio = inicio;
  const min = Math.floor(Number(body.minutos));
  out.minutos = min >= 5 && min <= 720 ? min : 90;
  return { ok: true, parte: out };
}
/** Minutos que Madrid va por delante de UTC ese día (60 o 120). */
function desfaseMin(fecha) {
  const t = Date.parse(fecha + "T12:00:00Z");
  const [hh, mm] = horaDeTs(t).split(":").map(Number);
  return hh * 60 + mm - 12 * 60;
}
const medianocheMadrid = (fecha) => Date.parse(fecha + "T00:00:00Z") - desfaseMin(fecha) * 60000;

/** Aplica un parte al almacén { [consejero]: registro }. Devuelve el registro resultante. */
export function aplicarCurso(almacen, parte, ahora = Date.now()) {
  const a = almacen && typeof almacen === "object" ? { ...almacen } : {};
  const prev = a[parte.consejero] && typeof a[parte.consejero] === "object" ? a[parte.consejero] : null;
  if (parte.accion === "terminar") {
    if (!prev || prev.estado !== "en curso") return { almacen: a, registro: prev, error: "ese consejero no tiene un parte en curso" };
    const r = { ...prev, estado: "terminado", fin: ahora, resultado: parte.resultado || "" };
    a[parte.consejero] = r;
    return { almacen: a, registro: r, anterior: prev };
  }
  if (parte.accion === "renovar") {
    if (!prev || prev.estado !== "en curso") return { almacen: a, registro: prev, error: "ese consejero no tiene un parte en curso: usa empezar" };
    const r = { ...prev, actualizado: ahora, vence: ahora + (parte.minutos || 90) * 60000 };
    if (parte.tema) r.tema = parte.tema;
    if (parte.maquina) r.maquina = parte.maquina;
    if (parte.interfaz) r.interfaz = parte.interfaz;
    a[parte.consejero] = r;
    return { almacen: a, registro: r, anterior: prev };
  }
  const mismo = prev && prev.estado === "en curso" && prev.tema === parte.tema;
  const r = {
    consejero: parte.consejero, tema: parte.tema, maquina: parte.maquina || (mismo ? prev.maquina : ""), interfaz: parte.interfaz || (mismo ? prev.interfaz : ""),
    proyecto: parte.proyecto || (mismo ? prev.proyecto : ""), encargo: parte.encargo || (mismo ? prev.encargo : 0),
    inicio: mismo && !parte.inicio ? prev.inicio : parte.inicio, estado: "en curso", declarado: mismo ? prev.declarado : ahora,
    actualizado: ahora, vence: ahora + parte.minutos * 60000,
  };
  a[parte.consejero] = r;
  return { almacen: a, registro: r, anterior: prev, nuevo: !mismo };
}

export const idBitacoraCurso = (r) => "curso:" + r.consejero + ":" + r.inicio;

/** Entrada de bitácora que deja el parte en curso (al empezar «en curso», al terminar «hecho»). */
export function bitacoraDeCurso(r, estado) {
  return {
    id: idBitacoraCurso(r), ts: r.inicio, tipo: "mision", autor: nombreConsejero(r.consejero), maquina: [r.maquina, r.interfaz].filter(Boolean).join(" · "),
    titulo: r.tema, resumen: estado === "hecho" ? (r.resultado || "Terminado" + (r.fin ? " a las " + horaDeTs(r.fin) : "")) : "Parte en curso declarado por " + nombreConsejero(r.consejero),
    estado, ref: r.encargo ? "#" + r.encargo : "",
  };
}

/**
 * Estado en vivo de cada consejero hoy.
 * partes: almacén de partes en curso; latido: JSON de consejeros/latido; bitacora: entradas de bitácora del día.
 */
export function cursoDeConsejeros({ partes = {}, latido = null, bitacora = [], fecha, ahora = Date.now() } = {}) {
  const hoy = hoyMadrid(ahora);
  const esHoy = !fecha || fecha === hoy;
  const lat = latido && latido.consejeros && typeof latido.consejeros === "object" ? latido.consejeros : {};
  const latPor = {};
  for (const [k, v] of Object.entries(lat)) { const c = consejeroCanonico(k); if (c && v) latPor[c] = v; }
  const ids = new Set(PRINCIPALES);
  const filas = [];
  const enCurso = [], terminados = [];
  const nombres = new Set([...ids, ...Object.keys(partes || {}), ...Object.keys(latPor)]);
  const bitCurso = (Array.isArray(bitacora) ? bitacora : []).filter((b) => b && b.estado === "en curso" && consejeroCanonico(b.autor));
  for (const b of bitCurso) nombres.add(consejeroCanonico(b.autor));
  const orden = [...CONSEJEROS.map((c) => c.id)];
  for (const id of [...nombres].sort((a, b) => orden.indexOf(a) - orden.indexOf(b))) {
    const p = partes && partes[id];
    const l = latPor[id];
    const nombre = nombreConsejero(id);
    let fila = null;
    if (esHoy && p && p.estado === "en curso" && Number(p.vence) > ahora) {
      fila = { consejero: id, nombre, estado: "en curso", tema: p.tema, maquina: p.maquina || "", interfaz: p.interfaz || "", inicio: p.inicio, fuente: "parte en curso", actualizado: p.actualizado, encargo: p.encargo || 0 };
    } else if (esHoy && l && l.modo === "trabajando" && !l.caducado) {
      fila = { consejero: id, nombre, estado: "en curso", tema: txt(l.mision, 160) || (l.encargo ? "Encargo #" + l.encargo : ""), maquina: "", interfaz: "", inicio: tsDe(l.desde), fuente: "latido de consejero", actualizado: tsDe(l.at), encargo: Number(l.encargo) || 0, proyecto: txt(l.proyecto, 60) };
    } else {
      const b = bitCurso.find((x) => consejeroCanonico(x.autor) === id && !(p && idBitacoraCurso(p) === x.id));
      if (b) fila = { consejero: id, nombre, estado: "en curso", tema: txt(b.titulo, 160), maquina: txt(b.maquina, 40), interfaz: "", inicio: Number(b.ts), fuente: "bitácora", actualizado: Number(b.actualizado) || Number(b.ts), bitacoraId: String(b.id) };
    }
    if (fila) {
      fila.inicioHora = fila.inicio ? horaDeTs(fila.inicio) : "";
      fila.inicioFecha = fila.inicio ? fechaDeTs(fila.inicio) : "";
      enCurso.push(fila); filas.push(fila);
      continue;
    }
    if (!esHoy) continue;
    if (!ids.has(id) && !(p && p.estado === "terminado" && fechaDeTs(p.fin || 0) === hoy)) continue;
    // Sin señal: se dice qué fue lo último que declaró, sin presentarlo como trabajo actual.
    let ultima = "";
    if (p && p.estado === "en curso") ultima = "su parte en curso «" + p.tema + "» venció a las " + horaDeTs(p.vence) + " sin renovarse";
    else if (p && p.estado === "terminado") ultima = "terminó «" + p.tema + "» a las " + horaDeTs(p.fin);
    else if (l) {
      const cuando = tsDe(l.at);
      ultima = "último latido en reposo" + (cuando ? " (" + (fechaDeTs(cuando) === hoy ? "" : fechaDeTs(cuando).slice(8, 10) + "-" + fechaDeTs(cuando).slice(5, 7) + " ") + horaDeTs(cuando) + ")" : "") + (l.mision && fechaDeTs(cuando) === hoy ? ", misión declarada: «" + txt(l.mision, 120) + "»" : "");
    } else ultima = "no ha declarado ningún parte ni latido";
    filas.push({ consejero: id, nombre, estado: "sin señal", ultima });
    if (p && p.estado === "terminado" && fechaDeTs(p.fin || 0) === hoy && p.inicio) {
      terminados.push({ consejero: id, nombre, tema: p.tema, inicio: p.inicio, fin: p.fin });
    }
  }
  return { fecha: fecha || hoy, hoy: esHoy, filas, enCurso: enCurso.length, sinSenal: filas.filter((f) => f.estado === "sin señal").length };
}

/** Entradas del diario para el trabajo en curso (tipo «curso»), colocadas en la hora de inicio de la misión. */
export function entradasCurso(curso, fecha) {
  const out = [];
  for (const f of (curso && curso.filas) || []) {
    if (f.estado !== "en curso" || !f.inicio) continue;
    if (fechaDeTs(f.inicio) > fecha) continue;
    const mismoDia = fechaDeTs(f.inicio) === fecha;
    const donde = [f.maquina, f.interfaz].filter(Boolean).join(" · ");
    out.push({
      ts: mismoDia ? f.inicio : medianocheMadrid(fecha), hora: mismoDia ? horaDeTs(f.inicio) : "00:00", tipo: "curso",
      titulo: f.tema || "(sin tema declarado)", quien: f.nombre, ref: f.encargo ? "#" + f.encargo : "", url: "",
      detalle: "Empezó a las " + f.inicioHora + (mismoDia ? "" : " del " + f.inicioFecha) + " · fuente: " + f.fuente,
      estado: "en curso", curso: true, maquina: donde, bitacoraId: "curso:" + f.consejero,
    });
  }
  return out;
}
