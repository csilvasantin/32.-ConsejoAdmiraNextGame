// Escenario de Admirito (13-12-2026 14:16): fila única Demo+Estilo, cara transparente y videoclip oficial de fondo.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const html = fs.readFileSync(new URL('./windows95/index.html', import.meta.url), 'utf8');
const css = (sel) => { const i = html.indexOf(sel); assert.ok(i >= 0, 'falta CSS ' + sel); return html.slice(i, html.indexOf('}', i) + 1); };
const bloque = html.slice(html.indexOf('var ASVIDEOS='), html.indexOf('var ASIST_ESTILOS='));

test('Demo, ▶, 🎙 y Estilo van en UNA sola fila (también al maximizar)', () => {
  const fila = html.slice(html.indexOf('<div class="asist-demos" id="asistDemos">'));
  const cierre = fila.indexOf('</span>\n      </div>');
  assert.ok(cierre > 0);
  const f = fila.slice(0, cierre);
  for (const id of ['asistDemoSel', 'asistDemoPlay', 'asistMic', 'asistEstilos', 'asistEstiloSel']) assert.match(f, new RegExp('id="' + id + '"'), id);
  assert.equal((html.match(/id="asistEstilos"/g) || []).length, 1, 'un solo contenedor de Estilo');
  assert.match(html, /left:420px;top:60px;width:340px;height:352px/, 'ventana más ancha y baja');
  assert.match(html, /#asistf\.max \.body>\*\{flex:none\}/, 'al maximizar ninguna fila se recorta');
  assert.match(html, /#asistf\.max \.body>\.asist-cara\{flex:1 1 0;min-height:60px\}/, 'la cara cede el sitio');
});

test('la cara de nube/vectorial pide fondo transparente y no hay caja ni giro de rectángulo', () => {
  assert.match(html, /return u\+'&transparent=1'/);
  assert.match(html, /fr\.setAttribute\('allowtransparency','true'\); fr\.style\.background='transparent'/);
  assert.match(html, /cara\.classList\.toggle\('transp'/);
  assert.match(css('#asistf .asist-cara.transp iframe{'), /background:transparent/);
  assert.match(css('#asistf.max .asist-cara.transp iframe{'), /box-shadow:none/);
  assert.match(css('#asistf.max .asist-cara:not(.transp) iframe{'), /animation:none/);
});

test('mapa pista → videoclip: solo IDs de 11 caracteres, sin repetir pistas, canales oficiales verificados con oEmbed', () => {
  const ctx = {}; vm.runInNewContext(bloque.slice(0, bloque.indexOf('function asClipDe')) + ';this.M=ASVIDEOS;', ctx);
  const claves = Object.keys(ctx.M);
  assert.equal(claves.length, 8);
  for (const k of claves) assert.match(ctx.M[k].yt, /^[\w-]{11}$/, k);
  assert.equal(ctx.M['1796560610898-6nkf07'].yt, 'Fe93CLbHjxQ', 'Ghostbusters · RayParkerJuniorVEVO');
  assert.equal(ctx.M['1795635853587-ci8r0t'].yt, 'p47fEXGabaY', "Livin' La Vida Loca · RickyMartinVEVO");
});

test('el videoclip: youtube-nocookie, mudo, bucle, sin controles; sin canción o sin vídeo → cortinas', () => {
  const u = bloque.slice(bloque.indexOf('function asClipUrl'), bloque.indexOf('function asClipEncajar'));
  for (const p of ['youtube-nocookie.com/embed/', 'autoplay=1', 'mute=1', 'controls=0', 'loop=1', 'playlist=', 'enablejsapi=1', '&start=']) assert.ok(u.includes(p), p);
  assert.match(bloque, /PL\.state==='play'/, 'solo con Winamp sonando');
  assert.match(bloque, /if\(!v\)\{ if\(c\) asClipQuitar\(\);[\s\S]{0,60}return; \}/, 'sin vídeo verificado: cortinas');
  assert.match(bloque, /w\.classList\.contains\('max'\)/, 'solo en el escenario maximizado');
  assert.match(bloque, /Math\.abs\(calc-e\)>3/, 'sincronía con la posición de Winamp');
  assert.match(bloque, /referrerpolicy','strict-origin-when-cross-origin'/, 'YouTube exige referrer');
  assert.match(html, /var old=qs\('iframe:not\(\.asist-clip\)',cara\)/, 'cambiar de estilo no borra el videoclip');
  assert.match(css('#asistf.max.con-clip .asist-cara iframe.asist-clip{'), /pointer-events:none/);
  assert.match(html, /asClipArrancar\(\);[\s\S]{0,260}var f=qs\('#asistf'\)/);
});
