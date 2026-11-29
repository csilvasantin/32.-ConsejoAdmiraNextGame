/**
 * Control Abrir/Cerrar de CLI o app de escritorio en «Ordenadores y agentes» (Carlos t1235u).
 * El navegador no ejecuta nada en los Macs: encola un comando (abrir|cerrar) y el vigilante
 * del equipo lo aplica con un script local de lista blanca. Sin secretos.
 */
import { agentePorId, entregaDe, ordenadorPorId } from "./win95-asignacion-lib.mjs";

const llave = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");

export const CONTROL_URL = "/api/win95/control";
export const KEY_CONTROL = "win95:control:v1";
export const ACCIONES = ["abrir", "cerrar"];
export const MAX_COMANDOS = 40;
export const CADUCIDAD_MS = 10 * 60 * 1000;

/** App de escritorio de cada agente: Trinity y Oráculo = Codex; Neo y Morfeo = Claude. */
export const APP_DE = Object.freeze({ trinity: "codex", oraculo: "codex", neo: "claude", morfeo: "claude" });

/**
 * Sesión tmux exacta por agente y ordenador. En el Mac Studio, Neo usa «neo-encargos».
 * Nunca se tocan mosaico, smith, niobe ni otras sesiones.
 */
export const SESION_TMUX = Object.freeze({
  "trinity@macstudio": "trinity",
  "neo@macstudio": "neo-encargos",
  "oraculo@macmini": "oraculo",
  "morfeo@macmini": "morfeo",
  "trinity@macmini": "trinity",
  "neo@macmini": "neo",
  "oraculo@macstudio": "oraculo",
  "morfeo@macstudio": "morfeo",
  "trinity@mbp14": "trinity",
  "neo@mbp14": "neo",
  "oraculo@mbp14": "oraculo",
  "morfeo@mbp14": "morfeo",
  "trinity@mbp16": "trinity",
  "neo@mbp16": "neo",
  "oraculo@mbp16": "oraculo",
  "morfeo@mbp16": "morfeo",
});

/** Nombres de proceso / app que el script local nunca puede cerrar. */
export const APPS_PROHIBIDAS = Object.freeze([
  "Grok Bot", "Firefox", "firefox", "Google Chrome", "Google Chrome Helper",
  "AdmiraSignageMac", "admira.exe", "kiosk",
]);

export const estadoVacio = () => ({ v: 1, comandos: [], latidos: {} });

export const personaNorm = (v) => {
  const a = agentePorId(v);
  return a ? a.persona : "";
};

export const maquinaNorm = (v) => {
  const o = ordenadorPorId(v);
  return o ? o.id : "";
};

export const etiquetaMaquina = (v) => {
  const o = ordenadorPorId(v);
  return o ? o.etiqueta : "";
};

export const computerNameDe = (v) => {
  const o = ordenadorPorId(v);
  if (!o) return "";
  if (o.id === "macstudio") return "MacStudio";
  if (o.id === "macmini") return "MacMini";
  if (o.id === "mbp14") return "MacBookProNegro14";
  if (o.id === "mbp16") return "MacBookPro16";
  return o.etiqueta;
};

export const appDePersona = (persona) => {
  const a = agentePorId(persona);
  return a ? (APP_DE[a.id] || "") : "";
};

export const sesionDe = (persona, maquina) => {
  const a = agentePorId(persona);
  const o = ordenadorPorId(maquina);
  if (!a || !o) return "";
  return SESION_TMUX[`${a.id}@${o.id}`] || "";
};

export const llaveLatido = (persona, maquina) => {
  const a = agentePorId(persona);
  const o = ordenadorPorId(maquina);
  if (!a || !o) return "";
  return `${a.id}@${o.id}`;
};

export const accionDe = (v) => {
  const s = llave(v).normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  if (s === "abrir") return "abrir";
  if (s === "cerrar") return "cerrar";
  return "";
};

