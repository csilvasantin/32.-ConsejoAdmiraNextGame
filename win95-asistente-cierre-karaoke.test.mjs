// Ventana de los asistentes · 24-12-2026 (Carlos): «las 4 subventanas del asistente se tienen que poder no solo resizar
// sino también cerrar con la tipica cruz y el listado de la letra tiene que iluminarse y moverse para poder seguir la letra como si fuera un karaoke».
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { capitulosDeYoutube, capituloEn } from "./win95-musicologo-capitulos-lib.mjs";
import { idiomaLetra, letraBilingue, parsearLrc, alinearTraduccion, onRequestPost } from "./functions/api/musicologo/letra.js";

const leer = (n) => readFileSync(new URL("./" + n, import.meta.url), "utf8");

const LRC_EN = "[ar:Orchestral Manoeuvres in the Dark]\n[00:05.00]If you leave\n[00:09.50]Don't leave now\n[00:14.00]Please don't take my heart away\n[00:20.00]Promise me just one more night\n[00:26.00]Then we'll go our separate ways\n[00:32.00]We've always had time on our side\n[00:38.00]Now it's fading fast\n[00:44.00]Every second, every moment\n[00:50.00]We've got to make it last\n[00:56.00]If you leave\n[01:02.00]Don't leave now";
const ES_EN = "Si te vas\nNo te vayas ahora\nPor favor no te lleves mi corazón\nProméteme solo una noche más\nLuego seguiremos caminos separados\nSiempre hemos tenido el tiempo de nuestro lado\nAhora se desvanece rápido\nCada segundo, cada momento\nTenemos que hacer que dure\nSi te vas\nNo te vayas ahora";

test("LRC: parsearLrc lee [mm:ss.xx], varias marcas por línea y ordena por tiempo", () => {
  const l = parsearLrc("[ti:X]\n[00:12.00]Hello\n[01:02.5][02:00.123]Hi there\n[00:05]First\nsin marca");
  assert.deepEqual(l.map((x) => [x.seg, x.texto]), [[5, "First"], [12, "Hello"], [62.5, "Hi there"], [120.12, "Hi there"]]);
  assert.deepEqual(alinearTraduccion(["a", "", "b"], "A\n\nB"), ["A", "", "B"]);
  assert.deepEqual(alinearTraduccion(["a", "", "b"], "A\nB"), ["A", "", "B"]);
});

test("endpoint /api/musicologo/letra: syncedLyrics → lineas con tiempos y traducción 1-a-1; solo plainLyrics → lineas con seg null; 401 sin sesión", async () => {
  const fake = (synced) => async (url) => {
    if (String(url).includes("lrclib.net")) return { ok: true, json: async () => [{ trackName: "If You Leave K", plainLyrics: "If you leave\nDon't leave now\nPlease don't take my heart away", syncedLyrics: synced ? LRC_EN : null, instrumental: false }] };
    if (String(url).includes("api.x.ai")) return { ok: true, json: async () => ({ choices: [{ message: { content: synced ? ES_EN : "Si te vas\nNo te vayas ahora\nPor favor no te lleves mi corazón" } }] }) };
    throw new Error("inesperado " + url);
  };
  const d = await letraBilingue({ titulo: "If You Leave K", artista: "OMD", env: { XAI_API_KEY: "x" }, fetchImpl: fake(true) });
  assert.equal(d.ok, true);
  assert.equal(d.sincronizada, true);
  assert.equal(d.lineas.length, 11);
  assert.deepEqual(d.lineas[0], { seg: 5, en: "If you leave", es: "Si te vas" });
  assert.deepEqual(d.lineas[1], { seg: 9.5, en: "Don't leave now", es: "No te vayas ahora" });
  assert.equal(d.lineas[10].seg, 62);
  assert.ok(d.lineas.every((l, i, a) => i === 0 || l.seg >= a[i - 1].seg), "ordenadas");
  assert.match(d.ingles, /^If you leave/);
  assert.match(d.castellano, /^Si te vas/);

  const p = await letraBilingue({ titulo: "If You Leave P", artista: "OMD", env: { XAI_API_KEY: "x" }, fetchImpl: fake(false) });
  assert.equal(p.sincronizada, false);
  assert.deepEqual(p.lineas, [
    { seg: null, en: "If you leave", es: "Si te vas" },
    { seg: null, en: "Don't leave now", es: "No te vayas ahora" },
    { seg: null, en: "Please don't take my heart away", es: "Por favor no te lleves mi corazón" },
  ]);

  // Canción original en castellano: es = original, en = traducción (izquierda inglés, derecha castellano).
  const fakeEs = async (url) => {
    if (String(url).includes("lrclib.net")) return { ok: true, json: async () => [{ trackName: "Corazon ES", plainLyrics: "Corazón\nTe quiero", syncedLyrics: "[00:01.00]Corazón\n[00:04.00]Te quiero", instrumental: false }] };
    if (String(url).includes("api.x.ai")) return { ok: true, json: async () => ({ choices: [{ message: { content: "Heart\nI love you" } }] }) };
    throw new Error("inesperado");
  };
  const e = await letraBilingue({ titulo: "Corazon ES", artista: "", env: { XAI_API_KEY: "x" }, fetchImpl: fakeEs });
  assert.equal(e.idiomaOriginal, "es");
  assert.deepEqual(e.lineas, [{ seg: 1, en: "Heart", es: "Corazón" }, { seg: 4, en: "I love you", es: "Te quiero" }]);

  const r = await onRequestPost({ request: new Request("https://www.admira.live/api/musicologo/letra", { method: "POST", body: JSON.stringify({ titulo: "If You Leave" }) }), env: {} });
  assert.equal(r.status, 401);
  assert.match(r.headers.get("cache-control") || "", /no-store/);
  assert.equal(idiomaLetra("Corazón te quiero"), "es");
});

