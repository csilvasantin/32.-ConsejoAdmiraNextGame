/** Xpacio FoldPhones (Carlos, 2-ene-2027). Píxeles físicos expresados como ancho × alto. */
export const FP_ID = "foldphones";
export const FP_DISPOSITIVOS = [
  {
    id: "fp-iphone-duo", gemelo: "iphone-duo-fisico", nombre: "iPhone Duo", tipo: "movil",
    canal: "iphone-duo",
    plegada: { ancho: 1398, alto: 2034, orientacion: "vertical" },
    desplegada: { ancho: 2670, alto: 1878, orientacion: "horizontal" },
    player: "https://admira.tv/canal?screen=iphone-duo&fit=contain",
    gemeloUrl: "https://www.ainimation.studio/digital-twins/iphone-duo-fisico/",
    fuente: "https://www.apple.com/iphone-duo/specs/",
  },
  {
    id: "fp-samsung-fold8-ultra", gemelo: "samsung-fold", nombre: "Samsung Galaxy Z Fold8 Ultra", tipo: "movil",
    canal: "samsung-galaxy-fold-8-mupi",
    plegada: { ancho: 1080, alto: 2520, orientacion: "vertical" },
    desplegada: { ancho: 2256, alto: 2504, orientacion: "vertical" },
    player: "https://admira.tv/mando?screen=samsung-galaxy-fold-8-mupi",
    gemeloUrl: "https://www.ainimation.studio/digital-twins/samsung-fold/",
    fuente: "https://www.samsung.com/ie/support/mobile-devices/what-is-the-difference-between-the-galaxy-z-fold8-ultra-and-z-fold8/",
    encargo: 8258,
  },
];
export const fpDispositivo = (x) => FP_DISPOSITIVOS.find((d) =>
  typeof x === "string" ? d.id === x || d.gemelo === x : !!x && d.id === x.id && d.gemelo === x.gemelo) || null;
export const fpResolucion = (r) => r && r.ancho && r.alto ? r.ancho + "×" + r.alto : "por confirmar";

export function xpacioFoldPhones() {
  return {
    id: FP_ID, nombre: "FoldPhones", origen: "flota",
    elementos: FP_DISPOSITIVOS.map((d) => ({
      id: d.id, tipo: d.tipo, nombre: d.nombre, gemelo: d.gemelo,
      resolucion: { ancho: d.desplegada.ancho, alto: d.desplegada.alto },
      orientacion: d.desplegada.orientacion,
    })),
  };
}

function elemento(d, i) {
  return { id: d.id, tipo: "movil", nombre: d.nombre, gemelo: d.gemelo, estadoFold: "abierto",
    resolucion: { ancho: d.desplegada.ancho, alto: d.desplegada.alto }, rot: 0,
    x: i ? 2970 : 0, y: i ? 166 : 0, principal: i === 0 };
}
export function disposicionFoldPhones() {
  return { v: 1, xpace: FP_ID, elementos: FP_DISPOSITIVOS.map(elemento) };
}
/** Los dos móviles registrados están siempre presentes; se conservan sus posiciones. */
export function completarFoldPhones(d) {
  if (!d || d.xpace !== FP_ID) return d;
  if (FP_DISPOSITIVOS.every((p) => d.elementos.some((e) => e.id === p.id && e.gemelo === p.gemelo))) return d;
  const els = d.elementos.filter((e) => !FP_DISPOSITIVOS.some((p) => p.id === e.id));
  FP_DISPOSITIVOS.forEach((p, i) => {
    const actual = d.elementos.find((e) => e.id === p.id && e.gemelo === p.gemelo);
    els.splice(Math.min(i, els.length), 0, actual || elemento(p, i));
  });
  return { ...d, elementos: els };
}
export function cambiarPanelFoldPhones(d, id, panel) {
  const e = d.elementos.find((x) => x.id === id);
  const p = d.xpace === FP_ID && fpDispositivo(e);
  if (!p || !["abierto", "cerrado"].includes(panel)) return d;
  const r = panel === "abierto" ? p.desplegada : p.plegada;
  return { ...d, elementos: d.elementos.map((x) => x.id === id ?
    { ...x, estadoFold: panel, resolucion: { ancho: r.ancho, alto: r.alto }, rot: 0 } : x) };
}

