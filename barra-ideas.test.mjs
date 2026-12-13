// Carlos, 13-12-2026 14:50: barra de Previos de admira.live: «Escritorio» → «Ideas»; fuera «Pong» y «Actualizar».
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const leer = f => readFileSync(new URL(f, import.meta.url), 'utf8');
test('la barra de Previos dice «Ideas» y ya no tiene «Pong» ni «Actualizar»', () => {
  const cp = leer('./council-preview.js'), gb = leer('./council-grokbot.js'), html = leer('./index.html');
  assert.match(cp, /data-view="desktop">Ideas<\/button>/);
  assert.doesNotMatch(cp, />Escritorio<\/button>/);
  assert.doesNotMatch(cp, />Pong<\/button>/);
  assert.doesNotMatch(gb, /data-chat-refresh>Actualizar/);
  assert.match(gb, /if\(\$\('\[data-chat-refresh\]'\)\)/, 'el manejador no rompe si falta el botón');
  assert.match(gb, /pollTimer=setTimeout\(\(\)=>\{pollTimer=null;return refresh\(\{restore:false\}\);\},3000\)/, 'el chat sigue refrescándose solo cada 3 s');
  assert.match(html, /council-grokbot\.js\?v=20261213-barra-ideas/);
  assert.match(html, /council-preview\.js\?v=20261213-previos-ideas/);
});
