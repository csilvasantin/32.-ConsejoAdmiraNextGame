import { CANALES_MIX, dispositivoMix } from "./win95-xpaceos-mix.mjs";
/**
 * win95-xpaceos-emision-lib.mjs — Clonado, Extendido y Normal REALES en los players admira.tv de Planeta
 * (Carlos, 29-12-2026 12:30: «no está clonando el contenido, todos enseñan el anuncio de honda y el 01 esta con el de Elon Musk»).
 *
 * Usa la misma cola de órdenes que el Stream Deck de Planeta y la demo «Contenido autónomo»:
 *   clonado   → playat-<N>-<T>          misma pieza de Stock en bucle y arranque común con reloj compartido
 *   extendido → muralat-<N>-<T>-<c>-<n> misma pieza; cada player enseña su columna (máx. 8 columnas iguales)
 *   normal    → loop<N anterior> o «generico»: cada player recupera lo que emitía antes.
 * Módulo puro, compartido por /api/win95/xpaceos-emision y la interfaz.
 */

/** Pantalla de XpaceOS → canal del player admira.tv. Los monitores izquierdos de 02 y 04 no tienen player propio. */
export const CANALES_PLANETA = Object.freeze({
  "planeta-admiranext01": "admiranext01-a",
  "planeta-admiranext01-v": "admiranext01-b",
  "planeta-admiranext02-b": "admiranext02-a",
  "planeta-admiranext03": "admiranext03-a",
  "planeta-admiranext03-v": "admiranext03-b",
  "planeta-admiranext04-b": "admiranext04-a",
  "planeta-admiranext05": "admiranext05-a",
  "planeta-admiranext05-v": "admiranext05-b",
});
export const canalPlayer = (id) => (typeof id !== "string" ? null : Object.hasOwn(CANALES_PLANETA, id) ? CANALES_PLANETA[id] : Object.hasOwn(CANALES_MIX, id) ? CANALES_MIX[id] : null);
export const MODOS_EMISION = ["normal", "clonado", "extendido"];
export const ADELANTO_MS = 6000;        // el player rechaza más de 30 s; si llega tarde entra en el punto común
export const VIVO_MS = 5 * 60 * 1000;   // signage/now deduplica la misma pieza hasta 240 s
export const ESPERA_MS = 45000;         // plazo para que un player acuse recibo
export const ESPERA_TELEMETRIA_MS = 180000; // medido en Planeta el 29-12-2026: /signage/now tarda de 10 a más de 60 s
export const FRESCA_MS = 20000;
export const MAX_COLUMNAS = 8;

const txt = (v, n = 120) => (typeof v === "string" ? v.replace(/[\u0000-\u001f]/g, " ").trim().slice(0, n) : "");
const ent = (v) => (Number.isFinite(Number(v)) && v !== null && v !== "" ? Math.round(Number(v)) : null);
export const numValido = (n) => Number.isInteger(n) && n >= 1 && n <= 999999;
export const idStock = (v) => { const s = String(v || "").replace(/^(?:stock-|default:)/, ""); return /^[A-Za-z0-9][A-Za-z0-9_-]{2,79}$/.test(s) ? s : ""; };

/** Hashtag activo que informa el player. */
function tagActivo(pl) {
  const n = String(pl.name || "");
  const t = String(pl.requestedTag || pl.tagEmpty || (n.startsWith("#") ? n.slice(1) : "")).toLowerCase();
  return /^[a-z0-9_,+-]{1,120}$/.test(t) ? t : "";
}

