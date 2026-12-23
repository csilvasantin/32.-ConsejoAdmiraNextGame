import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  KEY_HACKEO, PCS, VELOCIDADES, PROYECTO_PRINCIPAL_PC, PROYECTOS, ACTIVO_MAX_MS, VIVO_MS,
  estadoVacio, normalizarEstado, aplicarOrden, resumenPublico, lineaSegura, lineasDeProyecto, rotuloSeguro, crearTeclador,
} from "./win95-hackeo-lib.mjs";
import { parseRunCommand } from "./win95-experto-lib.mjs";
import { onRequestGet, onRequestPost } from "./functions/api/win95/hackeo.js";

const raiz = dirname(fileURLToPath(import.meta.url));
const leer = (f) => readFileSync(join(raiz, f), "utf8");
const T0 = Date.parse("2026-12-03T12:00:00Z");

function kvMem() {
  const m = new Map();
  return { m, get: async (k) => (m.has(k) ? m.get(k) : null), put: async (k, v) => { m.set(k, String(v)); } };
}
async function sesion(tipo = "persona") {
  const { emitir, COOKIE } = await import("./functions/_puerta.js");
  const firma = "firma-de-prueba-win95-hackeo-0123456789abcdef";
  return { firma, cookie: `${COOKIE}=${(await emitir(firma, tipo, "arquitecto")).valor}` };
}
const URLB = "https://admira.live/api/win95/hackeo";
const get = (cookie) => new Request(URLB, { headers: cookie ? { Cookie: cookie } : {} });
const post = (cookie, body, h = {}) => new Request(URLB, { method: "POST", headers: { ...(cookie ? { Cookie: cookie } : {}), Origin: "https://admira.live", "Content-Type": "application/json", ...h }, body: JSON.stringify(body) });
const sinGoogle = async () => ({ ok: false, status: 401, json: async () => ({}) });

test("mapa por defecto: AdmiraNeXT01–05 ↔ los 5 proyectos principales, documentado y completo", () => {
  assert.deepEqual(PCS, ["01", "02", "03", "04", "05"]);
  assert.deepEqual(PROYECTO_PRINCIPAL_PC, { "01": "studio", "02": "store", "03": "tv", "04": "app", "05": "biz" });
  for (const k of Object.values(PROYECTO_PRINCIPAL_PC)) assert.ok(PROYECTOS[k], k);
  assert.match(leer("win95-hackeo-lib.mjs"), /PROYECTO PRINCIPAL POR EQUIPO/);
  assert.deepEqual(VELOCIDADES, [1, 10, 50, 100, 1000]);
});

test("órdenes: lanzar, velocidad, pausa, proyecto y parar; entradas raras se rechazan", () => {
  let e = estadoVacio();
  assert.equal(e.activo, false);
  let r = aplicarOrden(e, { accion: "lanzar" }, T0, "Carlos"); assert.ok(r.ok); e = r.estado;
  assert.equal(e.activo, true); assert.deepEqual(e.pcs, PCS); assert.ok(e.sesion);
  r = aplicarOrden(e, { accion: "velocidad", velocidad: 100 }, T0 + 1); assert.equal(r.estado.velocidad, 100); e = r.estado;
  assert.equal(aplicarOrden(e, { accion: "velocidad", velocidad: 7 }, T0).ok, false);
  assert.equal(aplicarOrden(e, { accion: "velocidad", velocidad: "1000; drop" }, T0).ok, false);
  r = aplicarOrden(e, { accion: "pausa", pausa: true }, T0); assert.equal(r.estado.pausa, true); e = r.estado;
  r = aplicarOrden(e, { accion: "proyecto", pc: "03", proyecto: "pixeria" }, T0); assert.equal(r.estado.proyectos["03"], "pixeria"); assert.equal(r.estado.proyectos["01"], "studio"); e = r.estado;
  assert.equal(aplicarOrden(e, { accion: "proyecto", pc: "06", proyecto: "tv" }, T0).ok, false);
  assert.equal(aplicarOrden(e, { accion: "proyecto", pc: "01", proyecto: "../../etc/passwd" }, T0).ok, false);
  assert.equal(aplicarOrden(e, { accion: "lanzar", pcs: ["macstudio"] }, T0).ok, false);
  assert.equal(aplicarOrden(e, { accion: "borrar-todo" }, T0).ok, false);
  r = aplicarOrden(e, { accion: "parar" }, T0); assert.equal(r.estado.activo, false);
});

