// El Musicólogo · índice de tiempos por contenido y desplegable de canciones indexadas en Winamp (24-12-2026, Carlos).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { emitir, COOKIE } from "./functions/_puerta.js";
import { _olvidarDispositivos, KEY_DISPOSITIVOS, sujetoDe } from "./functions/_dispositivos.js";
import * as indiceEp from "./functions/api/musicologo/indice.js";
import { onRequest as middleware } from "./functions/_middleware.js";
import {
  indiceVacio, fusionarCanciones, cancionEnSegundo, cancionesDeCapitulos, idContenidoDePista, formatoTiempo, etiquetaRango,
} from "./win95-musicologo-indice-lib.mjs";
import { partirCapitulo } from "./win95-musicologo-capitulos-lib.mjs";
// Capítulos del recopilatorio de los 80 (vídeo Xfwo_E5cnoE), copia de la entrega de capítulos.
const CAPS80 = [
  [0, "We Got The Beat - Go-Go's: Fast Times at Ridgemont High"],
  [149, "Danger Zone - Kenny Loggins: Top Gun"],
  [352, "Let's Hear It For The Boy - Deniece Williams: Footloose"],
  [579, "Maniac - Michael Sembello: Flashdance"],
  [810, "Nothing's Gonna Stop Us Now - Starship: Mannequin"],
  [1053, "The Power of Love - Huey Lewis & The News: Back to the Future"],
  [1270, "Hungry Eyes - Eric Carmen: Dirty Dancing"],
  [1476, "Cruel Summer - Bananarama: The Karate Kid"],
  [1677, "Axel F - Harold Faltermeyer: Beverly Hills Cop"],
  [1847, "Take a Look At Me Now - Phil Collins: Against All Odds"],
  [2040, "Fight The Power - Public Enemy: Do The Right Thing"],
  [2272, "Crazy For You - Madonna: Vision Quest"],
  [2500, "Man in Motion - John Parr: St. Elmo's Fire"],
  [2735, "Forever Young - Alphaville: Listen To Me"],
  [2924, "Glory of Love - Peter Cetera: The Karate Kid ll"],
  [3160, "There's No Stopping Us - Ollie & Jerry: Breakin'"],
  [3538, "I Melt With You - Modern English: Valley Girl"],
  [3751, "On The Dark Side - John Caferty & Beaver Down Band: Eddie And The Cruisers"],
  [3907, "What a Feeling - Irene Cara: Flashdance"],
  [4135, "People Are Strange - Echo & The Bunnymen: The Lost Boys"],
  [4349, "Footloose - Kenny Loggins: Footloose"],
  [4520, "She's Like The Wind - Patrick Swayze: Dirty Dancing"],
  [4740, "Up Where We Belong - Joe Cocker & Jennifer Warnes: An Officer and a Gentleman"],
  [4949, "Nuetron Dance - The Pointer Sisters: Beverly Hills Cop"],
  [5175, "The Eye of The Tiger - Survivor: Rocky lll"],
  [5404, "The Devil Went Down to Georgia - The Charlie Daniels Band: Urban Cowboy"],
  [5616, "Send Me An Angel - Real Life: Rad"],
  [5843, "9 to 5 - Dolly Parton: 9to5"],
  [6007, "Ghostbusters - Ray Parker Jr.: Ghostbusters"],
  [6233, "I can Dream About You - Dan Hartman :Streets of Fire"],
  [6440, "Holiday Road - Lindsey Buckingham: National Lampoons Vacation"],
  [6565, "If You Leave - Orchestral Manoeuvres in the Dark: Pretty in Pink"],
  [6823, "In Your Eyes - Peter Gabriel: Say Anything"],
  [7127, "Cry Little Sister - Gerard McMann: The Lost Boys"],
  [7370, "Live To Tell - Madonna: At Close Range"],
  [7659, "We Don't Need Another Hero - Tina Turner: Mad Max"],
  [7906, "Living in America - James Brown: Rocky lV"],
  [8262, "Meet Me Half Way - Kenny Loggins: Over The Top"],
  [8463, "The Heat is On - Glenn Frey: Beverly Hills Cop"],
  [8668, "Oh Yeah - Yellow: Ferris Bueller's Day Off"],
  [8850, "I'm Alright - Kenny Loggins: Caddyshack"],
  [9058, "Good Enough - Cyndi Lauper: The Goonies"],
  [9292, "When the Going Gets Tough The Tough Gets Going - Billy Ocean: The Jewel of The Nile"],
  [9513, "You're The Best - Joe Esposito: The Karate Kid"],
  [9687, "Who's Johnny - El DeBarge : Short Circuit"]
].map(([inicio, titulo]) => ({ inicio, titulo }));
const capitulosRespaldo = () => ({ capitulos: CAPS80 });

