/* Win95 (Carlos, 2-ene-2027): doble clic o doble toque en el espacio libre de la barra de tareas. */
(function (root) {
  "use strict";
  var TEXTOS = {
    es: {
      entrar: "Pantalla completa",
      salir: "Salir de pantalla completa",
      ayudaEntrar: "Doble clic para activar la pantalla completa",
      ayudaSalir: "Doble clic para salir de la pantalla completa",
      iphone: "En el iPhone, abre Win95 desde el icono de la pantalla de inicio. En Safari, pulsa Compartir y luego «Añadir a pantalla de inicio».",
      instalado: "Win95 ya está abierto desde la pantalla de inicio, sin las barras del navegador.",
      noDisponible: "Este navegador no permite activar la pantalla completa aquí. Win95 sigue funcionando como hasta ahora.",
      salirError: "No se ha podido salir de la pantalla completa. Pulsa Esc o inténtalo de nuevo."
    },
    en: {
      entrar: "Fullscreen",
      salir: "Exit fullscreen",
      ayudaEntrar: "Double-click to enter fullscreen",
      ayudaSalir: "Double-click to exit fullscreen",
      iphone: "On iPhone, open Win95 from its Home Screen icon. In Safari, tap Share and then «Add to Home Screen».",
      instalado: "Win95 is already open from the Home Screen, without the browser bars.",
      noDisponible: "This browser does not allow fullscreen here. Win95 continues to work as before.",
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
      "text-align:center;pointer-events:none;";

    function pintarAviso() {
      if (aviso && avisoClave) {
        aviso.textContent = textos()[avisoClave];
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
          mostrarAviso(isIphone() ? (autonomo() ? "instalado" : "iphone") : "noDisponible");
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
      "#mi-fullscreen svg{width:32px;height:32px;margin-right:8px;flex:none}";
    doc.head.appendChild(css);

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
