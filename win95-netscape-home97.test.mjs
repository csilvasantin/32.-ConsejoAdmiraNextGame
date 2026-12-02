// Home 1997 de Netscape en Win95: fondo a altura completa, contador por visita a la home, perro de los 90.
// Encargo de Carlos t706u (02-12-2026). node --test win95-netscape-home97.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const raiz = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(raiz, "windows95/index.html"), "utf8");

function fuente(nombre) {
  const i = html.search(new RegExp("(async )?function " + nombre + "\\("));
  assert.ok(i >= 0, "falta " + nombre);
  let d = 0, j = html.indexOf("{", i);
  for (let k = j; k < html.length; k++) {
    if (html[k] === "{") d++;
    else if (html[k] === "}" && --d === 0) return html.slice(i, k + 1);
  }
  throw new Error("sin cierre " + nombre);
}

test("el fondo punteado cubre todo el visor de las páginas .p97, no la 404 ni era 26", () => {
  const css = html.slice(html.indexOf("/* página de 1997"), html.indexOf(".p97 a{"));
  assert.match(css, /\.p97\{[^}]*min-height:100%/);
  assert.match(css, /\.p97\{[^}]*box-sizing:border-box/);
  assert.match(css, /\.brview:has\(\.p97\),#brPage:has\(\.p97\)\{/);
  assert.match(css, /background-color:#ece6d6/);
  assert.match(css, /radial-gradient\(#d6ccb4 1px,transparent 1px\)/);
  assert.match(html, /\.p404\{padding:12px 16px/);
  assert.doesNotMatch(html, /\.p404\{[^}]*#ece6d6/);
  assert.doesNotMatch(html, /\.p26\{[^}]*#ece6d6/);
});

test("PAGES.home coloca el perro junto a PÁGINA EN CONSTRUCCIÓN y el GIF es local", () => {
  const home = html.slice(html.indexOf("home:{url:'http://www.admira.tv/'"), html.indexOf("quienes:{url:"));
  assert.match(home, /PÁGINA EN CONSTRUCCIÓN/);
  assert.match(home, /class="p97-perro"/);
  assert.match(home, /src="\/windows95\/media\/perro-dinamita\.gif"/);
  assert.match(home, /p97-counter/);
  assert.doesNotMatch(home, /pixeria|fal\.ai|https?:\/\/[^"']+\.gif/i);
  const posUc = home.indexOf("p97-uc");
  const posPerro = home.indexOf("p97-perro");
  const posHr = home.indexOf("p97-hr");
  assert.ok(posUc >= 0 && posPerro > posUc && posHr > posPerro, "el perro va entre la obra y el arcoíris/contador");
});

test("el perro corre de un lado a otro y voltea la dirección", () => {
  assert.match(html, /@keyframes perro-run/);
  assert.match(html, /animation:perro-run 8s linear infinite/);
  assert.match(html, /49\.9%\{left:calc\(100% - 64px\);transform:scaleX\(1\)\}/);
  assert.match(html, /50%\{left:calc\(100% - 64px\);transform:scaleX\(-1\)\}/);
  assert.match(html, /100%\{left:0;transform:scaleX\(-1\)\}/);
});

test("el GIF es un GIF89a animado, pequeño, 64×32, con varios fotogramas", () => {
  const f = join(raiz, "windows95/media/perro-dinamita.gif");
  const b = readFileSync(f);
  assert.equal(b.subarray(0, 6).toString("ascii"), "GIF89a");
  const w = b[6] | (b[7] << 8);
  const h = b[8] | (b[9] << 8);
  assert.equal(w, 64);
  assert.equal(h, 32);
  let frames = 0;
  for (let i = 0; i < b.length; i++) if (b[i] === 0x2C) frames++;
  assert.ok(frames >= 4, "fotogramas suficientes, hay " + frames);
  assert.ok(statSync(f).size < 32 * 1024, "tamaño pequeño de los 90");
});

test("contarVisita: cada carga interactiva hace POST; la demo solo GET; sin sessionStorage; brLoad solo en home", () => {
  const fn = fuente("contarVisita");
  const load = fuente("brLoad");
  assert.doesNotMatch(fn, /sessionStorage/);
  assert.doesNotMatch(fn, /w95-visita/);
  assert.match(fn, /var sumar=MODE==='interactive'/);
  assert.match(fn, /method:sumar\?'POST':'GET'/);
  assert.match(fn, /if\(!d\|\|!d\.ok\|\|!isFinite\(d\.total\)\) return/);
  assert.match(html, /Carlos t706u/);
  assert.match(html, /Cambia el criterio #7729/);
  assert.match(load, /if\(key==='home'\) contarVisita\(\)/);
  assert.ok(load.indexOf("contarVisita()") < load.indexOf("innerHTML=p.html()"), "cuenta antes de pintar");
});

test("si el fetch falla o no es ok, el odómetro no inventa un número", async () => {
  const log = [];
  const odoEl = { innerHTML: "------" };
  const ctx = {
    MODE: "interactive",
    BR: { visitN: null },
    qs: (s) => (s === "#brPage .p97-counter .odo" ? odoEl : null),
    odo: (n) => "XXX" + n,
    isFinite,
    fetch: async () => { throw new Error("red"); },
    console,
  };
  vm.createContext(ctx);
  vm.runInContext(fuente("contarVisita") + "; contarVisita();", ctx);
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(ctx.BR.visitN, null);
  assert.equal(odoEl.innerHTML, "------");

  ctx.fetch = async () => ({ ok: false, json: async () => ({ ok: true, total: 99 }) });
  vm.runInContext("contarVisita();", ctx);
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(ctx.BR.visitN, null);

  ctx.BR.visitN = 27;
  odoEl.innerHTML = "000027";
  ctx.fetch = async () => ({ ok: true, json: async () => ({ ok: false, total: 1 }) });
  vm.runInContext("contarVisita();", ctx);
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(ctx.BR.visitN, 27);
  assert.equal(odoEl.innerHTML, "000027");
});
