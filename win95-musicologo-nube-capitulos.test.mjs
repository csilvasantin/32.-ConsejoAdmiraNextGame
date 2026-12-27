// El Musicólogo · 24-12-2026 (Carlos): nubecita escuchando, canción real dentro del recopilatorio y vídeo automático debajo.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { elegirCandidato, puntuarLetra, puntuarLetraGlobal } from "./win95-musicologo-escucha-lib.mjs";
import { capitulosDeYoutube, capituloEn, partirCapitulo, idYoutubeDe, idStockDe } from "./win95-musicologo-capitulos-lib.mjs";
import { idiomaLetra, letraBilingue } from "./functions/api/musicologo/letra.js";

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

// 24-12-2026 (Carlos): el capítulo teórico ya no basta; se simula la escucha real del audio de Winamp, que confirma la
// canción del capítulo en ese segundo (el recopilatorio va sincronizado en estos casos).
async function confirmarConAudioReal(page, estado) {
  estado.escuchaReal = true;
  await page.evaluate(() => {
    const ctx = { state: "running", sampleRate: 8000, createScriptProcessor: () => { const sp = { connect() {}, disconnect() {} }; setTimeout(() => sp.onaudioprocess && sp.onaudioprocess({ inputBuffer: { length: 8000 * 13, numberOfChannels: 1, getChannelData: () => new Float32Array(8000 * 13).map(() => 0.2) } }), 300); return sp; }, createGain: () => ({ gain: { value: 0 }, connect() {}, disconnect() {} }), destination: {} };
    window.Win95MusicologoBridge.getAudioTap = () => ({ ctx, node: { connect() {}, disconnect() {} } });
  });
}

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
    if (u.pathname === "/api/musicologo/escuchar" && estado.escuchaReal) {
      const c = capituloEn(caps, 6631);
      return route.fulfill({ contentType: "application/json", body: JSON.stringify({ ok: true, fuente: "letra", titulo: c.titulo, artista: c.artista, letra: "if you leave" }) });
    }
    if (u.pathname.startsWith("/api/musicologo/")) return route.fulfill({ contentType: "application/json", body: JSON.stringify({ ok: false, escuchando: true, motivo: "baja-confianza" }) });
    if (u.origin !== "http://localhost") return route.abort();
    const archivo = u.pathname.slice(1);
    if (!existsSync(new URL("./." + "/" + archivo, import.meta.url)) || archivo.includes("..")) return route.fulfill({ status: 404, body: "" });
    const tipo = archivo.endsWith(".mjs") || archivo.endsWith(".js") ? "text/javascript" : archivo.endsWith(".css") ? "text/css" : archivo.endsWith(".svg") ? "image/svg+xml" : archivo.endsWith(".html") ? "text/html" : "application/octet-stream";
    return route.fulfill({ contentType: tipo, body: readFileSync(new URL("./." + "/" + archivo, import.meta.url)) });
  });
  await page.goto("http://localhost/windows95/");
  await page.waitForTimeout(6000); // deja terminar el arranque (que cierra ventanas) antes de abrir El Musicólogo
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
  await confirmarConAudioReal(page, estado);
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
    const ctx = { state: "running", sampleRate: 8000, createScriptProcessor: () => { const sp = { connect() {}, disconnect() {} }; setTimeout(() => sp.onaudioprocess && sp.onaudioprocess({ inputBuffer: { length: 8000 * 13, numberOfChannels: 1, getChannelData: () => new Float32Array(8000 * 13).map(() => 0.2) } }), 2500); return sp; }, createGain: () => ({ gain: { value: 0 }, connect() {}, disconnect() {} }), destination: {} };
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
      cascos: !!fx.querySelector("svg .solo-escucha .cascos"),
      eq: fx.querySelectorAll("svg .eqb").length,
      notas: fx.querySelectorAll("svg .solo-escucha .nota").length,
      ondas: fx.querySelectorAll("svg .onda").length,
      eqAnim: getComputedStyle(fx.querySelector("svg .eqb")).animationName,
      notaAnim: getComputedStyle(fx.querySelector("svg .solo-escucha .nota")).animationName,
      iframeAnim: ifr ? getComputedStyle(ifr).animationName : "(sin iframe)",
      pe: getComputedStyle(fx).pointerEvents,
    };
  });
  assert.equal(anim.fx, true);
  assert.equal(anim.cascos, true);
  assert.equal(anim.eq, 7);
  assert.equal(anim.notas, 4);
  assert.equal(anim.ondas, 6);
  assert.equal(anim.eqAnim, "none", "el mini ecualizador lo mueve el audio real, no una animación");
  assert.equal(anim.notaAnim, "musSvgNota");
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
  assert.equal(await page.locator("#asistCara[data-escuchando]").count(), 0);
  // Sin identificar → animación de decepción breve y después se limpia del todo.
  await page.waitForFunction(() => !document.querySelector("#asistCara .mus-nube-fx"), null, { timeout: 6000 });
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
    return { eq: getComputedStyle(fx.querySelector("svg .eqb")).animationName, nota: getComputedStyle(fx.querySelector("svg .solo-escucha .nota")).animationName, ifr: ifr ? getComputedStyle(ifr).animationName : "none" };
  });
  assert.equal(a.eq, "none");
  assert.equal(a.nota, "none");
  assert.notEqual(a.ifr, "musNubeRitmo");
});

