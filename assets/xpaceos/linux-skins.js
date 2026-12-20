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
 * Fase 2 (11-dic 23:01): Apariencia con Tema (claro/oscuro + acento), Escritorio (fondo propio o color sólido) y
 *   Fuentes (familia y tamaño), guardado por skin en localStorage «admira-win95-linux-ajustes»; en win95 no se aplica nada.
 *   Xero: la barra superior va en #stage por encima del escritorio, y el escritorio empieza bajo ella con el alto recortado
 *   (envoltorio de Win95Pantalla.altoEscritorio), así ni las ventanas ni los iconos pisan la barra ni el dock.
 * Fase 3 (11-dic 23:35): cuarta skin «nextstep» (NeXTSTEP): tarjeta en Layout, ajustes propios (tema gris clásico u oscuro,
 *   acento de selección, fondo azul grisáceo o gris pizarra, Helvetica) y escritorio a todo el alto (sin barra de tareas: el Dock
 *   vertical y el menú flotante los pinta nextstep-skin.js).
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
  var NOMBRES = { win95: "Win95", zorin: "Zorin", xero: "Xero", nextstep: "NeXTSTEP", omarchy: "Omarchy" };
  function conLanzador(s) { return s === "zorin" || s === "omarchy"; }   // skins cuyo menú Inicio lleva buscador de apps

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
      '<div class="ls-quick" role="group" aria-label="Accesos rápidos AdmiraNeXT">' +
        '<button type="button" class="ls-quick-btn" data-ls-act="protector-cfg" title="Abrir Propiedades de Pantalla · Protector #admiraDirector">⚙ Protector #admiraDirector</button>' +
        '<button type="button" class="ls-quick-btn" data-ls-act="protector-play" title="Lanzar protector de pantalla ahora">▶ Lanzar protector</button>' +
        '<button type="button" class="ls-quick-btn" data-ls-act="toggle-os" title="Cambiar emulador de SO en caliente">⇄ Win95 / Omarchy</button>' +
        '<button type="button" class="ls-quick-btn" data-ls-act="apariencia" title="Elegir emulador de SO y apariencia">◈ Emuladores de SO</button>' +
      '</div>' +
      '<div class="ls-grid" role="list"></div><div class="ls-sys">Sistema</div>';
    m.insertBefore(box, m.firstChild);
    var inp = qs("input", box), grid = qs(".ls-grid", box);
    function cerrarMenuInicio() { var st = qs("#start"), m = qs("#smenu"); if (m && m.classList.contains("open") && st) st.click(); }
    box.addEventListener("click", function (ev) {
      var b = ev.target && ev.target.closest ? ev.target.closest("[data-ls-act]") : null;
      if (!b) return;
      ev.stopPropagation();
      var act = b.getAttribute("data-ls-act");
      cerrarMenuInicio();
      if (act === "protector-cfg") {
        var mi = qs("#mi-disp") || qs("[data-act='disp']");
        if (mi) mi.click();
        else if (typeof root.openDisp === "function") root.openDisp("ssaver");
        root.setTimeout(function () { var t = qs('#dispw .tab[data-disptab="ssaver"]'); if (t) t.click(); }, 40);
      } else if (act === "protector-play") {
        var prevBtn = qs("#dispSsPrev");
        if (prevBtn) prevBtn.click();
        else if (typeof root.startSS === "function") root.startSS("hashtag", true);
      } else if (act === "toggle-os") {
        if (root.XpaceOS && root.XpaceOS.set) root.XpaceOS.set(skin() === "omarchy" ? "win95" : "omarchy");
      } else if (act === "apariencia") {
        abrirApariencia("layout");
      }
    });
    if (!root.__lsAltSpace) {
      root.__lsAltSpace = true;
      doc.addEventListener("keydown", function (ev) {
        if (!conLanzador(skin())) return;
        if (ev.altKey && !ev.ctrlKey && !ev.metaKey && (ev.code === "Space" || ev.key === " ")) {
          ev.preventDefault();
          var st = qs("#start");
          if (st) st.click();
        }
      });
    }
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
        if (!m.classList.contains("open") || !conLanzador(skin())) return;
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
    var el = qs("#lsTop"), desk = qs("#desk"), stage = qs("#stage");
    if (!on) { if (el) el.parentNode.removeChild(el); if (topTimer) { root.clearInterval(topTimer); topTimer = 0; } return; }
    if (!desk || !stage) return;
    if (!el) {
      el = doc.createElement("div"); el.id = "lsTop"; el.setAttribute("aria-hidden", "true");
      el.innerHTML = '<i class="ls-logo" title="Inicio"></i><b>AdmiraNeXT</b><span class="ls-app"></span><span class="ls-sp"></span>' +
        '<span class="ls-ind"><i class="wifi"></i><i class="bat"></i></span><span class="ls-clock"></span>';
      qs(".ls-logo", el).addEventListener("click", function (e) { e.stopPropagation(); var st = qs("#start"); if (st) st.click(); });
      el.addEventListener("dblclick", function (e) { e.stopPropagation(); });
      stage.insertBefore(el, desk);   // en #stage, por encima del escritorio (que en Xero empieza 20 px más abajo)
    }
    pintarTop();
    if (!topTimer) topTimer = root.setInterval(pintarTop, 2000);
  }

  /* ------------------------------------------------------------ 3) Apariencia + ajustes por skin (fase 2) */
  var K_AJ = "admira-win95-linux-ajustes";
  var DEF = {
    zorin: { tema: "claro", acento: "#15a6f0", fondo: "zorin", color: "#2f6f8f", fuente: "sistema", tam: 11 },
    xero: { tema: "oscuro", acento: "#b48cff", fondo: "xero", color: "#2b1d3a", fuente: "sistema", tam: 11 },
    nextstep: { tema: "claro", acento: "#ffffff", fondo: "nextstep", color: "#555566", fuente: "sistema", tam: 11 },
    omarchy: { tema: "oscuro", acento: "#7aa2f7", fondo: "omarchy", color: "#1a1b26", fuente: "sistema", tam: 11 }
  };
  var ACENTOS = ["#15a6f0", "#7aa2f7", "#b48cff", "#e67300", "#22c55e", "#ef4444", "#ec4899", "#14b8a6", "#eab308"];
  var FUENTES = {
    sistema: { n: "La de la skin", f: "" },
    helvetica: { n: "Helvetica (NeXT)", f: 'Helvetica,"Nimbus Sans","Nimbus Sans L","Liberation Sans",Arial,sans-serif' },
    inter: { n: "Inter / Segoe", f: '"Inter","Segoe UI",system-ui,-apple-system,Arial,sans-serif' },
    ubuntu: { n: "Ubuntu / Noto", f: '"Ubuntu","Noto Sans","Cantarell",system-ui,sans-serif' },
    redonda: { n: "Redondeada", f: '"Nunito","Varela Round","Quicksand","Arial Rounded MT Bold",system-ui,sans-serif' },
    serif: { n: "Serif", f: 'Georgia,"Noto Serif","Times New Roman",serif' },
    mono: { n: "Monoespaciada", f: '"JetBrains Mono","DejaVu Sans Mono",Menlo,Consolas,monospace' }
  };
  var TAMS = [10, 11, 12, 13, 14];
  var FONDOS = { zorin: "Montañas al atardecer", xero: "Tubos y esferas 3D", nextstep: "Azul grisáceo NeXT", nextgris: "Gris pizarra NeXT", omarchy: "Noche geométrica", color: "Color sólido" };
  var WALL = { zorin: '#e67300 url("/assets/xpaceos/fondos/zorin.svg?v=20261211-skins") center/cover no-repeat', xero: '#2b1d3a url("/assets/xpaceos/fondos/xero.svg?v=20261211-skins") center/cover no-repeat',
    nextstep: '#46607c', nextgris: '#555566',
    omarchy: '#1a1b26 url("/assets/xpaceos/fondos/omarchy.svg?v=20261215-omarchy") center/cover no-repeat' };
  function hexOk(h) { return /^#[0-9a-f]{6}$/i.test(String(h || "")); }
  function leerTodo() { try { var o = JSON.parse(root.localStorage.getItem(K_AJ) || "{}"); return o && typeof o === "object" ? o : {}; } catch (e) { return {}; } }
  /** Ajustes saneados de una skin Linux (por defecto los de la skin). */
  function ajustes(s) {
    var d = DEF[s]; if (!d) return null;
    var o = leerTodo()[s] || {}, r = {};
    r.tema = o.tema === "claro" || o.tema === "oscuro" ? o.tema : d.tema;
    r.acento = hexOk(o.acento) ? o.acento.toLowerCase() : d.acento;
    r.fondo = FONDOS.hasOwnProperty(o.fondo) ? o.fondo : d.fondo;
    r.color = hexOk(o.color) ? o.color.toLowerCase() : d.color;
    r.fuente = FUENTES.hasOwnProperty(o.fuente) ? o.fuente : d.fuente;
    r.tam = TAMS.indexOf(+o.tam) >= 0 ? +o.tam : d.tam;
    return r;
  }
  function guardar(s, cambios) {
    if (!DEF[s]) return;
    var t = leerTodo(), a = ajustes(s);
    Object.keys(cambios || {}).forEach(function (k) { a[k] = cambios[k]; });
    t[s] = a;
    try { root.localStorage.setItem(K_AJ, JSON.stringify(t)); } catch (e) {}
    aplicarAjustes();
  }
  function rgba(hex, a) { var n = parseInt(hex.slice(1), 16); return "rgba(" + (n >> 16 & 255) + "," + (n >> 8 & 255) + "," + (n & 255) + "," + a + ")"; }
  function claroHex(hex) { var n = parseInt(hex.slice(1), 16); return (0.299 * (n >> 16 & 255) + 0.587 * (n >> 8 & 255) + 0.114 * (n & 255)) > 160; }
  var PROPS = ["--ls-accent", "--ls-accent-a", "--ls-accent-b", "--ls-accent-c", "--ls-accent-fg", "--ls-wall", "--ls-font", "--ls-fs"];
  /** Pone en <html> los ajustes de la skin activa; en win95 (o cualquier otra) los quita todos. */
  function aplicarAjustes() {
    var s = skin(), a = ajustes(s), st = html.style;
    html.classList.remove("ls-oscuro", "ls-claro");
    PROPS.forEach(function (p) { st.removeProperty(p); });
    if (!a) { pintarApariencia(); return; }
    if (a.tema !== DEF[s].tema) html.classList.add(a.tema === "oscuro" ? "ls-oscuro" : "ls-claro");
    if (a.acento !== DEF[s].acento) {
      st.setProperty("--ls-accent", a.acento); st.setProperty("--ls-accent-a", rgba(a.acento, 0.15));
      st.setProperty("--ls-accent-b", rgba(a.acento, 0.3)); st.setProperty("--ls-accent-c", rgba(a.acento, 0.6));
      st.setProperty("--ls-accent-fg", claroHex(a.acento) ? "#1a1424" : "#ffffff");
    }
    if (a.fondo !== DEF[s].fondo || a.fondo === "color") st.setProperty("--ls-wall", a.fondo === "color" ? a.color : WALL[a.fondo]);
    if (FUENTES[a.fuente].f) st.setProperty("--ls-font", FUENTES[a.fuente].f);
    if (a.tam !== 11) st.setProperty("--ls-fs", a.tam + "px");
    pintarApariencia();
  }
  function maxZ() {
    var z = 100; qsa("#desk > .win, #desk > .skin").forEach(function (w) { var v = parseInt(w.style.zIndex || "0", 10) || 0; if (v > z && v < 4900) z = v; });
    return z;
  }
  function miniatura(s) {
    return '<div class="ls-mini ls-mini-' + s + '"><i class="w"></i><i class="b"></i>' + (s === "xero" || s === "nextstep" || s === "omarchy" ? '<i class="t"></i>' : "") + "</div>";
  }
  var AVISO_W95 = '<p class="ls-w95">Estos ajustes son de Zorin, Xero, NeXTSTEP y Omarchy. En Win95 no cambian nada: elige antes una de ellas en Layout.</p>';
  function abrirApariencia(pane) {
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
        ["win95", "zorin", "xero", "nextstep", "omarchy"].map(function (s) {
          return '<button type="button" class="ls-card" data-skin="' + s + '">' + miniatura(s) + "<b>" + NOMBRES[s] + "</b><small>/skin " + (s === "nextstep" ? "next" : s) + "</small></button>";
        }).join("") + '</div><p class="ls-nota">También desde Ejecutar: <b>/skin zorin</b> · <b>/skin xero</b> · <b>/skin next</b> · <b>/skin omarchy</b> · <b>/skin win95</b>. Se recuerda al recargar.</p></section>' +
        '<section class="ls-pane" data-pane="tema" hidden><h3>Tema <small data-ls-skin></small></h3>' + AVISO_W95 +
        '<div class="ls-fila" role="radiogroup" aria-label="Tema"><button type="button" class="ls-opt" data-tema="claro">☀ Claro</button><button type="button" class="ls-opt" data-tema="oscuro">☾ Oscuro</button></div>' +
        '<h4>Color de acento</h4><div class="ls-fila ls-sw">' + ACENTOS.map(function (c) { return '<button type="button" class="ls-swatch" data-acento="' + c + '" style="background:' + c + '" title="' + c + '" aria-label="Acento ' + c + '"></button>'; }).join("") +
        '<label class="ls-color" title="Otro color"><input type="color" data-acento-libre value="#15a6f0"></label></div>' +
        '<p class="ls-nota"><button type="button" class="ls-link" data-reset="tema">Volver al tema de la skin</button></p></section>' +
        '<section class="ls-pane" data-pane="escritorio" hidden><h3>Escritorio <small data-ls-skin></small></h3>' + AVISO_W95 +
        '<div class="ls-fila">' + Object.keys(FONDOS).map(function (f) { return '<button type="button" class="ls-fondo ls-fondo-' + f + '" data-fondo="' + f + '"><i></i><span>' + FONDOS[f] + "</span></button>"; }).join("") + "</div>" +
        '<p class="ls-nota">Color sólido: <input type="color" data-color value="#2f6f8f"> <button type="button" class="ls-link" data-reset="escritorio">Fondo de la skin</button></p></section>' +
        '<section class="ls-pane" data-pane="fuentes" hidden><h3>Fuentes <small data-ls-skin></small></h3>' + AVISO_W95 +
        '<label class="ls-lbl">Familia <select data-fuente>' + Object.keys(FUENTES).map(function (f) { return '<option value="' + f + '">' + FUENTES[f].n + "</option>"; }).join("") + "</select></label>" +
        '<div class="ls-lbl">Tamaño <span class="ls-fila" role="radiogroup" aria-label="Tamaño">' + TAMS.map(function (t) { return '<button type="button" class="ls-opt ls-tam" data-tam="' + t + '">' + t + "</button>"; }).join("") + "</span></div>" +
        '<p class="ls-muestra">El veloz murciélago hindú comía feliz cardillo y kiwi. 0123456789</p>' +
        '<p class="ls-nota"><button type="button" class="ls-link" data-reset="fuentes">Fuente de la skin</button></p></section>' +
        "</div>";
      desk.appendChild(w);
      qs("[data-ls-close]", w).addEventListener("click", function (e) { e.stopPropagation(); cerrarApariencia(); });
      qsa(".ls-nav button", w).forEach(function (b) { b.addEventListener("click", function () { verPane(b.getAttribute("data-pane")); }); });
      qsa(".ls-card", w).forEach(function (b) {
        b.addEventListener("click", function () { if (root.XpaceOS) root.XpaceOS.set(b.getAttribute("data-skin")); pintarApariencia(); });
      });
      function S() { return DEF[skin()] ? skin() : null; }
      qsa("[data-tema]", w).forEach(function (b) { b.addEventListener("click", function () { if (S()) guardar(S(), { tema: b.getAttribute("data-tema") }); }); });
      qsa("[data-acento]", w).forEach(function (b) { b.addEventListener("click", function () { if (S()) guardar(S(), { acento: b.getAttribute("data-acento") }); }); });
      qs("[data-acento-libre]", w).addEventListener("input", function (e) { if (S() && hexOk(e.target.value)) guardar(S(), { acento: e.target.value }); });
      qsa("[data-fondo]", w).forEach(function (b) { b.addEventListener("click", function () { if (S()) guardar(S(), { fondo: b.getAttribute("data-fondo") }); }); });
      qs("[data-color]", w).addEventListener("input", function (e) { if (S() && hexOk(e.target.value)) guardar(S(), { fondo: "color", color: e.target.value }); });
      qs("[data-fuente]", w).addEventListener("change", function (e) { if (S()) guardar(S(), { fuente: e.target.value }); });
      qsa("[data-tam]", w).forEach(function (b) { b.addEventListener("click", function () { if (S()) guardar(S(), { tam: +b.getAttribute("data-tam") }); }); });
      qsa("[data-reset]", w).forEach(function (b) {
        b.addEventListener("click", function () {
          var s = S(); if (!s) return; var d = DEF[s], k = b.getAttribute("data-reset");
          guardar(s, k === "tema" ? { tema: d.tema, acento: d.acento } : k === "escritorio" ? { fondo: d.fondo, color: d.color } : { fuente: d.fuente, tam: d.tam });
        });
      });
      ["keydown", "keyup", "keypress"].forEach(function (ev) { w.addEventListener(ev, function (e) { if (e.key === "Escape" && ev === "keydown") cerrarApariencia(); e.stopPropagation(); }); });
      w.addEventListener("pointerdown", function () { w.style.zIndex = String(maxZ() + 1); qsa("#desk > .win").forEach(function (x) { if (x !== w && !x.classList.contains("cmenu")) x.classList.add("inactive"); }); w.classList.remove("inactive"); });
      arrastrable(qs(".tb", w), w);
    }
    w.style.display = "block";
    w.classList.remove("inactive");
    var dw = desk.clientWidth || 640, dh = desk.clientHeight || 452;
    w.style.left = Math.max(8, Math.round((dw - 470) / 2)) + "px";
    w.style.top = Math.max(10, Math.round((dh - 270) / 2)) + "px";
    w.style.zIndex = String(maxZ() + 1);
    verPane(pane && /^(layout|tema|escritorio|fuentes)$/.test(pane) ? pane : "layout");
    pintarApariencia();
    return w;
  }
  function verPane(p) {
    var w = qs("#lsApar"); if (!w) return;
    qsa(".ls-nav button", w).forEach(function (x) { x.classList.toggle("on", x.getAttribute("data-pane") === p); });
    qsa(".ls-pane", w).forEach(function (x) { x.hidden = x.getAttribute("data-pane") !== p; });
  }
  function cerrarApariencia() { var w = qs("#lsApar"); if (w) w.style.display = "none"; }
  function pintarApariencia() {
    var w = qs("#lsApar"); if (!w) return;
    var s = skin(), a = ajustes(s);
    qsa(".ls-card", w).forEach(function (b) { var on = b.getAttribute("data-skin") === s; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on ? "true" : "false"); });
    w.classList.toggle("ls-sin-ajustes", !a);
    qsa("[data-ls-skin]", w).forEach(function (e) { e.textContent = a ? "· " + NOMBRES[s] : ""; });
    if (!a) return;
    function on(sel, attr, val) { qsa(sel, w).forEach(function (b) { var v = b.getAttribute(attr) === String(val); b.classList.toggle("on", v); b.setAttribute("aria-pressed", v ? "true" : "false"); }); }
    on("[data-tema]", "data-tema", a.tema); on("[data-acento]", "data-acento", a.acento); on("[data-fondo]", "data-fondo", a.fondo); on("[data-tam]", "data-tam", a.tam);
    var al = qs("[data-acento-libre]", w); if (al) al.value = a.acento;
    var co = qs("[data-color]", w); if (co) co.value = a.color;
    var fu = qs("[data-fuente]", w); if (fu) fu.value = a.fuente;
  }
  function marcar() { pintarApariencia(); }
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
  var ANIMABLES = { win95: 1, generico: 1, xpaceos: 1, zorin: 1, xero: 1, nextstep: 1, omarchy: 1 };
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
      "  /_/ /\\ \\_\\    WM: Win95.js (" + (s === "xero" ? "dock + barra superior" : s === "zorin" ? "barra inferior + lanzador" : s === "nextstep" ? "Dock vertical + menú flotante (NeXTSTEP)" : s === "omarchy" ? "mosaico · barra superior" : "clásico") + ")",
      "     /  \\       Shell: Ejecutar (/skin zorin · /skin xero · /skin next · /skin omarchy · /skin win95)",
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
      "#lsLaunch .ls-search{display:flex;align-items:center;gap:6px;height:28px;padding:0 10px;margin:0 0 10px;border-radius:14px;background:var(--ls-ctrl,rgba(0,0,0,.05));box-shadow:inset 0 0 0 1px var(--ls-line,rgba(0,0,0,.06));color:var(--ls-dim,#6b6b76)}" +
      "#lsLaunch .ls-search input{flex:1;border:0;outline:0;background:transparent;font:calc(var(--ls-fs,11px) + 1px) var(--ls-font,sans-serif);color:var(--ls-text,#2b2b31);-webkit-user-select:text;user-select:text}" +
      "#lsLaunch .ls-grid{display:grid;grid-template-columns:repeat(6,1fr);gap:4px 2px;min-height:60px}" +
      "#lsLaunch .ls-app{display:flex;flex-direction:column;align-items:center;gap:3px;padding:6px 2px;border:0;border-radius:10px;background:transparent;cursor:pointer;font:500 calc(var(--ls-fs,11px) - 2px)/1.2 var(--ls-font,sans-serif);color:var(--ls-text,#2b2b31);min-width:0}" +
      "#lsLaunch .ls-app:hover,#lsLaunch .ls-app:focus{background:var(--ls-accent-a,rgba(21,166,240,.14));outline:0}" +
      "#lsLaunch .ls-app svg,#lsLaunch .ls-app img{width:30px;height:30px;padding:3px;border-radius:9px;background:#fff;box-shadow:0 1px 4px rgba(40,24,10,.2);image-rendering:pixelated}" +
      "#lsLaunch .ls-app span{max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}" +
      "#lsLaunch .ls-vacio{grid-column:1/-1;padding:14px 4px;text-align:center;color:var(--ls-dim,#6b6b76);font:var(--ls-fs,11px) var(--ls-font,sans-serif)}" +
      "#lsLaunch .ls-sys{margin:8px 0 2px;padding-top:8px;border-top:1px solid var(--ls-line,rgba(0,0,0,.07));font:600 9px var(--ls-font,sans-serif);letter-spacing:.06em;text-transform:uppercase;color:var(--ls-dim,#8a8a94)}" +
      /* Apariencia: en win95 se ve Win95; en Zorin/Xero toma los tokens */
      "#lsApar{width:470px;height:270px;z-index:200}" +
      "#lsApar .ls-body{position:absolute;left:3px;right:3px;top:22px;bottom:3px;display:flex;background:#fff;color:#000;overflow:hidden}" +
      "#lsApar .ls-nav{flex:0 0 92px;display:flex;flex-direction:column;gap:2px;padding:6px;background:#eee}" +
      "#lsApar .ls-nav button{text-align:left;border:0;background:transparent;padding:5px 7px;font:inherit;color:inherit;cursor:pointer;border-radius:0}" +
      "#lsApar .ls-nav button.on{background:#000080;color:#fff}" +
      "#lsApar .ls-pane{flex:1;padding:8px 10px;overflow:auto}" +
      "#lsApar h3{margin:0 0 8px;font-size:12px}#lsApar h3 small{font-weight:400;opacity:.7}#lsApar h4{margin:10px 0 5px;font-size:11px}" +
      "#lsApar .ls-cards{display:flex;gap:4px}" +
      "#lsApar .ls-cards .ls-mini{width:62px;height:42px}#lsApar .ls-card{flex:1;min-width:0;display:flex;flex-direction:column;align-items:center;gap:2px;padding:6px 4px;border:2px solid transparent;background:transparent;cursor:pointer;font:inherit;color:inherit}" +
      "#lsApar .ls-card.on{border-color:#15a6f0}#lsApar .ls-card small{opacity:.65;font-size:9px}" +
      "#lsApar .ls-nota{margin:10px 0 0;font-size:10px;opacity:.85}" +
      "#lsApar .ls-w95{display:none;margin:0 0 8px;padding:6px 8px;background:#ffffe1;border:1px solid #808080;font-size:10px}" +
      "#lsApar.ls-sin-ajustes .ls-w95{display:block}#lsApar.ls-sin-ajustes .ls-pane:not([data-pane=layout]) .ls-fila,#lsApar.ls-sin-ajustes .ls-pane:not([data-pane=layout]) .ls-lbl{opacity:.4;pointer-events:none}" +
      "#lsApar .ls-fila{display:flex;flex-wrap:wrap;gap:6px;align-items:center}" +
      "#lsApar .ls-opt,#lsApar .ls-link{font:inherit;color:inherit;cursor:pointer;border:1px solid #808080;background:#f4f4f4;padding:4px 10px}" +
      "#lsApar .ls-link{border:0;background:transparent;text-decoration:underline;padding:0}" +
      "#lsApar .ls-opt.on{background:#000080;color:#fff}" +
      "#lsApar .ls-swatch{width:20px;height:20px;border-radius:50%;border:2px solid rgba(0,0,0,.15);cursor:pointer;padding:0}" +
      "#lsApar .ls-swatch.on{box-shadow:0 0 0 2px #fff,0 0 0 4px currentColor}" +
      "#lsApar input[type=color]{width:26px;height:22px;padding:0;border:0;background:transparent;cursor:pointer}" +
      "#lsApar .ls-fondo{display:flex;flex-direction:column;align-items:center;gap:3px;font:inherit;font-size:10px;color:inherit;background:transparent;border:2px solid transparent;cursor:pointer;padding:3px;border-radius:8px}" +
      "#lsApar .ls-fondo i{display:block;width:58px;height:38px;border-radius:5px;box-shadow:0 1px 4px rgba(0,0,0,.3)}" +
      "#lsApar .ls-fondo-zorin i{background:" + WALL.zorin + "}#lsApar .ls-fondo-xero i{background:" + WALL.xero + "}#lsApar .ls-fondo-nextstep i{background:" + WALL.nextstep + "}#lsApar .ls-fondo-nextgris i{background:" + WALL.nextgris + "}#lsApar .ls-fondo-omarchy i{background:" + WALL.omarchy + "}#lsApar .ls-fondo-color i{background:linear-gradient(135deg,#2f6f8f,#123)}" +
      "#lsApar .ls-fondo.on{border-color:var(--ls-accent,#15a6f0)}" +
      "#lsApar .ls-lbl{display:flex;align-items:center;gap:8px;margin:0 0 10px}" +
      "#lsApar .ls-muestra{margin:6px 0 0;padding:8px;border-radius:8px;background:rgba(127,127,127,.1)}" +
      ".ls-mini{position:relative;width:70px;height:46px;border-radius:4px;overflow:hidden;box-shadow:0 1px 4px rgba(0,0,0,.3)}" +
      ".ls-mini i{position:absolute;display:block}" +
      ".ls-mini-win95{background:#008080}.ls-mini-win95 .w{left:12px;top:8px;width:40px;height:24px;background:#c0c0c0;border-top:5px solid #000080}.ls-mini-win95 .b{left:0;right:0;bottom:0;height:6px;background:#c0c0c0}" +
      ".ls-mini-zorin{background:linear-gradient(#ffb347,#e67300 60%,#6e2a14)}.ls-mini-zorin .w{left:14px;top:8px;width:44px;height:26px;background:#fff;border-radius:5px;box-shadow:0 3px 8px rgba(0,0,0,.3)}.ls-mini-zorin .b{left:0;right:0;bottom:0;height:6px;background:rgba(255,255,255,.9)}" +
      ".ls-mini-nextstep{background:#46607c}.ls-mini-nextstep .w{left:16px;top:10px;width:40px;height:26px;background:#aaa;border-top:4px solid #000;box-shadow:0 0 0 1px #000}.ls-mini-nextstep .b{right:1px;top:1px;width:9px;bottom:1px;background:repeating-linear-gradient(#aaa 0 8px,#555 8px 9px);box-shadow:0 0 0 1px #000}.ls-mini-nextstep .t{left:2px;top:2px;width:11px;height:20px;background:linear-gradient(#000 0 4px,#aaa 4px);box-shadow:0 0 0 1px #000}" +
      ".ls-mini-omarchy{background:linear-gradient(#24283b,#414868)}.ls-mini-omarchy .w{left:4px;top:8px;width:32px;height:34px;background:#1a1b26;box-shadow:0 0 0 1.5px #7aa2f7}.ls-mini-omarchy .b{left:40px;top:8px;width:26px;height:34px;background:#1a1b26;box-shadow:0 0 0 1.5px #414868}.ls-mini-omarchy .t{left:0;right:0;top:0;height:4px;background:#16161e}" +
      ".ls-mini-xero{background:linear-gradient(135deg,#8a5fb0,#2b1d3a)}.ls-mini-xero .w{left:14px;top:9px;width:44px;height:26px;background:rgba(30,18,46,.6);border-radius:5px;box-shadow:inset 0 0 0 1px rgba(255,255,255,.25)}.ls-mini-xero .b{left:24px;right:24px;bottom:2px;height:5px;border-radius:3px;background:rgba(255,255,255,.35)}.ls-mini-xero .t{left:0;right:0;top:0;height:3px;background:rgba(0,0,0,.35)}" +
      "html.skin-linux #lsApar{background:var(--ls-win)}" +
      "html.skin-zorin #lsApar{background:#fff}html.skin-zorin.ls-oscuro #lsApar{background:#2a2b30}" +
      "html.skin-linux #lsApar .ls-body{top:21px;background:transparent;color:var(--ls-text)}" +
      "html.skin-linux #lsApar .ls-nav{background:var(--ls-surface2);border-radius:8px;margin:4px}" +
      "html.skin-linux #lsApar .ls-nav button{border-radius:6px}" +
      "html.skin-linux #lsApar .ls-nav button.on,html.skin-linux #lsApar .ls-opt.on{background:var(--ls-accent-b);color:var(--ls-text)}" +
      "html.skin-linux #lsApar .ls-opt{border:0;border-radius:8px;background:var(--ls-raise);box-shadow:inset 0 0 0 1px var(--ls-line2)}" +
      "html.skin-linux #lsApar .ls-card{border-radius:10px}html.skin-linux #lsApar .ls-card.on{border-color:var(--ls-accent)}" +
      "html.skin-linux #lsApar .ls-swatch.on{box-shadow:0 0 0 2px var(--ls-win),0 0 0 4px var(--ls-text)}" +
      "html.skin-linux #lsApar .ls-muestra{background:var(--ls-surface2)}";
    (doc.head || html).appendChild(st);
  }

  /* ------------------------------------------------------------ cableado */
  /* Xero: el escritorio empieza bajo la barra superior (20 px) y termina sobre el dock flotante (8 px más alto que la barra
     Win95). Win95Pantalla es un namespace de módulo (congelado): se sustituye en window por una copia con altoEscritorio envuelto. */
  var RESERVA_XERO = 28, BARRA_OMARCHY = 22;
  function envolverPantalla() {
    var L = root.Win95Pantalla;
    if (!L || L.__lsWrap || typeof L.altoEscritorio !== "function") return !!(L && L.__lsWrap);
    var o = {}, orig = L.altoEscritorio;
    Object.keys(L).forEach(function (k) { o[k] = L[k]; });
    o.__lsWrap = true;
    o.altoEscritorio = function () {
      var m = orig.apply(L, arguments);
      var sk = skin();
      if (!m || (sk !== "xero" && sk !== "nextstep" && sk !== "omarchy")) return m;
      var r = {}; Object.keys(m).forEach(function (k) { r[k] = m[k]; });
      if (sk === "nextstep") {   // sin barra de tareas: el escritorio llega abajo (el Dock va a la derecha, por encima)
        var a0 = arguments[0] || {}, mas = a0.autohide || a0.extended ? 0 : 28;
        r.deskH = m.deskH + mas; r.topMax = m.topMax + mas;
        return r;
      }
      if (sk === "omarchy") {   // sin barra de tareas abajo: la barra (22 px) va arriba y el escritorio llega hasta el final
        var ganado = (m.taskbarH || 0) - BARRA_OMARCHY;
        r.deskH = Math.max(0, m.deskH + ganado); r.topMax = Math.max(0, m.topMax + ganado);
        return r;
      }
      r.deskH = Math.max(0, m.deskH - RESERVA_XERO); r.topMax = Math.max(0, m.topMax - RESERVA_XERO);
      return r;
    };
    root.Win95Pantalla = o;
    return true;
  }
  /* Omarchy Waybar: chips rápidos en #tray (Protector #admiraDirector y cambio en caliente Omarchy ⇄ Win95). */
  function waybarOmarchy(on) {
    var cur = qs("#omWaybarActions");
    if (!on) { if (cur) cur.remove(); return; }
    var tray = qs("#tray");
    if (!tray || cur) return;
    var box = doc.createElement("span");
    box.id = "omWaybarActions";
    box.innerHTML =
      '<button type="button" id="omProtectorBtn" class="om-wb-btn om-wb-play" title="Lanzar protector #admiraDirector">▶ #admiraDirector</button>' +
      '<button type="button" id="omOsSwitch" class="om-wb-btn" title="Cambiar emulador de SO en caliente (Omarchy ⇄ Win95)">Omarchy ⇄ Win95</button>';
    tray.insertBefore(box, tray.firstChild);
    var playBtn = qs("#omProtectorBtn", box), swBtn = qs("#omOsSwitch", box);
    if (playBtn) playBtn.addEventListener("click", function (ev) {
      ev.stopPropagation();
      var prevBtn = qs("#dispSsPrev");
      if (prevBtn) prevBtn.click();
      else if (typeof root.startSS === "function") root.startSS("hashtag", true);
    });
    if (swBtn) swBtn.addEventListener("click", function (ev) {
      ev.stopPropagation();
      if (root.XpaceOS && root.XpaceOS.set) root.XpaceOS.set(skin() === "omarchy" ? "win95" : "omarchy");
    });
  }
  /* Omarchy: el reloj del centro de la barra lleva delante el día de la semana (atributo en #clock; el texto no se toca). */
  var omTimer = 0;
  function relojOmarchy(on) {
    var c = qs("#clock");
    if (!on) { if (omTimer) { root.clearInterval(omTimer); omTimer = 0; } if (c) c.removeAttribute("data-om-dia"); return; }
    function pintar() {
      var el = qs("#clock"); if (!el) return;
      el.setAttribute("data-om-dia", ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"][new Date().getDay()]);
    }
    pintar();
    if (!omTimer) omTimer = root.setInterval(pintar, 60000);
  }
  var ultimaXero = null;
  function reencajar() { try { if (typeof root.fit === "function") root.fit(); else root.dispatchEvent(new Event("resize")); } catch (e) {} }
  function aplicar(s) {
    barraSuperior(s === "xero");
    aplicarAjustes();
    relojOmarchy(s === "omarchy");
    waybarOmarchy(s === "omarchy");
    var x = s === "xero" ? "xero" : s === "nextstep" ? "nextstep" : s === "omarchy" ? "omarchy" : "";   // las tres cambian el alto del escritorio
    if (envolverPantalla() && x !== ultimaXero) { ultimaXero = x; reencajar(); }
  }
  function arrancar() {
    estilos();
    montarLanzador();
    envolverSet();
    if (!envolverRun()) root.setTimeout(envolverRun, 500);
    if (!envolverPantalla()) root.setTimeout(function () { if (envolverPantalla()) { ultimaXero = null; aplicar(skin()); } }, 600);
    aplicar(skin());
    root.addEventListener("xpaceos-skin", function (e) { aplicar((e && e.detail && e.detail.skin) || skin()); });
  }
  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", arrancar); else arrancar();

  root.Win95LinuxSkins = { abrirApariencia: abrirApariencia, cerrarApariencia: cerrarApariencia, neofetch: neofetch, skins: ["win95", "zorin", "xero", "nextstep", "omarchy"],
    ajustes: ajustes, guardar: guardar, aplicarAjustes: aplicarAjustes, CLAVE: K_AJ };
})(window);
