// Ejecutar en todas las skins (Carlos, 14-dic-2026, desde AdmiraNeXT03):
// si el diálogo quedó minimizado, Inicio → Ejecutar… tiene que volver a mostrarlo, y Aceptar/Cancelar no pueden quedar fuera.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('./windows95/index.html', import.meta.url), 'utf8');

test('Inicio → Ejecutar restaura el diálogo si estaba minimizado u oculto', () => {
  const i = html.indexOf('function openRunDlg(){');
  assert.ok(i > 0);
  const fn = html.slice(i, i + 700);
  assert.match(fn, /runDlgRestaurar\(RUNDLG\)/);
  assert.match(html, /function runDlgRestaurar\(w\)\{[\s\S]*?TASKS\.rundlg[\s\S]*?toggleTask\('rundlg'\)/);
  assert.match(html, /function runDlgRestaurar\(w\)\{[\s\S]*?w\.style\.display='none'[\s\S]*?w\.style\.display=/);
  assert.match(html, /if\(RUNDLG&&!RUNDLG\.isConnected\) RUNDLG=null;/);
  assert.match(html, /qs\('#mi-run'\)\.addEventListener\('click',function\(\)\{ closeStart\(\); openRunDlg\(\); \}\);/);
});

test('el diálogo Ejecutar cabe en el escritorio y deja Aceptar/Cancelar a la vista', () => {
  assert.match(html, /function runDlgEncajar\(w\)\{/);
  assert.match(html, /runDlgEncajar\(w\);/);
  assert.match(html, /#rundlg\{display:flex!important;flex-direction:column/);
  assert.match(html, /#rundlg\[style\*="display: none"\],#rundlg\[style\*="display:none"\]\{display:none!important\}/);
  assert.match(html, /#rundlg > \.body\{flex:1 1 auto;min-height:0;overflow:auto\}/);
  assert.match(html, /#rundlg > \.acts\{flex:none\}/);
});
