/**
 * El Musicólogo · Modo DJ en el panel de Win95 (24-12-2026, Carlos):
 * «al lado de historial le ponemos tema y si introducimos navidad el musicologo busca la mejor musica
 *  para navidad y la pincha (con una animación de la nube tipo dj)».
 *
 * Módulo aparte para no chocar con el panel principal: mostrarMusicologo() lo instala con
 *   instalarDjMusicologo({ panel, ventana, boxVideo, bridge, tx, hablar, vozAuto, setBadge, antesDePinchar, alDetenerEscucha })
 * y recibe { detener, destruir, activo }.
 */
import { SUGERENCIAS_TEMA, limpiarTema } from "./win95-musicologo-dj-lib.mjs";

const ORIGEN_YT = "https://www.youtube-nocookie.com";

const CSS_DJ = [
  "#asistMusicologo .mus-ctrls:has(.mus-dj){flex-wrap:wrap}",
  "#asistMusicologo .mus-dj{display:inline-flex;align-items:center;gap:2px;flex:none}",
  "#asistMusicologo .mus-dj-tema{font:11px Tahoma,sans-serif;width:104px;min-width:0;height:21px;box-sizing:border-box;background:#fff;color:#000;border:2px inset #dfdfdf;padding:0 3px}",
  "#asistMusicologo .mus-dj-btn{font:11px Tahoma,sans-serif;height:21px;padding:0 6px;cursor:pointer;white-space:nowrap}",
  "#asistMusicologo .mus-dj-btn.activo{font-weight:bold}",
  "#asistf #musVideoBox.mus-dj-activo{display:block}",
  "#asistf #musVideoBox .mus-dj-hd{display:flex;align-items:center;gap:6px;margin-bottom:5px}",
  "#asistf #musVideoBox .mus-dj-t{font:bold 11px Tahoma,sans-serif;color:#fde68a;flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
  "#asistf #musVideoBox .mus-dj-nav{display:inline-flex;align-items:center;gap:3px;flex:none}",
  "#asistf #musVideoBox .mus-dj-nav .btn{padding:1px 6px;font:10px Tahoma,sans-serif;cursor:pointer}",
  "#asistf #musVideoBox .mus-dj-nav span{font:10px Tahoma,sans-serif;color:#cbd5e1}",
  "#asistf #musVideoBox .mus-dj-pres{font:11px/1.4 Tahoma,sans-serif;color:#e5eefc;margin-bottom:5px}",
  "#asistf #musVideoBox .mus-dj-pres small{display:block;color:#94a3b8;font-style:italic}",
  "#asistf #musVideoBox .mus-dj-cola{list-style:none;margin:4px 0 0;padding:3px 0 0;border-top:1px dotted #334155;max-height:170px;overflow-y:auto}",
  "#asistf #musVideoBox .mus-dj-cola li{margin:0}",
  "#asistf #musVideoBox .mus-dj-cola button{display:flex;gap:6px;width:100%;text-align:left;background:transparent;border:0;color:#cbd5e1;font:10px/1.5 Tahoma,sans-serif;cursor:pointer;padding:1px 4px}",
  "#asistf #musVideoBox .mus-dj-cola button:hover{background:#1e293b;color:#fff}",
  "#asistf #musVideoBox .mus-dj-cola li.suena button{background:#3b2f0b;color:#fde68a;font-weight:bold}",
  "#asistf #musVideoBox .mus-dj-cola li.sonada button{color:#64748b}",
  "#asistf #musVideoBox .mus-dj-cola .n{flex:none;width:16px;text-align:right;color:#7dd3fc}",
  "#asistf #musVideoBox .mus-dj-cola .q{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
  "#asistf #musVideoBox .mus-dj-cola .d{flex:none;color:#94a3b8}",
  "#asistf #musVideoBox .mus-dj-fin{font:bold 11px Tahoma,sans-serif;color:#86efac;margin-top:4px}",
  // Nubecita DJ vectorial: mismo SVG escalable que escucha/éxito/decepción.
  "#asistCara .mus-nube-fx .solo-dj{display:none}",
  "#asistCara.mus-nube-dj .mus-nube-fx{display:block;position:absolute;inset:0;z-index:5;pointer-events:none;overflow:hidden}",
  "#asistCara.mus-nube-dj .mus-nube-fx .solo-dj{display:inline}",
  "#asistCara.mus-nube-dj iframe:not(.asist-clip){visibility:hidden}",
  "@keyframes musDjGirar{0%{transform:rotate(0)}100%{transform:rotate(360deg)}}",
  "@keyframes musDjScratch{0%,100%{transform:rotate(-9deg)}50%{transform:rotate(9deg)}}",
  "@keyframes musDjVu{0%,100%{transform:scaleY(.25)}35%{transform:scaleY(1)}60%{transform:scaleY(.5)}80%{transform:scaleY(.8)}}",
  "@keyframes musDjNeon{0%,100%{opacity:.25}50%{opacity:1}}",
  "@keyframes musDjCabeza{0%,100%{transform:rotate(-5deg) translateY(0)}50%{transform:rotate(5deg) translateY(-2px)}}",
  "@keyframes musDjBrazo{0%,100%{transform:rotate(0)}50%{transform:rotate(-14deg)}}",
  "@media (prefers-reduced-motion:no-preference){",
  "#asistCara.mus-nube-dj .nube-propia{animation:musDjCabeza .6s ease-in-out infinite;transform-origin:200px 88px}",
  "#asistCara.mus-nube-dj .vinilo{animation:musDjGirar 1.8s linear infinite;transform-box:fill-box;transform-origin:50% 50%}",
  "#asistCara.mus-nube-dj .vinilo.v2{animation-duration:2.3s;animation-direction:reverse}",
  "#asistCara.mus-nube-dj .brazo-scratch{animation:musDjScratch .5s ease-in-out infinite;transform-box:view-box;transform-origin:163px 90px}",
  "#asistCara.mus-nube-dj .vu{animation:musDjVu .7s steps(4,end) infinite;transform-box:fill-box;transform-origin:50% 100%}",
  "#asistCara.mus-nube-dj .vu.u2{animation-duration:.5s}#asistCara.mus-nube-dj .vu.u3{animation-duration:.9s;animation-delay:.2s}",
  "#asistCara.mus-nube-dj .vu.u4{animation-duration:.6s;animation-delay:.1s}#asistCara.mus-nube-dj .vu.u5{animation-duration:.8s;animation-delay:.3s}",
  "#asistCara.mus-nube-dj .neon{animation:musDjNeon 1.2s ease-in-out infinite}",
  "#asistCara.mus-nube-dj .neon.e2{animation-delay:.6s}",
  "#asistCara.mus-nube-dj .brazo-dj{animation:musDjBrazo .6s ease-in-out infinite;transform-box:view-box;transform-origin:232px 80px}",
  "#asistCara.mus-nube-dj .nota{animation:musSvgNota 2.2s linear infinite}",
  "}",
].join("\n");

