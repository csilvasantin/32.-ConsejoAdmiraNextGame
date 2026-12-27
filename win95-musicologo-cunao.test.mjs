// El Musicólogo · «Cuñao» (24-12-2026, Carlos): botón «🤓 Cuñao» a la derecha de «Música» y ventana de vídeo aparte,
// a la derecha de El Musicólogo, con el «¿Sabías que…?» en castellano en un bucle de 30 s.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { emitir, COOKIE } from "./functions/_puerta.js";
import { _olvidarDispositivos, KEY_DISPOSITIVOS, sujetoDe } from "./functions/_dispositivos.js";
import * as cunao from "./functions/api/musicologo/cunao.js";
import {
  textoCapsulaCunao, DURACION_CUNAO, TRAMOS_CUNAO, estructuraValida, curiosidadesCuradas, normalizarRespuestaGrok, promptCunao,
  curiosidadGenerica, escenaEn, claveCancionCunao, PREFIJO_KV_CUNAO,
} from "./win95-musicologo-cunao-lib.mjs";

const leer = (n) => readFileSync(new URL("./" + n, import.meta.url), "utf8");
const S = "firma-de-prueba-musicologo-0123456789abcdef012345";
const mem = () => { const m = new Map(); return { m, get: async (k) => (m.has(k) ? m.get(k) : null), put: async (k, v) => { m.set(k, String(v)); }, delete: async (k) => { m.delete(k); } }; };
async function entorno(reg = { "03": { h: "a".repeat(64), gen: 1, alta: 1 } }, extra = {}) {
  _olvidarDispositivos();
  cunao._vaciarMemoriaCunao();
  const kv = mem();
  kv.m.set(KEY_DISPOSITIVOS, JSON.stringify(reg));
  return { PUERTA_FIRMA: S, RECORTE_KV: kv, ...extra };
}
async function galleta(tipo, sujeto) {
  const c = await emitir(S, tipo, sujeto);
  return COOKIE + "=" + c.valor;
}
// Stock de Admira.Store simulado: nunca se publica nada real desde las pruebas.
function stockFalso({ existentes = [] } = {}) {
  const st = { publicados: [], items: existentes.slice(), gets: 0 };
  st.fetch = async (url, opts = {}) => {
    const u = String(url);
    if (u.startsWith("https://stock.admira.store/stock/index.json")) { st.gets++; return new Response(JSON.stringify({ items: st.items }), { status: 200 }); }
    if (u === "https://api.admira.store/stock/publish") {
      const b = JSON.parse(opts.body);
      st.publicados.push(b);
      const id = "test-" + st.publicados.length;
      st.items.push({ id, type: b.type, motor: b.motor, title: b.title, prompt: b.prompt, tags: b.tags, externalRef: b.externalRef });
      return new Response(JSON.stringify({ ok: true, id, url: "https://stock.admira.store/stock/" + id + "/asset.bin" }), { status: 200 });
    }
    if (st.grok) return st.grok(url, opts);
    return new Response("{}", { status: 404 });
  };
  return st;
}
const stockPorDefecto = stockFalso();
const pedir = (env, cookie, body = { titulo: "Last Christmas", artista: "Wham!" }, fetchImpl) => cunao.onRequestPost({
  request: new Request("https://www.admira.live/api/musicologo/cunao", { method: "POST", headers: { "content-type": "application/json", origin: "https://www.admira.live", ...(cookie ? { cookie } : {}) }, body: typeof body === "string" ? body : JSON.stringify(body) }),
  env,
  fetch: fetchImpl || stockPorDefecto.fetch,
});

// ---------- a) Autenticación ----------
test("cunao: dispositivo vigente, persona, agente y kiosco entran", async () => {
  let env = await entorno();
  let r = await pedir(env, await galleta("dispositivo", sujetoDe("03", 1)));
  assert.equal(r.status, 200);
  assert.match(r.headers.get("cache-control") || "", /no-store/);
  for (const [tipo, sujeto] of [["persona", "csilva@admira.com"], ["agente", "neo"], ["kiosco", "kiosco-1"]]) {
    env = await entorno();
    r = await pedir(env, await galleta(tipo, sujeto));
    assert.equal(r.status, 200, tipo);
  }
});

