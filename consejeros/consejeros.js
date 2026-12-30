/* /consejeros — los cuatro consejeros leyendas (Jobs, Woz, Lucas, Walt): qué hace cada uno ahora y su histórico.
 * Carlos, 5-dic-2026 12:42. Datos: /api/consejeros/estado (ficha + histórico + proof of play) y /api/flota/trabajando
 * (máquina, latido, abiertos). Solo datos reales: lo que falta se escribe «sin dato». */
(function () {
  "use strict";
  var CE = window.ConsejerosEstado;
  var API = "/api/consejeros/estado", FLOTA = "/api/flota/trabajando", CADA_MS = 60000;
  var AVATAR = { Jobs: "jobs", Wozniak: "wozniak", Lucas: "lucas", Disney: "disney", Musk: "musk", Huang: "huang", Murati: "murati", Lasseter: "lasseter" };
  var $ = function (id) { return document.getElementById(id); };
  var datos = { api: null, flota: null }, q = "", abiertos = {}, navs = {};

  function el(tag, cls, txt) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (txt != null) n.textContent = txt;
    return n;
  }
  var SIN = "sin dato";

  function grupoActivo() {
    try { return new URLSearchParams(location.search).get("grupo") === "actuales" ? "actuales" : "leyendas"; }
    catch (e) { return "leyendas"; }
  }
  function urlDelGrupo(g) { return g === "actuales" ? "/consejeros/?grupo=actuales" : "/consejeros/"; }
  // La pestaña Consejeros / Counselors es un conmutador: cada pulsación pasa al otro grupo (Carlos, 5-dic-2026 13:56).
  function armarConmutador() {
    var actual = grupoActivo(), otro = actual === "leyendas" ? "actuales" : "leyendas";
    var href = urlDelGrupo(otro);
    var titulo = actual === "leyendas" ? "Consejeros · ver los 4 actuales" : "Consejeros · ver los 4 leyendas";
    var tituloEn = actual === "leyendas" ? "Counselors · see the 4 current ones" : "Counselors · see the 4 legends";
    var links = document.querySelectorAll('a[href*="/consejeros"]');
    for (var i = 0; i < links.length; i++) {
      var a = links[i], h = a.getAttribute("href") || "";
      if (/asignaciones/.test(h)) continue;
      a.setAttribute("href", href);
      a.setAttribute("title", titulo);
      a.setAttribute("aria-label", titulo);
      a.setAttribute("data-grupo-activo", actual);
      if (a.hasAttribute("data-en-title")) a.setAttribute("data-en-title", tituloEn);
    }
    document.body.setAttribute("data-grupo", actual);
  }


  function filaDato(dl, k, v, aviso) {
    dl.appendChild(el("dt", "", k));
    dl.appendChild(el("dd", aviso ? "cc-sin" : "", v == null || v === "" ? SIN : v));
  }

  function lineaHistorico(e, sinLectura) {
    var li = el("li", "cc-h cc-h-" + String(e.estado || "x").replace(/[^a-z_]/g, ""));
    var cab = el("div", "cc-h-cab");
    cab.appendChild(el("span", "cc-h-cuando", CE.fecha(e.ts) || SIN));
    cab.appendChild(el("span", "cc-h-id", e.etiqueta || ("#" + e.encargo)));
    cab.appendChild(el("span", "cc-h-estado", e.estado === "done" ? "hecho" : e.estado === "in_progress" ? "en curso" : e.estado === "pending" ? "pendiente" : e.estado === "ack" ? "acusado" : e.estado === "blocked" ? "bloqueado" : e.estado === "cancelled" ? "anulado" : e.estado === "failed" ? "fallido" : (e.estado || SIN).replace(/_/g, " ")));
    li.appendChild(cab);
    li.appendChild(el("p", "cc-h-que", e.titulo));
    var quien = e.dir === "encargado" ? "Encargó a " + (e.con || SIN) : "Recibido de " + (e.con || SIN);
    li.appendChild(el("p", "cc-h-con", quien + (e.proyecto ? " · " + e.proyecto : "") + (e.hecho ? " · cerrado " + CE.fecha(e.hecho) : "")));
    var ev = e.evidencia;
    if (ev && /^https:\/\/api\.yokup\.com\/media\//.test(ev.image || "")) {
      var a = el("a", "cc-prueba");
      a.href = ev.image; a.target = "_blank"; a.rel = "noopener";
      a.title = (ev.titulo || "Proof of play") + " · " + (e.etiqueta || "#" + e.encargo);
      var im = el("img"); im.src = ev.image; im.alt = "Proof of play del encargo " + (e.etiqueta || e.encargo); im.loading = "lazy";
      a.appendChild(im); a.appendChild(el("span", "", "Proof of play"));
      li.appendChild(a);
    } else if (e.estado === "done") {
      li.appendChild(el("p", "cc-sin-proof", sinLectura ? "Proof of play: no se puede leer desde aquí" : "Sin proof of play"));
    }
    return li;
  }

  var COMO = "yokup_evidencia (conector de su silla) · encargo = nº de un encargo suyo o el que tiene declarado en su latido (aunque el destinatario sea un DeepAgent) · titulo = «Resultado · …», «Encargo · …» o «Conversación · …» · imagen_base64 o imagen_url (captura real).";

  function pieCaptura(c, ahoraS) {
    return (c.tipo === "conversación" ? "Conversación" : (c.tipo ? c.tipo.charAt(0).toUpperCase() + c.tipo.slice(1) : "Captura"))
      + " · " + (CE.fecha(c.ts) || SIN) + " (" + (CE.edad(ahoraS - c.ts) || SIN) + ")"
      + (c.encargo ? " · #" + c.encargo : "") + (c.titulo ? " · " + c.titulo : "");
  }
  function unaCasilla(etq, c, vacio, v, sinLectura, ahoraS) {
    var box = el("div", "cc-cap");
    box.appendChild(el("p", "cc-etq", etq));
    if (c && /^https:\/\/api\.yokup\.com\/media\//.test(c.image || "")) {
      var a = el("a", "cc-cap-img");
      a.href = c.image; a.target = "_blank"; a.rel = "noopener";
      a.title = etq + " · " + (c.titulo || "");
      var im = el("img"); im.src = c.image; im.alt = etq + " de " + v.nombre; im.loading = "lazy";
      a.appendChild(im);
      box.appendChild(a);
      box.appendChild(el("p", "cc-cap-pie", pieCaptura(c, ahoraS)));
    } else {
      box.appendChild(el("p", "cc-sin-proof", sinLectura ? "Captura: no se puede leer desde aquí" : vacio));
    }
    return box;
  }
  // Dos casillas: Encargo (Encargo· o Conversación·) y Resultado (Resultado·), cada una con su hora y número.
  function casillasCaptura(v, sinLectura, ahoraS) {
    var wrap = el("div", "cc-caps");
    var caps = v.capturas || {};
    wrap.appendChild(unaCasilla("Encargo", caps.encargo, "sin captura de encargo", v, sinLectura, ahoraS));
    wrap.appendChild(unaCasilla("Resultado", caps.resultado, "sin resultado todavía", v, sinLectura, ahoraS));
    var d = el("details", "cc-como");
    d.appendChild(el("summary", "", "Cómo se declara"));
    d.appendChild(el("p", "", COMO));
    wrap.appendChild(d);
    return wrap;
  }


  function fuenteMision(m) {
    return m.dir === "encargado" ? "enviado hoy" : m.dir === "declarada" ? "declarada hoy" : "recibido hoy";
  }
  function bloqueMision(art, item, etq, ahoraS) {
    art.appendChild(el("p", "cc-etq", etq));
    art.appendChild(el("p", "cc-ahora", item.titulo || "Sin título"));
    var sub = [];
    if (item.ts) sub.push((CE.fecha(item.ts) || SIN) + " (" + (CE.edad(ahoraS - item.ts) || SIN) + ")");
    if (item.encargo) sub.push("#" + item.encargo);
    if (item.hecho) sub.push("cerrado " + (CE.fecha(item.hecho) || SIN));
    sub.push(fuenteMision(item));
    art.appendChild(el("p", "cc-ahora-sub", sub.join(" · ")));
  }
  function botonXy(cls, txt, opts) {
    var b = el("button", cls, txt);
    b.type = "button";
    if (opts.aria) b.setAttribute("aria-label", opts.aria);
    if (opts.title) b.title = opts.title;
    if (opts.toggle) b.setAttribute("aria-pressed", opts.pressed ? "true" : "false");
    if (opts.off) { b.disabled = true; b.className += " cc-xy-off"; }
    if (opts.activo) b.className += " cc-xy-activo";
    if (opts.click && !opts.off) b.addEventListener("click", opts.click);
    return b;
  }


  var API_PROYECTO = "/api/consejeros/proyecto";
  var API_ENTRENOS = "/api/consejeros/entrenos?resumen=1";
  var API_ESTILO = "/api/consejeros/estilo?resumen=1";
  function slugCons(s) {
    return String(s || "").trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  }
  function fmtFechaMadrid(iso) {
    try { return new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", timeZoneName: "short" }).format(new Date(iso)); }
    catch (_) { return ""; }
  }
  var TOQUE_LARGO_MS = 550;

  function tipProyecto(pp) {
    if (!pp) return "";
    if (pp.definido && (pp.actualizado_por || pp.actualizado_en)) {
      var cuando = pp.actualizado_en ? (CE.fecha(pp.actualizado_en) || "") : "";
      var por = pp.actualizado_por || "";
      var t = [por, cuando].filter(Boolean).join(" · ");
      if (pp.reserva && pp.valor && pp.reserva !== pp.valor) t = (t ? t + " · " : "") + "dominio " + pp.reserva;
      return t || "";
    }
    if (pp.reserva) return "sin definir todavía · se muestra " + pp.reserva + " como reserva";
    return "sin proyecto principal definido";
  }

  function guardarProyecto(persona, valor, alOk, alError) {
    fetch(API_PROYECTO, {
      method: "POST", credentials: "same-origin",
      headers: { accept: "application/json", "content-type": "application/json" },
      body: JSON.stringify({ persona: persona, proyecto: valor }),
    }).then(function (r) { return r.json().then(function (d) { return { ok: r.ok && d && d.ok !== false, status: r.status, body: d }; }); })
      .then(function (x) {
        if (!x.ok) { if (alError) alError((x.body && x.body.error) || ("no se pudo guardar (" + x.status + ")")); return; }
        if (cargar) cargar();
        else if (alOk) alOk(x.body);
      }).catch(function () { if (alError) alError("no se pudo guardar"); });
  }

  function editarProyecto(caja, v, pp) {
    if (caja.querySelector("input")) return;
    var visible = caja.querySelector(".cc-proy");
    var val = pp && pp.definido ? (pp.valor || "") : (pp && pp.visible) || "";
    var inp = el("input", "cc-proy-inp");
    inp.type = "text";
    inp.maxLength = 120;
    inp.value = val;
    inp.setAttribute("aria-label", "Proyecto principal de " + (v.nombre || v.persona));
    if (visible) visible.replaceWith(inp); else caja.insertBefore(inp, caja.querySelector(".cc-dom"));
    inp.focus(); inp.select();
    var listo = false;
    function cancelar() {
      if (listo) return; listo = true;
      pintar();
    }
    function guardar() {
      if (listo) return; listo = true;
      var nuevo = inp.value.replace(/\s+/g, " ").trim();
      guardarProyecto(v.persona, nuevo, function () { cargar(); }, function (err) {
        listo = false;
        inp.setAttribute("title", err);
        inp.classList.add("cc-proy-err");
      });
    }
    inp.addEventListener("keydown", function (ev) {
      if (ev.key === "Enter") { ev.preventDefault(); guardar(); }
      if (ev.key === "Escape") { ev.preventDefault(); cancelar(); }
    });
    inp.addEventListener("blur", function () { setTimeout(function () { if (!listo) cancelar(); }, 120); });
  }

  function activarEdicion(nodo, v, pp) {
    var toque;
    nodo.addEventListener("dblclick", function (ev) { ev.preventDefault(); ev.stopPropagation(); editarProyecto(nodo, v, pp); });
    nodo.addEventListener("touchstart", function (ev) {
      if (ev.touches && ev.touches.length > 1) return;
      toque = window.setTimeout(function () { toque = 0; editarProyecto(nodo, v, pp); }, TOQUE_LARGO_MS);
    }, { passive: true });
    function fin() { if (toque) { window.clearTimeout(toque); toque = 0; } }
    nodo.addEventListener("touchend", fin);
    nodo.addEventListener("touchcancel", fin);
    nodo.addEventListener("touchmove", fin);
    nodo.addEventListener("contextmenu", function (ev) { if (toque === 0) ev.preventDefault(); });
  }

  function lineaCargo(v) {
    var caja = el("div", "cc-rol");
    var pp = v.proyectoPrincipal || null;
    var rol = el("span", "cc-cargo", v.rol || SIN);
    caja.appendChild(rol);
    caja.appendChild(el("span", "cc-rol-sep", " · "));
    var proy = el("span", "cc-proy" + (pp && pp.definido ? " cc-proy-def" : " cc-proy-reserva"), (pp && pp.visible) || SIN);
    proy.title = tipProyecto(pp);
    caja.appendChild(proy);
    if (pp && pp.definido && pp.reserva && pp.reserva !== pp.visible) {
      var dom = el("span", "cc-dom", pp.reserva);
      dom.title = "Dominio de la misión principal";
      caja.appendChild(dom);
    }
    activarEdicion(caja, v, pp);
    return caja;
  }

  function tarjeta(v, sinLectura) {
    var art = el("article", "cc cc-" + v.luz);
    if (v && v.persona) art.dataset.consejero = v.persona;
    var cab = el("div", "cc-cab");
    var img = el("img"); img.alt = ""; img.loading = "lazy";
    img.src = "/avatars/" + (AVATAR[v.persona] || CE.norm(v.persona)) + ".jpg";
    cab.appendChild(img);
    var quien = el("div", "cc-quien");
    var nom = el("div", "cc-nom");
    nom.appendChild(document.createTextNode(v.nombre || v.persona));
    var nav = { modo: null, i: 0, item: null, pos: null, hayPrev: false, haySig: false };
    if (v.hoy) {
      var h = v.hoy, cero = h.x === 0 && h.y === 0;
      var st = navs[v.persona] || { modo: null, i: 0 };
      nav = CE.estadoNav(h, st.modo, st.i);
      navs[v.persona] = { modo: nav.modo, i: nav.i };
      var badge = el("span", "cc-xy" + (cero ? " cc-xy-cero" : ""));
      badge.setAttribute("role", "group");
      badge.setAttribute("aria-label", h.x + " finalizadas hoy, " + h.y + " encargadas o recibidas hoy");
      function ir(lado) {
        return function (ev) {
          ev.preventDefault();
          ev.stopPropagation();
          var cur = navs[v.persona] || { modo: null, i: 0 };
          navs[v.persona] = CE.pulsarContador(h, cur.modo, cur.i, lado);
          pintar();
        };
      }
      badge.appendChild(botonXy("cc-xy-par", "(", { aria: "Misión anterior", title: "Misión anterior", off: !nav.modo || !nav.hayPrev, click: ir("prev") }));
      badge.appendChild(botonXy("cc-xy-n", String(h.x), { aria: h.x + " finalizadas hoy", title: h.x + " finalizadas hoy · pulsa para recorrerlas", toggle: true, pressed: nav.modo === "x", activo: nav.modo === "x", off: h.x === 0, click: ir("x") }));
      badge.appendChild(el("span", "cc-xy-sep", "/"));
      badge.appendChild(botonXy("cc-xy-n", String(h.y), { aria: h.y + " encargadas o recibidas hoy", title: h.y + " encargadas o recibidas hoy · pulsa para recorrerlas", toggle: true, pressed: nav.modo === "y", activo: nav.modo === "y", off: h.y === 0, click: ir("y") }));
      badge.appendChild(botonXy("cc-xy-par", ")", { aria: "Misión siguiente", title: "Misión siguiente", off: !nav.modo || !nav.haySig, click: ir("sig") }));
      nom.appendChild(badge);
      if (cero) art.className += " cc-cero";
    }
    quien.appendChild(nom);
    quien.appendChild(lineaCargo(v));
    if (v.hoy) {
      quien.appendChild(el("div", "cc-xy-hint", "cerradas / recibidas o declaradas hoy"));
      if (nav.pos) quien.appendChild(el("div", "cc-xy-pos", nav.pos));
    }
    cab.appendChild(quien);
    var titLuz = v.luz === "amarillo" ? "Trabajando · tarea declarada o encargo en curso"
      : v.luz === "verde" ? "Disponible · el grupo está en vivo y este consejero está libre"
      : "Apagado · el grupo no tiene Grok Bot abierto ni señal de vida reciente";
    var led = el("span", "cc-led"); led.title = titLuz; led.setAttribute("aria-label", titLuz);
    cab.appendChild(led);
    art.appendChild(cab);

    var a = v.ahora, u = v.ultimo, ahoraS = Math.floor(Date.now() / 1000);
    var vistaCap = v;
    if (nav.item) {
      // Con (x/y) activo, Último + Encargo/Resultado enseñan esa misión (número, título, horas).
      bloqueMision(art, nav.item, nav.modo === "x" ? "Finalizada" : "Encargada o recibida", ahoraS);
      vistaCap = { nombre: v.nombre, capturas: (nav.item.capturas || { encargo: null, resultado: null }) };
    } else if (a) {
      // «AHORA» solo si hay una tarea declarada por el propio consejero hace menos de 30 min.
      art.appendChild(el("p", "cc-etq", "Ahora"));
      art.appendChild(el("p", "cc-ahora", a.texto));
      var sub = ["declarado " + (CE.edad(ahoraS - a.ts) || SIN)];
      if (a.encargo) sub.push("#" + a.encargo);
      sub.push(a.fuente);
      art.appendChild(el("p", "cc-ahora-sub", sub.join(" · ")));
    } else if (u) {
      art.appendChild(el("p", "cc-etq", "Último"));
      art.appendChild(el("p", "cc-ahora cc-ultimo", u.texto));
      var sub2 = [(CE.fecha(u.ts) || SIN) + " (" + (CE.edad(ahoraS - u.ts) || SIN) + ")"];
      if (u.encargo) sub2.push("#" + u.encargo);
      sub2.push(u.fuente);
      art.appendChild(el("p", "cc-ahora-sub", sub2.join(" · ")));
    } else {
      art.appendChild(el("p", "cc-etq", "Último"));
      art.appendChild(el("p", "cc-ahora cc-sin", "Sin declarar"));
    }

    var dl = el("dl", "cc-datos");
    filaDato(dl, "Máquina", v.maquina, !v.maquina);
    filaDato(dl, "Grok Bot abierto en", v.appsAbiertas.length ? v.appsAbiertas.join(" · ") : null, !v.appsAbiertas.length);
    filaDato(dl, "Último latido", v.ultimoLatidoEdad, !v.ultimoLatidoEdad);
    filaDato(dl, "Hechas hoy", v.hoy ? (v.hoy.x + "/" + v.hoy.y) : (v.hechasHoy != null ? String(v.hechasHoy) : null), !v.hoy && v.hechasHoy == null);
    filaDato(dl, "Abiertos", v.abiertos != null ? v.abiertos + (v.bloqueados ? " · " + v.bloqueados + " bloqueado" + (v.bloqueados > 1 ? "s" : "") : "") : null, v.abiertos == null);
    var resEnt = datos.entrenos && datos.entrenos[slugCons(v.persona)];
    var dtE = el("dt", "", "Entrenos");
    var ddE = el("dd", resEnt ? "" : "cc-sin");
    var linkE = document.createElement("a");
    linkE.href = "/consejero.html?p=" + encodeURIComponent(slugCons(v.persona)) + "#entrenos";
    linkE.style.color = "inherit";
    linkE.style.textDecoration = "underline";
    linkE.textContent = resEnt
      ? (resEnt.total + (resEnt.total === 1 ? " entreno" : " entrenos") + (resEnt.ultimoEn ? " · " + fmtFechaMadrid(resEnt.ultimoEn) : "") + (resEnt.ultimoExpertise ? " · " + resEnt.ultimoExpertise : ""))
      : "Sin entrenos · ver ficha";
    ddE.appendChild(linkE);
    dl.appendChild(dtE); dl.appendChild(ddE);
    var resEst = datos.estilo && datos.estilo[slugCons(v.persona)];
    var dtS = el("dt", "", "Estilo");
    var ddS = el("dd", resEst && resEst.totalLecciones ? "" : "cc-sin");
    var linkS = document.createElement("a");
    linkS.href = "/consejero.html?p=" + encodeURIComponent(slugCons(v.persona)) + "#estilo";
    linkS.style.color = "inherit";
    linkS.style.textDecoration = "underline";
    linkS.textContent = resEst
      ? ("v" + resEst.version + (resEst.totalLecciones ? " · " + resEst.totalLecciones + (resEst.totalLecciones === 1 ? " lección" : " lecciones") : " · semilla") + (resEst.actualizadoEn && resEst.version > 1 ? " · " + fmtFechaMadrid(resEst.actualizadoEn) : ""))
      : "v1 · ver guía";
    ddS.appendChild(linkS);
    dl.appendChild(dtS); dl.appendChild(ddS);
    art.appendChild(dl);
    if (v.abiertosRecientes.length) {
      var ul2 = el("ul", "cc-abiertos");
      v.abiertosRecientes.forEach(function (o) {
        var li = el("li", "", (o.etiqueta || "#" + o.encargo) + " · " + o.estado + " · " + (CE.edad(ahoraS - o.ts) || SIN) + " · " + o.titulo);
        ul2.appendChild(li);
      });
      art.appendChild(ul2);
    }

    art.appendChild(casillasCaptura(vistaCap, sinLectura, ahoraS));

    var lista = CE.filtrar(v.historico, q);
    var det = el("details", "cc-hist");
    det.dataset.persona = v.persona;
    if (abiertos[v.persona] || q) det.open = true;
    det.addEventListener("toggle", function () { abiertos[v.persona] = det.open; });
    var sm = el("summary", "", "Histórico · " + lista.length + (q ? " de " + v.historico.length : "") + (v.conProof ? " · " + v.conProof + " con proof of play" : ""));
    det.appendChild(sm);
    if (!lista.length) det.appendChild(el("p", "cc-sin", v.historico.length ? "Nada coincide con la búsqueda" : "Sin histórico · " + SIN));
    else { var ul = el("ul", "cc-hl"); lista.forEach(function (e) { ul.appendChild(lineaHistorico(e, sinLectura)); }); det.appendChild(ul); }
    art.appendChild(det);
    return art;
  }

  function pintar() {
    var cont = $("cons"), nota = $("cons-nota"), lect = $("cons-lectura");
    var api = datos.api, ahoraS = Math.floor(Date.now() / 1000);
    cont.textContent = "";
    if (!api || !Array.isArray(api.consejeros)) {
      cont.appendChild(el("p", "cons-vacio", "No se puede leer a los consejeros ahora mismo · " + SIN));
      nota.hidden = false; nota.textContent = "Si la página pide sesión, entra con tu cuenta de admira.live y recarga.";
      lect.textContent = "sin lectura";
      return;
    }
    var flota = datos.flota || null;
    var tarjetasFlota = (flota && flota.tarjetas) || [];
    var grupo = grupoActivo();
    var lista = api.consejeros.filter(function (f) { return (f.grupo || "leyendas") === grupo; });
    var vistas = lista.map(function (f) { return CE.vista(f, CE.tarjetaDe(tarjetasFlota, f.persona), ahoraS); });
    var est = CE.estadoGrupo(vistas, flota, grupo, ahoraS);
    vistas.forEach(function (v) { v.luz = CE.luzTarjeta(est, v, ahoraS); });
    if (!vistas.length) cont.appendChild(el("p", "cons-vacio", "Sin consejeros en este grupo · " + SIN));
    vistas.forEach(function (v) { cont.appendChild(tarjeta(v, api.sin_detalle === -1)); });
    var hora = api.hora ? new Date(api.hora).toLocaleTimeString("es-ES", { timeZone: "Europe/Madrid", hour: "2-digit", minute: "2-digit" }) : null;
    var g = $("cons-grupo");
    if (g) {
      g.className = "cons-grupo cons-grupo-" + est.luz;
      g.textContent = "";
      var ledG = el("span", "cons-grupo-led");
      ledG.title = est.luz === "verde" ? "Grupo en vivo" : "Grupo apagado";
      g.appendChild(ledG);
      g.appendChild(document.createTextNode(est.rotulo));
    }
    lect.textContent = est.rotulo + " · qué hacen ahora y su histórico · leído a las " + (hora || SIN) + " (hora de Madrid)";
    armarConmutador();
    var avisos = [];
    if (api.sin_bandeja) avisos.push("la bandeja de " + api.sin_bandeja + " agente(s) no respondió");
    if (!api.latido_ok) avisos.push("el latido de los consejeros no respondió");
    if (api.presencia_ok === false) avisos.push("el estado declarado de los consejeros no respondió");
    if (!datos.flota) avisos.push("la flota no respondió: máquina y abiertos salen «sin dato»");
    nota.hidden = !avisos.length; nota.textContent = avisos.length ? "Aviso: " + avisos.join(" · ") + "." : "";
  }

  function pedir(url) {
    return fetch(url, { credentials: "same-origin", headers: { accept: "application/json" } })
      .then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
  }
  function cargar() {
    return Promise.all([pedir(API), pedir(FLOTA), pedir(API_ENTRENOS), pedir(API_ESTILO)]).then(function (r) {
      datos.api = r[0];
      datos.flota = r[1];
      datos.entrenos = (r[2] && r[2].ok && r[2].resumen) ? r[2].resumen : {};
      datos.estilo = (r[3] && r[3].ok && r[3].resumen) ? r[3].resumen : {};
      pintar();
    });
  }

  function buscador() {
    var cab = document.querySelector(".cons-sec .capa");
    if (!cab || $("cons-q")) return;
    var inp = el("input", "cons-q"); inp.id = "cons-q"; inp.type = "search"; inp.autocomplete = "off";
    inp.placeholder = "buscar en los históricos…"; inp.setAttribute("aria-label", "Buscar en el histórico de los consejeros");
    inp.addEventListener("input", function () { q = inp.value; pintar(); });
    cab.appendChild(inp);
  }

  armarConmutador();
  buscador();
  cargar();
  window.setInterval(cargar, CADA_MS);
})();
