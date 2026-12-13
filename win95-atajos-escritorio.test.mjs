// Atajos de escritorio al estilo Win95 (Carlos, 13-12-2026 16:32): arrastrar un programa o una demo desde una carpeta
// (o desde Inicio → Programas / Documentos) al escritorio crea «Acceso directo a X» con la flechita; doble clic lo lanza;
// se guarda en localStorage con su posición; se borra solo el acceso directo, nunca el original.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('./windows95/index.html', import.meta.url), 'utf8');
function fn(name){
  const i = html.indexOf('function ' + name + '(');
  assert.ok(i >= 0, 'falta ' + name);
  let depth = 0;
  for (let k = html.indexOf('{', i); k < html.length; k++) {
    if (html[k] === '{') depth++;
    else if (html[k] === '}') { depth--; if (depth === 0) return html.slice(i, k + 1); }
  }
  return html.slice(i);
}
const has = (src, s) => assert.ok(src.includes(s), 'falta: ' + s);

test('soltar en el escritorio un programa o demo de una carpeta crea un acceso directo y deja el original', () => {
  const end = fn('endIconDrag');
  has(end, 'if(cur&&el._def&&atajoEsPrograma(el._def)){ atajoCrear(atajoDestinoDeDef(el._def), x, y); return; }');
  assert.ok(end.indexOf('atajoEsPrograma') < end.indexOf('moveItemTo(el, null, x, y)'));
  const es = fn('atajoEsPrograma');
  has(es, "d.kind==='app'||d.kind==='drive'||d.kind==='control'");
  has(es, "if(d.kind==='shortcut') return false;");
});

test('el acceso directo se llama «Acceso directo a X», lleva la flechita y se guarda con saveNoteDocs', () => {
  const crear = fn('atajoCrear');
  has(crear, "atajoNombreLibre('Acceso directo a '+nombre)");
  has(crear, "kind:'shortcut'");
  has(crear, 'parent:null');
  has(crear, 'target:target');
  has(crear, 'saveNoteDocs()');
  has(fn('addIcon'), 'lnk-arr');
  has(fn('restoreNoteDocs'), 'target:d.target||null');
});

test('doble clic lanza demos y programas del menú Inicio igual que el original', () => {
  const lanzar = fn('atajoLanzarEspecial');
  has(lanzar, "t.type==='start'");
  has(lanzar, 'startPrograms()');
  has(lanzar, "t.type==='demo'");
  has(lanzar, 'openStartDemo(d)');
  has(html, 'openShortcut=function(d){');
});

test('Inicio → Programas y Documentos (demos) se pueden arrastrar al escritorio con eventos de puntero', () => {
  has(fn('fillStartSub'), "sub.setAttribute('data-kind',kind||'')");
  has(html, "closest('#sub .mi')");
  has(html, "document.addEventListener('pointerup'");
  const dest = fn('atajoMenuDestino');
  has(dest, "kind==='programs'");
  has(dest, "kind==='docs'");
  has(dest, "type:'demo'");
  has(fn('atajoMenuSobreEscritorio'), "return 'desk'");
});

test('borrar un acceso directo usa la papelera normal y no toca el destino', () => {
  assert.ok(!fn('doTrash').includes('target.itemId'), 'doTrash no debe borrar el destino del acceso directo');
  has(fn('deleteItem'), 'toTrash(el)');
  has(fn('toTrash'), "askBox('Confirmar eliminación de archivo'");
});
