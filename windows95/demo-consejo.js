/* Demo Consejo: pase automático y de solo lectura de las ideas de la última noche. No crea encargos. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var lista = [], idx = 0, dia = '', modo = 'cargando', turno = 0;
  var temporizador = null, vigilancia = null, labios = null;
  var audio = null, inicioVoz = 0, duracion = 0, texto = '', pendiente = '', enTransicion = false, cargando = false;
  var video = $('video');
  var cabezaAdaptacion = window.AdmiraCabezaAdaptacion ? window.AdmiraCabezaAdaptacion.crear() : null;
  function cabeza(accion, a, b) {
    if (cabezaAdaptacion && typeof cabezaAdaptacion[accion] === 'function') {
      try { cabezaAdaptacion[accion](a, b); } catch (e) {}
    }
  }
  video.muted = true;

  function poner(id, t) { $(id).textContent = t == null ? '' : String(t); }
  function limpiarTiempo() { clearTimeout(temporizador); clearTimeout(vigilancia); temporizador = vigilancia = null; }

  function encajar() {
    var z = $('maczona');
    if (!z.clientWidth || !z.clientHeight) return;
    var w = Math.min(z.clientWidth, z.clientHeight * 918 / 893);
    $('mac').style.width = Math.floor(w) + 'px';
    $('mac').style.setProperty('--k', String(Math.floor(w) / 918));
    colocarFoco();
  }
  if (window.ResizeObserver) new ResizeObserver(encajar).observe($('maczona'));
  window.addEventListener('resize', encajar);

  function callar() {
    turno++;
    limpiarTiempo();
    try { if (window.AdmiraVoces) window.AdmiraVoces.stop(); } catch (e) {}
    try { if (labios) labios.stop(); } catch (e) {}
    cabeza('parar');
    audio = null;
  }

  function reproducirVideo() {
    if (!video.getAttribute('src')) return;
    try { var p = video.play(); if (p && p.catch) p.catch(function () {}); } catch (e) {}
    try { var vm = $('videoMesa'); if (vm && vm.getAttribute('src')) { vm.muted = true; var q = vm.play(); if (q && q.catch) q.catch(function () {}); } } catch (e) {}
  }

  function aviso(t, reiniciar) {
    if ($('consejoMac').classList.contains('grande')) alternarConsejo(false);
    $('escena').style.visibility = 'hidden';
    $('aviso').hidden = false;
    poner('avisotexto', t);
    $('reiniciar').hidden = !reiniciar;
  }

  function controles() {
    var activo = modo === 'reproduciendo' || modo === 'pausado';
    $('anterior').disabled = !lista.length || modo === 'cargando' || (activo && idx <= 0);
    $('siguiente').disabled = !lista.length || modo === 'cargando' || (activo && idx >= lista.length - 1);
    $('pausa').disabled = !activo;
    poner('pausa', modo === 'pausado' ? '▶ Continuar' : '⏸ Pausa');
    $('parar').disabled = !activo;
    var navUna = PIEZA_UNA && datosUna && datosUna.navegacion;
    poner('contador', navUna && navUna.posicion ? navUna.posicion + '/' + navUna.total : (lista.length ? (idx + 1) + '/' + lista.length : '0/0'));
  }

  var MESES_C = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  function fechaCorta(d) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(d || '')); return m ? Number(m[3]) + '-' + MESES_C[Number(m[2]) - 1] + '-' + m[1] : ''; }
  function cabecera(d) {
    dia = d.dia || '';
    poner('fecha', d.titulo || 'Ideas del día');
  }

  var permisosDemo = false;
  var PIEZA_UNA = Number(new URLSearchParams(location.search).get('pieza')) || 0;
  var datosUna = null;
  function obtener() {
    return fetch(PIEZA_UNA ? '/api/consejo/ideas-consejeros?demo=pieza&pieza=' + PIEZA_UNA : '/api/consejo/ideas-consejeros?demo=dia', { credentials: 'same-origin', cache: 'no-store', headers: { accept: 'application/json' } })
      .then(function (r) {
        if (!r.ok) { var e = new Error('HTTP ' + r.status); e.status = r.status; throw e; }
        return r.json();
      })
      .then(function (d) { if (!d || !d.ok || !Array.isArray(d.consejeros)) throw new Error('respuesta no válida'); return d; });
  }

  function limpiarContenido() {
    if (sg && !sg.hidden) alternarShort(false);
    var planViejo = $('edPlanGuardado'); if (planViejo) planViejo.remove();
    video.pause(); video.removeAttribute('src'); try { video.load(); } catch (e) {}
    soltarLabios();
    cabeza('limpiar');
    ['adtitulo','adcanal','adtexto','ortitulo','orcanal','ortexto','nombre','mesa','titulo','resumen','estado'].forEach(function (id) { poner(id, ''); });
  }

  function cargarInicial() {
    callar();
    modo = 'cargando'; controles();
    return obtener().then(function (d) {
      cabecera(d);
      permisosDemo = d.superusuario;
      if (PIEZA_UNA) { datosUna = d; setTimeout(pintarAccionesUna, 0); }
      lista = d.consejeros;
      idx = 0;
      if (!lista.length) { sinIdeas(); return; }
      mostrar(0);
    }).catch(errorCarga);
  }

  function errorCarga(e) {
    callar(); limpiarContenido();
    lista = []; modo = 'error';
    poner('fecha', '');
    aviso(e && (e.status === 401 || e.status === 403)
      ? 'Inicia sesión en admira.live para ver la demo Consejo.'
      : 'No se han podido cargar las ideas del día.', true);
    controles();
  }

  function sinIdeas() {
    callar(); limpiarContenido();
    modo = 'vacio';
    aviso('Todavía no hay ideas nuevas del ' + (dia ? dia.split('-').reverse().join('-') : 'día') + '. Esta demo se actualizará sola cuando termine el entrenamiento nocturno.', false);
    controles();
  }

  // Sala y cara de cada consejero en el arte de admira.live (px de la sala).
  var SALA_DE = {
    'Steve Jobs': 'leyendas', 'Steve Wozniak': 'leyendas', 'Walt Disney': 'leyendas', 'George Lucas': 'leyendas', 'Carlos Silva': 'coetaneos',
    'Elon Musk': 'coetaneos', 'Jensen Huang': 'coetaneos', 'Mira Murati': 'coetaneos', 'Jony Ive': 'coetaneos', 'John Lasseter': 'coetaneos'
  };
  var focoActual = null;
  function soltarLabios() { if (labios) { try { labios.destroy(); } catch (e) {} labios = null; } }
  function salaEl(gen) { return $(gen === 'leyendas' ? 'salaLeyendas' : 'salaCoetaneos'); }
  var salaVisible = '', cambioSala = null;
  function mostrarSala(gen) {
    if (gen === salaVisible) return;
    clearTimeout(cambioSala);
    var anterior = salaVisible;
    ['leyendas', 'coetaneos'].forEach(function (g) {
      var el = salaEl(g);
      el.classList.remove('activa', 'saliendo', 'entrando');
      if (g === gen) {
        el.classList.add('activa');
        if (anterior) { void el.offsetWidth; el.classList.add('entrando'); }
      } else if (g === anterior && gen) el.classList.add('saliendo');
    });
    salaVisible = gen || '';
    cambioSala = setTimeout(function () {
      ['leyendas', 'coetaneos'].forEach(function (g) { salaEl(g).classList.remove('saliendo', 'entrando'); });
    }, 380);
  }

  function medirCaras(gen) {
    var faces = window.ADMIRA_LABIOS.SCENE_FACES[gen] || {};
    var out = {};
    Object.keys(faces).forEach(function (n) {
      var F = faces[n], eye = Math.min.apply(null, F.eyes.map(function (e) { return e[1]; }));
      var h = F.chin - eye;
      var half = Math.max(F.jw * 1.35, h * .72);
      out[n] = { x: F.m[0], left: F.m[0] - half, right: F.m[0] + half, top: eye - h * 1.02, bottom: F.chin + h * .15 };
    });
    return out;
  }

  function colocarBocadillo() {
    var b = $('bocadilloDemo');
    var grande = $('consejoMac').classList.contains('grande');
    if (!grande || !focoActual || !focoActual.titulo || !window.ADMIRA_LABIOS || focoActual.cerrado) { b.hidden = true; return; }
    var L = window.ADMIRA_LABIOS, gen = focoActual.gen, sc = L.SCENES[gen], sala = salaEl(gen);
    var W = sala.clientWidth, H = sala.clientHeight; if (!W || !H) return;
    var caras = medirCaras(gen), f = caras[focoActual.persona];
    if (!f) { b.hidden = true; return; }
    b.hidden = false;
    if ($('bocadilloNombre').textContent !== focoActual.persona) poner('bocadilloNombre', focoActual.persona);
    if ($('bocadilloTitular').textContent !== focoActual.titulo) poner('bocadilloTitular', focoActual.titulo);
    var cb = $('bocadilloContador'), navCb = PIEZA_UNA && datosUna && datosUna.navegacion;
    var contCb = navCb && navCb.posicion ? navCb.posicion + '/' + navCb.total : (lista.length ? (idx + 1) + '/' + lista.length : '');
    if (cb.textContent !== contCb) cb.textContent = contCb;
    cb.hidden = !contCb;
    var k = Math.min(W / sc.w, H / sc.h), ox = (W - sc.w * k) / 2, oy = (H - sc.h * k) / 2;
    var obs = Object.keys(caras).map(function (n) {
      var c = caras[n];
      return { left: ox + c.left * k - 4, right: ox + c.right * k + 4, top: oy + c.top * k - 4, bottom: oy + c.bottom * k + 4 };
    });
    // El bocadillo tampoco tapa el Mac que está sobre la mesa.
    var bm = typeof MAC_MESA !== 'undefined' ? cajaMacMesa(gen) : null;
    if (bm) obs.push({ left: ox + bm.left * k - 4, right: ox + bm.right * k + 4, top: oy + bm.top * k - 4, bottom: oy + bm.bottom * k + 4 });
    // El bocadillo queda dentro de la propia sala, sin cortarse ni tapar ninguna cara.
    var minX = Math.max(0, ox) + 10, maxX = Math.min(W, ox + sc.w * k) - 10;
    var minY = Math.max(0, oy) + 10, maxY = Math.min(H, oy + sc.h * k) - 10;
    b.style.maxWidth = Math.max(100, Math.min(300, maxX - minX, W * .30)) + 'px';
    var bw = b.offsetWidth, bh = b.offsetHeight;
    var colaH = b.querySelector('.cb-cola').offsetHeight || 16;
    var ax = ox + f.x * k, ay = oy + f.top * k;
    function cruza(l, t, w, h) {
      return obs.some(function (o) { return l < o.right && l + w > o.left && t < o.bottom && t + h > o.top; });
    }
    var mejor = null;
    var idealL = Math.min(Math.max(ax - bw / 2, minX), maxX - bw);
    // Cola corta: el bocadillo se coloca lo más cerca posible de la cabeza de quien habla.
    for (var bottom = ay - 2; bottom - bh >= minY; bottom -= 4) {
      for (var dx = -Math.round(bw); dx <= Math.round(bw); dx += 4) {
        var l = Math.min(Math.max(idealL + dx, minX), maxX - bw);
        var bottomC = bottom - colaH;
        var t = bottomC - bh;
        var tailX = Math.min(Math.max(ax, l + 26), l + bw - 26);
        if (t < minY || l < minX || l + bw > maxX + .5) continue;
        if (cruza(l - 2, t - 2, bw + 7, bh + 2)) continue;
        if (cruza(tailX - 12, bottomC, 24, colaH)) continue;
        var coste = (ay - bottom) * 1.5 + Math.abs(l + bw / 2 - ax) * .35 + Math.abs(tailX - ax) * 4;
        if (!mejor || coste < mejor.coste) mejor = { coste: coste, l: l, t: t, tx: tailX - l, tallo: 0 };
      }
    }
    if (!mejor) {
      for (var yy = minY; yy + bh + colaH <= maxY; yy += 6) {
        for (var xx = minX; xx + bw <= maxX; xx += 8) {
          if (cruza(xx, yy, bw + 4, bh + colaH)) continue;
          var c2 = Math.abs(xx + bw / 2 - ax) + Math.abs(ay - yy - bh);
          if (!mejor || c2 < mejor.coste) mejor = { coste: c2, l: xx, t: yy, tx: Math.min(Math.max(ax - xx, 26), bw - 26), tallo: 0 };
        }
      }
    }
    if (!mejor) mejor = { l: idealL, t: Math.max(minY, ay - bh - colaH), tx: Math.min(Math.max(ax - idealL, 26), bw - 26), tallo: 0 };
    b.style.left = Math.round(mejor.l) + 'px';
    b.style.top = Math.round(mejor.t) + 'px';
    b.style.setProperty('--cb-tx', Math.round(mejor.tx) + 'px');
    b.style.setProperty('--cb-tallo', Math.round(mejor.tallo) + 'px');
    if (mejor.tallo > 0) b.setAttribute('data-alto', '1'); else b.removeAttribute('data-alto');
    b.dataset.persona = focoActual.persona;
  }


  // Mac 1984 sobre la mesa con el Short original (Carlos, 30-dic-2026 11:58 y 12:49).
  // Ancla = centro del borde inferior del teclado, en px del arte de cada sala, dentro de la superficie de la mesa.
  var MAC_MESA = {
    coetaneos: { cx: 640, bottom: 698, w: 215 },   // mesa hasta el borde inferior de 1280×720
    leyendas:  { cx: 680, bottom: 680, w: 235 }    // el borde delantero de la mesa de Leyendas está hacia y=695
  };
  function cajaMacMesa(gen) {
    var P = MAC_MESA[gen]; if (!P) return null;
    var h = P.w * 893 / 918;
    return { left: P.cx - P.w / 2, right: P.cx + P.w / 2, top: P.bottom - h, bottom: P.bottom, w: P.w, h: h };
  }
  function colocarMacMesa() {
    var m = $('macMesa'), sombra = $('sombraMac'); if (!m) return;
    var grande = $('consejoMac').classList.contains('grande');
    var gen = focoActual ? focoActual.gen : (salaVisible || '');
    if (!grande || !gen || !window.ADMIRA_LABIOS || !MAC_MESA[gen]) { m.hidden = true; if (sombra) sombra.hidden = true; return; }
    var sala = salaEl(gen), sc = window.ADMIRA_LABIOS.SCENES[gen], cm = $('consejoMac');
    var img = sala.querySelector('img');
    var iw = img.clientWidth || sala.clientWidth, ih = img.clientHeight || sala.clientHeight;
    if (!iw || !ih || !cm.clientWidth) return;
    // Imagen contenida (object-fit: contain): se descuenta el margen de letterboxing.
    var ir = img.getBoundingClientRect(), cr = cm.getBoundingClientRect();
    var ex = cr.width ? cm.clientWidth / cr.width : 1, ey = cr.height ? cm.clientHeight / cr.height : 1;
    var k = Math.min(iw / sc.w, ih / sc.h);
    var ox = (ir.left - cr.left) * ex + (iw - sc.w * k) / 2;
    var oy = (ir.top - cr.top) * ey + (ih - sc.h * k) / 2;
    var B = cajaMacMesa(gen), mw = B.w * k, mh = B.h * k;
    m.hidden = false;
    m.style.left = (ox + B.left * k).toFixed(2) + 'px';
    m.style.top = (oy + B.top * k).toFixed(2) + 'px';
    m.style.width = mw.toFixed(2) + 'px';
    m.style.height = mh.toFixed(2) + 'px';
    $('pantallaMesa').style.setProperty('--km', (mw / 918).toFixed(6));
    if (sombra) {
      sombra.hidden = false;
      sombra.style.left = (ox + (B.left - B.w * .03) * k).toFixed(2) + 'px';
      sombra.style.top = (oy + (B.top + B.h * .80) * k).toFixed(2) + 'px';
      sombra.style.width = (mw * 1.06).toFixed(2) + 'px';
      sombra.style.height = (mh * .25).toFixed(2) + 'px';
    }
    var vm = $('videoMesa'), src = video.getAttribute('src');
    if (src) {
      if (vm.getAttribute('src') !== src) { vm.setAttribute('src', src); try { vm.currentTime = video.currentTime || 0; } catch (e) {} }
      vm.muted = true;
      if (modo !== 'pausado') { try { var p = vm.play(); if (p && p.catch) p.catch(function () {}); } catch (e) {} }
    } else { vm.pause(); vm.removeAttribute('src'); }
    m.dataset.sala = gen;
  }
  function colocarFoco() {
    if (!focoActual) { mostrarSala(''); colocarBocadillo(); if (typeof colocarMacMesa === 'function') colocarMacMesa(); return; }
    mostrarSala(focoActual.gen);
    colocarBocadillo();
    colocarMacMesa();
  }
  var conservarCierre = false;
  $('bocadilloCerrar').addEventListener('click', function (e) {
    e.preventDefault(); e.stopImmediatePropagation();
    if (focoActual) focoActual.cerrado = true;
    $('bocadilloDemo').hidden = true;
  }, true);
  ['dblclick','keydown'].forEach(function (tipo) {
    $('bocadilloCerrar').addEventListener(tipo, function (e) {
      if (tipo === 'keydown' && e.key !== 'Enter' && e.key !== ' ') return;
      e.stopPropagation();
    });
  });

  function destacar(c) {
    soltarLabios();
    var gen = SALA_DE[c.persona];
    var conservado = conservarCierre && focoActual && focoActual.cerrado;
    conservarCierre = false;
    focoActual = gen ? { gen: gen, persona: c.persona, titulo: c.idea ? (c.idea.titulo || '') + (c.idea.edicion ? ' · editada' : '') : '', cerrado: !!conservado } : null;
    colocarFoco();
    if (!gen || !window.ADMIRA_LABIOS) return;
    var sala = salaEl(gen), img = sala.querySelector('img');
    var sc = window.ADMIRA_LABIOS.SCENES[gen];
    labios = window.ADMIRA_LABIOS.attach(sala, c.persona, {
      container: sala, gen: gen, src: img,
      region: function () {
        var W = sala.clientWidth, H = sala.clientHeight;
        var k = Math.min(W / sc.w, H / sc.h);
        return [-(W - sc.w * k) / 2 / k, -(H - sc.h * k) / 2 / k, W / k, H / k];
      }
    });
  }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { colocarBocadillo(); });

  // Pantalla completa del Consejo dentro del Mac: pulsar la pantalla la abre y volver a pulsar (o Esc) la cierra.
  function alternarConsejo(abrir) {
    var cm = $('consejoMac'), pan = $('pantalla');
    var grande = abrir == null ? !cm.classList.contains('grande') : !!abrir;
    if (grande && cm.parentNode !== document.body) { cm._sitio = pan; document.body.appendChild(cm); }
    cm.classList.toggle('grande', grande);
    if (!grande && cm._sitio && cm.parentNode !== cm._sitio) cm._sitio.appendChild(cm);
    poner('pistaMac', grande ? 'Pulsa o Esc para volver' : 'Pulsa para ampliar');
    colocarFoco();
    if (!focoActual || !lista[idx]) return;
    var hablando = false, actual = lista[idx];
    try { hablando = !!(labios && labios.labios && labios.labios.state && labios.labios.state().talking); } catch (e) {}
    conservarCierre = true;
    destacar(actual);
    if (hablando && modo === 'reproduciendo' && labios) {
      var pendienteTexto = resto();
      try { labios.talk(pendienteTexto, { lang: 'es-ES', duration: Math.max(1000, pendienteTexto.length * 65) }); } catch (e) {}
    }
  }

  // Doble clic sobre la idea (Carlos, 30-dic-2026 11:59): pregunta si la implementamos. Pausa la demo mientras pregunta.
  var clicPendiente = null;
  function ideaActual() {
    var c = lista[idx];
    if (!c || !c.idea || !c.idea.pieza) return null;
    return { pieza: c.idea.pieza, titulo: c.idea.titulo || '', consejero: c.persona || '' };
  }
  function preguntarIdea() {
    if (editando()) return;
    var idea = ideaActual();
    if (!idea || !window.IdeaImplementar) return;
    var reanudar = modo === 'reproduciendo';
    if (reanudar) pausar();
    window.IdeaImplementar.preguntar(idea, { alCerrar: function () { if (reanudar && modo === 'pausado') pausar(); } });
  }
  function zonaIdea(t) {
    if (!t || !t.closest) return false;
    if (t.closest('#idea-implementar-css, .ii-fondo, button, a, input, select, .tecladoMac')) return false;
    return !!(t.closest('#consejoMac') || t.closest('#pantalla') || t.closest('#mac') || t.closest('#adaptacion') || t.closest('#original') || t.closest('#consejero') || t.closest('#bocadilloDemo'));
  }
  document.addEventListener('dblclick', function (e) {
    if (!zonaIdea(e.target)) return;
    e.preventDefault(); e.stopPropagation();
    if (clicPendiente) { clearTimeout(clicPendiente.t); clicPendiente = null; }
    preguntarIdea();
  }, true);

  // Teclado del Mac 1984 (Carlos, 30-dic-2026 12:49): un clic, siguiente idea; doble clic, anterior.
  var tecladoTimer = null;
  function editando() { return typeof window !== 'undefined' && !!(window.AdmiraEditarIdea && window.AdmiraEditarIdea.abierto()); }
  function dialogoAbierto() { return editando() || !!document.querySelector('.ii-fondo'); }
  function enTeclado(t) { return !!(t && t.closest && t.closest('.tecladoMac')); }
  document.addEventListener('click', function (e) {
    if (!enTeclado(e.target)) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (clicPendiente) { clearTimeout(clicPendiente.t); clicPendiente = null; }
    if (dialogoAbierto()) return;
    if (e.detail >= 2) { clearTimeout(tecladoTimer); tecladoTimer = null; return; }
    clearTimeout(tecladoTimer);
    tecladoTimer = setTimeout(function () { tecladoTimer = null; if (!dialogoAbierto()) mover(1); }, 450);
  }, true);
  document.addEventListener('dblclick', function (e) {
    if (!enTeclado(e.target)) return;
    e.preventDefault(); e.stopImmediatePropagation();
    clearTimeout(tecladoTimer); tecladoTimer = null;
    if (clicPendiente) { clearTimeout(clicPendiente.t); clicPendiente = null; }
    if (!dialogoAbierto()) mover(-1);
  }, true);
  ['tecladoMac', 'tecladoMesa'].forEach(function (id) {
    var el = $(id); if (!el) return;
    el.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); mover(e.shiftKey ? -1 : 1); }
    });
  });

  $('pantalla').addEventListener('click', function (e) {
    e.stopPropagation();
    if (clicPendiente) clearTimeout(clicPendiente.t);
    clicPendiente = { t: setTimeout(function () { clicPendiente = null; alternarConsejo(); }, 260) };
  });
  $('pantalla').addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); alternarConsejo(); } });
  document.addEventListener('click', function (e) {
    var cm = $('consejoMac');
    if (e.target.closest && e.target.closest('.ii-fondo')) return;
    if (cm.classList.contains('grande') && cm.contains(e.target)) {
      if (clicPendiente) clearTimeout(clicPendiente.t);
      clicPendiente = { t: setTimeout(function () { clicPendiente = null; if (cm.classList.contains('grande')) alternarConsejo(false); }, 260) };
    }
  });

  // Short ampliado (Carlos, 31-dic-2026 12:19): controles al pasar el ratón; Esc o clic fuera lo cierran.
  var sg = $('shortGrande'), sgVideo = $('videoGrande'), sgMarco = $('shortGrandeMarco'), sgBarra = $('shortGrandeControles');
  var sgPlay = $('sgPlay'), sgTiempo = $('sgTiempo'), sgAudio = $('sgAudio'), sgVolumen = $('sgVolumen');
  var sgVoces = [], sgPresion = null, sgPausadoPorUsuario = false;
  function sgFormato(t) {
    t = isFinite(t) && t > 0 ? Math.floor(t) : 0;
    var m = Math.floor(t / 60), sec = t % 60;
    return m + ':' + (sec < 10 ? '0' : '') + sec;
  }
  function sgSonidoActivo() { return !sg.hidden && !sgVideo.muted && sgVideo.volume > 0; }
  function sgMezclarVoz() {
    var silenciar = sgSonidoActivo();
    // Mientras suena el vídeo, la explicación del consejero queda en silencio y luego recupera su audio.
    for (var k = sgVoces.length - 1; k >= 0; k--) {
      var v = sgVoces[k];
      if (!silenciar || v.audio !== audio) {
        v.audio.muted = v.antes;
        sgVoces.splice(k, 1);
      }
    }
    if (silenciar && audio && typeof audio.muted === 'boolean' && !sgVoces.length) {
      sgVoces.push({ audio: audio, antes: audio.muted });
      audio.muted = true;
    }
  }
  function sgMostrar(ver) { sgBarra.hidden = !(ver && !sg.hidden); }
  function sgActualizar() {
    var pausado = sgVideo.paused || sgVideo.ended;
    sgPlay.textContent = pausado ? '▶' : '⏸';
    var textoPlay = pausado ? 'Reproducir' : 'Pausar';
    sgPlay.setAttribute('aria-label', textoPlay); sgPlay.title = textoPlay;
    var dur = isFinite(sgVideo.duration) && sgVideo.duration > 0 ? sgVideo.duration : 0;
    sgTiempo.disabled = !dur;
    sgTiempo.value = dur ? String(Math.round(Math.min(1, (sgVideo.currentTime || 0) / dur) * 1000)) : '0';
    $('sgReloj').textContent = sgFormato(sgVideo.currentTime) + ' / ' + sgFormato(dur);
    var conAudio = !sgVideo.muted && sgVideo.volume > 0;
    sgAudio.textContent = conAudio ? '🔊 Desactivar audio' : '🔇 Activar audio';
    sgAudio.setAttribute('aria-pressed', conAudio ? 'true' : 'false');
    sgAudio.title = conAudio ? 'Desactivar el audio del vídeo' : 'Activar el audio del vídeo';
    sgVolumen.value = conAudio ? String(sgVideo.volume) : '0';
    sgMezclarVoz();
  }
  function sgReproducir() {
    try { var p = sgVideo.play(); if (p && p.catch) p.catch(function () { sgActualizar(); }); } catch (e) {}
  }
  function alternarShort(abrir) {
    var g = sg, vg = sgVideo;
    var abrir_ = abrir == null ? g.hidden : !!abrir;
    if (abrir_) {
      var src = video.getAttribute('src'); if (!src) return;
      if (vg.getAttribute('src') !== src) vg.setAttribute('src', src);
      vg.muted = true; sgPausadoPorUsuario = false; sgPresion = null; g.hidden = false;
      try { vg.currentTime = video.currentTime || 0; } catch (e) {}
      sgMostrar(false);
      sgReproducir();
    } else {
      g.hidden = true; sgVideo.muted = true; sgVideo.pause();
      sgMostrar(false); sgPresion = null;
    }
    sgActualizar();
  }
  video.addEventListener('click', function () { alternarShort(true); });
  sg.addEventListener('pointerdown', function (e) {
    sgPresion = sgBarra.contains(e.target) ? 'controles' : (sgMarco.contains(e.target) ? 'video' : 'fuera');
  });
  sg.addEventListener('click', function (e) {
    var inicio = sgPresion; sgPresion = null;
    // Usar los controles, incluso soltar un deslizador fuera, no cierra el vídeo.
    if (inicio === 'controles' || sgBarra.contains(e.target)) return;
    if (e.target === sg) { if (!inicio || inicio === 'fuera') alternarShort(false); return; }
    // El vídeo conserva su funcionamiento anterior: otro clic sobre la imagen lo cierra.
    if (e.target === sgVideo) alternarShort(false);
  });
  sgMarco.addEventListener('mouseenter', function () { sgMostrar(true); });
  sgMarco.addEventListener('mousemove', function () { sgMostrar(true); });
  sgMarco.addEventListener('mouseleave', function () { sgMostrar(false); });
  sgBarra.addEventListener('focusin', function (e) {
    try { if (e.target.matches(':focus-visible')) sgMostrar(true); } catch (err) {}
  });
  sgMarco.addEventListener('touchstart', function () { sgMostrar(true); }, { passive: true });
  sgPlay.addEventListener('click', function () {
    if (sgVideo.paused || sgVideo.ended) { sgPausadoPorUsuario = false; sgReproducir(); }
    else { sgPausadoPorUsuario = true; sgVideo.pause(); }
    sgActualizar();
  });
  function sgActivarAudio(activar) {
    if (activar) {
      if (sgVideo.volume === 0) sgVideo.volume = 1;
      sgVideo.defaultMuted = false;
      sgVideo.muted = false;
      // El clic es un gesto del usuario: reanuda en ese mismo momento si estaba parado sin pausa manual.
      if (sgVideo.paused && !sgPausadoPorUsuario) sgReproducir();
    } else sgVideo.muted = true;
    sgActualizar();
  }
  sgAudio.addEventListener('click', function () { sgActivarAudio(sgVideo.muted || sgVideo.volume === 0); });
  sgTiempo.addEventListener('input', function () {
    if (!isFinite(sgVideo.duration) || sgVideo.duration <= 0) return;
    sgVideo.currentTime = Number(sgTiempo.value) / 1000 * sgVideo.duration;
    sgActualizar();
  });
  sgVolumen.addEventListener('input', function () {
    var v = Math.max(0, Math.min(1, Number(sgVolumen.value) || 0));
    sgVideo.volume = v;
    sgActivarAudio(v > 0);
  });
  ['play','pause','playing','timeupdate','loadedmetadata','durationchange','volumechange','ended'].forEach(function (ev) {
    sgVideo.addEventListener(ev, sgActualizar);
  });
  sgBarra.addEventListener('dblclick', function (e) { e.stopPropagation(); });
  document.addEventListener('keydown', function (e) {
    if (sg.hidden || e.key === 'Escape') return;
    if (sgBarra.contains(e.target) || e.target === sgVideo) {
      // Las flechas y la barra espaciadora controlan el vídeo, sin cambiar de idea.
      if (['ArrowLeft','ArrowRight','ArrowUp','ArrowDown',' ','Home','End'].indexOf(e.key) >= 0) {
        e.stopImmediatePropagation();
        if (e.key === ' ' && e.target === sgVideo) { e.preventDefault(); sgPlay.click(); }
      }
    } else if (e.key === 'Tab' && !e.shiftKey && !(document.activeElement && sg.contains(document.activeElement))) {
      e.preventDefault(); e.stopImmediatePropagation();
      sgMostrar(true); sgPlay.focus();
    }
  }, true);
  window.addEventListener('pagehide', function () { if (!sg.hidden) alternarShort(false); });

  function pintar(c) {
    var i = c.idea, o = i.original || {};
    $('aviso').hidden = true;
    $('escena').style.visibility = 'visible';
    poner('adtitulo', i.titulo);
    if (i.lema) { var lema = document.createElement('span'); lema.className = 'lema'; lema.textContent = ' — ' + i.lema; $('adtitulo').appendChild(lema); }
    var marcaEd = window.AdmiraEditarIdea && window.AdmiraEditarIdea.marca(i);
    if (marcaEd) $('adtitulo').appendChild(marcaEd);
    poner('adtexto', i.adaptacion || i.resumen);
    var planViejo = $('edPlanGuardado'); if (planViejo) planViejo.remove();
    if (i.edicion && Array.isArray(i.plan) && i.plan.length) {
      var detalles = document.createElement('details'); detalles.id = 'edPlanGuardado';
      var suma = document.createElement('summary'); suma.textContent = 'Plan editado (' + i.plan.length + ' pasos)';
      var ol = document.createElement('ol');
      i.plan.forEach(function (p) {
        var li = document.createElement('li');
        li.textContent = p.accion + (p.responsable ? ' · ' + p.responsable : '') + ((p.desde || p.hasta) ? ' · ' + (p.desde || '—') + ' → ' + (p.hasta || '—') : '');
        ol.appendChild(li);
      });
      detalles.appendChild(suma); detalles.appendChild(ol);
      $('adaptacion').appendChild(detalles);
    }
    poner('adcanal', c.persona ? 'Explica: ' + c.persona : '');
    cabeza('mostrar', c);
    poner('ortitulo', o.titulo || '');
    poner('orcanal', o.canal ? 'Canal: ' + o.canal : '');
    poner('ortexto', o.texto || '');
    poner('nombre', c.persona);
    poner('mesa', c.mesa === 'leyendas' ? 'Leyendas' : c.mesa === 'arquitecto' ? 'El Arquitecto · CXO · Coetáneos' : 'Actuales');
    poner('titulo', c.persona + ' · ' + i.titulo + (i.edicion ? ' · editada' : '') + ' · #ideaIA · Stock #' + i.pieza);
    setTimeout(function () { if (typeof pintarTiempoDesarrollo === 'function') pintarTiempoDesarrollo(); }, 0);
    poner('resumen', window.innerHeight < 600 ? (i.audio || i.resumen || '') : (i.resumen || ''));

    if (sg && !sg.hidden && sgVideo.getAttribute('src') !== i.video) alternarShort(false);
    if (i.video) {
      if (video.getAttribute('src') !== i.video) video.setAttribute('src', i.video);
    } else {
      video.pause(); video.removeAttribute('src');
    }

    // Todo el Consejo dentro del Mac: se resalta al consejero que habla, en su propia silla, con sus bocas redibujadas.
    destacar(c);
    encajar();
  }

  function mostrar(n) {
    if (editando()) return;
    callar();
    if (n < 0) n = 0;
    if (n >= lista.length) { terminar(); return; }
    idx = n;
    modo = 'reproduciendo';
    enTransicion = false;
    pintar(lista[n]);
    texto = lista[n].idea.audio || lista[n].idea.resumen || '';
    pendiente = '';
    controles();
    hablar(texto);
  }

  function hablar(t) {
    var c = lista[idx];
    if (!c) return;
    var mio = ++turno;
    var terminado = false;
    audio = null; inicioVoz = 0; duracion = 0;
    poner('estado', 'Preparando la voz de ' + c.persona + '…');
    reproducirVideo();

    function siguienteTurno(ms) {
      if (mio !== turno) return;
      enTransicion = true;
      clearTimeout(temporizador);
      temporizador = setTimeout(function () {
        if (mio === turno && modo === 'reproduciendo') avanzarAuto();
      }, ms);
    }
    function fin() {
      if (mio !== turno || terminado || modo !== 'reproduciendo') return;
      terminado = true;
      clearTimeout(vigilancia);
      cabeza('parar');
      poner('estado', '');
      siguienteTurno(1200);
    }
    function fallo() {
      if (mio !== turno || terminado || modo !== 'reproduciendo') return;
      terminado = true;
      clearTimeout(vigilancia);
      poner('estado', 'La voz no está disponible en este momento; la demo continúa con el texto.');
      var lectura = Math.min(30000, Math.max(8000, t.length * 55));
      var explicacion = t || c.idea.adaptacion || c.idea.resumen || '';
      var tiempoAnimacion = Math.min(lectura, Math.max(1500, explicacion.length * 55));
      cabeza('hablar', explicacion, { duracionMs: tiempoAnimacion, limiteMs: tiempoAnimacion });
      siguienteTurno(lectura);
    }

    var V = window.AdmiraVoces;
    if (!V || typeof V.speak !== 'function' || !t) { fallo(); return; }
    // Si la voz no empieza ni termina, la demo no se queda bloqueada.
    vigilancia = setTimeout(function () {
      if (mio !== turno || terminado || modo !== 'reproduciendo') return;
      try { V.stop(); } catch (e) {}
      fallo();
    }, Math.max(60000, t.length * 160));
    try {
      V.speak(c.persona, t, {
        lang: 'es-ES',
        onstart: function (perfil, info) {
          if (mio !== turno) return;
          info = info || {};
          audio = info.audio || null;
          inicioVoz = Date.now();
          sgMezclarVoz();
          duracion = Number(info.duracionMs) || Math.max(4000, t.length * 65);
          poner('estado', '🔊 ' + c.persona + ' explica su idea');
          if (!terminado) cabeza('hablar', t, { audio: audio, duracionMs: Number(info.duracionMs) || (audio ? 0 : duracion) });
          reproducirVideo();
          if (modo === 'pausado') pausarAudioReal();
        },
        onend: fin,
        onerror: fallo
      });
    } catch (e) { fallo(); }
  }

  function avanzarAuto() {
    if (editando()) return;
    cabeza('parar');
    var nuevoDia = cambiarSiNuevoDia;
    if (nuevoDia) {
      cambiarSiNuevoDia = null;
      aplicarNuevo(nuevoDia);
      return;
    }
    if (PIEZA_UNA) { modo = 'pausado'; poner('estado', 'Fin de la explicación'); controles(); return; }
    if (idx + 1 < lista.length) mostrar(idx + 1);
    else terminar();
  }
  var cambiarSiNuevoDia = null;

  function terminar() {
    callar();
    video.pause();
    modo = 'final';
    aviso('Fin de las ideas del día' + (fechaCorta(dia) ? ' ' + fechaCorta(dia) : '') + ' · ' + lista.length + (lista.length === 1 ? ' consejero' : ' consejeros'), true);
    controles();
  }

  function resto() {
    var base = pendiente || texto;
    if (!inicioVoz) return base;
    var frac = 0;
    if (audio && isFinite(audio.duration) && audio.duration > 0) frac = audio.currentTime / audio.duration;
    else if (duracion) frac = (Date.now() - inicioVoz) / duracion;
    frac = Math.max(0, Math.min(1, frac));
    var pos = Math.floor(base.length * frac);
    while (pos > 0 && pos < base.length && !/\s/.test(base.charAt(pos))) pos--;
    return base.slice(pos).trim() || base;
  }

  var pausaReal = false;
  function pausarAudioReal() {
    cabeza('pausar');
    pausaReal = false;
    try {
      if (audio && !audio.paused) { audio.pause(); pausaReal = true; }
      else if (!audio && inicioVoz && window.speechSynthesis && window.speechSynthesis.speaking) { window.speechSynthesis.pause(); pausaReal = true; }
    } catch (e) {}
    if (!pausaReal) {
      pendiente = resto();
      callar();
    }
    try { if (labios) labios.stop(); } catch (e) {}
  }

  function pausar() {
    if (editando()) return;
    if (modo === 'reproduciendo') {
      modo = 'pausado';
      video.pause();
      try { if ($('videoMesa')) $('videoMesa').pause(); } catch (e) {}
      clearTimeout(vigilancia);
      if (enTransicion) { clearTimeout(temporizador); }
      else pausarAudioReal();
      poner('estado', 'En pausa');
    } else if (modo === 'pausado') {
      modo = 'reproduciendo';
      reproducirVideo();
      if (enTransicion) {
        var mio = turno;
        temporizador = setTimeout(function () { if (mio === turno && modo === 'reproduciendo') avanzarAuto(); }, 800);
        poner('estado', '');
      } else if (pausaReal) {
        pausaReal = false;
        try {
          if (audio) { var p = audio.play(); if (p && p.catch) p.catch(function () {}); }
          else if (window.speechSynthesis) window.speechSynthesis.resume();
        } catch (e) {}
        var c = lista[idx];
        var restante = resto();
        try {
          window.dispatchEvent(new CustomEvent('admira:labios', { detail: {
            accion: 'habla', persona: c.persona, texto: restante, lang: 'es-ES',
            duracionMs: audio && isFinite(audio.duration) ? Math.max(500, (audio.duration - audio.currentTime) * 1000) : Math.max(1000, restante.length * 65)
          } }));
        } catch (e) {}
        cabeza('continuar');
        poner('estado', '🔊 ' + c.persona + ' explica su idea');
        var t0 = turno;
        vigilancia = setTimeout(function () {
          if (t0 === turno && modo === 'reproduciendo') avanzarAuto();
        }, Math.max(60000, texto.length * 160));
      } else {
        // El intervalo de lectura sin voz también debe reanudarse sin bloquearse.
        hablar(pendiente || texto);
      }
    }
    controles();
  }

  function parar() {
    callar();
    video.pause();
    pausaReal = false;
    try { if (window.speechSynthesis && window.speechSynthesis.paused) window.speechSynthesis.resume(); } catch (e) {}
    modo = 'parado';
    aviso('Demo Consejo detenida.', lista.length > 0);
    if (!lista.length) $('reiniciar').hidden = false;
    controles();
  }

  var navegandoUna = 0, navegacionPendiente = false;
  function moverUna(delta) {
    var nav = datosUna && datosUna.navegacion;
    if (!nav) return;
    var destino = delta > 0 ? Number(nav.siguiente) : Number(nav.anterior);
    if (!destino) { poner('estado', delta > 0 ? 'Es la última idea del día' : 'Es la primera idea del día'); return; }
    var anterior = PIEZA_UNA, mio = ++navegandoUna;
    PIEZA_UNA = destino;
    navegacionPendiente = true;
    obtener().then(function (d) {
      if (mio !== navegandoUna) return;
      navegacionPendiente = false;
      pausaReal = false; cambiarSiNuevoDia = null;
      datosUna = d; cabecera(d); lista = d.consejeros;
      mostrar(0); pintarControlesUna();
      try { history.replaceState(null, '', location.pathname + '?pieza=' + destino); } catch (e) {}
      try { if (window.parent !== window) window.parent.postMessage({ tipo: 'idea-explicacion-cambio', pieza: destino }, location.origin); } catch (e) {}
    }).catch(function () {
      if (mio !== navegandoUna) return;
      navegacionPendiente = false;
      PIEZA_UNA = anterior;
      poner('estado', 'No se pudo cargar la otra idea');
    });
  }
  function mover(delta) {
    if (editando()) return;
    if (PIEZA_UNA) { moverUna(delta); return; }
    if (!lista.length) return;
    var destino = idx + delta;
    if (modo !== 'reproduciendo' && modo !== 'pausado') destino = idx;
    if (destino < 0 || destino >= lista.length) return;
    pausaReal = false;
    try { if (window.speechSynthesis && window.speechSynthesis.paused) window.speechSynthesis.resume(); } catch (e) {}
    if (cambiarSiNuevoDia) { var d = cambiarSiNuevoDia; cambiarSiNuevoDia = null; aplicarNuevo(d); return; }
    mostrar(destino);
  }

  function aplicarNuevo(d) {
    callar();
    cabecera(d);
    lista = d.consejeros;
    idx = 0;
    if (!lista.length) sinIdeas(); else mostrar(0);
  }

  function revisarEdicion() { return ++versionLectura; }
  var versionLectura = 0;
  function refrescar() {
    if (cargando || editando()) return Promise.resolve();
    var lectura = revisarEdicion();
    var pedidaUna = PIEZA_UNA;
    cargando = true;
    return obtener().then(function (d) {
      if (modo === 'parado') return;
      if (PIEZA_UNA || pedidaUna) return;
      if (modo === 'cargando') return;
      if (editando() || lectura !== versionLectura) return;
      if (typeof d.superusuario === 'boolean') permisosDemo = d.superusuario;
      pintarBotonesEditar();
      if (d.dia !== dia || modo === 'vacio' || modo === 'error') {
        if (modo === 'pausado') { cambiarSiNuevoDia = d; return; }
        if (d.dia === dia && !d.consejeros.length && modo === 'vacio') return;
        aplicarNuevo(d);
        return;
      }
      // Mismo día: añade ideas nuevas sin cortar al consejero que está hablando.
      var actual = lista[idx];
      var firma = function (l) { return l.map(function (c) { return c.id + ':' + c.idea.pieza; }).join('|'); };
      if (firma(lista) === firma(d.consejeros)) {
        // Cambios guardados desde otra ventana: actualiza los textos sin reiniciar la navegación.
        d.consejeros.forEach(function (nuevo, n) {
          var viejo = lista[n];
          var rev = function (c) { return c && c.idea && c.idea.edicion ? c.idea.edicion.revision : 0; };
          if (rev(nuevo) !== rev(viejo)) {
            lista[n] = nuevo;
            if (n === idx && (modo === 'reproduciendo' || modo === 'pausado')) {
              if (modo === 'reproduciendo') pausar();
              aplicarEdicionVisible(nuevo.idea);
            }
          }
        });
        return;
      }
      var eraFinal = modo === 'final';
      var vistas = lista.map(function (c) { return c.id + ':' + c.idea.pieza; });
      lista = d.consejeros;
      var n = actual ? lista.findIndex(function (c) { return c.id === actual.id; }) : -1;
      if (n >= 0) idx = n;
      else if (!eraFinal) { if (lista.length) mostrar(Math.min(idx, lista.length - 1)); else sinIdeas(); return; }
      if (eraFinal) {
        var nueva = lista.findIndex(function (c) { return vistas.indexOf(c.id + ':' + c.idea.pieza) < 0; });
        if (nueva >= 0) mostrar(nueva);
      }
      controles();
    }).catch(function (e) {
      if (e && (e.status === 401 || e.status === 403)) errorCarga(e);
    }).then(function () { cargando = false; });
  }

  $('anterior').addEventListener('click', function () { mover(-1); });
  $('siguiente').addEventListener('click', function () { mover(1); });
  $('pausa').addEventListener('click', pausar);
  $('parar').addEventListener('click', parar);
  $('reiniciar').addEventListener('click', function () { pausaReal = false; cambiarSiNuevoDia = null; cargarInicial(); });
  $('completa').addEventListener('click', function () {
    try {
      if (document.fullscreenElement) document.exitFullscreen();
      else if (document.documentElement.requestFullscreen) { var p = document.documentElement.requestFullscreen(); if (p && p.catch) p.catch(function () {}); }
    } catch (e) {}
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      if (!$('shortGrande').hidden) { alternarShort(false); e.preventDefault(); return; }
      if ($('consejoMac').classList.contains('grande')) { alternarConsejo(false); e.preventDefault(); return; }
    }
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (dialogoAbierto()) return;
    if (e.target && e.target.closest && e.target.closest('input, textarea, select, [contenteditable="true"]')) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); mover(1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); mover(-1); }
    else if (e.key === ' ' && e.target && e.target.tagName !== 'BUTTON') { e.preventDefault(); pausar(); }
  });
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) { if (modo === 'reproduciendo') pausar(); }
    else refrescar();
  });
  window.addEventListener('pagehide', function () { callar(); video.pause(); });
  setInterval(refrescar, 60000);

  window.DemoConsejo = {
    parar: parar, refrescar: refrescar,
    estado: function () { return { modo: modo, indice: idx, total: lista.length, dia: dia, consejero: lista[idx] ? lista[idx].id : null, consejoGrande: $('consejoMac').classList.contains('grande'), sala: salaVisible, shortGrande: !$('shortGrande').hidden }; }
  };
  encajar();

  // Modo una sola idea (Carlos, 30-dic-2026 12:28): explicación de un consejero con Ejecutar, Descartar, PDF y Cerrar.
  function ideaUna() { return lista[idx] || lista[0] || null; }
  function pintarTiempoDesarrollo() {
    var el = $('ideaTiempoDesarrollo');
    if (!el) return;
    var c = lista[idx] || lista[0] || null;
    var t = null;
    if (PIEZA_UNA) {
      var dc = datosUna && datosUna.consejeros && datosUna.consejeros[0];
      if (dc && c && dc.idea && c.idea && Number(dc.idea.pieza) === Number(c.idea.pieza)) t = datosUna.tiempoDesarrollo;
    } else if (c) t = c.tiempoDesarrollo;
    el.hidden = !(t && t.texto);
    el.textContent = t && t.texto ? 'Estado: ' + t.texto : '';
    el.title = t && t.detalle ? t.detalle : '';
    el.style.background = t && t.estado === 'desarrollada' ? '#b5e5b5' : '#ffe980';
    var enCurso = !!(t && t.estado === 'en desarrollo' && c && c.idea && Number(c.idea.pieza) && !(PIEZA_UNA && datosUna && datosUna.descartada));
    el.style.cursor = enCurso ? 'pointer' : '';
    el.style.textDecoration = enCurso ? 'underline dotted' : '';
    if (enCurso) {
      el.setAttribute('role', 'button'); el.setAttribute('tabindex', '0');
      var abrirDesarrollo = function () {
        var opciones = { pieza: Number(c.idea.pieza), titulo: c.idea.titulo || '', sinExplicacion: true, origen: el };
        if (window.IdeaDesarrolloPanel) { window.IdeaDesarrolloPanel.abrir(opciones); return; }
        var sc = document.createElement('script');
        sc.src = '/assets/idea-desarrollo-panel.js?v=20261231-panel-deepagent';
        sc.onload = function () { if (window.IdeaDesarrolloPanel) window.IdeaDesarrolloPanel.abrir(opciones); };
        document.head.appendChild(sc);
      };
      el.onclick = abrirDesarrollo;
      el.onkeydown = function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); abrirDesarrollo(); } };
    } else {
      el.onclick = null; el.onkeydown = null;
      el.removeAttribute('role'); el.removeAttribute('tabindex');
    }
  }
  function pintarAccionesUna() {
    if (!PIEZA_UNA) return;
    $('accionesIdea').hidden = false;
    ['anterior', 'siguiente', 'parar'].forEach(function (id) { $(id).hidden = true; });
    var c = ideaUna();
    var pdf = c && c.idea && c.idea.pdf;
    var a = $('ideaPdf');
    if (pdf) { a.hidden = false; a.href = pdf; } else if (c && c.idea) { a.hidden = false; a.href = '/api/consejo/ideas-consejeros?pdf=' + c.idea.pieza; } else a.hidden = true;
    var desc = datosUna && datosUna.descartada;
    var dev = datosUna && datosUna.desarrollo && datosUna.desarrollo.encargo;
    var demo = datosUna && datosUna.demo;
    var sup = datosUna && datosUna.superusuario;
    pintarBotonesEditar();
    pintarTiempoDesarrollo();
    $('ideaDescartar').disabled = !sup || !!desc || !!dev || !!demo;
    $('ideaDescartar').title = !sup ? 'Solo Carlos (superusuario) puede descartar una idea' : desc ? 'Esta idea ya está descartada' : (dev || demo) ? 'No se puede descartar una idea en desarrollo o con demo' : 'Descartar la idea y generar otra del mismo consejero';
    if (desc) poner('estado', 'Idea descartada' + (desc.sustituta ? ' · sustituida por #' + desc.sustituta : ' · generando otra…'));
  }
  function pintarControlesUna() { pintarAccionesUna(); controles(); }
  function cargarUna() {
    var pedida = PIEZA_UNA;
    if (navegandoUna && !datosUna) return Promise.resolve();
    return fetch('/api/consejo/ideas-consejeros?demo=pieza&pieza=' + PIEZA_UNA, { credentials: 'same-origin', cache: 'no-store' })
      .then(function (r) { return r.json(); }).then(function (d) { if (pedida !== PIEZA_UNA) return; datosUna = d; pintarAccionesUna(); controles(); }).catch(function () {});
  }
  if (PIEZA_UNA) {
    $('ideaEjecutar').addEventListener('click', function () {
      var c = ideaUna(); if (!c || !window.IdeaImplementar) return;
      var reanudar = modo === 'reproduciendo'; if (reanudar) pausar();
      window.IdeaImplementar.preguntar({ pieza: c.idea.pieza, titulo: c.idea.titulo || '', consejero: c.persona || '' }, { alCerrar: function () { if (reanudar && modo === 'pausado') pausar(); cargarUna(); } });
    });
    $('ideaDescartar').addEventListener('click', function () {
      var c = ideaUna(); if (!c || !window.IdeaImplementar || !window.IdeaImplementar.descartar) return;
      var reanudar = modo === 'reproduciendo'; if (reanudar) pausar();
      window.IdeaImplementar.descartar({ pieza: c.idea.pieza, titulo: c.idea.titulo || '', consejero: c.persona || '' }, { alCerrar: function () { cargarUna(); try { if (window.parent !== window) window.parent.postMessage({ tipo: 'idea-descartada-cambio' }, location.origin); } catch (e) {} } });
    });
    setTimeout(cargarUna, 300);
  }

  // Editar sustituye a «Cerrar»; la X de la barra de título sigue cerrando la ventana.
  function pintarBotonesEditar() {
    var c = lista[idx];
    var sup = PIEZA_UNA ? !!(datosUna && datosUna.superusuario) : !!permisosDemo;
    var botones = [$('ideaEditar'), $('ideaEditarDemo')];
    $('ideaEditarDemo').hidden = !!PIEZA_UNA;
    botones.forEach(function (b) {
      if (!b) return;
      b.disabled = !sup || !c || !c.idea || modo === 'cargando';
      b.title = sup ? 'Mejorar esta idea antes de ejecutarla' : 'Solo Carlos (superusuario) puede editar una idea';
    });
  }

  function aplicarEdicionVisible(i) {
    if (!i || !lista[idx]) return;
    var c = lista[idx];
    c.idea = Object.assign({}, c.idea, i);
    var eraFinal = modo === 'final' || modo === 'parado';
    callar();
    if (window.speechSynthesis && window.speechSynthesis.paused) {
      try { window.speechSynthesis.resume(); } catch (e) {}
    }
    modo = 'pausado';
    enTransicion = false;
    pausaReal = false;
    audio = null; inicioVoz = 0;
    if (eraFinal) {
      $('aviso').hidden = true;
      $('escena').style.visibility = 'visible';
    }
    pintar(c);
    video.pause();
    try { if ($('videoMesa')) $('videoMesa').pause(); } catch (e) {}
    texto = c.idea.audio || c.idea.resumen || '';
    pendiente = '';
    poner('estado', 'Cambios guardados. Pulsa Continuar para escuchar la versión editada.');
    controles();
  }

  function editarActual() {
    if (editando() || dialogoAbierto() || !window.AdmiraEditarIdea) return;
    if (navegacionPendiente || modo === 'cargando') {
      poner('estado', 'Espera a que termine de cargar la idea para editarla.');
      return;
    }
    var c = lista[idx];
    if (!c || !c.idea) return;
    var sup = PIEZA_UNA ? !!(datosUna && datosUna.superusuario) : !!permisosDemo;
    if (!sup) return;
    clearTimeout(tecladoTimer); tecladoTimer = null;
    if (clicPendiente) { clearTimeout(clicPendiente.t); clicPendiente = null; }
    if (modo === 'reproduciendo') pausar();
    versionLectura++;
    var boton = PIEZA_UNA ? $('ideaEditar') : $('ideaEditarDemo');
    var pieza = Number(c.idea.pieza);
    window.AdmiraEditarIdea.abrir(pieza, {
      alCerrar: function (d) {
        if (d && !d.sinCambios && d.idea && lista[idx] && Number(lista[idx].idea.pieza) === pieza) {
          aplicarEdicionVisible(d.idea);
          if (PIEZA_UNA && datosUna) datosUna.consejeros = lista;
          if (cambiarSiNuevoDia) {
            cambiarSiNuevoDia.consejeros.forEach(function (x) {
              if (x.idea && Number(x.idea.pieza) === pieza) x.idea = Object.assign({}, x.idea, d.idea);
            });
          }
        }
        if ($('ideaPdf')) {
          $('ideaPdf').title = lista[idx] && lista[idx].idea && lista[idx].idea.edicion ? 'PDF original de la idea' : '';
        }
        pintarBotonesEditar();
        try { boton.focus(); } catch (e) {}
      }
    });
  }
  $('ideaEditar').addEventListener('click', editarActual);
  $('ideaEditarDemo').addEventListener('click', editarActual);
  var controlesAnteriores = controles;
  controles = function () { controlesAnteriores(); pintarBotonesEditar(); };

  if (PIEZA_UNA) { document.body.classList.add('una-idea'); }
  cargarInicial();
})();