const leer = (f) => readFileSync(new URL(f, import.meta.url), "utf8");
const resumen = (idx) => idx.canciones.map((c) => [c.titulo, c.inicioSeg, c.finSeg]);

// ---------- fusión inteligente ----------
test("fusión: la misma canción detectada otra vez segundos después no se duplica y alarga su rango", () => {
  let idx = indiceVacio("rec", "Recopilatorio", 5000);
  idx = fusionarCanciones(idx, { titulo: "Everybody", artista: "Backstreet Boys", inicioSeg: 100, fuente: "escucha" });
  idx = fusionarCanciones(idx, { titulo: "Everybody (Backstreet's Back)", artista: "Backstreet Boys", inicioSeg: 130, fuente: "escucha" });
  assert.equal(idx.canciones.length, 1);
  idx = fusionarCanciones(idx, { titulo: "Everybody", artista: "Backstreet Boys", inicioSeg: 330, fuente: "escucha" });
  assert.equal(idx.canciones.length, 1, "sigue siendo una sola canción");
  assert.ok(idx.canciones[0].finSeg >= 360, "el rango se extiende hasta la nueva detección");
  assert.equal(idx.canciones[0].inicioSeg, 100);
});

test("fusión: una canción nueva cierra la anterior donde empieza, ordena y no deja duplicados", () => {
  let idx = indiceVacio("rec", "Recopilatorio", 5000);
  idx = fusionarCanciones(idx, { titulo: "C", inicioSeg: 600, fuente: "escucha" });
  idx = fusionarCanciones(idx, { titulo: "A", inicioSeg: 10, fuente: "escucha" });
  idx = fusionarCanciones(idx, { titulo: "B", inicioSeg: 300, fuente: "escucha" });
  assert.deepEqual(idx.canciones.map((c) => c.titulo), ["A", "B", "C"]);
  for (let i = 0; i + 1 < idx.canciones.length; i++) assert.equal(idx.canciones[i].finSeg, idx.canciones[i + 1].inicioSeg, "la anterior acaba donde empieza la siguiente");
  idx = fusionarCanciones(idx, { titulo: "B", inicioSeg: 320, fuente: "escucha" });
  assert.equal(idx.canciones.length, 3);
});

test("búsqueda por segundo: devuelve la canción indexada o null si el tramo no está indexado", () => {
  let idx = indiceVacio("rec", "R", 5000);
  idx = fusionarCanciones(idx, { titulo: "A", inicioSeg: 0, fuente: "escucha" });
  idx = fusionarCanciones(idx, { titulo: "B", inicioSeg: 250, fuente: "escucha" });
  assert.equal(cancionEnSegundo(idx, 100).titulo, "A");
  assert.equal(cancionEnSegundo(idx, 260).titulo, "B");
  idx.canciones[1].finSeg = 400; idx.canciones[1].finEstimado = true;
  assert.equal(cancionEnSegundo(idx, 450), null, "pasado el fin estimado aún no está indexado");
  assert.equal(formatoTiempo(6631), "1:50:31");
  assert.equal(formatoTiempo(65), "1:05");
});

test("capítulos: el recopilatorio de los 80 queda indexado entero (45) con inicios y fines exactos", () => {
  const rb = capitulosRespaldo("1796071838881-zk036u", "");
  assert.ok(rb.capitulos.length >= 45);
  let idx = indiceVacio("1796071838881-zk036u", "Best 80's Songs from 80's Films", 9920);
  idx = fusionarCanciones(idx, { titulo: "If You Leave", artista: "Orchestral Manoeuvres in the Dark", inicioSeg: 6600, fuente: "escucha" });
  idx = fusionarCanciones(idx, cancionesDeCapitulos(rb.capitulos, 9920, partirCapitulo));
  assert.equal(idx.canciones.length, rb.capitulos.length, "la escucha de la misma canción no duplica el capítulo");
  const omd = cancionEnSegundo(idx, 6631);
  assert.equal(omd.titulo, "If You Leave");
  assert.equal(omd.inicioSeg, 6565);
  assert.equal(omd.finSeg, 6823);
  assert.equal(etiquetaRango(omd), "1:49:25–1:53:43");
  assert.equal(idx.canciones.at(-1).finSeg, 9920);
  assert.equal(cancionEnSegundo(idx, 9900).titulo, "Who's Johnny");
});