test("cunao: anónimo, invitado, dispositivo revocado o dado de baja y cookie manipulada → 401", async () => {
  let env = await entorno();
  assert.equal((await pedir(env, "")).status, 401);
  assert.equal((await pedir(env, await galleta("invitado", "win95-next"))).status, 401);
  const buena = await galleta("dispositivo", sujetoDe("03", 1));
  assert.equal((await pedir(env, buena.slice(0, -3) + "AAA")).status, 401);
  env = await entorno({ "03": { h: "a".repeat(64), gen: 2, alta: 1 } });
  assert.equal((await pedir(env, await galleta("dispositivo", sujetoDe("03", 1)))).status, 401);
  env = await entorno({});
  assert.equal((await pedir(env, await galleta("dispositivo", sujetoDe("03", 1)))).status, 401);
});

test("cunao: GET → 405; sin título o JSON roto → 400", async () => {
  const env = await entorno();
  const g = cunao.onRequest({ request: new Request("https://www.admira.live/api/musicologo/cunao"), env });
  assert.equal(g.status, 405);
  assert.match(g.headers.get("cache-control") || "", /no-store/);
  const disp = await galleta("dispositivo", sujetoDe("03", 1));
  assert.equal((await pedir(env, disp, { titulo: "   ", artista: "Wham!" })).status, 400);
  assert.equal((await pedir(env, disp, { artista: "Wham!" })).status, 400);
  assert.equal((await pedir(env, disp, "{no json")).status, 400);
});

// ---------- b) Estructura de 30 s ----------
test("cunao: estructura exacta de 30 s, 4 escenas en castellano, sin huecos", async () => {
  assert.equal(DURACION_CUNAO, 30);
  assert.deepEqual(TRAMOS_CUNAO.map((t) => [t.inicioSeg, t.finSeg]), [[0, 7], [7, 15], [15, 23], [23, 30]]);
  const env = await entorno();
  const disp = await galleta("dispositivo", sujetoDe("03", 1));
  for (const [titulo, artista] of [["Last Christmas", "Wham!"], ["All I Want for Christmas Is You", "Mariah Carey"], ["Everybody (Backstreet's Back)", "Backstreet Boys"], ["If You Leave", "OMD"], ["Crazy For You", "Madonna"], ["Fight The Power", "Public Enemy"], ["In Your Eyes", "Peter Gabriel"], ["Santa Tell Me", "Ariana Grande"]]) {
    const d = await (await pedir(env, disp, { titulo, artista, videoId: "E8gmARGvPlI" })).json();
    assert.equal(d.ok, true, titulo);
    assert.equal(d.duracionSeg, 30);
    assert.ok(estructuraValida(d), titulo);
    assert.equal(d.escenas[0].inicioSeg, 0);
    assert.equal(d.escenas[3].finSeg, 30);
    for (let i = 1; i < 4; i++) assert.equal(d.escenas[i].inicioSeg, d.escenas[i - 1].finSeg, "sin huecos");
    assert.match(d.titular, /¿Sabías que/);
    assert.ok(d.resumenVoz.length > 20);
    assert.ok(["videoclip", "letra", "grupo"].includes(d.tema));
  }
  const lc = await (await pedir(env, disp, { titulo: "Last Christmas", artista: "Wham!" })).json();
  assert.equal(lc.fuente, "curada");
  assert.match(lc.escenas.map((s) => s.texto).join(" "), /Saas-Fee|1984/);
  const gen = await (await pedir(env, disp, { titulo: "Santa Tell Me", artista: "Ariana Grande" })).json();
  assert.equal(gen.fuente, "generica", "sin Grok ni base curada: dato prudente");
});