// ---------- 24-12-2026 11:07–11:12: bloques redimensionables, SVG adaptable, frases bilingües, éxito/decepción, vídeo legible, «Analizar» ----------
import { capitulosRespaldo } from "./win95-musicologo-capitulos-lib.mjs";
import { capituloEn as capEn2 } from "./win95-musicologo-capitulos-lib.mjs";

async function abrirAsistente(page) {
  await page.evaluate(async () => {
    const w = document.querySelector("#asistf");
    w.style.display = "flex"; w.style.width = "440px"; w.style.height = "700px";
    const m = await import("/win95-asistente-bloques.mjs");
    m.instalarBloquesAsistente();
  });
}

async function arrastrar(page, selector, dy) {
  await page.$eval(selector, (s, dy) => {
    const r = s.getBoundingClientRect();
    const opt = (y) => ({ bubbles: true, cancelable: true, pointerId: 7, button: 0, clientX: r.left + 10, clientY: y, isPrimary: true });
    s.dispatchEvent(new PointerEvent("pointerdown", opt(r.top + 3)));
    s.dispatchEvent(new PointerEvent("pointermove", opt(r.top + 3 + dy)));
    s.dispatchEvent(new PointerEvent("pointerup", opt(r.top + 3 + dy)));
  }, dy);
}

test("respaldo de capítulos: el recopilatorio del Stock tiene sus 45 capítulos aunque YouTube no responda", () => {
  const rb = capitulosRespaldo("1796071838881-zk036u", "");
  assert.equal(rb.capitulos.length, 45);
  assert.equal(rb.video, "Xfwo_E5cnoE");
  assert.equal(capEn2(rb.capitulos, 110 * 60 + 31).titulo, "If You Leave");
  assert.equal(capEn2(rb.capitulos, 115 * 60 + 59).titulo, "In Your Eyes");
  assert.equal(capitulosRespaldo("", "Xfwo_E5cnoE").capitulos.length, 45);
  assert.equal(capitulosRespaldo("otro", "").capitulos.length, 0);
  const ep = leer("functions/api/musicologo/capitulos.js");
  assert.match(ep, /capitulosRespaldo\(id, video\)/);
});

