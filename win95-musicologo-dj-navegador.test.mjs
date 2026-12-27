// El Musicólogo · Modo DJ en el navegador (24-12-2026, Carlos): «Tema» junto a «Historial», pinchar la playlist y nubecita DJ.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";

const leer = (n) => readFileSync(new URL("./" + n, import.meta.url), "utf8");
const NAVIDAD = JSON.parse(leer("test-fixtures/dj-navidad.json"));

async function abrir(t, { reducido = false } = {}) {
  const chrome = [process.env.CHROME_PATH, "/usr/bin/google-chrome", "/usr/bin/chromium"].find((p) => p && existsSync(p));
  const { chromium } = await import("playwright-core").catch(() => ({}));
  if (!chrome || !chromium) { t.skip("Requiere Chrome y playwright-core"); return null; }
  const browser = await chromium.launch({ executablePath: chrome });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 760, height: 820 }, reducedMotion: reducido ? "reduce" : "no-preference" });
  const html = leer("windows95/index.html");
  const estado = { dj: 0, temas: [], autores: [] };
  await page.route("**/*", async (route) => {
    const req = route.request();
    const u = new URL(req.url());
    if (u.pathname === "/windows95" || u.pathname === "/windows95/" || u.pathname === "/windows95/index.html") return route.fulfill({ contentType: "text/html; charset=utf-8", body: html });
    if (u.pathname === "/api/musicologo/dj") {
      estado.dj++;
      const b = JSON.parse(req.postData() || "{}");
      if (b.autor) estado.autores.push(b.autor); else estado.temas.push(b.tema);
      return route.fulfill({ contentType: "application/json", body: JSON.stringify(NAVIDAD) });
    }
    if (u.pathname === "/api/musicologo/letra") return route.fulfill({ contentType: "application/json", body: JSON.stringify({ ok: true, idiomaOriginal: "en", ingles: "Last Christmas\nI gave you my heart", castellano: "La Navidad pasada\nte di mi corazón" }) });
    if (u.pathname === "/api/musicologo/capitulos") return route.fulfill({ contentType: "application/json", body: JSON.stringify({ ok: false, motivo: "sin-capitulos" }) });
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
    window.Win95MusicologoBridge = {
      getWinampState: () => ({ open: true, state: window.__winampEstado || "stop", cur: 0, elapsed: 0, duration: 200, track: { title: "Prueba", stockId: "x" } }),
      getAudioSignal: () => ({ running: false, freq: null, wave: null }),
      getLang: () => "es",
      getAudioTap: () => null,
      openWinamp: () => {},
      setGlobo: (t) => { const g = document.querySelector("#asistGloboTxt") || document.querySelector("#asistGlobo"); if (g) g.textContent = t; window.__globo = t; },
    };
    const w = document.querySelector("#asistf");
    w.style.display = "flex";
    w.style.width = "520px";
    w.style.height = "760px";
    const b = document.querySelector("#boot-frame"); if (b) b.style.display = "none"; const g = document.querySelector("#admira-gate"); if (g) g.style.display = "none";
  });
  await page.evaluate(async () => {
    const m = await import("/win95-musicologo-ui.mjs");
    window.__mus = m;
    m.mostrarMusicologo({ autoEscuchar: false });
  });
  await page.locator("#asistMusicologo").waitFor();
  return { page, estado };
}

test("navegador: «Tema» está justo a la derecha de «Historial», con sugerencias", async (t) => {
  const env = await abrir(t); if (!env) return;
  const { page } = env;
  const orden = await page.evaluate(() => {
    const h = document.querySelector("#musHistSel");
    const dj = document.querySelector("#musDj");
    return { existe: !!h && !!dj, siguiente: h && h.nextElementSibling === dj, inp: !!document.querySelector("#musDjTema"), btn: (document.querySelector("#musDjPinchar") || {}).textContent, sug: [...document.querySelectorAll("#musDjSugerencias option")].map((o) => o.value) };
  });
  assert.ok(orden.existe);
  assert.ok(orden.siguiente, "Tema va justo después de Historial");
  assert.match(orden.btn, /Pinchar/);
  assert.ok(orden.sug.includes("Navidad"));
});

