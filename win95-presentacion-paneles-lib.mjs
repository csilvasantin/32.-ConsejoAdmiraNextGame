/**
 * Paneles adaptables de las presentaciones interactivas de Win95 (Carlos, 18-dic-2026 9:57, desde AdmiraNeXT03, pt546u):
 * «vamos con las mejoras que aplicaremos a todas las presentaciones interactivas tenemos que ser capaces de adaptar los
 * paneles (resize, remove y cerrar)».
 *
 * Todas las presentaciones de Inicio → Documentos → Presentaciones (AdmiraNeXT, PortAventuraNeXT, PortAventuraNeXT · Sala
 * del consejo y las que se añadan a win95-presentaciones-lib.mjs) se reproducen en la misma ventana #presw, así que este
 * módulo, montado una sola vez sobre #presw, vale para todas.
 *
 * Paneles: «Guion» (columna del consejero, .pr-side), «Pasos» (escaleta, #prPasos), «Controles» (Anterior · Pausa ·
 * Siguiente · Salir · Inicio de la misión, .pr-barra), «Enlaces» (#prEnlaces, si la presentación los tiene) y «Pie del
 * visor» (URL y tipo de vista, bajo el iframe).
 *   · Redimensionar: separador vertical entre el guion y el visor, horizontal entre la zona superior y la inferior; arrastre
 *     con ratón, lápiz o dedo (Pointer Events), doble clic o Inicio = tamaño por defecto, flechas = ajustar.
 *   · Mover: ⇄ pasa el guion de izquierda a derecha (y al revés); ⇅ pasa la zona inferior arriba (y al revés).
 *   · Quitar / cerrar: − oculta el panel y × lo cierra; en los dos casos se recupera desde la barra «Paneles».
 *   · Recuperar: la barra «Paneles» de la barra de título lista lo oculto o cerrado con un clic para reabrirlo, y
 *     «Restaurar» devuelve todos los paneles y los tamaños por defecto.
 *   · Atajos (con la presentación abierta): Alt+1 guion · Alt+2 zona inferior · Alt+0 restaurar.
 *   · Se guarda en localStorage y se mantiene al cambiar de bloque o de presentación.
 * Sin dependencias ni DOM al importar: lo usan Win95 (windows95/index.html) y los tests.
 */
export const CLAVE = 'admira-win95-pres-paneles-v1';
export const PANELES = Object.freeze({
  side: Object.freeze({ nombre: 'Guion', zona: 'lado' }),
  pasos: Object.freeze({ nombre: 'Pasos', zona: 'abajo' }),
  barra: Object.freeze({ nombre: 'Controles', zona: 'abajo' }),
  enlaces: Object.freeze({ nombre: 'Enlaces', zona: 'abajo' }),
  pie: Object.freeze({ nombre: 'Pie del visor', zona: 'visor' }),
});
export const LADO_MIN = 120;
export const VISOR_MIN = 220;
export const ABAJO_MIN = 22;
export const MAIN_MIN = 120;

export function estadoPorDefecto() {
  return { v: 1, lado: 'izq', abajo: 'inf', anchoLado: null, altoAbajo: null, ocultos: {} };
}

