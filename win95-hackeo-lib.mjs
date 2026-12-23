/**
 * Hackeo de AdmiraNeXT: control desde el lanzador (p. ej. el MBP16) y vista a pantalla completa
 * en cada AdmiraNeXT01–05 (Carlos t1297u, 3-dic-2026).
 *
 *   · El lanzador (windows95/hackeo-control.html) enseña la parrilla de las cinco pantallas y manda
 *     velocidad, pausa y proyecto de cada una a /api/win95/hackeo (solo con sesión).
 *   · Cada AdmiraNeXT consulta ese estado cada pocos segundos y, si hay un hackeo activo, abre su vista
 *     a pantalla completa DENTRO de Win95 (columna central) con el código de SU proyecto principal.
 *     Esc la cierra y deja el escritorio de Win95.
 *
 * PROYECTO PRINCIPAL POR EQUIPO (valor por defecto documentado, editable desde el lanzador):
 * no existe un censo de «proyecto principal» para los PC de Planeta; se usa la regla ya vigente del
 * hackeo desde el 7-oct-2026 («los 5 proyectos Admira van a los 5 primeros ordenadores, en orden»):
 *   01 → admira.studio · 02 → admira.store · 03 → admira.tv · 04 → admira.app · 05 → admira.biz
 * Cambiar un equipo en el lanzador lo guarda en el estado compartido; este mapa solo es el punto de partida.
 *
 * Sin secretos: el estado solo lleva velocidad, claves de proyecto y marcas de tiempo. El código que se
 * enseña sale del corpus público ya filtrado de secretos (tools/hackeo-corpus.py) y aquí, además, se
 * enmascaran IPs y MACs y se descarta cualquier línea con pinta de clave.
 */
export const KEY_HACKEO = "win95:hackeo";
export const VERSION = 1;
export const PCS = Object.freeze(["01", "02", "03", "04", "05"]);
export const VELOCIDADES = Object.freeze([1, 10, 50, 100, 1000]);
export const MS_POR_CARACTER = 28;          // a ×1: ~36 caracteres por segundo
export const ACTIVO_MAX_MS = 6 * 3600 * 1000; // un hackeo olvidado se apaga solo a las 6 h sin órdenes
export const VIVO_MS = 20000;               // un equipo cuenta como conectado si latió hace menos
export const PROYECTO_PRINCIPAL_PC = Object.freeze({ "01": "studio", "02": "store", "03": "tv", "04": "app", "05": "biz" });
export const PROYECTOS = Object.freeze({
  studio: "admira.studio", store: "admira.store", tv: "admira.tv", app: "admira.app", biz: "admira.biz",
  pixeria: "pixeria.com", xpaceos: "xpaceos.com", clearchannel: "clearchannel.tv", yokup: "yokup.com",
  admiranext: "admiranext.com", ainimation: "ainimation.studio", digitalavatar: "digitalavatar.ai",
  admiralive: "admira.live", farm: "admira.farm",
});

/** Niveles de programación (Carlos t1305u): código real o su representación en Go (alto), Rust (sistemas) o ensamblador (bajo). */
export const NIVELES = Object.freeze(["original", "go", "rust", "asm"]);
export const nivelValido = (n) => NIVELES.includes(String(n));
export const normalizarNivel = (n) => (nivelValido(n) ? String(n) : "original");
export const normalizarPc = (v) => {
  const d = String(v == null ? "" : v).replace(/^admiranext/i, "").replace(/[^0-9]/g, "");
  const n = d.length === 1 ? "0" + d : d;
  return PCS.includes(n) ? n : "";
};
export const claveProyecto = (v) => {
  const k = String(v == null ? "" : v).toLowerCase().replace(/[^a-z0-9]/g, "");
  return /^[a-z0-9]{2,20}$/.test(k) && Object.prototype.hasOwnProperty.call(PROYECTOS, k) ? k : "";
};
export const nombreProyecto = (k) => PROYECTOS[k] || String(k || "");
export const velocidadValida = (v) => VELOCIDADES.includes(Number(v));

export function estadoVacio() {
  return {
    v: VERSION, activo: false, sesion: "", velocidad: 1, pausa: false, modo: "codigo", pantallaCompleta: false,
    pcs: PCS.slice(), proyectos: { ...PROYECTO_PRINCIPAL_PC }, at: 0, by: "", latidos: {},
    nivel: "original", niveles: {},
  };
}

