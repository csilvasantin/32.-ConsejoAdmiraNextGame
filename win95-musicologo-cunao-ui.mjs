/**
 * El Musicólogo · ventana de vídeo «Cuñao» (24-12-2026, Carlos):
 *   «el boton de cuñao (que es el tipico sabias que) en castellano sobre la canción que esta sonando (video de 30 segundos
 *   en bucle…) a la derecha de Musica» y «ponlo a la derecha del musicologo como un video separado y que cada zona se pueda
 *   poner a pantalla completa igual que cerrar».
 *
 * - Botón «🤓 Cuñao» justo a la derecha de «🎧 Música» (#asistEscucha) en #asistf.
 * - Al pulsarlo abre una ventana Win95 independiente (#cunaoWin) a la derecha de El Musicólogo (#asistf), sin taparla:
 *   arrastrable, redimensionable, con minimizar, maximizar/pantalla completa (□) y cerrar (×) en su barra de título.
 * - Reel visual en bucle continuo de 30 s con 4 escenas sincronizadas, barra de progreso segmentada y botones
 *   ⏸/▶ Pausa, ↻ Reiniciar 30s, 🎲 Otro dato y 🔊 Contarlo (voz masculina en español de España).
 * - Nunca corta, silencia ni duplica la música: el videoclip de fondo solo se usa silenciado y solo si la canción suena en
 *   Winamp; con Modo DJ (el vídeo del DJ es el que suena) se usa la miniatura con efecto Ken Burns.
 * - El ecualizador es el espectro real de la fuente que escucha El Musicólogo (micrófono, pestaña o equipo, Winamp o
 *   Admira Media Player), leído del AnalyserNode. En silencio, o si el audio no se puede leer, las barras se quedan abajo.
 * - Solo cuenta datos de lo que suena: si El Musicólogo deja de confirmar la canción, se retira. Los anteriores quedan en
 *   el historial junto a «bucle» y al abrirlos se marcan como «no suena ahora».
 * - Sigue la canción que suena (Winamp identificado o pista del Modo DJ) y se actualiza sola si cambia.
 */
import {
  DURACION_CUNAO, TRAMOS_CUNAO, escenaEn, formatearReloj, curiosidadesCuradas, elegirCurada, curiosidadGenerica,
} from "./win95-musicologo-cunao-lib.mjs";
import { textoSegundos } from "./win95-musicologo-escucha-lib.mjs?v=20261227-b1";
import { elegirVozMasculina, esVozFemenina } from "./win95-musicologo-lib.mjs";
import {
  textosCunaoVacio, MODOS_FUENTE, etiquetaModo, bandasEspectro, caidaBarras, estadoEcualizador, textoFuente,
} from "./win95-musicologo-fuentes-lib.mjs?v=20261227-eq2";

const ID_RE = /^[A-Za-z0-9_-]{11}$/;
let instalado = false;
let abierto = false;
let win = null;
let boton = null;
let sondeo = 0;
let raf = 0;
let cancion = null;       // { titulo, artista, videoId, origen }
let claveActual = "";
let dato = null;
let contados = [];        // titulares ya contados de la canción actual
let peticion = 0;
let reloj = { base: 0, acumulado: 0, pausado: false };
let vueltas = 0;
let escenaPintada = -1;
let fondoClave = "";
let djFrameVisto = null;
const N_EQ = 16;
let barrasEq = [];
let nivelesEq = new Array(N_EQ).fill(0);
let eqAntes = 0;
let eqTexto = "";
const CLAVE_HIST = "win95-cunao-historial";
const MAX_HIST = 30;
let historial = leerHistorial();
let fijado = null; // { claveViva } mientras se mira un dato del historial

const escritorio = () => document.querySelector("#desk") || document.body;

