// Teatro: una sola fuente de audio, el videoclip (Carlos, 13-12-2026 15:23). Winamp se calla; al salir vuelve a sonar y el vídeo queda mudo.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const html = fs.readFileSync(new URL('./windows95/index.html', import.meta.url), 'utf8');
const desde = (a, b) => html.slice(html.indexOf(a), html.indexOf(b, html.indexOf(a)));
const tiene = (h, t, m) => assert.ok(h.includes(t), m || ('falta: ' + t));

test('en Teatro el vídeo arranca con sonido desde 0 y sin bucle; fuera sigue mudo y en bucle', () => {
  const u = desde('function asClipUrl', 'function asClipEncajar');
  tiene(u, "sonido?'mute=0&':'mute=1&'");
  tiene(u, "sonido?'':'loop=1&playlist='");
  tiene(html, 'var sonido=teatro&&asSonidoTeatroPermitido()');
  tiene(html, '(teatro||sonido)?0:');
});

test('Winamp se calla en Teatro mientras hay videoclip y se le impide volver a sonar', () => {
  const a = desde('function asAmpSilenciar', 'function asSonidoGesto');
  tiene(a, 'A.el.pause()');
  tiene(a, "addEventListener('play'");
  tiene(a, 'A.el.play()', 'al salir se reanuda');
  tiene(html, 'if(teatro&&v) asAmpSilenciar(true)');
  tiene(html, 'asAmpSilenciar(false); asSonidoAviso(false)', 'salir del Teatro devuelve el audio a Winamp');
});

test('aviso de sonido bloqueado y gesto del usuario', () => {
  tiene(html, 'id="asistSonido">🔊 Pulsa para activar el sonido<');
  tiene(html, "asClipCmd('unMute')"); tiene(html, "asClipCmd('setVolume',[100])");
  tiene(html, "bso.addEventListener('click',asSonidoActivar)");
});

test('letra sincronizada preparada pero vacía: ninguna letra en el código ni enlaces', () => {
  tiene(html, 'var ASLETRAS={};');
  tiene(html, 'function asLetraParseLRC');
  assert.doesNotMatch(html, /genius\.com|musixmatch\.com|music\.youtube\.com/);
  assert.doesNotMatch(html, /who you gonna call|ain'?t afraid of no ghost/i);
});
