/**
 * /api/win95/idea-equipo — Equipo y misión de cada idea del Mac 1984 (Carlos, 13-dic-2026 08:14).
 *   GET ?ids=a,b,c (en el orden de la playlist #idea, la más nueva primero; hasta 300) [&generar=a,b]
 *     → { ok, equipos:{ stockId:{ dueno, ayudantes:[2], via, motivo, mision, motor, pendiente, reintentable } }, carga, grok:{ ... }, persistencia }
 * Lógica pura en win95-idea-equipo-lib.mjs. Reutiliza los planes de «Ideas del Consejo» (win95:ideas-tag:v1, solo lectura)
 * y el índice del Stock que ya lee /api/win95/ideas-tag. La asignación se guarda en KV (win95:idea-equipo:v1) y no se
 * recalcula: solo las ideas nuevas reciben equipo.
 *
 * Grok (Carlos, 13-dic-2026 08:29: «activa Grok para que el responsable escriba la misión»). SOLO aquí; IA_ACTIVA y el resto de
 * «Ideas del Consejo» (PR #831/#833) siguen igual. Backend: el motor de consejeros del sitio (consejo-ask-lib.mjs → preguntarConsejero,
 * modelo grok-4.6, secret XAI_API_KEY de Pages), en la voz del consejero responsable. Controles de gasto:
 *   · una sola vez por idea: la misión de Grok queda en KV (motor «grok») y no se regenera nunca salvo que se borre a mano;
 *   · bajo demanda: solo las ideas de ?generar= (la visible y la siguiente; máximo MAX_GENERAR por petición), nunca la lista entera;
 *   · tope diario LIMITE_DIARIO generaciones (KV win95:idea-equipo:dia:<día de Madrid>; cuentan también los intentos fallidos);
 *   · cerrojo por idea en KV (win95:idea-equipo:lock:<id>, CERROJO_MS) para no generar dos veces a la vez.
 * Si Grok falla, no hay clave o se acaba el tope, vale la plantilla de reglas (motor «reglas») y se reintenta pasados 10 minutos
 * (hasta MAX_INTENTOS). Sin efectos externos: no encarga nada a DeepAgents, no avisa por Telegram; solo guarda texto.
 * Misma puerta que /api/win95/emision: cookie de la puerta o sesión de Google; 401 si no hay sesión.
 */
import { verificar, leerCookie } from "../../_puerta.js";
import { emailGoogle } from "../../../chat-hilo-lib.mjs";
import { KV_KEY, MAX_IDS, ID_RE, MODELO_GROK, LIMITE_DIARIO, CERROJO_MS, MAX_GENERAR, normalizarEstado, asignar, completarMisiones, vistaEquipo, carga, necesitaGrok, encargoMision, validarMision, aplicarGrok, fraseDePlan, necesitaFrase, encargoFrase, validarFrase, aplicarFrase } from "../../../win95-idea-equipo-lib.mjs";
import { KV_KEY as PLANES_KEY, normalizarEstado as normalizarPlanes } from "../../../win95-idea-tag-lib.mjs";
import { preguntarConsejero, secretoDe, MODELOS } from "../../../consejo-ask-lib.mjs";
import { leerIndice } from "./ideas-tag.js";
import { KV_KEY as TAGS_KEY, normalizarEstado as normalizarTags, extrasDe, conExtras } from "../../../win95-idea-tags-lib.mjs";

const CABECERAS = { "content-type": "application/json; charset=utf-8", "cache-control": "private, no-store", "x-content-type-options": "nosniff", "x-robots-tag": "noindex, nofollow" };
const json = (d, status = 200) => new Response(JSON.stringify(d), { status, headers: CABECERAS });
const kvDe = (env) => (env && (env.CHAT_KV || env.RECORTE_KV || env.CONSUMOS_KV)) || null;
export const PREFIJO_DIA = "win95:idea-equipo:dia:";
export const PREFIJO_LOCK = "win95:idea-equipo:lock:";
let memoria = null;
const memDia = new Map(), memLock = new Map();

export const diaMadrid = (ms) => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(ms));

async function autorizado(request, env) {
  const d = await verificar(env && env.PUERTA_FIRMA, leerCookie(request));
  if (d) return true;
  return !!(await emailGoogle(request, env));
}

/** ¿Hay clave de Grok en este Worker? (solo mira si existe; nunca la lee hacia fuera) */
export const hayGrok = (env) => !!secretoDe(env, MODELOS[MODELO_GROK]);