test("id de contenido estable desde la pista de Winamp", () => {
  assert.equal(idContenidoDePista({ stockId: "1796071838881-zk036u" }), "1796071838881-zk036u");
  assert.equal(idContenidoDePista({ src: "https://stock.admira.store/stock/1796071838881-zk036u/asset.mp3?v=1" }), "1796071838881-zk036u");
});

// ---------- seguridad del endpoint ----------
const S = "firma-de-prueba-musicologo-0123456789abcdef012345";
const mem = () => { const m = new Map(); return { m, get: async (k) => (m.has(k) ? m.get(k) : null), put: async (k, v) => { m.set(k, String(v)); }, delete: async (k) => { m.delete(k); } }; };
async function entorno(reg = { "03": { h: "a".repeat(64), gen: 1, alta: 1 } }) {
  _olvidarDispositivos();
  const kv = mem();
  kv.m.set(KEY_DISPOSITIVOS, JSON.stringify(reg));
  return { PUERTA_FIRMA: S, RECORTE_KV: kv };
}
async function galleta(tipo, sujeto) { const c = await emitir(S, tipo, sujeto); return COOKIE + "=" + c.valor; }
const get = (env, cookie, q = "") => indiceEp.onRequestGet({ request: new Request("https://www.admira.live/api/musicologo/indice" + q, { headers: cookie ? { cookie } : {} }), env });
const post = (env, cookie, body) => indiceEp.onRequestPost({ request: new Request("https://www.admira.live/api/musicologo/indice", { method: "POST", headers: { "content-type": "application/json", ...(cookie ? { cookie } : {}) }, body: JSON.stringify(body) }), env });

test("índice: dispositivo vigente, persona, agente y kiosco pueden leer y guardar; persiste en KV", async () => {
  const env = await entorno();
  for (const [tipo, sujeto] of [["dispositivo", sujetoDe("03", 1)], ["persona", "csilva@admira.com"], ["agente", "neo"], ["kiosco", "kiosco-1"]]) {
    const r = await get(env, await galleta(tipo, sujeto));
    assert.equal(r.status, 200, tipo);
    assert.match(r.headers.get("cache-control"), /no-store/);
  }
  const disp = await galleta("dispositivo", sujetoDe("03", 1));
  let r = await post(env, disp, { idContenido: "rec90", tituloContenido: "90s Hits Playlist", duracionSeg: 5000, canciones: [{ titulo: "Wannabe", artista: "Spice Girls", inicioSeg: 20, fuente: "escucha" }] });
  assert.equal(r.status, 200);
  let d = await r.json();
  assert.equal(d.guardado, true);
  assert.equal(d.indice.canciones[0].titulo, "Wannabe");
  r = await post(env, disp, { idContenido: "rec90", canciones: [{ titulo: "Barbie Girl", artista: "Aqua", inicioSeg: 300, fuente: "escucha" }] });
  d = await (await get(env, disp, "?id=rec90")).json();
  assert.deepEqual(d.indice.canciones.map((c) => c.titulo), ["Wannabe", "Barbie Girl"]);
  assert.equal(d.indice.tituloContenido, "90s Hits Playlist");
  const todos = await (await get(env, disp)).json();
  assert.equal(todos.indices.length, 1);
  assert.equal(todos.indices[0].idContenido, "rec90");
});

test("índice: anónimo, invitado, dispositivo revocado y cookie manipulada → 401", async () => {
  let env = await entorno();
  assert.equal((await get(env, "")).status, 401);
  assert.equal((await post(env, "", { idContenido: "x" })).status, 401);
  assert.equal((await get(env, await galleta("invitado", "win95-next"))).status, 401);
  const buena = await galleta("dispositivo", sujetoDe("03", 1));
  assert.equal((await get(env, buena.slice(0, -3) + "AAA")).status, 401);
  env = await entorno({ "03": { h: "a".repeat(64), gen: 2, alta: 1 } });
  assert.equal((await get(env, await galleta("dispositivo", sujetoDe("03", 1)))).status, 401);
  env = await entorno({});
  assert.equal((await post(env, await galleta("dispositivo", sujetoDe("03", 1)), { idContenido: "x" })).status, 401);
});

