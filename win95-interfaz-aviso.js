/* Win95 · avisos de la interfaz guardada en local (2-ene-2027). ES en /win95, EN en /windows95. */
(function () {
  'use strict';
  if (!('serviceWorker' in navigator)) return;
  try { if (window.top !== window) return; } catch (e) { return; }

  function ingles() {
    try {
      var l = (document.documentElement.getAttribute('lang') || '').toLowerCase();
      if (/^en(?:-|$)/.test(l)) return true;
      if (/^es(?:-|$)/.test(l)) return false;
      return /^\/windows95(\/|$)/i.test(location.pathname);
    } catch (e) { return false; }
  }
  function visible(el) {
    if (!el || !el.isConnected) return false;
    var s = getComputedStyle(el);
    if (s.display === 'none' || s.visibility === 'hidden' || s.opacity === '0') return false;
    var r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  }
  function listo() {
    if (!document.body) return false;
    var h = document.documentElement;
    if (h.classList.contains('booting') || h.classList.contains('gate-locked')) return false;
    if (visible(document.getElementById('boot')) || visible(document.getElementById('boot-frame'))) return false;
    if (visible(document.getElementById('admira-gate'))) return false;
    return true;
  }
  function sello(v) {
    var m = /r\d+/.exec(String(v || ''));
    return m ? m[0] : String(v || '');
  }

  var cola = [];
  var mostrando = null;
  function siguiente() {
    if (mostrando || !cola.length) return;
    if (!listo()) { setTimeout(siguiente, 250); return; }
    var item = cola.shift();
    var d = document.createElement('div');
    d.id = 'win95-ui-aviso';
    d.setAttribute('role', 'status');
    d.style.cssText = 'position:fixed;right:8px;bottom:36px;z-index:2147483000;background:#c0c0c0;color:#000;border:2px solid;border-color:#fff #404040 #404040 #fff;box-shadow:1px 1px 0 #000;padding:6px 10px;font:11px "MS Sans Serif",Tahoma,Arial,sans-serif;max-width:260px';
    function pintar() { d.textContent = item(ingles()); }
    pintar();
    function colocar() {
      if (window.Win95InterfazLocal && window.Win95InterfazLocal.colocarLibre) {
        window.Win95InterfazLocal.colocarLibre(d);
        return;
      }
      var etapa = document.getElementById('stage');
      if (!etapa) return;
      var r = etapa.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) return;
      var barra = document.getElementById('taskbar');
      var alturaBarra = barra ? barra.getBoundingClientRect().height : 28;
      d.style.right = Math.max(8, window.innerWidth - Math.min(window.innerWidth, r.right) + 8) + 'px';
      d.style.bottom = Math.max(8, window.innerHeight - Math.min(window.innerHeight, r.bottom) + alturaBarra + 8) + 'px';
      d.style.maxWidth = Math.max(120, Math.min(260, r.width - 16)) + 'px';
    }
    document.body.appendChild(d);
    colocar();
    mostrando = d;
    var transcurrido = 0;
    var timer = setInterval(function () {
      if (!d.isConnected) { clearInterval(timer); mostrando = null; siguiente(); return; }
      pintar();
      colocar();
      if (!listo()) { d.style.display = 'none'; return; }
      d.style.display = 'block';
      transcurrido += 250;
      if (transcurrido >= 6000) {
        clearInterval(timer);
        d.remove();
        mostrando = null;
        siguiente();
      }
    }, 250);
  }
  function aviso(fn) { cola.push(fn); siguiente(); }

  var consultando = false;
  var consultado = false;
  function pedirEstado() {
    if (consultando || consultado) return;
    if (!listo()) return;
    var c = navigator.serviceWorker.controller;
    if (!c) return;
    consultando = true;
    function recibir(d) {
      if (!d || d.tipo !== 'win95-ui-estado') return;
      consultando = false;
      consultado = true;
      var st = d.estado;
      if (st && st.aviso) {
        var v = sello(st.aviso.version);
        aviso(function (en) { return en ? ('Updated' + (v ? ' to ' + v : '')) : ('Actualizado' + (v ? ' a ' + v : '')); });
      }
    }
    window.__recibirAvisoWin95 = recibir;
    var ch = typeof MessageChannel !== 'undefined' ? new MessageChannel() : null;
    try {
      if (ch) {
        ch.port1.onmessage = function (ev) { recibir(ev.data); try { ch.port1.close(); } catch (e) {} };
        c.postMessage({ tipo: 'win95-ui-estado' }, [ch.port2]);
      } else c.postMessage({ tipo: 'win95-ui-estado' });
    } catch (e) { consultando = false; }
    setTimeout(function () { if (!consultado) consultando = false; }, 3000);
  }

  navigator.serviceWorker.addEventListener('message', function (e) {
    var d = e.data || {};
    if (d.tipo === 'win95-ui-actualizada') {
      var v = sello(d.version);
      aviso(function (en) {
        return en ? ('Win95 updated' + (v ? ' to ' + v : '') + '. It will be used on the next reload.') : ('Win95 actualizado' + (v ? ' a ' + v : '') + '. Se usará en la siguiente recarga.');
      });
    } else if (d.tipo === 'win95-ui-estado' && window.__recibirAvisoWin95) {
      // Compatibilidad con el trabajador anterior, que responde a la ventana en lugar de al canal.
      var anterior = window.__recibirAvisoWin95;
      anterior(d);
    }
  });

  function iniciar() {
    var intentos = 0;
    var t = setInterval(function () {
      intentos++;
      if (consultado || intentos > 480) { clearInterval(t); return; }
      pedirEstado();
    }, 250);
    pedirEstado();
  }
  if (document.readyState === 'complete') setTimeout(iniciar, 300);
  else window.addEventListener('load', function () { setTimeout(iniciar, 300); }, { once: true });
})();