async function abrir(t) {
  const chrome = [process.env.CHROME_PATH, "/usr/bin/google-chrome", "/usr/bin/chromium"].find((p) => p && existsSync(p));
  const { chromium } = await import("playwright-core").catch(() => ({}));
  if (!chrome || !chromium) { t.skip("Requiere Chrome y playwright-core"); return null; }
  const browser = await chromium.launch({ executablePath: chrome });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 760, height: 860 } });
  const html = leer("windows95/index.html");
  const caps = capitulosDeYoutube(leer("test-fixtures/youtube-capitulos-best80s.html"));
  const estado = { letra: null };
  await page.route("**/*", async (route) => {
    const req = route.request();
    const u = new URL(req.url());
    if (u.pathname === "/windows95" || u.pathname === "/windows95/" || u.pathname === "/windows95/index.html") return route.fulfill({ contentType: "text/html; charset=utf-8", body: html });
    if (u.pathname === "/api/musicologo/capitulos") {
      const b = JSON.parse(req.postData() || "{}");
      const c = capituloEn(caps, Number(b.posicion));
      return route.fulfill({ contentType: "application/json", body: JSON.stringify({ ok: true, ...c, inicioSeg: c.inicio, finSeg: c.fin }) });
    }
    if (u.pathname === "/api/musicologo/letra") {
      if (estado.letra) return route.fulfill({ contentType: "application/json", body: JSON.stringify(estado.letra) });
      const en = LRC_EN.split("\n").filter((x) => /^\[\d/.test(x));
      const es = ES_EN.split("\n");
      const lineas = en.map((x, i) => { const m = x.match(/^\[(\d+):(\d+(?:\.\d+)?)\](.*)$/); return { seg: Number(m[1]) * 60 + Number(m[2]), en: m[3], es: es[i] }; });
      return route.fulfill({ contentType: "application/json", body: JSON.stringify({ ok: true, idiomaOriginal: "en", sincronizada: true, ingles: lineas.map((l) => l.en).join("\n"), castellano: es.join("\n"), lineas }) });
    }
    if (u.pathname === "/api/musicologo/youtube") return route.fulfill({ contentType: "application/json", body: JSON.stringify({ ok: true, videos: [{ videoId: "dQw4w9WgXcQ", title: "OMD - If You Leave", channel: "OMD" }] }) });
    // 24-12-2026 (Carlos): el capítulo teórico ya no basta; la escucha real confirma «If You Leave».
    if (u.pathname === "/api/musicologo/escuchar") return route.fulfill({ contentType: "application/json", body: JSON.stringify({ ok: true, fuente: "letra", titulo: "If You Leave", artista: "Orchestral Manoeuvres in the Dark" }) });
    if (u.pathname.startsWith("/api/musicologo/")) return route.fulfill({ contentType: "application/json", body: JSON.stringify({ ok: false, escuchando: true, motivo: "baja-confianza" }) });
    if (u.hostname.endsWith("youtube-nocookie.com") || u.hostname.endsWith("youtube.com")) return route.fulfill({ contentType: "text/html", body: "<html><body style='background:#000;color:#fff'>YouTube</body></html>" });
    if (u.origin !== "http://localhost") return route.abort();
    const archivo = u.pathname.slice(1);
    if (!existsSync(new URL("./" + archivo, import.meta.url)) || archivo.includes("..")) return route.fulfill({ status: 404, body: "" });
    const tipo = archivo.endsWith(".mjs") || archivo.endsWith(".js") ? "text/javascript" : archivo.endsWith(".css") ? "text/css" : archivo.endsWith(".svg") ? "image/svg+xml" : archivo.endsWith(".html") ? "text/html" : "application/octet-stream";
    return route.fulfill({ contentType: tipo, body: readFileSync(new URL("./" + archivo, import.meta.url)) });
  });
  await page.goto("http://localhost/windows95/");
  await page.waitForTimeout(6000);
  await page.evaluate(() => {
    window.__pos = 6631;
    window.Win95MusicologoBridge = {
      getWinampState: () => ({ open: true, state: "play", cur: 0, elapsed: window.__pos, duration: 9920, track: { stockId: "1796071838881-zk036u", title: "Best 80's Songs from 80's Films", src: "" } }),
      getAudioSignal: () => ({ running: false, freq: null, wave: null }),
      getLang: () => "es",
      getAudioTap: () => null,
      openWinamp: () => {},
      setGlobo: (t) => { const g = document.querySelector("#asistGloboTxt"); if (g) g.textContent = t; },
    };
    const w = document.querySelector("#asistf");
    w.style.display = "flex"; w.style.width = "440px"; w.style.height = "760px";
    const b = document.querySelector("#boot-frame"); if (b) b.style.display = "none"; const g = document.querySelector("#admira-gate"); if (g) g.style.display = "none";
  });
  await page.evaluate(async () => {
    const m = await import("/win95-musicologo-ui.mjs");
    m.mostrarMusicologo({ autoEscuchar: false });
    const b = await import("/win95-asistente-bloques.mjs");
    window.__bloques = b;
    b.instalarBloquesAsistente();
  });
  await page.locator("#asistMusicologo").waitFor();
  await page.waitForTimeout(400);
  return { page, estado };
}

