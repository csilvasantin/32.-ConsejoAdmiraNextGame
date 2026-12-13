import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as F from "./win95-streamdeck-flota-lib.mjs";

const html = readFileSync(new URL("./windows95/index.html", import.meta.url), "utf8");
const DATOS = { ok: true, equipos: [
  { id: "admiranext01", estado: "en-linea", control: { id: "admiranext01", disponible: true, motivo: "" } },
  { id: "admiranext05", estado: "en-linea", control: { id: "admiranext05", disponible: true, motivo: "" } },
  { id: "mbp14", estado: "en-linea", control: { id: "admira-macbookpronegro14", disponible: true, motivo: "" } },
  { id: "mbaazul", estado: "fuera", control: { id: "admira-macbookairazul", disponible: false, motivo: "fuera de línea: necesita el equipo despierto" } },
  { id: "macstudio", estado: "en-linea", control: { id: "admira-macstudio", disponible: true, motivo: "" } },
] };

test("los 11 equipos Terminator: AdmiraNeXT01-05, MBP14, MBP16 y los 4 MacBook Air; sin pilares del Lab", () => {
  const ids = F.TERMINATOR.map((e) => e.id);
  assert.deepEqual(ids, ["admiranext01", "admiranext02", "admiranext03", "admiranext04", "admiranext05", "mbp14", "mbp16", "mbarosa", "mbacrema", "mbaplata", "mbaazul"]);
  const eq = F.equiposFlota(DATOS);
  assert.equal(eq.length, 11);
  assert.ok(!eq.some((e) => e.id === "macstudio" || e.id === "macmini"));
  assert.equal(eq.find((e) => e.id === "mbp14").controlId, "admira-macbookpronegro14", "id del registro de la flota, no inventado");
  const sin = eq.find((e) => e.id === "admiranext02");
  assert.equal(sin.controlId, null);
  assert.match(sin.motivo, /no figura en el registro/);
  assert.equal(F.equiposFlota(null)[0].estado, "sin-lectura");
});

test("mando 8×4: filas 1-2 equipos, filas 3-4 acciones; 26 teclas con acción", () => {
  assert.deepEqual(F.tecla(0, 0), { tipo: "equipo", id: "admiranext01" });
  assert.deepEqual(F.tecla(0, 6), { tipo: "equipo", id: "mbp16" });
  assert.deepEqual(F.tecla(1, 3), { tipo: "equipo", id: "mbaazul" });
  assert.deepEqual(F.tecla(2, 0), { tipo: "accion", id: "ver" });
  assert.deepEqual(F.tecla(3, 0), { tipo: "accion", id: "playon" });
  assert.equal(F.tecla(3, 7), null);
  assert.equal(F.teclasConAccion(), 28);
  for (const k of Object.values(F.TECLAS)) if (k.tipo === "accion") assert.ok(F.ACCIONES[k.id], k.id);
});

test("solo acciones seguras: nada de dormir, apagar, reiniciar, bloquear ni cerrar apps", () => {
  for (const [id, a] of Object.entries(F.ACCIONES)) if (a.relay) assert.ok(!F.RELAY_PROHIBIDAS.includes(a.relay), id);
  assert.ok(F.RELAY_PROHIBIDAS.includes("shutdown") && F.RELAY_PROHIBIDAS.includes("sleep") && F.RELAY_PROHIBIDAS.includes("closeapp"));
});

test("planAccion: sin equipo, Windows sin la acción, sin ruta, 05 protegido, y peticiones al relay", () => {
  const eq = F.equiposFlota(DATOS), by = (id) => eq.find((e) => e.id === id);
  assert.match(F.planAccion("ver", null).error, /Elige primero un equipo/);
  assert.match(F.planAccion("despertar", by("admiranext01")).error, /no existe en Windows/);
  assert.match(F.planAccion("ver", by("admiranext02")).error, /no figura en el registro/);
  assert.match(F.planAccion("demo", by("admiranext05")).error, /kiosco: no se abre nada encima/);
  const v = F.planAccion("ver", by("mbp14"));
  assert.equal(v.via, "frame");
  assert.match(v.path, /^\/live\/frame\?machine=admira-macbookpronegro14&display=0/);
  const d = F.planAccion("demo", by("mbp14"));
  assert.deepEqual(d.peticion, { machine: "admira-macbookpronegro14", action: "open", arg: "Chrome " + F.DEMO_URL });
  assert.match(d.confirmar, /cadena de mando/);
  assert.equal(F.planAccion("control", by("mbp14")).url, "/control/?rc=admira-macbookpronegro14");
  const az = F.planAccion("despertar", by("mbaazul"));
  assert.equal(az.ok, true);
  assert.match(az.aviso, /fuera de línea: puede no responder/, "fuera de línea → se avisa, no se inventa");
  // En AdmiraNeXT01 y 05, la playlist es la Demo Ventiladores
  assert.equal(F.planAccion("playon", by("admiranext01")).via, "ventiladores");
  assert.equal(F.planAccion("playoff", by("admiranext05")).accion, "ventoff");
  assert.equal(F.planAccion("venton", null).via, "ventiladores");
  assert.equal(F.planAccion("nada", by("mbp14")).ok, false);
});

