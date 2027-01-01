/*
 * admira-idioma.js — idioma de la interfaz de www.admira.live (castellano / inglés).
 *
 * Mismo contrato que el ⌘ EXPERTO · CLI de la suite (admiranext.com/suite/experto.js,
 * Carlos 5-oct-2026), que admira.live monta igual que las plataformas:
 *   · /idioma — sin argumento ALTERNA ESP↔ENG; /idioma ESP | ENG lo fija.
 *     Alias /language y el typo /languague. Acepta esp|eng|es|en|spa|spanish|español|
 *     castellano|english|inglés sin distinguir mayúsculas, separados o pegados
 *     (/idiomaESP, /languageENG, /language_eng).
 *   · La preferencia vive en localStorage «admiranext_expert_lang» (la clave de la suite,
 *     compartida con pixeria / admira.studio) y también en «xtanco_lang» (compatibilidad);
 *     la URL pasa a ?lang=es|en con replaceState (sin recargar) y <html lang> toma el idioma.
 *   · Una ?lang=es|en explícita en la URL manda en una visita nueva.
 *   · Avisa con el evento window «admira:languagechange» {detail:{lang}}; y escucha el
 *     «admiranext:lang» que emite experto.js, así /idioma en el dock de la suite traduce
 *     también la página.
 *   · La orden es local: no viaja al Consejo, a la flota ni a Telegram.
 *
 * Traducción declarativa: el castellano sigue siendo el texto del HTML; el inglés va en
 *   data-en (texto del elemento — ponlo en el nodo hoja, se sustituye su textContent),
 *   data-en-title, data-en-placeholder, data-en-aria-label.
 * La primera vez se guarda el original en data-es / data-es-*, así volver a ESP es exacto.
 * Lo que una página pinte por JS usa AdmiraIdioma.t(es, en) y escucha el evento.
 */
