// El Musicólogo · 24-12-2026 (Carlos): «se ha empezado a ver el video de Madonna y todavía sonaba el fight the power de
// public enemy, no podemos fallar con diferencias entre lo que suena y se ve». Sincronización con el audio real.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { capitulosRespaldo } from "./win95-musicologo-capitulos-lib.mjs";
import {
  entornoCapitulos, mismaCancionCapitulo, compararAudioConCandidatos, nuevoEstadoSync, registrarPosicion,
  decidirAntesDeEscuchar, resolverConAudio, guardarSyncLocal, leerSyncLocal, restaurarEstadoSync,
} from "./win95-musicologo-sync-lib.mjs";

const leer = (n) => readFileSync(new URL("./" + n, import.meta.url), "utf8");
const CAPS = capitulosRespaldo("1796071838881-zk036u", "").capitulos;
const ID = "1796071838881-zk036u";
const FIGHT = { ok: true, fuente: "letra", titulo: "Fight The Power", artista: "Public Enemy", letra: "fight the power" };
const MADONNA = { ok: true, fuente: "letra", titulo: "Crazy for You", artista: "Madonna", letra: "Swaying room as the music starts" };
const SIN = { ok: false, motivo: "sin-letra", escuchando: true };

test("entorno de capítulos: a 37:58 el teórico es «Crazy For You» (37:52), con anterior «Fight The Power» y frontera a 6 s", () => {
  const e = entornoCapitulos(CAPS, 37 * 60 + 58);
  assert.equal(e.actual.titulo, "Crazy For You");
  assert.equal(e.actual.artista, "Madonna");
  assert.equal(e.actual.inicioSeg, 2272);
  assert.equal(e.anterior.titulo, "Fight The Power");
  assert.equal(e.anterior.artista, "Public Enemy");
  assert.equal(e.anterior.inicioSeg, 2040);
  assert.equal(e.anterior.finSeg, 2272);
  assert.equal(e.siguiente.titulo, "Man in Motion");
  assert.equal(e.distFronteraSeg, 6);
});

test("comparar audio real con candidatos: tolera mayúsculas y reconoce la canción mostrada", () => {
  assert.equal(mismaCancionCapitulo({ titulo: "Crazy for You", artista: "Madonna" }, { titulo: "Crazy For You", artista: "Madonna" }), true);
  assert.equal(mismaCancionCapitulo({ titulo: "Fight The Power", artista: "Public Enemy" }, { titulo: "Crazy For You", artista: "Madonna" }), false);
  const e = entornoCapitulos(CAPS, 2278);
  const cmp = compararAudioConCandidatos(FIGHT, [{ rol: "anterior", capitulo: e.anterior }, { rol: "actual", capitulo: e.actual }], CAPS);
  assert.equal(cmp.tipo, "candidato");
  assert.equal(cmp.rol, "anterior");
  assert.equal(compararAudioConCandidatos(SIN, [], CAPS).tipo, "sin-confirmar");
});

test("caso de Carlos: 37:58 teórico Madonna pero audio real «Fight The Power» → se mantiene Fight The Power y se aprende el desfase; 38:15 audio Madonna → cambia", () => {
  const s = nuevoEstadoSync(ID);
  let d = decidirAntesDeEscuchar(s, CAPS, 2278);
  assert.equal(d.verificar, true, "sin calibrar siempre se verifica con audio real");
  assert.equal(d.teorico.titulo, "Crazy For You");
  let r = resolverConAudio(s, CAPS, 2278, d, FIGHT, 1000);
  assert.equal(r.accion, "mantener");
  assert.equal(r.capitulo.titulo, "Fight The Power");
  assert.equal(r.confirmadoAudio, true);
  assert.ok(s.desfaseSeg > 0, "desfase positivo: el audio real va retrasado respecto a YouTube");
  assert.equal(s.calibrado, true);

  d = decidirAntesDeEscuchar(s, CAPS, 2295);
  assert.equal(d.verificar, true, "cambio de capítulo o zona de frontera: verificar");
  // Tramo sin letra suficiente: no se salta a Madonna.
  r = resolverConAudio(s, CAPS, 2290, d, SIN, 2000);
  assert.equal(r.accion, "mantener");
  assert.equal(r.capitulo.titulo, "Fight The Power");

  r = resolverConAudio(s, CAPS, 2295, decidirAntesDeEscuchar(s, CAPS, 2295), MADONNA, 3000);
  assert.equal(r.accion, "mostrar");
  assert.equal(r.capitulo.titulo, "Crazy For You");
  assert.equal(r.cambio, true);
  assert.ok(s.desfaseSeg > 6 && s.desfaseSeg < 23, "desfase calibrado por la transición real: " + s.desfaseSeg);
});

