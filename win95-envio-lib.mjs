/**
 * win95-envio-lib.mjs — «Nuevo mensaje» de la Bandeja de admira.live/windows95: elegir DeepAgent, EQUIPO donde
 * se ejecuta y MODO (CLI o Desktop App), con el estado vivo de cada equipo y la decisión de «abrir si está cerrada»
 * (Carlos t1480u, 01-12-2026 20:15 Madrid). Funciones PURAS y sin imports: las usan el navegador, el servidor y los tests.
 *
 * Qué se puede abrir de verdad (t1481, Carlos 01-12-2026 20:41: lanzador en los Mac sin robar el foco):
 *  · Desktop App: acción «deepagentapp» del relay de FleetControl (`open -g -a Claude|Codex`, en segundo plano, y nada
 *    si ya está abierta; fleet-control/deepagent-app.js). Solo macOS; en Windows (AdmiraNeXT01-05) no existe.
 *  · CLI: acción «deepagentcli» del relay: sesión tmux nueva y desacoplada deepagent-<agente>-cli con `claude` o `codex`
 *    en el directorio de trabajo del agente. Reutiliza sesiones; Terminal solo con consola propia desbloqueada e inactiva 120 s. Antes de pedirla,
 *    la web comprueba con los latidos que el agente no corra ya en OTRO equipo (un agente corre en un solo sitio).
 *  · En ambos casos el encargo lleva «[entrega] … abrir_si_cerrada=si|no» y la orden en el texto.
 */

/** Los 13 equipos (mismos id que win95-equipos-lib.mjs). maquina = target_machine del bot-inbox. */
export const EQUIPOS_ELEGIBLES = [
  { id: "macstudio", etiqueta: "MacStudio", maquina: "macstudio", so: "macos", grupo: "Lab AdmiraNeXT" },
  { id: "macmini", etiqueta: "MacMini", maquina: "macmini", so: "macos", grupo: "Lab AdmiraNeXT" },
  { id: "mbp14", etiqueta: "MacBookPro14", maquina: "macbookpronegro14", so: "macos", grupo: "Portátiles" },
  { id: "mbp16", etiqueta: "MacBookPro16", maquina: "macbookpro16", so: "macos", grupo: "Portátiles" },
  { id: "admiranext01", etiqueta: "AdmiraNeXT01", maquina: "admiranext01", so: "windows", grupo: "Planeta" },
  { id: "admiranext02", etiqueta: "AdmiraNeXT02", maquina: "admiranext02", so: "windows", grupo: "Planeta" },
  { id: "admiranext03", etiqueta: "AdmiraNeXT03", maquina: "admiranext03", so: "windows", grupo: "Planeta" },
  { id: "admiranext04", etiqueta: "AdmiraNeXT04", maquina: "admiranext04", so: "windows", grupo: "Planeta" },
  { id: "admiranext05", etiqueta: "AdmiraNeXT05", maquina: "admiranext05", so: "windows", grupo: "Planeta" },
  { id: "mbarosa", etiqueta: "MacBookAirRosa", maquina: "macbookairrosa", so: "macos", grupo: "MacBook Air" },
  { id: "mbacrema", etiqueta: "MacBookAirCrema", maquina: "macbookaircrema", so: "macos", grupo: "MacBook Air" },
  { id: "mbaplata", etiqueta: "MacBookAirPlata", maquina: "macbookairplata", so: "macos", grupo: "MacBook Air" },
  { id: "mbaazul", etiqueta: "MacBookAirAzul", maquina: "macbookairazul", so: "macos", grupo: "MacBook Air" },
];
export const equipoElegible = (id) => {
  const k = String(id || "").trim().toLowerCase();
  return EQUIPOS_ELEGIBLES.find((e) => e.id === k || e.maquina === k) || null;
};

export const AGENTES_ENVIO = [
  { id: "trinity", nombre: "Trinity", app: "codex" },
  { id: "neo", nombre: "Neo", app: "claude" },
  { id: "morfeo", nombre: "Morfeo", app: "claude" },
  { id: "oraculo", nombre: "Oráculo", app: "codex" },
];
export const agenteEnvio = (id) => AGENTES_ENVIO.find((a) => a.id === String(id || "").toLowerCase()) || null;
export const MODOS_ENVIO = [{ id: "cli", nombre: "CLI" }, { id: "desktop", nombre: "Desktop App" }];
export const nombreModoEnvio = (m) => (String(m || "").toLowerCase() === "desktop" ? "Desktop App" : "CLI");
export const NOMBRE_APP = { claude: "Claude", codex: "Codex" };
/** Motor (nombre de runtime en el latido) de cada app. */
const RUNTIME_DE_APP = { claude: "Claude", codex: "Codex" };

