/* XpaceOS · núcleo de skins para Win95 Xperience (windows95/index.html)
 *
 * Skins: win95 (por defecto, sin cambios) · generico · xpaceos · matrix (el tema Matrix YA existente).
 * Skins de cliente (6-dic-2026): pa-netflix · pa-sony · pa-universal · pa-skydance = «PortAventuraNeXT · powered by <partner>».
 *   Comparten estado con el mapa de PortAventuraNeXT (portaventuranext.com, otro repo y otro dominio): el mapa usa ?tema=<partner>
 *   (netflix|universal|sony|skydance), y aquí ?tema=<partner> (también ?skin=pa-<partner>) aplica la skin; entre ventanas de
 *   ambos dominios se sincronizan por postMessage {type:"pan-tema", tema}.
 * «nextos» (/nextos, y ?skin=next en la URL por los pases de invitado de admiranext.com) es otro nombre de la skin xpaceos:
 *   misma skin, el nombre visible dice «NeXT» (se recuerda).
 * Fase 3 (11-dic-2026 23:35, Carlos): «/next», «/skin next», «/skin nextstep» → skin de escritorio NeXTSTEP (Dock vertical,
 *   menú flotante, ventanas negras/grises, iconos propios). CSS nextstep.css + linux-apps.css; DOM propio en nextstep-skin.js.
 * Cambio en vivo: Inicio → Ejecutar → /win95 · /generico · /next · /xpaceos · /matrix (mayúsculas y «/» opcionales).
 * Skins de escritorio Linux (11-dic-2026, Carlos): zorin (barra blanca, lanzador centrado, ventanas claras redondeadas) y
 *   xero (barra superior + dock flotante, ventanas translúcidas con semáforo). «/skin zorin» · «/skin xero» · «/skin win95»;
 *   «/skin» o «apariencia» sin más abre el selector «Apariencia» (lo pinta assets/xpaceos/linux-skins.js). CSS: zorin.css / xero.css.
 * Skin Omarchy (15-dic-2026, Carlos): «/omarchy», «/skin omarchy» → escritorio oscuro tipo tiling (barra superior plana en
 *   monoespaciada con las ventanas como espacios numerados, ventanas rectas con borde de acento, lanzador centrado). Ocupa en
 *   Ejecutar el sitio de «/nextos», que sigue funcionando escrito a mano y por ?skin=next. CSS omarchy.css + linux-apps.css;
 *   fondo y emblema propios (fondos/omarchy.svg), sin logotipos oficiales.
 * Persistencia: localStorage «admira-xpaceos-skin». Parámetros: ?skin=… (también ?tema=… / ?theme=…).
 *   · La URL manda sobre lo guardado y NO lo sobrescribe; el cambio por Ejecutar sí lo guarda.
 *   · matrix reutiliza el código existente (?tema=matrix, Win95DeusBoot.openMatrix / leaveAll): aquí solo se orquesta.
 * Sin skin elegida = win95 = ni una clase nueva ni una hoja CSS cargada: cero cambios para los usuarios actuales.
 * Movimiento: respeta prefers-reduced-motion y ?fx=0. Se carga en <head> tras el script de la CRT y antes del tema Matrix.
 */
