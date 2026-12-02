// t1420u (Carlos, 28-11-2026 19:32): el estado de ICQGram se lee al cargar, cada 15 min mientras Win95 está visible y al cambiar algo;
// la lista de consejeros va plegada si nadie está en uso y se despliega al abrir ICQGram. La prueba en navegador está en
// el informe de la misión (Playwright con reloj falso); aquí se fijan las reglas en el código para que nadie las deshaga.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const raiz = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(raiz, "windows95/index.html"), "utf8");
const fn = (nombre) => { const i = html.indexOf("function " + nombre + "("); assert.ok(i > 0, "falta " + nombre); return html.slice(i, html.indexOf("\n}", i) + 2); };

test("ICQGram: la presencia se lee cada 15 min (900 s), no cada 30 s", () => {
  assert.match(html, /presencia:\{ url:'\/api\/win95\/presencia', cadaSeg:900 \}/);
  assert.doesNotMatch(html, /cadaSeg:30\b/);
  assert.match(html, /ICQ_REF=\{cadaMs:900000,gapMs:5000/);
  assert.doesNotMatch(fn("presenciaVigilar"), /setInterval/, "sin sondeo periódico fijo");
});

test("ICQGram: lectura al cargar, con el mismo paquete presencia + DeepAgents + misiones", () => {
  assert.match(fn("presenciaVigilar"), /icqEstadoRefrescar\('carga',0,true\)/);
  assert.match(fn("icqEstadoRefrescar"), /presenciaCargar\(\); deepCargar\(\); equiposCargar\(\); loadMisiones\(true\);/);
});

test("ICQGram: oculto no hay temporizador ni petición (Page Visibility API)", () => {
  const prog = fn("icqEstadoProgramar"), ref = fn("icqEstadoRefrescar"), vis = fn("icqEstadoVisibilidad");
  assert.match(prog, /if\(!icqgLive\(\)\|\|document\.hidden\) return;/);
  assert.match(ref, /if\(!forzar&&\(!icqgLive\(\)\|\|document\.hidden\)\) return false;/);
  assert.match(vis, /if\(document\.hidden\)\{ clearTimeout\(ICQ_REF\.timer\)/);
  assert.match(html, /document\.addEventListener\('visibilitychange',icqEstadoVisibilidad\)/);
});

test("ICQGram: al volver a verse, lectura inmediata solo si el dato tiene 15 min o más", () => {
  assert.match(fn("icqEstadoVisibilidad"), /icqEstadoSiViejo\(ICQ_REF\.cadaMs,'visible'\)/);
  assert.match(fn("icqEstadoSiViejo"), /now\(\)-ICQ_REF\.at>=maxMs/);
});

test("ICQGram: cambios que lanzan lectura inmediata (con mínimo de 5 s entre lecturas)", () => {
  assert.match(html, /window\.addEventListener\('icqgram:cambio'/);
  assert.match(html, /icqCambio\('hilo'\)/);      // turno nuevo de un consejero en el hilo abierto
  assert.match(html, /icqCambio\('envio'\)/);     // mensaje enviado a un consejero
  assert.match(fn("icqEstadoRefrescar"), /ICQ_REF\.trail=setTimeout/);   // la ráfaga se agrupa en una lectura rezagada
});

test("ICQGram: consejero en uso = chat abierto, mensaje sin leer, trabajando por latido o respuesta < 15 min", () => {
  const f = fn("icqEnUso");
  assert.match(f, /ICQ\.who===c\.id/); assert.match(f, /ICQ\.pending\[c\.id\]/); assert.match(f, /fuente==='latido'/); assert.match(f, /ICQ_USO_SEG/);
  assert.match(html, /var ICQ_USO_SEG=900;/);
});

test("ICQGram: los grupos de consejeros van plegados si nadie está en uso y se despliegan al abrir ICQGram", () => {
  assert.match(html, /var ICQ_AUTO=\{leyendas:1,actuales:1\};/);
  assert.match(fn("icqGrupoPlegado"), /return !\(lista\|\|\[\]\)\.some\(icqEnUso\);/);
  assert.match(fn("icqGrupoPlegado"), /if\(ICQ_UI\.abierto\) return false;/);
  assert.match(fn("icqExpandirPorUsuario"), /ICQ_UI\.abierto=true/);
  assert.match(fn("openIcq"), /if\(usuario&&MODE==='interactive'\) icqExpandirPorUsuario\(\)/);
  assert.match(html, /case 'chat': openIcq\(true\)/);                 // Inicio / icono
  assert.match(fn("toggleIcqTray"), /openIcq\(true\)/);                // bandeja
  assert.match(fn("toggleTask"), /key==='icq'&&MODE==='interactive'/); // restaurar desde la barra de tareas
  assert.match(fn("takeOver"), /applyWinLayout\(\);/);
  assert.match(fn("takeOver"), /icqEstadoVisibilidad\(\);/);
  assert.doesNotMatch(fn("takeOver"), /openIcq\s*\(/, "al arrancar no se abre ICQGram");
  assert.match(fn("icqFilaAbierta"), /icqEnUso\(c\)/);                 // el consejero en uso sale abierto
});

test("Codex · Trinity conserva su refresco propio de 5 s", () => {
  assert.match(html, /CDX\.timer=setInterval\(function\(\)\{ if\(!document\.hidden&&qs\('#cdx'\)\.style\.display==='block'\) loadCodex\(\); \},5000\);/);
});