(function (root) {
  "use strict";
  // Una sola instancia por página (admira-bar.js y yk-frame.js pueden pedirlo los dos, 10-10-2026).
  if (root.AdmiraIdioma && typeof root.AdmiraIdioma.lang === "function") return;
  var KEY = "xtanco_lang";
  var EXPERT_KEY = "admiranext_expert_lang";
  var EVENT = "admira:languagechange";
  var VERBS = ["idioma", "language", "languague"];
  var ATTRS = ["title", "placeholder", "aria-label"];

  // ── Núcleo puro (sin DOM): lo prueban los tests ──
  // Mismo normalizador que experto.js: sin tildes ni signos, en minúsculas.
  function normalize(value) {
    var k = String(value == null ? "" : value).toLowerCase();
    try { k = k.normalize("NFD").replace(/[\u0300-\u036f]/g, ""); } catch (_) {}
    k = k.replace(/[^a-z]/g, "");
    if (/^(en|eng|english|ingles)$/.test(k)) return "en";
    if (/^(es|esp|spa|spanish|espanol|castellano)$/.test(k)) return "es";
    return null;
  }
  function langOf(value) { return String(value || "").toLowerCase().indexOf("en") === 0 ? "en" : "es"; }
  // «/idioma ENG», «/idiomaENG», «/languague eng», «/language_es»… → {verb, args}
  function parse(text) {
    var t = String(text == null ? "" : text).trim();
    var m = t.match(/^\/(idioma|languague|language)(?:[\s_-]*([\s\S]*))?$/i);
    if (m) return { verb: m[1].toLowerCase(), args: (m[2] || "").trim() };
    m = t.match(/^\/([a-z]+)(?:\s+([\s\S]*))?$/i);
    return m ? { verb: m[1].toLowerCase(), args: (m[2] || "").trim() } : null;
  }
  function usage(lang) {
    return lang === "en" ? "Use /idioma (toggle) or /idioma ESP (Spanish) | ENG (English)."
                         : "Usa /idioma (alterna) o /idioma ESP (castellano) | ENG (inglés).";
  }
  function message(lang) {
    return lang === "en" ? "Interface language: English." : "Idioma de la interfaz: castellano.";
  }
  // /arquitectura · /architecture (Carlos, 9-oct-2026 06:12): abre el organigrama tecnológico de
  // admiranext.com en la misma pestaña; el verbo castellano lo abre en castellano y el inglés en inglés
  // (el idioma viaja en ?lang=, el localStorage no cruza de dominio). Lo atienden todas las líneas de
  // órdenes que ya pasan por aquí (/idioma): SCUMM de la home, consolas de Control, Fleet, Vista previa,
  // Players… (admira-bar.js) y el EXPERTO de Yokup (yk-frame.js).
  var ARQ_URL = "https://www.admiranext.com/arquitectura";
  var ARQ_RE = /^\/(arquitectura|architecture|organigrama-tecnologico|tech-chart)$/i;
  function arquitectura(text) {
    var m = String(text == null ? "" : text).trim().match(ARQ_RE);
    if (!m) return null;
    var l = /^(architecture|tech-chart)$/i.test(m[1]) ? "en" : "es";
    return { ok: true, change: false, arquitectura: true, language: l, url: ARQ_URL + "?lang=" + l,
      message: l === "en" ? "Opening the technology org chart · " + ARQ_URL : "Abriendo el organigrama tecnológico · " + ARQ_URL };
  }
  // Decide qué hace una línea de CLI; null si no es /idioma, /language ni /languague (ni /arquitectura).
  function command(text, current) {
    var a = arquitectura(text);
    if (a) return a;
    var p = parse(text);
    if (!p || VERBS.indexOf(p.verb) < 0) return null;
    var cur = langOf(current);
    if (!p.args) {
      var other = cur === "en" ? "es" : "en";
      return { ok: true, change: true, toggled: true, language: other, message: message(other) };
    }
    var next = normalize(p.args);
    if (!next) {
      var shown = p.args.length > 24 ? p.args.slice(0, 24) + "…" : p.args;
      return { ok: false, language: cur,
        message: (cur === "en" ? "“" + shown + "” is not a language. " : "«" + shown + "» no es un idioma. ") + usage(cur) };
    }
    return { ok: true, change: true, language: next, message: message(next) };
  }
  function helpLine(lang) {
    return lang === "en" ? "/idioma [ESP | ENG] — toggle or set Spanish/English without reloading (also /language)"
                         : "/idioma [ESP | ENG] — alterna o fija castellano/inglés sin recargar (también /language)";
  }

  var api = { KEY: KEY, EXPERT_KEY: EXPERT_KEY, EVENT: EVENT, VERBS: VERBS, normalize: normalize, langOf: langOf, parse: parse,
    usage: usage, command: command, helpLine: helpLine };
  root.AdmiraIdioma = api;
  if (!root.document) return;

  // ── Navegador ──
  var doc = root.document, html = doc.documentElement;
  var storage = (function () { try { return root.localStorage; } catch (_) { return null; } })();
  function urlLang() {
    try { return normalize(new URL(root.location.href).searchParams.get("lang")); } catch (_) { return null; }
  }
  function stored() {
    try { return normalize(storage && storage.getItem(EXPERT_KEY)) || normalize(storage && storage.getItem(KEY)); } catch (_) { return null; }
  }
  function remember(lang) {
    try { if (storage) { storage.setItem(EXPERT_KEY, lang); storage.setItem(KEY, lang); } } catch (_) {}
  }

  // Win95 bilingüe (Carlos, 1-ene-2027): /win95 es castellano y /windows95 es inglés.
  // La ruta manda sobre ?lang= y sobre la preferencia guardada.
  function rutaWin95() {
    try {
      var p = String(root.location.pathname || "").replace(/\/+$/, "").toLowerCase();
      if (p === "/win95") return "es";
      if (p === "/windows95") return "en";
    } catch (_) {}
    return null;
  }
  var rutaLang = rutaWin95();
  var current = rutaLang || urlLang() || stored() || "es";
  if (rutaLang) remember(current);
  else if (urlLang()) remember(current);   // la URL explícita también queda como preferencia

  // ── Números y fechas (10-10-2026) ──
  // Las páginas formatean con toLocaleString("es-ES") / Intl.*Format("es-ES") en ~130 sitios. Con el
  // inglés activo, cualquier locale «es…» pedido explícitamente se sirve como «en-GB» (24 h, día/mes,
  // 1,234.5); sin locale, o en castellano, nada cambia. Lo ya pintado se actualiza en el siguiente refresco.
  function localeEn(loc) {
    if (current !== "en") return loc;
    if (typeof loc === "string") return /^es\b/i.test(loc) ? "en-GB" : loc;
    if (Array.isArray(loc) && loc.length && /^es\b/i.test(String(loc[0]))) return ["en-GB"];
    return loc;
  }
  (function parcheaLocale() {
    try {
      [[root.Number && root.Number.prototype, ["toLocaleString"]],
       [root.Date && root.Date.prototype, ["toLocaleString", "toLocaleDateString", "toLocaleTimeString"]]].forEach(function (par) {
        var proto = par[0]; if (!proto) return;
        par[1].forEach(function (name) {
          var orig = proto[name]; if (typeof orig !== "function" || orig.__admiraIdioma) return;
          var f = function (loc, opts) { return orig.call(this, localeEn(loc), opts); };
          f.__admiraIdioma = true; proto[name] = f;
        });
      });
      var Intl_ = root.Intl;
      if (Intl_ && typeof root.Proxy === "function") ["NumberFormat", "DateTimeFormat", "RelativeTimeFormat"].forEach(function (k) {
        var C = Intl_[k]; if (typeof C !== "function" || C.__admiraIdioma) return;
        var P = new root.Proxy(C, {
          construct: function (t, args) { args = Array.prototype.slice.call(args); args[0] = localeEn(args[0]); return new t(args[0], args[1]); },
          apply: function (t, self, args) { args = Array.prototype.slice.call(args); args[0] = localeEn(args[0]); return t(args[0], args[1]); },
          get: function (t, prop) { return prop === "__admiraIdioma" ? true : t[prop]; }
        });
        Intl_[k] = P;
      });
    } catch (_) {}
  })();

  function swap(el, attr, lang) {
    var en = el.getAttribute("data-en" + (attr ? "-" + attr : ""));
    if (en == null) return;
    var keep = "data-es" + (attr ? "-" + attr : "");
    if (!el.hasAttribute(keep)) el.setAttribute(keep, attr ? (el.getAttribute(attr) || "") : el.textContent);
    var text = lang === "en" ? en : el.getAttribute(keep);
    if (attr) { if (el.getAttribute(attr) !== text) el.setAttribute(attr, text); }
    else if (el.textContent !== text) el.textContent = text;
  }
  // Traduce el ámbito (por defecto, todo el documento) al idioma activo.
  function translate(scope) {
    var base = scope || doc;
    if (!base || !base.querySelectorAll) return;
    var sel = "[data-en]," + ATTRS.map(function (a) { return "[data-en-" + a + "]"; }).join(",");
    var list = Array.prototype.slice.call(base.querySelectorAll(sel));
    if (base.matches && base.matches(sel)) list.unshift(base);
    list.forEach(function (el) {
      swap(el, "", current);
      ATTRS.forEach(function (a) { swap(el, a, current); });
    });
  }
  function apply(lang) {
    current = langOf(lang);
    html.lang = current;
    translate(doc);
    paginas(current);
  }

  // ── Texto fijo de las subpáginas por diccionario (06-10-2026) ──
  // Control, Vista previa y Players pintan cientos de rótulos sin data-en. Con el inglés activo
  // se descarga /admira-idioma-paginas.js (mismo ?v= que este fichero) y se traduce por frase
  // exacta cada nodo de texto y los title/placeholder/aria-label; lo que la página pinte después
  // también (MutationObserver, solo en inglés). Volver a ESP repone el original exacto.
  // Fuera: lo que ya lleva data-en, código, consolas y [data-no-traducir]. Los datos (nombres,
  // tareas, equipos) no están en el diccionario y no cambian.
  var DICC = {}, REGLAS = [], hayDicc = false, pedido = false, vigia = null;
  var MIO = (function () { try { return doc.currentScript && doc.currentScript.src || ""; } catch (_) { return ""; } })();
  var FUERA = "script,style,textarea,code,pre,[contenteditable],[data-en],[data-no-traducir],.xterm,.cli-out";
  var FUERA_ATR = "script,style,[contenteditable],[data-no-traducir]";
  var memo = typeof WeakMap === "function" ? new WeakMap() : null;
  function tieneK(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function buscar(c) {
    if (tieneK(DICC, c)) return DICC[c];
    for (var i = 0; i < REGLAS.length; i++) {
      var m = c.match(REGLAS[i][0]);
      if (!m) continue;
      if (typeof REGLAS[i][1] !== "function") return c.replace(REGLAS[i][0], REGLAS[i][1]);
      var r = REGLAS[i][1](m, frase);
      if (r != null) return r;                      // una regla-función puede declinar (null) y sigue la siguiente
    }
    return null;
  }
  function frase(c) {
    var t = buscar(c);
    if (t != null || c.indexOf(" · ") < 0) return t;
    var cambio = false, partes = c.split(" · ").map(function (p) {
      var q = buscar(p); if (q != null && q !== p) { cambio = true; return q; } return p;
    });
    return cambio ? partes.join(" · ") : null;
  }
  // El adorno de delante («📸 », «— », «· ») y el cierre («:», «…», « ·») se conservan.
  function traduceTexto(s) {
    var m = String(s == null ? "" : s).match(/^([^A-Za-z\u00C0-\u024F0-9¿¡]*)([\s\S]*?)(\s*)$/);
    if (!m || !m[2]) return null;
    var core = m[2].replace(/\s+/g, " ");   // frases partidas en varias líneas del HTML
    var t = frase(core), fin = "";
    if (t == null) {
      var c = core.match(/^([\s\S]*?[^.»"”:…!?·\s])([\s.»"”:…!?·]+)$/);
      if (c) { t = frase(c[1]); fin = c[2]; }
    }
    return t == null || t + fin === core ? null : m[1] + t + fin + m[3];
  }
  function fuera(e) { return !e || (e.closest && e.closest(FUERA)); }
  function nodoTexto(n, en) {
    if (fuera(n.parentNode)) return;
    var r = memo.get(n), v = n.nodeValue;
    if (r && v !== r.o && v !== r.t) r = null;           // la página lo reescribió: manda lo nuevo
    if (!r) {
      if (!en) return;
      var t = traduceTexto(v);
      if (t == null) return;
      r = { o: v, t: t }; memo.set(n, r);
    }
    var quiero = en ? r.t : r.o;
    if (n.nodeValue !== quiero) n.nodeValue = quiero;
  }
  var ATRS = rutaLang ? ["title", "placeholder", "aria-label", "alt"] : ["title", "placeholder", "aria-label"];
  function atributos(e, en) {
    if (e.closest && e.closest(FUERA_ATR)) return;
    var mapa = memo.get(e) || {};
    ATRS.forEach(function (a) {
      if (!e.hasAttribute(a) || e.hasAttribute("data-en-" + a)) return;
      var v = e.getAttribute(a), r = mapa[a];
      if (r && v !== r.o && v !== r.t) r = null;
      if (!r) { if (!en) return; var t = traduceTexto(v); if (t == null) return; r = mapa[a] = { o: v, t: t }; memo.set(e, mapa); }
      var quiero = en ? r.t : r.o;
      if (v !== quiero) e.setAttribute(a, quiero);
    });
  }
  function recorrer(base, en) {
    if (!base || !doc.createTreeWalker) return;
    if (base.nodeType === 3) { nodoTexto(base, en); return; }
    if (base.nodeType !== 1) return;
    var w = doc.createTreeWalker(base, 4), n;
    while ((n = w.nextNode())) nodoTexto(n, en);
    if (base.getAttribute) atributos(base, en);
    var els = base.querySelectorAll ? base.querySelectorAll(ATRS.map(function (a) { return "[" + a + "]"; }).join(",")) : [];
    for (var i = 0; i < els.length; i++) atributos(els[i], en);
  }
  function vigilar(en) {
    if (!root.MutationObserver) return;
    if (!en) { if (vigia) { vigia.disconnect(); vigia = null; } return; }
    if (vigia) return;
    vigia = new root.MutationObserver(function (lista) {
      if (current !== "en") return;
      lista.forEach(function (m) {
        if (m.type === "characterData") nodoTexto(m.target, true);
        else if (m.type === "attributes") atributos(m.target, true);
        else for (var i = 0; i < m.addedNodes.length; i++) recorrer(m.addedNodes[i], true);
      });
    });
    vigia.observe(doc.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATRS });
  }
  // El <title> de la pestaña también (10-10-2026): vive en el <head>, fuera del recorrido del <body>.
  var tituloMemo = null;
  function titulo(en) {
    try {
      var v = doc.title;
      if (tituloMemo && v !== tituloMemo.o && v !== tituloMemo.t) tituloMemo = null;
      if (!tituloMemo) { if (!en) return; var t = traduceTexto(v); if (t == null) return; tituloMemo = { o: v, t: t }; }
      var quiero = en ? tituloMemo.t : tituloMemo.o;
      if (doc.title !== quiero) doc.title = quiero;
    } catch (_) {}
  }
  function paginas(lang) {
    try {
      if (!memo || !doc.body || !doc.createTreeWalker) return;
      var en = lang === "en";
      if (en && !hayDicc) { pedirDiccionario(); return; }
      if (!hayDicc) return;
      recorrer(doc.body, en);
      titulo(en);
      vigilar(en);
    } catch (_) {}
  }
  // Dos diccionarios (10-10-2026): el de Control/Players/Vista previa y el del sitio entero
  // (barra de plataforma, EXPERTO, login, y el texto fijo de cada página pública).
  var DICCS = ["/admira-idioma-paginas.js", "/admira-idioma-sitio.js"];
  function pedirDiccionario() {
    if (pedido || !doc.createElement) return;
    pedido = true;
    var v = ""; try { v = new URL(MIO, root.location.href).searchParams.get("v") || ""; } catch (_) {}
    DICCS.forEach(function (src) {
      var s = doc.createElement("script");
      s.src = src + (v ? "?v=" + encodeURIComponent(v) : "");
      (doc.head || html).appendChild(s);
    });
  }
  // Lo llama admira-idioma-paginas.js al cargar.
  var DICC_PAGINA = {};
  api.diccionario = function (dicc, reglas) {
    Object.keys(dicc || {}).forEach(function (k) { DICC[k] = tieneK(DICC_PAGINA, k) ? DICC_PAGINA[k] : dicc[k]; });
    (reglas || []).forEach(function (r) { if (r && r[0] instanceof RegExp) REGLAS.push(r); });
    hayDicc = true;
    paginas(current);
  };
  // Diccionarios propios de una página (p. ej. /consumos): se suman sin contar como el general,
  // así el general se sigue pidiendo. Pueden llegar antes que este fichero por
  // window.AdmiraIdiomaExtra = [[dicc, reglas], …].
  api.extra = function (dicc, reglas, prioridad) {
    Object.keys(dicc || {}).forEach(function (k) { DICC[k] = dicc[k]; if (prioridad) DICC_PAGINA[k] = dicc[k]; });
    (reglas || []).forEach(function (r) { if (r && r[0] instanceof RegExp) REGLAS.push(r); });
    if (hayDicc) paginas(current);
  };
  try { (root.AdmiraIdiomaExtra || []).forEach(function (x) { api.extra(x[0], x[1]); }); } catch (_) {}
  api.traducirTexto = function (s) { var t = traduceTexto(s); return t == null ? String(s) : t; };
  function set(lang) {
    var next = normalize(lang);
    if (!next) return false;
    remember(next);
    try {
      var url = new URL(root.location.href);
      url.searchParams.set("lang", next);
      url.searchParams.delete("langlock");
      if (root.history && root.history.replaceState) root.history.replaceState(root.history.state, "", url.href);
    } catch (_) {}
    apply(next);
    try { root.dispatchEvent(new root.CustomEvent(EVENT, { detail: { lang: next } })); } catch (_) {}
    return true;
  }
  // Ejecuta una línea de CLI: null si no es suya; si cambia el idioma, lo aplica ya.
  function run(text) {
    var res = command(text, current);
    if (res && res.arquitectura) {
      remember(res.language);
      setTimeout(function () { root.location.assign(res.url); }, 250);
      return res;
    }
    if (res && res.change) set(res.language);
    return res;
  }

  api.lang = function () { return current; };
  api.t = function (es, en) { return current === "en" ? en : es; };
  api.translate = translate;
  api.set = set;
  api.run = run;
  api.arquitectura = arquitectura;

  // El ⌘ EXPERTO · CLI de la suite (experto.js) cambia <html lang>, guarda admiranext_expert_lang
  // y emite «admiranext:lang»: aquí se traduce la página entera con el mismo idioma.
  if (root.addEventListener) {
    root.addEventListener("admiranext:lang", function (e) {
      var l = normalize(e && e.detail && e.detail.lang);
      if (l) set(l);
    });
  }

  // <html lang> cuanto antes (el script va en el <head>); el texto, al tener el DOM.
  html.lang = current;
  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", function () { translate(doc); paginas(current); });
  else { translate(doc); paginas(current); }
})(typeof globalThis !== "undefined" ? globalThis : this);