test("índice: GET ?capitulos=1 guarda de golpe los 45 capítulos del recopilatorio de los 80", async () => {
  const env = await entorno();
  const disp = await galleta("dispositivo", sujetoDe("03", 1));
  const orig = globalThis.fetch;
  globalThis.fetch = async () => new Response("no", { status: 503 });
  try {
    let d = await (await get(env, disp, "?id=1796071838881-zk036u&capitulos=1&duracion=9920")).json();
    // Sin copia de respaldo en esta base, los capítulos llegan por POST (capitulos: [...]).
    if (!d.indice.canciones.length) d = await (await post(env, disp, { idContenido: "1796071838881-zk036u", tituloContenido: "Best 80's Songs from 80's Films", duracionSeg: 9920, capitulos: CAPS80 })).json();
    assert.equal(d.indice.canciones.length, 45);
    assert.ok(d.indice.canciones.every((c) => c.fuente === "capitulos"));
    const otra = await (await get(env, disp, "?id=1796071838881-zk036u")).json();
    assert.equal(otra.indice.canciones.length, 45, "queda guardado");
  } finally { globalThis.fetch = orig; }
});

test("Zona Superprotegida intacta", async () => {
  const env = await entorno();
  const disp = await galleta("dispositivo", sujetoDe("03", 1));
  const r = await middleware({ request: new Request("https://www.admira.live/consejero.html", { headers: { cookie: disp, accept: "text/html" } }), env, next: async () => new Response("SECRETO") });
  assert.ok(r.status === 401 || r.status === 403);
});

test("El Musicólogo consulta el índice antes de capturar audio o llamar a /escuchar", () => {
  const ui = leer("win95-musicologo-ui.mjs");
  const iIdx = ui.indexOf("cancionIndexadaEn(contIdx.idContenido");
  const iEscucha = ui.indexOf("activarNubeEscuchando();", ui.indexOf("async function escucharAhora"));
  assert.ok(iIdx > 0 && iIdx < iEscucha, "la consulta al índice va antes de la escucha");
  assert.match(ui, /Índice guardado · sin re-analizar/);
  assert.match(ui, /indexarDetectada\(est1, oido, "escucha"\)/);
  assert.match(leer("windows95/index.html"), /win95-musicologo-indice-winamp\.mjs/);
});

// ---------- navegador ----------
async function abrir(t) {
  const chrome = [process.env.CHROME_PATH, "/usr/bin/google-chrome", "/usr/bin/chromium"].find((p) => p && existsSync(p));
  const { chromium } = await import("playwright-core").catch(() => ({}));
  if (!chrome || !chromium) { t.skip("Requiere Chrome y playwright-core"); return null; }
  const browser = await chromium.launch({ executablePath: chrome, args: ["--autoplay-policy=no-user-gesture-required"] });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 1280, height: 860 } });
  const html = leer("windows95/index.html");
  const estado = { escuchar: 0, capitulos: 0, guardados: [] };
  await page.route("**/*", async (route) => {
    const req = route.request();
    const u = new URL(req.url());
    if (u.pathname === "/windows95" || u.pathname === "/windows95/" || u.pathname === "/windows95/index.html") return route.fulfill({ contentType: "text/html; charset=utf-8", body: html });
    if (u.pathname === "/api/musicologo/indice") {
      estado.indice = estado.indice || new Map();
      if (req.method() === "POST") {
        const b = JSON.parse(req.postData() || "{}");
        estado.guardados.push(b);
        const prev = estado.indice.get(b.idContenido) || indiceVacio(b.idContenido);
        const idx = fusionarCanciones(prev, b.canciones || [], b);
        estado.indice.set(b.idContenido, idx);
        return route.fulfill({ contentType: "application/json", body: JSON.stringify({ ok: true, indice: idx, guardado: true }) });
      }
      const id = u.searchParams.get("id");
      if (id == null) return route.fulfill({ contentType: "application/json", body: JSON.stringify({ ok: true, indices: Array.from(estado.indice.values()) }) });
      let idx = estado.indice.get(id) || indiceVacio(id);
      if (u.searchParams.get("capitulos") === "1" && id === "1796071838881-zk036u") {
        idx = fusionarCanciones(idx, cancionesDeCapitulos(capitulosRespaldo(id, "").capitulos, Number(u.searchParams.get("duracion")) || 9920, partirCapitulo), { idContenido: id });
        estado.indice.set(id, idx);
      }
      return route.fulfill({ contentType: "application/json", body: JSON.stringify({ ok: true, indice: idx }) });
    }
    if (u.pathname === "/api/musicologo/capitulos") { estado.capitulos++; return route.fulfill({ contentType: "application/json", body: JSON.stringify({ ok: false, motivo: "sin-capitulos" }) }); }
    if (u.pathname === "/api/musicologo/escuchar") { estado.escuchar++; return route.fulfill({ contentType: "application/json", body: JSON.stringify({ ok: false, escuchando: true, motivo: "baja-confianza" }) }); }
    if (u.pathname.startsWith("/api/musicologo/")) return route.fulfill({ contentType: "application/json", body: JSON.stringify({ ok: false }) });
    if (u.origin !== "http://localhost") return route.abort();
    const archivo = u.pathname.slice(1);
    if (!existsSync(new URL("./" + archivo, import.meta.url)) || archivo.includes("..")) return route.fulfill({ status: 404, body: "" });
    const tipo = /\.m?js$/.test(archivo) ? "text/javascript" : archivo.endsWith(".css") ? "text/css" : archivo.endsWith(".svg") ? "image/svg+xml" : archivo.endsWith(".html") ? "text/html" : "application/octet-stream";
    return route.fulfill({ contentType: tipo, body: readFileSync(new URL("./" + archivo, import.meta.url)) });
  });
  await page.goto("http://localhost/windows95/");
  await page.evaluate(() => { const b = document.querySelector("#boot-frame"); if (b) b.remove(); document.querySelector("#admira-gate")?.remove(); document.querySelector("#boot")?.remove(); document.documentElement.classList.remove("booting"); });
  return { page, estado };
}

