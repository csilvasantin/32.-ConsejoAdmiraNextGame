// Ronda 5 (Carlos 28-nov): sin rótulo superior, texto de partículas legible, voz sintética tipo Deus,
// modo Deus con textos fuera y cara de agentes-trazo dentro de una semiesfera fija.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import {
  HIDEF_TIEMPOS, HIDEF_VOCES, elegirVoz, vozActiva, desfaseVoz, partirLineas, muestrearRejilla, tamTexto,
  agentesTrazo, anguloAgente, HIDEF_FRASE, HIDEF_FIRMA, fotogramaDensidad, fotogramaMuestra,
} from './win95-deus-hidef.mjs';
import { geometriaDeus, puasDeus, presupuestoAgentes, alturaFranjaTextos } from './win95-deus-scene.mjs';

const html = readFileSync(new URL('./windows95/index.html', import.meta.url), 'utf8');
const hidefSrc = readFileSync(new URL('./win95-deus-hidef.mjs', import.meta.url), 'utf8');
const sceneSrc = readFileSync(new URL('./win95-deus-scene.mjs', import.meta.url), 'utf8');
const medir = (px) => (s) => s.length * px; // ancho monoespaciado de prueba

test('sin rótulo superior: el HIDEF y el subtítulo quedan solo para lectores de pantalla, nunca arriba', () => {
  assert.match(html, /\.hidef-top,\.hidef-cap\{position:absolute!important;width:1px!important;height:1px!important;overflow:hidden!important;clip:rect\(0,0,0,0\)!important/);
  assert.doesNotMatch(html, /\.hidef-cap\{[^}]*top:calc/);
  assert.doesNotMatch(html, /\.hidef-top\{[^}]*top:8px/);
  // la indicación de salida es discreta, abajo, y solo al mover el ratón (o si hace falta activar la voz)
  assert.match(html, /\.hidef-form\{position:absolute;left:12px;right:12px;bottom:8px;[^}]*opacity:0/);
  assert.match(html, /\.deus-hidef\.hidef-mov \.hidef-form/);
  assert.match(hidefSrc, /<span class="hidef-hint">Esc para volver<\/span>/);
  assert.match(hidefSrc, /addL\(wrap, 'pointermove', \(\) => \{ wrap\.classList\.add\('hidef-mov'\)/);
});

test('saltos de línea: la firma se parte por la coma y la frase larga queda equilibrada', () => {
  assert.deepEqual(partirLineas(HIDEF_FIRMA, 400, medir(20), 2), ['John Von Neumann,', '1945']);
  assert.deepEqual(partirLineas(HIDEF_FIRMA, 1000, medir(20), 2), ['John Von Neumann, 1945']);
  const ls = partirLineas(HIDEF_FRASE, 700, medir(20), 4);
  assert.ok(ls.length <= 4, 'cabe en 4 líneas');
  assert.equal(ls.join(' '), HIDEF_FRASE.replace(/\s+/g, ' '));
  const anchos = ls.map((l) => l.length * 20);
  assert.ok(Math.max(...anchos) <= 700);
  assert.ok(Math.min(...anchos.slice(0, -1)) > 700 * 0.6, 'sin líneas cortas en medio');
});

test('ronda 6: la frase lleva coma tras monstruo y punto final; es la misma en partículas y en voz', () => {
  assert.match(HIDEF_FRASE, /monstruo, cuya/);
  assert.match(HIDEF_FRASE, /historia\.$/);
  assert.equal(HIDEF_FRASE, HIDEF_VOCES.frase.texto);
  assert.ok(!HIDEF_FRASE.includes('monstruo cuya'), 'la coma no falta');
});


test('texto legible: rejilla exacta sobre los trazos, punto nítido sin halo y sin jitter una vez formado', () => {
  const W = 10, H = 4, d = new Uint8ClampedArray(W * H * 4);
  for (let x = 2; x < 8; x++) d[(1 * W + x) * 4 + 3] = 255;
  const pts = muestrearRejilla(d, W, H, 1, 128);
  assert.equal(pts.length / 2, 6);
  for (let i = 0; i < pts.length; i += 2) { assert.equal(pts[i + 1], 1.5); assert.ok(pts[i] >= 2.5 && pts[i] <= 7.5); }
  assert.ok(tamTexto(1) >= 2 && tamTexto(1.5) > 2.4 && tamTexto(10) <= 4.5);
  assert.match(hidefSrc, /s\.tx\[i\] = pts\[p\]; s\.ty\[i\] = pts\[p \+ 1\];/, 'sin jitter de asignación');
  assert.match(hidefSrc, /s\.fase === 'rostro' \|\| s\.fase === 'voz'\), dA = dentro \? 1\.2 : 0;/, 'el texto verde no deriva');
  assert.doesNotMatch(hidefSrc, /gl\.uniform1f\(u\.size, 8\); gl\.uniform1f\(u\.alpha, 0\.06\)/, 'sin halo difuso que empaste');
  assert.match(hidefSrc, /u_nitido > 0\.5 \? \(r < 0\.2 \? 1\.0 : 0\.0\)/, 'borde de punto duro');
  assert.match(hidefSrc, /'700 ' \+ f \+ 'px/);
  assert.match(hidefSrc, /fill(Text)?\(ln, W \/ 2, top \+ i \* lh\)/);
});

test('voz sintética tipo Deus: arranca con la formación de la frase; la firma se lee en silencio', () => {
  assert.equal(HIDEF_VOCES.frase.inicio, HIDEF_TIEMPOS.frase);
  assert.equal(HIDEF_VOCES.firma, undefined, 'la firma ya no tiene voz');
  assert.ok(HIDEF_VOCES.frase.inicio + HIDEF_VOCES.frase.duracion * 1000 <= HIDEF_TIEMPOS.firma, 'la frase acaba antes de la firma');
  assert.equal(vozActiva(HIDEF_TIEMPOS.frase + 100), 'frase');
  assert.equal(vozActiva(HIDEF_TIEMPOS.firma + 100), null, 'sin voz en la firma; los truenos no bajan');
  assert.equal(vozActiva(HIDEF_TIEMPOS.voz + 100), null, 'el clip original no se toca');
  assert.equal(desfaseVoz('frase', HIDEF_TIEMPOS.frase + 50), 0);
  assert.equal(desfaseVoz('frase', HIDEF_TIEMPOS.frase + 2000), 2);
  assert.equal(desfaseVoz('firma', HIDEF_TIEMPOS.firma + 100), null);
  assert.equal(elegirVoz('frase', (m) => (/opus/.test(m) ? 'probably' : '')), '/windows95/media/deus-voz-frase.webm');
  assert.equal(elegirVoz('firma', () => 'probably'), null, 'no hay asset de voz para la firma');
  for (const e of ['webm', 'm4a', 'mp3']) {
    const sz = statSync(new URL('./windows95/media/deus-voz-frase.' + e, import.meta.url)).size;
    assert.ok(sz > 20000 && sz < 400000, 'frase.' + e);
  }
  // rama propia hacia Silencio (no por el analizador: no mueve boca), se lanza al entrar en la fase
  assert.match(hidefSrc, /s\.vgain = s\.actx\.createGain\(\); s\.vgain\.gain\.value = 1; s\.vgain\.connect\(s\.gain\);/);
  assert.match(hidefSrc, /createMediaElementSource\(v\)\.connect\(s\.vgain\)/);
  assert.match(hidefSrc, /if \(f === 'frase'\) tocarVoz\(f, s\.clk\);/);
  assert.doesNotMatch(hidefSrc, /tocarVoz\('firma'|tocarVoz\(f, s\.clk\).*firma/);
  assert.match(hidefSrc, /No es la voz de ningún actor/);
  // los truenos siguen y bajan mientras habla la voz
  assert.ok(HIDEF_VOCES.duckTruenos > 0 && HIDEF_VOCES.duckTruenos < 1);
  assert.match(hidefSrc, /const duck = vozActiva\(ms\) \? HIDEF_VOCES\.duckTruenos : 1;/);
});

test('agentes-robot en forma de trazo orientado siguiendo los contornos del rostro (hidef)', () => {
  assert.equal(agentesTrazo('rostro', true), true);
  assert.equal(agentesTrazo('voz', true), true);
  assert.equal(agentesTrazo('frase', true), false, 'el texto sigue siendo de puntos nítidos');
  assert.equal(agentesTrazo('rostro', false), false);
  const mapa = { gx: new Float32Array([1, 0]), gy: new Float32Array([0, 0]) };
  assert.ok(Math.abs(Math.abs(anguloAgente(mapa, 0, 0, 0)) - Math.PI / 2) < 1e-6, 'tangente al gradiente horizontal = vertical');
  // muestreo del fotograma devuelve ángulo
  const W = 40, H = 40, lum = new Float32Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) lum[y * W + x] = x > 20 ? 0.8 : 0.1;
  const pts = fotogramaMuestra(fotogramaDensidad(lum, W, H, { cx: 0.5, cy: 0.5, r: 0.45 }), 50, () => 0.5);
  assert.ok(pts.length === 50 && pts.every((q) => Number.isFinite(q.a)));
  assert.match(hidefSrc, /uniform float u_trazo;/);
  assert.match(hidefSrc, /attribute float a_ang;/);
  // micro-movimiento: la cara no pierde la referencia
  assert.match(hidefSrc, /const amp = s\.R \* \(0\.003 \+ 0\.003 \* wave \+ 0\.01 \* s\.env\);/);
});

test('modo Deus: semiesfera con anillo y púas fija y cara de muchísimos agentes; textos en su franja', () => {
  for (const [w, h] of [[1024, 756], [1280, 720], [640, 480], [800, 1200]]) {
    const uiH = alturaFranjaTextos(h);
    const usable = h - uiH - 6;
    const G = geometriaDeus(w, usable);
    assert.ok(G.cy + G.R * 1.16 <= usable * 0.70 - 8 - 26 + 1, 'el anillo no pisa Consejo ni la fila de agentes (' + w + 'x' + h + ')');
    assert.ok(G.cy - G.R * 1.16 >= -G.R * 0.2, 'la cara cabe arriba');
    assert.ok(uiH >= 52 && uiH <= 56, 'franja compacta (' + w + 'x' + h + ': ' + uiH + ')');
  }
  assert.deepEqual(puasDeus(), puasDeus(), 'púas deterministas: la estructura no se mueve');
  assert.equal(puasDeus().length, 96);
  assert.ok(presupuestoAgentes(1024, 756, false) >= 4000);
  assert.ok(presupuestoAgentes(1024, 756, true) < presupuestoAgentes(1024, 756, false));
  assert.match(sceneSrc, /state\.h = Math\.max\(160, fullH - state\.uiH\);/, 'el lienzo termina encima de la franja de textos');
  assert.match(sceneSrc, /ui\.style\.height = state\.uiH \+ 'px'/);
  assert.match(html, /\.deus-ui\{position:absolute;left:0;right:0;bottom:0;z-index:1;padding:8px 12px;background:#060402;/);
  assert.match(html, /\.deus-root > #deus-canvas\{bottom:auto\}/);
  assert.match(sceneSrc, /fotogramaMuestra\(fotogramaDensidad\(lum, SW, SH\)/, 'densidad del rostro real (fotograma publicado)');
  assert.match(sceneSrc, /if \(p\.kind === 'face' && state\.agentes\) continue;/);
  assert.match(sceneSrc, /state\.estructura = cv;/, 'estructura en caché (solo cambia al redimensionar)');
  assert.match(sceneSrc, /const t = state\.reduced \? 0 : state\.t;/, 'reduced-motion: agentes quietos');
});
