// Gestor común de ventanas Win95 (Carlos, 13-dic-2026 14:04): todas las ventanas, también las de fuera de #desk y las creadas después
// (Demo Zapatillas, demos de Admirito, Calendario, Admirito…), se cierran con ×, se minimizan con _, se redimensionan, se arrastran y
// tienen entrada en la barra de tareas. Demo Zapatillas: el contenido ya no sale en columnas solapadas.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('./windows95/index.html', import.meta.url), 'utf8');
const amp = readFileSync(new URL('./windows95/apps/winamp.js', import.meta.url), 'utf8');

test('el gestor común existe, arranca con el escritorio y vigila ventanas nuevas', () => {
  assert.match(html, /function wmArrancar\(\)/);
  assert.match(html, /wireWinChrome\(\); wireWinResize\(\); wireShutdownDlg\(\); wmArrancar\(\);/);
  assert.match(html, /new MutationObserver\(function\(\)\{ if\(pend\) return;/);
  assert.match(html, /function wmPreparar\(w\)/);
  assert.match(html, /if\(!w\._rz\)\{ try\{ attachResize\(w\); \}catch\(e\)\{\} \}/);
});

test('arrastre: makeDraggable no se engancha dos veces y el gestor no marca la barra antes de engancharla', () => {
  assert.match(html, /function makeDraggable\(handle,win\)\{\n  if\(!handle\|\|handle\._wmDrag\) return; handle\._wmDrag=true;/);
  assert.match(amp, /function makeAmpDraggable\(handle,win\)\{\n  if\(!handle\|\|handle\._wmDrag\) return; handle\._wmDrag=true;/);
  const prep = html.slice(html.indexOf('function wmPreparar'), html.indexOf('function wmRevisarTodo'));
  assert.ok(!prep.includes('tb._wmDrag=true'), 'el gestor no debe marcar _wmDrag antes de llamar a makeDraggable');
  assert.ok(prep.includes('makeDraggable(tb,w)'));
});

test('× y _ : si el botón propio no hace nada, el gestor cierra o minimiza y quita la entrada de la barra', () => {
  assert.match(html, /document\.addEventListener\('click',wmClickBoton,false\)/);
  assert.match(html, /if\(wmVisible\(w\)\) wmCerrarGenerico\(w,btn\)/);
  assert.match(html, /TASKS\[k\]\.wins\.every\(function\(x\)\{ return !wmVisible\(x\); \}\)\) removeTask\(k\)/);
  assert.match(html, /if\(!TASKS\[k2\]\) addTask\(k2,wmTitulo\(w\),'info',\[w\]\);\n\s*minimize\(k2\);/);
  assert.match(html, /m\.setAttribute\('data-wm-min','1'\)/);
});

test('Demo Zapatillas: contenido en bloque, sin columnas', () => {
  assert.match(html, /#demozap\.dlg \.body\{display:block;/);
  assert.match(html, /id="demozap" class="win dlg"/);
  assert.match(html, /data-close="demozap"/);
  assert.match(html, /data-min="demozap"/);
});