async function usadasHoy(store, dia) {
  if (!store) return memDia.get(dia) || 0;
  return Number(await store.get(PREFIJO_DIA + dia).catch(() => 0)) || 0;
}
async function sumarHoy(store, dia, n) {
  if (!store) { memDia.set(dia, (memDia.get(dia) || 0) + n); return; }
  await store.put(PREFIJO_DIA + dia, String((await usadasHoy(store, dia)) + n), { expirationTtl: 3 * 86400 }).catch(() => {});
}
/** Cerrojo por idea. KV no es atómico: es un cerrojo de buena fe (lectura + escritura) que basta para no duplicar peticiones normales. */
async function tomarCerrojo(store, id, ahora) {
  if (!store) { const t = memLock.get(id) || 0; if (ahora - t < CERROJO_MS) return false; memLock.set(id, ahora); return true; }
  const t = Number(await store.get(PREFIJO_LOCK + id).catch(() => 0)) || 0;
  if (t && ahora - t < CERROJO_MS) return false;
  await store.put(PREFIJO_LOCK + id, String(ahora), { expirationTtl: 120 }).catch(() => {});
  return true;
}
const MARCA_FRASE = /(?:^|\n)\s*FRASE\s*:\s*/i;
/** Llama a Grok y devuelve el texto crudo (o el fallo) para poder separar misión y frase. */
async function generarConGrokCrudo(env, enc, generarImpl) {
  try {
    const out = generarImpl
      ? await generarImpl(enc)
      : await preguntarConsejero(env, { rol: enc.rol, mensaje: enc.mensaje, generacion: enc.generacion, llm: MODELO_GROK, max_tokens: 520 });
    if (out && out.llm && out.llm !== MODELO_GROK) return { texto: "", fallo: { ok: false, motivo: "respondió otro modelo" } };
    return { texto: out && (out.content || out.texto) };
  } catch (e) { return { texto: "", fallo: { ok: false, motivo: String((e && e.message) || e).slice(0, 120) } }; }
}

/** Separa la respuesta combinada «misión … \nFRASE: …» → { mision, frase } (frase vacía si no vino). */
export function separarFrase(texto) {
  const t = String(texto == null ? "" : texto);
  const m = MARCA_FRASE.exec(t);
  if (!m) return { mision: t, frase: "" };
  return { mision: t.slice(0, m.index), frase: t.slice(m.index + m[0].length).split("\n")[0].trim() };
}
const PIDE_FRASE = "Además, en una línea aparte al final que empiece por «FRASE:», escribe UNA sola frase en español (8 a 30 palabras) que explique de qué trata esta idea o contenido, sin inventar cifras.";

async function generarFraseConGrok(env, enc, generarImpl) {
  try {
    const out = generarImpl
      ? await generarImpl(enc)
      : await preguntarConsejero(env, { rol: enc.rol, mensaje: enc.mensaje, llm: MODELO_GROK, max_tokens: 160 });
    if (out && out.llm && out.llm !== MODELO_GROK) return { ok: false, motivo: "respondió otro modelo" };
    return validarFrase(out && (out.content || out.texto), enc.fuente);
  } catch (e) { return { ok: false, motivo: String((e && e.message) || e).slice(0, 120) }; }
}

async function soltarCerrojo(store, id) {
  if (!store) { memLock.delete(id); return; }
  try { await store.delete(PREFIJO_LOCK + id); } catch (_) { /* caduca solo a los 120 s */ }
}

/** Pide a Grok la misión (por defecto con el motor de consejeros del sitio). Devuelve { ok, texto } o { ok:false, motivo }. */
async function generarConGrok(env, enc, generarImpl) {
  try {
    const out = generarImpl
      ? await generarImpl(enc)
      : await preguntarConsejero(env, { rol: enc.rol, mensaje: enc.mensaje, generacion: enc.generacion, llm: MODELO_GROK, max_tokens: 420 });
    if (out && out.llm && out.llm !== MODELO_GROK) return { ok: false, motivo: "respondió otro modelo" };
    return validarMision(out && (out.content || out.texto), enc.fuente);
  } catch (e) { return { ok: false, motivo: String((e && e.message) || e).slice(0, 120) }; }
}

