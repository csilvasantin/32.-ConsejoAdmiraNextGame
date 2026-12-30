/* Doble clic sobre una idea → «¿Implementamos la idea #N «título» de <consejero>?» (Carlos, 30-dic-2026 11:59).
 * Sí (solo superusuario) reutiliza «Desarrollar la idea»: POST /api/consejo/ideas-consejeros { op:'desarrollar', pieza, confirmar:true }.
 * Si la idea ya tiene encargo, el servidor responde duplicado y aquí se enseña su estado, sin crear otro.
 * No cierra y no hace nada. */
(function (root) {
  'use strict';
  if (root.IdeaImplementar) return;
  var doc = root.document;
  var API = '/api/consejo/ideas-consejeros';
  var abierto = null;

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  function estilos() {
    if (doc.getElementById('idea-implementar-css')) return;
    var st = doc.createElement('style');
    st.id = 'idea-implementar-css';
    st.textContent = '.ii-fondo{position:fixed;inset:0;z-index:2147483000;background:rgba(0,0,0,.25);display:flex;align-items:center;justify-content:center}'
      + '.ii-win{background:#c0c0c0;border:2px solid;border-color:#fff #404040 #404040 #fff;box-shadow:1px 1px 0 #000;padding:3px;min-width:320px;max-width:min(520px,92vw);font:12px "MS Sans Serif",Tahoma,sans-serif;color:#000}'
      + '.ii-tit{background:linear-gradient(90deg,#000080,#1084d0);color:#fff;font-weight:700;padding:3px 6px;display:flex;justify-content:space-between;align-items:center}'
      + '.ii-x{background:#c0c0c0;color:#000;border:1px solid;border-color:#fff #404040 #404040 #fff;font:700 10px Tahoma,sans-serif;width:16px;height:14px;line-height:10px;padding:0;cursor:pointer}'
      + '.ii-cuerpo{display:flex;gap:12px;padding:16px 14px 8px;align-items:flex-start}'
      + '.ii-ico{width:32px;height:32px;flex:0 0 32px;border-radius:50%;background:#000080;color:#fff;font:700 22px/32px "Times New Roman",serif;text-align:center}'
      + '.ii-txt{margin:0;line-height:1.45}'
      + '.ii-msg{margin:6px 0 0;line-height:1.4}'
      + '.ii-botones{display:flex;justify-content:center;gap:10px;padding:8px 10px 12px}'
      + '.ii-botones button{min-width:76px;padding:4px 12px;background:#c0c0c0;color:#000;border:2px solid;border-color:#fff #404040 #404040 #fff;font:12px "MS Sans Serif",Tahoma,sans-serif;cursor:pointer}'
      + '.ii-botones button:focus{outline:1px dotted #000;outline-offset:-4px}'
      + '.ii-botones button:active{border-color:#404040 #fff #fff #404040}'
      + '.ii-botones button[disabled]{color:#808080;cursor:default}';
    doc.head.appendChild(st);
  }

  function buscar(datos, pieza) {
    var lista = (datos && datos.consejeros) || [];
    for (var i = 0; i < lista.length; i++) if (lista[i].idea && Number(lista[i].idea.pieza) === Number(pieza)) return lista[i];
    return null;
  }

  function cerrar() {
    if (!abierto) return;
    var a = abierto; abierto = null;
    if (a.fondo.parentNode) a.fondo.parentNode.removeChild(a.fondo);
    doc.removeEventListener('keydown', a.tecla, true);
    if (a.foco && a.foco.focus) try { a.foco.focus(); } catch (e) {}
    if (a.opts && typeof a.opts.alCerrar === 'function') try { a.opts.alCerrar(); } catch (e) {}
  }

  function preguntar(idea, opts) {
    opts = opts || {};
    if (!idea || !Number(idea.pieza)) return null;
    if (abierto) cerrar();
    estilos();
    if (typeof opts.alAbrir === 'function') try { opts.alAbrir(); } catch (e) {}
    var fondo = doc.createElement('div');
    fondo.className = 'ii-fondo';
    fondo.innerHTML = '<div class="ii-win" role="alertdialog" aria-modal="true" aria-labelledby="ii-pregunta">'
      + '<div class="ii-tit"><span>Implementar idea</span><button type="button" class="ii-x" data-ii-no aria-label="Cerrar">✕</button></div>'
      + '<div class="ii-cuerpo"><div class="ii-ico" aria-hidden="true">?</div><div><p class="ii-txt" id="ii-pregunta">¿Implementamos la idea #' + esc(idea.pieza) + ' «' + esc(idea.titulo || '') + '» de ' + esc(idea.consejero || '') + '?</p>'
      + '<p class="ii-msg" data-ii-msg role="status">Se creará el encargo de la funcionalidad y de su demo en Win95 › Inicio › Documentos › Demos.</p></div></div>'
      + '<div class="ii-botones"><button type="button" data-ii-si disabled>Sí</button><button type="button" data-ii-no>No</button></div></div>';
    doc.body.appendChild(fondo);
    var si = fondo.querySelector('[data-ii-si]'), msg = fondo.querySelector('[data-ii-msg]');
    var a = { fondo: fondo, opts: opts, foco: doc.activeElement, datos: null, enviando: false };
    abierto = a;
    a.tecla = function (e) {
      if (!abierto) return;
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); cerrar(); }
      else if (e.key === ' ' || e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.stopPropagation(); }
    };
    doc.addEventListener('keydown', a.tecla, true);
    fondo.addEventListener('mousedown', function (e) { e.stopPropagation(); });
    fondo.addEventListener('click', function (e) {
      e.stopPropagation();
      var b = e.target.closest('button'); if (!b) return;
      if (b.hasAttribute('data-ii-no')) { cerrar(); return; }
      if (b.hasAttribute('data-ii-si')) confirmar(a, idea, si, msg);
    });
    fondo.addEventListener('dblclick', function (e) { e.stopPropagation(); });
    fetch(API, { credentials: 'same-origin', cache: 'no-store', headers: { accept: 'application/json' } })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        if (abierto !== a) return;
        a.datos = d;
        var c = buscar(d, idea.pieza);
        if (!(c && c.desarrollo && c.desarrollo.encargo) && d.desarrollos && d.desarrollos[String(idea.pieza)]) c = { desarrollo: d.desarrollos[String(idea.pieza)] };
        if (c && c.desarrollo && c.desarrollo.encargo) {
          msg.textContent = 'Esta idea ya está en desarrollo: ' + c.desarrollo.estado + ' · encargo ' + c.desarrollo.etiqueta + (c.desarrollo.agente ? ' · ' + c.desarrollo.agente : '') + '. No se crea otro encargo.';
          si.disabled = true;
          fondo.querySelector('[data-ii-no]').textContent = 'Cerrar';
          return;
        }
        if (!d.superusuario) {
          msg.textContent = 'Solo Carlos (superusuario) puede ponerla en marcha.';
          si.disabled = true;
          return;
        }
        si.disabled = false;
        si.focus();
      })
      .catch(function () { if (abierto === a) msg.textContent = 'No se pudo comprobar el estado de la idea.'; });
    setTimeout(function () { var n = fondo.querySelector('.ii-botones [data-ii-no]'); if (n && si.disabled) n.focus(); }, 0);
    return a;
  }

  function confirmar(a, idea, si, msg) {
    if (a.enviando || si.disabled) return;
    a.enviando = true; si.disabled = true;
    msg.textContent = 'Creando el encargo…';
    fetch(API, { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ op: 'desarrollar', pieza: Number(idea.pieza), confirmar: true, origen: 'doble-clic' }) })
      .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, d: d }; }); })
      .then(function (x) {
        a.enviando = false;
        if (abierto !== a) return;
        var d = x.d || {};
        if (!x.ok || !d.ok) { msg.textContent = 'No se pudo crear: ' + (d.error || 'error'); return; }
        var e = d.desarrollo || {};
        msg.textContent = (d.duplicado ? 'Esta idea ya tenía encargo: ' : 'Encargo creado: ') + (e.etiqueta || '') + (e.estado ? ' · ' + e.estado : '') + (e.agente ? ' · ' + e.agente : '')
          + '. Incluye la funcionalidad y la demo en Win95 › Inicio › Documentos › Demos.';
        si.hidden = true;
        var no = a.fondo.querySelector('.ii-botones [data-ii-no]'); no.textContent = 'Cerrar'; no.focus();
        try { root.dispatchEvent(new CustomEvent('idea-implementar', { detail: { pieza: Number(idea.pieza), desarrollo: e, duplicado: !!d.duplicado } })); } catch (y) {}
        try { if (root.IdeasConsejeros && root.IdeasConsejeros.recargar) root.IdeasConsejeros.recargar(); } catch (y) {}
      })
      .catch(function () { a.enviando = false; if (abierto === a) msg.textContent = 'Sin conexión.'; });
  }

  root.IdeaImplementar = { preguntar: preguntar, cerrar: cerrar, abierto: function () { return !!abierto; } };
})(typeof window !== 'undefined' ? window : globalThis);
