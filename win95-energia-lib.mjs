/**
 * Win95 · Energía de AdmiraNeXT01–05 (Carlos t1273u / t1274u / t1280u, 02-12-2026).
 * Encender (WoL) y Apagar (shutdown por SSH) los cinco sobremesa de Planeta, protegido por PIN.
 *
 * - Lista cerrada: SOLO admiranext01..05. Nunca Mac Studio, Mac Mini ni portátiles.
 * - El PIN no viaja a ningún sitio más que al servidor: se guarda como hash PBKDF2 en el secreto
 *   WIN95_ENERGIA_PIN_HASH ("pbkdf2$<iter>$<salt b64u>$<hash b64u>"); nunca en el repo ni en KV.
 * - Límite de intentos: 5 fallos en 15 min bloquean el PIN 15 min (para todos).
 * - Si WIN95_ENERGIA_REAL === "1", la orden es real. La UI ya no ofrece modo prueba;
 *   si alguien pide simulación por API, el servidor aún puede registrarla.
 *   Si el modo real no está activo en el servidor, todo va en simulación.
 * - El navegador no ejecuta nada: encola. Un ejecutor de la LAN de Planeta (siempre encendido)
 *   recoge la cola con la llave de máquina y llama al panel de encendido local.
 * - Respuestas públicas sin IP, MAC, usuarios SSH ni secretos.
 */
export const KEY_ENERGIA = "win95:energia:v1";
export const PCS_ENERGIA = Object.freeze(["admiranext01", "admiranext02", "admiranext03", "admiranext04", "admiranext05"]);
export const MODOS_ENERGIA = Object.freeze(["kiosko", "trabajo", "hackeo", "desarrollo", "screensaver"]);   // screensaver: Carlos 31-12-2026 11:32   // desarrollo: t1318u (11-12-2026)
/** encender/apagar/kiosko/trabajo/hackeo mueven equipos (PIN); "captura" solo pide una foto real de la pantalla (sin PIN). */
/** apagar_monitor (Carlos, 28-12-2026): apaga solo las pantallas del equipo, el PC sigue encendido. Pide PIN como apagar. */
export const ACCIONES_ENERGIA = Object.freeze(["encender", "apagar", "apagar_monitor", ...MODOS_ENERGIA, "captura"]);
export const GRUPO_ULTRAWIDE = Object.freeze(["admiranext01", "admiranext03", "admiranext05"]);
export const KEY_CAPTURA = "win95:energia:cap:";
export const MAX_CAPTURA_BYTES = 450 * 1024;
export const MAX_FALLOS = 5;
export const VENTANA_FALLOS_MS = 15 * 60 * 1000;
export const BLOQUEO_MS = 15 * 60 * 1000;
export const CADUCA_PENDIENTE_MS = 10 * 60 * 1000;
export const MAX_ORDENES = 40;
export const MAX_REGISTRO = 120;
export const PBKDF2_ITER = 100000; // máximo que admite Cloudflare Workers

const enc = new TextEncoder();

/** "admiranext04", "AdmiraNeXT04", "04", "4", 4 → "admiranext04"; cualquier otra cosa → null. */
export function normalizarPc(x) {
  const s = String(x == null ? "" : x).trim().toLowerCase().replace(/[\s_-]+/g, "");
  let m = s.match(/^admiranext0?([1-5])$/);
  if (!m) m = s.match(/^0?([1-5])$/);
  return m ? "admiranext0" + m[1] : null;
}
export const codigoPc = (id) => { const n = normalizarPc(id); return n ? n.slice(-2) : null; };
export const etiquetaPc = (id) => { const n = normalizarPc(id); return n ? "AdmiraNeXT" + n.slice(-2) : ""; };