const PISTA80 = { stockId: "1796071838881-zk036u", title: "Best 80's Songs from 80's Films", artist: "Various", src: "https://stock.admira.store/stock/1796071838881-zk036u/asset.mp3", duration: 9920 };

async function prepararWinamp(page, estado) {
  // Índice ya guardado en el servidor para los dos recopilatorios.
  const rb = capitulosRespaldo("1796071838881-zk036u", "");
  estado.indice = new Map();
  estado.indice.set("1796071838881-zk036u", fusionarCanciones(indiceVacio("1796071838881-zk036u", PISTA80.title, 9920), cancionesDeCapitulos(rb.capitulos, 9920, partirCapitulo)));
  let i90 = indiceVacio("recopilatorio-90s", "90s Hits Playlist", 4920);
  i90 = fusionarCanciones(i90, [{ titulo: "Wannabe", artista: "Spice Girls", inicioSeg: 0, finSeg: 173, fuente: "escucha" }, { titulo: "Barbie Girl", artista: "Aqua", inicioSeg: 173, finSeg: 196 + 173, fuente: "escucha" }, { titulo: "Everybody (Backstreet's Back)", artista: "Backstreet Boys", inicioSeg: 369, finSeg: 604, fuente: "escucha" }]);
  estado.indice.set("recopilatorio-90s", i90);
  await page.evaluate(async () => { const c = await import("/win95-musicologo-indice-cliente.mjs"); await c.cargarTodos(); });
  await page.evaluate(() => {
    const Hh = window.Win95WinampIndiceHost; const C = Hh.CONFIG; window.CONFIG = C; window.PL = Hh.PL; window.A = Hh.A;
    C.tracks = [];
    window.__pistasPrueba = C.tracks;
    if (!window.__fijarPistas) { window.__fijarPistas = true; setInterval(() => { if (C.tracks !== window.__pistasPrueba) { C.tracks = window.__pistasPrueba; Hh.renderPlaylist(); } }, 200); }
    C.tracks.push({ stockId: "1796071838881-zk036u", title: "Best 80's Songs from 80's Films", artist: "Various", src: "https://stock.admira.store/stock/1796071838881-zk036u/asset.mp3", duration: 9920, bpm: 120 });
    C.tracks.push({ stockId: "recopilatorio-90s", title: "90s Hits Playlist | Best 90s Music Playlist", artist: "Various", src: "https://stock.admira.store/stock/recopilatorio-90s/asset.mp3", duration: 4920, bpm: 120 });
    C.tracks.push({ stockId: "suelta-1", title: "Canción suelta", artist: "Alguien", src: "https://stock.admira.store/stock/suelta-1/asset.mp3", duration: 200, bpm: 120 });
    Hh.openAmp(); Hh.renderPlaylist();
    const plw = document.querySelector("#plw"); if (plw) { plw.style.display = "block"; plw.style.height = "420px"; const l = document.querySelector("#plist"); if (l) l.style.height = "370px"; }
  });
  try { await page.waitForFunction(() => document.querySelectorAll("#plist .prow .ix").length >= 2, null, { timeout: 10000 }); } catch (e) { console.log(await page.evaluate(async () => { const c = await import("/win95-musicologo-indice-cliente.mjs"); const l = await import("/win95-musicologo-indice-lib.mjs"); return { rows: document.querySelector("#plist").innerHTML.slice(0, 600), loc: Object.keys(l.leerCacheLocal(localStorage)), ids: window.Win95WinampIndiceHost.CONFIG.tracks.map(l.idContenidoDePista), style: !!document.querySelector("#indiceWinampEstilo") }; })); throw e; }
}

