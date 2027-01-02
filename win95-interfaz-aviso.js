/* Win95 · avisos de la interfaz guardada en local (2-ene-2027). ES en /win95, EN en /windows95. */
(function () {
  'use strict';
  if (!('serviceWorker' in navigator)) return;
  function ingles() {
    try {
      if (/^\/windows95(\/|$)/i.test(location.pathname)) return true;
      var l = document.documentElement.getAttribute('lang') || '';
      return /^en/i.test(l);
    } catch (e) { return false; }
  }
  function aviso(texto) {
    var d = document.createElement('div');
    d.id = 'win95-ui-aviso';
    d.setAttribute('role', 'status');
    d.style.cssText = 'position:fixed;right:8px;bottom:36px;z-index:99990;background:#c0c0c0;color:#000;border:2px solid;border-color:#fff #404040 #404040 #fff;box-shadow:1px 1px 0 #000;padding:6px 10px;font:11px "MS Sans Serif",Tahoma,Arial,sans-serif;max-width:260px';
    d.textContent = texto;
    document.body.appendChild(d);
    setTimeout(function () { try { d.remove(); } catch (e) {} }, 6000);
  }
  function sello(v) {
    var m = /r\d+(?:\.\d+)?/.exec(String(v || ''));
    return m ? m[0] : String(v || '');
  }
  navigator.serviceWorker.addEventListener('message', function (e) {
    var d = e.data || {};
    if (d.tipo === 'win95-ui-actualizada') {
      var v = sello(d.version);
      aviso(ingles() ? ('Win95 updated' + (v ? ' to ' + v : '') + '. It will be used on the next reload.') : ('Win95 actualizado' + (v ? ' a ' + v : '') + '. Se usará en la siguiente recarga.'));
    }
  });
  window.addEventListener('load', function () {
    setTimeout(function () {
      var c = navigator.serviceWorker.controller;
      if (!c) return;
      var ch = new MessageChannel();
      ch.port1.onmessage = function (ev) {
        var st = ev.data && ev.data.estado;
        if (st && st.aviso) {
          var v = sello(st.aviso.version);
          aviso(ingles() ? ('Updated' + (v ? ' to ' + v : '')) : ('Actualizado' + (v ? ' a ' + v : '')));
        }
      };
      try { c.postMessage({ tipo: 'win95-ui-estado' }, [ch.port2]); } catch (e) {}
    }, 2500);
  });
})();
