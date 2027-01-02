/* ICQGram experiencia tipo Telegram v2 (Carlos pt1533u, 02-01-2027).
   Aspecto ICQ, comportamiento Telegram, en los chats cuyos datos son nuestros:
   Sala común «Leyendas ↔ Actuales», grupo DeepAgents, pestañas privadas de la sala y chats 1:1 con consejeros.
   Respuesta citada, reacciones, editar/eliminar mensajes propios, reenviar, menciones con @, borradores por chat,
   Mayús+Intro para salto de línea, no leídos con salto al primer no leído, botón «ir al final», búsqueda en el chat,
   mensaje fijado, notas de voz, vista previa de enlaces, separadores de fecha, agrupación y ✓/✓✓ en la sala.
   Los metadatos se guardan en /api/chat/icqgram-meta (aparte de los mensajes originales). */
(function () {
  'use strict';
  if (window.IcqgramTGv2) return;
  var qs = function (s, r) { return (r || document).querySelector(s); };
  var qsa = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var P = function () { return window.IcqgramInternosPuente || null; };

  function en() {
    try { if (window.AdmiraIdioma && typeof window.AdmiraIdioma.lang === 'function') return window.AdmiraIdioma.lang() === 'en'; } catch (e) {}
    return /^\/windows95\/?/.test(location.pathname) || document.documentElement.lang === 'en';
  }
  function L(es, eng) { return en() ? eng : es; }
  function estado(t) { var p = P(); if (p && p.estado) try { p.estado(t); } catch (e) {} }
  function jwt() { try { var C = window.ChatHiloClient; return (C && C.credencial && C.credencial()) || ''; } catch (e) { return ''; } }
  function cab(extra) { var h = Object.assign({}, extra || {}); var j = jwt(); if (j && j.split('.').length === 3) h.Authorization = 'Bearer ' + j; return h; }
  function nuevoId() { try { var C = window.ChatHiloClient; if (C && C.nuevoId) return C.nuevoId(); } catch (e) {} return 'tg2-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10); }
  function lsGet(k, def) { try { var v = localStorage.getItem(k); return v == null ? def : JSON.parse(v); } catch (e) { return def; } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function el(tag, cls, txt) { var n = document.createElement(tag); if (cls) n.className = cls; if (txt != null) n.textContent = txt; return n; }

  var PERSONAS = {
    jobs: 'Steve Jobs', wozniak: 'Steve Wozniak', disney: 'Walt Disney', lucas: 'George Lucas', musk: 'Elon Musk', huang: 'Jensen Huang',
    murati: 'Mira Murati', lasseter: 'John Lasseter', ive: 'Jony Ive', neo: 'Neo', trinity: 'Trinity', morfeo: 'Morfeo', oraculo: 'Oráculo', whiterabbit: "WhiteRabbit", smith: "Smith", merovingio: "Merovingio", niobe: "Niobe", cypher: "Cypher", switch: "Switch", link: "Link", persefone: "Perséfone", seraph: "Seraph", mouse: "Mouse"
  };
  var REACCIONES = ['👍', '❤️', '😂', '😮', '😢', '🙏', '🔥', '👏'];
  var CON_HILO = /^(jobs|wozniak|disney|lucas|musk|huang|murati|lasseter|ive|neo|trinity|morfeo|oraculo|whiterabbit|smith|merovingio|niobe|cypher|switch|link|persefone|seraph|mouse)$/;

  /* ---------- Chat activo ---------- */
  function salaDeep() { var p = P(); try { return !!(p && p.salaDeep && p.salaDeep()); } catch (e) { return false; } }
  function salaBase() { return salaDeep() ? 'sala-deep' : 'sala'; }
  function activo() {
    var real = qs('#icqReal'), win = qs('#icqc');
    if (!real || !win || real.style.display === 'none' || win.style.display === 'none') return null;
    var p = P(), a = null; try { a = p && p.actual ? p.actual() : null; } catch (e) {}
    if (!a) return null;
    if (a.tipo === 'sala') return { clave: salaBase(), tipo: 'sala', persona: null };
    if (a.tipo === 'hilo' && a.persona) {
      var enSala = false; try { enSala = typeof salaEsId === 'function' && salaEsId(ICQ.who); } catch (e) {}
      return { clave: 'hilo:' + a.persona, tipo: 'hilo', persona: a.persona, pestana: enSala };
    }
    return null;
  }
  function claveDeMensaje(mid, a) {
    if (/^[crb]:/.test(mid)) return salaBase();
    return a && a.clave;
  }

  /* ---------- Estado ---------- */
  var S = {
    clave: null, metas: {}, msgs: {}, orden: {}, respuesta: null, editando: null, metaPedida: {},
    resumen: null, leidos: lsGet('icqgram.v2.leidos', {}), borradores: lsGet('icqgram.v2.borradores', {}),
    primeraNoLeida: null, abiertoEn: 0, busqueda: null
  };
  function meta(clave) { return S.metas[clave] || (S.metas[clave] = { respuestas: {}, reacciones: {}, editados: {}, borrados: {}, fijado: null, leido_ts: null }); }
  function info(mid) { return S.msgs[mid] || null; }

  function api(method, query, body) {
    var opt = { method: method, cache: 'no-store', credentials: 'same-origin', headers: cab(body ? { 'content-type': 'application/json' } : {}) };
    if (body) opt.body = JSON.stringify(body);
    return fetch('/api/chat/icqgram-meta' + (query || ''), opt).then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) { return { status: r.status, d: d }; }); });
  }
  function cargarMeta(clave, forzar) {
    if (!clave) return Promise.resolve();
    if (!forzar && S.metaPedida[clave] && Date.now() - S.metaPedida[clave] < 2000) return Promise.resolve();
    S.metaPedida[clave] = Date.now();
    return api('GET', '?chat=' + encodeURIComponent(clave)).then(function (r) {
      if (r.status === 200 && r.d && r.d.meta) { S.metas[clave] = Object.assign(meta(clave), r.d.meta); decorar(); pintarEscribiendo(); }
    }).catch(function () {});
  }
  function accion(clave, cuerpo) {
    return api('POST', '', Object.assign({ chat: clave }, cuerpo)).then(function (r) {
      if (r.status === 200 && r.d && r.d.meta) { S.metas[clave] = Object.assign(meta(clave), r.d.meta); decorar(); return true; }
      estado((r.d && r.d.error) || L('No se pudo guardar el cambio', 'Could not save the change'));
      return false;
    }).catch(function () { estado(L('Sin conexión con admira.live', 'No connection to admira.live')); return false; });
  }

  /* Captura los datos de los mensajes (fecha, autor, entrega) de las lecturas que ya hace ICQGram. */
  var fetchOrig = window.fetch;
  function guardarMsg(mid, m) { if (!mid) return; S.msgs[mid] = Object.assign(S.msgs[mid] || {}, m); }
  function capturar(url, resp) {
    try {
      var u = String(url || '');
      if (/\/api\/chat\/sala-comun\?/.test(u)) {
        resp.clone().json().then(function (d) {
          if (!d || !Array.isArray(d.mensajes)) return;
          var clave = /sala=deep/.test(u) ? 'sala-deep' : 'sala';
          S.orden[clave] = [];
          d.mensajes.forEach(function (m) {
            var id = String(m.id); S.orden[clave].push(id);
            guardarMsg(id, { ts: Date.parse(m.ts) || 0, texto: String(m.texto || ''), autor: m.tipo === 'carlos' ? 'Carlos Silva' : String(m.de || ''), mio: m.tipo === 'carlos', clave: clave, entrega: m.entrega || null, entregas: m.entregas || [], tipo: m.tipo, responde_a: m.responde_a || null });
          });
          setTimeout(decorar, 30);
        }).catch(function () {});
      } else if (/\/api\/chat\/hilo\?/.test(u)) {
        resp.clone().json().then(function (d) {
          if (!d || !Array.isArray(d.turnos)) return;
          var persona = d.persona || (/persona=([a-z]+)/.exec(u) || [])[1] || '';
          var clave = 'hilo:' + persona;
          S.orden[clave] = S.orden[clave] || [];
          d.turnos.forEach(function (t) {
            var id = String(t.id); if (S.orden[clave].indexOf(id) < 0) S.orden[clave].push(id);
            guardarMsg(id, { ts: Date.parse(t.ts) || 0, texto: String(t.texto || ''), autor: t.rol === 'carlos' ? (t.autor_nombre || 'Carlos Silva') : (PERSONAS[persona] || persona), mio: t.rol === 'carlos', clave: clave, entrega: t.entrega || null, encargo: t.encargo || null, encargo_estado: t.encargo_estado || null });
          });
          setTimeout(decorar, 30);
        }).catch(function () {});
      }
    } catch (e) {}
  }
  window.fetch = function (input, init) {
    var url = typeof input === 'string' ? input : (input && input.url) || '';
    var metodo = String((init && init.method) || (input && input.method) || 'GET').toUpperCase();
    var envio = null;
    // Barrera final: ninguna acción automática de una ventana privada publica en la Sala común.
    // El reenvío manual a un destino elegido usa fetchOrig.
    if (metodo === 'POST' && /\/api\/chat\/sala-comun$/.test(url.split('?')[0])) {
      var pp = P(), esPrivado = false;
      try { esPrivado = !!(pp && pp.privado && pp.privado()); } catch (e) {}
      if (esPrivado) return Promise.resolve(new Response(JSON.stringify({ ok: false, error: L('Esta conversación es privada: no se ha enviado nada a la Sala común', 'This conversation is private: nothing was sent to the common room') }), { status: 400, headers: { 'content-type': 'application/json' } }));
    }
    if (metodo === 'POST' && /\/api\/chat\/(enviar|sala-comun)$/.test(url.split('?')[0]) && init && typeof init.body === 'string') {
      try {
        var b = JSON.parse(init.body);
        if (b && b.msg_id && !b.tipo) {
          var a = activo();
          if (a && S.respuesta && S.respuesta.clave === a.clave) {
            envio = { mid: String(b.msg_id), resp: S.respuesta };
            var cita = L('↪ ', '↪ ') + S.respuesta.autor + ': «' + S.respuesta.cita + '» · ';
            var texto = String(b.texto || '');
            if (texto.indexOf(cita) !== 0) b.texto = (cita + texto).slice(0, 3000);
            init = Object.assign({}, init, { body: JSON.stringify(b) });
          } else if (a) envio = { mid: String(b.msg_id), resp: null, clave: a.clave };
          if (envio && !envio.clave) envio.clave = a.clave;
        }
      } catch (e) {}
    }
    var pr = fetchOrig.call(this, input, init);
    if (metodo === 'GET') pr.then(function (r) { if (r && r.ok) capturar(url, r); }).catch(function () {});
    if (envio) pr.then(function (r) {
      if (!r || r.status < 200 || r.status >= 300) return;
      if (envio.resp) {
        accion(envio.clave, { accion: 'responder', mid: ((envio.clave === 'sala' || envio.clave === 'sala-deep') && !/^[crb]:/.test(envio.mid) ? 'c:' + envio.mid : envio.mid), a: envio.resp.mid, autor: envio.resp.autor, cita: envio.resp.cita });
        if (S.respuesta === envio.resp) cancelarRespuesta();
      }
      if (S.editando && S.editando.reenvio) S.editando = null;
    }).catch(function () {});
    return pr;
  };

  /* ---------- Barra superior del chat: buscar, y mensaje fijado ---------- */
  var barraTop = null, fijadoEl = null, buscarCaja = null;
  function montarTop() {
    var win = qs('#icqc'); if (!win || barraTop) return;
    barraTop = el('div', 'iq2-top'); barraTop.id = 'iq2Top';
    var bs = el('button', 'btn iq2-topbtn'); bs.type = 'button'; bs.id = 'iq2BuscarBtn'; bs.textContent = '🔍';
    bs.addEventListener('click', function () { alternarBusqueda(); });
    barraTop.appendChild(bs);
    fijadoEl = el('div', 'iq2-fijado'); fijadoEl.hidden = true;
    fijadoEl.addEventListener('click', function (e) {
      if (e.target && e.target.classList.contains('iq2-desfijar')) return;
      var a = activo(); if (!a) return;
      var f = meta(a.clave).fijado; if (f) irAMensaje(f.mid);
    });
    barraTop.appendChild(fijadoEl);
    buscarCaja = el('div', 'iq2-buscar'); buscarCaja.hidden = true;
    var inp = el('input', 'iq2-buscar-inp'); inp.type = 'text'; inp.id = 'iq2BuscarInp';
    var cnt = el('span', 'iq2-buscar-cnt'); cnt.id = 'iq2BuscarCnt';
    var up = el('button', 'btn'); up.type = 'button'; up.textContent = '▲'; up.title = L('Anterior', 'Previous');
    var dn = el('button', 'btn'); dn.type = 'button'; dn.textContent = '▼'; dn.title = L('Siguiente', 'Next');
    var cx = el('button', 'btn'); cx.type = 'button'; cx.textContent = '×'; cx.title = L('Cerrar búsqueda', 'Close search');
    up.addEventListener('click', function () { buscarPaso(-1); });
    dn.addEventListener('click', function () { buscarPaso(1); });
    cx.addEventListener('click', function () { alternarBusqueda(false); });
    inp.addEventListener('input', function () { buscar(inp.value); });
    inp.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); buscarPaso(e.shiftKey ? -1 : 1); }
      if (e.key === 'Escape') { e.preventDefault(); alternarBusqueda(false); }
      e.stopPropagation();
    });
    buscarCaja.appendChild(inp); buscarCaja.appendChild(cnt); buscarCaja.appendChild(up); buscarCaja.appendChild(dn); buscarCaja.appendChild(cx);
    barraTop.appendChild(buscarCaja);
    win.appendChild(barraTop);
    var hist = qs('#icqHist');
    abajoBtn = el('button', 'btn iq2-abajo'); abajoBtn.type = 'button'; abajoBtn.id = 'iq2Abajo'; abajoBtn.textContent = '↓'; abajoBtn.hidden = true;
    abajoBtn.addEventListener('click', function () { hist.scrollTop = hist.scrollHeight; abajoBtn.hidden = true; S.primeraNoLeida = null; quitarSalto(); });
    win.appendChild(abajoBtn);
    hist.addEventListener('scroll', function () {
      var lejos = hist.scrollHeight - hist.scrollTop - hist.clientHeight > 60;
      abajoBtn.hidden = !lejos || !activo();
      if (!lejos) marcarLeido();
    });
  }
  var abajoBtn = null;

  function pintarFijado() {
    if (!fijadoEl) return;
    var a = activo(); var f = a && meta(a.clave).fijado;
    if (!f || (a && meta(claveDeMensaje(f.mid, a) || a.clave).borrados[f.mid])) { fijadoEl.hidden = true; barraTop.classList.remove('con-fijado'); return; }
    fijadoEl.hidden = false; barraTop.classList.add('con-fijado');
    fijadoEl.innerHTML = '';
    fijadoEl.appendChild(el('b', '', '📌 ' + L('Mensaje fijado', 'Pinned message')));
    fijadoEl.appendChild(el('span', '', (f.autor ? f.autor + ': ' : '') + (f.texto || '')));
    var x = el('button', 'btn iq2-desfijar'); x.type = 'button'; x.textContent = '×'; x.title = L('Desfijar', 'Unpin');
    x.addEventListener('click', function (e) { e.stopPropagation(); accion(a.clave, { accion: 'fijar', mid: null }); });
    fijadoEl.appendChild(x);
    fijadoEl.title = L('Ir al mensaje fijado', 'Go to pinned message');
  }

  /* ---------- Búsqueda dentro del chat ---------- */
  function alternarBusqueda(abrir) {
    if (!buscarCaja) return;
    var mostrar = abrir == null ? buscarCaja.hidden : abrir;
    buscarCaja.hidden = !mostrar;
    barraTop.classList.toggle('con-busqueda', mostrar);
    var inp = qs('#iq2BuscarInp');
    inp.placeholder = L('Buscar en este chat', 'Search in this chat');
    if (mostrar) { inp.focus(); buscar(inp.value); }
    else { inp.value = ''; buscar(''); try { qs('#icqReal').focus(); } catch (e) {} }
  }
  function buscar(q) {
    q = String(q || '').trim().toLowerCase();
    var res = [];
    qsa('#icqHist .im[data-mid]').forEach(function (d) {
      d.classList.remove('iq2-hallado', 'iq2-hallado-act');
      if (q && (d.textContent || '').toLowerCase().indexOf(q) >= 0) { d.classList.add('iq2-hallado'); res.push(d); }
    });
    S.busqueda = { q: q, res: res, i: res.length - 1 };
    if (res.length) { res[S.busqueda.i].classList.add('iq2-hallado-act'); res[S.busqueda.i].scrollIntoView({ block: 'center' }); }
    pintarCuentaBusqueda();
  }
  function buscarPaso(dir) {
    var b = S.busqueda; if (!b || !b.res.length) return;
    b.res[b.i].classList.remove('iq2-hallado-act');
    b.i = (b.i + dir + b.res.length) % b.res.length;
    b.res[b.i].classList.add('iq2-hallado-act'); b.res[b.i].scrollIntoView({ block: 'center' });
    pintarCuentaBusqueda();
  }
  function pintarCuentaBusqueda() {
    var c = qs('#iq2BuscarCnt'), b = S.busqueda; if (!c) return;
    if (!b || !b.q) { c.textContent = ''; return; }
    c.textContent = b.res.length ? (b.i + 1) + '/' + b.res.length : L('Sin resultados', 'No results');
  }

  function irAMensaje(mid) {
    var d = qs('#icqHist .im[data-mid="' + String(mid).replace(/"/g, '') + '"]');
    if (!d) { estado(L('Ese mensaje no está cargado en esta vista', 'That message is not loaded in this view')); return; }
    d.scrollIntoView({ block: 'center' });
    d.classList.add('iq2-destello'); setTimeout(function () { d.classList.remove('iq2-destello'); }, 1600);
  }

  /* ---------- Cita de respuesta / edición sobre el cuadro de texto ---------- */
  var citaEl = null;
  function montarCita() {
    var win = qs('#icqc'); if (!win || citaEl) return;
    citaEl = el('div', 'iq2-cita'); citaEl.id = 'iq2Cita'; citaEl.hidden = true;
    win.appendChild(citaEl);
  }
  function pintarCita() {
    if (!citaEl) return;
    citaEl.innerHTML = '';
    var r = S.editando || S.respuesta;
    if (!r || !activo()) { citaEl.hidden = true; qs('#icqc').classList.remove('iq2-con-cita'); return; }
    citaEl.hidden = false; qs('#icqc').classList.add('iq2-con-cita');
    citaEl.classList.toggle('iq2-editando', !!S.editando);
    citaEl.appendChild(el('b', '', S.editando ? '✎ ' + L('Editando mensaje', 'Editing message') : '↩ ' + L('Respondiendo a ', 'Replying to ') + r.autor));
    citaEl.appendChild(el('span', '', r.cita || r.texto || ''));
    var x = el('button', 'btn'); x.type = 'button'; x.textContent = '×'; x.title = S.editando ? L('Cancelar edición', 'Cancel editing') : L('Quitar cita', 'Remove reply');
    x.addEventListener('click', function () { if (S.editando) cancelarEdicion(); else cancelarRespuesta(); });
    citaEl.appendChild(x);
  }
  function textoDe(d) { var tx = qs('.tx', d); return tx ? (tx.getAttribute('data-iq2-orig') || tx.textContent || '') : ''; }
  function autorDe(d, mid) {
    var m = info(mid); if (m) return m.autor || '';
    var w = qs('.who', d); return w ? (w.textContent || '').replace(/:.*$/, '').replace(/\s*\(.*$/, '').trim() : '';
  }
  function responder(d) {
    var a = activo(); if (!a) return;
    var mid = d.getAttribute('data-mid');
    var clave = claveDeMensaje(mid, a);
    S.editando = null;
    S.respuesta = { clave: a.clave, metaClave: clave, mid: mid, autor: autorDe(d, mid) || L('Mensaje', 'Message'), cita: textoSinCita(textoDe(d)).slice(0, 120) };
    pintarCita();
    try { qs('#icqReal').focus(); } catch (e) {}
  }
  function cancelarRespuesta() { S.respuesta = null; pintarCita(); }
  function textoSinCita(t) { return String(t || '').replace(/^↪ [^:]{1,60}: «[\s\S]*?» · /, ''); }

  function esMio(d, mid) {
    var m = info(mid); if (m) return !!m.mio;
    var w = qs('.who', d); return !!(w && w.classList.contains('me'));
  }

  /* ---------- Editar / eliminar mensajes propios ---------- */
  function editar(d) {
    var a = activo(); if (!a) return;
    var mid = d.getAttribute('data-mid'), clave = claveDeMensaje(mid, a);
    var m = meta(clave);
    var actual = (m.editados[mid] && m.editados[mid].texto) || textoSinCita(textoDe(d));
    S.respuesta = null;
    S.editando = { clave: clave, mid: mid, texto: actual, anterior: qs('#icqReal').value };
    qs('#icqReal').value = actual;
    pintarCita();
    try { qs('#icqReal').focus(); } catch (e) {}
  }
  function cancelarEdicion() {
    if (!S.editando) return;
    qs('#icqReal').value = S.editando.anterior || '';
    S.editando = null; pintarCita();
  }
  function guardarEdicion() {
    var e = S.editando; if (!e) return;
    var t = String(qs('#icqReal').value || '').trim();
    if (!t) { estado(L('El mensaje no puede quedar vacío', 'The message cannot be empty')); return; }
    if (t === e.texto) { cancelarEdicion(); return; }
    accion(e.clave, { accion: 'editar', mid: e.mid, texto: t }).then(function (ok) {
      if (ok) { estado(L('Mensaje editado', 'Message edited')); cancelarEdicion(); }
    });
  }
  function borrar(d) {
    var a = activo(); if (!a) return;
    var mid = d.getAttribute('data-mid'), clave = claveDeMensaje(mid, a);
    if (!window.confirm(L('¿Eliminar este mensaje en ICQGram?\nSe mostrará «Mensaje eliminado».', 'Delete this message in ICQGram?\nIt will show “Message deleted”.'))) return;
    accion(clave, { accion: 'borrar', mid: mid }).then(function (ok) { if (ok) estado(L('Mensaje eliminado', 'Message deleted')); });
  }

  var NOMBRES_REACCION = {
    jobs: 'Steve Jobs', wozniak: 'Steve Wozniak', disney: 'Walt Disney', lucas: 'George Lucas', musk: 'Elon Musk', huang: 'Jensen Huang',
    murati: 'Mira Murati', lasseter: 'John Lasseter', ive: 'Jony Ive', neo: 'Neo', trinity: 'Trinity', morfeo: 'Morfeo', oraculo: 'Oráculo',
    smith: 'Smith', merovingio: 'Merovingio', niobe: 'Niobe', cypher: 'Cypher', whiterabbit: 'WhiteRabbit'
  };
  var CORTOS = { jobs: 'Jobs', wozniak: 'Woz', disney: 'Walt', lucas: 'Lucas', musk: 'Elon', huang: 'Jensen', murati: 'Mira', lasseter: 'Lasseter', ive: 'Jony', neo: 'Neo', trinity: 'Trinity', morfeo: 'Morfeo', oraculo: 'Oráculo', whiterabbit: "WhiteRabbit", smith: "Smith", merovingio: "Merovingio", niobe: "Niobe", cypher: "Cypher", switch: "Switch", link: "Link", persefone: "Perséfone", seraph: "Seraph", mouse: "Mouse" };
  function nombreReaccion(q) { return q === 'carlos' ? L('Tú', 'You') : (NOMBRES_REACCION[q] || q); }

  /* ---------- «escribiendo…» de los consejeros ---------- */
  function listaNombres(ps) {
    var n = ps.map(function (p) { return CORTOS[p.persona] || p.nombre || p.persona; });
    if (n.length <= 1) return n.join('');
    return n.slice(0, -1).join(', ') + L(' y ', ' and ') + n[n.length - 1];
  }
  function textoEscribiendo(ps) {
    if (!ps.length) return '';
    if (ps.length === 1) return listaNombres(ps) + L(' está escribiendo', ' is typing');
    return listaNombres(ps) + L(' están escribiendo', ' are typing');
  }
  function escribiendoDe(a) {
    var vistos = {}, out = [];
    var meter = function (m) { ((m && m.escribiendo) || []).forEach(function (e) { if (e && e.persona && !vistos[e.persona]) { vistos[e.persona] = 1; out.push(e); } }); };
    if (!a) return out;
    if (a.tipo === 'sala') meter(meta(a.clave));
    else {
      meter(meta(a.clave));
      // Pestaña privada de la sala: también quien prepara respuesta en la sala a un tema dirigido.
      if (a.pestana) ((meta(salaBase()).escribiendo) || []).forEach(function (e) { if (e && e.persona === a.persona && !vistos[e.persona]) { vistos[e.persona] = 1; out.push(e); } });
    }
    return out;
  }
  function pintarEscribiendo() {
    var box = qs('#iq2Escribiendo'); if (!box) return;
    var a = activo();
    var ps = escribiendoDe(a);
    if (!a || !ps.length) { if (!box.hidden || box.hasAttribute('title')) { box.hidden = true; box.textContent = ''; box.removeAttribute('data-firma'); box.removeAttribute('title'); } return; }
    var txt = textoEscribiendo(ps);
    var firma = txt;
    if (box.getAttribute('data-firma') !== firma) {
      box.textContent = '';
      box.appendChild(el('span', 'iq2-esc-txt', txt));
      var pts = el('span', 'iq2-esc-pts'); pts.setAttribute('aria-hidden', 'true');
      for (var i = 0; i < 3; i++) pts.appendChild(el('i', '', '.'));
      box.appendChild(pts);
      box.setAttribute('data-firma', firma);
      box.title = txt + '…';
    }
    box.hidden = false;
  }

  /* ---------- Reacciones ---------- */
  function reaccionar(mid, emoji) {
    var a = activo(); if (!a) return;
    accion(claveDeMensaje(mid, a), { accion: 'reaccionar', mid: mid, emoji: emoji });
  }

  /* ---------- Fijar ---------- */
  function fijar(d) {
    var a = activo(); if (!a) return;
    var mid = d.getAttribute('data-mid');
    accion(a.clave, { accion: 'fijar', mid: mid, autor: autorDe(d, mid), texto: textoSinCita(textoDe(d)).slice(0, 200) }).then(function (ok) { if (ok) estado(L('Mensaje fijado', 'Message pinned')); });
  }

  /* ---------- Reenviar ---------- */
  var reenvioEl = null;
  function destinos() {
    var out = [{ clave: 'sala', nombre: L('Sala común · Leyendas ↔ Actuales', 'Common room · Legends ↔ Current') }];
    Object.keys(PERSONAS).forEach(function (p) { out.push({ clave: 'hilo:' + p, persona: p, nombre: PERSONAS[p] }); });
    return out;
  }
  function reenviar(d) {
    var mid = d.getAttribute('data-mid');
    var texto = textoSinCita(textoDe(d));
    var m = info(mid); if (m && m.texto) texto = textoSinCita(m.texto);
    var a = activo(); var mm = a && meta(claveDeMensaje(mid, a));
    if (mm && mm.editados[mid]) texto = mm.editados[mid].texto;
    cerrarReenvio();
    reenvioEl = el('div', 'iq2-reenvio'); reenvioEl.id = 'iq2Reenvio';
    reenvioEl.appendChild(el('b', '', L('Reenviar mensaje a…', 'Forward message to…')));
    reenvioEl.appendChild(el('div', 'iq2-reenvio-txt', texto.slice(0, 140)));
    var lista = el('div', 'iq2-reenvio-lista');
    destinos().forEach(function (dst) {
      var b = el('button', 'btn', dst.nombre); b.type = 'button';
      b.addEventListener('click', function () { hacerReenvio(dst, texto, autorDe(d, mid)); });
      lista.appendChild(b);
    });
    reenvioEl.appendChild(lista);
    var c = el('button', 'btn', L('Cancelar', 'Cancel')); c.type = 'button'; c.addEventListener('click', cerrarReenvio);
    reenvioEl.appendChild(c);
    qs('#icqc').appendChild(reenvioEl);
  }
  function cerrarReenvio() { if (reenvioEl) { reenvioEl.remove(); reenvioEl = null; } }
  function hacerReenvio(dst, texto, autor) {
    var cuerpo, url;
    var t = ('↪ ' + L('Reenviado de ', 'Forwarded from ') + (autor || 'ICQGram') + ': ' + texto).slice(0, 300);
    var id = nuevoId();
    if (dst.clave === 'sala') { url = '/api/chat/sala-comun'; cuerpo = { texto: t, destino: 'ambos', msg_id: id, canal: 'win95' }; }
    else if (!CON_HILO.test(dst.persona)) { estado(L('Ese consejero no tiene línea directa todavía', 'That councillor has no direct line yet')); return; }
    else { url = '/api/chat/enviar'; cuerpo = { persona: dst.persona, texto: t, msg_id: id, canal: 'win95' }; }
    estado(L('Reenviando…', 'Forwarding…'));
    fetchOrig.call(window, url, { method: 'POST', cache: 'no-store', credentials: 'same-origin', headers: cab({ 'content-type': 'application/json' }), body: JSON.stringify(cuerpo) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (dd) { return { status: r.status, d: dd }; }); })
      .then(function (r) {
        if (r.status >= 200 && r.status < 300 && r.d.ok !== false) { estado(L('Mensaje reenviado a ', 'Message forwarded to ') + dst.nombre); cerrarReenvio(); }
        else estado((r.d && r.d.error) || L('No se pudo reenviar', 'Could not forward') + ' (' + r.status + ')');
      }).catch(function () { estado(L('Sin conexión con admira.live', 'No connection to admira.live')); });
  }

  /* ---------- Menú contextual de mensaje ---------- */
  var menu = null;
  function cerrarMenu() { if (menu) { menu.remove(); menu = null; } }
  function abrirMenu(d, x, y) {
    cerrarMenu();
    var a = activo(); if (!a) return;
    var mid = d.getAttribute('data-mid'); if (!mid) return;
    var clave = claveDeMensaje(mid, a);
    if (meta(clave).borrados[mid]) return;
    menu = el('div', 'iq2-menu'); menu.id = 'iq2Menu';
    var rec = el('div', 'iq2-menu-reac');
    REACCIONES.forEach(function (e) {
      var b = el('button', '', e); b.type = 'button'; b.title = L('Reaccionar', 'React');
      b.addEventListener('click', function () { cerrarMenu(); reaccionar(mid, e); });
      rec.appendChild(b);
    });
    menu.appendChild(rec);
    function op(txt, fn) { var b = el('button', 'iq2-menu-op', txt); b.type = 'button'; b.addEventListener('click', function () { cerrarMenu(); fn(); }); menu.appendChild(b); }
    op('↩ ' + L('Responder', 'Reply'), function () { responder(d); });
    op('➦ ' + L('Reenviar', 'Forward'), function () { reenviar(d); });
    var f = meta(a.clave).fijado;
    if (f && f.mid === mid) op('📌 ' + L('Desfijar', 'Unpin'), function () { accion(a.clave, { accion: 'fijar', mid: null }); });
    else op('📌 ' + L('Fijar', 'Pin'), function () { fijar(d); });
    op('⧉ ' + L('Copiar texto', 'Copy text'), function () {
      var t = textoSinCita(textoDe(d));
      try { if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(function () { estado(L('Texto copiado', 'Text copied')); }); } catch (e) {}
    });
    if (esMio(d, mid)) {
      op('✎ ' + L('Editar', 'Edit'), function () { editar(d); });
      op('🗑 ' + L('Eliminar', 'Delete'), function () { borrar(d); });
    }
    var win = qs('#icqc'); win.appendChild(menu);
    var wr = win.getBoundingClientRect();
    var left = Math.max(2, Math.min(x - wr.left, win.clientWidth - menu.offsetWidth - 4));
    var top = Math.max(2, Math.min(y - wr.top, win.clientHeight - menu.offsetHeight - 4));
    menu.style.left = left + 'px'; menu.style.top = top + 'px';
  }

  /* ---------- Decoración de mensajes ---------- */
  var decorando = false;
  function fechaTxt(ts) {
    var f = new Date(ts), hoy = new Date(), ayer = new Date(Date.now() - 86400000);
    var ig = function (a, b) { return a.toDateString() === b.toDateString(); };
    if (ig(f, hoy)) return L('Hoy', 'Today');
    if (ig(f, ayer)) return L('Ayer', 'Yesterday');
    return f.toLocaleDateString(en() ? 'en-GB' : 'es-ES', { day: 'numeric', month: 'long', year: f.getFullYear() === hoy.getFullYear() ? undefined : 'numeric' });
  }
  function ticksSala(m) {
    if (!m || !m.mio) return null;
    var ent = m.entregas || [];
    var sts = ent.map(function (e) { return e && e.encargo_estado; });
    if (sts.some(function (s) { return s === 'done'; })) return { n: 2, cls: 'read', t: L('Respondido', 'Replied') };
    if (sts.some(function (s) { return s === 'ack' || s === 'in_progress' || s === 'blocked'; })) return { n: 2, cls: 'rcv', t: L('Recibido', 'Received') };
    if (m.entrega === 'entregado' || ent.some(function (e) { return e && (e.entrega === 'entregado' || e.encargo); })) return { n: 1, cls: 'sent', t: L('Enviado', 'Sent') };
    return null;
  }
  function ticksSvg(n) {
    var a = '<path d="M1.2 5.4l2.1 2.2L7.6 2.2" fill="none" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>';
    var b = '<path d="M5.4 5.4l2.1 2.2L11.8 2.2" fill="none" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>';
    return '<svg viewBox="0 0 16 10" aria-hidden="true">' + (n >= 1 ? a : '') + (n >= 2 ? b : '') + '</svg>';
  }
  var URL_RE = /(https?:\/\/[^\s<>"']+)/i;
  function decorar() {
    if (decorando) return;
    var a = activo(); if (!a) return;
    var hist = qs('#icqHist'); if (!hist) return;
    decorando = true;
    try {
      var ims = qsa('.im', hist);
      var diaPrev = '', autorPrev = '', tsPrev = 0;
      var leido = S.leidos[a.clave] || 0;
      var primeraNoLeida = null;
      ims.forEach(function (d) {
        var mid = d.getAttribute('data-mid');
        if (!mid) { diaPrev = ''; autorPrev = ''; return; }
        var clave = claveDeMensaje(mid, a);
        var m = meta(clave), inf = info(mid);
        var ts = inf ? inf.ts : 0;
        d.classList.add('iq2-msg');
        // Separador de fecha
        if (ts) {
          var dia = new Date(ts).toDateString();
          var prev = d.previousElementSibling;
          if (dia !== diaPrev) {
            if (!(prev && prev.classList.contains('icqtg-fecha') && prev.getAttribute('data-dia') === dia)) {
              if (prev && prev.classList.contains('icqtg-fecha')) prev.remove();
              var s = el('div', 'icqtg-fecha', fechaTxt(ts)); s.setAttribute('data-dia', dia); hist.insertBefore(s, d);
            }
            autorPrev = '';
          } else if (prev && prev.classList.contains('icqtg-fecha')) { /* ya puesto */ }
          diaPrev = dia;
        }
        // Primer mensaje no leído
        if (ts && leido && ts > leido && inf && !inf.mio && !primeraNoLeida) primeraNoLeida = d;
        // Agrupación: mismo autor seguido en menos de 5 min
        var autor = inf ? (inf.mio ? 'yo' : inf.autor) : ((qs('.who', d) || {}).textContent || '');
        var agrupa = autor && autor === autorPrev && ts && tsPrev && ts - tsPrev < 300000 && !(d.previousElementSibling && d.previousElementSibling.classList.contains('iq2-noleidos'));
        d.classList.toggle('iq2-agrupado', !!agrupa);
        autorPrev = autor; tsPrev = ts || tsPrev;

        var tx = qs('.tx', d);
        // Eliminado
        if (m.borrados[mid]) {
          if (!d.classList.contains('iq2-borrado')) {
            d.classList.add('iq2-borrado');
            if (tx) { tx.setAttribute('data-iq2-orig', tx.textContent); }
            qsa('.icqtg-media, .icqtg-ficha, .icqtg-audio, img.img, .iq2-enlace, .iq2-reacs, .iq2-cita-msg', d).forEach(function (n) { n.remove(); });
          }
          if (tx) tx.textContent = '🚫 ' + L('Mensaje eliminado', 'Message deleted');
          return;
        }
        if (d.classList.contains('iq2-borrado')) { d.classList.remove('iq2-borrado'); }
        // Editado
        if (tx) {
          if (m.editados[mid]) {
            if (!tx.hasAttribute('data-iq2-orig')) tx.setAttribute('data-iq2-orig', tx.textContent);
            if (tx.getAttribute('data-iq2-edit') !== m.editados[mid].texto + (en() ? 'e' : 's')) {
              tx.textContent = m.editados[mid].texto;
              tx.setAttribute('data-iq2-edit', m.editados[mid].texto + (en() ? 'e' : 's'));
              tx.appendChild(el('span', 'iq2-editado', ' ' + L('(editado)', '(edited)')));
            }
          } else if (tx.hasAttribute('data-iq2-edit')) {
            tx.textContent = tx.getAttribute('data-iq2-orig') || tx.textContent; tx.removeAttribute('data-iq2-edit');
          }
        }
        // Cita de respuesta
        var resp = m.respuestas[mid];
        var citaTxt = null, citaAutor = '', citaA = null;
        if (resp) { citaTxt = resp.cita; citaAutor = resp.autor; citaA = resp.a; }
        else if (inf && inf.responde_a) { var o = info(inf.responde_a); citaA = inf.responde_a; citaAutor = o ? o.autor : 'Carlos Silva'; citaTxt = o ? textoSinCita(o.texto).slice(0, 120) : L('mensaje anterior', 'earlier message'); }
        else if (tx) {
          var mm = /^↪ ([^:]{1,60}): «([\s\S]*?)» · /.exec(tx.textContent || '');
          if (mm && !tx.hasAttribute('data-iq2-edit')) { citaAutor = mm[1]; citaTxt = mm[2]; }
        }
        var citaDom = qs('.iq2-cita-msg', d);
        if (citaTxt != null) {
          var firma = citaAutor + '|' + citaTxt;
          if (!citaDom || citaDom.getAttribute('data-firma') !== firma) {
            if (citaDom) citaDom.remove();
            citaDom = el('div', 'iq2-cita-msg'); citaDom.setAttribute('data-firma', firma);
            citaDom.appendChild(el('b', '', citaAutor));
            citaDom.appendChild(el('span', '', citaTxt));
            if (citaA) { citaDom.classList.add('iq2-clic'); citaDom.addEventListener('click', function () { irAMensaje(citaA); }); }
            d.insertBefore(citaDom, tx || null);
          }
          if (tx && !tx.hasAttribute('data-iq2-edit')) {
            var limpio = textoSinCita(tx.textContent);
            if (limpio !== tx.textContent) tx.textContent = limpio;
          }
        }
        // Reenviado
        if (tx && /^↪ (Reenviado de|Forwarded from) /.test(tx.textContent || '') && !qs('.iq2-reenviado', d)) {
          var fr = /^(↪ (?:Reenviado de|Forwarded from) [^:]{1,60}: )/.exec(tx.textContent);
          if (fr) { tx.textContent = tx.textContent.slice(fr[1].length); d.insertBefore(el('div', 'iq2-reenviado', '➦ ' + fr[1].replace(/^↪ /, '').replace(/: $/, '')), tx); }
        }
        // ✓ / ✓✓ en la sala (en los 1:1 ya los pinta ICQGram)
        if (clave !== a.clave || a.tipo === 'sala') {
          if (a.tipo === 'sala' && inf && inf.mio) {
            var tk = ticksSala(inf), ex = qs('.ticks', d);
            if (tk) {
              if (!ex) { ex = el('span', 'ticks'); var tsn = qs('.ts', d); if (tsn) tsn.insertAdjacentElement('afterend', ex); else d.appendChild(ex); }
              if (ex.className !== 'ticks ' + tk.cls) { ex.className = 'ticks ' + tk.cls; ex.innerHTML = ticksSvg(tk.n); }
              ex.title = tk.t;
            }
          }
        }
        // Reacciones
        var rs = m.reacciones[mid] || {};
        var firmaR = JSON.stringify(rs) + (en() ? '|en' : '|es');
        var rd = qs('.iq2-reacs', d);
        if (Object.keys(rs).length) {
          if (!rd || rd.getAttribute('data-firma') !== firmaR) {
            if (rd) rd.remove();
            rd = el('div', 'iq2-reacs'); rd.setAttribute('data-firma', firmaR);
            Object.keys(rs).forEach(function (e) {
              var quienes = rs[e] || [];
              var b = el('button', 'iq2-reac' + (quienes.indexOf('carlos') >= 0 ? ' mia' : '') + (quienes.some(function (q) { return q !== 'carlos'; }) ? ' consejero' : ''), e + ' ' + quienes.length); b.type = 'button';
              var nombres = quienes.map(nombreReaccion);
              b.title = nombres.join(', ');
              b.setAttribute('aria-label', e + ' · ' + nombres.join(', '));
              b.addEventListener('click', function (ev) { ev.stopPropagation(); reaccionar(mid, e); });
              rd.appendChild(b);
            });
            d.appendChild(rd);
          }
        } else if (rd) rd.remove();
        // Vista previa de enlaces (sin pedir nada a terceros)
        if (tx && !qs('.iq2-enlace', d)) {
          var um = URL_RE.exec(tx.textContent || '');
          if (um) {
            try {
              var u = new URL(um[1].replace(/[).,;]+$/, ''));
              var card = el('a', 'iq2-enlace'); card.href = u.href; card.target = '_blank'; card.rel = 'noopener noreferrer';
              card.appendChild(el('b', '', '🔗 ' + u.hostname.replace(/^www\./, '')));
              card.appendChild(el('span', '', (u.pathname === '/' ? '' : u.pathname) + (u.search || '') || u.href));
              d.appendChild(card);
            } catch (e) {}
          }
        }
        // Botón rápido de acciones
        if (!qs('.iq2-mas', d)) {
          var mas = el('button', 'iq2-mas', '⋯'); mas.type = 'button'; mas.title = L('Responder, reaccionar, reenviar…', 'Reply, react, forward…');
          mas.addEventListener('click', function (ev) { ev.stopPropagation(); var r = mas.getBoundingClientRect(); abrirMenu(d, r.left, r.bottom); });
          d.appendChild(mas);
        }
      });
      // Separador «Mensajes no leídos» al abrir
      if (primeraNoLeida && Date.now() - S.abiertoEn < 15000 && !qs('.iq2-noleidos', hist)) {
        var nl = el('div', 'iq2-noleidos', L('Mensajes no leídos', 'Unread messages'));
        hist.insertBefore(nl, primeraNoLeida);
        nl.scrollIntoView({ block: 'start' });
        S.primeraNoLeida = primeraNoLeida;
        if (abajoBtn) abajoBtn.hidden = false;
      }
      pintarFijado();
      qsa('.iq2-mas', hist).forEach(function (b) { b.title = L('Responder, reaccionar, reenviar…', 'Reply, react, forward…'); });
    } finally { decorando = false; }
  }
  function quitarSalto() { qsa('#icqHist .iq2-noleidos').forEach(function (n) { n.remove(); }); }

  /* ---------- No leídos ---------- */
  function marcarLeido() {
    var a = activo(); if (!a) return;
    var orden = S.orden[a.clave] || [];
    var max = 0;
    qsa('#icqHist .im[data-mid]').forEach(function (d) { var i = info(d.getAttribute('data-mid')); if (i && i.ts > max) max = i.ts; });
    if (!max) return;
    if ((S.leidos[a.clave] || 0) >= max) return;
    S.leidos[a.clave] = max; lsSet('icqgram.v2.leidos', S.leidos);
    accion(a.clave, { accion: 'leer', ts: max });
    pintarBadges();
  }
  function cargarResumen() {
    if (document.hidden) return;
    api('GET', '?resumen=1').then(function (r) {
      if (r.status === 200 && r.d && r.d.chats) { S.resumen = r.d.chats; pintarBadges(); }
    }).catch(function () {});
  }
  function noLeidos(clave) {
    var r = S.resumen && S.resumen[clave]; if (!r || !r.ultimo_entrante_ts) return 0;
    var leido = Math.max(S.leidos[clave] || 0, r.leido_ts || 0);
    if (!leido) return 1; // nunca abierto en este navegador: el último entrante cuenta como nuevo
    return r.ultimo_entrante_ts > leido ? 1 : 0;
  }
  function pintarBadges() {
    var a = activo();
    qsa('#icq .crow[data-id], #icqList .crow[data-id]').forEach(function (row) {
      var id = row.getAttribute('data-id') || '';
      var clave = null;
      if (id === 'c-sala') clave = 'sala';
      else if (id === 'c-sala-deep') clave = 'sala-deep';
      else { var p = id.replace(/^c-/, ''); if (PERSONAS[p]) clave = 'hilo:' + p; }
      var b = qs('.iq2-badge', row);
      var n = clave && !(a && a.clave === clave) ? noLeidos(clave) : 0;
      if (n) {
        if (!b) { b = el('span', 'iq2-badge'); row.appendChild(b); }
        b.textContent = '●'; b.title = L('Mensajes nuevos sin leer', 'New unread messages');
      } else if (b) b.remove();
    });
    pintarEscribiendoLista();
  }
  /* «escribiendo…» en la lista de contactos (Carlos, 02-01-2027): junto a cada consejero (su hilo 1:1)
     y en las filas de la Sala común y del grupo DeepAgents. Sustituye al texto de misión mientras dura. */
  var CORTOS = { jobs: 'Jobs', wozniak: 'Woz', disney: 'Walt', lucas: 'Lucas', musk: 'Elon', huang: 'Jensen', murati: 'Mira', lasseter: 'Lasseter', ive: 'Jony', neo: 'Neo', trinity: 'Trinity', morfeo: 'Morfeo', oraculo: 'Oráculo', whiterabbit: "WhiteRabbit", smith: "Smith", merovingio: "Merovingio", niobe: "Niobe", cypher: "Cypher", switch: "Switch", link: "Link", persefone: "Perséfone", seraph: "Seraph", mouse: "Mouse" };
  function textoEscribiendoLista(lista, grupo) {
    var n = lista.map(function (e) { return CORTOS[e.persona] || e.nombre || e.persona; });
    if (!grupo && n.length === 1) return L('escribiendo', 'typing');
    var ult = n[n.length - 1], ini = n.slice(0, -1).join(', ');
    var quien = n.length === 1 ? n[0] : ini + L(' y ', ' and ') + ult;
    return quien + (n.length === 1 ? L(' está escribiendo', ' is typing') : L(' están escribiendo', ' are typing'));
  }
  function pintarEscribiendoLista() {
    qsa('#icq .crow[data-id]').forEach(function (row) {
      var id = row.getAttribute('data-id') || '';
      var clave = null, persona = null;
      if (id === 'c-sala') clave = 'sala';
      else if (id === 'c-sala-deep') clave = 'sala-deep';
      else { var pp = id.replace(/^c-/, '').replace(/^d-/, ''); if (PERSONAS[pp]) { clave = 'hilo:' + pp; persona = pp; } }
      var r = clave && S.resumen && S.resumen[clave];
      var lista = (r && Array.isArray(r.escribiendo)) ? r.escribiendo.filter(function (e) { return e && (!persona || e.persona === persona); }) : [];
      var tag = qs('.iq2-lista-esc', row), span = qs('span', row);
      if (!lista.length) { if (tag) tag.remove(); row.classList.remove('iq2-fila-esc'); if (span) span.classList.remove('iq2-con-esc'); return; }
      if (!tag) { tag = el('span', 'iq2-lista-esc'); if (span && span.nextSibling) row.insertBefore(tag, span.nextSibling); else row.appendChild(tag); }
      var txt = textoEscribiendoLista(lista, !persona);
      if (persona !== null || !persona) {
        if (!persona && lista.length > 2) {
          var varios = lista.slice(0, 1).map(function (e) { return CORTOS[e.persona] || e.nombre || e.persona; })[0];
          txt = varios + L(' y ', ' and ') + (lista.length - 1) + L(' más están escribiendo', ' others are typing');
        }
      }
      if (tag.getAttribute('data-txt') !== txt) {
        tag.setAttribute('data-txt', txt);
        tag.textContent = '';
        tag.appendChild(el('span', 'iq2-lista-esc-txt', txt));
        var pts = el('span', 'iq2-esc-pts'); pts.setAttribute('aria-hidden', 'true');
        for (var i = 0; i < 3; i++) pts.appendChild(el('i', '', '.'));
        tag.appendChild(pts);
      }
      row.classList.add('iq2-fila-esc');
      tag.title = textoEscribiendoLista(lista, !persona) + '…';
      if (span) span.classList.add('iq2-con-esc');
    });
  }

  /* ---------- Borradores por chat ---------- */
  function guardarBorrador(clave) {
    if (!clave) return;
    var v = qs('#icqReal') ? qs('#icqReal').value : '';
    if (S.editando) return;
    if (v && v.trim()) S.borradores[clave] = v; else delete S.borradores[clave];
    lsSet('icqgram.v2.borradores', S.borradores);
  }
  function restaurarBorrador(clave) {
    var r = qs('#icqReal'); if (!r || !clave) return;
    if (!r.value && S.borradores[clave]) { r.value = S.borradores[clave]; ajustarAlto(); }
  }

  /* ---------- Menciones con @ ---------- */
  var mencEl = null, mencIdx = 0, mencLista = [];
  function candidatosMencion() {
    var a = activo(); if (!a) return [];
    if (a.tipo === 'sala' && a.clave === 'sala-deep') return ['neo', 'trinity', 'morfeo', 'oraculo'];
    if (a.tipo === 'sala') return ['jobs', 'wozniak', 'disney', 'lucas', 'musk', 'huang', 'murati', 'lasseter'];
    return a.persona ? [a.persona] : [];
  }
  function cerrarMenciones() { if (mencEl) { mencEl.hidden = true; } mencLista = []; }
  function revisarMencion() {
    var r = qs('#icqReal'), a = activo(); if (!r || !a) return cerrarMenciones();
    var pos = r.selectionStart == null ? r.value.length : r.selectionStart;
    var antes = r.value.slice(0, pos);
    var m = /(^|\s)@([\p{L}]*)$/u.exec(antes);
    if (!m) return cerrarMenciones();
    var q = m[2].toLowerCase();
    mencLista = candidatosMencion().filter(function (p) { return !q || p.indexOf(q) === 0 || PERSONAS[p].toLowerCase().indexOf(q) >= 0; });
    if (!mencLista.length) return cerrarMenciones();
    if (!mencEl) { mencEl = el('div', 'iq2-menc'); mencEl.id = 'iq2Menc'; qs('#icqc').appendChild(mencEl); }
    mencEl.innerHTML = ''; mencIdx = 0;
    mencLista.forEach(function (p, i) {
      var b = el('button', 'iq2-menc-op' + (i === 0 ? ' on' : ''), '@' + PERSONAS[p]); b.type = 'button';
      b.addEventListener('mousedown', function (e) { e.preventDefault(); elegirMencion(i); });
      mencEl.appendChild(b);
    });
    mencEl.hidden = false;
  }
  function elegirMencion(i) {
    var r = qs('#icqReal'), p = mencLista[i]; if (!p) return;
    var pos = r.selectionStart == null ? r.value.length : r.selectionStart;
    var antes = r.value.slice(0, pos).replace(/@([\p{L}]*)$/u, '@' + PERSONAS[p].split(' ').pop() + ' ');
    r.value = antes + r.value.slice(pos);
    r.selectionStart = r.selectionEnd = antes.length;
    cerrarMenciones(); guardarBorrador(S.clave);
  }

  /* ---------- Notas de voz ---------- */
  var vozBtn = null, grab = null, trozos = [], vozIni = 0, vozTimer = null, vozDestino = null;
  function mismoChat(a) {
    var b = activo();
    if (!a || !b || a.clave !== b.clave || a.tipo !== b.tipo) return false;
    var p = P(), sesion = null; try { sesion = p && p.sesion ? p.sesion() : null; } catch (e) {}
    return a.sesion === undefined || a.sesion === sesion;
  }
  function montarVoz() {
    var barra = qs('#icqTgBarra') || qs('#icqc'); if (!barra) return;
    if (vozBtn) { if (vozBtn.parentNode !== barra) barra.appendChild(vozBtn); marcarHerramientas(); return; }
    vozBtn = el('button', 'btn icqtg-btn iq2-voz'); vozBtn.type = 'button'; vozBtn.id = 'iq2Voz'; vozBtn.hidden = true;
    vozBtn.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="5.5" y="1.5" width="5" height="8" rx="2.5" fill="#404040"/><path d="M3.5 7.5a4.5 4.5 0 0 0 9 0M8 12v2.5M5.5 14.5h5" fill="none" stroke="#404040" stroke-width="1.2"/></svg>';
    vozBtn.addEventListener('click', function () { if (grab) pararVoz(true); else empezarVoz(); });
    barra.appendChild(vozBtn);
    marcarHerramientas();
  }
  function marcarHerramientas() {
    var w = qs('#icqc'), b = qs('#icqTgBarra');
    if (w) w.classList.toggle('iq2-herramientas', !!(b && vozBtn && vozBtn.parentNode === b));
  }
  function empezarVoz() {
    var inicio = activo(); if (!inicio) return;
    var p0 = P();
    try { if (p0 && p0.sesion) inicio.sesion = p0.sesion(); } catch (e) {}
    inicio.salaDeep = salaDeep();
    try { inicio.destinoSala = p0 && p0.salaDestino ? p0.salaDestino() : 'ambos'; } catch (e) { inicio.destinoSala = 'ambos'; }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !window.MediaRecorder) { estado(L('Este navegador no permite grabar notas de voz', 'This browser cannot record voice notes')); return; }
    navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
      if (!mismoChat(inicio)) { stream.getTracks().forEach(function (t) { t.stop(); }); estado(L('Has cambiado de conversación: la grabación se ha cancelado', 'You changed conversations: recording was cancelled')); return; }
      vozDestino = inicio;
      trozos = [];
      var tipo = MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : '';
      grab = tipo ? new MediaRecorder(stream, { mimeType: tipo }) : new MediaRecorder(stream);
      grab.ondataavailable = function (e) { if (e.data && e.data.size) trozos.push(e.data); };
      grab.onstop = function () { stream.getTracks().forEach(function (t) { t.stop(); }); };
      grab.start(); vozIni = Date.now();
      vozBtn.classList.add('grabando');
      vozTimer = setInterval(function () { var s = Math.round((Date.now() - vozIni) / 1000); estado('● ' + L('Grabando nota de voz ', 'Recording voice note ') + Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0') + ' · ' + L('pulsa el micrófono para enviarla', 'press the microphone to send it')); }, 500);
    }).catch(function () { estado(L('No se pudo usar el micrófono', 'Could not use the microphone')); });
  }
  function pararVoz(enviar) {
    var g = grab; if (!g) return;
    var destinoVoz = vozDestino;
    clearInterval(vozTimer); vozBtn.classList.remove('grabando');
    var dur = Math.round((Date.now() - vozIni) / 1000);
    var fin = new Promise(function (res) { g.addEventListener('stop', res, { once: true }); });
    try { g.stop(); } catch (e) {}
    grab = null;
    fin.then(function () {
      if (!enviar) return;
      if (dur < 1 || !trozos.length) { estado(L('Nota de voz demasiado corta', 'Voice note too short')); return; }
      var tipo = (trozos[0] && trozos[0].type) || 'audio/webm';
      var blob = new Blob(trozos, { type: tipo });
      var ext = /ogg/.test(tipo) ? 'ogg' : /mp4/.test(tipo) ? 'm4a' : 'webm';
      var f = new File([blob], L('nota-de-voz-', 'voice-note-') + dur + 's.' + ext, { type: tipo.split(';')[0] });
      enviarVoz(f, destinoVoz);
    });
  }
  function enviarVoz(f, original) {
    var a = original || activo(); if (!a) return;
    var T = window.IcqgramTG; if (!T) return;
    estado(L('Enviando nota de voz…', 'Sending voice note…'));
    T.subir('/api/chat/icqgram-archivo', f, { 'Content-Type': f.type || 'audio/webm', 'X-ICQGram-Nombre': encodeURIComponent(f.name), 'X-ICQGram-Sticker': '0', 'Authorization': cab().Authorization || '' }, function () {})
      .then(function (r) {
        if (r.status === 401) throw new Error(L('Entra con tu cuenta de admira.live para enviar notas de voz', 'Sign in to admira.live to send voice notes'));
        if (!r.d || !r.d.ok) throw new Error((r.d && r.d.error) || L('no se pudo subir la nota de voz', 'could not upload the voice note'));
        var adj = r.d.adjunto, id = nuevoId(), url, cuerpo;
        if (a.tipo === 'sala') {
          url = '/api/chat/sala-comun'; cuerpo = { texto: '', destino: a.destinoSala || (P().salaDestino ? P().salaDestino() : 'ambos'), msg_id: id, canal: 'win95', adjunto: adj.id };
          if (a.salaDeep !== undefined ? a.salaDeep : salaDeep()) cuerpo.sala = 'deepagents';
          if (url && !mismoChat(a) && P() && P().privado && P().privado()) throw new Error(L('Has cambiado de conversación: la nota de voz no se ha enviado', 'You changed conversations: the voice note was not sent'));
        } else {
          if (!a.persona) throw new Error(L('Falta el destinatario de la conversación privada', 'The private conversation has no recipient'));
          url = '/api/chat/enviar'; cuerpo = { persona: a.persona, texto: '', msg_id: id, canal: 'win95', adjunto: adj.id, privado: true };
        }
        return fetch(url, { method: 'POST', cache: 'no-store', credentials: 'same-origin', headers: cab({ 'content-type': 'application/json' }), body: JSON.stringify(cuerpo) })
          .then(function (rr) { return rr.json().catch(function () { return {}; }).then(function (d) { return { status: rr.status, d: d, adj: adj, id: id }; }); });
      }).then(function (r) {
        if (r.status < 200 || r.status >= 300 || r.d.ok === false) throw new Error((r.d && r.d.error) || L('no se pudo enviar la nota de voz', 'could not send the voice note'));
        if (a && !mismoChat(a)) return;
        var h = qs('#icqHist');
        if (h && !qs('[data-mid="' + r.id + '"]', h)) {
          var pVoz = P();
          try { if (pVoz && pVoz.privado && pVoz.privado() && pVoz.recargarPrivado) setTimeout(function () { pVoz.recargarPrivado(pVoz.sesion()); }, 100); } catch (e) {}
          var d = el('div', 'im'); d.setAttribute('data-mid', r.id);
          d.appendChild(el('b', 'who me', 'Carlos:')); d.appendChild(document.createTextNode(' '));
          var n = new Date(); d.appendChild(el('span', 'ts', '(' + String(n.getHours()).padStart(2, '0') + ':' + String(n.getMinutes()).padStart(2, '0') + ')'));
          d.appendChild(el('div', 'tx', ''));
          if (T.pintarAdjunto) T.pintarAdjunto(d, Object.assign({}, r.adj, { url: '/api/chat/icqgram-archivo?id=' + r.adj.id }));
          h.appendChild(d); h.scrollTop = h.scrollHeight;
        }
        estado(L('Nota de voz enviada', 'Voice note sent'));
      }).catch(function (e) { estado(e && e.message ? e.message : L('No se pudo enviar la nota de voz', 'Could not send the voice note')); });
  }

  /* ---------- Cuadro de texto: multilínea, Intro / Mayús+Intro ---------- */
  function ajustarAlto() {
    var r = qs('#icqReal'); if (!r || r.tagName !== 'TEXTAREA') return;
    r.style.height = '21px';
    var h = Math.min(64, Math.max(21, r.scrollHeight));
    r.style.height = h + 'px';
    qs('#icqc').style.setProperty('--iq2-extra', (h - 21) + 'px');
  }
  function convertirTextarea() {
    var r = qs('#icqReal'); if (!r || r.tagName === 'TEXTAREA') return;
    var t = document.createElement('textarea');
    t.id = 'icqReal'; t.rows = 1; t.maxLength = 3000; t.className = r.className; t.placeholder = r.placeholder;
    t.setAttribute('style', r.getAttribute('style') || '');
    t.value = r.value;
    r.parentNode.replaceChild(t, r);
    t.addEventListener('input', function () { ajustarAlto(); revisarMencion(); guardarBorrador(S.clave); });
    t.addEventListener('keydown', function (e) {
      if (mencEl && !mencEl.hidden && mencLista.length) {
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); e.stopImmediatePropagation(); mencIdx = (mencIdx + (e.key === 'ArrowDown' ? 1 : -1) + mencLista.length) % mencLista.length; qsa('.iq2-menc-op', mencEl).forEach(function (b, i) { b.classList.toggle('on', i === mencIdx); }); return; }
        if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); e.stopImmediatePropagation(); elegirMencion(mencIdx); return; }
        if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); cerrarMenciones(); return; }
      }
      if (e.key === 'Escape') {
        if (S.editando) { e.preventDefault(); cancelarEdicion(); return; }
        if (S.respuesta) { e.preventDefault(); cancelarRespuesta(); return; }
        if (menu) { cerrarMenu(); return; }
      }
      if (e.key === 'Enter' && e.shiftKey) { // salto de línea (como Telegram)
        e.preventDefault(); e.stopImmediatePropagation();
        var s0 = t.selectionStart == null ? t.value.length : t.selectionStart, s1 = t.selectionEnd == null ? s0 : t.selectionEnd;
        t.value = t.value.slice(0, s0) + String.fromCharCode(10) + t.value.slice(s1); t.selectionStart = t.selectionEnd = s0 + 1;
        ajustarAlto(); revisarMencion(); guardarBorrador(S.clave); return;
      }
      if (e.key === 'Enter' && S.editando) { e.preventDefault(); e.stopImmediatePropagation(); guardarEdicion(); return; }
      if (e.key === 'ArrowUp' && !t.value && !S.editando) {
        var a = activo(); if (!a) return;
        var mios = qsa('#icqHist .im[data-mid]').filter(function (d) { return esMio(d, d.getAttribute('data-mid')) && !d.classList.contains('iq2-borrado'); });
        if (mios.length) { e.preventDefault(); editar(mios[mios.length - 1]); }
      }
    }, true);
    // Tras enviar, limpiar borrador y cita
    t.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.shiftKey) setTimeout(function () { if (!t.value) { guardarBorrador(S.clave); ajustarAlto(); } }, 50); });
  }

  /* ---------- Cambio de chat ---------- */
  function textosIdioma() {
    var r = qs('#icqReal'); if (r && r.tagName === 'TEXTAREA') r.placeholder = L('Escribe aquí y pulsa Enviar', 'Type here and press Send');
    if (buscarCaja) {
      var bs = buscarCaja.querySelectorAll('button');
      if (bs[0]) bs[0].title = L('Anterior', 'Previous');
      if (bs[1]) bs[1].title = L('Siguiente', 'Next');
      if (bs[2]) bs[2].title = L('Cerrar búsqueda', 'Close search');
      qs('#iq2BuscarInp').placeholder = L('Buscar en este chat', 'Search in this chat');
    }
  }
  function vigilar() {
    montarTop(); montarCita(); convertirTextarea(); montarVoz();
    var a = activo();
    var clave = a ? a.clave + (a.pestana ? ':' + a.persona : '') : null;
    var win = qs('#icqc');
    if (win) win.classList.toggle('iq2-activo', !!a);
    if (vozBtn && !a) vozBtn.hidden = true;
    // Con la barra de adjuntos, la ventana inicial crece para dejar sitio a la conversación.
    if (win && a && !win.__iq2Ampliada) {
      win.__iq2Ampliada = true;
      if (!win.classList.contains('max') && win.style.width === '330px' && win.style.height === '284px') {
        var desk = win.offsetParent || win.parentElement;
        var dw = desk.clientWidth || 800, dh = desk.clientHeight || 560;
        var nw = Math.min(460, dw - 16), nh = Math.min(420, dh - 40);
        win.style.width = nw + 'px'; win.style.height = nh + 'px';
        win.style.left = Math.max(4, Math.min(parseInt(win.style.left, 10) || 4, dw - nw - 4)) + 'px';
        win.style.top = Math.max(4, Math.min(parseInt(win.style.top, 10) || 4, dh - nh - 34)) + 'px';
      }
    }
    if (clave !== S.claveVista) {
      if (S.claveVista && S.clave) guardarBorrador(S.clave);
      S.claveVista = clave; S.clave = a ? a.clave : null;
      S.respuesta = null; S.editando = null; cerrarMenu(); cerrarReenvio(); cerrarMenciones(); quitarSalto();
      if (buscarCaja && !buscarCaja.hidden) alternarBusqueda(false);
      if (a) {
        S.abiertoEn = Date.now();
        var r = qs('#icqReal'); if (r) r.value = '';
        restaurarBorrador(a.clave);
        cargarMeta(a.clave, true);
        if (a.clave !== salaBase() || a.pestana) cargarMeta(salaBase());
        setTimeout(function () { decorar(); marcarLeido(); }, 800);
      }
      pintarCita();
    }
    textosIdioma();
    if (vozBtn) vozBtn.title = grab ? L('Detener y enviar la nota de voz', 'Stop and send the voice note') : L('Grabar nota de voz', 'Record voice note');
    var bsIdioma = qs('#iq2BuscarBtn'); if (bsIdioma) bsIdioma.title = L('Buscar en este chat', 'Search in this chat');
    if (abajoBtn) abajoBtn.title = L('Ir al último mensaje', 'Go to latest message');
    if (a) {
      cargarMeta(a.clave);
      if (vozBtn) { vozBtn.hidden = false; vozBtn.title = grab ? L('Detener y enviar la nota de voz', 'Stop and send the voice note') : L('Grabar nota de voz', 'Record voice note'); }
      decorar();
      var bs = qs('#iq2BuscarBtn'); if (bs) bs.title = L('Buscar en este chat', 'Search in this chat');
      if (abajoBtn) abajoBtn.title = L('Ir al último mensaje', 'Go to latest message');
    }
    pintarBadges();
  }

  function arrancar() {
    var hist = qs('#icqHist'); if (!hist) return;
    convertirTextarea();
    new MutationObserver(function () { if (!decorando) setTimeout(decorar, 10); }).observe(hist, { childList: true, subtree: false });
    hist.addEventListener('contextmenu', function (e) {
      var d = e.target && e.target.closest ? e.target.closest('.im[data-mid]') : null;
      if (!d || !activo()) return;
      e.preventDefault(); abrirMenu(d, e.clientX, e.clientY);
    });
    document.addEventListener('click', function (e) { if (menu && !menu.contains(e.target)) cerrarMenu(); }, true);
    var send = qs('#icqSend');
    if (send) send.addEventListener('click', function (e) {
      if (S.editando) { e.preventDefault(); e.stopImmediatePropagation(); guardarEdicion(); return; }
      setTimeout(function () { guardarBorrador(S.clave); ajustarAlto(); marcarLeido(); }, 80);
    }, true);
    window.addEventListener('admira:languagechange', function () { var b = qs('#iq2Escribiendo'); if (b) { b.removeAttribute('data-firma'); b.removeAttribute('title'); } setTimeout(pintarEscribiendo, 60); setTimeout(function () { qsa('#icqHist .icqtg-fecha').forEach(function (n) { n.remove(); }); decorar(); pintarCita(); pintarFijado(); textosIdioma(); if (buscarCaja) qs('#iq2BuscarInp').placeholder = L('Buscar en este chat', 'Search in this chat'); }, 60); });
    window.addEventListener('beforeunload', function () { guardarBorrador(S.clave); });
    setInterval(vigilar, 500);
    setInterval(function () {
      var a = activo(); if (!a || document.hidden) return;
      cargarMeta(a.clave, true);
      if (a.pestana) cargarMeta(salaBase(), true);
      pintarEscribiendo();
    }, 2500);
    setInterval(pintarEscribiendo, 1000);
    setInterval(cargarResumen, 30000);
    setInterval(function () { var l = qs('#icq'); if (!document.hidden && l && l.style.display !== 'none' && l.offsetParent !== null) cargarResumen(); }, 3000);
    setTimeout(cargarResumen, 2500);
    vigilar();
  }
  window.IcqgramTGv2 = { estado: S, activo: activo, decorar: decorar };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', arrancar); else arrancar();
})();