const uno = (x, lista) => lista.indexOf(x) >= 0;
/** Normaliza cualquier valor leído (localStorage, JSON viejo) a un estado válido. */
export function normalizar(e) {
  const d = estadoPorDefecto();
  if (!e || typeof e !== 'object') return d;
  if (uno(e.lado, ['izq', 'der'])) d.lado = e.lado;
  if (uno(e.abajo, ['inf', 'sup'])) d.abajo = e.abajo;
  if (typeof e.anchoLado === 'number' && isFinite(e.anchoLado) && e.anchoLado > 0) d.anchoLado = Math.round(e.anchoLado);
  if (typeof e.altoAbajo === 'number' && isFinite(e.altoAbajo) && e.altoAbajo > 0) d.altoAbajo = Math.round(e.altoAbajo);
  const o = e.ocultos && typeof e.ocultos === 'object' ? e.ocultos : {};
  Object.keys(PANELES).forEach((k) => { if (o[k] === 'oculto' || o[k] === 'cerrado') d.ocultos[k] = o[k]; });
  return d;
}
export function limitarAnchoLado(px, anchoMain) {
  const max = Math.max(LADO_MIN, (anchoMain || 0) - VISOR_MIN);
  return Math.round(Math.max(LADO_MIN, Math.min(max, px)));
}
export function limitarAltoAbajo(px, altoBody) {
  const max = Math.max(ABAJO_MIN, (altoBody || 0) - MAIN_MIN);
  return Math.round(Math.max(ABAJO_MIN, Math.min(max, px)));
}
/** Atajos: Alt+1 guion, Alt+2 zona inferior, Alt+0 restaurar. En Windows AltGr llega como Ctrl+Alt: ese no cuenta. */
export function accionAtajo(e) {
  if (!e || !e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return null;
  const c = e.code || '';
  const k = String(e.key || '');
  if (c === 'Digit1' || c === 'Numpad1' || k === '1') return 'lado';
  if (c === 'Digit2' || c === 'Numpad2' || k === '2') return 'abajo';
  if (c === 'Digit0' || c === 'Numpad0' || k === '0') return 'restaurar';
  return null;
}

export function montar(w, opciones) {
  if (!w || w.getAttribute('data-paneles') === '1') return w && w.__paneles ? w.__paneles : null;
  const doc = w.ownerDocument;
  const win = doc.defaultView;
  const q = (s, r) => (r || w).querySelector(s);
  const body = q('.pr-body'), main = q('.pr-main'), side = q('.pr-side'), visor = q('.pr-visor');
  const pasos = q('#prPasos'), barra = q('.pr-barra'), enlaces = q('#prEnlaces'), marco = q('.pr-marco');
  const tb = q('.tb', w);
  if (!body || !main || !side || !visor || !pasos || !barra) return null;
  w.setAttribute('data-paneles', '1');
  const escala = () => { const s = opciones && typeof opciones.escala === 'function' ? opciones.escala() : 1; return s > 0 ? s : 1; };
  const alCambiar = () => { try { if (opciones && typeof opciones.alCambiar === 'function') opciones.alCambiar(); } catch (_) {} };

  let E = estadoPorDefecto();
  try { E = normalizar(JSON.parse(win.localStorage.getItem(CLAVE) || 'null')); } catch (_) {}
  const guardar = () => { try { win.localStorage.setItem(CLAVE, JSON.stringify(E)); } catch (_) {} };

  const el = (tag, cls, attrs) => { const n = doc.createElement(tag); if (cls) n.className = cls; Object.keys(attrs || {}).forEach((a) => n.setAttribute(a, attrs[a])); return n; };
  const boton = (cls, txt, title, fn) => { const b = el('button', 'btn ' + cls, { type: 'button', title }); b.textContent = txt; b.addEventListener('click', (ev) => { ev.preventDefault(); ev.stopPropagation(); fn(); }); b.addEventListener('pointerdown', (ev) => ev.stopPropagation()); return b; };

  // Pie del visor: la línea con la URL y «web en vivo / captura».
  let pie = null;
  const urlA = q('.pr-url', visor);
  if (urlA && urlA.parentNode && urlA.parentNode !== visor) { pie = urlA.parentNode; pie.classList.add('pr-pie'); }

  const nodos = { side, pasos, barra, enlaces, pie };

  // Zona inferior agrupada (pasos + controles + enlaces) para poder moverla y medirla entera.
  const bottom = el('div', 'pr-bottom');
  body.insertBefore(bottom, pasos);
  [pasos, barra, enlaces].forEach((n) => { if (n) bottom.appendChild(n); });

  // Separadores
  const splitV = el('div', 'pr-split pr-split-v', { role: 'separator', 'aria-orientation': 'vertical', tabindex: '0', 'aria-label': 'Ancho del panel del guion', title: 'Arrastra para cambiar el ancho del guion · doble clic: ancho por defecto · flechas ←→' });
  const splitH = el('div', 'pr-split pr-split-h', { role: 'separator', 'aria-orientation': 'horizontal', tabindex: '0', 'aria-label': 'Alto de la zona inferior', title: 'Arrastra para cambiar el alto de la zona inferior · doble clic: alto por defecto · flechas ↑↓' });
  main.appendChild(splitV);
  body.appendChild(splitH);

  function cabecera(id, titulo, botones) {
    const c = el('div', 'pr-pcab', { 'data-panel': id });
    const t = el('span', 'pr-pcab-t'); t.textContent = titulo; c.appendChild(t);
    botones.forEach((b) => c.appendChild(b));
    return c;
  }
  const ocultar = (id, como) => { E.ocultos[id] = como; aplicar(); guardar(); };
  const btnsPanel = (id, nombre) => [
    boton('pr-pb', '−', 'Ocultar el panel «' + nombre + '» (se recupera desde «Paneles»)', () => ocultar(id, 'oculto')),
    boton('pr-pb pr-pb-x', '×', 'Cerrar el panel «' + nombre + '» (se recupera desde «Paneles»)', () => ocultar(id, 'cerrado')),
  ];

  // Guion
  const cabSide = cabecera('side', 'Guion', []);
  const bMoverLado = boton('pr-pb', '⇄', 'Mover el guion al otro lado', () => { E.lado = E.lado === 'izq' ? 'der' : 'izq'; aplicar(); guardar(); });
  cabSide.appendChild(bMoverLado);
  btnsPanel('side', 'Guion').forEach((b) => cabSide.appendChild(b));
  side.insertBefore(cabSide, side.firstChild);

  // Zona inferior: cabecera por panel dentro de cada uno
  const cabBottom = el('div', 'pr-bcab');
  bottom.insertBefore(cabBottom, bottom.firstChild);
  const grupo = (id, nombre, nodo) => {
    if (!nodo) return;
    const g = el('div', 'pr-bgrupo', { 'data-panel': id });
    const t = el('span', 'pr-pcab-t'); t.textContent = nombre; g.appendChild(t);
    btnsPanel(id, nombre).forEach((b) => g.appendChild(b));
    cabBottom.appendChild(g);
  };
  grupo('pasos', 'Pasos', pasos);
  grupo('barra', 'Controles', barra);
  grupo('enlaces', 'Enlaces', enlaces);
  const bMoverAbajo = boton('pr-pb pr-pb-mover', '⇅', 'Mover la zona inferior arriba o abajo', () => { E.abajo = E.abajo === 'inf' ? 'sup' : 'inf'; aplicar(); guardar(); });
  cabBottom.appendChild(bMoverAbajo);

  // Pie del visor: botones pequeños al final de la línea
  if (pie) {
    const g = el('span', 'pr-pie-ctl');
    btnsPanel('pie', 'Pie del visor').forEach((b) => g.appendChild(b));
    pie.appendChild(g);
  }

  // Barra «Paneles» en la barra de título
  const pbar = el('span', 'pr-pbar', { role: 'toolbar', 'aria-label': 'Paneles de la presentación' });
  const pbtn = boton('pr-pbtn', 'Paneles', 'Paneles de la presentación: mostrar, ocultar, mover y restaurar (Alt+1 guion · Alt+2 zona inferior · Alt+0 restaurar)', () => { menu.hidden = !menu.hidden; if (!menu.hidden) pintarMenu(); });
  const chips = el('span', 'pr-chips');
  const bRest = boton('pr-prest', 'Restaurar', 'Restaurar todos los paneles y los tamaños por defecto (Alt+0)', () => restaurar());
  pbar.appendChild(pbtn); pbar.appendChild(chips); pbar.appendChild(bRest);
  const menu = el('div', 'pr-pmenu', { role: 'menu' }); menu.hidden = true;
  if (tb) { const antes = q('[data-min="presw"]', tb) || q('.x', tb); tb.insertBefore(pbar, antes); tb.appendChild(menu); }
  pbar.addEventListener('pointerdown', (ev) => ev.stopPropagation());
  menu.addEventListener('pointerdown', (ev) => ev.stopPropagation());
  doc.addEventListener('pointerdown', (ev) => { if (!menu.hidden && !menu.contains(ev.target) && ev.target !== pbtn) menu.hidden = true; }, true);

  const existe = (id) => { const n = nodos[id]; if (!n) return false; if (id === 'enlaces') return !n.hidden && n.children.length > 0; return true; };
  const visible = (id) => existe(id) && !E.ocultos[id];
  const abajoVisible = () => ['pasos', 'barra', 'enlaces'].some(visible);

  function mostrar(id) { delete E.ocultos[id]; aplicar(); guardar(); }
  function restaurar() { E = estadoPorDefecto(); menu.hidden = true; aplicar(); guardar(); }

  function pintarMenu() {
    menu.innerHTML = '';
    Object.keys(PANELES).forEach((id) => {
      if (!existe(id)) return;
      const f = el('label', 'pr-pmenu-f');
      const c = el('input', '', { type: 'checkbox' }); c.checked = visible(id);
      c.addEventListener('change', () => { if (c.checked) delete E.ocultos[id]; else E.ocultos[id] = 'oculto'; aplicar(); guardar(); pintarMenu(); });
      f.appendChild(c); f.appendChild(doc.createTextNode(' ' + PANELES[id].nombre));
      menu.appendChild(f);
    });
    const l1 = boton('pr-pmenu-b', E.lado === 'izq' ? '⇄ Guion a la derecha' : '⇄ Guion a la izquierda', 'Mover el guion al otro lado', () => { E.lado = E.lado === 'izq' ? 'der' : 'izq'; aplicar(); guardar(); pintarMenu(); });
    const l2 = boton('pr-pmenu-b', E.abajo === 'inf' ? '⇅ Zona inferior arriba' : '⇅ Zona inferior abajo', 'Mover la zona inferior arriba o abajo', () => { E.abajo = E.abajo === 'inf' ? 'sup' : 'inf'; aplicar(); guardar(); pintarMenu(); });
    const l3 = boton('pr-pmenu-b', 'Restaurar todo', 'Restaurar todos los paneles y los tamaños por defecto (Alt+0)', () => restaurar());
    menu.appendChild(l1); menu.appendChild(l2); menu.appendChild(l3);
    const ay = el('div', 'pr-pmenu-ay'); ay.textContent = 'Alt+1 guion · Alt+2 zona inferior · Alt+0 restaurar'; menu.appendChild(ay);
    // El menú se repinta al abrirlo: traducirlo aquí (si no, con EN/CA salía en castellano).
    if (typeof traducirPaneles === 'function') traducirPaneles();
  }

  function aplicar() {
    w.classList.toggle('pr-lado-der', E.lado === 'der');
    w.classList.toggle('pr-abajo-sup', E.abajo === 'sup');
    Object.keys(PANELES).forEach((id) => { const n = nodos[id]; if (n) n.classList.toggle('pr-panel-off', !!E.ocultos[id]); });
    side.classList.toggle('pr-panel-off', !!E.ocultos.side);
    const ladoOn = visible('side');
    splitV.style.display = ladoOn ? '' : 'none';
    if (ladoOn && E.anchoLado != null) {
      const a = limitarAnchoLado(E.anchoLado, main.clientWidth || 0);
      side.style.flex = '0 0 ' + a + 'px'; side.style.width = a + 'px'; side.style.maxWidth = 'none'; side.style.minWidth = '0';
    } else { side.style.flex = ''; side.style.width = ''; side.style.maxWidth = ''; side.style.minWidth = ''; }
    const abOn = abajoVisible();
    bottom.classList.toggle('pr-panel-off', !abOn);
    splitH.style.display = abOn ? '' : 'none';
    ['pasos', 'barra', 'enlaces'].forEach((id) => { const g = q('.pr-bgrupo[data-panel="' + id + '"]', cabBottom); if (g) g.style.display = visible(id) ? '' : 'none'; });
    if (abOn && E.altoAbajo != null) {
      const h = limitarAltoAbajo(E.altoAbajo, body.clientHeight || 0);
      bottom.style.flex = '0 0 ' + h + 'px'; bottom.style.height = h + 'px'; bottom.classList.add('pr-bottom-fijo');
    } else { bottom.style.flex = ''; bottom.style.height = ''; bottom.classList.remove('pr-bottom-fijo'); }
    bMoverLado.title = E.lado === 'izq' ? 'Mover el guion a la derecha' : 'Mover el guion a la izquierda';
    bMoverAbajo.title = E.abajo === 'inf' ? 'Mover la zona inferior arriba' : 'Mover la zona inferior abajo';
    // Barra «Paneles»: fichas de lo oculto o cerrado
    chips.innerHTML = '';
    let n = 0;
    Object.keys(PANELES).forEach((id) => {
      if (!existe(id) || !E.ocultos[id]) return;
      n++;
      const cerrado = E.ocultos[id] === 'cerrado';
      const c = boton('pr-chip', (cerrado ? '× ' : '− ') + PANELES[id].nombre, 'Mostrar el panel «' + PANELES[id].nombre + '» (' + (cerrado ? 'cerrado' : 'oculto') + ')', () => mostrar(id));
      chips.appendChild(c);
    });
    pbar.classList.toggle('pr-pbar-hay', n > 0);
    bRest.style.display = (n > 0 || E.anchoLado != null || E.altoAbajo != null || E.lado !== 'izq' || E.abajo !== 'inf') ? '' : 'none';
    w.setAttribute('data-paneles-ocultos', String(n));
    if (typeof traducirPaneles === 'function') traducirPaneles();
    if (!menu.hidden) pintarMenu();
    alCambiar();
  }

  // Arrastre de separadores (Pointer Events: ratón, lápiz y dedo)
  function arrastrar(e, vertical) {
    if (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') return;
    e.preventDefault(); e.stopPropagation();
    const sep = e.currentTarget, pid = e.pointerId, k = escala();
    const sx = e.clientX, sy = e.clientY;
    const ini = vertical ? side.getBoundingClientRect().width / k : bottom.getBoundingClientRect().height / k;
    try { sep.setPointerCapture(pid); } catch (_) {}
    sep.classList.add('arrastrando');
    w.classList.add('pr-redim'); // los iframes dejan de recibir el puntero mientras se arrastra
    const mover = (ev) => {
      if (ev.pointerId !== pid) return; ev.preventDefault();
      if (vertical) {
        const dx = (ev.clientX - sx) / k;
        E.anchoLado = limitarAnchoLado(ini + (E.lado === 'der' ? -dx : dx), main.clientWidth);
      } else {
        const dy = (ev.clientY - sy) / k;
        E.altoAbajo = limitarAltoAbajo(ini + (E.abajo === 'sup' ? dy : -dy), body.clientHeight);
      }
      aplicar();
    };
    const soltar = (ev) => {
      if (ev.pointerId !== pid) return;
      try { sep.releasePointerCapture(pid); } catch (_) {}
      doc.removeEventListener('pointermove', mover, true); doc.removeEventListener('pointerup', soltar, true); doc.removeEventListener('pointercancel', soltar, true);
      sep.classList.remove('arrastrando'); w.classList.remove('pr-redim'); guardar(); alCambiar();
    };
    doc.addEventListener('pointermove', mover, true); doc.addEventListener('pointerup', soltar, true); doc.addEventListener('pointercancel', soltar, true);
  }
  function porDefecto(vertical) { if (vertical) E.anchoLado = null; else E.altoAbajo = null; aplicar(); guardar(); }
  function teclado(e, vertical) {
    const k = e.key;
    if (k === 'Home') { e.preventDefault(); porDefecto(vertical); return; }
    const paso = e.shiftKey ? 40 : 12;
    if (vertical && (k === 'ArrowLeft' || k === 'ArrowRight')) {
      e.preventDefault();
      let d = k === 'ArrowRight' ? paso : -paso; if (E.lado === 'der') d = -d;
      E.anchoLado = limitarAnchoLado(side.getBoundingClientRect().width / escala() + d, main.clientWidth);
    } else if (!vertical && (k === 'ArrowUp' || k === 'ArrowDown')) {
      e.preventDefault();
      let d = k === 'ArrowUp' ? paso : -paso; if (E.abajo === 'sup') d = -d;
      E.altoAbajo = limitarAltoAbajo(bottom.getBoundingClientRect().height / escala() + d, body.clientHeight);
    } else return;
    aplicar(); guardar();
  }
  splitV.addEventListener('pointerdown', (e) => arrastrar(e, true));
  splitH.addEventListener('pointerdown', (e) => arrastrar(e, false));
  splitV.addEventListener('dblclick', (e) => { e.preventDefault(); porDefecto(true); });
  splitH.addEventListener('dblclick', (e) => { e.preventDefault(); porDefecto(false); });
  splitV.addEventListener('keydown', (e) => teclado(e, true));
  splitH.addEventListener('keydown', (e) => teclado(e, false));

  // Atajos de teclado, solo con la presentación abierta
  win.addEventListener('keydown', (e) => {
    if (w.style.display === 'none') return;
    const a = accionAtajo(e); if (!a) return;
    e.preventDefault();
    if (a === 'restaurar') { restaurar(); return; }
    if (a === 'lado') { if (E.ocultos.side) delete E.ocultos.side; else E.ocultos.side = 'oculto'; }
    if (a === 'abajo') { const ids = ['pasos', 'barra', 'enlaces'].filter(existe); if (abajoVisible()) ids.forEach((id) => { E.ocultos[id] = 'oculto'; }); else ids.forEach((id) => { delete E.ocultos[id]; }); }
    aplicar(); guardar();
  }, true);

  // Los enlaces se pintan al abrir cada presentación: se vuelve a aplicar.
  if (enlaces && typeof win.MutationObserver === 'function') new win.MutationObserver(() => aplicar()).observe(enlaces, { attributes: true, attributeFilter: ['hidden'], childList: true });
  if (typeof win.ResizeObserver === 'function') new win.ResizeObserver(() => { if (w.style.display !== 'none') aplicar(); }).observe(w);

  // Idioma de los rótulos de los paneles (Carlos 18-dic-2026, pt549u): ES | EN.
  const TXT_EN = { 'Guion': 'Script', 'Pasos': 'Steps', 'Controles': 'Controls', 'Enlaces': 'Links', 'Pie del visor': 'Viewer footer',
    'Paneles': 'Panels', 'Restaurar': 'Restore', 'Restaurar todo': 'Restore all',
    'Paneles de la presentación': 'Presentation panels', 'Paneles de la presentación: mostrar, ocultar, mover y restaurar (Alt+1 guion · Alt+2 zona inferior · Alt+0 restaurar)': 'Presentation panels: show, hide, move and restore (Alt+1 script · Alt+2 bottom area · Alt+0 restore)',
    'Restaurar todos los paneles y los tamaños por defecto (Alt+0)': 'Restore all panels and default sizes (Alt+0)',
    'Ancho del panel del guion': 'Script panel width', 'Arrastra para cambiar el ancho del guion · doble clic: ancho por defecto · flechas ←→': 'Drag to change the script width · double click: default width · arrows ←→',
    'Alto de la zona inferior': 'Bottom area height', 'Arrastra para cambiar el alto de la zona inferior · doble clic: alto por defecto · flechas ↑↓': 'Drag to change the bottom area height · double click: default height · arrows ↑↓',
    'Mover el guion al otro lado': 'Move the script to the other side', 'Mover el guion a la derecha': 'Move the script to the right', 'Mover el guion a la izquierda': 'Move the script to the left',
    'Mover la zona inferior arriba o abajo': 'Move the bottom area up or down', 'Mover la zona inferior arriba': 'Move the bottom area up', 'Mover la zona inferior abajo': 'Move the bottom area down',
    '⇄ Guion a la derecha': '⇄ Script to the right', '⇄ Guion a la izquierda': '⇄ Script to the left', '⇅ Zona inferior arriba': '⇅ Bottom area up', '⇅ Zona inferior abajo': '⇅ Bottom area down',
    'Alt+1 guion · Alt+2 zona inferior · Alt+0 restaurar': 'Alt+1 script · Alt+2 bottom area · Alt+0 restore' };
  const TXT_CA = { 'Guion': 'Guió', 'Pasos': 'Passos', 'Controles': 'Controls', 'Enlaces': 'Enllaços', 'Pie del visor': 'Peu del visor',
    'Paneles': 'Panells', 'Restaurar': 'Restaurar', 'Restaurar todo': 'Restaurar-ho tot',
    'Paneles de la presentación': 'Panells de la presentació', 'Paneles de la presentación: mostrar, ocultar, mover y restaurar (Alt+1 guion · Alt+2 zona inferior · Alt+0 restaurar)': 'Panells de la presentació: mostrar, amagar, moure i restaurar (Alt+1 guió · Alt+2 zona inferior · Alt+0 restaurar)',
    'Restaurar todos los paneles y los tamaños por defecto (Alt+0)': 'Restaurar tots els panells i les mides per defecte (Alt+0)',
    'Ancho del panel del guion': 'Amplada del panell del guió', 'Arrastra para cambiar el ancho del guion · doble clic: ancho por defecto · flechas ←→': 'Arrossega per canviar l’amplada del guió · doble clic: amplada per defecte · fletxes ←→',
    'Alto de la zona inferior': 'Alçada de la zona inferior', 'Arrastra para cambiar el alto de la zona inferior · doble clic: alto por defecto · flechas ↑↓': 'Arrossega per canviar l’alçada de la zona inferior · doble clic: alçada per defecte · fletxes ↑↓',
    'Mover el guion al otro lado': 'Moure el guió a l’altre costat', 'Mover el guion a la derecha': 'Moure el guió a la dreta', 'Mover el guion a la izquierda': 'Moure el guió a l’esquerra',
    'Mover la zona inferior arriba o abajo': 'Moure la zona inferior amunt o avall', 'Mover la zona inferior arriba': 'Moure la zona inferior amunt', 'Mover la zona inferior abajo': 'Moure la zona inferior avall',
    '⇄ Guion a la derecha': '⇄ Guió a la dreta', '⇄ Guion a la izquierda': '⇄ Guió a l’esquerra', '⇅ Zona inferior arriba': '⇅ Zona inferior amunt', '⇅ Zona inferior abajo': '⇅ Zona inferior avall',
    'Alt+1 guion · Alt+2 zona inferior · Alt+0 restaurar': 'Alt+1 guió · Alt+2 zona inferior · Alt+0 restaurar' };
  let IDI = 'es';
  const NOMBRES = {}; Object.keys(PANELES).forEach((k) => { NOMBRES[PANELES[k].nombre] = k; });
  function tr(s) {
    if ((IDI !== 'en' && IDI !== 'ca') || s == null) return s;
    if (IDI === 'ca') return trCa(s);
    if (TXT_EN[s]) return TXT_EN[s];
    let m = /^Ocultar el panel «(.+)» \(se recupera desde «Paneles»\)$/.exec(s); if (m) return 'Hide the “' + tr(m[1]) + '” panel (restore it from “Panels”)';
    m = /^Cerrar el panel «(.+)» \(se recupera desde «Paneles»\)$/.exec(s); if (m) return 'Close the “' + tr(m[1]) + '” panel (restore it from “Panels”)';
    m = /^Mostrar el panel «(.+)» \((cerrado|oculto)\)$/.exec(s); if (m) return 'Show the “' + tr(m[1]) + '” panel (' + (m[2] === 'cerrado' ? 'closed' : 'hidden') + ')';
    m = /^([×−] )(.+)$/.exec(s); if (m && NOMBRES[m[2]]) return m[1] + tr(m[2]);
    m = /^ (.+)$/.exec(s); if (m && NOMBRES[m[1]]) return ' ' + tr(m[1]);
    return s;
  }
  function trCa(s) {
    if (TXT_CA[s]) return TXT_CA[s];
    let m = /^Ocultar el panel «(.+)» \(se recupera desde «Paneles»\)$/.exec(s); if (m) return 'Amagar el panell «' + trCa(m[1]) + '» (es recupera des de «Panells»)';
    m = /^Cerrar el panel «(.+)» \(se recupera desde «Paneles»\)$/.exec(s); if (m) return 'Tancar el panell «' + trCa(m[1]) + '» (es recupera des de «Panells»)';
    m = /^Mostrar el panel «(.+)» \((cerrado|oculto)\)$/.exec(s); if (m) return 'Mostrar el panell «' + trCa(m[1]) + '» (' + (m[2] === 'cerrado' ? 'tancat' : 'amagat') + ')';
    m = /^([×−] )(.+)$/.exec(s); if (m && NOMBRES[m[2]]) return m[1] + trCa(m[2]);
    m = /^ (.+)$/.exec(s); if (m && NOMBRES[m[1]]) return ' ' + trCa(m[1]);
    return s;
  }
  function traducirPaneles() {
    [pbar, menu, cabSide, cabBottom, splitV, splitH, pie && q('.pr-pie-ctl', pie)].forEach((raiz) => {
      if (!raiz) return;
      const nodosT = [raiz, ...raiz.querySelectorAll('*')];
      nodosT.forEach((n) => {
        ['title', 'aria-label'].forEach((at) => { if (!n.hasAttribute || !n.hasAttribute(at)) return; if (n.__es == null) n.__es = {}; if (n.__es[at] == null || (IDI !== 'en' && IDI !== 'ca') && n.getAttribute(at) === n.__es[at]) n.__es[at] = n.getAttribute(at); const base = n.__es[at]; n.setAttribute(at, IDI !== 'es' ? tr(base) : base); });
        Array.from(n.childNodes).forEach((t) => { if (t.nodeType !== 3 || !t.nodeValue.trim()) return; if (t.__es == null || ((IDI !== 'en' && IDI !== 'ca') && t.nodeValue === t.__es)) t.__es = t.nodeValue; t.nodeValue = IDI !== 'es' ? tr(t.__es) : t.__es; });
      });
    });
  }
  function idioma(id) { IDI = (id === 'en' || id === 'ca') ? id : 'es'; traducirPaneles(); }
  const api = { aplicar, restaurar, estado: () => JSON.parse(JSON.stringify(E)), mostrar, ocultar, idioma };
  w.__paneles = api;
  aplicar();
  return api;
}

/** Teclas de la presentación (Carlos, 18-dic-2026 10:17, desde AdmiraNeXT03, pt548u): «pausar y relanzar la
 * presentación con la barra de espacio y con las flechas pasar a la siguiente y a la anterior paso».
 * Devuelve 'pausa', 'siguiente', 'anterior' o null. No actúa con Ctrl/Alt/Meta, dentro de campos editables,
 * ni con las flechas cuando el foco está en un separador de paneles (ahí las flechas redimensionan). */
export function accionTeclaPresentacion(e, foco) {
  if (!e || e.ctrlKey || e.altKey || e.metaKey || e.shiftKey) return null;
  const t = foco || null;
  const tag = t && t.tagName ? String(t.tagName).toUpperCase() : '';
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) return null;
  if (e.code === 'Space' || e.key === ' ' || e.key === 'Spacebar') return 'pausa';
  if (e.key === 'h' || e.key === 'H') return 'consejeros';
  const sep = !!(t && ((t.getAttribute && t.getAttribute('role') === 'separator') || (t.closest && t.closest('[role="separator"]'))));
  if (sep) return null;
  if (e.key === 'ArrowRight') return 'siguiente';
  if (e.key === 'ArrowLeft') return 'anterior';
  return null;
}

/** Teclas en el modo consejero a pantalla completa (Carlos, 22-dic-2026, pt561u):
 * H abre/cierra el menú para interactuar o volver; Esc cierra el menú o vuelve a la presentación;
 * Espacio repite/para el audio; ←/→ cambian de bloque. Nunca captura H/Espacio/flechas dentro de inputs. */
export function accionTeclaConsejeroFs(e, foco) {
  if (!e || e.ctrlKey || e.altKey || e.metaKey) return null;
  if (e.key === 'Escape' || e.code === 'Escape') return 'volver';
  if (e.shiftKey) return null;
  const t = foco || null;
  const tag = t && t.tagName ? String(t.tagName).toUpperCase() : '';
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) return null;
  if (e.key === 'h' || e.key === 'H' || e.code === 'KeyH') return 'menu';
  if (e.code === 'Space' || e.key === ' ' || e.key === 'Spacebar') return 'pausa';
  if (e.key === 'ArrowRight') return 'siguiente';
  if (e.key === 'ArrowLeft') return 'anterior';
  return null;
}