function css() {
  if (document.getElementById("cunaoEstilo")) return;
  const s = document.createElement("style");
  s.id = "cunaoEstilo";
  s.textContent = [
    "#asistf .asist-iot #asistCunao[aria-pressed=\"true\"]{box-shadow:inset -1px -1px #fff,inset 1px 1px #0a0a0a,inset -2px -2px #dfdfdf,inset 2px 2px #808080;background:#d8d8d8;font-weight:bold}",
    "#cunaoWin{display:none;flex-direction:column;min-width:260px;min-height:200px}",
    "#cunaoWin .body{flex:1 1 auto;min-height:0;display:flex;flex-direction:column;background:#000;padding:2px;overflow:hidden}",
    "#cunaoWin .cunao-cab{flex:none;display:flex;align-items:center;gap:6px;background:#10131f;color:#f8fafc;font:bold 11px Tahoma,sans-serif;padding:3px 6px;border-bottom:1px solid #334155}",
    "#cunaoWin .cunao-cab .cunao-can{flex:0 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#fde68a}",
    "#cunaoWin .cunao-puntos{flex:none;margin-left:-4px;color:#fde68a}",
    "#cunaoWin .cunao-puntos i{font-style:normal;animation:cunaoPunto 1.2s infinite both}#cunaoWin .cunao-puntos i:nth-child(2){animation-delay:.2s}#cunaoWin .cunao-puntos i:nth-child(3){animation-delay:.4s}",
    "@keyframes cunaoPunto{0%,100%{opacity:.15}40%{opacity:1}}",
    "#cunaoWin .cunao-crono{flex:none;margin-left:auto;font-weight:normal;color:#7dd3fc;font-variant-numeric:tabular-nums}",
    "#cunaoWin .cunao-cab .cunao-org{flex:none;font-weight:normal;color:#94a3b8;font-size:10px}",
    "#cunaoWin .cunao-escena{position:relative;flex:1 1 auto;min-height:90px;overflow:hidden;background:#05060c}",
    "#cunaoWin .cunao-fondo{position:absolute;inset:0;overflow:hidden}",
    "#cunaoWin .cunao-fondo img{position:absolute;left:-6%;top:-6%;width:112%;height:112%;object-fit:cover;animation:cunaoKen 30s ease-in-out infinite alternate;filter:saturate(1.1)}",
    "#cunaoWin .cunao-fondo.quieto img{animation:none}",
    "#cunaoWin .cunao-fondo iframe{position:absolute;left:0;top:-60px;width:100%;height:calc(100% + 120px);border:0;pointer-events:none}",
    "#cunaoWin .cunao-velo{position:absolute;inset:0;background:linear-gradient(180deg,rgba(0,0,0,.25) 0%,rgba(0,0,0,.15) 40%,rgba(0,0,0,.78) 100%);pointer-events:none}",
    "#cunaoWin .cunao-eq{flex:none;padding:5px 6px 3px;background:#05060c;border-bottom:1px solid #334155}",
    "#cunaoWin .cunao-eq-b{display:flex;align-items:flex-end;gap:2px;height:36px}",
    "#cunaoWin .cunao-eq-t{margin-top:3px;font:10px/1.25 Tahoma,sans-serif;color:#cbd5e1;text-align:right}",
    "#cunaoWin .cunao-eq:not([data-estado=\"sonando\"]) .cunao-eq-t{color:#94a3b8}",
    "#cunaoWin .cunao-eq i{display:block;flex:1 1 0;height:100%;background:linear-gradient(#ef4444,#fde047 35%,#22c55e);transform:scaleY(.04);transform-origin:50% 100%}",
    "#cunaoWin.cunao-pausa .cunao-fondo img{animation-play-state:paused}",
    "#cunaoWin .cunao-part{position:absolute;width:5px;height:5px;border-radius:50%;background:rgba(253,224,71,.7);animation:cunaoPart 6s linear infinite}",
    "#cunaoWin .cunao-tarjeta{position:absolute;left:0;right:0;bottom:0;padding:10px 14px 12px;color:#fff;text-shadow:0 2px 4px rgba(0,0,0,.9);animation:cunaoEntra .45s ease-out}",
    "#cunaoWin .cunao-etiq{display:inline-block;background:#facc15;color:#111;font:bold 11px Tahoma,sans-serif;padding:2px 7px;letter-spacing:.5px;margin-bottom:6px;text-shadow:none;box-shadow:2px 2px 0 rgba(0,0,0,.6)}",
    "#cunaoWin .cunao-txt{font:bold 17px/1.3 Tahoma,Arial,sans-serif;color:#fff}",
    "#cunaoWin .cunao-txt.gancho{font-size:20px;color:#fde047}",
    "#cunaoWin [hidden]{display:none!important}",
    "#cunaoWin > .grip{position:absolute;right:2px;bottom:2px;width:13px;height:13px;z-index:200;cursor:nwse-resize;background:linear-gradient(135deg,transparent 0 40%,#808080 40% 50%,transparent 50% 60%,#808080 60% 70%,transparent 70% 80%,#808080 80% 90%,transparent 90%)}",
    "#cunaoWin.max > .grip{display:none}",
    "#cunaoWin .cunao-aviso{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:safe center;gap:10px;text-align:center;padding:12px 18px;overflow:auto;color:#fde68a;font:bold 13px/1.5 Tahoma,sans-serif}",
    "#cunaoWin .cunao-aviso-acc{display:flex;flex-wrap:wrap;gap:6px;justify-content:center;max-width:460px}",
    "#cunaoWin .cunao-aviso-acc .btn{font:11px Tahoma,sans-serif;padding:3px 9px;cursor:pointer;white-space:nowrap}",
    "#cunaoWin .cunao-prog{flex:none;display:flex;gap:3px;padding:4px 4px 2px;background:#10131f}",
    "#cunaoWin .cunao-seg{position:relative;height:5px;background:#334155;overflow:hidden}",
    "#cunaoWin .cunao-seg b{position:absolute;left:0;top:0;bottom:0;width:0;background:#facc15;display:block}",
    "#cunaoWin .cunao-ctrl{flex:none;display:flex;flex-wrap:wrap;align-items:center;gap:4px;background:#c0c0c0;padding:3px 4px}",
    "#cunaoWin .cunao-ctrl .btn{min-width:0;padding:1px 6px;font:11px Tahoma,sans-serif;cursor:pointer}",
    "#cunaoWin .cunao-reloj{margin-left:auto;font:bold 11px 'Courier New',monospace;background:#000;color:#39ff14;padding:1px 5px;border:1px inset #808080}",
    "#cunaoWin .cunao-bucle{font:10px Tahoma,sans-serif;color:#202020}",
    "#cunaoWin .cunao-fuente{flex:none;background:#c0c0c0;color:#303030;font:10px Tahoma,sans-serif;padding:0 5px 2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
    "#cunaoWin.max .cunao-txt{font-size:34px}#cunaoWin.max .cunao-txt.gancho{font-size:42px}#cunaoWin.max .cunao-etiq{font-size:18px}",
    "#cunaoWin.max .cunao-eq-b{height:96px}#cunaoWin.max .cunao-eq-t{font-size:13px}",
    "#cunaoWin .cunao-ctrl select{font:11px Tahoma,sans-serif;max-width:150px}",
    "@keyframes cunaoKen{0%{transform:scale(1) translate(0,0)}100%{transform:scale(1.16) translate(-3%,-2%)}}",
    "@keyframes cunaoPart{0%{transform:translateY(110%);opacity:0}15%{opacity:.9}100%{transform:translateY(-120%);opacity:0}}",
    "@keyframes cunaoEntra{0%{opacity:0;transform:translateY(14px)}100%{opacity:1;transform:translateY(0)}}",
    "@media (prefers-reduced-motion: reduce){#cunaoWin .cunao-fondo img,#cunaoWin .cunao-part,#cunaoWin .cunao-puntos i{animation:none}}",
  ].join("\n");
  document.head.append(s);
}

// ---------- Canción que suena ----------
function idDeSrc(src) {
  const m = String(src || "").match(/\/embed\/([A-Za-z0-9_-]{11})/);
  return m ? m[1] : "";
}

