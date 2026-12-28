// Selector de Xpacio con «Planeta» inicial en XpaceOS (Carlos, 28-12-2026).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import http from "node:http";
import * as X from "./win95-xpacio-lib.mjs";
import * as D from "./win95-xpaceos-lib.mjs";
import { estadoMaquina, estadoCortoMaquina } from "./win95-xpaceos-planeta.mjs";

function almacen(inicial = {}) {
  const m = new Map(Object.entries(inicial));
  return { m, getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
}

test("Planeta es el Xpacio inicial y va primero en el selector, seguido de «Este navegador»", () => {
  const lista = X.listaXpacios({ ancho: 1280, alto: 800 }, []);
  assert.deepEqual(lista.map((x) => x.nombre), ["Planeta", "Este navegador"]);
  assert.equal(X.leerElegido(almacen()), "planeta");
  assert.equal(X.elegirActivo(lista, X.leerElegido(almacen())).id, "planeta");
  assert.deepEqual(lista[0].elementos.map((e) => e.nombre), ["AdmiraNeXT01", "AdmiraNeXT02", "AdmiraNeXT03", "AdmiraNeXT04", "AdmiraNeXT05"]);
  assert.ok(lista[0].elementos.every((e) => e.resolucion === null), "no se inventan resoluciones");
});

test("la elección del selector se guarda y se respeta; un «navegador» antiguo sin elección pasa a Planeta", () => {
  const ls = almacen();
  X.guardarElegido(ls, "navegador");
  assert.equal(X.leerElegido(ls), "navegador");
  X.guardarElegido(ls, "planeta");
  assert.equal(X.leerElegido(ls), "planeta");
  assert.equal(X.leerElegido(almacen({ [X.XPACIO_LS_KEY]: "navegador" })), "planeta");
  assert.equal(X.leerElegido(almacen({ [X.XPACIO_LS_KEY]: "tres" })), "tres");
});

test("el plano de Planeta tiene las cinco máquinas, numeradas 01–05, sin solapes y con su disposición de pantallas", () => {
  const d = D.disposicionInicial("planeta", { ancho: 1280, alto: 800 });
  assert.equal(d.xpace, "planeta");
  assert.deepEqual(d.elementos.map((e) => e.nombre), ["AdmiraNeXT01", "AdmiraNeXT02", "AdmiraNeXT03", "AdmiraNeXT04", "AdmiraNeXT05"]);
  assert.ok(!d.elementos.some((e) => e.id === D.ID_NAVEGADOR_EL), "Planeta no incluye «Este navegador»");
  const num = D.numerar(d.elementos);
  assert.deepEqual(d.elementos.map((e) => num[e.id]), [1, 2, 3, 4, 5]);
  for (const a of d.elementos) for (const b of d.elementos) if (a !== b) assert.equal(D.solapan(a, b), false, a.nombre + " / " + b.nombre);
  assert.deepEqual(d.elementos.map((e) => D.textoPantallasPlaneta(D.maquinaPlaneta(e))), ["ultrawide", "dos monitores", "ultrawide", "dos monitores", "ultrawide"]);
  const h = d.elementos.map((e) => D.huella(e));
  assert.ok(h[1].w > h[0].w && h[3].w > h[4].w, "dos monitores se dibujan más anchos que una ultrawide");
  assert.ok(d.elementos.every((e) => e.resolucion === null));
});

test("Planeta repone una máquina que falte en una disposición guardada", () => {
  const d = D.disposicionPlaneta();
  const sin02 = { ...d, elementos: d.elementos.filter((e) => e.id !== "planeta-admiranext02") };
  const c = D.completarPlaneta(sin02);
  assert.equal(c.elementos.length, 5);
  assert.ok(c.elementos.some((e) => e.id === "planeta-admiranext02"));
  const ls = almacen();
  D.guardarDisposicion(ls, sin02);
  assert.equal(D.leerDisposicion(ls, "planeta").elementos.length, 5);
});

test("el estado de cada máquina es el real de la flota, sin inventar datos", () => {
  assert.equal(estadoMaquina("admiranext01", null), "Buscando…");
  const p = { equiposCargados: true, equipos: { admiranext01: { estado: "en-linea", haceS: 10 }, admiranext04: { estado: "fuera", haceS: 9000 } }, previoSinSesion: true };
  assert.equal(estadoMaquina("admiranext01", p), "En línea");
  assert.equal(estadoCortoMaquina("admiranext01", p), "En línea");
  assert.equal(estadoMaquina("admiranext04", p), "Fuera de línea");
  assert.equal(estadoMaquina("admiranext02", { equiposCargados: true, equiposError: true }), "Sin dato de la flota");
});

const TIPOS = { ".mjs": "text/javascript", ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml" };
function servidor() {
  const raiz = new URL("./", import.meta.url);
  const equipos = { ok: true, equipos: [
    { id: "admiranext01", estado: "en-linea", haceS: 20, agentes: ["Trinity"] },
    { id: "admiranext02", estado: "en-linea", haceS: 15, agentes: [] },
    { id: "admiranext03", estado: "en-linea", haceS: 12, agentes: [] },
    { id: "admiranext04", estado: "fuera", haceS: 7200, agentes: [] },
    { id: "admiranext05", estado: "fuera", haceS: 7300, agentes: [] }] };
  const srv = http.createServer((req, res) => {
    const u = new URL(req.url, "http://localhost");
    if (u.pathname === "/api/win95/equipos") { res.writeHead(200, { "content-type": "application/json" }); return res.end(JSON.stringify(equipos)); }
    if (u.pathname.startsWith("/api/")) { res.writeHead(401, { "content-type": "application/json" }); return res.end('{"ok":false,"error":"sesion"}'); }
    let ruta = decodeURIComponent(u.pathname);
    if (ruta.endsWith("/")) ruta += "index.html";
    const f = new URL("." + ruta, raiz);
    if (!existsSync(f)) { res.writeHead(404); return res.end(""); }
    const ext = ruta.slice(ruta.lastIndexOf("."));
    res.writeHead(200, { "content-type": TIPOS[ext] || "application/octet-stream" });
    res.end(readFileSync(f));
  });
  return new Promise((ok) => srv.listen(0, "127.0.0.1", () => ok(srv)));
}

test("Chrome · XpaceOS abre en Planeta con AdmiraNeXT01–05 en lienzo, tabla y Mando, y cambia a «Este navegador» sin duplicar", async (t) => {
  const chrome = [process.env.CHROME_PATH, "/usr/bin/google-chrome", "/usr/bin/chromium", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"].find((p) => p && existsSync(p));
  const { chromium } = await import("playwright-core").catch(() => ({}));
  if (!chrome || !chromium) {
    if (process.env.XPACE_CHROME_REQUIRED) assert.fail("Falta Chrome o playwright-core");
    return t.skip("Requiere Chrome y playwright-core");
  }
  const srv = await servidor();
  const base = "http://127.0.0.1:" + srv.address().port;
  const browser = await chromium.launch({ executablePath: chrome, args: ["--no-sandbox"] });
  t.after(async () => { await browser.close(); srv.close(); });
  const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
  const errores = [];
  page.on("pageerror", (e) => errores.push(e.message));
  const abrir = async () => {
    await page.evaluate(() => { document.documentElement.classList.remove("gate-locked"); document.getElementById("admira-gate")?.remove(); });
    await page.click("#trayXpacio");
    await page.waitForSelector('#xpw [data-xo="xpace"]');
    await page.waitForTimeout(2500);
  };
  const leer = () => page.evaluate(() => {
    const w = document.querySelector("#xpw");
    const area = w.querySelector(".xo-area").getBoundingClientRect();
    const cajas = [...w.querySelectorAll(".xo-area .xo-el")].map((e) => { const r = e.getBoundingClientRect(); return { id: e.dataset.el, nombre: e.querySelector(".xo-nom")?.textContent, dentro: r.left >= area.left - 1 && r.right <= area.right + 1 && r.top >= area.top - 1 && r.bottom <= area.bottom + 1, r: [r.left, r.top, r.right, r.bottom] }; });
    return {
      valor: w.querySelector('[data-xo="xpace"]').value,
      opciones: [...w.querySelector('[data-xo="xpace"]').options].map((o) => o.textContent),
      titulo: w.querySelector(".tb .t").textContent,
      lienzo: cajas,
      filas: [...w.querySelectorAll(".xo-fila")].map((tr) => ({ id: tr.dataset.el, nombre: tr.cells[1].textContent.trim(), estado: tr.cells[2].textContent.trim(), orientacion: tr.cells[9].textContent.trim() })),
      mando: [...(w.querySelector('[data-xo="destino"]')?.options || [])].map((o) => o.textContent),
    };
  });
  const cinco = ["planeta-admiranext01", "planeta-admiranext02", "planeta-admiranext03", "planeta-admiranext04", "planeta-admiranext05"];
  await page.goto(base + "/windows95/", { waitUntil: "load" });
  await page.waitForTimeout(2500);
  await abrir();
  let e = await leer();
  assert.equal(e.valor, "planeta", "Planeta es el Xpacio inicial");
  assert.deepEqual(e.opciones.slice(0, 2), ["Planeta", "Este navegador"]);
  assert.equal(e.titulo, "XpaceOS · Planeta");
  assert.deepEqual(e.lienzo.map((c) => c.id), cinco);
  assert.ok(e.lienzo.every((c) => c.dentro), "las cinco máquinas caben en el lienzo");
  for (let i = 0; i < e.lienzo.length; i++) for (let j = i + 1; j < e.lienzo.length; j++) {
    const a = e.lienzo[i].r, b = e.lienzo[j].r;
    assert.ok(a[2] <= b[0] + 1 || b[2] <= a[0] + 1 || a[3] <= b[1] + 1 || b[3] <= a[1] + 1, "sin solapes");
  }
  assert.deepEqual(e.filas.map((f) => f.id), cinco);
  assert.deepEqual(e.filas.map((f) => f.estado), ["En línea", "En línea", "En línea", "Fuera de línea", "Fuera de línea"]);
  assert.deepEqual(e.filas.map((f) => f.orientacion), ["ultrawide", "dos monitores", "ultrawide", "dos monitores", "ultrawide"]);
  assert.deepEqual(e.mando, ["Elegir pantalla…", "1 · AdmiraNeXT01", "2 · AdmiraNeXT02", "3 · AdmiraNeXT03", "4 · AdmiraNeXT04", "5 · AdmiraNeXT05"]);

  await page.selectOption('#xpw [data-xo="destino"]', "planeta-admiranext03");
  await page.waitForTimeout(400);
  assert.deepEqual((await page.evaluate(() => [...document.querySelectorAll("#xpw .sel")].map((x) => x.dataset.el))).sort(), ["planeta-admiranext03", "planeta-admiranext03"], "el Mando selecciona la máquina en lienzo y tabla");
  await page.click('#xpw .xo-el[data-el="planeta-admiranext02"]', { button: "right" });
  await page.waitForSelector(".xo-cmenu-planeta");
  assert.ok((await page.evaluate(() => [...document.querySelectorAll(".xo-cmenu-planeta button")].map((b) => b.textContent))).some((x) => /Energía/.test(x)));
  await page.keyboard.press("Escape");

  await page.selectOption('#xpw [data-xo="xpace"]', "navegador");
  await page.waitForTimeout(2000);
  e = await leer();
  assert.equal(e.valor, "navegador");
  assert.equal(e.titulo, "XpaceOS · Este navegador");
  assert.deepEqual(e.lienzo.map((c) => c.id), ["navegador-0"]);
  assert.deepEqual(e.filas.map((f) => f.id), ["navegador-0"]);
  assert.ok(!e.mando.some((x) => /AdmiraNeXT0/.test(x)), "el Mando de «Este navegador» no conserva máquinas de Planeta");

  await page.selectOption('#xpw [data-xo="xpace"]', "planeta");
  await page.waitForTimeout(2000);
  e = await leer();
  assert.deepEqual(e.lienzo.map((c) => c.id), cinco);
  assert.deepEqual(e.filas.map((f) => f.id), cinco);

  await page.selectOption('#xpw [data-xo="xpace"]', "navegador");
  await page.waitForTimeout(800);
  await page.reload({ waitUntil: "load" });
  await page.waitForTimeout(2500);
  await abrir();
  e = await leer();
  assert.equal(e.valor, "navegador", "se respeta la elección de «Este navegador» al volver a abrir");
  assert.deepEqual(errores, [], "sin errores de JavaScript");
});