test("navegador: separadores Win95 redimensionan los bloques de la ventana de asistentes y doble clic restablece", async (t) => {
  const env = await abrir(t); if (!env) return;
  const { page } = env;
  await abrirMusicologo(page);
  await abrirAsistente(page);
  await page.locator("#asistf .asist-split").first().waitFor();
  const splits = await page.$$eval("#asistf .body > .asist-split", (l) => l.map((s) => s.dataset.arriba));
  assert.deepEqual(splits, ["globo", "panel", "cara"]);
  assert.equal(await page.$eval("#asistf .asist-split", (s) => getComputedStyle(s).cursor), "ns-resize");
  const alto = (sel) => page.$eval(sel, (e) => Math.round(e.getBoundingClientRect().height));
  const globo0 = await alto("#asistGlobo");
  const cara0 = await alto("#asistCara");
  await arrastrar(page, '#asistf .asist-split[data-arriba="globo"]', 40);
  const globo1 = await alto("#asistGlobo");
  assert.ok(globo1 >= globo0 + 34 && globo1 <= globo0 + 46, `globo ${globo0} → ${globo1}`);
  await arrastrar(page, '#asistf .asist-split[data-arriba="cara"]', 90);
  const cara1 = await alto("#asistCara");
  assert.ok(cara1 >= cara0 + 80, `cara ${cara0} → ${cara1}`);
  // Mínimos: no se colapsa.
  await arrastrar(page, '#asistf .asist-split[data-arriba="cara"]', -600);
  assert.ok((await page.$eval("#asistCara", (e) => e.offsetHeight)) >= 44); // píxeles CSS (el escritorio CRT va escalado)
  // Persistencia
  const guardado = await page.evaluate(() => JSON.parse(localStorage.getItem("admiranext.asistf.bloques.v1") || "{}"));
  assert.ok(guardado.globo > globo0);
  // Doble clic: tamaño por defecto
  await page.$eval('#asistf .asist-split[data-arriba="globo"]', (s) => s.dispatchEvent(new MouseEvent("dblclick", { bubbles: true })));
  assert.equal(await alto("#asistGlobo"), globo0);
  await page.$eval('#asistf .asist-split[data-arriba="cara"]', (s) => s.dispatchEvent(new MouseEvent("dblclick", { bubbles: true })));
  assert.equal(await alto("#asistCara"), cara0);
});

test("navegador: animación de escucha 100 % SVG, escala con el escenario y alterna frases castellano ↔ inglés", async (t) => {
  const env = await abrir(t); if (!env) return;
  const { page, estado } = env;
  estado.capitulos = false;
  await abrirMusicologo(page);
  await abrirAsistente(page);
  await page.evaluate(() => {
    const ctx = { state: "running", sampleRate: 8000, createScriptProcessor: () => { const sp = { connect() {}, disconnect() {} }; setTimeout(() => sp.onaudioprocess && sp.onaudioprocess({ inputBuffer: { length: 8000 * 13, numberOfChannels: 1, getChannelData: () => new Float32Array(8000 * 13).map(() => 0.2) } }), 9000); return sp; }, createGain: () => ({ gain: { value: 0 }, connect() {}, disconnect() {} }), destination: {} };
    window.Win95MusicologoBridge.getAudioTap = () => ({ ctx, node: { connect() {}, disconnect() {} } });
  });
  await page.$eval("#musEscuchar", (b) => b.click());
  await page.locator("#asistCara.mus-nube-escuchando").waitFor({ timeout: 5000 });
  const svg = await page.evaluate(() => {
    const s = document.querySelector("#asistCara .mus-nube-fx > svg");
    const cara = document.querySelector("#asistCara").getBoundingClientRect();
    const r = s.getBoundingClientRect();
    return {
      viewBox: s.getAttribute("viewBox"), par: s.getAttribute("preserveAspectRatio"),
      cascos: !!s.querySelector(".solo-escucha .cascos path"), ondas: s.querySelectorAll(".onda").length, notas: s.querySelectorAll(".solo-escucha .nota").length, eq: s.querySelectorAll(".eqb").length,
      cubre: Math.abs(r.width - cara.width) < 2 && Math.abs(r.height - cara.height) < 2,
      fijo: [...s.querySelectorAll("*")].some((e) => /px$/.test(e.getAttribute("width") || "") && e.tagName !== "svg"),
    };
  });
  assert.equal(svg.viewBox, "0 0 400 120");
  assert.equal(svg.par, "xMidYMid meet");
  assert.equal(svg.cascos, true);
  assert.equal(svg.ondas, 6);
  assert.equal(svg.notas, 4);
  assert.equal(svg.eq, 7);
  assert.equal(svg.cubre, true, "el SVG ocupa todo el escenario");
  const frase = () => page.$eval("#asistCara .rotulo-txt", (e) => e.textContent);
  const f0 = await frase();
  // el cambio de frase tarda 2,4 s + 0,35 s de transición: se espera con margen (equipo cargado)
  await page.waitForTimeout(3400);
  const f1 = await frase();
  await page.waitForTimeout(2800);
  const f2 = await frase();
  const es = (f) => /[¿¡]|será|oído|suena|escuchando/.test(f);
  assert.notEqual(f0, f1);
  assert.notEqual(es(f0), es(f1), `alterna idiomas: ${f0} → ${f1}`);
  assert.notEqual(es(f1), es(f2), `alterna idiomas: ${f1} → ${f2}`);
  // Escala: ampliar el escenario agranda el contenido del SVG proporcionalmente.
  const tam = () => page.$eval("#asistCara .cascos", (e) => e.getBoundingClientRect().width);
  const antes = await tam();
  await arrastrar(page, '#asistf .asist-split[data-arriba="cara"]', 120);
  await page.waitForTimeout(200);
  const despues = await tam();
  assert.ok(despues > antes * 1.5, `cascos escalan ${antes} → ${despues}`);
  if (process.env.MUS_CAPTURA_SVG) {
    await page.evaluate(() => { const b = document.querySelector("#boot-frame"); if (b) b.style.display = "none"; });
  }
  await page.evaluate(() => window.__mus.cerrarMusicologo());
  assert.equal(await page.locator("#asistCara .mus-nube-fx, #asistCara.mus-nube-escuchando").count(), 0);
});

