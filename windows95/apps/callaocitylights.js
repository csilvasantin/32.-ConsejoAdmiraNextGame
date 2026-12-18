/* CallaoCityLights · vista de visita integrada en Win95. Las fotos son del modelo sin señal de cliente. */
(function (apps) {
  'use strict';
  var views = [
    ['plaza', 'Plaza del Callao', 'Madrid · 9 pantallas'],
    ['fnac', 'Fnac', '#callaoFNAC'],
    ['eci', 'El Corte Inglés', '#CallaoECI'],
    ['cines', 'Cines Callao', '#callaoCines · #callaoGranVia'],
    ['prensa', 'Palacio de la Prensa', '#callaoPalacioPrensa']
  ];
  var stopPrevious;
  apps.callaoCityLights = function (openWindow, width, height) {
    if (stopPrevious) stopPrevious();
    var body = '<div class="cc-tools" role="group" aria-label="Vistas de Callao">' +
      '<button class="btn cc-play" type="button" aria-pressed="false">▶ Fotos</button>' +
      '<select aria-label="Fachada">' + views.map(function (v, i) {
        return '<option value="' + i + '">' + (i + 1) + '. ' + v[1] + '</option>';
      }).join('') + '</select>' +
      '<button class="btn cc-step" data-dir="-1" aria-label="Vista anterior">◀</button>' +
      '<button class="btn cc-step" data-dir="1" aria-label="Vista siguiente">▶</button></div>' +
      '<div class="cc-photo"><img draggable="false" alt=""><span>VISTA PREVIA</span></div>' +
      '<div class="cc-info"><b></b><span></span></div>' +
      '<div class="cc-launch"><strong>Unreal · AdmiraNeXT01</strong>' +
      '<a class="btn cc-guide" href="callaocitylights://guia/">Pase guiado de 90 segundos</a>' +
      '<a class="btn" href="callaocitylights://visita/">Recorrido 3D</a>' +
      '<a class="btn" href="callaocitylights://fnac/">Fnac en directo</a></div>' +
      '<div class="cc-status" role="status">El pase guiado recorre las nueve pantallas y vuelve a la plaza. Pulsa G para interrumpirlo o Esc para salir.</div>';
    var win = openWindow('callaocitylights', 'CallaoCityLights', 'callaocitylights',
      Math.max(4, (width - 804) / 2), Math.max(4, (height - 604) / 2), 804, 604, body);
    var find = function (q) { return win.querySelector(q); };
    var select = find('select'), photo = find('.cc-photo img'), play = find('.cc-play');
    var timer = null, index = 0;
    function draw(n) {
      index = (n + views.length) % views.length;
      var view = views[index];
      select.selectedIndex = index;
      photo.alt = view[1] + ' en la maqueta de Unreal';
      photo.src = '/windows95/media/callao/' + view[0] + '.png';
      find('.cc-info b').textContent = view[1];
      find('.cc-info span').textContent = view[2];
    }
    function stop() {
      clearInterval(timer);
      timer = null;
      play.setAttribute('aria-pressed', 'false');
      play.textContent = '▶ Fotos';
    }
    stopPrevious = stop;
    play.onclick = function () {
      if (timer !== null) return stop();
      play.setAttribute('aria-pressed', 'true');
      play.textContent = 'Ⅱ Pausa';
      timer = setInterval(function () {
        if (!photo.isConnected || win.style.display === 'none') return stop();
        if (!document.hidden) draw(index + 1);
      }, 6000);
    };
    select.onchange = function () { stop(); draw(select.selectedIndex); };
    win.querySelectorAll('[data-dir]').forEach(function (b) {
      b.onclick = function () { stop(); draw(index + Number(b.dataset.dir)); };
    });
    win.querySelectorAll('.cc-launch a').forEach(function (a) {
      a.addEventListener('click', function () {
        stop();
        find('.cc-status').textContent = 'Si el navegador lo solicita, elige Abrir CallaoCityLights. ' +
          (a.classList.contains('cc-guide') ? 'El pase empieza solo. G vuelve a la plaza y Esc cierra la demo.'
            : 'En Unreal pulsa T para el recorrido o 3 para Fnac.');
      });
    });
    draw(0);
  };
})(window.Win95Apps = window.Win95Apps || {});
