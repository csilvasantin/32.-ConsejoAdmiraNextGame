import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('./windows95/index.html', import.meta.url), 'utf8');

function cargarFunciones() {
  const a = html.indexOf('var REG_SIGLAS');
  const b = html.indexOf('function cargarAyudaWin95');
  assert.ok(a > 0 && b > a, 'funciones del registro en la página');
  return new Function(html.slice(a, b) + '\nreturn { registroLineaDe, regLimpiarLinea };')();
}

test('Inicio: «Ayuda» se sustituye por «Registro de cambios» en el mismo hueco, con el icono de Ayuda', () => {
  const menu = html.slice(html.indexOf('<div id="smenu"'), html.indexOf('<div id="sub"'));
  assert.match(menu, /id="mi-help"><span data-ico="startHelp"><\/span><span>Registro de cambios<\/span>/);
  assert.doesNotMatch(menu, />Ayuda</);
  assert.ok(menu.indexOf('Buscar') < menu.indexOf('Registro de cambios') && menu.indexOf('Registro de cambios') < menu.indexOf('Ejecutar'));
  assert.match(html, /id="mi-help"><span data-ico="startHelp"><\/span><span>Registro de cambios/);
  assert.match(html, /qs\('#mi-help'\)\.addEventListener\('click',function\(\)\{ closeStart\(\); openHelp\(\); \}\);/);
});

test('la ventana reutiliza la de Ayuda con su historial real de publicaciones', () => {
  assert.match(html, /aria-label="Registro de cambios"/);
  assert.match(html, /addTask\('helpw','Registro de cambios','startHelp'/);
  assert.match(html, /function openHelp\(\)/);
  assert.match(html, /id="helpOnline"/);          // la ayuda en línea sigue disponible dentro de la ventana
  assert.match(html, /cargarReleases/);
});

test('una línea por publicación: junta las novedades, quita códigos internos y termina en punto', () => {
  const { registroLineaDe } = cargarFunciones();
  assert.equal(registroLineaDe({ novedades: ['AdmiraNeXT01-05: modo desarrollo (t1318u) y escucha del hackeo en cada PC (t1320u)'] }),
    'AdmiraNeXT01-05: modo desarrollo y escucha del hackeo en cada ordenador.');
  assert.equal(registroLineaDe({ novedades: ['Demo Ventiladores: A', 'Demo Ventiladores: B (#7917)'] }), 'Demo Ventiladores: A; B.');
  assert.equal(registroLineaDe({ novedades: [] }), 'Sin notas de esta publicación.');
  const larga = registroLineaDe({ novedades: ['x '.repeat(200)] });
  assert.ok(larga.length <= 222 && larga.endsWith('…'));
});

test('la Ayuda de comandos sigue existiendo en Ejecutar', () => {
  assert.match(html, /if\(r\.action==='help'\)\{/);
});

test('el icono de documento ya no se usa', () => {
  assert.doesNotMatch(html, /registroCambios/);
});
