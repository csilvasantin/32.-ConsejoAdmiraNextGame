/* CallaoCityLights · vista de visita integrada en Win95. Las fotos son del modelo sin señal de cliente. */
(function (apps) {
  'use strict';
  var WEB_VISOR_URL = 'https://www.admiranext.com/demo/clientes/callao-city-lights/';
  var REAL_VISOR_URL = 'https://admira.tv/adcelerate/callao/';
  var views = [
    {
      id: 'plaza',
      title: 'Plaza del Callao',
      sub: 'Madrid · 9 pantallas en sincronía',
      tags: [
        ['#callaoFNAC', 1],
        ['#CallaoECI', 2],
        ['#callaoCines', 3],
        ['#callaoGranVia', 3],
        ['#callaoPalacioPrensa', 4]
      ],
      desc: 'Vista general de la maqueta 3D con las 9 pantallas de gran formato.'
    },
    {
      id: 'fnac',
      title: 'Fnac',
      sub: 'Fachada Preciados · gran formato',
      tags: [['#callaoFNAC', 1]],
      desc: 'Pantalla icónica en la esquina de Preciados. En Unreal: tecla 3.'
    },
    {
      id: 'eci',
      title: 'El Corte Inglés',
      sub: 'Fachada Callao · gran lienzo vertical',
      tags: [['#CallaoECI', 2]],
      desc: 'Lienzo vertical frente a la plaza integrado en el circuito sincronizado.'
    },
    {
      id: 'cines',
      title: 'Cines Callao',
      sub: 'Plaza del Callao y Gran Vía',
      tags: [['#callaoCines', 3], ['#callaoGranVia', 3]],
      desc: 'Doble fachada histórica hacia la plaza y Gran Vía con visibilidad 360°.'
    },
    {
      id: 'prensa',
      title: 'Palacio de la Prensa',
      sub: 'Cabecera norte · horizonte Gran Vía',
      tags: [['#callaoPalacioPrensa', 4]],
      desc: 'Remate arquitectónico que cierra el circuito de 9 pantallas en la plaza.'
    }
  ];
  var stopPrevious;
  apps.callaoCityLights = function (openWindow, width, height, opts) {
    if (stopPrevious) stopPrevious();
    var body = '<div class="cc-tools" role="group" aria-label="Vistas de Callao">' +
      '<button class="btn cc-real-toggle" type="button" aria-pressed="false">Plaza real · Google</button>' +
      '<button class="btn cc-play" type="button" aria-pressed="false" title="Reproducir o pausar pase (Espacio)">▶ Fotos</button>' +
      '<select aria-label="Fachada">' + views.map(function (v, i) {
        return '<option value="' + i + '">' + (i + 1) + '. ' + v.title + '</option>';
      }).join('') + '</select>' +
      '<button class="btn cc-step" data-dir="-1" aria-label="Vista anterior" title="Vista anterior (←)">◀</button>' +
      '<button class="btn cc-step" data-dir="1" aria-label="Vista siguiente" title="Vista siguiente (→)">▶</button>' +
      '<span class="cc-count" aria-live="polite">1 / ' + views.length + '</span>' +
      '<button class="btn cc-focus" type="button" aria-pressed="false" title="Ampliar vista dentro de la ventana (F)">⛶ Foco</button></div>' +
      '<div class="cc-photo" tabindex="0"><img draggable="false" alt=""><span>VISTA PREVIA</span>' +
      '<div class="cc-progress" aria-hidden="true"><div class="cc-progress-bar"></div></div></div>' +
      '<div class="cc-info"><div class="cc-info-main"><b></b><span class="cc-sub"></span></div>' +
      '<div class="cc-tags" aria-label="Identificadores de pantalla"></div></div>' +
      '<div class="cc-launch"><strong>Unreal · AdmiraNeXT01</strong>' +
      '<a class="btn cc-guide" href="callaocitylights://guia/">Pase guiado de 90 segundos</a>' +
      '<a class="btn" href="callaocitylights://visita/">Recorrido 3D</a>' +
      '<a class="btn" href="callaocitylights://fnac/">Fnac en directo</a>' +
      '<a class="btn cc-prensa" href="callaocitylights://prensa/">Palacio de la Prensa</a>' +
      '<a class="btn cc-video" href="callaocitylights://video/">Vídeo en vivo</a>' +
      '<button class="btn cc-remote" type="button" title="Arranca CallaoCityLights 3D en AdmiraNeXT01 desde cualquier equipo de la red">▶ Lanzar 3D en red (01)</button></div>' +
      '<div class="cc-meta"><span class="cc-keys">Unreal: <kbd>G</kbd> plaza · <kbd>T</kbd> recorrido · <kbd>F</kbd> FNAC · <kbd>5</kbd> Prensa · <kbd>X</kbd> trampantojo · <kbd>C</kbd> dominio total · <kbd>V</kbd> vídeo · <kbd>N</kbd> noche/día · <kbd>Esc</kbd> salir · Visor: <kbd>←</kbd><kbd>→</kbd> <kbd>1</kbd>–<kbd>5</kbd> <kbd>Espacio</kbd></span>' +
      '<a class="btn cc-web" href="' + WEB_VISOR_URL + '" target="_blank" rel="noopener noreferrer">Visor web ↗</a></div>' +
      '<div class="cc-status" role="status">El pase guiado recorre las nueve pantallas y vuelve a la plaza. Pulsa G para interrumpirlo o Esc para salir.</div>';
    var win = openWindow('callaocitylights', 'CallaoCityLights', 'callaocitylights',
      Math.max(4, (width - 804) / 2), Math.max(4, (height - 604) / 2), 804, 604, body);
    var find = function (q) { return win.querySelector(q); };
    var select = find('select'), photo = find('.cc-photo img'), play = find('.cc-play');
    var countEl = find('.cc-count'), tagsEl = find('.cc-tags'), focusBtn = find('.cc-focus');
    var progressBar = find('.cc-progress-bar'), statusEl = find('.cc-status');
    var timer = null, index = 0, focused = false, realFrame = null, realMode = false, realObserver = null;
    var realToggle = find('.cc-real-toggle');

    function closeReal() {
      realMode = false;
      if (realFrame) { realFrame.src = 'about:blank'; realFrame.remove(); realFrame = null; }
      if (realObserver) { realObserver.disconnect(); realObserver = null; }
      if (photo) photo.hidden = false;
      if (realToggle) { realToggle.textContent = 'Plaza real · Google'; realToggle.setAttribute('aria-pressed', 'false'); }
      var host = find('.cc-photo');
      if (host.classList) host.classList.remove('cc-real-mode');
      find('.cc-photo span').textContent = 'VISTA PREVIA';
      if (statusEl && views[index]) statusEl.textContent = views[index].desc;
    }

    function openReal() {
      if (realMode) { closeReal(); draw(index); return; }
      stop(); realMode = true;
      var host = find('.cc-photo');
      if (host.classList) host.classList.add('cc-real-mode');
      photo.hidden = true;
      realFrame = document.createElement('iframe');
      realFrame.title = 'Plaza del Callao · Google Street View y nueve pantallas del gemelo';
      realFrame.className = 'cc-real';
      realFrame.allow = 'autoplay; fullscreen';
      realFrame.referrerPolicy = 'strict-origin-when-cross-origin';
      realFrame.src = REAL_VISOR_URL;
      host.appendChild(realFrame);
      realToggle.textContent = 'Volver a la maqueta'; realToggle.setAttribute('aria-pressed', 'true');
      find('.cc-photo span').textContent = 'GOOGLE STREET VIEW';
      statusEl.textContent = 'Plaza real: gira, camina por las conexiones de Google y elige una de las nueve pantallas. Los contenidos son virtuales; la fecha corresponde a la fotografía.';
      if (typeof MutationObserver !== 'undefined') {
        realObserver = new MutationObserver(function () {
          if (!host.isConnected || win.style.display === 'none') closeReal();
        });
        realObserver.observe(win, { attributes: true, attributeFilter: ['style', 'class'] });
        if (win.parentNode) realObserver.observe(win.parentNode, { childList: true });
      }
    }

    function resetProgress() {
      if (!progressBar || !progressBar.classList) return;
      progressBar.classList.remove('cc-anim');
      if (timer !== null) {
        void progressBar.offsetWidth;
        progressBar.classList.add('cc-anim');
      }
    }

    function renderTags(view) {
      if (!tagsEl) return;
      tagsEl.innerHTML = view.tags.map(function (t) {
        var active = t[1] === index ? ' cc-tag-on' : '';
        return '<button type="button" class="cc-tag' + active + '" data-view="' + t[1] + '">' + t[0] + '</button>';
      }).join('');
      if (tagsEl.querySelectorAll) {
        tagsEl.querySelectorAll('.cc-tag').forEach(function (btn) {
          btn.onclick = function () {
            stop();
            draw(Number(btn.dataset.view));
          };
        });
      }
    }

    function draw(n) {
      if (realMode) closeReal();
      index = ((n % views.length) + views.length) % views.length;
      var view = views[index];
      select.selectedIndex = index;
      photo.alt = view.title + ' en la maqueta de Unreal';
      photo.src = '/windows95/media/callao/' + view.id + '.png';
      find('.cc-info b').textContent = view.title;
      find('.cc-info span').textContent = view.sub;
      if (countEl) countEl.textContent = (index + 1) + ' / ' + views.length;
      if (statusEl && view.desc) statusEl.textContent = view.desc;
      renderTags(view);
      resetProgress();
    }

    function stop() {
      clearInterval(timer);
      timer = null;
      play.setAttribute('aria-pressed', 'false');
      play.textContent = '▶ Fotos';
      resetProgress();
    }

    function start() {
      if (timer !== null) return;
      play.setAttribute('aria-pressed', 'true');
      play.textContent = 'Ⅱ Pausa';
      timer = setInterval(function () {
        if (!photo.isConnected || win.style.display === 'none') return stop();
        if (!document.hidden) draw(index + 1);
      }, 6000);
      resetProgress();
    }

    function togglePlay() {
      if (timer !== null) return stop();
      start();
    }

    function toggleFocus() {
      focused = !focused;
      if (win.classList) win.classList.toggle('cc-focused', focused);
      if (focusBtn) {
        focusBtn.setAttribute('aria-pressed', focused ? 'true' : 'false');
        focusBtn.textContent = focused ? '❐ Normal' : '⛶ Foco';
      }
    }

    function onKeyDown(ev) {
      if (!photo.isConnected || win.style.display === 'none') return;
      if (ev.metaKey || ev.ctrlKey || ev.altKey) return;
      var target = ev.target || {};
      var tag = target.tagName ? String(target.tagName).toUpperCase() : '';
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      var key = ev.key;
      if (key === 'ArrowLeft') {
        if (ev.preventDefault) ev.preventDefault();
        stop();
        draw(index - 1);
      } else if (key === 'ArrowRight') {
        if (ev.preventDefault) ev.preventDefault();
        stop();
        draw(index + 1);
      } else if (key === ' ' && tag !== 'BUTTON' && tag !== 'A' && tag !== 'SELECT') {
        if (ev.preventDefault) ev.preventDefault();
        togglePlay();
      } else if (key >= '1' && key <= String(views.length)) {
        if (ev.preventDefault) ev.preventDefault();
        stop();
        draw(Number(key) - 1);
      } else if ((key === 'f' || key === 'F') && tag !== 'SELECT') {
        if (ev.preventDefault) ev.preventDefault();
        toggleFocus();
      }
    }

    if (document.addEventListener) document.addEventListener('keydown', onKeyDown);

    stopPrevious = function () {
      stop();
      closeReal();
      if (document.removeEventListener) document.removeEventListener('keydown', onKeyDown);
    };

    play.onclick = function () { if (realMode) closeReal(); togglePlay(); };
    if (realToggle) realToggle.onclick = openReal;
    if (focusBtn) focusBtn.onclick = toggleFocus;
    select.onchange = function () { stop(); draw(select.selectedIndex); };
    win.querySelectorAll('[data-dir]').forEach(function (b) {
      b.onclick = function () { stop(); draw(index + Number(b.dataset.dir)); };
    });
    win.querySelectorAll('.cc-launch a').forEach(function (a) {
      a.addEventListener('click', function () {
        stop();
        find('.cc-status').textContent = 'Si el navegador lo solicita, elige Abrir CallaoCityLights. ' +
          (a.classList.contains('cc-guide') ? 'El pase empieza solo. G vuelve a la plaza y Esc cierra la demo.'
            : 'En Unreal pulsa T para el recorrido, F para Fnac, 5 para Prensa o V para el vídeo.');
      });
    });
    var remoteBtn = find('.cc-remote');
    var onRemote = opts && typeof opts.onLaunchRemote === 'function' ? opts.onLaunchRemote : null;
    function runRemote(modo) {
      stop();
      var el = find('.cc-status');
      if (!onRemote) {
        if (el) el.textContent = 'Lanzamiento en red disponible desde Win95 en admira.live.';
        return;
      }
      if (remoteBtn) remoteBtn.disabled = true;
      onRemote(modo || 'visita', function (txt, done) {
        var cur = find('.cc-status');
        if (cur && txt) cur.textContent = txt;
        if (done && remoteBtn) remoteBtn.disabled = false;
      });
    }
    if (remoteBtn) remoteBtn.onclick = function () { runRemote('visita'); };
    draw(0);
    if (opts && opts.lanzar3d) runRemote(opts.modo || 'visita');
  };
})(window.Win95Apps = window.Win95Apps || {});
