/** Organización de elementos del menú Inicio, escritorio y carpetas en Win95 / Omarchy.
 *  Módulo puro (sin dependencias DOM) para mover elementos entre carpetas, enviarlos a la
 *  Papelera de reciclaje, restaurarlos y persistir los cambios en localStorage.
 */

export const STORAGE_KEY = 'admira-win95-menu-org-v1';

export const MENU_FOLDERS = Object.freeze([
  Object.freeze({ id: 'menu:programs', kind: 'menu', key: 'programs', label: 'Programas', pathLabel: 'Inicio › Programas' }),
  Object.freeze({ id: 'menu:settings', kind: 'menu', key: 'settings', label: 'Configuración', pathLabel: 'Inicio › Configuración' }),
  Object.freeze({ id: 'menu:docs', kind: 'menu', key: 'docs', label: 'Documentos', pathLabel: 'Inicio › Documentos' }),
  Object.freeze({ id: 'menu:demos', kind: 'menu', key: 'demos', label: 'Documentos › Demos', pathLabel: 'Inicio › Documentos › Demos' })
]);

export const ORIGIN_LABELS = Object.freeze({
  'menu:programs': 'Inicio › Programas',
  'menu:settings': 'Inicio › Configuración',
  'menu:docs': 'Inicio › Documentos',
  'menu:demos': 'Inicio › Documentos › Demos',
  'menu:presentaciones': 'Inicio › Documentos › Presentaciones',
  'menu:universidad': 'Inicio › Documentos › Universidad',
  'menu:entrenos': 'Inicio › Documentos › Universidad › Entrenos',
  'fs:desktop': 'Escritorio'
});

const PROTECTED_IDS = new Set(['trash', 'ic-trash', 'papelera', 'mypc', 'ic-mypc']);

export function isProtectedItemId(id) {
  const clean = String(id || '').trim().toLowerCase();
  if (!clean) return false;
  if (PROTECTED_IDS.has(clean)) return true;
  if (clean === 'app:trash' || clean === 'app:mypc') return true;
  return false;
}

export function fsIdParaElementoMenu(itemId) {
  const safe = String(itemId || '')
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return 'org-' + (safe || 'item');
}

export function createEmptyOrgState() {
  return { v: 1, moved: {}, deleted: {}, renamed: {} };
}

export function normalizeOrgState(raw) {
  const base = createEmptyOrgState();
  if (!raw || typeof raw !== 'object') return base;
  if (raw.moved && typeof raw.moved === 'object') {
    for (const [k, v] of Object.entries(raw.moved)) {
      if (!k || !v || typeof v !== 'object' || isProtectedItemId(k)) continue;
      const dest = String(v.dest || '').trim();
      if (!dest) continue;
      base.moved[k] = {
        id: String(v.id || k),
        dest,
        from: String(v.from || ''),
        label: String(v.label || k),
        ico: String(v.ico || 'txt'),
        fsId: dest.startsWith('fs:') ? String(v.fsId || fsIdParaElementoMenu(k)) : null
      };
    }
  }
  if (raw.renamed && typeof raw.renamed === 'object') {
    for (const [k, v] of Object.entries(raw.renamed)) {
      const n = limpiarNombre(v);
      if (k && n && !isProtectedItemId(k)) base.renamed[k] = n;
    }
  }
  if (raw.deleted && typeof raw.deleted === 'object') {
    for (const [k, v] of Object.entries(raw.deleted)) {
      if (!k || !v || typeof v !== 'object' || isProtectedItemId(k)) continue;
      base.deleted[k] = {
        id: String(v.id || k),
        from: String(v.from || ''),
        prevDest: v.prevDest ? String(v.prevDest) : null,
        label: String(v.label || k),
        ico: String(v.ico || 'txt'),
        when: v.when ? String(v.when) : ''
      };
      delete base.moved[k];
    }
  }
  return base;
}

export function loadOrgState(storage) {
  const st = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
  if (!st || typeof st.getItem !== 'function') return createEmptyOrgState();
  try {
    const raw = st.getItem(STORAGE_KEY);
    if (!raw) return createEmptyOrgState();
    return normalizeOrgState(JSON.parse(raw));
  } catch (_) {
    return createEmptyOrgState();
  }
}