test("un hackeo olvidado se apaga solo a las 6 h y el latido marca equipos vivos", () => {
  let e = aplicarOrden(estadoVacio(), { accion: "lanzar" }, T0).estado;
  assert.equal(resumenPublico(e, T0 + 1000).activo, true);
  assert.equal(resumenPublico(e, T0 + ACTIVO_MAX_MS + 1).activo, false);
  e = aplicarOrden(e, { accion: "latido", pc: "04" }, T0 + 5000).estado;
  const r = resumenPublico(e, T0 + 6000);
  assert.equal(r.conectados["04"].vivo, true); assert.equal(r.conectados["01"].vivo, false);
  assert.equal(resumenPublico(e, T0 + 5000 + VIVO_MS + 1).conectados["04"].vivo, false);
  assert.equal(aplicarOrden(e, { accion: "latido", pc: "09" }, T0).ok, false);
});

test("el código que se enseña no lleva claves, IPs ni MACs", () => {
  const SIN = [
    'const token = "abc123abc123abc123"', "password: hunter2", "api_key=AKIAABCDEFGHIJKLMNOP",
    "-----BEGIN PRIVATE KEY-----", "Authorization: Bearer abcdefghijklmnop",
  ];
  for (const s of SIN) assert.equal(lineaSegura(s), null, s);
  const l = lineaSegura("ssh root@192.168.1.5 mac aa:bb:cc:dd:ee:ff host pc.tail1234.ts.net");
  assert.doesNotMatch(l, /192\.168|aa:bb|tail1234/);
  assert.match(l, /0\.0\.0\.0/); assert.match(l, /00:00:00:00:00:00/);
  assert.equal(lineaSegura("a b ".repeat(200)).length <= 160, true);
  const L = lineasDeProyecto({ project: "demo", files: [{ path: "a/b.mjs", lines: ["const ip = '10.0.0.7';", 'const secret = "zzzzzzzzzzzz"', "export const x = 1;"] }] });
  const txt = L.join("\n");
  assert.match(txt, /a\/b\.mjs/); assert.match(txt, /export const x = 1;/);
  assert.doesNotMatch(txt, /10\.0\.0\.7|zzzzzzzzzzzz/);
  assert.deepEqual(rotuloSeguro({ banner: ["█▀ <script>alert(1)</script>"] }).join("").includes("<"), false);
});

test("teclador: a más velocidad salen más caracteres, la pausa (dt 0) no avanza y ×1000 va de verdad rápido", () => {
  const lineas = Array.from({ length: 400 }, (_, i) => "linea " + i + " " + "x".repeat(30));
  const a = crearTeclador(lineas), b = crearTeclador(lineas), c = crearTeclador(lineas);
  a.teclear(1000, 1); b.teclear(1000, 100); c.teclear(1000, 1000);
  assert.ok(b.total > a.total * 20, `×100 (${b.total}) vs ×1 (${a.total})`);
  assert.ok(c.total > b.total * 5, `×1000 (${c.total}) vs ×100 (${b.total})`);
  const antes = a.total; a.teclear(0, 1000); assert.equal(a.total, antes);
  assert.ok(a.texto(10).split("\n").length <= 10);
});

