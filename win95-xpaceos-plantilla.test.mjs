// «Plantilla» de XpaceOS y apagados del botón derecho en Planeta (Carlos, 28-12-2026 11:45 y 11:49).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import http from "node:http";
import * as PL from "./win95-xpaceos-plantilla.mjs";
import * as D from "./win95-xpaceos-lib.mjs";

function almacen(inicial = {}) {
  const m = new Map(Object.entries(inicial));
  return { m, getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
}

test("Planeta trae la foto de Planeta Terminator; quitarla y la opacidad se guardan por Xpacio", () => {
  const ls = almacen();
  let p = PL.leerPlantilla(ls, "planeta");
  assert.equal(p.integrada, true);
  assert.equal(p.url, D.PLANTILLA_PLANETA_FOTO.url);
  assert.equal(p.visible, true);
  assert.ok(existsSync(new URL("." + D.PLANTILLA_PLANETA_FOTO.url, import.meta.url)));
  assert.ok(readFileSync(new URL("." + D.PLANTILLA_PLANETA_FOTO.url, import.meta.url)).length < 150000, "foto ligera");
  PL.fijarOpacidadPlantilla(ls, "planeta", 0.35);
  PL.fijarVisiblePlantilla(ls, "planeta", false);
  p = PL.leerPlantilla(ls, "planeta");
  assert.equal(p.opacidad, 0.35);
  assert.equal(p.visible, false);
  PL.quitarFotoPlantilla(ls, "planeta");
  assert.equal(PL.leerPlantilla(ls, "planeta").url, "");
  assert.equal(PL.leerPlantilla(ls, "navegador").url, "", "otro Xpacio no hereda la foto de Planeta");
  PL.guardarFotoPlantilla(ls, "navegador", "data:image/webp;base64,AAAA", 800, 600);
  assert.equal(PL.leerPlantilla(ls, "navegador").propia, true);
});

test("Restaurar plantilla devuelve las 10 pantallas de Planeta a su sitio sobre la foto", () => {
  const d = D.disposicionPlaneta();
  const movida = { ...d, elementos: d.elementos.map((e, i) => (i === 2 ? { ...e, x: e.x + 40, y: e.y - 20 } : e)) };
  const r = PL.autoajustarPlantilla(movida, "planeta", PL.leerPlantilla(almacen(), "planeta"));
  assert.deepEqual(r.elementos.map((e) => [e.x, e.y, e.ancho, e.alto]), d.elementos.map((e) => [e.x, e.y, e.ancho, e.alto]));
});

const TIPOS = { ".mjs": "text/javascript", ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".webp": "image/webp", ".jpg": "image/jpeg" };
function servidor(registro) {
  const raiz = new URL("./", import.meta.url);
  const equipos = { ok: true, equipos: ["01", "02", "03", "04", "05"].map((n) => ({ id: "admiranext" + n, estado: "en-linea", haceS: 10, agentes: [] })) };
  const srv = http.createServer((req, res) => {
    const u = new URL(req.url, "http://localhost");
    if (u.pathname === "/api/win95/equipos") { res.writeHead(200, { "content-type": "application/json" }); return res.end(JSON.stringify(equipos)); }
    if (u.pathname.startsWith("/api/")) {
      let cuerpo = "";
      req.on("data", (c) => { cuerpo += c; });
      req.on("end", () => { if (req.method === "POST") registro.push({ ruta: u.pathname, cuerpo }); res.writeHead(401, { "content-type": "application/json" }); res.end('{"ok":false,"error":"sesion"}'); });
      return;
    }
    let ruta = decodeURIComponent(u.pathname);
    if (ruta.endsWith("/")) ruta += "index.html";
    const f = new URL("." + ruta, raiz);
    if (!existsSync(f)) { res.writeHead(404); return res.end(""); }
    res.writeHead(200, { "content-type": TIPOS[ruta.slice(ruta.lastIndexOf("."))] || "application/octet-stream" });
    res.end(readFileSync(f));
  });
  return new Promise((ok) => srv.listen(0, "127.0.0.1", () => ok(srv)));
}

async function chromeDisponible() {
  const chrome = [process.env.CHROME_PATH, "/usr/bin/google-chrome", "/usr/bin/chromium"].find((p) => p && existsSync(p));
  const { chromium } = await import("playwright-core").catch(() => ({}));
  return chrome && chromium ? { chrome, chromium } : null;
}

test("Chrome · Plantilla: foto por defecto, controles, arrastre persistente, restaurar y foto propia", async (t) => {
  const c = await chromeDisponible();
  if (!c) { if (process.env.XPACE_CHROME_REQUIRED) assert.fail("Falta Chrome"); return t.skip("Requiere Chrome"); }
  const registro = [];
  const srv = await servidor(registro);
  const base = "http://127.0.0.1:" + srv.address().port;
  const browser = await c.chromium.launch({ executablePath: c.chrome, args: ["--no-sandbox"] });
  t.after(async () => { await browser.close(); srv.close(); });
  const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
  const errores = [];
  page.on("pageerror", (e) => errores.push(e.message));
  const abrir = async () => {
    await page.evaluate(() => { document.documentElement.classList.remove("gate-locked"); document.getElementById("admira-gate")?.remove(); });
    if (!(await page.$('#xpw [data-xo="xpace"]')) || !(await page.isVisible("#xpw"))) await page.click("#trayXpacio");
    await page.waitForSelector('#xpw [data-xo="xpace"]');
    await page.waitForTimeout(2500);
  };
  const fondo = () => page.evaluate(() => { const i = document.querySelector("#xpw .xo-plantilla-fondo"); return i ? { src: i.getAttribute("src").slice(0, 80), opacidad: +i.style.opacity, w: i.getBoundingClientRect().width } : null; });
  const guardada = (id) => page.evaluate((id) => JSON.parse(localStorage.getItem("admira-win95-xpaceos-disposicion:" + id) || "null"), id);

  await page.goto(base + "/windows95/", { waitUntil: "load" });
  await page.waitForTimeout(2500);
  await abrir();
  assert.ok(await page.$('#xpw [data-xo="plantilla"]'), "botón Plantilla");
  let f = await fondo();
  assert.ok(f && f.src.includes("xpaceos-plantilla-planeta.webp"), "Planeta carga la foto de Terminator");
  assert.ok(f.w > 400, "la foto se ve grande en el lienzo");

  await page.click('#xpw [data-xo="plantilla"]');
  for (const s of ["plantilla-subir", "plantilla-archivo", "plantilla-visible", "plantilla-opacidad", "plantilla-auto", "plantilla-restaurar", "plantilla-quitar"])
    assert.ok(await page.$('#xpw [data-xo="' + s + '"]'), "control " + s);

  await page.$eval('#xpw [data-xo="plantilla-opacidad"]', (el) => { el.value = "40"; el.dispatchEvent(new Event("input", { bubbles: true })); el.dispatchEvent(new Event("change", { bubbles: true })); });
  await page.waitForTimeout(300);
  assert.equal((await fondo()).opacidad, 0.4, "la opacidad cambia");
  await page.click('#xpw [data-xo="plantilla-visible"]');
  await page.waitForTimeout(300);
  assert.equal(await fondo(), null, "ocultar foto");
  await page.click('#xpw [data-xo="plantilla-visible"]');
  await page.waitForTimeout(500);
  assert.ok(await fondo(), "mostrar foto");

  // Arrastrar «AdmiraNeXT02 · Der» un poco y comprobar que se guarda tras recargar.
  const antes = await page.evaluate(() => { const r = document.querySelector('#xpw .xo-el[data-el="planeta-admiranext02-b"]').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  await page.mouse.move(antes.x, antes.y);
  await page.mouse.down();
  await page.mouse.move(antes.x + 6, antes.y - 4, { steps: 6 });
  await page.mouse.up();
  await page.waitForTimeout(600);
  let g = await guardada("planeta");
  const orig = D.disposicionPlaneta().elementos.find((e) => e.id === "planeta-admiranext02-b");
  const mov = g?.elementos?.find((e) => e.id === "planeta-admiranext02-b");
  assert.ok(mov && (mov.x !== orig.x || mov.y !== orig.y), "el arrastre guarda la posición");
  await page.reload({ waitUntil: "load" });
  await page.waitForTimeout(2500);
  await abrir();
  g = await guardada("planeta");
  const tras = g.elementos.find((e) => e.id === "planeta-admiranext02-b");
  assert.deepEqual([tras.x, tras.y], [mov.x, mov.y], "la posición arrastrada sobrevive a recargar");

  if (!(await page.$('#xpw [data-xo="plantilla-restaurar"]'))) await page.click('#xpw [data-xo="plantilla"]');
  await page.click('#xpw [data-xo="plantilla-restaurar"]');
  await page.waitForTimeout(600);
  g = await guardada("planeta");
  const rest = g.elementos.find((e) => e.id === "planeta-admiranext02-b");
  assert.deepEqual([rest.x, rest.y], [orig.x, orig.y], "Restaurar plantilla devuelve la posición");

  // Foto propia.
  const png = await page.evaluate(() => { const cv = document.createElement("canvas"); cv.width = 640; cv.height = 360; const x = cv.getContext("2d"); x.fillStyle = "#335"; x.fillRect(0, 0, 640, 360); return cv.toDataURL("image/png").split(",")[1]; });
  await page.setInputFiles('#xpw [data-xo="plantilla-archivo"]', { name: "propia.png", mimeType: "image/png", buffer: Buffer.from(png, "base64") });
  await page.waitForTimeout(1500);
  f = await fondo();
  assert.ok(f && f.src.startsWith("data:image/"), "la foto propia pasa a ser el fondo");
  await page.reload({ waitUntil: "load" });
  await page.waitForTimeout(2500);
  await abrir();
  f = await fondo();
  assert.ok(f && f.src.startsWith("data:image/"), "la foto propia se conserva al recargar");
  if (!(await page.$('#xpw [data-xo="plantilla-quitar"]'))) await page.click('#xpw [data-xo="plantilla"]');
  await page.click('#xpw [data-xo="plantilla-quitar"]');
  await page.waitForTimeout(500);
  assert.equal(await fondo(), null, "Quitar foto");
  assert.deepEqual(errores, []);
});

test("Chrome · botón derecho en lienzo y tabla: «Apagar monitor» y «Apagado total» del AdmiraNeXT0N, con el PIN de Energía", async (t) => {
  const c = await chromeDisponible();
  if (!c) { if (process.env.XPACE_CHROME_REQUIRED) assert.fail("Falta Chrome"); return t.skip("Requiere Chrome"); }
  const registro = [];
  const srv = await servidor(registro);
  const base = "http://127.0.0.1:" + srv.address().port;
  const browser = await c.chromium.launch({ executablePath: c.chrome, args: ["--no-sandbox"] });
  t.after(async () => { await browser.close(); srv.close(); });
  const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
  const errores = [];
  page.on("pageerror", (e) => errores.push(e.message));
  await page.goto(base + "/windows95/", { waitUntil: "load" });
  await page.waitForTimeout(2500);
  await page.evaluate(() => { document.documentElement.classList.remove("gate-locked"); document.getElementById("admira-gate")?.remove(); });
  await page.click("#trayXpacio");
  await page.waitForSelector('#xpw [data-xo="xpace"]');
  await page.waitForTimeout(2500);

  const menu = async (sel) => {
    await page.click(sel, { button: "right" });
    await page.waitForSelector(".xo-cmenu-planeta");
    return page.evaluate(() => [...document.querySelectorAll(".xo-cmenu-planeta button")].map((b) => ({ t: b.textContent, a: b.dataset.xoAccion || "" })));
  };
  const pedido = () => page.evaluate(() => { const b = document.querySelector("#energiaPedir"); return { visible: !!b && b.style.display !== "none" && getComputedStyle(b).display !== "none", titulo: document.querySelector("#energiaPedirTit")?.textContent || "", pin: !!document.querySelector("#energiaPin"), estado: document.querySelector("#energiaSt")?.textContent || "" }; });

  let m = await menu('#xpw .xo-el[data-el="planeta-admiranext04-b"]');
  assert.ok(m.some((x) => x.a === "monitor" && x.t === "Apagar monitor de AdmiraNeXT04…"), "lienzo: Apagar monitor de 04");
  assert.ok(m.some((x) => x.a === "apagar" && x.t === "Apagado total de AdmiraNeXT04…"), "lienzo: Apagado total de 04");
  assert.ok(m.some((x) => x.a === "kiosko" && x.t === "Lanzar Admira.tv en AdmiraNeXT04…"), "lienzo: Lanzar Admira.tv en 04");
  await page.click('.xo-cmenu-planeta button[data-xo-accion="apagar"]');
  await page.waitForTimeout(800);
  let p = await pedido();
  assert.ok(p.visible && p.pin, "Apagado total abre la petición con PIN de Energía");
  assert.match(p.titulo, /Apagar de verdad AdmiraNeXT04/);
  assert.equal(registro.filter((r) => r.ruta === "/api/win95/energia").length, 0, "sin PIN no se envía nada");
  await page.evaluate(() => { const b = document.querySelector("#energiaPedir"); if (b) b.style.display = "none"; const w = document.querySelector("#energiaw"); if (w) w.style.display = "none"; document.querySelector("#energiaNo")?.click(); });

  const cerrar = () => page.evaluate(() => { document.querySelector("#energiaNo")?.click(); const w = document.querySelector("#energiaw"); if (w) w.style.display = "none"; });
  const sinEnvio = () => assert.equal(registro.filter((r) => r.ruta === "/api/win95/energia" && r.cuerpo.includes("accion")).length, 0, "sin confirmar el PIN no se envía nada");

  m = await menu('#xpw .xo-fila[data-el="planeta-admiranext02-a"]');
  assert.ok(m.some((x) => x.a === "kiosko" && x.t === "Lanzar Admira.tv en AdmiraNeXT02…"), "tabla: Lanzar Admira.tv en 02");
  assert.ok(m.some((x) => x.a === "monitor" && x.t === "Apagar monitor de AdmiraNeXT02…"), "tabla: Apagar monitor de 02");
  assert.ok(m.some((x) => x.a === "apagar" && x.t === "Apagado total de AdmiraNeXT02…"), "tabla: Apagado total de 02");
  await page.click('.xo-cmenu-planeta button[data-xo-accion="monitor"]');
  await page.waitForTimeout(800);
  await page.evaluate(() => { const w = document.querySelector("#energiaw"); if (w) w.style.display = "none"; });
  p = await pedido();
  assert.ok(p.visible && p.pin, "Apagar monitor abre la petición con PIN de Energía");
  assert.match(p.titulo, /Apagar solo el monitor de AdmiraNeXT02/);
  sinEnvio();
  await cerrar();

  m = await menu('#xpw .xo-el[data-el="planeta-admiranext01-v"]');
  assert.ok(m.some((x) => x.a === "kiosko" && x.t === "Lanzar Admira.tv en AdmiraNeXT01…"), "lienzo: Lanzar Admira.tv en 01");
  assert.ok(m.some((x) => x.a === "monitor" && x.t === "Apagar monitor de AdmiraNeXT01…"), "lienzo: Apagar monitor de 01");
  await page.click('.xo-cmenu-planeta button[data-xo-accion="kiosko"]');
  await page.waitForTimeout(800);
  await page.evaluate(() => { const w = document.querySelector("#energiaw"); if (w) w.style.display = "none"; });
  p = await pedido();
  assert.ok(p.visible && p.pin, "Lanzar Admira.tv abre la petición con PIN de Energía");
  assert.match(p.titulo, /Modo kiosko en AdmiraNeXT01/, "la vertical de 01 lanza Admira.tv en AdmiraNeXT01");
  sinEnvio();
  await cerrar();

  m = await menu('#xpw .xo-fila[data-el="planeta-admiranext05-v"]');
  assert.ok(m.some((x) => x.t === "Apagado total de AdmiraNeXT05…"));
  await page.click('.xo-cmenu-planeta button[data-xo-accion="apagar"]');
  await page.waitForTimeout(800);
  p = await pedido();
  assert.match(p.titulo, /Apagar de verdad AdmiraNeXT05/, "la vertical de 05 apaga AdmiraNeXT05");
  assert.ok(!/Mac/.test(p.titulo));
  assert.deepEqual(errores, []);
});
