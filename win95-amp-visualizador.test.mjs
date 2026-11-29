// node --test win95-amp-visualizador.test.mjs · #7858
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const html = readFileSync(new URL("./windows95/index.html", import.meta.url), "utf8");

test("#7858 un clic en la pantalla alterna espectro/osciloscopio, lo anuncia y lo recuerda", () => {
  assert.match(html, /qs\('#lcd'\)\.addEventListener\('click',toggleVizMode\)/);
  const fn = html.match(/function toggleVizMode\(\)\{[\s\S]*?\n\}/)[0];
  assert.match(fn, /VZ\.mode=VZ\.mode===VZ_MODE_BARS\?VZ_MODE_WAVE:VZ_MODE_BARS/);
  assert.match(fn, /localStorage\.setItem\(VZ_KEY/);
  assert.match(fn, /overrideMarq\('VIS: '/);
  assert.match(html, /localStorage\.getItem\(VZ_KEY\)==='wave'/);
  assert.match(html, /qs\('#lcd'\)\.style\.cursor='pointer'/);
});

test("#7858 el osciloscopio dispara en el cruce por cero ascendente", () => {
  const src = html.match(/function vizTrigger\(w,need\)\{[^\n]*\}/)[0];
  const vizTrigger = new Function(src + "; return vizTrigger;")();
  const w = new Uint8Array(1024);
  for (let i = 0; i < w.length; i++) w[i] = Math.round(128 + 100 * Math.sin((i - 37) * 2 * Math.PI / 64));
  const t = vizTrigger(w, 456);
  assert.ok(w[t - 1] < 128 && w[t] >= 128);
  assert.ok(t + 75 * 6 < w.length);
  assert.equal(vizTrigger(new Uint8Array(1024).fill(128), 456), 0);
  assert.match(html, /A\.wave\[trig\+x\*6\]/);
});

test("#7858 el osciloscopio amplía la música baja para que no salga plana", () => {
  const src = html.match(/function vizScopeGain\(w,from,need,prev\)\{[^\n]*\}/)[0];
  const g = new Function(src + "; return vizScopeGain;")();
  const quiet = new Uint8Array(1024).map((_, i) => Math.round(128 + 10 * Math.sin(i / 5)));
  let gain = 1; for (let k = 0; k < 30; k++) gain = g(quiet, 0, 456, gain);
  assert.ok(gain * 10 / 128 > 0.8 && gain * 10 / 128 <= 0.95, String(gain)); // ±10 → casi a tope
  const silent = new Uint8Array(1024).fill(128);
  let gs = 1; for (let k = 0; k < 30; k++) gs = g(silent, 0, 456, gs);
  assert.ok(gs <= 12); // el silencio no se dispara
  assert.match(html, /\(A\.wave\[trig\+x\*6\]-128\)\/128\*VZ\.gain/);
});
