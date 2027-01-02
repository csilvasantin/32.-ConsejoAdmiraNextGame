/* Win95 · estado de la interfaz guardada en local (2-ene-2027). ES/EN.
   Mismos colores que los contenidos: verde guardado, rojo descargando, blanco aún no empezado. */
(function () {
if (!('serviceWorker' in navigator)) return;
  try { if (window.top !== window) return; } catch (e) { return; }

  var COLORES = { descargada: '#00ff00', descargando: '#ff4d4d', pendiente: '#ffffff' };
  var datos = null, progreso = null, consultando = false, repetir = false;
  var panel = null, ventana = null, ocultarTimer = null, cerradoId = 0, ultimoId = 0;
  var abiertos = {}, idiomaAnterior = '';

  function en() {
    var l = (document.documentElement.getAttribute('lang') || '').toLowerCase();
    if (/^en(?:-|$)/.test(l)) return true;
    if (/^es(?:-|$)/.test(l)) return false;
    return /^\/windows95(\/|$)/i.test(location.pathname);
  }
  function t(es, ingles) { return en() ? ingles : es; }
  function el(tag, cls, texto) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (texto !== undefined && texto !== null) e.textContent = texto;
    return e;
  }
  function visible(e) {
    if (!e || !e.isConnected) return false;
    var s = getComputedStyle(e);
    if (s.display === 'none' || s.visibility === 'hidden') return false;
    var r = e.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  }
  function listo() {
    var h = document.documentElement;
    if (!document.body || window.__win95Salida) return false;
    if (h.classList.contains('booting') || h.classList.contains('gate-locked')) return false;
    return !visible(document.getElementById('boot')) && !visible(document.getElementById('boot-frame')) && !visible(document.getElementById('admira-gate'));
  }
  function sello(v) {
    var m = /r\d+/.exec(String(v || ''));
    return m ? m[0] : '';
  }
  function titulo() {
    var v = sello(datos && (datos.version || (datos.progreso && datos.progreso.version) || datos.versionCatalogo));
    if (!v && progreso) v = sello(progreso.version);
    return t('Interfaz guardada en local', 'Interface saved locally') + (v ? ' · ' + v : '');
  }
  function tamano(n) {
    n = Number(n) || 0;
    if (n === 0) return '0 KB';
    if (n < 1024) return n + ' B';
    if (n < 1024 * 1024) return (n / 1024).toFixed(n < 10240 ? 1 : 0).replace('.', en() ? '.' : ',') + ' KB';
    return (n / 1024 / 1024).toFixed(1).replace('.', en() ? '.' : ',') + ' MB';
  }
  function nombreEstado(s) {
    if (s === 'descargada') return t('Descargado', 'Downloaded');
    if (s === 'descargando') return t('Descargando', 'Downloading');
    return t('Sin empezar', 'Not started');
  }
  function cuadrado(s) {
    var q = el('span', 'w95dl-color');
    q.setAttribute('data-dl', s);
    q.style.backgroundColor = COLORES[s] || COLORES.pendiente;
    q.setAttribute('aria-hidden', 'true');
    return q;
  }
  function interseca(a, b, margen) {
    margen = margen || 0;
    return a.left < b.right + margen && a.right + margen > b.left && a.top < b.bottom + margen && a.bottom + margen > b.top;
  }
  function area(a, b) {
    var w = Math.min(a.right, b.right) - Math.max(a.left, b.left);
    var h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
    return w > 0 && h > 0 ? w * h : 0;
  }

  function pantallaPequena() {
    var etapa = document.getElementById('stage');
    var r = etapa ? etapa.getBoundingClientRect() : null;
    return window.innerWidth <= 900 || window.innerHeight <= 520 || !!(r && r.width && (r.width <= 900 || r.height <= 520));
  }
  function logoTapado(d) {
    if (!d) return false;
    var a = d.getBoundingClientRect(), tapado = false;
    document.querySelectorAll('#wall .art, #wall .art svg, #wall img').forEach(function (e) {
      if (!visible(e)) return;
      var b = e.getBoundingClientRect(), etapa = document.getElementById('stage');
      if (etapa) {
        var r = etapa.getBoundingClientRect();
        if (b.width >= r.width * .85 && b.height >= r.height * .85) return;
      }
      if (area(a, b) > 0) tapado = true;
    });
    return tapado;
  }

  // Busca un hueco dentro del escritorio que no tape iconos, ventanas, el logotipo ni otros avisos.
  function colocarCompacto(d) {
    var taskbar = document.getElementById('taskbar');
    var tray = document.getElementById('tray');
    var etapa = document.getElementById('stage');
    var sr = etapa ? etapa.getBoundingClientRect() : null;
    if (taskbar && etapa) {
      var br = taskbar.getBoundingClientRect();
      var auto = etapa.classList.contains('tb-auto') && !taskbar.classList.contains('tb-show');
      var dentro = br.width > br.height && br.height > 0 && br.top < Math.min(window.innerHeight, sr.bottom) - 2 && br.top >= sr.top;
      // Integrado en la barra de tareas no puede tapar el fondo de pantalla.
      if ((dentro || auto) && getComputedStyle(taskbar).display !== 'none' && getComputedStyle(taskbar).display !== '') {
        if (d.parentNode !== taskbar) {
          if (tray && tray.parentNode === taskbar) taskbar.insertBefore(d, tray);
          else taskbar.appendChild(d);
        }
        d.style.left = ''; d.style.top = ''; d.style.right = ''; d.style.bottom = ''; d.style.maxWidth = ''; d.style.width = '';
        return;
      }
    }
    if (d.parentNode !== document.body) document.body.appendChild(d);
    d.style.width = Math.min(190, Math.max(100, (sr ? sr.width : window.innerWidth) - 12)) + 'px';
    colocarEnEscritorio(d);
  }

  function colocarLibre(d) {
    if (d.id === 'win95-ui-descarga') {
      var compacto = d.classList.contains('w95dl-compacto');
      if (!compacto && pantallaPequena()) { pintarPanel(); return; }
      if (compacto) {
        if (!pantallaPequena() && !d._compactoForzado) { pintarPanel(); return; }
        colocarCompacto(d); return;
      }
      colocarEnEscritorio(d);
      if (logoTapado(d)) {
        d._compactoForzado = true;
        pintarPanel();
      }
      return;
    }
    colocarEnEscritorio(d);
  }

  function colocarEnEscritorio(d) {
    var etapa = document.getElementById('stage');
    if (!etapa) return;
    var r = etapa.getBoundingClientRect();
    if (!r.width || !r.height) return;
    var barra = document.getElementById('taskbar');
    var br = barra && visible(barra) ? barra.getBoundingClientRect() : null;
    var lim = {
      left: Math.max(0, r.left) + 6, top: Math.max(0, r.top) + 6,
      right: Math.min(window.innerWidth, r.right) - 6,
      bottom: Math.min(window.innerHeight, r.bottom, br && br.top > r.top ? br.top : r.bottom) - 6
    };
    d.style.maxWidth = Math.max(120, lim.right - lim.left) + 'px';
    var dr = d.getBoundingClientRect();
    var w = dr.width || d.offsetWidth, h = dr.height || d.offsetHeight;
    if (!w || !h) return;

    var obst = [];
    document.querySelectorAll('#desk > .icon, #stage > .icon').forEach(function (e) {
      if (visible(e)) obst.push({ r: e.getBoundingClientRect(), peso: 100 });
    });
    document.querySelectorAll('#wall .art, #wall img').forEach(function (e) {
      if (!visible(e)) return;
      var q = e.getBoundingClientRect();
      // Un fondo personalizado puede ocupar toda la pantalla.
      if (q.width < r.width * .85 || q.height < r.height * .85) obst.push({ r: q, peso: 10000 });
    });
    document.querySelectorAll('#desk .win, #stage > .win, #trayAviso, #win95-ui-aviso, #win95-ui-descarga, #win95-ui-local').forEach(function (e) {
      if (e === d || !visible(e)) return;
      obst.push({ r: e.getBoundingClientRect(), peso: e.id === 'win95-ui-aviso' || e.id === 'win95-ui-descarga' ? 150 : 25 });
    });

    function coste(x, y) {
      var c = { left: x, top: y, right: x + w, bottom: y + h };
      var total = 0;
      obst.forEach(function (o) {
        var a = area({ left: c.left - 3, top: c.top - 3, right: c.right + 3, bottom: c.bottom + 3 }, o.r);
        if (a) total += o.peso * (1000 + a);
      });
      return total;
    }
    function poner(x, y) {
      d.style.left = Math.round(x) + 'px';
      d.style.top = Math.round(y) + 'px';
      d.style.right = 'auto';
      d.style.bottom = 'auto';
    }
    // Conservar el sitio mientras siga libre evita que el aviso salte durante la descarga.
    if (d.style.left && d.style.top) {
      var ax = parseFloat(d.style.left), ay = parseFloat(d.style.top);
      if (ax >= lim.left - 1 && ay >= lim.top - 1 && ax + w <= lim.right + 1 && ay + h <= lim.bottom + 1 && coste(ax, ay) === 0) return;
    }
    var maxX = Math.max(lim.left, lim.right - w), maxY = Math.max(lim.top, lim.bottom - h);
    var mejor = null;
    var paso = 10;
    for (var y = maxY; y >= lim.top - .1; y -= paso) {
      for (var x = maxX; x >= lim.left - .1; x -= paso) {
        var c = coste(x, y) + (maxY - y) * .12 + Math.abs((x + w / 2) - (lim.left + lim.right) / 2) * .08;
        if (!mejor || c < mejor.c) mejor = { x: x, y: y, c: c };
      }
    }
    var esquinas = [[lim.left, lim.top], [maxX, lim.top], [lim.left, maxY], [maxX, maxY]];
    esquinas.forEach(function (p) {
      var c = coste(p[0], p[1]) + (maxY - p[1]) * .12 + Math.abs((p[0] + w / 2) - (lim.left + lim.right) / 2) * .08;
      if (!mejor || c < mejor.c) mejor = { x: p[0], y: p[1], c: c };
    });
    if (mejor) poner(mejor.x, mejor.y);
  }

  var css = el('style');
  css.id = 'win95-ui-descargas-css';
  css.textContent = [
    '#win95-ui-descarga,#win95-ui-local{position:fixed;box-sizing:border-box;background:#c0c0c0;color:#000;border:2px solid;border-color:#fff #404040 #404040 #fff;box-shadow:1px 1px 0 #000,inset 1px 1px #dfdfdf;padding:3px;font:11px/1.35 "MS Sans Serif",Tahoma,Arial,sans-serif;z-index:2147482000}',
    '#win95-ui-descarga{width:290px}#win95-ui-local{display:flex;flex-direction:column;z-index:2147482500}',
    '#win95-ui-descarga .w95dl-tb,#win95-ui-local .w95dl-tb{display:flex;align-items:center;justify-content:space-between;gap:5px;background:linear-gradient(90deg,#000080,#1084d0);color:#fff;font-weight:bold;padding:2px 3px 2px 5px;min-height:18px}',
    '#win95-ui-descarga .w95dl-tb span,#win95-ui-local .w95dl-tb span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '#win95-ui-descarga button,#win95-ui-local button{box-sizing:border-box;background:#c0c0c0;color:#000;border:2px solid;border-color:#fff #404040 #404040 #fff;font:11px "MS Sans Serif",Tahoma,Arial,sans-serif;padding:2px 8px;cursor:pointer}',
    '#win95-ui-descarga .w95dl-x,#win95-ui-local .w95dl-x{flex:none;width:18px;height:17px;padding:0;line-height:11px;font-weight:bold}',
    '.w95dl-cuerpo{padding:7px}.w95dl-barra{display:flex;height:14px;background:#fff;border:2px solid;border-color:#808080 #fff #fff #808080;margin:6px 0;overflow:hidden;box-sizing:content-box}',
    '.w95dl-barra>span{display:block;height:100%;border-right:1px solid transparent;box-sizing:border-box}',
    '.w95dl-leyenda{display:flex;flex-wrap:wrap;gap:4px 9px;background:#000;padding:4px 5px}',
    '.w95dl-leyenda>span,.w95dl-estado{display:inline-flex;align-items:center;gap:4px;white-space:nowrap}',
    '.w95dl-color{display:inline-block;flex:none;width:9px;height:9px;border:1px solid #808080;box-sizing:border-box}',
    '#win95-ui-local .w95dl-resumen{padding:7px}',
    '#win95-ui-local .w95dl-lista{flex:1;min-height:0;overflow:auto;background:#000;margin:0 4px;border:2px solid;border-color:#808080 #fff #fff #808080;color:#fff}',
    '#win95-ui-local details{border-bottom:1px solid #404040}',
    '#win95-ui-local summary{cursor:pointer;padding:5px 4px;background:#101010;color:#fff}',
    '#win95-ui-local summary .w95dl-grupo{display:inline-flex;align-items:center;gap:8px;flex-wrap:wrap}',
    '#win95-ui-local .w95dl-file{display:grid;grid-template-columns:minmax(0,1fr) 90px 65px;gap:5px;align-items:center;padding:3px 5px 3px 18px;border-top:1px solid #202020}',
    '#win95-ui-local .w95dl-file .w95dl-nombre{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '#win95-ui-local .w95dl-file .w95dl-size{text-align:right}',
    '#win95-ui-local .w95dl-pie{display:flex;justify-content:space-between;align-items:center;gap:6px;padding:6px 4px 2px}',
    '#win95-ui-local input{box-sizing:border-box;width:100%;margin:7px 0 0;background:#fff;color:#000;border:2px solid;border-color:#808080 #fff #fff #808080;font:11px Tahoma,Arial,sans-serif;padding:2px 4px}',
    '#trayInterfaz{display:inline-flex;align-items:center;justify-content:center;margin-right:5px;width:16px;height:16px;background:#000;cursor:pointer;border:1px solid #808080;box-sizing:border-box}',
    '#trayInterfaz .w95dl-color{width:9px;height:11px;border:0}',
    '#trayInterfaz:focus-visible{outline:1px dotted #000}',
    '.w95dl-botones{display:flex;justify-content:flex-end;gap:4px;margin-top:6px}',
    '#win95-ui-descarga.w95dl-compacto{display:flex;align-items:center;gap:4px;width:190px;height:22px;padding:1px 3px;border-width:1px;box-shadow:none;background:#000;color:#fff;font:10px/1 Tahoma,Arial,sans-serif;cursor:pointer;overflow:hidden;white-space:nowrap}',
    '#taskbar>#win95-ui-descarga.w95dl-compacto{position:relative;left:auto!important;top:auto!important;flex:0 1 148px;width:148px;min-width:66px;margin:0 4px 0 0;align-self:center;z-index:1}',
    '#win95-ui-descarga .w95dl-mini-barra{flex:1;min-width:18px;height:11px;margin:0;border:1px solid #808080;box-sizing:border-box}',
    '#win95-ui-descarga .w95dl-mini-n{display:inline-flex;align-items:center;flex:none;font-variant-numeric:tabular-nums}',
    '#win95-ui-descarga.w95dl-compacto:focus-visible{outline:1px dotted #fff;outline-offset:-2px}'
  ].join('\n');

  function leyenda(cuenta) {
    var l = el('div', 'w95dl-leyenda');
    ['descargada', 'descargando', 'pendiente'].forEach(function (s) {
      var item = el('span');
      item.setAttribute('data-dl', s);
      item.style.color = COLORES[s];
      item.appendChild(cuadrado(s));
      item.appendChild(el('span', '', nombreEstado(s) + ': ' + (cuenta[s] || 0)));
      l.appendChild(item);
    });
    return l;
  }
  function barraProgreso(c, total) {
    total = Math.max(1, total || 0);
    var b = el('div', 'w95dl-barra');
    b.setAttribute('role', 'progressbar');
    b.setAttribute('aria-valuemin', '0'); b.setAttribute('aria-valuemax', String(total));
    b.setAttribute('aria-valuenow', String(c.descargada || 0));
    ['descargada', 'descargando', 'pendiente'].forEach(function (s) {
      var p = el('span'); p.setAttribute('data-dl', s);
      p.style.width = (100 * (c[s] || 0) / total) + '%';
      p.style.background = COLORES[s]; b.appendChild(p);
    });
    return b;
  }
  function cerrarBoton(fn) {
    var b = el('button', 'w95dl-x', '×');
    b.type = 'button'; b.title = t('Cerrar', 'Close'); b.setAttribute('aria-label', b.title);
    b.addEventListener('click', function (e) { e.stopPropagation(); fn(); });
    return b;
  }

  function pintarPanel() {
    if (!listo()) { if (panel) panel.style.visibility = 'hidden'; return; }
    var p = progreso;
    if (!p || !p.id || !p.total) return;
    if (cerradoId === p.id) return;
    if (!p.activo && ultimoId === p.id && !panel) return;
    if (!panel) {
      panel = el('div'); panel.id = 'win95-ui-descarga'; panel.setAttribute('role', 'status');
      document.body.appendChild(panel);
    }
    if (ultimoId !== p.id) panel._compactoForzado = false;
    ultimoId = p.id;
    panel.style.visibility = 'visible';
    panel.textContent = '';

    if (pantallaPequena() || panel._compactoForzado) {
      var miniRojos = p.activo ? Math.min(p.descargando ? p.descargando.length : 0, Math.max(0, p.total - p.hechos)) : 0;
      if (p.activo && !miniRojos && p.descargando && p.descargando.length) miniRojos = 1;
      var mini = { descargada: p.hechos, descargando: miniRojos, pendiente: Math.max(0, p.total - p.hechos - miniRojos) };
      var nombre = p.tipo === 'actualizacion' ? t('Descargando actualización', 'Downloading update') : t('Guardando la interfaz', 'Saving the interface');
      if (!p.activo) nombre = p.fallidos ? t('Descarga incompleta', 'Download incomplete') : t('Interfaz descargada', 'Interface downloaded');
      var sv = sello(p.version);
      var descripcion = nombre + (sv ? ' · ' + sv : '') + ' — ' + p.hechos + ' / ' + p.total + ' ' + t('ficheros', 'files') +
        ' — ' + nombreEstado('descargada') + ': ' + mini.descargada + ', ' + nombreEstado('descargando') + ': ' + mini.descargando +
        ', ' + nombreEstado('pendiente') + ': ' + mini.pendiente + '. ' + t('Ver ficheros', 'View files');
      panel.classList.add('w95dl-compacto');
      panel.setAttribute('translate', 'no');
      panel.title = descripcion;
      panel.setAttribute('aria-label', descripcion);
      panel.setAttribute('role', 'button');
      panel.tabIndex = 0;
      var mb = barraProgreso(mini, p.total);
      mb.classList.add('w95dl-mini-barra');
      // Los segmentos conservan un mínimo visible para distinguir los estados presentes.
      Array.prototype.forEach.call(mb.children, function (seg) {
        if (mini[seg.getAttribute('data-dl')] > 0) seg.style.minWidth = '3px';
      });
      panel.appendChild(mb);
      ['descargada', 'descargando', 'pendiente'].forEach(function (estado) {
        var n = el('span', 'w95dl-mini-n', String(mini[estado]));
        n.setAttribute('data-dl', estado);
        n.style.color = COLORES[estado];
        n.title = nombreEstado(estado);
        panel.appendChild(n);
      });
      panel.onclick = function (e) { e.stopPropagation(); abrir(); };
      panel.onkeydown = function (e) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); abrir(); }
      };
      colocarCompacto(panel);
      return;
    }
    if (panel.classList.contains('w95dl-compacto')) {
      panel.classList.remove('w95dl-compacto');
      panel.removeAttribute('title'); panel.removeAttribute('aria-label'); panel.removeAttribute('tabindex');
      panel.setAttribute('role', 'status');
      panel.onclick = null; panel.onkeydown = null;
      panel.style.width = ''; panel.style.left = ''; panel.style.top = '';
    }
    if (panel.parentNode !== document.body) document.body.appendChild(panel);
    var v = sello(p.version);
    var head = el('div', 'w95dl-tb');
    var tt = p.tipo === 'actualizacion' ? t('Descargando actualización', 'Downloading update') : t('Guardando la interfaz', 'Saving the interface');
    if (!p.activo) tt = p.fallidos ? t('Descarga incompleta', 'Download incomplete') : t('Interfaz descargada', 'Interface downloaded');
    head.appendChild(el('span', '', tt + (v ? ' · ' + v : '')));
    head.appendChild(cerrarBoton(function () { cerradoId = p.id; quitarPanel(); }));
    panel.appendChild(head);
    var body = el('div', 'w95dl-cuerpo');
    var rojos = p.activo ? Math.min(p.descargando ? p.descargando.length : 0, Math.max(0, p.total - p.hechos)) : 0;
    if (p.activo && !rojos && p.descargando && p.descargando.length) rojos = 1;
    var c = { descargada: p.hechos, descargando: rojos, pendiente: Math.max(0, p.total - p.hechos - rojos) };
    body.appendChild(el('div', 'w95dl-texto', p.hechos + ' / ' + p.total + ' ' + t('ficheros', 'files') + ' · ' + Math.round(100 * p.hechos / p.total) + '%'));
    body.appendChild(barraProgreso(c, p.total));
    body.appendChild(leyenda(c));
    var actual = p.descargando && p.descargando.length ? p.descargando[0] : '';
    var sub = el('div');
    sub.style.cssText = 'margin-top:5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap';
    if (actual && p.activo) sub.textContent = actual.split('/').pop();
    else if (p.activo) sub.textContent = t('Preparando los ficheros…', 'Preparing files…');
    else if (p.fallidos) sub.textContent = p.fallidos + ' ' + t('ficheros no se pudieron guardar.', 'files could not be saved.');
    else if (p.tipo === 'actualizacion') sub.textContent = t('Se usará en la siguiente recarga.', 'It will be used on the next reload.');
    else sub.textContent = t('La interfaz ya está guardada en este dispositivo.', 'The interface is now saved on this device.');
    body.appendChild(sub);
    var botones = el('div', 'w95dl-botones');
    var ver = el('button', '', t('Ver ficheros', 'View files')); ver.type = 'button';
    ver.addEventListener('click', abrir);
    botones.appendChild(ver); body.appendChild(botones);
    panel.appendChild(body);
    colocarLibre(panel);
  }
  function quitarPanel() {
    if (panel) { panel.remove(); panel = null; }
    if (ocultarTimer) { clearTimeout(ocultarTimer); ocultarTimer = null; }
  }

  var GRUPOS = {
    escritorio: ['Escritorio y programas', 'Desktop and programs'],
    imagenes: ['Iconos, imágenes y avatares', 'Icons, images and avatars'],
    fondos: ['Fondos de pantalla', 'Wallpapers'],
    medios: ['Sonidos y vídeos', 'Sounds and videos'],
    estilos: ['Estilos y tipos de letra', 'Styles and fonts'],
    documentos: ['Presentaciones y documentos', 'Presentations and documents'],
    externos: ['Miniaturas y contenidos externos', 'External thumbnails and content']
  };
  function grupo(p) {
    if (/^\/wallpapers\//.test(p) || /wallpaper|fondo/i.test(p) && /\.(png|jpe?g|webp|avif|svg)$/i.test(p)) return 'fondos';
    if (/^https?:/.test(p) && !/fonts\.(googleapis|gstatic)\.com/.test(p)) return 'externos';
    if (/\.(png|jpe?g|gif|svg|webp|avif|ico)(?:\?|$)/i.test(p)) return 'imagenes';
    if (/\.(mp3|m4a|aac|ogg|wav|mp4|webm)(?:\?|$)/i.test(p)) return 'medios';
    if (/\.(css|woff2?|ttf|otf)(?:\?|$)/i.test(p) || /^https:\/\/fonts\.googleapis/.test(p)) return 'estilos';
    if (/^\/windows95\/presentaciones\//.test(p) || /\.(json|txt|pdf)$/i.test(p)) return 'documentos';
    return 'escritorio';
  }

  function pintarVentana() {
    if (!ventana) return;
    var etapa = document.getElementById('stage');
    if (etapa) {
      var r = etapa.getBoundingClientRect(), barra = document.getElementById('taskbar');
      var bottom = barra && visible(barra) ? Math.min(r.bottom, barra.getBoundingClientRect().top) : r.bottom;
      var left = Math.max(0, r.left), top = Math.max(0, r.top);
      var ancho = Math.min(560, Math.min(window.innerWidth, r.right) - left - 12);
      var alto = Math.min(440, Math.min(window.innerHeight, bottom) - top - 12);
      ventana.style.width = Math.max(220, ancho) + 'px';
      ventana.style.height = Math.max(180, alto) + 'px';
      ventana.style.left = Math.round(left + (Math.min(window.innerWidth, r.right) - left - ancho) / 2) + 'px';
      ventana.style.top = Math.round(top + (Math.min(window.innerHeight, bottom) - top - alto) / 2) + 'px';
    }
    var listaVieja = ventana.querySelector('.w95dl-lista');
    var scroll = listaVieja ? listaVieja.scrollTop : 0;
    var filtroViejo = ventana.querySelector('input');
    var filtro = filtroViejo ? filtroViejo.value : (ventana._filtro || '');
    var foco = !!filtroViejo && document.activeElement === filtroViejo;
    var cursor = foco ? filtroViejo.selectionStart : 0;
    ventana.textContent = '';
    ventana.setAttribute('aria-label', titulo());
    var head = el('div', 'w95dl-tb');
    head.appendChild(el('span', '', titulo()));
    head.appendChild(cerrarBoton(cerrar));
    ventana.appendChild(head);
    var resumen = el('div', 'w95dl-resumen');
    var lista = el('div', 'w95dl-lista');
    ventana.appendChild(resumen); ventana.appendChild(lista);

    if (!datos || datos.error) {
      resumen.textContent = datos && datos.error ? t('No se pudo leer el estado de la descarga.', 'Could not read the download status.') : t('Leyendo el estado…', 'Reading status…');
    } else if (datos.cerrado) {
      resumen.textContent = t('Inicia sesión para ver la interfaz guardada.', 'Sign in to see the saved interface.');
    } else {
      var c = datos.cuenta || {};
      var total = (c.descargada || 0) + (c.descargando || 0) + (c.pendiente || 0);
      resumen.appendChild(el('div', 'w95dl-espacio', t('Espacio utilizado: ', 'Space used: ') + tamano(datos.bytes) + ' · ' + c.descargada + ' / ' + total + ' ' + t('ficheros descargados', 'files downloaded')));
      if (datos.pendiente) resumen.appendChild(el('div', '', t('Actualización preparada para la siguiente recarga: ', 'Update ready for the next reload: ') + (sello(datos.pendiente) || datos.pendiente)));
      resumen.appendChild(barraProgreso(c, total));
      resumen.appendChild(leyenda(c));
      var input = el('input'); input.type = 'search';
      input.placeholder = t('Buscar un fichero…', 'Search for a file…');
      input.setAttribute('aria-label', input.placeholder);
      input.value = filtro;
      input.addEventListener('input', function () { ventana._filtro = input.value; pintarVentana(); });
      resumen.appendChild(input);

      if (datos.ficheros && !ventana._abiertoInicial) {
        ventana._abiertoInicial = true;
        var prioridad = datos.ficheros.find(function (f) { return f.estado === 'descargando'; });
        if (prioridad) {
          abiertos[grupo(prioridad.ruta)] = true;
          ventana._enfocarDescarga = prioridad.ruta;
        }
      }
      var grupos = {};
      (datos.ficheros || []).forEach(function (f) {
        if (filtro && f.ruta.toLowerCase().indexOf(filtro.toLowerCase()) < 0) return;
        var g = grupo(f.ruta); (grupos[g] = grupos[g] || []).push(f);
      });
      Object.keys(GRUPOS).forEach(function (g) {
        var fs = grupos[g]; if (!fs || !fs.length) return;
        var d = el('details'); d.setAttribute('data-grupo', g);
        var counts = { descargada: 0, descargando: 0, pendiente: 0 }, bytes = 0;
        fs.forEach(function (f) { counts[f.estado]++; bytes += f.bytes || 0; });
        var sum = el('summary');
        var row = el('span', 'w95dl-grupo');
        row.appendChild(el('strong', '', GRUPOS[g][en() ? 1 : 0]));
        ['descargada', 'descargando', 'pendiente'].forEach(function (s) {
          var n = el('span', 'w95dl-estado');
          n.style.color = COLORES[s];
          n.title = nombreEstado(s);
          n.appendChild(cuadrado(s)); n.appendChild(document.createTextNode(String(counts[s])));
          row.appendChild(n);
        });
        row.appendChild(el('span', '', tamano(bytes)));
        sum.appendChild(row); d.appendChild(sum);
        d.open = !!(abiertos[g] || filtro);
        function llenar() {
          if (d._lleno) return;
          d._lleno = true;
          // Mostrar primero el fichero que se está descargando.
          fs.slice().sort(function (a, b) { return (b.estado === 'descargando') - (a.estado === 'descargando'); }).forEach(function (f) {
            var line = el('div', 'w95dl-file');
            line.setAttribute('data-dl', f.estado); line.setAttribute('data-ruta', f.ruta);
            line.style.color = COLORES[f.estado];
            var name = el('span', 'w95dl-nombre', f.ruta.replace(/^\/windows95\//, ''));
            name.title = f.ruta;
            var estado = el('span', 'w95dl-estado');
            estado.appendChild(cuadrado(f.estado)); estado.appendChild(document.createTextNode(nombreEstado(f.estado)));
            var size = el('span', 'w95dl-size', tamano(f.bytes));
            if (!f.bytes && f.previsto) size.title = t('Tamaño al descargar: ', 'Download size: ') + tamano(f.previsto);
            line.appendChild(name); line.appendChild(estado); line.appendChild(size); d.appendChild(line);
          });
        }
        if (d.open) llenar();
        d.addEventListener('toggle', function () {
          if (!filtro) abiertos[g] = d.open;
          if (d.open) llenar();
        });
        lista.appendChild(d);
      });
      if (!lista.childNodes.length) lista.appendChild(el('div', 'w95dl-cuerpo', t('No hay ficheros que mostrar.', 'No files to show.')));
      if (foco) { input.focus(); try { input.setSelectionRange(cursor, cursor); } catch (e) {} }
    }
    lista.scrollTop = scroll;
    if (ventana._enfocarDescarga) {
      var destino = lista.querySelector('.w95dl-file[data-dl="descargando"]');
      if (destino) {
        lista.scrollTop += destino.closest('details').getBoundingClientRect().top - lista.getBoundingClientRect().top;
      }
      ventana._enfocarDescarga = null;
    }
    var pie = el('div', 'w95dl-pie');
    pie.appendChild(el('span', '', t('Incluye las copias guardadas para usar sin conexión.', 'Includes copies saved for offline use.')));
    var refresh = el('button', '', t('Actualizar vista', 'Refresh view')); refresh.type = 'button';
    refresh.addEventListener('click', function () { consultar(true); });
    pie.appendChild(refresh); ventana.appendChild(pie);
  }

  function abrir() {
    if (window.__win95Salida) return;
    if (!ventana) {
      ventana = el('div'); ventana.id = 'win95-ui-local';
      ventana.setAttribute('role', 'dialog');
      ventana.setAttribute('translate', 'no');
      document.body.appendChild(ventana);
    }
    // Evitar que el indicador tape la ventana de detalle.
    if (panel && progreso && !progreso.activo) quitarPanel();
    pintarVentana();
    consultar(true);
  }
  function cerrar() { if (ventana) { ventana.remove(); ventana = null; } }

  function entradasFijas() {
    if (!document.body) return;
    var tray = document.getElementById('tray');
    if (tray && !document.getElementById('trayInterfaz')) {
      var tr = el('span'); tr.id = 'trayInterfaz'; tr.setAttribute('role', 'button'); tr.tabIndex = 0;
      tr.appendChild(cuadrado('pendiente'));
      tr.addEventListener('click', function (e) { e.stopPropagation(); abrir(); });
      tr.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); abrir(); } });
      tray.insertBefore(tr, document.getElementById('clock') || null);
    }
    var tr2 = document.getElementById('trayInterfaz');
    var s = 'pendiente';
    if (progreso && (progreso.activo || (progreso.descargando && progreso.descargando.length))) s = 'descargando';
    else if (datos && datos.cuenta && datos.cuenta.descargada > 0) s = 'descargada';
    if (tr2) {
      tr2.title = titulo() + ' — ' + nombreEstado(s);
      tr2.setAttribute('aria-label', tr2.title);
      tr2.setAttribute('data-dl', s);
      tr2.firstChild.style.backgroundColor = COLORES[s];
      tr2.firstChild.setAttribute('data-dl', s);
    }
    try {
      window.dispatchEvent(new CustomEvent('win95-interfaz-nombre', { detail: { nombre: titulo() } }));
    } catch (e) {}
  }

  async function trabajador() {
    if (navigator.serviceWorker.controller) return navigator.serviceWorker.controller;
    try {
      var reg = await navigator.serviceWorker.getRegistration(location.pathname);
      return reg && reg.active;
    } catch (e) { return null; }
  }
  async function consultar(forzar) {
    if (window.__win95Salida) return;
    if (consultando) { repetir = true; return; }
    var w = await trabajador();
    if (!w) return;
    consultando = true;
    var detalle = !!ventana;
    try {
      var ch = new MessageChannel();
      var res = await new Promise(function (resolve) {
        var timer = setTimeout(function () { resolve(null); }, 5000);
        ch.port1.onmessage = function (e) { clearTimeout(timer); resolve(e.data); };
        try { w.postMessage({ tipo: 'win95-ui-inventario', detalle: detalle }, [ch.port2]); }
        catch (e) { clearTimeout(timer); resolve(null); }
      });
      ch.port1.close();
      if (res && res.inventario && !window.__win95Salida) {
        datos = res.inventario;
        if (datos.cerrado) { quitarPanel(); if (ventana) pintarVentana(); }
        else {
          if (datos.progreso && datos.progreso.id) actualizarProgreso(datos.progreso, false);
          if (ventana) {
            if (datos.ficheros) pintarVentana(); else repetir = true;
          }
        }
        entradasFijas();
      }
    } finally {
      consultando = false;
      if (repetir) { repetir = false; programar(900); }
    }
  }
  var timerConsulta = null;
  function programar(ms) {
    if (timerConsulta) return;
    timerConsulta = setTimeout(function () { timerConsulta = null; consultar(false); }, ms);
  }

  var ultimoPintado = 0;
  function actualizarProgreso(p, directo) {
    var antes = progreso;
    progreso = p;
    if (p.id && p.total) {
      if (!antes || antes.id !== p.id) {
        ultimoPintado = 0;
      }
      var cambioFin = !antes || antes.activo !== p.activo || antes.id !== p.id;
      if (p.activo || cambioFin) {
        if (Date.now() - ultimoPintado > 250 || cambioFin) {
          pintarPanel(); ultimoPintado = Date.now();
        }
      }
      if (!p.activo && cambioFin) {
        if (ocultarTimer) clearTimeout(ocultarTimer);
        ocultarTimer = setTimeout(quitarPanel, 4000);
      }
    }
    if (directo) {
      entradasFijas();
      if (ventana || !p.activo) programar(p.activo ? 1500 : 100);
    }
  }

  window.Win95InterfazLocal = { abrir: abrir, titulo: titulo, colocarLibre: colocarLibre };

  function iniciar() {
    document.head.appendChild(css);
    entradasFijas();
    navigator.serviceWorker.addEventListener('message', function (e) {
      var d = e.data || {};
      if (d.tipo === 'win95-ui-progreso') actualizarProgreso(d.progreso, true);
    });
    navigator.serviceWorker.addEventListener('controllerchange', function () { programar(200); });
    window.addEventListener('resize', function () {
      if (ventana) pintarVentana();
      if (panel) { panel._compactoForzado = false; pintarPanel(); }
    });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && ventana) cerrar(); });
    new MutationObserver(function () {
      var lang = document.documentElement.lang;
      if (lang !== idiomaAnterior) {
        idiomaAnterior = lang;
        entradasFijas();
        if (ventana) pintarVentana();
        if (panel) pintarPanel();
      }
      if (panel && progreso && progreso.activo && panel.style.visibility === 'hidden' && listo()) pintarPanel();
      else if (!panel && progreso && progreso.activo && listo() && cerradoId !== progreso.id) pintarPanel();
    }).observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'lang'] });

    var ticks = 0;
    setInterval(function () {
      ticks++;
      if (window.__win95Salida) { quitarPanel(); cerrar(); return; }
      if (!document.getElementById('trayInterfaz')) entradasFijas();
      if (panel) {
        if (!listo()) panel.style.visibility = 'hidden';
        else { panel.style.visibility = 'visible'; colocarLibre(panel); }
      } else if (progreso && progreso.activo && listo() && cerradoId !== progreso.id) pintarPanel();
      if ((!datos && ticks < 30) || ticks % 10 === 0 || (ventana && ticks % 3 === 0)) consultar(false);
    }, 1000);
    consultar(false);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar, { once: true });
  else iniciar();
})();