/** Ajustes del hackeo (Carlos t502u): velocidad, guion y proyecto por equipo. Todo validado; nada libre. */
export const VELOCIDADES_HACKEO = Object.freeze([1, 10, 50, 100, 1000]);
export const GUIONES_HACKEO = Object.freeze(["intrusion", "codigo"]);
/** Reparto fijo por defecto: cada equipo enseña el código de un proyecto distinto, nunca el mismo. */
export const PROYECTO_POR_PC = Object.freeze({ "01": "studio", "02": "store", "03": "tv", "04": "app", "05": "biz" });
const CLAVE_PROYECTO = /^[a-z][a-z0-9]{1,23}$/;
export function normalizarAjustesHackeo(h) {
  const o = h && typeof h === "object" ? h : {};
  const v = Number(o.velocidad);
  const velocidad = VELOCIDADES_HACKEO.includes(v) ? v : 1;
  const guion = GUIONES_HACKEO.includes(String(o.guion)) ? String(o.guion) : "intrusion";
  const proyectos = { ...PROYECTO_POR_PC };
  const crudo = o.proyectos && typeof o.proyectos === "object" ? o.proyectos : {};
  for (const k of Object.keys(crudo)) {
    const c = codigoPc(k);
    const val = String(crudo[k]);
    if (c && CLAVE_PROYECTO.test(val)) proyectos[c] = val;
  }
  return { velocidad, guion, proyectos };
}

/** Longitud máxima de «Quién» en el registro público (nunca un email). */
export const QUIEN_MAX = 48;
/** Equipos desde los que se puede firmar una orden (lista cerrada; solo la etiqueta visible). */
export const EQUIPOS_DESDE = Object.freeze({
  admiranext01: "AdmiraNeXT01",
  admiranext02: "AdmiraNeXT02",
  admiranext03: "AdmiraNeXT03",
  admiranext04: "AdmiraNeXT04",
  admiranext05: "AdmiraNeXT05",
  mbp14: "MBP14",
  mbp16: "MBP16",
  macstudio: "Mac Studio",
  macmini: "Mac Mini",
});
/** «admiranext03», «AdmiraNeXT03», «03» → «AdmiraNeXT03»; cualquier otra cosa → "". */
export function normalizarDesde(v) {
  const s = String(v == null ? "" : v).trim().toLowerCase().replace(/[\s._-]+/g, "");
  const alias = {
    admiranext01: "admiranext01", "01": "admiranext01", "1": "admiranext01",
    admiranext02: "admiranext02", "02": "admiranext02", "2": "admiranext02",
    admiranext03: "admiranext03", "03": "admiranext03", "3": "admiranext03",
    admiranext04: "admiranext04", "04": "admiranext04", "4": "admiranext04",
    admiranext05: "admiranext05", "05": "admiranext05", "5": "admiranext05",
    mbp14: "mbp14", macbookpro14: "mbp14", macbookpronegro14: "mbp14",
    mbp16: "mbp16", macbookpro16: "mbp16",
    macstudio: "macstudio", macmini: "macmini",
  };
  const id = alias[s];
  return id ? EQUIPOS_DESDE[id] : "";
}
/**
 * Etiqueta visible de autor. El nombre sale de la sesión (nunca un email).
 * El equipo, si se indica, tiene que estar en la lista cerrada.
 */
export function etiquetaQuien(nombre, desde) {
  const n = String(nombre || "").trim().replace(/\s+/g, " ").slice(0, 24);
  const seguro = n && !/@/.test(n) ? n : "";
  const base = seguro || "sesión";
  const d = normalizarDesde(desde);
  return (d ? base + " · " + d : base).slice(0, QUIEN_MAX);
}

export function estadoVacio() {
  return { ordenes: [], registro: [], fallos: [], bloqueadoHasta: 0, ejecutor: null, modos: {}, capturas: {}, equipos: {} };
}
export function normalizarEstado(e) {
  const v = estadoVacio();
  if (!e || typeof e !== "object") return v;
  return {
    ordenes: Array.isArray(e.ordenes) ? e.ordenes.slice(-MAX_ORDENES) : [],
    registro: Array.isArray(e.registro) ? e.registro.slice(-MAX_REGISTRO) : [],
    fallos: Array.isArray(e.fallos) ? e.fallos.filter((n) => Number.isFinite(n)) : [],
    bloqueadoHasta: Number.isFinite(e.bloqueadoHasta) ? e.bloqueadoHasta : 0,
    ejecutor: e.ejecutor && typeof e.ejecutor === "object" ? e.ejecutor : null,
    modos: e.modos && typeof e.modos === "object" ? e.modos : {},
    capturas: e.capturas && typeof e.capturas === "object" ? e.capturas : {},
    equipos: e.equipos && typeof e.equipos === "object" ? e.equipos : {},
  };
}

