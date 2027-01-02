/** Despertar Mix: destinos fijos, confirmación por telemetría y textos ES/EN. */
import { MIX_DISPOSITIVOS } from "./win95-xpaceos-mix.mjs";

export const API_DESPERTAR = "/api/win95/xpaceos-despertar-mix";
export const ESPERA_DESPERTAR = 120000;
export const ESPERA_NUBE = 20000;
export const IDS_DESPERTAR = MIX_DISPOSITIVOS.map(d => d.id);
export const COLORES_DESPERTAR = Object.freeze({ pendiente: "#ffffff", iniciando: "#ff4d4d", descargando: "#ff4d4d", listo: "#00ff00", fallo: "#ffffff" });

export function planDespertar(d) {
  if (d.id === "mix-mbp14") return [
    { via: "mac", screen: "macbookpronegro14-vigilante", cmd: "start" },
  ];
  if (d.id === "mix-fold5" || d.id === "mix-fold8") {
    const plan = [
      { via: "nube", screen: d.canal, cmd: "wake" },
      { via: "player", screen: d.canal, cmd: "resume", respaldo: true },
    ];
    if (d.id === "mix-fold8") {
      plan.push({ via: "player", screen: "fold-carlos-pruebas", cmd: "resume", respaldo: true });
      plan.push({ via: "usb", equipo: "samsung-fold", respaldo: true });
    }
    plan.push({ via: "navegador", screen: d.canal, respaldo: true });
    return plan;
  }
  return [];
}

export const limpiarId = v => String(v ?? "").replace(/^(?:stock-|default:)/, "");
export function textoSeguro(v, n = 140) {
  if (typeof v !== "string") return "";
  return v.replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g, "[ip]")
    .replace(/\b(?:[0-9a-f]{2}[:-]){5}[0-9a-f]{2}\b/gi, "[mac]")
    .trim().slice(0, n);
}
export function tiempoMix(v) {
  const n = typeof v === "number" ? v : typeof v === "string" && v ? (/^[0-9]+([.][0-9]+)?$/.test(v) ? Number(v) : Date.parse(v)) : 0;
  return Number.isFinite(n) && n > 0 ? (n < 1e11 ? n * 1000 : n) : 0;
}

/** Solo confirma una pieza visible, en reproducción y comunicada por el propio dispositivo. */
export function lecturaMix(canal, raw, censo, ahora) {
  const c = Array.isArray(censo?.screens) ? censo.screens.find(x => x?.screen === canal) : null;
  const it = raw?.item || {};
  const disp = raw?.device?.display || {};
  let visto = tiempoMix(raw?.lastSeen);
  if (c) {
    const cv = Number.isFinite(c.age_seconds) && c.age_seconds >= 0 ? ahora - c.age_seconds * 1000 : tiempoMix(c.last_seen);
    if (c.online !== false && cv > visto) {
      if (!c.showing_id || limpiarId(c.showing_id) === limpiarId(it.id)) visto = cv;
    }
  }
  const id = limpiarId(it.id), titulo = textoSeguro(it.title || "");
  const bucle = Number(it.sinc?.bucle?.num) || 0;
  const tipo = String(it.type || "").toLowerCase();
  const modo = String(disp.mode || it.mode || raw?.mode || "").toLowerCase();
  const protector = disp.screensaver === true || raw?.screensaver === true || /screensaver|protector|consejeros/.test(modo) || /screensaver/.test(tipo);
  const oculto = it.visible === false || disp.visible === false || disp.hidden === true;
  const pausa = raw?.standby === true || disp.playbackPaused === true || it.playback?.paused === true ||
    ["paused", "stopped", "ended"].includes(it.playback?.state);
  const login = /^(login|blank|error)$/.test(tipo) || /^(login|iniciar sesión|inicia sesión|sign in)$/i.test(titulo);
  const error = raw?.health?.ok === false || ["error", "failed"].includes(raw?.health?.status);
  const pl = it.playlist || {};
  const descargando = ["downloading", "loading", "buffering"].includes(it.playback?.state) ||
    (Number(pl.total) > 0 && pl.ready != null && Number(pl.ready) === 0) ||
    (it.cached === false);
  const contenido = !!(id || titulo || bucle);
  const fresco = !!visto && visto <= ahora + 5000 && ahora - visto <= 120000;
  let estado = "iniciando";
  if (protector) estado = "protector";
  else if (pausa) estado = "pausa";
  else if (oculto) estado = "oculto";
  else if (login || error) estado = "sincontenido";
  else if (descargando) estado = "descargando";
  else if (contenido) estado = "listo";
  return { canal, visto, fresco, id, titulo, estado };
}

