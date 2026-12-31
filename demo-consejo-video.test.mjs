import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const leer = (f) => readFileSync(new URL(f, import.meta.url), 'utf8');

function crear() {
  const js = leer('./windows95/demo-consejo.js');
  const inicio = js.indexOf('  // Short ampliado');
  const fin = js.indexOf('  function pintar(c)');
  assert.ok(inicio >= 0 && fin > inicio);
  class El {
    constructor(id = '') { this.id = id; this.l = {}; this.attrs = {}; this.children = []; this.hidden = false; this.muted = true; this.volume = 1; this.paused = true; this.ended = false; this.currentTime = 0; this.duration = 30; }
    addEventListener(t, f) { (this.l[t] ||= []).push(f); }
    emit(t, extra = {}) {
      const e = { type: t, target: this, preventDefault() { this.defaultPrevented = true; }, stopPropagation() {}, stopImmediatePropagation() { this.stopped = true; }, ...extra };
      for (const f of this.l[t] || []) f(e);
      return e;
    }
    setAttribute(k, v) { this.attrs[k] = String(v); }
    getAttribute(k) { return this.attrs[k] ?? null; }
    contains(x) { return x === this || this.children.some(c => c.contains(x)); }
    append(...xs) { this.children.push(...xs); }
    play() { this.paused = false; this.emit('play'); return Promise.resolve(); }
    pause() { this.paused = true; this.emit('pause'); }
    focus() {}
    matches() { return false; }
  }
  const els = {};
  const $ = id => els[id] ||= new El(id);
  $('shortGrande').append($('shortGrandeMarco'));
  $('shortGrandeMarco').append($('videoGrande'), $('shortGrandeControles'));
  $('shortGrandeControles').append(...['sgPlay','sgTiempo','sgAudio','sgVolumen','sgReloj'].map($));
  $('shortGrande').hidden = true;
  $('shortGrandeControles').hidden = true;
  $('video').setAttribute('src', '/short.mp4');
  const document = new El(), window = new El();
  const audio = { muted: false };
  const ctx = { $, document, window, video: $('video'), audio, poner: (id, t) => { $(id).textContent = t; } };
  vm.runInNewContext(js.slice(inicio, fin) + '\nthis.alternarShort = alternarShort;', ctx);
  return { $, document, audio, ctx, abrir: () => $('video').emit('click') };
}

test('Vídeo ampliado: los controles aparecen al pasar el ratón y se ocultan al salir', () => {
  const t = crear(), { $ } = t;
  t.abrir();
  assert.equal($('shortGrande').hidden, false);
  assert.equal($('videoGrande').muted, true);
  assert.equal($('shortGrandeControles').hidden, true);
  $('shortGrandeMarco').emit('mouseenter');
  assert.equal($('shortGrandeControles').hidden, false);
  $('shortGrandeMarco').emit('mouseleave');
  assert.equal($('shortGrandeControles').hidden, true);

  const html = leer('./windows95/demo-consejo.html');
  assert.match(html, /<video id="video" muted loop playsinline preload="auto"/);
  assert.doesNotMatch(html, /cursor\s*:\s*none/);
});

test('Vídeo ampliado: activar y desactivar audio, reproducir, pausar y buscar sin cerrar', () => {
  const t = crear(), { $ } = t;
  t.abrir();
  const v = $('videoGrande');
  const clic = id => {
    $('shortGrande').emit('pointerdown', { target: $(id) });
    $(id).emit('click');
    $('shortGrande').emit('click', { target: $(id) });
  };
  clic('sgAudio');
  assert.equal(v.muted, false);
  assert.equal($('sgAudio').getAttribute('aria-pressed'), 'true');
  assert.equal($('video').muted, true);
  assert.equal(t.audio.muted, true);
  clic('sgAudio');
  assert.equal(v.muted, true);
  assert.equal(t.audio.muted, false);
  clic('sgPlay');
  assert.equal(v.paused, true);
  clic('sgPlay');
  assert.equal(v.paused, false);
  $('sgTiempo').value = '500';
  $('sgTiempo').emit('input');
  assert.equal(v.currentTime, 15);
  $('sgVolumen').value = '0.4';
  $('sgVolumen').emit('input');
  assert.equal(v.volume, 0.4);
  assert.equal(v.muted, false);
  $('sgVolumen').value = '0';
  $('sgVolumen').emit('input');
  assert.equal(v.muted, true);
  clic('sgAudio');
  assert.equal(v.volume, 1);
  assert.equal(v.muted, false);

  // Soltar fuera un deslizador arrastrado no debe cerrar.
  $('shortGrande').emit('pointerdown', { target: $('sgTiempo') });
  $('shortGrande').emit('click', { target: $('shortGrande') });
  assert.equal($('shortGrande').hidden, false);

  $('shortGrande').emit('pointerdown', { target: $('shortGrande') });
  $('shortGrande').emit('click', { target: $('shortGrande') });
  assert.equal($('shortGrande').hidden, true);
  assert.equal(v.paused, true);
  assert.equal(v.muted, true);
  assert.equal(t.audio.muted, false);
  t.abrir();
  assert.equal(v.muted, true);
});

test('Vídeo ampliado: Esc sigue cerrando y la miniatura no tiene controles', () => {
  const js = leer('./windows95/demo-consejo.js');
  assert.match(js, /if \(e\.key === 'Escape'\) \{\s*if \(!\$\('shortGrande'\)\.hidden\) \{ alternarShort\(false\)/);
  const html = leer('./windows95/demo-consejo.html');
  const mini = html.match(/<video id="video"[^>]*>/)[0];
  assert.doesNotMatch(mini, /\scontrols/);
});