/* ---------- PIN ---------- */
function b64u(bytes) {
  let s = ""; for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function desB64u(t) {
  const s = String(t || "").replace(/-/g, "+").replace(/_/g, "/");
  const bin = atob(s + "===".slice((s.length + 3) % 4));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}
async function pbkdf2(pin, salt, iter) {
  const k = await crypto.subtle.importKey("raw", enc.encode(String(pin)), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: iter }, k, 256);
  return new Uint8Array(bits);
}
/** Para generar el secreto (herramienta local); el resultado es lo único que se guarda. */
export async function hashPin(pin, { iter = PBKDF2_ITER, salt } = {}) {
  const s = salt || crypto.getRandomValues(new Uint8Array(16));
  return `pbkdf2$${iter}$${b64u(s)}$${b64u(await pbkdf2(pin, s, iter))}`;
}
export function pinConfigurado(hashGuardado) {
  return /^pbkdf2\$\d{4,7}\$[A-Za-z0-9_-]{16,}\$[A-Za-z0-9_-]{40,}$/.test(String(hashGuardado || "").trim());
}
function igual(a, b) {
  if (a.length !== b.length) return false;
  let r = 0; for (let i = 0; i < a.length; i++) r |= a[i] ^ b[i];
  return r === 0;
}
/** Comparación en tiempo constante del PIN contra el hash guardado. */
export async function pinValido(candidato, hashGuardado) {
  const c = String(candidato == null ? "" : candidato);
  if (!pinConfigurado(hashGuardado) || c.length < 4 || c.length > 32) return false;
  const [, iterTxt, saltTxt, hashTxt] = String(hashGuardado).trim().split("$");
  const iter = Number(iterTxt);
  if (!Number.isFinite(iter) || iter < 1000 || iter > 100000) return false;
  let salt, esperado;
  try { salt = desB64u(saltTxt); esperado = desB64u(hashTxt); } catch (e) { return false; }
  return igual(await pbkdf2(c, salt, iter), esperado);
}

/* ---------- Límite de intentos ---------- */
export function bloqueado(estado, t) {
  return (estado.bloqueadoHasta || 0) > t;
}
export function registrarFallo(estado, t) {
  const fallos = (estado.fallos || []).filter((x) => t - x < VENTANA_FALLOS_MS).concat([t]);
  const bloqueadoHasta = fallos.length >= MAX_FALLOS ? t + BLOQUEO_MS : (estado.bloqueadoHasta || 0);
  return { ...estado, fallos: fallos.length >= MAX_FALLOS ? [] : fallos, bloqueadoHasta };
}
export function limpiarFallos(estado) {
  return { ...estado, fallos: [], bloqueadoHasta: 0 };
}
export function intentosRestantes(estado, t) {
  const n = (estado.fallos || []).filter((x) => t - x < VENTANA_FALLOS_MS).length;
  return Math.max(0, MAX_FALLOS - n);
}