test("endpoint: sin sesión 401; con sesión lee; lanzador manda; solo lectura y otro origen no mandan", async () => {
  const kv = kvMem();
  const { firma, cookie } = await sesion("persona");
  const ro = await sesion("kiosco");
  const env = { CHAT_KV: kv, PUERTA_FIRMA: firma };
  const ctx = (request, extra = {}) => ({ request, env, fetchImpl: sinGoogle, ahora: T0, ...extra });
  assert.equal((await onRequestGet(ctx(get(null)))).status, 401);
  assert.equal((await onRequestPost(ctx(post(null, { accion: "lanzar" })))).status, 401);
  let r = await onRequestGet(ctx(get(cookie)));
  assert.equal(r.status, 200); assert.equal((await r.json()).activo, false);
  assert.match(r.headers.get("Cache-Control") || "", /no-store/);
  r = await onRequestPost(ctx(post(cookie, { accion: "lanzar" })));
  assert.equal(r.status, 200); assert.equal((await r.json()).activo, true);
  r = await onRequestPost(ctx(post(cookie, { accion: "velocidad", velocidad: 50 })));
  const d = await r.json(); assert.equal(d.velocidad, 50);
  assert.ok(kv.m.get(KEY_HACKEO));
  // lo que ve un AdmiraNeXT
  r = await onRequestGet(ctx(get(cookie), { ahora: T0 + 2000 })); assert.equal((await r.json()).velocidad, 50);
  // solo lectura: puede leer y dar latido, no mandar
  assert.equal((await onRequestGet(ctx(get(ro.cookie)))).status, 200);
  assert.equal((await onRequestPost({ ...ctx(post(ro.cookie, { accion: "velocidad", velocidad: 1000 })), env: { ...env, PUERTA_FIRMA: ro.firma } })).status, 403);
  const rr = await sesion("kiosco");
  assert.equal((await onRequestPost({ request: post(rr.cookie, { accion: "latido", pc: "02" }), env: { ...env, PUERTA_FIRMA: rr.firma }, fetchImpl: sinGoogle, ahora: T0 + 3000 })).status, 200);
  assert.equal(JSON.parse(kv.m.get(KEY_HACKEO)).latidos["02"], T0 + 3000);
  // otro origen y cuerpos raros
  assert.equal((await onRequestPost(ctx(post(cookie, { accion: "parar" }, { Origin: "https://malo.example" })))).status, 403);
  assert.equal((await onRequestPost(ctx(post(cookie, { accion: "velocidad", velocidad: 3 })))).status, 400);
  assert.equal((await onRequestPost(ctx(post(cookie, { accion: "x", relleno: "a".repeat(5000) })))).status, 413);
  const mal = new Request(URLB, { method: "POST", headers: { Cookie: cookie, Origin: "https://admira.live" }, body: "{no json" });
  assert.equal((await onRequestPost(ctx(mal))).status, 400);
  // la respuesta no filtra IPs ni correos
  const txt = JSON.stringify(await (await onRequestGet(ctx(get(cookie)))).json());
  assert.doesNotMatch(txt, /@|\b\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}\b/);
});

