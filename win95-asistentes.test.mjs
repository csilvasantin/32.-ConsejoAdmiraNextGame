import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  ASISTENTES, CARA_BASE, ID_POR_DEFECTO, buscarAsistente, urlCara, consejo, filasAsistentes, parseRunAsistente,
} from "./win95-asistentes-lib.mjs";

const raiz = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(raiz, "windows95/index.html"), "utf8");
const headers = readFileSync(join(raiz, "_headers"), "utf8");

test("lista cerrada: Admirito, Bugito y el resto de pieles/niveles existentes", () => {
  const ids = ASISTENTES.map((a) => a.id);
  for (const id of ["admirito", "bugito", "luna", "neo", "arquitecto", "creativo", "comercial", "angelito", "supervisor", "musicologo"]) assert.ok(ids.includes(id), id);
  assert.equal(new Set(ids).size, ids.length);
  for (const a of ASISTENTES) { assert.ok(a.nombre && a.rol && a.tipo); assert.ok(a.tips.length >= 2, a.id); }
});

test("por defecto no aparece ninguno", () => {
  assert.equal(ID_POR_DEFECTO, "");
  // la ventana del asistente nace oculta y nada la abre al cargar
  assert.match(html, /id="asistf"[^>]*display:none/);
  assert.match(html, /id="asistw"[^>]*display:none/);
  assert.doesNotMatch(html, /asMostrar\([^)]*\);\s*\n\s*\/\/ autoarranque/);
  assert.match(html, /ASIST=\{sel:'',activo:''/);
});

test("las caras salen solo de digitalavatar.ai (https) con id de la lista cerrada", () => {
  for (const a of ASISTENTES) {
    const u = new URL(urlCara(a));
    assert.equal(u.protocol, "https:");
    assert.equal(u.hostname, "digitalavatar.ai");
  }
  assert.match(urlCara("bugito"), /personaje=bugito$/);
  assert.equal(urlCara("admirito"), CARA_BASE);
  assert.equal(urlCara("no-existe"), "");
  assert.equal(urlCara("../../x"), "");
});

test("buscarAsistente y consejos", () => {
  assert.equal(buscarAsistente("/Bugito").id, "bugito");
  assert.equal(buscarAsistente("El Arquitecto").id, "arquitecto");
  assert.equal(buscarAsistente("good").id, "admirito");
  assert.equal(buscarAsistente("zzz"), null);
  assert.equal(consejo("bugito", 0), ASISTENTES.find((a) => a.id === "bugito").tips[0]);
  assert.equal(consejo("bugito", 4), consejo("bugito", 0));
  assert.equal(consejo("bugito", -1), consejo("bugito", 3));
  assert.equal(consejo("nadie", 0), "");
});

test("consejos sin claves, IPs ni PIN", () => {
  const todo = JSON.stringify(ASISTENTES);
  assert.doesNotMatch(todo, /\b\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}\b/);
  assert.doesNotMatch(todo, /(token|secret|password|contraseña)\s*[:=]/i);
});

test("Ejecutar: admirito, bugito, asistentes, asistente <x>, asistente cerrar", () => {
  assert.deepEqual({ a: parseRunAsistente("admirito").action, id: parseRunAsistente("admirito").id }, { a: "asistente", id: "admirito" });
  assert.equal(parseRunAsistente("/bugito").id, "bugito");
  assert.equal(parseRunAsistente("asistentes").id, "");
  assert.equal(parseRunAsistente("asistente luna").id, "luna");
  assert.equal(parseRunAsistente("asistente neo").id, "neo");
  assert.equal(parseRunAsistente("asistente cerrar").cerrar, true);
  assert.equal(parseRunAsistente("asistente xx").ok, false);
  // no pisa otros comandos de Win95
  for (const c of ["neo", "demo", "cli", "codex", "icqgram", "matrix", "good", ""]) assert.equal(parseRunAsistente(c), null, c);
});

