// El Musicólogo · 24-12-2026 (Carlos): nubecita escuchando, canción real dentro del recopilatorio y vídeo automático debajo.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { elegirCandidato, puntuarLetra, puntuarLetraGlobal } from "./win95-musicologo-escucha-lib.mjs";
import { capitulosDeYoutube, capituloEn, partirCapitulo, idYoutubeDe, idStockDe } from "./win95-musicologo-capitulos-lib.mjs";

const leer = (n) => readFileSync(new URL("./" + n, import.meta.url), "utf8");

// Letra oída por Whisper en AdmiraNeXT03 (captura de Carlos, 24-12-2026 10:50).
const OIDO = "All the way, promise me just one more night There we go, our separate ways We always have time";
const PHIL = `One more night\nOne more night\nOne more night\nOoh, ooh, ooh\n\nI've been trying, ooh, so long\nTo let you know\nLet you know how I feel\nAnd if I stumble or if I fall\nJust help me back\nSo I can make you see\n\nPlease give me one more night\nGive me one more night\nOne more night\n'Cause I can't wait forever (ooh, ooh, ooh)\n\nGive me just one more night\nOoh, just one more night\nOh, one more night\n'Cause I can't wait forever`;
const OMD = `If you leave, don't leave now\nPlease don't take my heart away\nPromise me, just one more night\nThen we'll go our separate ways\nWe've always had time on our side\nNow it's fading fast\nEvery second, every moment\nWe've gotta make it last\n\nI touch you once, I touch you twice\nI won't let go at any price`;

test("regresión: la letra oída de «If You Leave» (OMD) nunca da «One More Night» de Phil Collins", () => {
  // El verso compartido «promise me just one more night» sí coincide (5 palabras seguidas): el fallo era quedarse ahí.
  assert.ok(puntuarLetra(OIDO, PHIL).coincidencias >= 5);
  assert.ok(puntuarLetraGlobal(OIDO, PHIL).global < 0.6);
  assert.ok(puntuarLetraGlobal(OIDO, OMD).global >= 0.6);
  assert.equal(elegirCandidato(OIDO, [{ titulo: "One More Night", artista: "Phil Collins", letras: [PHIL] }]), null, "solo Phil Collins → no se acepta");
  const ambos = elegirCandidato(OIDO, [
    { titulo: "One More Night", artista: "Phil Collins", letras: [PHIL] },
    { titulo: "If You Leave", artista: "Orchestral Manoeuvres in the Dark", letras: [OMD] },
  ]);
  assert.equal(ambos.titulo, "If You Leave");
});

test("capítulos del recopilatorio «Best 80's Songs from 80's Films»: a 110:31 suena «If You Leave» de OMD", () => {
  const caps = capitulosDeYoutube(leer("test-fixtures/youtube-capitulos-best80s.html"));
  assert.equal(caps.length, 45);
  const c = capituloEn(caps, 110 * 60 + 31);
  assert.equal(c.titulo, "If You Leave");
  assert.equal(c.artista, "Orchestral Manoeuvres in the Dark");
  assert.equal(c.pelicula, "Pretty in Pink");
  assert.equal(capituloEn(caps, 0).titulo, "We Got The Beat");
  assert.equal(capituloEn(caps, 148).titulo, "We Got The Beat");
  assert.equal(capituloEn(caps, 149).titulo, "Danger Zone");
  assert.equal(capituloEn(caps, 9900).titulo, "Who's Johnny");
  assert.deepEqual(partirCapitulo("The Power of Love - Huey Lewis & The News: Back to the Future"), { titulo: "The Power of Love", artista: "Huey Lewis & The News", pelicula: "Back to the Future" });
  assert.equal(idYoutubeDe("https://www.youtube.com/watch?v=Xfwo_E5cnoE"), "Xfwo_E5cnoE");
  assert.equal(idStockDe("", "https://stock.admira.store/stock/1796071838881-zk036u/asset.mp3?v=1"), "1796071838881-zk036u");
  assert.equal(idStockDe("1796071838881-zk036u", ""), "1796071838881-zk036u");
});

