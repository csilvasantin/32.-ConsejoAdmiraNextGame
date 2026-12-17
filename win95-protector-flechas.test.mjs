import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LEYENDAS_PROTECTOR, leyendaVecina, flechaEn, FLECHA, ESPERA_FLECHA_MS } from './win95-protector-consejeros-lib.mjs';

const html = readFileSync(new URL('./windows95/index.html', import.meta.url), 'utf8');
const fl = html.slice(html.indexOf('var SS_FL='), html.indexOf('function ssLeyHora'));
const ids = LEYENDAS_PROTECTOR.map((l) => l.id);

test('flechas: 5 s de espera y leyenda vecina dando la vuelta a la lista', () => {
  assert.equal(ESPERA_FLECHA_MS, 5000);
  assert.equal(leyendaVecina('jobs', 1).id, ids[1]);
  assert.equal(leyendaVecina('leyenda-jobs', -1).id, ids[ids.length - 1]);
  assert.equal(leyendaVecina(ids[ids.length - 1], 1).id, ids[0]);
  assert.equal(leyendaVecina('lucas', -1).id, ids[ids.length - 2]);
  assert.equal(leyendaVecina('desconocida', 1).id, ids[1]);
  // Recorrer la lista entera con la flecha derecha pasa por todas y vuelve a la primera.
  let id = ids[0]; const vistos = [];
  for (let i = 0; i < ids.length; i++) { id = leyendaVecina(id, 1).id; vistos.push(id); }
  assert.deepEqual(vistos.sort(), [...ids].sort());
  assert.equal(id, ids[0]);
});

test('flechas: la zona del ratón está a cada borde y a la altura del retrato', () => {
  const W = 1024, H = 768, cy = H * FLECHA.centroPct;
  assert.equal(flechaEn(20, cy, W, H), 'izq');
  assert.equal(flechaEn(W - 20, cy, W, H), 'der');
  assert.equal(flechaEn(W / 2, cy, W, H), null);              // el retrato no es flecha
  assert.equal(flechaEn(20, H - 20, W, H), null);              // misma columna, otra altura
  assert.equal(flechaEn(FLECHA.borde + FLECHA.ancho + FLECHA.margen + 5, cy, W, H), null);
  assert.equal(flechaEn(-5, cy, W, H), null);
});

test('Win95: dos flechas estilo Win95 dentro del protector, sin eventos propios y que parpadean', () => {
  assert.match(html, /id="ssLeyFlIzq" data-lado="izq"/);
  assert.match(html, /id="ssLeyFlDer" data-lado="der"/);
  assert.match(html, /#ssLey \.ley-flecha\{[^}]*pointer-events:none/);
  assert.match(html, /#ssLey \.ley-flecha\.blink\{[^}]*animation:leyFlBlink/);
  assert.match(html, /@keyframes leyFlBlink/);
  assert.match(html, /import \* as Win95ProtectorLey from '\/win95-protector-consejeros-lib\.mjs\?v=20261212-(flechas|auto)'/);
});

test('Win95: encima 5 s pasa al anterior/siguiente; salir antes cancela; seguir encima sigue pasando', () => {
  assert.match(fl, /SS_FL\.timer=setTimeout\(function\(\)\{ if\(SS_FL\.lado===lado\) ssLeyIr\(lado==='izq'\?-1:1\); \},ms\);/);
  assert.match(fl, /L\.ESPERA_FLECHA_MS\)\|\|5000/);
  assert.match(fl, /function ssFlCancelar\(\)\{\s*clearTimeout\(SS_FL\.timer\)/);
  assert.match(fl, /if\(lado\) ssFlEntrar\(lado\); else ssFlCancelar\(\);/);
  assert.match(fl, /L\.leyendaVecina\(SS_OIR\.ley\.id,delta\)/);
  assert.match(fl, /ssStartLey\(SS\.kind\);/);
  assert.match(fl, /if\(lado\) ssFlEntrar\(lado\);\s*\/\/ el ratón sigue encima/);
  // la voz de la leyenda anterior se corta y no toca la boca de la nueva
  assert.match(fl, /ssVozParar\(\);\s*clearTimeout\(SS_LEY\.timer\)/);
  assert.match(html, /function ssVozParar\(\)\{\s*try\{ if\(window\.AdmiraVoces&&window\.AdmiraVoces\.stop\) window\.AdmiraVoces\.stop\(\); \}catch\(_\)\{\}\s*try\{ if\(window\.speechSynthesis\) window\.speechSynthesis\.cancel\(\); \}catch\(_\)\{\}/);
  assert.match(fl, /F0\.voz=false; if\(F0\.pararReloj\) F0\.pararReloj\(\)/);
  // el protector que se apaga cancela la cuenta atrás
  assert.match(html, /function ssStopLey\(\)\{\s*ssFlCancelar\(\);/);
  assert.match(html, /var tok=\+\+SS_LEY\.tok; SS\.ley=true; ssFlCancelar\(\);/);
});

test('Win95: mover o pasar el ratón no quita el protector de leyenda; clic, toque o tecla lo quitan SIEMPRE', () => {
  const ent = fl.slice(fl.indexOf('function ssOirEntrada'));
  // pointermove (ratón): siempre true = no quitar
  assert.match(ent, /if\(e\.type==='pointermove'\)\{[\s\S]*?if\(dentro\) ssOirEntrar\(\); else ssOirSalir\(\);[\s\S]*?return true;\s*\}/);
  assert.doesNotMatch(ent, /camino/);
  // clic / toque: nunca devuelve true, ni dentro de la zona del nombre ni sobre las flechas
  const down = ent.slice(ent.indexOf("e.type==='pointerdown'"));
  assert.match(down, /ssOirMarcarDesbloqueado\(\);\s*return false;/);
  assert.doesNotMatch(down.split('return false;   /* teclas')[0], /return true/);
  assert.match(ent, /return false;\s*\/\* teclas y rueda: lo quitan como siempre \*\//);
  // el gancho general sigue quitando el protector cuando ssOirEntrada dice false
  assert.match(html, /now\(\)-SS\.since>800&&!ssOirEntrada\(e\)\) ssStop\(\);/);
  assert.match(html, /\['pointerdown','pointermove','keydown','wheel','touchstart'\]\.forEach/);
  // un toque con el dedo en movimiento también lo quita
  assert.match(ent, /if\(e\.pointerType==='touch'\) return false;/);
});