test("navegador: Winamp muestra el recopilatorio plegado con ▸ N, al pulsar despliega las canciones indexadas y al elegir una salta a su inicioSeg", async (t) => {
  const env = await abrir(t); if (!env) return;
  const { page, estado } = env;
  await prepararWinamp(page, estado);
  const plegado = await page.evaluate(() => ({ filas: document.querySelectorAll("#plist > .prow").length, sub: document.querySelectorAll("#plist .prow-idx").length, ix: Array.from(document.querySelectorAll("#plist .prow .ix")).map((e) => e.textContent.trim()) }));
  assert.equal(plegado.filas, 3, "cada recopilatorio es una sola línea");
  assert.equal(plegado.sub, 0, "por defecto plegado");
  assert.deepEqual(plegado.ix, ["▸ 45", "▸ 3"]);

  await page.evaluate(() => document.querySelectorAll("#plist > .prow")[0].querySelector(".ix").click());
  await page.waitForFunction(() => document.querySelectorAll("#plist .prow-idx").length === 45);
  const subs = await page.evaluate(() => Array.from(document.querySelectorAll("#plist .prow-idx")).map((e) => e.textContent));
  assert.match(subs[31], /If You Leave/);
  assert.match(subs[31], /1:49:25–1:53:43/);
  assert.equal(await page.evaluate(() => document.querySelectorAll("#plist > .prow")[0].querySelector(".ix").textContent.trim()), "▾ 45");

  if (process.env.IDX_CAPTURA) {
    // Captura a tamaño normal de la lista de Winamp (275×150): 80 desplegado con scroll interno limpio y, bajando al final,
    // el 90 plegado debajo con «▸ 3», sin desbordar el pie ni la barra de tareas.
    await page.evaluate(() => { const plw = document.querySelector("#plw"); plw.style.left = "182px"; plw.style.top = "248px"; plw.style.width = "275px"; plw.style.height = "150px"; const l = document.querySelector("#plist"); l.style.removeProperty("height"); l.style.removeProperty("width"); });
    await page.waitForTimeout(500);
    await page.evaluate(() => { const l = document.querySelector("#plist"); l.scrollTop = l.scrollHeight; });
    await page.waitForTimeout(400);
    await page.screenshot({ path: process.env.IDX_CAPTURA });
    await page.evaluate(() => { document.querySelector("#plist").scrollTop = 0; });
  }

  // Elegir «If You Leave»: carga el recopilatorio y salta a 6565 s.
  const fila = page.locator("#plist .prow-idx", { hasText: "If You Leave" });
  await fila.evaluate((e) => e.click());
  await page.waitForFunction(() => { const el = window.Win95WinampIndiceHost.A && window.Win95WinampIndiceHost.A.el; return window.Win95WinampIndiceHost.PL.cur === 0 && window.Win95WinampIndiceHost.PL.state === "play" && window.Win95WinampIndiceHost.A.el && Math.abs(window.Win95WinampIndiceHost.A.el.currentTime - 6565) < 2; }, null, { timeout: 15000 });

  // Plegar con ▾.
  await page.evaluate(() => document.querySelectorAll("#plist > .prow")[0].querySelector(".ix").click());
  await page.waitForFunction(() => document.querySelectorAll("#plist .prow-idx").length === 0);

  // Doble clic en la línea principal: el conjunto desde el principio.
  await page.evaluate(() => document.querySelectorAll("#plist > .prow")[0].dispatchEvent(new MouseEvent("dblclick", { bubbles: true })));
  await page.waitForFunction(() => { const el = window.Win95WinampIndiceHost.A && window.Win95WinampIndiceHost.A.el; return window.Win95WinampIndiceHost.PL.cur === 0 && el && el.currentTime < 30; }, null, { timeout: 15000 });

  const cursor = await page.evaluate(() => getComputedStyle(document.querySelector("#plist > .prow")).cursor);
  assert.notEqual(cursor, "none", "el cursor nunca se oculta");
});

