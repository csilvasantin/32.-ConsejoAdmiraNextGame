// Encargo #8009 · ronda 22: botón derecho en el icono del correo de la bandeja →
// «Abrir Correo Admira» / «Marcar todo como leído»; también en el menú de la lista de mensajes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(raiz, 'windows95/index.html'), 'utf8');

function extraer(nombre) {
  const i = html.indexOf('function ' + nombre + '(');
  assert.ok(i > 0, nombre + ' existe');
  let d = 0, j = html.indexOf('{', i);
  for (let k = j; k < html.length; k++) {
    if (html[k] === '{') d++;
    else if (html[k] === '}' && --d === 0) return html.slice(i, k + 1);
  }
  throw new Error('sin cierre: ' + nombre);
}
const lib = new Function(extraer('marcarTodoLeido') + '\n' + extraer('trayMailMenuItems') +
  '\nreturn {marcarTodoLeido, trayMailMenuItems};')();

test('marcarTodoLeido marca solo los sin leer, guarda sus ids y cuenta', () => {
  const lista = [{ id: 'a', unread: true }, { id: 'b', unread: false }, null, { id: 'c', unread: true }];
  const guardados = [];
  assert.equal(lib.marcarTodoLeido(lista, (id) => guardados.push(id)), 2);
  assert.deepEqual(guardados, ['a', 'c']);
  assert.ok(lista.filter(Boolean).every((m) => !m.unread));
  assert.equal(lib.marcarTodoLeido(lista, () => {}), 0);
  assert.equal(lib.marcarTodoLeido(undefined), 0);
});

test('el menú de la bandeja abre el correo en negrita y desactiva «Marcar todo» sin pendientes', () => {
  const abrir = () => 'abrir', marcar = () => 'marcar';
  const con = lib.trayMailMenuItems(3, abrir, marcar);
  assert.equal(con[0].l, 'Abrir Correo Admira');
  assert.equal(con[0].b, 1);
  assert.equal(con[0].fn, abrir);
  assert.equal(con[1].sep, 1);
  assert.equal(con[2].l, 'Marcar todo como leído (3)');
  assert.equal(con[2].dis, false);
  assert.equal(con[2].fn, marcar);
  const sin = lib.trayMailMenuItems(0, abrir, marcar);
  assert.equal(sin[2].l, 'Marcar todo como leído');
  assert.equal(sin[2].dis, true);
});

test('el icono #trayMail y la lista de mensajes enganchan el menú', () => {
  assert.match(html, /qs\('#trayMail'\)\.addEventListener\('contextmenu'/);
  assert.match(html, /popMenu\(trayMailMenuItems\(unread,/);
  assert.match(html, /function mailMarcarTodo\(\)\{\s*var n=marcarTodoLeido\(MAILS, guardarLeido\);\s*updateTrayMail\(\);/);
  assert.match(html, /\{l:'Marcar todo como leído',dis:!MAILS\.some\(/);
  // el clic simple sigue abriendo el correo
  assert.match(html, /qs\('#trayMail'\)\.addEventListener\('click',function\(\)\{ openMail\(false\); \}\);/);
});
