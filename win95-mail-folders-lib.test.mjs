import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  MAIL_FOLDER_IDS, MAIL_FOLDER_ORDER_KEY,
  normalizeFolderOrder, loadFolderOrder, saveFolderOrder,
  moveFolder, dropTargetAt, applyFolderOrder, folderIdFromEventTarget, isExpandControl,
  mailSubfolderRowHtml, escapeMailHtml, shouldHandleMailDragEnd,
  startMailFolderDragStyle, clearMailFolderDragStyle, bindMailFolderDragEnd,
  MAIL_DRAG_BODY_CLASS, MAIL_DRAG_END_EVENTS,
} from './win95-mail-folders-lib.mjs';

const raiz = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(raiz, 'windows95/index.html'), 'utf8');

test('normalize: descarta desconocidos, no repite y completa las que faltan', () => {
  assert.deepEqual(normalizeFolderOrder(null), [...MAIL_FOLDER_IDS]);
  assert.deepEqual(normalizeFolderOrder(['del', 'fin', 'del', 'inventada']), ['del', 'fin', 'unpub', 'out', 'sent', 'da', 'arq']);
  assert.deepEqual(normalizeFolderOrder('["arq","sent"]'), ['arq', 'sent', 'fin', 'unpub', 'out', 'del', 'da']);
});

test('moveFolder: Elementos eliminados al final o entre medias', () => {
  const base = [...MAIL_FOLDER_IDS];
  assert.deepEqual(moveFolder(base, 'del', null), ['fin', 'unpub', 'out', 'sent', 'da', 'arq', 'del']);
  assert.deepEqual(moveFolder(base, 'del', 'fin'), ['del', 'fin', 'unpub', 'out', 'sent', 'da', 'arq']);
  assert.deepEqual(moveFolder(base, 'arq', 'out'), ['fin', 'unpub', 'arq', 'out', 'sent', 'del', 'da']);
  assert.deepEqual(moveFolder(base, 'nope', 'fin'), base);
});

test('dropTargetAt: after de la última va al final; no cambia si sueltas sobre ti', () => {
  const base = [...MAIL_FOLDER_IDS];
  assert.deepEqual(dropTargetAt(base, 'del', 'arq', 'after'), ['fin', 'unpub', 'out', 'sent', 'da', 'arq', 'del']);
  assert.deepEqual(dropTargetAt(base, 'del', 'del', 'before'), base);
  assert.deepEqual(dropTargetAt(base, 'fin', 'out', 'before'), ['unpub', 'fin', 'out', 'sent', 'del', 'da', 'arq']);
});

test('load/save en storage falso', () => {
  const mem = {};
  const st = {
    getItem: (k) => (k in mem ? mem[k] : null),
    setItem: (k, v) => { mem[k] = String(v); },
  };
  assert.deepEqual(loadFolderOrder(st), [...MAIL_FOLDER_IDS]);
  const saved = saveFolderOrder(st, ['del', 'fin']);
  assert.deepEqual(saved, ['del', 'fin', 'unpub', 'out', 'sent', 'da', 'arq']);
  assert.equal(mem[MAIL_FOLDER_ORDER_KEY], JSON.stringify(saved));
  assert.deepEqual(loadFolderOrder(st), saved);
});

test('applyFolderOrder mueve el nodo y deja mfSentSubs pegado a sent', () => {
  const root = {
    nodes: [],
    querySelector(sel) {
      if (sel === '#mfSentSubs') return this.subs;
      const m = sel.startsWith('.mf[data-folder="') && sel.endsWith('"]')
        ? sel.slice('.mf[data-folder="'.length, -2)
        : '';
      return m ? this.nodes.find((n) => n.id === m) || null : null;
    },
    appendChild(n) {
      this.nodes = this.nodes.filter((x) => x !== n);
      this.nodes.push(n);
      return n;
    },
  };
  for (const id of MAIL_FOLDER_IDS) root.nodes.push({ id, kind: 'mf' });
  root.subs = { id: 'subs' };
  root.nodes.splice(3, 0, root.subs);
  applyFolderOrder(root, ['del', 'fin', 'sent', 'out', 'da', 'arq']);
  assert.deepEqual(root.nodes.map((n) => n.id), ['del', 'fin', 'sent', 'subs', 'out', 'da', 'arq', 'unpub']);
});