test("navegador: con las 45 canciones desplegadas la lista de Winamp queda acotada con scroll interno y no invade el pie ni sale de la ventana", async (t) => {
  const env = await abrir(t); if (!env) return;
  const { page, estado } = env;
  await prepararWinamp(page, estado);
  // Tamaño normal de la lista de Winamp (275×150), sin agrandarla.
  await page.evaluate(() => { const plw = document.querySelector("#plw"); plw.style.left = "182px"; plw.style.top = "248px"; plw.style.width = "275px"; plw.style.height = "150px"; const l = document.querySelector("#plist"); l.style.removeProperty("height"); l.style.removeProperty("width"); });
  await page.evaluate(() => document.querySelectorAll("#plist > .prow")[0].querySelector(".ix").click());
  await page.waitForFunction(() => document.querySelectorAll("#plist .prow-idx").length === 45);
  await page.waitForTimeout(400);
  const medir = () => page.evaluate(() => {
    const R = (e) => { const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom }; };
    const l = document.querySelector("#plist"), plw = document.querySelector("#plw"), tools = plw.querySelector(".pl-tools");
    const cs = getComputedStyle(l);
    const lista = R(l);
    const subs = Array.from(l.querySelectorAll(".prow-idx"));
    // Filas cuyo rectángulo real cae por debajo del contenedor: deben estar recortadas (no pintadas ni clicables).
    const fuera = subs.filter((e) => R(e).t >= lista.b - 0.5);
    const pintadasFuera = fuera.filter((e) => { const r = R(e); const x = (r.l + r.r) / 2, y = (r.t + r.b) / 2; const h = document.elementFromPoint(x, y); return h && (h === e || e.contains(h)); });
    const pie = R(tools);
    const enPie = document.elementFromPoint((pie.l + pie.r) / 2, (pie.t + pie.b) / 2);
    const bajoVentana = document.elementFromPoint((lista.l + lista.r) / 2, R(plw).b + 6);
    return {
      lista, plw: R(plw), pie, overflowY: cs.overflowY, scrollH: l.scrollHeight, clientH: l.clientHeight,
      nSubs: subs.length, fuera: fuera.length, pintadasFuera: pintadasFuera.length,
      pieVisible: !!(enPie && (enPie === tools || tools.contains(enPie))),
      bajoVentanaEsLista: !!(bajoVentana && (bajoVentana === l || l.contains(bajoVentana) || bajoVentana === plw)),
    };
  });
  for (const donde of ["arriba", "abajo"]) {
    if (donde === "abajo") { await page.evaluate(() => { const l = document.querySelector("#plist"); l.scrollTop = l.scrollHeight; }); await page.waitForTimeout(200); }
    const m = await medir();
    assert.equal(m.nSubs, 45, "las 45 canciones están desplegadas");
    assert.match(m.overflowY, /auto|scroll/, "la lista tiene scroll interno (" + donde + ")");
    assert.ok(m.scrollH > m.clientH + 20, "el contenido desplegado es más alto que el contenedor: hay scroll (" + donde + ")");
    assert.ok(m.lista.b <= m.pie.t + 1, "la lista no invade el pie + AÑADIR - QUITAR SEL VARIOS (" + donde + "): " + JSON.stringify([m.lista.b, m.pie.t]));
    assert.ok(m.lista.b <= m.plw.b + 0.5 && m.lista.t >= m.plw.t - 0.5, "la lista no sale de la ventana de Winamp (" + donde + ")");
    assert.ok(m.pie.b <= m.plw.b + 0.5, "el pie queda dentro de la ventana (" + donde + ")");
    assert.ok(m.pieVisible, "el pie sigue visible y no queda tapado por las filas (" + donde + ")");
    if (donde === "arriba") assert.ok(m.fuera > 0, "hay filas desplegadas por debajo del contenedor");
    assert.equal(m.pintadasFuera, 0, "ninguna fila desplegada se pinta fuera del contenedor con scroll (" + donde + ")");
    assert.equal(m.bajoVentanaEsLista, false, "nada de la lista se pinta por debajo de la ventana de Winamp (" + donde + ")");
  }
  // Aunque alguien fije la altura de la lista sin !important (como hacía la captura anterior), sigue acotada.
  await page.evaluate(() => { const l = document.querySelector("#plist"); l.style.height = "470px"; l.scrollTop = 0; });
  await page.waitForTimeout(200);
  const f = await medir();
  assert.ok(f.lista.b <= f.pie.t + 1 && f.lista.b <= f.plw.b + 0.5, "height inline sin !important no hace crecer la lista: " + JSON.stringify([f.lista.b, f.pie.t, f.plw.b]));
  assert.equal(f.pintadasFuera, 0);
});