test("navegador: éxito al reconocer una canción nueva y decepción si no puede, ambas vectoriales y limpias al cerrar", async (t) => {
  const env = await abrir(t); if (!env) return;
  const { page } = env;
  await abrirMusicologo(page);
  await confirmarConAudioReal(page, env.estado);
  await page.$eval("#musEscuchar", (b) => b.click());
  await page.locator("#asistCara.mus-nube-exito[data-animo='exito']").waitFor({ timeout: 8000 });
  const ex = await page.evaluate(() => {
    const fx = document.querySelector("#asistCara .mus-nube-fx");
    return { svg: !!fx.querySelector("svg"), destellos: fx.querySelectorAll(".solo-exito .destello").length, txt: fx.querySelector(".rotulo-txt").textContent, escucha: document.querySelector("#asistCara").classList.contains("mus-nube-escuchando") };
  });
  assert.equal(ex.svg, true);
  assert.ok(ex.destellos >= 3);
  assert.match(ex.txt, /tengo|got it|bingo|nailed/i);
  assert.equal(ex.escucha, false);
  await page.waitForFunction(() => !document.querySelector("#asistCara.mus-nube-exito"), null, { timeout: 6000 });
  assert.equal(await page.locator("#asistCara .mus-nube-fx").count(), 0);
  // Decepción: sin capítulos y sin captura real.
  await page.evaluate(() => { window.Win95MusicologoBridge.getAudioTap = () => null; });
  await page.evaluate(() => window.__mus.cerrarMusicologo());
  await abrirMusicologo(page);
  await page.route("**/api/musicologo/capitulos", (r) => r.fulfill({ contentType: "application/json", body: JSON.stringify({ ok: false, motivo: "sin-capitulos" }) }));
  await page.$eval("#musEscuchar", (b) => b.click());
  await page.locator("#asistCara.mus-nube-decepcion[data-animo='decepcion']").waitFor({ timeout: 10000 });
  const dp = await page.evaluate(() => {
    const fx = document.querySelector("#asistCara .mus-nube-fx");
    return { gotas: fx.querySelectorAll(".gota").length, interrog: !!fx.querySelector(".interroga"), txt: fx.querySelector(".rotulo-txt").textContent };
  });
  assert.equal(dp.gotas, 3);
  assert.equal(dp.interrog, true);
  assert.match(dp.txt, /escapó|missed|pillo|catch/i);
  await page.evaluate(() => window.__mus.cerrarMusicologo());
  assert.equal(await page.locator("#asistCara .mus-nube-fx, #asistCara[data-animo]").count(), 0);
});

