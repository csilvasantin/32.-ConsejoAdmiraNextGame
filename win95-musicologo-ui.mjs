/**
 * Win95 · Panel interactivo de El Musicólogo dentro de #asistf.
 * Conecta directamente con window.Win95MusicologoBridge (A.analyser y estado de Winamp),
 * busca el vídeo oficial en YouTube (/api/musicologo/youtube) y lo muestra debajo con el
 * botón real de Admira.Studio Importer (/api/win95/importar + handoff admira.studio).
 */
import {
  analizarFrecuencias,
  estimarBpm,
  identificarPistaWinamp,
  fraseAnuncio,
  elegirVozMasculina,
  actualizarHistorial,
  formatearTiempo,
  normalizarIdioma,
  construirQueryYoutube,
  normalizarVideosYoutube,
} from "./win95-musicologo-lib.mjs";
import {
  esRecopilatorio,
  submuestrear,
  codificarWav,
  rmsMuestras,
  claveCancion,
  textosEscucha,
  MS_FRAGMENTO,
  SR_ESCUCHA,
} from "./win95-musicologo-escucha-lib.mjs";
import { idStockDe } from "./win95-musicologo-capitulos-lib.mjs";

const MS_ESCUCHA = 12000;          // 8–12 s de la salida real de Winamp (#8381)
const MS_ENTRE_ESCUCHAS_MIX = 25000;
const MS_REINTENTO = 8000;
void MS_FRAGMENTO;

let limpieza = () => {};
let historialSesion = [];

export function cerrarMusicologo() {
  limpieza();
  limpieza = () => {};
  const el = document.querySelector("#asistMusicologo");
  if (el) el.remove();
  // El vídeo automático vive al final de la ventana (zona gris bajo «Interactuar» y «Música»).
  document.querySelectorAll("#asistf #musVideoBox").forEach((v) => v.remove());
}

