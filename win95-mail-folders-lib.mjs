/** Carpetas reordenables de la Bandeja de entrada (Win95 Xperience).
 *  EMAL-16: el árbol de la izquierda se arrastra y el orden se recuerda en este navegador.
 *  Las subcarpetas de Elementos enviados viajan con su padre.
 */
export const MAIL_FOLDER_IDS = Object.freeze(['fin', 'unpub', 'out', 'sent', 'del', 'da', 'arq']);
export const MAIL_FOLDER_ORDER_KEY = 'win95-mail-folder-order';

export function normalizeFolderOrder(saved, defaults = MAIL_FOLDER_IDS) {
  const base = Array.from(defaults || MAIL_FOLDER_IDS);
  const seen = new Set();
  const out = [];
  const raw = Array.isArray(saved) ? saved : (typeof saved === 'string' ? safeParse(saved) : []);
  for (const id of raw) {
    const k = String(id || '').trim();
    if (!k || !base.includes(k) || seen.has(k)) continue;
    seen.add(k);
    out.push(k);
  }
  for (const id of base) {
    if (!seen.has(id)) out.push(id);
  }
  return out;
}

function safeParse(s) {
  try {
    const v = JSON.parse(s);
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

export function loadFolderOrder(storage, defaults = MAIL_FOLDER_IDS, key = MAIL_FOLDER_ORDER_KEY) {
  if (!storage || typeof storage.getItem !== 'function') return normalizeFolderOrder([], defaults);
  try {
    return normalizeFolderOrder(storage.getItem(key), defaults);
  } catch {
    return normalizeFolderOrder([], defaults);
  }
}

export function saveFolderOrder(storage, order, key = MAIL_FOLDER_ORDER_KEY, defaults = MAIL_FOLDER_IDS) {
  const ids = normalizeFolderOrder(order, defaults);
  if (!storage || typeof storage.setItem !== 'function') return ids;
  try { storage.setItem(key, JSON.stringify(ids)); } catch (_) {}
  return ids;
}

/** Mueve `id` para que quede justo antes de `beforeId`. Si `beforeId` es null, va al final. */
export function moveFolder(order, id, beforeId, defaults = MAIL_FOLDER_IDS) {
  const ids = normalizeFolderOrder(order, defaults);
  const from = String(id || '');
  if (!ids.includes(from)) return ids;
  const next = ids.filter((x) => x !== from);
  let at = beforeId == null || beforeId === '' ? next.length : next.indexOf(String(beforeId));
  if (at < 0) at = next.length;
  next.splice(at, 0, from);
  return normalizeFolderOrder(next, defaults);
}

/** Destino al soltar: la carpeta sobre la que cae (se inserta antes), o null = al final. */
export function dropTargetAt(order, draggedId, overId, where = 'before') {
  const ids = normalizeFolderOrder(order);
  const drag = String(draggedId || '');
  if (!ids.includes(drag)) return ids;
  if (!overId || overId === drag) return ids;
  if (where === 'after') {
    const i = ids.indexOf(String(overId));
    const before = i < 0 || i === ids.length - 1 ? null : ids[i + 1];
    if (before === drag) return ids;
    return moveFolder(ids, drag, before);
  }
  return moveFolder(ids, drag, overId);
}

/** Aplica el orden en el DOM: cada carpeta es un .mf[data-folder]; #mfSentSubs sigue a sent. */
export function applyFolderOrder(root, order, defaults = MAIL_FOLDER_IDS) {
  if (!root || typeof root.querySelector !== 'function') return normalizeFolderOrder(order, defaults);
  const ids = normalizeFolderOrder(order, defaults);
  for (const id of ids) {
    const el = root.querySelector('.mf[data-folder="' + cssAttr(id) + '"]');
    if (!el) continue;
    root.appendChild(el);
    let subs = root.querySelector('.mfsubs[data-parent="' + cssAttr(id) + '"]');
    if (!subs && id === 'sent') subs = root.querySelector('#mfSentSubs');
    if (subs) root.appendChild(subs);
  }
  return ids;
}

function cssAttr(s) {
  return String(s).replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

export function folderIdFromEventTarget(target, root) {
  if (!target || !target.closest) return '';
  const kid = target.closest('.mf-child');
  if (kid) return '';
  if (target.closest && target.closest('.mfpm')) {
    // El +/– no inicia el arrastre; el resto de la fila sí.
  }
  const el = target.closest('.mf[data-folder]');
  if (!el || (root && !root.contains(el))) return '';
  return el.getAttribute('data-folder') || '';
}

export function isExpandControl(target) {
  return !!(target && target.closest && target.closest('.mfpm'));
}

export function escapeMailHtml(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** Fila de subcarpeta al estilo Outlook Express: sangría, líneas del árbol e icono.
 *  opts.level=2 anida un nivel más (consejero bajo un grupo); level=3, un tercero.
 *  opts.expandable / opts.open pintan el +/– de un subgrupo.
 *  opts.attr sustituye el data-agente por defecto (p. ej. data-consejero / data-arq-grupo). */
export function mailSubfolderRowHtml(a, opts = {}) {
  const id = escapeMailHtml((a && a.id) || '');
  const name = escapeMailHtml((a && (a.nombre || a.name || a.id)) || '');
  const n = opts.count || 0;
  const last = !!opts.last;
  const on = !!opts.on;
  const open = !!opts.open;
  const level = Number(opts.level) || 1;
  const expandable = !!opts.expandable;
  const attr = opts.attr || ('data-agente="' + id + '"');
  const title = escapeMailHtml(opts.title || ('Misiones enviadas a ' + ((a && (a.nombre || a.name || a.id)) || '')));
  const extra = String(opts.cls || opts.className || '').trim();
  const cls = 'mf mf-child'
    + (level >= 2 ? ' mf-child2' : '')
    + (level >= 3 ? ' mf-child3' : '')
    + (last ? ' mf-last' : '')
    + (on ? ' on' : '')
    + (open ? ' mf-open' : '')
    + (extra ? ' ' + extra.replace(/[^A-Za-z0-9_\- ]/g, '') : '');
  const pm = expandable
    ? '<span class="mfpm" aria-hidden="true">' + (open ? '–' : '+') + '</span>'
    : '';
  return '<div class="' + cls + '" ' + attr + ' title="' + title + '">' +
    '<span class="mf-gutter" aria-hidden="true">' + pm + '</span>' +
    '<span data-ico="folder"></span>' +
    '<span class="mf-lab">' + name + (n ? ' (' + n + ')' : '') + '</span></div>';
}

export const MAIL_DRAG_BODY_CLASS = 'mf-folder-drag';
export const MAIL_DRAG_END_EVENTS = Object.freeze(['pointerup', 'mouseup', 'pointercancel', 'blur', 'dragend']);

export function shouldHandleMailDragEnd(drag, ev) {
  if (!drag) return false;
  if (!ev) return true;
  const type = ev.type || '';
  if (type === 'keydown') return ev.key === 'Escape' || ev.key === 'Esc';
  if (type === 'pointerup' || type === 'mouseup' || type === 'pointercancel') {
    if (ev.pointerId != null && drag.pid != null && ev.pointerId !== drag.pid) return false;
  }
  return type === 'pointerup' || type === 'mouseup' || type === 'pointercancel' || type === 'blur' || type === 'dragend' || type === 'keydown';
}

export function startMailFolderDragStyle(body, root) {
  if (root && root.classList) root.classList.add('mf-sort');
  if (body && body.classList) body.classList.add(MAIL_DRAG_BODY_CLASS);
  if (body && body.style) body.style.cursor = 'grabbing';
}

export function clearMailFolderDragStyle(body, root, folders) {
  if (root && root.classList) root.classList.remove('mf-sort');
  if (body && body.classList) body.classList.remove(MAIL_DRAG_BODY_CLASS);
  if (body && body.style) {
    const c = body.style.cursor || '';
    if (c === 'grabbing' || c === 'grab') body.style.cursor = '';
  }
  const list = folders || (root && root.querySelectorAll && root.querySelectorAll('.mf[data-folder], .mf-child'));
  if (list && typeof list.forEach === 'function') {
    list.forEach((el) => {
      if (el.classList) el.classList.remove('mf-dragging', 'mf-drop-before', 'mf-drop-after');
    });
  }
}

/** Engancha el fin del arrastre en window: pointerup/mouseup, pointercancel, blur, dragend y Escape. */
export function bindMailFolderDragEnd(target, end, onKey) {
  if (!target || typeof target.addEventListener !== 'function') return function () {};
  const listeners = [];
  for (const ev of MAIL_DRAG_END_EVENTS) {
    const opts = ev === 'blur' ? undefined : true;
    target.addEventListener(ev, end, opts);
    listeners.push([ev, end, opts]);
  }
  if (typeof onKey === 'function') {
    target.addEventListener('keydown', onKey, true);
    listeners.push(['keydown', onKey, true]);
  }
  return function unbind() {
    for (const [ev, fn, opts] of listeners) target.removeEventListener(ev, fn, opts);
  };
}