function asegurarCss() {
  if (document.getElementById("musDjEstilo")) return;
  const s = document.createElement("style");
  s.id = "musDjEstilo";
  s.textContent = CSS_DJ;
  document.head.append(s);
}

function plato(cx, cy, clase) {
  return '<g transform="translate(' + cx + ' ' + cy + ')">' +
    '<circle r="17" cx="0" cy="0" fill="#1f2937" stroke="#94a3b8" stroke-width="1.2"/>' +
    '<g class="vinilo ' + clase + '">' +
      '<circle r="15" cx="0" cy="0" fill="#0b0b0f" stroke="#374151" stroke-width=".6"/>' +
      '<circle r="11.5" cx="0" cy="0" fill="none" stroke="#2b2f3a" stroke-width=".7"/>' +
      '<circle r="8.5" cx="0" cy="0" fill="none" stroke="#2b2f3a" stroke-width=".7"/>' +
      '<circle r="5" cx="0" cy="0" fill="#f472b6"/>' +
      '<rect x="-.6" y="-14.5" width="1.2" height="5" fill="#e5e7eb" opacity=".8"/>' +
      '<circle r="1" cx="0" cy="0" fill="#111"/>' +
    "</g></g>";
}

/** Piezas DJ que se añaden al MISMO <svg> de la nubecita (cascos DJ, mesa de mezclas, platos, brazo, VU, neón). */
function piezasDjSvg() {
  let vu = '<g class="vu-cabina" transform="translate(300 112)"><rect x="-3" y="-22" width="33" height="25" fill="#050510" stroke="#22d3ee" stroke-width=".7"/>';
  for (let i = 0; i < 5; i++) vu += '<g transform="translate(' + i * 6 + ' 0)"><rect class="vu u' + (i + 1) + '" x="0" y="-19" width="4" height="19" fill="' + ["#22c55e", "#a3e635", "#facc15", "#fb923c", "#ef4444"][i] + '"/></g>';
  vu += "</g>";
  return '<g class="solo-dj">' +
    // Destellos neón sutiles
    '<ellipse class="neon e1" cx="200" cy="112" rx="150" ry="6" fill="#a855f7" opacity=".35"/>' +
    '<ellipse class="neon e2" cx="200" cy="112" rx="110" ry="4" fill="#22d3ee" opacity=".35"/>' +
    '<circle class="neon e2" cx="118" cy="24" r="3" fill="#f472b6"/><circle class="neon e1" cx="284" cy="20" r="3" fill="#22d3ee"/>' +
    // Cascos de DJ (más grandes, con luz neón)
    '<g transform="translate(200 30)"><g class="cascos-dj">' +
      '<path d="M-27 13 V2 C-27 -18 27 -18 27 2 V13" fill="none" stroke="#0f172a" stroke-width="6"/>' +
      '<path d="M-27 13 V2 C-27 -18 27 -18 27 2 V13" fill="none" stroke="#22d3ee" stroke-width="1.8"/>' +
      '<rect x="-34" y="8" width="13" height="19" rx="4" fill="#111827" stroke="#a855f7" stroke-width="1.8"/><circle cx="-27.5" cy="17.5" r="3" fill="#f472b6"/>' +
      '<rect x="21" y="8" width="13" height="19" rx="4" fill="#111827" stroke="#a855f7" stroke-width="1.8"/><circle cx="27.5" cy="17.5" r="3" fill="#f472b6"/>' +
    "</g></g>" +
    // Brazo del DJ sobre el plato izquierdo
    '<g class="brazo-dj"><path d="M232 80 Q222 92 206 96" fill="none" stroke="#f4f7ee" stroke-width="5" stroke-linecap="round"/><circle cx="205" cy="96" r="3" fill="#f6a6c1"/></g>' +
    // Mesa de mezclas con dos platos
    '<g class="mesa-dj">' +
      '<rect x="140" y="86" width="120" height="30" rx="3" fill="#111827" stroke="#475569" stroke-width="1.2"/>' +
      plato(163, 101, "v1") + plato(237, 101, "v2") +
      '<rect x="190" y="90" width="20" height="22" rx="1.5" fill="#1e293b" stroke="#64748b" stroke-width=".8"/>' +
      '<rect x="194" y="93" width="2" height="16" fill="#0b0b0f"/><rect x="204" y="93" width="2" height="16" fill="#0b0b0f"/>' +
      '<rect x="192.8" y="97" width="4.4" height="2.4" fill="#facc15"/><rect x="202.8" y="102" width="4.4" height="2.4" fill="#facc15"/>' +
      '<circle cx="195" cy="91.8" r="1.2" fill="#22c55e"/><circle cx="205" cy="91.8" r="1.2" fill="#ef4444"/>' +
      // Brazo (aguja) del plato izquierdo, haciendo scratch
      '<g class="brazo-scratch"><path d="M163 90 L172 86" stroke="#e5e7eb" stroke-width="1.4" stroke-linecap="round"/><circle cx="163" cy="90" r="1.8" fill="#94a3b8"/></g>' +
    "</g>" +
    vu +
    '<g class="nota n1" transform="translate(92 92)" fill="#f472b6" stroke="#000" stroke-width=".5"><ellipse rx="3.2" ry="2.3" transform="rotate(-20)"/><rect x="2.4" y="-14" width="1.4" height="14"/></g>' +
    '<g class="nota n2" transform="translate(322 60)" fill="#22d3ee" stroke="#000" stroke-width=".5"><ellipse rx="3.2" ry="2.3" transform="rotate(-20)"/><rect x="2.4" y="-14" width="1.4" height="14"/><ellipse cx="9" cy="-2" rx="3.2" ry="2.3" transform="rotate(-20 9 -2)"/><rect x="11.4" y="-16" width="1.4" height="14"/><path d="M2.6 -14 L12.6 -16 L12.6 -12.6 L2.6 -10.6 Z"/></g>' +
  "</g>";
}