test("endpoint /api/musicologo/capitulos: misma sesión que /escuchar y solo lee Stock + YouTube", () => {
  const ep = leer("functions/api/musicologo/capitulos.js");
  assert.match(ep, /\{ dispositivo: true \}/);
  assert.match(ep, /vigenteDispositivo/);
  assert.match(ep, /stock\.admira\.store\/stock\/index\.json/);
  assert.doesNotMatch(ep, /API_KEY|Bearer /);
});

// ---------- navegador ----------
async function abrir(t, { reducido = false } = {}) {
  const chrome = [process.env.CHROME_PATH, "/usr/bin/google-chrome", "/usr/bin/chromium"].find((p) => p && existsSync(p));
  const { chromium } = await import("playwright-core").catch(() => ({}));
  if (!chrome || !chromium) { t.skip("Requiere Chrome y playwright-core"); return null; }
  const browser = await chromium.launch({ executablePath: chrome });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 700, height: 760 }, reducedMotion: reducido ? "reduce" : "no-preference" });
  const html = leer("windows95/index.html");
  const estado = { capitulos: true, youtube: 0, capitulosPedidos: 0 };
  const caps = capitulosDeYoutube(leer("test-fixtures/youtube-capitulos-best80s.html"));
  await page.route("**/*", async (route) => {
    const req = route.request();
    const u = new URL(req.url());
    if (u.pathname === "/windows95" || u.pathname === "/windows95/" || u.pathname === "/windows95/index.html") return route.fulfill({ contentType: "text/html; charset=utf-8", body: html });
    if (u.pathname === "/api/musicologo/capitulos") {
      estado.capitulosPedidos++;
      const b = JSON.parse(req.postData() || "{}");
      if (!estado.capitulos) return route.fulfill({ contentType: "application/json", body: JSON.stringify({ ok: false, motivo: "sin-capitulos" }) });
      const c = capituloEn(caps, Number(b.posicion));
      return route.fulfill({ contentType: "application/json", body: JSON.stringify({ ok: true, ...c }) });
    }
    if (u.pathname === "/api/musicologo/youtube") {
      estado.youtube++;
      estado.ultimaQuery = u.searchParams.get("q");
      return route.fulfill({ contentType: "application/json", body: JSON.stringify({ ok: true, videos: [{ videoId: "dQw4w9WgXcQ", title: "OMD - If You Leave", channel: "OMD" }] }) });
    }
    if (u.pathname.startsWith("/api/musicologo/")) return route.fulfill({ contentType: "application/json", body: JSON.stringify({ ok: false, escuchando: true, motivo: "baja-confianza" }) });
    if (u.origin !== "http://localhost") return route.abort();
    const archivo = u.pathname.slice(1);
    if (!existsSync(new URL("./." + "/" + archivo, import.meta.url)) || archivo.includes("..")) return route.fulfill({ status: 404, body: "" });
    const tipo = archivo.endsWith(".mjs") || archivo.endsWith(".js") ? "text/javascript" : archivo.endsWith(".css") ? "text/css" : archivo.endsWith(".svg") ? "image/svg+xml" : archivo.endsWith(".html") ? "text/html" : "application/octet-stream";
    return route.fulfill({ contentType: tipo, body: readFileSync(new URL("./." + "/" + archivo, import.meta.url)) });
  });
  await page.goto("http://localhost/windows95/");
  await page.waitForFunction(() => typeof window.Win95Asistentes !== "undefined" || true);
  return { page, estado };
}

