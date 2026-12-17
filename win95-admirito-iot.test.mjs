import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { CONSEJO_MS, MCP_NOW, PANTALLA_DEFECTO, leerPrefs, fuenteSonando, decidir, comentarioApp, parseRunIot, limpiarTitulo } from "./win95-admirito-iot-lib.mjs";
import { parseRunAsistente } from "./win95-asistentes-lib.mjs";
const raiz = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(raiz, "windows95/index.html"), "utf8");
const T0 = 1797164400000;
const base = (o) => ({ interactuar: true, escucha: true, ahora: T0, ultimaActividad: T0, ultimoConsejo: T0, sonando: null, claveAntes: "", app: "", appAntes: "", n: 0, ...o });

test("Interactuar viene pulsado por defecto y Escucha apagada; prefs rotas no rompen", () => {
  assert.deepEqual(leerPrefs(""), { interactuar: true, escucha: false, pantalla: PANTALLA_DEFECTO });
  assert.deepEqual(leerPrefs("{malo"), { interactuar: true, escucha: false, pantalla: PANTALLA_DEFECTO });
  assert.deepEqual(leerPrefs('{"interactuar":false,"escucha":true,"pantalla":"../x"}'), { interactuar: false, escucha: true, pantalla: PANTALLA_DEFECTO });
  assert.equal(MCP_NOW, "https://mcp-tv.admira.store/now/");
});
test("fuente: Winamp › Media Player › admira.tv (online, sin silencio, audio/vídeo)", () => {
  const tv = { screen: "iphone-duo", online: true, playing: { title: "BEST SONGS OF 1996 #90s", kind: "video", muted: false, id: "p1" } };
  assert.equal(fuenteSonando({ winamp: { state: "play", title: "Admira Theme" }, media: { playing: true, title: "V" }, tv }).fuente, "winamp");
  assert.equal(fuenteSonando({ winamp: { state: "pause", title: "A" }, media: { playing: true, title: "Vídeo" }, tv }).fuente, "media");
  const t = fuenteSonando({ winamp: { state: "stop" }, tv }); assert.equal(t.fuente, "tv"); assert.equal(t.titulo, "BEST SONGS OF 1996");
  assert.equal(fuenteSonando({ tv: { ...tv, online: false } }), null);
  assert.equal(fuenteSonando({ tv: { ...tv, playing: { ...tv.playing, muted: true } } }), null);
  assert.equal(fuenteSonando({ tv: { ...tv, playing: { ...tv.playing, kind: "image" } } }), null);
  assert.equal(fuenteSonando({}), null);
});
test("suena algo nuevo con Escucha → dice el título y baila; sigue bailando sin repetir; al parar deja de bailar", () => {
  const son = fuenteSonando({ winamp: { state: "play", title: "Admira Theme" } });
  const a = decidir(base({ sonando: son })); assert.equal(a.tipo, "cancion"); assert.equal(a.bailar, true); assert.match(a.texto, /Admira Theme/); assert.match(a.texto, /Winamp/);
  const b = decidir(base({ sonando: son, claveAntes: son.clave })); assert.equal(b.tipo, "nada"); assert.equal(b.bailar, true);
  const c = decidir(base({ sonando: null, claveAntes: son.clave })); assert.equal(c.tipo, "silencio"); assert.equal(c.bailar, false);
});
test("sin Escucha, aunque suene Winamp, ni dice el título ni baila", () => {
  const son = fuenteSonando({ winamp: { state: "play", title: "Admira Theme" } });
  const a = decidir(base({ escucha: false, sonando: son })); assert.notEqual(a.tipo, "cancion"); assert.equal(a.bailar, false);
});
test("Interactuar apagado = comportamiento de siempre (nada automático)", () => {
  const son = fuenteSonando({ winamp: { state: "play", title: "X" } });
  assert.deepEqual(decidir(base({ interactuar: false, sonando: son, ultimaActividad: 0, ultimoConsejo: 0, app: "Napster v2.0 Transfer" })), { tipo: "nada", bailar: false });
});
test("nadie toca nada: consejo a los 5 minutos, y no antes; luego cada 5 minutos", () => {
  assert.equal(decidir(base({ ahora: T0 + CONSEJO_MS - 1000 })).tipo, "nada");
  assert.equal(decidir(base({ ahora: T0 + CONSEJO_MS })).tipo, "consejo");
  assert.equal(decidir(base({ ahora: T0 + CONSEJO_MS + 60000, ultimoConsejo: T0 + CONSEJO_MS })).tipo, "nada");
  assert.equal(CONSEJO_MS, 300000);
});
test("con actividad, comenta la app abierta cuando cambia el foco (y solo entonces)", () => {
  const a = decidir(base({ ahora: T0 + 1000, app: "Napster v2.0 Transfer", appAntes: "" })); assert.equal(a.tipo, "app"); assert.match(a.texto, /Napster/);
  assert.equal(decidir(base({ ahora: T0 + 1000, app: "Napster v2.0 Transfer", appAntes: "Napster v2.0 Transfer" })).tipo, "nada");
  assert.match(comentarioApp("Winamp"), /Escucha/);
  assert.match(comentarioApp("Netscape Navigator"), /Chrome/);
  assert.match(comentarioApp("Bandeja de entrada - Correo Admira"), /misiones/);
  assert.match(comentarioApp("Algo nuevo de XpaceOS"), /Algo nuevo de XpaceOS/);
  assert.equal(comentarioApp(""), "");
});
test("Ejecutar: admirito escucha/interactuar", () => {
  assert.deepEqual(parseRunIot("admirito escucha"), { action: "admirito-iot", que: "escucha", on: true });
  assert.deepEqual(parseRunIot("Admirito escucha off"), { action: "admirito-iot", que: "escucha", on: false });
  assert.deepEqual(parseRunIot("admirito escucha samsung-galaxy-fold-8"), { action: "admirito-iot", que: "escucha", on: true, pantalla: "samsung-galaxy-fold-8" });
  assert.deepEqual(parseRunIot("admirito interactuar off"), { action: "admirito-iot", que: "interactuar", on: false });
  assert.equal(parseRunIot("admirito"), null);
  const r = parseRunAsistente("admirito escucha iphone-duo"); assert.equal(r.action, "asistente"); assert.equal(r.iot.pantalla, "iphone-duo");
  assert.equal(parseRunAsistente("admirito").id, "admirito");
});
test("limpiarTitulo quita hashtags y emojis", () => { assert.equal(limpiarTitulo("THE 10 BEST SONGS 😳 #throwback #90s"), "THE 10 BEST SONGS"); });
test("la ventana: Interactuar pulsado (en lugar de Otro consejo, que ya es doble clic), Escucha, notas de baile y MCP real", () => {
  const w = html.slice(html.indexOf('id="asistf"'), html.indexOf('Energía de AdmiraNeXT01'));
  assert.match(w, /id="asistInteractuar"[^>]*aria-pressed="true"/);
  assert.doesNotMatch(w, /id="asistOtro"/, "sin botón Otro consejo: lo sustituye Interactuar");
  assert.ok(w.indexOf('id="asistInteractuar"') < w.indexOf('id="asistEscucha"'));
  assert.match(w, /id="asistEscucha"[^>]*aria-pressed="false"/);
  assert.match(w, /class="asist-notas"/);
  assert.match(html, /@keyframes asistBaila/);
  assert.match(html, /prefers-reduced-motion:no-preference\)\{#asistf \.asist-cara\.baila iframe/);
  assert.match(html, /if\(AIOT\.prefs&&AIOT\.prefs\.interactuar\) return; asOtroConsejo\(true\)/, "los consejos de 45 s solo con Interactuar apagado");
  assert.match(html, /win95-admirito-iot-lib\.mjs\?v=/);
  assert.doesNotMatch(html.slice(html.indexOf("var AIOT="), html.indexOf("function aiotAplicar")), /Authorization|Bearer|X-MCP-Key/, "sin claves");
});

test("alias «admirito musica» = escucha de música; el botón 🎧 se llama «🎧 Música» y no toca el 🎙", () => {
  assert.deepEqual(parseRunIot("admirito musica"), { action: "admirito-iot", que: "escucha", on: true });
  assert.deepEqual(parseRunIot("Admirito Música off"), { action: "admirito-iot", que: "escucha", on: false });
  assert.deepEqual(parseRunIot("admirito musica iphone-duo"), { action: "admirito-iot", que: "escucha", on: true, pantalla: "iphone-duo" });
  assert.deepEqual(parseRunIot("admirito escucha off"), { action: "admirito-iot", que: "escucha", on: false });
  assert.match(html, /id="asistEscucha"[^>]*>🎧 Música<\/button>/);
  assert.match(html, /id="asistMic"[^>]*>🎙<\/button>/);
});