/** SVG completo de respaldo si el panel principal aún no ha dibujado la nubecita vectorial. */
function svgNubeDjCompleto() {
  return '<svg viewBox="0 0 400 120" preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false">' +
    '<g transform="translate(200 64)"><g class="nube-propia">' +
      '<path d="M-44 24 C-62 24 -66 2 -48 -4 C -52 -24 -22 -34 -10 -20 C 0 -38 34 -32 34 -12 C 56 -12 62 18 40 24 Z" fill="#f4f7ee" stroke="#7bbf4a" stroke-width="3.2" stroke-linejoin="round"/>' +
      '<ellipse cx="-13" cy="2" rx="2.6" ry="3.4" fill="#333"/><ellipse cx="13" cy="2" rx="2.6" ry="3.4" fill="#333"/>' +
      '<ellipse cx="-25" cy="10" rx="5.5" ry="3" fill="#f6a6c1" opacity=".9"/><ellipse cx="25" cy="10" rx="5.5" ry="3" fill="#f6a6c1" opacity=".9"/>' +
      '<path d="M-9 9 Q0 20 9 9 Z" stroke="#333" stroke-width="1.6" fill="#c2415a" stroke-linejoin="round"/>' +
    "</g></g>" +
    piezasDjSvg() +
    '<g class="rotulo"><rect class="rotulo-fondo" x="236" y="2" width="120" height="18" rx="3" fill="#ffffe1" stroke="#000" stroke-width=".8" opacity=".92"/>' +
    '<text class="rotulo-txt" x="296" y="15" text-anchor="middle" font-family="MS Sans Serif, Tahoma, sans-serif" font-weight="bold" font-size="12" fill="#000"></text></g>' +
  "</svg>";
}