test("navegador: «Analizar» sustituye a «Escuchar Winamp», limpia la canción anterior y el vídeo previo; vídeo legible a todo el ancho", async (t) => {
  const env = await abrir(t); if (!env) return;
  const { page, estado } = env;
  await abrirMusicologo(page);
  assert.match(await page.locator("#musEscuchar").textContent(), /Analizar/);
  assert.doesNotMatch(await page.locator("#musEscuchar").textContent(), /Escuchar Winamp/);
  await confirmarConAudioReal(page, estado);
  await page.$eval("#musEscuchar", (b) => b.click());
  await page.waitForFunction(() => /If You Leave/.test(document.querySelector("#musRes")?.textContent || ""), null, { timeout: 10000 });
  await page.waitForFunction(() => { const v = document.querySelector("#musVideoBox"); return v && !v.hidden && v.querySelector("iframe"); }, null, { timeout: 10000 });
  const estilo = await page.evaluate(() => {
    const v = document.querySelector("#musVideoBox");
    const f = v.querySelector(".mus-vid-frame");
    return {
      titulo: getComputedStyle(v.querySelector(".mus-vid-t")).color,
      enlace: getComputedStyle(v.querySelector(".mus-imp-link")).color,
      ctrl: getComputedStyle(v.querySelector(".mus-vid-ctrl")).color,
      anchoFrame: f.getBoundingClientRect().width,
      anchoCaja: v.getBoundingClientRect().width - 16,
    };
  });
  const claro = (c) => { const m = c.match(/\d+/g).map(Number); return (m[0] + m[1] + m[2]) / 3 > 150; };
  assert.ok(claro(estilo.titulo), "título claro " + estilo.titulo);
  assert.ok(claro(estilo.enlace), "enlace claro " + estilo.enlace);
  assert.ok(claro(estilo.ctrl), "metadatos claros " + estilo.ctrl);
  assert.ok(estilo.anchoFrame >= estilo.anchoCaja - 4, `vídeo a todo el ancho ${estilo.anchoFrame} / ${estilo.anchoCaja}`);
  // Siguiente análisis lento para ver el estado limpio.
  estado.capitulos = false;
  await page.evaluate(() => {
    const ctx = { state: "running", sampleRate: 8000, createScriptProcessor: () => { const sp = { connect() {}, disconnect() {} }; setTimeout(() => sp.onaudioprocess && sp.onaudioprocess({ inputBuffer: { length: 8000 * 13, numberOfChannels: 1, getChannelData: () => new Float32Array(8000 * 13).map(() => 0.2) } }), 5000); return sp; }, createGain: () => ({ gain: { value: 0 }, connect() {}, disconnect() {} }), destination: {} };
    window.Win95MusicologoBridge.getAudioTap = () => ({ ctx, node: { connect() {}, disconnect() {} } });
  });
  await page.$eval("#musEscuchar", (b) => b.click());
  await page.waitForTimeout(400);
  const limpio = await page.evaluate(() => ({
    res: document.querySelector("#musRes").textContent,
    videoOculto: document.querySelector("#musVideoBox").hidden,
    videoVacio: document.querySelector("#musVideoBox").children.length === 0,
    verVideo: document.querySelector("#musVerVideo").disabled,
    anunciar: document.querySelector("#musAnunciar").disabled,
    globo: document.querySelector("#asistGloboTxt").textContent,
  }));
  assert.doesNotMatch(limpio.res, /If You Leave/);
  assert.match(limpio.res, /Analizando/);
  assert.equal(limpio.videoOculto, true);
  assert.equal(limpio.videoVacio, true);
  assert.equal(limpio.verVideo, true);
  assert.equal(limpio.anunciar, true);
  assert.match(limpio.globo, /Analizando/);
});

