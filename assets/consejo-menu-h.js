/* Menú oculto de la H (Carlos, 10-dic-2026): «recuerda poner el menú para las interacciones básicas con ambos
 * consejos… los gadgets de los consejeros off hasta que lo seleccionamos en el menú oculto que activamos y
 * desactivamos con la H». Mismo gesto que el menú de Demo Ventiladores (Windows 95): H abre y cierra, Esc cierra,
 * nunca mientras se escribe ni con Ctrl/⌘/Alt (ConsejoGadgets.esTeclaH).
 * Secciones: Mesa (Leyendas ↔ Coetáneos) · Consejeros de la mesa (Preguntar / Ficha; sillas vacías sin botón) ·
 * Gadgets (Todos + uno a uno, de las dos mesas; por defecto todos OFF) · Atajos.
 * Ficha en el nombre (12-dic-2026, Carlos 14:15): pulsar el nombre del consejero abre su Ficha; donde estaba el botón Ficha
 * va la casilla para escribir la pregunta, y «Preguntar» (o Intro) se la envía a ese consejero por el mismo camino que la
 * caja de abajo (CouncilMenuH.preguntarTexto → sendMessage). Con la casilla vacía, «Preguntar» hace lo de siempre: elige
 * al consejero y deja el foco en la casilla.
 * Altavoz y Proyectos (12-dic-2026, Carlos 18:13): junto a la casilla de la pregunta va un 🔊 que lee en voz alta la última respuesta
 * de ese consejero (con el modo de «Voz: Real / Robot» elegido; vuelve a pulsar para parar), y junto a «Mesa» un desplegable
 * «Proyectos» (proyectos AdmiraNeXT reales + el proyecto principal en vivo de cada consejero): el elegido se recuerda y
 * se antepone a la pregunta («Sobre el proyecto X: …»).
 * Demo (12-dic-2026, Carlos 19:03): botón «Demo» a la derecha de Proyectos; activo si el proyecto elegido tiene demo (objeto DEMOS), la abre en pestaña nueva.
 * Gadgets plegados y altavoz que habla solo (12-dic-2026, Carlos 18:42): «vamos a compactar el tema de Gadgets y que
 * aparezcan todos compactados por defecto y el sistema de respuestas que hay al lado de preguntar no funciona, lo que quiero es que
 * si lo selecciono al lado de Preguntar, se oiga la respuesta del consejero». Gadgets: cabecera con «Todos» y un ▸/▾; dentro, Leyendas
 * y Coetáneos también plegados (casilla del grupo + recuento). Siempre plegado al abrir. El 🔊 de cada fila es un interruptor
 * (apagado 🔇 / encendido 🔊, se recuerda en localStorage admira_menu_h_altavoz_v1): encendido, la respuesta de ESE consejero se dice
 * sola en cuanto llega (AdmiraVoces: Real/Robot e idioma admira_idioma_consejeros).
 * Voz (12-dic-2026, Carlos): «Voz: Real / Robot» global, el mismo estado que /voces y el Win95 (localStorage admira_voz_modo,
 * vía AdmiraVoces.setModoGlobal). Real = voz Grok del servidor; Robot = la voz del navegador. */
