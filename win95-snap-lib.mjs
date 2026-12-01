/** Ventanas divididas del escritorio Win95 (Carlos, 01-12-2026 · t1475u).
 *  Como Windows Snap / macOS: al arrastrar una ventana por su barra de título hasta el borde
 *  superior del escritorio aparece un selector con dos plantillas:
 *    · «Mitades»: dos cajas iguales, una para cada aplicación.
 *    · «Tres partes»: dos cajas pequeñas a los lados y una más grande en el centro.
 *  Soltar sobre una caja ajusta la ventana a esa zona; después se ofrece rellenar las zonas
 *  libres con las otras ventanas abiertas. Al volver a arrastrar una ventana ajustada recupera
 *  su tamaño anterior. Las skins de WinAmp (tamaño fijo) no se ajustan.
 *  Geometría pura (testeable) + controlador DOM que se engancha a makeDraggable de index.html.
 */
export const SNAP_LAYOUTS = Object.freeze([
  Object.freeze({ id: 'mitades', label: 'Mitades', cols: Object.freeze([0.5, 0.5]) }),
  Object.freeze({ id: 'tres', label: 'Tres partes', cols: Object.freeze([0.25, 0.5, 0.25]) }),
]);
export const SNAP_TRIGGER_PX = 24;

export function layoutById(id) {
  return SNAP_LAYOUTS.find((l) => l.id === id) || null;
}

/** Zonas (en coordenadas del escritorio) de una plantilla para un escritorio W×H. */
export function zonasDe(layoutId, deskW, deskH) {
  const l = layoutById(layoutId);
  const W = Math.max(0, Math.round(Number(deskW) || 0));
  const H = Math.max(0, Math.round(Number(deskH) || 0));
  if (!l || !W || !H) return [];
  const out = [];
  let x = 0;
  l.cols.forEach((f, i) => {
    const last = i === l.cols.length - 1;
    const w = last ? W - x : Math.round(W * f);
    out.push({ layout: l.id, index: i, left: x, top: 0, width: w, height: H });
    x += w;
  });
  return out;
}

/** ¿El puntero (coordenadas del escritorio) está en la franja superior que abre el selector?
 *  24 px, no 6: la barra de título mide 18 px más 3 px de borde, y al arrastrar una ventana
 *  hasta arriba el cursor se queda en el centro de esa barra (~12 px), nunca en los 6 px del borde. */
export function enBordeSuperior(y, umbral = SNAP_TRIGGER_PX) {
  return Number.isFinite(y) && y <= umbral;
}

/** Abre el selector si el puntero O la propia ventana se acercan al borde superior del escritorio. */
export function acercandoAlBorde({ pointerY, windowTop } = {}, umbral = SNAP_TRIGGER_PX) {
  return enBordeSuperior(pointerY, umbral) || (Number.isFinite(windowTop) && windowTop <= umbral);
}

/** Geometría del selector: un panel centrado arriba con una miniatura por plantilla.
 *  Devuelve el panel y las celdas (cada celda = una zona de una plantilla). */
export function selectorGeometria(deskW, opts = {}) {
  const thumbW = opts.thumbW || 96, thumbH = opts.thumbH || 54, gap = opts.gap || 10, pad = opts.pad || 8, head = opts.head || 16;
  const n = SNAP_LAYOUTS.length;
  const width = pad * 2 + n * thumbW + (n - 1) * gap;
  const height = head + pad * 2 + thumbH + 12;
  const left = Math.max(0, Math.round((Number(deskW) - width) / 2));
  const top = 2;
  const celdas = [];
  SNAP_LAYOUTS.forEach((l, li) => {
    const tx = left + pad + li * (thumbW + gap);
    const ty = top + head + pad;
    let x = 0;
    l.cols.forEach((f, i) => {
      const last = i === l.cols.length - 1;
      const w = last ? thumbW - x : Math.round(thumbW * f);
      celdas.push({ layout: l.id, index: i, left: tx + x + 1, top: ty + 1, width: Math.max(4, w - 2), height: thumbH - 2 });
      x += w;
    });
  });
  return { panel: { left, top, width, height }, celdas, thumbW, thumbH, pad, head, gap };
}

export function dentro(r, x, y) {
  return !!r && x >= r.left && x <= r.left + r.width && y >= r.top && y <= r.top + r.height;
}

/** Celda del selector bajo el puntero, o null. */
export function celdaEn(geo, x, y) {
  if (!geo) return null;
  return geo.celdas.find((c) => dentro(c, x, y)) || null;
}