test("zona central segura ya calibrada: se muestra el capítulo ajustado sin escuchar; cerca de la frontera se verifica", () => {
  const s = nuevoEstadoSync(ID);
  resolverConAudio(s, CAPS, 2278, decidirAntesDeEscuchar(s, CAPS, 2278), FIGHT, 1000);
  resolverConAudio(s, CAPS, 2295, decidirAntesDeEscuchar(s, CAPS, 2295), MADONNA, 2000);
  const centro = 2272 + Math.round(s.desfaseSeg) + 110; // 110 s dentro de Madonna real
  const d = decidirAntesDeEscuchar(s, CAPS, centro);
  assert.equal(d.teorico.titulo, "Crazy For You");
  assert.equal(d.verificar, false);
  assert.equal(d.motivo, "");
  // Justo después de la frontera teórica siguiente, pero aún dentro de la zona ±45 s → verificar.
  const cerca = 2500 + Math.round(s.desfaseSeg) + 10;
  const d2 = decidirAntesDeEscuchar(s, CAPS, cerca);
  assert.equal(d2.verificar, true);
  assert.match(d2.motivo, /^(zona-frontera|cambio-teorico)$/);
  // Y si el audio aún dice Madonna, se mantiene Madonna aunque el teórico sea «Man in Motion».
  assert.equal(d2.teorico.titulo, "Man in Motion");
  const r = resolverConAudio(s, CAPS, cerca, d2, MADONNA, 3000);
  assert.equal(r.capitulo.titulo, "Crazy For You");
  assert.equal(r.accion, "mantener");
});

test("salto manual: se detecta y obliga a re-verificar con audio real antes de pintar otra canción", () => {
  const s = nuevoEstadoSync(ID);
  resolverConAudio(s, CAPS, 2278, decidirAntesDeEscuchar(s, CAPS, 2278), FIGHT, 1000);
  registrarPosicion(s, 2300, 10000, true);
  assert.equal(registrarPosicion(s, 2305, 15000, true), false, "avance natural");
  assert.equal(registrarPosicion(s, 6700, 17000, true), true, "salto adelante");
  assert.equal(s.saltoPendiente, true);
  const d = decidirAntesDeEscuchar(s, CAPS, 6700);
  assert.equal(d.verificar, true);
  assert.equal(d.motivo, "salto-manual");
  // Sin confirmación no se cambia.
  const r = resolverConAudio(s, CAPS, 6700, d, SIN, 18000);
  assert.notEqual(r.accion, "mostrar");
  assert.equal(s.saltoPendiente, true);
  registrarPosicion(s, 2100, 20000, true);
  assert.equal(s.saltoPendiente, true, "salto atrás");
});

test("desfase persistente en localStorage por recopilatorio", () => {
  const mem = new Map();
  const alm = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)) };
  const s = nuevoEstadoSync(ID);
  resolverConAudio(s, CAPS, 2278, decidirAntesDeEscuchar(s, CAPS, 2278), FIGHT, 1000);
  assert.equal(guardarSyncLocal(alm, s), true);
  const g = leerSyncLocal(alm, ID);
  const r = restaurarEstadoSync(ID, g);
  assert.equal(r.calibrado, true);
  assert.equal(r.desfaseSeg, s.desfaseSeg);
  assert.equal(r.confirmada.titulo, "Fight The Power");
  assert.equal(leerSyncLocal(alm, "otro"), null);
});

