/**
 * Equipo de cada idea del Mac 1984 (Carlos, 13-dic-2026 08:14): «quién es el consejero responsable y qué dos le ayudan;
 * a la izquierda del ordenador la imagen del responsable (si no hay asignación directa desde el tag, #ideaJobs o #ideaWoz,
 * la asignas tú según la cantidad de ideas que tiene cada consejero, empezando todos desde 0) y a la derecha la misión
 * que cree el consejero que hay que llevar a cabo para mejorar esa idea».
 *
 * Lógica PURA (sin red ni DOM). Reutiliza lo que ya existe, sin duplicarlo:
 *   · consejeros, alias de etiqueta (#ideaSteve, #ideaWoz…) y plan Dream·Plan·Do·Review → win95-idea-tag-lib.mjs (PR #831/#833);
 *   · lado racional/creativo de cada silla → consejo-sillas-lib.mjs (Ratti, Shotwell, Cook y Porat ya no están; sillas vacías fuera).
 * Regla del responsable, por orden:
 *   1. etiqueta puesta a mano #idea+consejero (disparoPieza) → «etiqueta»;
 *   2. plan ya hecho por «Ideas del Consejo» para esa pieza (no «de serie») → su responsable → «plan»;
 *   3. si no, el consejero con MENOS ideas a su cargo (todos empiezan en 0); empate → orden fijo de CONSEJEROS → «carga».
 * Ayudantes: uno del lado contrario (creativo ↔ racional) y otro del mismo lado, cada uno el que MENOS ayudas lleva
 * (empate → orden fijo). La asignación se guarda y no se recalcula: solo las ideas nuevas reciben equipo, de la más
 * antigua a la más nueva para que el reparto no dependa del orden en que llegan.
 * Misión: el enfoque del responsable y su primer paso salen del plan de reglas de win95-idea-tag-lib (coste cero, sin IA
 * de pago, sin efectos externos: no encarga nada a DeepAgents ni avisa por Telegram). Solo texto.
 */
import { CONSEJEROS, elaborarPlan, disparoPieza } from "./win95-idea-tag-lib.mjs";
import { fichaDe } from "./consejo-sillas-lib.mjs";

export const KV_KEY = "win95:idea-equipo:v1";
export const MAX_IDS = 300;
export const MAX_EQUIPOS = 1500;
export const ID_RE = /^[A-Za-z0-9_-]{4,80}$/;
export const RETRATOS = "/assets/idea-responsables/";
/** Retratos recortados del arte de la mesa (assets/consejo-vacio). Howard Schultz aún no tiene arte: se pintan sus iniciales. */
export const CON_RETRATO = Object.freeze(["jobs", "wozniak", "buffett", "disney", "rams", "lucas", "musk", "huang", "murati", "lasseter", "ive", "reynolds"]);

export const ORDEN = Object.freeze(CONSEJEROS.map((c) => c.id));
const POR_ID = new Map(CONSEJEROS.map((c) => [c.id, c]));
export function ladoDe(id) { const c = POR_ID.get(id); const f = c ? fichaDe(c.persona) : null; return (f && f.lado) || "racional"; }
export function iniciales(persona) { return String(persona || "").split(/\s+/).filter(Boolean).map((w) => w[0]).join("").slice(0, 2).toUpperCase(); }
export function ficha(id) {
  const c = POR_ID.get(id); if (!c) return null;
  return { id: c.id, persona: c.persona, cargo: c.cargo, especialidad: c.especialidad, lado: ladoDe(c.id),
    retrato: CON_RETRATO.includes(c.id) ? RETRATOS + c.id + ".png" : "", iniciales: iniciales(c.persona) };
}

export function estadoVacio() { return { v: 1, equipos: {}, orden: [], actualizado: 0 }; }
export function normalizarEstado(raw) {
  let d = raw;
  if (typeof raw === "string") { try { d = JSON.parse(raw); } catch { d = null; } }
  const out = estadoVacio();
  if (!d || typeof d !== "object") return out;
  const eq = d.equipos && typeof d.equipos === "object" ? d.equipos : {};
  for (const [k, e] of Object.entries(eq)) {
    if (!ID_RE.test(k) || !e || typeof e !== "object" || !POR_ID.has(e.dueno)) continue;
    const ay = (Array.isArray(e.ayudantes) ? e.ayudantes : []).filter((x) => POR_ID.has(x) && x !== e.dueno).slice(0, 2);
    out.equipos[k] = { dueno: e.dueno, ayudantes: ay, via: ["etiqueta", "plan", "carga"].includes(e.via) ? e.via : "carga",
      mision: String(e.mision || "").slice(0, 900), creado: Number(e.creado) || 0 };
  }
  out.orden = (Array.isArray(d.orden) ? d.orden : []).map(String).filter((k) => out.equipos[k]);
  for (const k of Object.keys(out.equipos)) if (!out.orden.includes(k)) out.orden.push(k);
  out.actualizado = Number(d.actualizado) || 0;
  return out;
}

/** Ideas a cargo y ayudas de cada consejero (todos desde 0). */
export function carga(estado) {
  const dueno = Object.fromEntries(ORDEN.map((id) => [id, 0]));
  const ayuda = Object.fromEntries(ORDEN.map((id) => [id, 0]));
  for (const e of Object.values((estado && estado.equipos) || {})) {
    if (dueno[e.dueno] != null) dueno[e.dueno]++;
    for (const a of e.ayudantes || []) if (ayuda[a] != null) ayuda[a]++;
  }
  return { dueno, ayuda };
}
const menor = (ids, cuenta) => ids.slice().sort((a, b) => (cuenta[a] - cuenta[b]) || (ORDEN.indexOf(a) - ORDEN.indexOf(b)))[0] || null;