const estadoSubs = (page) => page.evaluate(() => {
  const vis = (s) => { const e = document.querySelector(s); return !!e && getComputedStyle(e).display !== "none" && !e.hidden; };
  const alto = (s) => { const e = document.querySelector(s); return e ? Math.round(e.getBoundingClientRect().height) : 0; };
  const cruces = [...document.querySelectorAll("#asistf .asist-cerrar-sub")].map((b) => ({ sub: b.dataset.sub, txt: b.textContent, visible: b.getBoundingClientRect().width > 0 && getComputedStyle(b).display !== "none", label: b.getAttribute("aria-label") }));
  const barra = document.querySelector("#asistf .asist-restaurar");
  return {
    globo: vis("#asistGlobo"), panel: vis("#asistMusicologo"), cara: vis("#asistCara"), demos: vis("#asistDemos"), iot: vis("#asistIot"),
    altoCara: alto("#asistCara"), altoPanel: alto("#asistMusicologo"),
    cruces, splits: [...document.querySelectorAll("#asistf .body > .asist-split")].map((s) => s.dataset.arriba),
    barra: barra ? [...barra.querySelectorAll("button")].map((b) => b.textContent) : null,
    guardado: JSON.parse(localStorage.getItem("admiranext.asistf.bloques.v1") || "{}"),
  };
});