async function abrirMusicologo(page, { posicion = 6631 } = {}) {
  await page.evaluate((pos) => {
    const freq = new Uint8Array(512).map((_, i) => (i < 80 ? 180 - i : 20));
    const wave = new Uint8Array(1024).map((_, i) => 128 + Math.round(40 * Math.sin(i / 7)));
    window.__pos = pos;
    window.Win95MusicologoBridge = {
      getWinampState: () => ({ open: true, state: "play", cur: 0, elapsed: window.__pos, duration: 9920, track: { stockId: "1796071838881-zk036u", title: "Best 80's Songs from 80's Films", src: "https://stock.admira.store/stock/1796071838881-zk036u/asset.mp3", duration: 9920 } }),
      getAudioSignal: () => ({ running: true, freq, wave }),
      getLang: () => "es",
      getAudioTap: () => null,
      openWinamp: () => {},
      setGlobo: (t) => { const g = document.querySelector("#asistGloboTxt"); if (g) g.textContent = t; },
    };

    const w = document.querySelector("#asistf");
    w.style.display = "flex";
    w.style.width = "420px";
    w.style.height = "640px";
  }, posicion);
  await page.evaluate(() => { const b = document.querySelector("#boot-frame"); if (b) b.style.display = "none"; });
  await page.evaluate(async () => {
    const m = await import("/win95-musicologo-ui.mjs");
    window.__mus = m;
    m.mostrarMusicologo({ autoEscuchar: false });
  });
  await page.locator("#asistMusicologo").waitFor();
}

test("navegador: recopilatorio a 110:31 → «If You Leave» por capítulos y vídeo de YouTube abierto solo, debajo de Interactuar/Música", async (t) => {
  const env = await abrir(t); if (!env) return;
  const { page, estado } = env;
  await abrirMusicologo(page);
  await page.$eval("#musEscuchar", (b) => b.click());
  await page.waitForFunction(() => /If You Leave/.test(document.querySelector("#musRes")?.textContent || ""), null, { timeout: 15000 });
  const res = await page.locator("#musRes").textContent();
  assert.match(res, /Orchestral Manoeuvres in the Dark/);
  assert.doesNotMatch(res, /One More Night/);
  assert.ok(estado.capitulosPedidos >= 1);
  await page.waitForFunction(() => { const v = document.querySelector("#asistf > .body > #musVideoBox"); return v && !v.hidden && v.querySelector("iframe"); }, null, { timeout: 10000 });
  assert.match(estado.ultimaQuery, /If You Leave/);
  const orden = await page.evaluate(() => {
    const body = document.querySelector("#asistf > .body");
    const hijos = Array.from(body.children).filter((e) => e.offsetParent !== null || e.id === "musVideoBox");
    return { ultimo: body.lastElementChild.id, iot: hijos.findIndex((e) => e.id === "asistIot"), video: hijos.findIndex((e) => e.id === "musVideoBox") };
  });
  assert.equal(orden.ultimo, "musVideoBox", "el vídeo va al final de la ventana");
  assert.ok(orden.video > orden.iot, "el vídeo queda debajo de Interactuar/Música");
  // «Ver vídeo» sigue funcionando: oculta y vuelve a mostrar.
  await page.$eval("#musVerVideo", (b) => b.click());
  assert.equal(await page.locator("#musVideoBox").evaluate((v) => v.hidden), true);
  await page.$eval("#musVerVideo", (b) => b.click());
  assert.equal(await page.locator("#musVideoBox").evaluate((v) => v.hidden), false);
  // Al cerrar El Musicólogo se retira también el vídeo.
  await page.evaluate(() => window.__mus.cerrarMusicologo());
  assert.equal(await page.locator("#musVideoBox").count(), 0);
});

