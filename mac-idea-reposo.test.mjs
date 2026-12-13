import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

/* 12-dic-2026 · «no veo la playlist #idea»: con un consejero elegido (pestaña Escritorio de Previos, Examinar…) el Mac pasa a
   modo 'remote' y, sin captura viva, solo enseñaba una placa/site en blanco que tapaba el player de #idea. */
const rd = (p) => readFileSync(new URL('./' + p, import.meta.url), 'utf8');
const mac = rd('assets/mac-hoy.js');
const proy = rd('assets/mac-proyecto.js');
const html = rd('index.html');

test('mac-hoy: el escritorio remoto sin imagen (placa «sin actividad»/«sin captura») vuelve a ser el player de #idea', () => {
  assert.match(mac, /let remoteSinImagen = false;/);
  assert.match(mac, /export function remotoEnReposo\(\) \{ return modo === 'remote' && remoteSinImagen; \}/);
  // aplicarModo: en reposo la pantalla lleva modo-idea además de modo-remote, y la imagen remota se oculta
  assert.match(mac, /m === modo \|\| \(m === 'idea' && reposo\)/);
  assert.match(mac, /img\.style\.display = modo === 'remote' && !reposo \? 'block' : 'none'/);
  assert.match(mac, /if \(modo !== 'remote'\) remoteSinImagen = false;/);
  // showIdle marca la placa como reposo; showUrl lo propaga y la placa no tapa el vídeo
  assert.match(mac, /capturedAt: Date\.now\(\), reposo: true \}\);/);
  assert.match(mac, /fijarRemotoSinImagen\(root, !!meta\?\.reposo\);/);
  assert.match(mac, /img\.style\.display = meta\?\.reposo \? 'none' : 'block'/);
  // la captura real quita el reposo; el evento de modo lo anuncia
  assert.match(mac, /emitScreen\(root,'mac-screen-mode',\{mode:modo,persona:remotePersona,reposo\}\)/);
  assert.match(mac, /remotoEnReposo, MAC_EN_MESA, [^\n]*ideas:/);
});

test('mac-hoy: el player de #idea corre cuando la pantalla lleva modo-idea (también en reposo remoto)', async () => {
  const idea = rd('assets/mac-idea.js');
  assert.match(mac, /st\.classList\.contains\('modo-idea'\)/);
  assert.match(idea, /hayModoIdea\(pl\)/);
});

test('mac-proyecto: la capa del site llegada «sola» se aparta en reposo; la pedida con Examinar/MAC 1984 no', () => {
  assert.match(proy, /function aplicaPausa\(\)/);
  assert.match(proy, /el\.classList\.toggle\('en-pausa', reposo && el\.dataset\.origen === 'implicito'\)/);
  assert.match(proy, /el\.dataset\.origen = opts\.origen === 'implicito' \? 'implicito' : 'explicito';/);
  assert.match(proy, /show\(d\.persona, \{ origen: 'implicito' \}\)/);
  assert.match(proy, /show\(p, \{ origen: layer\.dataset\.origen \}\)/);
});

test('index.html: CSS de la capa en pausa y cache-bust de los dos scripts', () => {
  assert.match(html, /\.mac-proyecto\.en-pausa, \.mac-proyecto\.on\.en-pausa \{ display: none; \}/);
  assert.match(html, /\.mac-hoy-prop\.on:has\(\.mac-proyecto\.on:not\(\.en-pausa\)\) \.mac-hoy-glass \{/);
  assert.doesNotMatch(html, /:has\(\.mac-proyecto\.on\) \.mac-hoy-glass/);
  assert.match(html, /assets\/mac-hoy\.js\?v=20261213-tags-arrastra/);
  assert.match(html, /assets\/mac-proyecto\.js\?v=20261213-tags-arrastra/);
});
