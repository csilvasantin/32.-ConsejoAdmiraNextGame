import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  CONSEJEROS_CATALOGO,
  slugConsejero,
  resolverConsejero,
  urlFichaConsejero,
  esVacante,
  construirOpcionesMenu,
  calcularPosicionMenu,
  frasePresentacionConsejero,
} from "./consejero-context-menu-lib.mjs";

const ROOT = path.resolve(".");

test("todos los consejeros activos resuelven su slug y ficha real en consejero.html", () => {
  const consejeroHtml = fs.readFileSync(path.join(ROOT, "consejero.html"), "utf8");
  assert.equal(CONSEJEROS_CATALOGO.length, 13, "deben estar los 13 consejeros activos");

  for (const c of CONSEJEROS_CATALOGO) {
    assert.equal(slugConsejero(c.persona), c.slug);
    assert.equal(slugConsejero(c.nombreCorto), c.slug);
    assert.equal(urlFichaConsejero(c.persona), `/consejero.html?p=${c.slug}`);
    assert.equal(urlFichaConsejero(c.persona, { hash: "chat" }), `/consejero.html?p=${c.slug}#chat`);
    assert.ok(
      consejeroHtml.includes(`persona:"${c.persona}"`),
      `consejero.html debe contener la ficha de ${c.persona}`
    );
  }

  // Alias habituales
  assert.equal(slugConsejero("Trinity"), "mira-murati");
  assert.equal(slugConsejero("Woz"), "steve-wozniak");
  assert.equal(slugConsejero("Walt"), "walt-disney");
  assert.equal(slugConsejero("Carlos Silva Santin"), "carlos-silva");
});

test("regla estricta de género: Mira Murati es la única mujer del Consejo", () => {
  const mujeres = CONSEJEROS_CATALOGO.filter((c) => c.genero === "f");
  assert.deepEqual(mujeres.map((c) => c.slug), ["mira-murati"]);
  const hombres = CONSEJEROS_CATALOGO.filter((c) => c.genero === "m");
  assert.equal(hombres.length, CONSEJEROS_CATALOGO.length - 1);
});

test("las sillas vacantes y nombres inexistentes no resuelven consejero ni abren ficha", () => {
  for (const v of ["", "vacante", "Silla vacía", "COO — Silla vacía", "Tim Cook", "Howard Schultz", "Ruth Porat", "Desconocido"]) {
    assert.equal(slugConsejero(v), "", `no debe resolver slug para "${v}"`);
    assert.equal(resolverConsejero(v), null);
    assert.equal(urlFichaConsejero(v), "");
    assert.deepEqual(construirOpcionesMenu(v), []);
  }
  assert.equal(esVacante("Tim Cook"), true);
  assert.equal(esVacante("Silla vacía"), true);
  assert.equal(esVacante("Carlos Silva"), false);
});

