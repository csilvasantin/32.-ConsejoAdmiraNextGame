import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { demoById } from "./win95-demos-lib.mjs";
import { normalizarOrden, MODOS_ENERGIA, PROYECTO_POR_PC, encolar, colaEjecutor } from "./win95-energia-lib.mjs";

const leer = (r) => readFileSync(new URL(r, import.meta.url), "utf8");
const html = leer("./windows95/index.html");

test("Documentos: Hackeo abre el lanzador dentro de Win95 (overlay), no una ventana nueva", () => {
  const d = demoById("hackeo");
  assert.equal(d.label, "Hackeo"); assert.equal(d.action, "demo-hackeo"); assert.equal(d.url, null); assert.equal(d.ico, "demoHack");
  assert.match(html, /if\(d\.action==='demo-hackeo'\|\|d\.id==='hackeo'\)\{ openHackeo\(\); return; \}/);
  assert.doesNotMatch(html, /function openDemoHackeo/);
  assert.doesNotMatch(html, /window\.open\('\/control\/\?hackeo=1&desde=win95'/);
  assert.ok(existsSync(new URL("./windows95/icons/demo-hackeo-32.png", import.meta.url)));
});

test("control: HACKEO lanza todo directo; proyecto fijo por AdmiraNeXT; Volver al control → Win95", () => {
  const c = leer("./control/index.html");
  assert.match(c, /"01":"studio", "02":"store", "03":"tv", "04":"app", "05":"biz"/);
  assert.match(c, /DESDE_WIN95=\/\[\?&\]desde=win95/);
  assert.match(c, /hkPcsLanzar\(ses\)/, "startHack lanza los PC sin pasar por el selector");
  assert.match(c, /async function\(\)\{ await stopHack\(\); if\(DESDE_WIN95\) hkVolverWin95\(\); \}/);
  assert.match(c, /location\.href="\/windows95\/"/);
  assert.match(c, /seed: \(hkAsig&&!hkAsig\.fijo\)\?hkAsig\.seed:null/, "el reparto fijo manda sobre la semilla del servidor");
  assert.match(c, /hkPcsReaplicar\(\)/, "velocidad y guion se aplican en caliente");
  assert.doesNotMatch(c.split("\n").filter((l) => /hkPin/.test(l)).join("\n"), /localStorage|sessionStorage|console\.log/, "el PIN solo vive en memoria");
});

test("ajustes del hackeo: velocidad, guion y proyecto por equipo, validados; por defecto 01 studio … 05 biz", () => {
  const o = normalizarOrden({ accion: "hackeo", pcs: ["01", "02"], hackeo: { velocidad: 100, guion: "codigo", proyectos: { "02": "pixeria", "03": "../x" } } }, { real: true });
  assert.deepEqual(o.ajustes, { velocidad: 100, guion: "codigo", proyectos: { "01": "studio", "02": "pixeria", "03": "tv", "04": "app", "05": "biz" } });
  const d = normalizarOrden({ accion: "hackeo", pcs: ["01"], hackeo: { velocidad: 7, guion: "x; rm" } }, { real: true });
  assert.deepEqual(d.ajustes, { velocidad: 1, guion: "intrusion", proyectos: PROYECTO_POR_PC });
  assert.equal(new Set(Object.values(PROYECTO_POR_PC)).size, 5, "nunca el mismo proyecto en dos equipos");
  const est = { ordenes: [], registro: [] };
  const { estado, orden } = encolar(est, o, "t", 1000);
  assert.equal(orden.ajustes.velocidad, 100);
  const cola = colaEjecutor(estado, 2000).pendientes[0];
  assert.deepEqual(cola.pcs, ["01", "02"]); assert.equal(cola.ajustes.guion, "codigo");
  const sinAj = normalizarOrden({ accion: "trabajo", pcs: ["01"] }, { real: true });
  assert.equal(sinAj.ajustes, undefined);
});

test("orden hackeo: solo AdmiraNeXT01–05, nunca Mac Studio / Mac Mini / portátiles", () => {
  assert.ok(MODOS_ENERGIA.includes("hackeo"));
  assert.equal(normalizarOrden({ accion: "hackeo", pcs: ["01", "03", "05"] }, { real: true }).ok, true);
  for (const x of ["macstudio", "macmini", "mbp14", "mbp16"]) assert.equal(normalizarOrden({ accion: "hackeo", pcs: [x] }).ok, false, x);
});

test("emulador: marca AdmiraNeXT, parar con Esc y botón, cursor visible, sin textos destructivos", () => {
  const e = leer("./fleet/windows/hackeo/hackeo.html");
  assert.match(e, /ADMIRA<b>NeXT<\/b> \/\/ HACKEO/);
  assert.match(e, /Escape/); assert.match(e, /id="parar"/);
  assert.doesNotMatch(e, /cursor\s*:\s*none/i);
  assert.doesNotMatch(e, /rm -rf|format c:|wipe|destruc|catarsis/i);
  assert.doesNotMatch(e, /https?:\/\//, "no se conecta a nada");
  assert.match(e, /corpus\/" \+ proj \+ "\.js/, "teclea el código real del proyecto");
  assert.match(e, /q\.get\("vel"\)/); assert.match(e, /q\.get\("guion"\)/);
});

test("modo hackeo en PC: zonas centro (ultrawide) y monitor derecho (02/04), parar = trabajo/kiosko, sin cursor oculto", () => {
  const m = leer("./fleet/windows/admiranext-modo.ps1");
  assert.match(m, /ValidateSet\('kiosko','trabajo','desarrollo','hackeo','win95','estado','monitores','monitor'\)/);
  assert.match(m, /\$Modo -eq 'hackeo'/);
  assert.match(m, /monitor derecho/); assert.match(m, /zona central de la ultrawide/);
  assert.match(m, /chrome-hackeo/);
  assert.match(m, /'01' = 'studio'; '02' = 'store'; '03' = 'tv'; '04' = 'app'; '05' = 'biz'/);
  assert.match(m, /&proj=' \+ \$Proyecto \+ '&vel=' \+ \$Velocidad \+ '&guion=' \+ \$Guion/);
  assert.match(m, /\[void\]\(CerrarHackeo\)/, "trabajo y kiosko cierran el emulador");
  assert.doesNotMatch(m.split("\n").filter((l) => !l.trim().startsWith("#")).join("\n"), /cursor\s*:\s*none|ShowCursor|SetCursorPos/i);
  assert.match(leer("./fleet/panel-encendido/panel.py"), /MODOS = \("kiosko", "trabajo", "hackeo", "desarrollo"\)/);
  assert.match(leer("./fleet/panel-encendido/panel.py"), /hackeo_args\(k, aj\)/);
  assert.match(leer("./fleet/energia-ejecutor.py"), /MODOS = \("kiosko", "trabajo", "hackeo", "desarrollo"\)/);
});

test("03: Codex arriba y la CLI de Smith abajo en la misma columna derecha, sin solapes", () => {
  const m = leer("./fleet/windows/admiranext-modo.ps1");
  assert.match(m, /\$partida = \(\$Pc -eq '03'\)/);
  assert.match(m, /Colocar 'smith' \$sm \$xDer \(\$m\.wy \+ \$hAg\)/);
  const s = leer("./ops/admiranext03/encargo-smith.ps1");
  assert.match(s, /\$lado = \[int\]\[math\]::Floor\(\$m\.ww \/ 4\)/);
  assert.match(s, /x = \$m\.wx \+ \$m\.ww - \$lado/);
});
