/* Win95 Xperience · skin NeXTSTEP (Carlos, 11-dic-2026 23:35: «haz lo mismo con NeXTStep look and feel, iconos, todo»).
 *
 * El núcleo (clases, CSS, persistencia, «/skin next» · «/skin nextstep» · «/next») está en xpaceos-skins.js; el aspecto, en
 * nextstep.css (+ linux-apps.css para el interior de las apps); Apariencia y el alto del escritorio, en linux-skins.js.
 * Aquí, solo con la skin activa, el DOM propio (se quita entero al salir, así /skin win95 queda intacto):
 *   1) Dock vertical a la derecha: #taskbar hecho columna; arriba la baldosa del logo (un cubo propio, abre el menú Inicio),
 *      las apps fijas (Visor, Netscape, Correo, Media Player, ICQGram, Napster, Terminal) con los «...» de NeXTSTEP
 *      debajo del icono mientras la app NO está abierta (como en NeXTSTEP y NEXTSPACE), la baldosa del reloj y el reciclador abajo.
 *   2) Menú vertical flotante arriba a la izquierda: nombre de la app activa en barra negra, entradas grises y submenús con
 *      flecha que se arrancan arrastrando su título (quedan sueltos con su botón de cerrar). Los menús de la ventana activa
 *      (Archivo, Edición…) salen también aquí y abren los suyos.
 *   3) Miniventanas: al miniaturizar, la ventana pasa a una baldosa con su título abajo a la izquierda; un clic la devuelve.
 *   4) Iconos SVG propios en estilo NeXT (perspectiva, gris metálico con acentos) para el escritorio, el Dock y las carpetas.
 *      Originales: nada copiado de NeXT, Apple ni GNUstep.
 *   5) File Viewer: Mi PC y las carpetas llevan la vista de ruta de NeXT (iconos de cada nivel unidos por ▷) sobre la lista.
 * Todo por DOM y eventos (el script principal de index.html no expone nada global). ES5. Se desactiva con ?nxs=0.
 */