test("endpoint /api/musicologo/capitulos devuelve anterior, siguiente, distFronteraSeg y la lista de capítulos", () => {
  const ep = leer("functions/api/musicologo/capitulos.js");
  assert.match(ep, /entornoCapitulos\(capitulos, posicion\)/);
  assert.match(ep, /anterior: vecino/);
  assert.match(ep, /siguiente: vecino/);
  assert.match(ep, /distFronteraSeg/);
  const ui = leer("win95-musicologo-ui.mjs");
  assert.match(ui, /sincronizarRecopilatorio\(est1, mix, desdeContinuo\)/);
  assert.doesNotMatch(ui, /cancionPorCapitulos\(/, "ya no se pinta el capítulo teórico sin verificar");
});

// ---------- navegador ----------
async function abrir(t) {
  const chrome = [process.env.CHROME_PATH, "/usr/bin/google-chrome", "/usr/bin/chromium"].find((p) => p && existsSync(p));
  const { chromium } = await import("playwright-core").catch(() => ({}));
  if (!chrome || !chromium) { t.skip("Requiere Chrome y playwright-core"); return null; }
  const browser = await chromium.launch({ executablePath: chrome });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 700, height: 760 } });
  const html = leer("windows95/index.html");
  const estado = { oido: FIGHT, youtube: [], escuchas: 0 };
  const { entornoCapitulos: ent } = await import("./win95-musicologo-sync-lib.mjs");
  const { capituloEn, partirCapitulo } = await import("./win95-musicologo-capitulos-lib.mjs");
  await page.route("**/*", async (route) => {
    const req = route.request();
    const u = new URL(req.url());
    if (u.pathname === "/windows95" || u.pathname === "/windows95/" || u.pathname === "/windows95/index.html") return route.fulfill({ contentType: "text/html; charset=utf-8", body: html });
    if (u.pathname === "/api/musicologo/capitulos") {
      const b = JSON.parse(req.postData() || "{}");
      const c = capituloEn(CAPS, Number(b.posicion));
      const e = ent(CAPS, Number(b.posicion));
      return route.fulfill({ contentType: "application/json", body: JSON.stringify({ ok: true, ...c, ...partirCapitulo(c.titulo), anterior: e.anterior, siguiente: e.siguiente, distFronteraSeg: e.distFronteraSeg, capitulos: CAPS }) });
    }
    if (u.pathname === "/api/musicologo/escuchar") {
      estado.escuchas++;
      const o = typeof estado.oido === "function" ? estado.oido() : estado.oido;
      return route.fulfill({ contentType: "application/json", body: JSON.stringify(o) });
    }
    if (u.pathname === "/api/musicologo/youtube") {
      estado.youtube.push(u.searchParams.get("q"));
      return route.fulfill({ contentType: "application/json", body: JSON.stringify({ ok: true, videos: [{ videoId: "dQw4w9WgXcQ", title: u.searchParams.get("q"), channel: "x" }] }) });
    }
    if (u.pathname.startsWith("/api/musicologo/")) return route.fulfill({ contentType: "application/json", body: JSON.stringify({ ok: false, escuchando: true, motivo: "baja-confianza" }) });
    if (u.origin !== "http://localhost") return route.abort();
    const archivo = u.pathname.slice(1);
    if (!existsSync(new URL("./" + archivo, import.meta.url)) || archivo.includes("..")) return route.fulfill({ status: 404, body: "" });
    const tipo = /\.m?js$/.test(archivo) ? "text/javascript" : archivo.endsWith(".css") ? "text/css" : archivo.endsWith(".svg") ? "image/svg+xml" : archivo.endsWith(".html") ? "text/html" : "application/octet-stream";
    return route.fulfill({ contentType: tipo, body: readFileSync(new URL("./" + archivo, import.meta.url)) });
  });
  await page.goto("http://localhost/windows95/");
  await page.waitForTimeout(6000);
  return { page, estado };
}

