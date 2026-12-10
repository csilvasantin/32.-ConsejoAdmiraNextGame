/* Mensajes privados entre consejeros. Los escribe el MCP. PRIVADO (19-10-2026): solo con la
   sesión Google autorizada de admira.live, vía /api/chat/entre-consejeros (nunca en abierto).
   12-11-2026: locuta cada mensaje NUEVO entre consejeros con la voz del remitente
   (AdmiraVoces). En la primera carga marca los ya existentes como oídos y no los relée.
   12-11-2026 (Carlos): la voz va activa por defecto (si estás en la página, quieres oír).
   Queda un control pequeño para silenciar, recordado en localStorage. En Chrome se
   desbloquea el audio en el primer gesto (pointerdown/keydown/touchstart). También
   locuta las respuestas NUEVAS del consejero en el hilo #hilo (nunca el histórico).
   12-11-2026: un solo turno de voz en toda la sala (lock /api/chat/turno-voz).
   Si /sala-voz está abierta, esta página se calla en los mensajes entre consejeros
   (los dicen las pantallas) y respeta el mismo turno para el hilo. */
(function (root) {
  "use strict";
  var NOMBRE = { Huang: "Jensen Huang", Musk: "Elon Musk", Lucas: "George Lucas", Jobs: "Steve Jobs", Wozniak: "Steve Wozniak", Disney: "Walt Disney", Y: "Y" };
  var LS_OIDOS = "admira_entre_oidos_v1";
  var LS_HILO = "admira_hilo_oidos_v1";
  var LS_VOZ = "admira_entre_voz_v1";
  var MAX_OIDOS = 200;
  var ENTRE_SONDEO_MS = 1000; // frase visible ~ a la vez que la voz (Carlos, 12-11-2026)

  function nombre(s) { return NOMBRE[s] || s; }
  function textoDe(m) {
    if (!m) return "";
    var t = m.texto != null && String(m.texto).trim() !== "" ? m.texto : m.resumen;
    return String(t == null ? "" : t).trim();
  }
  var PREFIJO_DIRECTO = /^(?:🔴\s*)?(?:EN\s+DIRECTO)\s*[:.\-–—]?\s*/i;
  function textoFraseVisible(texto) {
    var t = String(texto == null ? "" : texto).trim();
    return t.replace(PREFIJO_DIRECTO, "").trim();
  }
  function esFraseDirecto(texto, mensaje) {
    if (mensaje && (mensaje.directo === true || mensaje.en_directo === true || mensaje.vivo === true || mensaje.live === true)) return true;
    return PREFIJO_DIRECTO.test(String(texto == null ? "" : texto).trim());
  }
  function horaMadrid(fecha) {
    var d;
    if (fecha == null || fecha === "") d = new Date();
    else d = fecha instanceof Date ? fecha : new Date(fecha);
    if (!(d instanceof Date) || isNaN(d.getTime()) || d.getTime() <= 0) return "";
    var parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Europe/Madrid",
      hour: "2-digit", minute: "2-digit", second: "2-digit",
      hourCycle: "h23"
    }).formatToParts(d);
    function get(t) {
      for (var i = 0; i < parts.length; i++) if (parts[i].type === t) return parts[i].value;
      return "00";
    }
    return get("hour") + ":" + get("minute") + ":" + get("second");
  }
  function idDe(m) {
    if (!m) return "";
    if (m.id != null && String(m.id) !== "") return String(m.id);
    return [m.de || "", m.para || "", m.hora || "", textoDe(m)].join("\0");
  }
  function esAgente(m) { return !!(m && (m.de_tipo === "agente" || m.para_tipo === "agente")); }
  function esEntrante(m, silla) { return !!(m && silla && m.de !== silla); }
  // 12-11-2026 11:36 Madrid: solo locutan consejeros reales, nunca sistema/Carlos/avisos.
  var SILENCIO_ROLES = { carlos: 1, user: 1, sistema: 1, system: 1, status: 1, encargo: 1, aviso: 1, latido: 1 };
  function claveConsejero(s) {
    var k = String(s || "").trim();
    if (!k || SILENCIO_ROLES[k.toLowerCase()]) return "";
    if (NOMBRE[k]) return NOMBRE[k];
    var keys = Object.keys(NOMBRE);
    for (var i = 0; i < keys.length; i++) if (keys[i].toLowerCase() === k.toLowerCase()) return NOMBRE[keys[i]];
    for (var j = 0; j < keys.length; j++) if (String(NOMBRE[keys[j]]).toLowerCase() === k.toLowerCase()) return NOMBRE[keys[j]];
    if (root.AdmiraVoces && typeof root.AdmiraVoces.casting === "function") {
      var c = root.AdmiraVoces.casting(k);
      if (c) return c.persona;
    }
    return "";
  }
  function esConsejero(s) { return !!claveConsejero(s); }

  function leerOidos(silla, store) {
    var ls = store || (root.localStorage || null);
    if (!ls || !silla) return [];
    try {
      var d = JSON.parse(ls.getItem(LS_OIDOS) || "{}") || {};
      return Array.isArray(d[silla]) ? d[silla].map(String) : [];
    } catch (e) { return []; }
  }
  function escribirOidos(silla, ids, store) {
    var ls = store || (root.localStorage || null);
    if (!ls || !silla) return [];
    var uniq = [], seen = {};
    (ids || []).forEach(function (id) {
      id = String(id || "");
      if (!id || seen[id]) return;
      seen[id] = 1; uniq.push(id);
    });
    if (uniq.length > MAX_OIDOS) uniq = uniq.slice(-MAX_OIDOS);
    try {
      var d = {};
      try { d = JSON.parse(ls.getItem(LS_OIDOS) || "{}") || {}; } catch (e) { d = {}; }
      d[silla] = uniq;
      ls.setItem(LS_OIDOS, JSON.stringify(d));
    } catch (e) {}
    return uniq;
  }
  function marcarOidos(silla, msgs, store) {
    var ids = leerOidos(silla, store);
    var seen = {};
    ids.forEach(function (id) { seen[id] = 1; });
    (msgs || []).forEach(function (m) {
      var id = idDe(m);
      if (id && !seen[id]) { seen[id] = 1; ids.push(id); }
    });
    return escribirOidos(silla, ids, store);
  }
  function noOidos(silla, msgs, store) {
    var seen = {};
    leerOidos(silla, store).forEach(function (id) { seen[id] = 1; });
    return (msgs || []).filter(function (m) {
      var id = idDe(m);
      return id && !seen[id];
    });
  }
  function leerVozOn(store) {
    var ls = store || (root.localStorage || null);
    if (!ls) return true;
    try {
      var v = ls.getItem(LS_VOZ);
      if (v === "off") return false;
    } catch (e) {}
    return true;
  }
  function escribirVozOn(on, store) {
    var ls = store || (root.localStorage || null);
    if (!ls) return !!on;
    try { ls.setItem(LS_VOZ, on ? "on" : "off"); } catch (e) {}
    return !!on;
  }
  function leerOidosEn(clave, silla, store) {
    var ls = store || (root.localStorage || null);
    if (!ls || !silla) return [];
    try {
      var d = JSON.parse(ls.getItem(clave) || "{}") || {};
      return Array.isArray(d[silla]) ? d[silla].map(String) : [];
    } catch (e) { return []; }
  }
  function escribirOidosEn(clave, silla, ids, store) {
    var ls = store || (root.localStorage || null);
    if (!ls || !silla) return [];
    var uniq = [], seen = {};
    (ids || []).forEach(function (id) {
      id = String(id || "");
      if (!id || seen[id]) return;
      seen[id] = 1; uniq.push(id);
    });
    if (uniq.length > MAX_OIDOS) uniq = uniq.slice(-MAX_OIDOS);
    try {
      var d = {};
      try { d = JSON.parse(ls.getItem(clave) || "{}") || {}; } catch (e) { d = {}; }
      d[silla] = uniq;
      ls.setItem(clave, JSON.stringify(d));
    } catch (e) {}
    return uniq;
  }
  function marcarOidosEn(clave, silla, msgs, store, idFn) {
    idFn = idFn || idDe;
    var ids = leerOidosEn(clave, silla, store);
    var seen = {};
    ids.forEach(function (id) { seen[id] = 1; });
    (msgs || []).forEach(function (m) {
      var id = idFn(m);
      if (id && !seen[id]) { seen[id] = 1; ids.push(id); }
    });
    return escribirOidosEn(clave, silla, ids, store);
  }
  function noOidosEn(clave, silla, msgs, store, idFn) {
    idFn = idFn || idDe;
    var seen = {};
    leerOidosEn(clave, silla, store).forEach(function (id) { seen[id] = 1; });
    return (msgs || []).filter(function (m) {
      var id = idFn(m);
      return id && !seen[id];
    });
  }
  function textoHilo(t) { return String((t && t.texto) || "").trim(); }
  function idHilo(t) {
    if (!t) return "";
    if (t.id != null && String(t.id) !== "") return String(t.id);
    return ["hilo", t.rol || "", t.ts || "", textoHilo(t)].join("\0");
  }
  function esTurnoConsejero(t, silla) {
    if (!t || !t.rol || !textoHilo(t)) return false;
    var rol = String(t.rol).trim();
    if (SILENCIO_ROLES[rol.toLowerCase()]) return false;
    if (esConsejero(rol)) return true;
    if (rol.toLowerCase() === "persona" && esConsejero(silla)) return true;
    return false;
  }
  function iniciarOidosHilo(silla, turnos, store) {
    marcarOidosEn(LS_HILO, silla, turnos, store, idHilo);
    return [];
  }
  function pendientesHiloDeLocutar(silla, turnos, store) {
    var vistos = noOidosEn(LS_HILO, silla, turnos, store, idHilo);
    marcarOidosEn(LS_HILO, silla, vistos, store, idHilo);
    return vistos.filter(function (t) { return esTurnoConsejero(t, silla); }).map(function (t) {
      return { id: idHilo(t), de: t.rol, persona: nombre(silla), texto: textoHilo(t), fuente: "chat-hilo" };
    });
  }
  // Primera carga de una visita: todos los que ya están en la bandeja se marcan oídos y no se locutan.
  function iniciarOidos(silla, msgs, store) {
    marcarOidos(silla, msgs, store);
    return [];
  }
  // Mensajes entre consejeros, entrantes y aún no oídos. Los reclama (quedan oídos) para no repetirlos en el siguiente sondeo.
  function pendientesDeLocutar(silla, msgs, store) {
    var vistos = noOidos(silla, msgs, store);
    marcarOidos(silla, vistos, store);
    return vistos.filter(function (m) {
      return !esAgente(m) && esEntrante(m, silla) && textoDe(m) && esConsejero(m.de);
    }).map(function (m) {
      return { id: idDe(m), de: m.de, persona: nombre(m.de), texto: textoFraseVisible(textoDe(m)), fuente: "chat-entre" };
    });
  }
  // Etiqueta corta pedida por Carlos: «Jobs → Elon», no «Musk».
  var CORTO = { Jobs: "Jobs", Musk: "Elon", Huang: "Jensen", Wozniak: "Woz", Disney: "Disney", Lucas: "Lucas", Y: "Y" };
  function cortoDe(s) { return CORTO[s] || String(s || ""); }
  function etiqueta(m) {
    if (!m) return "";
    var h = typeof hablanteDe === "function" ? hablanteDe(m) : (m.de || "");
    var p = typeof interlocutorDe === "function" ? interlocutorDe(m) : (m.para || "");
    return cortoDe(h || m.de) + " → " + cortoDe(p || m.para);
  }
  function tsDe(m) { return Date.parse((m && (m.hora || m.ts)) || 0) || 0; }
  // Portada: Carlos oye ambos sentidos (Jobs→Elon y Elon→Jobs), no solo los entrantes.
  function pendientesTranscripcion(silla, msgs, store) {
    var vistos = noOidos(silla, msgs, store);
    marcarOidos(silla, vistos, store);
    return vistos.filter(function (m) {
      return !esAgente(m) && textoDe(m) && (m.de === silla || m.para === silla) && esConsejero(m.de);
    }).map(function (m) {
      return { id: idDe(m), de: m.de, persona: nombre(m.de), texto: textoFraseVisible(textoDe(m)), etiqueta: etiqueta(m) };
    });
  }
  // Intercala turnos del hilo de esta visita con la transcripción entre consejeros, por hora.
  function mergePorHora(hilos, entres) {
    var items = [];
    (hilos || []).forEach(function (t) { items.push({ tipo: "hilo", ts: Date.parse((t && t.ts) || 0) || 0, t: t }); });
    (entres || []).forEach(function (m) { items.push({ tipo: "entre", ts: tsDe(m), m: m }); });
    items.sort(function (a, b) { return a.ts - b.ts || (a.tipo === b.tipo ? 0 : a.tipo === "entre" ? -1 : 1); });
    return items;
  }


  var COLOR_CONSEJERO = { Musk: "#39f", Jobs: "#f93", Huang: "#76b900", Wozniak: "#4ec3e0", Disney: "#e23d28", Lucas: "#f5c518", Cook: "#a2aaad", Buffett: "#c5a000", Rams: "#c65d3a", Schultz: "#00704a", Ive: "#8aa0b3", Shotwell: "#ee6524", Murati: "#9b7dff", Porat: "#3db8c5", Lasseter: "#ff8ec6", Silva: "#5cc8ff", Reynolds: "#e23b4c", Y: "#e8e8e8" };
  var SILLA_DE = { jobs: "Jobs", stevejobs: "Jobs", musk: "Musk", elonmusk: "Musk", elon: "Musk", huang: "Huang", jensenhuang: "Huang", jensen: "Huang", wozniak: "Wozniak", woz: "Wozniak", stevewozniak: "Wozniak", disney: "Disney", waltdisney: "Disney", walt: "Disney", lucas: "Lucas", georgelucas: "Lucas", george: "Lucas", cook: "Cook", timcook: "Cook", tim: "Cook", buffett: "Buffett", warrenbuffett: "Buffett", warren: "Buffett", rams: "Rams", dieterrams: "Rams", dieter: "Rams", schultz: "Schultz", howardschultz: "Schultz", howard: "Schultz", ive: "Ive", jonyive: "Ive", jony: "Ive", shotwell: "Shotwell", gwynneshotwell: "Shotwell", gwynne: "Shotwell", murati: "Murati", miramurati: "Murati", mira: "Murati", porat: "Porat", ruthporat: "Porat", ruth: "Porat", lasseter: "Lasseter", johnlasseter: "Lasseter", john: "Lasseter", silva: "Silva", carlossilva: "Silva", csilva: "Silva", reynolds: "Reynolds", ryanreynolds: "Reynolds", ryan: "Reynolds", y: "Y" };
  function sillaDe(s) {
    var raw = String(s || "").trim();
    var k = raw.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "");
    if (SILLA_DE[k]) return SILLA_DE[k];
    if (NOMBRE[raw]) return raw;
    return "";
  }
  function colorDe(s) { var k = sillaDe(s); return (k && COLOR_CONSEJERO[k]) || "#d0d0d0"; }
  function detectarHablante(texto) {
    var t = textoFraseVisible(texto);
    if (!t) return "";
    var soy = t.match(/\bsoy\s+([^.,;:!?]+)/i);
    if (soy) { var a = sillaDe(soy[1].trim()); if (a) return a; }
    var et = t.match(/^([A-Za-zÁÉÍÓÚÜÑáéíóúüñ]+(?:\s+[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]+){0,3})\s*:\s/);
    if (et) { var b = sillaDe(et[1].trim()); if (b) return b; }
    return "";
  }
  function hablanteDe(m) { return detectarHablante(textoDe(m)) || sillaDe(m && m.de) || ""; }
  function interlocutorDe(m) {
    var h = hablanteDe(m), de = sillaDe(m && m.de), para = sillaDe(m && m.para);
    if (para && para !== h) return para;
    if (de && de !== h) return de;
    return para || de || "";
  }
  function parClave(m) {
    var s = [], seen = {};
    [hablanteDe(m), sillaDe(m && m.de), sillaDe(m && m.para)].forEach(function (x) {
      if (x && !seen[x] && (SILLA_DE[String(x).toLowerCase()] || NOMBRE[x] || COLOR_CONSEJERO[x])) { seen[x] = 1; s.push(x); }
    });
    s.sort();
    return s.length >= 2 ? s[0] + "|" + s[1] : (s[0] || "");
  }
  function esDialogoConsejeros(m) {
    if (!m || esAgente(m) || !textoFraseVisible(textoDe(m))) return false;
    var n = 0, seen = {};
    [hablanteDe(m), sillaDe(m.de), sillaDe(m.para)].forEach(function (x) {
      if (x && !seen[x] && (NOMBRE[x] || COLOR_CONSEJERO[x] || SILLA_DE[String(x).toLowerCase()])) { seen[x] = 1; n++; }
    });
    return n >= 2;
  }
  function fraseVista(m) {
    var h = hablanteDe(m);
    return { id: m && m.id, hablante: h, nombre: nombre(h) || h, corto: cortoDe(h), color: colorDe(h), hora: horaMadrid(tsDe(m)), texto: textoFraseVisible(textoDe(m)), directo: esFraseDirecto(textoDe(m), m), para: interlocutorDe(m), mensaje: m };
  }
  function cerrarGrupo(g) {
    if (!g) return g;
    g.horaDesde = horaMadrid(g.desde); g.horaHasta = horaMadrid(g.hasta);
    g.titulo = String(g.par || "").split("|").filter(Boolean).map(cortoDe).join(" ↔ ");
    g.frases = (g.mensajes || []).map(fraseVista);
    return g;
  }
  function agruparConversaciones(mensajes) {
    var grupos = [];
    (mensajes || []).forEach(function (m) {
      if (!esDialogoConsejeros(m)) {
        if (m) grupos.push({ tipo: "suelto", mensajes: [m], frases: [fraseVista(m)] });
        return;
      }
      var par = parClave(m), last = grupos[grupos.length - 1], ts = tsDe(m);
      if (last && last.tipo === "grupo" && last.par === par) {
        last.mensajes.push(m); if (ts) last.hasta = ts;
      } else grupos.push({ tipo: "grupo", par: par, mensajes: [m], desde: ts, hasta: ts });
    });
    return grupos.map(function (g) { return g.tipo === "grupo" ? cerrarGrupo(g) : g; });
  }
  function agruparMix(mix) {
    var out = [];
    (mix || []).forEach(function (it) {
      if (!it || it.tipo !== "entre" || !esDialogoConsejeros(it.m)) { out.push(it); return; }
      var par = parClave(it.m), last = out[out.length - 1], ts = (it.ts != null ? it.ts : tsDe(it.m)) || 0;
      if (last && last.tipo === "grupo" && last.par === par) {
        last.mensajes.push(it.m); if (ts) last.hasta = ts;
      } else out.push({ tipo: "grupo", par: par, mensajes: [it.m], desde: ts, hasta: ts, ts: ts });
    });
    return out.map(function (it) { return it && it.tipo === "grupo" ? cerrarGrupo(it) : it; });
  }

  var api = {
    ENTRE_SONDEO_MS: ENTRE_SONDEO_MS,
    NOMBRE: NOMBRE, LS_OIDOS: LS_OIDOS, LS_HILO: LS_HILO, LS_VOZ: LS_VOZ, CORTO: CORTO,
    textoDe: textoDe, textoFraseVisible: textoFraseVisible, esFraseDirecto: esFraseDirecto, horaMadrid: horaMadrid, idDe: idDe, esAgente: esAgente, esEntrante: esEntrante,
    leerOidos: leerOidos, escribirOidos: escribirOidos, marcarOidos: marcarOidos,
    noOidos: noOidos, iniciarOidos: iniciarOidos, pendientesDeLocutar: pendientesDeLocutar,
    pendientesTranscripcion: pendientesTranscripcion, etiqueta: etiqueta,
    tsDe: tsDe, mergePorHora: mergePorHora, nombre: nombre, cortoDe: cortoDe,
    sillaDe: sillaDe, colorDe: colorDe, colorConsejero: COLOR_CONSEJERO, detectarHablante: detectarHablante, hablanteDe: hablanteDe, interlocutorDe: interlocutorDe, parClave: parClave, esDialogoConsejeros: esDialogoConsejeros, fraseVista: fraseVista, agruparConversaciones: agruparConversaciones, agruparMix: agruparMix,
    leerVozOn: leerVozOn, escribirVozOn: escribirVozOn, idHilo: idHilo,
    textoHilo: textoHilo, esTurnoConsejero: esTurnoConsejero, esConsejero: esConsejero, claveConsejero: claveConsejero,
    iniciarOidosHilo: iniciarOidosHilo, pendientesHiloDeLocutar: pendientesHiloDeLocutar
  };
  root.AdmiraEntreVoces = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;

  var doc = root.document;
  if (!doc) return;
  var sec = doc.getElementById("entre-consejeros");
  if (!sec) return;
  var silla = sec.getAttribute("data-silla") || "";
  // Las seis líneas directas arrancan con voz en cada visita, sin cambiar la preferencia de la portada.
  var vozPorVisita = sec.getAttribute("data-voz-inicial") === "on";
  var lista = doc.getElementById("entre-lista");
  var estilo = doc.createElement("style");
  estilo.textContent = "#entre-consejeros .turno.otro{margin-right:auto;align-items:flex-start}#entre-consejeros .turno.otro .burbuja{background:#3a2a22;border-bottom-left-radius:5px}#entre-consejeros .turno.persona{margin-left:auto;align-items:flex-end}#entre-activar-voz,#entre-voz-aviso{font-size:12px;margin-left:8px}#entre-voz-aviso{color:var(--suave,#8b96a5)}#entre-consejeros .entre-conv{border:2px solid #8b5a14;border-radius:16px;background:#16110a;padding:14px 16px;margin:12px 0;max-width:100%}#entre-consejeros .entre-conv-cab{display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;font:650 14px/1.3 system-ui,sans-serif;color:#f0e2c0;font-variant-numeric:tabular-nums;margin-bottom:12px;padding-bottom:8px;border-bottom:1px solid #8b5a14}#entre-consejeros .entre-conv-frase{display:grid;grid-template-columns:auto auto 1fr;gap:4px 12px;align-items:baseline;margin:10px 0}#entre-consejeros .entre-conv-hora{font:700 15px/1.35 system-ui,sans-serif;font-variant-numeric:tabular-nums;letter-spacing:.04em;white-space:nowrap}#entre-consejeros .entre-conv-quien{font:700 14px/1.35 system-ui,sans-serif;white-space:nowrap}#entre-consejeros .entre-conv-texto{margin:0;color:#f3e6c0;font:15px/1.45 system-ui,sans-serif;white-space:pre-wrap;overflow-wrap:anywhere}#entre-consejeros .entre-conv-directo{display:inline-block;margin-right:8px;font:700 10px/1.2 system-ui,sans-serif;letter-spacing:.06em;color:#3ee0c0}";
  doc.head.appendChild(estilo);
  // 19-10-2026: también mensajes con agentes de la flota; filtro Todos / Consejeros / Agentes.
  var filtro = "todos", ultimos = [], ultPend = 0, oidosListos = false, hiloListos = false, vozOn = vozPorVisita || leerVozOn(), vozDesbloqueada = false, hablando = false, pendiente = null;
  var cancelacionVoz = 0;
  var barra = doc.createElement("div");
  barra.id = "entre-filtro";
  barra.className = "meta";
  [["todos", "Todos"], ["consejeros", "Entre consejeros"], ["agentes", "Con agentes"]].forEach(function (f) {
    var b = doc.createElement("button");
    b.type = "button"; b.className = "enlace"; b.textContent = f[1]; b.setAttribute("data-filtro", f[0]);
    b.setAttribute("aria-pressed", f[0] === filtro ? "true" : "false");
    b.addEventListener("click", function () {
      filtro = f[0];
      Array.prototype.forEach.call(barra.querySelectorAll("[data-filtro]"), function (x) { x.setAttribute("aria-pressed", x.getAttribute("data-filtro") === filtro ? "true" : "false"); });
      pintar(ultimos, ultPend);
    });
    barra.appendChild(b); barra.appendChild(doc.createTextNode(" "));
  });
  function vozDisponible() {
    return !!(root.AdmiraVoces && typeof root.AdmiraVoces.speak === "function" && root.AdmiraVoces.supported && root.AdmiraVoces.supported());
  }
  var btnVoz = doc.createElement("button");
  btnVoz.type = "button";
  btnVoz.id = "entre-activar-voz";
  btnVoz.className = "enlace";
  btnVoz.textContent = vozOn ? "Silenciar voz" : "Activar voz";
  btnVoz.title = "La voz empieza activa. Puedes silenciarla; los mensajes siguen visibles.";
  btnVoz.hidden = true;
  var avisoVoz = doc.createElement("span");
  avisoVoz.id = "entre-voz-aviso";
  avisoVoz.setAttribute("role", "status");
  barra.appendChild(btnVoz);
  barra.appendChild(avisoVoz);
  function pintarVoz() {
    var privado = vozPorVisita && !jwt();
    avisoVoz.hidden = privado;
    if (privado) {
      btnVoz.hidden = true;
      avisoVoz.textContent = "";
      return;
    }
    if (!vozDisponible()) {
      btnVoz.hidden = true;
      avisoVoz.textContent = root.AdmiraVoces ? " Este navegador no tiene síntesis de voz." : "";
      return;
    }
    btnVoz.hidden = false;
    btnVoz.textContent = vozOn ? "Silenciar voz" : "Activar voz";
    avisoVoz.textContent = vozOn ? " Voz activa: los mensajes nuevos se oyen con la voz del remitente." : " Voz silenciada.";
  }
  function callarVoz() {
    try { if (root.AdmiraVoces && typeof root.AdmiraVoces.stop === "function") root.AdmiraVoces.stop(); } catch (e) {}
    try { if (root.speechSynthesis) root.speechSynthesis.cancel(); } catch (e) {}
  }
  function credencialTurno() {
    try { return jwt(); } catch (e) { return ""; }
  }
  function locutarUno(x) {
    if (hablando || !vozOn || !x) return;
    if (!root.AdmiraVoces || typeof root.AdmiraVoces.speak !== "function") return;
    hablando = true;
    pendiente = null;
    var T = root.AdmiraVozTurno;
    var ticket = null;
    var cancelacion = cancelacionVoz;
    var terminar = function () {
      if (ticket && ticket.liberar) try { ticket.liberar(); } catch (e) {}
      if (cancelacion === cancelacionVoz) hablando = false;
      // No encadenar otra lectura: el siguiente mensaje espera a un sondeo nuevo.
    };
    var decir = function () {
      // El turno puede llegar después de silenciar, salir de la página o perder la sesión.
      if (cancelacion !== cancelacionVoz || !vozOn || (vozPorVisita && !jwt())) { terminar(); return; }
      // Solo voces de consejeros (nunca la genérica del sistema).
      if (typeof esConsejero === "function" && !esConsejero(x.persona) && !esConsejero(x.de)) { terminar(); return; }
      var ok = root.AdmiraVoces.speak(x.persona, x.texto, {
        onend: terminar,
        onerror: terminar
      });
      if (!ok) terminar();
    };
    if (T && typeof T.aguardarTurno === "function") {
      T.aguardarTurno({
        mensajeId: x.id,
        texto: x.texto,
        fuente: x.fuente || "chat-entre",
        prioridad: "consejero",
        silencioSiSala: (x.fuente || "chat-entre") === "chat-entre",
        credencial: credencialTurno(),
        onPerdido: callarVoz
      }).then(function (t) {
        ticket = t;
        if (!t || !t.concedido) { if (cancelacion === cancelacionVoz) hablando = false; return; }
        decir();
      }).catch(function () { if (cancelacion === cancelacionVoz) hablando = false; });
      return;
    }
    decir();
  }
  function encolarUno(item) {
    if (!item) return;
    pendiente = item;
    if (!hablando && vozOn) {
      var x = pendiente;
      pendiente = null;
      locutarUno(x);
    }
  }
  function pararPagina() {
    cancelacionVoz++;
    pendiente = null;
    hablando = false;
    callarVoz();
  }
  function despertarMotorVoz() {
    try {
      if (root.speechSynthesis && typeof root.speechSynthesis.getVoices === "function") root.speechSynthesis.getVoices();
    } catch (e) {}
  }
  function desbloquearAudio() {
    if (!vozOn) return;
    // No locutar un espacio a volumen 0: en Chrome/macOS suena un clic o acople
    // aunque no se diga nada, y al cancelarlo al arrancar la frase real empeora.
    // El primer speak() real en el mismo gesto ya desbloquea la síntesis.
    try { despertarMotorVoz(); vozDesbloqueada = true; } catch (e) {}
    if (pendiente) encolarUno(pendiente);
  }
  function activarVoz() {
    vozOn = vozPorVisita ? true : escribirVozOn(true);
    pintarVoz();
    desbloquearAudio();
  }
  function silenciarVoz() {
    vozOn = vozPorVisita ? false : escribirVozOn(false);
    pararPagina();
    pintarVoz();
  }
  function alternarVoz() { if (vozOn) silenciarVoz(); else activarVoz(); }
  function gestoDesbloqueo() {
    if (!vozOn) return;
    desbloquearAudio();
    root.removeEventListener("pointerdown", gestoDesbloqueo, true);
    root.removeEventListener("keydown", gestoDesbloqueo, true);
    root.removeEventListener("touchstart", gestoDesbloqueo, true);
  }
  btnVoz.addEventListener("click", alternarVoz);
  root.addEventListener("pointerdown", gestoDesbloqueo, true);
  root.addEventListener("keydown", gestoDesbloqueo, true);
  root.addEventListener("touchstart", gestoDesbloqueo, true);
  root.addEventListener("pagehide", pararPagina, true);
  root.addEventListener("beforeunload", pararPagina, true);
  if (doc.addEventListener) {
    doc.addEventListener("visibilitychange", function () {
      if (doc.hidden || doc.visibilityState === "hidden") pararPagina();
    }, true);
  }
  pintarVoz();
  if (vozOn) desbloquearAudio();
  lista.parentNode.insertBefore(barra, lista);
  function conAgente(m) { return esAgente(m); }
  function pintar(msgs, pendientes) {
    ultimos = msgs; ultPend = pendientes;
    msgs = msgs.filter(function (m) { return filtro === "todos" || (filtro === "agentes" ? conAgente(m) : !conAgente(m)); });
    lista.replaceChildren();
    var estado = doc.createElement("p");
    estado.id = "entre-estado";
    estado.className = "meta";
    estado.textContent = pendientes ? (pendientes + " pendiente" + (pendientes === 1 ? "" : "s")) : "Nada pendiente";
    lista.appendChild(estado);
    if (!msgs.length) {
      var v = doc.createElement("p");
      v.id = "entre-vacio";
      v.textContent = "Aún no hay mensajes privados aquí.";
      lista.appendChild(v);
      return;
    }
    agruparConversaciones(msgs).forEach(function (g) {
      if (g.tipo === "grupo") {
        var box = doc.createElement("article");
        box.className = "entre-conv";
        var cab = doc.createElement("header");
        cab.className = "entre-conv-cab";
        var par = doc.createElement("span");
        par.textContent = g.titulo || "";
        var rango = doc.createElement("span");
        rango.textContent = (g.horaDesde || "") + (g.horaHasta ? " — " + g.horaHasta : "");
        cab.append(par, rango);
        box.appendChild(cab);
        (g.frases || []).forEach(function (f) {
          var fila = doc.createElement("div");
          fila.className = "entre-conv-frase";
          var horaEl = doc.createElement("span");
          horaEl.className = "entre-conv-hora";
          horaEl.textContent = f.hora || "";
          try { if (f.color) { (horaEl.style || (horaEl.style = {})).color = f.color; } } catch (e) {}
          var quien = doc.createElement("span");
          quien.className = "entre-conv-quien";
          quien.textContent = (f.corto || f.nombre || "") + (f.para ? " → " + cortoDe(f.para) : "");
          try { if (f.color) { (quien.style || (quien.style = {})).color = f.color; } } catch (e) {}
          var texto = doc.createElement("div");
          texto.className = "entre-conv-texto";
          if (f.directo) {
            var d = doc.createElement("span");
            d.className = "entre-conv-directo";
            d.textContent = "EN DIRECTO";
            texto.appendChild(d);
          }
          texto.appendChild(doc.createTextNode(f.texto || ""));
          fila.append(horaEl, quien, texto);
          box.appendChild(fila);
        });
        lista.appendChild(box);
        return;
      }
      var m = (g.mensajes && g.mensajes[0]) || g;
      var art = doc.createElement("article");
      art.className = "turno " + (m.de === silla ? "persona" : "otro");
      var b = doc.createElement("div");
      b.className = "burbuja";
      b.textContent = textoFraseVisible(textoDe(m) || m.texto || "");
      var meta = doc.createElement("div");
      meta.className = "meta";
      var hora = m.hora ? horaMadrid(m.hora) : "";
      var directo = esFraseDirecto(textoDe(m), m) ? " · EN DIRECTO" : "";
      var acuse = m.leido ? (" · leído" + (m.leido_en ? " " + horaMadrid(m.leido_en) : "")) : " · pendiente";
      var hab = hablanteDe(m);
      meta.textContent = nombre(hab || m.de) + (m.de_tipo === "agente" ? " (agente)" : "") + " → " + nombre(interlocutorDe(m) || m.para) + (m.para_tipo === "agente" ? " (agente)" : "") + " · " + (m.maquina || "") + (hora ? " · " + hora : "") + directo + acuse;
      if (hora) {
        var horaEl2 = doc.createElement("span");
        horaEl2.className = "entre-conv-hora";
        horaEl2.textContent = hora;
        try { (horaEl2.style || (horaEl2.style = {})).color = colorDe(hab || m.de); } catch (e) {}
        art.append(horaEl2);
      }
      art.append(b, meta);
      lista.appendChild(art);
    });
  }
  function locutarSiToca(msgs) {
    if (!silla) return;
    if (!oidosListos) { iniciarOidos(silla, msgs); oidosListos = true; pintarVoz(); return; }
    var nuevos = pendientesDeLocutar(silla, msgs);
    if (!nuevos.length) return;
    encolarUno(nuevos[nuevos.length - 1]);
    if (!vozOn) pintarVoz();
  }
  function locutarHiloSiToca(turnos) {
    if (!silla || !doc.getElementById("hilo")) return;
    if (!hiloListos) { iniciarOidosHilo(silla, turnos); hiloListos = true; return; }
    var nuevos = pendientesHiloDeLocutar(silla, turnos);
    if (!nuevos.length) return;
    encolarUno(nuevos[nuevos.length - 1]);
  }
  api.locutarHiloSiToca = locutarHiloSiToca;
  if (doc.getElementById("hilo") && root.fetch) {
    var fetchOrig = root.fetch.bind(root);
    root.fetch = function (url, opts) {
      var p = fetchOrig(url, opts);
      try {
        var u = typeof url === "string" ? url : (url && url.url) || "";
        if (/\/api\/chat\/hilo\b/.test(String(u))) {
          p.then(function (r) {
            if (!r || !r.ok) return;
            return r.clone().json().then(function (d) {
              if (d && d.ok && Array.isArray(d.turnos)) locutarHiloSiToca(d.turnos);
            }).catch(function () {});
          }).catch(function () {});
        }
      } catch (e) {}
      return p;
    };
  }
  function jwt() {
    var C = root.ChatHiloClient;
    try { return C && C.credencial ? C.credencial() : ""; } catch (e) { return ""; }
  }
  function cargar() {
    pintarVoz();
    var t = jwt();
    if (!t) {
      if (vozPorVisita) pararPagina();
      lista.textContent = "Privado: entra con tu cuenta de Google de admira.live para ver los mensajes entre consejeros.";
      return;
    }
    root.fetch("/api/chat/entre-consejeros?con=" + encodeURIComponent(silla), { cache: "no-store", headers: { Authorization: "Bearer " + t } })
      .then(function (r) {
        if (r.status === 401) { lista.textContent = "Tu sesión no está autorizada o ha caducado. Vuelve a entrar."; return null; }
        return r.json();
      })
      .then(function (d) {
        if (!d) return;
        var msgs = (d && d.mensajes) || [];
        pintar(msgs, Number(d && d.pendientes) || 0);
        locutarSiToca(msgs);
      })
      .catch(function () { lista.textContent = "No se ha podido leer la bandeja."; });
  }
  // r96: este script se carga antes que chat-hilo-client.js; la primera lectura espera a que exista.
  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", cargar); else cargar();
  setInterval(cargar, ENTRE_SONDEO_MS);
  root.addEventListener("chat-hilo-sesion", cargar); // r96: sesión larga restaurada en pestaña nueva

})(typeof window !== "undefined" ? window : globalThis);