export function saveOrgState(state, storage) {
  const st = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
  const norm = normalizeOrgState(state);
  if (!st || typeof st.setItem !== 'function') return norm;
  try {
    st.setItem(STORAGE_KEY, JSON.stringify(norm));
  } catch (_) {}
  return norm;
}

export function isValidDestination(dest) {
  const d = String(dest || '').trim();
  if (!d) return false;
  if (d === 'fs:desktop') return true;
  if (d.startsWith('fs:') && d.length > 3) return true;
  return MENU_FOLDERS.some((f) => f.id === d);
}

export function moverElemento(state, item, dest) {
  const next = normalizeOrgState(state);
  if (!item || !item.id) return { ok: false, reason: 'invalid-item', state: next };
  const id = String(item.id);
  if (isProtectedItemId(id)) return { ok: false, reason: 'protected', state: next };
  const target = String(dest || '').trim();
  if (!isValidDestination(target)) return { ok: false, reason: 'invalid-dest', state: next };

  const prev = next.moved[id] || next.deleted[id] || null;
  const origin = String(item.from || (prev && prev.from) || '');
  const label = next.renamed[id] || String(item.label || (prev && prev.label) || id);
  const ico = String(item.ico || (prev && prev.ico) || 'txt');

  delete next.deleted[id];
  if (origin && target === origin) {
    delete next.moved[id];
    return { ok: true, state: next, entry: null, returnedHome: true };
  }

  const entry = {
    id,
    dest: target,
    from: origin,
    label,
    ico,
    fsId: target.startsWith('fs:') ? fsIdParaElementoMenu(id) : null
  };
  next.moved[id] = entry;
  return { ok: true, state: next, entry, returnedHome: false };
}

export function eliminarElemento(state, item, nowIso) {
  const next = normalizeOrgState(state);
  if (!item || !item.id) return { ok: false, reason: 'invalid-item', state: next };
  const id = String(item.id);
  if (isProtectedItemId(id)) return { ok: false, reason: 'protected', state: next };

  const prevMoved = next.moved[id] || null;
  const origin = String(item.from || (prevMoved && prevMoved.from) || '');
  const prevDest = prevMoved ? prevMoved.dest : null;
  const label = next.renamed[id] || String(item.label || (prevMoved && prevMoved.label) || id);
  const ico = String(item.ico || (prevMoved && prevMoved.ico) || 'txt');
  const when = nowIso ? String(nowIso) : new Date().toISOString();

  delete next.moved[id];
  const delEntry = { id, from: origin, prevDest, label, ico, when };
  next.deleted[id] = delEntry;
  return {
    ok: true,
    state: next,
    trashEntry: {
      id: 'menu-trash-' + id,
      kind: 'menuitem',
      menuItemId: id,
      label,
      name: label,
      ico,
      from: prevDest || origin || 'menu:settings',
      when
    }
  };
}

export function restaurarElemento(state, itemId) {
  const next = normalizeOrgState(state);
  const id = String(itemId || '');
  const del = next.deleted[id];
  if (!del) return { ok: false, reason: 'not-deleted', state: next };
  delete next.deleted[id];

  let restoredTo = del.from || '';
  let entry = null;
  if (del.prevDest && del.prevDest !== del.from) {
    entry = {
      id,
      dest: del.prevDest,
      from: del.from || '',
      label: next.renamed[id] || del.label || id,
      ico: del.ico || 'txt',
      fsId: del.prevDest.startsWith('fs:') ? fsIdParaElementoMenu(id) : null
    };
    next.moved[id] = entry;
    restoredTo = del.prevDest;
  }
  return { ok: true, state: next, restoredTo, entry };
}

export function etiquetaUbicacion(containerId, fsFolders) {
  const c = String(containerId || '').trim();
  if (!c || c === 'fs:desktop') return 'Escritorio';
  if (ORIGIN_LABELS[c]) return ORIGIN_LABELS[c];
  if (c.startsWith('fs:')) {
    const fid = c.slice(3);
    const list = Array.isArray(fsFolders) ? fsFolders : [];
    const found = list.find((f) => f && f.id === fid);
    if (found && (found.name || found.label)) return String(found.name || found.label);
    return fid;
  }
  return c;
}

