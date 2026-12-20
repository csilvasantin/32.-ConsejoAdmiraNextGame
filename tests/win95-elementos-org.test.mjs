import test from 'node:test';
import assert from 'node:assert/strict';
import {
  STORAGE_KEY,
  createEmptyOrgState,
  loadOrgState,
  saveOrgState,
  moverElemento,
  eliminarElemento,
  restaurarElemento,
  listarDestinosValidos,
  aplicarOverridesMenu,
  elementosMovidosAFs,
  etiquetaUbicacion,
  isProtectedItemId,
  renombrarElemento,
  nombreDe
} from '../assets/xpaceos/win95-elementos-org-lib.mjs';

function makeStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem(k) { return map.has(k) ? map.get(k) : null; },
    setItem(k, v) { map.set(k, String(v)); },
    dump() { return Object.fromEntries(map.entries()); }
  };
}

const SETTINGS_BASE = [
  { id: 'cfg:pantalla', label: 'Pantalla...', ico: 'ssaver', from: 'menu:settings' },
  { id: 'cfg:sincro-philips07', label: 'Sincro Philips07…', ico: 'demoAdmira', from: 'menu:settings' },
  { id: 'cfg:demo-zapatillas', label: 'Demo Zapatillas…', ico: 'demoAdmira', from: 'menu:settings' },
  { id: 'cfg:demo-streamdeck', label: 'Demo StreamDeck…', ico: 'demoSD', from: 'menu:settings' }
];

const PROGRAMS_BASE = [
  { id: 'prog:amp', label: 'Winamp', ico: 'amp', from: 'menu:programs' },
  { id: 'prog:browser', label: 'Netscape', ico: 'browser', from: 'menu:programs' }
];

test('eliminar un elemento de Configuración (Demo Zapatillas) y restaurarlo desde Papelera', () => {
  let st = createEmptyOrgState();
  const del = eliminarElemento(st, SETTINGS_BASE[2], '2026-12-20T09:00:00.000Z');
  assert.equal(del.ok, true);
  assert.equal(del.trashEntry.menuItemId, 'cfg:demo-zapatillas');
  assert.equal(del.trashEntry.from, 'menu:settings');
  st = del.state;

  const afterDel = aplicarOverridesMenu('menu:settings', SETTINGS_BASE, st);
  assert.equal(afterDel.some((x) => x.id === 'cfg:demo-zapatillas'), false);
  assert.equal(afterDel.length, 3);

  const rest = restaurarElemento(st, 'cfg:demo-zapatillas');
  assert.equal(rest.ok, true);
  assert.equal(rest.restoredTo, 'menu:settings');
  st = rest.state;

  const afterRestore = aplicarOverridesMenu('menu:settings', SETTINGS_BASE, st);
  assert.equal(afterRestore.some((x) => x.id === 'cfg:demo-zapatillas'), true);
  assert.equal(afterRestore.length, 4);
});

test('mover Demo Zapatillas de Configuración a Escritorio, Miscelánea y Programas', () => {
  const resolver = (id) => SETTINGS_BASE.find((x) => x.id === id) || null;
  let st = createEmptyOrgState();

  // 1) A Escritorio
  let mv = moverElemento(st, SETTINGS_BASE[2], 'fs:desktop');
  assert.equal(mv.ok, true);
  assert.equal(mv.entry.dest, 'fs:desktop');
  assert.equal(mv.entry.fsId, 'org-cfg-demo-zapatillas');
  st = mv.state;
  assert.equal(aplicarOverridesMenu('menu:settings', SETTINGS_BASE, st, resolver).some((x) => x.id === 'cfg:demo-zapatillas'), false);
  assert.equal(elementosMovidosAFs(st).length, 1);

  // 2) A Miscelánea
  mv = moverElemento(st, SETTINGS_BASE[2], 'fs:fld-misc');
  assert.equal(mv.ok, true);
  assert.equal(mv.entry.dest, 'fs:fld-misc');
  st = mv.state;
  assert.equal(elementosMovidosAFs(st)[0].dest, 'fs:fld-misc');

  // 3) A Programas
  mv = moverElemento(st, SETTINGS_BASE[2], 'menu:programs');
  assert.equal(mv.ok, true);
  st = mv.state;
  assert.equal(elementosMovidosAFs(st).length, 0);
  const progs = aplicarOverridesMenu('menu:programs', PROGRAMS_BASE, st, resolver);
  assert.equal(progs.some((x) => x.id === 'cfg:demo-zapatillas' && x.movedHere), true);

  // 4) De vuelta a Configuración limpia el override
  mv = moverElemento(st, SETTINGS_BASE[2], 'menu:settings');
  assert.equal(mv.ok, true);
  assert.equal(mv.returnedHome, true);
  st = mv.state;
  assert.equal(Object.keys(st.moved).length, 0);
  assert.equal(aplicarOverridesMenu('menu:settings', SETTINGS_BASE, st, resolver).length, 4);
});