/** Lo que publica un player, saneado (sin IP, productor ni URLs). */
export function emisionPlayer(raw, visto, ahora) {
  const it = raw && raw.item;
  const latido = Math.max(Number(visto) || 0, Number(raw && raw.lastSeen) || 0);
  if (!it || !latido || ahora - latido > VIVO_MS) return { vivo: false };
  const sinc = it.sinc || {};
  const b = sinc.bucle && numValido(Number(sinc.bucle.num)) ? Number(sinc.bucle.num) : null;
  const pa = sinc.playat && Number.isFinite(Number(sinc.playat.at)) ? { at: Number(sinc.playat.at), num: Number(sinc.playat.num) || null, resultado: txt(sinc.playat.result, 20), motivo: txt(sinc.playat.reason, 60) } : null;
  const pl = it.playlist || {};
  const d = (raw.device && raw.device.display) || {};
  const pausa = raw.standby === true || d.playbackPaused === true || (it.playback && it.playback.state === "paused");
  return {
    vivo: true, pausa, visto: Number(raw.lastSeen) || 0, id: idStock(it.id), titulo: txt(it.title), tipo: txt(it.type, 20), bucle: b, playat: pa,
    tag: tagActivo(pl), indice: ent(pl.index), playlist: txt(pl.name, 80), total: ent(pl.total), descargados: ent(pl.ready),
    ancho: ent(d.width) || null, alto: ent(d.height) || null,
  };
}

/** Player en línea que informa de lo que emite: esa pantalla nunca se excluye automáticamente. */
export const playerEmitiendo = (x) => !!x && x.vivo === true && !x.pausa && !!(x.id || x.titulo || x.bucle);

/** Referencia: la primera pantalla seleccionada (orden de selección con Ctrl); si no hay selección, la principal. */
export function referenciaEmision(d, seleccion, players = null) {
  const els = (d && d.elementos) || [];
  const sel = (Array.isArray(seleccion) ? seleccion : []).find((id) => els.some((e) => e.id === id));
  if (sel) return sel;
  const p = els.find((e) => e.principal) || els[0];
  // Sin selección, si la principal no puede ser referencia se usa la primera que emite.
  const vale = (e) => e && e.pantallaManual !== "apagada" && (!players || playerEmitiendo(players[e.id]));
  if (players && !vale(p)) {
    const otra = participantesEmision(d, els.filter(vale).map((e) => e.id))[0];
    if (otra) return otra;
  }
  return p ? p.id : null;
}

/** Pantallas participantes con player, de izquierda a derecha según el plano. */
export function participantesEmision(d, ids) {
  return ((d && d.elementos) || []).map((e, i) => ({ e, i }))
    .filter(({ e }) => ids.includes(e.id) && canalPlayer(e.id))
    .sort((a, b) => (a.e.x - b.e.x) || (a.e.y - b.e.y) || a.i - b.i).map(({ e }) => e.id);
}

export function ordenEmision(modo, num, at, col, cols) {
  if (modo === "extendido") return "muralat-" + num + "-" + at + "-" + col + "-" + cols;
  return at ? "playat-" + num + "-" + at : "loop" + num;
}
export const ordenRestaurar = (antes) => (antes && numValido(antes.bucle) ? "loop" + antes.bucle : "generico");

const MOTIVOS = { no_item: "el player no encuentra la pieza", cache_missing: "la pieza no está descargada", no_clock: "el player no tiene reloj común",
  clock_uncertain: "reloj del player impreciso", arrived_late: "la orden llegó tarde", too_early: "hora de arranque fuera de rango",
  standby: "player en reposo", paused: "player en pausa", superseded: "otra orden la sustituyó" };

const mismaPieza = (e, num, ids) => !!e && e.vivo && (e.bucle === num || (!!e.id && (ids || []).includes(e.id) && e.bucle != null));

/**
 * Veredicto honesto por pantalla. «aplicado» solo con prueba del player.
 * p = { cmd, accion, ok, motivo, antes, yaEmitia, restaura, num, at }
 */