test('folderIdFromEventTarget ignora subcarpetas de agente y localiza data-folder', () => {
  const folder = {
    getAttribute: () => 'del',
    closest(sel) {
      if (sel === '.mf-child') return null;
      if (sel === '.mfpm') return null;
      if (sel === '.mf[data-folder]') return this;
      return null;
    },
  };
  const root = { contains: (el) => el === folder };
  const child = { closest: (sel) => (sel === '.mf-child' ? child : null) };
  const plus = {
    closest(sel) {
      if (sel === '.mfpm') return plus;
      if (sel === '.mf-child') return null;
      if (sel === '.mf[data-folder]') return folder;
      return null;
    },
  };
  assert.equal(folderIdFromEventTarget(folder, root), 'del');
  assert.equal(folderIdFromEventTarget(child, root), '');
  assert.equal(isExpandControl(plus), true);
  assert.equal(isExpandControl(folder), false);
});

test('el HTML de la bandeja tiene data-folder en las 7 carpetas y el arrastre enganchado', () => {
  for (const [id, data] of [['mfIn', 'fin'], ['mfUnpub', 'unpub'], ['mfOut', 'out'], ['mfSent', 'sent'], ['mfDel', 'del'], ['mfDa', 'da'], ['mfArq', 'arq']]) {
    const a = 'id="' + id + '"';
    const b = 'data-folder="' + data + '"';
    const i = html.indexOf(a);
    const j = i >= 0 ? html.indexOf(b, i) : html.indexOf(b);
    assert.ok(i >= 0 && j >= 0, id + ' / ' + data);
    assert.ok(Math.abs(i - j) < 220, id + ' lejos de data-folder');
  }
  assert.match(html, /wireMailFolderDrag\(/);
  assert.match(html, /win95-mail-folders-lib\.mjs/);
});

test('applyFolderOrder también arrastra mfsubs por data-parent, no solo #mfSentSubs', () => {
  const root = {
    nodes: [],
    querySelector(sel) {
      if (sel.startsWith('.mfsubs[data-parent="')) {
        const id = sel.slice('.mfsubs[data-parent="'.length, -2);
        return this.nodes.find((n) => n.parent === id) || null;
      }
      if (sel === '#mfSentSubs') return this.nodes.find((n) => n.id === 'subs') || null;
      const m = sel.startsWith('.mf[data-folder="') && sel.endsWith('"]')
        ? sel.slice('.mf[data-folder="'.length, -2)
        : '';
      return m ? this.nodes.find((n) => n.id === m) || null : null;
    },
    appendChild(n) {
      this.nodes = this.nodes.filter((x) => x !== n);
      this.nodes.push(n);
      return n;
    },
  };
  for (const id of MAIL_FOLDER_IDS) root.nodes.push({ id, kind: 'mf' });
  root.nodes.splice(3, 0, { id: 'subs', parent: 'sent' });
  applyFolderOrder(root, ['del', 'fin', 'sent', 'out', 'da', 'arq']);
  assert.deepEqual(root.nodes.map((n) => n.id), ['del', 'fin', 'sent', 'subs', 'out', 'da', 'arq', 'unpub']);
});

test('mailSubfolderRowHtml pinta icono, etiqueta, last y no deja HTML suelto', () => {
  const htmlRow = mailSubfolderRowHtml({ id: 'neo', nombre: 'Neo' }, { count: 2, last: false, on: true });
  const last = mailSubfolderRowHtml({ id: 'oraculo', nombre: 'Oráculo & Co' }, { last: true });
  assert.match(htmlRow, /class="mf mf-child on"/);
  assert.match(htmlRow, /data-ico="folder"/);
  assert.match(htmlRow, /class="mf-gutter"/);
  assert.match(htmlRow, /class="mf-lab">Neo \(2\)</);
  assert.match(last, /mf-last/);
  assert.match(last, /Oráculo &amp; Co/);
  assert.doesNotMatch(last, /<div class="mf mf-child"[^>]*>Oráculo/);
});

test('el arrastre termina siempre: pointerup/mouseup, pointercancel, blur, dragend y Escape', () => {
  const drag = { pid: 7 };
  assert.equal(shouldHandleMailDragEnd(null, { type: 'pointerup', pointerId: 7 }), false);
  assert.equal(shouldHandleMailDragEnd(drag, { type: 'pointerup', pointerId: 7 }), true);
  assert.equal(shouldHandleMailDragEnd(drag, { type: 'mouseup' }), true);
  assert.equal(shouldHandleMailDragEnd(drag, { type: 'pointercancel', pointerId: 7 }), true);
  assert.equal(shouldHandleMailDragEnd(drag, { type: 'pointerup', pointerId: 99 }), false);
  assert.equal(shouldHandleMailDragEnd(drag, { type: 'blur' }), true);
  assert.equal(shouldHandleMailDragEnd(drag, { type: 'dragend' }), true);
  assert.equal(shouldHandleMailDragEnd(drag, { type: 'keydown', key: 'Escape' }), true);
  assert.equal(shouldHandleMailDragEnd(drag, { type: 'keydown', key: 'Enter' }), false);
  assert.deepEqual([...MAIL_DRAG_END_EVENTS], ['pointerup', 'mouseup', 'pointercancel', 'blur', 'dragend']);
  const added = [];
  const target = {
    addEventListener(ev, fn, opts) { added.push([ev, fn, opts]); },
    removeEventListener() {},
  };
  const end = function () {};
  const onKey = function () {};
  bindMailFolderDragEnd(target, end, onKey);
  const evs = added.map((x) => x[0]);
  assert.deepEqual(evs, ['pointerup', 'mouseup', 'pointercancel', 'blur', 'dragend', 'keydown']);
  assert.equal(added.find((x) => x[0] === 'blur')[2], undefined);
  assert.equal(added.find((x) => x[0] === 'pointerup')[2], true);
});

test('al terminar el arrastre se restaura el cursor y se quitan las clases del body', () => {
  const klass = (init) => {
    const s = new Set(init);
    return {
      add(...cs) { cs.forEach((c) => s.add(c)); },
      remove(...cs) { cs.forEach((c) => s.delete(c)); },
      contains(c) { return s.has(c); },
    };
  };
  const b = { classList: klass([MAIL_DRAG_BODY_CLASS]), style: { cursor: 'grabbing' } };
  const r = { classList: klass(['mf-sort']), querySelectorAll: () => rows };
  const rows = [
    { classList: klass(['mf-dragging', 'mf-drop-before']) },
    { classList: klass(['mf-drop-after']) },
  ];
  startMailFolderDragStyle(b, r);
  assert.equal(b.style.cursor, 'grabbing');
  assert.ok(b.classList.contains(MAIL_DRAG_BODY_CLASS));
  assert.ok(r.classList.contains('mf-sort'));
  clearMailFolderDragStyle(b, r, rows);
  assert.equal(b.style.cursor, '');
  assert.equal(b.classList.contains(MAIL_DRAG_BODY_CLASS), false);
  assert.equal(r.classList.contains('mf-sort'), false);
  assert.equal(rows[0].classList.contains('mf-dragging'), false);
  assert.equal(rows[1].classList.contains('mf-drop-after'), false);
  assert.doesNotMatch(escapeMailHtml('x'), /cursor:\s*none/);
});

test('el HTML de la bandeja tiene el canal del árbol, el fin del arrastre en window y nunca cursor:none en el correo', () => {
  for (const id of ['mfIn', 'mfUnpub', 'mfOut', 'mfSent', 'mfDel', 'mfDa', 'mfArq']) {
    const i = html.indexOf('id="' + id + '"');
    assert.ok(i >= 0, id);
    const slice = html.slice(i, i + 520);
    assert.match(slice, /class="mf-gutter"/, id + ' sin gutter');
  }
  assert.match(html, /data-parent="sent"/);
  assert.match(html, /mailSubfolderRowHtml/);
  assert.match(html, /bindMailFolderDragEnd/);
  assert.match(html, /clearMailFolderDragStyle/);
  const mailCssStart = html.indexOf('#mail .mf{display:flex');
  const mailCss = html.slice(mailCssStart, mailCssStart + 4500);
  assert.doesNotMatch(mailCss, /cursor\s*:\s*none/);
  assert.match(mailCss, /mf-child \.mf-gutter::before/);
  assert.match(mailCss, /body\.mf-folder-drag/);
});

test("mailSubfolderRowHtml level 3 añade mf-child3", () => {
  const html = mailSubfolderRowHtml({ id: "huang", nombre: "Huang" }, { level: 3, last: true, count: 2, attr: "data-da-vista=\"consejero\" data-da-id=\"huang\"" });
  assert.match(html, /mf-child3/);
  assert.match(html, /mf-child2/);
  assert.match(html, /mf-last/);
  assert.match(html, /Huang \(2\)/);
});