test("textoResultado: 401 pide entrar en /control, OK con stdout, sin IPs ni claves", () => {
  const eq = F.equiposFlota(DATOS).find((e) => e.id === "mbp14"), plan = F.planAccion("info", eq);
  assert.match(F.textoResultado(plan, eq, 401, {}), /entra una vez en admira\.live\/control/);
  assert.match(F.textoResultado(plan, eq, 200, { rc: 0, stdout: "macOS 26 · 10.0.0.12 ok" }), /\[ip\]/);
  assert.match(F.textoResultado(plan, eq, 200, { rc: 1, stderr: "x" }), /no se pudo/);
  assert.ok(!/10\.0\.0\.12/.test(F.textoResultado(plan, eq, 500, { error: "fallo 10.0.0.12" })));
});

test("entreventanas: lectura saneada, columnas con mínimo y altos limitados", () => {
  assert.deepEqual(F.leerSplit(null), { ...F.SPLIT_DEFECTO });
  assert.deepEqual(F.leerSplit({ c1: 2, c2: "x", abajo: 1 }), { ...F.SPLIT_DEFECTO });
  let s = F.moverColumna(F.SPLIT_DEFECTO, 1, 0.01);
  assert.equal(s.c1, F.COL_MIN);
  assert.equal(Math.round((s.c1 + s.c2) * 100), 67, "mover el 1.º no cambia dónde empieza la flota");
  s = F.moverColumna(s, 2, 0.99);
  assert.ok(s.c1 + s.c2 <= 1 - F.COL_MIN + 1e-9);
  assert.equal(F.limitarAlto(10, 400, 40, 90), 40);
  assert.equal(F.limitarAlto(1000, 400, 40, 90), 310);
});

test("ventana Windows: barra con doble clic (wireWinChrome), redimensionable, franjas arrastrables y pantalla remota", () => {
  assert.match(html, /<div id="sdremota" class="win dlg"[^>]*>\s*<div class="tb">[\s\S]*?data-max="sdremota"/);
  assert.match(html, /sdtwin:\{w:560,h:360\}, sdremota:\{w:280,h:200\}/);
  assert.equal((html.match(/class="sd-split sd-vs"/g) || []).length, 2);
  assert.equal((html.match(/class="sd-split sd-hs"/g) || []).length, 4);
  assert.ok(html.includes("document.addEventListener('dblclick',winDobleClicBarra,true)"));
  const doble=html.slice(html.indexOf("function winDobleClicBarra(e)"), html.indexOf("function wireWinChrome()"));
  assert.ok(doble.includes("winBarraDeEvento(e)") && doble.includes("winToggleMax(w)"));
  assert.match(html, /#sdtwin \.sd-vis\{flex:1 1 auto;/, "la vista crece con la ventana");
  assert.match(html, /import \* as Win95StreamDeckFlota from '\/win95-streamdeck-flota-lib\.mjs/);
  assert.match(html, /a==='streamdeck'\) openSdTwin\(\{limpio:true\}\)/);
  const bloque = html.slice(html.indexOf("var SDF={"), html.indexOf("function openSdTwin("));
  assert.ok(bloque.length > 2000);
  assert.ok(!/\b\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}\b|Bearer|sc_|token/i.test(bloque), "nada de IPs ni credenciales en el cliente");
  assert.ok(!/'(shutdown|sleep|reboot|closeapp|lock)'/.test(bloque));
  assert.match(bloque, /m\.json\('\/action'/);
});

test('semáforo: verde solo con latido Y player emitiendo; amarillo si late sin player; rojo fuera de línea', async () => {
  const datos = { ok: true, equipos: [
    { id: 'admiranext01', estado: 'en-linea', haceS: 10 }, { id: 'admiranext02', estado: 'en-linea', haceS: 10 },
    { id: 'admiranext03', estado: 'fuera', haceS: 9000 }, { id: 'mbp14', estado: 'en-linea', haceS: 5 } ] };
  const censo = [{ screen: 'admiranext01-a', online: true, age_seconds: 5, device: { display: { visible: 100 } } }];
  const eq = F.equiposFlota(datos, censo), por = (id) => eq.find((e) => e.id === id);
  assert.equal(por('admiranext01').luz, 'ok');
  assert.equal(por('admiranext02').luz, 'nd');
  assert.equal(por('admiranext03').luz, 'off');
  assert.equal(por('admiranext04').luz, 'nd');
  assert.equal(por('mbp14').luz, 'ok');
  assert.equal(F.equiposFlota(datos, null).find((e) => e.id === 'admiranext01').luz, 'nd');
  assert.match(F.rotuloTecla(0, 1, eq, '').clase, /equipo nd/);
});

test("modo desarrollo (t1318u): teclas 3,4 (equipo) y 3,5 (los 5) van a Energía con PIN", () => {
  assert.deepEqual(F.tecla(3, 4), { tipo: "accion", id: "desarrollo" });
  assert.deepEqual(F.tecla(3, 5), { tipo: "accion", id: "desarrollo5" });
  const todos = F.planAccion("desarrollo5", null);
  assert.equal(todos.ok, true); assert.equal(todos.via, "energia"); assert.deepEqual(todos.pcs, ["01", "02", "03", "04", "05"]);
  const eq = F.equiposFlota(null).find((e) => e.id === "admiranext02");
  const uno = F.planAccion("desarrollo", eq);
  assert.equal(uno.ok, true); assert.deepEqual(uno.pcs, ["02"]);
  const otro = F.equiposFlota(null).find((e) => !/^admiranext0[1-5]$/.test(e.id));
  if (otro) assert.equal(F.planAccion("desarrollo", otro).ok, false);
  assert.equal(F.planAccion("desarrollo", null).ok, false);
});
