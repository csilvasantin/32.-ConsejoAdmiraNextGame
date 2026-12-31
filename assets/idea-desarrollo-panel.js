/* Panel de solo lectura del DeepAgent que desarrolla una idea (Carlos, 31-dic-2026 13:02). */
(function () {
  'use strict';
  if (window.IdeaDesarrolloPanel) return;
  var INTERVALO = 45000;
  var actual = null;
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); };
  var dato = function (v) { return v === null || v === undefined || v === '' ? 'sin dato' : esc(v); };

  function hora(v, segundos) {
    if (!v) return 'sin dato';
    var t = Date.parse(v);
    if (!isFinite(t)) return String(v);
    var fmt = function (ms, o) { return new Intl.DateTimeFormat('es-ES', Object.assign({ timeZone: 'Europe/Madrid' }, o)).format(new Date(ms)); };
    var dia = fmt(t, { year: 'numeric', month: '2-digit', day: '2-digit' });
    var hoy = fmt(Date.now(), { year: 'numeric', month: '2-digit', day: '2-digit' });
    var h = fmt(t, { hour: '2-digit', minute: '2-digit', second: segundos ? '2-digit' : undefined, hourCycle: 'h23' });
    return dia === hoy ? h : fmt(t, { day: '2-digit', month: 'short', year: dia.slice(-4) !== hoy.slice(-4) ? 'numeric' : undefined }).replace(/\./g, '') + ' ' + h;
  }
  function senal(s) {
    if (!s || !s.hora) return 'sin dato';
    var reciente = Date.now() - Date.parse(s.hora) <= 15 * 60 * 1000;
    return esc(hora(s.hora, true)) + ' · ' + dato(s.maquina) + ' · ' + (reciente ? 'reciente' : 'sin señal reciente');
  }

  var CSS = ':host{all:initial}*{box-sizing:border-box}' +
    '.ventana{position:fixed;z-index:2147482900;width:min(700px,calc(100vw - 16px));max-height:calc(100vh - 16px);display:flex;flex-direction:column;background:#c0c0c0;color:#000;border:2px solid;border-color:#fff #404040 #404040 #fff;box-shadow:2px 2px 0 #000;padding:2px;font:12px/1.4 Tahoma,"MS Sans Serif",Arial,sans-serif;resize:both;min-width:min(300px,calc(100vw - 16px));min-height:180px;overflow:hidden}' +
    '.titulo{display:flex;align-items:center;justify-content:space-between;gap:8px;background:linear-gradient(90deg,#000080,#1084d0);color:#fff;padding:3px 4px 3px 6px;font-weight:bold;cursor:move;user-select:none;flex:none}' +
    '.titulo span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
    'button{font:inherit;color:#000;background:#c0c0c0;border:2px solid;border-color:#fff #404040 #404040 #fff;padding:2px 9px;cursor:pointer}button:active{border-color:#404040 #fff #fff #404040}button:focus-visible,a:focus-visible{outline:1px dotted #000;outline-offset:1px}' +
    '.cerrar{width:21px;height:20px;padding:0;font-weight:bold;line-height:14px}' +
    '.cuerpo{overflow:auto;padding:6px 4px 4px;min-height:0}' +
    'fieldset{border:1px solid;border-color:#808080 #fff #fff #808080;margin:0 0 7px;padding:4px 7px 6px;min-width:0}legend{font-weight:bold;padding:0 3px}' +
    '.pares{display:grid;grid-template-columns:125px 1fr 105px 1fr;gap:3px 8px;margin:0}.pares dt{color:#333}.pares dd{margin:0;overflow-wrap:anywhere}' +
    '.falta{background:#fff8cc;padding:5px 6px;border:1px inset #fff;margin-bottom:5px;font-weight:bold}' +
    '.ok{background:#dff3d8}.scroll{overflow:auto;background:#fff;border:2px solid;border-color:#808080 #fff #fff #808080}' +
    'table{min-width:100%;border-collapse:separate;border-spacing:0;table-layout:fixed;width:100%;background:#fff;color:#000}' +
    'th{position:sticky;top:0;background:#c0c0c0;text-align:left;padding:0;font-weight:normal;border:1px solid;border-color:#fff #808080 #808080 #fff;white-space:nowrap}' +
    'th button.orden{width:100%;border:0;padding:3px 8px 3px 4px;text-align:left;overflow:hidden;text-overflow:ellipsis;background:transparent}' +
    '.grip{position:absolute;right:0;top:0;bottom:0;width:7px;cursor:col-resize;touch-action:none;z-index:2}.grip:focus{background:#00008080}' +
    'td{padding:3px 5px;vertical-align:top;border-bottom:1px solid #ddd;overflow-wrap:anywhere}' +
    '.pie{display:flex;justify-content:space-between;align-items:center;gap:6px;border-top:1px solid #808080;padding:4px 3px 1px;flex:none}.acciones{display:flex;gap:4px}' +
    '.aviso{color:#800000;margin:4px 0}.vacio{padding:5px;background:#fff}.texto{white-space:pre-wrap;overflow-wrap:anywhere;margin:4px 0 0}a{color:#000080}details{margin-top:5px}summary{cursor:pointer}ul{margin:4px 0;padding-left:20px}' +
    '@media(max-width:560px){.pares{grid-template-columns:110px 1fr}}';

  function columnas() {
    return {
      activas: { col: 0, dir: -1, anchos: [95, 375, 160] },
      prs: { col: 1, dir: 1, anchos: [230, 285, 115] }
    };
  }

  function tabla(p, id, heads, rows, vacio) {
    if (!rows.length) return '<div class="vacio">' + esc(vacio) + '</div>';
    var c = p.cols[id];
    var orden = rows.slice().sort(function (a, b) {
      var x = a.v[c.col], y = b.v[c.col];
      var n = typeof x === 'number' && typeof y === 'number' ? x - y : String(x == null ? '' : x).localeCompare(String(y == null ? '' : y), 'es', { numeric: true });
      return n * c.dir;
    });
    var total = c.anchos.reduce(function (a, b) { return a + b; }, 0);
    return '<div class="scroll"><table data-tabla="' + id + '" style="width:' + total + 'px"><colgroup>' +
      c.anchos.map(function (w) { return '<col style="width:' + w + 'px">'; }).join('') + '</colgroup><thead><tr>' +
      heads.map(function (h, i) {
        var aria = c.col === i ? (c.dir === 1 ? 'ascending' : 'descending') : 'none';
        return '<th aria-sort="' + aria + '"><button type="button" class="orden" data-orden="' + id + '" data-col="' + i + '">' + esc(h) + (c.col === i ? (c.dir === 1 ? ' ▲' : ' ▼') : '') +
          '</button><span class="grip" role="separator" aria-orientation="vertical" aria-label="Cambiar ancho de ' + esc(h) + '" tabindex="0" data-grip="' + id + '" data-col="' + i + '"></span></th>';
      }).join('') + '</tr></thead><tbody>' +
      orden.map(function (r) { return '<tr>' + r.h.map(function (h) { return '<td>' + h + '</td>'; }).join('') + '</tr>'; }).join('') +
      '</tbody></table></div>';
  }

  function contenido(p) {
    var d = p.datos;
    if (!d) return p.error ? '<p class="aviso">' + esc(p.error) + '</p>' : '<p>Consultando el desarrollo…</p>';
    var f = d.falta || {}, e = d.encargo || {};
    var h = '';
    if (p.error) h += '<p class="aviso">' + esc(p.error) + ' Se conservan los últimos datos recibidos.</p>';
    (d.avisos || []).forEach(function (a) { h += '<p class="aviso">' + esc(a) + '</p>'; });
    h += '<fieldset><legend>Quién la desarrolla</legend><dl class="pares">' +
      '<dt>DeepAgent</dt><dd><b>' + dato(d.agente) + '</b></dd><dt>Máquina</dt><dd>' + dato(d.maquina) + '</dd>' +
      '<dt>Encargo</dt><dd>' + (e.numero ? esc('#' + e.numero) + (e.etiqueta && e.etiqueta !== '#' + e.numero ? ' (' + esc(e.etiqueta) + ')' : '') : 'sin dato') + '</dd>' +
      '<dt>Estado</dt><dd><b>' + dato(e.estadoTexto || e.estado) + '</b></dd>' +
      '<dt>Inicio</dt><dd>' + esc(hora(d.inicio)) + '</dd>' +
      (d.fin ? '<dt>Fin</dt><dd>' + esc(hora(d.fin)) + '</dd>' : '') +
      '<dt style="grid-column:1">Última presencia</dt><dd style="grid-column:2/-1">' + senal(d.presencia) + '</dd>';
    if (d.pulso) h += '<dt>Pulso de la máquina</dt><dd style="grid-column:2/-1">' + senal(d.pulso) + '</dd>';
    if (d.actividad) h += '<dt>Última actividad</dt><dd style="grid-column:2/-1">' + senal(d.actividad) + '</dd>';
    if (d.tareaActual) h += '<dt>Actividad actual</dt><dd style="grid-column:2/-1">' + esc(d.tareaActual) + '</dd>';
    h += '</dl></fieldset>';

    var pendientes = f.pendientes || [];
    h += '<fieldset><legend>Cuánto falta</legend>';
    if (pendientes.length) h += '<div class="falta">' + pendientes.map(esc).join(' · ') + '</div>';
    else if (d.demo && ['done', 'published', 'publicado'].indexOf(e.estado) >= 0) h += '<div class="falta ok">El encargo está terminado y la demo Win95 está publicada.</div>';
    h += '<dl class="pares"><dt>Progreso</dt><dd>' + (typeof f.porcentaje === 'number' ? esc(f.porcentaje) + ' %' + (f.fuentePorcentaje ? ' (' + esc(f.fuentePorcentaje) + ')' : '') : 'sin dato') +
      '</dd><dt>ETA</dt><dd>' + (f.eta ? esc(/^\d{4}-\d{2}-\d{2}T/.test(f.eta) ? hora(f.eta) : f.eta) : 'sin dato') + '</dd>' +
      '<dt>Pasos del plan</dt><dd>' + (f.pasos ? esc(f.pasos.hechos + ' de ' + f.pasos.total + ' completados') + (f.pasos.sinDato ? ' (' + esc(f.pasos.sinDato) + ' sin dato)' : '') : 'sin dato') + '</dd>' +
      '<dt>Fechas previstas</dt><dd>' + (f.desde || f.hasta ? dato(f.desde) + ' → ' + dato(f.hasta) : 'sin dato') + '</dd>';
    if (f.limite) h += '<dt>Fecha límite</dt><dd>' + esc(f.limite.length > 10 ? hora(f.limite) : f.limite) + '</dd>';
    h += '<dt>Demo Win95</dt><dd style="grid-column:2/-1">';
    if (d.demo && /^\/(?!\/)[A-Za-z0-9_./?=&%#-]+$/.test(d.demo.url)) h += 'Sí · <a href="' + esc(d.demo.url) + '" target="_blank" rel="noopener noreferrer">' + dato(d.demo.titulo || 'Abrir demo') + '</a>';
    else if (d.demo) h += 'Sí · ' + dato(d.demo.titulo);
    else h += 'No hay una demo publicada para esta idea' + (d.demoEnPr ? ' · preparada en la PR #' + esc(d.demoEnPr) + ', aún sin publicar' : '');
    h += '</dd></dl>';
    if (f.pasos && f.pasos.pendientes && f.pasos.pendientes.length) h += '<ul>' + f.pasos.pendientes.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>';
    (d.siguientes || []).forEach(function (s) { h += '<div style="margin-top:4px"><b>Siguiente paso:</b> ' + esc(s) + '</div>'; });
    h += '</fieldset>';

    var prNombre = function (pr) {
      var repo = String(pr.repo || '').split('/')[1] || '';
      return (repo === '32.-ConsejoAdmiraNextGame' ? 'Win95' : repo) + ' #' + pr.numero;
    };
    h += '<fieldset><legend>Pull requests</legend>' + tabla(p, 'prs', ['PR', 'Título', 'Estado'], (d.prs || []).map(function (pr) {
      var link = /^https:\/\/github\.com\/csilvasantin\/[A-Za-z0-9_.-]+\/pull\/\d+$/.test(pr.url || '')
        ? '<a href="' + esc(pr.url) + '" target="_blank" rel="noopener noreferrer">' + esc(prNombre(pr)) + '</a>' : esc(prNombre(pr));
      return { v: [prNombre(pr), pr.titulo || '', pr.estado || ''], h: [link, dato(pr.titulo), dato(pr.estado)] };
    }), 'Sin dato de PR') + '</fieldset>';

    h += '<fieldset><legend>Última actividad · hora de Madrid</legend>' + tabla(p, 'activas', ['Hora', 'Detalle', 'Fuente'], (d.actividades || []).map(function (a) {
      return { v: [Date.parse(a.hora) || 0, a.texto || '', a.fuente || ''], h: [esc(hora(a.hora, true)), dato(a.texto), dato(a.fuente)] };
    }), 'Sin dato') + '';
    if (d.informe) h += '<details id="informe"' + (p.informeAbierto ? ' open' : '') + '><summary>Última respuesta del DeepAgent</summary><p class="texto">' + esc(d.informe) + '</p></details>';
    h += '</fieldset>';
    return h;
  }

  function pintar(p) {
    if (actual !== p) return;
    var cuerpo = p.root.querySelector('.cuerpo');
    var top = cuerpo.scrollTop;
    var scrolls = Array.prototype.map.call(cuerpo.querySelectorAll('.scroll'), function (x) { return x.scrollLeft; });
    var foco = p.root.activeElement;
    var marca = foco && foco.getAttribute('data-orden') ? '[data-orden="' + foco.getAttribute('data-orden') + '"][data-col="' + foco.getAttribute('data-col') + '"]' : '';
    cuerpo.innerHTML = contenido(p);
    cuerpo.scrollTop = top;
    Array.prototype.forEach.call(cuerpo.querySelectorAll('.scroll'), function (x, i) { x.scrollLeft = scrolls[i] || 0; });
    if (marca) { var n = cuerpo.querySelector(marca); if (n) n.focus({ preventScroll: true }); }
    p.root.querySelector('.estado-pie').textContent = (p.datos ? 'Actualizado ' + hora(p.datos.actualizado, true) + ' · ' : '') + 'Se actualiza cada 45 s · solo lectura';
    if (p.datos && p.datos.titulo) p.root.querySelector('.titulo span').textContent = 'Desarrollo · #' + p.pieza + ' · ' + p.datos.titulo;
  }

  function programar(p) {
    clearTimeout(p.timer);
    if (actual !== p) return;
    p.timer = setTimeout(function () { cargar(p); }, INTERVALO);
  }

  function cargar(p) {
    if (actual !== p || p.cargando) return;
    clearTimeout(p.timer);
    p.cargando = true;
    var control = typeof AbortController !== 'undefined' ? new AbortController() : null;
    p.control = control;
    var timeout = setTimeout(function () { if (control) control.abort(); }, 25000);
    fetch('/api/consejo/ideas-desarrollo-panel?pieza=' + encodeURIComponent(p.pieza), {
      method: 'GET', credentials: 'same-origin', cache: 'no-store', headers: { accept: 'application/json' }, signal: control ? control.signal : undefined
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (d) {
        if (r.status === 401 || r.status === 403) {
          p.datos = null;
          throw new Error('Inicia sesión para ver el desarrollo.');
        }
        if (!r.ok || !d.ok) {
          if (r.status === 404) p.datos = null;
          throw new Error(d.error || 'No se ha podido actualizar el desarrollo.');
        }
        if (Number(d.pieza) !== p.pieza) throw new Error('La respuesta no corresponde a esta idea.');
        p.datos = d; p.error = '';
      });
    }).catch(function (e) {
      p.error = e && e.name === 'AbortError' ? 'La consulta ha tardado demasiado.' : (e && e.message) || 'No se ha podido actualizar el desarrollo.';
    }).then(function () {
      clearTimeout(timeout);
      p.cargando = false;
      if (actual !== p) return;
      if (p.redimensionando) p.pendientePintar = true; else pintar(p);
      programar(p);
    });
  }

  function cerrar() {
    var p = actual;
    if (!p) return;
    actual = null;
    clearTimeout(p.timer);
    if (p.control) p.control.abort();
    p.host.remove();
    try { if (p.previo && p.previo.isConnected) p.previo.focus({ preventScroll: true }); } catch (_) {}
  }

  function aplicarAncho(p, id, i, w) {
    var c = p.cols[id];
    c.anchos[i] = Math.max(50, Math.min(1000, Math.round(w)));
    var t = p.root.querySelector('table[data-tabla="' + id + '"]');
    if (!t) return;
    t.querySelectorAll('col')[i].style.width = c.anchos[i] + 'px';
    t.style.width = c.anchos.reduce(function (a, b) { return a + b; }, 0) + 'px';
  }

  function abrir(opciones) {
    var pieza = Number(opciones && opciones.pieza);
    if (!Number.isInteger(pieza) || pieza <= 0) return;
    if (actual && actual.pieza === pieza) { cargar(actual); return; }
    if (actual) {
      var previoAnterior = actual.previo;
      cerrar();
      if (!opciones.origen) opciones.origen = previoAnterior;
    }
    var host = document.createElement('div');
    host.id = 'idea-desarrollo-panel';
    var root = host.attachShadow({ mode: 'open' });
    var estrecho = window.innerWidth < 720;
    var cols = columnas();
    if (estrecho) { cols.activas.anchos = [80, 190, 100]; cols.prs.anchos = [105, 150, 85]; }
    else {
      var disp = Math.min(700, window.innerWidth - 16) - 44;
      cols.activas.anchos = [110, Math.max(180, disp - 245), 135];
      cols.prs.anchos = [135, Math.max(180, disp - 235), 100];
    }
    var p = { pieza: pieza, host: host, root: root, datos: null, error: '', cols: cols, previo: opciones.origen || document.activeElement, timer: null };
    actual = p;
    root.innerHTML = '<style>' + CSS + '</style><section class="ventana" role="dialog" aria-modal="false" aria-label="Desarrollo de la idea #' + pieza + '" tabindex="-1">' +
      '<div class="titulo"><span></span><button type="button" class="cerrar" aria-label="Cerrar" title="Cerrar">×</button></div>' +
      '<div class="cuerpo"></div><div class="pie"><span class="estado-pie"></span><div class="acciones"><button type="button" data-explicar>Ver explicación</button><button type="button" data-refrescar>Actualizar</button></div></div></section>';
    root.querySelector('.titulo span').textContent = 'Desarrollo · #' + pieza + (opciones.titulo ? ' · ' + opciones.titulo : '');
    document.body.appendChild(host);
    var v = root.querySelector('.ventana');
    v.style.left = Math.max(8, (window.innerWidth - v.offsetWidth) / 2) + 'px';
    v.style.top = Math.max(8, Math.min(35, window.innerHeight * 0.03)) + 'px';
    if (opciones.sinExplicacion || !window.IdeaImplementar) root.querySelector('[data-explicar]').hidden = true;

    ['click', 'dblclick', 'pointerdown', 'mousedown'].forEach(function (tipo) {
      host.addEventListener(tipo, function (e) { e.stopPropagation(); });
    });
    root.addEventListener('keydown', function (e) {
      e.stopPropagation();
      if (e.key === 'Escape') { e.preventDefault(); cerrar(); return; }
      var g = e.target.closest && e.target.closest('[data-grip]');
      if (g && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
        e.preventDefault();
        var id = g.getAttribute('data-grip'), i = Number(g.getAttribute('data-col'));
        aplicarAncho(p, id, i, p.cols[id].anchos[i] + (e.key === 'ArrowRight' ? 10 : -10));
      }
    });
    root.addEventListener('toggle', function (e) { if (e.target.id === 'informe') p.informeAbierto = e.target.open; }, true);
    root.addEventListener('click', function (e) {
      var t = e.target;
      if (t.closest('.cerrar')) { cerrar(); return; }
      if (t.closest('[data-refrescar]')) { cargar(p); return; }
      if (t.closest('[data-explicar]')) {
        cerrar();
        if (window.IdeaImplementar) window.IdeaImplementar.explicacion(p.pieza);
        return;
      }
      var o = t.closest('[data-orden]');
      if (o) {
        var c = p.cols[o.getAttribute('data-orden')], i = Number(o.getAttribute('data-col'));
        c.dir = c.col === i ? -c.dir : 1; c.col = i; pintar(p);
      }
    });
    root.addEventListener('pointerdown', function (e) {
      var g = e.target.closest && e.target.closest('[data-grip]');
      if (g && e.button === 0) {
        e.preventDefault(); e.stopPropagation();
        var id = g.getAttribute('data-grip'), i = Number(g.getAttribute('data-col'));
        var x = e.clientX, inicial = p.cols[id].anchos[i];
        p.redimensionando = true;
        try { g.setPointerCapture(e.pointerId); } catch (_) {}
        var mover = function (ev) { aplicarAncho(p, id, i, inicial + ev.clientX - x); };
        var fin = function () {
          g.removeEventListener('pointermove', mover);
          g.removeEventListener('pointerup', fin);
          g.removeEventListener('pointercancel', fin);
          p.redimensionando = false;
          if (p.pendientePintar) { p.pendientePintar = false; pintar(p); }
        };
        g.addEventListener('pointermove', mover);
        g.addEventListener('pointerup', fin);
        g.addEventListener('pointercancel', fin);
        return;
      }
      var titulo = e.target.closest && e.target.closest('.titulo');
      if (titulo && !e.target.closest('button') && e.button === 0) {
        var r = v.getBoundingClientRect(), sx = e.clientX, sy = e.clientY;
        try { titulo.setPointerCapture(e.pointerId); } catch (_) {}
        var mv = function (ev) {
          v.style.left = Math.max(0, Math.min(window.innerWidth - 80, r.left + ev.clientX - sx)) + 'px';
          v.style.top = Math.max(0, Math.min(window.innerHeight - 30, r.top + ev.clientY - sy)) + 'px';
        };
        var fn = function () {
          titulo.removeEventListener('pointermove', mv);
          titulo.removeEventListener('pointerup', fn);
          titulo.removeEventListener('pointercancel', fn);
        };
        titulo.addEventListener('pointermove', mv);
        titulo.addEventListener('pointerup', fn);
        titulo.addEventListener('pointercancel', fn);
      }
    });
    pintar(p);
    root.querySelector('.cerrar').focus({ preventScroll: true });
    cargar(p);
  }

  window.IdeaDesarrolloPanel = {
    abrir: abrir, cerrar: cerrar,
  };
  window.addEventListener('pagehide', function () { if (actual) cerrar(); });

})();