test("cunao: «Otro dato» (evitar) devuelve otra curiosidad curada distinta", async () => {
  const env = await entorno();
  const disp = await galleta("dispositivo", sujetoDe("03", 1));
  const a = await (await pedir(env, disp, { titulo: "Last Christmas", artista: "Wham!" })).json();
  const b = await (await pedir(env, disp, { titulo: "Last Christmas", artista: "Wham!", evitar: [a.titular] })).json();
  assert.notEqual(a.titular, b.titular);
  assert.ok(estructuraValida(b));
});

test("cunao: Grok para canciones no curadas, validación estricta y caché KV por canción", async () => {
  const env = await entorno(undefined, { XAI_API_KEY: "clave-de-prueba" });
  const disp = await galleta("dispositivo", sujetoDe("03", 1));
  let llamadas = 0;
  const grokOk = async (url, opts) => {
    llamadas++;
    assert.match(String(url), /api\.x\.ai/);
    const body = JSON.parse(opts.body);
    assert.match(body.messages[0].content, /no inventes datos/i);
    assert.match(body.messages[0].content, /castellano de España/);
    return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify({
      tema: "grupo", titular: "¿Sabías que Ariana Grande lanzó «Santa Tell Me» en 2014?",
      escenas: [
        { etiqueta: "¿Sabías que…?", texto: "«Santa Tell Me» se publicó en noviembre de 2014 como tema navideño de Ariana Grande." },
        { etiqueta: "LA CANCIÓN", texto: "Es una canción de pop navideño con guiños al sonido de los villancicos modernos." },
        { etiqueta: "EL GRUPO", texto: "Ariana Grande la incluyó después en la reedición de su álbum navideño." },
        { etiqueta: "DATO DE CUÑAO", texto: "Y desde entonces no falta en casi ninguna lista de Navidad en streaming." },
      ],
      resumenVoz: "¿Sabías que «Santa Tell Me» se publicó en noviembre de 2014? Es uno de los temas navideños más conocidos de Ariana Grande.",
    }) } }] }), { status: 200 });
  };
  const stG = stockFalso(); stG.grok = grokOk;
  const a = await (await pedir(env, disp, { titulo: "Santa Tell Me", artista: "Ariana Grande" }, stG.fetch)).json();
assert.equal(a.fuente, "grok");
  assert.ok(estructuraValida(a));
  assert.equal(llamadas, 1);
  const claves = [...env.RECORTE_KV.m.keys()].filter((k) => k.startsWith(PREFIJO_KV_CUNAO));
  assert.equal(claves.length, 1, "guardado en KV");
  assert.ok(claves[0].includes(claveCancionCunao("Santa Tell Me", "Ariana Grande")));
  const b = await (await pedir(env, disp, { titulo: "Santa Tell Me", artista: "Ariana Grande" }, stG.fetch)).json();
  assert.equal(b.cache, true);
  assert.equal(llamadas, 1, "la caché evita volver a llamar a Grok");
  // Grok que responde en inglés o con escenas incompletas se descarta → genérica prudente.
  const grokMal = async () => new Response(JSON.stringify({ choices: [{ message: { content: '{"tema":"grupo","titular":"Did you know","escenas":[{"texto":"The song was released in 2014"}]}' } }] }), { status: 200 });
  const stM = stockFalso(); stM.grok = grokMal;
  const c = await (await pedir(env, disp, { titulo: "Otra canción", artista: "Otro" }, stM.fetch)).json();
  assert.equal(c.fuente, "generica");
  assert.ok(estructuraValida(c));
});

