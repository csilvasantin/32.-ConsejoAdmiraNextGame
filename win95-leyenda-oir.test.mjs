import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('./windows95/index.html', import.meta.url), 'utf8');
const bloque = html.slice(html.indexOf('var SS_OIR='), html.indexOf('function ssLeyHora'));
const hablar = html.slice(html.indexOf('function ssLeyHablar('), html.indexOf('function ssOirDecir('));

test('leyendas mudas por defecto: la frase arranca en modo texto y solo habla si el ratón está encima', () => {
  assert.match(hablar, /if\(lt\) ssBocaEmpezar\(lt,B\.MS_UNIDAD,'texto'\);/);
  assert.match(hablar, /if\(SS_OIR\.encima\) ssOirDecir\(F\);/);
  assert.doesNotMatch(hablar, /synth\.speak/);
  assert.match(bloque, /synth\.speak\(u\);/);
});

test('aviso para oír y zona amplia sobre retrato y nombre', () => {
  assert.match(html, /id="ssLeyOir">🔊 pon el ratón aquí para oírme</);
  assert.match(bloque, /haz clic en el nombre para oírme/);
  assert.match(bloque, /function ssOirZona\(x,y\)/);
  assert.match(html, /#ssLey\.oir-zona-cursor \.ss-tv-tapa\{cursor:pointer\}/);
});

test('el ratón no quita el protector de leyenda dentro de la zona; fuera, solo si se aleja', () => {
  assert.match(html, /now\(\)-SS\.since>800&&!ssOirEntrada\(e\)\) ssStop\(\);/);
  assert.match(bloque, /if\(dentro\)\{ ssOirEntrar\(\); ssOirSalio=0; return true; \}/);
  assert.match(bloque, /ssOirDistZona\(e\.clientX,e\.clientY\)<ssOirDistZona\(prev\.x,prev\.y\)-1\) return true;/);
  assert.match(bloque, /ssOirSalio && performance\.now\(\)-ssOirSalio<1500/);
  assert.match(bloque, /return SS_OIR\.camino<=160;/);
});

test('clic en el nombre desbloquea el sonido y se recuerda en la sesión; al salir de la zona vuelve a mudo', () => {
  assert.match(bloque, /sessionStorage\.setItem\('admira-win95-leyenda-oir','1'\)/);
  assert.match(bloque, /ssOirMarcarDesbloqueado\(\);/);
  assert.match(bloque, /function ssOirSalir\(\)\{[\s\S]*ssOirCallar\(\)/);
  assert.match(bloque, /F\.seguirMudo/);
  assert.doesNotMatch(bloque, /api\/consejo\/tts|AdmiraVoces\.speak/);
});
