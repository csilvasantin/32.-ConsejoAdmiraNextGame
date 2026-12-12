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
      '#' + ID + ' label{display:flex;align-items:center;gap:6px;margin:2px 0;cursor:pointer}' +
      '#' + ID + ' .mh-nota{color:#505050;font-size:11px}' +
      '#' + ID + ' .mh-grupo{margin:4px 0 2px;font-weight:700}' +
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
      if (acc === 'mesa' && a) { a.cambiarMesa(v); setTimeout(pintar, 60); return; }
      if (acc === 'preguntar' && a) { enviarPregunta(b, v); return; }
      if (acc === 'ficha' && a) { a.ficha(v); return; }
    });
    el.addEventListener('keydown', function (e) {
      var inp = e.target;
      if (e.key !== 'Enter' || !inp || !inp.classList || !inp.classList.contains('mh-preg')) return;
      e.preventDefault(); e.stopPropagation();
      var b = inp.parentNode.querySelector('[data-mh="preguntar"]');
      if (b) enviarPregunta(b, inp.getAttribute('data-preg'));
    });
    el.addEventListener('change', function (e) {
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
    var ok = a.preguntarTexto ? a.preguntarTexto(persona, texto) : (a.preguntar(persona), false);
    if (ok !== false && inp) inp.value = '';
  }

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
      '<div class="mh-nota">Vale para todos los consejeros (también en Win95 y en /voces). Por consejero: <a href="/voces/">/voces</a>.</div></section>';
  }
  function seccionMesa(gen) {
    return '<section><h4>Mesa</h4><div class="mh-fila">' + Object.keys(MESAS).map(function (k) {
      return '<button type="button" data-mh="mesa" data-v="' + k + '" aria-pressed="' + (k === gen) + '">' + MESAS[k] + '</button>';
    }).join('') + '</div></section>';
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
        '<input type="text" class="mh-preg" data-preg="' + esc(m.persona) + '" placeholder="Escribe tu pregunta…" maxlength="500" autocomplete="off" aria-label="Pregunta para ' + esc(m.persona) + '"></div>';
    });
    vac.forEach(function (v) {
      h += '<div class="mh-fila mh-vac"><span class="mh-nom">🪑 <b>' + esc(v.cargo) + '</b> · Silla vacía</span><button type="button" disabled>Vacante</button></div>';
    });
    return h + '</section>';
  }
  function seccionGadgets(gen) {
    var conPlacas = placas();
    var todos = G.estado.todosDe(), alguno = G.estado.algunoDe();
    var h = '<section><h4>Gadgets</h4><label><input type="checkbox" data-gadget="*"' + (todos ? ' checked' : '') + (alguno && !todos ? ' data-mixto="1"' : '') + '> <b>Todos</b> <span class="mh-nota">(por defecto, todos apagados)</span></label>';
    // Primero los de la mesa que se ve; luego los de la otra.
    [gen, gen === 'leyendas' ? 'coetaneos' : 'leyendas'].forEach(function (g) {
      h += '<label class="mh-grupo"><input type="checkbox" data-gadget="*:' + g + '"' + (G.estado.todosDe(g) ? ' checked' : '') + '> ' + esc(MESAS[g]) + '</label>';
      G.deMesa(g).forEach(function (x) {
        var nota = (g === 'coetaneos' && conPlacas && x.sinPlacas) ? ' <span class="mh-nota">(con placas no se ve)</span>' : '';
        if (x.tipo === 'cabecera') nota += ' <span class="mh-nota">(cuando preside él)</span>';
        h += '<label style="padding-left:18px"><input type="checkbox" data-gadget="' + x.id + '"' + (G.estado.activo(x.id) ? ' checked' : '') + '> ' + esc(x.persona) + ' — ' + esc(x.nombre) + nota + '</label>';
      });
    });
    return h + '</section>';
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
    var mix = el.querySelector('input[data-mixto]'); if (mix) mix.indeterminate = true;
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
    var el = panel(); el.hidden = false; pintar();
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
  root.ConsejoMenuH = { abrir: abrir, cerrar: cerrar, alternar: alternar, abierto: abierto };
})(typeof window !== 'undefined' ? window : globalThis);
