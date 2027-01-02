// Lógica pura de control remoto («Remotar») entre móviles en Win95 FoldPhones.

export const FP_REMOTO_ACCIONES = new Set([
  "tap", "dbltap", "longpress",
  "drag_start", "drag_move", "drag_end",
  "wheel", "key", "text", "action",
]);

export const FP_REMOTO_BOTONES = new Set(["back", "start", "close_win"]);
export const FP_REMOTO_TTL = 60000;

function clamp01(n) {
  const v = Number(n);
  if (!Number.isFinite(v)) return 0;
  return Math.max(0, Math.min(1, Math.round(v * 10000) / 10000));
}

function clampNum(n, min, max) {
  const v = Number(n);
  if (!Number.isFinite(v)) return 0;
  return Math.max(min, Math.min(max, Math.round(v)));
}

/** Valida y normaliza un evento remoto antes de enviarlo o encolarlo. */
export function fpNormalizarEventoRemoto(ev) {
  if (!ev || typeof ev !== "object") return null;
  const t = String(ev.t || ev.tipo || "");
  if (!FP_REMOTO_ACCIONES.has(t)) return null;
  const out = { t };
  if (["tap", "dbltap", "longpress", "drag_start", "drag_move", "drag_end", "wheel"].includes(t)) {
    out.x = clamp01(ev.x);
    out.y = clamp01(ev.y);
  }
  if (t === "wheel") {
    out.dx = clampNum(ev.dx, -2000, 2000);
    out.dy = clampNum(ev.dy, -2000, 2000);
  }
  if (t === "key") {
    const k = String(ev.key || "").slice(0, 32);
    if (!k) return null;
    out.key = k;
  }
  if (t === "text") {
    const txt = String(ev.text || "").replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, "").slice(0, 200);
    if (!txt) return null;
    out.text = txt;
  }
  if (t === "action") {
    const btn = String(ev.btn || "");
    if (!FP_REMOTO_BOTONES.has(btn)) return null;
    out.btn = btn;
  }
  if (typeof ev.ts === "number" && Number.isFinite(ev.ts)) out.ts = Math.round(ev.ts);
  return out;
}

/** Valida las dimensiones y orientación reportadas por el móvil destino. */
export function fpPantallaRemota(p) {
  if (!p || typeof p !== "object") return null;
  const w = clampNum(p.w, 120, 4096);
  const h = clampNum(p.h, 120, 4096);
  if (w < 120 || h < 120) return null;
  const orientacion = p.orientacion === "landscape" || w > h ? "landscape" : "portrait";
  const plegado = p.plegado === "desplegado" ? "desplegado" : p.plegado === "plegado" ? "plegado" : (w >= 650 ? "desplegado" : "plegado");
  return { w, h, orientacion, plegado };
}

/** Calcula el tamaño del lienzo manteniendo la proporción real del móvil destino. */
export function fpRectanguloRemoto(srcW, srcH, boxW, boxH) {
  const sw = Math.max(1, Number(srcW) || 440);
  const sh = Math.max(1, Number(srcH) || 900);
  const bw = Math.max(80, Number(boxW) || 320);
  const bh = Math.max(80, Number(boxH) || 480);
  const ratio = sw / sh;
  let width = bw;
  let height = width / ratio;
  if (height > bh) {
    height = bh;
    width = height * ratio;
  }
  return { width: Math.max(60, Math.round(width)), height: Math.max(60, Math.round(height)) };
}

/** Formatea la barra de estado de la ventana Remotar en español o inglés. */
export function fpEstadoRemotoTexto({ modo, latenciaMs, fps, pantalla, lang = "es" }) {
  const en = lang === "en";
  const etiquetaModo = modo === "webrtc" ? "WebRTC"
    : modo === "http" ? (en ? "HTTP fallback" : "Respaldo HTTP")
    : modo === "detenido" ? (en ? "Stopped" : "Detenido")
    : (en ? "Connecting…" : "Conectando…");
  const partes = [etiquetaModo];
  if (Number.isFinite(latenciaMs) && latenciaMs >= 0) partes.push(Math.round(latenciaMs) + " ms");
  if (Number.isFinite(fps) && fps >= 0) partes.push(fps.toFixed(1) + " fps");
  if (pantalla?.w && pantalla?.h) {
    const forma = pantalla.plegado === "desplegado" ? (en ? "unfolded" : "desplegado") : (en ? "folded" : "plegado");
    partes.push(pantalla.w + "×" + pantalla.h + " (" + forma + ")");
  }
  return partes.join(" · ");
}