export function normalizarEstado(e) {
  const b = estadoVacio();
  if (!e || typeof e !== "object") return b;
  const proyectos = { ...PROYECTO_PRINCIPAL_PC };
  if (e.proyectos && typeof e.proyectos === "object") {
    for (const pc of PCS) { const k = claveProyecto(e.proyectos[pc]); if (k) proyectos[pc] = k; }
  }
  const pcs = Array.isArray(e.pcs) ? [...new Set(e.pcs.map(normalizarPc).filter(Boolean))] : b.pcs;
  const latidos = {};
  if (e.latidos && typeof e.latidos === "object") {
    for (const pc of PCS) { const t = Number(e.latidos[pc]); if (Number.isFinite(t) && t > 0) latidos[pc] = t; }
  }
  const niveles = {};
  if (e.niveles && typeof e.niveles === "object") for (const pc of PCS) if (nivelValido(e.niveles[pc])) niveles[pc] = String(e.niveles[pc]);
  return {
    v: VERSION,
    nivel: normalizarNivel(e.nivel), niveles,
    activo: e.activo === true,
    sesion: /^[a-z0-9]{3,16}$/.test(String(e.sesion || "")) ? String(e.sesion) : "",
    velocidad: velocidadValida(e.velocidad) ? Number(e.velocidad) : 1,
    pausa: e.pausa === true,
    modo: "codigo",
    pantallaCompleta: e.pantallaCompleta === true,
    pcs: pcs.length ? pcs : b.pcs,
    proyectos,
    at: Number(e.at) > 0 ? Number(e.at) : 0,
    by: String(e.by || "").replace(/[^\p{L}\p{N} ._-]/gu, "").slice(0, 40),
    latidos,
  };
}

/**
 * Aplica una orden al estado. Órdenes: lanzar {pcs?}, parar, velocidad {velocidad}, pausa {pausa},
 * proyecto {pc, proyecto}, latido {pc} (un AdmiraNeXT dice que está escuchando).
 * Devuelve { ok, estado } o { ok:false, error }.
 */
export function aplicarOrden(estado, orden, ahora = Date.now(), quien = "") {
  const e = normalizarEstado(estado);
  const o = orden && typeof orden === "object" ? orden : {};
  const accion = String(o.accion || "").toLowerCase();
  const sello = { at: ahora, by: String(quien || "").slice(0, 40) };
  if (accion === "latido") {
    const pc = normalizarPc(o.pc);
    if (!pc) return { ok: false, error: "equipo fuera de la lista" };
    return { ok: true, estado: { ...e, latidos: { ...e.latidos, [pc]: ahora } } };
  }
  if (accion === "lanzar") {
    let pcs = e.pcs;
    if (Array.isArray(o.pcs) && o.pcs.length) {
      pcs = [...new Set(o.pcs.map(normalizarPc).filter(Boolean))];
      if (!pcs.length) return { ok: false, error: "ningún equipo válido" };
    } else pcs = PCS.slice();
    if (e.activo && Array.isArray(o.pcs) && o.pcs.length) pcs = [...new Set([...e.pcs, ...pcs])];   // lanzar uno más no para a los demás
    const pantallaCompleta = o.pantallaCompleta !== undefined ? o.pantallaCompleta === true : e.pantallaCompleta;
    const velocidad = o.velocidad !== undefined && velocidadValida(o.velocidad) ? Number(o.velocidad) : e.velocidad;
    return { ok: true, estado: { ...e, ...sello, activo: true, pausa: false, pcs, pantallaCompleta, velocidad, sesion: Math.floor(ahora / 1000).toString(36) } };
  }
  if (accion === "parar") {
    // Sin «pcs» (o con los 5): para todos. Con una lista: solo esos equipos; el resto sigue en bucle.
    if (Array.isArray(o.pcs) && o.pcs.length) {
      const fuera = new Set(o.pcs.map(normalizarPc).filter(Boolean));
      if (!fuera.size) return { ok: false, error: "ningún equipo válido" };
      const quedan = e.pcs.filter((pc) => !fuera.has(pc));
      if (quedan.length) return { ok: true, estado: { ...e, ...sello, pcs: quedan } };
    }
    return { ok: true, estado: { ...e, ...sello, activo: false, pausa: false } };
  }
  if (accion === "velocidad") {
    if (!velocidadValida(o.velocidad)) return { ok: false, error: "velocidad no válida (" + VELOCIDADES.map((v) => "×" + v).join(", ") + ")" };
    return { ok: true, estado: { ...e, ...sello, velocidad: Number(o.velocidad), pausa: false } };
  }
  if (accion === "nivel") {
    // Sin «pc»: el nivel vale para los 5 equipos y el lanzador (y borra los ajustes por equipo). Con «pc»: solo ese equipo
    // («heredar» = vuelve al nivel de todos).
    if (o.pc !== undefined && o.pc !== null && o.pc !== "") {
      const pc = normalizarPc(o.pc);
      if (!pc) return { ok: false, error: "equipo fuera de la lista" };
      const niveles = { ...e.niveles };
      if (String(o.nivel) === "heredar") delete niveles[pc];
      else if (nivelValido(o.nivel)) niveles[pc] = String(o.nivel);
      else return { ok: false, error: "nivel no válido (" + NIVELES.join(", ") + ")" };
      return { ok: true, estado: { ...e, ...sello, niveles } };
    }
    if (!nivelValido(o.nivel)) return { ok: false, error: "nivel no válido (" + NIVELES.join(", ") + ")" };
    return { ok: true, estado: { ...e, ...sello, nivel: String(o.nivel), niveles: {} } };
  }
  if (accion === "pausa") return { ok: true, estado: { ...e, ...sello, pausa: o.pausa === true } };
  if (accion === "pantalla") return { ok: true, estado: { ...e, ...sello, pantallaCompleta: o.pantallaCompleta === true } };
  if (accion === "proyecto") {
    const pc = normalizarPc(o.pc), k = claveProyecto(o.proyecto);
    if (!pc) return { ok: false, error: "equipo fuera de la lista" };
    if (!k) return { ok: false, error: "proyecto no válido" };
    return { ok: true, estado: { ...e, ...sello, proyectos: { ...e.proyectos, [pc]: k } } };
  }
  return { ok: false, error: "orden desconocida" };
}