export function veredictoPantalla(orden, p, e, acuse, ahora) {
  if (!p.ok) return { estado: "fallo", motivo: p.motivo || "La cola de órdenes no aceptó el envío" };
  const num = p.num, at = p.at || null;
  const pa = at && e && e.playat && e.playat.at === at ? e.playat : null;
  const pasado = ahora - Math.max(p.enviado || orden.enviado, at || 0);
  const tarde = pasado > (p.arrastre ? 240000 : acuse === "executed" ? ESPERA_TELEMETRIA_MS : ESPERA_MS);
  // Si una orden anterior aún no se había reflejado, la telemetría vieja no prueba nada.
  const vieja = !!p.dudosa && !(e && e.visto >= (p.enviado || orden.enviado) + FRESCA_MS);
  if (p.restaura) {
    if (acuse === "failed") return { estado: "fallo", motivo: "El player rechazó la orden" };
    if (acuse === "executed" && String(p.cmd).startsWith("tag-")) return { estado: "aplicado", motivo: "Cambiada a la nueva playlist" };
    if (e && e.vivo && !vieja && (num ? e.bucle === num : e.bucle == null)) return orden.hashtag != null ? { estado: "aplicado", motivo: "Cambiada a la nueva playlist" } : { estado: "aplicado", motivo: num ? "Recuperada su pieza anterior" : "Recuperada su programación" };
    if (e && e.vivo && !vieja && p.yaEmitia && acuse === "executed") return { estado: "aplicado", motivo: "Mantiene su pieza anterior" };
    if (acuse === "executed" && e && e.vivo && tarde) return { estado: "aplicado", motivo: "El player confirmó la restauración; después ha seguido con otra programación" };
  } else {
    if (p.arrastre && String(p.cmd || "").startsWith("muralat-pl-") && acuse === "executed" && e && e.vivo && !vieja && (orden.ids || []).includes(e.id))
      return { estado: "aplicado", motivo: "Emite la playlist arrastrada", sincro: false };
    if (pa && ["failed", "cancelled", "ignored"].includes(pa.resultado)) return { estado: "fallo", motivo: "El player no arrancó: " + (MOTIVOS[pa.motivo] || pa.motivo || pa.resultado), reintentable: !["standby", "paused"].includes(pa.motivo) };
    if (acuse === "failed") return { estado: "fallo", motivo: "El player rechazó la orden", reintentable: !!at };
    const conPieza = mismaPieza(e, num, orden.ids) && (!vieja || !!pa);
    if (conPieza && pa && pa.resultado === "started") return { estado: "aplicado", motivo: "Emite la pieza con arranque sincronizado", sincro: true };
    if (conPieza && !p.yaEmitia) {
      // En Extendido el recorte solo consta por el acuse de ESA orden.
      if (orden.modo !== "extendido" || acuse === "executed") return { estado: "aplicado", motivo: "El player informa de que emite la pieza", sincro: false };
    }
    // La telemetría de una pieza que no cambia tarda en refrescarse: vale el acuse de esta orden.
    if (conPieza && p.yaEmitia && acuse === "executed" && (!at || ahora >= at + 3000)) return { estado: "aplicado", motivo: "El player aceptó la orden y emite la pieza", sincro: false };
  }
  if (tarde) return { estado: "fallo", motivo: !e || !e.vivo ? "El player dejó de dar señal" : acuse === "executed" ? "El player aceptó la orden pero no informa del cambio" : "El player no respondió a la orden" };
  return { estado: "enviado", motivo: acuse === "executed" ? "Orden recibida por el player; su confirmación puede tardar hasta un par de minutos" : "Orden enviada; esperando al player" };
}

const NOMBRE = { normal: "Normal", clonado: "Clonado", extendido: "Extendido" };

/** Resumen para la barra de estado. */
export function resumenEmision(orden) {
  if (!orden) return null;
  const ps = Object.values(orden.pantallas || {});
  const c = (s) => ps.filter((p) => p.estado === s).length;
  const ok = c("aplicado"), mal = c("fallo"), esp = c("enviado"), sin = c("sin-player");
  const total = ps.length - sin;
  let t;
  if (orden.modo === "normal" && !ps.length) t = "Normal: contenido enviado a una pantalla; Normal recupera su contenido anterior";
  else if (orden.modo === "normal") t = orden.hashtag != null ? (orden.hashtag ? "Playlist #" + orden.hashtag : "Playlist habitual") + " en " + ok + " de " + total + " players (el reparto anterior ha terminado)" : "Normal: contenido propio recuperado en " + ok + " de " + total;
  else {
    t = NOMBRE[orden.modo] + " de «" + (orden.titulo || "#" + orden.num) + "» (referencia " + (orden.referenciaNombre || orden.referencia) + "): aplicado en " + ok + " de " + total + " players";
    if (orden.modo === "extendido") t += " · el player reparte " + (orden.columnas || total) + " columnas iguales de izquierda a derecha";
  }
  if (esp) t += " · " + esp + " enviado" + (esp === 1 ? "" : "s") + ", esperando confirmación (puede tardar hasta un par de minutos)";
  if (mal) {
    const m = Object.entries(orden.pantallas).find(([, p]) => p.estado === "fallo");
    t += " · " + mal + " con fallo (" + (m[1].nombre || m[0]) + ": " + m[1].motivo + ")";
  }
  if (sin) t += " · " + sin + " sin player en marcha";
  return { texto: t, tono: esp ? "curso" : mal ? (ok ? "aviso" : "error") : "ok", pendiente: esp > 0 };
}

