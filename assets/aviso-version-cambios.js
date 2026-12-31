/* Novedades y acceso al Registro de cambios desde los avisos de nueva versión.
 * Solo crea un panel dentro de la página actual cuando no existe el escritorio Win95.
 * No crea rutas públicas ni recarga la página.
 */
(function () {
  if (window.__admiraAvisoCambios) return;

  function sello(x) {
    return String((x && typeof x === "object" ? (x.version || x.sello || "") : x) || "")
      .replace(/^AdmiraNeXT\s*/, "").trim();
  }
  function numero(x) {
    var m = /^v\.\d{2}\.\d{2}\.\d{4}\.r(\d+)(?:\.|$)/.exec(sello(x));
    return m ? Number(m[1]) : null;
  }
  function notas(r) {
    var n = r && (r.novedades != null ? r.novedades : r.changes);
    if (typeof n === "string") n = [n];
    if (!Array.isArray(n)) return [];
    return n.map(function (x) { return String(x || "").replace(/\s+/g, " ").trim(); }).filter(Boolean);
  }
  function resumen(lista) {
    var t = lista.join("; ");
    if (t.length > 150) {
      var c = t.slice(0, 149), k = c.lastIndexOf(" ");
      t = (k > 90 ? c.slice(0, k) : c).replace(/[\s,;:.]+$/, "") + "…";
    }
    return t;
  }
  function fecha(r) {
    if (r.fechaMadrid) return String(r.fechaMadrid);
    if (!r.deployedAt || !Date.parse(r.deployedAt)) return "";
    try {
      return new Date(r.deployedAt).toLocaleString("es-ES", {
        timeZone: "Europe/Madrid", day: "2-digit", month: "2-digit", year: "numeric",
        hour: "2-digit", minute: "2-digit", hour12: false
      });
    } catch (_) { return ""; }
  }
  function quien(r) {
    return r.signature || [r.quien || r.deployer, r.machine].filter(Boolean).join(" · ") || "Consejo";
  }
  function json(url) {
    try {
      if (typeof window.fetch !== "function") return Promise.resolve(null);
      return Promise.resolve(window.fetch(url + (url.indexOf("?") < 0 ? "?" : "&") + "nc=" + Date.now(), {
        cache: "no-store", credentials: "same-origin", headers: { accept: "application/json" }
      })).then(function (r) { return r && r.ok ? r.json() : null; }).catch(function () { return null; });
    } catch (_) { return Promise.resolve(null); }
  }
  function listaDe(j) {
    var a = Array.isArray(j) ? j : (j && j.releases);
    return Array.isArray(a) ? a.filter(function (r) { return r && sello(r); }) : [];
  }
  function combinar(partes) {
    var map = new Map();
    partes.forEach(function (p) {
      p.forEach(function (r) {
        if (!r || !sello(r)) return;
        var k = sello(r), prev = map.get(k) || {};
        var next = Object.assign({}, prev, r, { version: k });
        if (!notas(r).length && notas(prev).length) next.novedades = notas(prev);
        map.set(k, next);
      });
    });
    return Array.from(map.values()).sort(function (a, b) {
      var ta = Date.parse(a.deployedAt || "") || 0, tb = Date.parse(b.deployedAt || "") || 0;
      return tb - ta || (numero(b) || 0) - (numero(a) || 0);
    });
  }
  function nuevas(lista, info) {
    var desde = sello(info && info.desde), hasta = sello(info && info.hasta);
    var a = numero(desde), b = numero(hasta);
    var out = lista.filter(function (r) {
      var v = sello(r), n = numero(r);
      if (desde && a !== null && b !== null && n !== null && b > a) return n > a && n <= b;
      if (desde === hasta) return false;
      if (desde && a === null && b === null) {
        var i = lista.findIndex(function (x) { return sello(x) === hasta; });
        var j = lista.findIndex(function (x) { return sello(x) === desde; });
        var k = lista.indexOf(r);
        if (i >= 0 && j > i) return k >= i && k < j;
      }
      return v === hasta;
    });
    return out;
  }

  function cargar(info, privado) {
    var paths = privado ? ["/windows95/releases.json"] : ["/releases.json", "/windows95/releases.json"];
    function leer(i) {
      if (i >= paths.length) return Promise.resolve(null);
      return json(paths[i]).then(function (j) {
        return listaDe(j).length ? j : leer(i + 1);
      });
    }
    return leer(0).then(function (j) {
      return {
        ok: !!j,
        lista: combinar([listaDe(j), info && info.datos ? [info.datos] : []])
      };
    });
  }

  var CSS_INLINE =
    ".admira-avc-nov{margin:0 0 3px;font-size:11px;line-height:14px;overflow:hidden;" +
      "display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow-wrap:anywhere;cursor:default}" +
    ".admira-avc-extra{margin:0 0 3px;font-size:11px;line-height:14px;cursor:default}" +
    ".admira-avc-link{display:inline-block;margin:0;padding:0 2px;color:#000080;" +
      "font:inherit;text-decoration:underline;cursor:pointer;text-align:left;vertical-align:middle}" +
    ".admira-avc-link:focus-visible{outline:1px dotted currentColor;outline-offset:2px}" +
    "#admira-aviso-version .admira-avc-link{color:#9dffc0}" +
    "#trayAvisoVersion .admira-avc-link{margin-left:10px}" +
    "#admira-aviso-version .admira-avc-aviso{margin-top:6px}" +
    ".yk-admira-avc{position:fixed;right:12px;top:54px;z-index:2147482900;box-sizing:border-box;" +
      "width:320px;max-width:calc(100vw - 24px);padding:8px 24px 8px 8px;background:#ffffe1;color:#000;" +
      "font:12px/16px Tahoma,Arial,sans-serif;box-shadow:1px 1px 0 #000,inset 1px 1px #fff}" +
    ".yk-admira-avc-x{position:absolute;right:3px;top:2px;border:0;background:none;color:#000;cursor:pointer;font:bold 14px Tahoma,Arial,sans-serif}";

  var CSS_PANEL =
    ":host{all:initial}" +
    "*{box-sizing:border-box}" +
    ".p{position:fixed;left:16px;top:16px;width:540px;max-width:calc(100vw - 32px);" +
      "max-height:calc(100vh - 32px);display:flex;flex-direction:column;padding:3px;background:#c0c0c0;color:#000;" +
      "font:11px/15px Tahoma,Arial,sans-serif;text-align:left;" +
      "box-shadow:2px 2px 0 #000,inset -1px -1px #000,inset 1px 1px #fff,inset -2px -2px #808080}" +
    ".tb{display:flex;align-items:center;justify-content:space-between;background:#000080;color:#fff;" +
      "font-weight:bold;padding:3px 4px;min-height:22px}" +
    ".x{width:18px;height:18px;padding:0;border:1px solid #fff;background:#c0c0c0;color:#000;" +
      "font:bold 12px/14px Tahoma,Arial,sans-serif;cursor:pointer}" +
    ".actual{padding:8px 10px;background:#d4d0c8;border-bottom:1px solid #808080;overflow-wrap:anywhere}" +
    ".hist{padding:8px 10px;background:#fff;overflow:auto;min-height:80px;flex:1;overflow-wrap:anywhere}" +
    ".intro,.resumen{margin:0 0 8px}" +
    ".resumen{font-weight:bold}" +
    ".hist .intro{margin-top:4px}" +
    ".rel{padding:6px 8px;margin:0 0 6px;border-bottom:1px dotted #c0c0c0}" +
    ".nueva{background:#fff3a6;box-shadow:inset 4px 0 #b8860b;color:#000}" +
    ".tit{font-weight:bold}.meta{color:#404040;margin:1px 0 3px}" +
    ".etiqueta{display:inline-block;margin-left:6px;font-size:10px;background:#000080;color:#fff;padding:0 4px}" +
    "ul{margin:2px 0 0;padding-left:18px}li{margin:0 0 2px}" +
    ".acts{padding:6px;text-align:right;border-top:1px solid #808080}" +
    ".cerrar{min-width:88px;height:24px;background:#c0c0c0;color:#000;border:2px outset #fff;" +
      "font:11px Tahoma,Arial,sans-serif;cursor:pointer}";

  function estilo() {
    if (document.getElementById("admira-aviso-cambios-css")) return;
    var st = document.createElement("style");
    st.id = "admira-aviso-cambios-css";
    st.textContent = CSS_INLINE +
      "#helpw .help-actual.avc-nueva,#helpw .help-rel.avc-nueva{background:#fff3a6;color:#000;" +
        "box-shadow:inset 4px 0 #b8860b}" +
      "#helpw .help-rel.avc-nueva{padding:5px 6px 6px 10px;border-bottom:1px solid #d6bd62}" +
      "#helpw .help-actual.avc-nueva{padding-left:12px}" +
      "#helpw .avc-etiqueta{display:inline-block;margin-left:6px;background:#000080;color:#fff;" +
        "font-size:10px;font-weight:normal;padding:0 4px;line-height:14px}" +
      "#helpw .help-rel.avc-nueva ul{margin:2px 0 0;padding-left:18px}" +
      "body:has(#helpw.win[style*='display: block']) #trayAvisoVersion{z-index:5}" +
      "#helpw #helpIntro.avc-resumen{padding:6px 10px;margin:0;background:#fff3a6;color:#000;" +
        "font-weight:bold;border-bottom:1px solid #d6bd62}";
    (document.head || document.documentElement).appendChild(st);
  }

  function textoResumen(info, cantidad) {
    if (info.desde && info.desde !== info.hasta) {
      return cantidad + (cantidad === 1 ? " versión nueva" : " versiones nuevas") +
        " para esta pestaña · esta pestaña: " + info.desde;
    }
    if (info.desde && info.desde === info.hasta) return "Esta pestaña ya tiene la versión publicada.";
    return "Novedades de " + info.hasta;
  }

  function crear(tag, cls, texto) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (texto != null) e.textContent = String(texto);
    return e;
  }

  function intervalo(datos, info) {
    var out = Object.assign({}, info);
    var v = datos && datos.vista || {};
    // Si se publicó otra versión con el aviso abierto, también es nueva para esta pestaña.
    if (v.actual && numero(v.actual) !== null && numero(info.hasta) !== null &&
        numero(v.actual) > numero(info.hasta)) out.hasta = sello(v.actual);
    return out;
  }

  function contenidoNotas(contenedor, r) {
    var ns = notas(r);
    if (ns.length > 1) {
      var ul = crear("ul");
      ul.style.margin = "2px 0 0";
      ul.style.paddingLeft = "18px";
      ns.forEach(function (n) { ul.appendChild(crear("li", "", n)); });
      contenedor.appendChild(ul);
    } else {
      contenedor.appendChild(crear("div", "linea", ns[0] || "Sin notas de esta publicación."));
    }
  }

  function etiquetar(padre, texto) {
    if (padre) padre.appendChild(crear("span", "avc-etiqueta etiqueta", texto));
  }

  function marcarWin95(datos, info) {
    estilo();
    var actual = document.getElementById("helpActual");
    var intro = document.getElementById("helpIntro");
    var hist = document.getElementById("helpHist");
    if (actual) {
      actual.classList.remove("avc-nueva");
      Array.prototype.forEach.call(actual.querySelectorAll(".avc-etiqueta"), function (n) { n.remove(); });
    }
    if (intro) {
      intro.classList.remove("avc-resumen");
      intro.textContent = "Versiones publicadas de admira.live, de la más reciente a la más antigua.";
      intro.style.margin = "2px 0 4px";
      intro.style.color = "#404040";
    }
    if (!info) return;

    var v = datos && datos.vista || {};
    var todas = combinar([
      datos && datos.releases || [],
      v.actual ? [v.actual] : [],
      v.historial || []
    ]);
    var rango = intervalo(datos, info);
    var lista = nuevas(todas, rango);
    var marcar = new Map(lista.map(function (r) { return [sello(r), r]; }));
    if (intro) {
      intro.classList.add("avc-resumen");
      intro.textContent = textoResumen(rango, lista.length);
      intro.style.margin = "";
      intro.style.color = "";
    }
    if (actual && v.actual && marcar.has(sello(v.actual))) {
      actual.classList.add("avc-nueva");
      etiquetar(document.getElementById("helpSello"), "nueva para esta pestaña");
      var nov = document.getElementById("helpNov");
      if (nov) {
        nov.textContent = "";
        contenidoNotas(nov, marcar.get(sello(v.actual)));
      }
    }
    if (hist) {
      Array.prototype.forEach.call(hist.querySelectorAll(".help-rel"), function (row) {
        var ver = row.getAttribute("data-version");
        var tit = row.querySelector(".tit");
        if (marcar.has(ver)) {
          row.classList.add("avc-nueva");
          etiquetar(tit, "nueva para esta pestaña");
          var linea = row.querySelector(".linea");
          if (linea) linea.remove();
          contenidoNotas(row, marcar.get(ver));
        } else if (info.desde && ver === info.desde) {
          etiquetar(tit, "tu pestaña");
        }
      });
      hist.scrollTop = 0;
    }
  }

  var panelHost = null;
  var cierrePanel = null;

  function abrirPanel(info, origen) {
    var anterior = origen || document.activeElement;
    if (cierrePanel) cierrePanel(false);
    var host = crear("div");
    host.id = "admira-panel-cambios";
    host.style.cssText = "position:fixed;inset:0;z-index:2147483001;pointer-events:none;display:block";
    var root = host.attachShadow({ mode: "open" });
    var st = crear("style", "", CSS_PANEL);
    root.appendChild(st);
    var p = crear("section", "p");
    p.style.pointerEvents = "auto";
    p.setAttribute("role", "dialog");
    p.setAttribute("aria-label", "Registro de cambios");
    p.tabIndex = -1;

    var tb = crear("div", "tb");
    tb.appendChild(crear("span", "", "Registro de cambios"));
    var x = crear("button", "x", "×");
    x.type = "button";
    x.setAttribute("aria-label", "Cerrar Registro de cambios");
    tb.appendChild(x);
    var actual = crear("div", "actual", "Leyendo el historial de publicaciones…");
    var hist = crear("div", "hist");
    hist.tabIndex = 0;
    var acts = crear("div", "acts");
    var cerrar = crear("button", "cerrar", "Cerrar");
    cerrar.type = "button";
    acts.appendChild(cerrar);
    p.appendChild(tb); p.appendChild(actual); p.appendChild(hist); p.appendChild(acts);
    root.appendChild(p);

    function cerrarPanel(devolver) {
      host.remove();
      document.removeEventListener("keydown", tecla, true);
      if (panelHost === host) { panelHost = null; cierrePanel = null; }
      if (devolver && anterior && anterior.isConnected && anterior.focus) anterior.focus();
    }
    function tecla(ev) {
      if (ev.key === "Escape") {
        ev.stopPropagation();
        cerrarPanel(true);
      }
    }
    x.addEventListener("click", function () { cerrarPanel(true); });
    cerrar.addEventListener("click", function () { cerrarPanel(true); });
    p.addEventListener("click", function (ev) { ev.stopPropagation(); });
    document.addEventListener("keydown", tecla, true);
    document.body.appendChild(host);
    panelHost = host;
    cierrePanel = cerrarPanel;
    p.focus();

    // El panel se queda por encima del aviso de actualización en pantallas estrechas,
    // de modo que el botón de actualizar siga disponible.
    var aviso = document.getElementById("admira-aviso-version");
    function ajustar() {
      var barra = document.querySelector(".yk-bar");
      var inicio = 16;
      if (barra) {
        var br = barra.getBoundingClientRect();
        if (br.height > 0 && br.bottom > 0 && br.top < 100) inicio = Math.ceil(br.bottom + 8);
      }
      p.style.top = inicio + "px";
      p.style.maxHeight = "calc(100vh - " + (inicio + 16) + "px)";
      if (!aviso || !aviso.isConnected) return;
      var top = aviso.getBoundingClientRect().top;
      if (top - inicio > 160 && (window.innerWidth || 0) < 940) {
        p.style.maxHeight = Math.max(160, top - inicio - 12) + "px";
      }
    }
    ajustar();

    // /windows95/releases.json exige sesión; no se muestra el panel sin acceso protegido.
    Promise.all([json("/windows95/releases.json"), json("/version.json")]).then(function (res) {
      if (panelHost !== host) return;
      actual.textContent = "";
      hist.textContent = "";
      if (!res[0]) {
        actual.textContent = "No se pudo leer el Registro de cambios. Comprueba que has iniciado sesión.";
        return;
      }
      var viva = res[1];
      var todas = combinar([listaDe(res[0]), info.datos ? [info.datos] : [], viva && viva.version ? [viva] : []]);
      var rango = intervalo({ vista: { actual: viva } }, info);
      var lista = nuevas(todas, rango);
      var marcar = new Set(lista.map(sello));
      var live = viva && todas.find(function (r) { return sello(r) === sello(viva); });
      if (!live) live = todas.find(function (r) { return sello(r) === info.hasta; }) || todas[0];

      function entrada(r, esActual) {
        var e = crear("div", (esActual ? "" : "rel") + (marcar.has(sello(r)) ? " nueva" : ""));
        e.setAttribute("data-version", sello(r));
        var t = crear("div", "tit", (esActual ? "Versión en vivo: " : "") + sello(r));
        if (marcar.has(sello(r))) etiquetar(t, "nueva para esta pestaña");
        else if (info.desde && sello(r) === info.desde) etiquetar(t, "tu pestaña");
        e.appendChild(t);
        var f = fecha(r);
        var git = String(r.gitShort || r.git || "").replace(/[^0-9a-fA-F]/g, "").slice(0, 7);
        e.appendChild(crear("div", "meta", [f ? f + " (Madrid)" : "", quien(r), git].filter(Boolean).join(" · ")));
        contenidoNotas(e, r);
        return e;
      }
      if (live) {
        actual.appendChild(entrada(live, true));
        if (marcar.has(sello(live))) actual.classList.add("nueva");
      }
      hist.appendChild(crear("div", "resumen", textoResumen(rango, lista.length)));
      hist.appendChild(crear("div", "intro", "Versiones publicadas de admira.live, de la más reciente a la más antigua."));
      todas.forEach(function (r) {
        if (!live || sello(r) !== sello(live)) hist.appendChild(entrada(r, false));
      });
      ajustar();
    });
  }

  function abrir(info, origen) {
    if (typeof window.__win95AbrirCambiosAviso === "function" && document.getElementById("helpw")) {
      window.__win95AbrirCambiosAviso(info);
      return;
    }
    // Una página incrustada en Win95 puede usar la ventana del escritorio que la contiene.
    try {
      var padre = window.parent;
      for (var i = 0; padre && padre !== window && i < 5; i++) {
        if (typeof padre.__win95AbrirCambiosAviso === "function" && padre.document.getElementById("helpw")) {
          padre.__win95AbrirCambiosAviso(info);
          return;
        }
        if (padre.parent === padre) break;
        padre = padre.parent;
      }
    } catch (_) {}
    abrirPanel(info, origen);
  }

  function crearEnlace(info) {
    var link = crear("a", "admira-avc-link", "Ver cambios");
    link.setAttribute("href", "#registro-cambios");
    link.setAttribute("aria-haspopup", "dialog");
    link.setAttribute("title", "Ver las novedades de esta versión y de las anteriores que faltan en esta pestaña");
    link.addEventListener("click", function (ev) {
      ev.preventDefault();
      ev.stopPropagation();
      abrir(info, link);
    });
    return link;
  }

  function anadir(contenedor, d, info, antesDe) {
    if (!contenedor || !d) return;
    estilo();
    info = Object.assign({}, info, { hasta: sello(info && info.hasta || d), datos: d });
    var nov = crear("div", "admira-avc-nov");
    var extra = crear("div", "admira-avc-extra");
    extra.style.display = "none";
    var link = crearEnlace(info);

    function poner(ns, cargando) {
      nov.textContent = ns.length ? "Novedades: " + resumen(ns) :
        (cargando ? "Leyendo las novedades…" : "Sin notas de esta publicación.");
    }
    var iniciales = notas(d);
    poner(iniciales, !iniciales.length);

    if (antesDe && antesDe.parentNode === contenedor) {
      contenedor.insertBefore(nov, antesDe);
      contenedor.insertBefore(extra, antesDe);
    } else {
      contenedor.appendChild(nov);
      contenedor.appendChild(extra);
    }

    cargar(info, false).then(function (r) {
      var rel = r.lista.find(function (x) { return sello(x) === info.hasta; });
      var listaEntradas = [];
      // La copia de releases.json es la fuente del Registro de cambios.
      if (rel) listaEntradas = notas(rel);
      poner(listaEntradas.length ? listaEntradas : iniciales, false);
      var ns = nuevas(r.lista, info);
      var previas = ns.filter(function (x) { return sello(x) !== info.hasta; }).length;
      if (previas) {
        extra.textContent = "Incluye además " + previas + (previas === 1 ? " versión anterior" : " versiones anteriores") + " que faltan en esta pestaña.";
        extra.style.display = "";
      }
    }).catch(function () {});
    return { enlace: link, novedades: nov, info: info };
  }

  window.__admiraAvisoCambios = {
    anadir: anadir, abrir: abrir, marcarWin95: marcarWin95,
    nuevas: nuevas, resumen: resumen
  };
})();
