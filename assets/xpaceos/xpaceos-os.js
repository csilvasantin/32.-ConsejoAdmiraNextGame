/* XpaceOS · mejoras transversales del sistema (ronda 2) — valen igual en las 4 skins: win95, generico, next (xpaceos) y matrix.
 *
 * 1) Ejecutar con autocompletado: lista de comandos (skins incluidas), sugerencias, Tab para completar y «atajos» para ver todo.
 * 2) Gestor de ventanas con teclado: ajustar a mitades (reutiliza Ventanas divididas), maximizar/restaurar, minimizar,
 *    ventana siguiente/anterior y mostrar escritorio. Windows/Linux: Alt+Shift+tecla · Mac: Ctrl+Alt+tecla.
 * 3) Bandeja con estado y reloj unificados: un único sondeo de /version.json alimenta el icono de red de la bandeja (tooltip y
 *    estado reales), el chip del dock de NeXT/Genérico móvil y el tooltip del reloj (fecha completa y zona horaria).
 *
 * Sin dependencias, ES5 (players ≈Chrome 80). No cambia DOM existente ni manejadores: solo añade y usa lo que ya hay.
 * Se desactiva con ?xpos=0 (por si algo raro) y no hace nada en el móvil de Genérico (hojas a pantalla completa).
 */