export async function onRequestGet({ request, env, fetchImpl, fetch: fetchCtx, generarImpl, ahoraImpl }) {
  const f = fetchImpl || fetchCtx || fetch;
  if (!(await autorizado(request, env))) return json({ ok: false, error: "sin sesión" }, 401);
  const qp = new URL(request.url).searchParams;
  const ids = [...new Set(String(qp.get("ids") || "").split(",").map((s) => s.trim()).filter((s) => ID_RE.test(s)))].slice(0, MAX_IDS);
  if (!ids.length) return json({ ok: false, error: "ids" }, 400);
  const pedidas = [...new Set(String(qp.get("generar") || "").split(",").map((s) => s.trim()).filter((s) => ids.includes(s)))].slice(0, MAX_GENERAR);
  const pideFrases = qp.get("frases") === "1";   // la interfaz nueva pide también la frase de la idea; sin él, el comportamiento de antes
  const store = kvDe(env);
  const ahora = ahoraImpl ? ahoraImpl() : Date.now();
  const st = normalizarEstado(store ? await store.get(KV_KEY).catch(() => null) : memoria);
  const faltan = ids.filter((id) => !st.equipos[id] || (!st.equipos[id].mision && !st.equipos[id].reglas));
  const generables = pedidas.filter((id) => necesitaGrok(st.equipos[id], ahora) || !st.equipos[id]);
  let estado = st, cambios = 0, aviso = "";
  let items = null, indiceOk = false, planes = null;
  const cargarIndice = async () => {
    if (items) return;
    items = new Map();
    try {
      // Las etiquetas añadidas desde la pestaña «Tags» (KV de admira.live) se suman a las del Stock antes de repartir.
      const extras = normalizarTags(store ? await store.get(TAGS_KEY).catch(() => null) : null);
      items = new Map((await leerIndice(f)).filter((it) => it && it.id).map((it) => [String(it.id), conExtras(it, extrasDe(extras, String(it.id)))]));
      indiceOk = true;
    }
    catch (e) { aviso = "El Stock no contesta ahora; la misión de alguna idea llegará en el siguiente intento."; }
  };
  const cargarPlanes = async () => { if (!planes) planes = normalizarPlanes(store ? await store.get(PLANES_KEY).catch(() => null) : null).planes; };
  const guardar = async (e) => { e.actualizado = ahora; if (store) await store.put(KV_KEY, JSON.stringify(e)).catch(() => {}); else memoria = e; };
  if (faltan.length) {
    await cargarIndice(); await cargarPlanes();
    const r = asignar(st, ids, { items, planes, ahora, indiceOk });
    estado = r.estado;
    cambios = r.nuevos.length + completarMisiones(estado, ids, { items, ahora }).length;
    if (cambios) await guardar(estado);
  }

  // ── Grok: solo para la idea visible y la siguiente, una vez por idea, con tope diario y cerrojo ──
  const grok = { disponible: hayGrok(env), generadas: 0, fallidas: 0, usadasHoy: 0, limite: LIMITE_DIARIO };
  const dia = diaMadrid(ahora);
  grok.usadasHoy = grok.disponible ? await usadasHoy(store, dia) : 0;
  const aGenerar = grok.disponible ? pedidas.filter((id) => necesitaGrok(estado.equipos[id], ahora)) : [];
  if (aGenerar.length && grok.usadasHoy < LIMITE_DIARIO) {
    await cargarIndice(); await cargarPlanes();
    const tomadas = [];
    for (const id of aGenerar) {
      if (grok.usadasHoy + tomadas.length >= LIMITE_DIARIO) break;
      if (await tomarCerrojo(store, id, ahora)) tomadas.push(id);
    }
    if (tomadas.length) {
      // otra petición pudo terminar entre medias: se vuelve a leer y no se regenera lo que ya es de Grok
      const fresco = normalizarEstado(store ? await store.get(KV_KEY).catch(() => null) : memoria);
      const vigentes = tomadas.filter((id) => (fresco.equipos[id] ? necesitaGrok(fresco.equipos[id], ahora) : necesitaGrok(estado.equipos[id], ahora)));
      const sinPieza = vigentes.filter((id) => !items.get(id));   // no cuesta nada: se queda con la plantilla
      const hacer = vigentes.filter((id) => items.get(id));
      await sumarHoy(store, dia, hacer.length); grok.usadasHoy += hacer.length;
      const res = await Promise.all(hacer.map(async (id) => {
        const e = estado.equipos[id];
        const plan = planes && planes[id] && !planes[id].deSerie ? planes[id] : null;
        const enc = encargoMision(items.get(id), plan, e.dueno, e.ayudantes);
        const conFrase = pideFrases && !fraseDePlan(plan) && necesitaFrase(e, ahora);
        if (conFrase) enc.mensaje += "\n\n" + PIDE_FRASE;
        const out = await generarConGrokCrudo(env, enc, generarImpl);
        const partes = separarFrase(out.texto);
        const r = out.fallo || validarMision(partes.mision, enc.fuente);
        return { id, r, frase: conFrase && partes.frase ? validarFrase(partes.frase, enc.fuente) : null };
      }));
      for (const id of sinPieza) res.push({ id, r: { ok: false, motivo: "la pieza no está en el índice del Stock" } });
      // se aplica sobre la última versión guardada para no pisar lo que otra petición haya escrito
      const base = normalizarEstado(store ? await store.get(KV_KEY).catch(() => null) : memoria);
      for (const k of Object.keys(estado.equipos)) if (!base.equipos[k]) { base.equipos[k] = estado.equipos[k]; base.orden.push(k); }
      for (const { id, r, frase } of res) {
        if (aplicarGrok(base.equipos[id], r, ahora)) { if (r.ok) grok.generadas++; else grok.fallidas++; }
        if (frase && base.equipos[id]) aplicarFrase(base.equipos[id], frase, ahora);
      }
      estado = base; cambios += res.length;
      await guardar(estado);
      await Promise.all(tomadas.map((id) => soltarCerrojo(store, id)));
    }
  }
  // ── Frase de la idea: plan de Ideas del Consejo (resumen) o, si no, Grok con los mismos límites (visible + siguiente, una vez por idea, tope diario, cerrojo) ──
  await cargarPlanes();
  const frases = {};
  for (const id of ids) { const fp = fraseDePlan(planes && planes[id]); if (fp) frases[id] = { frase: fp, via: "plan" }; }
  const quiereFrase = pideFrases && grok.disponible ? pedidas.filter((id) => !frases[id] && estado.equipos[id] && necesitaFrase(estado.equipos[id], ahora)) : [];
  grok.frases = 0;
  if (quiereFrase.length && (await usadasHoy(store, dia)) < LIMITE_DIARIO) {
    await cargarIndice();
    const tomadas = [];
    for (const id of quiereFrase) {
      if ((await usadasHoy(store, dia)) + tomadas.length >= LIMITE_DIARIO) break;
      if (await tomarCerrojo(store, "frase:" + id, ahora)) tomadas.push(id);
    }
    if (tomadas.length) {
      const fresco = normalizarEstado(store ? await store.get(KV_KEY).catch(() => null) : memoria);
      const hacer = tomadas.filter((id) => fresco.equipos[id] && necesitaFrase(fresco.equipos[id], ahora) && items.get(id));
      await sumarHoy(store, dia, hacer.length);
      const res = await Promise.all(hacer.map(async (id) => {
        const plan = planes && planes[id] && !planes[id].deSerie ? planes[id] : null;
        return { id, r: await generarFraseConGrok(env, encargoFrase(items.get(id), plan), generarImpl) };
      }));
      const base = normalizarEstado(store ? await store.get(KV_KEY).catch(() => null) : memoria);
      for (const { id, r } of res) if (aplicarFrase(base.equipos[id], r, ahora) && r.ok) grok.frases++;
      for (const k of Object.keys(estado.equipos)) if (!base.equipos[k]) { base.equipos[k] = estado.equipos[k]; base.orden.push(k); }
      estado = base;
      if (res.length) await guardar(estado);
      await Promise.all(tomadas.map((id) => soltarCerrojo(store, "frase:" + id)));
    }
  }
  grok.usadasHoy = grok.disponible ? await usadasHoy(store, dia) : 0;
  const grokOn = grok.disponible && grok.usadasHoy < LIMITE_DIARIO;
  const equipos = {};
  for (const id of ids) {
    const v = vistaEquipo(id, estado.equipos[id], { grokOn, ahora });
    if (!v) continue;
    const e = estado.equipos[id];
    if (frases[id]) { v.frase = frases[id].frase; v.fraseVia = "plan"; }
    else if (e && e.frase && e.fraseMotor === "grok") { v.frase = e.frase; v.fraseVia = "grok"; }
    else { v.frase = ""; v.fraseVia = ""; }
    equipos[id] = v;
  }
  return json({ ok: true, equipos, carga: carga(estado).dueno, nuevos: cambios, grok, persistencia: store ? "kv" : "memoria", aviso });
}

export function _olvidarMemoria() { memoria = null; memDia.clear(); memLock.clear(); }