export function instalarDjMusicologo(ctx) {
  const { panel, ventana, boxVideo, bridge } = ctx;
  const tx = ctx.tx || ((es) => es);
  const EN = !!ctx.EN;
  if (!panel || !boxVideo) return { detener() {}, destruir() {}, activo: () => false };
  asegurarCss();
  const cara = ventana ? ventana.querySelector("#asistCara") : null;
  const selHist = panel.querySelector("#musHistSel");

  // ---- Control «Tema» justo a la derecha de «Historial» ----
  const dj = document.createElement("span");
  dj.className = "mus-dj";
  dj.id = "musDj";
  const listaId = "musDjSugerencias";
  dj.innerHTML =
    '<select class="mus-dj-btn" id="musDjModo" aria-label="' + tx("Buscar por", "Search by") + '"><option value="tema">' + tx("Tema", "Theme") + '</option><option value="autor">' + tx("Autor", "Artist") + "</option></select>" +
    '<input type="text" class="mus-dj-tema" id="musDjTema" list="' + listaId + '" maxlength="80" autocomplete="off" placeholder="' + tx("Tema (ej. Navidad)", "Theme (e.g. Christmas)") + '" aria-label="' + tx("Tema para la sesión DJ", "Theme for the DJ set") + '" title="' + tx("Escribe un tema y El Musicólogo hará de DJ", "Type a theme and the Musicologist will DJ") + '">' +
    '<datalist id="' + listaId + '">' + SUGERENCIAS_TEMA.map((s) => '<option value="' + s.replace(/"/g, "&quot;") + '"></option>').join("") + "</datalist>" +
    '<button type="button" class="btn mus-dj-btn" id="musDjPinchar" title="' + tx("Pinchar una playlist de este tema", "Play a playlist for this theme") + '">🎧 ' + tx("Pinchar", "Drop it") + "</button>";
  if (selHist) selHist.after(dj); else (panel.querySelector(".mus-ctrls") || panel).append(dj);
  const inpTema = dj.querySelector("#musDjTema");
  const btnPinchar = dj.querySelector("#musDjPinchar");

  const modo = dj.querySelector("#musDjModo");
  const ejemplo = inpTema.placeholder;
  const ayuda = inpTema.title;
  const etiqueta = inpTema.getAttribute("aria-label");
  const accion = btnPinchar.title;
  const valores = { tema: "", autor: "" };
  let modoAnterior = modo.value;
  modo.addEventListener("change", () => {
    valores[modoAnterior] = inpTema.value;
    modoAnterior = modo.value;
    const autor = modo.value === "autor";
    inpTema.value = valores[modo.value];
    inpTema.placeholder = autor ? "Michael Jackson" : ejemplo;
    inpTema.title = autor ? tx("Busca los 10 éxitos del artista", "Find the artist’s top 10 hits") : ayuda;
    inpTema.setAttribute("aria-label", autor ? tx("Autor o artista", "Artist or band") : etiqueta);
    if (autor) inpTema.removeAttribute("list");
    else inpTema.setAttribute("list", listaId);
    btnPinchar.title = autor ? inpTema.title : accion;
    inpTema.focus();
  });

  let vivo = true;
  let sesion = null; // { tema, temaNombre, playlist, presentacionDj }
  let indice = -1;
  let gen = 0;
  let iframeActual = null;
  let timerFrases = 0;
  let timerFraseCambio = 0;
  let idxFrase = 0;
  let fallosSeguidos = 0;
  let observador = null;

  const globo = (t) => { if (bridge && typeof bridge.setGlobo === "function") bridge.setGlobo(t); };
  const idioma = () => (bridge && typeof bridge.getLang === "function" ? bridge.getLang() : EN ? "en" : "es");

  function pausarWinamp() {
    try {
      if (bridge && typeof bridge.pauseWinamp === "function") { bridge.pauseWinamp(); return; }
      const est = bridge && typeof bridge.getWinampState === "function" ? bridge.getWinampState() : null;
      if (est && est.state === "play") {
        const b = document.querySelector("#bPause");
        if (b) b.click();
      }
    } catch { /* noop */ }
  }

  // ---- Nubecita DJ ----
  function fxActual() {
    return cara ? cara.querySelector(":scope > .mus-nube-fx") : null;
  }
  function ponerPiezasDj() {
    if (!cara) return;
    let fx = fxActual();
    if (!fx) {
      fx = document.createElement("span");
      fx.className = "mus-nube-fx";
      fx.setAttribute("aria-hidden", "true");
      fx.innerHTML = svgNubeDjCompleto();
      fx.dataset.djPropio = "1";
      cara.append(fx);
    }
    const svg = fx.querySelector("svg");
    if (svg && !svg.querySelector(".solo-dj")) svg.insertAdjacentHTML("beforeend", piezasDjSvg());
  }
  function frasesDj() {
    const nombre = sesion ? (EN ? sesion.temaNombre.en : sesion.temaNombre.es) : limpiarTema(inpTema.value);
    const nombreEn = sesion ? sesion.temaNombre.en : nombre;
    return [
      "¡En cabina! · Tema: " + nombre, "On the decks!" + (nombreEn ? " · " + nombreEn : ""),
      "¡Subiendo el volumen!", "Dropping the next track!",
      "¡Manos arriba!", "Hands up!",
    ];
  }
  function escribirFrase(avanzar) {
    const fx = fxActual();
    if (!fx) return;
    const lista = frasesDj();
    if (avanzar) idxFrase = (idxFrase + 1) % lista.length;
    const txt = fx.querySelector(".rotulo-txt");
    const fondo = fx.querySelector(".rotulo-fondo");
    if (!txt) return;
    const t = lista[idxFrase % lista.length];
    const poner = () => {
      txt.textContent = t;
      const ancho = Math.max(60, t.length * 6.6 + 14);
      if (fondo) { fondo.setAttribute("width", String(ancho)); fondo.setAttribute("x", String(296 - ancho / 2)); }
      txt.setAttribute("font-size", t.length > 22 ? "10" : "12");
    };
    let reducido = false;
    try { reducido = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch { /* noop */ }
    const rot = fx.querySelector(".rotulo");
    if (!avanzar || reducido || !rot) { poner(); return; }
    rot.classList.add("cambia");
    if (timerFraseCambio) clearTimeout(timerFraseCambio);
    timerFraseCambio = setTimeout(() => { timerFraseCambio = 0; rot.classList.remove("cambia"); poner(); }, 350);
  }
  function activarNubeDj() {
    if (!cara) return;
    // Si la nubecita estaba escuchando o con ánimo, se limpia para dejar paso al DJ.
    if (typeof ctx.limpiarNube === "function") { try { ctx.limpiarNube(); } catch { /* noop */ } }
    ponerPiezasDj();
    cara.classList.add("mus-nube-dj");
    cara.setAttribute("data-animo", "dj");
    idxFrase = 0;
    escribirFrase(false);
    if (timerFrases) clearInterval(timerFrases);
    timerFrases = setInterval(() => {
      if (!vivo || !cara.classList.contains("mus-nube-dj")) { clearInterval(timerFrases); timerFrases = 0; return; }
      if (!fxActual() || !fxActual().querySelector(".solo-dj")) ponerPiezasDj();
      escribirFrase(true);
    }, 2400);
    if (!observador) {
      observador = new MutationObserver(() => {
        if (!vivo || !cara.classList.contains("mus-nube-dj")) return;
        const fx = fxActual();
        if (!fx || !fx.querySelector(".solo-dj")) ponerPiezasDj();
      });
      observador.observe(cara, { childList: true });
    }
  }
  function desactivarNubeDj() {
    if (timerFrases) { clearInterval(timerFrases); timerFrases = 0; }
    if (timerFraseCambio) { clearTimeout(timerFraseCambio); timerFraseCambio = 0; }
    if (observador) { observador.disconnect(); observador = null; }
    if (!cara) return;
    const eraDj = cara.classList.contains("mus-nube-dj");
    cara.classList.remove("mus-nube-dj");
    if (eraDj && cara.getAttribute("data-animo") === "dj") cara.removeAttribute("data-animo");
    cara.querySelectorAll(".solo-dj").forEach((g) => g.remove());
    cara.querySelectorAll(':scope > .mus-nube-fx[data-dj-propio="1"]').forEach((f) => f.remove());
    // Si el panel principal dejó su nubecita sin ningún ánimo activo, se retira también.
    if (eraDj && !cara.classList.contains("mus-nube-escuchando") && !cara.classList.contains("mus-nube-exito") && !cara.classList.contains("mus-nube-decepcion")) {
      cara.querySelectorAll(":scope > .mus-nube-fx").forEach((f) => f.remove());
    }
  }

  // ---- Reproductor y cola ----
  function nombreTema() {
    if (!sesion) return "";
    return EN ? sesion.temaNombre.en : sesion.temaNombre.es;
  }

  function pintarCargando(tema) {
    boxVideo.hidden = false;
    boxVideo.classList.add("mus-dj-activo");
    boxVideo.replaceChildren();
    const av = document.createElement("div");
    av.className = "mus-aviso";
    av.textContent = modo.value === "autor" ? tx("Buscando los 10 éxitos de " + tema + "…", "Finding the top 10 hits by " + tema + "…") : tx("🎧 Buscando la mejor música para «" + tema + "»…", "🎧 Finding the best music for “" + tema + "”…");
    boxVideo.append(av);
  }

  function pintarAviso(texto) {
    boxVideo.hidden = false;
    boxVideo.replaceChildren();
    const av = document.createElement("div");
    av.className = "mus-aviso";
    av.textContent = texto;
    boxVideo.append(av);
  }

  function comando(func, args = []) {
    try { iframeActual && iframeActual.contentWindow && iframeActual.contentWindow.postMessage(JSON.stringify({ event: "command", func, args }), ORIGEN_YT); } catch { /* noop */ }
  }

  function pintarPista() {
    if (!sesion) return;
    const p = sesion.playlist[indice];
    boxVideo.hidden = false;
    boxVideo.classList.add("mus-dj-activo");
    boxVideo.replaceChildren();

    const hd = document.createElement("div");
    hd.className = "mus-dj-hd";
    const t = document.createElement("div");
    t.className = "mus-dj-t";
    t.id = "musDjTitulo";
    t.textContent = (sesion.autor ? "🎧 Top " + sesion.playlist.length + " · " : "🎧 DJ · " + nombreTema() + " · ") + (p.artista ? p.artista + " – " : "") + p.titulo;
    t.title = t.textContent;
    const nav = document.createElement("div");
    nav.className = "mus-dj-nav";
    const prev = document.createElement("button");
    prev.type = "button"; prev.className = "btn"; prev.id = "musDjPrev"; prev.textContent = "|◀";
    prev.title = tx("Canción anterior", "Previous track");
    prev.onclick = () => anterior();
    const cnt = document.createElement("span");
    cnt.id = "musDjCuenta";
    cnt.textContent = (indice + 1) + "/" + sesion.playlist.length;
    const next = document.createElement("button");
    next.type = "button"; next.className = "btn"; next.id = "musDjNext"; next.textContent = "▶|";
    next.title = tx("Siguiente canción", "Next track");
    next.onclick = () => siguiente(false);
    const stop = document.createElement("button");
    stop.type = "button"; stop.className = "btn"; stop.id = "musDjStop"; stop.textContent = "■";
    stop.title = tx("Parar la sesión DJ", "Stop the DJ set");
    stop.onclick = () => detener(true);
    nav.append(prev, cnt, next, stop);
    hd.append(t, nav);

    const frame = document.createElement("div");
    frame.className = "mus-vid-frame mus-cine";
    const ifr = document.createElement("iframe");
    ifr.id = "musDjFrame";
    const origen = encodeURIComponent(location.origin);
    ifr.src = ORIGEN_YT + "/embed/" + encodeURIComponent(p.videoId) + "?rel=0&modestbranding=1&playsinline=1&enablejsapi=1&autoplay=1&origin=" + origen;
    ifr.title = (p.artista ? p.artista + " – " : "") + p.titulo;
    ifr.setAttribute("allow", "autoplay; encrypted-media; picture-in-picture");
    ifr.setAttribute("allowfullscreen", "");
    ifr.setAttribute("referrerpolicy", "strict-origin-when-cross-origin");
    ifr.addEventListener("load", () => {
      try { ifr.contentWindow.postMessage(JSON.stringify({ event: "listening", id: "musDj", channel: "widget" }), ORIGEN_YT); } catch { /* noop */ }
      try { ifr.contentWindow.postMessage(JSON.stringify({ event: "command", func: "addEventListener", args: ["onStateChange"] }), ORIGEN_YT); } catch { /* noop */ }
    });
    frame.append(ifr);
    iframeActual = ifr;

    const pres = document.createElement("div");
    pres.className = "mus-dj-pres";
    pres.id = "musDjPresentacion";
    const pr = p.presentacionDj || {};
    pres.textContent = EN ? (pr.en || "") : (pr.es || "");
    const otro = document.createElement("small");
    otro.textContent = EN ? (pr.es || "") : (pr.en || "");
    pres.append(otro);

    const cola = document.createElement("ol");
    cola.className = "mus-dj-cola";
    cola.id = "musDjCola";
    cola.setAttribute("aria-label", tx("Cola de la sesión DJ", "DJ set queue"));
    sesion.playlist.forEach((q, i) => {
      const li = document.createElement("li");
      if (i === indice) li.className = "suena"; else if (i < indice) li.className = "sonada";
      const b = document.createElement("button");
      b.type = "button";
      b.dataset.indice = String(i);
      const n = document.createElement("span"); n.className = "n"; n.textContent = (i === indice ? "►" : String(i + 1));
      const qq = document.createElement("span"); qq.className = "q"; qq.textContent = (q.artista ? q.artista + " – " : "") + q.titulo;
      const d = document.createElement("span"); d.className = "d"; d.textContent = q.duracionTxt || "";
      b.append(n, qq, d);
      b.title = tx("Pinchar esta canción", "Play this track");
      b.onclick = () => pincharPista(i);
      li.append(b);
      cola.append(li);
    });

    boxVideo.append(hd, frame, pres, cola);
    if (typeof ctx.mostrarLetra === "function") { try { void ctx.mostrarLetra({ ok: true, titulo: p.titulo, artista: p.artista || "" }); } catch { /* noop */ } }
  }

  function anunciarPista(primera) {
    if (!sesion) return;
    const p = sesion.playlist[indice];
    const lang = idioma();
    const pres = p.presentacionDj ? (lang === "en" ? p.presentacionDj.en : p.presentacionDj.es) : "";
    const ses = sesion.presentacionDj ? (lang === "en" ? sesion.presentacionDj.en : sesion.presentacionDj.es) : "";
    const texto = primera ? ses + " " + pres : pres;
    globo(texto.trim());
    if (ctx.vozAuto && ctx.vozAuto.checked && typeof ctx.hablar === "function") ctx.hablar(texto.trim(), lang);
    if (typeof ctx.setBadge === "function") ctx.setBadge("DJ · " + (indice + 1) + "/" + sesion.playlist.length, "ok");
  }

  function pincharPista(i, primera = false) {
    if (!vivo || !sesion || i < 0 || i >= sesion.playlist.length) return;
    indice = i;
    pintarPista();
    anunciarPista(primera);
    activarNubeDj();
  }

  function siguiente(automatico) {
    if (!sesion) return;
    if (indice + 1 < sesion.playlist.length) { pincharPista(indice + 1); return; }
    // Fin de la sesión
    comando("pauseVideo");
    const lang = idioma();
    const fin = lang === "en" ? "🎧 That's the end of the " + sesion.temaNombre.en + " DJ set. Want another theme?" : "🎧 Fin de la sesión DJ «" + sesion.temaNombre.es + "». ¿Otro tema?";
    globo(fin);
    desactivarNubeDj();
    const f = document.createElement("div");
    f.className = "mus-dj-fin";
    f.id = "musDjFin";
    f.textContent = fin;
    if (!boxVideo.querySelector("#musDjFin")) boxVideo.append(f);
    btnPinchar.classList.remove("activo");
    void automatico;
  }

  function anterior() {
    if (!sesion) return;
    pincharPista(Math.max(0, indice - 1));
  }

  function alMensaje(ev) {
    if (!iframeActual || ev.source !== iframeActual.contentWindow) return;
    if (!/^https:\/\/(www\.)?youtube(-nocookie)?\.com$/.test(ev.origin)) return;
    let d = ev.data;
    if (typeof d === "string") { try { d = JSON.parse(d); } catch { return; } }
    if (!d || typeof d !== "object") return;
    if (d.event === "onReady" || d.event === "initialDelivery") {
      try { iframeActual.contentWindow.postMessage(JSON.stringify({ event: "command", func: "addEventListener", args: ["onStateChange"] }), ORIGEN_YT); } catch { /* noop */ }
    }
    const estado = d.event === "onStateChange" ? d.info : (d.event === "infoDelivery" && d.info && typeof d.info.playerState === "number" ? d.info.playerState : null);
    if (estado === 0) { fallosSeguidos = 0; siguiente(true); }
    if (d.event === "onError") {
      // Vídeo no reproducible aquí: saltamos al siguiente (máximo 3 seguidos).
      fallosSeguidos++;
      if (fallosSeguidos <= 3) siguiente(true);
    }
  }
  window.addEventListener("message", alMensaje);

  async function pincharTema() {
    if (!vivo) return;
    const tema = limpiarTema(inpTema.value);
    const autor = modo.value === "autor";
    if (autor ? !/[\p{L}\p{N}]/u.test(tema) : tema.length < 2) {
      inpTema.focus();
      globo(autor ? tx("Escribe un artista, por ejemplo Michael Jackson.", "Enter an artist, e.g. Michael Jackson.") : tx("Escribe un tema para la sesión DJ, por ejemplo «Navidad».", "Type a theme for the DJ set, e.g. “Christmas”."));
      return;
    }
    const miGen = ++gen;
    // Limpia la canción anterior y cualquier sesión DJ previa.
    sesion = null;
    indice = -1;
    iframeActual = null;
    if (typeof ctx.antesDePinchar === "function") { try { ctx.antesDePinchar(); } catch { /* noop */ } }
    pausarWinamp();
    btnPinchar.classList.add("activo");
    btnPinchar.disabled = true;
    pintarCargando(tema);
    activarNubeDj();
    globo(tx("🎧 Preparando la sesión DJ «" + tema + "»…", "🎧 Getting the “" + tema + "” DJ set ready…"));
    try {
      const r = await fetch("/api/musicologo/dj", {
        method: "POST",
        credentials: "same-origin",
        cache: "no-store",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(autor ? { autor: tema } : { tema }),
        signal: AbortSignal.timeout(40000),
      });
      const d = await r.json().catch(() => ({}));
      if (!vivo || miGen !== gen) return;
      if (!r.ok || !d || !d.ok || !Array.isArray(d.playlist) || !d.playlist.length) {
        desactivarNubeDj();
        btnPinchar.classList.remove("activo");
        pintarAviso(r.status === 401
          ? tx("Inicia sesión en admira.live para usar el Modo DJ.", "Sign in to admira.live to use DJ mode.")
          : autor ? tx("No he encontrado vídeos de «" + tema + "». Revisa el nombre del artista.", "No videos found for “" + tema + "”. Check the artist name.")
          : tx("No he encontrado canciones para «" + tema + "». Prueba con otro tema.", "I couldn't find songs for “" + tema + "”. Try another theme."));
        return;
      }
      sesion = { autor, tema: d.tema || tema, temaNombre: d.temaNombre || { es: tema, en: tema }, playlist: d.playlist, presentacionDj: d.presentacionDj };
      fallosSeguidos = 0;
      pincharPista(0, true);
    } catch {
      if (!vivo || miGen !== gen) return;
      desactivarNubeDj();
      btnPinchar.classList.remove("activo");
      pintarAviso(tx("No se pudo preparar la sesión DJ ahora. Reinténtalo en unos segundos.", "Couldn't prepare the DJ set right now. Try again in a few seconds."));
    } finally {
      if (vivo) btnPinchar.disabled = false;
    }
  }

  function detener(limpiarCaja) {
    gen++;
    sesion = null;
    indice = -1;
    iframeActual = null;
    desactivarNubeDj();
    btnPinchar.classList.remove("activo");
    if (limpiarCaja && boxVideo.classList.contains("mus-dj-activo")) {
      boxVideo.replaceChildren();
      boxVideo.hidden = true;
    }
    boxVideo.classList.remove("mus-dj-activo");
  }

  btnPinchar.addEventListener("click", () => { void pincharTema(); });
  inpTema.addEventListener("keydown", (e) => {
    if (e.key === "Enter") { e.preventDefault(); void pincharTema(); }
  });

  return {
    detener: () => detener(true),
    activo: () => !!sesion,
    destruir: () => {
      vivo = false;
      detener(true);
      window.removeEventListener("message", alMensaje);
      dj.remove();
    },
  };
}
