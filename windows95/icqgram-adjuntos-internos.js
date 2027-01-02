/* ICQGram interno estilo Telegram (Carlos pt1454u, 31-12-2026): adjuntos, emojis, GIF y stickers en la Sala común
   y en los chats con cada consejero. Usa el puente window.IcqgramInternosPuente definido en windows95/index.html. */
(function () {
  'use strict';
  var T = window.IcqgramTG, P = null;
  if (!T) return;
  // El puente se define más abajo en windows95/index.html: se lee cuando hace falta, no al cargar este script.
  function puente() { P = window.IcqgramInternosPuente || null; return P; }
  var qs = function (s, r) { return (r || document).querySelector(s); };
  var pendiente = null, previa = null, barra = null, enviando = false;

  function enIngles() {
    try { return !!(window.AdmiraIdioma && window.AdmiraIdioma.lang && window.AdmiraIdioma.lang() === 'en'); } catch (e) { return false; }
  }
  function estado(t) {
    var A = window.__win95IdiomaAmpliado;
    if (A && A.icq) {
      if (puente() && P.estado) P.estado(A.icq(String(t || '')));
      return;
    }
    if (enIngles()) {
      t = String(t || '');
      if (t.indexOf('Adjunto enviado · ') === 0) t = 'Attachment sent · ' + t.substring('Adjunto enviado · '.length);
      else if (t.indexOf('Subiendo ') === 0) t = 'Uploading ' + t.substring('Subiendo '.length);
    }
    if (puente() && P.estado) P.estado(t);
  }
  function jwt() { try { var C = window.ChatHiloClient; return (C && C.credencial && C.credencial()) || ''; } catch (e) { return ''; } }
  function cab(extra) { var h = Object.assign({}, extra || {}); var j = jwt(); if (j && j.split('.').length === 3) h.Authorization = 'Bearer ' + j; return h; }
  function nuevoId() { try { var C = window.ChatHiloClient; if (C && C.nuevoId) return C.nuevoId(); } catch (e) {} return 'tg-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10); }

  function montarBarra() {
    var win = qs('#icqc'); if (!win || barra) return;
    barra = document.createElement('div'); barra.id = 'icqTgBarra'; barra.className = 'icqtg-barra';
    win.appendChild(barra);
    T.montar({
      barra: barra, input: qs('#icqReal'), getInput: function () { return qs('#icqReal'); }, zona: win, panelEn: win, estado: estado,
      alAdjuntar: function (f, clase) { poner(f, clase); }
    });
    // El clip antiguo solo admitía imágenes; el nuevo admite cualquier fichero.
    var viejo = qs('#icqClip'); if (viejo) viejo.style.visibility = 'hidden';
  }
  function destinoActual() {
    var a = activo(), p = puente();
    if (!a) return '';
    return a.tipo + ':' + (a.persona || '') + ':' + (a.privado && p && p.sesion ? p.sesion() : '');
  }
  function poner(f, clase) {
    quitar();
    pendiente = { file: f, clase: clase, destino: destinoActual() };
    previa = T.vistaPrevia(f, clase, quitar);
    previa.id = 'icqTgPrevia';
    qs('#icqc').appendChild(previa);
    estado('Adjunto listo · escribe un mensaje (opcional) y pulsa Enviar');
  }
  function quitar() { pendiente = null; if (previa) { previa.remove(); previa = null; } }
  function activo() { return puente() && P.actual ? P.actual() : null; }
  function sincronizar() {
    if (!barra) montarBarra();
    if (!barra) return;
    var a = activo();
    barra.style.display = a ? 'flex' : 'none';
    var viejo = qs('#icqClip'); if (viejo) viejo.style.visibility = a ? 'hidden' : '';
    if (!a && pendiente) quitar();
    else if (pendiente && pendiente.destino && pendiente.destino !== destinoActual()) quitar();
  }

  function subirAdjunto(p) {
    return T.subir('/api/chat/icqgram-archivo', p.file, {
      'Content-Type': p.file.type || 'application/octet-stream',
      'X-ICQGram-Nombre': encodeURIComponent(p.file.name || 'archivo'),
      'X-ICQGram-Sticker': p.clase === 'sticker' ? '1' : '0',
      'Authorization': cab().Authorization || ''
    }, function (x) { if (previa && previa.progreso) previa.progreso(x); }).then(function (r) {
      if (r.status === 401) throw new Error('Entra con tu cuenta de admira.live para adjuntar ficheros');
      if (!r.d || !r.d.ok) throw new Error((r.d && r.d.error) || ('no se pudo subir (' + r.status + ')'));
      return r.d.adjunto;
    });
  }

  function enviar() {
    if (!pendiente || enviando) return;
    var a = activo(); if (!a) { estado('Abre un chat de la sala o de un consejero para adjuntar'); return; }
    var destino = destinoActual();
    if (pendiente.destino && pendiente.destino !== destino) { quitar(); return; }
    var texto = (qs('#icqReal').value || '').replace(/[^\S\n]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim().slice(0, 300);
    var p = pendiente, msgId = nuevoId();
    if (a.tipo === 'asistente' && window.IcqgramVideoAsistente) {
      enviando = true; estado('Subiendo ' + (p.file.name || 'el adjunto') + '…');
      var subirSiSesion = function () { return jwt() ? subirAdjunto(p) : Promise.resolve(null); };
      window.IcqgramVideoAsistente.recibirAdjunto(a.persona, p.file, p.clase, texto, subirSiSesion).then(function () {
        qs('#icqReal').value = '';
        qs('#icqReal').dispatchEvent(new Event('input', { bubbles: true }));
        if (pendiente === p) quitar();
      }).catch(function (e) { estado(e && e.message ? e.message : 'No se pudo enviar el adjunto'); })
        .then(function () { enviando = false; });
      return;
    }
    enviando = true; estado('Subiendo ' + (p.file.name || 'el adjunto') + '…');
    subirAdjunto(p).then(function (adj) {
      estado('Enviando…');
      var url, cuerpo;
      if (a.tipo === 'hilo' && !a.persona) throw new Error('falta el destinatario de la conversación privada');
      if (a.tipo === 'sala' && a.persona) {
        // Una pestaña privada nunca publica en la sala, aunque el contacto no tenga línea directa.
        if (!salaConHilo(a.persona)) throw new Error(enIngles() ? 'This contact has no private channel available' : 'Este contacto no tiene un canal privado disponible');
      }
      if (a.tipo === 'sala' && !(a.persona && salaConHilo(a.persona))) {
        url = '/api/chat/sala-comun';
        cuerpo = { texto: texto, destino: a.persona || P.salaDestino(), msg_id: msgId, canal: 'win95', adjunto: adj.id };
        if (P.salaDeep()) cuerpo.sala = 'deepagents';
      } else {
        url = '/api/chat/enviar';
        cuerpo = { persona: a.persona, texto: texto, msg_id: msgId, canal: 'win95', adjunto: adj.id, privado: true };
      }
      return fetch(url, { method: 'POST', cache: 'no-store', credentials: 'same-origin', headers: cab({ 'content-type': 'application/json' }), body: JSON.stringify(cuerpo) })
        .then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) { return { status: r.status, d: d }; }); })
        .then(function (r) {
          if (r.status < 200 || r.status >= 300 || r.d.ok === false) throw new Error((r.d && r.d.error) || ('no se pudo enviar (' + r.status + ')'));
          if (destinoActual() !== destino) {
            if (pendiente === p) quitar();
            return;
          }
          pintarLocal(texto, adj, msgId);
          qs('#icqReal').value = '';
          qs('#icqReal').dispatchEvent(new Event('input', { bubbles: true }));
          if (pendiente === p) quitar();
          if (a.privado && puente() && P.recargarPrivado) P.recargarPrivado(a.sesion);
          estado('Adjunto enviado · ' + (adj.nombre || ''));
        });
    }).catch(function (e) { estado(e && e.message ? e.message : 'No se pudo enviar el adjunto'); })
      .then(function () { enviando = false; });
  }
  function salaConHilo(p) { return /^(jobs|wozniak|disney|lucas|musk|huang|murati|lasseter|ive|neo|trinity|morfeo|oraculo|whiterabbit|smith|merovingio|niobe|cypher|switch|link|persefone|seraph|mouse)$/.test(p || ''); }

  function pintarLocal(texto, adj, msgId) {
    var h = qs('#icqHist'); if (!h) return;
    if (qs('[data-mid="' + msgId + '"]', h)) return;
    var d = document.createElement('div'); d.className = 'im'; d.setAttribute('data-mid', msgId); d.setAttribute('data-icqtg', adj.id);
    var b = document.createElement('b'); b.className = 'who me'; b.textContent = 'Carlos:';
    var ts = document.createElement('span'); ts.className = 'ts'; var n = new Date(); ts.textContent = '(' + String(n.getHours()).padStart(2, '0') + ':' + String(n.getMinutes()).padStart(2, '0') + ')';
    var tx = document.createElement('div'); tx.className = 'tx'; tx.textContent = texto;
    d.appendChild(b); d.appendChild(document.createTextNode(' ')); d.appendChild(ts); d.appendChild(tx);
    T.pintarAdjunto(d, Object.assign({}, adj, { url: '/api/chat/icqgram-archivo?id=' + adj.id }));
    h.appendChild(d); h.scrollTop = h.scrollHeight;
  }

  function decorar(d, adj) {
    if (!d || !adj || !adj.id || d.getAttribute('data-icqtg') === adj.id) return;
    d.setAttribute('data-icqtg', adj.id);
    T.pintarAdjunto(d, Object.assign({}, adj, { url: '/api/chat/icqgram-archivo?id=' + adj.id }));
  }

  window.IcqgramInternos = {
    turno: function (d, t) { if (t && t.adjunto) decorar(d, t.adjunto); },
    sala: function (d, m) { if (m && m.adjunto) decorar(d, m.adjunto); }
  };

  function arrancar() {
    montarBarra();
    var send = qs('#icqSend'), win = qs('#icqc');
    if (send) send.addEventListener('click', function (e) { if (pendiente) { e.preventDefault(); e.stopImmediatePropagation(); enviar(); } }, true);
    // Delegado en la ventana: el cuadro de texto se convierte en multilínea después de cargar.
    if (win) win.addEventListener('keydown', function (e) {
      if (e.target && e.target.id === 'icqReal' && e.key === 'Enter' && !e.shiftKey && !e.isComposing && pendiente) {
        e.preventDefault(); e.stopImmediatePropagation(); enviar();
      }
    }, true);
    setInterval(sincronizar, 700);
    document.addEventListener('icqgram:privado', sincronizar);
    sincronizar();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', arrancar); else arrancar();
})();
