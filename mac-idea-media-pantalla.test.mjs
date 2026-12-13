// Media pantalla (#idea) y mesa sin el segundo Mac (Carlos, 13-dic-2026 08:52).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { crearReproductorIdeas } from "./assets/mac-idea.js";
const rd = (f) => readFileSync(new URL("./" + f, import.meta.url), "utf8");
const mac = rd("assets/mac-hoy.js"), html = rd("index.html"), proy = rd("assets/mac-proyecto.js"), idea = rd("assets/mac-idea.js");

test("clic simple en el Mac pequeño = media pantalla; el retardo de 280 ms y el doble clic = pantalla completa se mantienen", () => {
  assert.match(mac, /export const IDEA_DOBLE_CLIC_MS = 280;/);
  assert.match(mac, /if \(glass\.closest\('\.mac-scumm'\)\) \{ alternarMedia\(\); return; \}/);
  assert.match(mac, /const alternarMedia = \(\) => \{ if \(mediaPantalla\) mediaPantalla\.cerrar\(\); else abrir\('media'\); \};/);
  assert.match(mac, /glass\.addEventListener\('dblclick'[\s\S]*?alternar\(\);/);
  assert.match(mac, /const alternar = \(\) => \{ if \(pantallaCompleta\) pantallaCompleta\.cerrar\(\); else abrir\('completa'\); \};/);
});

test("la media pantalla cuelga de la escena de los consejeros (mismo padre que la vista de cerca), con vídeo en letterbox y CERRAR discreto", () => {
  assert.match(mac, /const escena = media \? \(root\.querySelector\('#mac-hoy-front'\) \|\| \{\}\)\.parentNode : null;/);
  assert.match(mac, /\(media \? escena : doc\.body\)\.appendChild\(capa\);/);
  assert.match(html, /\.mac-idea-media-pantalla \{\s*position: absolute; inset: 0; z-index: 24; background: #000;/);
  assert.match(html, /\.mac-idea-media-pantalla \.mac-idea-pc-video \{ width: 100%; height: 100%; object-fit: contain; background: #000; \}/);
  assert.match(html, /\.mac-idea-media-cerrar \{/);
});

test("se cierra con clic en el vídeo (con retardo), Esc, CERRAR, o al dejar de haber #idea; comparte pausa, mute e índice con el reproductor", () => {
  assert.match(mac, /pendienteClic = setTimeout\(\(\) => \{ pendienteClic = null; cerrar\(\); \}, IDEA_DOBLE_CLIC_MS\);/);
  assert.match(mac, /abrir\('completa'\); \}\);/);
  assert.match(mac, /vigila = setInterval\(\(\) => \{ if \(!cerrado && !ideaEnPantallaBarra\(root\)\) cerrar\(\); else rotReajustar\(\); \}, 500\);/);
  assert.match(mac, /if \(media && pantallaCompleta\) return;/);
  assert.match(mac, /k === 'Escape'\) \{ e\.preventDefault\(\); e\.stopImmediatePropagation\(\); cerrar\(\); \}/);
  assert.match(mac, /if \(rep\.alCambiar\) quitar = rep\.alCambiar\(pintar\);/);
  assert.match(mac, /mediaPantalla: \(\) =>/);
});

test("sonido: con una pantalla grande abierta, solo suena ella (el reproductor silencia las pequeñas)", () => {
  assert.match(idea, /externos: 0/);
  assert.match(idea, /const suena = activo && !est\.mudo && !conSonido && !est\.externos;/);
  assert.match(mac, /if \(rep\.externo\) rep\.externo\(true\);/);
  assert.match(mac, /if \(rep\.externo\) rep\.externo\(false\);/);
  const doc = { hidden: false, querySelectorAll: () => [] };
  const rep = crearReproductorIdeas({ document: doc, fetchImpl: null });
  assert.equal(typeof rep.externo, "function");
  assert.equal(rep.externo(true), 1); assert.equal(rep.externo(true), 2); assert.equal(rep.externo(false), 1); assert.equal(rep.externo(false), 0); assert.equal(rep.externo(false), 0);
});

test("fuera de #idea el clic queda como estaba: el Pong y la captura real no abren la media pantalla", () => {
  assert.match(mac, /const idea = \(\) => pantallaIdea\(glass\) && !!reproductorIdeas;/);
  assert.match(mac, /glass\.addEventListener\('click', \(e\) => \{\s*if \(!idea\(\)\) return;/);
});

test("el Mac de la mesa se quita con un flag reversible, sin borrar nada: sigue montado y oculto, sin nada clicable", () => {
  assert.match(mac, /export const MAC_EN_MESA = /);
  assert.match(mac, /macmesa=1/);
  assert.match(mac, /function mesaSinMac\(root\) \{ return mesaGeneration\(root\) === 'coetaneos' \|\| !MAC_EN_MESA; \}/);
  assert.match(mac, /const enMesa = !mesaSinMac\(root\);/);
  assert.match(mac, /classList\.toggle\('sin-mac-mesa', !MAC_EN_MESA\)/);
  assert.match(html, /body\.sin-mac-mesa \.mac-hoy-prop, body\.sin-mac-mesa \.mac-hoy-prop\.on \{ display: none !important; \}/);
  assert.match(html, /<div class="mac-hoy-prop" id="mac-hoy-prop">/);          // sigue en el DOM
  assert.match(html, /id="mac-hoy-glass"/);
  assert.ok(readFileSync(new URL("./assets/mac-1984-mesa.png", import.meta.url)).length > 1000);   // el asset sigue ahí
});

test("puntos de entrada de la vista de cerca que siguen abriéndola sin el Mac de la mesa", () => {
  assert.match(mac, /if \(!root \|\| \(!visible && !mesaSinMac\(root\)\)\) return false;/);
  assert.match(mac, /if \(mesaSinMac\(root\)\) \{\s*lastRoot = root;/);              // toggle: verbo MAC 1984 / objeto «mac»
  assert.match(proy, /mac\.macEnMesa && !mac\.macEnMesa\(\) && mac\.openFront\) mac\.openFront\(\);/);   // Examinar explícito
  assert.match(rd("council-globo.js"), /mac\.openFront\(\)/);                          // lista del Mac desde el globo
});

test("caché nueva", () => {
  assert.match(html, /assets\/mac-hoy\.js\?v=20261213-tags-arrastra/);
  assert.match(html, /assets\/mac-proyecto\.js\?v=20261213-tags-arrastra/);
  assert.match(mac, /mac-idea\.js\?v=20261213-tags-arrastra/);
});