const norm = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
  .trim().replace(/^\//, "").replace(/[.!¡]+$/g, "").replace(/\s+/g, " ");

export function fpUrl(valor) {
  try {
    const u = new URL(String(valor || "").trim());
    if (u.protocol !== "https:" || u.username || u.password) return null;
    if (!u.hostname.includes(".") || /^(localhost|127\.|0\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.)/.test(u.hostname)) return null;
    return u.href;
  } catch { return null; }
}

export function fpOrden(equipo, accion, valor = "") {
  const duo = equipo === "iphone-duo-fisico";
  if (!duo && equipo !== "samsung-fold") return null;
  if (duo) {
    const m = { next: { action: "next" }, prev: { action: "prev" }, pause: { action: "pause" },
      play: { action: "resume" }, mute: { action: "mute" }, unmute: { action: "unmute" },
      captura: { action: "info" }, tv: { action: "fuente-tv" }, win95: { action: "fuente-win95" } };
    if (Object.hasOwn(m, accion)) return { ...m[accion] };
    if (accion === "contenido" && /^[1-9]$/.test(String(valor))) return { action: "key", arg: Number(valor) };
    return null;
  }
  const m = { next: "next", prev: "prev", pause: "pause", play: "play", mute: "audiooff",
    unmute: "audioon", captura: "info-show", standby: "standby", resume: "resume" };
  if (Object.hasOwn(m, accion)) return { cmd: m[accion] };
  if (accion === "contenido" && /^[0-9]{1,3}$/.test(String(valor))) return { cmd: "goto-" + Number(valor) };
  if (accion === "etiqueta") {
    const tag = String(valor).trim().replace(/^#/, "").toLowerCase();
    return /^[a-z0-9_,+-]{0,70}$/.test(tag) ? { cmd: "tag-" + tag } : null;
  }
  if (accion === "girar" && ["0", "90", "180", "270"].includes(String(valor))) return { cmd: "rotation-" + valor };
  if (accion === "url") {
    const u = fpUrl(valor);
    // La cola de admira.tv admite como máximo 80 caracteres; nunca se recorta una URL.
    return u && ("direct " + u).length <= 80 ? { cmd: "direct " + u } : null;
  }
  return null;
}

/** Interpreta solo instrucciones completas e inequívocas. El resto se conserva literalmente. */
export function fpInterpretar(equipo, texto) {
  const original = String(texto || "").trim();
  const t = norm(original).replace(/^(por favor|please),? /, "").replace(/,? (por favor|please)$/, "");
  const alias = {
    next: ["siguiente", "next", "pasa al siguiente", "pasar al siguiente", "contenido siguiente"],
    prev: ["anterior", "prev", "previous", "vuelve al anterior", "contenido anterior"],
    pause: ["pausa", "pausar", "pausa el video", "pausar el video", "pause"],
    play: ["reanuda", "reanudar", "continua", "continuar", "play", "resume", "reproduce"],
    mute: ["silencia", "silenciar", "silencio", "silencia el movil", "silenciar el movil", "quita el sonido", "quitar el sonido", "mute"],
    unmute: ["activa el sonido", "activar el sonido", "activar sonido", "dar sonido", "unmute"],
    captura: ["captura", "haz una captura", "hacer una captura", "captura de pantalla", "screenshot"],
  };
  for (const [accion, lista] of Object.entries(alias)) if (lista.includes(t)) return { accion, valor: '' };
  let m = /^(?:reproduce|reproducir|pon|play) (?:el )?(?:contenido|elemento|posicion|tecla) #?([0-9]{1,3})$/.exec(t);
  if (m) return { accion: "contenido", valor: equipo === "samsung-fold" ? String(Number(m[1]) - 1) : m[1] };
  m = /^#([a-z0-9_,+-]+)$/.exec(t);
  if (m && equipo === "samsung-fold") return { accion: "etiqueta", valor: m[1] };
  m = /^(?:etiqueta|tag|reproduce la etiqueta|reproducir la etiqueta|reproduce) ?#([a-z0-9_,+-]+)$/.exec(t) ||
      /^(?:etiqueta|tag)[ :-] ?([a-z0-9_,+-]+)$/.exec(t);
  if (m && equipo === "samsung-fold") return { accion: "etiqueta", valor: m[1] };
  m = /^(?:gira|girar|rotar|rotation)(?: a)? (0|90|180|270)(?: ?(?:grados|°))?$/.exec(t);
  if (m) return { accion: "girar", valor: m[1] };
  m = /^(?:(?:abre|abrir|open) )?((?:https?):\/\/\S+)$/i.exec(original);
  if (m) return { accion: "url", valor: m[1] };
  return null;
}
const valorVacio = "";