test("lib: normalización de Grok, prompt y escena según el segundo del bucle", () => {
  assert.equal(normalizarRespuestaGrok("no json"), null);
  const p = promptCunao({ titulo: "X", artista: "Y", evitar: ["¿Sabías que Z?"] });
  assert.match(p.usuario, /No repitas/);
  assert.equal(escenaEn(0), 0); assert.equal(escenaEn(6.9), 0); assert.equal(escenaEn(7), 1);
  assert.equal(escenaEn(15), 2); assert.equal(escenaEn(23), 3); assert.equal(escenaEn(29.9), 3); assert.equal(escenaEn(30), 0);
  assert.ok(estructuraValida(curiosidadGenerica("Algo", "Alguien")));
  assert.equal(curiosidadesCuradas("Wham! - Last Christmas (Official Video)", "").length, 2);
});

test("interfaz: botón «🤓 Cuñao» justo a la derecha de «Música» y módulo cargado desde windows95/index.html", () => {
  const html = leer("windows95/index.html");
  assert.match(html, /win95-musicologo-cunao-ui\.mjs/);
  const ui = leer("win95-musicologo-cunao-ui.mjs");
  assert.match(ui, /musica\.after\(b\)/);
  assert.match(ui, /🤓 Cuñao/);
});

// ---------- Cápsulas en Admira.Store ----------
test("capsulas: el clip de Cuñao se guarda en Admira.Store con type «capsula» y los campos correctos", async () => {
  const env = await entorno();
  cunao._vaciarCapsulasCunao();
  const disp = await galleta("dispositivo", sujetoDe("03", 1));
  const st = stockFalso();
  const d = await (await pedir(env, disp, { titulo: "Last Christmas", artista: "Wham!", videoId: "E8gmARGvPlI" }, st.fetch)).json();
  assert.equal(d.ok, true);
  assert.equal(st.publicados.length, 1, "publica una cápsula");
  const p = st.publicados[0];
  assert.equal(p.type, "capsula", "tipo Cápsulas del desplegable de Admira.Store");
  assert.equal(p.title, "¿Sabías que…? · Wham! – Last Christmas");
  for (const tag of ["capsula", "cuñao", "sabiasque", "musicologo", "content-language:es"]) assert.ok(p.tags.includes(tag), tag);
  assert.match(p.externalRef, /^musicologo-cunao:wham-last-christmas:/);
  const meta = JSON.parse(p.comment);
  assert.equal(meta.duracionSeg, 30);
  assert.equal(meta.idioma, "es");
  assert.equal(meta.escenas.length, 4);
  assert.equal(meta.escenas[3].finSeg, 30);
  assert.equal(meta.clip, "https://www.youtube.com/watch?v=E8gmARGvPlI");
  const texto = Buffer.from(p.base64, "base64").toString("utf8");
  assert.match(texto, /Saas-Fee/);
  assert.match(p.mime, /^text\/plain/);
  assert.equal(d.capsula.guardada, true);
  assert.equal(d.capsula.duplicada, false);
  assert.equal(d.capsula.tipo, "capsula");
  assert.equal(st.items.filter((i) => i.type === "capsula").length, 1);

  cunao._vaciarCapsulasCunao();
  const env2 = await entorno();
  const d2 = await (await pedir(env2, disp, { titulo: "Last Christmas", artista: "Wham!", videoId: "E8gmARGvPlI" }, st.fetch)).json();
  assert.equal(st.publicados.length, 1, "no duplica");
  assert.equal(d2.capsula.duplicada, true);

  const d3 = await (await pedir(env2, disp, { titulo: "Last Christmas", artista: "Wham!", evitar: [d.titular] }, st.fetch)).json();
  assert.notEqual(d3.titular, d.titular);
  assert.equal(st.publicados.length, 2);
  assert.notEqual(st.publicados[1].externalRef, p.externalRef);
});

test("capsulas: el dato genérico prudente no se guarda y un fallo del Stock no rompe la respuesta", async () => {
  const env = await entorno();
  cunao._vaciarCapsulasCunao();
  const disp = await galleta("dispositivo", sujetoDe("03", 1));
  const st = stockFalso();
  const g = await (await pedir(env, disp, { titulo: "Santa Tell Me", artista: "Ariana Grande" }, st.fetch)).json();
  assert.equal(g.fuente, "generica");
  assert.equal(st.publicados.length, 0);
  const roto = async () => { throw new Error("sin red"); };
  const r = await pedir(env, disp, { titulo: "Last Christmas", artista: "Wham!" }, roto);
  assert.equal(r.status, 200);
  const d = await r.json();
  assert.equal(d.ok, true);
  assert.equal(d.capsula.guardada, false);
});