export function cancionSonando() {
  const djFrame = document.querySelector("#musDjFrame");
  const djTit = document.querySelector("#musDjTitulo");
  if (djFrame && djTit) {
    // «🎧 DJ · Navidad · Wham! – Last Christmas»
    const txt = String(djTit.textContent || "").replace(/^🎧\s*DJ\s*·\s*/, "");
    const partes = txt.split(" · ");
    const cancionTxt = partes.length > 1 ? partes.slice(1).join(" · ") : txt;
    const sep = cancionTxt.split(" – ");
    const artista = sep.length > 1 ? sep[0].trim() : "";
    const titulo = (sep.length > 1 ? sep.slice(1).join(" – ") : cancionTxt).trim();
    if (titulo) return { titulo, artista, videoId: idDeSrc(djFrame.getAttribute("src")), origen: "dj" };
  }
  const panel = document.querySelector("#asistMusicologo");
  const viva = panel && panel.dataset.cancionViva !== "0"; // El Musicólogo la marca «0» cuando ya no suena
  const t = viva && panel.querySelector("#musRes .mus-titulo");
  if (t) {
    const titulo = String(t.textContent || "").replace(/^♪\s*/, "").trim();
    const a = panel.querySelector("#musRes .mus-artista");
    const artista = a ? String(a.textContent || "").split(" · ")[0].trim() : "";
    const ifr = document.querySelector("#musVideoBox iframe");
    if (titulo) return { titulo, artista, videoId: ifr ? idDeSrc(ifr.getAttribute("src")) : "", origen: "winamp" };
  }
  return null;
}

const claveDe = (c) => (c ? (c.artista + "|" + c.titulo).toLowerCase() : "");

// ---------- Reloj del bucle ----------
const velocidad = () => Math.max(0.1, Number(window.__cunaoVelocidad) || 1);
function ahoraBucle() {
  if (reloj.pausado) return reloj.acumulado % DURACION_CUNAO;
  return (reloj.acumulado + ((performance.now() - reloj.base) / 1000) * velocidad()) % DURACION_CUNAO;
}
function totalBucle() {
  return reloj.pausado ? reloj.acumulado : reloj.acumulado + ((performance.now() - reloj.base) / 1000) * velocidad();
}
function reiniciarReloj() { reloj = { base: performance.now(), acumulado: 0, pausado: false }; vueltas = 0; escenaPintada = -1; }

// ---------- Ventana ----------
function crearVentana() {
  if (win && win.isConnected) return win;
  win = document.createElement("div");
  win.id = "cunaoWin";
  win.className = "win";
  win.setAttribute("data-display", "flex");
  win.setAttribute("aria-label", "Cuñao · ¿Sabías que…? · vídeo de 30 segundos en bucle");
  win.innerHTML =
    '<div class="tb"><span aria-hidden="true">🤓</span><span class="t" id="cunaoTitulo">Cuñao · ¿Sabías que…?</span>' +
      '<span class="x" id="cunaoMin" title="Minimizar">_</span>' +
      '<span class="x" id="cunaoMax" data-max="cunaoWin" title="Pantalla completa / maximizar">□</span>' +
      '<span class="x gap" id="cunaoCerrar" title="Cerrar">×</span></div>' +
    '<div class="body">' +
      '<div class="cunao-cab"><span>🤓</span><span class="cunao-can" id="cunaoCancion">Sin canción identificada</span><span class="cunao-puntos" id="cunaoPuntos" aria-hidden="true" hidden><i>.</i><i>.</i><i>.</i></span><span class="cunao-crono" id="cunaoCrono"></span><span class="cunao-org" id="cunaoOrigen"></span></div>' +
      '<div class="cunao-eq" id="cunaoEq" data-estado="sin-fuente"><div class="cunao-eq-b" aria-hidden="true">' + "<i></i>".repeat(N_EQ) + '</div><div class="cunao-eq-t" id="cunaoEqTxt"></div></div>' +
      '<div class="cunao-escena" id="cunaoEscena">' +
        '<div class="cunao-fondo" id="cunaoFondo"></div><div class="cunao-velo"></div>' +
        '<div class="cunao-tarjeta" id="cunaoTarjeta" hidden><div class="cunao-etiq" id="cunaoEtiqueta"></div><div class="cunao-txt" id="cunaoTexto"></div></div>' +
        '<div class="cunao-aviso" id="cunaoAviso" hidden></div>' +
      '</div>' +
      '<div class="cunao-prog" id="cunaoProg" aria-hidden="true"></div>' +
      '<div class="cunao-ctrl">' +
        '<button type="button" class="btn" id="cunaoPausa" title="Pausar o seguir el vídeo de 30 s">⏸ Pausa</button>' +
        '<button type="button" class="btn" id="cunaoReiniciar" title="Volver al principio del bucle de 30 s">↻ Reiniciar 30s</button>' +
        '<button type="button" class="btn" id="cunaoOtro" title="Contar otra curiosidad de esta canción">🎲 Otro dato</button>' +
        '<button type="button" class="btn" id="cunaoContar" title="Contarlo en voz alta con voz masculina en español de España">🔊 Contarlo</button>' +
        '<select id="cunaoFuenteSel"></select>' +
        '<span class="cunao-bucle" title="Bucle infinito de 30 segundos">🔁 bucle</span>' +
        '<select id="cunaoHist"></select>' +
        '<span class="cunao-reloj" id="cunaoReloj">00:00 / 00:30</span>' +
      '</div>' +
      '<div class="cunao-fuente" id="cunaoFuente"></div>' +
    '</div>';
  escritorio().append(win);
  barrasEq = Array.from(win.querySelectorAll("#cunaoEq i"));
  const selF = win.querySelector("#cunaoFuenteSel");
  selF.title = textoFuente("Qué audio escucha y dibuja el ecualizador", "Which audio the equaliser listens to and draws", idioma());
  selF.setAttribute("aria-label", selF.title);
  for (const m of MODOS_FUENTE) selF.append(new Option(etiquetaModo(m, idioma()), m));
  selF.addEventListener("change", () => lanzarEscuchaDesdeCunao(selF.value));
  const selH = win.querySelector("#cunaoHist");
  selH.title = textoFuente("Historial de «¿Sabías que…?»: vuelve a ver uno anterior", "“Did you know…?” history: watch a previous one again", idioma());
  selH.setAttribute("aria-label", selH.title);
  selH.addEventListener("change", () => elegirHistorial(selH.value));
  pintarHistorial();
  const prog = win.querySelector("#cunaoProg");
  TRAMOS_CUNAO.forEach((t) => {
    const s = document.createElement("span");
    s.className = "cunao-seg";
    s.style.flex = String(t.finSeg - t.inicioSeg) + " 1 0";
    s.append(document.createElement("b"));
    prog.append(s);
  });
  // Controles de ventana Win95 (arrastrar, redimensionar, maximizar) si el escritorio los ofrece.
  try { if (typeof window.makeDraggable === "function") window.makeDraggable(win.querySelector(".tb"), win); else arrastrePropio(win); } catch { arrastrePropio(win); }
  try { if (typeof window.attachResize === "function") window.attachResize(win); } catch { /* noop */ }
  if (!win.querySelector(":scope > .grip")) { const g = document.createElement("i"); g.className = "grip"; g.title = "Redimensionar"; win.append(g); redimPropio(win, g); }
  win.addEventListener("pointerdown", () => { try { if (typeof window.focusWin === "function") window.focusWin(win); } catch { /* noop */ } });
  win.querySelector("#cunaoMax").addEventListener("click", (e) => { e.stopPropagation(); alternarMax(); });
  win.querySelector("#cunaoCerrar").addEventListener("click", (e) => { e.stopPropagation(); cerrarCunao(); });
  win.querySelector("#cunaoMin").addEventListener("click", (e) => {
    e.stopPropagation();
    if (win.classList.contains("max")) alternarMax();
    win.style.display = "none";
    abierto = false;
    if (boton) boton.setAttribute("aria-pressed", "false");
    pararReloj();
  });
  win.querySelector("#cunaoPausa").addEventListener("click", alternarPausa);
  win.querySelector("#cunaoReiniciar").addEventListener("click", () => { reiniciarReloj(); pintarReloj(); });
  win.querySelector("#cunaoOtro").addEventListener("click", () => { if (cancion) void cargarDato(true); });
  win.querySelector("#cunaoContar").addEventListener("click", contar);
  return win;
}

