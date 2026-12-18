import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('./windows95/index.html', import.meta.url), 'utf8');
const bloque = html.slice(html.indexOf('var SS_OIR='), html.indexOf('function ssLeyHora'));
const hablar = html.slice(html.indexOf('function ssLeyHablar('), html.indexOf('function ssOirDecir('));

test('leyendas mudas por defecto: la frase arranca en modo texto y solo habla si el ratón está encima', () => {
  // 18-dic-2026: lip-sync Cartoon Cel compartido (admira-labios.js) en vez de win95-boca-lib
  assert.match(hablar, /ssBocaEmpezar\(frase,estim,'texto',0\);/);
  assert.match(hablar, /if\(SS_OIR\.encima\) ssOirDecir\(F\);/);
  assert.doesNotMatch(hablar, /V\.speak|synth\.speak/);
  assert.match(bloque, /V\.speak\(F\.ley\.voz,F\.frase,opts\)/);   // 12-dic: por AdmiraVoces (Real/Robot), no speechSynthesis directo
  assert.doesNotMatch(bloque, /new SpeechSynthesisUtterance|synth\.speak/);
});

test('aviso para oír y zona amplia sobre retrato y nombre', () => {
  assert.match(html, /id="ssLeyOir">🔊 pon el ratón aquí para oírme</);
  assert.match(bloque, /haz clic en el nombre para oírme/);
  assert.match(bloque, /function ssOirZona\(x,y\)/);
  assert.match(html, /#ssLey\.oir-zona-cursor \.ss-tv-tapa\{cursor:pointer\}/);
});

test('el ratón no quita el protector de leyenda (t31u: hace falta para llegar a las flechas); clic o tecla sí, siempre', () => {
  assert.match(html, /now\(\)-SS\.since>800&&!ssOirEntrada\(e\)\) ssStop\(\);/);
  assert.match(bloque, /if\(dentro\) ssOirEntrar\(\); else ssOirSalir\(\);[\s\S]*?return true;/);
  assert.doesNotMatch(bloque, /return SS_OIR\.camino<=160;/);
  assert.match(bloque, /if\(ssOirZona\(e\.clientX,e\.clientY\)\) ssOirMarcarDesbloqueado\(\);\s*return false;/);
});

test('clic en el nombre desbloquea el sonido (y quita el protector) y se recuerda en la sesión; al salir de la zona vuelve a mudo', () => {
  assert.match(bloque, /sessionStorage\.setItem\('admira-win95-leyenda-oir','1'\)/);
  assert.match(bloque, /ssOirMarcarDesbloqueado\(\);/);
  assert.match(bloque, /function ssOirSalir\(\)\{[\s\S]*ssOirCallar\(\)/);
  assert.match(bloque, /F\.seguirMudo/);
  assert.match(bloque, /modo=V&&V\.modoDe\?V\.modoDe\(F\.ley\.voz\):'real'/);   // por defecto Real
  assert.match(bloque, /opts=\{\s*modo:modo,/);
});
