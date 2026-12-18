// Interfaz del modo «Voz: Real / Robot» (12-dic-2026): /voces, Win95 (Propiedades de Pantalla y volumen) y protector.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const voces = readFileSync(new URL('./voces/index.html', import.meta.url), 'utf8');
const win = readFileSync(new URL('./windows95/index.html', import.meta.url), 'utf8');

test('/voces: selector global y selector por consejero, conectados a AdmiraVoces', () => {
  assert.match(voces, /<select id="modoGlobal"/);
  assert.match(voces, /<option value="real">Real/);
  assert.match(voces, /<option value="robot">Robot/);
  assert.match(voces, /V\.setModoGlobal\(e\.target\.value\)/);
  assert.match(voces, /class="msel"/);
  assert.match(voces, /V\.setModoDe\(c\.persona, msel\.value\)/);
  assert.match(voces, /<option value="">Como el global<\/option>/);
  assert.match(voces, /\$\("modoGlobal"\)\.value = V\.modoGlobal\(\)/);
});

test('Win95: selector en Propiedades de Pantalla y atajo en el volumen; mismas claves de localStorage', () => {
  assert.match(win, /<select id="dispVoz"/);
  assert.match(win, /id="vvozL"[^>]*>Voz: <b id="vvoz">Real<\/b>/);
  assert.match(win, /localStorage\.getItem\('admira_voz_modo'\)==='robot'/);
  assert.match(win, /localStorage\.setItem\('admira_voz_modo','robot'\)/);
  assert.match(win, /localStorage\.removeItem\('admira_voz_modo'\)/);
  assert.match(win, /qs\('#vvozL'\)\.addEventListener\('click'/);
  assert.match(win, /vozModoUi\(\);\s*DISP\.dirty=false;/);
});

test('protector: onstart con la duración del audio (Real) y onboundary (Robot); cortar con ssVozParar en callar, flechas, auto y parada', () => {
  // 18-dic-2026: Real escala la frase a la duración real del audio con el motor compartido Cartoon Cel
  assert.match(win, /ssBocaEmpezar\(F\.frase,dur\|\|Math\.max\(600, ssBocaDuracion\(F\.frase\)\/rate\),grok\?'voz\+duracion':'voz',0\);/);
  assert.match(win, /dur=grok&&info\.duracionMs>0\?info\.duracionMs:0/);
  const ley = win.slice(win.indexOf('function ssOirCallar'), win.indexOf('/* Zona para oír'));
  assert.match(ley, /ssVozParar\(\)/);
  const ir = win.slice(win.indexOf('function ssLeyIr'), win.indexOf('var SS_AUTO'));
  assert.match(ir, /ssVozParar\(\)/);
  const stop = win.slice(win.indexOf('function ssStopLey'), win.indexOf('function ssStart(){'));
  assert.match(stop, /ssVozParar\(\)/);
  assert.match(win, /consejeros-voces\.js\?v=20261212-voz-modo/);
});
