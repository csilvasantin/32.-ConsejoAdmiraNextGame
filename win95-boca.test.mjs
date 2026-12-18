import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BOCAS, VISEMAS, visemasPalabra, lineaTiempo, visemaEn, palabraEnChar, duracionMs, visemaPorAmplitud, nuevoReloj, alinear, visemaReloj, MS_UNIDAD, pintarBoca } from './win95-boca-lib.mjs';
import { LEYENDAS_PROTECTOR } from './win95-protector-consejeros-lib.mjs';

const html = readFileSync(new URL('./windows95/index.html', import.meta.url), 'utf8');
const vs = (w) => visemasPalabra(w).map((s) => s.v).join(' ');

test('hay boca para cada leyenda, dentro del retrato y con al menos seis formas', () => {
  for (const l of LEYENDAS_PROTECTOR) {
    const b = BOCAS[l.id];
    assert.ok(b, 'boca de ' + l.id);
    assert.ok(b.cx > 40 && b.cx < 216 && b.cy > 80 && b.cy < 180 && b.w >= 16 && b.w <= 32, l.id);
  }
  for (const v of ['X', 'MBP', 'A', 'E', 'I', 'O', 'U', 'FV', 'C']) assert.ok(VISEMAS[v], v);
  assert.equal(VISEMAS.X.drop, 0);
  assert.ok(VISEMAS.A.drop > VISEMAS.I.drop);
  assert.ok(VISEMAS.O.ancho < VISEMAS.A.ancho);
});

test('español → visemas: vocales abiertas o redondas, m/b/p/v cerradas, f con dientes, h muda, qu y ch', () => {
  assert.equal(vs('mapa'), 'MBP A MBP A');
  assert.equal(vs('uno'), 'U C O');
  assert.equal(vs('foto'), 'FV O C O');
  assert.equal(vs('hola'), 'O C A');
  assert.equal(vs('queso'), 'C E C O');
  assert.equal(vs('Vida'), 'MBP I C A');
  assert.equal(vs('ño'), 'C O');
  assert.equal(vs('ya'), 'C A');
  assert.equal(vs('12'), 'U C O C O C', 'cifras leídas: uno dos');
  assert.deepEqual(visemasPalabra('—'), []);
});

test('línea de tiempo: palabras con su posición en el texto, pausas en comas y reposo al final', () => {
  const f = 'Hola, soy Steve Jobs.';
  const lt = lineaTiempo(f);
  assert.deepEqual(lt.palabras.map((p) => p.texto), ['Hola', 'soy', 'Steve', 'Jobs']);
  assert.deepEqual(lt.palabras.map((p) => p.i0), [0, 6, 10, 16]);
  assert.equal(visemaEn(lt, 0), 'O');
  const coma = lt.segs.find((s) => s.palabra === -1 && Math.abs(s.u1 - s.u0 - 2) < 1e-6);
  assert.ok(coma, 'pausa de la coma');
  assert.equal(visemaEn(lt, (coma.u0 + coma.u1) / 2), 'X');
  assert.equal(visemaEn(lt, lt.total + 1), 'X');
  assert.equal(visemaEn(lt, -1), 'X');
  for (let i = 1; i < lt.segs.length; i++) assert.ok(lt.segs[i].u0 >= lt.segs[i - 1].u1 - 1e-9, 'segmentos en orden');
  assert.equal(palabraEnChar(lt, 10), 2);
  assert.equal(palabraEnChar(lt, 12), 2);
  assert.equal(palabraEnChar(lt, 0), 0);
  const ms = duracionMs(lt);
  assert.ok(ms > 900 && ms < 3500, 'dura como se dice: ' + ms);
  assert.ok(Math.abs(duracionMs(lt, 2) - ms / 2) <= 1, "doble de rápido, la mitad");
});