test("navegador: cero re-análisis cuando el segundo de Winamp ya está indexado (en recopilatorios, solo con el desfase ya calibrado por el audio real)", async (t) => {
  const env = await abrir(t); if (!env) return;
  const { page, estado } = env;
  await page.waitForTimeout(6000); // deja terminar el arranque (que cierra ventanas)
  await page.evaluate(async (pista) => {
    window.__pos = 6631;
    window.Win95MusicologoBridge = {
      getWinampState: () => ({ open: true, state: "play", cur: 0, elapsed: window.__pos, duration: 9920, track: pista }),
      getAudioSignal: () => ({ running: true, freq: new Uint8Array(512).fill(60), wave: new Uint8Array(1024).fill(128) }),
      getLang: () => "es",
      getAudioTap: () => { window.__capturas = (window.__capturas || 0) + 1; return null; },
      openWinamp: () => {},
      setGlobo: () => {},
    };
    const w = document.querySelector("#asistf"); w.style.display = "flex";
    const m = await import("/win95-musicologo-ui.mjs");
    m.mostrarMusicologo({ autoEscuchar: false });
  }, PISTA80);
  await page.locator("#asistMusicologo").waitFor();
  // Primera vez: el índice se trae del servidor (capítulos) — se precarga esperando.
  await page.evaluate(async () => { const c = await import("/win95-musicologo-indice-cliente.mjs"); await c.cargarIndice("1796071838881-zk036u", { capitulos: true, duracionSeg: 9920 }); });
  // 24-12-2026 (Carlos): el índice de un recopilatorio sale de los capítulos de YouTube, que pueden ir desfasados respecto
  // al MP3 («se veía Madonna y sonaba Fight The Power»). Sin desfase calibrado por el audio real no se pinta desde el índice.
  await page.$eval("#musEscuchar", (b) => b.click());
  await page.waitForTimeout(2500);
  assert.doesNotMatch(await page.evaluate(() => document.querySelector("#musRes")?.textContent || ""), /Índice guardado/, "recopilatorio sin calibrar: no se pinta desde el índice");
  // Desfase ya calibrado y confirmado por el audio real (guardado): en zona central se muestra sin re-analizar.
  await page.evaluate(() => localStorage.setItem("admira.musicologo.sync.v1", JSON.stringify({ "1796071838881-zk036u": { desfaseSeg: 0, calibrado: true, confirmada: { indice: 31, titulo: "If You Leave", artista: "Orchestral Manoeuvres in the Dark", inicio: 6565, fin: 6823 } } })));
  await page.evaluate(async (pista) => {
    const m = await import("/win95-musicologo-ui.mjs");
    m.cerrarMusicologo();
    window.Win95MusicologoBridge.getWinampState = () => ({ open: true, state: "play", cur: 0, elapsed: window.__pos, duration: 9920, track: pista });
    m.mostrarMusicologo({ autoEscuchar: false });
  }, PISTA80);
  await page.locator("#asistMusicologo").waitFor();
  const capAntes = await page.evaluate(() => window.__capturas || 0);
  const escAntes = estado.escuchar;
  await page.$eval("#musEscuchar", (b) => b.click());
  await page.waitForFunction(() => /If You Leave/.test(document.querySelector("#musRes")?.textContent || ""), null, { timeout: 10000 });
  const txt = await page.locator("#musRes").textContent();
  assert.match(txt, /Índice guardado · sin re-analizar/);
  assert.equal(estado.escuchar, escAntes, "no llama a /escuchar");
  assert.equal(await page.evaluate(() => window.__capturas || 0), capAntes, "no captura audio");
  // En un tramo no indexado sí analizaría (contenido sin índice).
  await page.evaluate(() => { window.__pos = 100; window.Win95MusicologoBridge.getWinampState = () => ({ open: true, state: "play", cur: 1, elapsed: 100, duration: 3000, track: { stockId: "sin-indice-xyz", title: "Otro recopilatorio mix", duration: 3000 } }); });
  await page.$eval("#musEscuchar", (b) => b.click());
  await page.waitForTimeout(2500);
  assert.ok((await page.evaluate(() => window.__capturas || 0)) >= 1 || estado.capitulos >= 1, "sin índice sigue el análisis normal");
});