/** Lo que ve el navegador: sin quién exacto salvo el nombre, y con el estado de conexión de cada PC. */
export function resumenPublico(estado, ahora = Date.now()) {
  const e = normalizarEstado(estado);
  const conectados = {};
  for (const pc of PCS) {
    const t = e.latidos[pc] || 0;
    conectados[pc] = { vivo: t > 0 && ahora - t < VIVO_MS, haceS: t ? Math.max(0, Math.round((ahora - t) / 1000)) : null };
  }
  return {
    ok: true, version: VERSION, activo: e.activo && ahora - e.at < ACTIVO_MAX_MS, sesion: e.sesion, velocidad: e.velocidad, pausa: e.pausa, modo: e.modo, pantallaCompleta: e.pantallaCompleta === true, nivel: e.nivel, niveles: e.niveles, nivelesValidos: NIVELES,
    pcs: e.pcs, proyectos: e.proyectos, nombres: Object.fromEntries(PCS.map((pc) => [pc, nombreProyecto(e.proyectos[pc])])),
    velocidades: VELOCIDADES, at: e.at, by: e.by, conectados,
  };
}

// ---------- Código que se enseña: nada de IPs, MACs ni claves ----------
const RE_IPV4 = /\b(?:25[0-5]|2[0-4]\d|1?\d?\d)(?:\.(?:25[0-5]|2[0-4]\d|1?\d?\d)){3}\b/g;
const RE_MAC = /\b[0-9a-fA-F]{2}(?:[:-][0-9a-fA-F]{2}){5}\b/g;
const RE_TAILNET = /\b[\w-]+(?:\.[\w-]+)*\.ts\.net\b/gi;
const RE_SECRETO = new RegExp([
  "-----BEGIN [A-Z ]*(PRIVATE KEY|CERTIFICATE)",
  "\\bsk-[A-Za-z0-9_-]{16,}", "\\bAKIA[0-9A-Z]{16}\\b", "\\b(ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{20,}", "github_pat_[A-Za-z0-9_]{20,}",
  "\\bxox[abprs]-[A-Za-z0-9-]{10,}", "\\bAIza[0-9A-Za-z_-]{30,}", "\\beyJ[A-Za-z0-9_-]{8,}\\.[A-Za-z0-9_-]{8,}\\.",
  "(?:api[_-]?key|apikey|secret|token|passw(?:or)?d|pwd|bearer|authorization|private[_-]?key|client[_-]?secret|access[_-]?key)[\"']?\\s*[:=]\\s*[\"'`]?[^\"'`\\s,;)]{6,}",
  "bearer\\s+[A-Za-z0-9._~+/-]{16,}", "\\b[0-9a-fA-F]{32,}\\b", "[A-Za-z0-9+/_-]{40,}={0,2}",
].join("|"), "i");