(function (root) {
  'use strict';
  if (typeof document === 'undefined') return;
  var G = root.ConsejoGadgets;
  if (!G) return;
  var ID = 'consejo-menu-h';
  var MESAS = { leyendas: '★ Leyendas', coetaneos: '🚀 Coetáneos' };

  function api() { return root.CouncilMenuH || null; }
  function mesa() {
    var a = api(); if (a) return a.mesa();
    var el = document.querySelector('.council-image'); return (el && el.getAttribute('data-generation')) || 'leyendas';
  }
  function placas() { try { return !!(root.CouncilCabecera && root.CouncilCabecera.placasVisibles()); } catch (e) { return false; } }
  function avisar(detalle) { try { root.dispatchEvent(new CustomEvent(G.EVENTO, { detail: detalle || {} })); } catch (e) {} }
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  function estilos() {
    if (document.getElementById(ID + '-css')) return;
    var st = document.createElement('style'); st.id = ID + '-css';
    st.textContent =
      '#' + ID + '{position:fixed;top:64px;right:18px;z-index:99990;width:min(380px,92vw);max-height:calc(100vh - 90px);overflow:auto;' +
      'background:#c0c0c0;color:#000;border:2px solid;border-color:#fff #404040 #404040 #fff;box-shadow:4px 4px 0 rgba(0,0,0,.45);' +
      'font:13px/1.35 "MS Sans Serif",Tahoma,Verdana,sans-serif}' +
      '#' + ID + '[hidden]{display:none}' +
      '#' + ID + ' .mh-tit{display:flex;align-items:center;justify-content:space-between;background:linear-gradient(90deg,#000080,#1084d0);color:#fff;font-weight:700;padding:3px 6px;position:sticky;top:0}' +
      '#' + ID + ' .mh-tit button{font:700 12px/1 Tahoma,sans-serif;width:20px;height:18px;padding:0}' +
      '#' + ID + ' section{padding:6px 8px;border-top:1px solid #808080}' +
      '#' + ID + ' h4{margin:2px 0 5px;font-size:12px;text-transform:uppercase;letter-spacing:.05em;color:#000080}' +
      '#' + ID + ' button{background:#c0c0c0;border:2px solid;border-color:#fff #404040 #404040 #fff;font:12px Tahoma,sans-serif;padding:2px 8px;cursor:pointer;color:#000}' +
      '#' + ID + ' button[aria-pressed="true"]{border-color:#404040 #fff #fff #404040;background:#d8d8d8;font-weight:700}' +
      '#' + ID + ' button:disabled{color:#808080;cursor:default}' +
      '#' + ID + ' .mh-fila{display:flex;align-items:center;gap:6px;margin:2px 0}' +
      '#' + ID + ' .mh-fila .mh-nom{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
      '#' + ID + ' .mh-vac{color:#606060;font-style:italic}' +
      '#' + ID + ' button.mh-nom{flex:1 1 auto;background:transparent;border:0;padding:0 2px;text-align:left;font:inherit;color:inherit;cursor:pointer}' +
      '#' + ID + ' button.mh-nom:hover,#' + ID + ' button.mh-nom:focus-visible{text-decoration:underline;color:#000080}' +
      '#' + ID + ' button.mh-nom:focus-visible{outline:1px dotted #000;outline-offset:1px}' +
      '#' + ID + ' .mh-fila > button[data-mh="preguntar"]{flex:0 0 auto;padding:2px 6px}' +
      '#' + ID + ' input.mh-preg{flex:0 1 118px;width:118px;min-width:64px;box-sizing:border-box;font:12px Tahoma,sans-serif;padding:2px 4px;background:#fff;color:#000;border:2px solid;border-color:#808080 #fff #fff #808080}' +
      '#' + ID + ' button.mh-voz{flex:0 0 auto;padding:2px 5px;line-height:1.2}' +
      '#' + ID + ' button.mh-voz:disabled{opacity:.4}' +
      '#' + ID + ' .mh-mesa{flex-wrap:wrap}' +
      '#' + ID + ' .mh-proy-fila{flex:1 1 100%;display:flex;align-items:center;gap:6px;min-width:0}' +
      '#' + ID + ' .mh-proy{flex:1 1 auto;min-width:0}' +
      '#' + ID + ' .mh-demo-w{flex:0 0 auto;display:inline-flex}' +
      '#' + ID + ' button.mh-demo{flex:0 0 auto;padding:2px 8px;font-weight:700}' +
      '#' + ID + ' .mh-proy select{flex:1 1 90px;min-width:0;width:100%;max-width:100%;text-overflow:ellipsis;font:12px Tahoma,sans-serif;padding:1px 2px;background:#fff;color:#000;border:2px solid;border-color:#808080 #fff #fff #808080}' +
      '#' + ID + ' label{display:flex;align-items:center;gap:6px;margin:2px 0;cursor:pointer}' +
      '#' + ID + ' .mh-nota{color:#505050;font-size:11px}' +
      '#' + ID + ' .mh-grupo{margin:4px 0 2px;font-weight:700}' +
      '#' + ID + ' .mh-pleg{padding:0 5px;min-width:22px;font:12px/1.3 Tahoma,sans-serif}' +
      '#' + ID + ' .mh-g-cab{display:flex;align-items:center;gap:6px;flex-wrap:wrap}' +
      '#' + ID + ' .mh-g-cab h4{margin:0}' +
      '#' + ID + ' .mh-g-cab label{margin:0}' +
      '#' + ID + ' .mh-g-grupo{display:flex;align-items:center;gap:6px;margin:3px 0 1px 14px}' +
      '#' + ID + ' .mh-g-grupo label{margin:0;font-weight:700}' +
      '#' + ID + ' button.mh-voz[aria-pressed="true"]{background:#b8e0b8}' +
      '#' + ID + ' kbd{background:#fff;border:1px solid #808080;padding:0 4px;font:11px monospace}';
    document.head.appendChild(st);
  }

  function panel() {
    var el = document.getElementById(ID);
    if (el) return el;
    estilos();
    el = document.createElement('div');
    el.id = ID; el.hidden = true;
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Menú H del Consejo');
    document.body.appendChild(el);
    el.addEventListener('click', function (e) {
      var b = e.target.closest('[data-mh]'); if (!b || b.disabled) return;
      var acc = b.getAttribute('data-mh'), v = b.getAttribute('data-v');
      var a = api();
      if (acc === 'cerrar') { cerrar(); return; }
      if (acc === 'voz') { ponerModoVoz(v); pintar(); return; }
      if (acc === 'idioma') { ponerIdioma(v); return; }
      if (acc === 'mesa' && a) { a.cambiarMesa(v); setTimeout(pintar, 60); return; }
      if (acc === 'preguntar' && a) { enviarPregunta(b, v); return; }
      if (acc === 'ficha' && a) { a.ficha(v); return; }
      if (acc === 'oir') { alternarAltavoz(v); return; }
      if (acc === 'demo') { lanzarDemo(); return; }
      if (acc === 'plegar') { plegados[v] = !plegados[v]; pintar(); return; }
    });
    el.addEventListener('keydown', function (e) {
      var inp = e.target;
      if (e.key !== 'Enter' || !inp || !inp.classList || !inp.classList.contains('mh-preg')) return;
      e.preventDefault(); e.stopPropagation();
      var b = inp.parentNode.querySelector('[data-mh="preguntar"]');
      if (b) enviarPregunta(b, inp.getAttribute('data-preg'));
    });
    el.addEventListener('change', function (e) {
      var sel = e.target;
      if (sel && sel.classList && sel.classList.contains('mh-proy-sel')) { guardarProyecto(sel.value); return; }
      var cb = e.target; if (!cb || cb.type !== 'checkbox') return;
      var id = cb.getAttribute('data-gadget');
      if (id === '*') G.estado.todos(cb.checked);
      else if (id && id.indexOf('*:') === 0) G.estado.todos(cb.checked, id.slice(2));
      else if (id) G.estado.set(id, cb.checked);
      avisar({ id: id, on: cb.checked });
    });
    return el;
  }

  // Preguntar desde la fila: con texto, se envía a ESE consejero por el mismo camino que la caja de abajo; vacía, lo de siempre.
  function enviarPregunta(b, persona) {
    var a = api(); if (!a) return;
    var fila = b.closest('.mh-fila'), inp = fila && fila.querySelector('input.mh-preg');
    var texto = inp ? String(inp.value || '').trim() : '';
    if (!texto) { a.preguntar(persona); if (inp) inp.focus(); return; }
    var ok = a.preguntarTexto ? a.preguntarTexto(persona, conIdioma(conProyecto(texto))) : (a.preguntar(persona), false);
    if (ok !== false && inp) inp.value = '';
    // Altavoz encendido: el clic en «Preguntar» es el gesto del usuario; se prepara el audio para que luego, cuando llegue
    // la respuesta (segundos después, sin gesto), el navegador deje sonar la voz.
    if (altavozOn(persona)) prepararAudio();
  }

  // ── Proyectos (Carlos, 12-dic-2026 18:13) ─────────────────────────────────────────────────────────────────────────
  // Lista REAL, nada inventado: (1) los proyectos AdmiraNeXT del repo (win95-hackeo-lib.mjs → PROYECTOS: las 5 verticales
  // studio/store/tv/app/biz y el resto de dominios; un test vigila que esta copia no se desvíe) y (2) el proyecto principal
  // que cada consejero tiene definido AHORA (GET /api/consejeros/proyecto, el dato de www.admira.live/consejeros).
  var LS_PROYECTO = 'admira_menu_h_proyecto_v1';
  var PROYECTOS_ADMIRA = ['admira.studio', 'admira.store', 'admira.tv', 'admira.app', 'admira.biz', 'pixeria.com', 'xpaceos.com',
    'clearchannel.tv', 'yokup.com', 'admiranext.com', 'ainimation.studio', 'digitalavatar.ai', 'admira.live', 'admira.farm'];
  var proyectosVivos = [];        // [{ valor, quien }] — el proyecto principal de cada consejero, leído en vivo
  var proyectosLeidosEn = 0;
  function proyectoElegido() { try { return String(root.localStorage.getItem(LS_PROYECTO) || '').trim(); } catch (e) { return ''; } }
  function guardarProyecto(v) {
    v = String(v || '').trim().slice(0, 120);
    try { if (v) root.localStorage.setItem(LS_PROYECTO, v); else root.localStorage.removeItem(LS_PROYECTO); } catch (e) {}
    pintar();
  }
  function conProyecto(texto) { var p = proyectoElegido(); return p ? 'Sobre el proyecto ' + p + ': ' + texto : texto; }
  function leerProyectosVivos() {
    if (typeof root.fetch !== 'function' || Date.now() - proyectosLeidosEn < 60000) return;
    proyectosLeidosEn = Date.now();
    root.fetch('/api/consejeros/proyecto', { headers: { accept: 'application/json' } }).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
      var c = d && d.consejeros; if (!c) return;
      var vistos = {}, out = [];
      Object.keys(c).forEach(function (k) {
        var v = c[k] && c[k].valor ? String(c[k].valor).trim() : ''; if (!v) return;
        var kk = v.toLowerCase(); if (vistos[kk]) return; vistos[kk] = 1;
        out.push({ valor: v, quien: (c[k] && c[k].persona) || k });
      });
      proyectosVivos = out; pintar();
    }).catch(function () {});
  }
  // ── Demos de proyecto (Carlos, 12-dic-2026 19:03) ────────────────────────────────────────────────────────────────
  // Botón «Demo» a la derecha de Proyectos: activo solo si el proyecto elegido tiene demo (se abre en pestaña nueva). Los datos
  // viven aquí, en un único objeto: para añadir la demo de otro proyecto basta una entrada más. La clave se compara con el
  // valor elegido sin mayúsculas, espacios ni signos (da igual que el desplegable diga «PortAventuraNeXT» o «PortAventura NeXT»).
  var DEMOS = {
    portaventuranext: {
      nombre: 'PortAventuraNeXT',
      es: 'https://www.portaventuranext.com/dmz/presentacion/?demo=15#consejo',
      en: 'https://www.portaventuranext.com/dmz/presentation/?demo=15#consejo',
      info: { es: 'demo de 15 minutos en tres actos', en: '15-minute demo in three acts' }
    }
  };
  function claveDemo(v) { return String(v || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ''); }
  function demoDe(valor) {
    var k = claveDemo(valor); if (!k) return null;
    for (var c in DEMOS) if (Object.prototype.hasOwnProperty.call(DEMOS, c) && k.indexOf(c) !== -1) return DEMOS[c];
    return null;
  }
  function urlDemo(d, idioma) { return d ? (idioma === 'en' ? d.en : d.es) || d.es || d.en || '' : ''; }
  function lanzarDemo() {
    var d = demoDe(proyectoElegido()), url = urlDemo(d, idiomaConsejeros());
    if (!url) return;
    try { root.open(url, '_blank', 'noopener'); } catch (e) {}
  }
  function botonDemo() {
    var en = idiomaConsejeros() === 'en', d = demoDe(proyectoElegido());
    var titulo = d ? (en ? 'Open the ' + d.nombre + ' demo (' + d.info.en + ') in a new tab' : 'Abre la demo de ' + d.nombre + ' (' + d.info.es + ') en una pestaña nueva')
      : (en ? 'This project has no demo yet' : 'Este proyecto aún no tiene demo');
    return '<span class="mh-demo-w" title="' + esc(titulo) + '"><button type="button" class="mh-demo" data-mh="demo"' + (d ? '' : ' disabled') +
      ' title="' + esc(titulo) + '" aria-label="' + esc(titulo) + '">Demo</button></span>';
  }
  function seccionProyectos() {
    var sel = proyectoElegido(), vistos = {};
    PROYECTOS_ADMIRA.forEach(function (p) { vistos[p.toLowerCase()] = 1; });
    var vivos = proyectosVivos.filter(function (p) { return !vistos[p.valor.toLowerCase()]; });
    var enLista = !sel || vistos[sel.toLowerCase()] || vivos.some(function (p) { return p.valor === sel; });
    var h = '<div class="mh-proy-fila"><label class="mh-proy" title="El proyecto elegido se antepone a tu pregunta: «Sobre el proyecto …»"><b>Proyectos</b> ' +
      '<select class="mh-proy-sel" aria-label="Proyecto de AdmiraNeXT del que hablar"><option value=""' + (sel ? '' : ' selected') + '>Todos / sin proyecto</option>' +
      '<optgroup label="Proyectos AdmiraNeXT">';
    PROYECTOS_ADMIRA.forEach(function (p) { h += '<option value="' + esc(p) + '"' + (p === sel ? ' selected' : '') + '>' + esc(p) + '</option>'; });
    h += '</optgroup>';
    if (vivos.length) {
      h += '<optgroup label="Proyecto principal de cada consejero">';
      vivos.forEach(function (p) { h += '<option value="' + esc(p.valor) + '"' + (p.valor === sel ? ' selected' : '') + '>' + esc(p.valor) + ' (' + esc(p.quien) + ')</option>'; });
      h += '</optgroup>';
    }
    var conDemo = Object.keys(DEMOS).filter(function (c) {
      return !PROYECTOS_ADMIRA.concat(proyectosVivos.map(function (p) { return p.valor; })).some(function (v) { return claveDemo(v).indexOf(c) !== -1; });
    });
    if (conDemo.length) {
      h += '<optgroup label="Proyectos con demo">';
      conDemo.forEach(function (c) { var n = DEMOS[c].nombre; h += '<option value="' + esc(n) + '"' + (n === sel ? ' selected' : '') + '>' + esc(n) + '</option>'; });
      h += '</optgroup>';
    }
    var yaEsta = conDemo.some(function (c) { return DEMOS[c].nombre === sel; });
    if (!enLista && !yaEsta) h += '<option value="' + esc(sel) + '" selected>' + esc(sel) + '</option>';
    return h + '</select></label>' + botonDemo() + '</div>';
  }

  // ── Altavoz 🔊: oír la última respuesta del consejero ─────────────────────────────────────────────────────────────
  // Reutiliza AdmiraVoces (consejeros-voces.js): modo «robot» = voz del navegador; «real» = el mismo camino de voz real del
  // resto del sitio (/api/consejo/tts, con su caída a la voz del navegador). No se añade ningún servicio nuevo.
  var respuestas = {};            // persona (plano) → { texto }
  var hablando = null;            // persona que suena ahora por el altavoz del menú
  var MAX_REAL = 1200;            // tope de caracteres en voz real (una llamada de voz por pulsación)
  function clavePersona(p) { return String(p || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); }
  function textoParaVoz(t, modo) {
    var s = String(t || '').replace(/```[\s\S]*?```/g, ' ').replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[*_~`#>]+/g, '').replace(/\s+/g, ' ').trim();
    if (modo !== 'robot' && s.length > MAX_REAL) s = s.slice(0, MAX_REAL).replace(/\s+\S*$/, '').replace(/[\s,;:.]+$/, '') + '…';
    return s;
  }
  // ── Idioma de los consejeros: Castellano / English (12-dic-2026) ─────────────────────────────────────────────────────────────────────
  // Acuerdo con la capa de voz: localStorage admira_idioma_consejeros = 'es' | 'en' (por defecto 'es'); al cambiar se avisa con
  // window CustomEvent('admira:idioma', { detail: { idioma } }). AdmiraVoces lo lee en cada locución (y ?lang=en|es de la URL manda en la voz).
  var LS_IDIOMA = 'admira_idioma_consejeros';
  function idiomaConsejeros() {
    var V = root.AdmiraVoces;
    if (V && typeof V.idioma === 'function') { try { var x = V.idioma(); if (x === 'en' || x === 'es') return x; } catch (e) {} }
    try { var v = String(root.localStorage.getItem(LS_IDIOMA) || '').toLowerCase(); return /^en/.test(v) ? 'en' : 'es'; } catch (e) { return 'es'; }
  }
  function ponerIdioma(v) {
    v = v === 'en' ? 'en' : 'es';
    try { root.localStorage.setItem(LS_IDIOMA, v); } catch (e) {}
    try { root.dispatchEvent(new CustomEvent('admira:idioma', { detail: { idioma: v } })); } catch (e) {}
  }
  function seccionIdioma() {
    var i = idiomaConsejeros();
    return '<div class="mh-fila"><span class="mh-nom"><b>Idioma:</b></span>' +
      '<button type="button" data-mh="idioma" data-v="es" aria-pressed="' + (i === 'es') + '" title="Los consejeros hablan en castellano">Castellano</button>' +
      '<button type="button" data-mh="idioma" data-v="en" aria-pressed="' + (i === 'en') + '" title="Los consejeros hablan en inglés">English</button></div>';
  }
  // Con English, la pregunta lleva al final la indicación de responder en inglés (no se toca si es una orden que empieza por «/»).
  function conIdioma(texto) {
    if (idiomaConsejeros() !== 'en' || /^\s*\//.test(texto)) return texto;
    return texto + '\n\n(Please answer in English.)';
  }
  function alCambiarIdioma() {
    // el 🔊 que estuviera sonando se para: la siguiente pulsación ya suena en el idioma nuevo
    if (hablando) { try { var V = root.AdmiraVoces; if (V && V.stop) V.stop(); } catch (e) {} hablando = null; }
    pintar();
  }
  function hayRespuesta(persona) { return !!respuestas[clavePersona(persona)]; }
  // ── Altavoz como interruptor (Carlos, 12-dic-2026 18:42) ────────────────────────────────────────────────────────────
  // Antes el 🔊 nacía «disabled» hasta que hubiera una respuesta guardada y solo la repetía al pulsarlo; y las respuestas del hilo
  // compartido (Jobs, Woz, Disney, Lucas, Elon, Jensen) no llegaban nunca al menú. Ahora es un interruptor por consejero: encendido,
  // la siguiente respuesta de ese consejero se dice sola. Se recuerda en localStorage.
  var LS_ALTAVOZ = 'admira_menu_h_altavoz_v1';
  var ALIAS = { jobs: 'steve-jobs', wozniak: 'steve-wozniak', woz: 'steve-wozniak', disney: 'walt-disney', lucas: 'george-lucas',
    musk: 'elon-musk', huang: 'jensen-huang', murati: 'mira-murati', lasseter: 'john-lasseter', ive: 'jony-ive', rams: 'dieter-rams',
    buffett: 'warren-buffett', schultz: 'howard-schultz', reynolds: 'ryan-reynolds', carlos: 'carlos-silva' };
  function claveAltavoz(p) { var k = clavePersona(p); return ALIAS[k] || k; }
  function leerAltavoces() { try { var o = JSON.parse(root.localStorage.getItem(LS_ALTAVOZ) || '{}'); return o && typeof o === 'object' ? o : {}; } catch (e) { return {}; } }
  function altavozOn(persona) { return leerAltavoces()[claveAltavoz(persona)] === true; }
  function guardarAltavoz(persona, on) {
    var o = leerAltavoces(), k = claveAltavoz(persona);
    if (on) o[k] = true; else delete o[k];
    try { root.localStorage.setItem(LS_ALTAVOZ, JSON.stringify(o)); } catch (e) {}
  }
  var NOMBRES = {};   // clave → nombre tal como lo pinta la fila
  // Preparar el audio dentro de un gesto del usuario (política de reproducción automática): un WAV mudo y speechSynthesis.
  var audioMudo = null, MUDO = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQEAAACAgA==';
  function prepararAudio() {
    try {
      if (typeof root.Audio === 'function') {
        if (!audioMudo) { audioMudo = new root.Audio(MUDO); audioMudo.volume = 0; }
        var pr = audioMudo.play(); if (pr && pr.catch) pr.catch(function () {});
      }
    } catch (e) {}
    try { if (root.speechSynthesis && root.SpeechSynthesisUtterance) { var u = new root.SpeechSynthesisUtterance(''); u.volume = 0; root.speechSynthesis.speak(u); } } catch (e) {}
  }
  function alternarAltavoz(persona) {
    var on = !altavozOn(persona);
    guardarAltavoz(persona, on);
    if (on) prepararAudio();
    else if (hablando && claveAltavoz(hablando) === claveAltavoz(persona)) { try { var V = root.AdmiraVoces; if (V && V.stop) V.stop(); } catch (e) {} hablando = null; }
    pintar();
  }
  function hablarRespuesta(persona) {
    var V = root.AdmiraVoces, r = respuestas[claveAltavoz(persona)] || respuestas[clavePersona(persona)];
    if (!V || typeof V.speak !== 'function' || !r) return;
    var modo = modoVoz();
    var fin = function () { if (hablando === persona) { hablando = null; pintar(); } };
    hablando = persona;
    var ok = false;
    try { ok = V.speak(persona, textoParaVoz(r.texto, modo), { modo: modo, onend: fin, onerror: fin }); } catch (e) { ok = false; }
    if (!ok) hablando = null;
  }
  function oirRespuesta(persona) {
    var V = root.AdmiraVoces, r = respuestas[clavePersona(persona)];
    if (!V || typeof V.speak !== 'function' || !r) return;
    if (hablando === persona && V.speaking && V.speaking()) { try { V.stop(); } catch (e) {} hablando = null; pintar(); return; }
    var modo = modoVoz();
    var fin = function () { if (hablando === persona) { hablando = null; pintar(); } };
    hablando = persona;
    var ok = false;
    try { ok = V.speak(persona, textoParaVoz(r.texto, modo), { modo: modo, onend: fin, onerror: fin }); } catch (e) { ok = false; }
    if (!ok) hablando = null;
    pintar();
  }
  root.addEventListener('admira:idioma', alCambiarIdioma);
  root.addEventListener('storage', function (e) { if (e && e.key === LS_IDIOMA) alCambiarIdioma(); });
  root.addEventListener('consejo:respuesta', function (e) {
    var d = e && e.detail; if (!d || !d.persona || !String(d.text || '').trim()) return;
    var k = claveAltavoz(d.persona);
    respuestas[k] = { texto: String(d.text) };
    if (leerAltavoces()[k] === true) hablarRespuesta(NOMBRES[k] || String(d.persona));
    pintar();
  });

  // Modo de voz: lee y escribe con AdmiraVoces (consejeros-voces.js); sin el módulo, directo en localStorage (misma clave).
  function modoVoz() {
    var V = root.AdmiraVoces;
    if (V && V.modoGlobal) return V.modoGlobal();
    try { return root.localStorage.getItem('admira_voz_modo') === 'robot' ? 'robot' : 'real'; } catch (e) { return 'real'; }
  }
  function ponerModoVoz(m) {
    m = m === 'robot' ? 'robot' : 'real';
    var V = root.AdmiraVoces;
    if (V && V.setModoGlobal) { V.setModoGlobal(m); try { V.stop(); } catch (e) {} return; }
    try { if (m === 'robot') root.localStorage.setItem('admira_voz_modo', 'robot'); else root.localStorage.removeItem('admira_voz_modo'); } catch (e) {}
  }
  function seccionVoz() {
    var m = modoVoz();
    return '<section><h4>Voz</h4><div class="mh-fila"><span class="mh-nom"><b>Voz:</b></span>' +
      '<button type="button" data-mh="voz" data-v="real" aria-pressed="' + (m === 'real') + '" title="Voz Grok del servidor (con su clon cuando lo tenga)">Real</button>' +
      '<button type="button" data-mh="voz" data-v="robot" aria-pressed="' + (m === 'robot') + '" title="La voz del navegador, el robot de siempre">Robot</button></div>' +
      seccionIdioma() +
      '<div class="mh-nota">Vale para todos los consejeros (también en Win95 y en /voces). Por consejero: <a href="/voces/">/voces</a>.</div></section>';
  }
  function seccionMesa(gen) {
    return '<section><h4>Mesa · Proyectos</h4><div class="mh-fila mh-mesa">' + Object.keys(MESAS).map(function (k) {
      return '<button type="button" data-mh="mesa" data-v="' + k + '" aria-pressed="' + (k === gen) + '">' + MESAS[k] + '</button>';
    }).join('') + seccionProyectos() + '</div></section>';
  }
  function botonOir(persona) {
    NOMBRES[claveAltavoz(persona)] = persona;
    var on = altavozOn(persona), suena = !!hablando && claveAltavoz(hablando) === claveAltavoz(persona);
    var modo = modoVoz() === 'robot' ? 'voz de robot' : 'voz real';
    var titulo = on ? 'Altavoz encendido: la respuesta de ' + persona + ' se oirá sola (' + modo + '). Pulsa para apagarlo'
      : 'Altavoz apagado: pulsa para oír la respuesta de ' + persona + ' cuando conteste (' + modo + ')';
    return '<button type="button" class="mh-voz" data-mh="oir" data-v="' + esc(persona) + '" aria-pressed="' + on + '"' + (suena ? ' data-suena="1"' : '') +
      ' title="' + esc(titulo) + '" aria-label="' + esc(titulo) + '">' + (suena ? '🔊' : on ? '🔊' : '🔇') + '</button>';
  }
  function seccionConsejeros(gen) {
    var a = api();
    var miembros = a ? a.miembros(gen) : [];
    var vac = a ? a.vacantes(gen) : [];
    var h = '<section><h4>Consejeros · ' + esc(MESAS[gen] || gen) + '</h4>';
    if (!miembros.length && !vac.length) h += '<div class="mh-nota">La mesa aún no está lista.</div>';
    miembros.forEach(function (m) {
      h += '<div class="mh-fila"><button type="button" class="mh-nom" data-mh="ficha" data-v="' + esc(m.persona) + '" title="Ver ficha" aria-label="Ver ficha de ' + esc(m.persona) + '"><b>' + esc(m.cargo) + '</b> · ' + esc(m.persona) + '</button>' +
        '<button type="button" data-mh="preguntar" data-v="' + esc(m.persona) + '" title="Enviar la pregunta a ' + esc(m.persona) + '">Preguntar</button>' +
        '<input type="text" class="mh-preg" data-preg="' + esc(m.persona) + '" placeholder="Escribe tu pregunta…" maxlength="500" autocomplete="off" aria-label="Pregunta para ' + esc(m.persona) + '">' + botonOir(m.persona) + '</div>';
    });
    vac.forEach(function (v) {
      h += '<div class="mh-fila mh-vac"><span class="mh-nom">🪑 <b>' + esc(v.cargo) + '</b> · Silla vacía</span><button type="button" disabled>Vacante</button></div>';
    });
    return h + '</section>';
  }
  // Gadgets plegados (Carlos, 12-dic-2026 18:42): por defecto todo compactado; el estado plegado/desplegado vive solo en memoria
  // y vuelve a plegado cada vez que se abre el menú. Las casillas y su persistencia (ConsejoGadgets) no cambian.
  var plegados = { gadgets: true, 'g:leyendas': true, 'g:coetaneos': true };
  function botonPlegar(k, que) {
    var plegado = plegados[k] !== false;
    return '<button type="button" class="mh-pleg" data-mh="plegar" data-v="' + k + '" aria-expanded="' + (!plegado) + '" title="' +
      (plegado ? 'Desplegar ' : 'Plegar ') + esc(que) + '" aria-label="' + (plegado ? 'Desplegar ' : 'Plegar ') + esc(que) + '">' + (plegado ? '▸' : '▾') + '</button>';
  }
  function seccionGadgets(gen) {
    var conPlacas = placas();
    var todos = G.estado.todosDe(), alguno = G.estado.algunoDe();
    var h = '<section class="mh-gadgets"><div class="mh-g-cab">' + botonPlegar('gadgets', 'los gadgets') + '<h4>Gadgets</h4>' +
      '<label><input type="checkbox" data-gadget="*"' + (todos ? ' checked' : '') + (alguno && !todos ? ' data-mixto="1"' : '') + '> <b>Todos</b> <span class="mh-nota">(por defecto, todos apagados)</span></label></div>';
    if (plegados.gadgets !== false) return h + '</section>';
    h += '<div class="mh-g-cuerpo">';
    // Primero los de la mesa que se ve; luego los de la otra.
    [gen, gen === 'leyendas' ? 'coetaneos' : 'leyendas'].forEach(function (g) {
      var lista = G.deMesa(g), activos = lista.filter(function (x) { return G.estado.activo(x.id); }).length;
      var abierto = plegados['g:' + g] === false;
      h += '<div class="mh-g-grupo">' + botonPlegar('g:' + g, MESAS[g]) + '<label><input type="checkbox" data-gadget="*:' + g + '"' + (G.estado.todosDe(g) ? ' checked' : '') +
        (activos && activos < lista.length ? ' data-mixto="1"' : '') + '> ' + esc(MESAS[g]) + '</label><span class="mh-nota">(' + activos + '/' + lista.length + ')</span></div>';
      if (!abierto) return;
      h += '<div class="mh-g-lista" data-grupo="' + g + '">';
      lista.forEach(function (x) {
        var nota = (g === 'coetaneos' && conPlacas && x.sinPlacas) ? ' <span class="mh-nota">(con placas no se ve)</span>' : '';
        if (x.tipo === 'cabecera') nota += ' <span class="mh-nota">(cuando preside él)</span>';
        h += '<label style="padding-left:42px"><input type="checkbox" data-gadget="' + x.id + '"' + (G.estado.activo(x.id) ? ' checked' : '') + '> ' + esc(x.persona) + ' — ' + esc(x.nombre) + nota + '</label>';
      });
      h += '</div>';
    });
    return h + '</div></section>';
  }
  function seccionAtajos() {
    return '<section><h4>Atajos</h4><div class="mh-nota"><kbd>H</kbd> abre y cierra este menú · <kbd>Esc</kbd> lo cierra · <kbd>1</kbd>–<kbd>9</kbd> verbos · <kbd>S</kbd> sonido · ' +
      'en Windows 95 → Demo Ventiladores la <kbd>H</kbd> abre su propio menú.</div></section>';
  }
  function pintar() {
    var el = document.getElementById(ID); if (!el || el.hidden) return;
    var gen = mesa(), prev = leerPreguntas(el);
    el.innerHTML = '<div class="mh-tit"><span>Menú H · Consejo</span><button type="button" data-mh="cerrar" aria-label="Cerrar">×</button></div>' +
      seccionMesa(gen) + seccionVoz() + seccionConsejeros(gen) + seccionGadgets(gen) + seccionAtajos();
    el.querySelectorAll('input[data-mixto]').forEach(function (m) { m.indeterminate = true; });
    restaurarPreguntas(el, prev);
  }
  // Lo escrito en cada casilla (y el foco) sobrevive a los repintados del menú (gadgets, cambio de voz, de mesa…).
  function leerPreguntas(el) {
    var r = { v: {}, foco: null, ini: 0, fin: 0 };
    el.querySelectorAll('input.mh-preg').forEach(function (i) {
      r.v[i.getAttribute('data-preg')] = i.value;
      if (document.activeElement === i) { r.foco = i.getAttribute('data-preg'); r.ini = i.selectionStart; r.fin = i.selectionEnd; }
    });
    return r;
  }
  function restaurarPreguntas(el, r) {
    el.querySelectorAll('input.mh-preg').forEach(function (i) {
      var k = i.getAttribute('data-preg');
      if (r.v[k]) i.value = r.v[k];
      if (r.foco === k) { try { i.focus({ preventScroll: true }); i.setSelectionRange(r.ini, r.fin); } catch (e) {} }
    });
  }
  var vozEscucha = false;
  function abrir() {
    plegados = { gadgets: true, 'g:leyendas': true, 'g:coetaneos': true };   // Gadgets siempre compactados al abrir
    var el = panel(); el.hidden = false; pintar(); leerProyectosVivos();
    if (!vozEscucha && root.AdmiraVoces && root.AdmiraVoces.onModo) { vozEscucha = true; root.AdmiraVoces.onModo(pintar); }   // se repinta si cambia desde otro sitio
    document.documentElement.setAttribute('data-menu-h', '');
  }
  function cerrar() { var el = document.getElementById(ID); if (el) el.hidden = true; document.documentElement.removeAttribute('data-menu-h'); }
  function abierto() { var el = document.getElementById(ID); return !!(el && !el.hidden); }
  function alternar() { if (abierto()) cerrar(); else abrir(); }

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && abierto()) { cerrar(); return; }
    if (!G.esTeclaH(e)) return;
    e.preventDefault(); alternar();
  });
  root.addEventListener(G.EVENTO, pintar);
  function vigilarMesa() {
    var box = document.querySelector('.council-image');
    if (box && root.MutationObserver) new MutationObserver(pintar).observe(box, { attributes: true, attributeFilter: ['data-generation'] });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', vigilarMesa); else vigilarMesa();
  root.ConsejoMenuH = { abrir: abrir, cerrar: cerrar, alternar: alternar, abierto: abierto, demos: DEMOS, demoDe: demoDe, urlDemo: urlDemo };
})(typeof window !== 'undefined' ? window : globalThis);