function arrastrePropio(w) {
  const tb = w.querySelector(".tb");
  let id = null, sx = 0, sy = 0, ox = 0, oy = 0;
  tb.addEventListener("pointerdown", (e) => { if (e.target.closest(".x") || w.classList.contains("max")) return; id = e.pointerId; sx = e.clientX; sy = e.clientY; ox = w.offsetLeft; oy = w.offsetTop; try { tb.setPointerCapture(id); } catch { /* noop */ } });
  tb.addEventListener("pointermove", (e) => { if (id !== e.pointerId) return; w.style.left = Math.max(0, ox + e.clientX - sx) + "px"; w.style.top = Math.max(0, oy + e.clientY - sy) + "px"; });
  const fin = (e) => { if (id === e.pointerId) id = null; };
  tb.addEventListener("pointerup", fin); tb.addEventListener("pointercancel", fin);
}

function redimPropio(w, g) {
  let id = null, sx = 0, sy = 0, ow = 0, oh = 0;
  g.style.cssText += ";position:absolute;right:1px;bottom:1px;width:14px;height:14px;cursor:nwse-resize";
  g.addEventListener("pointerdown", (e) => { if (w.classList.contains("max")) return; id = e.pointerId; sx = e.clientX; sy = e.clientY; ow = w.offsetWidth; oh = w.offsetHeight; try { g.setPointerCapture(id); } catch { /* noop */ } e.stopPropagation(); });
  g.addEventListener("pointermove", (e) => { if (id !== e.pointerId) return; w.style.width = Math.max(260, ow + e.clientX - sx) + "px"; w.style.height = Math.max(200, oh + e.clientY - sy) + "px"; });
  const fin = (e) => { if (id === e.pointerId) id = null; };
  g.addEventListener("pointerup", fin); g.addEventListener("pointercancel", fin);
}

function alternarMax() {
  if (!win) return;
  try {
    if (typeof window.winToggleMax === "function") { window.winToggleMax(win); win.querySelector("#cunaoMax").textContent = win.classList.contains("max") ? "❐" : "□"; return; }
  } catch { /* propio */ }
  if (win.classList.contains("max")) {
    win.classList.remove("max");
    const r = win._rect;
    if (r) { win.style.left = r.left; win.style.top = r.top; win.style.width = r.width; win.style.height = r.height; }
  } else {
    win._rect = { left: win.style.left, top: win.style.top, width: win.style.width, height: win.style.height };
    const d = escritorio().getBoundingClientRect();
    win.classList.add("max");
    win.style.left = "0px"; win.style.top = "0px"; win.style.width = d.width + "px"; win.style.height = d.height + "px";
  }
  win.querySelector("#cunaoMax").textContent = win.classList.contains("max") ? "❐" : "□";
}

/** Alto útil del escritorio (sin la barra de tareas si está abajo). */
function altoUtil(desk) {
  let h = desk.offsetHeight || desk.getBoundingClientRect().height;
  const tb = document.querySelector("#taskbar");
  if (tb && desk.contains(tb)) {
    const t = tb.getBoundingClientRect(), d = desk.getBoundingClientRect();
    if (t.height && t.top > d.top + d.height / 2 && getComputedStyle(tb).display !== "none") h = Math.min(h, Math.round((t.top - d.top) * (d.height ? desk.offsetHeight / d.height : 1)));
  }
  return h;
}

/**
 * Coloca la ventana de vídeo Cuñao justo a la derecha de El Musicólogo (#asistf), sin taparla.
 * Si a la derecha no cabe, la pone a la izquierda; si no cabe a ningún lado (escritorio estrecho o Musicólogo
 * maximizado), reparte el escritorio en dos mitades: El Musicólogo a la izquierda y Cuñao a la derecha.
 */