export function listarDestinosValidos(opts) {
  const o = opts || {};
  const current = String(o.currentContainer || '');
  const itemId = String(o.itemId || '');
  const isFolder = !!o.isFolder;
  const desc = new Set(Array.isArray(o.descendantIds) ? o.descendantIds : []);
  const includeMenu = o.includeMenuFolders !== false;
  const fsFolders = Array.isArray(o.fsFolders) ? o.fsFolders : [];

  const out = [];
  if (current !== 'fs:desktop') {
    out.push({ id: 'fs:desktop', kind: 'fs', folderId: null, label: 'Escritorio', group: 'fs' });
  }

  const validFs = fsFolders
    .filter((f) => {
      if (!f || !f.id) return false;
      if (f.virtual) return false;
      const cid = 'fs:' + f.id;
      if (cid === current) return false;
      if (isFolder && (f.id === itemId || desc.has(f.id))) return false;
      return true;
    })
    .slice()
    .sort((a, b) => {
      const aMisc = a.isMisc || /miscel/i.test(String(a.name || a.label || '')) ? 0 : 1;
      const bMisc = b.isMisc || /miscel/i.test(String(b.name || b.label || '')) ? 0 : 1;
      if (aMisc !== bMisc) return aMisc - bMisc;
      return String(a.name || a.label || '').localeCompare(String(b.name || b.label || ''), 'es', { sensitivity: 'base' });
    });

  for (const f of validFs) {
    out.push({
      id: 'fs:' + f.id,
      kind: 'fs',
      folderId: f.id,
      label: String(f.name || f.label || f.id),
      group: 'fs'
    });
  }

  if (includeMenu) {
    for (const mf of MENU_FOLDERS) {
      if (mf.id === current) continue;
      out.push({
        id: mf.id,
        kind: 'menu',
        folderId: mf.key,
        label: mf.label,
        group: 'menu'
      });
    }
  }
  return out;
}

export function aplicarOverridesMenu(folderKey, baseItems, state, resolver) {
  const norm = normalizeOrgState(state);
  const fk = String(folderKey || '');
  const list = Array.isArray(baseItems) ? baseItems : [];
  const seen = new Set();
  const result = [];

  for (const it of list) {
    if (!it || !it.id) continue;
    const id = String(it.id);
    if (norm.deleted[id]) continue;
    const mv = norm.moved[id];
    if (mv && mv.dest !== fk) continue;
    seen.add(id);
    result.push(norm.renamed[id] ? { ...it, label: norm.renamed[id] } : it);
  }

  for (const mv of Object.values(norm.moved)) {
    if (!mv || mv.dest !== fk || seen.has(mv.id)) continue;
    const resolved = typeof resolver === 'function' ? resolver(mv.id, mv) : null;
    if (resolved) {
      seen.add(mv.id);
      result.push({
        ...resolved,
        id: mv.id,
        label: norm.renamed[mv.id] || resolved.label || mv.label,
        ico: resolved.ico || mv.ico,
        from: mv.from || resolved.from || fk,
        movedHere: true
      });
    } else {
      seen.add(mv.id);
      result.push({
        id: mv.id,
        label: norm.renamed[mv.id] || mv.label,
        ico: mv.ico,
        from: mv.from || fk,
        movedHere: true
      });
    }
  }

  return result;
}

export function elementosMovidosAFs(state) {
  const norm = normalizeOrgState(state);
  return Object.values(norm.moved).filter((mv) => mv && typeof mv.dest === 'string' && mv.dest.startsWith('fs:'));
}

export function limpiarNombre(nombre) {
  return String(nombre == null ? '' : nombre).replace(/[\r\n\\/:*?"<>|]/g, '').trim().slice(0, 120);
}

/** Renombra un elemento; un nombre vacío conserva el anterior. */
export function renombrarElemento(state, itemId, nuevoNombre) {
  const next = normalizeOrgState(state);
  const id = String(itemId || '');
  if (!id || isProtectedItemId(id)) return { ok: false, reason: 'protected', state: next };
  const n = limpiarNombre(nuevoNombre);
  if (!n) return { ok: false, reason: 'empty', state: next };
  next.renamed[id] = n;
  if (next.moved[id]) next.moved[id].label = n;
  if (next.deleted[id]) next.deleted[id].label = n;
  return { ok: true, state: next, nombre: n };
}

export function nombreDe(state, itemId, porDefecto) {
  const norm = normalizeOrgState(state);
  return norm.renamed[String(itemId || '')] || porDefecto;
}
