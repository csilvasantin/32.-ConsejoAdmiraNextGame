import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  MAIL_FOLDER_IDS, MAIL_FOLDER_ORDER_KEY,
  normalizeFolderOrder, loadFolderOrder, saveFolderOrder,
  moveFolder, dropTargetAt, applyFolderOrder, folderIdFromEventTarget, isExpandControl,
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