test("navegador: las 4 subventanas tienen cruz ×, se cierran, el resto aprovecha el espacio, se reabren desde la barra y se recuerda", async (t) => {
  const env = await abrir(t); if (!env) return;
  const { page } = env;
  let s = await estadoSubs(page);
  assert.deepEqual(s.cruces.map((c) => c.sub).sort(), ["cara", "globo", "inferior", "panel"], JSON.stringify(s.cruces));
  assert.ok(s.cruces.every((c) => c.txt === "×" && c.visible && /^Cerrar /.test(c.label)), JSON.stringify(s.cruces));
  assert.equal(s.barra, null, "sin subventanas cerradas no hay barra");
  const caraAntes = s.altoCara;

  // Cerrar la nube: desaparece y el panel/letra aprovechan el espacio... la nube es la que crece normalmente; al cerrarla, crece el vídeo si está o el panel.
  await page.click('#asistCara > .asist-cerrar-sub');
  await page.waitForTimeout(300);
  s = await estadoSubs(page);
  assert.equal(s.cara, false, "la nube se cierra");
  assert.ok(s.globo && s.panel && s.demos, "las demás siguen abiertas");
  assert.deepEqual(s.barra, ["+ Nube"]);
  assert.deepEqual(s.guardado.cerrados, ["cara"]);
  assert.ok(!s.splits.includes("cara"), "sin separador de la nube cerrada: " + s.splits);

  // Reabrir desde la barra.
  await page.click('#asistf .asist-reabrir[data-sub="cara"]');
  await page.waitForTimeout(300);
  s = await estadoSubs(page);
  assert.equal(s.cara, true);
  assert.equal(s.barra, null);
  assert.equal(s.altoCara, caraAntes, "vuelve a su tamaño");

  // Cerrar globo y Demos/Vídeo.
  await page.click('#asistGlobo > .asist-cerrar-sub');
  await page.click('#asistDemos > .asist-cerrar-sub');
  await page.waitForTimeout(300);
  s = await estadoSubs(page);
  assert.equal(s.globo, false);
  assert.equal(s.demos, false);
  assert.equal(s.iot, false, "Interactuar/Música se cierra con Demos");
  assert.deepEqual(s.barra, ["+ Globo", "+ Demos/Vídeo", "Restaurar todas"]);
  assert.ok(s.altoCara > caraAntes, "la nube aprovecha el espacio liberado: " + s.altoCara + " > " + caraAntes);

  // Cerrar el panel del Musicólogo.
  await page.click('#asistMusicologo .asist-cerrar-sub');
  await page.waitForTimeout(300);
  s = await estadoSubs(page);
  assert.equal(s.panel, false);
  await page.click("#asistf .asist-reabrir-todas");
  await page.waitForTimeout(300);
  s = await estadoSubs(page);
  assert.ok(s.globo && s.panel && s.cara && s.demos && s.iot);
  assert.equal(s.barra, null);
  assert.deepEqual(s.guardado.cerrados, []);

  // Persistencia: cerrar y reinstalar leyendo localStorage.
  await page.click('#asistCara > .asist-cerrar-sub');
  await page.waitForTimeout(200);
  const guardado = await page.evaluate(() => localStorage.getItem("admiranext.asistf.bloques.v1"));
  assert.match(guardado, /"cerrados":\["cara"\]/);
});

