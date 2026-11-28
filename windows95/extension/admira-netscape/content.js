// Admira Netscape · content script mínimo.
// Solo corre en https://www.admira.live/windows95*. Anuncia su presencia a la página (atributo en <html>
// y mensaje a la misma ventana) para que el Netscape de Win95 abra las webs dentro del iframe en lugar de
// en una ventana de Chrome. No lee ni envía datos de la página ni de ningún sitio.
(function () {
  'use strict';
  var VERSION = '1.0.0';
  var SOURCE = 'admira-netscape-ext';
  function anunciar(type) {
    try { window.postMessage({ source: SOURCE, type: type, version: VERSION }, window.location.origin); } catch (e) {}
  }
  try { document.documentElement.setAttribute('data-admira-netscape', VERSION); } catch (e) {}
  anunciar('hello');
  window.addEventListener('message', function (ev) {
    if (ev.source !== window || ev.origin !== window.location.origin) return;
    var d = ev.data;
    if (d && typeof d === 'object' && d.type === 'admira-netscape-ping') anunciar('pong');
  });
  document.addEventListener('DOMContentLoaded', function () { anunciar('hello'); });
})();