export const normalizarComando = (bruto = {}, ahora = Date.now()) => {
  const accion = accionDe(bruto.accion || bruto.action || bruto.op);
  const persona = personaNorm(bruto.persona || bruto.agente || bruto.id);
  const maquina = maquinaNorm(bruto.maquina || bruto.ordenador || bruto.equipo || bruto.machine);
  const entrega = entregaDe(bruto.entrega || bruto.modo || bruto.mode);
  if (!accion) return { ok: false, error: "acción inválida (usar abrir o cerrar)" };
  if (!persona) return { ok: false, error: "agente desconocido" };
  if (!maquina) return { ok: false, error: "ordenador desconocido" };
  const sesion = sesionDe(persona, maquina);
  const app = appDePersona(persona);
  if (!sesion) return { ok: false, error: "ese agente no tiene sesión CLI en ese ordenador" };
  if (!app) return { ok: false, error: "ese agente no tiene app de escritorio conocida" };
  const a = agentePorId(persona);
  const o = ordenadorPorId(maquina);
  return {
    ok: true,
    comando: {
      id: String(bruto.id || "").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 40) || ("c" + ahora + "-" + Math.random().toString(36).slice(2, 8)),
      accion,
      persona: a.persona,
      agenteId: a.id,
      nombre: a.nombre,
      maquina: o.id,
      equipo: o.etiqueta,
      computerName: computerNameDe(o.id),
      entrega,
      app,
      sesion,
      estado: "pendiente",
      detalle: "",
      creado: ahora,
      actualizado: ahora,
    },
  };
};

export const normalizarLatido = (bruto = {}, ahora = Date.now()) => {
  const persona = personaNorm(bruto.persona || bruto.agente);
  const maquina = maquinaNorm(bruto.maquina || bruto.ordenador || bruto.machine);
  const key = llaveLatido(persona, maquina);
  if (!key) return { ok: false, error: "latido sin agente u ordenador" };
  const bool = (v) => v === true || v === "abierto" || v === "open" || v === 1 || v === "1";
  const known = (v) => (v === true || v === false || v === "abierto" || v === "cerrado" || v === "open" || v === "closed" || v === 0 || v === 1 || v === "0" || v === "1");
  const cli = known(bruto.cli) ? (bool(bruto.cli) ? "abierto" : "cerrado") : "desconocido";
  const desktop = known(bruto.desktop) ? (bool(bruto.desktop) ? "abierto" : "cerrado") : "desconocido";
  const a = agentePorId(persona);
  const o = ordenadorPorId(maquina);
  return {
    ok: true,
    key,
    latido: {
      persona: a.persona,
      agenteId: a.id,
      maquina: o.id,
      equipo: o.etiqueta,
      cli,
      desktop,
      sesion: sesionDe(persona, maquina),
      app: appDePersona(persona),
      ts: Number(bruto.ts || ahora) || ahora,
    },
  };
};

export const normalizarEstado = (bruto) => {
  const base = estadoVacio();
  if (!bruto || typeof bruto !== "object") return base;
  const comandos = Array.isArray(bruto.comandos) ? bruto.comandos : [];
  const latidos = (bruto.latidos && typeof bruto.latidos === "object") ? bruto.latidos : {};
  const outC = [];
  for (const c of comandos) {
    if (!c || typeof c !== "object") continue;
    const n = normalizarComando(c, Number(c.creado) || Date.now());
    if (!n.ok) continue;
    const est = String(c.estado || "pendiente");
    n.comando.estado = (est === "hecho" || est === "error" || est === "caducado") ? est : "pendiente";
    n.comando.detalle = String(c.detalle || "").slice(0, 400);
    n.comando.creado = Number(c.creado) || n.comando.creado;
    n.comando.actualizado = Number(c.actualizado) || n.comando.creado;
    if (c.resultado && typeof c.resultado === "object") {
      n.comando.resultado = {
        cli: String(c.resultado.cli || "") || undefined,
        desktop: String(c.resultado.desktop || "") || undefined,
      };
    }
    outC.push(n.comando);
  }
  const outL = {};
  for (const [k, v] of Object.entries(latidos)) {
    const n = normalizarLatido({ ...(v || {}), persona: (v && v.persona) || k.split("@")[0], maquina: (v && v.maquina) || k.split("@")[1] }, Number(v && v.ts) || Date.now());
    if (n.ok) outL[n.key] = n.latido;
  }
  return { v: 1, comandos: outC.slice(-MAX_COMANDOS), latidos: outL };
};