function crearEstilo() {
  if (document.querySelector("#asistMusicologoEstilo")) return;
  const s = document.createElement("style");
  s.id = "asistMusicologoEstilo";
  s.textContent = [
    "#asistf:has(#asistMusicologo) .body{overflow-y:auto;min-width:0}",
    "#asistf:has(#asistMusicologo) .asist-cara{height:76px;flex-shrink:0}",
    "#asistMusicologo{flex:none;min-width:0;border:2px inset #eee;background:#111827;color:#e5eefc;margin:0 0 5px;font:11px Tahoma,sans-serif}",
    "#asistMusicologo .mus-hd{display:flex;align-items:center;gap:6px;padding:4px 6px;background:#1e293b;border-bottom:1px solid #334155}",
    "#asistMusicologo .mus-hd img{width:24px;height:24px;border-radius:4px;flex:none}",
    "#asistMusicologo .mus-hd b{font-size:11px;color:#f8fafc;flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
    "#asistMusicologo .mus-badge{font:bold 10px Tahoma,sans-serif;padding:1px 5px;border-radius:3px;background:#334155;color:#cbd5e1}",
    "#asistMusicologo .mus-badge.escuchando{background:#0284c7;color:#fff}",
    "#asistMusicologo .mus-badge.ok{background:#15803d;color:#fff}",
    "#asistMusicologo .mus-badge.aviso{background:#92400e;color:#fef3c7}",
    "#asistMusicologo .mus-viz{display:flex;align-items:flex-end;gap:3px;height:34px;padding:5px 8px 4px;background:#090d16;border-bottom:1px solid #1e293b}",
    "#asistMusicologo .mus-bar{flex:1;min-height:3px;height:3px;background:linear-gradient(to top,#22c55e,#38bdf8,#facc15);border-radius:1px 1px 0 0;transition:height 60ms linear}",
    "#asistMusicologo .mus-ctrls{display:flex;flex-wrap:wrap;gap:4px;padding:5px 6px;background:#c0c0c0;color:#111;border-bottom:1px solid #808080;align-items:center}",
    "#asistMusicologo .mus-ctrls .btn{font:11px Tahoma,sans-serif;padding:2px 6px;cursor:pointer}",
    "#asistMusicologo .mus-ctrls .btn.activo{background:#000080;color:#fff;font-weight:bold}",
    "#asistMusicologo .mus-chk{display:inline-flex;align-items:center;gap:3px;font-size:10px;margin-left:auto;cursor:pointer}",
    "#asistMusicologo .mus-res{padding:6px 8px;background:#0f172a;min-height:50px}",
    "#asistMusicologo .mus-titulo{font:bold 13px Tahoma,sans-serif;color:#facc15;margin-bottom:2px;word-break:break-word}",
    "#asistMusicologo .mus-artista{font:bold 11px Tahoma,sans-serif;color:#7dd3fc;margin-bottom:3px}",
    "#asistMusicologo .mus-meta{font:10px/1.4 Tahoma,sans-serif;color:#cbd5e1}",
    "#asistMusicologo .mus-aviso{font:11px/1.45 Tahoma,sans-serif;color:#fde68a}",
    "#asistMusicologo .mus-vid{border-top:1px solid #1e293b;padding:6px 8px;background:#0a1020}",
    "#asistMusicologo .mus-vid-hd{display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:5px}",
    "#asistMusicologo .mus-vid-t{font:bold 11px Tahoma,sans-serif;color:#f8fafc;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1;min-width:0}",
    "#asistMusicologo .mus-vid-nav{display:inline-flex;align-items:center;gap:3px;flex:none;font:10px Tahoma,sans-serif;color:#94a3b8}",
    "#asistMusicologo .mus-vid-nav .btn{padding:1px 5px;font:10px Tahoma,sans-serif;cursor:pointer}",
    "#asistMusicologo .mus-vid-frame{position:relative;width:100%;aspect-ratio:16/9;max-height:155px;background:#000;border:1px solid #334155;overflow:hidden;margin-bottom:5px}",
    "#asistMusicologo .mus-vid-frame.mus-cine iframe{position:absolute;inset:-60px 0;width:100%;height:calc(100% + 120px);border:0;display:block;pointer-events:none}",
    "#asistMusicologo .mus-vid-ctrl{display:flex;align-items:center;gap:6px;margin-bottom:5px;font:10px Tahoma,sans-serif;color:#94a3b8}",
    "#asistMusicologo .mus-vid-ctrl .btn{padding:1px 6px;font:10px Tahoma,sans-serif;cursor:pointer}",
    "#asistMusicologo .mus-vid-sub{font:10px/1.35 Tahoma,sans-serif;color:#94a3b8;margin-bottom:6px}",
    "#asistMusicologo .mus-imp-bar{display:flex;flex-wrap:wrap;align-items:center;gap:5px;padding-top:4px;border-top:1px dotted #1e293b}",
    "#asistMusicologo .mus-imp-btn{background:#4e9432;color:#fff;font:bold 11px Tahoma,sans-serif;padding:3px 8px;border:2px outset #8be263;cursor:pointer}",
    "#asistMusicologo .mus-imp-btn:disabled{opacity:.65;cursor:default}",
    "#asistMusicologo .mus-imp-link{font:10px Tahoma,sans-serif;color:#7dd3fc;text-decoration:underline}",
    "#asistMusicologo .mus-imp-st{flex:1 0 100%;font:10px/1.4 Tahoma,sans-serif;color:#fde68a;margin-top:2px}",
    "#asistMusicologo .mus-imp-st.ok{color:#86efac}",
    "#asistMusicologo .mus-imp-st.err{color:#fca5a5}",
    "#asistMusicologo .mus-hist{border-top:1px solid #1e293b;padding:4px 6px;background:#0b1120;max-height:74px;overflow-y:auto}",
    "#asistMusicologo .mus-hist-t{font:bold 10px Tahoma,sans-serif;color:#94a3b8;margin-bottom:2px}",
    "#asistMusicologo .mus-hist-item{display:flex;justify-content:space-between;gap:6px;font:10px/1.4 Tahoma,sans-serif;color:#cbd5e1;border-bottom:1px dotted #1e293b;padding:1px 0}",
    "#asistMusicologo .mus-hist-item b{color:#f8fafc;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
    "#asistMusicologo .mus-hist-item span{color:#94a3b8;flex:none}",
    // Vídeo de YouTube automático al final de la ventana de El Musicólogo (24-12-2026, Carlos).
    "#asistf > .body > #musVideoBox{flex:1 1 auto;min-height:0;overflow-y:auto;margin-top:5px;border:2px inset #eee;background:#0a1020}",
    "#asistf > .body > #musVideoBox .mus-vid-frame{max-height:220px}",
    // Nubecita (Estilo: Nube) escuchando: cascos, ondas, ecualizador saltarín y notas que bailan (24-12-2026, Carlos).
    "#asistCara .mus-nube-fx{display:none}",
    "#asistCara.mus-nube-escuchando .mus-nube-fx{display:block;position:absolute;inset:0;z-index:5;pointer-events:none;overflow:hidden}",
    "#asistCara .mus-nube-fx i{position:absolute;font-style:normal;line-height:1}",
    "#asistCara .mus-nube-cascos{left:50%;top:1px;width:54px;height:40px;margin-left:-27px;transform-origin:50% 100%}",
    "#asistCara .mus-nube-cascos svg{display:block;width:54px;height:40px}",
    "#asistCara .mus-nube-ondas{top:50%;width:26px;height:30px;margin-top:-15px}",
    "#asistCara .mus-nube-ondas.izq{left:calc(50% - 80px)}#asistCara .mus-nube-ondas.der{left:calc(50% + 54px);transform:scaleX(-1)}",
    "#asistCara .mus-nube-ondas b{position:absolute;top:50%;border:2px solid #7dd3fc;border-left:0;border-radius:0 50% 50% 0;opacity:.25}",
    "#asistCara .mus-nube-ondas b:nth-child(1){left:0;width:7px;height:10px;margin-top:-5px}",
    "#asistCara .mus-nube-ondas b:nth-child(2){left:6px;width:11px;height:18px;margin-top:-9px;border-color:#facc15}",
    "#asistCara .mus-nube-ondas b:nth-child(3){left:13px;width:15px;height:28px;margin-top:-14px;border-color:#f9a8d4}",
    "#asistCara .mus-nube-eq{right:8px;bottom:5px;display:flex;align-items:flex-end;gap:2px;height:22px;padding:2px 3px;background:#000;border:1px solid #334155}",
    "#asistCara .mus-nube-eq b{display:block;width:4px;height:100%;background:linear-gradient(to top,#22c55e 0 50%,#facc15 50% 80%,#ef4444 80%);transform-origin:50% 100%;transform:scaleY(.3)}",
    "#asistCara .mus-nube-nota{bottom:6px;font:bold 15px 'MS Sans Serif',Tahoma,sans-serif;color:#fde047;text-shadow:1px 1px #000;opacity:0}",
    "#asistCara .mus-nube-nota.n1{left:7%;color:#86efac}#asistCara .mus-nube-nota.n2{left:20%;animation-delay:.7s !important;color:#fde047}",
    "#asistCara .mus-nube-nota.n3{left:76%;animation-delay:1.3s !important;color:#f9a8d4}#asistCara .mus-nube-nota.n4{left:62%;animation-delay:1.9s !important;color:#7dd3fc}",
    "#asistCara .mus-nube-zzz{left:calc(50% + 34px);top:3px;font:bold 10px 'MS Sans Serif',Tahoma,sans-serif;color:#fff;text-shadow:1px 1px #000}",
    "@keyframes musNubeRitmo{0%,100%{transform:translateY(0) rotate(-3deg) scale(1)}25%{transform:translateY(-5px) rotate(2deg) scale(1.04)}50%{transform:translateY(0) rotate(3deg) scale(1)}75%{transform:translateY(-3px) rotate(-2deg) scale(1.02)}}",
    "@keyframes musNubeCascos{0%,100%{transform:translateY(0) rotate(-4deg)}50%{transform:translateY(-2px) rotate(4deg)}}",
    "@keyframes musNubeOnda{0%{opacity:.15}40%{opacity:1}100%{opacity:.15}}",
    "@keyframes musNubeEq{0%,100%{transform:scaleY(.2)}30%{transform:scaleY(1)}55%{transform:scaleY(.45)}80%{transform:scaleY(.85)}}",
    "@keyframes musNubeNota{0%{opacity:0;transform:translate(0,8px) rotate(-12deg) scale(.8)}20%{opacity:1}60%{transform:translate(6px,-26px) rotate(10deg) scale(1.1)}100%{opacity:0;transform:translate(-4px,-52px) rotate(-8deg) scale(.9)}}",
    "@keyframes musNubeZzz{0%,100%{opacity:.35;transform:translateY(0)}50%{opacity:1;transform:translateY(-3px)}}",
    "@media (prefers-reduced-motion:no-preference){",
    "#asistCara.mus-nube-escuchando iframe:not(.asist-clip){animation:musNubeRitmo 1.1s steps(6,end) infinite;transform-origin:50% 80%}",
    "#asistCara.mus-nube-escuchando .mus-nube-cascos{animation:musNubeCascos 1.1s ease-in-out infinite}",
    "#asistCara.mus-nube-escuchando .mus-nube-ondas b{animation:musNubeOnda 1.2s steps(3,end) infinite}",
    "#asistCara.mus-nube-escuchando .mus-nube-ondas b:nth-child(2){animation-delay:.2s}#asistCara.mus-nube-escuchando .mus-nube-ondas b:nth-child(3){animation-delay:.4s}",
    "#asistCara.mus-nube-escuchando .mus-nube-eq b{animation:musNubeEq .9s steps(4,end) infinite}",
    "#asistCara.mus-nube-escuchando .mus-nube-eq b:nth-child(2){animation-duration:.7s;animation-delay:.1s}#asistCara.mus-nube-escuchando .mus-nube-eq b:nth-child(3){animation-duration:1.1s;animation-delay:.25s}",
    "#asistCara.mus-nube-escuchando .mus-nube-eq b:nth-child(4){animation-duration:.6s;animation-delay:.05s}#asistCara.mus-nube-escuchando .mus-nube-eq b:nth-child(5){animation-duration:.8s;animation-delay:.3s}",
    "#asistCara.mus-nube-escuchando .mus-nube-eq b:nth-child(6){animation-duration:1s;animation-delay:.15s}#asistCara.mus-nube-escuchando .mus-nube-eq b:nth-child(7){animation-duration:.75s;animation-delay:.2s}",
    "#asistCara.mus-nube-escuchando .mus-nube-nota{animation:musNubeNota 2.6s linear infinite}",
    "#asistCara.mus-nube-escuchando .mus-nube-zzz{animation:musNubeZzz 1.6s ease-in-out infinite}",
    "}",
    "@media (prefers-reduced-motion:reduce){",
    "#asistCara.mus-nube-escuchando .mus-nube-nota{opacity:.9}",
    "#asistCara.mus-nube-escuchando .mus-nube-ondas b{opacity:.8}",
    "#asistCara.mus-nube-escuchando .mus-nube-eq b{transform:scaleY(.6)}",
    "#asistCara.mus-nube-escuchando .mus-nube-eq b:nth-child(odd){transform:scaleY(.9)}",
    "}",
  ].join("\n");
  document.head.append(s);
}

