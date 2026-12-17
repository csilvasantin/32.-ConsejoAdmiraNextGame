// Modo Teatro de Admirito (13-12-2026 14:58): pantalla completa, panel (canción / escucha en vivo / consejo), subtítulos y teclado.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { limpiarTituloCancion, enlacesLetra, demoVecina, listDemos } from './win95-demos-lib.mjs';
const html = fs.readFileSync(new URL('./windows95/index.html', import.meta.url), 'utf8');
const desde = (a, b) => html.slice(html.indexOf(a), html.indexOf(b, html.indexOf(a)));

test('lib: título limpio y enlaces a la letra OFICIAL (solo enlaces, nunca la letra)', () => {
  assert.equal(limpiarTituloCancion('Ghostbusters (Official HD Video) #80s 🎵'), 'Ghostbusters');
  assert.equal(limpiarTituloCancion('Take That - Back For Good (Radio Mix) HQ'), 'Take That - Back For Good');
  const e = enlacesLetra('Ray Parker Jr.', 'Ghostbusters (Official HD Video)');
  assert.equal(e.consulta, 'Ray Parker Jr. Ghostbusters');
  assert.match(e.genius, /^https:\/\/genius\.com\/search\?q=Ray%20Parker%20Jr\.%20Ghostbusters$/);
  assert.match(e.musixmatch, /^https:\/\/www\.musixmatch\.com\/search\//);
  assert.match(e.youtubeMusic, /^https:\/\/music\.youtube\.com\/search\?q=/);
  assert.equal(enlacesLetra('Admira Studio', 'Tema').artista, '', 'artista genérico fuera de la búsqueda');
  assert.equal(enlacesLetra('', '').genius, '');
});

test('lib: demoVecina es circular y tolera una demo desconocida', () => {
  const l = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
  assert.equal(demoVecina(l, 'a', 1).id, 'b');
  assert.equal(demoVecina(l, 'c', 1).id, 'a');
  assert.equal(demoVecina(l, 'a', -1).id, 'c');
  assert.equal(demoVecina(l, 'zz', 1).id, 'a');
  assert.equal(demoVecina([], 'a', 1), null);
  const reales = listDemos(); assert.ok(demoVecina(reales, reales[0].id, 1).id !== reales[0].id);
});

test('no hay letras en el código: ni de Ghostbusters ni de ninguna canción', () => {
  assert.doesNotMatch(html, /who you gonna call/i);
  assert.doesNotMatch(html, /i ain'?t afraid of no ghost/i);
  assert.doesNotMatch(html, /Letra oficial/, 'sin enlaces a la letra');
});

test('botón 🎭 en la fila de Demo/Estilo, tecla F y Esc; pantalla completa real', () => {
  const fila = html.slice(html.indexOf('<div class="asist-demos" id="asistDemos">'), html.indexOf('id="asistPanel"'));
  assert.match(fila, /id="asistTeatro"/);
  assert.match(fila, /id="asistEstiloSel"/);
  const js = desde('function asTeatroEntrar()', 'function asTeatroAlternar()');
  assert.match(js, /requestFullscreen/);
  assert.match(js, /exitFullscreen/);
  assert.match(html, /addEventListener\('fullscreenchange',asTeatroFs\)/);
  const t = desde('function asTeclaEscenario', 'function asTeclaSuelta');
  assert.match(t, /k==='f'\|\|k==='F'/);
  assert.match(t, /k==='Escape'/);
});

test('teclado: flechas, espacio, y no interfiere con campos de texto', () => {
  const t = desde('function asTeclaEscenario', 'function asTeclaSuelta');
  assert.match(t, /tn==='INPUT'\|\|tn==='TEXTAREA'\|\|tn==='SELECT'\|\|\(tg&&tg\.isContentEditable\)\) return/);
  assert.match(t, /k==='ArrowRight'\) hecho=asSiguiente\(1\)/);
  assert.match(t, /k==='ArrowLeft'\) hecho=asSiguiente\(-1\)/);
  assert.match(t, /k===' '/);
  assert.match(t, /stopImmediatePropagation/, 'no se duplica con los atajos de Winamp');
  assert.match(html, /addEventListener\('keydown',asTeclaEscenario,true\)/);
});

