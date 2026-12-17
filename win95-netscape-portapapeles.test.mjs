import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  esCampoDeTexto, primeraDireccion, textoParaBarra, textoDeArrastre, arrastreConTexto, arrastreConFicheros, conAutoplay,
} from "./win95-netscape-portapapeles-lib.mjs";
import { resolveBrowserTarget } from "./win95-netscape-embed-lib.mjs";

const raiz = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(raiz, "windows95/index.html"), "utf8");
const el = (tagName, attrs = {}, extra = {}) => ({ nodeType: 1, tagName, getAttribute: (k) => (k in attrs ? attrs[k] : null), ...extra });

test("campos de texto: input de texto, textarea y contenteditable; no botones ni checkbox", () => {
  assert.equal(esCampoDeTexto(el("INPUT", { type: "text" })), true);
  assert.equal(esCampoDeTexto(el("INPUT")), true);
  assert.equal(esCampoDeTexto(el("INPUT", { type: "search" })), true);
  assert.equal(esCampoDeTexto(el("TEXTAREA")), true);
  assert.equal(esCampoDeTexto(el("DIV", {}, { isContentEditable: true })), true);
  assert.equal(esCampoDeTexto(el("INPUT", { type: "checkbox" })), false);
  assert.equal(esCampoDeTexto(el("BUTTON")), false);
  assert.equal(esCampoDeTexto(null), false);
});

test("pegado: dirección con ruido, varias líneas, texto de búsqueda y vacío", () => {
  assert.equal(primeraDireccion("  mira esto: https://youtu.be/dQw4w9WgXcQ?t=43, gracias"), "https://youtu.be/dQw4w9WgXcQ?t=43");
  assert.deepEqual(textoParaBarra("https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=43s\n"), { tipo: "url", texto: "https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=43s" });
  assert.deepEqual(textoParaBarra("\n\n gatos graciosos \nsegunda"), { tipo: "texto", texto: "gatos graciosos" });
  assert.deepEqual(textoParaBarra("   "), { tipo: "vacio", texto: "" });
});

test("arrastrar y soltar: prioriza text/uri-list, cae a text/plain, ignora ficheros", () => {
  const dt = (datos, tipos) => ({ types: tipos || Object.keys(datos), getData: (k) => datos[k] || "" });
  assert.equal(textoDeArrastre(dt({ "text/uri-list": "# c\r\nhttps://youtu.be/abc\r\n", "text/plain": "otra cosa" })), "https://youtu.be/abc");
  assert.equal(textoDeArrastre(dt({ "text/plain": "https://www.youtube.com/shorts/abcDEFghijk" })), "https://www.youtube.com/shorts/abcDEFghijk");
  assert.equal(textoDeArrastre(dt({ "text/plain": "hola mundo" })), "hola mundo");
  assert.equal(textoDeArrastre(dt({}, ["Files"])), "");
  assert.equal(arrastreConTexto(dt({ "text/plain": "x" })), true);
  assert.equal(arrastreConTexto(dt({}, ["Files"])), false);
  assert.equal(arrastreConFicheros(dt({}, ["Files"])), true);
});

test("YouTube pegado → embed youtube-nocookie con start/list y autoplay", () => {
  const casos = [
    ["https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=43s", "dQw4w9WgXcQ", "start=43"],
    ["https://youtu.be/dQw4w9WgXcQ?t=1m3s", "dQw4w9WgXcQ", "start=63"],
    ["https://www.youtube.com/shorts/abcDEFghijk", "abcDEFghijk", ""],
    ["https://www.youtube.com/watch?v=dQw4w9WgXcQ&list=PLx0sYbCqOb8TBPRdmBHs5Iftvv9TPboYG", "dQw4w9WgXcQ", "list=PLx0sYbCqOb8TBPRdmBHs5Iftvv9TPboYG"],
    ["https://www.youtube.com/playlist?list=PLx0sYbCqOb8TBPRdmBHs5Iftvv9TPboYG", "videoseries", "list=PLx0sYbCqOb8TBPRdmBHs5Iftvv9TPboYG"],
  ];
  for (const [u, id, q] of casos) {
    const t = resolveBrowserTarget(u);
    assert.equal(t.kind, "embed", u);
    assert.ok(t.src.startsWith("https://www.youtube-nocookie.com/embed/" + id), t.src);
    if (q) assert.ok(t.src.includes(q), t.src);
    const a = conAutoplay(t.src);
    assert.ok(a.includes("autoplay=1") && a.startsWith(t.src.split("?")[0]), a);
  }
  assert.equal(conAutoplay("https://example.com/embed/x"), "https://example.com/embed/x");
});

test("Win95 cableado: sin el contextmenu global ciego, con Pegar en Edición, soltar enlaces y user-select en inputs", () => {
  assert.doesNotMatch(html, /document\.addEventListener\('contextmenu',function\(e\)\{ e\.preventDefault\(\); \}\);/, "el contextmenu global ciego bloquea Pegar");
  assert.match(html, /esCampoDeTexto|brEsCampoTexto/);
  assert.match(html, /l:'Pegar'/);
  assert.match(html, /l:'Pegar y navegar'/);
  assert.match(html, /l:'Seleccionar todo'/);
  assert.match(html, /id="brDrop"/);
  assert.match(html, /input,textarea\{-webkit-user-select:text;user-select:text\}/);
  assert.match(html, /win95-netscape-portapapeles-lib\.mjs/);
});
