/* PalacioPrensa4D · demo virtual independiente. No asigna contenido ni controla equipos. */
(function (apps) {
  'use strict';
  var URL = 'https://admira.tv/adcelerate/callao/?demo=palacioprensa4d';
  var stopPrevious;
  apps.palacioPrensa4D = function (openWindow, width, height) {
    if (stopPrevious) stopPrevious();
    var body = '<div class="pp-toolbar"><span>Palacio de la Prensa · marquesina y taquillas</span>' +
      '<button class="btn pp-refresh" type="button">Actualizar</button>' +
      '<a class="btn" href="' + URL + '" target="_blank" rel="noopener noreferrer">Abrir en ventana nueva ↗</a></div>' +
      '<iframe class="pp-frame" title="PalacioPrensa4D · cinco superficies virtuales" src="' + URL + '" allow="autoplay; fullscreen" referrerpolicy="strict-origin-when-cross-origin"></iframe>';
    var win = openWindow('palacioprensa4d', 'PalacioPrensa4D', 'callaocitylights',
      Math.max(4, (width - 804) / 2), Math.max(4, (height - 604) / 2), 804, 604, body);
    var frame = win.querySelector('.pp-frame'), observer;
    win.querySelector('.pp-refresh').onclick = function () { frame.src = URL; };
    // Cerrar o minimizar libera Street View y los players; restaurar vuelve a abrir la demo.
    function syncVisibility() {
      if (!frame.isConnected || win.style.display === 'none') {
        if (frame.src !== 'about:blank') frame.src = 'about:blank';
      } else if (frame.src === 'about:blank') frame.src = URL;
      if (!frame.isConnected && observer) observer.disconnect();
    }
    if (typeof MutationObserver !== 'undefined') {
      observer = new MutationObserver(syncVisibility);
      observer.observe(win, { attributes: true, attributeFilter: ['style', 'class'] });
      if (win.parentNode) observer.observe(win.parentNode, { childList: true });
    }
    stopPrevious = function () {
      if (observer) observer.disconnect();
      frame.src = 'about:blank';
    };
    return win;
  };
})(window.Win95Apps = window.Win95Apps || {});