/** Estado de un equipo según /api/win95/equipos: { estado, haceS, agentes, runtimes } (sin dato si no hay lectura). */
export function estadoEquipo(equipoId, datos) {
  const lista = datos && Array.isArray(datos.equipos) ? datos.equipos : null;
  if (!lista) return { estado: "sin-lectura", haceS: null, agentes: [], runtimes: [] };
  const e = lista.find((x) => x && x.id === equipoId);
  if (!e) return { estado: "sin-dato", haceS: null, agentes: [], runtimes: [] };
  return { estado: e.estado || "sin-dato", haceS: e.haceS == null ? null : e.haceS, agentes: e.agentes || [], runtimes: e.runtimes || [] };
}

export function haceTexto(s) {
  if (s == null) return "";
  const n = Number(s);
  if (!Number.isFinite(n)) return "";
  if (n < 90) return "hace " + Math.max(1, Math.round(n)) + " s";
  if (n < 5400) return "hace " + Math.round(n / 60) + " min";
  if (n < 172800) return "hace " + Math.round(n / 3600) + " h";
  return "hace " + Math.round(n / 86400) + " d";
}

/** Texto de la opción del desplegable «Equipo»: marca de estado vivo + nombre. */
export function etiquetaOpcionEquipo(equipo, est, desactivadoHerramientas) {
  const e = est || { estado: "sin-lectura" };
  const marca = e.estado === "en-linea" ? "● " : e.estado === "fuera" ? "○ " : "◌ ";
  const txt = e.estado === "en-linea" ? "en línea" : e.estado === "fuera" ? "fuera de línea" : e.estado === "sin-dato" ? "sin dato" : "estado sin leer";
  return marca + equipo.etiqueta + " — " + txt + (desactivadoHerramientas ? " · apagado en Herramientas" : "");
}

/** ¿La app de escritorio del agente está abierta en ese equipo? true / false / null (no se sabe). */
export function appAbierta(equipoId, agenteId, datos) {
  const a = agenteEnvio(agenteId);
  const est = estadoEquipo(equipoId, datos);
  if (!a || est.estado !== "en-linea") return null;
  const motor = RUNTIME_DE_APP[a.app];
  return est.runtimes.some((r) => r && r.runtime === motor && r.superficie === "desktop");
}

