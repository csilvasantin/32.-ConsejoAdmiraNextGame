import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { SAVERS, saverPorId, normalizarSs } from './win95-pantalla-lib.mjs';
import { LEYENDAS_PROTECTOR, leyendaPorSaver, urlBandeja, guion, fraseHecho, cuando, lineaLimpia } from './win95-protector-consejeros-lib.mjs';
import { CONSEJEROS as SILLAS } from './consejo-sillas-lib.mjs';

const html = readFileSync(new URL('./windows95/index.html', import.meta.url), 'utf8');
const voces = readFileSync(new URL('./consejeros-voces.js', import.meta.url), 'utf8');
const AHORA = Date.UTC(2026, 11, 12, 6, 30) / 1000; // 12-dic 07:30 en Madrid
const S = (h, m, dia = 12) => Date.UTC(2026, 11, dia, h - 1, m) / 1000; // hora de Madrid (UTC+1)

test('un protector por cada leyenda con retrato; ningún coetáneo', () => {
  const leyendas = SILLAS.map((s) => s.leyendas).filter(Boolean);
  const coetaneos = SILLAS.map((s) => s.coetaneos).filter(Boolean);
  for (const l of LEYENDAS_PROTECTOR) {
    assert.ok(leyendas.includes(l.nombre), l.nombre + ' es leyenda');
    assert.ok(!coetaneos.includes(l.nombre));
    assert.ok(existsSync(new URL('.' + l.img, import.meta.url)), 'retrato ' + l.img);
    assert.ok(SAVERS.some((s) => s.id === 'leyenda-' + l.id), 'protector ' + l.id);
    assert.match(html, new RegExp('<option value="leyenda-' + l.id + '">Leyenda · ' + l.nombre + '</option>'));
    assert.match(voces, new RegExp('persona: "' + l.voz + '"'), 'casting de voz ' + l.voz);
    assert.equal(leyendaPorSaver('leyenda-' + l.id), l);
    assert.equal(normalizarSs({ id: 'leyenda-' + l.id }).id, 'leyenda-' + l.id);
  }
  assert.deepEqual(LEYENDAS_PROTECTOR.map((l) => l.id), ['jobs', 'wozniak', 'buffett', 'disney', 'rams', 'lucas']);
  assert.equal(leyendaPorSaver('leyenda-lasseter'), null);
  assert.equal(saverPorId('admiratv').id, 'admiratv');
  assert.match(urlBandeja(LEYENDAS_PROTECTOR[1]), /^https:\/\/bot\.yokup\.com\/api\/public\/inbox\?persona=Wozniak$/);
});

test('frases en primera persona, sin jerga ni números de encargo', () => {
  assert.equal(fraseHecho('Parte del día y 3 mejoras Día a día · 12-dic-2026 (parte del 11-dic de 00:00 a 24:00)'), 'preparé el parte del día y tres mejoras para hoy');
  assert.equal(fraseHecho('3 mejoras Alsea para hoy 12-12-2026. Proponer a Carlos 3 mejoras a/b/c'), 'propuse tres mejoras para Alsea, para que Carlos elija');
  assert.equal(fraseHecho('3 mejoras AdmiraNeXT para hoy · 12-12-2026\n\nPropuesta diaria'), 'propuse tres mejoras para AdmiraNeXT, para que Carlos elija');
  assert.equal(fraseHecho('[chat-coetaneos] Carlos Silva → Steve Jobs · hilo compartido'), 'contesté a Carlos en el chat de admira.live');
  assert.match(fraseHecho('Arreglar el visor #8123 de https://x.admira.live/abc'), /^cerré el encargo «Arreglar el visor de»$/);
  assert.equal(fraseHecho('Acceso por ssh con la clave del Mac'), '');
  assert.equal(lineaLimpia('[entrega] equipo=x\nHola mundo. Segunda frase'), 'Hola mundo');
});