(function (root) {
  "use strict";
  var doc = root.document;
  if (!doc || root.XpaceOSOS) return;
  var html = doc.documentElement;
  try { if (new URL(root.location.href).searchParams.get("xpos") === "0") return; } catch (e) {}
  var isMac = /Mac|iPhone|iPad|iPod/.test((root.navigator && (root.navigator.platform || root.navigator.userAgent)) || "");
  var MOD = isMac ? "Ctrl+Alt" : "Alt+Shift";

  function strip(s) { s = String(s || ""); return s.normalize ? s.normalize("NFD").replace(/[\u0300-\u036f]/g, "") : s; }
  function norm(s) { return strip(s).toLowerCase().replace(/\.exe$/, "").replace(/^\/+/, "").replace(/\s+/g, " ").trim(); }
  function qsa(sel, r) { return Array.prototype.slice.call((r || doc).querySelectorAll(sel)); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }

  /* ------------------------------------------------------------------ 1) Ejecutar */
  var COMANDOS = [
    { c: "/win95", d: "Skin Win95 clásico (la de siempre)", skin: "win95" },
    { c: "/generico", d: "Skin Genérico (app de Admira, sin marca)", skin: "generico" },
    { c: "/next", d: "Skin NeXTSTEP (Dock vertical, menú flotante, ventanas negras)", skin: "nextstep" },
    { c: "/omarchy", d: "Skin Omarchy (tiling oscuro, barra superior, todo en monoespaciada)", skin: "omarchy" },
    { c: "/xpaceos", d: "Skin XpaceOS (la misma, con su nombre)", skin: "xpaceos" },
    { c: "/matrix", d: "Skin Matrix", skin: "matrix" },
    { c: "/zorin", d: "Skin Zorin (barra blanca, lanzador centrado, ventanas claras)", skin: "zorin" },
    { c: "/xero", d: "Skin Xero (barra superior, dock flotante, ventanas translúcidas)", skin: "xero" },
    { c: "/pa-netflix", d: "PortAventuraNeXT × Netflix (skin de cliente)", skin: "pa-netflix" },
    { c: "/pa-sony", d: "PortAventuraNeXT × Sony (skin de cliente)", skin: "pa-sony" },
    { c: "/pa-universal", d: "PortAventuraNeXT × Universal (skin de cliente)", skin: "pa-universal" },
    { c: "/pa-skydance", d: "PortAventuraNeXT × Skydance (skin de cliente)", skin: "pa-skydance" },
    { c: "/skin", d: "Apariencia: elegir skin (Win95 · Zorin · Xero · NeXTSTEP · Omarchy)" },
    { c: "/skin zorin", d: "Skin Zorin" },
    { c: "/skin xero", d: "Skin Xero" },
    { c: "/skin next", d: "Skin NeXTSTEP" },
    { c: "/skin win95", d: "Volver al Win95 de siempre" },
    { c: "omarchy real", d: "Omarchy de verdad, en vivo (VM del AdmiraNeXT03, sesión compartida)" },
    { c: "skins", d: "Lista de skins y de skins de cliente" },
    { c: "acerca", d: "Acerca de esta skin (marca y partner)" },
    { c: "mapa", d: "Plano de PortAventuraNeXT con el partner de la skin" },
    { c: "mapa3d", d: "Mapa 3D de PortAventuraNeXT con el partner de la skin" },
    { c: "demo", d: "Demo guiada de Admira" },
    { c: "demo streamdeck", d: "Stream Deck digital y telemetría" },
    { c: "streamdeck", d: "Stream Deck digital y telemetría" },
    { c: "asistentes", d: "Elegir asistente de Admira" },
    { c: "asistente cerrar", d: "Ocultar el asistente" },
    { c: "admirito", d: "Admirito, anfitrión de las demos" },
    { c: "luna", d: "Luna, anfitriona web" },
    { c: "asistente neo", d: "Neo, MetaHuman" },
    { c: "bugito", d: "Bugito, prueba de incidencias" },
    { c: "arquitecto", d: "El Arquitecto, reforma Xpacios" },
    { c: "creativo", d: "El Creativo, ideas y piezas" },
    { c: "comercial", d: "El Comercial, cierra la conversación" },
    { c: "angelito", d: "Angelito, contrapunto de Bugito" },
    { c: "supervisor", d: "El Supervisor, vigila incidencias" },
    { c: "deus", d: "Píldoras de Deus" },
    { c: "ayuda", d: "Ayuda de Ejecutar" },
    { c: "atajos", d: "Teclado y comandos de este sistema" }
  ];
  function sugerencias(texto, max) {
    var q = norm(texto);
    if (!q) return [];
    var a = [], b = [];
    COMANDOS.forEach(function (x) {
      var n = norm(x.c);
      if (n.indexOf(q) === 0) a.push(x); else if (n.indexOf(q) > 0 || norm(x.d).indexOf(q) >= 0) b.push(x);
    });
    return a.concat(b).slice(0, max || 6);
  }
  function skinActual() {
    var X = root.XpaceOS; if (!X) return "win95";
    var s = X.current();
    return s;   // «/nextos» ya no tiene botón (su sitio es de /omarchy): con el alias NeXT se marca /xpaceos
  }
  var TEXTO_ATAJOS =
    "Skins (se recuerdan): /win95 · /generico · /next (NeXTSTEP) · /omarchy · /xpaceos · /matrix · /zorin · /xero\n" +
    "  /skin zorin · /skin xero · /skin next · /skin omarchy · /skin win95 · /skin (o «apariencia») abre el selector\n" +
    "Skins de cliente PortAventuraNeXT: /pa-netflix · /pa-sony · /pa-universal · /pa-skydance (también «portaventura netflix»…)\n" +
    "  «acerca» · «mapa» · «mapa3d» · «skins» (en una skin de cliente abren el mapa con su partner)\n" +
    "Teclado de ventanas (" + MOD + " + tecla):\n" +
    "  ← / →   ajustar a la mitad izquierda / derecha (otra vez: restaurar)\n" +
    "  ↑       maximizar o restaurar        ↓   restaurar o minimizar\n" +
    "  N / P   ventana siguiente / anterior (restaura las minimizadas)\n" +
    "  D       mostrar el escritorio y volver     R   abrir Ejecutar\n" +
    "En Ejecutar: Tab completa, ↑/↓ recorre el historial, clic en una sugerencia o en una skin.";
  function parseRun(raw) {
    var c = norm(raw);
    if (c === "atajos" || c === "teclas" || c === "shortcuts" || c === "comandos" || c === "commands") return { ok: true, action: "help", text: TEXTO_ATAJOS, raw: String(raw || "") };
    if (c === "skins" || c === "skin" || c === "pa" || c === "portaventura" || c === "portaventuranext" || c === "clientes")
      return { ok: true, action: "help", text: "Skins: /win95 · /generico · /next (NeXTSTEP) · /omarchy · /xpaceos · /matrix · /zorin · /xero (también /skin zorin…)\nSkins de cliente (PortAventuraNeXT · powered by…): /pa-netflix · /pa-sony · /pa-universal · /pa-skydance\nActual: " + (root.XpaceOS ? root.XpaceOS.nombre() : "Win95"), raw: String(raw || "") };
    if ((c === "acerca" || c === "about" || c === "acerca de") && root.XpaceOS && root.XpaceOS.acerca) return { ok: true, action: "help", text: root.XpaceOS.acerca(), raw: String(raw || "") };
    if (c === "omarchy real" || c === "omarchy vivo" || c === "omarchy en vivo" || c === "omarchy live" || c === "linux") return { ok: true, action: "omarchy-vivo", raw: String(raw || "") };
    if (c === "mapa" || c === "map" || c === "mapa3d" || c === "mapa 3d" || c === "map3d") return { ok: true, action: "xpa", xpa: /3d/.test(c) ? "mapa3d" : "mapa", raw: String(raw || "") };
    return null;
  }
  /** Se llama desde openRunDlg() con la ventana, el campo y la función que ejecuta. */
  function enhanceRun(w, inp, ok) {
    if (!w || !inp || w._xpRun) return;
    w._xpRun = true;
    var lab = w.querySelector("label.run-open") || inp.parentNode;
    var box = doc.createElement("div"); box.className = "xp-run"; box.setAttribute("data-xp-run", "");
    var skins = COMANDOS.filter(function (x) { return x.skin; });
    box.innerHTML = '<div class="xp-run-skins" role="group" aria-label="Skin"><b>Skin:</b> ' + skins.map(function (x) {
      return '<button type="button" class="btn xp-chip" data-xp-skin="' + x.skin + '" data-c="' + esc(x.c) + '" title="' + esc(x.d) + '">' + esc(x.c) + '</button>';
    }).join(" ") + '</div><div class="xp-run-sug" role="listbox" aria-label="Sugerencias" hidden></div>' +
      '<div class="xp-run-keys">Tab completa · ↑/↓ historial · «atajos» muestra el teclado · ' + MOD + '+R abre Ejecutar</div>';
    /* Ejecutar (16-dic-2026, Carlos desde AdmiraNeXT03): desde el 14-dic (be8cbc9c, PR #875) el diálogo se limita al alto
       del escritorio y el cuerpo hace scroll; los botones de skin, debajo del campo, quedaban fuera de la vista en modo
       Monitor. Van ahora entre el cuerpo y Aceptar/Cancelar (fuera del scroll), siempre a la vista en todas las skins. */
    var acts = w.querySelector(":scope > .acts"), cuerpo = w.querySelector(":scope > .body");
    if (acts && cuerpo && w.querySelector("label.run-open")) { acts.parentNode.insertBefore(box, acts); box.className += " xp-run-fijo"; }
    else if (lab && lab.parentNode) lab.parentNode.insertBefore(box, lab.nextSibling);
    var sug = box.querySelector(".xp-run-sug"), found = [], tabI = -1, lastTyped = "";
    function pintarSkin() {
      var cur = skinActual();
      qsa("[data-xp-skin]", box).forEach(function (b) { b.setAttribute("aria-pressed", b.getAttribute("data-xp-skin") === cur ? "true" : "false"); });
    }
    function pintarSug() {
      found = sugerencias(inp.value, 6);
      if (found.length === 1 && norm(found[0].c) === norm(inp.value)) found = [];
      if (!found.length) { sug.hidden = true; sug.innerHTML = ""; return; }
      sug.hidden = false;
      sug.innerHTML = found.map(function (x, i) { return '<button type="button" class="btn xp-chip" role="option" data-i="' + i + '" title="' + esc(x.d) + '">' + esc(x.c) + '<span> — ' + esc(x.d) + '</span></button>'; }).join("");
    }
    box.addEventListener("click", function (e) {
      var t = e.target.closest ? e.target.closest("button") : null; if (!t) return;
      if (t.hasAttribute("data-xp-skin")) { inp.value = t.getAttribute("data-c"); ok(); pintarSkin(); inp.focus(); return; }
      var i = t.getAttribute("data-i"); if (i === null || !found[+i]) return;
      inp.value = found[+i].c; try { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); } catch (x) {}
      pintarSug();
    });
    inp.addEventListener("input", function () { lastTyped = inp.value; tabI = -1; pintarSug(); });
    inp.addEventListener("keydown", function (e) {
      if (e.key !== "Tab" || e.shiftKey || e.altKey || e.ctrlKey || e.metaKey) return;
      var base = tabI >= 0 ? lastTyped : inp.value;
      var l = sugerencias(base, 6);
      if (!l.length) return;
      e.preventDefault();
      if (tabI < 0) { lastTyped = inp.value; tabI = 0; } else tabI = (tabI + 1) % l.length;
      inp.value = l[tabI].c;
      try { inp.setSelectionRange(inp.value.length, inp.value.length); } catch (x) {}
      var keep = tabI; pintarSug(); tabI = keep;
    }, true);
    root.addEventListener("xpaceos-skin", pintarSkin);
    var dl = w.querySelector("datalist");
    if (dl) {
      var ya = {}; qsa("option", dl).forEach(function (o) { ya[o.value] = 1; });
      COMANDOS.forEach(function (x) { if (!ya[x.c]) { var o = doc.createElement("option"); o.value = x.c; o.label = x.d; dl.appendChild(o); } });
    }
    pintarSkin(); pintarSug();
    try { var wm = WM(); if (wm && !html.classList.contains("xp-movil")) w.style.top = Math.round(Math.max(8, wm.deskH() - w.offsetHeight - 8)) + "px"; } catch (x) {}
  }

  /* ------------------------------------------------------------------ 2) Gestor de ventanas con teclado */
  var oculto = [];
  function movil() { return html.classList.contains("xp-movil"); }
  function visibles() {
    var out = [];
    qsa("#desk > .win").forEach(function (w) {
      if (w.id === "smenu" || w.id === "sub" || w.id === "tbmenu" || w.classList.contains("cmenu") || w.hidden) return;
      if (!w.querySelector(".tb, .atb")) return;
      var cs = root.getComputedStyle(w); if (cs.display === "none" || cs.visibility === "hidden") return;
      out.push(w);
    });
    out.sort(function (a, b) { return (parseInt(a.style.zIndex || "0", 10) || 0) - (parseInt(b.style.zIndex || "0", 10) || 0); });
    return out;
  }
  function activa() {
    var l = visibles().filter(function (w) { return !w.classList.contains("inactive"); });
    if (!l.length) l = visibles();
    return l.length ? l[l.length - 1] : null;
  }
  function WM() { return root.__win95WM || null; }
  function clave(w) {
    var wm = WM(), T = wm && wm.tasks(); if (!T || !w) return null;
    for (var k in T) { if (T[k] && T[k].wins && T[k].wins.indexOf(w) >= 0) return k; }
    return null;
  }
  function redimensionable(w) { return !!w && !w.classList.contains("dlg") && !w.classList.contains("skin") && !!w.id && !!w.querySelector("[data-max]"); }
  function ajustes(w) { // lo mismo que hace «onResized» de las ventanas divididas
    var wm = WM(); if (!wm) return;
    try { wm.reflow(w); w.dispatchEvent(new root.CustomEvent("win95-snap", { bubbles: true })); } catch (e) {}
    try { if (wm.interactive()) wm.saveLayout(); } catch (e) {}
  }
  function soltar(w, ctl) {
    if (!w.classList.contains("snapped")) return;
    var tag = w.getAttribute("data-snap");
    w.classList.remove("snapped"); w.removeAttribute("data-snap");
    var oc = ctl && ctl.estado && ctl.estado.ocupadas;
    if (oc) Object.keys(oc).forEach(function (k) { if (oc[k] === w.id) delete oc[k]; });
    var p = w._snapPrev; if (p) { w.style.width = p.width; w.style.height = p.height; }
    var q = w._xpPos; if (q && q.tag === tag) { w.style.left = q.left; w.style.top = q.top; } w._xpPos = null;
    ajustes(w);
  }
  function mitad(w, idx) {
    var wm = WM();
    if (!redimensionable(w) || !wm) return false;
    var ctl = wm.snap(); if (!ctl) return false;
    var cur = w.getAttribute("data-snap");
    if (cur === "mitades:" + idx) { soltar(w, ctl); return true; }       // otra vez: restaurar
    if (cur === "mitades:" + (1 - idx)) { soltar(w, ctl); return true; } // estaba en la otra mitad: vuelve a su tamaño
    if (w.classList.contains("max")) wm.winRestore(w);
    var pos = w.classList.contains("snapped") ? null : { left: w.style.left, top: w.style.top };
    var ok = ctl.ajustar(w, "mitades", idx);
    if (ok && pos) { pos.tag = w.getAttribute("data-snap"); w._xpPos = pos; }
    if (ok) ajustes(w);
    return ok;
  }
  function arriba(w) {
    var wm = WM();
    if (!redimensionable(w) || !wm) return false;
    if (w.classList.contains("snapped")) soltar(w, wm.snap());
    wm.winToggleMax(w); return true;
  }
  function abajo(w) {
    var wm = WM(); if (!w || !wm) return false;
    if (w.classList.contains("max")) { wm.winRestore(w); return true; }
    if (w.classList.contains("snapped")) { soltar(w, wm.snap()); return true; }
    var k = clave(w); if (k) { wm.minimize(k); return true; }
    return false;
  }
  function ciclar(dir) {
    var wm = WM(), T = wm && wm.tasks(); if (!T) return false;
    var keys = Object.keys(T); if (!keys.length) return false;
    var a = activa(), cur = a ? keys.indexOf(clave(a)) : -1;
    var next = cur < 0 ? (dir > 0 ? 0 : keys.length - 1) : (cur + dir + keys.length) % keys.length;
    var t = T[keys[next]];
    if (!t) return false;
    if (t.min) wm.toggleTask(keys[next]); else if (t.wins && t.wins[0]) wm.focusWin(t.wins[0]);
    return true;
  }
  function escritorio() {
    var wm = WM(), T = wm && wm.tasks(); if (!T) return false;
    var vis = Object.keys(T).filter(function (k) { return !T[k].min; });
    if (vis.length) { oculto = vis; vis.forEach(function (k) { wm.minimize(k); }); return true; }
    if (oculto.length) { oculto.forEach(function (k) { if (T[k] && T[k].min) wm.toggleTask(k); }); oculto = []; return true; }
    return false;
  }
  function modOk(e) {
    return isMac ? (e.ctrlKey && e.altKey && !e.shiftKey && !e.metaKey) : (e.altKey && e.shiftKey && !e.ctrlKey && !e.metaKey);
  }
  doc.addEventListener("keydown", function (e) {
    if (!modOk(e) || movil()) return;
    var c = e.code, hecho = false;
    try {
      if (c === "ArrowLeft") hecho = mitad(activa(), 0);
      else if (c === "ArrowRight") hecho = mitad(activa(), 1);
      else if (c === "ArrowUp") hecho = arriba(activa());
      else if (c === "ArrowDown") hecho = abajo(activa());
      else if (c === "KeyN") hecho = ciclar(1);
      else if (c === "KeyP") hecho = ciclar(-1);
      else if (c === "KeyD") hecho = escritorio();
      else if (c === "KeyR") { if (WM()) { WM().openRun(); hecho = true; } }
    } catch (x) { hecho = false; }
    if (hecho) { e.preventDefault(); e.stopPropagation(); }
  }, true);

  /* ------------------------------------------------------------------ 3) Bandeja: estado y reloj unificados */
  var E = { ok: null, ms: null, version: "", rel: "", t: 0 };
  var timer = 0, enCurso = false;
  function estadoTxt() {
    var off = E.ok === false || (root.navigator && root.navigator.onLine === false);
    return off ? "off" : (E.ms !== null && E.ms > 900 ? "lento" : "ok");
  }
  var SEP = " \u2016 ", obsNet = null, baseRed = null;
  function titulo() { // Las fuentes guardan el castellano; el tooltip final se pinta con el idioma activo.
    var net = doc.getElementById("trayNet"); if (!net) return;
    var st = estadoTxt(), cur = net.getAttribute("title") || "";
    if (baseRed == null) baseRed = cur.split(SEP)[0];
    var extra = st === "off" ? "Enlace con admira.live: sin conexión (los datos en vivo no se actualizan)"
      : "Enlace con admira.live: " + (E.ms !== null ? E.ms + " ms" : "ok") + (E.rel ? " · " + E.rel : "") + (st === "lento" ? " · lento" : "");
    var full = (baseRed ? baseRed + SEP : "") + extra;
    var I = root.AdmiraIdioma;
    if (I && I.lang && I.lang() === "en" && typeof I.traducirTexto === "function") {
      var traducida = (baseRed ? I.traducirTexto(baseRed) + SEP : "") + I.traducirTexto(extra);
      full = traducida;
    }
    if (net.getAttribute("data-estado") !== st) net.setAttribute("data-estado", st);
    if (cur !== full) net.setAttribute("title", full);
  }
  function red(base) {
    baseRed = base;
    var net = doc.getElementById("trayNet"); if (!net) return;
    // Antes de la primera medición se conserva solo la base, como antes.
    if (E.ok === null) {
      var I = root.AdmiraIdioma;
      var t = I && I.lang && I.lang() === "en" && I.traducirTexto ? I.traducirTexto(base) : base;
      if (net.getAttribute("title") !== t) net.setAttribute("title", t);
      return;
    }
    titulo();
  }
  root.addEventListener("admira:languagechange", function () {
    setTimeout(function () {
      if (baseRed != null) red(baseRed);
      else if (E.ok !== null) titulo();
    }, 0);
  });
  function publicar() {
    root.__xpEstado = E;
    titulo();
    var net = doc.getElementById("trayNet");
    if (net && !obsNet && root.MutationObserver) { obsNet = new root.MutationObserver(titulo); obsNet.observe(net, { attributes: true, attributeFilter: ["title"] }); }
    try { root.dispatchEvent(new root.CustomEvent("xp-estado", { detail: E })); } catch (e) {}
  }
  function medir() {
    if (enCurso || doc.hidden || !root.fetch) return;
    enCurso = true;
    var t0 = root.performance && root.performance.now ? root.performance.now() : Date.now();
    root.fetch("/version.json", { cache: "no-store", credentials: "same-origin" }).then(function (r) {
      if (!r.ok) throw new Error(r.status);
      return r.json().catch(function () { return {}; });
    }).then(function (v) {
      E.ok = true; E.t = Date.now();
      E.ms = Math.round((root.performance && root.performance.now ? root.performance.now() : Date.now()) - t0);
      E.version = v && v.version ? String(v.version) : "";
      var m = /\.(r\d+)\./.exec(E.version); E.rel = m ? m[1] : "";
      enCurso = false; publicar();
    }).catch(function () { E.ok = false; E.ms = null; E.t = Date.now(); enCurso = false; publicar(); });
  }
  function arrancarEstado() {
    medir();
    if (!timer) { timer = setInterval(medir, 45000); if (timer && timer.unref) timer.unref(); }
    root.addEventListener("online", medir); root.addEventListener("offline", publicar);
    doc.addEventListener("visibilitychange", function () { if (!doc.hidden) medir(); });
    var clock = doc.getElementById("clock");
    if (clock) {
      var poner = function () {
        var d = new Date(), z = "";
        try { z = Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch (e) {}
        var f = d.toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
        clock.setAttribute("title", f.charAt(0).toUpperCase() + f.slice(1) + " · " + d.toLocaleTimeString("es-ES") + (z ? " · " + z : ""));
      };
      clock.addEventListener("mouseenter", poner); clock.addEventListener("focus", poner); clock.addEventListener("touchstart", poner, { passive: true });
    }
  }

  /* ------------------------------------------------------------------ estilos (los botones usan la clase .btn de cada skin) */
  var css = doc.createElement("style"); css.id = "xp-os-css";
  css.textContent =
    ".xp-run{margin:6px 0 2px;font-size:11px;line-height:1.35}" +
    ".xp-run-skins,.xp-run-sug{display:flex;flex-wrap:wrap;align-items:center;gap:4px;margin:4px 0}" +
    ".xp-run-skins b{margin-right:2px;font-weight:700}" +
    ".xp-chip{min-width:0;padding:2px 8px;font-size:11px;line-height:15px;cursor:pointer;text-align:left}" +
    ".xp-chip span{opacity:.7;font-weight:400}" +
    ".xp-chip[aria-pressed=true]{font-weight:700;text-decoration:underline}" +
    ".xp-run-keys{opacity:.7;font-size:10px;margin-top:2px}" +
    "#trayNet[data-estado=off]{opacity:.45;filter:grayscale(1)}" +
    "#trayNet[data-estado=lento]{outline:1px dotted #c08000;outline-offset:1px}" +
    "html.xp-movil .xp-chip{min-height:36px;padding:6px 12px;font-size:13px;border-radius:18px}" +
    "html.xp-movil .xp-run-keys{display:none}" +
    "#rundlg > .xp-run-fijo{flex:none;margin:2px 10px 4px}";
  (doc.head || html).appendChild(css);

  function arranque() { arrancarEstado(); }
  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", arranque); else arranque();

  root.XpaceOSOS = {
    COMANDOS: COMANDOS, sugerencias: sugerencias, parseRun: parseRun, run: enhanceRun, atajos: TEXTO_ATAJOS, mod: MOD,
    ventanas: { activa: activa, mitad: mitad, arriba: arriba, abajo: abajo, ciclar: ciclar, escritorio: escritorio },
    estado: E, refresh: medir, red: red
  };
})(window);