/** Responsable de una pieza nueva → { dueno, via }. */
export function elegirDueno(item, plan, cuentaDueno) {
  const d = item ? disparoPieza(item) : { consejero: null };
  if (d.consejero && POR_ID.has(d.consejero)) return { dueno: d.consejero, via: "etiqueta" };
  if (plan && plan.estado === "listo" && !plan.deSerie && plan.dueno && POR_ID.has(plan.dueno.id)) return { dueno: plan.dueno.id, via: "plan" };
  return { dueno: menor(ORDEN, cuentaDueno), via: "carga" };
}
/** Dos ayudantes: uno del otro lado (creativo ↔ racional) y otro del mismo, los que menos ayudas llevan. */
export function elegirAyudantes(dueno, cuentaAyuda) {
  const lado = ladoDe(dueno);
  const otro = menor(ORDEN.filter((id) => id !== dueno && ladoDe(id) !== lado), cuentaAyuda);
  const mismo = menor(ORDEN.filter((id) => id !== dueno && id !== otro && ladoDe(id) === lado), cuentaAyuda);
  return [otro, mismo].filter(Boolean);
}

/** Misión (2-3 frases, voz del responsable) desde el plan de reglas: su enfoque y su primer paso. Sin cifras nuevas: solo el texto del plan.
 *  Los ayudantes no se repiten aquí: el Mac ya los enseña con su retrato a la izquierda. */
export function misionDe(plan, dueno, ayudantes) {
  const ap = plan && Array.isArray(plan.aportes) ? plan.aportes.find((a) => a.id === dueno) : null;
  const partes = [];
  if (ap && ap.enfoque) partes.push(ap.enfoque);
  if (plan && plan.hacer && plan.hacer.primerPaso && plan.dueno && plan.dueno.id === dueno) partes.push("Primer paso: " + plan.hacer.primerPaso.replace(/^./, (c) => c.toLowerCase()));
  return partes.join(" ").replace(/\s+/g, " ").trim().slice(0, 900);
}

/**
 * Da equipo a las piezas que aún no lo tienen. ids: en el orden de la playlist (la más nueva primero); se reparte
 * desde la más antigua. items: Map stockId → pieza del índice del Stock (si falta, se usa { id, title }).
 * planes: planes de «Ideas del Consejo» (win95:ideas-tag:v1). → { estado, nuevos:[ids] }
 */
export function asignar(estadoIn, ids, { items = new Map(), titulos = {}, planes = {}, ahora = 0, indiceOk = false } = {}) {
  const st = normalizarEstado(JSON.parse(JSON.stringify(estadoIn || estadoVacio())));
  const lista = [...new Set((Array.isArray(ids) ? ids : []).map(String).filter((k) => ID_RE.test(k)))].slice(0, MAX_IDS);
  const nuevos = [];
  const { dueno: cd, ayuda: ca } = carga(st);
  for (const id of lista.slice().reverse()) {
    if (st.equipos[id]) continue;
    const item = items.get(id) || null;
    const plan = planes[id] || null;
    const { dueno, via } = elegirDueno(item, plan, cd);
    const ayudantes = elegirAyudantes(dueno, ca);
    const base = item || { id, title: String(titulos[id] || "").slice(0, 200), tags: [] };
    const fuente = plan && via === "plan" && Array.isArray(plan.aportes) ? plan : elaborarPlan(base, { ahora, forzado: dueno });
    const mision = misionDe(fuente, dueno, ayudantes);
    st.equipos[id] = { dueno, ayudantes, via, mision: item || indiceOk || via === "plan" ? mision : "", creado: ahora };
    st.orden.push(id);
    cd[dueno]++; for (const a of ayudantes) ca[a]++;
    nuevos.push(id);
  }
  while (st.orden.length > MAX_EQUIPOS) delete st.equipos[st.orden.shift()];
  if (nuevos.length) st.actualizado = ahora;
  return { estado: st, nuevos };
}

/** Misión pendiente (pieza que no estaba en el índice al asignarla): se completa en cuanto aparece. → ids completados */
export function completarMisiones(estado, ids, { items = new Map(), ahora = 0 } = {}) {
  const hechos = [];
  for (const id of ids || []) {
    const e = estado.equipos[id]; const item = items.get(id);
    if (!e || e.mision || !item) continue;
    e.mision = misionDe(elaborarPlan(item, { ahora, forzado: e.dueno }), e.dueno, e.ayudantes);
    hechos.push(id);
  }
  return hechos;
}

const MOTIVO = { etiqueta: "lo pediste con la etiqueta #idea", plan: "ya era el responsable en Ideas del Consejo", carga: "era el consejero con menos ideas a su cargo" };
/** Vista pública de un equipo (para el Mac). */
export function vistaEquipo(id, e) {
  if (!e) return null;
  const d = ficha(e.dueno);
  return { stockId: id, dueno: d, ayudantes: e.ayudantes.map(ficha).filter(Boolean), via: e.via,
    motivo: e.via === "etiqueta" ? MOTIVO.etiqueta + (POR_ID.get(e.dueno).alias[0]) : MOTIVO[e.via], mision: e.mision || "" };
}