// ---------- c) Navegador ----------
const NAVIDAD = JSON.parse(leer("test-fixtures/dj-navidad.json"));
const MINIATURA = existsSync("/workspace/musicologo-cunao-pruebas/lc-hq.jpg") ? readFileSync("/workspace/musicologo-cunao-pruebas/lc-hq.jpg") : null;

async function abrir(t) {
  const chrome = [process.env.CHROME_PATH, "/usr/bin/google-chrome", "/usr/bin/chromium"].find((p) => p && existsSync(p));
  const { chromium } = await import("playwright-core").catch(() => ({}));
  if (!chrome || !chromium) { t.skip("Requiere Chrome y playwright-core"); return null; }
  const browser = await chromium.launch({ executablePath: chrome });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 1700, height: 900 } });
  await page.addInitScript(() => { try { localStorage.setItem("admira-win95-extended", "1"); } catch { /* noop */ } });
  const html = leer("windows95/index.html");
  const estado = { cunao: [], djFrame: 0 };
  await page.route("**/*", async (route) => {
    const req = route.request();
    const u = new URL(req.url());
    if (u.pathname === "/windows95" || u.pathname === "/windows95/" || u.pathname === "/windows95/index.html") return route.fulfill({ contentType: "text/html; charset=utf-8", body: html });
    if (u.pathname === "/api/musicologo/dj") return route.fulfill({ contentType: "application/json", body: JSON.stringify(NAVIDAD) });
    if (u.pathname === "/api/musicologo/cunao") {
      const b = JSON.parse(req.postData() || "{}");
      estado.cunao.push(b);
      const d = await cunao.curiosidadCunao({ ...b, env: {} });
      if (d.fuente !== "generica") d.capsula = { guardada: true, duplicada: false, tipo: "capsula", id: "test-1" };
      return route.fulfill({ contentType: "application/json", body: JSON.stringify(d) });
    }
    if (u.pathname === "/api/musicologo/letra") return route.fulfill({ contentType: "application/json", body: JSON.stringify({ ok: true, idiomaOriginal: "en", ingles: "Last Christmas\nI gave you my heart", castellano: "La Navidad pasada\nte di mi corazón" }) });
    if (u.pathname === "/api/musicologo/capitulos") return route.fulfill({ contentType: "application/json", body: JSON.stringify({ ok: false, motivo: "sin-capitulos" }) });
    if (u.pathname.startsWith("/api/")) return route.fulfill({ contentType: "application/json", body: JSON.stringify({ ok: false, escuchando: true, motivo: "baja-confianza" }) });
    if (u.hostname.endsWith("ytimg.com")) return MINIATURA ? route.fulfill({ contentType: "image/jpeg", body: MINIATURA }) : route.abort();
    if (u.hostname.endsWith("youtube-nocookie.com") || u.hostname.endsWith("youtube.com")) { const fondo = MINIATURA ? "url(data:image/jpeg;base64," + MINIATURA.toString("base64") + ") center/cover" : "#1b2a3a";
      return route.fulfill({ contentType: "text/html", body: "<html><body style='margin:0;height:100vh;background:" + fondo + "'></body></html>" }); }
    if (u.origin !== "http://localhost") return route.abort();
    const archivo = u.pathname.slice(1);
    if (!existsSync(new URL("./" + archivo, import.meta.url)) || archivo.includes("..")) return route.fulfill({ status: 404, body: "" });
    const tipo = /\.m?js$/.test(archivo) ? "text/javascript" : archivo.endsWith(".css") ? "text/css" : archivo.endsWith(".svg") ? "image/svg+xml" : archivo.endsWith(".html") ? "text/html" : archivo.endsWith(".png") ? "image/png" : archivo.endsWith(".jpg") ? "image/jpeg" : "application/octet-stream";
    return route.fulfill({ contentType: tipo, body: readFileSync(new URL("./" + archivo, import.meta.url)) });
  });
  await page.goto("http://localhost/windows95/?crt=extended");
  await page.waitForTimeout(6000);
  await page.evaluate(() => {
    window.Win95MusicologoBridge = {
      getWinampState: () => ({ open: true, state: "play", cur: 0, elapsed: 0, duration: 200, track: { title: "Prueba", stockId: "x" } }),
      getAudioSignal: () => ({ running: false, freq: null, wave: null }),
      getLang: () => "es",
      getAudioTap: () => null,
      openWinamp: () => {},
      setGlobo: () => {},
    };
    const w = document.querySelector("#asistf");
    w.style.display = "flex"; w.style.left = "8px"; w.style.top = "8px"; w.style.width = "560px"; w.style.height = "820px";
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

test("navegador: «🤓 Cuñao» está justo a la derecha de «Música»; sin canción invita a analizar o lanzar el DJ", async (t) => {
  const env = await abrir(t); if (!env) return;
  const { page } = env;
  const pos = await page.evaluate(() => {
    const m = document.querySelector("#asistEscucha"), c = document.querySelector("#asistCunao");
    if (!m || !c) return null;
    const rm = m.getBoundingClientRect(), rc = c.getBoundingClientRect();
    return { siguiente: m.nextElementSibling === c, derecha: rc.left >= rm.right - 1, mismaFila: Math.abs(rc.top - rm.top) < 3, texto: c.textContent, clase: c.className };
  });
  assert.ok(pos, "existe el botón Cuñao");
  assert.ok(pos.siguiente && pos.derecha && pos.mismaFila, JSON.stringify(pos));
  assert.match(pos.texto, /Cuñao/);
  assert.match(pos.clase, /\bbtn\b/);
  await page.click("#asistCunao");
  await page.locator("#cunaoWin").waitFor({ state: "visible" });
  assert.match(await page.textContent("#cunaoAviso"), /Analizar.*Modo DJ|Modo DJ/s);
});

test("navegador: Modo DJ «Wham! – Last Christmas» → ventana Cuñao a la derecha de El Musicólogo, bucle de 30 s, cambio de escena y reinicio, sin cortar la música", async (t) => {
  const env = await abrir(t); if (!env) return;
  const { page, estado } = env;
  await page.evaluate(() => { window.__cunaoVelocidad = 4; });
  await page.fill("#musDjTema", "Navidad");
  await page.press("#musDjTema", "Enter");
  await page.locator("#musDjFrame").waitFor();
  const srcDjAntes = await page.getAttribute("#musDjFrame", "src");
  await page.evaluate(() => { window.__djFrameRef = document.querySelector("#musDjFrame"); });

  await page.click("#asistCunao");
  await page.locator("#cunaoWin").waitFor({ state: "visible" });
  await page.waitForFunction(() => /Sabías que/.test((document.querySelector("#cunaoTexto") || {}).textContent || "") || /Saas-Fee/.test((document.querySelector("#cunaoWin") || {}).innerText || ""));
  assert.equal(estado.cunao.length, 1);
  assert.equal(estado.cunao[0].titulo, "Last Christmas");
  assert.equal(estado.cunao[0].artista, "Wham!");
  assert.equal(estado.cunao[0].origen, "dj");

  const vista = await page.evaluate(() => {
    const a = document.querySelector("#asistf").getBoundingClientRect();
    const w = document.querySelector("#cunaoWin");
    const r = w.getBoundingClientRect();
    return {
      separada: !document.querySelector("#asistf").contains(w) && w.parentElement.id === "desk",
      derecha: r.left >= a.right - 1,
      dentro: r.right <= document.querySelector("#desk").getBoundingClientRect().right + 1,
      max: !!w.querySelector(".tb #cunaoMax"), cerrar: !!w.querySelector(".tb #cunaoCerrar"), grip: !!w.querySelector(":scope > .grip"),
      cancion: document.querySelector("#cunaoCancion").textContent,
      texto: document.querySelector("#cunaoTexto").textContent,
      reloj: document.querySelector("#cunaoReloj").textContent,
      segmentos: document.querySelectorAll("#cunaoProg .cunao-seg").length,
      fondoVideo: !!w.querySelector("#cunaoVideoFondo"),
      mini: (w.querySelector("#cunaoMiniatura") || {}).src || "",
      escena: w.getAttribute("data-escena"),
    };
  });
  assert.ok(vista.separada, "ventana independiente");
  assert.ok(vista.derecha, "a la derecha de El Musicólogo: " + JSON.stringify(vista));
  assert.ok(vista.dentro, "cabe en el escritorio");
  assert.ok(vista.max && vista.cerrar && vista.grip, "maximizar, cerrar y redimensionar");
  assert.equal(vista.cancion, "Wham! – Last Christmas");
  assert.match(vista.texto, /Saas-Fee|Last Christmas/);
  assert.match(vista.reloj, /00:\d\d \/ 00:30/);
  assert.equal(vista.segmentos, 4);
  assert.equal(vista.fondoVideo, false, "en Modo DJ no se duplica el videoclip que suena");
  assert.match(vista.mini, /E8gmARGvPlI/);

  // Avanza de escena (velocidad ×4: 7 s del bucle ≈ 1,75 s reales).
  await page.waitForFunction(() => Number(document.querySelector("#cunaoWin").getAttribute("data-escena")) >= 1, null, { timeout: 8000 });
  // Pausa detiene el reloj.
  await page.click("#cunaoPausa");
  const s1 = await page.getAttribute("#cunaoWin", "data-segundo");
  await page.waitForTimeout(700);
  assert.equal(await page.getAttribute("#cunaoWin", "data-segundo"), s1, "en pausa no avanza");
  assert.match(await page.textContent("#cunaoPausa"), /Seguir/);
  await page.click("#cunaoPausa");
  // Reiniciar vuelve a 00:00 y a la primera escena.
  await page.click("#cunaoReiniciar");
  assert.equal(await page.getAttribute("#cunaoWin", "data-escena"), "0");
  // El bucle vuelve a empezar al pasar de 30 s (30/4 = 7,5 s reales).
  await page.waitForFunction(() => Number(document.querySelector("#cunaoWin").getAttribute("data-vueltas") || 0) >= 1, null, { timeout: 12000 });
  const tras = await page.evaluate(() => ({ seg: Number(document.querySelector("#cunaoWin").getAttribute("data-segundo")), visible: getComputedStyle(document.querySelector("#cunaoWin")).display }));
  assert.ok(tras.seg < 30);
  assert.equal(tras.visible, "flex");

  // Otro dato → otra curiosidad.
  const antes = await page.textContent("#cunaoTitulo");
  await page.click("#cunaoOtro");
  await page.waitForFunction((a) => document.querySelector("#cunaoTitulo").textContent !== a, antes, { timeout: 5000 });
  assert.deepEqual(estado.cunao[estado.cunao.length - 1].evitar.length > 0, true);
  assert.match(await page.textContent("#cunaoFuente"), /Guardado en Admira\.Store · Cápsulas/);

  // La música del DJ sigue: mismo iframe, mismo src, sin pausa.
  const dj = await page.evaluate(() => ({ mismo: window.__djFrameRef === document.querySelector("#musDjFrame"), src: (document.querySelector("#musDjFrame") || {}).src || "" }));
  assert.ok(dj.mismo, "el iframe del DJ no se ha recreado");
  assert.equal(dj.src, srcDjAntes);

  // Cambio de canción en el DJ → Cuñao se actualiza solo.
  await page.click("#musDjNext");
  await page.waitForFunction(() => /Santa Tell Me/.test(document.querySelector("#cunaoCancion").textContent), null, { timeout: 5000 });
  assert.equal(estado.cunao[estado.cunao.length - 1].titulo, "Santa Tell Me");

  // Maximizar y restaurar.
  await page.click("#cunaoMax");
  assert.ok(await page.evaluate(() => document.querySelector("#cunaoWin").classList.contains("max")));
  await page.click("#cunaoMax");
  assert.ok(await page.evaluate(() => !document.querySelector("#cunaoWin").classList.contains("max")));

  // Arrastrable.
  const l0 = await page.evaluate(() => document.querySelector("#cunaoWin").offsetLeft);
  const tb = await page.locator("#cunaoWin .tb").boundingBox();
  await page.mouse.move(tb.x + 120, tb.y + 8); await page.mouse.down(); await page.mouse.move(tb.x + 160, tb.y + 30, { steps: 5 }); await page.mouse.up();
  const l1 = await page.evaluate(() => document.querySelector("#cunaoWin").offsetLeft);
  assert.notEqual(l0, l1, "se puede arrastrar");

  // Cerrar con la × y volver a abrir con el botón.
  await page.click("#cunaoCerrar");
  assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector("#cunaoWin")).display), "none");
  assert.equal(await page.getAttribute("#asistCunao", "aria-pressed"), "false");
  assert.ok(await page.locator("#musDjFrame").count(), "el DJ sigue tras cerrar Cuñao");
});

