/**
 * Servidor del contador de 1 hora de las sugerencias de misión de Win95 (Carlos t1220u, 29-11-2026).
 * Lo usan /api/win95/sugerencias (tanda actual + cuenta atrás), /api/win95/arquitecto (la elección cierra la tanda),
 * /api/win95/contador (estado y configuración, con login) y /api/win95/contador/tick (el cron, con su llave).
 * Lógica pura en win95-contador-lib.mjs. Nada de esto abre terminales ni toca equipos: solo crea encargos en el
 * buzón de la flota, igual que el «Nuevo mensaje». El cron respeta la asignación de Herramientas
 * (t1228u): no lanza a un ordenador o agente desactivado; si el destino por defecto está apagado y
 * el mismo DeepAgent está activo en otro ordenador, lo manda allí.
 * Temporizador horario (t1230u): la tanda vence en el minuto de cada DeepAgent (Trinity :00,
 * Neo :15, Oráculo :30, Morfeo :45, editables en Herramientas), no a la hora de haberse abierto.
 * Si el temporizador está apagado, no se lanza ninguna misión sola.
 */
import { BOT_INBOX } from "../chat-hilo-lib.mjs";
import { INBOX_PUBLICO } from "../consejo-comunicaciones-lib.mjs";
import { DESTINOS_ARQ, cuerpoBotInbox } from "../win95-arquitecto-lib.mjs";
import { rutaDePersona, temporizadorActivo, minutoDe, siguienteSlot } from "../win95-asignacion-lib.mjs";
import { leerAsignacion } from "./_win95-asignacion.js";
import { sugerenciasPara, SECCIONES, SECCIONES_DEFECTO, seccionPorId } from "../win95-sugerencias-lib.mjs";
import { KEY_FOCO } from "../consejo-foco-lib.mjs";
import { KEY_OBJETIVOS_ABC, normalizarDocumento } from "../consejo-objetivos-abc-lib.mjs";
import {
  KEY_CONFIG, keyDoc, normalizarConfig, normalizarDoc, vetadas, nuevaTanda, abierta, vencida, hayQueCrear,
  envioAuto, cerrarTanda, misionManualEnVentana, resumenTanda, avisoAutoDe, marcarCambioAuto, MAX_INTENTOS,
} from "../win95-contador-lib.mjs";

export const kvTandas = (env) => (env && (env.CHAT_KV || env.RECORTE_KV || env.CONSUMOS_KV)) || null;
const kvConsejo = (env) => (env && (env.CONSUMOS_KV || env.RECORTE_KV)) || null;
const llave = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "");

async function leerJSON(store, k) {
  if (!store) return null;
  try { const raw = await store.get(k); return raw ? JSON.parse(raw) : null; } catch (e) { return null; }
}
const ponerJSON = (store, k, v, ttl) => store.put(k, JSON.stringify(v), ttl ? { expirationTtl: ttl } : undefined);

export async function leerConfig(env) {
  return normalizarConfig(await leerJSON(kvTandas(env), KEY_CONFIG), SECCIONES.map((s) => s.id));
}
export async function guardarConfig(env, cambios) {
  const store = kvTandas(env);
  if (!store) throw new Error("sin almacén");
  const actual = await leerConfig(env);
  const nueva = normalizarConfig({ ...actual, ...cambios, secciones: { ...actual.secciones, ...((cambios && cambios.secciones) || {}) } }, SECCIONES.map((s) => s.id));
  await ponerJSON(store, KEY_CONFIG, nueva);
  return nueva;
}
/** Sección (proyecto) del DeepAgent: la configurada, o el reparto del día (t1219u). */
export function seccionDe(persona, config) {
  if (config && config.seccionesActivas === false) return null;
  const id = (config && config.secciones && config.secciones[persona]) || SECCIONES_DEFECTO[persona];
  return seccionPorId(id);
}