export function colocarJuntoAlMusicologo() {
  if (!win) return;
  if (win.classList.contains("max")) return;
  const desk = escritorio();
  const dr = desk.getBoundingClientRect();
  const escala = desk.offsetWidth ? dr.width / desk.offsetWidth || 1 : 1;
  const dw = desk.offsetWidth || dr.width, dh = altoUtil(desk);
  const a = document.querySelector("#asistf");
  const hueco = 6, MINW = 240;
  let al = 0, at = 0, aw = 0, ah = 0, visible = false;
  if (a && getComputedStyle(a).display !== "none") {
    const ar = a.getBoundingClientRect();
    al = (ar.left - dr.left) / escala; at = (ar.top - dr.top) / escala; aw = ar.width / escala; ah = ar.height / escala;
    visible = ar.width > 0 && ar.height > 0;
  }
  const deseado = Math.min(480, Math.max(320, Math.round(dw * 0.36)));
  let ancho = deseado;
  let alto = visible ? Math.max(220, Math.round(ah)) : Math.min(440, dh - 40);
  let left, top = visible ? Math.max(0, at) : 30;
  const derecha = dw - (al + aw) - hueco - 2;
  const izquierda = al - hueco - 2;
  if (visible && a.classList.contains("max") === false && derecha >= MINW) {
    left = al + aw + hueco;
    ancho = Math.min(deseado, derecha);
  } else if (visible && !a.classList.contains("max") && izquierda >= MINW) {
    ancho = Math.min(deseado, izquierda);
    left = al - hueco - ancho;
  } else if (visible && dw >= MINW * 2 + hueco + 4) {
    // Reparto en dos mitades: El Musicólogo se estrecha a la izquierda y Cuñao ocupa la derecha.
    const mitad = Math.floor((dw - hueco - 8) / 2);
    const anchoA = Math.min(Math.max(Math.round(aw), MINW), dw - hueco - 8 - MINW, Math.max(mitad, Math.round(dw * 0.5)));
    if (!a._cunaoRectPrevio) a._cunaoRectPrevio = { left: a.style.left, width: a.style.width };
    a.style.left = "4px";
    a.style.width = anchoA + "px";
    left = 4 + anchoA + hueco;
    ancho = dw - left - 4;
    top = Math.max(0, Math.min(at, dh - 220));
    alto = Math.max(220, Math.min(Math.round(ah) || dh - 8, dh - top - 4));
  } else {
    ancho = Math.min(deseado, dw - 8);
    left = Math.max(4, dw - ancho - 4);
  }
  if (top + alto > dh - 2) alto = Math.max(200, dh - top - 2);
  if (top < 0) top = 0;
  Object.assign(win.style, { left: Math.round(left) + "px", top: Math.round(top) + "px", width: Math.round(ancho) + "px", height: Math.round(alto) + "px" });
}

function restaurarMusicologo() {
  const a = document.querySelector("#asistf");
  if (a && a._cunaoRectPrevio) {
    a.style.left = a._cunaoRectPrevio.left;
    a.style.width = a._cunaoRectPrevio.width;
    delete a._cunaoRectPrevio;
  }
}

// ---------- Pintado ----------
function aviso(txt, acciones = null) {
  if (!win) return;
  const av = win.querySelector("#cunaoAviso");
  av.hidden = !txt;
  av.replaceChildren();
  if (txt) {
    if (Array.isArray(acciones) && acciones.length) {
      const p = document.createElement("div");
      p.className = "cunao-aviso-txt";
      p.textContent = txt;
      const bar = document.createElement("div");
      bar.className = "cunao-aviso-acc";
      for (const a of acciones) {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "btn";
        b.textContent = a.etiqueta;
        if (a.titulo) b.title = a.titulo;
        if (a.fuente) b.dataset.fuente = a.fuente;
        b.addEventListener("click", (e) => {
          e.stopPropagation();
          if (typeof a.onClick === "function") a.onClick();
        });
        bar.append(b);
      }
      av.append(p, bar);
    } else {
      av.textContent = txt;
    }
  }
  win.querySelector("#cunaoTarjeta").hidden = !!txt;
}

function pintarFondo() {
  if (!win) return;
  const fondo = win.querySelector("#cunaoFondo");
  const c = cancion;
  const clave = c ? [c.videoId, c.origen, c.titulo].join("|") : "";
  if (clave === fondoClave) return;
  fondoClave = clave;
  fondo.replaceChildren();
  fondo.classList.remove("quieto");
  if (!c) { fondo.style.background = "radial-gradient(circle at 30% 30%,#1e293b,#020617)"; return; }
  fondo.style.background = "#000";
  const id = ID_RE.test(c.videoId || "") ? c.videoId : "";
  // Videoclip silenciado solo si la canción suena en Winamp (el vídeo de abajo del Musicólogo también va silenciado).
  // En Modo DJ el vídeo del DJ es el que suena: nunca se duplica, se usa la miniatura animada.
  if (id && c.origen !== "dj") {
    const ifr = document.createElement("iframe");
    ifr.id = "cunaoVideoFondo";
    ifr.src = "https://www.youtube-nocookie.com/embed/" + id + "?mute=1&start=30&end=60&autoplay=1&controls=0&loop=1&playlist=" + id + "&modestbranding=1&playsinline=1&rel=0&disablekb=1";
    ifr.setAttribute("allow", "autoplay; encrypted-media");
    ifr.setAttribute("tabindex", "-1");
    ifr.setAttribute("aria-hidden", "true");
    ifr.title = "Videoclip de fondo (silenciado)";
    fondo.append(ifr);
  } else {
    const img = document.createElement("img");
    img.id = "cunaoMiniatura";
    img.alt = "";
    if (id) {
      img.src = "https://i.ytimg.com/vi/" + id + "/hqdefault.jpg";
      img.onerror = () => { if (img.src.includes("hqdefault")) img.src = "https://i.ytimg.com/vi/" + id + "/mqdefault.jpg"; };
    } else {
      img.src = "/windows95/icons/musicologo.svg";
      fondo.classList.add("quieto");
    }
    fondo.append(img);
  }
  for (let i = 0; i < 7; i++) {
    const p = document.createElement("span");
    p.className = "cunao-part";
    p.style.left = 6 + i * 13 + "%";
    p.style.bottom = "-8px";
    p.style.animationDelay = (i * 0.8) + "s";
    fondo.append(p);
  }
}

function pintarEscena(i) {
  if (!win || !dato) return;
  const s = dato.escenas[i];
  if (!s) return;
  escenaPintada = i;
  const tar = win.querySelector("#cunaoTarjeta");
  win.querySelector("#cunaoEtiqueta").textContent = s.etiqueta || TRAMOS_CUNAO[i].etiqueta;
  const tx = win.querySelector("#cunaoTexto");
  tx.textContent = s.texto;
  tx.classList.toggle("gancho", i === 0);
  tar.hidden = false;
  win.querySelector("#cunaoAviso").hidden = true;
  tar.style.animation = "none"; void tar.offsetWidth; tar.style.animation = "";
  win.setAttribute("data-escena", String(i));
}