(function (root) {
  "use strict";
  var KEY = "admira-xpaceos-skin";
  var KEY_ALIAS = "admira-xpaceos-alias";
  var SKINS = ["win95", "generico", "xpaceos", "matrix", "pa-netflix", "pa-sony", "pa-universal", "pa-skydance", "zorin", "xero", "nextstep", "omarchy"];
  var LINUX = { zorin: 1, xero: 1, nextstep: 1, omarchy: 1 };   // skins de escritorio (Linux y NeXTSTEP): núcleo + su hoja + linux-apps.css + extras de linux-skins.js
  function esLinux(skin) { return LINUX.hasOwnProperty(skin); }
  var CSS_LINUX = { zorin: 1, xero: 1, nextstep: 1, omarchy: 1, "linux-apps": 1 };
  var CSS_V_LINUX = "?v=20261220-omarchy";
  var LABEL = { win95: "Win95", generico: "Genérico", xpaceos: "XpaceOS", matrix: "Matrix",
    "pa-netflix": "PortAventuraNeXT × Netflix", "pa-sony": "PortAventuraNeXT × Sony", "pa-universal": "PortAventuraNeXT × Universal", "pa-skydance": "PortAventuraNeXT × Skydance",
    zorin: "Zorin", xero: "Xero", nextstep: "NeXTSTEP", omarchy: "Omarchy" };
  /* Registro declarativo de emuladores de SO (ubiquitous computing, 20-dic-2026):
   * AdmiraNeXT corre sobre cualquier entorno sin duplicar el núcleo. Añadir un nuevo SO es registrar una entrada. */
  var EMULATORS = {
    win95:    { id: "win95",    nombre: "Windows 95",          familia: "retro",   ruta: "/win95/",    escritorio: true,  descripcion: "Escritorio clásico Windows 95" },
    omarchy:  { id: "omarchy",  nombre: "Omarchy",             familia: "linux",   ruta: "/omarchy/",  escritorio: true,  descripcion: "Arch Linux + Hyprland (Tokyo Night, Waybar, mosaico)" },
    zorin:    { id: "zorin",    nombre: "Zorin OS",            familia: "linux",   ruta: "/zorin/",    escritorio: true,  descripcion: "Escritorio Linux claro con lanzador centrado" },
    xero:     { id: "xero",     nombre: "XeroLinux",           familia: "linux",   ruta: "/xero/",     escritorio: true,  descripcion: "Barra superior + dock flotante translúcido" },
    nextstep: { id: "nextstep", nombre: "NeXTSTEP",            familia: "unix",    ruta: "/nextstep/", escritorio: true,  descripcion: "Dock vertical y menú flotante clásico" },
    xpaceos:  { id: "xpaceos",  nombre: "XpaceOS",             familia: "hud",     ruta: "/xpaceos/",  escritorio: true,  descripcion: "HUD espacial de AdmiraNeXT" },
    generico: { id: "generico", nombre: "Genérico",            familia: "neutral", ruta: null,         escritorio: true,  descripcion: "Interfaz neutra adaptable a móvil y escritorio" },
    matrix:   { id: "matrix",   nombre: "Matrix",              familia: "hud",     ruta: "/xpaceos/",  escritorio: false, descripcion: "Entorno Matrix de AdmiraNeXT" }
  };
  var RUTA_EMULADOR = { "/omarchy": "omarchy", "/zorin": "zorin", "/xero": "xero", "/nextstep": "nextstep" };
  function registerEmulator(def) {
    if (!def || !def.id) return false;
    var id = norm(def.id);
    if (!id) return false;
    var entry = {
      id: id,
      nombre: def.nombre || id,
      familia: def.familia || "custom",
      ruta: def.ruta || ("/" + id + "/"),
      escritorio: def.escritorio !== false,
      descripcion: def.descripcion || "",
      css: Array.isArray(def.css) ? def.css.slice() : null
    };
    EMULATORS[id] = entry;
    if (SKINS.indexOf(id) < 0) SKINS.push(id);
    LABEL[id] = entry.nombre;
    ALIAS[id] = id;
    if (Array.isArray(def.aliases)) {
      def.aliases.forEach(function (al) { var k = norm(al); if (k) ALIAS[k] = id; });
    }
    if (def.linux || entry.familia === "linux" || entry.familia === "unix" || entry.familia === "macos") {
      LINUX[id] = 1;
      CSS_LINUX[id] = 1;
    }
    if (entry.ruta) {
      var rp = String(entry.ruta).replace(/\/+$/, "").toLowerCase();
      if (rp && rp !== "/win95" && rp !== "/windows95" && rp !== "/xpaceos") RUTA_EMULADOR[rp] = id;
    }
    return true;
  }
  function emulators() {
    return Object.keys(EMULATORS).map(function (k) { return EMULATORS[k]; });
  }
  function emulator(id) {
    var k = id || current;
    return EMULATORS[k] || { id: k, nombre: nombre(k), familia: esPa(k) ? "partner" : "custom", ruta: null, escritorio: true, descripcion: "" };
  }

  /* Partners de PortAventuraNeXT: mismos ids que los temas IP del mapa (portaventura-next · dmz/control/ip-themes.js). */
  var PA = {
    netflix:   { skin: "pa-netflix",   nombre: "Netflix",   mark: "NETFLIX",   ip: "Stranger Things · Hawkins",
      zonas: "Hawkins Supply Co. (tienda) · La Mesa de Hawkins (restaurante) · La Brecha de Hawkins (atracción) · Hotel Casa Creel (hotel)" },
    sony:      { skin: "pa-sony",      nombre: "Sony",      mark: "SONY",      ip: "Spider-Man",
      zonas: "Ghostbusters · Jumanji · Spider-Man · Hotel Transylvania · Karate Kid" },
    universal: { skin: "pa-universal", nombre: "Universal", mark: "UNIVERSAL", ip: "Harry Potter · Hogsmeade",
      zonas: "Jurassic World · Minions · Harry Potter · Back to the Future · Nintendo" },
    skydance:  { skin: "pa-skydance",  nombre: "Skydance",  mark: "SKYDANCE",  ip: "Top Gun · Fightertown",
      zonas: "Top Gun · Mission: Impossible · Skydance Theatre" }
  };
  var PA_ORIGENES = ["https://www.portaventuranext.com", "https://portaventuranext.com"];
  function paId(skin) { return skin && skin.indexOf("pa-") === 0 ? skin.slice(3) : null; }
  function esPa(skin) { return !!(paId(skin) && PA[paId(skin)]); }
  var aliasNext = false;  // la skin xpaceos se llama «NeXT» en pantalla
  var CSS_BASE = "/assets/xpaceos/";
  var CSS_V = "?v=20261206-mapas";
  var html = root.document.documentElement;
  var current = "win95";
  var orig = null;       // textos originales del arranque / menú Inicio, para restaurarlos al volver a win95

  function strip(s) { return String(s || "").normalize ? String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "") : String(s || ""); }
  function norm(raw) {
    return strip(raw).toLowerCase().replace(/\.exe$/, "").replace(/^\/+/, "").replace(/\s+/g, " ").trim();
  }
  var ALIAS = {
    win95: "win95", clasico: "win95", classic: "win95", normal: "win95",
    generico: "generico", generic: "generico",
    xpaceos: "xpaceos", xpace: "xpaceos",
    nextos: "xpaceos", "next os": "xpaceos",
    next: "nextstep", nextstep: "nextstep", "next step": "nextstep", nextspace: "nextstep", "nextstep os": "nextstep",
    matrix: "matrix", matriz: "matrix", "matrix on": "matrix",
    zorin: "zorin", "zorin os": "zorin", zorinos: "zorin",
    xero: "xero", xerolinux: "xero", "xero linux": "xero",
    omarchy: "omarchy", "omarchy linux": "omarchy", "omarchy os": "omarchy", omarchi: "omarchy",
    /* «/skin» sin argumento y «apariencia»: no es una skin, abre el selector (set("selector") no cambia ni guarda nada) */
    skin: "selector", tema: "selector", theme: "selector", apariencia: "selector", appearance: "selector"
  };
  /* Skins de cliente: «pa-netflix», «pa netflix», «portaventura netflix», «portaventuranext sony»… */
  Object.keys(PA).forEach(function (k) {
    ["pa-" + k, "pa " + k, "pa_" + k, "portaventura " + k, "portaventura-" + k, "portaventuranext " + k, "portaventuranext-" + k, "portaventura next " + k].forEach(function (n) { ALIAS[n] = "pa-" + k; });
  });
  /* Solo para la URL (?tema=netflix, el mismo parámetro que usa el mapa): el nombre pelado del partner. */
  var URL_ALIAS = { netflix: "pa-netflix", sony: "pa-sony", universal: "pa-universal", skydance: "pa-skydance" };
  /** «/XpaceOS», «matrix», «skin generico», «tema win95»… → nombre de skin o null. */
  function parseCommand(raw) {
    var c = norm(raw).replace(/^(os|so|skin|tema|theme) /, "");
    return ALIAS.hasOwnProperty(c) ? ALIAS[c] : null;
  }
  /** Igual que parseCommand pero dice también si se ha pedido con el nombre «NeXT»: { skin, next } o null. */
  function parseFull(raw) {
    var c = norm(raw).replace(/^(os|so|skin|tema|theme) /, "");
    if (!ALIAS.hasOwnProperty(c)) return null;
    return { skin: ALIAS[c], next: ALIAS[c] === "xpaceos" && /^next/.test(c) };
  }
  function nombre(skin) { return skin === "xpaceos" && aliasNext ? "NeXT" : (LABEL[skin] || skin); }
  function savedAlias() { try { return root.localStorage.getItem(KEY_ALIAS) === "next"; } catch (e) { return false; } }
  function saveAlias(on) { try { if (on) root.localStorage.setItem(KEY_ALIAS, "next"); else root.localStorage.removeItem(KEY_ALIAS); } catch (e) {} }
  function saved() { try { var v = root.localStorage.getItem(KEY); return SKINS.indexOf(v) >= 0 ? v : null; } catch (e) { return null; } }
  function save(s) { try { root.localStorage.setItem(KEY, s); } catch (e) {} }
  var urlNext = false;
  function fromUrl() {
    try {
      var q = new URL(root.location.href).searchParams;
      var a = q.get("os") || q.get("skin") || q.get("tema") || q.get("theme");
      var s = a ? (ALIAS[norm(a)] || URL_ALIAS[norm(a)] || null) : null;
      if (a && norm(a) === "next") s = "xpaceos";   // ?skin=next: el enlace «XpaceOS NeXT» de admiranext.com (pases de invitado) sigue abriendo el HUD
      if (s === "selector") s = null;   // ?skin=skin no es una skin
      if (s) { urlNext = s === "xpaceos" && /^next/.test(norm(a)); return s; }
      var m = String(q.get("matrix") || "").toLowerCase();
      if (m === "1" || m === "true" || m === "on") return "matrix";
    } catch (e) {}
    return null;
  }
  function rutaXpaceos() { return /^\/xpaceos\/?$/i.test(root.location.pathname); }
  function rutaEmulador() {
    try {
      var p = String(root.location.pathname || "").replace(/\/+$/, "").toLowerCase();
      return RUTA_EMULADOR.hasOwnProperty(p) ? RUTA_EMULADOR[p] : null;
    } catch (e) { return null; }
  }

  /* --- CSS del núcleo y de la skin: solo se pide si la skin lo necesita (win95 y matrix no cargan nada) --- */
  function cssLink(name) {
    var id = "xpaceos-css-" + name;
    if (root.document.getElementById(id)) return;
    var href = CSS_BASE + name + ".css" + (CSS_LINUX.hasOwnProperty(name) ? CSS_V_LINUX : CSS_V);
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
    if (skin === "xpaceos" || skin === "generico" || esPa(skin) || esLinux(skin)) frameOff = true;   // sin marco de monitor beige
    if (skin === "generico" && movilNormal()) { ext = true; frameOff = true; } // escritorio a pantalla completa (modo Extended ya existente)
    var mov = skin === "generico" && movilNormal();
    html.classList.toggle("crt-frame-off", frameOff);
    html.classList.toggle("crt-extended", ext);
    html.classList.toggle("xp-movil", mov);
    viewportCover(mov);
    movilUi(mov);
    chip(skin === "xpaceos" || esPa(skin) || mov);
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


  /* Mapa de la adaptación en el centro del escritorio, debajo del logo (Carlos, 6-dic-2026). */
  function mapaEscritorio(skin) {
    var desk = root.document.getElementById("desk");
    var el = root.document.getElementById("paMap");
    if (!esPa(skin) || !desk) {
      if (el && el.parentNode) el.parentNode.removeChild(el);
      return;
    }
    var id = paId(skin), P = PA[id];
    if (!P) { if (el && el.parentNode) el.parentNode.removeChild(el); return; }
    if (!el) {
      el = root.document.createElement("a");
      el.id = "paMap";
      el.target = "_blank";
      el.rel = "noopener";
      var img = root.document.createElement("img");
      img.alt = "";
      img.decoding = "async";
      el.appendChild(img);
      desk.insertBefore(el, desk.firstChild);
    }
    var img = el.querySelector("img");
    var src = "/assets/xpaceos/mapas/pa-" + id + ".webp" + CSS_V;
    if (img && img.getAttribute("src") !== src) img.setAttribute("src", src);
    if (img) img.alt = "Mapa ilustrativo de PortAventuraNeXT × " + P.nombre + " (concepto, sin acuerdo firmado). Abrir el plano general.";
    el.href = "https://www.portaventuranext.com/dmz/control/visualizador/?tema=" + id;
    el.title = "Abrir el plano de PortAventuraNeXT × " + P.nombre;
    el.setAttribute("aria-label", el.title);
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
    var nom = skin === "generico" ? "Admira" : skin === "xpaceos" ? (aliasNext ? "NeXT" : "XpaceOS") : esPa(skin) ? "PortAventuraNeXT" : esLinux(skin) ? "AdmiraNeXT" : null;
    if (nom) {
      if (side) side.textContent = nom;
      root.document.querySelectorAll("#boot-frame .wname,#boot .wname").forEach(function (e) { e.textContent = nom; });
      root.document.title = skin === "generico" ? "Admira" : esPa(skin) ? "PortAventuraNeXT · powered by " + PA[paId(skin)].nombre : esLinux(skin) ? "AdmiraNeXT · " + LABEL[skin] : nom + " · AdmiraNeXT";
    } else {
      if (side && orig.side !== null && !html.classList.contains("xpaceos")) side.innerHTML = orig.side;
      orig.wname.forEach(function (p) { if (!html.classList.contains("xpaceos")) p[0].textContent = p[1]; });
      if (!html.classList.contains("xpaceos")) root.document.title = orig.title;
    }
    mapaEscritorio(skin);
  }

  /* --- chip de telemetría de solo lectura: conexión, latencia y versión. El sondeo de /version.json lo hace
         assets/xpaceos/xpaceos-os.js (un único sondeo para toda la bandeja); aquí solo se pinta. --- */
  var onEstado = null;
  function chip(on) {
    var tray = root.document.getElementById("tray"), clock = root.document.getElementById("clock");
    var el = root.document.getElementById("xpTel");
    if (!on) {
      if (el) el.remove();
      if (onEstado) { root.removeEventListener("xp-estado", onEstado); onEstado = null; }
      return;
    }
    if (!tray || !clock || el) return;
    el = root.document.createElement("span"); el.id = "xpTel"; el.setAttribute("title", "Conexión con admira.live");
    el.innerHTML = '<i></i><span data-xp-lat>–</span><span data-xp-ver></span>';
    tray.insertBefore(el, clock);
    function pintar(E) {
      if (!E || E.ok === null) return;
      var off = E.ok === false || (root.navigator && root.navigator.onLine === false);
      el.classList.toggle("off", off);
      el.querySelector("[data-xp-lat]").textContent = off ? "sin enlace" : (E.ms === null ? "–" : E.ms + " ms");
      var s = !off && E.version ? String(E.version).replace(/^v\./, "") : "";
      el.querySelector("[data-xp-ver]").textContent = s ? " · " + s.split(".").slice(-2).join(".") : "";
    }
    onEstado = function (ev) { pintar(ev && ev.detail); };
    root.addEventListener("xp-estado", onEstado);
    pintar(root.__xpEstado);
    if (root.XpaceOSOS && root.XpaceOSOS.refresh) root.XpaceOSOS.refresh();
  }

  function clases(skin) {
    ["skin-xpaceos", "skin-generico", "skin-pa", "skin-core", "skin-zorin", "skin-xero", "skin-nextstep", "skin-omarchy", "skin-linux", "xp-movil", "xp-hoja"].forEach(function (c) { html.classList.remove(c); });
    if (skin === "xpaceos" || skin === "generico") html.classList.add("skin-core", "skin-" + skin);
    if (esPa(skin)) html.classList.add("skin-core", "skin-pa");
    if (esLinux(skin)) html.classList.add("skin-core", "skin-linux", "skin-" + skin);
    if (skin === "xpaceos" || skin === "generico" || esPa(skin) || esLinux(skin)) html.setAttribute("data-skin", skin); else html.removeAttribute("data-skin");
    try { if (new URL(root.location.href).searchParams.get("fx") === "0") html.classList.add("xp-fx0"); } catch (e) {}
  }

  /** Cambia de skin. opts.persist (por defecto true) guarda la elección; opts.initial = arranque sin tocar matrix. */
  function set(skin, opts) {
    opts = opts || {};
    if (skin === "selector") {   // «/skin» sin argumento: abre «Apariencia» sin cambiar ni guardar la skin
      var L = root.Win95LinuxSkins;
      if (L && L.abrirApariencia) { try { L.abrirApariencia(); } catch (e) {} }
      return { ok: true, skin: current, selector: true, message: "Apariencia: /skin win95 · /skin zorin · /skin xero · /skin next · /skin omarchy (actual: " + nombre(current) + ")" };
    }
    if (SKINS.indexOf(skin) < 0) return { ok: false, message: "Skin desconocida: «" + skin + "»." };
    var prev = current;
    var boot = root.Win95DeusBoot;
    if (!opts.initial) {
      if (prev === "matrix" && skin !== "matrix" && boot && boot.leaveAll) { opts._interno = true; try { boot.leaveAll(); } catch (e) {} }
      if (skin === "matrix" && boot && boot.openMatrix) { try { boot.openMatrix(); } catch (e) {} }
      else if (skin === "matrix" && root.Win95Experto) { try { root.Win95Experto.setMatrixTheme(true); } catch (e) {} }
    }
    current = skin;
    aliasNext = skin === "xpaceos" && !!opts.next;
    if (skin === "xpaceos" || skin === "generico") { cssLink("core"); cssLink(skin); }
    if (esPa(skin)) { cssLink("core"); cssLink("pa"); }
    if (esLinux(skin)) { cssLink("core"); cssLink(skin); cssLink("linux-apps"); }
    clases(skin);
    aplicarCrt(skin);
    marca(skin);
    if (opts.persist !== false && !opts.initial) { save(skin); saveAlias(aliasNext); }
    try { root.dispatchEvent(new root.CustomEvent("xpaceos-skin", { detail: { skin: skin, nombre: nombre(skin) } })); } catch (e) {}
    if (!opts.initial && !opts.desdeMapa) avisarMapa(skin);
    return { ok: true, skin: skin, next: aliasNext, message: "Skin: " + nombre(skin) };
  }

  /* --- arranque (en <head>): resolver skin y dejar listo el tema Matrix existente por URL --- */
  var urlSkin = fromUrl();
  var pathSkin = rutaEmulador();
  var start = rutaXpaceos() ? "matrix" : (urlSkin || pathSkin || saved() || "win95");
  current = start;
  aliasNext = start === "xpaceos" && (urlSkin ? urlNext : savedAlias());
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
  } else if (start === "xpaceos" || start === "generico" || esPa(start) || esLinux(start)) {
    cssLink("core"); cssLink(esPa(start) ? "pa" : start);
    if (esLinux(start)) cssLink("linux-apps");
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

  /* --- vínculo con el mapa de PortAventuraNeXT (otro dominio): postMessage {type:"pan-tema", tema} en los dos sentidos --- */
  function avisarMapa(skin) {
    var msg = { type: "pan-tema", tema: esPa(skin) ? paId(skin) : null, source: "xpaceos" };
    var dest = [];
    try { if (root.opener && root.opener !== root) dest.push(root.opener); } catch (e) {}
    try { if (root.parent && root.parent !== root) dest.push(root.parent); } catch (e) {}
    dest.forEach(function (w) { PA_ORIGENES.forEach(function (o) { try { w.postMessage(msg, o); } catch (e) {} }); });
  }
  root.addEventListener("message", function (ev) {
    if (PA_ORIGENES.indexOf(ev.origin) < 0 || !ev.data || ev.data.type !== "pan-tema" || ev.data.source === "xpaceos") return;
    var t = String(ev.data.tema || "").toLowerCase();
    if (PA[t]) set("pa-" + t, { desdeMapa: true });
    else if (!t && esPa(current)) set("win95", { desdeMapa: true });
  });
  // Mismo origen (consejo en otra pestaña, /idea ip-<partner>): la skin guardada cambia en vivo, sin tocar matrix.
  root.addEventListener("storage", function (ev) {
    if (ev.key !== KEY) return;
    var n = saved();
    if (!n || n === current || n === "matrix") return;
    if (esPa(n) || esPa(current)) set(n, { persist: false, desdeMapa: true });
  });
  /** Texto de «acerca»: marca y partner de la skin activa. */
  function acerca() {
    var id = paId(current);
    if (!id || !PA[id]) return "XpaceOS · AdmiraNeXT\nSkin activa: " + nombre(current) + ".\nSkins de cliente: /pa-netflix · /pa-sony · /pa-universal · /pa-skydance.";
    var P = PA[id];
    return "PortAventuraNeXT · powered by " + P.nombre + "\nXpaceOS, el sistema operativo de las cosas, con el look and feel de PortAventuraNeXT.\n" +
      "Mundo temático: " + P.ip + "\nEn el mapa: " + P.zonas + "\n" +
      "Concepto ilustrativo de AdmiraNeXT: rotulación y colores propios, sin logotipos oficiales ni acuerdo firmado con " + P.nombre + ".\n" +
      "Mapa de PortAventuraNeXT con esta marca: «mapa» (plano general) · «mapa3d» (visor 3D).";
  }
  /** Acciones de Ejecutar de las skins de cliente: «mapa» y «mapa3d» abren el mapa de PortAventuraNeXT con el mismo partner. */
  function accion(r) {
    var id = paId(current), base = "https://www.portaventuranext.com";
    if (!id || !PA[id]) return { ok: false, message: "Elige antes una skin de cliente: /pa-netflix · /pa-sony · /pa-universal · /pa-skydance." };
    var url, msg;
    if (r.xpa === "mapa3d") {
      url = base + "/dmz/3d/visor/" + (id === "netflix" ? "?version=netflix" : "");
      msg = id === "netflix" ? "Mapa 3D de PortAventuraNeXT en versión Netflix (Ferrari Land = Stranger Things)."
        : "El visor 3D solo tiene versión Netflix por ahora; se abre el original. El plano general sí sale en " + PA[id].nombre + ": «mapa».";
    } else {
      url = base + "/dmz/control/visualizador/?tema=" + id;
      msg = "Plano general de PortAventuraNeXT con el tema " + PA[id].nombre + ".";
    }
    try { root.open(url, "_blank", "noopener"); } catch (e) { return { ok: false, message: "No se pudo abrir el mapa: " + url }; }
    return { ok: true, message: msg };
  }

  root.XpaceOS = { PA: PA, partner: function () { var i = paId(current); return i && PA[i] ? PA[i] : null; }, acerca: acerca, accion: accion, SKINS: SKINS, LABEL: LABEL, EMULATORS: EMULATORS, emulators: emulators, emulator: emulator, registerEmulator: registerEmulator, rutaEmulador: rutaEmulador, parseCommand: parseCommand, parseFull: parseFull, set: set, current: function () { return current; }, saved: saved, nombre: function (sk) { return nombre(sk || current); }, isNext: function () { return aliasNext; }, esLinux: esLinux };
})(window);
