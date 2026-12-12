import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { LEYENDAS_PROTECTOR, ESPERA_AUTO_MS, leyendaVecina } from './win95-protector-consejeros-lib.mjs';
import { BOCAS, LADO, pintarBoca } from './win95-boca-lib.mjs';

const html = readFileSync(new URL('./windows95/index.html', import.meta.url), 'utf8');
const auto = html.slice(html.indexOf('var SS_AUTO='), html.indexOf('/* Entrada del ratón y del teclado mientras hay un protector de leyenda.'));
const entrada = html.slice(html.indexOf('function ssOirEntrada(e){'), html.indexOf('function ssLeyHora()'));

/** Réplica del temporizador de la página (ssAutoRearmar) para probarlo con relojes simulados. */
function crearAuto(avanzar, ms = ESPERA_AUTO_MS) {
  let t = 0;
  return {
    rearmar() { clearTimeout(t); t = setTimeout(() => { t = 0; avanzar(); this.rearmar(); }, ms); },
    parar() { clearTimeout(t); t = 0; },
  };
}

test('avance solo: 60 s sin tocar pasa a la siguiente leyenda, y sigue cada 60 s dando la vuelta', () => {
  assert.equal(ESPERA_AUTO_MS, 60000);
  mock.timers.enable({ apis: ['setTimeout'] });
  try {
    const ids = LEYENDAS_PROTECTOR.map((l) => l.id);
    let actual = ids[0]; const vistos = [];
    const a = crearAuto(() => { actual = leyendaVecina(actual, 1).id; vistos.push(actual); });
    a.rearmar();
    mock.timers.tick(59999);
    assert.deepEqual(vistos, []);
    mock.timers.tick(1);
    assert.deepEqual(vistos, [ids[1]]);
    for (let i = 0; i < ids.length; i++) mock.timers.tick(60000);
    assert.equal(vistos.length, 1 + ids.length);
    assert.equal(actual, ids[1]);          // vuelta completa
    a.parar();
    mock.timers.tick(600000);
    assert.equal(vistos.length, 1 + ids.length);   // parado: no avanza
  } finally { mock.timers.reset(); }
});

test('avance solo: mover el ratón vuelve a contar los 60 s', () => {
  mock.timers.enable({ apis: ['setTimeout'] });
  try {
    let n = 0;
    const a = crearAuto(() => { n++; });
    a.rearmar();
    mock.timers.tick(50000);
    a.rearmar();                            // movimiento del ratón
    mock.timers.tick(50000);
    assert.equal(n, 0);                     // 100 s desde el inicio, pero 50 s desde el movimiento
    mock.timers.tick(10000);
    assert.equal(n, 1);
    mock.timers.tick(60000);
    assert.equal(n, 2);
  } finally { mock.timers.reset(); }
});

test('Win95: el avance solo se arma al mostrar cada leyenda, se reinicia al mover el ratón y se para al quitar el protector', () => {
  assert.match(auto, /var L=ssLeyLib\(\), ms=\(L&&L\.ESPERA_AUTO_MS\)\|\|60000;/);
  assert.match(auto, /ssLeyIr\(1\);/);                         // siguiente, cortando la voz como las flechas
  assert.match(html, /ssLeyRonda\(ley,tok\);\s*ssAutoRearmar\(\);/);
  assert.match(entrada, /ssAutoRearmar\(\);\s*\/\/ t32u/);
  assert.match(html, /function ssStopLey\(\)\{\s*ssFlCancelar\(\); ssAutoParar\(\);/);
  // clic y tecla siguen quitando el protector
  assert.match(entrada, /return false;\s*\/\* teclas y rueda: lo quitan como siempre \*\//);
  // las flechas siguen con sus 5 s
  assert.match(html, /L\.ESPERA_FLECHA_MS\)\|\|5000/);
});

test('retratos del protector reencuadrados: 256×256 propios, sin tocar los medallones de la Demo Ventiladores', async () => {
  assert.equal(LADO, 256);
  for (const l of LEYENDAS_PROTECTOR) {
    assert.match(l.img, /^\/assets\/protector-leyendas\/[a-z-]+\.png$/);
    const u = new URL('.' + l.img, import.meta.url);
    assert.ok(existsSync(u), l.img);
    const b = readFileSync(u);
    assert.equal(b.readUInt32BE(16), 256, l.img + ' ancho');
    assert.equal(b.readUInt32BE(20), 256, l.img + ' alto');
    const boca = BOCAS[l.id];
    assert.ok(boca.cy > 120 && boca.cy < 170, 'boca de ' + l.id + ' en la cara reencuadrada');
  }
  assert.match(html, /<canvas id="ssLeyCv" width="256" height="256"/);
  // pintarBoca usa el tamaño real del lienzo
  const llamadas = [];
  const ctx = { canvas: { width: 256 }, clearRect() {}, drawImage: (...a) => llamadas.push(a), fillRect() {}, save() {}, restore() {}, beginPath() {}, ellipse() {}, clip() {} };
  pintarBoca(ctx, {}, BOCAS.jobs, 'X', {});
  assert.deepEqual(llamadas[0].slice(1), [0, 0, 256, 256]);
});
