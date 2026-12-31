/* Editar una idea antes de ejecutarla (Carlos, 31-dic-2026 11:31). Solo superusuario. */
(function () {
  'use strict';
  var API = '/api/consejo/ideas-consejeros';
  var fondo = null, opciones = null, datos = null, guardando = false, secuencia = 0;
  var ETIQUETAS = {
    titulo: 'Título', lema: 'Lema', adaptacion: 'Adaptación', resumen: 'Resumen', plan: 'Plan',
    'primerEncargo.agente': 'DeepAgent', 'primerEncargo.equipo': 'Máquina', 'primerEncargo.entrega': 'Entrega',
    'primerEncargo.pata': 'Pata', 'primerEncargo.desde': 'Inicio', 'primerEncargo.hasta': 'Entrega del encargo',
    'primerEncargo.texto': 'Instrucciones del encargo', 'primerEncargo.hechoCuando': 'Hecho cuando'
  };

  function el(tag, attrs, hijos) {
    var e = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      var v = attrs[k];
      if (v == null || v === false) return;
      if (k === 'text') e.textContent = String(v);
      else if (k === 'class') e.className = v;
      else e.setAttribute(k, v === true ? '' : String(v));
    });
    (hijos || []).forEach(function (h) { if (h != null) e.appendChild(typeof h === 'string' ? document.createTextNode(h) : h); });
    return e;
  }
  function boton(texto, fn, attrs) {
    var a = Object.assign({ type: 'button', text: texto }, attrs || {});
    var b = el('button', a);
    b.addEventListener('click', fn);
    return b;
  }
  function fecha(t) {
    if (!t) return '';
    try {
      return new Date(t).toLocaleString('es-ES', { timeZone: 'Europe/Madrid', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) + ' (Madrid)';
    } catch (_) { return t; }
  }
  function campo(nombre, etiqueta, valor, max, tipo, lista) {
    var input;
    if (tipo === 'select') {
      input = el('select');
      lista.forEach(function (o) {
        var op = el('option', { value: o[0], text: o[1] });
        input.appendChild(op);
      });
      if (valor && !lista.some(function (o) { return o[0] === valor; })) input.appendChild(el('option', { value: valor, text: valor }));
    } else if (tipo === 'area' || typeof tipo === 'number') {
      input = el('textarea', { rows: typeof tipo === 'number' ? tipo : 3 });
    } else input = el('input', { type: 'text' });
    input.setAttribute('data-ed', nombre);
    if (max && tipo !== 'select') input.setAttribute('maxlength', String(Math.max(max, String(valor || '').length)));
    input.value = valor || '';
    var l = el('label', { class: 'ed-campo ed-' + nombre.replace(/\W/g, '-') }, [el('span', { text: etiqueta }), input]);
    return l;
  }

  function estilos() {
    if (document.getElementById('editar-idea-css')) return;
    var st = el('style', { id: 'editar-idea-css' });
    st.textContent = ''
      + '.ed-fondo{position:fixed;inset:0;z-index:2147483200;background:rgba(0,0,0,.5);display:flex;align-items:center;justify-content:center;padding:8px;box-sizing:border-box}'
      + '.ed-win{width:min(1180px,100%);max-height:100%;display:flex;flex-direction:column;background:#c0c0c0;color:#000;border:2px solid;border-color:#fff #404040 #404040 #fff;box-shadow:2px 2px 0 #000;padding:3px;font:13px/1.35 Tahoma,"MS Sans Serif",Arial,sans-serif;box-sizing:border-box}'
      + '.ed-win *{box-sizing:border-box}'
      + '.ed-tit{display:flex;justify-content:space-between;align-items:center;background:linear-gradient(90deg,#000080,#1084d0);color:#fff;font-weight:700;padding:3px 5px;flex:none}'
      + '.ed-win button{font:12px Tahoma,Arial,sans-serif;background:#c0c0c0;color:#000;border:2px solid;border-color:#fff #404040 #404040 #fff;padding:3px 12px;cursor:pointer}'
      + '.ed-win button:active{border-color:#404040 #fff #fff #404040}.ed-win button:disabled{color:#777;cursor:default}'
      + '.ed-win .ed-x{width:21px;height:20px;padding:0;font-weight:700;line-height:14px}'
      + '.ed-cuerpo{padding:8px;overflow:auto;min-height:0;flex:1 1 auto}'
      + '.ed-nota{margin:0 0 7px;line-height:1.4}.ed-aviso{background:#ffffe1;border:1px solid #808080;padding:5px 7px}'
      + '.ed-columnas{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:8px}'
      + '.ed-win fieldset{border:2px groove #fff;border-color:#808080 #fff #fff #808080;margin:0;padding:6px 8px 8px;min-width:0}'
      + '.ed-win legend{font-weight:700;padding:0 4px}'
      + '.ed-campo{display:flex;flex-direction:column;gap:2px;margin:0 0 6px;min-width:0}'
      + '.ed-win input,.ed-win textarea,.ed-win select{width:100%;background:#fff;color:#000;border:2px solid;border-color:#808080 #fff #fff #808080;padding:3px 5px;font:13px/1.35 Tahoma,Arial,sans-serif;resize:vertical}'
      + '.ed-win :focus{outline:1px dotted #000080;outline-offset:1px}'
      + '.ed-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 7px}'
      + '.ed-plan{margin-top:8px}.ed-paso{background:#d4d4d4;border:1px solid #a0a0a0;padding:6px;margin:0 0 6px}'
      + '.ed-paso-top{display:flex;align-items:center;gap:4px;margin-bottom:4px}.ed-paso-top b{margin-right:auto}'
      + '.ed-paso-grid{display:grid;grid-template-columns:minmax(0,1.5fr) minmax(0,1fr) minmax(0,1fr);gap:0 7px}'
      + '.ed-paso-abajo{display:grid;grid-template-columns:minmax(0,.6fr) minmax(0,.6fr) minmax(0,2fr);gap:0 7px}'
      + '.ed-paso .ed-campo{margin-bottom:4px}'
      + '.ed-pie{display:flex;justify-content:flex-end;align-items:center;gap:7px;padding:8px;flex:none;border-top:1px solid #808080;flex-wrap:wrap}'
      + '.ed-msg{margin-right:auto;flex:1 1 250px}.ed-msg.error{color:#a00000;font-weight:700}'
      + '.ed-confirmar{display:flex;gap:7px;align-items:center;flex-wrap:wrap}'
      + '.ed-win details{margin-top:8px}.ed-win summary{cursor:pointer;font-weight:700}'
      + '.ed-original{background:#fff;padding:8px;margin-top:4px;white-space:pre-wrap;border:1px solid #808080}'
      + '.ed-win [hidden]{display:none!important}'
      + '.ed-marca{display:inline-block;margin-left:6px;padding:0 5px;border:1px solid #82b88a;background:#102818;color:#a5f0ae;font:11px/1.5 Tahoma,Arial,sans-serif;vertical-align:middle;white-space:nowrap}'
      + '#edPlanGuardado{margin-top:10px;font-size:13px;color:#f3e3b8}#edPlanGuardado summary{cursor:pointer}#edPlanGuardado li{margin:5px 0}'
      + '@media(max-width:760px){.ed-columnas,.ed-paso-grid,.ed-paso-abajo{grid-template-columns:1fr}}';
    document.head.appendChild(st);
  }

  function textoVersion(c) {
    var pe = c.primerEncargo || {};
    var lineas = [
      'Título: ' + (c.titulo || ''), 'Lema: ' + (c.lema || ''),
      'Adaptación: ' + (c.adaptacion || ''), 'Resumen: ' + (c.resumen || ''), '',
      'Plan:',
    ];
    (c.plan || []).forEach(function (p, i) {
      lineas.push((i + 1) + '. ' + [p.accion, p.pata, p.responsable, (p.desde || p.hasta) ? (p.desde || '—') + ' → ' + (p.hasta || '—') : '', p.hechoCuando ? 'Hecho cuando: ' + p.hechoCuando : ''].filter(Boolean).join(' · '));
    });
    lineas.push('', 'Primer encargo: ' + [pe.agente, pe.equipo || 'máquina predeterminada', pe.entrega === 'desktop' ? 'aplicación de escritorio' : 'CLI', pe.pata, (pe.desde || '—') + ' → ' + (pe.hasta || '—')].filter(Boolean).join(' · '),
      pe.texto || '', 'Hecho cuando: ' + (pe.hechoCuando || ''));
    return lineas.join('\n');
  }

  function q(sel) { return fondo && fondo.querySelector(sel); }
  function mensaje(t, error) {
    var m = q('.ed-msg');
    if (m) { m.textContent = t || ''; m.className = 'ed-msg' + (error ? ' error' : ''); }
  }

  function nuevoPaso(p) {
    p = p || {};
    var paso = el('div', { class: 'ed-paso' });
    var num = el('b');
    paso.appendChild(el('div', { class: 'ed-paso-top' }, [
      num,
      boton('↑', function () { var prev = paso.previousElementSibling; if (prev) { paso.parentNode.insertBefore(paso, prev); renumerar(); } }, { 'aria-label': 'Subir paso', title: 'Subir paso' }),
      boton('↓', function () { var next = paso.nextElementSibling; if (next) { paso.parentNode.insertBefore(next, paso); renumerar(); } }, { 'aria-label': 'Bajar paso', title: 'Bajar paso' }),
      boton('Quitar', function () { paso.remove(); renumerar(); })
    ]));
    paso.appendChild(el('div', { class: 'ed-paso-grid' }, [
      campo('paso.accion', 'Acción', p.accion, 800, 2),
      campo('paso.pata', 'Pata', p.pata, 150, 2),
      campo('paso.responsable', 'Responsable', p.responsable, 150, 2)
    ]));
    paso.appendChild(el('div', { class: 'ed-paso-abajo' }, [
      campo('paso.desde', 'Inicio', p.desde, 30),
      campo('paso.hasta', 'Entrega', p.hasta, 30),
      campo('paso.hechoCuando', 'Hecho cuando', p.hechoCuando, 800, 2)
    ]));
    return paso;
  }
  function renumerar() {
    if (!fondo) return;
    var pasos = fondo.querySelectorAll('.ed-paso');
    Array.prototype.forEach.call(pasos, function (p, i) { p.querySelector('b').textContent = 'Paso ' + (i + 1); });
    var add = q('[data-ed-anadir]');
    if (add) add.disabled = pasos.length >= 30;
  }

  function recoger() {
    var out = { plan: [], primerEncargo: {} };
    Array.prototype.forEach.call(fondo.querySelectorAll('[data-ed]'), function (input) {
      var k = input.getAttribute('data-ed');
      if (k.indexOf('paso.') === 0) return;
      if (k.indexOf('primerEncargo.') === 0) out.primerEncargo[k.slice(14)] = input.value.trim().replace(/\s+/g, ' ');
      else out[k] = input.value.trim().replace(/\s+/g, ' ');
    });
    Array.prototype.forEach.call(fondo.querySelectorAll('.ed-paso'), function (p) {
      var paso = {};
      Array.prototype.forEach.call(p.querySelectorAll('[data-ed]'), function (i) {
        paso[i.getAttribute('data-ed').slice(5)] = i.value.trim().replace(/\s+/g, ' ');
      });
      out.plan.push(paso);
    });
    return out;
  }

  function hayCambios() {
    if (!datos || !q('[data-ed]')) return false;
    return JSON.stringify(normalizar(recoger())) !== JSON.stringify(normalizar(datos.contenido));
  }
  function normalizar(c) {
    var pe = {};
    ['agente','equipo','entrega','pata','desde','hasta','texto','hechoCuando'].forEach(function (k) { pe[k] = (c.primerEncargo || {})[k] || ''; });
    return {
      titulo: c.titulo || '', lema: c.lema || '', adaptacion: c.adaptacion || '', resumen: c.resumen || '',
      plan: (c.plan || []).map(function (p) { return { accion: p.accion || '', pata: p.pata || '', responsable: p.responsable || '', desde: p.desde || '', hasta: p.hasta || '', hechoCuando: p.hechoCuando || '' }; }),
      primerEncargo: pe
    };
  }

  function acciones() {
    var f = q('.ed-acciones');
    if (f) { f.textContent = ''; }
    return f;
  }
  function normales() {
    var f = acciones(); if (!f) return;
    var g = boton('Guardar', pedirGuardar, { 'data-ed-guardar': true });
    g.disabled = !datos;
    f.appendChild(g);
    f.appendChild(boton('Cancelar', cancelar, { 'data-ed-cancelar': true }));
  }

  function pedirGuardar() {
    if (!datos || guardando) return;
    var c = recoger();
    if (!c.titulo) return mensaje('Escribe un título.', true);
    if (!c.adaptacion) return mensaje('Escribe la adaptación.', true);
    if (c.resumen.length < 20) return mensaje('El resumen debe tener al menos 20 caracteres.', true);
    if (!c.primerEncargo.texto) return mensaje('Escribe las instrucciones del primer encargo.', true);
    for (var i = 0; i < c.plan.length; i++) if (!c.plan[i].accion) return mensaje('Escribe la acción del paso ' + (i + 1) + ' o quita ese paso.', true);
    mensaje('');
    var f = acciones();
    f.appendChild(el('div', { class: 'ed-confirmar', role: 'group', 'aria-label': 'Confirmar guardado' }, [
      el('span', { text: '¿Guardar los cambios de la idea #' + datos.pieza + '?' }),
      boton('Sí, guardar', guardar, { 'data-ed-confirmar': true }),
      boton('Seguir editando', normales)
    ]));
    q('[data-ed-confirmar]').focus();
  }

  function bloquear(b) {
    guardando = b;
    if (!fondo) return;
    Array.prototype.forEach.call(fondo.querySelectorAll('input,textarea,select,button'), function (x) { x.disabled = b; });
    if (!b) renumerar();
  }

  function respuesta(r) {
    return r.json().catch(function () { return {}; }).then(function (d) {
      if (!r.ok || !d.ok) {
        var e = new Error(r.status === 401 ? 'Inicia sesión para editar la idea.' : (d.error || 'No se ha podido completar la operación.'));
        throw e;
      }
      return d;
    });
  }

  function guardar() {
    if (!datos || guardando) return;
    var c = recoger(), mio = secuencia;
    bloquear(true);
    mensaje('Guardando…');
    fetch(API, {
      method: 'POST', credentials: 'same-origin', cache: 'no-store',
      headers: { 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({ op: 'editar', pieza: datos.pieza, revision: datos.revision, confirmar: true, cambios: c })
    }).then(respuesta).then(function (d) {
      if (mio !== secuencia) return;
      guardando = false;
      try {
        if (window.parent !== window) window.parent.postMessage({ tipo: 'idea-editada-cambio', pieza: datos.pieza }, location.origin);
      } catch (_) {}
      try { window.dispatchEvent(new CustomEvent('idea-editada-cambio', { detail: { pieza: datos.pieza } })); } catch (_) {}
      cerrar(d);
    }).catch(function (e) {
      if (mio !== secuencia) return;
      bloquear(false);
      normales();
      mensaje((e && e.message) || 'No se ha podido guardar.', true);
    });
  }

  function cancelar() {
    if (!fondo || guardando) return;
    if (!hayCambios()) { cerrar(null); return; }
    mensaje('');
    var f = acciones(); f.textContent = '';
    f.appendChild(el('div', { class: 'ed-confirmar' }, [
      el('span', { text: '¿Descartar los cambios sin guardar?' }),
      boton('Descartar cambios', function () { cerrar(null); }, { 'data-ed-descartar': true }),
      boton('Seguir editando', normales)
    ]));
  }

  function cerrar(resultado) {
    if (!fondo) return;
    var o = opciones;
    fondo.remove();
    fondo = null; opciones = null; datos = null; guardando = false; secuencia++;
    if (o && o.alCerrar) o.alCerrar(resultado);
  }

  function rellenar(d) {
    datos = d;
    var c = d.contenido, pe = c.primerEncargo || {};
    var cuerpo = q('.ed-cuerpo');
    cuerpo.textContent = '';
    var nota = el('p', { class: 'ed-nota', text: 'Mejora la idea antes de ejecutarla. «Ejecutar» usará la versión que guardes. La versión original y el historial se conservan. El PDF no cambia: conserva la versión original. ' });
    if (d.pdf) nota.appendChild(el('a', { href: d.pdf, target: '_blank', rel: 'noopener', text: 'Ver PDF original', style: 'color:#000080' }));
    cuerpo.appendChild(nota);
    if (d.encargo) cuerpo.appendChild(el('p', { class: 'ed-nota ed-aviso', text: 'Esta idea ya tiene el encargo ' + d.encargo + '. Guardar aquí no modifica ni reenvía ese encargo.' }));
    if (d.descartada) cuerpo.appendChild(el('p', { class: 'ed-nota ed-aviso', text: 'Esta idea está descartada.' }));

    cuerpo.appendChild(el('div', { class: 'ed-columnas' }, [
      el('fieldset', {}, [
        el('legend', { text: 'Idea' }),
        campo('titulo', 'Título', c.titulo, 140),
        campo('lema', 'Lema', c.lema, 160),
        campo('adaptacion', 'Adaptación a AdmiraNeXT', c.adaptacion, 900, 5),
        campo('resumen', 'Resumen que explica el consejero', c.resumen, 1200, 5)
      ]),
      el('fieldset', {}, [
        el('legend', { text: 'Primer encargo' }),
        el('div', { class: 'ed-grid' }, [
          campo('primerEncargo.agente', 'DeepAgent', pe.agente, 30, 'select', [['trinity','Trinity'],['neo','Neo'],['morfeo','Morfeo'],['oraculo','Oráculo']]),
          campo('primerEncargo.equipo', 'Máquina', pe.equipo, 30, 'select', [['','Predeterminada del DeepAgent']].concat((d.maquinas || []).map(function (m) { return [m.id, m.nombre]; }))),
          campo('primerEncargo.entrega', 'Forma de entrega', pe.entrega, 20, 'select', [['cli','CLI'],['desktop','Aplicación de escritorio']]),
          campo('primerEncargo.pata', 'Pata de Admira', pe.pata, 80),
          campo('primerEncargo.desde', 'Fecha de inicio', pe.desde, 30),
          campo('primerEncargo.hasta', 'Fecha de entrega', pe.hasta, 30)
        ]),
        campo('primerEncargo.texto', 'Instrucciones del encargo', pe.texto, 3000, 5),
        campo('primerEncargo.hechoCuando', 'Hecho cuando', pe.hechoCuando, 800, 3)
      ])
    ]));

    var lista = el('div', { class: 'ed-pasos' });
    (c.plan || []).forEach(function (p) { lista.appendChild(nuevoPaso(p)); });
    var plan = el('fieldset', { class: 'ed-plan' }, [el('legend', { text: 'Plan de acción' })]);
    plan.appendChild(el('p', { class: 'ed-nota', text: d.planFuente === 'ninguno'
      ? 'No se han podido leer los pasos del PDF original. Puedes añadir aquí los pasos del plan.'
      : 'Fechas con el formato 7-ene-2027. El plan guardado se incluirá en el encargo.' }));
    plan.appendChild(lista);
    plan.appendChild(boton('＋ Añadir paso', function () {
      if (lista.children.length >= 30) return;
      var p = nuevoPaso({});
      lista.appendChild(p); renumerar();
      p.querySelector('textarea').focus();
    }, { 'data-ed-anadir': true }));
    cuerpo.appendChild(plan);

    if (d.revision > 0) {
      var h = el('ul');
      (d.historial || []).slice().reverse().forEach(function (x) {
        h.appendChild(el('li', { text: 'Edición ' + x.revision + ' · ' + x.quien + ' · ' + fecha(x.cuando) + ' · ' + x.campos.map(function (k) { return ETIQUETAS[k] || k; }).join(', ') }));
      });
      cuerpo.appendChild(el('details', {}, [el('summary', { text: 'Historial de ediciones (' + (d.historial || []).length + ')' }), h]));
      cuerpo.appendChild(el('details', {}, [el('summary', { text: 'Ver versión original' }), el('div', { class: 'ed-original', text: textoVersion(d.original) })]));
    }
    cuerpo.addEventListener('input', function () {
      // Cualquier cambio posterior obliga a pedir una nueva confirmación.
      if (!guardando && q('[data-ed-confirmar]')) normales();
    });
    renumerar();
    normales();
    var t = q('[data-ed="titulo"]'); if (t) t.focus();
  }

  function abrir(pieza, opts) {
    if (fondo) return false;
    estilos();
    opciones = opts || {};
    var mio = ++secuencia;
    fondo = el('div', { class: 'ed-fondo' });
    var win = el('div', { class: 'ed-win', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'ed-titulo', tabindex: '-1' }, [
      el('div', { class: 'ed-tit' }, [
        el('span', { id: 'ed-titulo', text: 'Editar idea #' + Number(pieza) }),
        boton('✕', cancelar, { class: 'ed-x', 'aria-label': 'Cerrar el editor' })
      ]),
      el('div', { class: 'ed-cuerpo' }, [el('p', { text: 'Cargando la idea…' })]),
      el('div', { class: 'ed-pie' }, [
        el('span', { class: 'ed-msg', role: 'status', 'aria-live': 'polite' }),
        el('div', { class: 'ed-acciones', style: 'display:flex;gap:7px' })
      ])
    ]);
    fondo.appendChild(win);
    ['click','dblclick','mousedown','pointerdown','pointerup'].forEach(function (t) {
      fondo.addEventListener(t, function (e) { e.stopPropagation(); });
    });
    document.body.appendChild(fondo);
    normales();
    win.focus();
    fetch(API + '?editar=' + encodeURIComponent(pieza), { credentials: 'same-origin', cache: 'no-store', headers: { accept: 'application/json' } })
      .then(respuesta).then(function (d) { if (mio === secuencia && fondo) rellenar(d); })
      .catch(function (e) {
        if (mio !== secuencia || !fondo) return;
        q('.ed-cuerpo').textContent = '';
        mensaje((e && e.message) || 'No se ha podido cargar la idea.', true);
      });
    return true;
  }

  ['keydown','keyup','keypress'].forEach(function (tipo) {
    window.addEventListener(tipo, function (e) {
      if (!fondo) return;
      e.stopPropagation();
      e.stopImmediatePropagation();
      if (tipo !== 'keydown') return;
      if (e.key === 'Escape') { e.preventDefault(); cancelar(); return; }
      if (e.key === 'Tab') {
        var fs = Array.prototype.filter.call(fondo.querySelectorAll('button,input,textarea,select,a[href],summary'), function (x) {
          return !x.disabled && x.getClientRects().length > 0;
        });
        if (!fs.length) { e.preventDefault(); return; }
        var primero = fs[0], ultimo = fs[fs.length - 1];
        if (e.shiftKey && (document.activeElement === primero || !fondo.contains(document.activeElement) || document.activeElement === q('.ed-win'))) {
          e.preventDefault(); ultimo.focus();
        } else if (!e.shiftKey && (document.activeElement === ultimo || !fondo.contains(document.activeElement))) {
          e.preventDefault(); primero.focus();
        }
      }
    }, true);
  });

  estilos();
  window.AdmiraEditarIdea = {
    abrir: abrir,
    abierto: function () { return !!fondo; },
    marca: function (i) {
      if (!i || !i.edicion) return null;
      return el('span', { class: 'ed-marca', title: 'Editada por ' + (i.edicion.quien || '') + ' · ' + fecha(i.edicion.cuando), text: 'editada' });
    }
  };
})();