test('siguiente/anterior: Winamp o demo según lo último puesto en marcha; Espacio pausa Winamp y vídeo', () => {
  const log = [];
  const ctx = {
    ASIST: { demoActual: 'b', demoT: 5, winampT: 1 }, PL: { state: 'play', open: true }, CONFIG: { tracks: [{}, {}] },
    qs: (s) => (s === '#bNext' || s === '#bPrev' || s === '#bPause') ? { dispatchEvent: () => log.push(s) } : { value: '' },
    MouseEvent: function () {}, setTimeout: () => 0, asClipActualizar() {}, asPintarDemos() {},
    asDemosLista: () => [{ id: 'a' }, { id: 'b' }, { id: 'c' }], asLanzarDemo: (d) => { log.push('demo:' + d.id); return true; },
    window: { Win95Demos: { demoVecina } },
  };
  vm.runInNewContext(desde('function asSiguiente', 'function asPausaReanuda') + desde('function asPausaReanuda', '\nvar ASIST_ESTILOS') + ';this.sig=asSiguiente;this.pausa=asPausaReanuda;', ctx);
  assert.equal(ctx.sig(1), true); assert.deepEqual(log, ['demo:c'], 'la demo es lo último: → pasa a la siguiente demo');
  log.length = 0; ctx.ASIST.demoT = 0; ctx.ASIST.winampT = 9;
  ctx.sig(1); ctx.sig(-1); assert.deepEqual(log, ['#bNext', '#bPrev'], 'Winamp suena: siguiente y anterior pista');
  log.length = 0; assert.equal(ctx.pausa(), true); assert.deepEqual(log, ['#bPause']);
  ctx.PL.state = 'stop'; assert.equal(ctx.pausa(), false);
  ctx.PL.open = false; ctx.ASIST.demoActual = ''; assert.equal(ctx.sig(1), false, 'sin contenido no hace nada');
});

test('Teatro: fondo negro, Admirito arriba a la izquierda, panel a su derecha, vídeo abajo a la derecha con subtítulos', () => {
  const css = (sel) => { const i = html.indexOf(sel); assert.ok(i >= 0, sel); return html.slice(i, html.indexOf('}', i) + 1); };
  assert.match(css('#asistf.teatro{'), /background:#000 !important/);
  assert.match(css('#asistf.teatro .asist-cara{'), /left:3vw;top:5vh/);
  assert.match(css('#asistf.teatro .asist-panel{'), /left:36vw/);
  assert.match(css('#asistf.teatro .asist-cara iframe.asist-clip{'), /right:4vw !important;bottom:5vh/);
  const u = desde('function asClipUrl', 'function asClipEncajar');
  assert.match(u, /cc_load_policy=1&cc_lang_pref='\+l/);
  assert.match(html, /fr\.src=asClipUrl\(v\.yt,/);
  assert.match(html, /\.\.\.?|/);
});

test('panel: escucha > canción > consejo; la música no secuestra la escucha salvo «Hola Admira»', () => {
  const p = desde('function asTeatroPintar', '/* Teclado del escenario');
  assert.match(p, /ASIST\.despierto\|\|\(reciente&&pl!=='play'\)\)\?'escucha':\(sonando\?'cancion':'consejo'\)/);
  assert.match(p, /asist-tr-f/); assert.match(p, /asist-tr-i/);
  assert.match(p, /behavior:'smooth'/);
  assert.match(p, /enlacesLetra/);
  assert.match(p, /asLetraEn\(t\.stockId/);
  assert.doesNotMatch(p, /en2\.genius/);
  assert.match(html, /rec\.interimResults=true/);
  assert.match(html, /asTranscribir\(t,!!ev\.results\[i\]\.isFinal\)/);
});

test('Winamp en pausa pausa el vídeo (postMessage) y al seguir lo reanuda; ocultar no borra el videoclip por error', () => {
  const c = desde('function asClipActualizar', 'function asClipArrancar');
  assert.match(c, /asClipCmd\('pauseVideo'\)/);
  assert.match(c, /asClipCmd\('playVideo'\)/);
  assert.match(html, /JSON\.stringify\(\{event:'command',func:func/);
  assert.match(html, /qs\('#asistCara iframe:not\(\.asist-clip\)'\); if\(fr\) fr\.parentNode\.removeChild/);
});
