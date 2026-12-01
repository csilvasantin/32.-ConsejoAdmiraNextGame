import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(raiz, 'windows95/index.html'), 'utf8');

test('el logo del fondo es el de r430 (nube + cuadraditos + AdmiraNeXT Admira 95)', () => {
  const i = html.indexOf('function logoSVG');
  assert.ok(i > 0);
  const fn = html.slice(i, html.indexOf('\nvar TP=', i));
  assert.match(fn, /icons\/admira-nube\.png/);
  assert.match(fn, /viewBox="0 0 300 210"/);
  assert.match(fn, /AdmiraNeXT/);
  assert.match(fn, />Admira</);
  assert.match(fn, />95</);
  assert.match(fn, /x="152" y="26" width="88" height="88"/);
  assert.match(fn, /#3d5c28/);
  assert.match(fn, /var s=3\+c\*1\.05, x=34\+c\*14\.5/);
  assert.doesNotMatch(html, /win95-logo-lib/);
  assert.doesNotMatch(html, /admira95-logo\.svg/);
  assert.doesNotMatch(fn, /Win95Logo/);
});

test('el arte del fondo queda centrado y conserva el tamaño 200×140', () => {
  assert.match(html, /#wall \.art\{[^}]*left:\s*50%/);
  assert.match(html, /#wall \.art\{[^}]*top:\s*50%/);
  assert.match(html, /#wall \.art\{[^}]*translate\(-50%,\s*-50%\)/);
  assert.match(html, /#wall \.art\{[^}]*width:\s*200px/);
  assert.match(html, /#wall \.art\{[^}]*height:\s*140px/);
  assert.doesNotMatch(html, /#wall \.art\{[^}]*left:\s*236px/);
  assert.doesNotMatch(html, /56cqmin/);
});