async function abrirMusicologo(page, posicion) {
  await page.evaluate((pos) => {
    const freq = new Uint8Array(512).map((_, i) => (i < 80 ? 180 - i : 20));
    const wave = new Uint8Array(1024).map((_, i) => 128 + Math.round(40 * Math.sin(i / 7)));
    window.__pos = pos;
    window.__t0 = performance.now();
    window.__base = pos;
    // Winamp avanza solo, como en la realidad.
    window.Win95MusicologoBridge = {
      getWinampState: () => ({ open: true, state: "play", cur: 0, elapsed: window.__pos + (performance.now() - window.__t0) / 1000, duration: 9920, track: { stockId: "1796071838881-zk036u", title: "Best 80's Songs from 80's Films", src: "https://stock.admira.store/stock/1796071838881-zk036u/asset.mp3", duration: 9920 } }),
      getAudioSignal: () => ({ running: true, freq, wave }),
      getLang: () => "es",
      getAudioTap: () => null,
      openWinamp: () => {},
      setGlobo: () => {},
    };
    window.__saltar = (p) => { window.__pos = p; window.__t0 = performance.now(); };
    const ctx = { state: "running", sampleRate: 8000, createScriptProcessor: () => { const sp = { connect() {}, disconnect() {} }; setTimeout(() => sp.onaudioprocess && sp.onaudioprocess({ inputBuffer: { length: 8000 * 13, numberOfChannels: 1, getChannelData: () => new Float32Array(8000 * 13).map(() => 0.2) } }), 300); return sp; }, createGain: () => ({ gain: { value: 0 }, connect() {}, disconnect() {} }), destination: {} };
    window.Win95MusicologoBridge.getAudioTap = () => ({ ctx, node: { connect() {}, disconnect() {} } });
    const w = document.querySelector("#asistf");
    w.style.display = "flex";
    w.style.width = "420px";
    w.style.height = "640px";
    const b = document.querySelector("#boot-frame"); if (b) b.style.display = "none";
  }, posicion);
  await page.evaluate(async () => {
    const m = await import("/win95-musicologo-ui.mjs");
    window.__mus = m;
    m.mostrarMusicologo({ autoEscuchar: false });
  });
  await page.locator("#asistMusicologo").waitFor();
  // Sin modo Continua: cada análisis lo lanza la prueba.
  await page.evaluate(() => { const c = document.querySelector("#musContinuo, #musContinua"); if (c && c.classList.contains("activo")) c.click(); });
}

const resTxt = (page) => page.locator("#musRes").textContent();
const videoTxt = (page) => page.evaluate(() => { const v = document.querySelector("#musVideoBox"); return v && !v.hidden ? v.textContent : ""; });

test("navegador · caso de Carlos: 37:58 con capítulo teórico Madonna pero audio real «Fight The Power» → no aparece Madonna ni su vídeo; 38:15 audio Madonna → «Crazy For You» y su vídeo", async (t) => {
  const env = await abrir(t); if (!env) return;
  const { page, estado } = env;
  await abrirMusicologo(page, 37 * 60 + 58);
  estado.oido = FIGHT;
  await page.$eval("#musEscuchar", (b) => b.click());
  await page.waitForFunction(() => /Fight The Power/.test(document.querySelector("#musRes")?.textContent || ""), null, { timeout: 20000 });
  let res = await resTxt(page);
  assert.doesNotMatch(res, /Crazy For You|Madonna/);
  assert.match(res, /Confirmada por el audio real/);
  assert.match(res, /desfase \+\d+ s compensado/);
  await page.waitForTimeout(1500);
  assert.doesNotMatch(estado.youtube.join(" | "), /Crazy|Madonna/i, "no se busca el vídeo de Madonna");
  assert.match(estado.youtube.join(" | "), /Fight The Power/);
  assert.doesNotMatch(await videoTxt(page), /Crazy|Madonna/i);
  const guardado = await page.evaluate(() => JSON.parse(localStorage.getItem("admira.musicologo.sync.v1") || "{}"));
  assert.ok(guardado["1796071838881-zk036u"] && guardado["1796071838881-zk036u"].desfaseSeg > 0, "desfase aprendido y guardado");
  await page.screenshot({ path: "/workspace/musicologo-sync/verify-sync-3758-fight.png" }).catch(() => {});

  // 38:15: el audio real ya es Madonna.
  await page.evaluate(() => window.__saltar(38 * 60 + 15));
  estado.oido = MADONNA;
  await page.$eval("#musEscuchar", (b) => b.click());
  // Justo tras pulsar, mientras se comprueba, todavía no puede aparecer Madonna.
  await page.waitForTimeout(400);
  await page.waitForFunction(() => /Crazy For You/.test(document.querySelector("#musRes")?.textContent || ""), null, { timeout: 20000 });
  res = await resTxt(page);
  assert.match(res, /Madonna/);
  await page.waitForFunction(() => { const v = document.querySelector("#musVideoBox"); return v && !v.hidden && /Crazy|Madonna/i.test(v.textContent || ""); }, null, { timeout: 10000 });
  assert.match(estado.youtube.join(" | "), /Crazy For You/);
  await page.screenshot({ path: "/workspace/musicologo-sync/verify-sync-3815-madonna.png" }).catch(() => {});
});