test('cuándo: hoy, ayer o fecha en hora de Madrid', () => {
  assert.equal(cuando(S(0, 18), AHORA), 'hoy a las 00:18');
  assert.equal(cuando(S(23, 5, 11), AHORA), 'ayer a las 23:05');
  assert.equal(cuando(S(10, 0, 9), AHORA), 'el 9 de diciembre');
});

test('guion: lo último cerrado con su momento, lo anterior y lo que tiene en marcha', () => {
  const woz = LEYENDAS_PROTECTOR[1];
  const items = [
    { id: 3, status: 'done', ts: S(0, 7), done_at: S(0, 8), text: '3 mejoras Alsea para hoy 12-12-2026. Proponer' },
    { id: 2, status: 'in_progress', ts: S(9, 58, 10), text: 'Woz: Carlos lo decidió hoy 10-dic a las 09:58. Son dos arreglos' },
    { id: 1, status: 'done', ts: S(1, 0, 11), done_at: S(1, 0, 11), text: 'Petición de Carlos : «mejorar win95 para que vaya fino»' },
  ];
  const g = guion(woz, items, null, AHORA);
  assert.equal(g.frases[0], 'Hola, soy Steve Wozniak, director de tecnología del Consejo de Leyendas.');
  assert.equal(g.frases[1], 'Hoy a las 00:08 propuse tres mejoras para Alsea, para que Carlos elija.');
  assert.equal(g.frases[2], 'Antes, ayer a las 01:00, atendí una petición directa de Carlos: «mejorar win95 para que vaya fino».');
  assert.equal(g.frases[3], 'Y tengo en marcha un encargo que me llegó el 10 de diciembre.');
  assert.doesNotMatch(g.texto, /#\d|8187|in_progress/);
});

test('guion: sin nada nuevo hoy lo dice; sin encargos o sin datos no inventa', () => {
  const jobs = LEYENDAS_PROTECTOR[0];
  const viejo = guion(jobs, [{ id: 1, status: 'done', ts: S(0, 18, 10), done_at: S(0, 19, 10), text: 'Parte del día y 3 mejoras Día a día' }], null, AHORA);
  assert.equal(viejo.frases[1], 'Hoy no he cerrado nada nuevo.');
  assert.equal(viejo.frases[2], 'El 10 de diciembre preparé el parte del día y tres mejoras para hoy.');
  const vacio = guion(LEYENDAS_PROTECTOR[2], [], null, AHORA);
  assert.match(vacio.texto, /Todavía no tengo encargos registrados en admira\.live/);
  const sin = guion(jobs, null, null, AHORA);
  assert.equal(sin.fuente, 'sin-datos');
  assert.match(sin.texto, /no puedo leer mi bandeja/);
});

test('Win95: el protector de leyenda se arranca, se para, habla con la voz del navegador y siempre subtitula', () => {
  assert.match(html, /<div id="ssLey" aria-hidden="true">/);
  assert.match(html, /id="ssLeySub" aria-live="polite"/);
  assert.match(html, /else if\(String\(kind\)\.indexOf\('leyenda-'\)===0\) ssStartLey\(kind\);/);
  assert.match(html, /if\(SS\.ley\) ssStopLey\(\);/);
  assert.match(html, /V\.speak\(F\.ley\.voz,F\.frase,opts\)/);   // t1579u: la voz solo suena al pasar el ratón o hacer clic en el nombre; 12-dic: vía AdmiraVoces (Real/Robot)
  assert.doesNotMatch(html.slice(html.indexOf('var SS_LEY='), html.indexOf('function ssStart(){')), /new SpeechSynthesisUtterance|synth\.speak/);
  assert.match(html, /import \* as Win95ProtectorLey from '\/win95-protector-consejeros-lib\.mjs/);
  assert.match(html, /#ssLey \.ss-tv-tapa,#ssTv \.ss-tv-tapa\{/);
});