function pintarReloj() {
  if (!win) return;
  const t = ahoraBucle();
  const total = totalBucle();
  const v = Math.floor(total / DURACION_CUNAO);
  if (v !== vueltas) { vueltas = v; win.setAttribute("data-vueltas", String(vueltas)); escenaPintada = -1; }
  win.querySelector("#cunaoReloj").textContent = formatearReloj(Math.floor(t) >= DURACION_CUNAO ? 0 : t) + " / 00:30";
  win.setAttribute("data-segundo", t.toFixed(2));
  const segs = win.querySelectorAll("#cunaoProg .cunao-seg b");
  TRAMOS_CUNAO.forEach((tr, i) => {
    const p = Math.max(0, Math.min(1, (t - tr.inicioSeg) / (tr.finSeg - tr.inicioSeg)));
    if (segs[i]) segs[i].style.width = (dato ? p * 100 : 0) + "%";
  });
  if (dato && cancion) {
    const i = escenaEn(t);
    if (i !== escenaPintada) pintarEscena(i);
  }
}

const idioma = () => {
  const b = window.Win95MusicologoBridge;
  return b && typeof b.getLang === "function" ? b.getLang() : "es";
};

/** Pinta el espectro real de la fuente que escucha El Musicólogo. Sin señal legible no se inventa movimiento. */
function pintarEcualizador() {
  if (!win) return;
  const api = window.Win95Musicologo;
  const senal = api && typeof api.senal === "function" ? api.senal() : null;
  const est = estadoEcualizador(senal, idioma());
  const ahora = performance.now();
  const seg = eqAntes ? Math.min(0.25, (ahora - eqAntes) / 1000) : 0;
  eqAntes = ahora;
  const objetivo = est.estado === "sonando"
    ? bandasEspectro(senal.freq, { sampleRate: senal.sampleRate, n: N_EQ })
    : new Array(N_EQ).fill(0);
  nivelesEq = caidaBarras(nivelesEq, objetivo, seg);
  for (let i = 0; i < barrasEq.length; i++) barrasEq[i].style.transform = "scaleY(" + Math.max(0.04, nivelesEq[i]).toFixed(3) + ")";
  if (est.texto !== eqTexto) {
    eqTexto = est.texto;
    win.querySelector("#cunaoEqTxt").textContent = est.texto;
  }
  const caja = win.querySelector("#cunaoEq");
  if (caja.dataset.estado !== est.estado) caja.dataset.estado = est.estado;
  const sel = win.querySelector("#cunaoFuenteSel");
  if (senal && sel.value !== senal.modo && document.activeElement !== sel) sel.value = senal.modo;
}

function tic() {
  raf = 0;
  if (!abierto) return;
  pintarReloj();
  pintarEcualizador();
  raf = requestAnimationFrame(tic);
}
function arrancarReloj() { if (!raf && abierto) raf = requestAnimationFrame(tic); }
function pararReloj() { if (raf) cancelAnimationFrame(raf); raf = 0; }

function alternarPausa() {
  if (!win) return;
  if (reloj.pausado) {
    reloj.pausado = false; reloj.base = performance.now();
  } else {
    reloj.acumulado = reloj.acumulado + ((performance.now() - reloj.base) / 1000) * velocidad();
    reloj.pausado = true;
  }
  win.classList.toggle("cunao-pausa", reloj.pausado);
  win.querySelector("#cunaoPausa").textContent = reloj.pausado ? "▶ Seguir" : "⏸ Pausa";
  try {
    const ifr = win.querySelector("#cunaoVideoFondo");
    if (ifr) ifr.contentWindow.postMessage(JSON.stringify({ event: "command", func: reloj.pausado ? "pauseVideo" : "playVideo", args: [] }), "https://www.youtube-nocookie.com");
  } catch { /* noop */ }
  pintarReloj();
}

// ---------- Voz masculina en español de España ----------
function contar() {
  const texto = dato && (dato.resumenVoz || [dato.titular, ...dato.escenas.map((s) => s.texto)].join(" "));
  if (!texto) return;
  try {
    if (window.AdmiraVoces && typeof window.AdmiraVoces.speak === "function") {
      window.AdmiraVoces.speak("Steve Wozniak", texto, { lang: "es-ES" });
      return;
    }
  } catch { /* Web Speech */ }
  try {
    if (!window.speechSynthesis || typeof SpeechSynthesisUtterance !== "function") return;
    const voces = window.speechSynthesis.getVoices() || [];
    let voz = elegirVozMasculina(voces, "es");
    if (voz && esVozFemenina(voz)) voz = null;
    if (!voz) { win.querySelector("#cunaoFuente").textContent = "Sin voz masculina en español disponible: te lo dejo por escrito."; return; }
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(texto);
    u.voice = voz; u.lang = voz.lang || "es-ES"; u.rate = 1.02; u.pitch = 0.95;
    window.speechSynthesis.speak(u);
  } catch { /* noop */ }
}

// ---------- Historial de «¿Sabías que…?» ----------
function leerHistorial() {
  try {
    const h = JSON.parse(localStorage.getItem(CLAVE_HIST) || "[]");
    return Array.isArray(h) ? h.filter((x) => x && x.cancion && x.cancion.titulo && x.dato && Array.isArray(x.dato.escenas) && x.dato.escenas.length === 4).slice(0, MAX_HIST) : [];
  } catch { return []; }
}

function guardarEnHistorial(c, d) {
  if (!c || !d || !d.titular || d.fuente === "generica") return;
  const clave = claveDe(c) + "|" + d.titular;
  const { titular, escenas, resumenVoz, fuente, indice, total } = d;
  const est = c.origen !== "dj" && window.Win95Musicologo && typeof window.Win95Musicologo.estadoFuente === "function" ? window.Win95Musicologo.estadoFuente() : null;
  const tardo = est ? Math.round(Number(est.tardo) || 0) : 0;
  historial = [{ clave, cuando: Date.now(), tardo, cancion: c, dato: { titular, escenas, resumenVoz, fuente, indice, total } }, ...historial.filter((x) => x.clave !== clave)].slice(0, MAX_HIST);
  try { localStorage.setItem(CLAVE_HIST, JSON.stringify(historial)); } catch { /* sin almacenamiento: vale para esta sesión */ }
  pintarHistorial();
}