test("navegador · salto manual a otra zona: no se pinta el vídeo nuevo hasta que el audio real lo confirma", async (t) => {
  const env = await abrir(t); if (!env) return;
  const { page, estado } = env;
  await abrirMusicologo(page, 37 * 60 + 58);
  estado.oido = FIGHT;
  await page.$eval("#musEscuchar", (b) => b.click());
  await page.waitForFunction(() => /Fight The Power/.test(document.querySelector("#musRes")?.textContent || ""), null, { timeout: 20000 });
  // Salto manual a 110:31 («If You Leave» teórico), pero la escucha aún no confirma nada.
  await page.evaluate(() => window.__saltar(6631));
  estado.oido = SIN;
  await page.$eval("#musEscuchar", (b) => b.click());
  await page.waitForTimeout(6000);
  assert.doesNotMatch(estado.youtube.join(" | "), /If You Leave/, "sin confirmación de audio no se abre el vídeo nuevo");
  assert.doesNotMatch(await resTxt(page), /If You Leave/);
  // El audio real confirma «If You Leave».
  estado.oido = { ok: true, fuente: "letra", titulo: "If You Leave", artista: "Orchestral Manoeuvres in the Dark" };
  await page.$eval("#musEscuchar", (b) => b.click());
  await page.waitForFunction(() => /If You Leave/.test(document.querySelector("#musRes")?.textContent || ""), null, { timeout: 25000 });
  await page.waitForFunction(() => { const v = document.querySelector("#musVideoBox"); return v && !v.hidden && /If You Leave/i.test(v.textContent || ""); }, null, { timeout: 10000 });
});

test("navegador · zona central segura ya calibrada (desfase guardado): muestra el capítulo ajustado sin volver a escuchar", async (t) => {
  const env = await abrir(t); if (!env) return;
  const { page, estado } = env;
  await abrirMusicologo(page, 39 * 60 + 40);
  await page.evaluate(() => localStorage.setItem("admira.musicologo.sync.v1", JSON.stringify({ "1796071838881-zk036u": { desfaseSeg: 14.5, calibrado: true, desfaseMin: 6, desfaseMax: 23, confirmada: { indice: 11, titulo: "Crazy For You", artista: "Madonna", pelicula: "Vision Quest", inicio: 2272, fin: 2500 } } })));
  await page.evaluate(() => { window.__mus.cerrarMusicologo(); });
  await page.evaluate(async () => { window.__mus.mostrarMusicologo({ autoEscuchar: false }); });
  await page.locator("#asistMusicologo").waitFor();
  await page.evaluate(() => { const c = document.querySelector("#musContinuo, #musContinua"); if (c && c.classList.contains("activo")) c.click(); });
  estado.oido = SIN;
  await page.$eval("#musEscuchar", (b) => b.click());
  await page.waitForFunction(() => /Crazy For You/.test(document.querySelector("#musRes")?.textContent || ""), null, { timeout: 10000 });
  assert.equal(estado.escuchas, 0, "en zona segura calibrada no hace falta escuchar");
  assert.match(await resTxt(page), /Capítulos calibrados/);
  assert.match(await resTxt(page), /desfase \+\d+ s compensado/);
});