function hablarMasculino(texto, lang) {
  if (!texto) return;
  const idioma = normalizarIdioma(lang);
  if (window.AdmiraVoces && typeof window.AdmiraVoces.speak === "function") {
    try {
      const langTag = idioma === "ca" ? "ca-ES" : (idioma === "en" ? "en-US" : "es-ES");
      window.AdmiraVoces.speak("Steve Wozniak", texto, { lang: langTag });
      return;
    } catch { /* fallback a Web Speech estrictamente masculino */ }
  }
  try {
    if (!window.speechSynthesis || typeof SpeechSynthesisUtterance !== "function") return;
    const voz = elegirVozMasculina(window.speechSynthesis.getVoices() || [], idioma);
    if (!voz) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(texto);
    u.voice = voz;
    u.lang = voz.lang || (idioma === "ca" ? "ca-ES" : (idioma === "en" ? "en-US" : "es-ES"));
    u.rate = 1.02;
    u.pitch = 0.96;
    window.speechSynthesis.speak(u);
  } catch { /* noop */ }
}

export function mostrarMusicologo(opts = {}) {
  const ventana = document.querySelector("#asistf");
  const globo = document.querySelector("#asistGlobo");
  if (!ventana || !globo) return;
  cerrarMusicologo();
  crearEstilo();

  const bridge = window.Win95MusicologoBridge || null;
  const langPanel = bridge && typeof bridge.getLang === "function" ? bridge.getLang() : "es";
  const EN = /^en/i.test(langPanel);
  const tx = (es, en) => (EN ? en : es);
  const panel = document.createElement("section");
  panel.id = "asistMusicologo";
  panel.setAttribute("aria-label", "Panel de El Musicólogo · Escucha de Winamp");
  panel.innerHTML =
    '<div class="mus-hd">' +
      '<img src="/windows95/icons/musicologo.svg" alt="El Musicólogo" width="24" height="24">' +
      '<b>' + tx("El Musicólogo · oído de Winamp", "The Musicologist · Winamp ears") + '</b>' +
      '<span class="mus-badge" id="musEstado">' + tx("En espera", "Idle") + '</span>' +
    '</div>' +
    '<div class="mus-viz" id="musViz" aria-hidden="true">' + new Array(12).fill('<span class="mus-bar"></span>').join("") + '</div>' +
    '<div class="mus-ctrls">' +
      '<button type="button" class="btn" id="musEscuchar">🎧 ' + tx("Escuchar Winamp", "Listen to Winamp") + '</button>' +
      '<button type="button" class="btn activo" id="musContinuo" aria-pressed="true" title="' + tx("Detectar automáticamente cada cambio de canción", "Detect every song change automatically") + '">∞ ' + tx("Continua", "Continuous") + '</button>' +
      '<button type="button" class="btn" id="musVerVideo" disabled title="Buscar y mostrar el vídeo de esta canción en YouTube">🎬 Ver vídeo</button>' +
      '<button type="button" class="btn" id="musAnunciar" disabled title="Anunciar con voz masculina">🔊 Anunciar</button>' +
      '<label class="mus-chk"><input type="checkbox" id="musVozAuto"> ' + tx("Voz auto", "Auto voice") + '</label>' +
    '</div>' +
    '<div class="mus-res" id="musRes" role="status" aria-live="polite">' +
      '<div class="mus-aviso">' + tx("Pulsa «Escuchar Winamp» para analizar el audio que está sonando.", "Press “Listen to Winamp” to analyse the audio that is playing.") + '</div>' +
    '</div>' +
    '<div class="mus-vid" id="musVideoBox" hidden aria-live="polite"></div>' +
    '<div class="mus-hist" id="musHist" hidden>' +
      '<div class="mus-hist-t">' + tx("Historial de canciones identificadas", "History of identified songs") + '</div>' +
      '<div id="musHistLista"></div>' +
    '</div>';
  globo.after(panel);
  // 24-12-2026 (Carlos): el vídeo relacionado se abre debajo, en la zona gris inferior de la ventana.
  const zonaVideo = panel.querySelector("#musVideoBox");
  const cuerpoVentana = ventana.querySelector(":scope > .body") || ventana;
  if (zonaVideo) cuerpoVentana.append(zonaVideo);

  const badge = panel.querySelector("#musEstado");
  const barras = Array.from(panel.querySelectorAll(".mus-bar"));
  const btnEscuchar = panel.querySelector("#musEscuchar");
  const btnContinuo = panel.querySelector("#musContinuo");
  const btnVerVideo = panel.querySelector("#musVerVideo");
  const btnAnunciar = panel.querySelector("#musAnunciar");
  const chkVozAuto = panel.querySelector("#musVozAuto");
  const boxRes = panel.querySelector("#musRes");
  const boxVideo = zonaVideo; // movido al final de la ventana
  const boxHist = panel.querySelector("#musHist");
  const listaHist = panel.querySelector("#musHistLista");

  let vivo = true;
  let continuo = true;
  let escuchandoAhora = false;
  let ultimaClave = "";
  let ultimoResultado = null;
  let rafId = 0;
  let timerEscucha = 0;
  let timerContinuo = 0;
  let timerImpSondeo = 0;
  let proximaEscucha = 0;
  let pistaVista = "";
  let reintentosManual = 0;

  // ---- Nubecita escuchando (24-12-2026, Carlos): animación graciosa de escucha activa en el personaje Nube ----
  const cara = ventana.querySelector("#asistCara");
  let fxNube = null;
  function activarNubeEscuchando() {
    if (!cara) return;
    if (!fxNube || !fxNube.isConnected) {
      fxNube = cara.querySelector(":scope > .mus-nube-fx");
      if (!fxNube) {
        fxNube = document.createElement("span");
        fxNube.className = "mus-nube-fx";
        fxNube.setAttribute("aria-hidden", "true");
        fxNube.innerHTML =
          '<i class="mus-nube-cascos"><svg viewBox="0 0 54 40" shape-rendering="crispEdges" aria-hidden="true">' +
            '<path d="M6 26 V16 H10 V10 H16 V6 H38 V10 H44 V16 H48 V26" fill="none" stroke="#111" stroke-width="4"/>' +
            '<path d="M6 26 V16 H10 V10 H16 V6 H38 V10 H44 V16 H48 V26" fill="none" stroke="#e5e7eb" stroke-width="2"/>' +
            '<rect x="1" y="22" width="11" height="16" fill="#111"/><rect x="3" y="24" width="7" height="12" fill="#ef4444"/><rect x="5" y="26" width="3" height="3" fill="#fecaca"/>' +
            '<rect x="42" y="22" width="11" height="16" fill="#111"/><rect x="44" y="24" width="7" height="12" fill="#ef4444"/><rect x="46" y="26" width="3" height="3" fill="#fecaca"/>' +
          '</svg></i>' +
          '<i class="mus-nube-ondas izq"><b></b><b></b><b></b></i>' +
          '<i class="mus-nube-ondas der"><b></b><b></b><b></b></i>' +
          '<i class="mus-nube-eq">' + new Array(7).fill("<b></b>").join("") + '</i>' +
          '<i class="mus-nube-nota n1">♪</i><i class="mus-nube-nota n2">♫</i><i class="mus-nube-nota n3">♬</i><i class="mus-nube-nota n4">♪</i>' +
          '<i class="mus-nube-zzz">' + tx("¿cuál será?", "which one?") + '</i>';
        cara.append(fxNube);
      }
    }
    cara.classList.add("mus-nube-escuchando");
    cara.setAttribute("data-escuchando", "1");
  }
  function desactivarNubeEscuchando() {
    if (!cara) return;
    cara.classList.remove("mus-nube-escuchando");
    cara.removeAttribute("data-escuchando");
    cara.querySelectorAll(":scope > .mus-nube-fx").forEach((f) => f.remove());
    fxNube = null;
  }

  // ---- Recopilatorios con capítulos del vídeo original de YouTube (24-12-2026) ----
  const capitulosCache = new Map(); // stockId → false (sin capítulos)
  async function cancionPorCapitulos(est, mix) {
    const track = est && est.track;
    const id = idStockDe(track && track.stockId, track && track.src);
    if (!id || capitulosCache.get(id) === false) return null;
    try {
      const r = await fetch("/api/musicologo/capitulos", {
        method: "POST",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ stockId: id, src: String((track && track.src) || ""), posicion: Number(est.elapsed || 0) }),
        signal: AbortSignal.timeout(15000),
      });
      if (r.status === 401 || r.status === 404) { capitulosCache.set(id, false); return null; }
      const d = await r.json().catch(() => null);
      if (!d || !d.ok || !d.titulo) {
        if (d && /^(sin-capitulos|sin-youtube|sin-pieza|sin-stock)$/.test(String(d.motivo || ""))) capitulosCache.set(id, false);
        return null;
      }
      const lang = bridge ? bridge.getLang() : "es";
      const TE = textosEscucha(lang);
      const fuente = tx("Recopilatorio · capítulos del vídeo original", "Compilation · original video chapters");
      return {
        ok: true,
        metodo: "capitulos",
        titulo: String(d.titulo).trim(),
        artista: String(d.artista || "").trim(),
        album: String(d.pelicula || ""),
        fuente,
        apunte: fuente + (d.pelicula ? " · " + d.pelicula : "") + (mix ? " · " + TE.enMix(mix) : ""),
        duracion: Number(est.duration || 0),
        transcurrido: Number(est.elapsed || 0),
        clave: "capitulo::" + id + "::" + d.indice,
      };
    } catch {
      return null;
    }
  }

  // Estado del bloque de vídeo YouTube + Admira.Studio Importer
  let videosActuales = [];
  let videoIdx = 0;
  let videoQueryActual = "";
  let impGen = 0;

  function setBadge(texto, clase) {
    badge.textContent = texto;
    badge.className = "mus-badge" + (clase ? " " + clase : "");
  }

  function pintarHistorial() {
    if (!historialSesion.length) {
      boxHist.hidden = true;
      return;
    }
    boxHist.hidden = false;
    listaHist.replaceChildren();
    for (const h of historialSesion) {
      const row = document.createElement("div");
      row.className = "mus-hist-item";
      const b = document.createElement("b");
      b.textContent = "♪ " + h.titulo + " — " + h.artista;
      const sp = document.createElement("span");
      sp.textContent = h.hora;
      row.append(b, sp);
      listaHist.append(row);
    }
  }

  function limpiarVideo() {
    impGen++;
    if (timerImpSondeo) { clearTimeout(timerImpSondeo); timerImpSondeo = 0; }
    videosActuales = [];
    videoIdx = 0;
    videoQueryActual = "";
    boxVideo.hidden = true;
    boxVideo.replaceChildren();
    btnVerVideo.classList.remove("activo");
  }

  function pintarVideoActual() {
    boxVideo.replaceChildren();
    if (!videosActuales.length) {
      const av = document.createElement("div");
      av.className = "mus-aviso";
      av.textContent = "No se encontró ningún vídeo en YouTube para esta canción.";
      boxVideo.append(av);
      return;
    }
    const v = videosActuales[videoIdx] || videosActuales[0];

    const hd = document.createElement("div");
    hd.className = "mus-vid-hd";
    const tit = document.createElement("div");
    tit.className = "mus-vid-t";
    tit.textContent = "🎬 " + (v.title || v.videoId);
    tit.title = v.title || v.videoId;
    hd.append(tit);

    if (videosActuales.length > 1) {
      const nav = document.createElement("div");
      nav.className = "mus-vid-nav";
      const prev = document.createElement("button");
      prev.type = "button";
      prev.className = "btn";
      prev.textContent = "◀";
      prev.title = "Vídeo anterior";
      prev.onclick = () => { videoIdx = (videoIdx - 1 + videosActuales.length) % videosActuales.length; pintarVideoActual(); };
      const cnt = document.createElement("span");
      cnt.textContent = (videoIdx + 1) + "/" + videosActuales.length;
      const next = document.createElement("button");
      next.type = "button";
      next.className = "btn";
      next.textContent = "▶";
      next.title = "Siguiente resultado de YouTube";
      next.onclick = () => { videoIdx = (videoIdx + 1) % videosActuales.length; pintarVideoActual(); };
      nav.append(prev, cnt, next);
      hd.append(nav);
    }

    const frameWrap = document.createElement("div");
    frameWrap.className = "mus-vid-frame mus-cine";
    const ifr = document.createElement("iframe");
    ifr.src = v.embedUrl;
    ifr.title = v.title || "Vídeo de YouTube";
    ifr.setAttribute("allow", "autoplay; encrypted-media; picture-in-picture");
    ifr.setAttribute("allowfullscreen", "");
    ifr.setAttribute("referrerpolicy", "strict-origin-when-cross-origin");
    frameWrap.append(ifr);

    const sub = document.createElement("div");
    sub.className = "mus-vid-sub";
    const durTxt = v.duration > 0 ? " · " + formatearTiempo(v.duration) : "";
    sub.className = "mus-vid-ctrl";
    let muted = true;
    const btnMute = document.createElement("button");
    btnMute.type = "button"; btnMute.className = "btn"; btnMute.id = "musVidMute";
    btnMute.textContent = "🔇 Mute";
    btnMute.title = "Por defecto en silencio: solo suena Winamp";
    btnMute.onclick = () => {
      muted = !muted;
      try { ifr.contentWindow.postMessage(JSON.stringify({ event: "command", func: muted ? "mute" : "unMute", args: [] }), "https://www.youtube-nocookie.com"); } catch {}
      btnMute.textContent = muted ? "🔇 Mute" : "🔊 Sonido";
    };
    const info = document.createElement("span");
    info.textContent = (v.channel || "YouTube") + durTxt;
    sub.append(btnMute, info);

    // Barra real del Admira.Studio Importer
    const impBar = document.createElement("div");
    impBar.className = "mus-imp-bar";

    const btnImp = document.createElement("button");
    btnImp.type = "button";
    btnImp.id = "musImportar";
    btnImp.className = "mus-imp-btn";
    btnImp.textContent = v.yaEnStock ? "✓ Ya en Admira.Studio" : "⬇ Importar a Admira.Studio";
    btnImp.disabled = !!v.yaEnStock;
    btnImp.title = "Importar este vídeo al Stock de admira.studio con el Admira.Studio Importer (#win95 #musicologo)";

    const lnkImp = document.createElement("a");
    lnkImp.id = "musImporterLink";
    lnkImp.className = "mus-imp-link";
    lnkImp.href = v.importerUrl;
    lnkImp.target = "_blank";
    lnkImp.rel = "noopener noreferrer";
    lnkImp.textContent = "↗ Admira.Studio Importer";
    lnkImp.title = "Abrir directamente en Admira.Studio Importer";

    const lnkYt = document.createElement("a");
    lnkYt.className = "mus-imp-link";
    lnkYt.href = v.url;
    lnkYt.target = "_blank";
    lnkYt.rel = "noopener noreferrer";
    lnkYt.textContent = "↗ YouTube";

    const stImp = document.createElement("div");
    stImp.id = "musImpEstado";
    stImp.className = "mus-imp-st" + (v.yaEnStock ? " ok" : "");
    stImp.textContent = v.yaEnStock
      ? "Este vídeo ya está disponible en el Stock de admira.studio" + (v.stockId ? " (" + v.stockId + ")." : ".")
      : "";

    btnImp.onclick = () => { void importarVideoEnAdmiraStudio(v, btnImp, stImp); };

    impBar.append(btnImp, lnkImp, lnkYt, stImp);
    boxVideo.append(hd, frameWrap, sub, impBar);
  }

  async function importarVideoEnAdmiraStudio(video, btnImp, stImp) {
    if (!vivo || !video || !video.videoId) return;
    const gen = ++impGen;
    if (timerImpSondeo) { clearTimeout(timerImpSondeo); timerImpSondeo = 0; }
    btnImp.disabled = true;
    btnImp.textContent = "⏳ Importando…";
    stImp.className = "mus-imp-st";
    stImp.textContent = "Enviando vídeo al Admira.Studio Importer (/api/win95/importar)…";

    try {
      const r = await fetch("/api/win95/importar", {
        method: "POST",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ origen: "musicologo", id: video.videoId, titulo: video.title || "" }),
      });
      const d = await r.json().catch(() => ({}));
      if (!vivo || gen !== impGen) return;

      if (r.status === 401) {
        btnImp.disabled = false;
        btnImp.textContent = "⬇ Importar a Admira.Studio";
        stImp.className = "mus-imp-st err";
        stImp.textContent = "Necesitas sesión activa en admira.live para importar aquí, o usa «↗ Admira.Studio Importer».";
        return;
      }
      if (!r.ok || !d || !d.ok) {
        btnImp.disabled = false;
        btnImp.textContent = "⬇ Reintentar importar";
        stImp.className = "mus-imp-st err";
        stImp.textContent = "No se pudo lanzar la importación (" + ((d && d.error) || ("HTTP " + r.status)) + "). Puedes abrirlo en «↗ Admira.Studio Importer».";
        return;
      }
      if (d.yaEnStock) {
        video.yaEnStock = true;
        video.stockId = d.stockId || "";
        btnImp.disabled = true;
        btnImp.textContent = "✓ Ya en Admira.Studio";
        stImp.className = "mus-imp-st ok";
        stImp.textContent = "Este vídeo ya estaba en el Stock de admira.studio" + (d.stockId ? " (" + d.stockId + ")." : ".");
        return;
      }
      if (d.job) {
        stImp.textContent = "En cola en Admira.Studio Importer (trabajo " + d.job + ")…";
        const sondear = async () => {
          if (!vivo || gen !== impGen) return;
          try {
            const rs = await fetch("/api/win95/importar?job=" + encodeURIComponent(d.job) + "&nodo=" + encodeURIComponent(d.nodo || 0), {
              credentials: "same-origin",
              cache: "no-store",
            });
            const ds = await rs.json().catch(() => ({}));
            if (!vivo || gen !== impGen) return;
            const st = String((ds && ds.state) || "");
            if (st === "published" || st === "done") {
              video.yaEnStock = true;
              video.stockId = (ds && ds.assetId) || "";
              btnImp.disabled = true;
              btnImp.textContent = "✓ Importado en Admira.Studio";
              stImp.className = "mus-imp-st ok";
              stImp.textContent = "✓ Importado en el Stock de admira.studio con #win95 #musicologo" + (video.stockId ? " (" + video.stockId + ")." : ".");
              return;
            }
            if (st === "error" || st === "failed" || st === "notfound") {
              btnImp.disabled = false;
              btnImp.textContent = "⬇ Reintentar importar";
              stImp.className = "mus-imp-st err";
              stImp.textContent = "Error al importar: " + ((ds && (ds.detail || ds.error)) || st) + ". Puedes usar «↗ Admira.Studio Importer».";
              return;
            }
            stImp.textContent = "Descargando y publicando en Admira.Studio (" + (st || "en curso") + ")…";
            timerImpSondeo = setTimeout(sondear, 3000);
          } catch {
            if (!vivo || gen !== impGen) return;
            timerImpSondeo = setTimeout(sondear, 3500);
          }
        };
        timerImpSondeo = setTimeout(sondear, 2500);
      }
    } catch {
      if (!vivo || gen !== impGen) return;
      btnImp.disabled = false;
      btnImp.textContent = "⬇ Reintentar importar";
      stImp.className = "mus-imp-st err";
      stImp.textContent = "Sin respuesta del servidor. Puedes abrir directamente «↗ Admira.Studio Importer».";
    }
  }

  async function buscarYMostrarVideo() {
    if (!vivo || !ultimoResultado || !ultimoResultado.ok) return;
    const query = construirQueryYoutube(ultimoResultado);
    if (!query) return;

    // Si ya tenemos resultados para esta misma canción y está visible, alternar oculto/visible
    if (!boxVideo.hidden && videoQueryActual === query && videosActuales.length) {
      boxVideo.hidden = true;
      btnVerVideo.classList.remove("activo");
      return;
    }

    boxVideo.hidden = false;
    btnVerVideo.classList.add("activo");
    btnVerVideo.disabled = true;
    boxVideo.innerHTML = '<div class="mus-aviso">🎬 Buscando en YouTube: «' + query.replace(/</g, "&lt;") + '»…</div>';

    try {
      const r = await fetch("/api/musicologo/youtube?q=" + encodeURIComponent(query) + "&limit=5", {
        credentials: "same-origin",
        cache: "no-store",
        signal: AbortSignal.timeout(14000),
      });
      const d = await r.json().catch(() => ({}));
      if (!vivo) return;
      if (!r.ok || !d || !d.ok) {
        boxVideo.replaceChildren();
        const av = document.createElement("div");
        av.className = "mus-aviso";
        av.textContent = r.status === 401
          ? "Inicia sesión en admira.live para buscar el vídeo en YouTube desde aquí."
          : ("No se pudo buscar el vídeo en YouTube ahora (" + ((d && d.error) || ("HTTP " + r.status)) + ").");
        boxVideo.append(av);
        return;
      }
      videosActuales = normalizarVideosYoutube(d.videos || []);
      videoIdx = 0;
      videoQueryActual = query;
      pintarVideoActual();
    } catch {
      if (!vivo) return;
      boxVideo.replaceChildren();
      const av = document.createElement("div");
      av.className = "mus-aviso";
      av.textContent = "No se pudo conectar con la búsqueda de YouTube. Reinténtalo en unos segundos.";
      boxVideo.append(av);
    } finally {
      if (vivo) btnVerVideo.disabled = !(ultimoResultado && ultimoResultado.ok);
    }
  }

  function pintarResultado(res, anunciarSiAuto) {
    const claveAnterior = ultimoResultado && ultimoResultado.ok ? ultimoResultado.clave : "";
    ultimoResultado = res;
    boxRes.replaceChildren();
    if (!res || !res.ok) {
      btnAnunciar.disabled = true;
      btnVerVideo.disabled = true;
      limpiarVideo();
      setBadge(res && res.motivo === "silencio" ? "Silencio" : "Parado", "aviso");
      const av = document.createElement("div");
      av.className = "mus-aviso";
      av.textContent = (res && res.mensaje) || "Winamp no está sonando ahora mismo.";
      boxRes.append(av);
      const st = bridge ? bridge.getWinampState() : null;
      if (st && !st.open && bridge && typeof bridge.openWinamp === "function") {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "btn";
        b.style.marginTop = "5px";
        b.textContent = "▶ Abrir Winamp";
        b.onclick = () => bridge.openWinamp();
        boxRes.append(b);
      }
      if (bridge && typeof bridge.setGlobo === "function" && res && res.mensaje) {
        bridge.setGlobo(res.mensaje);
      }
      return;
    }

    btnAnunciar.disabled = false;
    btnVerVideo.disabled = false;
    // 24-12-2026 (Carlos): al detectar una canción nueva se abre solo el vídeo de YouTube relacionado debajo.
    // El botón «Ver vídeo» sigue funcionando igual (abre/oculta).
    if (claveAnterior !== res.clave || boxVideo.hidden) {
      videoQueryActual = "";
      void buscarYMostrarVideo();
    }

    setBadge("Identificada", "ok");
    const t = document.createElement("div");
    t.className = "mus-titulo";
    t.textContent = "♪ " + res.titulo;
    const a = document.createElement("div");
    a.className = "mus-artista";
    a.textContent = res.artista + (res.album ? " · " + res.album : "");
    const m = document.createElement("div");
    m.className = "mus-meta";
    const tiempo = res.duracion > 0
      ? formatearTiempo(res.transcurrido) + " / " + formatearTiempo(res.duracion)
      : formatearTiempo(res.transcurrido);
    const dbTxt = typeof res.nivelDb === "number" ? " · Señal " + res.nivelDb + " dB" : "";
    m.textContent = (res.apunte || res.fuente) + " · " + tiempo + dbTxt;
    boxRes.append(t, a, m);
    if (res.letra) {
      const l = document.createElement("div");
      l.className = "mus-meta";
      l.style.fontStyle = "italic";
      l.textContent = textosEscucha(bridge ? bridge.getLang() : "es").letra + ": «" + String(res.letra).slice(0, 110) + "»";
      boxRes.append(l);
    }

    const lang = bridge ? bridge.getLang() : "es";
    const frase = fraseAnuncio(res, lang);
    if (bridge && typeof bridge.setGlobo === "function" && frase) {
      bridge.setGlobo(frase + (res.apunte ? " (" + res.apunte + ")" : ""));
    }
    historialSesion = actualizarHistorial(historialSesion, res);
    pintarHistorial();

    if (anunciarSiAuto && chkVozAuto.checked && frase) {
      hablarMasculino(frase, lang);
    }
  }

  function bucleVisual() {
    if (!vivo) return;
    const sig = bridge ? bridge.getAudioSignal() : null;
    if (sig && sig.freq && sig.wave) {
      const m = analizarFrecuencias(sig.freq, sig.wave, 12);
      for (let i = 0; i < barras.length; i++) {
        const h = Math.max(3, Math.round((m.bandas[i] || 0) * 28));
        barras[i].style.height = h + "px";
      }
    } else {
      for (let i = 0; i < barras.length; i++) barras[i].style.height = "3px";
    }
    rafId = requestAnimationFrame(bucleVisual);
  }
  rafId = requestAnimationFrame(bucleVisual);

  async function consultarIcySiAplica(est) {
    const src = est && est.track && est.track.src ? String(est.track.src) : "";
    if (!/^https:\/\//i.test(src)) return null;
    if (/\.(mp3|wav|ogg|m4a|flac|aac)(\?|$)/i.test(src)) return null;
    try {
      const r = await fetch("/api/musicologo/identificar", {
        method: "POST",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ streamUrl: src }),
        signal: AbortSignal.timeout(4000),
      });
      if (!r.ok) return null;
      return await r.json();
    } catch {
      return null;
    }
  }

  function claveRapidaDe(est) {
    return est && est.track ? String(est.track.stockId || est.track.src || est.track.title || est.cur) : String(est ? est.cur : "");
  }

  // ---- #8381 · escucha real: fragmento de la salida de Winamp → /api/musicologo/escuchar ----
  function grabarFragmento(ms) {
    const tap = bridge && typeof bridge.getAudioTap === "function" ? bridge.getAudioTap() : null;
    if (!tap || !tap.ctx || tap.ctx.state !== "running" || typeof tap.ctx.createScriptProcessor !== "function") return Promise.resolve(null);
    const { ctx, node } = tap;
    const sp = ctx.createScriptProcessor(4096, 2, 1);
    const mudo = ctx.createGain();
    mudo.gain.value = 0;
    const trozos = [];
    let total = 0;
    const max = Math.ceil(ctx.sampleRate * ms / 1000);
    return new Promise((resolve) => {
      let hecho = false;
      let tope = 0;
      const fin = () => {
        if (hecho) return;
        hecho = true;
        clearTimeout(tope);
        sp.onaudioprocess = null;
        try { node.disconnect(sp); } catch { /* noop */ }
        try { sp.disconnect(); mudo.disconnect(); } catch { /* noop */ }
        const todo = new Float32Array(total);
        let o = 0;
        for (const c of trozos) { todo.set(c, o); o += c.length; }
        resolve({ muestras: todo, sampleRate: ctx.sampleRate });
      };
      sp.onaudioprocess = (e) => {
        if (!vivo) { fin(); return; }
        const ib = e.inputBuffer, n = ib.length, ch = ib.numberOfChannels || 1;
        const m = new Float32Array(n);
        for (let c = 0; c < ch; c++) { const d = ib.getChannelData(c); for (let i = 0; i < n; i++) m[i] += d[i] / ch; }
        trozos.push(m);
        total += n;
        if (total >= max) fin();
      };
      node.connect(sp);
      sp.connect(mudo);
      mudo.connect(ctx.destination);
      tope = setTimeout(fin, ms + 2500);
    });
  }

  function pintarEscuchando(texto, mix) {
    setBadge(textosEscucha(bridge ? bridge.getLang() : "es").escuchando, "escuchando");
    boxRes.replaceChildren();
    const av = document.createElement("div");
    av.className = "mus-aviso";
    av.textContent = texto;
    boxRes.append(av);
    if (mix) {
      const m = document.createElement("div");
      m.className = "mus-meta";
      m.textContent = textosEscucha(bridge ? bridge.getLang() : "es").enMix(mix);
      boxRes.append(m);
    }
  }

  /** Graba, envía y devuelve el resultado del servidor (o {ok:false, ...}). */
  async function escucharReal(est, mix) {
    const lang = bridge ? bridge.getLang() : "es";
    const TE = textosEscucha(lang);
    const g = await grabarFragmento(MS_ESCUCHA);
    if (!vivo) return { ok: false, motivo: "cerrado" };
    if (!g || g.muestras.length < g.sampleRate * 6) return { ok: false, motivo: "sin-captura", mensaje: TE.sinCaptura };
    if (rmsMuestras(g.muestras) < 0.004) return { ok: false, motivo: "silencio", escuchando: true, mensaje: TE.reintento };
    const wav = codificarWav(submuestrear(g.muestras, g.sampleRate, SR_ESCUCHA), SR_ESCUCHA);
    const estDespues = bridge.getWinampState();
    if (!estDespues || estDespues.state !== "play" || estDespues.cur !== est.cur) return { ok: false, motivo: "cambio", escuchando: true, mensaje: TE.reintento };
    try {
      const r = await fetch("/api/musicologo/escuchar", {
        method: "POST",
        credentials: "same-origin",
        headers: { "content-type": "audio/wav", "x-musicologo-contexto": encodeURIComponent(mix || "") },
        body: wav,
        signal: AbortSignal.timeout(45000),
      });
      if (r.status === 401) return { ok: false, motivo: "sesion", mensaje: TE.sesion };
      const d = await r.json().catch(() => null);
      if (!d) return { ok: false, motivo: "error", escuchando: true, mensaje: TE.reintento };
      if (!d.ok) return { ...d, mensaje: d.motivo === "sin-proveedor" ? TE.sinCaptura : TE.reintento };
      return {
        ok: true,
        metodo: "escucha-" + d.fuente,
        titulo: String(d.titulo || "").trim(),
        artista: String(d.artista || "").trim(),
        album: "",
        fuente: d.fuente === "huella" ? TE.fuenteHuella : TE.fuenteLetra,
        apunte: (d.fuente === "huella" ? TE.fuenteHuella : TE.fuenteLetra) + (mix ? " · " + TE.enMix(mix) : ""),
        duracion: Number(estDespues.duration || 0),
        transcurrido: Number(estDespues.elapsed || 0),
        letra: d.letra || "",
        clave: claveCancion(d.titulo, d.artista),
      };
    } catch {
      return { ok: false, motivo: "red", escuchando: true, mensaje: TE.reintento };
    }
  }

  async function escucharAhora(desdeContinuo = false) {
    if (!vivo || escuchandoAhora || !bridge) return;
    const est0 = bridge.getWinampState();
    const lang = bridge.getLang();
    if (!est0 || !est0.open || est0.state !== "play") {
      ultimaClave = "";
      if (!desdeContinuo) pintarResultado(identificarPistaWinamp(est0, null, { idioma: lang }), false);
      else setBadge("Parado", "aviso");
      return;
    }

    escuchandoAhora = true;
    activarNubeEscuchando();
    try {
    pistaVista = claveRapidaDe(est0);
    btnEscuchar.disabled = true;
    setBadge(textosEscucha(lang).escuchando, "escuchando");

    const inicio = performance.now();
    const durMuestra = desdeContinuo ? 900 : 1400;
    let hayAudioAlgunaVez = false;
    let maxRms = 0;
    let maxFreq = 0;
    let mejorDb = -60;
    let ultimoPerfil = "equilibrada";
    let audioAnalizable = false;
    const picosMs = [];
    let ultimoPico = 0;

    await new Promise((resolve) => {
      const paso = () => {
        if (!vivo) { resolve(); return; }
        const sig = bridge.getAudioSignal();
        if (sig && sig.running && sig.freq && sig.wave) {
          audioAnalizable = true;
          const m = analizarFrecuencias(sig.freq, sig.wave, 12);
          if (m.hayAudio) hayAudioAlgunaVez = true;
          if (m.rms > maxRms) maxRms = m.rms;
          if (m.energiaFreq > maxFreq) maxFreq = m.energiaFreq;
          if (m.nivelDb > mejorDb) mejorDb = m.nivelDb;
          ultimoPerfil = m.perfilEspectral;
          const ahora = performance.now();
          if (m.rms > Math.max(0.03, maxRms * 0.72) && ahora - ultimoPico > 260) {
            picosMs.push(ahora);
            ultimoPico = ahora;
          }
        }
        if (performance.now() - inicio >= durMuestra) resolve();
        else timerEscucha = setTimeout(paso, 90);
      };
      paso();
    });

    if (!vivo) return;
    const est1 = bridge.getWinampState();
    let reconocimientoExterno = null;
    if (est1 && est1.state === "play" && est1.track && !est1.track.title && est1.track.src) {
      reconocimientoExterno = await consultarIcySiAplica(est1);
    }
    if (!vivo) return;

    const muestra = {
      hayAudio: hayAudioAlgunaVez,
      rms: maxRms,
      energiaFreq: maxFreq,
      nivelDb: audioAnalizable ? mejorDb : null,
      perfilEspectral: ultimoPerfil,
      bpmEstimado: estimarBpm(picosMs),
      duracionMuestraMs: Math.round(performance.now() - inicio),
      audioAnalizable,
    };

    const res = identificarPistaWinamp(est1, muestra, { idioma: lang, reconocimientoExterno });
    const track1 = est1 && est1.track ? est1.track : null;
    const mix = res.ok && esRecopilatorio(track1, est1.duration) ? String((track1 && (track1.title || track1.name)) || res.titulo || "") : "";
    // Recopilatorio/mix, botón «Escuchar Winamp» o modo «Continua»: escucha real (#8381).
    if (mix && est1 && est1.state === "play") {
      const porCapitulo = await cancionPorCapitulos(est1, mix);
      if (!vivo) return;
      if (porCapitulo) {
        const estAhora = bridge.getWinampState();
        if (estAhora && estAhora.state === "play" && estAhora.cur === est1.cur) {
          const cambio = porCapitulo.clave !== ultimaClave;
          ultimaClave = porCapitulo.clave;
          if (cambio || !desdeContinuo || !ultimoResultado || ultimoResultado.clave !== porCapitulo.clave) pintarResultado(porCapitulo, cambio);
          else setBadge("Identificada", "ok");
          proximaEscucha = Date.now() + 5000;
          return;
        }
      }
    }

    const real = res.ok && !(reconocimientoExterno && reconocimientoExterno.ok) && (!!mix || !desdeContinuo || continuo);
    if (!real) {
      const cambio = res.ok && res.clave !== ultimaClave;
      if (res.ok) ultimaClave = res.clave;
      pintarResultado(res, !desdeContinuo || cambio);
      escuchandoAhora = false;
      btnEscuchar.disabled = false;
      return;
    }

    const TE = textosEscucha(lang);
    if (mix) {
      // Nunca se muestra el nombre del recopilatorio como si fuera la canción.
      if (!ultimoResultado || !ultimoResultado.ok || !String(ultimoResultado.metodo || "").startsWith("escucha")) pintarEscuchando(TE.escuchandoMix(mix), mix);
      else setBadge(TE.escuchando, "escuchando");
    } else {
      const cambio = res.clave !== ultimaClave;
      if (cambio || !desdeContinuo) pintarResultado(res, false);
      ultimaClave = res.clave;
      setBadge(TE.escuchando, "escuchando");
    }

    const oido = await escucharReal(est1, mix);
    if (!vivo) return;
    if (oido.ok && oido.titulo) {
      reintentosManual = 0;
      const cambio = oido.clave !== ultimaClave;
      ultimaClave = oido.clave;
      pintarResultado(oido, cambio);
      proximaEscucha = Date.now() + MS_ENTRE_ESCUCHAS_MIX;
    } else {
      proximaEscucha = Date.now() + MS_REINTENTO;
      if (oido.motivo === "sesion" || oido.motivo === "sin-captura") {
        if (mix) pintarEscuchando(oido.mensaje, mix);
        else setBadge(tx("Sin escucha", "No listening"), "aviso");
        if (mix) setBadge(tx("Sin escucha", "No listening"), "aviso");
        proximaEscucha = Date.now() + 60000;
      } else if (mix) {
        if (!ultimoResultado || !String(ultimoResultado.metodo || "").startsWith("escucha")) pintarEscuchando(TE.reintento, mix);
        setBadge(TE.escuchando, "escuchando");
      } else {
        setBadge(res.ok ? tx("Identificada", "Identified") : TE.escuchando, res.ok ? "ok" : "escuchando");
      }
      // Sin «Continua», un par de reintentos automáticos en recopilatorios.
      if (!continuo && mix && reintentosManual < 2) {
        reintentosManual++;
        setTimeout(() => { if (vivo && !escuchandoAhora) void escucharAhora(true); }, MS_REINTENTO);
      }
    }
    } finally {
      escuchandoAhora = false;
      btnEscuchar.disabled = false;
      desactivarNubeEscuchando();
    }
  }

  btnEscuchar.addEventListener("click", () => { void escucharAhora(false); });
  btnVerVideo.addEventListener("click", () => { void buscarYMostrarVideo(); });
  btnContinuo.addEventListener("click", () => {
    continuo = !continuo;
    btnContinuo.classList.toggle("activo", continuo);
    btnContinuo.setAttribute("aria-pressed", continuo ? "true" : "false");
  });
  btnAnunciar.addEventListener("click", () => {
    if (!ultimoResultado || !ultimoResultado.ok) return;
    const lang = bridge ? bridge.getLang() : "es";
    hablarMasculino(fraseAnuncio(ultimoResultado, lang), lang);
  });

  timerContinuo = setInterval(() => {
    if (!vivo || !continuo || escuchandoAhora || !bridge) return;
    const est = bridge.getWinampState();
    if (!est || !est.open || est.state !== "play") {
      pistaVista = "";
      if (ultimaClave) {
        ultimaClave = "";
        setBadge(tx("Parado", "Stopped"), "aviso");
      }
      return;
    }
    if (esRecopilatorio(est.track, est.duration)) {
      // Dentro de un recopilatorio la clave de la pista no cambia: se re-escucha cada ~25 s
      // (8 s tras una escucha sin confianza) para detectar el cambio de canción.
      if (Date.now() >= proximaEscucha) void escucharAhora(true);
      return;
    }
    const claveRapida = claveRapidaDe(est);
    if (claveRapida && claveRapida !== pistaVista) {
      pistaVista = claveRapida;
      void escucharAhora(true);
    }
  }, 1800);

  pintarHistorial();
  limpieza = () => {
    vivo = false;
    desactivarNubeEscuchando();
    impGen++;
    if (rafId) cancelAnimationFrame(rafId);
    if (timerEscucha) clearTimeout(timerEscucha);
    if (timerContinuo) clearInterval(timerContinuo);
    if (timerImpSondeo) clearTimeout(timerImpSondeo);
    try { window.speechSynthesis && window.speechSynthesis.cancel(); } catch { /* noop */ }
  };

  if (opts.autoEscuchar !== false) {
    setTimeout(() => { if (vivo) void escucharAhora(false); }, 180);
  }
}