test('reloj de voz: cada palabra anunciada por la voz realinea la boca y ajusta el ritmo', () => {
  const lt = lineaTiempo('Hola, soy Steve Jobs.');
  const r = nuevoReloj(lt, 1000);
  assert.equal(visemaReloj(r, 1000), 'O');
  assert.equal(visemaReloj(r, 1000, true), 'X');
  // la voz va más lenta: «Steve» llega a los 1600 ms
  alinear(r, 10, 1600);
  assert.equal(r.ultPal, 2);
  assert.equal(Math.round((1600 - r.t0) / r.msU * 100), Math.round(lt.palabras[2].u0 * 100));
  const msU = r.msU;
  alinear(r, 16, 2200);
  assert.notEqual(r.msU, msU, 'el ritmo se corrige con lo medido');
  assert.ok(r.msU > MS_UNIDAD, 'voz más lenta que lo estimado');
  assert.equal(visemaReloj(r, r.t0 + lt.palabras[3].u0 * r.msU + 1), 'C', 'empieza «Jobs»: consonante');
});

test('volumen de un audio → apertura de la boca', () => {
  assert.equal(visemaPorAmplitud(0), 'X');
  assert.equal(visemaPorAmplitud(0.08), 'C');
  assert.equal(visemaPorAmplitud(0.15), 'E');
  assert.equal(visemaPorAmplitud(0.5), 'A');
});

test('pintado: reposo deja el retrato tal cual; abrir baja la mandíbula y pinta el hueco y los dientes', () => {
  const ops = [];
  const ctx = new Proxy({}, { get: (_, k) => (k === 'imageSmoothingEnabled' ? false : (...a) => ops.push([k, ...a])), set: (o, k, v) => { ops.push(['set', k, v]); return true; } });
  pintarBoca(ctx, {}, BOCAS.jobs, 'X', {});
  assert.deepEqual(ops.map((o) => o[0]), ['set', 'clearRect', 'drawImage']);
  ops.length = 0;
  pintarBoca(ctx, {}, BOCAS.jobs, 'A', { hueco: '#100' });
  assert.ok(ops.some((o) => o[0] === 'ellipse'), 'óvalo de la mandíbula');
  assert.ok(ops.filter((o) => o[0] === 'drawImage').length === 2, 'retrato + mandíbula bajada');
  assert.ok(ops.some((o) => o[0] === 'set' && o[2] === '#e9dfcc'), 'dientes');
  assert.ok(ops.filter((o) => o[0] === 'fillRect').length >= 4, 'hueco fila a fila');
});

test('Win95: el retrato se pinta en un lienzo con boca, modos texto, voz por palabras y audio', () => {
  assert.match(html, /<canvas id="ssLeyCv" width="256" height="256"/);
  // 18-dic-2026 (Carlos, pt1354u): el salvapantallas usa el lip-sync compartido Cartoon Cel (assets/admira-labios.js), no el sistema antiguo
  assert.doesNotMatch(html, /import \* as Win95Boca/);
  assert.doesNotMatch(html, /window\.Win95Boca\s*=/);
  assert.match(html, /<script src="\/assets\/admira-labios\.js\?v=20261218-salvapantallas"><\/script>/);
  assert.match(html, /window\.ADMIRA_LABIOS\.protector\(cv,\{sway:0\}\)/);
  assert.match(html, /SS_BOCA\.P\.palabra\(e\.charIndex\)/);
  assert.match(html, /onboundary:function\(e\)\{/);   // modo Robot: la voz del navegador anuncia cada palabra
  assert.match(html, /'voz\+duracion'/);   // modo Real: la boca sigue la duración del audio de Grok
  assert.doesNotMatch(html, /SS_BOCA\.reloj/);
  assert.match(html, /ssBocaEmpezar\(frase,estim,'texto'/);
  assert.match(html, /P\.talk\(frase,\{lang:'es'/);
  assert.match(html, /createAnalyser\(\)/);
  assert.match(html, /ssBocaPreparar\(ley\);/);
  const bloque = html.slice(html.indexOf('var SS_BOCA='), html.indexOf('function ssLeyHora'));
  assert.doesNotMatch(bloque, /api\/consejo\/tts|AdmiraVoces\.speak/);
});