export async function bandejaDe(f, persona) {
  const d = await f(INBOX_PUBLICO + "?" + new URLSearchParams({ persona }), {
    headers: { accept: "application/json", "user-agent": "admira.live-win95-contador" }, signal: AbortSignal.timeout(8000),
  }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  if (!d) return null;
  return Array.isArray(d.items) ? d.items : (Array.isArray(d.encargos) ? d.encargos : []);
}

/** Sugerencias en vivo (sin tanda). */
export async function generarSugerencias({ env, f, destino, config, excluir = null, ronda = 0, encargos = undefined, ahora = Date.now() }) {
  const store = kvConsejo(env);
  const [items, focos, objetivosRaw] = await Promise.all([
    encargos !== undefined ? Promise.resolve(encargos) : bandejaDe(f, destino.persona),
    leerJSON(store, KEY_FOCO),
    leerJSON(store, KEY_OBJETIVOS_ABC),
  ]);
  const fk = focos && focos.focos ? Object.keys(focos.focos).find((k) => llave(k) === llave(destino.persona)) : null;
  const objetivos = objetivosRaw ? normalizarDocumento(objetivosRaw) : null;
  const r = sugerenciasPara(destino.id, {
    encargos: items || [], foco: fk ? focos.focos[fk] : null, objetivos, ahora,
    seccion: seccionDe(destino.persona, config), excluir, ronda,
  });
  const avisos = [];
  if (!items) avisos.push("La bandeja de encargos no ha respondido: sugerencias sin pendientes.");
  if (!objetivos) avisos.push("Sin roadmap del día.");
  return { ...r, aviso: avisos.join(" ") };
}

export async function leerDoc(env, persona) { return normalizarDoc(await leerJSON(kvTandas(env), keyDoc(persona))); }
export async function guardarDoc(env, persona, doc) { await ponerJSON(kvTandas(env), keyDoc(persona), doc, 14 * 86400); }

/** Tanda vigente del DeepAgent (la crea si no hay o la última ya se cerró, salvo pausa). */
export async function tandaActual({ env, f, destino, ahora = Date.now(), config = null, crear = true, encargos = undefined }) {
  const cfg = config || await leerConfig(env);
  let doc = await leerDoc(env, destino.persona);
  let creada = false;
  const asig = await leerAsignacion(env);
  const autoOn = temporizadorActivo(asig);
  if (crear && !cfg.pausa && autoOn && hayQueCrear(doc)) {
    const sug = await generarSugerencias({ env, f, destino, config: cfg, excluir: vetadas(doc, ahora), ronda: doc.ronda, encargos, ahora });
    if (sug && sug.ok && sug.sugerencias && sug.sugerencias.length) {
      const rondas = sug.sugerencias.filter((s) => String(s.id).startsWith("ronda-")).length;
      const minuto = minutoDe(asig, destino.persona);
      const vence = siguienteSlot(minuto, ahora);
      doc = { ...doc, actual: nuevaTanda(sug, ahora, { vence, minuto }), ronda: doc.ronda + (rondas ? 1 : 0), aviso: sug.aviso || "" };
      await guardarDoc(env, destino.persona, doc);
      creada = true;
    }
  }
  return { doc, tanda: doc.actual, creada, config: cfg };
}

/** POST al buzón de encargos (mismo contrato que el «Nuevo mensaje»). */
export async function crearEncargo({ f, llavePanel, destino, accion, autor, ahora, origen, imagenes, asunto }) {
  let r, d;
  try {
    r = await f(BOT_INBOX, {
      method: "POST", redirect: "manual", signal: AbortSignal.timeout(15000),
      headers: { "content-type": "application/json", accept: "application/json", authorization: "Bearer " + llavePanel },
      body: JSON.stringify(cuerpoBotInbox({ destino, accion, autor, ahora, origen, imagenes, asunto })),
    });
    d = await r.json().catch(() => null);
  } catch (e) {
    return { ok: false, sinConfirmar: true, error: "sin respuesta del buzón de encargos: no se sabe si llegó (no reintentes a ciegas)" };
  }
  if (!r.ok || !d || !d.ok || !(Number(d.id) > 0)) return { ok: false, error: "el buzón de encargos no aceptó la misión (" + (r && r.status) + ")" };
  return { ok: true, id: Number(d.id), etiqueta: d.etiqueta ? String(d.etiqueta) : "#" + Number(d.id) };
}

/** La elección de Carlos en «Nuevo mensaje» cierra la tanda abierta de ese DeepAgent. */
export async function registrarEleccion({ env, destino, encargo, etiqueta, ids, ahora = Date.now() }) {
  if (!kvTandas(env)) return null;
  const doc = await leerDoc(env, destino.persona);
  if (!doc.actual) return null;
  const prev = doc.actual.estado;
  if (prev !== "abierta" && prev !== "lanzando") return { estado: prev, yaCerrada: true, encargoTanda: doc.actual.encargo || 0 };
  const nuevo = cerrarTanda(doc, { modo: "elegida", encargo, etiqueta, ids: ids && ids.length ? ids : [], ahora });
  await guardarDoc(env, destino.persona, nuevo);
  return { estado: "elegida", antes: prev };
}

/** El cron: lanza las tandas vencidas (sugerencia 1) y abre las siguientes. Un solo lanzador: aquí. */
export async function tick({ env, f, ahora = Date.now() }) {
  const store = kvTandas(env);
  if (!store) return { ok: false, error: "sin almacén" };
  const llavePanel = String((env && env.ADMIRA_TELEGRAM_PANEL_KEY) || "").trim();
  const config = await leerConfig(env);
  const asig = await leerAsignacion(env);
  const informe = [];
  for (const destino of DESTINOS_ARQ) {
    const ruta = rutaDePersona(asig, destino.persona);
    const fila = { agente: destino.nombre, equipo: (ruta && ruta.equipo) || destino.equipo };
    try {
      let doc = await leerDoc(env, destino.persona);
      let t = doc.actual;
      const autoOn = temporizadorActivo(asig);
      const minuto = minutoDe(asig, destino.persona);
      // Tandas abiertas (también las creadas con el plazo viejo de 1 h) vencen en el próximo slot del agente.
      if (autoOn && t && t.estado === "abierta") {
        const vence = siguienteSlot(minuto, Number(t.creada || ahora));
        if (vence && vence !== Number(t.vence)) {
          doc = { ...doc, actual: { ...t, vence, minuto } };
          await guardarDoc(env, destino.persona, doc);
          t = doc.actual;
        }
      }
      // Un «lanzando» que se quedó colgado (caída a mitad) no se reintenta a ciegas: se cierra sin confirmar.
      if (t && t.estado === "lanzando" && ahora - Number(t.lanzandoDesde || 0) > 10 * 60e3) {
        doc = cerrarTanda(doc, { modo: "sin_confirmar", ahora, nota: "el envío se cortó a medias; mira la bandeja antes de repetir" });
        await guardarDoc(env, destino.persona, doc); t = doc.actual; fila.accion = "sin_confirmar";
      }
      if (vencida(t, ahora) && !config.pausa && autoOn) {
        if (!ruta) { fila.accion = "omitida"; fila.motivo = "ordenador o agente desactivado en Herramientas"; informe.push(fila); continue; }
        if (!llavePanel) { fila.accion = "sin_llave"; informe.push(fila); continue; }
        // Comprobación cruzada: ¿Carlos ya mandó una misión a mano en esta ventana?
        const items = await bandejaDe(f, destino.persona);
        if (!items) { fila.accion = "bandeja_caida_reintenta"; informe.push(fila); continue; }
        const manual = misionManualEnVentana(items, t, { excluir: [t.encargoPrevio || 0] });
        if (manual) {
          doc = cerrarTanda(doc, { modo: "detectada", encargo: manual.id, ahora, nota: "misión enviada a mano dentro de la hora" });
          await guardarDoc(env, destino.persona, doc); fila.accion = "detectada"; fila.encargo = manual.id;
        } else {
          // Relectura justo antes de lanzar y marca «lanzando» (si otro proceso ya la cerró, no se lanza).
          const fresco = await leerDoc(env, destino.persona);
          if (!fresco.actual || fresco.actual.id !== t.id || !abierta(fresco.actual)) { fila.accion = "ya_cerrada"; informe.push(fila); continue; }
          const env0 = envioAuto(t, ahora);
          if (!env0) { doc = cerrarTanda(fresco, { modo: "fallida", ahora, nota: "tanda sin sugerencias" }); await guardarDoc(env, destino.persona, doc); fila.accion = "sin_sugerencias"; informe.push(fila); continue; }
          env0.destino = ruta;
          doc = { ...fresco, actual: { ...fresco.actual, estado: "lanzando", lanzandoDesde: ahora } };
          await guardarDoc(env, destino.persona, doc);
          const r = await crearEncargo({ f, llavePanel, destino: env0.destino, accion: env0.accion, autor: env0.autor, ahora, origen: env0.origen });
          if (r.ok) {
            doc = cerrarTanda(doc, { modo: "autolanzada", encargo: r.id, etiqueta: r.etiqueta, ids: env0.ids, ahora });
            fila.accion = "autolanzada"; fila.encargo = r.id;
          } else if (r.sinConfirmar) {
            doc = cerrarTanda(doc, { modo: "sin_confirmar", ahora, nota: r.error }); fila.accion = "sin_confirmar";
          } else {
            const intentos = Number(t.intentos || 0) + 1;
            doc = intentos >= MAX_INTENTOS ? cerrarTanda({ ...doc, actual: { ...doc.actual, intentos } }, { modo: "fallida", ahora, nota: r.error })
              : { ...doc, actual: { ...doc.actual, estado: "abierta", intentos, ultimoError: r.error } };
            fila.accion = intentos >= MAX_INTENTOS ? "fallida" : "reintenta"; fila.error = r.error;
          }
          await guardarDoc(env, destino.persona, doc);
        }
      }
      // Siguiente tanda (la hora empieza a contar ya). Si el agente no tiene ruta vigente, no se abre otra.
      if (!config.pausa && autoOn && hayQueCrear(doc) && ruta) {
        const prevEnc = doc.actual && doc.actual.encargo ? Number(doc.actual.encargo) : 0;
        const r2 = await tandaActual({ env, f, destino, ahora, config, crear: true });
        if (r2.creada && prevEnc) { const d2 = { ...r2.doc, actual: { ...r2.doc.actual, encargoPrevio: prevEnc } }; await guardarDoc(env, destino.persona, d2); doc = d2; }
        else doc = r2.doc;
        if (r2.creada) fila.nueva = doc.actual.id;
      }
      if (!autoOn && !fila.accion) fila.accion = "temporizador_apagado";
      fila.estado = doc.actual ? doc.actual.estado : "sin_tanda";
      fila.vence = doc.actual ? doc.actual.vence : 0;
    } catch (e) {
      fila.accion = "error"; fila.error = String((e && e.message) || e).slice(0, 120);
    }
    informe.push(fila);
  }
  return { ok: true, ahora, pausa: config.pausa, agentes: informe };
}

/** Carlos pulsa «cambiar» en el aviso de la bandeja: envía otra misión de verdad y oculta el aviso, sin cerrar la tanda abierta de esta hora. */
export async function registrarCambioAuto({ env, destino, tandaId, encargo, etiqueta, ids, ahora = Date.now() }) {
  if (!kvTandas(env)) return null;
  const doc = await leerDoc(env, destino.persona);
  const r = marcarCambioAuto(doc, { tandaId, encargo, etiqueta, ids, ahora });
  if (r.ok) await guardarDoc(env, destino.persona, r.doc);
  return { ok: r.ok, motivo: r.motivo || "", estado: r.ok ? "cambiada" : r.motivo, avisoAuto: avisoAutoDe([r.doc], { ahora }) };
}

export { resumenTanda, avisoAutoDe };