test("navegador: captura de verificación", async (t) => {
  if (!process.env.CUNAO_CAPTURA) { t.skip("Sin CUNAO_CAPTURA"); return; }
  const env = await abrir(t); if (!env) return;
  const { page } = env;
  await page.fill("#musDjTema", "Navidad");
  await page.press("#musDjTema", "Enter");
  await page.locator("#musDjFrame").waitFor();
  await page.click("#asistCunao");
  await page.locator("#cunaoWin").waitFor({ state: "visible" });
  await page.waitForFunction(() => /Saas-Fee/.test((document.querySelector("#cunaoTexto") || {}).textContent || ""));
  await page.waitForFunction(() => { const i = document.querySelector("#cunaoMiniatura"); return i && i.complete && i.naturalWidth > 0; }, null, { timeout: 5000 }).catch(() => {});
  await page.waitForTimeout(600);
  await page.screenshot({ path: process.env.CUNAO_CAPTURA });
});

test("cunao: canciones de la demo de los 80 con dato verificado; un título común exige su artista (27-12-2026)", () => {
  for (const [t, a] of [["Don't You (Forget About Me)", "Simple Minds"], ["The Power of Love", "Huey Lewis and the News"], ["True", "Spandau Ballet"], ["Oh Yeah", "Yello"], ["Footloose", "Kenny Loggins"]]) {
    const d = curiosidadesCuradas(t, a);
    assert.ok(d.length && estructuraValida(d[0]), t);
  }
  assert.equal(curiosidadesCuradas("The Power of Love", "Frankie Goes to Hollywood").length, 0);
  assert.equal(curiosidadesCuradas("True", "Avril Lavigne").length, 0);
});

test("cunao: lo que genera Grok no se rotula como contrastado (27-12-2026)", () => {
  const ui = readFileSync(new URL("./win95-musicologo-cunao-ui.mjs", import.meta.url), "utf8");
  assert.match(ui, /grok: "Curiosidad generada por IA, sin contrastar"/);
  const base = { ...curiosidadesCuradas("True", "Spandau Ballet")[0], titulo: "True", artista: "Spandau Ballet" };
  assert.match(textoCapsulaCunao({ ...base, fuente: "grok" }), /generado por IA, sin contrastar/);
  assert.match(textoCapsulaCunao({ ...base, fuente: "curada" }), /base verificada/);
});
