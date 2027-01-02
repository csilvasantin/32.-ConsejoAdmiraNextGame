/* ICQGram Live estilo Telegram (Carlos pt1454u, 31-12-2026): adjuntos, emojis, GIF y stickers hacia y desde
   el Telegram personal, fechas y citas. Los adjuntos viajan por /api/win95/icqgram-live/{upload,media}, solo con sesión. */
(function () {
  'use strict';
  var T = window.IcqgramTG; if (!T) return;
  var q = function (s) { return document.querySelector(s); };
  var pendiente = null, previa = null, enviando = false;
  var idioma = null;
  window.addEventListener('message', function (e) {
    if (e.origin === location.origin && e.source === window.parent && e.data && e.data.type === 'icqgram-live:language' && (e.data.lang === 'en' || e.data.lang === 'es')) idioma = e.data.lang;
  });
  function ingles() { return (idioma || document.documentElement.lang) === 'en'; }
  function tr(t) {
    if (!ingles() || !window.IcqgramIdioma) return t;
    var v = window.IcqgramIdioma.en(t); return v == null ? t : v;
  }
  var feedback = function (t) { var f = q('#feedback'); if (f) f.textContent = tr(t); };

  function montar() {
    var barra = q('#liveTgBarra'); if (!barra) return;
    T.montar({
      barra: barra, input: q('#draft'), zona: document.body, panelEn: q('#composer'), estado: feedback,
      alAdjuntar: function (f, clase) {
        if (previa) previa.remove();
        pendiente = { file: f, clase: clase, key: crypto.randomUUID() };
        previa = T.vistaPrevia(f, clase, function () { pendiente = null; if (previa) previa.remove(); previa = null; });
        q('#composer').insertBefore(previa, q('#composer').firstChild);
        feedback('Adjunto listo · pulsa Enviar');
      }
    });
    q('#submit').addEventListener('click', function (e) {
      if (!pendiente) return;
      e.preventDefault(); e.stopImmediatePropagation();
      enviarAdjunto();
    }, true);
  }

  function enviarAdjunto() {
    if (enviando || !pendiente) return;
    var chatId = document.body.dataset.chatId;
    if (!chatId) { feedback('Abre una conversación'); return; }
    var titulo = (q('#heading') && q('#heading').textContent) || 'Telegram';
    var p = pendiente;
    if (!window.confirm(ingles() ? 'Send “' + (p.clase === 'sticker' ? 'sticker' : p.file.name) + '” to ' + titulo + '?' : '¿Enviar «' + (p.clase === 'sticker' ? 'sticker' : p.file.name) + '» a ' + titulo + '?')) return;
    var reply = document.body.dataset.replyTo || '';
    var texto = (q('#draft').value || '').slice(0, 1024);
    var url = '/api/win95/icqgram-live/upload?chatId=' + encodeURIComponent(chatId) + '&idempotencyKey=' + encodeURIComponent(p.key) + (reply ? '&replyTo=' + encodeURIComponent(reply) : '');
    enviando = true; feedback('Subiendo…');
    T.subir(url, p.file, {
      'Content-Type': p.file.type || 'application/octet-stream',
      'X-ICQGram-Live': '1',
      'X-ICQGram-Nombre': encodeURIComponent(p.file.name || 'archivo'),
      'X-ICQGram-Texto': encodeURIComponent(texto),
      'X-ICQGram-Sticker': p.clase === 'sticker' ? '1' : '0'
    }, function (x) { if (previa && previa.progreso) previa.progreso(x); feedback('Subiendo… ' + Math.round(x * 100) + ' %'); })
      .then(function (r) {
        if (r.status >= 200 && r.status < 300 && r.d && r.d.sent) {
          pendiente = null; if (previa) previa.remove(); previa = null;
          q('#draft').value = '';
          if (window.IcqgramLiveEstado) window.IcqgramLiveEstado.limpiarRespuesta();
          feedback('Enviado');
          if (window.IcqgramLiveEstado) window.IcqgramLiveEstado.recargar();
        } else {
          feedback(r.status === 413 ? 'El fichero supera el límite de 20 MB' : r.status === 415 ? 'Ese tipo de fichero no se puede enviar' : 'Sin confirmar. Revisa el hilo antes de repetir.');
        }
      }).catch(function () { feedback('Sin conexión'); })
      .then(function () { enviando = false; });
  }

  function decorar(rows) {
    var items = q('#items'); if (!items) return;
    var chatId = document.body.dataset.chatId;
    var porId = {};
    (rows || []).forEach(function (r) { porId[String(r.id)] = r; });
    var ultimoDia = '';
    Array.prototype.slice.call(items.querySelectorAll('article')).forEach(function (art) {
      var row = porId[art.dataset.mid];
      if (art.dataset.fecha) {
        var d = new Date(art.dataset.fecha), dia = d.toDateString();
        if (dia !== ultimoDia) { ultimoDia = dia; art.parentNode.insertBefore(T.separadorFecha(d), art); }
      }
      if (!row) return;
      if (row.replyTo != null) {
        var orig = porId[String(row.replyTo)];
        var cita = document.createElement('span'); cita.className = 'icqtg-cita';
        var t = orig ? (orig.text || (orig.media ? (orig.media.nombre || orig.media.clase) : '')) : '';
        cita.textContent = '↪ ' + (orig ? ((orig.out ? 'Tú' : (orig.sender || '')) + ': ' + t).slice(0, 90) : 'Mensaje anterior');
        var b = art.querySelector('b'); if (b) b.insertAdjacentElement('afterend', cita); else art.insertBefore(cita, art.firstChild);
      }
      if (row.media && chatId) {
        var a = Object.assign({}, row.media, { url: '/api/win95/icqgram-live/media?chatId=' + encodeURIComponent(chatId) + '&id=' + encodeURIComponent(row.id) });
        if (a.clase === 'otro') { var s = document.createElement('span'); s.className = 'icqtg-otro'; s.textContent = '[Adjunto no compatible]'; art.appendChild(s); }
        else if (a.bytes > T.MAX) { var s2 = document.createElement('div'); s2.className = 'icqtg-ficha'; s2.textContent = '📎 ' + (a.nombre || 'archivo') + ' · ' + T.tam(a.bytes) + ' · demasiado grande para abrirlo aquí'; art.appendChild(s2); }
        else {
          var boton = art.querySelector('button');
          var cont = document.createElement('div');
          T.pintarAdjunto(cont, a);
          if (boton) art.insertBefore(cont, boton); else art.appendChild(cont);
        }
      }
    });
  }
  window.IcqgramLiveAdjuntos = { decorar: decorar };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', montar); else montar();
})();