/** Devuelve la línea lista para enseñar, o null si hay que descartarla. */
export function lineaSegura(linea) {
  let l = String(linea == null ? "" : linea).replace(/\t/g, "  ").replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, "").replace(/\s+$/, "");
  if (!l.trim()) return null;
  if (RE_SECRETO.test(l)) return null;
  l = l.replace(RE_MAC, "00:00:00:00:00:00").replace(RE_IPV4, "0.0.0.0").replace(RE_TAILNET, "host.invalid");
  return l.slice(0, 160);
}

/** Aplana un proyecto del corpus ({files:[{path,lines}]}) en líneas seguras, con una cabecera por fichero. */
export function lineasDeProyecto(pj, max = 4000) {
  const out = [];
  const ficheros = pj && Array.isArray(pj.files) ? pj.files : [];
  for (const f of ficheros) {
    if (!f || !Array.isArray(f.lines)) continue;
    out.push("// ─── " + String(f.path || "").replace(/[^\w ./@+-]/g, "").slice(0, 100) + " ───");
    for (const l of f.lines) { const s = lineaSegura(l); if (s !== null) out.push(s); if (out.length >= max) return out; }
    out.push("");
  }
  return out;
}

/** Rótulo ASCII (3 filas) del corpus, también filtrado. */
export const rotuloSeguro = (pj) => (pj && Array.isArray(pj.banner) ? pj.banner.slice(0, 3).map((f) => String(f).replace(/[^\u2580-\u259f .#_|\\/-]/g, " ").slice(0, 120)) : []);

/**
 * Máquina de teclear (pura, sin DOM): consume caracteres de una lista de líneas, en bucle, y dice qué se
 * ve. El tiempo lo pone quien la usa: tecleo(dtMs × velocidad) → caracteres según MS_POR_CARACTER.
 */
export function crearTeclador(lineas, { inicio = 0 } = {}) {
  const L = Array.isArray(lineas) && lineas.length ? lineas : [""];
  let li = ((inicio % L.length) + L.length) % L.length, ci = 0, total = 0, acc = 0, vueltas = 0, enPasada = 0;
  const hechas = [];
  return {
    get total() { return total; },
    get lineaActual() { return li; },
    /** Veces que la secuencia ha llegado al final y ha vuelto a empezar (bucle sin fin hasta Esc o Parar). */
    get vueltas() { return vueltas; },
    teclear(dtMs, velocidad = 1) {
      if (!(dtMs > 0) || !(velocidad > 0)) return 0;
      acc += (dtMs * velocidad) / MS_POR_CARACTER;
      let n = Math.floor(acc); acc -= n;
      const consumido = n;
      while (n > 0) {
        const linea = L[li], resto = linea.length - ci;
        if (n <= resto) { ci += n; n = 0; break; }
        n -= resto + 1;
        hechas.push(linea); total++; enPasada++;
        if (hechas.length > 600) hechas.splice(0, hechas.length - 300);
        ci = 0;
        if (li + 1 >= L.length) { li = 0; vueltas++; hechas.length = 0; enPasada = 0; }   // fin de la secuencia → vuelve a empezar
        else li++;
      }
      return consumido;
    },
    /** Últimas `filas` líneas (las tecleadas y la que se está tecleando), con numeral BASIC de 10 en 10. */
    texto(filas, numerar = true) {
      const vis = hechas.slice(Math.max(0, hechas.length - Math.max(1, filas - 1)));
      const primero = enPasada - vis.length;
      const filasTxt = vis.map((l, i) => (numerar ? String((primero + i + 1) * 10).padStart(6, " ") + "  " : "") + l);
      filasTxt.push((numerar ? String((enPasada + 1) * 10).padStart(6, " ") + "  " : "") + L[li].slice(0, ci));
      return filasTxt.join("\n");
    },
  };
}