test("endpoint /api/musicologo/letra: misma sesión que /escuchar, lrclib + traducción, inglés y castellano separados", async () => {
  const ep = leer("functions/api/musicologo/letra.js");
  assert.match(ep, /\{ dispositivo: true \}/);
  assert.match(ep, /vigenteDispositivo/);
  assert.equal(idiomaLetra("Love I get so lost sometimes\nDays pass and this emptiness fills my heart"), "en");
  assert.equal(idiomaLetra("Y cómo es él\nEn qué lugar se enamoró de ti"), "es");
  const llamadas = [];
  const fake = async (url, opt) => {
    llamadas.push(String(url));
    if (String(url).includes("lrclib.net")) return { ok: true, json: async () => [{ trackName: "If You Leave", plainLyrics: "If you leave\nDon't leave now\nPlease don't take my heart away", instrumental: false }] };
    if (String(url).includes("api.x.ai")) return { ok: true, json: async () => ({ choices: [{ message: { content: "Si te vas\nNo te vayas ahora\nPor favor no te lleves mi corazón" } }] }) };
    throw new Error("inesperado " + url);
  };
  const d = await letraBilingue({ titulo: "If You Leave (prueba)", artista: "OMD", env: { XAI_API_KEY: "x" }, fetchImpl: fake });
  assert.equal(d.ok, true);
  assert.equal(d.idiomaOriginal, "en");
  assert.match(d.ingles, /^If you leave/);
  assert.match(d.castellano, /^Si te vas/);
  assert.equal(d.ingles.split("\n").length, d.castellano.split("\n").length, "estrofas alineadas línea a línea");
});