test("navegador: karaoke — al avanzar la canción del recopilatorio cambia el verso iluminado a la vez en English y Castellano y la letra se desplaza sola", async (t) => {
  const env = await abrir(t); if (!env) return;
  const { page } = env;
  await page.evaluate(() => {
    const ctx = { state: "running", sampleRate: 8000, createScriptProcessor: () => { const sp = { connect() {}, disconnect() {} }; setTimeout(() => sp.onaudioprocess && sp.onaudioprocess({ inputBuffer: { length: 8000 * 13, numberOfChannels: 1, getChannelData: () => new Float32Array(8000 * 13).fill(0.1) } }), 10); return sp; }, createGain: () => ({ connect() {}, gain: {} }), destination: {} , close() {} };
    window.Win95MusicologoBridge.getAudioTap = () => ({ ctx, node: { connect() {}, disconnect() {} } });
  });
  await page.$eval("#musEscuchar", (b) => b.click());
  await page.waitForFunction(() => document.querySelectorAll("#musLetraEnTxt .mus-karaoke-linea").length >= 5, null, { timeout: 20000 });
  const base = await page.evaluate(() => {
    const r = [...document.querySelectorAll("#musLetraEnTxt .mus-karaoke-linea")].map((e) => ({ idx: e.dataset.idx, seg: e.dataset.seg }));
    const es = [...document.querySelectorAll("#musLetraEsTxt .mus-karaoke-linea")].map((e) => e.dataset.idx);
    return { r, es, modo: document.querySelector("#musLetra").dataset.karaoke };
  });
  assert.equal(base.modo, "sincronizado");
  assert.deepEqual(base.r.map((x) => x.idx), base.es, "mismas líneas emparejadas por índice");

  // El recopilatorio: «If You Leave» empieza en 6631 - …; obtenemos inicioSeg del resultado no es accesible, así que usamos posiciones relativas.
  const leerActiva = () => page.evaluate(() => ({
    en: [...document.querySelectorAll("#musLetraEnTxt .mus-karaoke-activa")].map((e) => e.dataset.idx),
    es: [...document.querySelectorAll("#musLetraEsTxt .mus-karaoke-activa")].map((e) => e.dataset.idx),
    scroll: document.querySelector("#musLetra").scrollTop,
    pasadas: document.querySelectorAll("#musLetraEsTxt .mus-karaoke-pasada").length,
  }));
  // Letra más pequeña para forzar scroll: reducimos el panel.
  await page.evaluate(() => { document.querySelector("#musLetra").style.maxHeight = "70px"; });
  const inicio = await page.evaluate(async () => {
    // posición actual dentro del capítulo
    return window.__pos;
  });
  void inicio;
  const muestras = [];
  for (const delta of [6, 16, 28, 40, 52]) {
    await page.evaluate((d) => { window.__pos = 6565 + d; }, delta).catch(() => {});
    await page.waitForTimeout(600);
    muestras.push({ delta, ...(await leerActiva()) });
  }
  for (const m of muestras) {
    assert.equal(m.en.length, 1, "un verso activo en English: " + JSON.stringify(m));
    assert.deepEqual(m.en, m.es, "mismo verso iluminado en English y Castellano: " + JSON.stringify(m));
  }
  const idx = muestras.map((m) => Number(m.en[0]));
  assert.deepEqual(idx, [0, 2, 4, 6, 8], "el verso activo avanza con el tiempo de la canción dentro del recopilatorio");
  for (let i = 1; i < muestras.length; i++) assert.ok(muestras[i].scroll > muestras[i - 1].scroll, "la letra se desplaza sola: " + JSON.stringify(muestras.map((m) => m.scroll)));
  assert.equal(muestras[4].pasadas, 8, "los versos ya cantados quedan marcados como pasados");

  // Clic en un verso: se resalta en las dos columnas.
  await page.click('#musLetraEsTxt .mus-karaoke-linea[data-idx="3"]');
  const clic = await leerActiva();
  assert.deepEqual(clic.en, ["3"]);
  assert.deepEqual(clic.es, ["3"]);
});

test("navegador: sin tiempos (seg null) el karaoke avanza estimado según el progreso de la canción", async (t) => {
  const env = await abrir(t); if (!env) return;
  const { page, estado } = env;
  const en = ["One line", "Two line", "Three line", "Four line", "Five line", "Six line"];
  await page.evaluate(() => {
    const ctx = { state: "running", sampleRate: 8000, createScriptProcessor: () => { const sp = { connect() {}, disconnect() {} }; setTimeout(() => sp.onaudioprocess && sp.onaudioprocess({ inputBuffer: { length: 8000 * 13, numberOfChannels: 1, getChannelData: () => new Float32Array(8000 * 13).fill(0.1) } }), 10); return sp; }, createGain: () => ({ connect() {}, gain: {} }), destination: {}, close() {} };
    window.Win95MusicologoBridge.getAudioTap = () => ({ ctx, node: { connect() {}, disconnect() {} } });
  });
  estado.letra = { ok: true, idiomaOriginal: "en", sincronizada: false, ingles: en.join("\n"), castellano: en.map((_, i) => "Verso " + (i + 1)).join("\n"), lineas: en.map((x, i) => ({ seg: null, en: x, es: "Verso " + (i + 1) })) };
  await page.$eval("#musEscuchar", (b) => b.click());
  await page.waitForFunction(() => document.querySelectorAll("#musLetraEnTxt .mus-karaoke-linea").length === 6, null, { timeout: 20000 });
  assert.equal(await page.getAttribute("#musLetra", "data-karaoke"), "estimado");
  const vistos = [];
  for (const d of [20, 130, 240]) {
    await page.evaluate((d) => { window.__pos = 6565 + d; }, d);
    await page.waitForTimeout(600);
    vistos.push(await page.evaluate(() => [document.querySelector("#musLetraEnTxt .mus-karaoke-activa")?.dataset.idx, document.querySelector("#musLetraEsTxt .mus-karaoke-activa")?.dataset.idx]));
  }
  assert.deepEqual(vistos, [["0", "0"], ["3", "3"], ["5", "5"]]);
});