test("navegador: «Navidad» + Enter → pincha la pista 1, cola visible, fin de canción → pista 2, nubecita DJ vectorial y limpieza al parar/cerrar", async (t) => {
  const env = await abrir(t); if (!env) return;
  const { page, estado } = env;
  await page.evaluate(() => { window.__winampEstado = "play"; window.__pausas = 0; const b = document.querySelector("#bPause"); if (b) b.addEventListener("click", () => { window.__pausas++; }, true); });
  await page.fill("#musDjTema", "Navidad");
  await page.press("#musDjTema", "Enter");
  await page.locator("#musDjFrame").waitFor();
  assert.equal(estado.dj, 1);
  assert.deepEqual(estado.temas, ["Navidad"]);
  const src1 = await page.getAttribute("#musDjFrame", "src");
  assert.ok(src1.includes(NAVIDAD.playlist[0].videoId), src1);
  assert.match(src1, /autoplay=1/);
  assert.equal(await page.locator("#musDjCola li").count(), NAVIDAD.playlist.length);
  assert.equal(await page.locator("#musDjCola li.suena").count(), 1);
  assert.equal((await page.textContent("#musDjCuenta")).trim(), "1/" + NAVIDAD.playlist.length);
  const pausas = await page.evaluate(() => ({ hay: !!document.querySelector("#bPause"), n: window.__pausas }));
  if (pausas.hay) assert.ok(pausas.n >= 1, "Winamp se pausa al pinchar");

  // Nubecita DJ: clase, data-animo, SVG con piezas DJ y frases bilingües.
  const nube = await page.evaluate(() => {
    const c = document.querySelector("#asistCara");
    const svg = c.querySelector(".mus-nube-fx svg");
    return { dj: c.classList.contains("mus-nube-dj"), animo: c.getAttribute("data-animo"), svg: !!svg, piezas: !!svg && !!svg.querySelector(".solo-dj"), platos: svg ? svg.querySelectorAll(".vinilo").length : 0, frase: svg ? (svg.querySelector(".rotulo-txt") || {}).textContent : "", cursor: getComputedStyle(document.body).cursor, pe: getComputedStyle(c.querySelector(".mus-nube-fx")).pointerEvents };
  });
  assert.ok(nube.dj && nube.svg && nube.piezas);
  assert.equal(nube.animo, "dj");
  assert.equal(nube.platos, 2);
  assert.ok(nube.frase.length > 0);
  assert.notEqual(nube.cursor, "none");
  assert.equal(nube.pe, "none");
  await page.waitForTimeout(3600);
  const frase2 = await page.evaluate(() => (document.querySelector("#asistCara .mus-nube-fx .rotulo-txt") || {}).textContent);
  assert.notEqual(frase2, nube.frase, "las frases alternan");

  if (process.env.DJ_CAPTURA) {
    await page.evaluate(() => { const w = document.querySelector("#asistf"); w.classList.add("max"); });
    await page.waitForTimeout(400);
    await page.screenshot({ path: process.env.DJ_CAPTURA });
  }

  // Fin de la canción (YouTube IFrame API: onStateChange 0) → siguiente pista.
  await page.evaluate(() => {
    const ifr = document.querySelector("#musDjFrame");
    window.dispatchEvent(new MessageEvent("message", { data: JSON.stringify({ event: "onStateChange", info: 0 }), origin: "https://www.youtube-nocookie.com", source: ifr.contentWindow }));
  });
  await page.waitForFunction((id) => (document.querySelector("#musDjFrame") || {}).src?.includes(id), NAVIDAD.playlist[1].videoId);
  assert.equal((await page.textContent("#musDjCuenta")).trim(), "2/" + NAVIDAD.playlist.length);

  // Clic en la cola → salta a esa canción.
  await page.click('#musDjCola button[data-indice="4"]');
  await page.waitForFunction((id) => (document.querySelector("#musDjFrame") || {}).src?.includes(id), NAVIDAD.playlist[4].videoId);

  // Botón siguiente
  await page.click("#musDjNext");
  await page.waitForFunction((id) => (document.querySelector("#musDjFrame") || {}).src?.includes(id), NAVIDAD.playlist[5].videoId);

  // Parar → limpia la nubecita DJ
  await page.click("#musDjStop");
  const tras = await page.evaluate(() => { const c = document.querySelector("#asistCara"); return { dj: c.classList.contains("mus-nube-dj"), animo: c.getAttribute("data-animo"), piezas: !!c.querySelector(".solo-dj") }; });
  assert.equal(tras.dj, false);
  assert.notEqual(tras.animo, "dj");
  assert.equal(tras.piezas, false);

  // Volver a pinchar y cerrar el panel → sin restos
  await page.click("#musDjPinchar");
  await page.locator("#musDjFrame").waitFor();
  await page.evaluate(() => window.__mus.cerrarMusicologo());
  const cerrado = await page.evaluate(() => { const c = document.querySelector("#asistCara"); return { dj: c.classList.contains("mus-nube-dj"), piezas: !!c.querySelector(".solo-dj"), fx: c.querySelectorAll(".mus-nube-fx").length, panel: !!document.querySelector("#asistMusicologo") }; });
  assert.equal(cerrado.dj, false);
  assert.equal(cerrado.piezas, false);
  assert.equal(cerrado.panel, false);
});

test("navegador: con movimiento reducido la nubecita DJ sigue visible pero sin animaciones", async (t) => {
  const env = await abrir(t, { reducido: true }); if (!env) return;
  const { page } = env;
  await page.evaluate(() => { document.querySelector("#musDjTema").value = "navidad"; document.querySelector("#musDjPinchar").click(); });
  await page.locator("#musDjFrame").waitFor();
  const a = await page.evaluate(() => { const v = document.querySelector("#asistCara .vinilo"); return { visible: !!v, anim: v ? getComputedStyle(v).animationName : "" }; });
  assert.ok(a.visible);
  assert.equal(a.anim, "none");
});

test("navegador: Autor busca por artista y conserva el tema anterior", async (t) => {
  const ctx = await abrir(t);
  if (!ctx) return;
  const { page, estado } = ctx;
  await page.fill("#musDjTema", "Navidad");
  await page.selectOption("#musDjModo", "autor");
  assert.equal(await page.inputValue("#musDjTema"), "");
  await page.fill("#musDjTema", "Michael Jackson");
  await page.press("#musDjTema", "Enter");
  await page.locator("#musDjFrame").waitFor();
  assert.deepEqual(estado.autores, ["Michael Jackson"]);
  assert.match(await page.innerText("#musDjTitulo"), /Top 10/);
  await page.selectOption("#musDjModo", "tema");
  assert.equal(await page.inputValue("#musDjTema"), "Navidad");
});