/* ---------- Órdenes ---------- */
function nuevoId(t) {
  const r = crypto.getRandomValues(new Uint8Array(6));
  return "en-" + t.toString(36) + "-" + [...r].map((x) => x.toString(16).padStart(2, "0")).join("");
}
export function normalizarOrden(b, { real = false } = {}) {
  const accion = String((b && (b.accion || b.action)) || "").toLowerCase().trim();
  if (!ACCIONES_ENERGIA.includes(accion)) return { ok: false, error: "acción no válida (encender o apagar)" };
  let lista = b && (b.pcs || b.maquinas || b.pc || b.maquina);
  if (!Array.isArray(lista)) lista = lista == null ? [] : [lista];
  if (lista.length > 5) return { ok: false, error: "como mucho 5 equipos" };
  const pcs = [];
  for (const x of lista) {
    const n = normalizarPc(x);
    if (!n) return { ok: false, error: "equipo fuera de la lista (solo AdmiraNeXT01 a 05)" };
    if (!pcs.includes(n)) pcs.push(n);
  }
  if (!pcs.length) return { ok: false, error: "elige al menos un equipo" };
  if (accion === "apagar" && b.confirmar !== true && b.confirmar !== "true") return { ok: false, error: "Apagar exige confirmación" };
  if (accion === "apagar_monitor" && b.confirmar !== true && b.confirmar !== "true") return { ok: false, error: "Apagar el monitor exige confirmación" };
  // Una foto real de la pantalla no cambia nada en el equipo: nunca es simulación y no pide PIN.
  if (accion === "captura") return { ok: true, accion, pcs: pcs.sort(), simulado: false, realPedido: true, sinPin: true };
  const pideSim = b.simulado === true || b.simulado === "true" || b.dry === true;
  const pideReal = b.simulado === false || b.simulado === "false" || b.dry === false;
  // Con el servidor en modo real, la orden es real por defecto; la simulación hay que pedirla.
  const res = { ok: true, accion, pcs: pcs.sort(), simulado: !real || pideSim, realPedido: pideReal || (real && !pideSim) };
  if (accion === "hackeo") res.ajustes = normalizarAjustesHackeo(b.hackeo);
  if (accion === "screensaver") {
    // Screensaver por equipo (Carlos, 31-12-2026): { savers: { "05": "consejero" } }; lo no válido se ignora y manda el elegido guardado.
    const sv = {};
    const crudo = b.savers && typeof b.savers === "object" ? b.savers : {};
    for (const k of Object.keys(crudo)) {
      const c = codigoPc(k);
      const v = String(crudo[k] || "").trim().toLowerCase();
      if (c && /^[a-z][a-z0-9-]{1,31}$/.test(v)) sv[c] = v;
    }
    res.savers = sv;
  }
  return res;
}
export function caducarPendientes(estado, t) {
  let cambio = false;
  const ordenes = estado.ordenes.map((o) => {
    if ((o.estado === "pendiente" || o.estado === "recogida") && t - o.creado > CADUCA_PENDIENTE_MS) {
      cambio = true;
      return { ...o, estado: "caducada", terminado: t, detalle: "ningún ejecutor de Planeta la recogió a tiempo" };
    }
    return o;
  });
  return cambio ? { ...estado, ordenes } : estado;
}
function recortarHistorial(lista, max, maxCapturas) {
  let n = 0;
  return lista.slice().reverse().filter((x) => x.accion !== "captura" || x.estado === "pendiente" || x.estado === "recogida" || ++n <= maxCapturas).reverse().slice(-max);
}
export function encolar(estado, orden, quien, t) {
  const o = {
    id: nuevoId(t), accion: orden.accion, pcs: orden.pcs, simulado: orden.simulado,
    estado: "pendiente", creado: t, quien: String(quien || "sesión").slice(0, QUIEN_MAX),
  };
  if (orden.accion === "hackeo" && orden.ajustes) o.ajustes = orden.ajustes;
  if (orden.accion === "screensaver") { o.savers = orden.savers || {}; o.estado = "pendiente"; }
  // Las capturas periódicas de XpaceOS no deben expulsar el historial de órdenes de energía.
  const ordenes = recortarHistorial(estado.ordenes.concat([o]), MAX_ORDENES, 8);
  const registro = recortarHistorial(estado.registro.concat([{ t, tipo: "orden", id: o.id, accion: o.accion, pcs: o.pcs, simulado: o.simulado, quien: o.quien }]), MAX_REGISTRO, 16);
  return { estado: { ...estado, ordenes, registro }, orden: o };
}
export function anotarRechazo(estado, motivo, quien, t) {
  const registro = estado.registro.concat([{ t, tipo: "rechazo", motivo: String(motivo).slice(0, 60), quien: String(quien || "sesión").slice(0, QUIEN_MAX) }]).slice(-MAX_REGISTRO);
  return { ...estado, registro };
}
/** Cola para el ejecutor: marca como recogidas y devuelve solo códigos 01..05. */
export function colaEjecutor(estado, t) {
  const pend = [];
  const ordenes = estado.ordenes.map((o) => {
    if (o.estado !== "pendiente") return o;
    // El screensaver lo recoge el agente de cada AdmiraNeXT (llave de dispositivo), no el ejecutor de Planeta.
    if (o.accion === "screensaver") return o;
    const it = { id: o.id, accion: o.accion, pcs: o.pcs.map(codigoPc), simulado: o.simulado !== false };
    if (o.accion === "hackeo") it.ajustes = normalizarAjustesHackeo(o.ajustes);
    pend.push(it);
    return { ...o, estado: "recogida", recogida: t };
  });
  return { pendientes: pend, estado: pend.length ? { ...estado, ordenes } : estado };
}
function textoLimpio(s) {
  return String(s == null ? "" : s)
    .replace(/\b[\w.-]+@[\w.-]+/g, "[usuario]")
    .replace(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g, "[ip]")
    .replace(/\b(?:[0-9a-f]{2}[:-]){5}[0-9a-f]{2}\b/gi, "[mac]")
    .slice(0, 160);
}
export function aplicarResultado(estado, b, t) {
  const id = String((b && b.id) || "");
  const i = estado.ordenes.findIndex((o) => o.id === id);
  if (i < 0) return { ok: false, error: "orden desconocida" };
  const o = estado.ordenes[i];
  const porPc = {};
  const crudo = (b && b.pcs) || {};
  const extra = (b && (b.detalle_equipos || b.verificacion)) || {};
  const claves = new Set([...Object.keys(crudo && typeof crudo === "object" ? crudo : {}), ...Object.keys(extra && typeof extra === "object" && !Array.isArray(extra) ? extra : {})]);
  for (const k of claves) {
    const n = normalizarPc(k);
    if (!n || !o.pcs.includes(n)) continue;
    const r = (crudo && crudo[k]) || {};
    const x = (extra && typeof extra === "object" && extra[k]) || {};
    const okPc = (x.ok !== undefined ? x.ok !== false : r.ok !== false);
    const verificado = x.verificado === true || r.verificado === true;
    const error = textoLimpio(x.error || r.error || "");
    porPc[n] = {
      ok: okPc,
      detalle: textoLimpio(x.detalle || r.detalle || ""),
      verificado,
      error,
    };
  }
  const ok = b.ok !== false && Object.values(porPc).every((r) => r.ok);
  const simulado = b.simulado !== false && o.simulado !== false ? true : o.simulado;
  const verificados = Object.values(porPc).filter((r) => r.ok && r.verificado).length;
  const oks = Object.values(porPc).filter((r) => r.ok).length;
  let verificacion = "sin_verificar";
  if (!ok) verificacion = oks > 0 && oks < o.pcs.length ? "parcial" : "fallida";
  else if (simulado === false && verificados === o.pcs.length && o.pcs.length > 0 && o.pcs.every((n) => porPc[n] && porPc[n].ok && porPc[n].verificado)) verificacion = "verificada";
  else if (verificados > 0) verificacion = "parcial";
  const nueva = { ...o, estado: ok ? "hecha" : "fallida", terminado: t, simulado, resultado: porPc, detalle: textoLimpio(b.detalle || ""), detalle_equipos: porPc, verificacion };
  const ordenes = estado.ordenes.slice(); ordenes[i] = nueva;
  const registro = recortarHistorial(estado.registro.concat([{ t, tipo: "resultado", id, accion: o.accion, pcs: o.pcs, simulado: nueva.simulado, ok }]), MAX_REGISTRO, 16);
  // Último modo aplicado de verdad a cada PC (para rotular la vista previa).
  let modos = estado.modos || {};
  if (MODOS_ENERGIA.includes(o.accion) && nueva.simulado === false) {
    modos = { ...modos };
    for (const n of Object.keys(porPc)) if (porPc[n].ok) modos[n] = { modo: o.accion, t, ...(Number(o.creado) > 0 ? { pedido: Number(o.creado) } : {}) };
  }
  const equipos = actualizarEquipos(estado.equipos, nueva, porPc, t);
  return { ok: true, orden: nueva, estado: { ...estado, ordenes, registro, modos, equipos } };
}