const estadoFull = (page) => page.evaluate(() => {
  const vis = (s) => { const e = document.querySelector(s); return !!e && getComputedStyle(e).display !== "none" && !e.hidden; };
  const w = document.querySelector("#asistf");
  const body = w.querySelector(":scope > .body");
  const rb = body.getBoundingClientRect();
  const maxs = [...w.querySelectorAll(".asist-max-sub")].map((b) => {
    const cruz = b.nextElementSibling;
    return { sub: b.dataset.sub, txt: b.textContent, label: b.getAttribute("aria-label"), junto: !!cruz && cruz.classList.contains("asist-cerrar-sub") && cruz.dataset.sub === b.dataset.sub, visible: b.getBoundingClientRect().width > 0 };
  });
  const zona = (s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { alto: Math.round(r.height), ancho: Math.round(r.width), parte: +(r.height / rb.height).toFixed(2) }; };
  return {
    maxs, zonaFull: body.dataset.zonaFull || null, max: w.classList.contains("max"), estilo: w.getAttribute("style"),
    globo: vis("#asistGlobo"), panel: vis("#asistMusicologo"), cara: vis("#asistCara"), demos: vis("#asistDemos"), iot: vis("#asistIot"),
    splitsVisibles: [...body.querySelectorAll(":scope > .asist-split")].filter((s) => getComputedStyle(s).display !== "none").length,
    barra: !!body.querySelector(":scope > .asist-restaurar") && vis("#asistf .asist-restaurar"),
    zGlobo: zona("#asistGlobo"), zPanel: zona("#asistMusicologo"), zCara: zona("#asistCara"),
    cerrados: window.__bloques.subventanasCerradas(),
  };
});

