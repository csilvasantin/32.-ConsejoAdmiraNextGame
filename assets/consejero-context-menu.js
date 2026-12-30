/**
 * assets/consejero-context-menu.js — Menú contextual (botón derecho) reutilizable
 * para todos los consejeros de AdmiraNeXT (Home, /consejeros/ y Win95).
 *
 * - Acción principal en primer lugar: «Ver detalle» -> /consejero.html?p=<slug>
 * - Respeta las reglas permanentes: cursor siempre visible, sillas vacantes excluidas,
 *   voz estrictamente por género (Mira Murati = única mujer, resto = hombres).
 */
(function (root) {
  "use strict";
  if (root.AdmiraConsejeroMenu) return;

  var CATALOGO = [
    { persona: "Steve Jobs",     nombreCorto: "Jobs",     slug: "steve-jobs",     role: "CEO", gen: "leyendas",  side: "racional", genero: "m", web: "", webLabel: "" },
    { persona: "Steve Wozniak",  nombreCorto: "Woz",      slug: "steve-wozniak",  role: "CTO", gen: "leyendas",  side: "racional", genero: "m", web: "", webLabel: "" },
    { persona: "Warren Buffett", nombreCorto: "Buffett",  slug: "warren-buffett", role: "CFO", gen: "leyendas",  side: "racional", genero: "m", web: "", webLabel: "" },
    { persona: "Walt Disney",    nombreCorto: "Walt",     slug: "walt-disney",    role: "CCO", gen: "leyendas",  side: "creativo", genero: "m", web: "", webLabel: "" },
    { persona: "Dieter Rams",    nombreCorto: "Rams",     slug: "dieter-rams",    role: "CDO", gen: "leyendas",  side: "creativo", genero: "m", web: "", webLabel: "" },
    { persona: "George Lucas",   nombreCorto: "Lucas",    slug: "george-lucas",   role: "CSO", gen: "leyendas",  side: "creativo", genero: "m", web: "", webLabel: "" },
    { persona: "Elon Musk",      nombreCorto: "Elon",     slug: "elon-musk",      role: "CEO", gen: "coetaneos", side: "racional", genero: "m", web: "", webLabel: "" },
    { persona: "Jensen Huang",   nombreCorto: "Jensen",   slug: "jensen-huang",   role: "CTO", gen: "coetaneos", side: "racional", genero: "m", web: "", webLabel: "" },
    { persona: "Mira Murati",    nombreCorto: "Mira",     slug: "mira-murati",    role: "COO", gen: "coetaneos", side: "racional", genero: "f", web: "", webLabel: "" },
    { persona: "John Lasseter",  nombreCorto: "Lasseter", slug: "john-lasseter",  role: "CCO", gen: "coetaneos", side: "creativo", genero: "m", web: "", webLabel: "" },
    { persona: "Jony Ive",       nombreCorto: "Jony Ive", slug: "jony-ive",       role: "CDO", gen: "coetaneos", side: "creativo", genero: "m", web: "", webLabel: "" },
    { persona: "Carlos Silva",   nombreCorto: "Carlos",   slug: "carlos-silva",   role: "CXO", gen: "coetaneos", side: "creativo", genero: "m", web: "https://www.carlossilva.info/", webLabel: "carlossilva.info" },
    { persona: "Ryan Reynolds",  nombreCorto: "Ryan",     slug: "ryan-reynolds",  role: "CSO", gen: "coetaneos", side: "creativo", genero: "m", web: "", webLabel: "" }
  ];

  var ALIAS = {
    "steve-jobs": "steve-jobs", "jobs": "steve-jobs", "stevejobs": "steve-jobs",
    "steve-wozniak": "steve-wozniak", "wozniak": "steve-wozniak", "woz": "steve-wozniak", "stevewozniak": "steve-wozniak",
    "warren-buffett": "warren-buffett", "buffett": "warren-buffett", "warren": "warren-buffett",
    "walt-disney": "walt-disney", "disney": "walt-disney", "walt": "walt-disney", "waltdisney": "walt-disney",
    "dieter-rams": "dieter-rams", "rams": "dieter-rams", "dieter": "dieter-rams",
    "george-lucas": "george-lucas", "lucas": "george-lucas", "georgelucas": "george-lucas",
    "elon-musk": "elon-musk", "musk": "elon-musk", "elon": "elon-musk", "elonmusk": "elon-musk",
    "jensen-huang": "jensen-huang", "huang": "jensen-huang", "jensen": "jensen-huang", "jensenhuang": "jensen-huang",
    "mira-murati": "mira-murati", "murati": "mira-murati", "mira": "mira-murati", "trinity": "mira-murati", "miramurati": "mira-murati",
    "john-lasseter": "john-lasseter", "lasseter": "john-lasseter", "johnlasseter": "john-lasseter",
    "jony-ive": "jony-ive", "ive": "jony-ive", "jony": "jony-ive", "jonyive": "jony-ive",
    "carlos-silva": "carlos-silva", "carlos": "carlos-silva", "silva": "carlos-silva", "carlossilva": "carlos-silva", "carlos-silva-santin": "carlos-silva",
    "ryan-reynolds": "ryan-reynolds", "reynolds": "ryan-reynolds", "ryan": "ryan-reynolds", "ryanreynolds": "ryan-reynolds"
  };

  var POR_SLUG = {};
  CATALOGO.forEach(function (c) { POR_SLUG[c.slug] = c; });

  var VACANTES = { "vacante": 1, "silla-vacia": 1, "silla": 1, "tim-cook": 1, "cook": 1, "howard-schultz": 1, "schultz": 1, "ruth-porat": 1, "porat": 1 };

  function norm(s) {
    return String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  }

  function resolver(entrada) {
    var raw = entrada && typeof entrada === "object" ? (entrada.slug || entrada.persona || entrada.nombre || "") : entrada;
    var n = norm(raw);
    if (!n || VACANTES[n] || /vacante|silla-vacia/.test(n)) return null;
    var s = POR_SLUG[n] ? n : (ALIAS[n] || ALIAS[n.replace(/-/g, "")] || "");
    return s ? POR_SLUG[s] : null;
  }

  function fichaUrl(slug, hash) {
    return "/consejero.html?p=" + encodeURIComponent(slug) + (hash ? "#" + String(hash).replace(/^#/, "") : "");
  }

  function calcularPosicion(x, y, mw, mh, vw, vh, margin) {
    var m = margin == null ? 8 : margin;
    var maxL = Math.max(m, vw - mw - m);
    var maxT = Math.max(m, vh - mh - m);
    var left = (x + mw + m > vw) ? (vw - mw - m) : x;
    var top = (y + mh + m > vh) ? (vh - mh - m) : y;
    left = Math.min(Math.max(m, left), maxL);
    top = Math.min(Math.max(m, top), maxT);
    return { left: Math.round(left), top: Math.round(top) };
  }

  function construirOpciones(c, ctx) {
    if (!c) return [];
    var superficie = (ctx && ctx.superficie) || "web";
    var opts = [
      { id: "ver-detalle", label: "Ver detalle", sublabel: "Ficha de " + c.persona, icon: "📋", primary: true, href: fichaUrl(c.slug) }
    ];
    if (ctx && ctx.puedeFullscreen && !ctx.enFullscreen) {
      opts.push({ id: "fullscreen", label: "Ver a pantalla completa", icon: "🖥", primary: false });
    }
    opts.push({
      id: "preguntar",
      label: c.genero === "f" ? ("Hablar con " + c.nombreCorto) : ("Preguntar a " + c.nombreCorto),
      icon: "💬",
      primary: false,
      href: superficie === "home" ? ("#" + c.slug) : fichaUrl(c.slug, "chat")
    });
    if (c.slug === "carlos-silva") {
      // Carlos, 30-dic-2026 10:57: en la silla de Carlos, «Ideas» sustituye a «Escuchar su voz» y abre las ideas del día.
      opts.push({ id: "ideas-dia", label: "Ideas", icon: "💡", primary: false, href: ideasDelDiaUrl() });
    } else {
      opts.push({ id: "escuchar-voz", label: "Escuchar su voz", icon: "🔊", primary: false });
    }
    if (c.web) {
      opts.push({ id: "fuente-oficial", label: "Fuente oficial · " + (c.webLabel || c.web), icon: "🌐", primary: false, href: c.web, target: "_blank" });
    }
    opts.push({
      id: "abrir-pestana",
      label: "Abrir ficha en nueva pestaña",
      icon: "↗",
      primary: false,
      separatorBefore: true,
      href: fichaUrl(c.slug),
      target: "_blank"
    });
    return opts;
  }

  function ideasDelDiaUrl() {
    var win95 = root.location && /\/windows95(\/|$)/.test(root.location.pathname);
    return "/windows95/?abrir=demo-consejo";
  }

  function inyectarEstilos() {
    if (!root.document || root.document.getElementById("admira-consejero-ctx-css")) return;
    var st = root.document.createElement("style");
    st.id = "admira-consejero-ctx-css";
    st.textContent = [
      ".acm-menu{position:fixed;z-index:2147483000;min-width:236px;max-width:300px;padding:6px;box-sizing:border-box;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;user-select:none;outline:none;cursor:default;}",
      ".acm-menu[data-theme='web']{background:linear-gradient(180deg,#12172c 0%,#0b0f1f 100%);border:1px solid #8b5a14;border-radius:8px;box-shadow:0 14px 36px rgba(0,0,0,.62),0 0 0 1px rgba(255,221,102,.15) inset;color:#eef2ff;}",
      ".acm-menu[data-theme='web'] .acm-head{padding:6px 10px 8px;border-bottom:1px solid rgba(255,221,102,.18);margin-bottom:4px;}",
      ".acm-menu[data-theme='web'] .acm-name{font-size:13px;font-weight:700;color:#ffdd66;line-height:1.25;}",
      ".acm-menu[data-theme='web'] .acm-meta{font-size:11px;color:#9eb0d6;margin-top:2px;}",
      ".acm-menu[data-theme='web'] .acm-item{display:flex;align-items:center;gap:9px;width:100%;padding:8px 10px;border:0;border-radius:5px;background:transparent;color:#eef2ff;font:500 13px/1.25 system-ui,-apple-system,Segoe UI,sans-serif;text-align:left;cursor:pointer;}",
      ".acm-menu[data-theme='web'] .acm-item:hover,.acm-menu[data-theme='web'] .acm-item:focus-visible{background:#232c52;color:#fff;outline:none;}",
      ".acm-menu[data-theme='web'] .acm-item.is-primary{font-weight:700;color:#ffdd66;}",
      ".acm-menu[data-theme='web'] .acm-item.is-primary:hover,.acm-menu[data-theme='web'] .acm-item.is-primary:focus-visible{background:#34230a;color:#ffe98f;}",
      ".acm-menu[data-theme='web'] .acm-sep{height:1px;margin:5px 4px;background:rgba(255,255,255,.12);}",
      ".acm-menu[data-theme='win95']{background:#c0c0c0;border:2px solid;border-color:#fff #404040 #404040 #fff;box-shadow:1px 1px 0 #000,3px 3px 8px rgba(0,0,0,.35);padding:3px;border-radius:0;color:#000;font-family:Tahoma,'MS Sans Serif',sans-serif;}",
      ".acm-menu[data-theme='win95'] .acm-head{padding:4px 8px 5px;background:#000080;color:#fff;margin-bottom:3px;}",
      ".acm-menu[data-theme='win95'] .acm-name{font-size:12px;font-weight:700;line-height:1.2;}",
      ".acm-menu[data-theme='win95'] .acm-meta{font-size:10px;color:#dbe6ff;margin-top:1px;}",
      ".acm-menu[data-theme='win95'] .acm-item{display:flex;align-items:center;gap:8px;width:100%;padding:5px 10px;border:0;background:transparent;color:#000;font:12px/1.2 Tahoma,'MS Sans Serif',sans-serif;text-align:left;cursor:pointer;}",
      ".acm-menu[data-theme='win95'] .acm-item.is-primary{font-weight:700;}",
      ".acm-menu[data-theme='win95'] .acm-item:hover,.acm-menu[data-theme='win95'] .acm-item:focus-visible{background:#000080;color:#fff;outline:none;}",
      ".acm-menu[data-theme='win95'] .acm-sep{height:0;border-top:1px solid #808080;border-bottom:1px solid #fff;margin:3px 2px;}",
      ".acm-ico{width:18px;text-align:center;flex:none;font-size:13px;}",
      ".acm-lbl{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}",
      ".acm-toast{position:fixed;left:50%;bottom:20px;transform:translateX(-50%);z-index:2147483001;max-width:min(90vw,460px);padding:9px 14px;border-radius:6px;background:rgba(12,17,36,.95);border:1px solid #8b5a14;color:#ffefb0;font:500 13px/1.35 system-ui,-apple-system,Segoe UI,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.45);pointer-events:none;}"
    ].join("");
    root.document.head.appendChild(st);
  }

  var menuEl = null;
  var toastEl = null;
  var toastTimer = null;
  var adaptadores = [];
  var estadoActual = null;

  function mostrarToast(texto) {
    if (!root.document || !texto) return;
    inyectarEstilos();
    if (!toastEl) {
      toastEl = root.document.createElement("div");
      toastEl.className = "acm-toast";
      toastEl.setAttribute("role", "status");
      toastEl.setAttribute("aria-live", "polite");
      root.document.body.appendChild(toastEl);
    }
    toastEl.textContent = texto;
    toastEl.hidden = false;
    if (toastTimer) root.clearTimeout(toastTimer);
    toastTimer = root.setTimeout(function () { if (toastEl) toastEl.hidden = true; }, 4200);
  }

  function cerrar() {
    if (menuEl && menuEl.parentNode) menuEl.parentNode.removeChild(menuEl);
    menuEl = null;
    estadoActual = null;
  }

  function cargarVoces(cb) {
    if (root.AdmiraVoces) return cb(root.AdmiraVoces);
    if (!root.document) return cb(null);
    var existing = root.document.querySelector('script[src*="consejeros-voces.js"]');
    if (existing) {
      root.setTimeout(function () { cb(root.AdmiraVoces || null); }, 120);
      return;
    }
    var s = root.document.createElement("script");
    s.src = "/consejeros-voces.js?v=20261218-genero";
    s.onload = function () { cb(root.AdmiraVoces || null); };
    s.onerror = function () { cb(null); };
    root.document.head.appendChild(s);
  }

  function escucharVoz(c) {
    var frase = "Soy " + c.persona + ", " + c.role + " del Consejo de AdmiraNeXT.";
    cargarVoces(function (V) {
      if (!V || typeof V.speak !== "function") {
        mostrarToast("📝 " + c.persona + " (solo texto): «" + frase + "»");
        return;
      }
      if (typeof V.puedeHablar === "function" && !V.puedeHablar(c.persona)) {
        var motivo = c.genero === "f" ? "sin voz femenina disponible" : "sin voz masculina disponible";
        mostrarToast("📝 " + c.persona + " (" + motivo + "): «" + frase + "»");
        return;
      }
      try {
        if (typeof V.stop === "function") V.stop();
        var ok = V.speak(c.persona, frase, {
          onstart: function (info) {
            if (info && info.motor === "texto") {
              mostrarToast("📝 " + c.persona + " (solo texto): «" + frase + "»");
            } else {
              mostrarToast("🔊 " + c.persona + ": «" + frase + "»");
            }
          },
          onerror: function () {
            mostrarToast("📝 " + c.persona + " (solo texto): «" + frase + "»");
          }
        });
        if (!ok) mostrarToast("📝 " + c.persona + " (solo texto): «" + frase + "»");
      } catch (e) {
        mostrarToast("📝 " + c.persona + " (solo texto): «" + frase + "»");
      }
    });
  }

  function ejecutarAccion(opt, c, ctx) {
    cerrar();
    if (ctx && typeof ctx.onAction === "function") {
      var manejado = ctx.onAction(opt.id, c, opt);
      if (manejado === true) return;
    }
    if (opt.id === "ver-detalle") {
      root.location.href = fichaUrl(c.slug);
      return;
    }
    if (opt.id === "abrir-pestana") {
      root.open(fichaUrl(c.slug), "_blank", "noopener,noreferrer");
      return;
    }
    if (opt.id === "fuente-oficial" && c.web) {
      root.open(c.web, "_blank", "noopener,noreferrer");
      return;
    }
    if (opt.id === "preguntar") {
      if (root.AdmiraConsejoAcciones && typeof root.AdmiraConsejoAcciones.preguntar === "function") {
        root.AdmiraConsejoAcciones.preguntar(c.persona);
        return;
      }
      root.location.href = fichaUrl(c.slug, "chat");
      return;
    }
    if (opt.id === "ideas-dia") {
      root.location.href = ideasDelDiaUrl();
      return;
    }
    if (opt.id === "escuchar-voz") {
      escucharVoz(c);
    }
  }

  function abrir(x, y, entrada, ctx) {
    var c = resolver(entrada);
    if (!c || !root.document || !root.document.body) return false;
    cerrar();
    inyectarEstilos();

    var opciones = construirOpciones(c, ctx || {});
    if (!opciones.length) return false;

    var theme = (ctx && ctx.theme) || (root.location && /\/windows95(\/|$)/.test(root.location.pathname) ? "win95" : "web");
    var el = root.document.createElement("div");
    el.className = "acm-menu";
    el.id = "admiraConsejeroCtxMenu";
    el.setAttribute("role", "menu");
    el.setAttribute("aria-label", "Acciones de " + c.persona);
    el.setAttribute("data-theme", theme);
    el.setAttribute("data-consejero-slug", c.slug);
    el.tabIndex = -1;

    var head = root.document.createElement("div");
    head.className = "acm-head";
    var nm = root.document.createElement("div");
    nm.className = "acm-name";
    nm.textContent = c.persona;
    var mt = root.document.createElement("div");
    mt.className = "acm-meta";
    mt.textContent = c.role + " · " + (c.gen === "leyendas" ? "Leyendas" : "Coetáneos") + " · AdmiraNeXT";
    head.appendChild(nm);
    head.appendChild(mt);
    el.appendChild(head);

    var botones = [];
    opciones.forEach(function (opt) {
      if (opt.separatorBefore) {
        var sep = root.document.createElement("div");
        sep.className = "acm-sep";
        sep.setAttribute("role", "separator");
        el.appendChild(sep);
      }
      var btn = root.document.createElement("button");
      btn.type = "button";
      btn.className = "acm-item" + (opt.primary ? " is-primary" : "");
      btn.setAttribute("role", "menuitem");
      btn.setAttribute("data-acm-action", opt.id);
      if (opt.href) btn.setAttribute("data-acm-href", opt.href);
      var ico = root.document.createElement("span");
      ico.className = "acm-ico";
      ico.setAttribute("aria-hidden", "true");
      ico.textContent = opt.icon || "•";
      var lbl = root.document.createElement("span");
      lbl.className = "acm-lbl";
      lbl.textContent = opt.label;
      btn.appendChild(ico);
      btn.appendChild(lbl);
      btn.addEventListener("click", function (ev) {
        ev.preventDefault();
        ev.stopPropagation();
        ejecutarAccion(opt, c, ctx);
      });
      el.appendChild(btn);
      botones.push(btn);
    });

    el.addEventListener("contextmenu", function (ev) {
      ev.preventDefault();
      ev.stopPropagation();
    });
    el.addEventListener("keydown", function (ev) {
      var idx = botones.indexOf(root.document.activeElement);
      if (ev.key === "Escape") { ev.preventDefault(); cerrar(); return; }
      if (ev.key === "ArrowDown") { ev.preventDefault(); botones[(idx + 1 + botones.length) % botones.length].focus(); return; }
      if (ev.key === "ArrowUp") { ev.preventDefault(); botones[(idx - 1 + botones.length) % botones.length].focus(); return; }
      if (ev.key === "Home") { ev.preventDefault(); botones[0].focus(); return; }
      if (ev.key === "End") { ev.preventDefault(); botones[botones.length - 1].focus(); }
    });

    el.style.left = "-9999px";
    el.style.top = "-9999px";
    root.document.body.appendChild(el);

    var rect = el.getBoundingClientRect();
    var pos = calcularPosicion(
      x, y,
      rect.width || 240, rect.height || 220,
      root.innerWidth || 1280, root.innerHeight || 720,
      8
    );
    el.style.left = pos.left + "px";
    el.style.top = pos.top + "px";

    menuEl = el;
    estadoActual = { consejero: c, opciones: opciones, pos: pos };
    if (botones[0]) botones[0].focus({ preventScroll: true });
    return true;
  }

  function resolverPorDefecto(target) {
    if (!target || !target.closest) return null;
    // Ignorar explícitamente sillas vacantes
    if (target.closest(".member-vacante, [data-vacante]")) return null;

    var nodo = target.closest("[data-consejero], .member-row[data-consejero], .np[data-persona], .body-hotspot[data-persona], article.cc[data-consejero]");
    if (!nodo) return null;
    var persona = nodo.getAttribute("data-consejero") || nodo.getAttribute("data-persona") || "";
    var c = resolver(persona);
    if (!c) return null;
    var enConsejeros = !!(root.location && /\/consejeros(\/|$)/.test(root.location.pathname));
    return {
      consejero: c,
      contexto: {
        superficie: enConsejeros ? "consejeros" : "home",
        theme: "web"
      }
    };
  }

  function registrarAdaptador(fn) {
    if (typeof fn === "function") adaptadores.unshift(fn);
  }

  if (root.document) {
    root.document.addEventListener("contextmenu", function (ev) {
      if (ev.target && ev.target.closest && ev.target.closest("#admiraConsejeroCtxMenu")) return;
      var match = null;
      for (var i = 0; i < adaptadores.length; i++) {
        try { match = adaptadores[i](ev.target, ev); } catch (e) { match = null; }
        if (match && match.consejero) break;
      }
      if (!match) match = resolverPorDefecto(ev.target);
      if (!match || !match.consejero) return;

      ev.preventDefault();
      ev.stopPropagation();
      abrir(ev.clientX, ev.clientY, match.consejero, match.contexto || {});
    }, true);

    root.document.addEventListener("mousedown", function (ev) {
      if (!menuEl) return;
      if (ev.target && ev.target.closest && ev.target.closest("#admiraConsejeroCtxMenu")) return;
      cerrar();
    }, true);

    root.document.addEventListener("keydown", function (ev) {
      if (menuEl && ev.key === "Escape") {
        ev.preventDefault();
        cerrar();
      }
    }, true);

    root.addEventListener("resize", cerrar);
    root.addEventListener("scroll", cerrar, true);
  }

  function mostrarBloqueoSuperprotegido(status) {
    var msg = status === 403
      ? "🔒 Zona Superprotegida · Tu sesión no tiene autorización para ver esta ficha. Inicia sesión con una cuenta autorizada en admira.live."
      : "🔒 Zona Superprotegida · Acceso restringido solo a personal autorizado. Inicia sesión en admira.live.";
    var el = document.getElementById("admira-superprotegida-aviso");
    if (!el) {
      el = document.createElement("div");
      el.id = "admira-superprotegida-aviso";
      el.setAttribute("role", "alert");
      el.style.cssText = "position:fixed;right:16px;bottom:16px;z-index:2147483647;max-width:360px;background:#120b03;color:#ffe299;border:2px solid #d9a441;padding:12px 14px;font:13px/1.45 system-ui,-apple-system,Segoe UI,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.6)";
      document.body.appendChild(el);
    }
    el.innerHTML = "<strong>" + msg + '</strong><div style="margin-top:8px"><a href="/puerta/salir" style="color:#ffd166;text-decoration:underline">Iniciar sesión en admira.live</a></div>';
    clearTimeout(el._t);
    el._t = setTimeout(function () { if (el && el.parentNode) el.parentNode.removeChild(el); }, 8000);
  }

  root.AdmiraConsejeroMenu = {
    CATALOGO: CATALOGO,
    resolver: resolver,
    fichaUrl: fichaUrl,
    mostrarBloqueoSuperprotegido: mostrarBloqueoSuperprotegido,
    construirOpciones: construirOpciones,
    calcularPosicion: calcularPosicion,
    abrir: abrir,
    cerrar: cerrar,
    registrarAdaptador: registrarAdaptador,
    estado: function () { return estadoActual; }
  };
})(typeof window !== "undefined" ? window : globalThis);