test("navegador: la nubecita (escenario) tiene la animación de escucha activa mientras escucha y se limpia al terminar", async (t) => {
  const env = await abrir(t); if (!env) return;
  const { page, estado } = env;
  estado.capitulos = false;
  await abrirMusicologo(page);
  await page.evaluate(() => {
    // Captura simulada lenta: mantiene la escucha real unos segundos para observar la animación.
    const ctx = { state: "running", sampleRate: 8000, createScriptProcessor: () => { const sp = { connect() {}, disconnect() {} }; setTimeout(() => sp.onaudioprocess && sp.onaudioprocess({ inputBuffer: { length: 8000 * 7, numberOfChannels: 1, getChannelData: () => new Float32Array(8000 * 7).map(() => 0.2) } }), 2500); return sp; }, createGain: () => ({ gain: { value: 0 }, connect() {}, disconnect() {} }), destination: {} };
    window.Win95MusicologoBridge.getAudioTap = () => ({ ctx, node: { connect() {}, disconnect() {} } });
  });
  await page.$eval("#musEscuchar", (b) => b.click());
  await page.locator("#asistCara.mus-nube-escuchando[data-escuchando='1']").waitFor({ timeout: 5000 });
  const anim = await page.evaluate(() => {
    const cara = document.querySelector("#asistCara");
    const fx = cara.querySelector(":scope > .mus-nube-fx");
    const ifr = cara.querySelector("iframe:not(.asist-clip)");
    return {
      fx: !!fx,
      cascos: !!fx.querySelector(".mus-nube-cascos svg"),
      eq: fx.querySelectorAll(".mus-nube-eq b").length,
      notas: fx.querySelectorAll(".mus-nube-nota").length,
      ondas: fx.querySelectorAll(".mus-nube-ondas b").length,
      eqAnim: getComputedStyle(fx.querySelector(".mus-nube-eq b")).animationName,
      notaAnim: getComputedStyle(fx.querySelector(".mus-nube-nota")).animationName,
      iframeAnim: ifr ? getComputedStyle(ifr).animationName : "(sin iframe)",
      pe: getComputedStyle(fx).pointerEvents,
    };
  });
  assert.equal(anim.fx, true);
  assert.equal(anim.cascos, true);
  assert.equal(anim.eq, 7);
  assert.equal(anim.notas, 4);
  assert.equal(anim.ondas, 6);
  assert.equal(anim.eqAnim, "musNubeEq");
  assert.equal(anim.notaAnim, "musNubeNota");
  assert.equal(anim.pe, "none", "no roba clics ni tapa el cursor");
  if (process.env.MUS_CAPTURA) {
    await page.evaluate(() => {
      const b = document.querySelector("#boot-frame"); if (b) b.style.display = "none";
      document.documentElement.classList.remove("booting");
      const w = document.querySelector("#asistf"); w.style.display = "flex"; w.style.zIndex = "99999"; w.style.left = "20px"; w.style.top = "20px";
    });
    await page.waitForTimeout(600);
    await page.locator("#asistf").screenshot({ path: process.env.MUS_CAPTURA });
  }
  // Termina la escucha (sin confianza) → se limpia.
  await page.waitForFunction(() => !document.querySelector("#asistCara").classList.contains("mus-nube-escuchando"), null, { timeout: 20000 });
  assert.equal(await page.locator("#asistCara .mus-nube-fx").count(), 0);
  assert.equal(await page.locator("#asistCara[data-escuchando]").count(), 0);
  // Cerrar mientras escucha también limpia.
  if (!(await page.locator("#musEscuchar").count())) await abrirMusicologo(page);
  await page.$eval("#musEscuchar", (b) => b.click());
  await page.locator("#asistCara.mus-nube-escuchando").waitFor({ timeout: 5000 });
  await page.evaluate(() => window.__mus.cerrarMusicologo());
  assert.equal(await page.locator("#asistCara.mus-nube-escuchando, #asistCara .mus-nube-fx, #asistCara[data-escuchando]").count(), 0);
});

test("navegador: prefers-reduced-motion → nubecita con cascos y notas quietas, sin balanceo", async (t) => {
  const env = await abrir(t, { reducido: true }); if (!env) return;
  const { page, estado } = env;
  estado.capitulos = false;
  await abrirMusicologo(page);
  await page.$eval("#musEscuchar", (b) => b.click());
  await page.locator("#asistCara.mus-nube-escuchando").waitFor({ timeout: 5000 });
  const a = await page.evaluate(() => {
    const fx = document.querySelector("#asistCara .mus-nube-fx");
    const ifr = document.querySelector("#asistCara iframe:not(.asist-clip)");
    return { eq: getComputedStyle(fx.querySelector(".mus-nube-eq b")).animationName, nota: getComputedStyle(fx.querySelector(".mus-nube-nota")).animationName, ifr: ifr ? getComputedStyle(ifr).animationName : "none" };
  });
  assert.equal(a.eq, "none");
  assert.equal(a.nota, "none");
  assert.notEqual(a.ifr, "musNubeRitmo");
});