function pintarHistorial() {
  const sel = win && win.querySelector("#cunaoHist");
  if (!sel) return;
  const hoy = new Date().toDateString();
  sel.replaceChildren(new Option(fijado
    ? textoFuente("● Volver a lo que suena", "● Back to what is playing", idioma())
    : textoFuente("🕘 Historial", "🕘 History", idioma()) + " (" + historial.length + ")", ""));
  for (const h of historial) {
    const f = new Date(h.cuando);
    const hora = f.toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" });
    const dia = f.toDateString() === hoy ? "" : f.toLocaleDateString("es-ES", { day: "2-digit", month: "2-digit" }) + " ";
    sel.append(new Option(dia + hora + " · " + (h.cancion.artista ? h.cancion.artista + " – " : "") + h.cancion.titulo + " · " + h.dato.titular + (h.tardo ? " · ⏱ " + textoSegundos(h.tardo) : ""), h.clave));
  }
  sel.value = fijado ? fijado.clave : "";
  sel.disabled = !historial.length;
}

function volverADirecto() {
  fijado = null;
  claveActual = "\u0000";
  pintarHistorial();
  revisarCancion();
}

function elegirHistorial(clave) {
  const h = historial.find((x) => x.clave === clave);
  if (!h) { volverADirecto(); return; }
  fijado = { clave, claveViva: claveDe(cancionSonando()) };
  peticion++;
  cancion = h.cancion;
  contados = [];
  pintarCancion();
  mostrarDato(h.dato);
  pintarHistorial();
}

// ---------- Datos ----------
function mostrarDato(d) {
  dato = d;
  if (!win) return;
  if (d && d.titular && !contados.includes(d.titular)) contados.push(d.titular);
  let fuente = { curada: "Dato verificado de la base de El Musicólogo", grok: "Curiosidad generada por IA, sin contrastar", generica: "Sin dato verificado todavía" }[d && d.fuente] || "";
  win.querySelector("#cunaoFuente").textContent = fuente + (d && d.total > 1 ? " · " + (((d.indice || 0) % d.total) + 1) + "/" + d.total : "");
  const cap = d && d.capsula;
  if (cap && cap.guardada) fuente += (fuente ? " · " : "") + "💾 Guardado en Admira.Store · Cápsulas" + (cap.duplicada ? " (ya estaba)" : "");
  win.querySelector("#cunaoFuente").textContent = fuente + (d && d.total > 1 ? " · " + (((d.indice || 0) % d.total) + 1) + "/" + d.total : "");
  win.setAttribute("data-capsula", cap && cap.guardada ? (cap.duplicada ? "duplicada" : "guardada") : "no");
  win.querySelector("#cunaoTitulo").textContent = "Cuñao · " + ((d && d.titular) || "¿Sabías que…?");
  reiniciarReloj();
  pintarReloj();
}

async function cargarDato(otro = false) {
  if (!cancion) return;
  const mia = ++peticion;
  const c = cancion;
  if (!otro) { dato = null; aviso("🤓 Buscando un «¿Sabías que…?» sobre " + (c.artista ? c.artista + " – " : "") + c.titulo + "…"); }
  let d = null;
  try {
    const r = await fetch("/api/musicologo/cunao", {
      method: "POST",
      credentials: "same-origin",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ titulo: c.titulo, artista: c.artista, videoId: c.videoId || undefined, origen: c.origen, evitar: otro ? contados.slice(-6) : undefined }),
    });
    if (r.ok) { const j = await r.json(); if (j && j.ok && Array.isArray(j.escenas) && j.escenas.length === 4) d = j; }
  } catch { /* respaldo local */ }
  if (mia !== peticion) return;
  if (!d) {
    const cur = curiosidadesCuradas(c.titulo, c.artista);
    d = cur.length ? { ...elegirCurada(cur, otro ? contados : [], contados.length), fuente: "curada", indice: 0, total: cur.length } : { ...curiosidadGenerica(c.titulo, c.artista), fuente: "generica" };
    if (cur.length) { const k = cur.findIndex((x) => x.titular === d.titular); d.indice = Math.max(0, k); }
  }
  mostrarDato(d);
  if (!fijado) guardarEnHistorial(c, d);
}

function pintarCancion() {
  if (!win) return;
  const c = cancion;
  const estF = window.Win95Musicologo && typeof window.Win95Musicologo.estadoFuente === "function" ? window.Win95Musicologo.estadoFuente() : null;
  const etqF = estF && estF.fuente && estF.fuente.etiqueta ? estF.fuente.etiqueta : "";
  win.querySelector("#cunaoCancion").textContent = c ? (c.artista ? c.artista + " – " : "") + c.titulo : "Sin canción identificada";
  win.querySelector("#cunaoOrigen").textContent = fijado ? textoFuente("🕘 Historial · no suena ahora", "🕘 History · not playing now", idioma()) : c ? (c.origen === "dj" ? "🎧 Modo DJ" : (etqF ? "🎧 " + etqF : "📻 Winamp")) : "";
  pintarFondo();
}

/** Puntos junto al nombre mientras busca y, a la derecha, el rato que lleva escuchando o lo que tardó en reconocerla. */
function pintarBusqueda() {
  const api = window.Win95Musicologo;
  const e = api && typeof api.estadoFuente === "function" ? api.estadoFuente() : {};
  const buscando = !cancion && !!e.buscando;
  win.querySelector("#cunaoPuntos").hidden = !buscando;
  const crono = win.querySelector("#cunaoCrono");
  const tardo = cancion && !fijado && cancion.origen !== "dj" ? Number(e.tardo) || 0 : 0;
  const txt = buscando ? "⏱ " + textoSegundos(e.segundosBuscando)
    : tardo ? "⏱ " + textoFuente("reconocida en ", "recognised in ", idioma()) + textoSegundos(Math.round(tardo)) : "";
  if (crono.textContent !== txt) crono.textContent = txt;
  crono.title = buscando ? textoFuente("Tiempo que lleva escuchando sin reconocer la canción", "Time spent listening so far", idioma()) : "";
}

