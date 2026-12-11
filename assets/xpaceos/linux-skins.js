/* Win95 Xperience · extras de las skins de escritorio Linux «zorin» y «xero» (Carlos, 11-dic-2026).
 *
 * El núcleo de skins (clases, CSS, persistencia, «/skin …» en Ejecutar) está en assets/xpaceos/xpaceos-skins.js.
 * Aquí solo lo que necesita DOM propio, sin tocar el existente (mismos ids y manejadores):
 *   1) Zorin: el menú Inicio es un lanzador centrado con buscador y cuadrícula de apps (las del escritorio, 6×3).
 *   2) Xero: barra superior fina con la app activa, indicadores y la hora (#lsTop, dentro de #desk, bajo las ventanas).
 *   3) «Apariencia» (/skin sin argumento o «apariencia»): ventana con Layout · Tema · Escritorio · Fuentes y un carrusel
 *      Win95 / Zorin / Xero para elegir la skin.
 *   4) Cubo 3D al cambiar de skin (rotación del escritorio como la cara de un cubo). Respeta prefers-reduced-motion y ?fx=0.
 *   5) «neofetch» en Ejecutar: ficha del sistema en monoespaciada.
 * ES5 (players ≈Chrome 80). Se desactiva con ?lsk=0.
 */
(function (root) {
  "use strict";
  var doc = root.document;
  if (!doc || root.Win95LinuxSkins) return;
  try { if (new URL(root.location.href).searchParams.get("lsk") === "0") return; } catch (e) {}
  var html = doc.documentElement;
  function qs(s, r) { return (r || doc).querySelector(s); }
  function qsa(s, r) { return Array.prototype.slice.call((r || doc).querySelectorAll(s)); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function strip(s) { s = String(s || ""); return s.normalize ? s.normalize("NFD").replace(/[\u0300-\u036f]/g, "") : s; }
  function norm(s) { return strip(s).toLowerCase().replace(/\s+/g, " ").trim(); }
  function skin() { try { return (root.XpaceOS && root.XpaceOS.current()) || "win95"; } catch (e) { return "win95"; } }
  function sinMovimiento() {
    try { if (root.matchMedia && root.matchMedia("(prefers-reduced-motion: reduce)").matches) return true; } catch (e) {}
    try { if (new URL(root.location.href).searchParams.get("fx") === "0") return true; } catch (e) {}
    return false;
  }
  var NOMBRES = { win95: "Win95", zorin: "Zorin", xero: "Xero" };

  /* ------------------------------------------------------------ 1) lanzador de Zorin dentro de #smenu */
  function iconosEscritorio() {
    return qsa("#desk > .icon").filter(function (ic) {
      if (ic.hidden || ic.style.display === "none") return false;
      var t = qs("span", ic); return !!(t && t.textContent.trim());
    });
  }
  function abrirIcono(ic) {
    var st = qs("#start"), m = qs("#smenu");
    if (m && m.classList.contains("open") && st) st.click();   // cierra el menú con su propio manejador
    try { ic.dispatchEvent(new root.MouseEvent("dblclick", { bubbles: true, cancelable: true, view: root })); } catch (e) {}
  }
  function abrirEjecutar(texto) {
    var st = qs("#start"), m = qs("#smenu"), run = qs("#mi-run");
    if (m && !m.classList.contains("open") && st) st.click();
    if (run) run.click();
    if (texto) root.setTimeout(function () { var i = qs("#rundlg .run-input"); if (i) { i.value = texto; try { i.focus(); i.select(); } catch (e) {} } }, 80);
  }
  function montarLanzador() {
    var m = qs("#smenu");
    if (!m || qs("#lsLaunch", m)) return;
    var box = doc.createElement("div");
    box.id = "lsLaunch";
    box.innerHTML = '<label class="ls-search"><span aria-hidden="true">\u2315</span><input type="search" placeholder="Escribe para buscar…" aria-label="Buscar apps" spellcheck="false" autocomplete="off"></label>' +
      '<div class="ls-grid" role="list"></div><div class="ls-sys">Sistema</div>';
    m.insertBefore(box, m.firstChild);
    var inp = qs("input", box), grid = qs(".ls-grid", box);
    function pintar() {
      var q = norm(inp.value), n = 0;
      grid.innerHTML = "";
      iconosEscritorio().forEach(function (ic) {
        var nom = qs("span", ic).textContent.replace(/\s+/g, " ").trim();
        if (q && norm(nom).indexOf(q) < 0) return;
        if (n >= 18) return; n++;
        var b = doc.createElement("button");
        b.type = "button"; b.className = "ls-app"; b.setAttribute("role", "listitem"); b.title = nom;
        var g = qs("svg,img", ic);
        if (g) { var c = g.cloneNode(true); c.removeAttribute("id"); b.appendChild(c); }
        var s = doc.createElement("span"); s.textContent = nom; b.appendChild(s);
        b.addEventListener("click", function (e) { e.stopPropagation(); abrirIcono(ic); });
        grid.appendChild(b);
      });
      if (!n) grid.innerHTML = '<div class="ls-vacio">Sin apps con «' + esc(inp.value) + '». Intro = abrir en Ejecutar.</div>';
    }
    inp.addEventListener("input", pintar);
    inp.addEventListener("keydown", function (e) {
      e.stopPropagation();   // que los atajos del escritorio no se coman lo que se escribe
      if (e.key === "Enter") {
        e.preventDefault();
        var p = qs(".ls-app", grid);
        if (p && inp.value.trim()) p.click(); else if (inp.value.trim()) abrirEjecutar(inp.value.trim());
      } else if (e.key === "Escape") { e.preventDefault(); var st = qs("#start"); if (st) st.click(); }
    });
    ["keyup", "keypress", "pointerdown", "mousedown", "click"].forEach(function (ev) { inp.addEventListener(ev, function (e) { e.stopPropagation(); }); });
    if (root.MutationObserver) {
      new root.MutationObserver(function () {
        if (!m.classList.contains("open") || skin() !== "zorin") return;
        inp.value = ""; pintar();
        root.setTimeout(function () { try { inp.focus({ preventScroll: true }); } catch (e) { try { inp.focus(); } catch (x) {} } }, 40);
      }).observe(m, { attributes: true, attributeFilter: ["class"] });
    }
    pintar();
  }

  /* ------------------------------------------------------------ 2) barra superior de Xero */
  var topTimer = 0;
  function ventanaActiva() {
    var best = null, bz = -1;
    qsa("#desk > .win").forEach(function (w) {
      if (w.classList.contains("cmenu") || w.classList.contains("inactive") || w.hidden) return;
      if (w.style.display === "none" || !w.offsetParent) return;
      var z = parseInt(w.style.zIndex || "0", 10) || 0;
      if (z >= bz) { bz = z; best = w; }
    });
    var t = best && qs(".tb .t", best);
    return t ? t.textContent.trim() : "Escritorio";
  }
  function pintarTop() {
    var el = qs("#lsTop"); if (!el) return;
    var d = new Date();
    var dias = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"], meses = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
    qs(".ls-clock", el).textContent = dias[d.getDay()] + " " + d.getDate() + " " + meses[d.getMonth()] + "  " + ("0" + d.getHours()).slice(-2) + ":" + ("0" + d.getMinutes()).slice(-2);
    qs(".ls-app", el).textContent = ventanaActiva();
  }
  function barraSuperior(on) {
    var el = qs("#lsTop"), desk = qs("#desk");
    if (!on) { if (el) el.parentNode.removeChild(el); if (topTimer) { root.clearInterval(topTimer); topTimer = 0; } return; }
    if (!desk) return;
    if (!el) {
      el = doc.createElement("div"); el.id = "lsTop"; el.setAttribute("aria-hidden", "true");
      el.innerHTML = '<i class="ls-logo" title="Inicio"></i><b>AdmiraNeXT</b><span class="ls-app"></span><span class="ls-sp"></span>' +
        '<span class="ls-ind"><i class="wifi"></i><i class="bat"></i></span><span class="ls-clock"></span>';
      qs(".ls-logo", el).addEventListener("click", function (e) { e.stopPropagation(); var st = qs("#start"); if (st) st.click(); });
      el.addEventListener("dblclick", function (e) { e.stopPropagation(); });
      var wall = qs("#wall", desk);
      desk.insertBefore(el, wall ? wall.nextSibling : desk.firstChild);
    }
    pintarTop();
    if (!topTimer) topTimer = root.setInterval(pintarTop, 2000);
  }

  /* ------------------------------------------------------------ 3) Apariencia */
  function maxZ() {
    var z = 100; qsa("#desk > .win, #desk > .skin").forEach(function (w) { var v = parseInt(w.style.zIndex || "0", 10) || 0; if (v > z && v < 4900) z = v; });
    return z;
  }
  function miniatura(s) {
    return '<div class="ls-mini ls-mini-' + s + '"><i class="w"></i><i class="b"></i>' + (s === "xero" ? '<i class="t"></i>' : "") + "</div>";
  }
  function abrirApariencia() {
    var desk = qs("#desk"); if (!desk) return null;
    var w = qs("#lsApar");
    if (!w) {
      w = doc.createElement("div");
      w.id = "lsApar"; w.className = "win lsapar"; w.setAttribute("role", "dialog"); w.setAttribute("aria-label", "Apariencia");
      w.innerHTML = '<div class="tb"><span class="t">Apariencia</span><span class="x gap" data-ls-close title="Cerrar">×</span></div>' +
        '<div class="ls-body"><nav class="ls-nav">' +
        '<button type="button" class="on" data-pane="layout">Layout</button><button type="button" data-pane="tema">Tema</button>' +
        '<button type="button" data-pane="escritorio">Escritorio</button><button type="button" data-pane="fuentes">Fuentes</button></nav>' +
        '<section class="ls-pane" data-pane="layout"><h3>Elige el aspecto del escritorio</h3><div class="ls-cards">' +
        ["win95", "zorin", "xero"].map(function (s) {
          return '<button type="button" class="ls-card" data-skin="' + s + '">' + miniatura(s) + "<b>" + NOMBRES[s] + "</b><small>/skin " + s + "</small></button>";
        }).join("") + '</div><p class="ls-nota">También desde Ejecutar: <b>/skin zorin</b> · <b>/skin xero</b> · <b>/skin win95</b>. Se recuerda al recargar.</p></section>' +
        '<section class="ls-pane" data-pane="tema" hidden><h3>Tema</h3><p>Zorin es claro (blanco y naranja atardecer). Xero es oscuro y translúcido (morado y lila). Win95 es el clásico.</p></section>' +
        '<section class="ls-pane" data-pane="escritorio" hidden><h3>Escritorio</h3><p>Cada skin trae su fondo vectorial propio de AdmiraNeXT: montañas al atardecer (Zorin) y tubos y esferas 3D (Xero).</p></section>' +
        '<section class="ls-pane" data-pane="fuentes" hidden><h3>Fuentes</h3><p>Zorin y Xero usan sans del sistema (Inter, Ubuntu, Noto Sans…) y el terminal de Xero, monoespaciada.</p></section>' +
        "</div>";
      desk.appendChild(w);
      qs("[data-ls-close]", w).addEventListener("click", function (e) { e.stopPropagation(); cerrarApariencia(); });
      qsa(".ls-nav button", w).forEach(function (b) {
        b.addEventListener("click", function () {
          var p = b.getAttribute("data-pane");
          qsa(".ls-nav button", w).forEach(function (x) { x.classList.toggle("on", x === b); });
          qsa(".ls-pane", w).forEach(function (x) { x.hidden = x.getAttribute("data-pane") !== p; });
        });
      });
      qsa(".ls-card", w).forEach(function (b) {
        b.addEventListener("click", function () { if (root.XpaceOS) root.XpaceOS.set(b.getAttribute("data-skin")); marcar(); });
      });
      w.addEventListener("pointerdown", function () { w.style.zIndex = String(maxZ() + 1); qsa("#desk > .win").forEach(function (x) { if (x !== w && !x.classList.contains("cmenu")) x.classList.add("inactive"); }); w.classList.remove("inactive"); });
      w.addEventListener("keydown", function (e) { if (e.key === "Escape") { e.stopPropagation(); cerrarApariencia(); } });
      arrastrable(qs(".tb", w), w);
    }
    w.style.display = "block";
    w.classList.remove("inactive");
    var dw = desk.clientWidth || 640, dh = desk.clientHeight || 452;
    w.style.left = Math.max(8, Math.round((dw - 380) / 2)) + "px";
    w.style.top = Math.max(24, Math.round((dh - 250) / 2)) + "px";
    w.style.zIndex = String(maxZ() + 1);
    marcar();
    return w;
  }
  function cerrarApariencia() { var w = qs("#lsApar"); if (w) w.style.display = "none"; }
  function marcar() {
    var s = skin();
    qsa("#lsApar .ls-card").forEach(function (b) { b.classList.toggle("on", b.getAttribute("data-skin") === s); b.setAttribute("aria-pressed", b.getAttribute("data-skin") === s ? "true" : "false"); });
  }
  function arrastrable(h, w) {
    var sx = 0, sy = 0, ox = 0, oy = 0, on = false;
    function escala() { var r = w.getBoundingClientRect(); return (r.width / (w.offsetWidth || r.width)) || 1; }
    h.addEventListener("pointerdown", function (e) {
      if (e.target.closest && e.target.closest(".x")) return;
      on = true; sx = e.clientX; sy = e.clientY; ox = w.offsetLeft; oy = w.offsetTop;
      try { h.setPointerCapture(e.pointerId); } catch (x) {}
    });
    h.addEventListener("pointermove", function (e) {
      if (!on) return; var k = escala();
      w.style.left = Math.round(ox + (e.clientX - sx) / k) + "px"; w.style.top = Math.max(0, Math.round(oy + (e.clientY - sy) / k)) + "px";
    });
    h.addEventListener("pointerup", function () { on = false; });
    h.addEventListener("pointercancel", function () { on = false; });
  }

  /* ------------------------------------------------------------ 4) cubo 3D al cambiar de skin */
  var ANIMABLES = { win95: 1, generico: 1, xpaceos: 1, zorin: 1, xero: 1 };
  var girando = false;
  function cubo(aplicar) {
    var st = qs("#stage");
    if (!st || !st.animate || sinMovimiento() || girando) { aplicar(); return; }
    girando = true;
    var origen = st.style.transformOrigin, sh = qs("#crt-screen") || st.parentNode, fondo = sh ? sh.style.background : "";
    if (sh) sh.style.background = "#0b0614";
    st.style.transformOrigin = "100% 50%";
    var a = st.animate([
      { transform: "perspective(1600px) translateZ(0) rotateY(0deg)", filter: "brightness(1)" },
      { transform: "perspective(1600px) translateZ(-120px) rotateY(-88deg)", filter: "brightness(.55)" }
    ], { duration: 300, easing: "cubic-bezier(.5,0,.75,0)" });
    function fin() {
      st.style.transformOrigin = origen; if (sh) sh.style.background = fondo; girando = false;
    }
    a.onfinish = function () {
      try { aplicar(); } catch (e) {}
      st.style.transformOrigin = "0% 50%";
      var b = st.animate([
        { transform: "perspective(1600px) translateZ(-120px) rotateY(88deg)", filter: "brightness(.55)" },
        { transform: "perspective(1600px) translateZ(0) rotateY(0deg)", filter: "brightness(1)" }
      ], { duration: 340, easing: "cubic-bezier(.25,1,.5,1)" });
      b.onfinish = fin; b.oncancel = fin;
    };
    a.oncancel = function () { try { aplicar(); } catch (e) {} fin(); };
  }
  function envolverSet() {
    var X = root.XpaceOS;
    if (!X || X._lsWrap) return;
    var orig = X.set; X._lsWrap = true;
    X.set = function (s, opts) {
      opts = opts || {};
      var prev = X.current();
      if (opts.initial || opts.sinCubo || s === "selector" || s === prev || !ANIMABLES[s] || !ANIMABLES[prev] || sinMovimiento() || !qs("#stage")) return orig.call(X, s, opts);
      var res = null;
      cubo(function () { res = orig.call(X, s, opts); });
      return res || { ok: true, skin: s, message: "Skin: " + X.nombre(s) };
    };
  }

  /* ------------------------------------------------------------ 5) neofetch en Ejecutar */
  function neofetch() {
    var s = skin(), n = (root.XpaceOS && root.XpaceOS.nombre(s)) || s;
    var ua = (root.navigator && root.navigator.userAgent) || "";
    var nav = /Firefox\//.test(ua) ? "Firefox" : /Edg\//.test(ua) ? "Edge" : /Chrome\//.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : "navegador";
    var w = root.screen ? root.screen.width + "x" + root.screen.height : "?";
    return [
      "      /\\        admira@admira.live",
      "     /  \\       ------------------",
      "    / /\\ \\      OS: AdmiraNeXT · Win95 Xperience",
      "   / /  \\ \\     Skin: " + n,
      "  /_/ /\\ \\_\\    WM: Win95.js (" + (s === "xero" ? "dock + barra superior" : s === "zorin" ? "barra inferior + lanzador" : "clásico") + ")",
      "     /  \\       Shell: Ejecutar (/skin zorin · /skin xero · /skin win95)",
      "    /_/\\_\\      Navegador: " + nav + " · Pantalla: " + w
    ].join("\n");
  }
  function envolverRun() {
    var O = root.XpaceOSOS;
    if (!O || O._lsWrap || typeof O.parseRun !== "function") return false;
    var orig = O.parseRun; O._lsWrap = true;
    O.parseRun = function (raw) {
      var c = norm(raw).replace(/^\/+/, "");
      if (c === "neofetch" || c === "fastfetch") return { ok: true, action: "help", text: neofetch(), raw: String(raw || "") };
      return orig.apply(this, arguments);
    };
    return true;
  }

  /* ------------------------------------------------------------ estilos propios (lanzador, Apariencia, miniaturas) */
  function estilos() {
    if (qs("#ls-css")) return;
    var st = doc.createElement("style"); st.id = "ls-css";
    st.textContent =
      "#lsLaunch{display:none}" +
      "html.skin-zorin #lsLaunch{display:block;flex:1 0 100%;width:100%}" +
      "#lsLaunch .ls-search{display:flex;align-items:center;gap:6px;height:28px;padding:0 10px;margin:0 0 10px;border-radius:14px;background:rgba(0,0,0,.05);box-shadow:inset 0 0 0 1px rgba(0,0,0,.06);color:#6b6b76}" +
      "#lsLaunch .ls-search input{flex:1;border:0;outline:0;background:transparent;font:12px var(--xp-sans,sans-serif);color:#2b2b31;-webkit-user-select:text;user-select:text}" +
      "#lsLaunch .ls-grid{display:grid;grid-template-columns:repeat(6,1fr);gap:4px 2px;min-height:60px}" +
      "#lsLaunch .ls-app{display:flex;flex-direction:column;align-items:center;gap:3px;padding:6px 2px;border:0;border-radius:10px;background:transparent;cursor:pointer;font:500 9px/11px var(--xp-sans,sans-serif);color:#2b2b31;min-width:0}" +
      "#lsLaunch .ls-app:hover,#lsLaunch .ls-app:focus{background:rgba(21,166,240,.14);outline:0}" +
      "#lsLaunch .ls-app svg,#lsLaunch .ls-app img{width:30px;height:30px;padding:3px;border-radius:9px;background:#fff;box-shadow:0 1px 4px rgba(40,24,10,.2);image-rendering:pixelated}" +
      "#lsLaunch .ls-app span{max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}" +
      "#lsLaunch .ls-vacio{grid-column:1/-1;padding:14px 4px;text-align:center;color:#6b6b76;font:11px var(--xp-sans,sans-serif)}" +
      "#lsLaunch .ls-sys{margin:8px 0 2px;padding-top:8px;border-top:1px solid rgba(0,0,0,.07);font:600 9px var(--xp-sans,sans-serif);letter-spacing:.06em;text-transform:uppercase;color:#8a8a94}" +
      "#lsApar{width:380px;height:250px;z-index:200}" +
      "#lsApar .ls-body{position:absolute;left:3px;right:3px;top:22px;bottom:3px;display:flex;background:#fff;color:#000;overflow:hidden}" +
      "#lsApar .ls-nav{flex:0 0 92px;display:flex;flex-direction:column;gap:2px;padding:6px;background:#eee}" +
      "#lsApar .ls-nav button{text-align:left;border:0;background:transparent;padding:5px 7px;font:inherit;cursor:pointer;border-radius:0}" +
      "#lsApar .ls-nav button.on{background:#000080;color:#fff}" +
      "#lsApar .ls-pane{flex:1;padding:8px 10px;overflow:auto}" +
      "#lsApar h3{margin:0 0 8px;font-size:12px}" +
      "#lsApar .ls-cards{display:flex;gap:8px}" +
      "#lsApar .ls-card{flex:1;display:flex;flex-direction:column;align-items:center;gap:2px;padding:6px 4px;border:2px solid transparent;background:transparent;cursor:pointer;font:inherit;color:inherit}" +
      "#lsApar .ls-card.on{border-color:#15a6f0}" +
      "#lsApar .ls-card small{opacity:.65;font-size:9px}" +
      "#lsApar .ls-nota{margin:10px 0 0;font-size:10px;opacity:.8}" +
      ".ls-mini{position:relative;width:76px;height:50px;border-radius:4px;overflow:hidden;box-shadow:0 1px 4px rgba(0,0,0,.3)}" +
      ".ls-mini i{position:absolute;display:block}" +
      ".ls-mini-win95{background:#008080}.ls-mini-win95 .w{left:12px;top:8px;width:40px;height:24px;background:#c0c0c0;border-top:5px solid #000080}.ls-mini-win95 .b{left:0;right:0;bottom:0;height:6px;background:#c0c0c0}" +
      ".ls-mini-zorin{background:linear-gradient(#ffb347,#e67300 60%,#6e2a14)}.ls-mini-zorin .w{left:14px;top:8px;width:44px;height:26px;background:#fff;border-radius:5px;box-shadow:0 3px 8px rgba(0,0,0,.3)}.ls-mini-zorin .b{left:0;right:0;bottom:0;height:6px;background:rgba(255,255,255,.9)}" +
      ".ls-mini-xero{background:linear-gradient(135deg,#8a5fb0,#2b1d3a)}.ls-mini-xero .w{left:14px;top:9px;width:44px;height:26px;background:rgba(30,18,46,.6);border-radius:5px;box-shadow:inset 0 0 0 1px rgba(255,255,255,.25)}.ls-mini-xero .b{left:24px;right:24px;bottom:2px;height:5px;border-radius:3px;background:rgba(255,255,255,.35)}.ls-mini-xero .t{left:0;right:0;top:0;height:3px;background:rgba(0,0,0,.35)}" +
      "html.skin-linux #lsApar .ls-body{background:transparent;color:inherit}" +
      "html.skin-zorin #lsApar .ls-nav{background:rgba(0,0,0,.04);border-radius:8px}" +
      "html.skin-xero #lsApar{background:rgba(36,24,52,.9)}html.skin-zorin #lsApar{background:#fff}" +
      "html.skin-xero #lsApar .ls-nav{background:rgba(255,255,255,.06);border-radius:8px}" +
      "html.skin-linux #lsApar .ls-nav button{border-radius:6px}" +
      "html.skin-zorin #lsApar .ls-nav button.on{background:rgba(21,166,240,.18);color:#2b2b31}" +
      "html.skin-xero #lsApar .ls-nav button.on{background:rgba(180,140,255,.35);color:#fff}" +
      "html.skin-linux #lsApar .ls-card{border-radius:10px}" +
      "html.skin-xero #lsApar .ls-card.on{border-color:#b48cff}";
    (doc.head || html).appendChild(st);
  }

  /* ------------------------------------------------------------ cableado */
  function aplicar(s) {
    barraSuperior(s === "xero");
    marcar();
  }
  function arrancar() {
    estilos();
    montarLanzador();
    envolverSet();
    if (!envolverRun()) root.setTimeout(envolverRun, 500);
    aplicar(skin());
    root.addEventListener("xpaceos-skin", function (e) { aplicar((e && e.detail && e.detail.skin) || skin()); });
  }
  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", arrancar); else arrancar();

  root.Win95LinuxSkins = { abrirApariencia: abrirApariencia, cerrarApariencia: cerrarApariencia, neofetch: neofetch, skins: ["win95", "zorin", "xero"] };
})(window);
