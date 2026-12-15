// Win95: selección múltiple que actúa sobre todos los iconos y fondo Centrado/Mosaico con el logotipo
// (Carlos, 15-dic-2026, desde AdmiraNeXT03).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('./windows95/index.html', import.meta.url), 'utf8');

test('el grupo seleccionado se conserva al arrastrar y con el botón derecho', () => {
  assert.match(html, /function seleccionDe\(el\)\{/);
  assert.match(html, /function mantenerSeleccion\(el\)\{[\s\S]*?if\(el&&el\.classList\.contains\('sel'\)&&iconosSeleccionados\(\)\.length>1\) return;/);
  assert.match(html, /if\(e\.button===2\)\{ mantenerSeleccion\(el\); return; \}/);
  assert.match(html, /e\.preventDefault\(\); e\.stopPropagation\(\);\s*mantenerSeleccion\(el\);/);
  assert.match(html, /function startIconDrag\(el\)\{\s*mantenerSeleccion\(el\);/);
  assert.doesNotMatch(html, /desk\.appendChild\(c\);\s*DRAG=\{el:el,clone:c,x:p\.x,y:p\.y,over:null\};\s*selectIcon\(el\);/);
});

test('arrastrar el grupo mueve todos conservando posiciones relativas', () => {
  assert.match(html, /DRAG\.grupo\.push\(\{el:o,clone:g,dx:q\.x-p\.x,dy:q\.y-p\.y,ox:o\.offsetLeft,oy:o\.offsetTop\}\)/);
  assert.match(html, /function endIconDragGrupo\(el, d, tgt, x, y\)\{/);
  assert.match(html, /if\(d\.grupo&&d\.grupo\.length\)\{ endIconDragGrupo\(el,d,tgt,x,y\); return; \}/);
  assert.match(html, /o\.style\.left=Math\.round\(ox\+dx\)\+'px'; o\.style\.top=Math\.round\(oy\+dy\)\+'px';/);
});

test('Supr, menú contextual, Cortar/Copiar y Pegar actúan sobre todos los seleccionados', () => {
  assert.match(html, /function toTrashVarios\(lista\)\{/);
  assert.match(html, /var grupo=seleccionDe\(el\)\.filter\(function\(o\)\{ return o\._def&&canTrashDef\(o\._def\); \}\);/);
  // en carpetas, al borrar el primero se repinta: se busca cada elemento por su id
  assert.match(html, /var ids=lista\.map\(function\(o\)\{ return o\._def\.id; \}\);\s*ids\.forEach\(function\(id\)\{ var o=qs\('#ic-'\+id\);/);
  assert.match(html, /copyIconGrupo\(g,'cut'\)/);
  assert.match(html, /copyIconGrupo\(g,'copy'\)/);
  assert.match(html, /CLIP=\{op:op\|\|'copy', id:ok\[0\]\._def\.id, ids:ok\.map/);
  assert.match(html, /if\(ids\.length>1\)\{ pasteVarios\(ids, asLnk\); return; \}/);
  assert.match(html, /fn:function\(\)\{ deleteItem\(mine\); \}/);
  assert.match(html, /copyIconGrupo\(grupoM\.length\?grupoM:\[mine\],'cut'\)/);
});

test('Mayús+clic selecciona un rango', () => {
  assert.match(html, /function seleccionRango\(el\)\{/);
  assert.match(html, /if\(e\.shiftKey\)\{\s*qsa\('\.icon\.sel'\)\.forEach/);
});

test('el fondo #wall queda por encima del color de #stage (z-index 0, no -1)', () => {
  assert.match(html, /#wall\{position:absolute;left:0;top:0;width:640px;height:452px;z-index:0;pointer-events:none;overflow:hidden\}/);
  assert.doesNotMatch(html, /#wall\{[^}]*z-index:-1/);
  assert.match(html, /#desk\{z-index:auto\}/);
});

test('el mosaico incrusta la nube del logotipo (un SVG como imagen CSS no carga recursos externos)', () => {
  assert.match(html, /function fondoImagenDatos\(href, luego\)\{/);
  assert.match(html, /var copia=svg\.cloneNode\(true\), imgs=copia\.querySelectorAll\('image'\)/);
  assert.match(html, /imgs\[i\]\.setAttribute\('href',dato\)/);
  assert.match(html, /function fondoLogoOcultoPorSkin\(wall\)\{/);
  assert.match(html, /if\(m==='mosaico'&&fondoLogoOcultoPorSkin\(wall\)\)\{/);
  assert.match(html, /if\(wall\.classList\.contains\('fondo-mosaico'\)&&wall\.style\.backgroundImage\)\{/);
});