/** Texto de la columna Modo para una pantalla con orden real. */
export function filaEmision(orden, id) {
  const p = orden && orden.pantallas && orden.pantallas[id];
  if (!p) return null;
  const base = p.restaura || orden.modo === "normal" ? "Normal" : NOMBRE[orden.modo] + (orden.modo === "extendido" && p.col != null ? " " + (p.col + 1) + "/" + orden.columnas : "");
  const est = { aplicado: "✓ aplicado", enviado: "enviado…", fallo: "✗ fallo", "sin-player": "sin player" }[p.estado] || p.estado;
  return { modoContenido: (p.estado === "sin-player" ? "" : base + " · ") + (p.estado === "sin-player" ? "Sin player en marcha" : est),
    modoContenidoTitulo: base + ": " + (p.motivo || est) + (orden.titulo && !p.restaura ? " · «" + orden.titulo + "»" : ""), estadoEmision: p.estado };
}

/* ── Mando remoto de la playlist ── */
export const ACCIONES_MANDO = ["anterior", "siguiente", "pausa", "reanudar", "ir"];
export const ESPERA_ACUSE_MS = 30000;
export const nombreCorto = (id) => { if (dispositivoMix(id)) return dispositivoMix(id).nombre; const m = /admiranext(0\d)(-v|-b)?$/.exec(id || ""); return m ? (m[2] === "-v" ? "V" + m[1] : "AdmiraNeXT" + m[1] + (m[2] ? " · Der" : "")) : String(id || ""); };

/** Playlist publicada por el player, saneada. El índice es el que entiende goto-N. */
export function listaMando(raw) {
  return (raw && Array.isArray(raw.items) ? raw.items : []).slice(0, 120).map((it, i) => ({
    i, id: String((it && it.id) || "").slice(0, 100), titulo: txt(it && it.title) || "Sin título",
    dur: it && Number(it.dur) > 0 ? Math.round(Number(it.dur)) : null,
  }));
}
/** Posición de la pieza en emisión, o -1 si es una pieza forzada fuera de la playlist. */
export function posicionMando(items, ids, indice) {
  const es = (it) => !!it && (ids || []).includes(idStock(it.id) || it.id);
  if (Number.isInteger(indice) && es(items[indice])) return indice;
  return items.findIndex(es);
}
export function vecinoMando(n, pos, paso, indice) {
  if (!n) return -1;
  if (pos < 0) {
    if (Number.isInteger(indice) && indice >= 0 && indice < n) return (indice + paso + n) % n;
    return paso > 0 ? 0 : n - 1;
  }
  return (pos + paso + n) % n;
}
/** Pantallas que obedecen a un reparto vigente. */
export const grupoMando = (o) => (o && o.modo !== "normal" ? Object.keys(o.pantallas || {}).filter((k) => canalPlayer(k) && !o.pantallas[k].restaura && o.pantallas[k].estado !== "sin-player" && !o.pantallas[k].sinPlayer) : []);

export function resumenMando(orden) {
  if (!orden) return "";
  const ps = Object.values(orden.acuses || {});
  const c = (s) => ps.filter((x) => x.estado === s).length;
  const ok = c("ok"), mal = c("fallo"), esp = c("enviado");
  const partes = [];
  if (ok) partes.push("✓ ejecutada en " + ok + " de " + ps.length);
  if (esp) partes.push(esp + " esperando acuse");
  if (mal) { const x = ps.find((y) => y.estado === "fallo"); partes.push("✗ " + mal + " con fallo (" + x.nombre + ": " + x.motivo + ")"); }
  return orden.texto + ": " + partes.join(" · ");
}
