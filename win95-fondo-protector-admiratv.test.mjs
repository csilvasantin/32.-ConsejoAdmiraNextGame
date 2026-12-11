import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SAVERS, saverPorId, normalizarSs } from './win95-pantalla-lib.mjs';

const html = readFileSync(new URL('./windows95/index.html', import.meta.url), 'utf8');

test('Propiedades de pantalla ofrece Centrado, Mosaico y Expandido y guarda la elección', () => {
  assert.match(html, /<select id="dispFondo"/);
  for (const [v, t] of [['centrado', 'Centrado'], ['mosaico', 'Mosaico'], ['expandido', 'Expandido']]) {
    assert.match(html, new RegExp(`<option value="${v}">${t}</option>`));
  }
  assert.match(html, /var FONDO_KEY='admira-win95-fondo';/);
  assert.match(html, /fondoGuardar\(fondoSeleccionado\(\)\); aplicarFondo\(fondoSeleccionado\(\)\);/);
  assert.match(html, /aplicarFondo\(fondoLeer\(\)\);/);   // se reaplica al arrancar
  assert.match(html, /#wall\.fondo-mosaico img,#wall\.fondo-mosaico \.art\{visibility:hidden\}/);
  assert.match(html, /wall\.style\.backgroundRepeat='repeat';/);
});

test('Protector «Player de admira.tv»: opción nueva, los demás siguen, URL real del canal de Win95', () => {
  assert.ok(SAVERS.some((s) => s.id === 'admiratv' && s.label === 'Player de admira.tv'));
  for (const id of ['none', 'admira', 'stars', 'mystify', 'bounce', 'mediaplayer', 'winamp']) assert.ok(SAVERS.some((s) => s.id === id), id);
  assert.equal(normalizarSs({ id: 'admiratv', waitMin: 3 }).id, 'admiratv');
  assert.equal(saverPorId('admiratv').label, 'Player de admira.tv');
  assert.match(html, /<option value="admiratv">Player de admira\.tv<\/option>/);
  assert.match(html, /<option value="winamp">Winamp<\/option>/);
  const canal = /channelUrl:'([^']+)'/.exec(html)[1];
  const tv = /var SS_TV_URL='([^']+)'/.exec(html)[1];
  assert.equal(tv, canal);
  assert.match(html, /else if\(kind==='admiratv'\) ssStartTv\(\);/);
  assert.match(html, /if\(SS\.tv\) ssStopTv\(\);/);
  assert.match(html, /#ssTv iframe\{[^}]*pointer-events:none/);   // el ratón llega a Win95 y sale del protector
});

test('ajustes r528: protector 16:9 que cubre la pantalla, vista previa con el modo de fondo, logotipo expandido', () => {
  assert.match(html, /function ssTvAjustar\(\)/);
  assert.match(html, /var w=Math\.max\(W, H\*16\/9\), h=w\*9\/16;/);
  assert.match(html, /#ssTv iframe\{[^}]*left:50%;top:50%/);
  assert.match(html, /dst\.classList\.toggle\('fondo-'\+x, wall\.classList\.contains\('fondo-'\+x\)\)/);
  assert.match(html, /#wall\.fondo-expandido \.art\{width:92%;height:92%/);
  assert.match(html, /id="dispw" class="win dlg" style="left:140px;top:8px/);
});