test("retícula: cabezales ordenables (Asistente, Rol, Tipo, Estado)", () => {
  const f = filasAsistentes();
  assert.equal(f.length, ASISTENTES.length);
  assert.match(html, /var cols=\[\['Asistente',130\],\['Rol',230\],\['Tipo',70\],\['Estado',60\]\]/);
  assert.match(html, /wireGridSort\(box,'asist:lista',asPintarLista,null\)/);
  assert.match(html, /gridAplicar\(L\.filasAsistentes\(\),'asist:lista'/);
});

test("Win95: Inicio → Programas, Configuración y Ejecutar lo lanzan", () => {
  assert.match(html, /label:'Asistentes Admira…',fn:function\(\)\{ openAsistentes\(\); \}/);
  assert.match(html, /item\('startProg','Asistentes Admira…',function\(\)\{ openAsistentes\(\); \}\)/);
  assert.match(html, /r\.action==='asistente'\)\{ asDespachar\(r\)/);
  assert.match(html, /parseRunAsistente/);
  assert.match(html, /import \* as Win95Asistentes from '\/win95-asistentes-lib\.mjs/);
  assert.match(headers, /\/win95-asistentes-lib\.mjs\r?\n\s+Cache-Control/);
});

test("seguridad: marco sin permisos, ventana normal (no fija encima), nada de puntero ni foco robado", () => {
  const bloque = html.slice(html.indexOf("/* ---------- Asistentes de Admira"), html.indexOf("function fillStartSub"));
  assert.match(bloque, /setAttribute\('sandbox','allow-scripts allow-same-origin'\)/);
  assert.match(bloque, /referrerpolicy','no-referrer'/);
  assert.doesNotMatch(bloque, /setAttribute\('allow'/);
  assert.doesNotMatch(bloque, /\.focus\(\)/); // no roba el foco del teclado
  assert.doesNotMatch(bloque, /requestPointerLock|cursor\s*[:=]|mousemove|moveTo/);
  const css = html.slice(html.indexOf("/* Asistentes de Admira (Carlos"), html.indexOf("#asigw.dlg .body"));
  assert.doesNotMatch(css, /position:\s*fixed|z-index/); // sin z-index propio: sigue el orden normal de ventanas
  assert.match(css, /prefers-reduced-motion/);
});

test("no toca player.html, :8765, admira.exe, :4749 ni estado.json", () => {
  const bloque = html.slice(html.indexOf("/* ---------- Asistentes de Admira"), html.indexOf("function fillStartSub"));
  assert.doesNotMatch(bloque + readFileSync(join(raiz, "win95-asistentes-lib.mjs"), "utf8"), /player\.html|8765|admira\.exe|4749|estado\.json/i);
});

test("Ejecutar explica los 10 asistentes: quién es cada uno y el comando exacto", () => {
  const dlg = html.slice(html.indexOf("function openRunDlg"), html.indexOf("function closeDialogs"));
  for (const cmd of ["admirito", "luna", "asistente neo", "bugito", "arquitecto", "creativo", "comercial", "angelito", "supervisor", "musicologo", "asistentes", "asistente cerrar"]) {
    assert.match(dlg, new RegExp("<b>" + cmd + "</b>"), cmd);
  }
  assert.match(dlg, /Admirito, anfitrión de las demos/);
  assert.match(dlg, /Luna, anfitriona web más humana/);
  assert.match(dlg, /Neo, MetaHuman/);
  assert.match(dlg, /Bugito, rompe un player virtual/);
  assert.match(dlg, /El Arquitecto, crea y reforma Xpacios/);
  assert.match(dlg, /El Creativo, ideas y piezas/);
  assert.match(dlg, /El Comercial, cierra la conversación/);
  assert.match(dlg, /Angelito, el contrapunto bueno de Bugito/);
  assert.match(dlg, /El Supervisor, vigila y abre incidencias/);
  assert.match(dlg, /abre la lista para elegir/);
  assert.match(dlg, /oculta el asistente/);
  assert.match(dlg, /Por defecto no sale ninguno/);
  // el texto antiguo del Modo Experto ya no es el mensaje principal
  assert.doesNotMatch(dlg, /Escriba un comando del Modo Experto \(con o sin \/\)/);
});

test("seleccionar conserva la fila para doble clic y permite Invocar o Enter", async () => {
  const { runInNewContext } = await import('node:vm');
  const handlers = {};
  const rows = ['admirito', 'bugito'].map(id => ({
    getAttribute: () => id,
    classList: { toggle(_name, selected) { this.selected = selected; } },
    closest() { return this; },
  }));
  const button = { disabled: true, addEventListener(type, handler) { handlers['button:' + type] = handler; } };
  const invocations = [];
  let closed = 0;
  const noopElement = { addEventListener() {} };
  const panel = { addEventListener(type, handler) { handlers['panel:' + type] = handler; } };
  const list = { addEventListener(type, handler) { handlers[type] = handler; } };
  const state = { wired: false, sel: '' };
  const context = {
    ASIST: state,
    qs(selector) { return selector === '#asistLista' ? list : selector === '#asistInvocar' ? button : selector === '#asistw' ? panel : noopElement; },
    qsa() { return rows; },
    asMostrar(id) { invocations.push(id); }, closeAsistentes() { closed++; },
    asPintarLista() { throw new Error('seleccionar no debe reconstruir las filas'); },
    asOcultar() {}, makeDraggable() {}, minimize() {}, focusWin() {}, asOtroConsejo() {}, openAsistentes() {}, asJugarDemo() {}, asMicAlternar() {}, asAltavozClic() {}, asClipArrancar() {}, asTeatroAlternar() {}, asTeatroSalir() {}, asEscenarioNotas() {},
  };
  runInNewContext(html.slice(html.indexOf('function asCablear(){'), html.indexOf('function openAsistentes(){')), context);
  context.asCablear();
  handlers.click({ target: rows[0] });
  assert.equal(state.sel, 'admirito');
  assert.equal(button.disabled, false);
  assert.equal(rows[0].classList.selected, true);
  handlers.click({ target: rows[1] });
  handlers.click({ target: rows[1] });
  assert.equal(rows[0].classList.selected, false);
  assert.equal(rows[1].classList.selected, true);
  handlers.dblclick({ target: rows[1] });
  assert.deepEqual(invocations, ['bugito']);
  assert.equal(closed, 1);
  handlers['panel:keydown']({ key: 'Enter', target: { closest() { return null; } }, preventDefault() {} });
  assert.deepEqual(invocations, ['bugito', 'bugito']);
  handlers['button:click']();
  assert.deepEqual(invocations, ['bugito', 'bugito', 'bugito']);
  assert.equal(closed, 3);
});