test("opciones del menú: «Ver detalle» siempre primero, fuente oficial en Carlos Silva y fullscreen en Win95", () => {
  const optsCarlos = construirOpcionesMenu("Carlos Silva", { superficie: "home" });
  assert.equal(optsCarlos[0].id, "ver-detalle");
  assert.equal(optsCarlos[0].label, "Ver detalle");
  assert.equal(optsCarlos[0].primary, true);
  assert.equal(optsCarlos[0].href, "/consejero.html?p=carlos-silva");

  const fuente = optsCarlos.find((o) => o.id === "fuente-oficial");
  assert.ok(fuente, "Carlos Silva debe incluir la fuente oficial carlossilva.info");
  assert.equal(fuente.href, "https://www.carlossilva.info/");
  assert.match(fuente.label, /carlossilva.info/);

  const optsMira = construirOpcionesMenu("Mira Murati", { superficie: "consejeros" });
  assert.equal(optsMira[0].id, "ver-detalle");
  assert.equal(optsMira.find((o) => o.id === "fuente-oficial"), undefined);
  assert.equal(optsMira.find((o) => o.id === "preguntar")?.label, "Hablar con Mira");
  assert.equal(optsMira.find((o) => o.id === "preguntar")?.href, "/consejero.html?p=mira-murati#chat");
  assert.ok(optsMira.find((o) => o.id === "escuchar-voz"));
  assert.ok(optsMira.find((o) => o.id === "abrir-pestana"));

  const optsWin95 = construirOpcionesMenu("Elon Musk", {
    superficie: "win95-pres",
    puedeFullscreen: true,
    enFullscreen: false,
  });
  assert.equal(optsWin95[0].id, "ver-detalle");
  assert.equal(optsWin95[1].id, "fullscreen");
  assert.equal(optsWin95[1].label, "Ver a pantalla completa");

  const optsWin95Fs = construirOpcionesMenu("Elon Musk", {
    superficie: "win95-pres",
    puedeFullscreen: true,
    enFullscreen: true,
  });
  assert.equal(optsWin95Fs.find((o) => o.id === "fullscreen"), undefined);
  assert.match(frasePresentacionConsejero("Mira Murati"), /Mira Murati.*AdmiraNeXT/);
});

test("calcularPosicionMenu mantiene el menú dentro del viewport en todos los bordes", () => {
  // Esquina inferior derecha -> se recoloca dentro del viewport
  const p1 = calcularPosicionMenu({ x: 1250, y: 700, menuWidth: 250, menuHeight: 240, viewportWidth: 1280, viewportHeight: 720, margin: 8 });
  assert.equal(p1.left, 1022);
  assert.equal(p1.top, 472);

  // Coordenadas negativas -> margen mínimo
  const p2 = calcularPosicionMenu({ x: -30, y: -15, menuWidth: 240, menuHeight: 200, viewportWidth: 1280, viewportHeight: 720, margin: 8 });
  assert.equal(p2.left, 8);
  assert.equal(p2.top, 8);

  // Zona central -> conserva las coordenadas del puntero
  const p3 = calcularPosicionMenu({ x: 400, y: 250, menuWidth: 240, menuHeight: 200, viewportWidth: 1280, viewportHeight: 720, margin: 8 });
  assert.equal(p3.left, 400);
  assert.equal(p3.top, 250);
});

test("cableado verificado en Home, /consejeros/ y Win95 sin romper dblclick ni vacantes", () => {
  const indexHtml = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
  const appJs = fs.readFileSync(path.join(ROOT, "app.flt-100529.js"), "utf8");
  const consHtml = fs.readFileSync(path.join(ROOT, "consejeros/index.html"), "utf8");
  const consJs = fs.readFileSync(path.join(ROOT, "consejeros/consejeros.js"), "utf8");
  const win95Html = fs.readFileSync(path.join(ROOT, "windows95/index.html"), "utf8");
  const clientJs = fs.readFileSync(path.join(ROOT, "assets/consejero-context-menu.js"), "utf8");

  assert.ok(indexHtml.includes("/assets/consejero-context-menu.js"));
  assert.ok(appJs.includes('data-consejero="${member.persona}"'));
  assert.ok(appJs.includes("window.AdmiraConsejoAcciones ="));
  assert.ok(appJs.includes('class="member-row nameplate-gray member-vacante" data-vacante='));

  assert.ok(consHtml.includes("/consejeros-voces.js"));
  assert.ok(consHtml.includes("/assets/consejero-context-menu.js"));
  assert.ok(consJs.includes("art.dataset.consejero = v.persona"));

  assert.ok(win95Html.includes("/assets/consejero-context-menu.js"));
  assert.ok(win95Html.includes("M.registrarAdaptador"));
  assert.ok(win95Html.includes("fc.addEventListener('dblclick',function(ev){ ev.preventDefault(); ev.stopPropagation(); prAbrirConsejeroFullscreen(); });"));

  assert.ok(!/cursor\s*:\s*none/i.test(clientJs), "el cursor nunca puede ocultarse");
});