/** Zonas libres de una plantilla dado el reparto actual {index: winId}. */
export function zonasLibres(layoutId, ocupadas, deskW, deskH, estaViva = () => true) {
  const occ = ocupadas || {};
  return zonasDe(layoutId, deskW, deskH).filter((z) => {
    const id = occ[z.index];
    return !id || !estaViva(id);
  });
}

/** Siguiente zona a rellenar: la primera libre por orden (izquierda→derecha), salvo que la
 *  plantilla de tres priorice el centro si está libre (la caja grande primero). */
export function siguienteZona(layoutId, ocupadas, deskW, deskH, estaViva) {
  const libres = zonasLibres(layoutId, ocupadas, deskW, deskH, estaViva);
  if (!libres.length) return null;
  if (layoutId === 'tres') { const c = libres.find((z) => z.index === 1); if (c) return c; }
  return libres[0];
}

/* ------------------------------------------------------------------ DOM ---------- */

const CSS = `
#snapPick{position:absolute;z-index:9600;background:#c0c0c0;box-shadow:inset -1px -1px #000,inset 1px 1px #dfdfdf,inset -2px -2px #808080,inset 2px 2px #fff;font:11px 'MS Sans Serif',Tahoma,sans-serif;color:#000;pointer-events:none}
#snapPick .sp-h{position:absolute;left:3px;right:3px;top:3px;height:14px;background:#000080;color:#fff;font-weight:bold;padding:0 4px;line-height:14px;white-space:nowrap;overflow:hidden}
#snapPick .sp-t{position:absolute;background:#008080;box-shadow:inset 1px 1px #808080,inset -1px -1px #fff}
#snapPick .sp-c{position:absolute;background:#fff;box-shadow:inset 1px 1px #808080,inset -1px -1px #dfdfdf;font-size:9px;line-height:10px;color:#000080;overflow:hidden;text-align:center;padding-top:2px;box-sizing:border-box}
#snapPick .sp-c.occ{background:#dfdfdf;color:#404040}
#snapPick .sp-c.on{background:#000080;color:#fff}
#snapPick .sp-l{position:absolute;font-size:10px;text-align:center}
#snapGhost{position:absolute;z-index:9590;pointer-events:none;box-sizing:border-box;border:3px solid #000;outline:1px dotted #fff;outline-offset:-5px;background:repeating-linear-gradient(45deg,rgba(0,0,128,.18) 0 2px,rgba(255,255,255,.12) 2px 4px)}
#snapAssist{position:absolute;z-index:9580;background:#c0c0c0;box-sizing:border-box;padding:3px;box-shadow:inset -1px -1px #000,inset 1px 1px #dfdfdf,inset -2px -2px #808080,inset 2px 2px #fff;font:11px 'MS Sans Serif',Tahoma,sans-serif;color:#000;display:flex;flex-direction:column}
#snapAssist .sa-h{background:#000080;color:#fff;font-weight:bold;padding:1px 4px;display:flex;justify-content:space-between;align-items:center}
#snapAssist .sa-h b{cursor:default}
#snapAssist .sa-x{background:#c0c0c0;color:#000;width:14px;height:12px;line-height:11px;text-align:center;box-shadow:inset -1px -1px #000,inset 1px 1px #fff;cursor:default;font-weight:bold}
#snapAssist .sa-p{padding:6px 4px 4px}
#snapAssist .sa-l{flex:1;overflow:auto;background:#fff;margin:0 4px 4px;box-shadow:inset 1px 1px #808080,inset -1px -1px #dfdfdf;padding:2px}
#snapAssist .sa-i{padding:2px 4px;cursor:default;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#snapAssist .sa-i:hover,#snapAssist .sa-i:focus{background:#000080;color:#fff;outline:none}
.win.snapped{box-shadow:inset -1px -1px #000,inset 1px 1px #dfdfdf,inset -2px -2px #808080,inset 2px 2px #fff}
`;

function tituloVentana(w) {
  const t = w && w.querySelector && w.querySelector('.tb .t');
  const s = (t && t.textContent || w.getAttribute('aria-label') || w.id || '').replace(/\s+/g, ' ').trim();
  return s || w.id || 'Ventana';
}

