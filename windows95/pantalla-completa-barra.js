/* Win95 (Carlos, 2-ene-2027): doble clic o doble toque en el espacio libre de la barra de tareas. */
(function (root) {
  "use strict";
  var TEXTOS = {
    es: {
      entrar: "Pantalla completa",
      salir: "Salir de pantalla completa",
      ayudaEntrar: "Doble clic para activar la pantalla completa",
      ayudaSalir: "Doble clic para salir de la pantalla completa",
      iphone: "En el iPhone, el navegador (Chrome o Safari) no deja quitar sus barras desde la página. Para ver Win95 a pantalla completa: pulsa Compartir y luego «Añadir a pantalla de inicio», y abre Win95 desde ese icono.",
      instalado: "Win95 ya está abierto desde la pantalla de inicio, sin las barras del navegador.",
      noDisponible: "Este navegador no permite activar la pantalla completa aquí. Win95 sigue funcionando como hasta ahora.",
      cerrar: "Cerrar aviso",
      salirError: "No se ha podido salir de la pantalla completa. Pulsa Esc o inténtalo de nuevo."
    },
    en: {
      entrar: "Fullscreen",
      salir: "Exit fullscreen",
      ayudaEntrar: "Double-click to enter fullscreen",
      ayudaSalir: "Double-click to exit fullscreen",
      iphone: "On iPhone, the browser (Chrome or Safari) does not let the page hide its bars. To see Win95 fullscreen: tap Share, then «Add to Home Screen», and open Win95 from that icon.",
      instalado: "Win95 is already open from the Home Screen, without the browser bars.",
      noDisponible: "This browser does not allow fullscreen here. Win95 continues to work as before.",
      cerrar: "Close notice",
      salirError: "Could not exit fullscreen. Press Esc or try again."
    }
  };

  function esVacio(bar, target) {
    if (!bar || !target) return false;
    var t = target.nodeType === 3 ? target.parentElement : target;
    if (t === bar) return true;
    return !!(t && t.id === "tasks" && t.parentElement === bar);
  }

  function elemento(doc) {
    return doc.fullscreenElement || doc.webkitFullscreenElement || doc.webkitCurrentFullScreenElement || null;
  }

  function montar(win) {
    var doc = win.document;
    var bar = doc.getElementById("taskbar");
    if (!bar) return null;
    if (bar._pantallaCompleta) return bar._pantallaCompleta;
    var html = doc.documentElement;
    var menu = doc.getElementById("tbmenu");
    var opciones = [doc.getElementById("tm-fullscreen"), doc.getElementById("mi-fullscreen")].filter(Boolean);
    var pendiente = false, usado = false;
    var aviso = null, avisoT = 0, avisoClave = null;
    var ayuda = null, ayudaT = 0;
    var inicio = null, ultimoToque = null, ultimoToqueHora = -Infinity;
    var pulsaciones = [];

    /* iPhone en horizontal (Carlos, 2-ene-2027): con viewport-fit=cover la página llega a los bordes;
       el escritorio se mete dentro de las áreas seguras para que el notch y la barra de inicio no tapen iconos. */
    var sonda = null;
    function margenesSeguros() {
      if (!sonda) {
        sonda = doc.createElement("div");
        sonda.id = "win95-sonda-area-segura";
        sonda.style.cssText = "position:fixed;left:0;top:0;width:0;height:0;visibility:hidden;pointer-events:none;" +
          "padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)";
        (doc.body || html).appendChild(sonda);
      }
      if (typeof win.getComputedStyle !== "function") return { t: 0, r: 0, b: 0, l: 0 };
      var cs = win.getComputedStyle(sonda);
      return { t: parseFloat(cs.paddingTop) || 0, r: parseFloat(cs.paddingRight) || 0, b: parseFloat(cs.paddingBottom) || 0, l: parseFloat(cs.paddingLeft) || 0 };
    }
    var encajando = false;
    function encajarAreaSegura() {
      if (encajando || !doc.body || typeof win.getComputedStyle !== "function") return;
      var m = margenesSeguros();
      var shell = doc.getElementById("crt-shell") || doc.getElementById("stage");
      if (!shell) return;
      encajando = true;
      try {
        if (!(m.t || m.r || m.b || m.l)) {
          if (shell.getAttribute("data-area-segura")) {
            shell.removeAttribute("data-area-segura");
            win.__win95AreaSegura = null;
            ["left", "top", "width", "height"].forEach(function (k) { shell.style.removeProperty(k); });
            try { win.dispatchEvent(new win.Event("resize")); } catch (_) {}
          }
          return;
        }
        html.classList.add("win95-area-segura");
        var antes = win.__win95AreaSegura || {};
        if (antes.l !== m.l || antes.r !== m.r || antes.t !== m.t || antes.b !== m.b) {
          win.__win95AreaSegura = m;
          // Recoloca el escritorio con el tamaño útil nuevo.
          win.setTimeout(function () { try { win.dispatchEvent(new win.Event("resize")); } catch (_) {} }, 0);
        }
        var vw = win.innerWidth, vh = win.innerHeight;
        var w = Math.max(1, vw - m.l - m.r), h = Math.max(1, vh - m.t - m.b);
        var ext = html.classList.contains("crt-extended");
        shell.setAttribute("data-area-segura", "1");
        if (ext) {
          shell.style.setProperty("left", m.l + "px", "important");
          shell.style.setProperty("top", m.t + "px", "important");
          shell.style.setProperty("width", w + "px", "important");
          shell.style.setProperty("height", h + "px", "important");
          var st = doc.getElementById("stage");
          if (st && st !== shell) {
            st.style.setProperty("width", w + "px", "important");
            st.style.setProperty("height", h + "px", "important");
          }
        } else {
          var off = html.classList.contains("crt-frame-off"), sw = off ? 640 : 784, sh = off ? 480 : 716;
          var sc = Math.min(w / sw, h / sh);
          var l = m.l + Math.round((w - sw * sc) / 2), tp = m.t + Math.round((h - sh * sc) / 2);
          shell.style.setProperty("transform", "translate(" + l + "px," + tp + "px) scale(" + sc + ")", "important");
        }
      } finally {
        win.setTimeout(function () { encajando = false; }, 0);
      }
    }

    function ahora() { return Date.now(); }
    function idioma() {
      try {
        if (win.AdmiraIdioma && typeof win.AdmiraIdioma.lang === "function")
          return /^en/i.test(String(win.AdmiraIdioma.lang())) ? "en" : "es";
      } catch (_) {}
      return /^en/i.test(html.lang || "") ? "en" : "es";
    }
    function textos() { return TEXTOS[idioma()]; }
    function activo() { return !!elemento(doc); }
    function vacio(t) { return esVacio(bar, t); }
    function isIphone() {
      return /iPhone|iPod/i.test((win.navigator && win.navigator.userAgent) || "");
    }
    function autonomo() {
      try {
        return !!(win.navigator && win.navigator.standalone) ||
          !!(win.matchMedia && (win.matchMedia("(display-mode: standalone)").matches ||
            win.matchMedia("(display-mode: fullscreen)").matches));
      } catch (_) { return false; }
    }
    function crearCapa(id, css) {
      var el = doc.createElement("div");
      el.id = id;
      el.setAttribute("data-no-traducir", "");
      el.style.cssText = css;
      el.hidden = true;
      doc.body.appendChild(el);
      return el;
    }
    var estiloCapa = "position:fixed;left:50%;bottom:76px;transform:translateX(-50%);z-index:2147483000;" +
      "box-sizing:border-box;width:max-content;max-width:calc(100% - 24px);padding:6px 9px;" +
      "background:#ffffe1;color:#000;border:1px solid #000;font:12px/1.4 Arial,sans-serif;" +
      "text-align:center;pointer-events:auto;";

    function pintarAviso() {
      if (aviso && avisoClave) {
        if (typeof doc.createElement !== "function" || typeof aviso.appendChild !== "function") {
          aviso.textContent = textos()[avisoClave];
          aviso.hidden = false;
          aviso.style.display = "block";
          return;
        }
        aviso.textContent = textos()[avisoClave];
        var cerrar = doc.createElement("button");
        cerrar.type = "button";
        cerrar.className = "win95-barra-fs-cerrar";
        cerrar.setAttribute("aria-label", textos().cerrar);
        cerrar.textContent = "×";
        cerrar.addEventListener("click", function (e) { e.preventDefault(); e.stopPropagation(); ocultarAviso(); });
        aviso.appendChild(cerrar);
        aviso.hidden = false;
        aviso.style.display = "block";
      }
    }
    function ocultarAviso() {
      win.clearTimeout(avisoT);
      avisoClave = null;
      if (aviso) { aviso.hidden = true; aviso.style.display = "none"; }
    }
    function mostrarAviso(clave) {
      ocultarAyuda();
      if (!aviso) {
        aviso = crearCapa("win95-barra-fs-aviso", estiloCapa);
        aviso.setAttribute("role", "status");
        aviso.setAttribute("aria-live", "polite");
      }
      avisoClave = clave;
      pintarAviso();
      win.clearTimeout(avisoT);
      avisoT = win.setTimeout(ocultarAviso, 4500);
    }
    function ocultarAyuda() {
      win.clearTimeout(ayudaT);
      if (ayuda) { ayuda.hidden = true; ayuda.style.display = "none"; }
    }

    var ultimoActivo = activo();
    function pintar() {
      var t = textos(), on = activo();
      html.classList.toggle("win95-barra-fullscreen", on);
      opciones.forEach(function (op) {
        var etiqueta = op.querySelector("[data-fs-label]") || op;
        var valor = on ? t.salir : t.entrar;
        if (etiqueta.textContent !== valor) etiqueta.textContent = valor;
      });
      bar.setAttribute("data-fs-help", on ? t.ayudaSalir : t.ayudaEntrar);
      if (ayuda && !ayuda.hidden) ayuda.textContent = on ? t.ayudaSalir : t.ayudaEntrar;
      pintarAviso();
    }
    function ajustar() {
      try {
        win.dispatchEvent(new win.Event("win95-barra-fullscreen"));
      } catch (_) {}
    }
    function ajustarDespues() {
      ajustar();
      if (win.requestAnimationFrame) win.requestAnimationFrame(ajustar);
      win.clearTimeout(ajustar.t);
      ajustar.t = win.setTimeout(ajustar, 150);
    }
    function cambio() {
      var on = activo();
      var anterior = ultimoActivo;
      ultimoActivo = on;
      pintar();
      if (usado && on !== anterior) ajustarDespues();
    }

    async function alternar() {
      if (pendiente) return "pendiente";
      var saliendo = activo();
      try {
        var fn, objetivo;
        if (saliendo) {
          objetivo = doc;
          fn = doc.exitFullscreen || doc.webkitExitFullscreen || doc.webkitCancelFullScreen;
        } else {
          objetivo = html;
          fn = html.requestFullscreen || html.webkitRequestFullscreen || html.webkitRequestFullScreen;
          if (doc.fullscreenEnabled === false ||
              (doc.fullscreenEnabled === undefined && doc.webkitFullscreenEnabled === false)) fn = null;
        }
        if (typeof fn !== "function") throw new Error("fullscreen unavailable");
        pendiente = true;
        usado = true;
        await fn.call(objetivo);
        html.classList.remove("win95-barra-fullscreen-no-disponible");
        ocultarAviso();
        cambio();
        return activo() ? "dentro" : "fuera";
      } catch (_) {
        if (saliendo) mostrarAviso("salirError");
        else {
          html.classList.add("win95-barra-fullscreen-no-disponible");
          // Abierto desde la pantalla de inicio ya ocupa la pantalla: no hace falta avisar.
          if (isIphone() && autonomo()) ocultarAviso();
          else mostrarAviso(isIphone() ? "iphone" : "noDisponible");
        }
        pintar();
        return "alternativa";
      } finally {
        pendiente = false;
      }
    }

    function cerrarMenus() {
      if (menu) { menu.hidden = true; menu.style.display = "none"; }
      var inicioMenu = doc.getElementById("smenu");
      if (inicioMenu) inicioMenu.classList.remove("open");
    }

    /* Las dos pulsaciones deben empezar y terminar en espacio libre.
       El navegador también envía dblclick al contenedor común si cada clic cae en un hijo distinto. */
    doc.addEventListener("pointerdown", function (e) {
      ocultarAyuda();
      if (e.pointerType === "touch") return;
      ultimoToqueHora = -Infinity;
      if (vacio(e.target) && e.button === 0) pulsaciones.push({ ok: true, hora: ahora() });
      else pulsaciones = [];
      pulsaciones = pulsaciones.filter(function (p) { return ahora() - p.hora <= 1200; }).slice(-3);
    }, true);

    bar.addEventListener("dblclick", function (e) {
      if (ahora() - ultimoToqueHora < 1000) return;
      if (e.button && e.button !== 0) return;
      if (!vacio(e.target)) return;
      var recientes = pulsaciones.filter(function (p) { return ahora() - p.hora <= 1200; });
      pulsaciones = [];
      if (e.detail > 0 && e.isTrusted && recientes.length < 2) return;
      e.preventDefault();
      alternar();
    });

    /* Táctil: solo observar. No se cancela ningún toque ni desplazamiento. */
    doc.addEventListener("touchstart", function (e) {
      if (!e.touches || e.touches.length !== 1 || !vacio(e.target)) {
        inicio = null; ultimoToque = null;
        return;
      }
      var t = e.touches[0];
      inicio = { id: t.identifier, x: t.clientX, y: t.clientY, hora: ahora() };
    }, { capture: true, passive: true });

    doc.addEventListener("touchmove", function (e) {
      if (!inicio) return;
      var t = e.touches && e.touches[0];
      if (!t || e.touches.length !== 1 || Math.abs(t.clientX - inicio.x) > 12 || Math.abs(t.clientY - inicio.y) > 12) {
        inicio = null; ultimoToque = null;
      }
    }, { capture: true, passive: true });

    doc.addEventListener("touchcancel", function () {
      inicio = null; ultimoToque = null;
    }, { capture: true, passive: true });

    doc.addEventListener("touchend", function (e) {
      if (!inicio) return;
      var s = inicio;
      inicio = null;
      var t = e.changedTouches && e.changedTouches[0];
      var hora = ahora();
      if (!t || t.identifier !== s.id || !vacio(e.target) || hora - s.hora > 500 ||
          Math.abs(t.clientX - s.x) > 12 || Math.abs(t.clientY - s.y) > 12) {
        ultimoToque = null;
        return;
      }
      if (ultimoToque && hora - ultimoToque.hora <= 400 &&
          Math.abs(t.clientX - ultimoToque.x) <= 30 && Math.abs(t.clientY - ultimoToque.y) <= 30) {
        ultimoToque = null;
        ultimoToqueHora = hora;
        alternar();
        return;
      }
      ultimoToque = { x: t.clientX, y: t.clientY, hora: hora };
    }, { capture: true, passive: true });

    opciones.forEach(function (op) {
      function activar(e) {
        e.preventDefault();
        e.stopPropagation();
        cerrarMenus();
        try {
          win.dispatchEvent(new win.Event("win95-barra-fullscreen-cerrar"));
        } catch (_) {}
        alternar();
      }
      op.addEventListener("click", activar);
      op.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") activar(e);
      });
    });

    bar.addEventListener("contextmenu", function () {
      pintar();
      if (menu && !menu.hidden) {
        var parent = menu.offsetParent || menu.parentElement;
        if (!parent) return;
        var pr = parent.getBoundingClientRect(), br = bar.getBoundingClientRect(), mr = menu.getBoundingClientRect();
        var sx = pr.width && parent.offsetWidth ? pr.width / parent.offsetWidth : 1;
        var sy = pr.height && parent.offsetHeight ? pr.height / parent.offsetHeight : 1;
        var overlap = mr.bottom - br.top;
        if (overlap > -2 * sy) {
          var top = parseFloat(menu.style.top) || 0;
          menu.style.top = Math.max(0, Math.floor(top - overlap / sy - 2)) + "px";
        }
        var right = br.right - mr.right;
        if (right < 0) {
          var left = parseFloat(menu.style.left) || 0;
          menu.style.left = Math.max(0, Math.floor(left + right / sx - 2)) + "px";
        }
      }
    });

    bar.addEventListener("pointerover", function (e) {
      ocultarAyuda();
      if (e.pointerType === "touch" || !vacio(e.target)) return;
      var x = e.clientX;
      ayudaT = win.setTimeout(function () {
        if (aviso && !aviso.hidden) return;
        if (!ayuda) ayuda = crearCapa("win95-barra-fs-ayuda", estiloCapa);
        ayuda.textContent = activo() ? textos().ayudaSalir : textos().ayudaEntrar;
        ayuda.hidden = false;
        ayuda.style.display = "block";
        ayuda.style.left = Math.max(100, Math.min(win.innerWidth - 100, x)) + "px";
        ayuda.style.bottom = Math.max(8, win.innerHeight - bar.getBoundingClientRect().top + 6) + "px";
      }, 700);
    });
    bar.addEventListener("pointerout", function (e) {
      if (!e.relatedTarget || !bar.contains(e.relatedTarget) || !vacio(e.relatedTarget)) ocultarAyuda();
    });

    doc.addEventListener("fullscreenchange", cambio);
    doc.addEventListener("webkitfullscreenchange", cambio);
    win.addEventListener("admira:languagechange", function () { pintar(); win.setTimeout(pintar, 0); });
    if (win.MutationObserver) {
      new win.MutationObserver(pintar).observe(html, { attributes: true, attributeFilter: ["lang"] });
    }

    var css = doc.createElement("style");
    css.id = "win95-barra-fs-estilo";
    css.textContent =
      "#taskbar{touch-action:manipulation}" +
      "#tbmenu{width:auto;min-width:180px}" +
      "#mi-fullscreen{width:100%;border:0;background:transparent;color:inherit;font:inherit;text-align:left}" +
      "#mi-fullscreen:hover,#mi-fullscreen:focus-visible,#mi-fullscreen.hl,#tm-fullscreen:hover,#tm-fullscreen:focus-visible{background:#000080;color:#fff;outline:none}" +
      "#mi-fullscreen svg{width:32px;height:32px;margin-right:8px;flex:none}" +
      "html.win95-area-segura,html.win95-area-segura body{background:#008080}" +
      "#win95-barra-fs-aviso .win95-barra-fs-cerrar{margin-left:8px;border:1px solid #000;background:#c0c0c0;font:bold 12px/1 Arial,sans-serif;padding:1px 5px;cursor:pointer}" +
      "#win95-barra-fs-aviso{bottom:calc(40px + env(safe-area-inset-bottom,0px));max-width:calc(100% - 24px - env(safe-area-inset-left,0px) - env(safe-area-inset-right,0px))}";
    doc.head.appendChild(css);

    encajarAreaSegura();
    win.addEventListener("resize", encajarAreaSegura);
    win.addEventListener("orientationchange", function () { win.setTimeout(encajarAreaSegura, 250); });
    win.addEventListener("win95-barra-fullscreen", encajarAreaSegura);
    if (win.visualViewport) win.visualViewport.addEventListener("resize", encajarAreaSegura);

    var api = { alternar: alternar, pintar: pintar, activo: activo };
    bar._pantallaCompleta = api;
    pintar();
    return api;
  }

  var lib = { esVacio: esVacio, montar: montar, textos: TEXTOS };
  if (typeof module === "object" && module.exports) module.exports = lib;
  if (root && root.document) {
    root.Win95BarraPantallaCompleta = lib;
    if (root.document.readyState === "loading") root.document.addEventListener("DOMContentLoaded", function () { montar(root); });
    else montar(root);
  }
})(typeof window !== "undefined" ? window : null);
