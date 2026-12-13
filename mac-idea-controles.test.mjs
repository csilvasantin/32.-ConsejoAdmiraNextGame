import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { crearReproductorIdeas, anteriorIdea, siguienteIdea, indicadorIdea } from './assets/mac-idea.js';

/* 13-dic-2026 · Carlos: «en el mac pequeño hay que poner una flecha a cada lado para pasar al siguiente contenido o al
   previo y al pulsar el raton hacemos pausa y al pulsar el teclado hacemos Mute». */
const rd = (p) => readFileSync(new URL('./' + p, import.meta.url), 'utf8');

test('anteriorIdea da la vuelta por los dos extremos', () => {
  assert.equal(anteriorIdea(2, 5), 1);
  assert.equal(anteriorIdea(0, 5), 4);
  assert.equal(anteriorIdea(0, 0), 0);
  assert.equal(siguienteIdea(4, 5), 0);
});

test('indicadorIdea: PAUSA solo en pausa, y 🔇/🔊 según el mute', () => {
  assert.equal(indicadorIdea(false, true), '🔇');
  assert.equal(indicadorIdea(false, false), '🔊');
  assert.equal(indicadorIdea(true, true), 'PAUSA · 🔇');
  assert.equal(indicadorIdea(true, false), 'PAUSA · 🔊');
});

// DOM mínimo: un plano con un vídeo por pantalla.
function videoFalso() {
  const attrs = {};
  return {
    paused: true, muted: true, defaultMuted: true, playsInline: false, loop: true, src: '', __ideaOk: false,
    getAttribute: (k) => (k in attrs ? attrs[k] : null), setAttribute: (k, v) => { attrs[k] = String(v); }, removeAttribute: (k) => { delete attrs[k]; },
    getClientRects: () => [1], offsetWidth: 100, clientWidth: 100,
    play() { this.paused = false; return Promise.resolve(); }, pause() { this.paused = true; },
    addEventListener() {}, load() {},
  };
}
function documentoFalso(n) {
  const planos = Array.from({ length: n }, () => {
    const v = videoFalso(); const cap = { textContent: '' }; const clases = new Set();
    return { v, cap, clases, querySelector: (s) => (s === 'video' ? v : s === '.mac-hoy-idea-cap' ? cap : null),
      classList: { toggle: (c, on) => (on ? clases.add(c) : clases.delete(c)) }, setAttribute() {}, closest: () => null };
  });
  return { planos, hidden: false, querySelectorAll: () => planos, addEventListener() {} };
}
const piezas = [3, 2, 1].map((k) => ({ id: String(1700000000000 + k) + '-x', titulo: 'Idea ' + k, tipo: 'video', url: 'https://admira.store/v' + k + '.mp4', num: k }));
const fetchFalso = async () => ({ ok: true, status: 200, json: async () => ({ playlist: piezas }) });

test('reproductor: flechas, pausa y mute compartidos; arranca muteado; el rótulo lleva el indicador', async () => {
  const doc = documentoFalso(2);
  const rep = crearReproductorIdeas({ document: doc, fetchImpl: fetchFalso });
  rep.arrancar();
  await rep.cargar();
  assert.equal(rep.lista.length, 3);
  assert.equal(rep.indice, 0);
  assert.equal(rep.mudo, true);
  assert.match(rep.texto(), /^ULTIMA IDEA .* · 🔇$/);
  rep.siguiente();
  assert.equal(rep.indice, 1);
  assert.match(doc.planos[0].cap.textContent, /^IDEA 2\/3 /);
  assert.equal(doc.planos[1].cap.textContent, doc.planos[0].cap.textContent);   // mismo rótulo en todas las pantallas
  rep.anterior();
  assert.equal(rep.indice, 0);
  rep.anterior();
  assert.equal(rep.indice, 2);                                                 // vuelta
  rep.siguiente();
  assert.equal(rep.indice, 0);
  // pausa
  assert.equal(rep.alternarPausa(), true);
  assert.ok(doc.planos.every((p) => p.v.paused));
  assert.match(rep.texto(), /PAUSA · 🔇$/);
  rep.aplicar();
  assert.ok(doc.planos.every((p) => p.v.paused), 'el latido no reanuda un vídeo en pausa');
  assert.equal(rep.alternarPausa(), false);
  assert.ok(doc.planos.some((p) => !p.v.paused));
  // mute: con sonido solo suena una pantalla
  assert.equal(rep.alternarMute(), false);
  assert.equal(doc.planos.filter((p) => !p.v.muted).length, 1);
  assert.match(rep.texto(), /🔊$/);
  rep.aplicar();
  assert.equal(doc.planos.filter((p) => !p.v.muted).length, 1, 'el latido respeta el sonido');
  assert.equal(rep.alternarMute(), true);
  assert.ok(doc.planos.every((p) => p.v.muted));
  rep.detener();
});

test('mac-hoy: flechas a los lados del Mac pequeño, ratón = pausa y teclado = mute solo con #idea en pantalla', () => {
  const mac = rd('assets/mac-hoy.js');
  assert.match(mac, /montarControlesIdea\(root, enciende\);/);
  assert.match(mac, /flecha\(-1, '◀', '#idea anterior'\)/);
  assert.match(mac, /flecha\(1, '▶', '#idea siguiente'\)/);
  assert.match(mac, /stage\.appendChild\(b\)/);
  assert.match(mac, /mando\(raton, \(rep\) => rep\.alternarPausa\(\)\);/);
  assert.match(mac, /mando\(teclado, \(rep\) => rep\.alternarMute\(\)\);/);
  // en captura y cortando la propagación: los mandos de siempre no actúan
  assert.match(mac, /if \(!ideaEnPantallaBarra\(root\) \|\| !reproductorIdeas\) return;\s*e\.preventDefault\(\); e\.stopPropagation\(\); e\.stopImmediatePropagation\(\);/);
  assert.match(mac, /\}, true\);/);
  assert.match(mac, /st\.classList\.contains\('modo-idea'\)/);
  // la pantalla (mac-scumm-glass) no se toca
  assert.doesNotMatch(mac, /mac-scumm-glass[^\n]*alternar/);
});

test('index.html: estilo retro de las flechas e indicador de estado, y cache-bust', () => {
  const html = rd('index.html');
  assert.match(html, /#mac-scumm \.mac-idea-flecha \{/);
  assert.match(html, /#mac-scumm \.mac-idea-flecha-ant \{ left: -30%; \}/);
  assert.match(html, /#mac-scumm \.mac-idea-flecha-sig \{ left: auto; right: -30%; \}/);
  assert.match(html, /#mac-scumm \.mac-idea-estado \{/);
  assert.match(html, /assets\/mac-hoy\.js\?v=20261213-tags-arrastra/);
  assert.match(rd('assets/mac-hoy.js'), /mac-idea\.js\?v=20261213-tags-arrastra/);
});