const MODOS_ENCIENDEN_MONITOR = Object.freeze(["kiosko", "trabajo", "desarrollo", "hackeo", "encender"]);

/** Estado confirmado por equipo. Solo cambia con éxito real verificado, o al fallar se anota el error sin marcar apagado. */
function actualizarEquipos(prev, orden, porPc, t) {
  const equipos = { ...(prev || {}) };
  if (orden.simulado !== false) return equipos;
  const pcs = orden.pcs || [];
  for (const n of pcs) {
    const r = porPc[n];
    const cur = { ...(equipos[n] || {}) };
    if (!r) {
      if (orden.estado === "fallida") {
        cur.ultimo_error_energia = textoLimpio(orden.detalle || "orden fallida");
        cur.ultimo_error_en = t;
        equipos[n] = cur;
      }
      continue;
    }
    if (!r.ok) {
      cur.ultimo_error_energia = textoLimpio(r.error || r.detalle || orden.detalle || "fallo");
      cur.ultimo_error_en = t;
      equipos[n] = cur;
      continue;
    }
    if (orden.accion === "apagar_monitor") {
      if (r.verificado) {
        cur.monitor_apagado = true;
        cur.monitor_verificado = true;
        cur.monitor_verificado_en = t;
        cur.ultimo_error_energia = "";
      }
      equipos[n] = cur;
      continue;
    }
    if (orden.accion === "apagar") {
      if (r.verificado) {
        cur.apagado_verificado = true;
        cur.apagado_verificado_en = t;
        cur.monitor_apagado = true;
        cur.monitor_verificado = true;
        cur.monitor_verificado_en = t;
        cur.ultimo_error_energia = "";
      }
      equipos[n] = cur;
      continue;
    }
    if (MODOS_ENCIENDEN_MONITOR.includes(orden.accion) && r.ok) {
      cur.monitor_apagado = false;
      cur.monitor_verificado = false;
      cur.apagado_verificado = false;
      equipos[n] = cur;
    }
  }
  return equipos;
}
export function aplicarLatido(estado, b, t) {
  const pcs = {};
  const crudo = (b && b.pcs) || {};
  for (const k of Object.keys(crudo)) {
    const n = normalizarPc(k);
    if (!n) continue;
    const v = crudo[k];
    const on = typeof v === "object" && v ? v.on : v;
    pcs[n] = on === true ? "encendido" : on === false ? "apagado" : "desconocido";
  }
  const equipos = { ...(estado.equipos || {}) };
  for (const n of Object.keys(pcs)) {
    const cur = { ...(equipos[n] || {}) };
    // Si el equipo vuelve a responder en red, ya no está apagado.
    if (pcs[n] === "encendido" && cur.apagado_verificado) {
      cur.apagado_verificado = false;
      cur.monitor_apagado = false;
      cur.monitor_verificado = false;
    }
    // Telemetría opcional del ejecutor nuevo: monitor apagado solo si lo afirma verificado.
    const v = crudo[n] || Object.entries(crudo).find(([k]) => normalizarPc(k) === n)?.[1];
    delete cur.monitores;
    delete cur.monitores_en;
    if (pcs[n] === "encendido" && v && typeof v === "object" && v.monitores && typeof v.monitores === "object") {
      const claves = ["admiranext02", "admiranext04"].includes(n) ? ["a", "b"] : ["principal", "v"];
      const monitores = {};
      for (const clave of claves) {
        const m = v.monitores[clave];
        if (m && ["activa", "apagada", "negra", "ausente", "desconocido"].includes(m.estado)) {
          monitores[clave] = { estado: m.estado, fuente: ["ddc", "wmi", "topologia", "captura"].includes(m.fuente) ? m.fuente : "captura" };
        }
      }
      if (Object.keys(monitores).length) { cur.monitores = monitores; cur.monitores_en = t; }
    }
    if (v && typeof v === "object" && v.monitor_apagado === true && v.monitor_verificado === true) {
      cur.monitor_apagado = true;
      cur.monitor_verificado = true;
      cur.monitor_verificado_en = t;
    } else if (v && typeof v === "object" && v.monitor_apagado === false) {
      cur.monitor_apagado = false;
      cur.monitor_verificado = false;
    }
    equipos[n] = cur;
  }
  return { ...estado, ejecutor: { t, pcs }, equipos };
}
/** Orden de captura aún sin atender para alguno de estos PCs (evita apilar peticiones). */
export function capturaPendiente(estado, pcs) {
  return (estado.ordenes || []).find((o) => o.accion === "captura" && (o.estado === "pendiente" || o.estado === "recogida") && pcs.every((p) => o.pcs.includes(p))) || null;
}
/** El ejecutor subió una captura real de este PC. */
export function aplicarCaptura(estado, pc, t) {
  const n = normalizarPc(pc);
  if (!n) return estado;
  return { ...estado, capturas: { ...(estado.capturas || {}), [n]: { t } } };
}
const horaMadrid = (t) => new Date(t).toLocaleTimeString("es-ES", { timeZone: "Europe/Madrid", hour: "2-digit", minute: "2-digit" });
export function resumenPublico(estado, t, { pinListo = false, real = false } = {}) {
  const ej = estado.ejecutor;
  const ejVivo = !!(ej && t - ej.t < 6 * 60 * 1000); // latido cada 4 min o al cambiar
  return {
    ok: true,
    pcs: PCS_ENERGIA.map((id) => {
      const cap = (estado.capturas || {})[id], mod = (estado.modos || {})[id];
      const eqp = (estado.equipos || {})[id] || {};
      const energia = ejVivo ? (ej.pcs[id] || "desconocido") : "desconocido";
      // Monitor apagado solo si el ejecutor lo verificó. Un PC que sigue encendido puede tener el monitor apagado.
      const monitorVerificado = eqp.monitor_apagado === true && eqp.monitor_verificado === true;
      return {
        id, etiqueta: etiquetaPc(id), energia,
        grupo: GRUPO_ULTRAWIDE.includes(id) ? "ultrawide" : "doble",
        modo: mod ? mod.modo : "", modoHora: mod ? horaMadrid(mod.t) : "",
        ...(eqp.monitores && ejVivo && t - (eqp.monitores_en || 0) < 6 * 60 * 1000 ? { monitores: eqp.monitores } : {}),
        monitorApagado: monitorVerificado,
        monitorVerificado,
        monitorVerificadoEn: eqp.monitor_verificado_en || null,
        monitorVerificadoHora: eqp.monitor_verificado_en ? horaMadrid(eqp.monitor_verificado_en) : "",
        apagadoVerificado: eqp.apagado_verificado === true,
        apagadoVerificadoEn: eqp.apagado_verificado_en || null,
        apagadoVerificadoHora: eqp.apagado_verificado_en ? horaMadrid(eqp.apagado_verificado_en) : "",
        ultimoErrorEnergia: eqp.ultimo_error_energia || "",
        captura: cap ? { t: cap.t, hora: horaMadrid(cap.t) + " · " + new Date(cap.t).toLocaleDateString("es-ES", { timeZone: "Europe/Madrid", day: "2-digit", month: "2-digit" }) } : null,
        capturaPendiente: !!capturaPendiente(estado, [id]),
      };
    }),
    pinConfigurado: pinListo,
    modo: real ? "real" : "simulacion",
    bloqueado: bloqueado(estado, t),
    bloqueadoHasta: bloqueado(estado, t) ? horaMadrid(estado.bloqueadoHasta) : null,
    intentosRestantes: intentosRestantes(estado, t),
    ejecutor: ej ? { vivo: ejVivo, ultimo: horaMadrid(ej.t) } : { vivo: false, ultimo: null },
    ordenes: estado.ordenes.filter((o) => o.accion !== "captura").slice(-10).reverse().map((o) => ({
      id: o.id, accion: o.accion, pcs: o.pcs.map(etiquetaPc), simulado: o.simulado !== false,
      estado: o.estado, hora: horaMadrid(o.creado), creado: o.creado, quien: o.quien,
      resultado: o.resultado ? Object.fromEntries(Object.entries(o.resultado).map(([k, v]) => [etiquetaPc(k), v])) : null,
      detalle: o.detalle || "",
      detalleEquipos: o.detalle_equipos ? Object.fromEntries(Object.entries(o.detalle_equipos).map(([k, v]) => [etiquetaPc(k), v])) : (o.resultado ? Object.fromEntries(Object.entries(o.resultado).map(([k, v]) => [etiquetaPc(k), v])) : null),
      verificacion: o.verificacion || "",
      recogida: o.recogida || null,
      terminado: o.terminado || null,
      terminadoHora: o.terminado ? horaMadrid(o.terminado) : "",
      pcsIds: o.pcs.slice(),
    })),
  };
}