function lanzarEscuchaDesdeCunao(modo) {
  try {
    if (window.Win95AsistenteBloques && typeof window.Win95AsistenteBloques.abrirSubventana === "function") {
      window.Win95AsistenteBloques.abrirSubventana("panel");
    }
  } catch { /* noop */ }
  const panel = document.querySelector("#asistMusicologo");
  if (panel) panel.classList.remove("asist-sub-cerrada");
  if (window.Win95Musicologo && typeof window.Win95Musicologo.activarFuente === "function") {
    void window.Win95Musicologo.activarFuente(modo, { reabrirPanel: true, forzarEscucha: true });
    return;
  }
  const sel = document.querySelector("#musFuenteSel");
  if (sel) {
    sel.value = modo;
    sel.dispatchEvent(new Event("change", { bubbles: true }));
  }
}

function revisarCancion() {
  mirarCancion();
  if (abierto && win) pintarBusqueda();
}

function mirarCancion() {
  if (!abierto) return;
  // Si el Musicólogo se cierra, la ventana Cuñao se cierra con él.
  const panel = document.querySelector("#asistMusicologo");
  if (!panel) { cerrarCunao(); return; }
  const c = cancionSonando();
  if (fijado) {
    // Se queda el dato elegido hasta que se identifique otra canción (o se pulse «Volver a lo que suena»).
    const viva = claveDe(c);
    if (!viva) fijado.claveViva = "";
    if (!viva || viva === fijado.claveViva) return;
    fijado = null;
    claveActual = "\u0000";
    pintarHistorial();
  }
  const api = window.Win95Musicologo;
  const senal = !c && api && typeof api.senal === "function" ? api.senal() : null;
  const oyendo = senal && senal.tipo && !senal.dj ? senal.etiqueta : "";
  const k = c ? claveDe(c) : "\u0001" + oyendo;
  if (k === claveActual) {
    // Mismo tema pero ya hay vídeo identificado: actualiza el fondo.
    if (c && cancion && c.videoId && c.videoId !== cancion.videoId) { cancion = c; pintarFondo(); }
    return;
  }
  claveActual = k;
  cancion = c;
  contados = [];
  dato = null;
  peticion++;
  pintarCancion();
  if (!c) {
    const tv = textosCunaoVacio(idioma());
    if (oyendo) aviso(tv.sinReconocer(oyendo));
    else aviso(tv.mensaje, [
      { fuente: "auto", etiqueta: tv.btnAuto, titulo: tv.tituloAuto, onClick: () => lanzarEscuchaDesdeCunao("auto") },
      { fuente: "equipo", etiqueta: tv.btnEquipo, titulo: tv.tituloEquipo, onClick: () => lanzarEscuchaDesdeCunao("equipo") },
      { fuente: "microfono", etiqueta: tv.btnMicrofono, titulo: tv.tituloMicrofono, onClick: () => lanzarEscuchaDesdeCunao("microfono") },
    ]);
    win.querySelector("#cunaoTitulo").textContent = "Cuñao · ¿Sabías que…?";
    win.querySelector("#cunaoFuente").textContent = "";
    return;
  }
  void cargarDato(false);
}

// ---------- Abrir / cerrar ----------
export function abrirCunao() {
  css();
  crearVentana();
  const yaVisible = abierto && win.style.display !== "none";
  abierto = true;
  win.style.display = "flex";
  win.style.zIndex = String(Math.max(50, (Number(document.querySelector("#asistf") && document.querySelector("#asistf").style.zIndex) || 0) + 1, ...Array.from(document.querySelectorAll("#desk > .win")).map((w) => Number(w.style.zIndex) || 0)) + 1);
  if (win.classList.contains("max") && yaVisible) { /* se queda como estaba */ }
  if (!yaVisible && !win._colocada) { colocarJuntoAlMusicologo(); win._colocada = true; }
  if (!yaVisible && win._colocada && win.dataset.recolocar === "1") colocarJuntoAlMusicologo();
  try { if (typeof window.focusWin === "function") window.focusWin(win); } catch { /* noop */ }
  if (boton) boton.setAttribute("aria-pressed", "true");
  fijado = null;
  pintarHistorial();
  reiniciarReloj();
  claveActual = "\u0000";
  revisarCancion();
  if (sondeo) clearInterval(sondeo);
  sondeo = setInterval(revisarCancion, 500);
  arrancarReloj();
}

export function cerrarCunao() {
  abierto = false;
  peticion++;
  if (sondeo) clearInterval(sondeo);
  sondeo = 0;
  pararReloj();
  if (win) {
    if (win.classList.contains("max")) alternarMax();
    win.style.display = "none";
    const f = win.querySelector("#cunaoFondo");
    if (f) f.replaceChildren();
    fondoClave = "";
  }
  if (boton) boton.setAttribute("aria-pressed", "false");
  restaurarMusicologo();
  try { if (window.speechSynthesis) window.speechSynthesis.cancel(); } catch { /* noop */ }
}

function crearBoton() {
  const musica = document.querySelector("#asistEscucha");
  if (!musica) return null;
  let b = document.querySelector("#asistCunao");
  if (!b) {
    b = document.createElement("button");
    b.type = "button";
    b.className = "btn";
    b.id = "asistCunao";
    b.setAttribute("aria-pressed", "false");
    b.title = "Cuñao: el típico «¿Sabías que…?» en castellano sobre la canción que suena, en un vídeo de 30 segundos en bucle, en una ventana aparte a la derecha de El Musicólogo";
    b.textContent = "🤓 Cuñao";
    musica.after(b);
    b.addEventListener("click", (e) => {
      e.stopPropagation();
      if (abierto && win && win.style.display !== "none") cerrarCunao(); else abrirCunao();
    });
  }
  return b;
}

export function instalarCunao() {
  if (instalado) return;
  instalado = true;
  css();
  boton = crearBoton();
  if (!boton) {
    const obs = new MutationObserver(() => { boton = crearBoton(); if (boton) obs.disconnect(); });
    obs.observe(document.documentElement, { childList: true, subtree: true });
  }
  window.Win95MusicologoCunao = { abrir: abrirCunao, cerrar: cerrarCunao, cancionSonando, colocar: colocarJuntoAlMusicologo };
}

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", instalarCunao);
else instalarCunao();