export function elegirLectura(lecturas, inicio = 0, yaEmitia = false) {
  const validas = lecturas.filter(x => x.fresco && (x.visto >= inicio - 3000 || yaEmitia));
  return validas.find(x => x.estado === "listo") ||
    [...validas].sort((a, b) => b.visto - a.visto)[0] || null;
}

export function detectorMix({ ua = "", model = "", asociacion = "", plegables = "", pc = "" } = {}) {
  if (asociacion === "ninguno") return null;
  if (["mix-fold5", "mix-fold8"].includes(asociacion)) return asociacion;
  if (/Android/i.test(ua)) {
    const s = model + " " + ua;
    if (/SM-F946/i.test(s)) return "mix-fold5";
    if (plegables === "samsung-fold") return "mix-fold8";
    if (/SM-F(?:958|9[6-9]\d)|Galaxy Z Fold ?8/i.test(s)) return "mix-fold8";
    return null;
  }
  if (pc === "mbp14") return "mix-mbp14";
  return null;
}

const TEXTOS = {
  boton: ["Despertar Mix", "Wake Mix"],
  ayuda: ["Abre admira.tv a pantalla completa en el MBP14 y los dos Fold", "Opens admira.tv fullscreen on the MBP14 and both Folds"],
  pendiente: ["Sin iniciar", "Not started"],
  iniciando: ["Despertando…", "Waking up…"],
  descargando: ["Descargando contenido…", "Downloading content…"],
  listo: ["En emisión", "Playing"],
  fallo: ["Sin confirmar", "Not confirmed"],
  protector: ["El protector sigue activo", "The screensaver is still active"],
  pausa: ["En pausa", "Paused"],
  oculto: ["El player no está visible", "The player is not visible"],
  sincontenido: ["Esperando contenido", "Waiting for content"],
  inicial: ["Sin iniciar", "Not started"],
  reintentar: ["Reintentar fallidos", "Retry failed"],
  sesion: ["Se necesita una sesión con permiso de escritura", "A session with write permission is required"],
  red: ["No se pudo enviar la orden", "The command could not be sent"],
  espera: ["No se confirmó contenido a tiempo", "Content was not confirmed in time"],
  envio: ["Ningún mecanismo aceptó la orden", "No launch mechanism accepted the command"],
  rechazo: ["El dispositivo no pudo abrir el player", "The device could not open the player"],
  cerrado: ["El player se cerró", "The player was closed"],
  este: ["Este móvil es…", "This phone is…"],
  ninguno: ["Ninguno de Mix", "None of Mix"],
  cerrar: ["Cerrar admira.tv", "Close admira.tv"],
  completa: ["Pantalla completa", "Fullscreen"],
  reproducir: ["Reproducir", "Play"],
};

export function idiomaMix() {
  try {
    const l = globalThis.AdmiraIdioma?.lang?.();
    if (l) return String(l).startsWith("en") ? "en" : "es";
  } catch {}
  return /^en\b/i.test(globalThis.document?.documentElement?.lang || "") ? "en" : "es";
}
export function textoMix(k, lang = idiomaMix()) {
  const x = TEXTOS[k] || TEXTOS.sincontenido;
  return x[lang === "en" ? 1 : 0];
}
export function resumenMix(estados, lang = idiomaMix()) {
  const l = IDS_DESPERTAR.map(id => estados[id] || { estado: "pendiente" });
  const listos = l.filter(x => x.estado === "listo").length;
  const fallos = l.filter(x => x.estado === "fallo").length;
  const curso = l.filter(x => !["pendiente", "listo", "fallo"].includes(x.estado)).length;
  if (!listos && !fallos && !curso) return textoMix("inicial", lang);
  const en = lang === "en";
  const p = [en ? listos + " of 3 playing" : listos + " de 3 en emisión"];
  if (curso) p.push(en ? curso + " starting" : curso + " iniciándose");
  if (fallos) p.push(en ? fallos + " unconfirmed" : fallos + " sin confirmar");
  return p.join(" · ");
}