test("navegador: historial a la derecha de «Anunciar» y letra bilingüe (inglés izquierda, castellano derecha) donde estaba el historial", async (t) => {
  const env = await abrir(t); if (!env) return;
  const { page, estado } = env;
  let letras = 0;
  await page.route("**/api/musicologo/letra", async (route) => {
    letras++;
    const b = JSON.parse(route.request().postData() || "{}");
    return route.fulfill({ contentType: "application/json", body: JSON.stringify({ ok: true, idiomaOriginal: "en", ingles: "If you leave\nDon't leave now\n\nPromise me just one more night", castellano: "Si te vas\nNo te vayas ahora\n\nProméteme solo una noche más", titulo: b.titulo }) });
  });
  await abrirMusicologo(page);
  const orden = await page.$$eval("#asistMusicologo .mus-ctrls > *", (l) => l.map((e) => e.id));
  assert.ok(orden.indexOf("musHistSel") === orden.indexOf("musAnunciar") + 1, "historial justo a la derecha de Anunciar: " + orden.join(","));
  assert.equal(await page.locator("#asistMusicologo #musHist").count(), 0, "ya no hay bloque «Historial» abajo");
  assert.doesNotMatch(await page.locator("#asistMusicologo").textContent(), /Historial de canciones identificadas/);
  const cols = await page.$$eval("#musLetra > .mus-letra-col", (l) => l.map((c) => c.querySelector(".mus-letra-t").textContent));
  assert.deepEqual(cols, ["English", "Castellano"]);

  await confirmarConAudioReal(page, estado);
  await page.$eval("#musEscuchar", (b) => b.click());
  await page.waitForFunction(() => /If You Leave/.test(document.querySelector("#musRes")?.textContent || ""), null, { timeout: 10000 });
  await page.waitForFunction(() => /Don't leave now/.test(document.querySelector("#musLetraEnTxt")?.textContent || ""), null, { timeout: 10000 });
  assert.match(await page.locator("#musLetraEsTxt").textContent(), /No te vayas ahora/);
  const pos = await page.evaluate(() => ({ en: document.querySelector("#musLetraEn").getBoundingClientRect().left, es: document.querySelector("#musLetraEs").getBoundingClientRect().left }));
  assert.ok(pos.en < pos.es, "inglés a la izquierda del castellano");
  assert.equal(await page.locator("#musLetra").isVisible(), true);
  assert.ok(letras >= 1);
  await page.waitForFunction(() => /Historial \(1\)/.test(document.querySelector("#musHistSel")?.options[0]?.textContent || ""), null, { timeout: 5000 });
  assert.match(await page.locator("#musHistSel option:nth-child(2)").textContent(), /If You Leave.*OMD|If You Leave/i);
  assert.equal(await page.locator("#musHistSel").isDisabled(), false);

  // Elegir del historial vuelve a mostrar la canción, su vídeo y su letra.
  await page.evaluate(() => { const v = document.querySelector("#musVideoBox"); v.hidden = true; });
  await page.selectOption("#musHistSel", "0");
  await page.waitForFunction(() => { const v = document.querySelector("#musVideoBox"); return v && !v.hidden && v.querySelector("iframe"); }, null, { timeout: 10000 });
  assert.match(await page.locator("#musRes").textContent(), /If You Leave/);
  assert.match(await page.locator("#musLetraEnTxt").textContent(), /If you leave/);

  // «Analizar» limpia también la letra bilingüe.
  estado.capitulos = false;
  await page.evaluate(() => {
    const ctx = { state: "running", sampleRate: 8000, createScriptProcessor: () => { const sp = { connect() {}, disconnect() {} }; setTimeout(() => sp.onaudioprocess && sp.onaudioprocess({ inputBuffer: { length: 8000 * 13, numberOfChannels: 1, getChannelData: () => new Float32Array(8000 * 13).map(() => 0.2) } }), 5000); return sp; }, createGain: () => ({ gain: { value: 0 }, connect() {}, disconnect() {} }), destination: {} };
    window.Win95MusicologoBridge.getAudioTap = () => ({ ctx, node: { connect() {}, disconnect() {} } });
  });
  await page.$eval("#musEscuchar", (b) => b.click());
  await page.waitForTimeout(400);
  const limpio = await page.evaluate(() => ({ oculta: document.querySelector("#musLetra").hidden, en: document.querySelector("#musLetraEnTxt").textContent, es: document.querySelector("#musLetraEsTxt").textContent }));
  assert.equal(limpio.oculta, true);
  assert.equal(limpio.en, "");
  assert.equal(limpio.es, "");
});

test("navegador: la nube vectorial propia lleva los cascos en la cabeza aunque el escenario sea grande", async (t) => {
  const env = await abrir(t); if (!env) return;
  const { page, estado } = env;
  estado.capitulos = false;
  await abrirMusicologo(page);
  await abrirAsistente(page);
  await page.evaluate(() => {
    const ctx = { state: "running", sampleRate: 8000, createScriptProcessor: () => { const sp = { connect() {}, disconnect() {} }; setTimeout(() => sp.onaudioprocess && sp.onaudioprocess({ inputBuffer: { length: 8000 * 13, numberOfChannels: 1, getChannelData: () => new Float32Array(8000 * 13).map(() => 0.2) } }), 9000); return sp; }, createGain: () => ({ gain: { value: 0 }, connect() {}, disconnect() {} }), destination: {} };
    window.Win95MusicologoBridge.getAudioTap = () => ({ ctx, node: { connect() {}, disconnect() {} } });
  });
  await page.$eval("#musEscuchar", (b) => b.click());
  await page.locator("#asistCara.mus-nube-escuchando").waitFor({ timeout: 5000 });
  for (const dy of [0, 160]) {
    if (dy) { await arrastrar(page, '#asistf .asist-split[data-arriba="panel"]', -dy); await page.waitForTimeout(200); }
    const m = await page.evaluate(() => {
      const nube = document.querySelector("#asistCara .nube-propia .nube-cuerpo").getBoundingClientRect();
      const cascos = document.querySelector("#asistCara .cascos").getBoundingClientRect();
      const ifr = document.querySelector("#asistCara iframe:not(.asist-clip)");
      return { cx: Math.abs((nube.left + nube.right) / 2 - (cascos.left + cascos.right) / 2), dentro: cascos.top < nube.top + nube.height * 0.3 && cascos.bottom > nube.top && cascos.bottom < nube.top + nube.height * 0.75, alto: nube.height, iframeOculto: !ifr || getComputedStyle(ifr).visibility === "hidden" };
    });
    assert.ok(m.cx < m.alto * 0.15, "cascos centrados sobre la nube " + JSON.stringify(m));
    assert.equal(m.dentro, true, "cascos sobre la cabeza " + JSON.stringify(m));
    assert.equal(m.iframeOculto, true, "la nube paseante de digitalavatar se oculta mientras anima");
  }
});