test("navegador: pantalla completa por zona — □ junto a × en las 4 zonas, ocupa toda la ventana ocultando las otras 3, ❐ o Escape restauran el diseño anterior", async (t) => {
  const env = await abrir(t); if (!env) return;
  const { page } = env;
  await page.evaluate(() => { const w = document.querySelector("#asistf"); w.style.left = "40px"; w.style.top = "30px"; w.style.width = "440px"; w.style.height = "700px"; });
  await page.waitForTimeout(300);
  let s = await estadoFull(page);
  assert.deepEqual(s.maxs.map((m) => m.sub).sort(), ["cara", "globo", "inferior", "panel"], JSON.stringify(s.maxs));
  assert.ok(s.maxs.every((m) => m.txt === "□" && m.junto && m.visible && /^Pantalla completa /.test(m.label)), JSON.stringify(s.maxs));
  assert.deepEqual(s.maxs.map((m) => m.label).sort(), ["Pantalla completa Demos/Vídeo", "Pantalla completa Globo", "Pantalla completa Musicólogo", "Pantalla completa Nube"]);
  const antes = s;

  // Nube a pantalla completa.
  await page.click('#asistf .asist-max-sub[data-sub="cara"]');
  await page.waitForTimeout(400);
  s = await estadoFull(page);
  assert.equal(s.zonaFull, "cara");
  assert.equal(s.max, true, "la ventana del asistente se maximiza para que sea pantalla completa de verdad");
  assert.ok(s.cara && !s.globo && !s.panel && !s.demos && !s.iot, JSON.stringify(s));
  assert.equal(s.splitsVisibles, 0, "sin separadores");
  assert.ok(s.zCara.parte > 0.9, "la nube ocupa el cuerpo de la ventana: " + JSON.stringify(s.zCara));
  const mc = s.maxs.find((m) => m.sub === "cara");
  assert.equal(mc.txt, "❐");
  assert.equal(mc.label, "Restaurar Nube");

  // ❐ restaura exactamente el diseño y el tamaño anterior.
  await page.click('#asistf .asist-max-sub[data-sub="cara"]');
  await page.waitForTimeout(400);
  s = await estadoFull(page);
  assert.equal(s.zonaFull, null);
  assert.equal(s.max, false);
  assert.equal(s.estilo, antes.estilo, "vuelve al estilo (tamaño y posición) anterior de #asistf");
  assert.ok(s.globo && s.panel && s.cara && s.demos && s.iot);
  assert.equal(s.splitsVisibles, antes.splitsVisibles);
  assert.deepEqual([s.zGlobo, s.zPanel, s.zCara], [antes.zGlobo, antes.zPanel, antes.zCara], "las 4 zonas vuelven a su tamaño");
  assert.ok(s.maxs.every((m) => m.txt === "□"));

  // Musicólogo a pantalla completa y Escape para salir.
  await page.click('#asistf .asist-max-sub[data-sub="panel"]');
  await page.waitForTimeout(400);
  s = await estadoFull(page);
  assert.equal(s.zonaFull, "panel");
  assert.ok(s.panel && !s.globo && !s.cara && !s.demos, JSON.stringify(s));
  assert.ok(s.zPanel.parte > 0.9, "el panel ocupa el cuerpo: " + JSON.stringify(s.zPanel));
  await page.keyboard.press("Escape");
  await page.waitForTimeout(400);
  s = await estadoFull(page);
  assert.equal(s.zonaFull, null);
  assert.equal(s.max, false);
  assert.equal(s.estilo, antes.estilo);
  assert.ok(s.globo && s.panel && s.cara && s.demos && s.iot);
  assert.deepEqual([s.zGlobo, s.zPanel, s.zCara], [antes.zGlobo, antes.zPanel, antes.zCara]);

  // Globo y Demos/Vídeo.
  for (const [z, clave] of [["globo", "zGlobo"], ["inferior", null]]) {
    await page.click('#asistf .asist-max-sub[data-sub="' + z + '"]');
    await page.waitForTimeout(400);
    s = await estadoFull(page);
    assert.equal(s.zonaFull, z);
    const otras = { globo: s.globo, panel: s.panel, cara: s.cara, inferior: s.demos };
    assert.ok(Object.entries(otras).every(([k, v]) => (k === z ? v : !v)), z + " " + JSON.stringify(otras));
    if (clave) assert.ok(s[clave].parte > 0.9, JSON.stringify(s[clave]));
    await page.keyboard.press("Escape");
    await page.waitForTimeout(400);
    s = await estadoFull(page);
    assert.equal(s.zonaFull, null);
    assert.equal(s.estilo, antes.estilo);
  }
});

test("navegador: pantalla completa de zona con la ventana ya maximizada y con zonas cerradas; × estando a pantalla completa sale y cierra", async (t) => {
  const env = await abrir(t); if (!env) return;
  const { page } = env;
  // Cerrar el globo antes: la barra de cerradas debe ocultarse en pantalla completa y volver después.
  await page.click("#asistGlobo > .asist-cerrar-sub");
  await page.waitForTimeout(300);
  // Maximizar la ventana del asistente con su propio botón.
  await page.click('#asistf > .tb [data-max="asistf"]');
  await page.waitForTimeout(400);
  const antes = await estadoFull(page);
  assert.equal(antes.max, true);
  assert.equal(antes.globo, false);
  assert.equal(antes.barra, true);

  await page.click('#asistf .asist-max-sub[data-sub="panel"]');
  await page.waitForTimeout(400);
  let s = await estadoFull(page);
  assert.equal(s.zonaFull, "panel");
  assert.equal(s.barra, false, "la barra de cerradas se oculta");
  assert.ok(s.panel && !s.cara && !s.demos);

  // × estando a pantalla completa: sale del modo y cierra esa zona.
  await page.click("#asistMusicologo .asist-cerrar-sub");
  await page.waitForTimeout(400);
  s = await estadoFull(page);
  assert.equal(s.zonaFull, null);
  assert.equal(s.panel, false, "el panel queda cerrado");
  assert.equal(s.max, true, "la ventana sigue maximizada porque ya lo estaba antes");
  assert.equal(s.estilo, antes.estilo);
  assert.equal(s.cara, true);
  assert.equal(s.demos, true);
  assert.equal(s.globo, false, "el globo sigue cerrado como antes");
  assert.equal(s.barra, true);
  assert.deepEqual([...s.cerrados].sort(), ["globo", "panel"]);
});