test('persistencia tras recarga en localStorage', () => {
  const storage = makeStorage();
  let st = createEmptyOrgState();
  st = moverElemento(st, SETTINGS_BASE[2], 'fs:fld-misc').state;
  st = eliminarElemento(st, SETTINGS_BASE[3], '2026-12-20T09:10:00.000Z').state;
  saveOrgState(st, storage);

  assert.ok(storage.getItem(STORAGE_KEY));
  const reloaded = loadOrgState(storage);
  assert.equal(reloaded.moved['cfg:demo-zapatillas'].dest, 'fs:fld-misc');
  assert.equal(reloaded.deleted['cfg:demo-streamdeck'].from, 'menu:settings');

  const cfg = aplicarOverridesMenu('menu:settings', SETTINGS_BASE, reloaded);
  assert.deepEqual(cfg.map((x) => x.id), ['cfg:pantalla', 'cfg:sincro-philips07']);
});

test('protección de la Papelera y Mi PC frente a eliminar y mover', () => {
  const st = createEmptyOrgState();
  for (const id of ['trash', 'ic-trash', 'papelera', 'mypc', 'app:trash']) {
    assert.equal(isProtectedItemId(id), true);
    assert.equal(eliminarElemento(st, { id, label: 'Papelera' }).ok, false);
    assert.equal(moverElemento(st, { id, label: 'Papelera' }, 'fs:fld-misc').ok, false);
  }
});

test('listarDestinosValidos prioriza Escritorio y Miscelánea y excluye origen y descendientes', () => {
  const fsFolders = [
    { id: 'fld-descargas', name: 'Descargas' },
    { id: 'fld-misc', name: 'Miscelánea', isMisc: true },
    { id: 'fld-user1', name: 'Mis Demos' },
    { id: 'fld-child', name: 'Subcarpeta' },
    { id: 'fld-mypc', name: 'Mi PC', virtual: true }
  ];
  const dests = listarDestinosValidos({
    currentContainer: 'menu:settings',
    fsFolders,
    includeMenuFolders: true
  });
  assert.equal(dests[0].id, 'fs:desktop');
  assert.equal(dests[1].id, 'fs:fld-misc');
  assert.equal(dests.some((d) => d.id === 'menu:settings'), false);
  assert.equal(dests.some((d) => d.id === 'fs:fld-mypc'), false);
  assert.equal(dests.some((d) => d.id === 'menu:programs'), true);

  // Moviendo una carpeta no permite moverla dentro de sí misma ni de un descendiente
  const destsFolder = listarDestinosValidos({
    currentContainer: 'fs:desktop',
    itemId: 'fld-user1',
    isFolder: true,
    descendantIds: ['fld-child'],
    fsFolders,
    includeMenuFolders: false
  });
  assert.equal(destsFolder.some((d) => d.id === 'fs:fld-user1'), false);
  assert.equal(destsFolder.some((d) => d.id === 'fs:fld-child'), false);
  assert.equal(destsFolder.some((d) => d.id === 'fs:desktop'), false);
  assert.equal(etiquetaUbicacion('fs:fld-misc', fsFolders), 'Miscelánea');
  assert.equal(etiquetaUbicacion('menu:settings', fsFolders), 'Inicio › Configuración');
});

test('renombrar un elemento de Configuración, persistir, mover y restaurar desde Papelera', () => {
  const storage = makeStorage();
  let st = createEmptyOrgState();
  assert.equal(renombrarElemento(st, 'cfg:demo-zapatillas', '   ').ok, false);
  assert.equal(renombrarElemento(st, 'trash', 'X').ok, false);
  st = renombrarElemento(st, 'cfg:demo-zapatillas', 'Zapatillas Nike').state;
  saveOrgState(st, storage);
  st = loadOrgState(storage);
  assert.equal(nombreDe(st, 'cfg:demo-zapatillas', 'x'), 'Zapatillas Nike');
  const cfg = aplicarOverridesMenu('menu:settings', SETTINGS_BASE, st);
  assert.equal(cfg.find((x) => x.id === 'cfg:demo-zapatillas').label, 'Zapatillas Nike');
  const resolver = (id) => SETTINGS_BASE.find((x) => x.id === id) || null;
  const mv = moverElemento(st, SETTINGS_BASE[2], 'fs:fld-misc');
  assert.equal(mv.entry.label, 'Zapatillas Nike');
  st = moverElemento(mv.state, SETTINGS_BASE[2], 'menu:programs').state;
  assert.equal(aplicarOverridesMenu('menu:programs', PROGRAMS_BASE, st, resolver).find((x) => x.id === 'cfg:demo-zapatillas').label, 'Zapatillas Nike');
  const del = eliminarElemento(st, SETTINGS_BASE[2]);
  assert.equal(del.trashEntry.label, 'Zapatillas Nike');
  const rest = restaurarElemento(del.state, 'cfg:demo-zapatillas');
  assert.equal(rest.entry.label, 'Zapatillas Nike');
  assert.equal(aplicarOverridesMenu('menu:programs', PROGRAMS_BASE, rest.state, resolver).find((x) => x.id === 'cfg:demo-zapatillas').label, 'Zapatillas Nike');
});
