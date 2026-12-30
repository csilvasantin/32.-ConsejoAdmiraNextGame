/* Demo Consejo: pase automático y de solo lectura de las ideas de la última noche. No crea encargos. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var lista = [], idx = 0, dia = '', modo = 'cargando', turno = 0;
  var temporizador = null, vigilancia = null, labios = null;
  var audio = null, inicioVoz = 0, duracion = 0, texto = '', pendiente = '', enTransicion = false, cargando = false;
  var video = $('video');
  video.muted = true;

  function poner(id, t) { $(id).textContent = t == null ? '' : String(t); }
  function limpiarTiempo() { clearTimeout(temporizador); clearTimeout(vigilancia); temporizador = vigilancia = null; }

  function encajar() {
    var z = $('maczona');
    if (!z.clientWidth || !z.clientHeight) return;
    var w = Math.min(z.clientWidth, z.clientHeight * 918 / 893);
    $('mac').style.width = Math.floor(w) + 'px';
    $('mac').style.setProperty('--k', String(Math.floor(w) / 918));
  }
  if (window.ResizeObserver) new ResizeObserver(encajar).observe($('maczona'));
  window.addEventListener('resize', encajar);

  function callar() {
    turno++;
    limpiarTiempo();
    try { if (window.AdmiraVoces) window.AdmiraVoces.stop(); } catch (e) {}
    try { if (labios) labios.stop(); } catch (e) {}
    audio = null;
  }

  function reproducirVideo() {
    if (!video.getAttribute('src')) return;
    try { var p = video.play(); if (p && p.catch) p.catch(function () {}); } catch (e) {}
  }

  function aviso(t, reiniciar) {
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
    poner('contador', lista.length ? (idx + 1) + '/' + lista.length : '0/0');
  }

  var MESES_C = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  function fechaCorta(d) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(d || '')); return m ? Number(m[3]) + '-' + MESES_C[Number(m[2]) - 1] + '-' + m[1] : ''; }
  function cabecera(d) {
    dia = d.dia || '';
    poner('fecha', d.titulo || 'Ideas del día');
  }

  function obtener() {
    return fetch('/api/consejo/ideas-consejeros?demo=dia', { credentials: 'same-origin', cache: 'no-store', headers: { accept: 'application/json' } })
      .then(function (r) {
        if (!r.ok) { var e = new Error('HTTP ' + r.status); e.status = r.status; throw e; }
        return r.json();
      })
      .then(function (d) { if (!d || !d.ok || !Array.isArray(d.consejeros)) throw new Error('respuesta no válida'); return d; });
  }

  function limpiarContenido() {
    video.pause(); video.removeAttribute('src'); try { video.load(); } catch (e) {}
    if (labios) { labios.destroy(); labios = null; }
    $('retratoimg').removeAttribute('src');
    ['adtitulo','adtexto','ortitulo','orcanal','ortexto','nombre','mesa','titulo','resumen','estado'].forEach(function (id) { poner(id, ''); });
  }

  function cargarInicial() {
    callar();
    modo = 'cargando'; controles();
    return obtener().then(function (d) {
      cabecera(d);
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

  function pintar(c) {
    var i = c.idea, o = i.original || {};
    $('aviso').hidden = true;
    $('escena').style.visibility = 'visible';
    poner('adtitulo', i.titulo);
    if (i.lema) { var lema = document.createElement('span'); lema.className = 'lema'; lema.textContent = ' — ' + i.lema; $('adtitulo').appendChild(lema); }
    poner('adtexto', i.adaptacion || i.resumen);
    poner('ortitulo', o.titulo || '');
    poner('orcanal', o.canal ? 'Canal: ' + o.canal : '');
    poner('ortexto', o.texto || '');
    poner('nombre', c.persona);
    poner('mesa', c.mesa === 'leyendas' ? 'Leyendas' : c.mesa === 'arquitecto' ? 'El Arquitecto · CXO · Coetáneos' : 'Actuales');
    poner('titulo', c.persona + ' · ' + i.titulo + ' · #ideaIA · Stock #' + i.pieza);
    poner('resumen', window.innerHeight < 600 ? (i.audio || i.resumen || '') : (i.resumen || ''));

    if (i.video) {
      if (video.getAttribute('src') !== i.video) video.setAttribute('src', i.video);
    } else {
      video.pause(); video.removeAttribute('src');
    }

    if (labios) { labios.destroy(); labios = null; }
    // El retrato se recrea para que un evento de carga anterior no anime a otro consejero.
    var zona = $('retrato');
    var img = document.createElement('img');
    img.id = 'retratoimg'; img.alt = c.persona;
    var cut = window.ADMIRA_LABIOS && window.ADMIRA_LABIOS.CUTOUTS[c.persona];
    if (cut) img.src = '/assets/consejo-vacio/' + cut.file + '.webp';
    // Carlos Silva (el Arquitecto) no tiene recorte con bocas redibujadas: se usa su avatar sentado de admira.live.
    else if (c.id === 'carlos') img.src = '/assets/cabecera/carlos-silva-sentado.webp';
    // El recorte original de Elon Musk conserva un fragmento de otro elemento a la derecha.
    img.setAttribute('data-persona', c.id);
    var viejo = document.getElementById('retratoimg');
    if (viejo) viejo.remove();
    zona.appendChild(img);
    if (cut) labios = window.ADMIRA_LABIOS.attach(img, c.persona, { container: zona });
    encajar();
  }

  function mostrar(n) {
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
      poner('estado', '');
      siguienteTurno(1200);
    }
    function fallo() {
      if (mio !== turno || terminado || modo !== 'reproduciendo') return;
      terminado = true;
      clearTimeout(vigilancia);
      poner('estado', 'La voz no está disponible en este momento; la demo continúa con el texto.');
      siguienteTurno(Math.min(30000, Math.max(8000, t.length * 55)));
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
          duracion = Number(info.duracionMs) || Math.max(4000, t.length * 65);
          poner('estado', '🔊 ' + c.persona + ' explica su idea');
          reproducirVideo();
          if (modo === 'pausado') pausarAudioReal();
        },
        onend: fin,
        onerror: fallo
      });
    } catch (e) { fallo(); }
  }

  function avanzarAuto() {
    var nuevoDia = cambiarSiNuevoDia;
    if (nuevoDia) {
      cambiarSiNuevoDia = null;
      aplicarNuevo(nuevoDia);
      return;
    }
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
    if (modo === 'reproduciendo') {
      modo = 'pausado';
      video.pause();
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

  function mover(delta) {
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

  function refrescar() {
    if (cargando) return Promise.resolve();
    cargando = true;
    return obtener().then(function (d) {
      if (modo === 'parado') return;
      if (modo === 'cargando') return;
      if (d.dia !== dia || modo === 'vacio' || modo === 'error') {
        if (modo === 'pausado') { cambiarSiNuevoDia = d; return; }
        if (d.dia === dia && !d.consejeros.length && modo === 'vacio') return;
        aplicarNuevo(d);
        return;
      }
      // Mismo día: añade ideas nuevas sin cortar al consejero que está hablando.
      var actual = lista[idx];
      var firma = function (l) { return l.map(function (c) { return c.id + ':' + c.idea.pieza; }).join('|'); };
      if (firma(lista) === firma(d.consejeros)) return;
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
  if (window.parent !== window) {
    $('cerrar').hidden = false;
    $('cerrar').addEventListener('click', function () {
      parar();
      window.parent.postMessage({ tipo: 'demo-consejo-cerrar' }, location.origin);
    });
  }
  document.addEventListener('keydown', function (e) {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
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
    estado: function () { return { modo: modo, indice: idx, total: lista.length, dia: dia, consejero: lista[idx] ? lista[idx].id : null }; }
  };
  encajar();
  cargarInicial();
})();
