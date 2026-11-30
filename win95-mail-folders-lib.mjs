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
    if (id === 'sent') {
      const subs = root.querySelector('#mfSentSubs');
      if (subs) root.appendChild(subs);
    }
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