const sinTilde = (x) => String(x || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
/** Equipos en línea donde late ese agente (por nombre, sin tildes). */
export function equiposDondeLate(agenteId, datos) {
  const a = agenteEnvio(agenteId);
  const lista = datos && Array.isArray(datos.equipos) ? datos.equipos : [];
  if (!a) return [];
  return lista.filter((x) => x && x.estado === "en-linea" && (x.agentes || []).some((n) => sinTilde(n) === sinTilde(a.nombre))).map((x) => x.id);
}

/**
 * Qué hará el navegador al enviar. accion: "abrir-app" (relay «deepagentapp»), "abrir-cli" (relay «deepagentcli»)
 * o "nada" (ya abierta/ya corre, no se pidió, o no se puede). No toca nada por sí misma.
 */
export function decidirApertura({ agente, equipo, modo, abrir, datos } = {}) {
  const a = agenteEnvio(agente), e = equipoElegible(equipo);
  if (!a || !e) return { accion: "nada", motivo: "destino no válido" };
  const m = String(modo || "").toLowerCase() === "desktop" ? "desktop" : "cli";
  if (abrir === false) return { accion: "nada", motivo: "has desmarcado «abrir si está cerrada»" };
  if (e.so !== "macos") return { accion: "nada", motivo: e.etiqueta + " es Windows: el lanzador de la flota solo abre " + (m === "cli" ? "la CLI" : "apps") + " en macOS; el encargo lleva la orden «abrir si cerrada»" };
  const est = estadoEquipo(e.id, datos);
  if (est.estado === "fuera" || est.estado === "sin-dato") {
    return { accion: "nada", motivo: e.etiqueta + " está " + (est.estado === "fuera" ? "fuera de línea" : "sin dato") + ": no se puede abrir " + (m === "cli" ? "la CLI" : "la app") + " ahora; el encargo queda pendiente" };
  }
  if (m === "cli") {
    const donde = equiposDondeLate(a.id, datos);
    const aqui = donde.includes(e.id), otros = donde.filter((x) => x !== e.id).map((x) => (equipoElegible(x) || { etiqueta: x }).etiqueta);
    if (aqui) return { accion: "nada", motivo: a.nombre + " ya corre en " + e.etiqueta + ": su sesión recoge el encargo (no se abre otra)" };
    if (otros.length) return { accion: "nada", motivo: a.nombre + " ya corre en " + otros.join(", ") + ": un agente corre en un solo sitio, no se abre otra CLI en " + e.etiqueta };
    return { accion: "abrir-cli", relay: "deepagentcli", app: a.app, arg: "abrir:" + a.id, maquina: e.maquina, sesion: "deepagent-" + a.id + "-cli",
      motivo: "se abrirá la CLI de " + a.nombre + " (" + a.app + ") en tmux deepagent-" + a.id + "-cli, visible en Terminal si lleva 2 minutos sin actividad y está desbloqueado; si no, en segundo plano, sin duplicar sesiones en " + e.etiqueta };
  }
  const abierta = appAbierta(e.id, a.id, datos);
  if (abierta === true) return { accion: "nada", abierta: true, motivo: NOMBRE_APP[a.app] + " ya está abierta en " + e.etiqueta };
  return { accion: "abrir-app", relay: "deepagentapp", app: a.app, arg: "abrir:" + a.app, maquina: e.maquina, abierta, motivo: (abierta === false ? NOMBRE_APP[a.app] + " no aparece abierta en " + e.etiqueta : "no se sabe si " + NOMBRE_APP[a.app] + " está abierta en " + e.etiqueta) + ": se abrirá en segundo plano (sin robar el foco)" };
}

/** Pista bajo el selector: estado vivo del equipo y qué pasará con la app o la CLI. Una línea. */
export function pistaEnvio({ agente, equipo, modo, abrir, datos } = {}) {
  const a = agenteEnvio(agente), e = equipoElegible(equipo);
  if (!a || !e) return "Elige DeepAgent, equipo y modo.";
  const est = estadoEquipo(e.id, datos);
  const partes = [];
  if (est.estado === "en-linea") {
    partes.push(e.etiqueta + " en línea" + (est.agentes.length ? " · late: " + est.agentes.join(", ") : " · sin agentes con latido"));
    if (est.agentes.length && !est.agentes.includes(a.nombre)) partes.push(a.nombre + " no late aquí: el encargo esperará a que lo recoja un vigilante");
  } else if (est.estado === "fuera") partes.push(e.etiqueta + " fuera de línea " + haceTexto(est.haceS) + ": el encargo quedará pendiente hasta que vuelva");
  else if (est.estado === "sin-dato") partes.push(e.etiqueta + ": sin dato del equipo; el encargo quedará pendiente");
  else partes.push("estado de los equipos sin leer");
  const ap = decidirApertura({ agente, equipo, modo, abrir, datos });
  partes.push(ap.motivo.charAt(0).toUpperCase() + ap.motivo.slice(1));
  return partes.join(" · ");
}

/** Cómo trabaja un encargo: DeepAgent (Desktop App) o subAgente (CLI).
 *  Trinity en app de escritorio → «Trinity · MacStudio · Desktop App».
 *  Trinity por CLI → «subTrinity · MacStudio · CLI». Carlos t486u, 02-12-2026. */
export function nombreInterfaz(modo) {
  return String(modo || "").toLowerCase() === "desktop" ? "Desktop App" : "CLI";
}
function nombreBaseAgente(agenteONombre) {
  const k = String(agenteONombre || "").trim();
  if (!k) return "";
  const low = k.toLowerCase();
  const a = agenteEnvio(k) || AGENTES_ENVIO.find((x) => x.nombre.toLowerCase() === low || ("sub" + x.nombre).toLowerCase() === low);
  if (a) return a.nombre;
  return k.replace(/^sub/i, "") || k;
}
export function nombreAgenteTrabajo(agenteONombre, modo) {
  const nom = nombreBaseAgente(agenteONombre);
  if (!nom) return "";
  return String(modo || "").toLowerCase() === "desktop" ? nom : "sub" + nom;
}
export function etiquetaTrabajo({ agente, nombre, equipo, entrega, modo } = {}) {
  const m = entrega || modo;
  const e = typeof equipo === "object" && equipo && equipo.etiqueta ? equipo : (equipoElegible(equipo) || { etiqueta: String(equipo || "") });
  const nom = nombre || nombreBaseAgente(agente);
  if (!nom || !e.etiqueta) return "";
  return `${nombreAgenteTrabajo(nom, m)} · ${e.etiqueta} · ${nombreInterfaz(m)}`;
}
export function entregaDeTexto(texto) {
  const m = String(texto || "").match(/\[entrega\][^\n]*\bmodo=(desktop|cli)\b/i);
  return m && m[1].toLowerCase() === "desktop" ? "desktop" : "cli";
}