(function (root) {
  "use strict";
  var doc = root.document;
  if (!doc || root.Win95NeXTSTEP) return;
  try { if (new URL(root.location.href).searchParams.get("nxs") === "0") return; } catch (e) {}
  function qs(s, r) { return (r || doc).querySelector(s); }
  function qsa(s, r) { return Array.prototype.slice.call((r || doc).querySelectorAll(s)); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function skin() { try { return (root.XpaceOS && root.XpaceOS.current()) || "win95"; } catch (e) { return "win95"; } }
  function activa() { return skin() === "nextstep"; }
  function visible(el) { return !!(el && el.style.display !== "none" && !el.hidden && el.offsetParent !== null); }
  function txt(el) { return el ? el.textContent.replace(/\s+/g, " ").trim() : ""; }

  /* ------------------------------------------------------------ 4) iconos propios (viewBox 64) */
  var DEFS = '<svg id="nxDefs" width="0" height="0" style="position:absolute;width:0;height:0;overflow:hidden" aria-hidden="true"><defs>' +
    '<linearGradient id="nxM" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f4f4f4"/><stop offset=".55" stop-color="#c4c4c4"/><stop offset="1" stop-color="#8c8c8c"/></linearGradient>' +
    '<linearGradient id="nxMd" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#9c9c9c"/><stop offset="1" stop-color="#4e4e4e"/></linearGradient>' +
    '<linearGradient id="nxS" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#9a98d8"/><stop offset=".5" stop-color="#4a4880"/><stop offset="1" stop-color="#1c1b38"/></linearGradient>' +
    '<linearGradient id="nxL" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c9a173"/><stop offset="1" stop-color="#7a5532"/></linearGradient>' +
    '<linearGradient id="nxLd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8e663f"/><stop offset="1" stop-color="#4f341c"/></linearGradient>' +
    '<linearGradient id="nxP" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#cfcfcf"/></linearGradient>' +
    '<radialGradient id="nxG" cx=".35" cy=".3" r=".75"><stop offset="0" stop-color="#bfe3ff"/><stop offset=".45" stop-color="#2f7fd0"/><stop offset="1" stop-color="#0a2550"/></radialGradient>' +
    '<linearGradient id="nxV" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7fe08a"/><stop offset="1" stop-color="#1f7a33"/></linearGradient>' +
    '<linearGradient id="nxK" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5a5a5a"/><stop offset="1" stop-color="#0c0c0c"/></linearGradient>' +
    '<linearGradient id="nxO" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe7a0"/><stop offset="1" stop-color="#b07d10"/></linearGradient>' +
    '<radialGradient id="nxC" cx=".4" cy=".35" r=".7"><stop offset="0" stop-color="#9a9a9a"/><stop offset=".6" stop-color="#3a3a3a"/><stop offset="1" stop-color="#111"/></radialGradient>' +
    '</defs></svg>';
  var K = ' stroke="#222" stroke-width="1" stroke-linejoin="round"';
  function monitor(pantalla) {
    return '<path d="M9 9L45 6l9 4v29l-9 3L9 43z" fill="url(#nxMd)"' + K + '/>' +
      '<path d="M9 9L45 6v36L9 43z" fill="url(#nxM)"' + K + '/>' +
      '<path d="M13 13l28-2.4v26.8L13 39z" fill="url(#nxS)" stroke="#111"/>' + (pantalla || '<path d="M15 15l11-1-9 9z" fill="#fff" opacity=".28"/>') +
      '<rect x="36" y="39.6" width="4" height="1.4" fill="#3c3" transform="rotate(-4 38 40)"/>' +
      '<path d="M23 43l12-.6 1 4-14 .7z" fill="#7a7a7a"' + K + '/>' +
      '<path d="M6 51l42-4 10 4-42 5.2z" fill="url(#nxM)"' + K + '/>' +
      '<path d="M12 51.6l34-3.2M14 53.4l34-3.3" stroke="#777" stroke-width=".8"/>';
  }
  var IC = {
    computer: function () { return monitor(); },
    ssaver: function () { return monitor('<g fill="#fff"><circle cx="20" cy="19" r=".9"/><circle cx="33" cy="16" r="1.2"/><circle cx="27" cy="27" r=".8"/><circle cx="37" cy="30" r=".9"/><circle cx="18" cy="33" r="1.1"/><path d="M29 20l1 2.2 2.3.2-1.8 1.4.6 2.3-2.1-1.3-2 1.3.6-2.3-1.8-1.4 2.3-.2z"/></g>'); },
    terminal: function () { return monitor('<path d="M13 13l28-2.4v26.8L13 39z" fill="#0b0b0b"/><path d="M16 20l4 3-4 3" fill="none" stroke="#5cff86" stroke-width="1.6"/><path d="M22 28.5l7-.5" stroke="#5cff86" stroke-width="1.6"/>'); },
    drive: function () {
      return '<path d="M6 30l30-7 22 7-30 8z" fill="url(#nxM)"' + K + '/><path d="M6 30l22 8v10L6 40z" fill="url(#nxMd)"' + K + '/>' +
        '<path d="M28 38l30-8v10l-30 8z" fill="#8a8a8a"' + K + '/><path d="M33 41l18-4.6" stroke="#333" stroke-width="1.4"/><circle cx="54" cy="35.5" r="1.4" fill="#3c3"/>';
    },
    floppy: function () {
      return '<path d="M12 10l36-3 5 44-36 4z" fill="url(#nxK)"' + K + '/><path d="M22 9.2l17-1.4 1.4 13-17 1.4z" fill="url(#nxM)" stroke="#333"/><rect x="32" y="10" width="4" height="9" fill="#555" transform="rotate(-5 34 14)"/>' +
        '<path d="M20 32l26-2.2 1.4 17-26 2.2z" fill="#f3f3f3" stroke="#333"/><path d="M23 37l20-1.7M23.4 41l20-1.7" stroke="#999"/>';
    },
    printer: function () {
      return '<path d="M18 8l24-2 3 18-24 2z" fill="url(#nxP)"' + K + '/><path d="M22 12l16-1.4M22.4 16l16-1.4" stroke="#999"/>' +
        '<path d="M6 26l42-4 10 6v16L16 50 6 44z" fill="url(#nxMd)"' + K + '/><path d="M6 26l42-4 10 6-42 5z" fill="url(#nxM)"' + K + '/>' +
        '<path d="M18 44l30-4 1 5-30 4z" fill="#f2f2f2" stroke="#333"/><circle cx="52" cy="38" r="1.4" fill="#3c3"/>';
    },
    control: function () {
      return '<path d="M8 14l40-4 8 5v34L16 54 8 49z" fill="url(#nxMd)"' + K + '/><path d="M8 14l40-4v35L8 49z" fill="url(#nxM)"' + K + '/>' +
        '<g stroke="#333" stroke-width="2"><path d="M16 18v26M26 17v26M36 16v26"/></g>' +
        '<g' + K + '><rect x="12.5" y="24" width="7" height="5" fill="#d33"/><rect x="22.5" y="32" width="7" height="5" fill="#ddd"/><rect x="32.5" y="20" width="7" height="5" fill="#3a7bd5"/></g>';
    },
    folder: function () {
      return '<path d="M8 20l20-5 4 3 22-4 2 34-46 6z" fill="url(#nxLd)"' + K + '/>' +
        '<path d="M6 26l46-7 4 33-46 6z" fill="url(#nxL)"' + K + '/>' +
        '<path d="M9 30l42-6.3" stroke="#f0d6ae" stroke-width=".9" stroke-dasharray="2 1.6"/>' +
        '<path d="M30 30.6l5-.7.8 6-5 .7z" fill="url(#nxO)" stroke="#5a3d1e" stroke-width=".8"/>';
    },
    readme: function () {
      return IC.txt() + '<path d="M28 52l24-28 4 3-24 28z" fill="url(#nxK)" stroke="#000"/><path d="M28 52l4 3-6 3z" fill="url(#nxO)" stroke="#5a3d1e" stroke-width=".7"/><path d="M50 26l4 3" stroke="url(#nxO)" stroke-width="2"/>';
    },
    txt: function () {
      return '<path d="M14 7l26-2.5 10 9.5-1 45-33 3z" fill="url(#nxP)"' + K + '/><path d="M40 4.5l.8 10 9.2-.5z" fill="#bdbdbd"' + K + '/>' +
        '<g stroke="#8a8a8a" stroke-width="1.1"><path d="M19 20l22-1.8M19.2 26l26-2.2M19.4 32l26-2.2M19.6 38l26-2.2M19.8 44l18-1.5"/></g>';
    },
    trash: function () {
      return '<path d="M14 18h36l-5 40H19z" fill="url(#nxM)"' + K + '/>' +
        '<path d="M22 22l2 32M32 22v32M42 22l-2 32" stroke="#8a8a8a" stroke-width="1.2"/>' +
        '<ellipse cx="32" cy="18" rx="18" ry="5" fill="url(#nxMd)"' + K + '/><ellipse cx="32" cy="18" rx="14" ry="3.2" fill="#2a2a2a"/>' +
        '<g fill="none" stroke="url(#nxV)" stroke-width="3" stroke-linecap="round"><path d="M27 32l5-8 5 8"/><path d="M38 37l-5 6h-8"/><path d="M24 40l-3-5"/></g>' +
        '<g fill="#1f7a33"><path d="M35 30l4 4-5 1z"/><path d="M27 45l-4-3 4-2.5z"/><path d="M19 37l1-5 4 2.4z"/></g>';
    },
    inbox: function () {
      return '<path d="M6 40l40-6 12 6-40 7z" fill="url(#nxMd)"' + K + '/><path d="M6 40l12 7v6L6 46z" fill="#6a6a6a"' + K + '/><path d="M18 47l40-7v6l-40 7z" fill="url(#nxM)"' + K + '/>' +
        '<path d="M10 16l38-6 4 26-38 6z" fill="url(#nxP)"' + K + '/><path d="M10 16l21 14 17-20" fill="none" stroke="#888" stroke-width="1.2"/>' +
        '<path d="M40 14l6-1 1 6-6 1z" fill="#d23" stroke="#600" stroke-width=".7"/>';
    },
    media: function () {
      return '<circle cx="24" cy="24" r="16" fill="url(#nxM)"' + K + '/><circle cx="24" cy="24" r="3" fill="#333"/>' +
        '<g fill="#555"><circle cx="24" cy="14" r="4"/><circle cx="33" cy="21" r="4"/><circle cx="30" cy="32" r="4"/><circle cx="18" cy="32" r="4"/><circle cx="15" cy="21" r="4"/></g>' +
        '<path d="M30 38l24-6 4 14-24 7z" fill="url(#nxK)" stroke="#000"/><g fill="#ddd"><rect x="33" y="40" width="2" height="2"/><rect x="38" y="38.7" width="2" height="2"/><rect x="43" y="37.4" width="2" height="2"/><rect x="48" y="36.1" width="2" height="2"/><rect x="36" y="48" width="2" height="2"/><rect x="41" y="46.7" width="2" height="2"/><rect x="46" y="45.4" width="2" height="2"/><rect x="51" y="44.1" width="2" height="2"/></g>' +
        '<path d="M44 40.6l4.2 2.4-4.2 2.2z" fill="#ffd34d"/>';
    },
    director: function () {
      return '<path d="M8 28l44-6 4 30-44 6z" fill="url(#nxK)"' + K + '/>' +
        '<path d="M7 20l44-12 2 8-44 12z" fill="#eee"' + K + '/><g fill="#111"><path d="M13 18.4l6-1.6-3 9-6 1.6z"/><path d="M25 15.2l6-1.6-3 9-6 1.6z"/><path d="M37 12l6-1.6-3 9-6 1.6z"/></g>' +
        '<g stroke="#ddd" stroke-width="1.2"><path d="M14 36l34-4.6M15 44l34-4.6"/></g><circle cx="10" cy="26" r="1.6" fill="url(#nxO)"/>';
    },
    napster: function () {
      return '<path d="M12 36a20 20 0 0 1 40 0" fill="none" stroke="url(#nxMd)" stroke-width="5"/><path d="M12 36a20 20 0 0 1 40 0" fill="none" stroke="#eee" stroke-width="1.2"/>' +
        '<rect x="6" y="34" width="12" height="20" rx="5" fill="url(#nxK)" stroke="#000" class="nx-round"/><rect x="46" y="34" width="12" height="20" rx="5" fill="url(#nxK)" stroke="#000"/>' +
        '<rect x="9" y="38" width="4" height="12" fill="#666"/><rect x="49" y="38" width="4" height="12" fill="#666"/>';
    },
    amp: function () {
      return '<path d="M14 8l30-2 8 4v46l-8 2-30-2z" fill="url(#nxMd)"' + K + '/><path d="M14 8l30-2v52l-30-2z" fill="url(#nxM)"' + K + '/>' +
        '<circle cx="29" cy="20" r="7" fill="url(#nxC)" stroke="#111"/><circle cx="29" cy="20" r="2" fill="#777"/>' +
        '<circle cx="29" cy="41" r="11" fill="url(#nxC)" stroke="#111"/><circle cx="29" cy="41" r="3.2" fill="#777"/><path d="M47 14l-4 9h3l-3 8" fill="none" stroke="url(#nxO)" stroke-width="1.6"/>';
    },
    browser: function () {
      return '<circle cx="32" cy="32" r="21" fill="url(#nxG)" stroke="#06183a"/>' +
        '<g fill="none" stroke="#cfe8ff" stroke-width=".9" opacity=".75"><ellipse cx="32" cy="32" rx="9" ry="21"/><path d="M11 32h42M14 21h36M14 43h36M32 11v42"/></g>' +
        '<ellipse cx="32" cy="34" rx="30" ry="8" fill="none" stroke="url(#nxM)" stroke-width="3" transform="rotate(-18 32 34)"/>' +
        '<path d="M51 12l1.6 3.6 3.9.4-2.9 2.6.8 3.8-3.4-2-3.4 2 .8-3.8-2.9-2.6 3.9-.4z" fill="url(#nxO)" stroke="#6b4a00" stroke-width=".6"/>';
    },
    chat: function () {
      return '<path d="M8 12l30-4 4 22-14 2-8 8 1-7-9 1z" fill="url(#nxM)"' + K + '/>' +
        '<path d="M22 26l32-4 4 22-9 1 2 9-10-8-15 2z" fill="url(#nxP)"' + K + '/><g fill="#444"><circle cx="32" cy="36" r="2"/><circle cx="40" cy="35" r="2"/><circle cx="48" cy="34" r="2"/></g>';
    },
    cube: function () {
      return '<path d="M32 5l26 12-26 12L6 17z" fill="#3c3c3c" stroke="#777" stroke-width=".8"/>' +
        '<path d="M6 17l26 12v30L6 46z" fill="#1b1b1b" stroke="#777" stroke-width=".8"/>' +
        '<path d="M32 29l26-12v29L32 59z" fill="#0b0b0b" stroke="#777" stroke-width=".8"/>' +
        '<path d="M12 44l7-21 7 24" fill="none" stroke="#38c8ff" stroke-width="2.4" stroke-linejoin="round"/><path d="M15 37l8 3.6" stroke="#ff4fb0" stroke-width="2"/>' +
        '<path d="M37 34l16-7.4M37 40.5l16-7.4M37 47l16-7.4" stroke-width="2.2"/><path d="M37 34l16-7.4" stroke="#ffd23a" stroke-width="2.2"/><path d="M37 40.5l16-7.4" stroke="#7ee35b" stroke-width="2.2"/><path d="M37 47l16-7.4" stroke="#ff6a3d" stroke-width="2.2"/>' +
        '<path d="M32 9l16 7.4" stroke="#fff" stroke-width="1" opacity=".5"/>';
    },
    app: function () {
      return '<path d="M32 6l24 14v24L32 58 8 44V20z" fill="url(#nxMd)"' + K + '/><path d="M32 6l24 14-24 14L8 20z" fill="url(#nxM)"' + K + '/><path d="M32 34v24" stroke="#222"/><circle cx="32" cy="20" r="5" fill="url(#nxG)" stroke="#06183a"/>';
    }
  };
  function svg(n) { return '<svg class="nx-ico" viewBox="0 0 64 64" aria-hidden="true" focusable="false">' + (IC[n] || IC.app)() + "</svg>"; }
  var POR_HREF = [[/mypc/, "computer"], [/folder/, "folder"], [/readme/, "readme"], [/(^|\/)txt|txt\.png/, "txt"], [/trash/, "trash"], [/inbox|mail/, "inbox"],
    [/director/, "director"], [/media/, "media"], [/ssaver/, "ssaver"], [/napster/, "napster"], [/(^|\/)amp/, "amp"], [/netscape|browser/, "browser"],
    [/drive/, "drive"], [/printer/, "printer"], [/floppy/, "floppy"], [/control/, "control"]];
  function iconoDe(g) {
    var im = qs("image", g), h = im ? (im.getAttribute("href") || im.getAttribute("xlink:href") || "") : "";
    if (!h) return null;
    for (var i = 0; i < POR_HREF.length; i++) if (POR_HREF[i][0].test(h)) return POR_HREF[i][1];
    return null;
  }
  var cambiados = [];   // {nuevo, viejo}: para devolver los iconos originales al salir
  function nodo(html) { var t = doc.createElement("div"); t.innerHTML = html; return t.firstChild; }
  function cambiarIconos() {
    cambiados = cambiados.filter(function (o) { return o.nuevo.parentNode; });
    qsa("#desk > .icon > svg:not(.nx-ico), #desk .foldbody .icon > svg:not(.nx-ico)").forEach(function (g) {
      var n = iconoDe(g); if (!n) return;
      var nu = nodo(svg(n)); g.parentNode.replaceChild(nu, g); cambiados.push({ nuevo: nu, viejo: g });
    });
  }
  function restaurarIconos() {
    cambiados.forEach(function (o) { if (o.nuevo.parentNode) o.nuevo.parentNode.replaceChild(o.viejo, o.nuevo); });
    cambiados = [];
  }
  /* columnas del escritorio: las de la izquierda se apartan del menú vertical; la de la derecha, del Dock */
  function columnas(on) {
    qsa("#desk > .icon").forEach(function (ic) {
      var x = parseInt(ic.style.left || "0", 10) || 0;
      ic.classList.toggle("nx-izq", !!on && x < 300);
      ic.classList.toggle("nx-der", !!on && x >= 480);
    });
  }

  /* ------------------------------------------------------------ acciones comunes */
  function abrirIcono(nombre) {
    var ic = qsa("#desk > .icon").filter(function (i) { return txt(qs("span", i)) === nombre; })[0];
    if (!ic) return false;
    try { ic.dispatchEvent(new root.MouseEvent("dblclick", { bubbles: true, cancelable: true, view: root })); } catch (e) { return false; }
    return true;
  }
  function cerrarInicio() { var st = qs("#start"), m = qs("#smenu"); if (m && m.classList.contains("open") && st) st.click(); }
  function abrirEjecutar(texto, enviar) {
    var st = qs("#start"), m = qs("#smenu"), run = qs("#mi-run");
    if (m && !m.classList.contains("open") && st) st.click();
    if (run) run.click();
    cerrarInicio();
    if (texto) root.setTimeout(function () {
      var i = qs("#rundlg .run-input"); if (!i) return;
      i.value = texto;
      if (enviar) { var ok = qs("#rundlg [data-ok]"); if (ok) ok.click(); } else { try { i.focus(); i.select(); } catch (e) {} }
    }, 90);
  }
  function clic(sel) { var e = qs(sel); if (e) e.click(); return !!e; }
  function apariencia() { var L = root.Win95LinuxSkins; if (L && L.abrirApariencia) L.abrirApariencia(); }
  function tareas() { return qsa("#tasks .task"); }
  function etiqueta(b) { return txt(b.lastChild || b); }
  function ventanaActiva() {
    var best = null, bz = -1;
    qsa("#desk > .win").forEach(function (w) {
      if (w.classList.contains("cmenu") || w.classList.contains("inactive") || !visible(w)) return;
      var z = parseInt(w.style.zIndex || "0", 10) || 0;
      if (z >= bz) { bz = z; best = w; }
    });
    return best;
  }

  /* ------------------------------------------------------------ 1) Dock */
  var APPS = [
    { id: "visor", n: "Visor de archivos (Mi PC)", ic: "computer", abrir: function () { abrirIcono("Mi PC"); }, re: /^Mi PC$/, sel: "#desk > .foldwin" },
    { id: "web", n: "Netscape Navigator", ic: "browser", abrir: function () { abrirIcono("Netscape Navigator"); }, re: /Netscape|Navigator/, sel: "#brw" },
    { id: "correo", n: "Correo (Bandeja de entrada)", ic: "inbox", abrir: function () { abrirIcono("Bandeja de entrada"); }, re: /^Bandeja/, sel: "#mail" },
    { id: "media", n: "Admira Media Player", ic: "media", abrir: function () { abrirIcono("Admira Media Player"); }, re: /Media Player/, sel: "#mpw" },
    { id: "chat", n: "ICQGram", ic: "chat", abrir: function () { clic("#trayIcq"); }, re: /ICQ/ },
    { id: "nap", n: "Napster", ic: "napster", abrir: function () { abrirIcono("Napster"); }, re: /Napster/, sel: "#nap" },
    { id: "term", n: "Terminal (Ejecutar)", ic: "terminal", abrir: function () { abrirEjecutar(); }, sel: "#rundlg" }
  ];
  function tareaDe(app) { return app.re ? tareas().filter(function (b) { return app.re.test(etiqueta(b)); })[0] : null; }
  function abierta(app) {
    if (tareaDe(app)) return true;
    return !!(app.sel && qsa(app.sel).some(visible));
  }
  function lanzar(app) {
    var t = tareaDe(app);
    if (t) { if (!t.classList.contains("on")) t.click(); return; }   // miniaturizada o detrás: al frente
    app.abrir();
  }
  function montarDock() {
    var tb = qs("#taskbar"), st = qs("#start"), tray = qs("#tray");
    if (!tb || !st || qs("#nxApps")) return;
    if (!qs(".nx-logo", st)) { var lg = nodo('<span class="nx-logo" aria-hidden="true">' + svg("cube") + "</span>"); st.appendChild(lg); }
    st.setAttribute("data-nx-title", st.getAttribute("title") || "");
    st.title = "AdmiraNeXT (menú)";
    var box = doc.createElement("div"); box.id = "nxApps"; box.setAttribute("role", "toolbar"); box.setAttribute("aria-label", "Dock");
    APPS.forEach(function (a) {
      var b = nodo('<button type="button" class="nx-tile" data-app="' + a.id + '" title="' + esc(a.n) + '">' + svg(a.ic) + '<i class="nx-dots" aria-hidden="true">...</i></button>');
      b.addEventListener("click", function (e) { e.stopPropagation(); lanzar(a); root.setTimeout(pintarDock, 400); });
      box.appendChild(b);
    });
    st.parentNode.insertBefore(box, st.nextSibling);
    var cal = doc.createElement("div"); cal.id = "nxCal"; cal.setAttribute("aria-hidden", "true");
    if (tray) tray.appendChild(cal);
    var tr = nodo('<button type="button" class="nx-tile" id="nxTrash" title="Papelera de reciclaje">' + svg("trash") + "</button>");
    tr.addEventListener("click", function (e) { e.stopPropagation(); abrirIcono("Papelera de reciclaje"); });
    tb.appendChild(tr);
    pintarDock();
  }
  function pintarDock() {
    APPS.forEach(function (a) { var b = qs('#nxApps [data-app="' + a.id + '"]'); if (b) b.classList.toggle("nx-on", abierta(a)); });
    var cal = qs("#nxCal"); if (!cal) return;
    var d = new Date(), dias = ["DOM", "LUN", "MAR", "MIÉ", "JUE", "VIE", "SÁB"], meses = ["ENE", "FEB", "MAR", "ABR", "MAY", "JUN", "JUL", "AGO", "SEP", "OCT", "NOV", "DIC"];
    var f = dias[d.getDay()] + "|" + d.getDate() + "|" + meses[d.getMonth()];
    if (cal.getAttribute("data-f") !== f) { cal.setAttribute("data-f", f); cal.innerHTML = "<b>" + dias[d.getDay()] + "</b><i>" + d.getDate() + "</i><u>" + meses[d.getMonth()] + "</u>"; }
  }
  function desmontarDock() {
    ["#nxApps", "#nxTrash", "#nxCal"].forEach(function (s) { var e = qs(s); if (e) e.parentNode.removeChild(e); });
    var st = qs("#start"); if (!st) return;
    var lg = qs(".nx-logo", st); if (lg) lg.parentNode.removeChild(lg);
    if (st.hasAttribute("data-nx-title")) { var t = st.getAttribute("data-nx-title"); if (t) st.title = t; else st.removeAttribute("title"); st.removeAttribute("data-nx-title"); }
  }

  /* ------------------------------------------------------------ 2) menú vertical + submenús arrancables */
  function nombreApp(w) {
    if (!w) return "Workspace";
    var id = w.id || "";
    if (w.classList.contains("foldwin") || id === "trw") return "Workspace";
    var fijo = { note: "Bloc de notas", brw: "Netscape", mpw: "Media Player", mail: "Correo", nap: "Napster", icq: "ICQGram", rundlg: "Ejecutar", lsApar: "Apariencia", dacli: "Terminal", helpw: "Registro" };
    if (fijo[id]) return fijo[id];
    var t = txt(qs(".tb .t", w)); if (!t) return "Workspace";
    var p = t.split(" - "); t = p.length > 1 && !/[.#]/.test(p[p.length - 1]) ? p[p.length - 1] : p[0];
    return t.length > 16 ? t.slice(0, 15) + "…" : t;
  }
  function iconosEscritorio() { return qsa("#desk > .icon").filter(function (ic) { return visible(ic) && txt(qs("span", ic)); }); }
  var SUB = {
    info: { t: "Info", items: function () { return [
      { t: "Acerca de AdmiraNeXT…", f: function () { abrirEjecutar("neofetch", true); } },
      { t: "Apariencia…", f: apariencia },
      { t: "Registro de cambios", f: function () { clic("#mi-help"); cerrarInicio(); } }]; } },
    archivo: { t: "Archivo", items: function () { return [
      { t: "Visor de archivos", f: function () { abrirIcono("Mi PC"); } },
      { t: "Descargas", f: function () { abrirIcono("Descargas"); } },
      { t: "Misiones", f: function () { abrirIcono("Misiones"); } },
      { t: "Miscelánea", f: function () { abrirIcono("Miscelánea"); } },
      { sep: 1 },
      { t: "Reciclador", f: function () { abrirIcono("Papelera de reciclaje"); } }]; } },
    herr: { t: "Herramientas", items: function () { return [
      { t: "Ejecutar…", f: function () { abrirEjecutar(); } },
      { t: "Ficha del sistema", f: function () { abrirEjecutar("neofetch", true); } },
      { t: "Apariencia…", f: apariencia }]; } },
    apps: { t: "Aplicaciones", dinamico: 1, items: function () {
      return iconosEscritorio().map(function (ic) { var n = txt(qs("span", ic)); return { t: n, f: function () { abrirIcono(n); } }; }); } },
    ventanas: { t: "Ventanas", dinamico: 1, items: function () {
      var l = tareas().map(function (b) { return { t: etiqueta(b), check: b.classList.contains("on"), f: function () { if (!b.classList.contains("on")) b.click(); } }; });
      if (!l.length) l.push({ t: "(ninguna)", dis: 1 });
      l.push({ sep: 1 });
      l.push({ t: "Miniaturizar ventana", f: function () { var w = ventanaActiva(), x = w && qs(".tb [data-min]", w); if (x) x.click(); } });
      l.push({ t: "Cerrar ventana", f: function () { var w = ventanaActiva(), x = w && (qs(".tb [data-close]", w) || qs(".tb .x.gap", w)); if (x) x.click(); } });
      return l; } },
    serv: { t: "Servicios", items: function () { return [
      { t: "Correo", f: function () { abrirIcono("Bandeja de entrada"); } },
      { t: "ICQGram", f: function () { clic("#trayIcq"); } },
      { t: "Netscape", f: function () { abrirIcono("Netscape Navigator"); } },
      { t: "Terminal", f: function () { abrirEjecutar(); } }]; } }
  };
  function ocultar() { qsa("#desk > .win").forEach(function (w) { if (!visible(w)) return; var x = qs(".tb [data-min]", w); if (x) x.click(); }); }
  function entradasPrincipales(w) {
    var l = [{ t: "Info", sub: "info" }];
    var mb = w && qsa(".menubar > span", w).filter(function (s) { return txt(s); }).slice(0, 7);
    if (mb && mb.length) mb.forEach(function (s) { l.push({ t: txt(s), f: function () { s.click(); } }); });
    else { l.push({ t: "Archivo", sub: "archivo" }); l.push({ t: "Herramientas", sub: "herr" }); }
    l.push({ t: "Aplicaciones", sub: "apps" }); l.push({ t: "Ventanas", sub: "ventanas" }); l.push({ t: "Servicios", sub: "serv" });
    l.push({ t: "Ocultar", k: "h", f: ocultar }); l.push({ t: "Apagar…", k: "q", f: function () { clic("#mi-shutdown"); cerrarInicio(); } });
    return l;
  }
  function pintarItems(cont, items, alAbrir) {
    cont.innerHTML = "";
    items.forEach(function (it) {
      if (it.sep) { cont.appendChild(nodo('<div class="nx-sep"></div>')); return; }
      var d = nodo('<div class="nx-mi' + (it.dis ? " nx-dis" : "") + (it.check ? " nx-check" : "") + '" role="menuitem">' + esc(it.t) + (it.sub ? "<i></i>" : it.k ? '<span class="nx-k">' + esc(it.k) + "</span>" : "") + "</div>");
      if (it.sub) d.setAttribute("data-sub", it.sub);
      d.title = it.t;
      d.addEventListener("click", function (e) { e.stopPropagation(); alAbrir(it, d); });
      cont.appendChild(d);
    });
  }
  var firmaMenu = "", subPegado = null;
  function escala() { var st = qs("#stage"); if (!st) return 1; var r = st.getBoundingClientRect(); return (r.width / 640) || 1; }
  function arrastre(h, el, alEmpezar) {
    var sx = 0, sy = 0, ox = 0, oy = 0, on = false, movido = false;
    h.addEventListener("pointerdown", function (e) {
      if (e.target.closest && e.target.closest(".nx-cerrar")) return;
      on = true; movido = false; sx = e.clientX; sy = e.clientY; ox = el.offsetLeft; oy = el.offsetTop;
      try { h.setPointerCapture(e.pointerId); } catch (x) {}
      e.stopPropagation();
    });
    h.addEventListener("pointermove", function (e) {
      if (!on) return; var k = escala(), dx = (e.clientX - sx) / k, dy = (e.clientY - sy) / k;
      if (!movido && Math.abs(dx) + Math.abs(dy) < 4) return;
      if (!movido) { movido = true; if (alEmpezar) alEmpezar(); }
      el.style.left = Math.max(0, Math.min(600, Math.round(ox + dx))) + "px"; el.style.top = Math.max(0, Math.min(460, Math.round(oy + dy))) + "px";
    });
    function fin() { on = false; }
    h.addEventListener("pointerup", fin); h.addEventListener("pointercancel", fin);
  }
  function montarMenu() {
    var stage = qs("#stage"); if (!stage || qs("#nxMenu")) return;
    var m = nodo('<div id="nxMenu" role="menu" aria-label="Menú principal"><div class="nx-mt">Workspace</div><div class="nx-items"></div></div>');
    stage.appendChild(m);
    ["pointerdown", "mousedown", "click", "dblclick", "contextmenu"].forEach(function (ev) { m.addEventListener(ev, function (e) { e.stopPropagation(); }); });
    arrastre(qs(".nx-mt", m), m, function () { cerrarPegado(); });
    pintarMenu(true);
  }
  function pintarMenu(forzar) {
    var m = qs("#nxMenu"); if (!m) return;
    var w = ventanaActiva(), items = entradasPrincipales(w), nom = nombreApp(w);
    var f = nom + "|" + items.map(function (i) { return i.t; }).join("|");
    if (!forzar && f === firmaMenu) return;
    firmaMenu = f;
    qs(".nx-mt", m).textContent = nom;
    pintarItems(qs(".nx-items", m), items, function (it, d) {
      if (it.sub) { abrirSub(it.sub, d); return; }
      cerrarPegado(); if (it.f) it.f();
    });
  }
  function cerrarPegado() {
    if (subPegado && subPegado.parentNode) subPegado.parentNode.removeChild(subPegado);
    subPegado = null;
    qsa("#nxMenu .nx-mi.nx-abierto").forEach(function (x) { x.classList.remove("nx-abierto"); });
  }
  function abrirSub(clave, desde) {
    var ya = subPegado && subPegado.getAttribute("data-sub") === clave;
    cerrarPegado();
    if (ya) return;   // segundo clic: se pliega, como en NeXTSTEP
    var def = SUB[clave], stage = qs("#stage"), m = qs("#nxMenu"); if (!def || !stage || !m) return;
    var s = nodo('<div class="nx-sub" role="menu"><div class="nx-mt">' + esc(def.t) + '<span class="nx-cerrar" title="Cerrar">×</span></div><div class="nx-items"></div></div>');
    s.setAttribute("data-sub", clave);
    s.style.left = (m.offsetLeft + m.offsetWidth + 1) + "px";
    s.style.top = Math.max(0, Math.min(440, m.offsetTop + desde.offsetTop - 16 + 1)) + "px";
    stage.appendChild(s);
    ["pointerdown", "mousedown", "click", "dblclick", "contextmenu"].forEach(function (ev) { s.addEventListener(ev, function (e) { e.stopPropagation(); }); });
    pintarSub(s);
    qs(".nx-cerrar", s).addEventListener("click", function (e) { e.stopPropagation(); if (s.parentNode) s.parentNode.removeChild(s); });
    arrastre(qs(".nx-mt", s), s, function () {   // arrancar: el submenú se queda suelto y aparece su botón de cerrar
      if (subPegado === s) { subPegado = null; qsa("#nxMenu .nx-mi.nx-abierto").forEach(function (x) { x.classList.remove("nx-abierto"); }); }
      s.classList.add("nx-torn");
    });
    subPegado = s; desde.classList.add("nx-abierto");
  }
  function pintarSub(s) {
    var def = SUB[s.getAttribute("data-sub")]; if (!def) return;
    var items = def.items(), f = items.map(function (i) { return (i.t || "-") + (i.check ? "*" : ""); }).join("|");
    if (s.getAttribute("data-f") === f) return;
    s.setAttribute("data-f", f);
    pintarItems(qs(".nx-items", s), items, function (it) {
      if (it.f) it.f();
      if (!s.classList.contains("nx-torn")) cerrarPegado();
    });
  }
  function desmontarMenu() { cerrarPegado(); qsa("#nxMenu, .nx-sub").forEach(function (e) { e.parentNode.removeChild(e); }); firmaMenu = ""; }

  /* ------------------------------------------------------------ 3) miniventanas */
  var minis = [];
  function iconoPorEtiqueta(l) {
    for (var i = 0; i < APPS.length; i++) if (APPS[i].re && APPS[i].re.test(l)) return svg(APPS[i].ic);
    if (/Bloc de notas|\.txt/i.test(l)) return svg("txt");
    if (/Papelera/.test(l)) return svg("trash");
    if (/Director/.test(l)) return svg("director");
    return null;
  }
  function anadirMini(btn, w) {
    if (minis.some(function (x) { return x.btn === btn; })) return;
    var cont = qs("#nxMinis"); if (!cont) return;
    var l = etiqueta(btn), ic = iconoPorEtiqueta(l);
    if (!ic) { var g = qs("svg", btn); ic = g ? g.outerHTML : svg("app"); }
    var el = nodo('<button type="button" class="nx-mini" title="' + esc(l) + '"><b>' + esc(l) + "</b>" + ic + "</button>");
    el.addEventListener("click", function (e) { e.stopPropagation(); if (doc.contains(btn)) btn.click(); root.setTimeout(podarMinis, 120); });
    el.addEventListener("dblclick", function (e) { e.stopPropagation(); });
    cont.appendChild(el);
    minis.push({ btn: btn, w: w, el: el });
  }
  function podarMinis() {
    minis = minis.filter(function (m) {
      var fuera = !doc.contains(m.btn) || visible(m.w) || m.btn.classList.contains("on");
      if (fuera && m.el.parentNode) m.el.parentNode.removeChild(m.el);
      return !fuera;
    });
  }
  function alMiniaturizar(e) {
    if (!activa()) return;
    var x = e.target && e.target.closest ? e.target.closest(".tb [data-min]") : null; if (!x) return;
    var w = x.closest(".win"); if (!w) return;
    var antes = tareas().filter(function (b) { return b.classList.contains("on"); }), titulo = txt(qs(".tb .t", w));
    root.setTimeout(function () {
      if (visible(w)) return;
      var b = antes.filter(function (t) { return doc.contains(t) && !t.classList.contains("on"); })[0];
      if (!b) b = tareas().filter(function (t) { var l = etiqueta(t); return l && titulo.indexOf(l) >= 0; })[0];
      if (b) anadirMini(b, w);
    }, 90);
  }
  function montarMinis() {
    var desk = qs("#desk"); if (!desk || qs("#nxMinis")) return;
    var c = doc.createElement("div"); c.id = "nxMinis"; desk.appendChild(c);
  }
  function desmontarMinis() { var c = qs("#nxMinis"); if (c) c.parentNode.removeChild(c); minis = []; }

  /* ------------------------------------------------------------ 5) File Viewer: vista de ruta */
  function segmentos(ruta) {
    ruta = String(ruta || "").replace(/\\+$/, "");
    var m = /^([A-Za-z]):(.*)$/.exec(ruta), s;
    if (/^Mi PC/.test(ruta)) s = ruta.split("\\");
    else if (m) s = ["Mi PC", "Disco (" + m[1].toUpperCase() + ":)"].concat(m[2].split("\\").filter(Boolean));
    else s = ["Escritorio"].concat(ruta.split("\\").filter(Boolean));
    return s.filter(Boolean);
  }
  function iconoSeg(n, i) { return i === 0 ? (n === "Escritorio" ? "app" : "computer") : /^Disco \(/.test(n) ? "drive" : /3½|\(A:\)/.test(n) ? "floppy" : /Impresoras/.test(n) ? "printer" : /Panel de control/.test(n) ? "control" : /Papelera/.test(n) ? "trash" : "folder"; }
  function subir(veces) {
    var n = 0;
    (function paso() {
      if (n++ >= veces) return;
      var w = ventanaActiva(), up = w && qs("[data-up]", w);
      if (!up) return;
      up.click(); root.setTimeout(paso, 160);
    })();
  }
  function pintarRutas() {
    qsa("#desk > .foldwin").forEach(function (w) {
      if (!visible(w)) return;
      var fp = qs(".foldpath", w), ruta = fp ? txt(fp) : "";
      var p = qs(".nx-path", w);
      if (!p) {
        p = nodo('<div class="nx-path" role="navigation" aria-label="Ruta"></div>'); w.appendChild(p);
        var sc = nodo('<div class="nx-scroller" aria-hidden="true"><i></i></div>'); w.appendChild(sc);
      }
      if (p.getAttribute("data-ruta") === ruta) return;
      p.setAttribute("data-ruta", ruta);
      var s = segmentos(ruta), h = "";
      s.forEach(function (n, i) {
        if (i) h += '<i class="nx-flecha" aria-hidden="true"></i>';
        h += '<button type="button" class="nx-seg' + (i === s.length - 1 ? " on" : "") + '" data-i="' + i + '" title="' + esc(n) + '">' + svg(iconoSeg(n, i)) + "<span>" + esc(n) + "</span></button>";
      });
      p.innerHTML = h;
      var total = s.length;
      qsa(".nx-seg", p).forEach(function (b) {
        b.addEventListener("click", function (e) {
          e.stopPropagation();
          var i = +b.getAttribute("data-i");
          if (i < total - 1) { try { w.dispatchEvent(new root.PointerEvent("pointerdown", { bubbles: true })); } catch (x) {} subir(total - 1 - i); }
        });
      });
      p.scrollLeft = p.scrollWidth;
    });
  }
  function quitarRutas() { qsa(".nx-path, .nx-scroller").forEach(function (e) { e.parentNode.removeChild(e); }); }

  /* ------------------------------------------------------------ ciclo */
  var timer = 0, montada = false;
  function tick() {
    if (!activa()) return;
    cambiarIconos(); columnas(true); pintarDock(); pintarMenu(false);
    qsa(".nx-sub.nx-torn, .nx-sub").forEach(function (s) { if (SUB[s.getAttribute("data-sub")] && SUB[s.getAttribute("data-sub")].dinamico) pintarSub(s); });
    podarMinis(); pintarRutas();
  }
  function montar() {
    if (montada) return;
    montada = true;
    if (!qs("#nxDefs") && doc.body) doc.body.insertAdjacentHTML("beforeend", DEFS);
    montarDock(); montarMenu(); montarMinis();
    tick();
    if (!timer) timer = root.setInterval(tick, 600);
  }
  function desmontar() {
    if (!montada) return;
    montada = false;
    if (timer) { root.clearInterval(timer); timer = 0; }
    desmontarDock(); desmontarMenu(); desmontarMinis(); quitarRutas(); restaurarIconos(); columnas(false);
  }
  function actualizar() { if (activa()) montar(); else desmontar(); }
  function arrancar() {
    doc.addEventListener("click", alMiniaturizar, true);
    root.addEventListener("xpaceos-skin", function () { root.setTimeout(actualizar, 0); });
    actualizar();
  }
  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", arrancar); else arrancar();

  root.Win95NeXTSTEP = { iconos: Object.keys(IC), svg: svg, activa: activa, minis: function () { return minis.length; }, segmentos: segmentos };
})(window);