export const caducarPendientes = (estado, ahora = Date.now()) => {
  const e = normalizarEstado(estado);
  for (const c of e.comandos) {
    if (c.estado === "pendiente" && (ahora - Number(c.creado || 0)) > CADUCIDAD_MS) {
      c.estado = "caducado";
      c.detalle = c.detalle || "el vigilante no lo recogió a tiempo";
      c.actualizado = ahora;
    }
  }
  return e;
};

export const encolarComando = (estado, bruto, ahora = Date.now()) => {
  const n = normalizarComando(bruto, ahora);
  if (!n.ok) return n;
  const e = caducarPendientes(estado, ahora);
  e.comandos.push(n.comando);
  if (e.comandos.length > MAX_COMANDOS) e.comandos = e.comandos.slice(-MAX_COMANDOS);
  return { ok: true, estado: e, comando: n.comando };
};

export const colaDe = (estado, persona, maquina, ahora = Date.now()) => {
  const e = caducarPendientes(estado, ahora);
  const p = personaNorm(persona);
  const m = maquinaNorm(maquina);
  const pendientes = e.comandos.filter((c) => c.estado === "pendiente" && c.persona === p && c.maquina === m);
  return { estado: e, pendientes };
};

export const aplicarResultado = (estado, bruto, ahora = Date.now()) => {
  const e = caducarPendientes(estado, ahora);
  const id = String((bruto && bruto.id) || "").trim();
  if (!id) return { ok: false, error: "falta el id del comando" };
  const c = e.comandos.find((x) => x.id === id);
  if (!c) return { ok: false, error: "comando no encontrado" };
  const est = String((bruto && bruto.estado) || "").toLowerCase();
  c.estado = est === "hecho" || est === "ok" || est === "abierto" || est === "cerrado" ? "hecho" : "error";
  if (est === "error" || bruto.ok === false) c.estado = "error";
  c.detalle = String((bruto && (bruto.detalle || bruto.error || bruto.mensaje)) || "").slice(0, 400);
  c.actualizado = ahora;
  if (bruto && (bruto.cli != null || bruto.desktop != null || (bruto.resultado && typeof bruto.resultado === "object"))) {
    const r = bruto.resultado || bruto;
    c.resultado = {
      cli: r.cli === true || r.cli === "abierto" ? "abierto" : (r.cli === false || r.cli === "cerrado" ? "cerrado" : String(r.cli || "") || undefined),
      desktop: r.desktop === true || r.desktop === "abierto" ? "abierto" : (r.desktop === false || r.desktop === "cerrado" ? "cerrado" : String(r.desktop || "") || undefined),
    };
  }
  return { ok: true, estado: e, comando: c };
};

export const aplicarLatido = (estado, bruto, ahora = Date.now()) => {
  const n = normalizarLatido(bruto, ahora);
  if (!n.ok) return n;
  const e = caducarPendientes(estado, ahora);
  e.latidos[n.key] = n.latido;
  return { ok: true, estado: e, latido: n.latido };
};

export const resumenPublico = (estado, ahora = Date.now()) => {
  const e = caducarPendientes(estado, ahora);
  return {
    ok: true,
    generado: ahora,
    comandos: e.comandos.map((c) => ({
      id: c.id,
      accion: c.accion,
      persona: c.persona,
      nombre: c.nombre,
      maquina: c.maquina,
      equipo: c.equipo,
      entrega: c.entrega,
      app: c.app,
      sesion: c.sesion,
      estado: c.estado,
      detalle: c.detalle,
      creado: c.creado,
      actualizado: c.actualizado,
      resultado: c.resultado || null,
    })),
    latidos: e.latidos,
  };
};

export const procesoDe = (latidos, persona, maquina) => {
  const key = llaveLatido(persona, maquina);
  if (!key || !latidos || !latidos[key]) return { cli: "desconocido", desktop: "desconocido", ts: 0 };
  const l = latidos[key];
  return { cli: l.cli || "desconocido", desktop: l.desktop || "desconocido", ts: l.ts || 0, sesion: l.sesion, app: l.app };
};

export const bolaProceso = (proceso, entrega) => {
  if (!proceso) return "amarillo";
  const modo = entregaDe(entrega);
  const v = modo === "desktop" ? proceso.desktop : proceso.cli;
  if (v === "abierto") return "verde";
  if (v === "cerrado") return "rojo";
  return "amarillo";
};