/** Controlador del escritorio. env = { desk, getDesk(): {w,h}, focusWin, onResized(win), save() }. */
export function crearSnap(env) {
  const doc = env.document || (typeof document !== 'undefined' ? document : null);
  if (!doc) return null;
  const st = { drag: null, geo: null, hover: null, layout: null, ocupadas: {}, assistZone: null };
  if (!doc.getElementById('snapCss')) {
    const s = doc.createElement('style'); s.id = 'snapCss'; s.textContent = CSS; (doc.head || doc.documentElement).appendChild(s);
  }
  const desk = () => env.desk();
  const dims = () => env.getDesk();
  const viva = (id) => { const w = doc.getElementById(id); return !!(w && w.classList.contains('snapped') && w.style.display !== 'none' && w.offsetParent !== null); };

  function puntoDesk(e) {
    const d = desk(); const r = d.getBoundingClientRect();
    const sc = d.offsetWidth ? r.width / d.offsetWidth : 1;
    return { x: (e.clientX - r.left) / (sc || 1), y: (e.clientY - r.top) / (sc || 1) };
  }
  function quitar(id) { const n = doc.getElementById(id); if (n) n.remove(); }
  function ocultarSelector() { quitar('snapPick'); quitar('snapGhost'); st.geo = null; st.hover = null; }

  function pintarSelector() {
    const { w } = dims();
    const geo = st.geo = selectorGeometria(w);
    let el = doc.getElementById('snapPick');
    if (!el) { el = doc.createElement('div'); el.id = 'snapPick'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Ajustar ventana'); desk().appendChild(el); }
    const p = geo.panel;
    Object.assign(el.style, { left: p.left + 'px', top: p.top + 'px', width: p.width + 'px', height: p.height + 'px' });
    let html = '<div class="sp-h">Ajustar ventana: suelta en una caja</div>';
    SNAP_LAYOUTS.forEach((l, li) => {
      const tx = geo.pad + li * (geo.thumbW + geo.gap), ty = geo.head + geo.pad;
      html += `<div class="sp-t" style="left:${tx}px;top:${ty}px;width:${geo.thumbW}px;height:${geo.thumbH}px"></div>`;
      html += `<div class="sp-l" style="left:${tx}px;top:${ty + geo.thumbH + 1}px;width:${geo.thumbW}px">${l.label}</div>`;
    });
    geo.celdas.forEach((c) => {
      const occId = st.layout === c.layout ? st.ocupadas[c.index] : null;
      const occ = occId && viva(occId) && (!st.drag || occId !== st.drag.win.id);
      const on = st.hover && st.hover.layout === c.layout && st.hover.index === c.index;
      const txt = occ ? tituloVentana(doc.getElementById(occId)).slice(0, 14) : '';
      html += `<div class="sp-c${occ ? ' occ' : ''}${on ? ' on' : ''}" style="left:${c.left - p.left}px;top:${c.top - p.top}px;width:${c.width}px;height:${c.height}px">${txt.replace(/[<>&"]/g, '')}</div>`;
    });
    el.innerHTML = html;
  }
  function pintarFantasma(z) {
    let g = doc.getElementById('snapGhost');
    if (!z) { if (g) g.remove(); return; }
    if (!g) { g = doc.createElement('div'); g.id = 'snapGhost'; desk().appendChild(g); }
    Object.assign(g.style, { left: z.left + 'px', top: z.top + 'px', width: z.width + 'px', height: z.height + 'px' });
  }

  function ajustar(win, layoutId, index) {
    const { w, h } = dims();
    const z = zonasDe(layoutId, w, h)[index];
    if (!win || !z) return false;
    if (!win.classList.contains('snapped')) {
      win._snapPrev = { width: win.style.width || (win.offsetWidth + 'px'), height: win.style.height || (win.offsetHeight + 'px') };
    }
    win.classList.remove('max');
    if (st.layout !== layoutId) { st.layout = layoutId; st.ocupadas = {}; }
    Object.keys(st.ocupadas).forEach((k) => { if (st.ocupadas[k] === win.id) delete st.ocupadas[k]; });
    st.ocupadas[index] = win.id;
    win.classList.add('snapped');
    win.setAttribute('data-snap', layoutId + ':' + index);
    Object.assign(win.style, { left: z.left + 'px', top: z.top + 'px', width: z.width + 'px', height: z.height + 'px' });
    try { env.onResized && env.onResized(win); } catch (_) {}
    try { env.focusWin && env.focusWin(win); } catch (_) {}
    return true;
  }

  function candidatas(excluir) {
    return Array.from(desk().querySelectorAll(':scope > .win')).filter((w) =>
      w.id && w !== excluir && w.style.display !== 'none' && w.offsetParent !== null && !w.classList.contains('snapped') &&
      !w.classList.contains('dlg') && w.querySelector('.tb'));
  }
  function cerrarAsistente() { quitar('snapAssist'); st.assistZone = null; }
  function asistente() {
    cerrarAsistente();
    if (!st.layout) return;
    const { w, h } = dims();
    const z = siguienteZona(st.layout, st.ocupadas, w, h, viva);
    const lista = candidatas(null);
    if (!z || !lista.length) return;
    st.assistZone = z;
    const el = doc.createElement('div'); el.id = 'snapAssist';
    Object.assign(el.style, { left: (z.left + 6) + 'px', top: (z.top + 6) + 'px', width: Math.max(150, z.width - 12) + 'px', height: Math.min(z.height - 12, 48 + lista.length * 16 + 20) + 'px' });
    el.innerHTML = '<div class="sa-h"><b>Rellenar esta zona</b><span class="sa-x" title="Cerrar" data-sa-close>×</span></div>' +
      '<div class="sa-p">¿Qué ventana va aquí?</div><div class="sa-l" role="listbox">' +
      lista.map((x) => `<div class="sa-i" tabindex="0" role="option" data-win="${x.id}">${tituloVentana(x).replace(/[<>&"]/g, '')}</div>`).join('') + '</div>';
    el.addEventListener('pointerdown', (e) => e.stopPropagation());
    el.addEventListener('click', (e) => {
      if (e.target.closest('[data-sa-close]')) { cerrarAsistente(); return; }
      const it = e.target.closest('[data-win]'); if (!it) return;
      const win = doc.getElementById(it.getAttribute('data-win'));
      const zona = st.assistZone; cerrarAsistente();
      if (win && zona && ajustar(win, zona.layout, zona.index)) { try { env.save && env.save(); } catch (_) {} asistente(); }
    });
    el.addEventListener('keydown', (e) => { if (e.key === 'Escape') cerrarAsistente(); if (e.key === 'Enter' && e.target.closest('[data-win]')) e.target.click(); });
    desk().appendChild(el);
  }

  return {
    estado: st,
    ajustar,
    asistente,
    cerrarAsistente,
    /** pointerdown en la barra de título. */
    dragStart(win, e) {
      if (!win || win.classList.contains('skin')) { st.drag = null; return; }
      st.drag = { win, x0: e.clientX, y0: e.clientY, salio: false };
      cerrarAsistente();
    },
    /** pointermove tras mover la ventana. Devuelve true si la ventana debía «despegarse». */
    dragMove(win, e) {
      const d = st.drag; if (!d || d.win !== win) return false;
      let despego = false;
      if (!d.salio && win.classList.contains('snapped') && Math.hypot(e.clientX - d.x0, e.clientY - d.y0) > 6) {
        d.salio = true;
        const prev = win._snapPrev;
        win.classList.remove('snapped'); win.removeAttribute('data-snap');
        Object.keys(st.ocupadas).forEach((k) => { if (st.ocupadas[k] === win.id) delete st.ocupadas[k]; });
        if (prev) {
          const p = puntoDesk(e); const oldW = win.offsetWidth;
          win.style.width = prev.width; win.style.height = prev.height;
          const nw = win.offsetWidth || parseInt(prev.width, 10) || oldW;
          const rel = oldW ? (p.x - win.offsetLeft) / oldW : 0.5;
          win.style.left = Math.round(Math.max(0, Math.min(dims().w - nw, p.x - rel * nw))) + 'px';
          try { env.onResized && env.onResized(win); } catch (_) {}
        }
        despego = true;
      }
      const p = puntoDesk(e);
      const abierto = !!st.geo;
      if (!abierto && acercandoAlBorde({ pointerY: p.y, windowTop: win.offsetTop })) { pintarSelector(); }
      if (!st.geo) return despego;
      const c = celdaEn(st.geo, p.x, p.y);
      if (!c && !dentro(st.geo.panel, p.x, p.y) && p.y > st.geo.panel.top + st.geo.panel.height + 24) { ocultarSelector(); return despego; }
      const cambia = (c && (!st.hover || st.hover.layout !== c.layout || st.hover.index !== c.index)) || (!c && st.hover);
      st.hover = c;
      if (cambia || !abierto) {
        pintarSelector();
        const { w, h } = dims();
        pintarFantasma(c ? zonasDe(c.layout, w, h)[c.index] : null);
      }
      return despego;
    },
    /** pointerup. Devuelve true si ajustó la ventana. */
    dragEnd(win) {
      const d = st.drag; st.drag = null;
      const c = st.hover; ocultarSelector();
      if (!d || d.win !== win || !c) return false;
      const ok = ajustar(win, c.layout, c.index);
      if (ok) asistente();
      return ok;
    },
  };
}
