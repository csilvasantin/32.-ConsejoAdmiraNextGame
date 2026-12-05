/* XpaceOS · núcleo de skins para Win95 Xperience (windows95/index.html)
 *
 * Skins: win95 (por defecto, sin cambios) · generico · xpaceos · matrix (el tema Matrix YA existente).
 * Cambio en vivo: Inicio → Ejecutar → /win95 · /generico · /xpaceos · /matrix (mayúsculas y «/» opcionales).
 * Persistencia: localStorage «admira-xpaceos-skin». Parámetros: ?skin=… (también ?tema=… / ?theme=…).
 *   · La URL manda sobre lo guardado y NO lo sobrescribe; el cambio por Ejecutar sí lo guarda.
 *   · matrix reutiliza el código existente (?tema=matrix, Win95DeusBoot.openMatrix / leaveAll): aquí solo se orquesta.
 * Sin skin elegida = win95 = ni una clase nueva ni una hoja CSS cargada: cero cambios para los usuarios actuales.
 * Movimiento: respeta prefers-reduced-motion y ?fx=0. Se carga en <head> tras el script de la CRT y antes del tema Matrix.
 */
(function (root) {
  "use strict";
  var KEY = "admira-xpaceos-skin";
  var SKINS = ["win95", "generico", "xpaceos", "matrix"];
  var LABEL = { win95: "Win95", generico: "Genérico", xpaceos: "XpaceOS", matrix: "Matrix" };
  var CSS_BASE = "/assets/xpaceos/";
  var CSS_V = "?v=20261205-movil2";
  var html = root.document.documentElement;
  var current = "win95";
  var orig = null;       // textos originales del arranque / menú Inicio, para restaurarlos al volver a win95
  var telTimer = 0;

  function strip(s) { return String(s || "").normalize ? String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "") : String(s || ""); }
  function norm(raw) {
    return strip(raw).toLowerCase().replace(/\.exe$/, "").replace(/^\/+/, "").replace(/\s+/g, " ").trim();
  }
  var ALIAS = {
    win95: "win95", clasico: "win95", classic: "win95", normal: "win95",
    generico: "generico", generic: "generico",
    xpaceos: "xpaceos", xpace: "xpaceos",
    matrix: "matrix", matriz: "matrix", "matrix on": "matrix"
  };
  /** «/XpaceOS», «matrix», «skin generico», «tema win95»… → nombre de skin o null. */
  function parseCommand(raw) {
    var c = norm(raw).replace(/^(skin|tema|theme) /, "");
    return ALIAS.hasOwnProperty(c) ? ALIAS[c] : null;
  }
  function saved() { try { var v = root.localStorage.getItem(KEY); return SKINS.indexOf(v) >= 0 ? v : null; } catch (e) { return null; } }
  function save(s) { try { root.localStorage.setItem(KEY, s); } catch (e) {} }
  function fromUrl() {
    try {
      var q = new URL(root.location.href).searchParams;
      var a = q.get("skin") || q.get("tema") || q.get("theme");
      var s = a ? ALIAS[norm(a)] : null;
      if (s) return s;
      var m = String(q.get("matrix") || "").toLowerCase();
      if (m === "1" || m === "true" || m === "on") return "matrix";
    } catch (e) {}
    return null;
  }
  function rutaXpaceos() { return /^\/xpaceos\/?$/i.test(root.location.pathname); }

  /* --- CSS del núcleo y de la skin: solo se pide si la skin lo necesita (win95 y matrix no cargan nada) --- */
  function cssLink(name) {
    var id = "xpaceos-css-" + name;
    if (root.document.getElementById(id)) return;
    var href = CSS_BASE + name + ".css" + CSS_V;
    if (root.document.readyState === "loading") {
      root.document.write('<link id="' + id + '" rel="stylesheet" href="' + href + '">');
    } else {
      var l = root.document.createElement("link"); l.id = id; l.rel = "stylesheet"; l.href = href; root.document.head.appendChild(l);
    }
  }

  /* --- CRT / pantalla completa: se reutilizan las clases que ya existen (crt-frame-off, crt-extended) --- */
  function crtBase() { // lo mismo que decide el script de arranque de la CRT, sin las skins
    var ext = false, on = true, q = null;
    try { q = new URL(root.location.href).searchParams.get("crt"); } catch (e) {}
    try { ext = root.localStorage.getItem("admira-win95-extended") === "1"; on = q === "0" ? false : q === "1" ? true : root.localStorage.getItem("admira-win95-crt") !== "0"; } catch (e) {}
    if (ext) on = false;
    return { ext: ext, frameOff: !on };
  }
  function movilNormal() { // teléfono vertical «normal»; en pantallas duales (iPhone Duo) se mantiene el portátil retro
    var mm = root.matchMedia;
    if (!mm) return false;
    var dual = false;
    try { dual = mm("(horizontal-viewport-segments: 2)").matches || mm("(vertical-viewport-segments: 2)").matches || mm("(screen-spanning: single-fold-vertical)").matches; } catch (e) {}
    return !dual && mm("(max-width: 700px)").matches;
  }
  function aplicarCrt(skin) {
    var base = crtBase();
    var frameOff = base.frameOff, ext = base.ext;
    if (skin === "xpaceos" || skin === "generico") frameOff = true;   // sin marco de monitor beige
    if (skin === "generico" && movilNormal()) { ext = true; frameOff = true; } // escritorio a pantalla completa (modo Extended ya existente)
    var mov = skin === "generico" && movilNormal();
    html.classList.toggle("crt-frame-off", frameOff);
    html.classList.toggle("crt-extended", ext);
    html.classList.toggle("xp-movil", mov);
    viewportCover(mov);
    movilUi(mov);
    chip(skin === "xpaceos" || mov);
    if (typeof root.fit === "function") { try { root.fit(); } catch (e) {} }
  }

  /* --- Genérico en móvil normal: viewport-fit=cover (zonas seguras), botón «atrás» del dock --- */
  var metaOrig = null;
  function viewportCover(on) {
    var m = root.document.querySelector('meta[name="viewport"]');
    if (!m) return;
    if (metaOrig === null) metaOrig = m.getAttribute("content") || "";
    var base = metaOrig.replace(/,?\s*viewport-fit=[a-z]+/i, "");
    m.setAttribute("content", on ? base + ", viewport-fit=cover" : metaOrig);
  }
  var obs = null, rafId = 0;
  function hojaSuperior() { // la ventana visible de más arriba que se pueda cerrar (no menús ni submenús)
    var best = null, bz = -1;
    root.document.querySelectorAll("#desk > .win").forEach(function (w) {
      if (w.classList.contains("cmenu") || w.hidden || !w.offsetParent || w.classList.contains("max-ocultar")) return;
      if (root.getComputedStyle(w).display === "none") return;
      var x = w.querySelector(".tb [data-close], .tb .x.gap, .tb .x:last-child");
      if (!x) return;
      var z = parseInt(w.style.zIndex || "0", 10) || 0;
      if (z >= bz) { bz = z; best = x; }
    });
    return best;
  }
  function actualizarAtras() {
    rafId = 0;
    var b = root.document.getElementById("xpBack");
    if (!b) return;
    html.classList.toggle("xp-hoja", !!hojaSuperior());
  }
  function movilUi(on) {
    var tb = root.document.getElementById("taskbar"), desk = root.document.getElementById("desk");
    var b = root.document.getElementById("xpBack");
    if (!on) {
      if (b) b.remove();
      if (obs) { obs.disconnect(); obs = null; }
      html.classList.remove("xp-hoja");
      return;
    }
    if (!tb || !desk) return;
    if (!b) {
      b = root.document.createElement("button");
      b.id = "xpBack"; b.type = "button"; b.setAttribute("aria-label", "Cerrar ventana"); b.title = "Cerrar ventana";
      b.innerHTML = '<span aria-hidden="true">\u2039</span><b>Atrás</b>';
      b.addEventListener("click", function () { var x = hojaSuperior(); if (x) x.click(); actualizarAtras(); });
      tb.insertBefore(b, tb.firstChild);
    }
    if (!obs && root.MutationObserver) {
      obs = new root.MutationObserver(function () { if (!rafId) rafId = root.requestAnimationFrame(actualizarAtras); });
      obs.observe(desk, { subtree: true, childList: true, attributes: true, attributeFilter: ["style", "class", "hidden"] });
    }
    actualizarAtras();
  }

  /* --- textos de marca (arranque y menú Inicio): se restauran al volver a win95 --- */
  function guardarOrig() {
    if (orig || !root.document.body) return;
    var side = root.document.querySelector("#smenu .side span");
    orig = { side: side ? side.innerHTML : null, title: root.document.title, wname: [], n95: [] };
    root.document.querySelectorAll("#boot-frame .wname,#boot .wname").forEach(function (e) { orig.wname.push([e, e.textContent]); });
  }
  function marca(skin) {
    guardarOrig();
    if (!orig) return;
    var side = root.document.querySelector("#smenu .side span");
    var nombre = skin === "generico" ? "Admira" : skin === "xpaceos" ? "XpaceOS" : null;
    if (nombre) {
      if (side) side.textContent = nombre;
      root.document.querySelectorAll("#boot-frame .wname,#boot .wname").forEach(function (e) { e.textContent = nombre; });
      root.document.title = skin === "generico" ? "Admira" : "XpaceOS · AdmiraNeXT";
    } else {
      if (side && orig.side !== null && !html.classList.contains("xpaceos")) side.innerHTML = orig.side;
      orig.wname.forEach(function (p) { if (!html.classList.contains("xpaceos")) p[0].textContent = p[1]; });
      if (!html.classList.contains("xpaceos")) root.document.title = orig.title;
    }
  }

  /* --- chip de telemetría de solo lectura: conexión, latencia y versión (GET /version.json, el mismo que usa Ayuda) --- */
  function chip(on) {
    var tray = root.document.getElementById("tray"), clock = root.document.getElementById("clock");
    var el = root.document.getElementById("xpTel");
    if (!on) { if (el) el.remove(); clearInterval(telTimer); telTimer = 0; return; }
    if (!tray || !clock || el) return;
    el = root.document.createElement("span"); el.id = "xpTel"; el.setAttribute("title", "Conexión con admira.live");
    el.innerHTML = '<i></i><span data-xp-lat>–</span><span data-xp-ver></span>';
    tray.insertBefore(el, clock);
    function medir() {
      var t0 = root.performance.now();
      root.fetch("/version.json", { cache: "no-store", credentials: "same-origin" }).then(function (r) {
        if (!r.ok) throw new Error(r.status);
        return r.json().catch(function () { return {}; });
      }).then(function (v) {
        el.classList.remove("off");
        el.querySelector("[data-xp-lat]").textContent = Math.round(root.performance.now() - t0) + " ms";
        var s = v && v.version ? String(v.version).replace(/^v\./, "") : "";
        el.querySelector("[data-xp-ver]").textContent = s ? " · " + s.split(".").slice(-2).join(".") : "";
      }).catch(function () {
        el.classList.add("off");
        el.querySelector("[data-xp-lat]").textContent = "sin enlace";
        el.querySelector("[data-xp-ver]").textContent = "";
      });
    }
    medir(); telTimer = setInterval(medir, 30000);
  }

  function clases(skin) {
    ["skin-xpaceos", "skin-generico", "skin-core", "xp-movil", "xp-hoja"].forEach(function (c) { html.classList.remove(c); });
    if (skin === "xpaceos" || skin === "generico") html.classList.add("skin-core", "skin-" + skin);
    if (skin === "xpaceos" || skin === "generico") html.setAttribute("data-skin", skin); else html.removeAttribute("data-skin");
    try { if (new URL(root.location.href).searchParams.get("fx") === "0") html.classList.add("xp-fx0"); } catch (e) {}
  }

  /** Cambia de skin. opts.persist (por defecto true) guarda la elección; opts.initial = arranque sin tocar matrix. */
  function set(skin, opts) {
    opts = opts || {};
    if (SKINS.indexOf(skin) < 0) return { ok: false, message: "Skin desconocida: «" + skin + "»." };
    var prev = current;
    var boot = root.Win95DeusBoot;
    if (!opts.initial) {
      if (prev === "matrix" && skin !== "matrix" && boot && boot.leaveAll) { opts._interno = true; try { boot.leaveAll(); } catch (e) {} }
      if (skin === "matrix" && boot && boot.openMatrix) { try { boot.openMatrix(); } catch (e) {} }
      else if (skin === "matrix" && root.Win95Experto) { try { root.Win95Experto.setMatrixTheme(true); } catch (e) {} }
    }
    current = skin;
    if (skin === "xpaceos" || skin === "generico") { cssLink("core"); cssLink(skin); }
    clases(skin);
    aplicarCrt(skin);
    marca(skin);
    if (opts.persist !== false && !opts.initial) save(skin);
    return { ok: true, skin: skin, message: "Skin: " + LABEL[skin] };
  }

  /* --- arranque (en <head>): resolver skin y dejar listo el tema Matrix existente por URL --- */
  var urlSkin = fromUrl();
  var start = rutaXpaceos() ? "matrix" : (urlSkin || saved() || "win95");
  current = start;
  if (start === "matrix" && !rutaXpaceos()) {
    // El arranque del tema Matrix ya existente lee ?tema=matrix: se lo dejamos puesto (sin recargar).
    try {
      var u = new URL(root.location.href), q = u.searchParams;
      var ya = String(q.get("tema") || q.get("theme") || "").toLowerCase() === "matrix" || ["1", "true", "on"].indexOf(String(q.get("matrix") || "").toLowerCase()) >= 0;
      if (!ya) {
        q.delete("skin"); q.set("tema", "matrix");
        root.history.replaceState({}, "", u.pathname + "?" + q.toString() + u.hash);
      }
    } catch (e) {}
  } else if (start === "xpaceos" || start === "generico") {
    cssLink("core"); cssLink(start);
    clases(start);
    aplicarCrt(start);
    root.document.addEventListener("DOMContentLoaded", function () {
      marca(start);
      // assets/win95-crt.js reaplica su estado al cargar el DOM; se vuelve a aplicar la skin justo después.
      root.setTimeout(function () { if (current === start) aplicarCrt(start); }, 0);
    });
  }
  // Salir de Matrix por otra vía (píldora azul, «clasico», «matrix off») deja guardado win95.
  root.addEventListener("win95-experto-ready", function () {
    var b = root.Win95DeusBoot;
    if (!b || !b.leaveAll || b._xpWrap) return;
    var orig0 = b.leaveAll; b._xpWrap = true;
    b.leaveAll = function () {
      var r = orig0.apply(this, arguments);
      if (current === "matrix") { current = "win95"; save("win95"); aplicarCrt("win95"); }
      return r;
    };
  });
  // Genérico: al girar / cambiar de tamaño, pasa entre móvil normal y escritorio sin recargar.
  try {
    if (root.matchMedia) {
      var mq = root.matchMedia("(max-width: 700px)");
      var onmq = function () { if (current === "generico") aplicarCrt("generico"); };
      if (mq.addEventListener) mq.addEventListener("change", onmq); else if (mq.addListener) mq.addListener(onmq);
    }
  } catch (e) {}

  root.XpaceOS = { SKINS: SKINS, LABEL: LABEL, parseCommand: parseCommand, set: set, current: function () { return current; }, saved: saved };
})(window);
