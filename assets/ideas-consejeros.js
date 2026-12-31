/* Ideas de los consejeros · pestaña Ideas de admira.live (Carlos, 30-dic-2026 08:43, pt1421u).
 * En lugar de «Escuchar su idea»: resumen en texto de la última idea #ideaIA de cada consejero (Actuales y Leyendas),
 * botón 🔊 para oírla con su voz (AdmiraVoces → /api/consejo/tts, labios redibujados por admira-labios), enlaces al PDF
 * (Inicio › Documentos › Presentaciones) y al Stock, y debajo «Desarrollar la idea» (solo superusuario, con confirmación).
 * Datos: GET /api/consejo/ideas-consejeros (solo con sesión). */
(function (root) {
  'use strict';
  if (root.__ideasConsejeros) return;
  root.__ideasConsejeros = true;
  var API = '/api/consejo/ideas-consejeros';
  var doc = document;
  var estado = { datos: null, sel: null, abierto: true, hablando: false, cargando: false, ocupado: false };

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function vistaIdeas() {
    var p = doc.querySelector('.council-preview');
    return !p || p.dataset.previewView === 'desktop';
  }
  function host() { return doc.getElementById('mac-scumm'); }

  var css = ''
    + '#ideas-consejeros{position:absolute;inset:0;z-index:30;font:12px/1.4 system-ui,-apple-system,"Segoe UI",sans-serif;color:#f3e3b8;pointer-events:none}'
    + '#ideas-consejeros[hidden]{display:none!important}'
    + '#ideas-consejeros *{box-sizing:border-box}'
    + '#ideas-consejeros .ic-panel{pointer-events:auto;position:absolute;left:6px;right:6px;bottom:24px;background:rgba(12,8,3,.94);border:2px solid #8b5a14;box-shadow:2px 2px 0 #000;padding:5px 8px 6px;max-height:46%;overflow:auto}'
    + '#ideas-consejeros .ic-lado{pointer-events:auto;position:absolute;top:34px;width:27%;max-height:calc(100% - 46% - 40px);overflow:auto;background:rgba(12,8,3,.92);border:2px solid #8b5a14;box-shadow:2px 2px 0 #000;padding:6px 8px}'
    + '#ideas-consejeros .ic-izq{left:6px;border-color:#3a7a9a}'
    + '#ideas-consejeros .ic-der{right:6px;border-color:#9a6a3a}'
    + '#ideas-consejeros .ic-lado h4{margin:0 0 4px;font:700 11px/1.3 "Press Start 2P",ui-monospace,monospace;letter-spacing:.3px}'
    + '#ideas-consejeros .ic-izq h4{color:#7fd4ff}#ideas-consejeros .ic-der h4{color:#ffb36b}'
    + '#ideas-consejeros .ic-lado p{margin:0 0 4px;font-size:12px;line-height:1.38}'
    + '#ideas-consejeros .ic-lado .ic-sub{color:#c9a86a;font-size:11px}'
    + '#ideas-consejeros .ic-lado .ic-fuente{font-weight:700;color:#f3e3b8}'
    + '#ideas-consejeros .ic-cab{display:flex;align-items:center;gap:5px;flex-wrap:wrap;margin-bottom:4px}'
    + '#ideas-consejeros .ic-tit{font-weight:700;color:#ffe28c;letter-spacing:.3px;margin-right:4px}'
    + '#ideas-consejeros .ic-grupo{font-size:10px;text-transform:uppercase;letter-spacing:.6px;margin-left:4px}'
    + '#ideas-consejeros .ic-grupo.actuales{color:#7fd4ff}#ideas-consejeros .ic-grupo.leyendas{color:#ffb36b}'
    + '#ideas-consejeros .ic-chip{border:1px solid #8a6735;background:#302416;color:#e8d9b1;padding:1px 6px;cursor:pointer;font:inherit;font-size:11px}'
    + '#ideas-consejeros .ic-chip[aria-pressed="true"]{border-color:#ffe28c;color:#ffe28c;box-shadow:inset 0 -2px 0 #ffe28c}'
    + '#ideas-consejeros .ic-chip.sin{opacity:.55}'
    + '#ideas-consejeros .ic-plegar{margin-left:auto;border:1px solid #8a6735;background:#302416;color:#e8d9b1;cursor:pointer;font:inherit;font-size:11px;padding:1px 7px}'
    + '#ideas-consejeros .ic-card{border-top:1px solid #5a3a1e;padding-top:4px}'
    + '#ideas-consejeros .ic-quien{color:#ffe28c;font-weight:700}'
    + '#ideas-consejeros .ic-lema{color:#c9a86a}'
    + '#ideas-consejeros .ic-resumen{margin:3px 0 4px;color:#f3e3b8;font-size:12.5px}'
    + '#ideas-consejeros .ic-fila{display:flex;align-items:center;gap:8px;flex-wrap:wrap}'
    + '#ideas-consejeros button.ic-btn{border:1px solid #8a6735;background:#302416;color:#ffe28c;cursor:pointer;font:inherit;padding:2px 9px}'
    + '#ideas-consejeros button.ic-btn[aria-pressed="true"]{background:#5a3a1e}'
    + '#ideas-consejeros a{color:#9fd8ff}'
    + '#ideas-consejeros .ic-des{margin-top:5px;display:flex;align-items:center;gap:8px;flex-wrap:wrap}'
    + '#ideas-consejeros .ic-desarrollar{border:2px solid #f0c040!important;background:#a07828!important;color:#1c1004!important;font-weight:700!important;padding:4px 12px!important}'
    + '#ideas-consejeros .ic-desarrollar:disabled{opacity:.55;cursor:default}'
    + '#ideas-consejeros .ic-estado{border:1px solid #8b5a14;padding:2px 7px;font-size:11px}'
    + '#ideas-consejeros .ic-estado.encargado{color:#7fd4ff;border-color:#3498db}'
    + '#ideas-consejeros .ic-estado.curso{color:#ffe28c}'
    + '#ideas-consejeros .ic-estado.publicado{color:#7dff9a;border-color:#3a9a55}'
    + '#ideas-consejeros .ic-msg{font-size:11px;color:#c9a86a}'
    + '#ideas-consejeros .ic-conf{margin-top:5px;border:1px dashed #f0c040;padding:6px;background:#1b130a}'
    + '#ideas-consejeros .ic-vacio{color:#c9a86a;font-style:italic}'
    + '#ideas-consejeros.ic-estrecho .ic-lado{top:34px;width:calc(50% - 9px);max-height:30%}'
    + '#ideas-consejeros.ic-estrecho .ic-lado h4{font-size:9px}'
    + '#ideas-consejeros.ic-estrecho .ic-lado p{font-size:11px}'
    + '#ideas-consejeros.ic-apilado .ic-lado{position:static;width:auto;max-height:none;margin:4px 6px 0}'
    + '#ideas-consejeros.ic-apilado .ic-panel{position:static;max-height:none;margin:4px 6px 24px}'
    + '#ideas-consejeros.ic-apilado{position:absolute;inset:0;height:auto;max-height:none;overflow:auto;pointer-events:auto;background:rgba(6,4,2,.9)}'
    + '#ideas-consejeros.ic-apilado .ic-panel{margin-top:6px}'
    + '#ideas-consejeros.ic-compacto .ic-lado{display:none}'
    + '#ideas-consejeros.ic-compacto .ic-panel{max-height:calc(100% - 30px)}'
    + '#mac-scumm .mac-hoy-idea-plano > video.ic-video-short{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;background:#030806;z-index:3;filter:none}'
    + '#mac-scumm .mac-hoy-idea-plano > video.ic-video-short[hidden]{display:none!important}'
    + '#ideas-consejeros.ic-bajo .ic-lado{display:none}'
    + '#mac-scumm.ic-explicando .mac-idea-equipo, #mac-scumm.ic-explicando .mac-idea-mision{visibility:hidden}';

  function montar() {
    var h = host();
    if (!h || doc.getElementById('ideas-consejeros')) return;
    var st = doc.createElement('style'); st.textContent = css; doc.head.appendChild(st);
    var box = doc.createElement('section');
    box.id = 'ideas-consejeros';
    box.setAttribute('aria-label', 'Ideas de los consejeros');
    if (getComputedStyle(h).position === 'static') h.style.position = 'relative';
    h.appendChild(box);
    for (var t of ['click', 'dblclick', 'pointerdown', 'mousedown']) box.addEventListener(t, function (e) { e.stopPropagation(); });
    box.addEventListener('click', alPulsar);
    // Clic simple sobre la tarjeta (Carlos, 30-dic-2026 12:28): explicación del consejero.
    var clicIdea = null;
    box.addEventListener('click', function (e) {
      if (e.target.closest('button, a, input, select')) return;
      if (!e.target.closest('.ic-card') || !estado.datos) return;
      var c = (estado.datos.consejeros || []).filter(function (x) { return x.id === estado.sel; })[0];
      if (!c || !c.idea) return;
      var pieza = c.idea.pieza;
      if (clicIdea) clearTimeout(clicIdea);
      clicIdea = setTimeout(function () {
        clicIdea = null;
        var abrir = function () { if (window.IdeaImplementar) window.IdeaImplementar.explicacion(pieza); };
        if (window.IdeaImplementar) abrir();
        else { var sc = doc.createElement('script'); sc.src = '/assets/idea-implementar.js'; sc.onload = abrir; doc.head.appendChild(sc); }
      }, 280);
    });
    box.addEventListener('dblclick', function () { if (clicIdea) { clearTimeout(clicIdea); clicIdea = null; } }, true);
    // Doble clic sobre la tarjeta de la idea (Carlos, 30-dic-2026 11:59): ¿implementamos la idea?
    box.addEventListener('dblclick', function (e) {
      if (e.target.closest('button, a, input, select')) return;
      var card = e.target.closest('.ic-card');
      if (!card || !estado.datos) return;
      var c = (estado.datos.consejeros || []).filter(function (x) { return x.id === estado.sel; })[0];
      if (!c || !c.idea) return;
      e.preventDefault();
      var idea = { pieza: c.idea.pieza, titulo: c.idea.titulo || '', consejero: c.persona || '' };
      var abrir = function () { if (window.IdeaImplementar) window.IdeaImplementar.preguntar(idea); };
      if (window.IdeaImplementar) abrir();
      else { var sc = doc.createElement('script'); sc.src = '/assets/idea-implementar.js'; sc.onload = abrir; doc.head.appendChild(sc); }
    });
    cargar();
    setInterval(function () { if (!doc.hidden && vistaIdeas()) cargar(true); }, 60000);
    setInterval(sincronizarVista, 1000);
    var sel = doc.querySelector('.council-chat__destinatario');
    if (sel) sel.addEventListener('change', function () { elegirPorNombre(sel.value || (sel.options[sel.selectedIndex] || {}).text); });
  }

  /** Los bloques laterales terminan justo encima del panel inferior, sea cual sea su altura. */
  function ajustarLados() {
    var box = doc.getElementById('ideas-consejeros');
    if (!box || box.hidden) return;
    var panel = box.querySelector('.ic-panel');
    var alto = panel ? panel.offsetHeight + 30 : 30;
    box.querySelectorAll('.ic-lado').forEach(function (l) { l.style.bottom = alto + 'px'; l.style.maxHeight = ''; });
    var lado = box.querySelector('.ic-lado');
    var estrecho = (host() && host().clientWidth || 9999) < 760;
    var hh = host();
    var compacto = !!hh && hh.clientHeight < 420;
    box.classList.toggle('ic-compacto', compacto);
    // Estrecho y alto: los dos bloques, uno junto al otro, encima del Mac. Estrecho y bajo: se apilan bajo el Mac.
    var apilado = estrecho && compacto;
    box.classList.toggle('ic-apilado', apilado);
    if (apilado) box.querySelectorAll('.ic-lado').forEach(function (l) { l.style.bottom = ''; });
    var bajo = !!lado && !estrecho && !compacto && lado.clientHeight < 70;
    box.classList.toggle('ic-bajo', bajo);
  }

  function sincronizarVista() {
    var box = doc.getElementById('ideas-consejeros');
    if (!box) return;
    var oculto = !vistaIdeas();
    if (box.hidden !== oculto) box.hidden = oculto;
    if (oculto && estado.hablando) { try { root.AdmiraVoces && root.AdmiraVoces.stop(); } catch (e) {} estado.hablando = false; }
    if (oculto || !estado.hablando) mostrarShort(false);
    ajustarLados();
    var hh = host();
    if (hh) hh.classList.toggle('ic-explicando', !oculto && estado.abierto);
  }

  function elegirPorNombre(n) {
    if (!estado.datos || !n) return;
    var k = String(n).toLowerCase();
    var c = estado.datos.consejeros.find(function (x) { return k.indexOf(x.id) >= 0 || k.indexOf(x.persona.toLowerCase()) >= 0 || k.indexOf(x.corto.toLowerCase()) >= 0; });
    if (c && c.id !== estado.sel) { estado.sel = c.id; pintar(); }
  }

  function cargar(silencioso) {
    if (estado.cargando) return Promise.resolve();
    estado.cargando = true;
    return fetch(API, { credentials: 'same-origin', cache: 'no-store', headers: { accept: 'application/json' } })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        if (!d || !d.ok) return;
        estado.datos = d;
        if (!estado.sel) {
          var sel = doc.querySelector('.council-chat__destinatario');
          var nombre = sel ? ((sel.options[sel.selectedIndex] || {}).text || sel.value) : '';
          elegirPorNombre(nombre || 'Steve Jobs');
          if (!estado.sel) estado.sel = 'jobs';
        }
        pintar();
      })
      .catch(function () {})
      .then(function () { estado.cargando = false; });
  }

  function chips(mesa) {
    return estado.datos.consejeros.filter(function (c) { return c.mesa === mesa; }).map(function (c) {
      return '<button type="button" class="ic-chip' + (c.idea ? '' : ' sin') + '" data-ic-sel="' + esc(c.id) + '" aria-pressed="' + (c.id === estado.sel) + '" title="' + esc(c.idea ? c.idea.titulo : 'Todavía sin idea #ideaIA') + '">' + esc(c.corto) + '</button>';
    }).join('');
  }

  function fecha(h) {
    try { return new Date(h).toLocaleString('es-ES', { timeZone: 'Europe/Madrid', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }); } catch (e) { return ''; }
  }

  function pintar() {
    var box = doc.getElementById('ideas-consejeros');
    if (!box || !estado.datos) return;
    var c = estado.datos.consejeros.find(function (x) { return x.id === estado.sel; }) || estado.datos.consejeros[0];
    var lados = '';
    if (estado.abierto && c && c.idea) {
      var o = c.idea.original || {};
      lados = '<aside class="ic-lado ic-izq" data-ic-adaptacion aria-label="Adaptación a AdmiraNeXT"><h4>ADAPTACIÓN · ADMIRA</h4><p class="ic-fuente">' + esc(c.idea.titulo) + (c.idea.lema ? ' <span class="ic-sub">— ' + esc(c.idea.lema) + '</span>' : '') + '</p><p>' + esc(c.idea.adaptacion || c.idea.resumen) + '</p></aside>'
        + '<aside class="ic-lado ic-der" data-ic-original aria-label="Idea original del Short"><h4>IDEA ORIGINAL · SHORT</h4><p class="ic-fuente">' + esc(o.titulo || '') + '</p>' + (o.canal ? '<p class="ic-sub">Canal: ' + esc(o.canal) + '</p>' : '') + '<p>' + esc(o.texto || '') + '</p>' + (o.url ? '<p class="ic-sub"><a href="' + esc(o.url) + '" target="_blank" rel="noopener">Ver el Short original ↗</a></p>' : '') + '</aside>';
    }
    var h = lados + '<div class="ic-panel"><div class="ic-cab"><span class="ic-tit">💡 Ideas de los consejeros</span>'
      + '<span class="ic-grupo actuales">Actuales</span>' + chips('actuales')
      + '<span class="ic-grupo leyendas">Leyendas</span>' + chips('leyendas')
      + (estado.datos.consejeros.some(function (x) { return x.mesa === 'arquitecto'; }) ? '<span class="ic-grupo arquitecto">El Arquitecto</span>' + chips('arquitecto') : '')
      + '<button type="button" class="ic-plegar" data-ic-plegar>' + (estado.abierto ? '▾ Ocultar' : '▴ Ver idea') + '</button></div>';
    if (estado.abierto && c) {
      h += '<div class="ic-card" data-ic-card="' + esc(c.id) + '">';
      if (!c.idea) {
        h += '<div class="ic-quien">' + esc(c.persona) + '</div><p class="ic-resumen ic-vacio">Todavía no hay una idea #ideaIA de ' + esc(c.corto) + '. Aparecerá aquí tras su turno del entrenamiento nocturno.</p>';
      } else {
        var i = c.idea;
        h += '<div><span class="ic-quien">' + esc(c.persona) + '</span> · ' + esc(i.titulo) + (i.edicion ? ' <small>editada</small>' : '') + (i.lema ? ' <span class="ic-lema">— ' + esc(i.lema) + '</span>' : '') + ' <span class="ic-lema">· #ideaIA · Stock #' + esc(i.pieza) + ' · ' + esc(fecha(i.hora)) + '</span></div>';
        h += '<p class="ic-resumen" data-ic-resumen>' + esc(i.resumen) + '</p>';
        h += '<div class="ic-fila"><button type="button" class="ic-btn" data-ic-oir aria-pressed="' + estado.hablando + '">' + (estado.hablando ? '⏹ Parar' : '🔊 Escuchar el resumen') + '</button>';
        if (i.pdf) h += '<a href="' + esc(i.pdf) + '" target="_blank" rel="noopener" title="Inicio › Documentos › Presentaciones">📄 PDF del plan</a>';
        if (i.stock) h += '<a href="' + esc(i.stock) + '" target="_blank" rel="noopener">Stock #' + esc(i.pieza) + ' ↗</a>';
        h += '</div>';
        h += '<div class="ic-des">';
        if (c.desarrollo && c.desarrollo.encargo) {
          var cls = c.desarrollo.estado === 'publicado' ? 'publicado' : (c.desarrollo.estado === 'en curso' ? 'curso' : 'encargado');
          var tiempo = c.tiempoDesarrollo || c.desarrollo.tiempoDesarrollo;
          h += '<span class="ic-estado ' + (tiempo && tiempo.estado === 'desarrollada' ? 'publicado' : cls) + '" data-ic-estado' + (tiempo ? ' title="' + esc(tiempo.detalle || '') + '"' : '') + '>' + (tiempo && tiempo.texto ? esc(tiempo.texto) : 'Desarrollar la idea') + ' · ' + esc(c.desarrollo.estado) + ' · encargo ' + esc(c.desarrollo.etiqueta) + (c.desarrollo.agente ? ' · ' + esc(c.desarrollo.agente) : '') + '</span>';
        } else if (estado.datos.superusuario) {
          h += '<button type="button" class="ic-btn ic-desarrollar" data-ic-desarrollar="' + esc(i.pieza) + '"' + (estado.ocupado ? ' disabled' : '') + '>Desarrollar la idea</button>';
          if (i.primerEncargo) h += '<span class="ic-msg">Primer encargo propuesto: ' + esc(nombreAgente(i.primerEncargo.agente)) + (i.primerEncargo.desde ? ' · ' + esc(i.primerEncargo.desde) + ' → ' + esc(i.primerEncargo.hasta) : '') + '</span>';
        } else {
          h += '<button type="button" class="ic-btn ic-desarrollar" disabled title="Solo Carlos (superusuario) puede desarrollar una idea">Desarrollar la idea</button><span class="ic-msg">Solo el superusuario puede lanzarla.</span>';
        }
        h += '<span class="ic-msg" data-ic-msg role="status"></span></div><div data-ic-conf></div>';
      }
      h += '</div>';
    }
    h += '</div>';
    box.innerHTML = h;
    box.classList.toggle('ic-estrecho', (host() && host().clientWidth || 9999) < 760); ajustarLados();
    sincronizarVista();
    if (estado.hablando) mostrarShort(true);
  }

  function nombreAgente(a) { return { trinity: 'Trinity', neo: 'Neo', morfeo: 'Morfeo', oraculo: 'Oráculo' }[a] || a || ''; }

  function actual() {
    return estado.datos && estado.datos.consejeros.find(function (x) { return x.id === estado.sel; });
  }

  var pausados = [];
  function planosMac() {
    var h = host();
    return h ? Array.from(h.querySelectorAll('.mac-hoy-idea-plano')) : [];
  }
  /** Mientras el consejero explica su idea, el Mac 1984 del preview reproduce el Short que la inspiró (Stock), mudo y en bucle. */
  function mostrarShort(on) {
    var c = actual();
    var url = on && c && c.idea && c.idea.video ? c.idea.video : '';
    planosMac().forEach(function (pl) {
      var v = pl.querySelector('video.ic-video-short');
      if (!url) { if (v) { try { v.pause(); } catch (e) {} v.hidden = true; } return; }
      if (!v) {
        v = doc.createElement('video');
        v.className = 'ic-video-short'; v.muted = true; v.defaultMuted = true; v.loop = true; v.playsInline = true;
        v.setAttribute('muted', ''); v.setAttribute('playsinline', ''); v.setAttribute('aria-label', 'Short que inspiró la idea');
        pl.appendChild(v);
      }
      if (v.getAttribute('src') !== url) v.setAttribute('src', url);
      v.hidden = false;
      var base = pl.querySelector('video.mac-hoy-idea-video');
      if (base && !base.paused) { try { base.pause(); pausados.push(base); } catch (e) {} }
      var pr = v.play(); if (pr && pr.catch) pr.catch(function () {});
    });
    if (!url) { pausados.forEach(function (b) { try { b.play(); } catch (e) {} }); pausados = []; }
  }

  function oir() {
    var c = actual();
    if (!c || !c.idea) return;
    var V = root.AdmiraVoces;
    if (estado.hablando) { try { V && V.stop(); } catch (e) {} estado.hablando = false; mostrarShort(false); pintar(); return; }
    if (!V || typeof V.speak !== 'function') return;
    estado.hablando = true; pintar(); mostrarShort(true);
    var fin = function () { estado.hablando = false; mostrarShort(false); pintar(); };
    try { V.speak(c.persona, c.idea.audio || c.idea.resumen, { lang: 'es-ES', onend: fin, onerror: fin }); } catch (e) { fin(); }
  }

  function confirmar(pieza) {
    var c = actual();
    var zona = doc.querySelector('#ideas-consejeros [data-ic-conf]');
    if (!zona || !c || !c.idea) return;
    var pe = c.idea.primerEncargo || {};
    zona.innerHTML = '<div class="ic-conf" role="alertdialog" aria-label="Confirmar desarrollar la idea">¿Desarrollar «' + esc(c.idea.titulo) + '» de ' + esc(c.persona) + '? Se creará un encargo real de implementación para ' + esc(nombreAgente(pe.agente)) + ' con el primer encargo propuesto en el PDF (#ideaIA · Stock #' + esc(pieza) + ').'
      + '<div class="ic-fila" style="margin-top:6px"><button type="button" class="ic-btn ic-desarrollar" data-ic-confirmar="' + esc(pieza) + '">Sí, crear el encargo</button><button type="button" class="ic-btn" data-ic-cancelar>Cancelar</button></div></div>';
  }

  function desarrollar(pieza, boton) {
    if (estado.ocupado) return;
    estado.ocupado = true;
    if (boton) boton.disabled = true;
    doc.querySelectorAll('#ideas-consejeros [data-ic-desarrollar]').forEach(function (b) { b.disabled = true; });
    var msg = doc.querySelector('#ideas-consejeros [data-ic-msg]');
    if (msg) msg.textContent = 'Creando el encargo…';
    fetch(API, { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ op: 'desarrollar', pieza: Number(pieza), confirmar: true }) })
      .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, d: d }; }); })
      .then(function (x) {
        estado.ocupado = false;
        if (!x.ok || !x.d || !x.d.ok) { pintar(); var m = doc.querySelector('#ideas-consejeros [data-ic-msg]'); if (m) m.textContent = 'No se pudo crear: ' + ((x.d && x.d.error) || 'error'); return; }
        return cargar().then(function () { var m = doc.querySelector('#ideas-consejeros [data-ic-msg]'); if (m) m.textContent = x.d.duplicado ? 'Esta idea ya tenía encargo.' : 'Encargo creado.'; });
      })
      .catch(function () { estado.ocupado = false; pintar(); var m = doc.querySelector('#ideas-consejeros [data-ic-msg]'); if (m) m.textContent = 'Sin conexión.'; });
  }

  function alPulsar(e) {
    var b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.icSel) { estado.sel = b.dataset.icSel; if (estado.hablando) { try { root.AdmiraVoces && root.AdmiraVoces.stop(); } catch (x) {} estado.hablando = false; mostrarShort(false); } pintar(); return; }
    if (b.hasAttribute('data-ic-plegar')) { estado.abierto = !estado.abierto; pintar(); return; }
    if (b.hasAttribute('data-ic-oir')) { oir(); return; }
    if (b.dataset.icDesarrollar) { confirmar(b.dataset.icDesarrollar); return; }
    if (b.hasAttribute('data-ic-cancelar')) { var z = doc.querySelector('#ideas-consejeros [data-ic-conf]'); if (z) z.innerHTML = ''; return; }
    if (b.dataset.icConfirmar) { b.disabled = true; desarrollar(b.dataset.icConfirmar, b); return; }
  }

  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', function () { setTimeout(montar, 800); });
  else setTimeout(montar, 800);
  root.IdeasConsejeros = { recargar: cargar, estado: estado };
})(typeof window !== 'undefined' ? window : globalThis);