test("páginas: controlador con parrilla de 5, velocidad y proyecto; vista de PC sincronizada; cursor visible", () => {
  const ctl = leer("windows95/hackeo-control.html"), pc = leer("windows95/hackeo.html"), html = leer("windows95/index.html");
  for (const s of [ctl, pc]) { assert.doesNotMatch(s, /cursor\s*:\s*none/); assert.doesNotMatch(s, /\b\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}\b/); }
  assert.match(ctl, /\/api\/win95\/hackeo/);
  assert.match(ctl, /Lanzar en los 5 AdmiraNeXT/);
  assert.match(ctl, /Parar los 5/);
  assert.match(ctl, /VELOCIDADES\.forEach/);
  assert.match(ctl, /accion: "proyecto"/);
  assert.match(ctl, /PCS\.forEach/);
  assert.match(ctl, /win95:hackeo-cerrar/);
  assert.match(pc, /\/api\/win95\/hackeo/);
  assert.match(pc, /\/control\/hackeo-corpus\//);
  assert.match(pc, /requestAnimationFrame/);
  assert.match(pc, /win95:hackeo-parado/);
  assert.match(html, /function hackeoVigila\(/);
  assert.match(html, /accion:'latido'/);
  assert.match(html, /sync=1/);
  assert.match(html, /r\.action==='equipo'/);
});

test("Ejecutar: «hackeo» abre el lanzador, «hackeo pc» la vista local, «equipo NN» identifica", () => {
  assert.equal(parseRunCommand("hackeo").modo, "control");
  assert.equal(parseRunCommand("hackeo control").modo, "control");
  assert.equal(parseRunCommand("hackeo pc").modo, "pc");
  const e = parseRunCommand("equipo 03"); assert.equal(e.action, "equipo"); assert.equal(e.pc, "03");
  assert.equal(parseRunCommand("equipo 3").pc, "03");
  assert.notEqual(parseRunCommand("equipo 06").action, "equipo");
  assert.notEqual(parseRunCommand("equipo 00").action, "equipo");
});

test("el script de AdmiraNeXT abre Win95 con ?pc=NN y no toca player, kiosco ni estado.json", () => {
  const ps = leer("fleet/windows/admiranext-modo.ps1");
  assert.match(ps, /\$destino = "\/windows95\/\?pc=\$Pc"/);
  assert.match(ps, /'https:\/\/admira\.live' \+ \$destino/);   // sin llave de dispositivo: la URL de siempre
});

test("bucle sin fin: al acabar la secuencia vuelve a empezar (numeración incluida) hasta que se pare", () => {
  const lineas = ["uno", "dos", "tres"];
  const t = crearTeclador(lineas);
  assert.equal(t.vueltas, 0);
  t.teclear(28 * 12, 1);                 // 12 caracteres: «uno\ndos\ntres\n» son 4+4+5 = 13 → aún en la primera pasada
  assert.equal(t.vueltas, 0);
  t.teclear(28 * 2, 1);                  // pasa de la última línea → vuelve al principio
  assert.equal(t.vueltas, 1);
  assert.match(t.texto(10), /^\s+10\s+\S*$/m, "tras la vuelta la numeración empieza de nuevo en 10");
  t.teclear(28 * 13 * 50, 1);            // muchas pasadas más: nunca se detiene
  assert.ok(t.vueltas >= 50, "vueltas " + t.vueltas);
  assert.ok(t.total >= 150, "líneas acumuladas " + t.total);
  const a = crearTeclador(lineas), b = crearTeclador(lineas);
  a.teclear(1000, 10); b.teclear(1000, 1000);
  assert.ok(b.vueltas > a.vueltas * 20, "×1000 da más vueltas que ×10");
  // una sola línea también hace bucle y no se cuelga
  const u = crearTeclador(["x"]); u.teclear(28 * 10, 1); assert.ok(u.vueltas >= 4);
});

test("Parar de un equipo o de los cinco: la lista se acorta; al quedar vacía se para todo; lanzar uno suma", () => {
  let e = aplicarOrden(estadoVacio(), { accion: "lanzar" }, T0).estado;
  let r = aplicarOrden(e, { accion: "parar", pcs: ["03"] }, T0 + 1); assert.ok(r.ok);
  assert.deepEqual(r.estado.pcs, ["01", "02", "04", "05"]); assert.equal(r.estado.activo, true);
  assert.equal(resumenPublico(r.estado, T0 + 2).pcs.includes("03"), false);
  e = r.estado;
  r = aplicarOrden(e, { accion: "lanzar", pcs: ["03"] }, T0 + 3); assert.deepEqual(r.estado.pcs.sort(), PCS); e = r.estado;
  for (const pc of ["01", "02", "03", "04"]) e = aplicarOrden(e, { accion: "parar", pcs: [pc] }, T0 + 4).estado;
  assert.equal(e.activo, true); assert.deepEqual(e.pcs, ["05"]);
  e = aplicarOrden(e, { accion: "parar", pcs: ["05"] }, T0 + 5).estado;
  assert.equal(e.activo, false, "al parar el último equipo no queda nada en marcha");
  assert.equal(aplicarOrden(e, { accion: "parar", pcs: ["macstudio"] }, T0).ok, false);
  // parar sin lista = los cinco a la vez
  const todos = aplicarOrden(aplicarOrden(estadoVacio(), { accion: "lanzar" }, T0).estado, { accion: "parar" }, T0 + 1).estado;
  assert.equal(todos.activo, false);
});

test("páginas: el lanzador tiene Parar por equipo y Parar los 5; la vista del PC repite hasta Esc", () => {
  const ctl = leer("windows95/hackeo-control.html"), pc = leer("windows95/hackeo.html"), html = leer("windows95/index.html");
  assert.match(ctl, /accion: "parar", pcs: \[pc\]/);
  assert.match(ctl, /Parar los 5/);
  assert.match(ctl, /EN BUCLE/);
  assert.match(ctl, /tk\.vueltas|T\.tk\.vueltas/);
  assert.match(pc, /tk\.vueltas/);
  assert.match(pc, /parar\(\)/);                       // Esc/Parar sigue siendo la única salida local
  assert.doesNotMatch(pc, /win95:hackeo-parado"\); \}\s*$/m);
  // la vista del PC se cierra sola solo si el lanzador la saca de la lista o para
  assert.match(pc, /d\.pcs\.indexOf\(pc\) < 0/);
  assert.match(html, /!mio&&HACKEO\.on&&HACKEO\.modo==='pc'/);
});

test("lanzador: la parrilla enseña TODOS los proyectos del corpus y marca los de cada AdmiraNeXT", () => {
  const ctl = leer("windows95/hackeo-control.html");
  assert.match(ctl, /\/control\/hackeo-corpus\/index\.json/);
  assert.match(ctl, /lista\.forEach\(crearTile\)/);
  assert.match(ctl, /asignados\[k\]/);
  assert.match(ctl, /"→ " \+ a\.join/);
  assert.match(ctl, /id="equipos"/);          // y a la vez los controles de los 5 equipos
  assert.match(ctl, /id="rejilla"/);
  assert.match(ctl, /cargaEscalonada/);       // 13 proyectos sin bloquear la página
  assert.doesNotMatch(ctl, /cursor\s*:\s*none/);
});

test("identificación sin teclear: un Win95 de Windows sin número pregunta con un clic y los Mac no", () => {
  const html = leer("windows95/index.html");
  assert.match(html, /function hackeoEsWindows\(/);
  assert.match(html, /\/Windows\/i\.test\(navigator\.userAgent/);
  assert.match(html, /if\(!hackeoPcId\(\)&&!hackeoEsWindows\(\)\) return;/);
  assert.match(html, /¿Qué AdmiraNeXT es este equipo\?/);
  assert.match(html, /hackeoGuardaPc\(pc\); hackeoQuitaPregunta\(\)/);
  assert.match(html, /w>=3000\?\['01','03','05'\]/);   // ultrawide: 01, 03, 05
  assert.match(html, /\['02','04'\]/);                  // doble monitor: 02, 04
  assert.match(html, /if\(d\.activo\) hackeoPregunta\(d\.sesion\)/);   // solo pregunta si hay un hackeo en marcha
  assert.doesNotMatch(html.slice(html.indexOf("function hackeoPregunta"), html.indexOf("function hackeoVigila")), /\.focus\(\)/, "el aviso no roba el foco");
});

test("el total de líneas de todos los proyectos sale del corpus real y se ve en el lanzador y en cada AdmiraNeXT", () => {
  const ctl = leer("windows95/hackeo-control.html"), pc = leer("windows95/hackeo.html");
  for (const s of [ctl, pc]) {
    assert.match(s, /\/control\/hackeo-corpus\/index\.json/);
    assert.match(s, /lines_total_all/);
    assert.match(s, /Σ AdmiraNeXT /);
    assert.doesNotMatch(s, /lines_total_all\s*=\s*\d/, "ninguna cifra escrita a mano");
    assert.doesNotMatch(s, /\b\d{1,3}(?:\.\d{3}){2,}\s*líneas/, "ninguna cifra inventada");
  }
  // como en el hackeo de /control: Σ arriba, debajo las tecleadas, y el nº de proyectos
  assert.match(ctl, /id="hkCorpusTotal"/); assert.match(ctl, /id="hkLineCount"/); assert.match(ctl, /id="hkProjCount"/);
  assert.match(ctl, /class="hk-contadores"/);
  assert.match(ctl, /aporta /);                       // detalle por proyecto en el tooltip
  assert.match(ctl, /p\.lines_total/);                // líneas de cada proyecto en su casilla
  assert.match(pc, /id="total"/); assert.match(pc, /pj\.lines_total/);
});

test("nivel de programación por el endpoint: login obligatorio, vale para todos o por equipo, y no se cuela un valor raro", async () => {
  const kv = kvMem();
  const { firma, cookie } = await sesion("persona");
  const env = { CHAT_KV: kv, PUERTA_FIRMA: firma };
  const ctx = (request, extra = {}) => ({ request, env, fetchImpl: sinGoogle, ahora: T0, ...extra });
  assert.equal((await onRequestPost(ctx(post(null, { accion: "nivel", nivel: "go" })))).status, 401);
  let d = await (await onRequestPost(ctx(post(cookie, { accion: "nivel", nivel: "rust" })))).json();
  assert.equal(d.nivel, "rust"); assert.deepEqual(d.niveles, {});
  d = await (await onRequestPost(ctx(post(cookie, { accion: "nivel", pc: "03", nivel: "asm" })))).json();
  assert.equal(d.nivel, "rust"); assert.equal(d.niveles["03"], "asm");
  d = await (await onRequestGet(ctx(get(cookie)))).json();
  assert.equal(d.niveles["03"], "asm"); assert.deepEqual(d.nivelesValidos, ["original", "go", "rust", "asm"]);
  d = await (await onRequestPost(ctx(post(cookie, { accion: "nivel", nivel: "go" })))).json();
  assert.deepEqual(d.niveles, {}, "el nivel de todos borra los ajustes por equipo");
  assert.equal((await onRequestPost(ctx(post(cookie, { accion: "nivel", nivel: "cobol" })))).status, 400);
  assert.equal((await onRequestPost(ctx(post(cookie, { accion: "nivel", pc: "09", nivel: "go" })))).status, 400);
  assert.equal((await onRequestPost(ctx(post(cookie, { accion: "nivel", nivel: "<script>" })))).status, 400);
});

test("pantallaCompleta y velocidad al lanzar: estado, API y lanzador (t201u)", () => {
  const e0 = estadoVacio();
  assert.equal(e0.pantallaCompleta, false);
  const r1 = aplicarOrden(e0, { accion: "pantalla", pantallaCompleta: true }, 1000, "Carlos");
  assert.equal(r1.ok, true);
  assert.equal(r1.estado.pantallaCompleta, true);
  assert.equal(resumenPublico(r1.estado, 1000).pantallaCompleta, true);

  const r2 = aplicarOrden(e0, { accion: "lanzar", pcs: ["01", "03"], pantallaCompleta: true, velocidad: 100 }, 2000, "Carlos");
  assert.equal(r2.ok, true);
  assert.equal(r2.estado.pantallaCompleta, true);
  assert.equal(r2.estado.velocidad, 100);
  assert.deepEqual(r2.estado.pcs, ["01", "03"]);

  const r3 = aplicarOrden(r2.estado, { accion: "pantalla", pantallaCompleta: false }, 3000, "Carlos");
  assert.equal(r3.ok, true);
  assert.equal(r3.estado.pantallaCompleta, false);
});

test("hackeo-control.html, hackeo.html, index.html y hackeo-escucha.ps1: pantalla completa y selector de velocidad completo (t201u)", () => {
  const ctrlHtml = readFileSync(new URL("./windows95/hackeo-control.html", import.meta.url), "utf8");
  assert.match(ctrlHtml, /id="pantallaCompleta"/);
  assert.match(ctrlHtml, /accion:\s*"pantalla"/);
  assert.match(ctrlHtml, /pantallaCompleta:\s*!!S\.pantallaCompleta/);

  const hkHtml = readFileSync(new URL("./windows95/hackeo.html", import.meta.url), "utf8");
  assert.match(hkHtml, /id="vels"/);
  assert.match(hkHtml, /VELOCIDADES/);
  assert.match(hkHtml, /id="pantallaCompleta"/);
  assert.match(hkHtml, /seleccionaVelocidad/);
  assert.match(hkHtml, /win95:hackeo-fullscreen/);

  const idxHtml = readFileSync(new URL("./windows95/index.html", import.meta.url), "utf8");
  assert.match(idxHtml, /id="hackeoFrame"[^>]*allow="fullscreen"/);
  assert.match(idxHtml, /win95:hackeo-fullscreen/);
  assert.match(idxHtml, /var fsQ=/);

  const escPs1 = readFileSync(new URL("./fleet/windows/hackeo-escucha.ps1", import.meta.url), "utf8");
  assert.match(escPs1, /pantallaCompleta/);
  assert.match(escPs1, /-PantallaCompleta/);
  assert.match(escPs1, /-Velocidad/);
});
